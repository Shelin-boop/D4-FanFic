// Furniture that only chapter 1 needs. Same rules as in models.ts: meters, origin in the middle of the base, front looks to +z.
import { Quat, v3 } from '../../src/core/math';
import { RGB, Shape, curve } from './kit';

const TAU = Math.PI * 2, rx = (a: number) => Quat.axis(1, 0, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const CREAM: RGB = [0.95, 0.89, 0.78], TEAL: RGB = [0.1, 0.42, 0.42], RED: RGB = [0.55, 0.1, 0.09];
const glass = (s: Shape, x: number, z = 0) => s.at(x, 0, z).lathe([[0, 0], [0.032, 0], [0.03, 0.004], [0.004, 0.008], [0.003, 0.09], [0.012, 0.1], [0.04, 0.125], [0.045, 0.145]], 16, { smooth: true }).end();

export const MODELS: Record<string, () => Shape> = {
  /** Double bed with a shell headboard, turned down on one side. */
  bed() {
    const s = new Shape(); s.use('wood', [0.8, 0.66, 0.56], { tile: 1.4 }).box(v3(0, 0.24, 0.04), v3(0.98, 0.1, 1.08), 0.02, 2); for (const x of [-0.88, 0.88]) for (const z of [-0.95, 1.02]) s.use('brass').cyl(v3(x, 0, z), v3(x, 0.15, z), 0.02, 0.034, 12);
    s.use('brass').box(v3(0, 0.32, 0.04), v3(0.985, 0.008, 1.085), 0.004);
    // headboard: five padded rays in a walnut frame
    const fan = (r: number): [number, number][] => [[-r, 0.3], [r, 0.3], ...Array.from({ length: 25 }, (_, i): [number, number] => { const a = (i / 24) * Math.PI; return [Math.cos(a) * r, 0.62 + Math.sin(a) * r * 0.72]; })];
    s.next().use('wood', [0.7, 0.55, 0.45], { tile: 1.4 }).plate(fan(1.06), -1.12, -1.06); s.use('velvet', TEAL, { tile: 0.6 }); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.55; s.at(0, 0.58, -1.03, rz(-a)).cushion(v3(0, 0.5, 0), v3(0.19 - Math.abs(i - 2) * 0.008, 0.36, 0.055), 0.5).end(); }
    s.use('brass'); s.tube(Array.from({ length: 25 }, (_, i) => { const a = (i / 24) * Math.PI; return v3(Math.cos(a) * 1.06, 0.62 + Math.sin(a) * 1.06 * 0.72, -1.05); }), 0.012, 6); s.ball(v3(0, 0.62, -0.99), 0.06, 14, 9);
    s.next().use('fabric', CREAM, { tile: 0.5 }).cushion(v3(0, 0.44, 0.02), v3(0.97, 0.14, 1.03), 0.12, new Quat(), 12);
    s.next().use('fabric', TEAL, { tile: 0.45 }).cushion(v3(0, 0.5, 0.36), v3(1.01, 0.12, 0.74), 0.1, new Quat(), 12); s.use('fabric', [0.98, 0.94, 0.86], { tile: 0.45 }).box(v3(-0.02, 0.615, -0.34), v3(0.99, 0.016, 0.13), 0.014, 2);
    s.next().use('fabric', RED, { tile: 0.45 }).cushion(v3(0, 0.62, 0.86), v3(1.0, 0.045, 0.2), 0.1);
    for (const x of [-0.46, 0.46]) s.next().use('fabric', [1, 0.97, 0.9], { tile: 0.5 }).cushion(v3(x, 0.68, -0.72), v3(0.36, 0.09, 0.23), 0.8, rx(0.3));
    // a chocolate on the pillow
    s.next().use('brass').box(v3(0.46, 0.79, -0.66), v3(0.022, 0.006, 0.022), 0.003, 1, rx(0.3)); return s;
  },
  slippers() {
    const s = new Shape(); for (const x of [-0.07, 0.07]) { if (x > 0) s.next(); s.use('fabric', CREAM, { tile: 0.3 }).at(x, 0, 0); s.box(v3(0, 0.009, 0), v3(0.046, 0.009, 0.135), 0.008, 2); s.use('velvet', TEAL, { tile: 0.3 }).cushion(v3(0, 0.032, 0.055), v3(0.052, 0.034, 0.08), 0.6); s.use('brass').ball(v3(0, 0.066, 0.06), 0.011, 8, 6); s.end(); } return s;
  },
  /** Balustrade of 4.6 m: three fields in one piece of furniture. */
  rail3() {
    const s = new Shape(), W = 2.295; s.use('wood', [1.1, 0.85, 0.7], { tile: 1 }).box(v3(0, 1.03, 0), v3(W, 0.025, 0.045), 0.02, 2);
    for (let k = -1; k <= 1; k++) {
      if (k > -1) s.next(); const o = k * 1.53; s.use('brass').box(v3(o, 0.99, 0), v3(0.765, 0.012, 0.02), 0.003).box(v3(o, 0.1, 0), v3(0.765, 0.012, 0.02), 0.003); for (let i = 0; i < 5; i++) s.box(v3(o - 0.6 + i * 0.3, 0.545, 0), v3(0.007, 0.44, 0.007), 0.002);
      for (const x of [-0.3, 0.3]) { s.torus(v3(o + x, 0.78, 0), 0.105, 0.007, 18, 5, rx(Math.PI / 2)); for (let i = -2; i <= 2; i++) s.at(o + x, 0.12, 0, rz(i * 0.3)).box(v3(0, 0.26, 0), v3(0.005, 0.26, 0.005), 0.001).end(); s.ball(v3(o + x, 0.78, 0), 0.03, 8, 6); }
    }
    return s;
  },
  /** Seven clean glasses in a row. */
  coupes() { const s = new Shape(); s.glass = true; s.use('smooth', [0.85, 0.95, 1]); for (let i = 0; i < 7; i++) { if (i) s.next(); glass(s, (i - 3) * 0.34); } return s; },
  /** Six cups, stacked by twos. */
  cups() {
    const s = new Shape(); for (let i = 0; i < 6; i++) { if (i) s.next(); const x = (i - 2.5) * 0.24; for (const y of [0, 0.05]) s.at(x, y, 0).use('smooth', [0.97, 0.95, 0.9]).lathe([[0, 0], [0.022, 0], [0.036, 0.02], [0.042, 0.05], [0.0395, 0.05], [0.034, 0.022], [0, 0.006]], 16).tube(curve([v3(0.038, 0.042, 0), v3(0.058, 0.044, 0), v3(0.055, 0.02, 0), v3(0.033, 0.016, 0)], 7), 0.004, 5).use('brass').torus(v3(0, 0.05, 0), 0.041, 0.0013, 16, 4).end(); } return s;
  },
  /** Board with 63 hooks. No key is missing, no key was ever taken. */
  keyboard() {
    const s = new Shape(); s.use('wood', [0.75, 0.6, 0.5], { tile: 1.2 }).box(v3(0, 0, 0.03), v3(1.2, 0.72, 0.03), 0.012, 2); s.use('velvet', RED, { tile: 0.6 }).box(v3(0, 0, 0.062), v3(1.12, 0.64, 0.006), 0.003); s.use('brass'); for (const y of [-0.68, 0.68]) s.box(v3(0, y, 0.064), v3(1.17, 0.012, 0.01), 0.003); for (const x of [-1.16, 1.16]) s.box(v3(x, 0, 0.064), v3(0.012, 0.69, 0.01), 0.003);
    for (let i = 0; i < 63; i++) { if (i && i % 9 === 0) s.next(); const x = -0.96 + (i % 9) * 0.24, y = 0.5 - Math.floor(i / 9) * 0.175, t = Math.sin(i * 7.3) * 0.12; s.use('brass').cyl(v3(x, y, 0.066), v3(x, y + 0.004, 0.1), 0.005, 0.005, 6); s.at(x, y, 0.092, rz(t)).torus(v3(0, -0.012, 0), 0.012, 0.002, 10, 4, rx(Math.PI / 2)).box(v3(0, -0.055, 0), v3(0.003, 0.032, 0.002), 0.001).box(v3(0.007, -0.08, 0), v3(0.007, 0.005, 0.002), 0.001).use('smooth', i % 2 ? [0.1, 0.42, 0.42] : CREAM).plate(Array.from({ length: 12 }, (_, k): [number, number] => [Math.cos((k / 12) * TAU) * 0.02 - 0.026, Math.sin((k / 12) * TAU) * 0.027 - 0.05]), -0.002, 0.003).end(); }
    return s;
  },
};
