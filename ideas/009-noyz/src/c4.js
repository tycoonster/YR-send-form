/* ---------- 04 body map: a dotted figure you can turn ---------- */
(function () {
  const root = $('#c4 .site'), stage = $('#c4stage'), cv = $('#c4cv'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, SKIN = '#d9a583', DOT = '#17120f';
  const SC = 478, CX = W / 2, CY = H / 2 + 4, CELL = 12, GW = Math.ceil(W / CELL) + 1, GH = Math.ceil(H / CELL) + 1;
  const LX = -0.45, LY = 0.5, LZ = 0.74;
  const chips = $('#c4zones'), card = $('#c4card'), hint = $('.hint', stage);
  const ZONES = {
    forearm: { he: 'אמה', pain: 2, hold: 'קו דק מחזיק כאן יפה לאורך שנים.', sun: 'חשוף לשמש רוב השנה. קרם הגנה כל יום.', heal: 'החלמה קלה, רק לא להישען עליו.', ang: 0.55, works: [] },
    upperarm: { he: 'זרוע', pain: 2, hold: 'מהמקומות היציבים בגוף, גם לפרטים קטנים.', sun: 'הצד הפנימי כמעט לא רואה שמש.', heal: 'שרוול רחב בימים הראשונים.', ang: -0.5, works: ['mom', 'vase'] },
    shoulder: { he: 'כתף', pain: 3, hold: 'משטח רחב, טוב לעבודות גדולות.', sun: 'נשרף ראשון בים. להקפיד על הגנה.', heal: 'רצועת תיק תפריע בשבוע הראשון.', ang: -0.9, works: [] },
    chest: { he: 'חזה', pain: 4, hold: 'מחזיק טוב, פחות בקו האמצע.', sun: 'מכוסה רוב הזמן.', heal: 'בגד רפוי מכותנה.', ang: 0, works: [] },
    ribs: { he: 'צלעות ובטן', pain: 5, hold: 'העור זז ונמתח, ולכן הקו מתרחב קצת יותר.', sun: 'מכוסה, חוץ מהים.', heal: 'לישון על הצד השני.', ang: 0.9, works: [] },
    back: { he: 'גב', pain: 3, hold: 'המשטח הגדול של הגוף.', sun: 'קשה למרוח קרם לבד.', heal: 'צריך מישהו שימרח בשבילכם.', ang: Math.PI, works: ['phoenix'] },
    thigh: { he: 'ירך', pain: 2, hold: 'מחזיק היטב, גם הצללות עדינות.', sun: 'מכוסה רוב השנה.', heal: 'בלי ג׳ינס צמוד בשבוע הראשון.', ang: 0.35, works: ['botanical'] },
    calf: { he: 'שוק', pain: 3, hold: 'טוב לריאליזם ולקווים ארוכים.', sun: 'חשוף בקיץ.', heal: 'להרים רגל בערב אם מתנפח.', ang: Math.PI - 0.3, works: ['rose'] },
    ankle: { he: 'קרסול וכף רגל', pain: 4, hold: 'נשחק מהר. סביר שיצטרך חידוש.', sun: 'חשוף בסנדלים.', heal: 'כמה ימים בלי נעל סגורה.', ang: 0.7, works: [] },
    neck: { he: 'צוואר', pain: 4, hold: 'קו דק מחזיק, וכדאי לבחור עיצוב פשוט.', sun: 'חשוף כל השנה.', heal: 'צווארון פתוח.', ang: -0.4, works: [] },
  };
  const ORDER = Object.keys(ZONES);

  /* the body: soft union of ellipsoids and tapered capsules, in metres, y up, facing +z */
  const prims = [];
  const E = (c, r, z) => prims.push({ e: 1, c, r, z });
  const C = (a, b, ra, rb, z) => { const ba = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; prims.push({ e: 0, a, ba, bb: ba[0] * ba[0] + ba[1] * ba[1] + ba[2] * ba[2], ra, rb, z }); };
  E([0, 1.625, 0.012], [0.082, 0.108, 0.094], 'head');
  C([0, 1.455, -0.005], [0, 1.545, 0], 0.052, 0.047, 'neck');
  E([0, 1.285, 0], [0.158, 0.175, 0.105], 'torso');
  E([0, 1.085, 0.005], [0.128, 0.15, 0.092], 'belly');
  E([0, 0.94, 0], [0.158, 0.105, 0.105], 'pelvis');
  for (const s of [1, -1]) {
    C([0.03 * s, 1.455, -0.012], [0.15 * s, 1.425, -0.012], 0.046, 0.046, 'shoulder');
    E([0.195 * s, 1.405, 0], [0.062, 0.07, 0.065], 'shoulder');
    C([0.205 * s, 1.39, 0], [0.245 * s, 1.12, -0.005], 0.047, 0.04, 'upperarm');
    C([0.245 * s, 1.12, -0.005], [0.285 * s, 0.875, 0.035], 0.039, 0.027, 'forearm');
    E([0.293 * s, 0.79, 0.05], [0.024, 0.075, 0.038], 'hand');
    C([0.088 * s, 0.9, 0], [0.098 * s, 0.53, 0.005], 0.085, 0.056, 'thigh');
    C([0.098 * s, 0.53, 0.005], [0.102 * s, 0.1, -0.012], 0.05, 0.033, 'calf');
    E([0.1 * s, 0.36, -0.028], [0.05, 0.115, 0.05], 'calf');
    E([0.105 * s, 0.035, 0.055], [0.042, 0.036, 0.105], 'ankle');
  }
  const KS = 0.016;
  let near = 0;
  function dPrim(q, x, y, z) {
    if (q.e) {
      const px = x - q.c[0], py = y - q.c[1], pz = z - q.c[2], r = q.r;
      const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]), k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
      return k1 < 1e-9 ? -Math.min(r[0], r[1], r[2]) : k0 * (k0 - 1) / k1;
    }
    const ax = x - q.a[0], ay = y - q.a[1], az = z - q.a[2], h = clamp((ax * q.ba[0] + ay * q.ba[1] + az * q.ba[2]) / q.bb, 0, 1);
    return Math.hypot(ax - q.ba[0] * h, ay - q.ba[1] * h, az - q.ba[2] * h) - (q.ra + (q.rb - q.ra) * h);
  }
  function sdf(x, y, z) {
    let s = 0, best = 1e9;
    for (let i = 0; i < prims.length; i++) { const d = dPrim(prims[i], x, y, z); if (d < best) { best = d; near = i; } s += Math.exp(-d / KS); }
    return -KS * Math.log(s);
  }
  function zoneOf(qi, y, nx, nz) {
    const z = prims[qi].z;
    if (z === 'torso') return Math.abs(nx) > 0.8 ? 'ribs' : (nz >= 0 ? 'chest' : 'back');
    if (z === 'belly') return (nz < -0.15 && Math.abs(nx) < 0.8) ? 'back' : 'ribs';
    if (z === 'calf' && y < 0.2) return 'ankle';
    return z;
  }

  let D = null, ZN = null, TH = null, N = 0, SXa, SYa, Za, NZa, La, VIS;
  const zb = new Float32Array(GW * GH);
  async function build() {
    const out = [], zn = [];
    let seed = 11;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    for (let qi = 0; qi < prims.length; qi++) {
      const q = prims[qi];
      let area;
      if (q.e) { const [a, b, c] = q.r; area = 4 * Math.PI * Math.pow((Math.pow(a * b, 1.6) + Math.pow(a * c, 1.6) + Math.pow(b * c, 1.6)) / 3, 1 / 1.6); } else { const r = (q.ra + q.rb) / 2; area = 2 * Math.PI * r * Math.sqrt(q.bb) + 4 * Math.PI * r * r; }
      const n = Math.round(area * 9200);
      for (let k = 0; k < n; k++) {
        const u = rnd() * 2 - 1, th = rnd() * 6.2832, sq = Math.sqrt(1 - u * u), dx = sq * Math.cos(th), dy = u, dz = sq * Math.sin(th);
        let x, y, z;
        if (q.e) { x = q.c[0] + dx * q.r[0]; y = q.c[1] + dy * q.r[1]; z = q.c[2] + dz * q.r[2]; } else { const h = rnd(), r = q.ra + (q.rb - q.ra) * h; x = q.a[0] + q.ba[0] * h + dx * r; y = q.a[1] + q.ba[1] * h + dy * r; z = q.a[2] + q.ba[2] * h + dz * r; }
        let ok = false, nx = 0, ny = 0, nz = 0;
        for (let it = 0; it < 6; it++) {
          const d = sdf(x, y, z), e = 0.002;
          nx = sdf(x + e, y, z) - d; ny = sdf(x, y + e, z) - d; nz = sdf(x, y, z + e) - d;
          const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
          x -= d * nx; y -= d * ny; z -= d * nz;
          if (Math.abs(d) < 0.0012) { ok = true; break; }
        }
        if (!ok) continue;
        sdf(x, y, z);
        if (near !== qi) continue;
        out.push(x, y, z, nx, ny, nz); zn.push(ORDER.indexOf(zoneOf(qi, y, nx, nz)));
      }
      if (qi % 3 === 2) await new Promise((r) => setTimeout(r, 0));
    }
    N = zn.length; D = new Float32Array(out); ZN = new Int8Array(zn); TH = new Float32Array(N);
    for (let i = 0; i < N; i++) TH[i] = rnd();
    SXa = new Float32Array(N); SYa = new Float32Array(N); Za = new Float32Array(N); NZa = new Float32Array(N); La = new Float32Array(N); VIS = new Uint8Array(N);
  }

  let ang = 0.3, target = null, sel = 'upperarm', touched = false, visible = false, booted = false, raf = 0, last = 0, dirty = true;
  function draw() {
    ctx.fillStyle = SKIN; ctx.fillRect(0, 0, W, H);
    if (!N) { ctx.fillStyle = DOT; ctx.font = '600 26px "Noto Sans Hebrew", sans-serif'; ctx.textAlign = 'center'; ctx.direction = 'rtl'; ctx.fillText('מנקד את הגוף…', W / 2, H / 2); return; }
    const ca = Math.cos(ang), sa = Math.sin(ang), si = ORDER.indexOf(sel);
    zb.fill(-9);
    for (let i = 0; i < N; i++) {
      const o = i * 6, x = D[o] * ca + D[o + 2] * sa, z = -D[o] * sa + D[o + 2] * ca, nxr = D[o + 3] * ca + D[o + 5] * sa, nzr = -D[o + 3] * sa + D[o + 5] * ca;
      const sx = CX + x * SC, sy = CY - (D[o + 1] - 0.86) * SC;
      SXa[i] = sx; SYa[i] = sy; Za[i] = z; NZa[i] = nzr; La[i] = nxr * LX + D[o + 4] * LY + nzr * LZ;
      if (nzr > 0) { const c = ((sy / CELL) | 0) * GW + ((sx / CELL) | 0); if (z > zb[c]) zb[c] = z; }
    }
    ctx.fillStyle = DOT;
    for (let i = 0; i < N; i++) {
      VIS[i] = 0;
      const nzr = NZa[i];
      if (nzr <= 0) continue;
      const sx = SXa[i], sy = SYa[i];
      if (Za[i] < zb[((sy / CELL) | 0) * GW + ((sx / CELL) | 0)] - 0.045) continue;
      VIS[i] = 1;
      if (ZN[i] === si) { ctx.fillRect(sx - 1.9, sy - 1.9, 3.8, 3.8); continue; }
      const dark = clamp(0.8 - La[i] * 0.75, 0, 1);
      if (nzr < 0.3 || TH[i] < Math.pow(dark, 1.5) * 0.9 + 0.06) ctx.fillRect(sx - 1.15, sy - 1.15, 2.3, 2.3);
    }
  }
  function frame(t) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(60, t - last) / 1000; last = t;
    if (!N) return;
    if (target !== null) {
      let d = ((target - ang + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      if (Math.abs(d) < 0.004 || RM) { ang = target; target = null; } else ang += d * Math.min(1, dt * 5.5);
      dirty = true;
    } else if (!touched && !RM) { ang += dt * 0.3; dirty = true; }
    if (dirty) { draw(); dirty = false; }
  }

  function showCard() {
    const z = ZONES[sel];
    card.textContent = '';
    const add = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt) e.textContent = txt; card.appendChild(e); return e; };
    add('div', 'zn', z.he);
    const pain = add('div', 'pain');
    pain.append('כאב');
    const m = document.createElement('span');
    for (let i = 0; i < 5; i++) { const b = document.createElement('i'); if (i < z.pain) b.className = 'f'; m.appendChild(b); }
    pain.appendChild(m);
    const n = document.createElement('span'); n.className = 'num'; n.textContent = z.pain + '/5'; pain.appendChild(n);
    const rows = add('div', 'rows');
    for (const [k, v] of [['קו דק', z.hold], ['שמש', z.sun], ['החלמה', z.heal]]) { const p = document.createElement('p'), b = document.createElement('b'); b.textContent = k + ': '; p.append(b, v); rows.appendChild(p); }
    const wk = add('div', 'works');
    if (z.works.length) {
      const lab = document.createElement('span'); lab.className = 'lbl'; lab.style.margin = '0'; lab.textContent = 'נוי כבר עשתה כאן:'; wk.appendChild(lab);
      z.works.forEach((w) => { const c = mk(168, 168); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'עבודה של נוי באזור הזה'); wk.appendChild(c); thumbInto(c, w, 8); });
    } else { const s = document.createElement('span'); s.className = 'note'; s.textContent = 'עבודות מהאזור הזה ייכנסו מהאינסטגרם של נוי.'; wk.appendChild(s); }
    $$('button', chips).forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === sel ? 'true' : 'false'));
  }
  function choose(z, turn) { sel = z; if (turn) target = ZONES[z].ang; dirty = true; showCard(); }

  ORDER.forEach((k) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip'; b.dataset.v = k; b.textContent = ZONES[k].he; b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => { touched = true; choose(k, true); });
    chips.appendChild(b);
  });
  showCard();

  let drag = null;
  const local = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H]; };
  stage.addEventListener('pointerdown', (e) => { const q = local(e); drag = { x: q[0], y: q[1], a: ang, moved: false, id: e.pointerId }; });
  stage.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const q = local(e);
    if (!drag.moved && Math.abs(q[0] - drag.x) < 8) return;
    if (!drag.moved) { drag.moved = true; touched = true; target = null; hint.hidden = true; try { stage.setPointerCapture(e.pointerId); } catch (err) { /* fine */ } }
    ang = drag.a + (q[0] - drag.x) * 0.011; dirty = true;
  });
  stage.addEventListener('pointerup', (e) => {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.moved || !N) return;
    const q = local(e);
    let best = 26 * 26, bi = -1;
    for (let i = 0; i < N; i++) { if (!VIS[i] || ZN[i] < 0) continue; const dx = SXa[i] - q[0], dy = SYa[i] - q[1], dd = dx * dx + dy * dy; if (dd < best) { best = dd; bi = i; } }
    if (bi >= 0) { touched = true; hint.hidden = true; choose(ORDER[ZN[bi]], false); }
  });
  stage.addEventListener('pointercancel', () => { drag = null; });

  onScreen(root, async () => {
    visible = true;
    if (!booted) { booted = true; draw(); await build(); dirty = true; }
    if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }, () => { visible = false; cancelAnimationFrame(raf); raf = 0; });
})();
