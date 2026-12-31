#!/usr/bin/env python3
"""Turns the drawn sheets of chapter 1 into surfaces: plaster grain, raised gold leaf, canvas seams. Also makes sand and the sea outside.

python3 finish.py <folder with *-c.png and *-m.png> [name ...]     writes assets/surfaces/arrivals/arr-<name>.{c,n,o}.avif
Rows run from bottom to top, like in make.py.
"""
import sys, os
import numpy as np
from PIL import Image, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../../assets/surfaces/arrivals'); SRC = sys.argv[1]; os.makedirs(OUT, exist_ok=True); Image.MAX_IMAGE_PIXELS = None
def noise(w, h, cells, seed):
    """soft noise that repeats"""
    r = np.random.default_rng(seed); cw, ch = cells; g = np.pad(r.random((ch, cw)).astype(np.float32), 2, mode='wrap'); k = Image.fromarray(g).resize((int(w * (cw + 4) / cw), int(h * (ch + 4) / ch)), Image.BICUBIC); x, y = int(2 * w / cw), int(2 * h / ch); return np.asarray(k)[y:y + h, x:x + w]
def normal(hgt, k): dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * k; dy = (np.roll(hgt, -1, 0) - np.roll(hgt, 1, 0)) * k; n = np.dstack([-dx, dy, np.ones_like(dx)]); return n / np.linalg.norm(n, axis=2, keepdims=True)
def save(name, c, n, o, q=(62, 60, 50)):
    t = 0
    for k, a, qq in (('c', c, q[0]), ('n', n * .5 + .5, q[1]), ('o', o, q[2])):
        im = Image.fromarray((np.clip(a[::-1], 0, 1) * 255 + .5).astype(np.uint8)); p = f'{OUT}/arr-{name}.{k}.avif'; im.save(p, quality=qq, subsampling='4:4:4' if k != 'c' else '4:2:0', speed=6); t += os.path.getsize(p)
    lin = (np.clip(c, 0, 1) ** 2.2).reshape(-1, 3).mean(0); print(f'{name:8} {c.shape[1]}x{c.shape[0]} {t // 1024} KB, mean color {lin.round(3).tolist()}', flush=True)
def sheet(name, grain, gloss, relief=1.2, small=2):
    c = np.asarray(Image.open(f'{SRC}/{name}-c.png').convert('RGB'), np.float32) / 255; m = np.asarray(Image.open(f'{SRC}/{name}-m.png').convert('L'), np.float32) / 255; h, w = m.shape
    f = noise(w, h, (w // 3, h // 3), 1) * .5 + noise(w, h, (w // 9, h // 9), 2) * .3 + noise(w, h, (w // 60, h // 60), 3) * .45; f = f - f.mean()
    a = 1 + f[..., None] * grain * (1 - m[..., None]); c = np.clip(c * a, 0, 1)
    ww, hh = w // small, h // small; ms = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).resize((ww, hh), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.8)), np.float32) / 255; fs = np.asarray(Image.fromarray(f).resize((ww, hh), Image.BILINEAR))
    n = normal(ms * relief + fs * .5 * (1 - ms), 1.0); o = np.dstack([np.ones_like(ms), (gloss(ww, hh) if callable(gloss) else gloss) * (1 - ms) + ms * .74 + fs * .12, ms ** .7])
    save(name, c, n, o)
def murals(): sheet('mural', .30, .34)
def prints():
    def g(w, h): a = np.full((h, w), .32, np.float32); a[:h // 4, :w // 4] = .82; a[h // 4:h // 2, :w // 2] = .6; a[h // 2:h * 3 // 4] = .55; return a
    sheet('print', .10, g, 1.0)
def horizon():
    c = np.asarray(Image.open(f'{SRC}/horizon-c.png').convert('RGB'), np.float32) / 255; h, w = c.shape[:2]
    f = noise(w, h, (w // 3, h // 3), 1) * .5 + noise(w, h, (w // 24, h // 14), 4) * .4 + noise(w, h, (w // 300, h // 200), 5) * .5; f -= f.mean(); c = np.clip(c * (1 + f[..., None] * .22), 0, 1)
    # canvas in lengths of 3.2 m, sewn together, a little dirty along the seams
    x = np.arange(w) / w * 24 % 1; seam = np.exp(-(np.minimum(x, 1 - x) * w / 24 / 5) ** 2); c *= 1 - seam[None, :, None] * .22
    ww, hh = w // 4, h // 4; fs = np.asarray(Image.fromarray(f).resize((ww, hh), Image.BILINEAR)); xs = np.arange(ww) / ww * 24 % 1; sm = np.exp(-(np.minimum(xs, 1 - xs) * ww / 24 / 1.6) ** 2); fold = np.sin(np.arange(ww) / ww * 2 * np.pi * 96) * .35
    save('horizon', c, normal(fs * .9 + sm[None] * .9 + fold[None], .8), np.dstack([np.ones((hh, ww)), .22 + fs * .2, np.zeros((hh, ww))]))
def sand():
    s = 2048; y, x = np.mgrid[0:s, 0:s] / s * 2 * np.pi; wob = (noise(s, s, (5, 5), 7) - .5) * 5 + (noise(s, s, (17, 17), 8) - .5) * 1.6; ph = y * 26 + x * 3 + wob * 2.2; amp = .35 + .65 * noise(s, s, (6, 6), 9)
    r = (np.sin(ph) * .5 + .5) ** 1.6 * amp; g1 = noise(s, s, (1024, 1024), 10); g2 = np.random.default_rng(11).random((s, s)).astype(np.float32); big = noise(s, s, (9, 9), 12); H = r * 5.5 + big * 14 + g1 * .9 + g2 * .4
    c = np.array([.90, .74, .50]) * (0.80 + .16 * r + .16 * (big - .5) + .16 * (g1 - .5) + .12 * (g2 - .5))[..., None]; sh = g2 > .9993; c[sh] = [.97, .93, .86]; dk = (g2 < .0016); c[dk] *= .55; save('sand', np.clip(c, 0, 1), normal(H, .55), np.dstack([.82 + .18 * r, .16 + .10 * g2, np.zeros((s, s))]))
def sea():
    s = 1024; v = np.linspace(1, 0, s)[:, None] * np.ones((1, s)); u = np.linspace(0, 1, s)[None] * np.ones((s, 1)); col = lambda t, st: np.dstack([np.interp(t, [p for p, _ in st], [q[k] for _, q in st]) for k in range(3)])
    c = col(v, [(0, (.004, .02, .05)), (.35, (.01, .07, .13)), (.7, (.03, .22, .31)), (1, (.17, .55, .62))]); ray = sum(np.clip(np.sin((u + (1 - v) * sl) * f * 6.283 + p), 0, 1) ** 3 * a for f, p, sl, a in ((3, 1, .35, .5), (7, 2, .3, .35), (11, 4, .4, .3))); c = c * (1 + (ray * v ** 1.6)[..., None] * .9) + (noise(s, s, (90, 90), 3)[..., None] - .5) * .006
    c = np.clip(c, 0, 1) ** (1 / 1.4); z = np.zeros((64, 64)); save('sea', c, np.dstack([z, z, z + 1]), np.dstack([z + 1, z + .1, z]), (70, 60, 50))
J = {'mural': murals, 'print': prints, 'horizon': horizon, 'sand': sand, 'sea': sea}
for k in sys.argv[2:] or J: J[k]()
