// Draws the Whistlet table: cards, dealing, tricks, and picking a card with a finger.
(function (root) {
  'use strict';
  const W = root.Whist, C = root.Cards, CW = 100, CH = 140;
  // api: felt, bar, mine(), play(card), hint(text), name(seat), paint(seat), still
  class WTable {
    constructor(api) {
      this.a = api; this.el = new Map(); this.n = 0; this.up = -1; this.V = null; this.timers = [];
      const f = api.felt; let st = null;
      f.addEventListener('pointerdown', e => { const i = this.at(e); if (i < 0) return; st = { i, x: e.clientX, y: e.clientY, was: this.up === this.V.hand[i], moved: false, id: e.pointerId }; try { f.setPointerCapture(e.pointerId); } catch (x) {} this.lift(this.V.hand[i], st); });
      f.addEventListener('pointermove', e => { if (!st || e.pointerId !== st.id || !this.V) return; const dx = e.clientX - st.x, dy = e.clientY - st.y; if (Math.hypot(dx, dy) > 16) st.moved = true;
        st.ready = dy < -60; if (!st.ready && Math.abs(dx) > 16 && dy > -30) { const i = this.at(e, true); if (i >= 0 && this.V.hand[i] !== this.up) this.lift(this.V.hand[i], null); } this.pull = st.moved ? Math.min(0, dy) : 0; this.layout(); });
      const end = e => { if (!st || e.pointerId !== st.id) return; const s = st; st = null; this.pull = 0; if (!this.V) return; if (e.type === 'pointerup' && this.up >= 0 && (s.ready || s.was && !s.moved)) this.commit(); else this.layout(); };
      f.addEventListener('pointerup', end); f.addEventListener('pointercancel', end);
      f.addEventListener('keydown', e => { const k = e.target.dataset && e.target.dataset.card; if (k === undefined || e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); if (this.up === +k) this.commit(); else this.lift(+k); });
    }
    at(e, near) { // which hand card is under the finger; the whole strip counts, so there are no gaps
      if (!this.V || this.V.hide || this.V.moving) return -1; const r = this.a.felt.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, g = this.g, n = this.V.hand.length; if (!n) return -1;
      if (!near && y < g.hy - g.hh / 2 - 44) return -1; const left = g.hx(0) - g.hw / 2; if (!near && (x < left - 14 || x > g.hx(n - 1) + g.hw / 2 + 14)) return -1;
      return Math.max(0, Math.min(n - 1, Math.floor((x - left) / g.step)));
    }
    lift(c) { const S = this.S; if (this.a.mine() && !W.canPlay(S, this.V.me, c)) { const s = W.suit(S.lead); this.a.hint(`You have ${W.SUITS[s]} ${W.MARK[s]}, so you need to play one`); return; } if (this.up !== c) { this.up = c; root.Sound.keep(); } this.layout(); this.say(); }
    commit() { if (!this.a.mine()) { this.a.hint(`Wait for ${this.a.name(1 - this.V.me)}`); this.layout(); return; } this.a.play(this.up); }
    wait(ms, f) { this.timers.push(setTimeout(f, this.a.still ? Math.min(ms, 350) : ms)); }
    stop() { this.timers.forEach(clearTimeout); this.timers = []; }

    snap(S, me, hide) {
      this.stop(); this.S = S; this.el.forEach(e => e.remove()); this.el.clear(); this.up = -1; this.pull = 0;
      const trick = S.lead !== null ? [{ c: S.lead, p: S.leader, k: 'c' + S.lead }] : [];
      this.V = { me, hide: !!hide, hand: S.hands[me].slice(), opp: S.hands[1 - me].map(() => 'o' + this.n++), trick, stock: S.stock.length, upc: S.up, piles: S.tricks.slice(), trump: S.trump };
      this.now = true; this.layout(); this.a.felt.offsetWidth; this.now = false; this.say();
    }
    put(k, c, x, y, s, rot, z, down, from) {
      let e = this.el.get(k);
      if (!e) { e = document.createElement('div'); e.className = 'pc'; e.innerHTML = `<div><img class="f" alt="" draggable="false"><img class="b" alt="" draggable="false" src="${C.back}"></div>`; this.a.felt.append(e); this.el.set(k, e);
        if (from && !this.now) { e.style.transition = 'none'; this.move(e, from.x, from.y, from.s, 0); e.classList.toggle('down', from.down !== false); e.offsetWidth; e.style.transition = ''; } }
      if (this.now) e.style.transition = e.firstChild.style.transition = 'none'; else e.style.transition = e.firstChild.style.transition = '';
      if (c >= 0 && e.dataset.c !== String(c)) { e.dataset.c = c; e.querySelector('.f').src = C.front(c); }
      this.move(e, x, y, s, rot); e.style.zIndex = z; e.classList.toggle('down', !!down); e.dataset.live = '1'; return e;
    }
    move(e, x, y, s, r) { e.style.transform = `translate(${(x - CW / 2).toFixed(1)}px,${(y - CH / 2).toFixed(1)}px) rotate(${r}deg) scale(${s.toFixed(3)})`; }
    layout() {
      const V = this.V, f = this.a.felt; if (!V || !f.clientWidth) return; const w = f.clientWidth, h = f.clientHeight, S = this.S, n = V.hand.length;
      const hs = Math.min(1.16, w * .285 / CW, h * .25 / CH), hw = hs * CW, hh = hs * CH, step = n > 1 ? Math.min(hw * .8, (w - 8 - hw) / (n - 1)) : hw, hy = h - hh / 2 - 6, hx = i => w / 2 + (i - (n - 1) / 2) * step;
      this.g = { hw, hh, step, hy, hx };
      const top = 70, bar = hy - hh / 2 - 74, mid = (top + bar) / 2, room = bar - top, ts = Math.min(.98, (room - 34) / CH, w * .27 / CW), ss = Math.min(.66, (room - 16) / 2 / CH), sx = w - ss * CW / 2 - 6, px = 30, ps = .4;
      this.el.forEach(e => { e.dataset.live = ''; e.classList.remove('dim', 'up', 'win', 'hand'); });
      const stockAt = { x: sx, y: mid + ss * CH / 2 + 5, s: ss }; this.stockAt = stockAt; this.pileAt = p => ({ x: px, y: mid + (p === V.me ? 1 : -1) * (ps * CH / 2 + 15) });
      V.opp.forEach((k, i) => this.put(k, -1, w / 2 + (i - (V.opp.length - 1) / 2) * 27, 34, .42, (i - (V.opp.length - 1) / 2) * 2, 10 + i, true, V.from));
      for (let i = 0; i < Math.min(3, V.stock); i++) this.put('s' + i, -1, stockAt.x - i * 1.3, stockAt.y - i * 1.3, ss, 0, 2 + i, true);
      if (V.upc !== null) this.put('c' + V.upc, V.upc, sx, mid - ss * CH / 2 - 5, ss, 0, 1, V.deal, V.deal ? stockAt : null);
      [0, 1].forEach(p => { if (V.piles[p]) { const a = this.pileAt(p); for (let i = 0; i < Math.min(3, V.piles[p]); i++) this.put('w' + p + i, -1, a.x + i * 1.5, a.y - i * 1.5, ps, 0, 2 + i, true); } });
      V.trick.forEach((t, i) => { const my = t.p === V.me; const e = this.put(t.k, t.c, w / 2 + (my ? 24 : -24), mid + (my ? 15 : -15), ts, my ? 4 : -5, 30 + i, false); if (V.win === t.p) e.classList.add('win'); });
      const turn = this.a.mine() && !V.moving;
      V.hand.forEach((c, i) => { const up = c === this.up, e = this.put('c' + c, c, hx(i), hy - (up ? 30 - this.pull * .9 : 0), hs, 0, 50 + i, V.hide, V.from); e.classList.add('hand'); e.classList.toggle('up', up); e.classList.toggle('dim', turn && !W.canPlay(S, V.me, c));
        if (V.hide) { e.removeAttribute('role'); e.removeAttribute('tabindex'); e.removeAttribute('aria-label'); delete e.dataset.card; } else { e.dataset.card = c; e.setAttribute('role', 'button'); e.tabIndex = 0; e.setAttribute('aria-label', W.name(c) + (up ? ', lifted' : '')); } });
      this.el.forEach((e, k) => { if (!e.dataset.live) { e.remove(); this.el.delete(k); } else if (!e.classList.contains('hand')) { e.removeAttribute('role'); e.removeAttribute('tabindex'); e.removeAttribute('aria-label'); delete e.dataset.card; } });
      // trick counts, stock count, trump and message
      const b = this.a.bar; b.style.top = bar + 4 + 'px'; b.querySelector('#wtrump').style.visibility = V.moving && V.stock > 37 ? 'hidden' : ''; b.querySelector('#wtrump').innerHTML = `Trump <b class="${V.trump % 2 ? 'r' : ''}">${W.MARK[V.trump]}</b>`;
      [0, 1].forEach(p => { const t = f.querySelector('#wn' + p), a = this.pileAt(p); t.textContent = V.piles[p]; t.style.cssText = this.a.paint(p) + `;left:${a.x}px;top:${a.y}px`; t.setAttribute('aria-label', `${this.a.name(p)}: ${V.piles[p]} tricks`); });
      const q = f.querySelector('#wleft'); q.textContent = V.stock ? V.stock : ''; q.style.cssText = `left:${sx}px;top:${stockAt.y}px;display:${V.stock ? '' : 'none'}`;
    }
    say(t) {
      const S = this.S, V = this.V, m = this.a.bar.querySelector('#wmsg'), o = this.a.name(1 - V.me);
      m.textContent = t || (V.hide || S.phase !== 'play' ? '' : this.a.mine() ? this.up >= 0 ? 'Tap it again to play' : S.lead === null ? 'Your lead' : S.hands[V.me].some(c => W.suit(c) === W.suit(S.lead)) ? `Follow ${W.MARK[W.suit(S.lead)]}` : 'Play any card' : this.up >= 0 ? `Ready. ${o} plays first` : `${o} is thinking`);
    }
    // Shows one event, then calls done.
    run(S, ev, done) {
      const V = this.V, me = V.me; this.S = S;
      if (ev.t === 'deal') {
        this.snap(S, me, this.a.solo() && S.turn !== me); const full = this.V; this.el.forEach(e => e.remove()); this.el.clear();
        this.V = { ...full, hand: [], opp: [], upc: null, stock: 52, moving: true }; this.now = true; this.layout(); this.a.felt.offsetWidth; this.now = false; this.say('Dealing…'); root.Sound.dealt(14);
        const first = 1 - S.dealer, mineq = full.hand.slice().sort(() => Math.random() - .5); let i = 0;
        const step = () => { const p = i % 2 ? S.dealer : first; this.V.from = this.stockAt; if (p === me) this.V.hand = this.V.hand.concat(mineq.pop()).sort((a, b) => a - b); else this.V.opp.push('o' + this.n++); this.V.stock--; this.layout(); if (++i < 14) this.wait(85, step);
          else this.wait(260, () => { this.V.upc = S.up; this.V.stock = 37; this.V.deal = true; this.layout(); this.wait(60, () => { this.V.deal = false; this.layout(); root.Sound.card(); this.wait(480, () => { this.V.from = null; this.V.moving = false; done(); this.layout(); this.say(); }); }); }); };
        this.wait(150, step); return;
      }
      if (ev.p === me) { V.hand = V.hand.filter(c => c !== ev.c); V.trick.push({ c: ev.c, p: me, k: 'c' + ev.c }); this.up = -1; }
      else { const k = V.opp.splice(Math.floor(V.opp.length / 2), 1)[0], e = this.el.get(k); if (e) { this.el.delete(k); this.el.set('c' + ev.c, e); } V.trick.push({ c: ev.c, p: 1 - me, k: 'c' + ev.c }); }
      V.moving = true; root.Sound.card(); this.layout();
      if (ev.won === undefined) { this.wait(330, () => { V.moving = false; done(); this.layout(); this.say(); }); this.say(' '); return; }
      const won = ev.won; this.up = -1;
      this.wait(360, () => { V.win = won; this.layout(); this.say(`${won === me && !this.a.solo() ? 'You take' : this.a.name(won) + ' takes'} the trick`); });
      this.wait(1250, () => { root.Sound.sweep(); const a = this.pileAt(won); V.trick.forEach(t => { const e = this.el.get(t.k); if (e) { this.move(e, a.x, a.y, .4, 0); e.classList.add('down'); } }); });
      this.wait(1560, () => {
        V.trick = []; V.win = undefined; V.piles[won]++; this.layout();
        if (!ev.drew) { V.moving = false; done(); this.layout(); this.say(); return; }
        const draw = q => { root.Sound.card(); const up = ev.tookUp === q; V.from = up ? null : this.stockAt;
          if (up) { V.upc = null; if (q === me) V.hand = V.hand.concat(ev.drew[q]).sort((a, b) => a - b); else { const k = 'o' + this.n++, e = this.el.get('c' + ev.drew[q]); if (e) { this.el.delete('c' + ev.drew[q]); this.el.set(k, e); } V.opp.push(k); } }
          else { V.stock--; if (q === me) V.hand = V.hand.concat(ev.drew[q]).sort((a, b) => a - b); else V.opp.push('o' + this.n++); }
          this.layout(); };
        draw(won); this.wait(300, () => { draw(1 - won); this.wait(400, () => { V.from = null; V.moving = false; done(); this.layout(); this.say(); }); });
      });
    }
  }
  root.WTable = WTable;
})(window);
