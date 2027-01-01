import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { LevelBuilder, Opt, Path, TunnelStyle, oct, tunnel } from './builder';
import type { Chapter } from './chapter';
import { M, MATS, SIGNS, addMat } from './materials';
import type { LampDef, LevelDef, PropDef, ThingDef } from './types';
import { BlackScript, WATCH } from './black-script';
import { SLIDES } from './black-slides';

const TAU = Math.PI * 2, X = v3(1, 0, 0), Y = v3(0, 1, 0), nX = v3(-1, 0, 0), nZ = v3(0, 0, -1), pZ = v3(0, 0, 1);
export const ZB = { hangar: 0, gallery: 1, pumps: 2, culvert: 3, mess: 4, lab: 5, well: 6, lock: 7, runner: 8, vault: 9 } as const;

// paint of a public building from the sixties, sixty years later
const S = {
  con: addMat('concrete', 'b7con', { tint: [2.7, 2.75, 2.8], gloss: 0.42 }),
  wet: addMat('concrete', 'b7wet', { tint: [1.5, 1.6, 1.7], gloss: 0.86 }),
  paint: addMat('concrete', 'b7green', { tint: [1.25, 2.5, 2.1], gloss: 0.55 }),
  cream: addMat('concrete', 'b7cream', { tint: [4.3, 4.4, 3.7], gloss: 0.5 }),
  iron: addMat('dark', 'b7iron', { tint: [2.3, 2.15, 1.95] }),
  deck: addMat('grate', 'b7deck', { tint: [2.4, 2.4, 2.3] }),
  beam: addMat('dark', 'b7beam', { tint: [2.7, 3, 3.1], metal: 0.25 }),
  col: addMat('concrete', 'b7col', { tint: [1.0, 1.15, 1.3], gloss: 0.62 }),
  plate: addMat('concrete', 'b7plate', { tint: [2.1, 2.5, 2.8], gloss: 0.6 }),
  pump: addMat('dark', 'b7pump', { tint: [2.2, 5, 4], metal: 0.15 }),
  rust: addMat('concrete', 'b7rust', { tint: [1.5, 0.72, 0.42] }),
  tube: addMat('cool', 'b7tube', { emit: [3.4, 5.4, 5.9] }),
  sick: addMat('cool', 'b7sick', { emit: [5.2, 7.2, 4.6] }),
  red: addMat('red', 'b7red', { emit: [8.5, 0.55, 0.24] }),
  bulb: addMat('warm', 'b7bulb', { emit: [9, 5.8, 2.7] }),
  core: addMat('aqua', 'b7core', { emit: [1.3, 6.4, 7.6] }),
  clear: addMat('leaf', 'b7clear'),
  home: addMat('warm', 'b7home', { emit: [12, 7.6, 3.6] }),
};
const OWN = ['TOLLIVER RESEARCH STATION', 'PRESSURE VAULT, 40 BAR', 'HANGAR', 'DAYS WITHOUT ACCIDENT', 'LAMPS OFF AT 22:00', 'PUMP ROOM', 'LABORATORY', 'CANTEEN', 'ICE CORES, DO NOT LICK', 'SHAFT 1', 'LAST ONE OUT TURNS OFF THE LIGHT', 'HOLD LEVER TO OPEN', 'LAMP 1', 'LAMP 2', 'LAMP 3'];
const sg = (i: number) => SIGNS.length + i;

interface Hole { u: number; v: number; hw: number; hh: number; c: number }

/** Where things are that the script and the sequence need. */
export const AT = {
  bed: v3(-9, -8.3, 15), ship: v3(2, -6.6, -7), hangarExit: v3(8, -4.5, -26),
  gate: v3(16, -76, -265), lever: v3(7.2, -77.5, -260.6), socket: v3(7.2, -76.1, -258.6), hover: v3(16, -76, -252),
  lab: v3(16, -16, -146), well: v3(16, 0, -200), fork: v3(16, -76, -289),
};

function build(): LevelDef {
  const b = new LevelBuilder(), rng = new Rng(4040), zones: LevelDef['zones'] = [];
  const things: ThingDef[] = [], lamps: LampDef[] = [], props: PropDef[] = [], emitters: NonNullable<LevelDef['emitters']> = [], hums: NonNullable<LevelDef['hums']> = [];
  /** Work lamp on three legs, dark until somebody shoots or pushes it. */
  const work = (id: string, foot: V3, yaw: number) => { const p = add(foot, v3(0, 1.7, 0)), d = v3(Math.sin(yaw), -0.16, Math.cos(yaw)).norm(); things.push({ id, p, q: Quat.axis(0, 1, 0, yaw), shape: { r: 0.8 }, model: 'worklamp', solid: true, glow: 0.07 }); lamps.push({ id, p: p.clone().addS(d, 0.3), color: [1, 0.84, 0.6], power: 11, range: 20, on: false, spot: d, angle: 48, beam: 0.16 }); };
  const prop = (m: string, x: number, y: number, z: number, yaw = 0, o: Partial<PropDef> = {}) => props.push({ m, p: v3(x, y, z), yaw, ...o });

  const shaftWays: Path[] = [];

  /* ------------------------------------------------------------ helpers */
  /** Wall with any number of openings side by side. */
  const wall = (o: V3, u: V3, w: number, h: number, holes: Hole[], opt: Opt) => {
    const hs = [...holes].sort((p, q) => p.u - q.u); let x = 0;
    if (!hs.length) { for (let n = Math.ceil(w / 40), i = 0; i < n; i++) b.wall(add(o, scale(u, (w * i) / n)), u, Y, w / n, h, null, opt); return; }
    hs.forEach((k, i) => { const e = i < hs.length - 1 ? (k.u + k.hw + hs[i + 1].u - hs[i + 1].hw) / 2 : w; b.wall(add(o, scale(u, x)), u, Y, e - x, h, { ...k, u: k.u - x }, opt); x = e; });
  };
  /** Rectangular room: painted band below, lighter above when `band` is given. Holes per wall with u measured from the left as seen from inside. */
  const room = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: { wall: number; floor: number; ceil: number }, holes: { n?: Hole[]; s?: Hole[]; e?: Hole[]; w?: Hole[] } = {}) => {
    wall(v3(x0, y0, z0), X, x1 - x0, y1 - y0, holes.n ?? [], { mat: m.wall }); wall(v3(x1, y0, z1), nX, x1 - x0, y1 - y0, holes.s ?? [], { mat: m.wall });
    wall(v3(x1, y0, z0), pZ, z1 - z0, y1 - y0, holes.e ?? [], { mat: m.wall }); wall(v3(x0, y0, z1), nZ, z1 - z0, y1 - y0, holes.w ?? [], { mat: m.wall });
    b.wall(v3(x0, y0, z1), X, nZ, x1 - x0, z1 - z0, null, { mat: m.floor }); b.wall(v3(x0, y1, z0), X, pZ, x1 - x0, z1 - z0, null, { mat: m.ceil });
  };
  /** A lamp tube in its housing. on = 0: dead. */
  const tube = (c: V3, along: V3, l: number, mat: number | null, down = v3(0, -1, 0)) => {
    b.push(c, Quat.basis(along, scale(down, -1), cross(along, scale(down, -1))));
    b.box(v3(0, 0.1, 0), v3(l + 0.15, 0.12, 0.28), S.iron, { faces: 'xXzZy', collide: false, dens: 1.5 });
    b.quad(v3(-l, -0.05, -0.12), v3(l, -0.05, -0.12), v3(l, -0.05, 0.12), v3(-l, -0.05, 0.12), { mat: mat ?? M.rubber, collide: false, dens: 1.5 });
    b.pop();
  };
  const disc = (p: V3, d: V3, r: number, seg: number, mat = S.iron) => { const y = d, x = Math.abs(y.y) > 0.9 ? cross(y, pZ).norm() : cross(y, Y).norm(), z = cross(x, y); b.poly(p, x, scale(z, -1), Array.from({ length: seg }, (_, i) => [Math.cos((i / seg) * TAU) * r, Math.sin((i / seg) * TAU) * r] as [number, number]), { mat, dens: 1.5 }); };
  const pipe = (pts: V3[], r: number, mat: number, seg = 10, collide = true) => {
    for (let i = 0; i < pts.length - 1; i++) { b.cyl(pts[i], pts[i + 1], r, seg, mat, { dens: 1.6, collide }); const d = sub(pts[i + 1], pts[i]).norm(); if (i > 0) { const e = sub(pts[i], pts[i - 1]).norm(); disc(add(pts[i], scale(e, r * 0.9)), e, r * 1.12, seg); disc(add(pts[i], scale(d, -r * 0.9)), scale(d, -1), r * 1.12, seg); b.cyl(add(pts[i], scale(e, -r * 1.1)), add(pts[i], scale(e, r * 0.9)), r * 1.12, seg, S.iron, { dens: 1.2, collide }); b.cyl(add(pts[i], scale(d, -r * 0.9)), add(pts[i], scale(d, r * 1.1)), r * 1.12, seg, S.iron, { dens: 1.2, collide }); } }
  };
  /** Soft light without a source in the picture: what comes in from everywhere else. */
  const fill = (c: V3, u: V3, v: V3, n: V3, col: [number, number, number]) => b.lights.push({ kind: 'rect', c, u, v, n, col });
  const flange = (p: V3, d: V3, r: number) => b.cyl(add(p, scale(d, -0.14)), add(p, scale(d, 0.14)), r * 1.3, 12, S.iron, { dens: 1, collide: false });
  /** Emergency strip: a thin line of light. The hotel never got around to removing them. */
  const strip = (a: V3, e: V3, n: V3, mat: number, h = 0.1) => { const u = sub(e, a).norm(), v = cross(n, u).norm(); b.quad(add(a, scale(v, -h)), add(e, scale(v, -h)), add(e, scale(v, h)), add(a, scale(v, h)), { mat, collide: false, occlude: false, dens: 1.2 }); };
  /** Lines of light along the foot of a wall, with gaps where lamps have died. */
  const foot = (a: V3, e: V3, n: V3, mat: number, len = 4, gap = 3, dead = 0.25) => { const l = a.dist(e), u = sub(e, a).norm(); for (let t = 1; t + len < l; t += len + gap) if (rng.next() > dead) strip(add(a, scale(u, t)).addS(n, 0.12), add(a, scale(u, t + len)).addS(n, 0.12), n, mat); };
  /** Wall lamp behind bars: a pool of light around it. mat null: dead. */
  const bulk = (p: V3, n: V3, mat: number | null, k = 1) => {
    b.push(p, Quat.look(scale(n, -1))); b.box(v3(0, 0, 0.12), v3(0.46 * k, 0.3 * k, 0.14), S.iron, { faces: 'xXyY', collide: false, dens: 1.5 });
    b.quad(v3(-0.4 * k, -0.24 * k, 0.2), v3(0.4 * k, -0.24 * k, 0.2), v3(0.4 * k, 0.24 * k, 0.2), v3(-0.4 * k, 0.24 * k, 0.2), { mat: mat ?? M.rubber, collide: false, occlude: false, dens: 2 });
    for (const x of [-0.2, 0, 0.2]) b.box(v3(x * k, 0, 0.29), v3(0.022, 0.3 * k, 0.022), S.iron, { faces: 'xXZ', collide: false, occlude: false, dens: 1 }); b.box(v3(0, 0, 0.29), v3(0.46 * k, 0.022, 0.022), S.iron, { faces: 'yYZ', collide: false, occlude: false, dens: 1 });
    b.pop();
  };
  /** Yard lamp: an arm out of the wall, a tin hood, and a round pool of light on the wall below. */
  const hood = (p: V3, n: V3, mat: number | null, k = 1) => {
    b.push(p, Quat.look(scale(n, -1))); b.cyl(v3(0, 0.3, 0), v3(0, 0.42, 0.75 * k), 0.045, 6, S.iron, { collide: false, dens: 1.2 }); b.box(v3(0, 0.3, 0.04), v3(0.14, 0.2, 0.05), S.iron, { faces: 'xXyYZ', collide: false, dens: 1.2 });
    b.push(v3(0, 0.3, 0.85 * k), Quat.axis(1, 0, 0, 0.32)); b.lathe(v3(), [[0.52 * k, -0.22], [0.44 * k, -0.06], [0.16 * k, 0.12], [0.03, 0.2]], 14, S.pump, { collide: false, occlude: false, dens: 1.6 }); b.lathe(v3(), [[0.03, 0.17], [0.14 * k, 0.1], [0.42 * k, -0.08], [0.52 * k, -0.22]].reverse().map(([a, c]) => [a, c] as [number, number]).reverse(), 14, S.cream, { collide: false, occlude: false, dens: 1.6 });
    b.quad(v3(-0.22 * k, -0.1, -0.22 * k), v3(0.22 * k, -0.1, -0.22 * k), v3(0.22 * k, -0.1, 0.22 * k), v3(-0.22 * k, -0.1, 0.22 * k), { mat: mat ?? M.rubber, collide: false, occlude: false, dens: 2, light: false });
    if (mat !== null) fill(b.w(v3(0, -0.12, 0)), b.q.rot(v3(0.24 * k, 0, 0)), b.q.rot(v3(0, 0, 0.24 * k)), b.q.rot(v3(0, -1, 0)), MATS[mat].emit!.map((c) => c * 3.6) as [number, number, number]);
    b.pop(); b.pop();
  };
  /** The accident counter: five drums in a case. */
  const counter = (id: string, p: V3, n: V3) => {
    const q = Quat.axis(0, 1, 0, Math.atan2(n.x, n.z)); b.push(p, q); for (const s of [-1, 1]) { b.box(v3(0, s * 0.36, 0.34), v3(1.36, 0.17, 0.34), S.iron, { dens: 2 }); b.box(v3(s * 1.28, 0, 0.34), v3(0.08, 0.2, 0.34), S.iron, { faces: 'xXZ', dens: 2 }); } b.pop();
    for (let i = 0; i < 5; i++) things.push({ id: id + i, p: add(p, q.rot(v3((i - 2) * 0.47, 0, 0.12))), q: q.clone(), shape: { r: 0.3 }, model: 'wheel', solid: false, glow: 0.4, data: { yaw: Math.atan2(n.x, n.z) } });
  };
  const crateBox = (x: number, y: number, z: number, s: number, yaw: number, mat = M.case) => b.box(v3(x, y + s, z), v3(s, s, s), mat, { faces: 'xXzZY', q: Quat.axis(0, 1, 0, yaw) });
  const cut = (p: Path, i0: number, i1: number): Path => Object.assign(Object.create(Path.prototype), { pts: p.pts.slice(i0, i1 + 1), tan: p.tan.slice(i0, i1 + 1), s: p.s.slice(i0, i1 + 1).map((s) => s - p.s[i0]), len: p.s[i1] - p.s[i0] });

  /* ------------------------------------------------------------ 0 hangar */
  b.zone = ZB.hangar;
  zones[ZB.hangar] = { name: 'Hangar', air: 'station', echo: 'hall', mood: 'dark', dust: 0.02, probe: v3(0, 0, 0), exposure: 1.5, gain: 3 };
  {
    const W = 20, F = -10, T = 2, z0 = -26, z1 = 26, N = 12;
    const arch: [number, number][] = []; for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI; arch.push([Math.cos(a) * W, T + Math.sin(a) * 9]); }
    wall(v3(W, F, z0), pZ, z1 - z0, 4, [], { mat: S.paint }); wall(v3(W, F + 4, z0), pZ, z1 - z0, T - F - 4, [], { mat: S.cream });
    wall(v3(-W, F, z1), nZ, z1 - z0, 4, [], { mat: S.paint }); wall(v3(-W, F + 4, z1), nZ, z1 - z0, T - F - 4, [], { mat: S.cream });
    for (let i = 0; i < N; i++) b.quad(v3(arch[i][0], arch[i][1], z0), v3(arch[i][0], arch[i][1], z1), v3(arch[i + 1][0], arch[i + 1][1], z1), v3(arch[i + 1][0], arch[i + 1][1], z0), { mat: S.con });
    // north wall with the way out, south wall with the sea gate
    wall(v3(-W, F, z0), X, W * 2, T - F, [{ u: 28, v: 5.5, hw: 4.5, hh: 4.5, c: 1.2 }], { mat: S.con });
    wall(v3(W, F, z1), nX, W * 2, T - F, [], { mat: S.con });
    b.poly(v3(0, 0, z0), X, Y, arch, { mat: S.con }); b.poly(v3(0, 0, z1), nX, Y, arch, { mat: S.con });
    b.frame(v3(8, -4.5, z0), pZ, 4.5, 4.5, 1.2, 0.6, 0.4, M.hazard);
    // floor: concrete, and a launch basin in front of the sea gate
    const E = 8, D = -14;
    b.wall(v3(-W, F, E), X, nZ, W * 2, E - z0, null, { mat: S.con }); b.wall(v3(-W, D, z1), X, nZ, W * 2, z1 - E, null, { mat: S.rust });
    b.wall(v3(-W, D, E), X, Y, W * 2, F - D, null, { mat: S.con }); b.wall(v3(W, D, E), pZ, Y, z1 - E, F - D, null, { mat: S.rust }); b.wall(v3(-W, D, z1), nZ, Y, z1 - E, F - D, null, { mat: S.rust }); b.wall(v3(W, D, z1), nX, Y, W * 2, F - D, null, { mat: S.rust });
    b.box(v3(0, F + 0.12, E + 0.25), v3(W, 0.12, 0.3), M.hazard, { faces: 'zZY' });
    // a slipway out of the water, where Juno wakes up
    b.quad(v3(-14, D, 22), v3(-4, D, 22), v3(-4, F + 0.02, 8), v3(-14, F + 0.02, 8), { mat: S.wet, dens: 3 }); for (let i = 0; i < 9; i++) { const t = i / 9 + 0.05, z = 22 - 14 * t, y = -14 + 4.02 * t; b.box(v3(-9, y + 0.03, z), v3(4.6, 0.05, 0.09), S.iron, { faces: 'zZY', q: Quat.axis(1, 0, 0, 0.28), collide: false, dens: 1.5 }); }
    b.poly(v3(-14, 0, 0), pZ, Y, [[22, D], [8, D], [8, F]].map(([p, q]) => [p, q] as [number, number]).reverse(), { mat: S.rust }); b.poly(v3(-4, 0, 0), nZ, Y, [[-22, D], [-8, D], [-8, F]], { mat: S.rust });
    // sea gate: a round steel plate with spokes, water finds its way in
    b.push(v3(0, -3.5, z1), Quat.look(pZ));
    b.poly(v3(0, 0, 0.5), X, Y, Array.from({ length: 24 }, (_, i) => [Math.cos((i / 24) * TAU) * 6.6, Math.sin((i / 24) * TAU) * 6.6] as [number, number]), { mat: S.iron });
    for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU, e = ((i + 1) / 24) * TAU, p = (r: number, t: number, z: number) => v3(Math.cos(t) * r, Math.sin(t) * r, z); b.quad(p(7.5, a, 0.9), p(7.5, e, 0.9), p(6.6, e, 0.9), p(6.6, a, 0.9), { mat: M.hazard }); b.quad(p(7.5, a, 0), p(7.5, e, 0), p(7.5, e, 0.9), p(7.5, a, 0.9), { mat: S.iron }); b.quad(p(6.6, e, 0.5), p(6.6, a, 0.5), p(6.6, a, 0.9), p(6.6, e, 0.9), { mat: S.iron }); }
    for (let i = 0; i < 8; i++) b.box(v3(Math.cos((i / 8) * TAU) * 3.5, Math.sin((i / 8) * TAU) * 3.5, 0.75), v3(3, 0.35, 0.28), S.rust, { faces: 'xXyYZ', q: Quat.axis(0, 0, 1, (i / 8) * TAU) });
    b.cyl(v3(0, 0, 0.5), v3(0, 0, 1.5), 1.1, 16, S.iron); b.poly(v3(0, 0, 1.5), X, Y, Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * TAU) * 1.1, Math.sin((i / 16) * TAU) * 1.1] as [number, number]), { mat: M.brass });
    b.pop();
    // ribs of the vault
    for (let z = z0 + 5; z < z1 - 2; z += 8.4) {
      for (let i = 0; i < N; i++) { const p = arch[i], q = arch[i + 1], m = v3((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, z), l = Math.hypot(q[0] - p[0], q[1] - p[1]) / 2; b.box(m, v3(l + 0.1, 0.55, 0.5), S.con, { faces: 'yYzZ', q: Quat.axis(0, 0, 1, Math.atan2(q[1] - p[1], q[0] - p[0])), dens: 2 }); }
      for (const s of [-1, 1]) b.box(v3(s * (W - 0.35), (F + T) / 2, z), v3(0.45, (T - F) / 2, 0.5), S.con, { faces: 'xXzZ', dens: 2 });
    }
    for (const [s, z, m] of [[-1, -16.8, S.tube], [-1, -8.4, null], [-1, 0, S.tube], [-1, 14, S.sick], [1, -8.4, S.tube], [1, 0, null], [1, 8.6, S.tube], [1, 17, S.sick]] as const) hood(v3(s * W, -1.9, z), v3(-s, 0, 0), m, 1.2);
    hood(v3(-14, 2.4, z0), pZ, null, 1.2); hood(v3(15.5, -1.8, z0), pZ, S.tube, 1.1);
    // crane rail with trolley and hook over the ship
    for (const s of [-1, 1]) b.box(v3(s * 13, 5.2, 0), v3(0.25, 0.4, 25.9), S.iron, { faces: 'xXyY', dens: 1 });
    b.box(v3(0, 5.8, -13), v3(13.4, 0.45, 0.6), M.hazard, { faces: 'xXyYzZ', dens: 1.5 }); b.box(v3(6, 5, -13), v3(1.1, 0.5, 1), S.iron, {}); b.cyl(v3(6, 0.4, -13), v3(6, 4.6, -13), 0.05, 5, M.rubber, { collide: false, dens: 0.6 }); b.box(v3(6, 0.1, -13), v3(0.25, 0.4, 0.25), M.hazard, {});
    // cradle under the ship
    b.push(v3(AT.ship.x, F, AT.ship.z), Quat.axis(0, 1, 0, 0.35));
    for (const z of [-1.2, 1]) { b.box(v3(0, 0.9, z), v3(1.3, 0.12, 0.12), M.hazard, {}); for (const s of [-1, 1]) { b.box(v3(s * 1.2, 0.45, z), v3(0.1, 0.45, 0.1), S.iron, { faces: 'xXzZ' }); b.box(v3(s * 0.55, 1.35, z), v3(0.08, 0.42, 0.1), S.iron, { q: Quat.axis(0, 0, 1, s * -0.5) }); } }
    for (const s of [-1, 1]) b.box(v3(s * 1.2, 0.25, -0.1), v3(0.08, 0.08, 1.2), S.iron, {});
    b.pop();
    // pipes and cable trays, lamps
    pipe([v3(-W + 0.7, -1, z0 + 0.1), v3(-W + 0.7, -1, 4), v3(-W + 0.7, -5, 4), v3(-W + 0.7, -5, z1 - 0.1)], 0.35, S.pump); pipe([v3(W - 0.7, 0.3, z0 + 0.1), v3(W - 0.7, 0.3, z1 - 0.1)], 0.28, S.rust); pipe([v3(W - 0.6, -0.6, z0 + 0.1), v3(W - 0.6, -0.6, z1 - 0.1)], 0.16, S.iron, 8, false);
    tube(v3(8, 1.2, z0 + 0.7), X, 1.6, S.tube); tube(v3(-12, 8.2, -13), pZ, 1.6, S.tube); tube(v3(-6, 9.6, -13), pZ, 1.6, null); tube(v3(9, 9, -4), pZ, 1.6, null); tube(v3(12.2, 7.6, 4), pZ, 1.6, null);
    b.box(v3(0, 5.6, z1 - 0.4), v3(0.35, 0.35, 0.3), S.red, { faces: 'xXyYz' });
    b.sign(v3(8, 1.9, z0 + 0.35), pZ, 5, 0.7, sg(2), S.iron); b.sign(v3(-8, -1.5, z0 + 0.35), pZ, 12, 1.1, sg(3), S.iron); b.sign(v3(-8, 0.4, z0 + 0.35), pZ, 10, 0.8, sg(0), S.iron); b.sign(v3(-W + 0.3, -3.6, -16.8), X, 6.8, 0.62, sg(10), S.iron);
    foot(v3(W, F + 0.5, z0), v3(W, F + 0.5, E), nX, S.tube, 3, 3.5); foot(v3(-W, F + 0.5, E), v3(-W, F + 0.5, z0), X, S.tube, 3, 3.5); foot(v3(-W, D + 0.6, z1), v3(-W, D + 0.6, E), X, S.sick, 3, 4, 0); foot(v3(W, D + 0.6, E), v3(W, D + 0.6, z1), nX, S.sick, 3, 4, 0); foot(v3(-13, T - 0.6, z0), v3(3, T - 0.6, z0), pZ, S.tube, 3, 5, 0);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, e = a + 0.3; strip(v3(Math.cos(a) * 7.9, -3.5 + Math.sin(a) * 7.9, z1 - 0.15), v3(Math.cos(e) * 7.9, -3.5 + Math.sin(e) * 7.9, z1 - 0.15), nZ, S.core, 0.1); }
    // the sea behind the gate, cold daylight that is none, and something from the ceiling
    fill(v3(0, -2, z1 - 1.6), v3(10, 0, 0), v3(0, 7, 0), nZ, [0.088, 0.374, 0.572]); fill(v3(0, 8, -8), v3(9, 0, 0), v3(0, 0, 14), v3(0, -1, 0), [0.088, 0.1496, 0.1804]);
    // workbench with the workshop, shelves, drums
    b.box(v3(16.8, F + 1, -15), v3(1.2, 0.08, 4), M.wood, {}); for (const z of [-18.5, -11.5]) b.box(v3(16.8, F + 0.46, z), v3(1.1, 0.46, 0.1), S.iron, {});
    b.box(v3(19.4, F + 3.2, -15), v3(0.12, 1.4, 4), S.iron, { faces: 'xyYzZ' }); tube(v3(18.2, F + 4.9, -15), pZ, 1.4, S.sick);
    for (const [x, z, s, r] of [[-17, -20, 1, 0.2], [-15, -22, 0.8, 0.9], [-17.4, -17.4, 0.7, 0.4], [16, 4, 1.1, 0.1], [17.5, 1.6, 0.8, 0.5], [-17, 0, 0.9, 1.2]] as const) crateBox(x, F, z, s, r);
    crateBox(-16.9, F + 2, -20.1, 0.7, 0.7, S.pump);
    for (const [x, z] of [[13, -23.5], [14.6, -24], [13.7, -22.1], [-18, 5.4]] as const) { b.cyl(v3(x, F, z), v3(x, F + 1.7, z), 0.58, 14, S.rust, { dens: 2 }); b.poly(v3(x, F + 1.7, z), X, nZ, Array.from({ length: 14 }, (_, i) => [Math.cos((i / 14) * TAU) * 0.58, Math.sin((i / 14) * TAU) * 0.58] as [number, number]), { mat: S.iron, dens: 2 }); }
    lamps.push({ id: 'beaconH', p: v3(0, 5, z1 - 2.4), color: [1, 0.12, 0.05], power: 9, range: 24, spot: v3(0, -0.4, -1).norm(), angle: 34 }, { id: 'bench', p: v3(17, F + 4.4, -15), color: [0.85, 1, 0.75], power: 2.2, range: 11, flicker: 0.25 });
    emitters.push({ kind: 'drip', p: v3(-6, 10, 2) }, { kind: 'drip', p: v3(3, 10.4, -3) }, { kind: 'drip', p: v3(-14, 6.5, -9) }, { kind: 'steam', p: v3(-W + 0.9, -5, 5), d: v3(1, 0.2, 0), rate: 0.5, size: 0.7 });
    for (const a of [0.6, 2.4, 3.7]) emitters.push({ kind: 'drip', p: v3(Math.cos(a) * 6.8, -3.5 + Math.sin(a) * 6.8, z1 - 1), d: v3(0, -0.4, -1), rate: 3 });
    hums.push({ what: 'pump', p: v3(8, -8, -30) }, { what: 'drip', p: v3(-6, F, 10) });
    things.push({ id: 'darter', p: AT.ship.clone(), q: Quat.axis(0, 1, 0, 0.35), shape: { r: 1.6 }, model: 'darter', solid: false, glow: 0.2 }, { id: 'sheet', p: AT.ship.clone(), q: Quat.axis(0, 1, 0, 0.35), shape: { r: 2 }, model: 'sheet', solid: false });
    counter('dayH', v3(-8, -3, z0 + 0.15), pZ); hood(v3(-8, 1.5, z0), pZ, S.tube, 1);
    // what the crew left behind: nine of everything
    prop('typewriter', 16.6, F + 1.08, -13, -Math.PI / 2); prop('cup', 16.5, F + 1.08, -16.4, 0.4); prop('bottle2', 17.4, F + 1.08, -16.8); prop('stereo', 17.3, F + 1.08, -14.4, -Math.PI / 2); prop('paper', 16.3, F + 1.08, -15.2, 0.3); prop('paper', 16.7, F + 1.08, -15.5, 1.1); prop('submarine', 16.8, F + 1.08, -17.6, 0.6); prop('banker', 17.2, F + 1.08, -12, -Math.PI / 2); prop('galvano', 17.3, F + 1.08, -18.4, -1.2); prop('relay', 16.4, F + 1.08, -11.6, 0.4);
    prop('stool', 15, F, -14.2, 0.2); prop('stool', 14.8, F, -16.6, 1); prop('extinguisher', 13.2, F + 1, -25.8); prop('extinguisher', -19.6, F + 1.2, 6.6, Math.PI / 2); prop('bucket', -6, F, 2.2); prop('bucket', 3.2, F, -3.1); prop('bucket', -14, F, -9); prop('helmet', -16.9, F + 3.4, -20.1, 0.5); prop('hatstand', 11.6, F, -24.8, 0.4);
    // nine suitcases beside the door, packed
    [[0.2, 'case1', 0], [0.95, 'case2', 0.1], [1.7, 'case3', -0.05], [2.4, 'case1', 0.05], [-0.6, 'case4', 0.12], [-1.4, 'case2', -0.1], [-2.2, 'case3', 0.04], [-2.9, 'case4', -0.08]].forEach(([x, m, y]) => prop(m as string, 1 + (x as number), F, -25.3, y as number)); prop('case1', 0.4, F + 0.54, -25.3, 0.3);
    for (const z of [-9.7, -7.9]) prop('cabinet', -19.4, F, z, Math.PI / 2); for (const z of [-1, 0.6]) prop('shelfB', 19.6, F, z, -Math.PI / 2); prop('shelfC', -19.6, F, -1.2, Math.PI / 2); prop('shelf', -19.6, F, 0.4, Math.PI / 2);
    for (let i = 0; i < 4; i++) prop('helmet', -19.45, F + 2.31, -10.3 + i * 0.95 + (i > 1 ? 0.3 : 0), Math.PI / 2 + (i - 1.5) * 0.15);
    prop('trunk', 16.8, F, 2.8, 0.4); prop('trunk', 16.8, F + 0.52, 2.8, 0.7); prop('cart', 9.4, F, -10.4, 2.2); prop('rope', -4.4, F, 6.6, 0); prop('rope', -2, F, 6.6, 0.1); prop('umbrellas', 13.4, F, -24.4); prop('duck', -12.2, F + 0.02, 6.2, 2); prop('torch', -11.6, F, 4.8, 2.6); prop('books', 16.2, F + 1.08, -18.2, 0.8); prop('bench', -18.9, F, -16, Math.PI / 2); prop('bench', -18.9, F, -17.2, Math.PI / 2);
  }

  /* ------------------------------------------------------------ 1 gallery, with a window into the pump room */
  b.zone = ZB.gallery;
  zones[ZB.gallery] = { name: 'Gallery', air: 'station', echo: 'tube', mood: 'dark', dust: 0.022, probe: v3(-6, -4.5, -39), exposure: 1.7, gain: 4.5 };
  const corridor: TunnelStyle = { hw: 4.5, hh: 4.5, c: 1.2, floor: S.deck, low: S.paint, side: S.cream, high: S.cream, ceil: S.con };
  const entry = new Path([v3(8, -4.5, -26), v3(8, -4.5, -34)], nZ, nZ, 2);
  tunnel(b, entry, corridor);
  room(-30, 14, -9, 0, -44, -34, { wall: S.cream, floor: S.deck, ceil: S.con }, { s: [{ u: 6, v: 4.5, hw: 4.5, hh: 4.5, c: 1.2 }], n: [{ u: 6, v: 4.5, hw: 4, hh: 4, c: 1.2 }, { u: 26, v: 4.6, hw: 8, hh: 2.6, c: 0.4 }] });
  tunnel(b, new Path([v3(-24, -4.5, -44), v3(-24, -4.5, -46)], nZ, nZ, 2), { ...corridor, hw: 4, hh: 4, floor: M.hazard, low: S.iron, side: S.iron, high: S.iron, ceil: S.iron });
  tunnel(b, new Path([v3(-4, -4.4, -44), v3(-4, -4.4, -46)], nZ, nZ, 2), { ...corridor, hw: 8, hh: 2.6, c: 0.4, floor: S.iron, low: S.iron, side: S.iron, high: S.iron, ceil: S.iron });
  b.quad(v3(-12, -7, -45), v3(4, -7, -45), v3(4, -1.8, -45), v3(-12, -1.8, -45), { mat: M.glass, occlude: false }); b.quad(v3(4, -7, -45.05), v3(-12, -7, -45.05), v3(-12, -1.8, -45.05), v3(4, -1.8, -45.05), { mat: M.glass, occlude: false });
  for (const x of [-8, -4, 0]) b.box(v3(x, -4.4, -45), v3(0.09, 2.6, 0.12), S.iron, { faces: 'xXzZ', dens: 1.5 });
  b.frame(v3(-4, -4.4, -44), pZ, 8, 2.6, 0.4, 0.35, 0.25, S.iron); b.frame(v3(-24, -4.5, -44), pZ, 4, 4, 1.2, 0.5, 0.3, M.hazard);
  tube(v3(8, -0.15, -39), X, 1.5, S.tube); tube(v3(-4, -0.15, -39), X, 1.5, null); foot(v3(-30, -8.5, -44), v3(-13, -8.5, -44), pZ, S.tube, 2.5, 4); foot(v3(-13, -8.5, -44), v3(3, -8.5, -44), pZ, S.sick, 2.5, 4, 0); foot(v3(3, -8.5, -34), v3(-30, -8.5, -34), nZ, S.tube, 2.5, 6); tube(v3(-17, -0.15, -39), X, 1.5, null); b.box(v3(-29.8, -1.5, -39), v3(0.2, 0.25, 0.5), S.red, { faces: 'XyYzZ' });
  pipe([v3(13.4, -0.9, -35), v3(-29.9, -0.9, -35)], 0.32, S.pump); pipe([v3(13.4, -1.9, -34.6), v3(-29.9, -1.9, -34.6)], 0.2, S.rust, 8); for (let x = 8; x > -30; x -= 9) flange(v3(x, -0.9, -35), X, 0.32);
  b.sign(v3(-14.4, -1.4, -43.7), pZ, 5, 0.6, sg(5), S.iron); b.sign(v3(-29.7, -4, -39), X, 6, 0.6, sg(4), S.iron);
prop('cabinet', -12.4, -9, -34.6, Math.PI); prop('extinguisher', 10.4, -7.8, -43.8); prop('extinguisher', -18.6, -7.8, -43.8); prop('phone', -17.5, -5.5, -43.8, 0, { fixed: true }); prop('relay', -11.7, -6.68, -34.7, Math.PI);
  // nine hooks with nine hats
  b.box(v3(-2.4, -5.9, -34.12), v3(4.4, 0.14, 0.08), M.wood, { faces: 'xXyYz', collide: false, dens: 2 }); for (let i = 0; i < 9; i++) { b.box(v3(-6.4 + i, -5.92, -34.3), v3(0.03, 0.03, 0.14), M.brass, { faces: 'xXyYz', collide: false, dens: 1 }); prop('hat' + ((i * 3) % 4 + 1), -6.4 + i, -5.88, -34.42, i * 0.7, { fixed: true }); }
  for (const x of [-5.4, -3.6, -1.8, 0]) prop('bench', x, -9, -34.6, Math.PI); prop('umbrellas', 1.6, -9, -34.6); prop('shelfC', -22, -9, -34.3, Math.PI); prop('shelf', -23.6, -9, -34.3, Math.PI); prop('sidechair', 4.6, -9, -43.2, 0.5); prop('table', 5.8, -9, -43.1); prop('cup', 5.8, -8.26, -43.1); prop('paper', 5.6, -8.27, -42.9, 0.6); prop('bucket', -2, -9, -40); prop('bucket', -20, -9, -37); prop('poster1', -29.75, -4.6, -42, Math.PI / 2, { fixed: true }); prop('poster4', -29.75, -4.6, -36, Math.PI / 2, { fixed: true }); prop('case3', 2.6, -9, -34.9, 0.4);
  for (const [x, z, s, r] of [[12, -42.6, 0.8, 0.2], [12.4, -35.6, 0.6, 0.6], [-28.6, -35.6, 0.9, 0.3]] as const) crateBox(x, -9, z, s, r);
  // the two dead tubes: they come back with the flywheels of the pump room. One of them hangs in front of the nine hats
  for (const [i, x] of [-4, -17].entries()) { const p = v3(x, -0.3, -39); things.push({ id: 'tube' + i, p, shape: { r: 0.1 }, model: 'tubelight', solid: false, visible: false, glow: 0 }); lamps.push({ id: 'tube' + i, p: add(p, v3(0, -0.35, 0)), color: [1, 0.86, 0.62], power: 2.4, range: 12, on: false, flicker: i ? 0.05 : 0 }); }
  emitters.push({ kind: 'drip', p: v3(-2, -0.2, -40) }, { kind: 'drip', p: v3(-20, -0.2, -37) });

  hood(v3(-7, -3.6, -34), nZ, S.sick, 0.8); hood(v3(-17, -3.6, -34), nZ, null, 0.8); hood(v3(-27, -3.6, -34), nZ, S.sick, 0.8); bulk(v3(14, -4.4, -39), nX, S.tube, 0.7); bulk(v3(-30, -5.6, -39), X, S.tube, 0.6);
  fill(v3(-8, -0.6, -39), v3(20, 0, 0), v3(0, 0, 3.6), v3(0, -1, 0), [0.018, 0.0236, 0.0176]);

  /* ------------------------------------------------------------ 2 pump room */
  b.zone = ZB.pumps;
  zones[ZB.pumps] = { name: 'Pump room', air: 'station', echo: 'hall', mood: 'dark', dust: 0.026, probe: v3(-4, -10, -76), exposure: 1.7, gain: 4.3 };
  const P = { x0: -34, x1: 30, y0: -24, y1: 4, z0: -106, z1: -46 }, pumps: [number, number][] = [[-17, -63], [9, -63], [-17, -87], [9, -87]];
  {
    room(P.x0, P.x1, P.y0, P.y1, P.z0, P.z1, { wall: S.con, floor: S.con, ceil: S.con }, {
      s: [{ u: P.x1 + 24, v: 19.5, hw: 4, hh: 4, c: 1.2 }, { u: P.x1 + 4, v: 19.6, hw: 8, hh: 2.6, c: 0.4 }], n: [{ u: 16 - P.x0, v: 8, hw: 4.5, hh: 4.5, c: 1.2 }], w: [{ u: P.z1 + 62, v: 3.4, hw: 3, hh: 3, c: 0.8 }] });
    // painted band and coping on the walls
    for (const [c, h] of [[v3(P.x0 + 0.1, -22, -84), v3(0.1, 2, 18)], [v3(P.x1 - 0.1, -22, -76), v3(0.1, 2, 29.9)], [v3(-11, -22, P.z0 + 0.1), v3(22, 2, 0.1)]] as const) b.box(c, h, S.paint, { faces: 'xXzZY', dens: 1.6 });
    for (const [px, pz] of pumps) {
      b.lathe(v3(px, P.y0, pz), [[6.2, 0], [6.2, 1], [5.4, 1.4], [5.4, 9], [5.8, 9.2], [5.8, 10], [5.4, 10.2], [5, 13.4], [3.4, 15.6], [1.6, 16.4], [1.6, 28]], 28, [S.con, S.con, S.pump, S.iron, S.iron, S.iron, S.pump, S.pump, S.pump, S.rust], { dens: 2.4 });
      for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU; b.box(v3(px + Math.sin(a) * 5.75, P.y0 + 9.6, pz + Math.cos(a) * 5.75), v3(0.16, 0.6, 0.16), S.iron, { faces: 'xXzZY', collide: false, dens: 1 }); }
      const s = px < 0 ? -1 : 1, z = pz; pipe([v3(px + s * 5, -19, z), v3(px + s * 9.5, -19, z), v3(px + s * 9.5, -8, z), v3(px < 0 ? P.x0 + 0.1 : P.x1 - 0.1, -8, z)], 0.9, S.pump, 12); flange(v3(px + s * 7, -19, z), X, 0.9); flange(v3(px + s * 9.5, -14, z), Y, 0.9);
      { const c = v3(px + (px < 0 ? 6.15 : -6.15), P.y0 + 6, pz), i = pumps.findIndex((k) => k[0] === px && k[1] === pz); things.push({ id: 'fly' + i, p: c, shape: { h: v3(0.3, 2.7, 2.7) }, model: 'flywheel', solid: true }); b.box(v3(c.x - (px < 0 ? 0.55 : -0.55), c.y, c.z), v3(0.3, 0.55, 0.55), S.iron, { faces: 'xXyYzZ', dens: 1.5 }); hums.push({ what: 'pump', p: c }); }
      b.box(v3(px, P.y0 + 4, pz + 5.5), v3(1.1, 0.8, 0.3), S.iron, { faces: 'xXyYZ', dens: 2 }); b.quad(v3(px - 0.7, P.y0 + 3.8, pz + 5.82), v3(px - 0.4, P.y0 + 3.8, pz + 5.82), v3(px - 0.4, P.y0 + 4.1, pz + 5.82), v3(px - 0.7, P.y0 + 4.1, pz + 5.82), { mat: rng.next() < 0.5 ? S.red : S.sick, collide: false });
    }
    for (const [px, pz] of pumps) for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.3, e = a + 0.55, q = (t: number) => v3(px + Math.sin(t) * 6.26, P.y0 + 0.55, pz + Math.cos(t) * 6.26); strip(q(a), q(e), v3(Math.sin(a + 0.27), 0, Math.cos(a + 0.27)), S.sick, 0.09); }
    foot(v3(P.x1, P.y0 + 0.5, P.z0), v3(P.x1, P.y0 + 0.5, P.z1), nX, S.tube, 4, 5); foot(v3(P.x0, P.y0 + 0.5, P.z1 - 20), v3(P.x0, P.y0 + 0.5, P.z0), X, S.tube, 4, 5); foot(v3(P.x0, P.y0 + 0.5, P.z0), v3(P.x1, P.y0 + 0.5, P.z0), pZ, S.tube, 4, 5); foot(v3(P.x1, P.y0 + 0.5, P.z1), v3(P.x0, P.y0 + 0.5, P.z1), nZ, S.tube, 4, 5);
    foot(v3(P.x1, -5.5, P.z0), v3(P.x1, -5.5, P.z1), nX, S.tube, 3, 9, 0.2); foot(v3(P.x0, -5.5, P.z1), v3(P.x0, -5.5, P.z0), X, S.tube, 3, 9, 0.2); foot(v3(P.x1, 3, P.z1), v3(P.x0, 3, P.z1), nZ, S.tube, 3, 9, 0.2); foot(v3(P.x0, 3, P.z0), v3(P.x1, 3, P.z0), pZ, S.tube, 3, 9, 0.2);
    // catwalks between the pumps: cover from above and below
    const walk = (x0: number, x1: number, z0: number, z1: number, y: number) => {
      const c = v3((x0 + x1) / 2, y, (z0 + z1) / 2), h = v3((x1 - x0) / 2, 0.15, (z1 - z0) / 2); b.box(c, h, S.deck, { dens: 2 });
      const long = h.x > h.z; for (const s of [-1, 1]) { const o = long ? v3(0, 1.1, s * (h.z - 0.05)) : v3(s * (h.x - 0.05), 1.1, 0), e = long ? v3(h.x, 0.05, 0.05) : v3(0.05, 0.05, h.z); b.box(add(c, o), e, M.hazard, { dens: 1, collide: false }); b.box(add(c, add(o, v3(0, -0.5, 0))), scale(e, 1).clone(), S.iron, { dens: 1, collide: false }); const n = Math.round((long ? h.x : h.z) / 2); for (let i = 0; i <= n; i++) { const t = (i / n) * 2 - 1; b.box(add(c, add(o, long ? v3(t * h.x, -0.5, 0) : v3(0, -0.5, t * h.z))), v3(0.05, 0.55, 0.05), S.iron, { faces: 'xXzZ', collide: false, dens: 1 }); } }
    };
    walk(-7, -1, -105.9, -46.1, -7.2); walk(-1, 24, -77.5, -72.5, -7.2); walk(-33.9, -7, -77.5, -72.5, -7.2);
    for (const z of [-54, -75, -98]) for (const x of [-6.6, -1.4]) b.cyl(v3(x, P.y0, z), v3(x, -7.3, z), 0.3, 8, S.iron, { dens: 1.2 });
    fill(v3(-2, 1.6, -76), v3(30, 0, 0), v3(0, 0, 28), v3(0, -1, 0), [0.0983, 0.1685, 0.1357]); fill(v3(P.x1 - 0.6, -13, -76), v3(0, 0, 26), v3(0, 8, 0), nX, [0.0936, 0.1989, 0.1989]); fill(v3(P.x0 + 0.6, -13, -80), v3(0, 0, 22), v3(0, 8, 0), X, [0.1989, 0.1217, 0.0562]);
    for (const [x, y, z, n, m] of [[P.x1, -15, -52, nX, S.sick], [P.x1, -15, -75, nX, S.sick], [P.x1, -15, -97, nX, null], [P.x0, -15, -72, X, S.sick], [P.x0, -15, -99, X, S.sick], [-20, -15, P.z0, pZ, S.sick], [5, -15, P.z0, pZ, S.sick], [26, -15, P.z0, pZ, S.tube], [12, -15, P.z1, nZ, S.sick], [-28, -17, P.z1, nZ, null], [-14, -17, P.z1, nZ, S.sick], [P.x1, -3, -62, nX, S.tube], [P.x0, -3, -86, X, S.tube]] as const) hood(v3(x, y + 1, z), n, m, 1.5);
    for (const [px, pz] of pumps) for (const a of [0.8, 3.9]) { const d = v3(Math.sin(a), 0, Math.cos(a)); bulk(add(v3(px, P.y0 + 11.2, pz), scale(d, 5.25)), v3(d.x, 0.35, d.z).norm(), a < 1 ? S.sick : null, 0.6); }
    // big mains under the ceiling
    pipe([v3(P.x0 + 0.1, -1, -52), v3(P.x1 - 0.1, -1, -52)], 1.5, S.rust, 14); pipe([v3(P.x0 + 0.1, -1, -99), v3(P.x1 - 0.1, -1, -99)], 1.5, S.rust, 14); for (const x of [-24, -10, 6, 20]) for (const z of [-52, -99]) flange(v3(x, -1, z), X, 1.5);
    for (let z = -100; z < -48; z += 8.7) b.box(v3(-2, 3.4, z), v3(31.9, 0.6, 0.4), S.con, { faces: 'yzZ', dens: 1.5 });
    // settling tanks and crates on the floor, with room to hide behind
    for (const [x, z, h, d] of [[23, -57, 3.2, 5], [-29, -78, 2.6, 4], [23, -78, 3, 3.5], [-4, -100, 2, 2.4]] as const) { b.box(v3(x, P.y0 + h, z), v3(4, h, d), S.pump, { faces: 'xXzZY', dens: 2, top: S.iron }); b.box(v3(x, P.y0 + h * 2 + 0.1, z), v3(4.15, 0.12, d + 0.15), S.iron, { dens: 1.5 }); }
    for (const [x, z, s, r] of [[-31, -50, 1.2, 0.1], [-28.4, -49, 0.9, 0.5], [27, -103, 1.2, 0], [27, -100, 0.9, 0.4], [0, -50, 1, 0.6]] as const) crateBox(x, P.y0, z, s, r);
    b.frame(v3(16, -16, P.z0), pZ, 4.5, 4.5, 1.2, 0.7, 0.5, M.hazard); b.frame(v3(-24, -4.5, P.z1), nZ, 4, 4, 1.2, 0.5, 0.4, M.hazard); b.frame(v3(-4, -4.4, P.z1), nZ, 8, 2.6, 0.4, 0.35, 0.3, S.iron); b.frame(v3(P.x0, -20.6, -62), X, 3, 3, 0.8, 0.4, 0.3, S.rust);
    b.box(v3(-24, -8.8, P.z1 - 3), v3(4.4, 0.15, 3), S.deck, {});
    b.sign(v3(16, -9.6, P.z0 + 0.4), pZ, 7, 0.9, sg(6), S.iron); tube(v3(16, -8.6, P.z0 + 0.6), X, 1.4, S.tube); b.box(v3(-4, 1, P.z0 + 0.3), v3(0.5, 0.25, 0.25), S.red, { faces: 'xXyYZ' }); b.box(v3(P.x1 - 0.3, -3, -76), v3(0.25, 0.25, 0.5), S.red, { faces: 'xyYzZ' });
    tube(v3(-26, 2.7, -60), X, 1.6, S.tube); tube(v3(20, 2.7, -92), X, 1.6, S.tube); tube(v3(-4, 2.7, -76), X, 1.6, null);
    // where the night shift sat, out of sight of everybody
    prop('table', 28.4, P.y0, -55); prop('stool', 28.2, P.y0, -56.2, 1); prop('stool', 28.8, P.y0, -53.9, 2); prop('sidechair', 27.6, P.y0, -54.7, Math.PI / 2); prop('bottle1', 28.5, P.y0 + 0.74, -55.2); prop('bottle4', 28.2, P.y0 + 0.74, -54.8); prop('cup', 28.6, P.y0 + 0.74, -54.8, 1); prop('paper', 28.3, P.y0 + 0.74, -55.1, 0.5); prop('paper', 28.45, P.y0 + 0.75, -54.95, 1.4); prop('stereo', 29.4, P.y0, -57.6, -1.8); prop('poster3', 29.75, P.y0 + 3.4, -55, -Math.PI / 2, { fixed: true }); prop('ashtray', 27.5, P.y0, -56.4); prop('shelf', 29.6, P.y0, -59.4, -Math.PI / 2);
    // control desk under the gallery window
    b.box(v3(-10.5, P.y0 + 0.55, -47.6), v3(3, 0.55, 0.7), S.paint, { faces: 'xXzZ', dens: 2.5 }); b.box(v3(-10.5, P.y0 + 1.13, -47.6), v3(3.1, 0.05, 0.8), S.iron, { dens: 2 }); for (let i = 0; i < 5; i++) b.quad(v3(-12.8 + i * 1.1, P.y0 + 0.7, -48.31), v3(-13.1 + i * 1.1, P.y0 + 0.7, -48.31), v3(-13.1 + i * 1.1, P.y0 + 0.85, -48.31), v3(-12.8 + i * 1.1, P.y0 + 0.85, -48.31), { mat: i === 2 ? S.red : S.sick, collide: false });
    prop('relay', -12.6, P.y0 + 1.18, -47.5, Math.PI); prop('galvano', -11.8, P.y0 + 1.18, -47.4, Math.PI); prop('galvano', -11.3, P.y0 + 1.18, -47.4, Math.PI + 0.2); prop('phone', -9.4, P.y0 + 1.18, -47.5, Math.PI); prop('cup', -8.6, P.y0 + 1.18, -47.7, 1); prop('paper', -10.2, P.y0 + 1.18, -47.8, 3); prop('paper', -10.6, P.y0 + 1.18, -47.6, 3.4); prop('books', -8.1, P.y0 + 1.18, -47.4, 3); prop('banker', -10.9, P.y0 + 1.18, -47.3, Math.PI); prop('stool', -10.4, P.y0, -49, 0.3); prop('stool', -8.2, P.y0, -49.3, 1.3); prop('cabinet', -15.2, P.y0, -46.5, Math.PI); prop('cabinet', -17, P.y0, -46.5, Math.PI);
    for (const [x, z, y] of [[16.4, -70, 0.4], [-9.4, -97, 2], [3.6, -57, 1], [-27, -56, 0], [18, -95, 2.4], [-10, -76, 1.5], [1.5, -80.5, 0.7]] as const) prop('bucket', x, P.y0, z, y); prop('duck', 3.6, P.y0 + 0.2, -57, 0.5);
    for (const [x, z, y] of [[-33.6, -92, Math.PI / 2], [29.6, -89, -Math.PI / 2], [29.6, -48.6, -Math.PI / 2], [8, -46.4, Math.PI]] as const) prop('extinguisher', x, P.y0 + 1.2, z, y);
    prop('cart', 17.2, P.y0, -86, 0.9); prop('cart', -24.6, P.y0, -66.4, 2.4); prop('helmet', -27.4, P.y0 + 5.42, -76.6, 1.2); prop('helmet', 22, P.y0 + 6.62, -55.4, 0.4); prop('trunk', 0.6, P.y0, -101.6, 0.3); prop('trunk', 25.4, P.y0, -100.6, 1.2); prop('bench', 14.8, P.y0, -46.6, Math.PI); prop('bench', 15.8, P.y0, -46.6, Math.PI); prop('umbrellas', 9.4, P.y0, -46.7); prop('hat2', 15, P.y0 + 0.52, -46.6, 0.4); prop('shelfB', 18.6, P.y0, -46.3, Math.PI); prop('shelfC', 20.1, P.y0, -46.3, Math.PI); prop('swimring', -2.8, P.y0 + 0.02, -98.9 + 6, 0.4);
    // old ceiling lamps, each with a switch on a wall somewhere else
    ([[-28, -9, -99, -33.7, -12, -84, nX], [25, -8, -52, 29.7, -12, -66, X], [-10, -4, -56, -15.2, -6.2, -46.3, pZ]] as const).forEach(([x, y, z, sx, sy, sz, d], i) => {
      things.push({ id: 'old' + i, p: v3(x, y, z), shape: { r: 1.15 }, model: 'oldlamp', solid: true }); b.cyl(v3(x, y + 0.9, z), v3(x, P.y1, z), 0.06, 5, M.rubber, { collide: false, dens: 0.6 });
      lamps.push({ id: 'old' + i, p: v3(x, y - 0.6, z), color: [1, 0.72, 0.4], power: 8, range: 26, on: false });
      things.push({ id: 'sw' + i, p: v3(sx, sy, sz), q: Quat.look(d), shape: { r: 0.75 }, model: 'switch', solid: false, glow: 0.4 }); b.sign(add(v3(sx, sy + 1.5, sz), scale(d, 0.15)), scale(d, -1), 2.2, 0.5, sg(12 + i), S.iron);
      pipe([v3(sx, sy + 1.9, sz), v3(sx, 3, sz)], 0.07, M.rubber, 5, false);
    });
    WATCH.forEach((k) => { const p = k.post?.p ?? k.route![0]; things.push({ id: k.id, p: p.clone(), shape: { r: 1.5 }, model: 'lighter', solid: true, glow: 1 }, { id: k.id + 'eye', p: p.clone(), shape: { r: 0.1 }, model: 'eye', solid: false, glow: 1 }); lamps.push({ id: k.id, p: p.clone(), color: [1, 0.93, 0.76], power: 34, range: 40, spot: v3(0, 0, -1), angle: 16, beam: 0.8 }); });
    work('work', v3(2, P.y0, -66), 2.4);
    emitters.push({ kind: 'drip', p: v3(-2, 3, -60) }, { kind: 'drip', p: v3(18, 3, -84) }, { kind: 'drip', p: v3(-28, 3, -90) }, { kind: 'steam', p: v3(18.5, -14, -63), d: v3(0.3, 1, 0), rate: 0.6 }, { kind: 'steam', p: v3(-26.5, -13, -87), d: v3(-0.2, 1, 0.3), rate: 0.6 });
    things.push({ id: 'grate', p: v3(P.x0 + 0.15, -20.6, -62), shape: { h: v3(0.15, 2.95, 2.95) }, model: 'hatch', hp: 24, solid: true });
  }

  /* ------------------------------------------------------------ 3 culvert, the second way */
  b.zone = ZB.culvert;
  const culvert = new Path([v3(P.x0, -20.6, -62), v3(-41, -21.5, -64), v3(-47, -24.5, -78), v3(-46, -26, -98), v3(-40, -23, -114), v3(-30, -20, -122)], nX, X, 2.1);
  zones[ZB.culvert] = { name: 'Culvert', air: 'duct', echo: 'tube', mood: 'dark', dust: 0.024, probe: culvert.at(culvert.len * 0.5).p, exposure: 2, gain: 3 };
  tunnel(b, culvert, { hw: 3, hh: 3, c: 0.8, floor: S.rust, low: S.rust, side: S.con, high: S.con, ceil: S.con, strip: { mat: S.red, every: 15, on: 1, phase: 3 }, rib: { mat: S.iron, every: 5, depth: 0.3, width: 0.4 }, pipes: [{ a: -2.4, b: 1.7, r: 0.22, mat: S.pump }, { a: 2.5, b: 1.2, r: 0.16, mat: S.rust }] });

  for (let i = 0; i < 5; i++) { const a = culvert.at(10 + i * 15), n = cross(a.t, Y).norm().mul(i % 2 ? 1 : -1); bulk(a.p.clone().addS(n, -2.95).addS(Y, 0.6), n, S.tube, 0.45); fill(a.p.clone().addS(n, -2.6).addS(Y, 0.6), Y.clone().mul(0.25), a.t.clone().mul(0.25), n, [9, 14, 15]); }

  /* ------------------------------------------------------------ 4 canteen, the side room */
  b.zone = ZB.mess;
  zones[ZB.mess] = { name: 'Canteen', air: 'station', echo: 'room', mood: 'quiet', dust: 0.02, probe: v3(-19, -18, -122), exposure: 1.5, gain: 3.6 };
  {
    const F = -24.2, T = -15, x0 = -30, x1 = -8, z0 = -131, z1 = -113;
    room(x0, x1, F, T, z0, z1, { wall: S.cream, floor: M.checker, ceil: S.con }, { w: [{ u: z1 + 122, v: -20 - F, hw: 3, hh: 3, c: 0.8 }], n: [{ u: 14, v: -20 - F, hw: 3.4, hh: 3.4, c: 1 }] });
    b.frame(v3(x0, -20, -122), X, 3, 3, 0.8, 0.35, 0.3, S.iron); b.frame(v3(-16, -20, z0), pZ, 3.4, 3.4, 1, 0.4, 0.3, S.iron);
    // one table laid for nine
    b.box(v3(-14, F + 0.95, -121), v3(1.2, 0.07, 5), M.wood, { dens: 5 }); for (const z of [-125.4, -121, -116.6]) b.box(v3(-14, F + 0.44, z), v3(0.9, 0.44, 0.08), S.iron, { faces: 'xXzZ' });
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const z = -124.6 + i * 2.4; prop('sidechair', -14 + s * 2, F, z, s > 0 ? -Math.PI / 2 : Math.PI / 2); prop('coupe', -14 + s * 0.75, F + 1.02, z - 0.3); prop('cloche', -14 + s * 0.7, F + 1.02, z + 0.15); }
    prop('sidechair', -14, F, -114.8, Math.PI); counter('dayC', v3(-23, -18.4, z1 - 0.12), nZ); hood(v3(-23, -15.9, z1), nZ, S.bulb, 0.8); prop('bottle1', -14, F + 1.02, -120.2); prop('bottle3', -13.8, F + 1.02, -122.6); prop('tablelamp', -14, F + 1.02, -118.6); prop('cake', -14, F + 1.02, -121.4);
    for (const z of [-128.6, -116.2]) prop('counter', -28.8, F, z, Math.PI / 2, { fixed: true }); prop('espresso', -28.9, F + 1.12, -128.6, Math.PI / 2); things.push({ id: 'vend', p: v3(-10, F, -130.2), shape: { h: v3(0.55, 2, 0.5) }, model: 'vending', solid: true, glow: 0.07 }); lamps.push({ id: 'vend', p: v3(-10, F + 1.5, -128.7), color: [0.62, 0.9, 1], power: 0.42, range: 10, on: false }); prop('cabinet', -24, F, -113.5, Math.PI); prop('shelfB', -22, F, -113.4, Math.PI); prop('gramophone', -27.4, F, -114.4, 2.4); prop('clock', -19, F + 7, -113.2, Math.PI, { fixed: true }); prop('poster3', -8.1, F + 4.5, -118, -Math.PI / 2, { fixed: true }); prop('poster1', -8.1, F + 4.5, -126, -Math.PI / 2, { fixed: true }); prop('duck', -28.8, F + 1.12, -116.4, 1); prop('register', -28.7, F + 1.12, -115.6, Math.PI / 2); for (let i = 0; i < 9; i++) prop('cup', -29.1 + (i % 3) * 0.17, F + 1.12, -127.6 + Math.floor(i / 3) * 0.18, i); for (const z of [-127.4, -124.4]) prop('wallshelf', -29.9, F + 2.6, z, Math.PI / 2, { fixed: true }); for (let i = 0; i < 5; i++) prop(['bottle1', 'clay', 'bottle3', 'ewer', 'bottle2'][i], -29.75, F + 2.72, -128 + i * 0.32, i); prop('menu', -26.2, F, -126.4, 1.2); prop('sofa', -9, F, -124.6 + 10.4, -Math.PI / 2 - 0.2); prop('longcase', -8.4, F, -121.8, -Math.PI / 2); prop('pot', -28.8, F, -130, 0); prop('stool', -27.2, F, -129, 1); prop('stool', -27.2, F, -128, 1); prop('ashtray', -10.2, F, -113.8); prop('hatstand', -24.6, F, -130.4); prop('books', -9.6, F, -115.8, 0.8); prop('rug', -14, F + 0.01, -121, Math.PI / 2, { s: 1.7 });
    b.sign(v3(-23, -17, z1 - 0.35), nZ, 8, 0.75, sg(3), S.iron); b.sign(v3(-16, -15.75, z0 + 0.3), pZ, 5, 0.55, sg(7), S.iron);
    tube(v3(-14, T - 0.3, -121), pZ, 1.4, S.bulb); tube(v3(-24, T - 0.3, -121), pZ, 1.4, null);
    fill(v3(-19, T - 0.4, -122), v3(9, 0, 0), v3(0, 0, 7), v3(0, -1, 0), [0.017, 0.013, 0.0085]);
    lamps.push({ id: 'table', p: v3(-14, F + 2.6, -118.8), color: [1, 0.75, 0.45], power: 2.5, range: 9, flicker: 0.1 });
    hums.push({ what: 'clock', p: v3(-19, F + 7, -113.2) });
  }
  const back = new Path([v3(-16, -20, -131), v3(-13.4, -18.6, -141.6), v3(-4, -16, -146)], nZ, X, 2);
  tunnel(b, back, { hw: 3.4, hh: 3.4, c: 1, floor: S.deck, low: S.paint, side: S.cream, high: S.cream, ceil: S.con, strip: { mat: S.tube, every: 6, on: 1, phase: 3 } });

  /* ------------------------------------------------------------ 5 laboratory */
  b.zone = ZB.lab;
  zones[ZB.lab] = { name: 'Laboratory', air: 'station', echo: 'dome', mood: 'quiet', dust: 0.016, probe: v3(24, -14, -138), exposure: 1.35, gain: 1.5 };
  const L = AT.lab, LR = 20, LS = 2 * LR * Math.tan(Math.PI / 12), Ly = -26;
  tunnel(b, new Path([v3(16, -16, P.z0), v3(16, -16, L.z + LR)], nZ, nZ, 2), { ...corridor, strip: { mat: S.tube, every: 5, on: 1, phase: 2 }, rib: { mat: S.iron, every: 3, depth: 0.3, width: 0.5 } });
  {
    const ports: Record<number, Omit<Hole, 'u' | 'v'>> = { 0: { hw: 4.5, hh: 4.5, c: 1.2 }, 6: { hw: 3.8, hh: 4, c: 1.2 }, 9: { hw: 3.4, hh: 3.4, c: 1 } };
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6, d = v3(Math.sin(a), 0, Math.cos(a)), u = cross(Y, d).mul(-1), o = add(add(L, scale(d, LR)), v3(0, Ly - L.y, 0)).addS(u, -LS / 2), H = ports[k];
      b.wall(o, u, Y, LS, 19, H ? { u: LS / 2, v: L.y - Ly, ...H } : null, { mat: S.cream });
      const c = add(add(L, scale(d, LR)), v3(0, 0, 0)), q = Quat.look(d);
      if (H) b.frame(c, scale(d, -1), H.hw, H.hh, H.c, 0.5, 0.4, S.iron);
      else {
        // ice cores: glass tubes, lit from below
        b.push(c, q);
        for (const x of [-3, 0, 3]) {
          b.lathe(v3(x, -10, 2.2), [[1, 0], [1, 0.9], [0.86, 1]], 16, [S.iron, S.iron], { dens: 2 }); b.lathe(v3(x, -10, 2.2), [[0.86, 1], [0.05, 1]], 16, S.core, { flat: true, dens: 2 });
          b.lathe(v3(x, -9, 2.2), [[0.86, 0], [0.86, 9]], 16, M.glass, { occlude: false, dens: 1 }); b.lathe(v3(x, 0, 2.2), [[0.86, 0], [1, 0.1], [1, 0.8], [0.1, 1]], 16, S.iron, { dens: 2 });
          b.cyl(v3(x, 1, 2.2), v3(x, 5.5, 2.2), 0.14, 6, S.iron, { collide: false, dens: 1 });
          things.push({ id: `core${k}_${x}`, p: b.w(v3(x, -4.7, 2.2)), q: b.q.clone(), shape: { r: 0.8 }, model: 'icecore' + ((k + x + 9) % 3), solid: false, glow: 1 });
        }
        b.box(v3(0, 5.6, 1.4), v3(4.9, 0.2, 1.4), S.iron, { dens: 1.5 }); b.box(v3(0, -10, 1.1), v3(5, 0.4, 1.1), S.paint, { faces: 'xXYZ', dens: 2 });
        b.pop();
      }
      const e = a + Math.PI / 12, cd = v3(Math.sin(e), 0, Math.cos(e)); b.push(add(add(L, scale(cd, LR / Math.cos(Math.PI / 12) - 0.35)), v3(0, 0, 0)), Quat.look(cd)); b.box(v3(0, -1, 0), v3(0.6, 9, 0.6), S.con, { faces: 'xXZ' }); b.pop();
    }
    const fr = LR / Math.cos(Math.PI / 12) + 0.1, C = v3(L.x, 0, L.z);
    b.lathe(C, [[fr, Ly], [9, Ly]], 36, M.checker, { flat: true }); b.lathe(C, [[9, Ly], [9, Ly + 0.5], [0.05, Ly + 0.5]], 36, [M.hazard, S.iron], { dens: 2.6 });
    const dome: [number, number][] = [[0.05, 1.5], [8, 0.4], [14.5, -2.6], [18.6, -5.6], [fr, -8]]; b.lathe(C, dome, 36, [S.iron, S.con, S.con, S.con]);
    for (let k = 0; k < 12; k++) { const a = ((k + 0.5) / 12) * TAU, d = v3(Math.sin(a), 0, Math.cos(a)); for (let i = 1; i < 4; i++) b.cyl(add(C, add(scale(d, dome[i][0] - 0.2), v3(0, dome[i][1], 0))), add(C, add(scale(d, dome[i + 1][0] - 0.3), v3(0, dome[i + 1][1], 0))), 0.35, 6, S.iron, { dens: 1 }); }
    b.lathe(C, [[6.3, 0.6], [6.3, -0.2], [6.6, -0.1], [6.6, 0.6]], 36, [S.iron, S.tube, S.iron], { dens: 1.5 });
    // plinth of the station model, desks and shelves around it
    b.lathe(C, [[4.4, Ly + 0.5], [4.4, Ly + 1.6], [4.7, Ly + 1.7], [4.7, Ly + 1.9], [0.05, Ly + 1.9]], 32, [M.wood, S.iron, S.iron, S.paint], { dens: 3 });
    things.push({ id: 'model', p: v3(L.x, Ly + 1.9, L.z), shape: { r: 4 }, model: 'station', solid: false }, { id: 'glassbox', p: v3(L.x, Ly + 7.4, L.z), shape: { h: v3(2.9, 5.6, 2.9) }, solid: true }); for (let i = 0; i < 5; i++) things.push({ id: 'floor' + i, p: v3(L.x, Ly + 10.4 - i * 1.55, L.z), shape: { r: 1.5 }, model: 'floor' + i, solid: true, glow: 0, data: { lit: false } });
    for (const [k, m] of [[1.45, 'typewriter'], [2.5, 'globe'], [4.4, 'stereo'], [5.2, 'galvano'], [0.72, 'jaw'], [2.02, 'relay'], [3.75, 'puffer'], [5.75, 'crab']] as const) { const d = v3(Math.sin(k), 0, Math.cos(k)), p = add(C, scale(d, 13)); b.push(v3(p.x, Ly, p.z), Quat.look(d)); b.box(v3(0, 1, 0), v3(2, 0.07, 0.9), M.wood, { dens: 3 }); for (const s of [-1, 1]) b.box(v3(s * 1.7, 0.47, 0), v3(0.25, 0.47, 0.8), S.iron, { faces: 'xXzZ', dens: 2 }); b.pop(); prop(m, p.x, m === 'globe' ? Ly : Ly + 1.07, p.z + (m === 'globe' ? 2.2 : 0), k); prop('paper', p.x + 0.7, Ly + 1.07, p.z, k); prop('banker', p.x - 0.9, Ly + 1.07, p.z, k); const s = add(p, scale(d, -1.7)); prop('stool', s.x, Ly, s.z, k); const side = cross(Y, d), j = Math.round(k * 10); prop(['ammonite', 'fossil', 'spiral', 'tooth', 'comb'][j % 5], p.x + side.x * 1.3, Ly + 1.07, p.z + side.z * 1.3, k + 1); prop(['cup', 'books', 'burner', 'clay'][j % 4], p.x - side.x * 1.4, Ly + 1.07, p.z - side.z * 1.4, k + 2); }
    b.sign(v3(16, -10.2, L.z - LR + 0.35), pZ, 5, 0.7, sg(9), S.iron); b.sign(v3(16, -10.4, L.z + LR - 0.35), nZ, 9, 0.8, sg(0), S.iron);
    for (const k of [1, 4, 7, 10]) { const a = (k * Math.PI) / 6, d = v3(Math.sin(a), 0, Math.cos(a)); b.sign(add(add(L, scale(d, LR - 0.35)), v3(0, 6.9, 0)), scale(d, -1), 6, 0.55, sg(8), S.iron); }
    fill(v3(L.x, -5, L.z), v3(8, 0, 0), v3(0, 0, 8), v3(0, -1, 0), [0.012, 0.03, 0.036]);
    for (const [k, m] of [[0.35, 'shelfB'], [2.8, 'shelfC'], [3.48, 'shelf'], [5.93, 'shelfB'], [4.4, 'cabinet'], [5.02, 'cabinet']] as const) { const d = v3(Math.sin(k), 0, Math.cos(k)), q = add(C, scale(d, 18.9)); prop(m, q.x, Ly, q.z, k + Math.PI); } prop('extinguisher', 22.6, Ly + 1.2, L.z - 18.6, 0); prop('hatstand', 8.4, Ly, L.z + 16.6); prop('cart', 26.6, Ly, L.z + 3, 1.1); prop('bench', 21.4, Ly, L.z + 17.4, Math.PI);
    // slide projector and screen: five pictures of the nine who worked here
    { const d = v3(-0.803, 0, -0.596).norm(), eye = add(C, add(scale(d, 7.6), v3(0, Ly + 1.55, 0))), cloth = add(C, add(scale(d, 15.9), v3(0, Ly + 3.35, 0))), face = Quat.look(d);
      things.push({ id: 'slides', p: eye, q: face, shape: { r: 0.9 }, model: 'slide-projector', solid: true, glow: 0.07 }, { id: 'screen', p: cloth, q: face, shape: { h: v3(3.4, 2.6, 0.12) }, model: 'slide-screen', solid: true });
      for (let i = 0; i < SLIDES; i++) things.push({ id: 'slide' + i, p: add(cloth, scale(d, -0.03)), q: face, shape: { r: 0.1 }, model: 'slide' + i, solid: false, glow: 0 });
      lamps.push({ id: 'slides', p: eye.clone().addS(d, 0.1), color: [1, 0.84, 0.58], power: 9, range: 13, on: false, spot: sub(cloth, eye).norm(), angle: 21, beam: 0.55 }); }
    lamps.push({ id: 'labA', p: v3(L.x, -6, L.z), color: [0.45, 0.85, 1], power: 3, range: 18, spot: v3(0, -1, 0), angle: 30 });
  }

  /* ------------------------------------------------------------ 6 the shaft */
  b.zone = ZB.well;
  zones[ZB.well] = { name: 'Shaft 1', air: 'shaft', echo: 'dome', mood: 'dark', dust: 0.028, probe: v3(28, -46, -190), exposure: 1.8, gain: 3.4 };
  const WC = AT.well, WR = 28, N = 20, WS = 2 * WR * Math.tan(Math.PI / N), Wy = -92;
  tunnel(b, new Path([v3(16, -16, L.z - LR), v3(16, -16, WC.z + WR)], nZ, nZ, 2), { hw: 3.8, hh: 4, c: 1.2, floor: S.deck, low: S.paint, side: S.cream, high: S.cream, ceil: S.con });
  {
    const dir = (deg: number) => { const a = (deg * Math.PI) / 180; return v3(Math.sin(a), 0, Math.cos(a)); };
    for (let k = 0; k < N; k++) {
      const d = dir(k * 18), u = cross(Y, d).mul(-1), o = add(WC, scale(d, WR)).addS(u, -WS / 2);
      for (const [y0, y1] of [[Wy, -70], [-70, -48], [-48, -26], [-26, -6], [-6, 2]]) {
        const h: Hole | null = k === 0 && y0 === -26 ? { u: WS / 2, v: 10, hw: 3.8, hh: 4, c: 1.2 } : k === 10 && y0 === Wy ? { u: WS / 2, v: 12, hw: 3.8, hh: 3.8, c: 1.2 } : null;
        b.wall(add(o, v3(0, y0, 0)), u, Y, WS, y1 - y0, h, { mat: y0 > -30 ? S.con : k % 2 ? S.con : S.rust, dens: 2.4 });
      }
    }
    const fr = WR / Math.cos(Math.PI / N) + 0.1; b.lathe(WC, [[fr, Wy], [0.05, Wy]], 40, S.con, { flat: true, dens: 1.5 }); b.lathe(WC, [[0.05, 2], [fr, 2]], 40, S.con, { flat: true, dens: 1.5 });
    // ten ribs like steel beams: the wide flange throws the shadow, holes in the web lead to the next one
    const levels = [-27, -41, -55, -69], FL = 3.8, FR = 20.6;
    for (let j = 0; j < 10; j++) {
      const deg = j * 36 - 9, d = dir(deg), t = cross(Y, d).mul(-1);
      for (const [y0, y1] of [[Wy, -69], [-69, -55], [-55, -41], [-41, -27], [-27, 2]] as const) {
        const hole = { u: (WR - FR) / 2 + 0.1, v: y0 === Wy ? 13 : 7, hw: 2.7, hh: 2.7, c: 0.8 };
        const o = (s: number) => add(add(WC, scale(d, s > 0 ? FR : WR + 0.2)), v3(0, y0, 0)).addS(t, s * 0.5);
        // from the left and from the right
        b.wall(o(1), d, Y, WR + 0.2 - FR, y1 - y0, { ...hole, u: hole.u }, { mat: S.beam, dens: 2 }); b.wall(o(-1), scale(d, -1), Y, WR + 0.2 - FR, y1 - y0, { ...hole, u: WR + 0.2 - FR - hole.u }, { mat: S.beam, dens: 2 });
        const m = add(add(WC, scale(d, FR + hole.u)), v3(0, y0 + hole.v, 0)); shaftWays.push(new Path([m.clone().addS(t, -5), m.clone().addS(t, 5)], t, t, 2)); tunnel(b, new Path([m.clone().addS(t, -0.5), m.clone().addS(t, 0.5)], t, t, 1), { hw: 2.7, hh: 2.7, c: 0.8, floor: M.hazard, low: M.hazard, side: M.hazard, high: M.hazard, ceil: M.hazard });
        const yl = y0 === Wy ? -79 : (y0 + y1) / 2; for (const s of [-1, 1]) { const q = add(add(WC, scale(d, 27.2)), v3(0, 0, 0)).addS(t, s * 0.58); strip(add(q, v3(0, yl - 4, 0)), add(q, v3(0, yl + 4, 0)), scale(t, s), j === 5 ? S.sick : S.tube, 0.07); }
        b.push(add(WC, scale(d, FR)), Quat.look(d)); b.box(v3(0, (y0 + y1) / 2, 0), v3(FL, (y1 - y0) / 2, 0.3), S.plate, { faces: 'xXzZ', dens: 2 }); b.pop();
      }
    }
    // landings between the ribs, each with other gaps, and safety nets in the middle: one sees all the way down but has to fly around
    const gaps: number[][] = [[5], [0], [4, 6], [0]];
    levels.forEach((y, n) => {
      for (let j = 0; j < 10; j++) if (!gaps[n].includes(j)) {
        const a0 = ((j * 36 - 9) * Math.PI) / 180, a1 = ((j * 36 + 27) * Math.PI) / 180;
        b.lathe(WC, [[WR + 0.4, y], [FR - 0.4, y], [FR - 0.4, y - 0.5], [WR + 0.4, y - 0.5]], 4, [S.deck, S.iron, S.con], { a0, a1, dens: 2 });
      } else {
        const m = add(WC, add(scale(dir(j * 36 + 9), 24.6), v3(0, y, 0))); shaftWays.push(new Path([add(m, v3(0, 6, 0)), add(m, v3(0, -6, 0))], v3(0, -1, 0), v3(0, -1, 0), 2));
        const a0 = ((j * 36 - 9) * Math.PI) / 180, a1 = ((j * 36 + 27) * Math.PI) / 180; b.lathe(WC, [[FR + 0.1, y], [FR - 0.4, y], [FR - 0.4, y - 0.5], [FR + 0.1, y - 0.5], [FR + 0.1, y]], 4, [M.hazard, S.iron, M.hazard, S.iron], { a0, a1, dens: 2 });
      }
      // the net: thin wires to look at, and a plane nobody sees that catches the ship
      for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU, e = ((i + 1) / 20) * TAU, q = (r: number, t: number, h: number) => add(WC, v3(Math.sin(t) * r, y - 0.2 + h, Math.cos(t) * r)); const o = { mat: S.clear, occlude: false, dens: 0.2, uvScale: 1e-5 }; b.quad(q(FR - 0.3, a, 0), q(FR - 0.3, e, 0), q(3, e, 0), q(3, a, 0), o); b.quad(q(3, a, -0.1), q(3, e, -0.1), q(FR - 0.3, e, -0.1), q(FR - 0.3, a, -0.1), o); }
      for (let k = -9; k <= 9; k++) { const c = k * 2.1, l = Math.sqrt(Math.max(0, (FR - 0.3) ** 2 - c * c)); for (const along of [X, pZ]) b.box(add(WC, add(scale(along === X ? pZ : X, c), v3(0, y - 0.15, 0))), along === X ? v3(l, 0.035, 0.035) : v3(0.035, 0.035, l), S.iron, { faces: along === X ? 'yYzZ' : 'xXyY', collide: false, occlude: false, dens: 0.25 }); }
    });
    // work lamps on three landings, far from the next gap: whoever lights one sends the patrol there
    for (const [n, j, y] of [[0, 7, -41], [1, 9, -55], [2, 3, -69]] as const) { const d = dir(j * 36 + 9); work('deck' + n, add(add(WC, scale(d, 24.4)), v3(0, y, 0)), Math.atan2(-d.x, -d.z)); }
    // central column with two lantern rooms
    const lan = [-34, -62];
    b.lathe(WC, [[3, Wy], [3, lan[1] - 3], [3.8, lan[1] - 2.6], [3.8, lan[1] - 2.2]], 20, [S.col, S.iron, M.hazard], { dens: 1.6 }); b.lathe(WC, [[3.8, lan[1] + 2.2], [3.8, lan[1] + 2.6], [3, lan[1] + 3], [3, lan[0] - 3], [3.8, lan[0] - 2.6], [3.8, lan[0] - 2.2]], 20, [M.hazard, S.iron, S.col, S.iron, M.hazard], { dens: 1.6 }); b.lathe(WC, [[3.8, lan[0] + 2.2], [3.8, lan[0] + 2.6], [3, lan[0] + 3], [3, 2]], 20, [M.hazard, S.iron, S.col], { dens: 1.6 });
    for (const y of lan) { b.lathe(WC, [[3.8, y - 2.2], [0.05, y - 2.2]], 20, S.iron, { flat: true, dens: 1.6 }); b.lathe(WC, [[0.05, y + 2.2], [3.8, y + 2.2]], 20, S.iron, { flat: true, dens: 1.6 }); b.lathe(WC, [[3.7, y - 2.2], [3.7, y + 2.2]], 20, M.glass, { occlude: false, dens: 1 }); for (let i = 0; i < 10; i++) { const p = add(WC, scale(dir(i * 36), 3.75)); b.cyl(add(p, v3(0, y - 2.2, 0)), add(p, v3(0, y + 2.2, 0)), 0.08, 5, S.iron, { collide: false, dens: 1 }); } }
    lan.forEach((y, i) => { things.push({ id: 'lens' + i, p: v3(WC.x, y, WC.z), shape: { r: 1.6 }, model: 'lighthouse-lens', solid: false, glow: 1 }); lamps.push({ id: 'beam' + i, p: v3(WC.x, y, WC.z), color: [1, 0.94, 0.78], power: 60, range: 44, spot: v3(0, 0, 1), angle: 13, cast: i === 0, beam: 1 }); });
    // deep blue from the middle: the beams stand dark against it, what lies behind them stays in the shade
    fill(add(WC, v3(0, 1.4, 0)), v3(18, 0, 0), v3(0, 0, 18), v3(0, -1, 0), [0.0563, 0.1197, 0.2323]);
    for (const y of [-14, -26, -43, -52, -76]) for (let i = 0; i < 5; i++) { const d = dir(i * 72 + 18); fill(add(add(WC, scale(d, 4.4)), v3(0, y, 0)), scale(cross(Y, d), 2.4), v3(0, 5, 0), d, [0.2112, 0.4752, 0.88]); }
    for (const [j, y] of [[0, -12], [2, -12], [5, -12], [8, -12], [1, -33], [4, -33], [7, -33], [9, -33], [0, -47], [3, -47], [6, -47], [8, -47], [2, -61], [5, -61], [7, -61], [9, -61], [1, -78], [3, -78], [6, -78], [8, -78]] as const) { const d = dir(j * 36 + 9); hood(add(add(WC, scale(d, 27.8)), v3(0, y, 0)), scale(d, -1), (j * 3 + y) % 4 === 0 ? S.sick : S.tube, 1.4); }
    for (const [j, y, ms] of [[1, -27, ['bench', 'bucket', 'extinguisher']], [3, -27, ['cart', 'trunk', 'bucket']], [7, -27, ['table', 'stool', 'cup']], [2, -41, ['trunk', 'case1', 'helmet']], [6, -41, ['bench', 'torch', 'bottle3']], [9, -41, ['shelfB', 'bucket', 'stool']], [1, -55, ['sidechair', 'paper', 'stereo']], [5, -55, ['trunk', 'bucket', 'case4']], [8, -55, ['bench', 'umbrellas', 'hat3']], [2, -69, ['cabinet', 'bucket', 'stool']], [5, -69, ['cart', 'extinguisher', 'helmet']], [7, -69, ['bench', 'case2', 'duck']]] as [number, number, string[]][]) ms.forEach((m, i) => { const a = j * 36 - 1 + i * 7, q = add(WC, scale(dir(a), 26.4)); prop(m, q.x, y, q.z, (a * Math.PI) / 180 + Math.PI + (i - 1) * 0.3); });
    // struts from the column to the wall, pipes down the wall, sparse lamps
    for (const [y, a] of [[-20, 40], [-20, 220], [-48, 100], [-48, 280], [-76, 10], [-76, 190]] as const) { const d = dir(a); b.cyl(add(add(WC, scale(d, 2.9)), v3(0, y, 0)), add(add(WC, scale(d, 20.4)), v3(0, y + 2, 0)), 0.45, 8, S.iron, { dens: 1.4 }); }
    for (const a of [18, 126, 234, 306]) { const p = add(WC, scale(dir(a), 27.2)); pipe([add(p, v3(0, Wy, 0)), add(p, v3(0, 2, 0))], 0.3, S.pump, 8); }
    for (const [a, y, m] of [[0, -11, S.tube], [90, -34, S.red], [180, -74.2, S.tube], [270, -48, S.red], [162, -17, S.tube], [342, -62, S.red], [54, -48, S.tube], [234, -84, S.red]] as const) { const d = dir(a); b.push(add(add(WC, scale(d, 27.7)), v3(0, y, 0)), Quat.look(d)); b.box(v3(0, 0, 0), v3(1, 0.16, 0.2), S.iron, { faces: 'xXyYZ', dens: 1.4 }); b.quad(v3(-0.85, -0.11, 0.22), v3(0.85, -0.11, 0.22), v3(0.85, 0.11, 0.22), v3(-0.85, 0.11, 0.22), { mat: m, collide: false }); b.pop(); }
    b.frame(add(WC, v3(0, -16, WR)), nZ, 3.8, 4, 1.2, 0.5, 0.4, S.iron); b.frame(add(WC, v3(0, -80, -WR)), pZ, 3.8, 3.8, 1.2, 0.5, 0.4, S.iron);
    b.sign(add(WC, v3(0, -74.8, -WR + 0.4)), pZ, 6, 0.65, sg(1), S.iron);
    emitters.push({ kind: 'drip', p: v3(20, 1.5, -190) }, { kind: 'drip', p: v3(4, 1.5, -206) }, { kind: 'drip', p: v3(28, 1.5, -212) }); hums.push({ what: 'lens', p: v3(16, -34, -200) }, { what: 'lens', p: v3(16, -62, -200) });
  }

  /* ------------------------------------------------------------ 7 the last door */
  b.zone = ZB.lock;
  zones[ZB.lock] = { name: 'Vault access', air: 'station', echo: 'room', mood: 'quiet', dust: 0.022, probe: v3(18, -74, -252), exposure: 1.6, gain: 4.2 };
  const stairs = new Path([v3(16, -80, WC.z - WR), v3(16, -79.6, -232), v3(16, -76.5, -239), v3(16, -76, -243)], nZ, nZ, 1.6);
  tunnel(b, stairs, { hw: 3.8, hh: 3.8, c: 1.2, floor: S.con, low: S.paint, side: S.cream, high: S.cream, ceil: S.con });
  for (let i = 0; i < 9; i++) { const z = -231.6 - i * 0.95, y = -83.4 + i * 0.46; b.box(v3(16, y, z), v3(2.6, 0.24, 0.52), S.con, { faces: 'xXYZ', dens: 2 }); }
  {
    room(5, 27, -82, -67, -264, -243, { wall: S.con, floor: S.deck, ceil: S.con }, { s: [{ u: 11, v: 6, hw: 3.8, hh: 3.8, c: 1.2 }], n: [{ u: 11, v: 6, hw: 5, hh: 5, c: 1 }] });
    for (const [c, h] of [[v3(5.1, -80, -253.5), v3(0.1, 2, 10.5)], [v3(26.9, -80, -253.5), v3(0.1, 2, 10.5)]] as const) b.box(c, h, S.paint, { faces: 'xXY', dens: 2 });
    b.frame(v3(16, -76, -264), pZ, 5, 5, 1, 0.9, 0.8, M.hazard); b.frame(v3(16, -76, -243), nZ, 3.8, 3.8, 1.2, 0.5, 0.3, S.iron);
    b.sign(v3(16, -69, -263.6), pZ, 10, 1, sg(1), S.iron); b.sign(v3(5.35, -73, -259.6), X, 4.6, 0.5, sg(11), S.iron);
    // guides of the lifting gate
    for (const s of [-1, 1]) { b.box(v3(16 + s * 6.6, -74.5, -263.4), v3(0.35, 7.4, 0.5), S.iron, { faces: 'xXZ', dens: 2 }); b.cyl(v3(16 + s * 7.6, -82, -262.8), v3(16 + s * 7.6, -67, -262.8), 0.22, 8, M.brass, { dens: 1.4 }); }
    foot(v3(27, -81.5, -264), v3(27, -81.5, -243), nX, S.tube, 3, 3.5, 0); foot(v3(5, -81.5, -243), v3(5, -81.5, -264), X, S.tube, 3, 3.5, 0); foot(v3(5, -67.5, -264), v3(27, -67.5, -264), pZ, S.sick, 3, 4, 0);
    // lever stand
    b.box(v3(6.2, -79.6, -259.6), v3(0.9, 2.3, 2.2), S.iron, { faces: 'XzZY', dens: 3 }); tube(v3(6.4, -72, -259.6), pZ, 1.3, S.bulb);
    fill(v3(16, -67.8, -253.5), v3(9, 0, 0), v3(0, 0, 9), v3(0, -1, 0), [0.0188, 0.0158, 0.0138]);
    b.box(v3(16, -67.4, -253), v3(1.2, 0.15, 0.4), S.iron, {}); b.box(v3(26.7, -70, -247), v3(0.2, 0.25, 0.45), S.red, { faces: 'xyYzZ' });
    things.push({ id: 'gate', p: AT.gate.clone(), shape: { h: v3(5.2, 5.2, 0.5) }, model: 'gate', solid: true, data: { open: 0 } }, { id: 'lever', p: AT.lever.clone(), q: Quat.look(nX), shape: { r: 1 }, model: 'lever', solid: false }, { id: 'socket', p: AT.socket.clone(), q: Quat.look(nX), shape: { r: 0.7 }, model: 'socket', solid: false, glow: 1 }, { id: 'face', p: AT.socket.clone(), q: Quat.axis(0, 1, 0, Math.PI / 2), shape: { r: 0.4 }, model: 'face-brave', scale: 1.5, solid: false, visible: false, glow: 1 }, { id: 'box', p: AT.socket.clone(), q: Quat.axis(0, 1, 0, Math.PI / 2), shape: { r: 0.4 }, model: 'biscuit', scale: 1.5, solid: false, visible: false, glow: 1 });
    lamps.push({ id: 'lever', p: v3(8.4, -72.6, -259.6), color: [1, 0.8, 0.5], power: 3, range: 12 }, { id: 'biscuit', p: v3(9.6, -75.4, -258), color: [0.4, 1, 0.55], power: 1.5, range: 8, on: false });
    for (const [x, z, s, r] of [[24.8, -245.4, 1, 0.2], [24.6, -247.8, 0.7, 0.7], [25, -261.6, 0.9, 0.1]] as const) crateBox(x, -82, z, s, r);
    prop('sidechair', 8.6, -82, -261.6, -Math.PI / 2 - 0.2); prop('cup', 7.8, -81.98, -262.2, 1); prop('books', 8, -82, -262.7, 0.4); prop('books', 8, -81.8, -262.7, 1.3); prop('books', 8.05, -81.6, -262.7, 0.2); prop('paper', 9.3, -81.98, -260.9, 2); prop('bottle2', 7.6, -82, -261.3); prop('bottle4', 7.4, -82, -261.7); prop('hat3', 8.6, -81.42, -261.6, 0.2); prop('cabinet', 5.5, -82, -252, Math.PI / 2); prop('cabinet', 5.5, -82, -250.2, Math.PI / 2); prop('bench', 26.4, -82, -254, -Math.PI / 2); prop('bench', 26.4, -82, -255.2, -Math.PI / 2); prop('helmet', 26.3, -81.48, -255.2, -1.2); prop('bucket', 13, -82, -248, 0); prop('cart', 23.4, -82, -259.8, 2.6);
    prop('extinguisher', 20.6, -80.8, -243.4, Math.PI); prop('hat1', 25, -80, -261.6, 0.4);
  }

  /* ------------------------------------------------------------ 8 behind the door: bare tunnel, hotel carpet */
  b.zone = ZB.runner;
  zones[ZB.runner] = { name: 'Behind the door', air: 'none', echo: 'tube', mood: 'none', dust: 0.018, probe: v3(16, -76, -289), exposure: 1.5, gain: 5 };
  tunnel(b, new Path([v3(16, -76, -264), v3(16, -76, -278)], nZ, nZ, 2), { hw: 5, hh: 5, c: 1, floor: S.con, low: S.iron, side: S.iron, high: S.iron, ceil: S.iron });
  const FK = { hw: 4, hh: 3.8, c: 1 };
  room(4, 28, -82, -69, -300, -278, { wall: S.con, floor: S.con, ceil: S.con }, { s: [{ u: 12, v: 6, hw: 5, hh: 5, c: 1 }], e: [{ u: 11, v: 6, ...FK }], w: [{ u: 11, v: 6, ...FK }] });
  b.box(v3(16, -69.4, -278.4), v3(0.6, 0.12, 0.3), S.tube, { faces: 'xXyZz' }); b.box(v3(16, -72, -299.8), v3(0.4, 0.25, 0.2), S.red, { faces: 'xXyYZ' });
  for (const [x, z, s, r] of [[7, -297, 1.1, 0.2], [6.6, -294, 0.8, 0.5], [25.6, -298, 0.9, 0.1]] as const) crateBox(x, -82, z, s, r);
  foot(v3(4, -81.5, -300), v3(28, -81.5, -300), pZ, S.tube, 3, 4, 0); foot(v3(28, -81.5, -278), v3(21.5, -81.5, -278), nZ, S.tube, 3, 4, 0); foot(v3(10.5, -81.5, -278), v3(4, -81.5, -278), nZ, S.tube, 3, 4, 0);
  fill(v3(16, -69.8, -289), v3(10, 0, 0), v3(0, 0, 9), v3(0, -1, 0), [0.0924, 0.1214, 0.1518]);
  bulk(v3(28, -73, -297), nX, S.tube, 0.7); bulk(v3(4, -73, -281), X, S.tube, 0.7);
  // the wrong way: 25 m to a wall of rubble
  const dead = new Path([v3(4, -76, -289), v3(-8, -76.6, -291), v3(-18, -78, -299)], nX, v3(-0.75, -0.1, -0.65).norm(), 2.2);
  tunnel(b, dead, { ...FK, floor: S.con, low: S.con, side: S.con, high: S.con, ceil: S.con, rib: { mat: S.rust, every: 4, depth: 0.3, width: 0.5 } });
  { const e = dead.pts[dead.pts.length - 1], t = dead.tan[dead.tan.length - 1], r = cross(t, Y).norm(), u = cross(r, t); b.poly(e, r, u, oct(FK.hw, FK.hh, FK.c), { mat: S.rust }); for (let i = 0; i < 16; i++) { const s = rng.range(0.6, 1.5); b.box(add(e, scale(t, -rng.range(0.3, 3.6))).addS(r, rng.range(-3.2, 3.2)).addS(u, -3.4 + rng.range(0, 2.4)), v3(s, s * 0.7, s), S.con, { q: Quat.axis(rng.next(), rng.next(), rng.next(), rng.range(0, 2)).norm(), dens: 2 }); } }
  const way = new Path([v3(28, -76, -289), v3(44, -77, -294), v3(54, -79, -312), v3(52, -82, -338), v3(38, -85, -356), v3(28, -88, -378), v3(34, -91, -404), v3(48, -93, -424), v3(50, -95, -450), v3(40, -96, -474), v3(38, -96, -500)], X, nZ, 2.2);
  {
    // from raw concrete to a hotel corridor, step by step
    const n = way.pts.length - 1, A = Math.round(n * 0.4), B = Math.round(n * 0.7);
    tunnel(b, cut(way, 0, A), { ...FK, floor: S.con, low: S.con, side: S.con, high: S.con, ceil: S.con, rib: { mat: S.rust, every: 5, depth: 0.3, width: 0.5 }, pipes: [{ a: 3.2, b: 2.6, r: 0.25, mat: S.pump }, { a: -3.3, b: 2.5, r: 0.18, mat: S.rust }] });
    tunnel(b, cut(way, A, B), { ...FK, floor: S.con, low: M.coffer, side: S.cream, high: S.con, ceil: S.con, rib: { mat: M.wood, every: 5, depth: 0.25, width: 0.4 } });
    tunnel(b, cut(way, B, n), { ...FK, floor: M.parquet, low: M.coffer, side: M.wallpaper, high: M.wallpaper, ceil: M.plaster, rib: { mat: M.brass, every: 6, depth: 0.2, width: 0.3 } });
    // the carpet: hotel runners, laid end to end and not quite straight
    let i = 0; const at = (k: number, x: number, y: number) => { const p = way.pts[k], t = way.tan[k], r = cross(t, Y).norm(), u = cross(r, t); return p.clone().addS(r, x).addS(u, y); };
    while (i < n) { const e = Math.min(n, i + 6), o = rng.range(-0.25, 0.25), o2 = o + rng.range(-0.15, 0.15); for (let k = i; k < e; k++) { const a = o + ((o2 - o) * (k - i)) / 6, c = o + ((o2 - o) * (k + 1 - i)) / 6; b.quad(at(k, a - 1.7, -3.74), at(k, a + 1.7, -3.74), at(k + 1, c + 1.7, -3.74), at(k + 1, c - 1.7, -3.74), { mat: M.carpet, collide: false, uvOff: [0, way.s[k] / 2.5] }); } i = e; }
    b.box(v3(23, -81.92, -289), v3(5, 0.05, 1.7), M.carpet, { faces: 'xXzZY', collide: false });
    // bedside lamps on small tables, first far apart, later like a hotel
    let c = 0; for (let s = 9; s < way.len - 6; s += s < way.len * 0.4 ? 19 : 12, c++) {
      const a = way.at(s), r = cross(a.t, Y).norm(), u = cross(r, a.t), side = c % 2 ? 1 : -1, p = a.p.clone().addS(r, side * 3.15).addS(u, -3.8), yaw = Math.atan2(r.x * side, r.z * side);
      if (c % 3 === 1 && s > way.len * 0.2) { const g = way.at(s + 4), gr = cross(g.t, Y).norm(), gu = cross(gr, g.t), e = g.p.clone().addS(gr, side * 3).addS(gu, -3.78); prop(['case1', 'trunk', 'cart', 'umbrellas', 'case3', 'sofa', 'hatbox'][c % 7], e.x, e.y, e.z, Math.atan2(gr.x * -side, gr.z * -side)); }
      prop('side', p.x, p.y, p.z, yaw); prop('tablelamp', p.x, p.y + 0.6, p.z, yaw);
      b.push(a.p.clone().addS(r, side * 3.2).addS(u, -2.95), Quat.basis(r, u, scale(a.t, -1))); b.box(v3(), v3(0.1, 0.12, 0.1), S.home, { collide: false, dens: 4 }); b.pop();
      if (c % 2 === 0 || s > way.len * 0.7) lamps.push({ id: 'home' + c, p: a.p.clone().addS(r, side * 2.7).addS(u, -2.5), color: [1, 0.7, 0.38], power: 2.6, range: 9 }); if (c % 3 === 0) hums.push({ what: 'lamp', p: p.clone().add(v3(0, 0.8, 0)) });
      if (s > way.len * 0.42) { const w = a.p.clone().addS(r, -side * 3.95).addS(u, -0.2); prop(['poster2', 'curtain', 'poster4', 'longcase', 'palm'][c % 5], w.x - r.x * -side * 0.45, c % 5 === 0 || c % 5 === 2 ? w.y - 1 : a.p.y - 3.8, w.z - r.z * -side * 0.45, Math.atan2(r.x * -side, r.z * -side) + Math.PI, { fixed: c % 5 < 3 }); }
    }
  }

  /* ------------------------------------------------------------ 9 the light of the vault */
  b.zone = ZB.vault;
  zones[ZB.vault] = { name: 'Vault', air: 'vault', echo: 'room', mood: 'quiet', dust: 0.016, probe: v3(38, -95, -510), exposure: 1.1, gain: 0.6 };
  room(26, 50, -101, -88, -522, -500, { wall: M.wallpaper, floor: M.parquet, ceil: M.plaster }, { s: [{ u: 12, v: 5, ...FK }] });
  b.frame(v3(38, -96, -500), nZ, FK.hw, FK.hh, FK.c, 0.4, 0.3, M.brass);
  {
    // the round window: from here on it is chapter 8
    b.push(v3(38, -94.6, -522), Quat.look(nZ));
    for (let i = 0; i < 32; i += 2) { const q = (k: number) => v3(Math.cos((k / 32) * TAU) * 4.6, Math.sin((k / 32) * TAU) * 4.6, 0.35); b.quad(v3(0, 0, 0.35), q(i), q(i + 1), q(i + 2), { mat: S.home }); } for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU, e = ((i + 1) / 32) * TAU, p = (r: number, t: number, z: number) => v3(Math.cos(t) * r, Math.sin(t) * r, z); b.quad(p(5.6, a, 0.9), p(5.6, e, 0.9), p(4.6, e, 0.9), p(4.6, a, 0.9), { mat: M.brass }); b.quad(p(5.6, a, 0), p(5.6, e, 0), p(5.6, e, 0.9), p(5.6, a, 0.9), { mat: M.brass }); b.quad(p(4.6, e, 0.35), p(4.6, a, 0.35), p(4.6, a, 0.9), p(4.6, e, 0.9), { mat: M.brass }); }
    for (const s of [0, 1]) b.box(v3(0, 0, 0.6), s ? v3(0.14, 4.6, 0.12) : v3(4.6, 0.14, 0.12), M.brass, { faces: 'xXyYZ', dens: 2 }); b.pop();
    prop('palm', 28.4, -101, -503, 0.4); prop('palm', 47.6, -101, -503, 2); prop('sofa', 29, -101, -512, Math.PI / 2); prop('sofa', 47, -101, -512, -Math.PI / 2); prop('rug', 38, -101, -511, 0, { s: 2 }); prop('cart', 45, -101, -519.6, 0.5); prop('coffee', 31, -101, -512, Math.PI / 2); prop('coffee', 45, -101, -512, Math.PI / 2); prop('flowers', 31, -100.6, -512); prop('club', 31, -101, -507.6, 2.4); prop('club', 45, -101, -507.6, -2.4); prop('longcase', 26.4, -101, -517, Math.PI / 2); prop('curtain', 31.6, -101, -521.5, 0, { fixed: true }); prop('curtain', 44.4, -101, -521.5, 0, { fixed: true }); prop('poster1', 26.2, -96, -507, Math.PI / 2, { fixed: true }); prop('poster3', 49.8, -96, -507, -Math.PI / 2, { fixed: true }); prop('urn', 32, -101, -520.6); prop('urn', 44, -101, -520.6); prop('chandelier', 38, -88.1, -510, 0, { fixed: true });
  }
  b.pack();

  /* ------------------------------------------------------------ what moves */
  return {
    name: 'The Black Level', b, zones, sun: v3(0, -1, 0), sky: [0, 0, 0], ship: 'darter',
    paths: { culvert, way }, start: { p: AT.ship.clone(), q: Quat.axis(0, 1, 0, 0.35) }, exit: { c: v3(38, -95, -513), r: 8 },
    navSeeds: [v3(0, -4, 0), v3(-4, -4, -40), v3(-4, 0, -76), v3(-4, -14, -76), v3(-20, -18, -122), v3(16, -10, -140), v3(28, -40, -200), v3(4, -80, -200), v3(16, -76, -252), v3(16, -76, -289), v3(38, -96, -511)],
    navPaths: [entry, new Path([v3(-24, -4.5, -42), v3(-24, -4.5, -49)], nZ, nZ, 2), new Path([v3(16, -16, -104), v3(16, -16, -128)], nZ, nZ, 2), new Path([v3(16, -16, -164), v3(16, -16, -177)], nZ, nZ, 2), culvert, back, stairs, new Path([v3(16, -76, -262), v3(16, -76, -280)], nZ, nZ, 2), dead, way, ...shaftWays],
    doors: [
      { id: 'hangar', name: 'Hangar door', c: v3(8, -4.5, -27.2), q: Quat.look(nZ), hw: 4.5, hh: 4.5, mode: 'auto' },
      { id: 'pumps', name: 'Pump room, north door', c: v3(16, -16, -107.4), q: Quat.look(nZ), hw: 4.5, hh: 4.5, mode: 'auto' },
      { id: 'mess', name: 'Canteen door', c: v3(-16, -20, -132.4), q: Quat.look(nZ), hw: 3.4, hh: 3.4, mode: 'auto' },
      { id: 'shaft', name: 'Laboratory, shaft door', c: v3(16, -16, -168), q: Quat.look(nZ), hw: 3.8, hh: 4, mode: 'locked' },
    ],
    things, props, lamps, emitters, hums,
    waters: [{ id: 'shaft', y: -91, box: { c: v3(WC.x, -90, WC.z - 10), h: v3(27, 8, 40) }, light: { zones: [ZB.well], color: [0.4, 0.7, 1], power: 0.35, size: 9, reach: 7, above: 0.18 } }, { id: 'basin', y: -10.9, box: { c: v3(0, -12.5, 17), h: v3(19.9, 1.9, 8.9) }, light: { zones: [ZB.hangar], color: [0.35, 0.9, 1], power: 0.26, size: 7, reach: 4, above: 0.2 } }],
    pickups: [{ kind: 'shield', p: v3(-2, -21, -52) }, { kind: 'shield', p: v3(-16, -21, -118) }, { kind: 'shield', p: v3(24, -22, -146) }, { kind: 'shield', p: v3(-3, -38, -212) }, { kind: 'shield', p: v3(33, -66, -186) }, { kind: 'shield', p: v3(25.4, -79.3, -244.4) }],
    rooms: { ship: { c: AT.ship.clone(), r: 4 }, gallery: { c: v3(-4, -4.5, -39), r: 14 }, pumpsIn: { c: v3(-24, -4.5, -50), r: 6 }, pumpGate: { c: v3(16, -16, -102), r: 7 }, mess: { c: v3(-19, -19, -122), r: 11 }, lab: { c: L.clone(), r: 17 }, wellIn: { c: v3(16, -16, -176), r: 6 }, wellOut: { c: v3(16, -80, -225), r: 6 }, lock: { c: AT.hover.clone(), r: 9 }, fork: { c: AT.fork.clone(), r: 9 } },
    tags: [v3(18.2, -8, -20.2), v3(-18.6, -13, 24), v3(-27.4, -7.6, -42.4), v3(-32, -22.6, -47.6), v3(28.4, -22.4, -61.5), v3(-28.6, -22, -129.6), v3(16, -7.4, -130.4), v3(42.4, -53.4, -200), v3(-8.6, -90.2, -192), v3(22.2, -80.2, -261.4), v3(-12.5, -79, -294)],
    workshop: { p: v3(13.2, -5.2, -14), q: Quat.look(nZ) },
    signs: OWN,
  };
}
export const chapter: Chapter = { id: 'black', no: 7, title: 'The Black Level', place: 'Research station', build, script: (w) => new BlackScript(w) };
