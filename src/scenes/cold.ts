import { intro } from './intro';
import type { Scene } from './types';

export const scenes: Scene[] = [
  intro('cold', 4, 'Cold Stores', 'Keep frozen.', [
    [[3, 2.2, 50], [0, 1.5, 28], [0.4, 1.4, 38], [0, 2.6, 28]],
    [[-10, -5.5, 22], [-5, 2, -20], [-1.5, -2.5, 6], [0, 5, -50]],
  ]),
];
