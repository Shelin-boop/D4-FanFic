#!/usr/bin/env python3
"""Surfaces of chapter 4. python3 tools/surfaces/cold.py <folder with scans>

ice: the scan st_marble_039 (ShareTextures, CC0) in new colors. brick: th_brick_wall_005 (Poly Haven, CC0).
snow: calculated here, no scan. Writes assets/surfaces/cold/."""
import os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make as m
m.OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/surfaces/cold')
cl, sm = m.cl, m.sm

def field(power, lo, hi, seed, n=m.N):
    """noise that repeats at the edges, with wavelengths between n/hi and n/lo pixels"""
    r = np.random.default_rng(seed); f = np.fft.rfft2(r.standard_normal((n, n))); k = np.hypot(np.fft.fftfreq(n)[:, None], np.fft.rfftfreq(n)[None]) * n
    a = np.where((k >= lo) & (k <= hi), np.maximum(k, 1) ** -power, 0); x = np.fft.irfft2(f * a, s=(n, n)); return (x / x.std()).astype(np.float32)

def ice():
    s = m.Scan('st_marble_039'); l = m.lum(s.c); l = cl((l - np.percentile(l, 2)) / (np.percentile(l, 99) - np.percentile(l, 2))) ** .72
    warm = cl((s.c[..., 0] - s.c[..., 2]) * 14); a, b, c = np.array([.012, .07, .11]), np.array([.13, .37, .47]), np.array([.72, .88, .93])
    t = l[..., None]; col = np.where(t < .55, a + (b - a) * (t / .55), b + (c - b) * ((t - .55) / .45)); w = np.maximum(warm, 0)[..., None]
    s.c = col * (1 - w) + np.array([.62, .8, .86]) * w # the veins become white cracks
    h = field(2.2, 2, 40, 3); m.relief(s, h, 9); m.relief(s, l, 3); s.n *= .9; s.g = cl(.9 - .3 * w[..., 0] - .12 * sm(.5, 1, l) + .02 * field(1, 30, 400, 5)); s.m[:] = 0; s.ao[:] = 1; return s

def snow():
    s = m.Scan('st_marble_039'); h = field(2.4, 2, 60, 1) + .16 * field(1.2, 60, 700, 2); d = cl(.5 + h * .16)
    s.c = np.array([.72, .8, .88]) * (.82 + .18 * d)[..., None]; s.n[:] = 0; m.relief(s, h, 14); m.relief(s, field(.4, 300, 1000, 4), .22)
    s.g = cl(.28 + .1 * d + .4 * (field(0, 300, 1000, 9) > 3.1)); s.m[:] = 0; s.ao = .7 + .3 * d; return s

def brick():
    s = m.Scan('th_brick_wall_005'); s.tint((.95, .86, .78), .18); s.c *= .85; s.n *= 1.15; s.m[:] = 0; s.g = cl(s.g * .8); soot = cl(.5 + .28 * field(2.4, 2, 12, 8)); s.c *= (.62 + .38 * soot)[..., None]; s.ao = .6 + .4 * sm(.1, .5, s.h); return s

os.makedirs(m.OUT, exist_ok=True)
for n, f in {'ice': ice, 'snow': snow, 'brick': brick}.items(): m.save(n, f(), n == 'snow')
