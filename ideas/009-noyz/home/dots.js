/* ---------- the dots ----------
   One field of 24,000 points for the whole page. Every scene is an empty box in the layout (a slot).
   The points live in the coordinates of the slot they belong to and are drawn on one fixed canvas,
   so they scroll with their slot, and fly to the next slot when it comes into view. */
const Dots = (function () {
  let cv = $('#dots');
  const N = 24000, DPR = Math.min(2, window.devicePixelRatio || 1);
  const P = new Float32Array(3 * N); /* x, y, size: exactly what is drawn */
  const vel = new Float32Array(2 * N), tgt = new Float32Array(2 * N), tsz = new Float32Array(N);
  const stiff = new Float32Array(N), ph = new Float32Array(N);
  let seed = 5;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < N; i++) { stiff[i] = 0.5 + rnd() * rnd() * 1.6; ph[i] = rnd() * 6.2832; }

  const S = {
    hero: { el: $('#slotHero'), w: 800, h: 800, dot: 3.1, rgb: [58, 31, 174] },
    body: { el: $('#slotBody'), w: 720, h: 900, dot: 3, rgb: [23, 18, 15] },
    seal: { el: $('#slotSeal'), w: 800, h: 800, dot: 3.1, rgb: [214, 203, 250] },
  };
  const LIST = Object.values(S);
  LIST.forEach((s) => Object.assign(s, { k: 1, ox: 0, oy: 0, vis: 0, mid: 0, near: false }));
  const api = { forms: FORMS, onForm: null, onZone: null };

  /* ----- a drawing as N points: scale its ink so it adds up to N, then pass the rounding
     error on to the neighbours (Floyd-Steinberg). Dense ink gets many points, bare skin none. ----- */
  const CELL = 2, GW = S.hero.w / CELL, GH = S.hero.h / CELL;
  function points(f) {
    return f.job || (f.job = (async () => {
      const g = mk(GW, GH), x = g.getContext('2d', { willReadFrequently: true });
      const src = f.piece ? inkCanvas(await getPiece(f.piece)) : await loadImg(A.stamp);
      contain(x, src, GW, GH, f.pad);
      const im = x.getImageData(0, 0, GW, GH).data, d = new Float32Array(GW * GH);
      let sum = 0;
      for (let i = 0; i < d.length; i++) { d[i] = Math.pow(im[4 * i + 3] / 255, f.gamma); sum += d[i]; }
      if (!sum) throw new Error('empty drawing');
      for (let it = 0; it < 3; it++) { const k = N / sum; sum = 0; for (let i = 0; i < d.length; i++) { d[i] = Math.min(0.94, d[i] * k); sum += d[i]; } }
      const out = [];
      for (let y = 0; y < GH; y++) {
        const dir = y & 1 ? -1 : 1;
        for (let j = 0; j < GW; j++) {
          const xx = dir > 0 ? j : GW - 1 - j, i = y * GW + xx, v = d[i], on = v > 0.5;
          if (on) out.push((xx + 0.5 + (rnd() - 0.5) * 0.7) * CELL, (y + 0.5 + (rnd() - 0.5) * 0.7) * CELL);
          const e = v - (on ? 1 : 0), xn = xx + dir, xp = xx - dir;
          if (xn >= 0 && xn < GW) d[i + dir] += e * 0.4375;
          if (y + 1 < GH) {
            if (xp >= 0 && xp < GW) d[i + GW - dir] += e * 0.1875;
            d[i + GW] += e * 0.3125;
            if (xn >= 0 && xn < GW) d[i + GW + dir] += e * 0.0625;
          }
        }
      }
      /* exactly N, in random order: thin out a surplus, or double up along the densest lines */
      if (!out.length) throw new Error('empty drawing');
      const have = out.length / 2, pts = new Float32Array(2 * N), idx = new Uint32Array(have);
      for (let i = 0; i < have; i++) idx[i] = i;
      for (let i = have - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0, t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
      for (let i = 0; i < N; i++) {
        const s = idx[i % have], extra = i >= have ? 1.6 : 0;
        pts[2 * i] = out[2 * s] + (rnd() - 0.5) * extra; pts[2 * i + 1] = out[2 * s + 1] + (rnd() - 0.5) * extra;
      }
      return (f.pts = pts);
    })());
  }

  /* ----- the figure: a cloud of surface points with normals, built offline (body.js) ----- */
  const NB = BODY.n, NBU = Math.min(NB, N), ZKEYS = BODY.zones;
  const D = new Float32Array(6 * NB), ZN = new Int8Array(NB), TH = new Float32Array(NB);
  (function () {
    const bin = atob(BODY.d), raw = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) raw[i] = bin.charCodeAt(i);
    const xyz = new Int16Array(raw.buffer, 0, 3 * NB), nrm = new Int8Array(raw.buffer, 6 * NB, 3 * NB);
    for (let i = 0; i < NB; i++) {
      for (let a = 0; a < 3; a++) { D[6 * i + a] = xyz[3 * i + a] / BODY.scale; D[6 * i + 3 + a] = nrm[3 * i + a] / 127; }
      const z = raw[9 * NB + i];
      ZN[i] = z === 255 ? -1 : z; TH[i] = rnd();
    }
  })();
  const SX = new Float32Array(NB), SY = new Float32Array(NB), ZR = new Float32Array(NB), NZ = new Float32Array(NB), LA = new Float32Array(NB), BS = new Float32Array(NB), VIS = new Uint8Array(NB);
  const bmap = new Uint16Array(N);
  for (let i = 0; i < N; i++) bmap[i] = i < NBU ? i : (rnd() * NBU) | 0;
  const SC = 478, CX = S.body.w / 2, CY = S.body.h / 2 + 4, BC = 12, BGW = Math.ceil(S.body.w / BC) + 1, BGH = Math.ceil(S.body.h / BC) + 1;
  const LX = -0.45, LY = 0.5, LZ = 0.74, zb = new Float32Array(BGW * BGH);
  let ang = 0.3, target = null, sel = ZKEYS.indexOf('upperarm'), bodyTouched = false;
  function projectBody() {
    const ca = Math.cos(ang), sa = Math.sin(ang);
    zb.fill(-9);
    for (let i = 0; i < NB; i++) {
      const o = i * 6, x = D[o] * ca + D[o + 2] * sa, z = -D[o] * sa + D[o + 2] * ca, nxr = D[o + 3] * ca + D[o + 5] * sa, nzr = -D[o + 3] * sa + D[o + 5] * ca;
      const sx = CX + x * SC, sy = CY - (D[o + 1] - 0.86) * SC;
      SX[i] = sx; SY[i] = sy; ZR[i] = z; NZ[i] = nzr; LA[i] = nxr * LX + D[o + 4] * LY + nzr * LZ;
      if (nzr > 0) { const c = ((sy / BC) | 0) * BGW + ((sx / BC) | 0); if (z > zb[c]) zb[c] = z; }
    }
    for (let i = 0; i < NB; i++) {
      let s = 0;
      const nzr = NZ[i], seen = nzr > 0 && ZR[i] >= zb[((SY[i] / BC) | 0) * BGW + ((SX[i] / BC) | 0)] - 0.045;
      VIS[i] = seen ? 1 : 0;
      if (seen) {
        if (ZN[i] === sel) s = 1.35;
        else { const dark = clamp(0.8 - LA[i] * 0.75, 0, 1); if (nzr < 0.3 || TH[i] < Math.pow(dark, 1.3) * 0.82 + 0.17) s = 1; }
      }
      BS[i] = s;
    }
    for (let i = 0; i < N; i++) { const b = bmap[i]; tgt[2 * i] = SX[b]; tgt[2 * i + 1] = SY[b]; tsz[i] = i < NBU ? BS[b] : 0; }
  }
  function turn(dt) {
    if (target !== null) {
      const d = ((target - ang + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      if (Math.abs(d) < 0.004 || RM) { ang = target; target = null; } else ang += d * Math.min(1, dt * 5.5);
    } else if (!bodyTouched && !RM && !drag) ang += dt * 0.3;
  }

  /* ----- drawing ----- */
  let gl = null, flat = null, prog = null, buf = null, ap = 0, uni = {}, VW = 1, VH = 1;
  const col = S.hero.rgb.slice();
  function initGL() {
    try {
      gl = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false }) || cv.getContext('experimental-webgl');
      if (!gl) return;
      prog = glProg(gl,
        'attribute vec3 p;uniform vec2 uV;uniform vec3 uT;uniform float uS;varying float vA;void main(){vec2 q=p.xy*uT.z+uT.xy;float s=uS*p.z;vA=clamp(s/1.6,0.,1.);gl_Position=p.z<.05?vec4(2.,2.,0.,1.):vec4(q.x/uV.x*2.-1.,1.-q.y/uV.y*2.,0.,1.);gl_PointSize=max(1.,s);}',
        'precision mediump float;uniform vec3 uC;varying float vA;void main(){float a=smoothstep(.5,.3,length(gl_PointCoord-.5))*vA;gl_FragColor=vec4(uC*a,a);}');
      buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, P, gl.DYNAMIC_DRAW);
      for (const u of ['uV', 'uT', 'uS', 'uC']) uni[u] = gl.getUniformLocation(prog, u);
      ap = gl.getAttribLocation(prog, 'p');
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(0, 0, 0, 0);
    } catch (e) {
      /* a canvas that already gave a WebGL context cannot give a 2D one: start over on a fresh canvas */
      if (gl) { const c2 = cv.cloneNode(false); cv.replaceWith(c2); cv = c2; }
      gl = null;
    }
  }
  function resize() {
    VW = cv.clientWidth || window.innerWidth; VH = cv.clientHeight || window.innerHeight;
    const w = Math.round(VW * DPR), h = Math.round(VH * DPR);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  }
  function wipe() {
    if (gl) { gl.viewport(0, 0, cv.width, cv.height); gl.clear(gl.COLOR_BUFFER_BIT); } else if (flat) flat.clearRect(0, 0, cv.width, cv.height);
  }
  function render() {
    const s = cur;
    if (!gl) {
      if (!flat) return;
      flat.clearRect(0, 0, cv.width, cv.height);
      flat.fillStyle = `rgb(${col.map(Math.round)})`;
      const kk = s.k * DPR, ox = s.ox * DPR, oy = s.oy * DPR, d0 = s.dot * kk * 0.86;
      for (let i = 0, o = 0; i < N; i++, o += 3) {
        const z = P[o + 2];
        if (z < 0.05) continue;
        const d = Math.max(1, d0 * z);
        flat.fillRect(P[o] * kk + ox - d / 2, P[o + 1] * kk + oy - d / 2, d, d);
      }
      return;
    }
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, P);
    gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 3, gl.FLOAT, false, 0, 0);
    gl.uniform2f(uni.uV, VW, VH); gl.uniform3f(uni.uT, s.ox, s.oy, s.k);
    gl.uniform1f(uni.uS, s.dot * s.k * DPR); gl.uniform3f(uni.uC, col[0] / 255, col[1] / 255, col[2] / 255);
    gl.drawArrays(gl.POINTS, 0, N);
  }

  /* ----- which slot owns the points ----- */
  let cur = null, ready = false, lost = false, cleared = false, raf = 0, last = 0, tm = 0, since = 9, lock = 0;
  function measure() {
    resize();
    const ih = window.innerHeight;
    for (const s of LIST) {
      const r = s.el.getBoundingClientRect();
      s.k = Math.max(0.01, Math.min(r.width / s.w, r.height / s.h));
      s.ox = r.left + (r.width - s.w * s.k) / 2; s.oy = r.top + (r.height - s.h * s.k) / 2;
      s.vis = r.height > 0 ? clamp(Math.min(r.bottom, ih) - Math.max(r.top, 0), 0, r.height) / Math.min(r.height, ih) : 0;
      s.mid = Math.abs((r.top + r.bottom) / 2 - ih / 2);
      s.near = r.bottom > -0.8 * ih && r.top < 1.8 * ih;
    }
  }
  function pick() {
    let best = LIST[0];
    for (const s of LIST) if (s.vis > best.vis || (s.vis === best.vis && s.mid < best.mid)) best = s;
    if (!cur) return best;
    return best !== cur && best.vis > 0.3 && best.vis > cur.vis + 0.12 ? best : cur;
  }
  function aim() {
    if (cur === S.body) { projectBody(); return; }
    const f = cur === S.hero ? FORMS[form] : FORMS[0];
    if (f.pts) { tgt.set(f.pts); tsz.fill(1); }
  }
  function snap() {
    for (let i = 0; i < N; i++) { P[3 * i] = tgt[2 * i]; P[3 * i + 1] = tgt[2 * i + 1]; P[3 * i + 2] = tsz[i]; }
    vel.fill(0);
    for (let a = 0; a < 3; a++) col[a] = cur.rgb[a];
  }
  function kick(v) { for (let j = 0; j < 2 * N; j++) vel[j] += (rnd() - 0.5) * v; }
  function switchTo(to) {
    const from = cur;
    cur = to; since = 0; lock = 0; ptr.on = false;
    if (from) {
      /* say where every point is in the new slot's coordinates. Points far off screen
         are gathered just beyond the edge, so they pour in instead of crossing the whole page. */
      const ih = window.innerHeight, f = from.k / to.k;
      for (let i = 0; i < N; i++) {
        const j = 2 * i, o = 3 * i, x = P[o] * from.k + from.ox;
        let y = P[o + 1] * from.k + from.oy;
        if (y < -0.6 * ih) y = -(0.04 + rnd() * 0.5) * ih; else if (y > 1.6 * ih) y = (1.04 + rnd() * 0.5) * ih;
        P[o] = (x - to.ox) / to.k; P[o + 1] = (y - to.oy) / to.k;
        vel[j] = vel[j] * f + (rnd() - 0.5) * 420; vel[j + 1] = vel[j + 1] * f + (rnd() - 0.5) * 420;
      }
    }
    aim();
    if (RM) snap();
  }

  /* ----- the forms at the top ----- */
  let form = 0, touched = false, busy = false, cycle = 0;
  async function show(i, user) {
    if (user) touched = true;
    if (busy) return;
    busy = true;
    try {
      await points(FORMS[i]);
      form = i; cycle = 0;
      if (cur === S.hero) { aim(); if (RM) snap(); else kick(520); }
      if (api.onForm) api.onForm(i);
      points(FORMS[(i + 1) % FORMS.length]).catch(() => {});
    } catch (e) { /* the drawing did not load: the points stay as they are */ }
    busy = false;
    wake();
  }

  /* ----- motion ----- */
  const ptr = { on: false, x: 0, y: 0 };
  function step(dt) {
    const body = cur === S.body, boost = body ? 1 + 14 * lock : 1, cb = 6.2 * Math.sqrt(boost);
    const grow = 1 - Math.exp(-dt * (body ? lerp(2.4, 10, lock) : 5)), wob = body ? 0.3 : 0.55;
    const px = ptr.on && !body ? ptr.x : -99999, py = ptr.y, R = clamp(64 / cur.k, 80, 190), R2 = R * R;
    for (let i = 0; i < N; i++) {
      const j = 2 * i, o = 3 * i, k = 30 * stiff[i] * boost, x = P[o], y = P[o + 1];
      let vx = vel[j], vy = vel[j + 1];
      let ax = (tgt[j] + Math.sin(tm * 1.7 + ph[i]) * wob - x) * k - vx * cb, ay = (tgt[j + 1] + Math.cos(tm * 1.4 + ph[i]) * wob - y) * k - vy * cb;
      const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy;
      if (d2 < R2) { const d = Math.sqrt(d2) + 0.01, f = 1 - d / R, F = f * f * 9000 / d; ax += dx * F; ay += dy * F; }
      vx += ax * dt; vy += ay * dt;
      P[o] = x + vx * dt; P[o + 1] = y + vy * dt; vel[j] = vx; vel[j + 1] = vy;
      P[o + 2] += (tsz[i] - P[o + 2]) * grow;
    }
  }
  function blast() {
    const R = clamp(96 / cur.k, 120, 260);
    for (let i = 0; i < N; i++) {
      const dx = P[3 * i] - ptr.x, dy = P[3 * i + 1] - ptr.y, d = Math.hypot(dx, dy);
      if (d < R) { const f = (1 - d / R) * 620 / (d + 1); vel[2 * i] += dx * f; vel[2 * i + 1] += dy * f; }
    }
  }
  function frame(t) {
    raf = 0;
    const dt = Math.min(34, t - last) / 1000; last = t;
    if (lost || !ready) return;
    measure();
    const nx = pick();
    if (nx !== cur) switchTo(nx);
    if (!cur.near) { if (!cleared) { wipe(); cleared = true; } return; } /* nothing to draw: sleep until the next scroll */
    cleared = false;
    if (RM) { if (cur === S.body) { turn(0); projectBody(); } snap(); render(); return; }
    tm += dt; since += dt;
    if (cur === S.body) { turn(dt); lock = smooth(0.5, 1.5, since); projectBody(); }
    else if (cur === S.hero && !touched && !busy && cur.vis > 0.25 && (cycle += dt) > 5.4) show((form + 1) % FORMS.length, false);
    step(dt);
    const e = 1 - Math.exp(-dt * 5);
    for (let a = 0; a < 3; a++) col[a] += (cur.rgb[a] - col[a]) * e;
    render();
    raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  /* ----- touch: the forms scatter, the figure turns ----- */
  function scatter(s) {
    const at = (e) => { ptr.x = (e.clientX - s.ox) / s.k; ptr.y = (e.clientY - s.oy) / s.k; };
    let down = null;
    s.el.addEventListener('pointerdown', (e) => {
      if (cur !== s) return;
      at(e); ptr.on = true; down = { x: e.clientX, y: e.clientY, mouse: e.pointerType === 'mouse' };
      if (down.mouse) blast();
      wake();
    });
    s.el.addEventListener('pointermove', (e) => { if (cur === s) { at(e); ptr.on = true; } });
    s.el.addEventListener('pointerup', (e) => {
      if (cur === s && down && !down.mouse && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12) { at(e); blast(); }
      down = null;
      if (e.pointerType !== 'mouse') ptr.on = false;
    });
    s.el.addEventListener('pointerleave', () => { ptr.on = false; });
    s.el.addEventListener('pointercancel', () => { ptr.on = false; down = null; });
  }
  scatter(S.hero); scatter(S.seal);

  let drag = null;
  function choose(key, turnTo, user) {
    const i = ZKEYS.indexOf(key);
    if (i < 0) return;
    sel = i;
    if (turnTo) target = ZONES[key].ang;
    if (user) bodyTouched = true;
    if (api.onZone) api.onZone(key, !!user);
    wake();
  }
  (function () {
    const b = S.body, el = b.el;
    const loc = (e) => [(e.clientX - b.ox) / b.k, (e.clientY - b.oy) / b.k];
    el.addEventListener('pointerdown', (e) => { const q = loc(e); drag = { x: q[0], a: ang, moved: false, id: e.pointerId }; });
    el.addEventListener('pointermove', (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const q = loc(e);
      if (!drag.moved && Math.abs(q[0] - drag.x) < 8) return;
      if (!drag.moved) { drag.moved = true; bodyTouched = true; target = null; el.classList.add('is-used'); try { el.setPointerCapture(e.pointerId); } catch (err) { /* fine without it */ } }
      ang = drag.a + (q[0] - drag.x) * 0.011;
      wake();
    });
    el.addEventListener('pointerup', (e) => {
      if (!drag) return;
      const d = drag; drag = null;
      if (d.moved || cur !== b) return;
      const q = loc(e);
      let best = 30 * 30, bi = -1;
      for (let i = 0; i < NBU; i++) { if (!VIS[i] || ZN[i] < 0) continue; const dx = SX[i] - q[0], dy = SY[i] - q[1], dd = dx * dx + dy * dy; if (dd < best) { best = dd; bi = i; } }
      if (bi >= 0) { el.classList.add('is-used'); choose(ZKEYS[ZN[bi]], false, true); }
    });
    el.addEventListener('pointercancel', () => { drag = null; });
  })();

  /* ----- start: noise all over the screen that gathers into the logo ----- */
  (async function () {
    initGL();
    if (!gl) flat = cv.getContext('2d');
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
    cv.addEventListener('webglcontextrestored', () => { lost = false; initGL(); wake(); });
    measure();
    cur = pick();
    for (let i = 0; i < N; i++) { P[3 * i] = (rnd() * VW - cur.ox) / cur.k; P[3 * i + 1] = (rnd() * window.innerHeight - cur.oy) / cur.k; }
    try { await points(FORMS[0]); } catch (e) { return; } /* without the logo there is nothing to draw */
    ready = true;
    measure(); aim();
    if (RM) snap();
    addEventListener('scroll', wake, { passive: true });
    addEventListener('resize', wake);
    wake();
    points(FORMS[1]).catch(() => {});
  })();

  api.show = show; api.choose = choose;
  return api;
})();
