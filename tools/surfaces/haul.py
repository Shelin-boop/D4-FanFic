#!/usr/bin/env python3
"""Surface of chapter 8. python3 tools/surfaces/haul.py

moon: the ground outside the dome, old ice with scour marks, cracks, dust, stones and small craters. Calculated here, no scan. Writes assets/surfaces/haul/."""
import os, sys
from types import SimpleNamespace
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make as m
m.OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/surfaces/haul')
cl, sm, N = m.cl, m.sm, m.N

def field(power, lo, hi, seed, sx=1., sy=1.):
    """noise that repeats at the edges. sx, sy: stretched along one axis"""
    r = np.random.default_rng(seed); f = np.fft.rfft2(r.standard_normal((N, N))); k = np.hypot(np.fft.fftfreq(N)[:, None] * sy, np.fft.rfftfreq(N)[None] * sx) * N
    a = np.where((k >= lo) & (k <= hi), np.maximum(k, 1) ** -power, 0); x = np.fft.irfft2(f * a, s=(N, N)); return (x / x.std()).astype(np.float32)

def stamp(h, rng, count, lo, hi, shape):
    """adds small round shapes that go on at the opposite edge"""
    for _ in range(count):
        r = lo * (hi / lo) ** (rng.random() ** 2.6); R = int(r * 1.7) + 2; x, y = rng.integers(0, N, 2); a, b = np.mgrid[-R:R + 1, -R:R + 1].astype(np.float32); e = rng.uniform(.75, 1.3); t = rng.uniform(0, 3.14)
        u, v = a * np.cos(t) + b * np.sin(t), b * np.cos(t) - a * np.sin(t); d = np.hypot(u * e, v / e) / r
        iy, ix = (np.arange(-R, R + 1) + y) % N, (np.arange(-R, R + 1) + x) % N; h[np.ix_(iy, ix)] += shape(d) * r * rng.uniform(.6, 1.1)

def moon():
    rng = np.random.default_rng(8); base = field(2.1, 2, 300, 1); fine = field(1.1, 40, 900, 2); scour = field(1.5, 6, 700, 3, .22, 1.6)
    y, x = np.mgrid[0:N, 0:N]; a = y * 2 * np.pi / N; scour = scour[y, (x + 90 * np.sin(a) + 34 * np.sin(3 * a + 1)).astype(int) % N]  # not dead straight
    h = base * 9 + fine * .55 + scour * 1.7
    stamp(h, rng, 150, 9, 130, lambda d: np.where(d < 1, .16 * (d * d - 1) + .07, .07 * np.exp(-(d - 1) * 4)) * (1 - sm(1.35, 1.65, d)))  # craters
    w = field(2.4, 2, 40, 5); crack = np.maximum(sm(.975, 1, 1 - np.abs(w) * .55), .6 * sm(.98, 1, 1 - np.abs(field(2, 4, 90, 6)) * .5)) * sm(-.3, .9, field(2.2, 2, 14, 7)); h -= crack * 2.6
    st = np.zeros((N, N), np.float32); stamp(st, rng, 5200, 2, 17, lambda d: np.maximum(0, 1 - d ** 2.4) * .62); h += st
    dust = sm(-.1, 1.5, field(2.3, 2, 30, 9)) * (1 - crack); grain = field(.2, 300, 1000, 10); stone = sm(.4, 2.4, st)[..., None]; low = sm(-1.6, 1.4, base + .4 * scour)[..., None]
    c = np.array([.2, .245, .3]) + (np.array([.4, .455, .52]) - np.array([.2, .245, .3])) * low; c = c + (np.array([.3, .25, .21]) - c) * (dust * .55)[..., None]
    c = c + (np.array([.09, .2, .3]) - c) * (crack * .85)[..., None]; c = c + (np.array([.27, .3, .34]) - c) * stone * .7; c = c * (1 + .055 * grain + .07 * fine)[..., None]
    s = SimpleNamespace(c=c.astype(np.float32), n=np.zeros((N, N, 2), np.float32), m=np.zeros((N, N), np.float32)); s.c *= np.array([.36, .4, .47], np.float32); m.relief(s, h, 1.05)
    s.g = cl(.24 + .3 * crack + .1 * low[..., 0] - .08 * dust + .02 * grain).astype(np.float32); s.ao = cl(.82 + .1 * base - .3 * crack).astype(np.float32); return s

os.makedirs(m.OUT, exist_ok=True); m.save('moon', moon(), False)
