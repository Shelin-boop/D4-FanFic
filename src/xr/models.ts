import { Quat, v3 } from '../core/math';
import { bottle, cork } from '../render/champagne';
import { Kit, type Rgb } from '../render/kit';

// Origin on the floor under the player's head, looking along -Z, sizes in meters.
const DARK: Rgb = [0.13, 0.15, 0.18], GUN: Rgb = [0.2, 0.21, 0.24], BRASS: Rgb = [0.82, 0.62, 0.3], WHITE: Rgb = [0.92, 0.9, 0.85], ORANGE: Rgb = [0.95, 0.32, 0.06], RUBBER: Rgb = [0.05, 0.05, 0.055], WOOD: Rgb = [0.34, 0.2, 0.1], STEEL: Rgb = [0.55, 0.57, 0.6], TEAL: Rgb = [0.3, 1, 0.88];
const P = Math.PI, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
/** Point on a circle, 0 is straight ahead, positive to the right. */
const round = (deg: number, r: number, y: number) => v3(Math.sin((deg * P) / 180) * r, y, -Math.cos((deg * P) / 180) * r);
/** Where the three screens of the instruments sit: center and rotation. */
export const SCREENS = [{ p: round(-37, 0.8, 1.05), q: ry(0.62).mul(rx(-0.62)) }, { p: v3(0, 1.02, -0.8), q: rx(-0.66) }, { p: round(37, 0.8, 1.05), q: ry(-0.62).mul(rx(-0.62)) }];

/** The bridge of the Tern for somebody who stands: planks, a rail to hold on to, a desk, and the lifebuoy hull around it. */
export function bridge() {
  const k = new Kit(); k.uvs = 0.9;
  k.use('paint', DARK).lathe([[0.001, -0.05], [1.02, -0.05], [1.05, 0]].reverse() as [number, number][], 40);
  for (let i = 0; i < 13; i++) { const x = -0.9 + i * 0.15, h = Math.sqrt(Math.max(0, 0.96 - x * x)) * 0.98; k.use('paint', i % 3 === 1 ? [0.4, 0.24, 0.12] : i % 3 ? WOOD : [0.37, 0.22, 0.11]).box(v3(x, -0.008, 0), v3(0.07, 0.012, h), 0.006); }
  k.use('metal', BRASS).at(v3(0, 0.004, 0), undefined, () => k.torus(1.0, 0.018, 56, 6));
  // a mat where the player stands, with two soles as a joke for people who read floors
  k.use('paint', RUBBER).lathe([[0.36, 0.004], [0.35, 0.016], [0.001, 0.016]], 36); k.use('metal', BRASS).at(v3(0, 0.012, 0), undefined, () => k.torus(0.36, 0.008, 40, 5));
  for (const s of [-1, 1]) k.use('paint', [0.5, 0.42, 0.24]).box(v3(s * 0.1, 0.017, -0.03), v3(0.035, 0.003, 0.09), 0.003, ry(-s * 0.12)).box(v3(s * 0.112, 0.017, 0.105), v3(0.026, 0.003, 0.028), 0.003, ry(-s * 0.12));
  // hull: the lifebuoy
  k.at(v3(0, -0.06, 0), undefined, () => k.use('paint', WHITE).torus(1.24, 0.2, 60, 12, (t) => ((t * 8 + 0.25) % 2 < 0.7 ? ORANGE : WHITE)));
  // rail: 150 degrees around the front, closer at the sides
  k.use('metal', BRASS).at(v3(0, 1.02, 0), undefined, () => k.torus(0.62, 0.021, 40, 10, undefined, P - 1.5, P + 1.5)); for (const s of [-1, 1]) k.ball(round(s * 86, 0.62, 1.02), v3(0.034, 0.034, 0.034), 12, 8);
  for (const a of [-80, -52, 52, 80]) { k.use('metal', GUN).cyl(round(a, 0.62, 0), round(a, 0.62, 1.0), 0.016, 0.016, 10); k.use('metal', BRASS).cyl(round(a, 0.62, 0), round(a, 0.62, 0.05), 0.04, 0.026, 12); }
  k.use('paint', RUBBER); for (const s of [-1, 1]) k.at(v3(0, 1.02, 0), undefined, () => k.torus(0.62, 0.027, 8, 10, undefined, P - s * 0.62 - 0.16, P - s * 0.62 + 0.16));
  // desk below and behind the rail
  for (const [a, w] of [[-37, 0.3], [0, 0.31], [37, 0.3]] as const) {
    k.use('paint', DARK).at(round(a, 0.86, 0.45), ry((-a * P) / 180), () => { k.box(v3(0, 0, 0), v3(w, 0.45, 0.1), 0.03); k.box(v3(0, 0.55, 0.0), v3(w, 0.16, 0.05), 0.02, rx(-0.62)); k.use('metal', BRASS).box(v3(0, 0.42, 0.105), v3(w * 0.94, 0.008, 0.008), 0.003); k.use('paint', WHITE).box(v3(0, -0.05, 0.1), v3(w * 0.9, 0.3, 0.012), 0.01); k.use('paint', ORANGE).box(v3(0, 0.12, 0.112), v3(w * 0.9, 0.035, 0.004), 0.002); });
  }
  // buttons and lamps between the screens, a mug, and the duck every tug has
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.use(i % 2 ? 'metal' : 'glow', i % 2 ? STEEL : i ? [0.2, 1, 0.5] : [1, 0.6, 0.1]).ball(round(s * 18.6, 0.79 + i * 0.022, 0.99 + i * 0.026), v3(0.008, 0.008, 0.008), 8, 5);
  k.at(round(62, 0.8, 1.035), undefined, () => { k.use('paint', DARK).box(v3(0, -0.03, 0), v3(0.09, 0.02, 0.09), 0.01, ry(-1.08)); k.use('paint', WHITE).lathe([[0.001, 0.0], [0.036, 0], [0.04, 0.09], [0.034, 0.09], [0.032, 0.012], [0.001, 0.012]], 18); k.use('paint', [0.14, 0.07, 0.03]).lathe([[0.035, 0.07], [0.001, 0.07]], 14); k.use('paint', WHITE).at(v3(0.047, 0.045, 0), rx(P / 2), () => k.torus(0.022, 0.006, 14, 6)); });
  k.use('metal', GUN).cyl(round(62, 0.8, 0), round(62, 0.8, 1.0), 0.02, 0.02, 8);
  k.at(round(-62, 0.8, 1.02), ry(1.7), () => { k.use('paint', DARK).box(v3(0, -0.015, 0), v3(0.09, 0.02, 0.09), 0.01); const Y: Rgb = [0.98, 0.76, 0.06]; k.use('paint', Y).ball(v3(0, 0.045, 0.01), v3(0.045, 0.034, 0.058), 16, 8).ball(v3(0, 0.1, -0.025), v3(0.03, 0.03, 0.03), 14, 8).ball(v3(0, 0.066, 0.065), v3(0.018, 0.014, 0.02), 8, 5); k.use('paint', ORANGE).ball(v3(0, 0.094, -0.058), v3(0.014, 0.006, 0.014), 8, 5); k.use('paint', RUBBER); for (const s of [-1, 1]) k.ball(v3(s * 0.014, 0.11, -0.049), v3(0.005, 0.006, 0.004), 6, 4); });
  k.use('metal', GUN).cyl(round(-62, 0.8, 0), round(-62, 0.8, 1.0), 0.02, 0.02, 8);
  // struts and the ring above the head: something still to look at while everything else moves
  for (const a of [-52, 52, -132, 132]) { const A = round(a, 1.2, 0.1), B = round(a, 1.12, 1.55), C = round(a, 0.62, 2.42); k.use('paint', [0.16, 0.18, 0.21]).cyl(A, B, 0.03, 0.026, 10).cyl(B, C, 0.026, 0.022, 10).ball(B, v3(0.03, 0.03, 0.03), 10, 6); const at = (t: number) => v3(A.x + (B.x - A.x) * t, A.y + (B.y - A.y) * t, A.z + (B.z - A.z) * t); k.use('paint', WHITE).cyl(at(0.28), at(0.46), 0.032, 0.032, 10); k.use('paint', ORANGE).cyl(at(0.33), at(0.41), 0.034, 0.034, 10); }
  k.use('paint', [0.16, 0.18, 0.21]).at(v3(0, 2.42, 0), undefined, () => k.torus(0.62, 0.028, 40, 8)); k.use('metal', BRASS).at(v3(0, 2.385, 0), undefined, () => k.torus(0.62, 0.012, 40, 6));
  for (const a of [-52, 52, 180]) k.use('glow', [1, 0.72, 0.36]).ball(round(a, 0.62, 2.375), v3(0.026, 0.014, 0.026), 12, 6);
  void rz; return k;
}

/** What the hands hold: a sighting lamp with a grip. The tip is at the origin of the pointing ray. */
export function pointer(c: Rgb = TEAL) {
  const k = new Kit(); k.uvs = 2;
  k.use('paint', RUBBER).box(v3(0, -0.045, 0.045), v3(0.014, 0.05, 0.018), 0.01, rx(-0.35)); k.use('paint', DARK).cyl(v3(0, 0, 0.07), v3(0, 0, -0.05), 0.019, 0.017, 16); k.use('paint', ORANGE).cyl(v3(0, 0, 0.03), v3(0, 0, 0.012), 0.0205, 0.0205, 16); k.use('metal', BRASS).cyl(v3(0, 0, -0.045), v3(0, 0, -0.062), 0.021, 0.023, 18);
  k.use('metal', GUN).box(v3(0, 0.02, 0.0), v3(0.006, 0.006, 0.04), 0.003); k.use('glow', c).cyl(v3(0, 0, -0.06), v3(0, 0, -0.0635), 0.017, 0.017, 16);
  return k;
}

/** The Magnum for one hand: the same bottle as on the ship, 35 cm long, on a grip. The neck points where the hand points. */
export function handBottle() {
  const k = new Kit(), s = 0.27; k.at(v3(0, 0, 0.02), undefined, () => { bottle(false, k); k.at(v3(0, 0, -0.64), rx(-P / 2), () => cork(true, k)); k.use('metal', BRASS).at(v3(0, 0, 0.2), rx(P / 2), () => k.torus(0.178, 0.016, 28, 8)); }, v3(s, s, s)); k.uvs = 2;
  k.use('paint', RUBBER).box(v3(0, -0.096, 0.08), v3(0.015, 0.052, 0.019), 0.01, rx(-0.35)); k.use('metal', BRASS).box(v3(0, -0.05, 0.055), v3(0.012, 0.006, 0.045), 0.003); return k;
}

/** Ray of light from the hand to a menu, one meter long. */
export function line() { const k = new Kit(); k.use('glow', [0.1, 0.42, 0.37]).cyl(v3(0, 0, -0.02), v3(0, 0, -1), 0.0014, 0.0014, 6); return k; }
