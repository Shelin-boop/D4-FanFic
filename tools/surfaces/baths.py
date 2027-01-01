#!/usr/bin/env python3
"""The four surfaces of the baths. Calculated, no pictures of other people needed.

python3 tools/surfaces/baths.py [name ...]
"""
import sys, os
sys.dont_write_bytecode = True
names = sys.argv[1:]; sys.argv = sys.argv[:1]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
import make
from make import N, cl, grid, relief, save, sm
make.OUT = os.path.join(make.OUT, 'baths')
rng = np.random.default_rng(1927)
U, V = grid()
fx = np.fft.fftfreq(N, 1 / N).astype(np.float32); FY, FX = np.meshgrid(fx, fx, indexing='ij')

class Blank:
    def __init__(s):
        s.c = np.zeros((N, N, 3), np.float32); s.n = np.zeros((N, N, 2), np.float32); s.g = np.full((N, N), .5, np.float32); s.m = np.zeros((N, N), np.float32); s.ao = np.ones((N, N), np.float32)

def noise(lo, hi, slope=1., ax=1., ay=1., clip=True):
    """repeating noise with waves between lo and hi per picture, 0 to 1; ax and ay stretch it"""
    f = np.hypot(FX * ax, FY * ay); a = np.where((f >= lo) & (f <= hi), 1 / np.maximum(f, .5) ** slope, 0)
    x = np.fft.ifft2(np.fft.fft2(rng.normal(size=(N, N))) * a).real; p = np.percentile(x, [1, 99]); x = (x - p[0]) / (p[1] - p[0]); return (cl(x) if clip else x).astype(np.float32)

def pieces(n, jitter=.05, turn=.05, gap=.09, vary=.05):
    """n by n small stones: row and column of each pixel, distance to the edge in stones, place inside the stone"""
    x, y = U * n, V * n; i, j = np.floor(x).astype(int) % n, np.floor(y).astype(int) % n; r = lambda a: ((rng.random((n, n)) - .5) * 2 * a)[j, i]
    px, py = x % 1 - .5 - r(jitter), y % 1 - .5 - r(jitter); a = r(turn); qx, qy = px * np.cos(a) - py * np.sin(a), px * np.sin(a) + py * np.cos(a)
    hx, hy = .5 - gap - abs(r(vary)), .5 - gap - abs(r(vary)); return i, j, np.minimum(hx - np.abs(qx), hy - np.abs(qy)), qx, qy

def ripples(k):
    """the net of light on the ground of a pool, k cells per side, 0 to 1"""
    p = (np.stack(np.meshgrid(np.arange(k), np.arange(k)), -1) + rng.random((k, k, 2))) / k; p = p.reshape(-1, 2)
    wx, wy = noise(1, 6, 1.6) - .5, noise(1, 6, 1.6) - .5; u, v = U + wx * .16, V + wy * .16; a = np.full((N, N), 9., np.float32); b = a.copy()
    for q in p:
        d = np.hypot((u - q[0] + .5) % 1 - .5, (v - q[1] + .5) % 1 - .5) * k; m = d < a; b = np.where(m, a, np.minimum(b, d)); a = np.where(m, d, a)
    return cl(1 - (b - a) / .42) ** 1.7

def mosaic():
    """pool mosaic: the net of light laid in small glass stones, a gold one here and there"""
    s = Blank(); n = 128; i, j, d, x, y = pieces(n, .045, .07, .07, .04); cell = lambda a: a[(np.arange(n) * N // n + N // n // 2)][:, (np.arange(n) * N // n + N // n // 2)][j, i]
    w = cell(ripples(7)); deep = cell(noise(1, 5, 1.2)); r = rng.random((n, n))[j, i]; r2 = rng.random((n, n))[j, i]
    stops = np.array([[.004, .040, .085], [.006, .095, .150], [.020, .220, .250], [.130, .480, .450], [.560, .800, .700]]); t = cl(.10 + .30 * deep + .62 * w + (r - .5) * .30) * 3.999; k = t.astype(int); f = (t - k)[..., None]
    c = stops[k] * (1 - f) + stops[np.minimum(k + 1, 4)] * f; c *= (.82 + .36 * r2)[..., None]; glass = noise(60, 500, .8)
    c *= (.88 + .24 * glass)[..., None]; gold = (rng.random((n, n)) < .012)[j, i]; c[gold] = np.array([.78, .50, .17]) * (.8 + .4 * glass[gold])[..., None]
    e = sm(-.01, .035, d); grout = np.array([.075, .17, .185]) * (.7 + .5 * noise(30, 700, .6))[..., None]; s.c = grout * (1 - e)[..., None] + c * e[..., None]
    s.m = np.where(gold, .9, 0) * e; s.g = (.80 + .14 * r2) * e + .22 * (1 - e); tx, ty = (rng.normal(size=(n, n)) * .035)[j, i], (rng.normal(size=(n, n)) * .035)[j, i]; s.n[..., 0] = tx * e; s.n[..., 1] = ty * e
    relief(s, sm(-.02, .12, d) + noise(80, 300, 1) * .10 * e, 1.6); s.ao = .55 + .45 * sm(-.03, .06, d); return s

def gold():
    """gold leaf under glass, laid by hand, so that every stone catches the light a little differently"""
    s = Blank(); n = 88; i, j, d, x, y = pieces(n, .06, .10, .055, .05); r, r2 = rng.random((n, n))[j, i], rng.random((n, n))[j, i]; leaf = noise(40, 600, .7)
    a, b, o = np.array([.86, .56, .19]), np.array([.62, .33, .085]), np.array([.93, .74, .40]); c = a * (1 - r[..., None]) + b * r[..., None]; pale = (r2 > .86)[..., None]; c = np.where(pale, o, c); c = c * (.78 + .30 * leaf + .10 * noise(1, 5))[..., None]
    worn = sm(.80, .92, noise(20, 200, .9)) * (r2 < .3); c = c * (1 - .75 * worn[..., None]) + np.array([.18, .05, .02]) * .75 * worn[..., None]
    e = sm(-.01, .04, d); s.c = np.array([.20, .13, .07]) * (.6 + .6 * noise(30, 700, .6))[..., None] * (1 - e)[..., None] + c * e[..., None]; s.m = e * (1 - .7 * worn)
    s.g = (.66 + .16 * r2 - .2 * worn) * e + .2 * (1 - e); q = .095; s.n[..., 0] = (rng.normal(size=(n, n)) * q)[j, i] * e; s.n[..., 1] = (rng.normal(size=(n, n)) * q)[j, i] * e
    relief(s, sm(-.02, .16, d) + noise(30, 160, 1) * .35 * e, 1.5); s.ao = .5 + .5 * sm(-.03, .07, d); return s

def zellige():
    """glazed clay tiles, cut by hand: no two have the same green, no face is flat"""
    s = Blank(); n = 16; i, j, d, x, y = pieces(n, .008, .012, .018, .008); r, r2, r3 = (rng.random((n, n))[j, i] for _ in range(3)); wave = noise(8, 60, 1.3); fine = noise(100, 900, .7)
    a, b, o = np.array([.006, .105, .095]), np.array([.030, .300, .240]), np.array([.16, .47, .38]); t = cl(.15 + .75 * r + (wave - .5) * .55)[..., None]; c = a * (1 - t) + b * t; c = np.where((r2 > .88)[..., None], o * (.7 + .5 * wave[..., None]), c)
    rim = 1 - sm(.0, .07, d); c = c * (1 - .45 * rim[..., None]) * (.92 + .16 * fine)[..., None]; crack = np.abs(noise(6, 80, 1.1) - .5) < .0035; c[crack & (r3 > .55)] *= .6
    chip = sm(.55, .68, noise(12, 160, .8) - d * 15); body = np.array([.42, .21, .115]) * (.7 + .5 * fine)[..., None]; c = c * (1 - chip[..., None]) + body * chip[..., None]
    e = sm(-.004, .006, d); s.c = np.array([.09, .10, .08]) * (.6 + .6 * fine)[..., None] * (1 - e)[..., None] + c * e[..., None]; s.g = ((.90 - .10 * r3) * (1 - chip) + .25 * chip) * e + .15 * (1 - e)
    s.n[..., 0] = (rng.normal(size=(n, n)) * .022)[j, i] * e; s.n[..., 1] = (rng.normal(size=(n, n)) * .022)[j, i] * e
    relief(s, sm(-.004, .02, d) * 1.2 - chip * .5 * e, 2.4); relief(s, noise(10, 70, 1.5) * e, 7); s.ao = .5 + .5 * sm(-.01, .02, d); return s

def travertine():
    """honey colored slabs with bands and small holes, thin joints"""
    s = Blank(); cols, rows = 3, 6; u, v = U * cols, V * rows; r = np.floor(v).astype(int); u = u + (r % 2) * .5; c = np.floor(u).astype(int) % cols; bend = noise(1, 9, 1.8, 1, .8) - .5
    A = [noise(2, 420, .72, 14, 1) for _ in range(3)]; B = [noise(3, 700, .75, 5, 1) for _ in range(2)]; soft = noise(1, 8, 1.4); fine = noise(200, 1000, .4); sh = rng.integers(0, N, (rows, cols, 2)); sl = rng.integers(0, 3, (rows, cols)); y0, x0 = np.mgrid[0:N, 0:N]
    Y = (y0 + sh[r, c, 0] + (bend * 46).astype(int)) % N; X = (x0 + sh[r, c, 1]) % N; band = np.choose(sl[r, c], [a[Y, X] for a in A]); b2 = np.where(sl[r, c] == 1, B[0][Y, X], B[1][Y, X])
    t = cl(.5 + (band - .5) * .62 + (soft - .5) * .30 + ((rng.random((rows, cols)) - .5) * .30)[r, c])[..., None]; lo, mid, hi = np.array([.47, .315, .175]), np.array([.68, .535, .365]), np.array([.80, .70, .545])
    col = np.where(t < .5, lo + (mid - lo) * t * 2, mid + (hi - mid) * (t * 2 - 1)) * (.90 + .13 * fine + .09 * b2)[..., None]
    hole = sm(.80, .88, noise(40, 420, .55, 3, 1)[Y, X]) * sm(.42, .62, b2); col = col * (1 - .62 * hole)[..., None] * np.array([1, 1, 1]) + np.array([.10, .055, .028]) * .5 * hole[..., None]
    d = np.minimum(np.abs((u + .5) % 1 - .5) * 4 / cols, np.abs((v + .5) % 1 - .5) * 4 / rows); e = sm(.0025, .006, d); s.c = col * (.32 + .68 * e)[..., None]; s.g = (.70 + .10 * band - .5 * hole) * (.4 + .6 * e)
    relief(s, e * 1.1 - hole * .9, 3); relief(s, soft, 2); s.ao = (.55 + .45 * sm(.002, .02, d)) * (1 - .5 * hole); return s

def enamel():
    """white gel coat of slides and railings: smooth, a little uneven, with fine scratches"""
    s = Blank(); a = noise(3, 40, 1.4); f = noise(100, 900, .5); sc = np.zeros((N, N), np.float32)
    for _ in range(260):
        x, y, t, l = *rng.random(2) * N, rng.normal() * .5, rng.integers(40, 420); k = np.arange(l); xx, yy = (x + k * np.cos(t)).astype(int) % N, (y + k * np.sin(t) + np.sin(k / 90) * 6).astype(int) % N; sc[yy, xx] = np.maximum(sc[yy, xx], rng.random() * np.sin(k / l * np.pi))
    s.c = np.repeat((.80 * (.93 + .07 * a) * (.985 + .03 * f) * (1 - .22 * sc))[..., None], 3, 2) * np.array([1, .99, .965]); s.g = .86 - .06 * a - .3 * sc; relief(s, a, 2.2); relief(s, noise(20, 120, 1.2), .35); return s

def sand():
    """ground of the sea: ripples, grains, small shells"""
    s = Blank(); bend = noise(1, 7, 1.6) - .5; r = .5 + .5 * np.sin((V * 13 + bend * 2.4 + .35 * np.sin(U * 6.2832 * 2 + 5 * bend)) * 6.2832); r = r ** 1.5; g = noise(300, 1023, .1); m = noise(2, 30, 1.2); shell = sm(.90, .94, noise(90, 260, .4))
    s.c = np.array([.60, .47, .31]) * (.72 + .30 * r + .22 * (g - .5) + .22 * (m - .5))[..., None]; s.c = s.c * (1 - .7 * shell[..., None]) + np.array([.80, .70, .60]) * .7 * shell[..., None]; s.g[:] = .12; relief(s, r, 22); relief(s, g * .5 + shell * .6, 2); s.ao = .6 + .4 * r; return s

ALL = {'enamel': enamel, 'sand': sand, 'mosaic': mosaic, 'gold': gold, 'zellige': zellige, 'travertine': travertine}
for name in names or ALL:
    if name in ALL: save('b-' + name, ALL[name](), False)
if not names or 'caustic' in names:
    # light on the ground of a pool: four million rays go through a wavy surface and are counted where they land
    h = noise(4, 13, 1.2, clip=False); dx, dy = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * N / 2, (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * N / 2; k, S = .0014, 512
    c = np.zeros((S, S))
    for jx, jy in rng.random((4, 2)):
        X, Y = ((U + jx / N - dx * k) * S), ((V + jy / N - dy * k) * S); ix, iy = np.floor(X).astype(int), np.floor(Y).astype(int); fx_, fy_ = X - ix, Y - iy
        for a, b, w in ((0, 0, (1 - fx_) * (1 - fy_)), (1, 0, fx_ * (1 - fy_)), (0, 1, (1 - fx_) * fy_), (1, 1, fx_ * fy_)): np.add.at(c, ((iy + b) % S, (ix + a) % S), w)
    c = c / c.mean(); print('caustic', np.percentile(c, [1, 50, 90, 99, 100]).round(2)); from PIL import Image
    Image.fromarray((np.sqrt(cl(c / 5)) * 255).astype(np.uint8)).convert('RGB').save(os.path.join(make.OUT, '..', 'caustic.avif'), quality=70, speed=5)
