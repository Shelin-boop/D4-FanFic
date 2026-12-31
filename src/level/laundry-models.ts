import { Quat, Rng, V3, cross, scale, sub, v3 } from '../core/math';
import { Kit, type Rgb } from '../render/kit';

// Own objects of chapter 3, drawn by name: things use them with `model: 'name'`.
const TAU = Math.PI * 2;
const CREAM: Rgb = [0.86, 0.8, 0.68], CORAL: Rgb = [0.72, 0.17, 0.11], MINT: Rgb = [0.42, 0.68, 0.58], COPPER: Rgb = [0.86, 0.47, 0.28], BRASS: Rgb = [0.86, 0.66, 0.34], STEEL: Rgb = [0.58, 0.6, 0.63], DARK: Rgb = [0.1, 0.1, 0.11];
const INK: Rgb = [0.03, 0.03, 0.035], SUN: Rgb = [0.93, 0.62, 0.16], SEA: Rgb = [0.12, 0.42, 0.44], ROSE: Rgb = [0.82, 0.42, 0.4], CANVAS: Rgb = [0.72, 0.63, 0.46], WHITE: Rgb = [1, 1, 1], SOLE: Rgb = [0.78, 0.8, 0.84], WARM: Rgb = [1, 0.62, 0.32], HOT: Rgb = [1, 0.3, 0.08];
const rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** The paint picture of the ships has panel lines. Large objects here are smooth, so it is stretched until they are gone. */
const kit = () => { const k = new Kit(); k.uvs = 0.012; return k; };
export const models: Record<string, () => Kit> = {};

/** Cloth from a grid of points, with a front, a back and the color of every stripe. */
function cloth(k: Kit, nu: number, nv: number, at: (u: number, v: number) => V3, col: (u: number, v: number) => Rgb, thick = 0.03) {
  const P: V3[][] = [], N: V3[][] = [];
  for (let i = 0; i <= nu; i++) { P.push([]); for (let j = 0; j <= nv; j++) P[i].push(at(i / nu, j / nv)); }
  for (let i = 0; i <= nu; i++) { N.push([]); for (let j = 0; j <= nv; j++) N[i].push(cross(sub(P[Math.min(nu, i + 1)][j], P[Math.max(0, i - 1)][j]), sub(P[i][Math.min(nv, j + 1)], P[i][Math.max(0, j - 1)])).norm()); }
  const F = (i: number, j: number) => P[i][j].clone().addS(N[i][j], thick), B = (i: number, j: number) => P[i][j].clone().addS(N[i][j], -thick), M = (i: number, j: number) => scale(N[i][j], -1);
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    k.use('paint', col((i + 0.5) / nu, (j + 0.5) / nv));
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
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < n; i++) { k.use('paint', j === 4 ? stripe : mix(c, INK, (i * 7 + j * 3) % 5 === 0 ? 0.06 : 0)); k.quad(P(j, i), P(j, i + 1), P(j + 1, i + 1), P(j + 1, i), [N(j, i), N(j, i + 1), N(j + 1, i + 1), N(j + 1, i)]); }
  k.use('paint', CANVAS).at(v3(0, 1.17, 0), undefined, () => k.torus(0.33, 0.055, 18, 8)); k.at(v3(0, 1.17, 0.4), rx(0.3), () => k.cyl(v3(-0.05, 0, 0), v3(-0.12, -0.5, 0.05), 0.04, 0.04, 6));
  // tag, hook, trolley on the rail
  k.use('paint', CREAM).box(v3(0.22, 0.72, 0.98), v3(0.2, 0.28, 0.015), 0.01, rx(-0.55)); k.use('metal', BRASS).cyl(v3(0, 1.5, 0), v3(0, 2.12, 0), 0.045, 0.045, 8); k.torus(0.001, 0.02, 4, 4);
  k.use('metal', STEEL).box(v3(0, 2.2, 0), v3(0.16, 0.12, 0.28), 0.04); for (const z of [-0.18, 0.18]) k.cyl(v3(-0.2, 2.42, z), v3(0.2, 2.42, z), 0.11, 0.11, 12);
  return k;
};
models.sack0 = sack(CREAM, CORAL, 3); models.sack1 = sack([0.62, 0.7, 0.66], SEA, 8); models.sack2 = sack([0.84, 0.66, 0.52], BRASS, 5);

const pile = (k: Kit, r: Rng, x: number, z: number, y: number, h: number, n: number) => { const cs = [CREAM, CREAM, ROSE, SUN, SEA, CREAM, MINT]; for (let i = 0; i < n; i++) { const a = r.range(0, TAU), d = Math.sqrt(r.next()), px = Math.sin(a) * d * x, pz = Math.cos(a) * d * z, c = cs[r.int(cs.length)], w = r.range(0.28, 0.5); k.use('paint', c).ball(v3(px, y + h * (1 - d * d) * r.range(0.6, 1), pz), v3(w, w * r.range(0.45, 0.8), w * r.range(0.7, 1.2)), 8, 5); } };
const bin = (c: Rgb, seed: number) => () => {
  const k = kit(), r = new Rng(seed); k.use('paint', c); const h = 0.85;
  for (const s of [-1, 1]) { k.box(v3(s * 1.34, -0.05, 0), v3(0.05, h, 1.3), 0.03, rz(-s * 0.08)); k.box(v3(0, -0.05, s * 1.34), v3(1.3, h, 0.05), 0.03, rx(s * 0.08)); }
  k.box(v3(0, -0.88, 0), v3(1.3, 0.05, 1.3), 0.02); k.use('metal', COPPER); for (const s of [-1, 1]) { k.cyl(v3(-1.45, 0.82, s * 1.42), v3(1.45, 0.82, s * 1.42), 0.07, 0.07, 8); k.cyl(v3(s * 1.42, 0.82, -1.45), v3(s * 1.42, 0.82, 1.45), 0.07, 0.07, 8); for (const t of [-1, 1]) { k.ball(v3(s * 1.42, 0.82, t * 1.42), v3(0.11, 0.11, 0.11), 10, 6); k.box(v3(s * 1.36, 0, t * 1.36), v3(0.08, 0.85, 0.08), 0.02); } }
  k.use('paint', CREAM).box(v3(0, 0.05, 1.42), v3(0.55, 0.28, 0.02), 0.01, rx(0.08)); k.use('paint', c).box(v3(0, 0.05, 1.44), v3(0.4, 0.05, 0.02), 0.01, rx(0.08)); pile(k, r, 1.2, 1.2, 0.62, 0.65, 30); return k;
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
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { const x = -5.8 + i * 0.77; k.use('paint', INK).at(v3(x, 0.32, s * 0.815), rx(s * 1.262), () => k.lathe([[0.17, 0.012], [0.0001, 0.012]], 10)); if (i % 2) k.at(v3(x, 0.95, s * 0.478), rx(s * 1.044), () => k.lathe([[0.13, 0.012], [0.0001, 0.012]], 10)); }
  k.use('metal', COPPER); for (const s of [-1, 1]) k.box(v3(s * 6.55, 0.35, 0), v3(0.1, 0.85, 0.75), 0.05); return k;
};

/* ------------------------------------------------------------ pressing */
models.platen = () => {
  const k = kit(), hx = 10.5, hz = 4.8; 
  k.use('paint', CREAM).box(v3(0, -0.72, 0), v3(hx - 0.15, 0.42, hz - 0.15), 0.3); k.use('metal', SOLE).box(v3(0, -0.2, 0), v3(hx, 0.22, hz), 0.06); k.use('paint', CORAL).box(v3(0, 0.45, 0), v3(hx - 0.3, 0.5, hz - 0.35), 0.18);
  for (let i = 0; i < 14; i++) for (const s of [-1, 1]) k.use('paint', i % 2 ? SUN : INK).box(v3(-hx + 0.75 + i * 1.5 + 0.01, -0.2, s * (hz + 0.012)), v3(0.74, 0.17, 0.02), 0.005);
  k.use('metal', STEEL); for (const x of [-7.5, -3.8, 3.8, 7.5]) k.box(v3(x, 1.02, 0), v3(0.22, 0.32, hz - 0.8), 0.08); k.box(v3(0, 1.05, 0), v3(hx - 1.2, 0.24, 0.3), 0.08);
  k.use('metal', COPPER).lathe([[2.2, 0.9], [2.2, 1.3], [1.5, 1.65], [1.0, 1.75]], 24); k.use('metal', SOLE).cyl(v3(0, 1.4, 0), v3(0, 7.8, 0), 0.92, 0.92, 20);
  for (const s of [-1, 1]) { k.use('metal', COPPER).cyl(v3(s * 6, 0.9, 0), v3(s * 6, 7.4, 0), 0.4, 0.4, 14); k.use('metal', BRASS); for (const t of [-1, 1]) k.cyl(v3(s * 9, 1.1, t * 3.3), v3(s * 3, 1.1, t * 3.3), 0.13, 0.13, 8); }
  k.use('glow', WARM); for (const x of [-9.6, 9.6]) for (const s of [-1, 1]) k.box(v3(x, 0.55, s * (hz - 0.3)), v3(0.32, 0.14, 0.05), 0.02); return k;
};
models.rod = () => { const k = kit(); k.use('metal', STEEL).cyl(v3(0, 0, 0), v3(0, 6.8, 0), 1.3, 1.3, 22); k.use('metal', COPPER).lathe([[1.3, -0.05], [1.5, -0.05], [1.5, 0.35], [1.3, 0.45]], 22); return k; };

/* ------------------------------------------------------------ pipes */
models.valve = () => {
  const k = kit(); k.at(v3(), rx(Math.PI / 2), () => {
    k.use('metal', COPPER).lathe([[0.95, -1.5], [0.95, -0.9], [1.25, -0.85], [1.25, -0.6], [0.8, -0.5], [0.55, -0.1], [0.3, 0], [0.3, 0.35]], 24); k.use('paint', CORAL).at(v3(0, 0.35, 0), undefined, () => k.torus(1.2, 0.15, 40, 12));
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; k.cyl(v3(Math.sin(a) * 0.2, 0.35, Math.cos(a) * 0.2), v3(Math.sin(a) * 1.15, 0.35, Math.cos(a) * 1.15), 0.1, 0.1, 8); }
    k.use('metal', BRASS).lathe([[0.36, 0.2], [0.36, 0.5], [0.2, 0.62], [0.0001, 0.64]], 18); k.use('glow', WARM).lathe([[1.62, -0.72], [1.48, -0.72]], 36);
  }); return k;
};
models.kite = () => {
  const k = kit(); k.at(v3(), rx(-Math.PI / 2), () => { // nose along -Z
    k.use('paint', CREAM).lathe([[0.1, -0.62], [0.17, -0.55], [0.2, -0.2], [0.2, 0.3], [0.17, 0.48]], 22); k.use('paint', CORAL).lathe([[0.205, -0.12], [0.205, 0.08]], 22); k.use('metal', BRASS).lathe([[0.17, 0.48], [0.18, 0.52], [0.13, 0.62], [0.11, 0.62]], 22); k.use('glass', [0.6, 0.85, 1]).lathe([[0.11, 0.62], [0.08, 0.67], [0.0001, 0.69]], 18); k.use('glow', [0.35, 0.75, 1]).lathe([[0.1, 0.6], [0.0001, 0.6]], 14);
    k.use('metal', DARK).lathe([[0.13, -0.72], [0.1, -0.6]], 18); k.use('glow', HOT).lathe([[0.1, -0.66], [0.0001, -0.66]], 14);
    for (let i = 0; i < 4; i++) k.at(v3(), ry((i / 4) * TAU + 0.785), () => { k.use('paint', CORAL).plate([[0.17, -0.58], [0.52, -0.42], [0.17, 0.02]], 0.014); k.use('metal', BRASS).cyl(v3(0.17, -0.58, 0), v3(0.52, -0.42, 0), 0.018, 0.018, 6); });
  }); return k;
};

/* ------------------------------------------------------------ the last flight */
const brush = (a: Rgb, c: Rgb) => () => {
  const k = kit(), H = 5.9, R = 1.92, n = 22, rows = 13; k.use('metal', STEEL).cyl(v3(0, -H, 0), v3(0, H, 0), 0.32, 0.32, 12);
  for (const s of [-1, 1]) k.use('metal', COPPER).cyl(v3(0, s * H, 0), v3(0, s * (H - 0.3), 0), 0.8, 0.7, 18);
  const rng = new Rng(11);
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { // flaps of cloth, thrown outwards by the spin
    const y0 = -H + 0.4 + (j / rows) * (2 * H - 0.8), y1 = y0 + ((2 * H - 0.8) / rows) * 1.12, A = ((i + (j % 2) * 0.5) / n) * TAU, r = R * rng.range(0.86, 1), b = A + 0.3, m = A + 0.13;
    k.use('paint', mix(j % 4 < 2 ? a : c, INK, rng.range(0, 0.25))); const P = (R0: number, t: number, y: number) => v3(Math.sin(t) * R0, y, Math.cos(t) * R0);
    const p = [P(0.3, A, y0), P(r * 0.6, m, y0), P(r, b, y0 - 0.08), P(0.3, A, y1), P(r * 0.6, m, y1), P(r, b, y1 - 0.08)];
    k.quad(p[0], p[1], p[4], p[3]); k.quad(p[1], p[2], p[5], p[4]); k.quad(p[1], p[0], p[3], p[4]); k.quad(p[2], p[1], p[4], p[5]);
  }
  return k;
};
models.brush0 = brush(CORAL, CREAM); models.brush1 = brush(SEA, MINT); models.brush2 = brush(SUN, CREAM);
models.paddle = () => {
  const k = kit(); k.at(v3(), rx(Math.PI / 2), () => { k.use('metal', COPPER).lathe([[8.56, 0.8], [8.05, 0.62], [8.05, -0.62], [8.56, -0.8]], 48); k.use('paint', INK); for (let i = 0; i < 48; i++) { const a = (i / 48) * TAU; k.at(v3(Math.sin(a) * 8.03, 0, Math.cos(a) * 8.03), ry(a), () => k.box(v3(), v3(0.2, 0.26, 0.02), 0.01)); } });
  for (let j = 0; j < 3; j++) k.at(v3(), rz((-j * TAU) / 3), () => { // blade along +Y
    k.use('metal', STEEL).plate([[-0.55, 8.2], [-0.5, 4.3], [-0.2, 3.95], [0.2, 3.95], [0.5, 4.3], [0.55, 8.2]], 0.95); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.use('paint', i % 2 ? INK : SUN).box(v3(0, 4.5 + i * 0.42, s * 0.955), v3(0.42, 0.2, 0.012), 0.004, rz(0));
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.use('paint', INK).at(v3(0, 6.7 + i * 0.42, s * 0.955), rx((s * Math.PI) / 2), () => k.lathe([[0.15, 0.01], [0.0001, 0.01]], 10)); k.use('glow', HOT); for (const s of [-1, 1]) k.box(v3(0, 4.18, s * 0.96), v3(0.22, 0.07, 0.02), 0.01);
  }); return k;
};
models.roller = () => {
  const k = kit(), L = 7.3, R = 2.28; k.at(v3(), rz(-Math.PI / 2), () => {
    const n = 24, m = 14; for (let j = 0; j < m; j++) { const y0 = -L + 0.6 + (j / m) * (2 * L - 1.2), y1 = -L + 0.6 + ((j + 1) / m) * (2 * L - 1.2); for (let i = 0; i < n; i++) { const A = (i / n) * TAU, B = ((i + 1) / n) * TAU, P = (a: number, y: number) => v3(Math.sin(a) * R, y, Math.cos(a) * R), N = (a: number) => v3(Math.sin(a), 0, Math.cos(a)); k.use('paint', (i + j * 2) % 12 < 2 ? CORAL : (i + j) % 7 === 0 ? mix(CREAM, INK, 0.12) : CREAM); k.quad(P(A, y0), P(B, y0), P(B, y1), P(A, y1), [N(A), N(B), N(B), N(A)]); } }
    k.use('metal', COPPER); for (const s of [-1, 1]) { k.lathe(s > 0 ? [[R, L - 0.6], [R + 0.14, L - 0.6], [R + 0.14, L - 0.2], [R - 0.3, L - 0.1]] : [[R - 0.3, -L + 0.1], [R + 0.14, -L + 0.2], [R + 0.14, -L + 0.6], [R, -L + 0.6]], 24); } k.use('metal', STEEL).cyl(v3(0, -L, 0), v3(0, L, 0), 0.6, 0.6, 14);
  }); return k;
};
models.iron = () => {
  // a clothes iron as big as a bus. Its tip points at whoever comes flying (+Z)
  const k = kit(), W = 4.4, F = 6.4, B = -5.1; 
  const outline = (w: number, f: number, b: number): [number, number][] => { const o: [number, number][] = [[-w, b + 0.5], [-w + 0.5, b], [w - 0.5, b], [w, b + 0.5]]; for (let i = 0; i <= 7; i++) { const t = i / 7; o.push([w * Math.cos((t * Math.PI) / 2) ** 0.85, -0.6 + (f + 0.6) * Math.sin((t * Math.PI) / 2)]); } for (let i = 6; i >= 0; i--) { const t = i / 7; o.push([-w * Math.cos((t * Math.PI) / 2) ** 0.85, -0.6 + (f + 0.6) * Math.sin((t * Math.PI) / 2)]); } return o; };
  // the outline lies in XZ: plate works in XY, so turn it. y of the outline becomes +Z
  const slab = (o: [number, number][], y: number, h: number) => k.at(v3(0, y, 0), rx(Math.PI / 2), () => k.plate(o, h));
  k.use('metal', SOLE); slab(outline(W, F, B), -1, 0.2); k.use('metal', COPPER); slab(outline(W - 0.15, F - 0.25, B + 0.1), -0.68, 0.14); k.use('paint', CORAL); slab(outline(W - 0.35, F - 0.6, B + 0.25), -0.1, 0.46); slab(outline(W - 0.95, F - 1.6, B + 0.7), 0.62, 0.3); k.use('paint', CREAM); slab(outline(W - 1.6, F - 2.7, B + 1.2), 1.02, 0.12);
  // sole: holes for the steam, seen when it hangs above
  k.use('paint', INK); for (let i = 0; i < 12; i++) for (const s of [-1, 1]) { const z = -3.6 + i * 0.7, w = (W - 1.3) * Math.min(1, Math.max(0.12, (F - 1 - z) / 5.4)); k.at(v3(s * w, -1.205, z), rx(Math.PI), () => k.lathe([[0.16, 0], [0.0001, 0]], 10)); }
  // handle with posts, dial, light
  k.use('paint', [0.2, 0.09, 0.045]); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI, c = ((i + 1) / 8) * Math.PI, P = (t: number) => v3(0, 1.1 + Math.sin(t) ** 0.6 * 1.75, 0.2 + Math.cos(t) * 3.1); k.cyl(P(a), P(c), 0.52, 0.52, 14, false); k.ball(P(c), v3(0.52, 0.52, 0.52), 14, 8); }
  k.use('metal', BRASS); for (const z of [-2.85, 3.2]) k.cyl(v3(0, 0.9, z), v3(0, 1.5, z), 0.75, 0.6, 16); k.use('paint', CREAM).at(v3(0, 1.1, 0.3), undefined, () => k.lathe([[0.95, 0], [0.95, 0.35], [0.8, 0.42], [0.0001, 0.42]], 24)); k.use('glow', HOT); for (const s of [-1, 1]) k.box(v3(s * 1.5, 1.18, 2.4), v3(0.3, 0.1, 0.55), 0.05); k.box(v3(0, -0.1, F - 0.55), v3(0.2, 0.16, 0.12), 0.05);
  // rams up into the ceiling
  for (const z of [-3.4, 1.2]) { k.use('metal', STEEL).cyl(v3(0, 0.8, z - 0.6), v3(0, 14, z - 0.6), 0.62, 0.62, 16); k.use('metal', COPPER).cyl(v3(0, 0.8, z - 0.6), v3(0, 1.5, z - 0.6), 0.95, 0.85, 16); }
  return k;
};
const sheet = (f: (u: number, v: number) => Rgb, seed: number) => () => {
  const k = kit(), r = new Rng(seed), w = r.range(5.6, 7.2), h = r.range(8, 10.5), ph = r.range(0, 6); 
  cloth(k, 14, 10, (u, v) => { const x = (u - 0.5) * w, d = 1 - v; return v3(x, -h * d - Math.abs(Math.sin(u * Math.PI * 4)) * 0.14 * v, Math.sin(u * 13 + ph) * 0.26 * (0.25 + d) + Math.sin(d * 4 + ph) * 0.12); }, f);
  k.use('metal', STEEL).cyl(v3(-w * 0.62, 0.03, 0), v3(w * 0.62, 0.03, 0), 0.05, 0.05, 6); for (let i = 0; i <= 4; i++) k.use('paint', [0.5, 0.3, 0.14]).box(v3((i / 4 - 0.5) * w * 0.94, 0.02, 0.02), v3(0.06, 0.24, 0.1), 0.03); return k;
};
const band = (v: number) => (v > 0.08 && v < 0.12) || (v > 0.15 && v < 0.24);
models.sheet0 = sheet((_u, v) => (band(v) ? CORAL : CREAM), 2); models.sheet1 = sheet((u) => (Math.floor(u * 14) % 4 < 2 ? SEA : CREAM), 6); models.sheet2 = sheet((_u, v) => (v < 0.1 ? CREAM : ROSE), 9); models.sheet3 = sheet((_u, v) => (Math.floor(v * 10) % 5 === 1 ? SUN : CREAM), 13);
const towel = (c: Rgb, s: Rgb, seed: number) => () => { const k = kit(), ph = seed * 1.7; return cloth(k, 6, 9, (u, v) => v3((u - 0.5) * 0.95, Math.sin(v * 7 + ph) * 0.13 + Math.sin(u * 5 + ph) * 0.09, (v - 0.5) * 1.75), (_u, v) => (v < 0.12 || v > 0.88 ? c : v < 0.23 || v > 0.77 ? s : c), 0.022); };
models.towel0 = towel(CREAM, CORAL, 1); models.towel1 = towel(ROSE, CREAM, 2); models.towel2 = towel(CREAM, SEA, 3); models.towel3 = towel(SUN, CREAM, 4);
models.foam = () => {
  const k = kit(), r = new Rng(21); 
  // a wall of bubbles rolling forward, highest at the rim
  for (let i = 0; i < 120; i++) { const a = r.range(0, TAU), d = Math.sqrt(r.next()) * 7.2, s = r.range(0.7, 2.3) * (1.15 - d * 0.04), z = -r.range(-1, 3.4) + d * 0.28; k.use('paint', mix([0.92, 0.95, 1], [0.6, 0.78, 0.9], r.range(0, 0.55))).ball(v3(Math.sin(a) * d, Math.cos(a) * d * 0.88, z), v3(s, s, s), 12, 8); }
  k.use('paint', [0.75, 0.86, 0.95]).at(v3(0, 0, 1.6), rx(Math.PI / 2), () => k.lathe([[9, -0.05], [0.0001, -0.05]], 24)); k.at(v3(0, 0, 1.6), rx(-Math.PI / 2), () => k.lathe([[9, 0], [0.0001, 0]], 24)); return k;
};

/* ------------------------------------------------------------ sixty-three bathrobes */
models.robes = () => {
  const k = kit().push(v3(0, -5, 0)), r = new Rng(63), R = 4.05, H = 2.7, hill = (d: number) => (d < R ? H * (1 - (d / R) ** 2.2) : -(d - R) * 2.2);
  const TRIM: Rgb[] = [[0.3, 0.52, 0.5], [0.66, 0.34, 0.28], [0.62, 0.52, 0.34]], BASE: Rgb[] = [[0.95, 0.93, 0.88], [0.93, 0.9, 0.83], [0.95, 0.93, 0.88], [0.9, 0.76, 0.7], [0.76, 0.85, 0.8]];
  // what lies further down
  k.use('paint', [0.4, 0.37, 0.33]).lathe([[R - 0.1, -0.5], [R - 0.15, -0.12], [R * 0.8, H * 0.32], [R * 0.6, H * 0.6], [R * 0.35, H * 0.84], [R * 0.15, H * 0.93], [0.0001, H * 0.95]], 26);
  for (let i = 0; i < 63; i++) {
    // from the rim to the top. The last ones lie highest and are seen whole
    const f = (i + 0.5) / 63, d = R * 1.02 * Math.sqrt(1 - f), a = i * 2.39996 + 0.4, cx = Math.sin(a) * d, cz = Math.cos(a) * d, turn = a + r.range(-0.8, 0.8) + (i % 4 === 1 ? Math.PI : 0), lift = 0.05 + r.range(0, 0.1), s = 1.18;
    const base = BASE[(i * 7) % 5], trim = TRIM[i % 3], ux = v3(Math.cos(turn), 0, -Math.sin(turn)), uy = v3(Math.sin(turn), 0, Math.cos(turn)), ph = r.range(0, 6), deep = 0.62 + 0.38 * Math.min(1, f * 2.2);
    // x to the side, y down to the hem, z off the hill. Lying cloth keeps its length: it moves less outwards where the hill is steep
    const at = (x: number, y: number, z = 0) => { x *= s; y *= s; const L = Math.hypot(x, y), g = Math.abs(hill(Math.hypot(cx + (ux.x * x + uy.x * y) * 0.6, cz + (ux.z * x + uy.z * y) * 0.6)) - hill(d)), q = L > 0 ? 1 / Math.sqrt(1 + (g / Math.max(0.2, L * 0.6)) ** 2) : 1; const X0 = cx + (ux.x * x + uy.x * y) * q, Z0 = cz + (ux.z * x + uy.z * y) * q; return v3(X0, hill(Math.hypot(X0, Z0)) + lift + z + 0.035 * Math.sin(x * 9 + ph + y * 2) + 0.05 * Math.sin(y * 4 + ph * 2 + x), Z0); };
    const lit = (c: Rgb, e: number): Rgb => { const m = deep * e; return [c[0] * m, c[1] * m, c[2] * m]; };
    // the coat, shoulders narrow, hem wide
    cloth(k, 8, 9, (u, v) => { const y = -0.85 + v * 2.05, w = v < 0.12 ? 0.34 + v * 1.4 : 0.5 + (v - 0.12) * 0.22; return at((u - 0.5) * 2 * w, y); }, (u, v) => lit(Math.abs(v - 0.94) < 0.03 ? trim : base, u < 0.13 || u > 0.87 || v > 0.93 ? 0.8 : 1), 0.028);
    // sleeves with a cuff
    for (const m of [-1, 1]) cloth(k, 6, 3, (u, v) => { const q = m > 0 ? u : 1 - u; return at(m * (0.42 + q * 0.62), -0.66 + q * (0.62 + 0.3 * Math.sin(ph + m)) + (v - 0.5) * 0.42, 0.05 + 0.05 * Math.sin(v * Math.PI)); }, (u) => { const q = m > 0 ? u : 1 - u; return lit(q > 0.66 && q < 0.84 ? trim : base, 0.95); }, 0.035);
    // shawl collar: two soft bands that meet at the belt
    for (const m of [-1, 1]) cloth(k, 2, 7, (u, v) => at(m * ((m > 0 ? u : 1 - u) * 0.15 + 0.02 + (1 - v) * 0.15), -0.84 + v * 0.98, 0.07 + 0.03 * Math.sin(u * Math.PI)), () => lit(mix(base, WHITE, 0.4), 1), 0.03);
    // the dark opening above the collar, the belt and its loose end
    cloth(k, 2, 1, (u, v) => at((u - 0.5) * 0.3, -0.84 + v * 0.14, 0.045), () => lit(trim, 0.6), 0.01);
    cloth(k, 8, 1, (u, v) => at((u - 0.5) * 1.06, 0.2 + (v - 0.5) * 0.12, 0.05), () => lit(trim, 1), 0.02);
    for (const m of [0.05, 0.13]) cloth(k, 1, 4, (u, v) => at(m + (u - 0.5) * 0.09 + v * 0.1 * Math.sin(ph), 0.22 + v * (0.5 + m), 0.075), () => lit(trim, 0.9), 0.012);
    if (i === 58) for (const [x, y, q] of [[0.24, -0.12, 0.13], [0.31, 0.02, 0.06], [0.17, 0.0, 0.045]]) k.use('paint', [0.36, 0.01, 0.02]).ball(at(x, y, 0.05), v3(q, 0.035, q * 0.8), 10, 6); // jam
  }
  return k;
};
