'use strict';
/* ---------- shared helpers ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const INK = [24, 22, 28];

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

/* A piece = one real tattoo. Its map image holds, in the blue channel, how much ink each pixel carries. */
const pieceCache = {};
function getPiece(name) {
  return pieceCache[name] || (pieceCache[name] = loadImg(A.map[name]).then((im) => {
    const w = im.naturalWidth, h = im.naturalHeight, c = mk(w, h), x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(im, 0, 0);
    const d = x.getImageData(0, 0, w, h).data, alpha = new Uint8Array(w * h);
    for (let i = 0; i < alpha.length; i++) alpha[i] = d[4 * i + 2];
    return { name, m: A.meta[name], w, h, alpha, ic: {} };
  }));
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
/* Draw the photo of a piece into a canvas, cropped so the tattoo sits in the frame with some air around it. */
async function photoInto(cv, name, air) {
  const ph = await photoOf(name), m = A.meta[name], W = cv.width, H = cv.height;
  let vh = Math.min(640, Math.max(m.h * air, m.w * air * H / W)), vw = vh * W / H;
  if (vw > 640) { vw = 640; vh = vw * H / W; }
  const sx = clamp(m.x + m.w / 2 - vw / 2, 0, 640 - vw), sy = clamp(m.y + m.h / 2 - vh / 2, 0, 640 - vh);
  const x = cv.getContext('2d');
  x.imageSmoothingQuality = 'high';
  x.drawImage(ph, sx, sy, vw, vh, 0, 0, W, H);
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
/* Run something once, the first time an element comes near the screen. */
function whenNear(el, fn) {
  const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); fn(); } }, { rootMargin: '600px 0px' });
  io.observe(el);
}
