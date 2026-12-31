import { SIGN, SIGN_X } from './models';
import type { Actor, Key, Lamp, P3, Scene } from './types';

const PLANET: Actor[] = [{ model: 'planet', scale: 7000, turn: [18, 0, 24], way: [{ t: 0, p: [-9000, 2600, -26000], look: [0, 0, 0] }] }, { model: 'rings', scale: 7000, turn: [18, 0, 24], way: [{ t: 0, p: [-9000, 2600, -26000], look: [0, 0, 0] }] }];
const still = (model: string, p: P3 = [0, 0, 0], turn: P3 = [0, 0, 0]): Actor => ({ model, turn, way: [{ t: 0, p, look: p }] });
export const OUTSIDE: Actor[] = [...PLANET, still('ice'), still('collar'), still('shaft'), still('portal', [0, -232, 0], [-90, 0, 0])];
const SIGN_P: P3 = [0, -206, -10];
/** camera that flies beside something moving from a to b: offsets at the start and at the end */
const beside = (a: P3, b: P3, dur: number, o0: P3, o1: P3, look: P3 = [0, 0, 0], fov?: number): Key[] => Array.from({ length: 7 }, (_, i) => { const t = i / 6, e = t * t * (3 - 2 * t), at = (k: number) => a[k] + (b[k] - a[k]) * t; return { t: t * dur, p: [0, 1, 2].map((k) => at(k) + o0[k] + (o1[k] - o0[k]) * e) as P3, look: [0, 1, 2].map((k) => at(k) + look[k]) as P3, fov }; });
const fly = (a: P3, b: P3, dur: number): Key[] => { const d = [0, 1, 2].map((k) => b[k] - a[k]); return Array.from({ length: 5 }, (_, i) => { const t = i / 4, p = [0, 1, 2].map((k) => a[k] + d[k] * t) as P3; return { t: t * dur, p: [p[0], p[1] + Math.sin(t * 7) * 0.12, p[2]] as P3, look: [p[0] + d[0], p[1] + d[1], p[2] + d[2]] as P3, roll: Math.sin(t * 5) * 0.03 }; }); };
const shaftLamps = (from: number, to: number, power = 9): Lamp[] => { const out: Lamp[] = []; for (let y = from; y >= to; y -= 20) for (const a of [0.6, 2.7, 4.8]) out.push({ p: [Math.sin(a) * 13, y + 1.5, Math.cos(a) * 13], color: [0.45, 0.8, 1], power, range: 22 }); return out; };
export const collarLamps: Lamp[] = [0.4, 2, 3.5, 5].map((a) => ({ p: [Math.sin(a) * 15.5, 3, Math.cos(a) * 15.5], color: [1, 0.55, 0.25], power: 7, range: 18 }));

const A1: P3 = [150, 52, 520], B1: P3 = [96, 44, 372], A2: P3 = [90, 42, 350], B2: P3 = [54, 34, 235];
export const scenes: Scene[] = [{
  id: 'arrivals.intro', stage: 'space', music: 'title', sun: { d: [-0.8, -0.2, 0.5], color: [1, 0.94, 0.85], power: 2.6 },
  shots: [
    // the moon, the planet, a very small ship
    { dur: 14, fov: 48, fadeIn: 3, exposure: 1.05, title: { t: 2, dur: 5, text: 'TOLLIVER', sub: 'Ice moon. Population: 63 hotel guests.' },
      cam: [{ t: 0, p: [26, 8, 168], look: [-14, 24, 30] }, { t: 14, p: [17, 11, 126], look: [-13, 22, 20] }],
      actors: [...OUTSIDE, { model: 'tern', way: fly([48, 30, 214], [2, 19, 62], 15) }], lamps: collarLamps,
      lines: [[4.5, 'arrivals.opening.1'], [7.5, 'arrivals.opening.2'], [10.5, 'arrivals.opening.3']], sounds: [[0, 'wind.space'], [2.5, 'pass.ship']] },
    // beside the ship, sun on the hull
    { dur: 15, fov: 38, exposure: 1, steady: true, cam: beside(A1, B1, 15, [4.6, 0.2, -6.2], [7, 1.1, -0.6], [0, 0.1, 0]),
      actors: [...OUTSIDE, { model: 'tern', way: fly(A1, B1, 15) }], lines: [[0.6, 'arrivals.opening.4'], [5, 'arrivals.opening.5']].map((x) => x as [number, string]), sounds: [[0, 'hum.cockpit']] },
    // behind it, the planet ahead
    { dur: 15, fov: 52, exposure: 1.05, steady: true, cam: beside(A2, B2, 15, [3.4, 1.5, 7.4], [1.2, 0.7, 5.6], [-2.2, 1.0, -9]),
      actors: [...OUTSIDE, { model: 'tern', way: fly(A2, B2, 15) }], lamps: collarLamps, lines: [[0.5, 'arrivals.opening.6'], [5.6, 'arrivals.opening.7'], [7.6, 'arrivals.opening.8']], sounds: [[0, 'hum.cockpit']] },
    // over the shaft
    { dur: 10, fov: 50, exposure: 1.1, cam: [{ t: 0, p: [27, 15, -22], look: [2, 7, 40] }, { t: 10, p: [24, 19, -17], look: [0, 6, 6] }],
      actors: [...OUTSIDE, { model: 'tern', way: [{ t: 0, p: [14, 18, 92], look: [0, 10, 0] }, { t: 6, p: [2, 11, 14], look: [-3, 6, -30] }, { t: 8, p: [0, 9.5, 2], look: [-1, -4, -14] }, { t: 11, p: [0, 5, -1], look: [0, -30, -8] }] }], lamps: collarLamps,
      lines: [[0.8, 'arrivals.opening.9'], [5, 'arrivals.opening.10']], sounds: [[6, 'thruster.turn']] },
    // from inside the shaft: the ship comes down against the sky
    { dur: 9, fov: 60, exposure: 1.2, cam: [{ t: 0, p: [6, -46, 8], look: [0, 4, -2] }, { t: 5, p: [6, -48, 8], look: [0, -20, 0] }, { t: 9, p: [5, -52, 8], look: [0, -96, 0] }],
      actors: [...OUTSIDE, { model: 'tern', way: [{ t: 0, p: [0, 8, 0], look: [0, -30, -7] }, { t: 4, p: [0, -26, 0], look: [0, -70, -7] }, { t: 9, p: [0, -98, 0], look: [0, -150, -7] }] }],
      lamps: [...shaftLamps(-20, -100), { p: [0, 6, -1], to: [0, -96, -1], color: [1, 0.85, 0.65], power: 16, range: 26 }], lines: [[0.6, 'arrivals.opening.11']], sounds: [[3.4, 'pass.ship']] },
    // the hotel sign wakes up
    { dur: 15, fov: 58, exposure: 1.05, fadeOut: 1.6, cam: [{ t: 0, p: [5, -189, 13], look: [0, -204, -10] }, { t: 7, p: [3.4, -194, 12.4], look: [0, -207, -8] }, { t: 11, p: [2.4, -199, 11], look: [0, -222, -2] }, { t: 15, p: [1, -206, 8], look: [0, -236, 0] }],
      actors: [...OUTSIDE, still('sign-off', SIGN_P), ...[...SIGN].flatMap((c, i): Actor[] => (c === ' ' ? [] : [{ ...still('sign-' + i, SIGN_P), show: [i === 12 ? 6.4 : 1.4 + i * 0.27], flicker: true }])),
        { model: 'tern', way: [{ t: 0, p: [1, -150, 1], look: [0, -200, -8] }, { t: 6, p: [1, -190, 1.5], look: [0, -210, -13] }, { t: 10, p: [0, -206, 1], look: [0, -240, -4] }, { t: 15, p: [0, -240, 0], look: [0, -300, -1] }] }],
      lamps: [...shaftLamps(-180, -220, 1.6), { p: [SIGN_X[2], -205, -6.5], color: [1, 0.45, 0.14], power: 14, range: 24, show: [2.2], flicker: true }, { p: [SIGN_X[6], -205, -6.5], color: [1, 0.45, 0.14], power: 14, range: 24, show: [3.2], flicker: true }, { p: [SIGN_X[11], -205, -6.5], color: [0.25, 0.75, 1], power: 14, range: 24, show: [4.4], flicker: true }, { p: [0, -228, 0], color: [1, 0.75, 0.42], power: 26, range: 34 }],
      lines: [[3.4, 'arrivals.welcome.1'], [8.4, 'arrivals.welcome.2']], sounds: [[1.4, 'neon.on'], [6.4, 'neon.last'], [10.5, 'portal']] },
  ],
}];
