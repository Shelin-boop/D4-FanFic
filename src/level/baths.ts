// Chapter 5, "The Baths": what stands, swims and waits in the rooms. The rooms themselves are in baths-rooms.ts.
import { Quat, V3, v3 } from '../core/math';
import type { Chapter } from './chapter';
import type { LevelDef } from './types';
import { BathsScript } from './baths-script';
import { CISTERN_WATER, HALL_WATER, SIGNS5, rooms } from './baths-rooms';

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
      { id: 'hall', y: HALL_WATER[0], box: { c: v3(0, 0, 25), h: v3(37, 12, 92) } },
      { id: 'cistern', y: CISTERN_WATER[0], box: { c: v3(-118, 0, 8), h: v3(30, 12, 20) } },
    ],
    currents: [{ path: 'slide', r: 6, speed: 24, zone: 7 }, { path: 'flow', r: 6, speed: 9, zone: 4 }],
    pickups: [...pick('ammo', [0, 5, 80])],
    rooms: { hall: { c: v3(0, 8, 0), r: 40 }, steam: { c: H.clone().add(v3(0, 6, 0)), r: 18 }, cistern: { c: v3(-118, 2, 8), r: 30 }, aquarium: { c: v3(80, 11, -26), r: 30 }, tower: { c: v3(TW.x, 12, TW.z), r: 12 }, quiet: { c: v3(48, 14, 6), r: 13 } },
  };
}
export const chapter: Chapter = { id: 'baths', no: 5, title: 'The Baths', place: 'Spa level', build, script: (w) => new BathsScript(w) };
void V3;
