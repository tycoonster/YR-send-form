/* ---------- 08 dot by dot: thousands of points gather into the logo and the works ---------- */
(function () {
  const root = $('#c8 .site'), stage = $('#c8stage'), cv = $('#c8cv'), box = $('#c8forms'), cnt = $('#c8count');
  const W = 720, H = 900, N = 24000, CELL = 2, GW = W / CELL, GH = H / CELL, RES = cv.width / W;
  const BG = [235, 230, 251], DOT = [58, 31, 174];
  const FORMS = [
    { k: 'logo', he: 'הלוגו', pad: 34, gamma: 1 },
    { k: 'sea', he: 'צב ומנטה', piece: 'turtle', pad: 10, gamma: 1.35 },
    { k: 'phoenix', he: 'עוף החול', piece: 'phoenix', pad: 22, gamma: 1.2 },
    { k: 'mom', he: 'אם ותינוק', piece: 'mom', pad: 26, gamma: 0.8 },
    { k: 'rose', he: 'ורד', piece: 'rose', pad: 22, gamma: 1.1 },
  ];
  const pos = new Float32Array(2 * N), vel = new Float32Array(2 * N), tgt = new Float32Array(2 * N), stiff = new Float32Array(N), ph = new Float32Array(N);
  let seed = 5;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < N; i++) {
    pos[2 * i] = rnd() * W; pos[2 * i + 1] = rnd() * H; tgt[2 * i] = pos[2 * i]; tgt[2 * i + 1] = pos[2 * i + 1];
    stiff[i] = 0.5 + rnd() * rnd() * 1.6; ph[i] = rnd() * 6.2832;
  }
  cnt.textContent = N.toLocaleString('en-US');

  /* Turn a drawing into N points: scale its ink so it adds up to N, then diffuse the rounding
     error to the neighbours (Floyd-Steinberg). Dense ink gets many points, empty skin none. */
  async function points(f) {
    if (f.pts) return f.pts;
    const g = mk(GW, GH), x = g.getContext('2d', { willReadFrequently: true });
    const src = f.piece ? inkCanvas(await getPiece(f.piece)) : await loadImg(A.stamp);
    contain(x, src, GW, GH, f.pad);
    const im = x.getImageData(0, 0, GW, GH).data, d = new Float32Array(GW * GH);
    let sum = 0;
    for (let i = 0; i < d.length; i++) { d[i] = Math.pow(im[4 * i + 3] / 255, f.gamma); sum += d[i]; }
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
  }

  let gl = null, flat = null, prog = null, buf = null, ap = 0, uni = {};
  function initGL() {
    try {
      gl = cv.getContext('webgl', { alpha: false, antialias: false }) || cv.getContext('experimental-webgl');
      if (!gl) return;
      prog = glProg(gl,
        'attribute vec2 p;uniform vec2 uR;uniform float uS;void main(){gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0.,1.);gl_PointSize=uS;}',
        'precision mediump float;uniform vec3 uC;void main(){float a=smoothstep(.5,.3,length(gl_PointCoord-.5));gl_FragColor=vec4(uC*a,a);}');
      buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
      for (const u of ['uR', 'uS', 'uC']) uni[u] = gl.getUniformLocation(prog, u);
      ap = gl.getAttribLocation(prog, 'p');
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.clearColor(BG[0] / 255, BG[1] / 255, BG[2] / 255, 1);
    } catch (e) { gl = null; }
  }
  function render() {
    if (!gl) {
      flat.fillStyle = `rgb(${BG})`; flat.fillRect(0, 0, cv.width, cv.height);
      flat.fillStyle = `rgb(${DOT})`;
      const s = 2.5 * RES;
      for (let i = 0; i < N; i++) flat.fillRect(pos[2 * i] * RES - s / 2, pos[2 * i + 1] * RES - s / 2, s, s);
      return;
    }
    gl.viewport(0, 0, cv.width, cv.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, pos);
    gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(uni.uR, W, H); gl.uniform1f(uni.uS, 2.9 * RES); gl.uniform3f(uni.uC, DOT[0] / 255, DOT[1] / 255, DOT[2] / 255);
    gl.drawArrays(gl.POINTS, 0, N);
  }

  let cur = -1, touched = false, booted = false, busy = false, lost = false, raf = 0, last = 0, tm = 0, cycle = 0;
  const ptr = { on: false, x: 0, y: 0 };
  async function show(i, burst) {
    if (busy) return;
    busy = true;
    try {
      const pts = await points(FORMS[i]);
      cur = i; tgt.set(pts);
      if (RM) { pos.set(pts); vel.fill(0); render(); } else if (burst) { for (let j = 0; j < 2 * N; j++) vel[j] += (rnd() - 0.5) * 520; }
      $$('button', box).forEach((b, j) => b.setAttribute('aria-pressed', j === i ? 'true' : 'false'));
    } catch (e) { /* the drawing did not load: the points stay as they are */ }
    busy = false;
  }
  function step(dt) {
    const px = ptr.on ? ptr.x : -9999, py = ptr.y, R = 96, R2 = R * R;
    for (let i = 0; i < N; i++) {
      const j = 2 * i, k = 30 * stiff[i];
      let x = pos[j], y = pos[j + 1], vx = vel[j], vy = vel[j + 1];
      let ax = (tgt[j] + Math.sin(tm * 1.7 + ph[i]) * 0.55 - x) * k - vx * 6.2, ay = (tgt[j + 1] + Math.cos(tm * 1.4 + ph[i]) * 0.55 - y) * k - vy * 6.2;
      const dx = x - px, dy = y - py, d2 = dx * dx + dy * dy;
      if (d2 < R2) { const d = Math.sqrt(d2) + 0.01, f = 1 - d / R, F = f * f * 9000 / d; ax += dx * F; ay += dy * F; }
      vx += ax * dt; vy += ay * dt;
      pos[j] = x + vx * dt; pos[j + 1] = y + vy * dt; vel[j] = vx; vel[j + 1] = vy;
    }
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(34, t - last) / 1000; last = t;
    if (cur < 0 || lost) return;
    tm += dt;
    if (!touched && !busy && (cycle += dt) > 5.4) { cycle = 0; show((cur + 1) % FORMS.length, true); }
    step(dt);
    render();
  }

  FORMS.forEach((f, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.textContent = f.he; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { touched = true; show(i, true); });
    box.appendChild(b);
  });
  const at = (e) => { const q = localXY(cv, e); ptr.x = q[0] / RES; ptr.y = q[1] / RES; };
  stage.addEventListener('pointerdown', (e) => {
    at(e); ptr.on = true;
    /* a tap is a small blast */
    for (let i = 0; i < N; i++) {
      const dx = pos[2 * i] - ptr.x, dy = pos[2 * i + 1] - ptr.y, d = Math.hypot(dx, dy);
      if (d < 150) { const f = (1 - d / 150) * 620 / (d + 1); vel[2 * i] += dx * f; vel[2 * i + 1] += dy * f; }
    }
  });
  stage.addEventListener('pointermove', (e) => { at(e); ptr.on = true; });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) stage.addEventListener(ev, (e) => { if (ev !== 'pointerup' || e.pointerType !== 'mouse') ptr.on = false; });
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  cv.addEventListener('webglcontextrestored', () => { lost = false; initGL(); render(); });

  onScreen(root, () => {
    if (!booted) { booted = true; initGL(); if (!gl) flat = cv.getContext('2d'); render(); show(0, false); }
    if (!raf && !RM) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }, () => { ptr.on = false; cancelAnimationFrame(raf); raf = 0; });
})();
