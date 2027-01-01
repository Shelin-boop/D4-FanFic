import { intro } from './intro';
import type { Scene } from './types';

// The camp in the bakery: middle at (0, -38, -241), 20 m to the walls. Table with the bowls, list, drawing: see cold.ts in level.
export const scenes: Scene[] = [
  intro('cold', 4, 'Cold Stores', 'Keep frozen.', [
    [[3, 2.2, 50], [0, 1.5, 28], [0.4, 1.4, 38], [0, 2.6, 28]],
    [[-10, -5.5, 22], [-5, 2, -20], [-1.5, -2.5, 6], [0, 5, -50]],
  ]), {
    id: 'cold.camp', music: 'quiet', shots: [
      // the stove is still warm. Beds in rings around it, nobody in them
      { dur: 6, fov: 56, fadeIn: 0.6, cam: [{ t: 0, p: [3, -27.5, -223.5], look: [0, -36, -243] }, { t: 6, p: [6.5, -34.4, -230], look: [-2, -36.4, -244] }] },
      { dur: 4, fov: 36, cam: [{ t: 0, p: [-9, -34.6, -243.4], look: [-15.2, -36, -249.8] }, { t: 4, p: [-10, -35, -245], look: [-15.2, -36, -249.8] }], lines: [[0.4, 'cold.camp.1']] },
      { dur: 5.4, fov: 34, cam: [{ t: 0, p: [10, -31.4, -246], look: [17, -31.6, -251] }, { t: 5.4, p: [11.6, -31.5, -247.4], look: [17, -31.6, -251] }], lines: [[0.4, 'cold.camp.2']] },
      { dur: 8.6, fov: 46, exposure: 1.25, cam: [{ t: 0, p: [8, -36.6, -237], look: [10.8, -37.3, -235] }, { t: 8.6, p: [6.2, -34, -246], look: [11.6, -36.8, -233] }], lines: [[0.4, 'cold.camp.3'], [4.6, 'cold.camp.4']] },
    ],
  },
];
