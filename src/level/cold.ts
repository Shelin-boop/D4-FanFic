import { creamDefs } from './cold-cream';
import { frozenDefs } from './cold-ice';
import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { LevelBuilder, Path, oct, tunnel } from './builder';
import type { Chapter } from './chapter';
import { ColdScript, TONE_TINT } from './cold-script';
import { coldStock } from './cold-stock';
import { waveDefs } from './cold-waves';
import { M, MATS, SIGNS, addMat } from './materials';
import type { EmitterDef, LampDef, LevelDef, PropDef, ThingDef } from './types';

const TAU = Math.PI * 2;
export const Z = { lock: 0, rails: 1, cream: 2, works: 3, bells: 4, store: 5, camp: 6, slide: 7 } as const;
/** Own signs, texts by thread E. */
const S = ['40 BELOW, PLEASE KNOCK', 'ICE CREAM, ADULTS ONLY', 'BLANKETS: TAKEN', 'SOUP, 63 X', 'MEDICINE: TAKEN', 'GOODS LOCK', 'FISH OF THE DAY, 19 DAYS AGO', 'BAKERY', 'ICE WORKS', 'TONE LOCK, SHOOT GENTLY', 'GOODS SLIDE, NO GUESTS',
  'Mr. Osei, heart, one with breakfast.', 'Mrs. Lindqvist, knee, two.', 'She will say she does not need them.', 'Ms. Hartmann, vitamins. Ask her to sit down.', 'Mr. Grant, ear plugs, 62. For the others.', 'Ms. Frost, to sleep, one. No water views.', 'Mr. Quist, nothing. He would like his sock.', 'Noor R., 8 years, one teddy, every evening.'];
const SN = Object.fromEntries(['door', 'cream', 'blankets', 'soup', 'medicine', 'lock', 'fish', 'bakery', 'works', 'tones', 'slide'].map((k, i) => [k, SIGNS.length + i])) as Record<string, number>;

/* ------------------------------------------------------------ surfaces */
const C = {
  ice: addMat('marbleT', 'ice', { own: true, albedo: [0.085, 0.21, 0.27], tile: 7, gloss: 0.88 }),
  snow: addMat('plaster', 'snow', { own: true, albedo: [0.65, 0.73, 0.8], tile: 4, gloss: 0.33 }),
  brick: addMat('plaster', 'brick', { own: true, albedo: [0.16, 0.1, 0.066], tile: 3.2, gloss: 0.16 }),
  insul: addMat('panel', 'insul', { tint: [0.4, 0.55, 0.72], tile: 5 }),
  frost: addMat('concrete', 'frostfloor', { tint: [1.9, 2.4, 3], tile: 5 }),
  tiles: addMat('tile', 'coldtile', { tint: [1.25, 1.7, 2.6], tile: 4 }), dado: addMat('tile', 'dado', { tint: [0.16, 0.62, 0.95], tile: 2.4 }),
  steel: addMat('dark', 'steel', { tint: [4.6, 5.3, 6.1], gloss: 0.62 }),
  chrome: addMat('brass', 'chrome', { tint: [0.62, 1.02, 2.9] }),
  copper: addMat('brass', 'copper', { tint: [0.95, 0.62, 0.85] }),
  blanketA: addMat('cloth', 'blanketA', { tint: [1.5, 0.45, 0.35] }), blanketB: addMat('cloth', 'blanketB', { tint: [0.9, 0.9, 0.85] }), blanketC: addMat('carpet', 'blanketC', { tint: [1.1, 1.6, 1.4] }),
  waffle: addMat('coffer', 'waffle', { tint: [2.6, 2.7, 2.2], tile: 1.2 }), straw: addMat('plaster', 'straw', { tint: [1.2, 0.45, 0.62] }), mint: addMat('plaster', 'mint', { tint: [0.6, 1.25, 1.02] }), vanil: addMat('plaster', 'vanil', { tint: [1.3, 1.2, 0.95] }), choc: addMat('plaster', 'choc', { tint: [0.22, 0.12, 0.09] }),
  /** light that shines through ice */ glow: addMat('cool', 'iceglow', { emit: [0.35, 2.3, 4.2] }), faint: addMat('cool', 'icefaint', { emit: [0.05, 0.42, 0.95] }),
  ember: addMat('amber', 'ember', { emit: [6.4, 1.5, 0.16] }), candle: addMat('warm', 'candle', { emit: [9, 4.6, 1.5] }), pink: addMat('warm', 'pinklight', { emit: [6.5, 2.4, 3.6] }), clear: addMat('glass', 'clearice', { tint: [1.5, 3, 4] }),
};

/** Ice with a lamp behind it, from a hint of light to very bright. The pictures are those of the ice, so that walls can fade from one to the next. */
const INNER = [0.03, 0.09, 0.22, 0.5, 0.95, 1.7].map((k, i) => { const m = addMat('marbleT', 'inner' + i, { own: true, inner: true, albedo: [0.085, 0.21, 0.27], tile: 7, gloss: 0.88, emit: [0.42 * k, 2.4 * k, 4.4 * k] }); MATS[m].like = 'ice'; return m; });

const X = v3(1, 0, 0), Y = v3(0, 1, 0), nX = v3(-1, 0, 0), nZ = v3(0, 0, -1), pZ = v3(0, 0, 1);

/** Smooth noise, -1 to 1. */
function noise(x: number, y: number, z: number) {
  const f = (i: number, j: number, k: number) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1440662683); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), s = (t: number) => t * t * (3 - 2 * t), u = s(x - i), v = s(y - j), w = s(z - k), m = (a: number, b: number, t: number) => a + (b - a) * t;
  const row = (e: number, g: number) => m(f(i, j + e, k + g), f(i + 1, j + e, k + g), u);
  return m(m(row(0, 0), row(1, 0), v), m(row(0, 1), row(1, 1), v), w);
}
export type Hole = { hw: number; hh: number; c: number };

/** Radius of the four tones, their places and signs are shared by level and script. */
export const BELLS = [{ a: 45, y: -24.5, r: 1.9 }, { a: 135, y: -23.2, r: 1.65 }, { a: 225, y: -25.2, r: 1.45 }, { a: 315, y: -22.4, r: 1.25 }];
/** Lengths of the ropes on which the goods hang. */
export const ROPE = 6;
export const AISLES = [-24, -12, 0, 12, 24], SEGS = [-167, -179, -191, -203];
export const ROWS = [21, 10, -1, -12, -23, -34, -45];

function build(): LevelDef {
  const b = new LevelBuilder(), rng = new Rng(404), zones: LevelDef['zones'] = [];
  const things: ThingDef[] = [], props: PropDef[] = [], lamps: LampDef[] = [], emitters: EmitterDef[] = [], crates: NonNullable<LevelDef['crates']> = [];
  const lamp = (id: string, p: V3, color: [number, number, number], power: number, range: number, o: Partial<LampDef> = {}) => lamps.push({ id, p, color, power, range, ...o });
  /** a lamp only the baker knows, cut into k x k pieces: soft shadows */
  const soft = (c: V3, u: V3, v: V3, n: V3, col: [number, number, number], k = 3) => { for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) b.lights.push({ kind: 'rect', c: c.clone().addS(u, ((i + 0.5) / k) * 2 - 1).addS(v, ((j + 0.5) / k) * 2 - 1), u: scale(u, 1 / k), v: scale(v, 1 / k), n, col }); };
  /** an icicle that comes down when it is hit. y: where it is broken off, stub: ice above it that stays */
  let ic = 0; const loose = (x: number, y: number, z: number, big: boolean, stub = 0) => { const l = big ? 5 : 3; if (stub) b.lathe(v3(x, y, z), [[big ? 0.52 : 0.36, -0.02], [big ? 0.8 : 0.6, stub * 0.5], [big ? 1.7 : 1.2, stub]], 9, C.ice, { collide: false, dens: 1.4 }); things.push({ id: 'icicle' + ic++, p: v3(x, y - l / 2, z), q: Quat.axis(0, 1, 0, ic * 2.1), shape: { h: v3(big ? 0.6 : 0.45, l / 2, big ? 0.6 : 0.45) }, solid: false, model: big ? 'icicle1' : 'icicle0', data: { ice: true, len: l } }); };
  const crate = (x: number, y: number, z: number, yaw: number, drop: 'ammo' | 'hound' | 'shield' | 'energy') => crates.push({ c: v3(x, y, z), h: v3(1.05, 1.05, 1.05), q: Quat.axis(0, 1, 0, yaw), drop });

  /* ------------------------------------------------------------ helpers */
  /** wall k of a room with n sides: outward direction, and left to right seen from inside */
  const side = (k: number, n: number) => { const a = (k / n) * TAU, d = v3(Math.sin(a), 0, Math.cos(a)); return { d, u: cross(Y, d).mul(-1) }; };
  const around = (c: V3, a: number, r: number, y: number) => v3(c.x + Math.sin(a) * r, y, c.z + Math.cos(a) * r);
  /** six-sided ice crystal that grows from p towards d */
  const crystal = (p: V3, d: V3, r: number, l: number, mat: number, collide = true) => {
    const y = d.clone().norm(), x = (Math.abs(y.y) > 0.9 ? cross(y, pZ) : cross(y, Y)).norm(); b.push(p, Quat.basis(x, y, cross(x, y)).mul(Quat.axis(0, 1, 0, rng.range(0, 6))));
    const t = rng.range(0.6, 0.8), k = rng.range(0.75, 0.95); b.lathe(v3(), [[r, 0], [r * k, l * t], [0.03, l]], 6, mat, { flat: true, collide, dens: 1.6, light: false }); b.pop();
  };
  const cluster = (p: V3, d: V3, r: number, l: number, n: number, mats = [C.ice]) => { for (let i = 0; i < n; i++) { const e = rng.dir(), k = i ? rng.range(0.35, 0.8) : 1; crystal(add(p, scale(e, i ? r * 1.4 : 0)), d.clone().norm().addS(e, i ? 0.55 : 0.1), r * k, l * k, mats[i % mats.length]); } };
  const icicles = (x0: number, x1: number, y: number, z0: number, z1: number, n: number, l = 1.6) => { for (let i = 0; i < n; i++) { const h = l * rng.range(0.25, 1), r = 0.04 + h * 0.06; b.push(v3(rng.range(x0, x1), y, rng.range(z0, z1)), Quat.axis(1, 0, 0, Math.PI)); b.lathe(v3(), [[r, 0], [r * 0.55, h * 0.5], [0.01, h]], 5, C.ice, { collide: false, occlude: false, dens: 0.6 }); b.pop(); } };
  /** snow that has blown against a wall: o corner, u along the wall, out into the room */
  const drift = (o: V3, u: V3, out: V3, len: number, w: number, h: number) => {
    const N = Math.max(3, Math.round(len / 2.2)), R = 4, P: V3[][] = [];
    for (let i = 0; i <= N; i++) { const s = i / N, q = Math.sin(Math.PI * s) ** 0.4, k = (0.65 + 0.45 * noise(o.x * 0.3 + s * len * 0.35, 3, o.z * 0.3 + s * 2)) * q; P.push(Array.from({ length: R + 1 }, (_, j) => { const t = j / R; return add(o, scale(u, s * len)).addS(out, t * w * k + 0.02).addS(Y, h * k * (1 - t) ** 1.7 + (t === 1 ? -0.05 : 0.02)); })); }
    const nor = (i: number, j: number) => cross(sub(P[Math.min(N, i + 1)][j], P[Math.max(0, i - 1)][j]), sub(P[i][Math.min(R, j + 1)], P[i][Math.max(0, j - 1)])).norm();
    const up = nor(1, 1).y > 0 ? 1 : -1, n = (i: number, j: number) => nor(i, j).mul(up);
    for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const q = [P[i][j], P[i + 1][j], P[i + 1][j + 1], P[i][j + 1]], k = [n(i, j), n(i + 1, j), n(i + 1, j + 1), n(i, j + 1)]; if (up > 0) b.quad(q[0], q[1], q[2], q[3], { mat: C.snow, n: k as any, dens: 2 }); else b.quad(q[1], q[0], q[3], q[2], { mat: C.snow, n: [k[1], k[0], k[3], k[2]], dens: 2 }); }
  };
  const lump = (c: V3, r: number, h: number, mat = C.snow) => b.lathe(c, [[r, 0], [r * 0.8, h * 0.45], [r * 0.45, h * 0.85], [0.02, h]], 10, mat, { dens: 1.6 });
  const lit = (p0: V3, u: V3, v: V3, mat: number) => b.quad(p0, add(p0, u), add(add(p0, u), v), add(p0, v), { mat, collide: false });
  const pipe = (pts: V3[], r: number, mat: number, frost = true) => { for (let i = 0; i < pts.length - 1; i++) { b.cyl(pts[i], pts[i + 1], r, 10, mat, { collide: r > 0.3, dens: 1.2 }); if (frost) { const n = Math.floor(pts[i].dist(pts[i + 1]) / 4); for (let k = 0; k < n; k++) { const t = (k + rng.range(0.2, 0.8)) / n, a = pts[i].clone().lerp(pts[i + 1], t), d = sub(pts[i + 1], pts[i]).norm(); b.cyl(add(a, scale(d, -0.5)), add(a, scale(d, 0.5)), r * 1.35, 9, C.snow, { collide: false, dens: 1 }); } } } };
  /** wooden pallet with boxes, sacks or a barrel */
  const goods = (c: V3, w: number, d: number, kind: number) => {
    b.push(c, Quat.axis(0, 1, 0, rng.range(-0.06, 0.06)));
    b.box(v3(0, 0.12, 0), v3(w, 0.1, d), M.wood, { dens: 1.2 });
    if (kind === 0) { for (const [x, y, z] of [[-0.5, 0, -0.5], [0.5, 0, -0.5], [-0.5, 0, 0.5], [0.5, 0, 0.5], [-0.45, 1, 0], [0.5, 1, -0.4]]) { const s = v3(w * 0.46, 0.52, d * 0.46), y0 = 0.24 + 0.52 + y * 1.05; if (y && rng.next() < 0.35) continue; b.box(v3(x * w, y0, z * d), s, rng.next() < 0.5 ? M.case : C.insul, { faces: 'xXzZY', dens: 1.4, q: Quat.axis(0, 1, 0, rng.range(-0.05, 0.05)) }); } }
    else if (kind === 1) { for (const s of [-1, 1]) { b.lathe(v3(s * w * 0.5, 0.22, 0), [[0.6, 0], [0.72, 0.5], [0.72, 1.3], [0.6, 1.8], [0.02, 1.82]], 14, [M.wood, M.wood, M.wood, C.snow], { dens: 1.6 }); for (const y of [0.35, 1.45]) b.lathe(v3(s * w * 0.5, 0.22, 0), [[0.7, y], [0.75, y + 0.05], [0.75, y + 0.17], [0.7, y + 0.2]], 14, C.steel, { collide: false, dens: 1 }); } }
    else if (kind === 2) { for (let i = 0; i < 7; i++) { const y = i < 4 ? 0.5 : 1.05; b.push(v3(((i % 4) - 1.5 + (i > 3 ? 0.5 : 0)) * w * 0.48, y, rng.range(-0.15, 0.15)), Quat.axis(0, 1, 0, rng.range(-0.3, 0.3))); b.lathe(v3(0, -0.3, 0), [[0.32, 0], [0.55, 0.12], [0.55, 0.4], [0.3, 0.56], [0.02, 0.6]], 9, C.blanketB, { dens: 1.4 }); b.pop(); } }
    else b.box(v3(0, 1.1, 0), v3(w * 0.9, 0.86, d * 0.9), M.teal, { faces: 'xXzZY', top: C.snow, dens: 1.4 });
    b.pop();
  };

  /** quad with its own texture coordinates, for surfaces that must not show seams */
  const sheet = (p: [V3, V3, V3, V3], uv: number[], o: Parameters<LevelBuilder['quad']>[4]) => { const at = b.uv0.length; b.quad(p[0], p[1], p[2], p[3], o); if (b.uv0.length > at) for (let i = 0; i < 8; i++) b.uv0[at + i] = uv[i]; };
  /** Cave: rings of points around a center, pushed in and out by noise, with ledges where snow stays. Openings lie in flat pieces of wall. Glowing spots are part of the ice itself. */
  const cave = (c: V3, prof0: [number, number][], seg: number, seed: number, holes: { i: number; j0: number; j1: number; d: number; w: number; y: number; hole: Hole }[], spots: [number, number, number, number, number][]) => {
    const m = seg / 20, prof = prof0.flatMap((p, i) => (i < prof0.length - 1 ? [p, [(p[0] + prof0[i + 1][0]) / 2, (p[1] + prof0[i + 1][1]) / 2] as [number, number]] : [p])), n = prof.length, P: V3[][] = [];
    for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU, s = Math.sin(a), k = Math.cos(a); P.push(prof.map(([r, y], j) => {
      const e = noise(s * 2.1 + seed, y * 0.11, k * 2.1), g = 1 - Math.abs(noise(s * 5.5 + seed, y * 0.16, k * 5.5)) * 2, f = noise(s * 11, y * 0.4 + seed, k * 11), t = y / 6.2 + noise(s * 1.7, 9, k * 1.7) * 1.1, l = (t - Math.floor(t)) ** 2, da = Math.hypot((Math.atan2(Math.sin(a + Math.PI / 2), Math.cos(a + Math.PI / 2)) * 26) / 15, (y + 15) / 10.5), room = Math.min(1, Math.max(0, da * 2.2 - 1.5)), q = r - Math.min(4.6, Math.max(0, 1.7 + 1.9 * e + 0.8 * g + 0.2 * f + 1.6 * l)) * Math.min(1, j / 3 + 0.3) * room;
      return v3(c.x + s * q, y + (j ? f * 0.3 : 0), c.z + k * q); })); }
    const cut = new Set<string>(), fr = holes.map((h) => { const { d, u } = side(h.i, seg); return { ...h, j0: h.j0 * 2, j1: h.j1 * 2, u, o: v3(c.x, prof[h.j0 * 2][1], c.z).addS(d, h.d).addS(u, -h.w / 2) }; });
    for (const h of fr) { const y0 = prof[h.j0][1], y1 = prof[h.j1][1];
      for (let k = -m; k <= m; k++) for (let j = h.j0; j <= h.j1; j++) P[(h.i + k + seg) % seg][j] = add(h.o, scale(h.u, (h.w * (m - k)) / (2 * m))).addS(Y, ((y1 - y0) * (j - h.j0)) / (h.j1 - h.j0));
      for (let k = -m; k < m; k++) for (let j = h.j0; j < h.j1; j++) cut.add(((h.i + k + seg) % seg) + ',' + j); }
    const nor = (i: number, j: number) => { const A = P[(i + 1) % seg][j], B = P[(i + seg - 1) % seg][j], D = P[i % seg][Math.min(n - 1, j + 1)], E = P[i % seg][Math.max(0, j - 1)]; return cross(sub(B, A), sub(D, E)).norm(); };
    const U = 11 / seg, V = 15;
    for (let i = 0; i < seg; i++) for (let j = 0; j < n - 1; j++) {
      if (cut.has(i + ',' + j)) continue; const e = (i + 1) % seg, a = ((i + 0.5) / seg) * TAU, q: [V3, V3, V3, V3] = [P[e][j], P[i][j], P[i][j + 1], P[e][j + 1]], N: [V3, V3, V3, V3] = [nor(e, j), nor(i, j), nor(i, j + 1), nor(e, j + 1)];
      const mat = j < 3 ? C.snow : C.ice;
      sheet(q, [-(i + 1) * U, prof[j][1] / V, -i * U, prof[j][1] / V, -i * U, prof[j + 1][1] / V, -(i + 1) * U, prof[j + 1][1] / V], { mat, n: N });
    }
    // the glow: crystals with light in them, and lamps close to the wall that only the baker knows, so that it fades smoothly
    for (const [a, y, w, h, k] of spots) {
      const d = v3(Math.sin(a), 0, Math.cos(a)), u = v3(d.z, 0, -d.x), i0 = Math.round((a / TAU) * seg + seg) % seg, rowOf = (yy: number) => { let j = 0; while (j < n - 2 && prof[j + 1][1] < yy) j++; return j; };
      const w1 = P[i0][rowOf(y)], root = add(w1, scale(d, 0.3)), N = Math.round(8 + 5 * k);
      for (let q = 0; q < N; q++) { const t = q / N, an = q * 2.4 + a * 3, lean = 0.2 + 0.85 * Math.sqrt(t), dir = v3(-d.x, 0, -d.z).addS(u, Math.cos(an) * lean).addS(Y, Math.sin(an) * lean * 0.9 + 0.1), L = (9.5 - 4.5 * t) * rng.range(0.75, 1.1) * (0.55 + 0.45 * k); crystal(add(root, scale(u, Math.cos(an) * t * 1.8)).addS(Y, Math.sin(an) * t * 1.8), dir, (1.25 - 0.65 * t) * rng.range(0.7, 1) * (0.6 + 0.4 * k), L, INNER[Math.max(0, Math.min(3, Math.round((1 - t) * 3.4 * k + rng.range(-0.7, 0.5))))], q < 3); }
      for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) { const ii = (i0 + Math.round(((x * w) / 26 / TAU) * seg) + seg * 2) % seg, w0 = P[ii][rowOf(y + z * h)]; soft(add(w0, scale(d, -3.9)), scale(u, 1.4), v3(0, 1.4, 0), d.clone(), [1.4 * k, 9 * k, 16.5 * k]); } void h;
    }
    for (const h of fr) { const y0 = prof[h.j0][1], y1 = prof[h.j1][1]; b.wall(h.o, h.u, Y, h.w, y1 - y0, { u: h.w / 2, v: h.y - y0, ...h.hole }, { mat: C.ice }); }
    const cap = (j: number, top: boolean, mat: number) => { const mid = P.reduce((a, p) => add(a, p[j]), v3()).mul(1 / seg); if (top) mid.y += 1.5; const R = 6, T = MATS[mat].tile, G = Array.from({ length: R + 1 }, (_, k) => P.map((row) => { const p = row[j].clone().lerp(mid, k / R); if (k && k < R) p.y += noise(p.x * 0.17, seed, p.z * 0.17) * 1.1 + noise(p.x * 0.5, seed, p.z * 0.5) * 0.35 + (top ? 0 : 0.4 * (1 - k / R)); return p; }));
      const nn = (k: number, i: number) => { const A = G[k][(i + 1) % seg], B = G[k][(i + seg - 1) % seg], D = G[Math.min(R, k + 1)][i % seg], E = G[Math.max(0, k - 1)][i % seg], q = cross(sub(A, B), sub(D, E)); if (q.len2() < 1e-6) return v3(0, top ? -1 : 1, 0); q.norm(); return top === q.y > 0 ? q.mul(-1) : q; };
      for (let k = 0; k < R; k++) for (let i = 0; i < seg; i++) { const e = (i + 1) % seg, A = G[k][i], B = G[k][e], D = G[k + 1][e], E = G[k + 1][i], q: [V3, V3, V3, V3] = top ? [B, A, E, D] : [A, B, D, E], N: [V3, V3, V3, V3] = top ? [nn(k, e), nn(k, i), nn(k + 1, i), nn(k + 1, e)] : [nn(k, i), nn(k, e), nn(k + 1, e), nn(k + 1, i)]; sheet(q, q.flatMap((p) => [p.x / T, p.z / T]), { mat, n: N, dens: k > 3 ? 2 : undefined }); } };
    cap(0, false, C.snow); cap(n - 1, true, C.ice);
    return P;
  };

  /* ------------------------------------------------------------ goods lock: the last warm room */
  b.zone = Z.lock; zones[Z.lock] = { name: 'Goods lock', probe: v3(0, 0, 44), exposure: 1.05, gain: 1.1, air: 'dock', echo: 'garage', dust: 0.014 };
  const lockHole = { hw: 6, hh: 5, c: 1.5 }, lockPath = new Path([v3(0, 0, 62), v3(0, 0, 45), v3(0, 0, 27)], nZ, nZ, 2.2);
  tunnel(b, lockPath, { ...lockHole, floor: M.grate, low: C.steel, side: M.panel, high: M.panel, ceil: M.panel, strip: { mat: M.warm, every: 4, on: 2, phase: 1 }, rib: { mat: C.steel, every: 4, depth: 0.4, width: 0.6 }, pipes: [{ a: -4.6, b: 4.4, r: 0.24, mat: C.copper }, { a: 4.6, b: 4.4, r: 0.18, mat: C.steel }] });
  b.poly(v3(0, 0, 62), nX, Y, oct(6, 5, 1.5), { mat: M.dark });
  for (const s of [-1, 1]) { b.box(v3(s * 2.45, -0.3, 61.7), v3(2.3, 4.1, 0.25), M.teal, { faces: 'xXyYz' }); b.box(v3(s * 0.5, -0.3, 61.3), v3(0.1, 1.2, 0.12), M.brass); }
  b.sign(v3(0, 3.6, 28.6), pZ, 8.4, 0.95, SN.door); b.sign(v3(-5.86, 1.4, 48), X, 3, 0.6, SN.lock);
  // coats that nobody took, a bench, boxes for the kitchen
  for (const s of [-1, 1]) { b.box(v3(s * 5.75, 0.6, 38), v3(0.12, 0.1, 4), M.wood, { collide: false }); for (let i = 0; i < 6; i++) if (s > 0 || i % 2) { const z = 34.8 + i * 1.25; b.lathe(v3(s * 5.45, -1.9, z), [[0.5, 0], [0.42, 1], [0.38, 1.7], [0.12, 2.2], [0.05, 2.45]], 10, i % 3 ? C.blanketC : C.blanketA, { collide: false, dens: 2 }); } }
  b.box(v3(5.2, -4.35, 50), v3(0.45, 0.06, 2.4), M.wood); for (const z of [48.4, 51.6]) b.box(v3(5.2, -4.7, z), v3(0.35, 0.3, 0.08), C.steel);
  goods(v3(-4.4, -5, 53), 1, 0.8, 0); goods(v3(-4.5, -5, 37), 0.9, 0.9, 1);
  props.push({ m: 'hatstand', p: v3(-5.1, -5, 59), s: 1.3 }, { m: 'hat3', p: v3(5.2, -4.29, 48.6) }, { m: 'slippers', p: v3(5, -5, 51), yaw: 1.2, s: 1.3 }, { m: 'slippers', p: v3(-5.2, -5, 40.6), yaw: 1.7, s: 1.3 }, { m: 'case2', p: v3(5.1, -5, 53.6), yaw: 1.5, s: 1.3 }, { m: 'phone', p: v3(5.2, -4.29, 51.7), s: 1.3 }, { m: 'cart', p: v3(-4.4, -5, 46.5), yaw: 1.4 },
    { m: 'cart', p: v3(4.2, -5, 42), yaw: 0.4 }, { m: 'extinguisher', p: v3(-5.4, -4.2, 57), yaw: 1.5 }, { m: 'cup', p: v3(5.2, -4.29, 50.6) }, { m: 'umbrellas', p: v3(4.9, -5, 57) });

  /* ------------------------------------------------------------ rail hall */
  b.zone = Z.rails; zones[Z.rails] = { name: 'Rail hall', probe: v3(0, 0, -10), exposure: 1.1, gain: 1, air: 'freezer', echo: 'garage', dust: 0.02 };
  const H = { x: 22, y0: -9, y1: 13, z0: -50, z1: 27 }, hz = H.z1 - H.z0, hy = H.y1 - H.y0, worksHole = { hw: 5.5, hh: 5.5, c: 2 }, creamHole = { hw: 3.2, hh: 3.2, c: 0.8 };
  b.wall(v3(H.x, H.y0, H.z1), nX, Y, H.x * 2, hy, { u: H.x, v: 9, ...lockHole }, { mat: C.insul });
  b.wall(v3(-H.x, H.y0, H.z0), X, Y, H.x * 2, hy, { u: H.x, v: 9, ...worksHole }, { mat: C.insul });
  b.wall(v3(-H.x, H.y0, H.z1), nZ, Y, hz, hy, { u: H.z1 + 12, v: 7, ...creamHole }, { mat: C.insul });
  b.wall(v3(H.x, H.y0, H.z0), pZ, Y, hz, hy, null, { mat: C.insul });
  b.wall(v3(-H.x, H.y0, H.z1), X, nZ, H.x * 2, hz, null, { mat: C.tiles });
  b.wall(v3(-H.x, H.y1, H.z0), X, pZ, H.x * 2, hz, null, { mat: M.dark });
  b.frame(v3(0, 0, H.z1), nZ, 6, 5, 1.5, 0.8, 0.6, C.steel); b.frame(v3(0, 0, H.z0), pZ, 5.5, 5.5, 2, 0.9, 0.8, C.steel); b.frame(v3(-H.x, -2, -12), X, 3.2, 3.2, 0.8, 0.5, 0.4, C.straw);
  b.sign(v3(0, 6.9, H.z0 + 0.7), pZ, 9, 1, SN.works); b.sign(v3(-H.x + 0.3, 2.6, -12), X, 7, 0.8, SN.cream); b.sign(v3(H.x - 0.3, 3.4, -28), nX, 9, 1, SN.fish);
  for (const x of [-15, -5, 5, 15]) { b.box(v3(x, 11.2, -11.5), v3(0.12, 0.3, 38), C.steel, { faces: 'xXy', dens: 1.4 }); b.box(v3(x, 10.86, -11.5), v3(0.32, 0.06, 38), C.steel, { dens: 1.4 }); }
  for (let i = 0; i < 7; i++) {
    const z = 26.1 - i * 11.2; b.box(v3(0, 12.1, z), v3(H.x, 0.6, 0.4), M.dark, { faces: 'yzZ' });
    for (const s of [-1, 1]) { b.box(v3(s * 21.6, 2, z), v3(0.4, 11, 0.55), C.steel, { faces: 'xXzZ' }); lit(v3(s * 21.15, -7.6, z + (s > 0 ? 0.5 : -0.5)), v3(0, 0, s > 0 ? -1 : 1), v3(0, 0.22, 0), C.faint); }
    for (const s of [-1, 1]) if (i < 6) { b.box(v3(s * 21.75, -5.6, z - 5.6), v3(0.25, 0.14, 5.1), C.copper, { faces: 'yYxX', dens: 1.4 }); b.box(v3(s * 21.85, -7.35, z - 5.6), v3(0.15, 1.65, 5.1), C.dado, { faces: s > 0 ? 'x' : 'X' }); }
  }
  // the hall is bright for a moment: these panels exist only for the baked light, the tubes themselves can go out
  ROWS.forEach((z, i) => { for (const s of [-1, 1]) { b.lights.push({ kind: 'rect', c: v3(s * 10, 11.6, z), u: v3(3, 0, 0), v: v3(0, 0, 0.35), n: v3(0, -1, 0), col: [52, 65, 76] }); things.push({ id: `tube${i}${s > 0 ? 'b' : 'a'}`, p: v3(s * 10, 11.45, z), shape: { h: v3(3.1, 0.2, 0.4) }, solid: false, model: 'tube', tint: [0.8, 0.95, 1], glow: 1 }); lamp(`row${i}${s > 0 ? 'b' : 'a'}`, v3(s * 10, 9.4, z), [0.75, 0.9, 1], 2, 12); } });
  // coolers under the ceiling, with ice hanging from them
  for (const [x, z] of [[-18.5, 4], [18.5, -8], [-18.5, -30], [18.5, -36]]) {
    b.box(v3(x, 8.6, z), v3(2.6, 1.5, 3.4), C.steel, { dens: 2 }); for (const k of [-1.7, 1.7]) { b.push(v3(x - Math.sign(x) * 2.62, 8.6, z + k), Quat.basis(pZ.clone(), v3(-Math.sign(x), 0, 0), cross(pZ, v3(-Math.sign(x), 0, 0)))); b.lathe(v3(), [[1.35, 0], [1.35, 0.35], [1.15, 0.35], [1.05, 0.05], [0.02, 0.05]], 20, [C.steel, C.steel, M.dark, M.rubber], { dens: 2 }); for (let q = 0; q < 5; q++) b.box(v3(Math.cos(q * 1.257) * 0.55, 0.16, Math.sin(q * 1.257) * 0.55), v3(0.5, 0.03, 0.2), C.steel, { q: Quat.axis(0, 1, 0, -q * 1.257).mul(Quat.axis(1, 0, 0, 0.5)), collide: false, dens: 1 }); b.pop(); }
    icicles(x - 2.4, x + 2.4, 7.1, z - 3.2, z + 3.2, 16, 2); emitters.push({ kind: 'frost', p: v3(x - Math.sign(x) * 3.4, 8, z), d: v3(-Math.sign(x), -0.5, 0), rate: 5, size: 1.6 });
  }
  pipe([v3(-21, 10.4, 26), v3(-21, 10.4, -49.5)], 0.32, C.copper); pipe([v3(21, 10.6, 26), v3(21, 10.6, -49.5)], 0.32, C.steel); pipe([v3(20.2, 10.4, 26), v3(20.2, 10.4, -49.5)], 0.18, C.copper, false);
  // snow along the walls, ice that has pushed its way in around the far door
  drift(v3(-21.95, -9, 26), nZ, X, 34, 3.4, 1.6); drift(v3(-21.95, -9, -17), nZ, X, 32, 4.4, 2.6); drift(v3(21.95, -9, -49), pZ, nX, 36, 4.6, 3); drift(v3(21.95, -9, -10), pZ, nX, 35, 3, 1.4); drift(v3(-21, -9, -49.95), X, pZ, 14, 5, 3); drift(v3(7, -9, -49.95), X, pZ, 14, 5, 3.2);
  for (const [x, y, d, r, l] of [[-9.5, -8.8, v3(-0.2, 1, 0.5), 1.3, 7], [9.8, -8.8, v3(0.3, 1, 0.4), 1.5, 8.5], [-15, -8.8, v3(0.1, 0.8, 0.7), 1, 5], [16, -8.8, v3(-0.3, 1, 0.8), 0.9, 4.5], [-8, 12.6, v3(0.2, -1, 0.5), 1.1, 5], [9, 12.6, v3(-0.1, -1, 0.6), 1.2, 6]] as [number, number, V3, number, number][]) cluster(v3(x, y, -49.4), d, r, l, 4, [C.ice, C.ice, C.snow]);
  lit(v3(-11, 8.6, -49.85), v3(22, 0, 0), v3(0, 2.4, 0), INNER[4]); for (let i = 0; i <= 8; i++) b.box(v3(-11 + i * 2.75, 9.8, -49.7), v3(0.12, 1.4, 0.2), C.steel, { collide: false });
  // butcher's tables, scales and crates, all under a layer of frost
  for (const [x, z, yaw] of [[-17, 14, 1.57], [17.5, 12, 1.57], [17, -20, 1.4]]) { b.push(v3(x, -9, z), Quat.axis(0, 1, 0, yaw)); b.box(v3(0, 1.5, 0), v3(3, 0.12, 1.1), C.steel); b.box(v3(0, 0.5, 0), v3(2.8, 0.06, 1), C.steel); for (const p of [-2.7, 2.7]) for (const q of [-0.9, 0.9]) b.box(v3(p, 0.75, q), v3(0.09, 0.75, 0.09), C.steel, { faces: 'xXzZ' }); b.box(v3(-1.6, 1.85, 0), v3(0.8, 0.22, 0.7), M.wood, { dens: 2 }); lump(v3(1.3, 1.6, 0.1), 0.8, 0.35); b.pop(); }
  goods(v3(-18.4, -9, 20), 1.4, 1.2, 0); goods(v3(18, -9, 2), 1.4, 1.2, 1); goods(v3(-17.5, -9, 1), 1.3, 1.2, 3); goods(v3(-17, -9, -27), 1.4, 1.2, 0); goods(v3(17.6, -9, 20.5), 1.4, 1.2, 2); goods(v3(-6, -9, -44), 1.4, 1.2, 1);
  crate(-14.5, -7.9, 21, 0.4, 'ammo'); crate(14.8, -7.9, -2, 0.9, 'shield'); crate(-13.6, -7.9, -31, 0.2, 'hound'); crate(13.4, -7.9, -41, 1.1, 'ammo');
  for (const z of [16, -14, -40]) lamp('blue' + z, v3(0, -7.4, z), [0.12, 0.45, 1], 1.4, 12);
  props.push({ m: 'clock', p: v3(0, 6, 26.6), yaw: Math.PI, fixed: true, s: 2 });
  for (const [x, i, big] of [[-8, 1, 0], [3, 1, 1], [8.5, 2, 1], [-2.4, 2, 0], [-9, 3, 1], [1.5, 3, 0], [18, 3, 0], [9.5, 4, 0], [-1.8, 4, 1], [-9.6, 5, 0], [2.6, 5, 1], [8, 5, 0]]) loose(x, 11.52, 26.1 - i * 11.2, !!big);
  for (const [m, x, y, z, yaw, q] of [['fishSnapper', -17.4, -7.3, 13.2, 0, 3], ['fishEmperor', -16.8, -7.3, 14.1, 0.3, 3], ['fishTrigger', -17.2, -7.3, 15.4, -0.2, 3], ['bucket', -15.2, -9, 12.4, 0, 2.2], ['bucket', -15.6, -9, 16.6, 1, 2.2], ['applebasket', 18.4, -9, 8.4, 0, 1.5], ['cabbage', 17.6, -7.36, 11.4, 0, 0.9], ['lettuce', 17.4, -7.36, 13.2, 0, 0.8], ['clam', 17, -7.3, -18.8, 0.4, 1.4], ['crab', 16.6, -7.3, -20, 1, 1.8], ['crab', 17.4, -7.3, -21.2, 2, 1.8], ['cart', -12, -9, 5, 0.6, 1.3], ['cart', 11.5, -9, -13, 2, 1.3], ['wheelbarrow', 13, -9, -30, 0.8, 1.3], ['spade', -12.6, -9, -46.2, 0.4, 1.4], ['wheelbarrow', -9.5, -9, -37, 2.4, 1.3], ['hosereel', 19.6, -9, 24.6, 3.6, 1.3], ['stool', -14.6, -9, 14.6, 0, 1.4], ['extinguisher', -8.4, -4.4, 26.6, 3.14, 1.4], ['banner', -11, 9.4, 26.75, 3.14, 1.4], ['banner', 11, 9.4, 26.75, 3.14, 1.4]] as [string, number, number, number, number, number][]) props.push({ m, p: v3(x, y, z), yaw, s: q });
  props.push({ m: 'hammerhead', p: v3(21.2, 1.4, -14.5), yaw: -Math.PI / 2, s: 1.7, fixed: true });
  // goods on hooks. The script lets them swing when something flies past
  let hn = 0; const hang = (x: number, z: number, model: string, r: number, hp: number, y = 10.8) => things.push({ id: 'hang' + hn++, p: v3(x, y - ROPE, z), shape: { r }, solid: false, model, data: { hang: true, hp, top: v3(x, y, z) } });
  for (const [i, x] of [-15, -5, 5, 15].entries()) for (let k = 0; k < 7; k++) { const z = 17 - k * 9.6 - (i % 2) * 4.2; if (z < -46 || (i === 0 && Math.abs(z + 12) < 6)) continue; const t = (i * 3 + k * 5) % 7; hang(x, z, t < 3 ? 'side' : t < 5 ? 'ham' : t === 5 ? 'links' : 'tuna', t < 3 ? 1.5 : t < 5 ? 1.2 : 1.5, 70); }

  /* ------------------------------------------------------------ ice cream, side room */
  b.zone = Z.cream; zones[Z.cream] = { name: 'Ice cream', probe: v3(-35, -1, -12), exposure: 1, gain: 1, air: 'freezer', echo: 'room', dust: 0.01 };
  const cp = new Path([v3(-H.x, -2, -12), v3(-27, -2, -12)], nX, nX, 1.7); tunnel(b, cp, { ...creamHole, floor: M.checker, low: C.straw, side: C.vanil, high: C.vanil, ceil: C.straw });
  const I = { x0: -47, x1: -27, z0: -23, z1: -1, y0: -6.5, y1: 4 }, iy = I.y1 - I.y0;
  b.wall(v3(I.x1, I.y0, I.z0), pZ, Y, 22, iy, { u: 11, v: 4.5, ...creamHole }, { mat: C.vanil }); b.wall(v3(I.x0, I.y0, I.z1), nZ, Y, 22, iy, null, { mat: C.straw });
  b.wall(v3(I.x1, I.y0, I.z1), nX, Y, 20, iy, null, { mat: C.vanil }); b.wall(v3(I.x0, I.y0, I.z0), X, Y, 20, iy, null, { mat: C.vanil });
  b.wall(v3(I.x0, I.y0, I.z1), X, nZ, 20, 22, null, { mat: M.checker }); b.wall(v3(I.x0, I.y1, I.z0), X, pZ, 20, 22, null, { mat: C.mint });
  for (const [o, u, l] of [[v3(I.x0 + 0.02, 2.9, I.z1), nZ, 22], [v3(I.x1 - 0.02, 2.9, I.z0), pZ, 22], [v3(I.x1, 2.9, I.z1 - 0.02), nX, 20], [v3(I.x0, 2.9, I.z0 + 0.02), X, 20]] as [V3, V3, number][]) { const n = cross(u, Y); b.push(add(o, scale(u, l / 2)), Quat.basis(u, Y, n)); b.box(v3(0, 0, 0.25), v3(l / 2, 0.14, 0.25), C.mint, { faces: 'yZY' }); lit(v3(-l / 2 + 0.6, 0.16, 0.4), v3(l - 1.2, 0, 0), v3(0, 0, -0.3), C.pink); for (let k = 0; k < l; k++) b.lathe(v3(-l / 2 + k + 0.5, -0.14, 0.25), [[0.02, -0.5], [0.35, -0.34], [0.5, 0]], 8, k % 2 ? C.straw : C.vanil, { collide: false, dens: 1, a0: -Math.PI / 2, a1: Math.PI / 2 }); b.pop(); }
  // counter with eight tubs, glass in front, bottles behind. Things: the tubs can be shot
  b.box(v3(-42.4, -5.3, -12), v3(1.1, 1.2, 7.6), C.straw, { faces: 'xXzZ' }); b.box(v3(-42.4, -4.02, -12), v3(1.35, 0.1, 7.9), M.marbleB); for (let k = 0; k < 15; k++) b.box(v3(-41.25, -5.3, -19 + k), v3(0.06, 1.1, 0.34), k % 2 ? C.vanil : C.mint, { collide: false, dens: 1.5 });
  for (let k = 0; k < 8; k++) things.push({ id: 'tub' + k, p: v3(-42.4, -3.45, -18.1 + k * 1.75), shape: { r: 0.78 }, solid: true, model: 'tub' + (k % 4), data: { tub: true, hp: 20 } });
  for (const y of [-3.2, -1.6, 0]) { b.box(v3(-46.6, y, -12), v3(0.4, 0.07, 7), M.brass); for (let k = 0; k < 13; k++) if (rng.next() < 0.8) props.push({ m: 'bottle' + (1 + rng.int(4)), p: v3(-46.6, y + 0.07, -18 + k), s: 2.4, yaw: rng.range(0, 6) }); }
  // the big cone in the corner
  b.lathe(v3(-31.5, -6.5, -18.5), [[0.5, 0.0], [0.3, 0.35], [0.35, 0.5], [1.9, 4.4], [2.1, 4.5], [2.1, 4.9]], 28, [M.brass, M.brass, C.waffle, C.waffle, C.waffle], { dens: 3 }); for (const [x, y, z, r, m] of [[-0.8, 5.5, 0.4, 1.35, C.straw], [0.9, 5.6, 0.3, 1.3, C.vanil], [0, 5.6, -0.9, 1.3, C.mint], [0.05, 7.1, 0, 1.3, C.choc]] as const) b.lathe(v3(-31.5 + x, -6.5 + y, -18.5 + z), Array.from({ length: 7 }, (_, i) => { const a = -1.2 + i * 0.4615; return [Math.max(0.02, Math.cos(a) * r), Math.sin(a) * r] as [number, number]; }), 20, m, { dens: 2.5 });
  for (const [x, z] of [[-33, -4.5], [-37.5, -5], [-34.5, -9]]) { b.lathe(v3(x, -6.5, z), [[0.7, 0], [0.1, 0.12], [0.1, 1.7], [1, 1.75], [1, 1.86], [0.02, 1.87]], 18, [M.brass, M.brass, C.vanil, C.vanil, C.vanil], { dens: 2 }); props.push({ m: 'coupe', p: v3(x + 0.3, -4.63, z), s: 3 }, { m: 'coupe', p: v3(x - 0.4, -4.63, z + 0.3), s: 3 }); for (const s of [-1, 1]) props.push({ m: 'stool', p: v3(x + s * 1.7, -6.5, z + s * 0.4), s: 1.7, yaw: s }); }
  props.push({ m: 'register', p: v3(-42.1, -3.92, -5.2), yaw: 1.57, s: 1.6 }, { m: 'coupes', p: v3(-42.9, -3.92, -19.2), yaw: 1.57, s: 1.4 }, { m: 'menu', p: v3(-39.6, -6.5, -3.6), yaw: 1.2, s: 1.6 }, { m: 'cloche', p: v3(-42.1, -3.92, -4.2), s: 1.8 }, { m: 'cake', p: v3(-37.5, -4.63, -5), s: 1.8 }, { m: 'poster1', p: v3(-36.6, -1.4, -1.06), yaw: Math.PI, s: 1.5 }, { m: 'poster3', p: v3(-39.8, -1.4, -1.06), yaw: Math.PI, s: 1.5 }, { m: 'poster2', p: v3(-40.5, -1.4, -22.94), s: 1.5 }, { m: 'gnome', p: v3(-45.8, -6.5, -21.8), yaw: 0.8, s: 1.6 });
  lamp('cream1', v3(-37, 2.4, -12), [1, 0.5, 0.72], 2.2, 12); lamp('cream2', v3(-31, 2, -17), [0.6, 1, 0.85], 1.4, 9);

  /* ------------------------------------------------------------ ice works: a cave with a machine in it */
  b.zone = Z.works; zones[Z.works] = { name: 'Ice works', probe: v3(12, -12, -80), exposure: 1.1, gain: 0.95, air: 'ice', echo: 'dome', dust: 0.022 };
  tunnel(b, new Path([v3(0, 0, H.z0), v3(0, 0, -59)], nZ, nZ, 1.8), { ...worksHole, floor: M.grate, low: C.steel, side: C.insul, high: C.ice, ceil: C.ice, rib: { mat: C.steel, every: 4, depth: 0.4, width: 0.5 } });
  const K = v3(0, -14, -84), crackHole = { hw: 3.4, hh: 3.4, c: 1 }, bellHole = { hw: 5, hh: 5, c: 1.6 };
  const prof: [number, number][] = [[20, -38], [23.5, -35.5], [25.5, -32], [26, -28], [26, -24.5], [26.5, -21], [27, -17], [27, -13.5], [27, -10], [26.5, -6.5], [26, -3], [25.5, 0.5], [24.5, 4], [22, 8], [17, 11.5], [9, 14]];
  // angle, height, width, height, strength of the places where the ice glows
  const spots: [number, number, number, number, number][] = [[1.05, -25, 9, 7, 1], [2.35, -13, 8, 13, 1.1], [-0.95, 0, 9, 6, 0.8], [0.7, -3, 6, 7, 0.9], [-2.45, -31, 11, 5, 1.1], [2.2, 4, 7, 5, 0.6], [-0.75, -30, 8, 5, 0.9], [-2.2, -2, 6, 8, 0.55]];
  cave(K, prof, 80, 7, [
    { i: 0, j0: 8, j1: 13, d: 25, w: 15, y: 0, hole: worksHole }, { i: 40, j0: 1, j1: 5, d: 25, w: 14, y: -28, hole: bellHole }, { i: 20, j0: 6, j1: 10, d: 25, w: 14, y: -10, hole: crackHole },
  ], spots);
  b.frame(v3(0, 0, -59), nZ, 5.5, 5.5, 2, 0.9, 0.7, C.steel); b.frame(v3(0, -28, -109), pZ, 5, 5, 1.6, 0.9, 0.8, C.steel); b.frame(v3(25, -10, -84), nX, 3.4, 3.4, 1, 0.7, 0.6, M.hazard);
  // the cooling tower in the middle, with a fan on top
  b.lathe(v3(K.x, -38, K.z), [[6.5, 0], [6.5, 1.4], [5, 2], [5, 5], [5.5, 5.4], [5.5, 6.2], [4.6, 6.8], [4.6, 15], [5.2, 15.6], [5.2, 16.4], [4.4, 17], [4.4, 22], [6.6, 25], [6.6, 26.4], [6, 26.4], [5.4, 24.6], [0.02, 24.2]], 28, [M.hazard, C.chrome, M.dark, C.chrome, C.chrome, C.chrome, M.dark, C.chrome, C.chrome, C.chrome, C.copper, C.chrome, C.chrome, C.chrome, M.dark, M.rubber], { dens: 2.4 });
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; b.push(around(K, a, 4.75, -27), Quat.look(v3(Math.sin(a), 0, Math.cos(a)))); b.box(v3(0, 0, 0.1), v3(0.5, 3.4, 0.3), C.chrome, { dens: 1.6 }); b.pop(); if (k % 2) { b.push(around(K, a, 4.66, -20), Quat.look(v3(-Math.sin(a), 0, -Math.cos(a)))); lit(v3(-0.7, -0.5, 0), v3(1.4, 0, 0), v3(0, 1, 0), k % 4 === 1 ? M.amber : C.glow); b.pop(); } }
  things.push({ id: 'bigfan', p: v3(K.x, -12.3, K.z), shape: { h: v3(5.2, 0.4, 5.2) }, solid: true, model: 'bigfan' });
  for (const [a, y, r] of [[0.6, -31, 0.7], [2.3, -29, 0.55], [3.8, -33, 0.7], [5.2, -24, 0.6]]) { const p = around(K, a, 4.4, y), q = around(K, a, 26, y + 2); pipe([p, q], r, C.copper); }
  // cold light from above, warm lamps around the foot of the machine
  soft(v3(K.x + 9, 7.5, K.z + 8), v3(1.8, 0, 0), v3(0, 0, 1.8), v3(-0.35, -1, -0.3).norm(), [16, 21, 27], 4);
  for (let k = 0; k < 5; k++) { const a = 0.5 + (k / 5) * TAU; b.push(around(K, a, 7.4, -37.2), Quat.look(v3(Math.sin(a), 0, Math.cos(a)))); b.box(v3(0, 0.3, 0), v3(0.7, 0.35, 0.3), M.hazard); lit(v3(-0.55, 0.12, 0.31), v3(1.1, 0, 0), v3(0, 0.36, 0), M.amber); b.pop(); b.lights.push({ kind: 'rect', c: around(K, a, 7.6, -36), u: v3(0.4, 0, 0), v: v3(0, 0, 0.4), n: v3(-Math.sin(a), 0.9, -Math.cos(a)).norm(), col: [34, 14, 2.4] }); }
  // light inside the ice, crystals, a frozen waterfall
  for (const [a, rr, out, tan, rad, l] of [[1.75, 12, 0.5, 0.9, 1.25, 19], [2.0, 15, 0.3, 0.55, 0.9, 15], [1.6, 17, 0.35, 0.7, 0.7, 12], [-0.72, 13, 0.55, -0.85, 1.3, 20], [-0.95, 16, 0.25, -0.5, 0.85, 14], [-2.65, 13, 0.6, 0.7, 1.05, 17], [-2.35, 16, 0.3, 0.9, 0.7, 13], [0.55, 14, 0.5, 0.8, 1, 16]] as number[][]) { const d = v3(Math.sin(a), 0, Math.cos(a)); crystal(around(K, a, rr, -38.8), v3(d.x * out + d.z * tan, 1, d.z * out - d.x * tan), rad, l, C.ice); }
  for (let k = 0; k < 12; k++) { const a = rng.range(0, TAU); if (Math.abs(Math.sin(a / 2)) > 0.88) continue; cluster(around(K, a, rng.range(13, 19), -37.6), v3(rng.range(-0.4, 0.4), 1, rng.range(-0.4, 0.4)), rng.range(0.6, 1.4), rng.range(2.5, 6.5), 3, [C.ice, C.snow]); }
  for (let k = 0; k < 9; k++) { const a = 2.72 + k * 0.045 - 0.9, r = 23.4 - (k % 3) * 0.5, n = 5; for (let i = 0; i < n; i++) b.lathe(around(K, a, r, 0), [[0.9 + noise(k, i, 1) * 0.3, -38 + i * 9.4], [0.7 + noise(k, i + 1, 1) * 0.3, -38 + (i + 1) * 9.4]], 9, C.ice, { dens: 1.4 }); }
  for (let k = 0; k < 70; k++) { const a = rng.range(0, TAU), r = rng.range(6, 20), h = rng.range(1.5, 5.5); b.push(around(K, a, r, 14.2 - r * 0.32), Quat.axis(1, 0, 0, Math.PI)); b.lathe(v3(), [[h * 0.1, -1.5], [h * 0.06, h * 0.5], [0.02, h]], 6, C.ice, { collide: false, dens: 1 }); b.pop(); }
  for (const [x, z, big] of [[-8, -100, 1], [8, -101, 1], [0, -101.5, 1], [13, -92, 0], [-13, -91, 1], [-13, -77, 0], [14, -75, 1], [5, -71, 0], [-6, -70, 1], [1.5, -96, 0]]) loose(x, 9.2, z, !!big, 7);
  props.push({ m: 'hosereel', p: v3(-14, -4.3, -70), yaw: 0.9, s: 1.2 }, { m: 'hosereel', p: v3(8.4, -37.6, -87), yaw: 2.2, s: 1.6 }, { m: 'spade', p: v3(-8.6, -37.6, -97.4), yaw: 0.8, s: 1.6 }, { m: 'wheelbarrow', p: v3(-7, -37.6, -99), yaw: 2.6, s: 1.6 });
  // the whale shark. Nobody had the heart to take it out
  { const a = -Math.PI / 2, p = around(K, a, 21.6, -15); b.push(p, Quat.look(v3(-1, 0, 0)));
    const E = 36, el = (i: number, w: number, h: number, z: number, wob = 0) => { const t = ((i % E) / E) * TAU, k = 1 + noise(Math.cos(t) * 2, Math.sin(t) * 2, z + 5) * wob; return v3(Math.cos(t) * w * k, Math.sin(t) * h * k, z); }, up = (i: number, z: number) => { const t = ((i % E) / E) * TAU; return v3(Math.cos(t), Math.sin(t), z).norm(); };
    const loops: [number, number, number, number, number][] = [[8.6, 5, -2.6, 0, C.ice], [8.2, 4.7, 1.2, 0, INNER[0]], [8.7, 5.2, 2.1, 0.04, C.ice], [10, 6.6, 1.3, 0.12, C.ice], [12.2, 8.6, -1.6, 0.16, C.ice], [14, 10.4, -5.4, 0.1, C.ice]];
    for (let q = 0; q < loops.length - 1; q++) for (let i = 0; i < E; i++) { const A = loops[q], B = loops[q + 1], nz = (l: number) => [-9, -9, 2.5, 1.4, 0.6, 0.4][l], N = (l: number, j: number) => (nz(l) < 0 ? up(j, 0).mul(-1) : up(j, nz(l))), uv = (l: number, j: number) => [(j / E) * 3, l * 0.33]; sheet([el(i, A[0], A[1], A[2], A[3]), el(i, B[0], B[1], B[2], B[3]), el(i + 1, B[0], B[1], B[2], B[3]), el(i + 1, A[0], A[1], A[2], A[3])], [...uv(q, i), ...uv(q + 1, i), ...uv(q + 1, i + 1), ...uv(q, i + 1)], { mat: B[4], n: q === 0 ? undefined : [N(q, i), N(q + 1, i), N(q + 1, i + 1), N(q, i + 1)] }); }
    const disc = Array.from({ length: E }, (_, i) => { const t = (i / E) * TAU; return [Math.cos(t) * 8.6, Math.sin(t) * 5] as [number, number]; }); b.poly(v3(0, 0, -2.55), X, Y, disc, { mat: INNER[4] }); b.lights.push({ kind: 'rect', c: b.w(v3(0, 0, -2.4)), u: v3(0, 0, 4), v: v3(0, 2.5, 0), n: v3(1, 0, 0), col: [0.42 * 0.95 * 1.6, 2.4 * 0.95 * 1.6, 4.4 * 0.95 * 1.6] }); b.poly(v3(0, 0, 1.3), X, Y, disc.map(([x, y]) => [x * 0.95, y * 0.94] as [number, number]), { mat: C.clear, occlude: false });
    b.pop(); props.push({ m: 'whaleshark', p: add(p, v3(0.2, -2.4, 0)), q: Quat.axis(0, 1, 0, Math.PI / 2), fixed: true, id: 'shark' }); for (let k = 0; k < 8; k++) crystal(add(p, v3(1.4, k % 2 ? 6 : -6, -8 + k * 2.2)), v3(1, k % 2 ? -0.5 : 0.7, rng.range(-0.6, 0.6)), 0.6, rng.range(2, 3.6), C.ice); }
  // platform with the workshop
  b.box(v3(-15.5, -4.6, -66.5), v3(5, 0.25, 3.4), M.grate, { q: Quat.axis(0, 1, 0, 0.72) }); b.cyl(v3(-15.5, -4.8, -66.5), v3(-19, -13, -63), 0.35, 8, C.steel); b.cyl(v3(-13.5, -4.8, -64), v3(-15, -11, -60), 0.3, 8, C.steel);
  lamp('bench', v3(-14.6, -0.6, -67.4), [1, 0.72, 0.4], 2.2, 10); lamp('flood1', v3(9, -33, -98), [1, 0.7, 0.35], 2.4, 12, { spot: v3(-0.5, 0.5, 0.2) }); lamp('flood2', v3(-10, -33, -72), [0.3, 0.7, 1], 2, 12);
  crate(8, -36.4, -70, 0.3, 'ammo'); crate(10.2, -36.4, -71, 0.8, 'hound'); crate(-9, -36.4, -99, 0.5, 'shield'); crate(-14.5, -3.3, -65, 0.8, 'ammo');
  goods(v3(12, -37.4, -94), 1.4, 1.2, 3); goods(v3(-13, -37.4, -90), 1.4, 1.2, 0);
  for (const y of [-30, -12, 2]) emitters.push({ kind: 'frost', p: v3(rng.range(-8, 8), y, K.z + rng.range(-10, 10)), rate: 4, size: 2.2 });

  // crack behind the frozen hatch: the way around the guarded door
  const crack = new Path([v3(25, -10, -84), v3(33, -10.5, -86), v3(42, -14, -95), v3(44, -20, -109), v3(38, -25, -122), v3(28, -27, -132), v3(17, -27, -135)], X, nX, 2);
  tunnel(b, crack, { ...crackHole, floor: C.snow, low: C.ice, side: C.ice, high: C.ice, ceil: C.ice, strip: { mat: C.faint, every: 7, on: 1, phase: 3 } });
  for (let k = 2; k < 17; k++) { const q = crack.at((k / 18) * crack.len), r = cross(q.t, Y).norm(), s = k % 2 ? 1 : -1; crystal(add(q.p, scale(r, s * 3.5)).addS(Y, -2.6), v3(-r.x * s * 0.35, 1, -r.z * s * 0.35), 0.45, rng.range(1.2, 2.2), k % 3 ? C.ice : INNER[3], false); if (k % 3 === 0) { const c0 = add(q.p, scale(r, s * 1.9)).addS(Y, -1.2); soft(c0, scale(q.t, 0.9), v3(0, 0.9, 0), scale(r, s), [1.6, 9, 17], 2); soft(c0, scale(q.t, 0.9), v3(0, 0.9, 0), scale(r, -s), [0.8, 4.5, 8.5], 2); } }
  things.push({ id: 'icewall', p: v3(24.6, -10, -84), q: Quat.look(nX), shape: { h: v3(3.7, 3.7, 0.6) }, solid: true, model: 'icewall', hp: 60 });

  /* ------------------------------------------------------------ bell room with the tone lock */
  b.zone = Z.bells; zones[Z.bells] = { name: 'Bell room', probe: v3(0, -27, -135), exposure: 1.15, gain: 1.2, air: 'ice', echo: 'dome', dust: 0.02 };
  tunnel(b, new Path([v3(0, -28, -109), v3(0, -28, -118)], nZ, nZ, 1.8), { ...bellHole, floor: M.grate, low: C.steel, side: C.steel, high: M.dark, ceil: M.dark, rib: { mat: C.steel, every: 4, depth: 0.35, width: 0.5 } });
  const B = v3(0, 0, -135), BR = 17, bs = 2 * BR * Math.tan(Math.PI / 8), By = -38, vaultHole = { hw: 6.5, hh: 6.5, c: 2.4 }, cr = BR / Math.cos(Math.PI / 8);
  for (let k = 0; k < 8; k++) {
    const { d, u } = side(k, 8), P = ({ 0: { v: 10, ...bellHole }, 2: { v: 11, ...crackHole }, 4: { v: 11, ...vaultHole } } as Record<number, Hole & { v: number }>)[k], o = add(B, scale(d, BR)).addS(u, -bs / 2);
    b.wall(add(o, v3(0, By, 0)), u, Y, bs, 22.5, P ? { u: bs / 2, ...P } : null, { mat: M.marbleB });
    const a = ((k + 0.5) / 8) * TAU, cd = v3(Math.sin(a), 0, Math.cos(a)); b.push(add(B, scale(cd, cr - 0.5)), Quat.look(cd)); b.box(v3(0, -27, 0), v3(0.9, 11, 0.9), M.marbleB, { faces: 'xXZ' }); for (const y of [-33.6, -27, -20.4]) b.box(v3(0, y, 0.05), v3(1.02, 0.16, 1), M.brass, { faces: 'xXyYZ', collide: false }); b.box(v3(0, -37.2, 0.1), v3(1.2, 0.8, 1.2), C.steel); lit(v3(-0.9, -36.36, 1.25), v3(1.8, 0, 0), v3(0, 0, -0.3), M.amber); b.lights.push({ kind: 'rect', c: b.w(v3(0, -35.6, 1.9)), u: b.q.rot(v3(0.7, 0, 0)), v: v3(0, 0.3, 0), n: b.q.rot(v3(0, 0.55, -1).norm()), col: [26, 13, 3.4] }); b.pop();
    if (!P) { b.push(add(B, scale(d, BR)), Quat.look(d)); b.box(v3(0, -27.5, 0.15), v3(4.6, 7.6, 0.16), M.marbleT, { faces: 'xXyYZ' }); b.box(v3(0, -35.6, 0.4), v3(4.9, 0.25, 0.4), M.brass); lit(v3(-4.4, -35.3, 0.7), v3(8.8, 0, 0), v3(0, 0, -0.4), C.glow); b.quad(v3(-3.4, -34, 0.33), v3(3.4, -34, 0.33), v3(3.4, -21.2, 0.33), v3(-3.4, -21.2, 0.33), { mat: INNER[2] }); for (const s of [-1, 0, 1]) b.box(v3(s * 3.4, -27.6, 0.4), v3(0.12, 6.5, 0.12), M.brass, { collide: false }); for (const y of [-34, -27.6, -21.2]) b.box(v3(0, y, 0.4), v3(3.5, 0.12, 0.12), M.brass, { collide: false }); cluster(v3(k % 2 ? -2.6 : 2.4, -35.2, 0.5), v3(k % 2 ? 0.3 : -0.3, 1, 0.3), 0.5, 3.2, 4); b.pop(); }
  }
  b.lathe(add(B, v3(0, By, 0)), [[cr + 0.1, 0], [12, 0]], 32, C.ice, { flat: true }); b.lathe(add(B, v3(0, By, 0)), [[12, 0], [11.6, 0.35], [9.8, 0.35], [9.5, 0.02], [0.02, 0.02]], 32, [M.brass, M.brass, M.brass, C.ice], { flat: true });
  b.lathe(add(B, v3(0, 0, 0)), ([[0.02, -8.5], [5, -9], [10, -10.6], [14.5, -13.2], [cr + 0.1, -16]] as [number, number][]), 32, [M.marbleB, M.marbleB, M.marbleB, M.marbleB], {});
  b.lathe(add(B, v3(0, 0, 0)), [[10.6, -11.7], [10.6, -11.2], [9.4, -11.2], [9.4, -11.7], [10.6, -11.7]], 40, M.brass, { dens: 2 }); for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU + 0.13; b.lathe(around(B, a, 10, -12.08), [[0.02, 0], [0.17, 0.07], [0.2, 0.2], [0.08, 0.38]], 8, C.candle, { collide: false, dens: 0.6 }); }
  b.frame(v3(0, -28, -118), nZ, 5, 5, 1.6, 0.8, 0.6, M.brass); b.frame(v3(17, -27, -135), nX, 3.4, 3.4, 1, 0.5, 0.5, C.ice); b.frame(v3(0, -27, -152), pZ, 6.5, 6.5, 2.4, 1.4, 1, M.brass);
  b.sign(v3(0, -16.75, -150.9), pZ, 8, 0.8, SN.tones);
  for (const [a, big] of [[0.45, 1], [1.95, 0], [3.6, 1], [5.2, 0]]) loose(B.x + Math.sin(a) * 12.4, -14.6, B.z + Math.cos(a) * 12.4, !!big, 3.4);
  // the lock: a brass beam over the door with four windows, and three bolts in front of the door
  b.box(v3(0, -18.9, -151.2), v3(6.4, 1, 0.5), M.brass, { dens: 3 }); for (let k = 0; k < 4; k++) b.box(v3(-4.5 + k * 3, -18.9, -150.72), v3(1.05, 0.8, 0.06), M.rubber, { faces: 'Z', dens: 3, collide: false });
  for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) things.push({ id: `win${k}${i}`, p: v3(-4.5 + k * 3, -18.9, -150.5), shape: { r: 0.8 }, solid: false, model: 'shape' + i, scale: 0.62, glow: 1, visible: false });
  for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) things.push({ id: `glass${k}${i}`, p: v3(0, -60, 0), shape: { r: 0.01 }, solid: false, model: 'shape' + i, scale: 0.075, glow: 1, visible: false });
  for (let k = 0; k < 3; k++) things.push({ id: 'bolt' + k, p: v3(0, -30.6 + k * 3.6, -151), shape: { h: v3(8.2, 0.5, 0.5) }, solid: true, model: 'bolt', data: { x: k % 2 ? 1 : -1 } });
  BELLS.forEach((q, i) => { const a = (q.a / 180) * Math.PI, p = around(B, a, 10, q.y); things.push({ id: 'bell' + i, p, q: Quat.look(v3(Math.sin(a), 0, Math.cos(a))), shape: { r: q.r }, solid: true, model: 'bell' + i, glow: 0.25 }); lamp('bell' + i, around(B, a, 7.4, q.y - 0.4), TONE_TINT[i], 2.8, 10); });
  for (let k = 0; k < 5; k++) { const a = 0.4 + k * 1.3; icicles(Math.sin(a) * 13 - 1.5, Math.sin(a) * 13 + 1.5, -13.4, B.z + Math.cos(a) * 13 - 1.5, B.z + Math.cos(a) * 13 + 1.5, 7, 2.4); }
  lamp('lockA', v3(0, -15.5, -146), [1, 0.75, 0.4], 2.6, 12); lamp('lockB', v3(0, -34, -135), [0.2, 0.6, 1], 1.6, 12);

  /* ------------------------------------------------------------ store room */
  b.zone = Z.store; zones[Z.store] = { name: 'Store room', probe: v3(0, -24, -186), exposure: 1.35, gain: 2.1, air: 'freezer', echo: 'garage', dust: 0.024 };
  const ST = { x: 30, y0: -38, y1: -9, z0: -214, z1: -160 }, sy = ST.y1 - ST.y0, sz = ST.z1 - ST.z0, campHole = { hw: 4.5, hh: 4.5, c: 1.5 }, ventHole = { hw: 3, hh: 3, c: 0.8 };
  tunnel(b, new Path([v3(0, -27, -152), v3(0, -27, ST.z1)], nZ, nZ, 2), { ...vaultHole, floor: M.grate, low: C.steel, side: C.insul, high: C.insul, ceil: M.dark, rib: { mat: M.brass, every: 2, depth: 0.4, width: 0.5 } });
  b.wall(v3(ST.x, ST.y0, ST.z1), nX, Y, 60, sy, { u: 30, v: 11, ...vaultHole }, { mat: C.insul }); b.wall(v3(-ST.x, ST.y0, ST.z0), X, Y, 60, sy, { u: 30, v: 8, ...campHole }, { mat: C.insul });
  b.wall(v3(-ST.x, ST.y0, ST.z1), nZ, Y, sz, sy, null, { mat: C.insul }); b.wall(v3(ST.x, ST.y0, ST.z0), pZ, Y, sz, sy, { u: 10, v: 23, ...ventHole }, { mat: C.insul });
  b.wall(v3(-ST.x, ST.y0, ST.z1), X, nZ, 60, sz, null, { mat: C.frost }); b.wall(v3(-ST.x, ST.y1, ST.z0), X, pZ, 60, sz, null, { mat: M.dark });
  b.frame(v3(0, -27, ST.z1), nZ, 6.5, 6.5, 2.4, 0.8, 0.6, C.steel); b.frame(v3(0, -30, ST.z0), pZ, 4.5, 4.5, 1.5, 0.8, 0.7, C.copper); b.frame(v3(ST.x, -15, -204), nX, 3, 3, 0.8, 0.6, 0.5, M.hazard);
  b.sign(v3(0, -24.2, ST.z0 + 0.6), pZ, 6, 0.8, SN.bakery);
  for (let i = 0; i < 5; i++) { const z = -164 - i * 11.5; b.box(v3(0, -9.7, z), v3(30, 0.7, 0.4), M.dark, { faces: 'yzZ' }); for (const s of [-1, 1]) { b.box(v3(s * 29.6, -23, z), v3(0.4, 14.5, 0.5), C.steel, { faces: 'xXzZ' }); lit(v3(s * 29.15, -36.8, z + (s > 0 ? 0.5 : -0.5)), v3(0, 0, s > 0 ? -1 : 1), v3(0, 0.22, 0), C.faint); } }
  const KEPT: [string, number][] = [['trunk', 1.5], ['vaseA', 1.6], ['vaseB', 1.5], ['globe', 1.4], ['cabbage', 1.1], ['applebasket', 1.7], ['claypots', 1.8], ['helmet', 2.2], ['books', 2.4], ['flowers', 1.5], ['typewriter', 2], ['cake', 2.4], ['beanbox', 1.8], ['gnome', 1.7], ['bucket', 2.4], ['register', 1.8], ['wateringcan', 1.8], ['armchair', 1.4], ['stereo', 2.4], ['harp', 3], ['seedlings', 1.3], ['clock', 1.6]];
  const LV = 5.6, BAY = 6.4, RZ = -168, free = new Set<string>(), crossing: Path[] = [];
  for (const [r, bay, lv] of [[1, 1, 1], [2, 1, 1], [1, 2, 1], [2, 2, 1], [1, 3, 1], [2, 3, 1], [0, 2, 1], [3, 2, 1], [0, 4, 2], [1, 4, 2], [2, 4, 2], [3, 4, 2], [0, 0, 0], [3, 3, 0], [1, 0, 2], [2, 3, 2]]) free.add([r, bay, lv].join());
  [-18, -6, 6, 18].forEach((x, r) => {
    for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) b.box(v3(x + s * 1.5, ST.y0 + 11.3, RZ - i * BAY), v3(0.12, 11.3, 0.14), M.teal, { faces: 'xXzZ', dens: 1.2 });
    for (let l = 0; l <= 4; l++) { const y = ST.y0 + l * LV + (l ? 0 : 0.25); for (const s of [-1, 1]) b.box(v3(x + s * 1.5, y, RZ - 3 * BAY), v3(0.1, 0.16, 3 * BAY), M.hazard, { dens: 1.2 }); if (l) b.box(v3(x, y + 0.1, RZ - 3 * BAY), v3(1.45, 0.05, 3 * BAY), M.grate, { dens: 1.6 }); }
    for (let i = 0; i < 6; i++) for (let l = 0; l < 4; l++) {
      const y = ST.y0 + l * LV + (l ? 0.15 : 0), z = RZ - (i + 0.5) * BAY;
      if (free.has([r, i, l].join()) || rng.next() < 0.42) { if (!free.has([r, i, l].join())) for (const k of [-1.6, 0.2, 1.8]) if (rng.next() < 0.75) { const [m, q] = KEPT[rng.int(KEPT.length)]; props.push({ m, p: v3(x + rng.range(-0.3, 0.3), y + (l ? 0 : 0.02), z + k + rng.range(-0.3, 0.3)), yaw: rng.range(0, 6.3), s: q }); }
        if (rng.next() < 0.35 && !free.has([r, i, l].join())) lump(v3(x + rng.range(-0.5, 0.5), y, z + rng.range(-1.5, 1.5)), 0.9, 0.3); continue; }
      for (const k of [-1.5, 1.5]) if (rng.next() < 0.85) goods(v3(x, y, z + k), 1.25, 1.2, rng.int(4));
    }
    if (r > 0 && r < 3) for (let i = 1; i < 4; i++) { const f = r === 1 ? X : nX; b.sign(v3(x + f.x * 1.72, ST.y0 + LV + 0.02, RZ - (i + 0.5) * BAY), f, 5.4, 0.62, [SN.blankets, SN.soup, SN.medicine][i - 1], C.steel); }
  });
  for (const [x, i, big] of [[-22.6, 1, 0], [-13.4, 2, 1], [1.4, 1, 0], [13.2, 3, 1], [22.8, 2, 0], [-1.6, 3, 1], [-23, 4, 1], [12.8, 1, 0], [23, 4, 0]]) loose(x, -10.42, -164 - i * 11.5, !!big);
  // nav points through the empty shelves
  for (const [bay, lv, x0, x1] of [[2, 1, -24, 24], [4, 2, -24, 24]]) { const y = ST.y0 + lv * LV + 2.9, z = RZ - (bay + 0.5) * BAY; crossing.push(new Path([v3(x0, y, z), v3(0, y, z), v3(x1, y, z)], X, X, 2)); }
  for (const x of AISLES) for (const z of SEGS) b.lights.push({ kind: 'rect', c: v3(x, -10.6, z + 6), u: v3(1.6, 0, 0), v: v3(0, 0, 1.6), n: v3(0, -1, 0), col: [0.35, 1.3, 2.8] });
  for (const x of AISLES) SEGS.forEach((z, i) => { const id = `m${x}_${i}`; lamp(id, v3(x, -21.5, z), [0.85, 0.95, 1], 3, 12, { on: false }); things.push({ id: 't' + id, p: v3(x, -20.6, z), shape: { h: v3(3.1, 0.2, 0.4) }, solid: false, model: 'tubehung', tint: [0.85, 0.95, 1], glow: 0 }); });
  drift(v3(-29.95, -38, -161), nZ, X, 52, 3, 1.8); drift(v3(29.95, -38, -213), pZ, nX, 52, 3, 2); drift(v3(-29, -38, -213.95), X, pZ, 22, 3.4, 2); drift(v3(7, -38, -213.95), X, pZ, 22, 3.4, 1.8);
  pipe([v3(-29, -11.4, -161), v3(-29, -11.4, -213)], 0.35, C.copper); pipe([v3(28.6, -11.6, -161), v3(28.6, -11.6, -213)], 0.35, C.steel); icicles(-29.4, -28.6, -11.7, -213, -161, 30, 1.8); icicles(-28, 28, -10.4, -164.4, -163.6, 24, 1.6); icicles(-28, 28, -10.4, -198.9, -198.1, 24, 1.6);
  crate(-24, -36.9, -176, 0.4, 'ammo'); crate(24, -36.9, -190, 1, 'shield'); crate(12, -36.9, -208, 0.2, 'hound'); crate(-12, -36.9, -165, 0.8, 'ammo'); crate(-22, -36.9, -209, 0.6, 'energy');
  things.push({ id: 'slip', p: v3(-3.6, -30.6, RZ - 1.5 * BAY), q: Quat.look(nX), shape: { r: 0.6 }, solid: false, model: 'slip', glow: 0.6 }); lamp('slip', v3(-2, -29.4, RZ - 1.5 * BAY), [1, 0.85, 0.6], 1.2, 7);
  things.push({ id: 'grille', p: v3(29.6, -15, -204), q: Quat.look(X), shape: { h: v3(3.2, 3.2, 0.3) }, solid: true, model: 'grille', hp: 60 });
  const vent = new Path([v3(30, -15, -204), v3(37, -15.5, -206), v3(44, -18, -215), v3(43, -21, -228), v3(34, -23, -237), v3(20, -24, -241)], X, nX, 2);
  tunnel(b, vent, { ...ventHole, floor: C.steel, low: C.steel, side: M.dark, high: C.steel, ceil: C.steel, strip: { mat: M.red, every: 9, on: 1, phase: 3 }, rib: { mat: C.steel, every: 4, depth: 0.25, width: 0.3 } });

  /* ------------------------------------------------------------ bakery, the camp */
  b.zone = Z.camp; b.density = 4.4; zones[Z.camp] = { name: 'Bakery', probe: v3(6, -30, -236), exposure: 1, gain: 1.8, air: 'none', echo: 'room', mood: 'none', dust: 0.012 };
  tunnel(b, new Path([v3(0, -30, ST.z0), v3(0, -30, -221)], nZ, nZ, 1.8), { ...campHole, floor: M.concrete, low: C.brick, side: C.brick, high: C.brick, ceil: C.brick });
  const F = v3(0, 0, -241), FR = 20, fs = 2 * FR * Math.tan(Math.PI / 12), fc = FR / Math.cos(Math.PI / 12);
  for (let k = 0; k < 12; k++) {
    const { d, u } = side(k, 12), P = ({ 0: { v: 8, ...campHole }, 3: { v: 14, ...ventHole }, 6: { v: 8, ...campHole } } as Record<number, Hole & { v: number }>)[k];
    b.wall(add(F, scale(d, FR)).addS(u, -fs / 2).addS(Y, -38), u, Y, fs, 20.6, P ? { u: fs / 2, ...P } : null, { mat: C.brick });
    const a = ((k + 0.5) / 12) * TAU, cd = v3(Math.sin(a), 0, Math.cos(a)); b.push(add(F, scale(cd, fc - 0.4)), Quat.look(cd)); b.box(v3(0, -28, 0), v3(0.6, 10, 0.7), M.plaster, { faces: 'xXZ' }); b.pop();
    // rib of the dome
    for (let i = 0; i < 4; i++) { const p = (t: number) => around(F, a, fc * Math.cos(t * 0.38) - 0.2, -18 + Math.sin(t * 0.38) * 9.2); b.cyl(p(i), p(i + 1), 0.3, 6, M.plaster, { dens: 1.2 }); }
    if (P || k === 4 || k === 8 || k === 9) continue;
    // an oven: brick front, iron door frame, embers inside
    b.push(add(F, scale(d, FR)).addS(Y, -38), Quat.look(d)); b.box(v3(-3.2, 3, 0.9), v3(1.2, 3, 0.9), C.brick, { faces: 'xXZY' }); b.box(v3(3.2, 3, 0.9), v3(1.2, 3, 0.9), C.brick, { faces: 'xXZY' }); b.box(v3(0, 1, 0.9), v3(2, 1, 0.9), C.brick, { faces: 'ZY' }); b.box(v3(0, 5.2, 0.9), v3(2, 0.8, 0.9), C.brick, { faces: 'yZY' }); b.box(v3(0, 6.15, 1), v3(4.7, 0.16, 1.1), M.plaster); b.quad(v3(-2, 2.02, 0.05), v3(2, 2.02, 0.05), v3(2, 4.4, 0.05), v3(-2, 4.4, 0.05), { mat: M.rubber });
    if (k % 2) lit(v3(-1.8, 2.05, 1.5), v3(3.6, 0, 0), v3(0, 0, -1.3), C.ember); for (let i = 0; i < 7; i++) b.lathe(v3(-1.5 + i * 0.5, 2.05, 0.6 + (i % 3) * 0.3), [[0.24, 0], [0.18, 0.16], [0.02, 0.22]], 6, M.rubber, { collide: false, dens: 1 }); for (const s of [-1, 1]) b.box(v3(s * 2.05, 3.2, 1.85), v3(0.1, 1.25, 0.08), M.dark); b.box(v3(0, 4.45, 1.85), v3(2.15, 0.1, 0.08), M.dark); b.box(v3(0, 1.98, 1.95), v3(2.3, 0.08, 0.2), M.dark); b.pop();
    if (k % 2) lamp('oven' + k, add(F, scale(d, FR - 3)).addS(Y, -34.6), [1, 0.42, 0.12], 1.8, 9, { flicker: 0.25 });
  }
  b.wall(v3(-21, -38, -220), X, nZ, 42, 42, null, { mat: M.concrete });
  b.lathe(add(F, v3()), Array.from({ length: 9 }, (_, i) => { const t = ((8 - i) / 8) * 1.52; return [Math.max(0.02, (fc + 0.1) * Math.cos(t)), -18 + Math.sin(t) * 9.4] as [number, number]; }), 36, C.brick, {});
  // the stove in the middle, still warm, under a copper hood
  b.lathe(add(F, v3(0, -38, 0)), [[3.4, 0], [3.4, 0.4], [3.1, 0.5], [3.1, 1.9], [3.4, 2], [3.4, 2.15], [0.02, 2.16]], 28, [M.plaster, M.plaster, C.brick, M.dark, M.dark, M.dark], { dens: 3 }); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3; b.push(around(F, a, 3.12, -36.9), Quat.look(v3(-Math.sin(a), 0, -Math.cos(a)))); lit(v3(-0.6, -0.3, 0), v3(1.2, 0, 0), v3(0, 0.6, 0), C.ember); b.pop(); }
  b.lathe(v3(F.x, 0, F.z), [[4.2, -29.5], [4.3, -29.1], [1.6, -25], [1.2, -24.4], [1.2, -9]], 28, [C.copper, C.copper, C.copper, C.copper], { dens: 3 }); b.lathe(v3(F.x, 0, F.z), [[4.15, -29.5], [1.5, -25.2], [0.02, -25]].reverse() as [number, number][], 28, M.dark, { dens: 1.5 });
  for (const [x, z, r, h] of [[-1.3, 0.6, 1, 1.5], [1.2, 0.9, 0.85, 1.3], [0.2, -1.4, 1.1, 1.7]]) { b.lathe(v3(F.x + x, -35.84, F.z + z), [[r, 0], [r, h], [r + 0.08, h + 0.03], [r - 0.06, h + 0.03], [r - 0.08, h - 0.2], [0.02, h - 0.2]], 20, [C.steel, C.steel, C.steel, C.steel, M.case], { dens: 3 }); for (const s of [-1, 1]) b.box(v3(F.x + x + s * (r + 0.12), -35.84 + h * 0.75, F.z + z), v3(0.14, 0.06, 0.25), C.steel, { collide: false }); emitters.push({ kind: 'steam', p: v3(F.x + x, -34, F.z + z), rate: 1.5, size: 0.7 }); }
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; b.lights.push({ kind: 'rect', c: around(F, a, 9, -20.5), u: v3(0.6, 0, 0), v: v3(0, 0, 0.6), n: v3(0, 1, 0), col: [60, 31, 11] }); b.lights.push({ kind: 'rect', c: around(F, a + 0.5, 11, -25), u: v3(0.8, 0, 0), v: v3(0, 0, 0.8), n: v3(0, -1, 0), col: [15, 8, 2.8] }); }
  lamp('stove', v3(F.x, -31.6, F.z), [1, 0.5, 0.18], 2.6, 12, { flicker: 0.2, cast: true });
  // 63 places to sleep, in rings around the stove. Ways to the doors stay free
  let beds = 0; for (const [r, n] of [[9, 24], [12.4, 33], [15.4, 42]]) for (let i = 0; i < n && beds < 63; i++) { const a = (i / n) * TAU + r, s = Math.abs(Math.sin(a)); if (s < 0.36 || beds >= 63) continue; const p = around(F, a, r, -38); b.push(p, Quat.look(v3(Math.sin(a), 0, Math.cos(a))).mul(Quat.axis(0, 1, 0, rng.range(-0.12, 0.12)))); b.box(v3(0, 0.12, 0), v3(0.5, 0.12, 1.1), M.wood, { faces: 'xXzZY', collide: false, dens: 2 }); const m = [C.blanketA, C.blanketB, C.blanketC, M.cloth][rng.int(4)]; b.box(v3(0, 0.29, 0.25), v3(0.53, 0.07, 0.85), m, { faces: 'xXzZY', collide: false, dens: 2 }); if (rng.next() < 0.4) b.box(v3(0.05, 0.42, 0.6), v3(0.42, 0.07, 0.3), m, { faces: 'xXzZY', collide: false, dens: 2 }); b.lathe(v3(0, 0.24, -0.8), [[0.34, 0], [0.4, 0.09], [0.3, 0.2], [0.02, 0.23]], 9, C.blanketB, { collide: false, dens: 1.5 }); b.pop(); beds++; if (rng.next() < 0.62) { const [m, q] = ([['slippers', 1.2], ['slippers', 1.2], ['books', 1], ['cup', 1.3], ['hat1', 1.1], ['hat2', 1.1], ['hat4', 1.1], ['case1', 0.8], ['banker', 1], ['sax', 1]] as [string, number][])[rng.int(10)]; props.push({ m, p: add(p, scale(v3(Math.cos(a), 0, -Math.sin(a)), (rng.next() < 0.5 ? -1 : 1) * 0.86)).addS(v3(Math.sin(a), 0, Math.cos(a)), rng.range(-0.8, 0.8)), yaw: a + rng.range(-0.6, 0.6), s: q }); } }
  // the long table with 63 bowls, washed and stacked in nines
  { const { d } = side(8, 12), p = add(F, scale(d, FR - 2.4)).addS(Y, -38); b.push(p, Quat.look(d)); b.box(v3(0, 1.5, 0), v3(4.43, 0.11, 1.03), M.wood, { dens: 3 }); for (const s of [-1, 1]) b.box(v3(s * 3.9, 0.7, 0), v3(0.12, 0.7, 0.8), M.wood); for (let s = 0; s < 7; s++) for (let i = 0; i < 9; i++) b.lathe(v3(-3.3 + s * 1.1, 1.6 + i * 0.13, rng.range(-0.03, 0.03)), [[0.18, 0], [0.4, 0.2], [0.42, 0.26], [0.36, 0.24], [0.14, 0.06]], 12, s % 3 === 1 ? C.mint : C.vanil, { collide: false, dens: 1.2 }); b.pop(); lamp('bowls', add(p, v3(1.5, 4.6, 0)), [1, 0.72, 0.4], 2, 9); }
  // the board with the list, and next to it the drawing
  { const { d } = side(9, 12), p = add(F, scale(d, FR - 0.35)); b.push(p, Quat.look(d)); b.box(v3(0, -31.4, 0), v3(4.3, 3.2, 0.12), M.wood, { faces: 'xXyYZ', dens: 3 }); b.box(v3(0, -31.4, 0.1), v3(4.1, 3, 0.08), M.rubber, { faces: 'xXyYZ' }); for (let i = 0; i < 8; i++) b.sign(v3(0, -29 - i * 0.68, 0.2), pZ, 7.4, 0.56, SIGNS.length + 11 + i, M.rubber); b.pop(); lamp('list', add(p, scale(d, -4)).addS(Y, -28.4), [1, 0.8, 0.5], 2, 9);
    const { d: e } = side(4, 12), q = add(F, scale(e, FR - 0.3)); things.push({ id: 'drawing', p: add(q, v3(0, -31.6, 0)), q: Quat.look(e), shape: { h: v3(2.6, 1.8, 0.1) }, solid: false, model: 'drawing' }); lamp('drawing', add(q, scale(e, -4)).addS(Y, -29.4), [1, 0.8, 0.5], 1.8, 8); }
  // strings of small lamps from the hood to the walls
  for (let k = 0; k < 12; k++) { const a = ((k + 0.5) / 12) * TAU, p0 = around(F, a, 1.4, -23), p1 = around(F, a, fc - 1, -22), mid = p0.clone().lerp(p1, 0.5).addS(Y, -2.6), at = (t: number) => p0.clone().lerp(mid, t).lerp(mid.clone().lerp(p1, t), t); for (let i = 0; i < 8; i++) { b.cyl(at(i / 8), at((i + 1) / 8), 0.025, 3, M.rubber, { collide: false, occlude: false, dens: 0.3 }); if (i) b.lathe(add(at(i / 8), v3(0, -0.26, 0)), [[0.03, 0], [0.12, 0.08], [0.1, 0.2], [0.03, 0.26]], 6, C.candle, { collide: false, occlude: false, dens: 0.5, light: i % 2 === 0 }); } }
  // blankets over clothes rails make small tents, and what 63 people leave behind when they go on
  for (const [a, r] of [[1.0, 15.6], [5.25, 15.4], [2.1, 15.8]]) { const p = around(F, a, r, -38); b.push(p, Quat.axis(0, 1, 0, a)); const m = a < 2 ? C.blanketA : a < 4 ? C.blanketC : C.blanketB; b.cyl(v3(-2.2, 2.6, 0), v3(2.2, 2.6, 0), 0.06, 6, C.steel, { collide: false }); for (const s of [-1, 1]) { b.quad(v3(-2, 0.05, s * 1.9), v3(2, 0.05, s * 1.9), v3(2, 2.66, 0), v3(-2, 2.66, 0), { mat: m, dens: 3 }); b.quad(v3(2, 0.03, s * 1.86), v3(-2, 0.03, s * 1.86), v3(-2, 2.62, 0), v3(2, 2.62, 0), { mat: m, dens: 3 }); b.cyl(v3(s * 2.2, 0, 0), v3(s * 2.2, 2.7, 0), 0.06, 6, C.steel, { collide: false }); } b.pop(); }
  props.push({ m: 'rug', p: around(F, 4.7, 6.2, -37.99), yaw: 1.5, s: 1.7 }, { m: 'rug', p: around(F, 1.4, 6.6, -37.99), yaw: 0.2, s: 1.5 }, { m: 'hatstand', p: around(F, 3.9, 18.2, -38), s: 1.4 }, { m: 'poster1', p: add(F, scale(side(10, 12).d, FR - 0.08)).addS(Y, -30.4), yaw: Math.PI + (10 / 12) * TAU, s: 1.6 }, { m: 'flowers', p: around(F, 4.75, 5.5, -37.45), s: 0.9 }, { m: 'bed', p: around(F, 1.02, 16.8, -38), yaw: 1.02 + Math.PI, s: 1 });
  props.push({ m: 'gramophone', p: around(F, 1.35, 6.4, -38), yaw: 2, s: 1.6, id: 'gramophone' }, { m: 'duck', p: around(F, 1.0, 13, -37.7), yaw: 1, s: 2.4 }, { m: 'submarine', p: around(F, 1.12, 13.3, -37.8), yaw: 2.2, s: 2 }, { m: 'books', p: around(F, 5.1, 13, -38), yaw: 1, s: 1.6 }, { m: 'books', p: around(F, 2.3, 9.8, -37.6), yaw: 0.4, s: 1.4 }, { m: 'globe', p: around(F, 0.82, 17, -38), yaw: 0.4 }, { m: 'case1', p: around(F, 4.1, 17.4, -38), yaw: 0.5, s: 1.4 }, { m: 'case3', p: around(F, 4.02, 16.8, -38), yaw: 1.2, s: 1.4 }, { m: 'trunk', p: around(F, 5.5, 17.6, -38), yaw: 1.8, s: 1.5 }, { m: 'umbrellas', p: around(F, 0.42, 18.4, -38), s: 1.4 }, { m: 'club', p: around(F, 5.0, 6.8, -38), yaw: 2, s: 1.4 }, { m: 'club', p: around(F, 4.4, 6.9, -38), yaw: 1.4, s: 1.4 }, { m: 'coffee', p: around(F, 4.7, 5.6, -38), yaw: 1.5, s: 1.3 }, { m: 'cup', p: around(F, 4.7, 5.6, -37.42), s: 1 }, { m: 'cushion', p: around(F, 1.6, 7, -38), s: 1.8 }, { m: 'cushion', p: around(F, 1.75, 7.6, -38), s: 1.8, yaw: 1 }, { m: 'clock', p: add(add(F, scale(side(6, 12).d, FR - 0.3)), v3(0, -23.6, 0)), yaw: 0, fixed: true, s: 2.4 });
  things.push({ id: 'teddy', p: around(F, 1.06, 12.2, -37.35), q: Quat.look(v3(1, 0, 0.3).norm()), shape: { r: 0.4 }, solid: false, model: 'teddy' });
  goods(around(F, 2.75, 17.2, -38), 1.2, 1, 2); goods(around(F, 3.55, 17.4, -38), 1.2, 1, 2); crate(-7.8, -36.9, -224.6, 0.5, 'shield'); crate(8, -36.9, -224.8, 0.3, 'ammo');
  b.sign(v3(0, -25.1, F.z - FR + 0.4), pZ, 8, 0.8, SN.slide);
  b.frame(v3(0, -30, F.z + FR), nZ, 4.5, 4.5, 1.5, 0.6, 0.5, M.plaster); b.frame(v3(0, -30, F.z - FR), pZ, 4.5, 4.5, 1.5, 0.6, 0.5, C.steel); b.frame(v3(FR, -24, F.z), nX, 3, 3, 0.8, 0.4, 0.4, C.steel);

  /* ------------------------------------------------------------ goods slide */
  b.zone = Z.slide; b.density = 3.4; zones[Z.slide] = { name: 'Goods slide', probe: v3(0, -50, -280), exposure: 1.15, gain: 1.15, air: 'wind', echo: 'tube', dust: 0.02 };
  const slide = new Path([v3(0, -30, F.z - FR), v3(0, -31, -271), v3(9, -35, -286), v3(26, -41, -291), v3(39, -47, -280), v3(38, -53, -262), v3(24, -59, -252), v3(8, -65, -258), v3(0, -71, -274), v3(0, -74, -292), v3(0, -74, -312)], nZ, nZ, 2.3);
  zones[Z.slide].probe = slide.at(slide.len * 0.4).p;
  tunnel(b, slide, { ...campHole, floor: C.ice, low: C.ice, side: C.ice, high: C.steel, ceil: M.dark, strip: { mat: C.faint, every: 9, on: 1, phase: 4 }, rib: { mat: C.steel, every: 5, depth: 0.3, width: 0.4 }, pipes: [{ a: -3.4, b: 3.1, r: 0.2, mat: C.copper }] });
  // ice has grown in the chute: crystals with light in them, left and right by turns, so that light and dark rush past. The first are still warm from the bakery
  for (let q = 9, k = 0; q < slide.len - 34; q += 9.5, k++) {
    const g = slide.at(q), l = cross(g.t, Y).norm(), sd = k % 2 ? 1 : -1, up = cross(l, g.t).norm(), foot = add(g.p, scale(l, sd * 4.55)).addS(up, -2.4), inn = scale(l, -sd), warm = k === 0;
    for (let i = 0; i < 7; i++) { const a = i * 0.9 - 2.7, d = scale(up, 0.75 + 0.3 * Math.cos(a * 1.3)).addS(g.t, Math.sin(a) * 0.75).addS(inn, 0.32 + 0.12 * (i % 3)); crystal(add(foot, scale(g.t, a * 0.55)).addS(up, -0.6 + 0.3 * (i % 2)), d, rng.range(0.32, 0.6), rng.range(1.8, 3.9), INNER[[3, 2, 1][i % 3]], false); }
    soft(add(foot, scale(inn, 1.6)).addS(up, 0.8), scale(g.t, 1.2), scale(up, 1), scale(l, sd), warm ? [16, 7, 2] : [2, 11, 20], 2); soft(add(foot, scale(inn, 0.8)).addS(up, 1.2), scale(g.t, 1.2), scale(up, 1), inn, warm ? [14, 6, 1.6] : [1.6, 9, 17], 2);
  }
  b.poly(v3(0, -74, -312), X, Y, oct(4.5, 4.5, 1.5), { mat: M.teal }); for (const s of [-1, 1]) b.box(v3(s * 2, -74.2, -311.7), v3(1.85, 3.9, 0.25), M.marbleT, { faces: 'xXyYZ' }); b.box(v3(0, -74.2, -311.3), v3(0.1, 1.4, 0.15), M.brass);
  for (let k = 0; k < 7; k++) emitters.push({ kind: 'drip', p: v3(rng.range(-3, 3), -70, -286 - k * 3.4), rate: 2 });
  lamp('end1', v3(0, -70.6, -300), [0.3, 1, 0.9], 2, 12); lamp('end2', v3(0, -70.6, -288), [0.3, 0.7, 1], 1.4, 10);
  for (const [k, a] of [[6, 0], [7, 0]]) { b.lathe(v3(k === 6 ? -2 : 1.5, -78.44, -296 - k * 1.2), [[2.2, 0], [0.02, 0.01]], 14, C.clear, { collide: false, flat: true }); void a; }

  const frozen = frozenDefs(), cream = creamDefs(), stock = coldStock(); things.push(...frozen.things, ...cream.things, ...stock.things, ...waveDefs()); props.push(...frozen.props, ...stock.props); lamps.push(...cream.lamps, ...stock.lamps);

  b.pack();
  const door = (id: string, name: string, c: V3, axis: V3, h: Hole, mode: 'staff' | 'locked' | 'auto') => ({ id, name, c, q: Quat.look(axis), hw: h.hw, hh: h.hh, mode });
  return {
    name: 'Cold Stores', b, zones, sun: v3(0, -1, 0), sky: [0, 0, 0], paths: { lock: lockPath, crack, vent, slide },
    start: { p: v3(0, 0, 55), q: new Quat() }, exit: { c: v3(0, -74, -304), r: 6 },
    navSeeds: [v3(0, 0, 44), v3(0, 0, 8), v3(-36, 0, -12), v3(12, -12, -80), v3(0, -28, -128), v3(0, -28, -164), v3(-24, -28, -180), v3(8, -28, -236)],
    navPaths: [lockPath, cp, new Path([v3(0, 0, -44), v3(0, 0, -64)], nZ, nZ, 2), new Path([v3(0, -28, -104), v3(0, -28, -124)], nZ, nZ, 2), crack, new Path([v3(0, -27, -146), v3(0, -27, -166)], nZ, nZ, 2), new Path([v3(0, -30, -209), v3(0, -30, -226)], nZ, nZ, 2), vent, slide, ...crossing],
    doors: [
      door('cold', 'Freezer door', v3(0, 0, 28.2), nZ, lockHole, 'auto'), door('cream', 'Ice cream', v3(-23.2, -2, -12), nX, creamHole, 'auto'), door('works', 'Ice works', v3(0, 0, -51.2), nZ, worksHole, 'auto'), door('lock', 'Bell room', v3(0, -28, -110.2), nZ, bellHole, 'auto'),
      door('hatch', 'Frozen hatch', v3(26.2, -10, -84), X, crackHole, 'locked'), door('tones', 'Tone lock', v3(0, -27, -153.4), nZ, vaultHole, 'locked'), door('camp', 'Bakery', v3(0, -30, -215.2), nZ, campHole, 'auto'), door('vent', 'Air duct, store room', v3(31.2, -15, -204.2), vent.at(1.2).t, ventHole, 'locked'), door('slide', 'Goods slide', v3(0, -30, -262.2), nZ, campHole, 'locked'),
    ],
    things, props, lamps, emitters, crates, signs: S, currents: [{ path: 'slide', r: 6.4, speed: 11, zone: Z.slide }],
    pickups: [
      { kind: 'ammo', p: v3(3, -3, 38) }, { kind: 'shield', p: v3(-10, -6, -20) }, { kind: 'hound', p: v3(10, 2, -26) }, { kind: 'ammo', p: v3(0, -6, -38) }, { kind: 'energy', p: v3(-36, -4, -15) }, { kind: 'hound', p: v3(-38, -4, -7) }, { kind: 'shield', p: v3(-31, -4, -8) },
      { kind: 'ammo', p: v3(14, -20, -76) }, { kind: 'shield', p: v3(-12, -26, -78) }, { kind: 'hound', p: v3(0, -34, -98) }, { kind: 'ammo', p: v3(42, -14, -95) }, { kind: 'hound', p: v3(40, -23, -118) }, { kind: 'shield', p: v3(-9, -34, -140) }, { kind: 'ammo', p: v3(9, -34, -140) },
      { kind: 'ammo', p: v3(-24, -30, -196) }, { kind: 'shield', p: v3(24, -24, -172) }, { kind: 'hound', p: v3(12, -34, -184) }, { kind: 'ammo', p: v3(0, -14, -190) }, { kind: 'shield', p: v3(44, -18, -214) }, { kind: 'energy', p: v3(-12, -20, -206) }, { kind: 'ammo', p: v3(26, -41, -291) }, { kind: 'shield', p: v3(38, -53, -262) },
    ],
    groups: {
      rails: [{ kind: 'porter', p: v3(-10, -3, -36), patrol: [v3(-10, -3, -36), v3(-10, 1, -8), v3(0, 0, -20), v3(0, -3, -40)] }, { kind: 'gardener', p: v3(10, 4, -30), patrol: [v3(10, 4, -30), v3(10, 0, -4), v3(18, -2, -24)] }, { kind: 'porter', p: v3(8, -3, -43), guard: 'works' }],
      rails2: [{ kind: 'bellhop', p: v3(-6, -2, -68) }, { kind: 'bellhop', p: v3(6, -2, -68) }, { kind: 'bellhop', p: v3(-3, 3, -70) }, { kind: 'bellhop', p: v3(3, 3, -70) }],
      works: [{ kind: 'porter', p: v3(-8, -28, -101), guard: 'lock' }, { kind: 'porter', p: v3(8, -28, -101), guard: 'lock' }, { kind: 'gardener', p: v3(0, -20, -101), guard: 'lock' }, { kind: 'gardener', p: v3(14, -26, -92), guard: 'lock' }, { kind: 'gardener', p: v3(-14, -20, -76), patrol: [v3(-14, -20, -76), v3(-14, -24, -92), v3(14, -22, -92), v3(14, -18, -74)] }],
      bells: [{ kind: 'bellhop', p: v3(-3, -28, -112) }, { kind: 'bellhop', p: v3(3, -28, -112) }, { kind: 'bellhop', p: v3(-2, -26, -106) }, { kind: 'bellhop', p: v3(2, -26, -106) }],
      store: [{ kind: 'gardener', p: v3(-12, -28, -196), patrol: [v3(-12, -28, -204), v3(-12, -28, -166), v3(-24, -24, -166), v3(-24, -24, -206)] }, { kind: 'porter', p: v3(12, -30, -200), patrol: [v3(12, -30, -204), v3(12, -30, -166), v3(24, -28, -166), v3(24, -28, -206)] }, { kind: 'porter', p: v3(-5, -31, -209), guard: 'camp' }, { kind: 'porter', p: v3(5, -31, -209), guard: 'camp' }, { kind: 'gardener', p: v3(0, -24, -210), guard: 'camp' }, { kind: 'gardener', p: v3(12, -24, -210), guard: 'camp' }],
    },
    rooms: { rails: { c: v3(0, 0, -20), r: 30 }, works: { c: v3(0, -18, -96), r: 26 }, bells: { c: v3(0, -28, -133), r: 15 }, store: { c: v3(0, -28, -176), r: 12 }, camp: { c: v3(0, -31, -231), r: 12 }, list: { c: v3(-13, -31, -241), r: 9 }, shark: { c: v3(-14, -15, -84), r: 14 }, cream: { c: v3(-36, -1, -12), r: 9 } },
    hums: [{ what: 'fan', p: v3(-18, 8, 4) }, { what: 'fan', p: v3(18, 8, -36) }, { what: 'compressor', p: v3(0, -20, -84) }, { what: 'tubes', p: v3(-36, 3, -12) }, { what: 'oven', p: v3(0, -36, -241) }, { what: 'gramophone', p: around(F, 1.35, 6.4, -36.5) }, { what: 'fan', p: v3(28, -15, -204) }],
    tags: [v3(4.4, -3.2, 46.9), v3(-19.8, 11.6, -20.5), v3(16.2, -6, -20.6), v3(-45.4, 1, -21.4), v3(-15.5, -3, -68.2), v3(0.1, -36.3, -73.1), v3(43.6, -19, -106), v3(8, -36.4, -123.9), v3(-18, -14, -204), v3(18, -36.5, -190), v3(12, -35.9, -247.7)],
    workshop: { p: v3(-17.9, -0.7, -62.9), q: Quat.axis(0, 1, 0, 0.72) },
  };
}
export const chapter: Chapter = { id: 'cold', no: 4, title: 'Cold Stores', place: 'Kitchens and freezers', build, script: (w) => new ColdScript(w) };
