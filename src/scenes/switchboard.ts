import { Quat, v3 } from '../core/math';
import { intro } from './intro';
import type { Actor, Lamp, P3, Scene } from './types';

/** Everything here is relative to the wall of the door log: its middle is the origin, +Z points into the room. */
const SHIP: P3 = [0, -0.7, 10];
const ship: Actor = { model: 'tern', way: [{ t: 0, p: SHIP, look: [0, 0, 0] }] };
/** What the wall throws back onto the ship */
const glow: Lamp[] = [{ p: [-3.5, 1.6, 7.4], color: [1, 0.7, 0.36], power: 3, range: 7 }];

const BLUE: P3 = [0.12, 0.42, 0.55], DEEP: Actor = { model: 'deep', way: [{ t: 0, p: [0, 0, 0], look: [0, 0, -1] }] };
export const scenes: Scene[] = [
  intro('switchboard', 6, 'The Switchboard', 'Your call is important to us.', [
    [[0, -15, -34], [0, 8, 49], [0, -3, -14], [0, 15, 49]],
    [[9, 27, 36], [0, 8, -47], [0, 6, 8], [0, 5, -47]],
  ], { exposure: 1.7 }),
  {
    id: 'switchboard.log', anchor: () => ({ p: v3(0, -10.7, -77.9), q: new Quat() }), music: 'log',
    shots: [
      { dur: 11, fov: 50, fadeIn: 0.6, cam: [{ t: 0, p: [5.6, 2.2, 18.5], look: [-0.8, 0.2, 0] }, { t: 11, p: [4, 1.4, 16.2], look: [-0.5, 0.3, 0] }], actors: [ship], lamps: glow, lines: [[1.2, 'switchboard.log.1'], [6, 'switchboard.log.2']], sounds: [[0, 'flaps.run'], [5.4, 'flaps.stop']] },
      // along one row: time, door, water
      { dur: 12, fov: 34, cam: [{ t: 0, p: [-5.4, -1, 5], look: [-5.6, -1.2, 0] }, { t: 7, p: [4.6, -1, 4.6], look: [4.8, -1.2, 0] }, { t: 12, p: [5, -2.6, 4.4], look: [5.2, -2.8, 0] }], lines: [[0.6, 'switchboard.log.3'], [6, 'switchboard.log.4']], sounds: [[7, 'flaps.one'], [8.6, 'flaps.one'], [10.2, 'flaps.one']] },
      // up to the first row
      { dur: 11, fov: 36, cam: [{ t: 0, p: [-3, -0.6, 7], look: [-2.6, 0.2, 0] }, { t: 4, p: [-3.6, 2.6, 5.6], look: [-3, 3.7, 0] }, { t: 11, p: [0.8, 3, 5.2], look: [0.8, 3.8, 0] }], lines: [[0.4, 'switchboard.log.5'], [4.2, 'switchboard.log.6']], do: [[1.8, (w) => (w.script as unknown as { wall?(page: string): void }).wall?.('first')]], sounds: [[1.8, 'flaps.run'], [3.3, 'flaps.stop']] },
      // the window of the cockpit, amber light on it
      { dur: 11, fov: 30, cam: [{ t: 0, p: [1.9, 0.3, 5.6], look: [0, -0.45, 9.6] }, { t: 11, p: [1.3, 0.1, 6.1], look: [0, -0.4, 9.6] }], actors: [ship], lamps: [{ p: [-1.5, 0.8, 6.6], color: [1, 0.66, 0.3], power: 2.2, range: 7 }], lines: [[1.6, 'switchboard.log.7'], [6, 'switchboard.log.8']] },
      // small in front of the whole wall
      { dur: 15, fov: 56, fadeOut: 0.4, cam: [{ t: 0, p: [0, 2.2, 17.5], look: [0, 0, 0] }, { t: 15, p: [0, 4, 21], look: [0, 0.2, 0] }], actors: [ship], lamps: glow, lines: [[1.4, 'switchboard.log.9'], [6.4, 'switchboard.log.10']], sounds: [[10.5, 'water.drip'], [12.4, 'water.drip'], [13.6, 'water.creak']] },
    ],
  },
  {
    id: 'switchboard.tern', stage: 'level', sun: { d: [0.15, -1, 0.1], color: [0.3, 0.75, 0.9], power: 0.7 },
    shots: [
      { dur: 10.5, fov: 60, shake: 0.7, cam: [], follow: { p: [2.6, 1.1, 5.6], look: [0, 0, -1] }, actors: [{ model: 'tern', way: [{ t: 0, p: [0, 0, 0], look: [0, 0, -9], roll: 0.1 }, { t: 1.6, p: [0.2, -0.1, 0], look: [1.4, -1.2, -9], roll: -0.35 }, { t: 3.4, p: [-0.2, 0.1, 0.1], look: [-1.6, 0.8, -9], roll: 0.4 }, { t: 5.2, p: [0.1, -0.2, 0], look: [1, -1.6, -9], roll: -0.3 }, { t: 7.4, p: [-0.2, -0.3, 0.2], look: [-1.2, -1, -9], roll: 0.5 }, { t: 10.5, p: [0.1, -1.1, 0.4], look: [0.6, -6, -9], roll: -0.2 }] }], lamps: [{ p: [1.8, 1.8, 2.4], color: [1, 0.25, 0.12], power: 5, range: 8, flicker: true }], lines: [[0.6, 'switchboard.tern.1'], [6.2, 'switchboard.tern.2']], sounds: [[0, 'alarm.ship'], [3, 'water.hit'], [8.4, 'water.hit']] },
      // under water: the ship sinks, a small light swims up
      { stage: 'deep', dur: 12, fov: 50, fadeIn: 0.3, exposure: 1.15, cam: [{ t: 0, p: [3.6, 2.6, 7.4], look: [0, 6.2, 0] }, { t: 5, p: [4.2, 0.6, 7.6], look: [0, 3.4, 0] }, { t: 12, p: [4.4, -4.4, 8.4], look: [0, -1.6, 0] }],
        actors: [DEEP, { model: 'surface', way: [{ t: 0, p: [0, 9, 0], look: [0.1, 9, -1] }, { t: 12, p: [0.8, 9.1, 0.5], look: [1.4, 9.1, -0.8] }] }, { model: 'tern', way: [{ t: 0, p: [0, 8.4, 0], look: [-6, 3, -8], roll: 0.2 }, { t: 3, p: [-0.2, 4.6, 0], look: [-7, -1, -8], roll: 0.5 }, { t: 12, p: [-0.8, -4.2, -1], look: [-7, -12, -6], roll: 0.8 }] },
          { model: 'suit', show: [3.2], way: [{ t: 3.2, p: [0.6, 2.6, 0.6], look: [0.3, 2.8, -5] }, { t: 12, p: [2.2, 5.4, 0.4], look: [1.5, 6, -5] }] }, { model: 'bubbles', way: [{ t: 0, p: [0, 2, 0], look: [0, 2, -1] }, { t: 12, p: [0, 11, 0], look: [0, 11, -1] }] }, { model: 'bubbles', way: [{ t: 0, p: [0.7, -6, 0.3], look: [1, -6, -1] }, { t: 12, p: [0.4, 6, 0.3], look: [1, 6, -1] }] }],
        lamps: [{ p: [1.4, 8.5, 3.4], to: [0.6, -3.2, 3], color: [1, 0.72, 0.42], power: 2, range: 9 }, { p: [0.8, 4.5, 1.2], to: [2.4, 7.2, 1], color: [1, 0.92, 0.75], power: 1.6, range: 5, show: [3.2] }, { p: [-3, 11, -4], color: BLUE, power: 60, range: 30 }],
        lines: [[2.6, 'switchboard.tern.3']], sounds: [[0, 'water.under'], [4, 'hull.groan']] },
      // the bottom. One lamp after the other goes out
      { stage: 'deep', dur: 14, fov: 42, fadeIn: 1, fadeOut: 3, exposure: 1.1, cam: [{ t: 0, p: [4.6, 1.3, 6.6], look: [0, 0.7, 0] }, { t: 14, p: [6.2, 3, 9.4], look: [0, 1.1, 0] }],
        actors: [DEEP, { model: 'seabed', way: [{ t: 0, p: [0, 0, 0], look: [0, 0, -1] }] }, { model: 'tern', way: [{ t: 0, p: [0, 1.7, 0], look: [-6, -1.6, -5], roll: 0.7 }, { t: 2.6, p: [-0.2, 0.66, 0], look: [-6, 0.1, -5], roll: 0.36 }, { t: 14, p: [-0.2, 0.62, 0], look: [-6, 0.1, -5], roll: 0.34 }] }, { model: 'bubbles', way: [{ t: 0, p: [0.4, 0, -0.4], look: [0.4, 0, -1] }, { t: 14, p: [0.4, 12, -0.4], look: [0.4, 12, -1] }] }],
        lamps: [{ p: [-1.2, 1.9, 2.8], color: [1, 0.72, 0.42], power: 1.3, range: 9, show: [0, 5.4], flicker: true }, { p: [2.2, 1.7, 1.6], color: [1, 0.2, 0.1], power: 0.9, range: 7, show: [0, 8.6], flicker: true }, { p: [-4, 11, -5], color: BLUE, power: 46, range: 30 }],
        lines: [[3, 'switchboard.tern.4'], [8.8, 'switchboard.tern.5']], sounds: [[2.6, 'hull.bottom'], [5.4, 'lamp.out'], [8.6, 'lamp.out']] },
    ],
  },
];
