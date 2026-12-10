/* ---------- 06 the sea can wait: plan the tattoo around the water ---------- */
(function () {
  const root = $('#c6 .site'), cv = $('#c6cv'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, SWIM = 21;
  const el = { a: $('#c6a'), d: $('#c6d'), plan: $('#c6plan'), r: $('#c6r'), phase: $('#c6phase'), day: $('#c6day'), status: $('#c6status') };
  const PH = [
    { to: 3, t: 'ימים 0-3: טרי', li: ['שוטפים בעדינות ומורחים שכבה דקה של משחה.', 'בלי ים, בלי בריכה, בלי שמש ישירה.', 'בגד רפוי מעל, ולא נוגעים.'] },
    { to: 14, t: 'ימים 4-14: מתקלף', li: ['זה מגרד. לא מגרדים ולא מקלפים.', 'קרם לחות פעמיים ביום.', 'עדיין בלי ים ובלי בריכה.'] },
    { to: 20, t: 'ימים 15-20: נרגע', li: ['העור נסגר, והצבע מתיישב.', 'שמש רק עם קרם הגנה.', 'לים עוד רגע.'] },
    { to: 99, t: 'מיום 21: מותר לים', li: ['הים חיכה.', 'קרם הגנה על הקעקוע, תמיד.', 'שולחים לנוי תמונה של הקעקוע אחרי ההחלמה.'] },
  ];
  let photo = null, P = null, ink = null, red = null, day = 0, level = 0, visible = false, booted = false, raf = 0, last = 0, flakes = [];

  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const fmt = (d) => d.toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' });
  function plan() {
    const a = new Date(el.a.value + 'T12:00'), d = new Date(el.d.value + 'T12:00');
    el.plan.classList.remove('err');
    if (isNaN(a) || isNaN(d)) { el.plan.textContent = 'בחרו תאריך הגעה ותאריך עזיבה.'; el.plan.classList.add('err'); return; }
    if (d < a) { el.plan.textContent = 'תאריך העזיבה מוקדם מתאריך ההגעה. בדקו את התאריכים.'; el.plan.classList.add('err'); return; }
    const days = Math.round((d - a) / 864e5), back = new Date(d.getTime() + SWIM * 864e5);
    const sea = days > 0 ? `עד אז יש לכם ${days === 1 ? 'יום אחד' : days + ' ימים'} של ים. ` : '';
    el.plan.textContent = `מקעקעים ב${fmt(d)}, היום האחרון שלכם באילת. ${sea}לים חוזרים אחרי ${fmt(back)}.`;
  }
  function setDay() {
    day = +el.r.value;
    const ph = PH.find((p) => day <= p.to);
    el.phase.textContent = '';
    const h = document.createElement('h4'); h.textContent = ph.t;
    const ul = document.createElement('ul');
    ph.li.forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
    el.phase.append(h, ul);
    el.day.textContent = 'יום ' + day;
    const ok = day >= SWIM;
    el.status.textContent = ok ? 'מותר לים' : 'בלי ים';
    el.status.classList.toggle('ok', ok);
    if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }

  function wave(y, amp, len, sp, t, fill) {
    ctx.beginPath(); ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 12) ctx.lineTo(x, y + Math.sin(x / len + t * sp) * amp + Math.sin(x / (len * 0.37) - t * sp * 1.7) * amp * 0.35);
    ctx.lineTo(W, H); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  }
  function draw(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#f6ead6'); g.addColorStop(1, '#eed9b8');
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    /* the leg, with the fresh tattoo on it */
    if (photo && ink) {
      ctx.drawImage(photo, 0, 0, 640, 640, 0, 0, W, H);
      const k = W / 640, m = P.m, dx = m.x * k, dy = m.y * k, dw = m.w * k, dh = m.h * k;
      const fresh = clamp(1 - day / 6, 0, 1);
      ctx.globalCompositeOperation = 'multiply';
      if (fresh > 0) { ctx.globalAlpha = 0.085 * fresh; for (let i = 0; i < 10; i++) { const a = i * 0.628; ctx.drawImage(red, dx + Math.cos(a) * 8, dy + Math.sin(a) * 8, dw, dh); } }
      ctx.globalAlpha = day < 4 ? 1 : day < 15 ? 0.86 : 0.94;
      ctx.drawImage(ink, dx, dy, dw, dh);
      ctx.globalCompositeOperation = 'source-over';
      const peel = day >= 4 && day <= 14 ? Math.sin((day - 4) / 10 * Math.PI) : 0;
      if (peel > 0) { ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.5 * peel; for (const f of flakes) { ctx.beginPath(); ctx.ellipse(dx + f[0] * dw, dy + f[1] * dh, f[2], f[2] * 0.55, f[3], 0, 6.283); ctx.fill(); } }
      ctx.globalAlpha = 1;
    }
    /* the sea rises with the days */
    const y = lerp(H * 0.86, H * 0.4, level);
    wave(y - 10, 9, 92, 0.9, t, 'rgba(92,196,214,.55)');
    wave(y, 11, 128, -0.7, t, 'rgba(22,150,184,.72)');
    wave(y + 16, 8, 70, 1.2, t, 'rgba(7,96,128,.86)');
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(60, now - last) / 1000; last = now;
    const goal = clamp(day / SWIM, 0, 1);
    level = RM ? goal : level + (goal - level) * Math.min(1, dt * 3.2);
    draw(RM ? 0 : now / 1000);
    if (RM && Math.abs(level - goal) < 0.001) { cancelAnimationFrame(raf); raf = 0; }
  }

  const today = new Date(), a0 = new Date(today.getTime() + 14 * 864e5), d0 = new Date(today.getTime() + 18 * 864e5);
  el.a.value = iso(a0); el.d.value = iso(d0); el.a.min = iso(today); el.d.min = iso(today);
  el.a.addEventListener('change', plan); el.d.addEventListener('change', plan);
  el.r.addEventListener('input', setDay);
  plan(); setDay();
  for (let i = 0; i < 26; i++) { const r = (n) => Math.abs(Math.sin((i + 1) * n) * 43758.5453) % 1; flakes.push([0.1 + r(12.9) * 0.8, 0.08 + r(78.2) * 0.84, 2.5 + r(39.3) * 4, r(4.1) * 3]); }

  onScreen(root, async () => {
    visible = true;
    if (!booted) {
      booted = true;
      try { [photo, P] = await Promise.all([loadImg(A.img.rose), getPiece('rose')]); ink = inkCanvas(P, P.m.ink); red = tint(ink, '#c2402f'); } catch (e) { /* the water still works without the photo */ }
    }
    if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }, () => { visible = false; cancelAnimationFrame(raf); raf = 0; });
})();
