import { Quat, V3, v3 } from '../core/math';
import type { Kit, Rgb } from '../render/kit';
import { Kit as K } from '../render/kit';

const TAU = Math.PI * 2, BRASS: Rgb = [0.86, 0.64, 0.3], RED: Rgb = [0.86, 0.13, 0.1], CREAM: Rgb = [0.95, 0.92, 0.84], DARK: Rgb = [0.12, 0.13, 0.15];
const TINT: Record<string, Rgb> = { gold: [1, 0.66, 0.14], aqua: [0.1, 0.85, 0.95], coral: [1, 0.34, 0.26] };
const rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);

/** Big copper float with a red belly band, like the one in a toilet tank, only larger. */
function ballcock(r: number) {
  const k = new K(); k.uvs = 0.5; k.use('metal', [0.9, 0.5, 0.3]).ball(v3(), v3(r, r, r), 32, 18);
  k.use('paint', RED); k.torus(r * 0.995, r * 0.06, 40, 8); k.use('metal', BRASS); for (const y of [-0.55, 0.55]) k.at(v3(0, y * r, 0), undefined, () => k.torus(r * Math.sqrt(1 - y * y), r * 0.035, 36, 8));
  k.cyl(v3(0, r * 0.96, 0), v3(0, r + 0.5, 0), 0.22, 0.12, 14); k.at(v3(0, r + 0.72, 0), rx(Math.PI / 2), () => k.torus(0.24, 0.07, 20, 8));
  return k;
}
/** Hand wheel of a valve, facing +z, with a hub in the color of its column. */
function wheel(tint: string) {
  const k = new K(), c = TINT[tint]; k.uvs = 0.6;
  k.use('paint', c).at(v3(), rx(Math.PI / 2), () => k.torus(1.25, 0.15, 48, 12)); k.use('metal', BRASS);
  for (let i = 0; i < 5; i++) k.at(v3(), rz((i / 5) * TAU), () => k.cyl(v3(0, 0.2, 0), v3(0, 1.2, 0), 0.1, 0.075, 10, false));
  k.cyl(v3(0, 0, -0.5), v3(0, 0, 0.28), 0.32, 0.28, 20); k.use('glow', c).cyl(v3(0, 0, 0.28), v3(0, 0, 0.33), 0.2, 0.17, 20);
  // each column also has a shape, for players who can't tell the colors apart
  k.use('glow', [c[0] * 0.7, c[1] * 0.7, c[2] * 0.7]);
  const n = { gold: 24, aqua: 3, coral: 4 }[tint]!; for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.31; k.at(v3(Math.sin(a) * 0.74, Math.cos(a) * 0.74, 0), rz(-a), () => k.plate(shape(n, 0.13), 0.05)); }
  return k;
}
const shape = (n: number, r: number): [number, number][] => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + (n === 4 ? Math.PI / 4 : Math.PI / 2); return [Math.cos(a) * r, Math.sin(a) * r]; });
/** Column of colored water: reaches from y = -7.2 to 7.2, the lower part disappears in the base. */
function fill(tint: string) { const k = new K(), c = TINT[tint]; k.use('glass', [c[0] * 0.8, c[1] * 0.8, c[2] * 0.8]).cyl(v3(0, -7.2, 0), v3(0, 7.2, 0), 1.86, 1.86, 32, false); k.use('glow', [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5]).at(v3(0, 7.2, 0), undefined, () => k.lathe([[1.86, 0], [0.01, 0.001]], 32)); return k; }
function tubeFloat(tint: string) { const k = new K(), c = TINT[tint]; k.uvs = 0.5; k.use('metal', BRASS).ball(v3(), v3(1.15, 0.85, 1.15), 28, 14); k.use('paint', c).torus(1.16, 0.12, 40, 10); k.use('metal', BRASS).cyl(v3(0, 0.8, 0), v3(0, 1.5, 0), 0.09, 0.09, 10); k.use('glow', c).ball(v3(0, 1.6, 0), v3(0.22, 0.22, 0.22), 14, 8); return k; }
/** The ring a float has to reach. */
function mark(tint: string) {
  const k = new K(), c = TINT[tint], n = { gold: 24, aqua: 3, coral: 4 }[tint]!; k.use('glow', c).torus(2.22, 0.09, 56, 8); k.use('metal', BRASS); for (const y of [-0.17, 0.17]) k.at(v3(0, y, 0), undefined, () => k.torus(2.2, 0.06, 56, 8));
  for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + Math.PI / 4; k.use('metal', BRASS).at(v3(Math.sin(a) * 2.3, 0, Math.cos(a) * 2.3), ry(a), () => k.box(v3(0, 0, 0), v3(0.42, 0.42, 0.06), 0.03)); k.use('glow', c).at(v3(Math.sin(a) * 2.38, 0, Math.cos(a) * 2.38), ry(a), () => k.plate(shape(n, 0.27), 0.03)); }
  return k;
}
function bolt(tint: string) { const k = new K(), c = TINT[tint]; k.uvs = 0.5; k.use('metal', BRASS).box(v3(), v3(4.6, 0.34, 0.24), 0.08); k.use('paint', c); for (const x of [-3, 0, 3]) k.box(v3(x, 0, 0), v3(0.5, 0.4, 0.3), 0.06); k.use('glow', c); for (const s of [-1, 1]) k.at(v3(0, 0, s * 0.31), s < 0 ? ry(Math.PI) : undefined, () => k.plate(shape({ gold: 24, aqua: 3, coral: 4 }[tint]!, 0.24), 0.02)); return k; }

function duck() {
  const k = new K(), Y: Rgb = [1, 0.76, 0.05]; k.uvs = 0.02; k.use('enamel', Y).ball(v3(0, 0, 0.1), v3(1.35, 1.0, 1.65), 40, 22);
  k.ball(v3(0, 1.55, -0.85), v3(0.92, 0.9, 0.92), 36, 20); k.ball(v3(0, 0.75, -0.65), v3(0.8, 0.7, 0.75), 28, 14); // head and neck
  k.at(v3(0, 0.55, 1.65), rx(0.7), () => k.ball(v3(), v3(0.5, 0.2, 0.65), 22, 12)); for (const s of [-1, 1]) k.at(v3(s * 1.15, 0.25, 0.3), rz(s * 0.25), () => k.ball(v3(), v3(0.34, 0.5, 0.95), 24, 12));
  k.use('enamel', [0.98, 0.42, 0.05]); k.at(v3(0, 1.42, -1.72), rx(0.12), () => { k.ball(v3(0, 0.06, 0), v3(0.42, 0.13, 0.42), 24, 10); k.ball(v3(0, -0.08, 0.05), v3(0.34, 0.1, 0.33), 24, 10); });
  for (const s of [-1, 1]) { k.use('enamel', CREAM).ball(v3(s * 0.42, 1.82, -1.52), v3(0.2, 0.24, 0.16), 18, 10); k.use('enamel', [0.02, 0.02, 0.03]).ball(v3(s * 0.45, 1.83, -1.63), v3(0.11, 0.15, 0.09), 16, 10); }
  return k;
}
function beachball() {
  const k = new K(), C: Rgb[] = [[0.92, 0.12, 0.1], CREAM, [0.05, 0.5, 0.72], CREAM, [1, 0.68, 0.05], CREAM], r = 1.3; k.uvs = 0.02;
  for (let i = 0; i < 6; i++) { k.use('enamel', C[i]); const p: [number, number][] = []; for (let j = 0; j <= 18; j++) { const a = -Math.PI / 2 + (j / 18) * Math.PI; p.push([Math.max(0.001, Math.cos(a) * r), Math.sin(a) * r]); } k.lathe(p, 7, (i / 6) * TAU, ((i + 1) / 6) * TAU); }
  k.use('enamel', CREAM).cyl(v3(0, r - 0.02, 0), v3(0, r + 0.03, 0), 0.24, 0.2, 20); return k;
}
/** Water polo goal on two floats, open towards +z. */
function goal() {
  const k = new K(), w = 3.5, h = 3.4; k.uvs = 0.5; k.use('paint', CREAM); for (const s of [-1, 1]) k.cyl(v3(s * w, 0, 0), v3(s * w, h, 0), 0.13, 0.13, 14); k.cyl(v3(-w - 0.12, h, 0), v3(w + 0.12, h, 0), 0.13, 0.13, 14);
  for (const s of [-1, 1]) { k.use('paint', RED).box(v3(s * w, h * 0.5, 0), v3(0.15, 0.5, 0.15), 0.04); k.use('paint', [0.05, 0.5, 0.72]).at(v3(s * w, 0, -0.9), rx(Math.PI / 2), () => k.lathe([[0.01, -1.5], [0.35, -1.35], [0.42, -1], [0.42, 1], [0.35, 1.35], [0.01, 1.5]], 18)); k.use('metal', [0.7, 0.72, 0.75]).cyl(v3(s * w, h, 0), v3(s * w, 0.3, -2), 0.05, 0.05, 8); }
  // the net
  k.use('paint', [0.9, 0.9, 0.88]); const L = (a: V3, b: V3) => k.cyl(a, b, 0.022, 0.022, 4, false);
  for (let i = 0; i <= 14; i++) { const x = -w + (i / 14) * 2 * w; L(v3(x, h, 0), v3(x, 0.3, -2)); } for (let j = 1; j <= 7; j++) { const t = j / 7, y = h + (0.3 - h) * t, z = -2 * t; L(v3(-w, y, z), v3(w, y, z)); for (const s of [-1, 1]) L(v3(s * w, y, 0), v3(s * w, y, z)); }
  return k;
}
/** Digits made of light tubes. */
const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd'];
function digit(n: number) {
  const k = new K(), w = 0.34, h = 0.36; k.use('glow', [1, 0.62, 0.2]); const bar = (x: number, y: number, v: boolean) => k.box(v3(x, y, 0), v ? v3(0.055, h * 0.44, 0.05) : v3(w * 0.42, 0.055, 0.05), 0.02);
  const P: Record<string, [number, number, boolean]> = { a: [0, h, false], b: [w / 2, h / 2, true], c: [w / 2, -h / 2, true], d: [0, -h, false], e: [-w / 2, -h / 2, true], f: [-w / 2, h / 2, true], g: [0, 0, false] };
  for (const s of SEG[n]) bar(...P[s]); return k;
}
function massage() {
  const k = new K(); k.uvs = 0.4; k.use('paint', CREAM).box(v3(0, 0.75, 0), v3(2.4, 0.22, 3.4), 0.14); k.use('paint', [0.05, 0.36, 0.4]).box(v3(0, 0.52, 0), v3(2.2, 0.14, 3.2), 0.05); k.use('metal', BRASS); for (const x of [-1.7, 1.7]) for (const z of [-2.6, 2.6]) k.cyl(v3(x, 0, z), v3(x, 0.5, z), 0.12, 0.09, 12);
  for (const s of [-1, 1]) { k.use('paint', CREAM).at(v3(s * 0.7, 1.05, 2.6), rz(Math.PI / 2), () => k.lathe([[0.01, -0.62], [0.24, -0.55], [0.3, 0], [0.24, 0.55], [0.01, 0.62]], 18)); }
  return k;
}
function roller() { const k = new K(); k.uvs = 0.5; k.use('metal', BRASS).cyl(v3(0, 0.35, 0), v3(0, 7, 0), 0.16, 0.2, 14); for (const z of [-1, 1]) { k.use('paint', [0.9, 0.5, 0.45]).at(v3(0, 0, z * 0.7), rz(Math.PI / 2), () => k.lathe([[0.01, -1], [0.42, -0.9], [0.55, -0.4], [0.44, 0], [0.55, 0.4], [0.42, 0.9], [0.01, 1]], 22)); k.use('metal', BRASS).box(v3(0, 0.35, z * 0.35), v3(0.12, 0.1, 0.45), 0.03); } return k; }
function grille() { const k = new K(); k.use('metal', [0.5, 0.42, 0.3]); for (let i = -4; i <= 4; i++) { k.box(v3(i * 0.62, 0, 0), v3(0.09, 2.8, 0.1), 0.03); if (Math.abs(i) < 4) k.box(v3(0, i * 0.8, 0), v3(2.8, 0.07, 0.07), 0.02); } k.use('paint', DARK).box(v3(0, 0, 0.12), v3(0.9, 0.35, 0.05), 0.03); return k; }

/** Fish feeder: a glass jar with brass fittings on the roof of the tunnel. The origin is the ceiling inside. */
function feeder() {
  const k = new K(); k.uvs = 0.4; k.use('metal', BRASS).lathe([[0.02, -0.62], [0.12, -0.6], [0.14, -0.35], [0.3, -0.16], [0.62, -0.05], [0.66, 0.3], [0.6, 0.62], [0.78, 0.72], [0.8, 0.86], [0.7, 0.9]], 28);
  for (const s of [-1, 1]) { k.cyl(v3(0, 0.55, s * 0.5), v3(0, 0.75, s * 1.25), 0.2, 0.17, 16); k.cyl(v3(0, 0.75, s * 1.25), v3(0, 0.45, s * 1.6), 0.17, 0.26, 16); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; k.cyl(v3(Math.cos(a) * 0.74, 0.85, Math.sin(a) * 0.74), v3(Math.cos(a) * 0.74, 2.15, Math.sin(a) * 0.74), 0.035, 0.035, 8); }
  k.lathe([[0.82, 2.1], [0.84, 2.24], [0.62, 2.5], [0.3, 2.68], [0.12, 2.72], [0.14, 2.86], [0.02, 2.98]], 28);
  const g = (i: number) => (Math.sin(i * 12.9898) * 43758.5453) % 1; for (let i = 0; i < 90; i++) { const a = g(i) * TAU, d = Math.sqrt(Math.abs(g(i + 200))) * 0.56, c = i % 3; k.use('paint', c === 0 ? [0.85, 0.42, 0.12] : c === 1 ? [0.75, 0.25, 0.1] : [0.9, 0.62, 0.25]).ball(v3(Math.cos(a) * d, 0.95 + Math.abs(g(i + 400)) * 0.85, Math.sin(a) * d), v3(0.11, 0.1, 0.11), 7, 5); }
  k.use('glass', [0.5, 0.6, 0.6]).cyl(v3(0, 0.86, 0), v3(0, 2.14, 0), 0.68, 0.68, 28, false); return k;
}
/** The ring that is pulled. The origin is the top of its chain. */
function feedring() {
  const k = new K(); k.uvs = 0.4; k.use('metal', BRASS); for (let i = 0; i < 4; i++) k.at(v3(0, -0.04 - i * 0.11, 0), i % 2 ? ry(Math.PI / 2).mul(rx(Math.PI / 2)) : rx(Math.PI / 2), () => k.torus(0.055, 0.018, 12, 6));
  k.at(v3(0, -0.84, 0), rx(Math.PI / 2), () => k.torus(0.36, 0.055, 32, 10)); k.use('glow', [1, 0.6, 0.18]).at(v3(0, -0.84, 0), rx(Math.PI / 2), () => k.torus(0.29, 0.022, 32, 8)); return k;
}
/** A ring of sardines around the z axis, one piece with one draw call. They all swim the same way around. A quarter at the top (+y) stays free. */
function sardines(seed: number) {
  const k = new K(); k.uvs = 0.5; const g = (i: number) => { const x = Math.sin((i + seed * 131) * 78.233) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i < 84; i++) {
    // denser towards the middle of a few bands, like a real school
    const band = i % 3, a = 0.95 + g(i) * (TAU - 1.9), z = (band - 1) * 1.7 + Math.sin(a * 2 + band * 2 + seed) * 0.9 + (g(i + 100) + g(i + 200) - 1) * 0.9, r = 6.35 + g(i + 300) * 1.5, l = 0.36 + g(i + 400) * 0.14;
    k.at(v3(Math.sin(a) * r, Math.cos(a) * r, z), rz(-a).mul(ry((g(i + 500) - 0.5) * 0.3)), () => { // +x is the way they swim, +y points away from the tunnel
      k.use('metal', [0.78, 0.88, 0.95]).ball(v3(), v3(l, l * 0.13, l * 0.25), 8, 6); k.use('paint', [0.16, 0.3, 0.42]).ball(v3(-0.02, 0, l * 0.07), v3(l * 0.93, l * 0.11, l * 0.215), 6, 4);
      k.use('metal', [0.7, 0.8, 0.88]); for (const s of [-1, 1]) k.at(v3(-l * 1.12, 0, s * l * 0.16), ry(s * 0.6), () => k.box(v3(), v3(l * 0.24, l * 0.02, l * 0.07), 0.004));
    });
  }
  return k;
}
/** A handful of pellets that sink together. */
function food() {
  const k = new K(), g = (i: number) => { const x = Math.sin(i * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; };
  for (let i = 0; i < 46; i++) { const r = 0.035 + Math.abs(g(i + 9)) * 0.035, c = i % 3; k.use('paint', c === 0 ? [0.95, 0.5, 0.15] : c === 1 ? [0.85, 0.3, 0.12] : [1, 0.72, 0.3]).ball(v3(g(i) * 1.5, g(i + 100) * 0.9, g(i + 300) * 0.9), v3(r, r, r), 6, 4); } return k;
}

/** Own objects of chapter 5, drawn by name: things use them with `model: 'name'`. */
export const models: Record<string, () => Kit> = {
  ballcock: () => ballcock(1.3), duck, beachball, goal, massage, roller, grille, feeder, feedring, food, ...Object.fromEntries([0, 1, 2, 3].map((i) => ['sardines' + i, () => sardines(i)])),
  ...Object.fromEntries(['gold', 'aqua', 'coral'].flatMap((t) => [['wheel-' + t, () => wheel(t)], ['fill-' + t, () => fill(t)], ['float-' + t, () => tubeFloat(t)], ['mark-' + t, () => mark(t)], ['bolt-' + t, () => bolt(t)]])),
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map((n) => ['digit' + n, () => digit(n)])),
};
