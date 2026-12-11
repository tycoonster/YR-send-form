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
   R,G = when each pixel is tattooed (16 bit), B = how much ink it holds.
   Pieces without a traced needle path (meta.parts) keep the part number in R instead: part k is R = k * 80. */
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
function contain(x, img, W, H, pad) {
  const s = Math.min((W - 2 * pad) / img.width, (H - 2 * pad) / img.height);
  x.drawImage(img, (W - img.width * s) / 2, (H - img.height * s) / 2, img.width * s, img.height * s);
}
async function thumbInto(cv, name, pad = 8) {
  const P = await getPiece(name);
  const x = cv.getContext('2d');
  x.clearRect(0, 0, cv.width, cv.height);
  contain(x, inkCanvas(P), cv.width, cv.height, pad);
}

/* The finished tattoo as it was photographed: clean skin with the ink layer back on it. */
const photoCache = {};
function photoOf(name) {
  return photoCache[name] || (photoCache[name] = Promise.all([getPiece(name), loadImg(A.img[name])]).then(([P, im]) => {
    const c = mk(640, 640), x = c.getContext('2d'), m = P.m;
    x.drawImage(im, 0, 0, 640, 640);
    x.drawImage(inkCanvas(P, m.ink), m.x, m.y, m.w, m.h);
    return c;
  }));
}
/* The part of the photo to show, as [x, y, w, h], so the piece sits in a w:h frame with air around it. */
function viewOf(m, W, H) {
  const vh = Math.min(640, Math.max(m.h * 1.7, m.w * 1.7 * H / W)), vw = vh * W / H;
  return [clamp(m.x + m.w / 2 - vw / 2, 0, 640 - vw), clamp(m.y + m.h / 2 - vh / 2, 0, 640 - vh), vw, vh];
}
/* Pointer position in canvas pixels. */
function localXY(cv, e) {
  const r = cv.getBoundingClientRect();
  return [(e.clientX - r.left) / r.width * cv.width, (e.clientY - r.top) / r.height * cv.height];
}

/* The tattoo machine, drawn from its needle tip. t > 0 means it is running. */
function drawMachine(ctx, x, y, t, k = 1) {
  const on = t > 0;
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(0.6);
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

/* WebGL: compile and link one program. Throws with the driver's message. */
function glProg(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src); gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sh) || 'shader did not compile');
    gl.attachShader(p, sh);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || 'program did not link');
  return p;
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
