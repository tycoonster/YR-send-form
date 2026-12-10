/* ---------- 01 the pedal: hold to tattoo a real piece ---------- */
(function () {
  const root = $('#c1 .site'), stage = $('#c1stage'), cv = $('#c1cv'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const names = ['mom', 'vase', 'rose', 'botanical'];
  const titles = { mom: 'אם ותינוק', vase: 'כד פרחים', rose: 'ורד', botanical: 'ענף פורח' };
  const hudN = $('#c1needle'), hudP = $('#c1punct'), hudD = $('#c1done');
  const pedal = $('#c1pedal'), pedalTxt = $('span', pedal), snd = $('#c1snd'), box = $('#c1pieces');
  const heat = mk(160, 160), hx = heat.getContext('2d');
  let P = null, L = null, photo = null, view = null;
  let p = 0, punct = 0, idx = 0, last = 0, raf = 0, hudT = 0, nextT = 0;
  let running = false, touched = false, done = false, visible = false, booted = false, loading = false, still = 0;

  $('#c1noy').src = A.noy;
  names.forEach((n, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', titles[n]);
    const c = mk(120, 120); b.appendChild(c);
    b.addEventListener('click', () => { touched = true; select(i); });
    box.appendChild(b);
  });

  async function select(i) {
    if (loading) return;
    loading = true;
    clearTimeout(nextT);
    try {
      const name = names[i];
      const [pc, im] = await Promise.all([getPiece(name), loadImg(A.img[name])]);
      idx = i; P = pc; photo = im; done = false; p = 0; punct = 0;
      root.classList.remove('is-done');
      L = makeLayer(P, P.m.ink, STENCIL); L.reset(true);
      hx.clearRect(0, 0, 160, 160);
      const m = P.m;
      const vh = Math.min(640, Math.max(m.h * 1.7, m.w * 1.7 * H / W)), vw = vh * W / H;
      view = { x: clamp(m.x + m.w / 2 - vw / 2, 0, 640 - vw), y: clamp(m.y + m.h / 2 - vh / 2, 0, 640 - vh), w: vw, h: vh };
      $$('button', box).forEach((b, j) => b.setAttribute('aria-pressed', j === i ? 'true' : 'false'));
      pedalTxt.textContent = 'החזיקו כדי לקעקע';
      if (RM && !touched) { L.to(1); p = 1; finish(); }
      still = 0;
      draw(0);
    } catch (e) {
      pedalTxt.textContent = 'התמונה לא נטענה. נסו לרענן';
    }
    loading = false;
  }

  function finish() {
    done = true; running = false; buzz(false);
    root.classList.remove('is-run', 'is-hold'); root.classList.add('is-done');
    pedalTxt.textContent = 'עוד פעם';
    if (!touched && !RM) {
      clearTimeout(nextT);
      nextT = setTimeout(() => { if (!touched && visible) select((idx + 1) % names.length); }, 4200);
    }
  }

  function needle(x, y, t) {
    const on = t > 0;
    ctx.save();
    ctx.translate(x, y); ctx.rotate(0.6);
    ctx.translate(0, on ? Math.sin(t * 0.9) * 1.3 : -16);
    ctx.globalAlpha = on ? 1 : 0.8;
    ctx.strokeStyle = '#1b1a1f'; ctx.lineCap = 'round'; ctx.lineWidth = 1.7;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -22); ctx.stroke();
    ctx.fillStyle = 'rgba(24,22,28,.5)';
    ctx.beginPath(); ctx.moveTo(-3.5, -15); ctx.lineTo(3.5, -15); ctx.lineTo(10, -74); ctx.lineTo(-10, -74); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#16141a';
    rr(ctx, -20, -250, 40, 178, 13); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.09)'; ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(-20, -88 - i * 17); ctx.lineTo(20, -100 - i * 17); ctx.stroke(); }
    ctx.restore();
  }

  function draw(t) {
    if (!P) return;
    const v = view, s = W / v.w, m = P.m;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(photo, v.x, v.y, v.w, v.h, 0, 0, W, H);
    const [nx, ny] = needleAt(P, p);
    if (t && p < 1) {
      hx.globalCompositeOperation = 'destination-out';
      hx.fillStyle = 'rgba(0,0,0,.014)'; hx.fillRect(0, 0, 160, 160);
      hx.globalCompositeOperation = 'source-over';
      const g = hx.createRadialGradient(nx / 4, ny / 4, 0, nx / 4, ny / 4, 3.4);
      g.addColorStop(0, 'rgba(190,64,56,.11)'); g.addColorStop(1, 'rgba(190,64,56,0)');
      hx.fillStyle = g; hx.fillRect(nx / 4 - 4, ny / 4 - 4, 8, 8);
    }
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(heat, v.x / 4, v.y / 4, v.w / 4, v.h / 4, 0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(L.c, (m.x - v.x) * s, (m.y - v.y) * s, m.w * s, m.h * s);
    if (p < 1) needle((nx - v.x) * s, (ny - v.y) * s, t);
  }

  function hud(force) {
    const now = performance.now();
    if (!force && now - hudT < 90) return;
    hudT = now;
    hudN.textContent = (P.m.mode === 'shade' && p > P.m.split) ? '7M' : '3RL';
    const n = String(Math.min(999999, Math.floor(punct))).padStart(6, '0');
    hudP.textContent = n.slice(0, 3) + ',' + n.slice(3);
    hudD.textContent = Math.floor(p * 100) + '%';
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(60, t - last) / 1000; last = t;
    if (!P || loading) return;
    const active = !done && (running || (!touched && !RM));
    root.classList.toggle('is-run', active);
    if (active) {
      const dur = P.m.mode === 'shade' ? 20 : 14;
      p = Math.min(1, p + dt / dur * (running ? 1.6 : 1));
      punct += dt * 110;
      L.to(p);
      if (p >= 1) finish();
    }
    if (active) still = 0; else if (++still > 3) return;
    draw(active ? t : 0);
    hud(!active);
  }

  /* machine hum, only after the visitor turns it on and holds */
  let ac = null, gain = null;
  function buzz(on) {
    try {
      if (!snd.checked || !on) { if (gain) gain.gain.setTargetAtTime(0, ac.currentTime, 0.02); return; }
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        const o1 = ac.createOscillator(), o2 = ac.createOscillator(), f = ac.createBiquadFilter();
        gain = ac.createGain(); gain.gain.value = 0;
        o1.type = 'sawtooth'; o1.frequency.value = 108; o2.type = 'square'; o2.frequency.value = 217;
        f.type = 'lowpass'; f.frequency.value = 1100;
        o1.connect(f); o2.connect(f); f.connect(gain); gain.connect(ac.destination);
        o1.start(); o2.start();
      }
      ac.resume();
      gain.gain.setTargetAtTime(0.045, ac.currentTime, 0.015);
    } catch (e) { /* no audio here: the demo works without it */ }
  }
  snd.addEventListener('change', () => { if (!snd.checked) buzz(false); });

  function press(e) {
    if (e.type === 'keydown') { if (e.repeat || (e.key !== ' ' && e.key !== 'Enter')) return; e.preventDefault(); }
    if (!P || loading) return;
    touched = true; clearTimeout(nextT);
    if (done) { done = false; p = 0; punct = 0; L.reset(true); hx.clearRect(0, 0, 160, 160); root.classList.remove('is-done'); pedalTxt.textContent = 'החזיקו כדי לקעקע'; }
    running = true; buzz(true); root.classList.add('is-hold');
  }
  function release() { root.classList.remove('is-hold'); if (running) { running = false; buzz(false); if (!done) pedalTxt.textContent = p > 0.02 ? 'להמשיך? החזיקו שוב' : 'החזיקו כדי לקעקע'; } }
  for (const el of [pedal, stage]) {
    el.addEventListener('pointerdown', press);
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('pointerleave', release);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  pedal.addEventListener('keydown', press);
  pedal.addEventListener('keyup', release);
  pedal.addEventListener('blur', release);

  onScreen(root, () => {
    visible = true;
    if (!booted) { booted = true; names.forEach((n, i) => thumbInto($$('canvas', box)[i], n, 8)); select(0); }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }, () => { visible = false; cancelAnimationFrame(raf); raf = 0; release(); });
})();
