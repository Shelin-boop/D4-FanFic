import { isProp } from './props';
import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { props } from './laundry-furniture';
import { LevelBuilder, Path, oct, tunnel } from './builder';
import { Bands, Prof, TAU, X, Y, collar, heap, holed, nX, nZ, pZ, part, plumbing, room, round, sheet, sweep, wall, frameAt } from './laundry-build';
import { dispatchThings } from './laundry-dispatch';
import { BASKET, BOIL, BOIL_R, CUT, DRUM, END, HALL, HAZ, NODES, NODE_H, PIPES, PIPE_R, PRESSES, ROBES, ROBE_R, RUN, SORT, WASH, WASHERS, Z, atDrum, railAt, wayAt, VALVE } from './laundry-route';
import { UP } from './laundry-robes';
import type { Chapter } from './chapter';
import { M, MATS, type Mat, SIGNS, addMat } from './materials';
import { sockThings } from './laundry-socks';
import { LaundryScript } from './laundry-script';
import type { LevelDef, RGB, SpawnDef, ThingDef } from './types';


/* ------------------------------------------------------------ colors of this chapter */
/** Own surface with its own pictures, and the same pictures in another color. */
const own = (name: string, o: Partial<Mat>) => addMat('panel', name, { own: true, metal: 0, ...o });
const dyed = (base: number, name: string, tint: RGB) => { const d = MATS[base], i = addMat('panel', name, { tile: d.tile, metal: d.metal, gloss: d.gloss, tint, albedo: [d.albedo[0] * tint[0], d.albedo[1] * tint[1], d.albedo[2] * tint[2]] }); MATS[i].like = d.name; return i; };
const enamel = own('l-enamel', { tile: 4, albedo: [0.75, 0.73, 0.69], gloss: 0.75 }), tiles = own('l-tiles', { tile: 3.2, albedo: [0.71, 0.7, 0.64], gloss: 0.8 }), terry = own('l-terry', { tile: 1.6, albedo: [0.79, 0.78, 0.75], gloss: 0.1 });
export const C = {
  enamel, white: tiles, towel: terry, mint: dyed(tiles, 'l-mint', [0.36, 0.72, 0.62]), coral: dyed(enamel, 'l-coral', [0.72, 0.14, 0.09]), sky: dyed(enamel, 'l-sky', [0.3, 0.6, 0.58]),
  copper: own('l-copper', { tile: 2.4, albedo: [0.66, 0.34, 0.21], metal: 1, gloss: 0.6 }), steel: own('l-steel', { tile: 3, albedo: [0.37, 0.37, 0.37], metal: 1, gloss: 0.58 }), drum: own('l-drum', { tile: 2, albedo: [0.45, 0.45, 0.45], metal: 0.86, gloss: 0.59 }),
  pile: own('l-pile', { tile: 4, albedo: [0.56, 0.49, 0.43], gloss: 0.1 }), pad: own('l-pad', { tile: 2.4, albedo: [0.7, 0.65, 0.55], gloss: 0.16 }), floor: own('l-floor', { tile: 4, albedo: [0.26, 0.27, 0.25], gloss: 0.7 }),
  rose: dyed(terry, 'l-rose', [0.9, 0.42, 0.4]), sun: dyed(terry, 'l-sun', [0.95, 0.6, 0.18]), sea: dyed(terry, 'l-sea', [0.16, 0.42, 0.44]), brick: dyed(terry, 'l-brick', [0.75, 0.2, 0.14]),
  peach: addMat('warm', 'l-peach', { emit: [9.4, 5.2, 2.9] }), milk: addMat('cool', 'l-milk', { emit: [7.4, 6.9, 5.9] }), furnace: addMat('amber', 'l-furnace', { emit: [12, 3.7, 0.55] }), pink: addMat('red', 'l-pink', { emit: [7.4, 2.6, 2.9] }),
};
const LINEN = [C.pile];

/** Signs of this chapter. Row in the texture: SIGNS.length + index. */
export const LSIGNS = ['STAFF NOTICE', 'WORDS WE DO NOT USE', 'IN FRONT OF GUESTS:', 'BROKEN', 'CLOSED', 'LEAK', 'FLOOD', 'NO', 'HOT', 'PLEASE FOLD', 'LOST SOCKS', 'SHELVES 1 TO 40', 'WASHING', 'PRESSING', 'BOILER ROOM', 'NO REGRET', 'SOME REGRET', 'DEEP REGRET', 'DRYING', 'LINEN LINE', 'WORKSHOP', 'SORTING'] as const;
const S = (t: (typeof LSIGNS)[number]) => SIGNS.length + LSIGNS.indexOf(t);

function build(): LevelDef {
  const b = new LevelBuilder(), rng = new Rng(630), things: ThingDef[] = [], lamps: NonNullable<LevelDef['lamps']> = [], emitters: NonNullable<LevelDef['emitters']> = [];
  const zones: LevelDef['zones'] = [];
  const zone = (z: number, name: string, probe: V3, exposure: number, gain: number, air: LevelDef['zones'][0]['air'], echo: LevelDef['zones'][0]['echo'], sees: number[], more: object = {}) => { b.zone = z; zones[z] = { name, probe, exposure, gain, air, echo, dust: 0.02, sees: [z, ...sees], ...more }; };
  const thing = (id: string, p: V3, shape: ThingDef['shape'], model: string | undefined, o: Partial<ThingDef> = {}) => things.push({ id, p, shape, model, solid: false, ...o });
  const loose: { p: V3; n: V3 }[] = [], hill = (c: V3, rx: number, rz: number, h: number, o: { a?: number } = {}) => { loose.push(...heap(b, rng, c, rx, rz, h, LINEN, o)); };
  const side = (k: number) => { const a = (k * Math.PI) / 6, d = v3(Math.sin(a), 0, Math.cos(a)); return { d, u: cross(Y, d).mul(-1) }; };
  /** light box: a frame with a glowing plate that looks along n */
  const box = (c: V3, n: V3, u: V3, hw: number, hh: number, mat: number, frame: number = C.steel, depth = 0.35) => {
    b.push(c, Quat.basis(u, cross(n, u), n));
    b.box(v3(0, 0, depth / 2), v3(hw + 0.18, hh + 0.18, depth / 2), frame, { faces: 'xXyYZ', dens: 1.5 });
    b.quad(v3(-hw, -hh, depth + 0.02), v3(hw, -hh, depth + 0.02), v3(hw, hh, depth + 0.02), v3(-hw, hh, depth + 0.02), { mat, collide: false });
    b.pop();
  };
  /** round hanging lamp with an enamel shade */
  const shade = (p: V3, top: number, r = 1.6, light: number = C.peach, hood: number = C.enamel) => {
    b.lathe(p, [[r, 0], [r * 0.92, 0.12], [r * 0.45, 0.62], [0.2, 0.85], [0.06, 0.9], [0.06, top - p.y]], 20, [hood, hood, hood, M.brass, M.dark], { dens: 1.6 });
    b.lathe(p, [[0.05, 0.55], [r * 0.95, 0.03]], 20, C.enamel, { occlude: false, dens: 1.2 });
    const k = r * 0.42; b.quad(v3(p.x - k, p.y + 0.2, p.z - k), v3(p.x + k, p.y + 0.2, p.z - k), v3(p.x + k, p.y + 0.2, p.z + k), v3(p.x - k, p.y + 0.2, p.z + k), { mat: light, collide: false });
  };
  const beam = (a: V3, c: V3, h: number, w: number, mat: number, faces = 'xXyY') => { const d = sub(c, a), l = d.len(); b.box(add(a, scale(d, 0.5)), v3(w, h, l / 2), mat, { q: Quat.look(d.mul(1 / l)), faces, dens: 1.4 }); };
  const hole = (u: number, v: number, h: { hw: number; hh: number; c: number }) => ({ u, v, ...h });
  /** closes the end of a tunnel that runs along t */
  const cap = (p: V3, t: V3, prof: Prof, mat: number) => b.poly(p, cross(t, Y).norm(), Y, prof, { mat });
  const lineFlat = (p: V3[], d0: V3, d1: V3, step = 2.4) => new Path(p, d0, d1, step);

  /* ------------------------------------------------------------ service lift */
  zone(Z.lift, 'Service lift', v3(0, 0, 50), 1.1, 1.76, 'lift', 'hall', [Z.sorting]);
  const lift = { hw: 5, hh: 5, c: 2 };
  tunnel(b, lineFlat([v3(0, 0, 66), v3(0, 0, SORT.z1)], nZ, nZ), { ...lift, floor: M.checker, low: C.copper, side: C.mint, high: C.white, ceil: C.white, strip: { mat: C.peach, every: 3, on: 1, phase: 1 }, rib: { mat: C.copper, every: 4, depth: 0.35, width: 0.5 }, pipes: [{ a: -3.6, b: 4.5, r: 0.2, mat: C.copper }, { a: 3.6, b: 4.5, r: 0.28, mat: C.enamel }] });
  b.poly(v3(0, 0, 66), nX, Y, oct(5, 5, 2), { mat: M.wood });
  for (const s of [-1, 1]) b.box(v3(s * 1.75, -0.4, 65.7), v3(1.65, 3.6, 0.25), C.copper, { faces: 'xXyYz' });

  /* ------------------------------------------------------------ sorting hall */
  zone(Z.sorting, 'Sorting', v3(4, 2, 6), 1.05, 4.6, 'laundry', 'hall', [Z.lift, Z.gate, Z.belt, Z.socks], { dust: 0.024 });
  const gate = { hw: 6, hh: 5.5, c: 2 }, belt = { hw: 4, hh: 4, c: 1.3 }, sock = { hw: 3.4, hh: 3.4, c: 1.1 };
  const tiled: Bands = [[0, C.mint], [8.6, C.copper], [9, C.white], [20, C.copper], [20.3, C.enamel]];
  {
    const r = SORT;
    room(b, r, tiled, M.checker, M.dark, { s: [hole(0, 0, lift)], n: [hole(0, -2, gate)], e: [hole(-14, 7.5, belt)], w: [hole(12, -11.6, sock)] });
    b.frame(v3(0, 0, r.z1), nZ, 5, 5, 2, 0.7, 0.5, C.copper); b.frame(v3(0, -2, r.z0), pZ, 6, 5.5, 2, 0.8, 0.8, C.copper);
    b.frame(v3(r.x1, 7.5, -14), nX, 4, 4, 1.3, 0.6, 0.5, M.hazard); b.frame(v3(r.x0, -11.6, 12), X, 3.4, 3.4, 1.1, 0.5, 0.4, M.wood);
    // pillars with copper feet, roof beams, light boxes
    for (const x of [r.x0, r.x1]) for (const z of [-24, -4, 22]) { const s = Math.sign(x); b.box(v3(x - s * 0.6, 0, z), v3(0.7, 16, 1), C.enamel, { faces: 'xXzZ', dens: 2 }); b.box(v3(x - s * 0.7, -14.8, z), v3(0.9, 1.2, 1.3), C.copper, { faces: 'xXzZY' }); }
    for (const z of [-24, -4, 10, 22]) beam(v3(r.x0, 14.6, z), v3(r.x1, 14.6, z), 0.9, 0.5, C.steel, 'xXy');
    for (const x of [-17, 0, 17]) beam(v3(x, 15.4, r.z1), v3(x, 15.4, r.z0), 0.4, 0.3, C.steel, 'xXy');
    for (const x of [-22, -8, 8, 22]) for (const z of [-29, -14, 3, 16, 28]) if ((x + z) % 3 !== 1) box(v3(x, 15.7, z), v3(0, -1, 0), X, 2.6, 0.55, C.milk);
    // the notice: big, lit, over the way everybody takes
    b.box(v3(0, 10.05, r.z0 + 0.4), v3(9.2, 5.75, 0.35), M.wood, { faces: 'xXyYZ' }); b.box(v3(0, 15.6, r.z0 + 1.2), v3(9.4, 0.22, 1.2), C.copper); b.box(v3(0, 4.45, r.z0 + 0.7), v3(9.4, 0.2, 0.7), C.copper);
    (['STAFF NOTICE', 'WORDS WE DO NOT USE', 'IN FRONT OF GUESTS:'] as const).forEach((t, i) => b.sign(v3(0, 14.65 - i * 1.05, r.z0 + 0.85), pZ, i ? 11 : 13, 0.82, S(t), C.copper));
    (['BROKEN', 'CLOSED', 'LEAK', 'FLOOD', 'NO'] as const).forEach((t, i) => b.sign(v3(0, 11.15 - i * 1.36, r.z0 + 0.85), pZ, 14, 1.12, S(t), C.copper));
    for (const s of [-1, 1]) for (const y of [7, 12.5]) { b.push(v3(s * 9.9, y, r.z0 + 0.5), Quat.axis(0, 1, 0, -s * 0.75)); b.box(v3(0, 0, 0.3), v3(0.42, 1.9, 0.3), C.copper, { faces: 'xXyYZ' }); b.quad(v3(-0.26, -1.7, 0.63), v3(0.26, -1.7, 0.63), v3(0.26, 1.7, 0.63), v3(-0.26, 1.7, 0.63), { mat: C.peach, collide: false }); b.pop(); }
    b.sign(v3(r.x0 + 0.3, -6.6, 12), X, 6, 0.8, S('LOST SOCKS')); b.sign(v3(0, 6.7, r.z1 - 0.3), nZ, 9, 1, S('PLEASE FOLD')); b.sign(v3(r.x1 - 0.3, 12.6, -14), nX, 6, 0.8, S('WASHING')); b.sign(v3(r.x1 - 0.4, 4, 9), nX, 9, 1.1, S('SORTING'));
    // hills of laundry
    hill(v3(-20, -16, -18), 10, 9, 9.5); hill(v3(-22, -16, 24.5), 7.5, 6.5, 6.5, { a: 0.4 }); hill(v3(21.5, -16, 14), 9, 12, 8.5, { a: -0.3 }); hill(v3(24, -16, -24), 7, 8, 5.5); hill(v3(-9, -16, 4), 4.2, 3.6, 2.6); hill(v3(8, -16, 27), 3.6, 4.4, 2.2); hill(v3(-26, -16, 0), 4.5, 5.5, 5);
    // conveyor across the hall
    const cy = -7.4, cz = -3; b.box(v3(0, cy, cz), v3(32, 0.35, 2), M.rubber, { faces: 'YyzZ' });
    for (const s of [-1, 1]) { b.box(v3(0, cy + 0.15, cz + s * 2.2), v3(32, 0.55, 0.2), C.copper, { faces: 'zZyY' }); b.box(v3(s * 31, cy + 2.2, cz), v3(1.1, 3, 3), C.enamel, { faces: 'xXzZyY' }); b.box(v3(s * 29.86, cy + 1.7, cz), v3(0.06, 1.5, 1.9), M.rubber, { collide: false }); }
    for (const x of [-22, -11, 0, 11, 22]) { b.box(v3(x, (cy - 16) / 2, cz), v3(0.35, (16 + cy) / 2, 1.5), C.steel, { faces: 'xXzZ' }); b.cyl(v3(x, cy - 0.7, cz - 2), v3(x, cy - 0.7, cz + 2), 0.45, 10, C.steel, { dens: 1 }); }
    // hoppers that let the laundry fall onto the belt
    for (const [x, m] of [[-13, C.enamel], [5, C.coral], [20, C.enamel]] as const) { b.lathe(v3(x, 0.5, cz), [[1.1, 0], [1.15, 1], [3.6, 5.4], [3.8, 6.2], [3.8, 14.2]], 24, [C.copper, m, C.copper, m]); b.lathe(v3(x, 0.5, cz), [[1.05, 0.9], [1.05, 0]], 24, M.dark); b.lathe(v3(x, 0.5, cz), [[0.02, 0.9], [1.05, 0.9]], 24, M.dark, { flat: true }); }
    // rail for the hanging sacks
    const rail: V3[] = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU; rail.push(railAt(a)); }
    for (let i = 0; i < 40; i++) b.cyl(rail[i], rail[i + 1], 0.13, 5, C.steel, { collide: false, dens: 0.8 });
    for (let i = 0; i < 10; i++) { const p = railAt((i / 10) * TAU); b.cyl(p, v3(p.x, 15.9, p.z), 0.07, 4, M.dark, { collide: false, dens: 0.5 }); }
    plumbing(b, [v3(-31.2, -15.5, -30), v3(-31.2, 6, -30), v3(-31.2, 6, 30), v3(-31.2, 15.8, 30)], 0.45, C.copper, M.brass); plumbing(b, [v3(-31.4, 7.4, -33.5), v3(-31.4, 7.4, 33.5)], 0.3, C.enamel, C.copper); plumbing(b, [v3(31.2, -15.8, 30), v3(31.2, 1.5, 30), v3(31.2, 1.5, -5), v3(31.2, 15.8, -5)], 0.45, C.copper, M.brass);
    for (const [x, z] of [[-10, 20], [12, 6], [-4, -20], [14, -22]] as const) shade(v3(x, 5.5, z), 15.6, 1.8);
  }

  /* ------------------------------------------------------------ gate, and the belt that goes around it */
  zone(Z.gate, 'Linen gate', v3(0, -4, -56), 1.1, 1.92, 'steam', 'hall', [Z.sorting, Z.wash]);
  const gateway = lineFlat([v3(0, -2, SORT.z0), v3(0, -3.6, -55), v3(0, -6, WASH.z1)], nZ, nZ);
  tunnel(b, gateway, { ...gate, floor: M.rubber, low: C.copper, side: C.mint, high: C.white, ceil: C.white, strip: { mat: C.peach, every: 4, on: 1, phase: 2 }, floorStrip: { mat: C.pink, every: 4, on: 1 }, rib: { mat: C.enamel, every: 4, depth: 0.4, width: 0.7 }, pipes: [{ a: -4.9, b: 4.4, r: 0.32, mat: C.copper }, { a: 4.7, b: 4.7, r: 0.22, mat: C.coral }, { a: 5.1, b: 4, r: 0.22, mat: C.enamel }] });
  zone(Z.belt, 'Linen belt', v3(44, 9, -36), 1.2, 2.8, 'belt', 'tube', [Z.sorting, Z.wash]);
  const around = lineFlat([v3(SORT.x1, 7.5, -14), v3(43, 8, -22), v3(45, 10, -42), v3(36, 13, -62), v3(24, 13.5, WASH.z1)], X, nZ);
  tunnel(b, around, { ...belt, floor: M.rubber, low: M.hazard, side: C.sky, high: C.enamel, ceil: M.dark, strip: { mat: C.milk, every: 4, on: 1 }, rib: { mat: C.copper, every: 4, depth: 0.3, width: 0.4 }, pipes: [{ a: 0, b: 3.6, r: 0.2, mat: C.copper }, { a: -2.75, b: 3.3, r: 0.07, mat: M.brass }, { a: 2.75, b: 3.3, r: 0.07, mat: M.brass }] });

  // posters on the walls of the big way. The other one is where the bathrobes travel, see the script
  const hooks: { p: V3; n: V3; what: string }[] = [], along = (path: Path, hw: number, y: number, step: number, from: number, what: string) => { for (let s = from; s < path.len - from; s += step) { const i = path.s.findIndex((q) => q >= s), t = path.tan[i], r = cross(t, Y).norm(); for (const k of [-1, 1]) hooks.push({ p: path.pts[i].clone().addS(r, k * (hw - 0.03)).add(v3(0, y, 0)), n: scale(r, -k), what }); } };
  along(gateway, gate.hw, -0.4, 9.6, 6, 'poster');

  /* ------------------------------------------------------------ wash hall: eight washing machines as big as houses */
  zone(Z.wash, 'Wash hall', v3(0, 2, -130), 1, 2.4, 'laundry', 'hall', [Z.gate, Z.belt, Z.workshop, Z.gallery, Z.press], { dust: 0.026 });
  const press = { hw: 5.5, hh: 5.5, c: 2 }, back = { hw: 3.6, hh: 3.6, c: 1.2 };
  {
    const w = WASH, F = w.front, h = w.y1 - w.y0;
    const plain: Bands = [[0, C.mint], [8.6, C.copper], [9, C.white], [27.4, C.copper], [28, C.enamel]], high: Bands = [[0, C.enamel], [10, C.copper], [10.4, C.enamel]];
    wall(b, v3(F, w.y0, w.z1), nX, Y, 2 * F, h, plain, [hole(F, -6 - w.y0, gate)]); wall(b, v3(-F, w.y0, w.z0), X, Y, 2 * F, h, plain, [hole(F, -6 - w.y0, press)]);
    for (const s of [-1, 1]) {
      // above the machines
      const x0 = s < 0 ? w.x0 : F, x1 = s < 0 ? -F : w.x1;
      wall(b, v3(x1, w.top, w.z1), nX, Y, x1 - x0, w.y1 - w.top, high, s > 0 ? [hole(x1 - 24, 13.5 - w.top, belt)] : []); wall(b, v3(x0, w.top, w.z0), X, Y, x1 - x0, w.y1 - w.top, high);
      if (s < 0) wall(b, v3(w.x0, w.top, w.z1), nZ, Y, w.z1 - w.z0, w.y1 - w.top, high); else wall(b, v3(w.x1, w.top, w.z0), pZ, Y, w.z1 - w.z0, w.y1 - w.top, high);
      b.wall(v3(x0, w.top, w.z1), X, nZ, x1 - x0, w.z1 - w.z0, null, { mat: C.steel });
    }
    b.wall(v3(-F, w.y0, w.z1), X, nZ, 2 * F, w.z1 - w.z0, null, { mat: C.floor }); b.wall(v3(w.x0, w.y1, w.z0), X, pZ, w.x1 - w.x0, w.z1 - w.z0, null, { mat: M.dark });
    const H = round(DRUM.hole, 32), R = round(DRUM.r, 32);
    for (const m of WASHERS) {
      const s = m.side, d = v3(s, 0, 0), t = scale(d, -1), zs = m.c.z + w.bay / 2, zn = m.c.z - w.bay / 2, fx = s * F;
      // enamel front with the round opening
      if (s < 0) holed(b, v3(fx, w.y0, zs), nZ, Y, w.bay, w.top - w.y0, w.bay / 2, m.c.y - w.y0, H, { mat: C.enamel }); else holed(b, v3(fx, w.y0, zn), pZ, Y, w.bay, w.top - w.y0, w.bay / 2, m.c.y - w.y0, H, { mat: C.enamel });
      const at = (dx: number) => v3(fx + s * dx, m.c.y, m.c.z), uu = cross(d, Y);
      sweep(b, new Path([at(0), at(1)], d, d, 1), H, () => C.copper);
      collar(b, at(1), scale(uu, -1), Y, H, R, { mat: C.steel }); // seen from inside the drum, looks into it
      sweep(b, new Path([at(1), at(DRUM.len)], d, d, 1.9), R, (k, i) => (k % 4 === 0 && i % 4 === 1 ? C.peach : C.drum));
      if (m.back) { collar(b, at(DRUM.len), uu, Y, oct(back.hw, back.hh, back.c), R, { mat: C.drum }); b.frame(at(DRUM.len), t, back.hw, back.hh, back.c, 0.5, 0.4, M.hazard); }
      else { b.poly(at(DRUM.len), uu, Y, R, { mat: C.drum }); b.push(at(DRUM.len), Quat.basis(cross(t, Y), t, cross(cross(t, Y), t))); b.lathe(v3(), [[2.6, 0], [2.4, 0.5], [1.1, 0.9], [0.02, 1]], 24, C.copper); b.pop(); }
      // rim, panel with program wheel, lamps, soap drawer
      b.push(at(0), Quat.basis(cross(t, Y), t, cross(cross(t, Y), t))); b.lathe(v3(), [[10.5, 0], [10.5, 0.7], [10, 1.25], [9.1, 1.35], [8.6, 0.9], [8.6, 0]], 40, [C.copper, C.steel, C.steel, C.steel, C.copper]); b.pop();
      b.push(at(0), Quat.look(d)); // from here: x to the right, y up, z into the hall
      b.box(v3(0, 12, 0.15), v3(12.6, 1.55, 0.25), C.steel, { faces: 'xXyYZ' });
      b.box(v3(-9, 12, 0.7), v3(2.6, 1.05, 0.35), C.coral, { faces: 'xXyYZ' }); b.box(v3(-9, 11.7, 1.15), v3(1, 0.14, 0.14), C.copper);
      b.push(v3(-2.6, 12, 0.4), Quat.axis(1, 0, 0, Math.PI / 2)); b.lathe(v3(), [[1.3, 0], [1.3, 0.35], [1.1, 0.5], [0.5, 0.55], [0.45, 0.95], [0.02, 1]], 28, [C.copper, C.copper, C.enamel, C.copper, C.copper]); b.pop();
      for (let i = 0; i < 6; i++) b.quad(v3(0.2 + i * 0.75, 12.5, 0.42), v3(0.65 + i * 0.75, 12.5, 0.42), v3(0.65 + i * 0.75, 12.85, 0.42), v3(0.2 + i * 0.75, 12.85, 0.42), { mat: i < 2 + ((m.c.z | 0) & 3) ? C.pink : M.dark, collide: false });
      b.quad(v3(0.2, 11.1, 0.42), v3(4.4, 11.1, 0.42), v3(4.4, 12.1, 0.42), v3(0.2, 12.1, 0.42), { mat: M.aqua, collide: false });
      b.box(v3(0, -13, 0.2), v3(12.6, 0.75, 0.3), M.grate, { faces: 'xXyYZ' }); for (const x of [-12.4, 12.4]) for (const y of [-11, 9.4]) b.box(v3(x, y, 0.1), v3(0.3, 0.3, 0.22), C.copper, { faces: 'xXyYZ', dens: 1 });
      for (const x of [-11.7, 11.7]) { b.box(v3(x, 0, 0.2), v3(0.22, 5, 0.22), C.copper, { faces: 'xXyYZ' }); b.quad(v3(x - 0.1, -4.6, 0.44), v3(x + 0.1, -4.6, 0.44), v3(x + 0.1, 4.6, 0.44), v3(x - 0.1, 4.6, 0.44), { mat: C.peach, collide: false }); }
      if (!m.open) { // glass door, water behind it
        b.poly(v3(0, 0, 0.55), X, Y, round(8.7, 32), { mat: M.glass, occlude: false }); b.poly(v3(0, 0, 0.5), nX, Y, round(8.7, 32), { mat: M.glass, occlude: false, collide: false });
        b.box(v3(8.9, 0, 1.7), v3(0.4, 1.8, 0.35), C.copper); for (const y of [-1.4, 1.4]) b.box(v3(8.9, y, 1.2), v3(0.3, 0.25, 0.4), C.copper);
      }
      b.pop();
    }
    b.sign(v3(F - 1.4, 2.35, -143.5), nX, 7.5, 0.85, S('BOILER ROOM')); b.sign(v3(-F + 1.4, 2.35, -143.5), X, 7.5, 0.85, S('WORKSHOP')); b.sign(v3(0, 1.7, w.z0 + 0.6), pZ, 10, 1.1, S('PRESSING')); b.sign(v3(0, 1.7, w.z1 - 0.5), nZ, 10, 1.1, S('SORTING'));
    b.frame(v3(0, -6, w.z1), nZ, 6, 5.5, 2, 0.8, 0.7, C.copper); b.frame(v3(0, -6, w.z0), pZ, 5.5, 5.5, 2, 0.9, 1, C.copper); b.frame(v3(24, 13.5, w.z1), nZ, 4, 4, 1.3, 0.5, 0.4, M.hazard);
    // pipes over the machines, one branch into each
    for (const s of [-1, 1]) {
      plumbing(b, [v3(s * 29.5, 9.2, w.z1 - 0.2), v3(s * 29.5, 9.2, w.z0 + 0.2)], 1.15, C.copper, M.brass); plumbing(b, [v3(s * 32, 12.6, w.z1 - 0.2), v3(s * 32, 12.6, w.z0 + 0.2)], 0.5, C.enamel, C.copper);
      for (const m of WASHERS) if (m.side === s) { plumbing(b, [v3(s * 28.5, 9.2, m.c.z + 5), v3(s * 21, 9.2, m.c.z + 5), v3(s * 21, w.top, m.c.z + 5)], 0.6, C.copper, M.brass); b.lathe(v3(s * 21, w.top, m.c.z - 5), [[2.2, 0], [2.2, 1.6], [1.4, 2.3], [0.5, 2.5], [0.5, 3.4], [0.02, 3.4]], 20, [C.enamel, C.enamel, C.copper, C.copper, C.copper]); }
    }
    for (let k = 0; k <= 4; k++) { const z = w.z1 - 27 * k + (k === 0 ? -0.9 : k === 4 ? 0.9 : 0); beam(v3(w.x0, 20.6, z), v3(w.x1, 20.6, z), 1.1, 0.6, C.steel, 'xXy'); for (const s of [-1, 1]) { b.box(v3(s * (F - 0.45), 0, z), v3(0.5, 22, 0.75), C.steel, { faces: 'xXzZ', dens: 1.8 }); b.box(v3(s * (F - 0.6), -21, z), v3(0.7, 1, 1), M.hazard, { faces: 'xXzZY' }); } }
    for (let k = 0; k < 4; k++) for (const x of [-9, 0, 9]) box(v3(x, 21.7, w.z1 - 13.5 - 27 * k), v3(0, -1, 0), pZ, 5.5, 0.7, C.milk);
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) shade(v3(s * 24, 15, w.z1 - 13.5 - 27 * k), 21.9, 1.5, C.peach, C.coral);
    // sheets on lines high above the aisle, a gutter in the floor
    for (const [z, x, m] of [[-86, -5, C.towel], [-86, 5, C.rose], [-104, 0, C.towel], [-104, 9, C.towel], [-126, -7, C.sun], [-126, 3, C.towel], [-152, -2, C.towel], [-152, 8, C.sea], [-172, -6, C.towel], [-172, 5, C.rose]] as const) sheet(b, v3(x, 18.6, z), X, 7, 5.5, m, 0.4, x);
    for (const z of [-86, -104, -126, -152, -172]) b.cyl(v3(-F, 18.7, z), v3(F, 18.7, z), 0.05, 4, M.dark, { collide: false, dens: 0.4 });
    b.box(v3(0, w.y0 + 0.03, (w.z0 + w.z1) / 2), v3(1.6, 0.05, (w.z1 - w.z0) / 2), M.grate, { faces: 'YxX', dens: 2 });
    hill(v3(-11, w.y0, -84), 3.5, 4.5, 3); hill(v3(10.5, w.y0, -122), 3.6, 5, 3.4); hill(v3(-10.5, w.y0, -166), 3.8, 5, 2.6); hill(v3(11, w.y0, -178), 3, 4, 2.4);
  }

  /* ------------------------------------------------------------ workshop behind the third machine on the left */
  zone(Z.workshop, 'Workshop', v3(-51, -8, -143.5), 1.15, 2.4, 'hall', 'room', [Z.wash]);
  {
    tunnel(b, lineFlat([v3(-31, -8, -143.5), v3(-41, -8, -143.5)], nX, nX), { ...back, floor: M.grate, low: M.hazard, side: M.dark, high: M.dark, ceil: M.dark, strip: { mat: C.peach, every: 3, on: 1 } });
    const r = { x0: -62, x1: -41, y0: -15, y1: 0, z0: -155, z1: -132 };
    room(b, r, [[0, C.coral], [5, C.copper], [5.3, C.enamel]], M.grate, M.dark, { e: [hole(-143.5, -8, back)] });
    b.frame(v3(-41, -8, -143.5), nX, 3.6, 3.6, 1.2, 0.5, 0.4, M.hazard); b.sign(v3(-61.7, -2.6, -143.5), X, 7, 0.9, S('WORKSHOP'));
    b.box(v3(-60.4, -13.4, -143.5), v3(1.5, 0.2, 7), M.wood); for (const z of [-149, -143.5, -138]) b.box(v3(-60.4, -14.3, z), v3(1.2, 0.7, 0.25), C.steel, { faces: 'xXzZ' });
    b.lathe(v3(-51, -15, -143.5), [[4.2, 0], [4.2, 0.5], [3.9, 0.7], [0.02, 0.75]], 32, [C.steel, M.hazard, C.steel]); b.lathe(v3(-51, -15, -143.5), [[3.2, 0.78], [2.9, 0.79]], 32, M.aqua, { flat: true });
    for (const z of [-150, -143.5, -137]) box(v3(-51, -0.3, z), v3(0, -1, 0), X, 4, 0.5, z === -143.5 ? C.milk : C.peach);
    plumbing(b, [v3(-61.4, -4.2, -154.6), v3(-61.4, -4.2, -132.4)], 0.35, C.copper, M.brass); for (const z of [-154, -133]) b.box(v3(-46, -13, z), v3(3, 2, 0.8), C.steel, { faces: 'xXyYzZ' });
  }

  /* ------------------------------------------------------------ way to the boiler */
  zone(Z.gallery, 'Steam gallery', v3(46, -7, -143.5), 1.15, 2.08, 'steam', 'tube', [Z.wash, Z.boiler]);
  tunnel(b, lineFlat([v3(31, -8, -143.5), v3(46, -8, -143.5), v3(BOIL.x - BOIL_R, -6, -143.5)], X, X), { ...back, floor: M.grate, low: M.hazard, side: M.dark, high: C.copper, ceil: C.copper, strip: { mat: C.furnace, every: 4, on: 1 }, rib: { mat: C.copper, every: 3, depth: 0.3, width: 0.4 }, pipes: [{ a: 3.1, b: 1.4, r: 0.25, mat: C.copper }, { a: 3.1, b: 0.8, r: 0.2, mat: C.coral }, { a: -3, b: 1.6, r: 0.35, mat: C.copper }] });

  /* ------------------------------------------------------------ boiler room */
  zone(Z.boiler, 'Boiler room', v3(BOIL.x - 14, 4, BOIL.z + 6), 1.15, 3.4, 'steam', 'dome', [Z.gallery, Z.pipes], { dust: 0.03 });
  {
    const y0 = -22, y1 = 12, SS = 2 * BOIL_R * Math.tan(Math.PI / 12), sfr = BOIL_R / Math.cos(Math.PI / 12) + 0.1, G = v3(BOIL.x, 0, BOIL.z);
    for (let k = 0; k < 12; k++) {
      const { d, u } = side(k), o = add(G, scale(d, BOIL_R)).addS(u, -SS / 2), bands: Bands = [[0, M.dark], [2, C.coral], [9, C.copper], [9.5, M.concrete], [27, C.copper], [27.5, M.dark]];
      const h = k === 9 ? [hole(SS / 2, -6 - y0, back)] : k === 6 ? [hole(SS / 2, -2 - y0, { hw: PIPE_R, hh: PIPE_R, c: 0.54 })] : [];
      wall(b, add(o, v3(0, y0, 0)), u, Y, SS, y1 - y0, bands, h);
      const c = add(G, scale(d, BOIL_R)), a = ((k + 0.5) * Math.PI) / 6, cd = v3(Math.sin(a), 0, Math.cos(a));
      b.push(add(G, scale(cd, sfr - 0.4)), Quat.look(cd)); b.box(v3(0, (y0 + y1) / 2, 0), v3(0.7, (y1 - y0) / 2, 0.7), C.steel, { faces: 'xXZ' }); b.pop();
      if (k !== 9 && k !== 6) { b.push(add(c, v3(0, 0, 0)), Quat.look(d)); b.box(v3(0, 1.5, 0.3), v3(0.7, 4.6, 0.3), C.copper, { faces: 'xXyYZ' }); b.quad(v3(-0.4, -2.8, 0.62), v3(0.4, -2.8, 0.62), v3(0.4, 5.8, 0.62), v3(-0.4, 5.8, 0.62), { mat: k % 2 ? C.furnace : C.peach, collide: false }); b.pop(); }
      if (k % 2 === 0 && k !== 6) plumbing(b, [v3(G.x + d.x * 5, 6, G.z + d.z * 5), v3(G.x + d.x * 14, 6, G.z + d.z * 14), v3(G.x + d.x * 18, 9.5, G.z + d.z * 18), v3(G.x + d.x * 23.9, 9.5, G.z + d.z * 23.9)], 0.75, C.copper, M.brass);
    }
    b.frame(v3(BOIL.x - BOIL_R, -6, BOIL.z), X, 3.6, 3.6, 1.2, 0.6, 0.5, M.hazard);
    b.lathe(v3(G.x, y0, G.z), [[sfr, 0], [0.02, 0]], 36, C.floor, { flat: true }); b.lathe(v3(G.x, 0, G.z), [[0.02, 18], [9, 17.4], [17, 15.4], [sfr, y1]], 36, [M.dark, M.dark, C.steel], {});
    // the big copper boiler
    b.lathe(v3(G.x, y0, G.z), [[8.4, 0], [8.4, 3], [7.6, 3.4], [9.2, 6], [10, 10], [9.7, 15], [8.2, 19.5], [5.6, 23], [3.4, 25], [2.6, 26.4], [2.6, 34], [3.4, 36], [3.4, 37]], 40, [M.concrete, M.hazard, C.copper, C.copper, C.copper, C.copper, C.copper, C.copper, M.brass, C.copper, M.brass, M.brass]);
    for (const [y, r] of [[6, 9.25], [10, 10.05], [15, 9.75], [19.5, 8.25]] as const) b.lathe(v3(G.x, y0 + y, G.z), [[r - 0.1, -0.35], [r + 0.28, -0.3], [r + 0.28, 0.3], [r - 0.1, 0.35]], 40, M.brass, { dens: 1.5 });
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU, d = v3(Math.sin(a), 0, Math.cos(a)); b.push(v3(G.x + d.x * 8.35, y0 + 1.6, G.z + d.z * 8.35), Quat.look(scale(d, -1))); b.box(v3(0, 0, -0.1), v3(1.7, 1.25, 0.45), M.dark, { faces: 'xXyYz' }); b.quad(v3(1.3, -0.85, -0.58), v3(-1.3, -0.85, -0.58), v3(-1.3, 0.85, -0.58), v3(1.3, 0.85, -0.58), { mat: C.furnace, collide: false }); for (const x of [-0.8, 0, 0.8]) b.box(v3(x, 0, -0.68), v3(0.09, 0.95, 0.08), M.dark, { collide: false, dens: 1 }); b.pop(); }
    // three smaller ones
    for (const [k, r] of [[1.7, 3.4], [4.4, 3], [8, 3.6]] as const) { const a = (k * Math.PI) / 6, p = v3(G.x + Math.sin(a) * 18.2, y0, G.z + Math.cos(a) * 18.2); b.lathe(p, [[r * 0.8, 0], [r * 0.8, 1.2], [r, 2], [r, 9], [r * 0.6, 11], [0.6, 11.6], [0.6, 14.5], [0.02, 14.5]], 24, [M.dark, C.copper, C.coral, C.copper, C.copper, M.brass, M.brass]); for (const y of [3.5, 7.5]) b.lathe(add(p, v3(0, y, 0)), [[r, -0.2], [r + 0.15, -0.15], [r + 0.15, 0.15], [r, 0.2]], 24, M.brass, { dens: 1.2 }); plumbing(b, [add(p, v3(0, 14, 0)), v3(p.x, 0, p.z), v3(G.x + Math.sin(a) * 9, 0, G.z + Math.cos(a) * 9), v3(G.x + Math.sin(a) * 6, 0, G.z + Math.cos(a) * 6)], 0.5, C.copper, M.brass); }
    // the hatch into the pipes
    const hz = G.z - BOIL_R; b.push(v3(BOIL.x, -2, hz), new Quat()); b.push(v3(), Quat.axis(1, 0, 0, Math.PI / 2)); b.lathe(v3(), [[3, 0], [3, 0.4], [2.6, 0.7], [1.75, 0.7], [1.42, 0.4], [1.42, 0]], 32, [C.copper, C.copper, M.brass, C.copper, C.copper]); b.lathe(v3(), [[2.35, 0.73], [2.0, 0.73]], 32, C.peach, { flat: true, collide: false }); b.pop(); b.pop();
    b.sign(v3(BOIL.x, 2.6, hz + 0.3), pZ, 4.5, 0.9, S('HOT')); b.sign(v3(BOIL.x + 12, 4.5, BOIL.z + 20.4), v3(-0.5, 0, -0.866), 6, 0.9, S('BOILER ROOM'));
    b.box(v3(BOIL.x, -6.6, hz + 2.4), v3(3.4, 0.2, 2.4), M.grate); b.box(v3(BOIL.x, -14.4, hz + 2.4), v3(0.5, 7.6, 0.5), C.steel, { faces: 'xXzZ' }); for (const s of [-1, 1]) b.box(v3(BOIL.x + s * 3.3, -5.6, hz + 2.4), v3(0.08, 0.9, 2.4), C.copper, { dens: 1 });
  }

  /* ------------------------------------------------------------ pipes behind the wall */
  zone(Z.pipes, 'Steam pipes', v3(84, -2, -182), 1.2, 2.4, 'duct', 'tube', [Z.boiler]);
  {
    const po = { hw: PIPE_R, hh: PIPE_R, c: 0.54 }, prof = oct(PIPE_R, PIPE_R, 0.54), n = NODES;
    for (const q of PIPES) {
      const path = lineFlat([q.from, ...q.via, q.to], q.d0, q.d1, 1.3);
      tunnel(b, path, { ...po, floor: C.copper, low: C.copper, side: C.copper, high: C.copper, ceil: C.copper, strip: q.lit ? { mat: C.peach, every: 3, on: 1 } : undefined, floorStrip: q.lit ? { mat: C.peach, every: 6, on: 1 } : undefined, rib: { mat: q.lit ? M.brass : M.dark, every: 4, depth: 0.12, width: 0.25 } });
      if (!q.lit) { cap(path.pts[path.pts.length - 1], q.d1, prof, M.dark); const e = add(q.to, scale(q.d1, -0.3)), r = cross(q.d1, Y).norm(); for (let i = -2; i <= 2; i++) b.cyl(e.clone().addS(r, i * 0.45).add(v3(0, -1.2, 0)), e.clone().addS(r, i * 0.45).add(v3(0, 1.2, 0)), 0.06, 5, C.steel, { dens: 1 }); }
    }
    const room4 = (c: V3, open: V3[], h: number, m: number) => { for (const d of [X, nX, pZ, nZ]) { const u = cross(d, Y), has = open.some((o) => o.dist(d) < 0.1); b.wall(c.clone().addS(d, h).addS(u, -h).add(v3(0, -h, 0)), u, Y, 2 * h, 2 * h, has ? { u: h, v: h, ...po } : null, { mat: m }); } b.wall(v3(c.x - h, c.y - h, c.z + h), X, nZ, 2 * h, 2 * h, null, { mat: M.grate }); b.wall(v3(c.x - h, c.y + h, c.z - h), X, pZ, 2 * h, 2 * h, null, { mat: m }); };
    room4(n.a, [pZ, X, nX, nZ], NODE_H, C.enamel); room4(n.b, [nX, nZ, X], NODE_H, C.enamel); room4(n.c, [pZ, nX, nZ, X], NODE_H, C.enamel); room4(n.d, [X, nZ, nX], NODE_H, C.enamel); room4(n.end, [X], 5, C.coral);
    // the lit way: a glowing ring at each right exit
    for (const [c, d] of [[n.a, X], [n.b, nZ], [n.c, nX], [n.d, nZ]] as const) { b.push(c.clone().addS(d, NODE_H), Quat.basis(cross(scale(d, -1), Y), scale(d, -1), cross(cross(scale(d, -1), Y), scale(d, -1)))); b.lathe(v3(), [[1.95, 0.04], [1.62, 0.04]], 24, C.peach, { flat: true, collide: false }); b.pop(); }
    box(v3(n.end.x, n.end.y + 4.9, n.end.z), v3(0, -1, 0), X, 2.6, 0.5, C.milk); plumbing(b, [v3(n.end.x - 3.2, n.end.y - 4.9, n.end.z), v3(n.end.x - 3.2, n.end.y + 4.9, n.end.z)], 0.9, C.copper, M.brass);
  }

  /* ------------------------------------------------------------ pressing */
  zone(Z.press, 'Pressing', v3(0, 2, -226), 1.05, 3.52, 'steam', 'hall', [Z.wash, Z.robes], { dust: 0.03 });
  const robeDoor = { hw: 4.5, hh: 4.5, c: 1.6 };
  tunnel(b, lineFlat([v3(0, -6, WASH.z0), v3(0, -6, HALL.z1)], nZ, nZ, 2.5), { ...press, floor: M.checker, low: C.copper, side: C.mint, high: C.white, ceil: C.white, strip: { mat: C.peach, every: 2, on: 1 } });
  {
    const r = HALL; room(b, r, [[0, C.mint], [7, C.copper], [7.4, C.white], [26, C.copper], [26.4, C.enamel]], M.checker, M.dark, { s: [hole(0, -6, press)], n: [hole(0, -8, robeDoor)] });
    b.frame(v3(0, -6, r.z1), nZ, 5.5, 5.5, 2, 0.8, 0.6, C.copper); b.frame(v3(0, -8, r.z0), pZ, 4.5, 4.5, 1.6, 0.8, 0.8, C.copper); b.sign(v3(0, -1.6, r.z0 + 0.4), pZ, 9, 1, S('PLEASE FOLD')); b.sign(v3(0, 2.2, r.z1 - 0.4), nZ, 9, 1, S('WASHING'));
    for (const p of PRESSES) {
      const s = Math.sign(p.x), wx = s * 18.4;
      b.box(v3(p.x, p.table - 0.7, p.z), v3(p.hx, 0.7, p.hz), C.steel, { top: C.pad }); b.box(v3(p.x, p.table - 1.7, p.z), v3(p.hx - 0.6, 0.35, p.hz - 0.6), C.coral, { faces: 'xXzZy' });
      for (const dx of [-7, 0, 7]) b.box(v3(p.x + dx, (p.table - 2 + r.y0) / 2, p.z), v3(0.8, (p.table - 2 - r.y0) / 2, 3), C.steel, { faces: 'xXzZ' });
      b.box(v3(wx, (r.y0 + 8) / 2, p.z), v3(1.7, (8 - r.y0) / 2, 3.2), C.enamel, { faces: 'xXzZY' }); b.box(v3(p.x, 6.6, p.z), v3(p.hx, 1.5, 2.4), C.enamel); b.box(v3(p.x, 6.6, p.z + 2.45), v3(p.hx - 1, 0.5, 0.1), M.hazard, { faces: 'xXyYZ' });
      b.cyl(v3(p.x, 3, p.z), v3(p.x, 9.5, p.z), 1.7, 20, C.copper); for (const dx of [-6, 6]) b.cyl(v3(p.x + dx, 4.2, p.z), v3(p.x + dx, 9, p.z), 0.8, 14, C.copper);
      b.lathe(v3(p.x, 9.5, p.z), [[1.7, 0], [1.1, 0.7], [0.02, 0.8]], 20, M.brass); plumbing(b, [v3(p.x, 9.8, p.z), v3(p.x, 12.2, p.z), v3(s * 19.9, 12.2, p.z)], 0.45, C.copper, M.brass);
    }
    for (const z of [-200, -217.5, -234.5, -251]) { beam(v3(r.x0, 13, z), v3(r.x1, 13, z), 0.7, 0.45, C.steel, 'xXy'); for (const x of [-11, 0, 11]) box(v3(x, 13.7, z + 4), v3(0, -1, 0), X, 2.8, 0.5, C.milk); }
    for (const z of [-203, -217.5, -234.5, -252]) for (const s of [-1, 1]) { b.push(v3(s * 20, -4, z), Quat.look(v3(s, 0, 0))); b.box(v3(0, 0, 0.25), v3(1.2, 0.35, 0.28), C.copper, { faces: 'xXyYZ' }); b.quad(v3(-1.05, 0.37, 0.5), v3(1.05, 0.37, 0.5), v3(1.05, 0.37, 0.05), v3(-1.05, 0.37, 0.05), { mat: C.peach, collide: false }); b.pop(); }
    hill(v3(15, -20, -203), 3.6, 4.5, 3); hill(v3(-15, -20, -226), 3.4, 4.5, 2.6); hill(v3(15, -20, -246), 3.5, 5, 3.4);
  }

  /* ------------------------------------------------------------ the bathrobes */
  zone(Z.robes, 'Drying room', v3(6, -4, ROBES.z + 7), 1.15, 5.1, 'none', 'dome', [Z.press, Z.rinse], { mood: 'none', dust: 0.03 });
  const lineDoor = { hw: 5, hh: 5, c: 1.8 };
  tunnel(b, lineFlat([v3(0, -8, HALL.z0), v3(0, -7, ROBES.z + ROBE_R)], nZ, nZ, 2.3), { ...robeDoor, floor: M.parquet, low: M.wood, side: M.wallpaper, high: M.wallpaper, ceil: C.enamel, strip: { mat: C.peach, every: 3, on: 1, phase: 1 } });
  {
    const y0 = -18, y1 = 4, R = ROBE_R, SS = 2 * R * Math.tan(Math.PI / 12), sfr = R / Math.cos(Math.PI / 12) + 0.1, G = v3(ROBES.x, 0, ROBES.z);
    for (let k = 0; k < 12; k++) {
      const { d, u } = side(k), o = add(G, scale(d, R)).addS(u, -SS / 2), h = k === 0 ? [hole(SS / 2, -7 - y0, { hw: 4.4, hh: 4.4, c: 1.6 })] : k === 6 ? [hole(SS / 2, -6 - y0, { hw: 4.5, hh: 5, c: 1.8 })] : [];
      wall(b, add(o, v3(0, y0, 0)), u, Y, SS, y1 + 1.6 - y0 /* up into the dome, which is higher in the middle of a wall than in its corners */, [[0, M.wood], [3.2, C.copper], [3.4, M.wallpaper], [19, M.wood], [19.6, C.enamel]], h);
      const a = ((k + 0.5) * Math.PI) / 6, cd = v3(Math.sin(a), 0, Math.cos(a)); b.push(add(G, scale(cd, sfr - 0.3)), Quat.look(cd)); b.box(v3(0, (y0 + y1) / 2, 0), v3(0.45, (y1 - y0) / 2, 0.5), M.wood, { faces: 'xXZ' }); b.pop();
      if (k % 6) { // shelves with folded towels
        b.push(add(G, scale(d, R)), Quat.look(d)); for (let j = 0; j < 4; j++) { const y = -13.4 + j * 2.6; b.box(v3(0, y, 0.75), v3(3.5, 0.1, 0.75), M.wood); }
        for (const x of [-3.5, 3.5]) b.box(v3(x, -9.4, 0.75), v3(0.1, 4.6, 0.75), M.wood); b.pop();
      }
    }
    b.lathe(v3(G.x, y0, G.z), [[sfr, 0], [9, 0]], 36, M.parquet, { flat: true }); b.lathe(v3(G.x, y0, G.z), [[9, 0], [9, 0.35], [0.02, 0.35]], 36, [C.copper, M.carpet], { flat: true });
    const dome: [number, number][] = []; for (let i = 0; i <= 6; i++) { const a = (i / 6) * 1.18; dome.push([Math.cos(a) * (i ? R : sfr), y1 + Math.sin(a) * 9]); } b.lathe(G, dome.slice().reverse(), 36, C.enamel);
    const er = dome[6][0], ey = dome[6][1]; b.lathe(G, [[er, ey + 3], [er, ey]], 36, C.copper); b.lathe(G, [[0.02, ey + 3], [er, ey + 3]], 36, C.enamel, { flat: true }); for (const [x, z] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) box(v3(G.x + x * er, ey + 2.95, G.z + z * er), v3(0, -1, 0), X, er * 0.3, er * 0.3, x * z > 0 ? C.milk : C.peach, C.copper);
    // one big wicker basket
    const W = BASKET; b.lathe(v3(W.x, y0 + 0.35, W.z), [[3.4, 0], [3.7, 0.3], [4.5, 2.9], [4.75, 3.1], [4.6, 3.35], [4.3, 3.2], [4.1, 2.6]], 36, [M.wood, C.sun, M.wood, M.wood, M.wood, C.sun]);
    for (const s of [-1, 1]) { b.push(v3(W.x + s * 4.75, y0 + 3.4, W.z)); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI, c = ((i + 1) / 6) * Math.PI; b.cyl(v3(0, Math.sin(a) * 0.9, Math.cos(a) * 0.9), v3(0, Math.sin(c) * 0.9, Math.cos(c) * 0.9), 0.14, 6, M.wood, { collide: false, dens: 1 }); } b.pop(); }
    heap(b, rng, v3(W.x, y0 + 2.6, W.z), 3.95, 3.95, 1.4, [C.towel], { rows: 6, seg: 32 });
    b.sign(v3(0, 0.1, G.z - R + 0.6), pZ, 7, 0.9, S('LINEN LINE'));
    for (const s of [-1, 1]) for (const z of [-7, 7]) { sheet(b, v3(s * 9.5, 1.5, G.z + z), v3(0.5 * s, 0, z > 0 ? 1 : -1), 5, 5, C.towel, 0.25, s + z); b.cyl(v3(s * 9.5 - 1.3 * s, 1.6, G.z + z - Math.sign(z) * 2.6), v3(s * 9.5 + 1.3 * s, 1.6, G.z + z + Math.sign(z) * 2.6), 0.04, 4, M.dark, { collide: false, dens: 0.4 }); }
  }

  /* ------------------------------------------------------------ lost socks */
  zone(Z.socks, 'Lost socks', v3(-46, -9, 12), 1.15, 5.2, 'hall', 'room', [Z.sorting]);
  {
    tunnel(b, lineFlat([v3(SORT.x0, -11.6, 12), v3(-38, -11.6, 12)], nX, nX, 2), { ...sock, floor: M.parquet, low: M.wood, side: M.wallpaper, high: M.wallpaper, ceil: M.wood });
    const r = { x0: -62, x1: -38, y0: -16, y1: -2, z0: -4, z1: 28 }; room(b, r, [[0, M.wood], [3, C.copper], [3.15, M.wallpaper]], M.parquet, M.coffer, { e: [hole(12, -11.6, sock)] });
    b.frame(v3(-38, -11.6, 12), nX, 3.4, 3.4, 1.1, 0.4, 0.3, M.wood); b.sign(v3(-61.7, -4, 12), X, 8, 0.9, S('SHELVES 1 TO 40'));
    ([[2.5, 'NO REGRET'], [12, 'SOME REGRET'], [21.5, 'DEEP REGRET']] as const).forEach(([z, t]) => {
      b.sign(v3(-61.7, -5.6, z), X, 5, 0.65, S(t));
      for (const x of z === 12 ? [-61.4] : [-61.4, -53.4, -46.5]) { const f = x < -60; b.push(v3(x, -16, z), Quat.look(nX)); // shelf wall, open to both sides
        for (const px of [-3.6, 3.6]) b.box(v3(px, 4.6, 0), v3(0.12, 4.6, 0.6), M.wood, { faces: 'xXzZY' }); for (let j = 0; j < 6; j++) b.box(v3(0, 0.5 + j * 1.6, 0), v3(3.5, 0.08, 0.6), M.wood); if (f) b.box(v3(0, 4.6, -0.5), v3(3.5, 4.6, 0.05), M.wood, { faces: 'Z' });
        b.pop(); }
    });
    for (const z of [2.5, 12, 21.5]) { shade(v3(-50, -5.4, z), -2, 1.3, C.peach, M.teal); for (const x of [-57.4, -42.6]) box(v3(x, -2.05, z), v3(0, -1, 0), X, 1.7, 0.45, C.milk, C.copper); }
  }

  /* ------------------------------------------------------------ the last flight */
  const PA = oct(7, 6, 2.2), PB = round(8.6, 16), PC = oct(7.4, 7.4, 3), PD = oct(9.4, 6, 2), PE = oct(8, 7.5, 2.6), N = CUT;
  const join = (i: number, before: Prof, after: Prof, mat: number) => { // rings on both sides, whichever is wider
    const f = frameAt(RUN, i); collar(b, f.p, f.r, f.u, shrink(before, after), after, { mat, dens: 1.5 } ); collar(b, f.p, scale(f.r, -1), f.u, mirror(shrink(before, after)), mirror(before), { mat, dens: 1.5 });
  };
  b.density = 2;
  const seg = (i0: number, i1: number) => part(RUN, i0, i1);
  zone(Z.rinse, 'Rinsing', RUN.pts[60], 1.1, 2.08, 'belt', 'tube', [Z.robes, Z.spin], { mood: 'fight' });
  collar(b, v3(0, -6, ROBES.z - ROBE_R), X, Y, oct(4.5, 5, 1.8), PA, { mat: C.steel }); // wall behind the start, seen from the line
  tunnel(b, seg(N.a, N.b), { hw: 7, hh: 6, c: 2.2, floor: M.grate, low: C.mint, side: C.white, high: C.mint, ceil: C.white, strip: { mat: C.milk, every: 5, on: 2 }, floorStrip: { mat: M.aqua, every: 5, on: 1 }, rib: { mat: C.copper, every: 8, depth: 0.45, width: 0.6 }, pipes: [{ a: -4.4, b: 5.3, r: 0.3, mat: C.copper }, { a: 4.4, b: 5.3, r: 0.3, mat: C.copper }] });
  zone(Z.spin, 'Spinning', RUN.pts[Math.round((N.b + N.c) / 2)], 1.1, 2.08, 'belt', 'tube', [Z.rinse, Z.dryer], { mood: 'fight' });
  sweep(b, seg(N.b, N.c), PB, (k, i) => (i % 14 < 2 ? C.copper : i % 14 === 8 ? (k % 2 ? C.pink : M.dark) : k % 4 === 1 && i % 3 === 0 ? C.pink : C.steel), { flat: false });
  zone(Z.dryer, 'Drying', RUN.pts[Math.round((N.c + N.d) / 2)], 1.05, 1.92, 'belt', 'tube', [Z.spin, Z.mangle], { mood: 'fight', dust: 0.03 });
  tunnel(b, seg(N.c, N.d), { hw: 7.4, hh: 7.4, c: 3, floor: M.dark, low: C.copper, side: C.drum, high: C.copper, ceil: C.coral, strip: { mat: C.furnace, every: 4, on: 1 }, floorStrip: { mat: C.furnace, every: 4, on: 2 }, rib: { mat: C.copper, every: 7, depth: 0.5, width: 0.7 } });
  zone(Z.mangle, 'Pressing line', RUN.pts[Math.round((N.d + N.e) / 2)], 1.1, 3.84, 'belt', 'tube', [Z.dryer, Z.lines], { mood: 'fight' });
  tunnel(b, seg(N.d, N.e), { hw: 9.4, hh: 6, c: 2, floor: M.rubber, low: M.hazard, side: C.enamel, high: C.enamel, ceil: C.steel, strip: { mat: C.peach, every: 4, on: 1 }, rib: { mat: C.steel, every: 6, depth: 0.5, width: 0.9 }, pipes: [{ a: -6.8, b: 5.3, r: 0.35, mat: C.copper }, { a: 6.8, b: 5.3, r: 0.35, mat: C.coral }] });
  zone(Z.lines, 'Drying lines', RUN.pts[Math.round((N.e + N.end) / 2)], 1, 1.76, 'wind', 'tube', [Z.mangle, Z.out], { mood: 'fight' });
  tunnel(b, seg(N.e, N.end), { hw: 8, hh: 7.5, c: 2.6, floor: M.parquet, low: M.wood, side: C.white, high: C.enamel, ceil: C.enamel, strip: { mat: C.milk, every: 3, on: 2 }, rib: { mat: M.wood, every: 9, depth: 0.4, width: 0.5 } });
  // flywheels with their belts along the walls: they make the speed visible
  const wheels = (z: number, s0: number, s1: number, step: number, hw: number, rim: number) => { b.zone = z; for (let s = s0, i = 0; s < s1; s += step, i++) for (const k of [-1, 1]) {
    const at = [0, 6.5].map((d, j) => { const w = wayAt(s + d + (k > 0 ? step / 2 : 0)), r = j ? 0.95 : 1.75, p = w.p.clone().addS(w.r, k * (hw + 0.02)).addS(w.u, j ? 1.1 : -0.6); return { p, r, n: scale(w.r, -k), t: w.t, u: w.u }; });
    for (const { p, r, n, t } of at) { b.push(p, Quat.basis(cross(n, t), n, t)); b.lathe(v3(), [[r, 0.05], [r, 0.42], [r - 0.28, 0.42], [r - 0.28, 0.05]], 20, [rim, rim, M.dark], { collide: false, dens: 1.2 }); b.lathe(v3(), [[0.34, 0], [0.34, 0.5], [0.02, 0.55]], 12, M.brass, { collide: false, dens: 1.2 }); for (let q = 0; q < 5; q++) { const a = (q / 5) * TAU + i; b.box(v3(Math.sin(a) * r * 0.5, 0.2, Math.cos(a) * r * 0.5), v3(0.09, 0.07, r * 0.42), rim, { q: Quat.axis(0, 1, 0, a), collide: false, faces: 'xXY', dens: 1 }); } b.pop(); }
    const [A, B] = at; for (const v of [-1, 1]) { const a = A.p.clone().addS(A.u, v * A.r).addS(A.n, 0.24), c = B.p.clone().addS(B.u, v * B.r).addS(B.n, 0.24), d = sub(c, a), l = d.len(); b.box(add(a, scale(d, 0.5)), v3(0.13, 0.03, l / 2), M.rubber, { q: Quat.look(d.mul(1 / l), A.u), collide: false, dens: 1 }); }
  } };
  wheels(Z.mangle, RUN.s[N.d] + 16, RUN.s[N.e] - 16, 26, 9.4, C.coral); wheels(Z.rinse, RUN.s[N.a] + 24, RUN.s[N.b] - 18, 44, 7, C.copper);
  b.zone = Z.spin; join(N.b, PA, PB, C.copper); b.zone = Z.dryer; join(N.c, PB, PC, C.copper); b.zone = Z.mangle; join(N.d, PC, PD, C.copper); b.zone = Z.lines; join(N.e, PD, PE, C.copper);
  b.density = 3.4;

  /* ------------------------------------------------------------ way out */
  zone(Z.out, 'Dispatch', v3(END.x - 26, 4, END.z), 1.05, 3.52, 'freezer', 'hall', [Z.lines]);
  {
    const r = { x0: END.x - 52, x1: END.x, y0: -14, y1: 22, z0: END.z - 22, z1: END.z + 22 };
    room(b, r, tiled, M.checker, M.dark, { e: [hole(END.z, END.y, { hw: 8, hh: 7.5, c: 2.6 })], w: [hole(END.z, -4, lift)] });
    b.frame(v3(r.x1, END.y, END.z), nX, 8, 7.5, 2.6, 0.8, 0.7, C.copper); b.frame(v3(r.x0, -4, END.z), X, 5, 5, 2, 0.7, 0.6, C.copper);
    hill(v3(END.x - 34, -14, END.z - 12), 9, 8, 8); hill(v3(END.x - 30, -14, END.z + 13), 8, 7, 6.5); hill(v3(END.x - 44, -14, END.z + 17), 5, 4, 4); hill(v3(END.x - 8, -14, END.z - 16), 6, 5, 4.4);
    for (const x of [-10, -26, -42]) for (const z of [-13, 0, 13]) box(v3(END.x + x, 21.7, END.z + z), v3(0, -1, 0), X, 3, 0.6, x === -42 ? M.cool : C.milk);
    for (const x of [-18, -34]) beam(v3(END.x + x, 20.6, r.z0), v3(END.x + x, 20.6, r.z1), 0.9, 0.5, C.steel, 'xXy');
    const e = lineFlat([v3(r.x0, -4, END.z), v3(r.x0 - 34, -4, END.z)], nX, nX); tunnel(b, e, { ...lift, floor: M.checker, low: C.steel, side: C.white, high: C.white, ceil: C.white, strip: { mat: M.cool, every: 3, on: 1 }, rib: { mat: C.steel, every: 4, depth: 0.35, width: 0.5 } }); cap(v3(r.x0 - 34, -4, END.z), nX, oct(5, 5, 2), C.steel);
    for (const s of [-1, 1]) b.box(v3(r.x0 - 33.7, -4.4, END.z + s * 1.75), v3(0.25, 3.6, 1.65), M.dark, { faces: 'XyYzZ' });
  }
  b.pack();

  /* ------------------------------------------------------------ everything that moves */
  for (let i = 0; i < 8; i++) { const r = railAt((i / 8) * TAU); thing('sack' + i, v3(r.x, r.y - 2.3, r.z), { r: 1.35 }, 'sack' + (i % 3), { solid: true, hp: 30 }); }
  for (let i = 0; i < 6; i++) thing('bin' + i, v3(-31 + i * 10.4, -5.95, -3), { h: v3(1.5, 1.05, 1.5) }, 'bin' + (i % 2), { solid: true, hp: 44 });
  for (const m of WASHERS) {
    const d = v3(m.side, 0, 0), q = Quat.look(d), at = atDrum(m, 0);
    thing('start_' + m.id, add(at, q.rot(v3(9.2, 12, 0.75))), { r: 1.15 }, 'start', { q, glow: 1 });
    for (let j = 0; j < 3; j++) { const a = (j / 3) * TAU; thing(`lift_${m.id}_${j}`, atDrum(m, 8.6).add(v3(0, -Math.cos(a) * 8.6, -Math.sin(a) * 8.6)), { h: v3(6.6, 1.1, 0.8) }, 'lifter', { q: Quat.axis(1, 0, 0, a) }); }
  }
  // washing that tumbles in the drums, water in those with a glass door, bathrobes on their way through the belt tunnel
  const built = (m: string) => (isProp(m) ? m : undefined); // not drawn as long as the furniture file lacks it
  const wash: [string, number, RGB][] = [['rag', 4.6, [1.2, 1.2, 1.2]], ['ragB', 5, [1.15, 0.62, 0.56]], ['robeFlat', 2.9, [1.1, 1.1, 1.1]], ['rag', 4, [0.42, 0.95, 0.88]], ['ragB', 5.4, [1.2, 1.2, 1.2]], ['rag', 4.8, [1.2, 0.85, 0.3]], ['robeFlat', 3, [1.1, 0.75, 0.7]], ['ragB', 4.4, [1.2, 1.2, 1.2]]];
  for (const m of WASHERS) { wash.forEach(([model, k, tint], j) => thing(`load_${m.id}_${j}`, atDrum(m, 3 + ((j * 5) % 11)).add(v3(0, -8, (j - 3.5) * 1.1)), { r: 1.4 }, built(model), { scale: k, tint })); if (!m.open) thing('suds_' + m.id, atDrum(m, 8.4), { r: 9 }, 'suds', { tint: [3.4, 3.5, 3.6] }); }
  for (let i = 0; i < 44; i++) thing('robe' + i, v3(0, -200, 0), { r: 0.7 }, built('robeHook'), { scale: 1.75, tint: ([[1.1, 1.1, 1.1], [1.1, 1.1, 1.1], [1.1, 0.82, 0.76], [0.8, 1.05, 0.94]] as RGB[])[(i * 7) % 4], visible: false });
  thing('gauge0', v3(BOIL.x, 5.6, BOIL.z - BOIL_R + 0.05), { r: 2.2 }, 'gauge', { q: Quat.look(nZ) }); thing('needle0', v3(BOIL.x, 5.6, BOIL.z - BOIL_R + 0.32), { r: 1 }, 'needle', { q: Quat.look(nZ) });
  PRESSES.forEach((p, i) => thing('platen' + i, v3(p.x, 2.3, p.z), { h: v3(10.5, 1.15, 4.8) }, 'platen', { solid: true, glow: 0.3 })); PRESSES.forEach((p, i) => thing('rod' + i, v3(p.x, 3.4, p.z), { r: 1.3 }, 'rod'));
  thing('valve', VALVE, { r: 1.5 }, 'valve', { solid: true, q: Quat.look(nX), glow: 0.6 });
  thing('kite0', add(NODES.in, v3(-1.9, -3.9, 2.2)), { r: 0.6 }, 'kite', { q: Quat.look(nZ) }); thing('kite1', add(NODES.in, v3(1.9, -3.9, 2.2)), { r: 0.6 }, 'kite', { q: Quat.look(nZ) });
  HAZ.forEach((h, i) => {
    const w = wayAt(h.s), q = Quat.look(w.t, w.u);
    if (h.kind === 'brush') for (const k of [-1, 1]) thing(`haz${i}_${k < 0 ? 0 : 1}`, w.p.clone().addS(w.r, h.k + k * 5.7), { r: 1.9 }, 'brush' + (i % 3), { q });
    else thing('haz' + i, w.p.clone(), { r: h.kind === 'paddle' ? 8.6 : 2.3 }, h.kind === 'sheet' ? 'sheet' + (i % 4) : h.kind, { q, glow: h.kind === 'iron' ? 0.5 : 0 });
  });
  thing('heap', add(BASKET, v3(0, UP, 0)), { r: 4 }, 'robeHeap');
  thing('foam', RUN.pts[0].clone(), { r: 1 }, 'foam', { visible: false });
  dispatchThings(thing, built('robeHook')); sockThings(thing);
  for (let i = 0; i < 48; i++) thing('towel' + i, v3(0, -200, 0), { h: v3(0.02, 0.02, 0.02) }, 'towel' + (i % 4), { visible: false });

  /* ------------------------------------------------------------ live lamps, steam, noises */
  const lamp = (id: string, p: V3, color: RGB, power: number, range: number, o: object = {}) => lamps.push({ id, p, color, power, range, ...o });
  const steam = (id: string, p: V3, d: V3, o: object = {}) => emitters.push({ id, kind: 'steam', p, d, ...o });
  const warm: RGB = [1, 0.68, 0.4], fire: RGB = [1, 0.42, 0.14], pale: RGB = [1, 0.9, 0.76];
  lamp('gate', v3(0, 2.4, SORT.z0 + 3), warm, 5, 11); lamp('sock', v3(-50, -7, 12), warm, 4, 12); lamp('lift', v3(0, 2, 58), warm, 4, 10);
  for (const m of WASHERS) if (m.open) lamp('drum_' + m.id, atDrum(m, 9), m.id === 'R3' ? fire : warm, 2, 12);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + 0.4; lamp('fire' + k, v3(BOIL.x + Math.sin(a) * 11.5, -19.5, BOIL.z + Math.cos(a) * 11.5), fire, 7, 12, { flicker: 0.45 }); }
  lamp('st_hatch', v3(BOIL.x, 0.6, NODES.in.z + 3), warm, 4, 9, { on: true }); PRESSES.forEach((p, i) => lamp('st_press' + i, v3(p.x, p.table + 3, p.z), fire, 4, 11, { on: false }));
  // lamps with a visible cone of light: they hang where the baked shades are
  const cone = (id: string, p: V3, color: RGB, power: number, range: number, angle: number, beam: number, o: object = {}) => lamp(id, p, color, power, range, { spot: v3(0, -1, 0), angle, beam, ...o });
  ([[-10, 20], [12, 6], [-4, -20], [14, -22]] as const).forEach(([x, z], i) => cone('hang' + i, v3(x, 5.6, z), pale, 16, 23, 40, 0.42, { cast: i < 2 }));
  for (let k = 0; k < 4; k++) for (const s of [-1, 1]) cone(`shelf${k}${s}`, v3(s * 24, 15.1, WASH.z1 - 13.5 - 27 * k), warm, 7, 11, 46, 0.3);
  for (const z of [-116.6, -157]) cone('aisle' + z, v3(0, 18.8, z), pale, 26, 43, 26, 0.34, { cast: true });
  cone('press0', v3(3.5, 11.9, -217.5), pale, 18, 33, 32, 0.4, { cast: true }); cone('press1', v3(-3.5, 11.9, -234.5), pale, 18, 33, 32, 0.4, { cast: true });
  cone('basket', v3(ROBES.x, 14.2, ROBES.z), pale, 34, 33, 17, 0.6, { cast: true }); for (const s of [-1, 1]) lamp('read' + s, v3(s * 9.5, -14.5, ROBES.z + 7), warm, 4, 9);
  [2.5, 12, 21.5].forEach((z, i) => cone('shade' + i, v3(-50, -5.3, z), warm, 9, 11, 50, 0.5, { cast: i === 1 }));
  cone('bench', v3(-51, -0.9, -143.5), pale, 10, 15, 42, 0.4, { cast: true }); cone('stoker', v3(BOIL.x + Math.sin(5.5) * 19, -10, BOIL.z + Math.cos(5.5) * 19), warm, 11, 13, 40, 0.5, { cast: true });
  for (const z of [-13, 13]) cone('yard' + z, v3(END.x - 26, 21, END.z + z), [0.8, 0.92, 1], 24, 36, 28, 0.4, { cast: true });
  for (const [i, z] of [-89.5, -116.5, -143.5, -170.5].entries()) steam('cap' + i, v3((i % 2 ? 1 : -1) * 21, WASH.top + 3.5, z - 5), v3(0, 1, 0), { rate: 2.4, size: 0.9 });
  for (const m of WASHERS) emitters.push({ id: 'bub_' + m.id, kind: 'bubbles', p: atDrum(m, m.open ? 1 : -1.6).add(v3(0, -4, 0)), d: v3(-m.side * 0.7, 1, 0), rate: 14, on: false });
  steam('board0', v3(-1, SORT.y0 + 1.8, 13), v3(0, 1, 0), { rate: 2, size: 0.5 }); steam('board1', v3(4, SORT.y0 + 1.8, 17), v3(0, 1, 0), { rate: 2, size: 0.5 }); steam('hop', v3(5, 0.3, -3), v3(0, -1, 0), { rate: 3, size: 0.8 });
  steam('leak1', v3(46, -5, -145.5), v3(0.2, -0.4, 1), { rate: 5, size: 0.8 }); steam('leak2', v3(BOIL.x - 12, 4, BOIL.z + 14), v3(0, -1, 0.3), { rate: 5, size: 1.1 });
  steam('vent0', v3(BOIL.x + 3.6, -1, BOIL.z), v3(0.3, 1, 0), { rate: 6, size: 1.6 });
  for (const s of [-1, 1]) for (const k of [0, 2]) steam(`st${s}${k}`, v3(s * 21, -8 + 17.6, WASHERS[k * 2].c.z - 5), v3(-s * 0.5, 1, 0), { rate: 7, size: 1.4, on: false });
  PRESSES.forEach((p, i) => steam('stp' + i, v3(p.x + 2.2, 8.9, p.z), v3(0.6, 0.5, 0.6), { rate: 6, size: 1.2, on: false })); steam('st_door', v3(5.6, 0.5, WASH.z0 + 1), v3(-1, -0.6, 0.5), { rate: 8, size: 1, on: false });
  for (const k of [0.12, 0.42, 0.75]) { const w = wayAt(k * RUN.s[CUT.b]); emitters.push({ kind: 'drip', p: w.p.clone().addS(w.u, 5.4), d: v3(0, -1, 0), rate: 9 }); }
  emitters.push({ kind: 'dust', p: v3(0, 0, ROBES.z), d: v3(0, -1, 0), rate: 3, size: 1 }, { kind: 'bubbles', p: v3(-8, -20, -103.5), d: v3(0, 1, 0), rate: 4 });
  const hums = [{ what: 'conveyor', p: v3(0, -7, -3) }, { what: 'washer', p: v3(-24, -8, -89.5) }, { what: 'washer', p: v3(24, -8, -116.5) }, { what: 'washer', p: v3(24, -8, -170.5) }, { what: 'boiler', p: v3(BOIL.x, -14, BOIL.z) }, { what: 'steam-pipe', p: v3(46, -5, -143.5) }, { what: 'clothesline', p: v3(0, 2, ROBES.z) }, ...[0.08, 0.17, 0.27, 0.36, 0.46, 0.56, 0.68, 0.8, 0.93].map((k, i) => ({ what: ['rinse', 'rinse', 'spin', 'spin', 'dryer', 'dryer', 'mangle', 'mangle', 'clothesline'][i], p: wayAt(RUN.len * k).p }))];

  /* ------------------------------------------------------------ machines, boxes, hiding places */
  const door = (id: string, name: string, c: V3, axis: V3, h: { hw: number; hh: number }, mode: 'staff' | 'locked' | 'auto', inside?: number) => ({ id, name, c, q: Quat.look(axis), hw: h.hw, hh: h.hh, mode, inside });
  const bells = (guard: string, ...p: [number, number, number][]): SpawnDef[] => p.map(([x, y, z]) => ({ kind: 'bellhop', p: v3(x, y, z), guard })), porters = (guard: string, ...p: [number, number, number][]): SpawnDef[] => p.map(([x, y, z]) => ({ kind: 'porter', p: v3(x, y, z), guard }));
  const groups: Record<string, SpawnDef[]> = {
    gate: porters('gate', [-10.5, -5, -22], [10.5, -5, -22]),
    bells1: bells('gate', [-6, 1.6, -28], [-2, 0.6, -29], [2, 0.6, -29], [6, 1.6, -28]),
    wash: [...porters('press', [0, 1, -168]), ...bells('press', [-8, -4, -172], [-4, 3, -176], [0, -8, -176], [4, 3, -176], [8, -4, -172])],
    boiler: porters('press', [70, -10, -134], [98, -6, -136]),
    wash2: [...bells('press', [-20, -8, -89.5], [20, -8, -116.5], [-20, -8, -143.5], [-20, -8, -170.5], [20, -5, -143.5], [-20, -5, -170.5]), ...porters('press', [5, -4, -176])],
    press: [...porters('robes', [-13, 6, -250], [13, -2, -251]), ...bells('robes', [-8, 4, -254], [-3, 6, -254], [3, 6, -254], [8, 4, -254], [0, 9, -252])],
  };
  const box3 = (x: number, y: number, z: number, yaw: number, drop: 'ammo' | 'hound' | 'shield' | 'energy', k = 1) => ({ c: v3(x, y + 0.95 * k, z), h: v3(1.25 * k, 0.95 * k, 0.95 * k), q: Quat.axis(0, 1, 0, yaw), drop });
  const pick = (kind: 'ammo' | 'hound' | 'shield' | 'energy' | 'kite', ...p: [number, number, number][]) => p.map(([x, y, z]) => ({ kind, p: v3(x, y, z) }));
  const ways = [CUT.b, CUT.c, CUT.d, CUT.e].map((i) => RUN.s[i] + 14), rings = [34, ...ways].map((s) => { const w = wayAt(s); return { c: w.p, d: w.t, r: 4.6 }; });
  return {
    name: 'The Laundry', b, zones, sun: v3(0, -1, 0), sky: [0, 0, 0], signs: [...LSIGNS],
    paths: { run: RUN, gate: gateway, belt: around },
    start: { p: v3(0, 0, 58), q: new Quat() }, exit: { c: v3(END.x - 78, -4, END.z), r: 6 },
    navSeeds: [v3(0, 0, 48), v3(4, 2, 6), v3(0, 0, -128), v3(24, 12, -128), v3(-51, -8, -143.5), v3(68, 0, -128), v3(0, 4, -226), v3(8, -4, -280), v3(-48, -8, 12), v3(END.x - 26, 4, END.z)],
    navPaths: [lineFlat([v3(0, 0, 64), v3(0, 0, SORT.z1)], nZ, nZ), gateway, around, new Path([v3(31, -8, -143.5), v3(46, -8, -143.5), v3(BOIL.x - BOIL_R, -6, -143.5)], X, X, 2.4), new Path([v3(-31, -8, -143.5), v3(-41, -8, -143.5)], nX, nX, 2), new Path([v3(0, -6, WASH.z0), v3(0, -6, HALL.z1)], nZ, nZ, 2), new Path([v3(0, -8, HALL.z0), v3(0, -7, ROBES.z + ROBE_R)], nZ, nZ, 2), RUN, new Path([v3(-32, -11.6, 12), v3(-38, -11.6, 12)], nX, nX, 2), new Path([v3(END.x - 52, -4, END.z), v3(END.x - 84, -4, END.z)], nX, nX, 2), ...WASHERS.filter((m) => m.open).map((m) => new Path([v3(m.side * 11, -8, m.c.z), v3(m.side * 30.5, -8, m.c.z)], v3(m.side, 0, 0), v3(m.side, 0, 0), 2))],
    doors: [
      door('gate', 'Linen gate', v3(0, -2.1, SORT.z0 - 1.6), nZ, { hw: 6, hh: 5.5 }, 'locked'), door('press', 'Pressing, main door', v3(0, -6, WASH.z0 - 1.6), nZ, press, 'locked'), door('robes', 'Drying room', v3(0, -7.95, HALL.z0 - 1.6), nZ, robeDoor, 'locked'),
      door('line', 'Linen line', RUN.at(3).p, nZ, { hw: 7, hh: 6 }, 'locked'), door('stop', 'Dispatch, inner door', v3(END.x - 0.6, END.y, END.z), nX, { hw: 8, hh: 7.5 }, 'auto'), door('out', 'Dispatch lift', v3(END.x - 53.6, -4, END.z), nX, lift, 'auto'),
    ],
    things, props: props(loose, hooks), lamps, emitters, groups,
    currents: [Z.rinse, Z.spin, Z.dryer, Z.mangle, Z.lines].map((z) => ({ path: 'run', r: 12, speed: 20, zone: z })),
    boosts: rings, hums,
    pickups: [
      ...pick('ammo', [-14, 2, 12], [12, 3, -12], [13, 7, -17], [44, 9.5, -38], [0, -4, -52], [-12, -14, -96], [12, 4, -112], [-24, -8, -92], [24, -8, -140], [0, 8, -150], [-52, -7, -136], [70, 2, -150], [100, -9, -151], [-14, -4, -200], [14, 2, -222], [14, 8, -235], [-10, -2, -284]),
      ...pick('hound', [18, -3, -18], [-16, 6, -8], [24, 12, -84], [-23, -8, -147], [84, 6, -158], [-47, -6, -148], [14, -4, -238], [10, -2, -290]),
      ...pick('shield', [-24, 0, 24], [8, -13, -150], [-22, -8, -89.5], [-24, -4, -174], [58, -6.5, -143.5], [102, 2, -146], [-51, -6, -150], [15, 6, -198], [-13, 2, -246], [0, 0, -276], [END.x - 24, 2, END.z]),
      ...pick('kite', [78, -1, -155], [90, -1, -155]), ...ways.map((s, i) => ({ kind: (['shield', 'ammo', 'shield', 'ammo'] as const)[i], p: wayAt(s + 9).p })),
    ],
    crates: [
      box3(10, -16, -8, 0.3, 'ammo'), box3(12.6, -16, -9.4, 1.2, 'shield'), box3(11.2, -14.1, -8.6, 0.7, 'hound', 0.8), box3(-10, -16, 24, 0.2, 'ammo'), box3(-7.3, -16, 26, -0.5, 'ammo'),
      box3(-11.5, WASH.y0, -112, 0.1, 'ammo'), box3(-11.5, WASH.y0, -109, -0.2, 'hound'), box3(-11.6, WASH.y0 + 1.9, -110.5, 0.5, 'shield', 0.85), box3(11.5, WASH.y0, -150, 0.3, 'ammo'), box3(11, WASH.y0, -153, 1.4, 'ammo'),
      box3(66, -22, -132, 0.4, 'ammo'), box3(68.5, -22, -130, 1, 'shield'), box3(-46, -15, -136, 0.2, 'hound'), box3(-46, -15, -139, 0.9, 'ammo'), box3(13, HALL.y0, -213, 0.2, 'ammo'), box3(-14, HALL.y0, -249, 1.1, 'shield'), box3(-57, -16, 22.5, 0, 'ammo'),
    ],
    rooms: { sorting: { c: v3(0, 0, 0), r: 40 }, wash: { c: v3(0, -4, -130), r: 60 }, boiler: { c: BOIL, r: 24 }, press: { c: v3(0, -3, -226), r: 36 }, robes: { c: ROBES, r: 17 }, out: { c: v3(END.x - 26, 2, END.z), r: 30 } },
    workshop: { p: v3(-51, -8.8, -143.5), q: Quat.look(X) },
    tags: [
      v3(5, 14.4, 7), v3(28.6, -13.4, -3), v3(-60.2, -14.6, 26.6), v3(-29.6, 13.4, -103), v3(-29.8, -14.4, -86), v3(28.6, 12, -150), v3(-44, -10.4, -132.9), v3(BOIL.x + 14.5, -20.4, BOIL.z + 15.5), v3(-10.6, -17.6, -209), v3(0, -16.4, ROBES.z - 10.5), v3(END.x - 50, -12.4, END.z + 20),
    ],
  };
}
const mirror = (p: Prof): Prof => p.map(([x, y]): [number, number] => [-x, y]).reverse();
/** Common opening of two outlines around the same middle. */
function shrink(a: Prof, c: Prof): Prof { const n = 48, o: Prof = []; const cross2 = (p: Prof, t: number) => { const dx = Math.cos(t), dy = Math.sin(t); let best = 1e9; for (let i = 0; i < p.length; i++) { const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length], ex = bx - ax, ey = by - ay, d = dx * ey - dy * ex; if (Math.abs(d) < 1e-12) continue; const k = (ax * ey - ay * ex) / d, s = (ax * dy - ay * dx) / d; if (k > 0 && s > -1e-9 && s < 1 + 1e-9) best = Math.min(best, k); } return best; }; const A = [...a, ...c].map(([x, y]) => Math.atan2(y, x)); for (let i = 0; i < n; i++) A.push((i / n) * TAU - Math.PI); A.sort((x, y) => x - y); let last = -9; for (const t of A) { if (t - last < 1e-5) continue; last = t; const r = Math.min(cross2(a, t), cross2(c, t)); o.push([Math.cos(t) * r, Math.sin(t) * r]); } return o; }

export const chapter: Chapter = { id: 'laundry', no: 3, title: 'The Laundry', place: 'Hotel laundry', build, script: (w) => new LaundryScript(w) };
