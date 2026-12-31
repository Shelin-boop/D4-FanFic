import { Quat, V3, add, scale, v3 } from '../core/math';
import { LevelBuilder } from './builder';
import type { Chapter } from './chapter';
import type { LevelDef, PickupKind } from './types';
import { ENTRY, HZ, LOCK, LOG, LOGDOOR, ROSE, SIDE, SIGNS6, WELL, WR, Z, buildRooms } from './switchboard-rooms';
import { SwitchboardScript } from './switchboard-script';
import { BAR, BAR_END, BAT } from './switchboard-wires';
import { WALL } from './switchboard-log';
import { props } from './switchboard-furniture';
import { TAGS, emitters, hums, lamps } from './switchboard-lights';
import { things } from './switchboard-things';

/** Chapter 6, "The Switchboard": a telephone exchange like a cathedral, three power puzzles, the door log and the flight from the flood. */
function build(): LevelDef {
  const b = new LevelBuilder(), R = buildRooms(b), zones: LevelDef['zones'] = [], P = R.paths;
  zones[Z.lift] = { name: 'Lift lobby', probe: v3(0, -13, 64), exposure: 1.1, gain: 2, sees: [Z.hall], air: 'lift', echo: 'room', dust: 0.012 };
  zones[Z.hall] = { name: 'Telephone exchange', probe: v3(0, 0, 8), exposure: 1.1, gain: 2.4, sees: [Z.lift, Z.battery, Z.long, Z.calls, Z.log, Z.riser], air: 'relays', echo: 'dome', dust: 0.024 };
  zones[Z.battery] = { name: 'Battery room', probe: v3(BAT.x + 9, -8, BAT.z + 7), exposure: 1.15, gain: 2.8, sees: [Z.hall, Z.calls], air: 'relays', echo: 'hall', dust: 0.02 };
  zones[Z.long] = { name: 'Long Distance', probe: v3(70, 3, -14), exposure: 1.2, gain: 4, sees: [Z.hall, Z.calls], air: 'relays', echo: 'tube', dust: 0.02 };
  zones[Z.calls] = { name: 'Unanswered calls', probe: v3(50, -13, 21), exposure: 1.2, gain: 2.6, sees: [Z.hall, Z.long, Z.battery], air: 'none', mood: 'none', echo: 'room', dust: 0.015 };
  zones[Z.log] = { name: 'Door log', probe: v3(0, -11, -64), exposure: 1.2, gain: 2.7, sees: [Z.hall, Z.lift], air: 'none', mood: 'none', echo: 'room', dust: 0.015 };
  zones[Z.riser] = { name: 'Cable riser', probe: P.riser.at(P.riser.len * 0.5).p, exposure: 1.3, gain: 1.6, sees: [Z.hall, Z.floor], air: 'flood', echo: 'tube', dust: 0.02 };
  zones[Z.floor] = { name: 'Guest floor 4', probe: P.floor.at(P.floor.len * 0.5).p, exposure: 1.2, gain: 1.6, sees: [Z.riser, Z.stairs], air: 'flood', echo: 'tube', dust: 0.015 };
  zones[Z.stairs] = { name: 'Grand staircase', probe: v3(WELL.x, 185, WELL.z), exposure: 1.2, gain: 1.7, sees: [Z.floor, Z.main], air: 'flood', echo: 'hall', dust: 0.02 };
  zones[Z.main] = { name: 'Water main', probe: P.main.at(P.main.len * 0.5).p, exposure: 1.3, gain: 1.8, sees: [Z.stairs, Z.lock], air: 'flood', echo: 'tube', dust: 0.015 };
  zones[Z.lock] = { name: 'Lock 2', probe: v3(LOCK.x, LOCK.y, LOCK.z), exposure: 1.3, gain: 2.4, sees: [Z.main], air: 'flood', echo: 'hall', dust: 0.02 };
  b.pack();
  const door = (id: string, name: string, c: V3, axis: V3, hw: number, hh: number, mode: 'staff' | 'locked' | 'auto') => ({ id, name, c, q: Quat.look(axis), hw, hh, mode });
  const X = v3(1, 0, 0), nZ = v3(0, 0, -1), pZ = v3(0, 0, 1);
  const pick = (kind: PickupKind, ...p: [number, number, number][]) => p.map(([x, y, z]) => ({ kind, p: v3(x, y, z) }));
  const main = P.main, onMain = [0.08, 0.2, 0.32, 0.44, 0.6, 0.72, 0.84, 0.94];
  return {
    name: 'The Switchboard', b, zones, sun: v3(0, -1, 0), sky: [0, 0, 0], paths: P, signs: SIGNS6,
    start: { p: v3(0, -13, 70), q: new Quat() }, exit: { c: v3(LOCK.x, LOCK.y, LOCK.z - 6), r: 7 },
    navSeeds: [v3(8, 0, 8), v3(-20, -12, 8), v3(20, -12, 8), v3(-20, 4, 8), v3(20, 4, 8), v3(BAT.x + 9, -8, BAT.z), v3(70, 3, -14), v3(BAR_END + 16, 2, -10), v3(50, -13, 21), v3(0, -11, -66), v3(WELL.x, 180, WELL.z), v3(LOCK.x, LOCK.y, LOCK.z)],
    navPaths: [P.lift, P.battery, P.longIn, P.longOut, P.longBack, P.calls, P.log, P.riser, P.floor, P.wellIn, P.main, P.lock, P.workshop],
    doors: [
      door('hall', 'Telephone exchange, main door', add(ENTRY, v3(0, 0, 1.4)), nZ, 5.5, 5.5, 'auto'),
      door('battery', 'Battery room', v3(-SIDE - 1.4, -13, 14), scale(X, -1), 4.2, 4.2, 'auto'),
      door('long', 'Long Distance, inner door', v3(SIDE + 1.4, 3, -14), X, 4.2, 4.2, 'auto'),
      door('station', 'Long Distance, far door', v3(BAR_END + 5, BAR.y, BAR.z), X, 4.2, 4.2, 'auto'),
      door('calls', 'Message room', v3(50 + 10.2, -13, 21.3), scale(X, -1), 3.8, 4, 'auto'),
      door('log', 'Door log', add(LOGDOOR, v3(0, 0, -1.4)), nZ, 4, 4.5, 'locked'),
      door('rose', 'Cable riser', add(ROSE, v3(0, 0, 2.6)), pZ, 7.5, 7.5, 'locked'),
      ...R.bulk.map((k, i) => door('bulk' + i, ['Bulkhead, guest floor 4', 'Bulkhead, grand staircase', 'Bulkhead, water main'][i], k.p, k.t, 5, i === 2 ? 5 : 4.4, 'locked')),
    ],
    things: things(), screens: [WALL], props: props(R), lamps: lamps(R), emitters: emitters(R), hums: hums(), tags: TAGS,
    workshop: { p: v3(-SIDE - 4.8, 3, -28), q: Quat.look(v3(-1, 0, 0)) },
    waters: [{ id: 'flood', y: -90, box: { c: v3(30, 140, 60), h: v3(170, 220, 170) }, light: { zones: [Z.hall, Z.log, Z.riser, Z.floor, Z.stairs, Z.main, Z.lock], color: [0.35, 0.9, 0.85], power: 0.8, size: 6, reach: 8, above: 0.5 } }],
    currents: [{ path: 'main', r: 7, speed: 7, zone: Z.main }],
    boosts: onMain.map((t) => { const a = main.at(t * main.len); return { c: a.p, d: a.t, r: 4.6 }; }),
    obstacles: [
      { kind: 'bar', path: 'riser', s: 0.52, speed: 1.1, h: v3(6.6, 0.5, 0.4) }, { kind: 'lift', path: 'riser', s: 0.78, speed: 1, h: v3(6, 1.9, 0.8), phase: 1 },
      { kind: 'gate', path: 'main', s: 0.27, speed: 1, h: v3(2.6, 4.6, 0.5) }, { kind: 'bar', path: 'main', s: 0.66, speed: 1.4, h: v3(4.8, 0.55, 0.4) }, { kind: 'gate', path: 'main', s: 0.88, speed: 1.2, h: v3(2.6, 4.6, 0.5), phase: 2 },
    ],
    crates: ([[-21, -18.9, 40, 'ammo'], [-22.5, -18.9, 38, 'shield'], [21, -18.9, 30, 'hound'], [24.6, -18.9, -47.4, 'ammo'], [-24.6, -18.9, -47.4, 'ammo'], [-24.2, -2.5, 41, 'hound'], [21, -2.5, 34, 'ammo'], [21, -2.5, -38, 'shield'], [-49, -18.9, 25, 'ammo'], [-78, -18.9, 6, 'shield'], [-74, -18.9, 27, 'hound'], [122, -2.9, -20, 'ammo'], [124, -2.9, -9, 'shield']] as [number, number, number, PickupKind][]).map(([x, y, z, drop], i) => ({ c: v3(x, y, z), h: v3(1.05, 1.05, 1.05), q: Quat.axis(0, 1, 0, i * 0.83), drop })),
    pickups: [
      ...pick('ammo', [0, -14, 58], [-20, -14, -7], [20, -14, -22], [-20, 2, -20], [20, 3, 7], [0, 24, 0], [-64, -17, 26], [-52, -14, 4], [44, 3, -14], [104, 1, -14], [0, -16, -58], [78, -13, 21]),
      ...pick('shield', [20, -14, 34], [-20, 3, 20], [0, 2, -34], [-76, -14, 14], [118, 6, -14], [50, -17, 25], [0, 20, 28], [7, -16, -66]),
      ...pick('hound', [-20, -14, 28], [20, 3, -34], [-64, -17, 2], [62, 3, -14], [116, -2, -22], [-7, -16, -66]),
      ...pick('energy', [0, -6, 20], [-50, -16, 20], [90, 3, -14]),
      ...[0.3, 0.75].map((t) => ({ kind: 'shield' as const, p: P.riser.at(t * P.riser.len).p })), ...[0.25, 0.6, 0.9].map((t) => ({ kind: 'shield' as const, p: P.floor.at(t * P.floor.len).p })), ...[0.3, 0.7].map((t) => ({ kind: 'shield' as const, p: main.at(t * main.len).p })), { kind: 'energy', p: v3(WELL.x, 175, WELL.z) },
    ],
    groups: {
      nave: [{ kind: 'porter', p: v3(-20, -12, 18), guard: 'battery' }, { kind: 'porter', p: v3(-20, -13, 8), guard: 'battery' }, { kind: 'bellhop', p: v3(-18, -9, 14), guard: 'battery' }, { kind: 'bellhop', p: v3(-21, -8, 20), guard: 'battery' }, { kind: 'bellhop', p: v3(-21, -10, 5), guard: 'battery' }],
      east: [{ kind: 'porter', p: v3(20, 3, -8), guard: 'long' }, { kind: 'porter', p: v3(20, 3, -21), guard: 'long' }, { kind: 'gardener', p: v3(17, 6, -14), guard: 'long' }, { kind: 'lifeguard', p: v3(20, 4, 36), guard: 'long' }],
      duster: [{ kind: 'porter', p: v3(20, -13, 40), guard: 'log', patrol: [v3(20, -13, 40), v3(20, -13, 28), v3(20, -9, 28), v3(20, -9, 40)] }],
      battery: [{ kind: 'gardener', p: v3(-72, -4, 22) }, { kind: 'gardener', p: v3(-72, -12, 4) }, { kind: 'porter', p: v3(-76, -8, 14) }, { kind: 'bellhop', p: v3(-66, 2, 24) }, { kind: 'bellhop', p: v3(-60, 2, 3) }],
      long: [{ kind: 'bellhop', p: v3(84, 6, -12) }, { kind: 'bellhop', p: v3(86, 0, -16) }, { kind: 'bellhop', p: v3(92, 3, -14) }, { kind: 'bellhop', p: v3(88, 5, -18) }, { kind: 'bellhop', p: v3(95, 1, -10) }],
      station: [{ kind: 'porter', p: v3(122, 2, -14) }, { kind: 'gardener', p: v3(118, 5, -20) }, { kind: 'gardener', p: v3(118, 5, -8) }],
      night: [{ kind: 'manager', p: v3(0, 4, -30) }],
      night2: [{ kind: 'bellhop', p: v3(-20, -12, -40) }, { kind: 'bellhop', p: v3(20, -12, -40) }, { kind: 'bellhop', p: v3(-20, 4, 40) }, { kind: 'bellhop', p: v3(20, 4, 40) }],
      night3: [{ kind: 'bellhop', p: v3(-20, 4, -40) }, { kind: 'bellhop', p: v3(20, 4, -40) }, { kind: 'bellhop', p: v3(-20, -12, 40) }, { kind: 'bellhop', p: v3(20, -12, 40) }, { kind: 'bellhop', p: v3(0, 24, 40) }],
    },
    rooms: { hall: { c: v3(0, 0, 0), r: 60 }, battery: { c: BAT, r: 17 }, long: { c: v3((BAR.x0 + BAR_END) / 2, BAR.y, BAR.z), r: 32 }, station: { c: v3(BAR_END + 16, 3, -14), r: 11 }, calls: { c: v3(50, -13, 21), r: 9.5 }, log: { c: LOG.c, r: 13 }, lock: { c: LOCK, r: 20 } },
  };
}
void HZ; void WR;
export const chapter: Chapter = { id: 'switchboard', no: 6, title: 'The Switchboard', place: 'Telephone exchange', build, script: (w) => new SwitchboardScript(w) };
