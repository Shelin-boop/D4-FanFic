import { Quat, v3 } from '../core/math';
import { tube } from './foe-models';
import { Kit, Rgb } from './kit';

/** What the house puts on the dashboard of a loyal guest. About 10 cm high, standing on y = 0, the front looks along -Z. */
const rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const GOLD: Rgb = [0.95, 0.72, 0.32], BRASS: Rgb = [0.72, 0.5, 0.22], DARK: Rgb = [0.05, 0.045, 0.05], YOLK: Rgb = [0.98, 0.66, 0.05], BEAK: Rgb = [0.95, 0.3, 0.04], SNOW: Rgb = [0.9, 0.93, 0.97], WOOD: Rgb = [0.26, 0.12, 0.05], LEAF: Rgb = [0.12, 0.38, 0.12], RED: Rgb = [0.62, 0.06, 0.05];
const foot = (k: Kit, r = 0.05) => { k.use('hide', WOOD).lathe([[0.0001, 0], [r, 0], [r, 0.008], [r * 0.9, 0.014], [r * 0.86, 0.03], [0.0001, 0.03]], 30); k.use('metal', BRASS).box(v3(0, 0.02, -r * 0.88), v3(0.022, 0.006, 0.002), 0.001); return k; };

export const GIFTS: Record<string, () => Kit> = {
  duck: () => {
    const k = new Kit(); k.use('enamel', YOLK).ball(v3(0, 0.032, 0.004), v3(0.04, 0.033, 0.05), 22, 14).ball(v3(0, 0.079, -0.022), v3(0.027, 0.026, 0.028), 20, 12).ball(v3(0, 0.05, 0.05), v3(0.016, 0.014, 0.02), 12, 8, -1, 1);
    for (const s of [-1, 1]) { k.at(v3(s * 0.038, 0.038, 0.012), rz(s * 0.25).mul(ry(s * -0.15)), () => k.ball(v3(), v3(0.009, 0.019, 0.032), 14, 9)); k.use('enamel', DARK).ball(v3(s * 0.0165, 0.086, -0.0425), v3(0.0042, 0.0052, 0.004), 10, 6); k.use('enamel', YOLK); }
    k.use('enamel', BEAK).ball(v3(0, 0.0765, -0.051), v3(0.013, 0.0042, 0.013), 14, 7).ball(v3(0, 0.0712, -0.049), v3(0.0105, 0.0035, 0.01), 14, 7); return k;
  },
  deskbell: () => {
    const k = new Kit(); k.use('hide', WOOD).lathe([[0.0001, 0], [0.056, 0], [0.056, 0.007], [0.05, 0.013], [0.0001, 0.013]], 34); k.use('metal', GOLD).lathe([[0.05, 0.018], [0.0505, 0.022], [0.047, 0.034], [0.037, 0.049], [0.02, 0.0585], [0.0001, 0.061]], 38); k.use('metal', BRASS).at(v3(0, 0.0195, 0), undefined, () => k.torus(0.0495, 0.0022, 38, 7));
    k.cyl(v3(0, 0.06, 0), v3(0, 0.073, 0), 0.0038, 0.0038, 10).ball(v3(0, 0.0755, 0), v3(0.0085, 0.0045, 0.0085), 14, 7); return k;
  },
  globe: () => {
    const k = foot(new Kit()); k.use('metal', BRASS).at(v3(0, 0.032, 0), undefined, () => k.torus(0.033, 0.0035, 30, 8)); k.use('enamel', SNOW).lathe([[0.035, 0.042], [0.03, 0.05], [0.015, 0.0535], [0.0001, 0.0545]], 24);
    // the way in: collar, hut and sign, the rest is under the ice
    k.use('enamel', BEAK).at(v3(0.007, 0.0525, 0.002), undefined, () => k.torus(0.0135, 0.0022, 22, 7)); k.use('enamel', DARK).lathe([[0.012, 0.0533], [0.0001, 0.0533]], 16); k.use('hide', WOOD).box(v3(-0.016, 0.057, -0.004), v3(0.006, 0.0055, 0.0045), 0.001); k.use('glow', [0.95, 0.7, 0.3]).box(v3(-0.016, 0.0575, -0.0088), v3(0.0042, 0.0018, 0.0004), 0.0002);
    k.use('metal', GOLD).cyl(v3(0.002, 0.053, 0.014), v3(0.002, 0.089, 0.014), 0.0009, 0.0009, 6); k.use('glow', [0.25, 0.85, 0.78]).box(v3(0.002, 0.087, 0.013), v3(0.0125, 0.0038, 0.0012), 0.0008);
    k.use('glass', [0.75, 0.9, 0.95]).ball(v3(0, 0.073, 0), v3(0.0455, 0.0455, 0.0455), 34, 22, -0.86, 1); return k;
  },
  palm: () => {
    const k = new Kit(); k.use('enamel', [0.62, 0.24, 0.12]).lathe([[0.0001, 0], [0.024, 0], [0.031, 0.03], [0.034, 0.03], [0.034, 0.037], [0.029, 0.037], [0.028, 0.033], [0.0001, 0.033]], 26); k.use('cloth', [0.09, 0.05, 0.03]).lathe([[0.029, 0.0335], [0.0001, 0.036]], 18); k.use('hide', [0.35, 0.2, 0.09]); tube(k, [v3(0, 0.033, 0), v3(0.004, 0.055, 0.002), v3(0.002, 0.08, 0.001)], 0.0045, 8);
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + (i % 2) * 0.2, up = i % 3 ? 0.35 : 0.8, L = 0.018 + (i % 3) * 0.002; k.at(v3(0.002, 0.08, 0.001), ry(a), () => { let y = 0, z = 0, t = up; for (let j = 0; j < 4; j++) { const q = rx(t), w = [0.0035, 0.0068, 0.006, 0.003][j]; k.use('cloth', j % 2 ? [0.16, 0.46, 0.15] : LEAF).box(v3(0, y + Math.sin(t) * L * 0.5, z - Math.cos(t) * L * 0.5), v3(w, 0.0007, L * 0.56), 0.0005, q); y += Math.sin(t) * L; z -= Math.cos(t) * L; t -= 0.5; } }); }
    return k;
  },
  hat: () => {
    const k = foot(new Kit(), 0.046); k.at(v3(0.002, 0.034, 0), rz(-0.16), () => { k.use('cloth', RED).lathe([[0.041, 0], [0.043, 0.012], [0.0405, 0.05], [0.038, 0.054], [0.0001, 0.0565]], 36); k.use('metal', GOLD); for (const y of [0.0035, 0.046]) k.at(v3(0, y, 0), undefined, () => k.torus(y < 0.01 ? 0.0418 : 0.0412, 0.0024, 38, 7)); k.ball(v3(0, 0.058, 0), v3(0.005, 0.004, 0.005), 12, 7).ball(v3(0, 0.026, -0.0425), v3(0.0085, 0.0085, 0.0025), 16, 8); for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; k.ball(v3(Math.sin(a) * 0.0428, 0.0135, -Math.cos(a) * 0.0428), v3(0.0022, 0.0022, 0.0022), 8, 5); } k.use('hide', DARK); tube(k, [v3(-0.0415, 0.002, 0), v3(-0.03, -0.012, -0.03), v3(0, -0.016, -0.043), v3(0.03, -0.012, -0.03), v3(0.0415, 0.002, 0)], 0.0016, 6); }); return k;
  },
};
/** The snow in the globe, around its middle. */
export function flakes() { const k = new Kit(); k.use('enamel', SNOW); for (let i = 0; i < 46; i++) { const a = i * 2.39996, y = 1 - (2 * i + 1) / 46, r = Math.sqrt(1 - y * y), d = 0.018 + 0.02 * ((i * 0.618) % 1), s = 0.0009 + 0.0007 * ((i * 0.37) % 1); k.ball(v3(Math.cos(a) * r * d, y * d, Math.sin(a) * r * d), v3(s, s, s), 5, 4); } return k; }
/** Brass stand that lifts the present above the edge of the screens. Its top is y = 0. */
export function stand() { const k = new Kit(); k.use('metal', BRASS).lathe([[0.0001, -0.052], [0.052, -0.052], [0.05, -0.046], [0.02, -0.04], [0.016, -0.012], [0.066, -0.006], [0.067, 0], [0.0001, 0.0005]], 30); return k; }
export const GLOBE = v3(0, 0.077, 0);
