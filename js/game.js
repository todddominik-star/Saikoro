// Saikoro screens and game flow. The host phone (or the single shared phone) owns the game;
// the joining phone sends its taps to the host and shows what comes back.
(function () {
  'use strict';
  const VERSION = 'v2', R = window.Rules, D = window.Dice, $ = id => document.getElementById(id);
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
  const seat = () => mode === 'solo' ? S.turn : mode === 'guest' ? 1 : 0;
  const online = () => mode === 'host' || mode === 'guest';
  const mine = () => !!S && !S.over && S.turn === seat() && (!online() || (link && link.live));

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
  const named = then => myName ? then() : ask('What should your scorecard say?', 'This phone will remember it.', '', (n, c) => { save('name', myName = n); save('color', myColor = c); then(); }, true, myColor);

  // ---------- home ----------
  function home() {
    if (link) { link.close(); link = null; } clearTimeout(dropTimer); mode = 'home'; S = null; queue = []; busy = false; them = null; closeSheet(); release();
    $('game').hidden = true; $('home').hidden = false;
    const t = load('table'), solo = load('solo'), last = load('last'), b = [];
    const live = t && t.S && !t.S.over, slive = solo && !solo.over;
    if (live) b.push(['cont', `Continue with ${esc(t.S.names[1])}`]);
    if (last) b.push(['again', `Join ${esc(last.name)} again`]);
    b.push(['host', live ? 'Start a new two-phone game' : 'Host a game'], ['join', last ? 'Join with a different code' : 'Join a game']);
    b.push(['solo', slive ? 'Continue on one phone' : 'Share one phone']);
    $('homeButtons').innerHTML = b.map((x, i) => `<button class="big ${i ? 'soft' : ''}" data-h="${x[0]}">${x[1]}</button>`).join('');
    const go = { cont: () => named(() => host(true)), host: () => named(() => host(false)), again: () => named(() => join(last.code)), join: () => named(askCode), solo: () => slive ? startSolo(solo) : named(() => ask('Who else is playing?', `${esc(myName)} and…`, load('name2', ''), (n, c) => { save('name2', n); save('color2', c); startSolo(null, n, c); }, true, other(load('color2', 4), myColor), myColor)) };
    $('homeButtons').querySelectorAll('button').forEach(x => x.onclick = () => { Sound.unlock(); go[x.dataset.h](); });
    $('homeFoot').innerHTML = `<button data-f="s">Settings</button><button data-f="r">Rules</button><span>${VERSION}</span>`;
    $('homeFoot').querySelector('[data-f=s]').onclick = settings; $('homeFoot').querySelector('[data-f=r]').onclick = rules;
    homeTable.d.forEach((d, i) => { d.x = D.slotX(i); d.y = 80; d.lift = 0; d.R = D.mul(D.rot(0, 0, 1, [.12, -.2, .06, .22, -.1][i]), D.FACE[[3, 5, 1, 6, 4][i]]); d.w = i === 2; });
    homeTable.draw();
  }
  let homeRolling = false;
  $('homeTray').onclick = () => { if (homeRolling || still) return; homeRolling = true; Sound.unlock(); const v = [0,0,0,0,0].map(() => 1 + Math.floor(Math.random() * 6)); tumble(homeTable, [0,1,2,3,4], v, [], Math.floor(Math.random() * 1e9), () => 80, () => { homeRolling = false; }); };

  function show() { closeSheet(); $('home').hidden = true; $('game').hidden = false; awake(); }

  // ---------- one phone ----------
  function startSolo(old, name2, color2) { mode = 'solo'; S = old || R.newGame([myName, name2], null, load('odds', R.DEFAULT_ODDS)); if (!old) S.colors = [myColor, color2]; fit(S); if (!S.rec) S.rec = [0, 0, 0]; save('solo', S); show(); snap(); }

  // ---------- two phones ----------
  const recs = () => load('rec', {});
  const played = r => Array.isArray(r) ? r[0] + r[1] + r[2] : 0;
  function host(resume) {
    let t = load('table') || {}; if (!t.code) t.code = Net.newCode(); if (!resume) t.S = null; save('table', t);
    mode = 'host'; S = null; them = null; left = false; invite(t.code);
    link = new Net.Link('host', t.code, { status: status, drop: dropped, open: () => {}, msg: m => {
      if (m.t === 'hello') {
        const name = clean(m.name) || 'Guest'; them = { id: String(m.id), name }; left = false; clearTimeout(dropTimer);
        const saved = S || (load('table') || {}).S;
        S = saved || R.newGame([myName, name], null, load('odds', R.DEFAULT_ODDS)); S.names = [myName, name]; S.colors = [myColor, other(m.color, myColor)];
        const a = recs()[them.id], b = Array.isArray(m.rec) && m.rec.length === 3 && m.rec.every(Number.isInteger) ? [m.rec[1], m.rec[0], m.rec[2]] : null;
        S.rec = played(b) > played(a) ? b : a || [0, 0, 0]; keepRec();
        S.seq++; keepTable(); link.send({ t: 'welcome', id: myId, name: myName }); link.send({ t: 'state', s: S });
        queue = []; busy = false; show(); snap(); if (S.over) finish();
      } else if (m.t === 'act' && S) apply(1, m.a);
      else if (m.t === 'rec' && S && Array.isArray(m.r) && m.r.length === 3 && m.r.every(Number.isInteger)) { if (played(m.r) > played(S.rec)) { S.rec = [m.r[1], m.r[0], m.r[2]]; keepRec(); keepTable(); } }
      else if (m.t === 'bye') { left = true; link.lost(); }
    } });
  }
  function join(code) {
    mode = 'guest'; S = null; them = null; left = false; joining('Looking for the other phone…');
    const known = () => { const l = load('last'); return l && l.code === code && l.id ? recs()[l.id] : null; };
    link = new Net.Link('guest', code, { status, drop: dropped, open: () => link.send({ t: 'hello', id: myId, name: myName, color: myColor, rec: known() || null }), msg: m => {
      if (m.t === 'welcome') { them = { id: String(m.id), name: clean(m.name) || 'Host' }; left = false; clearTimeout(dropTimer); save('last', { code, name: them.name, id: them.id });
        const r = recs()[them.id]; if (r) link.send({ t: 'rec', r }); }
      else if (m.t === 'state' && m.s && Array.isArray(m.s.dice)) {
        const first = !S || $('game').hidden || sheetKind === 'drop' || !m.ev; fit(m.s); if (first) { S = m.s; queue = []; busy = false; show(); keepRec(); snap(); if (S.over) finish(); } else { queue.push(m); next(); }
      } else if (m.t === 'full') { link.close(); link = null; sheet('note', `<h2>That table is full</h2><p>Someone else is already playing there.</p>${big('ok', 'OK')}`, { ok: home }); }
      else if (m.t === 'bye') { left = true; link.lost(); }
    } });
  }
  const keepTable = () => { if (mode === 'host') { const t = load('table') || {}; t.code = link.code; t.S = S; save('table', t); } };
  const keepRec = () => { if (them && S && S.rec) { const r = recs(); r[them.id] = mode === 'guest' ? [S.rec[1], S.rec[0], S.rec[2]] : S.rec; save('rec', r); } };

  function act(a) {
    if (!S || busy || queue.length) return;
    if (a.t === 'again' ? !S.over : !mine()) return;
    if (a.t !== 'set' && a.t !== 'keep') { if (Date.now() < hold) return; hold = Date.now() + 450; }
    if (mode === 'guest') link.send({ t: 'act', a }); else apply(seat(), a);
  }
  function apply(p, a) { // host or single phone only
    if (!a || typeof a !== 'object' || !S) return;
    let ev = null; const s = JSON.parse(JSON.stringify(truth()));
    if (a.t === 'again' && s.over) { const n = R.newGame(s.names, R.nextStarter(s), s.odds); n.rec = s.rec; n.colors = s.colors; n.seq = s.seq + 1; ev = { t: 'new' }; push(n, ev); return; }
    if (a.t === 'odds' && [0, 8, 12, 20, 30].includes(a.n)) { s.odds = a.n; s.seq++; save('odds', a.n); push(s, { t: 'odds' }); return; }
    if (a.t === 'me') { // new name or color; q says who in one-phone games
      const q = mode === 'solo' && a.q === 1 ? 1 : mode === 'solo' ? 0 : p, n = clean(a.name); if (n) s.names[q] = n;
      if (okColor(a.color) && a.color !== s.colors[1 - q]) s.colors[q] = a.color; s.seq++; if (them && q === 1) them.name = s.names[1]; push(s, { t: 'me' }); return; }
    ev = R.act(s, p, a); if (!ev) return;
    if (ev.over) { const w = R.winner(s); s.rec = s.rec.slice(); s.rec[w < 0 ? 2 : w]++; }
    push(s, ev);
  }
  const truth = () => queue.length ? queue[queue.length - 1].s : S;
  function push(s, ev) { if (mode === 'solo') save('solo', s); else { const t = load('table') || {}; t.code = link.code; t.S = s; save('table', t); link.send({ t: 'state', s, ev }); } queue.push({ s, ev }); next(); }

  function next() {
    if (busy || !queue.length) return;
    const { s, ev } = queue.shift(), was = S; S = s; sel = null; keepRec();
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
    } else if (ev.t === 'new') { closeSheet(); fresh = []; aim = -1; away(); }
    render(); next();
  }
  const me0 = () => mode === 'guest' ? 1 : 0;
  const closeIf = k => { if (sheetKind === k) closeSheet(); };

  function snap() { fresh = []; sel = null; aim = -1; place(); render(); }
  function finish() {
    const w = R.winner(S), a = R.total(S, 0), b = R.total(S, 1), order = w === 1 ? [1, 0] : [0, 1], t = { 0: a, 1: b };
    const head = w < 0 ? 'It’s a tie!' : mode !== 'solo' && w === me0() ? 'You win!' : `${esc(S.names[w])} wins!`;
    if (w < 0 || mode === 'solo' || w === me0()) Sound.win(); else Sound.score();
    const g = S.rec, rec = `${esc(S.names[0])} ${g[0]}, ${esc(S.names[1])} ${g[1]}${g[2] ? `, ties ${g[2]}` : ''}`;
    sheet('over', `<h2>${head}</h2><table>${order.map(p => `<tr><td><i class="dot" style="${paint(S.colors[p])}"></i>${esc(S.names[p])}</td><td>${t[p]}</td></tr>`).join('')}</table><p>Games won: ${rec}</p>${big('again', 'Play again')}${plain('look', 'Look at the scorecard')}${plain('home', 'Back to start')}`,
      { again: () => act({ t: 'again' }), look: closeSheet, home });
  }

  // ---------- connection screens ----------
  function invite(code) {
    const url = location.origin + location.pathname.replace(/index\.html$/, '') + '#join=' + code, q = qrcode(0, 'M'); q.addData(url); q.make();
    sheet('wait', `<h2>Your table is open</h2><p>Scan this with the other phone’s camera, or choose “Join a game” there and type the code.</p><div class="qr" role="img" aria-label="QR code to join">${q.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div><div class="code">${code}</div><p id="net" aria-live="polite">Opening the table…</p>${navigator.share ? big('share', 'Send a link', true) : ''}${plain('home', 'Cancel')}`,
      { share: () => navigator.share({ title: 'Saikoro', text: 'Come play Saikoro with me', url }).catch(() => {}), home });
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
    if (!S) return; clearTimeout(dropTimer); render();
    dropTimer = setTimeout(() => { if (link && link.live) return; const n = esc(them ? them.name : 'the other phone');
      sheet('drop', `<h2>Game paused</h2><p>${left ? `${n} left the table.` : `Lost touch with ${n}.`} Your game is saved and picks up right here when both phones are back.</p>${mode === 'host' ? `<p>Table code: <b>${link.code}</b></p>` : ''}<p id="net" aria-live="polite">Waiting…</p>${plain('home', 'Back to start')}`, { home }); }, left ? 0 : 1200);
  }

  // ---------- menu ----------
  $('menu').onclick = () => sheet('menu', `<h2>Saikoro</h2>${big('close', 'Back to the game')}${big('rules', 'Rules', true)}${big('set', 'Settings', true)}${plain('home', 'Leave the table')}<p>Leaving saves your game.</p>`, { close: closeSheet, rules, set: settings, home });
  function settings() {
    const solo = mode === 'solo', me = me0(), cur = S ? S.odds : load('odds', R.DEFAULT_ODDS), o = [[8, '1 in 8 (lots)'], [12, '1 in 12'], [20, '1 in 20'], [30, '1 in 30 (rare)'], [0, 'Off']];
    const who = solo ? [0, 1] : [me], ed = who.map(q => ({ q, name: S ? S.names[q] : myName, color: S ? S.colors[q] : myColor }));
    const block = (e, i) => `<label>${solo ? `Player ${i + 1}` : 'Your name'}<input id="sName${i}" type="text" maxlength="12" autocomplete="off" value="${esc(e.name)}"></label><button type="button" class="pickc" data-i="${i}" style="${paint(e.color)}">Color: <span>${COLORS[e.color][0]}</span></button>`;
    const draw = () => { sheet('set', `<h2>Settings</h2>${ed.map(block).join('')}<label>Magic dice chance<select id="sOdds">${o.map(x => `<option value="${x[0]}" ${x[0] === odds ? 'selected' : ''}>${x[1]}</option>`).join('')}</select></label><label class="tick">Sound<input id="sSnd" type="checkbox" ${snd ? 'checked' : ''}></label><label class="tick">Vibration<input id="sBuz" type="checkbox" ${buz ? 'checked' : ''}></label>${big('ok', 'Done')}`, { ok });
      $('sheetBox').querySelectorAll('.pickc').forEach(b => b.onclick = () => { read(); choose(+b.dataset.i); }); };
    let odds = cur, snd = Sound.on.sound, buz = Sound.on.buzz;
    const read = () => { ed.forEach((e, i) => e.name = clean($('sName' + i).value) || e.name); odds = +$('sOdds').value; snd = $('sSnd').checked; buz = $('sBuz').checked; };
    const choose = i => { const e = ed[i], taken = solo ? ed[1 - i].color : S ? S.colors[1 - me] : -1; sheet('color', `<h2>${esc(e.name || 'Your')}${e.name ? '’s' : ''} color</h2>${swatches(e.color, taken)}${plain('back', 'Back')}`, { back: draw }); wireSwatches(c => { e.color = c; draw(); }); };
    const ok = () => { read(); Object.assign(Sound.on, { sound: snd, buzz: buz }); save('sound', Sound.on);
      const m = ed[0]; if (m.name) save('name', myName = m.name); save('color', myColor = m.color); if (solo) { save('name2', ed[1].name); save('color2', ed[1].color); }
      closeSheet(); const send = a => mode === 'guest' ? link && link.send({ t: 'act', a }) : apply(me, a);
      if (!S) { save('odds', odds); home(); return; }
      ed.forEach(e => { if (e.name !== S.names[e.q] || e.color !== S.colors[e.q]) send({ t: 'me', q: e.q, name: e.name, color: e.color }); });
      if (odds !== cur) send({ t: 'odds', n: odds }); if (online() && !(link && link.live)) dropped(); };
    draw();
  }
  const RULES = [['1. Setup', ['1.1|Two players, on two phones or sharing one.', '1.2|The first game’s starter is random. After that, the loser of the last game starts.', '1.3|A game is 13 turns each, filling one score line per turn.']],
    ['2. Rolling', ['2.1|Up to three rolls per turn. The first uses all five dice.', '2.2|Tap dice to keep or release them between rolls.', '2.3|To stop early and score, keep all five dice.', '2.4|After the third roll, all dice are kept for you.']],
    ['3. Magic dice', ['3.1|Any die you roll may turn magic. The chance is in Settings.', '3.2|A magic die is kept for you and stays magic all turn.', '3.3|It starts on the number it rolled. It can’t be rolled again.', '3.4|Pick its number from the row of dice. Tap a magic die to choose which one you’re setting.', '3.5|Once all five dice are kept, tap “Keep magic values” to lock them.', '3.6|Then choose a score line.', '3.7|Magic dice count like any others, bonuses included.', '3.8|The scorecard shows what each value would earn as you try it.']],
    ['4. Left column', ['4.1|Ones to Sixes: add up the dice showing that number.', '4.2|Upper bonus: 35 points if those six lines reach 63.']],
    ['5. Right column', ['5.1|3 of a kind: total of all dice.', '5.2|4 of a kind: total of all dice.', '5.3|Full house: 25.', '5.4|Small run, four in a row: 30.', '5.5|Large run, five in a row: 40.', '5.6|5 of a kind: 50.', '5.7|Chance: total of all dice.']],
    ['6. Scoring', ['6.1|Each line is used once, and a confirmed score is final.', '6.2|If nothing fits, take a zero on an open line.']],
    ['7. Extra 5 of a kind', ['7.1|After scoring 50 in 5.6, each extra one earns 100 more.', '7.2|If 5.6 is filled, score it in the matching number line if that’s open.', '7.3|If not, use any open right-column line at full value.', '7.4|If the right column is full, take a zero on the left.']],
    ['8. Ending', ['8.1|Highest total wins. Ties count as ties.', '8.2|If a phone drops off, the game pauses and picks up where it stopped.']]];
  function rules() { sheet('rules', `<h2>Rules</h2><div class="rules" tabindex="0">${RULES.map(g => `<h3>${g[0]}</h3>${g[1].map(x => { const [n, t] = x.split('|'); return `<div><b>${n}</b>${t}</div>`; }).join('')}`).join('')}</div>${big('ok', 'Close')}`, { ok: () => { closeSheet(); if (S && S.over) finish(); } }); }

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
  function toast(lines) { const t = $('toast'); t.textContent = ''; lines.forEach(l => { const d = document.createElement('div'); d.textContent = l; t.append(d); }); t.classList.remove('hint'); t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1500 + 500 * (lines.length - 1)); }

  // ---------- drawing the screen ----------
  function render() {
    if (!S || mode === 'home') return;
    const my = mine(), p = S.turn, me = seat(), L = me0() === 1 ? [1, 0] : [0, 1], magic = S.dice.map((d, i) => i).filter(i => S.dice[i].w), name = S.names[p];
    ['p0', 'p1'].forEach((id, k) => { const q = L[k], el = $(id); el.className = 'who' + (k ? ' right' : '') + (!S.over && q === p ? ' on' : ''); el.style.cssText = paint(S.colors[q]); el.innerHTML = `<b>${R.total(S, q)}</b><span>${esc(S.names[q])}</span>`; });
    const picking = !busy && S.roll > 0 && magic.length > 0 && !S.locked;
    if (!picking) { if (!busy) aim = -1; } else if (!magic.includes(aim)) aim = fresh.length ? fresh[0] : magic[0];
    const waitTurn = S.roll === 0 && !busy && !S.over;
    $('carve').textContent = waitTurn ? (mode === 'solo' ? `${name}’s turn` : my ? 'Your turn' : `${name}’s turn`) : ''; $('carve').classList.toggle('on', waitTurn);
    const sp = $('spots'); sp.textContent = ''; $('sparks').textContent = '';
    if (S.roll > 0) S.dice.forEach((d, i) => { const b = document.createElement('button'), y = d.k ? D.KEEP_Y : D.ROW_Y, moving = busy && !d.k; if (busy && (moving || rolledNow.includes(i))) return;
      b.style.left = D.slotX(i) / D.W * 100 + '%'; b.style.top = y / D.H * 100 + '%'; b.className = (d.w ? 'm ' : d.k ? 'k ' : '') + (picking && i === aim ? 'aim ' : '') + (i === arriving ? 'late' : '');
      b.setAttribute('aria-label', `${d.w ? 'Magic die' : 'Die'} ${d.v}${d.k ? ', kept' : ''}`); if (!table.gl) b.innerHTML = D.svg(d.v);
      b.onclick = () => { if (busy || !mine()) return; if (d.w) { if (!S.locked) { aim = i; render(); } } else if (S.locked) return; else if (S.roll === 3) hint('That was the last roll, so all dice are kept'); else act({ t: 'keep', i }); };
      sp.append(b);
      if (d.w) for (let k = 0; k < 5; k++) { const s = document.createElement('i'), a = k * 2.4 + i; s.style.left = (D.slotX(i) + 29 * Math.cos(a)) / D.W * 100 + '%'; s.style.top = (y + 3 + 30 * Math.sin(a)) / D.H * 100 + '%'; s.style.animationDelay = -k * .37 + 's'; $('sparks').append(s); } });
    arriving = -1;
    // the row under the dice: "Pick one", or a hint
    const pk = $('pick'), rolls = 3 - S.roll, rl = rolls === 1 ? '1 roll left' : `${rolls} rolls left`;
    if (picking) {
      const n = magic.indexOf(aim) + 1; pk.innerHTML = `<div>${my ? '' : esc(name) + ': '}${magic.length > 1 ? `Magic die ${n} of ${magic.length}` : 'Magic die'}${my ? ', pick one' : ''}${S.roll < 3 ? ` (${rl})` : ''}</div><div class="faces ${my ? '' : 'watch'}"></div>`;
      for (let v = 1; v < 7; v++) { const b = document.createElement('button'); b.innerHTML = D.svg(v); b.setAttribute('aria-label', 'Make it ' + v); b.setAttribute('aria-pressed', S.dice[aim].v === v); b.onclick = () => act({ t: 'set', i: aim, v }); pk.lastChild.append(b); }
    } else pk.innerHTML = `<div id="hint">${busy ? '' : S.over ? 'Game over' : S.roll === 0 ? '' : my ? (R.canScore(S) ? 'Tap a score line, then the button to confirm' : `Tap dice to keep them. ${rl}`) : R.canScore(S) ? `${esc(name)} is choosing a score` : `${esc(name)} has ${rl}`}</div>`;
    // the big button
    const m = $('main'), loose = S.roll === 0 ? 5 : S.dice.filter(d => !d.k).length, opt = S.roll > 0 && !S.over ? R.options(S.cards[p], S.dice) : {};
    let text, cls = 'idle', go = null;
    if (busy) text = S.over ? 'Game over' : 'Rolling…'; else if (S.over) { text = 'See the result'; cls = ''; go = finish; }
    else if (!my) text = online() && !(link && link.live) ? 'Paused' : `Waiting for ${name}`;
    else if (R.canRoll(S)) { text = `Roll ${loose === 1 ? '1 die' : loose + ' dice'}`; cls = ''; go = () => act({ t: 'roll' }); }
    else if (R.canLock(S)) { text = magic.length > 1 ? 'Keep magic values' : 'Keep magic value'; cls = 'gold'; go = () => act({ t: 'lock' }); }
    else if (sel) { const x = R.earnsExtra(S.cards[p], S.dice) ? 100 : 0; text = `Score ${opt[sel] + x} in ${R.LABEL[sel]}`; cls = 'gold'; go = () => act({ t: 'score', cat: sel }); }
    else text = 'Choose a score line';
    m.textContent = text; m.className = cls; m.onclick = go;
    // the scorecard
    const can = my && !busy && R.canScore(S), prev = !busy && S.roll > 0 && !S.over;
    const cell = (q, k) => { const v = S.cards[q][k]; const st = `style="${paint(S.colors[q])}"`; if (v !== null) return `<b ${st} class="c ${lastFresh === q + k ? 'f' : ''}">${v}${k === 'five' && S.extra[q] ? `<small>+${S.extra[q] * 100}</small>` : ''}</b>`; if (prev && q === p && k in opt) return `<b class="p ${opt[k] ? '' : 'z'}">${opt[k]}</b>`; return `<b ${st} class="e"></b>`; };
    const row = k => { const open = can && k in opt; return `<button class="row ${open ? 'can' : ''} ${sel === k ? 'sel' : ''} ${lastFresh && lastFresh.slice(1) === k ? 'fresh' : ''}" data-k="${k}">${`<span>${R.LABEL[k]}</span>`}${cell(L[0], k)}${cell(L[1], k)}</button>`; };
    const hd = `<div class="hd"><i></i>${L.map(q => `<span style="${paint(S.colors[q])}" class="${q === p && !S.over ? 'on' : ''}">${esc(S.names[q])}</span>`).join('')}</div>`;
    const bon = q => { const u = R.upperSum(S.cards[q]); return u >= 63 ? `<b style="${paint(S.colors[q])}" class="c">+35</b>` : `<b><small class="u">${u}</small></b>`; };
    $('card').innerHTML = `<div class="col">${hd}${R.UPPER.map(row).join('')}<div class="row"><span>Bonus (63)</span>${bon(L[0])}${bon(L[1])}</div></div><div class="col">${hd}${R.LOWER.map(row).join('')}</div>`;
    lastFresh = busy ? lastFresh : null;
    $('card').querySelectorAll('[data-k]').forEach(b => b.onclick = () => { const k = b.dataset.k; if (!mine() || busy || S.roll === 0) return;
      if (!R.canScore(S)) { hint(R.canLock(S) ? 'Tap the gold button to keep your magic values first' : 'Keep all five dice to score'); return; }
      if (S.cards[S.turn][k] !== null) return; if (!(k in opt)) { hint('This 5 of a kind has to go in a lit line (rule 7.2)'); return; } sel = k; Sound.keep(); render(); });
  }
  function hint(t) { toast([t]); $('toast').classList.add('hint'); }

  // ---------- keep the screen on, resize, start ----------
  let lock = null; async function awake() { try { if (navigator.wakeLock && !lock) { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => lock = null); } } catch (e) {} }
  function release() { if (lock) lock.release().catch(() => {}); }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && mode !== 'home') awake(); });
  addEventListener('resize', () => { table.draw(); homeTable.draw(); });
  document.addEventListener('pointerdown', () => Sound.unlock(), { once: true });
  const invited = () => { const m = /^#join=([A-Za-z]{4})$/.exec(location.hash); if (!m) return false; history.replaceState(null, '', location.pathname + location.search); home(); named(() => join(m[1].toUpperCase())); return true; };
  addEventListener('hashchange', invited);
  if (!invited()) home();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  if (location.hostname === 'localhost') window.__s = { get S() { return S; }, set S(v) { S = v; }, get busy() { return busy; }, get mode() { return mode; }, get link() { return link; }, get aim() { return aim; }, render, snap, table };
})();
