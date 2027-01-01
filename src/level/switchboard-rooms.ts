import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { LevelBuilder, Path, TunnelStyle, oct, tunnel } from './builder';
import { M, SIGNS } from './materials';
import { BAR, BAR_END, BAT, BOARD_Z, DISCS, DISC_R, FIXED, RING, SOCKETS, STEPS, contact, drumX, ringY } from './switchboard-wires';

// Rooms of chapter 6. The nave runs along z: the lift in the south (+z), the board in the north (-z).
export const Z = { lift: 0, hall: 1, battery: 2, long: 3, calls: 4, log: 5, riser: 6, floor: 7, stairs: 8, main: 9, lock: 10 } as const;
const SN = SIGNS.length;
const X = v3(1, 0, 0), Y = v3(0, 1, 0), P = v3(0, 0, 1), nX = v3(-1, 0, 0), nZ = v3(0, 0, -1), TAU = Math.PI * 2;

/** Signs of this chapter, in the order used below. */
export const SIGNS6 = ['TELEPHONE EXCHANGE', 'OPERATOR', '412 LINES, 0 CALLS', 'PLEASE HOLD', 'DOOR LOG', 'BATTERY ROOM', 'LONG DISTANCE', 'UNANSWERED', 'GUEST FLOOR 4', 'WATER MAIN', 'LOCK 2', 'WORKSHOP', 'STAIRS'];

export const NAVE = 15, SIDE = 27, HZ = 49, FLOOR = -20, BAYS = 7, BAY = 14, GAL = -4.1, ROOF = 10, SPRING = 20, APEX = 38;
export const ROSE = v3(0, 14, HZ), ENTRY = v3(0, -13, HZ), LOGDOOR = v3(0, -13.5, -HZ);
export const LOG = { c: v3(0, -11, -67), hx: 11, hz: 11.5, y0: -20, y1: -2 };
export const CALLS = v3(50, -13, 21), WELL = v3(70, 0, 84), WR = 13, WY0 = 140, WY1 = 236, LOCK = v3(66, 322, 6);
/** pointed vault: x, y from the spring line on the right over the top to the left */
export const ARCH: [number, number][] = (() => { const R = 18.3, c = R - NAVE, a1 = Math.acos(c / R), r: [number, number][] = []; for (let i = 0; i <= 7; i++) { const a = (a1 * i) / 7; r.push([-c + R * Math.cos(a), SPRING + R * Math.sin(a)]); } return [...r, ...r.slice(0, -1).reverse().map(([x, y]) => [-x, y] as [number, number])]; })();

/** Flat ring between two convex outlines around the same middle, seen from the side where both run counter-clockwise. */
function annulus(b: LevelBuilder, o: V3, u: V3, v: V3, outer: [number, number][], inner: [number, number][], mat: number) {
  const ang = [...outer, ...inner].map(([x, y]) => Math.atan2(y, x)).sort((a, c) => a - c).filter((a, i, l) => !i || a - l[i - 1] > 1e-5);
  const hit = (pts: [number, number][], a: number): [number, number] => { const c = Math.cos(a), s = Math.sin(a); for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length], ex = q[0] - p[0], ey = q[1] - p[1], d = c * ey - s * ex; if (Math.abs(d) < 1e-9) continue; const t = (p[0] * ey - p[1] * ex) / d, k = (p[0] * s - p[1] * c) / d; if (t > 0 && k > -1e-6 && k < 1 + 1e-6) return [c * t, s * t]; } return pts[0]; };
  const pts: [number, number][] = [], tris: number[] = [], n = ang.length;
  for (const a of ang) pts.push(hit(inner, a), hit(outer, a));
  for (let i = 0; i < n; i++) { const a = i * 2, c = ((i + 1) % n) * 2; tris.push(a, a + 1, c + 1, a, c + 1, c); }
  b.flat(o, u, v, pts, tris, { mat });
}
const circle = (r: number, n: number): [number, number][] => Array.from({ length: n }, (_, i) => [r * Math.sin((i / n) * TAU), r * Math.cos((i / n) * TAU)] as [number, number]).reverse();

export interface Rooms { paths: Record<string, Path>; q: { board: Quat }; bulk: { p: V3; t: V3 }[]; /** operators: place of the stool, angle, radius of the row, height of its step */ seats: { p: V3; a: number; r: number; y: number }[] }

export function buildRooms(b: LevelBuilder): Rooms {
  const rng = new Rng(412);
  /* ---------------------------------------------------------------- small parts */
  /** hanging cable between two points */
  const cable = (a: V3, c: V3, sag: number, r: number, mat: number, n = 8, seg = 5) => {
    const at = (i: number) => { const t = i / n, p = add(scale(a, 1 - t), scale(c, t)); p.y -= sag * 4 * t * (1 - t); return p; };
    for (let i = 0; i < n; i++) b.cyl(at(i), at(i + 1), r, seg, mat, { collide: false, occlude: false, dens: 0.6 });
  };
  /** relay rack: frame, rows of small boxes, a few lamps. Stands at c, looks along local -z of q, i.e. front is +z in here */
  const rack = (c: V3, q: Quat, w: number, h: number, rows: number, cols: number, lamps = 2) => {
    b.push(c, q);
    b.box(v3(0, h / 2, 0.35), v3(w / 2, h / 2, 0.35), M.dark, { faces: 'xXYZ' });
    b.box(v3(0, 0.25, 0.45), v3(w / 2 + 0.08, 0.25, 0.45), M.marbleB, { faces: 'xXYZ' });
    b.box(v3(0, h - 0.12, 0.42), v3(w / 2 + 0.08, 0.14, 0.44), M.brass, { faces: 'xXYZy' });
    for (const s of [-1, 1]) b.box(v3(s * (w / 2 - 0.08), h / 2, 0.76), v3(0.08, h / 2, 0.08), M.brass, { faces: 'xXZ' });
    const cw = (w - 0.5) / cols, rh = (h - 1.2) / rows;
    for (let j = 0; j < rows; j++) {
      const y = 0.8 + (j + 0.5) * rh;
      if (rng.next() < 0.12) { b.box(v3(0, y, 0.78), v3(w / 2 - 0.35, rh * 0.36, 0.1), M.grate, { faces: 'xXyYZ', collide: false }); continue; }
      for (let i = 0; i < cols; i++) {
        const x = -w / 2 + 0.25 + (i + 0.5) * cw, k = rng.next(); if (k < 0.08) continue;
        b.box(v3(x, y, 0.72 + (k < 0.5 ? 0.06 : 0)), v3(cw * 0.38, rh * 0.34, 0.12), k < 0.42 ? M.case : k < 0.8 ? M.dark : M.brass, { faces: 'xXyYZ', collide: false, dens: 1.2 });
      }
    }
    for (let i = 0; i < lamps; i++) { const y = 0.8 + (rng.int(rows) + 0.98) * rh, x = rng.range(-w / 2 + 0.5, w / 2 - 0.7); b.quad(v3(x, y - 0.05, 0.9), v3(x + 0.34, y - 0.05, 0.9), v3(x + 0.34, y + 0.05, 0.9), v3(x, y + 0.05, 0.9), { mat: rng.next() < 0.7 ? M.amber : M.aqua, collide: false, dens: 0.5, light: false }); }
    b.pop();
  };
  const slot = (c: V3, axis: V3, w: number, h: number, mat: number) => { // lamp in a brass frame, axis = out of the wall
    b.push(c, Quat.look(scale(axis, -1)));
    b.box(v3(0, 0, 0.1), v3(w / 2 + 0.18, h / 2 + 0.18, 0.12), M.brass, { faces: 'xXyYZ' });
    b.quad(v3(-w / 2, -h / 2, 0.24), v3(w / 2, -h / 2, 0.24), v3(w / 2, h / 2, 0.24), v3(-w / 2, h / 2, 0.24), { mat });
    b.pop();
  };
  const paths: Rooms['paths'] = {}, bulk: Rooms['bulk'] = [];

  /* ---------------------------------------------------------------- nave */
  b.zone = Z.hall;
  const z0 = -HZ, big = { hw: 5.5, hh: 5.5, c: 1.8 }, mid = { hw: 4.2, hh: 4.2, c: 1.3 }, rose = { hw: 7.5, hh: 7.5, c: 4.4 };
  // floor: checkered stone, a dark border along the columns, the runner in the middle
  b.wall(v3(-SIDE, FLOOR, HZ), X, nZ, SIDE - 17.5, HZ * 2, null, { mat: M.checker }); b.wall(v3(17.5, FLOOR, HZ), X, nZ, SIDE - 17.5, HZ * 2, null, { mat: M.checker });
  b.wall(v3(-17.5, FLOOR, HZ), X, nZ, 13.3, HZ * 2, null, { mat: M.marbleB }); b.wall(v3(4.2, FLOOR, HZ), X, nZ, 13.3, HZ * 2, null, { mat: M.marbleB });
  b.wall(v3(-4.2, FLOOR, HZ), X, nZ, 8.4, HZ * 2, null, { mat: M.carpet });
  for (const s of [-1, 1]) { b.box(v3(s * 4.3, FLOOR + 0.03, 0), v3(0.12, 0.05, HZ), M.brass, { faces: 'xXY', collide: false }); b.box(v3(s * 13.2, FLOOR + 0.03, 0), v3(0.1, 0.05, HZ), M.brass, { faces: 'xXY', collide: false }); }
  // outer walls, one piece per bay and floor
  const bayZ = (i: number) => z0 + (i + 0.5) * BAY; // 0 = at the board
  const openings: Record<string, { hw: number; hh: number; c: number; y: number; dz?: number }> = { 'w0:4': { ...mid, y: -13 }, 'e1:2': { ...mid, y: 3 }, 'e0:4': { ...mid, y: -13 }, 'w1:1': { hw: 3.6, hh: 3.6, c: 1.1, y: 3 } };
  const bays: Record<string, V3> = {};
  for (let i = 0; i < BAYS; i++) for (const s of [-1, 1]) for (const f of [0, 1]) {
    const key = (s < 0 ? 'w' : 'e') + f + ':' + i, o = openings[key], y = f ? GAL : FLOOR, h = f ? ROOF - GAL : GAL - FLOOR, z = bayZ(i);
    const org = v3(s * SIDE, y, s < 0 ? z + BAY / 2 : z - BAY / 2), u = s < 0 ? nZ : P;
    b.wall(org, u, Y, BAY, h, o ? { u: BAY / 2, v: o.y - y, hw: o.hw, hh: o.hh, c: o.c } : null, { mat: f ? M.wallpaper : M.marbleT });
    const inw = v3(-s, 0, 0), q = Quat.look(v3(s, 0, 0));
    if (o) { b.frame(v3(s * SIDE, o.y, z), inw, o.hw, o.hh, o.c, 0.7, 0.6, M.brass); bays[key] = v3(s * SIDE, o.y, z); }
    else if (f) { for (const dz of [-4.4, 0, 4.4]) rack(v3(s * SIDE, GAL + 0.5, z + dz), q, 4, 9.6, 11, 6, 3); }
    else { for (const dz of [-3.4, 3.4]) rack(v3(s * SIDE, FLOOR, z + dz), q, 6.4, 11.4, 12, 9, 4); }
    // light under the gallery and under the aisle roof
    const cx = s * 21;
    b.push(v3(cx, f ? ROOF - 0.05 : GAL - 0.55, z)); b.box(v3(0, 0, 0), v3(0.75, 0.12, 2.9), M.brass, { faces: 'xXzZy' }); b.quad(v3(-0.5, -0.14, -2.6), v3(0.5, -0.14, -2.6), v3(0.5, -0.14, 2.6), v3(-0.5, -0.14, 2.6), { mat: M.warm }); b.pop();
  }
  for (const s of [-1, 1]) {
    // gallery slab, railing, fascia
    b.box(v3(s * (SIDE + 14) / 2, GAL, 0), v3((SIDE - 14) / 2, 0.5, HZ), M.concrete, { faces: s < 0 ? 'XYy' : 'xYy', top: M.parquet });
    b.box(v3(s * 13.95, GAL, 0), v3(0.25, 0.75, HZ), M.brass, { faces: 'xXYy' });
    b.box(v3(s * 14.1, GAL + 1.7, 0), v3(0.09, 0.09, HZ), M.brass, { faces: 'xXYy', dens: 1 });
    b.box(v3(s * 14.1, GAL + 1.2, 0), v3(0.05, 0.05, HZ), M.brass, { faces: 'xXYy', dens: 1, collide: false });
    for (let z = z0 + 1.4; z < HZ; z += 2.8) b.box(v3(s * 14.1, GAL + 1.1, z), v3(0.07, 0.62, 0.07), M.brass, { faces: 'xXzZ', dens: 1, collide: false });
    // aisle roof, upper wall of the nave
    b.box(v3(s * (SIDE + NAVE) / 2, ROOF + 0.4, 0), v3((SIDE - NAVE) / 2, 0.4, HZ), M.plaster, { faces: 'y' });
    b.wall(v3(s * NAVE, ROOF, s < 0 ? HZ : z0), s < 0 ? nZ : P, Y, HZ * 2, SPRING - ROOF, null, { mat: M.plaster });
    b.box(v3(s * (NAVE - 0.2), ROOF + 0.1, 0), v3(0.35, 0.5, HZ), M.brass, { faces: 'xXYy' }); b.box(v3(s * (NAVE - 0.2), SPRING, 0), v3(0.5, 0.45, HZ), M.brass, { faces: 'xXYy' });
    for (let i = 0; i < BAYS; i++) for (const dz of [-3, 0, 3]) slot(v3(s * NAVE, 15, bayZ(i) + dz), v3(-s, 0, 0), 1.1, dz ? 5.6 : 7.2, M.warm);
    // columns with bundles of cable
    for (let i = 0; i <= BAYS; i++) {
      const z = z0 + i * BAY, c = v3(s * NAVE, FLOOR, z), end = i === 0 || i === BAYS;
      b.lathe(c, [[2, 0], [2, 0.9], [1.65, 1.2], [1.65, 1.7], [1.3, 2.1], [1.2, 14.6]], 16, [M.marbleB, M.brass, M.brass, M.brass, M.marbleB]);
      b.lathe(c, [[1.25, 14.4], [1.6, 15.2]], 16, M.brass); b.lathe(c, [[1.15, 16.4], [1.3, 17], [1.05, 17.6], [1.05, 28.4], [1.5, 29.2], [1.5, 30]], 16, [M.brass, M.brass, M.marbleB, M.brass, M.brass]);
      if (end) continue;
      for (let k = 0; k < 9; k++) { const a = rng.range(0, TAU), r = 1.32 + rng.range(0, 0.14), d = v3(Math.sin(a) * r, 0, Math.cos(a) * r); b.cyl(add(c, v3(d.x, 2, d.z)), add(c, v3(d.x, 14.8, d.z)), rng.range(0.05, 0.11), 5, rng.next() < 0.3 ? M.cloth : M.rubber, { collide: false, dens: 0.6 }); }
      for (const y of [6, 10.5]) b.lathe(c, [[1.5, y - 0.12], [1.5, y + 0.12]], 16, M.brass, { collide: false });
      // rib of the vault, both halves once
      if (s > 0) for (let k = 0; k < ARCH.length - 1; k++) b.cyl(v3(ARCH[k][0] * 0.985, ARCH[k][1] - 0.1, z), v3(ARCH[k + 1][0] * 0.985, ARCH[k + 1][1] - 0.1, z), 0.42, 6, M.brass, { dens: 1 });
    }
  }
  for (let k = 0; k < ARCH.length - 1; k++) { const [x0, y0] = ARCH[k], [x1, y1] = ARCH[k + 1]; b.wall(v3(x0, y0, z0), P, v3(x1 - x0, y1 - y0, 0).norm(), HZ * 2, Math.hypot(x1 - x0, y1 - y0), null, { mat: M.marbleT }); }
  b.box(v3(0, APEX - 0.35, 0), v3(0.5, 0.4, HZ), M.brass, { faces: 'xXy' });
  // end walls
  for (const s of [-1, 1]) {
    const u = s < 0 ? X : nX, at = (x: number, y: number) => v3(u.x * x, y, s * HZ);
    for (const e of [-1, 1]) { const a = e < 0 ? -SIDE : NAVE; b.wall(at(a, FLOOR), u, Y, SIDE - NAVE, GAL - FLOOR, null, { mat: M.marbleT }); b.wall(at(a, GAL), u, Y, SIDE - NAVE, ROOF - GAL, null, { mat: M.wallpaper }); }
    const door = s > 0 ? { u: NAVE, v: ENTRY.y - FLOOR, ...big } : { u: NAVE, v: LOGDOOR.y - FLOOR, hw: 4, hh: 4.5, c: 1.2 };
    b.wall(at(-NAVE, FLOOR), u, Y, NAVE * 2, GAL - FLOOR, door, { mat: M.marbleB });
    b.wall(at(-NAVE, GAL), u, Y, NAVE * 2, SPRING - GAL + 6, s > 0 ? { u: NAVE, v: ROSE.y - GAL, ...rose } : null, { mat: M.plaster });
    // gable: a rectangle above would stick out of the vault, so the wall above y = 26 is cut to the arch
    const g = ARCH.filter(([, y]) => y >= 20).map(([x, y]) => [-x, y] as [number, number]); // left to right over the top
    b.poly(v3(0, 0, s * (HZ - 0.02)), u, Y, g.reverse().map(([x, y]) => [x, y]), { mat: M.plaster });
  }
  b.frame(ENTRY, nZ, big.hw, big.hh, big.c, 0.8, 0.8, M.brass); b.frame(ROSE, nZ, rose.hw, rose.hh, rose.c, 1.5, 1.1, M.brass);
  for (let i = 0; i < 24; i++) { const a = (i / 24) * TAU; b.box(add(ROSE, v3(Math.cos(a) * 10.3, Math.sin(a) * 10.3, -0.25)), v3(0.75, 0.22, 0.25), i % 2 ? M.brass : M.marbleB, { q: Quat.axis(0, 0, 1, a), collide: false }); }
  // a sun of brass around it, every ray as long as the vault allows
  for (let i = 0; i < 48; i++) {
    const a = ((i + 0.5) / 48) * TAU, cx = Math.cos(a), cy = Math.sin(a), full = i % 4 === 1 ? 0.98 : i % 2 ? 0.8 : 0.62; let r = 11.5;
    for (; r < 26; r += 0.2) { const x = Math.abs(cx * r), y = ROSE.y + cy * r; if (x > 14.5 || y < GAL + 1 || (y > SPRING && (x / 14.4) ** 2 + ((y - SPRING) / (APEX - SPRING - 1.2)) ** 2 > 1)) break; }
    const r1 = 11.5 + (r - 11.5) * full; if (r1 < 12.4) continue; b.box(add(ROSE, v3(cx * (11.5 + r1) / 2, cy * (11.5 + r1) / 2, -0.12)), v3((r1 - 11.5) / 2, i % 4 === 1 ? 0.2 : 0.11, 0.12), i % 4 === 1 ? M.brass : i % 2 ? M.marbleB : M.brass, { q: Quat.axis(0, 0, 1, a), collide: false, faces: 'xXyYz' });
  }
  slot(v3(-9.5, -10.5, HZ), nZ, 1.2, 9, M.warm); slot(v3(9.5, -10.5, HZ), nZ, 1.2, 9, M.warm);

  /* ---------------------------------------------------------------- the board */
  const Bz = BOARD_Z;
  // stepped body, open in the middle below for the door to the log
  for (const [hx, y0, y1, d, m] of [[14.2, -7.6, 19.4, 1.2, M.wood], [13.3, -7.2, 21.4, 1.6, M.marbleB]] as const) b.box(v3(0, (y0 + y1) / 2, -HZ + d / 2), v3(hx, (y1 - y0) / 2, d / 2), m, { faces: 'xXyYZ' });
  for (const s of [-1, 1]) {
    b.box(v3(s * 13.7, 6.4, -HZ + 1.1), v3(0.4, 14.4, 1.1), M.brass, { faces: 'xXyYZ' });
    for (let k = 0; k < 3; k++) b.box(v3(s * (11.2 - k * 3), 22.4 + k * 1.6, -HZ + 0.8), v3(1.5 + k * 0.1, 1.4 + k * 1.2, 0.8 - k * 0.12), k % 2 ? M.marbleB : M.brass, { faces: 'xXyYZ' });
    b.box(v3(s * 9.6, -13.9, -HZ + 0.9), v3(3.9, 6.1, 0.9), M.wood, { faces: 'xXYZ' });
    for (let k = 0; k < 5; k++) b.box(v3(s * (6.8 + k * 1.4), -13.6, -HZ + 1.9), v3(0.28, 5.2, 0.14), M.brass, { faces: 'xXyYZ', collide: false });
  }
  b.box(v3(0, 21.7, -HZ + 1.1), v3(14.2, 0.35, 1.2), M.brass, { faces: 'xXyYZ' }); b.box(v3(0, -7.8, -HZ + 1.3), v3(14.2, 0.45, 1.5), M.brass, { faces: 'xXyYZ' });
  b.box(v3(0, 25.6, -HZ + 0.9), v3(3.6, 3.6, 0.9), M.brass, { faces: 'xXyYZ' });
  b.frame(LOGDOOR, P, 4, 4.5, 1.2, 0.7, 1.9, M.brass);
  // 412 sockets around the discs, each a brass ring with a dark hole
  const sockets = SOCKETS;
  for (const [x, y] of sockets) { b.push(v3(x, y, Bz - 0.16), Quat.axis(1, 0, 0, Math.PI / 2)); b.lathe(v3(), [[0.27, 0], [0.27, 0.2], [0.15, 0.24], [0.13, 0.06]], 8, [M.brass, M.brass, M.dark], { collide: false, occlude: false, dens: 0.8 }); b.pop(); }
  // dead cords: black loops between sockets, bundles that run up into the vault
  for (let i = 0; i < 130; i++) {
    const a = rng.pick(sockets), c = rng.pick(sockets), l = Math.hypot(a[0] - c[0], a[1] - c[1]); if (l < 2 || l > 11) continue;
    const out = 0.35 + rng.range(0, 0.5), A = v3(a[0], a[1], Bz + 0.08), C = v3(c[0], c[1], Bz + 0.08), A1 = v3(a[0], a[1] - 0.2, Bz + out), C1 = v3(c[0], c[1] - 0.2, Bz + out);
    b.cyl(A, A1, 0.1, 5, M.brass, { collide: false, occlude: false, dens: 0.6 }); b.cyl(C, C1, 0.1, 5, M.brass, { collide: false, occlude: false, dens: 0.6 });
    cable(A1, C1, rng.range(0.5, 2.2), 0.055, rng.next() < 0.6 ? M.rubber : M.cloth, 7, 4);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 26; i++) { const x = s * rng.range(4, 13), a = v3(x, 22.2, -HZ + rng.range(0.6, 1.8)), z = z0 + rng.range(4, 26); cable(a, v3(s * rng.range(2, 8), 33 - Math.abs(x) * 0.25, z), rng.range(1, 5), rng.range(0.07, 0.16), rng.next() < 0.75 ? M.rubber : M.cloth, 9, 5); }
  // operators' desks: three rows like the stalls of a choir
  const seats: Rooms['seats'] = [];
  for (const [r, y, half] of [[14, 0, 0.72], [20, 0.9, 0.62], [26, 1.8, 0.5]] as const) {
    const c = v3(0, FLOOR, -HZ - 1.5);
    for (const s of [-1, 1]) { // an aisle stays free in the middle
      const a0 = s < 0 ? -half - 0.32 : 0.32, a1 = s < 0 ? -0.32 : half + 0.32;
      if (y) b.lathe(c, [[r + 2.9, 0], [r + 2.9, y], [r - 1.6, y], [r - 1.6, 0]], 18, [M.wood, M.parquet, M.wood], { a0, a1, flat: true });
      b.lathe(c, [[r + 0.7, y], [r + 0.7, y + 1.05], [r - 0.1, y + 1.2], [r - 0.45, y + 2.7], [r - 0.75, y + 2.7], [r - 0.75, y]], 18, [M.wood, M.parquet, M.marbleB, M.brass, M.wood], { a0, a1, flat: true });
      for (const a of [a0, a1]) { const d = v3(Math.sin(a), 0, Math.cos(a)); b.box(add(c, add(scale(d, r), v3(0, y + 1.4, 0))), v3(0.14, 1.45, 0.95), M.brass, { q: Quat.look(d) }); if (y) b.box(add(c, add(scale(d, r + 0.65), v3(0, y / 2, 0))), v3(0.1, y / 2, 2.3), M.wood, { q: Quat.look(d) }); }
      const n = Math.round((r * (a1 - a0)) / 2.1);
      for (let i = 0; i < n; i++) {
        const a = a0 + ((i + 0.5) / n) * (a1 - a0), d = v3(Math.sin(a), 0, Math.cos(a)); seats.push({ p: add(c, add(scale(d, r + 1.6), v3(0, y, 0))), a, r, y });
        b.push(add(c, add(scale(d, r - 0.33), v3(0, y + 1.95, 0))), Quat.look(scale(d, -1)).mul(Quat.axis(1, 0, 0, -0.22)));
        for (let k = 0; k < 8; k++) b.box(v3(-0.7 + (k % 4) * 0.46, k < 4 ? 0.3 : -0.25, 0.08), v3(0.13, 0.13, 0.08), k === 3 ? M.brass : M.dark, { faces: 'xXyYZ', collide: false, dens: 0.8 });
        b.quad(v3(-0.75, 0.58, 0.1), v3(0.75, 0.58, 0.1), v3(0.75, 0.66, 0.1), v3(-0.75, 0.66, 0.1), { mat: M.amber, collide: false }); b.pop();
      }
    }
  }
  b.sign(v3(0, 28.2, -HZ + 1.95), P, 12, 1.3, SN + 0); b.sign(v3(0, -8.6, -HZ + 3), P, 6, 0.8, SN + 4); b.sign(v3(0, -6, HZ - 0.4), nZ, 9, 1, SN + 2);
  b.sign(v3(-SIDE + 0.4, -8.0, bayZ(4)), X, 6.4, 0.8, SN + 5); b.sign(v3(SIDE - 0.4, 8.2, bayZ(2)), nX, 6.4, 0.8, SN + 6); b.sign(v3(SIDE - 0.4, -8.0, bayZ(4)), nX, 6, 0.8, SN + 7); b.sign(v3(-SIDE + 0.4, 7.6, bayZ(1)), X, 5, 0.7, SN + 11);

  /* ---------------------------------------------------------------- way in */
  b.zone = Z.lift;
  paths.lift = new Path([v3(0, -13, 78), v3(0, -13, HZ)], nZ, nZ, 2.4);
  tunnel(b, paths.lift, { ...big, floor: M.carpet, low: M.brass, side: M.wood, high: M.plaster, ceil: M.plaster, strip: { mat: M.warm, every: 4, on: 1, phase: 2 }, rib: { mat: M.brass, every: 4, depth: 0.4, width: 0.6 } });
  b.poly(v3(0, -13, 78), nX, Y, oct(big.hw, big.hh, big.c), { mat: M.wood });
  b.box(v3(0, -13.4, 77.8), v3(3.6, 4.2, 0.25), M.brass, { faces: 'xXyYz' }); for (const s of [-1, 1]) b.box(v3(s * 1.7, -13.4, 77.5), v3(1.55, 3.8, 0.12), M.teal, { faces: 'xXyYz' });

  /* ---------------------------------------------------------------- battery room */
  b.zone = Z.battery;
  const BR = 17, by0 = FLOOR, bw = 2 * BR * Math.tan(Math.PI / 12), W = bays['w0:4'];
  paths.battery = new Path([W, v3(BAT.x + BR, -13, BAT.z)], nX, nX, 2.2);
  const staff: TunnelStyle = { ...mid, floor: M.concrete, low: M.hazard, side: M.concrete, high: M.dark, ceil: M.dark, strip: { mat: M.cool, every: 4, on: 1, phase: 1 }, rib: { mat: M.dark, every: 4, depth: 0.35, width: 0.5 }, pipes: [{ a: 2.2, b: 3.7, r: 0.22, mat: M.rubber }, { a: 1.6, b: 3.8, r: 0.16, mat: M.cloth }, { a: 2.8, b: 3.3, r: 0.18, mat: M.rubber }] };
  tunnel(b, paths.battery, staff);
  for (let k = 0; k < 12; k++) {
    const a = (k * Math.PI) / 6, d = v3(Math.sin(a), 0, Math.cos(a)), u = cross(Y, d).mul(-1), o = add(v3(BAT.x, by0, BAT.z), scale(d, BR)).addS(u, -bw / 2), hole = k === 3;
    b.wall(o, u, Y, bw, 15, hole ? { u: bw / 2, v: 7, ...mid } : null, { mat: M.marbleT }); b.wall(add(o, v3(0, 15, 0)), u, Y, bw, 7, null, { mat: M.concrete });
    const q = Quat.look(d), c = add(v3(BAT.x, by0, BAT.z), scale(d, BR));
    if (hole) b.frame(add(c, v3(0, 7, 0)), scale(d, -1), mid.hw, mid.hh, mid.c, 0.6, 0.6, M.hazard);
    else {
      b.push(c, q); // shelves of battery jars with a glowing level
      for (const [y, n] of [[0.5, 3], [6.4, 3]] as const) {
        b.box(v3(0, y, 1.3), v3(3.9, 0.22, 1.35), M.brass, { faces: 'xXyYZ' }); for (const s of [-1, 1]) b.box(v3(s * 3.75, y - 0.1 + (y > 1 ? -2.7 : -0.2), 1.3), v3(0.16, y > 1 ? 2.7 : 0.4, 1.2), M.dark, { faces: 'xXzZ' });
        for (let i = 0; i < n; i++) {
          const x = (i - 1) * 2.5, jar = v3(x, y + 0.2, 1.35);
          b.lathe(jar, [[1, 0], [1.05, 0.3], [1.05, 3.6], [0.8, 4.1], [0.45, 4.2], [0.45, 4.6], [0.02, 4.62]], 14, [M.brass, M.teal, M.teal, M.brass, M.brass, M.dark]);
          const lvl = 1.2 + rng.next() * 1.9; b.quad(v3(x - 0.16, y + 0.7, 2.43), v3(x + 0.16, y + 0.7, 2.43), v3(x + 0.16, y + 0.7 + lvl, 2.43), v3(x - 0.16, y + 0.7 + lvl, 2.43), { mat: M.aqua, collide: false }); b.box(v3(x, y + 2.1, 2.36), v3(0.26, 1.75, 0.05), M.brass, { faces: 'xXyYZ', collide: false });
          if (i) cable(add(jar, v3(0, 4.55, 0)), add(jar, v3(-2.5, 4.55, 0)), 0.5, 0.09, M.rubber, 5, 5);
        }
      }
      b.pop();
    }
    const pa = a + Math.PI / 12, pd = v3(Math.sin(pa), 0, Math.cos(pa)); b.push(add(v3(BAT.x, by0, BAT.z), scale(pd, BR / Math.cos(Math.PI / 12) - 0.35)), Quat.look(pd)); b.box(v3(0, 11, 0), v3(0.6, 11, 0.6), M.dark, { faces: 'xXZ' }); b.box(v3(0, 14.8, 0.1), v3(0.8, 0.4, 0.8), M.brass, { faces: 'xXyYZ' }); b.pop();
  }
  const fr = BR / Math.cos(Math.PI / 12) + 0.1, bc = v3(BAT.x, 0, BAT.z);
  b.lathe(bc, [[fr, by0], [5, by0]], 24, M.concrete, { flat: true }); b.lathe(bc, [[5.6, by0], [5.6, by0 + 0.6], [4.6, by0 + 0.9], [3.2, by0 + 0.9]], 32, [M.hazard, M.brass, M.grate]);
  b.lathe(bc, [[2.6, 12], [8, 10.6], [14, 6.4], [fr, 2]], 24, [M.dark, M.dark, M.brass]);
  for (let k = 0; k < 12; k++) { const a = ((k + 0.5) / 12) * TAU, d = v3(Math.sin(a), 0, Math.cos(a)); for (const [r0, y0, r1, y1] of [[17.4, 1.9, 14, 6.3], [14, 6.3, 8, 10.5], [8, 10.5, 2.6, 11.9]]) b.cyl(add(bc, add(scale(d, r0 - 0.1), v3(0, y0, 0))), add(bc, add(scale(d, r1 - 0.1), v3(0, y1, 0))), 0.3, 5, M.brass, { dens: 1 }); }
  // the column: fixed parts, the rings turn around it
  b.lathe(bc, [[3.2, by0 + 0.9], [3.6, by0 + 1.4], [3.6, ringY(2) - RING.h - 0.15]], 32, [M.brass, M.marbleB]);
  b.lathe(bc, [[RING.r - 0.3, ringY(2) - RING.h - 0.2], [RING.r - 0.3, RING.top + 0.2]], 24, M.rubber);
  b.lathe(bc, [[3.6, RING.top + 0.15], [3.6, RING.top + 1.6], [2.2, RING.top + 3], [2.2, 10.5], [3, 12]], 32, [M.marbleB, M.brass, M.dark, M.brass]);
  for (const y of [ringY(2) - RING.h - 0.15, RING.top + 0.15]) b.lathe(bc, [[3, y - 0.25], [3.75, y - 0.25], [3.75, y + 0.25], [3, y + 0.25]], 32, M.brass, { flat: true });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.3, d = v3(Math.sin(a), 0, Math.cos(a)), c = add(bc, add(scale(d, 10.5), v3(0, 3.6, 0))); b.lathe(c, [[1.1, 0], [0.3, 0.6], [0.06, 0.9], [0.04, 5]], 14, [M.brass, M.brass, M.dark]); b.lathe(c, [[0.05, 0.5], [1.05, 0.02]], 14, M.rubber, { occlude: false }); b.push(c); b.quad(v3(-0.55, 0.1, -0.55), v3(0.55, 0.1, -0.55), v3(0.55, 0.1, 0.55), v3(-0.55, 0.1, 0.55), { mat: M.warm }); b.pop(); }

  /* ---------------------------------------------------------------- long distance: the barrel */
  b.zone = Z.long;
  const E = bays['e1:2'], by = BAR.y, bz = BAR.z;
  paths.longIn = new Path([E, v3(BAR.x0, by, bz)], X, X, 2.2); tunnel(b, paths.longIn, staff);
  const out24 = circle(BAR.r, 24), qx = Quat.basis(v3(0, 0, -1), v3(1, 0, 0), v3(0, -1, 0)); // local y runs along +x
  annulus(b, v3(BAR.x0, by, bz), nZ, Y, out24, oct(mid.hw, mid.hh, mid.c), M.dark); annulus(b, v3(BAR_END, by, bz), P, Y, out24, oct(mid.hw, mid.hh, mid.c), M.dark);
  b.push(v3(BAR.x0, by, bz), qx);
  const cuts: [number, number][] = [[0, M.concrete]]; for (let i = 0; i < 4; i++) cuts.push([drumX(i) - BAR.half - BAR.x0, M.rubber], [drumX(i) + BAR.half - BAR.x0, M.marbleT]);
  cuts.push([BAR_END - BAR.x0, 0]);
  for (let i = 0; i < cuts.length - 1; i++) { const [y0, m] = cuts[i], y1 = cuts[i + 1][0]; b.lathe(v3(), [[BAR.r, y1], [BAR.r, y0]], 24, m); if (m !== M.rubber) for (const y of [y0 + 0.2, y1 - 0.2]) b.lathe(v3(), [[BAR.r - 0.02, y + 0.2], [BAR.r - 0.42, y + 0.14], [BAR.r - 0.42, y - 0.14], [BAR.r - 0.02, y - 0.2]], 24, M.brass, { flat: true }); }
  for (const [y, n] of [[(drumX(0) - BAR.half - BAR.x0) / 2, 8], ...[0, 1, 2].map((i) => [drumX(i) + BAR.half + 1 - BAR.x0, 8]), [BAR_END - 1.5 - BAR.x0, 8]] as [number, number][]) for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n) * TAU; b.push(v3(Math.sin(a) * (BAR.r - 0.1), y, Math.cos(a) * (BAR.r - 0.1)), Quat.basis(v3(Math.cos(a), 0, -Math.sin(a)), v3(0, 1, 0), v3(Math.sin(a), 0, Math.cos(a)))); b.quad(v3(1.1, -0.18, -0.06), v3(-1.1, -0.18, -0.06), v3(-1.1, 0.18, -0.06), v3(1.1, 0.18, -0.06), { mat: k % 2 ? M.warm : M.amber, collide: false }); b.pop(); }
  b.pop();
  // end station and the way back down to the hall, past the recorded calls
  const TX = BAR_END + 14, TR = 10;
  paths.longOut = new Path([v3(BAR_END, by, bz), v3(BAR_END + 6, by, bz)], X, X, 2); tunnel(b, paths.longOut, staff);
  const T = v3(BAR_END + 6 + TR, by, bz);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, d = v3(Math.sin(a), 0, Math.cos(a)), u = cross(Y, d).mul(-1), w = 2 * TR * Math.tan(Math.PI / 8), o = add(T, scale(d, TR)).addS(u, -w / 2);
    const hole = k === 6 ? { u: w / 2, v: 7, hw: mid.hw, hh: mid.hh, c: mid.c } : k === 0 ? { u: w / 2, v: 5.2, hw: 3.8, hh: 4, c: 1.2 } : null;
    b.wall(add(o, v3(0, -7, 0)), u, Y, w, 15, hole, { mat: M.marbleT }); if (hole) b.frame(add(add(T, scale(d, TR)), v3(0, hole.v - 7, 0)), scale(d, -1), hole.hw, hole.hh, hole.c, 0.5, 0.5, M.brass);
    else rack(add(T, add(scale(d, TR), v3(0, -7, 0))), Quat.look(d), 6.6, 11, 12, 9, 4);
    if (!hole) slot(add(T, add(scale(d, TR), v3(0, 6, 0))), scale(d, -1), 5, 0.7, M.warm);
  }
  b.poly(add(T, v3(0, -7, 0)), X, nZ, octN(TR), { mat: M.checker }); b.poly(add(T, v3(0, 8, 0)), X, P, octN(TR), { mat: M.coffer });
  void TX;
  paths.longBack = new Path([add(T, v3(0, -1.8, TR)), v3(T.x, 0.4, bz + 20), v3(T.x - 6, -4, bz + 31), v3(T.x - 20, -9.5, 24), v3(72, -13, 21.5), v3(CALLS.x + 9, -13, CALLS.z)], P, nX, 2.3);
  const back: TunnelStyle = { hw: 3.8, hh: 4, c: 1.2, floor: M.carpet, low: M.wood, side: M.wallpaper, high: M.wallpaper, ceil: M.plaster, strip: { mat: M.warm, every: 6, on: 1, phase: 2 }, rib: { mat: M.brass, every: 6, depth: 0.25, width: 0.35 } };
  tunnel(b, paths.longBack, back);

  /* ---------------------------------------------------------------- unanswered calls */
  b.zone = Z.calls;
  const CR = 9, cw = 2 * CR * Math.tan(Math.PI / 8);
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, d = v3(Math.sin(a), 0, Math.cos(a)), u = cross(Y, d).mul(-1), o = add(CALLS, scale(d, CR)).addS(u, -cw / 2), hole = k === 2 || k === 6;
    b.wall(add(o, v3(0, -7, 0)), u, Y, cw, 14, hole ? { u: cw / 2, v: 7, hw: 3.6, hh: 4, c: 1.2 } : null, { mat: M.wallpaper }); const c = add(CALLS, scale(d, CR));
    if (hole) b.frame(c, scale(d, -1), 3.6, 4, 1.2, 0.5, 0.4, M.brass);
    else { b.push(add(c, v3(0, -7, 0)), Quat.look(d)); b.box(v3(0, 4.6, 0.3), v3(3.5, 4.4, 0.3), M.wood, { faces: 'xXYZ' }); for (let j = 0; j <= 4; j++) b.box(v3(0, 1 + j * 1.9, 0.85), v3(3.5, 0.07, 0.4), M.brass, { faces: 'xXyYZ', dens: 1.5 }); b.pop(); }
  }
  b.poly(add(CALLS, v3(0, -7, 0)), X, nZ, octN(CR), { mat: M.carpet }); b.poly(add(CALLS, v3(0, 7, 0)), X, P, octN(CR), { mat: M.coffer });
  b.lathe(add(CALLS, v3(0, 5.6, 0)), [[2.2, 0], [2.4, 0.3], [2.4, 1.4]], 24, [M.brass, M.brass]); b.push(add(CALLS, v3(0, 5.58, 0))); b.quad(v3(-1.5, 0, -1.5), v3(1.5, 0, -1.5), v3(1.5, 0, 1.5), v3(-1.5, 0, 1.5), { mat: M.warm }); b.pop();
  paths.calls = new Path([v3(CALLS.x - CR, -13, 21), v3(33, -13, 17.5), v3(SIDE, -13, 14)], nX, nX, 2); tunnel(b, paths.calls, { ...back, hw: 3.6 });
  // the opening in the hall is wider than this passage
  annulus(b, v3(SIDE + 0.02, -13, 14), P, Y, oct(mid.hw + 0.1, mid.hh + 0.1, mid.c), oct(3.6, 4, 1.2), M.brass);

  /* ---------------------------------------------------------------- workshop on the west gallery */
  b.zone = Z.hall;
  { const c = v3(-SIDE, 3, bayZ(1)), p = new Path([c, v3(-SIDE - 9, 3, bayZ(1))], nX, nX, 2.2); tunnel(b, p, { hw: 3.6, hh: 3.6, c: 1.1, floor: M.grate, low: M.hazard, side: M.concrete, high: M.dark, ceil: M.dark, strip: { mat: M.warm, every: 2, on: 1 } }); b.poly(v3(-SIDE - 9, 3, bayZ(1)), nZ, Y, oct(3.6, 3.6, 1.1), { mat: M.hazard }); paths.workshop = p; }

  /* ---------------------------------------------------------------- door log */
  b.zone = Z.log;
  const L = LOG, lx = L.hx, lz0 = L.c.z - L.hz, lz1 = L.c.z + L.hz, lh = L.y1 - L.y0;
  paths.log = new Path([LOGDOOR, v3(0, -13.5, lz1)], nZ, nZ, 2.1); tunnel(b, paths.log, { hw: 4, hh: 4.5, c: 1.2, floor: M.carpet, low: M.wood, side: M.wood, high: M.wood, ceil: M.brass });
  b.wall(v3(lx, L.y0, lz1), nX, Y, lx * 2, lh, { u: lx, v: 6.5, hw: 4, hh: 4.5, c: 1.2 }, { mat: M.wood }); b.wall(v3(-lx, L.y0, lz0), X, Y, lx * 2, lh, null, { mat: M.dark });
  b.wall(v3(-lx, L.y0, lz1), nZ, Y, L.hz * 2, lh, null, { mat: M.wood }); b.wall(v3(lx, L.y0, lz0), P, Y, L.hz * 2, lh, null, { mat: M.wood });
  b.wall(v3(-lx, L.y0, lz1), X, nZ, lx * 2, L.hz * 2, null, { mat: M.carpet }); b.wall(v3(-lx, L.y1, lz0), X, P, lx * 2, L.hz * 2, null, { mat: M.coffer });
  b.frame(v3(0, -13.5, lz1), nZ, 4, 4.5, 1.2, 0.5, 0.4, M.brass);
  // card index drawers up to the ceiling
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    b.push(v3(s * lx, L.y0, lz0 + 3.4 + i * 4.1), Quat.look(v3(s, 0, 0))); b.box(v3(0, 7.4, 0.45), v3(1.95, 7.4, 0.45), M.case, { faces: 'xXYZ' });
    for (let j = 0; j < 14; j++) for (let k = 0; k < 4; k++) { const o = rng.next() < 0.06 ? 0.45 : 0.04, x = -1.42 + k * 0.95, y = 0.7 + j * 1.0; b.box(v3(x, y, 0.9 + o / 2), v3(0.41, 0.42, o / 2 + 0.02), M.wood, { faces: 'xXyYZ', collide: false, dens: 1 }); b.box(v3(x, y - 0.05, 0.96 + o), v3(0.12, 0.05, 0.04), M.brass, { faces: 'xXyYZ', collide: false, dens: 0.6 }); }
    b.pop();
  }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) slot(v3(s * lx, -3.9, lz0 + 3.6 + i * 5.4), v3(-s, 0, 0), 4.2, 0.4, M.warm);
  b.box(v3(0, -10.7, lz0 + 0.25), v3(8.6, 5.1, 0.25), M.brass, { faces: 'xXyYZ' }); b.box(v3(0, -10.7, lz0 + 0.55), v3(8.25, 4.75, 0.06), M.dark, { faces: 'xXyYZ' });
  for (const x of [-5, 0, 5]) { b.push(v3(x, L.y1 - 0.12, -61)); b.quad(v3(-0.9, 0, -0.3), v3(0.9, 0, -0.3), v3(0.9, 0, 0.3), v3(-0.9, 0, 0.3), { mat: M.warm }); b.pop(); }

  /* ---------------------------------------------------------------- the climb */
  b.zone = Z.riser;
  const H = v3(40, 0, 130), HR = 30, hy0 = 88, climb = 0.215, turns = 1.5;
  paths.riser = new Path([ROSE, v3(0, 14.6, 60), v3(0, 22, 74), v3(3, 42, 84), v3(7, 64, 93), v3(10, 80, 107), v3(10, hy0, H.z)], P, v3(0, climb, 1).norm(), 2.4);
  tunnel(b, paths.riser, { ...rose, floor: M.dark, low: M.hazard, side: M.concrete, high: M.dark, ceil: M.dark, strip: { mat: M.red, every: 6, on: 1, phase: 3 }, floorStrip: { mat: M.amber, every: 6, on: 1 }, rib: { mat: M.brass, every: 6, depth: 0.5, width: 0.6 }, pipes: [-5, -4.4, -3.7, 5, 4.3].map((a, i) => ({ a, b: -6.6 + (i % 2) * 0.3, r: 0.3 - (i % 3) * 0.06, mat: i % 2 ? M.cloth : M.rubber })).concat([-3, -1.8, -0.6, 0.7, 2, 3].map((a, i) => ({ a, b: 6.9 - (i % 3) * 0.3, r: 0.22 + (i % 2) * 0.1, mat: i % 3 ? M.rubber : M.brass }))) });
  b.zone = Z.floor;
  const hel = (t: number) => { const a = Math.PI - t * TAU; return v3(H.x + HR * Math.cos(a), hy0 + HR * t * TAU * climb, H.z + HR * Math.sin(a)); }, hp: V3[] = [];
  for (let i = 0; i <= turns * 12; i++) hp.push(hel(i / 12));
  const top = hp[hp.length - 1]; paths.floor = new Path(hp, v3(0, climb, 1).norm(), v3(0, climb, -1).norm(), 2.4);
  // the corridor is lower than the riser: a collar joins both
  const cor = { hw: 5, hh: 4.4, c: 1.1 };
  { const f = v3(0, climb, 1).norm(), r = cross(f, Y).norm(), u = cross(r, f); annulus(b, hp[0], r, u, oct(rose.hw + 0.03, rose.hh + 0.03, rose.c), oct(cor.hw, cor.hh, cor.c), M.concrete); }
  tunnel(b, paths.floor, { ...cor, floor: M.carpet, low: M.wood, side: M.wallpaper, high: M.plaster, ceil: M.plaster, strip: { mat: M.warm, every: 5, on: 1, phase: 2 }, rib: { mat: M.wood, every: 5, depth: 0.22, width: 0.4 } });
  b.zone = Z.stairs;
  // stairwell: eight walls, steps along them, open in the middle
  const wc = v3(WELL.x, 0, WELL.z), ww = 2 * WR * Math.tan(Math.PI / 8), inY = top.y + 4.6, outY = WY1 - 9;
  paths.wellIn = new Path([top, v3(WELL.x, inY - 0.6, 112), v3(WELL.x, inY, WELL.z + WR)], v3(0, climb, -1).norm(), nZ, 2.2); tunnel(b, paths.wellIn, { ...cor, floor: M.carpet, low: M.wood, side: M.wood, high: M.plaster, ceil: M.plaster, strip: { mat: M.warm, every: 3, on: 1 } });
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, d = v3(Math.sin(a), 0, Math.cos(a)), u = cross(Y, d).mul(-1), o = add(wc, scale(d, WR)).addS(u, -ww / 2);
    let y = WY0; const parts: [number, { v: number; hw: number; hh: number; c: number } | null][] = [];
    if (k === 0) parts.push([inY + 8, { v: inY - WY0, ...cor }]); if (k === 4) parts.push([outY - 8, null], [WY1, { v: 8, hw: 5, hh: 5, c: 2 }]);
    while ((parts.length ? parts[parts.length - 1][0] : y) < WY1 - 0.1) { const l = parts.length ? parts[parts.length - 1][0] : y; parts.push([Math.min(WY1, l + 24), null]); }
    for (const [y1, h] of parts) { b.wall(add(o, v3(0, y, 0)), u, Y, ww, y1 - y, h ? { u: ww / 2, ...h } : null, { mat: M.marbleT }); if (h) b.frame(add(add(wc, scale(d, WR)), v3(0, y + h.v, 0)), scale(d, -1), h.hw, h.hh, h.c, 0.6, 0.5, M.brass); y = y1; }
    for (let yy = WY0 + 12; yy < WY1 - 8; yy += 18) if (!(k === 0 && Math.abs(yy - inY) < 8) && !(k === 4 && Math.abs(yy - outY) < 8)) slot(add(add(wc, scale(d, WR)), v3(0, yy + k * 2.25, 0)), scale(d, -1), 1, 4.2, k % 2 ? M.warm : M.amber);
  }
  b.poly(v3(wc.x, WY0, wc.z), X, nZ, octN(WR), { mat: M.checker }); b.poly(v3(wc.x, WY1, wc.z), X, P, octN(WR), { mat: M.coffer });
  { const n = 150, y0 = inY + 6, y1 = outY - 6; for (let i = 0; i < n; i++) { const t = i / n, a = 0.9 + t * TAU * 3.2, y = y0 + (y1 - y0) * t, d = v3(Math.sin(a), 0, Math.cos(a)), q = Quat.look(d); b.box(add(wc, add(scale(d, 11.3), v3(0, y, 0))), v3(0.82, 0.16, 1.9), M.marbleB, { q, dens: 1.6 }); b.box(add(wc, add(scale(d, 9.45), v3(0, y + 0.7, 0))), v3(0.05, 0.6, 0.05), M.brass, { q, dens: 0.8, collide: false, faces: 'xXzZ' }); const a2 = a + (TAU * 3.2) / n, d2 = v3(Math.sin(a2), 0, Math.cos(a2)); b.cyl(add(wc, add(scale(d, 9.45), v3(0, y + 1.3, 0))), add(wc, add(scale(d2, 9.45), v3(0, y + 1.3 + (y1 - y0) / n, 0))), 0.07, 5, M.brass, { dens: 0.8, collide: false }); } }
  b.zone = Z.main;
  paths.main = new Path([v3(WELL.x, outY, WELL.z - WR), v3(68, outY + 2, 52), v3(52, outY + 10, 26), v3(22, outY + 20, 8), v3(-12, outY + 30, 14), v3(-34, outY + 41, 40), v3(-32, outY + 52, 74), v3(-6, outY + 63, 96), v3(28, outY + 74, 90), v3(54, outY + 84, 66), v3(66, LOCK.y - 1, 44), v3(LOCK.x, LOCK.y, LOCK.z + 20)], nZ, nZ, 2.4);
  tunnel(b, paths.main, { hw: 5, hh: 5, c: 2, floor: M.dark, low: M.teal, side: M.concrete, high: M.teal, ceil: M.dark, strip: { mat: M.cool, every: 7, on: 1 }, floorStrip: { mat: M.aqua, every: 7, on: 1 }, rib: { mat: M.brass, every: 7, depth: 0.45, width: 0.7 } });
  b.zone = Z.lock;
  { // the last hall, with a round gate that does not open
    const c = LOCK, hx = 13, hy = 9, hz = 20; b.wall(v3(c.x + hx, c.y - hy, c.z + hz), nX, Y, hx * 2, hy * 2, { u: hx, v: hy, hw: 5, hh: 5, c: 2 }, { mat: M.concrete }); b.wall(v3(c.x - hx, c.y - hy, c.z - hz), X, Y, hx * 2, hy * 2, null, { mat: M.dark });
    b.wall(v3(c.x - hx, c.y - hy, c.z + hz), nZ, Y, hz * 2, hy * 2, null, { mat: M.concrete }); b.wall(v3(c.x + hx, c.y - hy, c.z - hz), P, Y, hz * 2, hy * 2, null, { mat: M.concrete });
    for (const [x, w, m] of [[-hx, 9, M.concrete], [-4, 8, M.grate], [4, 9, M.concrete]]) b.wall(v3(c.x + x, c.y - hy, c.z + hz), X, nZ, w, hz * 2, null, { mat: m }); b.wall(v3(c.x - hx, c.y + hy, c.z - hz), X, P, hx * 2, hz * 2, null, { mat: M.dark });
    b.push(v3(c.x, c.y, c.z - hz), Quat.axis(1, 0, 0, Math.PI / 2)); b.lathe(v3(), [[8.2, 0], [8.2, 1], [7.4, 1.2], [7.4, 0.7], [6.6, 0.7], [6.2, 1.3], [2.2, 1.7], [2, 2.4], [0.02, 2.4]], 32, [M.brass, M.brass, M.dark, M.hazard, M.teal, M.teal, M.brass, M.brass]); b.pop();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box(v3(c.x + Math.cos(a) * 4.2, c.y + Math.sin(a) * 4.2, c.z - hz + 1.7), v3(2.3, 0.35, 0.3), M.brass, { q: Quat.axis(0, 0, 1, a) }); }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = c.z - 14 + i * 9.5; b.box(v3(c.x + s * (hx - 0.5), c.y, z), v3(0.5, hy, 0.7), M.dark, { faces: 'xXzZ' }); slot(v3(c.x + s * hx, c.y + 3, z + 4.7), v3(-s, 0, 0), 4.2, 0.6, i % 2 ? M.red : M.amber); }
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) slot(v3(c.x + s * hx, c.y - 7.6, c.z - 9.3 + i * 9.5), v3(-s, 0, 0), 5.4, 0.3, M.amber); for (const s of [-1, 1]) slot(v3(c.x + s * 10.2, c.y, c.z - hz), v3(0, 0, 1), 0.5, 9, M.warm);
    b.sign(v3(c.x, c.y + 8.2, c.z - hz + 0.4), P, 5, 0.8, SN + 10);
    paths.lock = new Path([v3(c.x, c.y, c.z + hz), v3(c.x, c.y, c.z - 10)], nZ, nZ, 3);
  }
  // bulkheads on the way: between riser and corridor, before the stairwell, in the water main
  const onPath = (p: Path, s: number) => { const a = p.at(s); bulk.push({ p: a.p, t: a.t }); };
  onPath(paths.floor, 5); onPath(paths.wellIn, paths.wellIn.len - 6); onPath(paths.main, paths.main.len * 0.52);
  return { paths, q: { board: new Quat() }, bulk, seats };
}
/** Regular octagon outline with inner radius r, matching the eight walls of a round room. */
function octN(r: number): [number, number][] { const R = r / Math.cos(Math.PI / 8); return Array.from({ length: 8 }, (_, i) => { const a = ((i + 0.5) / 8) * TAU; return [R * Math.cos(a), R * Math.sin(a)] as [number, number]; }); }
void sub; void FIXED; void STEPS; void contact;
