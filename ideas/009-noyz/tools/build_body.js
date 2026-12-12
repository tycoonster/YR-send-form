/* Build the dotted human figure once, offline, so the page does not have to.

   Usage: node build_body.js <out.js> [points-per-square-metre]

   The body is a soft union of ellipsoids and tapered capsules (metres, y up, facing +z).
   Random points are dropped on each part and slid onto the blended surface. Each point keeps
   its position, its normal and the body zone it belongs to. Output: one JS file that defines
   BODY = { n, zones, d }, where d is base64 of [int16 x,y,z * n][int8 nx,ny,nz * n][uint8 zone * n]. */
'use strict';
const fs = require('fs');
const OUT = process.argv[2], DENS = +process.argv[3] || 9200;
if (!OUT) { console.error('usage: node build_body.js <out.js> [density]'); process.exit(1); }

const ZONES = ['forearm', 'upperarm', 'shoulder', 'chest', 'ribs', 'back', 'thigh', 'calf', 'ankle', 'neck'];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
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

let seed = 11;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const P = [], NRM = [], ZN = [];
for (let qi = 0; qi < prims.length; qi++) {
  const q = prims[qi];
  let area;
  if (q.e) { const [a, b, c] = q.r; area = 4 * Math.PI * Math.pow((Math.pow(a * b, 1.6) + Math.pow(a * c, 1.6) + Math.pow(b * c, 1.6)) / 3, 1 / 1.6); } else { const r = (q.ra + q.rb) / 2; area = 2 * Math.PI * r * Math.sqrt(q.bb) + 4 * Math.PI * r * r; }
  const n = Math.round(area * DENS);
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
    P.push(x, y, z); NRM.push(nx, ny, nz); ZN.push(ZONES.indexOf(zoneOf(qi, y, nx, nz)));
  }
}
const n = ZN.length;
/* shuffle, so any prefix of the list is an even sample of the whole body */
const idx = Array.from({ length: n }, (_, i) => i);
for (let i = n - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0, t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
const buf = Buffer.alloc(n * 10);
let lo = [9, 9, 9], hi = [-9, -9, -9];
idx.forEach((s, i) => {
  for (let a = 0; a < 3; a++) {
    const v = P[3 * s + a]; lo[a] = Math.min(lo[a], v); hi[a] = Math.max(hi[a], v);
    buf.writeInt16LE(Math.round(v * 18000), (3 * i + a) * 2);
    buf.writeInt8(Math.round(clamp(NRM[3 * s + a], -1, 1) * 127), n * 6 + 3 * i + a);
  }
  buf.writeUInt8(ZN[s] < 0 ? 255 : ZN[s], n * 9 + i);
});
const per = ZONES.map((z, i) => z + ' ' + ZN.filter((v) => v === i).length).join(', ');
fs.writeFileSync(OUT, '/* Generated by tools/build_body.js: the dotted figure. Do not edit by hand. */\n'
  + 'const BODY = ' + JSON.stringify({ n, scale: 18000, zones: ZONES, d: buf.toString('base64') }) + ';\n');
console.log('points', n, '| x', lo[0].toFixed(3), hi[0].toFixed(3), '| y', lo[1].toFixed(3), hi[1].toFixed(3), '| z', lo[2].toFixed(3), hi[2].toFixed(3));
console.log(per);
console.log('written', OUT, Math.round(fs.statSync(OUT).size / 1024), 'KB');
