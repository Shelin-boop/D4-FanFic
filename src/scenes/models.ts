import { Quat, Rng, V3, v3 } from '../core/math';
import { Kit, Rgb } from '../render/kit';

/** Models that only appear in sequences: the ice outside, the hotel sign, the guests. */
const TAU = Math.PI * 2, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const BRASS: Rgb = [0.82, 0.62, 0.3], STEEL: Rgb = [0.5, 0.53, 0.57], GUN: Rgb = [0.2, 0.21, 0.24], ORANGE: Rgb = [0.93, 0.36, 0.1], CREAM: Rgb = [0.9, 0.87, 0.8];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** smooth noise, about -1..1 */
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return (s - Math.floor(s)) * 2 - 1; };
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - w) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * w; };
const ridge = (x: number, y: number) => 1 - Math.abs(noise(x, y)) * 2;
/** height of the ice at a point; flat around the shaft */
export const iceAt = (x: number, z: number) => {
  const r = Math.hypot(x, z), far = Math.min(1, Math.max(0, (r - 60) / 240));
  return far * (noise(x / 90, z / 90) * 9 + Math.max(0, ridge(x / 140 + 7, z / 140)) ** 3 * 26 + noise(x / 23, z / 23) * 1.6) + Math.min(1, Math.max(0, (r - 24) / 40)) * noise(x / 9, z / 9) * 0.35;
};

/** quad with its own color in every corner */
function shaded(k: Kit, p: [V3, V3, V3, V3], n: [V3, V3, V3, V3], c: [Rgb, Rgb, Rgb, Rgb]) {
  k.quad(...p, n); const col = k.bufs[k.part]!.col, at = col.length - 24;
  [0, 1, 2, 0, 2, 3].forEach((i, j) => { for (let q = 0; q < 3; q++) col[at + j * 4 + q] = Math.max(0, Math.min(1, c[i][q])) * 255; });
}
const iceColor = (p: V3): Rgb => {
  const crack = Math.max(0, ridge(p.x / 74 + 3, p.z / 74) - 0.8) * 5 + Math.max(0, ridge(p.x / 31 + 11, p.z / 31) - 0.9) * 5, dust = Math.max(0, noise(p.x / 55 + 5, p.z / 55)) * 0.7;
  return mix(mix(mix([0.5, 0.6, 0.7], [0.72, 0.77, 0.82], noise(p.x / 19, p.z / 19) * 0.5 + 0.5), [0.5, 0.42, 0.36], dust * 0.55), [0.14, 0.32, 0.46], Math.min(1, crack));
};
function ice() {
  const k = new Kit(); k.uvs = 0.06; const R: number[] = [17]; while (R[R.length - 1] < 1500) R.push(R[R.length - 1] * 1.05 + 0.4);
  const S = 160, P = (i: number, j: number) => { const a = (j / S) * TAU, x = Math.sin(a) * R[i], z = Math.cos(a) * R[i]; return v3(x, iceAt(x, z) - (R[i] ** 2) / 26000, z); };
  const N = (p: V3) => { const e = 0.8, r = Math.hypot(p.x, p.z) + 1e-6; return v3(iceAt(p.x - e, p.z) - iceAt(p.x + e, p.z) + (2 * e * p.x) / 13000, 2 * e, iceAt(p.x, p.z - e) - iceAt(p.x, p.z + e) + (2 * e * p.z) / 13000 + 0 * r).norm(); };
  for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < S; j++) {
    const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j); k.use('paint', [1, 1, 1]);
    shaded(k, [a, d, c, b], [N(a), N(d), N(c), N(b)], [iceColor(a), iceColor(d), iceColor(c), iceColor(b)]);
  }
  // blocks of ice, for the scale
  const g = new Rng(31); k.uvs = 0.2;
  for (let i = 0; i < 420; i++) { const a = g.range(0, TAU), q = 40 + g.next() ** 2 * 420, x = Math.sin(a) * q, z = Math.cos(a) * q, h = g.range(0.25, 1) ** 3 * 5 + 0.3; k.use('paint', mix([0.36, 0.52, 0.64], [0.8, 0.86, 0.9], g.next())); k.at(v3(x, iceAt(x, z) - (q * q) / 26000 + h * 0.15, z), ry(g.range(0, 6)).mul(rx(g.range(-0.5, 0.5))), () => k.ball(v3(), v3(h * g.range(0.7, 1.3), h * g.range(0.5, 1), h * g.range(0.7, 1.2)), 5 + (i % 3), 3)); }
  return k;
}
/** Gas giant, radius 1 */
function planet() {
  const k = new Kit(), rows = 64, C: Rgb[] = [[0.62, 0.45, 0.33], [0.8, 0.66, 0.5], [0.52, 0.34, 0.27], [0.86, 0.76, 0.62], [0.68, 0.5, 0.38], [0.44, 0.31, 0.3]];
  const band = (e: number, l: number): Rgb => { const t = (e / Math.PI + 0.5) * 13 + noise(e * 9, Math.sin(l) * 1.4 + 3) * 0.9 + noise(Math.sin(l) * 5 + 2, Math.cos(l) * 5 + e * 14) * 0.35, n = Math.floor(t), f = t - n; return mix(C[((n % 6) + 6) % 6], C[(((n + 1) % 6) + 6) % 6], f * f * (3 - 2 * f)); };
  for (let i = 0; i < rows; i++) { const A = -Math.PI / 2 + (i / rows) * Math.PI, B = A + Math.PI / rows, S = 96; for (let j = 0; j < S; j++) { const a = (j / S) * TAU, b = ((j + 1) / S) * TAU, Q = (e: number, l: number) => v3(Math.cos(e) * Math.sin(l), Math.sin(e), Math.cos(e) * Math.cos(l)), q: [V3, V3, V3, V3] = [Q(A, a), Q(A, b), Q(B, b), Q(B, a)]; shaded(k, q, q, [band(A, a), band(A, b), band(B, b), band(B, a)]); } }
  return k;
}
/** Thin rings around the planet, radius 1.35 to 2.1 */
function rings() {
  const k = new Kit(), n = 26; for (let i = 0; i < n; i++) { const a = 1.35 + (i / n) * 0.75, g = 0.25 + 0.5 * Math.abs(noise(i * 1.7, 9)); if (g < 0.32) continue; k.use('glow', [0.13 * g, 0.115 * g, 0.095 * g]); const S = 120; for (let j = 0; j < S; j++) { const p = (r: number, l: number) => v3(Math.sin((l / S) * TAU) * r, 0, Math.cos((l / S) * TAU) * r), b = a + 0.75 / n; k.quad(p(a, j), p(b, j), p(b, j + 1), p(a, j + 1)); k.quad(p(a, j), p(a, j + 1), p(b, j + 1), p(b, j)); } }
  return k;
}
/** The way down through the ice, 17 m wide, from the surface to 240 m below */
function shaft() {
  const k = new Kit(); k.uvs = 0.08; const S = 48, H = 60, rAt = (j: number, y: number) => 17 + noise(j * 0.55 + 40, y / 7) * 0.9 * Math.min(1, -y / 12);
  const P = (i: number, j: number) => { const y = -i * 4, a = (j / S) * TAU, r = rAt(j % S, y); return v3(Math.sin(a) * r, y, Math.cos(a) * r); }, N = (p: V3) => v3(-p.x, 0, -p.z).norm();
  for (let i = 0; i < H; i++) for (let j = 0; j < S; j++) { const a = P(i, j), b = P(i, j + 1), c = P(i + 1, j + 1), d = P(i + 1, j), t = i / H; k.use('paint', mix(mix([0.7, 0.82, 0.9], [0.2, 0.44, 0.62], Math.min(1, t * 1.5)), [0.55, 0.75, 0.86], Math.max(0, noise(j * 0.8, i * 0.5)) * 0.5)); k.quad(a, b, c, d, [N(a), N(b), N(c), N(d)]); }
  for (let i = 1; i <= 11; i++) { const y = -i * 20; k.at(v3(0, y, 0), undefined, () => { k.use('metal', GUN).torus(16.6, 0.34, 64, 8); for (let l = 0; l < 12; l++) k.at(v3(), ry((l / 12) * TAU), () => { k.use('metal', STEEL).box(v3(0, 0, 16.2), v3(0.5, 0.28, 0.3), 0.06); k.use('glow', [0.55, 0.85, 1]).box(v3(0, 0, 15.88), v3(0.36, 0.12, 0.05), 0.02); }); }); }
  k.use('metal', GUN); for (const s of [0, 1, 2, 3]) k.at(v3(), ry((s / 4) * TAU + 0.4), () => k.box(v3(0, -120, 16.4), v3(0.35, 120, 0.25), 0.05));
  return k;
}
/** Steel collar at the top of the shaft with lamps, mast, and the old reception hut */
function collar() {
  const k = new Kit(); k.uvs = 0.2;
  k.use('metal', STEEL).lathe([[17.0, -3], [17.0, 1.2], [17.6, 1.5], [20.5, 1.3], [22.5, -0.6]], 72);
  for (let i = 0; i < 24; i++) k.at(v3(), ry((i / 24) * TAU), () => { k.use('paint', i % 2 ? ORANGE : CREAM).box(v3(0, 1.45, 19), v3(1.5, 0.1, 0.9), 0.04); k.use('metal', GUN).box(v3(0, 1.8, 17.5), v3(0.12, 0.4, 0.12), 0.03); k.use('glow', i % 2 ? [1, 0.72, 0.35] : [1, 0.3, 0.12]).ball(v3(0, 2.3, 17.5), v3(0.16, 0.16, 0.16), 10, 6); });
  // hut
  k.at(v3(-31, 0, 8), ry(0.6), () => {
    k.use('paint', [0.36, 0.2, 0.13]).box(v3(0, 2.4, 0), v3(5, 2.6, 3.4), 0.2); k.use('paint', CREAM).box(v3(0, 5.2, 0), v3(5.6, 0.25, 4), 0.1); k.use('metal', BRASS).box(v3(0, 0.2, 0), v3(5.3, 0.25, 3.7), 0.08);
    k.use('glow', [1, 0.7, 0.34]); for (const x of [-3, -1, 1]) k.box(v3(x, 2.8, 3.42), v3(0.7, 0.9, 0.04), 0.02); k.use('metal', GUN).box(v3(3.4, 2, 3.45), v3(0.9, 1.9, 0.06), 0.03);
    k.use('metal', STEEL).cyl(v3(-4, 5, -2), v3(-4, 17, -2), 0.16, 0.08, 8); for (const y of [9, 12, 15]) k.box(v3(-4, y, -2), v3(1.4 - (y - 9) * 0.14, 0.05, 0.05), 0.01); k.use('glow', [1, 0.12, 0.05]).ball(v3(-4, 17.2, -2), v3(0.2, 0.2, 0.2), 10, 6);
    k.at(v3(2.5, 6.6, -1), rx(-0.7), () => { k.use('paint', CREAM).lathe([[0.05, 0], [1.1, 0.3], [1.8, 0.9]], 24); k.lathe([[1.8, 0.92], [1.1, 0.34], [0.05, 0.05]], 24); k.use('metal', GUN).cyl(v3(0, 0, 0), v3(0, 1.1, 0), 0.05, 0.05, 6); });
  });
  return k;
}
/** Way in at the bottom of the shaft: a floor with a brass ring, warm light below it. Looks towards +Z, so turn it upward */
function portal() {
  const k = new Kit(); k.uvs = 0.15;
  k.at(v3(), rx(Math.PI / 2), () => { k.use('metal', BRASS).torus(7.2, 0.7, 72, 14); k.use('metal', STEEL).torus(8.6, 0.5, 72, 10); });
  k.at(v3(), rx(Math.PI / 2), () => { k.use('metal', GUN).lathe([[18, 0], [12.4, 0.1], [12.2, 0.35], [8.4, 0.35]], 72); });
  for (let i = 0; i < 16; i++) k.at(v3(), rz((i / 16) * TAU + 0.1), () => { k.use('paint', i % 2 ? ORANGE : CREAM).box(v3(0, 10.4, 0.42), v3(0.9, 1.3, 0.05), 0.02); k.use('metal', STEEL).box(v3(0, 14.8, 0.3), v3(1.2, 1.6, 0.3), 0.1); });
  for (let i = 0; i < 20; i++) k.at(v3(), rz((i / 20) * TAU), () => { k.use('metal', BRASS).box(v3(0, 7.95, 0.3), v3(0.3, 0.5, 0.35), 0.08); k.use('glow', [1, 0.74, 0.36]).ball(v3(0, 7.2, 0.78), v3(0.15, 0.15, 0.12), 8, 6); });
  k.use('paint', [0.14, 0.3, 0.32]).cyl(v3(0, 0, -0.2), v3(0, 0, -26), 7.0, 7.0, 40, false);
  for (let j = 0; j < 40; j++) { const p = (z: number, a: number) => v3(Math.sin(a) * 6.8, Math.cos(a) * 6.8, z), A = (j / 40) * TAU, B = ((j + 1) / 40) * TAU; k.use('paint', [0.2, 0.38, 0.38]).quad(p(0, A), p(0, B), p(-26, B), p(-26, A)); k.quad(p(0, A), p(-26, A), p(-26, B), p(0, B)); }
  for (let z = -4; z > -26; z -= 5) k.at(v3(0, 0, z), rx(Math.PI / 2), () => { k.use('metal', BRASS).torus(6.7, 0.18, 48, 8); k.use('glow', [1, 0.8, 0.5]).torus(6.45, 0.05, 48, 6); });
  k.use('glow', [1, 0.82, 0.55]).at(v3(0, 0, -26), rx(Math.PI / 2), () => k.lathe([[6.8, 0], [0.001, 0.01]], 40));
  return k;
}

/* ---------------------------------------------------------------- letters, 1 high, width about 0.7 */
type Bar = [number, number, number, number]; // x0 y0 x1 y1
const GLYPH: Record<string, Bar[]> = {
  T: [[0, 1, 0.7, 1], [0.35, 1, 0.35, 0]], O: [[0.12, 1, 0.58, 1], [0.12, 0, 0.58, 0], [0, 0.12, 0, 0.88], [0.7, 0.12, 0.7, 0.88], [0, 0.88, 0.12, 1], [0.58, 1, 0.7, 0.88], [0, 0.12, 0.12, 0], [0.58, 0, 0.7, 0.12]],
  L: [[0, 1, 0, 0], [0, 0, 0.6, 0]], I: [[0, 1, 0, 0]], V: [[0, 1, 0.35, 0], [0.35, 0, 0.7, 1]], E: [[0, 1, 0, 0], [0, 1, 0.6, 1], [0, 0.52, 0.5, 0.52], [0, 0, 0.6, 0]],
  R: [[0, 1, 0, 0], [0, 1, 0.5, 1], [0.5, 1, 0.64, 0.88], [0.64, 0.88, 0.64, 0.64], [0.64, 0.64, 0.5, 0.52], [0.5, 0.52, 0, 0.52], [0.3, 0.52, 0.66, 0]], D: [[0, 1, 0, 0], [0, 1, 0.42, 1], [0, 0, 0.42, 0], [0.42, 1, 0.68, 0.74], [0.68, 0.74, 0.68, 0.26], [0.68, 0.26, 0.42, 0]],
  P: [[0, 1, 0, 0], [0, 1, 0.5, 1], [0.5, 1, 0.64, 0.88], [0.64, 0.88, 0.64, 0.62], [0.64, 0.62, 0.5, 0.5], [0.5, 0.5, 0, 0.5]],
};
const WIDE: Record<string, number> = { T: 0.7, O: 0.7, L: 0.6, I: 0, V: 0.7, E: 0.6, R: 0.66, D: 0.68, P: 0.64, ' ': 0.4 };
function glyph(k: Kit, ch: string, x: number, y: number, h: number, r: number, z = 0) { for (const [a, b, c, d] of GLYPH[ch] ?? []) { k.cyl(v3(x + a * h, y + b * h, z), v3(x + c * h, y + d * h, z), r, r, 8, false); k.ball(v3(x + a * h, y + b * h, z), v3(r, r, r), 8, 5).ball(v3(x + c * h, y + d * h, z), v3(r, r, r), 8, 5); } }
export const SIGN = 'TOLLIVER DEEP', SIGN_H = 2.1;
/** left edge of every letter of the sign, centered */
export const SIGN_X = (() => { const gap = 0.34, out: number[] = []; let x = 0; for (const c of SIGN) { out.push(x); x += WIDE[c] + gap; } const w = x - gap; return out.map((v) => (v - w / 2) * SIGN_H); })();
function signOff() {
  const k = new Kit(), w = -SIGN_X[0];
  k.use('metal', GUN); for (const y of [-0.5, SIGN_H + 0.5]) k.box(v3(0, y, -0.35), v3(w + 1.2, 0.1, 0.1), 0.03); for (let x = -w; x <= w + 0.1; x += w / 5) k.box(v3(x, SIGN_H / 2, -0.4), v3(0.07, SIGN_H / 2 + 0.6, 0.07), 0.02);
  k.use('paint', [0.2, 0.2, 0.22]); [...SIGN].forEach((c, i) => glyph(k, c, SIGN_X[i], 0, SIGN_H, 0.12)); return k;
}
const letter = (i: number) => () => { const k = new Kit(); k.use('glow', i < 9 ? [1, 0.46, 0.14] : [0.25, 0.8, 1]); glyph(k, SIGN[i], SIGN_X[i], 0, SIGN_H, 0.14, 0.04); return k; };

/* ---------------------------------------------------------------- people, seen from a distance */
interface Look { h: number; skin: Rgb; hair: Rgb; long?: boolean; bald?: boolean; robe?: Rgb; wide?: number; glass?: boolean; arm?: number }
function person({ h, skin, hair, long, bald, robe = [0.93, 0.92, 0.88], wide = 1, glass, arm = 0 }: Look) {
  const k = new Kit(), s = h / 1.75; k.uvs = 1.2; k.push(v3(), undefined, v3(s * wide, s, s * wide));
  k.use('paint', [0.86, 0.84, 0.8]); for (const x of [-0.11, 0.11]) k.box(v3(x, 0.05, -0.05), v3(0.06, 0.05, 0.14), 0.03);
  k.use('paint', skin); for (const x of [-0.1, 0.1]) k.cyl(v3(x, 0.05, 0), v3(x, 0.45, 0), 0.05, 0.06, 8);
  k.use('cloth', robe).lathe([[0.25, 0.36], [0.23, 0.6], [0.19, 0.95], [0.2, 1.1], [0.23, 1.32], [0.18, 1.44], [0.08, 1.5]], 18); k.lathe([[0.02, 0.42], [0.25, 0.36]], 18);
  k.use('cloth', mix(robe, [0.35, 0.5, 0.5], 0.5)).at(v3(0, 0.98, 0), undefined, () => k.torus(0.195, 0.022, 20, 6)); k.box(v3(0.05, 0.86, -0.2), v3(0.02, 0.12, 0.012), 0.006).box(v3(0.1, 0.88, -0.19), v3(0.02, 0.1, 0.012), 0.006);
  k.use('cloth', mix(robe, [1, 1, 1], 0.4)); for (const x of [-1, 1]) k.cyl(v3(x * 0.1, 1.46, -0.07), v3(x * 0.02, 1.05, -0.2), 0.03, 0.026, 6);
  for (const x of [-1, 1]) { const up = x > 0 ? arm : 0, e = up ? v3(x * 0.36, 1.45 + up * 0.18, -0.1) : v3(x * 0.3, 1.08, -0.02), g = up ? v3(x * 0.3, 1.62 + up * 0.3, -0.12) : v3(x * 0.24, 0.86, -0.2); k.use('cloth', robe).cyl(v3(x * 0.19, 1.38, 0), e, 0.075, 0.07, 9).cyl(e, g, 0.07, 0.075, 9); k.use('paint', skin).ball(g.clone().add(v3(0, up ? 0.06 : -0.04, -0.02)), v3(0.045, 0.06, 0.04), 8, 6); if (glass && x < 0) { k.use('glass', [0.5, 0.08, 0.12]).cyl(g.clone().add(v3(0, 0.04, -0.06)), g.clone().add(v3(0, 0.14, -0.06)), 0.02, 0.05, 10); } }
  k.use('paint', skin).cyl(v3(0, 1.46, 0), v3(0, 1.56, 0), 0.052, 0.05, 10).ball(v3(0, 1.67, -0.005), v3(0.092, 0.12, 0.105), 16, 12); k.box(v3(0, 1.655, -0.112), v3(0.013, 0.024, 0.016), 0.008);
  if (!bald) { k.use('paint', hair).ball(v3(0, 1.695, 0.012), v3(0.104, 0.116, 0.112), 16, 10, -0.12, 1); k.ball(v3(0, 1.655, 0.045), v3(0.1, 0.11, 0.085), 14, 8); if (long) k.ball(v3(0, 1.53, 0.075), v3(0.1, 0.17, 0.06), 14, 8); }
  k.pop(); return k;
}
const LOOKS: Look[] = [
  { h: 1.62, skin: [0.82, 0.64, 0.54], hair: [0.9, 0.9, 0.88], glass: true }, { h: 1.8, skin: [0.33, 0.2, 0.14], hair: [0.05, 0.04, 0.04], wide: 1.12 }, { h: 1.68, skin: [0.72, 0.5, 0.36], hair: [0.12, 0.07, 0.05], long: true, arm: 1 }, { h: 1.76, skin: [0.86, 0.68, 0.58], hair: [0.5, 0.3, 0.14] },
  { h: 1.58, skin: [0.8, 0.62, 0.5], hair: [0.75, 0.74, 0.72], wide: 1.08 }, { h: 1.84, skin: [0.84, 0.66, 0.56], hair: [0, 0, 0], bald: true, wide: 1.2, glass: true }, { h: 1.7, skin: [0.5, 0.33, 0.23], hair: [0.06, 0.04, 0.04], long: true }, { h: 1.72, skin: [0.88, 0.7, 0.6], hair: [0.7, 0.36, 0.14], long: true, arm: 0.8 },
  { h: 1.24, skin: [0.6, 0.4, 0.28], hair: [0.05, 0.03, 0.03], long: true, arm: 1 }, { h: 1.79, skin: [0.84, 0.64, 0.5], hair: [0.1, 0.07, 0.05], arm: 0.9 },
];
export const PEOPLE = LOOKS.length;

/** Juno in the emergency suit, swimming: head towards +Y */
function suit() {
  const k = new Kit(); k.uvs = 1; k.use('cloth', ORANGE).lathe([[0.1, 0.5], [0.2, 0.62], [0.24, 0.95], [0.22, 1.25], [0.12, 1.4]], 16); k.use('paint', CREAM).ball(v3(0, 1.56, 0), v3(0.19, 0.2, 0.19), 18, 12); k.use('glass', [0.2, 0.35, 0.4]).ball(v3(0, 1.57, -0.06), v3(0.15, 0.14, 0.15), 16, 10);
  k.use('metal', GUN).box(v3(0, 1.05, 0.24), v3(0.17, 0.26, 0.08), 0.05); k.use('cloth', ORANGE); for (const s of [-1, 1]) { k.cyl(v3(s * 0.2, 1.28, 0), v3(s * 0.42, 1.55, -0.12), 0.08, 0.07, 9).cyl(v3(s * 0.42, 1.55, -0.12), v3(s * 0.34, 1.9, -0.2), 0.07, 0.055, 9); k.cyl(v3(s * 0.1, 0.55, 0), v3(s * 0.15, 0.1, 0.1 * s), 0.1, 0.08, 9).cyl(v3(s * 0.15, 0.1, 0.1 * s), v3(s * 0.13, -0.35, 0.22 * s), 0.08, 0.06, 9); }
  k.use('glow', [1, 0.92, 0.75]).ball(v3(0, 1.79, -0.08), v3(0.05, 0.03, 0.05), 10, 6); return k;
}
/** The reception bell */
function bell() {
  const k = new Kit(); k.uvs = 0.6; k.use('hide', [0.22, 0.1, 0.05]).cyl(v3(0, 0, 0), v3(0, 0.1, 0), 0.62, 0.58, 36); k.use('metal', BRASS).lathe([[0.56, 0.12], [0.55, 0.2], [0.5, 0.36], [0.38, 0.5], [0.2, 0.58], [0.06, 0.6]], 40); k.cyl(v3(0, 0.58, 0), v3(0, 0.72, 0), 0.035, 0.035, 12).ball(v3(0, 0.75, 0), v3(0.07, 0.05, 0.07), 14, 8); return k;
}
/** Rescue barge of the cooperative */
function barge() {
  const k = new Kit(); k.uvs = 0.25;
  k.use('paint', ORANGE).box(v3(0, 0, 0), v3(3.2, 1.5, 7), 0.5); k.use('paint', CREAM).box(v3(0, 1.7, -4), v3(2.4, 0.7, 2.2), 0.35).box(v3(0, 0.1, 0), v3(3.26, 0.4, 5.8), 0.1); k.use('glass', [0.08, 0.16, 0.2]).box(v3(0, 1.85, -6.1), v3(2, 0.42, 0.25), 0.1);
  k.use('metal', GUN); for (const s of [-1, 1]) for (const z of [-4, 4]) { k.cyl(v3(s * 3.9, -0.4, z - 1.6), v3(s * 3.9, -0.4, z + 1.6), 0.95, 0.85, 20); k.box(v3(s * 3.3, -0.2, z), v3(0.4, 0.25, 0.8), 0.1); } k.use('glow', [0.35, 0.7, 1]); for (const s of [-1, 1]) for (const z of [-4, 4]) k.at(v3(s * 3.9, -0.4, z + 1.62), rx(Math.PI / 2), () => k.lathe([[0.7, 0], [0.001, 0.03]], 18));
  k.use('glow', [1, 0.85, 0.6]); for (const s of [-1, 1]) k.ball(v3(s * 1.6, 0.3, -7.05), v3(0.28, 0.28, 0.12), 12, 8); k.use('glow', [1, 0.15, 0.05]).ball(v3(0, 2.6, -2.4), v3(0.16, 0.16, 0.16), 10, 6); return k;
}

/** Biscuit: a dented brass box with a round display. The face is separate so that it can go dark. Looks towards +Z, about 0.5 m high */
function biscuit() {
  const k = new Kit(); k.uvs = 0.9;
  k.use('metal', BRASS).box(v3(0, 0, 0), v3(0.27, 0.24, 0.16), 0.06); k.use('paint', [0.86, 0.42, 0.14]).box(v3(0, -0.26, 0), v3(0.2, 0.04, 0.12), 0.02); k.at(v3(0, 0.02, 0.15), rx(Math.PI / 2), () => { k.use('metal', STEEL).torus(0.18, 0.03, 40, 10); k.use('paint', [0.015, 0.025, 0.03]).lathe([[0.18, 0.012], [0.001, 0.02]], 32); k.lathe([[0.001, 0.021], [0.18, 0.012]], 32); });
  k.use('metal', GUN); for (const x of [-0.21, 0.21]) for (const y of [-0.18, 0.18]) k.ball(v3(x, y, 0.16), v3(0.018, 0.018, 0.012), 8, 5); k.cyl(v3(0.18, 0.24, 0), v3(0.22, 0.46, -0.03), 0.012, 0.007, 6).ball(v3(0.22, 0.47, -0.03), v3(0.025, 0.025, 0.025), 8, 6);
  k.use('metal', STEEL).cyl(v3(-0.1, 0, -0.16), v3(-0.1, 0, -0.26), 0.035, 0.035, 10).cyl(v3(0.1, 0, -0.16), v3(0.1, 0, -0.26), 0.035, 0.035, 10);
  // a cookie as a badge: the face Biscuit uses on the ship's display
  k.at(v3(0.2, -0.168, 0.158), rx(Math.PI / 2), () => { k.use('paint', [0.72, 0.42, 0.16]).lathe([[0.058, 0], [0.056, 0.01], [0.044, 0.016], [0.001, 0.018]], 28); k.use('paint', [0.11, 0.045, 0.02]); for (const [x, z] of [[0.018, 0.012], [-0.022, 0.02], [-0.008, -0.022], [0.028, -0.018], [-0.034, -0.006], [0.004, 0.036]]) k.ball(v3(x, 0.0165, z), v3(0.0085, 0.0045, 0.0085), 8, 5); });
  return k;
}
const face = (mood: 'calm' | 'happy' | 'brave', open = false) => () => {
  const k = new Kit(); k.use('glow', [0.35, 1, 0.8]); const z = 0.176; for (const x of [-0.062, 0.062]) { if (mood === 'happy') for (let i = 0; i < 6; i++) { const a = Math.PI * (i / 6), b = Math.PI * ((i + 1) / 6); k.cyl(v3(x + Math.cos(a) * 0.026, 0.045 + Math.sin(a) * 0.026, z), v3(x + Math.cos(b) * 0.026, 0.045 + Math.sin(b) * 0.026, z), 0.008, 0.008, 6); } else k.ball(v3(x, 0.055, z), v3(0.02, mood === 'brave' ? 0.013 : 0.03, 0.008), 12, 8); }
  if (open) { k.ball(v3(0, -0.055, z), v3(0.034, 0.024, 0.008), 14, 8); return k; }
  const w = mood === 'happy' ? 0.075 : 0.045, c = mood === 'happy' ? -0.04 : mood === 'brave' ? 0.0 : -0.008; for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 - 1, b = ((i + 1) / 8) * 2 - 1, y = (t: number) => -0.055 + c * (1 - t * t); k.cyl(v3(a * w, y(a), z), v3(b * w, y(b), z), 0.007, 0.007, 6); } return k;
};
/** The shelf between the instruments where Biscuit's box sits: straps, a shelf with a rail, dials left and right. */
function seat() {
  const k = new Kit(); k.uvs = 0.7; k.use('paint', [0.1, 0.13, 0.12]).box(v3(0, 0, -0.34), v3(1.5, 0.75, 0.05), 0.04).box(v3(0, -0.36, -0.02), v3(1.5, 0.05, 0.3), 0.03); k.use('metal', BRASS).cyl(v3(-1.5, -0.27, 0.27), v3(1.5, -0.27, 0.27), 0.012, 0.012, 8);
  for (const x of [-1.2, -0.6, 0.6, 1.2]) k.cyl(v3(x, -0.32, 0.27), v3(x, -0.27, 0.27), 0.01, 0.01, 6); k.use('paint', [0.34, 0.16, 0.07]); for (const x of [-0.19, 0.19]) k.box(v3(x, 0.02, 0.162), v3(0.018, 0.25, 0.006), 0.003);
  for (const [x, y, r, t] of [[-0.62, 0.12, 0.15, 0.7], [-1.0, 0.05, 0.12, -0.5], [0.62, 0.14, 0.15, -0.9], [1.0, 0.02, 0.12, 0.3], [-0.64, 0.46, 0.09, 1.4], [0.66, 0.48, 0.09, -0.2]]) k.at(v3(x, y, -0.29), rx(Math.PI / 2), () => { k.use('metal', BRASS).torus(r, 0.014, 32, 8); k.use('paint', [0.4, 0.37, 0.28]).lathe([[r, 0.004], [0.001, 0.005]], 28); k.use('paint', [0.03, 0.03, 0.03]); for (let i = 0; i < 11; i++) k.at(v3(0, 0.007, 0), ry(-2.3 + i * 0.46), () => k.box(v3(0, 0, -r * 0.84), v3(i % 5 ? 0.0015 : 0.003, 0.001, r * (i % 5 ? 0.05 : 0.08)), 0.0003)); k.at(v3(0, 0.012, 0), ry(t), () => { k.use('paint', [0.6, 0.1, 0.04]).box(v3(0, 0, -r * 0.4), v3(0.005, 0.002, r * 0.42), 0.001); }); });
  for (let i = 0; i < 5; i++) { k.use('glow', i === 1 ? [0.9, 0.35, 0.08] : [0.08, 0.32, 0.28]).ball(v3(-0.36 - i * 0.07, -0.16, -0.285), v3(0.013, 0.013, 0.013), 8, 5); }
  k.use('glow', [0.55, 0.4, 0.16]); for (let i = 0; i < 4; i++) k.box(v3(0.42 + i * 0.09, -0.16, -0.287), v3(0.028, 0.016, 0.004), 0.002); return k;
}
/** Coffee machine in the wine cellar. Display towards +Z, 1.1 m wide; Biscuit's face fits at (0, 0.62, 0.21) */
function coffee() {
  const k = new Kit(); k.uvs = 0.8;
  k.use('paint', [0.4, 0.035, 0.045]).box(v3(0, 0.62, 0), v3(0.55, 0.2, 0.32), 0.09); k.use('paint', [0.62, 0.55, 0.42]).box(v3(0, 0.62, 0.02), v3(0.5, 0.13, 0.312), 0.03).box(v3(0, 0.25, -0.16), v3(0.52, 0.22, 0.16), 0.05); k.use('metal', STEEL).box(v3(0, 0.05, 0), v3(0.58, 0.05, 0.36), 0.03); k.use('paint', [0.05, 0.05, 0.05]); for (let i = 0; i < 15; i++) k.box(v3(-0.42 + i * 0.06, 0.101, 0.12), v3(0.012, 0.002, 0.2), 0.001); k.use('metal', BRASS).box(v3(0, 0.84, 0), v3(0.5, 0.025, 0.28), 0.015);
  for (const x of [-0.28, 0.28]) { k.use('metal', GUN).cyl(v3(x, 0.44, 0.1), v3(x, 0.36, 0.1), 0.055, 0.05, 14); k.cyl(v3(x, 0.4, 0.12), v3(x, 0.38, 0.34), 0.02, 0.026, 8); k.use('metal', STEEL).cyl(v3(x + 0.2, 0.6, 0.3), v3(x + 0.22, 0.3, 0.33), 0.009, 0.007, 6); k.use('paint', CREAM).at(v3(x, 0.1, 0.12), undefined, () => { k.lathe([[0.03, 0], [0.05, 0.03], [0.058, 0.09], [0.052, 0.09], [0.044, 0.04]], 18); k.use('paint', [0.3, 0.17, 0.09]).lathe([[0.053, 0.082], [0.001, 0.084]], 18); }); }
  k.at(v3(0, 0.64, 0.325), rx(Math.PI / 2), () => { k.use('metal', BRASS).torus(0.17, 0.02, 36, 8); k.use('paint', [0.015, 0.025, 0.03]).lathe([[0.17, 0.03], [0.001, 0.034]], 32); });
  for (let i = 0; i < 5; i++) { k.use('metal', BRASS).ball(v3(-0.46 + (i % 5) * 0.06, 0.56, 0.32), v3(0.018, 0.018, 0.014), 8, 5); } for (let i = 0; i < 7; i++) k.use('paint', CREAM).at(v3(-0.4 + i * 0.13, 0.87, -0.02), undefined, () => k.lathe([[0.03, 0], [0.05, 0.03], [0.055, 0.08], [0.05, 0.08], [0.001, 0.02]], 14)); return k;
}
/** A piece of dark sea with small waves, 60 m wide */
function sea() {
  const k = new Kit(); k.uvs = 0.1; const n = 60, q = (i: number) => (i / n - 0.5) * 60, h = (x: number, z: number) => noise(x / 5, z / 5) * 0.35 + noise(x / 1.7 + 9, z / 1.7) * 0.12;
  const N = (x: number, z: number) => v3(h(x - 0.2, z) - h(x + 0.2, z), 0.4, h(x, z - 0.2) - h(x, z + 0.2)).norm(); k.use('metal', [0.05, 0.14, 0.17]);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const P = (a: number, b: number) => v3(q(a), h(q(a), q(b)), q(b)); const dn = (x: number, z: number) => N(x, z).mul(-1); k.quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), [dn(q(i), q(j)), dn(q(i + 1), q(j)), dn(q(i + 1), q(j + 1)), dn(q(i), q(j + 1))]); k.quad(P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j), [N(q(i), q(j)), N(q(i), q(j + 1)), N(q(i + 1), q(j + 1)), N(q(i + 1), q(j))]); } return k;
}
/** Air bubbles in a loose column, 1 m wide, 6 m high */
function bubbles() { const k = new Kit(), g = new Rng(8); k.use('glass', [0.6, 0.85, 0.95]); for (let i = 0; i < 90; i++) { const r = g.range(0.01, 0.07); k.ball(v3(g.range(-0.5, 0.5) * (1 + i / 60), g.range(0, 6), g.range(-0.5, 0.5) * (1 + i / 60)), v3(r, r * 0.85, r), 8, 5); } return k; }
/** Deep water all around: a little light from above, nothing below. 70 m wide */
function deep() {
  const k = new Kit(), S = 40, H = 40, c = (y: number): Rgb => { const u = Math.max(0, (y + 0.35) / 1.35), v = u * u; return [0.005 + 0.012 * v, 0.022 + 0.1 * v, 0.03 + 0.12 * v]; };
  const P = (i: number, j: number) => { const a = (i / H) * Math.PI, b = (j / S) * TAU; return v3(Math.sin(a) * Math.sin(b), Math.cos(a), Math.sin(a) * Math.cos(b)); };
  for (let i = 0; i < H; i++) for (let j = 0; j < S; j++) { const q = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)], y = (q[0].y + q[3].y) / 2; k.use('glow', c(y)); const w = q.map((p) => p.clone().mul(70)); k.quad(w[0], w[1], w[2], w[3]); k.quad(w[3], w[2], w[1], w[0]); } return k;
}
/** The surface seen from below: patches of light that get lost to the sides. 80 m wide */
function surface() {
  const k = new Kit(), n = 130, s = 80, q = (i: number) => (i / n - 0.5) * s, L = (x: number, z: number) => { const r = Math.hypot(x + 3, z + 6), a = 1 - Math.abs(noise(x / 3.1, z / 2.3)), b = 1 - Math.abs(noise(x / 1.3 + 7, z / 1.1)); return (0.16 + 1.1 * Math.pow(a, 5) * Math.pow(b, 3)) * Math.exp(-r * r / 190); };
  const C = (i: number, j: number): Rgb => { const v = L(q(i), q(j)); return [0.006 + 0.1 * v, 0.024 + 0.42 * v, 0.032 + 0.46 * v]; }, P = (i: number, j: number) => v3(q(i), noise(q(i) / 4, q(j) / 4) * 0.3, q(j)), D = v3(0, -1, 0); k.use('glow', [1, 1, 1]);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]] as const, a = c.map(([x, y]) => P(x, y)) as [V3, V3, V3, V3], b = c.map(([x, y]) => C(x, y)) as [Rgb, Rgb, Rgb, Rgb]; shaded(k, a, [D, D, D, D], b); shaded(k, [a[3], a[2], a[1], a[0]], [D, D, D, D], [b[3], b[2], b[1], b[0]]); } return k;
}
/** The floor of the sea: dunes of silt, stones, and what the hotel has lost over the years */
function seabed() {
  const k = new Kit(), g = new Rng(31); k.uvs = 0.35; const n = 70, s = 80, q = (i: number) => (i / n - 0.5) * s, h = (x: number, z: number) => { const r = Math.hypot(x, z); return (noise(x / 9, z / 6) * 1.5 + noise(x / 2.6 + 4, z / 1.9) * 0.22) * Math.min(1, r / 9) - 0.12 * Math.exp(-r * r / 6) + Math.max(0, r - 14) * 0.09; };
  const V = (i: number, j: number) => v3(q(i), h(q(i), q(j)), q(j)), N = (x: number, z: number) => v3(h(x - 0.3, z) - h(x + 0.3, z), 0.6, h(x, z - 0.3) - h(x, z + 0.3)).norm();
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { k.use('paint', mix([0.1, 0.13, 0.13], [0.17, 0.19, 0.17], 0.5 + 0.5 * noise(i * 0.4, j * 0.4))); k.quad(V(i, j), V(i, j + 1), V(i + 1, j + 1), V(i + 1, j), [N(q(i), q(j)), N(q(i), q(j + 1)), N(q(i + 1), q(j + 1)), N(q(i + 1), q(j))]); }
  for (let i = 0; i < 26; i++) { const a = g.range(0, TAU), r = g.range(4, 26), x = Math.sin(a) * r, z = Math.cos(a) * r, w = g.range(0.2, 1.1); k.use('paint', mix([0.07, 0.09, 0.1], [0.13, 0.15, 0.15], g.next())).ball(v3(x, h(x, z) - w * 0.15, z), v3(w * g.range(0.8, 1.5), w * g.range(0.4, 0.8), w), 9, 6); }
  // a chair and a suitcase
  k.at(v3(-4.4, h(-4.4, -1.6) + 0.1, -1.6), ry(0.7).mul(rx(-0.3)), () => { k.use('paint', [0.3, 0.12, 0.09]).box(v3(0, 0.45, 0), v3(0.24, 0.04, 0.24), 0.02).box(v3(0, 0.82, -0.23), v3(0.24, 0.3, 0.03), 0.02); for (const x of [-0.2, 0.2]) for (const z of [-0.2, 0.2]) k.box(v3(x, 0.2, z), v3(0.02, 0.24, 0.02), 0.01); });
  k.at(v3(3.4, h(3.4, -3.2) + 0.14, -3.2), ry(-0.5).mul(rx(0.25)), () => { k.use('paint', [0.34, 0.2, 0.08]).box(v3(0, 0.14, 0), v3(0.42, 0.17, 0.28), 0.04); k.use('metal', BRASS); for (const x of [-0.25, 0.25]) k.box(v3(x, 0.18, 0.285), v3(0.04, 0.05, 0.01), 0.005); }); return k;
}
/** An open trunk, for the very last picture */
function openTrunk() {
  const k = new Kit(); k.uvs = 0.9; const L: Rgb = [0.17, 0.075, 0.035], D: Rgb = [0.07, 0.03, 0.016], R: Rgb = [0.24, 0.022, 0.035];
  k.use('hide', L).box(v3(0, 0.04, 0), v3(1.2, 0.04, 0.7), 0.02); for (const s of [-1, 1]) { k.box(v3(s * 1.17, 0.4, 0), v3(0.04, 0.38, 0.7), 0.02); k.box(v3(0, 0.4, s * 0.67), v3(1.2, 0.38, 0.04), 0.02); } k.use('cloth', R).box(v3(0, 0.12, 0), v3(1.12, 0.06, 0.62), 0.05); for (const s of [-1, 1]) k.box(v3(s * 1.11, 0.42, 0), v3(0.025, 0.33, 0.62), 0.02);
  k.at(v3(0, 0.78, -0.72), rx(-0.35), () => { k.use('hide', L).box(v3(0, 0.68, -0.18), v3(1.22, 0.7, 0.05), 0.03); for (const s of [-1, 1]) k.box(v3(s * 1.18, 0.68, 0), v3(0.04, 0.7, 0.2), 0.02); k.box(v3(0, 1.35, 0), v3(1.22, 0.04, 0.2), 0.02); k.use('cloth', R).box(v3(0, 0.68, -0.1), v3(1.13, 0.62, 0.03), 0.02); });
  k.use('hide', D); for (const x of [-0.6, 0.6]) k.box(v3(x, 0.4, 0.71), v3(0.1, 0.4, 0.03), 0.02); k.use('metal', BRASS); for (const x of [-1.1, 1.1]) for (const y of [0.1, 0.72]) k.box(v3(x, y, 0.68), v3(0.14, 0.1, 0.06), 0.03); k.box(v3(0, 0.66, 0.72), v3(0.16, 0.1, 0.03), 0.02); return k;
}
/** Plain dark floor boards under it */
function boards() { const k = new Kit(); k.uvs = 0.5; for (let i = -9; i <= 9; i++) k.use('hide', mix([0.16, 0.1, 0.07], [0.24, 0.16, 0.11], Math.abs(hash(i, 4)))).box(v3(i * 0.62, -0.06, 0), v3(0.295, 0.06, 6), 0.015); return k; }

export const models: Record<string, () => Kit> = {
  suit, biscuit, 'face-talk': face('calm', true), 'face-calm': face('calm'), 'face-happy': face('happy'), 'face-brave': face('brave'), coffee, sea, surface, bubbles, deep, seabed, 'open-trunk': openTrunk, boards,
  ice, planet, rings, shaft, collar, portal, seat, 'sign-off': signOff, bell, barge,
  ...Object.fromEntries([...SIGN].flatMap((c, i) => (c === ' ' ? [] : [['sign-' + i, letter(i)]]))),
  ...Object.fromEntries(LOOKS.map((l, i) => ['guest-' + i, () => person(l)])),
};
/** People standing around a point, always the same ones: model, place and where they look */
export function crowd(n: number, c: V3, r0: number, r1: number, look: V3, seed = 5, ok: (p: V3) => boolean = () => true): { model: string; p: V3 }[] {
  const g = new Rng(seed), out: { model: string; p: V3 }[] = []; for (let t = 0; out.length < n && t < n * 60; t++) { const a = g.range(0, TAU), r = Math.sqrt(g.range(r0 * r0, r1 * r1)), p = v3(c.x + Math.sin(a) * r, c.y, c.z + Math.cos(a) * r); if (ok(p) && out.every((o) => o.p.dist(p) > 0.75) && p.dist(look) > 1.5) out.push({ model: 'guest-' + (out.length % PEOPLE), p }); } return out;
}
