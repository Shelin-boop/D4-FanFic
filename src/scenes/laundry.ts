import { intro } from './intro';
import type { Scene } from './types';

export const scenes: Scene[] = [
  intro('laundry', 3, 'The Laundry', 'Please check your pockets.', [
    [[-22, 6, -26], [10, -10, 10], [-8, -2, -20], [18, -10, 18]],
    [[-9, 12, -80], [16, -6, -118], [4, -2, -112], [24, -8, -143.5]],
  ]),
];
