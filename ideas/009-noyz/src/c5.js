/* ---------- 05 the stamp: a flash sheet where each drawing goes once ---------- */
(function () {
  const root = $('#c5 .site'), sheet = $('#c5sheet'), left = $('#c5left');
  const items = [
    { k: 'mom', t: 'אם ותינוק' }, { k: 'vase', t: 'כד פרחים' }, { k: 'rose', t: 'ורד' },
    { k: 'botanical', t: 'ענף פורח' }, { k: 'profile', t: 'פרופיל בקו אחד' }, { k: 'lotus', t: 'לוטוס' },
  ];
  const START = ['lotus'];
  const rots = [-13, 9, -7, 12, -10, 8];
  let booted = false;

  function count() { left.textContent = items.filter((it) => !it.el.classList.contains('taken')).length; }
  function take(it, on) {
    it.el.classList.toggle('taken', on);
    it.btn.textContent = on ? 'נלקח' : 'שלי';
    it.btn.disabled = on;
    count();
  }
  items.forEach((it, i) => {
    const el = document.createElement('div'); el.className = 'fc'; el.style.setProperty('--r', rots[i] + 'deg');
    const c = mk(400, 500); c.setAttribute('role', 'img'); c.setAttribute('aria-label', it.t + ', ציור של נוי');
    const h = document.createElement('h4'); h.textContent = it.t;
    const meta = document.createElement('div'); meta.className = 'meta';
    const a = document.createElement('span'); a.textContent = 'אחד בלבד';
    const b = document.createElement('span'); b.textContent = '[מחיר]';
    meta.append(a, b);
    const btn = document.createElement('button'); btn.type = 'button'; btn.textContent = 'שלי';
    const st = document.createElement('span'); st.className = 'stamp'; st.setAttribute('aria-hidden', 'true');
    const tk = document.createElement('span'); tk.className = 'tk'; tk.setAttribute('aria-hidden', 'true'); tk.textContent = 'נלקח';
    el.append(c, h, meta, btn, st, tk);
    btn.addEventListener('click', () => take(it, true));
    sheet.appendChild(el);
    Object.assign(it, { el, c, btn });
  });
  $('#c5reset').addEventListener('click', () => items.forEach((it) => take(it, false)));
  items.forEach((it) => take(it, START.includes(it.k)));

  /* each drawing is inked once, the first time the sheet is seen */
  async function inkIn(it, delay) {
    const P = await getPiece(it.k);
    const x = it.c.getContext('2d'), L = makeLayer(P, INK, STENCIL);
    const s = Math.min((it.c.width - 44) / P.w, (it.c.height - 44) / P.h), w = P.w * s, h = P.h * s;
    const paint = () => { x.clearRect(0, 0, it.c.width, it.c.height); x.drawImage(L.c, (it.c.width - w) / 2, (it.c.height - h) / 2, w, h); };
    if (RM) { L.reset(false); L.to(1); paint(); return; }
    L.reset(true); paint();
    await new Promise((r) => setTimeout(r, delay));
    const t0 = performance.now(), dur = 2600;
    const step = (t) => { const p = clamp((t - t0) / dur, 0, 1); L.to(p); paint(); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
  onScreen(root, () => {
    if (booted) return;
    booted = true;
    items.forEach((it, i) => inkIn(it, 250 + i * 420).catch(() => { /* a card stays blank if its image fails */ }));
  });
})();
