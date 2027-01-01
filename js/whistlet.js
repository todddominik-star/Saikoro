// Whistlet rules. No screen or network code in here, so it can be tested alone.
// Rule numbers in comments match the rule list in DEVNOTES.txt.
// A card is a number 0-51: suit * 13 + rank. Suits: 0 spades, 1 hearts, 2 clubs, 3 diamonds. Rank 0 is a 2, rank 12 is an ace.
(function (root) {
  'use strict';
  const TARGET = 21, HAND = 7;
  const suit = c => Math.floor(c / 13), rank = c => c % 13;
  const SUITS = ['spades', 'hearts', 'clubs', 'diamonds'], MARK = ['♠', '♥', '♣', '♦'], RANKS = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
  const LONG = { J: 'jack', Q: 'queen', K: 'king', A: 'ace' };
  const name = c => `${LONG[RANKS[rank(c)]] || RANKS[rank(c)]} of ${SUITS[suit(c)]}`, short = c => RANKS[rank(c)] + MARK[suit(c)];
  function rand() { const a = new Uint32Array(1); (root.crypto || globalThis.crypto).getRandomValues(a); return a[0] / 4294967296; }
  const sorted = h => h.slice().sort((a, b) => a - b);

  function deal(s, rng) {
    rng = rng || rand; const d = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    const first = 1 - s.dealer; s.hands = [[], []];
    for (let i = 0; i < HAND * 2; i++) s.hands[i % 2 ? s.dealer : first].push(d.pop()); // 1.2
    s.hands = s.hands.map(sorted); s.up = d.pop(); s.trump = suit(s.up); s.stock = d; // 1.3
    s.turn = first; s.lead = null; s.leader = first; s.tricks = [0, 0]; s.phase = 'play'; s.result = null; // 2.1
    return s;
  }
  function newGame(names, dealer, rng) { // 1.4
    return deal({ game: 'whistlet', seq: 1, names: names.slice(), dealer: dealer == null ? ((rng || rand)() < .5 ? 0 : 1) : dealer, score: [0, 0], over: false }, rng);
  }
  const canPlay = (s, p, c) => s.phase === 'play' && !s.over && s.turn === p && s.hands[p].includes(c) &&
    (s.lead === null || suit(c) === suit(s.lead) || !s.hands[p].some(x => suit(x) === suit(s.lead))); // 2.2
  const beats = (second, first, trump) => suit(second) === suit(first) ? second > first : suit(second) === trump; // 2.3

  // Applies one action for player p. Returns an event, or null if the action isn't allowed.
  function act(s, p, a, rng) {
    if (!a) return null; let ev = null;
    if (a.t === 'play' && canPlay(s, p, a.c)) {
      s.hands[p] = s.hands[p].filter(x => x !== a.c); ev = { t: 'play', p, c: a.c };
      if (s.lead === null) { s.lead = a.c; s.turn = 1 - p; }
      else {
        const w = beats(a.c, s.lead, s.trump) ? p : 1 - p; s.tricks[w]++; s.lead = null; s.turn = s.leader = w; ev.won = w; // 2.1
        if (s.up !== null) { // 3.1, 3.2
          ev.drew = [null, null]; ev.drew[w] = s.stock.pop();
          if (s.stock.length) ev.drew[1 - w] = s.stock.pop(); else { ev.drew[1 - w] = s.up; ev.tookUp = 1 - w; s.up = null; }
          [0, 1].forEach(q => s.hands[q] = sorted(s.hands[q].concat(ev.drew[q])));
        }
        if (s.tricks[0] + s.tricks[1] === 26) { // 3.3
          const d = s.tricks[0] - s.tricks[1], win = d === 0 ? -1 : d > 0 ? 0 : 1; // 4.1, 4.2
          if (win >= 0) s.score[win] += Math.abs(d);
          s.result = { win, pts: Math.abs(d) }; s.phase = 'done'; ev.done = true;
          if (win >= 0 && s.score[win] >= TARGET) { s.over = true; ev.over = true; } // 4.3
        }
      }
    } else if (a.t === 'deal' && s.phase === 'done' && !s.over) { s.dealer = 1 - s.dealer; deal(s, rng); ev = { t: 'deal' }; }
    if (ev) s.seq++;
    return ev;
  }
  const winner = s => s.score[0] === s.score[1] ? -1 : s.score[0] > s.score[1] ? 0 : 1;
  // What player p is allowed to know. Hidden cards become -1, so the other phone never receives them.
  const view = (s, p) => Object.assign({}, s, { hands: s.hands.map((h, q) => q === p ? h : h.map(() => -1)), stock: s.stock.map(() => -1) });
  const viewEv = (ev, p) => ev && ev.drew ? Object.assign({}, ev, { drew: ev.drew.map((c, q) => q === p || ev.tookUp === q ? c : -1) }) : ev;

  root.Whist = { TARGET, HAND, SUITS, MARK, RANKS, suit, rank, name, short, newGame, deal, canPlay, beats, act, winner, view, viewEv };
})(typeof window !== 'undefined' ? window : globalThis);
