import { Quat, V3, cross, sub, v3 } from '../core/math';
import { Kit, type Rgb } from '../render/kit';
import { SWIRL } from './cold-cream';

const P = Math.PI, rx = (a: number) => Quat.axis(1, 0, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const MINT: Rgb = [0.38, 0.7, 0.6], CREAM: Rgb = [0.95, 0.88, 0.72], PINK: Rgb = [0.95, 0.52, 0.62], BRASS: Rgb = [0.83, 0.6, 0.3], STEEL: Rgb = [0.78, 0.8, 0.82], GUN: Rgb = [0.2, 0.22, 0.25], WAFFLE: Rgb = [0.78, 0.5, 0.24], DARK: Rgb = [0.05, 0.17, 0.18], FROST: Rgb = [0.86, 0.93, 0.98], BACK: Rgb = [0.07, 0.2, 0.2], ROSE: Rgb = [0.78, 0.25, 0.36], VANILLA: Rgb = [0.72, 0.62, 0.43], RED: Rgb = [0.75, 0.06, 0.1];

/** A rope through points, with ridges like ice cream from a star nozzle, one half pink and one half vanilla. */
function rope(k: Kit, pts: V3[], rad: (i: number) => number, twist: (i: number) => number) {
  const N = 14, ring = pts.map((p, i) => {
    const d = sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).norm(), x = cross(Math.abs(d.y) > 0.9 ? v3(0, 0, 1) : v3(0, 1, 0), d).norm(), y = cross(d, x);
    return Array.from({ length: N + 1 }, (_, j) => { const a = (j / N) * P * 2, n = v3(0, 0, 0).addS(x, Math.cos(a)).addS(y, Math.sin(a)), r = rad(i) * (j % 2 ? 0.9 : 1.06); return { p: p.clone().addS(n, r), n }; });
  });
  for (let i = 0; i < ring.length - 1; i++) for (let j = 0; j < N; j++) {
    const a = ring[i][j], b = ring[i][j + 1], c = ring[i + 1][j + 1], d = ring[i + 1][j], t = (((j / N + twist(i)) % 1) + 1) % 1; k.use('enamel', t < 0.5 ? ROSE : VANILLA); k.quad(a.p, b.p, c.p, d.p, [a.n, b.n, c.n, d.n]);
  }
  for (const [i, s] of [[0, 1], [ring.length - 1, -1]]) for (let j = 0; j < N; j++) { const a = ring[i][j].p, b = ring[i][j + 1].p; if (s > 0) k.tri(pts[i], b, a); else k.tri(pts[i], a, b); }
}
/** Ice cream on a cone as one long spiral, cut into pieces that appear one after the other. Origin: rim of the cone. */
const TURNS = 4.6, EACH = 11, way = (u: number) => { const a = u * TURNS * P * 2, r = 0.56 * (1 - u) ** 0.85, y = 0.12 + 1.66 * u ** 0.92; return v3(Math.sin(a) * r, y, Math.cos(a) * r); };
function swirl(i: number) {
  const k = new Kit(), u = (j: number) => (i + j / EACH) / SWIRL; rope(k, Array.from({ length: EACH + 1 }, (_, j) => way(Math.min(1, u(j) + (j === EACH ? 0.004 : 0)))), (j) => 0.33 * (1 - u(j)) ** 0.55 + 0.03, (j) => u(j) * TURNS * 0.5);
  if (i < 7) k.use('enamel', i % 2 ? ROSE : VANILLA).ball(v3(0, 0.1 + i * 0.16, 0), v3(0.5 * (1 - i / 10), 0.24, 0.5 * (1 - i / 10)), 14, 6); if (!i) k.use('enamel', ROSE).ball(v3(0, 0.06, 0), v3(0.72, 0.34, 0.72), 22, 8); return k;
}
/** flat picture of an ice cream cone, about 1 high */
function conePicture(k: Kit, s: number, z: number) {
  const half = (r: number, x: number, y: number): [number, number][] => Array.from({ length: 13 }, (_, i) => [x + Math.cos((i / 12) * P) * r, y + Math.sin((i / 12) * P) * r * 1.05]);
  k.at(v3(0, 0, z), undefined, () => { k.use('glow', [0.62, 0.36, 0.14]).plate([[0, -0.62], [0.27, 0], [-0.27, 0]], 0.02); k.use('glow', [0.72, 0.3, 0.38]).plate(half(0.34, 0, 0.02), 0.03); k.use('glow', [0.75, 0.66, 0.46]).plate(half(0.25, 0, 0.24), 0.04); k.use('glow', [0.72, 0.3, 0.38]).plate(half(0.15, 0, 0.44), 0.05); k.use('glow', [0.6, 0.03, 0.05]).plate(Array.from({ length: 14 }, (_, i) => [Math.cos((i / 14) * P * 2) * 0.08, 0.65 + Math.sin((i / 14) * P * 2) * 0.08]), 0.055); }, v3(s, s, 1));
}
/** The tune as a picture: a bell, the lines with the signs on them (own things), an ice cream cone. */
function tuneboard() {
  const k = new Kit(); k.use('enamel', DARK).box(v3(), v3(6, 0.92, 0.06), 0.03); k.use('metal', BRASS); for (const s of [-1, 1]) { k.box(v3(0, s * 0.92, 0.03), v3(6.06, 0.06, 0.1), 0.02); k.box(v3(s * 6, 0, 0.03), v3(0.06, 0.92, 0.1), 0.02); k.cyl(v3(s * 4.6, 0.9, -0.02), v3(s * 4.6, 1.35, -0.02), 0.03, 0.03, 6); }
  k.use('glow', [0.3, 0.42, 0.38]); for (const y of [-0.42, -0.14, 0.14, 0.42]) k.box(v3(-0.02, y, 0.07), v3(4.15, 0.012, 0.012), 0.002);
  // bell on the left
  k.at(v3(-5, 0.02, 0.07), undefined, () => { const q: [number, number][] = [[0.52, -0.36], [0.4, -0.16], [0.34, 0.18], [0.22, 0.4], [0.08, 0.5]]; k.use('glow', [0.66, 0.46, 0.16]); for (let i = 0; i < q.length - 1; i++) k.plate([[-q[i][0], q[i][1]], [q[i][0], q[i][1]], [q[i + 1][0], q[i + 1][1]], [-q[i + 1][0], q[i + 1][1]]], 0.025); k.plate(Array.from({ length: 14 }, (_, i) => [Math.cos((i / 14) * P * 2) * 0.11, -0.45 + Math.sin((i / 14) * P * 2) * 0.11]), 0.03); k.plate(Array.from({ length: 12 }, (_, i) => [Math.cos((i / 12) * P * 2) * 0.09, 0.55 + Math.sin((i / 12) * P * 2) * 0.09]), 0.02); });
  k.at(v3(5, -0.06, 0), undefined, () => conePicture(k, 1.05, 0.07)); return k;
}
/** light bulbs up one side, along the top and down the other side */
const BULBS: [number, number, number][] = [...Array.from({ length: 9 }, (_, i) => [-2.08, 0.95 + i * 0.46, 1.12] as [number, number, number]), ...Array.from({ length: 11 }, (_, i) => [-2.05 + i * 0.41, 6.02, 1.28] as [number, number, number]), ...Array.from({ length: 9 }, (_, i) => [2.08, 4.63 - i * 0.46, 1.12] as [number, number, number])];
/** The machine. Origin in the middle of its box, 3.5 above the floor. */
function creamer() {
  const k = new Kit(); k.push(v3(0, -3.5, 0));
  k.use('metal', GUN).box(v3(0, 0.22, 0), v3(2.35, 0.22, 1.35), 0.06); k.use('enamel', MINT).box(v3(0, 3.35, -0.1), v3(2.3, 2.9, 1.2), 0.35); k.use('enamel', CREAM).box(v3(0, 5.42, 0.02), v3(2.24, 0.46, 1.26), 0.16); k.use('enamel', BACK).box(v3(0, 2.3, -0.02), v3(1.15, 1.75, 1.22), 0.12);
  k.use('metal', BRASS); for (const y of [0.56, 4.9, 5.94]) k.box(v3(0, y, -0.06), v3(2.35, 0.05, 1.28), 0.03); for (const s of [-1, 1]) { k.box(v3(s * 1.2, 2.55, 1.17), v3(0.045, 1.95, 0.05), 0.02); for (let j = 0; j < 5; j++) k.box(v3(s * 2.3, 1.4 + j * 0.62, -0.1), v3(0.05, 0.06, 0.85), 0.02); }
  // windows for the notes
  for (let i = 0; i < 6; i++) k.at(v3(Math.sign(i - 2.5) * (0.78 + (i < 3 ? 2 - i : i - 3) * 0.57), 5.42, 1.28), rx(P / 2), () => { k.use('metal', BRASS).torus(0.27, 0.045, 24, 8); k.use('enamel', [0.03, 0.035, 0.04]).lathe([[0.26, 0.0], [0.24, 0.05], [0.001, 0.05]], 24); });
  // two churns on top with lids and pipes
  for (const s of [-1, 1]) k.at(v3(s * 1.1, 6.2, -0.1), undefined, () => {
    k.use('metal', STEEL).lathe([[0.95, -0.1], [0.95, 0.12], [0.86, 0.16]], 28); k.use('enamel', s < 0 ? PINK : CREAM).lathe([[0.82, 0.14], [0.88, 0.3], [0.88, 1.15], [0.8, 1.3]], 28); k.use('metal', BRASS); for (const y of [0.42, 1.06]) k.at(v3(0, y, 0), undefined, () => k.torus(0.9, 0.035, 32, 6)); k.use('metal', STEEL).lathe([[0.84, 1.28], [0.84, 1.36], [0.5, 1.56], [0.12, 1.64], [0.1, 1.74]], 26); k.use('metal', BRASS).ball(v3(0, 1.82, 0), v3(0.13, 0.13, 0.13), 12, 8);
    k.use('metal', BRASS).cyl(v3(-s * 0.5, 0.1, 0.55), v3(-s * 0.85, 0.1, 0.95), 0.09, 0.09, 10).cyl(v3(-s * 0.85, 0.1, 0.95), v3(-s * 0.95, -1.2, 1.45), 0.09, 0.09, 10);
  });
  // the head with its star nozzle, over the place of the cone
  k.use('metal', STEEL).box(v3(0, 4.55, 1.35), v3(1.45, 0.3, 0.3), 0.12).box(v3(0, 4.95, 1.75), v3(0.42, 0.42, 0.55), 0.14); k.use('metal', BRASS).cyl(v3(0, 4.56, 1.95), v3(0, 4.9, 1.95), 0.13, 0.3, 12); k.at(v3(0, 4.6, 1.95), undefined, () => k.torus(0.16, 0.035, 20, 6)); k.use('metal', GUN).ball(v3(0, 5.42, 1.85), v3(0.14, 0.14, 0.14), 12, 8);
  // rail and tray the cone rolls out on
  k.use('metal', STEEL).box(v3(0, 0.3, 2.45), v3(0.95, 0.07, 1.3), 0.05); k.use('metal', BRASS); for (const s of [-1, 1]) { k.box(v3(s * 0.78, 0.42, 2.45), v3(0.05, 0.06, 1.25), 0.02); k.cyl(v3(s * 0.8, 0, 3.55), v3(s * 0.8, 0.3, 3.55), 0.07, 0.07, 8); }
  // pictures and dials left and right of the cone
  for (const s of [-1, 1]) { k.at(v3(s * 1.74, 2.9, 1.12), undefined, () => conePicture(k, 0.95, 0.02)); k.at(v3(s * 1.74, 1.35, 1.14), rx(P / 2), () => { k.use('metal', BRASS).torus(0.3, 0.05, 24, 8); k.use('enamel', CREAM).lathe([[0.28, 0.01], [0.001, 0.03]], 24); }); k.use('metal', RED).box(v3(s * 1.74 + 0.07, 1.42, 1.18), v3(0.015, 0.12, 0.01), 0.004, rz(-0.6 * s)); }
  k.use('metal', BRASS); for (let i = 0; i < 7; i++) k.box(v3(0, 1 + i * 0.17, 1.2), v3(0.8, 0.03, 0.02), 0.01); return k;
}
const bulbs = (odd: number) => () => { const k = new Kit(); k.use('glow', [0.95, 0.7, 0.36]); BULBS.forEach(([x, y, z], i) => { if (i % 2 === odd) k.ball(v3(x, y, z), v3(0.085, 0.085, 0.085), 10, 6); }); return k; };
function creamlever() { const k = new Kit(); k.use('metal', BRASS).ball(v3(), v3(0.14, 0.14, 0.14), 12, 8); k.use('metal', STEEL).cyl(v3(0, 0, 0), v3(0, 1, 0.5), 0.05, 0.05, 10); k.use('enamel', RED).ball(v3(0, 1.06, 0.53), v3(0.17, 0.17, 0.17), 14, 10); return k; }
/** Waffle cone in a brass ring on wheels. Origin 1.6 above the floor, rim at 1.1. */
function creamcone() {
  const k = new Kit(); k.uvs = 0.02; k.use('enamel', WAFFLE).lathe([[0.06, -1.1], [0.2, -0.85], [0.68, 0.95], [0.72, 1.0], [0.74, 1.12], [0.66, 1.12], [0.6, 0.98]], 28); k.use('enamel', [0.55, 0.32, 0.13]);
  for (const s of [-1, 1]) for (let n = 0; n < 9; n++) { let last: V3 | null = null; for (let j = 0; j <= 9; j++) { const u = j / 9, y = -0.85 + u * 1.78, r = 0.205 + u * 0.475, a = (n / 9) * P * 2 + s * u * 1.5, p = v3(Math.sin(a) * r, y, Math.cos(a) * r); if (last) k.cyl(last, p, 0.02, 0.02, 4, false); last = p; } }
  k.uvs = 0.32; k.use('metal', BRASS).at(v3(0, -0.35, 0), undefined, () => k.torus(0.4, 0.05, 28, 8)); k.lathe([[0.62, -1.2], [0.62, -1.1], [0.14, -1.04], [0.12, -0.9]], 26); for (let i = 0; i < 3; i++) { const a = (i / 3) * P * 2; k.cyl(v3(Math.sin(a) * 0.5, -1.12, Math.cos(a) * 0.5), v3(Math.sin(a) * 0.42, -0.35, Math.cos(a) * 0.42), 0.035, 0.035, 8); } return k;
}
/** ice cream on its way from the nozzle, 2 long, from the origin down */
function creamjet() { const k = new Kit(); rope(k, Array.from({ length: 9 }, (_, i) => v3(Math.sin(i * 0.9) * 0.02 + 0.001 * i, -i * 0.25, Math.cos(i * 0.9) * 0.02)), () => 0.17, (i) => i * 0.14); return k; }
function creamcherry() { const k = new Kit(); k.use('enamel', RED).ball(v3(), v3(0.24, 0.22, 0.24), 18, 12); k.use('paint', [0.2, 0.32, 0.08]).cyl(v3(0, 0.18, 0), v3(0.06, 0.42, 0.02), 0.018, 0.014, 6).cyl(v3(0.06, 0.42, 0.02), v3(0.2, 0.62, 0.05), 0.014, 0.02, 6); return k; }
/** snow and icicles that fall off when the machine starts */
function creamice() {
  const k = new Kit(); k.uvs = 0.7; k.use('cloth', [1, 1, 1]); for (const s of [-1, 1]) k.at(v3(s * 1.1, 7.55, -0.1), undefined, () => k.lathe([[0.9, -0.16], [0.84, 0.06], [0.5, 0.3], [0.16, 0.42], [0.01, 0.44]], 16)); k.ball(v3(0, 6.1, 0.4), v3(2.3, 0.24, 0.95), 20, 6); k.ball(v3(-0.5, 0.5, 2.3), v3(1.1, 0.24, 1), 16, 6); k.ball(v3(0, 5.36, 1.85), v3(0.4, 0.16, 0.5), 14, 6);
  for (let i = 0; i < 17; i++) { const x = -2.15 + i * 0.27, l = 0.35 + ((i * 7) % 5) * 0.17; k.use('ice', [0.85, 0.97, 1]).cyl(v3(x, 6, 1.24), v3(x + 0.02, 6 - l, 1.27), 0.075, 0.006, 6, false); } for (let i = 0; i < 9; i++) { const x = -1.3 + i * 0.32; if (Math.abs(x) > 0.3) k.cyl(v3(x, 4.3, 1.5), v3(x, 4.3 - 0.3 - ((i * 5) % 4) * 0.15, 1.5), 0.06, 0.005, 6, false); } return k;
}
export const creamModels: Record<string, () => Kit> = { tuneboard, creamer, bulbsA: bulbs(0), bulbsB: bulbs(1), creamlever, creamcone, creamjet, creamcherry, creamice };
for (let i = 0; i < SWIRL; i++) creamModels['swirl' + i] = () => swirl(i);
