/* ---------- the page around the dots ---------- */
(function () {
  const root = document.documentElement, bar = $('#bar');

  /* The bar takes the colour of the field under it. Where one field blends into the next, it follows the blend. */
  const fields = $$('[data-field]');
  let asked = 0;
  function paintBar() {
    asked = 0;
    const b = bar.getBoundingClientRect(), y = (b.top + b.bottom) / 2;
    root.classList.toggle('is-scrolled', window.scrollY > 24);
    /* the last field that starts above the bar's middle; at the very top, where the bar sits above them all, the first */
    let s = fields[0], r = null;
    for (const f of fields) { const q = f.getBoundingClientRect(); if (q.top > y) break; s = f; r = q; }
    const from = +s.dataset.melt || 0, at = r && r.height ? (y - r.top) / r.height : 0;
    if (from && at > from) { root.dataset.field = 'melt'; root.style.setProperty('--t', clamp((at - from) / (1 - from), 0, 1).toFixed(3)); } else root.dataset.field = s.dataset.field;
  }
  const askBar = () => { if (!asked) asked = requestAnimationFrame(paintBar); };
  addEventListener('scroll', askBar, { passive: true });
  addEventListener('resize', askBar);
  paintBar();

  /* menu, on narrow screens */
  const menu = $('#menu'), menuBtn = $('#menuBtn');
  function setMenu(open, refocus) {
    menu.hidden = !open;
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    root.classList.toggle('menu-open', open);
    if (open) $('#menuClose').focus(); else if (refocus) menuBtn.focus();
  }
  menuBtn.addEventListener('click', () => setMenu(true));
  $('#menuClose').addEventListener('click', () => setMenu(false, true));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false, false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !menu.hidden) setMenu(false, true); });

  /* what the dots draw at the top */
  const pager = $('#pager'), cap = $('#heroCap');
  FORMS.forEach((f, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', f.he); b.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
    b.addEventListener('click', () => Dots.show(i, true));
    pager.appendChild(b);
  });
  Dots.onForm = (i) => {
    $$('button', pager).forEach((b, j) => b.setAttribute('aria-pressed', j === i ? 'true' : 'false'));
    $('b', cap).textContent = FORMS[i].he; $('span', cap).textContent = FORMS[i].sub;
  };

  /* the body map: chips, and the card of the chosen zone */
  const chips = $('#zones'), card = $('#zcard'), msg = $('#msg'), knowPick = $('#knowPick');
  const workName = Object.fromEntries(WORKS.map((w) => [w.k, w.he]));
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; return e; };
  function showZone(key, user) {
    const z = ZONES[key];
    card.textContent = '';
    card.appendChild(el('h3', 'zn', z.he));
    const pain = el('p', 'pain');
    pain.appendChild(el('span', '', 'כאב'));
    const m = el('span', 'm');
    m.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < 5; i++) m.appendChild(el('i', i < z.pain ? 'f' : ''));
    pain.appendChild(m);
    pain.appendChild(el('span', 'num', z.pain + '/5'));
    card.appendChild(pain);
    const rows = el('dl', 'rows');
    for (const [k, v] of [['קו דק', z.hold], ['שמש', z.sun], ['החלמה', z.heal]]) { const d = el('div'); d.appendChild(el('dt', '', k)); d.appendChild(el('dd', '', v)); rows.appendChild(d); }
    card.appendChild(rows);
    const wk = el('div', 'zworks');
    if (z.works.length) {
      wk.appendChild(el('span', 'lbl', 'נוי כבר עשתה כאן'));
      z.works.forEach((w) => {
        const a = el('a'), c = mk(240, 240);
        a.href = '#w-' + w; a.setAttribute('aria-label', workName[w] + ', לצילום בעמוד');
        a.appendChild(c); wk.appendChild(a);
        photoInto(c, w, 1.5).catch(() => { a.textContent = workName[w]; });
      });
    } else wk.appendChild(el('span', 'fine', 'עבודות מהאזור הזה ייכנסו מהאינסטגרם של נוי.'));
    card.appendChild(wk);
    $$('button', chips).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === key ? 'true' : 'false'));
    if (user) {
      msg.textContent = `היי נוי, יש לי רעיון לקעקוע ${z.at}.`;
      $('b', knowPick).textContent = z.he; knowPick.hidden = false;
    }
  }
  Object.keys(ZONES).forEach((k) => {
    const b = el('button', 'chip', ZONES[k].he);
    b.type = 'button'; b.dataset.v = k; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => Dots.choose(k, true, true));
    chips.appendChild(b);
  });
  Dots.onZone = showZone;
  showZone('upperarm', false);

  /* the gallery: real photos, drawn when they come near the screen */
  const gal = $('#gal');
  const tiles = WORKS.map((w) => {
    const li = el('li'), fig = el('figure'), sq = w.k === 'turtle' || w.k === 'botanical', c = mk(sq ? 640 : 512, 640), fc = el('figcaption');
    li.id = 'w-' + w.k;
    c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'קעקוע של נוי: ' + w.he);
    fc.appendChild(el('b', '', w.he)); fc.appendChild(el('span', '', w.tag));
    fig.appendChild(c); fig.appendChild(fc); li.appendChild(fig); gal.appendChild(li);
    return [c, w];
  });
  whenNear(gal, () => tiles.forEach(([c, w]) => photoInto(c, w.k, w.air).catch(() => { c.hidden = true; })));

  $('#noyImg').src = A.noy;

  /* the mock-up sends nothing: say so instead of pretending */
  $('#waBtn').addEventListener('click', () => { $('#waNote').hidden = false; });
})();
