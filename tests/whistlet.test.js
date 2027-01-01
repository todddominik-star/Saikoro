// Run with: node tests/whistlet.test.js
require('../js/whistlet.js'); const W = globalThis.Whist, A = require('assert');
const C = t => '♠♥♣♦'.indexOf(t.slice(-1)) * 13 + W.RANKS.indexOf(t.slice(0, -1));
A(W.beats(C('K♠'), C('Q♠'), 1)); A(!W.beats(C('3♠'), C('Q♠'), 0)); A(W.beats(C('2♥'), C('A♠'), 1)); A(!W.beats(C('A♣'), C('2♠'), 1)); A(!W.beats(C('A♠'), C('2♥'), 1));
let s = W.newGame(['a','b'], 0); A.equal(s.turn, 1); A.equal(s.stock.length, 37); A.equal(s.trump, W.suit(s.up));
s.hands = [[C('2♠'), C('A♥')], [C('9♠'), C('3♦')]]; A.equal(W.act(s, 0, { t: 'play', c: C('2♠') }), null, 'not your turn'); A(W.act(s, 1, { t: 'play', c: C('9♠') }));
A.equal(W.act(s, 0, { t: 'play', c: C('A♥') }), null, 'must follow'); A(W.act(s, 0, { t: 'play', c: C('2♠') })); A.equal(s.tricks[1], 1);
let games = 0, deals = 0, ties = 0;
for (let n = 0; n < 2000; n++) { s = W.newGame(['a','b']); let d = s.dealer;
  for (;;) { const seen = new Set(), up = s.up; let t = 0; A.equal(s.turn, 1 - s.dealer);
    while (s.phase === 'play') { const p = s.turn, ok = s.hands[p].filter(c => W.canPlay(s, p, c)); A(ok.length); const c = ok[Math.floor(Math.random() * ok.length)];
      const v = W.view(s, p); A(v.hands[1 - p].every(x => x === -1) && v.stock.every(x => x === -1));
      const ev = W.act(s, p, { t: 'play', c }); A(ev); A(!seen.has(c)); seen.add(c);
      if (ev.won !== undefined) { t++; A.equal(s.turn, ev.won); if (ev.drew) { A(t <= 19); const o = W.viewEv(ev, 0); A(t === 19 ? ev.drew[1 - ev.won] === up && ev.tookUp === 1 - ev.won && o.drew.includes(up) : o.drew[1] === -1); } else A(t > 19); A.equal(s.hands[0].length, s.hands[1].length); A.equal(s.hands[0].length, Math.min(7, 26 - t)); } }
    A.equal(seen.size, 52); A.equal(t, 26); deals++; const r = s.result; A.equal(r.pts, Math.abs(s.tricks[0] - s.tricks[1])); if (r.win < 0) ties++;
    if (s.over) break; A(W.act(s, 0, { t: 'deal' })); A.equal(s.dealer, 1 - d); d = s.dealer; }
  A(Math.max(...s.score) >= 21 && Math.min(...s.score) < 21); games++; }
console.log('whistlet rules pass;', games, 'games,', (deals / games).toFixed(1), 'deals each with random play,', (ties / deals * 100).toFixed(0) + '% tied deals');
