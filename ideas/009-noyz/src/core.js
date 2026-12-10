'use strict';
/* ---------- shared helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const INK = [24, 22, 28];
const STENCIL = [74, 46, 196];

document.documentElement.style.setProperty('--stamp', `url("${A.stamp}")`);

const imgCache = {};
function loadImg(src) {
  return imgCache[src] || (imgCache[src] = new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('image failed to load'));
    im.src = src;
  }));
}
function mk(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rr(x, a, b, w, h, r) {
  x.beginPath();
  x.moveTo(a + r, b); x.lineTo(a + w - r, b); x.quadraticCurveTo(a + w, b, a + w, b + r);
  x.lineTo(a + w, b + h - r); x.quadraticCurveTo(a + w, b + h, a + w - r, b + h);
  x.lineTo(a + r, b + h); x.quadraticCurveTo(a, b + h, a, b + h - r);
  x.lineTo(a, b + r); x.quadraticCurveTo(a, b, a + r, b); x.closePath();
}

/* A piece = one real tattoo, decoded from its map image:
   R,G = when each pixel is tattooed (16 bit), B = how much ink it holds. */
const pieceCache = {};
function getPiece(name) { return pieceCache[name] || (pieceCache[name] = buildPiece(name)); }
async function buildPiece(name) {
  const m = A.meta[name];
  const im = await loadImg(A.map[name]);
  const w = im.naturalWidth, h = im.naturalHeight, n = w * h;
  const c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(im, 0, 0);
  const d = x.getImageData(0, 0, w, h).data;
  const alpha = new Uint8Array(n), time = new Uint16Array(n), bins = new Uint32Array(65537);
  let cnt = 0;
  for (let i = 0; i < n; i++) {
    const a = d[4 * i + 2];
    alpha[i] = a; time[i] = (d[4 * i] << 8) | d[4 * i + 1];
    if (a > 5) { cnt++; bins[time[i] + 1]++; }
  }
  for (let i = 0; i < 65536; i++) bins[i + 1] += bins[i];
  const order = new Uint32Array(cnt);
  for (let i = 0; i < n; i++) if (alpha[i] > 5) order[bins[time[i]]++] = i;
  return { name, m, w, h, alpha, time, order, ic: {} };
}

/* A layer that fills in as the needle travels. */
function makeLayer(P, ink, stencil) {
  const c = mk(P.w, P.h), x = c.getContext('2d');
  const buf = x.createImageData(P.w, P.h), d = buf.data;
  const L = { c, k: 0 };
  L.reset = (withStencil) => {
    d.fill(0);
    if (withStencil) {
      const o = P.order;
      for (let j = 0; j < o.length; j++) {
        const q = 4 * o[j];
        d[q] = stencil[0]; d[q + 1] = stencil[1]; d[q + 2] = stencil[2]; d[q + 3] = P.alpha[o[j]] * 0.6;
      }
    }
    L.k = 0;
    x.putImageData(buf, 0, 0);
  };
  L.to = (p) => {
    const o = P.order, t = P.time, al = P.alpha, tp = p >= 1 ? 65535 : p * 65535;
    let k = L.k;
    if (k >= o.length) return;
    let x0 = P.w, y0 = P.h, x1 = -1, y1 = -1;
    while (k < o.length && t[o[k]] <= tp) {
      const i = o[k], q = 4 * i, px = i % P.w, py = (i / P.w) | 0;
      d[q] = ink[0]; d[q + 1] = ink[1]; d[q + 2] = ink[2]; d[q + 3] = al[i];
      if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
      k++;
    }
    if (x1 >= 0) x.putImageData(buf, 0, 0, x0, y0, x1 - x0 + 1, y1 - y0 + 1);
    L.k = k;
  };
  return L;
}

/* Where the needle is, in photo pixels, at progress p. */
function needleAt(P, p) {
  const m = P.m, pts = m.pts, s = m.split;
  let f = (m.mode === 'shade' && p > s) ? (p - s) / (1 - s) : p / s;
  f = clamp(f, 0, 1);
  const q = pts[Math.min(pts.length - 1, Math.floor(f * (pts.length - 1)))];
  return [m.x + q[0] / m.up, m.y + q[1] / m.up];
}

/* The whole tattoo as a flat ink image in one colour. */
function inkCanvas(P, rgb = INK) {
  const key = rgb.join();
  if (P.ic[key]) return P.ic[key];
  const c = mk(P.w, P.h), x = c.getContext('2d'), b = x.createImageData(P.w, P.h), d = b.data;
  for (let i = 0; i < P.alpha.length; i++) {
    const a = P.alpha[i];
    if (a > 5) { const q = 4 * i; d[q] = rgb[0]; d[q + 1] = rgb[1]; d[q + 2] = rgb[2]; d[q + 3] = a; }
  }
  x.putImageData(b, 0, 0);
  return (P.ic[key] = c);
}
function tint(src, color) {
  const o = mk(src.width, src.height), x = o.getContext('2d');
  x.drawImage(src, 0, 0);
  x.globalCompositeOperation = 'source-in';
  x.fillStyle = color; x.fillRect(0, 0, o.width, o.height);
  return o;
}
function contain(x, img, W, H, pad) {
  const s = Math.min((W - 2 * pad) / img.width, (H - 2 * pad) / img.height);
  x.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
}
function cover(x, img, W, H) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  const s = Math.max(W / iw, H / ih);
  x.drawImage(img, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s);
}
async function thumbInto(cv, name, pad = 8) {
  const P = await getPiece(name);
  const x = cv.getContext('2d');
  x.clearRect(0, 0, cv.width, cv.height);
  contain(x, inkCanvas(P), cv.width, cv.height, pad);
}

/* The limb in each photo, as left and right edges (y, x), so a flat drawing can follow its curve. */
const LIMBS = {
  vase: { L: [[10, 236], [330, 232], [630, 248]], R: [[10, 388], [240, 396], [320, 402], [400, 414], [480, 432], [630, 476]] },
  mom: { L: [[196, 212], [400, 222], [625, 235]], R: [[98, 400], [300, 428], [470, 462], [625, 530]] },
};
function edgeAt(poly, y) {
  if (y <= poly[0][0]) return poly[0][1];
  for (let i = 1; i < poly.length; i++) {
    if (y <= poly[i][0]) {
      const a = poly[i - 1], b = poly[i];
      return a[1] + (b[1] - a[1]) * (y - a[0]) / (b[0] - a[0]);
    }
  }
  return poly[poly.length - 1][1];
}
/* Draw flat layer F onto `out` as if it were wrapped around a cylinder between xl and xr. */
function wrapDraw(out, F, xl, xr, cx) {
  const R = (xr - xl) / 2, xc = (xl + xr) / 2, H = F.height, step = 2;
  const s0 = R * Math.asin(clamp((cx - xc) / R, -0.97, 0.97));
  for (let x = Math.ceil(xl); x < xr; x += step) {
    const u = clamp((x + step / 2 - xc) / R, -0.985, 0.985);
    const ds = step / Math.sqrt(1 - u * u);
    const sx = cx + (R * Math.asin(u) - s0) - ds / 2;
    if (sx < 0 || sx + ds > F.width) continue;
    const au = Math.abs(u);
    out.globalAlpha = au > 0.895 ? clamp((0.985 - au) / 0.09, 0, 1) : 1;
    out.drawImage(F, sx, 0, ds, H, x, 0, step, H);
  }
  out.globalAlpha = 1;
}

/* Run something only while its section is on screen. */
function onScreen(el, enter, leave) {
  const io = new IntersectionObserver((es) => {
    for (const e of es) { if (e.isIntersecting) enter(); else if (leave) leave(); }
  }, { rootMargin: '160px 0px' });
  io.observe(el);
}
function chipGroup(box, onPick) {
  const bs = $$('button.chip', box);
  bs.forEach((b) => b.addEventListener('click', () => {
    bs.forEach((o) => o.setAttribute('aria-pressed', o === b ? 'true' : 'false'));
    onPick(b.dataset.v);
  }));
  return (v) => bs.forEach((o) => o.setAttribute('aria-pressed', o.dataset.v === v ? 'true' : 'false'));
}
function readFile(input, kind) {
  return new Promise((res, rej) => {
    const f = input.files && input.files[0];
    if (!f) return rej(new Error('no file'));
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = () => rej(new Error('read failed'));
    if (kind === 'buffer') r.readAsArrayBuffer(f); else r.readAsDataURL(f);
  });
}

/* sticky index: mark the direction on screen */
(function () {
  const links = $$('.idx a');
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      links.forEach((a) => {
        const on = a.getAttribute('href') === '#' + e.target.id;
        a.classList.toggle('on', on);
        if (on && a.parentElement.scrollWidth > a.parentElement.clientWidth) {
          a.parentElement.scrollTo({ left: a.offsetLeft - a.parentElement.clientWidth / 2 + a.offsetWidth / 2, behavior: RM ? 'auto' : 'smooth' });
        }
      });
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  $$('.concept').forEach((c) => io.observe(c));
})();
