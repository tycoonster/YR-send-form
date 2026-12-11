"""Turn the studio's tattoo photos into the layers the concept demos need.

For each photo: an ink alpha layer (how dark the ink is over the skin), a draw-order
map (when each ink pixel gets tattooed, following the real strokes), the needle path,
and a clean-skin version of the photo with the tattoo painted out.

Usage: python3 -I build_assets.py <photo-dir> <out-dir> [name ...]
"""
import io
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

SRC, OUT = sys.argv[1], sys.argv[2]
ONLY = sys.argv[3:]
os.makedirs(OUT, exist_ok=True)

PIECES = {
    'mom': dict(
        file='2021_06_193851545_119559463642472_7340069066867958238_n.jpg', mode='line', up=2,
        limb=[(212, 196), (240, 174), (300, 144), (400, 98), (428, 300), (462, 470), (530, 625), (235, 625), (222, 400)],
        roi=[(238, 184), (399, 184), (403, 300), (408, 396), (352, 404), (346, 410), (300, 410), (238, 392)],
        erase=[[(268, 425), (345, 411), (440, 392), (446, 452), (300, 504), (268, 502)]],
        seed=(285, 196), clean=True),
    'vase': dict(
        file='2021_06_193363407_327786765418264_1733690583568988188_n.jpg', mode='line', up=2,
        limb=[(236, 10), (388, 10), (396, 240), (402, 320), (414, 400), (432, 480), (476, 630), (248, 630), (232, 330)],
        roi=[(262, 210), (391, 210), (397, 320), (409, 432), (262, 432)],
        erase=[], seed=(300, 222), clean=True),
    'rose': dict(
        file='2021_06_195112619_358258849164462_1556353080764580293_n.jpg', mode='shade', up=2,
        limb=[(238, 5), (462, 5), (440, 300), (418, 470), (250, 470), (236, 250)],
        roi=[(262, 118), (422, 118), (426, 300), (376, 318), (366, 428), (296, 428), (262, 330)],
        erase=[], seed=(340, 130), clean=True),
    'botanical': dict(
        file='2021_06_4.jpg', mode='shade', up=1,
        limb=[(40, 25), (470, 12), (585, 80), (598, 480), (540, 628), (40, 628)],
        roi=[(100, 30), (465, 30), (580, 330), (572, 480), (505, 626), (100, 626)],
        erase=[], seed=(345, 45), clean=True),
    'profile': dict(
        file='2021_06_5.jpg', mode='line', up=2,
        limb=[(262, 225), (425, 225), (425, 455), (262, 455)],
        roi=[(266, 240), (412, 240), (412, 440), (266, 440)],
        erase=[], seed=(330, 250), clean=False),
    'lotus': dict(
        file='2021_06_7.jpg', mode='shade', up=1,
        limb=[(240, 40), (465, 40), (474, 300), (476, 420), (462, 590), (330, 600), (250, 520), (236, 300)],
        roi=[(246, 50), (460, 50), (468, 300), (470, 392), (463, 402), (444, 586), (334, 594), (256, 514), (242, 300)],
        erase=[], seed=(360, 60), clean=False),
    # Large shaded pieces. They are not traced (no needle order); instead each pixel is
    # labelled with the part it belongs to, so the parts can move on their own.
    'turtle': dict(
        file='2021_06_8.jpg', mode='shade', up=1, wide=True, trace=False,
        limb=[(180, 2), (560, 2), (592, 120), (588, 220), (572, 300), (548, 364), (534, 392), (517, 416), (505, 438), (491, 482),
              (482, 527), (475, 573), (468, 612), (466, 638),
              (40, 638), (55, 520), (62, 440), (66, 390), (73, 340), (80, 275), (91, 215), (109, 170), (132, 115), (161, 62), (178, 24)],
        roi=[(180, 22), (420, 28), (440, 75), (505, 76), (535, 100), (553, 138), (571, 168), (573, 200), (571, 232), (566, 262),
             (564, 300), (563, 322), (555, 345), (546, 366), (529, 391), (515, 415), (503, 437), (489, 482), (480, 527), (473, 573),
             (466, 604), (330, 562), (300, 545), (200, 522), (120, 522), (64, 500),
             (62, 440), (68, 390), (75, 340), (82, 275), (93, 215), (111, 170), (134, 115), (163, 62)],
        erase=[], seed=(380, 300), clean=True,
        # manta ray, turtle, seahorse (with its curled tail tip)
        parts=[[(150, 250)], [(380, 300), (246, 60), (240, 120), (236, 200)], [(510, 230), (505, 392)]],
        # where two animals touch, a cut keeps them apart
        cuts=[[(243, 30), (233, 58), (229, 90), (226, 130), (224, 180), (224, 236), (219, 275), (216, 294), (219, 320)],
              [(493, 341), (488, 357), (486, 366), (484.5, 374), (483, 382), (481.5, 391), (476, 403), (470, 414)]]),
    'phoenix': dict(
        file='2021_06_194784627_921795651724447_2203350201946026052_n.jpg', mode='shade', up=1, wide=True, trace=False,
        limb=[(0, 0), (300, 0), (378, 40), (448, 85), (488, 130), (502, 180), (508, 240), (470, 285), (425, 360), (398, 400),
              (388, 450), (368, 540), (372, 600), (380, 638), (0, 638)],
        roi=[(262, 18), (340, 18), (350, 58), (418, 60), (428, 118), (414, 214), (402, 300), (394, 368), (388, 442), (362, 472),
             (348, 538), (302, 538), (262, 482), (212, 432), (178, 418), (180, 384), (198, 326), (224, 276), (238, 232), (226, 150), (232, 92)],
        erase=[], seed=(330, 250), clean=True, parts=[[(330, 250)]]),
}


def box1d(a, r, axis):
    pad = [(0, 0)] * a.ndim
    pad[axis] = (r + 1, r)
    c = np.cumsum(np.pad(a, pad, mode='edge'), axis=axis, dtype=np.float64)
    n = a.shape[axis]
    return (np.take(c, np.arange(2 * r + 1, 2 * r + 1 + n), axis=axis) - np.take(c, np.arange(0, n), axis=axis)) / (2 * r + 1)


def gauss(a, sigma):
    a = a.astype(np.float64)
    if sigma < 0.8:
        return a
    r = max(1, int(round((np.sqrt(12 * sigma * sigma / 3 + 1) - 1) / 2)))
    for _ in range(3):
        a = box1d(box1d(a, r, 0), r, 1)
    return a


def poly_mask(shape, pts):
    im = Image.new('L', (shape[1], shape[0]), 0)
    ImageDraw.Draw(im).polygon(pts, fill=255)
    return np.asarray(im) > 0


def dilate(m, n=1):
    m = m.copy()
    for _ in range(n):
        p = np.pad(m, 1)
        m = p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:] | p[:-2, :-2] | p[:-2, 2:] | p[2:, :-2] | p[2:, 2:]
    return m


def thin(B):
    """Zhang-Suen thinning."""
    B = B.astype(np.uint8).copy()
    B[0, :] = B[-1, :] = 0
    B[:, 0] = B[:, -1] = 0
    while True:
        changed = False
        for step in (0, 1):
            P = np.pad(B, 1)
            p2, p3, p4, p5 = P[:-2, 1:-1], P[:-2, 2:], P[1:-1, 2:], P[2:, 2:]
            p6, p7, p8, p9 = P[2:, 1:-1], P[2:, :-2], P[1:-1, :-2], P[:-2, :-2]
            nb = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9
            seq = [p2, p3, p4, p5, p6, p7, p8, p9, p2]
            A = sum(((seq[i] == 0) & (seq[i + 1] == 1)).astype(np.uint8) for i in range(8))
            if step == 0:
                c = (p2 * p4 * p6 == 0) & (p4 * p6 * p8 == 0)
            else:
                c = (p2 * p4 * p8 == 0) & (p2 * p6 * p8 == 0)
            rem = (B == 1) & (nb >= 2) & (nb <= 6) & (A == 1) & c
            if rem.any():
                B[rem] = 0
                changed = True
        if not changed:
            return B.astype(bool)


def trace(skel, seed):
    """Order skeleton pixels the way a needle would travel: stroke by stroke, nearest stroke next."""
    H, W = skel.shape
    ys, xs = np.nonzero(skel)
    N = len(ys)
    idx = -np.ones((H, W), np.int32)
    idx[ys, xs] = np.arange(N)
    P = np.pad(skel.astype(np.uint8), 1)
    deg = (P[:-2, 1:-1] + P[2:, 1:-1] + P[1:-1, :-2] + P[1:-1, 2:] + P[:-2, :-2] + P[:-2, 2:] + P[2:, :-2] + P[2:, 2:])[ys, xs]
    visited = np.zeros(N, bool)
    offs = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]

    def nbrs(i):
        y, x = ys[i], xs[i]
        out = []
        for dy, dx in offs:
            yy, xx = y + dy, x + dx
            if 0 <= yy < H and 0 <= xx < W:
                j = idx[yy, xx]
                if j >= 0 and not visited[j]:
                    out.append((j, dy, dx))
        return out

    def nearest(y, x):
        un = np.nonzero(~visited)[0]
        d = (ys[un] - y) ** 2 + (xs[un] - x) ** 2
        k = int(np.argmin(d))
        ends = deg[un] <= 1
        if ends.any():
            de = np.where(ends, d, 1e12)
            ke = int(np.argmin(de))
            if de[ke] <= d[k] * 6 + 90:
                k = ke
        return int(un[k])

    order, breaks = [], [0]
    cur = nearest(seed[1], seed[0])
    stack, prev = [], (0, 0)
    left = N
    while left > 0:
        visited[cur] = True
        order.append(cur)
        left -= 1
        if left == 0:
            break
        nb = nbrs(cur)
        if nb:
            best = max(nb, key=lambda t: t[1] * prev[0] + t[2] * prev[1] - 0.05 * (abs(t[1]) + abs(t[2])))
            if len(nb) > 1:
                stack.append(cur)
            prev = (best[1], best[2])
            cur = best[0]
            continue
        nxt = None
        while stack:
            s = stack[-1]
            nb = nbrs(s)
            if nb:
                nxt, prev = nb[0][0], (nb[0][1], nb[0][2])
                if len(nb) <= 1:
                    stack.pop()
                break
            stack.pop()
        if nxt is None:
            nxt = nearest(ys[cur], xs[cur])
            prev = (0, 0)
        breaks.append(len(order))
        cur = nxt
    o = np.array(order)
    return ys[o], xs[o], breaks


def spread(T, allow, iters):
    """Give every allowed pixel the draw time of the nearest timed pixel."""
    T = T.copy()
    for _ in range(iters):
        unk = (T < 0) & allow
        if not unk.any():
            break
        P = np.pad(T, 1, constant_values=-1)
        best = np.full(T.shape, -1.0)
        for sl in ((slice(None, -2), slice(1, -1)), (slice(2, None), slice(1, -1)), (slice(1, -1), slice(None, -2)), (slice(1, -1), slice(2, None)),
                   (slice(None, -2), slice(None, -2)), (slice(None, -2), slice(2, None)), (slice(2, None), slice(None, -2)), (slice(2, None), slice(2, None))):
            best = np.maximum(best, P[sl])
        T = np.where(unk & (best >= 0), best, T)
    return T


def skin_lum(L, w, sigs=(13, 26, 52, 104)):
    """Skin brightness under the ink: a blur of skin-only pixels. Where a large tattoo leaves no skin
    nearby, fall back to wider and wider blurs."""
    S = np.zeros_like(L)
    done = np.zeros(L.shape, bool)
    for s in sigs:
        den = gauss(w, s)
        f = gauss(L * w, s) / np.maximum(den, 1e-4)
        take = ~done & (den > 0.2)
        S[take] = f[take]
        done |= take
    if not done.all():
        s = sigs[-1] * 2
        f = gauss(L * w, s) / np.maximum(gauss(w, s), 1e-4)
        S[~done] = f[~done]
    return S


def label_parts(a, parts, cuts, off):
    """Label every pixel with the part (1..n) it belongs to: flood each part from its seeds through
    connected ink, then give every other pixel the label of the nearest part. A cut is a line the
    flood may not cross, for places where two parts touch."""
    x0, y0 = off
    ink = a > 0.12
    if cuts:
        im = Image.new('L', (a.shape[1], a.shape[0]), 0)
        for c in cuts:
            ImageDraw.Draw(im).line([(x - x0, y - y0) for x, y in c], fill=255, width=3)
        ink &= ~(np.asarray(im) > 0)
    lab = np.zeros(a.shape, np.uint8)
    ys, xs = np.nonzero(ink)
    for k, seeds in enumerate(parts, 1):
        for sx, sy in seeds:
            j = int(np.argmin((xs - (sx - x0)) ** 2 + (ys - (sy - y0)) ** 2))
            lab[ys[j], xs[j]] = k
    for _ in range(4000):                       # flood through connected ink
        P = np.pad(lab, 1)
        nb = np.maximum.reduce([P[:-2, 1:-1], P[2:, 1:-1], P[1:-1, :-2], P[1:-1, 2:], P[:-2, :-2], P[:-2, 2:], P[2:, :-2], P[2:, 2:]])
        new = np.where((lab == 0) & ink, nb, lab)
        if (new == lab).all():
            break
        lab = new
    for _ in range(4000):                       # everything else: nearest part
        if lab.all():
            break
        P = np.pad(lab, 1)
        nb = np.maximum.reduce([P[:-2, 1:-1], P[2:, 1:-1], P[1:-1, :-2], P[1:-1, 2:]])
        lab = np.where(lab == 0, nb, lab)
    return lab


def inpaint(rgb, limb, mask):
    """The photo with the masked pixels replaced by skin: colour from the clean skin around,
    grain borrowed from clean skin nearby."""
    H, W = mask.shape
    soft = np.clip(gauss(mask.astype(np.float64), 1.0) * 1.6, 0, 1)
    clean_w = (limb & ~dilate(mask, 2)).astype(np.float64)
    out = rgb.copy()
    rng = np.random.default_rng(7)
    for ch in range(3):
        C = rgb[:, :, ch]
        fill = np.zeros((H, W))
        done = np.zeros((H, W), bool)
        for s in (5, 9, 16, 30, 55):
            den = gauss(clean_w, s)
            f = gauss(C * clean_w, s) / np.maximum(den, 1e-4)
            take = ~done & (den > 0.22)
            fill[take] = f[take]
            done |= take
        fill[~done] = gauss(C * clean_w, 90)[~done] / np.maximum(gauss(clean_w, 90)[~done], 1e-4)
        fill = np.where(mask, gauss(fill, 2.0), fill)
        # put skin grain back, borrowed from clean skin nearby
        res = C - gauss(C, 1.6)
        grain = np.zeros((H, W))
        got = np.zeros((H, W), bool)
        for dy, dx in ((0, 22), (0, -22), (26, 0), (-26, 0), (40, 40), (-40, 40), (0, 70), (0, -70), (80, 0), (-80, 0), (0, 130), (0, -130), (140, 0), (-140, 0)):
            srcok = np.roll(clean_w > 0, (dy, dx), (0, 1))
            r2 = np.roll(res, (dy, dx), (0, 1))
            take = mask & ~got & srcok
            grain[take] = r2[take]
            got |= take
        grain[mask & ~got] = rng.normal(0, res[clean_w > 0].std(), int((mask & ~got).sum()))
        out[:, :, ch] = C * (1 - soft) + (fill + grain) * soft
    return out


def process(name, cfg):
    im = Image.open(os.path.join(SRC, cfg['file'])).convert('RGB')
    rgb = np.asarray(im).astype(np.float64)
    H, W = rgb.shape[:2]
    L = rgb @ np.array([0.299, 0.587, 0.114])
    limb = poly_mask((H, W), cfg['limb'])
    roi = poly_mask((H, W), cfg['roi'])
    er = np.zeros((H, W), bool)
    for p in cfg['erase']:
        er |= poly_mask((H, W), p)
    er &= ~roi

    # skin luminance without the ink: blur only pixels that look like skin, twice
    sig = 13
    if cfg.get('wide'):
        # a big dark piece: start from pixels about as bright as the skin outside it
        base = np.median(L[limb & ~roi])
        w = (limb & (L > base - 26)).astype(np.float64)
        S = skin_lum(L, w)
        for thr in (12, 9):
            w = (limb & (L > S - thr)).astype(np.float64)
            S = skin_lum(L, w)
    else:
        w = limb.astype(np.float64)
        S = gauss(L * w, sig) / np.maximum(gauss(w, sig), 1e-3)
        for thr in (9, 7):
            w = (limb & (L > S - thr)).astype(np.float64)
            S = gauss(L * w, sig) / np.maximum(gauss(w, sig), 1e-3)
    d = (S - L) * (roi | er)
    noise = np.percentile((S - L)[limb & ~dilate((S - L) > 9, 3)], 97)
    lo = max(4.0, noise * 1.15)
    hi = max(lo + 12, np.percentile(d[roi & (d > lo)], 96))
    a_all = np.clip((d - lo) / (hi - lo), 0, 1)
    LUM = np.array([0.299, 0.587, 0.114])
    cleaned = None
    if cfg.get('wide'):
        # keep every bit of shading: paint the skin back first, then read the ink as whatever
        # darkens the photo relative to that skin. Skin + ink then gives back the photo.
        inkpix = rgb[roi & (a_all > 0.85)]
        ink_rgb = [int(v) for v in np.percentile(inkpix, 35, axis=0)] if len(inkpix) else [38, 36, 42]
        mask = dilate(a_all > 0.03, 2)
        mask = ~dilate(~dilate(mask, 8), 8) & roi      # close small gaps, so the skin under the piece is one even patch
        cleaned = inpaint(rgb, limb, mask)
        FL = cleaned @ LUM
        a_all = np.clip((FL - L - 2.0) / np.maximum(FL - float(np.array(ink_rgb) @ LUM), 40.0), 0, 1) * mask
        a = a_all * roi
    else:
        # drop specks: keep pixels attached to something clearly inked
        strong = dilate(gauss(a_all, 0.9) > 0.16, 1)
        a_all = a_all * strong
        a = a_all * roi
        inkpix = rgb[roi & (a > 0.85)]
        ink_rgb = [int(v) for v in np.percentile(inkpix, 35, axis=0)] if len(inkpix) else [38, 36, 42]

    ys, xs = np.nonzero(a > 0.02)
    x0, x1, y0, y1 = max(0, xs.min() - 3), min(W, xs.max() + 4), max(0, ys.min() - 3), min(H, ys.max() + 4)
    crop = a[y0:y1, x0:x1]
    up = cfg['up']
    if up > 1:
        big = Image.fromarray((crop * 255).astype(np.uint8)).resize((crop.shape[1] * up, crop.shape[0] * up), Image.BICUBIC)
        crop = np.asarray(big).astype(np.float64) / 255
        crop = np.clip((crop - 0.10) / 0.78, 0, 1)
    h, wd = crop.shape

    line_thr = 0.30 if cfg['mode'] == 'line' else 0.50
    dark = crop >= line_thr
    support = crop > 0.02
    traced = cfg.get('trace', True)
    if traced:
        skel = thin(dark)
        sy, sx, breaks = trace(skel, ((cfg['seed'][0] - x0) * up, (cfg['seed'][1] - y0) * up))
    else:
        skel = np.zeros_like(dark)
        sy = sx = np.zeros(0, int)
        breaks = [0]
    n = len(sy)
    T = np.full((h, wd), -1.0)
    T[sy, sx] = np.arange(n) / max(1, n - 1)
    if not traced:
        split = 1.0
    elif cfg['mode'] == 'line':
        T = spread(T, support, 60)
        T = spread(T, np.ones_like(support), 30)
        split = 1.0
    else:
        near = dilate(dark, 2 * up) & support
        T1 = spread(T, near, 40)
        T2 = spread(T1, support, 120)
        T2 = spread(T2, np.ones_like(support), 30)
        split = 0.58
        T = np.where(T1 >= 0, T1 * split, split + (1 - split) * T2)
    T = np.where(support, np.clip(T, 0, 1), 1.0)

    t16 = np.round(T * 65535).astype(np.uint32)
    mp = np.dstack([(t16 >> 8).astype(np.uint8), (t16 & 255).astype(np.uint8), np.round(crop * 255).astype(np.uint8)])
    if not traced:
        # no draw order: the red channel holds the part number instead (1..n, times 80)
        lab = label_parts(crop, cfg['parts'], cfg.get('cuts'), (x0, y0))
        mp[:, :, 0] = lab * 80
        mp[:, :, 1] = 0
    Image.fromarray(mp, 'RGB').save(os.path.join(OUT, f'{name}_map.png'), optimize=True)

    step = 3 if n < 9000 else 6
    pts = [[int(sx[i]), int(sy[i])] for i in range(0, n, step)]
    brk = sorted(set(b // step for b in breaks))
    seglen = float(np.sum(np.hypot(np.diff(sx.astype(float)), np.diff(sy.astype(float))) * (np.hypot(np.diff(sx.astype(float)), np.diff(sy.astype(float))) < 2.5))) / up
    meta = dict(name=name, mode=cfg['mode'], x=int(x0), y=int(y0), w=int(x1 - x0), h=int(y1 - y0), up=up, split=split,
                ink=ink_rgb, strokes=len(breaks), length=round(seglen), step=step, pts=pts, brk=brk)
    if not traced:
        meta['parts'] = len(cfg['parts'])

    if cfg['clean']:
        out = cleaned if cleaned is not None else inpaint(rgb, limb, dilate((a_all > 0.04), 2))
        Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).save(os.path.join(OUT, f'{name}_clean.jpg'), quality=84, optimize=True)

        # proof sheet: original | clean | clean + ink layer
        ci = np.clip(out, 0, 255)
        aa = a[:, :, None]
        rec = ci * (1 - aa) + np.array(ink_rgb)[None, None, :] * aa
        sheet = np.hstack([rgb, ci, rec]).astype(np.uint8)
        Image.fromarray(sheet).save(os.path.join(OUT, f'_proof_{name}.jpg'), quality=88)

    # time map proof (for untraced pieces: one colour per part)
    if traced:
        hue = (T * 255).astype(np.uint8)
        pv = np.dstack([hue, 255 - hue, np.full_like(hue, 160)]).astype(np.float64)
    else:
        pal = np.array([(200, 200, 200), (210, 60, 40), (30, 110, 200), (20, 150, 90), (160, 60, 170)], np.float64)
        pv = pal[np.minimum(lab, 4)]
    pv = 255 - (255 - pv) * crop[:, :, None]
    pv[skel] = (0, 0, 0)
    Image.fromarray(pv.astype(np.uint8)).save(os.path.join(OUT, f'_time_{name}.png'))
    json.dump(meta, open(os.path.join(OUT, f'{name}.json'), 'w'))
    print(f"{name}: bbox {meta['x']},{meta['y']} {meta['w']}x{meta['h']} up{up} skeleton {n}px strokes {len(breaks)} "
          f"lo {lo:.1f} hi {hi:.1f} ink {ink_rgb} map {os.path.getsize(os.path.join(OUT, name + '_map.png')) // 1024}KB pts {len(pts)}")


for nm, cf in PIECES.items():
    if not ONLY or nm in ONLY:
        process(nm, cf)
