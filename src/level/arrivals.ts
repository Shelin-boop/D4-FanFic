import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { LevelBuilder, Path, oct, tunnel } from './builder';
import { M } from './materials';
import { isProp } from './props';
import type { Chapter } from './chapter';
import { ArrivalsScript } from './arrivals-script';
import type { EmitterDef, LampDef, LevelDef, MirrorDef, PropDef, ThingDef } from './types';
import { COUNT } from './arrivals-carousel';
import { BOARD, dock } from './arrivals-dock';
import { SC, SR, beach, portalsS } from './arrivals-beach';
import { H, HOOP, LOST, baggage, lift, pipes, staff } from './arrivals-hall';
import { AR, Ay0, BAR, GUEST, POOL, ROOM, atrium, bar, guestRoom, portalsA } from './arrivals-atrium';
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
  zones[Z.atrium] = { name: 'Atrium', sees: [Z.atrium, Z.dock, Z.chute, Z.staff, Z.rooms], air: 'ice', echo: 'hall', dust: 0.008, probe: v3(12, 4, 12), exposure: 1, gain: 1.5, sun: { c: v3(0, 10, 0), h: v3(34, 25, 34) } };
  atrium(room, leaves); bar(room); guestRoom(room);

  /* ------------------------------------------------------------ dock */
  b.zone = Z.dock;
  zones[Z.rooms] = { name: 'Atrium', sees: [Z.rooms, Z.atrium, Z.dock, Z.staff], air: 'hall', echo: 'room', dust: 0.013, probe: BAR, exposure: 1.1, gain: 2.4, sun: { c: v3(0, 10, 0), h: v3(34, 25, 34) } };
  zones[Z.dock] = { name: 'Dock 3', sees: [Z.dock, Z.atrium, Z.rooms, Z.chute, Z.staff], air: 'dock', echo: 'garage', dust: 0.012, probe: v3(0, -3, 52), exposure: 1.1, gain: 2 };
  const dockPath = new Path([v3(0, -3, 74), v3(0, -3, 53), v3(0, -3, AR)], nZ, nZ, 2.1);
  dock(room, extra);

  /* ------------------------------------------------------------ luggage chute */
  b.zone = Z.chute;
  zones[Z.chute] = { name: 'Luggage Express', sees: [Z.chute, Z.atrium, Z.rooms, Z.dock, Z.solarium, Z.staff, Z.duct], air: 'wind', echo: 'tube', dust: 0.016, probe: v3(-92, -20, -30), exposure: 1.25, gain: 3.2 };
  const cx = -62, cz = -30, hr = 30;
  const ctrl = [v3(-AR, -3, 0), v3(-48, -3, 0)];
  for (let i = 0; i <= 10; i++) { const ph = (i / 8) * TAU; ctrl.push(v3(cx - hr * Math.sin(ph), -3 - 23 * (ph / TAU), cz + hr * Math.cos(ph))); }
  ctrl.push(v3(-91, -31, -62), v3(-84, -27, -92), v3(-68, -18, -114), v3(-46, -8, -127), v3(-28, -2.5, -130), v3(SC.x - SR, -2, SC.z));
  const chute = new Path(ctrl, nX, X, 2.3);
  zones[Z.chute].probe = chute.at(chute.len * 0.3).p;
  tunnel(b, chute, { ...portalsA[9], floor: M.rubber, low: M.hazard, side: M.dark, high: M.dark, ceil: M.dark, strip: { mat: M.aqua, every: 5, on: 2 }, floorStrip: { mat: M.amber, every: 4, on: 1 }, rib: { mat: M.teal, every: 5, depth: 0.35, width: 0.5 }, pipes: [{ a: -2.6, b: 4.2, r: 0.2, mat: M.brass }, { a: 2.6, b: 4.2, r: 0.28, mat: M.teal }] });

  /* ------------------------------------------------------------ solarium */
  b.zone = Z.solarium;
  zones[Z.solarium] = { name: 'Solarium', sees: [Z.solarium, Z.chute, Z.staff, Z.duct], air: 'pool', echo: 'hall', dust: 0.017, probe: v3(SC.x + 8, 3, SC.z + 8), exposure: 1.15, gain: 4, sun: { c: v3(SC.x, 6, SC.z), h: v3(26, 20, 26) } };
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
  zones[Z.staff] = { name: 'Staff corridor', sees: [Z.staff, Z.atrium, Z.rooms, Z.dock, Z.chute, Z.solarium, Z.duct], air: 'vent', echo: 'room', dust: 0.02, probe: v3(64, 0, -60), exposure: 1.2, gain: 4.2 };
  const staffPath = new Path([v3(AR, -3, 0), v3(46, -3, 0), v3(59, -3, -9), v3(65, -2.5, -28), v3(65, 0, -68), v3(63, 0, -104), v3(55, -1.5, -124), v3(44, -2, -130), v3(SC.x + SR, -2, SC.z)], X, nX, 2.4);
  zones[Z.staff].probe = staffPath.at(staffPath.len * 0.5).p;
  tunnel(b, staffPath, { ...portalsA[3], floor: M.tile, low: M.dark, side: M.panel, high: M.panel, ceil: M.dark, strip: { mat: M.cool, every: 5, on: 1 }, rib: { mat: M.dark, every: 5, depth: 0.3, width: 0.4 }, pipes: [{ a: 1.9, b: 3.65, r: 0.25, mat: M.dark }, { a: 1.2, b: 3.7, r: 0.16, mat: M.brass }, { a: -2, b: 3.65, r: 0.3, mat: M.teal }] });

  /* ------------------------------------------------------------ dark duct */
  b.zone = Z.duct;
  zones[Z.duct] = { name: 'Service duct', sees: [Z.duct, Z.solarium, Z.chute, Z.staff, Z.hall, Z.exit], air: 'duct', echo: 'tube', dust: 0.026, probe: v3(-8, -20, -204), exposure: 1.7, gain: 9 };
  const duct = new Path([v3(SC.x, -2, SC.z - SR), v3(SC.x, -2, -168), v3(12, -8, -183), v3(3, -15, -197), v3(-12, -21, -206), v3(-20, -27, -220), v3(-12, -31.5, -234), v3(-2, -32, -243), v3(0, -32, -250)], nZ, nZ, 2.2);
  zones[Z.duct].probe = duct.at(duct.len * 0.5).p;
  tunnel(b, duct, { ...portalsS[6], floor: M.grate, low: M.dark, side: M.dark, high: M.dark, ceil: M.dark, strip: { mat: M.red, every: 9, on: 1, phase: 4 }, floorStrip: { mat: M.amber, every: 12, on: 1 }, rib: { mat: M.dark, every: 4, depth: 0.35, width: 0.5 }, pipes: [{ a: 3.2, b: 1.6, r: 0.2, mat: M.brass }, { a: 3.25, b: 1.1, r: 0.14, mat: M.dark }, { a: -3.1, b: 2, r: 0.32, mat: M.dark }, { a: -1.2, b: 3.3, r: 0.2, mat: M.teal }] });

  /* ------------------------------------------------------------ baggage hall */
  b.zone = Z.hall;
  zones[Z.hall] = { name: 'Baggage hall', sees: [Z.hall, Z.duct, Z.exit], air: 'belt', echo: 'garage', dust: 0.026, probe: v3(0, -30, -275), exposure: 1.45, gain: 13 };
  baggage(room, extra);

  /* ------------------------------------------------------------ exit */
  zones[Z.exit] = { name: 'Express lift', sees: [Z.exit, Z.hall], air: 'lift', echo: 'room', dust: 0.015, probe: v3(0, -32, -316), exposure: 1.2, gain: 1.6 };
  lift(room); staff(room, staffPath, extra); pipes(room, duct, chute, extra);

  /* ------------------------------------------------------------ sun and sky */
  const sun = v3(0.36, -0.86, 0.36).norm();
  b.lights.push({ kind: 'sun', d: sun, col: [7.6, 6.8, 5.6], spread: 0.02 });
  b.pack();

  // centre lines through the side rooms: nodes for the machines and light probes for the furniture
  const rooms = [1, 2, 4, 5, 7, 8, 10, 11].map((k) => { const { d } = side(k), y = Ay0 + 3.2; return new Path([add(scale(d, 27), v3(0, y, 0)), add(scale(d, k === 11 ? 43 : 36.5), v3(0, y, 0))], d, d, 2); });
  { const d = side(ROOM).d; rooms.push(new Path([add(GUEST, add(scale(d, -4), v3(0, 2.3, 0))), add(GUEST, add(scale(d, 6), v3(0, 2.4, 0)))], d, d, 2)); }
  rooms.push(new Path([add(LOST, v3(0, 3.4, 4)), add(LOST, v3(0, 4.6, -13))], nZ, nZ, 2));

  // luggage tags hang in the air, off the direct way
  const inRoom = (k: number, y: number, R: number) => add(scale(side(k).d, R), v3(0, Ay0 + y, 0));
  const tags = [v3(0, -8.6, 71), inRoom(11, 2.6, 43), inRoom(7, 3.4, 36), v3(0, 9.5, -28), v3(-17, 15.5, 14), v3(-4, -9.8, -178), v3(SC.x - 14, -8.6, SC.z + 13), v3(SC.x + 3, 17, SC.z + 10), v3(65, 1.5, -66), add(LOST, v3(6, 3.6, -13)), v3(29, -31, -298)];
  const q0 = new Quat();
  const door = (id: string, name: string, c: V3, axis: V3, hw: number, hh: number, mode: 'staff' | 'locked' | 'auto', inside?: number) => ({ id, name, c, q: Quat.look(axis), hw, hh, mode, inside });
  return {
    name: 'Arrivals', b, zones, sun, props: props.filter((p) => isProp(p.m)), signs: SIGN_TEXT,
    sky: [1.15, 1.35, 1.7], water: POOL,
    // only the light that the pool throws on the walls: the surface itself is part of the walls and reflects
    waters: [{ id: 'nets', y: POOL, box: { c: v3(0, Ay0 - 6, 0), h: v3(0.01, 0.01, 0.01) }, light: { zones: [Z.atrium], color: [0.8, 1, 0.92], power: 0.5, size: 7, reach: 7, above: 0.4 } }],
    paths: { dock: dockPath, chute, staff: staffPath, duct },
    start: { p: v3(0, -3, 66), q: q0 },
    exit: { c: v3(0, -32, H.z0 - 24), r: 5 },
    navSeeds: [v3(0, -3, 60), v3(16, 0, 8), v3(SC.x + 8, 0, SC.z + 8), v3(0, -30, -275), v3(0, -32, -312)],
    navPaths: [dockPath, chute, staffPath, duct, ...rooms],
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
      ...[[-11, -42.9, -291], [-13, -42.9, -292.5], [22, -42.9, -279], [20, -42.9, -280], [-28, -42.9, -270], [18, -42.9, -256], [15.6, -42.9, -256.4]].map(([x, y, z], i) => ({ c: v3(x, y, z), h: v3(1.05, 1.05, 1.05), q: Quat.axis(0, 1, 0, i * 0.9), drop: (['ammo', 'shield', 'hound', 'ammo', 'shield', 'ammo', 'energy'] as const)[i] })),
    ],
    pickups: [
      { kind: 'ammo', p: v3(0, -6, 50) }, { kind: 'hound', p: v3(3, -5.5, 44) },
      { kind: 'ammo', p: v3(-20, -10, -8) }, { kind: 'shield', p: v3(18, 10, 20) }, { kind: 'hound', p: v3(0, 20, 14) }, { kind: 'ammo', p: v3(12, -9, -22) },
      { kind: 'shield', p: v3(-20, -2, -130) }, { kind: 'ammo', p: v3(-24, -2, -130) },
      { kind: 'ammo', p: v3(24, -8, -140) }, { kind: 'hound', p: v3(0, 10, -118) }, { kind: 'shield', p: v3(16, -9, -146) }, { kind: 'energy', p: v3(-4, -9, -120) },
      { kind: 'ammo', p: v3(64, -1, -50) }, { kind: 'shield', p: v3(64, 0, -84) }, { kind: 'hound', p: v3(64, 0, -88) },
      { kind: 'ammo', p: v3(10, -3, -172) }, { kind: 'shield', p: v3(-18, -26, -216) }, { kind: 'hound', p: v3(-16, -29, -228) },
      { kind: 'ammo', p: v3(-26, -38, -262) }, { kind: 'ammo', p: v3(26, -38, -290) }, { kind: 'shield', p: v3(0, -24, -276) }, { kind: 'hound', p: add(LOST, v3(-5, 2, -7)) }, { kind: 'hound', p: add(LOST, v3(-5, 2, -9)) }, { kind: 'shield', p: add(LOST, v3(5, 2, -6)) },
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
    registry: v3(-5.2, -31.9, -298), workshop: { p: HOOP, q: Quat.look(nZ) }, tags, screens: [BOARD, COUNT],
    hums: [{ what: 'fountain', p: v3(0, Ay0 + 2, 0) }, { what: 'clock', p: v3(17.5, -8, 10.1) }, { what: 'fridge', p: BAR }],
  };
}

export const chapter: Chapter = { id: 'arrivals', no: 1, title: 'Arrivals', place: 'Dock 3 and atrium', build: buildArrivals, script: (w) => new ArrivalsScript(w) };
