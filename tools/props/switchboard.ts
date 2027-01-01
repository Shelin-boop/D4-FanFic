// Furniture of chapter 6, The Switchboard. Same rules as models.ts: meters, origin in the middle of the base, front to +z.
import { Quat, Rng, V3, v3 } from '../../src/core/math';
import { RGB, Shape, curve } from './kit';

const TAU = Math.PI * 2, ry = (a: number) => Quat.axis(0, 1, 0, a), rx = (a: number) => Quat.axis(1, 0, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const RUBBER: RGB = [0.13, 0.12, 0.12], CLOTH: RGB = [0.5, 0.2, 0.12], CREAM: RGB = [0.93, 0.88, 0.76];

/** Cable lying in loose rings around the y axis, slightly untidy. */
function loops(s: Shape, y: number, R: number, r: number, turns: number, seed: number) {
  const g = new Rng(seed), n = turns * 14, pts: V3[] = []; for (let i = 0; i <= n; i++) { const a = (i / 14) * TAU, k = i / n, w = R * (1 + Math.sin(a * 0.37 + seed) * 0.07) + g.range(-0.008, 0.008); pts.push(v3(Math.sin(a) * w, y + r + k * (turns - 1) * r * 1.25 + Math.sin(a * 1.3) * r * 0.25, Math.cos(a) * w)); } s.tube(pts, r, 6);
}

export const MODELS: Record<string, () => Shape> = {
  /** Wooden drum with cable, standing on its rims. Axis along x. */
  cabledrum() {
    const s = new Shape(), R = 0.78, W = 0.42;
    for (const e of [-1, 1]) {
      if (e > 0) s.next(); s.at(e * W, R, 0, rz(-e * Math.PI / 2)); s.use('oak', [0.82, 0.66, 0.46], { tile: 0.9 }).lathe([[0.1, -0.035], [R, -0.035], [R, 0.035], [0.1, 0.035], [0.1, -0.035]], 32);
      s.use('oak', [0.66, 0.5, 0.34], { tile: 0.7 }); for (let i = 0; i < 4; i++) s.at(0, 0.045, 0, ry((i / 4) * Math.PI)).box(v3(0, 0, 0), v3(R * 0.96, 0.012, 0.07), 0.004).end();
      s.use('steel').lathe([[0, 0.05], [0.16, 0.05], [0.16, 0.066], [0.07, 0.07], [0.07, 0.05]], 20); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; s.cyl(v3(Math.sin(a) * 0.125, 0.06, Math.cos(a) * 0.125), v3(Math.sin(a) * 0.125, 0.085, Math.cos(a) * 0.125), 0.016, 0.016, 6); } s.end();
    }
    s.next().at(0, R, 0, rz(Math.PI / 2)); s.use('smooth', RUBBER, { tile: 0.5 }); const p: [number, number][] = [[0.2, -W + 0.04]], n = 11; for (let i = 0; i < n; i++) { const y0 = -W + 0.05 + (i * (2 * W - 0.1)) / n, h = (2 * W - 0.1) / n; for (let k = 0; k <= 4; k++) p.push([0.56 + Math.sin((k / 4) * Math.PI) * 0.032, y0 + (k / 4) * h]); } p.push([0.2, W - 0.04]); s.lathe(p, 28).end();
    s.use('smooth', RUBBER, { tile: 0.5 }).tube(curve([v3(0.1, R + 0.45, 0.36), v3(0.12, R + 0.1, 0.62), v3(0.16, 0.35, 0.72), v3(0.2, 0.05, 0.86), v3(0.05, 0.035, 1.12), v3(-0.18, 0.035, 1.2)], 14), 0.032, 8); s.use('brass').cyl(v3(-0.18, 0.035, 1.2), v3(-0.28, 0.035, 1.22), 0.036, 0.028, 10);
    return s;
  },
  /** Cable in rings on the floor. */
  coil() { const s = new Shape(); s.use('fabric', CLOTH, { tile: 0.25 }); loops(s, 0, 0.36, 0.026, 6, 2); s.next(); loops(s, 0.02, 0.3, 0.026, 4, 5); s.use('brass'); for (const a of [0.4, 2.6, 4.7]) s.at(Math.sin(a) * 0.36, 0.1, Math.cos(a) * 0.36, ry(a)).box(v3(0, 0, 0), v3(0.05, 0.12, 0.012), 0.006).end(); return s; },
  /** Ladder of the relay mechanics, with wheels. Leans back a little, stands by itself on a frame. */
  ladder() {
    const s = new Shape(), H = 3.3; s.at(0, 0, 0, rx(-0.16)); s.use('oak', [0.78, 0.56, 0.36], { tile: 1 }); for (const x of [-0.27, 0.27]) s.box(v3(x, H / 2 + 0.08, 0), v3(0.026, H / 2, 0.05), 0.01, 2);
    for (let i = 0; i < 10; i++) { const y = 0.36 + i * 0.32; s.use('oak', [0.86, 0.64, 0.42], { tile: 0.8 }).box(v3(0, y, 0.01), v3(0.25, 0.014, 0.065), 0.006); s.use('brass').box(v3(0, y + 0.016, 0.06), v3(0.22, 0.003, 0.01), 0.001); } s.use('brass'); for (const x of [-0.27, 0.27]) s.tube(curve([v3(x, H + 0.02, 0), v3(x, H + 0.18, -0.02), v3(x, H + 0.2, -0.14), v3(x, H + 0.08, -0.17)], 8), 0.016, 8); s.end();
    s.next().use('oak', [0.7, 0.5, 0.32], { tile: 1 }); for (const x of [-0.24, 0.24]) s.at(x, 0.06, -0.95, rx(0.17)).box(v3(0, 1.25, 0), v3(0.02, 1.25, 0.03), 0.006).end(); s.use('brass').cyl(v3(-0.26, 1.2, -0.76), v3(0.26, 1.2, -0.76), 0.012, 0.012, 8);
    s.use('smooth', RUBBER); for (const x of [-0.27, 0.27]) for (const z of [0.02, -0.97]) s.cyl(v3(x - 0.02, 0.065, z), v3(x + 0.02, 0.065, z), 0.065, 0.065, 16); return s;
  },
  /** Operator's headset with a horn to speak into, on its stand. */
  headset() {
    const s = new Shape(); s.use('wood', [0.7, 0.5, 0.4]).lathe([[0, 0], [0.075, 0], [0.075, 0.014], [0.03, 0.024], [0, 0.024]], 20); s.use('brass').cyl(v3(0, 0.02, 0), v3(0, 0.25, 0), 0.007, 0.007, 10).ball(v3(0, 0.255, 0), 0.013, 10, 6);
    s.next().use('steel'); const arc: V3[] = []; for (let i = 0; i <= 14; i++) { const a = -0.25 + (i / 14) * (Math.PI + 0.5); arc.push(v3(Math.cos(a) * 0.085, 0.165 + Math.sin(a) * 0.095, 0)); } s.tube(arc, 0.0055, 6); for (const e of [-1, 1]) { s.use('smooth', [0.08, 0.08, 0.09]).cyl(v3(e * 0.066, 0.135, 0), v3(e * 0.1, 0.135, 0), 0.036, 0.03, 18); s.use('brass').cyl(v3(e * 0.1, 0.135, 0), v3(e * 0.106, 0.135, 0), 0.02, 0.016, 14); }
    s.use('brass').tube(curve([v3(0.09, 0.125, 0.01), v3(0.09, 0.085, 0.05), v3(0.05, 0.065, 0.09)], 8), 0.004, 6); s.at(0.05, 0.065, 0.09, ry(-0.5).mul(rx(Math.PI / 2 - 0.4))); s.use('smooth', [0.08, 0.08, 0.09]).lathe([[0.008, 0], [0.012, 0.02], [0.022, 0.038], [0.036, 0.05], [0.031, 0.05], [0.018, 0.036], [0, 0.03]], 18, { smooth: true }).end();
    s.use('fabric', CLOTH, { tile: 0.1 }).tube(curve([v3(-0.09, 0.11, 0), v3(-0.1, 0.04, 0.03), v3(-0.06, 0.008, 0.09), v3(0.02, 0.006, 0.12), v3(0.1, 0.006, 0.1), v3(0.14, 0.006, 0.14)], 16), 0.004, 5); return s;
  },
  /** Telephone directories, 63 floors of names. */
  directories() {
    const s = new Shape(), r = new Rng(41); let y = 0; for (let i = 0; i < 7; i++) {
      if (i) s.next(); const t = r.range(0.055, 0.085), w = 0.15, d = 0.2, c: RGB = ([[0.86, 0.66, 0.16], [0.86, 0.66, 0.16], [0.62, 0.14, 0.1], [0.86, 0.66, 0.16], [0.12, 0.34, 0.32], [0.86, 0.66, 0.16], [0.78, 0.58, 0.14]] as RGB[])[i]; s.at(r.range(-0.03, 0.03), y, r.range(-0.03, 0.03), ry(r.range(-0.3, 0.3)));
      s.use('card', CREAM, { tile: 0.12 }).box(v3(0.006, t / 2, 0), v3(w - 0.006, t / 2 - 0.005, d - 0.006), 0.002); s.use('card', c, { tile: 0.5 }).box(v3(0, 0.003, 0), v3(w, 0.003, d), 0.002).box(v3(0, t - 0.003, 0), v3(w, 0.003, d), 0.002).box(v3(-w, t / 2, 0), v3(0.004, t / 2, d), 0.002); s.use('print', [1, 1, 1], { rect: [0.5, 0.25, 1, 0.375] }).quad(v3(-0.1, t + 0.0015, 0.06), v3(0.1, t + 0.0015, 0.06), v3(0.1, t + 0.0015, -0.02), v3(-0.1, t + 0.0015, -0.02)); s.end(); y += t;
    } return s;
  },
  /** Test set on wheels: dials, lamps and a row of sockets with cords. */
  testset() {
    const s = new Shape(); s.use('brass'); for (const x of [-0.42, 0.42]) for (const z of [-0.2, 0.2]) s.cyl(v3(x, 0.1, z), v3(x, 1.62, z), 0.014, 0.014, 10); for (const y of [0.32, 1.62]) for (const z of [-0.2, 0.2]) s.cyl(v3(-0.42, y, z), v3(0.42, y, z), 0.012, 0.012, 8);
    s.use('smooth', RUBBER); for (const x of [-0.42, 0.42]) for (const z of [-0.2, 0.2]) s.cyl(v3(x - 0.018, 0.06, z), v3(x + 0.018, 0.06, z), 0.06, 0.06, 14); s.use('wood', [0.8, 0.6, 0.48], { tile: 1 }).box(v3(0, 0.33, 0), v3(0.44, 0.015, 0.21), 0.006).box(v3(0, 1.14, -0.02), v3(0.41, 0.42, 0.17), 0.015, 2);
    s.next().use('paint', [0.08, 0.12, 0.12], { tile: 0.6 }).box(v3(0, 1.14, 0.155), v3(0.38, 0.39, 0.01), 0.004);
    for (const [x, y, r] of [[-0.23, 1.34, 0.1], [0, 1.34, 0.1], [0.23, 1.34, 0.1]] as const) { s.at(x, y, 0.165, rx(Math.PI / 2)); s.use('brass').lathe([[r, 0], [r, 0.02], [r * 0.88, 0.026], [r * 0.86, 0.014]], 26); s.use('card', CREAM, { tile: 0.3 }).lathe([[r * 0.87, 0.012], [0, 0.012]], 22).end(); const a = x * 5 + 0.4; s.use('smooth', [0.75, 0.08, 0.05]).box(v3(x + Math.sin(a) * r * 0.32, y - 0.015 + Math.cos(a) * r * 0.32, 0.182), v3(0.003, r * 0.42, 0.002), 0.0005, 1, rz(-a)); }
    for (let i = 0; i < 9; i++) for (let k = 0; k < 2; k++) s.use('brass').at(-0.32 + i * 0.08, 0.98 - k * 0.09, 0.165, rx(Math.PI / 2)).lathe([[0.017, 0], [0.017, 0.012], [0.009, 0.014], [0.008, 0.002], [0, 0.002]], 10).end(); for (let i = 0; i < 5; i++) s.use('smooth', i % 2 ? [1, 0.62, 0.2] : [0.3, 0.9, 1], { glow: 0.7 }).ball(v3(-0.28 + i * 0.14, 1.14, 0.17), 0.016, 10, 6);
    s.next(); [[-0.32, 0.98, 0.0, 0.89], [-0.08, 0.89, 0.24, 0.98], [0.16, 0.98, 0.32, 0.89]].forEach(([x0, y0, x1, y1], i) => s.use('fabric', ([[0.75, 0.16, 0.1], [0.12, 0.42, 0.44], [0.85, 0.62, 0.2]] as RGB[])[i], { tile: 0.12 }).tube(curve([v3(x0, y0, 0.17), v3(x0, y0 - 0.02, 0.25), v3((x0 + x1) / 2, Math.min(y0, y1) - 0.24, 0.3), v3(x1, y1 - 0.02, 0.25), v3(x1, y1, 0.17)], 16), 0.008, 6));
    s.next(); s.use('fabric', CLOTH, { tile: 0.25 }).at(0.12, 0.345, 0); loops(s, 0, 0.15, 0.018, 4, 3); s.end(); return s;
  },
  /** Wooden case of a mechanic, open, with tools. */
  toolcase() {
    const s = new Shape(); s.use('oak', [0.62, 0.42, 0.28], { tile: 0.8 }).box(v3(0, 0.015, 0), v3(0.3, 0.015, 0.14), 0.004); for (const z of [-0.135, 0.135]) s.box(v3(0, 0.1, z), v3(0.3, 0.09, 0.01), 0.004); for (const x of [-0.29, 0.29]) s.box(v3(x, 0.16, 0), v3(0.01, 0.15, 0.13), 0.004); s.cyl(v3(-0.29, 0.285, 0), v3(0.29, 0.285, 0), 0.015, 0.015, 10);
    s.next(); const c: RGB[] = [[0.7, 0.1, 0.06], [0.1, 0.1, 0.1], [0.85, 0.6, 0.15], [0.12, 0.36, 0.34]]; for (let i = 0; i < 6; i++) { const x = -0.22 + i * 0.085, l = 0.16 + (i % 3) * 0.035, a = (i % 2 ? 0.2 : -0.14); s.at(x, 0.05, i % 2 ? 0.04 : -0.05, rz(a)); s.use('steel').cyl(v3(0, 0, 0), v3(0, l, 0), 0.005, 0.005, 6); s.use('smooth', c[i % 4]).cyl(v3(0, l, 0), v3(0, l + 0.1, 0), 0.015, 0.012, 10).end(); }
    s.use('steel').at(0.2, 0.06, 0.02, rz(-0.25)); for (const e of [-1, 1]) s.tube(curve([v3(e * 0.03, 0, 0), v3(e * 0.024, 0.12, 0), v3(0, 0.2, 0), v3(-e * 0.012, 0.25, 0)], 8), 0.007, 6); s.end(); s.next().use('fabric', CLOTH, { tile: 0.25 }).at(-0.12, 0.03, 0.02); loops(s, 0, 0.08, 0.012, 3, 7); s.end(); return s;
  },
};
