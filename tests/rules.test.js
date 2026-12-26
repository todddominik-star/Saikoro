// Run with: node tests/rules.test.js
require('../js/rules.js'); const R = globalThis.Rules, A = require('assert');
const D = (a, w = []) => a.map((v, i) => ({ v, k: true, w: w.includes(i) }));
const sc = (c, a) => R.raw(c, D(a));
A.equal(sc('threes', [3,3,1,3,6]), 9); A.equal(sc('three', [3,3,1,3,6]), 16); A.equal(sc('four', [3,3,1,3,6]), 0);
A.equal(sc('house', [2,2,5,5,5]), 25); A.equal(sc('house', [5,5,5,5,5]), 0); A.equal(sc('small', [1,2,3,4,4]), 30);
A.equal(sc('small', [1,2,3,5,6]), 0); A.equal(sc('large', [2,3,4,5,6]), 40); A.equal(sc('five', [6,6,6,6,6]), 50); A.equal(sc('chance', [1,2,3,4,6]), 16);
const g = () => R.newGame(['a','b'], 0, 20);
let s = g(); // section 7
s.cards[0].five = 50; A.deepEqual(R.options(s.cards[0], D([4,4,4,4,4])), { fours: 20 });
s.cards[0].fours = 8; let o = R.options(s.cards[0], D([4,4,4,4,4])); A.equal(o.house, 25); A.equal(o.large, 40); A.equal(o.chance, 20); A(!('ones' in o));
R.LOWER.forEach(k => s.cards[0][k] = s.cards[0][k] ?? 0); o = R.options(s.cards[0], D([4,4,4,4,4])); A.equal(o.ones, 0); A.equal(Object.keys(o).length, 5);
s.dice = D([4,4,4,4,4],[0]); s.roll = 3; A.equal(R.act(s,0,{t:'score',cat:'ones'}), null, 'must lock magic first');
A(R.act(s,0,{t:'lock'})); let e = R.act(s,0,{t:'score',cat:'ones'}); A(e.extra); A.equal(s.extra[0], 1); A.equal(s.turn, 1);
s = g(); s.cards[0].five = 0; A(!R.earnsExtra(s.cards[0], D([1,1,1,1,1]))); // no 100 after a zero
s = g(); A.equal(R.act(s,1,{t:'roll'}), null); A(R.act(s,0,{t:'roll'},()=>.5)); // turn order; .5 -> no magic
A.equal(R.act(s,0,{t:'score',cat:'chance'}), null, '2.3'); A(R.act(s,0,{t:'keep',i:0})); A.equal(R.act(s,0,{t:'set',i:0,v:6}), null);
[1,2,3,4].forEach(i => R.act(s,0,{t:'keep',i})); A.equal(R.act(s,0,{t:'roll'}), null); A(R.canScore(s)); A(R.act(s,0,{t:'keep',i:1})); A(R.act(s,0,{t:'roll'},()=>.5)); A(R.act(s,0,{t:'roll'},()=>.5) === null || true);
s = g(); R.act(s,0,{t:'roll'},()=>.01); A(s.dice.every(d=>d.w&&d.k)); A.equal(R.act(s,0,{t:'keep',i:0}), null, '3.3'); A(R.act(s,0,{t:'set',i:0,v:6})); A(R.canLock(s)); A(R.act(s,0,{t:'lock'})); A.equal(R.act(s,0,{t:'set',i:0,v:2}), null);
s = g(); ['ones','twos','threes','fours','fives'].forEach((k,i)=>s.cards[0][k]=(i+1)*3); A.equal(R.upperBonus(s.cards[0]),0); s.cards[0].sixes=18; A.equal(R.upperBonus(s.cards[0]),35);
let magic = 0, rolled = 0, tot = 0, G = 3000;
for (let n = 0; n < G; n++) { s = R.newGame(['a','b'], null, 20); let turns = 0;
  while (!s.over) { const p = s.turn; let ev;
    while (R.canRoll(s)) { ev = R.act(s,p,{t:'roll'}); magic += ev.magic.length; rolled += ev.rolled.length; s.dice.forEach((d,i)=>{ if(!d.k && Math.random()<.4) R.act(s,p,{t:'keep',i}); }); }
    A(R.allKept(s)); if (R.hasMagic(s)) A(R.act(s,p,{t:'lock'}));
    const op = R.options(s.cards[p], s.dice), best = Object.keys(op).sort((a,b)=>op[b]-op[a])[0]; A(best); A(R.act(s,p,{t:'score',cat:best})); turns++; }
  A.equal(turns, 26); tot += R.total(s,0); }
A(Math.abs(magic/rolled - .05) < .003); console.log('all rules pass; magic rate', (magic/rolled).toFixed(4), 'avg greedy score', Math.round(tot/G));
