import { ICE, PRINT, Room, SEA, SIGN, TAU, TOWER, WALNUT, X, Y, Z, add, dirOf, nX, nZ, pZ, scale, sub, v3, Quat, V3 } from './arrivals-kit';
import { Path, oct, tunnel } from './builder';
import { M } from './materials';
import type { EmitterDef, LampDef, ScreenDef, ThingDef } from './types';
import { AR, portalsA } from './arrivals-atrium';

/** Dock 3: a hall with quays on both sides, a gate behind the ship and a window onto the hotel under the ice. */
export const HALL = { x: 13, z0: 46, z1: 76, y0: -11, q: -8.5, y1: 6 };
/** the split-flap board above the way into the atrium */
export const BOARD: ScreenDef = { id: 'board', p: v3(0, 4.55, HALL.z0 + 0.53), q: Quat.look(pZ), w: 11, h: 1.72, cols: 28, rows: 6, style: 'flap' };
const WIN = { z0: 51, z1: 71, y0: -6.2, y1: 4.2 };
export function dock(r: Room, out: { things: ThingDef[]; emitters: EmitterDef[]; lamps: LampDef[] }) {
  const { b, rng } = r, H = HALL, hy = H.y1 - H.y0, len = H.z1 - H.z0, P = portalsA[0]; b.zone = Z.dock;
  // way into the atrium
  tunnel(b, new Path([v3(0, -3, H.z0), v3(0, -3, AR)], nZ, nZ, 2.1), { ...P, floor: M.checker, low: M.marbleB, side: M.panel, high: M.panel, ceil: M.coffer, strip: { mat: M.warm, every: 3, on: 1, phase: 1 }, rib: { mat: M.brass, every: 3, depth: 0.45, width: 0.6 } });
  /* ---------------------------------------------------------------- walls */
  b.wall(v3(-H.x, H.y0, H.z0), X, Y, 2 * H.x, hy, { u: H.x, v: -3 - H.y0, ...P }, { mat: M.panel });
  b.wall(v3(H.x, H.y0, H.z1), nX, Y, 2 * H.x, hy, null, { mat: M.dark }); b.wall(v3(-H.x, H.y0, H.z1), nZ, Y, len, hy, null, { mat: M.panel });
  b.wall(v3(-H.x, H.y1, H.z0), X, pZ, 2 * H.x, len, null, { mat: M.dark }); b.wall(v3(-H.x, H.y0, H.z1), X, nZ, 2 * H.x, len, null, { mat: M.grate });
  // window side, with a hole
  { const o = v3(H.x, H.y0, H.z0), w0 = WIN.z0 - H.z0, w1 = WIN.z1 - H.z0, h0 = WIN.y0 - H.y0, h1 = WIN.y1 - H.y0; b.wall(o, pZ, Y, len, h0, null, { mat: M.panel }); b.wall(add(o, v3(0, h1, 0)), pZ, Y, len, hy - h1, null, { mat: M.panel }); b.wall(add(o, v3(0, h0, 0)), pZ, Y, w0, h1 - h0, null, { mat: M.panel }); b.wall(add(o, v3(0, h0, w1)), pZ, Y, len - w1, h1 - h0, null, { mat: M.panel }); }
  /* ---------------------------------------------------------------- quays */
  for (const s of [-1, 1]) {
    const x = s * 10, y = H.q; b.box(v3(x, (H.y0 + y) / 2, (H.z0 + H.z1) / 2), v3(3, (y - H.y0) / 2, len / 2), M.dark, { faces: s < 0 ? 'XY' : 'xY', top: M.tile });
    b.box(v3(s * 7.15, y + 0.06, (H.z0 + H.z1) / 2), v3(0.22, 0.1, len / 2), M.hazard, { faces: 'xXY' }); b.box(v3(s * 6.94, y - 0.5, (H.z0 + H.z1) / 2), v3(0.05, 0.14, len / 2), M.brass, { faces: s < 0 ? 'XyY' : 'xyY' });
    for (let i = 0; i < 6; i++) { const z = H.z0 + 3 + i * 4.8; b.box(v3(s * 6.85, y - 1.6, z), v3(0.18, 1, 0.5), M.rubber, { faces: 'xXzZyY' }); b.lathe(v3(s * 7.9, y, z + 1.6), [[0.32, 0], [0.32, 0.08], [0.17, 0.14], [0.15, 0.5], [0.3, 0.56], [0.3, 0.66], [0.02, 0.72]], 14, M.brass, { dens: 2 }); }
    // light under the edge and in the pit
    for (let i = 0; i < 5; i++) r.at(v3(s * 6.98, y - 0.9, H.z0 + 5 + i * 5.2), v3(-s, 0, 0), () => r.strip(0, 0, 0.02, 1.1, 0.07, M.aqua));
    // pilasters
    for (const z of s > 0 ? [H.z0 + 2.4, WIN.z0 - 0.8, WIN.z1 + 0.8] : [H.z0 + 2.4, 54.6, 61.4, 68.2, H.z1 - 1.6]) { b.box(v3(s * (H.x - 0.25), (H.q + H.y1) / 2, z), v3(0.3, (H.y1 - H.q) / 2, 0.55), M.marbleB, { faces: 'xXzZ' }); b.box(v3(s * (H.x - 0.58), (H.q + H.y1) / 2, z), v3(0.05, (H.y1 - H.q) / 2 - 0.6, 0.16), M.brass, { faces: 'xXyYzZ', dens: 2 }); b.box(v3(s * (H.x - 0.35), H.q + 0.4, z), v3(0.42, 0.4, 0.68), M.brass, { faces: 'xXzZY' }); }
    b.box(v3(s * (H.x - 0.12), H.q + 1.5, (H.z0 + H.z1) / 2), v3(0.13, 0.06, len / 2), M.brass, { faces: 'xXyY' }); b.box(v3(s * (H.x - 0.08), H.q + 0.72, (H.z0 + H.z1) / 2), v3(0.09, 0.72, len / 2), M.marbleT, { faces: 'xX' });
  }
  for (const z of [48, 53.5, 59, 64.5, 70]) { b.box(v3(0, H.y0 + 0.05, z), v3(6.9, 0.07, 0.35), M.hazard, { faces: 'zZY' }); for (const s of [-1, 1]) b.quad(v3(s * 4 - 1, H.y0 + 0.14, z + 0.12), v3(s * 4 + 1, H.y0 + 0.14, z + 0.12), v3(s * 4 + 1, H.y0 + 0.14, z - 0.12), v3(s * 4 - 1, H.y0 + 0.14, z - 0.12), { mat: M.amber, collide: false }); }
  for (const x of [-3.2, 3.2]) b.cyl(v3(x, H.y0 + 0.25, H.z0), v3(x, H.y0 + 0.25, H.z1), 0.22, 8, M.brass, { dens: 1, collide: false });
  /* ---------------------------------------------------------------- ceiling: beams, crane, lamps */
  for (let i = 0; i < 6; i++) { const z = H.z0 + 2.4 + i * 5.05; b.box(v3(0, H.y1 - 0.45, z), v3(H.x, 0.45, 0.35), M.dark, { faces: 'yzZ' }); b.box(v3(0, H.y1 - 0.95, z), v3(H.x, 0.06, 0.45), M.brass, { faces: 'yYzZ' }); if (i < 5) for (const x of [-7.5, 0, 7.5]) { b.push(v3(x, H.y1 - 0.2, z + 2.5)); r.downlight(0, 0, 0, 1.5, 0.3); b.pop(); } }
  for (const x of [-6.2, 6.2]) b.box(v3(x, H.y1 - 1.35, (H.z0 + H.z1) / 2), v3(0.16, 0.34, len / 2), M.hazard, { faces: 'xXyY' });
  b.box(v3(0, H.y1 - 1.9, 60.5), v3(6.8, 0.3, 0.6), M.hazard); b.box(v3(2.2, H.y1 - 2.4, 60.5), v3(0.7, 0.45, 0.75), M.dark); b.cyl(v3(2.2, H.y1 - 5.1, 60.5), v3(2.2, H.y1 - 2.8, 60.5), 0.05, 5, M.brass, { collide: false }); b.box(v3(2.2, H.y1 - 5.3, 60.5), v3(0.28, 0.24, 0.18), M.hazard);
  b.lathe(v3(2.2, H.y1 - 5.9, 60.5), [[0.05, -0.05], [0.12, 0.05], [0.12, 0.35], [0.05, 0.4]], 10, M.brass, { dens: 2, collide: false });
  /* ---------------------------------------------------------------- gate behind the ship */
  r.at(v3(0, -3, H.z1), nZ, () => {
    b.frame(v3(0, 0, 0), pZ, 6.2, 6.2, 2.4, 0.9, 0.9, M.brass); b.poly(v3(0, 0, 0.05), X, Y, oct(6.2, 6.2, 2.4), { mat: M.hazard });
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box(v3(Math.cos(a) * 3, Math.sin(a) * 3, 0.3), v3(1.9, 0.6, 0.3), i % 2 ? M.dark : M.marbleT, { q: Quat.axis(0, 0, 1, a + 0.9) }); b.cyl(v3(Math.cos(a + 0.5) * 5.3, Math.sin(a + 0.5) * 5.3, 0), v3(Math.cos(a + 0.5) * 5.3, Math.sin(a + 0.5) * 5.3, 0.7), 0.35, 10, M.brass); }
    b.push(v3(0, 0, 0.35), Quat.axis(1, 0, 0, Math.PI / 2)); b.lathe(v3(), [[1.5, 0], [1.5, 0.35], [1.1, 0.5], [0.9, 0.5], [0.8, 0.3], [0.02, 0.3]], 24, [M.brass, M.brass, M.brass, M.dark, M.dark]); b.pop();
    for (const s of [-1, 1]) { b.box(v3(s * 6.7, 5.6, 0.7), v3(0.3, 0.3, 0.3), M.dark); r.strip(s * 6.7, 5.6, 1.02, 0.22, 0.22, M.red); }
  });
  /* ---------------------------------------------------------------- front: the split-flap board above the way in */
  r.at(v3(0, 0, H.z0), pZ, () => {
    b.frame(v3(0, -3, 0), pZ, P.hw, P.hh, P.c, 0.8, 0.6, M.brass); b.frame(v3(0, -3, 0), pZ, P.hw + 0.8, P.hh + 0.8, P.c + 0.33, 0.6, 0.3, M.marbleB);
    b.box(v3(0, 4.55, 0.25), v3(5.7, 0.95, 0.25), M.marbleB); b.box(v3(0, 5.55, 0.3), v3(5.8, 0.06, 0.34), M.brass); b.box(v3(0, 3.55, 0.3), v3(5.8, 0.06, 0.34), M.brass); b.box(v3(0, 5.6, 0.95), v3(5.5, 0.07, 0.12), M.brass); b.quad(v3(-5.4, 5.51, 0.86), v3(-5.4, 5.51, 1.04), v3(5.4, 5.51, 1.04), v3(5.4, 5.51, 0.86), { mat: M.warm, collide: false }); for (const s of [-5, 0, 5]) b.box(v3(s, 5.6, 0.75), v3(0.05, 0.05, 0.25), M.brass, { collide: false });
    for (const s of [-1, 1]) { b.sign(v3(s * 10.3, -1.6, 0.05), pZ, 4.4, 0.5, s < 0 ? SIGN.declare0 : SIGN.declare1); b.box(v3(s * 10.3, 2, 0.14), v3(0.34, 2.4, 0.14), M.brass, { faces: 'xXyYZ' }); r.strip(s * 10.3, 2, 0.3, 0.2, 2.15); }
    b.sign(v3(0, 1.72, -13), pZ, 8, 0.9, 1);
  });
  /* ---------------------------------------------------------------- the sea outside */
  b.zone = Z.dock; const zc = (WIN.z0 + WIN.z1) / 2;
  r.at(v3(H.x, 0, zc), nX, () => {
    const w = (WIN.z1 - WIN.z0) / 2, y0 = WIN.y0, y1 = WIN.y1, m = (y0 + y1) / 2, k = { collide: false, occlude: false };
    // reveal, bars, sill
    b.box(v3(0, y0 - 0.1, 0.1), v3(w + 0.6, 0.12, 0.6), M.marbleB); b.box(v3(0, y1 + 0.1, 0.05), v3(w + 0.6, 0.14, 0.4), M.brass); for (const s of [-1, 1]) b.box(v3(s * (w + 0.1), m, 0.05), v3(0.14, (y1 - y0) / 2, 0.4), M.brass);
    for (let i = 1; i < 6; i++) b.box(v3(-w + (i * 2 * w) / 6, m, 0), v3(i % 2 ? 0.07 : 0.14, (y1 - y0) / 2, 0.16), M.brass); b.box(v3(0, y1 - 2.4, 0), v3(w, 0.09, 0.16), M.brass);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const x = -w + ((i * 2 + 1) * 2 * w) / 6, a = s < 0 ? 0 : 1; b.box(v3(x + s * 0.0, y1 - 1.2, 0), v3(0.05, 1.2, 0.1), M.brass, { dens: 1 }); void a; }
    b.quad(v3(-w, y0, -0.06), v3(w, y0, -0.06), v3(w, y1, -0.06), v3(-w, y1, -0.06), { mat: M.glass, occlude: false });
    // box of deep water
    const D = 42, W0 = -15.4, W1 = 46, lo = -46, hi = 26, z = -0.4, L = W1 - W0, f = { ...k, occlude: true, dens: 0.6 }; b.wall(v3(W0, hi, -D), X, pZ, L, D, null, { mat: SEA, ...f }); b.wall(v3(W0, lo, z), X, nZ, L, D, null, { mat: SEA, ...f });
    // round corners, so that nobody sees where the sea ends
    { const R = 18, S = 5, pts: V3[] = [v3(W0, lo, z)]; for (let i = 0; i <= S; i++) { const a = (i / S) * Math.PI / 2; pts.push(v3(W0 + R - R * Math.cos(a), lo, -D + R - R * Math.sin(a))); } for (let i = 0; i <= S; i++) { const a = (i / S) * Math.PI / 2; pts.push(v3(W1 - R + R * Math.sin(a), lo, -D + R - R * Math.cos(a))); } pts.push(v3(W1, lo, z)); let U = 0; for (let i = 1; i < pts.length; i++) { const d = sub(pts[i], pts[i - 1]), l = d.len(); d.norm(); b.flat(add(pts[i - 1], scale(d, -U)), d, Y, [[U, 0], [U + l, 0], [U + l, hi - lo], [U, hi - lo]], [0, 1, 2, 0, 2, 3], { mat: SEA, ...f }); U += l; } }
    b.wall(v3(W0, lo, z), Y, X, hi - lo, -w - 0.1 - W0, null, { mat: M.dark, ...f }); b.wall(v3(w + 0.1, lo, z), Y, X, hi - lo, W1 - w - 0.1, null, { mat: M.dark, ...f }); b.wall(v3(-w - 0.1, lo, z), Y, X, y0 - lo, 2 * w + 0.2, null, { mat: M.dark, ...f }); b.wall(v3(-w - 0.1, y1, z), Y, X, hi - y1, 2 * w + 0.2, null, { mat: M.dark, ...f });
    // ice above, light that comes through it
    for (let i = 0; i < 60; i++) { const x = rng.range(W0 + 2, W1 - 2), zz = -rng.range(1, D), s = rng.range(2, 6), h = rng.range(1, 5) * (0.4 + Math.abs(zz) / D); b.lathe(v3(x, hi - 4, zz), [[0.05, -h], [s * 0.45, -h * 0.35], [s, 4.2]], 6, ICE, { ...f, flat: true, a0: i, a1: i + TAU }); }
    for (const [x, zz, s] of [[33, -26, 5], [4, -34, 7], [22, -20, 4], [-4, -14, 3.2], [41, -12, 3]] as const) b.quad(v3(x - s, hi - 5.2, zz - s * 0.7), v3(x + s, hi - 5.2, zz - s * 0.7), v3(x + s, hi - 5.2, zz + s * 0.7), v3(x - s, hi - 5.2, zz + s * 0.7), { mat: M.cool, ...k });
    // towers of the hotel hang from the ice
    const tower = (x: number, zz: number, R: number, L: number, n: number, near: boolean) => {
      const top = hi - 3; let y = top, rad = R; const seg = near ? 12 : 8;
      for (let i = 0; i < n; i++) {
        const h = (L / n) * (1.15 - i * 0.1), y2 = y - h; b.lathe(v3(x, 0, zz), [[rad, y2], [rad, y]], seg, TOWER, { ...f, flat: true, dens: 1 }); b.lathe(v3(x, 0, zz), [[rad * 0.72, y2 - 0.5], [rad + 0.25, y2], [rad + 0.25, y2 + 0.4]], seg, M.brass, { ...f, flat: true, dens: 1 });
        for (let q = 0; q < seg; q++) { const a = ((q + 0.5) / seg) * TAU, d = dirOf(a); if (d.z < -0.35) continue; for (let yy = y2 + 1.3; yy < y - 0.7; yy += near ? 1.35 : 1.9) if (rng.next() < 0.62) r.at(add(v3(x, yy, zz), scale(d, rad * Math.cos(Math.PI / seg) + 0.03)), d, () => { const hx = rad * Math.tan(Math.PI / seg) * 0.42; for (const e of near ? [-0.55, 0.55] : [0]) if (rng.next() < 0.85) b.quad(v3(hx * e * 1.6 - hx * 0.6, -0.42, 0), v3(hx * e * 1.6 + hx * 0.6, -0.42, 0), v3(hx * e * 1.6 + hx * 0.6, 0.42, 0), v3(hx * e * 1.6 - hx * 0.6, 0.42, 0), { mat: rng.next() < 0.8 ? M.warm : M.amber, ...k, light: false }); }); }
        y = y2; rad *= 0.74;
      }
      b.lathe(v3(x, y - 0.5, zz), [[0.03, -3.2], [0.2, -1.6], [rad * 0.9, -0.2], [rad, 0]], seg, M.brass, { ...f, dens: 1 }); b.lathe(v3(x, y - 4, zz), [[0.02, -0.25], [0.25, 0], [0.02, 0.25]], 8, M.red, { ...k });
    };
    tower(-8.5, -15, 3.4, 22, 4, true); tower(7, -24, 4.6, 30, 5, true); tower(15, -36, 4, 20, 4, false); tower(20, -18, 2.6, 16, 3, true); tower(-3, -36, 3.4, 25, 4, false); tower(30, -34, 4.4, 27, 4, false); tower(39, -20, 3.2, 17, 3, false);
    // a glass bridge between two of them, a round window with light below the dock
    b.cyl(v3(-5.6, 9, -16.8), v3(3.4, 6.4, -22), 0.75, 10, M.brass, { ...f, dens: 1 }); for (let i = 1; i < 8; i++) { const t = i / 8, p = v3(-5.6 + 9 * t, 9 - 2.6 * t, -16.8 - 5.2 * t); b.quad(add(p, v3(-0.35, -0.25, 0.78)), add(p, v3(0.35, -0.4, 0.5)), add(p, v3(0.35, 0.25, 0.6)), add(p, v3(-0.35, 0.35, 0.85)), { mat: M.warm, ...k, light: false }); }
    for (const [x, y, zz] of [[-13, -9, -4], [10, -12, -5]] as const) b.quad(v3(x - 2, y, zz + 0.5), v3(x + 2, y, zz + 0.5), v3(x + 2, y, zz - 0.5), v3(x - 2, y, zz - 0.5), { mat: M.cool, ...k });
  });
  // what swims there, moved by the script
  out.things.push({ id: 'manta', p: v3(26, -2, 58), shape: { r: 0.1 }, solid: false, model: 'manta', visible: true }); for (let i = 0; i < 14; i++) out.things.push({ id: 'school' + i, p: v3(18 + (i % 4), -1, 60 + i * 0.4), shape: { r: 0.1 }, solid: false, model: i % 5 ? 'fishTang' : 'fishYellow', scale: 1.6, visible: true });
  out.emitters.push({ kind: 'bubbles', p: v3(17, -9, 56), rate: 5, size: 1 }, { kind: 'bubbles', p: v3(19, -10, 66), rate: 4, size: 1 });

  /* ---------------------------------------------------------------- what stands on the quays */
  const L = (z: number, f: () => void) => r.at(v3(-H.x, H.q, z), X, f);
  // customs: two counters, the scales, a queue that never came
  L(50.6, () => { r.put('counter', -1.6, 0, 2.2); r.put('counter', 0.5, 0, 2.2); r.put('banker', -1.9, 1.1, 2.1, Math.PI); r.loose('paper', -1.1, 1.1, 2.2); r.loose('paper', 0.1, 1.1, 2.3); r.put('typewriter', 0.7, 1.1, 2.1, Math.PI); r.loose('cup', -0.6, 1.1, 2.3); r.put('bell', 1.2, 1.1, 2.45); r.loose('bistro', -0.6, 0, 1.2, Math.PI); r.put('rack', 0, 1.7, 0.08, 0, { fixed: true, s: 0.9 }); r.loose('case2', 1.6, 0, 3.1, 0.4); r.loose('case1', 2.1, 0, 3.4, 0.9); });
  L(58, () => { r.picture(PRINT, 4, 4, 1, 0, v3(0, 3.7, 0), 2.5, 2.5, 0.12); r.put('bench', -1.2, 0, 0.8); r.put('bench', 1.2, 0, 0.8); r.put('ashtray', 0, 0, 0.8); r.loose('hat1', 1.2, 0.52, 0.8); r.loose('case3', 1.9, 0, 0.9); r.put('extinguisher', -2.5, 0.9, 0.2); });
  L(64.8, () => { r.put('vending', -1.9, 0, 0.6); r.put('vending', -0.8, 0, 0.6); r.put('postbox', 0.4, 0, 0.7); r.put('umbrellas', 1.2, 0, 0.6); r.put('hatstand', 1.9, 0, 0.7); r.loose('hat2', 1.9, 1.76, 0.88); r.put('poster2', 1.3, 3.2, 0.02, 0, { fixed: true }); r.loose('bottle2', -1.2, 0, 1.6); r.loose('bottle1', -0.4, 0, 1.9); });
  L(71.6, () => { for (let i = 0; i < 3; i++) { r.put('trunk', -1.6 + i * 1.1, 0, 0.7, 0.05 * i); r.put('trunk', -1.5 + i * 1.1, 0.55, 0.7, -0.08 * i); } r.put('case1', -1.4, 1.1, 0.7); r.put('case4', 0.5, 1.1, 0.7, 0.3); r.loose('hatbox', -0.5, 1.1, 0.7); r.put('poster4', 0.2, 3.2, 0.02, 0, { fixed: true }); });
  for (const [z, y] of [[54.8, 0.5], [68, 2.2], [61.2, 1.2]] as const) L(z, () => { r.put('cart', 0, 0, 3.6, y); r.put('trunk', 0, 0.24, 3.6, y); r.put('case2', 0, 0.79, 3.6, y + 0.1); if (z < 60) r.put('case3', 0.05, 1.45, 3.6, y); });
  for (let i = 0; i < 5; i++) L(49 + i * 5.6, () => r.put('rope', -0.7, 0, 5.1));
  const R = (z: number, f: () => void) => r.at(v3(H.x, H.q, z), nX, f);
  // seats in front of the window
  R(zc, () => { for (const [x, m] of [[-7.6, 'sofaTeal'], [-2.7, 'sofa'], [2.7, 'sofaTeal'], [7.6, 'sofa']] as const) { r.put(m, x, 0, 3.3, Math.PI); r.put('side', x + 1.6, 0, 3.2); r.put('tablelamp', x + 1.6, 0.57, 3.2); } for (const x of [-5.1, 0, 5.1]) { r.put('urn', x, 0, 1.0); r.put(x ? 'broad' : 'palm', x, 1.31, 1.0, 0, { s: x ? 1 : 0.8 }); r.put('coffee', x, 0, 3.6); } r.loose('cup', 5.2, 0.44, 3.6); r.loose('cup', 0.2, 0.44, 3.5); r.loose('paper', -0.2, 0.44, 3.65); r.loose('stereo', -5, 0.44, 3.6); r.loose('hat3', -2.6, 0.5, 3.2); r.loose('case4', 3.9, 0, 4.4, 0.8); });
  R(48.4, () => { r.put('counter', 0, 0, 2.4); r.put('register', 0.5, 1.1, 2.3, Math.PI); r.put('phone', -0.4, 1.1, 2.3, Math.PI); r.loose('menu', 1.8, 0, 3.4, 0.2); r.put('cabinet', 0, 0, 0.5); r.put('showcase', 0, 0, 0.5); for (const [m, x, y] of [['helmet', -0.4, 0.72], ['submarine', 0.4, 0.72], ['clam', 0, 1.18], ['ewer', 0.45, 1.65], ['fossil', -0.4, 1.65]] as const) r.loose(m, x, y, 0.5, 0, 0.4, { s: 0.8 }); });
  R(73.6, () => { r.loose('trunk', -0.8, 0, 1.2, 0.3); r.loose('trunk', 0.6, 0, 1.0, -0.2); r.loose('case1', 0.6, 0.55, 1.0); r.put('extinguisher', 1.4, 0.9, 0.2); r.loose('umbrellas', -1.6, 0, 2.2); });
  void WALNUT; void ({} as V3);
}
