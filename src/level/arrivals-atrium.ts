import { MURAL, PRINT, Room, SIGN, TAU, X, Y, Z, WALNUT, add, cross, dirOf, floorRing, nX, nZ, pZ, scale, side, v3, Quat, V3 } from './arrivals-kit';
import { Path, oct, tunnel } from './builder';
import { M } from './materials';

export const AR = 32, AS = 2 * AR * Math.tan(Math.PI / 12), Ay0 = -14, BAL = 6, BI = 24.5;
export const portalsA: Record<number, { hw: number; hh: number; c: number }> = { 0: { hw: 7, hh: 5.5, c: 2 }, 3: { hw: 4, hh: 4, c: 1.2 }, 6: { hw: 6, hh: 6, c: 2 }, 9: { hw: 5.5, hh: 4.5, c: 1.8 } };
const FLOOR_R = AR / Math.cos(Math.PI / 12) + 0.1;
/** openings on the ground floor */
const HW = 6, HH = 6.2;
/** the wall with the open guest room on the balcony */
export const ROOM = 2;
/** the water of the fountain, a little below the floor */
export const POOL = Ay0 - 0.35;
export const GUEST = add(scale(dirOf((ROOM * Math.PI) / 6), AR), v3(0, BAL, 0));

export function atrium(r: Room, leaves: (c: V3, r: number, n: number, up?: number) => void) {
  const { b, rng } = r; b.zone = Z.atrium;

  /* ------------------------------------------------------------ walls */
  for (let k = 0; k < 12; k++) {
    const { d, u } = side(k), o = scale(d, AR).addS(u, -AS / 2), P = portalsA[k], c = scale(d, AR), n = scale(d, -1);
    if (P) { b.wall(add(o, v3(0, Ay0, 0)), u, Y, AS, 19, { u: AS / 2, v: -3 - Ay0, ...P }, { mat: M.panel }); b.frame(add(c, v3(0, -3, 0)), n, P.hw, P.hh, P.c, 0.7, 0.5, M.brass); b.frame(add(c, v3(0, -3, 0)), n, P.hw + 0.7, P.hh + 0.7, P.c + 0.29, 0.55, 0.28, M.marbleB); }
    else r.arch(add(o, v3(0, Ay0, 0)), u, AS, 19, HW, HH, 0.9, M.panel);
    // the top goes up into the dome, which is higher in the middle of a wall than in its corners
    if (k === ROOM) { b.wall(add(o, v3(0, 5, 0)), u, Y, AS, 1, null, { mat: M.wallpaper }); r.arch(add(o, v3(0, BAL, 0)), u, AS, 5, 2.7, 4.3, 0.6, M.wallpaper); } else b.wall(add(o, v3(0, 5, 0)), u, Y, AS, 6, null, { mat: M.wallpaper }); b.wall(add(o, v3(0, 11, 0)), u, Y, AS, 7.8, null, { mat: M.panel });
    r.at(add(c, v3(0, Ay0, 0)), n, () => {
      // base of the wall: marble, brass line. Left and right of the opening
      const e = AS / 2 - 1.05, i = P ? 0 : HW + 0.98, low = P ? -3 - P.hh - Ay0 - 0.8 : 9;
      for (const [x0, x1] of P ? [[-e, e]] : [[-e, -i], [i, e]]) if (x1 - x0 > 0.1) { b.box(v3((x0 + x1) / 2, 0.75, 0.06), v3((x1 - x0) / 2, 0.75, 0.07), M.marbleT, { faces: 'xXYZ' }); b.box(v3((x0 + x1) / 2, 1.56, 0.08), v3((x1 - x0) / 2, 0.06, 0.11), M.brass, { faces: 'xXyYZ' }); } void low;
      // two lines all around, everything between them belongs to the paintings
      for (const [y, h, z, m] of [[8.15, 0.1, 0.16, M.brass], [18.2, 0.32, 0.2, M.marbleB], [18.62, 0.12, 0.34, M.brass]] as const) if (!P || y > 17) b.box(v3(0, y, z), v3(AS / 2 - 0.9, h, z), m, { faces: 'yYZ' });
      if (P) return;
      r.portal(HW, HH, [0, SIGN.cloak, SIGN.reception, 0, SIGN.cafe, SIGN.shop, 0, SIGN.reading, SIGN.fish, 0, SIGN.trips, SIGN.bar][k], 6.6, 0.72);
      // painting with its own light, lamps beside it
      const i0 = [1, 2, 4, 5, 7, 8, 10, 11].indexOf(k);
      r.picture(MURAL, 4, 2, i0 % 4, i0 >> 2, v3(0, 13.1, 0), 7.6, 8.4, 0.22); b.box(v3(0, 17.7, 0.5), v3(3.2, 0.09, 0.12), M.brass); b.quad(v3(-3.1, 17.58, 0.4), v3(3.1, 17.58, 0.4), v3(3.1, 17.58, 0.6), v3(-3.1, 17.58, 0.6), { mat: M.warm, collide: false, occlude: false });
      for (const s of [-1, 1]) {
        b.box(v3(s * 5.6, 12.4, 0.14), v3(0.34, 2.6, 0.14), M.brass, { faces: 'xXyYZ' }); r.strip(s * 5.6, 12.4, 0.3, 0.2, 2.35); for (const y of [-1.6, -0.8, 0, 0.8, 1.6]) b.box(v3(s * 5.6, 12.4 + y, 0.33), v3(0.3, 0.05, 0.05), M.brass, { faces: 'xXyYZ', collide: false, dens: 1.5 });
        b.box(v3(s * 5.6, 15.2, 0.14), v3(0.22, 0.2, 0.18), M.brass, { faces: 'xXyYZ' }); b.box(v3(s * 5.6, 9.6, 0.14), v3(0.22, 0.2, 0.18), M.brass, { faces: 'xXyYZ' });
      }
    });
    // balcony: wainscot, light slots, ledge
    r.at(add(c, v3(0, BAL, 0)), n, () => {
      const e = AS / 2 - 0.95; for (const [x0, x1] of k === ROOM ? [[-e, -4.8], [4.8, e]] : [[-e, -4.8], [-3.2, 3.2], [4.8, e]]) r.dado(x0, x1, 1.05);
      b.box(v3(0, 4.95, 0.12), v3(e, 0.16, 0.14), M.brass, { faces: 'yYZ' }); b.box(v3(0, 4.6, 0.05), v3(e, 0.12, 0.07), M.marbleB, { faces: 'yYZ' });
      for (const x of [-4.4, 0, 4.4]) { b.box(v3(x, 8.4, 0.15), v3(0.9, 3.1, 0.16), M.brass, { faces: 'xXyYZ' }); r.strip(x, 8.4, 0.34, 0.45, 2.7); for (const y of [-1.8, -0.9, 0, 0.9, 1.8]) b.box(v3(x, 8.4 + y, 0.35), v3(0.5, 0.035, 0.03), M.brass, { faces: 'yYZ', collide: false, dens: 1.5 }); }
    });
    // pilaster in the corner
    const cr = AR / Math.cos(Math.PI / 12), cd = dirOf(((k + 0.5) * Math.PI) / 6);
    b.push(scale(cd, cr - 0.4), Quat.look(cd));
    b.box(v3(0, 2, 0), v3(0.95, 16, 0.9), M.panel, { faces: 'xXZ' }); b.box(v3(0, -13, 0.1), v3(1.2, 1, 1), M.marbleB, { faces: 'xXZY' }); b.box(v3(0, -11.9, 0.1), v3(1.1, 0.1, 1), M.brass, { faces: 'xXyZY' });
    for (const x of [-0.5, 0, 0.5]) b.box(v3(x, -3.6, 0.92), v3(0.09, 7.8, 0.05), M.brass, { faces: 'xXyYZ', dens: 1.5 });
    b.box(v3(0, 17.4, 0.1), v3(1.2, 0.6, 1.1), M.brass, { faces: 'xXZy' }); b.pop();
    r.at(scale(cd, cr - 1.45), scale(cd, -1), () => { r.put('banner', 0, 4.6, 0, 0, { fixed: true }); });
  }

  /* ------------------------------------------------------------ floor, pool, balcony */
  const o0 = v3();
  floorRing(b, o0, 15, 15.7, Ay0, M.marbleB); floorRing(b, o0, 15.7, 24.2, Ay0, M.tile); floorRing(b, o0, 24.2, 24.9, Ay0, M.marbleB); floorRing(b, o0, 24.9, 0, Ay0, M.parquet, { wall: AR });
  for (const R of [15.7, 24.2, 24.9]) b.lathe(o0, [[R + 0.06, Ay0 + 0.012], [R - 0.06, Ay0 + 0.012]], 72, M.brass, { flat: true, collide: false, dens: 1.5 });
  for (let k = 0; k < 12; k++) { const d = dirOf(((k + 0.5) * Math.PI) / 6), t = cross(Y, d); b.push(scale(d, 20), Quat.basis(t, Y, d)); b.box(v3(0, Ay0 + 0.006, 0), v3(0.06, 0.008, 4.2), M.brass, { faces: 'Y', collide: false, dens: 1.5 }); b.pop(); }
  // the crest of the house in front of the dock
  { const c = v3(0, Ay0 + 0.015, 20), s = 3.4, i = b.uv0.length; b.quad(v3(c.x - s, c.y, c.z - s), v3(c.x - s, c.y, c.z + s), v3(c.x + s, c.y, c.z + s), v3(c.x + s, c.y, c.z - s), { mat: PRINT, collide: false }); [0.252, 0.752, 0.252, 0.998, 0.002, 0.998, 0.002, 0.752].forEach((q, k) => { b.uv0[i + k] = [0.248, 0.752, 0.248, 0.998, 0.002, 0.998, 0.002, 0.752][k]; void q; }); }
  b.lathe(o0, [[15, Ay0], [15, Ay0 + 0.35], [15.25, Ay0 + 0.45], [15.25, Ay0 + 0.6], [14.9, Ay0 + 0.75], [14.9, Ay0 + 0.9], [14, Ay0 + 0.9], [14, POOL - 0.05]], 72, [M.marbleT, M.brass, M.marbleB, M.brass, M.marbleB, M.marbleB, M.tile]);
  b.lathe(o0, [[14, POOL], [2.4, POOL]], 48, M.water, { flat: true });
  floorRing(b, o0, BI, 0, BAL, M.carpet, { wall: AR }); floorRing(b, o0, BI, 0, 5, M.coffer, { wall: AR, down: true });
  b.lathe(o0, [[BI, 5], [BI - 0.12, 5], [BI - 0.12, 5.25], [BI, 5.35], [BI, 5.95], [BI - 0.15, 6.05], [BI - 0.15, 6.2], [BI + 0.25, 6.2], [BI + 0.25, 6]], 72, [M.brass, M.brass, M.brass, M.marbleT, M.brass, M.brass, M.marbleB, M.marbleB]);
  const planterBox = (c: V3, h: V3, q: Quat) => {
    b.push(c, q); b.box(v3(), h, M.marbleT, { faces: 'xXzZy' }); b.box(v3(0, h.y, 0), v3(h.x + 0.06, 0.08, h.z + 0.06), M.brass); b.box(v3(0, -h.y + 0.1, 0), v3(h.x + 0.04, 0.1, h.z + 0.04), M.brass, { faces: 'xXYzZ' });
    for (let x = -h.x + 0.5; x < h.x; x += 0.9) leaves(v3(x, h.y + 0.05, 0), h.z * 0.8, 4); b.pop();
  };
  for (let k = 0; k < 24; k++) {
    const d = dirOf(((k + 0.5) / 24) * TAU), t = cross(Y, d);
    if (k % 2) planterBox(add(scale(d, BI + 0.7), v3(0, 6.6, 0)), v3(2.9, 0.6, 0.55), Quat.look(d));
    else r.at(add(scale(d, BI + 0.35), v3(0, 6.2, 0)), scale(d, -1), () => { r.put('rail3', 0, 0, 0, 0, { fixed: true, s: 1.25 }); for (const s of [-1, 1]) r.put('newel', s * 3.05, 0, 0, 0, { fixed: true, s: 1.2 }); });
    // downlights in the ceiling below the balcony
    b.push(add(scale(d, 28), v3(0, 4.96, 0)), Quat.basis(t, Y, cross(t, Y))); r.downlight(0, 0, 0, 1.2, 0.22); b.pop();
  }

  /* ------------------------------------------------------------ dome and skylight */
  const domeProf: [number, number][] = [[17, 28.5], [22, 26.5], [27.5, 23], [31.2, 19], [FLOOR_R, 18]];
  b.lathe(o0, domeProf, 48, [M.plaster, M.plaster, M.plaster, M.brass]); b.lathe(o0, [[18.2, 28.1], [17.9, 27.5], [16.5, 27.7], [16.5, 28.9], [17.2, 28.9]].reverse() as [number, number][], 48, M.brass, {});
  for (const [R, y] of [[24.6, 24.7], [29.2, 21.2]]) b.lathe(o0, [[R + 0.2, y - 0.15], [R - 0.25, y - 0.25], [R - 0.2, y + 0.2]].reverse() as [number, number][], 48, M.brass, { dens: 1.5 });
  const glass: [number, number][] = [[0.6, 34], [6, 33.4], [11.5, 31.8], [17, 28.5]]; b.lathe(o0, glass, 48, M.glass, { occlude: false });
  const bars = (prof: [number, number][], n: number, off: number, rad: number, seg: number, collide: boolean) => { for (let k = 0; k < n; k++) { const d = dirOf(((k + off) / n) * TAU); for (let i = 0; i < prof.length - 1; i++) b.cyl(add(scale(d, prof[i][0] - (collide ? 0.1 : 0)), v3(0, prof[i][1] - 0.1, 0)), add(scale(d, prof[i + 1][0] - (collide ? 0.1 : 0)), v3(0, prof[i + 1][1] - 0.1, 0)), rad, seg, M.brass, { collide, dens: 1 }); } };
  bars(glass, 12, 0, 0.22, 5, false); bars(domeProf.slice(0, 4), 12, 0.5, 0.45, 6, true); bars(domeProf.slice(0, 4), 12, 0, 0.14, 5, false);
  for (const [R, y] of [[6, 33.3], [11.5, 31.7]]) b.lathe(o0, [[R + 0.12, y - 0.1], [R - 0.12, y - 0.12], [R - 0.12, y + 0.05]].reverse() as [number, number][], 48, M.brass, { collide: false, dens: 1 });

  /* ------------------------------------------------------------ column with hanging gardens and the lift */
  b.lathe(o0, [[3, POOL - 0.1], [3, -8], [2.2, -7], [2.2, 20], [3.4, 23], [0.2, 25]], 32, [M.teal, M.brass, M.panel, M.brass, M.brass]);
  for (let k = 0; k < 8; k++) { const d = dirOf(((k + 0.5) / 8) * TAU); b.push(scale(d, 2.2), Quat.look(scale(d, -1))); for (const [y0, y1] of [[-4.4, 1.2], [4.2, 10.4], [13, 19.6]]) { b.box(v3(0, (y0 + y1) / 2, -0.03), v3(0.2, (y1 - y0) / 2, 0.07), M.brass, { faces: 'xXyYz', dens: 1.5 }); } b.pop(); }
  for (const [y, R] of [[-6, 7], [3, 5.6], [12, 4.4]] as const) {
    b.lathe(v3(), [[2.2, y - 1.6], [R - 0.6, y - 0.5], [R, y], [R, y + 0.7], [R - 0.35, y + 0.7], [R - 0.35, y + 0.35], [2.2, y + 0.35]], 40, [M.panel, M.brass, M.teal, M.brass, M.teal, M.dark]);
    for (let i = 0; i < 30; i++) { const a = rng.range(0, TAU), rr = rng.range(2.8, R - 0.8); leaves(v3(Math.sin(a) * rr, y + 0.35, Math.cos(a) * rr), 0.5, 3); }
    b.lathe(v3(), [[R - 0.9, y - 0.62], [R - 1.4, y - 0.78]].reverse() as [number, number][], 40, M.warm, {});
    for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + y; r.props.push({ m: i % 3 ? 'ivy' : 'fern', p: v3(Math.sin(a) * (R - (i % 3 ? 0.12 : 0.7)), y + (i % 3 ? 0.72 : 0.4), Math.cos(a) * (R - (i % 3 ? 0.12 : 0.7))), yaw: a, fixed: true }); }
  }
  // the passenger lift at the end of a small bridge
  r.at(v3(0, Ay0 + 0.95, 3), pZ, () => {
    b.box(v3(0, 1.75, -0.2), v3(1.75, 1.95, 0.45), M.marbleB, { faces: 'xXYZ' }); b.box(v3(0, 1.55, 0.27), v3(1.25, 1.55, 0.03), M.brass, { faces: 'xXYZ' });
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(v3(s * (0.2 + i * 0.38), 1.45, 0.31), v3(0.13, 1.25, 0.02), i % 2 ? M.marbleT : WALNUT, { faces: 'xXyYZ', dens: 2, collide: false }); b.box(v3(0, 1.5, 0.33), v3(0.02, 1.5, 0.02), M.marbleB, { faces: 'xXZ', dens: 1, collide: false });
    b.sign(v3(0, 4.15, 0.2), pZ, 4.2, 0.46, SIGN.lift); r.put('clock', 0, 3.38, 0.25, 0, { fixed: true, s: 0.8 });
    r.put('ashtray', -1.6, 0, 0.75); r.put('postbox', 2.15, 0, 1.1, -0.5);
    b.box(v3(0, -0.14, 6.1), v3(1.7, 0.14, 6.2), M.marbleB, { faces: 'xXyZz', top: M.tile }); for (const s of [-1, 1]) { b.box(v3(s * 1.7, -0.1, 6.1), v3(0.08, 0.2, 6.2), M.brass, { faces: 'xXyY' }); for (let i = 0; i < 2; i++) r.put('rail3', s * 1.6, 0.05, 4.43 + i * 4.59, Math.PI / 2, { fixed: true }); }
    r.put('rug', 0, 0.01, 1.9, Math.PI / 2);
  });

  // floating planters give cover on the open side
  for (const [x, y, z, q] of [[-17, 12, 14, 2.6], [17, 14, -13, 2.6], [-15, -4, -17, 2.4]] as const) {
    b.lathe(v3(x, y, z), [[0.05, -1.9], [q * 0.7, -1.2], [q, 0], [q, 0.6], [q - 0.3, 0.6], [q - 0.3, 0.3], [0.05, 0.3]], 28, [M.brass, M.teal, M.teal, M.brass, M.teal, M.dark]);
    for (let i = 0; i < 14; i++) { const a = rng.range(0, TAU), rr = rng.range(0, q - 0.6); leaves(v3(x + Math.sin(a) * rr, y + 0.3, z + Math.cos(a) * rr), 0.4, 3); }
    b.cyl(v3(x, y + 0.3, z), v3(x * 0.9, 24.5, z * 0.9), 0.08, 4, M.brass, { collide: false, dens: 0.5 });
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; r.props.push({ m: 'ivy', p: v3(x + Math.sin(a) * (q - 0.12), y + 0.62, z + Math.cos(a) * (q - 0.12)), yaw: a, fixed: true }); }
  }
  b.sign(v3(0, 4, AR - 0.3), nZ, 9, 1, 2); b.sign(v3(-AR + 0.3, 3.1, 0), X, 9.5, 1.05, 3); b.sign(v3(AR - 0.3, 2.5, 0), nX, 7, 0.8, 5); b.sign(v3(0, 4.35, -AR + 0.3), pZ, 11, 1.1, 6); b.sign(v3(0, 10.1, -AR + 0.4), pZ, 13, 1.4, 0);
  // the guest wing: a shallow recess with a heavy double door
  {
    const P = portalsA[6]; tunnel(b, new Path([v3(0, -3, -AR), v3(0, -3, -AR - 2.4)], nZ, nZ, 1.2), { ...P, floor: M.tile, low: M.brass, side: M.brass, high: M.brass, ceil: M.brass });
    b.poly(v3(0, -3, -AR - 2.4), X, Y, oct(P.hw, P.hh, P.c), { mat: M.marbleB });
    for (const s of [-1, 1]) {
      b.box(v3(s * 2.9, -3, -AR - 2.3), v3(2.7, 4.6, 0.25), WALNUT, { faces: 'xXyYZ' }); b.box(v3(s * 0.7, -3, -AR - 1.9), v3(0.12, 1.6, 0.15), M.brass);
      for (const [y, h] of [[-5.6, 1.4], [-2.2, 1.3], [0.4, 0.8]]) { b.box(v3(s * 3.1, y, -AR - 2.02), v3(1.9, h, 0.05), M.brass, { faces: 'xXyYZ', dens: 2 }); b.box(v3(s * 3.1, y, -AR - 1.98), v3(1.78, h - 0.12, 0.05), M.marbleT, { faces: 'xXyYZ', dens: 2 }); }
    }
  }
  ground(r); b.zone = Z.atrium; balcony(r); hall(r);
}

/* ------------------------------------------------------------------ the eight rooms on the ground floor */
function ground(r: Room) {
  const { b, rng } = r; b.zone = Z.rooms;
  const room = (k: number, f: () => void) => { const { d } = side(k); r.at(add(scale(d, AR), v3(0, Ay0, 0)), scale(d, -1), f); };
  const box = (floor: number, wall: number, back = wall, D = 6.4, T = 6.8) => { r.alcove({ hw: HW, H: HH, c: 0.9, t: 0.6, W: 6.8, D, T, floor, wall, back, ceil: M.coffer }); for (const x of [-3.4, 0, 3.4]) for (const z of [-2.2, -5]) r.downlight(x, T, z, 0.85, 0.28); b.box(v3(0, T - 0.35, -0.6 - D + 0.12), v3(6.8, 0.14, 0.13), M.brass, { faces: 'yYZ' }); };

  /* 1: cloakroom */
  room(1, () => {
    box(M.parquet, M.wallpaper); const z = -7; r.dado(-6.8, 6.8, 1.2, z);
    b.box(v3(0, 0.55, -3.1), v3(4.2, 0.55, 0.35), M.wood, { faces: 'xXzZ' }); b.box(v3(0, 1.13, -3.1), v3(4.35, 0.05, 0.5), M.marbleB); r.at(v3(0, 0, -2.75), pZ, () => r.dado(-4.1, 4.1, 1.0));
    for (const y of [2.2, 2.9, 3.6]) r.shelves(0, z, 5.6, 0.42, [y]); const hats = ['hat1', 'hat2', 'hat3', 'hat1', 'hat4', 'hat2', 'hatbox', 'hat1', 'hat3', 'hat2', 'hat1', 'hatbox', 'hat2']; for (const y of [2.2, 2.9, 3.6]) r.along(hats.map((_, i) => hats[(i * 5 + Math.round(y * 10)) % hats.length]), -5.2, 5.2, y, z + 0.21, 0, 1);
    for (const s of [-1, 1]) { r.put('hatstand', s * 5.6, 0, -1.7); r.put('umbrellas', s * 5.9, 0, -2.9); r.put('hatstand', s * 5.7, 0, -4.6); r.put('longcase', s * 6.4, 0, -5.9, -s * Math.PI / 2); }
    r.loose('hat2', -3.1, 1.18, -3.1); r.put('bell', 0.6, 1.18, -2.8); r.loose('paper', 1.4, 1.18, -3.05); r.put('banker', 2.6, 1.18, -3.2, Math.PI); r.loose('case3', -5, 0, -3.3, 1); r.loose('case1', 4.6, 0, -4.9, 0.4); r.loose('stool', 0, 0, -4.4); r.along(['case2', 'trunk', 'case4'], -3, 3, 0, z + 0.4, 0, 1);
  });

  /* 2: reception, wall behind the desk */
  room(2, () => {
    box(M.carpet, M.wallpaper, WALNUT); const z = -7; r.dado(-6.8, 6.8, 1.2, z);
    for (const x of [-3.7, 3.7]) r.put('rack', x, 1.55, z + 0.05, 0, { fixed: true }); r.put('keyboard', 0, 2.75, z + 0.05, 0, { s: 1.35 }); for (const x of [-5.75, -1.85, 1.85, 5.75]) { b.box(v3(x, 3.1, z + 0.12), v3(0.09, 1.9, 0.12), M.brass, { faces: 'xXyYZ' }); }
    for (const [x, m] of [[-4.4, 'clock'], [-1.5, 'clock'], [1.5, 'clock'], [4.4, 'clock']] as const) r.put(m, x, 4.5, z + 0.05, 0, { fixed: true, s: 1.25 });
    for (const x of [-4, -2, 0, 2, 4]) r.put('counter', x, 0, -2.6); r.put('register', -3.9, 1.1, -2.7, Math.PI); r.put('typewriter', -2.4, 1.1, -2.7, Math.PI); r.loose('paper', -1.9, 1.1, -2.6); r.loose('paper', -1.4, 1.1, -2.8); r.put('phone', -0.6, 1.1, -2.7, Math.PI); r.put('phone', -0.2, 1.1, -2.7, Math.PI); r.put('banker', 0.5, 1.1, -2.7, Math.PI); r.loose('books', 1.2, 1.1, -2.7); r.loose('menu', 5.9, 0, -1.6, 0.3); r.put('banker', 3.6, 1.1, -2.7, Math.PI); r.loose('cup', 2.2, 1.1, -2.5); r.loose('paper', 2.7, 1.1, -2.7); r.put('orchid', 4.5, 1.1, -2.7);
    for (const s of [-1, 1]) { r.put('door', s * 6.75, 0, -4.8, -s * Math.PI / 2, { fixed: true }); r.put('urn', s * 6.2, 0, -1.5); r.put('fern', s * 6.2, 1.3, -1.5); r.loose('clubTeal', s * 5.7, 0, -3.4, -s * 0.9); }
    r.put('globe', -5.4, 0, -6.3); r.loose('case2', 5.5, 0, -6.2, 0.4); r.loose('bistro', 1, 0, -4, 0.3); r.loose('bistro', -3, 0, -4.2, -0.2);
  });

  /* 4: café */
  room(4, () => {
    box(M.checker, M.plaster, WALNUT); const z = -7; r.dado(-6.8, 6.8, 1.1, z); for (const x of [-4.2, -2.2, -0.2, 1.8, 3.8]) r.put('counter', x, 0, -4.7);
    r.put('espresso', -3.6, 1.1, -4.8); r.put('register', 3.9, 1.1, -4.8, 0); r.put('cake', -1.9, 1.1, -4.75); r.put('cloche', -1.9, 1.24, -4.75); r.put('cake', -1.3, 1.1, -4.8); r.put('cake', -0.7, 1.1, -4.7); r.put('cloche', -0.7, 1.24, -4.7); r.along(['cup', 'cup', 'cup', 'cup', 'cup'], 0.3, 2.2, 1.1, -4.8, 0, 1); r.loose('menu', -5.2, 0, -1.1, 0.4);
    for (const y of [1.7, 2.35, 3.0]) { r.shelves(0, z, 4.6, 0.32, [y]); if (y < 2) r.along(['cups', 'cups', 'cups'], -3.2, 3.2, y, z + 0.16, 0, 0.2); else r.along(Array.from({ length: 16 }, (_, i) => ((['bottle2', 'cup', 'bottle4', 'coupe', 'bottle2', 'clay'] as const)[(i + Math.round(y * 3)) % 6])), -4.3, 4.3, y, z + 0.16, 0, 0.4); } r.put('clock', 0, 4.5, z + 0.05, 0, { fixed: true, s: 1.4 });
    for (const [x, zz] of [[-4.6, -1.8], [-1.6, -2.2], [1.5, -1.7], [4.6, -2.1]]) { r.put('table', x, 0, zz); const a = rng.range(0, 3); for (const q of [0, 2.1, 4.2]) r.loose('bistro', x + Math.sin(a + q) * 0.72, 0, zz + Math.cos(a + q) * 0.72, a + q + Math.PI); r.loose('cup', x + 0.12, 0.74, zz + 0.1); if (x > 0) r.loose('cup', x - 0.16, 0.74, zz - 0.1); else r.loose('flowers', x - 0.1, 0.74, zz - 0.1, 0, 1, { s: 0.5 }); }
    r.loose('paper', 1.65, 0.75, -1.55); for (const s of [-1, 1]) r.put('stool', s * 1.3, 0, -3.8); r.put('stool', 0, 0, -3.75); r.put('stool', 2.9, 0, -3.85); r.put('palm', -6, 0.6, -5.6); r.put('pot', -6, 0, -5.6); r.put('stereo', 5.4, 0.9, -6.3); r.put('cabinet', 5.9, 0, -6.2, -0.7);
  });

  /* 5: souvenirs */
  room(5, () => {
    box(M.parquet, M.wallpaper); const z = -7; for (const x of [-5, -3.1, 3.1, 5]) { r.put('cabinet', x, 0, z + 0.35); r.put('showcase', x, 0, z + 0.35); }
    // sixty-two ducks in rows, the one that is missing sits in the bar
    r.shelves(0, z, 1.9, 0.3, [1.0, 1.35, 1.7, 2.05, 2.4]); for (let i = 0; i < 62; i++) r.put('duck', -1.75 + (i % 13) * 0.29, 1.0 + Math.floor(i / 13) * 0.35, z + 0.16, rng.range(-0.06, 0.06), { s: 1.7 });
    const goods = ['redcoral', 'submarine', 'helmetshell', 'harp', 'submarine', 'slitshell', 'ammonite', 'helmet', 'cauli']; [-5, -3.1, 3.1, 5].forEach((x, i) => { for (const [j, y] of [0.72, 1.18, 1.65].entries()) for (const s of [-0.42, 0.05, 0.45]) r.loose(goods[(i * 4 + j * 3 + Math.round(s * 4) + 9) % goods.length], x + s, y, z + 0.36, 0, 0.4, { s: 0.9 }); });
    for (const s of [-1, 1]) { r.put('vending', s * 6.2, 0, -2.2, -s * Math.PI / 2); r.put('table', s * 3.1, 0, -3.3); r.put('table', s * 2.3, 0, -3.9); r.loose('submarine', s * 3.1, 0.74, -3.3); r.loose('duck', s * 2.9, 0.74, -3.45, 0, 1, { s: 1.7 }); r.loose('beachball', s * 2.3, 0.74, -3.9); r.loose('bucket', s * 2.05, 0.74, -3.75); }
    r.put('counter', 0, 0, -4.6); r.put('register', 0.3, 1.1, -4.7); r.loose('paper', -0.5, 1.1, -4.6); r.along(['poster1', 'poster2'], -6.72, -6.72, 2.6, -4.6, Math.PI / 2, 0); r.put('poster3', 6.72, 2.6, -4.6, -Math.PI / 2, { fixed: true }); r.loose('swimring', -4.4, 0, -4.4); r.loose('swimring', -4.3, 0.2, -4.35); r.loose('swimring', -4.42, 0.4, -4.42); r.put('postbox', 4.6, 0, -1.6);
  });

  /* 7: reading room */
  room(7, () => {
    box(M.carpet, WALNUT); const z = -7, sh = ['shelf', 'shelfB', 'shelfC']; for (let i = 0; i < 7; i++) r.put(sh[i % 3], -5.67 + i * 1.89, 0, z, 0, { s: 1.45 }); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) r.put(sh[(i + 1) % 3], s * 6.8, 0, -1.75 - i * 1.89, -s * Math.PI / 2, { s: 1.45 });
    b.box(v3(0, 3.8, z + 0.35), v3(6.6, 0.06, 0.4), M.brass); for (let i = 0; i < 9; i++) r.loose((['globe', 'vaseA', 'helmet', 'vaseC', 'books', 'ewer', 'vaseB', 'burner', 'vaseD'] as const)[i], -5.8 + i * 1.45, 3.86, z + 0.35, 0, 0.3, { s: i ? 1.4 : 1 });
    r.put('rug', 0, 0, -3.3); for (const [x, zz, a, m] of [[-1.9, -2.9, 1.2, 'club'], [1.9, -3.0, -1.2, 'clubRed'], [-1.7, -4.6, 0.6, 'clubRed'], [1.7, -4.5, -0.6, 'club']] as const) r.loose(m, x, 0, zz, a); r.put('coffee', 0, 0, -3.5); r.loose('books', 0.25, 0.44, -3.4); r.loose('cup', -0.3, 0.44, -3.6); r.loose('ashtray', -2.9, 0, -3.6);
    for (const s of [-1, 1]) { r.put('torch', s * 3.1, 0, -5.2); r.put('side', s * 2.7, 0, -2.4); r.put('banker', s * 2.7, 0.57, -2.4); r.loose('books', s * 4.6, 0, -3.9); } r.put('globe', 4.6, 0, -2.2); r.loose('stereo', 2.75, 0.57, -2.2); r.loose('paper', -2.0, 0.42, -2.85);
  });

  /* 8: fish and shells */
  room(8, () => {
    box(M.marbleT, M.marbleT, M.marbleB); const z = -7; r.shelves(0, z, 5.9, 0.6, [0.9, 1.75, 2.6]);
    const row = [['elkhorn', 'brain', 'staghorn', 'cauli', 'clam', 'plate', 'rose', 'needle', 'cactus', 'antler', 'redcoral'], ['helmetshell', 'ammonite', 'slitshell', 'fossil', 'tooth', 'crab', 'spiral', 'ammonite', 'helmetshell', 'fossil', 'slitshell', 'crab', 'tooth'], ['vaseA', 'redcoral', 'crab', 'ewer', 'clam', 'fossil', 'kylix', 'redcoral', 'vaseC']]; row.forEach((l, j) => r.along(l, -5.4, 5.4, 0.9 + j * 0.85, z + 0.32, 0, 0.6));
    for (const [m, x, y] of [['sunfish', -3.6, 4.7], ['hammerhead', 0.6, 5.2], ['fishWrasse', 4.4, 4.4], ['jaw', 0.2, 4.1], ['fishWrasse', 2.7, 4.0]] as const) r.put(m, x, y, z + 0.5, 0, { fixed: true, s: m === 'sunfish' ? 0.62 : m === 'jaw' ? 1.2 : 0.85 });
    for (const [i, x] of [-4.6, -2.3, 0, 2.3, 4.6].entries()) { r.put('urn', x, 0, -3.6 + (i % 2) * 1.2, 0, { s: 0.62 }); r.put(['helmet', 'brain', 'clam', 'puffer', 'helmet'][i], x, 0.86 + (i === 3 ? 0.2 : 0), -3.6 + (i % 2) * 1.2, 0, { s: 0.9 }); } for (const s of [-1, 1]) { r.put('bench', s * 1.6, 0, -1.6); r.put('rope', s * 5.2 - 0.7, 0, -1.4); r.put('jaw', s * 6.7, 2.7, -3.4, -s * Math.PI / 2, { fixed: true }); r.put('panel', s * 6.72, 2.4, -5, -s * Math.PI / 2, { fixed: true }); }
  });

  /* 10: day trips */
  room(10, () => {
    box(M.parquet, M.wallpaper); const z = -7; r.dado(-6.8, 6.8, 1.2, z); r.picture(PRINT, 2, 4, 1, 1, v3(0, 3.35, z), 5.6, 2.8, 0.14); for (const [x, m] of [[-4.6, 'poster1'], [4.6, 'poster3']] as const) r.put(m, x, 2.9, z + 0.02, 0, { fixed: true });
    for (const s of [-1, 1]) { r.put('counter', s * 1.02, 0, -4.7); for (let i = 0; i < 3; i++) { r.put('hatstand', s * 5.9, 0, -2.2 - i * 1.4); r.put('helmet', s * 5.9, 1.75, -2.2 - i * 1.4, -s * 1.3); } r.loose('sidechair', s * 1.4, 0, -3.3, Math.PI); r.loose('carved', s * 3.6, 0, -2.4, -s * 1.1); }
    r.put('globe', -3.6, 0, -4.6); r.loose('submarine', -1.4, 1.1, -4.7, 0.8, 1, { s: 1.6 }); r.loose('submarine', 3.7, 0, -4.3, 0.8, 1, { s: 5 }); r.put('phone', 1.6, 1.1, -4.8, Math.PI); r.loose('paper', 0.3, 1.1, -4.6); r.loose('paper', -0.3, 1.1, -4.7); r.put('banker', 0.9, 1.1, -4.8, Math.PI); r.put('bell', 0, 1.1, -4.45); r.loose('case4', -2.5, 0, -2.9); r.loose('hatbox', 2.4, 0, -2.6); r.put('menu', 4.9, 0, -0.9, -0.2);
  });
}

/* ------------------------------------------------------------------ side room: the bar */
export const BAR = add(scale(dirOf((11 * Math.PI) / 6), AR + 7), v3(0, Ay0 + 3, 0));
export function bar(r: Room) {
  const { b, rng } = r, { d } = side(11); b.zone = Z.rooms;
  r.at(add(scale(d, AR), v3(0, Ay0, 0)), scale(d, -1), () => {
    const D = 13, T = 7.2, W = 7.4, z = -0.6 - D; r.alcove({ hw: HW, H: HH, c: 0.9, t: 0.6, W, D, T, floor: M.parquet, wall: M.wallpaper, back: M.marbleB, ceil: M.coffer });
    for (const s of [-1, 1]) { r.put('curtain', s * 5.15, 0, -0.9, 0, { fixed: true, s: 1.35 }); r.at(v3(s * W, 0, (z - 0.6) / 2), v3(-s, 0, 0), () => { r.dado(-D / 2, D / 2, 1.2); b.box(v3(0, T - 0.35, 0.1), v3(D / 2, 0.12, 0.12), M.brass, { faces: 'yYZ' }); for (const x of [-3.6, 0, 3.6]) { b.box(v3(x, 3.4, 0.07), v3(0.12, 0.8, 0.07), M.brass, { faces: 'xXyYZ' }); r.strip(x, 3.4, 0.16, 0.08, 0.7, M.amber); } r.put(s < 0 ? 'poster2' : 'poster4', -1.8, 3.1, 0.02, 0, { fixed: true }); r.put(s < 0 ? 'poster4' : 'poster1', 1.8, 3.1, 0.02, 0, { fixed: true }); }); }
    for (const x of [-4.2, 0, 4.2]) r.downlight(x, T, -3.4, 0.8, 0.28); for (const x of [-4.6, -1.5, 1.5, 4.6]) r.downlight(x, T, -8.6, 0.75, 0.26);
    // back of the bar: three lit steps with glasses in rows. Sixty-three are clean
    b.box(v3(0, 0.5, z + 0.45), v3(6.2, 0.5, 0.45), WALNUT, { faces: 'xXZ' }); b.box(v3(0, 1.03, z + 0.5), v3(6.3, 0.04, 0.52), M.marbleB); for (let j = 0; j < 3; j++) { const y = 1.45 + j * 0.62; b.box(v3(0, y, z + 0.32 - j * 0.03), v3(6, 0.04, 0.3), WALNUT); r.strip(0, y - 0.1, z + 0.06, 5.8, 0.045, M.amber); b.box(v3(0, y + 0.02, z + 0.63 - j * 0.03), v3(6, 0.05, 0.015), M.brass, { faces: 'yYZ', dens: 1 }); }
    for (const s of [-1, 1]) { b.box(v3(s * 6.25, 2.4, z + 0.35), v3(0.2, 2.4, 0.4), WALNUT, { faces: 'xXYZ' }); b.box(v3(s * 6.25, 2.4, z + 0.78), v3(0.07, 2.2, 0.03), M.brass, { faces: 'xXyYZ' }); } b.box(v3(0, 4.9, z + 0.4), v3(6.6, 0.22, 0.5), WALNUT); b.box(v3(0, 4.66, z + 0.6), v3(6.4, 0.03, 0.2), M.brass);
    for (let i = 0; i < 9; i++) r.put('coupes', -3.75 + (i % 3) * 3.75, 1.49 + Math.floor(i / 3) * 0.62, z + 0.45 - Math.floor(i / 3) * 0.03, 0, { s: 1.5 });
    const bo = ['bottle1', 'bottle3', 'bottle2', 'bottle1', 'bottle4', 'bottle3']; for (let i = 0; i < 26; i++) r.loose(bo[(i * 7 + (i >> 2)) % 6], -5.7 + i * 0.456, 3.33, z + 0.3, 0, 0.6, { s: 1.15 }); b.box(v3(0, 3.29, z + 0.23), v3(6, 0.04, 0.26), WALNUT); r.strip(0, 4.1, z + 0.03, 5.9, 0.5, M.amber);
    for (let i = 0; i < 5; i++) r.put('counter', -4 + i * 2, 0, z + 2.6); for (let i = 0; i < 6; i++) r.loose('stool', -4.6 + i * 1.8, 0, z + 3.65, 0, 1);
    // the one that has been used, a bottle, a book and the missing duck
    r.put('coupe', 2.62, 1.1, z + 2.75, 0, { s: 1.5, id: 'usedglass' }); r.put('bottle4', 2.95, 1.1, z + 2.55, 0.4, { s: 1.15 }); r.put('duck', 2.3, 1.1, z + 2.7, 2.6, { s: 1.7 }); r.put('books', 3.5, 1.1, z + 2.6, 0.3); r.put('tablelamp', 4.6, 1.1, z + 2.6); r.put('tablelamp', -4.6, 1.1, z + 2.6); r.put('register', -3.7, 1.1, z + 2.5, Math.PI); r.loose('ashtray', 5.6, 0, z + 3.6);
    r.put('pianoGrand', -4.6, 0, -4.6, 2.3); r.put('bench', -3.7, 0, -3.8, 2.3); r.put('sax', -5.9, 0, -2.2, 0.7); r.put('gramophone', 6.4, 0.57, -8.4, -1.3); r.put('side', 6.4, 0, -8.4, 0, { s: 1.05 });
    for (const [x, zz, m] of [[2.4, -3.4, 'club'], [5.2, -4.6, 'clubRed'], [0.6, -6.3, 'clubTeal']] as const) { r.put('table', x, 0, zz); for (const q of [0.6, 2.7, 4.8]) r.loose(m, x + Math.sin(q) * 1.15, 0, zz + Math.cos(q) * 1.15, q + Math.PI); r.put('tablelamp', x, 0.74, zz, 0, { s: 0.8 }); r.loose('ashtray', x + 0.9, 0, zz + 0.2, 0, 1); }
    r.put('chandelier', 0.4, T - 0.05, -5.2, 0, { fixed: true, s: 0.62 }); r.put('rug', 2.6, 0, -4.2, 0.3); for (const s of [-1, 1]) { r.put('pot', s * 6.6, 0, -1.6); r.put('palm', s * 6.6, 0.6, -1.6); } r.loose('hat2', 5.0, 0.55, -5.7, 0, 1); void rng;
  });
}

/* ------------------------------------------------------------------ balcony with guest rooms */
function balcony(r: Room) {
  const { rng } = r; let no = 0;
  for (let k = 0; k < 12; k++) {
    const { d } = side(k); r.at(add(scale(d, AR), v3(0, BAL, 0)), scale(d, -1), () => {
      for (const s of [-1, 1]) { r.put('door', s * 4, 0, 0, 0, { fixed: true, id: 'room' + (101 + no++) }); r.put('sconce', s * 4 - 1.15, 1.9, 0.03, 0, { fixed: true }); r.put('sconce', s * 4 + 1.15, 1.9, 0.03, 0, { fixed: true }); if (rng.next() < 0.45) r.loose(['paper', 'case3', 'case1', 'hatbox', 'umbrellas'][Math.floor(rng.next() * 5)], s * 4 + (rng.next() < 0.5 ? 1.25 : -1.25), 0, 0.5, 0, 1); }
      // between two doors, never the same twice in a row
      const kind = k === ROOM ? -1 : k % 4; if (kind < 0) { for (const s of [-1, 1]) { r.put('urn', s * 5.6, 0, 0.7); r.put('broad', s * 5.6, 1.31, 0.7); } } else if (kind === 0) { r.put('sofaTeal', 0, 0, 0.75); r.put('side', -1.6, 0, 0.6); r.put('tablelamp', -1.6, 0.57, 0.6); r.put('ashtray', 1.6, 0, 0.6); r.put('poster1', 0, 2.6, 0.02, 0, { fixed: true }); }
      else if (kind === 1) { r.put('cabinet', 0, 0, 0.4); r.put('showcase', 0, 0, 0.4); r.loose('redcoral', -0.3, 0.72, 0.4); r.loose('ammonite', 0.35, 0.72, 0.4); r.loose('helmetshell', 0, 1.18, 0.4); r.loose('clam', 0, 1.65, 0.4, 0, 1, { s: 0.7 }); r.put('sidechair', 1.7, 0, 0.6); r.put('sidechair', -1.7, 0, 0.6); }
      else if (kind === 2) { r.put('longcase', 0, 0, 0.28); for (const s of [-1, 1]) { r.put('carved', s * 1.1, 0, 0.55); r.put('urn', s * 2.1, 0, 0.6); r.put(s < 0 ? 'fern' : 'broad', s * 2.1, 1.31, 0.6); } }
      else { r.put('wallshelf', 0, 1.25, 0.03, 0, { fixed: true }); r.put('vaseA', -0.6, 1.27, 0.15, 0, { s: 0.55 }); r.put('vaseD', 0.6, 1.27, 0.15, 0, { s: 0.55 }); r.put('phone', 0, 1.27, 0.15); for (const s of [-1, 1]) r.picture(PRINT, 4, 4, (k + (s > 0 ? 2 : 0)) % 4, 3, v3(s * 0.75, 3.0, 0.03), 1.15, 1.15, 0.07, WALNUT); r.put('armchair', -1.5, 0, 0.6, 0.3); r.put('armchair', 1.5, 0, 0.6, -0.3); }
      // toward the edge: palms, a trolley now and then
      if (k === ROOM) { r.put('cart', -2.9, 0, 1.6, 0.3); r.put('case3', -2.9, 0.24, 1.6, 0.3); r.put('hatbox', -2.75, 0.75, 1.6); } else if (k % 2) { r.put('pot', 0, 0, 5.4); r.put('palm', 0, 0.6, 5.4); } else if (k % 3 === 0) { r.put('cart', 2.4, 0, 3.4, 0.7); r.put('case2', 2.3, 0.24, 3.4, 0.7); r.put('case1', 2.5, 0.89, 3.4, 0.9); }
    });
  }
}

/* ------------------------------------------------------------------ open floor between pool and rooms */
function hall(r: Room) {
  const { b } = r, spot = (a: number, R: number, f: () => void) => { const d = dirOf(a); r.at(add(scale(d, R), v3(0, Ay0, 0)), scale(d, -1), f); };
  // desk with an unreasonably large bell
  spot(Math.atan2(17.5, 10.1), 20.2, () => {
    b.box(v3(0, 1.1, 0), v3(4.2, 1.1, 1.1), M.wood, { faces: 'xXYzZ' }); b.box(v3(0, 0.16, 0), v3(4.35, 0.16, 1.25), M.marbleB, { faces: 'xXYzZ' }); b.box(v3(0, 2.3, 0), v3(4.5, 0.12, 1.4), M.marbleB); b.box(v3(0, 2.12, 0), v3(4.42, 0.06, 1.3), M.brass);
    for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) { b.box(v3(-3.3 + i * 1.65, 1.12, s * 1.12), v3(0.7, 0.72, 0.03), M.brass, { faces: 'xXyYzZ', dens: 2 }); b.box(v3(-3.3 + i * 1.65, 1.12, s * 1.15), v3(0.62, 0.64, 0.03), s > 0 ? M.marbleT : WALNUT, { faces: 'xXyYzZ', dens: 2 }); } b.box(v3(s * 4.22, 1.12, 0), v3(0.03, 0.72, 0.85), M.brass, { faces: 'xXyYzZ', dens: 2 }); }
    b.lathe(v3(0, 2.42, 0), [[1.35, 0], [1.35, 0.15], [1.2, 0.3], [1.05, 0.8], [0.65, 1.2], [0.2, 1.35], [0.2, 1.6], [0.02, 1.62]], 40, M.brass); b.sign(v3(0, 2.75, 1.15), pZ, 0.01, 0.01, 9);
    b.sign(v3(0, 1.12, 1.24), pZ, 5.2, 0.62, 9);
    for (const s of [-1, 1]) { r.put('tablelamp', s * 3.9, 2.42, 0, 0, { s: 1.3 }); r.loose('paper', s * 2.4, 2.42, 0.6); r.loose('books', s * 3, 2.42, -0.4); for (let i = 0; i < 3; i++) r.put('rope', s * 2.4 - (s < 0 ? 1.4 : 0), 0, 2.5 + i * 1.6, 0); }
    r.loose('cup', 2.0, 2.42, 0.3); r.loose('phone', -2.1, 2.42, 0); r.loose('hat1', 2.9, 2.42, 0.5); r.loose('case2', 1.2, 0, 2.2, 0.4); r.loose('case3', 1.9, 0, 2.5, 0.9); r.loose('case1', -0.9, 0, 2.6, -0.3); r.loose('hatbox', -1.4, 0, 2.3);
  });
  // seats around tables, each group different
  const lounge = (a: number, R: number, A: string, B: string, k: number) => spot(a, R, () => {
    r.put('rug', 0, 0, 0); r.put('coffee', 0, 0, 0); r.put(A, 0, 0, -1.45, 0); r.loose(B, -1.9, 0, 0.1, Math.PI / 2, 0.6); r.loose(B, 1.9, 0, 0.1, -Math.PI / 2, 0.6); if (k % 2) r.loose(B, 0.2, 0, 1.6, Math.PI, 1); r.put('torch', -1.7, 0, -1.7); r.put('pot', 1.8, 0, -1.8); r.put(k % 2 ? 'palm' : 'topiary', 1.8, 0.6, -1.8);
    r.loose('cup', -0.25, 0.44, 0.05); if (k % 3 === 0) { r.loose('books', 0.3, 0.44, -0.05); r.loose('hat3', 0.5, 0.52, -1.35); } else if (k % 3 === 1) { r.loose('paper', 0.2, 0.44, 0); r.loose('cup', 0.4, 0.44, 0.15); } else { r.loose('coupe', 0.2, 0.44, 0.1); r.loose('bottle1', 0, 0.44, -0.1); r.loose('cushion', -0.6, 0.45, -1.35); } r.loose('case4', -2.6, 0, 1.1, 0.4); r.loose('ashtray', 2.7, 0, 0.8);
  });
  const deg = Math.PI / 180; lounge(32 * deg, 21.6, 'sofa', 'club', 0); lounge(92 * deg, 20, 'sofaTeal', 'clubTeal', 1); lounge(152 * deg, 20.6, 'sofa', 'clubRed', 2); lounge(208 * deg, 20.8, 'sofaTeal', 'club', 3); lounge(242 * deg, 20.4, 'sofa', 'clubTeal', 4); lounge(300 * deg, 20.6, 'sofaTeal', 'clubRed', 5);
  // trolleys: somebody was in the middle of something
  const cart = (a: number, R: number, y: number, full: boolean) => spot(a, R, () => { r.put('cart', 0, 0, 0, y); r.put('trunk', 0, 0.24, 0, y); r.put('case1', 0.1, 0.79, 0, y); if (full) { r.put('case3', -0.05, 1.32, 0, y + 0.1); r.put('hatbox', 0.7, 0, 0.7); } });
  cart(12 * deg, 27.5, 0.4, true); cart(-10 * deg, 28.5, -0.7, false); cart(4 * deg, 26.6, 1.2, true); cart(75 * deg, 24, 0.9, true); cart(272 * deg, 27.6, 1.5, true); cart(266 * deg, 28.6, 1.7, false); cart(86 * deg, 28.4, 0.2, false);
  spot(268 * deg, 25.8, () => { for (let i = 0; i < 9; i++) r.loose(['case1', 'case2', 'trunk', 'case4', 'case3', 'hatbox', 'case2', 'trunk', 'case1'][i], -2.6 + i * 0.66, 0, (i % 3) * 0.5, i * 0.7, 1); for (let i = 0; i < 3; i++) r.loose(['case3', 'case4', 'case1'][i], -1.3 + i * 1.9, 0.54, 0.6, i, 0.5); });
  // tall plants and benches under the balcony, extinguishers, scales
  for (let k = 0; k < 12; k++) spot(((k + 0.5) * Math.PI) / 6, 31.0, () => { r.put('urn', -1.75, 0, 0.2); r.put(k % 2 ? 'broad' : 'blade', -1.75, 1.31, 0.2); r.put('urn', 1.75, 0, 0.2); r.put(k % 2 ? 'blade' : 'broad', 1.75, 1.31, 0.2); r.put('bench', 0, 0, 0.9); if (k % 3 === 1) r.put('extinguisher', 1.1, 0, 0.5); });
  for (let k = 0; k < 12; k++) if (k % 3) spot((k * Math.PI) / 6, 28.2, () => { r.put('chandelier', 0, 19 - 0.02, 0, 0, { fixed: true, s: 0.8 }); });
  spot(180 * deg, 27, () => { for (let i = 0; i < 4; i++) r.put('rope', -3 + i * 1.45, 0, 0); r.put('menu', 3.8, 0, 0.4, -0.2); r.loose('case2', 2, 0, 1.2); });
}

/* ------------------------------------------------------------------ guest room, second floor: made up for the night, nobody ever slept here */
export function guestRoom(r: Room) {
  const { b } = r; b.zone = Z.rooms; r.at(GUEST, scale(dirOf((ROOM * Math.PI) / 6), -1), () => {
    const W = 5.4, D = 8.6, T = 5.4, t = 0.5, z = -t - D; r.alcove({ hw: 2.7, H: 4.3, c: 0.6, t, W, D, T, floor: M.carpet, wall: M.wallpaper, back: WALNUT, ceil: M.panel, jamb: M.marbleB });
    for (const s of [-1, 1]) { b.box(v3(s * 2.95, 2.2, 0.08), v3(0.24, 2.2, 0.1), M.brass, { faces: 'xXYZ' }); } b.box(v3(0, 4.5, 0.08), v3(3.2, 0.2, 0.1), M.brass, { faces: 'xXyYZ' });
    for (const s of [-1, 1]) r.at(v3(s * W, 0, z / 2 - t / 2), v3(-s, 0, 0), () => { r.dado(-D / 2, D / 2, 1.05); b.box(v3(0, T - 0.35, 0.1), v3(D / 2, 0.14, 0.11), M.brass, { faces: 'yYZ' }); });
    r.at(v3(0, 0, z), pZ, () => { b.box(v3(0, T - 0.35, 0.1), v3(W, 0.14, 0.11), M.brass, { faces: 'yYZ' }); for (const s of [-1, 1]) { b.box(v3(s * 3.9, 2.9, 0.06), v3(0.9, 1.6, 0.07), M.brass, { faces: 'xXyYZ' }); r.strip(s * 3.9, 2.9, 0.15, 0.14, 1.35, M.warm); } for (let i = -4; i <= 4; i++) b.box(v3(i * 0.55, 2.7, 0.05), v3(0.02, 2.1 - Math.abs(i) * 0.18, 0.04), M.brass, { faces: 'xXZ', dens: 1.5 }); });
    r.downlight(0, T, -4.6, 1.5, 1.5); for (const s of [-1, 1]) r.downlight(s * 3.6, T, -2, 0.5, 0.3);
    r.put('bed', 0, 0, z + 1.75, 0, { s: 1.3 }); r.put('rug', 0, 0.01, z + 4.6, 0, { s: 0.9 }); r.put('slippers', 1.75, 0.02, z + 2.7, 0.15, { s: 1.35 });
    for (const s of [-1, 1]) { r.put('side', s * 1.95, 0, z + 0.55, 0, { s: 1.1 }); r.put('tablelamp', s * 1.95, 0.62, z + 0.55); } r.put('phone', -1.72, 0.62, z + 0.72, 0.3); r.put('coupe', 1.72, 0.62, z + 0.75);
    r.put('cabinet', -W + 0.45, 0, -3.1, Math.PI / 2); r.put('hatstand', -W + 0.5, 0, -1.4); r.put('armchair', 3.9, 0, -5.9, -0.9); r.put('torch', 4.7, 0, -7.4); r.put('bench', 3.6, 0, -2.0, -Math.PI / 2); r.put('case2', 3.6, 0.52, -2.0, -Math.PI / 2, { s: 1 }); r.put('flowers', -4.2, 0.02, -5.3); r.put('helmet', -4.3, 0, -8.2, 0.7); for (const s of [-1, 1]) r.at(v3(s * W, 0, 0), v3(-s, 0, 0), () => { for (let i = 0; i < 2; i++) r.picture(PRINT, 4, 4, i + (s > 0 ? 2 : 0), 3, v3(s * (-3.4 - i * 2.6), 2.75, 0), 1.7, 1.7, 0.1, WALNUT); });
  });
}
