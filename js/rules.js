// Saikoro rules. No screen or network code in here, so it can be tested alone.
// Rule numbers in comments match the rule list in DEVNOTES.txt.
(function (root) {
  'use strict';
  const UPPER = ['ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
  const LOWER = ['three', 'four', 'house', 'small', 'large', 'five', 'chance'];
  const ALL = UPPER.concat(LOWER);
  const LABEL = { ones: 'Ones', twos: 'Twos', threes: 'Threes', fours: 'Fours', fives: 'Fives', sixes: 'Sixes',
    three: '3 of a kind', four: '4 of a kind', house: 'Full house', small: 'Small run', large: 'Large run', five: '5 of a kind', chance: 'Chance' };
  const DEFAULT_ODDS = 20; // 3.1: 1 in 20. 0 means magic dice are off.

  function rand() { const a = new Uint32Array(1); (root.crypto || globalThis.crypto).getRandomValues(a); return a[0] / 4294967296; }
  const blankCard = () => { const c = {}; ALL.forEach(k => c[k] = null); return c; };
  const freshDice = () => [1, 2, 3, 4, 5].map(v => ({ v, k: false, w: false }));

  function newGame(names, starter, odds, rng) {
    if (starter == null) starter = (rng || rand)() < 0.5 ? 0 : 1; // 1.2
    return { seq: 1, names: names.slice(), turn: starter, starter, roll: 0, dice: freshDice(), locked: false,
      cards: [blankCard(), blankCard()], extra: [0, 0], over: false, odds: odds == null ? DEFAULT_ODDS : odds };
  }

  function raw(cat, dice) {
    const n = [0, 0, 0, 0, 0, 0, 0]; let sum = 0;
    dice.forEach(d => { n[d.v]++; sum += d.v; });
    const u = UPPER.indexOf(cat) + 1; if (u) return n[u] * u; // 4.1
    const most = Math.max(...n); let run = 0, best = 0;
    for (let i = 1; i < 7; i++) { run = n[i] ? run + 1 : 0; best = Math.max(best, run); }
    switch (cat) {
      case 'three': return most >= 3 ? sum : 0;
      case 'four': return most >= 4 ? sum : 0;
      case 'house': return n.includes(3) && n.includes(2) ? 25 : 0;
      case 'small': return best >= 4 ? 30 : 0;
      case 'large': return best >= 5 ? 40 : 0;
      case 'five': return most === 5 ? 50 : 0;
      case 'chance': return sum;
    }
    return 0;
  }

  // Which open lines may be used for these dice, and for how much (sections 6 and 7).
  function options(card, dice) {
    const out = {}, open = ALL.filter(k => card[k] === null);
    const same = dice.every(d => d.v === dice[0].v);
    if (same && card.five !== null) {
      const match = UPPER[dice[0].v - 1];
      if (card[match] === null) { out[match] = raw(match, dice); return out; } // 7.2
      const low = open.filter(k => LOWER.includes(k));
      if (low.length) { // 7.3
        const full = { house: 25, small: 30, large: 40 };
        low.forEach(k => out[k] = full[k] || raw(k, dice)); return out;
      }
      open.forEach(k => out[k] = 0); return out; // 7.4
    }
    open.forEach(k => out[k] = raw(k, dice)); return out;
  }
  const earnsExtra = (card, dice) => card.five === 50 && dice.every(d => d.v === dice[0].v); // 7.1

  const upperSum = c => UPPER.reduce((t, k) => t + (c[k] || 0), 0);
  const upperBonus = c => upperSum(c) >= 63 ? 35 : 0; // 4.2
  const total = (s, p) => ALL.reduce((t, k) => t + (s.cards[p][k] || 0), 0) + upperBonus(s.cards[p]) + s.extra[p] * 100;

  const allKept = s => s.dice.every(d => d.k);
  const hasMagic = s => s.dice.some(d => d.w);
  const canRoll = s => !s.over && s.roll < 3 && !s.locked && (s.roll === 0 || !allKept(s));
  const canLock = s => !s.over && s.roll > 0 && allKept(s) && hasMagic(s) && !s.locked; // 3.5
  const canScore = s => !s.over && s.roll > 0 && allKept(s) && (!hasMagic(s) || s.locked); // 2.3, 3.6

  // Applies one action for player p. Returns an event, or null if the action isn't allowed.
  function act(s, p, a, rng) {
    rng = rng || rand;
    if (!a || s.over || p !== s.turn) return null;
    let ev = null; const d = s.dice[a.i];
    if (a.t === 'roll' && canRoll(s)) {
      const first = s.roll === 0, rolled = [], magic = [];
      if (first) s.dice = freshDice();
      s.roll++;
      s.dice.forEach((x, i) => {
        if (x.k) return;
        rolled.push(i); x.v = 1 + Math.floor(rng() * 6);
        if (s.odds > 0 && rng() < 1 / s.odds) { x.w = x.k = true; magic.push(i); } // 3.1, 3.2
      });
      if (s.roll === 3) s.dice.forEach(x => x.k = true); // 2.4
      ev = { t: 'roll', rolled, magic, first, seed: Math.floor(rng() * 1e9) };
    } else if (a.t === 'keep' && d && s.roll > 0 && s.roll < 3 && !d.w && !s.locked) { // 2.2, 3.3
      d.k = !d.k; ev = { t: 'keep', i: a.i };
    } else if (a.t === 'set' && d && d.w && !s.locked && Number.isInteger(a.v) && a.v >= 1 && a.v <= 6) { // 3.4
      d.v = a.v; ev = { t: 'set', i: a.i };
    } else if (a.t === 'lock' && canLock(s)) {
      s.locked = true; ev = { t: 'lock' };
    } else if (a.t === 'score' && canScore(s)) {
      const o = options(s.cards[p], s.dice);
      if (!Object.prototype.hasOwnProperty.call(o, a.cat)) return null; // 6.1
      const before = upperBonus(s.cards[p]), extra = earnsExtra(s.cards[p], s.dice);
      s.cards[p][a.cat] = o[a.cat]; if (extra) s.extra[p]++;
      ev = { t: 'score', who: p, cat: a.cat, pts: o[a.cat], extra, bonus: upperBonus(s.cards[p]) > before };
      s.roll = 0; s.locked = false; s.dice = freshDice(); s.turn = 1 - p;
      if (s.cards.every(c => ALL.every(k => c[k] !== null))) { s.over = true; ev.over = true; }
    }
    if (ev) { s.seq++; ev.p = p; }
    return ev;
  }
  // -1 means a tie (8.1)
  const winner = s => { const a = total(s, 0), b = total(s, 1); return a === b ? -1 : a > b ? 0 : 1; };
  const nextStarter = s => { const w = winner(s); return w < 0 ? 1 - s.starter : 1 - w; }; // 1.2

  root.Rules = { UPPER, LOWER, ALL, LABEL, DEFAULT_ODDS, newGame, raw, options, earnsExtra, upperSum, upperBonus, total,
    allKept, hasMagic, canRoll, canLock, canScore, act, winner, nextStarter };
})(typeof window !== 'undefined' ? window : globalThis);
