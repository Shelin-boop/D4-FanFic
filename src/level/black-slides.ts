import { Quat, v3 } from '../core/math';
import { Kit, Rgb } from '../render/kit';

// Five pictures for the slide projector in the laboratory. Cut out of flat shapes, in the brown of old photographs.
// Nobody explains them: nine people arrive, work, eat, hang up their hats, and sit down in front of a round window.
const P = Math.PI, W = 3.2, H = 2.4, tone = (t: number): Rgb => [t * 0.56, t * 0.45, t * 0.3];
type Pt = [number, number];

class Sheet {
  k = new Kit(); private z = 0;
  /** Every shape lies a little in front of the one before. */
  poly(t: number, pts: Pt[]) { this.z += 0.0012; const z = this.z, k = this.k.use('glow', tone(t)); for (let i = 1; i < pts.length - 1; i++) k.tri(v3(pts[0][0], pts[0][1], z), v3(pts[i][0], pts[i][1], z), v3(pts[i + 1][0], pts[i + 1][1], z)); }
  rect(t: number, x: number, y: number, w: number, h: number) { this.poly(t, [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]]); }
  line(t: number, a: Pt, b: Pt, w: number) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * w * 0.5, ny = (dx / l) * w * 0.5; this.poly(t, [[a[0] - nx, a[1] - ny], [b[0] - nx, b[1] - ny], [b[0] + nx, b[1] + ny], [a[0] + nx, a[1] + ny]]); }
  /** Ellipse, or a part of it between two angles. */
  disc(t: number, x: number, y: number, rx: number, ry = rx, a0 = 0, a1 = P * 2, n = 22) { const p: Pt[] = []; for (let i = 0; i < (a1 - a0 > 6.2 ? n : n + 1); i++) { const a = a0 + ((a1 - a0) * i) / n; p.push([x + Math.cos(a) * rx, y + Math.sin(a) * ry]); } this.poly(t, p); }
  /** Background: lighter in the middle, as the lamp of the projector makes it. */
  ground(t: number, floor: number, ft: number) { this.rect(t * 0.72, 0, 0, W * 2, H * 2); this.disc(t * 0.86, 0, 0.2, W * 0.97, H * 0.98, 0, P * 2, 36); this.disc(t, 0, 0.25, W * 0.72, H * 0.76, 0, P * 2, 36); this.rect(ft, 0, (floor - H) / 2, W * 2, floor + H); }
  /** Dark rounded edge, a scratch and some dust, last of all. */
  edge(seed: number) {
    for (const s of [-1, 1]) { this.rect(0.02, s * (W - 0.05), 0, 0.1, H * 2); this.rect(0.02, 0, s * (H - 0.05), W * 2, 0.1); for (const u of [-1, 1]) this.poly(0.02, s * u > 0 ? [[s * W, u * H], [s * (W - 0.34), u * H], [s * (W - 0.13), u * (H - 0.13)], [s * W, u * (H - 0.34)]] : [[s * W, u * H], [s * W, u * (H - 0.34)], [s * (W - 0.13), u * (H - 0.13)], [s * (W - 0.34), u * H]]); }
    const r = (i: number) => { const x = Math.sin(seed * 12.9 + i * 78.2) * 43758.5; return x - Math.floor(x); }; this.line(0.92, [r(1) * 4 - 2, H], [r(1) * 4 - 1.9, r(2) * 2 - 1], 0.008); for (let i = 3; i < 12; i++) this.disc(i % 2 ? 0.9 : 0.1, (r(i) - 0.5) * 5.6, (r(i + 20) - 0.5) * 4, 0.008 + r(i + 40) * 0.014, undefined, 0, P * 2, 6);
  }
}

/** The nine. Always the same height, coat and hat, so that one knows them again. */
interface One { h: number; coat: number; hat: number; wide?: number; beard?: boolean; skirt?: boolean; hair: number }
const NINE: One[] = [
  { h: 2.0, coat: 0.2, hat: 0, hair: 0.12 }, { h: 1.74, coat: 0.42, hat: 1, hair: 0.3, skirt: true }, { h: 2.18, coat: 0.13, hat: 2, hair: 0.1, beard: true }, { h: 1.86, coat: 0.3, hat: 3, hair: 0.5, wide: 1.25 }, { h: 1.95, coat: 0.5, hat: 4, hair: 0.2 },
  { h: 1.7, coat: 0.16, hat: 5, hair: 0.62, skirt: true }, { h: 2.08, coat: 0.36, hat: 6, hair: 0.14, wide: 1.1 }, { h: 1.82, coat: 0.24, hat: 7, hair: 0.66, beard: true, wide: 1.15 }, { h: 1.52, coat: 0.46, hat: 8, hair: 0.18 },
];
function hat(s: Sheet, kind: number, x: number, y: number, k: number) {
  switch (kind) {
    case 0: s.disc(0.1, x, y, 0.15 * k, 0.16 * k, 0, P); s.rect(0.1, x, y, 0.46 * k, 0.035 * k); s.rect(0.4, x, y + 0.035 * k, 0.29 * k, 0.03 * k); break; // bowler
    case 1: s.disc(0.55, x, y - 0.02 * k, 0.17 * k, 0.15 * k, 0, P); s.disc(0.72, x - 0.12 * k, y + 0.08 * k, 0.05 * k); break; // cap with a flower
    case 2: s.rect(0.07, x, y + 0.15 * k, 0.25 * k, 0.3 * k); s.rect(0.07, x, y, 0.42 * k, 0.035 * k); s.rect(0.34, x, y + 0.045 * k, 0.25 * k, 0.045 * k); break; // top hat
    case 3: s.poly(0.34, [[x - 0.16 * k, y], [x + 0.16 * k, y], [x + 0.12 * k, y + 0.17 * k], [x, y + 0.13 * k], [x - 0.12 * k, y + 0.17 * k]]); s.rect(0.34, x, y, 0.52 * k, 0.04 * k); s.rect(0.14, x, y + 0.04 * k, 0.31 * k, 0.04 * k); break; // soft hat
    case 4: s.disc(0.66, x, y - 0.03 * k, 0.16 * k, 0.19 * k, 0, P); s.rect(0.44, x, y, 0.34 * k, 0.07 * k); s.disc(0.8, x, y + 0.19 * k, 0.06 * k); break; // bobble hat
    case 5: s.disc(0.28, x, y, 0.25 * k, 0.09 * k, 0, P); s.disc(0.28, x, y, 0.13 * k, 0.15 * k, 0, P); s.line(0.62, [x - 0.1 * k, y + 0.05 * k], [x + 0.24 * k, y + 0.2 * k], 0.03 * k); break; // with a feather
    case 6: s.disc(0.58, x, y, 0.17 * k, 0.15 * k, 0, P); s.rect(0.58, x + 0.03 * k, y, 0.42 * k, 0.03 * k); s.disc(0.95, x, y + 0.07 * k, 0.045 * k); break; // helmet with a lamp
    case 7: s.rect(0.78, x, y + 0.06 * k, 0.28 * k, 0.12 * k); s.rect(0.78, x, y, 0.5 * k, 0.03 * k); s.rect(0.16, x, y + 0.03 * k, 0.28 * k, 0.04 * k); break; // straw hat
    default: s.disc(0.2, x - 0.02 * k, y + 0.02 * k, 0.2 * k, 0.1 * k); s.rect(0.2, x - 0.01 * k, y - 0.02 * k, 0.28 * k, 0.05 * k); // beret
  }
}
/** One of the nine: feet at y, arms hanging, or up, or stretched out to the front. `back` turns the person around. */
function person(s: Sheet, n: number, x: number, y: number, k = 1, o: { hat?: boolean; back?: boolean; arms?: 'down' | 'hold' | 'wave' | 'none'; sit?: boolean } = {}) {
  const c = NINE[n], h = c.h * k, w = (c.wide ?? 1) * h * 0.135, H0 = y + h * 0.86, dark = o.back ? 0.5 : 1;
  if (!o.sit) for (const q of [-1, 1]) { s.rect(0.08, x + q * h * 0.05, y + h * 0.13, h * 0.065, h * 0.26); s.rect(0.05, x + q * h * 0.06, y + h * 0.012, h * 0.1, h * 0.03); }
  const hem = c.skirt ? 1.2 : 0.92; s.poly(c.coat * dark, [[x - w * hem, y + h * (c.skirt ? 0.14 : 0.24)], [x + w * hem, y + h * (c.skirt ? 0.14 : 0.24)], [x + w * 0.8, y + h * 0.5], [x + w, y + h * 0.72], [x + w * 0.5, y + h * 0.785], [x - w * 0.5, y + h * 0.785], [x - w, y + h * 0.72], [x - w * 0.8, y + h * 0.5]]);
  const arm = (q: number, to: Pt) => { const a: Pt = [x + q * w * 0.88, y + h * 0.72], e: Pt = [(a[0] + to[0]) / 2 + q * h * 0.03, (a[1] + to[1]) / 2]; s.line(c.coat * dark * 0.8, a, e, h * 0.062); s.line(c.coat * dark * 0.8, e, to, h * 0.055); s.disc(o.back ? 0.3 : 0.74, to[0], to[1], h * 0.026, undefined, 0, P * 2, 10); };
  if (o.arms === 'hold') for (const q of [-1, 1]) arm(q, [x + q * w * 0.7, y + h * 0.52]); else if (o.arms === 'wave') { arm(1, [x + w * 1.9, y + h * 1.02]); arm(-1, [x - w * 1.15, y + h * 0.42]); } else if (o.arms !== 'none') for (const q of [-1, 1]) arm(q, [x + q * w * 1.15, y + h * 0.42]);
  if (!o.back) { s.poly(0.74, [[x, y + h * 0.66], [x + w * 0.34, y + h * 0.785], [x - w * 0.34, y + h * 0.785]]); s.poly(0.12, [[x, y + h * 0.67], [x + w * 0.1, y + h * 0.76], [x - w * 0.1, y + h * 0.76]]); }
  s.rect(o.back ? 0.3 : 0.66, x, y + h * 0.79, h * 0.055, h * 0.05);
  if (o.back) { s.disc(c.hair * 0.55, x, H0, h * 0.064, h * 0.076); if (c.skirt) s.disc(c.hair * 0.55, x, H0 + h * 0.07, h * 0.035); return; }
  s.disc(c.hair, x, H0 + h * 0.012, h * 0.066, h * 0.076); s.disc(0.8, x, H0 - h * 0.006, h * 0.055, h * 0.066); if (c.beard) s.disc(c.hair, x, H0 - h * 0.02, h * 0.056, h * 0.068, P, P * 2);
  for (const q of [-1, 1]) s.disc(0.1, x + q * h * 0.02, H0 + h * 0.004, h * 0.0075, undefined, 0, P * 2, 8); s.disc(c.beard ? 0.7 : 0.2, x, H0 - h * 0.03, h * 0.02, h * 0.011, P, P * 2, 8);
  if (o.hat !== false) hat(s, c.hat, x, H0 + h * 0.045, h * 0.43);
}
const suitcase = (s: Sheet, x: number, y: number, k: number, t: number) => { s.rect(t, x, y + 0.2 * k, 0.58 * k, 0.4 * k); s.rect(t * 0.5, x, y + 0.2 * k, 0.58 * k, 0.03 * k); for (const q of [-1, 1]) s.rect(0.7, x + q * 0.17 * k, y + 0.27 * k, 0.05 * k, 0.07 * k); s.line(0.1, [x - 0.1 * k, y + 0.45 * k], [x + 0.1 * k, y + 0.45 * k], 0.04 * k); };

/** Arrival: the sea gate, nine people, nine suitcases. */
function arrival() {
  const s = new Sheet(); s.ground(0.62, -1.25, 0.34); s.disc(0.3, 0, 0.42, 1.92, undefined, 0, P * 2, 40); s.disc(0.44, 0, 0.42, 1.7, undefined, 0, P * 2, 40); for (let i = 0; i < 4; i++) { const a = (i * P) / 4 + 0.2; s.line(0.3, [Math.cos(a) * 1.75, 0.42 + Math.sin(a) * 1.75], [-Math.cos(a) * 1.75, 0.42 - Math.sin(a) * 1.75], 0.17); } s.disc(0.24, 0, 0.42, 0.34);
  [2, 0, 6, 4, 3].forEach((n, i) => person(s, n, -1.72 + i * 0.86, -1.32, 1)); [1, 7, 5, 8].forEach((n, i) => person(s, n, -1.3 + i * 0.87, -1.72, 1, { arms: n === 8 ? 'wave' : 'down' }));
  [-2.72, -2.35, -2.62, 2.3, 2.72, 2.5].forEach((x, i) => suitcase(s, x, i % 3 === 2 ? -1.36 : -1.78, 0.95, [0.24, 0.5, 0.36][i % 3])); [-0.86, 0.02, 0.9].forEach((x, i) => suitcase(s, x, -2.02, 0.62, [0.42, 0.2, 0.55][i])); s.edge(1); return s.k;
}
/** Work: the longest ice core ever, and eight of them to carry it. The ninth carries the tea. */
function core() {
  const s = new Sheet(); s.ground(0.66, -1.1, 0.4); for (const q of [-1, 1]) s.line(0.34, [1.5 + q * 1.15, -1.1], [1.5 + q * 0.12, 2.1], 0.08); for (let i = 0; i < 5; i++) { const y = -0.7 + i * 0.55, w = 1.05 * (1 - (y + 1.1) / 3.5) + 0.1; s.line(0.34, [1.5 - w, y], [1.5 + w, y], 0.05); s.line(0.38, [1.5 - w, y], [1.5 + w * 0.82, y + 0.55], 0.035); }
  [2, 5, 0, 7, 4, 1, 6, 3].forEach((n, i) => person(s, n, -2.62 + i * 0.64, -1.5, 0.98, { arms: 'none' })); s.rect(0.95, -0.4, -0.52, 5.1, 0.34); for (let i = 0; i < 9; i++) s.rect([0.6, 0.8, 0.36][i % 3], -2.6 + i * 0.57 + (i % 2) * 0.1, -0.52, [0.07, 0.16, 0.03][i % 3], 0.34); s.disc(0.72, 2.15, -0.52, 0.06, 0.17);
  for (let i = 0; i < 8; i++) for (const q of [-1, 1]) s.disc(0.74, -2.62 + i * 0.64 + q * 0.13, -0.66, 0.045, 0.06, 0, P * 2, 10); person(s, 8, 2.66, -1.6, 1, { arms: 'hold' }); s.rect(0.95, 2.66, -0.78, 0.16, 0.12); s.line(0.95, [2.74, -0.75], [2.8, -0.79], 0.03); s.edge(2); return s.k;
}
/** Evening: the table, the cake, and the hats on the wall. */
function table() {
  const s = new Sheet(); s.ground(0.5, -1.3, 0.26); s.poly(0.66, [[0, 2.3], [-2.9, -0.6], [2.9, -0.6]]); s.poly(0.16, [[-0.42, 1.62], [0.42, 1.62], [0.12, 1.86], [-0.12, 1.86]]); s.line(0.16, [0, 1.84], [0, 2.4], 0.03); s.disc(1, 0, 1.6, 0.17, 0.07);
  s.rect(0.24, 0, 1.17, 5.2, 0.05); NINE.forEach((c, i) => { const x = -2.3 + i * 0.575; s.line(0.1, [x, 1.19], [x, 1.1], 0.03); hat(s, c.hat, x, 0.94, 0.72); });
  [7, 1, 3, 0, 8, 2, 5, 6, 4].forEach((n, i) => person(s, n, -2.36 + i * 0.59, -1.5 - NINE[n].h * 0.18, 1, { hat: false, arms: n === 8 ? 'wave' : 'none', sit: true }));
  s.rect(0.9, 0, -0.9, 5.7, 0.62); s.rect(0.7, 0, -0.64, 5.7, 0.05); for (let i = 0; i < 12; i++) s.line(0.72, [-2.6 + i * 0.47, -0.72], [-2.6 + i * 0.47, -1.2], 0.02); for (const x of [-2.5, 2.5]) s.rect(0.12, x, -1.45, 0.12, 0.5);
  s.rect(0.34, 0, -0.46, 0.62, 0.3); s.rect(0.96, 0, -0.33, 0.62, 0.08); for (let i = 0; i < 9; i++) { const x = -0.26 + i * 0.065; s.rect(0.6, x, -0.24, 0.016, 0.1); s.disc(1, x, -0.16, 0.016, 0.03, 0, P * 2, 8); } for (const x of [-2, -1.35, 1.1, 1.75]) { s.disc(0.45, x, -0.6, 0.17, 0.15, 0, P); s.disc(0.45, x, -0.43, 0.025); } for (const x of [-0.75, 2.35]) { s.rect(0.14, x, -0.45, 0.11, 0.32); s.rect(0.14, x, -0.24, 0.04, 0.14); }
  s.edge(3); return s.k;
}
/** Morning: nine hats, nine suitcases, and a door that lets in light. Nobody there. */
function hooks() {
  const s = new Sheet(); s.ground(0.4, -1.2, 0.2); s.rect(0.98, 2.45, 0.2, 0.7, 2.8); s.poly(0.62, [[2.1, -1.2], [2.8, -1.2], [1.3, -2.4], [-1.4, -2.4]]); s.poly(0.28, [[2.1, -1.2], [2.1, 1.6], [1.72, 1.8], [1.72, -1.45]]); s.disc(0.8, 1.8, 0.1, 0.03);
  s.rect(0.17, -0.65, 0.98, 4.5, 0.16); NINE.forEach((c, i) => { const x = -2.64 + i * 0.5; s.line(0.7, [x, 0.95], [x, 0.78], 0.035); hat(s, c.hat, x, 0.52, 0.86); });
  s.rect(0.15, -0.65, -0.86, 4.4, 0.1); for (const x of [-2.6, -0.65, 1.3]) s.rect(0.12, x, -1.12, 0.1, 0.45); for (let i = 0; i < 9; i++) suitcase(s, -2.6 + i * 0.49, i % 2 ? -1.32 : -0.81, 0.78, [0.5, 0.3, 0.62, 0.22][i % 4]); s.edge(4); return s.k;
}
/** And then: nine without hats, seen from behind, at a round window. */
function window() {
  const s = new Sheet(); s.ground(0.26, -1.35, 0.16); s.disc(0.42, 0, 0.5, 1.86, undefined, 0, P * 2, 44); s.disc(0.98, 0, 0.5, 1.66, undefined, 0, P * 2, 44); s.rect(0.34, 0, 0.5, 0.09, 3.3); s.rect(0.34, 0, 0.5, 3.3, 0.09); s.poly(0.5, [[-1.3, -1.35], [1.3, -1.35], [2.3, -2.4], [-2.3, -2.4]]);
  [0, 5, 2, 1, 8, 4, 7, 6, 3].forEach((n, i) => person(s, n, -2.1 + i * 0.525, -1.72, 0.92, { back: true, arms: n === 8 ? 'wave' : 'down' })); s.edge(5); return s.k;
}

/** The screen on its stand, 6.4 by 4.8 m, middle of the cloth at the origin, seen from +Z. */
function screen() {
  const k = new Kit(), IRON: Rgb = [0.16, 0.17, 0.17]; k.use('paint', [0.6, 0.57, 0.48]).box(v3(0, 0, 0), v3(W, H, 0.015), 0); k.use('paint', [0.03, 0.03, 0.035]); for (const s of [-1, 1]) { k.box(v3(s * (W + 0.06), 0, 0), v3(0.09, H + 0.1, 0.03), 0.01); k.box(v3(0, s * (H + 0.05), 0), v3(W + 0.1, 0.08, 0.03), 0.01); }
  k.use('metal', IRON).cyl(v3(-W - 0.25, H + 0.2, 0), v3(W + 0.25, H + 0.2, 0), 0.13, 0.13, 14); for (const s of [-1, 1]) { k.cyl(v3(s * (W + 0.18), -3.3, -0.05), v3(s * (W + 0.18), H + 0.2, -0.05), 0.055, 0.055, 10); k.box(v3(s * (W + 0.18), -3.27, 0), v3(0.07, 0.04, 0.75), 0.02); k.cyl(v3(s * (W + 0.18), -2.6, -0.05), v3(s * (W + 0.18), -3.25, 0.6), 0.03, 0.03, 8); }
  return k;
}
/** Slide projector on a table with wheels, the round tray on top. Shines along -Z, lens at the origin. */
function projector() {
  const k = new Kit(), BRASS: Rgb = [0.8, 0.6, 0.28], GREEN: Rgb = [0.1, 0.2, 0.16], DARK: Rgb = [0.06, 0.06, 0.065]; k.uvs = 0.6;
  k.use('paint', GREEN).box(v3(0, -0.06, 0.62), v3(0.34, 0.24, 0.46), 0.05); k.use('metal', BRASS).cyl(v3(0, 0, 0.18), v3(0, 0, -0.02), 0.14, 0.15, 24); k.cyl(v3(0, 0, 0.3), v3(0, 0, 0.16), 0.19, 0.17, 24); k.use('glow', [0.9, 0.78, 0.55]).at(v3(0, 0, -0.025), Quat.axis(1, 0, 0, -P / 2), () => k.lathe([[0.0001, 0.02], [0.12, 0]], 22));
  k.use('paint', DARK).lathe([[0.0001, 0.18], [0.1, 0.18]], 8); k.at(v3(0, 0.2, 0.62), undefined, () => { k.use('paint', DARK).lathe([[0.02, 0], [0.42, 0], [0.42, 0.14], [0.3, 0.14], [0.3, 0.03], [0.02, 0.03]], 32); for (let i = 0; i < 24; i++) { const a = (i / 24) * P * 2; k.use('paint', i % 5 ? [0.75, 0.72, 0.62] : [0.5, 0.1, 0.06]).box(v3(Math.sin(a) * 0.36, 0.11, Math.cos(a) * 0.36), v3(0.012, 0.06, 0.05), 0.002, Quat.axis(0, 1, 0, a)); } k.use('metal', BRASS).cyl(v3(0, 0, 0), v3(0, 0.17, 0), 0.05, 0.04, 14); });
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.use('glow', [0.5, 0.28, 0.1]).box(v3(s * 0.342, -0.02, 0.4 + i * 0.08), v3(0.004, 0.1, 0.014), 0.001);
  k.use('metal', [0.5, 0.52, 0.53]).box(v3(0, -0.34, 0.6), v3(0.5, 0.03, 0.62), 0.015); k.box(v3(0, -1.0, 0.6), v3(0.46, 0.02, 0.58), 0.01); for (const x of [-0.44, 0.44]) for (const z of [0.06, 1.14]) { k.cyl(v3(x, -0.34, z), v3(x, -1.46, z), 0.025, 0.025, 8); k.use('paint', DARK).ball(v3(x, -1.5, z), v3(0.04, 0.08, 0.08), 12, 8); k.use('metal', [0.5, 0.52, 0.53]); }
  k.use('paint', [0.42, 0.2, 0.1]).box(v3(-0.16, -0.9, 0.5), v3(0.22, 0.09, 0.2), 0.02); k.use('paint', [0.2, 0.26, 0.3]).box(v3(0.2, -0.92, 0.75), v3(0.16, 0.07, 0.24), 0.02); return k;
}
/** Work lamp on three legs, with a cage and a handle. Head at the origin, foot 1.7 m below, shines along +Z and a little down. */
function worklamp() {
  const k = new Kit(), HAZ: Rgb = [0.72, 0.42, 0.06], DARK: Rgb = [0.05, 0.05, 0.055]; k.uvs = 0.5; k.push(v3(0, -1.7, 0), undefined as unknown as Quat); k.use('metal', [0.42, 0.44, 0.45]).cyl(v3(0, 0.5, 0), v3(0, 1.5, 0), 0.045, 0.04, 12);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * P * 2 + 0.5; k.cyl(v3(0, 0.95, 0), v3(Math.sin(a) * 0.62, 0.03, Math.cos(a) * 0.62), 0.028, 0.028, 8); k.use('paint', DARK).ball(v3(Math.sin(a) * 0.62, 0.04, Math.cos(a) * 0.62), v3(0.05, 0.04, 0.05), 10, 6); k.use('metal', [0.42, 0.44, 0.45]); }
  k.at(v3(0, 1.75, 0), Quat.axis(1, 0, 0, P / 2 + 0.16), () => { k.use('paint', HAZ).lathe([[0.0001, -0.3], [0.2, -0.28], [0.3, -0.12], [0.44, 0.1]], 28); k.use('metal', [0.7, 0.7, 0.68]).lathe([[0.44, 0.1], [0.48, 0.12], [0.48, 0.17], [0.42, 0.17]], 28); k.use('glow', [0.95, 0.82, 0.58]).lathe([[0.43, 0.13], [0.0001, 0.17]], 28); k.use('metal', DARK); for (let i = -2; i <= 2; i++) { const l = Math.sqrt(0.2 - (i * 0.15) ** 2); k.cyl(v3(i * 0.15, 0.2, -l), v3(i * 0.15, 0.2, l), 0.012, 0.012, 6); } k.cyl(v3(-0.45, 0.21, 0), v3(0.45, 0.21, 0), 0.012, 0.012, 6); });
  for (const s of [-1, 1]) k.use('metal', DARK).box(v3(s * 0.47, 1.66, 0), v3(0.02, 0.16, 0.04), 0.01); k.box(v3(0, 1.5, 0), v3(0.48, 0.02, 0.04), 0.01); return k.pop();
}

/** Light of a tube under the ceiling, 3 m long. */
function tubelight() { const k = new Kit(); k.use('glow', [1, 0.9, 0.7]).box(v3(0, 0, 0), v3(1.42, 0.035, 0.05), 0.015); return k; }

export const SLIDES = 5;
export const slideModels: Record<string, () => Kit> = { slide0: arrival, slide1: core, slide2: table, slide3: hooks, slide4: window, 'slide-screen': screen, 'slide-projector': projector, worklamp, tubelight };
