#!/usr/bin/env python3
"""Surfaces of the gardens in chapter 2: hedge, lawn, gravel and soil, drawn leaf by leaf and stone by stone.

python3 tools/surfaces/garden.py [name ...]
"""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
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

def noise(w, h, f, seed, oct=4):
    """Soft noise that repeats at the edges."""
    r = np.random.default_rng(seed); o = np.zeros((h, w), np.float32); a = 1; t = 0
    for k in range(oct):
        n = f * 2 ** k; m = max(2, n * h // w); g = r.random((m, n)).astype(np.float32); g = np.pad(g, 2, mode='wrap'); im = Image.fromarray(g).resize((w * (n + 4) // n, h * (m + 4) // m), Image.BICUBIC); x = 2 * w // n; y = 2 * h // m
        o += a * np.asarray(im)[y:y + h, x:x + w]; t += a; a *= .5
    return o / t

def soft(a):
    for k in (0, 1): a = (np.roll(a, 1, k) + 2 * a + np.roll(a, -1, k)) / 4
    return a

def scenery(seed):
    """Painted landscape in the manner of an old travel poster, 24 x 12 m, repeats sideways."""
    W, H = 4096, 2048; r = np.random.default_rng(seed); x = np.arange(W) / W * 2 * np.pi; yy = np.arange(H)[:, None] / H
    lin = lambda c: np.array(c, np.float32); a = lin([.62, .8, .83]) * (1 - np.clip(yy / .55, 0, 1))[..., None] + lin([1, .9, .68]) * np.clip(yy / .55, 0, 1)[..., None]; a = np.repeat(a, W, 1).astype(np.float32)
    def ridge(base, amp, freqs): return base + amp * sum(np.sin(x * f + r.uniform(0, 6.3)) / f ** .7 for f in freqs)
    def lay(top, c0, c1, tex=None):
        d = (yy - top[None, :]); m = d > 0; t = np.clip(d / .3, 0, 1)[..., None]; c = lin(c0) * (1 - t) + lin(c1) * t
        if tex is not None: c = c * tex(d)[..., None]
        a[m] = c[m]
    # far mountains, hills with fields
    lay(ridge(.42, .035, (2, 3, 5, 9)), [.55, .68, .76], [.72, .8, .74]); lay(ridge(.5, .03, (1, 3, 4, 7)), [.42, .6, .6], [.6, .74, .58])
    X = np.arange(W)[None, :] / W
    lay(ridge(.57, .035, (1, 2, 5)), [.5, .68, .4], [.66, .76, .4], lambda d: .93 + .09 * np.sin((X * 90 + d * 60) * 2 * np.pi) * (np.sin(X * 2 * np.pi * 3) > 0))
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); dr = ImageDraw.Draw(im)
    def wrap(f, cx, *k):
        for o in (-W, 0, W): f(cx + o, *k)
    def poplar(cx, y, h, dark, light): w = h * .13; dr.ellipse((cx - w, y - h, cx + w, y), fill=dark); dr.ellipse((cx - w * .9, y - h * .97, cx + w * .15, y - h * .06), fill=light)
    def tree(cx, y, h, dark, light):
        dr.rectangle((cx - h * .04, y - h * .4, cx + h * .04, y), fill=(96, 66, 46))
        for dx, dy, q in ((0, .68, .3), (-.24, .52, .22), (.24, .54, .23)): dr.ellipse((cx + (dx - q) * h, y - (dy + q) * h, cx + (dx + q) * h, y - (dy - q) * h), fill=dark)
        for dx, dy, q in ((-.07, .73, .22), (-.28, .56, .15), (.16, .58, .15)): dr.ellipse((cx + (dx - q) * h, y - (dy + q) * h, cx + (dx + q) * h, y - (dy - q) * h), fill=light)
    def house(cx, y, h):
        dr.polygon([(cx - h, y), (cx - h, y - h * .62), (cx + h * .55, y - h * .62), (cx + h * .55, y)], fill=(247, 232, 205)); dr.polygon([(cx + h * .55, y), (cx + h * .55, y - h * .62), (cx + h * .85, y - h * .95), (cx + h * 1.15, y - h * .62), (cx + h * 1.15, y)], fill=(222, 196, 164))
        dr.polygon([(cx - h * 1.1, y - h * .6), (cx - h * .75, y - h), (cx + h * .85, y - h), (cx + h * .55, y - h * .6)], fill=(201, 93, 62)); dr.rectangle((cx - h * .5, y - h * 1.18, cx - h * .32, y - h * .9), fill=(170, 80, 58))
        for q in (-.75, -.35, .05): dr.rectangle((cx + q * h, y - h * .45, cx + (q + .16) * h, y - h * .2), fill=(74, 106, 116))
        dr.rectangle((cx + .3 * h, y - h * .4, cx + .45 * h, y), fill=(74, 106, 116))
    G, L = (64, 104, 76), (98, 140, 84)
    top = ridge(.57, .0, (1,)); 
    for i in range(26): cx = int(r.integers(W)); wrap(poplar, cx, (.62 + r.uniform(-.02, .03)) * H, r.uniform(90, 170), (82, 124, 98), (112, 152, 108))
    for i in range(2): wrap(house, int((i + r.uniform(.2, .8)) / 2 * W), .665 * H, r.uniform(62, 84))
    a = np.asarray(im).astype(np.float32) / 255
    # meadows with rows of vines, and the lane
    t1 = ridge(.68, .03, (1, 2, 3)); lay(t1, [.42, .62, .27], [.62, .74, .3], lambda d: 1 - .2 * (np.sin((X * 46 + np.sin(X * 2 * np.pi) * .8) * 2 * np.pi * (1 + 0 * d)) > .35) * (np.sin(X * 2 * np.pi * 2 + seed) > -.1) * np.clip(d * 14, 0, 1))
    lane = .5 + .16 * np.sin(yy * 9 + seed) + .02 * np.sin(yy * 31); w = np.clip((yy - .7) * .11, 0, 1); m = (np.abs(X - lane) < w) & (yy > t1[None, :]) ; a[m] = lin([.93, .84, .64])
    im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); dr = ImageDraw.Draw(im)
    for i in range(13): cx = int(r.integers(W)); h = r.uniform(170, 330); wrap(tree if i % 3 else poplar, cx, (.79 + r.uniform(-.03, .05)) * H, h if i % 3 else h * 1.35, G, L)
    a = np.asarray(im).astype(np.float32) / 255
    lay(ridge(.9, .018, (2, 3, 7, 13, 29, 61)), [.2, .36, .2], [.14, .27, .16]); im = Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)); dr = ImageDraw.Draw(im)
    for i in range(260): cx = int(r.integers(W)); y = r.uniform(.9, .985) * H; q = r.uniform(7, 15); wrap(lambda c: dr.ellipse((c - q, y - q, c + q, y + q), fill=[(232, 92, 72), (250, 236, 214), (244, 188, 72), (226, 128, 150)][i % 4]), cx)
    a = np.asarray(im).astype(np.float32) / 255
    # the brush: edges get pulled about a little, and the paint is thicker here and thinner there
    dx = ((noise(W, H, 64, seed + 5, 3) - .5) * 26).astype(int); dy = ((noise(W, H, 48, seed + 6, 3) - .5) * 26).astype(int); Y, Q = np.mgrid[0:H, 0:W]; a = a[np.clip(Y + dy, 0, H - 1), (Q + dx) % W]
    a *= (.92 + .16 * noise(W, H, 90, seed + 7, 4))[..., None] * (.93 + .14 * noise(W, H, 512, seed + 8, 2))[..., None]
    return np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((2048, 1024), Image.LANCZOS)).astype(np.float32) / 255

def vista():
    """Two painted backdrops above each other. Canvas with seams every six meters."""
    s = empty(); a = np.concatenate([scenery(3), scenery(11)], 0); s.c = np.clip(a, 0, 1) ** 2.2 * .9; u, v = S.grid(); w = np.sin(u * np.pi * 2 * 512) * .5 + .5; e = np.sin(v * np.pi * 2 * 512) * .5 + .5
    seam = np.exp(-(((u * 4 + .5) % 1 - .5) / .006) ** 2); s.h = (w * e * .4 - seam).astype(np.float32); s.n[..., 0] = np.gradient(seam, axis=1) * -9 + rng.normal(0, .05, (N, N)); s.n[..., 1] = rng.normal(0, .05, (N, N)); s.c *= (1 - .28 * seam)[..., None]; s.g[:] = .16; s.ao[:] = 1; return s

SEEDS = 'Broad bean,Sweet pea,Radish,Marrow,Beetroot,Dill,Borage,Poppy,Kale,Leek,Endive,Fennel,Chard,Parsnip,Turnip,Lupin,Foxglove,Marigold,Cress,Sorrel,Thyme,Chervil,Rocket,Lentil,Chickpea,Barley,Rye,Oat,Flax,Hemp,Mustard,Caraway,Anise,Cumin,Lovage,Savory,Hyssop,Mallow,Aster,Zinnia,Cosmos,Larkspur,Stock,Nigella,Teasel,Onion,Shallot,Carrot,Celery,Cabbage,Lettuce,Spinach,Cucumber,Melon,Pumpkin,Squash,Tomato,Pepper,Maize,Millet,Buckwheat,Quinoa,Amaranth,Sesame,Sunflower,Safflower,Cotton,Clover,Vetch,Lucerne,Basil,Parsley,Chive,Mint,Oregano,Sage,Tansy,Yarrow,Valerian,Rhubarb'.split(',')
def drawers():
    """Front of a seed cabinet, 2 x 2 m: ten rows of eight drawers with labels and knobs."""
    s = empty(); u, v = S.grid(); C, R = 8, 10; cu, cv = u * C, v * R; i, j = np.floor(cu).astype(int) % C, np.floor(cv).astype(int) % R; fu, fv = cu - np.floor(cu), cv - np.floor(cv)
    ex, ey = np.minimum(fu, 1 - fu) * .25, np.minimum(fv, 1 - fv) * .2; e = np.minimum(ex, ey); r = np.random.default_rng(5); tone = r.uniform(.78, 1.2, (R, C))[j, i]; grain = noise(N, N, 6, 21, 3); streak = noise(N, N, 128, 22, 3)
    g = np.random.default_rng(9).random((N, 48)).astype(np.float32); fine = np.asarray(Image.fromarray(g).resize((N, N), Image.BICUBIC)); wood = np.array([.27, .115, .042]) * ((.62 + .5 * fine + .3 * (grain - .5) + .2 * (streak - .5)) * tone)[..., None]
    gap = 1 - sm(.0025, .0045, e); bev = np.clip((e - .004) / .007, 0, 1); s.c = (wood * (1 - .93 * gap)[..., None]).astype(np.float32); h = np.where(e < .0035, -1, bev)
    frame = (np.abs(fu - .5) * .25 < .062) & (np.abs(fv - .4) * .2 < .031); paper = (np.abs(fu - .5) * .25 < .055) & (np.abs(fv - .4) * .2 < .024); kd = np.hypot((fu - .5) * .25, (fv - .78) * .2); knob = kd < .0135; brass = (frame & ~paper) | knob
    s.g[:] = .5; s.g[gap > .5] = .1; s.c[frame] = (.55, .36, .13); s.c[paper] = (.72, .62, .44); s.g[paper] = .15; s.c[knob] = (.62, .41, .15); s.m[brass] = 1; s.g[brass] = .72; h = h + frame * .5 - paper * .4
    ink = Image.new('L', (N, N), 0); d = ImageDraw.Draw(ink); f = ImageFont.truetype(FONT, 27); w, q = N / C, N / R
    for k, t in enumerate(SEEDS): x, y = (k % C + .5) * w, (k // C + .4) * q; d.text((x, y), t, 255, f, anchor='mm')
    ink = np.asarray(ink).astype(np.float32) / 255 * paper; s.c *= (1 - .86 * ink)[..., None]; h = h.astype(np.float32); gy, gx = np.gradient(soft(h)); s.n[..., 0] = -gx * 3.2 + rng.normal(0, .02, (N, N)); s.n[..., 1] = gy * 3.2 + rng.normal(0, .02, (N, N))
    dx, dy = (fu - .5) * .25 / .0135, (fv - .78) * .2 / .0135; s.n[knob, 0] = dx[knob] * 1.1; s.n[knob, 1] = -dy[knob] * 1.1; sh = np.exp(-((np.hypot((fu - .5) * .25, (fv - .8) * .2)) / .02) ** 2) * ~knob; s.ao = np.clip(1 - .75 * gap - .4 * sh, 0, 1).astype(np.float32); s.h = h
    return s
FONT = '/usr/share/fonts/truetype/liberation/LiberationSerif-Italic.ttf'

if __name__ == '__main__':
    A = {'hedge': hedge, 'lawn': lawn, 'gravel': gravel, 'soil': soil, 'vista': vista, 'drawers': drawers}
    for n in sys.argv[1:] or A: S.save(n, A[n](), n in ('gravel', 'soil'))
