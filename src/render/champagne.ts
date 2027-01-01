import { Quat, v3 } from '../core/math';
import { tube } from './foe-models';
import { Kit, type Rgb } from './kit';

// The Magnum: a large bottle of champagne as a gun, and its corks.
const GLASS: Rgb = [0.012, 0.045, 0.02], FOIL: Rgb = [0.9, 0.66, 0.26], CREAM: Rgb = [0.86, 0.8, 0.66], BRASS: Rgb = [0.82, 0.62, 0.3], STEEL: Rgb = [0.55, 0.57, 0.6], WINE: Rgb = [0.42, 0.05, 0.1], CORK: Rgb = [0.62, 0.42, 0.24];
const P = Math.PI, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);

/** Lies along -Z, root in the middle of its belly, 1.3 m long and 0.34 m thick. mount: clamps and a lever, for the ship. */
export function bottle(mount = false, k = new Kit()) {
  k.uvs = 1.2;
  k.at(v3(), rx(-P / 2), () => {
    k.use('enamel', GLASS).lathe([[0.001, -0.42], [0.06, -0.4], [0.12, -0.45], [0.155, -0.44], [0.17, -0.4], [0.172, 0.06], [0.165, 0.16], [0.135, 0.27], [0.09, 0.37], [0.066, 0.46], [0.062, 0.5]], 30);
    // foil around the neck, collar, wire over the cork
    k.use('metal', FOIL).lathe([[0.096, 0.365], [0.07, 0.46], [0.063, 0.56], [0.06, 0.7]], 24); for (let i = 0; i < 16; i++) { const a = (i / 16) * P * 2; k.at(v3(Math.sin(a) * 0.092, 0.365, Math.cos(a) * 0.092), ry(a), () => k.box(v3(0, -0.012, 0), v3(0.012, 0.02, 0.006), 0.003, rx(0.25))); }
    k.at(v3(0, 0.66, 0), undefined, () => k.torus(0.068, 0.012, 22, 7)); k.use('enamel', WINE).at(v3(0, 0.44, 0), undefined, () => k.lathe([[0.076, -0.03], [0.079, -0.025], [0.072, 0.025], [0.069, 0.03]], 22));
    // label: paper around the belly with a gold rim, a crest and lines
    const a0 = -0.95, a1 = 0.95; k.use('cloth', CREAM).lathe([[0.1735, -0.3], [0.1745, -0.295], [0.1745, 0.0], [0.1735, 0.005]], 16, a0, a1); k.use('metal', FOIL); for (const y of [-0.285, -0.01]) k.at(v3(0, y, 0), undefined, () => k.torus(0.1745, 0.0035, 20, 5, undefined, a0 + P / 2 - P / 2, a1)); k.ball(v3(0, -0.07, 0.175), v3(0.03, 0.034, 0.008), 12, 6); for (const s of [-1, 1]) k.at(v3(s * 0.045, -0.07, 0.17), ry(s * 0.26), () => k.box(v3(s * 0.01, 0, 0), v3(0.024, 0.008, 0.004), 0.002, rz(s * 0.5)));
    k.use('hide', [0.08, 0.07, 0.07]); for (const [y, w] of [[-0.14, 0.085], [-0.17, 0.11], [-0.2, 0.07], [-0.24, 0.1]]) for (const s of [-1, 1]) k.at(v3(Math.sin((s * w) / 0.35) * 0.1755, y, Math.cos((s * w) / 0.35) * 0.1755), ry((s * w) / 0.35), () => k.box(v3(), v3(w * 0.48, 0.006, 0.002), 0.001));
  });
  if (!mount) return k;
  for (const z of [0.25, -0.1]) { k.use('metal', BRASS).at(v3(0, 0, z), rx(P / 2), () => k.torus(0.187, 0.022, 28, 8)); k.use('metal', STEEL).box(v3(0, 0.235, z), v3(0.03, 0.06, 0.035), 0.01).cyl(v3(-0.05, 0.2, z), v3(0.05, 0.2, z), 0.018, 0.018, 10); }
  k.use('metal', STEEL); tube(k, [v3(0.19, 0.02, 0.25), v3(0.25, -0.02, 0.1), v3(0.21, -0.03, -0.2), v3(0.09, -0.02, -0.56)], 0.013, 6); k.use('enamel', WINE).ball(v3(0.25, -0.02, 0.1), v3(0.035, 0.035, 0.035), 12, 7); return k;
}
/** Mushroom shape, head at +Y, and its wire basket. */
export function cork(wire = false, k = new Kit()) {
  k.uvs = 3; k.use('cloth', CORK).lathe([[0.001, -0.1], [0.05, -0.1], [0.058, -0.085], [0.05, 0.0], [0.068, 0.03], [0.074, 0.06], [0.06, 0.09], [0.03, 0.1], [0.001, 0.102]], 16);
  if (wire) { k.use('metal', FOIL).ball(v3(0, 0.098, 0), v3(0.045, 0.014, 0.045), 14, 5); k.use('metal', STEEL); for (let i = 0; i < 4; i++) { const a = (i / 4) * P * 2 + P / 4, d = (r: number, y: number) => v3(Math.sin(a) * r, y, Math.cos(a) * r); tube(k, [d(0.03, 0.108), d(0.074, 0.085), d(0.082, 0.05), d(0.072, -0.05)], 0.005, 4); } }
  return k;
}
/** What lies in the Cold Stores: the bottle with a ribbon around its neck. */
export function gift() { const k = new Kit(), S = 1.35; k.at(v3(0, -0.1, 0), rx(P / 2 - 0.35), () => { bottle(false, k); k.at(v3(0, 0, -0.66), rx(-P / 2), () => cork(true, k)); k.uvs = 1.2; k.use('cloth', WINE); for (const s of [-1, 1]) k.at(v3(s * 0.02, 0.08, -0.44), rz(-s * 0.5), () => { k.ball(v3(s * 0.08, 0.03, 0), v3(0.085, 0.045, 0.03), 12, 6); k.box(v3(s * 0.05, -0.06, 0.02), v3(0.02, 0.08, 0.005), 0.003, rz(s * 0.4)); }); }, v3(S, S, S)); return k; }
