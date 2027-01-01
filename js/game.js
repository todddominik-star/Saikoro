// The game table: screens, the chooser, and game flow for Saikoro and Whistlet. The host phone (or the single shared phone) owns the game;
// the joining phone sends its taps to the host and shows what comes back.
(function () {
  'use strict';
  const VERSION = 'v3', PROTO = 3, R = window.Rules, H = window.Whist, D = window.Dice, $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const load = (k, d) => { try { const v = JSON.parse(localStorage.getItem('saikoro.' + k)); return v == null ? d : v; } catch (e) { return d; } };
  const save = (k, v) => { try { v == null ? localStorage.removeItem('saikoro.' + k) : localStorage.setItem('saikoro.' + k, JSON.stringify(v)); } catch (e) {} };
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clean = n => String(n || '').replace(/\s+/g, ' ').trim().slice(0, 12);

  // ---------- player colors ----------
  const COLORS = [['Cherry', '#a8162b'], ['Coral', '#ee6c5a'], ['Pumpkin', '#dd6b1f'], ['Peach', '#f7b48b'], ['Honey', '#e9a820'], ['Lemon', '#f6dc55'], ['Lime', '#a9cf46'], ['Meadow', '#4f9d3f'], ['Forest', '#1f5a35'], ['Mint', '#9fdcbd'], ['Teal', '#157f7d'], ['Turquoise', '#3fc0c4'], ['Sky', '#86c5ef'], ['Ocean', '#2577c4'], ['Navy', '#1d3566'], ['Periwinkle', '#98a2ec'], ['Violet', '#6a45b8'], ['Plum', '#5c1f58'], ['Lilac', '#cfa9e4'], ['Orchid', '#c750a6'], ['Rose', '#f3a3bb'], ['Cocoa', '#5b3a26'], ['Slate', '#5d6b78'], ['Pearl', '#f4efe4']];
  const okColor = n => Number.isInteger(n) && n >= 0 && n < COLORS.length;
  const lum = h => [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((t, c, i) => t + c * [.2126, .7152, .0722][i], 0);
  const inkOn = h => { const l = lum(h); return 1.05 / (l + .05) > (l + .05) / (lum('#120700') + .05) ? '#ffffff' : '#120700'; }; // whichever reads best
  const paint = n => `--pc:${COLORS[n][1]};--pi:${inkOn(COLORS[n][1])}`;
  const other = (want, taken) => okColor(want) && want !== taken ? want : [13, 4, 7, 19].find(n => n !== taken); // two players never match
  const fit = s => { const c = Array.isArray(s.colors) ? s.colors : []; const a = okColor(c[0]) ? c[0] : 13; s.colors = [a, other(c[1], a)]; return s; };
  const swatches = (cur, taken) => `<div class="sw" role="group" aria-label="Color">${COLORS.map((c, i) => `<button type="button" data-c="${i}" style="${paint(i)}" aria-label="${c[0]}${i === taken ? ', taken' : ''}" aria-pressed="${i === cur}" ${i === taken ? 'disabled' : ''}>${i === taken ? '×' : i === cur ? '✓' : ''}</button>`).join('')}</div>`;
  const wireSwatches = pick => $('sheetBox').querySelectorAll('.sw button').forEach(b => b.onclick = () => { $('sheetBox').querySelectorAll('.sw button').forEach(x => { if (!x.disabled) { x.textContent = x === b ? '✓' : ''; x.setAttribute('aria-pressed', x === b); } }); pick(+b.dataset.c); });

  let myId = load('id'); if (!myId) save('id', myId = Array.from(crypto.getRandomValues(new Uint32Array(3)), n => n.toString(36)).join(''));
  let myName = load('name', ''), myColor = okColor(load('color')) ? load('color') : 13, mode = 'home', S = null, link = null, them = null;
  let rolledNow = [], arriving = -1, queue = [], busy = false, sel = null, aim = -1, fresh = [], hold = 0, sheetKind = '', left = false, dropTimer = 0, lastFresh = null;
  Object.assign(Sound.on, load('sound', {}));
  const table = new D.Table($('dice')), homeTable = new D.Table($('homeTray').firstElementChild);
  const GAMES = { saikoro: 'Saikoro', whistlet: 'Whistlet' }, is = g => !!S && S.game === g;
  let holder = 0; // in one-phone Whistlet, who is holding the phone
  const seat = () => mode === 'solo' ? S.turn : mode === 'guest' ? 1 : 0;
  const online = () => mode === 'host' || mode === 'guest';
  const linked = () => !online() || !!(link && link.live);
  const mine = () => !!S && S.game !== 'lobby' && !S.over && S.turn === seat() && linked() && (S.game !== 'whistlet' || S.phase === 'play' && (mode !== 'solo' || holder === S.turn));

  // ---------- wood ----------
  (function wood() {
    const c = document.createElement('canvas'); c.width = 512; c.height = 768; const g = c.getContext('2d');
    let n = 7; const r = () => (n = n * 16807 % 2147483647) / 2147483647;
    for (let p = 0; p < 6; p++) { const y = p * 128, l = 25 + r() * 7;
      g.save(); g.beginPath(); g.rect(0, y, 512, 128); g.clip(); g.fillStyle = `hsl(${24 + r() * 4} 47% ${l}%)`; g.fillRect(0, y, 512, 128);
      const a = r() * 6, amp = 2 + r() * 5;
      for (let i = 0; i < 74; i++) { const yy = y + r() * 128, dark = r() < .62; g.strokeStyle = dark ? `rgba(38,17,5,${.06 + r() * .2})` : `rgba(226,160,92,${.04 + r() * .11})`; g.lineWidth = .5 + r() * 1.7;
        g.beginPath(); for (let x = 0; x <= 512; x += 16) g.lineTo(x, yy + amp * Math.sin(x / 512 * Math.PI * 2 + a) + 1.6 * Math.sin(x / 512 * Math.PI * 6 + yy)); g.stroke(); }
      if (p % 2) { const kx = 80 + r() * 350, ky = y + 40 + r() * 48; for (let i = 7; i > 0; i--) { g.strokeStyle = `rgba(34,14,4,${.34 - i * .035})`; g.lineWidth = 1.5; g.beginPath(); g.ellipse(kx, ky, i * 5.5, i * 2.6, 0, 0, 7); g.stroke(); } g.fillStyle = 'rgba(30,12,4,.55)'; g.beginPath(); g.ellipse(kx, ky, 5, 2.6, 0, 0, 7); g.fill(); }
      g.restore(); g.fillStyle = 'rgba(18,7,1,.65)'; g.fillRect(0, y, 512, 2.5); g.fillStyle = 'rgba(240,180,110,.16)'; g.fillRect(0, y + 2.5, 512, 1.5); }
    document.body.style.backgroundImage = `radial-gradient(ellipse at 50% 28%,rgba(255,190,110,.20),rgba(20,8,0,.42) 85%),url(${c.toDataURL('image/jpeg', .88)})`;
    document.body.style.backgroundSize = '100% 100%,512px 768px';
  })();

  // ---------- sheets ----------
  function sheet(kind, html, wire) { sheetKind = kind; $('sheetBox').innerHTML = html; $('sheet').hidden = false; $('sheet').scrollTop = 0; $('sheetBox').querySelectorAll('[data-go]').forEach(b => b.onclick = () => wire[b.dataset.go]()); }
  function closeSheet() { sheetKind = ''; $('sheet').hidden = true; $('sheetBox').innerHTML = ''; }
  const big = (go, text, soft) => `<button class="big ${soft ? 'soft' : ''}" data-go="${go}">${text}</button>`;
  const plain = (go, text) => `<button class="plain" data-go="${go}">${text}</button>`;
  function ask(title, note, value, then, back, color, taken) {
    const ok = () => { const n = clean($('ask').value); if (!n) { $('askErr').textContent = 'Type a name first'; return; } closeSheet(); then(n, color); };
    sheet('ask', `<h2 id="askT">${title}</h2><p>${note}</p><input id="ask" type="text" maxlength="12" autocomplete="off" aria-labelledby="askT" aria-describedby="askErr" value="${esc(value)}"><p class="err" id="askErr" aria-live="polite"></p><p>Pick a color</p>${swatches(color, taken)}${big('ok', 'OK')}${back ? plain('back', 'Back') : ''}`, { ok, back: closeSheet });
    $('ask').onkeydown = e => { if (e.key === 'Enter') ok(); }; $('ask').oninput = () => $('askErr').textContent = ''; wireSwatches(c => color = c); $('ask').focus();
  }
  const named = then => myName ? then() : ask('What should your scorecard say?', 'This phone will remember it.', '', (n, c) => { save('name', myName = n); save('color', myColor = c); then(); }, !!S || seenHome, myColor);
  let seenHome = false;

  // ---------- home ----------
  function screen(id) { ['home', 'lobby', 'game', 'whist'].forEach(x => $(x).hidden = x !== id); window.scrollTo(0, 0); }
  function home() {
    if (link) { link.close(); link = null; } clearTimeout(dropTimer); if (wt) wt.stop(); mode = 'home'; S = null; queue = []; busy = false; them = null; closeSheet(); release(); screen('home');
    const t = loadT('table'), one = loadT('one'), last = load('last'), was = load('role'), b = [];
    b.push(['host', t.names ? `Open the table with ${esc(t.names[1])}` : 'Host a table']);
    if (last) b.push(['again', `Join ${esc(last.name)}’s table`]); if (last && was === 'guest') b.reverse();
    b.push(['join', last ? 'Join with a different code' : 'Join a table'], ['solo', 'Share one phone']);
    $('homeButtons').innerHTML = b.map((x, i) => `<button class="big ${i ? 'soft' : ''}" data-h="${x[0]}">${x[1]}</button>`).join('');
    const go = { host: () => named(host), again: () => named(() => join(last.code)), join: () => named(askCode), solo: () => one.names ? startSolo() : named(() => ask('Who else is playing?', `${esc(myName)} and…`, load('name2', ''), (n, c) => { save('name2', n); save('color2', c); startSolo(n, c); }, true, other(load('color2', 4), myColor), myColor)) };
    $('homeButtons').querySelectorAll('button').forEach(x => x.onclick = () => { Sound.unlock(); go[x.dataset.h](); });
    $('homeFoot').innerHTML = `<button data-f="s">Settings</button><button data-f="r">Rules</button><span>${VERSION}</span>`;
    $('homeFoot').querySelector('[data-f=s]').onclick = settings; $('homeFoot').querySelector('[data-f=r]').onclick = () => pickRules();
    homeTable.d.forEach((d, i) => { d.x = D.slotX(i); d.y = 80; d.lift = 0; d.R = D.mul(D.rot(0, 0, 1, [.12, -.2, .06, .22, -.1][i]), D.FACE[[3, 5, 1, 6, 4][i]]); d.w = i === 2; });
    homeTable.draw(); if (!myName) named(() => {}); seenHome = true;
  }
  let homeRolling = false;
  $('homeTray').onclick = () => { if (homeRolling || still) return; homeRolling = true; Sound.unlock(); const v = [0,0,0,0,0].map(() => 1 + Math.floor(Math.random() * 6)); tumble(homeTable, [0,1,2,3,4], v, [], Math.floor(Math.random() * 1e9), () => 80, () => { homeRolling = false; }); };

  // ---------- saved games ----------
  // One record per table: { code, cur, names, colors, opp, games: { saikoro, whistlet }, recs }. 'table' is two phones, 'one' is one phone.
  function loadT(k) { const t = load(k) || {}; t.games = t.games || {};
    if (t.S) { t.games.saikoro = Object.assign(t.S, { game: 'saikoro' }); t.names = t.S.names; t.colors = t.S.colors; t.cur = 'saikoro'; delete t.S; } // from v2
    if (k === 'one' && !t.names) { const o = load('solo'); if (o) { t.games.saikoro = Object.assign(o, { game: 'saikoro' }); t.names = o.names; t.colors = fit(o).colors; t.recs = { saikoro: o.rec || [0, 0, 0] }; } }
    return t; }
  const key = () => mode === 'solo' ? 'one' : 'table';
  function keep(s) { const t = loadT(key()); if (link) t.code = link.code; if (them) t.opp = them.id; t.names = s.names; t.colors = s.colors; t.cur = s.game; if (s.game !== 'lobby') t.games[s.game] = s; if (mode === 'solo' && s.rec) { t.recs = t.recs || {}; t.recs[s.game] = s.rec; } save(key(), t); if (mode === 'solo') save('solo', null); }
  const standing = s => !s || s.over ? null : s.game === 'whistlet' ? s.score : [R.total(s, 0), R.total(s, 1)];
  function lobby(s) { const t = loadT(key()); return { game: 'lobby', seq: (s && s.seq || 0) + 1, names: s ? s.names : t.names, colors: s ? s.colors : t.colors, recs: { saikoro: recOf('saikoro'), whistlet: recOf('whistlet') }, saved: { saikoro: standing(t.games.saikoro), whistlet: standing(t.games.whistlet) } }; }
  function open(g, anew, s) { // starts or continues a game with the current names and colors
    const old = loadT(key()).games[g]; let n = old;
    if (anew || !old || old.over) n = g === 'whistlet' ? H.newGame(s.names, old ? 1 - old.dealer : null) : Object.assign(R.newGame(s.names, old && old.over ? R.nextStarter(old) : null, load('odds', R.DEFAULT_ODDS)), { game: g });
    n.names = s.names; n.colors = s.colors; n.rec = recOf(g); n.seq = s.seq + 1; return n;
  }

  // ---------- showing the right screen ----------
  let wt = null;
  function enter() { // draws whatever S is, from scratch
    closeSheet(); awake(); queue = []; busy = false; sel = null;
    if (is('lobby')) { screen('lobby'); drawLobby(); return; }
    if (is('whistlet')) { screen('whist'); wt = wt || new WTable({ felt: $('felt'), bar: $('wbar'), mine, still, solo: () => mode === 'solo', hint, name: p => S.names[p], paint: p => paint(S.colors[p]), play: c => act({ t: 'play', c }) }); if (mode === 'solo') holder = S.phase === 'play' ? S.turn : holder; const pass = mode === 'solo' && S.phase === 'play'; wt.snap(S, mode === 'solo' ? holder : me0(), pass); headers(); settle(pass); return; }
    screen('game'); snap(); if (S.over) finish();
  }
  function headers() { const a = is('whistlet') ? ['w0', 'w1'] : ['p0', 'p1'], L = me0() === 1 ? [1, 0] : [0, 1], live = !S.over && (is('saikoro') || S.phase === 'play');
    a.forEach((id, k) => { const q = L[k], el = $(id); el.className = 'who' + (k ? ' right' : '') + (live && q === S.turn ? ' on' : ''); el.style.cssText = paint(S.colors[q]); el.innerHTML = `<b>${is('whistlet') ? S.score[q] : R.total(S, q)}</b><span>${esc(S.names[q])}</span>`; }); }
  const renderAll = () => { if (!S || mode === 'home') return; if (is('saikoro')) render(); else if (is('whistlet')) { headers(); if (!busy) { wt.layout(); wt.say(); } } else drawLobby(); };

  // ---------- choosing a game ----------
  function drawLobby() {
    const L = me0() === 1 ? [1, 0] : [0, 1], chip = q => `<span class="chip" style="${paint(S.colors[q])}">${esc(S.names[q])}</span>`;
    $('lobbyWho').innerHTML = chip(L[0]) + chip(L[1]);
    const art = { saikoro: [5, 3, 6].map((v, i) => `<i style="transform:rotate(${[-10, 6, -4][i]}deg)">${D.svg(v)}</i>`).join(''), whistlet: [12, 24, 36].map((c, i) => `<img src="${Cards.front(c)}" alt="" style="transform:rotate(${[-14, 0, 14][i]}deg) translateY(${[3, 0, 3][i]}px)">`).join('') };
    const about = { saikoro: 'Dice, with a little magic', whistlet: 'Win the most tricks' };
    $('lobbyGames').innerHTML = Object.keys(GAMES).map(g => { const v = S.saved[g], r = S.recs[g], won = played(r) ? `Won: ${esc(S.names[L[0]])} ${r[L[0]]}, ${esc(S.names[L[1]])} ${r[L[1]]}${r[2] ? `, ties ${r[2]}` : ''}` : about[g];
      return `<div class="tile"><button class="open" data-g="${g}"><span class="art ${g}">${art[g]}</span><span class="txt"><strong>${GAMES[g]}</strong><em>${v ? `Continue, ${v[L[0]]} to ${v[L[1]]}` : 'Play'}</em><small>${won}</small></span></button>${v ? `<button class="anew" data-n="${g}">Start over</button>` : ''}</div>`; }).join('');
    $('lobbyGames').querySelectorAll('[data-g]').forEach(b => b.onclick = () => act({ t: 'pick', g: b.dataset.g }));
    $('lobbyGames').querySelectorAll('[data-n]').forEach(b => b.onclick = () => sheet('sure', `<h2>Start ${GAMES[b.dataset.n]} over?</h2><p>The game in progress will be thrown out.</p>${big('yes', 'Start over')}${plain('no', 'Keep it')}`, { yes: () => { closeSheet(); act({ t: 'pick', g: b.dataset.n, anew: true }); }, no: closeSheet }));
  }
  $('lobbyFoot').querySelectorAll('button').forEach(b => b.onclick = () => ({ set: settings, rules: () => pickRules(), leave: home })[b.dataset.f]());

  // ---------- one phone ----------
  function startSolo(name2, color2) { mode = 'solo'; const t = loadT('one'); if (name2) { t.names = [myName, name2]; t.colors = [myColor, color2]; } fit(t); save('one', t); S = lobby(); keep(S); enter(); }

  // ---------- two phones ----------
  const RECKEY = { saikoro: 'rec', whistlet: 'recw' }, recs = g => load(RECKEY[g], {});
  const played = r => Array.isArray(r) ? r[0] + r[1] + r[2] : 0, flip = r => [r[1], r[0], r[2]], okRec = r => Array.isArray(r) && r.length === 3 && r.every(n => Number.isInteger(n) && n >= 0);
  const recOf = g => mode === 'solo' ? (loadT('one').recs || {})[g] || [0, 0, 0] : them && recs(g)[them.id] || [0, 0, 0]; // host or one phone
  function merge(theirs) { if (!them || !theirs) return; Object.keys(GAMES).forEach(g => { const t = theirs[g]; if (!okRec(t)) return; const r = recs(g); if (played(t) > played(r[them.id])) { r[them.id] = flip(t); save(RECKEY[g], r); } }); }
  const keepRec = () => { if (!them || !S) return; const put = (g, v) => { if (!okRec(v)) return; const r = recs(g); r[them.id] = mode === 'guest' ? flip(v) : v; save(RECKEY[g], r); }; if (is('lobby')) Object.keys(GAMES).forEach(g => put(g, S.recs[g])); else put(S.game, S.rec); };
  const myRecs = id => { const o = {}; Object.keys(GAMES).forEach(g => o[g] = recs(g)[id] || null); return o; };
  const old = () => { link.close(); link = null; sheet('note', `<h2>One phone needs the update</h2><p>The two phones have different versions of the game. On each phone, close the game completely and open it again, then reconnect.</p>${big('ok', 'OK')}`, { ok: home }); };
  const forThem = s => s.game === 'whistlet' ? H.view(s, 1) : s;
  function host() {
    const t0 = loadT('table'); if (!t0.code) t0.code = Net.newCode(); save('table', t0); save('role', 'host');
    mode = 'host'; S = null; them = null; left = false; invite(t0.code);
    link = new Net.Link('host', t0.code, { status: status, drop: dropped, open: () => {}, msg: m => {
      if (m.t === 'hello') {
        if (m.v !== PROTO) { old(); return; }
        const name = clean(m.name) || 'Guest', t = loadT('table'); them = { id: String(m.id), name }; left = false; clearTimeout(dropTimer); merge(m.recs);
        if (t.opp && t.opp !== them.id) { t.games = {}; t.cur = null; S = null; } t.opp = them.id; t.names = [myName, name]; t.colors = [myColor, other(m.color, myColor)]; save('table', t);
        const cur = truth(), g = cur ? cur.game : t.cur, go = g && g !== 'lobby' && t.games[g] && !(t.games[g].over && !cur) ? g : null;
        S = go ? Object.assign(t.games[go], { names: t.names, colors: t.colors, rec: recOf(go) }) : lobby({ names: t.names, colors: t.colors, seq: cur ? cur.seq : 0 });
        S.seq++; keep(S); keepRec(); link.send({ t: 'welcome', v: PROTO, id: myId, name: myName }); link.send({ t: 'recs', r: myRecs(them.id) }); link.send({ t: 'state', s: forThem(S) }); enter();
      } else if (!them) return;
      else if (m.t === 'act' && S) apply(1, m.a);
      else if (m.t === 'recs' && S) { merge(m.r); const s = JSON.parse(JSON.stringify(truth())); if (s.game === 'lobby' ? Object.keys(GAMES).some(g => played(recOf(g)) > played(s.recs[g])) : played(recOf(s.game)) > played(s.rec)) { if (s.game === 'lobby') s.recs = { saikoro: recOf('saikoro'), whistlet: recOf('whistlet') }; else s.rec = recOf(s.game); s.seq++; push(s, { t: 'me' }); } }
      else if (m.t === 'bye') { left = true; link.lost(); }
    } });
  }
  function join(code) {
    mode = 'guest'; S = null; them = null; left = false; save('role', 'guest'); joining('Looking for the other phone…');
    const okState = s => s && Array.isArray(s.names) && (s.game === 'lobby' && s.saved && s.recs || s.game === 'saikoro' && Array.isArray(s.dice) || s.game === 'whistlet' && Array.isArray(s.hands));
    link = new Net.Link('guest', code, { status, drop: dropped, open: () => { const l = load('last'); link.send({ t: 'hello', v: PROTO, id: myId, name: myName, color: myColor, recs: l && l.code === code && l.id ? myRecs(l.id) : null }); }, msg: m => {
      if (m.t === 'welcome') { if (m.v !== PROTO) { old(); return; } them = { id: String(m.id), name: clean(m.name) || 'Host' }; left = false; clearTimeout(dropTimer); save('last', { code, name: them.name, id: them.id }); link.send({ t: 'recs', r: myRecs(them.id) }); }
      else if (m.t === 'recs') merge(m.r);
      else if (m.t === 'state' && them && okState(m.s)) { fit(m.s); if (!S || sheetKind === 'drop' || !m.ev) { S = m.s; keepRec(); enter(); } else { queue.push(m); next(); } }
      else if (m.t === 'full') { link.close(); link = null; sheet('note', `<h2>That table is full</h2><p>Someone else is already playing there.</p>${big('ok', 'OK')}`, { ok: home }); }
      else if (m.t === 'bye') { left = true; link.lost(); }
    } });
  }

  const ANYTIME = { again: () => S.over, pick: () => is('lobby'), table: () => !is('lobby'), deal: () => is('whistlet') && S.phase === 'done' && !S.over };
  function act(a) {
    if (!S || !linked()) return;
    if (ANYTIME[a.t]) { if (!ANYTIME[a.t]()) return; } else if (busy || queue.length || !mine()) return;
    if (a.t !== 'set' && a.t !== 'keep') { if (Date.now() < hold) return; hold = Date.now() + 450; }
    if (a.t === 'lock') flash();
    if (mode === 'guest') link.send({ t: 'act', a }); else apply(seat(), a);
  }
  function apply(p, a) { // host or single phone only
    if (!a || typeof a !== 'object' || !S) return;
    let ev = null; const s = JSON.parse(JSON.stringify(truth()));
    if (a.t === 'pick' && s.game === 'lobby' && GAMES.hasOwnProperty(a.g)) { push(open(a.g, a.anew === true, s), { t: 'open', p }); return; }
    if (a.t === 'table' && s.game !== 'lobby') { push(lobby(s), { t: 'open', p }); return; }
    if (a.t === 'again' && s.over) { push(open(s.game, false, s), { t: 'open', p }); return; }
    if (a.t === 'odds' && [0, 8, 12, 20, 30].includes(a.n)) { save('odds', a.n); if (s.game === 'saikoro') { s.odds = a.n; s.seq++; push(s, { t: 'odds' }); } return; }
    if (a.t === 'me') { // new name or color; q says who in one-phone games
      const q = mode === 'solo' && a.q === 1 ? 1 : mode === 'solo' ? 0 : p, n = clean(a.name); if (n) s.names[q] = n;
      if (okColor(a.color) && a.color !== s.colors[1 - q]) s.colors[q] = a.color; s.seq++; if (them && q === 1) them.name = s.names[1]; push(s, { t: 'me' }); return; }
    if (s.game === 'lobby') return;
    const G = s.game === 'whistlet' ? H : R; ev = G.act(s, p, a); if (!ev) return;
    if (ev.over) { const w = G.winner(s); s.rec = s.rec.slice(); s.rec[w < 0 ? 2 : w]++; }
    push(s, ev);
  }
  const truth = () => queue.length ? queue[queue.length - 1].s : S;
  function push(s, ev) { keep(s); if (link) link.send({ t: 'state', s: forThem(s), ev: s.game === 'whistlet' ? H.viewEv(ev, 1) : ev }); queue.push({ s, ev }); next(); }

  function next() {
    if (busy || !queue.length) return;
    const { s, ev } = queue.shift(); S = s; sel = null; keepRec();
    if (ev.t === 'open') { const rest = queue; enter(); queue = rest; Sound.turn(); if (is('whistlet') && mode !== 'solo' && S.tricks[0] + S.tricks[1] === 0 && S.lead === null) deal(); next(); return; }
    if (ev.t === 'me' || !is('saikoro')) { if (is('whistlet') && ev.t !== 'me') { whistStep(ev); return; } if (is('whistlet')) { wt.S = S; } renderAll(); next(); return; }
    const me = seat();
    if (ev.t === 'roll') {
      busy = true; rolledNow = ev.rolled; fresh = ev.magic.slice(); aim = -1; closeIf('menu'); render();
      const cb = () => glide(200, () => { busy = false; if (ev.magic.length) { Sound.magic(); Sound.buzz([20, 40, 20]); } render(); next(); });
      const d = S.dice, stay = d.map((x, i) => i).filter(i => !ev.rolled.includes(i));
      if (still) { place(); cb(); return; }
      table.d.forEach((x, i) => { if (ev.rolled.includes(i)) x.w = false; });
      tumble(table, ev.rolled, d.map(x => x.v), stay, ev.seed, () => D.ROW_Y, cb, true); return;
    }
    if (ev.t === 'keep') { Sound.keep(); Sound.buzz(8); arriving = ev.i; glide(170); }
    else if (ev.t === 'set') { Sound.keep(); spin(ev.i); const i = fresh.indexOf(ev.i); if (i >= 0) fresh.splice(i, 1); aim = fresh.length ? fresh[0] : ev.i; }
    else if (ev.t === 'lock') { Sound.score(); aim = -1; }
    else if (ev.t === 'score') {
      lastFresh = ev.who + ev.cat; const who = mode !== 'solo' && ev.who === me0() ? 'You' : S.names[ev.who];
      const lines = [`${who} scored ${ev.pts} in ${R.LABEL[ev.cat]}`]; if (ev.extra) lines.push('Extra 5 of a kind: +100!'); if (ev.bonus) lines.push('Upper bonus: +35!');
      toast(lines); (ev.extra || ev.bonus || ev.cat === 'five' && ev.pts ? Sound.big : Sound.score)(); away();
      if (ev.over) { busy = true; render(); setTimeout(() => { if (mode === 'home') return; busy = false; render(); finish(); next(); }, 1700); return; }
      if (online() && S.turn === me) setTimeout(() => { if (mine()) { Sound.turn(); Sound.buzz([60, 60, 60]); } }, 900);
    }
    render(); next();
  }
  const me0 = () => mode === 'guest' ? 1 : 0;
  const closeIf = k => { if (sheetKind === k) closeSheet(); };

  // ---------- Whistlet flow ----------
  function deal() { busy = true; headers(); wt.run(S, { t: 'deal' }, () => { busy = false; headers(); settle(mode === 'solo'); next(); }); }
  function whistStep(ev) {
    closeIf('menu');
    if (ev.t === 'deal') { closeSheet(); if (mode === 'solo') { enter(); next(); } else deal(); return; }
    busy = true; $('w0').classList.remove('on'); $('w1').classList.remove('on');
    wt.run(S, ev, () => { if (!is('whistlet')) return; busy = false; headers(); settle(mode === 'solo' && S.phase === 'play' && S.turn !== holder); if (online() && mine() && ev.p !== me0()) { Sound.buzz(ev.won === undefined ? 30 : 15); } next(); });
  }
  function settle(pass) { // whatever should be on top once the cards stop moving
    if (S.over) { finish(); return; } if (S.phase === 'done') { dealOver(); return; }
    if (pass && mode === 'solo') { const to = S.turn; holder = to; wt.snap(S, to, true); $('whist').classList.add('covered'); sheet('pass', `<h2>Pass the phone to ${esc(S.names[to])}</h2><p>${S.lead === null ? `${esc(S.names[to])} leads.` : `${esc(S.names[1 - to])} played the ${H.name(S.lead)}.`}</p>${big('ok', `I’m ${esc(S.names[to])}`)}${plain('table', 'Pick another game')}`, { ok: () => { closeSheet(); wt.snap(S, to, false); headers(); }, table: () => act({ t: 'table' }) }); }
  }
  function dealOver() { const r = S.result, a = S.tricks, L = me0() === 1 ? [1, 0] : [0, 1], w = r.win, head = w < 0 ? 'All square' : mode !== 'solo' && w === me0() ? 'You won this deal' : `${esc(S.names[w])} won this deal`;
    if (w < 0 || mode === 'solo' || w === me0()) Sound.big(); else Sound.score();
    sheet('deal', `<h2>${head}</h2><p>${w < 0 ? '13 tricks each, so nobody scores.' : `${a[w]} tricks to ${a[1 - w]} scores ${r.pts}.`}</p><table>${L.map(p => `<tr><td><i class="dot" style="${paint(S.colors[p])}"></i>${esc(S.names[p])}</td><td>${S.score[p]}</td></tr>`).join('')}</table><p>First to ${H.TARGET} wins</p>${big('deal', 'Deal the next hand')}${plain('table', 'Pick another game')}`, { deal: () => act({ t: 'deal' }), table: () => act({ t: 'table' }) }); }

  function snap() { fresh = []; sel = null; aim = -1; place(); render(); }
  function finish() {
    const wh = is('whistlet'), w = (wh ? H : R).winner(S), a = wh ? S.score[0] : R.total(S, 0), b = wh ? S.score[1] : R.total(S, 1), order = w === 1 ? [1, 0] : [0, 1], t = { 0: a, 1: b };
    const head = w < 0 ? 'It’s a tie!' : mode !== 'solo' && w === me0() ? 'You win!' : `${esc(S.names[w])} wins!`;
    if (w < 0 || mode === 'solo' || w === me0()) Sound.win(); else Sound.score();
    const g = S.rec, rec = `${esc(S.names[0])} ${g[0]}, ${esc(S.names[1])} ${g[1]}${g[2] ? `, ties ${g[2]}` : ''}`;
    sheet('over', `<h2>${head}</h2><table>${order.map(p => `<tr><td><i class="dot" style="${paint(S.colors[p])}"></i>${esc(S.names[p])}</td><td>${t[p]}</td></tr>`).join('')}</table><p>Games won: ${rec}</p>${big('again', 'Play again')}${big('table', 'Pick another game', true)}${wh ? '' : plain('look', 'Look at the scorecard')}${plain('home', 'Leave the table')}`,
      { again: () => act({ t: 'again' }), table: () => act({ t: 'table' }), look: closeSheet, home });
  }

  // ---------- connection screens ----------
  function invite(code) {
    const url = location.origin + location.pathname.replace(/index\.html$/, '') + '#join=' + code, q = qrcode(0, 'M'); q.addData(url); q.make();
    sheet('wait', `<h2>Your table is open</h2><p>Scan this with the other phone’s camera, or choose “Join a table” there and type the code.</p><div class="qr" role="img" aria-label="QR code to join">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div><div class="code">${code}</div><p id="net" aria-live="polite">Opening the table…</p>${navigator.share ? big('share', 'Send a link', true) : ''}${plain('home', 'Cancel')}`,
      { share: () => navigator.share({ title: 'Saikoro', text: 'Come sit at my game table', url }).catch(() => {}), home });
  }
  function askCode() {
    const ok = () => { const c = $('codeIn').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 4) { $('codeErr').textContent = 'The code is 4 letters'; return; } join(c); };
    sheet('code', `<h2 id="codeT">Type the 4-letter code</h2><p>It’s on the phone that’s hosting.</p><input id="codeIn" class="code" type="text" maxlength="4" autocapitalize="characters" autocomplete="off" spellcheck="false" aria-labelledby="codeT" aria-describedby="codeErr"><p class="err" id="codeErr" aria-live="polite"></p>${big('ok', 'Join')}${plain('home', 'Back')}`, { ok, home });
    $('codeIn').style.textTransform = 'uppercase'; $('codeIn').oninput = () => $('codeErr').textContent = ''; $('codeIn').onkeydown = e => { if (e.key === 'Enter') ok(); }; $('codeIn').focus();
  }
  const joining = t => sheet('wait', `<h2>Joining</h2><p id="net" aria-live="polite">${t}</p>${plain('home', 'Cancel')}`, { home });
  function status(k) {
    const el = $('net'); if (!el) return;
    el.textContent = { waiting: 'Waiting for the other phone…', notfound: 'Can’t find that table yet. Check the code, and that the other phone has the table open. Still looking…', reopening: 'Reopening your table. This can take up to a minute…', nonet: 'Can’t reach the internet to link the phones. Check the Wi-Fi. Still trying…', unsupported: 'This browser can’t link phones. Please use Chrome.' }[k] || '';
  }
  function dropped() {
    if (!S) return; clearTimeout(dropTimer); renderAll();
    dropTimer = setTimeout(() => { if (link && link.live) return; const n = esc(them ? them.name : 'the other phone');
      sheet('drop', `<h2>Game paused</h2><p>${left ? `${n} left the table.` : `Lost touch with ${n}.`} Your game is saved and picks up right here when both phones are back.</p>${mode === 'host' ? `<p>Table code: <b>${link.code}</b></p>` : ''}<p id="net" aria-live="polite">Waiting…</p>${plain('home', 'Back to start')}`, { home }); }, left ? 0 : 1200);
  }

  // ---------- menu ----------
  const menu = () => { if (!S) return; sheet('menu', `<h2>${GAMES[S.game]}</h2>${big('close', 'Back to the game')}${big('rules', 'Rules', true)}${big('set', 'Settings', true)}${big('table', 'Pick another game', true)}${plain('home', 'Leave the table')}<p>Your game is saved either way.</p>`, { close: resume, rules: () => rules(S.game), set: settings, table: () => act({ t: 'table' }), home }); };
  $('menu').onclick = menu; $('wmenu').onclick = menu;
  function resume() { closeSheet(); if (S && S.over) finish(); else if (is('whistlet') && S.phase === 'done' && !busy) dealOver(); else if (is('whistlet') && mode === 'solo' && wt.V && wt.V.hide) settle(true); }
  function pickRules() { sheet('which', `<h2>Rules</h2>${Object.keys(GAMES).map(g => big(g, GAMES[g], true)).join('')}${plain('no', 'Close')}`, { saikoro: () => rules('saikoro'), whistlet: () => rules('whistlet'), no: closeSheet }); }
  function settings() {
    const solo = mode === 'solo', me = me0(), dice = !S || is('saikoro'), cur = S && dice ? S.odds : load('odds', R.DEFAULT_ODDS), o = [[8, '1 in 8 (lots)'], [12, '1 in 12'], [20, '1 in 20'], [30, '1 in 30 (rare)'], [0, 'Off']];
    const who = solo ? [0, 1] : [me], ed = who.map(q => ({ q, name: S ? S.names[q] : myName, color: S ? S.colors[q] : myColor }));
    const block = (e, i) => `<label>${solo ? `Player ${i + 1}` : 'Your name'}<input id="sName${i}" type="text" maxlength="12" autocomplete="off" value="${esc(e.name)}"></label><button type="button" class="pickc" data-i="${i}" style="${paint(e.color)}">Color: <span>${COLORS[e.color][0]}</span></button>`;
    const draw = () => { sheet('set', `<h2>Settings</h2>${ed.map(block).join('')}${dice ? `<label>Magic dice in Saikoro<select id="sOdds">${o.map(x => `<option value="${x[0]}" ${x[0] === odds ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></label>` : ''}<label class="tick">Sound<input id="sSnd" type="checkbox" ${snd ? 'checked' : ''}></label><label class="tick">Vibration<input id="sBuz" type="checkbox" ${buz ? 'checked' : ''}></label>${big('ok', 'Done')}`, { ok });
      $('sheetBox').querySelectorAll('.pickc').forEach(b => b.onclick = () => { read(); choose(+b.dataset.i); }); };
    let odds = cur, snd = Sound.on.sound, buz = Sound.on.buzz;
    const read = () => { ed.forEach((e, i) => e.name = clean($('sName' + i).value) || e.name); if (dice) odds = +$('sOdds').value; snd = $('sSnd').checked; buz = $('sBuz').checked; };
    const choose = i => { const e = ed[i], taken = solo ? ed[1 - i].color : S ? S.colors[1 - me] : -1; sheet('color', `<h2>${esc(e.name || 'Your')}${e.name ? '’s' : ''} color</h2>${swatches(e.color, taken)}${plain('back', 'Back')}`, { back: draw }); wireSwatches(c => { e.color = c; draw(); }); };
    const ok = () => { read(); Object.assign(Sound.on, { sound: snd, buzz: buz }); save('sound', Sound.on);
      const m = ed[0]; if (m.name) save('name', myName = m.name); save('color', myColor = m.color); if (solo) { save('name2', ed[1].name); save('color2', ed[1].color); }
      resume(); const send = a => mode === 'guest' ? link && link.send({ t: 'act', a }) : apply(me, a);
      if (!S) { save('odds', odds); home(); return; }
      ed.forEach(e => { if (e.name !== S.names[e.q] || e.color !== S.colors[e.q]) send({ t: 'me', q: e.q, name: e.name, color: e.color }); });
      if (odds !== cur) send({ t: 'odds', n: odds }); if (online() && !(link && link.live)) dropped(); };
    draw();
  }
  function rules(g) { sheet('rules', `<h2>${GAMES[g]} rules</h2><div class="rules" tabindex="0">${RULEBOOK[g].map(x => `<h3>${x[0]}</h3>${x[1].map(y => { const [n, t] = y.split('|'); return `<div><b>${n}</b>${t}</div>`; }).join('')}`).join('')}</div>${big('ok', 'Close')}`, { ok: resume }); }

  // ---------- moving dice ----------
  let tokens = new WeakMap();
  function run(tb, ms, step, done) { const k = {}; tokens.set(tb, k); const t0 = performance.now(); const f = now => { if (tokens.get(tb) !== k) return; const t = Math.min(1, Math.max(0, (now - t0) / ms)); step(t, now - t0); tb.draw(); if (t < 1) requestAnimationFrame(f); else if (done) done(); }; requestAnimationFrame(f); }
  const ease = t => 1 - Math.pow(1 - t, 3);
  const spot = i => ({ x: D.slotX(i), y: S.dice[i].k ? D.KEEP_Y : D.ROW_Y });
  function place() { tokens.delete(table); table.d.forEach((d, i) => { const p = spot(i); d.x = S.roll ? p.x : 600; d.y = p.y; d.lift = 0; d.R = D.FACE[S.dice[i].v]; d.w = S.dice[i].w; }); table.draw(); }
  function glide(ms, done) { const from = table.d.map(d => ({ x: d.x, y: d.y })); table.d.forEach((d, i) => { d.w = S.dice[i].w; d.R = D.FACE[S.dice[i].v]; }); run(table, still ? 1 : ms, t => { const e = ease(t); table.d.forEach((d, i) => { const p = spot(i); d.x = from[i].x + (p.x - from[i].x) * e; d.y = from[i].y + (p.y - from[i].y) * e; d.lift = .35 * Math.sin(Math.PI * t) * (Math.abs(p.y - from[i].y) > 2 ? 1 : 0); }); }, done); }
  function spin(i) { table.d.forEach((d, n) => { const p = spot(n); d.x = p.x; d.y = p.y; d.lift = 0; d.R = D.FACE[S.dice[n].v]; }); const d = table.d[i], end = D.FACE[S.dice[i].v]; run(table, still ? 1 : 260, t => { d.R = D.mul(D.rot(.8, .6, 0, (1 - ease(t)) * 2.2), end); d.lift = .3 * Math.sin(Math.PI * t); }); }
  function away() { const from = table.d.map(d => d.x); run(table, still ? 1 : 320, t => table.d.forEach((d, i) => { d.x = from[i] + 480 * t * t; })); }
  function tumble(tb, rolled, values, stay, seed, rowY, done, haptic) {
    const p = D.plan(rolled, values, stay, seed), n = p.dice[0].path.length, settle = .28; Sound.roll(p.hits);
    if (haptic) { let last = -1; p.hits.filter(h => h.v > 150 && h.t - last > .09 && (last = h.t, true)).slice(0, 6).forEach(h => setTimeout(() => Sound.buzz(9), h.t * 1000)); }
    run(tb, (p.dur + settle) * 1000, (_, ms) => { const f = Math.min(n - 1, Math.max(0, Math.floor(ms / 1000 * 120))), s = Math.max(0, Math.min(1, (ms / 1000 - p.dur) / settle)), e = s * s * (3 - 2 * s);
      p.dice.forEach(b => { const d = tb.d[b.i], [x, y] = b.path[f]; d.x = x + (D.slotX(b.i) - x) * e; d.y = y + (rowY(b.i) - y) * e; d.lift = b.lift[f] + .12 * Math.sin(Math.PI * s); d.R = s > 0 ? D.mul(D.rot(0, 0, 1, b.yaw * (1 - e)), D.FACE[values[b.i]]) : b.R[f]; }); }, done);
  }
  let toastT = 0;
  function toast(lines) { const t = $(is('whistlet') ? 'wtoast' : 'toast'); t.textContent = ''; lines.forEach(l => { const d = document.createElement('div'); d.textContent = l; t.append(d); }); t.classList.remove('hint'); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1500 + 500 * (lines.length - 1)); }

  // ---------- drawing the screen ----------
  function render() {
    if (!is('saikoro') || mode === 'home') return;
    const my = mine(), p = S.turn, me = seat(), L = me0() === 1 ? [1, 0] : [0, 1], magic = S.dice.map((d, i) => i).filter(i => S.dice[i].w), name = S.names[p];
    headers();
    const picking = !busy && S.roll > 0 && magic.length > 0 && !S.locked;
    if (!picking) { if (!busy) aim = -1; } else if (!magic.includes(aim)) aim = fresh.length ? fresh[0] : magic[0];
    const waitTurn = S.roll === 0 && !busy && !S.over;
    $('carve').textContent = waitTurn ? (mode === 'solo' ? `${name}’s turn` : my ? 'Your turn' : `${name}’s turn`) : ''; $('carve').classList.toggle('on', waitTurn);
    const sp = $('spots'); sp.textContent = ''; $('sparks').textContent = '';
    if (S.roll > 0) S.dice.forEach((d, i) => { const b = document.createElement('button'), y = d.k ? D.KEEP_Y : D.ROW_Y, moving = busy && !d.k; if (busy && (moving || rolledNow.includes(i))) return;
      b.style.left = D.slotX(i) / D.W * 100 + '%'; b.style.top = y / D.H * 100 + '%'; b.className = (d.w ? 'm ' : d.k ? 'k ' : '') + (picking && i === aim ? 'aim ' : '') + (i === arriving ? 'late' : '');
      b.setAttribute('aria-label', `${d.w ? 'Magic die' : 'Die'} ${d.v}${d.k ? ', kept' : ''}`); if (!table.gl) b.innerHTML = D.svg(d.v);
      b.dataset.a = 'die:' + i;
      sp.append(b);
      if (d.w) for (let k = 0; k < 5; k++) { const s = document.createElement('i'), a = k * 2.4 + i; s.style.left = (D.slotX(i) + 29 * Math.cos(a)) / D.W * 100 + '%'; s.style.top = (y + 3 + 30 * Math.sin(a)) / D.H * 100 + '%'; s.style.animationDelay = -k * .37 + 's'; $('sparks').append(s); } });
    arriving = -1;
    // the row under the dice: "Pick one", or a hint
    const pk = $('pick'), rolls = 3 - S.roll, rl = rolls === 1 ? '1 roll left' : `${rolls} rolls left`;
    if (picking) {
      const n = magic.indexOf(aim) + 1; pk.innerHTML = `<div>${my ? '' : esc(name) + ': '}${magic.length > 1 ? `Magic die ${n} of ${magic.length}` : 'Magic die'}${my ? ', pick one' : ''}${S.roll < 3 ? ` (${rl})` : ''}</div><div class="faces ${my ? '' : 'watch'}"></div>`;
      for (let v = 1; v < 7; v++) { const b = document.createElement('button'); b.innerHTML = D.svg(v); b.setAttribute('aria-label', 'Make it ' + v); b.setAttribute('aria-pressed', S.dice[aim].v === v); b.dataset.v = v; pk.lastChild.append(b); }
    } else pk.innerHTML = `<div id="hint">${busy ? '' : S.over ? 'Game over' : S.roll === 0 ? '' : my ? (R.canScore(S) ? 'Tap a score line, then the button to confirm' : `Tap dice to keep them. ${rl}`) : R.canScore(S) ? `${esc(name)} is choosing a score` : `${esc(name)} has ${rl}`}</div>`;
    // the big button
    const m = $('main'), loose = S.roll === 0 ? 5 : S.dice.filter(d => !d.k).length, opt = S.roll > 0 && !S.over ? R.options(S.cards[p], S.dice) : {};
    let text, cls = 'idle', go = null;
    if (busy) text = S.over ? 'Game over' : 'Rolling…'; else if (S.over) { text = 'See the result'; cls = ''; go = finish; }
    else if (!my) text = online() && !(link && link.live) ? 'Paused' : `Waiting for ${name}`;
    else if (R.canRoll(S)) { text = `Roll ${loose === 1 ? '1 die' : loose + ' dice'}`; cls = ''; go = () => act({ t: 'roll' }); }
    else if (R.canLock(S)) { text = magic.length > 1 ? 'Keep magic values' : 'Keep magic value'; cls = 'magic'; go = () => act({ t: 'lock' }); }
    else if (sel) { const x = R.earnsExtra(S.cards[p], S.dice) ? 100 : 0; text = `Score ${opt[sel] + x} in ${R.LABEL[sel]}`; cls = 'gold'; go = () => act({ t: 'score', cat: sel }); }
    else text = 'Choose a score line';
    m.querySelector('.lbl').textContent = text; if (m.className !== cls) m.className = cls; mainGo = go; rainbow(cls === 'magic');
    // the scorecard
    const can = my && !busy && R.canScore(S), prev = !busy && S.roll > 0 && !S.over;
    const cell = (q, k) => { const v = S.cards[q][k]; const st = `style="${paint(S.colors[q])}"`; if (v !== null) return `<b ${st} class="c ${lastFresh === q + k ? 'f' : ''}">${v}${k === 'five' && S.extra[q] ? `<small>+${S.extra[q] * 100}</small>` : ''}</b>`; if (prev && q === p && k in opt) return `<b class="p ${opt[k] ? '' : 'z'}">${opt[k]}</b>`; return `<b ${st} class="e"></b>`; };
    const row = k => { const open = can && k in opt; return `<button class="row ${open ? 'can' : ''} ${sel === k ? 'sel' : ''} ${lastFresh && lastFresh.slice(1) === k ? 'fresh' : ''}" data-a="row:${k}">${`<span>${R.LABEL[k]}</span>`}${cell(L[0], k)}${cell(L[1], k)}</button>`; };
    const hd = `<div class="hd"><i></i>${L.map(q => `<span style="${paint(S.colors[q])}" class="${q === p && !S.over ? 'on' : ''}">${esc(S.names[q])}</span>`).join('')}</div>`;
    const bon = q => { const u = R.upperSum(S.cards[q]); return u >= 63 ? `<b style="${paint(S.colors[q])}" class="c">+35</b>` : `<b><small class="u">${u}</small></b>`; };
    $('card').innerHTML = `<div class="col">${hd}${R.UPPER.map(row).join('')}<div class="row"><span>Bonus (63)</span>${bon(L[0])}${bon(L[1])}</div></div><div class="col">${hd}${R.LOWER.map(row).join('')}</div>`;
    lastFresh = busy ? lastFresh : null;
  }
  // ---------- touch ----------
  // A press belongs to whatever it started on, even if the finger slides a little or the screen redraws under it.
  let mainGo = null;
  function doTap(k) {
    const [what, v] = k.split(':'); if (!is('saikoro')) return;
    if (what === 'main') { if (mainGo) mainGo(); return; }
    if (busy || !mine()) return;
    if (what === 'die') { const i = +v, d = S.dice[i]; if (d.w) { if (!S.locked) { aim = i; render(); } } else if (S.locked) return; else if (S.roll === 3) hint('That was the last roll, so all dice are kept'); else act({ t: 'keep', i }); return; }
    if (S.roll === 0) return;
    if (!R.canScore(S)) { if (R.canLock(S)) { hint('Keep your magic dice first'); extra = performance.now(); } else hint('Keep all five dice to score'); return; }
    if (S.cards[S.turn][v] !== null) return; if (!(v in R.options(S.cards[S.turn], S.dice))) { hint('This 5 of a kind has to go in a lit line (rule 7.2)'); return; } sel = v; Sound.keep(); render();
  }
  const away2 = (r, x, y) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
  function target(e) { const t = e.target.closest('[data-a]'); if (t) return t; let best = null, bd = 18; $('spots').querySelectorAll('[data-a]').forEach(b => { const d = away2(b.getBoundingClientRect(), e.clientX, e.clientY); if (d < bd) { bd = d; best = b; } }); return best; }
  let press = null;
  const G0 = $('game'), faceAt = x => { const f = [...$('pick').querySelectorAll('.faces button')]; if (!f.length) return -1; return f.map((b, i) => { const r = b.getBoundingClientRect(); return [Math.abs((r.left + r.right) / 2 - x), i]; }).sort((a, b) => a[0] - b[0])[0][1]; };
  const heat = i => $('pick').querySelectorAll('.faces button').forEach((b, n) => b.classList.toggle('hot', n === i));
  G0.addEventListener('pointerdown', e => {
    if (press) return; const faces = $('pick').querySelector('.faces:not(.watch)'), pr = $('pick').getBoundingClientRect();
    if (faces && e.clientY > pr.top + 14 && e.clientY < pr.bottom + 7) { press = { id: e.pointerId, strip: true, y: e.clientY, die: aim }; heat(faceAt(e.clientX)); } // the whole strip counts
    else { const t = target(e); if (!t) return; press = { id: e.pointerId, k: t.dataset.a, x: e.clientX, y: e.clientY }; }
    try { G0.setPointerCapture(e.pointerId); } catch (x) {}
  });
  G0.addEventListener('pointermove', e => { if (press && press.strip && e.pointerId === press.id) heat(Math.abs(e.clientY - press.y) > 90 ? -1 : faceAt(e.clientX)); });
  G0.addEventListener('pointerup', e => { if (!press || e.pointerId !== press.id) return; const p = press; press = null;
    if (p.strip) { heat(-1); const i = faceAt(e.clientX); if (i >= 0 && aim === p.die && Math.abs(e.clientY - p.y) <= 90) act({ t: 'set', i: aim, v: i + 1 }); return; }
    if (Math.hypot(e.clientX - p.x, e.clientY - p.y) < 30) doTap(p.k); });
  G0.addEventListener('pointercancel', e => { if (press && e.pointerId === press.id) { press = null; heat(-1); } });
  G0.addEventListener('click', e => { if (e.detail) return; const t = e.target.closest('[data-a]'), v = e.target.closest('[data-v]'); if (t) doTap(t.dataset.a); else if (v) act({ t: 'set', i: aim, v: +v.dataset.v }); }); // keyboard and screen readers
  document.addEventListener('pointerdown', e => { const r = document.createElement('i'); r.className = 'ripple'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.append(r); setTimeout(() => r.remove(), 600); }, true);

  // ---------- the rainbow button ----------
  let glowing = false, began = 0, extra = -1e9;
  const LEG = 1000, REST = 500, beam = t => { t = Math.max(0, t) % (2 * (LEG + REST)); return t < LEG ? t / LEG : t < LEG + REST ? 1 : t < 2 * LEG + REST ? 1 - (t - LEG - REST) / LEG : 0; }; // 1 second across, a rest, 1 second back
  function rainbow(on) { if (on === glowing) return; glowing = on; if (!on) return; began = performance.now(); extra = -1e9; if (!still) requestAnimationFrame(shine); }
  function shine(now) {
    if (!glowing) return; const m = $('main'), w = m.clientWidth, t = now - began, spark = (el, at, show) => { el.style.opacity = show ? 1 : 0; if (show) [...el.children].forEach((d, k) => { d.style.transform = `translate(${(at(k * 42) * w).toFixed(1)}px,${k ? Math.sin(k * 2.3) * 5 : 0}px)`; }); };
    m.style.setProperty('--x', beam(t) * 100 + '%'); spark(m.querySelector('.s1'), d => beam(t - d), true);
    const q = (now - extra) / 650; m.style.setProperty('--x2', q >= 0 && q <= 1.25 ? q * 100 + '%' : '-60%'); spark(m.querySelector('.s2'), d => Math.min(1.1, Math.max(-.1, q - d / 650)), q >= 0 && q <= 1.25);
    requestAnimationFrame(shine);
  }
  function flash() { const f = $('mflash'); f.classList.remove('go'); f.offsetWidth; f.classList.add('go'); }
  function hint(t) { toast([t]); $(is('whistlet') ? 'wtoast' : 'toast').classList.add('hint'); }

  // ---------- keep the screen on, resize, start ----------
  let lock = null; async function awake() { try { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } } catch (e) {} }
  function release() { if (lock) lock.release().catch(() => {}); }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && mode !== 'home') awake(); });
  addEventListener('resize', () => { table.draw(); homeTable.draw(); if (is('whistlet') && !busy) { wt.now = true; wt.layout(); wt.now = false; } });
  document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });
  const invited = () => { const m = /^#join=([A-Za-z]{4})$/.exec(location.hash); if (!m) return false; history.replaceState(null, '', location.pathname + location.search); home(); named(() => join(m[1].toUpperCase())); return true; };
  addEventListener('hashchange', invited);
  if (!invited()) home();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (location.hostname === 'localhost') window.__s = { get S() { return S; }, set S(v) { S = v; }, get busy() { return busy; }, get mode() { return mode; }, get link() { return link; }, get aim() { return aim; }, get wt() { return wt; }, act, enter, render, snap, table };
})();
