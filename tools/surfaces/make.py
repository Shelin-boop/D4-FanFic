#!/usr/bin/env python3
"""Turns public domain material scans into the surfaces of the game.

python3 tools/surfaces/make.py <folder with scans> [name ...]

The scans are listed in docs/surfaces.md. For every one the folder needs <scan>.basecolor.png, .normal.png,
.roughness.png, .metallic.png and .height.png, 2048 pixels wide. Writes assets/surfaces/<name>.{c,n,o}.avif:
color, normal, and occlusion / gloss / metal. Rows run from bottom to top, because v = 0 is the lower edge.
"""
import sys, os
import numpy as np
from PIL import Image
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/ms/src'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/surfaces')
N = 2048
rng = np.random.default_rng(63)
cl = lambda a: np.clip(a, 0, 1)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(cl((x - a) / (b - a)))
lum = lambda c: c @ np.array([.3, .59, .11], np.float32)

def img(n, k, size=N):
    im = Image.open(f'{SRC}/{n}.{k}.png')
    return np.asarray(im if im.width == size else im.resize((size, size), Image.LANCZOS), np.float32) / 255

class Scan:
    """c: linear color, n: normal x and y, g: gloss, m: metal, h: height"""
    def __init__(s, n, size=N):
        s.c = img(n, 'basecolor', size) ** 2.2; nn = img(n, 'normal', size) * 2 - 1; z = np.maximum(nn[..., 2], .2)
        s.n = nn[..., :2] / z[..., None]; s.g = 1 - img(n, 'roughness', size); s.m = img(n, 'metallic', size); s.h = img(n, 'height', size); s.ao = np.ones_like(s.g)
    def each(s, f):
        for k in ('c', 'n', 'g', 'm', 'h', 'ao'): setattr(s, k, f(getattr(s, k)))
        return s
    def turn(s):
        s.each(lambda a: np.rot90(a).copy()); x, y = s.n[..., 0].copy(), s.n[..., 1].copy(); s.n[..., 0], s.n[..., 1] = -y, x; return s
    def tint(s, rgb, gray=0.0):
        l = lum(s.c)[..., None]; s.c = cl((s.c * (1 - gray) + l * gray) * np.array(rgb, np.float32)); return s
    def tiled(s, k):
        n = s.g.shape[0]; small = lambda a: np.tile(a[:n - n % k, :n - n % k].reshape(n // k, k, n // k, k, *a.shape[2:]).mean((1, 3)), (k, k) + (1,) * (a.ndim - 2))
        return s.each(small)

def relief(s, h, px):
    """adds a height in pixels to the normals and darkens what lies deep"""
    dx = (np.roll(h, 1, 1) - np.roll(h, -1, 1)) * .5 * px; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * .5 * px  # rows run downwards here
    s.n[..., 0] += dx; s.n[..., 1] += dy
    return s

def grid(n=N):
    y, x = np.mgrid[0:n, 0:n].astype(np.float32); return (x + .5) / n, (y + .5) / n

def slabs(name, cols, rows, scale, joint, metres, shift=.5, shade=.05, metal_joint=None, gloss=None):
    """cuts a scan into slabs, every one from another place"""
    src = Scan(name); out = Scan(name); n = N; W, H = n // cols, n // rows; u, v = grid()
    k = max(1, round(1 / scale)); s = src if k == 1 else src.tiled(k)
    for r in range(rows):
        for c in range(cols):
            ox, oy = rng.integers(0, n, 2); fx, fy = rng.random(2) < .5; sh = 1 + (rng.random() - .5) * 2 * shade
            yy = (np.arange(H) * (-1 if fy else 1) + oy) % n; xx = (np.arange(W) * (-1 if fx else 1) + ox) % n
            X = (np.arange(W) + c * W + int((r % 2) * shift * W)) % n; Y = np.arange(H) + r * H
            for a in ('c', 'g', 'h', 'm'): getattr(out, a)[np.ix_(Y, X)] = getattr(s, a)[np.ix_(yy, xx)] * (sh if a == 'c' else 1)
            nn = s.n[np.ix_(yy, xx)].copy(); nn[..., 0] *= -1 if fx else 1; nn[..., 1] *= -1 if fy else 1; out.n[np.ix_(Y, X)] = nn
    row = np.floor(v * rows); uu = u * cols - (row % 2) * shift
    d = np.minimum(np.abs((uu + .5) % 1 - .5) * metres / cols, np.abs((v * rows + .5) % 1 - .5) * metres / rows)
    e = sm(joint * .6, joint * 1.8, d); relief(out, e, 5)
    if metal_joint is not None:
        k2 = (1 - sm(joint * .9, joint * 1.1, d))[..., None]; out.c = out.c * (1 - k2) + np.array(metal_joint, np.float32) * k2; out.m = np.maximum(out.m, k2[..., 0]); out.g = out.g * (1 - k2[..., 0]) + .72 * k2[..., 0]
    else: out.c *= (.3 + .7 * sm(0, joint * 1.2, d))[..., None]; out.g *= .4 + .6 * sm(0, joint * 1.2, d)
    if gloss: out.g *= gloss / out.g.mean()
    out.ao *= .6 + .4 * sm(0, joint * 4, d); return out

BRASS = (.72, .47, .19)
def brass():
    s = Scan('cgbc_dirty_gold_001'); f = Scan('cgbc_scratched_gold_001'); l = cl(lum(s.c) / max(1e-3, np.percentile(lum(s.c), 95)))[..., None]
    s.c = np.array(BRASS) * (.45 + .6 * l); s.c = s.c * (1 - .25 * (1 - l) * np.array([0, .3, .9])); s.n = s.n * .5 + f.n; s.g = cl(.58 + .22 * l[..., 0] + (f.g - f.g.mean()) * .5); s.m[:] = 1; return s

def teal():
    """glazed scales with brass between them"""
    s = Scan('st_fish_scale_001'); l = lum(s.c); l = cl((l - np.percentile(l, 2)) / (np.percentile(l, 99) - np.percentile(l, 2))); g = s.h
    a, b = np.array([.006, .055, .06]), np.array([.05, .36, .36]); s.c = a + (b - a) * (l ** 1.3)[..., None]
    k = (1 - sm(.03, .09, g))[..., None]; s.c = s.c * (1 - k) + np.array(BRASS) * .8 * k; s.m = k[..., 0]; s.g = cl(.86 - .12 * (1 - l)) * (1 - k[..., 0]) + .62 * k[..., 0]; s.n *= 1.6; s.ao = .55 + .45 * sm(0, .35, g); return s

def panels():
    """machine room walls: bolted steel plates with louvers and ribs"""
    s = Scan('acg_metal_plates_013'); u, v = grid(); x, y = u * 2, v * 2; fx, fy = x % 1, y % 1; cx, cy = np.floor(x), np.floor(y)
    e = np.minimum(np.abs((x + .5) % 1 - .5), np.abs((y + .5) % 1 - .5)) * 2; h = sm(.010, .03, e) * .8
    lo = ((cx + cy) % 2 == 0); box = sm(.14, .16, fx) * (1 - sm(.84, .86, fx)) * sm(.2, .22, fy) * (1 - sm(.78, .8, fy)) * lo; l = (fy * 16) % 1
    h = h - box * (.25 + .55 * (1 - sm(0, .75, l))); dark = box * (1 - sm(.1, .5, l)) * .85
    rib = np.maximum(1 - sm(.03, .045, np.abs(fx - .5)), 1 - sm(.03, .045, np.abs(fy - .5))) * sm(.06, .09, np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy))) * (~lo); h += rib * .5
    b = 1 - sm(.011, .017, np.hypot(np.abs(fx - .5) - .44, np.abs(fy - .5) - .44)); h += b * .45
    relief(s, h, 9); l0 = lum(s.c)[..., None]; s.c = (s.c * .35 + l0 * .65) * .8 * (1 - dark)[..., None] * (.35 + .65 * sm(0, .02, e))[..., None]; s.c += (rib * .012)[..., None]; s.g *= 1 - dark; s.m = s.m * .9 * (1 - dark * .8); s.ao = 1 - dark * .8; return s

def hazard():
    s = Scan('acg_painted_metal_004'); u, v = grid(); k = ((u + v) * 2) % 1; st = (sm(.48, .5, k) * (1 - sm(.98, 1, k)))[..., None]; wear = sm(.25, .6, s.g if s.g.mean() < .5 else 1 - s.g)[..., None]
    p = np.array([.62, .36, .03]) * st + np.array([.018, .018, .02]) * (1 - st); s.c = p * (.75 + .25 * s.h[..., None]) * (1 - wear) + np.array([.16, .155, .15]) * wear; s.m = wear[..., 0] * .8; s.g = .52 - wear[..., 0] * .12; s.n *= 1.5; return s

def grate():
    s = Scan('acg_metal_walkway_008'); d = sm(.15, .45, s.h)[..., None]; s.c = (s.c * .5 + lum(s.c)[..., None] * .5) * (.06 + .94 * d); s.ao = .3 + .7 * d[..., 0]; s.g *= .3 + .7 * d[..., 0]; return s

def carpet():
    """woven fans in two reds and gold"""
    s = Scan('acg_carpet_013').tiled(2); u, v = grid(); S = 4; x, y = u * S, v * S * 2; best = np.zeros_like(u); done = np.zeros_like(u, bool)
    for k in (1, 0, -1):
        r = np.floor(y) + k; o = np.where(r % 2 == 1, .5, 0); c = np.floor(x - o) + .5 + o; d = np.hypot(x - c, (y - r) * .5); m = (d < .5) & ~done; best[m] = d[m]; done |= m
    rings = (np.abs(best - .33) < .012) | (np.abs(best - .24) < .008); edge = best > .468
    l = lum(s.c); l = (l / l.mean())[..., None]; col = np.where((edge | rings)[..., None], np.array([.42, .24, .07]), np.where((best < .24)[..., None], np.array([.09, .008, .014]), np.where((best < .33)[..., None], np.array([.21, .018, .022]), np.array([.13, .01, .016]))))
    s.c = cl(col * (.25 + .75 * l)); s.g[:] = .12; s.m[:] = 0; relief(s, np.where(edge | rings, 1., 0.), 1.2); return s

def wallpaper():
    s = Scan('st_wallpaper_043'); k = sm(.3, .7, s.h)[..., None]; n = lum(Scan('acg_fabric_036').c); n = (n / n.mean())[..., None]
    s.c = np.array([.012, .075, .085]) * n * (1 - k) + np.array(BRASS) * k; s.m = k[..., 0] * .9; s.g = .25 * (1 - k[..., 0]) + .66 * k[..., 0]; relief(s, s.h, 2); return s

def simple(n, tint=(1, 1, 1), gray=0., gloss=None, bump=1., turn=False, tile=1):
    s = Scan(n)
    if tile > 1: s.tiled(tile)
    if turn: s.turn()
    s.tint(tint, gray); s.n *= bump
    if gloss: s.g = cl(gloss + (s.g - s.g.mean()) * 1.5)
    return s

def towel():
    s = simple('acg_fabric_036', bump=2); u, v = grid(); k = ((u * 4) % 1 < .5)[..., None]; l = lum(s.c)[..., None] / lum(s.c).mean(); s.c = cl(np.where(k, np.array([.72, .69, .6]), np.array([.03, .2, .22])) * l); s.g[:] = .15; return s

def case():
    s = simple('st_brown_leather_021', (1.25, 1.1, 1), bump=1.6); u, v = grid(); st = np.minimum(np.abs(u - .25), np.abs(u - .75)); k = 1 - sm(.042, .046, st); b = k * (1 - sm(.028, .032, np.abs(v - .5))); hole = b * (1 - sm(.012, .016, np.maximum(st, np.abs(v - .5))))
    s.c = s.c * (1 - .55 * k)[..., None]; q = (b - hole)[..., None]; s.c = s.c * (1 - q) + np.array(BRASS) * q; s.m = q[..., 0]; s.g = s.g * (1 - q[..., 0]) + .7 * q[..., 0]; seam = 1 - sm(.0015, .003, np.abs(np.abs(st - .038))); relief(s, k * .7 + b * .8 - seam * .25, 5); return s

def rubber():
    s = simple('acg_concrete_042_a', (.16, .16, .17), 1, .3); u, v = grid(); relief(s, np.sin(v * np.pi * 2 * 20) * .5 + .5, 4); s.ao = .7 + .3 * (np.sin(v * np.pi * 40) * .5 + .5); return s

def star():
    s = Scan('acg_tiles_081'); l = lum(s.c); s.c = np.where((l < .12)[..., None], s.c * np.array([.75, 1.15, 1.1]) + np.array([0, .004, .004]), s.c * np.array([1.02, .97, .88])); return s

LEVEL = {
    'panel': lambda: slabs('acg_marble_014', 2, 4, .5, .005, 4, shade=.06, gloss=.76), 'tile': star, 'checker': lambda: simple('acg_tiles_074', (1.05, 1, .95)), 'brass': brass, 'dark': panels, 'teal': teal, 'hazard': hazard, 'grate': grate,
    'wood': lambda: simple('acg_wood_026', (.8, .72, .66), gloss=.66, turn=True), 'parquet': lambda: simple('st_hungarian_parquet_006', (1.5, 1.3, 1.15), gloss=.7), 'rubber': rubber, 'cloth': towel, 'case': case, 'carpet': carpet, 'wallpaper': wallpaper,
    'plaster': lambda: simple('st_decorative_wall_003', (1.25, 1.22, 1.15), .4, bump=2.2, tile=2), 'marbleT': lambda: slabs('st_marble_039', 2, 2, 1, .004, 4, 0, .08, BRASS), 'marbleB': lambda: simple('st_marble_038', (1.15, 1.1, 1), gloss=.86), 'concrete': lambda: slabs('acg_concrete_042_a', 2, 2, 1, .008, 4, 0, .06), 'coffer': lambda: simple('st_wood_ceiling_001', (.62, .5, .42), .25),
}
SMALL = {'rubber', 'cloth', 'case', 'coffer', 'plaster', 'grate', 'hazard'}

def save(name, s, small):
    flip = lambda a: a[::-1]; u8 = lambda a: (cl(a) * 255 + .5).astype(np.uint8)
    nn = np.dstack([s.n, np.ones(s.n.shape[:2])]); nn /= np.linalg.norm(nn, axis=2, keepdims=True)
    ims = {'c': Image.fromarray(u8(flip(cl(s.c) ** (1 / 2.2)))), 'n': Image.fromarray(u8(flip(nn * .5 + .5))), 'o': Image.fromarray(u8(flip(np.dstack([s.ao, s.g, s.m]))))}
    t = 0
    for k, im in ims.items():
        if small or k == 'o': im = im.resize((1024, 1024), Image.LANCZOS)
        p = f'{OUT}/{name}.{k}.avif'; im.save(p, quality={'c': 58, 'n': 62, 'o': 50}[k], subsampling='4:2:0' if k == 'c' else '4:4:4', speed=5); t += os.path.getsize(p)
    c = cl(s.c).reshape(-1, 3).mean(0); print(f'{name:10} {t // 1024:5} KB  color {c.round(3).tolist()} gloss {s.g.mean():.2f} metal {s.m.mean():.2f}', flush=True)

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for n in sys.argv[2:] or LEVEL: save(n, LEVEL[n](), n in SMALL)
