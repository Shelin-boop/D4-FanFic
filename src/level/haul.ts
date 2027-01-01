import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { LevelBuilder, Opt, Path, oct, tunnel } from './builder';
import { M, SIGNS, addMat } from './materials';
import type { LevelDef, PickupKind, ThingDef } from './types';
import type { Chapter } from './chapter';
import { HaulScript } from './haul-script';
import { furnish } from './haul-furnish';
/** The ground outside the dome, own pictures: tools/surfaces/haul.py */
const MOON = addMat('plaster', 'moon', { own: true, gloss: 0.28, tile: 38, albedo: [0.12, 0.15, 0.2] });
/** smooth noise about -1..1 without sin(), so that the baked light fits in every browser */
const dots = (i: number, j: number) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1; };
const soft = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (dots(i, j) * (1 - u) + dots(i + 1, j) * u) * (1 - w) + (dots(i, j + 1) * (1 - u) + dots(i + 1, j + 1) * u) * w; };
const ridge = (x: number, y: number) => 1 - Math.abs(soft(x, y)) * 2;

/** Chapter 8, "The Long Haul": the wine cellar with the vault, the hotel's tug, and 1,700 m of shaft up to the sun. */
const TAU = Math.PI * 2, D16 = TAU / 16, IN = 1 / Math.cos(Math.PI / 16);
export const Z = { pipe: 0, lock: 1, cellar: 2, shed: 3, rest: 4, s7: 5, s6: 6, s5: 7, s4: 8, s3: 9, s2: 10, s1: 11, s0: 12, top: 13, out: 14 } as const;
/** Signs that only this chapter uses. */
export const HAUL_SIGNS = [
  'WINE CELLAR', 'PRESSURE VAULT  40 BAR', 'STAFF ENTRANCE', 'HOTEL TUG  ASK AT RECEPTION', 'STAFF ROOM', 'MACHINE OF THE MONTH',
  '7  RESEARCH STATION', '6  SWITCHBOARD', '5  THE BATHS', '4  COLD STORES', '3  LAUNDRY', '2  THE ORCHARD', '1  ARRIVALS', 'DEPARTURES', 'CHECKOUT', 'THANK YOU FOR STAYING',
];
const sg = (i: number) => SIGNS.length + i;

/** Shaft radius (to the middle of a side) and the heights where the parts begin. */
export const R = 12;
export const CUT = [34, 240, 450, 660, 860, 1080, 1290, 1500, 1700];
export const VAULT = { p: v3(0, 0, 0), r: 3.5, half: 1.5 };
/** The ocean can only climb this far: nine tenths of the way through the ice. */
export const SEA = 1512;
export const TOP = 1700;

/** machines that help, and how many of each */
export const CREW = [['porter', 6], ['hop', 8], ['gardener', 4], ['guard', 1]] as const;
/** Turns a model that points along +Y towards d. */
export const aim = (d: V3) => { const y = d.clone().norm(), x = (Math.abs(y.y) > 0.9 ? cross(y, v3(0, 0, 1)) : cross(y, v3(0, 1, 0))).norm(); return Quat.basis(x, y, cross(x, y)); };

/** Places the script needs. */
export interface HaulPlaces {
  shaft: Path; bell: V3; phone: V3; dock: V3; dray: V3; pad: V3; padR: number; door0: V3;
  levers: { id: string; p: V3; d: V3; arm: number }[]; arms: { a: number; d: V3 }[];
  landings: { n: number; c: V3; d: V3; y: number; s: number }[];
  gates: { id: string; s: number; y: number }[]; ledge: V3;
}

const cache: { p: HaulPlaces | null } = { p: null };
export const places = () => cache.p!;
function build(): LevelDef {
  const b = new LevelBuilder(), rng = new Rng(1700);
  const X = v3(1, 0, 0), Y = v3(0, 1, 0), nX = v3(-1, 0, 0), nZ = v3(0, 0, -1), pZ = v3(0, 0, 1);
  const zones: LevelDef['zones'] = [];

  /* ------------------------------------------------------------ helpers */
  /** corner k of a 16-sided ring; side j lies between corners j - 1 and j, its direction is j * 22.5 degrees from +x towards -z */
  const vx = (c: V3, r: number, y: number, k: number) => { const a = (k + 0.5) * D16; return v3(c.x + r * IN * Math.cos(a), y, c.z - r * IN * Math.sin(a)); };
  const dir = (j: number) => v3(Math.cos(j * D16), 0, -Math.sin(j * D16));
  /** quad that faces the point `to` */
  const face = (p0: V3, p1: V3, p2: V3, p3: V3, to: V3, o: Opt) => { const n = cross(sub(p2, p0), sub(p3, p1)); if (n.dot(sub(to, scale(add(p0, p2), 0.5))) < 0) b.quad(p1, p0, p3, p2, o); else b.quad(p0, p1, p2, p3, o); };
  /** flat ring between two 16-sided outlines */
  const ring = (c: V3, r0: number, y0: number, r1: number, y1: number, to: V3, o: Opt) => { for (let k = 0; k < 16; k++) face(vx(c, r0, y0, k), vx(c, r0, y0, k + 1), vx(c, r1, y1, k + 1), vx(c, r1, y1, k), to, o); };
  const disc = (c: V3, r: number, y: number, up: boolean, mat: number) => b.poly(v3(c.x, y, c.z), X, up ? nZ : pZ, Array.from({ length: 16 }, (_, k) => { const a = (k + 0.5) * D16 * 1; return [r * IN * Math.cos(a), r * IN * Math.sin(a)] as [number, number]; }), { mat });
  /** wall j of a 16-sided room with an optional hole */
  const side = (c: V3, r: number, j: number, y0: number, h: number, mat: number, hole: { y: number; hw: number; hh: number; c: number } | null = null, o: Opt = {}) => {
    const p = vx(c, r, y0, j), q = vx(c, r, y0, j - 1), w = p.dist(q); b.wall(p, sub(q, p).norm(), Y, w, h, hole ? { u: w / 2, v: hole.y - y0, hw: hole.hw, hh: hole.hh, c: hole.c } : null, { ...o, mat });
  };
  const at = (c: V3, r: number, j: number, y: number) => add(v3(c.x, y, c.z), scale(dir(j), r));
  const lookAt = (j: number) => Quat.look(dir(j)); // local -z points outward
  const leaves = (c: V3, r: number, n: number, up = 0.6, s0 = 0.7, s1 = 1.5) => {
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, TAU), rr = r * Math.sqrt(rng.next()), s = rng.range(s0, s1), p = add(c, v3(Math.cos(a) * rr, 0, Math.sin(a) * rr));
      const d = v3(Math.cos(a), up + rng.range(0, 0.8), Math.sin(a)).norm(), sd = cross(d, rng.dir()).norm().mul(s * 0.5), tip = add(p, scale(d, s * 1.6));
      b.quad(sub(p, sd), add(p, sd), add(tip, sd), sub(tip, sd), { mat: M.leaf, collide: false, occlude: false, dens: 0.8 });
    }
  };
  /** lamp plate: a frame with a glowing face, local -z points into the wall */
  const plate = (c: V3, q: Quat, hx: number, hy: number, mat: number, frame: number = M.brass) => { b.push(c, q); b.box(v3(0, 0, 0.08), v3(hx + 0.14, hy + 0.14, 0.1), frame, { faces: 'xXyYZ', collide: false }); b.quad(v3(-hx, -hy, 0.2), v3(hx, -hy, 0.2), v3(hx, hy, 0.2), v3(-hx, hy, 0.2), { mat, collide: false }); b.pop(); };
  /** room with flat walls. holes: per side 'x' | 'X' | 'z' | 'Z' */
  type Hole = { u: number; v: number; hw: number; hh: number; c: number };
  const box = (lo: V3, hi: V3, mats: { wall: number; floor: number; ceil: number }, holes: Partial<Record<'x' | 'X' | 'z' | 'Z', Hole[]>>) => {
    const w = hi.x - lo.x, h = hi.y - lo.y, d = hi.z - lo.z;
    const wall = (o: V3, u: V3, len: number, hs: Hole[] = []) => { // several holes: cut the wall into upright pieces
      const s = hs.slice().sort((a, e) => a.u - e.u); let x = 0; s.forEach((k, i) => { const end = i === s.length - 1 ? len : (k.u + s[i + 1].u) / 2; b.wall(add(o, scale(u, x)), u, Y, end - x, h, { ...k, u: k.u - x }, { mat: mats.wall }); x = end; }); if (!s.length) b.wall(o, u, Y, len, h, null, { mat: mats.wall });
    };
    wall(v3(hi.x, lo.y, hi.z), nX, w, holes.Z?.map((k) => ({ ...k, u: hi.x - k.u }))); wall(v3(lo.x, lo.y, lo.z), X, w, holes.z?.map((k) => ({ ...k, u: k.u - lo.x })));
    wall(v3(lo.x, lo.y, hi.z), nZ, d, holes.x?.map((k) => ({ ...k, u: hi.z - k.u }))); wall(v3(hi.x, lo.y, lo.z), pZ, d, holes.X?.map((k) => ({ ...k, u: k.u - lo.z })));
    b.wall(v3(lo.x, lo.y, hi.z), X, nZ, w, d, null, { mat: mats.floor }); b.wall(v3(lo.x, hi.y, lo.z), X, pZ, w, d, null, { mat: mats.ceil });
  };
  const hole = (u: number, y: number, y0: number, hw: number, hh: number, c: number): Hole => ({ u, v: y - y0, hw, hh, c });

  /* ------------------------------------------------------------ corridor from the tug shed to reception */
  const S = { lo: v3(52, -18, 106), hi: v3(92, 8, 146) }, K = { lo: v3(-20, -16, 52), hi: v3(20, 9, 92) };
  b.zone = Z.pipe;
  const P0 = { hw: 6.4, hh: 5.4, c: 1.8 };
  const pipe = new Path([v3(S.lo.x, -7, 126), v3(40, -7, 127), v3(20, -7, 126), v3(5, -7.4, 117), v3(0, -8, 104), v3(0, -8, K.hi.z)], nX, nZ, 2.2);
  zones[Z.pipe] = { name: 'Cellar corridor', probe: pipe.at(pipe.len * 0.5).p, exposure: 1.4, gain: 5.5, air: 'duct', echo: 'hall', mood: 'dark' };
  tunnel(b, pipe, { ...P0, floor: M.checker, low: M.wood, side: M.concrete, high: M.concrete, ceil: M.concrete, strip: { mat: M.warm, every: 6, on: 1, phase: 2 }, rib: { mat: M.wood, every: 4, depth: 0.5, width: 0.7 }, pipes: [{ a: 5.4, b: 3, r: 0.28, mat: M.brass }, { a: -5.5, b: 2.6, r: 0.2, mat: M.dark }] });

  /* ------------------------------------------------------------ reception, lower level */
  b.zone = Z.lock;
  zones[Z.lock] = { name: 'Reception, lower level', probe: v3(0, -2, 78), exposure: 1.15, gain: 7.5, air: 'station', echo: 'hall', mood: 'hotel' };
  box(K.lo, K.hi, { wall: M.wood, floor: M.checker, ceil: M.coffer }, { Z: [hole(0, -8, K.lo.y, 6.4, 5.4, 1.8)], z: [hole(0, -8, K.lo.y, 5.4, 5.4, 1.8)], x: [hole(62, 2, K.lo.y, 3.6, 3.6, 1.4)], X: [hole(74, 2, K.lo.y, 3, 3, 1)] });
  b.frame(v3(0, -8, K.lo.z), pZ, 5.4, 5.4, 1.8, 0.9, 0.8, M.brass); b.frame(v3(0, -8, K.hi.z), nZ, 6.4, 5.4, 1.8, 0.7, 0.5, M.brass); b.frame(v3(K.lo.x, 2, 62), X, 3.6, 3.6, 1.4, 0.5, 0.5, M.brass); b.frame(v3(K.hi.x, 2, 74), nX, 3, 3, 1, 0.5, 0.5, M.dark);
  b.sign(v3(0, -0.9, K.lo.z + 0.25), pZ, 9, 1, sg(2)); b.sign(v3(0, 3.2, K.lo.z + 0.25), pZ, 17, 1.9, 0);
  // columns, wall lamps, cornice
  for (const x of [-12.5, 12.5]) for (const z of [57.5, 86.5]) { b.lathe(v3(x, K.lo.y, z), [[1.7, 0], [1.7, 1], [1.2, 1.5], [1.1, 21], [1.7, 22.6], [1.9, 25]], 20, [M.brass, M.brass, M.marbleT, M.brass, M.brass]); }
  for (const s of [-1, 1]) for (const z of [57, 66.5, 78, 87]) { if (s < 0 && z === 66.5) continue; const w = v3(s * 20, z === 78 && s > 0 ? -8 : -4, z), q = Quat.look(v3(s, 0, 0)); b.push(w, q); b.box(v3(0, -2.5, 0.15), v3(3.2, 6.4, 0.18), M.marbleB, { faces: 'xXyYZ' }); b.box(v3(0, -9.6, 0.5), v3(3.4, 0.4, 0.5), M.brass, { faces: 'xXZY' }); b.pop(); plate(add(w, v3(-s * 0.3, 2.6, 0)), q, 1.6, 0.22, M.warm); }
  for (const z of [K.lo.z + 0.5, K.hi.z - 0.5]) b.box(v3(0, 8.2, z), v3(20, 0.8, 0.5), M.brass, { faces: 'yzZ' }); for (const x of [-19.5, 19.5]) b.box(v3(x, 8.2, 72), v3(0.5, 0.8, 20), M.brass, { faces: 'yxX' });
  for (const z of [K.lo.z + 1.35, K.hi.z - 1.35]) b.quad(v3(-18, 7.3, z - 0.3), v3(18, 7.3, z - 0.3), v3(18, 7.3, z + 0.3), v3(-18, 7.3, z + 0.3), { mat: M.warm, collide: false }); for (const x of [-18.7, 18.7]) b.quad(v3(x - 0.3, 7.3, 54), v3(x + 0.3, 7.3, 54), v3(x + 0.3, 7.3, 90), v3(x - 0.3, 7.3, 90), { mat: M.warm, collide: false });
  for (const z of [K.lo.z + 1.35, K.hi.z - 1.35]) b.box(v3(0, 7.45, z), v3(18.3, 0.12, 0.4), M.brass, { faces: 'xXYzZ', collide: false }); for (const x of [-18.7, 18.7]) b.box(v3(x, 7.45, 72), v3(0.4, 0.12, 18.3), M.brass, { faces: 'xXYzZ', collide: false });
  // desk with the same unreasonably large bell as upstairs
  const deskAt = v3(0, K.lo.y, 66);
  b.lathe(deskAt, [[9, 0], [9, 0.4], [8.6, 0.5], [0.03, 0.5]], 40, [M.brass, M.brass, M.carpet]);
  b.push(add(deskAt, v3(0, 0.5, 0))); b.box(v3(0, 1.1, 0), v3(4.2, 1.1, 1.1), M.wood, { faces: 'xXYzZ' }); b.box(v3(0, 2.3, 0), v3(4.5, 0.12, 1.4), M.brass); b.sign(v3(0, 1.2, 1.15), pZ, 6, 0.8, 9); b.pop();
  const bell = add(deskAt, v3(0, 2.92, 0));
  { const p = v3(0, 1.5, 72); b.lathe(p, [[3.4, 0], [3.7, 0.3], [3.4, 0.7], [3, 0.7]], 32, M.brass, { collide: false }); b.lathe(p, [[3, 0.02], [3.4, 0]], 32, M.warm, { collide: false, flat: true }); b.lathe(p, [[1.6, 1.2], [1.8, 1.4], [1.6, 1.7]], 24, M.brass, { collide: false }); b.lathe(p, [[1.3, 1.22], [1.6, 1.2]], 24, M.warm, { collide: false, flat: true }); b.cyl(add(p, v3(0, 0.6, 0)), add(p, v3(0, 7.5, 0)), 0.12, 6, M.brass, { collide: false, dens: 0.5 }); }

  /* ------------------------------------------------------------ cellar */
  b.zone = Z.cellar;
  const C = v3(), CR = 30, PR = 19, yT = -16, yP = -28, yC = 24;
  zones[Z.cellar] = { name: 'Wine cellar', probe: v3(12, -4, 12), exposure: 1.15, gain: 9.5, air: 'vault', echo: 'dome', mood: 'dark' };
  const PH: Record<number, { y: number; hw: number; hh: number; c: number; mat: number }> = { 12: { y: -8, hw: 5.4, hh: 5.4, c: 1.8, mat: M.brass }, 10: { y: 13.5, hw: 3.6, hh: 3.6, c: 1.4, mat: M.wood } };
  const mid = v3(0, 0, 0);
  for (let j = 0; j < 16; j++) {
    const P = PH[j], low = P && P.y < 0 ? P : null, high = P && P.y > 0 ? P : null, d = dir(j), q = lookAt(j);
    side(C, CR, j, yT, 24, M.marbleB, low); side(C, CR, j, 8, 16, M.wood, high);
    if (P) b.frame(at(C, CR, j, P.y), scale(d, -1), P.hw, P.hh, P.c, 0.7, 0.6, P.mat);
    // pillar in the corner
    const a = (j + 0.5) * D16, cd = v3(Math.cos(a), 0, -Math.sin(a));
    b.push(scale(cd, CR * IN - 0.5), Quat.look(cd)); b.box(v3(0, 4, 0), v3(0.9, 20, 0.9), M.marbleB, { faces: 'xXZ' }); b.box(v3(0, yT + 0.8, 0.1), v3(1.15, 0.8, 1), M.brass, { faces: 'xXZY' }); b.box(v3(0, 6.6, 0.1), v3(1.15, 0.4, 1), M.brass, { faces: 'xXZy' }); b.pop();
    if (!low) { // barrel head as big as a house
      b.push(at(C, CR, j, -6.5), q.clone().mul(Quat.axis(1, 0, 0, Math.PI / 2)));
      b.lathe(v3(), [[5, 0], [5.1, 1.2], [4.9, 1.5], [4.4, 1.5], [4.4, 0.9], [0.03, 1]], 28, [M.wood, M.brass, M.brass, M.wood, M.wood], {});
      b.lathe(v3(), [[0.5, 0.95], [0.5, 1.5], [0.3, 1.7], [0.03, 1.7]], 12, M.brass, { collide: false }); b.pop();
      b.push(at(C, CR, j, -6.5), q); b.box(v3(0, -5.8, 1), v3(3.6, 0.5, 1), M.dark, { faces: 'xXZY' }); b.pop();
      plate(at(C, CR - 0.1, j, 0.6), q, 2.2, 0.22, M.warm);
    }
    if (!high) { // rack for bottles above the gallery
      b.push(at(C, CR, j, 16), q); b.box(v3(0, 0, 0.2), v3(4.9, 5.4, 0.25), M.case, { faces: 'xXyYZ' });
      for (let i = -2; i <= 2; i++) { b.box(v3(i * 2.1, 0, 0.9), v3(0.09, 5.2, 0.5), M.wood, { faces: 'xXZ', collide: false }); b.box(v3(0, i * 2.3, 0.9), v3(4.9, 0.09, 0.5), M.wood, { faces: 'yYZ', collide: false }); }
      b.pop(); plate(at(C, CR - 0.9, j, 22.3), q, 3.4, 0.25, j % 2 ? M.amber : M.warm);
    }
  }
  ring(C, CR, yT, PR, yT, v3(0, 0, 0), { mat: M.checker }); ring(C, PR, yT, PR, yP, mid, { mat: M.concrete }); disc(C, PR, yP, true, M.concrete);
  ring(C, CR, yC, 21, 31, mid, { mat: M.coffer }); ring(C, 21, 31, R, CUT[0], mid, { mat: M.coffer });
  for (let k = 0; k < 16; k++) { const A = (q: number, rr: number, y: number) => vx(C, rr, y, q); face(A(k, 21.4, 30.4), A(k + 1, 21.4, 30.4), A(k + 1, 20.6, 30.4), A(k, 20.6, 30.4), v3(0, -100, 0), { mat: M.warm, collide: false }); if (k % 2) face(A(k, PR - 0.06, yT - 1.1), A(k + 1, PR - 0.06, yT - 1.1), A(k + 1, PR - 0.06, yT - 1.45), A(k, PR - 0.06, yT - 1.45), mid, { mat: M.aqua, collide: false }); }
  // edge of the pit, gallery with rail
  for (let k = 0; k < 16; k++) {
    const p = vx(C, PR, yT + 0.35, k), q = vx(C, PR, yT + 0.35, k + 1), m = scale(add(p, q), 0.5), l = p.dist(q), Q = Quat.look(sub(m, v3(0, m.y, 0)).norm());
    b.box(m, v3(l / 2 + 0.1, 0.35, 0.45), M.brass, { q: Q });
    const g = scale(add(vx(C, 24.2, 8, k), vx(C, 24.2, 8, k + 1)), 0.5), gl = vx(C, 24.2, 8, k).dist(vx(C, 24.2, 8, k + 1)), G = Quat.look(sub(g, v3(0, g.y, 0)).norm());
    b.box(add(g, v3(0, 1.15, 0)), v3(gl / 2, 0.07, 0.07), M.brass, { q: G, collide: false }); for (let i = -4; i <= 4; i++) b.box(add(g, G.rot(v3((i * gl) / 9, 0.55, 0))), v3(0.04, 0.55, 0.04), M.brass, { q: G, collide: false, faces: 'xXzZ' });
    b.push(add(g, v3(0, -1.02, 0)), G); b.quad(v3(-1.6, 0, -2.6), v3(1.6, 0, -2.6), v3(1.6, 0, -2.2), v3(-1.6, 0, -2.2), { mat: M.warm, collide: false }); b.pop();
  }
  ring(C, CR, 8, 24, 8, v3(0, 100, 0), { mat: M.parquet }); ring(C, CR, 7, 24, 7, v3(0, -100, 0), { mat: M.wood }); ring(C, 24, 7, 24, 8.1, mid, { mat: M.brass });
  // the four arms that hold the vault
  const arms = [2, 6, 10, 14].map((a) => ({ a, d: dir(a) }));
  for (const { a } of arms) {
    b.push(v3(0, 1.5, 0), lookAt(a));
    b.box(v3(0, 0, -20.3), v3(1.1, 1.1, 9.6), M.dark, {}); b.box(v3(0, 1.3, -20.5), v3(0.5, 0.25, 9), M.hazard, { faces: 'xXYz' }); b.box(v3(0, 0, -11.4), v3(1.7, 1.7, 0.9), M.brass, {});
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) b.box(v3(s * 1.2, 0, -14 - i * 4), v3(0.14, 0.7, 0.5), M.brass, { collide: false });
    b.box(v3(0, 0, -28.8), v3(2.4, 2.4, 1.1), M.dark, { faces: 'xXyYZ' });
    b.pop();
  }
  // catwalk to the intercom
  const W13 = 11; b.push(v3(0, -5.6, 0), lookAt(W13)); b.box(v3(0, 0, -18.5), v3(1.6, 0.16, 11), M.grate, {}); for (const s of [-1, 1]) { b.box(v3(s * 1.6, 1.1, -18.5), v3(0.05, 0.05, 11), M.brass, { collide: false }); for (let i = 0; i < 8; i++) b.box(v3(s * 1.6, 0.6, -8 - i * 3), v3(0.04, 0.5, 0.04), M.brass, { collide: false, faces: 'xXzZ' }); } b.pop();
  const phone = add(scale(dir(W13), 8.6), v3(0, -4.2, 0));
  b.sign(at(C, CR - 0.7, 12, -0.8), v3(0, 0, -1), 9, 1, sg(0), M.wood); b.sign(at(C, CR - 0.7, 4, 6), v3(0, 0, 1), 13, 1.1, sg(1), M.dark);
  // brackets for the four levers
  b.push(v3(0, 21, 0), lookAt(14)); b.box(v3(0, 0, -25.8), v3(0.4, 0.4, 4.4), M.dark, { collide: false }); b.box(v3(0, 1.6, -26), v3(0.2, 0.2, 4.6), M.brass, { q: Quat.axis(1, 0, 0, 0.35), collide: false }); b.pop();
  b.push(v3(0, -5, 0), lookAt(1)); b.box(v3(0, 0, -28.4), v3(1.2, 1.2, 1.3), M.dark, { faces: 'xXyYZ', collide: false }); b.pop();
  b.push(v3(0, 8, 0), lookAt(5)); b.box(v3(0, 0.2, -23.2), v3(1.3, 0.3, 1.6), M.dark, { collide: false }); b.pop();
  b.push(v3(0, -20.6, 0), lookAt(9)); b.box(v3(0, 0, -18), v3(1.2, 1, 1), M.dark, { faces: 'xXyYZ', collide: false }); b.pop();
  // chandeliers
  for (const j of [1, 5, 9, 13]) { const p = at(C, 17, j, 17); b.lathe(p, [[2.2, 0], [2.4, 0.2], [2.2, 0.45], [1.9, 0.45]], 24, [M.brass, M.brass, M.brass], { collide: false }); b.lathe(p, [[1.9, 0.02], [2.2, 0]], 24, M.warm, { collide: false, flat: true }); b.cyl(add(p, v3(0, 0.4, 0)), add(p, v3(0, 14, 0)), 0.07, 4, M.brass, { collide: false, dens: 0.4 }); }

  /* ------------------------------------------------------------ two ways into the cellar */
  b.zone = Z.lock;
  const entry = new Path([v3(0, -8, 52), v3(0, -8, 41), v3(0, -8, CR)], nZ, nZ, 2.2);
  tunnel(b, entry, { hw: 5.4, hh: 5.4, c: 1.8, floor: M.carpet, low: M.wood, side: M.concrete, high: M.concrete, ceil: M.concrete, strip: { mat: M.warm, every: 4, on: 1, phase: 1 }, rib: { mat: M.wood, every: 3, depth: 0.45, width: 0.6 } });
  const loft = new Path([v3(K.lo.x, 2, 62), v3(-28, 3, 60), v3(-36, 6, 48), v3(-32, 11, 33), at(C, CR, 10, 13.5)], nX, scale(dir(10), -1), 2.2);
  tunnel(b, loft, { hw: 3.6, hh: 3.6, c: 1.4, floor: M.wood, low: M.wood, side: M.wood, high: M.wood, ceil: M.wood, strip: { mat: M.amber, every: 6, on: 1 }, rib: { mat: M.brass, every: 4, depth: 0.25, width: 0.4 } });

  /* ------------------------------------------------------------ tug shed */
  b.zone = Z.shed;
  zones[Z.shed] = { name: 'Tug shed', probe: v3(70, -6, 128), exposure: 1.15, gain: 8.5, air: 'hall', echo: 'garage', mood: 'calm' };
  box(S.lo, S.hi, { wall: M.concrete, floor: M.grate, ceil: M.dark }, { x: [hole(126, -7, S.lo.y, 6.4, 5.4, 1.8)], z: [hole(74, -13, S.lo.y, 3, 3, 1)] });
  b.frame(v3(S.lo.x, -7, 126), X, 6.4, 5.4, 1.8, 0.8, 0.6, M.hazard); b.frame(v3(74, -13, S.lo.z), pZ, 3, 3, 1, 0.4, 0.4, M.brass);
  const dray = v3(74, -9.5, 126);
  b.lathe(v3(dray.x, S.lo.y, dray.z), [[6.5, 0], [6.5, 0.6], [6, 0.8], [0.03, 0.8]], 32, [M.hazard, M.brass, M.grate]); b.lathe(v3(dray.x, S.lo.y, dray.z), [[1.4, 0.8], [1.1, 1.6], [0.8, 5], [1.6, 5.8], [0.03, 5.9]], 20, [M.dark, M.brass, M.dark, M.dark]);
  for (const s of [-1, 1]) { b.box(v3(72, 6.6, 126 + s * 9), v3(20, 0.7, 0.6), M.hazard, { faces: 'yzZ' }); for (let i = 0; i < 4; i++) { const c = v3(57 + i * 10, 3.4, 126 + s * 9); b.lathe(c, [[1.5, 0], [0.4, 0.8], [0.12, 1], [0.05, 3]], 16, [M.brass, M.brass, M.dark], { collide: false }); b.quad(add(c, v3(-0.8, 0.12, -0.8)), add(c, v3(0.8, 0.12, -0.8)), add(c, v3(0.8, 0.12, 0.8)), add(c, v3(-0.8, 0.12, 0.8)), { mat: M.warm, collide: false }); } }
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const x = 55.5 + i * 8.2, z = 126 + s * 15.5; b.box(v3(x, 7.6, z), v3(2.7, 0.12, 0.35), M.dark, { faces: 'xXyzZ', collide: false }); b.quad(v3(x - 2.5, 7.45, z - 0.25), v3(x + 2.5, 7.45, z - 0.25), v3(x + 2.5, 7.45, z + 0.25), v3(x - 2.5, 7.45, z + 0.25), { mat: i % 2 ? M.cool : M.warm, collide: false }); }
  b.sign(v3(74, 1.5, S.hi.z - 0.2), nZ, 13, 1.3, sg(3), M.hazard); b.sign(v3(74, -8.6, S.lo.z + 0.25), pZ, 5, 0.7, sg(4));
  // columns, painted lower wall, roller gate, round windows
  const post = (x: number, z: number) => { b.box(v3(x, -5, z), v3(0.7, 13, 0.7), M.dark, { faces: 'xXzZ' }); b.box(v3(x, -15.2, z), v3(0.95, 2.8, 0.95), M.hazard, { faces: 'xXzZY' }); b.box(v3(x, 5.6, z), v3(1.3, 0.35, 1.3), M.dark, { faces: 'xXzZyY' }); };
  for (const [x, z] of [[60, 106.7], [68, 106.7], [83, 106.7], [59, 145.3], [86, 145.3], [52.7, 113], [52.7, 139], [91.3, 113], [91.3, 141]] as const) post(x, z);
  const paint = (c: V3, h: V3, f: string) => { b.box(c, h, M.teal, { faces: f, collide: false }); b.box(v3(c.x, c.y + h.y + 0.12, c.z), v3(h.x + 0.05, 0.12, h.z + 0.05), M.brass, { faces: f + 'Y', collide: false }); };
  paint(v3(61, -14.6, 106.05), v3(9, 3.4, 0.08), 'Z'); paint(v3(85, -14.6, 106.05), v3(7, 3.4, 0.08), 'Z'); paint(v3(72, -14.6, 145.95), v3(20, 3.4, 0.08), 'z'); paint(v3(52.05, -14.6, 112.4), v3(0.08, 3.4, 6.4), 'X'); paint(v3(52.05, -14.6, 139.8), v3(0.08, 3.4, 6.2), 'X'); paint(v3(91.95, -14.6, 126), v3(0.08, 3.4, 20), 'x');
  for (let i = 0; i < 13; i++) b.box(v3(72.5, -17.4 + i * 1.22, 145.6), v3(8.2, 0.54, 0.22), i % 6 === 5 ? M.hazard : M.panel, { faces: 'yYz' });
  for (const e of [-1, 1]) b.box(v3(72.5 + e * 8.8, -9.8, 145.4), v3(0.6, 8.2, 0.6), M.hazard, { faces: 'xXzY' }); b.box(v3(72.5, -1, 145), v3(9.6, 1, 1), M.dark, { faces: 'xXyYz' }); b.box(v3(72.5, -2.1, 144.6), v3(7, 0.12, 0.2), M.amber, { faces: 'yz', collide: false });
  for (const z of [117, 126, 135]) { b.push(v3(91.9, 0.4, z), Quat.axis(0, 0, 1, Math.PI / 2)); b.lathe(v3(0, 0, 0), [[2.3, 0], [2.3, 0.35], [1.9, 0.5], [1.7, 0.2]], 24, M.brass, { collide: false }); b.lathe(v3(0, 0, 0), [[1.75, 0.12], [0.03, 0.12]], 24, M.aqua, { collide: false, flat: true }); for (const a of [0, 1]) b.box(v3(0, 0.3, 0), a ? v3(1.8, 0.1, 0.1) : v3(0.1, 0.1, 1.8), M.brass, { collide: false }); b.pop(); }
  for (const [y, z] of [[4.6, 107.2], [3.5, 107], [4.6, 144.8]] as const) b.cyl(v3(52, y, z), v3(92, y, z), 0.32, 8, y > 4 ? M.brass : M.dark, { collide: false });
  // workbench, tyres, shelves
  b.box(v3(88.6, -16.4, 128), v3(1.8, 1.6, 9), M.wood, { top: M.dark }); b.box(v3(90.6, -11, 128), v3(0.6, 3, 9), M.wood, { faces: 'xyYzZ' }); plate(v3(89.9, -7.4, 128), Quat.look(X), 7, 0.25, M.cool, M.dark);
  for (const [x, z, n] of [[56, 142.5, 5], [59.4, 142.8, 3], [55.5, 113, 4], [84, 143, 4]] as const) for (let i = 0; i < n; i++) b.lathe(v3(x, S.lo.y + 0.1 + i * 0.85, z), [[1.5, 0], [1.6, 0.4], [1.5, 0.8], [0.8, 0.8], [0.7, 0.4]], 18, M.rubber, {});
  b.box(v3(64, -15.8, 107.5), v3(3.4, 2.2, 1.4), M.teal, { faces: 'xXZY' }); b.box(v3(58, -16.6, 107.8), v3(1.8, 1.4, 1.6), M.case, { faces: 'xXZY' });

  /* ------------------------------------------------------------ staff room of the porters, and the duct behind it */
  b.zone = Z.rest;
  zones[Z.rest] = { name: 'Staff room', probe: v3(72, -11, 93), exposure: 1.05, gain: 9, air: 'hall', echo: 'room', mood: 'hotel' };
  const T = { lo: v3(60, -18, 84), hi: v3(84, -8, 101) };
  tunnel(b, new Path([v3(74, -13, 106), v3(74, -13, 101)], nZ, nZ, 2.5), { hw: 3, hh: 3, c: 1, floor: M.parquet, low: M.wood, side: M.wood, high: M.wood, ceil: M.wood });
  box(T.lo, T.hi, { wall: M.wallpaper, floor: M.carpet, ceil: M.plaster }, { Z: [hole(74, -13, T.lo.y, 3, 3, 1)], x: [hole(92, -12.6, T.lo.y, 3, 3, 1)] });
  b.box(v3(72, -17, 84.4), v3(12, 1, 0.4), M.wood, { faces: 'YZ' }); b.box(v3(83.6, -17, 92.5), v3(0.4, 1, 8.5), M.wood, { faces: 'xY' });
  b.sign(v3(72, -9.3, 84.3), pZ, 8, 0.8, sg(5)); b.frame(v3(60, -12.6, 92), X, 3, 3, 1, 0.4, 0.3, M.dark);
  for (const x of [66, 78]) { b.lathe(v3(x, -10.6, 92.5), [[1.3, 0], [0.4, 0.7], [0.1, 0.9], [0.05, 2.6]], 18, [M.teal, M.brass, M.dark], { collide: false }); b.quad(v3(x - 0.7, -10.5, 91.8), v3(x + 0.7, -10.5, 91.8), v3(x + 0.7, -10.5, 93.2), v3(x - 0.7, -10.5, 93.2), { mat: M.warm, collide: false }); }
  const duct = new Path([v3(60, -12.6, 92), v3(50, -11.5, 91), v3(40, -5, 84), v3(30, 1, 76), v3(20, 2, 74)], nX, nX, 2);
  tunnel(b, duct, { hw: 3, hh: 3, c: 1, floor: M.grate, low: M.dark, side: M.dark, high: M.dark, ceil: M.dark, strip: { mat: M.amber, every: 7, on: 1, phase: 3 }, rib: { mat: M.dark, every: 4, depth: 0.25, width: 0.35 } });

  /* ------------------------------------------------------------ the shaft */
  const shaft = new Path([
    v3(0, 34, 0), v3(0, 62, 0), v3(0, 95, 0), v3(5, 130, 0), v3(22, 170, -6), v3(30, 205, -10), v3(30, 240, -10),
    v3(30, 270, -10), v3(30, 302, -10), v3(24, 337, 2), v3(8, 370, 20), v3(4, 405, 26), v3(4, 450, 26),
    v3(4, 490, 26), v3(4, 532, 26), v3(-10, 565, 20), v3(-34, 592, 6), v3(-44, 625, 0), v3(-44, 660, 0),
    v3(-44, 700, 0), v3(-40, 735, -6), v3(-30, 770, -20), v3(-26, 808, -26), v3(-26, 850, -26), v3(-26, 880, -26),
    v3(-26, 905, -26), v3(-20, 940, -18), v3(2, 975, 0), v3(20, 1010, 12), v3(24, 1045, 14), v3(24, 1085, 14),
    v3(24, 1120, 14), v3(24, 1160, 14), v3(10, 1195, 20), v3(-12, 1225, 18), v3(-20, 1258, 12), v3(-20, 1300, 12),
    v3(-20, 1330, 12), v3(-20, 1370, 12), v3(-14, 1410, 8), v3(-4, 1446, 2), v3(0, 1480, 0), v3(0, 1510, 0), v3(0, 1600, 0), v3(0, TOP, 0),
  ], Y, Y, 4);
  const SN = shaft.pts.length, fr = shaft.pts.map((p, i) => { const t = shaft.tan[i], e1 = cross(t, pZ).norm(), e2 = cross(t, e1); return { p, t, e1, e2 }; });
  /** corner k of ring i, r = radius to the middle of a side */
  const sv = (i: number, k: number, r = R) => { const a = (k + 0.5) * D16, f = fr[i]; return f.p.clone().addS(f.e1, Math.cos(a) * r * IN).addS(f.e2, Math.sin(a) * r * IN); };
  const sd = (i: number, j: number) => { const a = j * D16, f = fr[i]; return scale(f.e1, Math.cos(a)).addS(f.e2, Math.sin(a)); };
  const ringAt = (y: number) => { let k = 0; for (let i = 0; i < SN; i++) if (Math.abs(fr[i].p.y - y) < Math.abs(fr[k].p.y - y)) k = i; return k; };
  const part = (y: number) => { let k = 0; while (k < 7 && y >= CUT[k + 1]) k++; return k; };
  const W = [ // look of the parts, from the bottom to the top: two wall materials, rib, light, pipe
    { zone: Z.s7, name: 'Shaft, research station', a: M.concrete, c: M.dark, rib: M.dark, light: M.red, every: 6, pipe: M.dark, exposure: 1.5, gain: 8.5 },
    { zone: Z.s6, name: 'Shaft, switchboard', a: M.coffer, c: M.dark, rib: M.brass, light: M.amber, every: 3, pipe: M.brass, exposure: 1.3, gain: 5.5 },
    { zone: Z.s5, name: 'Shaft, baths', a: M.marbleT, c: M.tile, rib: M.brass, light: M.aqua, every: 4, pipe: M.teal, exposure: 1.25, gain: 9.5 },
    { zone: Z.s4, name: 'Shaft, cold stores', a: M.panel, c: M.dark, rib: M.panel, light: M.cool, every: 8, pipe: M.dark, exposure: 1.6, gain: 3.6 },
    { zone: Z.s3, name: 'Shaft, laundry', a: M.plaster, c: M.tile, rib: M.hazard, light: M.warm, every: 4, pipe: M.brass, exposure: 1.2, gain: 2.5 },
    { zone: Z.s2, name: 'Shaft, orchard', a: M.teal, c: M.wallpaper, rib: M.wood, light: M.cool, every: 4, pipe: M.wood, exposure: 1.15, gain: 8.5 },
    { zone: Z.s1, name: 'Shaft, arrivals', a: M.panel, c: M.wood, rib: M.brass, light: M.warm, every: 3, pipe: M.brass, exposure: 1.1, gain: 3 },
    { zone: Z.s0, name: 'Shaft, daylight', a: M.panel, c: M.marbleT, rib: M.brass, light: M.warm, every: 9, pipe: M.brass, exposure: 1, gain: 2.2 },
  ];
  W.forEach((w, k) => { const m = shaft.pts[ringAt((CUT[k] + CUT[k + 1]) / 2)]; zones[w.zone] = { name: w.name, probe: m.clone(), exposure: w.exposure, gain: w.gain, air: 'shaft', echo: 'tube', mood: 'fight', dust: w.zone === Z.s0 ? 0.0012 : 0.012 }; });
  // landings: four sides open into a room, three rings high
  const LAND = [{ n: 7, y: 66, j: 4 }, { n: 6, y: 282, j: 10 }, { n: 5, y: 504, j: 2 }, { n: 4, y: 852, j: 14 }, { n: 3, y: 1070, j: 6 }, { n: 2, y: 1136, j: 12 }, { n: 1, y: 1346, j: 2 }].map((l) => ({ ...l, i: ringAt(l.y) - 1 }));
  const open = (i: number, j: number) => LAND.some((l) => i >= l.i && i < l.i + 3 && [l.j - 1, l.j, l.j + 1, l.j + 2].some((q) => ((q % 16) + 16) % 16 === j));
  for (let i = 0; i < SN - 1; i++) {
    const y = (fr[i].p.y + fr[i + 1].p.y) / 2, k = part(y), w = W[k]; b.zone = w.zone; b.density = 1.7;
    for (let j = 0; j < 16; j++) {
      if (open(i, j)) continue;
      // p0 is the left lower corner seen from inside
      const mat = j % 4 === 0 ? w.c : w.a, tl = 4;
      b.quad(sv(i, j), sv(i, j - 1), sv(i + 1, j - 1), sv(i + 1, j), { mat, uvOff: [(j * 4.8) / tl, shaft.s[i] / tl] });
    }
  }
  /** box on the wall of ring i, side j; local x along the wall, y up, z into the room */
  const onWall = (i: number, j: number, up: number, f: () => void, r = R) => { const F = fr[i], d = sd(i, j), z = scale(d, -1), x = cross(F.t, z); b.push(F.p.clone().addS(d, r).addS(F.t, up), Quat.basis(x, F.t, z)); f(); b.pop(); };
  for (let i = 1; i < SN - 1; i++) {
    const y = fr[i].p.y, k = part(y), w = W[k]; b.zone = w.zone; b.density = 1.7;
    // ribs
    if (i % 3 === 0 && !LAND.some((l) => i > l.i && i < l.i + 3)) {
      const h = 0.35, dp = 0.55, off = (n: number, j: number, r: number) => sv(i, j, r).addS(fr[i].t, n * h);
      for (let j = 0; j < 16; j++) {
        const o = { mat: w.rib, dens: 1.2 };
        b.quad(off(-1, j, R - dp), off(-1, j - 1, R - dp), off(1, j - 1, R - dp), off(1, j, R - dp), o);
        b.quad(off(-1, j, R), off(-1, j - 1, R), off(-1, j - 1, R - dp), off(-1, j, R - dp), o); b.quad(off(1, j, R - dp), off(1, j - 1, R - dp), off(1, j - 1, R), off(1, j, R), o);
      }
      const turn = (i / 3) % 4; for (let q = 0; q < 4; q++) { const j = (q * 4 + turn) % 16, z = R - dp - 0.03, a = (n: number, u: number) => sv(i, j, z).lerp(sv(i, j - 1, z), u).addS(fr[i].t, n * 0.2); if (!open(i, j)) b.quad(a(-1, 0.06), a(-1, 0.94), a(1, 0.94), a(1, 0.06), { mat: w.light, collide: false }); }
    }
    // lights
    if (i % w.every === 1) for (const j of [1 + (i % 2) * 2, 9 + (i % 2) * 2]) if (!open(i, j) && !open(i - 1, j)) onWall(i, j, 1.6, () => { b.box(v3(0, 0, 0.1), v3(0.42, 1.5, 0.12), w.rib, { faces: 'xXyYZ', collide: false }); b.quad(v3(-0.28, -1.35, 0.24), v3(0.28, -1.35, 0.24), v3(0.28, 1.35, 0.24), v3(-0.28, 1.35, 0.24), { mat: w.light, collide: false }); });
    // guide rails of the old lift, pipes
    const nx = i + 1; for (const j of [3, 7, 11, 15]) if (!open(i, j) && !open(i, j + 1)) {
      const P = (q: number, x: number, z: number) => { const d = sd(q, j + 0.5), F = fr[q], xx = cross(F.t, scale(d, -1)); return F.p.clone().addS(d, R * IN - 0.05 - z).addS(xx, x); }, o = { mat: M.dark, dens: 0.8, collide: false };
      b.quad(P(i, -0.22, 0.5), P(i, 0.22, 0.5), P(nx, 0.22, 0.5), P(nx, -0.22, 0.5), o); b.quad(P(i, 0.22, 0.5), P(i, 0.22, -0.3), P(nx, 0.22, -0.3), P(nx, 0.22, 0.5), o); b.quad(P(i, -0.22, -0.3), P(i, -0.22, 0.5), P(nx, -0.22, 0.5), P(nx, -0.22, -0.3), o);
    }
    for (const [j, r, z] of [[5, 0.34, 0.5], [5.35, 0.2, 0.4], [13, 0.26, 0.45]] as const) if (!open(i, Math.round(j))) for (let c = 0; c < 6; c++) {
      const a0 = (c / 6) * TAU, a1 = ((c + 1) / 6) * TAU, ax = (q: number) => { const d = sd(q, j), F = fr[q]; return { o: F.p.clone().addS(d, (R - z) / Math.cos(((j % 1) || 0) * D16)), x: cross(F.t, scale(d, -1)), d }; };
      const P = (q: number, a: number) => { const u = ax(q); return u.o.clone().addS(u.x, Math.cos(a) * r).addS(u.d, Math.sin(a) * r); }, N = (q: number, a: number) => { const u = ax(q); return scale(u.x, Math.cos(a)).addS(u.d, Math.sin(a)); };
      b.quad(P(i, a1), P(i, a0), P(nx, a0), P(nx, a1), { mat: w.pipe, collide: false, dens: 0.7, n: [N(i, a1), N(i, a0), N(nx, a0), N(nx, a1)] });
    }
  }
  // the rooms at the landings
  const landings: HaulPlaces['landings'] = [];
  LAND.forEach((l, li) => {
    const { i, j } = l, w = W[li], i1 = i + 3, d = sd(i, j + 0.5), c0 = fr[i].p, DEP = 11; b.zone = w.zone; b.density = 2.4;
    const back = (p: V3) => p.clone().addS(d, R + DEP - sub(p, c0).dot(d)), inn = c0.clone().addS(d, R + 4).addS(fr[i].t, 5);
    for (let k = j - 2; k < j + 2; k++) {
      const a = sv(i, k), e = sv(i, k + 1), A = sv(i1, k), E = sv(i1, k + 1);
      face(a, e, back(e), back(a), inn, { mat: li === 0 ? M.grate : li === 5 ? M.wood : M.checker }); face(A, E, back(E), back(A), inn, { mat: w.c }); 
      for (let m = 0; m < 3; m++) face(back(sv(i + m, k)), back(sv(i + m, k + 1)), back(sv(i + m + 1, k + 1)), back(sv(i + m + 1, k)), inn, { mat: w.a });
    }
    for (let m = 0; m < 3; m++) for (const k of [j - 2, j + 2]) face(sv(i + m, k), back(sv(i + m, k)), back(sv(i + m + 1, k)), sv(i + m + 1, k), inn, { mat: w.c });
    // sill and lintel
    for (let k = j - 2; k < j + 2; k++) for (const [q, s] of [[i, 1], [i1, -1]] as const) { const p = sv(q, k), e = sv(q, k + 1), m = scale(add(p, e), 0.5), dd = sub(m, fr[q].p); dd.addS(fr[q].t, -dd.dot(fr[q].t)).norm(); b.box(m.clone().addS(fr[q].t, s * 0.05), v3(p.dist(e) / 2 + 0.1, 0.3, 0.4), w.rib, { q: Quat.look(dd, fr[q].t), collide: false }); }
    const mid2 = fr[i].p.clone().addS(d, R + DEP - 0.35).addS(fr[i].t, 9.6); b.sign(mid2, scale(d, -1), 11, 1.3, sg(6 + li));
    const q = Quat.look(d); for (const x of [-5.4, 0, 5.4]) plate(fr[i].p.clone().addS(d, R + DEP - 0.05).add(q.rot(v3(x, 5.6, 0))), q, 0.5, 2, w.light, w.rib);
    b.box(fr[i].p.clone().addS(d, R + DEP - 0.3).add(v3(0, 3.6, 0)), v3(2.4, 3.4, 0.25), M.dark, { q });
    landings.push({ n: l.n, c: fr[i].p.clone().addS(d, R + 4.5).add(v3(0, 0, 0)), d, y: fr[i].p.y, s: shaft.s[i] });
  });
  b.density = 3.4;

  /* ------------------------------------------------------------ obstacles that never move: the old lift and what it tore down */
  const cabin = (y: number, j: number, out: number, tilt: number) => { // passenger lift, stuck for years
    const i = ringAt(y), f = fr[i], d = sd(i, j); b.zone = W[part(y)].zone; b.density = 2;
    b.push(f.p.clone().addS(d, out), Quat.look(d).mul(Quat.axis(1, 0, 0.3, tilt)));
    b.box(v3(0, 0, 0), v3(3.4, 4, 3.4), M.wood, { top: M.dark }); for (const s of [-1, 1]) { b.box(v3(0, s * 3.9, 0), v3(3.65, 0.35, 3.65), M.brass, {}); for (const e of [-1, 1]) b.box(v3(s * 3.45, 0, e * 3.45), v3(0.22, 4, 0.22), M.brass, { collide: false }); }
    b.quad(v3(-1.8, -3, 3.45), v3(1.8, -3, 3.45), v3(1.8, 2.6, 3.45), v3(-1.8, 2.6, 3.45), { mat: M.warm, collide: false }); b.box(v3(0, -0.2, 3.5), v3(0.12, 3, 0.08), M.brass, { collide: false });
    b.cyl(v3(0, 4.2, 0), v3(0, 5.2, 0), 0.7, 10, M.dark, { collide: false }); b.pop(); b.density = 3.4;
  };
  const girder = (y: number, a: number, off: number, mat: number = M.dark) => { // beam across the shaft, off = distance from the middle
    const i = ringAt(y), f = fr[i], u = scale(f.e1, Math.cos(a)).addS(f.e2, Math.sin(a)), n = cross(f.t, u); b.zone = W[part(y)].zone; b.density = 1.6;
    const L = Math.sqrt(Math.max(1, R * R - off * off)) + 0.6, c = f.p.clone().addS(n, off), q = Quat.basis(u, f.t, cross(u, f.t));
    b.box(c, v3(L, 0.8, 0.12), mat, { q, faces: 'yYzZ' }); for (const s of [-1, 1]) b.box(c.clone().addS(f.t, s * 0.8), v3(L, 0.13, 0.62), mat, { q, faces: 'yYzZ' }); b.density = 3.4;
  };
  cabin(150, 9, 7.6, 0.16); cabin(352, 2, 7.8, -0.2); girder(118, 0.5, 5.6, M.hazard); girder(196, 2.2, -5.4, M.hazard);
  girder(320, 1.2, 5.6, M.brass); girder(392, 0.2, -5.6, M.brass); girder(424, 1.7, 5.8, M.brass);
  girder(548, 2.7, 6, M.teal); girder(610, 0.9, -5.8, M.teal);
  cabin(934, 12, 8, 0.12); girder(996, 0.3, 5.8, M.hazard); girder(1030, 1.9, -5.8, M.hazard);
  girder(1210, 2.4, 5.8, M.wood); girder(1398, 1, 6, M.brass); girder(1440, 2.6, -6, M.brass);

  /* ------------------------------------------------------------ departures */
  b.zone = Z.top;
  const E = v3(0, TOP, 0), ER = 38, yE = TOP;
  zones[Z.top] = { name: 'Departures', probe: v3(20, TOP + 6, 12), exposure: 0.62, gain: 1.25, sun: { c: v3(0, TOP + 8, 0), h: v3(42, 28, 42) }, air: 'dock', echo: 'dome', mood: 'end', dust: 0.0008 };
  const eye = v3(0, TOP + 8, 0);
  ring(E, R, yE, 17, yE, eye, { mat: M.brass }); ring(E, 17, yE, 30, yE, eye, { mat: M.checker }); ring(E, 30, yE, ER, yE, eye, { mat: M.parquet });
  for (let j = 0; j < 16; j++) {
    const q = lookAt(j), d = dir(j);
    side(E, ER, j, yE, 5, M.wood); side(E, ER, j, yE + 5, 9, M.glass, null, { occlude: false }); side(E, ER, j, yE + 14, 2, M.brass);
    const a = (j + 0.5) * D16, cd = v3(Math.cos(a), 0, -Math.sin(a)); b.push(add(v3(0, yE, 0), scale(cd, ER * IN - 0.4)), Quat.look(cd)); b.box(v3(0, 8, 0), v3(0.5, 8, 0.5), M.brass, { faces: 'xXZ' }); b.pop();
    b.push(at(E, ER, j, yE), q); b.box(v3(0, 5, 0.3), v3(7.2, 0.25, 0.5), M.brass, { faces: 'yYZ' }); b.box(v3(0, 0.25, 0.2), v3(7.2, 0.25, 0.25), M.brass, { faces: 'YZ' }); b.pop();
    void d;
  }
  const dome: [number, number][] = [[ER, yE + 16], [33, yE + 23], [24, yE + 29], [12, yE + 32.5], [0.4, yE + 33.5]];
  for (let i = 0; i < dome.length - 1; i++) { ring(E, dome[i][0], dome[i][1], dome[i + 1][0], dome[i + 1][1], eye, { mat: M.glass, occlude: false }); for (let k = 0; k < 16; k++) b.cyl(vx(E, dome[i][0] - 0.1, dome[i][1], k), vx(E, dome[i + 1][0] - 0.1, dome[i + 1][1], k), 0.24, 5, M.brass, { collide: false, dens: 0.8 }); }
  for (const [r, y] of dome.slice(1, 4)) for (let k = 0; k < 16; k++) b.cyl(vx(E, r - 0.1, y, k), vx(E, r - 0.1, y, k + 1), 0.16, 5, M.brass, { collide: false, dens: 0.8 });
  disc(E, 0.4, yE + 33.5, false, M.brass);
  // landing ring for the vault
  const pad = v3(25, yE, 0), padR = 5.4;
  b.lathe(pad, [[padR + 0.6, 0], [padR + 0.6, 0.35], [padR, 0.5], [padR - 0.4, 0.3], [0.03, 0.3]], 32, [M.hazard, M.brass, M.rubber, M.rubber]); b.lathe(pad, [[padR - 0.1, 0.46], [padR - 0.35, 0.34]], 32, M.warm, { collide: false, flat: true });
  // checkout desk with the third bell
  const out = add(E, v3(-24, 0, 14)); b.push(out, Quat.look(v3(-0.86, 0, 0.5))); b.box(v3(0, 1.1, 0), v3(4.2, 1.1, 1.1), M.wood, { faces: 'xXYzZ' }); b.box(v3(0, 2.3, 0), v3(4.5, 0.12, 1.4), M.brass); b.sign(v3(0, 1.2, 1.15), pZ, 6, 0.8, sg(14)); b.pop();
  b.sign(v3(0, yE + 11.4, -ER + 0.9), pZ, 13, 1.7, sg(13)); b.sign(v3(0, yE + 11.4, ER - 0.9), nZ, 13, 1.7, sg(15));
  /* ------------------------------------------------------------ the ice outside */
  b.zone = Z.out; b.density = 0.12;
  zones[Z.out] = { name: 'Surface', probe: v3(0, TOP + 14, 0), exposure: 0.62, gain: 0.12, sun: { c: v3(0, TOP + 8, 0), h: v3(42, 28, 42) }, air: 'wind', echo: 'none', dust: 0.0004 };
  // the ground of the opening: flat around the dome, then low hills with ridges, far away the edge of a crater
  const H = (x: number, z: number) => {
    const r = Math.hypot(x, z), ramp = (a: number, e: number) => Math.min(1, Math.max(0, (r - a) / (e - a))), k = ramp(58, 230), far = ramp(300, 560);
    return TOP - 1.2 + k * (soft(x / 90, z / 90) * 8 + Math.max(0, ridge(x / 140 + 7, z / 140)) ** 3 * 22 + soft(x / 23, z / 23) * 1.8) + ramp(40, 70) * soft(x / 9, z / 9) * 0.4 + far * (24 + 62 * Math.max(0, ridge(x / 150 + 3, z / 150)) ** 2 + 12 * soft(x / 37, z / 37));
  };
  const rr = [38.5]; while (rr[rr.length - 1] < 560) rr.push(Math.min(560, rr[rr.length - 1] * 1.105 + 0.4)); const SEG = 104;
  const ground = (r: number, q: number) => { const a = ((q % SEG) / SEG) * TAU, x = Math.cos(a) * r, z = -Math.sin(a) * r; return v3(x, H(x, z), z); }, up = (p: V3) => v3(H(p.x - 1.2, p.z) - H(p.x + 1.2, p.z), 2.4, H(p.x, p.z - 1.2) - H(p.x, p.z + 1.2)).norm();
  for (let i = 0; i < rr.length - 1; i++) for (let k = 0; k < SEG; k++) {
    const c: [V3, V3, V3, V3] = [ground(rr[i], k), ground(rr[i + 1], k), ground(rr[i + 1], k + 1), ground(rr[i], k + 1)], n = c.map(up) as [V3, V3, V3, V3], at0 = b.pos.length / 3;
    b.quad(...c, { mat: MOON, collide: false, n, dens: rr[i] < 90 ? 1.3 : rr[i] < 180 ? 0.75 : rr[i] < 330 ? 0.32 : 0.12 });
    // one picture over all of it, seen from above, instead of one piece per quad
    c.forEach((p, j) => { const t = v3(1, 0, 0).addS(n[j], -n[j].x).norm(), v = at0 + j; b.uv0[v * 2] = p.x / 38; b.uv0[v * 2 + 1] = -p.z / 38; b.tan.splice(v * 4, 4, t.x, t.y, t.z, 1); });
  }
  // blocks of ice, for the scale: a few big ones, many small ones
  const g = new Rng(31);
  for (let i = 0; i < 270; i++) {
    const a = g.range(0, TAU), r = 43 + g.next() ** 2 * 330, x = Math.cos(a) * r, z = Math.sin(a) * r, s = g.range(0.25, 1) ** 3 * (r < 60 ? 2.2 : 4.6) + 0.35, turn = g.range(0, 6), wide = g.range(0.7, 1.3), high = g.range(0.6, 1.1); if (x > 40 && Math.abs(z) < 14) { continue; }
    const P = [[1.02, -0.5], [1.12, 0.3], [0.62, 0.86]].map(([q, y]) => Array.from({ length: 6 }, (_, j) => { const e = turn + (j / 6) * TAU + g.range(-0.2, 0.2), l = q * s * g.range(0.78, 1.15); return v3(x + Math.cos(e) * l * wide, H(x, z) + s * high * (y + g.range(-0.14, 0.14)), z - Math.sin(e) * l); })), o = { mat: MOON, collide: false, dens: r < 90 ? 1.5 : 0.7, uvScale: 9 };
    for (let k = 0; k < 2; k++) for (let j = 0; j < 6; j++) { const e = (j + 1) % 6; b.quad(P[k][j], P[k][e], P[k + 1][e], P[k + 1][j], o); } const T = P[2]; b.quad(T[0], T[1], T[2], T[3], o); b.quad(T[0], T[3], T[4], T[5], o);
  }
  // a lit lane across the ice for ships that take guests home
  for (let i = 0; i < 9; i++) for (const e of [-1, 1]) { const x = 50 + i * 13, z = e * 9, y = H(x, z); b.box(v3(x, y + 0.5, z), v3(0.25, 0.9, 0.25), M.dark, { faces: 'xXzZ', collide: false }); b.box(v3(x, y + 1.6, z), v3(0.4, 0.25, 0.4), M.aqua, { collide: false }); }
  b.density = 3.4;

  const sun = v3(0.12, -0.36, -0.93).norm(); // low and from the side, as in the opening: long shadows, half of the planet lit
  b.lights.push({ kind: 'sun', d: sun, col: [10, 8.1, 5.6], spread: 0.02 });
  b.pack();

  /* ------------------------------------------------------------ levers, one for each arm: where they are and which way to pull */
  const lever = (id: string, p: V3, d: V3, arm: number) => ({ id, p, d: d.clone().norm(), arm });
  const levers = [lever('lever0', at(C, 26.6, 1, -5), scale(dir(1), -1).add(v3(0, 0.15, 0)), 3), lever('lever1', at(C, 22.4, 5, 9.4), Y, 1), lever('lever2', at(C, 16.6, 9, -20.4), cross(dir(9), Y).addS(dir(9), -0.55).add(v3(0, 0.25, 0)), 2), lever('lever3', at(C, 21.5, 14, 20), v3(0, -1, 0), 0)];
  const th = (id: string, model: string, p: V3, q = new Quat(), o: Partial<ThingDef> = {}): ThingDef => ({ id, model, p, q, shape: { r: 1 }, solid: false, ...o });
  const things: ThingDef[] = [
    th('vault', 'vault', VAULT.p, new Quat(), { shape: { h: v3(3.4, 4.9, 3.4) }, solid: true }), th('guests', 'vaultguests', VAULT.p, new Quat(), { shape: { r: 0.1 } }), th('bell', 'deskbell', bell, new Quat(), { shape: { r: 1.35 }, solid: true }), th('voicebox', 'voicebox', v3(0, 1.15, 52.6), new Quat(), { shape: { r: 1 } }), th('phone', 'phone', phone, Quat.look(scale(dir(W13), -1)), { shape: { r: 0.6 }, solid: true }),
    ...arms.map(({ a, d }, i) => th('jaw' + i, 'jaw', scale(d, 7).add(v3(0, 1.5, 0)), Quat.look(scale(d, -1)), { shape: { r: 1.2 }, solid: true })),
    ...levers.flatMap((l) => { const q = aim(l.d); return [th(l.id, 'lever', l.p, q, { shape: { r: 0.7 }, solid: true }), th(l.id + 'm', 'mount', l.p, q), th(l.id + 'a', 'arrow', l.p.clone().addS(l.d, 4.2), q, { visible: false })]; }),
    th('hatch', 'hatch', v3(0, -60, 0), new Quat(), { shape: { r: 0.5 } }), th('hoop', 'hoop', add(pad, v3(0, 0.7, 0)), new Quat(), { visible: false }),
    ...Array.from({ length: 17 }, (_, i) => th('link' + i, 'link', v3(0, -60, 0), new Quat(), { visible: false })),
    ...CREW.flatMap(([kind, n]) => Array.from({ length: n }, (_, i) => [th(kind + i, kind, v3(0, -60, 0), new Quat(), { visible: false, shape: { r: kind === 'guard' ? 1.7 : 1.3 } }), th(kind + i + 'k', kind + 'Ok', v3(0, -60, 0), new Quat(), { visible: false }), ...(kind === 'porter' ? [th('trunk' + i, 'trunk', v3(0, -60, 0), new Quat(), { visible: false, shape: { h: v3(1.25, 1.35, 0.4) } })] : [])]).flat()),
    th('manager', 'oldmanager', v3(0, -60, 0), new Quat(), { visible: false }), th('gloveL', 'gloveL', v3(0, -60, 0), new Quat(), { visible: false, scale: 1.8 }), th('gloveR', 'gloveR', v3(0, -60, 0), new Quat(), { visible: false, scale: 1.8 }),
    ...Array.from({ length: 5 }, (_, i) => th('block' + i, 'block' + (i % 3), v3(0, -60, 0), new Quat(), { visible: false, shape: { r: 1.5 }, scale: 1.2 })), ...Array.from({ length: 3 }, (_, i) => th('mark' + i, 'mark', v3(0, -60, 0), new Quat(), { visible: false })),
    ...Array.from({ length: 5 }, (_, i) => th('jet' + i, 'jet', v3(0, -60, 0), new Quat(), { visible: false, scale: 14 })),
  ];
  // two plugs of ice and three hedges grow across the shaft: five lumps on the wall, one in the middle
  const plug = (y: number, kind: 'ice' | 'bush', n: number, turn: number, r: number, hp: number | undefined, middle: boolean) => {
    const i = ringAt(y), f = fr[i]; for (let k = 0; k < (middle ? 6 : 5); k++) { const a = turn + (k / 5) * TAU, c = f.p.clone(); if (k < 5) c.addS(f.e1, Math.cos(a) * 7.6).addS(f.e2, Math.sin(a) * 7.6); c.addS(f.t, k < 5 ? (k % 2) * 2.4 : 1); const rr = r * (0.9 + rng.next() * 0.25); things.push(th(`${kind}${n}_${k}`, kind + (k % 2), c, Quat.axis(0.3, 0.9, 0.3, rng.range(0, 6)).norm(), { shape: { r: rr * 0.82 }, solid: true, hp, scale: rr, data: { plug: n } })); }
  };
  plug(752, 'ice', 0, 0.3, 5.4, 70, false); plug(816, 'ice', 1, 1, 5.6, 70, true);
  plug(1150, 'bush', 0, 0.2, 5.6, undefined, true); plug(1192, 'bush', 1, 0.8, 5.6, undefined, true); plug(1244, 'bush', 2, 1.5, 5.6, undefined, true);
  const door = (id: string, name: string, c: V3, axis: V3, hw: number, hh: number, mode: 'staff' | 'locked' | 'auto', up?: V3) => ({ id, name, c, q: Quat.look(axis, up), hw, hh, mode });
  const gates = [{ id: 'gate0', y: 41 }, { id: 'gate5', y: 524 }, { id: 'gate4', y: 868 }, { id: 'gate3', y: 1094 }].map((g) => ({ ...g, s: shaft.s[ringAt(g.y)] }));
  cache.p = { shaft, bell, phone, dock: v3(74, -8.6, 126), dray, pad, padR, door0: v3(0, -8, 50.6), levers, arms, landings, gates, ledge: v3(0, yT, 0) };
  const deco = furnish({ dir, shaft, landings, top: TOP, bell, phone, levers }); things.push(...deco.things);
  const G = (kind: string, c: V3, h = 1.05, q = 0) => ({ c, h: v3(h, h, h), q: Quat.axis(0, 1, 0, q), drop: kind as PickupKind });
  return {
    name: 'The Long Haul', b, zones, sun, haze: 0.03, sky: [0.3, 0.42, 0.68] as [number, number, number], planet: { d: v3(0.96, 0.235, -0.13).norm(), r: 0.25 },
    ship: 'drayhorse' as const,
    paths: { pipe, entry, loft, duct, shaft } as Record<string, Path>,
    start: { p: v3(74, -8.6, 126), q: Quat.look(nX) },
    exit: { c: add(pad, v3(0, 8, 0)), r: 6 },
    navSeeds: [v3(0, -6, 78), v3(14, 4, 14), v3(74, 0, 126), v3(72, -13, 92), v3(20, TOP + 8, 0)],
    navPaths: [pipe, entry, loft, duct, shaft],
    doors: [
      door('hall', 'Reception, lower level', v3(0, -8, K.hi.z + 1.4), nZ, 6.4, 5.4, 'locked'), door('staff', 'Staff entrance', v3(0, -8, K.lo.z - 1.4), nZ, 5.4, 5.4, 'locked'), door('loft', 'Tasting stairs', v3(K.lo.x - 1.4, 2, 62), nX, 3.6, 3.6, 'locked'),
      door('rest', 'Staff room', v3(74, -13, 103.5), nZ, 3, 3, 'auto'), door('duct', 'Air duct, reception', v3(K.hi.x + 1.4, 2, 74), X, 3, 3, 'auto'),
      ...gates.map((g) => { const f = shaft.at(g.s); return door(g.id, g.id === 'gate0' ? 'Cellar gate' : 'Shaft gate, floor ' + g.id[4], f.p, f.t, 12.2, 12.2, 'locked', pZ); }),
    ],
    boosts: [], obstacles: [], signs: HAUL_SIGNS, props: deco.props, lamps: deco.lamps, emitters: deco.emitters, tags: deco.tags, hums: deco.hums,
    things, waters: [{ id: 'sea', y: -24, box: { c: v3(0, 800, 0), h: v3(90, 860, 90) }, light: { zones: [Z.cellar, Z.s7, Z.s6, Z.s5, Z.s4, Z.s3, Z.s2, Z.s1, Z.s0], color: [0.5, 0.95, 1], power: 0.9, size: 7, reach: 16, above: 0.55 } }],
    workshop: { p: v3(64, -8, 138.5), q: Quat.look(nX) },
    crates: [G('ammo', v3(58, -16.9, 136)), G('shield', v3(60.5, -16.9, 138), 1.05, 0.5), G('energy', v3(80, -16.9, 109), 1.05, 0.2)],
    pickups: [{ kind: 'shield' as const, p: v3(30, -9, 126) }, { kind: 'ammo' as const, p: v3(34, -9, 128) }, { kind: 'shield' as const, p: v3(40, -5, 84) }, { kind: 'shield' as const, p: v3(-20, -10, -14) }, { kind: 'energy' as const, p: v3(20, 12, -14) }],
    groups: {
      last: [{ kind: 'porter', p: pipe.at(pipe.len * 0.62).p, guard: 'hall' }, { kind: 'porter', p: pipe.at(pipe.len * 0.8).p, guard: 'hall' }, { kind: 'gardener', p: pipe.at(pipe.len * 0.7).p, guard: 'hall' }, { kind: 'bellhop', p: pipe.at(pipe.len * 0.76).p, guard: 'hall' }, { kind: 'bellhop', p: pipe.at(pipe.len * 0.88).p, guard: 'hall' }],
last2: [{ kind: 'porter', p: pipe.at(pipe.len * 0.93).p, guard: 'hall' }, { kind: 'gardener', p: pipe.at(pipe.len * 0.86).p, guard: 'hall' }, { kind: 'lifeguard', p: pipe.at(pipe.len * 0.9).p, guard: 'hall' }, { kind: 'bellhop', p: pipe.at(pipe.len * 0.84).p, guard: 'hall' }],
    } as LevelDef['groups'],
    rooms: { lock: { c: v3(0, -5, 72), r: 22 }, cellar: { c: v3(0, -2, 0), r: 30 }, shed: { c: v3(74, -8.6, 126), r: 26 }, rest: { c: v3(72, -13, 92), r: 12 }, top: { c: v3(0, TOP + 8, 0), r: 38 } },
  };
}
export const chapter: Chapter = { id: 'haul', no: 8, title: 'The Long Haul', place: 'Wine cellar and shaft', build, script: (w) => new HaulScript(w) };
