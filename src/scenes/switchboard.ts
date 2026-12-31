import { Quat, v3 } from '../core/math';
import { intro } from './intro';
import type { Actor, Lamp, P3, Scene } from './types';

/** Everything here is relative to the wall of the door log: its middle is the origin, +Z points into the room. */
const SHIP: P3 = [0, -0.7, 10];
const ship: Actor = { model: 'tern', way: [{ t: 0, p: SHIP, look: [0, 0, 0] }] };
const glow: Lamp[] = [{ p: [-3, 0, 3], color: [1, 0.66, 0.3], power: 6, range: 14 }, { p: [3, 1, 3], color: [1, 0.66, 0.3], power: 6, range: 14 }];

const BLUE: P3 = [0.12, 0.42, 0.55];
export const scenes: Scene[] = [
  intro('switchboard', 6, 'The Switchboard', 'Your call is important to us.', [
    [[0, -15, -34], [0, 8, 49], [0, -3, -14], [0, 15, 49]],
    [[9, 27, 36], [0, 8, -47], [0, 6, 8], [0, 5, -47]],
  ]),
  {
    id: 'switchboard.log', anchor: () => ({ p: v3(0, -10.7, -77.9), q: new Quat() }), music: 'log',
    shots: [
      { dur: 11, fov: 50, fadeIn: 0.6, cam: [{ t: 0, p: [4.2, 1.5, 15], look: [-0.6, 0.6, 0] }, { t: 11, p: [2.9, 0.9, 13], look: [-0.4, 0.6, 0] }], actors: [ship], lamps: glow, lines: [[1.2, 'switchboard.log.1'], [6, 'switchboard.log.2']], sounds: [[0, 'flaps.run'], [5.4, 'flaps.stop']] },
      // along one row: time, door, water
      { dur: 12, fov: 34, cam: [{ t: 0, p: [-5.4, -1, 5], look: [-5.6, -1.2, 0] }, { t: 7, p: [4.6, -1, 4.6], look: [4.8, -1.2, 0] }, { t: 12, p: [5, -2.6, 4.4], look: [5.2, -2.8, 0] }], lamps: glow, lines: [[0.6, 'switchboard.log.3'], [6, 'switchboard.log.4']], sounds: [[7, 'flaps.one'], [8.6, 'flaps.one'], [10.2, 'flaps.one']] },
      // up to the first row
      { dur: 11, fov: 36, cam: [{ t: 0, p: [-3, -0.6, 7], look: [-2.6, 0.2, 0] }, { t: 4, p: [-3.6, 2.6, 5.6], look: [-3, 3.7, 0] }, { t: 11, p: [0.8, 3, 5.2], look: [0.8, 3.8, 0] }], lamps: glow, lines: [[0.4, 'switchboard.log.5'], [4.2, 'switchboard.log.6']], do: [[1.8, (w) => (w.script as unknown as { wall?(page: string): void }).wall?.('first')]], sounds: [[1.8, 'flaps.run'], [3.3, 'flaps.stop']] },
      // the window of the cockpit, amber light on it
      { dur: 11, fov: 30, cam: [{ t: 0, p: [1.9, 0.3, 5.6], look: [0, -0.45, 9.6] }, { t: 11, p: [1.3, 0.1, 6.1], look: [0, -0.4, 9.6] }], actors: [ship], lamps: [{ p: [-1.5, 0.8, 6.6], color: [1, 0.66, 0.3], power: 2.2, range: 7 }], lines: [[1.6, 'switchboard.log.7'], [6, 'switchboard.log.8']] },
      // small in front of the whole wall
      { dur: 15, fov: 56, fadeOut: 0.4, cam: [{ t: 0, p: [0, 1.6, 16], look: [0, 0.2, 0] }, { t: 15, p: [0, 2.6, 18.5], look: [0, 0.1, 0] }], actors: [ship], lamps: glow, lines: [[1.4, 'switchboard.log.9'], [6.4, 'switchboard.log.10']], sounds: [[10.5, 'water.drip'], [12.4, 'water.drip'], [13.6, 'water.creak']] },
    ],
  },
  {
    id: 'switchboard.tern', stage: 'level', sun: { d: [0.15, -1, 0.1], color: [0.3, 0.75, 0.9], power: 0.7 },
    shots: [
      { dur: 5, fov: 60, shake: 0.7, cam: [], follow: { p: [2.4, 0.9, -4.6], look: [0, 0, 0] }, lines: [[0.4, 'switchboard.tern.1'], [3.6, 'switchboard.tern.2']], sounds: [[0, 'alarm.ship'], [2.5, 'water.hit']] },
      // under water: the ship sinks, a small light swims up
      { stage: 'void', dur: 12, fov: 52, fadeIn: 0.3, exposure: 1.1, cam: [{ t: 0, p: [4.5, 2.2, 9], look: [0, 4.6, 0] }, { t: 5, p: [5, 0.6, 9.4], look: [0, 1.4, 0] }, { t: 12, p: [5, -0.6, 10], look: [0, -2.6, 0] }],
        actors: [{ model: 'sea', way: [{ t: 0, p: [0, 9, 0], look: [0, 9, -1] }] }, { model: 'tern', way: [{ t: 0, p: [0, 8.4, 0], look: [-6, 3, -8], roll: 0.2 }, { t: 3, p: [-0.2, 4.4, 0], look: [-7, -1, -8], roll: 0.5 }, { t: 12, p: [-0.8, -7, -1], look: [-7, -15, -6], roll: 0.8 }] },
          { model: 'suit', show: [3.2], way: [{ t: 3.2, p: [0.6, 2.6, 0.6], look: [0.3, 2.8, -5] }, { t: 12, p: [2.2, 8.4, 0.4], look: [1.5, 9, -5] }] }, { model: 'bubbles', way: [{ t: 0, p: [0, 2, 0], look: [0, 2, -1] }, { t: 12, p: [0, 11, 0], look: [0, 11, -1] }] }, { model: 'bubbles', way: [{ t: 0, p: [0.7, -6, 0.3], look: [1, -6, -1] }, { t: 12, p: [0.4, 6, 0.3], look: [1, 6, -1] }] }],
        lamps: [{ p: [0, 7.5, 2], to: [-0.8, -6, 1], color: [1, 0.72, 0.42], power: 9, range: 11 }, { p: [0.6, 4.4, 0.4], to: [2.2, 9.6, 0], color: [1, 0.92, 0.75], power: 3, range: 5, show: [3.2] }, { p: [0, 8, 5], color: BLUE, power: 20, range: 26 }],
        lines: [[1, 'switchboard.tern.3']], sounds: [[0, 'water.under'], [4, 'hull.groan']] },
      // the bottom. One lamp after the other goes out
      { stage: 'void', dur: 14, fov: 46, fadeIn: 1, fadeOut: 3, exposure: 1, cam: [{ t: 0, p: [6, 2.4, 8.5], look: [0, 0.2, 0] }, { t: 14, p: [7.4, 3.6, 10.5], look: [0, 0.4, 0] }],
        actors: [{ model: 'tern', way: [{ t: 0, p: [0, 1.4, 0], look: [-6, -2, -5], roll: 0.7 }, { t: 2.6, p: [-0.2, 0.6, 0], look: [-6, 0, -5], roll: 0.42 }, { t: 14, p: [-0.2, 0.58, 0], look: [-6, 0, -5], roll: 0.4 }] }, { model: 'bubbles', way: [{ t: 0, p: [0.4, 0, -0.4], look: [0.4, 0, -1] }, { t: 14, p: [0.4, 12, -0.4], look: [0.4, 12, -1] }] }],
        lamps: [{ p: [-1.4, 1.2, 1.4], color: [1, 0.72, 0.42], power: 6, range: 8, show: [0, 5.4], flicker: true }, { p: [1.6, 1.6, 1.6], color: [1, 0.2, 0.1], power: 3, range: 6, show: [0, 8.6], flicker: true }, { p: [0, 9, 3], color: BLUE, power: 9, range: 18 }],
        lines: [[3, 'switchboard.tern.4'], [8.8, 'switchboard.tern.5']], sounds: [[2.6, 'hull.bottom'], [5.4, 'lamp.out'], [8.6, 'lamp.out']] },
    ],
  },
];
