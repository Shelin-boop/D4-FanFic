import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { Kit, type Rgb } from '../render/kit';

const TAU = Math.PI * 2;
/** A long leaf that bends down towards its tip, visible from both sides. */
function blade(k: Kit, p: V3, a: number, up: number, l: number, w: number, bend: number, c: Rgb, tip = c, n = 4) {
  const d = v3(Math.sin(a), 0, Math.cos(a)), s = v3(Math.cos(a), 0, -Math.sin(a)), at = (t: number, q: number) => add(add(add(p, scale(d, l * t * (1 - up * 0.5))), v3(0, l * (up * t - bend * t * t), 0)), scale(s, q * w * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) * (1 - t * 0.25)));
  for (let i = 0; i < n; i++) { const t = i / n, u = (i + 1) / n; k.use('paint', c.map((x, j) => x + (tip[j] - x) * (t + 0.5 / n)) as Rgb); for (const q of [1, -1]) { const A = at(t, 0), B = at(t, q), C = at(u, q), D = at(u, 0); A.y -= w * 0.18; D.y -= w * 0.18; k.quad(A, B, C, D); k.quad(D, C, B, A); } }
}
const stem = (k: Kit, h: number, r: number, c: Rgb = [0.13, 0.3, 0.07]) => { k.use('enamel', c); k.cyl(v3(), v3(0.02, h * 0.5, 0.015), r, r * 0.85, 7, false); k.cyl(v3(0.02, h * 0.5, 0.015), v3(0, h, 0), r * 0.85, r * 0.7, 7, false); };
const LEAF: Rgb = [0.1, 0.27, 0.05], TIP: Rgb = [0.24, 0.48, 0.1];

/** A blossom with one or two rings of petals, its face tilted forward. */
function bloom(k: Kit, y: number, tilt: number, petals: number, l: number, w: number, c: Rgb, tip: Rgb, heart: Rgb, hr: number, rings = 1) {
  k.at(v3(0, y, 0), Quat.axis(1, 0, 0, tilt), () => {
    for (let r = 0; r < rings; r++) for (let i = 0; i < petals; i++) blade(k, v3(0, r * 0.02, 0), ((i + r * 0.5) / petals) * TAU, 0.18 + r * 0.4, l * (1 - r * 0.22), w, 0.14, c, tip, 3);
    k.use('cloth', heart); k.ball(v3(0, 0.02, 0), v3(hr, hr * 0.45, hr), 12, 6); k.use('enamel', [0.13, 0.3, 0.07]); k.ball(v3(0, -0.02, 0), v3(hr * 0.6, hr * 0.4, hr * 0.6), 8, 4);
  });
}
const sunflower = () => { const k = new Kit(); stem(k, 2.3, 0.045); for (let i = 0; i < 7; i++) blade(k, v3(0, 0.3 + i * 0.25, 0), i * 2.4, 0.35, 0.62, 0.17, 0.45, LEAF, TIP); bloom(k, 2.34, 1.05, 18, 0.42, 0.075, [0.98, 0.52, 0.02], [1, 0.74, 0.08], [0.13, 0.06, 0.02], 0.25, 2); return k; };
const poppy = () => { const k = new Kit(), r = new Rng(4); for (let j = 0; j < 3; j++) k.at(v3(r.range(-0.22, 0.22), 0, r.range(-0.22, 0.22)), Quat.axis(0, 0, 1, r.range(-0.16, 0.16)), () => { const h = 0.9 + j * 0.25; stem(k, h, 0.016); bloom(k, h, 0.35 - j * 0.3, 5, 0.25, 0.17, [0.7, 0.03, 0.015], [0.95, 0.13, 0.04], [0.03, 0.025, 0.03], 0.055, 2); }); for (let i = 0; i < 9; i++) blade(k, v3(), i * 0.7, 0.6, 0.5, 0.06, 0.4, LEAF, TIP); return k; };
const daisies = (c: Rgb, tip: Rgb, heart: Rgb, rings: number) => () => { const k = new Kit(), r = new Rng(7); for (let j = 0; j < 4; j++) k.at(v3(r.range(-0.25, 0.25), 0, r.range(-0.25, 0.25)), Quat.axis(0, 0, 1, r.range(-0.2, 0.2)), () => { const h = 0.62 + j * 0.2; stem(k, h, 0.018); for (let i = 0; i < 3; i++) blade(k, v3(0, h * (0.25 + i * 0.2), 0), i * 2.4 + j, 0.5, 0.3, 0.06, 0.3, LEAF, TIP, 3); bloom(k, h, 0.5 - j * 0.3, 11, 0.24, 0.05, c, tip, heart, 0.075, rings); }); return k; };
const pumpkin = () => {
  const k = new Kit(), S = 30, R = 10, nr = (i: number, j: number): V3 => { const u = cross(sub(at(i + 1, j), at(i - 1, j)), sub(at(i, Math.min(R - 0.5, j + 0.5)), at(i, Math.max(0.5, j - 0.5)))); return u.len() > 1e-7 ? u.norm() : v3(0, j ? 1 : -1, 0); }, at = (i: number, j: number): V3 => { const a = (i / S) * TAU, b = -Math.PI / 2 + (j / R) * Math.PI, g = 0.9 + 0.1 * Math.abs(Math.sin(a * 5)); return v3(Math.sin(a) * Math.cos(b) * 0.46 * g, 0.32 + Math.sin(b) * 0.32 * (0.94 + 0.06 * g) - 0.09 * Math.sin(b) ** 8 * Math.sign(b), Math.cos(a) * Math.cos(b) * 0.46 * g); };
  k.uvs = 0.02; for (let i = 0; i < S; i++) for (let j = 0; j < R; j++) { const d = Math.abs(Math.sin(((i + 0.5) / S) * TAU * 5)); k.use('enamel', [0.78 + d * 0.22, 0.3 + d * 0.16, 0.02]); k.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), [nr(i, j), nr(i + 1, j), nr(i + 1, j + 1), nr(i, j + 1)]); }
  k.uvs = 0.32; k.use('hide', [0.3, 0.36, 0.12]); k.cyl(v3(0, 0.52, 0), v3(0.06, 0.76, 0.02), 0.05, 0.035, 7); for (let i = 0; i < 6; i++) blade(k, v3(Math.sin(i * 1.1) * 0.35, 0.02, Math.cos(i * 1.1) * 0.35), i * 1.1, 0.5, 0.55, 0.2, 0.42, LEAF, TIP); return k;
};
const carrot = () => { const k = new Kit(), r = new Rng(9); for (let j = 0; j < 3; j++) k.at(v3(Math.sin(j * 2.1) * 0.2, 0, Math.cos(j * 2.1) * 0.2), Quat.axis(0, 0, 1, r.range(-0.15, 0.15)), () => { k.uvs = 0.02; k.use('enamel', [0.95, 0.34, 0.03]); k.lathe([[0.085, -0.05], [0.1, 0.06], [0.085, 0.14], [0.04, 0.17], [0.0001, 0.165]], 12); k.uvs = 0.32; for (let i = 0; i < 8; i++) blade(k, v3(0, 0.16, 0), i * 0.79 + j, r.range(1, 1.7), r.range(0.45, 0.75), 0.055, r.range(0.1, 0.5), [0.13, 0.36, 0.06], [0.32, 0.6, 0.14]); }); return k; };
const cabbage = () => { const k = new Kit(); k.uvs = 0.02; k.use('enamel', [0.42, 0.6, 0.28]); k.ball(v3(0, 0.24, 0), v3(0.24, 0.22, 0.24), 16, 9); k.uvs = 0.32; for (let i = 0; i < 16; i++) { const o = i < 7 ? 0 : 1; blade(k, v3(0, 0.05, 0), i * 2.4, o ? 0.45 : 1.15, o ? 0.6 : 0.5, o ? 0.27 : 0.24, o ? 0.2 : 0.3, [0.16, 0.36, 0.17], [0.42, 0.62, 0.3], 4); } return k; };
const grain = () => { const k = new Kit(), r = new Rng(3); for (let j = 0; j < 14; j++) { const a = r.range(0, TAU), q = r.range(0, 0.22), h = r.range(0.85, 1.35); k.at(v3(Math.sin(a) * q, 0, Math.cos(a) * q), Quat.axis(Math.cos(a), 0, -Math.sin(a), q * 0.9), () => { k.use('enamel', [0.62, 0.48, 0.16]); k.cyl(v3(), v3(0, h, 0), 0.009, 0.007, 4, false); k.use('cloth', [0.85, 0.62, 0.22]); for (let i = 0; i < 6; i++) k.ball(v3((i % 2 ? 1 : -1) * 0.018, h + i * 0.04, 0), v3(0.022, 0.035, 0.022), 5, 4); blade(k, v3(0, h * 0.4, 0), a * 3, 0.7, 0.4, 0.02, 0.6, [0.5, 0.45, 0.14], [0.72, 0.58, 0.22], 3); }); } return k; };
const herb = () => { const k = new Kit(), r = new Rng(5); for (let j = 0; j < 9; j++) k.at(v3(r.range(-0.16, 0.16), 0, r.range(-0.16, 0.16)), Quat.axis(Math.sin(j), 0, Math.cos(j), r.range(0, 0.42)), () => { const h = r.range(0.4, 0.75); stem(k, h, 0.012); for (let i = 0; i < 8; i++) blade(k, v3(0, h * (0.25 + i * 0.1), 0), i * 2.4 + j, 0.5, 0.2, 0.06, 0.2, [0.12, 0.34, 0.1], [0.3, 0.55, 0.2], 2); }); return k; };

/** One drawer of the seed cabinets. Its front looks along z, everything else is inside the wall until it slides out. */
const drawer = () => {
  const k = new Kit(), W: Rgb = [0.84, 0.55, 0.32], B: Rgb = [0.95, 0.7, 0.3], r = new Rng(2);
  k.use('hide', W); k.box(v3(0, 0, -0.011), v3(0.205, 0.163, 0.011), 0.006); k.use('hide', [0.95, 0.68, 0.4]); for (const s of [1, -1]) k.box(v3(s * 0.188, -0.02, -0.21), v3(0.008, 0.12, 0.19), 0.002); k.box(v3(0, -0.14, -0.21), v3(0.19, 0.006, 0.19), 0.002); k.box(v3(0, -0.02, -0.4), v3(0.19, 0.12, 0.008), 0.002);
  k.use('metal', B); k.box(v3(0, 0.035, 0.002), v3(0.106, 0.053, 0.004), 0.002); k.ball(v3(0, -0.095, 0.022), v3(0.024, 0.024, 0.024), 12, 8); k.use('cloth', [1, 0.93, 0.74]); k.box(v3(0, 0.035, 0.0045), v3(0.094, 0.041, 0.003), 0.001); k.use('cloth', [0.16, 0.11, 0.08]); for (const [x, w] of [[-0.03, 0.03], [0.022, 0.016], [0.05, 0.008]]) k.box(v3(x, 0.036, 0.0076), v3(w, 0.007, 0.001), 0.0005);
  for (let i = 0; i < 46; i++) { k.use('cloth', r.pick([[0.75, 0.5, 0.22], [0.95, 0.76, 0.44], [0.42, 0.25, 0.12]] as Rgb[])); k.ball(v3(r.range(-0.165, 0.165), -0.095 + r.range(0, 0.07), r.range(-0.38, -0.04)), v3(0.026, 0.016, 0.02), 6, 4); } return k;
};
/** a handful of seeds on their way down */
const seedfall = () => { const k = new Kit(), r = new Rng(8); for (let i = 0; i < 26; i++) { const a = r.range(0, TAU), q = Math.sqrt(r.next()) * 0.3; k.use('enamel', r.pick([[0.55, 0.36, 0.16], [0.74, 0.58, 0.32], [0.3, 0.18, 0.09]] as Rgb[])); k.ball(v3(Math.sin(a) * q, r.range(0, 0.05), Math.cos(a) * q), v3(0.024, 0.015, 0.018), 5, 4); } return k; };

export const plants: Record<string, () => Kit> = {
  drawer, seedfall, 'grow-sunflower': sunflower, 'grow-poppy': poppy, 'grow-gold': daisies([0.9, 0.3, 0.01], [1, 0.6, 0.06], [0.45, 0.16, 0.02], 2), 'grow-pink': daisies([0.75, 0.12, 0.35], [0.98, 0.5, 0.68], [0.95, 0.66, 0.1], 1), 'grow-blue': daisies([0.1, 0.14, 0.62], [0.34, 0.45, 0.95], [0.9, 0.85, 0.6], 1), 'grow-pumpkin': pumpkin, 'grow-carrot': carrot, 'grow-cabbage': cabbage, 'grow-grain': grain, 'grow-herb': herb,
};
