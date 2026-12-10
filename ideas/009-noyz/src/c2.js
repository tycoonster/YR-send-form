/* ---------- 02 stencil: try a tattoo on, ink it, age it ---------- */
(function () {
  const root = $('#c2 .site'), stage = $('#c2stage'), cv = $('#c2cv'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const F = mk(W, H), fx = F.getContext('2d');
  const V = { x: 148, y: 100, s: 432 }, K = W / V.s, LIMB = LIMBS.vase;
  const works = ['vase', 'mom', 'rose', 'profile', 'lotus', 'botanical'];
  const titles = { vase: 'כד פרחים', mom: 'אם ותינוק', rose: 'ורד', profile: 'פרופיל בקו אחד', lotus: 'לוטוס', botanical: 'ענף פורח' };
  const fonts = ['"Gveret Levin"', '"Playpen Sans Hebrew"', '"Amatic SC"'];
  const AGES = [
    { blur: 0, a: 1, c: '#17151b' }, { blur: 0, a: 0.96, c: '#19181e' }, { blur: 0.55, a: 0.9, c: '#1d2027' },
    { blur: 1.05, a: 0.8, c: '#232b33' }, { blur: 1.6, a: 0.7, c: '#2a363f' },
  ];
  const el = {
    works: $('#c2works'), ptext: $('#c2ptext'), pphoto: $('#c2pphoto'), txt: $('#c2txt'), file: $('#c2file'), pnote: $('#c2pnote'),
    size: $('#c2size'), rot: $('#c2rot'), ink: $('#c2ink'), send: $('#c2send'), own: $('#c2own'), ownl: $('#c2ownl'),
    age: $('#c2age'), years: $('#c2years'), sun: $('#c2sun'), msg: $('#c2msg'), cm: $('#c2cm'),
  };
  const st = { src: 'work', work: 'vase', font: 0, cx: 334, cy: 322, size: 130, rot: 0, inked: false, wipe: 0, age: 0, sun: false, own: null, label: '' };
  let bg = null, sticker = null, aspect = 1, tints = null, booted = false, anim = 0, userPhoto = null;

  works.forEach((n) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-pressed', n === st.work ? 'true' : 'false'); b.setAttribute('aria-label', titles[n]); b.dataset.v = n;
    b.appendChild(mk(96, 96));
    b.addEventListener('click', () => { st.work = n; $$('button', el.works).forEach((o) => o.setAttribute('aria-pressed', o === b ? 'true' : 'false')); useWork(); });
    el.works.appendChild(b);
  });

  function setSticker(c, label, size) {
    sticker = c; aspect = c.height / c.width; st.label = label;
    if (size) { st.size = clamp(size, 50, 260); el.size.value = st.size; }
    tints = { stencil: tint(c, '#4a2ec4'), red: tint(c, '#c2402f'), ink: AGES.map((a) => tint(c, a.c)) };
    unink();
  }
  async function useWork() {
    const P = await getPiece(st.work);
    setSticker(inkCanvas(P, [0, 0, 0]), `את "${titles[st.work]}"`, Math.min(P.m.w, 200));
  }
  async function useText() {
    const t = (el.txt.value || '').trim() || 'אמא';
    const f = `400 150px ${fonts[st.font]}`;
    try { await document.fonts.load(f, t); } catch (e) { /* falls back to the page font */ }
    const c = mk(10, 10), x = c.getContext('2d');
    x.font = f;
    const w = Math.ceil(x.measureText(t).width) + 60;
    c.width = Math.max(120, w); c.height = 250;
    const y = c.getContext('2d');
    y.font = f; y.direction = 'rtl'; y.textAlign = 'center'; y.textBaseline = 'middle'; y.fillStyle = '#000';
    y.fillText(t, c.width / 2, 128);
    setSticker(c, `את הכיתוב "${t}"`, clamp(c.width * 0.42, 70, 200));
  }
  function boxBlur(src, w, h, r) {
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h), n = 2 * r + 1;
    for (let y = 0; y < h; y++) {
      const row = y * w; let s = 0;
      for (let x = -r; x <= r; x++) s += src[row + clamp(x, 0, w - 1)];
      for (let x = 0; x < w; x++) { tmp[row + x] = s / n; s += src[row + clamp(x + r + 1, 0, w - 1)] - src[row + clamp(x - r, 0, w - 1)]; }
    }
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let y = -r; y <= r; y++) s += tmp[clamp(y, 0, h - 1) * w + x];
      for (let y = 0; y < h; y++) { out[y * w + x] = s / n; s += tmp[clamp(y + r + 1, 0, h - 1) * w + x] - tmp[clamp(y - r, 0, h - 1) * w + x]; }
    }
    return out;
  }
  /* photo -> line drawing: keep what is darker than its surroundings */
  function lineArt(img) {
    const r = Math.min(1, 300 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(8, Math.round(img.naturalWidth * r)), h = Math.max(8, Math.round(img.naturalHeight * r));
    const c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, w, h);
    const im = x.getImageData(0, 0, w, h), d = im.data, g = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) g[i] = 0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2];
    const fine = boxBlur(g, w, h, 1), wide = boxBlur(boxBlur(g, w, h, 4), w, h, 4);
    let any = 0;
    for (let i = 0; i < w * h; i++) {
      const v = clamp((wide[i] - fine[i] - 3) / 10, 0, 1);
      d[4 * i] = d[4 * i + 1] = d[4 * i + 2] = 0; d[4 * i + 3] = v * 255; any += v;
    }
    if (any < w * h * 0.004) return null;
    x.putImageData(im, 0, 0);
    const o = mk(w * 2, h * 2), ox = o.getContext('2d');
    ox.imageSmoothingQuality = 'high'; ox.drawImage(c, 0, 0, w * 2, h * 2);
    return o;
  }

  function unink() {
    cancelAnimationFrame(anim);
    st.inked = false; st.wipe = 0; st.age = 0; el.years.value = 0;
    el.age.hidden = true; el.msg.hidden = true; el.ink.textContent = 'לקעקע';
    render();
  }
  function doInk() {
    if (st.inked) { unink(); return; }
    st.inked = true; el.ink.textContent = 'חזרה לסטנסיל'; el.age.hidden = false;
    if (RM) { st.wipe = 1; render(); return; }
    const t0 = performance.now();
    const step = (t) => { st.wipe = clamp((t - t0) / 1500, 0, 1); render(); if (st.wipe < 1) anim = requestAnimationFrame(step); };
    anim = requestAnimationFrame(step);
  }

  function put(img, alpha, blur, wC, hC) {
    if (blur > 0.25) {
      fx.globalAlpha = alpha / 5;
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; fx.drawImage(img, -wC / 2 + Math.cos(a) * blur, -hC / 2 + Math.sin(a) * blur, wC, hC); }
      fx.globalAlpha = alpha * 0.5;
    } else fx.globalAlpha = alpha;
    fx.drawImage(img, -wC / 2, -hC / 2, wC, hC);
    fx.globalAlpha = 1;
  }
  function render() {
    if (!bg) return;
    ctx.globalCompositeOperation = 'source-over';
    if (st.own) { ctx.fillStyle = '#d7c9c0'; ctx.fillRect(0, 0, W, H); cover(ctx, st.own, W, H); } else ctx.drawImage(bg, V.x, V.y, V.s, V.s, 0, 0, W, H);
    if (!sticker) return;
    const cxC = (st.cx - V.x) * K, cyC = (st.cy - V.y) * K, wC = st.size * K, hC = wC * aspect;
    fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, W, H);
    fx.translate(cxC, cyC); fx.rotate(st.rot * Math.PI / 180);
    const age = AGES[st.age], sun = st.sun && st.age >= 2;
    if (st.wipe < 1) {
      fx.save(); fx.beginPath(); fx.rect(-wC / 2 - 4, -hC / 2 - 4, (1 - st.wipe) * wC + 4, hC + 8); fx.clip();
      put(tints.stencil, 0.82, 0, wC, hC); fx.restore();
    }
    if (st.wipe > 0) {
      fx.save(); fx.beginPath(); fx.rect(wC / 2 - st.wipe * wC, -hC / 2 - 12, st.wipe * wC + 12, hC + 24); fx.clip();
      if (st.age === 0) put(tints.red, 0.34, 5 * K / 1.67, wC, hC);
      put(tints.ink[st.age], age.a * (sun ? 0.8 : 1), age.blur * K * (sun ? 1.35 : 1), wC, hC);
      fx.restore();
    }
    fx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply';
    if (st.own) ctx.drawImage(F, 0, 0);
    else wrapDraw(ctx, F, (edgeAt(LIMB.L, st.cy) - V.x) * K, (edgeAt(LIMB.R, st.cy) - V.x) * K, cxC);
    ctx.globalCompositeOperation = 'source-over';
    el.cm.textContent = st.own ? '' : `≈ ${cm()} ס"מ`;
    el.cm.hidden = !!st.own;
  }
  /* rough size: the arm in the sample photo is taken as 9 cm wide */
  function cm() { return Math.max(1, Math.round(st.size * 9 / (edgeAt(LIMB.R, st.cy) - edgeAt(LIMB.L, st.cy)))); }

  /* drag with one finger, pinch and twist with two */
  const pts = new Map();
  let g0 = null;
  const local = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  function hit(x, y) {
    const cxC = (st.cx - V.x) * K, cyC = (st.cy - V.y) * K, wC = st.size * K, hC = wC * aspect;
    const a = -st.rot * Math.PI / 180, dx = x - cxC, dy = y - cyC;
    const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
    return Math.abs(lx) < wC / 2 + 36 && Math.abs(ly) < hC / 2 + 36;
  }
  function start() {
    const a = [...pts.values()];
    g0 = { cx: st.cx, cy: st.cy, size: st.size, rot: st.rot, x: a[0][0], y: a[0][1] };
    if (a.length > 1) { g0.d = Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]); g0.a = Math.atan2(a[1][1] - a[0][1], a[1][0] - a[0][0]); g0.x = (a[0][0] + a[1][0]) / 2; g0.y = (a[0][1] + a[1][1]) / 2; }
  }
  cv.addEventListener('touchstart', (e) => {
    const r = cv.getBoundingClientRect(), t = e.touches[0];
    if (e.touches.length > 1 || hit((t.clientX - r.left) / r.width * W, (t.clientY - r.top) / r.height * H)) e.preventDefault();
  }, { passive: false });
  cv.addEventListener('pointerdown', (e) => {
    const q = local(e);
    if (!pts.size && !hit(q[0], q[1])) return;
    pts.set(e.pointerId, q);
    try { cv.setPointerCapture(e.pointerId); } catch (err) { /* fine without capture */ }
    start();
  });
  cv.addEventListener('pointermove', (e) => {
    if (!pts.has(e.pointerId) || !g0) return;
    pts.set(e.pointerId, local(e));
    const a = [...pts.values()];
    let x = a[0][0], y = a[0][1];
    if (a.length > 1 && g0.d) {
      x = (a[0][0] + a[1][0]) / 2; y = (a[0][1] + a[1][1]) / 2;
      st.size = clamp(g0.size * Math.hypot(a[1][0] - a[0][0], a[1][1] - a[0][1]) / g0.d, 50, 260);
      st.rot = clamp(g0.rot + (Math.atan2(a[1][1] - a[0][1], a[1][0] - a[0][0]) - g0.a) * 180 / Math.PI, -90, 90);
      el.size.value = st.size; el.rot.value = st.rot;
    }
    st.cx = clamp(g0.cx + (x - g0.x) / K, V.x + 20, V.x + V.s - 20);
    st.cy = clamp(g0.cy + (y - g0.y) / K, V.y + 20, V.y + V.s - 20);
    render();
  });
  const end = (e) => { pts.delete(e.pointerId); if (pts.size) start(); else g0 = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

  chipGroup($('#c2src'), (v) => {
    st.src = v;
    el.works.hidden = v !== 'work'; el.ptext.hidden = v !== 'text'; el.pphoto.hidden = v !== 'photo';
    if (v === 'work') useWork(); else if (v === 'text') useText(); else if (userPhoto) setSticker(userPhoto, 'ציור מתוך תמונה שלי', 150);
  });
  chipGroup($('#c2font'), (v) => { st.font = +v; useText(); });
  el.txt.addEventListener('input', useText);
  el.size.addEventListener('input', () => { st.size = +el.size.value; render(); });
  el.rot.addEventListener('input', () => { st.rot = +el.rot.value; render(); });
  el.years.addEventListener('input', () => { st.age = +el.years.value; render(); });
  el.sun.addEventListener('change', () => { st.sun = el.sun.checked; render(); });
  el.ink.addEventListener('click', doInk);
  el.file.addEventListener('change', async () => {
    try {
      const im = await loadImg(await readFile(el.file));
      const c = lineArt(im);
      if (!c) { el.pnote.textContent = 'לא מצאנו קווים בתמונה הזו. נסו תמונה עם ניגוד חזק יותר.'; el.pnote.classList.add('err'); return; }
      el.pnote.textContent = 'התמונה נשארת במכשיר שלכם. האתר רק מוציא ממנה קווים.'; el.pnote.classList.remove('err');
      userPhoto = c; setSticker(c, 'ציור מתוך תמונה שלי', 150);
    } catch (e) { el.pnote.textContent = 'התמונה לא נפתחה. נסו קובץ אחר.'; el.pnote.classList.add('err'); }
    el.file.value = '';
  });
  el.own.addEventListener('change', async () => {
    try { st.own = await loadImg(await readFile(el.own)); st.cx = V.x + V.s / 2; st.cy = V.y + V.s / 2; render(); } catch (e) { /* keep the sample arm */ }
    el.own.value = '';
  });
  el.send.addEventListener('click', () => {
    const where = st.own ? 'על צילום של היד שלי' : `בגודל של בערך ${cm()} ס"מ, על הזרוע`;
    el.msg.hidden = false;
    el.msg.textContent = '';
    el.msg.append(`היי נוי, מדדתי באתר ${st.label}, ${where}. אפשר לתאם?`);
    const sm = document.createElement('small');
    sm.textContent = 'באתר האמיתי ההודעה נפתחת בוואטסאפ של נוי, עם ההדמיה מצורפת. כאן שום דבר לא נשלח.';
    el.msg.append(sm);
  });

  onScreen(root, async () => {
    if (booted) return;
    booted = true;
    works.forEach((n, i) => thumbInto($$('canvas', el.works)[i], n, 6));
    try { bg = await loadImg(A.img.vase); await useWork(); } catch (e) { el.cm.textContent = 'התמונה לא נטענה'; }
  });
})();
