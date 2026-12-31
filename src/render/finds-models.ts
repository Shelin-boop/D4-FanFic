import { Quat, v3 } from '../core/math';
import { Kit, type Rgb } from './kit';

const P = Math.PI, CREAM: Rgb = [0.93, 0.87, 0.72], RED: Rgb = [0.62, 0.12, 0.1], BRASS: Rgb = [0.83, 0.6, 0.27], INK: Rgb = [0.16, 0.11, 0.07], STEEL: Rgb = [0.55, 0.58, 0.6], DARK: Rgb = [0.12, 0.15, 0.17], TEAL: Rgb = [0.1, 0.34, 0.32];
const rx = (a: number) => Quat.axis(1, 0, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);

/** A paper tag with a brass eye and a string, the only thing in the hotel that is not screwed down. */
export function tag() {
  const k = new Kit(); k.use('paint', CREAM).box(v3(0, -0.12, 0), v3(0.42, 0.56, 0.018), 0.012).box(v3(0, 0.5, 0), v3(0.26, 0.1, 0.018), 0.012); for (const s of [-1, 1]) k.box(v3(s * 0.3, 0.44, 0), v3(0.115, 0.115, 0.0175), 0.01, rz(P / 4));
  for (const z of [0.022, -0.022]) { k.use('paint', RED).box(v3(0, -0.54, z), v3(0.42, 0.06, 0.004), 0.001).box(v3(0, 0.22, z), v3(0.34, 0.012, 0.004), 0.001); k.use('paint', INK); for (const [y, w] of [[0.1, 0.24], [-0.06, 0.3], [-0.18, 0.27], [-0.3, 0.16]]) k.box(v3(-0.3 + w, y, z), v3(w, 0.022, 0.003), 0.001); }
  k.at(v3(0, 0.48, 0), rx(P / 2), () => k.use('metal', BRASS).torus(0.07, 0.026, 20, 8)); k.use('paint', [0.75, 0.66, 0.48]); let a = v3(0, 0.5, 0); for (let i = 1; i <= 12; i++) { const t = i / 12, b = v3(Math.sin(t * P * 2) * 0.13, 0.5 + Math.sin(t * P) * 0.52, Math.sin(t * P) * 0.1); k.cyl(a, b, 0.011, 0.011, 6, false); a = b; }
  k.use('glow', [0.34, 0.22, 0.08]).at(v3(0, -0.12, 0), undefined, () => { for (const s of [-1, 1]) k.box(v3(s * 0.435, 0, 0), v3(0.008, 0.56, 0.02), 0.002); k.box(v3(0, -0.575, 0), v3(0.43, 0.008, 0.02), 0.002); }); return k;
}
/** Service ring: the ship floats into it, four arms do the work. */
export function bench() {
  const k = new Kit(); k.at(v3(), rx(P / 2), () => { k.use('paint', TEAL).torus(2.55, 0.17, 56, 12); k.use('metal', BRASS).torus(2.55, 0.05, 56, 6); });
  for (const z of [0.2, -0.2]) k.at(v3(0, 0, z), rx(P / 2), () => k.use('glow', [1, 0.62, 0.22]).torus(2.46, 0.025, 56, 6));
  for (let i = 0; i < 4; i++) k.at(v3(), rz(P / 4 + (i * P) / 2), () => {
    k.use('metal', DARK).box(v3(2.72, 0, 0), v3(0.3, 0.3, 0.34), 0.06); k.use('metal', BRASS).box(v3(2.72, 0, 0.35), v3(0.18, 0.18, 0.02), 0.01); k.use('metal', STEEL).cyl(v3(2.6, 0, 0.1), v3(2.28, 0.34, 0.5), 0.075, 0.06, 12).ball(v3(2.28, 0.34, 0.5), v3(0.11, 0.11, 0.11), 12, 8).cyl(v3(2.28, 0.34, 0.5), v3(1.94, 0.1, 0.62), 0.055, 0.05, 12).ball(v3(1.94, 0.1, 0.62), v3(0.085, 0.085, 0.085), 12, 8);
    if (i % 2) { k.use('metal', DARK).cyl(v3(1.94, 0.1, 0.62), v3(1.7, 0.02, 0.6), 0.05, 0.02, 10); k.use('glow', [0.5, 0.85, 1]).ball(v3(1.68, 0.01, 0.6), v3(0.035, 0.035, 0.035), 10, 6); } else { k.use('paint', [0.85, 0.35, 0.12]).cyl(v3(1.94, 0.1, 0.62), v3(1.76, 0.04, 0.6), 0.06, 0.06, 12); k.use('metal', STEEL).box(v3(1.68, 0.05, 0.6), v3(0.07, 0.018, 0.03), 0.004).box(v3(1.68, -0.02, 0.6), v3(0.07, 0.018, 0.03), 0.004); }
  });
  k.use('metal', DARK).box(v3(0, 2.86, 0), v3(0.78, 0.2, 0.26), 0.05); k.use('glow', [1, 0.8, 0.5]).box(v3(0, 2.65, 0), v3(0.62, 0.02, 0.16), 0.01); return k;
}
