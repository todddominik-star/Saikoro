// Saikoro sounds, all made on the fly. No sound files needed.
(function (root) {
  'use strict';
  let ac = null, noise = null; const on = { sound: true, buzz: true };
  function ctx() {
    if (!ac) { const C = root.AudioContext || root.webkitAudioContext; if (!C) return null; ac = new C();
      noise = ac.createBuffer(1, ac.sampleRate * .12, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 9); }
    if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac;
  }
  function clack(at, v) { const c = ctx(); if (!c || !on.sound) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = noise; s.playbackRate.value = .8 + Math.random() * .6; f.type = 'bandpass'; f.frequency.value = 1500 + Math.random() * 1500; f.Q.value = 2.2; g.gain.value = Math.min(1, .2 + v / 700); s.connect(f).connect(g).connect(c.destination); s.start(c.currentTime + at); }
  function tone(at, hz, len, vol) { const c = ctx(); if (!c || !on.sound) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = 'sine'; o.frequency.value = hz;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len + .05); }
  function swish(at, len, hz) { const c = ctx(); if (!c || !on.sound) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at; s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(hz * .55, t + len); f.Q.value = .8;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + len * .3); g.gain.linearRampToValueAtTime(0, t + len); s.connect(f).connect(g).connect(c.destination); s.start(t); s.stop(t + len + .02); }
  const run = (n, gap, len, vol) => n.forEach((h, i) => tone(i * gap, h, len, vol));
  root.Sound = { on, unlock: ctx, buzz: p => { if (on.buzz && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} },
    roll: hits => hits.forEach(h => clack(h.t, h.v)), keep: () => clack(0, 150), card: () => swish(0, .09, 2600), sweep: () => swish(0, .16, 1500), dealt: n => { for (let i = 0; i < n; i++) swish(i * .085, .06, 2900); },
    magic: () => run([1047, 1319, 1568, 2093, 2637], .07, .7, .09), score: () => run([523, 659], .08, .35, .13),
    big: () => run([523, 659, 784, 1047, 1319], .1, .6, .13), turn: () => run([784, 1047], .12, .5, .1), win: () => run([523, 659, 784, 1047, 784, 1047, 1319], .13, .8, .13) };
})(window);
