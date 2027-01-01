import { Quat, V3, cross, sub, v3 } from '../core/math';
import { Kit, type Rgb } from '../render/kit';
import { CUFF } from './laundry-socks';

// The eight big odd socks, the folded pairs, their lines and the cash register. The front of the register is +Z.
const TAU = Math.PI * 2, CREAM: Rgb = [0.92, 0.84, 0.68], CORAL: Rgb = [0.74, 0.15, 0.1], SEA: Rgb = [0.05, 0.3, 0.34], SUN: Rgb = [0.95, 0.58, 0.12], INK: Rgb = [0.03, 0.03, 0.035], BRASS: Rgb = [0.86, 0.66, 0.34], WOOD: Rgb = [0.5, 0.3, 0.14];
const ry = (a: number) => Quat.axis(0, 1, 0, a), rx = (a: number) => Quat.axis(1, 0, 0, a), kit = () => { const k = new Kit(); k.uvs = 0.5; return k; };
/** two colors, two patterns: a hasty look mixes them up. u: 0 to 1 around, s: meters along */
const LOOK: ((u: number, s: number) => Rgb)[] = [CORAL, SEA].flatMap((c) => [
  (_u: number, s: number) => (((s / 0.1) | 0) % 2 ? CREAM : c),
  (u: number, s: number) => (Math.abs((((u * 4) % 1) + 1) % 1 - 0.5) * 0.9 + Math.abs(((s / 0.4) % 1) - 0.5) < 0.37 ? CREAM : c),
]);

/** Closed surface from a grid of points, around in u and along in v. `out` tells which side is outside. */
function skin(k: Kit, nu: number, nv: number, at: (u: number, v: number) => V3, mid: (v: number) => V3, col: (u: number, v: number) => Rgb) {
  const P = (i: number, j: number) => at(((i % nu) + nu) % nu / nu, j / nv), N = (i: number, j: number) => { const n = cross(sub(P(i + 1, j), P(i - 1, j)), sub(P(i, Math.min(nv, j + 1)), P(i, Math.max(0, j - 1)))).norm(), o = sub(P(i, j), mid(j / nv)); return n.dot(o) < 0 ? n.mul(-1) : n; };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const p = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], n = [N(i, j), N(i + 1, j), N(i + 1, j + 1), N(i, j + 1)] as [V3, V3, V3, V3]; k.use('cloth', col((i + 0.5) / nu, (j + 0.5) / nv));
    const f = cross(sub(p[2], p[0]), sub(p[3], p[1])); if (f.dot(n[0]) + f.dot(n[2]) > 0) k.quad(p[0], p[1], p[2], p[3], n); else k.quad(p[3], p[2], p[1], p[0], [n[3], n[2], n[1], n[0]]);
  }
}

const LEG = 0.95, BEND = 0.3, ARC = (BEND * Math.PI) / 2, FOOT = 0.66, LEN = LEG + ARC + FOOT;
/** middle line of the sock from the cuff to the toe, and the direction of sole and heel */
const line = (s: number): [V3, V3] => { if (s < LEG) return [v3(0, -s, 0), v3(0, 0, -1)]; if (s < LEG + ARC) { const t = (s - LEG) / BEND; return [v3(0, -LEG - BEND * Math.sin(t), BEND - BEND * Math.cos(t)), v3(0, -Math.sin(t), -Math.cos(t))]; } return [v3(0, -LEG - BEND, BEND + s - LEG - ARC), v3(0, -1, 0)]; };
const sock = (look: (u: number, s: number) => Rgb) => () => {
  const k = kit(), X = v3(1, 0, 0), heel = LEG + ARC / 2;
  const r = (s: number) => { const toe = (s - (LEN - 0.17)) / 0.17; return (s < 0.16 ? 0.215 : 0.2 - 0.035 * Math.min(1, s / LEG)) * (toe > 0 ? Math.sqrt(Math.max(0, 1 - toe * toe)) : 1) * (s <= 0 ? 0.02 : 1); };
  k.push(CUFF);
  skin(k, 32, 64, (u, v) => { const s = v * LEN, [c, n] = line(s), a = u * TAU, R = r(s), h = 1 + 0.5 * Math.exp(-(((s - heel) / 0.15) ** 2)) * Math.max(0, Math.cos(a)); return c.addS(X, Math.sin(a) * R * 0.62).addS(n, Math.cos(a) * R * h); }, (v) => line(v * LEN)[0],
    (u, v) => { const s = v * LEN, c = Math.cos(u * TAU); if (s < 0.17) return ((u * 32) | 0) % 2 ? SUN : CREAM; if (s > LEN - 0.24 || (Math.abs(s - heel) < 0.24 * Math.min(1, c * 1.6) && c > 0)) return SUN; return look(u, s); });
  k.pop(); return k;
};
const ball = (look: (u: number, s: number) => Rgb) => () => {
  const k = kit(), A = v3(0.3, 0.27, 0.36); k.push(v3(), rx(0.15));
  skin(k, 36, 22, (u, v) => { const a = u * TAU, b = (v - 0.5) * Math.PI, c = Math.max(0.01, Math.cos(b)); return v3(Math.sin(a) * c * A.x, Math.cos(a) * c * A.y, Math.sin(b) * A.z); }, () => v3(), (u, v) => look(u, 0.2 + v * 0.95));
  k.at(v3(0, 0, 0.2), rx(Math.PI / 2), () => k.use('cloth', SUN).torus(0.235, 0.07, 30, 10, (t) => (((t * 30) | 0) % 2 ? SUN : CREAM))); k.pop(); return k;
};

const rope = () => {
  const k = kit(), y = (z: number) => -0.34 * (1 - (z / 5.9) ** 2); k.use('cloth', [0.8, 0.7, 0.5]); for (let i = 0; i < 24; i++) { const a = -5.9 + (i * 11.8) / 24, b = a + 11.8 / 24; k.cyl(v3(0, y(a), a), v3(0, y(b), b), 0.022, 0.022, 7, false); }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.at(v3(0, -0.02 + i * 0.05, s * 6.1), undefined, () => k.box(v3(), v3(0.155, 0.018, 0.155), 0.01)); // tied around the posts of the shelves
  k.use('enamel', WOOD); for (const z of [-3.9, -1.3, 1.3, 3.9]) for (const d of [-0.07, 0.07]) k.box(v3(0, y(z) - 0.02, z + d), v3(0.035, 0.12, 0.022), 0.008);
  return k;
};

const till = () => {
  const k = kit(); k.push(v3(0, -0.84, 0)); k.use('enamel', WOOD).box(v3(0, 0.03, 0), v3(0.68, 0.03, 0.45), 0.015); k.use('metal', BRASS).box(v3(0, 0.18, 0), v3(0.65, 0.13, 0.42), 0.025); k.use('enamel', INK).box(v3(0, 0.17, 0.421), v3(0.56, 0.085, 0.004), 0.002);
  // sloping front with four rows of keys
  k.use('metal', BRASS).at(v3(), ry(-Math.PI / 2), () => k.plate([[-0.4, 0.3], [0.4, 0.3], [0.38, 0.42], [0.12, 0.86], [-0.4, 0.86]], 0.62));
  const u = v3(0, 0.861, -0.509), n = v3(0, 0.509, 0.861); for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) { const p = v3(-0.455 + i * 0.13, 0.475, 0.348).addS(u, j * 0.105); k.use('metal', BRASS).cyl(p, p.clone().addS(n, 0.07), 0.014, 0.014, 6, false); k.use('enamel', i === 7 ? CORAL : j === 3 ? SEA : CREAM).cyl(p.clone().addS(n, 0.06), p.clone().addS(n, 0.082), 0.043, 0.038, 12); }
  for (const s of [-1, 1]) { k.at(v3(s * 0.625, 0.58, -0.12), Quat.axis(0, 0, 1, Math.PI / 2), () => { for (const r of [0.2, 0.13, 0.06]) k.use('metal', [0.95, 0.74, 0.38]).torus(r, 0.016, 24, 7); }); }
  // the window for the four numbers: empty slots are dark
  k.use('metal', BRASS).box(v3(0, 0.9, -0.06), v3(0.62, 0.05, 0.22), 0.02); k.use('enamel', INK).box(v3(0, 1.25, -0.08), v3(0.56, 0.3, 0.02), 0.005); k.use('metal', BRASS); for (let i = 0; i < 5; i++) k.box(v3(-0.54 + i * 0.27, 1.25, 0), v3(i % 4 ? 0.014 : 0.03, 0.3, 0.07), 0.008);
  k.box(v3(0, 1.58, -0.02), v3(0.62, 0.045, 0.13), 0.02).box(v3(0, 1.65, -0.02), v3(0.4, 0.03, 0.09), 0.015).ball(v3(0, 1.72, -0.02), v3(0.07, 0.07, 0.07), 16, 10); for (const s of [-1, 1]) k.ball(v3(s * 0.54, 1.67, -0.02), v3(0.045, 0.06, 0.045), 12, 8);
  k.cyl(v3(0.64, 0.5, 0.05), v3(0.74, 0.5, 0.05), 0.03, 0.03, 10).cyl(v3(0.72, 0.5, 0.05), v3(0.72, 0.78, 0.14), 0.02, 0.02, 8); k.use('enamel', WOOD).ball(v3(0.72, 0.82, 0.15), v3(0.05, 0.06, 0.05), 14, 9); k.pop(); return k;
};
const drawer = () => {
  const k = kit(); k.use('metal', [0.95, 0.74, 0.38]).box(v3(0, 0, 0.42), v3(0.57, 0.095, 0.02), 0.012); k.ball(v3(0, 0, 0.46), v3(0.05, 0.05, 0.03), 14, 8); for (const s of [-1, 1]) k.at(v3(s * 0.33, 0, 0.44), rx(Math.PI / 2), () => k.torus(0.06, 0.01, 18, 6));
  k.use('enamel', WOOD).box(v3(0, -0.07, 0.02), v3(0.54, 0.012, 0.39), 0.004); for (const s of [-1, 1]) k.box(v3(s * 0.53, -0.01, 0.02), v3(0.012, 0.07, 0.39), 0.004); k.box(v3(0, -0.01, -0.36), v3(0.54, 0.07, 0.012), 0.004); for (const x of [-0.18, 0.18]) k.box(v3(x, -0.02, 0.02), v3(0.008, 0.055, 0.38), 0.003);
  const g: Rgb[] = [[1, 0.72, 0.2], [0.8, 0.82, 0.86], [0.95, 0.45, 0.2]]; for (let c = 0; c < 3; c++) for (let i = 0; i < 26; i++) { const a = i * 2.399, r = Math.sqrt(i / 26), p = v3(-0.36 + c * 0.36 + Math.sin(a) * r * 0.13, -0.045 + 0.05 * (1 - r) + (i % 3) * 0.012, 0.06 + Math.cos(a) * r * 0.27); k.use('metal', g[c]).at(p, rx(0.3 * Math.sin(i * 4.1)).mul(Quat.axis(0, 0, 1, 0.3 * Math.cos(i * 2.7))), () => k.lathe([[0.0001, -0.007], [0.045, -0.007], [0.045, 0.007], [0.0001, 0.007]], 12)); }
  return k;
};
const DIGITS = ['010110010010111', '110001010100111', '110001010001110', '101101111001001'];
const flag = (d: number) => () => {
  const k = kit(); k.use('glow', [1, 0.86, 0.6]).box(v3(0, 0, 0), v3(0.11, 0.17, 0.012), 0.006); k.use('metal', BRASS).box(v3(0, -0.25, 0), v3(0.015, 0.09, 0.008), 0.003);
  k.use('enamel', INK); [...DIGITS[d]].forEach((b, j) => { if (b === '1') k.box(v3(((j % 3) - 1) * 0.045, (2 - Math.floor(j / 3)) * 0.05, 0.016), v3(0.0225, 0.025, 0.006), 0.001); }); return k;
};

export const sockModels: Record<string, () => Kit> = { sockrope: rope, grandtill: till, tilldrawer: drawer };
for (let i = 0; i < 4; i++) { sockModels['psock' + i] = sock(LOOK[i]); sockModels['spair' + i] = ball(LOOK[i]); sockModels['tillflag' + i] = flag(i); }
