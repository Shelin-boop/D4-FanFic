#!/usr/bin/env python3
"""Texture layers for furniture and scanned objects, 1024 pixels each.

python3 tools/props/layers.py <folder with material scans> <folder from scans.mjs> [layer ...]

Writes assets/props/<layer>.{c,n,o}.avif: color (with holes in the alpha of the leaves), normal, occlusion / gloss / metal.
Gray materials get their color from the model. Printed things, book spines and leaves are drawn here.
"""
import sys, os, json, math
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, '../surfaces'))
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import make as S
from make import Scan, sm, cl, lum, relief
OUT = os.path.join(HERE, '../../assets/props'); SC = sys.argv[2] if len(sys.argv) > 2 else ''
n = 1024; F = '/usr/share/fonts'
def font(name, size):
    for d, _, fs in os.walk(F):
        for f in fs:
            if f == name: return ImageFont.truetype(os.path.join(d, f), size)
    return ImageFont.truetype('DejaVuSans-Bold.ttf', size)
def scan(name, tint=(1, 1, 1), gray=0., gloss=None, bump=1., tile=1, level=None, turn=False):
    """level: brings a material to this mean brightness, so that the model can tint it"""
    s = Scan(name, n)
    if turn: s.turn()
    if tile > 1: s.tiled(tile)
    s.tint(tint, gray); s.n *= bump
    if level: s.c = cl(s.c / max(.02, lum(s.c).mean()) * level)
    if gloss: s.g = cl(s.g * gloss / max(.02, s.g.mean()))
    return s
def plain(gloss, bump=0., metal=0., level=.93):
    s = Scan.__new__(Scan); s.c = np.full((n, n, 3), level, np.float32); s.n = np.zeros((n, n, 2), np.float32); s.g = np.full((n, n), gloss, np.float32); s.m = np.full((n, n), metal, np.float32); s.h = np.zeros((n, n), np.float32); s.ao = np.ones((n, n), np.float32)
    if bump:
        r = np.random.default_rng(5); h = np.zeros((n, n), np.float32)
        for k, a in ((8, 1), (24, .5), (64, .25)): h += np.asarray(Image.fromarray(np.tile(r.random((k, k)).astype(np.float32), (3, 3))).resize((n * 3, n * 3), Image.BICUBIC).crop((n, n, n * 2, n * 2))) * a
        relief(s, h * bump, 1); s.g += (h - h.mean()) * .05
    return s
def drawn(im, gloss=.35, bump=0., metal=None, alpha=None, height=None):
    """from a picture in screen colors"""
    s = plain(gloss); a = np.asarray(im.convert('RGB').resize((n, n), Image.LANCZOS), np.float32) / 255; s.c = a ** 2.2
    if height is not None: relief(s, np.asarray(height.resize((n, n), Image.LANCZOS), np.float32) / 255, bump)
    elif bump: relief(s, lum(a), bump)
    if metal is not None: s.m = np.asarray(metal.resize((n, n), Image.LANCZOS), np.float32) / 255; s.g = np.where(s.m > .5, .7, s.g)
    s.a = np.asarray(alpha.resize((n, n), Image.LANCZOS), np.float32) / 255 if alpha is not None else None
    return s

# ------------------------------------------------------------------ printed things
CREAM, INK, RED, TEAL, GOLD, NAVY, SKY = '#f1e4c8', '#1c1a1d', '#b5281f', '#0f5f61', '#d9a441', '#13294b', '#8fc7c4'
def text(d, xy, t, f, fill, w=None, anchor='mm', space=0):
    if space:
        ws = [d.textlength(c, f) + space for c in t]; x = xy[0] - (sum(ws) - space) / 2
        for c, k in zip(t, ws): d.text((x, xy[1]), c, fill=fill, font=f, anchor='lm'); x += k
    else: d.multiline_text(xy, t, fill=fill, font=f, anchor=anchor, align='center', spacing=f.size * .25)
def printed():
    K = 2; im = Image.new('RGB', (n * K, n * K), CREAM); d = ImageDraw.Draw(im); q = 256 * K; big = lambda s: font('Inter-Black.otf', int(s * K)); med = lambda s: font('Inter-Bold.otf', int(s * K)); ser = lambda s: font('Caladea-Bold.ttf', int(s * K)); P = lambda c, r, x, y: ((c + x) * q, (r + y) * q)
    # clock face
    for i in range(60):
        a = i * math.pi / 30; r0 = .43 if i % 5 else .39; d.line([P(0, 0, .5 + math.sin(a) * r0, .5 - math.cos(a) * r0), P(0, 0, .5 + math.sin(a) * .455, .5 - math.cos(a) * .455)], fill=INK, width=K * (2 if i % 5 else 6))
    for i, t in enumerate('XII I II III IV V VI VII VIII IX X XI'.split()): a = i * math.pi / 6; text(d, P(0, 0, .5 + math.sin(a) * .32, .5 - math.cos(a) * .32), t, ser(21), INK)
    text(d, P(0, 0, .5, .64), 'TOLLIVER', ser(12), RED)
    # newspaper
    text(d, P(1, 0, .5, .1), 'The Daily Bubble', ser(27), INK); d.line([P(1, 0, .06, .17), P(1, 0, .94, .17)], fill=INK, width=3); text(d, P(1, 0, .5, .255), 'POOL STILL WET,\nGUESTS CONFIRM', big(17), INK)
    d.rectangle([P(1, 0, .08, .36), P(1, 0, .5, .64)], fill='#8b8578'); d.ellipse([P(1, 0, .2, .4), P(1, 0, .4, .6)], fill='#cfc6b0')
    for c in range(2):
        for i in range(24):
            y = .37 + i * .025
            if c == 0 and y < .66: continue
            d.rectangle([P(1, 0, .08 + c * .46, y), P(1, 0, .08 + c * .46 + (.38 if i % 7 else .22), y + .009)], fill='#6d675d')
    # menu on slate
    d.rectangle([P(2, 0, 0, 0), P(2, 0, 1, 1)], fill='#1d2523'); text(d, P(2, 0, .5, .1), 'LOW TIDE CAFÉ', big(20), '#f4e9d0'); d.line([P(2, 0, .15, .17), P(2, 0, .85, .17)], fill=GOLD, width=4)
    for i, (a, b) in enumerate((('Coffee', '3'), ('Coffee, dry', '4'), ('Kelp cake', '5'), ('Cake without kelp', '9'), ('Soup of the sea', '6'), ('Water', 'free'))): y = .27 + i * .108; d.text(P(2, 0, .08, y), a, fill='#f0e6cf', font=med(14), anchor='lm'); d.text(P(2, 0, .93, y), b, fill=GOLD, font=med(14), anchor='rm')
    # crest on teal
    d.rectangle([P(3, 0, 0, 0), P(3, 0, 1, 1)], fill='#0d4c50')
    for i in range(24): a = i * math.pi / 12; d.line([P(3, 0, .5, .5), P(3, 0, .5 + math.sin(a) * .47, .5 - math.cos(a) * .47)], fill=GOLD, width=K * 3)
    d.ellipse([P(3, 0, .14, .14), P(3, 0, .86, .86)], fill='#0d4c50', outline=GOLD, width=K * 5); d.ellipse([P(3, 0, .18, .18), P(3, 0, .82, .82)], outline=GOLD, width=K * 2); text(d, P(3, 0, .5, .47), 'TD', big(92), GOLD)
    for i in range(3): d.arc([P(3, 0, .3 + i * .133, .68), P(3, 0, .3 + i * .133 + .133, .76)], 180 if i % 2 else 0, 360 if i % 2 else 180, fill=GOLD, width=K * 4)
    # world map with a rather large ocean
    d.rectangle([P(0, 1, 0, 0), P(0, 1, 2, 1)], fill='#7fb0a8')
    for i in range(1, 24): d.line([P(0, 1, i / 12, 0), P(0, 1, i / 12, 1)], fill='#6fa199', width=2)
    for i in range(1, 12): d.line([P(0, 1, 0, i / 12), P(0, 1, 2, i / 12)], fill='#6fa199', width=2)
    r = np.random.default_rng(21)
    for cx, cy, w, h in ((.35, .3, .3, .16), (.52, .64, .12, .2), (1.05, .28, .14, .1), (1.1, .52, .16, .22), (1.45, .28, .38, .17), (1.72, .7, .13, .08)):
        pts = [P(0, 1, cx + math.cos(a) * w * (.75 + .25 * r.random()), cy + math.sin(a) * h * (.7 + .4 * r.random())) for a in np.linspace(0, 2 * math.pi, 34)[:-1]]; d.polygon(pts, fill='#d7b878', outline='#7c5d33', width=4)
    d.ellipse([P(0, 1, .83, .52), P(0, 1, .87, .56)], fill=RED); text(d, P(0, 1, .85, .62), 'YOU ARE HERE', big(9), RED); d.rectangle([P(0, 1, 0, 0), P(0, 1, 2, .03)], fill='#eee6d2'); d.rectangle([P(0, 1, 0, .96), P(0, 1, 2, 1)], fill='#eee6d2')
    # sign of the vending machine
    z = Image.new('RGB', (q, q), '#fff2cf'); e = ImageDraw.Draw(z); [e.pieslice([-q * .4, -q * .4, q * 1.4, q * 1.4], i * 15, i * 15 + 7.5, fill='#f3b43c') for i in range(24)]; im.paste(z, tuple(int(v) for v in P(2, 1, 0, 0))); d.ellipse([P(2, 1, .16, .2), P(2, 1, .84, .82)], fill=RED); text(d, P(2, 1, .5, .45), 'FIZZ', big(56), '#fff4da'); text(d, P(2, 1, .5, .63), 'COLD. SALTY.', big(13), '#ffd98a')
    # stickers for the luggage
    d.rectangle([P(3, 1, 0, 0), P(3, 1, 1, 1)], fill=CREAM, outline=NAVY, width=K * 8); d.rectangle([P(3, 1, .07, .07), P(3, 1, .93, .6)], fill='#e9a53a'); d.polygon([P(3, 1, .07, .6), P(3, 1, .3, .25), P(3, 1, .46, .46), P(3, 1, .62, .2), P(3, 1, .93, .6)], fill=TEAL); d.rectangle([P(3, 1, .07, .52), P(3, 1, .93, .6)], fill=NAVY); text(d, P(3, 1, .5, .72), 'TOLLIVER DEEP', big(19), RED); text(d, P(3, 1, .5, .85), 'KEEP UPRIGHT, IF ANY', med(12), NAVY)
    # keys: piano on top, typewriter and cash register below
    d.rectangle([P(0, 2, 0, 0), P(0, 2, 4, .5)], fill='#f3efe4')
    for i in range(53): d.line([P(0, 2, i * 4 / 52, 0), P(0, 2, i * 4 / 52, .5)], fill='#8d887c', width=3)
    for i in range(52):
        if (i + 5) % 7 not in (2, 6): x = (i + .68) * 4 / 52; d.rectangle([P(0, 2, x, 0), P(0, 2, x + .045, .31)], fill='#111014')
    d.rectangle([P(0, 2, 0, .5), P(0, 2, 2, 1)], fill='#a8803f'); d.rectangle([P(2, 2, 0, .5), P(2, 2, 2, 1)], fill='#12302f')
    for j in range(4):
        for i in range(10):
            for ox, fc, tc in ((0, '#f6efdd', INK), (2, '#efe7d4', INK)): c = P(ox, 2, .14 + i * .19, .57 + j * .118); rr = 12 * K; d.ellipse([c[0] - rr, c[1] - rr, c[0] + rr, c[1] + rr], fill=fc, outline='#3a2f1e', width=4); text(d, c, '1234567890QWERTYUIOPASDFGHJKL.ZXCVBNM,?!'[j * 10 + i], med(11), tc)
    # can, bottle, letters, door number
    d.rectangle([P(0, 3, 0, 0), P(0, 3, 1, 1)], fill='#f7f3ea')
    for i in range(3): x = i / 3; d.rectangle([P(0, 3, x, .3), P(0, 3, x + .3333, .7)], fill='#b9b4a8'); text(d, P(0, 3, x + .1667, .5), 'FIZZ', big(27), '#ffffff')
    d.rectangle([P(0, 3, 0, .24), P(0, 3, 1, .27)], fill='#8a857b'); d.rectangle([P(0, 3, 0, .73), P(0, 3, 1, .76)], fill='#8a857b')
    d.rectangle([P(1, 3, 0, 0), P(1, 3, 1, 1)], fill='#efe3c4'); d.rectangle([P(1, 3, .04, .05), P(1, 3, .96, .95)], outline=GOLD, width=K * 4); text(d, P(1, 3, .5, .27), 'OLD\nBILGE', ser(40), RED); text(d, P(1, 3, .5, .6), 'AGED IN A BARREL.\nTHE BARREL SURVIVED.', med(11), INK); text(d, P(1, 3, .5, .82), '1927', ser(22), INK)
    d.rectangle([P(2, 3, 0, 0), P(2, 3, 1, 1)], fill='#f2e6cc'); d.rectangle([P(2, 3, .03, .03), P(2, 3, .97, .97)], outline=INK, width=K * 4); text(d, P(2, 3, .5, .3), 'MAIL TO THE\nSURFACE', big(24), INK); text(d, P(2, 3, .5, .62), 'Collected daily, tide\npermitting. Seal your\nenvelopes well.', med(14), INK)
    d.rectangle([P(3, 3, 0, 0), P(3, 3, 1, 1)], fill='#0b2b2c'); d.ellipse([P(3, 3, .04, .04), P(3, 3, .96, .96)], fill='#0d3d3f', outline=GOLD, width=K * 9); text(d, P(3, 3, .5, .5), 'Nº', ser(92), GOLD)
    return drawn(im, .45)
def poster(which):
    K = 2; W = 512 * K; H = 1024 * K; im = Image.new('RGB', (W * 2, H), CREAM); big = lambda s: font('Inter-Black.otf', int(s * K)); med = lambda s: font('Inter-Bold.otf', int(s * K))
    for side in range(2):
        t = Image.new('RGB', (W, H), CREAM); d = ImageDraw.Draw(t); k = which * 2 + side; X = lambda x: int(x * W); Y = lambda y: int(y * H)
        if k == 0:  # sun over the sea
            d.rectangle([0, 0, W, Y(.8)], fill='#f0b54a')
            for i in range(24): a = math.pi * (1 + i / 24); b = math.pi * (1 + (i + .5) / 24); d.polygon([(X(.5), Y(.5)), (X(.5) + math.cos(a) * W * 2, Y(.5) + math.sin(a) * W * 2), (X(.5) + math.cos(b) * W * 2, Y(.5) + math.sin(b) * W * 2)], fill='#f6cd74')
            d.ellipse([X(.22), Y(.36), X(.78), Y(.64)], fill='#d9482b'); d.rectangle([0, Y(.5), W, Y(.8)], fill=TEAL)
            for i in range(9): d.rectangle([X(.5 - .28 + i * .026), Y(.51 + i * .03), X(.5 + .28 - i * .026), Y(.52 + i * .03)], fill='#e98a3e')
            d.polygon([(X(.6), Y(.5)), (X(.9), Y(.5)), (X(.86), Y(.535)), (X(.66), Y(.535))], fill=NAVY); d.polygon([(X(.74), Y(.49)), (X(.74), Y(.36)), (X(.88), Y(.49))], fill=CREAM); text(d, (X(.5), Y(.87)), 'THE SURFACE', big(54), NAVY); text(d, (X(.5), Y(.94)), 'Visit before it dries out', med(25), RED)
        elif k == 1:  # the hotel under water
            d.rectangle([0, 0, W, Y(.8)], fill='#0b3f4d')
            for i in range(7): d.polygon([(X(-.1 + i * .2), 0), (X(.02 + i * .2), 0), (X(-.2 + i * .26), Y(.8)), (X(-.4 + i * .26), Y(.8))], fill='#125767')
            for i, (x, w, h) in enumerate(((.12, .16, .2), (.3, .16, .34), (.5, .22, .5), (.72, .16, .34), (.88, .16, .2))): d.rectangle([X(x - w / 2), Y(.8 - h), X(x + w / 2), Y(.8)], fill='#f0d9a4' if i % 2 == 0 else '#e2b765'); d.pieslice([X(x - w / 2), Y(.8 - h - w * .25), X(x + w / 2), Y(.8 - h + w * .25)], 180, 360, fill=GOLD); [d.rectangle([X(x - w / 2 + .025 + a * .045), Y(.8 - h + .03 + b * .035), X(x - w / 2 + .045 + a * .045), Y(.8 - h + .05 + b * .035)], fill='#0b3f4d') for a in range(int(w / .047)) for b in range(int((h - .04) / .035))]
            text(d, (X(.5), Y(.87)), 'TOLLIVER DEEP', big(49), TEAL); text(d, (X(.5), Y(.94)), 'Sea view from every room', med(25), RED)
        elif k == 2:  # diver with a tray
            d.rectangle([0, 0, W, Y(.8)], fill='#c8412c'); d.ellipse([X(.08), Y(.12), X(.92), Y(.54)], fill='#e8a33d'); d.pieslice([X(.16), Y(.5), X(.84), Y(1.0)], 180, 360, fill=INK); d.ellipse([X(.28), Y(.22), X(.72), Y(.46)], fill='#d6a04a', outline=INK, width=K * 6); d.rectangle([X(.3), Y(.43), X(.7), Y(.5)], fill='#b9812f', outline=INK, width=K * 6); d.ellipse([X(.36), Y(.27), X(.64), Y(.41)], fill='#16353b', outline=INK, width=K * 6); d.arc([X(.4), Y(.29), X(.6), Y(.39)], 190, 250, fill='#9fd0cd', width=K * 7)
            d.polygon([(X(.42), Y(.53)), (X(.58), Y(.58)), (X(.58), Y(.53)), (X(.42), Y(.58))], fill=RED); d.rectangle([X(.72), Y(.2), X(.98), Y(.21)], fill=CREAM); d.line([(X(.78), Y(.62)), (X(.85), Y(.21))], fill=INK, width=K * 34); d.polygon([(X(.8), Y(.19)), (X(.9), Y(.19)), (X(.87), Y(.13)), (X(.83), Y(.13))], fill=TEAL); text(d, (X(.5), Y(.87)), 'ROOM SERVICE', big(49), INK); text(d, (X(.5), Y(.94)), 'We will find you', med(26), RED)
        else:  # luggage express
            d.rectangle([0, 0, W, Y(.8)], fill='#efe0bc'); [d.polygon([(0, Y(.05 + i * .13)), (W, Y(-.25 + i * .13)), (W, Y(-.19 + i * .13)), (0, Y(.11 + i * .13))], fill='#1a6f70' if i % 2 else '#d9a441') for i in range(9)]; d.rectangle([0, Y(.8), W, H], fill=CREAM)
            c = Image.new('RGBA', (X(.8), X(.6)), (0, 0, 0, 0)); e = ImageDraw.Draw(c); w, h = c.size; e.rounded_rectangle([w * .04, h * .2, w * .96, h * .97], h * .08, fill='#7c3a1f', outline=INK, width=K * 7); [e.rectangle([w * x, h * .2, w * (x + .07), h * .97], fill='#3d1c10') for x in (.2, .73)]; e.arc([w * .38, h * .02, w * .62, h * .4], 180, 360, fill=INK, width=K * 14); e.ellipse([w * .36, h * .4, w * .64, h * .78], fill=CREAM, outline=INK, width=K * 4); c = c.rotate(16, expand=True, resample=Image.BICUBIC); t.paste(c, (X(.5) - c.width // 2, Y(.42) - c.height // 2), c); text(d, (X(.5), Y(.87)), 'LUGGAGE\nEXPRESS', big(41), RED); text(d, (X(.5), Y(.955)), 'It arrives before you do', med(24), INK)
        d.rectangle([K * 9, K * 9, W - K * 9, H - K * 9], outline=INK, width=K * 5); im.paste(t, (side * W, 0))
    return drawn(im.resize((n, n), Image.LANCZOS), .5)
def books():
    K = 2; im = Image.new('RGB', (n * K, n * K)); d = ImageDraw.Draw(im); mt = Image.new('L', im.size, 0); g = ImageDraw.Draw(mt); ht = Image.new('L', im.size, 128); e = ImageDraw.Draw(ht); r = np.random.default_rng(3); w = 64 * K; H = 512 * K
    C = ['#6b1a1a', '#1a3d38', '#1f2452', '#61401a', '#4d4d42', '#73521f', '#331429', '#15151a']; T = ['TIDES', 'KNOTS', 'MOBY WHO', 'SOUP', 'PRESSURE', 'BUBBLES', 'EELS', 'RUST', 'KELP I', 'KELP II', 'KELP III', 'THE LEAK', 'VALVES', 'DRY LAND', 'ANCHORS', 'WET FEET', 'SQUID', 'THE PUMP', 'MANNERS', 'TIPPING', 'SONAR', 'SALT', 'CRABS', 'DAMP', 'OYSTERS', 'LOST KEYS', 'GILLS', 'THE BILL', 'NAPS', 'FOG', 'HULLS', 'WHY']
    for i in range(32):
        x = (i % 16) * w; y = (i // 16) * H; d.rectangle([x, y, x + w, y + H], fill=C[i % 8]); gold = GOLD if i % 3 else '#d8d0b8'
        for b in (.06, .09, .24, .76, .9) if i % 2 else (.1, .3, .7, .88, .93):
            t = K * int(r.integers(2, 6)); d.rectangle([x, y + b * H, x + w, y + b * H + t], fill=gold); g.rectangle([x, y + b * H, x + w, y + b * H + t], fill=255); e.rectangle([x, y + b * H - K * 5, x + w, y + b * H + K * 8], fill=190)
        s = T[i]; f = font('Caladea-Bold.ttf', int(min(46, 380 / len(s)) * K)); q = Image.new('L', (int(H * .44), w), 0); ImageDraw.Draw(q).text((q.width / 2, w / 2), s, fill=255, font=f, anchor='mm'); q = q.rotate(-90, expand=True); im.paste(gold, (x, int(y + H * .28)), q); mt.paste(255, (x, int(y + H * .28)), q); d.rectangle([x, y, x + K * 2, y + H], fill='#0b0a0a'); d.rectangle([x + w - K * 2, y, x + w, y + H], fill='#0b0a0a')
    a = np.asarray(im, np.float32) * (.86 + .2 * np.asarray(Image.fromarray((r.random((256, 256)) * 255).astype(np.uint8)).resize(im.size, Image.BICUBIC), np.float32)[..., None] / 255); return drawn(Image.fromarray(a.clip(0, 255).astype(np.uint8)), .42, 3, mt, height=ht)

def leaves():
    K = 3; N = n * K; im = Image.new('RGB', (N, N), '#35521f'); al = Image.new('L', (N, N), 0); hh = Image.new('L', (N, N), 110); d, a, h = ImageDraw.Draw(im), ImageDraw.Draw(al), ImageDraw.Draw(hh); r = np.random.default_rng(9); q = N // 4
    def leaf(pts, col, up=170): d.polygon(pts, fill=col); a.polygon(pts, fill=255); h.polygon(pts, fill=up)
    def green(k=1.): b = r.uniform(.8, 1.15) * k; return tuple(int(min(255, c * b)) for c in (86, 122, 52))
    def feather(x0, count, reach, wide, droop, tip):  # leaflets on both sides of a rib, base at the bottom
        for i in range(count):
            t = i / count; y = N - N * (.03 + .95 * t); L = q * .5 * reach * (min(1, .3 + t * 4)) * (1 - max(0, t - tip) / (1 - tip) * .85); w = q * wide * (1.1 - t * .5)
            for s in (-1, 1):
                a0 = droop + r.uniform(-.05, .05) - t * .5; ux, uy = math.cos(a0) * s, -math.sin(a0); px, py = -uy, ux; c = green(); x = x0 + q / 2; ex, ey = x + ux * L, y + uy * L
                leaf([(x, y), (x + ux * L * .3 + px * w, y + uy * L * .3 + py * w), (x + ux * L * .75 + px * w * .7, y + uy * L * .75 + py * w * .7), (ex, ey), (x + ux * L * .75 - px * w * .7, y + uy * L * .75 - py * w * .7), (x + ux * L * .3 - px * w, y + uy * L * .3 - py * w)], c, int(r.integers(120, 215))); d.line([(x, y), (ex, ey)], fill=tuple(int(v * 1.25) for v in c), width=K)
        d.line([(x0 + q / 2, N), (x0 + q / 2, N * .03)], fill='#a3a55c', width=K * 5); a.line([(x0 + q / 2, N), (x0 + q / 2, N * .03)], fill=255, width=K * 5); h.line([(x0 + q / 2, N), (x0 + q / 2, N * .03)], fill=255, width=K * 5)
    feather(0, 44, .98, .028, .75, .75); feather(q, 34, .95, .05, .22, .35)
    # broad leaf with slits (upper half of the third column)
    def broad(x0, y0, w, H, slits, base):
        cx = x0 + w / 2; out = []
        for i in range(61): t = i / 60; e = math.sin(math.pi * min(1, t ** .75)) ** .8 * w * .48; out.append((t, e))
        pts = [(cx - e, y0 + H * (1 - t)) for t, e in out] + [(cx + e, y0 + H * (1 - t)) for t, e in reversed(out)]; leaf(pts, base, 150)
        for i in range(1, 11): t = i / 11; [d.line([(cx, y0 + H * (1 - t * .93)), (cx + s * w * .5, y0 + H * (1 - t * .93 - .13))], fill=tuple(int(v * 1.22) for v in base), width=K * 2) or h.line([(cx, y0 + H * (1 - t * .93)), (cx + s * w * .5, y0 + H * (1 - t * .93 - .13))], fill=210, width=K * 6) for s in (-1, 1)]
        if slits:
            for i in range(1, 7):
                for s in (-1, 1): t = i / 7.4 + .03; y = y0 + H * (1 - t); a.polygon([(cx + s * w * .17, y - H * .045), (cx + s * w * .52, y - H * .155), (cx + s * w * .52, y - H * .105)], fill=0)
        d.line([(cx, y0 + H), (cx, y0 + H * .04)], fill='#a9b46a', width=K * 4); h.line([(cx, y0 + H), (cx, y0 + H * .04)], fill=255, width=K * 5)
    broad(2 * q, 0, q, 2 * q, True, (60, 104, 48))
    # blade: long leaf, whole width
    d.rectangle([2 * q, 2 * q, 3 * q, 4 * q], fill=(78, 118, 50)); pts = [(2 * q + q / 2 + s * q * .47 * max(.02, (1 - max(0, (t - .4) / .6) ** 2.4) * (.45 + .55 * min(1, t / .3))), 4 * q - 2 * q * t) for s, ts in ((-1, np.linspace(0, .995, 40)), (1, np.linspace(.995, 0, 40))) for t in ts]
    leaf(pts, (78, 118, 50), 140); [d.line([(2 * q + i * q / 14, 4 * q), (2 * q + i * q / 14, 2 * q)], fill=(92, 134, 58) if i % 2 else (68, 104, 44), width=K * 3) or h.line([(2 * q + i * q / 14, 4 * q), (2 * q + i * q / 14, 2 * q)], fill=190, width=K * 5) for i in range(1, 14)]
    # strands of ivy (upper half of the last column)
    d.line([(3.5 * q, 0), (3.5 * q, 2 * q)], fill='#6b5a34', width=K * 5); a.line([(3.5 * q, 0), (3.5 * q, 2 * q)], fill=255, width=K * 5)
    for i in range(46):
        y = 2 * q * (i + .5) / 46; x = 3.5 * q + r.uniform(-.24, .24) * q; s = q * r.uniform(.1, .17); t = r.uniform(-1, 1) + math.pi / 2; c = green(r.uniform(.8, 1.15)); star = [(0, 1.0), (.35, .35), (.95, .45), (.55, -.1), (.6, -.75), (0, -.45), (-.6, -.75), (-.55, -.1), (-.95, .45), (-.35, .35)]
        p = [(x + s * (u * math.cos(t) - v * math.sin(t)), min(2 * q - 2, max(1, y + s * (u * math.sin(t) + v * math.cos(t))))) for u, v in star]; leaf(p, c, int(r.integers(120, 240))); d.line([p[5], p[0]], fill=tuple(int(v * 1.35) for v in c), width=K)
    # blossom, white so that it can be tinted; moss next to it
    d.rectangle([3 * q, 2 * q, 4 * q, 4 * q], fill='#e8e2d6'); cx, cy = 3.5 * q, 3.5 * q
    for k, (m, R) in enumerate(((8, .48), (8, .34), (6, .2))):
        for i in range(m): t = (i + k * .5) / m * 2 * math.pi; ux, uy = math.cos(t), math.sin(t); L = q * R; leaf([(cx, cy), (cx + ux * L * .6 - uy * L * .33, cy + uy * L * .6 + ux * L * .33), (cx + ux * L, cy + uy * L), (cx + ux * L * .6 + uy * L * .33, cy + uy * L * .6 - ux * L * .33)], tuple([int(226 + k * 10 - i % 2 * 12)] * 3), 130 + k * 40)
    d.ellipse([cx - q * .07, cy - q * .07, cx + q * .07, cy + q * .07], fill='#e0b040')
    s = drawn(im, .42, 5, height=hh.filter(ImageFilter.GaussianBlur(2 * K)), alpha=al); return s
def rug():
    K = 2; W = n * K; im = Image.new('RGB', (W, W), '#5e1418'); d = ImageDraw.Draw(im); c = W / 2
    for i, col in ((.0, '#2a1a14'), (.012, GOLD), (.02, '#12383b'), (.085, GOLD), (.093, '#5e1418')): d.rectangle([W * i, W * i * 1.3, W * (1 - i), W * (1 - i * 1.3)], fill=col)
    for i in range(26): x = W * (.03 + i * .0372); [d.polygon([(x, y0), (x + W * .0186, y0 + W * .05 * s), (x + W * .0372, y0)], fill=GOLD if i % 2 else '#a9372b') for y0, s in ((W * .045, 1), (W * .955, -1))]
    for i in range(20): y = W * (.12 + i * .038); [d.polygon([(x0, y), (x0 + W * .036 * s, y + W * .019), (x0, y + W * .038)], fill=GOLD if i % 2 else '#a9372b') for x0, s in ((W * .034, 1), (W * .966, -1))]
    for k, (rr, col) in enumerate(((.33, GOLD), (.32, '#12383b'), (.25, GOLD), (.24, '#7c1d1e'), (.13, GOLD), (.12, '#e4d2a4'))): d.ellipse([c - W * rr, c - W * rr, c + W * rr, c + W * rr], fill=col)
    for i in range(32): t = i / 32 * 2 * math.pi; d.line([(c + math.cos(t) * W * .125, c + math.sin(t) * W * .125), (c + math.cos(t) * W * .325, c + math.sin(t) * W * .325)], fill=GOLD, width=K * 3); d.ellipse([c + math.cos(t) * W * .285 - W * .012, c + math.sin(t) * W * .285 - W * .012, c + math.cos(t) * W * .285 + W * .012, c + math.sin(t) * W * .285 + W * .012], fill='#a9372b')
    for sx in (0, 1):
        for sy in (0, 1): [d.arc([W * (.1 + sx * .8) - W * .03 * j, W * (.12 + sy * .76) - W * .03 * j, W * (.1 + sx * .8) + W * .03 * j, W * (.12 + sy * .76) + W * .03 * j], 0, 360, fill=GOLD, width=K * 4) for j in range(1, 7)]
    w = scan('acg_carpet_005', gray=1, level=.55, tile=4); s = drawn(im, .12); s.c = cl(s.c * (.45 + w.c)); s.n = w.n * .8; return s

LAYER = {
    'brass': lambda: brass(), 'steel': lambda: metal(), 'wood': lambda: scan('st_mahogany_000', level=.2, gloss=.68), 'oak': lambda: scan('acg_wood_066', gray=.2, level=.42, gloss=.42), 'leather': lambda: scan('st_brown_leather_021', gray=1, level=.62, gloss=.52), 'tufted': lambda: scan('st_padded_leather_001', gray=1, level=.62, gloss=.52, bump=1.1),
    'fabric': lambda: scan('acg_fabric_026', gray=1, level=.66, gloss=.2), 'velvet': lambda: velvet(), 'wicker': lambda: scan('acg_wicker_001', gray=.3, level=.5, gloss=.35), 'marble': lambda: scan('acg_marble_006', level=.66, gloss=.85), 'black': lambda: scan('st_marble_038', (1.15, 1.1, 1), gloss=.88),
    'paint': lambda: plain(.86, .8), 'smooth': lambda: plain(.93, .12), 'card': lambda: scan('acg_cardboard_004', gray=1, level=.72, gloss=.22), 'soil': lambda: scan('acg_concrete_044_c', (.5, .36, .24), .6, .12, bump=4), 'books': books, 'print': printed, 'posters': lambda: poster(0), 'posters2': lambda: poster(1), 'leaves': leaves, 'rug': rug,
}
def brass():
    keep = S.N; S.N = n; f = S.Scan.__init__.__defaults__; S.Scan.__init__.__defaults__ = (n,); s = S.brass(); S.Scan.__init__.__defaults__ = f; S.N = keep; return s
def velvet():
    s = plain(.22, 2.2, 0, .6); f = scan('acg_fabric_036', gray=1, level=.6, tile=2); s.n += f.n * .5; h = s.g - s.g.mean(); s.c = cl(s.c * (1 + h[..., None] * 9)); return s
def metal():
    s = scan('cgbc_scratched_gold_001', gray=1, level=.62); s.m[:] = 1; s.g = cl(s.g - s.g.mean() + .72); return s

def objects():
    """four scanned objects on each layer; writes their place to scans.place.json"""
    L = [o['name'] for o in json.load(open(SC + '/scans.json'))]; meta = {o['name']: o for o in json.load(open(SC + '/scans.json'))}; res = {}
    for k in range(0, len(L), 4):
        c = np.zeros((n, n, 4), np.float32); c[..., 3] = 1; nn = np.zeros((n, n, 3), np.float32) + (.5, .5, 1); o = np.zeros((n, n, 3), np.float32) + (1, .5, 0); h = n // 2
        for i, name in enumerate(L[k:k + 4]):
            y, x = (i // 2) * h, (i % 2) * h; a = np.asarray(Image.open(f'{SC}/{name}.c.png').convert('RGBA'), np.float32) / 255; c[y:y + h, x:x + h] = a
            if not meta[name]['fish']: c[y:y + h, x:x + h, 3] = 1
            nn[y:y + h, x:x + h] = np.asarray(Image.open(f'{SC}/{name}.n.png').convert('RGB'), np.float32) / 255; ao = np.asarray(Image.open(f'{SC}/{name}.o.png').convert('RGB').resize((h, h), Image.BICUBIC), np.float32)[..., 0] / 255
            l = a[..., :3].mean(2); glaze = {'vaseA': .9, 'vaseB': .9, 'vaseC': .9, 'vaseD': .9, 'ewer': .9, 'cone': .78, 'harp': .72, 'helmetshell': .8, 'slitshell': .7, 'crab': .75, 'armchair': .62, 'sidechair': .62, 'stereo': .6, 'tooth': .6}.get(name, .62 if meta[name]['fish'] else .3)
            g = np.full((h, h), glaze, np.float32) + (l - l.mean()) * .15; m = np.zeros((h, h), np.float32)
            if meta[name]['rough']: q = np.asarray(Image.open(f'{SC}/{name}.r.png').convert('RGB').resize((h, h), Image.BICUBIC), np.float32) / 255; g = 1 - q[..., 1]; m = q[..., 2]
            if name == 'sax': m[:] = 1; g = np.maximum(g, .62); c[y:y + h, x:x + h, :3] = cl(a[..., :3] * 1.5 * np.array([1.05, .95, .75]))
            if name == 'crab': m[:] = 1
            o[y:y + h, x:x + h] = np.dstack([ao, cl(g), m]); res[name] = [k // 4, (i % 2) * .5, .5 - (i // 2) * .5]
        write(f'scan{k // 4}', Image.fromarray((c[::-1] * 255 + .5).astype(np.uint8), 'RGBA'), nn[::-1], o[::-1], any(meta[m]['fish'] for m in L[k:k + 4]))
    json.dump(res, open(SC + '/place.json', 'w'))

def write(name, c, nn, o, alpha):
    os.makedirs(OUT, exist_ok=True); t = 0; u8 = lambda a: (cl(a) * 255 + .5).astype(np.uint8)
    for k, im in (('c', c if alpha else c.convert('RGB')), ('n', Image.fromarray(u8(nn))), ('o', Image.fromarray(u8(o)).resize((512, 512), Image.LANCZOS))):
        p = f'{OUT}/{name}.{k}.avif'; im.save(p, quality={'c': 60, 'n': 58, 'o': 50}[k], subsampling='4:2:0' if k == 'c' else '4:4:4', speed=5); t += os.path.getsize(p)
    print(f'{name:9} {t // 1024:4} KB', flush=True)
def save(name):
    s = LAYER[name](); nn = np.dstack([s.n, np.ones((n, n))]); nn /= np.linalg.norm(nn, axis=2, keepdims=True); a = getattr(s, 'a', None); c = cl(s.c) ** (1 / 2.2)
    im = Image.fromarray((np.dstack([c, a if a is not None else np.ones((n, n))])[::-1] * 255 + .5).astype(np.uint8), 'RGBA'); write(name, im, nn[::-1] * .5 + .5, np.dstack([s.ao, s.g, s.m])[::-1], a is not None)
if __name__ == '__main__':
    want = sys.argv[3:] or [*LAYER, 'objects']
    for w in want: objects() if w == 'objects' else save(w)
