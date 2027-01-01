import { Quat, Rng, V3, cross, scale, sub, v3 } from '../core/math';
import { dispatchModels } from './laundry-dispatch';
import { robeHeap } from './laundry-robes';
import { sockModels } from './laundry-sock-models';
import { Kit, type Rgb } from '../render/kit';

// Own objects of chapter 3, drawn by name: things use them with `model: 'name'`.
const TAU = Math.PI * 2;
const CREAM: Rgb = [0.86, 0.8, 0.68], CORAL: Rgb = [0.72, 0.17, 0.11], MINT: Rgb = [0.42, 0.68, 0.58], COPPER: Rgb = [0.86, 0.47, 0.28], BRASS: Rgb = [0.86, 0.66, 0.34], STEEL: Rgb = [0.58, 0.6, 0.63], DARK: Rgb = [0.1, 0.1, 0.11];
const INK: Rgb = [0.03, 0.03, 0.035], SUN: Rgb = [0.93, 0.62, 0.16], SEA: Rgb = [0.12, 0.42, 0.44], ROSE: Rgb = [0.82, 0.42, 0.4], CANVAS: Rgb = [0.72, 0.63, 0.46], WHITE: Rgb = [1, 1, 1], SOLE: Rgb = [0.78, 0.8, 0.84], WARM: Rgb = [1, 0.62, 0.32], HOT: Rgb = [1, 0.3, 0.08];
const rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const kit = () => { const k = new Kit(); k.uvs = 0.25; return k; };
export const models: Record<string, () => Kit> = {};

/** Cloth from a grid of points, with a front, a back and the color of every stripe. */
function cloth(k: Kit, nu: number, nv: number, at: (u: number, v: number) => V3, col: (u: number, v: number) => Rgb, thick = 0.03) {
  const P: V3[][] = [], N: V3[][] = [];
  for (let i = 0; i <= nu; i++) { P.push([]); for (let j = 0; j <= nv; j++) P[i].push(at(i / nu, j / nv)); }
  for (let i = 0; i <= nu; i++) { N.push([]); for (let j = 0; j <= nv; j++) N[i].push(cross(sub(P[Math.min(nu, i + 1)][j], P[Math.max(0, i - 1)][j]), sub(P[i][Math.min(nv, j + 1)], P[i][Math.max(0, j - 1)])).norm()); }
  const F = (i: number, j: number) => P[i][j].clone().addS(N[i][j], thick), B = (i: number, j: number) => P[i][j].clone().addS(N[i][j], -thick), M = (i: number, j: number) => scale(N[i][j], -1);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    k.use('cloth', col((i + 0.5) / nu, (j + 0.5) / nv));
    k.quad(F(i, j), F(i + 1, j), F(i + 1, j + 1), F(i, j + 1), [N[i][j], N[i + 1][j], N[i + 1][j + 1], N[i][j + 1]]); k.quad(B(i + 1, j), B(i, j), B(i, j + 1), B(i + 1, j + 1), [M(i + 1, j), M(i, j), M(i, j + 1), M(i + 1, j + 1)]);
  }
  return k;
}
/** A line of text made of small bars, 5 high and 3 wide. */
const FONT: Record<string, string> = { S: '111100111001111', T: '111010010010010', A: '010101111101101', R: '110101110101101' };
function text(k: Kit, t: string, y: number, s: number, z: number, d = 0.03) {
  const w = t.length * 4 - 1; [...t].forEach((c, i) => [...(FONT[c] ?? '')].forEach((b, j) => { if (b === '1') k.box(v3((i * 4 + (j % 3) + 0.5 - w / 2) * s, y + (2 - Math.floor(j / 3)) * s, z), v3(s * 0.5, s * 0.5, d), 0.004); }));
}

/* ------------------------------------------------------------ sorting */
const sack = (c: Rgb, stripe: Rgb, seed: number) => () => {
  const k = kit(), r = new Rng(seed), n = 22, ph = [r.range(0, 6), r.range(0, 6)]; 
  // filled canvas bag: bulges, gathered at the neck
  const prof: [number, number][] = [[0.02, -1.5], [0.75, -1.46], [1.2, -1.1], [1.38, -0.5], [1.34, 0.1], [1.1, 0.62], [0.68, 0.98], [0.34, 1.12], [0.3, 1.24], [0.46, 1.46], [0.5, 1.58]];
  const P = (j: number, i: number) => { const a = (i / n) * TAU, [R, y] = prof[j], f = j > 5 ? 1 + 0.16 * Math.sin(a * 9) : 1 + 0.055 * Math.sin(a * 3 + ph[0] + y) + 0.03 * Math.sin(a * 7 + ph[1] - y * 2); return v3(Math.sin(a) * R * f, y, Math.cos(a) * R * f); };
  const N = (j: number, i: number) => cross(sub(P(j, i + 1), P(j, i - 1)), sub(P(Math.min(prof.length - 1, j + 1), i), P(Math.max(0, j - 1), i))).norm();
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) { k.use('cloth', j === 4 ? stripe : mix(c, INK, (i * 7 + j * 3) % 5 === 0 ? 0.06 : 0)); k.quad(P(j, i), P(j, i + 1), P(j + 1, i + 1), P(j + 1, i), [N(j, i), N(j, i + 1), N(j + 1, i + 1), N(j + 1, i)]); }
  k.use('cloth', CANVAS).at(v3(0, 1.17, 0), undefined, () => k.torus(0.33, 0.055, 18, 8)); k.at(v3(0, 1.17, 0.4), rx(0.3), () => k.cyl(v3(-0.05, 0, 0), v3(-0.12, -0.5, 0.05), 0.04, 0.04, 6));
  // tag, hook, trolley on the rail
  k.use('enamel', CREAM).box(v3(0.22, 0.72, 0.98), v3(0.2, 0.28, 0.015), 0.01, rx(-0.55)); k.use('metal', BRASS).cyl(v3(0, 1.5, 0), v3(0, 2.12, 0), 0.045, 0.045, 8); k.torus(0.001, 0.02, 4, 4);
  k.use('metal', STEEL).box(v3(0, 2.2, 0), v3(0.16, 0.12, 0.28), 0.04); for (const z of [-0.18, 0.18]) k.cyl(v3(-0.2, 2.42, z), v3(0.2, 2.42, z), 0.11, 0.11, 12);
  return k;
};
models.sack0 = sack(CREAM, CORAL, 3); models.sack1 = sack([0.62, 0.7, 0.66], SEA, 8); models.sack2 = sack([0.84, 0.66, 0.52], BRASS, 5);

const pile = (k: Kit, r: Rng, x: number, z: number, y: number, h: number, n: number) => { const cs = [CREAM, CREAM, ROSE, SUN, SEA, CREAM, MINT]; for (let i = 0; i < n; i++) { const a = r.range(0, TAU), d = Math.sqrt(r.next()), px = Math.sin(a) * d * x, pz = Math.cos(a) * d * z, c = cs[r.int(cs.length)], w = r.range(0.28, 0.5); k.use('cloth', c).ball(v3(px, y + h * (1 - d * d) * r.range(0.6, 1), pz), v3(w, w * r.range(0.45, 0.8), w * r.range(0.7, 1.2)), 8, 5); } };
const bin = (c: Rgb, seed: number) => () => {
  const k = kit(), r = new Rng(seed); k.use('enamel', c); const h = 0.85;
  for (const s of [-1, 1]) { k.box(v3(s * 1.34, -0.05, 0), v3(0.05, h, 1.3), 0.03, rz(-s * 0.08)); k.box(v3(0, -0.05, s * 1.34), v3(1.3, h, 0.05), 0.03, rx(s * 0.08)); }
  k.box(v3(0, -0.88, 0), v3(1.3, 0.05, 1.3), 0.02); k.use('metal', COPPER); for (const s of [-1, 1]) { k.cyl(v3(-1.45, 0.82, s * 1.42), v3(1.45, 0.82, s * 1.42), 0.07, 0.07, 8); k.cyl(v3(s * 1.42, 0.82, -1.45), v3(s * 1.42, 0.82, 1.45), 0.07, 0.07, 8); for (const t of [-1, 1]) { k.ball(v3(s * 1.42, 0.82, t * 1.42), v3(0.11, 0.11, 0.11), 10, 6); k.box(v3(s * 1.36, 0, t * 1.36), v3(0.08, 0.85, 0.08), 0.02); } }
  k.use('enamel', CREAM).box(v3(0, 0.05, 1.42), v3(0.55, 0.28, 0.02), 0.01, rx(0.08)); k.use('enamel', c).box(v3(0, 0.05, 1.44), v3(0.4, 0.05, 0.02), 0.01, rx(0.08)); pile(k, r, 1.2, 1.2, 0.62, 0.65, 30); return k;
};
models.bin0 = bin(MINT, 4); models.bin1 = bin(CORAL, 9);

/* ------------------------------------------------------------ washing machines */
models.start = () => {
  const k = kit(); k.at(v3(), rx(Math.PI / 2), () => { k.use('metal', COPPER).lathe([[1.5, -0.35], [1.5, 0.05], [1.42, 0.16], [1.2, 0.18], [1.16, 0.05]], 36); k.use('metal', STEEL).lathe([[1.16, 0.02], [1.04, 0.02]], 36); k.use('glow', [0.1, 0.9, 0.5]).lathe([[1.04, 0.04], [1.0, 0.04], [0.98, 0.34]], 36); k.use('glow', [0.05, 0.42, 0.22]).lathe([[0.98, 0.34], [0.86, 0.46], [0.4, 0.52], [0.0001, 0.53]], 36); });
  k.use('glow', WHITE); text(k, 'START', 0, 0.083, 0.55, 0.03); return k;
};
models.lifter = () => {
  const k = kit(); const h: [number, number][] = [[-0.95, -0.35], [0.95, -0.35], [0.62, 0.7], [0.3, 1.25], [-0.3, 1.25], [-0.62, 0.7]];
  k.at(v3(), ry(Math.PI / 2), () => { k.use('metal', STEEL).plate(h, 6.5); });
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { const x = -5.8 + i * 0.77; k.use('enamel', INK).at(v3(x, 0.32, s * 0.815), rx(s * 1.262), () => k.lathe([[0.17, 0.012], [0.0001, 0.012]], 10)); if (i % 2) k.at(v3(x, 0.95, s * 0.478), rx(s * 1.044), () => k.lathe([[0.13, 0.012], [0.0001, 0.012]], 10)); }
  k.use('metal', COPPER); for (const s of [-1, 1]) k.box(v3(s * 6.55, 0.35, 0), v3(0.1, 0.85, 0.75), 0.05); return k;
};

/** Water with foam on it, seen through the glass doors. Fills the lower part of a drum that lies along x. */
models.suds = () => {
  const k = kit(), r = new Rng(31), R = 9.3, L = 6.6, y0 = -1.6, a0 = Math.acos(y0 / R), n = 22, at = (i: number, x: number) => { const a = a0 + ((TAU - 2 * a0) * i) / n; return v3(x, Math.cos(a) * R, Math.sin(a) * R); };
  k.use('glow', [0.018, 0.07, 0.075]);
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const c = v3(s * L, y0, 0), A = at(i, s * L), B = at(i + 1, s * L), N = v3(s, 0, 0); if (s > 0) k.quad(c, B, A, c, [N, N, N, N]); else k.quad(c, A, B, c, [N, N, N, N]); }
  const w = Math.sin(a0) * R; k.box(v3(0, y0 - 0.1, 0), v3(L, 0.1, w - 0.1), 0.02);
  // foam: domes of many sizes that run into each other, one closed surface
  const D = Array.from({ length: 150 }, () => { const q = r.range(0.45, 1.25); return [r.range(-L, L), r.range(-w, w), q, r.range(0.05, 0.4)]; }), NX = 36, NZ = 50;
  const H = (x: number, z: number) => { let h = 0.04; for (const [a, b, q, up] of D) { const e = q * q - (x - a) ** 2 - (z - b) ** 2; if (e > 0) h = Math.max(h, up + Math.sqrt(e) * 0.75); } return h * Math.min(1, (w - Math.abs(z)) / 0.5 + 0.1); };
  const P = Array.from({ length: NX + 1 }, (_, a) => Array.from({ length: NZ + 1 }, (_, b) => { const x = -L + (a / NX) * 2 * L, z = (-1 + (b / NZ) * 2) * w * 0.99; return v3(x, y0 + H(x, z), z); }));
  const M = P.map((l, a) => l.map((_, b) => cross(sub(P[a][Math.min(NZ, b + 1)], P[a][Math.max(0, b - 1)]), sub(P[Math.min(NX, a + 1)][b], P[Math.max(0, a - 1)][b])).norm()));
  k.use('cloth', WHITE); for (let a = 0; a < NX; a++) for (let b = 0; b < NZ; b++) k.quad(P[a][b], P[a][b + 1], P[a + 1][b + 1], P[a + 1][b], [M[a][b], M[a][b + 1], M[a + 1][b + 1], M[a + 1][b]]);
  for (const s of [-1, 1]) for (let b = 0; b < NZ; b++) { const l = P[s < 0 ? 0 : NX], A = l[b], B = l[b + 1], dn = (p: V3) => v3(p.x, y0 - 0.25 - 0.18 * Math.sin(p.z * 2.3) ** 2, p.z), N = v3(s, 0.2, 0).norm(); if (s < 0) k.quad(dn(A), dn(B), B, A, [N, N, N, N]); else k.quad(dn(B), dn(A), A, B, [N, N, N, N]); }
  k.use('glow', [0.08, 0.16, 0.17]); for (const s of [-1, 1]) for (let i = 0; i < 40; i++) { const z = r.range(-0.85, 0.85) * R, y = r.range(-R * 0.9, y0 - 0.6), q = r.range(0.06, 0.2); if (Math.hypot(z, y) < R - 0.5) k.ball(v3(s * (L + 0.02), y, z), v3(0.03, q, q), 8, 5); } return k;
};

/** Steam gauge without its needle: red, yellow, green. */
models.gauge = () => {
  const k = kit(); k.at(v3(), rx(Math.PI / 2), () => { k.use('metal', BRASS).lathe([[2.2, 0], [2.2, 0.3], [2.05, 0.46], [1.88, 0.46], [1.82, 0.22]], 44); k.use('enamel', CREAM).lathe([[1.84, 0.2], [0.0001, 0.2]], 44); });
  for (let i = 0; i <= 20; i++) { const a = 2.2 - (i / 20) * 4.4, c: Rgb = i < 6 ? CORAL : i < 12 ? SUN : [0.16, 0.52, 0.3]; k.use('enamel', c).box(v3(-Math.sin(a) * 1.5, Math.cos(a) * 1.5, 0.215), v3(0.13, 0.17, 0.012), 0.004, rz(a)); if (i % 4 === 0) k.use('enamel', INK).box(v3(-Math.sin(a) * 1.2, Math.cos(a) * 1.2, 0.215), v3(0.022, 0.1, 0.012), 0.003, rz(a)); }
  k.use('metal', BRASS); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2; k.ball(v3(Math.sin(a) * 2.0, Math.cos(a) * 2.0, 0.44), v3(0.075, 0.075, 0.05), 8, 5); } return k;
};
models.needle = () => { const k = kit(); k.use('enamel', INK).box(v3(0, 0.55, 0), v3(0.05, 0.85, 0.02), 0.01); k.box(v3(0, 1.42, 0), v3(0.024, 0.12, 0.018), 0.006); k.box(v3(0, -0.35, 0), v3(0.11, 0.16, 0.02), 0.01); k.at(v3(), rx(Math.PI / 2), () => k.use('metal', BRASS).lathe([[0.2, -0.02], [0.2, 0.08], [0.12, 0.13], [0.0001, 0.14]], 16)); return k; };

/* ------------------------------------------------------------ pressing */
models.platen = () => {
  const k = kit(), hx = 10.5, hz = 4.8; 
  k.use('enamel', CREAM).box(v3(0, -0.72, 0), v3(hx - 0.15, 0.42, hz - 0.15), 0.3); k.use('metal', SOLE).box(v3(0, -0.2, 0), v3(hx, 0.22, hz), 0.06); k.use('enamel', CORAL).box(v3(0, 0.45, 0), v3(hx - 0.3, 0.5, hz - 0.35), 0.18);
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) k.use('enamel', i % 2 ? SUN : INK).box(v3(-hx + 0.75 + i * 1.5 + 0.01, -0.2, s * (hz + 0.012)), v3(0.74, 0.17, 0.02), 0.005);
  k.use('metal', STEEL); for (const x of [-7.5, -3.8, 3.8, 7.5]) k.box(v3(x, 1.02, 0), v3(0.22, 0.32, hz - 0.8), 0.08); k.box(v3(0, 1.05, 0), v3(hx - 1.2, 0.24, 0.3), 0.08);
  k.use('metal', COPPER).lathe([[2.2, 0.9], [2.2, 1.3], [1.5, 1.65], [1.0, 1.75]], 24); k.use('metal', SOLE).cyl(v3(0, 1.4, 0), v3(0, 7.8, 0), 0.92, 0.92, 20);
  for (const s of [-1, 1]) { k.use('metal', COPPER).cyl(v3(s * 6, 0.9, 0), v3(s * 6, 7.4, 0), 0.4, 0.4, 14); k.use('metal', BRASS); for (const t of [-1, 1]) k.cyl(v3(s * 9, 1.1, t * 3.3), v3(s * 3, 1.1, t * 3.3), 0.13, 0.13, 8); }
  k.use('glow', WARM); for (const x of [-9.6, 9.6]) for (const s of [-1, 1]) k.box(v3(x, 0.55, s * (hz - 0.3)), v3(0.32, 0.14, 0.05), 0.02); return k;
};
models.rod = () => { const k = kit(); k.use('metal', STEEL).cyl(v3(0, 0, 0), v3(0, 6.8, 0), 1.3, 1.3, 22); k.use('metal', COPPER).lathe([[1.3, -0.05], [1.5, -0.05], [1.5, 0.35], [1.3, 0.45]], 22); return k; };

/* ------------------------------------------------------------ pipes */
models.valve = () => {
  const k = kit(); k.at(v3(), rx(Math.PI / 2), () => {
    k.use('metal', COPPER).lathe([[0.95, -1.5], [0.95, -0.9], [1.25, -0.85], [1.25, -0.6], [0.8, -0.5], [0.55, -0.1], [0.3, 0], [0.3, 0.35]], 24); k.use('enamel', CORAL).at(v3(0, 0.35, 0), undefined, () => k.torus(1.2, 0.15, 40, 12));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; k.cyl(v3(Math.sin(a) * 0.2, 0.35, Math.cos(a) * 0.2), v3(Math.sin(a) * 1.15, 0.35, Math.cos(a) * 1.15), 0.1, 0.1, 8); }
    k.use('metal', BRASS).lathe([[0.36, 0.2], [0.36, 0.5], [0.2, 0.62], [0.0001, 0.64]], 18); k.use('glow', WARM).lathe([[1.62, -0.72], [1.48, -0.72]], 36);
  }); return k;
};

/* ------------------------------------------------------------ the last flight */
const brush = (a: Rgb, c: Rgb) => () => {
  const k = kit(), H = 5.9, R = 1.92, n = 22, rows = 13; k.use('metal', STEEL).cyl(v3(0, -H, 0), v3(0, H, 0), 0.32, 0.32, 12);
  for (const s of [-1, 1]) k.use('metal', COPPER).cyl(v3(0, s * H, 0), v3(0, s * (H - 0.3), 0), 0.8, 0.7, 18);
  const rng = new Rng(11), P = (R0: number, t: number, y: number) => v3(Math.sin(t) * R0, y, Math.cos(t) * R0), N = (t: number, y = 0) => v3(Math.sin(t), y, Math.cos(t)).norm();
  // strips of cloth thrown outwards by the spin. They are lit like one soft body, not like many thin plates
  for (let j = 0; j < rows; j++) { const y0 = -H + 0.35 + (j / rows) * (2 * H - 0.7), h = ((2 * H - 0.7) / rows) * 1.25, ring = j % 4 < 2 ? a : c;
    k.use('cloth', mix(ring, INK, 0.3)).lathe([[R * 0.74, y0], [R * 0.74, y0 + h]], 16);
    for (let i = 0; i < n; i++) { const A = ((i + (j % 2) * 0.5) / n) * TAU + rng.range(-0.05, 0.05), r = R * rng.range(0.93, 1.06), B = A + 0.42, drop = rng.range(0.06, 0.2); k.use('cloth', mix(ring, WHITE, rng.range(0, 0.16)));
      const p = [P(R * 0.72, A, y0), P(r, B, y0 - drop), P(r, B, y0 + h - drop), P(R * 0.72, A, y0 + h)], m = [N(A, -0.2), N(B, -0.2), N(B, 0.35), N(A, 0.35)] as [V3, V3, V3, V3]; k.quad(p[0], p[1], p[2], p[3], m); k.quad(p[1], p[0], p[3], p[2], [m[1], m[0], m[3], m[2]]);
    } }
  return k;
};
models.brush0 = brush([0.9, 0.24, 0.16], CREAM); models.brush1 = brush([0.16, 0.55, 0.58], [0.55, 0.85, 0.75]); models.brush2 = brush(SUN, CREAM);
models.paddle = () => {
  const k = kit(); k.at(v3(), rx(Math.PI / 2), () => { k.use('metal', COPPER).lathe([[8.56, 0.8], [8.05, 0.62], [8.05, -0.62], [8.56, -0.8]], 48); k.use('enamel', INK); for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; k.at(v3(Math.sin(a) * 8.03, 0, Math.cos(a) * 8.03), ry(a), () => k.box(v3(), v3(0.2, 0.26, 0.02), 0.01)); } });
  for (let j = 0; j < 3; j++) k.at(v3(), rz((-j * TAU) / 3), () => { // blade along +Y
    k.use('metal', STEEL).plate([[-0.55, 8.2], [-0.5, 4.3], [-0.2, 3.95], [0.2, 3.95], [0.5, 4.3], [0.55, 8.2]], 0.95); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.use('enamel', i % 2 ? INK : SUN).box(v3(0, 4.5 + i * 0.42, s * 0.955), v3(0.42, 0.2, 0.012), 0.004, rz(0));
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.use('enamel', INK).at(v3(0, 6.7 + i * 0.42, s * 0.955), rx((s * Math.PI) / 2), () => k.lathe([[0.15, 0.01], [0.0001, 0.01]], 10)); k.use('glow', HOT); for (const s of [-1, 1]) k.box(v3(0, 4.18, s * 0.96), v3(0.22, 0.07, 0.02), 0.01);
  }); return k;
};
models.roller = () => {
  const k = kit(), L = 7.3, R = 2.28; k.at(v3(), rz(-Math.PI / 2), () => {
    const n = 24, m = 14; for (let j = 0; j < m; j++) { const y0 = -L + 0.6 + (j / m) * (2 * L - 1.2), y1 = -L + 0.6 + ((j + 1) / m) * (2 * L - 1.2); for (let i = 0; i < n; i++) { const A = (i / n) * TAU, B = ((i + 1) / n) * TAU, P = (a: number, y: number) => v3(Math.sin(a) * R, y, Math.cos(a) * R), N = (a: number) => v3(Math.sin(a), 0, Math.cos(a)); k.use('cloth', (i + j * 2) % 12 < 2 ? CORAL : (i + j) % 7 === 0 ? mix(CREAM, INK, 0.12) : CREAM); k.quad(P(A, y0), P(B, y0), P(B, y1), P(A, y1), [N(A), N(B), N(B), N(A)]); } }
    k.use('metal', COPPER); for (const s of [-1, 1]) { k.lathe(s > 0 ? [[R, L - 0.6], [R + 0.14, L - 0.6], [R + 0.14, L - 0.2], [R - 0.3, L - 0.1]] : [[R - 0.3, -L + 0.1], [R + 0.14, -L + 0.2], [R + 0.14, -L + 0.6], [R, -L + 0.6]], 24); } k.use('metal', STEEL).cyl(v3(0, -L, 0), v3(0, L, 0), 0.6, 0.6, 14);
  }); return k;
};
models.iron = () => {
  // a clothes iron as big as a bus. Its tip points at whoever comes flying (+Z)
  const k = kit(), W = 4.4, F = 6.4, B = -5.1; 
  const outline = (w: number, f: number, b: number): [number, number][] => { const o: [number, number][] = [[-w, b + 0.5], [-w + 0.5, b], [w - 0.5, b], [w, b + 0.5]]; for (let i = 0; i <= 7; i++) { const t = i / 7; o.push([w * Math.cos((t * Math.PI) / 2) ** 0.85, -0.6 + (f + 0.6) * Math.sin((t * Math.PI) / 2)]); } for (let i = 6; i >= 0; i--) { const t = i / 7; o.push([-w * Math.cos((t * Math.PI) / 2) ** 0.85, -0.6 + (f + 0.6) * Math.sin((t * Math.PI) / 2)]); } return o; };
  // the outline lies in XZ: plate works in XY, so turn it. y of the outline becomes +Z
  const slab = (o: [number, number][], y: number, h: number) => k.at(v3(0, y, 0), rx(Math.PI / 2), () => k.plate(o, h));
  k.use('metal', SOLE); slab(outline(W, F, B), -1, 0.2); k.use('metal', COPPER); slab(outline(W - 0.15, F - 0.25, B + 0.1), -0.68, 0.14); k.use('enamel', CORAL); slab(outline(W - 0.35, F - 0.6, B + 0.25), -0.1, 0.46); slab(outline(W - 0.95, F - 1.6, B + 0.7), 0.62, 0.3); k.use('enamel', CREAM); slab(outline(W - 1.6, F - 2.7, B + 1.2), 1.02, 0.12);
  // sole: holes for the steam, seen when it hangs above
  k.use('enamel', INK); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const z = -3.6 + i * 0.7, w = (W - 1.3) * Math.min(1, Math.max(0.12, (F - 1 - z) / 5.4)); k.at(v3(s * w, -1.205, z), rx(Math.PI), () => k.lathe([[0.16, 0], [0.0001, 0]], 10)); }
  // handle with posts, dial, light
  k.use('enamel', [0.2, 0.09, 0.045]); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI, c = ((i + 1) / 8) * Math.PI, P = (t: number) => v3(0, 1.1 + Math.sin(t) ** 0.6 * 1.75, 0.2 + Math.cos(t) * 3.1); k.cyl(P(a), P(c), 0.52, 0.52, 14, false); k.ball(P(c), v3(0.52, 0.52, 0.52), 14, 8); }
  k.use('metal', BRASS); for (const z of [-2.85, 3.2]) k.cyl(v3(0, 0.9, z), v3(0, 1.5, z), 0.75, 0.6, 16); k.use('enamel', CREAM).at(v3(0, 1.1, 0.3), undefined, () => k.lathe([[0.95, 0], [0.95, 0.35], [0.8, 0.42], [0.0001, 0.42]], 24)); k.use('glow', HOT); for (const s of [-1, 1]) k.box(v3(s * 1.5, 1.18, 2.4), v3(0.3, 0.1, 0.55), 0.05); k.box(v3(0, -0.1, F - 0.55), v3(0.2, 0.16, 0.12), 0.05);
  // rams up into the ceiling
  for (const z of [-3.4, 1.2]) { k.use('metal', STEEL).cyl(v3(0, 0.8, z - 0.6), v3(0, 14, z - 0.6), 0.62, 0.62, 16); k.use('metal', COPPER).cyl(v3(0, 0.8, z - 0.6), v3(0, 1.5, z - 0.6), 0.95, 0.85, 16); }
  return k;
};
const sheet = (f: (u: number, v: number) => Rgb, seed: number) => () => {
  const k = kit(), r = new Rng(seed), w = r.range(5.6, 7.2), h = r.range(8, 10.5), ph = r.range(0, 6); 
  cloth(k, 14, 10, (u, v) => { const x = (u - 0.5) * w, d = 1 - v; return v3(x, -h * d - Math.abs(Math.sin(u * Math.PI * 4)) * 0.14 * v, Math.sin(u * 13 + ph) * 0.26 * (0.25 + d) + Math.sin(d * 4 + ph) * 0.12); }, f);
  k.use('metal', STEEL).cyl(v3(-w * 0.62, 0.03, 0), v3(w * 0.62, 0.03, 0), 0.05, 0.05, 6); for (let i = 0; i <= 4; i++) k.use('enamel', [0.5, 0.3, 0.14]).box(v3((i / 4 - 0.5) * w * 0.94, 0.02, 0.02), v3(0.06, 0.24, 0.1), 0.03); return k;
};
const band = (v: number) => (v > 0.08 && v < 0.12) || (v > 0.15 && v < 0.24);
models.sheet0 = sheet((_u, v) => (band(v) ? CORAL : WHITE), 2); models.sheet1 = sheet((u) => (Math.floor(u * 14) % 4 < 2 ? SEA : WHITE), 6); models.sheet2 = sheet((_u, v) => (v < 0.1 ? WHITE : ROSE), 9); models.sheet3 = sheet((_u, v) => (Math.floor(v * 10) % 5 === 1 ? SUN : WHITE), 13);
const towel = (c: Rgb, s: Rgb, seed: number) => () => { const k = kit(), ph = seed * 1.7; return cloth(k, 6, 9, (u, v) => v3((u - 0.5) * 0.95, Math.sin(v * 7 + ph) * 0.13 + Math.sin(u * 5 + ph) * 0.09, (v - 0.5) * 1.75), (_u, v) => (v < 0.12 || v > 0.88 ? c : v < 0.23 || v > 0.77 ? s : c), 0.022); };
models.towel0 = towel(WHITE, CORAL, 1); models.towel1 = towel(ROSE, WHITE, 2); models.towel2 = towel(WHITE, SEA, 3); models.towel3 = towel(SUN, WHITE, 4);
/** The front of the foam, rolling forward along -z. It is wider than every tunnel of the last flight, so the walls cut it and no edge shows. In the middle a few big bubbles, towards the walls more and smaller ones, and there it creeps ahead in tongues. */
models.foam = () => {
  const k = kit(), r = new Rng(21), R = 10.6, ph = Array.from({ length: 6 }, () => r.range(0, TAU)); k.uvs = 0.5; k.dark = 0.3;
  const tongue = (a: number) => 1.7 + 0.9 * Math.sin(a * 3 + ph[0]) + 0.75 * Math.sin(a * 5 + ph[1]) + 0.55 * Math.sin(a * 11 + ph[2]), ease = (t: number) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const F = (x: number, y: number) => { const d = Math.hypot(x, y), a = Math.atan2(x, y); return 0.55 * Math.sin(x * 0.7 + ph[3]) * Math.sin(y * 0.8 + ph[4]) + 0.25 * Math.sin(x * 1.9 + y * 1.3 + ph[5]) + tongue(a) * ease((d - 2.2) / 6) + Math.max(0, d - 7.5) * 0.5; };
  const P = (x: number, y: number, up = 0) => { const e = 0.05, n = v3((F(x + e, y) - F(x - e, y)) / (2 * e), (F(x, y + e) - F(x, y - e)) / (2 * e), 0), N = v3(-n.x, -n.y, -1).norm(); return { p: v3(x, y, -F(x, y)).addS(N, up), n: N }; };
  const NR = 26, NA = 72, at = (i: number, j: number) => { const d = R * (i / NR), a = (j / NA) * TAU; return P(Math.sin(a) * d, Math.cos(a) * d); };
  k.use('foam', WHITE); for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const A = at(i, j), B = at(i, j + 1), C = at(i + 1, j + 1), D = at(i + 1, j); k.quad(D.p, C.p, B.p, A.p, [D.n, C.n, B.n, A.n]); }
  const big: [number, number, number][] = [], put = (n: number, lo: number, hi: number, where: () => number, seg: number, rows: number, gap: number) => { for (let i = 0; i < n; i++) for (let t = 0; t < 14; t++) {
    const d = where(), a = r.range(0, TAU), x = Math.sin(a) * d, y = Math.cos(a) * d, s = r.range(lo, hi); if (big.some(([X, Y, S]) => Math.hypot(X - x, Y - y) < (S + s) * gap)) continue; big.push([x, y, s]);
    const c = P(x, y, -s * r.range(0.2, 0.5)), u = cross(c.n, Math.abs(c.n.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0)).norm(), g = r.range(0.93, 1); k.use('foam', [g, g, Math.min(1, g + 0.02)]); k.at(c.p, Quat.basis(u, c.n, cross(u, c.n)), () => k.ball(v3(), v3(s, s * 0.94, s), seg, rows, -0.25, 1)); break; } };
  put(10, 0.9, 1.6, () => Math.sqrt(r.next()) * 4.8, 22, 8, 0.78); put(170, 0.36, 0.8, () => Math.sqrt(r.next()) * 8.6, 12, 5, 0.64); put(950, 0.15, 0.36, () => 0.5 + 9 * Math.pow(r.next(), 0.6), 7, 3, 0.62); put(900, 0.07, 0.14, () => 3 + 6.6 * Math.pow(r.next(), 0.75), 5, 2, 0.66); 
  // light goes through foam: no side of a bubble is really dark, so all of them are shaded as if they looked more towards the front and up
  const N = k.bufs.foam!.nrm; for (let i = 0; i < N.length; i += 3) { const n = v3(N[i], N[i + 1] + 0.45, N[i + 2] - 0.75).norm(); N[i] = n.x; N[i + 1] = n.y; N[i + 2] = n.z; } return k;
};
models.robeHeap = () => robeHeap([[-0.45, -0.28, 0.12], [-0.3, -0.14, 0.06], [-0.55, -0.08, 0.045], [-0.36, -0.46, 0.036], [-0.16, -0.24, 0.03]]);
Object.assign(models, sockModels, dispatchModels);
