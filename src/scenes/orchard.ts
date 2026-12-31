import { intro } from './intro';
import type { Scene } from './types';

export const scenes: Scene[] = [
  intro('orchard', 2, 'The Orchard', 'Please keep off the grass.', [
    // low over the water, under the bridge, up to the apple tree and the sun
    [[0, -15.2, 33], [0, -9, -14], [2, -7, 6], [-1, 1, -14]],
    // high up between the wooden clouds
    [[26, 13, 38], [2, -4, 0], [24, 15, 20], [-4, -6, -22]],
  ]),
];
