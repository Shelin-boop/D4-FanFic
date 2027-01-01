import { Quat, Rng, V3, add, clamp, cross, scale, v3 } from '../core/math';
import { Kit, type Rgb } from '../render/kit';
import { JUICE } from './orchard-juice';
import { plants } from './orchard-plants';
import { CrestPiece, SHIRT_GOLD, crestPieces, shirtPieces } from './orchard-crest';

const TAU = Math.PI * 2;
/** One pointed leaf, slightly folded along the middle, visible from both sides. */
/** part: leaves and stem of a fruit take the surface of its skin, then the whole fruit is one mesh. There are thirty in the trees, and each part is drawn up to five times a picture. */
function leaf(k: Kit, p: V3, along: V3, n: V3, l: number, c: Rgb, part: 'paint' | 'enamel' = 'paint') {
  const s = cross(along, n).norm(), w = l * 0.3, tip = add(p, scale(along, l)), mid = add(p, scale(along, l * 0.45)), a = add(mid, scale(s, w)).addS(n, l * 0.12), b = add(mid, scale(s, -w)).addS(n, l * 0.12), m = scale(n, -1);
  k.use(part, c); k.tri(p, a, tip, n, n, n); k.tri(p, tip, b, n, n, n); k.tri(p, tip, a, m, m, m); k.tri(p, b, tip, m, m, m);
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

/** Colors the skin point by point, so that one color runs into the other. */
const blend = (a: Rgb, b: Rgb, t: number) => mix(a, b, clamp(t, 0, 1));
function ripen(k: Kit, f: (x: number, y: number, z: number) => Rgb) { const b = k.bufs.enamel!; for (let i = 0; i < b.pos.length / 3; i++) f(b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]).forEach((c, n) => { b.col[i * 4 + n] = clamp(c, 0, 1) * 255; }); }
function apple(skin: Rgb, blush: Rgb) {
  const k = new Kit(), P: [number, number][] = [[0.0001, -0.4], [0.12, -0.44], [0.28, -0.38], [0.38, -0.27], [0.445, -0.12], [0.48, 0.06], [0.46, 0.2], [0.39, 0.33], [0.26, 0.41], [0.12, 0.38], [0.0001, 0.28]];
  k.uvs = 0.02; /* smooth skin, no chips in the paint */ k.use('enamel', skin); k.lathe(P, 24);
  ripen(k, (x, y, z) => { const a = Math.atan2(x, z); return blend(blend(skin, blush, (Math.sin(a - 0.6) * 0.5 + 0.5) ** 2 * 0.9 + Math.sin(a * 11) * 0.05), blush, (y - 0.24) * 5 - Math.abs(Math.sin(a * 6)) * 0.3); });
  k.use('enamel', [0.25, 0.15, 0.07]); k.cyl(v3(0, 0.28, 0), v3(0.05, 0.6, 0.02), 0.022, 0.03, 6); leaf(k, v3(0.03, 0.46, 0), v3(0.8, 0.35, 0.3).norm(), v3(-0.3, 0.9, 0).norm(), 0.36, [0.22, 0.5, 0.12], 'enamel'); return k;
}
function tomato() {
  const k = new Kit(), P: [number, number][] = [[0.0001, -0.38], [0.22, -0.36], [0.44, -0.18], [0.5, 0.04], [0.42, 0.26], [0.2, 0.35], [0.0001, 0.3]];
  k.uvs = 0.02; k.use('enamel', [0.86, 0.1, 0.045]); k.lathe(P, 24); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; leaf(k, v3(0, 0.33, 0), v3(Math.sin(a), 0.12, Math.cos(a)).norm(), v3(0, 1, 0), 0.34, [0.2, 0.46, 0.1], 'enamel'); } k.use('enamel', [0.25, 0.45, 0.12]); k.cyl(v3(0, 0.3, 0), v3(0.03, 0.55, 0), 0.03, 0.03, 6); return k;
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

/** A big orange with two leaves. */
const rind = () => { const k = new Kit(); k.uvs = 0.02; k.use('enamel', [1, 0.6, 0.05]); k.ball(v3(), v3(0.46, 0.44, 0.46), 24, 14); ripen(k, (_x, y) => blend([1, 0.58, 0.04], [0.98, 0.66, 0.08], Math.abs(y) * 5 - 1.5)); k.uvs = 0.32; return k; };
function juicer() {
  const k = rind(); k.uvs = 0.02;
  k.use('enamel', [0.16, 0.34, 0.08]); k.cyl(v3(0, 0.42, 0), v3(0, 0.52, 0), 0.06, 0.04, 7); for (const s of [1, -1]) leaf(k, v3(0, 0.46, 0), v3(0.9 * s, 0.25, 0.3).norm(), v3(-0.25 * s, 0.9, 0).norm(), 0.46, [0.16, 0.45, 0.1], 'enamel'); return k;
}
/** The juice seen from above and from the side: its surface is at zero, the rest hangs under it. */
function juice() {
  const k = new Kit(), R = JUICE.r - 0.12, r = new Rng(5), N = 12; for (let i = 0; i < N; i++) { const t = i / (N - 1); k.use('glow', [1, 0.5 - t * 0.14, 0.03]); k.cyl(v3(0, -2 * (i + 1), 0), v3(0, -2 * i, 0), R, R, 40, false); }
  k.use('glow', [1, 0.56, 0.06]); k.lathe([[R, 0], [0.0001, 0.02]], 40); k.use('glow', [1, 0.8, 0.42]); k.torus(R - 0.14, 0.13, 40, 6); for (let i = 0; i < 46; i++) { const a = r.range(0, TAU), d = R * Math.sqrt(r.range(0.1, 0.95)), s = r.range(0.06, 0.2); k.ball(v3(Math.sin(a) * d, 0.02, Math.cos(a) * d), v3(s, s * 0.6, s), 8, 5); }
  for (let i = 0; i < 70; i++) { const a = r.range(0, TAU), s = r.range(0.04, 0.12); k.ball(v3(Math.sin(a) * R, -(r.next() ** 1.6) * 20, Math.cos(a) * R), v3(s, s, s), 6, 4); } return k;
}
/** The glass of the jug: only its bright edges beside the brass ribs, so that the juice stays clear. */
function jugglass() { const k = new Kit(), h = JUICE.rim - JUICE.foot; k.use('glass', [0.8, 0.95, 1]); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; for (const [x, w] of [[0.07, 0.022], [0.14, 0.009], [0.46, 0.014]]) k.lathe([[JUICE.r, 0.02], [JUICE.r, h]], 2, a + x - w, a + x + w); } return k; }
/** Brass wheel of the press, turns around the foot of the jug. */
function mill() {
  const k = new Kit(), a0 = 4.75, a1 = 7.05, n = 18; k.use('metal', [0.72, 0.52, 0.22]); k.lathe([[a0, 0.5], [a0 + 0.3, 0.7], [a0 + 0.3, -0.6], [a0, -0.6]].map(([r, y]) => [r, y] as [number, number]), 40);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; k.push(v3(Math.sin(a) * ((a0 + a1) / 2), 0.1, Math.cos(a) * ((a0 + a1) / 2)), Quat.axis(0, 1, 0, a).mul(Quat.axis(0, 0, 1, 0.5))); k.use('metal', i % 3 ? [0.72, 0.52, 0.22] : [0.66, 0.34, 0.2]); k.cyl(v3(0, 0, -(a1 - a0) / 2), v3(0, 0, (a1 - a0) / 2), 0.34, 0.2, 10); for (let e = 0; e < 5; e++) k.cyl(v3(0, 0, -0.95 + e * 0.45), v3(0, 0, -0.85 + e * 0.45), 0.46 - e * 0.03, 0.46 - e * 0.03, 10); k.pop(); }
  return k;
}

/** Paper lantern on a long cord. */
function paperlantern() {
  const k = new Kit(); k.use('glow', [1, 0.42, 0.1]); const P: [number, number][] = []; for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 + (i / 12) * Math.PI; P.push([Math.max(0.2, Math.cos(a) * 0.72) + (i % 2 ? 0.03 : 0), Math.sin(a) * 0.62]); } k.lathe(P, 18);
  k.use('metal', [0.2, 0.13, 0.08]); for (const y of [-0.64, 0.64]) k.cyl(v3(0, y - 0.05, 0), v3(0, y + 0.05, 0), 0.24, 0.24, 14); k.cyl(v3(0, 0.68, 0), v3(0, 26, 0), 0.012, 0.012, 4); k.use('cloth', [0.7, 0.1, 0.06]); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; k.cyl(v3(Math.sin(a) * 0.09, -1.15, Math.cos(a) * 0.09), v3(0, -0.68, 0), 0.016, 0.022, 4); } return k;
}
/** Moonflower: big white petals that shine from inside. */
function moonflower() {
  const k = new Kit(), r = new Rng(3); k.use('enamel', [0.1, 0.26, 0.08]); k.cyl(v3(0, 0, 0), v3(0.08, 1.05, 0.03), 0.05, 0.035, 7); for (let i = 0; i < 5; i++) leaf(k, v3(0, 0.1 + i * 0.1, 0), v3(Math.sin(i * 2.4), 0.45, Math.cos(i * 2.4)).norm(), v3(0, 1, 0), 0.75, [0.1, 0.3, 0.1]);
  const petal = (a: number, up: number, l: number, c: Rgb) => { const d = v3(Math.sin(a), up, Math.cos(a)).norm(), o = v3(0.08, 1.05, 0.03), s = cross(d, v3(0, 1, 0)).norm(), n = cross(s, d).norm(); k.use('glow', c); const at = (t: number, w: number) => add(add(add(o, scale(d, l * t)), scale(s, w * l)), scale(n, -t * t * 0.18 * l)); for (const [t0, w0, t1, w1] of [[0, 0.03, 0.35, 0.2], [0.35, 0.2, 0.72, 0.24], [0.72, 0.24, 1, 0.02]]) { const A = at(t0, -w0), B = at(t0, w0), C = at(t1, w1), D = at(t1, -w1), m = scale(n, -1); k.tri(A, B, C, n, n, n); k.tri(A, C, D, n, n, n); k.tri(A, C, B, m, m, m); k.tri(A, D, C, m, m, m); } };
  for (let i = 0; i < 9; i++) petal((i / 9) * TAU, 0.35, 0.82, [0.62, 0.78, 1]); for (let i = 0; i < 7; i++) petal((i / 7) * TAU + 0.3, 0.9, 0.6, [0.86, 0.92, 1]); k.use('glow', [1, 0.8, 0.3]); for (let i = 0; i < 12; i++) { const a = r.range(0, TAU), q = r.range(0, 0.12); k.ball(v3(0.08 + Math.sin(a) * q, 1.22 + r.range(0, 0.1), 0.03 + Math.cos(a) * q), v3(0.03, 0.03, 0.03), 5, 3); } return k;
}
const firefly = () => { const k = new Kit(); k.use('glow', [0.8, 1, 0.25]); k.ball(v3(), v3(0.055, 0.055, 0.055), 7, 5); return k; };
/** Stars just under the painted sky of the terraces, one piece. */
function starvault() { const k = new Kit(), r = new Rng(21); for (let i = 0; i < 260; i++) { const a = r.range(0.12, Math.PI - 0.12), z = r.range(-47, 47), s = 0.03 + r.next() ** 4 * 0.09; k.use('glow', r.next() < 0.2 ? [1, 0.85, 0.65] : [0.8, 0.9, 1]); k.ball(v3(Math.cos(a) * 31.4, Math.sin(a) * 19.5, z), v3(s, s, s), 5, 3); } return k; }

/** Own objects of chapter 2, drawn by name: things use them with `model: 'name'`. */
export const models: Record<string, () => Kit> = {
  ...plants, ...Object.fromEntries(crestPieces().map((c) => ['crest' + c.i, crest(c)])), ...Object.fromEntries(shirtPieces().map((c) => ['shirt' + c.i, shirt(c)])), plug, grille, valve, juicer, juice, jugglass, paperlantern, moonflower, firefly, starvault, mill, apple: () => apple([0.78, 0.09, 0.06], [0.9, 0.42, 0.1]), green: () => apple([0.45, 0.62, 0.1], [0.72, 0.6, 0.16]), orange: () => { const k = rind(); k.uvs = 0.02; k.use('enamel', [0.2, 0.4, 0.1]); k.cyl(v3(0, 0.42, 0), v3(0, 0.52, 0), 0.05, 0.03, 6); leaf(k, v3(0, 0.46, 0), v3(0.9, 0.3, 0).norm(), v3(-0.3, 0.9, 0).norm(), 0.4, [0.2, 0.48, 0.12], 'enamel'); return k; }, tomato,
};
