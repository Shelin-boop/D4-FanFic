import { Quat, v3 } from '../core/math';
import { LevelBuilder } from './builder';
import type { Chapter } from './chapter';
import { grayBox } from './gray';
import { M } from './materials';
import type { LevelDef } from './types';
import { SwitchboardScript } from './switchboard-script';

/** Chapter 6, "The Switchboard". Two gray rooms and a door, to be replaced. */
function build(): LevelDef {
  const b = new LevelBuilder(), zones: LevelDef['zones'] = [];
  b.zone = 0; zones[0] = { name: 'The Switchboard', probe: v3(0, 0, 0), exposure: 1, gain: 1, air: 'hall', echo: 'hall', dust: 0.02 };
  grayBox(b, v3(0, 0, 0), v3(20, 8, 20), M.coffer, { north: true });
  b.zone = 1; zones[1] = { name: 'Exit', probe: v3(0, 0, -36), exposure: 1, gain: 1, air: 'none', echo: 'room', dust: 0.02 };
  grayBox(b, v3(0, 0, -36), v3(12, 7, 15), M.coffer, { south: true });
  b.pack();
  return {
    name: 'The Switchboard', b, zones, sun: v3(0, -1, 0), sky: [0, 0, 0], paths: {},
    start: { p: v3(0, 0, 12), q: new Quat() }, exit: { c: v3(0, 0, -42), r: 6 },
    navSeeds: [v3(0, 0, 8), v3(0, 0, -36)], navPaths: [],
    doors: [{ id: 'exit', name: 'Door to the exit', c: v3(0, 0, -20.5), q: new Quat(), hw: 5, hh: 5, mode: 'auto' }],
    pickups: [{ kind: 'ammo', p: v3(8, 0, 0) }], rooms: { hall: { c: v3(0, 0, 0), r: 20 } },
  };
}
export const chapter: Chapter = { id: 'switchboard', no: 6, title: 'The Switchboard', place: 'Telephone exchange', build, script: (w) => new SwitchboardScript(w) };
