"""Snap a rough polyline over the long hair line of the "mom" piece to its ink layer.

Usage: python3 -I hair_line.py <assets-dir> <out.json>   (also writes a proof image next to it)
"""
import json, sys
import numpy as np
from PIL import Image, ImageDraw
AS, OUT = sys.argv[1:3]
m = json.load(open(f'{AS}/mom.json'))
mp = np.asarray(Image.open(f'{AS}/mom_map.png').convert('RGB')).astype(np.float32)
al = mp[:, :, 2]
up, X0, Y0 = m['up'], m['x'], m['y']
rough = [(271.7,211.3),(268.5,222.2),(265.9,235.2),(264.6,252.6),(263.7,270),(262.4,287.4),(261.1,302.6),(257.6,320),(253.3,335.2),(250.2,350.4),(248.9,361.3),(251.1,368.9)]
rx = np.array([(p[0]-X0)*up for p in rough]); ry = np.array([(p[1]-Y0)*up for p in rough])
pts = []
for y in range(int(ry[0]), int(ry[-1]) + 1):
    xc = np.interp(y, ry, rx)
    lo, hi = int(max(0, xc - 7)), int(min(al.shape[1], xc + 8))
    row = al[y, lo:hi]
    if row.max() < 40:
        continue
    w = np.clip(row - 30, 0, None)
    pts.append((lo + float((w * np.arange(len(row))).sum() / w.sum()), float(y)))
pts = np.array(pts)
print('rows', len(pts), 'of', int(ry[-1]) - int(ry[0]) + 1)
# smooth, then one point every 5 rows
k = 9
ker = np.ones(k) / k
xs = np.convolve(np.pad(pts[:, 0], k // 2, mode='edge'), ker, mode='valid')
sm = np.stack([xs, pts[:, 1]], 1)[::5]
photo = [[round(float(p[0]) / up + X0, 2), round(float(p[1]) / up + Y0, 2)] for p in sm]
json.dump(photo, open(OUT, 'w'))
print(len(photo), photo[:3], photo[-3:])
# proof: the ink layer x4 with the path in red
ink = Image.fromarray((255 - al).astype(np.uint8)).convert('RGB').resize((al.shape[1] * 3, al.shape[0] * 3), Image.LANCZOS)
d = ImageDraw.Draw(ink)
d.line([(p[0] * 3, p[1] * 3) for p in sm], fill=(255, 0, 0), width=2)
ink.save(OUT.replace('.json', '.png'))
print(ink.size)
