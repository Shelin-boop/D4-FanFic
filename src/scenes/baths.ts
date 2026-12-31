import { intro } from './intro';
import type { Scene } from './types';

export const scenes: Scene[] = [
  intro('baths', 5, 'The Baths', 'Please shower before entering.', [
    [[-13, 22, 42], [2, 1, -16], [-6, 13, 20], [0, 6, -48]],
    [[9, 1.6, 12], [-1, 9, -54], [4, 3.2, -16], [0, 12, -60]],
  ]),
];
