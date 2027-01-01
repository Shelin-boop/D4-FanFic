import { Quat, V3, v3 } from '../core/math';
import { Kit, Rgb } from './kit';

// Bellhop, Lifeguard and Night Manager. Same convention as models.ts: origin in the middle, looking along -Z, sizes in meters.
const STEEL: Rgb = [0.55, 0.57, 0.6], GUN: Rgb = [0.2, 0.21, 0.24], BRASS: Rgb = [0.82, 0.62, 0.3], GOLD: Rgb = [0.95, 0.72, 0.32], WINE: Rgb = [0.5, 0.06, 0.1], BLACK: Rgb = [0.045, 0.045, 0.055], WHITE: Rgb = [0.92, 0.9, 0.85];
const RED: Rgb = [0.78, 0.09, 0.07], WOOD: Rgb = [0.45, 0.27, 0.13], NIGHT: Rgb = [0.05, 0.07, 0.15], SILVER: Rgb = [0.78, 0.8, 0.84], ROPE: Rgb = [0.75, 0.64, 0.42];
const P = Math.PI, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
type Prof = [number, number][];

/** Round tube through a few points. */
export function tube(k: Kit, pts: V3[], r: number, seg = 8) { for (let i = 0; i < pts.length - 1; i++) { k.cyl(pts[i], pts[i + 1], r, r, seg, i === 0 || i === pts.length - 2); if (i) k.ball(pts[i], v3(r, r, r), seg, 5); } return k; }
export const rivets = (k: Kit, pts: V3[], r = 0.025) => { for (const p of pts) k.ball(p, v3(r, r, r), 6, 4); return k; };
/** Points on a circle around Y. */
export const circle = (n: number, r: number, y: number, a0 = 0, a1 = P * 2) => Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return v3(Math.sin(a) * r, y, Math.cos(a) * r); });

/* ---------------------------------------------------------------- Bellhop */
/** A reception bell in a red jacket. Two fans on its shoulders carry it. About 1.5 m wide. */
export function bellhop() {
  const k = new Kit(); k.uvs = 0.6;
  // jacket with two rows of buttons, piping and a belt
  k.use('cloth', WINE).lathe([[0.1, -0.52], [0.26, -0.5], [0.36, -0.38], [0.41, -0.18], [0.4, -0.02], [0.33, 0.06]], 24);
  k.use('metal', GOLD); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.ball(v3(s * (0.14 - i * 0.012), -0.02 - i * 0.12, -0.385 + (i === 0 ? 0.005 : i === 3 ? 0.075 : 0)), v3(0.032, 0.032, 0.025), 10, 6);
  k.at(v3(0, -0.3, 0), undefined, () => k.torus(0.397, 0.022, 30, 8)); k.at(v3(0, 0.05, 0), undefined, () => k.torus(0.335, 0.028, 28, 8));
  k.box(v3(0, -0.3, -0.41), v3(0.055, 0.045, 0.02), 0.012);
  k.use('hide', BLACK); for (const s of [-1, 1]) k.box(v3(s * 0.035, -0.17, -0.402), v3(0.008, 0.19, 0.012), 0.004);
  // the bell is the head: brass dome with a striker on top, one round eye behind glass
  k.use('metal', GOLD).lathe([[0.455, 0.09], [0.475, 0.105], [0.47, 0.135], [0.43, 0.2], [0.385, 0.32], [0.29, 0.435], [0.17, 0.5], [0.06, 0.52]], 36); k.use('metal', GUN).lathe([[0.05, 0.07], [0.455, 0.09]].reverse() as Prof, 28);
  k.use('metal', GUN).at(v3(0, 0.245, -0.375), rx(-P / 2 + 0.2), () => { k.lathe([[0.17, -0.05], [0.185, 0.045], [0.16, 0.075], [0.13, 0.055]], 22); k.use('metal', GOLD).torus(0.178, 0.018, 24, 6, undefined, 0, P * 2); });
  k.use('glow', [1, 0.66, 0.2]).ball(v3(0, 0.258, -0.415), v3(0.1, 0.1, 0.05), 14, 8); k.use('glass', [0.2, 0.12, 0.04]).ball(v3(0, 0.258, -0.41), v3(0.135, 0.135, 0.075), 16, 8);
  // small brows, so that the eye gets an expression
  k.use('metal', GUN).at(v3(0, 0.258, -0.44), rz(0), () => k.box(v3(0, 0.115, 0), v3(0.13, 0.018, 0.045), 0.012, rx(0.35)));
  // pillbox cap, a little crooked, with chin strap
  k.at(v3(0.05, 0.5, 0.02), rz(-0.16).mul(rx(-0.06)), () => { k.use('cloth', WINE).lathe([[0.215, -0.02], [0.225, 0.02], [0.215, 0.19], [0.2, 0.205], [0.001, 0.215]], 26); k.use('metal', GOLD).at(v3(0, 0.03, 0), undefined, () => k.torus(0.226, 0.018, 28, 6)).at(v3(0, 0.185, 0), undefined, () => k.torus(0.213, 0.012, 28, 6)); k.ball(v3(0, 0.235, 0), v3(0.04, 0.035, 0.04), 10, 6); k.use('hide', BLACK); for (const s of [-1, 1]) tube(k, [v3(s * 0.22, 0, -0.03), v3(s * 0.34, -0.16, -0.08), v3(s * 0.37, -0.33, -0.12)], 0.011, 5); });
  // fans in rings on both shoulders
  for (const s of [-1, 1]) k.at(v3(s * 0.62, -0.06, 0.05), rz(-s * 0.12), () => {
    k.use('metal', GUN).lathe([[0.225, -0.085], [0.255, -0.06], [0.262, 0.05], [0.235, 0.085], [0.215, 0.06], [0.212, -0.06], [0.225, -0.085]], 28); k.use('metal', GOLD).at(v3(0, 0.0, 0), undefined, () => k.torus(0.262, 0.012, 28, 6));
    k.use('metal', STEEL).cyl(v3(0, -0.07, 0), v3(0, 0.03, 0), 0.05, 0.04, 10); for (let i = 0; i < 3; i++) k.at(v3(0, -0.055, 0), ry((i / 3) * P * 2), () => k.box(v3(0, 0, 0.13), v3(0.012, 0.01, 0.09), 0.005));
    k.use('cloth', WINE).cyl(v3(-s * 0.26, 0, 0), v3(-s * 0.18 - s * 0.12, 0.02, 0), 0.07, 0.06, 10);
    k.use('glow', [1, 0.5, 0.15]).box(v3(0, -0.07, 0.262), v3(0.05, 0.015, 0.012), 0.004);
  });
  // white gloves hold a tray with the gun underneath
  for (const s of [-1, 1]) { k.use('cloth', WINE); tube(k, [v3(s * 0.33, -0.12, -0.12), v3(s * 0.38, -0.3, -0.3), v3(s * 0.2, -0.36, -0.5)], 0.055, 9); k.use('metal', GOLD).at(v3(s * 0.235, -0.35, -0.465), Quat.look(v3(-s * 0.62, -0.2, -0.75).norm()).mul(rx(P / 2)), () => k.torus(0.058, 0.012, 14, 5)); k.use('cloth', WHITE).ball(v3(s * 0.17, -0.365, -0.53), v3(0.06, 0.05, 0.075), 12, 7); }
  k.use('metal', SILVER).at(v3(0, -0.33, -0.6), undefined, () => k.lathe([[0.001, -0.012], [0.21, -0.012], [0.25, 0.012], [0.255, 0.022], [0.21, 0.004], [0.001, 0.004]], 28)); k.use('metal', GUN).cyl(v3(0, -0.41, -0.45), v3(0, -0.41, -0.88), 0.04, 0.034, 10); k.use('glow', [1, 0.6, 0.2]).cyl(v3(0, -0.41, -0.87), v3(0, -0.41, -0.885), 0.024, 0.024, 8);
  // coat tails and a small nozzle
  for (const s of [-1, 1]) k.at(v3(s * 0.12, -0.4, 0.3), rx(-0.35).mul(rz(s * 0.1)), () => { k.use('cloth', WINE).plate(s > 0 ? [[-0.1, 0], [-0.04, -0.36], [0.06, -0.3], [0.12, 0]] : [[-0.12, 0], [-0.06, -0.3], [0.04, -0.36], [0.1, 0]], 0.014); });
  k.use('metal', GUN).lathe([[0.12, -0.6], [0.2, -0.55], [0.18, -0.48]], 18); k.use('glow', [1, 0.55, 0.2]).lathe([[0.001, -0.57], [0.13, -0.585]].reverse() as Prof, 14);
  return k;
}
/** Spinning part of a Bellhop's fan. */
export function fan() { const k = new Kit(); k.use('metal', STEEL).cyl(v3(0, -0.02, 0), v3(0, 0.045, 0), 0.035, 0.02, 10); for (let i = 0; i < 5; i++) k.at(v3(), ry((i / 5) * P * 2), () => k.at(v3(0, 0.01, 0), rz(0.45), () => k.box(v3(0, 0, 0.11), v3(0.035, 0.004, 0.09), 0.002))); return k; }

/* ---------------------------------------------------------------- Lifeguard */
/** A high chair with a sunshade that has learned to fly. Long barrel, big binoculars, very clean paint. About 3.6 m high. */
export function lifeguard() {
  const k = new Kit(); k.uvs = 0.4;
  // floats left and right, like the pontoons of a pedal boat
  for (const s of [-1, 1]) {
    k.at(v3(s * 0.78, -1.05, 0.05), rx(-P / 2), () => { k.use('enamel', WHITE).lathe([[0.01, -1.12], [0.13, -1.05], [0.24, -0.72], [0.27, -0.2], [0.27, 0.45], [0.2, 0.85], [0.08, 1.05], [0.001, 1.08]], 20); k.use('enamel', RED).lathe([[0.273, -0.35], [0.275, -0.34], [0.275, 0.1], [0.273, 0.11]], 20); });
    k.use('metal', STEEL).cyl(v3(s * 0.78, -1.06, 1.02), v3(s * 0.78, -1.06, 1.3), 0.17, 0.21, 16, false); k.use('metal', GUN).at(v3(s * 0.78, -1.06, 1.2), rx(P / 2), () => k.torus(0.2, 0.03, 18, 6)); k.use('glow', [1, 0.55, 0.15]).ball(v3(s * 0.78, -1.06, 1.18), v3(0.14, 0.14, 0.05), 14, 6);
    // chair legs from the floats to the seat
    k.use('enamel', WHITE); for (const z of [-0.52, 0.55]) k.cyl(v3(s * 0.76, -0.9, z * 1.1), v3(s * 0.45, 0.02, z * 0.72), 0.052, 0.045, 10);
    k.use('hide', WOOD).cyl(v3(s * 0.66, -0.58, -0.52), v3(s * 0.66, -0.58, 0.54), 0.036, 0.036, 8); k.use('metal', STEEL); rivets(k, [v3(s * 0.7, -0.58, -0.5), v3(s * 0.7, -0.58, 0.52)], 0.04);
  }
  k.use('hide', WOOD); for (const y of [-0.72, -0.45, -0.2]) k.cyl(v3(-0.72 + (y + 0.72) * 0.35, y, -0.52 + (y + 0.72) * 0.16), v3(0.72 - (y + 0.72) * 0.35, y, -0.52 + (y + 0.72) * 0.16), 0.034, 0.034, 8);
  // seat and slatted back
  k.box(v3(0, 0.03, 0.02), v3(0.55, 0.045, 0.5), 0.02); k.use('hide', [0.52, 0.32, 0.16]); for (let i = 0; i < 5; i++) k.box(v3(-0.4 + i * 0.2, 0.55, 0.5), v3(0.075, 0.5, 0.025), 0.012, rx(0.1)); k.use('enamel', WHITE).box(v3(0, 1.02, 0.55), v3(0.52, 0.055, 0.04), 0.02, rx(0.1));
  // the guard: red torso, white cross, ring around the hips
  k.use('enamel', RED).lathe([[0.26, 0.06], [0.4, 0.12], [0.46, 0.36], [0.44, 0.7], [0.32, 0.94], [0.16, 1.0]], 26); k.use('enamel', WHITE).box(v3(0, 0.56, -0.435), v3(0.05, 0.16, 0.03), 0.01, rx(0.06)).box(v3(0, 0.56, -0.435), v3(0.16, 0.05, 0.03), 0.01, rx(0.06));
  k.at(v3(0, 0.24, 0), rx(0.1), () => k.use('enamel', WHITE).torus(0.56, 0.13, 48, 12, (t) => ((t * 8 + 0.25) % 2 < 0.9 ? RED : WHITE))); k.use('cloth', ROPE); for (let i = 0; i < 4; i++) { const a = (i / 4) * P * 2 + P / 4; k.at(v3(0, 0.24, 0), rx(0.1).mul(ry(a)), () => k.at(v3(0, 0, 0.56), rx(P / 2).mul(rz(P / 2)), () => k.torus(0.142, 0.018, 16, 5))); }
  // head: a pair of binoculars under a visor cap, chin strap with whistle
  k.use('metal', STEEL).lathe([[0.17, 0.98], [0.2, 1.04], [0.2, 1.1]], 18); k.use('enamel', BLACK).box(v3(0, 1.28, -0.02), v3(0.27, 0.17, 0.2), 0.07);
  for (const s of [-1, 1]) { k.use('enamel', BLACK).cyl(v3(s * 0.145, 1.28, -0.15), v3(s * 0.155, 1.28, -0.48), 0.105, 0.145, 20); k.use('metal', GOLD).at(v3(s * 0.155, 1.28, -0.485), rx(P / 2), () => k.torus(0.142, 0.016, 24, 6)); k.use('glow', [1, 0.5, 0.12]).ball(v3(s * 0.155, 1.28, -0.462), v3(0.075, 0.075, 0.025), 14, 6); k.use('glass', [0.35, 0.12, 0.03]).ball(v3(s * 0.155, 1.28, -0.465), v3(0.128, 0.128, 0.05), 18, 7); k.use('enamel', GUN).at(v3(s * 0.15, 1.28, -0.3), rx(P / 2), () => k.torus(0.125, 0.014, 20, 5)); }
  k.use('metal', GUN).cyl(v3(-0.05, 1.33, -0.27), v3(0.05, 1.33, -0.27), 0.045, 0.045, 12); k.use('enamel', WHITE).lathe([[0.26, 1.42], [0.29, 1.46], [0.27, 1.6], [0.16, 1.68], [0.001, 1.7]], 24); k.at(v3(0, 1.44, -0.2), rx(0.14), () => k.use('enamel', RED).box(v3(0, 0, -0.16), v3(0.24, 0.016, 0.2), 0.012));
  k.use('metal', GOLD); tube(k, [v3(0.2, 1.1, -0.1), v3(0.24, 0.92, -0.33), v3(0.2, 0.8, -0.42)], 0.011, 5); k.cyl(v3(0.17, 0.77, -0.45), v3(0.24, 0.77, -0.45), 0.045, 0.045, 12).box(v3(0.2, 0.805, -0.49), v3(0.022, 0.02, 0.05), 0.006);
  // arms on the armrests, the long gun in the right one
  k.use('enamel', WHITE).box(v3(-0.56, 0.42, -0.06), v3(0.055, 0.035, 0.42), 0.02).box(v3(0.56, 0.42, -0.06), v3(0.055, 0.035, 0.42), 0.02);
  for (const s of [-1, 1]) { k.use('enamel', RED).ball(v3(s * 0.46, 0.78, 0), v3(0.15, 0.15, 0.15), 14, 8); k.use('metal', STEEL); tube(k, [v3(s * 0.5, 0.76, 0), v3(s * 0.62, 0.55, -0.12), v3(s * (s > 0 ? 0.5 : 0.36), 0.62, -0.6)], 0.06, 10); k.use('enamel', WHITE).ball(v3(s * (s > 0 ? 0.5 : 0.36), 0.62, -0.62), v3(0.08, 0.075, 0.09), 12, 7); }
  k.use('metal', GUN).box(v3(0.44, 0.7, -0.45), v3(0.075, 0.1, 0.38), 0.03); k.use('hide', WOOD).box(v3(0.44, 0.63, 0.02), v3(0.05, 0.085, 0.24), 0.03, rx(-0.18)); k.use('metal', STEEL).cyl(v3(0.44, 0.73, -0.8), v3(0.44, 0.73, -2.3), 0.05, 0.036, 14); k.use('metal', GUN).cyl(v3(0.44, 0.73, -2.28), v3(0.44, 0.73, -2.5), 0.066, 0.066, 14).cyl(v3(0.44, 0.6, -0.8), v3(0.44, 0.6, -1.75), 0.028, 0.028, 8);
  k.use('metal', GOLD); for (let i = 0; i < 5; i++) k.at(v3(0.44, 0.73, -0.95 - i * 0.26), rx(P / 2), () => k.torus(0.058, 0.014, 14, 5)); k.use('glow', [1, 0.25, 0.1]).cyl(v3(0.44, 0.73, -2.49), v3(0.44, 0.73, -2.51), 0.036, 0.036, 10);
  k.use('metal', GUN).cyl(v3(0.44, 0.87, -0.3), v3(0.44, 0.87, -0.78), 0.05, 0.062, 14); k.use('glow', [1, 0.3, 0.1]).ball(v3(0.44, 0.87, -0.775), v3(0.045, 0.045, 0.015), 10, 5);
  // sunshade with eight panels, seams and a frill
  k.use('hide', WOOD).cyl(v3(0, 0.9, 0.62), v3(0, 2.42, 0.36), 0.04, 0.034, 10);
  k.at(v3(0, 2.02, 0.32), rx(-0.14), () => {
    const n = 16, prof: Prof = [[1.52, 0], [1.42, 0.13], [1.05, 0.33], [0.6, 0.47], [0.12, 0.54]];
    for (let i = 0; i < n; i++) { const a = (i / n) * P * 2, b = ((i + 1) / n) * P * 2; k.use('cloth', i % 2 ? WHITE : RED).lathe(prof, 3, a, b); k.lathe(prof.map(([r, y]) => [r - 0.012, y - 0.02] as [number, number]).reverse(), 2, a, b); const m = (a + b) / 2; k.at(v3(Math.sin(m) * 1.51, -0.055, Math.cos(m) * 1.51), ry(m), () => k.plate([[-0.29, 0.06], [-0.26, -0.03], [-0.12, -0.085], [0.12, -0.085], [0.26, -0.03], [0.29, 0.06]], 0.008)); }
    k.use('metal', STEEL); for (let i = 0; i < 8; i++) { const a = (i / 8) * P * 2; k.cyl(v3(Math.sin(a) * 1.48, 0.0, Math.cos(a) * 1.48), v3(0, 0.36, 0), 0.012, 0.012, 5, false); } k.use('metal', GOLD).ball(v3(0, 0.6, 0), v3(0.075, 0.1, 0.075), 12, 8);
  });
  return k;
}

/* ---------------------------------------------------------------- Night Manager */
/** The Night Manager: tailcoat, white shirt front and a pocket watch for a face. About 4.6 m high. `worn`: how it looks after the fight. */
export function manager(worn = false) {
  const k = new Kit(); k.uvs = 0.35;
  // long coat, open at the front
  const coat: Prof = [[0.5, -0.62], [0.485, -0.35], [0.5, -0.15], [0.6, 0.2], [0.78, 0.58], [0.76, 0.84], [0.48, 1.02], [0.24, 1.08]];
  k.use('cloth', NIGHT).lathe(coat, 36, 0, P * 2); k.use('metal', SILVER).at(v3(0, -0.6, 0), undefined, () => k.torus(0.505, 0.022, 40, 6));
  // skirt of the coat: twelve folds, open in front, longer toward the back
  for (let i = 0; i < 40; i++) { const n = 40, A = P + 0.34 + ((P * 2 - 0.68) * i) / n, B = P + 0.34 + ((P * 2 - 0.68) * (i + 1)) / n, rib = (a: number, r: number) => r * (1 + 0.045 * Math.cos(a * 12)), low = (a: number) => -1.62 - 0.55 * Math.pow(Math.max(0, Math.cos(a)), 2);
    const at = (a: number, t: number, d: number) => { const y = -0.6 + (low(a) + 0.6) * t, r = rib(a, 0.49 + 0.36 * Math.pow(t, 0.75)) - d; return v3(Math.sin(a) * r, y, Math.cos(a) * r); }, nr = (a: number) => { const w = a + 0.045 * 12 * Math.sin(a * 12) * 0.5; return v3(Math.sin(w), 0.3, Math.cos(w)).norm(); };
    for (let j = 0; j < 5; j++) { const t = j / 5, u = (j + 1) / 5; k.use('cloth', NIGHT).quad(at(A, u, 0), at(B, u, 0), at(B, t, 0), at(A, t, 0), [nr(A), nr(B), nr(B), nr(A)]); const m = (a: number) => nr(a).mul(-1); k.use('cloth', [0.34, 0.03, 0.06]).quad(at(B, u, 0.02), at(A, u, 0.02), at(A, t, 0.02), at(B, t, 0.02), [m(B), m(A), m(A), m(B)]); }
  }
  // shirt front, waistcoat, bow tie, watch chain
  k.at(v3(0, 0, -0.03), undefined, () => { k.use('cloth', [0.95, 0.94, 0.9]).lathe([[0.51, -0.15], [0.61, 0.2], [0.79, 0.58], [0.77, 0.84], [0.49, 1.02]], 12, P - 0.4, P + 0.4); });
  k.use('cloth', [0.24, 0.05, 0.09]).lathe([[0.001, -1.02], [0.2, -0.95], [0.4, -0.8], [0.52, -0.62], [0.505, -0.35], [0.525, -0.12], [0.57, 0.03]], 14, P - 0.62, P + 0.62);
  k.use('metal', SILVER); for (let i = 0; i < 4; i++) k.ball(v3(0, -0.02 - i * 0.18, -0.555 + [0, 0.032, 0.035, 0.03][i]), v3(0.032, 0.032, 0.022), 10, 6); for (let i = 0; i < 2; i++) k.ball(v3(0, 0.3 + i * 0.24, -0.7 - i * 0.125), v3(0.026, 0.026, 0.02), 8, 5);
  k.use('enamel', BLACK); for (const s of [-1, 1]) k.at(v3(s * 0.15, 0.93, -0.76), rz(s * 0.1), () => k.plate(s > 0 ? [[-0.12, -0.035], [0.13, -0.1], [0.13, 0.1], [-0.12, 0.035]] : [[-0.13, -0.1], [0.12, -0.035], [0.12, 0.035], [-0.13, 0.1]], 0.035)); k.box(v3(0, 0.93, -0.79), v3(0.045, 0.05, 0.04), 0.02);
  // satin lapels
  for (const s of [-1, 1]) k.at(v3(s * 0.31, 0.5, -0.7), ry(-s * 0.42).mul(rx(-0.4)), () => k.use('enamel', [0.1, 0.13, 0.24]).plate(s > 0 ? [[-0.15, -0.72], [0.0, -0.66], [0.17, 0.16], [0.24, 0.22], [0.1, 0.34], [0.07, 0.5], [-0.06, 0.5]] : [[0.06, 0.5], [-0.07, 0.5], [-0.1, 0.34], [-0.24, 0.22], [-0.17, 0.16], [0.0, -0.66], [0.15, -0.72]], 0.025));
  k.use('metal', SILVER); const chain = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return v3(-0.02 - t * 0.36, -0.3 - Math.sin(t * P) * 0.14, -0.53 + t * t * 0.17); }); for (const [i, c] of chain.entries()) k.at(c, rz(i % 2 ? 0.4 : 1.4).mul(rx(P / 2)), () => k.torus(0.028, 0.008, 8, 4));
  // shoulders with silver epaulettes
  for (const s of [-1, 1]) { k.use('cloth', NIGHT).ball(v3(s * 0.8, 0.72, 0), v3(0.29, 0.25, 0.29), 20, 10); k.cyl(v3(s * 0.86, 0.68, 0), v3(s * 1.08, 0.2, -0.12), 0.21, 0.16, 18); k.cyl(v3(s * 1.08, 0.2, -0.12), v3(s * 1.12, 0.0, -0.42), 0.165, 0.2, 18); k.ball(v3(s * 1.08, 0.2, -0.12), v3(0.165, 0.165, 0.165), 14, 8); k.use('glow', [0.35, 0.5, 1]).ball(v3(s * 1.122, -0.005, -0.425), v3(0.13, 0.13, 0.03), 12, 5); k.use('metal', SILVER).at(v3(s * 1.12, 0, -0.42), Quat.look(v3(0, -0.55, -0.83).norm()).mul(rx(P / 2)), () => k.torus(0.2, 0.018, 24, 6));  k.use('metal', SILVER).at(v3(s * 0.86, 0.9, 0), rz(-s * 0.35), () => { k.lathe([[0.001, 0.045], [0.2, 0.04], [0.23, 0.01], [0.2, -0.01]].reverse() as Prof, 20); for (let i = 0; i < 14; i++) { const a = ((i + 0.5) / 14) * P; k.cyl(v3(s * Math.sin(a) * 0.21, 0.0, Math.cos(a) * 0.21), v3(s * Math.sin(a) * 0.25, -0.15, Math.cos(a) * 0.25), 0.014, 0.018, 5); } }); }
  // head: watch case with a glowing dial, the hands stand at five to twelve
  k.use('metal', GUN).cyl(v3(0, 1.02, 0), v3(0, 1.28, 0), 0.16, 0.13, 14); k.use('cloth', [0.95, 0.94, 0.9]).lathe([[0.26, 1.03], [0.29, 1.08], [0.27, 1.2]], 20, P + 0.5, P * 3 - 0.5);
  k.at(v3(0, 1.68, 0), rx(-P / 2), () => {
    k.use('metal', SILVER).lathe([[0.001, -0.2], [0.24, -0.18], [0.4, -0.11], [0.47, 0.0], [0.47, 0.08], [0.43, 0.14], [0.385, 0.12]], 40); k.torus(0.465, 0.026, 44, 6);
    k.use('glow', worn ? [0.3, 0.36, 0.42] : [0.72, 0.86, 1]).lathe([[0.39, 0.1], [0.001, 0.105]], 36);
  });
  k.at(v3(0, 1.68, -0.115), undefined, () => {
    k.use('enamel', BLACK); for (let i = 0; i < 12; i++) k.at(v3(), rz((i * P) / 6), () => k.box(v3(0, 0.325, 0), v3(i % 3 ? 0.01 : 0.02, i % 3 ? 0.028 : 0.045, 0.006), 0.003));
    // eyes behind the dial and the two hands as a moustache of sorts
    k.use('glow', [1, 0.2, 0.08]); for (const s of [-1, 1]) if (!(worn && s > 0)) k.ball(v3(s * 0.15, 0.06, 0), v3(0.05, 0.05, 0.015), 12, 5);
    k.use('enamel', BLACK); k.at(v3(0, 0, -0.012), rz(0.52), () => k.plate([[-0.022, -0.06], [0.022, -0.06], [0.026, 0.12], [0, 0.29], [-0.026, 0.12]], 0.005)); k.at(v3(0, 0, -0.02), rz(0.06), () => k.plate([[-0.03, -0.05], [0.03, -0.05], [0.034, 0.1], [0, 0.2], [-0.034, 0.1]], 0.005)); k.use('metal', SILVER).ball(v3(0, 0, -0.022), v3(0.035, 0.035, 0.015), 10, 5);
  });
  k.use('glass', [0.1, 0.13, 0.2]).at(v3(0, 1.68, -0.12), rx(-P / 2), () => k.lathe([[0.4, 0], [0.3, 0.05], [0.12, 0.075], [0.001, 0.08]], 32));
  // crown of the watch, top hat with a silver band
  k.at(v3(0, 2.12, 0.02), worn ? rz(0.3).mul(rx(0.1)) : rx(-0.05), () => {
    k.use('metal', SILVER).lathe([[0.09, -0.04], [0.09, 0.05]], 14); k.use('cloth', BLACK).lathe([[0.001, 0.045], [0.5, 0.03], [0.555, 0.06], [0.56, 0.08], [0.5, 0.06], [0.335, 0.075], [0.315, 0.1], [0.3, 0.45], [0.345, 0.78], [0.335, 0.81], [0.001, worn ? 0.68 : 0.82]], 32); k.use('metal', SILVER).lathe([[0.322, 0.1], [0.324, 0.105], [0.312, 0.2], [0.308, 0.205]], 28);
  });
  // glowing hem: it hangs in the air without a skirt
  k.use('metal', GUN).lathe([[0.001, -0.95], [0.16, -1.15], [0.3, -1.42], [0.34, -1.5]].reverse() as Prof, 24); k.lathe([[0.34, -1.5], [0.36, -1.44], [0.2, -1.12], [0.1, -0.9]], 24); k.use('glow', [0.35, 0.5, 1]).lathe([[0.001, -1.3], [0.27, -1.42]].reverse() as Prof, 24);
  // ring of keys on the belt
  k.use('metal', BRASS).at(v3(0.5, -0.66, -0.3), rz(0.2).mul(rx(P / 2)), () => k.torus(0.11, 0.013, 18, 5)); for (let i = 0; i < 3; i++) k.at(v3(0.52 + (i - 1) * 0.05, -0.78, -0.34), rz((i - 1) * 0.35), () => { k.at(v3(), rx(P / 2), () => k.torus(0.035, 0.01, 10, 4)); k.cyl(v3(0, -0.03, 0), v3(0, -0.2, 0), 0.01, 0.01, 5); k.box(v3(0.025, -0.18, 0), v3(0.02, 0.012, 0.006), 0.003); });
  if (worn) { k.use('enamel', [0.02, 0.02, 0.025]); for (const [x, y, z, s] of [[0.42, 0.35, -0.55, 0.16], [-0.42, -0.3, -0.25, 0.18], [0.6, -1.0, 0.35, 0.2], [-0.3, 0.75, -0.6, 0.12]]) k.ball(v3(x, y, z), v3(s, s * 1.2, s * 0.5), 10, 6); k.use('glow', [1, 0.45, 0.1]); for (const [x, y, z] of [[0.46, 0.4, -0.61], [-0.5, -0.28, -0.3], [0.68, -0.95, 0.4]]) k.box(v3(x, y, z), v3(0.05, 0.02, 0.02), 0.006, rz(x * 3)); }
  return k;
}
/** One white glove of the Night Manager, palm down, fingers forward. s: -1 left, 1 right */
export function glove(s: number) {
  const k = new Kit(); k.uvs = 0.6; const W: Rgb = [0.95, 0.94, 0.9];
  k.use('cloth', NIGHT).cyl(v3(0, 0.02, 0.5), v3(0, 0.01, 0.16), 0.17, 0.15, 18); k.use('cloth', W).at(v3(0, 0.01, 0.2), rx(P / 2), () => k.torus(0.145, 0.03, 20, 7)); k.use('metal', SILVER).ball(v3(s * 0.15, 0.03, 0.24), v3(0.03, 0.03, 0.03), 8, 5);
  k.use('cloth', W).box(v3(0, 0, -0.02), v3(0.15, 0.065, 0.17), 0.06); for (let i = 0; i < 4; i++) { const x = -0.112 + i * 0.075, l = [0.17, 0.21, 0.2, 0.15][s > 0 ? i : 3 - i]; tube(k, [v3(x, 0, -0.16), v3(x * 1.08, -0.01, -0.2 - l * 0.5), v3(x * 1.1, -0.055, -0.2 - l)], 0.036, 9); k.ball(v3(x * 1.1, -0.055, -0.2 - l), v3(0.036, 0.036, 0.036), 9, 5); }
  tube(k, [v3(-s * 0.13, -0.01, 0.02), v3(-s * 0.23, -0.03, -0.09), v3(-s * 0.23, -0.05, -0.2)], 0.04, 9); k.ball(v3(-s * 0.23, -0.05, -0.2), v3(0.04, 0.04, 0.04), 9, 5); k.use('enamel', [0.7, 0.69, 0.66]); for (const x of [-0.06, 0, 0.06]) k.box(v3(x, 0.066, 0), v3(0.006, 0.006, 0.09), 0.003);
  return k;
}
/** A brass room key, 1 m long. They circle around the Night Manager, and it throws them. */
export function key() {
  const k = new Kit(); k.use('metal', GOLD).at(v3(0, 0, 0.36), rx(P / 2), () => { k.at(v3(), rx(-P / 2), () => { for (const [x, y] of [[-0.09, 0], [0.09, 0], [0, 0.11]]) k.at(v3(x, y, 0), rx(P / 2), () => k.torus(0.085, 0.026, 18, 7)); }); });
  k.cyl(v3(0, 0, 0.28), v3(0, 0, -0.5), 0.032, 0.03, 10); k.at(v3(0, 0, 0.2), rx(P / 2), () => k.torus(0.04, 0.018, 12, 5)); for (const [z, l] of [[-0.42, 0.13], [-0.33, 0.1], [-0.25, 0.12]]) k.box(v3(0, -l / 2 - 0.02, z), v3(0.016, l / 2, 0.026), 0.006); k.use('hide', WINE).box(v3(0.02, 0.0, 0.52), v3(0.018, 0.075, 0.1), 0.015); k.use('metal', GOLD).box(v3(0.02, 0, 0.52), v3(0.022, 0.03, 0.045), 0.006);
  return k;
}

/** The Lost and Found: a carpet bag with somebody else's reading glasses. The umbrella is a model of its own, because it turns. */
export function finder() {
  const k = new Kit(); k.uvs = 1.4; const CARPET: Rgb = [0.36, 0.07, 0.09], LEAF: Rgb = [0.1, 0.3, 0.2], ROSE: Rgb = [0.78, 0.36, 0.3], CREAM: Rgb = [0.84, 0.78, 0.62], TAN: Rgb = [0.34, 0.17, 0.07];
  // bulging bag, woven flowers on both sides, leather below
  k.use('cloth', CARPET).ball(v3(0, -0.2, 0), v3(0.84, 0.6, 0.45), 34, 18); const on = (x: number, y: number, s: number) => v3(x, y, s * 0.45 * Math.sqrt(Math.max(0.02, 1 - (x / 0.84) ** 2 - ((y + 0.2) / 0.6) ** 2)));
  for (const s of [-1, 1]) for (const [x, y] of [[-0.58, -0.3], [0, -0.52], [0.58, -0.3], [-0.23, -0.4], [0.23, -0.4], [0.62, -0.02], [-0.62, -0.02], ...(s > 0 ? [[0, -0.1], [-0.3, 0.02], [0.3, 0.02], [0, -0.3]] : [])]) {
    const c = on(x, y, s), n = v3(c.x / 0.7, (c.y + 0.2) / 0.36, c.z / 0.2).norm(); k.at(c, Quat.look(n.clone().mul(-1)), () => { k.use('cloth', LEAF); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; k.at(v3(Math.cos(a) * 0.075, Math.sin(a) * 0.075, 0), rz(a), () => k.ball(v3(), v3(0.055, 0.024, 0.016), 8, 4)); } k.use('cloth', ROSE); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.ball(v3(Math.cos(a) * 0.036, Math.sin(a) * 0.036, 0.008), v3(0.03, 0.03, 0.018), 6, 4); } k.use('metal', GOLD).ball(v3(0, 0, 0.014), v3(0.017, 0.017, 0.016), 6, 4); });
  }
  // two straps with buckles all around
  for (const x of [-0.42, 0.42]) { k.use('hide', TAN); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const y0 = 0.27 - i * 0.105, y1 = y0 - 0.105, a = on(x, y0, s), b = on(x, y1, s), d = b.clone().addS(a, -1), n = v3(0, (a.y + b.y) / 2 + 0.2, (a.z + b.z) * 0.9).norm(); k.at(a.clone().add(b).mul(0.5), Quat.look(n.clone().mul(-1)), () => k.box(v3(), v3(0.055, d.len() * 0.54, 0.014), 0.006)); } k.use('metal', GOLD).at(on(x, -0.1, -1).add(v3(0, 0, -0.02)), undefined, () => { for (const h of [-1, 1]) k.box(v3(h * 0.062, 0, 0), v3(0.01, 0.05, 0.012), 0.005).box(v3(0, h * 0.045, 0), v3(0.062, 0.01, 0.012), 0.005); }); }
  k.use('hide', TAN).at(v3(0, -0.66, 0), undefined, () => k.box(v3(), v3(0.5, 0.1, 0.24), 0.09)); k.use('metal', GOLD); for (const x of [-0.4, 0.4]) for (const z of [-0.17, 0.17]) k.ball(v3(x, -0.77, z), v3(0.035, 0.03, 0.035), 10, 6);
  // brass frame with a kiss lock, two handles
  for (const s of [-1, 1]) { k.use('metal', GOLD); tube(k, [v3(-0.6, 0.12, s * 0.05), v3(-0.56, 0.32, s * 0.055), v3(-0.44, 0.385, s * 0.055), v3(0.44, 0.385, s * 0.055), v3(0.56, 0.32, s * 0.055), v3(0.6, 0.12, s * 0.05)], 0.028, 9); k.ball(v3(s * 0.035, 0.44, -s * 0.05), v3(0.04, 0.05, 0.04), 12, 8); k.use('hide', TAN); tube(k, [v3(-0.3, 0.36, s * 0.1), v3(-0.27, 0.56, s * 0.17), v3(-0.12, 0.67, s * 0.2), v3(0.12, 0.67, s * 0.2), v3(0.27, 0.56, s * 0.17), v3(0.3, 0.36, s * 0.1)], 0.027, 9); }
  // glasses: the eyes are behind them. One glass is not the right one
  for (const s of [-1, 1]) k.at(v3(s * 0.235, 0.0, -0.47), ry(-s * 0.16), () => { k.use('glow', [1, 0.76, 0.34]).ball(v3(0, 0, 0.03), v3(0.09, 0.09, 0.05), 14, 8); k.use('enamel', BLACK).ball(v3(-s * 0.025, 0.0, -0.014), v3(0.034, 0.038, 0.016), 10, 6); k.use('glass', s < 0 ? [0.2, 0.34, 0.4] : [0.42, 0.3, 0.12]).ball(v3(0, 0, -0.01), v3(0.165, 0.165, 0.05), 20, 8); k.use('metal', s < 0 ? GOLD : SILVER).at(v3(0, 0, -0.015), rx(P / 2), () => k.torus(0.168, 0.018, 28, 7)); k.use('metal', GOLD); tube(k, [v3(s * 0.17, 0.02, -0.01), v3(s * 0.34, 0.06, 0.1), v3(s * 0.5, 0.05, 0.4)], 0.011, 6); });
  k.use('metal', GOLD); tube(k, [v3(-0.075, 0.03, -0.485), v3(0, 0.06, -0.5), v3(0.075, 0.03, -0.485)], 0.014, 7);
  // brows of fur from a lost collar
  for (const s of [-1, 1]) k.use('cloth', [0.42, 0.36, 0.3]).at(v3(s * 0.24, 0.215, -0.42), rz(s * 0.22), () => { for (let i = 0; i < 7; i++) k.ball(v3(-0.12 + i * 0.04, Math.sin(i * 1.4) * 0.008, -0.02), v3(0.032, 0.026, 0.028), 8, 5); });
  // what did not fit in: a sock, a tie, the sleeve of a shirt
  k.use('cloth', [0.2, 0.42, 0.62]); tube(k, [v3(0.42, 0.36, 0), v3(0.56, 0.42, -0.05), v3(0.66, 0.3, -0.1), v3(0.68, 0.1, -0.12)], 0.05, 9); k.ball(v3(0.66, 0.05, -0.17), v3(0.055, 0.05, 0.1), 12, 7); k.use('cloth', CREAM); for (const t of [0.24, 0.16]) k.at(v3(0.675, t, -0.11), rx(0.1), () => k.torus(0.05, 0.012, 16, 5));
  k.use('cloth', [0.68, 0.5, 0.08]); for (const [y, w] of [[0.3, 0.05], [0.18, 0.055], [0.06, 0.06], [-0.06, 0.066], [-0.17, 0.05]]) k.box(v3(-0.6 - (0.3 - y) * 0.16, y, -0.16 - (0.3 - y) * 0.1), v3(w, 0.066, 0.008), 0.004, rz(-0.16)); k.use('cloth', CREAM); tube(k, [v3(-0.2, 0.37, 0.02), v3(-0.25, 0.47, 0.18), v3(-0.26, 0.36, 0.4), v3(-0.27, 0.1, 0.52)], 0.06, 9);
  // shoes: two left ones
  for (const s of [-1, 1]) k.at(v3(s * 0.24, -0.86, -0.1), ry(s * 0.2).mul(rx(-0.25)), () => { k.use('hide', s < 0 ? BLACK : [0.3, 0.13, 0.06]).ball(v3(0, 0, -0.08), v3(0.08, 0.06, 0.16), 14, 8).ball(v3(0, 0.05, 0.07), v3(0.068, 0.09, 0.08), 12, 7); k.use('hide', [0.1, 0.07, 0.05]).box(v3(0, -0.06, -0.04), v3(0.075, 0.014, 0.17), 0.01); k.use('cloth', CREAM); for (const z of [-0.02, -0.07, -0.12]) k.box(v3(0, 0.06 + z * 0.1, z), v3(0.045, 0.006, 0.006), 0.003); });
  // tags with names, more than it will ever return
  for (const [x, z, a, l] of [[0.2, -0.1, 0.2, 0.3], [-0.14, -0.12, -0.25, 0.24], [0.34, 0.08, 0.5, 0.36], [-0.4, 0.1, -0.1, 0.3]]) { k.use('cloth', CREAM); k.cyl(v3(x, 0.37, z), v3(x + a * 0.2, 0.37 - l * 0.25, z < 0 ? -0.3 : 0.3), 0.004, 0.004, 5); k.at(v3(x + a * 0.2, 0.37 - l * 0.25 - 0.06, (z < 0 ? -0.33 : 0.33)), rz(a).mul(rx(z < 0 ? 0.35 : -0.35)), () => { k.use('hide', [0.8, 0.7, 0.48]).box(v3(), v3(0.045, 0.07, 0.004), 0.003); k.use('enamel', [0.55, 0.1, 0.08]).box(v3(0, 0.02, 0), v3(0.03, 0.006, 0.0055), 0.001).box(v3(0, -0.015, 0), v3(0.024, 0.004, 0.0055), 0.001); }); }
  k.use('hide', TAN); tube(k, [v3(0, 0.3, 0), v3(0, 0.66, 0)], 0.035, 10); return k;
}
/** Origin where the shaft leaves the bag. */
export function brolly() {
  const k = new Kit(); k.uvs = 1.2; const A: Rgb = [0.05, 0.32, 0.36], B: Rgb = [0.84, 0.78, 0.62], N = 8, R = 1.12, prof = (r: number) => 0.98 - 0.42 * (r / R) ** 2; k.use('hide', [0.3, 0.15, 0.06]).cyl(v3(0, -0.1, 0), v3(0, 0.98, 0), 0.024, 0.02, 10); k.use('metal', GOLD).cyl(v3(0, 0.96, 0), v3(0, 1.16, 0), 0.03, 0.006, 10); k.at(v3(0, 0.975, 0), undefined, () => k.torus(0.04, 0.014, 14, 6)); k.at(v3(0, 0.5, 0), undefined, () => k.torus(0.034, 0.016, 14, 6));
  // eight panels, hanging through a little between the ribs, seen from both sides
  const at = (i: number, j: number, u: number) => { const a = ((i + u) / N) * P * 2, r = (j / 5) * R, sag = Math.sin(u * P), q = r * (1 - 0.075 * sag * (j / 5)); return v3(Math.sin(a) * q, prof(r) - 0.05 * sag * (j / 5), Math.cos(a) * q); };
  for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) for (let m = 0; m < 4; m++) { const a = at(i, j, m / 4), b = at(i, j + 1, m / 4), c = at(i, j + 1, (m + 1) / 4), d = at(i, j, (m + 1) / 4); k.use('cloth', i % 2 ? A : B); if (j) k.quad(a, b, c, d); else k.tri(a, b, c); k.use('cloth', i % 2 ? [0.03, 0.2, 0.23] : [0.55, 0.5, 0.4]); if (j) k.quad(d, c, b, a); else k.tri(a, c, b); }
  k.use('metal', STEEL); for (let i = 0; i < N; i++) { const a = (i / N) * P * 2, e = v3(Math.sin(a) * R, prof(R), Math.cos(a) * R), m = v3(Math.sin(a) * R * 0.5, prof(R * 0.5) - 0.02, Math.cos(a) * R * 0.5); tube(k, [v3(0, 0.955, 0), m, e.clone().add(v3(0, -0.012, 0))], 0.008, 5); k.cyl(v3(Math.sin(a) * 0.03, 0.5, Math.cos(a) * 0.03), m, 0.006, 0.006, 5); k.ball(e, v3(0.018, 0.018, 0.018), 8, 5); } return k;
}
/** Somebody's teeth, both halves, a little open. */
export function teeth() {
  const k = new Kit(); for (const s of [-1, 1]) k.at(v3(0, s * 0.045, 0.05), rx(s * 0.28), () => { k.use('hide', [0.78, 0.3, 0.32]); tube(k, Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * P; return v3(Math.cos(a) * 0.11, s * 0.02, -Math.sin(a) * 0.13); }), 0.028, 8); k.use('enamel', [0.95, 0.92, 0.84]); for (let i = 0; i < 12; i++) { const a = ((i + 0.5) / 12) * P; k.at(v3(Math.cos(a) * 0.112, -s * 0.012, -Math.sin(a) * 0.132), ry(P / 2 - a), () => k.box(v3(), v3(0.0135, 0.022, 0.01), 0.005)); } }); return k;
}

/** What the Employee of the Month wears: a carved golden picture frame around the head, with a brass plate, a rosette, and something for its trick. Made for a head at the origin that looks along -Z. */
export function portrait(trick: string) {
  const k = new Kit(); k.uvs = 0.6; const GILT: Rgb = [0.95, 0.68, 0.22], DEEP: Rgb = [0.7, 0.44, 0.13], W = 0.66, H = 0.8, side = (c: V3, h: V3, d: number) => { k.use('paint', [0.93, 0.62, 0.14]).box(c, h, 0.03); k.use('metal', DEEP).box(c.clone().add(v3(0, 0, -d)), v3(h.x * (h.x > h.y ? 0.97 : 0.45), h.y * (h.y > h.x ? 0.97 : 0.45), 0.03), 0.02); };
  for (const s of [-1, 1]) { side(v3(s * W, 0, 0), v3(0.085, H + 0.085, 0.06), 0.05); side(v3(0, s * H, 0), v3(W + 0.085, 0.085, 0.06), 0.05); k.use('metal', GILT); for (let i = 0; i < 11; i++) k.ball(v3(s * (W - 0.085), -H + 0.13 + i * ((2 * H - 0.26) / 10), -0.06), v3(0.022, 0.022, 0.022), 7, 4); for (let i = 0; i < 9; i++) k.ball(v3(-W + 0.13 + i * ((2 * W - 0.26) / 8), s * (H - 0.085), -0.06), v3(0.022, 0.022, 0.022), 7, 4); }
  for (const x of [-1, 1]) for (const y of [-1, 1]) k.at(v3(x * W, y * H, -0.05), rx(P / 2), () => { k.use('metal', GILT).torus(0.085, 0.032, 16, 6); k.torus(0.15, 0.022, 20, 5, undefined, 0, 4.6); k.ball(v3(), v3(0.05, 0.04, 0.05), 10, 6); });
  // crown with a star, plate with lines instead of letters nobody could read from there
  k.at(v3(0, H + 0.16, -0.03), undefined, () => { k.use('metal', GILT); tube(k, Array.from({ length: 9 }, (_, i) => v3(-0.3 + i * 0.075, -0.07 + Math.sin((i / 8) * P) * 0.12, 0)), 0.035, 7); k.use('paint', [0.85, 0.06, 0.07]); for (let i = 0; i < 5; i++) { const pt = (j: number, r: number): [number, number] => { const a = P / 2 + (j * P) / 5; return [Math.cos(a) * r, 0.14 + Math.sin(a) * r]; }; k.plate([[0, 0.14], pt(i * 2 - 1, 0.085), pt(i * 2, 0.21), pt(i * 2 + 1, 0.085)], 0.035); } });
  k.use('metal', [0.86, 0.66, 0.34]).box(v3(0, -H - 0.17, -0.06), v3(0.42, 0.1, 0.02), 0.02); k.use('enamel', [0.12, 0.07, 0.04]); k.box(v3(0, -H - 0.14, -0.083), v3(0.31, 0.018, 0.004), 0.003); k.box(v3(0, -H - 0.2, -0.083), v3(0.2, 0.013, 0.004), 0.003); k.use('metal', SILVER); for (const s of [-1, 1]) k.ball(v3(s * 0.37, -H - 0.17, -0.08), v3(0.018, 0.018, 0.012), 7, 4);
  for (const s of [-1, 1]) { k.use('metal', DEEP); tube(k, [v3(s * W, 0.1, 0.04), v3(s * (W - 0.1), 0.06, 0.24), v3(s * 0.34, 0, 0.32)], 0.025, 6); }
  if (trick === 'mends') for (let i = 0; i < 26; i++) { const a = (i / 26) * P * 2, c = Math.cos(a), s = Math.sin(a), e = Math.max(Math.abs(c), Math.abs(s)), p = v3((c / e) * W, (s / e) * H, -0.1); k.at(p, rz(a + (i % 2 ? 0.7 : -0.7)).mul(rx((i % 3) * 0.3 - 0.3)), () => { k.use('hide', i % 3 ? [0.16, 0.42, 0.12] : [0.24, 0.56, 0.16]).ball(v3(0, 0.1, 0), v3(0.055, 0.13, 0.016), 8, 6); }); if (i % 4 === 0) k.use('glow', [0.55, 1, 0.3]).ball(p.clone().add(v3(0, 0, -0.05)), v3(0.032, 0.032, 0.032), 7, 5); }
  if (trick === 'whistle') k.at(v3(-0.86, -0.25, -0.5), ry(0.35).mul(rx(-0.3)), () => { k.use('metal', GILT).at(v3(0, 0, 0), rz(P / 2), () => { k.lathe([[0.001, -0.12], [0.17, -0.11], [0.18, 0.11], [0.001, 0.12]], 22); }); k.box(v3(0, 0.13, 0.17), v3(0.1, 0.05, 0.19), 0.02); k.use('enamel', BLACK).box(v3(0, 0.17, 0.04), v3(0.075, 0.03, 0.04), 0.01); k.use('cloth', [0.72, 0.06, 0.08]); tube(k, [v3(0, -0.17, 0), v3(0.12, -0.5, 0.12), v3(0.5, -0.5, 0.4)], 0.02, 6); }, v3(1.7, 1.7, 1.7));
  if (trick === 'boss') k.at(v3(-0.95, -0.85, -0.45), ry(0.35).mul(rx(0.35)), () => { k.use('hide', [0.35, 0.2, 0.1]).box(v3(), v3(0.26, 0.36, 0.02), 0.02); k.use('cloth', WHITE).box(v3(0, -0.03, -0.024), v3(0.22, 0.29, 0.006), 0.004); k.use('enamel', [0.2, 0.25, 0.35]); for (let i = 0; i < 7; i++) k.box(v3(i % 3 ? 0.02 : 0, 0.16 - i * 0.065, -0.032), v3(0.14, 0.007, 0.002), 0.001); k.use('enamel', [0.7, 0.08, 0.06]); for (let i = 0; i < 5; i++) k.box(v3(-0.17, 0.16 - i * 0.065, -0.032), v3(0.014, 0.014, 0.002), 0.001); k.use('metal', SILVER).box(v3(0, 0.31, -0.03), v3(0.1, 0.035, 0.02), 0.01); });
  return k;
}
/** Ironed until it stands by itself: collar, shirt front and cuffs of a starched Porter. */
export function starch() {
  const k = new Kit(); k.uvs = 0.7; const C: Rgb = [0.8, 0.8, 0.78], B: Rgb = [0.55, 0.64, 0.78];
  k.at(v3(0, -0.2, -1.04), rx(-0.04), () => { k.use('cloth', C).plate([[-0.55, -0.85], [0.55, -0.85], [0.78, -0.3], [0.72, 0.5], [0.3, 0.8], [-0.3, 0.8], [-0.72, 0.5], [-0.78, -0.3]], 0.035); for (let i = -4; i <= 4; i++) { const h = [0.72, 0.7, 0.66, 0.58, 0.42][Math.abs(i)]; k.use('cloth', i % 2 ? B : C).box(v3(i * 0.15, -0.05, -0.045), v3(0.055, h, 0.014), 0.008); } k.use('metal', GOLD); for (let i = 0; i < 4; i++) k.ball(v3(0, 0.42 - i * 0.3, -0.075), v3(0.045, 0.045, 0.022), 10, 5); });
  // wing collar around the neck, bow tie that would not bend for anybody
  k.use('cloth', C); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const a = s * (0.16 + i * 0.3), q = ry(P - a + P); k.at(v3(Math.sin(a) * 0.62, 0.86, -Math.cos(a) * 0.62 - 0.02), q, () => k.box(v3(), v3(0.105, i ? 0.17 : 0.1, 0.02), 0.008)); if (!i) k.at(v3(s * 0.2, 0.83, -0.68), ry(-s * 0.3), () => k.plate(s > 0 ? [[-0.1, 0.1], [-0.12, -0.02], [0.13, -0.13], [0.1, 0.1]] : [[-0.1, 0.1], [-0.13, -0.13], [0.12, -0.02], [0.1, 0.1]], 0.016)); }
  k.at(v3(0, 0.68, -1.02), undefined, () => { k.use('cloth', [0.1, 0.1, 0.14]); for (const s of [-1, 1]) k.at(v3(s * 0.17, 0, 0), rz(s * 0.12), () => k.plate(s > 0 ? [[-0.13, -0.045], [0.18, -0.13], [0.18, 0.13], [-0.13, 0.045]] : [[-0.18, -0.13], [0.13, -0.045], [0.13, 0.045], [-0.18, 0.13]], 0.035)); k.ball(v3(), v3(0.06, 0.065, 0.06), 10, 6); });
  return k;
}
/** A block of ice with a Porter in it, and one of its splinters. */
export function icecube(part = false) {
  const k = new Kit(); k.uvs = 0.5; const r = (i: number) => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5; return x - Math.floor(x); };
  if (part) { k.use('ice', [0.2, 0.33, 0.42]).at(v3(), rz(0.4), () => k.box(v3(), v3(0.34, 0.24, 0.28), 0.07)); return k; }
  k.use('glass', [0.1, 0.17, 0.21]).box(v3(0, 0.1, 0), v3(1.28, 1.55, 1.22), 0.14); k.use('ice', [0.24, 0.38, 0.47]); for (let i = 0; i < 9; i++) { const a = (i / 9) * P * 2, u = r(i) * 2.4 - 1.1; k.at(v3(Math.cos(a) * 1.2, u, Math.sin(a) * 1.15), ry(-a).mul(rz(r(i + 20) * 1.2)), () => k.box(v3(), v3(0.3 + r(i + 40) * 0.22, 0.34 + r(i + 60) * 0.3, 0.32), 0.09)); }
  for (let i = 0; i < 7; i++) k.cyl(v3(-0.9 + i * 0.3, -1.4, 0.5 - (i % 3) * 0.5), v3(-0.9 + i * 0.3, -1.85 - r(i) * 0.5, 0.5 - (i % 3) * 0.5), 0.09, 0.008, 7); return k;
}
/** The Housekeeper: a canister vacuum cleaner with a maid's cap, an apron and a feather duster. The nozzle and the bag are parts of their own. */
export function keeper() {
  const k = new Kit(); k.uvs = 0.5; const BLUE: Rgb = [0.3, 0.5, 0.64], CREAM: Rgb = [0.86, 0.8, 0.68], ROSE: Rgb = [0.8, 0.36, 0.36];
  // the canister lies on its runners
  k.at(v3(0, -0.35, 0.1), rx(-P / 2), () => {
    k.use('enamel', BLUE).lathe([[0.001, -0.95], [0.3, -0.93], [0.5, -0.82], [0.6, -0.6], [0.63, -0.2], [0.63, 0.35], [0.58, 0.6], [0.44, 0.78], [0.27, 0.86], [0.14, 0.87]], 30); k.use('metal', STEEL); for (const [y, r] of [[-0.58, 0.61], [0.42, 0.63], [0.84, 0.28]]) k.at(v3(0, y, 0), undefined, () => k.torus(r, 0.026, 36, 7));
    // apron around the belly, with a hem and a pocket
    const a0 = P * 0.3, a1 = P * 1.7; k.use('cloth', WHITE).lathe([[0.645, -0.42], [0.652, -0.1], [0.65, 0.2], [0.644, 0.34]], 30, a0, a1); k.lathe(([[0.644, 0.34], [0.65, 0.2], [0.652, -0.1], [0.645, -0.42]] as Prof).map(([r, y]) => [r - 0.01, y]), 30, a0, a1);
    for (let i = 0; i <= 22; i++) { const a = a0 + ((a1 - a0) * i) / 22; k.ball(v3(Math.sin(a) * 0.655, -0.44, Math.cos(a) * 0.655), v3(0.05, 0.045, 0.05), 8, 5); }
  });
  for (const s of [-1, 1]) k.at(v3(s * 0.17, 0.3, 0.14), rz(-s * 0.5), () => { k.use('cloth', WHITE).ball(v3(s * 0.11, 0.02, 0), v3(0.15, 0.075, 0.1), 12, 7); k.box(v3(s * 0.1, -0.05, 0.16), v3(0.045, 0.012, 0.16), 0.008, rx(0.2)); }); k.use('cloth', WHITE).ball(v3(0, 0.29, 0.14), v3(0.06, 0.055, 0.06), 10, 6);
  k.use('enamel', ROSE).cyl(v3(0.5, -0.62, -0.05), v3(0.62, -0.28, -0.05), 0.075, 0.07, 14).cyl(v3(0.62, -0.28, -0.05), v3(0.635, -0.235, -0.05), 0.03, 0.03, 8); k.use('metal', GOLD).box(v3(0.64, -0.2, -0.09), v3(0.035, 0.03, 0.07), 0.01); k.use('cloth', [0.9, 0.72, 0.2]).box(v3(-0.63, -0.38, -0.02), v3(0.03, 0.12, 0.13), 0.012, rz(-0.2));
  // runners like a sled, the jets that carry it
  for (const s of [-1, 1]) { k.use('metal', STEEL); tube(k, [v3(s * 0.42, -0.86, -0.92), v3(s * 0.42, -1.04, -0.78), v3(s * 0.42, -1.1, -0.5), v3(s * 0.42, -1.1, 0.75), v3(s * 0.42, -1.0, 0.95)], 0.045, 9); for (const z of [-0.35, 0.55]) k.cyl(v3(s * 0.36, -0.82, z), v3(s * 0.42, -1.1, z), 0.035, 0.035, 8); k.use('metal', BRASS).cyl(v3(s * 0.2, -0.88, 0.1), v3(s * 0.22, -1.08, 0.1), 0.1, 0.14, 16, false); k.use('glow', [1, 0.55, 0.15]).ball(v3(s * 0.22, -1.03, 0.1), v3(0.1, 0.03, 0.1), 12, 5); }
  // hose in front, ring for the bag at the back
  k.use('hide', [0.1, 0.1, 0.12]).cyl(v3(0, -0.35, -0.74), v3(0, -0.35, -1.5), 0.17, 0.15, 16); for (let i = 0; i < 9; i++) k.at(v3(0, -0.35, -0.8 - i * 0.082), rx(P / 2), () => k.torus(0.175 - i * 0.002, 0.03, 14, 5)); k.use('metal', GOLD).at(v3(0, 0.1, 0.72), rx(0.75), () => k.torus(0.2, 0.05, 22, 8)); k.use('metal', GUN).cyl(v3(0, -0.15, 0.55), v3(0, 0.1, 0.72), 0.19, 0.17, 16);
  // head: round, with cheeks, a neat row of slots for a mouth, and glasses
  k.use('metal', STEEL).cyl(v3(0, 0.2, -0.3), v3(0, 0.4, -0.34), 0.13, 0.16, 16); k.use('enamel', CREAM).ball(v3(0, 0.68, -0.38), v3(0.4, 0.37, 0.38), 28, 16);
  for (const s of [-1, 1]) {
    k.at(v3(s * 0.155, 0.72, -0.715), ry(-s * 0.3), () => { k.use('metal', GOLD).at(v3(), rx(P / 2), () => k.torus(0.115, 0.02, 22, 6)); k.use('glow', [1, 0.5, 0.12]).ball(v3(0, 0, -0.005), v3(0.085, 0.085, 0.03), 14, 6); k.use('glass', [0.3, 0.12, 0.04]).ball(v3(0, 0, -0.01), v3(0.105, 0.105, 0.05), 16, 6); k.use('hide', BLACK); for (let i = -1; i <= 1; i++) k.cyl(v3(i * 0.05 + s * 0.02, 0.115, 0), v3(i * 0.085 + s * 0.045, 0.185, -0.045), 0.012, 0.003, 5); });
    k.use('enamel', [0.86, 0.42, 0.38]).ball(v3(s * 0.27, 0.57, -0.645), v3(0.06, 0.045, 0.03), 12, 6); k.use('metal', GOLD).ball(v3(s * 0.4, 0.6, -0.36), v3(0.03, 0.05, 0.03), 8, 6); k.use('hide', [0.2, 0.1, 0.05]).ball(v3(s * 0.33, 0.8, -0.24), v3(0.11, 0.16, 0.2), 12, 8);
  }
  k.use('metal', GOLD).box(v3(0, 0.735, -0.752), v3(0.05, 0.012, 0.012), 0.005); k.use('hide', BLACK); for (let i = -2; i <= 2; i++) k.box(v3(i * 0.042, 0.52 + Math.abs(i) * 0.008, -0.725 + Math.abs(i) * 0.006), v3(0.011, 0.032, 0.014), 0.004); k.use('hide', [0.2, 0.1, 0.05]).ball(v3(0, 0.78, 0.0), v3(0.2, 0.19, 0.16), 16, 9);
  // cap with two rows of frills and a ribbon
  k.at(v3(0, 0.98, -0.36), rx(-0.16), () => { k.use('cloth', WHITE).lathe([[0.33, -0.02], [0.34, 0.05], [0.3, 0.16], [0.18, 0.24], [0.001, 0.26]], 28); for (const [R, y, n, h] of [[0.36, 0.0, 20, 0.085], [0.33, 0.09, 18, 0.07]]) for (let i = 0; i < n; i++) { const a = (i / n) * P * 2; k.at(v3(Math.sin(a) * R, y, Math.cos(a) * R), ry(a).mul(rx(0.35)), () => k.ball(v3(0, h * 0.5, 0), v3(0.06, h, 0.022), 7, 5)); } k.use('cloth', WINE).at(v3(0, 0.075, 0), undefined, () => k.torus(0.347, 0.02, 30, 6)); });
  // left arm with the feather duster, right arm on the hose
  k.use('enamel', BLUE).ball(v3(-0.62, 0.02, -0.38), v3(0.15, 0.15, 0.15), 14, 8).ball(v3(0.62, 0.02, -0.38), v3(0.15, 0.15, 0.15), 14, 8); k.use('metal', STEEL); tube(k, [v3(-0.64, 0.02, -0.4), v3(-0.95, 0.06, -0.5), v3(-0.98, 0.34, -0.82)], 0.055, 9); tube(k, [v3(0.64, 0.02, -0.4), v3(0.78, -0.22, -0.75), v3(0.24, -0.3, -1.18)], 0.055, 9); k.use('cloth', WHITE).ball(v3(-0.98, 0.36, -0.84), v3(0.085, 0.085, 0.085), 12, 7).ball(v3(0.22, -0.3, -1.19), v3(0.09, 0.1, 0.1), 12, 7);
  k.use('hide', WOOD).cyl(v3(-0.98, 0.2, -0.78), v3(-0.99, 0.72, -0.98), 0.03, 0.026, 9); for (let i = 0; i < 46; i++) { const a = i * 2.39996, u = (i % 23) / 23, r = Math.sin((0.15 + u * 0.85) * P * 0.62); k.use('cloth', i % 3 ? [0.85, 0.42, 0.14] : [0.93, 0.62, 0.3]); const b = v3(-0.99, 0.68 + u * 0.34, -0.97 - u * 0.13); k.cyl(b, b.clone().add(v3(Math.cos(a) * 0.25 * r, 0.1 + u * 0.1, Math.sin(a) * 0.25 * r)), 0.045, 0.006, 5); }
  return k;
}
/** Opening towards -Z, 0.6 m in front of its root. */
export function nozzle() {
  const k = new Kit(); k.uvs = 1; const A = (x: number, y: number, z: number) => [v3(-x, y, z), v3(x, y, z), v3(x, -y, z), v3(-x, -y, z)], ring = (a: V3[], b: V3[]) => { for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; k.quad(a[i], a[j], b[j], b[i]); } };
  const o = [A(0.17, 0.15, 0.02), A(0.2, 0.16, -0.12), A(0.5, 0.2, -0.42), A(0.56, 0.23, -0.58)], flip = (l: V3[]) => l.slice().reverse();
  k.use('metal', STEEL).cyl(v3(0, 0, 0.2), v3(0, 0, -0.04), 0.155, 0.165, 18); k.use('enamel', [0.5, 0.07, 0.09]); for (let i = 0; i < 3; i++) ring(o[i], o[i + 1]); k.use('enamel', [0.03, 0.03, 0.035]); for (let i = 0; i < 3; i++) ring(flip(o[i].map((p) => v3(p.x * 0.94, p.y * 0.88, p.z))), flip(o[i + 1].map((p) => v3(p.x * 0.95, p.y * 0.9, p.z))));
  k.use('metal', GOLD); for (const y of [-1, 1]) k.box(v3(0, y * 0.225, -0.575), v3(0.57, 0.016, 0.022), 0.006); for (const x of [-1, 1]) k.box(v3(x * 0.555, 0, -0.575), v3(0.016, 0.235, 0.022), 0.006); k.use('hide', [0.5, 0.36, 0.17]); for (let i = 0; i < 26; i++) for (const y of [-1, 1]) k.cyl(v3(-0.52 + i * 0.0416, y * 0.205, -0.58), v3(-0.53 + i * 0.0424, y * 0.215, -0.69 - (i % 3) * 0.012), 0.014, 0.005, 4);
  k.use('metal', GUN).cyl(v3(-0.42, -0.24, -0.34), v3(-0.34, -0.24, -0.34), 0.07, 0.07, 14).cyl(v3(0.34, -0.24, -0.34), v3(0.42, -0.24, -0.34), 0.07, 0.07, 14); return k;
}
/** Cloth bag with stripes and patches. Root at the ring, grows along +Y, 1 wide and 1.5 long when it is neither empty nor full. */
export function dustbag() {
  const k = new Kit(); k.uvs = 1.4; const C: Rgb = [0.78, 0.7, 0.55], S: Rgb = [0.46, 0.12, 0.15], prof: Prof = [[0.17, -0.03], [0.19, 0.06], [0.3, 0.18], [0.45, 0.36], [0.55, 0.6], [0.57, 0.85], [0.5, 1.12], [0.34, 1.34], [0.14, 1.45], [0.001, 1.47]], n = 18;
  for (let i = 0; i < n; i++) { const a = (i / n) * P * 2, b = ((i + 1) / n) * P * 2; k.use('cloth', i % 3 === 0 ? S : C).lathe(prof.map(([r, y]) => [r * (1 + 0.02 * Math.sin(i * 2.3)), y] as [number, number]), 3, a, b); }
  k.use('hide', ROPE); k.at(v3(0, 0.07, 0), undefined, () => k.torus(0.2, 0.028, 22, 6)); k.at(v3(0, 1.43, 0), undefined, () => k.torus(0.13, 0.022, 16, 6));
  for (const [a, y, r, c] of [[0.5, 0.75, 0.57, [0.25, 0.4, 0.5]], [2.5, 1.0, 0.545, [0.75, 0.5, 0.2]], [4.4, 0.6, 0.55, [0.35, 0.45, 0.25]]] as [number, number, number, Rgb][]) k.at(v3(Math.sin(a) * r, y, Math.cos(a) * r), ry(a).mul(rz(0.3)), () => { k.use('cloth', c).box(v3(0, 0, 0), v3(0.13, 0.11, 0.022), 0.015); k.use('hide', WHITE); for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) k.box(v3(i * 0.05, s * 0.11, 0.022), v3(0.006, 0.022, 0.005), 0.002).box(v3(s * 0.13, i * 0.042, 0.022), v3(0.022, 0.006, 0.005), 0.002); });
  k.use('metal', GOLD).at(v3(0, 0.95, 0.58), rz(0.5), () => { k.cyl(v3(-0.1, 0, 0.01), v3(0.1, 0, 0.01), 0.009, 0.009, 6).cyl(v3(-0.1, 0.035, 0.01), v3(0.1, 0.035, 0.01), 0.009, 0.009, 6); k.ball(v3(0.1, 0.018, 0.01), v3(0.03, 0.03, 0.014), 10, 5); });
  return k;
}
