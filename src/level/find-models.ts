/** What the hotel has kept ready for the pilot it booked nineteen days ago: a uniform, a hook, a locker, a bowl of soup, and the telex that asked for the pilot. Used by several chapters. */
import { Quat, V3, v3 } from '../core/math';
import { Kit, Rgb } from '../render/kit';

const BRASS: Rgb = [0.84, 0.63, 0.3], GOLD: Rgb = [0.95, 0.74, 0.34], STEEL: Rgb = [0.55, 0.57, 0.6], INK: Rgb = [0.07, 0.06, 0.06], WOOD: Rgb = [0.4, 0.22, 0.12], PAPER: Rgb = [0.94, 0.9, 0.78], WINE: Rgb = [0.5, 0.06, 0.09], NEW: Rgb = [0.72, 0.13, 0.15], TEAL: Rgb = [0.12, 0.42, 0.42], WHITE: Rgb = [0.94, 0.92, 0.87], ORANGE: Rgb = [1, 0.42, 0.08], PLATE: Rgb = [0.95, 0.86, 0.6];
const P = Math.PI, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);

/* ---------------------------------------------------------------- letters from straight bars, 1 high */
type Bar = [number, number, number, number];
const ABC: Record<string, [number, Bar[]]> = {
  A: [0.7, [[0, 0, 0.35, 1], [0.35, 1, 0.7, 0], [0.14, 0.36, 0.56, 0.36]]], E: [0.56, [[0, 0, 0, 1], [0, 1, 0.56, 1], [0, 0.52, 0.46, 0.52], [0, 0, 0.56, 0]]], I: [0, [[0, 0, 0, 1]]], K: [0.6, [[0, 0, 0, 1], [0, 0.42, 0.6, 1], [0.16, 0.56, 0.62, 0]]], L: [0.54, [[0, 0, 0, 1], [0, 0, 0.54, 0]]],
  M: [0.78, [[0, 0, 0, 1], [0, 1, 0.39, 0.34], [0.39, 0.34, 0.78, 1], [0.78, 1, 0.78, 0]]], O: [0.68, [[0, 0.16, 0, 0.84], [0.68, 0.16, 0.68, 0.84], [0.16, 1, 0.52, 1], [0.16, 0, 0.52, 0], [0, 0.84, 0.16, 1], [0.52, 1, 0.68, 0.84], [0, 0.16, 0.16, 0], [0.52, 0, 0.68, 0.16]]],
  P: [0.6, [[0, 0, 0, 1], [0, 1, 0.48, 1], [0.48, 1, 0.6, 0.88], [0.6, 0.88, 0.6, 0.6], [0.6, 0.6, 0.48, 0.48], [0.48, 0.48, 0, 0.48]]], R: [0.62, [[0, 0, 0, 1], [0, 1, 0.48, 1], [0.48, 1, 0.6, 0.88], [0.6, 0.88, 0.6, 0.62], [0.6, 0.62, 0.48, 0.5], [0.48, 0.5, 0, 0.5], [0.3, 0.5, 0.62, 0]]], T: [0.66, [[0, 1, 0.66, 1], [0.33, 1, 0.33, 0]]], W: [0.9, [[0, 1, 0.22, 0], [0.22, 0, 0.45, 0.7], [0.45, 0.7, 0.68, 0], [0.68, 0, 0.9, 1]]],
  '1': [0.2, [[0, 0.8, 0.2, 1], [0.2, 1, 0.2, 0]]], '2': [0.56, [[0, 0.84, 0.16, 1], [0.16, 1, 0.42, 1], [0.42, 1, 0.56, 0.84], [0.56, 0.84, 0.56, 0.62], [0.56, 0.62, 0, 0], [0, 0, 0.58, 0]]], '3': [0.56, [[0, 1, 0.56, 1], [0.56, 1, 0.26, 0.58], [0.26, 0.58, 0.56, 0.4], [0.56, 0.4, 0.56, 0.16], [0.56, 0.16, 0.4, 0], [0.4, 0, 0, 0.06]]],
  '4': [0.62, [[0.46, 0, 0.46, 1], [0.46, 1, 0, 0.3], [0, 0.3, 0.64, 0.3]]], '6': [0.58, [[0.46, 1, 0.1, 0.62], [0.1, 0.62, 0, 0.36], [0, 0.36, 0, 0.14], [0, 0.14, 0.14, 0], [0.14, 0, 0.44, 0], [0.44, 0, 0.58, 0.14], [0.58, 0.14, 0.58, 0.38], [0.58, 0.38, 0.44, 0.52], [0.44, 0.52, 0.06, 0.52]]], ' ': [0.3, []],
};
/** a word in the middle of c, in the plane of x and y, h high */
function word(k: Kit, t: string, c: V3, h: number, fat = 0.075) {
  const w = [...t].reduce((n, x) => n + ABC[x][0] + 0.34, -0.34) * h; let x = c.x - w / 2;
  for (const ch of t) { const [cw, bars] = ABC[ch]; for (const [x0, y0, x1, y1] of bars) { const dx = (x1 - x0) * h, dy = (y1 - y0) * h; k.box(v3(x + ((x0 + x1) / 2) * h, c.y + ((y0 + y1) / 2 - 0.5) * h, c.z), v3(Math.hypot(dx, dy) / 2 + fat * h * 0.8, fat * h, 0.006), 0, rz(Math.atan2(dy, dx))); } x += (cw + 0.34) * h; }
}
/** brass plate with a word */
const sign = (k: Kit, t: string, c: V3, hw: number, hh: number, h: number) => { k.use('metal', GOLD).box(c, v3(hw, hh, 0.03), 0.015); k.use('enamel', PLATE).box(v3(c.x, c.y, c.z + 0.002), v3(hw - hh * 0.12, hh * 0.88, 0.031), 0.004); k.use('paint', INK); word(k, t, v3(c.x, c.y, c.z + 0.036), h, 0.085); };

/* ---------------------------------------------------------------- the uniform, collar at y = 0, looks along +z, about 1.7 m long */
function jacket(k: Kit, long: boolean) {
  k.at(v3(), undefined, () => {
    k.use('cloth', WINE).lathe([[0.6, -1.72], [0.55, -1.25], [0.47, -0.95], [0.5, -0.6], [0.62, -0.28], [0.56, -0.12], [0.3, -0.03], [0.24, 0]], 28); k.use('cloth', [0.3, 0.03, 0.05]).lathe([[0.02, -1.6], [0.58, -1.71]], 24);
    k.use('cloth', GOLD).lathe([[0.245, -0.03], [0.26, 0.1], [0.235, 0.1]], 24); k.use('cloth', GOLD).lathe([[0.615, -1.72], [0.61, -1.66], [0.59, -1.64]], 28); k.use('hide', INK).lathe([[0.485, -1.02], [0.492, -0.96], [0.485, -0.9]], 28);
  }, v3(1, 1, 0.62));
  // two rows of buttons, and the belt buckle
  k.use('metal', GOLD); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const y = -0.24 - i * 0.145, r = 0.355 - Math.abs(i - 1.2) * 0.018; k.ball(v3(s * (0.13 + (4 - i) * 0.014), y, r), v3(0.032, 0.032, 0.02), 10, 6); } k.box(v3(0, -0.96, 0.31), v3(0.07, 0.055, 0.02), 0.012);
  for (const s of [-1, 1]) {
    const a = v3(s * 0.56, -0.2, 0), hand = v3(s * 0.74, -1.02, 0.1), d = hand.clone().sub(a), at = (t: number) => a.clone().addS(d, t);
    k.use('cloth', WINE).ball(a, v3(0.17, 0.16, 0.17), 16, 10); k.cyl(a, at(1), 0.165, 0.125, 16); if (long) { k.use('cloth', NEW).cyl(at(1), at(1.34), 0.126, 0.122, 16); } const e = long ? 1.34 : 1; k.use('cloth', GOLD).cyl(at(e - 0.07), at(e), 0.134, 0.136, 16); k.use('cloth', [0.2, 0.02, 0.03]).cyl(at(e), at(e + 0.004), 0.11, 0.11, 14);
    // epaulettes with a fringe
    k.use('cloth', GOLD).box(v3(s * 0.52, -0.06, 0), v3(0.17, 0.02, 0.12), 0.015, rz(-s * 0.35)); for (let i = 0; i < 7; i++) { const t = (i / 6 - 0.5) * 0.22; k.cyl(v3(s * 0.68, -0.13, t), v3(s * 0.705, -0.24, t), 0.014, 0.012, 6); }
  }
  // name plate on the chest
  sign(k, 'MARR', v3(0.2, -0.42, 0.37), 0.125, 0.045, 0.055);
}
const cap = (k: Kit, c: V3, col: Rgb, tilt = 0) => k.at(c, rz(tilt), () => { k.use('cloth', col).lathe([[0.205, 0], [0.225, 0.19], [0.215, 0.21], [0.01, 0.225]], 24); k.use('cloth', GOLD).lathe([[0.212, 0.0], [0.216, 0.045], [0.209, 0.05]], 24); k.use('metal', GOLD).ball(v3(0, 0.12, 0.215), v3(0.045, 0.05, 0.02), 10, 6); });
/** on a tailor's stand, feet at y = 0, 3.3 high */
function stand() {
  const k = new Kit(); k.use('metal', BRASS).lathe([[0.5, 0], [0.5, 0.05], [0.12, 0.12], [0.05, 0.2]], 28); k.cyl(v3(0, 0.1, 0), v3(0, 2.75, 0), 0.035, 0.035, 12); k.use('paint', WOOD).lathe([[0.16, 2.68], [0.18, 2.84], [0.08, 2.92], [0.1, 2.98], [0.02, 3.05]], 18);
  k.at(v3(0, 2.7, 0), undefined, () => jacket(k, false)); cap(k, v3(0.03, 2.98, 0), WINE, -0.1);
  k.use('metal', BRASS).cyl(v3(0, 0.55, 0.03), v3(0, 0.55, 0.16), 0.02, 0.02, 8); sign(k, 'MARR', v3(0, 0.55, 0.19), 0.42, 0.15, 0.17); return k;
}
/** the same one on a hanger, sleeves let out, hook at y = 0 */
function hung() { const k = new Kit(); k.use('metal', STEEL).cyl(v3(0, 0, 0), v3(0, -0.26, 0), 0.014, 0.014, 8); k.use('paint', WOOD).box(v3(0.25, -0.31, 0), v3(0.27, 0.03, 0.025), 0.015, rz(-0.2)).box(v3(-0.25, -0.31, 0), v3(0.27, 0.03, 0.025), 0.015, rz(0.2)); k.at(v3(0, -0.28, 0), undefined, () => jacket(k, true)); return k; }
/** board of the porters with four hooks: 12, 13 and 14, and a new one. Middle at 0, 3.5 wide, hooks at z = 0.22 */
export const HOOK_X = 1.16;
function board() {
  const k = new Kit(); k.use('paint', WOOD).box(v3(0, 0, 0), v3(1.75, 0.26, 0.05), 0.03); k.use('metal', BRASS); for (const y of [-0.26, 0.26]) k.box(v3(0, y, 0.01), v3(1.79, 0.02, 0.06), 0.01);
  ['12', '13', '14'].forEach((t, i) => { const x = -1.2 + i * 0.72; k.use('enamel', PLATE).box(v3(x, 0.1, 0.055), v3(0.13, 0.075, 0.01), 0.008); k.use('paint', INK); word(k, t, v3(x, 0.1, 0.07), 0.09, 0.09); peg(k, x); if (i !== 1) cap(k, v3(x, -0.24, 0.3), i ? TEAL : WINE, 0.25); });
  sign(k, 'MARR', v3(HOOK_X, 0.1, 0.07), 0.4, 0.13, 0.15); peg(k, HOOK_X); return k;
}
const peg = (k: Kit, x: number) => { k.use('metal', BRASS).cyl(v3(x, -0.1, 0.04), v3(x, -0.13, 0.24), 0.025, 0.02, 10); k.ball(v3(x, -0.11, 0.25), v3(0.036, 0.036, 0.036), 10, 7); };

/* ---------------------------------------------------------------- locker number 64, open, feet at y = 0, 3 high, looks along +z */
function locker() {
  const k = new Kit(), W = 0.57, H = 3, D = 0.55; k.use('paint', WOOD); for (const s of [-1, 1]) k.box(v3(s * (W - 0.03), H / 2, 0), v3(0.03, H / 2, D), 0.01); k.box(v3(0, H / 2, -D + 0.03), v3(W, H / 2, 0.03), 0.01); for (const y of [0.05, 2.2, H - 0.03]) k.box(v3(0, y, 0), v3(W, 0.03, D), 0.01);
  k.use('paint', TEAL).box(v3(0, 2.76, D - 0.02), v3(W, 0.24, 0.03), 0.01); sign(k, '64', v3(-0.33, 2.76, D + 0.03), 0.18, 0.13, 0.17); sign(k, 'MARR', v3(0.16, 2.76, D + 0.03), 0.28, 0.1, 0.12);
  // the door, far open
  k.at(v3(-W, 1.28, D), ry(-1.95), () => { k.use('paint', TEAL).box(v3(W, 0, 0), v3(W, 1.22, 0.03), 0.015); k.use('metal', BRASS).box(v3(W * 1.75, 0, -0.05), v3(0.03, 0.12, 0.03), 0.01).box(v3(W * 1.75, 0, 0.05), v3(0.03, 0.12, 0.03), 0.01); for (let i = 0; i < 4; i++) k.box(v3(W, 0.7 + i * 0.09, 0.032), v3(0.28, 0.018, 0.006), 0.004); });
  // light on top of the inside, like in the good lockers
  k.use('glow', [1, 0.78, 0.46]).box(v3(0, 2.15, D - 0.1), v3(0.44, 0.018, 0.03), 0.006);
  // rail with the water wings, a towel below
  k.use('metal', BRASS).cyl(v3(-W, 1.95, 0), v3(W, 1.95, 0), 0.02, 0.02, 8);
  for (const s of [-1, 1]) { k.at(v3(s * 0.23, 1.38, 0.16 + s * 0.05), ry(s * 0.35), () => { k.use('enamel', ORANGE).at(v3(), rx(P / 2), () => k.torus(0.155, 0.095, 26, 14)); k.at(v3(0, 0, 0), rx(P / 2), () => k.torus(0.14, 0.07, 26, 10), v3(1, 1.9, 1)); k.use('enamel', WHITE).cyl(v3(0.2, 0.1, 0.04), v3(0.24, 0.13, 0.13), 0.022, 0.018, 8); }); k.use('cloth', PAPER).cyl(v3(s * 0.23, 1.95, 0), v3(s * 0.23, 1.6, 0.14), 0.007, 0.007, 5); }
  k.use('cloth', WHITE); for (let i = 0; i < 4; i++) k.box(v3(0.02 - (i % 2) * 0.02, 0.15 + i * 0.13, 0.05), v3(0.4, 0.062, 0.34), 0.05); k.use('cloth', TEAL); for (let i = 0; i < 4; i++) k.box(v3(0.28 - (i % 2) * 0.02, 0.15 + i * 0.13, 0.05), v3(0.03, 0.064, 0.342), 0.05); return k;
}

/* ---------------------------------------------------------------- the sixty-fourth bowl, with a card: stands at y = 0, looks along +z */
function soup() {
  const k = new Kit(); k.at(v3(0.62, 0, 0), undefined, () => { k.use('enamel', [0.95, 0.9, 0.76]).lathe([[0.02, 0.0], [0.2, 0], [0.2, 0.04], [0.4, 0.2], [0.44, 0.31], [0.42, 0.33], [0.38, 0.3]], 30); k.use('enamel', TEAL).lathe([[0.428, 0.25], [0.445, 0.29], [0.44, 0.31]], 30); k.use('enamel', [0.92, 0.42, 0.1]).lathe([[0.4, 0.26], [0.001, 0.265]], 26); for (const [x, z, r] of [[0.1, 0.06, 0.05], [-0.14, -0.05, 0.06], [-0.02, 0.17, 0.045], [0.18, -0.12, 0.05]]) k.use('enamel', [1, 0.55, 0.12]).ball(v3(x, 0.27, z), v3(r, 0.025, r), 10, 6); k.use('metal', STEEL).cyl(v3(0.08, 0.28, 0.1), v3(0.5, 0.5, 0.22), 0.016, 0.022, 8); });
  k.at(v3(-0.62, 0.34, 0.1), rx(-0.16), () => { k.use('paint', PAPER).box(v3(), v3(0.68, 0.34, 0.012), 0.006); k.use('paint', WINE); word(k, 'TOW PILOT', v3(0, 0.13, 0.018), 0.15, 0.09); word(k, 'KEEP WARM', v3(0, -0.13, 0.018), 0.13, 0.08); }); k.use('paint', PAPER).box(v3(-0.62, 0.3, -0.1), v3(0.66, 0.31, 0.01), 0.005, rx(0.3)); return k;
}

/* ---------------------------------------------------------------- telex on a stand, a long strip of paper hangs out: feet at y = 0, 2.2 high, looks along +z */
function telex() {
  const k = new Kit(); k.use('paint', WOOD).box(v3(0, 0.62, 0), v3(0.62, 0.62, 0.42), 0.04); k.use('metal', BRASS).box(v3(0, 1.26, 0), v3(0.68, 0.03, 0.48), 0.015).box(v3(0, 0.05, 0), v3(0.66, 0.05, 0.46), 0.02); for (let i = 0; i < 7; i++) k.box(v3(0, 0.34 + i * 0.09, 0.425), v3(0.4, 0.016, 0.012), 0.006);
  k.use('hide', [0.1, 0.11, 0.12]).box(v3(0, 1.48, -0.08), v3(0.56, 0.2, 0.34), 0.07).box(v3(0, 1.76, -0.2), v3(0.5, 0.14, 0.2), 0.06); k.use('metal', STEEL).cyl(v3(-0.6, 1.82, 0.02), v3(0.6, 1.82, 0.02), 0.06, 0.06, 16); for (const s of [-1, 1]) k.cyl(v3(s * 0.6, 1.82, 0.02), v3(s * 0.68, 1.82, 0.02), 0.09, 0.09, 16);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) k.use('enamel', i === 8 && !r ? [0.8, 0.12, 0.1] : WHITE).cyl(v3(-0.36 + i * 0.09 + r * 0.02, 1.36 - r * 0.018 + 0.05, 0.32 + r * 0.07), v3(-0.36 + i * 0.09 + r * 0.02, 1.43 - r * 0.018, 0.32 + r * 0.07), 0.03, 0.028, 10);
  k.use('glow', [1, 0.62, 0.2]).ball(v3(0.42, 1.72, 0.03), v3(0.035, 0.035, 0.02), 10, 6);
  // the strip: up out of the roller, over the edge, down to the floor and there in loops
  const way: [number, number, number][] = [[0, 1.86, 0.06], [0, 2.14, 0.0], [0.01, 2.2, 0.16], [0.02, 1.9, 0.34], [0.03, 1.3, 0.58], [0.04, 0.6, 0.62], [0.05, 0.12, 0.72], [0.06, 0.03, 0.98], [0.05, 0.16, 1.24], [0.02, 0.3, 1.1], [0.0, 0.16, 0.88], [-0.04, 0.05, 1.1], [-0.1, 0.05, 1.42], [-0.14, 0.24, 1.6], [-0.18, 0.34, 1.42], [-0.2, 0.18, 1.26], [-0.26, 0.04, 1.5], [-0.32, 0.03, 1.86]], n = way.length - 1;
  const at = (t: number) => { const i = Math.min(n - 1, Math.floor(t)), f = t - i, q = (j: number) => way[Math.max(0, Math.min(n, j))]; return v3(...([0, 1, 2].map((a) => { const [p0, p1, p2, p3] = [q(i - 1)[a], q(i)[a], q(i + 1)[a], q(i + 2)[a]]; return 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); }) as [number, number, number])); };
  const S = 96, hw = 0.21, pts = Array.from({ length: S + 1 }, (_, i) => at((i / S) * n)), side = (p: V3, s: number) => v3(p.x + s * hw, p.y, p.z + s * (p.x - 0.03) * 0.5);
  for (let i = 0; i < S; i++) { const a = pts[i], b = pts[i + 1], nx = v3(0, b.z - a.z, -(b.y - a.y)).norm(), o = (p: V3, e: number) => p.clone().addS(nx, e); for (const e of [0.003, -0.003]) { const q = [o(side(a, -1), e), o(side(b, -1), e), o(side(b, 1), e), o(side(a, 1), e)]; k.use('paint', [0.8, 0.74, 0.58]); if (e < 0) k.quad(q[0], q[3], q[2], q[1]); else k.quad(q[0], q[1], q[2], q[3]); }
    // one message, again and again: a long line and a short one
    if (i % 5 < 2) { const w = i % 5 ? 0.3 : 0.82; for (const e of [0.006, -0.006]) { const c = a.clone().lerp(b, 0.3), d = a.clone().lerp(b, 0.68), q = [o(side(c, -0.82), e), o(side(d, -0.82), e), o(side(d, -0.82 + w * 2), e), o(side(c, -0.82 + w * 2), e)]; k.use('paint', INK); if (e < 0) k.quad(q[0], q[3], q[2], q[1]); else k.quad(q[0], q[1], q[2], q[3]); } } }
  return k;
}

export const finds = { laundry: { marrStand: stand }, cold: { marrBowl: soup }, baths: { marrLocker: locker }, switchboard: { towTelex: telex }, haul: { marrBoard: board, marrCoat: hung } };
