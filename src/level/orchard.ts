import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { LevelBuilder, Opt, Path, TunnelStyle, oct, tunnel } from './builder';
import type { Chapter } from './chapter';
import { M, SIGNS } from './materials';
import { Decor } from './orchard-decor';
import { HUMS, TAGS, WORKSHOP, emitters, furniture, lamps } from './orchard-furniture';
import { CLAY, COPPER, DAY, DRAWERS, DUSK, BRIGHT, EVE, EVE2, GRAVEL, GROW, HEDGE, HEDGE2, IRON, LANTERN, LAWN, LAWN2, LEAF, MINT, PALE, SOIL, SUN, VISTA, WET, WHITE } from './orchard-mats';
import { CLAPPER, CREST, RAIL, SHIRT, SHIRT_GOLD, crestPieces, shirtPieces } from './orchard-crest';
import { POND, fruit } from './orchard-fruit';
import { JUICE, MEETING, juiceHall } from './orchard-juice';
import { weatherEmitters, weatherLamps, weatherThings } from './orchard-weather';
import { seedThings } from './orchard-seeds';
import { OrchardScript } from './orchard-script';
import type { DoorDef, LevelDef, SpawnDef, ThingDef } from './types';

const TAU = Math.PI * 2, P = Math.PI;
export const Z = { shed: 0, terraces: 1, walk: 2, pumps: 3, dome: 4, library: 5, nursery: 6, sluice: 7, duct: 8, juice: 9, chute: 10, gnomes: 11 } as const;

const signs = ['PLEASE DO NOT FEED THE HEDGES', 'BREAKFAST GROWS HERE', 'SEED LIBRARY', 'RETURN WHAT YOU BORROW', 'DOOR KEPT SHUT FOR THE HUMIDITY', 'IRRIGATION', 'NURSERY: NO LOUD ENGINES', 'LAUNDRY', 'AIR DUCT', 'HEDGE WALK', 'JUICE HALL', 'CREST DOME', 'BREAKFAST JUICE, PRESSED DAILY', 'EMPTIES', 'GNOMES ONLY'];
const X = v3(1, 0, 0), Y = v3(0, 1, 0), nX = v3(-1, 0, 0), nZ = v3(0, 0, -1), pZ = v3(0, 0, 1);

/** Height of the water in the canals. */
export const WY = POND;

interface Hole { at: number; y: number; hw: number; hh: number; c: number }
type Walls = Partial<Record<'n' | 's' | 'e' | 'w', Hole[]>>;

function build(): LevelDef {
  const b = new LevelBuilder(), rng = new Rng(2), zones: LevelDef['zones'] = [], doors: DoorDef[] = [], things: ThingDef[] = [], navPaths: Path[] = [], paths: Record<string, Path> = {};

  /* ------------------------------------------------------------ helpers */
  /** wall with any number of openings side by side, cut into pieces of at most 10 m */
  const wallH = (o: V3, u: V3, w: number, y0: number, y1: number, holes: Hole[], opt: Opt) => {
    const hs = holes.slice().sort((a, c) => a.at - c.at), cuts = [0]; for (const h of hs) { const l = Math.max(cuts[cuts.length - 1], h.at - h.hw - 1.2), r = Math.min(w, h.at + h.hw + 1.2); if (l > cuts[cuts.length - 1]) cuts.push(l); cuts.push(r); } if (cuts[cuts.length - 1] < w) cuts.push(w);
    for (let i = 0; i < cuts.length - 1; i++) {
      const a = cuts[i], e = cuts[i + 1], h = hs.find((q) => q.at > a && q.at < e);
      if (h) { b.wall(add(scale(u, a), v3(o.x, y0, o.z)), u, Y, e - a, y1 - y0, { u: h.at - a, v: h.y - y0, hw: h.hw, hh: h.hh, c: h.c }, opt); continue; }
      const n = Math.max(1, Math.ceil((e - a) / 10)); for (let k = 0; k < n; k++) b.wall(add(scale(u, a + ((e - a) * k) / n), v3(o.x, y0, o.z)), u, Y, (e - a) / n, y1 - y0, null, opt);
    }
  };
  const floor = (x0: number, x1: number, z0: number, z1: number, y: number, mat: number, opt: Opt = {}, cell = 10) => { const nx = Math.max(1, Math.ceil((x1 - x0) / cell)), nz = Math.max(1, Math.ceil((z1 - z0) / cell)), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz; for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) b.wall(v3(x0 + i * dx, y, z0 + (k + 1) * dz), X, nZ, dx, dz, null, { ...opt, mat }); };
  const ceil = (x0: number, x1: number, z0: number, z1: number, y: number, mat: number, opt: Opt = {}) => { const nx = Math.max(1, Math.ceil((x1 - x0) / 10)), nz = Math.max(1, Math.ceil((z1 - z0) / 10)), dx = (x1 - x0) / nx, dz = (z1 - z0) / nz; for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) b.wall(v3(x0 + i * dx, y, z0 + k * dz), X, pZ, dx, dz, null, { ...opt, mat }); };
  /** upright strip along z at x, facing dir (1 = towards +x) */
  const riser = (x: number, dir: number, z0: number, z1: number, y0: number, y1: number, mat: number) => { const n = Math.max(1, Math.ceil((z1 - z0) / 8)), d = (z1 - z0) / n; for (let k = 0; k < n; k++) dir > 0 ? b.wall(v3(x, y0, z0 + (k + 1) * d), nZ, Y, d, y1 - y0, null, { mat }) : b.wall(v3(x, y0, z0 + k * d), pZ, Y, d, y1 - y0, null, { mat }); };
  /** box room. holes: at = x for n and s, z for e and w */
  const room = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: { floor?: number; wall: number; ceil?: number }, h: Walls = {}) => {
    const map = (l: Hole[] | undefined, f: (a: number) => number) => (l ?? []).map((q) => ({ ...q, at: f(q.at) }));
    wallH(v3(x0, 0, z0), X, x1 - x0, y0, y1, map(h.n, (a) => a - x0), { mat: m.wall }); wallH(v3(x1, 0, z1), nX, x1 - x0, y0, y1, map(h.s, (a) => x1 - a), { mat: m.wall });
    wallH(v3(x1, 0, z0), pZ, z1 - z0, y0, y1, map(h.e, (a) => a - z0), { mat: m.wall }); wallH(v3(x0, 0, z1), nZ, z1 - z0, y0, y1, map(h.w, (a) => z1 - a), { mat: m.wall });
    if (m.floor !== undefined) floor(x0, x1, z0, z1, y0, m.floor); if (m.ceil !== undefined) ceil(x0, x1, z0, z1, y1, m.ceil);
  };
  /** wall k of a room with n sides: outward direction and tangent, left to right seen from inside */
  const side = (k: number, n: number) => { const a = (k * TAU) / n, d = v3(Math.sin(a), 0, Math.cos(a)); return { d, u: cross(Y, d).mul(-1) }; };
  const round = (c: V3, n: number, R: number, y0: number, y1: number, mat: number, holes: Record<number, Omit<Hole, 'at'>>, frame = M.wood) => {
    const S = 2 * R * Math.tan(P / n);
    for (let k = 0; k < n; k++) {
      const { d, u } = side(k, n), o = add(c, scale(d, R)).addS(u, -S / 2), h = holes[k]; o.y = y0;
      b.wall(o, u, Y, S, y1 - y0, h ? { u: S / 2, v: h.y - y0, hw: h.hw, hh: h.hh, c: h.c } : null, { mat });
      if (h) b.frame(v3(c.x + d.x * R, h.y, c.z + d.z * R), scale(d, -1), h.hw, h.hh, h.c, 0.45, 0.5, frame);
    }
  };
  const disc = (c: V3, r: number, y: number, mat: number, up = true, seg = 32, r0 = 0.05, opt: Opt = {}) => b.lathe(v3(c.x, 0, c.z), up ? [[r, y], [r0, y]] : [[r0, y], [r, y]], seg, mat, { ...opt, flat: true });
  /** bunches of leaves on a surface with normal n */
  /** out: the side that has to face the light */
  const leaf = (p: V3, dir: V3, s: number, out?: V3) => { const sd = cross(dir, rng.dir()).norm().mul(s * 0.5); if (out && cross(sd, dir).dot(out) < 0) sd.mul(-1); const tip = add(p, scale(dir, s)); b.quad(sub(p, sd), add(p, sd), add(tip, sd), sub(tip, sd), { mat: LEAF, collide: false, occlude: false, dens: 0.8, uvScale: 1 / s }); };
  const leaves = (c: V3, r: number, n: number, up = 0.6, s0 = 0.7, s1 = 1.4) => { for (let i = 0; i < n; i++) { const a = rng.range(0, TAU), rr = r * Math.sqrt(rng.next()); leaf(add(c, v3(Math.cos(a) * rr, 0, Math.sin(a) * rr)), v3(Math.cos(a), up + rng.range(0, 0.8), Math.sin(a)).norm(), rng.range(s0, s1)); } };
  /** round bush with leaves standing out of it */
  const bush = (c: V3, r: number, n = 14, seg = 14) => {
    const pr: [number, number][] = []; for (let i = 0; i <= 7; i++) { const a = -P / 2 + (i / 7) * P; pr.push([Math.max(0.03, Math.cos(a) * r), Math.sin(a) * r]); }
    b.lathe(c, pr, seg, HEDGE); for (let i = 0; i < n; i++) { const d = rng.dir(); leaf(add(c, scale(d, r * 0.93)), add(d, scale(rng.dir(), 0.5)).norm(), rng.range(0.6, 1.1), d); }
  };
  /** ring over the top of a wall with flat sides, closes the gap to a round ceiling */
  const cornice = (c: V3, R: number, n: number, y: number, mat: number) => { const o = R / Math.cos(P / n) + 0.15; b.lathe(v3(c.x, 0, c.z), [[R - 0.4, y + 0.4], [R - 0.4, y], [o, y]], 48, mat, { flat: true }); b.lathe(v3(c.x, 0, c.z), [[o, y + 0.4], [R - 0.4, y + 0.4]], 48, mat, { flat: true }); };
  const lantern = (c: V3, r = 0.34) => { b.lathe(v3(c.x, c.y - r, c.z), [[0.02, 0], [r * 0.8, r * 0.35], [r, r], [r * 0.8, r * 1.65], [0.02, r * 2]], 8, LANTERN, { collide: false, occlude: false, light: false }); deco.shine(c, r, [70, 35, 11]); b.lathe(v3(c.x, c.y + r * 0.9, c.z), [[r * 0.75, 0], [r * 0.3, r * 0.5], [0.02, r * 0.6]], 8, M.brass, { collide: false, occlude: false }); };
  const tun = (name: string, zone: number, ctrl: V3[], d0: V3, d1: V3, st: TunnelStyle, step = 2.2) => { b.zone = zone; const p = new Path(ctrl, d0, d1, step); tunnel(b, p, st); navPaths.push(p); paths[name] = p; return p; };
  const door = (id: string, name: string, c: V3, axis: V3, hw: number, hh: number, mode: DoorDef['mode'], inside?: number) => { doors.push({ id, name, c, q: Quat.look(axis), hw, hh, mode, inside }); };
  const sign = (c: V3, axis: V3, w: number, h: number, i: number, border = IRON) => b.sign(c, axis, w, h, SIGNS.length + i, border);
  const G5 = { hw: 5, hh: 5, c: 2 }, GY = -7;

  const deco = new Decor(b, new Rng(21), leaf);

  /* ------------------------------------------------------------ potting shed */
  b.zone = Z.shed;
  zones[Z.shed] = { name: 'Potting shed', air: 'vent', echo: 'room', dust: 0.0015, probe: v3(0, 2, 66), exposure: 1.1, gain: 3.4, mood: 'calm', sees: [Z.shed, Z.terraces, Z.walk, Z.library] };
  room(-9, 9, -4, 8, 54, 78, { floor: M.parquet, wall: M.wood, ceil: M.wood }, { n: [{ at: 0, y: 2, hw: 4, hh: 4, c: 1.4 }] });
  b.frame(v3(0, 2, 54), pZ, 4, 4, 1.4, 0.5, 0.4, M.brass);
  tun('gate', Z.shed, [v3(0, 2, 54), v3(0, 2, 46)], nZ, nZ, { hw: 4, hh: 4, c: 1.4, floor: M.parquet, low: M.wood, side: WHITE, high: WHITE, ceil: WHITE });
  door('gate', 'Garden gate', v3(0, 2, 50), nZ, 4, 4, 'auto');
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) if (i !== 2 || s > 0) deco.panes(s * 9, -s, 54.5 + i * 4, 57.5 + i * 4, 0.6, 6.6);
  for (let i = 0; i <= 6; i++) { const z = 54.25 + i * 3.92; b.box(v3(0, 7.55, z), v3(9, 0.35, 0.18), M.wood, { faces: 'yzZ' }); for (const s of [-1, 1]) b.box(v3(s * 7.9, 6.7, z), v3(1.5, 0.14, 0.12), M.wood, { q: Quat.axis(0, 0, 1, s * 0.8), collide: false, dens: 2 }); }
  for (const s of [-1, 1]) { b.box(v3(s * 8.1, -1.1, 66), v3(0.9, 0.12, 9.5), M.wood, { faces: 'xXyYzZ' }); for (let i = 0; i < 6; i++) b.box(v3(s * 7.5, -2.6, 57 + i * 3.6), v3(0.12, 1.4, 0.12), M.wood, { faces: 'xXzZ', dens: 2 }); b.box(v3(s * 8.3, -3, 66), v3(0.7, 0.1, 9.5), M.wood, { faces: 'xXyYzZ' }); }
  for (const z of [60, 68]) for (const x of [-4.5, 4.5]) { b.box(v3(x, 7.6, z), v3(1.8, 0.2, 0.5), M.brass, { faces: 'xXzZy' }); b.box(v3(x, 7.36, z), v3(1.6, 0.05, 0.36), M.warm, { faces: 'y', collide: false }); }

  /* ------------------------------------------------------------ terraces */
  const H = { x: 32, z0: -50, z1: 46, y: 8, top: 28 }, POOL = v3(0, 0, -14), GZ = { z0: -19, z1: -9 };
  b.zone = Z.terraces;
  zones[Z.terraces] = { name: 'Terraces', air: 'garden', echo: 'hall', dust: 0.0012, probe: v3(10, 2, 14), exposure: 0.84, gain: 0.42, sun: { c: v3(0, 5, -2), h: v3(34, 24, 50) }, mood: 'calm', sees: [Z.shed, Z.terraces, Z.library, Z.pumps, Z.walk] };
  for (const s of [-1, 1]) {
    const pair = (a: number, c: number): [number, number] => (s > 0 ? [a, c] : [-c, -a]);
    for (const [z0, z1] of [[-2, 46], [-50, -26]]) {
      floor(...pair(5, 8.5), z0, z1, -16, GRAVEL, {}, 8); floor(...pair(8.5, 12), z0, z1, -16, LAWN, {}, 8);
      riser(s * 5, -s, z0, z1, WY - 0.1, -16, CLAY); b.box(v3(s * 5.2, -15.9, (z0 + z1) / 2), v3(0.25, 0.14, (z1 - z0) / 2), WHITE, { faces: s > 0 ? 'xXYzZ' : 'xXYzZ' });
    }
    const runs = s > 0 ? [[GZ.z1, H.z1], [H.z0, GZ.z0]] : [[H.z0, H.z1]];
    for (const [z0, z1] of runs) {
      let y = -16;
      for (const [xa, xb] of [[12, 18], [18, 25], [25, 32]]) {
        riser(s * xa, -s, z0, z1, y, y + 4, y === -16 ? CLAY : WHITE); y += 4;
        b.box(v3(s * (xa + 0.2), y + 0.16, (z0 + z1) / 2), v3(0.32, 0.18, (z1 - z0) / 2), IRON);
        floor(...pair(xa, xa + 2.6), z0, z1, y, SOIL, {}, 8); floor(...pair(xa + 2.6, xb), z0, z1, y, y === -4 ? GRAVEL : LAWN, {}, 8);
      }
    }
    // outer wall with tall iron arches
    
    for (let i = 0; i < 12; i++) {
      const za = H.z1 - i * 8, zb = za - 8, st = Math.floor(i / 3), uo: [number, number] = [((s < 0 ? i : 11 - i) % 3) / 3, ((st + (s > 0 ? 1 : 0)) % 2) * 0.5];
      if (s < 0 && (i === 4 || i === 5)) continue;
      s < 0 ? b.quad(v3(-32, -4, za), v3(-32, -4, zb), v3(-32, H.y, zb), v3(-32, H.y, za), { mat: VISTA, uvOff: uo }) : b.quad(v3(32, -4, zb), v3(32, -4, za), v3(32, H.y, za), v3(32, H.y, zb), { mat: VISTA, uvOff: uo });
    }
    if (s < 0) wallH(v3(-32, 0, 14), nZ, 16, -4, H.y, [{ at: 10, y: 0, hw: 3.6, hh: 3.8, c: 1.2 }], { mat: WHITE });
    for (let i = 0; i <= 12; i++) { const z = H.z1 - i * 8; if (s < 0 && Math.abs(z - 4) < 4.5) continue; b.box(v3(s * 31.7, 2, z), v3(0.35, 6, 0.4), IRON, { faces: 'xXzZ' }); }
    b.box(v3(s * 31.3, H.y, (H.z0 + H.z1) / 2), v3(0.7, 0.35, (H.z1 - H.z0) / 2), IRON);
  }
  // gorge to the irrigation room
  for (const [z, d] of [[GZ.z0, 1], [GZ.z1, -1]]) for (const [xa, xb, y1] of [[12, 18, -12], [18, 25, -8], [25, 32, -4]]) d > 0 ? b.wall(v3(xa, WY - 0.1, z), X, Y, xb - xa, y1 - WY + 0.1, null, { mat: CLAY }) : b.wall(v3(xb, WY - 0.1, z), nX, Y, xb - xa, y1 - WY + 0.1, null, { mat: CLAY });
  const cul = { hw: 4, hh: 4, c: 1.4 }, CY = WY + 4;
  b.wall(v3(32, WY - 0.8, GZ.z0), pZ, Y, 10, -4 - WY + 0.8, { u: 5, v: 4.8, ...cul }, { mat: CLAY });
  b.frame(v3(32, CY, -14), nX, cul.hw, cul.hh, cul.c, 0.5, 0.5, WHITE);
  // round pool with an island, canals on both sides
  b.wall(v3(-12, -16, -2), X, nZ, 24, 24, { u: 12, v: 12, hw: 11, hh: 11, c: 6.44 }, { mat: GRAVEL });
  for (let k = 0; k < 8; k++) { const q = oct(11, 11, 6.44), a = q[k], e = q[(k + 1) % 8], A = v3(a[0], WY - 0.1, -14 - a[1]), E = v3(e[0], WY - 0.1, -14 - e[1]); b.quad(E, A, v3(A.x, -16, A.z), v3(E.x, -16, E.z), { mat: CLAY }); const m = scale(add(A, E), 0.5), t = sub(E, A); b.box(v3(m.x, -15.9, m.z), v3(t.len() / 2 + 0.1, 0.14, 0.28), WHITE, { q: Quat.look(cross(t.clone().norm(), Y)) }); }
  const water = (x0: number, x1: number, z0: number, z1: number) => floor(x0, x1, z0, z1, WY, M.water, {}, 12);
  water(-5, 5, -2, 46); water(-5, 5, -50, -26); water(-11, 11, -25, -3); water(12, 32, GZ.z0, GZ.z1);
  for (const [z, d] of [[-2, 1], [-26, -1]]) d > 0 ? b.wall(v3(-5, WY - 0.1, z), X, Y, 10, 0.45, null, { mat: CLAY }) : b.wall(v3(5, WY - 0.1, z), nX, Y, 10, 0.45, null, { mat: CLAY });
  b.wall(v3(12, WY - 0.1, GZ.z1), nZ, Y, 10, 0.45, null, { mat: CLAY });
  // end walls and painted sky
  wallH(v3(H.x, 0, H.z1), nX, 64, WY - 0.6, -4, [], { mat: MINT }); wallH(v3(6, 0, H.z1), nX, 12, -4, H.y, [{ at: 6, y: 2, hw: 4, hh: 4, c: 1.4 }], { mat: WHITE });
  wallH(v3(-H.x, 0, H.z0), X, 64, WY - 0.6, -1, [{ at: 32, y: GY, ...G5 }], { mat: MINT });
  for (const [xa, xb, k] of [[-32, -19, 0], [-19, -6, 1], [6, 19, 2], [19, 32, 3]]) b.quad(v3(xb, -4, H.z1), v3(xa, -4, H.z1), v3(xa, H.y, H.z1), v3(xb, H.y, H.z1), { mat: VISTA, uvOff: [(32 - xb) / 24, 0.5 * (k > 1 ? 1 : 0)] });
  for (let k = 0; k < 6; k++) { const xa = -32 + (k * 64) / 6, xb = xa + 64 / 6; b.quad(v3(xa, -1, H.z0), v3(xb, -1, H.z0), v3(xb, H.y, H.z0), v3(xa, H.y, H.z0), { mat: VISTA, uvOff: [(xa + 32) / 24, 3 / 24] }); }
  for (const x of [-32, -19, -6.3, 6.3, 19, 32]) b.box(v3(x, 2, H.z1 - 0.2), v3(0.3, 6, 0.3), IRON, { faces: 'xXz' }); for (const x of [-32, -21.3, -10.7, 10.7, 21.3, 32]) b.box(v3(x, 3.5, H.z0 + 0.2), v3(0.3, 4.5, 0.3), IRON, { faces: 'xXZ' });
  b.box(v3(0, -1, H.z0 + 0.3), v3(32, 0.25, 0.35), IRON, { faces: 'yYZ' }); b.box(v3(0, H.y, H.z0 + 0.4), v3(32, 0.35, 0.45), IRON, { faces: 'yYZ' }); b.box(v3(0, H.y, H.z1 - 0.4), v3(32, 0.35, 0.45), IRON, { faces: 'yYz' });
  // clouds of painted board, bridges and steps
  const roof = (x: number) => H.y + 20 * Math.sqrt(Math.max(0, 1 - (x / 32) ** 2)) - 0.3;
  ([[-17, 17, 8, 11, 1], [12, 20.5, 22, 9, 2], [22, 11, -14, 10, 3], [-23, 12, -22, 8, 4], [2, 23, -20, 7, 5], [15, 18, -42, 12, 6], [-9, 14.5, 40, 8, 7]] as const).forEach(([x, y, z, w, i]) => deco.cloud(v3(x, y, z), w, roof, i));
  deco.bridge(v3(0, -15.7, 21), 6.6, 2.3); deco.bridge(v3(0, -15.7, -38), 6.6, 2.3);
  for (const s of [-1, 1]) { deco.stairs(s * 11.2, 1.6, 34, -1, -16, 4); deco.stairs(s * 17.2, 1.6, 20, -1, -12, 4); deco.stairs(s * 24.2, 1.6, 32, -1, -8, 4); deco.stairs(s * 11.2, 1.6, -45, 1, -16, 4); }
  b.frame(v3(0, 2, H.z1), nZ, 4, 4, 1.4, 0.6, 0.6, IRON); b.frame(v3(0, GY, H.z0), pZ, 5, 5, 2, 0.8, 0.8, IRON);
  const VS = 20, arch = (t: number, r = 0): [number, number] => [Math.cos(t * P) * (H.x - r), H.y + Math.sin(t * P) * (H.top - H.y - r)];
  for (const [z, u] of [[H.z1, nX], [H.z0, X]] as const) for (let i = 0; i < VS; i++) {
    const [x0, y0] = arch(i / VS), [x1, y1] = arch((i + 1) / VS), k = DAY[Math.min(7, Math.round(((y0 + y1) / 2 - H.y) / 20 * 5))], p = [v3(0, H.y, z), v3(x0, y0, z), v3(x1, y1, z)];
    u.x > 0 ? b.quad(p[0], p[1], p[2], p[0], { mat: k, light: false, occlude: false }) : b.quad(p[0], p[2], p[1], p[0], { mat: k, light: false, occlude: false });
  }
  for (let j = 0; j < 12; j++) for (let i = 0; i < VS; i++) {
    const za = H.z1 - j * 8, zb = za - 8, [x0, y0] = arch(i / VS), [x1, y1] = arch((i + 1) / VS), h = ((y0 + y1) / 2 - H.y) / (H.top - H.y);
    b.quad(v3(x0, y0, zb), v3(x0, y0, za), v3(x1, y1, za), v3(x1, y1, zb), { mat: DAY[Math.min(7, Math.floor(h * 8))], light: false, occlude: false });
  }
  for (let j = 0; j <= 12; j++) for (let i = 0; i < VS; i++) { const z = H.z1 - j * 8 + (j === 0 ? -0.2 : j === 12 ? 0.2 : 0), [x0, y0] = arch(i / VS, 0.25), [x1, y1] = arch((i + 1) / VS, 0.25); b.cyl(v3(x0, y0, z), v3(x1, y1, z), 0.26, 5, IRON, { dens: 1, collide: false }); }
  for (let i = 1; i < VS; i++) { const [x, y] = arch(i / VS, 0.12); b.cyl(v3(x, y, H.z1), v3(x, y, H.z0), 0.1, 4, IRON, { dens: 0.5, collide: false }); }
  // the artificial sun, hanging from its rail
  const sun = v3(0.16, -0.62, 0.6).norm(), SP = v3(-6, 21.5, -31);
  { const f = sub(v3(4, -6, 20), SP).norm(); b.push(SP, Quat.look(scale(f, -1)));
    b.poly(v3(0, 0, 0.35), X, Y, Array.from({ length: 28 }, (_, i) => [Math.cos((i / 28) * TAU) * 3.6, Math.sin((i / 28) * TAU) * 3.6] as [number, number]), { mat: SUN, light: false, occlude: false });
    b.pop(); b.push(SP, Quat.look(scale(f, -1)).mul(Quat.axis(1, 0, 0, P / 2)));
    b.lathe(v3(), [[3.5, 0], [4.3, 0], [4.5, 0.4], [4.1, 0.75], [3.6, 0.5]], 32, M.brass, { occlude: false }); b.lathe(v3(), [[0.1, -1.6], [2.4, -1.3], [4.2, 0]], 32, M.brass, { occlude: false });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, l = i % 2 ? 6.6 : 5.7; b.cyl(v3(Math.sin(a) * 4.4, 0.35, Math.cos(a) * 4.4), v3(Math.sin(a) * l, 0.35, Math.cos(a) * l), i % 2 ? 0.16 : 0.24, 5, M.brass, { collide: false, occlude: false, dens: 1 }); }
    b.pop(); b.cyl(v3(SP.x, SP.y + 1, SP.z - 1), v3(SP.x, 27.6, SP.z - 1), 0.25, 6, IRON, { collide: false, occlude: false, dens: 1 }); }
  // the old apple tree
  const T = v3(0, 0, -14), crown: [number, number, number, number][] = [[0, 4.5, 0, 5.2], [5.2, 1.6, 1.6, 4], [-4.8, 2.2, 2.4, 4.1], [1.4, 1.2, -5.4, 3.9], [-3.6, 1, -4, 3.7], [2.2, 1.8, 5.2, 3.8], [-1.4, 8.4, 0.8, 3.9], [3.4, 6.6, -2.4, 3.6]];
  b.lathe(T, [[4.6, WY - 0.1], [4.3, -15.7], [3.4, -15.2], [0.1, -15]], 24, [CLAY, LAWN, LAWN]);
  b.lathe(T, [[2.1, -15.4], [1.35, -14], [1.05, -11], [1.1, -7], [1.5, -4], [1.2, -1]], 14, M.wood, { uvScale: 0.6 });
  for (const [x, y, z, r] of crown) { b.cyl(v3(T.x + x * 0.08, -5.5, T.z + z * 0.08), v3(T.x + x * 0.8, y - r * 0.4, T.z + z * 0.8), 0.42, 7, M.wood, { dens: 1.5 }); bush(v3(T.x + x, y, T.z + z), r, Math.round(r * 62), 18); }
  // apples all around the crown, on the lower half where they can fall free
  const fr = new Rng(9); let nf = 0; const hang = (p: V3, kind: 'apple' | 'green' | 'orange' | 'tomato', s: number) => { const r = 0.46 * s; things.push({ id: 'fruit' + nf++, p, q: Quat.axis(0, 1, 0, fr.range(0, TAU)), shape: { r }, solid: false, model: kind, scale: s, data: fruit(r) }); };
  for (let i = 0; nf < 30 && i < 600; i++) { const c = crown[fr.int(crown.length)], d = fr.dir(); if (d.y > 0.35 || d.y < -0.75) continue; const p = v3(T.x + c[0], c[1], T.z + c[2]).addS(d, c[3] + 0.42); if (crown.some((q) => p.dist(v3(T.x + q[0], q[1], T.z + q[2])) < q[3] + 0.4) || things.some((t) => t.p.dist(p) < 1.6)) continue; hang(p, i % 5 ? 'apple' : 'green', fr.range(0.9, 1.25)); }
  // hanging gardens
  const pots: [number, number, number, number][] = [[-15, 9, 26, 3], [14, 14, 30, 2.6], [17, 4, 10, 3], [-18, 15, 4, 2.7], [16, 12, -30, 3.1], [-16, 5, -34, 2.8], [-3, 17, 14, 2.2], [9, 19, -8, 2.3]];
  for (const [x, y, z, r] of pots) {
    b.lathe(v3(x, y, z), [[0.05, -r * 0.62], [r * 0.6, -r * 0.45], [r * 0.95, -0.1], [r, 0.5], [r * 0.92, 0.55], [r * 0.88, 0.3], [0.05, 0.42]], 24, [CLAY, CLAY, CLAY, IRON, CLAY, SOIL]);
    leaves(v3(x, y + 0.3, z), r * 0.85, Math.round(r * 9)); for (let i = 0; i < r * 7; i++) { const a = rng.range(0, TAU), q = v3(x + Math.sin(a) * r, y + 0.4, z + Math.cos(a) * r); leaf(q, v3(Math.sin(a) * 0.35, -1, Math.cos(a) * 0.35).norm(), rng.range(1.2, 2.2)); }
    const top = H.y + 20 * Math.sqrt(1 - (x * 0.8 / 32) ** 2) - 0.4; for (const a of [0.3, 2.4, 4.5]) b.cyl(v3(x + Math.sin(a) * r * 0.95, y + 0.5, z + Math.cos(a) * r * 0.95), v3(x * 0.98, y + r * 1.6, z), 0.05, 4, M.brass, { collide: false, dens: 0.5 }); b.cyl(v3(x * 0.98, y + r * 1.6, z), v3(x * 0.8, top, z), 0.06, 4, M.brass, { collide: false, dens: 0.5 });
  }
  sign(v3(0, 7.6, H.z1 - 0.4), nZ, 12, 0.95, 1); sign(v3(0, -0.4, H.z0 + 0.4), pZ, 8, 0.8, 9); sign(v3(-31.6, 5, 4), X, 7, 0.75, 2); sign(v3(31.6, -6.6, -14), nX, 6, 0.7, 5);
  door('walk', 'Hedge walk, north door', v3(0, GY, H.z0 - 1.4), nZ, 5, 5, 'auto');

  /* ------------------------------------------------------------ irrigation */
  tun('culvert', Z.pumps, [v3(32, CY, -14), v3(52, CY, -14)], X, X, { ...cul, floor: M.water, low: CLAY, side: CLAY, high: CLAY, ceil: CLAY, rib: { mat: WHITE, every: 4, depth: 0.3, width: 0.5 } });
  b.zone = Z.pumps;
  zones[Z.pumps] = { name: 'Irrigation', air: 'pool', echo: 'garage', dust: 0.005, probe: v3(66, -4, -8), exposure: 1.2, gain: 5.4, mood: 'dark', sees: [Z.pumps, Z.terraces, Z.walk, Z.library] };
  room(52, 84, WY - 0.8, 9, -36, 6, { wall: MINT, ceil: M.dark }, { w: [{ at: -14, y: CY, ...cul }], n: [{ at: 68, y: -8, ...G5 }] });
  b.frame(v3(52, CY, -14), X, cul.hw, cul.hh, cul.c, 0.5, 0.5, COPPER); b.frame(v3(68, -8, -36), pZ, 5, 5, 2, 0.6, 0.6, COPPER);
  water(52, 70, -22, -6); for (const [x0, x1, z0, z1] of [[52, 84, -6, 6], [52, 84, -36, -22], [70, 84, -22, -6]]) floor(x0, x1, z0, z1, -15.4, M.tile);
  b.wall(v3(52, WY - 0.2, -22), X, Y, 18, -15.4 - WY + 0.2, null, { mat: M.tile }); b.wall(v3(70, WY - 0.2, -6), nX, Y, 18, -15.4 - WY + 0.2, null, { mat: M.tile }); b.wall(v3(70, WY - 0.2, -22), pZ, Y, 16, -15.4 - WY + 0.2, null, { mat: M.tile });
  for (const [x, z] of [[78, -26], [78, -2]]) b.lathe(v3(x, 0, z), [[4, -15.4], [4, 3], [3, 5], [0.1, 5.8]], 24, COPPER);
  for (const z of [-28, -14, 0]) for (const x of [58, 70]) { b.box(v3(x, 8.6, z), v3(2.4, 0.25, 0.6), COPPER, { faces: 'xXzZy' }); b.box(v3(x, 8.3, z), v3(2.2, 0.05, 0.42), M.cool, { faces: 'y', collide: false }); }
  sign(v3(68, -1.4, -35.6), pZ, 8, 0.8, 9);
  deco.pipe([v3(80, -2, -34.5), v3(80, 6.4, -34.5), v3(80, 6.4, 4.5), v3(80, -14.5, 4.5)], 0.7); deco.pipe([v3(78, 5.4, -26), v3(78, 7.4, -26), v3(78, 7.4, -2), v3(78, 5.4, -2)], 0.45, M.brass); deco.pipe([v3(61, 8.6, 2.5), v3(61, 3, 2.5), v3(61, 3, -9), v3(61, 0.5, -9)], 0.85);
  for (let i = 0; i < 4; i++) deco.pipe([v3(53, 8.6, -34 + i * 1.7), v3(53, -11 + i * 1.4, -34 + i * 1.7), v3(53, -11 + i * 1.4, -20.5 - (3 - i) * 0.4), v3(51.8, -11 + i * 1.4, -20.5 - (3 - i) * 0.4)], 0.38, i % 2 ? M.brass : COPPER);
  for (const z of [-29, -26, -23]) deco.gauge(v3(52.1, 3.5, z + 12), X, 0.9, 0.3 + (z + 29) * 0.09); deco.gauge(v3(74, -3, 5.9), nZ, 1.4, 0.72);
  for (const [x, z] of [[78, -26], [78, -2]]) for (const y of [-12, -6, 0]) { b.lathe(v3(x, y, z), [[4, -0.2], [4.18, -0.2], [4.18, 0.2], [4, 0.2]], 24, M.brass, { flat: true, dens: 2 }); }
  for (const [xa, za, xb, zb] of [[52, -22, 70, -22], [70, -22, 70, -6], [52, -6, 70, -6]]) { const n = Math.round(Math.hypot(xb - xa, zb - za) / 2); for (const h of [0.6, 1.15]) b.cyl(v3(xa, -15.4 + h, za), v3(xb, -15.4 + h, zb), 0.05, 5, M.brass, { collide: false, dens: 1 }); for (let i = 0; i <= n; i++) { const p = v3(xa + ((xb - xa) * i) / n, -15.4, za + ((zb - za) * i) / n); b.cyl(p, add(p, v3(0, 1.2, 0)), 0.06, 5, M.brass, { collide: false, dens: 1 }); } }
  b.box(v3(68, -9.4, 5.8), v3(16, 0.18, 0.2), COPPER, { faces: 'yYz' }); b.box(v3(83.8, -9.4, -15), v3(0.2, 0.18, 21), COPPER, { faces: 'yYx' }); b.box(v3(52.2, -7.6, -15), v3(0.2, 0.18, 21), COPPER, { faces: 'yYX' });
  tun('pipe', Z.pumps, [v3(68, -8, -36), v3(67, -8, -56), v3(52, -7.6, -78), v3(30, -7, -90), v3(13, GY, -90)], nZ, nX, { ...G5, floor: M.grate, low: COPPER, side: COPPER, high: COPPER, ceil: COPPER, strip: { mat: M.cool, every: 6, on: 1 }, rib: { mat: M.dark, every: 3, depth: 0.35, width: 0.5 } });

  /* ------------------------------------------------------------ hedge walk */
  const hedge: TunnelStyle = { ...G5, floor: GRAVEL, low: HEDGE, side: HEDGE, high: HEDGE, ceil: EVE, rib: { mat: IRON, every: 4, depth: 0.22, width: 0.22 } }, C1 = v3(0, 0, -90), C2 = v3(0, 0, -172), CR = 13;
  zones[Z.walk] = { name: 'Hedge walk', air: 'garden', echo: 'none', dust: 0.004, probe: v3(4, -5, -90), exposure: 1.15, gain: 1.7, mood: 'calm', sees: [Z.walk, Z.terraces, Z.dome, Z.pumps, Z.nursery, Z.chute] };
  /** leaves on the sides of a hedge tunnel, and lanterns under its top */
  const grow = (p: Path, every: number, lamp: number) => { b.zone = Z.walk; for (let s = 1; s < p.len - 1; s += every) { const a = p.at(s), r = cross(a.t, Y).norm(); for (const k of [-1, 1]) for (let i = 0; i < 5; i++) { const y = rng.range(-3.4, 4.4), x = Math.abs(y) > 3 ? 5 - (Math.abs(y) - 3) : 5; leaf(add(a.p, scale(r, k * x)).addS(Y, y), scale(r, -k).addS(Y, rng.range(-0.3, 0.7)).addS(a.t, rng.range(-0.6, 0.6)).norm(), rng.range(0.45, 0.9), scale(r, -k).addS(Y, 0.6)); } }
    for (let s = lamp / 2; s < p.len; s += lamp) { const a = p.at(s); b.cyl(add(a.p, v3(0, 5, 0)), add(a.p, v3(0, 4.3, 0)), 0.04, 4, M.brass, { collide: false, dens: 0.5 }); lantern(add(a.p, v3(0, 4, 0))); } };
  grow(tun('walk', Z.walk, [v3(0, GY, H.z0), v3(0, GY, -77)], nZ, nZ, hedge), 0.7, 9);
  grow(tun('arbor', Z.walk, [v3(0, GY, -103), v3(0, GY, -159)], nZ, nZ, hedge), 0.7, 9);
  grow(tun('loop', Z.walk, [v3(-13, GY, -90), v3(-27, GY, -93), v3(-37, GY + 1, -108), v3(-32, GY + 3, -124), v3(-40, GY + 2, -141), v3(-31, GY, -162), v3(-13, GY, -172)], nX, X, hedge), 0.8, 12);
  door('arbor', 'Hedge walk, garden door', v3(0, GY, -131), nZ, 5, 5, 'auto');
  b.zone = Z.walk; b.box(v3(0, GY + 5.2, -129.4), v3(1, 1, 1), HEDGE, { faces: 'y', collide: false });
  for (const [c, h] of [[C1, { 0: 1, 2: 1, 4: 1, 6: 1 }], [C2, { 0: 1, 4: 1, 6: 1 }]] as const) {
    const holes: Record<number, Omit<Hole, 'at'>> = {}; for (const k of Object.keys(h)) holes[+k] = { y: GY, ...G5 };
    round(c, 8, CR, -13, 5, HEDGE, holes); const R = CR / Math.cos(P / 8) + 0.1;
    // the corners of the lawn lie in the middle of the walls, so it has to reach further out than R
    disc(c, CR / Math.cos(P / 8) ** 2 + 0.1, -13, LAWN, true, 8, 7); disc(c, 7, -13, GRAVEL, true, 32, 0.05);
    b.lathe(v3(c.x, 0, c.z), [[8, 8], [8.2, 6.6], [R, 5]], 24, [IRON, HEDGE]); disc(c, 8, 8, EVE2, false, 24); for (let k = 0; k < 4; k++) { const a = (k / 4) * P; b.cyl(v3(c.x - Math.sin(a) * 8, 7.8, c.z - Math.cos(a) * 8), v3(c.x + Math.sin(a) * 8, 7.8, c.z + Math.cos(a) * 8), 0.12, 5, IRON, { collide: false, dens: 0.6 }); } cornice(c, CR, 8, 5, IRON);
    for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * TAU, d = v3(Math.sin(a), 0, Math.cos(a)); b.push(v3(c.x + d.x * (R - 0.7), -4, c.z + d.z * (R - 0.7)), Quat.look(d)); b.box(v3(), v3(0.5, 9, 0.5), IRON, { faces: 'xXZ' }); b.pop(); for (let i = 0; i < 26; i++) { const t = rng.range(-4.8, 4.8), q = add(c, scale(d, CR * 1.0)).addS(cross(Y, d), t); if (k < 0) leaf(q, d, 1); } }
    for (let k = 0; k < 8; k++) { const { d, u } = side(k, 8); for (let i = 0; i < 70; i++) { const t = rng.range(-5, 5), y = rng.range(-12.5, 4.5); if (k in h && Math.abs(t) < 5.2 && Math.abs(y - GY) < 5.4) continue; leaf(add(c, scale(d, CR)).addS(u, t).addS(Y, y), scale(d, -1).addS(Y, rng.range(-0.2, 0.8)).addS(u, rng.range(-0.6, 0.6)).norm(), rng.range(0.45, 1), scale(d, -1).addS(Y, 0.6)); } }
  }
  for (const c of [C1, C2]) for (let k = 0; k < 8; k++) { const a = ((k + 0.5) / 8) * TAU, d = v3(Math.sin(a), 0, Math.cos(a)); deco.garland(v3(c.x + d.x * 12.6, 3.6, c.z + d.z * 12.6), v3(c.x + d.x * 0.6, 6.9, c.z + d.z * 0.6), 2.6, 9); }
  deco.fountain(v3(C1.x, -13, C1.z), 0.92); deco.topiary(v3(C2.x, -13, C2.z), 'bell', 0.9);
  for (const [c, k0] of [[C1, 'balls'], [C2, 'cone']] as const) for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + P / 4; deco.topiary(v3(c.x + Math.sin(a) * 9.6, -13, c.z + Math.cos(a) * 9.6), k0, 0.75); deco.border(v3(c.x, -13, c.z), 7.2, 0.7, 0.9, a - 0.42, a + 0.42); }
  sign(v3(0, -0.8, C1.z - CR + 0.4), pZ, 8.5, 0.75, 4); sign(v3(-CR + 0.4, -0.8, C1.z), X, 8.5, 0.75, 0);

  /* ------------------------------------------------------------ dome with the crest */
  const D = v3(38, 0, -200), DR = 26, DY = -16;
  grow(tun('bend', Z.walk, [v3(0, GY, -185), v3(1.6, GY, -192), v3(6, GY, -198), v3(12, GY, -200)], nZ, X, hedge, 1.8), 0.7, 9);
  b.zone = Z.dome;
  zones[Z.dome] = { name: 'Crest dome', air: 'garden', echo: 'dome', dust: 0.016, probe: v3(D.x + 4, -4, D.z + 6), exposure: 1.05, gain: 1, mood: 'calm', sees: [Z.dome, Z.walk, Z.nursery, Z.sluice, Z.juice, Z.chute] };
  round(D, 12, DR, DY, 3, HEDGE2, { 9: { y: GY, ...G5 }, 6: { y: GY, ...G5 }, 3: { y: GY, ...G5 }, 5: { y: -11, hw: 2.9, hh: 2.9, c: 0.9 } }, IRON);
  const dr = DR / Math.cos(P / 12) + 0.1; cornice(D, DR, 12, 3, IRON); disc(D, dr, DY, LAWN2, true, 48, 17); disc(D, 17, DY, GRAVEL, true, 48, 14); disc(D, 14, DY, LAWN2, true, 48);
  for (let k = 0; k < 12; k++) { const { d, u } = side(k, 12); for (let i = 0; i < 46; i++) { const t = rng.range(-6.2, 6.2), y = -15.6 + 18 * rng.next(); if ((k === 9 || k === 6 || k === 3) && Math.abs(t) < 5.4 && Math.abs(y - GY) < 5.6 || k === 5 && Math.abs(t) < 3.4 && Math.abs(y + 11) < 3.5) continue; leaf(add(D, scale(d, DR)).addS(u, t).addS(Y, y), scale(d, -1).addS(Y, rng.range(-0.2, 0.8)).addS(u, rng.range(-0.6, 0.6)).norm(), rng.range(0.5, 1.15), scale(d, -1).addS(Y, 0.6)); } }
  { const N = 18, pr = Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * (P / 2); return [Math.max(0.05, Math.cos(a) * dr), 3 + Math.sin(a) * 21] as [number, number]; }); b.lathe(v3(D.x, 0, D.z), pr.slice().reverse(), 36, DUSK.slice().reverse(), { flat: true });
    for (let k = 0; k < 12; k++) { const a = ((k + 0.5) / 12) * TAU, d = v3(Math.sin(a), 0, Math.cos(a)); for (let i = 0; i < N - 1; i++) b.cyl(v3(D.x + d.x * (pr[i][0] - 0.2), pr[i][1], D.z + d.z * (pr[i][0] - 0.2)), v3(D.x + d.x * (pr[i + 1][0] - 0.2), pr[i + 1][1] - 0.1, D.z + d.z * (pr[i + 1][0] - 0.2)), 0.2, 5, IRON, { dens: 1, collide: false }); b.push(v3(D.x + d.x * (dr - 0.5), -6.5, D.z + d.z * (dr - 0.5)), Quat.look(d)); b.box(v3(), v3(0.5, 9.5, 0.5), IRON, { faces: 'xXZ' }); b.pop(); } }
  // the painted sky does not light anything by itself: lamps in its colors, brighter on the side where the sun went down
  { const shine = (el: number, n: number, w: number, h: number, col: [number, number, number], side: number) => { for (let k = 0; k < n; k++) { const a = ((k + 0.5) / n) * TAU, d = v3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)), t = v3(Math.cos(a), 0, -Math.sin(a)), nn = scale(d, -1), f = 1 + side * -Math.sin(a - 0.4); b.lights.push({ kind: 'rect', c: v3(D.x + d.x * 24.5, 3.4 + d.y * 19.5, D.z + d.z * 24.5), u: scale(t, w), v: scale(cross(nn, t), h), n: nn, col: [col[0] * f, col[1] * f, col[2] * f] }); } };
    shine(0.3, 12, 5.5, 3.4, [3.6, 2.2, 0.95], 0.85); shine(0.75, 8, 6, 4, [1.7, 0.95, 1], 0.5); shine(1.35, 4, 4, 4, [0.6, 0.5, 1.3], 0); }
  // little hill with the bench, clipped shapes around the lawn
  b.lathe(v3(CREST.eye.x, 0, CREST.eye.z + 0.6), [[8.2, DY], [7.4, -15.3], [5, -13.2], [3.2, -11.8], [2.7, -11.55], [0.05, -11.5]], 28, [LAWN, LAWN, LAWN, LAWN, GRAVEL]);
  for (let k = 0; k < 10; k++) { const a = ((k + 0.5) / 10) * TAU + 0.31, x = D.x + Math.sin(a) * 21.5, z = D.z + Math.cos(a) * 21.5; if (z > D.z + 14 || Math.abs(z - D.z) < 7 && x < D.x || Math.abs(x - D.x) < 7 && z < D.z || Math.abs(z - D.z) < 7 && x > D.x || Math.hypot(x - 48.7, z + 218.6) < 6.5) continue; deco.topiary(v3(x, DY, z), (['bell', 'cone', 'balls', 'drum'] as const)[k % 4], 1.15); }
  for (let k = 0; k < 6; k++) deco.border(v3(D.x, DY, D.z), 14.2, 0.9, 1, (k / 6) * TAU + 0.14, ((k + 1) / 6) * TAU - 0.14); deco.fountain(v3(D.x, DY, D.z), 1.15);
  door('crest', 'Nursery, bell door', v3(D.x, GY, D.z - DR - 1.6), nZ, 5, 5, 'locked');

  const empties = juiceHall({ b, deco, zones, things, Z, GY, round, cornice, bush, room, tun, door, sign });

  /* ------------------------------------------------------------ nursery */
  tun('hatch', Z.nursery, [v3(D.x, GY, -226), v3(D.x, GY, -236)], nZ, nZ, { ...G5, floor: M.tile, low: IRON, side: IRON, high: IRON, ceil: IRON });
  b.zone = Z.nursery;
  const N = { x0: 22, x1: 54, y0: -13, y1: 6, z0: -300, z1: -236 }, dq = { hw: 2.9, hh: 2.9, c: 0.9 };
  zones[Z.nursery] = { name: 'Nursery', air: 'garden', echo: 'garage', dust: 0.02, probe: v3(D.x, -3, -262), exposure: 1.1, gain: 1.8, mood: 'dark', sees: [Z.nursery, Z.dome, Z.sluice, Z.duct, Z.walk] };
  room(N.x0, N.x1, N.y0, N.y1, N.z0, N.z1, { floor: M.tile, wall: WHITE, ceil: M.dark }, { s: [{ at: D.x, y: GY, ...G5 }], n: [{ at: D.x, y: GY, ...G5 }], e: [{ at: -247, y: 1.4, ...dq }] });
  b.frame(v3(D.x, GY, N.z1), nZ, 5, 5, 2, 0.6, 0.6, IRON); b.frame(v3(D.x, GY, N.z0), pZ, 5, 5, 2, 0.8, 0.8, M.brass); b.frame(v3(N.x1, 1.4, -247), nX, dq.hw, dq.hh, dq.c, 0.4, 0.4, M.hazard);
for (let i = 0; i < 6; i++) { const z = -243 - i * 10; for (const s of [-1, 1]) { b.box(v3(D.x + s * 7, 5.4, z), v3(2.6, 0.22, 0.6), IRON, { faces: 'xXzZyY' }); b.box(v3(D.x + s * 7, 5.14, z), v3(2.4, 0.05, 0.42), BRIGHT, { faces: 'y', collide: false }); } b.box(v3(D.x, 5.6, z + 5), v3(16, 0.4, 0.2), IRON, { faces: 'yzZ' }); }
  deco.rack(N.x0, 1, -297, -239, [-11.6, -6.9, -2.2], 3.4, GROW); deco.rack(N.x1, -1, -297, -252.5, [-11.6, -6.9, -2.2], 3.4, GROW);
  b.lathe(v3(D.x, N.y0, -264), [[4.6, 0], [4.6, 0.5], [4.3, 0.6], [4.3, 0.9], [0.05, 0.9]], 32, [WHITE, M.brass, WHITE, SOIL], { dens: 2 }); deco.pumpkin(v3(D.x, N.y0 + 0.9, -264), 3.1);
  for (const [x, z] of [[-6.5, -250], [6.5, -254], [-6.5, -278], [6.5, -276], [-6.5, -291], [6.5, -290]]) { b.box(v3(D.x + x, N.y0 + 0.6, z), v3(2.2, 0.6, 3.2), WHITE, { faces: 'xXzZ', dens: 2 }); b.box(v3(D.x + x, N.y0 + 1.1, z), v3(2.05, 0.03, 3.05), SOIL, { faces: 'Y' }); for (const [q, w, d] of [[2.12, 0.08, 3.2], [-2.12, 0.08, 3.2]]) b.box(v3(D.x + x + q, N.y0 + 1.22, z), v3(w, 0.04, d), M.brass, { collide: false, dens: 1 }); }
  sign(v3(D.x, -0.7, N.z0 + 0.4), pZ, 6, 0.9, 7); sign(v3(N.x1 - 0.4, 5.1, -247), nX, 5, 0.7, 8);
  door('laundry', 'Laundry, north door', v3(D.x, GY, N.z0 - 1.6), nZ, 5, 5, 'locked');
  // the place to look at the second picture from: a round step with a bench, and the brass rail the shirt hangs on afterwards
  b.lathe(v3(SHIRT.eye.x, 0, SHIRT.eye.z + 1), [[3.4, N.y0], [3.4, -12.6], [3.1, -12.5], [3.1, -11.05], [2.95, -10.9], [2.7, -10.9], [0.05, -10.9]], 28, [WHITE, M.brass, WHITE, M.brass, WHITE, LAWN], { dens: 2 });
  b.cyl(v3(N.x0 + 0.1, RAIL.y, RAIL.c.z), v3(N.x1 - 0.1, RAIL.y, RAIL.c.z), 0.08, 8, M.brass, { collide: false, dens: 1 }); for (const x of [30, 46]) b.cyl(v3(x, RAIL.y, RAIL.c.z), v3(x, N.y1 - 0.05, RAIL.c.z), 0.05, 6, M.brass, { collide: false, dens: 1 });

  /* ------------------------------------------------------------ way out, and the duct around the door */
  tun('out', Z.sluice, [v3(D.x, GY, N.z0), v3(D.x, GY, -324)], nZ, nZ, { ...G5, floor: WET, low: M.dark, side: M.teal, high: M.teal, ceil: M.dark, strip: { mat: M.cool, every: 5, on: 1 }, rib: { mat: M.dark, every: 4, depth: 0.3, width: 0.5 } });
  b.zone = Z.sluice;
  zones[Z.sluice] = { name: 'Way to the Laundry', air: 'vent', echo: 'tube', dust: 0.02, probe: v3(D.x, -5, -330), exposure: 1.3, gain: 4.2, mood: 'dark', sees: [Z.sluice, Z.nursery, Z.duct, Z.dome] };
  room(26, 50, -12, 3, -352, -324, { floor: WET, wall: M.teal, ceil: M.dark }, { s: [{ at: D.x, y: GY, ...G5 }], e: [{ at: -338, y: -4, ...dq }], n: [{ at: D.x, y: GY + 0.2, hw: 4.6, hh: 4.6, c: 1.6 }] });
  b.frame(v3(50, -4, -338), nX, dq.hw, dq.hh, dq.c, 0.4, 0.4, M.hazard); b.frame(v3(D.x, GY + 0.2, -352), pZ, 4.6, 4.6, 1.6, 0.6, 0.6, M.brass);
  tun('lift', Z.sluice, [v3(D.x, GY + 0.2, -352), v3(D.x, GY + 0.2, -366)], nZ, nZ, { hw: 4.6, hh: 4.6, c: 1.6, floor: M.grate, low: M.dark, side: M.panel, high: M.panel, ceil: M.dark, strip: { mat: M.warm, every: 2, on: 1 } });
  b.poly(v3(D.x, GY + 0.2, -366), X, Y, oct(4.6, 4.6, 1.6), { mat: M.dark });
  b.box(v3(D.x, 2.7, -338), v3(4, 0.2, 0.7), M.cool, { faces: 'y', collide: false });
  for (const x of [30, 34, 42, 46]) { b.cyl(v3(x, 2.5, -324.2), v3(x, 2.5, -351.8), 0.13, 8, M.brass, { collide: false, dens: 1 }); for (let z = -327; z > -351; z -= 4) { b.cyl(v3(x, 2.5, z), v3(x, 2, z), 0.07, 6, M.brass, { collide: false, dens: 1 }); b.lathe(v3(x, 1.86, z), [[0.05, 0], [0.26, 0.06], [0.26, 0.1], [0.05, 0.16]], 10, M.brass, { collide: false, dens: 1 }); } }
  deco.pipe([v3(27, 2.2, -326), v3(27, -8, -326), v3(27, -8, -349), v3(27, 2.2, -349)], 0.5, M.teal); deco.pipe([v3(28.4, 2.2, -326), v3(28.4, -5.6, -326), v3(28.4, -5.6, -349), v3(28.4, 2.2, -349)], 0.35); deco.gauge(v3(26.1, -3, -338), X, 1.1, 0.9);
  tun('duct', Z.duct, [v3(N.x1, 1.4, -247), v3(61, 1.4, -252), v3(66, 0, -272), v3(65, -2, -304), v3(60, -4, -328), v3(50, -4, -338)], X, nX, { ...dq, floor: M.grate, low: M.dark, side: M.dark, high: M.dark, ceil: M.dark, strip: { mat: M.amber, every: 7, on: 1 }, rib: { mat: M.dark, every: 3, depth: 0.2, width: 0.3 } });
  zones[Z.duct] = { name: 'Air duct', air: 'duct', echo: 'tube', dust: 0.026, probe: paths.duct.at(paths.duct.len * 0.5).p, exposure: 1.6, gain: 19, mood: 'calm', sees: [Z.duct, Z.nursery, Z.sluice] };

  /* ------------------------------------------------------------ seed library */
  tun('shelf', Z.library, [v3(-32, 0, 4), v3(-40, 0, 4)], nX, nX, { hw: 3.6, hh: 3.8, c: 1.2, floor: M.parquet, low: M.wood, side: M.wallpaper, high: M.wallpaper, ceil: M.wood });
  door('seeds', 'Seed library', v3(-35, 0, 4), nX, 3.6, 3.8, 'auto');
  b.zone = Z.library;
  zones[Z.library] = { name: 'Seed library', air: 'hall', echo: 'room', dust: 0.006, probe: v3(-52, 2, 4), exposure: 1.2, gain: 6, mood: 'calm', sees: [Z.library, Z.terraces, Z.shed] };
  room(-66, -40, -4, 13, -10, 18, { floor: M.parquet, wall: M.wood, ceil: M.coffer }, { e: [{ at: 4, y: 0, hw: 3.6, hh: 3.8, c: 1.2 }] });
  b.frame(v3(-40, 0, 4), nX, 3.6, 3.8, 1.2, 0.5, 0.5, M.brass);
  { // cabinets with drawers on three sides, a gallery with a rail above them
    const L = { x0: -66, x1: -40, y: -4, z0: -10, z1: 18, d: 1.1, t: 4.6 }, face = (o: V3, u: V3, w: number) => { const n = Math.round(w / 6); for (let i = 0; i < n; i++) b.quad(add(o, scale(u, (w * i) / n)), add(o, scale(u, (w * (i + 1)) / n)), add(add(o, scale(u, (w * (i + 1)) / n)), v3(0, 8, 0)), add(add(o, scale(u, (w * i) / n)), v3(0, 8, 0)), { mat: DRAWERS }); };
    face(v3(L.x0, L.y + 0.6, L.z0 + L.d), X, 26); face(v3(L.x1, L.y + 0.6, L.z1 - L.d), nX, 26); face(v3(L.x0 + L.d, L.y + 0.6, L.z1 - L.d), nZ, 28 - 2 * L.d);
    b.box(v3(-53, L.y + 0.3, L.z0 + 0.55), v3(13, 0.3, 0.65), M.marbleB, { faces: 'YZ' }); b.box(v3(-53, L.y + 0.3, L.z1 - 0.55), v3(13, 0.3, 0.65), M.marbleB, { faces: 'Yz' }); b.box(v3(L.x0 + 0.55, L.y + 0.3, 4), v3(0.65, 0.3, 13.5), M.marbleB, { faces: 'YX' });
    for (const [c, h] of [[v3(-53, 4.85, L.z0 + 1.3), v3(13, 0.25, 1.3)], [v3(-53, 4.85, L.z1 - 1.3), v3(13, 0.25, 1.3)], [v3(L.x0 + 1.3, 4.85, 4), v3(1.3, 0.25, 11.4)]]) b.box(c, h, M.wood, { faces: 'xXyYzZ', top: M.parquet });
    for (let i = 0; i <= 4; i++) { const x = -65.4 + i * 6.2; for (const z of [L.z0 + 1.25, L.z1 - 1.25]) b.box(v3(x, 0.6, z), v3(0.16, 4, 0.16), M.wood, { faces: 'xXzZ', dens: 2 }); } for (let i = 1; i < 4; i++) b.box(v3(L.x0 + 1.25, 0.6, -10 + i * 7), v3(0.16, 4, 0.16), M.wood, { faces: 'xXzZ', dens: 2 });
    const rail = (a: V3, e: V3) => { const d = sub(e, a), n = Math.round(d.len() / 0.9); for (const h of [0.12, 1.05]) b.cyl(add(a, v3(0, h, 0)), add(e, v3(0, h, 0)), h > 1 ? 0.055 : 0.03, 6, M.brass, { collide: false, dens: 1 }); for (let i = 0; i <= n; i++) { const p = add(a, scale(d, i / n)); b.cyl(p, add(p, v3(0, 1.05, 0)), i % 4 ? 0.018 : 0.05, 5, M.brass, { collide: false, dens: 0.6 }); } };
    rail(v3(-63.5, 5.1, L.z0 + 2.5), v3(-40.2, 5.1, L.z0 + 2.5)); rail(v3(-63.5, 5.1, L.z1 - 2.5), v3(-40.2, 5.1, L.z1 - 2.5)); rail(v3(-63.5, 5.1, L.z0 + 2.5), v3(-63.5, 5.1, L.z1 - 2.5));
    b.lathe(v3(-53, L.y, 4), [[1.5, 0], [1.5, 0.25], [1.2, 0.35], [1.1, 1.5], [1.3, 1.65], [1.3, 1.8], [0.05, 1.8]], 24, M.marbleB, { dens: 3 });
  }
  for (const z of [-3, 11]) for (const x of [-59, -47]) { b.box(v3(x, 12.4, z), v3(1.6, 0.3, 1.6), M.brass, { faces: 'xXzZy' }); b.box(v3(x, 12, z), v3(1.3, 0.06, 1.3), M.warm, { faces: 'y', collide: false }); }

  /* ------------------------------------------------------------ light, things, machines */
  b.lights.push({ kind: 'sun', d: sun, col: [8.2, 7.2, 5.4], spread: 0.03 });
  b.pack();

  for (const q of crestPieces()) things.push({ id: 'crest' + q.i, p: q.i === CLAPPER ? v3(JUICE.c.x, JUICE.lo + 0.6, JUICE.c.z) : q.p, q: q.q, shape: { r: q.r }, solid: false, model: 'crest' + q.i, scale: q.s, tint: q.i > 6 ? [4.6, 4.2, 3.4] : [3, 3.6, 2.6], glow: 0.05, data: q });
  for (const q of shirtPieces()) things.push({ id: 'shirt' + q.i, p: q.p, q: q.q, shape: { r: q.r }, solid: false, model: 'shirt' + q.i, scale: q.s, tint: q.i >= SHIRT_GOLD ? [4.2, 3.9, 3.2] : [2.8, 2.8, 2.8], glow: 0.05, data: q });
  things.push({ id: 'plugA', p: paths.loop.at(26).p, q: Quat.look(paths.loop.at(26).t), shape: { h: v3(5, 5, 0.6) }, solid: false, model: 'plug' }, { id: 'plugB', p: paths.loop.at(92).p, q: Quat.look(paths.loop.at(92).t), shape: { h: v3(5, 5, 0.6) }, solid: false, model: 'plug' });
  things.push({ id: 'grille', p: v3(N.x1 + 0.6, 1.4, -247), q: Quat.look(X), shape: { h: v3(2.9, 2.9, 0.15) }, solid: true, hp: 20, model: 'grille' });

  // things to play with: three valves in the irrigation room, and the sun itself
  ([['valveA', v3(61, 3, 3.9), nZ], ['valveB', v3(53.6, -1.5, -30.6), X], ['valveC', v3(73.6, -9, -2), nX]] as const).forEach(([id, p, d]) => things.push({ id, p, q: Quat.look(scale(d, -1)), shape: { r: 1.05 }, solid: false, model: 'valve', data: { t: 9, on: id !== 'valveB' } }));
  things.push({ id: 'sun', p: SP, shape: { r: 3.7 }, solid: false }, ...weatherThings(), ...seedThings());

  const guard = (door: string, l: [SpawnDef['kind'], number, number, number][]): SpawnDef[] => l.map(([kind, x, y, z]) => ({ kind, p: v3(x, y, z), guard: door }));
  return {
    name: 'The Orchard', b, zones, sun, sky: [1.5, 1.75, 2], water: WY, paths,
    start: { p: v3(0, 2, 72), q: new Quat() }, exit: { c: v3(D.x, GY, -358), r: 5 },
    navSeeds: [v3(0, 2, 64), v3(8, 0, 20), v3(64, -8, -8), v3(4, -6, -90), v3(4, -6, -172), v3(38, -4, -192), v3(118, 0, -200), v3(106, 9, -161), v3(38, -4, -256), v3(38, -4, -336), v3(-52, 0, 4)], navPaths,
    doors, things, signs,
    pickups: [
      { kind: 'ammo', p: v3(5, 1, 60) }, { kind: 'hound', p: v3(-20, -5, 28) }, { kind: 'ammo', p: v3(14, -9, 38) }, { kind: 'shield', p: v3(28, -1, 14) }, { kind: 'ammo', p: v3(-28, -1, -40) }, { kind: 'energy', p: v3(0, 13, -14) }, { kind: 'shield', p: v3(-15, 11.5, 26) },
      { kind: 'ammo', p: v3(76, -12, -14) }, { kind: 'shield', p: v3(60, 2, -30) }, { kind: 'hound', p: v3(74, -12, 2) }, { kind: 'ammo', p: v3(50, -9, -78) },
      { kind: 'ammo', p: v3(-36, -5, -112) }, { kind: 'shield', p: v3(-39, -4, -142) }, { kind: 'hound', p: v3(5.5, -9.5, -172) }, { kind: 'ammo', p: v3(1, -9.5, -166.5) }, { kind: 'shield', p: v3(0, -8, -146) },
      { kind: 'ammo', p: v3(20, -12, -210) }, { kind: 'shield', p: v3(54, -12, -188) }, { kind: 'hound', p: v3(56, -12, -212) }, { kind: 'energy', p: v3(24, -12, -186) },
      { kind: 'ammo', p: v3(28, -9, -250) }, { kind: 'ammo', p: v3(48, -9, -272) }, { kind: 'shield', p: v3(26, -9, -284) }, { kind: 'hound', p: v3(65, -1, -290) }, { kind: 'shield', p: v3(30, -8, -334) }, { kind: 'ammo', p: v3(46, -8, -346) },
      { kind: 'ammo', p: v3(122, -8, -190) }, { kind: 'ammo', p: v3(92, -10, -214) }, { kind: 'shield', p: v3(106, 13, -184) }, { kind: 'energy', p: v3(106, -12, -183) }, { kind: 'shield', p: v3(106, -4, -243) }, { kind: 'hound', p: v3(68, -11, -238) }, { kind: 'hound', p: v3(99.5, 7, -155) }, { kind: 'shield', p: v3(112.5, 7, -155) }, { kind: 'ammo', p: v3(112.5, 7, -166) },
      { kind: 'hound', p: v3(-62, 8, 14) }, { kind: 'shield', p: v3(-62, 8, -6) },
    ],
    groups: {
      roses: [{ kind: 'gardener', p: v3(-14.5, -8, 14), guard: 'walk', patrol: [v3(-15, -9, 16), v3(-22, -5, 0), v3(-14, -10, -12)] }],
      walk: guard('walk', [['gardener', -14, -10, -40], ['gardener', 14, -10, -38], ['gardener', 9, -11, -30], ['porter', -8, -11, -34]]),
      loop: [{ kind: 'gardener', p: v3(-34, -4, -126), guard: 'arbor' }],
      arbor: guard('arbor', [['gardener', -2.5, -6, -119], ['gardener', 2.5, -8, -117], ['porter', 0, -7, -145]]),
      bell: guard('crest', [['porter', 33, -7, -252], ['gardener', 44, -4, -250], ['gardener', 30, -3, -256]]),
      // they come to the door while the ship is busy with the jug
      juice: guard('juice', [['gardener', 73.5, -4.6, -198], ['gardener', 73.5, -9.4, -202], ['porter', 69, -7, -200], ['gardener', 62, -4, -203]]),
      last: guard('laundry', [['gardener', 28, -3, -278], ['gardener', 48, -4, -280], ['porter', 33, -8, -284], ['porter', 43, -8, -286], ['gardener', 38, 1, -276]]),
    },
    rooms: { terraces: { c: v3(0, 2, 0), r: 50 }, court1: { c: v3(0, GY, -90), r: 13 }, court2: { c: v3(0, GY, -172), r: 13 }, dome: { c: v3(D.x, -4, D.z), r: 26 }, bench: { c: CREST.eye, r: 2.2 }, juice: { c: v3(118, 0, -200), r: 24 }, gnomes: { c: v3(MEETING.stand.x, 9, -161), r: 9 }, nursery: { c: v3(D.x, -5, -262), r: 36 }, pumps: { c: v3(64, -8, -12), r: 20 }, library: { c: v3(-52, 2, 4), r: 14 }, last: { c: v3(D.x, GY, -290), r: 12 } },
    // the canals are part of the walls, this small sheet under them only brings the moving nets of light
    waters: [{ id: 'canal', y: WY - 0.05, box: { c: v3(61, WY - 1, -14), h: v3(1, 1, 1) }, light: { zones: [Z.terraces, Z.pumps], color: [0.62, 1, 0.94], power: 0.9, size: 6, reach: 7, above: 0.5 } }],
    props: [...furniture(), ...empties], lamps: [...lamps(), ...weatherLamps()], emitters: [...emitters(), ...weatherEmitters()], hums: HUMS, tags: TAGS, workshop: WORKSHOP,
  };
}
export const chapter: Chapter = { id: 'orchard', no: 2, title: 'The Orchard', place: 'Hanging gardens', build, script: (w) => new OrchardScript(w) };
