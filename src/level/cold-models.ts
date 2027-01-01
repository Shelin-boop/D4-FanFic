import { Quat, Rng, V3, sub, v3 } from '../core/math';
import { Kit, type Rgb } from '../render/kit';
import { creamModels } from './cold-cream-models';
import { FROZEN, type Frozen } from './cold-ice';

const P = Math.PI, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const STEEL: Rgb = [0.72, 0.75, 0.78], GUN: Rgb = [0.3, 0.32, 0.36], BRASS: Rgb = [0.83, 0.6, 0.3], FROST: Rgb = [0.86, 0.93, 0.98], LINEN: Rgb = [0.86, 0.84, 0.76], ROPE: Rgb = [0.5, 0.4, 0.27], ICE: Rgb = [0.55, 0.8, 0.9], WHITE: Rgb = [1, 1, 1];
/** Lengths of the rods the bells hang on, same places as BELLS in cold.ts: from the ring at -11.5 down. */
const ROD = [13, 11.7, 13.7, 10.9], BELL = [1.9, 1.65, 1.45, 1.25];

/** Hook, chain and trolley above goods that hang six meters below the rail. y0: where the hook goes in. */
function hook(k: Kit, y0: number) {
  k.use('metal', STEEL).at(v3(0, y0 + 0.12, 0), rx(P / 2), () => k.torus(0.2, 0.045, 14, 6, undefined, 0, P * 1.5));
  for (let y = y0 + 0.45, i = 0; y < 5.7; y += 0.34, i++) k.at(v3(0, y, 0), ry((i % 2) * P / 2).mul(rx(P / 2)), () => k.torus(0.11, 0.03, 8, 4), v3(0.7, 1, 1.35));
  k.use('metal', GUN).box(v3(0, 5.85, 0), v3(0.16, 0.2, 0.3), 0.03); for (const s of [-1, 1]) for (const z of [-0.2, 0.2]) k.cyl(v3(s * 0.12, 6.05, z), v3(s * 0.3, 6.05, z), 0.14, 0.14, 12);
}
/** wrapped side of beef: nobody has to look at meat */
function side(drop = false) {
  const k = new Kit(); k.use('cloth', LINEN).at(v3(), undefined, () => k.lathe([[0.05, -1.95], [0.42, -1.8], [0.72, -1.25], [0.86, -0.5], [0.78, 0.3], [0.6, 1], [0.4, 1.55], [0.18, 1.85], [0.05, 1.95]], 18), v3(1.05, 1, 0.68));
  k.use('cloth', ROPE); for (const [y, r] of [[-1.35, 0.7], [-0.6, 0.87], [0.15, 0.82], [0.85, 0.66], [1.5, 0.43]]) k.at(v3(0, y, 0), rx(0.05), () => k.torus(r, 0.035, 22, 5), v3(1.05, 1, 0.69)); k.cyl(v3(0, -1.9, 0.33), v3(0, -0.5, 0.6), 0.03, 0.03, 5).cyl(v3(0, -0.5, 0.6), v3(0, 1.6, 0.27), 0.03, 0.03, 5);
  k.uvs = 0.7; k.use('cloth', [1, 1, 1]).at(v3(0.02, 1.35, 0), undefined, () => k.lathe([[0.52, 0], [0.42, 0.28], [0.2, 0.56], [0.06, 0.64]], 14), v3(1.02, 1, 0.72)); k.use('cloth', [0.16, 0.3, 0.55]).box(v3(0.1, -0.2, 0.6), v3(0.22, 0.3, 0.012), 0.004, rz(0.08)); k.uvs = 0.32; if (!drop) hook(k, 1.95); return k;
}
function ham(drop = false) {
  const k = new Kit(); k.uvs = 0.02; k.use('enamel', [0.62, 0.32, 0.2]).lathe([[0.03, -1.25], [0.5, -1.12], [0.88, -0.6], [0.92, -0.1], [0.66, 0.55], [0.3, 1.05], [0.17, 1.35], [0.2, 1.5], [0.03, 1.56]], 20); k.use('enamel', LINEN);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * P * 2, q = (r: number, y: number, t: number) => v3(Math.sin(a + t) * r, y, Math.cos(a + t) * r); const pts = [q(0.52, -1.12, 0), q(0.92, -0.6, 0.25), q(0.95, -0.1, 0.5), q(0.7, 0.55, 0.75), q(0.33, 1.05, 1)], m = [q(0.52, -1.12, 0), q(0.92, -0.6, -0.25), q(0.95, -0.1, -0.5), q(0.7, 0.55, -0.75), q(0.33, 1.05, -1)]; for (const L of [pts, m]) for (let j = 0; j < 4; j++) k.cyl(L[j], L[j + 1], 0.022, 0.022, 4, false); }
  k.use('enamel', FROST).lathe([[0.72, 0.5], [0.42, 0.95], [0.22, 1.25]], 14); k.uvs = 0.32; if (!drop) hook(k, 1.6); return k;
}
/** frozen tuna, hung by its tail */
function tuna(drop = false) {
  const k = new Kit(), body: [number, number][] = [[0.02, -2], [0.2, -1.8], [0.5, -1.2], [0.66, -0.4], [0.6, 0.4], [0.38, 1.1], [0.13, 1.6], [0.09, 1.75]];
  k.uvs = 0.02; k.use('metal', [0.36, 0.46, 0.56]).at(v3(), undefined, () => k.lathe(body, 20, P * 0.42, P * 1.58), v3(0.72, 1, 1)); k.use('enamel', [0.85, 0.9, 0.93]).at(v3(), undefined, () => k.lathe(body, 20, -P * 0.42, P * 0.42), v3(0.72, 1, 1));
  k.use('enamel', [0.2, 0.27, 0.34]); k.at(v3(0, 1.72, 0), ry(P / 2), () => k.plate([[0, -0.1], [0.72, 0.42], [0.86, 0.75], [0.3, 0.34], [0, 0.22], [-0.3, 0.34], [-0.86, 0.75], [-0.72, 0.42]], 0.03));
  k.at(v3(0, 0.2, -0.55), ry(P / 2), () => k.plate([[0, -0.5], [0.42, 0.25], [0.5, 0.5], [0, 0.1]], 0.02)); k.use('enamel', [0.9, 0.75, 0.2]); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.at(v3(0, 0.7 + i * 0.18, s * (0.47 - i * 0.07)), ry(P / 2), () => k.plate([[0, 0], [-s * 0.16, 0.14], [0, 0.1]], 0.012));
  for (const s of [-1, 1]) { k.use('enamel', [0.05, 0.06, 0.07]).ball(v3(s * 0.2, -1.55, 0.05), v3(0.05, 0.085, 0.085), 10, 6); k.use('enamel', [0.2, 0.27, 0.34]).at(v3(s * 0.43, -0.75, 0.1), rz(s * 0.35), () => k.plate(s > 0 ? [[0, 0], [0.12, 0.1], [0.1, 0.95]] : [[0, 0], [-0.1, 0.95], [-0.12, 0.1]], 0.02)); }
  k.use('enamel', FROST).at(v3(), undefined, () => k.lathe([[0.45, 0.95], [0.2, 1.52], [0.14, 1.6]], 12), v3(0.74, 1, 1.02)); k.uvs = 0.32; if (!drop) hook(k, 1.9); return k;
}
function links(drop = false) {
  const k = new Kit(), at = (s: number, i: number) => { const a = s * 2.1 + i * 0.4, r = 0.16 + Math.sin((i / 6) * P) * 0.32; return v3(Math.sin(a) * r, 1.35 - i * 0.47, Math.cos(a) * r); }; k.uvs = 0.02; for (let s = 0; s < 3; s++) for (let i = 0; i < 7; i++) { const a = s * 2.1 + i * 0.4, y = 1.35 - i * 0.47, r = 0.16 + Math.sin((i / 6) * P) * 0.32; k.use('enamel', i % 2 ? [0.58, 0.24, 0.16] : [0.66, 0.31, 0.2]).at(v3(Math.sin(a) * r, y, Math.cos(a) * r), rz(Math.sin(a) * 0.35).mul(rx(-Math.cos(a) * 0.3)), () => k.ball(v3(), v3(0.125, 0.25, 0.125), 10, 8)); }
  k.use('enamel', ROPE); for (let s = 0; s < 3; s++) for (let i = 0; i < 6; i++) k.cyl(at(s, i), at(s, i + 1), 0.035, 0.035, 5); k.use('enamel', FROST).ball(v3(0, 1.55, 0), v3(0.3, 0.14, 0.3), 12, 6); k.uvs = 0.32; if (!drop) hook(k, 1.6); return k;
}
/** icicle that can fall: one big one and some small ones around its root. Origin in the middle */
function icicle(l: number, r0: number, seed: number) {
  const k = new Kit(), r = new Rng(seed), one = (x: number, z: number, q: number, h: number, c: Rgb) => k.use('metal', c).at(v3(x, l / 2, z), rx(P), () => k.lathe([[q * 1.05, -0.05], [q * 0.92, h * 0.16], [q * 0.74, h * 0.2], [q * 0.7, h * 0.38], [q * 0.5, h * 0.44], [q * 0.44, h * 0.64], [q * 0.22, h * 0.72], [0.01, h]], 11));
  one(0, 0, r0, l, [0.62, 0.86, 0.96]); for (let i = 0; i < 5; i++) { const a = i * 1.26 + r.range(-0.3, 0.3); one(Math.sin(a) * r0 * 0.95, Math.cos(a) * r0 * 0.95, r0 * r.range(0.25, 0.45), l * r.range(0.22, 0.55), [0.7, 0.9, 0.98]); } k.use('metal', FROST).at(v3(0, l / 2, 0), undefined, () => k.lathe([[r0 * 1.12, -0.12], [r0 * 0.9, 0.05], [0.02, 0.08]], 11)); return k;
}
/** neon tube with its housing. up: rods to the ceiling */
function tube(up: number) {
  const k = new Kit(); k.use('metal', STEEL).box(v3(0, 0.1, 0), v3(3.1, 0.07, 0.34), 0.03); for (const s of [-1, 1]) { k.use('metal', GUN).box(v3(s * 2.98, -0.03, 0), v3(0.1, 0.1, 0.24), 0.02); k.use('glow', WHITE).cyl(v3(-2.9, -0.06, s * 0.13), v3(2.9, -0.06, s * 0.13), 0.055, 0.055, 8); if (up) k.use('metal', GUN).cyl(v3(s * 2.2, 0.1, 0), v3(s * 2.2, up, 0), 0.03, 0.03, 5); }
  return k;
}
function shapeParts(k: Kit, i: number, r: number, h: number) {
  const poly = (n: number, a0: number, q: number) => Array.from({ length: n }, (_, j) => { const a = a0 + (j / n) * P * 2; return [Math.cos(a) * q, Math.sin(a) * q] as [number, number]; });
  if (i === 0) k.plate(poly(30, 0, r), h); else if (i === 1) k.plate(poly(4, P / 4, r * 1.2), h); else if (i === 2) k.plate(poly(3, P / 2, r * 1.22), h); else { k.box(v3(), v3(r, r * 0.34, h), 0.01); k.box(v3(), v3(r * 0.34, r, h * 1.02), 0.01); }
}
const shape = (i: number) => { const k = new Kit(); k.use('glow', WHITE); shapeParts(k, i, 1, 0.08); return k; };
/** bell of the tone lock: the sign shows on the side towards the middle of the room, and once more on its back */
function bell(i: number) {
  const k = new Kit(), r = BELL[i]; k.use('metal', [0.82, 0.86, 0.9]); k.lathe([[r * 1.02, -r], [r * 1.05, -r * 0.92], [r * 0.9, -r * 0.7], [r * 0.74, -r * 0.1], [r * 0.66, r * 0.45], [r * 0.45, r * 0.82], [r * 0.16, r * 0.95], [0.12, r * 1.05]], 36);
  k.use('metal', GUN).lathe([[r * 0.98, -r], [r * 0.84, -r * 0.7], [r * 0.66, -r * 0.1], [0.02, r * 0.5]].reverse() as [number, number][], 28); k.use('metal', BRASS).ball(v3(0, -r * 0.95, 0), v3(r * 0.2, r * 0.24, r * 0.2), 14, 8).cyl(v3(0, -r * 0.8, 0), v3(0, r * 0.4, 0), 0.05, 0.05, 6);
  k.use('metal', BRASS); for (const y of [-0.84, 0.36]) k.at(v3(0, y * r, 0), undefined, () => k.torus(r * (y < 0 ? 1 : 0.69), 0.045, 40, 6)); k.at(v3(0, r * 1.2, 0), rx(P / 2), () => k.torus(0.24, 0.07, 18, 8)); k.use('metal', GUN).cyl(v3(0, r * 1.4, 0), v3(0, ROD[i], 0), 0.07, 0.07, 8);
  k.use('paint', FROST).lathe([[r * 0.68, r * 0.42], [r * 0.48, r * 0.84], [r * 0.18, r * 0.98]], 20); for (let j = 0; j < 14; j++) { const a = (j / 14) * P * 2 + i, l = 0.18 + ((j * 7) % 5) * 0.09; k.cyl(v3(Math.sin(a) * r, -r * 0.98, Math.cos(a) * r), v3(Math.sin(a) * r, -r - l, Math.cos(a) * r), 0.05, 0.004, 5, false); }
  for (const s of [0, P]) k.at(v3(), ry(s), () => k.at(v3(0, -r * 0.24, r * 0.84), rx(-0.16), () => { k.use('metal', GUN).at(v3(0, 0, -0.06), rx(P / 2), () => k.lathe([[0.01, -0.02], [r * 0.6, -0.02], [r * 0.6, 0.05], [0.01, 0.05]], 28)); k.use('glow', WHITE); shapeParts(k, i, r * 0.42, 0.05); }));
  return k;
}
function bolt() {
  const k = new Kit(); k.use('metal', STEEL).cyl(v3(-8.2, 0, 0), v3(8.2, 0, 0), 0.5, 0.5, 22); k.use('metal', BRASS); for (const x of [-7.6, -5.4, -1.8, 1.8, 5.4, 7.6]) k.at(v3(x, 0, 0), rz(P / 2), () => k.torus(0.53, 0.09, 24, 6)); k.use('metal', GUN).box(v3(0, 0, 0.35), v3(1.5, 0.62, 0.3), 0.08); k.use('metal', BRASS).at(v3(0, 0, 0.68), rx(P / 2), () => k.torus(0.32, 0.07, 22, 8));
  k.use('paint', FROST); for (const [x, w] of [[-6.5, 0.5], [-3.6, 0.9], [3.4, 0.7], [6.4, 0.4]]) k.at(v3(x, 0.02, 0), rz(P / 2), () => k.lathe([[0.51, -w], [0.56, -w * 0.4], [0.55, w * 0.5], [0.51, w]], 18)); return k;
}
function bigfan() {
  const k = new Kit(); k.use('metal', GUN).lathe([[0.02, -0.5], [1, -0.4], [1.1, 0.3], [0.6, 0.7], [0.02, 0.8]], 26); for (let i = 0; i < 7; i++) k.at(v3(), ry((i / 7) * P * 2), () => k.use('metal', STEEL).at(v3(3, 0.05, 0), rx(0.42), () => { k.push(v3(), rx(P / 2)); k.plate([[-2.1, -0.45], [2.1, -0.85], [2.2, 0.55], [1.2, 0.8], [-2.1, 0.4]], 0.045); k.pop(); }));
  k.use('paint', [0.85, 0.32, 0.1]).lathe([[0.62, 0.68], [0.3, 0.86], [0.02, 0.9]], 20); return k;
}
function icewall() {
  const k = new Kit(), r = new Rng(9); for (let i = 0; i < 34; i++) { const x = r.range(-3.3, 3.3), y = r.range(-3.3, 3.3), s = r.range(0.7, 1.7); k.use(i % 3 === 0 ? 'metal' : 'paint', i % 4 === 0 ? FROST : [ICE[0] * r.range(0.75, 1.1), ICE[1] * r.range(0.85, 1.05), ICE[2]]); k.at(v3(x, y, r.range(-0.15, 0.15)), rz(r.range(0, 3)).mul(rx(P / 2 + r.range(-0.35, 0.35))).mul(rz(r.range(-0.35, 0.35))), () => k.lathe([[s, -0.55], [s * 0.96, -0.1], [s * 0.6, 0.4], [0.02, 0.5]], 6, 0, P * 2, false)); k.at(v3(x, y, 0), rz(r.range(0, 3)).mul(rx(-P / 2 + r.range(-0.3, 0.3))), () => k.lathe([[s, -0.55], [s * 0.9, 0], [0.02, 0.45]], 6, 0, P * 2, false)); }
  return k;
}
function grille() {
  const k = new Kit(); k.use('metal', STEEL); for (const s of [-1, 1]) k.box(v3(s * 3.05, 0, 0), v3(0.18, 3.2, 0.16), 0.04).box(v3(0, s * 3.05, 0), v3(3.2, 0.18, 0.16), 0.04); for (let i = 0; i < 17; i++) k.use('metal', i % 4 ? STEEL : GUN).box(v3(0, -2.7 + i * 0.3375, 0.02), v3(2.9, 0.035, 0.13), 0.01, rx(0.6));
  k.use('paint', [0.9, 0.62, 0.1]).box(v3(0, -2.3, 0.2), v3(0.9, 0.26, 0.03), 0.01); k.use('glow', [1, 0.6, 0.15]); for (const x of [-2.75, 2.75]) for (const y of [-2.75, 2.75]) k.ball(v3(x, y, 0.2), v3(0.12, 0.12, 0.06), 10, 6); return k;
}
function tub(c: Rgb, c2: Rgb) {
  const k = new Kit(); k.use('metal', STEEL).lathe([[0.02, -0.52], [0.6, -0.52], [0.7, 0.18], [0.76, 0.2], [0.76, 0.26], [0.66, 0.26]], 24); k.use('paint', c).ball(v3(0, 0.18, 0), v3(0.64, 0.42, 0.64), 22, 10, 0, 1); k.use('paint', c2); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.15 + (i % 4) * 0.11; k.ball(v3(Math.sin(a) * r, 0.56 - r * r * 0.62, Math.cos(a) * r), v3(0.05, 0.04, 0.05), 6, 4); } k.at(v3(0.26, 0.5, 0.12), rz(-0.5).mul(rx(0.3)), () => { k.use('metal', STEEL).cyl(v3(0, 0, 0), v3(0, 0.62, 0), 0.03, 0.045, 8); }); return k;
}
const PAPER: Rgb = [0.94, 0.91, 0.82];
/** thick crayon line through points, slightly uneven */
function crayon(k: Kit, pts: [number, number][], w: number, c: Rgb, r: Rng, z = 0.03) { k.use('paint', c); for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], d = sub(v3(b[0], b[1], 0), v3(a[0], a[1], 0)), l = d.len(); if (l < 1e-3) continue; k.box(v3((a[0] + b[0]) / 2 + r.range(-0.01, 0.01), (a[1] + b[1]) / 2 + r.range(-0.01, 0.01), z), v3(l / 2 + w * 0.6, w * r.range(0.75, 1.2), 0.006), 0.002, rz(Math.atan2(d.y, d.x))); } }
function slip() {
  const k = new Kit(), r = new Rng(3); k.use('paint', [0.36, 0.21, 0.11]).box(v3(), v3(0.46, 0.62, 0.03), 0.01); k.use('paint', PAPER).box(v3(0, -0.04, 0.035), v3(0.4, 0.52, 0.006), 0.002); k.use('metal', BRASS).box(v3(0, 0.55, 0.05), v3(0.16, 0.07, 0.03), 0.01);
  for (let i = 0; i < 5; i++) crayon(k, [[-0.3, 0.3 - i * 0.12], [0.05 + ((i * 5) % 3) * 0.1, 0.3 - i * 0.12]], 0.012, [0.12, 0.14, 0.3], r, 0.046); crayon(k, [[-0.1, -0.42], [0, -0.34], [0.02, -0.46], [0.1, -0.36], [0.14, -0.44], [0.3, -0.38]], 0.012, [0.1, 0.12, 0.45], r, 0.046); k.use('glow', [1, 0.8, 0.45]).box(v3(0, 0.66, 0.04), v3(0.2, 0.015, 0.02), 0.004); return k;
}
/** Noor's whale with a bow tie. It is meant to be the Concierge. */
function drawing() {
  const k = new Kit(), r = new Rng(8), B: Rgb = [0.12, 0.33, 0.68], L: Rgb = [0.35, 0.6, 0.86], R: Rgb = [0.82, 0.12, 0.1], K: Rgb = [0.1, 0.1, 0.12], Y: Rgb = [0.95, 0.7, 0.1], G: Rgb = [0.2, 0.55, 0.22];
  k.use('paint', PAPER).box(v3(), v3(2.6, 1.8, 0.02), 0.01, rz(0.02)); for (const x of [-2.4, 2.4]) k.use('paint', [0.75, 0.68, 0.4]).box(v3(x, 1.7, 0.03), v3(0.28, 0.1, 0.006), 0.002, rz(x > 0 ? -0.6 : 0.6));
  const body = Array.from({ length: 27 }, (_, i) => { const a = (i / 26) * P * 2; return [-0.25 + Math.cos(a) * 1.42, 0.02 + Math.sin(a) * (Math.sin(a) > 0 ? 0.86 : 0.68)] as [number, number]; });
  for (let i = 0; i < 26; i++) { const x = -1.5 + i * 0.1, q = Math.sqrt(Math.max(0, 1 - ((x + 0.25) / 1.36) ** 2)); if (q > 0.12) crayon(k, [[x, 0.02 - 0.6 * q], [x + 0.12, 0.02 + 0.78 * q]], 0.03, i % 3 ? L : [0.42, 0.66, 0.9], r, 0.028); }
  crayon(k, body, 0.035, B, r, 0.042); crayon(k, [[1.12, 0.1], [1.6, 0.5], [1.95, 0.95], [1.62, 0.92], [1.5, 1.2], [1.4, 0.75], [0.95, 0.42]], 0.035, B, r, 0.042); crayon(k, [[-0.1, -0.55], [0.1, -1.0], [0.35, -0.95], [0.35, -0.55]], 0.03, B, r, 0.042);
  k.use('paint', K).ball(v3(-1.05, 0.22, 0.05), v3(0.075, 0.1, 0.01), 12, 6); crayon(k, [[-1.52, -0.12], [-1.3, -0.26], [-1.0, -0.28], [-0.75, -0.16]], 0.028, K, r, 0.05);
  k.use('paint', R).at(v3(-0.92, -0.62, 0.055), rz(0.12), () => { k.plate([[0, 0], [0.36, -0.2], [0.36, 0.2]], 0.008); k.plate([[0, 0], [-0.36, 0.2], [-0.36, -0.2]], 0.008); k.ball(v3(), v3(0.08, 0.09, 0.02), 10, 6); });
  for (const s of [-1, 0, 1]) crayon(k, [[-0.4, 0.92], [-0.4 + s * 0.12, 1.2], [-0.4 + s * 0.34, 1.32], [-0.4 + s * 0.46, 1.16]], 0.022, L, r, 0.04);
  crayon(k, Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * P * 2; return [2.05 + Math.cos(a) * 0.24, 1.32 + Math.sin(a) * 0.24] as [number, number]; }), 0.03, Y, r, 0.04); for (let i = 0; i < 7; i++) { const a = 2.6 + i * 0.42; crayon(k, [[2.05 + Math.cos(a) * 0.32, 1.32 + Math.sin(a) * 0.32], [2.05 + Math.cos(a) * 0.5, 1.32 + Math.sin(a) * 0.5]], 0.022, Y, r, 0.04); }
  // guests, holding hands
  for (let i = 0; i < 9; i++) { const x = -2.1 + i * 0.36, y = -1.48, h = i === 6 ? 0.2 : 0.3, c = [R, G, B, K, Y, [0.55, 0.2, 0.6] as Rgb][i % 6]; crayon(k, [[x, y + h * 0.5], [x, y + h]], 0.02, c, r, 0.04); crayon(k, [[x - 0.07, y], [x, y + h * 0.5], [x + 0.07, y]], 0.016, c, r, 0.04); crayon(k, [[x - 0.17, y + h * 0.72], [x + 0.17, y + h * 0.72]], 0.014, c, r, 0.04); k.use('paint', c).ball(v3(x, y + h + 0.09, 0.03), v3(0.07, 0.075, 0.01), 10, 6); }
  const T: [number, number][][] = [[[0, 0], [0, 0.3], [0.17, 0], [0.17, 0.3]], [[0.36, 0], [0.26, 0.12], [0.28, 0.26], [0.4, 0.28], [0.46, 0.14], [0.36, 0]], [[0.64, 0], [0.54, 0.12], [0.56, 0.26], [0.68, 0.28], [0.74, 0.14], [0.64, 0]], [[0.82, 0], [0.82, 0.3], [0.97, 0.26], [0.95, 0.15], [0.82, 0.14], [1, 0]]]; for (const l of T) crayon(k, l.map(([x, y]) => [1.32 + x, -1.52 + y] as [number, number]), 0.022, R, r, 0.04); return k;
}
function teddy() {
  const k = new Kit(), B: Rgb = [0.52, 0.32, 0.16], L: Rgb = [0.78, 0.6, 0.38]; k.use('cloth', B).ball(v3(0, 0, 0), v3(0.27, 0.3, 0.24), 16, 10).ball(v3(0, 0.42, 0), v3(0.22, 0.2, 0.2), 16, 10); for (const s of [-1, 1]) { k.use('cloth', B).ball(v3(s * 0.17, 0.6, 0), v3(0.08, 0.08, 0.05), 10, 6).at(v3(s * 0.26, 0.06, 0.06), rz(s * 0.7), () => k.ball(v3(), v3(0.09, 0.2, 0.09), 10, 8)).at(v3(s * 0.17, -0.26, 0.2), rx(0.2), () => k.ball(v3(), v3(0.11, 0.1, 0.24), 10, 8)); k.use('cloth', L).ball(v3(s * 0.17, -0.26, 0.43), v3(0.08, 0.08, 0.03), 10, 6); k.use('cloth', [0.03, 0.03, 0.03]).ball(v3(s * 0.08, 0.47, 0.185), v3(0.028, 0.028, 0.02), 8, 5); }
  k.use('cloth', L).ball(v3(0, 0.37, 0.17), v3(0.1, 0.08, 0.08), 12, 8).ball(v3(0, -0.02, 0.1), v3(0.19, 0.21, 0.16), 14, 8); k.use('cloth', [0.05, 0.04, 0.04]).ball(v3(0, 0.4, 0.25), v3(0.035, 0.025, 0.02), 8, 5); k.use('cloth', [0.75, 0.1, 0.12]).at(v3(0, 0.24, 0), undefined, () => k.torus(0.17, 0.035, 18, 6)); return k;
}

/* ------------------------------------------------------------ blocks of ice with something inside */
/** Surface of a block: u once around, t from the bottom to the top, k away from it. Origin in the middle. */
function skin(f: Frozen, seed: number) {
  return (u: number, t: number, k = 1) => {
    const a = u * P * 2, c = Math.cos(a), s = Math.sin(a), e = 5.5, r = (Math.abs((c * 2) / f.w) ** e + Math.abs((s * 2) / f.d) ** e) ** (-1 / e), round = t > 0.86 ? 1 - ((t - 0.86) / 0.14) ** 2 * 0.17 : 1;
    const m = (1.06 - 0.14 * t) * round * (0.965 + 0.022 * Math.sin(a * 3 + seed * 2.3 + t * 2) + 0.026 * Math.sin(a * 5 - seed + t * 5)) * k;
    return v3(c * r * m, (t - 0.5) * f.h * (1 + 0.035 * Math.sin(a * 2 + seed) * t), s * r * m);
  };
}
/** Clear in the middle, old milky ice around the foot and the top, snow on it, fine lines inside. */
function frost(f: Frozen, seed: number) {
  const k = new Kit(), S = skin(f, seed), R = new Rng(seed * 17 + 5), N = 18, T = [0, 0.2, 0.42, 0.64, 0.86, 0.95, 1], face = (u0: number, u1: number, a0: number, a1: number, b0: number, b1: number, q: number) => k.quad(S(u1, a1, q), S(u0, a0, q), S(u0, b0, q), S(u1, b1, q));
  k.use('glass', [0.11, 0.24, 0.3]); for (let j = 0; j < T.length - 1; j++) for (let i = 0; i < N; i++) face(i / N, (i + 1) / N, T[j], T[j], T[j + 1], T[j + 1], 1);
  // ragged edges of old ice
  const M = 40, rag = (i: number, z: number, lo: number, hi: number) => lo + (hi - lo) * (0.5 + 0.26 * Math.sin(i * 0.47 + z) + 0.14 * Math.sin(i * 1.31 + z * 2) + 0.1 * Math.sin(i * 2.9 + z * 3)), ring = (g: (i: number) => number) => Array.from({ length: M + 1 }, (_, i) => g(i % M));
  const lo = ring((i) => rag(i, seed, 0.05, 0.34)), hi = ring((i) => 1 - rag(i, seed + 4, 0.03, 0.26));
  k.use('ice', [0.8, 0.95, 1]); for (let i = 0; i < M; i++) { face(i / M, (i + 1) / M, 0, 0, lo[i], lo[i + 1], 1.018); const m0 = Math.max(hi[i], 0.9), m1 = Math.max(hi[i + 1], 0.9); face(i / M, (i + 1) / M, hi[i], hi[i + 1], m0, m1, 1.018); face(i / M, (i + 1) / M, m0, m1, 1, 1, 1.018); }
  // and along the edges
  for (let c = 0; c < 4; c++) { const u = (c + 0.5) / 4 + Math.sign(f.w - f.d) * (c % 2 ? 1 : -1) * 0.018, half = (j: number, z: number) => 0.006 + 0.015 * (0.5 + 0.5 * Math.sin(j * 1.15 + z * 1.7 + seed)) + 0.016 * (Math.abs(j - 6) / 6) ** 2; for (let j = 0; j < 12; j++) { const a = (j / 12) * 0.94, b = ((j + 1) / 12) * 0.94, l0 = u - half(j, c), l1 = u - half(j + 1, c), r0 = u + half(j, c + 5), r1 = u + half(j + 1, c + 5), q = 1.014; k.quad(S(u, a, q), S(l0, a, q), S(l1, b, q), S(u, b, q)); k.quad(S(r0, a, q), S(u, a, q), S(u, b, q), S(r1, b, q)); } }
  // snow on top and around the foot
  k.uvs = 0.7; k.use('cloth', [1, 1, 1]); const top = v3(0, f.h / 2 + 0.07, 0), mid = (i: number) => { const p = S(i / M, 1, 0.55); p.y += 0.1 + 0.03 * Math.sin(i * 0.9); return p; }, rim = (i: number) => { const p = S(i / M, 1, 1.03); p.y += 0.02; return p; }, lip = (i: number) => { const p = S(i / M, 0.985 - 0.035 * Math.abs(Math.sin(i * 0.8 + seed)), 1.035); return p; };
  for (let i = 0; i < M; i++) { const j = (i + 1) % M; k.tri(top, mid(j), mid(i)); k.quad(mid(i), mid(j), rim(j), rim(i)); k.quad(rim(i), rim(j), lip(j), lip(i)); const a = S(i / M, 0, 1.24 + 0.1 * Math.sin(i * 0.7)), b = S(j / M, 0, 1.24 + 0.1 * Math.sin(j * 0.7)), c = S(j / M, 0.07 + 0.03 * Math.sin(j * 1.1), 1.02), d = S(i / M, 0.07 + 0.03 * Math.sin(i * 1.1), 1.02); k.quad(b, a, d, c); }
  // lines and bubbles inside
  k.uvs = 0.32; k.use('glow', [0.3, 0.68, 1]); for (let n = 0; n < 7; n++) { const u = R.next(), t = R.range(0.15, 0.85); let a = S(u, t, 0.98); for (let i = 0; i < 4; i++) { const q = 0.9 - i * 0.14, b = S(u + R.range(-0.05, 0.05) * (i + 1), Math.min(0.95, Math.max(0.05, t + R.range(-0.1, 0.1) * (i + 1))), q), o = v3(0, 0.014, 0); k.quad(add2(a, o, -1), add2(b, o, -1), add2(b, o, 1), add2(a, o, 1)); k.quad(add2(a, o, 1), add2(b, o, 1), add2(b, o, -1), add2(a, o, -1)); a = b; } }
  k.use('cloth', FROST); for (let n = 0; n < 16; n++) k.ball(S(R.next(), R.range(0.1, 0.9), R.range(0.55, 0.95)), (() => { const r = R.range(0.012, 0.04); return v3(r, r * 1.3, r); })(), 6, 4); return k;
}
const add2 = (a: V3, b: V3, k: number) => v3(a.x + b.x * k, a.y + b.y * k, a.z + b.z * k);
/** White stars of cracks that lie on a block after the first hits. */
function cracks(f: Frozen, seed: number) {
  const k = new Kit(), S = skin(f, seed), R = new Rng(seed * 31 + 7), strip = (u0: number, t0: number, u1: number, t1: number, w0: number, w1: number, q: number) => { const du = u1 - u0, dt = t1 - t0, per = P * (f.w + f.d) * 0.55, l = Math.hypot(du * per, dt * f.h) || 1, nu = (-dt * f.h) / l / per, nt = (du * per) / l / f.h, p = (u: number, t: number, w: number) => S(u + nu * w, Math.min(0.99, Math.max(0.01, t + nt * w)), q); const a = p(u0, t0, -w0), b = p(u1, t1, -w1), c = p(u1, t1, w1), d = p(u0, t0, w0); k.quad(a, b, c, d); k.quad(d, c, b, a); };
  for (let n = 0; n < 5; n++) { const u = n / 5 + R.range(-0.05, 0.05), t = R.range(0.3, 0.72); for (let r = 0; r < 9; r++) { const a = (r / 9) * P * 2 + R.range(-0.25, 0.25); let x = u, y = t, w = 0.05; const len = R.range(0.07, 0.15); k.use('glow', r % 3 ? [0.6, 0.74, 0.8] : [0.36, 0.66, 0.85]); for (let i = 0; i < 4; i++) { const b = a + R.range(-0.5, 0.5), nx = x + Math.cos(b) * len * 0.34, ny = y + Math.sin(b) * len * 1.1; strip(x, y, nx, ny, w, w * 0.6, 1.03); if (i === 1 && r % 2) strip(nx, ny, nx + Math.cos(b + 0.9) * len * 0.25, ny + Math.sin(b + 0.9) * len * 0.8, w * 0.5, 0.005, 1.031); x = nx; y = ny; w *= 0.6; } }
    k.use('glow', [0.6, 0.74, 0.8]); for (let i = 0; i < 7; i++) { const a = (i / 7) * P * 2; strip(u, t, u + Math.cos(a) * 0.012, t + Math.sin(a) * 0.04, 0.05, 0.02, 1.028); } }
  return k;
}
/** What is left of a block on the floor. Radius about 1. */
function rubble() {
  const k = new Kit(), R = new Rng(77); for (let i = 0; i < 26; i++) { const a = R.range(0, 6.3), r = 0.25 + 0.95 * Math.sqrt(R.next()), s = R.range(0.05, 0.2) * (1.25 - r * 0.45); k.use(i % 3 === 2 ? 'glass' : 'ice', i % 3 === 2 ? [0.14, 0.3, 0.38] : [0.8, 0.95, 1]).box(v3(Math.cos(a) * r, s * 0.45, Math.sin(a) * r), v3(s * R.range(0.7, 1.3), s * R.range(0.5, 1), s * R.range(0.6, 1.1)), s * 0.3, Quat.axis(R.range(-1, 1), R.range(-1, 1), 0.4, R.range(0, 3)).norm()); }
  k.uvs = 0.7; k.use('cloth', [1, 1, 1]).lathe([[1.3, -0.06], [0.95, 0.01], [0.5, 0.045], [0.02, 0.05]], 26); return k;
}

/** ring that a struck bell sends out, radius 1: a strong line and weaker ones behind it */
const wave = (lines: [number, number][]) => { const k = new Kit(); lines.forEach(([R, r], i) => { const c = 1 - i * 0.14; k.use('glow', [c, c, c]).torus(R, r, 96, 5); }); return k; };

/** Snowman without his hat, origin in the middle, 2.45 high. Buttons and eyes are hotel buttons, the nose is a carrot. */
function snowman() {
  const k = new Kit(); k.uvs = 0.7; k.push(v3(0, -1.225, 0)); k.use('cloth', [0.93, 0.98, 1]).ball(v3(0, 0.62, 0), v3(0.76, 0.68, 0.76), 26, 14).ball(v3(0.02, 1.42, 0), v3(0.54, 0.48, 0.54), 24, 12).ball(v3(0, 2.03, 0.02), v3(0.37, 0.36, 0.37), 22, 12); k.lathe([[1, 0.02], [0.8, 0.14], [0.6, 0.2]], 22);
  k.use('cloth', BRASS); for (const y of [1.25, 1.48, 1.7]) k.ball(v3(0.02, y, 0.52 - Math.abs(y - 1.42) * 0.35), v3(0.05, 0.05, 0.03), 10, 6); k.use('cloth', [0.04, 0.04, 0.05]); for (const s of [-1, 1]) k.ball(v3(s * 0.13, 2.11, 0.35), v3(0.045, 0.05, 0.03), 10, 6); for (let i = -2; i <= 2; i++) k.ball(v3(i * 0.07, 1.9 + i * i * 0.012, 0.36 - Math.abs(i) * 0.012), v3(0.022, 0.022, 0.018), 8, 5);
  k.use('cloth', [0.85, 0.36, 0.06]).cyl(v3(0, 2.01, 0.36), v3(0.03, 1.98, 0.74), 0.055, 0.008, 9); k.uvs = 0.32; k.use('cloth', [0.55, 0.08, 0.1]).at(v3(0.01, 1.76, 0.01), rx(0.06), () => k.torus(0.4, 0.085, 28, 8)); k.box(v3(0.26, 1.5, 0.45), v3(0.09, 0.26, 0.03), 0.02, rz(0.14)).box(v3(0.4, 1.56, 0.36), v3(0.08, 0.22, 0.03), 0.02, rz(0.3));
  k.use('cloth', [0.24, 0.15, 0.08]); for (const s of [-1, 1]) { const a = v3(s * 0.45, 1.5, 0.05), e = v3(s * 1.05, 1.88, 0.14); k.cyl(a, e, 0.035, 0.025, 7); k.cyl(e, v3(s * 1.2, 2.06, 0.1), 0.02, 0.01, 6); k.cyl(e, v3(s * 1.24, 1.9, 0.24), 0.02, 0.01, 6); k.cyl(e, v3(s * 1.1, 2.1, 0.24), 0.018, 0.01, 6); }
  return k;
}

/** Own objects of chapter 4, drawn by name: things use them with `model: 'name'`. */
export const models: Record<string, () => Kit> = {
  side: () => side(), ham: () => ham(), tuna: () => tuna(), links: () => links(), sideD: () => side(true), hamD: () => ham(true), tunaD: () => tuna(true), linksD: () => links(true), icicle0: () => icicle(3, 0.36, 4), icicle1: () => icicle(5, 0.52, 8), tube: () => tube(0), tubehung: () => tube(11), icewall, grille, bolt, bigfan, slip, drawing, teddy,
  bell0: () => bell(0), bell1: () => bell(1), bell2: () => bell(2), bell3: () => bell(3), shape0: () => shape(0), shape1: () => shape(1), shape2: () => shape(2), shape3: () => shape(3),
  tub0: () => tub([0.95, 0.5, 0.62], [0.7, 0.12, 0.2]), tub1: () => tub([0.96, 0.9, 0.68], [0.35, 0.2, 0.1]), tub2: () => tub([0.55, 0.88, 0.72], [0.16, 0.09, 0.05]), tub3: () => tub([0.3, 0.17, 0.1], [0.85, 0.7, 0.5]),
  rubble, snowman, wavering: () => wave([[1, 0.008], [0.96, 0.005], [0.91, 0.0035], [0.84, 0.0025]]), wavelow: () => wave([[1, 0.007], [0.95, 0.004], [0.88, 0.0025]]), ...creamModels,
};
FROZEN.forEach((f, i) => { models['frost' + i] = () => frost(f, i + 1); models['crack' + i] = () => cracks(f, i + 1); });
