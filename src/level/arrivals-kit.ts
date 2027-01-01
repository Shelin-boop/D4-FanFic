import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { LevelBuilder } from './builder';
import { M, addMat } from './materials';
import type { PropDef } from './types';

// Tools shared by the rooms of chapter 1. A room builds its walls and places its furniture in one go, so both stay together.
export const TAU = Math.PI * 2;
export const X = v3(1, 0, 0), Y = v3(0, 1, 0), pZ = v3(0, 0, 1), nX = v3(-1, 0, 0), nZ = v3(0, 0, -1);
export const Z = { dock: 0, atrium: 1, chute: 2, solarium: 3, staff: 4, duct: 5, hall: 6, exit: 7, /** the rooms around the atrium */ rooms: 8 } as const;
/** Own signs, texts from the planning thread. */
export const SIGN = { lift: 16, reception: 17, cafe: 18, shop: 19, bar: 20, reading: 21, cloak: 22, fish: 23, water: 24, water2: 25, beach: 26, chute: 27, staff: 28, cases: 29, declare0: 30, declare1: 31, trips: 32 } as const;
export const SIGN_TEXT = ['THE LIFT IS RESTING. PLEASE DO THE SAME', 'RECEPTION', 'BREAKFAST UNTIL YOU WAKE UP', 'SOUVENIRS', 'THE DRY DOCK', 'READING ROOM', 'HATS FIRST', 'OUR NEIGHBORS', 'WATER FEATURE', 'WATER FEATURE (NEW)', 'THE BEACH. SUNSET AT 19:00', 'SUITCASES ONLY', 'EMPLOYEE OF THE MONTH', '63 PIECES. NONE MISSING', 'NOTHING TO DECLARE', 'SOMETHING TO DECLARE', 'DAY TRIPS'];

/** Pictures of this chapter: assets/surfaces/arrivals/<name>.*, a sheet of 4 x 4 fields (murals: 4 x 2). */
export const PRINT = addMat('panel', 'arr-print', { own: true, tile: 4, gloss: 0.35, albedo: [0.3, 0.26, 0.2] });
export const MURAL = addMat('panel', 'arr-mural', { own: true, tile: 8, gloss: 0.3, albedo: [0.31, 0.26, 0.19] });
export const SAND = addMat('plaster', 'arr-sand', { own: true, tile: 5, gloss: 0.15, albedo: [0.57, 0.37, 0.16] });
export const SEA = addMat('plaster', 'arr-sea', { own: true, tile: 73, gloss: 0.1, albedo: [0.013, 0.11, 0.17], inner: true, emit: [0.1, 0.3, 0.42] });
export const DECK = addMat('parquet', 'arr-deck', { tint: [1.5, 1.55, 1.45] });
export const ICE = addMat('concrete', 'arr-ice', { tint: [3.2, 5, 6], gloss: 0.7 });
export const TOWER = addMat('concrete', 'arr-tower', { tint: [0.5, 1.1, 1.3] });
export const WALNUT = addMat('wood', 'arr-walnut', { tint: [0.75, 0.75, 0.8] });

export class Room {
  constructor(public b: LevelBuilder, public props: PropDef[], public rng: Rng) {}
  /** Local frame: o on the floor at a wall, n points out of the wall into the room, x to the right seen from the room. */
  at(o: V3, n: V3, f: () => void) { this.b.push(o, Quat.look(scale(n, -1))); f(); this.b.pop(); return this; }
  /** Furniture in the local frame, yaw 0 looks along +z. */
  put(m: string, x: number, y: number, z: number, yaw = 0, o: Partial<PropDef> = {}) {
    const f = this.b.q.rot(v3(0, 0, 1)); this.props.push({ m, p: this.b.w(v3(x, y, z)), yaw: Math.atan2(f.x, f.z) + yaw, ...o }); return this;
  }
  /** a little out of line, as people leave things */
  loose(m: string, x: number, y: number, z: number, yaw = 0, k = 1, o: Partial<PropDef> = {}) { const r = this.rng; return this.put(m, x + r.range(-0.05, 0.05) * k, y, z + r.range(-0.05, 0.05) * k, yaw + r.range(-0.25, 0.25) * k, o); }
  /** things of a list side by side */
  along(ms: string[], x0: number, x1: number, y: number, z: number, yaw = 0, k = 0.5) { ms.forEach((m, i) => this.loose(m, ms.length < 2 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (ms.length - 1), y, z, yaw, k)); return this; }

  /* ---------------------------------------------------------------- walls in the local frame */
  /** Rectangle w x h with an arch that stands on the floor. o: lower left corner seen from the front. */
  arch(o: V3, u: V3, w: number, h: number, hw: number, H: number, c: number, mat: number) {
    const a = w / 2 - hw, e = w / 2 + hw, p: [number, number][] = [[0, 0], [a, 0], [a, H], [0, H], [e, 0], [w, 0], [w, H], [e, H], [w, h], [0, h], [a, H - c], [a + c, H], [e - c, H], [e, H - c]];
    this.b.flat(o, u, Y, p, [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 3, 2, 9, 2, 8, 9, 2, 7, 8, 7, 6, 8, 10, 11, 2, 12, 13, 7], { mat });
  }
  /** Room behind an arch: hw x H opening, t wall thickness, half width W, depth D, height T. */
  alcove(s: { hw: number; H: number; c: number; t: number; W: number; D: number; T: number; floor: number; wall: number; back?: number; ceil: number; jamb?: number }) {
    const b = this.b, { hw, H, c, t, W, D, T } = s, j = { mat: s.jamb ?? M.marbleB }, z1 = -t - D;
    b.wall(v3(-hw, 0, 0), X, nZ, 2 * hw, t, null, j);
    b.wall(v3(-hw, 0, 0), nZ, Y, t, H - c, null, j); b.wall(v3(hw, 0, -t), pZ, Y, t, H - c, null, j); b.wall(v3(-hw + c, H, -t), X, pZ, 2 * (hw - c), t, null, j);
    b.quad(v3(-hw, H - c, 0), v3(-hw, H - c, -t), v3(-hw + c, H, -t), v3(-hw + c, H, 0), j); b.quad(v3(hw - c, H, 0), v3(hw - c, H, -t), v3(hw, H - c, -t), v3(hw, H - c, 0), j);
    this.arch(v3(W, 0, -t), nX, 2 * W, T, hw, H, c, s.wall);
    b.wall(v3(-W, 0, -t), X, nZ, 2 * W, D, null, { mat: s.floor }); b.wall(v3(-W, T, z1), X, pZ, 2 * W, D, null, { mat: s.ceil });
    b.wall(v3(-W, 0, z1), X, Y, 2 * W, T, null, { mat: s.back ?? s.wall });
    b.wall(v3(-W, 0, -t), nZ, Y, D, T, null, { mat: s.wall }); b.wall(v3(W, 0, z1), pZ, Y, D, T, null, { mat: s.wall });
  }
  /** Stepped frame around an arch, with a field for a sign on top. */
  portal(hw: number, H: number, sign: number, w = 7, h = 0.72) {
    const b = this.b;
    for (const s of [-1, 1]) {
      b.box(v3(s * (hw + 0.42), H / 2 + 0.2, 0.18), v3(0.42, H / 2 + 0.2, 0.2), M.marbleB, { faces: 'xXYZ' });
      b.box(v3(s * (hw + 0.42), H / 2, 0.42), v3(0.2, H / 2 - 0.35, 0.06), M.brass, { faces: 'xXYyZ' });
      b.box(v3(s * (hw + 0.42), 0.28, 0.3), v3(0.52, 0.28, 0.32), M.brass, { faces: 'xXYZ' });
      b.box(v3(s * (hw + 0.42), H + 0.62, 0.26), v3(0.5, 0.24, 0.32), M.brass);
    }
    b.box(v3(0, H + 0.62, 0.16), v3(hw + 0.1, 0.62, 0.18), M.marbleB, { faces: 'yYZ' }); b.box(v3(0, H + 0.06, 0.3), v3(hw, 0.06, 0.12), M.brass, { faces: 'yYZ' }); b.box(v3(0, H + 1.28, 0.24), v3(hw + 0.95, 0.09, 0.36), M.brass);
    b.sign(v3(0, H + 0.65, 0.4), pZ, w, h, sign);
  }
  /** Wooden panels along a wall from x0 to x1: base, fields, rail. z: the wall. */
  dado(x0: number, x1: number, h: number, z = 0, field = 1.1, mat = M.wood, trim = M.brass) {
    const b = this.b, c = (x0 + x1) / 2, hw = (x1 - x0) / 2; if (hw < 0.2) return;
    b.box(v3(c, 0.12, z + 0.06), v3(hw, 0.12, 0.07), M.marbleB, { faces: 'xXYZ' }); b.box(v3(c, h / 2 + 0.1, z + 0.03), v3(hw, h / 2 - 0.12, 0.035), mat, { faces: 'xXZ' }); b.box(v3(c, h, z + 0.07), v3(hw, 0.05, 0.08), trim, { faces: 'xXyYZ' });
    const n = Math.max(1, Math.round((hw * 2) / field)), w = (hw * 2) / n; for (let i = 0; i < n; i++) b.box(v3(x0 + w * (i + 0.5), h / 2 + 0.1, z + 0.075), v3(w / 2 - 0.12, h / 2 - 0.32, 0.025), WALNUT, { faces: 'xXyYZ', dens: 2 });
  }
  /** Light that looks down: brass frame with a glowing field. */
  downlight(x: number, y: number, z: number, hx = 0.9, hz = 0.2, mat = M.warm) { const b = this.b; b.box(v3(x, y - 0.03, z), v3(hx + 0.08, 0.04, hz + 0.08), M.brass, { faces: 'xXzZy', collide: false }); b.quad(v3(x - hx, y - 0.08, z - hz), v3(x + hx, y - 0.08, z - hz), v3(x + hx, y - 0.08, z + hz), v3(x - hx, y - 0.08, z + hz), { mat, collide: false, occlude: false }); }
  /** Glowing strip on a wall, looks along +z. */
  strip(x: number, y: number, z: number, hx: number, hy: number, mat = M.warm) { this.b.quad(v3(x - hx, y - hy, z), v3(x + hx, y - hy, z), v3(x + hx, y + hy, z), v3(x - hx, y + hy, z), { mat, collide: false, occlude: false }); }
  /** Boards on brass brackets. Returns the heights of the boards. */
  shelves(x: number, z: number, hw: number, d: number, ys: number[], mat = WALNUT) {
    const b = this.b; for (const y of ys) { b.box(v3(x, y - 0.03, z + d / 2), v3(hw, 0.03, d / 2), mat, { dens: 2 }); b.box(v3(x, y - 0.03, z + d + 0.01), v3(hw, 0.035, 0.012), M.brass, { faces: 'yYZ', dens: 1, collide: false }); }
    const lo = Math.min(...ys) - 0.5, hi = Math.max(...ys) + 0.45; for (const s of [-1, 1]) b.box(v3(x + s * (hw + 0.04), (lo + hi) / 2, z + d / 2), v3(0.04, (hi - lo) / 2, d / 2 + 0.02), mat, { dens: 2 });
    return ys;
  }
  /** Field c, r (from the top left) of a sheet with n x m fields on a wall, w x h meters. */
  picture(sheet: number, n: number, m: number, c: number, r: number, p: V3, w: number, h: number, frame = 0.09, mat = M.brass) {
    const b = this.b, z = p.z + (frame ? 0.05 : 0.02); b.push(v3(p.x, p.y, 0));
    // texture coordinates by hand: the sheet once from 0 to 1
    const i = b.uv0.length; b.quad(v3(-w / 2, -h / 2, z), v3(w / 2, -h / 2, z), v3(w / 2, h / 2, z), v3(-w / 2, h / 2, z), { mat: sheet, collide: false });
    const u0 = c / n, u1 = (c + 1) / n, v0 = 1 - (r + 1) / m, v1 = 1 - r / m, e = 0.002; [u0 + e, v0 + e, u1 - e, v0 + e, u1 - e, v1 - e, u0 + e, v1 - e].forEach((q, k) => { b.uv0[i + k] = q; });
    if (frame) for (const s of [-1, 1]) { b.box(v3(s * (w / 2 + frame / 2), 0, p.z + 0.05), v3(frame / 2, h / 2 + frame, 0.05), mat, { faces: 'xXyYZ', collide: false, dens: 1.5 }); b.box(v3(0, s * (h / 2 + frame / 2), p.z + 0.05), v3(w / 2, frame / 2, 0.05), mat, { faces: 'yYZ', collide: false, dens: 1.5 }); }
    b.pop();
  }
}
/** Flat ring around the y axis in 12 sectors, its picture runs straight through. r1 = 0: up to the twelve walls at distance `wall`. */
export function floorRing(b: LevelBuilder, c: V3, r0: number, r1: number, y: number, mat: number, o: { wall?: number; down?: boolean; dens?: number; collide?: boolean } = {}) {
  for (let k = 0; k < 12; k++) {
    const N = 6, pts: [number, number][] = [], tris: number[] = [], R = (r: number, a: number) => (r ? r : o.wall! / Math.cos(a - (k * Math.PI) / 6) + 0.05), s = o.down ? 1 : -1;
    for (const r of [r1, r0]) for (let i = 0; i <= N; i++) { const a = ((k - 0.5 + i / N) * Math.PI) / 6; pts.push([Math.sin(a) * R(r, a), s * Math.cos(a) * R(r, a)]); }
    for (let i = 0; i < N; i++) { const A = i, B = i + 1, C = N + 1 + i + 1, D = N + 1 + i; if (o.down) tris.push(A, C, B, A, D, C); else tris.push(A, B, C, A, C, D); }
    b.flat(v3(c.x, c.y + y, c.z), X, o.down ? pZ : nZ, pts, tris, { mat, dens: o.dens, collide: o.collide });
  }
}
export const dirOf = (a: number) => v3(Math.sin(a), 0, Math.cos(a));
/** wall k of a 12-sided room: outward direction, tangent (left to right seen from inside) */
export const side = (k: number) => { const d = dirOf((k * Math.PI) / 6); return { d, u: cross(Y, d).mul(-1) }; };
export { Rng, Quat, V3, add, cross, scale, sub, v3 };
