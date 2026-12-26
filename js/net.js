// Saikoro phone link. PeerJS introduces the phones over the internet, then they talk directly.
(function (root) {
  'use strict';
  const PRE = 'saikoro-tds-', LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
  const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), n => LETTERS[n % LETTERS.length]).join('');
  const options = () => { try { return JSON.parse(localStorage.getItem('saikoro.peer')) || {}; } catch (e) { return {}; } }; // testing only
  class Link {
    // cb: status(kind), open(), msg(m), drop()
    constructor(role, code, cb) {
      this.role = role; this.code = code; this.cb = cb; this.conn = null; this.dead = false; this.heard = 0; this.live = false;
      this.beat = setInterval(() => this.tick(), 2500); this.start();
      this.wake = () => { if (document.visibilityState === 'visible') this.tick(); };
      document.addEventListener('visibilitychange', this.wake); root.addEventListener('online', this.wake);
    }
    start() {
      if (this.dead) return; if (this.peer) try { this.peer.destroy(); } catch (e) {}
      this.tried = Date.now(); this.ready = false;
      const p = this.peer = this.role === 'host' ? new root.Peer(PRE + this.code, options()) : new root.Peer(options());
      const mine = f => (...a) => { if (this.peer === p && !this.dead) f(...a); };
      p.on('open', mine(() => { this.ready = true; if (this.role === 'host') { if (!this.live) this.cb.status('waiting'); } else this.dial(); }));
      p.on('connection', mine(c => this.take(c)));
      p.on('disconnected', mine(() => { this.ready = false; }));
      p.on('error', mine(e => {
        if (e.type === 'peer-unavailable') { if (!this.live) this.cb.status('notfound'); }
        else if (e.type === 'unavailable-id') { this.ready = false; this.cb.status('reopening'); }
        else if (e.type === 'browser-incompatible') this.cb.status('unsupported');
        else if (!this.live) this.cb.status('nonet');
      }));
    }
    dial() { if (this.live || !this.ready) return; this.tried = Date.now(); if (this.trying) try { this.trying.close(); } catch (e) {} this.trying = this.peer.connect(PRE + this.code, { reliable: true }); this.take(this.trying); }
    take(c) {
      c.on('open', () => { if (this.dead) return c.close(); if (this.role === 'guest') this.use(c); });
      c.on('data', m => {
        if (this.dead || !m || typeof m !== 'object') return;
        if (this.role === 'host' && this.conn !== c) {
          if (m.t !== 'hello') return;
          if (this.live && this.guest !== m.id) { c.send({ t: 'full' }); return setTimeout(() => c.close(), 500); } // one seat only
          this.guest = m.id; this.use(c);
        }
        if (this.conn !== c) return;
        this.heard = Date.now(); if (m.t === 'ping') return; if (m.t === 'bye') { this.cb.msg(m); return; } this.cb.msg(m);
      });
      c.on('close', () => { if (this.conn === c) this.lost(); });
      c.on('error', () => { if (this.conn === c) this.lost(); });
    }
    use(c) { const old = this.conn; this.conn = c; this.live = true; this.heard = Date.now(); if (old && old !== c) try { old.close(); } catch (e) {} this.cb.open(); }
    lost() { if (!this.live) return; this.live = false; const c = this.conn; this.conn = null; try { c && c.close(); } catch (e) {} if (!this.dead) { this.cb.drop(); if (this.role === 'guest') this.tick(); } }
    tick() {
      if (this.dead) return; const now = Date.now();
      if (this.live) { this.send({ t: 'ping' }); if (now - this.heard > 9000) this.lost(); }
      if (this.ready && this.peer.disconnected) this.ready = false;
      if (!this.ready) { if (now - this.tried > 6000) { this.tried = now; if (this.peer.destroyed || !this.live) this.start(); else try { this.peer.reconnect(); } catch (e) {} } }
      else if (this.role === 'guest' && !this.live && now - this.tried > 4500) this.dial();
    }
    send(m) { if (this.conn && this.conn.open) try { this.conn.send(m); return true; } catch (e) {} return false; }
    close() { this.send({ t: 'bye' }); this.dead = true; clearInterval(this.beat); document.removeEventListener('visibilitychange', this.wake); root.removeEventListener('online', this.wake); const p = this.peer; setTimeout(() => { try { p.destroy(); } catch (e) {} }, 300); }
  }
  root.Net = { Link, newCode, LETTERS };
})(window);
