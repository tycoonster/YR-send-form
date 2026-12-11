/* ---------- 10 your turn: pull one of Noy's lines on practice skin ---------- */
(function () {
  const root = $('#c10 .site'), cv = $('#c10cv'), ctx = cv.getContext('2d'), grip = $('#c10grip'), cap = $('#c10cap');
  const say = $('#c10say'), res = $('#c10res'), scoreEl = $('#c10score'), verdict = $('#c10verdict'), why = $('#c10why'), again = $('#c10again'), noy = $('#c10noy');
  const W = cv.width, H = cv.height, K = 4, MK = 1.12, INKC = 'rgb(24,22,28)';
  const GX = Math.sin(0.6) * 168 * MK, GY = -Math.cos(0.6) * 168 * MK;   /* from the needle tip to the middle of the grip */
  const START = 'תפסו את המכונה ומשכו אותה לאורך הקו הסגול.';

  /* the line: the long hair line of the "mom" piece, four times its size on the photo */
  const hp = A.hair, hx = hp.map((p) => p[0]);
  const OX = W / 2 - 50 - (Math.min(...hx) + Math.max(...hx)) / 2 * K, OY = 200 - hp[0][1] * K;
  const path = [];
  hp.forEach((p, i) => {
    const q = [p[0] * K + OX, p[1] * K + OY];
    if (i) { const a = path[path.length - 1]; path.push([(a[0] + q[0]) / 2, (a[1] + q[1]) / 2]); }
    path.push(q);
  });
  const END = path[path.length - 1];
  const CLOSE = [-OX / K, -OY / K, W / K, H / K];     /* the photo crop in which the real line lands exactly on the stencil */

  const pad = mk(W, H), inkL = mk(W, H), ix = inkL.getContext('2d');
  (function () {
    const x = pad.getContext('2d');
    x.fillStyle = '#e7bfa2'; x.fillRect(0, 0, W, H);
    const g = x.createRadialGradient(W * 0.72, H * 0.16, 30, W * 0.5, H * 0.5, H * 0.85);
    g.addColorStop(0, 'rgba(255,243,230,.55)'); g.addColorStop(1, 'rgba(146,92,66,.24)');
    x.fillStyle = g; x.fillRect(0, 0, W, H);
    let s = 3;
    const r = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    for (let i = 0; i < 5600; i++) { x.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.075)' : 'rgba(96,56,40,.07)'; x.fillRect(r() * W, r() * H, 1 + r() * 2.2, 1 + r() * 2.2); }
  })();

  const tip = { x: path[0][0], y: path[0][1] }, covered = new Uint8Array(path.length);
  let mode = 'idle', held = false, grab = null, lastT = 0, lastMove = 0, speed = 0, dash = 0, dwell = 0, blotted = false;
  let devSum = 0, devLen = 0, fastLen = 0, totalLen = 0, blots = 0, tol = 24;
  let rv = null, raf = 0, last = 0, tm = 0, dirty = true, booted = false;

  function placeGrip() {
    const k = cv.getBoundingClientRect().width / W;
    grip.style.transform = `translate(${(tip.x + GX) * k - 42}px, ${(tip.y + GY) * k - 42}px)`;
    tol = 13 / (k || 1);
  }
  function reset() {
    mode = 'idle'; held = false; grab = null; rv = null;
    ix.clearRect(0, 0, W, H); covered.fill(0);
    devSum = devLen = fastLen = totalLen = blots = dwell = speed = dash = 0; blotted = false;
    tip.x = path[0][0]; tip.y = path[0][1];
    root.classList.remove('is-held', 'is-noy');
    res.hidden = true; cap.hidden = true; grip.hidden = false; again.disabled = true;
    say.textContent = START;
    placeGrip(); dirty = true;
  }
  const coverage = () => { let c = 0; for (let i = 0; i < covered.length; i++) c += covered[i]; return c / covered.length; };

  /* Lay ink from one needle position to the next. Speed decides the line: slow is heavy, fast is thin and skips. */
  function lay(x0, y0, x1, y1, ms) {
    const d = Math.hypot(x1 - x0, y1 - y0);
    if (d < 0.01) return;
    speed = speed * 0.6 + d / Math.max(4, ms) * 0.4;
    const fast = speed > 1.15;
    ix.strokeStyle = INKC; ix.lineCap = 'round';
    ix.lineWidth = speed < 0.12 ? lerp(8, 4.4, speed / 0.12) : lerp(4.4, 2.2, clamp((speed - 0.6) / 0.5, 0, 1));
    if (fast) { ix.setLineDash([9, 14]); ix.lineDashOffset = -dash; dash += d; fastLen += d; } else ix.setLineDash([]);
    ix.beginPath(); ix.moveTo(x0, y0); ix.lineTo(x1, y1); ix.stroke();
    ix.setLineDash([]);
    totalLen += d;
    const n = Math.max(1, Math.ceil(d / 3));
    for (let i = 1; i <= n; i++) {
      const x = lerp(x0, x1, i / n), y = lerp(y0, y1, i / n);
      let bi = 0, bd = 1e9;
      for (let j = 0; j < path.length; j++) { const dd = (path[j][0] - x) * (path[j][0] - x) + (path[j][1] - y) * (path[j][1] - y); if (dd < bd) { bd = dd; bi = j; } }
      bd = Math.sqrt(bd);
      devSum += Math.min(bd, tol * 3) * d / n; devLen += d / n;
      if (bd < tol * 0.8) { covered[bi] = 1; if (bi) covered[bi - 1] = 1; if (bi + 1 < path.length) covered[bi + 1] = 1; }
    }
    dirty = true;
  }
  function moveTo(nx, ny, ms) {
    nx = clamp(nx, 6, W - 6); ny = clamp(ny, 6, H - 6);
    lay(tip.x, tip.y, nx, ny, ms);
    tip.x = nx; tip.y = ny; lastMove = performance.now();
    placeGrip();
    if (Math.hypot(nx - END[0], ny - END[1]) < 24 && coverage() > 0.5) finish();
  }
  function finish() {
    if (mode !== 'draw') return;
    mode = 'result'; held = false; grab = null;
    root.classList.remove('is-held');
    const c = coverage(), mean = devLen ? devSum / devLen : tol * 3, fastF = totalLen ? fastLen / totalLen : 0;
    const sc = Math.round(clamp(100 * clamp(1 - mean / (tol * 1.9), 0, 1) * Math.min(1, c / 0.95) - Math.min(18, blots * 6) - fastF * 28, 0, 99));
    scoreEl.textContent = sc;
    verdict.textContent = sc >= 90 ? 'כמעט נוי. 100 יש רק לה.' : sc >= 75 ? 'קרוב. על עור אמיתי אין מחק.' : sc >= 50 ? 'ככה נראה קו ראשון של כל מתלמד.' : 'טוב שזה עור תרגול.';
    why.textContent = fastF > 0.25 ? 'מהר מדי: המחט דילגה והקו נקטע.' : blots >= 2 ? 'עצרתם באמצע, ונשארו כתמים.' : mean > tol * 0.7 ? 'הקו ברח מהסטנסיל.' : c < 0.9 ? 'חלק מהקו נשאר סגול.' : 'קצב טוב ויד יציבה.';
    res.hidden = false; grip.hidden = true; again.disabled = false; say.textContent = 'עכשיו תראו איך נוי מושכת את אותו קו.';
    dirty = true;
  }

  /* --- Noy's line: the same crop of the real photo, her needle on the same line, then the whole piece --- */
  let real = null;
  async function loadReal() {
    if (real) return real;
    const [P, clean] = await Promise.all([getPiece('mom'), loadImg(A.img.mom)]);
    const m = P.m, pm = hp.map((p) => [(p[0] - m.x) * m.up, (p[1] - m.y) * m.up]);
    const full = inkCanvas(P, m.ink), rest = mk(P.w, P.h), hair = mk(P.w, P.h), sten = mk(P.w, P.h);
    const rx = rest.getContext('2d'); rx.drawImage(full, 0, 0);
    const rd = rx.getImageData(0, 0, P.w, P.h), hd = hair.getContext('2d').createImageData(P.w, P.h), sd = sten.getContext('2d').createImageData(P.w, P.h);
    let xa = P.w, xb = 0;
    for (const q of pm) { xa = Math.min(xa, q[0]); xb = Math.max(xb, q[0]); }
    const y0 = Math.max(0, Math.floor(pm[0][1]) - 5), y1 = Math.min(P.h - 1, Math.ceil(pm[pm.length - 1][1]) + 5);
    for (let y = y0; y <= y1; y++) {
      for (let x = Math.max(0, Math.floor(xa) - 6); x <= Math.min(P.w - 1, Math.ceil(xb) + 6); x++) {
        const i = y * P.w + x, a = P.alpha[i];
        if (a <= 5) continue;
        let near = false;
        for (let j = 1; j < pm.length && !near; j++) {
          const ax = pm[j - 1][0], ay = pm[j - 1][1], bx = pm[j][0] - ax, by = pm[j][1] - ay;
          const t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by), 0, 1);
          near = Math.hypot(x - ax - bx * t, y - ay - by * t) < 4.6;
        }
        if (!near) continue;
        const q = 4 * i;
        hd.data[q] = m.ink[0]; hd.data[q + 1] = m.ink[1]; hd.data[q + 2] = m.ink[2]; hd.data[q + 3] = a;
        sd.data[q] = STENCIL[0]; sd.data[q + 1] = STENCIL[1]; sd.data[q + 2] = STENCIL[2]; sd.data[q + 3] = Math.min(255, a * 0.75);
        rd.data[q + 3] = 0;
      }
    }
    rx.putImageData(rd, 0, 0); hair.getContext('2d').putImageData(hd, 0, 0); sten.getContext('2d').putImageData(sd, 0, 0);
    return (real = { P, clean, rest, hair, sten, y0: pm[0][1], y1: pm[pm.length - 1][1], wide: viewOf(m, W, H) });
  }
  async function showNoy() {
    if (mode === 'noy') return;
    noy.disabled = true;
    try {
      await loadReal();
      mode = 'noy'; held = false; grab = null; rv = { t: RM ? 9 : 0 };
      root.classList.remove('is-held'); root.classList.add('is-noy');
      grip.hidden = true; again.disabled = false; cap.hidden = false;
      say.textContent = 'קו אחד, בלי לעצור ובלי לתקן. זה השיער בקעקוע "אם ותינוק".';
      dirty = true;
    } catch (e) {
      say.textContent = 'הצילום לא נטען. נסו לרענן.';
    }
    noy.disabled = false;
  }

  function practice() {
    ctx.globalAlpha = 1; ctx.drawImage(pad, 0, 0);
    ctx.strokeStyle = `rgba(${STENCIL},.62)`; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(path[0][0], path[0][1]);
    for (let i = 1; i < path.length; i++) ctx.lineTo(path[i][0], path[i][1]);
    ctx.stroke();
    ctx.setLineDash([5, 7]); ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(END[0], END[1], 17, 0, 6.2832); ctx.stroke();
    ctx.setLineDash([]);
    ctx.drawImage(inkL, 0, 0);
  }
  function draw() {
    practice();
    if (mode === 'idle' || mode === 'draw') { drawMachine(ctx, tip.x, tip.y, held ? tm * 60 : 0, MK); return; }
    if (mode !== 'noy') return;
    const R = real, m = R.P.m, t = rv.t;
    const a = clamp(t / 0.6, 0, 1), p = clamp((t - 0.9) / 2.1, 0, 1), z = clamp((t - 3.3) / 1.3, 0, 1), e = z * z * (3 - 2 * z);
    const v = CLOSE.map((c, i) => lerp(c, R.wide[i], e)), s = W / v[2];
    const dx = (m.x - v[0]) * s, dy = (m.y - v[1]) * s, dw = m.w * s, dh = m.h * s;
    ctx.globalAlpha = a;
    ctx.drawImage(R.clean, v[0], v[1], v[2], v[3], 0, 0, W, H);
    ctx.drawImage(R.rest, dx, dy, dw, dh);
    /* her line: ink down to the needle, stencil below it */
    const yh = lerp(R.y0 - 4, R.y1 + 4, p), k = dh / R.P.h;
    ctx.drawImage(R.hair, 0, 0, R.P.w, yh, dx, dy, dw, yh * k);
    if (p < 1) ctx.drawImage(R.sten, 0, yh, R.P.w, R.P.h - yh, dx, dy + yh * k, dw, (R.P.h - yh) * k);
    ctx.globalAlpha = 1;
    if (a >= 1 && p < 1) {
      const f = p * (hp.length - 1), i = Math.min(hp.length - 2, Math.floor(f)), u = f - i;
      drawMachine(ctx, (lerp(hp[i][0], hp[i + 1][0], u) - v[0]) * s, (lerp(hp[i][1], hp[i + 1][1], u) - v[1]) * s, p > 0 ? tm * 60 : 0, MK);
    }
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(50, t - last) / 1000; last = t; tm += dt;
    if (mode === 'draw' && held) {
      /* a needle that stands still keeps pushing ink in */
      if (totalLen > 0 && t - lastMove > 240) {
        dwell += dt;
        ix.fillStyle = 'rgba(24,22,28,.5)'; ix.beginPath(); ix.arc(tip.x, tip.y, Math.min(15, 3.4 + dwell * 8), 0, 6.2832); ix.fill();
        if (!blotted && dwell > 0.4) { blotted = true; blots++; }
      } else { dwell = 0; blotted = false; }
      dirty = true;
    }
    if (mode === 'noy' && rv.t < 4.7) { rv.t += dt; dirty = true; }
    if (dirty) { dirty = false; draw(); }
  }

  grip.addEventListener('pointerdown', (e) => {
    if (mode !== 'idle' && mode !== 'draw') return;
    e.preventDefault();
    try { grip.setPointerCapture(e.pointerId); } catch (err) { /* fine */ }
    const q = localXY(cv, e);
    grab = { id: e.pointerId, dx: tip.x - q[0], dy: tip.y - q[1] };
    held = true; mode = 'draw'; lastT = e.timeStamp; lastMove = performance.now();
    root.classList.add('is-held'); say.textContent = ''; again.disabled = false;
  });
  grip.addEventListener('pointermove', (e) => {
    if (!grab || grab.id !== e.pointerId || mode !== 'draw') return;
    const q = localXY(cv, e);
    moveTo(q[0] + grab.dx, q[1] + grab.dy, e.timeStamp - lastT); lastT = e.timeStamp;
  });
  function drop(e) {
    if (!grab || grab.id !== e.pointerId) return;
    grab = null; held = false; root.classList.remove('is-held'); dirty = true;
    if (mode !== 'draw') return;
    if (coverage() >= 0.86) finish(); else if (totalLen > 0) say.textContent = 'הקו עוד לא גמור. תפסו שוב את המכונה והמשיכו מאיפה שעצרתם.';
  }
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) grip.addEventListener(ev, drop);
  grip.addEventListener('keydown', (e) => {
    const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!d || (mode !== 'idle' && mode !== 'draw')) return;
    e.preventDefault();
    mode = 'draw'; say.textContent = ''; again.disabled = false;
    const st = e.shiftKey ? 14 : 6;
    speed = 0.3; moveTo(tip.x + d[0] * st, tip.y + d[1] * st, st / 0.3);
  });
  again.addEventListener('click', reset);
  noy.addEventListener('click', showNoy);
  addEventListener('resize', () => { placeGrip(); });

  onScreen(root, () => {
    if (!booted) { booted = true; reset(); }
    placeGrip(); dirty = true;
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }, () => { cancelAnimationFrame(raf); raf = 0; });
})();
