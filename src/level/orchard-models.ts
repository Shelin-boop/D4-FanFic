import { Quat, Rng, V3, add, cross, scale, v3 } from '../core/math';
import { Kit, type Rgb } from '../render/kit';
import { CrestPiece, SHIRT_GOLD, crestPieces, shirtPieces } from './orchard-crest';

const TAU = Math.PI * 2;
/** One pointed leaf, slightly folded along the middle, visible from both sides. */
function leaf(k: Kit, p: V3, along: V3, n: V3, l: number, c: Rgb) {
  const s = cross(along, n).norm(), w = l * 0.3, tip = add(p, scale(along, l)), mid = add(p, scale(along, l * 0.45)), a = add(mid, scale(s, w)).addS(n, l * 0.12), b = add(mid, scale(s, -w)).addS(n, l * 0.12), m = scale(n, -1);
  k.use('paint', c); k.tri(p, a, tip, n, n, n); k.tri(p, tip, b, n, n, n); k.tri(p, tip, a, m, m, m); k.tri(p, b, tip, m, m, m);
}
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const GREEN: [Rgb, Rgb] = [[0.1, 0.27, 0.06], [0.33, 0.6, 0.16]], GOLD: [Rgb, Rgb] = [[0.55, 0.3, 0.05], [0.98, 0.78, 0.22]], LINEN: [Rgb, Rgb] = [[0.14, 0.36, 0.62], [0.5, 0.8, 0.98]];

/** A clipped piece of hedge: a dark core and many leaves standing out of it. */
function hedge(k: Kit, polys: [number, number][][], h: number, size: number, tone: [Rgb, Rgb], seed: number, flowers = 0, spark = 0) {
  const r = new Rng(seed);
  for (const g of polys) {
    const inner = g.map(([x, y]) => [x, y] as [number, number]); k.use('paint', mix(tone[0], [0, 0, 0], 0.35)); k.plate(inner, h * 0.72);
    let area = 0; for (let i = 1; i < g.length - 1; i++) area += Math.abs((g[i][0] - g[0][0]) * (g[i + 1][1] - g[0][1]) - (g[i + 1][0] - g[0][0]) * (g[i][1] - g[0][1])) / 2;
    const put = (x: number, y: number, z: number, n: V3) => { const up = v3(r.range(-1, 1), r.range(-0.4, 1.2), r.range(-1, 1)), a = up.addS(n, -up.dot(n) + r.range(0.1, 0.9)).norm(); leaf(k, v3(x, y, z), a, add(n, r.dir().mul(0.45)).norm(), size * r.range(0.7, 1.3), mix(tone[0], tone[1], r.next() ** 1.3)); };
    const n = Math.ceil(area / (size * size * 0.3));
    for (let i = 0; i < n; i++) { // even spread over the fan of triangles
      let t = r.next() * area, j = 1; for (; j < g.length - 2; j++) { const s = Math.abs((g[j][0] - g[0][0]) * (g[j + 1][1] - g[0][1]) - (g[j + 1][0] - g[0][0]) * (g[j][1] - g[0][1])) / 2; if (t < s) break; t -= s; }
      let u = r.next(), v = r.next(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const x = g[0][0] + (g[j][0] - g[0][0]) * u + (g[j + 1][0] - g[0][0]) * v, y = g[0][1] + (g[j][1] - g[0][1]) * u + (g[j + 1][1] - g[0][1]) * v;
      if (spark && r.next() < spark) { k.use('glow', [1, 0.72, 0.3]); k.ball(v3(x, y, h * 1.05), v3(size * 0.13, size * 0.13, size * 0.13), 6, 4); }
      put(x, y, h * 0.7, v3(0, 0, 1)); if (i % 2) put(x, y, -h * 0.7, v3(0, 0, -1));
      if (flowers && r.next() < flowers) { const c = v3(x, y, h * 1.15), s = size * 0.42; for (let e = 0; e < 5; e++) { const a = (e / 5) * TAU; leaf(k, c, v3(Math.sin(a), Math.cos(a), 0.25).norm(), v3(0, 0, 1), s, [1, 0.96, 0.9]); } k.use('paint', [1, 0.72, 0.15]); k.ball(add(c, v3(0, 0, s * 0.15)), v3(s * 0.22, s * 0.22, s * 0.2), 6, 4); }
    }
    for (let i = 0; i < g.length; i++) { const a = g[i], b = g[(i + 1) % g.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), o = v3((b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0); for (let e = 0; e < l / (size * 0.42); e++) { const t = r.next(); put(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, r.range(-h, h) * 0.7, o); } }
  }
}
const crest = (c: CrestPiece) => () => { const k = new Kit(), bell = c.i > 6; hedge(k, c.polys, 0.055, 0.42 / c.s, bell ? GOLD : GREEN, 40 + c.i, bell ? 0 : 0.035, 0.06); return k; };
/** the shirt of the second picture: blue leaves with white blossoms */
const shirt = (c: CrestPiece) => () => { const k = new Kit(), gold = c.i >= SHIRT_GOLD; hedge(k, c.polys, 0.045, 0.25 / c.s, gold ? GOLD : LINEN, 80 + c.i, gold ? 0 : 0.05, 0.02); return k; };

function apple(skin: Rgb, blush: Rgb) {
  const k = new Kit(), P: [number, number][] = [[0.0001, -0.4], [0.12, -0.44], [0.28, -0.38], [0.42, -0.18], [0.48, 0.08], [0.42, 0.3], [0.26, 0.41], [0.12, 0.38], [0.0001, 0.28]];
  k.use('paint', skin); k.lathe(P, 18); k.use('paint', blush); k.push(v3(0, 0, 0), undefined, v3(1.006, 1.006, 1.006)); k.lathe(P.slice(2, 7), 8, 0.4, 2.7); k.pop();
  k.use('paint', [0.25, 0.15, 0.07]); k.cyl(v3(0, 0.28, 0), v3(0.05, 0.6, 0.02), 0.022, 0.03, 6); leaf(k, v3(0.03, 0.46, 0), v3(0.8, 0.35, 0.3).norm(), v3(-0.3, 0.9, 0).norm(), 0.36, [0.22, 0.5, 0.12]); return k;
}
function tomato() {
  const k = new Kit(), P: [number, number][] = [[0.0001, -0.38], [0.22, -0.36], [0.44, -0.18], [0.5, 0.04], [0.42, 0.26], [0.2, 0.35], [0.0001, 0.3]];
  k.use('paint', [0.86, 0.1, 0.045]); k.lathe(P, 20); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; leaf(k, v3(0, 0.33, 0), v3(Math.sin(a), 0.12, Math.cos(a)).norm(), v3(0, 1, 0), 0.34, [0.2, 0.46, 0.1]); } k.use('paint', [0.25, 0.45, 0.12]); k.cyl(v3(0, 0.3, 0), v3(0.03, 0.55, 0), 0.03, 0.03, 6); return k;
}
/** Two hedge halves that have grown shut across the path. */
function plug() { const k = new Kit(), o: [number, number][] = [[-5, -3], [-3, -5], [3, -5], [5, -3], [5, 3], [3, 5], [-3, 5], [-5, 3]]; hedge(k, [o], 0.6, 0.85, GREEN, 77, 0.03); return k; }
function grille() {
  const k = new Kit(), d: Rgb = [0.32, 0.33, 0.33]; k.use('metal', d);
  for (const s of [-1, 1]) { k.box(v3(0, s * 2.7, 0), v3(2.9, 0.2, 0.14)); k.box(v3(s * 2.7, 0, 0), v3(0.2, 2.6, 0.14)); }
  for (let i = -5; i <= 5; i++) k.box(v3(0, i * 0.46, 0), v3(2.55, 0.045, 0.16), 0.02, Quat.axis(1, 0, 0, 0.6)); for (const x of [-0.9, 0.9]) k.box(v3(x, 0, -0.08), v3(0.06, 2.6, 0.05));
  k.use('metal', [0.7, 0.55, 0.25]); for (const x of [-1, 1]) for (const y of [-1, 1]) k.cyl(v3(x * 2.7, y * 2.7, 0.1), v3(x * 2.7, y * 2.7, 0.2), 0.09, 0.09, 8); return k;
}

/** Wheel of a water valve, turns around z */
function valve() {
  const k = new Kit(); k.use('paint', [0.72, 0.08, 0.05]); k.push(v3(), Quat.axis(1, 0, 0, Math.PI / 2)); k.torus(0.95, 0.1, 36, 10); k.pop(); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; k.cyl(v3(Math.sin(a) * 0.12, Math.cos(a) * 0.12, 0), v3(Math.sin(a) * 0.93, Math.cos(a) * 0.93, 0), 0.075, 0.06, 8); }
  k.use('metal', [0.7, 0.55, 0.25]); k.cyl(v3(0, 0, -0.7), v3(0, 0, 0.16), 0.13, 0.13, 12); k.cyl(v3(0, 0, -0.08), v3(0, 0, 0.1), 0.24, 0.2, 14); return k;
}

/** Own objects of chapter 2, drawn by name: things use them with `model: 'name'`. */
export const models: Record<string, () => Kit> = {
  ...Object.fromEntries(crestPieces().map((c) => ['crest' + c.i, crest(c)])), ...Object.fromEntries(shirtPieces().map((c) => ['shirt' + c.i, shirt(c)])), plug, grille, valve, apple: () => apple([0.78, 0.09, 0.06], [0.9, 0.42, 0.1]), green: () => apple([0.45, 0.62, 0.1], [0.72, 0.6, 0.16]), orange: () => { const k = new Kit(); k.use('paint', [0.95, 0.42, 0.04]); k.ball(v3(), v3(0.46, 0.44, 0.46), 18, 10); k.use('paint', [0.2, 0.4, 0.1]); k.cyl(v3(0, 0.42, 0), v3(0, 0.52, 0), 0.05, 0.03, 6); leaf(k, v3(0, 0.46, 0), v3(0.9, 0.3, 0).norm(), v3(-0.3, 0.9, 0).norm(), 0.4, [0.2, 0.48, 0.12]); return k; }, tomato,
};
