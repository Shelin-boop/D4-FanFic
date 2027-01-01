// Rooms of chapter 5, The Baths. One great hall, crossed three times. Every time the water stands higher.
import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { LevelBuilder, Path, oct, tunnel } from './builder';
import { TAU, X, Y, Z, arcade, barrel, column, groin, hoop, nX, nZ, rib, skin, sphere, wall } from './baths-parts';
import { M, type MatName, SIGNS, addMat } from './materials';
import type { ZoneDef } from './types';

/** Surfaces of this chapter. Pictures: assets/surfaces/baths, calculated by tools/surfaces/baths.py. */
const ENAMEL = addMat('plaster', 'b-enamel', { own: true, tile: 3, albedo: [0.78, 0.77, 0.75], gloss: 0.84 }); (M as Record<string, number>).enamel = ENAMEL;
export const BATH = {
  mosaic: addMat('teal', 'b-mosaic', { own: true, tile: 4, albedo: [0.07, 0.215, 0.231], gloss: 0.8 }), gold: addMat('brass', 'b-gold', { own: true, tile: 2, albedo: [0.55, 0.35, 0.134], metal: 0.65, gloss: 0.7 }),
  zel: addMat('teal', 'b-zellige', { own: true, tile: 2, albedo: [0.04, 0.208, 0.17], gloss: 0.85 }), stone: addMat('plaster', 'b-travertine', { own: true, tile: 4, albedo: [0.653, 0.514, 0.353], gloss: 0.73 }),
sand: addMat('plaster', 'b-sand', { own: true, tile: 4, albedo: [0.5, 0.39, 0.26], gloss: 0.12 }),
  white: ENAMEL, coral: addMat('enamel' as MatName, 'b-coral', { tint: [0.95, 0.16, 0.1] }), lemon: addMat('enamel' as MatName, 'b-lemon', { tint: [1.05, 0.62, 0.07] }), sea: addMat('enamel' as MatName, 'b-sea', { tint: [0.05, 0.42, 0.45] }),
  deep: addMat('enamel' as MatName, 'b-deep', { tint: [0.012, 0.075, 0.14], gloss: 0.2 }), surf: addMat('enamel' as MatName, 'b-surface', { tint: [0.3, 0.95, 1.1], gloss: 0.9 }), reef: addMat('concrete', 'b-reef', { tint: [2.3, 1.5, 1.7], gloss: 0.2 }),
};
export const ZONE = { change: 0, bath: 1, steam: 2, cistern: 3, overflow: 4, aquarium: 5, tower: 6, slide: 7, quiet: 8, exit: 9, vent: 10 } as const;
const zn = ZONE;
/** Height of the water in the great hall on each visit, floor = 0. The last one lifts the float of the upper gate. */
export const HALL_WATER = [-0.6, 1.2, 3.5, 5.2] as const;
export const CISTERN_WATER = [-1.5, -6.4] as const;
/** Glass columns of the puzzle: gold, aqua, coral. Heights of the water inside for level 0 to 4. */
export const TUBES = [v3(-128, 0, 8), v3(-118, 0, 8), v3(-108, 0, 8)];
export const TUBE_Y = [-0.7, 0.9, 2.5, 4.1, 5.7] as const;
export const TUBE_GOAL = [1, 2, 3] as const;
export const TUBE_START = [3, 3, 0] as const;
/** Wheels. Number i sends water from column i to the next one, the last one back to the first. */
export const VALVES = [v3(-123, 2.4, 6.6), v3(-113, 2.4, 6.6), v3(-118, 2.4, 0)];
export const SIGNS5 = ['THE GRAND BATH', 'NO RUNNING', 'DEPTH 1.5 M', 'QUIET ROOM, PLEASE MEAN IT', 'STEAM BATH, 44 DEGREES. BREATHE.', 'AQUARIUM. DO NOT KNOCK. HE KNOCKS BACK.', 'WATER SLIDE. ONE PERSON AT A TIME. NO SHIPS.', 'CISTERN. STAFF ONLY.', 'CHANGING ROOMS, LOCKERS 1 TO 63', 'HOTEL 214     GUESTS', '1 M', '2 M', '3 M', '4 M', '5 M', 'TO THE SWITCHBOARD', 'NOT REALLY FOR STAFF EITHER.', 'VENT 2'];
/** Wells in the floor of the hall. A float in each: it rises with the water and pulls a door open. */
export const WELL_E = v3(23.4, 0, -6), WELL_N = v3(-13.6, 0, -45.2), WELL = 1.75;

export function rooms() {
  const b = new LevelBuilder(), rng = new Rng(505);
  // surfaces of this chapter, with stand-ins as long as the shared table does not have them
  const { mosaic, gold, zel, stone, sand, coral, lemon, white, deep, surf, reef } = BATH;
  const zones: ZoneDef[] = [];
  const sgn = (i: number) => SIGNS.length + i;

  /* ------------------------------------------------------------ helpers */
  const floor = (x0: number, x1: number, z0: number, z1: number, y: number, mat: number, cut = 12, o = {}) => {
    const nx = Math.max(1, Math.round((x1 - x0) / cut)), nz = Math.max(1, Math.round((z1 - z0) / cut)), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + i * dx, c = z0 + j * dz; b.quad(v3(a, y, c + dz), v3(a + dx, y, c + dz), v3(a + dx, y, c), v3(a, y, c), { mat, ...o }); }
  };
  const ceil = (x0: number, x1: number, z0: number, z1: number, y: number, mat: number, cut = 12, o = {}) => {
    const nx = Math.max(1, Math.round((x1 - x0) / cut)), nz = Math.max(1, Math.round((z1 - z0) / cut)), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = x0 + i * dx, c = z0 + j * dz; b.quad(v3(a, y, c), v3(a + dx, y, c), v3(a + dx, y, c + dz), v3(a, y, c + dz), { mat, ...o }); }
  };
  /** lamp panel, facing n */
  const panel = (c: V3, n: V3, u: V3, w: number, h: number, mat: number, o = {}) => { const v = cross(n, u); b.quad(add(c, scale(u, -w).addS(v, -h)), add(c, scale(u, w).addS(v, -h)), add(c, scale(u, w).addS(v, h)), add(c, scale(u, -w).addS(v, h)), { mat, collide: false, ...o }); };
  const Q = (d: V3) => Quat.look(d);

  /* ============================================================ the great hall */
  b.zone = zn.bath;
  const W = 27, L = 48, N = 17, G = 10, T = 20.5, bays = [-42, -30, -18, -6, 6, 18, 30, 42], piers = [-36, -24, -12, 0, 12, 24, 36];
  const PW = 11, PL = 34, PD = -7;
  const low = { hw: 4, hh: 4, c: 1.2 }, up = { hw: 3.8, hh: 3.8, c: 1.3 }, tube = { hw: 3.1, hh: 3.1, c: 1.5 };
  // floor and pool
  const well = (x0: number, x1: number, z0: number, z1: number, c: V3) => {
    const r = WELL, e = (a0: number, a1: number, b0: number, b1: number) => floor(a0, a1, b0, b1, 0, stone, 40);
    e(x0, c.x - r, z0, z1); e(c.x + r, x1, z0, z1); e(c.x - r, c.x + r, z0, c.z - r); e(c.x - r, c.x + r, c.z + r, z1);
    const y = -6; floor(c.x - r, c.x + r, c.z - r, c.z + r, y, mosaic, 40);
    wall(b, v3(c.x - r, y, c.z + r), nZ, 2 * r, [[mosaic, 6]]); wall(b, v3(c.x + r, y, c.z - r), Z, 2 * r, [[mosaic, 6]]); wall(b, v3(c.x - r, y, c.z - r), X, 2 * r, [[mosaic, 6]]); wall(b, v3(c.x + r, y, c.z + r), nX, 2 * r, [[mosaic, 6]]);
    for (const s of [-1, 1]) { b.box(v3(c.x + s * (r + 0.1), 0.1, c.z), v3(0.14, 0.14, r + 0.24), gold, { dens: 1.5 }); b.box(v3(c.x, 0.1, c.z + s * (r + 0.1)), v3(r, 0.14, 0.14), gold, { dens: 1.5 }); }
    for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.cyl(v3(c.x + i * (r - 0.12), -6, c.z + k * (r - 0.12)), v3(c.x + i * (r - 0.12), 8.2, c.z + k * (r - 0.12)), 0.09, 6, gold, { collide: false, dens: 1 });
    b.box(v3(c.x, 8.25, c.z), v3(r, 0.12, r), gold, { dens: 1.5, collide: false });
  };
  for (const z of bays) { const e = [PW, W, z - 6, z + 6] as const, w = [-W, -PW, z - 6, z + 6] as const; if (z === -6) well(...e, WELL_E); else floor(...e, 0, stone, 16); if (z === -42) well(...w, WELL_N); else floor(...w, 0, stone, 16); }
  floor(-PW, PW, PL, L, 0, stone, 11); floor(-PW, PW, -L, -PL, 0, stone, 11);
  floor(-PW, PW, -PL, PL, PD, mosaic, 11);
  wall(b, v3(-PW, PD, PL), nZ, 2 * PL, [[mosaic, -PD]], [], {}, 11.4); wall(b, v3(PW, PD, -PL), Z, 2 * PL, [[mosaic, -PD]], [], {}, 11.4);
  wall(b, v3(-PW, PD, -PL), X, 2 * PW, [[mosaic, -PD]], [], {}, 11); wall(b, v3(PW, PD, PL), nX, 2 * PW, [[mosaic, -PD]], [], {}, 11);
  for (const s of [-1, 1]) {
    // rim of brass, a ledge to sit on, lamps below it
    for (const z of [-25.5, -8.5, 8.5, 25.5]) { b.box(v3(s * (PW - 0.12), 0.06, z), v3(0.32, 0.12, 8.5), gold, { dens: 1.5 }); b.box(v3(s * (PW - 0.9), -1.9, z), v3(0.9, 0.25, 8.5), stone, { faces: 'xXzZyY', dens: 1.5 }); }
    b.box(v3(0, 0.06, s * (PL - 0.12)), v3(PW, 0.12, 0.32), gold, { dens: 1.5 });
    for (const z of [-28, -16.8, -5.6, 5.6, 16.8, 28]) {
      const c = v3(s * (PW - 0.06), -4.4, z), n = v3(-s, 0, 0);
      panel(add(c, scale(n, 0.1)), n, v3(0, 0, s), 1.5, 0.7, M.aqua); b.push(add(c, scale(n, 0.05)), Q(scale(n, -1))); b.box(v3(0, 0.85, 0), v3(1.75, 0.14, 0.12), gold); b.box(v3(0, -0.85, 0), v3(1.75, 0.14, 0.12), gold); b.box(v3(1.64, 0, 0), v3(0.14, 0.75, 0.12), gold); b.box(v3(-1.64, 0, 0), v3(0.14, 0.75, 0.12), gold); b.pop();
    }
  }
  for (const x of [-6.6, -2.2, 2.2, 6.6]) b.box(v3(x, PD + 0.02, 0), v3(0.28, 0.03, PL - 3), M.marbleB, { faces: 'xXzZY', collide: false });

  // outer walls, two floors
  const wallW = v3(-W, 0, L), wallE = v3(W, 0, -L);
  wall(b, wallW, nZ, 2 * L, [[zel, 9]], [{ u: L + 30, v: 4.5, ...low }], {}, 12);
  wall(b, wallE, Z, 2 * L, [[zel, 9]], [{ u: L - 18, v: 4.5, ...low }], {}, 12);
  wall(b, add(wallW, v3(0, G, 0)), nZ, 2 * L, [[mosaic, T - G]], [{ u: L - 30, v: 4.2, ...up }], {}, 12);
  wall(b, add(wallE, v3(0, G, 0)), Z, 2 * L, [[mosaic, T - G]], [{ u: L + 6, v: 4.2, ...up }, { u: L + 42, v: 4.6, ...tube, hw: 3.15, hh: 3.15 }], {}, 12);
  for (const s of [-1, 1]) for (const z of bays) {
    const door = (s < 0 && z === -30) || (s > 0 && z === -18), n = v3(-s, 0, 0);
    b.push(v3(s * W, 0, z), Q(v3(s, 0, 0)));
    // below: niches with a lit back wall. Above: tall fields of gold
    if (!door) {
      b.box(v3(0, 1.1, 0.12), v3(5.9, 1.1, 0.14), M.marbleT, { faces: 'xXYZ' }); b.box(v3(0, 2.28, 0.16), v3(5.95, 0.09, 0.2), gold, { dens: 1.5 });
      b.box(v3(0, 5.6, 0.1), v3(3.6, 2.5, 0.12), gold, { faces: 'xXyYZ' }); b.box(v3(0, 5.6, 0.24), v3(3.3, 2.2, 0.06), mosaic, { faces: 'xXyYZ' });
      panel(v3(0, 8.35, 0.5), v3(0, -1, 0), X, 3.4, 0.16, M.warm);  b.box(v3(0, 8.5, 0.35), v3(3.7, 0.12, 0.35), gold, { dens: 1.5 });
    }
    b.pop(); void n;
    const open = (s < 0 && z === 30) || (s > 0 && (z === 6 || z === 42));
    if (!open) {
      b.push(v3(s * W, 0, z), Q(v3(s, 0, 0)));
      b.box(v3(0, 14.6, 0.12), v3(3.8, 3.7, 0.14), gold, { faces: 'xXyYZ' }); b.box(v3(0, 14.6, 0.28), v3(3.45, 3.35, 0.06), zel, { faces: 'xXyYZ' });
      sun(b, v3(0, 14.6, 0.36), 2.6, gold);
      b.pop();
    }
  }
  b.frame(v3(-W, 4.5, -30), X, low.hw, low.hh, low.c, 0.6, 0.5, gold); b.frame(v3(W, 4.5, -18), nX, low.hw, low.hh, low.c, 0.6, 0.5, gold);
  b.frame(v3(-W, 14.2, 30), X, up.hw, up.hh, up.c, 0.5, 0.4, gold); b.frame(v3(W, 14.2, 6), nX, up.hw, up.hh, up.c, 0.5, 0.4, gold);
  b.frame(v3(W, 14.6, 42), nX, 3.05, 3.05, 1.45, 0.7, 0.5, coral);

  // gallery
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -W : N, x1 = s < 0 ? -N : W;
    ceil(x0, x1, -L, L, 9, M.coffer); floor(x0, x1, -L, L, G, M.checker);
    for (const z of bays) { panel(v3(s * 22, 8.96, z), v3(0, -1, 0), Z, 2.6, 0.22, M.warm); b.box(v3(s * 22, 8.95, z), v3(0.45, 0.06, 3), gold, { faces: 'xXzZ', collide: false }); }
    arcade(b, bays.map((z) => v3(s * N, 0, z)), nZ, v3(-s, 0, 0), 12, 4.9, 4, G + 0.9, 1.5, { face: zel, soffit: mosaic, edge: gold });
    arcade(b, bays.map((z) => v3(s * N, 0, z)), nZ, v3(-s, 0, 0), 12, 4.9, 14.5, T, 1.5, { face: zel, soffit: mosaic, edge: gold });
    for (const z of bays) { b.box(v3(s * N, G + 0.98, z), v3(0.95, 0.09, 6), gold, { faces: 'xXyY', dens: 1.5 }); b.box(v3(s * (N - 0.8), 9.5, z), v3(0.12, 0.5, 6), gold, { faces: 'xXyY', dens: 1.5, collide: false }); }
    for (const z of [-48, ...piers, 48]) {
      column(b, s * N, z, 0, 4, 0.92, { shaft: M.marbleT, trim: gold }); column(b, s * N, z, G + 1.05, 14.5, 0.68, { shaft: M.marbleT, trim: gold }, 16, 1.5);
      if (Math.abs(z) < 48) { b.box(v3(s * (W - 0.2), 4.5, z), v3(0.35, 4.5, 0.8), zel, { faces: 'xXzZ' }); b.box(v3(s * (W - 0.2), (G + T) / 2, z), v3(0.35, (T - G) / 2, 0.8), gold, { faces: 'xXzZ' }); }
    }
    ceil(x0, x1, -L, L, T, M.coffer);
    for (const z of bays) panel(v3(s * 22.4, T - 0.04, z), v3(0, -1, 0), Z, 3, 0.28, M.warm);
    // cornice with hidden light that shines up into the vault
    for (const z of bays) { b.box(v3(s * (N - 1.1), T + 0.15, z), v3(0.55, 0.22, 6), gold, { faces: 'xXyY', dens: 1.6 }); panel(v3(s * (N - 0.85), T + 0.4, z), v3(-s * 0.35, 0.94, 0).norm(), v3(0, 0, 1), 5.2, 0.13, M.warm); }
  }
  // vault: gold mosaic between ribs, glass along the crown
  const VW = N - 0.75, VR = 12.5, sky = 0.27;
  for (const [i, z] of bays.entries()) {
    barrel(b, v3(0, T, z + 6), X, nZ, 12, VW, VR, 22, (t) => (Math.abs(Math.cos(t)) < sky ? { mat: M.glass, o: { occlude: false } } : { mat: Math.abs(Math.cos(t)) < 0.42 ? zel : (Math.floor(t * 7) + i) % 2 ? gold : mosaic }), 1);
    for (const k of [-0.55, -0.18, 0.18, 0.55]) b.cyl(v3(k * VW * sky * 1.7, T + VR * Math.sqrt(1 - (k * sky * 1.7) ** 2) - 0.12, z - 6), v3(k * VW * sky * 1.7, T + VR * Math.sqrt(1 - (k * sky * 1.7) ** 2) - 0.12, z + 6), 0.13, 5, M.brass, { collide: false, dens: 0.6 });
    b.cyl(v3(-VW * sky, T + VR * Math.sqrt(1 - sky * sky) - 0.15, z), v3(VW * sky, T + VR * Math.sqrt(1 - sky * sky) - 0.15, z), 0.1, 5, M.brass, { collide: false, dens: 0.6 });
    for (const s of [-1, 1]) b.box(v3(s * VW * sky, T + VR * Math.sqrt(1 - sky * sky) - 0.2, z), v3(0.3, 0.3, 6), gold, { faces: 'xXyY', dens: 1.4 });
  }
  for (const z of piers) rib(b, v3(0, T, z), X, nZ, VW + 0.05, VR + 0.05, 0.75, 1.5, 22, zel);
  // north end: a tall niche with a cascade and the upper gate
  const NR = 10, NS = 12, ND = 12, GATE = v3(0, 15, -L - ND);
  arcade(b, [v3(0, 0, -L)], X, Z, 2 * N, NR, NS, T + VR + 0.5, 0.02, { face: zel, soffit: gold, edge: gold }, 20, false);
  wall(b, v3(-N, 0, -L), X, N - NR, [[zel, NS]]); wall(b, v3(NR, 0, -L), X, N - NR, [[zel, NS]]);
  wall(b, v3(-NR, 0, -L), nZ, ND, [[mosaic, NS]]); wall(b, v3(NR, 0, -L - ND), Z, ND, [[mosaic, NS]]);
  wall(b, v3(-NR, 0, -L - ND), X, 2 * NR, [[mosaic, 10], [gold, 23]], [{ u: NR, v: 15, ...low }]);
  barrel(b, v3(0, NS, -L), X, nZ, ND, NR, NR, 20, (t) => ({ mat: Math.floor(t * 6.4) % 2 ? mosaic : gold }));
  floor(-NR, NR, -L - ND, -L, 0, stone, 10);
  b.frame(GATE, Z, low.hw, low.hh, low.c, 0.9, 0.7, gold);
  for (const [i, y] of [9, 7.2, 5.4, 3.6, 1.8].entries()) {
    const z0 = -L - ND, z1 = -L - ND + 5 + i * 4.2, w = 5.2;
    b.box(v3(0, y / 2, (z0 + z1) / 2), v3(w - i * 0.35 + 1.4, y / 2, (z1 - z0) / 2), stone, { faces: 'xXYZ' });
    // a lip of brass, so that the water has an edge to fall from
    b.box(v3(0, y + 0.1, z1 - 0.12), v3(w - i * 0.35 + 1.4, 0.14, 0.2), gold, { dens: 1.5 });
    for (const s of [-1, 1]) b.box(v3(s * (w - i * 0.35 + 1.15), y + 0.35, (z0 + z1) / 2 + 1), v3(0.25, 0.4, (z1 - z0) / 2 - 1), gold, { faces: 'xXYZ', dens: 1.5 });
  }
  // aisle ends
  for (const z of [-L, L]) for (const s of [-1, 1]) for (const [y0, h, m] of [[0, 9, zel], [G, T - G, mosaic]] as const) {
    const x0 = s < 0 ? -W : N; if (z < 0) wall(b, v3(x0, y0, z), X, 10, [[m, h]]); else wall(b, v3(x0 + 10, y0, z), nX, 10, [[m, h]]);
    b.push(v3(s * 22, y0 + h / 2, z), Q(v3(0, 0, Math.sign(z)))); b.box(v3(0, 0, 0.1), v3(3.4, h / 2 - 1.4, 0.12), gold, { faces: 'xXyYZ' }); b.box(v3(0, 0, 0.24), v3(3.1, h / 2 - 1.7, 0.06), y0 ? zel : mosaic, { faces: 'xXyYZ' }); if (y0) sun(b, v3(0, 0, 0.32), 2.4, gold); b.pop();
  }
  // south end: portal, sign and a rising sun of brass
  wall(b, v3(N, 0, L), nX, 2 * N, [[zel, 11], [zel, T], [mosaic, T + VR]], [{ u: N, v: 5, ...low }], {}, 12);
  b.frame(v3(0, 5, L), nZ, low.hw, low.hh, low.c, 0.8, 0.6, gold);
  b.push(v3(0, T, L), Q(Z)); sun(b, v3(0, 0, 0.1), 9.5, gold, 0); b.pop();
  b.sign(v3(0, 12.4, L - 0.2), nZ, 15, 1.7, sgn(0), gold); b.sign(v3(-N + 1.6, 12.2, L - 0.2).add(v3(4, -4.6, 0)), nZ, 5, 0.75, sgn(1), gold);
  b.sign(v3(0, 24.2, -L + 0.2), Z, 13, 1.5, sgn(0), gold);
  b.sign(v3(-N + 0.95, 9.9, -30), X, 9.5, 0.75, sgn(4), gold); b.sign(v3(N - 0.95, 9.9, -18), nX, 10.5, 0.75, sgn(5), gold); b.sign(v3(W - 0.3, 18.8, 6), nX, 8, 0.7, sgn(3), gold);
  // who won at water polo: the last figure is a thing
  b.sign(v3(N - 0.95, 9.9, 4), nX, 7.6, 0.8, sgn(9), gold);
  b.sign(v3(0, 20.2, -L - ND + 0.2), Z, 8, 0.8, sgn(15), gold);
  // depth signs on two posts, right at the rim: dry on the first visit only
  for (const [x, z, d] of [[-PW - 0.7, 14, 1], [PW + 0.7, -14, -1], [PW + 0.7, 26, -1]] as const) {
    b.sign(v3(x, 0.72, z), v3(d, 0, 0), 4.6, 0.62, sgn(2), gold); for (const s of [-2, 2]) b.box(v3(x - d * 0.1, 0.3, z + s), v3(0.07, 0.32, 0.07), gold, { collide: false });
  }
  // the gauge beside the niche: one mark per metre
  b.push(v3(13.4, 0, -L), Q(nZ)); // north wall
  b.box(v3(0, 4.5, 0.12), v3(1.7, 4.4, 0.14), M.marbleB, { faces: 'xXyYZ' }); b.box(v3(-0.95, 4.5, 0.35), v3(0.16, 4.2, 0.12), gold);
  for (let i = 0; i <= 8; i++) { b.box(v3(-0.45, i, 0.3), v3(0.42, i % 5 ? 0.05 : 0.1, 0.06), gold, { collide: false }); if (i >= 1 && i <= 5) b.sign(v3(0.85, i, 0.2), Z, 1.35, 0.42, sgn(9 + i), gold); }
  b.pop();
  // the slide comes in from the upper right and ends above the pool
  const HC = v3(82, 0, 44), HR = 18, turns = 2.25, sl: V3[] = [v3(130, 54, -13), v3(125, 54, 5), v3(111, 53.4, 24)];
  for (let i = 0; i <= turns * 8; i++) { const a = (i / 8) * TAU; sl.push(v3(HC.x + HR * Math.cos(a), 52 - (34 * i) / (turns * 8), HC.z + HR * Math.sin(a))); }
  sl.push(v3(62, 16.2, 60), v3(46, 15.1, 47), v3(W, 14.6, 42), v3(16.5, 14.1, 41.4), v3(8, 12, 35), v3(4.4, 8.6, 25.5));
  const slide = new Path(sl, Z, v3(-0.22, -0.42, -0.88).norm(), 2.2);
  const iw = slide.pts.findIndex((p, i) => i > 100 && p.x < W + 0.4), iN = slide.pts.length - 1;
  const stripes = [coral, white, lemon, white, BATH.sea, white];
  skin(b, slide, iw, iN, 3.4, 3.4, 1.62, (_k, i) => stripes[Math.floor(i / 2) % 6], true);
  for (let i = iw + 3; i < iN; i += 4) hoop(b, slide, i, 3.4, 3.4, 1.62, 0, 0.22, 0.3, gold, { collide: false });
  hoop(b, slide, iN, 3.1, 3.1, 1.5, 0, 0.55, 0.5, coral);
  for (const i of [iw + 6, iN - 4]) { const p = slide.pts[i]; b.cyl(v3(p.x, p.y + 3.3, p.z), v3(p.x, T + VR * Math.sqrt(Math.max(0.05, 1 - (p.x / VW) ** 2)) - 0.2, p.z), 0.12, 6, M.brass, { collide: false, dens: 0.8 }); }
  zones[zn.bath] = { name: 'The Grand Bath', probe: v3(8, 7, 6), exposure: 1, gain: 1.9, sun: { c: v3(0, 11, -4), h: v3(28, 23, 57) }, air: 'pool', echo: 'hall' };

  /* ============================================================ changing rooms */
  b.zone = zn.change;
  const CZ0 = 56, CZ1 = 98, CW = 10;
  const enter = new Path([v3(0, 5, CZ0), v3(0, 5, L)], nZ, nZ, 2);
  tunnel(b, enter, { ...low, floor: stone, low: gold, side: zel, high: zel, ceil: gold, strip: { mat: M.warm, every: 2, on: 1 } });
  wall(b, v3(-CW, 0, CZ1), nZ, CZ1 - CZ0, [[mosaic, 2], [zel, 6]], [], {}, 10.5); wall(b, v3(CW, 0, CZ0), Z, CZ1 - CZ0, [[mosaic, 2], [zel, 6]], [], {}, 10.5);
  floor(-CW, CW, CZ0, CZ1, 0, M.tile, 10.5);
  barrel(b, v3(0, 6, CZ1), X, nZ, CZ1 - CZ0, CW, 5, 14, () => ({ mat: zel }), 4);
  wall(b, v3(-CW, 0, CZ0), X, 2 * CW, [[zel, 11.2]], [{ u: CW, v: 5, ...low }]); wall(b, v3(CW, 0, CZ1), nX, 2 * CW, [[zel, 11.2]], [{ u: CW, v: 5, ...low }]);
  // wall() above looks along +X from the north side: turned by hand for the two ends
  for (let z = CZ0 + 5.25; z < CZ1; z += 10.5) { rib(b, v3(0, 6, z + 5.25), X, nZ, CW, 5, 0.35, 0.8, 14, gold); panel(v3(0, 10.9, z), v3(0, -1, 0), Z, 2.8, 0.3, M.warm); b.box(v3(0, 10.85, z), v3(0.55, 0.12, 3.1), gold, { faces: 'xXzZ', collide: false }); }
  // lockers on both sides, numbered in brass, some doors open
  for (const s of [-1, 1]) for (let i = 0; i < 24; i++) {
    const z = CZ0 + 7 + i * 1.2, x = s * (CW - 0.55); if (i % 8 === 7) continue;
    b.box(v3(x, 1.5, z), v3(0.55, 1.5, 0.58), i % 2 ? M.teal : M.wood, { faces: 'xXzZY', dens: 2 }); b.box(v3(x - s * 0.57, 2.3, z), v3(0.03, 0.16, 0.2), gold, { collide: false }); b.box(v3(x - s * 0.58, 1.45, z + 0.4), v3(0.05, 0.2, 0.05), gold, { collide: false });
    if (rng.next() < 0.22) { b.push(v3(x - s * 0.55, 1.5, z - 0.56), Quat.axis(0, 1, 0, s * rng.range(0.7, 1.9))); b.box(v3(-s * 0.55, 0, 0), v3(0.55, 1.42, 0.04), M.teal, { dens: 2 }); b.pop(); }
  }
  // light behind the edge of the lockers, up to the tiles
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const z = CZ0 + 5.25 + i * 10.5; b.box(v3(s * (CW - 0.3), 3.3, z), v3(0.3, 0.14, 5.25), gold, { faces: 'xXyY', dens: 1.6 }); panel(v3(s * (CW - 0.22), 3.47, z), v3(-s * 0.35, 0.94, 0).norm(), Z, 4.9, 0.12, M.warm); }
  for (const z of [70, 84]) { b.box(v3(0, 0.55, z), v3(0.7, 0.08, 4), M.wood, { dens: 2 }); for (const k of [-3, 0, 3]) b.box(v3(0, 0.24, z + k), v3(0.55, 0.24, 0.12), gold, { dens: 2 }); }
  tunnel(b, new Path([v3(0, 5, 116), v3(0, 5, CZ1)], nZ, nZ, 2), { ...low, floor: M.tile, low: M.brass, side: M.panel, high: M.panel, ceil: M.brass, strip: { mat: M.warm, every: 3, on: 1 }, rib: { mat: M.brass, every: 4, depth: 0.35, width: 0.5 } });
  b.poly(v3(0, 5, 116), nX, Y, oct(4, 4, 1.2), { mat: M.wood }); b.box(v3(0, 5, 115.7), v3(2.8, 3, 0.25), M.brass, { faces: 'xXyYz' });
  b.sign(v3(0, 9.7, CZ1 - 0.2), nZ, 6, 0.7, sgn(8), gold); b.sign(v3(0, 9.7, CZ0 + 0.2), Z, 7, 0.8, sgn(0), gold);
  zones[zn.change] = { name: 'Changing rooms', probe: v3(0, 5, 77), exposure: 1.1, gain: 1.7, air: 'hall', echo: 'tube' };

  /* ============================================================ steam bath */
  b.zone = zn.steam;
  const H = v3(-64, 4.9, -30), HRo = 18, HV = HRo / Math.cos(Math.PI / 8), HS = 2 * HRo * Math.tan(Math.PI / 8);
  const toH = new Path([v3(-W, 4.5, -30), v3(-32, 5.1, -30), v3(-41, 9, -30), v3(H.x + HRo, 9.4, -30)], nX, nX, 1.6);
  tunnel(b, toH, { ...low, floor: stone, low: gold, side: mosaic, high: mosaic, ceil: gold, strip: { mat: M.amber, every: 3, on: 1 } });
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, d = v3(Math.sin(a), 0, Math.cos(a)), u = cross(Y, d).mul(-1), o = add(H, scale(d, HRo)).addS(u, -HS / 2);
    const hole = k === 2 || k === 6 ? { u: HS / 2, v: 4.5, ...low } : k === 4 ? { u: HS / 2, v: 6.9, hw: 2.8, hh: 2.8, c: 1 } : null;
    wall(b, o, u, HS, [[stone, 10.2]], hole ? [hole] : []);
    const c = add(H, scale(d, HRo));
    b.push(c, Q(d));
    if (hole) b.frame(v3(0, hole.v, 0), Z, hole.hw, hole.hh, hole.c, 0.6, 0.5, gold);
    else {
      // niche with a basin
      b.box(v3(0, 3.4, 0.15), v3(4.6, 3.4, 0.2), mosaic, { faces: 'xXYZ' }); b.box(v3(0, 6.95, 0.25), v3(4.9, 0.16, 0.35), gold, { dens: 1.6 });
      b.box(v3(0, 0.45, 2), v3(5.6, 0.45, 1.7), stone, { faces: 'xXYZ' }); b.lathe(v3(0, 0.9, 1.9), [[0.5, 0], [0.55, 0.9], [1.35, 1.4], [1.45, 1.7], [1.25, 1.7], [0.9, 1.35], [0.02, 1.25]], 20, gold);
      panel(v3(0, 6.7, 0.7), v3(0, -0.8, 0.6).norm(), X, 3.6, 0.14, M.amber);
    }
    b.pop();
    const e = a + Math.PI / 8, cd = v3(Math.sin(e), 0, Math.cos(e)), cc = add(H, scale(cd, HV - 0.5)); column(b, cc.x, cc.z, H.y, H.y + 10.2, 0.6, { shaft: M.marbleT, trim: gold }, 14);
  }
  b.lathe(H, [[HV + 0.05, 0], [6.4, 0]], 8, stone, { flat: true, a0: Math.PI / 8, a1: Math.PI / 8 + TAU });
  b.lathe(H, [[6.4, 0], [6.4, 0.95], [6.6, 1], [6.6, 1.35], [0.02, 1.35]], 8, [M.marbleB, gold, stone, M.marbleT], { flat: true, a0: Math.PI / 8, a1: Math.PI / 8 + TAU });
  b.lathe(add(H, v3(0, 0.12, 0)), [[6.44, 0], [6.44, 0.35]], 8, M.amber, { flat: true, a0: Math.PI / 8, a1: Math.PI / 8 + TAU, collide: false });
  // dome with holes of light in it
  const dom: [number, number][] = []; for (let i = 0; i <= 7; i++) { const t = (i / 7) * (Math.PI / 2 - 0.14); dom.push([HV * Math.cos(t), 10.2 + 12.5 * Math.sin(t)]); }
  b.lathe(H, dom.slice().reverse(), 8, dom.slice(1).map((_, i) => (i % 2 ? M.marbleT : stone)), { flat: true, a0: Math.PI / 8, a1: Math.PI / 8 + TAU });
  b.lathe(H, [[0.02, dom[7][1] + 1.2], [dom[7][0], dom[7][1]]], 8, M.cool, { flat: true, a0: Math.PI / 8, a1: Math.PI / 8 + TAU });
  for (let k = 0; k < 8; k++) for (let i = 0; i < 6; i++) {
    const a = (k * Math.PI) / 4, d = v3(Math.sin(a), 0, Math.cos(a)), t = cross(Y, d), c8 = Math.cos(Math.PI / 8), [r0, y0] = dom[i], [r1, y1] = dom[i + 1];
    const n = v3().addS(d, -(y1 - y0)).addS(Y, (r1 - r0) * c8).norm(), m = add(H, scale(d, ((r0 + r1) / 2) * c8)).addS(Y, (y0 + y1) / 2).addS(n, 0.03), cnt = [4, 3, 3, 2, 1, 1][i], w = (r1 + r0) * 0.5 * Math.sin(Math.PI / 8) * 2;
    for (let j = 0; j < cnt; j++) { const off = ((j + 0.5) / cnt - 0.5) * w * 0.82, c = m.clone().addS(t, off), R = 0.5 - i * 0.03, v = cross(n, t).norm(); star(b, c, t, v, R, i % 2 ? M.cool : M.warm); }
  }
  b.sign(v3(H.x + HRo - 0.3, 14.3, -30), nX, 5, 0.6, sgn(0), gold); b.sign(v3(H.x - HRo + 0.3, 14.3, -30), X, 6, 0.65, sgn(7), gold); b.sign(v3(H.x, 14.75, H.z - HRo + 0.3), Z, 2.2, 0.36, sgn(17), gold);
  zones[zn.steam] = { name: 'Steam bath', probe: v3(H.x, 11, H.z), exposure: 1.2, gain: 1.3, air: 'steam', echo: 'dome' };

  /* ============================================================ vent: the way around */
  b.zone = zn.vent;
  const small = { hw: 2.8, hh: 2.8, c: 1 };
  const vent = new Path([v3(H.x, 11.8, H.z - HRo), v3(-65, 12, -58), v3(-82, 12.6, -68), v3(-108, 11.5, -64), v3(-130, 9, -50), v3(-142, 6, -32), v3(-143, 4.5, -20), v3(-143, 4.5, -12)], nZ, Z, 2.2);
  tunnel(b, vent, { ...small, floor: M.grate, low: M.dark, side: M.dark, high: M.dark, ceil: M.dark, strip: { mat: M.amber, every: 7, on: 1 }, rib: { mat: M.brass, every: 4, depth: 0.25, width: 0.4 }, pipes: [{ a: 2.3, b: 1.2, r: 0.22, mat: M.brass }, { a: -2.4, b: -0.6, r: 0.16, mat: M.brass }] });
  zones[zn.vent] = { name: 'Vent', probe: vent.at(vent.len * 0.5).p, exposure: 1.35, gain: 2.6, air: 'vent', echo: 'tube' };

  /* ============================================================ cistern */
  b.zone = zn.cistern;
  const C = { x0: -148, x1: -88, z0: -12, z1: 28, y0: -8, s: 7, r: 5 };
  const toC = new Path([v3(H.x - HRo, 9.4, -30), v3(-94, 8.6, -31), v3(-107, 6, -28), v3(-113, 4.6, -19), v3(-113, 4.5, C.z0)], nX, Z, 2);
  b.zone = zn.steam; tunnel(b, toC, { ...low, floor: stone, low: M.marbleT, side: stone, high: stone, ceil: M.marbleT, strip: { mat: M.amber, every: 5, on: 1 }, rib: { mat: stone, every: 5, depth: 0.35, width: 0.7 } });
  b.zone = zn.cistern;
  const CH = 20.4;
  wall(b, v3(C.x0, C.y0, C.z0), X, 60, [[stone, CH]], [{ u: 5, v: 12.5, ...small }, { u: 35, v: 12.5, ...low }], {}, 10); wall(b, v3(C.x1, C.y0, C.z1), nX, 60, [[stone, CH]], [{ u: 25, v: 12.5, ...low }], {}, 10);
  wall(b, v3(C.x0, C.y0, C.z1), nZ, 40, [[stone, CH]], [], {}, 10); wall(b, v3(C.x1, C.y0, C.z0), Z, 40, [[stone, CH]], [], {}, 10);
  floor(C.x0, C.x1, C.z0, C.z1, C.y0, M.marbleT, 10);
  groin(b, v3(C.x0, 0, C.z0), 6, 4, 10, C.s, C.r, stone);
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 4; j++) {
    const x = C.x0 + i * 10, z = C.z0 + j * 10; if (TUBES.some((t) => Math.abs(t.x - x) < 1 && Math.abs(t.z - z) < 1)) continue;
    column(b, x, z, C.y0, C.s, 0.85, { shaft: (i + j) % 3 ? stone : M.marbleT, trim: gold }, 14, 1.5);
    // lamps just above the water, shining up the columns
    if (i % 6 && j % 4) { b.lathe(v3(x, -0.9, z), [[1.02, 0], [1.3, 0.12], [1.3, 0.3], [1.02, 0.3]], 14, gold, { dens: 1.5 }); b.lathe(v3(x, -0.55, z), [[1.26, 0], [1.02, 0.01]], 14, M.amber, { flat: true, collide: false }); }
  }
  for (const [i, t] of TUBES.entries()) {
    b.lathe(v3(t.x, 0, t.z), [[2.7, C.y0], [2.7, -2], [2.45, -1.6], [2.1, -1.4]], 24, [M.marbleB, gold, gold]);
    b.lathe(v3(t.x, 0, t.z), [[2, -1.5], [2, 6.4]], 32, M.glass, { occlude: false });
    b.lathe(v3(t.x, 0, t.z), [[2.05, 6.2], [2.4, 6.4], [2.7, 6.9], [2.7, 7.05]], 24, gold); b.box(v3(t.x, 7.1, t.z), v3(2, 0.2, 2), gold);
    b.lathe(v3(t.x, 0, t.z), [[2.7, 7.05], [0.05, 7.05]], 24, gold, { flat: true }); b.lathe(v3(t.x, 0, t.z), [[0.02, 6.2], [2.05, 6.2]], 24, gold, { flat: true });
    // one thin ring of brass per level, so that the steps can be counted
    for (const y of TUBE_Y) for (const s of [1]) b.lathe(v3(t.x, y, t.z), [[2.0, -0.05], [2.09, -0.03], [2.09, 0.03], [2.0, 0.05]], 28, gold, { collide: false, dens: 1 * s });
    void i;
  }
  // pipes with the wheels on them
  const pipe = (a: V3, c: V3, r = 0.45) => b.cyl(a, c, r, 12, M.brass, { dens: 2 });
  for (const i of [0, 1]) { const y = -0.6; pipe(v3(TUBES[i].x + 1.9, y, 8), v3(TUBES[i + 1].x - 1.9, y, 8)); const v = VALVES[i]; pipe(v3(v.x, y, 8), v3(v.x, 1.2, 8), 0.4); pipe(v3(v.x, 1.2, 8), v3(v.x, 2.4, 7.2), 0.3); sphere(b, v3(v.x, y, 8), 0.75, gold); }
  { const y = -0.6, z = 1.4; pipe(v3(TUBES[2].x, y, 6.2), v3(TUBES[2].x, y, z)); pipe(v3(TUBES[2].x, y, z), v3(TUBES[0].x, y, z)); pipe(v3(TUBES[0].x, y, z), v3(TUBES[0].x, y, 6.2)); for (const k of [0, 2]) sphere(b, v3(TUBES[k].x, y, z), 0.62, gold); const v = VALVES[2]; pipe(v3(v.x, y, z), v3(v.x, 1.2, z), 0.4); pipe(v3(v.x, 1.2, z), v3(v.x, 2.4, z - 0.8), 0.3); sphere(b, v3(v.x, y, z), 0.75, gold); }
  b.frame(v3(-113, 4.5, C.z0), Z, low.hw, low.hh, low.c, 0.55, 0.5, gold); b.frame(v3(-113, 4.5, C.z1), nZ, low.hw, low.hh, low.c, 0.8, 0.7, gold); b.frame(v3(-113, 4.5, C.z1 + 0.12), nZ, up.hw, up.hh, up.c, 0.5, 0.06, gold); b.frame(v3(-143, 4.5, C.z0), Z, small.hw, small.hh, small.c, 0.4, 0.4, M.brass);
  b.sign(v3(-113, 9.55, C.z1 - 0.3), nZ, 5, 0.6, sgn(16), gold);
  zones[zn.cistern] = { name: 'Cistern', probe: v3(-113, 3, 3), exposure: 1.3, gain: 2.7, air: 'vault', echo: 'dome' };

  /* ============================================================ overflow: back to the hall with the water */
  b.zone = zn.overflow;
  const flow = new Path([v3(-113, 4.5, C.z1), v3(-112, 5, 42), v3(-98, 8, 55), v3(-76, 11, 56), v3(-56, 13.6, 42), v3(-42, 14.2, 30.6), v3(-W, 14.2, 30)], Z, X, 2.1);
  tunnel(b, flow, { ...up, hw: 3.8, floor: mosaic, low: mosaic, side: stone, high: stone, ceil: gold, strip: { mat: M.warm, every: 5, on: 1 }, rib: { mat: gold, every: 6, depth: 0.3, width: 0.6 } });
  zones[zn.overflow] = { name: 'Overflow', probe: flow.at(flow.len * 0.5).p, exposure: 1.2, gain: 2.2, air: 'duct', echo: 'tube' };

  /* ============================================================ aquarium */
  b.zone = zn.aquarium;
  const A = { x0: 49, x1: 113, z0: -44, z1: -4, y0: -4, y1: 29 };
  const toA = new Path([v3(W, 4.5, -18), v3(32, 5.1, -18), v3(42, 9, -18), v3(A.x0, 9.4, -18)], X, X, 1.6);
  tunnel(b, toA, { ...low, floor: M.marbleT, low: gold, side: M.marbleT, high: M.marbleT, ceil: gold, strip: { mat: M.cool, every: 4, on: 1 } });
  wall(b, v3(A.x0, A.y0, A.z1), nZ, 40, [[deep, 33]], [{ u: 14, v: 13.4, ...low }], {}, 13); wall(b, v3(A.x1, A.y0, A.z0), Z, 40, [[deep, 33]], [{ u: 21, v: 16, ...low }], {}, 13);
  wall(b, v3(A.x0, A.y0, A.z0), X, 64, [[deep, 33]], [], {}, 13);
  wall(b, v3(A.x1, A.y0, A.z1), nX, 64, [[deep, 33]], [{ u: A.x1 - 55, v: 18.3, hw: 5.2, hh: 3, c: 0.6 }], {}, 13);
  // sea bed: soft dunes
  const NX = 16, NZ = 10, hgt = (x: number, z: number) => A.y0 + 1.1 + Math.sin(x * 0.21 + z * 0.13) * 0.9 + Math.sin(z * 0.37 - x * 0.09) * 0.6 + Math.max(0, Math.abs(z + 24) - 11) * 0.42;
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const p = (a: number, c: number) => { const x = A.x0 + (a * 64) / NX, z = A.z0 + (c * 40) / NZ; return v3(x, hgt(x, z), z); }, n = (a: number, c: number) => { const q = p(a, c); return v3(hgt(q.x - 1, q.z) - hgt(q.x + 1, q.z), 2, hgt(q.x, q.z - 1) - hgt(q.x, q.z + 1)).norm(); };
    b.quad(p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), p(i, j), { mat: sand, dens: 2, n: [n(i, j + 1), n(i + 1, j + 1), n(i + 1, j), n(i, j)] });
  }
  ceil(A.x0, A.x1, A.z0, A.z1, A.y1, surf, 13, { dens: 1 });
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) panel(v3(A.x0 + 7 + i * 12.5, A.y1 - 0.06, A.z0 + 7 + j * 13), v3(0, -1, 0), X, 2.6, 1.5, (i + j) % 2 ? M.cool : M.aqua);
  const glassP = new Path([v3(A.x0, 9.4, -18), v3(64, 10, -21), v3(80, 11, -26.5), v3(97, 11.8, -25.5), v3(A.x1, 12, -23)], X, X, 2);
  skin(b, glassP, 0, glassP.pts.length - 1, low.hw, low.hh, low.c, (k) => (k === 0 ? M.checker : k === 1 || k === 7 ? gold : null), false);
  skin(b, glassP, 0, glassP.pts.length - 1, low.hw, low.hh, low.c, (k) => (k > 1 && k < 7 ? M.glass : null), false, { occlude: false, dens: 0.6 });
  skin(b, glassP, 0, glassP.pts.length - 1, low.hw + 0.25, low.hh + 0.25, low.c + 0.1, (k) => (k === 0 || k === 1 || k === 7 ? M.dark : null), true, { collide: false });
  for (let i = 1; i < glassP.pts.length; i += 5) hoop(b, glassP, i, low.hw, low.hh, low.c, 0.12, 0.3, 0.45, gold);
  for (let i = 0; i < 26; i++) { const x = rng.range(A.x0 + 3, A.x1 - 3), side = i % 2 ? 1 : -1, z = -24 + side * rng.range(9, 18), r = rng.range(0.8, 2.6); rock(b, rng, v3(x, hgt(x, z) + r * 0.2, z), r, reef); }
  for (const [x, z, h] of [[60, -35, 13], [74, -10, 11], [101, -37, 15], [90, -9, 9]] as const) for (let i = 0; i < 6; i++) rock(b, rng, v3(x + rng.range(-1.4, 1.4), hgt(x, z) + (i * h) / 6, z + rng.range(-1.4, 1.4)), 3.4 - i * 0.38, reef);
  b.frame(v3(A.x0, 9.4, -18), X, low.hw, low.hh, low.c, 0.6, 0.6, gold); b.frame(v3(A.x1, 12, -23), nX, low.hw, low.hh, low.c, 0.6, 0.6, gold);
  zones[zn.aquarium] = { name: 'Aquarium', probe: v3(80, 13, -26.5), exposure: 1.15, gain: 2.2, air: 'vault', echo: 'tube' };

  /* ============================================================ tower with the water slide */
  b.zone = zn.tower;
  const TW = v3(130, 7, -23), TR = 10, TH = 55, TS = 2 * TR * Math.tan(Math.PI / 12);
  const toT = new Path([v3(A.x1, 12, -23), v3(TW.x - TR, 12, -23)], X, X, 1.4);
  tunnel(b, toT, { ...low, floor: M.checker, low: gold, side: zel, high: zel, ceil: gold, strip: { mat: M.warm, every: 2, on: 1 } });
  // a square shaft with rounded corners, tiled in the colors of the slide
  const tw = (y0: number, y1: number, m: number, holes: Record<number, any> = {}) => { for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, d = v3(Math.sin(a), 0, Math.cos(a)), u = cross(Y, d).mul(-1); const h = holes[k]; wall(b, add(TW, scale(d, TR)).addS(u, -TR + 3).add(v3(0, y0 - TW.y, 0)), u, 2 * TR - 6, [[m, y1 - y0]], h ? [{ u: TR - 3, ...h }] : []); const e = a + Math.PI / 4, cd = v3(Math.sin(e), 0, Math.cos(e)), cu = cross(Y, cd).mul(-1), cl = 3 * Math.SQRT2; wall(b, add(TW, scale(cd, TR * Math.SQRT2 - cl / 2)).addS(cu, -cl / 2).add(v3(0, y0 - TW.y, 0)), cu, cl, [[m, y1 - y0]]); } };
  const top = TW.y + TH;
  tw(TW.y, 18, zel, { 3: { v: 5, ...low } });
  const cols = [M.teal, white, coral, white, lemon, white]; for (let i = 0; i < 6; i++) tw(18 + i * 5, 23 + i * 5, cols[i]);
  tw(48, top, zel, { 0: { v: 6, ...tube } });
  floor(TW.x - TR, TW.x + TR, TW.z - TR, TW.z + TR, TW.y, M.checker, 10); ceil(TW.x - TR, TW.x + TR, TW.z - TR, TW.z + TR, top, M.coffer, 10);
  for (let y = 18; y <= 48; y += 5) for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2, d = v3(Math.sin(a), 0, Math.cos(a)); b.push(add(TW, scale(d, TR)).add(v3(0, y - TW.y, 0)), Q(d)); b.box(v3(0, 0, 0.12), v3(TR - 3, 0.16, 0.16), gold, { dens: 1.5 }); panel(v3(0, 0.24, 0.16), v3(0, 0.8, 0.6).norm(), X, TR - 3.4, 0.1, y % 10 ? M.warm : M.aqua); b.pop(); }
  panel(v3(TW.x, top - 0.05, TW.z), v3(0, -1, 0), X, 5, 5, M.warm); b.box(v3(TW.x, top - 0.1, TW.z), v3(5.4, 0.12, 0.25), gold); b.box(v3(TW.x, top - 0.1, TW.z), v3(0.25, 0.12, 5.4), gold);
  b.frame(v3(TW.x, 54, TW.z + TR), nZ, tube.hw, tube.hh, tube.c, 0.8, 0.6, coral); b.frame(v3(TW.x - TR, 12, TW.z), X, low.hw, low.hh, low.c, 0.6, 0.5, gold);
  b.sign(v3(TW.x, 59, TW.z + TR - 0.3), nZ, 7, 0.9, sgn(6), gold); b.sign(v3(TW.x + TR - 0.3, 14, TW.z), nX, 8, 1, sgn(6), gold);
  zones[zn.tower] = { name: 'Slide tower', probe: v3(TW.x, 30, TW.z), exposure: 1.05, gain: 1.9, air: 'shaft', echo: 'room' };

  b.zone = zn.slide;
  skin(b, slide, 0, iN, tube.hw, tube.hh, tube.c, (k, i) => (k === 0 ? mosaic : k === 1 || k === 7 ? gold : stripes[Math.floor(i / 5) % 6]), false);
  for (let i = 4; i < iN - 1; i += 5) hoop(b, slide, i, tube.hw, tube.hh, tube.c, 0.07, 0, 0.55, i % 2 ? M.warm : M.aqua, { collide: false });
  zones[zn.slide] = { name: 'Water slide', probe: slide.at(slide.len * 0.5).p, exposure: 1.05, gain: 1.2, air: 'duct', echo: 'tube' };

  /* ============================================================ quiet room */
  b.zone = zn.quiet;
  const R = { x0: 34, x1: 63, z0: -1.5, z1: 14.5, y0: 10.2, y1: 19.2 };
  const toQ = new Path([v3(W, 14.2, 6), v3(R.x0, 14.2, 6)], X, X, 1.75);
  tunnel(b, toQ, { ...up, floor: M.carpet, low: M.wood, side: M.wallpaper, high: M.wallpaper, ceil: gold, strip: { mat: M.warm, every: 4, on: 1 } });
  wall(b, v3(R.x0, R.y0, R.z1), nZ, 16, [[M.wallpaper, 9]], [{ u: 8.5, v: 4, ...up }]); wall(b, v3(R.x1, R.y0, R.z0), Z, 16, [[M.wallpaper, 9]], []);
  wall(b, v3(R.x0, R.y0, R.z0), X, 29, [[M.wallpaper, 9]], [{ u: 55 - R.x0, v: 4.1, hw: 5.2, hh: 3, c: 0.6 }]); wall(b, v3(R.x1, R.y0, R.z1), nX, 29, [[M.wallpaper, 9]], [], {}, 14.5);
  floor(R.x0, R.x1, R.z0, R.z1, R.y0, M.carpet, 14.5); ceil(R.x0, R.x1, R.z0, R.z1, R.y1, M.coffer, 14.5);
  tunnel(b, new Path([v3(55, 14.3, R.z0), v3(55, 14.3, A.z1)], nZ, nZ, 1.25), { hw: 5.2, hh: 3, c: 0.6, floor: M.wood, low: gold, side: gold, high: gold, ceil: gold });
  b.quad(v3(55 - 5.2, 11.3, -2.7), v3(55 + 5.2, 11.3, -2.7), v3(55 + 5.2, 17.3, -2.7), v3(55 - 5.2, 17.3, -2.7), { mat: M.glass, occlude: false });
  b.frame(v3(55, 14.3, R.z0), Z, 5.2, 3, 0.6, 0.45, 0.35, gold);
  for (const s of [0, 1]) { const z = s ? R.z1 - 0.12 : R.z0 + 0.12; for (const [x, w] of s ? [[41, 6.6], [55.5, 7]] : [[41, 6.4]]) b.box(v3(x, R.y0 + 1.2, z), v3(w, 1.2, 0.12), M.wood, { faces: 'xXYzZ' }); }
  for (const x of [40, 49, 58]) { panel(v3(x, R.y1 - 0.05, 6.5), v3(0, -1, 0), Z, 3.4, 0.3, M.warm); b.box(v3(x, R.y1 - 0.08, 6.5), v3(0.5, 0.1, 3.7), gold, { faces: 'xXzZ', collide: false }); }
  b.sign(v3(R.x1 - 0.25, 17.4, 6.5), nX, 7, 0.7, sgn(3), gold);
  zones[zn.quiet] = { name: 'Quiet room', probe: v3(48, 14.5, 7), exposure: 1.25, gain: 2.6, air: 'none', echo: 'room' };

  /* ============================================================ way out */
  b.zone = zn.exit;
  const out = new Path([GATE.clone(), v3(0, 15, -L - ND - 32)], nZ, nZ, 2);
  tunnel(b, out, { ...low, floor: M.parquet, low: M.brass, side: M.marbleT, high: M.marbleT, ceil: M.brass, strip: { mat: M.amber, every: 3, on: 1 }, rib: { mat: M.brass, every: 4, depth: 0.3, width: 0.5 }, pipes: [{ a: 3.5, b: 1.9, r: 0.12, mat: M.brass }, { a: 3.55, b: 1.55, r: 0.1, mat: M.rubber }, { a: 3.5, b: 1.2, r: 0.14, mat: M.brass }, { a: -3.5, b: 1.9, r: 0.12, mat: M.rubber }, { a: -3.55, b: 1.5, r: 0.12, mat: M.brass }] });
  b.poly(v3(0, 15, -L - ND - 32), X, Y, oct(4, 4, 1.2), { mat: M.wood }); b.box(v3(0, 15, -L - ND - 31.7), v3(2.9, 3.1, 0.25), M.brass, { faces: 'xXyYZ' });
  zones[zn.exit] = { name: 'Cable corridor', probe: v3(0, 15, -76), exposure: 1.2, gain: 2.2, air: 'relays', echo: 'tube' };

  const sunD = v3(0.3, -0.88, 0.34).norm();
  b.lights.push({ kind: 'sun', d: sunD, col: [7.6, 6.8, 5.6], spread: 0.02 });
  b.pack();
  return { b, zones, sun: sunD, sky: [1.15, 1.35, 1.7] as [number, number, number], paths: { enter, toH, toC, vent, flow, toA, glass: glassP, toT, slide, toQ, out }, H, GATE, TW, hgt, A, R, C, slideWall: iw };
}

/** Flat sun of brass rays on a wall, in the local frame x, y with z to the room. */
function sun(b: LevelBuilder, c: V3, r: number, mat: number, from = -1) {
  const n = 24, o = { mat, collide: false, dens: 1.2 };
  for (let i = 0; i < n; i++) {
    const a = from < 0 ? (i / n) * TAU : (i / (n - 1)) * Math.PI, w = r * 0.035, d = v3(Math.cos(a), Math.sin(a), 0), t = v3(-d.y, d.x, 0), l = i % 2 ? r : r * 0.8;
    b.quad(add(c, scale(d, r * 0.34).addS(t, -w)), add(c, scale(d, l).addS(t, -w * 1.9)), add(c, scale(d, l).addS(t, w * 1.9)), add(c, scale(d, r * 0.34).addS(t, w)), o);
  }
  const p: [number, number][] = []; const N = 24, half = from >= 0; for (let i = 0; i < N; i++) { const a = half ? (i / (N - 1)) * Math.PI : (i / N) * TAU; p.push([Math.cos(a) * r * 0.27, Math.sin(a) * r * 0.27]); }
  b.poly(add(c, v3(0, 0, 0.02)), X, Y, p, o);
}
/** Star with eight points, flush with a ceiling. */
function star(b: LevelBuilder, c: V3, u: V3, v: V3, r: number, mat: number) {
  const pts: [number, number][] = [[0, 0]], tris: number[] = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, k = i % 2 ? r * 0.72 : r; pts.push([Math.cos(a) * k, Math.sin(a) * k]); tris.push(0, i + 1, ((i + 1) % 16) + 1); }
  b.flat(c, u, v, pts, tris, { mat, collide: false });
  b.lights.push({ kind: 'rect', c: c.clone(), u: scale(u, r * 0.8), v: scale(v, r * 0.8), n: cross(u, v).norm(), col: mat === M.cool ? [4.6, 6.6, 8] : [9, 6.6, 3.9] });
}
/** Boulder: a ball with bumps. */
function rock(b: LevelBuilder, rng: Rng, c: V3, r: number, mat: number) {
  const seg = 9, rows = 6, off = rng.range(0, 9), P: V3[][] = [], NN: V3[][] = [];
  for (let j = 0; j <= rows; j++) { P.push([]); NN.push([]); for (let i = 0; i <= seg; i++) { const a = ((i % seg) / seg) * TAU, e = -Math.PI / 2 + (j / rows) * Math.PI, d = v3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)), k = r * (0.82 + 0.2 * Math.sin(d.x * 3.1 + off) * Math.cos(d.z * 2.7 - off) + 0.14 * Math.sin(d.y * 5 + d.x * 4 + off * 2)); P[j].push(add(c, v3(d.x * k * 1.15, d.y * k * 0.85, d.z * k))); NN[j].push(d); } }
  for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) b.quad(P[j][i], P[j][i + 1], P[j + 1][i + 1], P[j + 1][i], { mat, dens: 1.6, n: [NN[j][i], NN[j][i + 1], NN[j + 1][i + 1], NN[j + 1][i]] });
}
void sub; void nX;
