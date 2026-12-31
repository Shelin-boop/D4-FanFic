// The last flight, from the bathrobe room through the running machinery. Numbers only, shared by rooms, script and tests.
import { V3, add, cross, scale, v3 } from '../core/math';
import { Path } from './builder';
import { TAU, X, nX, nZ, pZ } from './laundry-build';

export const ROBES = v3(0, -6, -286), ROBE_R = 17;
export const HELIX = { c: v3(-520, -58, -590), r: 66 };

const ctrl: V3[] = [v3(0, -6, -303), v3(0, -6, -365), v3(5, -10, -440), v3(-18, -20, -512), v3(-78, -30, -560), v3(-150, -36, -545), v3(-205, -38, -492), v3(-236, -38, -424)];
ctrl.push(v3(-290, -42, -362), v3(-368, -46, -350), v3(-430, -50, -394), v3(-456, -54, -466), v3(-454, -57, -540)); // spinning drums: an S bend
for (let i = 0; i <= 10; i++) { const a = (i / 8) * TAU; ctrl.push(v3(HELIX.c.x + Math.cos(a) * HELIX.r, HELIX.c.y + i * 5.6, HELIX.c.z - Math.sin(a) * HELIX.r)); } // dryer: a climbing spiral
ctrl.push(v3(-585, -2, -658), v3(-655, -14, -642), v3(-725, 2, -628), v3(-795, -12, -644), v3(-865, 4, -672), v3(-935, -12, -682), v3(-1005, 2, -664), v3(-1070, -8, -636)); // rollers: up and down
ctrl.push(v3(-1140, -16, -628), v3(-1215, -8, -650), v3(-1290, 2, -664), v3(-1370, 6, -664), v3(-1460, 6, -664)); // drying lines
export const RUN = new Path(ctrl, nZ, nX, 3.4);
export const END = ctrl[ctrl.length - 1];

/** Where each machine begins, as an index into RUN.pts. */
const near = (x: number, y: number, z: number) => RUN.closest(v3(x, y, z)).i;
export const CUT = { a: 0, b: near(-236, -38, -424), c: near(-454, -57, -545), d: near(-520, -2, -656), e: near(-1070, -8, -636), end: RUN.pts.length - 1 };

/** Point on the way after s meters: middle, direction, right and up. */
export function wayAt(s: number) {
  const n = RUN.pts.length; let a = 0, b = n - 1; s = Math.max(0, Math.min(RUN.len, s));
  while (b - a > 1) { const m = (a + b) >> 1; if (RUN.s[m] <= s) a = m; else b = m; }
  const f = (s - RUN.s[a]) / (RUN.s[b] - RUN.s[a] || 1), p = RUN.pts[a].clone().lerp(RUN.pts[b], f), t = RUN.tan[a].clone().lerp(RUN.tan[b], f).norm(), r = cross(t, v3(0, 1, 0)).norm();
  return { p, t, r, u: cross(r, t) };
}
/** Where on the way is p? Looks around the last known place first. */
export function onWay(p: V3, last: number) {
  const n = RUN.pts.length; let bi = -1, bd = 1e9;
  const look = (i0: number, i1: number) => { for (let i = Math.max(0, i0); i < Math.min(n, i1); i++) { const q = RUN.pts[i], d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; bi = i; } } };
  look(last - 4, last + 10); if (bd > 400) look(0, n);
  const d = p.clone().sub(RUN.pts[bi]).dot(RUN.tan[bi]); return { i: bi, s: RUN.s[bi] + d, off: Math.sqrt(bd) };
}

/** One piece of machinery in the way. lane: where a ship gets through, in meters right and up from the middle. */
export interface Haz { kind: 'brush' | 'paddle' | 'roller' | 'iron' | 'sheet'; s: number; /** side or height */ k: number; ph: number; lane: [number, number] }
export const HAZ: Haz[] = (() => {
  const l: Haz[] = [], S = (i: number) => RUN.s[i];
  for (let s = S(CUT.a) + 78, i = 0; s < S(CUT.b) - 36; s += 44, i++) { const k = 1.7 * Math.sin(i * 1.9); l.push({ kind: 'brush', s, k, ph: i * 0.8, lane: [k, 0] }); }
  for (let s = S(CUT.b) + 44, i = 0; s < S(CUT.c) - 30; s += 36, i++) l.push({ kind: 'paddle', s, k: i % 2 ? 1 : -1, ph: i * 0.7, lane: [0, 0] });
  for (let s = S(CUT.c) + 50, i = 0; s < S(CUT.d) - 34; s += 43, i++) { const k = i % 4 === 0 || i % 4 === 3 ? -1 : 1; l.push({ kind: 'roller', s, k, ph: i * 1.1, lane: [0, k * -3.2] }); }
  for (let s = S(CUT.d) + 56, i = 0; s < S(CUT.e) - 34; s += 52, i++) { const k = i % 5 === 2 || i % 2 ? 1 : -1; l.push({ kind: 'iron', s, k, ph: i, lane: [k * -4.8, 0] }); }
  for (let s = S(CUT.e) + 26, i = 0; s < S(CUT.end) - 14; s += 19, i++) l.push({ kind: 'sheet', s, k: (i % 3) - 1, ph: i * 1.3, lane: [0, 0] });
  return l;
})();

/** Rooms, in the order of the flight. */
export const Z = { lift: 0, sorting: 1, gate: 2, belt: 3, wash: 4, workshop: 5, gallery: 6, boiler: 7, pipes: 8, press: 9, robes: 10, socks: 11, rinse: 12, spin: 13, dryer: 14, mangle: 15, lines: 16, out: 17 } as const;

/* ------------------------------------------------------------ places the script needs too */
export const SORT = { x0: -32, x1: 32, y0: -16, y1: 16, z0: -34, z1: 34 };
export const WASH = { x0: -33, x1: 33, y0: -22, y1: 22, z0: -184, z1: -76, front: 15, top: 6, bay: 27 };
export const HALL = { x0: -20, x1: 20, y0: -20, y1: 14, z0: -258, z1: -194 };
export const BOIL = v3(84, -4, -143.5), BOIL_R = 24;
/** The eight washing machines. side -1 is west. open: the round door stands open. back: the drum has no back wall. */
export const WASHERS = [0, 1, 2, 3].flatMap((k) => [-1, 1].map((side) => ({ id: (side < 0 ? 'L' : 'R') + (k + 1), side, c: v3(side * 23, -8, WASH.z1 - 13.5 - 27 * k), open: !((side < 0 && k === 1) || (side > 0 && (k === 0 || k === 3))), back: (side < 0 && k === 2) || (side > 0 && k === 2) })));
export const DRUM = { r: 9.6, len: 16, hole: 8.6 };
/** Presses: which side the table reaches from, and where. */
export const PRESSES = [{ x: -7, z: -209 }, { x: 7, z: -226 }, { x: -7, z: -243 }].map((p) => ({ ...p, hx: 11, hz: 5.2, table: -11 }));
/** Pipe puzzle: rooms where the pipes meet, the lit way through them and the dead ends. */
export const PIPE_R = 1.3;
/** half size of the rooms where pipes meet */ export const NODE_H = 3;
export const NODES = { in: v3(84, -2, -167.5), a: v3(84, -2, -182), b: v3(98, -2, -182), c: v3(98, 6, -206), d: v3(76, 6, -206), end: v3(50, -2, -240) };
export const PIPES: { from: V3; to: V3; via: V3[]; d0: V3; d1: V3; lit: boolean }[] = (() => {
  const n = NODES, h = NODE_H, off = (p: V3, d: V3, k = h) => add(p, scale(d, k));
  return [
    { from: n.in, to: off(n.a, pZ), via: [], d0: nZ, d1: nZ, lit: true },
    { from: off(n.a, X), to: off(n.b, nX), via: [], d0: X, d1: X, lit: true },
    { from: off(n.b, nZ), to: off(n.c, pZ), via: [v3(98, 2, -194)], d0: nZ, d1: nZ, lit: true },
    { from: off(n.c, nX), to: off(n.d, X), via: [], d0: nX, d1: nX, lit: true },
    { from: off(n.d, nZ), to: off(n.end, X, 5), via: [v3(78, 6, -216), v3(86, 3, -228), v3(78, -1, -240), v3(66, -2, -241)], d0: nZ, d1: nX, lit: true },
    { from: off(n.a, nX), to: v3(70, -2, -182), via: [], d0: nX, d1: nX, lit: false },
    { from: off(n.a, nZ), to: v3(84, -4, -194), via: [], d0: nZ, d1: nZ, lit: false },
    { from: off(n.b, X), to: v3(109, -2, -182), via: [], d0: X, d1: X, lit: false },
    { from: off(n.c, nZ), to: v3(98, 6, -218), via: [], d0: nZ, d1: nZ, lit: false },
    { from: off(n.c, X), to: v3(108, 6, -206), via: [], d0: X, d1: X, lit: false },
    { from: off(n.d, nX), to: v3(64, 6, -206), via: [], d0: nX, d1: nX, lit: false },
  ];
})();
/** The wheel that lets the steam into the house. */
export const VALVE = v3(NODES.end.x - 1.8, NODES.end.y, NODES.end.z);
/** Where the ship waits in front of the hatch, and the way of the Kite: points in sight of each other. */
export const STATION = v3(NODES.in.x, NODES.in.y, NODES.in.z + 6);
export const KWAY: V3[] = (() => {
  const n = NODES, mid = [n.a, n.b, n.c, n.d], o: V3[] = [];
  PIPES.filter((q) => q.lit).forEach((q, i) => { const p = new Path([q.from, ...q.via, q.to], q.d0, q.d1, 3); o.push(...p.pts); if (mid[i]) o.push(mid[i].clone()); }); o.push(n.end.clone(), VALVE.clone()); return o;
})();
/** Point on the axis of a washing machine, d meters behind its door. */
export const atDrum = (m: { side: number; c: V3 }, d: number) => v3(m.side * (WASH.front + d), m.c.y, m.c.z);
/** Basket with the bathrobes. */
export const BASKET = v3(ROBES.x, -18, ROBES.z);
/** Way of the hanging sacks around the sorting hall. */
export const railAt = (a: number) => v3(Math.sin(a) * 23 + Math.sin(a * 2) * 2, 10.6 + Math.sin(a * 3) * 0.7, 4 + Math.cos(a) * 21);
