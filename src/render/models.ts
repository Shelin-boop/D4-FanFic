import { Quat, v3 } from '../core/math';
import { circle, rivets, tube } from './foe-models';
import { Kit, Rgb } from './kit';

// Original designs, assembled from primitives.
const ORANGE: Rgb = [0.93, 0.36, 0.1], WHITE: Rgb = [0.92, 0.9, 0.85], STEEL: Rgb = [0.55, 0.57, 0.6], GUN: Rgb = [0.24, 0.25, 0.28], BRASS: Rgb = [0.82, 0.62, 0.3], NAVY: Rgb = [0.1, 0.16, 0.25];
const WINE: Rgb = [0.45, 0.07, 0.11], GREEN: Rgb = [0.2, 0.42, 0.16], STRAW: Rgb = [0.82, 0.66, 0.34], LEATHER: Rgb = [0.4, 0.2, 0.1], BLACK: Rgb = [0.06, 0.06, 0.07], GOLD: Rgb = [0.95, 0.72, 0.32], ROPE: Rgb = [0.75, 0.64, 0.42];
const rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a), P = Math.PI;

/** The Tern: a rescue tug built into a lifebuoy. Three thruster pods are separate so that they can swivel. */
export function tern() {
  const k = new Kit(); k.uvs = 0.34;
  // the lifebuoy: canvas over cork, straps, and a rope that hangs in eight loops
  k.use('cloth', WHITE).torus(1.5, 0.3, 80, 18, (t) => ((t * 8 + 0.25) % 2 < 0.8 ? ORANGE : WHITE));
  for (let i = 0; i < 8; i++) k.at(v3(), ry((i / 8) * P * 2 + 0.05), () => { k.at(v3(0, 0, 1.5), rx(P / 2).mul(rz(P / 2)), () => { k.use('enamel', NAVY).torus(0.302, 0.028, 26, 6); k.push(v3(0, 0, 0.055)).torus(0.3, 0.014, 26, 5); k.pop(); }); k.use('metal', BRASS).at(v3(0, 0, 1.835), undefined, () => k.torus(0.05, 0.014, 14, 6)); });
  k.use('cloth', ROPE); for (let i = 0; i < 8; i++) { const a = (i / 8) * P * 2 + 0.05, b = ((i + 1) / 8) * P * 2 + 0.05, pts = Array.from({ length: 7 }, (_, j) => { const t = j / 6, w = a + (b - a) * t, r = 1.84 + Math.sin(t * P) * 0.05; return v3(Math.sin(w) * r, -Math.sin(t * P) * 0.17, Math.cos(w) * r); }); tube(k, pts, 0.022, 6); }
  // hull through the middle
  k.at(v3(0, 0.05, 0), rx(-P / 2), () => { k.use('paint', WHITE).lathe([[0.02, -1.55], [0.3, -1.5], [0.48, -1.1], [0.55, -0.3], [0.56, 0.35], [0.46, 0.95]], 32); k.use('paint', ORANGE).lathe([[0.46, 0.95], [0.4, 1.12]], 32); k.use('paint', WHITE).lathe([[0.4, 1.12], [0.26, 1.45], [0.05, 1.72]], 32); k.use('metal', STEEL); for (const [r, y] of [[0.563, 0.36], [0.553, -0.28], [0.468, 0.94]]) k.at(v3(0, y, 0), undefined, () => k.torus(r, 0.012, 36, 5)); });
  k.use('paint', NAVY).box(v3(0, -0.36, 0.05), v3(0.36, 0.16, 1.15), 0.07); k.use('metal', GUN); for (let i = 0; i < 5; i++) for (const e of [-1, 1]) k.box(v3(e * 0.362, -0.34, -0.55 + i * 0.1), v3(0.012, 0.075, 0.022), 0.006);
  k.use('metal', STEEL); rivets(k, [-1, 1].flatMap((e) => Array.from({ length: 9 }, (_, i) => v3(e * 0.36, -0.225, 0.02 + i * 0.13))), 0.014);
  // tail fin with a stripe, mast, and a small light on top
  k.use('paint', ORANGE).box(v3(0, 0.55, 0.85), v3(0.05, 0.36, 0.42), 0.03, rx(0.35)); k.use('paint', WHITE).box(v3(0, 0.63, 0.88), v3(0.054, 0.06, 0.36), 0.02, rx(0.35)); k.use('metal', STEEL).cyl(v3(0, 0.86, 0.98), v3(0, 1.22, 1.08), 0.013, 0.008, 7); k.use('glow', [1, 0.12, 0.05]).ball(v3(0, 1.235, 1.084), v3(0.026, 0.026, 0.026), 8, 6);
  // canopy: glass with a frame, the seat and the dashboard inside
  k.use('hide', [0.32, 0.15, 0.07]).box(v3(0, 0.3, -0.18), v3(0.2, 0.19, 0.045), 0.03, rx(0.18)).box(v3(0, 0.16, -0.36), v3(0.2, 0.05, 0.17), 0.03); k.use('enamel', GUN).box(v3(0, 0.29, -0.84), v3(0.23, 0.06, 0.08), 0.03); k.use('glow', [0.25, 0.85, 0.75]).box(v3(0, 0.345, -0.79), v3(0.16, 0.035, 0.008), 0.004, rx(-0.5));
  k.use('glass', [0.1, 0.2, 0.26]).ball(v3(0, 0.34, -0.55), v3(0.4, 0.36, 0.72), 28, 14, -0.2, 1); k.use('metal', STEEL); for (const z of [-0.95, -0.55, -0.15]) { const w = Math.sqrt(1 - ((z + 0.55) / 0.72) ** 2); tube(k, Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * P; return v3(Math.cos(a) * 0.405 * w, 0.34 + Math.sin(a) * 0.365 * w, z); }), 0.015, 6); } tube(k, Array.from({ length: 11 }, (_, i) => { const a = 0.12 + (i / 10) * (P - 0.24); return v3(0, 0.34 + Math.sin(a) * 0.365, -0.55 - Math.cos(a) * 0.728); }), 0.013, 6);
  k.use('metal', BRASS).at(v3(0, 0.3, -0.55), undefined, () => k.torus(0.41, 0.02, 30, 6), v3(1, 1, 1.8));
  // struts to the ring, two Cutter barrels with cooling holes
  for (const e of [-1, 1]) {
    k.use('metal', GUN).cyl(v3(e * 0.45, 0, 0.1), v3(e * 1.3, 0, 0.1), 0.12, 0.1, 16); k.use('metal', BRASS).at(v3(e * 0.62, 0, 0.1), rz(P / 2), () => k.torus(0.125, 0.022, 18, 6)); k.use('enamel', BLACK); tube(k, [v3(e * 0.5, 0.12, 0.28), v3(e * 0.8, 0.17, 0.26), v3(e * 1.2, 0.14, 0.2)], 0.026, 7);
    k.use('paint', NAVY).box(v3(e * 0.95, -0.33, 0.12), v3(0.13, 0.12, 0.34), 0.05); k.use('metal', GUN).cyl(v3(e * 0.95, -0.33, -0.2), v3(e * 0.95, -0.33, -1.35), 0.075, 0.062, 14); k.use('metal', STEEL); for (let i = 0; i < 4; i++) k.at(v3(e * 0.95, -0.33, -0.42 - i * 0.2), rx(P / 2), () => k.torus(0.082, 0.016, 16, 5)); k.use('metal', GUN).cyl(v3(e * 0.95, -0.33, -1.28), v3(e * 0.95, -0.33, -1.44), 0.105, 0.1, 14, false).cyl(v3(e * 0.95, -0.33, -1.3), v3(e * 0.95, -0.33, -1.31), 0.1, 0.1, 14); k.use('glow', [0.2, 0.9, 0.75]).cyl(v3(e * 0.95, -0.33, -1.36), v3(e * 0.95, -0.33, -1.37), 0.045, 0.045, 10); k.use('metal', STEEL).cyl(v3(e * 0.95, -0.21, 0.1), v3(e * 0.95, -0.02, 0.1), 0.05, 0.05, 10);
    // head lamps in brass rings, grab rails
    k.use('metal', BRASS).at(v3(e * 0.3, -0.12, -1.4), rx(P / 2), () => { k.torus(0.095, 0.02, 20, 6); }); k.use('metal', GUN).cyl(v3(e * 0.3, -0.12, -1.18), v3(e * 0.3, -0.12, -1.4), 0.075, 0.095, 16); k.use('glow', [1, 0.85, 0.6]).ball(v3(e * 0.3, -0.12, -1.4), v3(0.072, 0.072, 0.03), 14, 6); k.use('metal', BRASS); tube(k, [v3(e * 0.52, 0.22, -0.1), v3(e * 0.6, 0.24, -0.1), v3(e * 0.6, 0.24, 0.55), v3(e * 0.52, 0.22, 0.55)], 0.014, 6);
  }
  k.use('metal', GUN).cyl(v3(0, 0, 0.9), v3(0, 0, 1.4), 0.12, 0.12, 14);
  // Gauss gun under the nose: rails and coils
  k.use('metal', GUN).box(v3(0, -0.58, -0.45), v3(0.13, 0.11, 0.95), 0.03); k.use('metal', STEEL).box(v3(0, -0.465, -0.6), v3(0.03, 0.012, 0.8), 0.005); k.use('metal', [0.78, 0.4, 0.2]); for (let i = 0; i < 6; i++) k.at(v3(0, -0.58, -1.25 + i * 0.24), rx(P / 2), () => { for (const y of [-0.035, 0, 0.035]) { k.push(v3(0, y, 0)); k.torus(0.15, 0.02, 20, 6); k.pop(); } });
  k.use('glow', [0.35, 0.75, 1]).box(v3(0, -0.58, -1.4), v3(0.05, 0.05, 0.03), 0.01); k.use('glow', [1, 0.12, 0.05]).ball(v3(-1.82, 0.02, 0.35), v3(0.045, 0.045, 0.045), 8, 6); k.use('glow', [0.1, 1, 0.3]).ball(v3(1.82, 0.02, 0.35), v3(0.045, 0.045, 0.045), 8, 6);
  // tow hook
  k.use('metal', BRASS).at(v3(0, -0.45, 1.3), rz(P / 2), () => k.torus(0.14, 0.035, 20, 7, undefined, 0, 4.4)); k.use('metal', GUN).box(v3(0, -0.34, 1.2), v3(0.08, 0.07, 0.12), 0.03);
  return k;
}
export function ternPod() {
  const k = new Kit(); k.uvs = 0.5;
  k.at(v3(), rx(P / 2), () => { k.use('paint', NAVY).lathe([[0.05, -0.62], [0.2, -0.55], [0.29, -0.2], [0.29, 0.25], [0.24, 0.48]], 24); k.use('paint', ORANGE).lathe([[0.293, -0.02], [0.295, -0.01], [0.295, 0.09], [0.293, 0.1]], 24); k.use('metal', STEEL).lathe([[0.24, 0.48], [0.27, 0.56], [0.24, 0.6], [0.21, 0.56], [0.16, 0.42]], 24); k.use('glow', [0.35, 0.7, 1]).lathe([[0.19, 0.46], [0.001, 0.4]], 18); });
  for (let i = 0; i < 8; i++) k.at(v3(), rz((i / 8) * P * 2), () => k.use('metal', GUN).box(v3(0, 0.262, 0.38), v3(0.012, 0.022, 0.11), 0.004)); for (let i = 0; i < 3; i++) k.at(v3(0, 0, 0.5), rz((i / 3) * P * 2), () => k.use('metal', GUN).box(v3(0, 0.1, 0), v3(0.011, 0.1, 0.03), 0.004));
  k.use('metal', BRASS).at(v3(), rx(P / 2), () => k.torus(0.3, 0.025, 26, 7)); k.use('metal', STEEL).box(v3(0, 0.29, -0.2), v3(0.05, 0.03, 0.1), 0.012);
  return k;
}

/** A porter: felt jacket, brass, a moustache, and hands made for carrying trunks. boss: the Head Porter, in navy with gold. */
export function porter(boss = false) {
  const k = new Kit(), c = boss ? NAVY : WINE, trim = boss ? GOLD : BRASS; k.uvs = 0.5;
  // jacket: seam, two rows of buttons, belt with buckle, pockets, collar
  k.use('cloth', c).lathe([[0.25, -1.05], [0.62, -0.95], [0.78, -0.62], [0.82, -0.4], [0.86, 0.15], [0.8, 0.42], [0.7, 0.62], [0.5, 0.74], [0.34, 0.8]], 36);
  k.use('metal', trim); for (let i = 0; i < 4; i++) for (const e of [-1, 1]) k.ball(v3(e * (0.21 - i * 0.012), 0.42 - i * 0.24, [-0.79, -0.845, -0.835, -0.825][i]), v3(0.05, 0.05, 0.035), 12, 7);
  k.use('cloth', boss ? GOLD : [0.3, 0.04, 0.07]); tube(k, [v3(0, 0.66, -0.68), v3(0, 0.4, -0.805), v3(0, 0.1, -0.868), v3(0, -0.35, -0.838)], 0.018, 6);
  k.use('hide', BLACK).at(v3(0, -0.5, 0), undefined, () => k.lathe([[0.79, -0.07], [0.83, -0.06], [0.84, 0.06], [0.815, 0.07]], 36)); k.use('metal', trim).box(v3(0, -0.5, -0.835), v3(0.12, 0.085, 0.02), 0.015); k.use('hide', BLACK).box(v3(0, -0.5, -0.85), v3(0.075, 0.045, 0.012), 0.008); k.use('metal', trim).box(v3(0.03, -0.5, -0.86), v3(0.055, 0.01, 0.01), 0.004);
  for (const e of [-1, 1]) k.at(v3(e * 0.42, -0.2, -0.735), ry(-e * 0.52), () => { k.use('cloth', c).box(v3(), v3(0.13, 0.1, 0.03), 0.02); k.box(v3(0, 0.085, -0.012), v3(0.14, 0.035, 0.03), 0.015); k.use('metal', trim).ball(v3(0, 0.08, -0.045), v3(0.02, 0.02, 0.012), 8, 5); });
  k.at(v3(-0.45, 0.3, -0.66), ry(0.6).mul(rx(-0.12)), () => { k.use('metal', trim).box(v3(), v3(0.13, 0.055, 0.014), 0.012); k.use('enamel', BLACK); for (const x of [-0.07, -0.02, 0.03, 0.08]) k.box(v3(x, 0, -0.014), v3(0.012, 0.024, 0.004), 0.002); });
  k.use('cloth', boss ? GOLD : c).at(v3(0, 0.79, 0), undefined, () => k.lathe([[0.33, -0.03], [0.39, 0.02], [0.37, 0.09], [0.31, 0.08]], 28, P + 0.2, P * 3 - 0.2));
  // head: enamel, brow over the lamp, ears, moustache
  k.use('enamel', [0.86, 0.82, 0.72]).lathe([[0.3, 0.78], [0.4, 0.86], [0.44, 0.98], [0.44, 1.14], [0.4, 1.26]], 30); k.use('metal', GUN).box(v3(0, 1.06, -0.405), v3(0.31, 0.1, 0.06), 0.045); k.use('metal', trim).box(v3(0, 1.165, -0.42), v3(0.33, 0.02, 0.075), 0.015, rx(0.22)); k.use('glow', boss ? [1, 0.18, 0.08] : [1, 0.62, 0.15]).box(v3(0, 1.06, -0.45), v3(0.25, 0.05, 0.035), 0.03); k.use('glass', [0.2, 0.12, 0.04]).box(v3(0, 1.06, -0.47), v3(0.28, 0.075, 0.03), 0.028);
  for (const e of [-1, 1]) { k.use('metal', trim).cyl(v3(e * 0.42, 1.04, 0), v3(e * 0.5, 1.04, 0), 0.1, 0.085, 18); k.use('metal', GUN).cyl(v3(e * 0.5, 1.04, 0), v3(e * 0.51, 1.04, 0), 0.055, 0.055, 12); k.use('hide', boss ? [0.8, 0.8, 0.78] : BLACK); for (const [x, y, z, r] of [[0.05, 0.9, -0.45, 0.05], [0.12, 0.885, -0.45, 0.048], [0.19, 0.89, -0.43, 0.04], [0.25, 0.915, -0.4, 0.03], [0.29, 0.95, -0.37, 0.02]]) k.ball(v3(e * x, y, z), v3(r * 1.25, r, r), 10, 6); }
  // pillbox hat with braid, badge and chin strap
  k.use('cloth', c).lathe([[0.44, 1.24], [0.47, 1.28], [0.46, 1.5], [0.43, 1.545], [0.001, 1.56]], 34); k.use('metal', trim); k.at(v3(0, 1.3, 0), undefined, () => k.torus(0.468, 0.026, 36, 7)); k.at(v3(0, 1.505, 0), undefined, () => k.torus(0.452, 0.014, 36, 6)); k.ball(v3(0, 1.57, 0), v3(0.05, 0.035, 0.05), 12, 6); k.at(v3(0, 1.41, -0.465), rx(P / 2), () => k.lathe([[0.075, 0], [0.07, 0.015], [0.001, 0.025]], 8)); k.use('hide', BLACK); for (const e of [-1, 1]) tube(k, [v3(e * 0.455, 1.26, -0.05), v3(e * 0.45, 1.0, -0.16), v3(e * 0.33, 0.82, -0.3)], 0.014, 5);
  // shoulders with fringes, sleeves with cuffs, white gloves
  for (const e of [-1, 1]) {
    k.use('cloth', c).ball(v3(e * 0.84, 0.36, 0), v3(boss ? 0.32 : 0.27, 0.24, 0.29), 18, 10); k.use('metal', trim).at(v3(e * 0.88, 0.53, 0), rz(-e * 0.3), () => { k.lathe([[0.001, 0.03], [0.2, 0.025], [boss ? 0.29 : 0.24, 0], [0.2, -0.015]], 24); const n = boss ? 18 : 12; for (let i = 0; i < n; i++) { const a = (i / n) * P * 2; if (Math.sin(a) * e < -0.3) continue; const r = boss ? 0.27 : 0.225; k.cyl(v3(Math.sin(a) * r, 0, Math.cos(a) * r), v3(Math.sin(a) * (r + 0.02), -0.1, Math.cos(a) * (r + 0.02)), 0.014, 0.012, 5); } });
    k.use('cloth', c); tube(k, [v3(e * 0.92, 0.3, 0), v3(e * 1.05, 0, -0.25), v3(e * 1.02, -0.16, -0.6)], 0.145, 14); k.use('metal', trim).at(v3(e * 1.0, -0.175, -0.65), Quat.look(v3(-e * 0.25, -0.2, -0.95).norm()).mul(rx(P / 2)), () => { k.torus(0.145, 0.026, 20, 6); });
    k.use('metal', STEEL).cyl(v3(e * 1.02, -0.16, -0.6), v3(e * 0.86, -0.26, -1.0), 0.085, 0.075, 12); k.use('cloth', WHITE).ball(v3(e * 0.8, -0.29, -1.12), v3(0.13, 0.08, 0.15), 14, 8); for (let i = 0; i < 3; i++) tube(k, [v3(e * (0.86 - i * 0.075), -0.29, -1.2), v3(e * (0.84 - i * 0.075), -0.31, -1.33), v3(e * (0.8 - i * 0.07), -0.36, -1.38)], 0.034, 7); tube(k, [v3(e * 0.7, -0.27, -1.06), v3(e * 0.62, -0.25, -1.16), v3(e * 0.6, -0.27, -1.25)], 0.034, 7);
  }
  // hover skirt with a rubber lip, bolts, and the motor on the back
  k.use('metal', GUN).lathe([[0.52, -1.38], [0.74, -1.24], [0.7, -1.08], [0.62, -0.98]], 34); k.use('enamel', BLACK).at(v3(0, -1.25, 0), undefined, () => k.torus(0.74, 0.045, 36, 8)); k.use('metal', trim); rivets(k, circle(14, 0.69, -1.06), 0.022); k.use('glow', boss ? [1, 0.3, 0.1] : [1, 0.55, 0.2]).lathe([[0.001, -1.32], [0.5, -1.36]].reverse() as [number, number][], 26);
  k.use('metal', GUN).box(v3(0, 0.05, 0.86), v3(0.3, 0.32, 0.16), 0.07); k.use('metal', STEEL); for (let i = 0; i < 5; i++) k.box(v3(0, -0.14 + i * 0.08, 1.02), v3(0.21, 0.018, 0.03), 0.008); for (const e of [-1, 1]) { k.use('metal', trim); tube(k, [v3(e * 0.2, 0.35, 0.92), v3(e * 0.24, 0.62, 1.0), v3(e * 0.24, 0.74, 1.08)], 0.05, 10); k.use('hide', LEATHER); tube(k, [v3(e * 0.3, 0.25, 0.82), v3(e * 0.52, 0.55, 0.45), v3(e * 0.5, 0.66, 0)], 0.035, 6); }
  k.use('glow', [1, 0.5, 0.15]).ball(v3(0, 0.3, 1.03), v3(0.05, 0.05, 0.03), 10, 6);
  if (boss) { k.use('metal', GOLD); for (const e of [-1, 1]) { k.cyl(v3(e * 0.2, 1.5, 0), v3(e * 0.32, 2.05, 0.05), 0.035, 0.02, 8); k.ball(v3(e * 0.32, 2.08, 0.05), v3(0.07, 0.07, 0.07), 10, 7); } k.use('cloth', [0.62, 0.05, 0.08]); tube(k, [v3(0.62, 0.62, -0.38), v3(0.3, 0.3, -0.82), v3(-0.15, -0.1, -0.87), v3(-0.55, -0.42, -0.64)], 0.055, 7); k.use('metal', GOLD).at(v3(0.36, 0.12, -0.83), rx(P / 2).mul(ry(0.2)), () => { k.lathe([[0.1, 0], [0.095, 0.02], [0.05, 0.03], [0.001, 0.045]], 10); }); }
  return k;
}
export function trunk() { // unit: half size 1.25 x 1.35 x 0.4
  const k = new Kit(); k.uvs = 0.5;
  k.use('hide', LEATHER).box(v3(0, -0.12, 0), v3(1.25, 1.22, 0.4), 0.08).box(v3(0, 1.22, 0), v3(1.25, 0.115, 0.4), 0.06); k.use('metal', GUN).box(v3(0, 1.1, 0), v3(1.225, 0.02, 0.385), 0.008);
  k.use('hide', [0.2, 0.09, 0.04]); for (const e of [-0.6, 0.6]) { k.box(v3(e, 0, 0), v3(0.11, 1.38, 0.43), 0.03); k.use('metal', BRASS).box(v3(e, 0.62, -0.44), v3(0.15, 0.1, 0.016), 0.012); k.use('hide', [0.14, 0.06, 0.03]).box(v3(e, 0.62, -0.452), v3(0.09, 0.055, 0.012), 0.008); k.use('metal', BRASS).box(v3(e, 0.62, -0.466), v3(0.012, 0.075, 0.008), 0.004); k.use('hide', [0.2, 0.09, 0.04]); }
  k.use('metal', BRASS); for (const x of [-1, 1]) for (const y of [-1, 1]) { k.box(v3(x * 1.13, y * 1.23, 0), v3(0.16, 0.16, 0.44), 0.05); for (const z of [-1, 1]) rivets(k, [v3(x * 1.05, y * 1.15, z * 0.44), v3(x * 1.2, y * 1.15, z * 0.44), v3(x * 1.05, y * 1.3, z * 0.44)], 0.022); }
  rivets(k, [-1, 1].flatMap((e) => Array.from({ length: 9 }, (_, i) => v3(e * 1.2, -0.95 + i * 0.22, -0.4))), 0.016);
  k.box(v3(0, 1.08, -0.43), v3(0.2, 0.16, 0.035), 0.02); k.use('metal', GUN).cyl(v3(0, 1.04, -0.46), v3(0, 1.04, -0.475), 0.03, 0.03, 10); k.use('hide', [0.14, 0.06, 0.03]); tube(k, [v3(-0.28, 1.36, 0), v3(-0.22, 1.5, 0), v3(0, 1.55, 0), v3(0.22, 1.5, 0), v3(0.28, 1.36, 0)], 0.045, 9); k.use('metal', BRASS); for (const e of [-1, 1]) k.at(v3(e * 0.28, 1.36, 0), rx(P / 2), () => k.torus(0.06, 0.02, 14, 6));
  // labels of places nobody has been to for a while
  for (const [x, y, c, a, r] of [[-0.95, 0.3, [0.1, 0.5, 0.52], 0.2, 0], [0.9, -0.6, [0.85, 0.7, 0.2], -0.3, 1], [0.12, -0.75, [0.85, 0.85, 0.8], 0.1, 0], [-0.1, 0.28, [0.75, 0.2, 0.15], -0.15, 1], [0.95, 0.35, [0.2, 0.3, 0.55], 0.24, 0]] as [number, number, Rgb, number, number][]) k.at(v3(x, y, -0.405), rz(a), () => {
    if (r) { k.at(v3(), rx(-P / 2), () => { k.use('enamel', c).lathe([[0.17, 0], [0.168, 0.008], [0.001, 0.009]], 24); k.use('enamel', WHITE).lathe([[0.12, 0.009], [0.118, 0.012], [0.09, 0.012], [0.088, 0.009]], 24); }); } else { k.use('enamel', WHITE).box(v3(), v3(0.2, 0.14, 0.006), 0.003); k.use('enamel', c).box(v3(0, 0.02, -0.006), v3(0.175, 0.085, 0.004), 0.002).box(v3(0, -0.1, -0.006), v3(0.13, 0.012, 0.004), 0.002); }
  });
  return k;
}
/** A gardener: green beetle shell, straw hat, leaves for wings and a watering can for a gun. */
export function gardener() {
  const k = new Kit(); k.uvs = 0.6;
  k.at(v3(0, 0, 0.1), rx(-P / 2), () => { k.use('enamel', GREEN).lathe([[0.02, -1.15], [0.22, -1.0], [0.36, -0.68], [0.42, -0.5]], 28); k.lathe([[0.44, -0.5], [0.52, -0.2], [0.53, 0.05], [0.47, 0.3]], 28); k.use('enamel', [0.26, 0.5, 0.2]).lathe([[0.45, 0.28], [0.44, 0.45], [0.3, 0.7], [0.14, 0.86], [0.04, 0.92]], 28); k.use('metal', BRASS); for (const [r, y] of [[0.44, -0.5], [0.475, 0.29], [0.24, -0.96]]) k.at(v3(0, y, 0), undefined, () => k.torus(r, 0.022, 30, 6)); });
  // seam of the shell and dots, apron pocket with seeds
  k.use('metal', GUN).box(v3(0, 0.5, 0.05), v3(0.012, 0.02, 0.36), 0.008); k.use('enamel', [0.08, 0.2, 0.08]); for (const [x, z, r] of [[0.24, -0.1, 0.07], [0.3, 0.22, 0.055], [0.18, 0.36, 0.045]]) for (const e of [-1, 1]) { const y = Math.sqrt(Math.max(0, 0.27 - x * x)); k.ball(v3(e * x, y - 0.005, z), v3(r, 0.02, r), 12, 5); }
  // face: two eyes behind goggles, leather strap
  k.use('metal', GUN).ball(v3(0, 0.05, -0.62), v3(0.34, 0.3, 0.34), 22, 12); for (const e of [-1, 1]) { k.use('metal', BRASS).at(v3(e * 0.15, 0.1, -0.9), rx(P / 2).mul(rz(e * 0.12)), () => { k.lathe([[0.1, -0.09], [0.125, -0.04], [0.125, 0.04], [0.105, 0.055], [0.095, 0.03]], 20); }); k.use('glow', [0.6, 1, 0.15]).ball(v3(e * 0.15, 0.1, -0.925), v3(0.085, 0.085, 0.03), 14, 6); k.use('glass', [0.1, 0.16, 0.05]).ball(v3(e * 0.15, 0.1, -0.93), v3(0.1, 0.1, 0.045), 14, 6); k.use('hide', LEATHER); tube(k, [v3(e * 0.26, 0.12, -0.84), v3(e * 0.35, 0.14, -0.62), v3(e * 0.28, 0.16, -0.38)], 0.026, 6); }
  // straw hat with a ribbon, a daisy, frayed rim
  k.at(v3(0, 0.34, -0.5), rx(-0.18), () => {
    k.use('cloth', STRAW).lathe([[0.72, -0.02], [0.735, 0.0], [0.7, 0.04], [0.5, 0.05], [0.36, 0.07], [0.34, 0.12], [0.32, 0.26], [0.2, 0.32], [0.001, 0.33]], 36); k.lathe([[0.001, 0.02], [0.72, -0.02]].reverse() as [number, number][], 36); for (const r of [0.44, 0.54, 0.64]) k.at(v3(0, 0.052 - (r - 0.44) * 0.03, 0), undefined, () => k.torus(r, 0.009, 36, 4)); for (let i = 0; i < 16; i++) { const a = i * 2.4; k.cyl(v3(Math.sin(a) * 0.71, 0, Math.cos(a) * 0.71), v3(Math.sin(a + 0.05) * 0.79, 0.01 + (i % 3) * 0.012, Math.cos(a + 0.05) * 0.79), 0.007, 0.003, 4); }
    k.use('cloth', WINE).at(v3(0, 0.12, 0), undefined, () => k.lathe([[0.345, -0.035], [0.35, -0.02], [0.342, 0.03], [0.335, 0.035]], 34)); k.at(v3(-0.27, 0.13, -0.24), ry(0.85).mul(rx(-P / 2 + 0.25)), () => { k.use('enamel', WHITE); for (let i = 0; i < 9; i++) k.at(v3(), ry((i / 9) * P * 2), () => k.ball(v3(0, 0, 0.07), v3(0.022, 0.008, 0.045), 8, 4)); k.use('enamel', [0.95, 0.7, 0.1]).ball(v3(0, 0.008, 0), v3(0.035, 0.02, 0.035), 10, 5); });
  });
  // leaf wings with veins
  for (const e of [-1, 1]) for (const f of [-1, 1]) k.at(v3(e * 0.38, 0.05, 0.2 + f * 0.28), ry(e * (f > 0 ? -0.55 : 0.25)).mul(rz(e * (0.28 - f * 0.1))), () => {
    k.use('cloth', f > 0 ? [0.28, 0.55, 0.2] : [0.2, 0.45, 0.16]); k.push(v3(), rx(P / 2)); const o: [number, number][] = [[0, -0.05], [0.3, -0.19], [0.6, -0.26], [0.95, -0.21], [1.25, -0.08], [1.42, 0.06], [1.08, 0.17], [0.7, 0.22], [0.32, 0.18], [0, 0.08]]; k.plate(e > 0 ? o : (o.map(([x, y]) => [-x, y]).reverse() as [number, number][]), 0.016); k.pop();
    k.use('metal', BRASS).cyl(v3(0, 0.016, 0), v3(e * 1.32, 0.016, 0), 0.03, 0.01, 7); k.use('cloth', [0.42, 0.66, 0.28]); for (let i = 0; i < 5; i++) for (const g of [-1, 1]) k.cyl(v3(e * (0.2 + i * 0.22), 0.02, 0), v3(e * (0.34 + i * 0.22), 0.02, g * (0.16 - Math.abs(i - 1.8) * 0.022)), 0.01, 0.004, 4);
  });
  // the watering can: tank, spout, brass rose with holes
  k.use('metal', STEEL).cyl(v3(0, -0.4, 0.1), v3(0, -0.34, -0.9), 0.075, 0.055, 14).cyl(v3(0, -0.34, -0.9), v3(0, -0.3, -1.05), 0.06, 0.16, 20); k.use('metal', BRASS).at(v3(0, -0.297, -1.06), rx(-P / 2 - 0.25), () => { k.lathe([[0.165, -0.02], [0.17, 0.0], [0.12, 0.03], [0.001, 0.045]], 22); k.use('enamel', BLACK); for (const [r, n] of [[0.05, 5], [0.11, 10]] as [number, number][]) for (const q of circle(n, r, 0.034 - r * 0.06)) k.ball(q, v3(0.011, 0.006, 0.011), 6, 3); });
  k.use('metal', STEEL).at(v3(0, -0.45, 0.28), undefined, () => { k.lathe([[0.001, -0.2], [0.2, -0.2], [0.22, -0.17], [0.2, 0.14], [0.17, 0.17], [0.001, 0.18]], 26); k.use('metal', BRASS); for (const y of [-0.12, 0.1]) k.at(v3(0, y, 0), undefined, () => k.torus(0.212, 0.012, 28, 5)); tube(k, [v3(0, 0.1, 0.18), v3(0, 0.14, 0.34), v3(0, -0.02, 0.38), v3(0, -0.14, 0.2)], 0.018, 7); });
  k.use('metal', GUN).at(v3(0, 0, 1.0), rx(P / 2), () => k.torus(0.14, 0.05, 20, 8)); k.use('glow', [0.6, 1, 0.3]).ball(v3(0, 0, 1.02), v3(0.1, 0.1, 0.05), 12, 6);
  return k;
}
export function shears() { const k = new Kit(); k.use('metal', STEEL).plate([[-0.05, 0], [0.05, 0], [0.13, 0.35], [0.1, 0.7], [0.03, 1.0], [0, 1.02], [-0.03, 0.4]], 0.018); k.use('metal', [0.8, 0.82, 0.85]).plate([[0.045, 0.05], [0.13, 0.35], [0.1, 0.7], [0.03, 1.0], [0.05, 0.6], [0.06, 0.3]], 0.021); k.use('metal', BRASS).cyl(v3(0, 0.0, -0.035), v3(0, 0.0, 0.035), 0.04, 0.04, 14); k.use('hide', ORANGE).cyl(v3(0, -0.04, 0), v3(-0.08, -0.35, 0), 0.05, 0.04, 12); k.ball(v3(-0.08, -0.36, 0), v3(0.05, 0.05, 0.05), 10, 6); return k; }

export function hound() {
  const k = new Kit(); k.uvs = 0.8;
  k.at(v3(), rx(-P / 2), () => { k.use('enamel', WHITE).lathe([[0.1, -0.5], [0.12, -0.4], [0.12, 0.25]], 20); k.use('enamel', ORANGE).lathe([[0.122, 0.25], [0.115, 0.4], [0.08, 0.52]], 20); k.use('enamel', BLACK).lathe([[0.08, 0.52], [0.05, 0.57], [0.001, 0.59]], 16); k.use('metal', GUN).lathe([[0.05, -0.56], [0.1, -0.5]], 14); k.use('hide', [0.6, 0.06, 0.08]).at(v3(0, 0.12, 0), undefined, () => k.torus(0.122, 0.018, 24, 6)); });
  k.use('metal', BRASS).ball(v3(0, -0.15, -0.12), v3(0.03, 0.03, 0.012), 10, 5); k.use('glow', [1, 0.7, 0.2]); for (const e of [-1, 1]) k.ball(v3(e * 0.05, 0.075, -0.42), v3(0.018, 0.018, 0.018), 8, 5);
  for (let i = 0; i < 4; i++) k.at(v3(0, 0, 0.36), rz((i * P) / 2 + P / 4), () => k.use('enamel', NAVY).push(v3(0.1, 0, 0), rx(P / 2)).plate([[0, -0.12], [0.17, -0.04], [0.17, 0.1], [0, 0.12]], 0.012).pop());
  // ears
  k.use('cloth', NAVY); for (const e of [-1, 1]) k.at(v3(e * 0.07, 0.1, -0.22), rz(-e * 0.5), () => k.plate([[-0.045, 0], [0.045, 0], [0.03, 0.09], [0, 0.14], [-0.03, 0.09]], 0.015));
  return k;
}
export function pickup(kind: string) {
  const k = new Kit(); k.uvs = 0.6;
  if (kind === 'ammo') { // a case of slugs, lid open, tips up
    k.use('hide', [0.12, 0.2, 0.3]).box(v3(0, -0.06, 0), v3(0.62, 0.3, 0.42), 0.06); k.use('metal', BRASS); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box(v3(x * 0.57, -0.3, z * 0.37), v3(0.08, 0.09, 0.08), 0.025); k.box(v3(0, 0.22, 0), v3(0.65, 0.035, 0.45), 0.015); for (const e of [-1, 1]) { k.use('hide', LEATHER); tube(k, [v3(e * 0.64, 0.02, -0.16), v3(e * 0.73, -0.06, 0), v3(e * 0.64, 0.02, 0.16)], 0.028, 7); }
    for (let i = 0; i < 5; i++) for (const z of [-0.16, 0.16]) k.at(v3(-0.4 + i * 0.2, 0.22, z), undefined, () => { k.use('metal', [0.78, 0.4, 0.2]).lathe([[0.075, 0], [0.075, 0.14], [0.062, 0.17]], 14); k.use('metal', STEEL).lathe([[0.062, 0.17], [0.05, 0.3], [0.02, 0.38], [0.001, 0.39]], 14); }); k.use('glow', [0.35, 0.75, 1]).box(v3(0, -0.14, 0), v3(0.635, 0.03, 0.435), 0.01);
  }
  if (kind === 'hound') { for (const [x, y] of [[-0.22, -0.12], [0.22, -0.12], [0, 0.24]]) k.at(v3(x, y, 0), rx(-P / 2), () => { k.use('enamel', WHITE).lathe([[0.15, -0.6], [0.17, -0.5], [0.17, 0.35]], 20); k.use('enamel', ORANGE).lathe([[0.172, 0.35], [0.15, 0.52], [0.09, 0.68]], 20); k.use('enamel', BLACK).lathe([[0.09, 0.68], [0.05, 0.74], [0.001, 0.76]], 16); k.use('metal', GUN).lathe([[0.001, -0.62], [0.12, -0.64], [0.15, -0.6]], 16); }); k.use('hide', LEATHER); for (const z of [-0.12, 0.3]) k.at(v3(0, 0, z), rx(P / 2), () => k.torus(0.42, 0.045, 28, 6)); k.use('metal', BRASS).box(v3(0, 0.45, -0.12), v3(0.07, 0.03, 0.07), 0.015); k.use('glow', [1, 0.5, 0.15]).at(v3(0, 0, 0.09), rx(P / 2), () => k.torus(0.43, 0.024, 28, 6)); }
  if (kind === 'shield') { k.at(v3(), rx(P / 2), () => { k.use('cloth', WHITE).torus(0.55, 0.19, 44, 14, (t) => ((t * 8) % 2 < 1 ? ORANGE : WHITE)); }); k.use('cloth', ROPE); for (let i = 0; i < 4; i++) { const a = (i / 4) * P * 2 + P / 4, b = a + P / 2; tube(k, Array.from({ length: 6 }, (_, j) => { const w = a + (b - a) * (j / 5), r = 0.76 + Math.sin((j / 5) * P) * 0.06; return v3(Math.cos(w) * r, Math.sin(w) * r, 0); }), 0.018, 5); k.at(v3(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0), rz(a), () => k.torus(0.195, 0.022, 20, 5)); } k.use('glow', [0.4, 1, 0.7]).box(v3(), v3(0.24, 0.07, 0.05), 0.02).box(v3(), v3(0.07, 0.24, 0.05), 0.02); }
  if (kind === 'energy') { k.use('metal', GUN).lathe([[0.001, -0.62], [0.3, -0.62], [0.33, -0.58], [0.33, -0.42], [0.26, -0.36]], 26).lathe([[0.26, 0.36], [0.33, 0.42], [0.33, 0.58], [0.3, 0.62], [0.001, 0.62]], 26); k.use('metal', BRASS); for (let i = 0; i < 6; i++) { const a = (i / 6) * P * 2; k.cyl(v3(Math.sin(a) * 0.3, -0.42, Math.cos(a) * 0.3), v3(Math.sin(a) * 0.3, 0.42, Math.cos(a) * 0.3), 0.016, 0.016, 7); } for (const y of [-0.5, 0.5]) k.at(v3(0, y, 0), undefined, () => k.torus(0.332, 0.016, 30, 5)); k.use('metal', STEEL).cyl(v3(0, 0.62, 0), v3(0, 0.68, 0), 0.09, 0.07, 14); k.use('glow', [1, 0.85, 0.25]).lathe([[0.2, -0.38], [0.23, -0.2], [0.2, 0], [0.23, 0.2], [0.2, 0.38]], 24); }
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
