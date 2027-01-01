import { OUTSIDE, collarLamps } from './arrivals';
import type { Key, P3, Scene } from './types';

const T = 180;
/** Hangs in the air and moves a little, like something that is held up by engines. */
const hover = ([x, y, z]: P3, [lx, ly, lz]: P3): Key[] => Array.from({ length: T / 5 + 1 }, (_, i) => ({ t: i * 5, p: [x + Math.sin(i * 1.3) * 0.12, y + Math.sin(i * 2.1) * 0.16, z + Math.cos(i * 0.9) * 0.1] as P3, look: [lx + Math.sin(i * 0.8) * 0.5, ly, lz + Math.sin(i * 1.7) * 0.4] as P3, roll: Math.sin(i * 1.1) * 0.035 }));
/** Picture behind the title menu: the ice moon, the planet, the way down into the hotel, and the tug that waits in front of it. The menu covers the left third. */
export const TITLE: Scene = {
  id: 'title', stage: 'space', sun: { d: [-0.8, -0.2, 0.5], color: [1, 0.94, 0.85], power: 2.6 },
  shots: [{ dur: T, fov: 44, fadeIn: 1.6, fadeOut: 1.6, exposure: 1.05, steady: true, lamps: collarLamps,
    cam: [{ t: 0, p: [17, 11, 126], look: [-52, 22, 20] }, { t: T / 3, p: [15.8, 11.5, 124.8], look: [-52.5, 22.6, 19] }, { t: (T * 2) / 3, p: [15.4, 10.9, 126.2], look: [-54, 21.8, 20] }, { t: T, p: [16.8, 10.6, 127.4], look: [-52.5, 21.5, 21] }],
    actors: [...OUTSIDE, { model: 'tern', way: hover([12.4, 12.2, 114.5], [40, 9, 120]) }] }],
};
/** Behind the credits: the same moon, with the ship that has brought everybody up. The names run through the middle. */
export const CREDITS: Scene = {
  ...TITLE, id: 'credits', shots: [{ ...TITLE.shots[0], actors: [...OUTSIDE, { model: 'drayhorse', way: hover([4.4, 12.3, 118.6], [31, 10.5, 109]) }] }],
};
