import { Quat, Rng, V3, add, cross, damp, scale, sub, v3 } from '../core/math';
import type { Thing, World } from '../sim/world';
import type { Prop } from '../sim/props';
import type { LevelBuilder, Opt, Path, TunnelStyle } from './builder';
import type { Decor } from './orchard-decor';
import { M } from './materials';
import { BRIGHT, CLAY, COPPER, HEDGE, IRON, LAWN, MINT, PALE, SOIL, VISTA, WHITE } from './orchard-mats';
import type { DoorDef, LevelDef, PropDef, ThingDef } from './types';
import { fruit } from './orchard-fruit';

const TAU = Math.PI * 2, P = Math.PI;
/** The juice hall: a round room with twelve sides, orange trees on its walls, a funnel for a floor and a jug in the middle. */
export const JUICE = { c: v3(106, 0, -200), R: 24, /** radius of the jug */ r: 3.9, foot: -19.6, rim: 3, /** height of the juice, empty and full */ lo: -18.9, hi: 2.4, /** oranges for a full jug */ need: 24 };
/** Meeting place of the gnomes behind one of the hedges: floor, and where the speaker stands. */
export const MEETING = { x0: 97, x1: 115, y0: 4, y1: 13, z0: -169, z1: -153, stand: v3(106, 5, -155.4) };
const dir = (k: number) => { const a = (k * TAU) / 12; return v3(Math.sin(a), 0, Math.cos(a)); };
/** a point of the hall: side, distance from the middle, height, shift along the wall */
export const at = (k: number, r: number, y: number, t = 0) => { const d = dir(k), u = cross(v3(0, 1, 0), d); return v3(JUICE.c.x + d.x * r + u.x * t, y, JUICE.c.z + d.z * r + u.z * t); };
/** sides with a hedge as a picture on the wall: the first one hides the way to the gnomes */
export const HEDGES = [0, 2, 4, 6, 8];
/** trees: side and height of the tub */
export const TREES: [number, number][] = [[1, -4], [3, 3], [5, -7.6], [7, 3.6], [10, -5.5], [11, 4.4]];
/** shelves with marmalade: side and height of the board */
export const BOARDS: [number, number][] = [0, 2, 4, 6, 8].flatMap((k) => [[k, -8.6], [k, -3.6]] as [number, number][]);

interface Hole { at: number; y: number; hw: number; hh: number; c: number }
export interface Tools {
  b: LevelBuilder; deco: Decor; zones: LevelDef['zones']; things: ThingDef[]; Z: Record<'juice' | 'chute' | 'gnomes' | 'dome' | 'walk', number>; GY: number;
  round(c: V3, n: number, R: number, y0: number, y1: number, mat: number, holes: Record<number, Omit<Hole, 'at'>>, frame?: number): void;
  cornice(c: V3, R: number, n: number, y: number, mat: number): void;
  bush(c: V3, r: number, n?: number, seg?: number): void;
  room(x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: { floor?: number; wall: number; ceil?: number }, h: Partial<Record<'n' | 's' | 'e' | 'w', Hole[]>>): void;
  tun(name: string, zone: number, ctrl: V3[], d0: V3, d1: V3, st: TunnelStyle, step?: number): Path;
  door(id: string, name: string, c: V3, axis: V3, hw: number, hh: number, mode: DoorDef['mode']): void;
  sign(c: V3, axis: V3, w: number, h: number, i: number, border?: number): void;
}

export function juiceHall(t: Tools) {
  const { b, deco, zones, Z, GY } = t, J = JUICE, X = v3(1, 0, 0), nX = v3(-1, 0, 0), pZ = v3(0, 0, 1), nZ = v3(0, 0, -1), thin: Opt = { collide: false, dens: 1 };
  const G5 = { hw: 5, hh: 5, c: 2 }, G3 = { hw: 2.9, hh: 2.9, c: 0.9 }, rr = J.R / Math.cos(P / 12) + 0.15, mid = v3(J.c.x, 0, J.c.z), S = 2 * J.R * Math.tan(P / 12);
  t.tun('press', Z.dome, [v3(64, GY, J.c.z), v3(J.c.x - J.R, GY, J.c.z)], X, X, { ...G5, floor: M.tile, low: WHITE, side: WHITE, high: MINT, ceil: MINT, strip: { mat: M.warm, every: 6, on: 1 }, rib: { mat: COPPER, every: 4, depth: 0.25, width: 0.4 } });
  t.door('juice', 'Juice hall', v3(79.9, GY, J.c.z), X, 5, 5, 'auto');
  b.zone = Z.juice;
  zones[Z.juice] = { name: 'Juice hall', air: 'hall', echo: 'hall', dust: 0.004, probe: v3(J.c.x + 9, 4, J.c.z + 9), exposure: 1.05, gain: 1.5, mood: 'calm', sees: [Z.juice, Z.chute, Z.gnomes, Z.dome, Z.walk] };
  t.round(J.c, 12, J.R, -15, -1, MINT, { 9: { y: GY, ...G5 } }, M.brass); t.round(J.c, 12, J.R, -1, 16, WHITE, { 5: { y: 8, ...G3 }, 0: { y: 9, ...G3 } }, M.brass);
  // rails around the wall, ribs in the corners
  for (let k = 0; k < 12; k++) {
    const d = dir(k), q = Quat.look(d); for (const y of [-0.9, 12.7]) b.box(at(k, J.R - 0.15, y), v3(S / 2, 0.2, 0.18), COPPER, { faces: 'yYZ', q }); if (k !== 9) b.box(at(k, J.R - 0.1, -12.4), v3(S / 2, 0.35, 0.12), WHITE, { faces: 'YZ', q });
    const a = ((k + 0.5) / 12) * TAU, e = v3(Math.sin(a), 0, Math.cos(a)); b.box(v3(J.c.x + e.x * (rr - 0.55), 1, J.c.z + e.z * (rr - 0.55)), v3(0.42, 15, 0.42), WHITE, { faces: 'xXZ', q: Quat.look(e) });
  }
  // floor: a copper funnel, the press around the foot of the jug
  b.lathe(mid, [[rr, -13.2], [7.9, -19.8], [7.2, -19.9], [7.2, -23], [J.r + 0.6, -23], [J.r + 0.6, J.foot - 0.3], [J.r + 0.2, J.foot], [0.05, J.foot]], 48, [COPPER, M.brass, M.dark, M.dark, M.brass, M.brass, WHITE]);
  for (let k = 0; k < 24; k++) { const a = ((k + 0.5) / 24) * TAU, e = (r: number, y: number) => v3(J.c.x + Math.sin(a) * r, y, J.c.z + Math.cos(a) * r); b.cyl(e(23.6, -13.5), e(8, -19.72), 0.09, 5, M.brass, thin); }
  // jug: brass ribs and rings, the glass between them is a model
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, e = (y: number) => v3(J.c.x + Math.sin(a) * (J.r + 0.08), y, J.c.z + Math.cos(a) * (J.r + 0.08)); b.cyl(e(J.foot), e(J.rim), 0.11, 7, M.brass, { dens: 2 }); }
  for (let y = -16; y < J.rim - 1; y += 3.8) b.lathe(v3(J.c.x, y, J.c.z), [[J.r + 0.02, -0.14], [J.r + 0.24, -0.14], [J.r + 0.24, 0.14], [J.r + 0.02, 0.14]], 36, M.brass, { flat: true, dens: 2, collide: false });
  b.lathe(v3(J.c.x, J.rim, J.c.z), [[J.r, -0.1], [J.r + 0.25, -0.1], [J.r + 0.75, 0.55], [J.r + 0.6, 0.62], [J.r - 0.02, -0.02]], 40, M.brass, { dens: 2 });
  { const d = dir(4.5), pt = (r: number, y: number) => v3(J.c.x + d.x * r, y, J.c.z + d.z * r), c: [number, number][] = [[4, 0.4], [6.3, 1.2], [8.3, 0], [9, -2.8], [8.6, -6], [7, -9], [5.3, -10.6], [4, -11]]; for (let i = 0; i < c.length - 1; i++) { b.cyl(pt(...c[i]), pt(...c[i + 1]), 0.55, 12, M.brass, { dens: 2 }); if (i) b.lathe(pt(...c[i]), [[0.02, -0.56], [0.4, -0.4], [0.56, 0], [0.4, 0.4], [0.02, 0.56]], 12, M.brass, { dens: 2, collide: false }); } }
  // ceiling with a round window
  b.lathe(mid, [[8, 23.6], [13, 22.6], [19, 20], [rr, 16.3]], 48, WHITE); t.cornice(J.c, J.R, 12, 16, M.brass);
  b.lathe(mid, [[8, 25.2], [8, 23.6]], 48, M.brass, { flat: true }); b.lathe(mid, [[0.05, 25.1], [8, 25.1]], 48, BRIGHT, { flat: true, light: false, occlude: false });
  b.lights.push({ kind: 'rect', c: v3(J.c.x, 24.6, J.c.z), u: v3(5.6, 0, 0), v: v3(0, 0, 5.6), n: v3(0, -1, 0), col: [15, 14.4, 12] });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * P, s = Math.sin(a) * 8, c = Math.cos(a) * 8; b.cyl(v3(J.c.x - s, 24.4, J.c.z - c), v3(J.c.x + s, 24.4, J.c.z + c), 0.13, 6, IRON, { ...thin, occlude: false }); }
  for (let k = 0; k < 12; k++) { const a = ((k + 0.5) / 12) * TAU, e = (r: number, y: number) => v3(J.c.x + Math.sin(a) * r, y, J.c.z + Math.cos(a) * r), l: [number, number][] = [[24.4, 16], [18.9, 19.85], [12.9, 22.45], [8, 23.5]]; for (let i = 0; i < 3; i++) b.cyl(e(...l[i]), e(...l[i + 1]), 0.2, 6, M.brass, thin); }
  // shelves, lamps above them
  for (const [k, y] of BOARDS) { const q = Quat.look(dir(k)); b.box(at(k, J.R - 0.85, y), v3(4.9, 0.12, 0.85), M.wood, { q }); for (const s of [-4, 0, 4]) b.box(at(k, J.R - 0.55, y - 0.45, s), v3(0.1, 0.34, 0.5), M.brass, { q, faces: 'xXyZ', collide: false }); b.box(at(k, J.R - 0.16, y + 3.45), v3(3.4, 0.1, 0.1), PALE, { q, faces: 'yZ', collide: false }); }
  // orange trees in tubs on consoles
  const fr = new Rng(31); let nf = 0;
  for (const [k, y] of TREES) {
    const c = at(k, 19.3, y), q = Quat.look(dir(k)); b.box(at(k, 21.6, y - 0.25), v3(1.5, 0.25, 2.4), WHITE, { q }); for (const s of [-1.1, 1.1]) b.cyl(at(k, 23.9, y - 4, s), at(k, 19.6, y - 0.4, s), 0.16, 7, COPPER, thin);
    b.lathe(c, [[1.7, -0.5], [2.2, -0.4], [2.35, 1.5], [2.5, 1.5], [2.5, 1.75], [2.1, 1.75], [2.05, 1.45], [0.05, 1.5]], 24, [CLAY, CLAY, M.brass, M.brass, M.brass, CLAY, SOIL], { dens: 1.5 }); b.lathe(c, [[0.05, -0.5], [1.7, -0.5]], 24, CLAY);
    b.lathe(c, [[0.5, 1.4], [0.36, 3], [0.4, 5]], 9, M.wood, { uvScale: 0.6 });
    const crown: [V3, number][] = [[add(c, v3(0, 6.9, 0)), 3.1]]; for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.5 + k; crown.push([add(c, v3(Math.sin(a) * 2, 5.7 + (i % 2) * 0.7, Math.cos(a) * 2)), 2.3]); } for (const [p, r] of crown) t.bush(p, r, Math.round(r * 70), 18);
    for (let i = 0, n = 0; n < 6 && i < 900; i++) { const [p, r] = crown[fr.int(crown.length)], d = fr.dir(); if (d.y > 0.25 || d.y < -0.8) continue; const o = add(p, scale(d, r + 0.5)); if (Math.hypot(o.x - c.x, o.z - c.z) < 3.3 || Math.hypot(o.x - J.c.x, o.z - J.c.z) > 21.5) continue; if (crown.some(([e, z]) => o.dist(e) < z + 0.45) || t.things.some((z) => z.p.dist(o) < 1.9)) continue; n++; t.things.push({ id: 'fruitJ' + nf++, p: o, q: Quat.axis(0, 1, 0, fr.range(0, TAU)), shape: { r: 0.69 }, solid: false, model: 'juicer', scale: 1.5, data: { ...fruit(0.69), slick: true } }); }
  }
  // pipes in four corners, dials between them
  for (const k of [2.5, 4.5, 7.5, 8.5]) { const e = (r: number, y: number) => at(k, r, y); deco.pipe([e(23.2, 15.8), e(23.2, -12.6)], 0.42); deco.pipe([e(22.5, 15.8), e(22.5, 11), e(21.5, 11), e(21.5, 15.8)], 0.2, M.brass); } deco.gauge(at(9, J.R - 0.1, 3.4, 3.4), dir(9).mul(-1), 1.2, 0.35); deco.gauge(at(9, J.R - 0.1, 3.4, -3.4), dir(9).mul(-1), 1.2, 0.7);
  t.sign(at(9, J.R - 0.3, -0.05), X, 6.5, 0.8, 11, M.brass); t.sign(at(3, J.R - 0.3, -2.4), nX, 10, 1.1, 12, M.brass); t.sign(at(5, J.R - 0.3, 4.1), dir(5).mul(-1), 4, 0.6, 13, M.brass); b.zone = Z.dome; t.sign(v3(63.4, -0.9, J.c.z), nX, 6, 0.8, 10, IRON); b.zone = Z.juice;

  /* ------------------------------------------------------------ the way of the empty bottles, out of the hall under the floor and back to the dome */
  const D = v3(38, 0, -200), d5 = dir(5), from = at(5, J.R, 8), to = add(D, scale(d5, 26)); to.y = -11;
  const ch = t.tun('chute', Z.chute, [from, v3(122, 5.4, -232), v3(112, -2, -243), v3(90, -8, -245), v3(68, -11, -238), v3(56.5, -11, -231.5), to], d5, d5.clone().mul(-1), { ...G3, floor: M.grate, low: COPPER, side: MINT, high: MINT, ceil: COPPER, strip: { mat: M.warm, every: 6, on: 1 }, rib: { mat: M.brass, every: 4, depth: 0.18, width: 0.3 } });
  zones[Z.chute] = { name: 'Empties chute', air: 'duct', echo: 'tube', dust: 0.012, probe: ch.at(ch.len * 0.5).p, exposure: 1.35, gain: 6, mood: 'calm', sees: [Z.chute, Z.juice, Z.dome, Z.gnomes] };

  /* ------------------------------------------------------------ the gnomes */
  const N = MEETING; t.tun('nook', Z.gnomes, [at(0, J.R, 9), v3(J.c.x, 9, N.z0)], pZ, pZ, { ...G3, floor: LAWN, low: HEDGE, side: HEDGE, high: HEDGE, ceil: HEDGE });
  b.zone = Z.gnomes;
  zones[Z.gnomes] = { name: 'Gnomes only', air: 'none', echo: 'room', dust: 0.006, probe: v3(J.c.x, 9, -161), exposure: 1.15, gain: 4.5, mood: 'calm', sees: [Z.gnomes, Z.juice, Z.chute, Z.dome] };
  t.room(N.x0, N.x1, N.y0, N.y1, N.z0, N.z1, { floor: M.parquet, wall: M.wallpaper, ceil: M.wood }, { n: [{ at: J.c.x, y: 9, ...G3 }] });
  b.frame(v3(J.c.x, 9, N.z0), pZ, G3.hw, G3.hh, G3.c, 0.4, 0.4, M.brass);
  b.box(v3(J.c.x, 4.25, -155.2), v3(4.2, 0.25, 2), M.wood, { faces: 'xXYz' }); b.box(v3(J.c.x, 4.75, -155.2), v3(1.3, 0.25, 0.9), M.wood, { faces: 'xXYz' });
  for (const x of [N.x0, N.x1]) b.box(v3(x + (x < J.c.x ? 0.1 : -0.1), 5.2, -161), v3(0.1, 1.2, 8), M.wood, { faces: 'xXY' });
  for (const x of [-5, 0, 5]) { b.box(v3(J.c.x + x, 12.8, -161), v3(0.5, 0.2, 3), M.brass, { faces: 'xXzZy' }); b.box(v3(J.c.x + x, 12.58, -161), v3(0.4, 0.04, 2.8), M.warm, { faces: 'y', collide: false }); }
  for (const [x0, x1] of [[97.4, 106], [106, 114.6]]) for (const z of [-166.5, -159, -153.6]) deco.garland(v3(x0, 11.8, z), v3(x1, 11.8, z), 1.1, 8);
  t.sign(v3(J.c.x, 11.1, -153.4), nZ, 7, 0.8, 14, M.brass);
  // behind the curtain of the meeting hangs a painted garden
  b.quad(v3(108.6, 5, -153.06), v3(103.4, 5, -153.06), v3(103.4, 10.4, -153.06), v3(108.6, 10.4, -153.06), { mat: VISTA, uvOff: [0.1, 0.5] }); b.box(v3(J.c.x, 11.2 - 0.75, -153.3), v3(3.4, 0.08, 0.08), M.brass, { collide: false });
  // five hedges on the walls of the hall, all alike, in brass frames
  for (const k of HEDGES) b.frame(at(k, J.R, 9), dir(k).mul(-1), 3.36, 3.36, 1.35, 0.32, 0.6, M.brass);
  for (const k of HEDGES) t.things.push({ id: 'hedge' + k, p: at(k, J.R - 0.25, 9), q: Quat.look(dir(k)), shape: { h: v3(3.3, 3.3, 0.5) }, solid: false, model: 'plug', scale: 0.67 });
  // empty bottles all along the chute
  const er = new Rng(8), empties: PropDef[] = []; for (let s = 9; s < ch.len - 6; s += er.range(1.6, 4.2)) { const a = ch.at(s), side = cross(a.t, v3(0, 1, 0)).norm(), x = er.range(-1.9, 1.9), flat = er.next() < 0.6; empties.push({ m: er.pick(['bottle1', 'bottle2', 'bottle3', 'bottle4']), p: add(a.p, scale(side, x)).add(v3(0, -2.86 + (flat ? 0.16 : 0), 0)), q: flat ? Quat.axis(0, 1, 0, er.range(0, TAU)).mul(Quat.axis(1, 0, 0, P / 2)) : Quat.axis(0, 1, 0, er.range(0, TAU)), s: er.range(3, 3.8) }); }
  // things the script moves
  t.things.push({ id: 'juice', p: v3(J.c.x, J.lo, J.c.z), shape: { r: 1 }, solid: false, model: 'juice', glow: 0.34 }, { id: 'glass', p: v3(J.c.x, J.foot, J.c.z), shape: { r: 1 }, solid: false, model: 'jugglass' }, { id: 'mill', p: v3(J.c.x, -21.2, J.c.z), shape: { r: 1 }, solid: false, model: 'mill' });
  return empties;
}

/** Seats of the meeting, the best ones first. */
export const SEATS: [number, number][] = Array.from({ length: 4 }, (_, row) => [0, 1, -1, 2, -2, 3, -3].map((i) => [106 + i * 2.05 + (row % 2) * 0.5, -158.6 - row * 2.1] as [number, number])).flat();

/** The press under the jug: oranges that reach it become juice, the juice lifts the clapper. */
export class Press {
  /** the clapper: 0 in the jug, 1 at the rim, 2 follows the ship, 3 belongs to the picture again */
  state = 0; n = 0; /** seconds the ship has been in the hall */ stay = 0;
  private juice: Thing; private mill: Thing; private list: { t: Thing; home: V3; q: Quat; gone: number }[]; private spin = 0.25; private turn = 0; private y = JUICE.lo; private time = 0; private ripe = 0;
  constructor(private w: World, private clapper: Thing) { this.juice = w.thing('juice'); this.mill = w.thing('mill'); this.list = w.things.filter((t) => t.id.startsWith('fruitJ')).map((t) => ({ t, home: t.p.clone(), q: t.q.clone(), gone: 0 })); this.place(); }
  get level() { return this.y; }
  /** a saved game: the jug is full and the clapper is with the ship or in the picture */
  done(state: number) { this.state = state; this.n = JUICE.need; this.y = JUICE.hi; this.juice.p.y = this.y; if (state === 2) this.clapper.p.copy(this.w.player.p); this.clapper.visible = true; }
  /** Nobody can look into the hall: its things are not drawn, and the oranges wait. */
  away = false; show(on: boolean) { this.away = !on; for (const o of this.list) o.t.visible = on && o.gone <= 0; for (const t of [this.juice, this.mill, this.w.thing('glass')]) t.visible = on; this.clapper.visible = on || this.state >= 2; }
  /** the next orange for the computer pilot, seen from p */
  next(p: V3) { let best: V3 | null = null, d = 1e9; for (const o of this.list) { if (!o.t.visible || o.t.data.on !== 'stem') continue; const e = o.t.p.dist(p); if (e < d && this.w.bvh.clear(p, o.t.p)) { d = e; best = o.t.p; } } return best; }
  private place() { const c = this.clapper, t = this.time; c.p.set(JUICE.c.x + Math.sin(t * 0.37) * 1.1, this.y + 0.55 + Math.sin(t * 1.3) * 0.08, JUICE.c.z + Math.cos(t * 0.29) * 1.1); c.q.copy(Quat.axis(0, 1, 0, t * 0.2)).mul(Quat.axis(1, 0, 0, 1.1 + Math.sin(t * 0.9) * 0.12)); }

  step(dt: number, here: boolean, knock: (t: Thing) => void) {
    const w = this.w, J = JUICE, p = w.player; this.time += dt; if (here) this.stay += dt;
    // somebody who does not see it gets help: after two minutes the oranges are ripe and fall by themselves
    if (here && this.stay > 120 && this.state === 0 && (this.ripe += dt) > 3) { this.ripe = 0; const l = this.list.filter((o) => o.t.visible && o.t.data.on === 'stem'); if (l.length) knock(w.rng.pick(l).t); }
    if (!this.away) for (const o of this.list) {
      const s = o.t.data; if (o.gone > 0) { if ((o.gone -= dt) <= 0) { o.t.p.copy(o.home); o.t.q.copy(o.q); s.on = 'stem'; s.v.set(0, 0, 0); s.w.set(0, 0, 0); s.t = 0; o.t.visible = true; } continue; }
      if (s.on === 'stem') continue; const r = Math.hypot(o.t.p.x - J.c.x, o.t.p.z - J.c.z), inJug = r < J.r && o.t.p.y < this.y + 0.3;
      if (inJug || (r < 7.5 && o.t.p.y < -19.6)) { o.t.visible = false; o.gone = 22; this.spin = 3.2; if (this.n < J.need) this.n++; w.fx('splash', o.t.p, { size: 0.8 }); w.ev.push({ t: 'break', what: 'plant', p: o.t.p.clone(), size: 0.8 }, { t: 'knock', what: 'water', p: o.t.p.clone(), v: 6 }); }
      else if (s.t > 25) { o.t.visible = false; o.gone = 1; }
    }
    this.spin += (0.25 - this.spin) * damp(0.8, dt); this.turn += this.spin * dt; this.mill.q.copy(Quat.axis(0, 1, 0, this.turn));
    const full = J.lo + (J.hi - J.lo) * (this.n / J.need); this.y += (full - this.y) * damp(1.1, dt); this.juice.p.y = this.y;
    if (this.state < 2) { this.place(); this.clapper.glow = 0.5 + 0.25 * Math.sin(this.time * 2); if (this.state === 0 && this.y > J.hi - 0.35) { this.state = 1; (w.stats as any).juice = 63; /* glasses, for the bill */ for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; w.fx('splash', v3(J.c.x + Math.sin(a) * J.r, J.rim, J.c.z + Math.cos(a) * J.r), { size: 1.3 }); } w.ev.push({ t: 'solved', p: v3(J.c.x, J.rim, J.c.z) }); } if (this.state === 1 && p.alive && p.p.dist(this.clapper.p) < 6.5) { this.state = 2; return true; } }
    else if (this.state === 2 && p.alive) {
      // like a balloon on a string: in front of the cockpit, a little to the right
      const to = p.p.clone().addS(p.q.fwd(), 6.4).addS(p.q.right(), 3.4).addS(p.q.up(), -0.5 + Math.sin(this.time * 1.6) * 0.25), c = this.clapper; if (c.p.dist(to) > 45) c.p.copy(to); c.p.lerp(to, damp(4.5, dt)); c.q.slerp(p.q.clone().mul(Quat.axis(0, 0, 1, Math.sin(this.time * 1.1) * 0.35)), damp(3, dt)); c.glow = 0.5;
    }
    return false;
  }
}

/** The gnomes behind the hedge. They only move when nobody looks. Broken ones from the rest of the chapter are missing. */
export class Meeting {
  private seats: Prop[]; private speaker?: Prop; looked = 0; private away = 0;
  constructor(private w: World) { this.seats = w.props.list.filter((p) => p.id?.startsWith('seat')); this.speaker = w.props.get('chair'); }
  empty(n: number) { const k = Math.min(n, this.seats.length - 6); this.seats.forEach((p, i) => { if (i >= 2 && i < 2 + k && !p.hidden && !p.loose && !p.broken) this.w.props.hide(p); }); }
  /** true once, when somebody looks at them after they have turned around */
  step(dt: number, inside: boolean) {
    const w = this.w, p = w.player, f = p.q.fwd(); if (!p.alive || !inside) return false; let seen = 0, turned = 0, all = 0;
    for (const g of [...this.seats, ...(this.speaker ? [this.speaker] : [])]) {
      if (g.gone || g.loose || g.held) continue; all++; const d = sub(p.p, g.p), look = -f.dot(d.clone().norm()), yaw = Math.atan2(d.x, d.z), q = Quat.axis(0, 1, 0, yaw), on = Math.abs(g.q.rot(v3(0, 0, 1)).dot(v3(Math.sin(yaw), 0, Math.cos(yaw)))) > 0.9;
      if (look > 0.5) { seen++; if (on) turned++; } else if (look < 0.25) { g.q.copy(q); g.box.q.copy(q); g.place(); g.rev++; }
    }
    this.away = seen === 0 ? this.away + dt : this.away; if (all > 4 && this.away > 0.3 && seen > 5 && turned > seen * 0.7) { this.looked++; return this.looked === 1; } return false;
  }
}
