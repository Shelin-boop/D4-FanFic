import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { LevelBuilder, Path, oct, tunnel } from './builder';
import { M } from './materials';
import type { Chapter } from './chapter';
import { ArrivalsScript } from './arrivals-script';
import type { EmitterDef, LampDef, LevelDef, MirrorDef, PropDef, ThingDef } from './types';
import { dock } from './arrivals-dock';
import { SC, SR, beach, portalsS } from './arrivals-beach';
import { AR, Ay0, atrium, bar, portalsA } from './arrivals-atrium';
import { Room, SIGN_TEXT, TAU, Z, side } from './arrivals-kit';



/** Level 1, "Arrivals". Geometry, bake lights and everything the simulation needs to know. */
export function buildArrivals(): LevelDef {
  const b = new LevelBuilder();
  const rng = new Rng(63), props: PropDef[] = [], room = new Room(b, props, rng);
  const extra = { things: [] as ThingDef[], emitters: [] as EmitterDef[], lamps: [] as LampDef[] };
  const zones: LevelDef['zones'] = [];
  const X = v3(1, 0, 0), Y = v3(0, 1, 0), nX = v3(-1, 0, 0), nZ = v3(0, 0, -1), pZ = v3(0, 0, 1);

  /* ------------------------------------------------------------ helpers */
  const leaves = (c: V3, r: number, n: number, up = 0.6) => {
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, TAU), rr = r * Math.sqrt(rng.next()), s = rng.range(0.7, 1.5);
      const p = add(c, v3(Math.cos(a) * rr, 0, Math.sin(a) * rr));
      const dir = v3(Math.cos(a), up + rng.range(0, 0.8), Math.sin(a)).norm(), sd = cross(dir, rng.dir()).norm().mul(s * 0.5);
      const tip = add(p, scale(dir, s * 1.6));
      b.quad(sub(p, sd), add(p, sd), add(tip, sd), sub(tip, sd), { mat: M.leaf, collide: false, occlude: false, dens: 0.8 });
    }
  };
  /* ------------------------------------------------------------ atrium */
  b.zone = Z.atrium;
  zones[Z.atrium] = { name: 'Atrium', air: 'ice', echo: 'hall', dust: 0.011, probe: v3(12, 4, 12), exposure: 1, gain: 1, sun: { c: v3(0, 10, 0), h: v3(34, 25, 34) } };
  atrium(room, leaves); bar(room);

  /* ------------------------------------------------------------ dock */
  b.zone = Z.dock;
  zones[Z.dock] = { name: 'Dock 3', air: 'dock', echo: 'garage', dust: 0.012, probe: v3(0, -3, 52), exposure: 1.1, gain: 1.25 };
  const dockPath = new Path([v3(0, -3, 74), v3(0, -3, 53), v3(0, -3, AR)], nZ, nZ, 2.1);
  dock(room, extra);

  /* ------------------------------------------------------------ luggage chute */
  b.zone = Z.chute;
  zones[Z.chute] = { name: 'Luggage Express', air: 'wind', echo: 'tube', dust: 0.016, probe: v3(-92, -20, -30), exposure: 1.25, gain: 2.2 };
  const cx = -62, cz = -30, hr = 30;
  const ctrl = [v3(-AR, -3, 0), v3(-48, -3, 0)];
  for (let i = 0; i <= 10; i++) { const ph = (i / 8) * TAU; ctrl.push(v3(cx - hr * Math.sin(ph), -3 - 23 * (ph / TAU), cz + hr * Math.cos(ph))); }
  ctrl.push(v3(-91, -31, -62), v3(-84, -27, -92), v3(-68, -18, -114), v3(-46, -8, -127), v3(-28, -2.5, -130), v3(SC.x - SR, -2, SC.z));
  const chute = new Path(ctrl, nX, X, 2.3);
  zones[Z.chute].probe = chute.at(chute.len * 0.3).p;
  tunnel(b, chute, { ...portalsA[9], floor: M.rubber, low: M.hazard, side: M.dark, high: M.dark, ceil: M.dark, strip: { mat: M.aqua, every: 5, on: 2 }, floorStrip: { mat: M.amber, every: 4, on: 1 }, rib: { mat: M.teal, every: 5, depth: 0.35, width: 0.5 }, pipes: [{ a: -2.6, b: 4.2, r: 0.2, mat: M.brass }, { a: 2.6, b: 4.2, r: 0.28, mat: M.teal }] });

  /* ------------------------------------------------------------ solarium */
  b.zone = Z.solarium;
  zones[Z.solarium] = { name: 'Solarium', air: 'pool', echo: 'hall', dust: 0.017, probe: v3(SC.x + 8, 3, SC.z + 8), exposure: 1.15, gain: 3.6, sun: { c: v3(SC.x, 6, SC.z), h: v3(26, 20, 26) } };
  beach(room, extra);

  // light puzzle: three mirrors that turn, many that only look busy
  const A = v3(SC.x, -3.6, SC.z), B = v3(-7, 4, SC.z - 9), C = v3(26, 1.5, SC.z + 9), R = v3(SC.x, 6.6, SC.z - SR + 0.6), src = v3(SC.x, 21, SC.z);
  const facing = (at: V3, from: V3, to: V3) => sub(to, at).norm().add(sub(from, at).norm()).norm();
  const mk = (at: V3, from: V3, targets: V3[], start: number, tint: MirrorDef['tint'], arm: V3): MirrorDef => ({ c: at, r: 1.7, normals: targets.map((t) => facing(at, from, t)), start, solution: targets.length - 1, tint, arm });
  const mirrors: MirrorDef[] = [
    mk(A, src, [v3(28, 6, -118), v3(20, 8, -150), v3(-4, 10, -118), B], 0, 'gold', v3(0, -1, 0)),
    mk(B, A, [v3(10, 12, -108), v3(30, 3, -140), v3(2, 12, -150), C], 1, 'aqua', v3(-0.9, 0, -0.35).norm()),
    mk(C, B, [v3(-10, 8, -116), v3(12, 16, -140), v3(-2, 0, -112), R], 0, 'coral', v3(0.93, 0, 0.35).norm()),
  ];
  for (const m of mirrors) if (m.tint !== 'gold') b.cyl(add(m.c, scale(m.arm, 1.2)), add(m.c, scale(m.arm, 7)), 0.28, 6, M.brass, { collide: false });
  const fixed: { c: V3; n: V3; r: number }[] = [];
  for (let i = 0; i < 34; i++) {
    const a = i * 2.399963, t = (i + 0.5) / 34, el = 0.12 + t * 1.05;
    const p = v3(SC.x + Math.sin(a) * Math.cos(el) * 21.4, 5 + Math.sin(el) * 16.4, SC.z + Math.cos(a) * Math.cos(el) * 21.4);
    if (p.dist(B) < 5 || p.dist(C) < 5 || p.dist(R) < 5) continue;
    const n = sub(v3(SC.x + rng.range(-9, 9), rng.range(-6, 6), SC.z + rng.range(-9, 9)), p).norm();
    fixed.push({ c: p, n, r: rng.range(0.8, 1.35) });
    b.cyl(add(p, scale(n, -0.15)), add(p, scale(sub(p, v3(SC.x, 5, SC.z)).norm(), 2.8)), 0.09, 4, M.brass, { collide: false, dens: 0.8 });
  }
  b.box(add(R, v3(0, 0, -0.2)), v3(1.6, 1.3, 0.5), M.brass);

  /* ------------------------------------------------------------ staff corridor */
  b.zone = Z.staff;
  zones[Z.staff] = { name: 'Staff corridor', air: 'vent', echo: 'room', dust: 0.02, probe: v3(64, 0, -60), exposure: 1.2, gain: 2.4 };
  const staff = new Path([v3(AR, -3, 0), v3(46, -3, 0), v3(59, -3, -9), v3(65, -2.5, -28), v3(65, 0, -68), v3(63, 0, -104), v3(55, -1.5, -124), v3(44, -2, -130), v3(SC.x + SR, -2, SC.z)], X, nX, 2.4);
  zones[Z.staff].probe = staff.at(staff.len * 0.5).p;
  tunnel(b, staff, { ...portalsA[3], floor: M.tile, low: M.dark, side: M.panel, high: M.panel, ceil: M.dark, strip: { mat: M.cool, every: 5, on: 1 }, rib: { mat: M.dark, every: 5, depth: 0.3, width: 0.4 }, pipes: [{ a: 1.9, b: 3.65, r: 0.25, mat: M.dark }, { a: 1.2, b: 3.7, r: 0.16, mat: M.brass }, { a: -2, b: 3.65, r: 0.3, mat: M.teal }] });

  /* ------------------------------------------------------------ dark duct */
  b.zone = Z.duct;
  zones[Z.duct] = { name: 'Service duct', air: 'duct', echo: 'tube', dust: 0.026, probe: v3(-8, -20, -204), exposure: 1.7, gain: 5 };
  const duct = new Path([v3(SC.x, -2, SC.z - SR), v3(SC.x, -2, -168), v3(12, -8, -183), v3(3, -15, -197), v3(-12, -21, -206), v3(-20, -27, -220), v3(-12, -31.5, -234), v3(-2, -32, -243), v3(0, -32, -250)], nZ, nZ, 2.2);
  zones[Z.duct].probe = duct.at(duct.len * 0.5).p;
  tunnel(b, duct, { ...portalsS[6], floor: M.grate, low: M.dark, side: M.dark, high: M.dark, ceil: M.dark, strip: { mat: M.red, every: 9, on: 1, phase: 4 }, floorStrip: { mat: M.amber, every: 12, on: 1 }, rib: { mat: M.dark, every: 4, depth: 0.35, width: 0.5 }, pipes: [{ a: 3.2, b: 1.6, r: 0.2, mat: M.brass }, { a: 3.25, b: 1.1, r: 0.14, mat: M.dark }, { a: -3.1, b: 2, r: 0.32, mat: M.dark }, { a: -1.2, b: 3.3, r: 0.2, mat: M.teal }] });

  /* ------------------------------------------------------------ baggage hall */
  b.zone = Z.hall;
  zones[Z.hall] = { name: 'Baggage hall', air: 'belt', echo: 'garage', dust: 0.026, probe: v3(0, -30, -275), exposure: 1.45, gain: 9 };
  const H = { x0: -34, x1: 34, z0: -302, z1: -250, y0: -44, y1: -18 };
  const hx = H.x1 - H.x0, hz = H.z1 - H.z0, hy = H.y1 - H.y0;
  const belt = { hw: 3.4, hh: 3.4, c: 1 };
  b.wall(v3(H.x1, H.y0, H.z1), nX, Y, hx, hy, { u: H.x1, v: 12, ...portalsS[6] }, { mat: M.dark });
  b.wall(v3(H.x0, H.y0, H.z0), X, Y, hx, hy, { u: -H.x0, v: 12, hw: 5, hh: 5, c: 2 }, { mat: M.dark });
  b.wall(v3(H.x0, H.y0, H.z1), nZ, Y, hz, hy, { u: H.z1 + 268, v: 18, ...belt }, { mat: M.dark });
  b.wall(v3(H.x1, H.y0, H.z0), pZ, Y, hz, hy, { u: -284 - H.z0, v: 18, ...belt }, { mat: M.dark });
  b.wall(v3(H.x0, H.y0, H.z1), X, nZ, hx, hz, null, { mat: M.grate });
  b.wall(v3(H.x0, H.y1, H.z0), X, pZ, hx, hz, null, { mat: M.dark });
  b.frame(v3(0, -32, H.z1), nZ, 3.6, 3.6, 1.2, 0.6, 0.5, M.hazard);
  b.frame(v3(0, -32, H.z0), pZ, 5, 5, 2, 0.8, 0.7, M.brass);
  b.frame(v3(H.x0, -26, -268), X, 3.4, 3.4, 1, 0.6, 0.5, M.hazard);
  b.frame(v3(H.x1, -26, -284), nX, 3.4, 3.4, 1, 0.6, 0.5, M.hazard);
  const beltSt = { ...belt, floor: M.rubber, low: M.hazard, side: M.dark, high: M.dark, ceil: M.dark };
  tunnel(b, new Path([v3(H.x0, -26, -268), v3(H.x0 - 16, -26, -268)], nX, nX, 2.3), beltSt);
  b.poly(v3(H.x0 - 16, -26, -268), nZ, Y, oct(3.4, 3.4, 1), { mat: M.rubber });
  tunnel(b, new Path([v3(H.x1, -26, -284), v3(H.x1 + 16, -26, -284)], X, X, 2.3), beltSt);
  b.poly(v3(H.x1 + 16, -26, -284), pZ, Y, oct(3.4, 3.4, 1), { mat: M.rubber });
  b.sign(v3(H.x0 + 0.2, -21.2, -268), X, 4, 0.9, 14); b.sign(v3(H.x1 - 0.2, -21.2, -284), nX, 4, 0.9, 15);
  b.sign(v3(0, -25.4, H.z0 + 0.4), pZ, 11, 1.2, 8); b.sign(v3(-20, -36, H.z0 + 0.3), pZ, 8, 1, 12);
  b.sign(v3(20, -30, H.z0 + 0.3), pZ, 9, 1, 11);
  // pillars, beams, hanging lamps
  for (const px of [-16, 16]) for (const pz of [-264, -288]) {
    b.box(v3(px, (H.y0 + H.y1) / 2, pz), v3(1.5, hy / 2, 1.5), M.dark, { faces: 'xXzZ' });
    b.box(v3(px, H.y0 + 1.4, pz), v3(1.75, 1.4, 1.75), M.hazard, { faces: 'xXzZY' });
    b.box(v3(px, -24, pz), v3(1.8, 0.4, 1.8), M.brass);
    for (const s of [-1, 1]) b.quad(v3(px + s * 1.52, -26.6, pz + s * 0.6), v3(px + s * 1.52, -26.6, pz - s * 0.6), v3(px + s * 1.52, -24.8, pz - s * 0.6), v3(px + s * 1.52, -24.8, pz + s * 0.6), { mat: M.amber });
  }
  for (const pz of [-264, -276, -288]) b.box(v3(0, H.y1 - 1, pz), v3(hx / 2, 0.8, 0.5), M.dark, { faces: 'yzZ' });
  for (const [lx, lz] of [[-8, -270], [8, -282], [-24, -290], [24, -262], [-24, -260], [24, -292], [0, -258], [-6, -294]] as const) {
    b.lathe(v3(lx, -25.5, lz), [[2.2, 0], [0.5, 1.1], [0.15, 1.4], [0.05, 7.4]], 24, [M.brass, M.brass, M.dark]);
    b.lathe(v3(lx, -25.5, lz), [[0.05, 0.9], [2.1, 0.02]], 24, M.rubber, { occlude: false });
    b.quad(v3(lx - 1, -25.2, lz - 1), v3(lx + 1, -25.2, lz - 1), v3(lx + 1, -25.2, lz + 1), v3(lx - 1, -25.2, lz + 1), { mat: M.warm });
  }
  // wall washers
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const z = -256.5 - i * 13, x = s < 0 ? H.x0 : H.x1;
    b.push(v3(x, -36.5, z), Quat.look(v3(s, 0, 0)));
    b.box(v3(0, 0, 0.25), v3(2.4, 0.25, 0.28), M.brass, { faces: 'xXyYZ' });
    b.quad(v3(-2.2, 0.27, 0.5), v3(2.2, 0.27, 0.5), v3(2.2, 0.27, 0.05), v3(-2.2, 0.27, 0.05), { mat: i % 2 ? M.amber : M.cool });
    b.pop();
  }
  // two luggage carousels
  for (const [x, z] of [[-10, -278], [11, -268]] as const) {
    const y = H.y0;
    b.lathe(v3(x, y, z), [[7, 0], [7, 1.2], [6.6, 1.5], [4.2, 1.9], [4, 2.6], [1.5, 3.6], [0.05, 3.7]], 48, [M.dark, M.brass, M.rubber, M.brass, M.dark, M.dark]);
    b.lathe(v3(x, y, z), [[4.02, 2.3], [3.98, 2.5]], 48, M.aqua, {});
    for (let i = 0; i < 9; i++) {
      const a = rng.range(0, TAU), s = rng.range(0.5, 0.9);
      b.box(v3(x + Math.sin(a) * 5.4, y + 1.7 + s, z + Math.cos(a) * 5.4), v3(s * 1.3, s, s * 0.5), rng.next() < 0.5 ? M.case : rng.next() < 0.5 ? M.cloth : M.teal, { q: Quat.axis(0, 1, 0, a), faces: 'xXzZY' });
    }
  }
  // container stacks
  for (const [x, z, n, r] of [[-27, -256, 3, 0.1], [27, -295, 3, 0], [-27, -282, 2, 0.05], [26, -272, 2, -0.1], [-22, -297, 1, 0.3], [4, -256.5, 1, 1.3]] as const)
    for (let i = 0; i < n; i++) b.box(v3(x + i * 0.3, H.y0 + 2.1 + i * 4.25, z), v3(3.2, 2.1, 2.4), i % 2 ? M.teal : M.hazard, { q: Quat.axis(0, 1, 0, r + i * 0.12), top: M.dark });
  // lost and found: a small niche behind a loose panel
  b.box(v3(-20, -40.5, H.z0 + 2), v3(4, 0.25, 2), M.dark);

  /* ------------------------------------------------------------ exit */
  b.zone = Z.exit;
  zones[Z.exit] = { name: 'Express lift', air: 'lift', echo: 'room', dust: 0.015, probe: v3(0, -32, -316), exposure: 1.2, gain: 1 };
  tunnel(b, new Path([v3(0, -32, H.z0), v3(0, -32, H.z0 - 30)], nZ, nZ, 2.3), { hw: 5, hh: 5, c: 2, floor: M.tile, low: M.brass, side: M.panel, high: M.panel, ceil: M.brass, strip: { mat: M.warm, every: 2, on: 1 }, rib: { mat: M.brass, every: 4, depth: 0.35, width: 0.5 } });
  b.poly(v3(0, -32, H.z0 - 30), X, Y, oct(5, 5, 2), { mat: M.wood });
  b.box(v3(0, -32, H.z0 - 29.6), v3(3.4, 3.8, 0.3), M.brass, { faces: 'xXyYZ' });

  /* ------------------------------------------------------------ sun and sky */
  const sun = v3(0.36, -0.86, 0.36).norm();
  b.lights.push({ kind: 'sun', d: sun, col: [7.6, 6.8, 5.6], spread: 0.02 });
  b.pack();

  const q0 = new Quat();
  const door = (id: string, name: string, c: V3, axis: V3, hw: number, hh: number, mode: 'staff' | 'locked' | 'auto', inside?: number) => ({ id, name, c, q: Quat.look(axis), hw, hh, mode, inside });
  return {
    name: 'Arrivals', b, zones, sun, props, signs: SIGN_TEXT,
    sky: [1.15, 1.35, 1.7], water: Ay0 + 0.45,
    paths: { dock: dockPath, chute, staff, duct },
    start: { p: v3(0, -3, 66), q: q0 },
    exit: { c: v3(0, -32, H.z0 - 24), r: 5 },
    navSeeds: [v3(0, -3, 60), v3(16, 0, 8), v3(SC.x + 8, 0, SC.z + 8), v3(0, -30, -275), v3(0, -32, -312)],
    navPaths: [dockPath, chute, staff, duct],
    doors: [
      door('staffA', 'Staff door, atrium', v3(AR + 1.2, -3, 0), X, 4, 4, 'staff', Z.staff),
      door('staffS', 'Staff door, solarium', v3(SC.x + SR + 1.2, -2, SC.z), X, 4, 4, 'staff'),
      door('duct', 'Service duct', v3(SC.x, -2, SC.z - SR - 1.2), nZ, 3.6, 3.6, 'locked'),
      door('chute', 'Luggage Express', v3(-AR - 1.2, -3, 0), nX, 5.5, 4.5, 'locked'),
      door('exit', 'Express lift', v3(0, -32, H.z0 - 1.4), nZ, 5, 5, 'locked'),
      door('hall', 'Baggage hall', v3(0, -32, H.z1 + 1.4), nZ, 3.6, 3.6, 'auto'),
    ],
    puzzle: { src, dir: v3(0, -1, 0), mirrors, fixed, target: R, targetR: 1.5, door: 'duct' },
    currents: [{ path: 'chute', r: 7, speed: 9, zone: Z.chute }],
    things: [{ id: 'bell', p: v3(17.5, -10.6, 10.1), shape: { r: 1.3 }, solid: false, visible: true }, ...extra.things], emitters: extra.emitters, lamps: extra.lamps,
    boosts: [0.06, 0.2, 0.34, 0.48, 0.62, 0.75, 0.86].map((t) => { const a = chute.at(t * chute.len); return { c: a.p, d: a.t, r: 4.6 }; }),
    obstacles: [
      { kind: 'bar', path: 'chute', s: 0.13, speed: 1.3, h: v3(5.4, 0.55, 0.4) },
      { kind: 'gate', path: 'chute', s: 0.27, speed: 0.9, h: v3(2.6, 4.4, 0.5), phase: 0 },
      { kind: 'bar', path: 'chute', s: 0.4, speed: -1.7, h: v3(5.4, 0.55, 0.4) },
      { kind: 'lift', path: 'chute', s: 0.54, speed: 1.1, h: v3(4.6, 1.7, 0.8), phase: 1 },
      { kind: 'gate', path: 'chute', s: 0.67, speed: 1.2, h: v3(2.6, 4.4, 0.5), phase: 2 },
      { kind: 'bar', path: 'chute', s: 0.8, speed: 2, h: v3(5.4, 0.55, 0.4) },
      { kind: 'lift', path: 'chute', s: 0.9, speed: 1.5, h: v3(4.6, 1.7, 0.8), phase: 0 },
    ],
    crates: [
      ...[[-9, -12.9, 21], [-11, -12.9, 20], [-10, -10.8, 20.6], [22, -12.9, -14], [20, -12.9, -16], [-22, 7.1, -17], [-24, 7.1, -14], [8, 7.1, 27], [10.4, 7.1, 26.4]].map(([x, y, z], i) => ({ c: v3(x, y, z), h: v3(1.05, 1.05, 1.05), q: Quat.axis(0, 1, 0, i * 0.7), drop: (['ammo', 'hound', 'shield', 'ammo', 'energy', 'hound', 'ammo', 'shield', 'ammo'] as const)[i] })),
      ...[[-6, -42.9, -290], [-4, -42.9, -292], [24, -42.9, -283], [22, -42.9, -281], [-28, -42.9, -270], [18, -42.9, -256], [15.6, -42.9, -256.4]].map(([x, y, z], i) => ({ c: v3(x, y, z), h: v3(1.05, 1.05, 1.05), q: Quat.axis(0, 1, 0, i * 0.9), drop: (['ammo', 'shield', 'hound', 'ammo', 'shield', 'ammo', 'energy'] as const)[i] })),
    ],
    pickups: [
      { kind: 'ammo', p: v3(0, -6, 50) }, { kind: 'hound', p: v3(3, -5.5, 44) },
      { kind: 'ammo', p: v3(-20, -10, -8) }, { kind: 'shield', p: v3(18, 10, 20) }, { kind: 'hound', p: v3(0, 20, 14) }, { kind: 'ammo', p: v3(12, -9, -22) },
      { kind: 'shield', p: v3(-20, -2, -130) }, { kind: 'ammo', p: v3(-24, -2, -130) },
      { kind: 'ammo', p: v3(24, -8, -140) }, { kind: 'hound', p: v3(0, 10, -118) }, { kind: 'shield', p: v3(16, -9, -146) }, { kind: 'energy', p: v3(-4, -9, -120) },
      { kind: 'ammo', p: v3(64, -1, -50) }, { kind: 'shield', p: v3(64, 0, -84) }, { kind: 'hound', p: v3(64, 0, -88) },
      { kind: 'ammo', p: v3(10, -3, -172) }, { kind: 'shield', p: v3(-18, -26, -216) }, { kind: 'hound', p: v3(-16, -29, -228) },
      { kind: 'ammo', p: v3(-26, -38, -262) }, { kind: 'ammo', p: v3(26, -38, -290) }, { kind: 'shield', p: v3(0, -24, -276) }, { kind: 'hound', p: v3(-20, -43, -299) }, { kind: 'hound', p: v3(-22, -43, -299) }, { kind: 'shield', p: v3(-18, -43, -299) },
    ],
    groups: {
      atrium: [
        { kind: 'porter', p: v3(-8, -9, -16) }, { kind: 'porter', p: v3(14, 2, -18) }, { kind: 'porter', p: v3(-18, 2, 6) }, { kind: 'gardener', p: v3(10, 16, 4) }, { kind: 'gardener', p: v3(-10, 14, -8) }, { kind: 'porter', p: v3(6, -9, -22) },
      ],
      atrium2: [{ kind: 'gardener', p: v3(50, -3, -1) }, { kind: 'gardener', p: v3(56, -3, -6) }, { kind: 'porter', p: v3(46, -3, 0) }, { kind: 'porter', p: v3(62, -3, -15) }, { kind: 'gardener', p: v3(65, -2.5, -26) }],
      solarium: [{ kind: 'porter', p: v3(16, -4, -146) }, { kind: 'gardener', p: v3(-4, 8, -120) }, { kind: 'gardener', p: v3(22, 8, -140) }, { kind: 'porter', p: v3(24, 4, -122) }, { kind: 'porter', p: v3(4, -6, -144) }],
      solarium2: [{ kind: 'gardener', p: v3(48, -2, -129) }, { kind: 'porter', p: v3(44, -2, -130) }, { kind: 'gardener', p: v3(54, -1.6, -125) }, { kind: 'gardener', p: v3(59, -1, -117) }],
      duct: [{ kind: 'gardener', p: v3(-6, -19, -203) }, { kind: 'gardener', p: v3(-19, -28, -224) }, { kind: 'gardener', p: v3(-20, -26.5, -219) }],
      hall: [{ kind: 'porter', p: v3(-10, -30, -286) }, { kind: 'porter', p: v3(14, -34, -290) }, { kind: 'gardener', p: v3(0, -23, -270) }, { kind: 'porter', p: v3(24, -30, -270) }, { kind: 'gardener', p: v3(-24, -28, -290) }],
      hall2: [{ kind: 'porter', p: v3(-46, -26, -268) }, { kind: 'gardener', p: v3(-42, -26, -268) }, { kind: 'gardener', p: v3(46, -26, -284) }, { kind: 'porter', p: v3(42, -26, -284) }, { kind: 'gardener', p: v3(-38, -26, -268) }, { kind: 'porter', p: v3(38, -26, -284) }],
      boss: [{ kind: 'head', p: v3(45, -26, -284) }, { kind: 'gardener', p: v3(-45, -26, -268) }, { kind: 'gardener', p: v3(-41, -26, -268) }, { kind: 'porter', p: v3(-37.5, -26, -268) }],
    },
    rooms: {
      atrium: { c: v3(0, 5, 0), r: 34 }, solarium: { c: v3(SC.x, 4, SC.z), r: 25 }, hall: { c: v3(0, -31, -276), r: 42 },
    },
    registry: v3(0, -34, -296),
  };
}

export const chapter: Chapter = { id: 'arrivals', no: 1, title: 'Arrivals', place: 'Dock 3 and atrium', build: buildArrivals, script: (w) => new ArrivalsScript(w) };
