import { DECK, PRINT, Room, SIGN, TAU, WALNUT, X, Y, Z, add, cross, nX, nZ, pZ, scale, v3, Quat, V3 } from './arrivals-kit';
import { Path, oct, tunnel } from './builder';
import { M, addMat } from './materials';
import type { EmitterDef, LampDef, ThingDef } from './types';
import { portalsS } from './arrivals-beach';

type Out = { things: ThingDef[]; emitters: EmitterDef[]; lamps: LampDef[] };
export const H = { x0: -34, x1: 34, z0: -302, z1: -250, y0: -44, y1: -18 };
const FLOOR = addMat('concrete', 'arr-floor', { tint: [1.15, 1.05, 0.95], gloss: 0.45 });
/** middle of the lost and found, seen from its door */
export const LOST = v3(-21.5, H.y0, H.z0);

export function baggage(r: Room, out: Out) {
  const { b, rng } = r, hx = H.x1 - H.x0, hz = H.z1 - H.z0, hy = H.y1 - H.y0, belt = { hw: 3.4, hh: 3.4, c: 1 }; b.zone = Z.hall;
  b.wall(v3(H.x1, H.y0, H.z1), nX, Y, hx, hy, { u: H.x1, v: 12, ...portalsS[6] }, { mat: M.concrete });
  r.arch(v3(H.x0, H.y0, H.z0), X, 25, hy, 4.4, 6.6, 1, M.concrete); b.wall(v3(-9, H.y0, H.z0), X, Y, 43, hy, { u: 9, v: 12, hw: 5, hh: 5, c: 2 }, { mat: M.concrete });
  b.wall(v3(H.x0, H.y0, H.z1), nZ, Y, hz, hy, { u: H.z1 + 268, v: 18, ...belt }, { mat: M.dark }); b.wall(v3(H.x1, H.y0, H.z0), pZ, Y, hz, hy, { u: -284 - H.z0, v: 18, ...belt }, { mat: M.dark });
  b.wall(v3(H.x0, H.y0, H.z1), X, nZ, hx, hz, null, { mat: FLOOR }); b.wall(v3(H.x0, H.y1, H.z0), X, pZ, hx, hz, null, { mat: M.dark });
  b.frame(v3(0, -32, H.z1), nZ, 3.6, 3.6, 1.2, 0.6, 0.5, M.hazard); b.frame(v3(0, -32, H.z0), pZ, 5, 5, 2, 0.8, 0.7, M.brass); b.frame(v3(0, -32, H.z0), pZ, 5.8, 5.8, 2.33, 0.7, 0.35, M.marbleB); b.frame(v3(H.x0, -26, -268), X, 3.4, 3.4, 1, 0.6, 0.5, M.hazard); b.frame(v3(H.x1, -26, -284), nX, 3.4, 3.4, 1, 0.6, 0.5, M.hazard);
  const beltSt = { ...belt, floor: M.rubber, low: M.hazard, side: M.dark, high: M.dark, ceil: M.dark, strip: { mat: M.amber, every: 4, on: 1 } };
  tunnel(b, new Path([v3(H.x0, -26, -268), v3(H.x0 - 16, -26, -268)], nX, nX, 2.3), beltSt); b.poly(v3(H.x0 - 16, -26, -268), nZ, Y, oct(3.4, 3.4, 1), { mat: M.rubber });
  tunnel(b, new Path([v3(H.x1, -26, -284), v3(H.x1 + 16, -26, -284)], X, X, 2.3), beltSt); b.poly(v3(H.x1 + 16, -26, -284), pZ, Y, oct(3.4, 3.4, 1), { mat: M.rubber });
  b.sign(v3(H.x0 + 0.2, -21.2, -268), X, 4, 0.9, 14); b.sign(v3(H.x1 - 0.2, -21.2, -284), nX, 4, 0.9, 15); b.sign(v3(0, -25.0, H.z0 + 0.4), pZ, 11, 1.2, 8); b.sign(v3(20, -30, H.z0 + 0.3), pZ, 9, 1, 11);
  /* ---------------------------------------------------------------- walls: base, bands, ribs, pipes */
  const run = (o: V3, n: V3, len: number, gaps: [number, number][], f?: (x: number) => void) => r.at(o, n, () => {
    let x = -len / 2; const seg: [number, number][] = []; for (const [a, e] of gaps) { seg.push([x, a]); x = e; } seg.push([x, len / 2]);
    for (const [a, e] of seg) { b.box(v3((a + e) / 2, 0.3, 0.12), v3((e - a) / 2, 0.3, 0.14), M.hazard, { faces: 'xXYZ' }); b.box(v3((a + e) / 2, 2.6, 0.1), v3((e - a) / 2, 0.12, 0.12), M.brass, { faces: 'xXyYZ' }); }
    b.box(v3(0, 12 + (gaps.length ? 8.4 : 0), 0.1), v3(len / 2, 0.1, 0.12), M.brass, { faces: 'yYZ' });
    for (let i = 0; i <= Math.round(len / 8); i++) { const q = -len / 2 + 0.6 + (i * (len - 1.2)) / Math.round(len / 8); if (gaps.some(([a, e]) => q > a - 1.2 && q < e + 1.2)) continue; b.box(v3(q, hy / 2, 0.25), v3(0.3, hy / 2, 0.28), M.dark, { faces: 'xXZ' }); f?.(q); }
  });
  run(v3(0, H.y0, H.z0), pZ, hx, [[-26.2, -16.8], [-7.4, 7.4]]); run(v3(0, H.y0, H.z1), nZ, hx, []); run(v3(H.x0, H.y0, -276), X, hz, []); run(v3(H.x1, H.y0, -276), nX, hz, []);
  for (const [y, R, m] of [[-20.2, 0.35, M.brass], [-21.1, 0.2, M.teal], [-19.6, 0.16, M.dark]] as const) for (const s of [-1, 1]) b.cyl(v3(-33, y, s < 0 ? H.z0 + 0.7 : H.z1 - 0.7), v3(33, y, s < 0 ? H.z0 + 0.7 : H.z1 - 0.7), R, 8, m, { dens: 1 });
  // pillars, beams, hanging lamps
  for (const px of [-16, 16]) for (const pz of [-264, -288]) {
    b.box(v3(px, (H.y0 + H.y1) / 2, pz), v3(1.4, hy / 2, 1.4), M.concrete, { faces: 'xXzZ' }); b.box(v3(px, H.y0 + 1.4, pz), v3(1.7, 1.4, 1.7), M.hazard, { faces: 'xXzZY' }); b.box(v3(px, -24, pz), v3(1.75, 0.4, 1.75), M.brass); b.box(v3(px, H.y0 + 2.95, pz), v3(1.55, 0.12, 1.55), M.brass);
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) b.box(v3(px + x * 1.4, -33, pz + z * 1.4), v3(0.12, 7.4, 0.12), M.brass, { faces: 'xXzZ', dens: 1.5 });
    for (const s of [-1, 1]) b.quad(v3(px + s * 1.42, -26.6, pz + s * 0.6), v3(px + s * 1.42, -26.6, pz - s * 0.6), v3(px + s * 1.42, -24.8, pz - s * 0.6), v3(px + s * 1.42, -24.8, pz + s * 0.6), { mat: M.amber });
  }
  for (const pz of [-258, -264, -270, -276, -282, -288, -294]) b.box(v3(0, H.y1 - 1, pz), v3(hx / 2, 0.8, 0.45), M.dark, { faces: 'yzZ' }); for (const px of [-22, -8, 8, 22]) b.box(v3(px, H.y1 - 0.5, -276), v3(0.9, 0.45, hz / 2), M.teal, { faces: 'xXy' });
  const lampAt = (lx: number, y: number, lz: number, s = 1) => { b.lathe(v3(lx, y, lz), [[2.2 * s, 0], [0.5 * s, 1.1 * s], [0.15, 1.4 * s], [0.05, H.y1 - y - 0.2]], 24, [M.brass, M.brass, M.dark]); b.lathe(v3(lx, y, lz), [[0.05, 0.9 * s], [2.1 * s, 0.02]], 24, M.plaster, { occlude: false }); b.quad(v3(lx - s, y + 0.3, lz - s), v3(lx + s, y + 0.3, lz - s), v3(lx + s, y + 0.3, lz + s), v3(lx - s, y + 0.3, lz + s), { mat: M.warm }); };
  for (const [lx, lz] of [[-8, -270], [-24, -290], [24, -262], [-24, -260], [24, -292], [0, -258], [25, -276], [-26, -275]] as const) lampAt(lx, -26.5, lz); for (const x of [-4, 0, 4]) lampAt(x, -37.4, -286, 0.6); for (const [x, z] of [[-10, -278], [11, -268]]) lampAt(x, -34, z, 0.8);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const z = -256.5 - i * 13; r.at(v3(s < 0 ? H.x0 : H.x1, -34, z), v3(-s, 0, 0), () => { b.box(v3(0, 0, 0.25), v3(2.4, 0.25, 0.28), M.brass, { faces: 'xXyYZ' }); b.quad(v3(-2.2, 0.27, 0.5), v3(2.2, 0.27, 0.5), v3(2.2, 0.27, 0.05), v3(-2.2, 0.27, 0.05), { mat: i % 2 ? M.amber : M.cool }); }); }
  // lines on the floor
  for (const x of [-7.6, 7.6]) b.box(v3(x, H.y0 + 0.006, -276), v3(0.14, 0.008, 25), M.hazard, { faces: 'Y', collide: false, dens: 1 });

  /* ---------------------------------------------------------------- two carousels with their belts */
  [[-10, -278, -1], [11, -268, 1]].forEach(([x, z, s]) => {
    const y = H.y0; b.lathe(v3(x, y, z), [[7, 0], [7, 1.0], [7.15, 1.1], [7.15, 1.22], [6.7, 1.45], [4.2, 1.9], [4, 2.6], [1.5, 3.6], [1.5, 4.4], [1.2, 4.6], [0.05, 4.7]], 48, [M.dark, M.brass, M.brass, M.brass, M.rubber, M.brass, M.teal, M.brass, M.dark, M.dark]); b.lathe(v3(x, y, z), [[4.02, 2.3], [3.98, 2.5]], 48, M.aqua, {});
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; b.box(v3(x + Math.sin(a) * 5.45, y + 1.69, z + Math.cos(a) * 5.45), v3(0.03, 0.02, 1.2), M.brass, { q: Quat.axis(0, 1, 0, a).mul(Quat.axis(1, 0, 0, 0.18)), faces: 'xXY', collide: false, dens: 1.5 }); }
    const ms = ['case1', 'case2', 'trunk', 'case3', 'case4', 'hatbox', 'case2', 'trunk', 'case1', 'hatbox', 'case3']; ms.forEach((m, i) => { const a = (i / ms.length) * TAU + rng.range(-0.15, 0.15), R = rng.range(5.2, 5.7); r.props.push({ m, p: v3(x + Math.sin(a) * R, y + 1.68 + (5.45 - R) * 0.18 + 0.05, z + Math.cos(a) * R), yaw: a + rng.range(-0.5, 0.5) }); });
    // slide from the belt in the wall down to the carousel
    const A = v3(s * 33.8, -29.7, s < 0 ? -268 : -284), B = v3(x + s * 6.2, y + 3.1, z + (s < 0 ? 3.2 : -3.6)), d = add(B, scale(A, -1)), l = d.len(), t = scale(d, 1 / l), w = cross(t, Y).norm(), up = cross(w, t); b.push(add(A, scale(d, 0.5)), Quat.basis(w, up, scale(t, -1)));
    b.box(v3(0, -0.15, 0), v3(1.5, 0.15, l / 2), M.dark, { top: M.rubber }); for (const q of [-1, 1]) { b.box(v3(q * 1.55, 0.2, 0), v3(0.08, 0.4, l / 2), M.hazard); b.box(v3(q * 1.55, 0.65, 0), v3(0.1, 0.05, l / 2), M.brass); } for (let i = 0; i < 8; i++) b.box(v3(0, 0.02, -l / 2 + ((i + 0.5) * l) / 8), v3(1.45, 0.03, 0.06), M.brass, { faces: 'Yz', collide: false, dens: 1 }); b.pop();
    for (const k of [0.3, 0.66]) { const p = add(A, scale(d, k)); b.cyl(v3(p.x, y, p.z), v3(p.x, p.y - 0.3, p.z), 0.22, 8, M.hazard, { dens: 1 }); }
  });

  /* ---------------------------------------------------------------- sixty-three suitcases */
  r.at(v3(0, H.y0, -288), pZ, () => {
    b.box(v3(0, 0.16, 0), v3(6.2, 0.16, 4.1), WALNUT, { faces: 'xXzZ', top: M.carpet }); b.box(v3(0, 0.325, 0), v3(6.1, 0.005, 4), M.carpet, { faces: 'Y' }); for (const s of [-1, 1]) { b.box(v3(0, 0.3, s * 4.1), v3(6.25, 0.05, 0.06), M.brass); b.box(v3(s * 6.2, 0.3, 0), v3(0.06, 0.05, 4.1), M.brass); }
    const ms = ['case1', 'case2', 'case3', 'case4', 'trunk', 'case2', 'case1', 'case4']; for (let i = 0; i < 63; i++) { const x = -5 + (i % 9) * 1.25, z = 3.1 - Math.floor(i / 9) * 1.08; r.put(ms[(i * 5 + (i >> 3)) % 8], x, 0.34, z); b.box(v3(x, 0.4, z + 0.42), v3(0.17, 0.045, 0.012), M.brass, { q: Quat.axis(1, 0, 0, -0.5), faces: 'YZ', collide: false, dens: 2 }); }
    for (const s of [-1, 1]) { b.cyl(v3(s * 2.6, 0, 4.7), v3(s * 2.6, 1.35, 4.7), 0.06, 6, M.brass, { dens: 1 }); for (let i = 0; i < 3; i++) r.put('rope', s * 3.4 + (s < 0 ? -2.8 : 0) + i * 1.4 - (s < 0 ? 0.1 : 0), 0, 5.1); } b.sign(v3(0, 1.2, 4.7), pZ, 5.4, 0.54, SIGN.cases);
    r.put('clock', 0, 1.9, 4.65, 0, { fixed: true, s: 0.9 });
  });

  /* ---------------------------------------------------------------- landing in front of the lift, with the guest book */
  r.at(v3(0, -37.4, H.z0), pZ, () => {
    b.box(v3(0, -0.25, 3.4), v3(8, 0.25, 3.4), M.marbleB, { faces: 'xXyZ', top: M.tile }); b.wall(v3(-8, 0.001, 6.8), X, nZ, 16, 6.8, null, { mat: M.checker }); b.box(v3(0, -0.14, 6.85), v3(8.1, 0.08, 0.1), M.brass); for (const s of [-1, 1]) { b.box(v3(s * 8.05, -0.14, 3.4), v3(0.08, 0.08, 3.4), M.brass); b.box(v3(s * 6.6, -3.5, 5.6), v3(0.5, 3.1, 0.5), M.marbleT, { faces: 'xXzZ' }); b.box(v3(s * 6.6, -6.3, 5.6), v3(0.65, 0.3, 0.65), M.brass, { faces: 'xXzZY' }); b.box(v3(s * 6.6, -0.6, 5.6), v3(0.65, 0.15, 0.65), M.brass); }
    // stairs down to the floor on the right
    for (let i = 0; i < 13; i++) b.box(v3(8.35 + i * 0.36, -0.25 - i * 0.505, 2), v3(0.2, 0.25, 1.4), M.marbleB, { faces: 'xXYzZ', dens: 2 });
    for (let i = 0; i < 10; i++) if (i < 4 || i > 5) r.put('rail', -6.9 + i * 1.53, 0, 6.6, 0, { fixed: true }); for (const s of [-1, 1]) { for (let i = 0; i < (s < 0 ? 4 : 2); i++) r.put('rail', s * 7.8, 0, (s < 0 ? 0.8 : 4.4) + i * 1.53, Math.PI / 2, { fixed: true }); r.put('newel', s * 7.8, 0, 6.6, 0, { fixed: true }); r.put('newel', s * 1.35, 0, 6.6, 0, { fixed: true }); }
    // lectern with the open book
    b.box(v3(0, 0.55, 4.6), v3(0.55, 0.55, 0.35), WALNUT, { dens: 3 }); b.box(v3(0, 0.08, 4.6), v3(0.65, 0.08, 0.45), M.brass); b.push(v3(0, 1.28, 4.62), Quat.axis(1, 0, 0, -0.95)); b.box(v3(0, 0, 0), v3(1.05, 0.72, 0.06), WALNUT, { dens: 3 }); b.box(v3(0, -0.74, 0.1), v3(1.05, 0.04, 0.12), M.brass, { dens: 2 }); r.picture(PRINT, 2, 4, 0, 2, v3(0, 0, 0.07), 1.9, 1.3, 0); b.pop(); r.put('tablelamp', 1.55, 0.57, 4.6, 0, { s: 1.2 }); r.put('side', 1.55, 0, 4.6); r.put('bell', -1.5, 0.57, 4.75); r.put('side', -1.5, 0, 4.6);
    for (const s of [-1, 1]) { r.put('urn', s * 6.6, 0, 1.0); r.put('broad', s * 6.6, 1.31, 1.0); r.put('torch', s * 6.7, 0, 2.6); r.put('bench', s * 6.8, 0, 4.4, -s * Math.PI / 2); }
  });

  /* ---------------------------------------------------------------- shelves along the walls, loose stock */
  const rack = (o: V3, n: V3, len: number, full: number) => r.at(o, n, () => {
    for (let i = 0; i <= len / 3; i++) for (const z of [0.35, 1.55]) b.box(v3(-len / 2 + i * 3, 3.1, z), v3(0.06, 3.1, 0.06), M.hazard, { faces: 'xXzZ', dens: 1 }); for (const y of [0.35, 1.95, 3.55, 5.15]) { b.box(v3(0, y, 0.95), v3(len / 2 + 0.05, 0.05, 0.7), M.dark, { dens: 1.5 }); b.box(v3(0, y, 1.66), v3(len / 2 + 0.05, 0.08, 0.02), M.brass, { faces: 'yYZ', dens: 1, collide: false }); }
    const ms = ['trunk', 'case1', 'case2', 'trunk', 'hatbox', 'case4', 'case3', 'trunk']; for (const y of [0.4, 2.0, 3.6]) for (let i = 0; i < len / 1.05 - 1; i++) if (rng.next() < full) { const m = ms[Math.floor(rng.next() * 8)], x = -len / 2 + 0.7 + i * 1.05; r.loose(m, x, y, 0.95, 0, 0.6); if (m === 'trunk' && rng.next() < 0.5) r.loose(ms[1 + Math.floor(rng.next() * 6)], x, y + 0.55, 0.95, 0, 0.6); }
  });
  rack(v3(H.x0 + 0.5, H.y0, -259.5), X, 12, 0.5); rack(v3(H.x0 + 0.5, H.y0, -290), X, 15, 0.45); rack(v3(H.x1 - 0.5, H.y0, -264), nX, 15, 0.45); rack(v3(18.5, H.y0, H.z0 + 0.5), pZ, 12, 0.5);
  for (const [x, z, n, q] of [[-24, -254.5, 2, 0.1], [28, -296, 3, 0], [27.5, -281, 2, -0.1], [4, -254, 1, 1.3], [-24, -279, 1, 0.4]] as const) for (let i = 0; i < n; i++) { b.push(v3(x + i * 0.3, H.y0 + 1.6 + i * 3.25, z), Quat.axis(0, 1, 0, q + i * 0.12)); const m = i % 2 ? M.teal : M.hazard; b.box(v3(), v3(2.6, 1.6, 1.9), M.dark, { dens: 1.5 }); for (const s of [-1, 1]) { b.box(v3(0, 0, s * 1.92), v3(2.3, 1.25, 0.04), m, { faces: 'xXyYzZ', dens: 2 }); b.box(v3(s * 2.62, 0, 0), v3(0.04, 1.25, 1.6), m, { faces: 'xXyYzZ', dens: 2 }); for (const e of [-1, 1]) b.box(v3(s * 2.5, 0, e * 1.82), v3(0.16, 1.63, 0.16), M.brass, { dens: 1.5 }); } b.pop(); }
  for (const [x, z, y] of [[-3, -262, 0.4], [2.6, -276, 2], [-19, -270, 1.1], [20, -286, 0.2], [14, -292, 2.6], [-14, -296, 0.9]] as const) { r.props.push({ m: 'cart', p: v3(x, H.y0, z), yaw: y }, { m: 'trunk', p: v3(x, H.y0 + 0.24, z), yaw: y }, { m: 'case2', p: v3(x, H.y0 + 0.79, z), yaw: y + 0.1 }); }
  for (let i = 0; i < 16; i++) { const a = rng.range(0, TAU), c = i < 8 ? v3(-23, 0, -266) : v3(22, 0, -258); r.props.push({ m: ['case1', 'case3', 'trunk', 'case4', 'hatbox', 'umbrellas', 'case2', 'bucket'][i % 8], p: add(v3(c.x, H.y0, c.z), v3(Math.sin(a) * rng.range(0.8, 3.4), 0, Math.cos(a) * rng.range(0.8, 3))), yaw: a * 3 }); }
  r.at(v3(9, H.y0, H.z1), nZ, () => { r.put('vending', 0, 0, 0.6); r.put('vending', 1.1, 0, 0.6); r.put('bench', -1.8, 0, 0.7); r.put('bench', -3.0, 0, 0.7); r.loose('hat4', -1.8, 0.52, 0.7); r.loose('cup', -3.1, 0.52, 0.7); r.put('extinguisher', 2.4, 1, 0.25); r.put('poster4', -2.4, 3.3, 0.05, 0, { fixed: true, s: 1.2 }); r.put('poster2', 0.6, 3.6, 0.05, 0, { fixed: true, s: 1.2 }); });
  // it drips more down here: buckets, and a sign that says it is on purpose
  r.at(v3(6.5, H.y0, -257), nZ, () => { [[0, 0], [1.1, 0.5], [-0.9, 0.8], [0.3, 1.6], [1.6, 1.7]].forEach(([x, z], i) => { r.loose('bucket', x, 0, z, 0, 1, { s: 1.5 }); if (i < 4) out.emitters.push({ kind: 'drip', p: b.w(v3(x, hy - 0.3, z)), rate: 0.7 + i * 0.35, size: 1 }); }); for (const s of [-1, 1]) b.cyl(v3(s * 1.2 + 0.3, 0, -0.8), v3(s * 1.2 + 0.3, 1.3, -0.8), 0.03, 6, M.brass, { dens: 1, collide: false }); b.sign(v3(0.3, 1.15, -0.8), pZ, 2.7, 0.28, SIGN.water2); });
  lost(r); void DECK;
}

/* ------------------------------------------------------------------ side room: lost and found, with the workshop */
function lost(r: Room) {
  const { b } = r; r.at(LOST, pZ, () => {
    const W = 9.4, D = 16, T = 9.6, z = -0.7 - D; r.alcove({ hw: 4.4, H: 6.6, c: 1, t: 0.7, W, D, T, floor: M.parquet, wall: M.wallpaper, back: WALNUT, ceil: M.coffer, jamb: M.concrete }); r.portal(4.4, 6.6, 12, 6.6, 0.75);
    for (const x of [-5.5, 0, 5.5]) for (const zz of [-3.5, -8.5, -13.5]) r.downlight(x, T, zz, 1, 0.25); for (const s of [-1, 1]) r.at(v3(s * W, 0, (z - 0.7) / 2), v3(-s, 0, 0), () => { r.dado(-D / 2, D / 2, 1.2); for (const x of [-6, 0, 6]) { b.box(v3(x, 5.2, 0.08), v3(0.2, 1.1, 0.08), M.brass, { faces: 'xXyYZ' }); r.strip(x, 5.2, 0.18, 0.13, 1.0, M.amber); } b.box(v3(0, T - 0.5, 0.12), v3(D / 2, 0.16, 0.13), M.brass, { faces: 'yYZ' }); });
    // wall of shelves: everything that was ever forgotten here
    const rows = [['hat1', 'umbrellas', 'duck', 'sax', 'hat3', 'gramophone', 'globe', 'hat2', 'stereo', 'helmet', 'clam', 'ewer'], ['cushion', 'vaseB', 'books', 'hat1', 'submarine', 'typewriter', 'hatbox', 'duck', 'phone', 'swimring', 'vaseC', 'hat2'], ['puffer', 'hatbox', 'kylix', 'relay', 'hat3', 'fossil', 'galvano', 'cushion', 'burner', 'beachball', 'hat4', 'books'], ['case1', 'case3', 'hatbox', 'case4', 'trunk', 'case2', 'swimring', 'case1', 'hatbox', 'case3', 'trunk', 'case4']];
    [0.75, 1.95, 3.15, 4.35].forEach((y, j) => { r.shelves(0, z, 8.6, 0.75, [y]); r.along(rows[j], -7.9, 7.9, y, z + 0.4, 0, 1); }); r.put('hammerhead', -1.5, 7.0, z + 0.6, 0.1, { fixed: true, s: 1.3 }); r.put('sunfish', 4.4, 7.0, z + 0.6, -0.1, { fixed: true, s: 0.7 });
    // left: umbrellas by the dozen, right: things that nobody should be able to forget
    for (let i = 0; i < 6; i++) r.put('umbrellas', -8.8, 0, -3 - i * 0.62, i); r.loose('hatstand', -8.4, 0, -7.6); r.loose('hatstand', -8.6, 0, -8.6); r.loose('longcase', -8.9, 0, -10.4, Math.PI / 2, 0.3); r.loose('longcase', -8.9, 0, -11.2, Math.PI / 2, 0.3); r.loose('carved', -7.4, 0, -13, 0.8); r.loose('armchair', -8.2, 0, -14.2, 1.1);
    r.put('pianoGrand', 7.2, 0, -12.6, -0.7); r.loose('postbox', 8.4, 0, -9); r.loose('globe', 7.8, 0, -7.9); r.loose('bench', 6.0, 0, -11.5, -0.7); r.loose('swimring', 7.9, 0.95, -12.9); r.loose('vaseA', 8.7, 0, -6.8); r.loose('vaseD', 8.2, 0, -6.2); r.loose('deck', 7.4, 0, -4.2, -1.2);
    r.put('counter', -5.8, 0, -2.6, 0); r.put('counter', 5.8, 0, -2.6, 0); r.put('register', 6.2, 1.1, -2.7); r.put('bell', 5.2, 1.1, -2.4); r.put('banker', -6.3, 1.1, -2.7); r.loose('paper', -5.6, 1.1, -2.5); r.loose('books', -5.1, 1.1, -2.7); r.put('rug', 0, 0, -8.5, 0, { s: 1.6 }); r.loose('case4', 3.2, 0, -14.9); r.loose('trunk', 1.9, 0, -15); r.loose('duck', 1.9, 0.55, -15, 0, 1, { s: 1.6 });
  });
}
/** hoop of the workshop in the lost and found */
export const HOOP = add(LOST, v3(0, 5, -9));

/* ------------------------------------------------------------------ the lift down */
export function lift(r: Room) {
  const { b } = r; b.zone = Z.exit; const len = 30, z1 = H.z0 - len;
  tunnel(b, new Path([v3(0, -32, H.z0), v3(0, -32, z1)], nZ, nZ, 2.3), { hw: 5, hh: 5, c: 2, floor: M.carpet, low: WALNUT, side: M.wallpaper, high: WALNUT, ceil: M.coffer, strip: { mat: M.warm, every: 2, on: 1 }, rib: { mat: M.brass, every: 4, depth: 0.35, width: 0.5 } });
  b.poly(v3(0, -32, z1), X, Y, oct(5, 5, 2), { mat: WALNUT });
  r.at(v3(0, -37, z1), pZ, () => {
    b.box(v3(0, 4.6, 0.15), v3(3.5, 3.9, 0.16), M.marbleB, { faces: 'xXyYZ' }); r.strip(0, 4.7, 0.33, 2.9, 3.3, M.amber); for (let i = 0; i < 9; i++) b.box(v3(-2.9 + i * 0.725, 4.7, 0.42), v3(0.06, 3.3, 0.06), M.brass, { faces: 'xXZz', dens: 1.5 }); for (const y of [1.5, 3.1, 4.7, 6.3, 7.9]) b.box(v3(0, y, 0.42), v3(2.95, 0.06, 0.07), M.brass, { faces: 'yYZz', dens: 1.5 }); for (let i = 0; i < 9; i++) b.push(v3(0, 4.7, 0.5), Quat.axis(0, 0, 1, (i - 4) * 0.36)).box(v3(0, 1.7, 0), v3(0.05, 1.5, 0.04), M.brass, { dens: 1.5 }), b.pop();
    b.lathe(v3(0, 0, 0), [[0.01, 0], [0.01, 0.01]], 3, M.brass, { collide: false }); r.picture(PRINT, 2, 4, 1, 2, v3(0, 9.0, 0.02), 2.6, 1.3, 0.08);
  });
  for (const s of [-1, 1]) for (const z of [-309, -316, -323]) r.at(v3(s * 2.9, -37, z), v3(-s, 0, 0), () => { r.put('bench', 0, 0, 0.2); r.put('ashtray', 0.9, 0, 0.2); if (z === -316) { r.put('pot', -1.1, 0, 0.25, 0, { s: 0.8 }); r.put('broad', -1.1, 0.5, 0.25, 0, { s: 0.8 }); } });
  for (const s of [-1, 1]) for (const z of [-307, -313.5, -320, -326.5]) r.at(v3(s * 5, -32, z), v3(-s, 0, 0), () => { r.put('sconce', 0, 0.6, 0.02, 0, { fixed: true, s: 1.6 }); });
}

/* ------------------------------------------------------------------ staff corridor */
export function staff(r: Room, path: Path, out: Out) {
  const { b, rng } = r; b.zone = Z.staff;
  const at = (s: number, x: number, y: number, n: number, f: () => void) => { const q = path.at(s), side = cross(q.t, Y).norm(), up = cross(side, q.t); b.push(q.p.clone().addS(side, x).addS(up, y), Quat.look(scale(side, -n), up)); f(); b.pop(); };
  // eleven years, one porter: 132 portraits
  const s0 = path.len * 0.5 - 13; let c = 0; for (let i = 0; i < 22; i++) for (const s of [-1, 1]) at(s0 + i * 1.18, s * 4, 0, -s, () => { for (let j = 0; j < 3; j++) { b.box(v3(0, 1.75 - j * 1.22, 0.03), v3(0.46, 0.55, 0.04), M.brass, { faces: 'xXyYZ', dens: 1.2, collide: false }); r.picture(PRINT, 4, 4, c++ % 5 === 3 ? 3 : 2, 0, v3(0, 1.75 - j * 1.22, 0.055), 0.8, 0.98, 0); } });
  for (const s of [-1, 1]) at(path.len * 0.5, s * 4, 0, -s, () => { b.sign(v3(0, 2.62, 0.05), pZ, 5, 0.5, SIGN.staff); });
  // parked trolleys, caps, clocks, fire buckets
  const floor = -4; for (const [t, x, y] of [[0.16, -2, 0.1], [0.24, 2.1, 1.6], [0.33, -2.1, 1.5], [0.66, 2.1, 1.7], [0.72, 2.0, 1.4], [0.8, -2.1, 0.2], [0.88, 2.1, 1.5]] as const) at(path.len * t, x, floor, x > 0 ? -1 : 1, () => { r.put('cart', 0, 0, 0, y); if (rng.next() < 0.7) { r.put('trunk', 0, 0.24, 0, y); r.put('case3', 0, 0.79, 0, y); } });
  for (const [t, s] of [[0.2, 1], [0.3, 1], [0.7, -1], [0.84, -1]] as const) at(path.len * t, s * 2.3, floor, -s, () => { r.put('hatstand', -0.9, 0, 0); r.loose('hat4', -0.9, 1.76, 0.19); r.put('bench', 0.2, 0, 0); r.loose('hat4', 0.3, 0.52, 0); r.put('bucket', 1.1, 0, 0.1, 0, { s: 1.4 }); });
  for (const [t, s] of [[0.13, 1], [0.27, -1], [0.75, 1], [0.92, -1]] as const) at(path.len * t, s * 4, 0, -s, () => { r.put('clock', 0, 1.4, 0.02, 0, { fixed: true }); r.put('extinguisher', 0.8, -0.6, 0.12); r.put(t < 0.5 ? 'poster3' : 'poster4', -1.6, 0.6, 0.02, 0, { fixed: true }); });
  out.lamps.push({ id: 'staff1', p: path.at(path.len * 0.62).p.clone().add(v3(0, 3, 0)), color: [0.7, 0.85, 1], power: 1.2, range: 9, flicker: 0.6 });
}

/* ------------------------------------------------------------------ dark duct and luggage chute */
export function pipes(r: Room, duct: Path, chute: Path, out: Out) {
  const { b, rng } = r; b.zone = Z.duct;
  const at = (path: Path, s: number, x: number, y: number, n: number, f: () => void) => { const q = path.at(s), side = cross(q.t, Y).norm(), up = cross(side, q.t); b.push(q.p.clone().addS(side, x).addS(up, y), Quat.look(scale(side, -n), up)); f(); b.pop(); };
  for (const [t, s] of [[0.12, 1], [0.3, -1], [0.46, 1], [0.6, -1], [0.78, 1], [0.9, -1]] as const) at(duct, duct.len * t, s * 3.6, 0, -s, () => { // valves and meters
    b.push(v3(0, 0.2, 0.25), Quat.axis(1, 0, 0, Math.PI / 2)); b.lathe(v3(), [[0.62, 0], [0.7, 0.06], [0.62, 0.12], [0.54, 0.06], [0.62, 0]], 20, M.red, { light: false, collide: false, dens: 1 }); b.pop(); for (let i = 0; i < 3; i++) b.box(v3(0, 0.2, 0.3), v3(0.6, 0.035, 0.03), M.hazard, { q: Quat.axis(0, 0, 1, (i * Math.PI) / 3), collide: false, dens: 1 });
    b.cyl(v3(0, 0.2, 0), v3(0, 0.2, 0.42), 0.12, 8, M.brass, { collide: false, dens: 1 }); for (const x of [-1.2, 1.2]) { b.push(v3(x, 0.7, 0.02), Quat.axis(1, 0, 0, Math.PI / 2)); b.lathe(v3(), [[0.3, 0], [0.3, 0.14], [0.24, 0.14], [0.24, 0.1], [0.02, 0.1]], 16, [M.brass, M.brass, M.brass, M.plaster], { collide: false, dens: 2 }); b.pop(); }
    out.lamps.push({ id: 'duct' + t, p: b.w(v3(0, 1.4, 1)), color: s > 0 ? [1, 0.25, 0.1] : [1, 0.6, 0.2], power: 1, range: 7, flicker: t > 0.4 ? 0.8 : 0.2 });
  });
  for (const [t, x] of [[0.2, 1.2], [0.52, -1.1], [0.7, 0.9], [0.86, -1.3]] as const) at(duct, duct.len * t, x, -3.55, x > 0 ? -1 : 1, () => { const q = b.w(v3(0, 6.8, 0)); out.emitters.push({ kind: 'drip', p: q, rate: 1.6, size: 1 }); r.props.push({ m: 'bucket', p: b.w(v3(0, 0.02, 0)), yaw: t * 9, s: 1.5 }); }); for (const t of [0.36, 0.66]) at(duct, duct.len * t, -3, 1.2, 1, () => { out.emitters.push({ kind: 'steam', p: b.w(v3(0, 0, 0.3)), d: scale(b.q.rot(v3(0, 0, 1)), 1), rate: 6, size: 0.8 }); });
  b.zone = Z.chute; // arrows in the bends, luggage that is still on its way
  for (let i = 0; i < 15; i++) { const s = chute.len * (0.07 + i * 0.06); at(chute, s, i % 2 ? 5.5 : -5.5, 0.6, i % 2 ? -1 : 1, () => { b.box(v3(0, 0, 0.04), v3(1.5, 0.75, 0.05), M.brass, { faces: 'xXyYZ', collide: false, dens: 1.2 }); r.picture(PRINT, 4, 4, i % 2 ? 1 : 0, 1, v3(0, 0, 0.08), 1.35 * 2, 1.35, 0); }); }
  for (let i = 0; i < 18; i++) { const s = chute.len * (0.05 + i * 0.05); at(chute, s, rng.range(-3, 3), -4.45, 1, () => { r.loose(['case1', 'trunk', 'case2', 'hatbox', 'case4', 'case3'][i % 6], 0, 0, 0, i, 3); }); }
  at(chute, 9, 0, 2.6, 0, () => {}); b.sign(v3(-32.45, -8.15, 0), X, 6, 0.62, SIGN.chute);
}
