#!/usr/bin/env python3
"""Surfaces of the gardens in chapter 2: hedge, lawn, gravel and soil, drawn leaf by leaf and stone by stone.

python3 tools/surfaces/garden.py [name ...]
"""
import sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make as S
from make import Scan, sm
S.OUT = os.path.join(S.OUT, 'orchard'); N = 2048; rng = np.random.default_rng(2)

def empty():
    s = Scan.__new__(Scan); s.c = np.zeros((N, N, 3), np.float32); s.n = np.zeros((N, N, 2), np.float32)
    for k in ('g', 'm', 'h', 'ao'): setattr(s, k, np.zeros((N, N), np.float32))
    return s

def stamp(s, count, L, W, colors, tilt, layers, shape, rib=True, gloss=.4, dirs=None):
    """Lays leaves over each other, from deep to high. L and W: length and width in pixels."""
    R = int(L[1] * .62) + 2; yy, xx = np.mgrid[-R:R + 1, -R:R + 1].astype(np.float32)
    for i in range(count):
        t = i / count; a = rng.uniform(0, np.pi * 2) if dirs is None else dirs(i); l = rng.uniform(*L); w = rng.uniform(*W); ca, sa = np.cos(a), np.sin(a)
        u = (xx * ca + yy * sa) / l + .5; v = (-xx * sa + yy * ca) / w; half = shape(np.clip(u, 0, 1)); m = (u > 0) & (u < 1) & (np.abs(v) < half)
        if not m.any(): continue
        cx, cy = rng.integers(0, N, 2); Y, X = np.nonzero(m); py = (Y + cy - R) % N; px = (X + cx - R) % N; uu, vv = u[m], v[m] / np.maximum(half[m], 1e-3)
        tx, ty = rng.normal(0, tilt, 2); c = colors[rng.integers(len(colors))] * rng.uniform(.75, 1.25); d = .16 + .84 * t ** 1.4
        fold = np.sign(vv) * .28 * (1 - np.abs(vv)) + vv * .35 if rib else vv * .6  # both halves rise from the middle line
        s.n[py, px, 0] = tx - sa * fold; s.n[py, px, 1] = -(ty + ca * fold)
        k = np.where(np.abs(vv) < .1, 1.45, 1.) if rib else 1.; vein = 1 + .1 * np.sin((uu * 9 + np.abs(vv) * 2.2) * np.pi * 2) if rib else 1.
        s.c[py, px] = c * (d * k * vein * (.8 + .3 * uu))[:, None] if rib else c * (d * (.5 + .7 * uu))[:, None]
        s.g[py, px] = gloss * rng.uniform(.8, 1.2); s.h[py, px] = t; s.ao[py, px] = .25 + .75 * t ** .8
    return s

def hedge():
    s = empty(); s.c[:] = (.004, .007, .003); s.ao[:] = .2; s.g[:] = .1
    col = np.array([[.05, .14, .022], [.036, .11, .02], [.075, .18, .03], [.028, .085, .022], [.12, .24, .04]], np.float32)
    return stamp(s, 26000, (46, 78), (17, 27), col, .33, 6, lambda u: np.sin(np.pi * u ** .85) ** .8, gloss=.5)

def lawn():
    s = empty(); s.c[:] = (.016, .02, .006); s.ao[:] = .35; s.g[:] = .08
    col = np.array([[.075, .17, .024], [.055, .14, .022], [.1, .2, .034], [.13, .19, .05], [.045, .115, .02]], np.float32)
    s = stamp(s, 90000, (40, 86), (4, 7.5), col, .3, 6, lambda u: (1 - u) ** .45 * np.minimum(1, u * 6 + .5), rib=False, gloss=.22)
    # stripes of the mower
    u, _ = S.grid(); k = .86 + .28 * sm(.23, .27, np.abs((u % 1) - .5)); s.c *= k[..., None]; return s

def stones(s, count, size, colors, layers=.0, gloss=.3, flat=.55):
    """Rounded stones, the small ones first."""
    for i in range(count):
        t = i / count; r = size[0] + (size[1] - size[0]) * rng.random() ** 2.2; e = rng.uniform(.62, 1); R = int(r) + 2; yy, xx = np.mgrid[-R:R + 1, -R:R + 1].astype(np.float32); a = rng.uniform(0, np.pi); ca, sa = np.cos(a), np.sin(a)
        u = (xx * ca + yy * sa) / r; v = (-xx * sa + yy * ca) / (r * e); w = np.arctan2(v, u); q = np.hypot(u, v) * (1 + .07 * np.sin(w * 3 + a * 9) + .05 * np.sin(w * 5 + a * 4)); m = q < 1
        Y, X = np.nonzero(m); cx, cy = rng.integers(0, N, 2); py, px = (Y + cy - R) % N, (X + cx - R) % N; qq = q[m]; k = qq ** 2.5 * 1.3
        nx, ny = u[m] * ca - v[m] * sa, u[m] * sa + v[m] * ca; tx, ty = rng.normal(0, .12, 2)
        s.n[py, px, 0] = nx * k + tx; s.n[py, px, 1] = -ny * k + ty; c = colors[rng.integers(len(colors))] * rng.uniform(.7, 1.25); s.c[py, px] = c * (1 - .55 * qq ** 6)[:, None] * (.45 + .55 * t); s.g[py, px] = gloss * rng.uniform(.6, 1.3); s.h[py, px] = 1 - qq ** 2; s.ao[py, px] = (1 - .6 * qq ** 5) * (.5 + .5 * t)
    return s

def gravel():
    s = empty(); s.c[:] = (.09, .07, .05); s.ao[:] = .4; s.g[:] = .1
    return stones(s, 26000, (7, 26), np.array([[.5, .43, .33], [.42, .36, .29], [.58, .52, .43], [.36, .29, .22], [.5, .4, .28], [.3, .28, .26]], np.float32), gloss=.28)

def soil():
    s = empty(); s.c[:] = (.02, .012, .007); s.ao[:] = .5; s.g[:] = .08
    s = stones(s, 30000, (3, 17), np.array([[.062, .036, .02], [.045, .026, .015], [.08, .05, .028], [.035, .021, .013]], np.float32), gloss=.12)
    return stamp(s, 900, (20, 60), (3, 9), np.array([[.14, .09, .045], [.09, .06, .03], [.06, .1, .025]], np.float32), .3, 1, lambda u: np.sin(np.pi * u), gloss=.15)

if __name__ == '__main__':
    A = {'hedge': hedge, 'lawn': lawn, 'gravel': gravel, 'soil': soil}
    for n in sys.argv[1:] or A: S.save(n, A[n](), n in ('gravel', 'soil'))
