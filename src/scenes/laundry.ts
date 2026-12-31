import { intro } from './intro';
import type { Actor, Scene } from './types';

// The drying room: middle at z -286, floor at -18. The robe with the jam lies on top of the basket, see laundry-furniture.ts.
const Z0 = -286, TOP: [number, number, number] = [-0.45, -12.75, Z0 - 0.5];
const helper = (way: Actor['way'], show?: Actor['show']): Actor => ({ model: 'bellhop', way, show, scale: 1.25 });

export const scenes: Scene[] = [
  intro('laundry', 3, 'The Laundry', 'Please check your pockets.', [
    [[-22, 6, -26], [10, -10, 10], [-8, -2, -20], [18, -10, 18]],
    [[-9, 12, -80], [16, -6, -118], [4, -2, -112], [24, -8, -143.5]],
  ]), {
    id: 'laundry.robes', music: 'quiet', shots: [
      // down from the dome to the basket
      { dur: 4.8, fov: 50, exposure: 0.95, cam: [{ t: 0, p: [5, -1.5, Z0 + 13], look: [0, -13, Z0] }, { t: 4.8, p: [3, -8.6, Z0 + 8.4], look: [0, -14.2, Z0] }], lines: [[0.7, 'laundry.robes.1'], [2.8, 'laundry.robes.2']] },
      { dur: 4.2, fov: 34, exposure: 0.95, cam: [{ t: 0, p: [1.6, -10.9, Z0 + 3.6], look: TOP }, { t: 4.2, p: [0.7, -11.2, Z0 + 2.9], look: TOP }], lines: [[0.3, 'laundry.robes.3'], [2.5, 'laundry.robes.4']] },
      // and there comes the one who does it
      { dur: 9.5, fov: 40, exposure: 0.85, cam: [{ t: 0, p: [-6.2, -9, Z0 - 5.4], look: [0.6, -11.6, Z0 + 2] }, { t: 9.5, p: [-5.4, -9.1, Z0 - 4.6], look: [0.6, -11.6, Z0 + 2] }], lines: [[1, 'laundry.robes.5'], [3.4, 'laundry.robes.6'], [7.6, 'laundry.robes.7']], sounds: [[0.6, 'bellhop'], [4.3, 'use_cloth']], actors: [
        helper([{ t: 0, p: [1.4, -5.6, Z0 + 14], look: [0, -8, Z0] }, { t: 2.6, p: [0.2, -9.6, Z0 + 2.6], look: [-1, -11, Z0 - 3] }, { t: 4.2, p: [0, -11.4, Z0 + 1.5], look: [-1, -12.6, Z0 - 1.5] }, { t: 5.4, p: [0.1, -10.7, Z0 + 1.7], look: [-5.6, -9.4, Z0 - 5] }, { t: 6.4, p: [0.1, -11, Z0 + 1.6], look: [-3, -13.6, Z0 - 2] }, { t: 7.4, p: [0.3, -10.5, Z0 + 2], look: [-5.6, -9.4, Z0 - 5] }, { t: 9.5, p: [3, -7.4, Z0 + 10], look: [5, -6, Z0 + 20] }]),
        { model: 'robeFlat', scale: 1.9, way: [{ t: 0, p: [1.4, -6.8, Z0 + 13.6], look: [0, -6.8, Z0] }, { t: 2.6, p: [0.1, -10.8, Z0 + 2], look: [-1, -10.9, Z0 - 2] }, { t: 4.2, p: [-0.1, -12.72, Z0 + 0.8], look: [-1, -12.66, Z0 - 2] }, { t: 9.5, p: [-0.1, -12.72, Z0 + 0.8], look: [-1, -12.66, Z0 - 2] }] },
      ] },
    ],
  },
];
