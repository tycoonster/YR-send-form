/* ---------- 09 the last wipe: clear the ink and see the piece for the first time ---------- */
(function () {
  const root = $('#c9 .site'), stage = $('#c9stage'), cv = $('#c9cv'), ctx = cv.getContext('2d');
  const cap = $('#c9cap'), hint = $('#c9hint'), pct = $('#c9pct'), say = $('#c9say'), auto = $('#c9auto'), next = $('#c9next');
  const W = cv.width, H = cv.height, R = 80, SW = 72, SH = 90;
  const LIST = [
    { name: 'mom', he: 'אם ותינוק', style: 'פיין ליין' },
    { name: 'turtle', he: 'צב ים, מנטה וסוסון ים', style: 'נקודות' },
    { name: 'rose', he: 'ורד', style: 'הצללה' },
  ];
  const base = mk(W, H), bx = base.getContext('2d'), smear = mk(W, H), sx = smear.getContext('2d');
  const small = mk(SW, SH), smx = small.getContext('2d', { willReadFrequently: true });
  const wts = new Float32Array(SW * SH);
  const brush = mk(160, 160);
  (function () {
    const b = brush.getContext('2d'), g = b.createRadialGradient(80, 80, 0, 80, 80, 80);
    g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(0.5, 'rgba(0,0,0,.44)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    b.fillStyle = g; b.fillRect(0, 0, 160, 160);
  })();
  let seed = 9;
  const rnd = (a, b) => { seed = (seed * 1664525 + 1013904223) >>> 0; return a + (b - a) * seed / 4294967296; };

  let idx = 0, total = 1, left = 1, fade = 1, done = false, loading = false, booted = false, dirty = false, stale = false, raf = 0, last = 0, checkT = 0, script = null;
  const towel = { on: false, x: 0, y: 0, dirt: 0 }, prev = { on: false, x: 0, y: 0 };

  /* Blur by halving a canvas a few times and doubling it back: smooth, and it works in every browser. */
  function soften(src, levels) {
    let c = src, w = src.width, h = src.height;
    for (let i = 0; i < 2 * levels; i++) {
      const nw = i < levels ? Math.max(1, w >> 1) : w * 2, nh = i < levels ? Math.max(1, h >> 1) : h * 2, d = mk(nw, nh);
      d.getContext('2d').drawImage(c, 0, 0, w, h, 0, 0, nw, nh);
      c = d; w = nw; h = nh;
    }
    return c;
  }
  /* What the skin looks like before the last wipe: ink pooled over the lines, blots, drops,
     and a thin haze left by a first careless pass of the towel. */
  function makeSmear(P, v) {
    const s = W / v[2], m = P.m, ic = inkCanvas(P, [16, 14, 22]), o = P.order;
    const dx = (m.x - v[0]) * s, dy = (m.y - v[1]) * s, dw = m.w * s, dh = m.h * s;
    const at = () => { const j = o[(rnd(0, 1) * o.length) | 0]; return [dx + (j % P.w) / P.w * dw, dy + ((j / P.w) | 0) / P.h * dh]; };
    const blot = (x, y, r, a) => {
      const g = sx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(16,14,22,${a})`); g.addColorStop(0.55, `rgba(16,14,22,${a * 0.5})`); g.addColorStop(1, 'rgba(16,14,22,0)');
      sx.fillStyle = g; sx.fillRect(x - r, y - r, 2 * r, 2 * r);
    };
    sx.globalCompositeOperation = 'source-over'; sx.globalAlpha = 1; sx.clearRect(0, 0, W, H);
    for (let i = 0; i < 22; i++) {
      const q = at();
      sx.save(); sx.translate(q[0] + rnd(-50, 50), q[1] + rnd(-30, 30)); sx.rotate(rnd(-0.14, 0.14)); sx.scale(rnd(2.6, 4.4), 1);
      blot(0, 0, rnd(30, 62), rnd(0.1, 0.2)); sx.restore();
    }
    const fat = mk(W, H), fx = fat.getContext('2d');
    for (let k = 0; k < 8; k++) fx.drawImage(ic, dx + Math.cos(k * 0.785) * 5, dy + Math.sin(k * 0.785) * 5, dw, dh);
    const pool = soften(fat, 4);
    for (let i = 0; i < 5; i++) sx.drawImage(pool, rnd(-9, 9), rnd(-9, 9), W, H);
    for (let i = 0; i < 64; i++) { const q = at(); blot(q[0] + rnd(-22, 22), q[1] + rnd(-22, 22), rnd(22, 78), rnd(0.4, 0.9)); }
    sx.fillStyle = 'rgb(16,14,22)';
    for (let i = 0; i < 64; i++) { const q = at(); sx.globalAlpha = rnd(0.4, 0.9); sx.beginPath(); sx.arc(q[0] + rnd(-90, 90), q[1] + rnd(-90, 90), rnd(1.2, 5.5), 0, 6.2832); sx.fill(); }
    /* where the towel already passed once, the piece shows through a little */
    sx.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 3; i++) {
      const q = at(), a = rnd(-0.5, 0.5), len = rnd(150, 300);
      sx.globalAlpha = rnd(0.5, 0.75);
      for (let t = -len; t <= len; t += 20) sx.drawImage(brush, q[0] + Math.cos(a) * t - 46, q[1] + Math.sin(a) * t + Math.sin(t / 60) * 12 - 46, 92, 92);
    }
    /* and it is never fully opaque, so the piece can be guessed under the ink */
    sx.globalCompositeOperation = 'destination-in'; sx.globalAlpha = 1; sx.fillStyle = 'rgba(0,0,0,.9)'; sx.fillRect(0, 0, W, H);
    sx.globalCompositeOperation = 'source-over';
    /* progress counts only where the tattoo is */
    smx.clearRect(0, 0, SW, SH); smx.drawImage(ic, dx / W * SW, dy / H * SH, dw / W * SW, dh / H * SH);
    const a = smx.getImageData(0, 0, SW, SH).data;
    for (let i = 0; i < wts.length; i++) wts[i] = a[4 * i + 3] > 12 ? 1 : 0;
    total = measure() || 1;
  }
  function measure() {
    smx.clearRect(0, 0, SW, SH); smx.drawImage(smear, 0, 0, SW, SH);
    const a = smx.getImageData(0, 0, SW, SH).data;
    let s = 0;
    for (let i = 0; i < wts.length; i++) s += a[4 * i + 3] * wts[i];
    return s;
  }

  async function select(i) {
    if (loading) return;
    loading = true;
    try {
      const it = LIST[i], [P, ph] = await Promise.all([getPiece(it.name), photoOf(it.name)]);
      const v = viewOf(P.m, W, H);
      bx.drawImage(ph, v[0], v[1], v[2], v[3], 0, 0, W, H);
      makeSmear(P, v);
      idx = i; done = false; fade = 1; left = 1; script = null; towel.dirt = 0; prev.on = false;
      root.classList.remove('is-done');
      cap.textContent = it.he + ' · ' + it.style;
      pct.textContent = '0%'; say.textContent = ''; hint.hidden = false;
      auto.disabled = false; next.disabled = true;
      dirty = true;
    } catch (e) {
      say.textContent = 'העבודה לא נטענה. נסו לרענן.';
    }
    loading = false;
  }
  function finish() {
    if (done) return;
    done = true; script = null;
    root.classList.add('is-done');
    pct.textContent = '100%'; say.textContent = 'נקי. ככה הלקוח רואה את הקעקוע בפעם הראשונה.';
    auto.disabled = true; next.disabled = false; hint.hidden = true;
    if (RM) fade = 0;
    dirty = true;
  }

  function wipe(x0, y0, x1, y1) {
    const d = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.ceil(d / 18));
    sx.globalCompositeOperation = 'destination-out'; sx.globalAlpha = 1;
    for (let i = 1; i <= n; i++) { const t = i / n; sx.drawImage(brush, lerp(x0, x1, t) - R, lerp(y0, y1, t) - R, 2 * R, 2 * R); }
    sx.globalCompositeOperation = 'source-over';
    towel.dirt = Math.min(1, towel.dirt + d * left / 5200);
    dirty = stale = true;
  }
  function drawTowel() {
    ctx.save();
    ctx.translate(towel.x, towel.y); ctx.rotate(-0.16);
    ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 7;
    ctx.fillStyle = '#fbfbf7'; rr(ctx, -74, -54, 148, 108, 13); ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.fillStyle = 'rgba(12,59,46,.1)';
    for (let a = -58; a <= 58; a += 14.5) for (let b = -38; b <= 38; b += 12.7) ctx.fillRect(a - 1.5, b - 1.5, 3, 3);
    if (towel.dirt > 0.02) {
      const g = ctx.createRadialGradient(6, 8, 0, 6, 8, 50);
      g.addColorStop(0, `rgba(16,14,22,${0.62 * towel.dirt})`); g.addColorStop(1, 'rgba(16,14,22,0)');
      ctx.fillStyle = g; ctx.fillRect(-70, -50, 140, 100);
    }
    ctx.restore();
  }
  function draw() {
    ctx.drawImage(base, 0, 0);
    if (fade > 0) { ctx.globalAlpha = fade; ctx.drawImage(smear, 0, 0); ctx.globalAlpha = 1; }
    if (towel.on && !done) drawTowel();
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(50, t - last) / 1000; last = t;
    if (loading) return;
    if (script) {
      /* the towel does it alone: a zigzag from the top of the piece to its bottom */
      script.t = Math.min(1, script.t + dt / 1.7);
      const rows = 5, f = script.t * rows, row = Math.min(rows - 1, Math.floor(f)), u = f - row;
      const x = lerp(90, W - 90, row % 2 ? 1 - u : u), y = lerp(110, H - 110, (row + u * 0.5 + 0.25) / rows);
      if (script.px !== undefined) wipe(script.px, script.py, x, y);
      script.px = x; script.py = y; towel.on = true; towel.x = x; towel.y = y;
      if (script.t >= 1) { towel.on = false; finish(); }
    }
    if (done && fade > 0) { fade = Math.max(0, fade - dt / 0.7); dirty = true; }
    if (!done && stale && t - checkT > 130) {
      checkT = t; stale = false; left = clamp(measure() / total, 0, 1);
      pct.textContent = Math.round((1 - left) * 100) + '%';
      if (left < 0.2) finish();
    }
    if (dirty) { dirty = false; draw(); }
  }

  stage.addEventListener('pointerdown', (e) => {
    if (done || loading || script) return;
    const q = localXY(cv, e);
    towel.on = true; towel.x = q[0]; towel.y = q[1];
    prev.on = true; prev.x = q[0]; prev.y = q[1];
    hint.hidden = true;
    wipe(q[0], q[1], q[0], q[1]);
  });
  stage.addEventListener('pointermove', (e) => {
    if (done || loading || script) return;
    const q = localXY(cv, e);
    towel.on = true; towel.x = q[0]; towel.y = q[1]; dirty = true;
    /* a mouse wipes as it passes over; a finger wipes while it is down */
    if (e.pointerType !== 'mouse' && !prev.on) return;
    if (prev.on) { wipe(prev.x, prev.y, q[0], q[1]); hint.hidden = true; }
    prev.on = true; prev.x = q[0]; prev.y = q[1];
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) {
    stage.addEventListener(ev, (e) => { if (e.pointerType !== 'mouse' || ev === 'pointerleave') { prev.on = false; towel.on = false; dirty = true; } });
  }
  auto.addEventListener('click', () => {
    if (done || loading) return;
    hint.hidden = true;
    if (RM) { sx.clearRect(0, 0, W, H); finish(); return; }
    script = { t: 0 };
  });
  next.addEventListener('click', () => select((idx + 1) % LIST.length));

  onScreen(root, () => {
    if (!booted) { booted = true; select(0); }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }, () => { cancelAnimationFrame(raf); raf = 0; prev.on = false; towel.on = false; });
})();
