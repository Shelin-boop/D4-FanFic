import { Quat, v3 } from '../core/math';
import { tube } from './foe-models';
import { Kit, Rgb } from './kit';

// What the machines hide under their hats. The hat goes when half of the strength is gone, so it also shows how a fight is going.
const STEEL: Rgb = [0.55, 0.57, 0.6], GOLD: Rgb = [0.95, 0.72, 0.32], COPPER: Rgb = [0.85, 0.42, 0.22], BLACK: Rgb = [0.045, 0.045, 0.055], CREAM: Rgb = [0.86, 0.82, 0.72], SILVER: Rgb = [0.78, 0.8, 0.84], STRAW: Rgb = [0.5, 0.36, 0.17], WOOD: Rgb = [0.45, 0.27, 0.13];
const P = Math.PI, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);

const SKULL: [number, number][] = [[0.4, 1.235], [0.385, 1.3], [0.32, 1.38], [0.2, 1.435], [0.08, 1.455], [0.001, 1.457]];
const top = (r: number) => { for (let i = 1; i < SKULL.length; i++) { const [a, y] = SKULL[i - 1], [b, z] = SKULL[i]; if (r >= b) return z + ((y - z) * (Math.min(r, a) - b)) / (a - b); } return 1.457; };
function dome(k: Kit) { k.use('enamel', CREAM).lathe(SKULL, 32); k.use('metal', GOLD).at(v3(0, 1.245, 0), undefined, () => k.torus(0.4, 0.016, 34, 6)); }

/** In the coordinates of the whole machine. */
export const UNDER: Record<string, () => Kit> = {
  // four strands of copper wire, combed from one side to the other, and one that does not obey
  porter: () => { const k = new Kit(); k.uvs = 2; dome(k); k.use('metal', COPPER); for (let i = 0; i < 4; i++) { tube(k, Array.from({ length: 10 }, (_, j) => { const u = -0.36 + j * 0.068, z = -0.21 + i * 0.105 + Math.sin(j * 0.5 + i) * 0.02; return v3(u, top(Math.min(0.39, Math.hypot(u, z))) + 0.014, z); }), 0.0135, 6); } tube(k, [v3(0.12, 1.44, 0.1), v3(0.15, 1.56, 0.13), v3(0.24, 1.63, 0.12), v3(0.3, 1.61, 0.08)], 0.01, 5); return k; },
  // a toupee that nobody was supposed to notice
  head: () => { const k = new Kit(); k.uvs = 2; dome(k); k.at(v3(0.05, 1.4, 0), rz(-0.2).mul(rx(-0.08)), () => { for (let i = 0; i < 30; i++) { const a = i * 2.39996, r = Math.sqrt(i / 30) * 0.27; k.use('hide', i % 3 ? [0.16, 0.085, 0.04] : [0.22, 0.12, 0.055]).at(v3(Math.sin(a) * r, 0.055 - r * r * 1.2, Math.cos(a) * r), ry(a).mul(rx(0.25 + r)), () => k.ball(v3(), v3(0.05, 0.04, 0.115), 8, 5)); } for (let i = 0; i < 7; i++) k.at(v3(-0.18 + i * 0.06, 0.03, -0.24), ry((i - 3) * 0.16).mul(rx(-0.7)), () => k.ball(v3(), v3(0.035, 0.03, 0.09), 7, 5)); }); return k; },
  // a nest with three eggs
  gardener: () => { const k = new Kit(); k.uvs = 2; k.at(v3(0, 0.35, -0.55), rx(-0.12), () => { k.use('cloth', STRAW); for (let i = 0; i < 4; i++) k.at(v3(0, i * 0.028, 0), rx(Math.sin(i * 2) * 0.08), () => k.torus(0.17 + i * 0.014, 0.03, 26, 6)); k.lathe([[0.19, -0.01], [0.1, -0.02], [0.001, -0.02]], 20); for (let i = 0; i < 34; i++) { const a = i * 2.4, b = a + 0.9 + (i % 5) * 0.12, r = 0.19 + (i % 4) * 0.012, y = 0.005 + (i % 7) * 0.017; k.use('cloth', i % 3 ? STRAW : [0.32, 0.2, 0.1]).cyl(v3(Math.sin(a) * r, y, Math.cos(a) * r), v3(Math.sin(b) * (r + 0.035), y + 0.02 + (i % 3) * 0.012, Math.cos(b) * (r + 0.035)), 0.006, 0.003, 4); }
    k.use('enamel', [0.42, 0.72, 0.78]); for (const [x, z, a] of [[-0.06, 0.02, 0.4], [0.055, 0.045, -0.7], [0.01, -0.07, 1.7]]) k.at(v3(x, 0.055, z), ry(a).mul(rx(0.35)), () => k.ball(v3(), v3(0.05, 0.05, 0.066), 14, 9)); }); return k; },
  // the button of a bell at the front desk
  bellhop: () => { const k = new Kit(); k.uvs = 2; k.use('metal', GOLD).lathe([[0.12, 0.49], [0.1, 0.515], [0.05, 0.525], [0.045, 0.6]], 22); k.use('metal', STEEL).lathe([[0.045, 0.59], [0.085, 0.6], [0.095, 0.62], [0.08, 0.645], [0.001, 0.655]], 22); return k; },
  // the sunshade was the big one: a paper umbrella from a cocktail
  lifeguard: () => { const k = new Kit(); k.uvs = 2; k.use('hide', WOOD).cyl(v3(0, 1.7, 0.48), v3(0, 2.0, 0.43), 0.042, 0.03, 10).cyl(v3(0, 1.98, 0.432), v3(0, 2.3, 0.38), 0.011, 0.011, 7); k.at(v3(0, 2.2, 0.395), rx(-0.17).mul(rz(0.12)), () => { for (let i = 0; i < 8; i++) { const a = (i / 8) * P * 2, b = ((i + 1) / 8) * P * 2, m = (a + b) / 2, A = v3(Math.sin(a) * 0.3, -0.06, Math.cos(a) * 0.3), B = v3(Math.sin(b) * 0.3, -0.06, Math.cos(b) * 0.3), M = v3(Math.sin(m) * 0.265, -0.05, Math.cos(m) * 0.265), T = v3(0, 0.08, 0); k.use('cloth', i % 2 ? [0.95, 0.62, 0.1] : [0.85, 0.12, 0.35]); for (const [p, q] of [[A, M], [M, B]]) { k.tri(T, p, q); k.tri(T, q, p); } k.use('hide', WOOD).cyl(v3(0, 0.05, 0), v3(A.x * 0.98, -0.068, A.z * 0.98), 0.004, 0.004, 4); } k.use('hide', WOOD).ball(v3(0, 0.09, 0), v3(0.018, 0.025, 0.018), 8, 5); }); return k; },
  // a smaller hat
  manager: () => { const k = new Kit(); k.uvs = 2; k.at(v3(0.03, 2.165, 0.01), rz(-0.14).mul(rx(-0.05)), () => { k.use('cloth', BLACK).lathe([[0.001, 0.0], [0.215, -0.004], [0.24, 0.012], [0.242, 0.02], [0.21, 0.014], [0.145, 0.02], [0.136, 0.035], [0.13, 0.19], [0.15, 0.33], [0.146, 0.345], [0.001, 0.35]], 28); k.use('metal', SILVER).lathe([[0.139, 0.035], [0.141, 0.04], [0.136, 0.08], [0.134, 0.083]], 26); }); return k; },
};
UNDER['manager-worn'] = UNDER.manager;
// curlers
UNDER.keeper = () => { const k = new Kit(); k.uvs = 2; k.use('hide', [0.2, 0.1, 0.05]).ball(v3(0, 0.84, -0.3), v3(0.35, 0.24, 0.33), 20, 10); for (const [x, y, z, a] of [[-0.24, 0.98, -0.34, 0.5], [-0.08, 1.06, -0.42, 0.15], [0.09, 1.06, -0.4, -0.15], [0.25, 0.97, -0.32, -0.5], [-0.14, 1.04, -0.14, 0.3], [0.14, 1.04, -0.13, -0.3]]) k.at(v3(x, y, z), rz(a), () => { k.use('enamel', [0.82, 0.38, 0.5]).cyl(v3(0, 0, -0.1), v3(0, 0, 0.1), 0.075, 0.075, 14); k.use('enamel', [0.9, 0.62, 0.68]); for (const e of [-0.09, 0, 0.09]) k.at(v3(0, 0, e), rx(P / 2), () => k.torus(0.076, 0.009, 14, 5)); k.use('metal', STEEL).box(v3(0, 0.085, 0), v3(0.012, 0.008, 0.11), 0.004); }); return k; };
