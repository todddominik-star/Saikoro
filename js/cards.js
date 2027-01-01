// The game table's own deck: big corner numbers, linen paper, royal blue backs. All drawn here in code.
(function (root) {
  'use strict';
  const RED = '#c4172c', BLACK = '#17130f', BLUE = '#2443b0', GOLD = '#eab130', SKIN = '#f7dfc3';
  // Corner numbers as pen strokes, each in a box 20 wide and 28 tall.
  const GLYPH = { A: 'M1 28H7M13 28H19M4 28L9.300 1H10.700L16 28M6 18.500H14', K: 'M1 0H8M1 28H8M4.500 0V28M12.500 0H19M16 0L4.800 15.500M8.800 11L16 28M12.500 28H19', J: 'M7 0H19M14 0V20Q14 28 7.500 28Q1.500 28 1.500 21',
    Q: 'M10 0Q1.500 0 1.500 13Q1.500 26 10 26Q18.500 26 18.500 13Q18.500 0 10 0M6.500 20.500Q11 18 13.500 24Q15.500 29 19.500 27', 2: 'M2 7.500Q2.500 0 10 0Q18 0 18 7.500Q18 12 12.500 17L2 28H18.500V24', 3: 'M2.500 0H17.500L9.500 11.500Q18.500 11.500 18.500 19.500Q18.500 28 9.500 28Q2.500 28 1.500 22.500',
    4: 'M14 28V0L1.500 20H19M10.500 28H17.500', 5: 'M17 0H4.500L3.500 12.500Q6.500 10 10.500 10Q18.500 10 18.500 18.800Q18.500 28 9.500 28Q3 28 1.500 23', 6: 'M16.500 2Q14 0 11 0Q2 0 2 16.500Q2 28 10.300 28Q18.500 28 18.500 19.300Q18.500 11 10.500 11Q4 11 2 17.500', 7: 'M2 5V0H18.500Q10 12 8.500 28',
    8: 'M10 13Q3.500 13 3.500 6.500Q3.500 0 10 0Q16.500 0 16.500 6.500Q16.500 13 10 13Q1.500 13 1.500 20.500Q1.500 28 10 28Q18.500 28 18.500 20.500Q18.500 13 10 13', 9: 'M3.500 26Q6 28 9 28Q18 28 18 11.500Q18 0 9.700 0Q1.500 0 1.500 8.700Q1.500 17 9.500 17Q16 17 18 10.500', 10: 'M1 4.500L4.500 0V28M1 28H8M15 0Q10.500 0 10.500 14Q10.500 28 15 28Q19.500 28 19.500 14Q19.500 0 15 0' };
  // Suit shapes centered on 0,0, about 20 across.
  const SUIT = ['M0-11C3-6 10-2 10 4C10 8.500 4.500 10 1.300 5.800C1.500 9 2.500 10.500 4.500 11.500H-4.500C-2.500 10.500-1.500 9-1.300 5.800C-4.500 10-10 8.500-10 4C-10-2-3-6 0-11Z', 'M0 11C-3 5-10 1-10-5C-10-11-2.500-12 0-6C2.500-12 10-11 10-5C10 1 3 5 0 11Z',
    'M-1.200 3.500C-3 8-10 7-10 2C-10-2.500-6-4-3.300-2.400C-6.500-6-4-11 0-11C4-11 6.500-6 3.300-2.400C6-4 10-2.500 10 2C10 7 3 8 1.200 3.500C1.400 8 2.500 10.300 4.500 11.500H-4.500C-2.500 10.300-1.400 8-1.200 3.500Z', 'M0-12C2.500-7 5-4 8.500 0C5 4 2.500 7 0 12C-2.500 7-5 4-8.500 0C-5-4-2.500-7 0-12Z'];
  const ink = s => s % 2 ? RED : BLACK, pip = (s, x, y, k, turn) => `<path d="${SUIT[s]}" fill="${ink(s)}" transform="translate(${x} ${y}) scale(${k})${turn ? ' rotate(180)' : ''}"/>`;
  const L = 42, M = 60, Rr = 78; // pip columns
  const SPOTS = { 2: [[M,46],[M,122]], 3: [[M,46],[M,84],[M,122]], 4: [[L,46],[Rr,46],[L,122],[Rr,122]], 5: [[L,46],[Rr,46],[M,84],[L,122],[Rr,122]], 6: [[L,46],[Rr,46],[L,84],[Rr,84],[L,122],[Rr,122]], 7: [[L,46],[Rr,46],[M,65],[L,84],[Rr,84],[L,122],[Rr,122]],
    8: [[L,46],[Rr,46],[M,65],[L,84],[Rr,84],[M,103],[L,122],[Rr,122]], 9: [[L,45],[Rr,45],[L,71],[Rr,71],[M,84],[L,97],[Rr,97],[L,123],[Rr,123]], 10: [[L,45],[Rr,45],[M,58],[L,71],[Rr,71],[L,97],[Rr,97],[M,110],[L,123],[Rr,123]] };
  const paper = '<defs><pattern id="l" width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 .5H3M.5 0V3" stroke="#8a7a60" stroke-width=".35" opacity=".28"/></pattern></defs><rect x=".6" y=".6" width="118.800" height="166.800" rx="9" fill="#fffdf7" stroke="#b9ab92" stroke-width="1.200"/><rect x="1" y="1" width="118" height="166" rx="8.500" fill="url(#l)"/>';
  const corner = (r, s) => `<g><path d="${GLYPH[r]}" transform="translate(7.500 9) scale(1.120 1.060)" fill="none" stroke="${ink(s)}" stroke-width="3.100" stroke-linecap="square" stroke-linejoin="round"/>${pip(s, 18.800, 55, 1.060)}</g>`;
  // Half of a court card, drawn in the 64 x 50 box above the middle line, then turned over for the other half.
  function court(r, s) {
    const a = s % 2 ? RED : BLUE, b = s % 2 ? BLUE : RED, o = 'stroke="#17130f" stroke-width="1.100" stroke-linejoin="round"';
    const face = `<path d="M24 20Q24 37 32 38Q40 37 40 20Z" fill="${SKIN}" ${o}/><path d="M28 25.500H30M34 25.500H36M32 26V30H30.800M30 33.300Q32 34.500 34 33.300" fill="none" ${o}/>`;
    const robe = `<path d="M4 50Q6 38 24 36L32 43L40 36Q58 38 60 50Z" fill="${a}" ${o}/><path d="M24 36L32 50L40 36L36 35Q32 40 28 35Z" fill="${GOLD}" ${o}/><path d="M12 50Q13 43 20 41M52 50Q51 43 44 41" fill="none" stroke="${GOLD}" stroke-width="2"/><path d="M10 50L14 45L18 50ZM46 50L50 45L54 50Z" fill="${b}"/>`;
    let hair, hat, prop;
    if (r === 'K') { hair = `<path d="M22 19Q19 32 25 36Q24 28 25 21ZM42 19Q45 32 39 36Q40 28 39 21Z" fill="#8a5a2c" ${o}/><path d="M25 30Q26 43 32 45Q38 43 39 30Q36 32 35 31Q32 29.500 29 31Q28 32 25 30Z" fill="#8a5a2c" ${o}/><path d="M30 34Q32 35.300 34 34" fill="none" ${o}/>`;
      hat = `<path d="M21 20L19 7L26 13L32 4L38 13L45 7L43 20Z" fill="${GOLD}" ${o}/><path d="M21 17H43V21H21Z" fill="${b}" ${o}/><circle cx="32" cy="12.500" r="1.800" fill="${b}"/>`; prop = `<path d="M54 50V16M50 23H58" stroke="#17130f" stroke-width="4.200"/><path d="M54 50V16M50 23H58" stroke="${GOLD}" stroke-width="2.200"/><circle cx="54" cy="14" r="3.200" fill="${b}" ${o}/>`; }
    else if (r === 'Q') { hair = `<path d="M32 13Q17 13 18 30Q17 39 23 41Q26 36 25 24Q32 23 36 18Q39 22 39 26Q38 36 41 41Q47 39 46 30Q47 13 32 13Z" fill="#d8962f" ${o}/>`;
      hat = `<path d="M23 15L22 7L27 10L32 5L37 10L42 7L41 15Q32 11 23 15Z" fill="${GOLD}" ${o}/><circle cx="32" cy="9.800" r="1.500" fill="${a}"/>`; prop = `<path d="M53 50Q52 36 54 27" fill="none" stroke="#2f7a3f" stroke-width="2"/><path d="M53 40Q47 38 47 34Q52 34 53 40Z" fill="#2f7a3f"/>${[0,72,144,216,288].map(t => `<circle cx="54" cy="19.500" r="3.600" fill="${b}" ${o} transform="rotate(${t} 54 23)"/>`).join('')}<circle cx="54" cy="23" r="2.500" fill="${GOLD}" ${o}/>`; }
    else { hair = `<path d="M23 19Q19 31 21 36Q26 37 25.500 21ZM41 19Q45 31 43 36Q38 37 38.500 21Z" fill="${GOLD}" ${o}/>`;
      hat = `<path d="M20 20Q19 10 32 9Q45 10 44 20Q32 15 20 20Z" fill="${b}" ${o}/><path d="M42 15Q54 12 53 2Q43 3 39 12Z" fill="#fffdf7" ${o}/><path d="M41 14Q48 10 51 5" fill="none" ${o}/>`; prop = `<path d="M10 50V18" stroke="#17130f" stroke-width="3.800"/><path d="M10 50V18" stroke="#a8743c" stroke-width="2"/><path d="M10 7L14 18H6Z" fill="#dfe3ea" ${o}/>`; }
    return r === 'Q' ? hair + robe + prop + `<g>${face}</g>` + hat : prop + robe + face + hair + hat;
  }
  function front(c) {
    const s = Math.floor(c / 13), r = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'][c % 13], n = +r; let mid;
    if (n) mid = `<rect x="31" y="31" width="58" height="106" rx="2" fill="none" stroke="#2443b0" stroke-width=".9"/>` + SPOTS[n].map(([x, y]) => pip(s, x, y, n > 8 ? .78 : .92, y > 84)).join('');
    else if (r === 'A') { const rays = Array.from({ length: 24 }, (_, i) => `<path d="M0-${i % 2 ? 33 : 38}V-29" transform="rotate(${i * 15})" stroke="${GOLD}" stroke-width="2" stroke-linecap="round"/>`).join('');
      mid = `<g transform="translate(60 84)">${rays}<path d="${SUIT[s]}" fill="${ink(s)}" transform="scale(2.050)"/><path d="${SUIT[s]}" fill="none" stroke="#fffdf7" stroke-width=".7" transform="translate(0 ${s === 1 ? -1 : 1}) scale(1.450)"/></g>`; }
    else mid = `<g transform="translate(60 84) scale(.86) translate(-60 -84)"><rect x="28" y="34" width="64" height="100" fill="${s % 2 ? '#fdf0da' : '#eef1fb'}"/><g transform="translate(28 34)">${court(r, s)}</g><g transform="translate(92 134) rotate(180)">${court(r, s)}</g><path d="M28 84H92" stroke="${GOLD}" stroke-width="2.400"/>${pip(s, 37, 45, .62)}${pip(s, 83, 123, .62, 1)}<rect x="28" y="34" width="64" height="100" rx="2" fill="none" stroke="#2443b0" stroke-width="1.300"/></g>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 168" width="360" height="504">${paper}${mid}${corner(r, s)}<g transform="rotate(180 60 84)">${corner(r, s)}</g></svg>`;
  }
  // Royal blue back: a carved wood rosette on a lattice, the same either way up.
  function back() {
    const B = '#1f3da6', P = '#dfe6ff', ring = (n, r, l, w) => Array.from({ length: n }, (_, i) => `<path d="M0-${r}Q${w}-${r + l / 2} 0-${r + l}Q-${w}-${r + l / 2} 0-${r}Z" transform="rotate(${360 / n * i})"/>`).join('');
    const leaf = `<path d="M0 0Q14 2 20 14Q8 14 0 0ZM0 0Q2 14 14 20Q14 8 0 0Z"/><circle cx="18" cy="18" r="2"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 168" width="360" height="504"><defs><pattern id="d" width="8" height="8" patternUnits="userSpaceOnUse"><path d="M0 4L4 0L8 4L4 8Z" fill="none" stroke="#7f97ea" stroke-width=".8"/><circle cx="4" cy="4" r=".9" fill="#a9baf5"/></pattern></defs>
      <rect x=".6" y=".6" width="118.800" height="166.800" rx="9" fill="#fffdf7" stroke="#b9ab92" stroke-width="1.200"/><rect x="7" y="7" width="106" height="154" rx="4" fill="${B}"/><rect x="12" y="12" width="96" height="144" rx="2" fill="url(#d)" stroke="${P}" stroke-width="1.100"/>
      ${[[13,13,0],[107,13,90],[107,155,180],[13,155,270]].map(q => `<g fill="${P}" transform="translate(${q[0]} ${q[1]}) rotate(${q[2]})">${leaf}</g>`).join('')}
      <g transform="translate(60 84)"><circle r="40" fill="${B}" stroke="${P}" stroke-width="1.600"/><circle r="36.500" fill="none" stroke="${P}" stroke-width=".6"/><g fill="${P}">${ring(16, 22, 12, 5)}</g><circle r="20.500" fill="none" stroke="${P}" stroke-width="1"/><g fill="none" stroke="${P}" stroke-width="1.100">${ring(8, 6, 13, 8)}</g><circle r="4" fill="${P}"/></g></svg>`;
  }
  const url = s => 'data:image/svg+xml,' + encodeURIComponent(s.replace(/\n\s*/g, '')), cache = {};
  root.Cards = { front: c => cache[c] || (cache[c] = url(front(c))), back: url(back()) };
})(window);
