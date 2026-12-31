#!/usr/bin/env python3
"""Draws the surfaces of chapter 3 from numbers, no scans needed: python3 tools/surfaces/laundry.py [name ...]

Writes assets/surfaces/laundry/<name>.{c,n,o}.avif: color, normal, and occlusion / gloss / metal.
Rows run from bottom to top, because v = 0 is the lower edge. Everything repeats without a seam.
"""
import os, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/surfaces/laundry')
cl = lambda a, lo=0., hi=1.: np.clip(a, lo, hi)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(cl((x - a) / (b - a)))
mix = lambda a, b, k: a * (1 - k) + b * k
col = lambda *c: np.array(c, np.float32)

def noise(n, rng, beta=1.6, lo=1, hi=1e9, ax=1., ay=1.):
    """repeating cloud noise with mean 0 and deviation 1. lo, hi: waves per picture. ax, ay stretch it"""
    f = np.fft.fftfreq(n) * n; fy, fx = np.meshgrid(f, f, indexing='ij'); r = np.hypot(fx * ax, fy * ay); r[0, 0] = 1
    a = r ** (-beta) * (r >= lo) * (r <= hi); a[0, 0] = 0; z = np.fft.ifft2(a * np.exp(2j * np.pi * rng.random((n, n)))).real; return ((z - z.mean()) / (z.std() + 1e-9)).astype(np.float32)

def cells(n, pts):
    """nearest and second nearest point, repeating: index, distance, distance to the border between them"""
    y, x = np.mgrid[0:n, 0:n].astype(np.float32) / n; d1 = np.full((n, n), 9., np.float32); d2 = d1.copy(); idx = np.zeros((n, n), np.int32)
    for i, (px, py, w) in enumerate(pts):
        dx = np.abs(x - px); dx = np.minimum(dx, 1 - dx); dy = np.abs(y - py); dy = np.minimum(dy, 1 - dy); d = np.hypot(dx, dy) * w
        c = d < d1; d2 = np.where(c, d1, np.minimum(d2, d)); idx = np.where(c, i, idx); d1 = np.where(c, d, d1)
    return idx, d1, d2 - d1

def grid(n): y, x = np.mgrid[0:n, 0:n].astype(np.float32); return (x + .5) / n, (y + .5) / n
def blur(a, s):
    n = a.shape[0]; f = np.fft.fftfreq(n); fy, fx = np.meshgrid(f, f, indexing='ij'); k = np.exp(-2 * (np.pi * s) ** 2 * (fx * fx + fy * fy)); return np.fft.ifft2(np.fft.fft2(a) * k).real.astype(np.float32)
def normal(h, extra=None):
    """h in pixels"""
    dx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * .5; dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * .5; n = np.dstack([dx, dy, np.ones_like(h)])
    if extra is not None: n[..., 0] += extra[0]; n[..., 1] += extra[1]
    return n / np.linalg.norm(n, axis=2, keepdims=True)
def shade(h, s, k): return cl(1 + (h - blur(h, s)) * k, .25, 1.15)   # hollows are darker

def save(name, c, n, ao, g, m, q=(60, 66, 55)):
    one = np.ones(c.shape[:2], np.float32); u8 = lambda a: (cl(a) * 255 + .5).astype(np.uint8)
    ims = (('c', u8(cl(c) ** (1 / 2.2))), ('n', u8(n * .5 + .5)), ('o', u8(np.dstack([ao * one, g * one, m * one])))); t = 0
    for (k, a), qq in zip(ims, q):
        im = Image.fromarray(a[::1]); im = im.resize((im.width // 2, im.height // 2), Image.LANCZOS) if k == 'o' and im.width > 1024 else im
        p = f'{OUT}/{name}.{k}.avif'; im.save(p, quality=qq, subsampling='4:2:0' if k == 'c' else '4:4:4', speed=6); t += os.path.getsize(p)
    a = cl(c).reshape(-1, 3).mean(0); return f'{name:10} {t // 1024:5} KB  color {a.round(3).tolist()} gloss {float(np.mean(g * one)):.2f} metal {float(np.mean(m * one)):.2f}'

def tiles():
    """glazed wall tiles, a little uneven, so that every one mirrors a bit differently. 3.2 m, 8 x 8 tiles"""
    N, K = 2048, 8; r = np.random.default_rng(3); u, v = grid(N); x, y = u * K, v * K; i, j = np.floor(x).astype(int), np.floor(y).astype(int); e = np.minimum(np.abs((x + .5) % 1 - .5), np.abs((y + .5) % 1 - .5))
    t = sm(.018, .03, e); pil = sm(.02, .11, e); tone = (1 + r.normal(0, .035, (K, K)))[j, i]; hue = r.normal(0, .012, (K, K, 3))[j, i]; a, b = r.normal(0, .016, (2, K, K)); cloud = noise(N, r, 1.8, 2); fine = noise(N, r, .9, 60, 500); peel = noise(N, r, 1.2, 24, 120)
    c = col(.78, .765, .71) * tone[..., None] * (1 + .03 * cloud[..., None]) + hue; streak = cl(noise(N, r, 1.5, 2, 400, .35, 6) - 1.1) * .13; c = c * (1 - streak[..., None] * col(.55, .8, 1.2))
    idx, _, edge = cells(N, [(p, q, 1.) for p, q in r.random((420, 2))]); craze = (1 - sm(.0004, .0016, edge)) * (r.random((K, K)) < .3)[j, i] * t; c = c * (1 - .22 * craze[..., None])
    hurt = np.zeros((K, K)); hurt[r.integers(0, K, 3), r.integers(0, K, 3)] = 1; _, _, big = cells(N, [(p, q, 1.) for p, q in r.random((26, 2))]); crack = (1 - sm(.0012, .003, big)) * hurt[j, i] * t; c = c * (1 - .75 * crack[..., None])
    grout = col(.31, .29, .25) * (1 + .12 * fine[..., None] + .16 * cloud[..., None]); c = mix(grout, c * (.86 + .14 * pil[..., None]), t[..., None]); h = t * 5 + pil * 5 - craze * .5 - crack * 3 + peel * .16 * t + fine * .5 * (1 - t)
    return save('l-tiles', c, normal(h, (a[j, i] * t, b[j, i] * t)), .45 + .55 * sm(0, .07, e), mix(.22, cl(.9 - .05 * np.abs(cloud) - streak * .8 - craze * .15), t), 0.)

def enamel():
    """painted sheet metal, screwed on in plates, worn at the edges. one plate, 4 m"""
    N = 2048; r = np.random.default_rng(5); u, v = grid(N); x, y = u, v; row = np.floor(y); fx, fy = x % 1, y % 1; ex, ey = np.minimum(fx, 1 - fx) * 4, np.minimum(fy, 1 - fy) * 4; e = np.minimum(ex, ey)
    i, j = np.floor(x).astype(int) % 2, row.astype(int); cloud = noise(N, r, 1.7, 1); mid = noise(N, r, 1.1, 10, 200); peel = noise(N, r, .4, 60, 220); tone = (1 + r.normal(0, .03, (4, 2)))[j, i]
    chip = sm(.66, .8, noise(N, r, .8, 30, 400) * .16 + (1 - sm(.0, .03, e)) * .5 + cloud * .08); sx, sy = np.abs((fx * 2) % 1 - .5) * 2, np.abs((fy * 2) % 1 - .5) * 2; d = np.where(e > .2, 9., np.hypot(.935 - sx, .935 - sy)); screw = 1 - sm(.012, .015, d); ring = 1 - sm(.015, .021, d); slot = screw * (np.abs((sx - .935) + (sy - .935) * .4) < .0022)
    c = np.ones((N, N, 3), np.float32) * col(.79, .775, .73) * tone[..., None] * (1 + .025 * cloud[..., None] + .012 * mid[..., None]); run = cl(noise(N, r, 1.4, 3, 500, .3, 9) - .9) * .2 * (1 - sm(0, .75, fy)) ; c *= 1 - run[..., None] * col(.5, .85, 1.2)
    dirt = (1 - sm(0, .07, e)) * .28 + ring * .25; c *= 1 - dirt[..., None]; steel = col(.2, .185, .17) * (1 + .15 * mid[..., None]); m = np.maximum(chip, screw * .9); c = mix(c, steel, chip[..., None]); c = mix(c, col(.52, .47, .4), screw[..., None]) * (1 - .8 * slot[..., None])
    seam = sm(.003, .008, e); roll = sm(.008, .03, e); c *= (.3 + .7 * seam)[..., None]; h = seam * 6 + roll * 4 - chip * 1.2 + screw * 3.5 - slot * 4 + peel * .16 + cloud * .8 + ((sm(.05, .06, ey) * (1 - sm(.062, .075, ey))) * -1.2)
    return save('l-enamel', c, normal(h), .4 + .6 * sm(0, .05, e), cl(.8 - .3 * chip - .25 * run - .06 * np.abs(cloud) - .3 * (1 - seam)), m * seam)

def perforated():
    """lining of the drums: steel with round holes, raised rims. 2 m"""
    N = 1024; r = np.random.default_rng(7); u, v = grid(N); A, B = 10, 12; best = np.full((N, N), 9., np.float32)
    for o in (0, .5): x, y = (u * A + o) % 1 - .5, (v * B / 2 + o) % 1 - .5; best = np.minimum(best, np.hypot(x * 2 / A, y * 4 / B))
    hole = 1 - sm(.034, .038, best); rim = sm(.036, .043, best) * (1 - sm(.05, .066, best)); br = noise(N, r, .7, 6, 480, .12, 2.2); cloud = noise(N, r, 1.7, 1)
    c = col(.6, .605, .61) * (1 + .05 * br[..., None] + .05 * cloud[..., None]); lime = cl(cloud * .5 + noise(N, r, 1.2, 4, 90) * .5 - .9) * .5; c = mix(c, col(.7, .69, .64), lime[..., None]); c = c * (1 - .97 * hole[..., None]) * (1 - .18 * (1 - sm(.038, .075, best)) * (1 - hole))[..., None]
    return save('l-drum', c, normal(rim * 3 + (1 - hole) * 5 + br * .07), 1 - .85 * hole, cl(.68 + .05 * br - lime * .5) * (1 - hole), (1 - hole) * (1 - lime))

def steel():
    """brushed steel plates with welds and small rivets, for beams and frames. 3 m, one weld"""
    N = 1024; r = np.random.default_rng(9); u, v = grid(N); x, y = u, v; e = np.minimum(np.abs((x + .5) % 1 - .5), np.abs((y + .5) % 1 - .5)) * 3; br = noise(N, r, .55, 4, 500, 2.6, .1); cloud = noise(N, r, 1.7, 1); spot = cl(noise(N, r, 1.3, 5, 120) - 1.1)
    ri = np.minimum(np.hypot(((x + .5) % 1 - .5) * 3 - np.sign(((x + .5) % 1 - .5)) * .07, ((y * 15) % 1 - .5) / 5), 9); riv = 1 - sm(.016, .02, ri); weld = 1 - sm(.006, .014, e); wob = noise(N, r, .8, 40, 200)
    c = col(.4, .4, .405) * (1 + .07 * br[..., None] + .09 * cloud[..., None]); rust = cl(weld * .5 + spot * .25 + cl(cloud - 1) * .2) * .5; c = mix(c, col(.17, .1, .065), rust[..., None]); c = c * (1 - .3 * (1 - sm(.01, .06, e)))[..., None]
    return save('l-steel', c, normal(weld * (2 + .8 * wob) + riv * 3 + br * .09 + cloud * .6), .6 + .4 * sm(0, .05, e), cl(.6 + .06 * br - rust * .5), 1 - rust * .8)

def copper():
    """copper sheets with folded seams, polished where hands and steam go, dark in the corners. 2 m"""
    N = 1024; r = np.random.default_rng(11); u, v = grid(N); e = np.minimum(np.abs((u + .5) % 1 - .5), np.abs((v * 2 + .5) % 1 - .5) / 2) * 2; ex = np.abs((v * 2 + .5) % 1 - .5); cloud = noise(N, r, 1.6, 1); mid = noise(N, r, 1.1, 6, 120); ham = noise(N, r, .2, 14, 34); scr = noise(N, r, .5, 5, 500, .15, 2)
    old = cl(.38 + .28 * cloud + .14 * mid + .55 * (1 - sm(.0, .14, e))); c = mix(col(.86, .46, .29), col(.33, .13, .075), (old * .75)[..., None]); green = cl((1 - sm(0, .05, e)) * .8 + cloud * .35 + mid * .3 - .75); c = mix(c, col(.2, .42, .34), green[..., None] * .7) * (1 + .04 * scr[..., None])
    riv = 1 - sm(.017, .021, np.hypot((u * 8) % 1 / 8 * 2 - .125, (ex - .055))); c = mix(c, col(.8, .45, .28), riv[..., None] * .7); seam = (1 - sm(.012, .02, e))
    return save('l-copper', c, normal(seam * 3.5 + riv * 3.5 + ham * .55 + cloud * .8 + scr * .05), .55 + .45 * sm(0, .06, e), cl(.77 - .3 * old - .5 * green + .03 * scr), 1 - green * .8)

def terry():
    """towel cloth: rows of small loops and a woven border now and then. 1.6 m, white, colored by the game"""
    N = 1024; r = np.random.default_rng(13); u, v = grid(N); loops = np.sin(u * np.pi * 2 * 88 + noise(N, r, 1, 8, 60) * .8) * .5 + np.sin(v * np.pi * 2 * 120 + noise(N, r, 1, 8, 60) * .9) * .5; fuzz = noise(N, r, .35, 60, 500); fold = noise(N, r, 1.9, 1, 14)
    f = v % 1; band = sm(.08, .085, f) * (1 - sm(.165, .17, f)); rib = np.sin(v * np.pi * 2 * 210) * band; pile = mix(loops + fuzz * .5, rib * .8 - .8, band); lum = 1 + .10 * pile + .03 * fold; c = col(.8, .785, .75) * lum[..., None]
    h = pile * 1.5 + fold * 7 + (1 - band) * 1.5; return save('l-terry', c, normal(h), cl(.86 + .14 * pile), .1 + .12 * band, 0.)

def pile():
    """a heap of used towels, sheets and robes: many pieces, each with its own color, folds and direction. 4 m"""
    N = 2048; r = np.random.default_rng(17); warp = (noise(N, r, 2.1, 2, 26) * .02, noise(N, r, 2.1, 2, 26) * .02); y, x = np.mgrid[0:N, 0:N]; X, Y = (x + warp[0] * N).astype(int) % N, (y + warp[1] * N).astype(int) % N
    pts = [(a, b, w) for (a, b), w in zip(r.random((38, 2)), r.uniform(.75, 1.35, 38))]; idx, d1, e = (q[Y, X] for q in cells(N, pts)); n = len(pts); u, v = grid(N)
    pal = [(.80, .77, .70)] * 14 + [(.76, .70, .60)] * 6 + [(.72, .36, .33), (.62, .17, .12), (.16, .37, .38), (.80, .55, .19), (.45, .60, .53), (.82, .80, .77), (.70, .47, .42), (.30, .47, .55)]; base = np.array([pal[k] for k in r.integers(0, len(pal), n)], np.float32); trim = np.array([pal[k] for k in r.integers(9, len(pal), n)], np.float32)
    ang = r.uniform(0, np.pi, n)[idx]; s = (u * np.cos(ang) + v * np.sin(ang)); wav = noise(N, r, 2, 2, 16); st = (s * 9 + wav * .12) % 1; has = (r.random(n) < .3)[idx]; stripe = has * ((np.abs(st - .3) < .07) | (np.abs(st - .52) < .035))
    c = np.where(stripe[..., None], trim[idx], base[idx]); lift = r.uniform(0, 1, n)[idx]; soft = sm(0, .035, e)
    # folds: crumpled cloth, in every piece another direction
    a2 = r.uniform(0, np.pi, n)[idx]; k = r.uniform(5, 9, n)[idx]; q = (u * np.cos(a2) + v * np.sin(a2)) * k + wav * .7; ridge = (1 - np.abs((q % 1) * 2 - 1)) ** 2; f1 = 1 - np.abs(noise(N, r, 1.9, 3, 40)); f2 = 1 - np.abs(noise(N, r, 1.6, 9, 110)); hh = ridge * 9 + f1 * 15 + f2 * 5 + lift * 26 + soft * 5
    loops = noise(N, r, .25, 180, 700); H = blur(hh, 2.2); c = c * (1 + .05 * loops[..., None]) * shade(H, 30, .02)[..., None]
    return save('l-pile', c, normal(H * .85 + loops * .5), cl(shade(H, 30, .03)), .1, 0.)

def pad():
    """padded cloth on the presses, stitched in diamonds, scorched a little. 2 m"""
    N = 1024; r = np.random.default_rng(19); u, v = grid(N); a, b = (u + v) * 5, (u - v) * 5; e = np.minimum(np.abs((a + .5) % 1 - .5), np.abs((b + .5) % 1 - .5)); puff = np.sqrt(cl(e * 2)); w = noise(N, r, .3, 100, 500); cloud = noise(N, r, 1.7, 1); weave = np.sin(u * np.pi * 2 * 160) * np.sin(v * np.pi * 2 * 160)
    st = (1 - sm(.008, .016, e)) * ((np.where(np.abs((a + .5) % 1 - .5) < np.abs((b + .5) % 1 - .5), b, a) * 7) % 1 < .62); burn = cl(cloud * .5 + noise(N, r, 1.2, 4, 60) * .3 - .35); c = col(.78, .73, .62) * (1 + .05 * w[..., None] + .04 * weave[..., None]); c = mix(c, col(.47, .29, .14), (burn * .42)[..., None]); c = mix(c, col(.5, .16, .1), st[..., None] * .75) * (.6 + .4 * sm(0, .1, e))[..., None]
    return save('l-pad', c, normal(puff * 13 + w * .4 + weave * .35 - st * 1.5), .5 + .5 * sm(0, .15, e), .16, 0.)

def floor():
    """small six-sided floor tiles, two tones of blue gray, with puddles. 4 m"""
    N = 2048; r = np.random.default_rng(23); pts = []; A, B = 16, 18
    u, v = grid(N); best = np.full((N, N), 9., np.float32); sec = best.copy(); ii = np.zeros((N, N), np.int32); jj = ii.copy()
    for o in (0, 1):  # two shifted rows make the honeycomb
        cx = np.floor(u * A - o * .5 + .5); cy = np.round((v * B - o) / 2) * 2 + o; dx = (u * A - o * .5 - cx) / A; dy = (v * B - cy) / B
        for ox in (-1, 0, 1):
            d = np.hypot(dx - ox / A, dy); c = d < best; sec = np.where(c, best, np.minimum(sec, d)); ii = np.where(c, (cx + ox) % A, ii); jj = np.where(c, cy % B, jj); best = np.where(c, d, best)
        for oy in (-2, 2):
            d = np.hypot(dx, dy - oy / B); sec = np.minimum(sec, d)
    e = (sec - best) * A; ii, jj = ii.astype(int), jj.astype(int); t = sm(.05, .1, e); tone = r.normal(1, .07, (B, A))[jj, ii]; dark = (((ii + (jj // 2)) % 4 == 0) & (jj % 4 == 0)); cloud = noise(N, r, 1.8, 1); mid = noise(N, r, 1.2, 6, 200); a, b = r.normal(0, .014, (2, B, A))
    c = np.where(dark[..., None], col(.05, .16, .17), col(.36, .37, .34)) * tone[..., None] * (1 + .05 * mid[..., None]); c = mix(col(.09, .085, .075) * (1 + .1 * mid[..., None]), c, t[..., None]); wet = sm(.25, .75, cloud * .8 + noise(N, r, 1.5, 4, 40) * .3); c = c * (1 - .42 * wet[..., None]); soap = cl(noise(N, r, 1.1, 10, 160) - 1.4) * wet; c += soap[..., None] * .12
    h = t * 5 * (1 - wet * .92) + mid * .25 * (1 - wet); k = (1 - wet * .9) * t; return save('l-floor', c, normal(h, (a[jj, ii] * k, b[jj, ii] * k)), mix(.55 + .45 * t, 1., wet * .7), mix(mix(.2, .66 - .06 * np.abs(mid), t), .965, wet), 0.)

ALL = dict(tiles=tiles, enamel=enamel, perforated=perforated, steel=steel, copper=copper, terry=terry, pile=pile, pad=pad, floor=floor)
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); names = sys.argv[1:] or list(ALL)
    with ProcessPoolExecutor(4) as ex:
        for f in [ex.submit(ALL[n]) for n in names]: print(f.result(), flush=True)
