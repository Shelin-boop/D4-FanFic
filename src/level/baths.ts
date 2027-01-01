// Chapter 5, "The Baths": what stands, swims and waits in the rooms. The rooms themselves are in baths-rooms.ts.
import { Quat, Rng, v3 } from '../core/math';
import type { Chapter } from './chapter';
import { furniture } from './baths-furniture';
import type { EmitterDef, LampDef, LevelDef, PropDef, ThingDef } from './types';
import { BathsScript } from './baths-script';
import { CISTERN_WATER, HALL_WATER, SIGNS5, TUBES, TUBE_GOAL, TUBE_Y, VALVES, WELL_E, WELL_N, rooms } from './baths-rooms';

function build(): LevelDef {
  const r = rooms(), { paths: P, H, TW } = r, look = (x: number, y: number, z: number) => Quat.look(v3(x, y, z));
  const pick = (kind: 'ammo' | 'hound' | 'shield' | 'energy', ...at: [number, number, number][]) => at.map(([x, y, z]) => ({ kind, p: v3(x, y, z) }));
  return {
    name: 'The Baths', b: r.b, zones: r.zones, sun: r.sun, sky: r.sky, paths: P, signs: SIGNS5,
    start: { p: v3(0, 5, 107), q: new Quat() }, exit: { c: v3(0, 15, -86), r: 5 },
    navSeeds: [v3(0, 5, 78), v3(4, 8, 4), v3(H.x + 9, 11, H.z), v3(-113, 3, 3), v3(TW.x + 1, 12, TW.z), v3(48, 14.5, 6.5), v3(0, 15, -76)],
    navPaths: [P.enter, P.toH, P.toC, P.vent, P.flow, P.toA, P.glass, P.toT, P.slide, P.toQ, P.out],
    doors: [
      { id: 'steam', name: 'Steam bath', c: v3(-28.4, 4.6, -30), q: look(-1, 0, 0), hw: 4, hh: 4, mode: 'auto' },
      { id: 'overflow', name: 'Cistern, overflow', c: v3(-113, 4.6, 29.4), q: look(0, 0, 1), hw: 4, hh: 4, mode: 'locked' },
      { id: 'aquarium', name: 'Aquarium', c: v3(28.4, 4.6, -18), q: look(1, 0, 0), hw: 4, hh: 4, mode: 'locked' },
      { id: 'slide', name: 'Water slide', c: v3(130, 54, -11.6), q: look(0, 0, 1), hw: 3.1, hh: 3.1, mode: 'auto' },
      { id: 'gate', name: 'Upper gate, Grand Bath', c: v3(0, 15, -61.4), q: new Quat(), hw: 4, hh: 4, mode: 'locked' },
    ],
    waters: [
      { id: 'hall', y: HALL_WATER[0], box: { c: v3(0, 0, -6), h: v3(37, 12, 61) }, light: { zones: [1], color: [0.55, 1, 0.92], power: 1.1, size: 6, reach: 10, above: 0.4 } },
      // the same water one door further, a sheet of its own because the light is another one there
      { id: 'change', y: HALL_WATER[0], box: { c: v3(0, 0, 86), h: v3(14, 12, 31) }, light: { zones: [0], color: [0.3, 1, 0.8], power: 0.35, size: 5, reach: 6, above: 0.5 } },
      { id: 'cistern', y: CISTERN_WATER[0], box: { c: v3(-118, 0, 8), h: v3(30, 12, 20) }, light: { zones: [3], color: [0.35, 1, 0.85], power: 0.7, size: 8, reach: 7, above: 0.26 } },
      // the sea behind the glass: only its light, nobody swims in it
      { id: 'tank', y: 28, box: { c: v3(81, 0, -60), h: v3(0.01, 0.01, 0.01) }, light: { zones: [5], color: [0.4, 0.85, 1], power: 1.5, size: 7 } },
    ],
    currents: [{ path: 'slide', r: 6, speed: 24, zone: 7 }, { path: 'flow', r: 6, speed: 9, zone: 4 }],
    boosts: [0.05, 0.2, 0.34, 0.48, 0.62, 0.76].map((t) => { const a = P.slide.at(t * P.slide.len); return { c: a.p, d: a.t, r: 4 }; }),
    things: things(r), lamps: lamps(), emitters: emitters(r), props: furniture(r), tags: TAGS, workshop: { p: v3(TW.x + 4.6, 11.4, TW.z - 4.6), q: look(-1, 0, 0) },
    hums: [{ what: 'cascade', p: v3(0, 3, -46) }, { what: 'pump', p: v3(-118, 0, 1) }, { what: 'aquarium', p: v3(81, 8, -24) }, { what: 'fountain', p: v3(H.x, 6, H.z) }],
    crates: [[8, 1.06, 41], [-13, 1.06, 39], [14, 1.06, -40.5], [-23.5, 11.06, -6], [23.5, 11.06, 26], [-22, 11.06, -42], [8, 1.06, 94]].map(([x, y, z], i) => ({ c: v3(x, y, z), h: v3(1.05, 1.05, 1.05), q: Quat.axis(0, 1, 0, i * 0.8), drop: (['ammo', 'shield', 'hound', 'ammo', 'shield', 'ammo', 'energy'] as const)[i] })),
    pickups: [
      ...pick('ammo', [4, 5, 80], [-21, 13, 12], [21, 4, 36], [0, -4, 10], [H.x - 6, 12, H.z + 8], [-104, 8, 57], [-134, 1, 18], [22, 13, -30], [70, 10.5, -22.8], [TW.x, 24, TW.z], [-120, 10, -57], [0, 15, -70]),
      ...pick('hound', [-4, 5, 66], [-22, 4, 42], [21, 13, -42], [-102, 1, -4], [H.x + 4, 12, H.z - 10], [102, 11.8, -25.2], [-75, 12.5, -66], [-6, -4, -20]),
      ...pick('shield', [0, 5, 60], [22, 4, -40], [-21, 13, -20], [H.x, 14, H.z], [-140, 1, 20], [-76, 11, 56], [86, 11.4, -26], [TW.x + 3, 38, TW.z], [22, 13, 18], [-142, 6, -30]),
      ...pick('energy', [-21, 4, 6], [TW.x, 50, TW.z], [-90, 9, 56]),
    ],
    groups: {
      change: [{ kind: 'porter', p: v3(0, 6, 64) }, { kind: 'bellhop', p: v3(-6, 6.4, 60) }, { kind: 'bellhop', p: v3(6, 6.4, 60) }],
      drain: [{ kind: 'porter', p: v3(-112, 5, 41) }, { kind: 'porter', p: v3(-109, 5.6, 46) }, { kind: 'gardener', p: v3(-104, 6.6, 51) }],
      // the shaft is high enough for a Lifeguard: it sits above the slide and looks straight down
      tower: [{ kind: 'lifeguard', p: v3(TW.x - 3, 57, TW.z + 4) }, { kind: 'bellhop', p: v3(TW.x + 5, 30, TW.z) }, { kind: 'bellhop', p: v3(TW.x - 5, 37, TW.z - 3) }, { kind: 'bellhop', p: v3(TW.x, 44, TW.z + 5) }],
      first: [{ kind: 'lifeguard', p: v3(0, 14, -42), guard: 'steam' }, { kind: 'porter', p: v3(-20, 4, -20), guard: 'steam' }, { kind: 'porter', p: v3(-14, 5, -34), guard: 'steam' }, { kind: 'gardener', p: v3(-22, 13.5, -30), guard: 'steam' }, { kind: 'gardener', p: v3(14, 8, -8) }],
      steam: [{ kind: 'gardener', p: v3(H.x, 9, H.z + 10) }, { kind: 'gardener', p: v3(H.x - 8, 12, H.z - 6) }, { kind: 'bellhop', p: v3(H.x - 4, 15, H.z + 2) }],
      second: [{ kind: 'lifeguard', p: v3(0, 14, -40), guard: 'aquarium' }, { kind: 'lifeguard', p: v3(12, 15, 38), guard: 'aquarium' }, { kind: 'porter', p: v3(20, 5, -28), guard: 'aquarium' }, { kind: 'bellhop', p: v3(8, 7, -10), guard: 'aquarium' }, { kind: 'bellhop', p: v3(14, 9, -24), guard: 'aquarium' }, { kind: 'porter', p: v3(6, 6, -26), guard: 'aquarium' }],
      manager: [{ kind: 'manager', p: v3(0, 15, -56), leaves: 0.55, exit: v3(0, 15, -72) }],
      night: [{ kind: 'bellhop', p: v3(-20, 14, -10) }, { kind: 'bellhop', p: v3(20, 14, 10) }],
    },
    rooms: { hall: { c: v3(0, 8, 0), r: 40 }, steam: { c: H.clone().add(v3(0, 6, 0)), r: 18 }, cistern: { c: v3(-118, 2, 8), r: 30 }, aquarium: { c: v3(80, 11, -26), r: 30 }, tower: { c: v3(TW.x, 12, TW.z), r: 12 }, quiet: { c: v3(48, 14, 6), r: 13 } },
  };
}
type Rooms = ReturnType<typeof rooms>;
const TAGS = [v3(-8.2, 3.8, 94), v3(24.6, 2, 45), v3(-25, 13, -45), v3(0, -5.6, -31), v3(0, 12, -57), v3(-64, 8.3, -13.8), v3(-146, 3, 26), v3(-125.2, 9, -52.2), v3(61.5, 12, 13), v3(137.6, 8.4, -30.6), v3(9.4, -3.4, 30)];

/** Everything that moves. */
function things(r: Rooms): ThingDef[] {
  const T: ThingDef[] = [], rng = new Rng(7), names = ['gold', 'aqua', 'coral'], ball = (r0: number) => ({ r: r0 });
  // the puzzle in the cistern
  VALVES.forEach((p, i) => T.push({ id: 'valve' + i, p, q: new Quat(0, 1, 0, 0), shape: ball(1.35), model: 'wheel-' + names[i], glow: 1, data: { q: new Quat(0, 1, 0, 0) } }));
  TUBES.forEach((c, i) => {
    T.push({ id: 'fill' + i, p: v3(c.x, 0, c.z), shape: { h: v3(0.1, 0.1, 0.1) }, solid: false, model: 'fill-' + names[i], glow: 1 }, { id: 'float' + i, p: v3(c.x, 2, c.z), shape: { h: v3(0.1, 0.1, 0.1) }, solid: false, model: 'float-' + names[i], glow: 1 });
    T.push({ id: 'mark' + i, p: v3(c.x, TUBE_Y[TUBE_GOAL[i]] + 0.05, c.z), shape: { h: v3(0.1, 0.1, 0.1) }, solid: false, model: 'mark-' + names[i], glow: 0.3 });
    T.push({ id: 'bolt' + i, p: v3(-113, 2.4 + i * 2.1, 27.3), shape: { h: v3(4.6, 0.4, 0.3) }, model: 'bolt-' + names[i], glow: 1, data: { x: -113 } });
  });
  // the great hall
  for (const [id, w, top] of [['floatE', WELL_E, HALL_WATER[1]], ['floatN', WELL_N, HALL_WATER[3]]] as const) T.push({ id, p: v3(w.x, -0.2, w.z), shape: ball(1.3), model: 'ballcock', data: { float: 'rail', rest: -4.4, top: top + 0.35, r: 1.3 } });
  T.push({ id: 'duck', p: v3(-3, 0.2, 14), q: Quat.axis(0, 1, 0, 2.6), shape: ball(1.7), solid: false, model: 'duck', data: { float: 'duck', r: 1.7, sit: 0.55, rest: 1.05, phase: 1, yaw: 2.6 } });
  T.push({ id: 'ball', p: v3(0, 0.6, -4), shape: ball(1.3), solid: false, model: 'beachball', data: { float: 'ball', r: 1.3, sit: 0.8, rest: 1.3 } });
  for (const s of [-1, 1]) T.push({ id: 'goal' + s, p: v3(0, 0, s * 31.6), q: Quat.axis(0, 1, 0, s > 0 ? Math.PI : 0), shape: { h: v3(0.1, 0.1, 0.1) }, solid: false, model: 'goal', data: { float: 'goal' } });
  for (let i = 0; i < 6; i++) T.push({ id: 'digit' + i, p: v3(15.95, 9.9, 8.35), q: Quat.axis(0, 1, 0, -Math.PI / 2), shape: { h: v3(0.1, 0.1, 0.1) }, solid: false, model: 'digit' + i, glow: 1, visible: i === 0 });
  let n = 0; const drift = (m: string, x: number, z: number, y0: number, yaw: number, scale: number, r0: number, sit: number) => T.push({ id: 'drift' + n, p: v3(x, y0, z), q: Quat.axis(0, 1, 0, yaw), shape: ball(r0), solid: false, model: m, scale, data: { float: 'drift', r: r0, sit, rest: 0, phase: n++ * 1.7, yaw } });
  for (const s of [-1, 1]) for (const z of [-21, -14.5, 3.5, 10, 21, 27.5]) { drift('deck', s * 13.6, z, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2, 1.25, 0.9, -0.15); }
  for (const [x, z] of [[5, 24], [-6, -18], [7, -12], [-5, 2], [3, -26], [-8, 28]] as const) drift('swimring', x, z, -0.8, rng.range(0, 6), 1.9, 0.8, -0.12);
  // aquarium
  // the feeder on the roof of the glass tunnel, its ring hangs inside
  { const g = r.paths.glass.pts, p = g.reduce((a, q) => (Math.abs(q.x - 76.5) < Math.abs(a.x - 76.5) ? q : a)).clone().add(v3(0, 4, 0)); T.push({ id: 'feeder', p, shape: { h: v3(0.5, 0.7, 0.5) }, solid: false, model: 'feeder' }, { id: 'feedring', p: p.clone().add(v3(0, -0.6, 0)), shape: ball(0.95), solid: false, model: 'feedring', glow: 1, data: { at: p.clone().add(v3(0, -0.6, 0)) } });
    for (let i = 0; i < 6; i++) T.push({ id: 'food' + i, p: p.clone(), shape: { h: v3(0.1, 0.1, 0.1) }, solid: false, model: 'food', visible: false });
    for (let i = 0; i < 4; i++) T.push({ id: 'sardines' + i, p: v3(80, 11, -26.5), shape: { h: v3(0.1, 0.1, 0.1) }, solid: false, model: 'sardines' + i }); }
  const c = v3(81, 0, -24), fish = (m: string, scale: number, a: number, b: number, y: number, h: number, s: number, o: number, off = v3(), w = 0.6) => T.push({ id: 'fish' + n++, p: c.clone(), shape: ball(0.5), solid: false, model: m, scale, tint: [1.7, 1.7, 1.7], data: { swim: { a, b, y, h, s, o, c, off, w }, flat: m === 'manta' } });
  fish('whaleshark', 1.65, 19.8, 12.6, 6.8, 14.4, 0.115, 0.4, v3(), 0.8); fish('hammerhead', 1.5, 27, 14, 4, 18, -0.2, 2.1); fish('manta', 1.1, 20, 12.5, 11, 11.5, 0.17, 3.9, v3(), 1.4); fish('manta', 0.85, 25, 14, 15, 7, 0.19, 5.2, v3(), 1); fish('sunfish', 1.25, 26, 14.5, 13, 9, -0.09, 0.2); fish('fishWrasse', 1.6, 24, 11, 3, 17, 0.24, 1.2);
  const kinds = ['fishTang', 'fishYellow', 'fishRegal', 'fishButterfly', 'fishSnapper', 'fishBat'];
  for (let k = 0; k < 6; k++) { const a = rng.range(19, 27), b = rng.range(10.5, 14.5), y = rng.range(3, 9), s = rng.range(0.16, 0.3) * (k % 2 ? 1 : -1), o = rng.range(0, 6), h = Math.max(0, 20 - y); for (let i = 0; i < 8; i++) fish(kinds[k], rng.range(2.2, 3.1), a, b, y, h, s, o + rng.range(-0.07, 0.07), v3(rng.range(-1.6, 1.6), rng.range(-1.3, 1.3), rng.range(-1.4, 1.4)), 0.4); }
  // the machine in the quiet room, and a loose grille in the steam bath
  const M0 = v3(42, r.R.y0, 6.5); T.push({ id: 'massage', p: M0, q: Quat.axis(0, 1, 0, Math.PI / 2), shape: { h: v3(3.4, 0.98, 2.4) }, model: 'massage' }); for (const s of [0, 1]) T.push({ id: 'roller' + s, p: v3(M0.x, M0.y + 6.2, M0.z + (s ? 1 : -1) * 0.9), shape: { h: v3(0.1, 0.1, 0.1) }, solid: false, model: 'roller' });
  T.push({ id: 'grille', p: v3(r.H.x, 11.8, r.H.z - 18.3), shape: { h: v3(2.8, 2.8, 0.2) }, hp: 40, model: 'grille' });
  return T;
}
/** Live lamps. The ones called night only burn after dark. */
function lamps(): LampDef[] {
  const L: LampDef[] = [];
  for (const s of [-1, 1]) for (const z of [-28, -16.8, -5.6, 5.6, 16.8, 28]) L.push({ id: `night-pool${s}${z}`, p: v3(s * 8, -2.2, z), color: [0.12, 0.8, 1], power: 13, range: 15, on: false });
  for (const s of [-1, 1]) for (const z of [-36, -12, 12, 36]) L.push({ id: `night-wall${s}${z}`, p: v3(s * 15.2, 8.2, z), color: [1, 0.5, 0.16], power: 6, range: 12, on: false });
  // a shaft of daylight on the hot stone, embers around it
  L.push({ id: 'dome', p: v3(-64, 25.5, -30), color: [0.85, 0.95, 1], power: 60, range: 24, spot: v3(0, -1, 0), angle: 17, beam: 0.8, cast: true });
  for (const k of [1, 3, 5, 7]) { const a = (k * Math.PI) / 4; L.push({ id: 'ember' + k, p: v3(-64 + Math.sin(a) * 14.5, 6.6, -30 + Math.cos(a) * 14.5), color: [1, 0.42, 0.14], power: 9, range: 10 }); }
  // light that falls into the sea from above, on both sides of the glass
  for (const [i, [x, z]] of ([[62, -36], [80, -12], [98, -36]] as const).entries()) L.push({ id: 'sea' + i, p: v3(x, 27, z), color: [0.35, 0.85, 1], power: 90, range: 30, spot: v3(0.06, -1, i % 2 ? 0.05 : -0.05), angle: 16, beam: 0.7 });
  L.push({ id: 'belly', p: v3(80, 16, -26.5), color: [0.55, 0.9, 1], power: 5, range: 17, spot: v3(0, 1, 0), angle: 74, on: false });
  L.push({ id: 'top', p: v3(130, 57, -20), color: [1, 0.72, 0.45], power: 26, range: 14 }, { id: 'lobby', p: v3(130, 13, -23), color: [1, 0.78, 0.55], power: 18, range: 13 });
  // reading lamps in the quiet room, and the sea that shines through its window
  for (const [i, [x, z]] of ([[36.4, 12.2], [48.2, 0.6], [60.8, 0.6]] as const).entries()) L.push({ id: 'read' + i, p: v3(x, 13.6, z), color: [1, 0.68, 0.36], power: 6, range: 11 });
  L.push({ id: 'window', p: v3(55, 14.5, 1.5), color: [0.2, 0.75, 1], power: 8, range: 11 });
  L.push({ id: 'night-gate', p: v3(0, 13, -55), color: [1, 0.55, 0.2], power: 40, range: 14, on: false });
  TUBES.forEach((t, i) => L.push({ id: 'tube' + i, p: v3(t.x, 3.5, t.z - 3), color: ([[1, 0.62, 0.15], [0.12, 0.85, 1], [1, 0.32, 0.22]] as const)[i] as any, power: 14, range: 11 }));
  return L;
}
function emitters(r: Rooms): EmitterDef[] {
  const E: EmitterDef[] = [], H = r.H;
  for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; E.push({ kind: 'steam', p: v3(H.x + Math.sin(a) * 8.5, H.y + 0.6, H.z + Math.cos(a) * 8.5), rate: 1, size: 2.4 }); }
  for (const s of [-1, 1]) for (const z of [-30, 0, 30]) E.push({ kind: 'steam', p: v3(s * 6, -0.4, z), rate: 0.35, size: 2.2 });
  for (const x of [-138, -123, -98]) E.push({ kind: 'drip', p: v3(x, 11.5, x === -123 ? 23 : 13), rate: 1 });
  for (const [x, z] of [[62, -34], [75, -11], [92, -38], [104, -12]]) E.push({ kind: 'bubbles', p: v3(x, -1, z), d: v3(0, 1, 0), rate: 1 });
  E.push({ id: 'feed', kind: 'bubbles', p: v3(76.5, 16.4, -25), d: v3(0, 1, 0), rate: 5, size: 2, on: false });
  E.push({ kind: 'drip', p: v3(-98, 11, 55) }, { kind: 'steam', p: v3(-130, 7.5, -50), rate: 0.6, size: 1.6 }, { kind: 'leaves', p: v3(18, 18, 0), rate: 0.2 });
  return E;
}

export const chapter: Chapter = { id: 'baths', no: 5, title: 'The Baths', place: 'Spa level', build, script: (w) => new BathsScript(w) };
