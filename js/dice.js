// Saikoro dice: draws translucent cherry dice (WebGL) and works out how they tumble.
// Everything is measured in table units: the tray is 360 wide and 160 tall.
(function (root) {
  'use strict';
  const W = 360, H = 160, SIZE = 52, ROW_Y = 38, KEEP_Y = 118, ROLL_H = 89;
  const slotX = i => 36 + 72 * i;
  const mul = (a, b) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r*3]*b[c] + a[r*3+1]*b[c+3] + a[r*3+2]*b[c+6]); return o; };
  const rot = (x, y, z, a) => { const c = Math.cos(a), s = Math.sin(a), t = 1 - c; return [t*x*x+c, t*x*y-s*z, t*x*z+s*y, t*x*y+s*z, t*y*y+c, t*y*z-s*x, t*x*z-s*y, t*y*z+s*x, t*z*z+c]; };
  const Q = Math.PI / 2;
  // Turns the die so the wanted number faces the player. Faces: 1 +z, 6 -z, 2 +x, 5 -x, 3 +y, 4 -y.
  const FACE = { 1: rot(1,0,0,0), 6: rot(1,0,0,Math.PI), 2: rot(0,1,0,-Q), 5: rot(0,1,0,Q), 3: rot(1,0,0,Q), 4: rot(1,0,0,-Q) };
  const seeded = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  // Rolls circles across the table, then turns them backwards from the final number,
  // so the tumble always ends on the value the rules picked.
  function plan(rolled, values, still, seed) {
    const r = seeded(seed), side = r() < .5 ? 1 : -1, floor = still.length ? ROLL_H : H, dt = 1 / 120, D = SIZE * 1.06, R = SIZE / 2;
    const b = rolled.map((i, n) => ({ i, x: side > 0 ? -R - 6 - (n >> 1) * D * 1.05 : W + R + 6 + (n >> 1) * D * 1.05, y: rolled.length === 1 ? floor * (.3 + .4 * r()) : (n % 2 ? floor - R - 6 - 8 * r() : R + 6 + 8 * r()),
      vx: side * (560 + 260 * r()), vy: (r() - .5) * 420, in: false, path: [], hop: 1 + r() * .5 }));
    const hits = []; // kept dice sit in their own strip below ROLL_H, so rolling dice never touch them
    let t = 0, steps = 0;
    for (; steps < 190; steps++, t += dt) {
      b.forEach(d => {
        d.x += d.vx * dt; d.y += d.vy * dt;
        const f = Math.exp(-1.5 * dt); d.vx *= f; d.vy *= f;
        const sp = Math.hypot(d.vx, d.vy), cut = Math.max(0, sp - (t > .7 ? 620 : 150) * dt) / (sp || 1); d.vx *= cut; d.vy *= cut;
        if (d.x > R && d.x < W - R) d.in = true; else if (!d.in && d.vx * side < 340) d.vx = 340 * side; // always comes onto the table
        const wall = v => { if (v > 60) hits.push({ t, v }); };
        if (d.y < R) { d.y = R; wall(-d.vy); d.vy = Math.abs(d.vy) * .65; }
        if (d.y > floor - R) { d.y = floor - R; wall(d.vy); d.vy = -Math.abs(d.vy) * .65; }
        if (d.in && d.x < R) { d.x = R; wall(-d.vx); d.vx = Math.abs(d.vx) * .65; }
        if (d.in && d.x > W - R) { d.x = W - R; wall(d.vx); d.vx = -Math.abs(d.vx) * .65; }
      });
      for (let k = 0; k < 2; k++) for (let i = 0; i < b.length; i++) {
        for (let j = i + 1; j < b.length; j++) {
          const p = b[i], q = b[j], dx = q.x - p.x, dy = q.y - p.y, L = Math.hypot(dx, dy) || 1;
          if (L >= D) continue;
          const nx = dx / L, ny = dy / L, push = (D - L) / 2, rel = (p.vx - q.vx) * nx + (p.vy - q.vy) * ny;
          p.x -= nx * push; p.y -= ny * push; q.x += nx * push; q.y += ny * push;
          if (rel > 0) { const m = rel * .88; p.vx -= m * nx; p.vy -= m * ny; q.vx += m * nx; q.vy += m * ny; if (rel > 40) hits.push({ t, v: rel }); }
        }
      }
      b.forEach(d => d.path.push([d.x, d.y]));
      if (t > .6 && b.every(d => d.in && Math.hypot(d.vx, d.vy) < 4)) break;
    }
    // Dice tip over their edges in quick quarter turns instead of balancing on a corner.
    const tip = a => { const n = Math.floor(a / Q), f = Math.min(1, Math.max(0, (a / Q - n - .22) / .56)); return (n + f * f * (3 - 2 * f)) * Q; };
    b.forEach(d => {
      const n = d.path.length, yaw = (r() - .5) * 1.3; d.yaw = yaw; d.R = new Array(n); d.lift = new Array(n).fill(0);
      let R0 = mul(rot(0, 0, 1, yaw), FACE[values[d.i]]), left = 0; d.R[n - 1] = R0;
      for (let k = n - 1; k > 0; k--) {
        const dx = d.path[k][0] - d.path[k-1][0], dy = -(d.path[k][1] - d.path[k-1][1]), L = Math.hypot(dx, dy);
        if (L > 1e-4 && L < 20) { const a0 = tip(left), a1 = tip(left + L / (SIZE * .5)); left += L / (SIZE * .5); R0 = mul(rot(-dy / L, dx / L, 0, -(a1 - a0)), R0); }
        d.R[k-1] = R0;
        const tt = k * dt, h = d.hop; // three shrinking bounces
        d.lift[k] = tt < .3 ? h * .42 * Math.sin(Math.PI * tt / .3) : tt < .52 ? h * .2 * Math.sin(Math.PI * (tt - .3) / .22) : tt < .66 ? h * .07 * Math.sin(Math.PI * (tt - .52) / .14) : 0;
      }
    });
    const thin = []; hits.sort((a, c) => a.t - c.t).forEach(h => { if (!thin.length || h.t - thin[thin.length-1].t > .03) thin.push(h); });
    [.3, .52].forEach(x => thin.push({ t: x, v: 260 }));
    return { dice: b, dur: b.length ? b[0].path.length * dt : 0, hits: thin.sort((a, c) => a.t - c.t) };
  }

  const VS = 'attribute vec2 a;uniform vec2 c,res;uniform float s;varying vec2 p;void main(){p=a*1.75;vec2 q=(c+vec2(p.x,-p.y)*s)/res*2.-1.;gl_Position=vec4(q.x,-q.y,0.,1.);}';
  const FS = `precision highp float;varying vec2 p;uniform mat3 R;uniform float px,magic,lift;uniform int mode;
  float box(vec3 q){vec3 d=abs(q)-.72;return length(max(d,0.))+min(max(d.x,max(d.y,d.z)),0.)-.28;}
  float pip(vec2 u,vec2 c){return length(u-c)-.185;}
  float pips(vec3 q){vec3 a=abs(q);float v;vec2 u;
    if(a.z>a.x&&a.z>a.y){v=q.z>0.?1.:6.;u=q.xy;}else if(a.x>a.y){v=q.x>0.?2.:5.;u=q.yz;}else{v=q.y>0.?3.:4.;u=q.xz;}
    float d=9.,k=.5;
    if(v==1.||v==3.||v==5.)d=pip(u,vec2(0.));
    if(v>1.)d=min(d,min(pip(u,vec2(k)),pip(u,vec2(-k))));
    if(v>3.)d=min(d,min(pip(u,vec2(k,-k)),pip(u,vec2(-k,k))));
    if(v==6.)d=min(d,min(pip(u,vec2(k,0.)),pip(u,vec2(-k,0.))));
    return d;}
  void main(){
    if(mode==0){vec2 q=p-vec2(.10+lift*.5,-.22-lift*.7);vec2 d=abs(q)-.62;float r=length(max(d,0.))+min(max(d.x,d.y),0.)-.3;
      float a=(1.-smoothstep(-.35,.42+lift*.4,r))*(.62-lift*.3);float glow=(1.-smoothstep(-.6,.15,r))*.35;
      gl_FragColor=vec4(vec3(.34,.03,.03)*glow*a,a);return;}
    vec3 rd=normalize(vec3(0.,.26,-1.)),ro=vec3(p.x,p.y,0.)-rd*3.; 
    vec3 o=ro*R,d=rd*R;float t=1.,m=9.;
    for(int i=0;i<44;i++){float h=box(o+d*t);m=min(m,h);if(h<.002||t>6.)break;t+=h;}
    float cov=1.-smoothstep(0.,px*1.3,m);if(cov<=0.)discard;
    vec3 q=o+d*t;vec2 e=vec2(.01,0.);
    vec3 n=normalize(vec3(box(q+e.xyy)-box(q-e.xyy),box(q+e.yxy)-box(q-e.yxy),box(q+e.yyx)-box(q-e.yyx))+1e-5);
    vec3 N=R*n;
    vec3 rf=refract(d,n,.72);vec3 inv=1./(abs(rf)+1e-4);vec3 k=(.98-q*sign(rf))*inv;float th=min(k.x,min(k.y,k.z));th=clamp(th,0.,3.);
    vec3 ex=q+rf*th;
    vec3 L=normalize(vec3(-.45,.75,.95)),Hf=normalize(L-rd);
    float dif=max(dot(N,L),0.),spec=pow(max(dot(N,Hf),0.),70.),fr=pow(1.-max(dot(N,-rd),0.),2.4);
    vec3 deep=mix(vec3(.50,.0,.045),vec3(.62,.02,.13),magic),lit=mix(vec3(.93,.07,.12),vec3(1.,.22,.30),magic);
    float clear=exp(-th*.62);
    vec3 col=mix(deep,lit,clear*.75+dif*.30);
    float back=1.-smoothstep(-.03,.05,pips(ex));col+=vec3(.30,.09,.09)*back*(1.-fr)*.35;
    vec3 E=R*ex;col+=vec3(.75,.12,.08)*smoothstep(.1,1.,-E.y)*.28;
    col+=vec3(1.,.42,.40)*fr*.42;
    float pp=pips(q);float w=1.-smoothstep(-px*.9,px*.9,pp);
    col*=1.-.35*(1.-smoothstep(0.,.07,pp));
    col=mix(col,vec3(1.,.985,.96)*(.80+.24*dif),w);
    col+=vec3(1.,.93,.86)*spec*.75;
    vec2 g=N.xy-vec2(-.30,.36);col+=vec3(1.,.8,.78)*.22*(1.-smoothstep(.02,.14,dot(g,g)));
    float al=mix(mix(.97,.80,smoothstep(.15,.8,fr)),1.,w)*cov;
    gl_FragColor=vec4(col*al,al);}`;

  class Table {
    constructor(canvas) {
      this.cv = canvas; this.d = [0,1,2,3,4].map(i => ({ x: slotX(i), y: ROW_Y, R: FACE[i+1], lift: 0, w: false }));
      const gl = this.gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false });
      if (gl) this.setup();
      canvas.addEventListener('webglcontextlost', e => e.preventDefault());
      canvas.addEventListener('webglcontextrestored', () => { this.setup(); this.draw(); });
    }
    setup() {
      const gl = this.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); return o; };
      try {
        const g = gl.createProgram(); gl.attachShader(g, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(g, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(g); gl.useProgram(g);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,1,1]), gl.STATIC_DRAW);
        const a = gl.getAttribLocation(g, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
        this.u = {}; ['c','res','s','R','px','magic','lift','mode'].forEach(k => this.u[k] = gl.getUniformLocation(g, k));
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      } catch (e) { console.warn('dice drawing fell back to flat', e); this.gl = null; }
    }
    draw() {
      const gl = this.gl; if (!gl) return;
      const cssW = this.cv.clientWidth, cssH = this.cv.clientHeight; if (!cssW) return;
      const dpr = Math.min(root.devicePixelRatio || 1, 2.5), w = Math.round(cssW * dpr), h = Math.round(cssH * dpr);
      if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
      const box = this.cv.parentElement, k = box.clientWidth / W * dpr, ox = (cssW - box.clientWidth) / 2 * dpr, oy = (cssH - box.clientHeight) / 2 * dpr; gl.viewport(0, 0, w, h); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform2f(this.u.res, w, h);
      const order = this.d.slice().sort((a, b) => a.lift - b.lift);
      for (const mode of [0, 1]) { gl.uniform1i(this.u.mode, mode);
        for (const d of order) { if (d.x < -90 || d.x > W + 90) continue;
          const s = SIZE / 2 * k * (1 + d.lift * .35), R = d.R;
          gl.uniform2f(this.u.c, ox + d.x * k, oy + (d.y - d.lift * 14) * k); gl.uniform1f(this.u.s, s); gl.uniform1f(this.u.px, 1 / s);
          gl.uniform1f(this.u.magic, d.w ? 1 : 0); gl.uniform1f(this.u.lift, d.lift);
          gl.uniformMatrix3fv(this.u.R, false, [R[0],R[3],R[6],R[1],R[4],R[7],R[2],R[5],R[8]]);
          gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
    }
  }
  const PIPS = { 1: [4], 2: [2,6], 3: [2,4,6], 4: [0,2,6,8], 5: [0,2,4,6,8], 6: [0,3,6,2,5,8] };
  const svg = v => '<svg viewBox="0 0 60 60" aria-hidden="true"><rect x="2" y="2" width="56" height="56" rx="13" fill="#b5122a" stroke="#f0808c" stroke-width="2"/>' +
    PIPS[v].map(p => `<circle cx="${15 + p % 3 * 15}" cy="${15 + Math.floor(p / 3) * 15}" r="5.6" fill="#fffaf2"/>`).join('') + '</svg>';
  root.Dice = { W, H, SIZE, ROW_Y, KEEP_Y, ROLL_H, slotX, FACE, mul, rot, plan, Table, svg };
})(window);
