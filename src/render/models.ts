import { Quat, v3 } from '../core/math';
import { Kit, Rgb } from './kit';

// Original designs, assembled from primitives.
const ORANGE: Rgb = [0.93, 0.36, 0.1], WHITE: Rgb = [0.92, 0.9, 0.85], STEEL: Rgb = [0.55, 0.57, 0.6], GUN: Rgb = [0.24, 0.25, 0.28], BRASS: Rgb = [0.82, 0.62, 0.3], NAVY: Rgb = [0.1, 0.16, 0.25];
const WINE: Rgb = [0.45, 0.07, 0.11], GREEN: Rgb = [0.2, 0.42, 0.16], STRAW: Rgb = [0.82, 0.66, 0.34], LEATHER: Rgb = [0.4, 0.2, 0.1], BLACK: Rgb = [0.06, 0.06, 0.07];
const rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a), P = Math.PI;

/** The Tern: a rescue tug built into a lifebuoy. Three thruster pods are separate so that they can swivel. */
export function tern() {
  const k = new Kit();
  k.use('paint', WHITE).torus(1.5, 0.3, 64, 14, (t) => ((t * 8 + 0.25) % 2 < 0.8 ? ORANGE : WHITE));
  k.use('metal', STEEL).torus(1.5, 0.315, 32, 8, undefined, 0, 0.0001);
  for (let i = 0; i < 8; i++) k.at(v3(), ry((i / 8) * P * 2 + 0.05), () => k.use('metal', STEEL).box(v3(0, 0, 1.5), v3(0.05, 0.33, 0.33), 0.03));
  // hull through the middle
  k.at(v3(0, 0.05, 0), rx(-P / 2), () => k.use('paint', WHITE).lathe([[0.02, -1.55], [0.3, -1.5], [0.48, -1.1], [0.55, -0.3], [0.56, 0.35], [0.46, 0.95], [0.26, 1.45], [0.05, 1.72]], 22));
  k.use('paint', NAVY).box(v3(0, -0.36, 0.05), v3(0.36, 0.16, 1.15), 0.07);
  k.use('paint', ORANGE).box(v3(0, 0.55, 0.85), v3(0.05, 0.36, 0.42), 0.03, rx(0.35));
  k.use('glass', [0.1, 0.2, 0.26]).ball(v3(0, 0.34, -0.55), v3(0.4, 0.36, 0.72), 20, 10, -0.2, 1);
  k.use('metal', GUN); for (const s of [-1, 1]) { k.cyl(v3(s * 0.45, 0, 0.1), v3(s * 1.3, 0, 0.1), 0.12, 0.1); k.cyl(v3(s * 0.95, -0.33, 0.35), v3(s * 0.95, -0.33, -1.35), 0.09, 0.075, 10); k.cyl(v3(s * 0.95, -0.33, -1.3), v3(s * 0.95, -0.33, -1.42), 0.11, 0.11, 10); }
  k.cyl(v3(0, 0, 0.9), v3(0, 0, 1.4), 0.12, 0.12);
  // Gauss gun under the nose: rails and coils
  k.use('metal', GUN).box(v3(0, -0.58, -0.45), v3(0.13, 0.11, 0.95), 0.03); k.use('metal', BRASS); for (let i = 0; i < 6; i++) k.at(v3(0, -0.58, -1.25 + i * 0.24), rx(P / 2), () => k.torus(0.15, 0.035, 14, 6));
  k.use('glow', [0.35, 0.75, 1]).box(v3(0, -0.58, -1.4), v3(0.05, 0.05, 0.03), 0.01);
  k.use('glow', [1, 0.85, 0.6]).ball(v3(0.3, -0.12, -1.42), v3(0.07, 0.07, 0.05), 10, 6).ball(v3(-0.3, -0.12, -1.42), v3(0.07, 0.07, 0.05), 10, 6);
  k.use('glow', [1, 0.12, 0.05]).ball(v3(-1.82, 0, 0), v3(0.05, 0.05, 0.05), 8, 6); k.use('glow', [0.1, 1, 0.3]).ball(v3(1.82, 0, 0), v3(0.05, 0.05, 0.05), 8, 6);
  // tow hook
  k.use('metal', BRASS).at(v3(0, -0.45, 1.3), rz(P / 2), () => k.torus(0.14, 0.035, 16, 6, undefined, 0, 4.4));
  return k;
}
export function ternPod() {
  const k = new Kit();
  k.at(v3(), rx(P / 2), () => { k.use('paint', NAVY).lathe([[0.05, -0.62], [0.2, -0.55], [0.29, -0.2], [0.29, 0.25], [0.24, 0.48]], 16); k.use('metal', STEEL).lathe([[0.24, 0.48], [0.27, 0.56], [0.22, 0.56], [0.16, 0.42]], 16); k.use('glow', [0.35, 0.7, 1]).lathe([[0.19, 0.46], [0.001, 0.4]], 14); });
  k.use('metal', BRASS).at(v3(), rx(P / 2), () => k.torus(0.3, 0.025, 18, 6));
  return k;
}

export function porter(boss = false) {
  const k = new Kit(), c = boss ? NAVY : WINE;
  k.use('paint', c).lathe([[0.25, -1.05], [0.62, -0.95], [0.82, -0.4], [0.86, 0.15], [0.7, 0.62], [0.34, 0.8]], 20);
  k.use('metal', BRASS); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.ball(v3(s * 0.2, 0.42 - i * 0.3, -0.76 - (i === 1 || i === 2 ? 0.08 : 0)), v3(0.06, 0.06, 0.05), 8, 6);
  k.at(v3(0, -0.55, 0), undefined, () => k.torus(0.79, 0.05, 28, 8));
  // head with visor and pillbox hat
  k.use('metal', STEEL).lathe([[0.3, 0.76], [0.42, 0.86], [0.46, 1.08], [0.4, 1.26]], 18); k.use('glow', boss ? [1, 0.18, 0.08] : [1, 0.62, 0.15]).box(v3(0, 1.06, -0.42), v3(0.25, 0.05, 0.06), 0.02);
  k.use('paint', c).lathe([[0.44, 1.24], [0.46, 1.52], [0.44, 1.55], [0.001, 1.56]], 20); k.use('metal', BRASS).at(v3(0, 1.3, 0), undefined, () => k.torus(0.455, 0.035, 24, 6));
  // shoulders and arms reaching forward
  for (const s of [-1, 1]) { k.use('metal', BRASS).ball(v3(s * 0.86, 0.35, 0), v3(boss ? 0.36 : 0.26, 0.2, 0.3), 12, 8); k.use('paint', c).cyl(v3(s * 0.92, 0.3, 0), v3(s * 1.02, -0.15, -0.55), 0.15, 0.13, 10); k.use('metal', STEEL).cyl(v3(s * 1.02, -0.15, -0.55), v3(s * 0.75, -0.3, -1.15), 0.11, 0.1, 10); k.use('metal', GUN).box(v3(s * 0.72, -0.3, -1.22), v3(0.13, 0.13, 0.1), 0.04); }
  // hover skirt
  k.use('metal', GUN).lathe([[0.52, -1.38], [0.72, -1.22], [0.62, -0.98]], 20, 0, P * 2); k.use('glow', boss ? [1, 0.3, 0.1] : [1, 0.55, 0.2]).lathe([[0.001, -1.32], [0.5, -1.36]].reverse() as [number, number][], 18);
  k.use('metal', GUN).cyl(v3(0, -0.1, 0.75), v3(0, 0.2, 1.05), 0.26, 0.2, 12); k.use('glow', [1, 0.5, 0.15]).ball(v3(0, 0.22, 1.06), v3(0.12, 0.1, 0.06), 10, 6);
  if (boss) { k.use('metal', BRASS); for (const s of [-1, 1]) { k.cyl(v3(s * 0.2, 1.5, 0), v3(s * 0.32, 2.05, 0.05), 0.035, 0.02, 6); k.ball(v3(s * 0.32, 2.08, 0.05), v3(0.07, 0.07, 0.07), 8, 6); } k.at(v3(0, 0.05, 0), rz(0.7), () => k.box(v3(0, 0, -0.84), v3(0.62, 0.08, 0.05), 0.02)); }
  return k;
}
export function trunk() { // unit: half size 1.25 x 1.35 x 0.4
  const k = new Kit();
  k.use('paint', LEATHER).box(v3(), v3(1.25, 1.35, 0.4), 0.08);
  k.use('paint', [0.22, 0.1, 0.05]); for (const s of [-0.6, 0.6]) k.box(v3(s, 0, 0), v3(0.11, 1.38, 0.43), 0.03);
  k.use('metal', BRASS); for (const x of [-1, 1]) for (const y of [-1, 1]) k.box(v3(x * 1.13, y * 1.23, 0), v3(0.16, 0.16, 0.44), 0.05);
  k.box(v3(0, 0.1, -0.43), v3(0.2, 0.14, 0.05), 0.02); k.at(v3(0, 1.4, 0), rx(P / 2), () => k.torus(0.26, 0.05, 14, 6));
  for (const [x, y, c, a] of [[-0.95, 0.7, [0.1, 0.5, 0.52], 0.2], [0.9, -0.6, [0.85, 0.7, 0.2], -0.3], [0.15, -0.75, [0.85, 0.85, 0.8], 0.1], [-0.2, 0.85, [0.75, 0.2, 0.15], -0.15]] as [number, number, Rgb, number][]) k.use('paint', c).box(v3(x, y, -0.415), v3(0.2, 0.14, 0.012), 0.004, rz(a));
  return k;
}
export function gardener() {
  const k = new Kit();
  k.at(v3(0, 0, 0.1), rx(-P / 2), () => k.use('paint', GREEN).lathe([[0.02, -1.15], [0.22, -1.0], [0.42, -0.5], [0.5, 0], [0.42, 0.45], [0.2, 0.8], [0.04, 0.92]], 18));
  k.use('metal', GUN).ball(v3(0, 0.05, -0.62), v3(0.34, 0.3, 0.34), 14, 8); k.use('glow', [0.6, 1, 0.15]).ball(v3(-0.15, 0.1, -0.9), v3(0.085, 0.085, 0.06), 10, 6).ball(v3(0.15, 0.1, -0.9), v3(0.085, 0.085, 0.06), 10, 6);
  // straw hat
  k.at(v3(0, 0.34, -0.5), rx(-0.18), () => { k.use('paint', STRAW).lathe([[0.72, 0], [0.7, 0.04], [0.36, 0.07], [0.32, 0.26], [0.2, 0.32], [0.001, 0.33]], 20); k.lathe([[0.001, 0.02], [0.72, 0]].reverse() as [number, number][], 20); k.use('paint', WINE).at(v3(0, 0.11, 0), undefined, () => k.torus(0.35, 0.03, 20, 6)); });
  // leaf wings
  for (const s of [-1, 1]) for (const f of [-1, 1]) k.at(v3(s * 0.38, 0.05, 0.2 + f * 0.28), ry(s * (f > 0 ? -0.55 : 0.25)).mul(rz(s * (0.28 - f * 0.1))), () => { k.use('paint', f > 0 ? [0.28, 0.55, 0.2] : GREEN); k.push(v3(), rx(P / 2)); k.plate(s > 0 ? [[0, -0.05], [0.6, -0.26], [1.25, -0.08], [1.42, 0.06], [0.7, 0.22], [0, 0.08]] : [[0, 0.08], [-0.7, 0.22], [-1.42, 0.06], [-1.25, -0.08], [-0.6, -0.26], [0, -0.05]], 0.022); k.pop(); k.use('metal', BRASS).cyl(v3(0, 0.02, 0), v3(s * 1.3, 0.02, 0), 0.035, 0.015, 6); });
  // watering can spout as a gun
  k.use('metal', STEEL).cyl(v3(0, -0.4, 0.1), v3(0, -0.34, -0.9), 0.11, 0.06, 10); k.cyl(v3(0, -0.34, -0.9), v3(0, -0.3, -1.05), 0.07, 0.16, 12); k.use('metal', STEEL).ball(v3(0, -0.42, 0.25), v3(0.24, 0.24, 0.3), 12, 8);
  k.use('metal', GUN).at(v3(0, 0, 1.0), rx(P / 2), () => k.torus(0.14, 0.05, 14, 6)); k.use('glow', [0.6, 1, 0.3]).ball(v3(0, 0, 1.02), v3(0.1, 0.1, 0.05), 8, 6);
  return k;
}
export function shears() { const k = new Kit(); k.use('metal', STEEL).plate([[-0.05, 0], [0.05, 0], [0.13, 0.35], [0.07, 0.85], [0, 1.0], [-0.03, 0.4]], 0.02); k.use('paint', ORANGE).cyl(v3(0, -0.02, 0), v3(-0.08, -0.35, 0), 0.05, 0.04, 8); return k; }

export function hound() {
  const k = new Kit();
  k.at(v3(), rx(-P / 2), () => { k.use('paint', WHITE).lathe([[0.1, -0.5], [0.12, 0.25]], 12); k.use('paint', ORANGE).lathe([[0.12, 0.25], [0.1, 0.42], [0.04, 0.55], [0.001, 0.58]], 12); k.use('metal', GUN).lathe([[0.05, -0.56], [0.1, -0.5]], 10); });
  for (let i = 0; i < 4; i++) k.at(v3(0, 0, 0.36), rz((i * P) / 2 + P / 4), () => k.use('paint', NAVY).push(v3(0.1, 0, 0), rx(P / 2)).plate([[0, -0.12], [0.17, -0.04], [0.17, 0.1], [0, 0.12]].map(([a, b]) => [a, b]) as [number, number][], 0.012).pop());
  // two small ears, because it is a Hound
  k.use('paint', NAVY); for (const s of [-1, 1]) k.at(v3(s * 0.07, 0.1, -0.22), rz(-s * 0.5), () => k.plate([[-0.04, 0], [0.04, 0], [0, 0.13]], 0.015));
  return k;
}
export function pickup(kind: string) {
  const k = new Kit();
  if (kind === 'ammo') { k.use('paint', NAVY).box(v3(), v3(0.62, 0.36, 0.42), 0.07); k.use('metal', BRASS).box(v3(0, 0.02, 0), v3(0.65, 0.06, 0.45), 0.02); for (let i = 0; i < 5; i++) k.use('metal', STEEL).cyl(v3(-0.4 + i * 0.2, 0.3, 0), v3(-0.4 + i * 0.2, 0.6, 0), 0.07, 0.05, 10); k.use('glow', [0.35, 0.75, 1]).box(v3(0, -0.18, 0), v3(0.64, 0.04, 0.44), 0.01); }
  if (kind === 'hound') { for (const [x, y] of [[-0.22, -0.12], [0.22, -0.12], [0, 0.24]]) k.at(v3(x, y, 0), undefined, () => { k.at(v3(), rx(-P / 2), () => { k.use('paint', WHITE).lathe([[0.15, -0.6], [0.17, 0.35]], 12); k.use('paint', ORANGE).lathe([[0.17, 0.35], [0.12, 0.6], [0.001, 0.76]], 12); }); }); k.use('metal', GUN).at(v3(), rx(P / 2), () => k.torus(0.42, 0.05, 20, 6)); k.use('glow', [1, 0.5, 0.15]).at(v3(0, 0, 0.35), rx(P / 2), () => k.torus(0.42, 0.03, 20, 6)); }
  if (kind === 'shield') { k.at(v3(), rx(P / 2), () => k.use('paint', WHITE).torus(0.55, 0.19, 32, 12, (t) => ((t * 8) % 2 < 1 ? ORANGE : WHITE))); k.use('glow', [0.4, 1, 0.7]).box(v3(), v3(0.26, 0.075, 0.05), 0.02).box(v3(), v3(0.075, 0.26, 0.05), 0.02); }
  if (kind === 'energy') { k.use('metal', GUN).lathe([[0.001, -0.62], [0.32, -0.62], [0.32, -0.4], [0.26, -0.36]], 16).lathe([[0.26, 0.36], [0.32, 0.4], [0.32, 0.62], [0.001, 0.62]], 16); k.use('glow', [1, 0.85, 0.25]).lathe([[0.24, -0.38], [0.24, 0.38]], 16); }
  return k;
}
export function mirror(tint: Rgb | null) {
  const k = new Kit(), r = tint ? 1.7 : 1;
  k.at(v3(), rx(P / 2), () => {
    k.use('metal', [0.93, 0.95, 0.97]).lathe([[r * 0.93, 0.02], [0.001, 0.06]], 32); k.use('metal', BRASS).torus(r, tint ? 0.11 : 0.06, 36, 8); k.use('metal', GUN).lathe([[0.001, -0.12], [r * 0.5, -0.12], [r * 0.98, 0]], 28);
    if (tint) { k.use('glow', tint).torus(r + 0.17, 0.05, 40, 6); for (let i = 0; i < 4; i++) k.at(v3(), ry((i * P) / 2), () => k.use('metal', BRASS).box(v3(0, 0, r + 0.16), v3(0.09, 0.14, 0.14), 0.03)); }
  });
  return k;
}
export function lens() { const k = new Kit(); k.at(v3(), rx(P / 2), () => { k.use('metal', BRASS).torus(1.25, 0.2, 36, 10); k.torus(0.72, 0.07, 28, 8); k.use('glass', [0.3, 0.25, 0.1]).lathe([[1.2, 0.05], [0.8, 0.25], [0.001, 0.36]], 28); }); return k; }
export function ring() { const k = new Kit(); k.at(v3(), rx(P / 2), () => { k.use('glow', [0.2, 0.95, 1]).torus(3.7, 0.07, 56, 6); k.use('metal', STEEL); for (let i = 0; i < 8; i++) k.at(v3(), ry((i / 8) * P * 2), () => k.box(v3(0, 0, 3.75), v3(0.28, 0.24, 0.13), 0.04)); }); return k; }
export function registry() {
  const k = new Kit(); k.use('paint', [0.3, 0.16, 0.08]).box(v3(0, -1.5, 0), v3(0.9, 1.6, 0.5), 0.06); k.use('metal', BRASS).box(v3(0, 0.15, 0), v3(1.1, 0.08, 0.7), 0.03);
  k.at(v3(0, 0.5, 0), rx(-0.55), () => { k.use('paint', [0.5, 0.08, 0.1]).box(v3(0, 0, 0), v3(0.95, 0.65, 0.06), 0.03); k.use('glow', [0.6, 1, 0.9]).box(v3(-0.45, 0, 0.09), v3(0.4, 0.55, 0.02), 0.01).box(v3(0.45, 0, 0.09), v3(0.4, 0.55, 0.02), 0.01); }); return k;
}
/** Cockpit in camera space: the pilot looks along -Z. Screens are separate quads. */
export function cockpit() {
  const k = new Kit(); k.uvs = 1.1;
  k.use('paint', [0.13, 0.15, 0.18]);
  // dashboard shell
  k.box(v3(0, -0.68, -0.86), v3(1.3, 0.1, 0.26), 0.03, rx(0.25)); k.box(v3(0, -0.5, -1.1), v3(0.95, 0.12, 0.05), 0.03, rx(-0.35));
  for (const s of [-1, 1]) {
    k.use('paint', [0.13, 0.15, 0.18]).box(v3(s * 0.56, -0.44, -0.98), v3(0.23, 0.12, 0.03), 0.02, ry(-s * 0.32).mul(rx(-0.42)));
    // canopy struts
    k.use('paint', [0.16, 0.18, 0.21]).cyl(v3(s * 1.2, -0.1, -1.0), v3(s * 0.78, 0.68, -1.1), 0.032, 0.026, 8); k.cyl(v3(s * 0.78, 0.68, -1.1), v3(0, 0.8, -1.15), 0.026, 0.026, 8);
    k.use('paint', ORANGE).cyl(v3(s * 1.116, 0.056, -1.02), v3(s * 1.074, 0.134, -1.03), 0.036, 0.036, 10); k.use('paint', WHITE).cyl(v3(s * 1.137, 0.017, -1.015), v3(s * 1.116, 0.056, -1.02), 0.036, 0.036, 10).cyl(v3(s * 1.074, 0.134, -1.03), v3(s * 1.053, 0.173, -1.035), 0.036, 0.036, 10);
    k.use('metal', BRASS).box(v3(s * 0.315, -0.36, -0.96), v3(0.012, 0.012, 0.012), 0.004); for (let i = 0; i < 4; i++) k.use(i % 2 ? 'metal' : 'glow', i % 2 ? STEEL : i ? [0.2, 1, 0.5] : [1, 0.6, 0.1]).box(v3(s * (0.31 + i * 0.012), -0.5 - i * 0.03, -0.94), v3(0.009, 0.009, 0.012), 0.003);
  }
  k.use('paint', [0.13, 0.15, 0.18]).box(v3(0, -0.4, -0.98), v3(0.28, 0.12, 0.03), 0.02, rx(-0.5));
  // nose of the ship and the lifebuoy hull
  k.use('paint', WHITE).at(v3(0, -0.98, -0.6), undefined, () => k.torus(1.55, 0.2, 40, 10, (t) => ((t * 6 + 0.25) % 2 < 0.8 ? ORANGE : WHITE), P * 0.62, P * 1.38));
  void BLACK; return k;
}
