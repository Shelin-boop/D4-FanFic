import { crowd } from './models';
import { Quat, v3, type V3 } from '../core/math';
import type { World } from '../sim/world';
import type { Actor, Lamp, P3, Scene } from './types';

const at = (model: string, p: P3, look: P3, more: Partial<Actor> = {}): Actor => ({ model, way: [{ t: 0, p, look }], ...more });
const ringP: P3 = [0, 0, 0];
/** The ending, relative to the vault in the glass dome: the middle of its ring on the floor is the origin, the hatch looks towards +Z. The hole of the shaft (radius 12) has its middle at z = 25. */
const vaultRing = () => ({ p: v3(25, 1700, 0), q: Quat.axis(0, 1, 0, -Math.PI / 2) });
const free = (p: V3) => Math.hypot(p.x, p.z) > 6.4 && Math.hypot(p.x, p.z - 25) > 13.2 && p.z > 1;
const people = (n: number, seed: number) => crowd(n, v3(0, 0, 7.5), 0, 9.5, v3(0, 0, 7.4), seed, free);
const guests = (n: number, t0: number, seed: number): Actor[] => people(n, seed).map((g, i): Actor => { const s = t0 + i * 0.2, d = Math.hypot(g.p.x, g.p.z - 6.2), x = ((i % 3) - 1) * 0.6; return { model: g.model, way: [{ t: s, p: [x, 0.45, 4], look: [x, 0.3, 9] }, { t: s + 1.5, p: [x, 0, 6.2], look: [x + (g.p.x - x) * 0.4, 0, 10] }, { t: s + 2 + d / 1.5, p: [g.p.x, 0, g.p.z], look: [g.p.x * 1.6, 2, g.p.z + 12] }], show: [s] }; });
const standing = (n: number, seed: number): Actor[] => people(n, seed).map((g) => at(g.model, [g.p.x, 0, g.p.z], [g.p.x * 1.6, 0, g.p.z + 12]));
/** The hatch folds down and is the gangway. L8's own hatch is hidden for that. */
const H: P3 = [0, 0.43, 3.92], open = at('gangway', H, [0, 0.05, 6.1]), hatch: Actor = { model: 'gangway', way: [{ t: 0.8, p: H, look: [0, 3, 4.2] }, { t: 3.4, p: H, look: [0, 0.05, 6.1] }] };
const tug: Actor = at('drayhorse', [-14, 12, 21], [0, 6, 0]);
/** Light of the shaft walls, rooms 5 (bottom) to 12 (top) of chapter 8 */
const shaft = (w: World, to: number, secs: number) => { for (let z = 5; z <= 12; z++) w.power(z, to, secs); };
const warm: Lamp[] = [{ p: [0, 3, 4.5], color: [1, 0.72, 0.4], power: 10, range: 12 }];

export const scenes: Scene[] = [
  {
    id: 'haul.intro', anchor: (w) => ({ p: w.player.p.clone(), q: w.player.q.clone() }), shots: [
      { dur: 7, fov: 50, fadeIn: 2, title: { t: 1, dur: 5, text: '8. The Long Haul', sub: 'Ask at reception.' }, cam: [{ t: 0, p: [7, 1.4, -7.5], look: [0, 0.4, 0] }, { t: 6, p: [5.6, 1, -8], look: [0, 0.2, 0] }], actors: [at('drayhorse', [0, 0, 0], [0, 0, -10])], lamps: [{ p: [-2, 2, -5], color: [1, 0.75, 0.45], power: 5, range: 11, show: [1.6], flicker: true }], lines: [[2.6, 'haul.intro.1']], sounds: [[1.6, 'engine.start']] },
      { dur: 7, fov: 40, cam: [{ t: 0, p: [2.6, 0.6, -4.6], look: [0, 0.35, -1] }, { t: 7, p: [2.2, 0.5, -4.4], look: [0, 0.35, -1] }], actors: [at('drayhorse', [0, 0, 0], [0, 0, -10])], lamps: [{ p: [-1, 1.4, -3.4], color: [1, 0.75, 0.45], power: 4, range: 8 }], lines: [[0.8, 'haul.intro.2']] },
    ],
  },
  {
    id: 'haul.end', anchor: vaultRing, music: 'ending', shots: [
      // the load stands in the sun
      { dur: 14, fov: 58, cam: [{ t: 0, p: [17, 3, 27], look: [0, 6, 2] }, { t: 14, p: [11, 7, 31], look: [-1, 6.4, 4] }], actors: [tug], lamps: warm, lines: [[1.6, 'haul.end.1'], [7.2, 'haul.end.2']] },
      { dur: 14, fov: 38, cam: [{ t: 0, p: [-19, 12.6, 26.5], look: [-14, 11.9, 21] }, { t: 14, p: [-18, 12.2, 27.2], look: [-13.6, 11.8, 21] }], actors: [tug], lines: [[0.4, 'haul.end.3'], [2.4, 'haul.end.4'], [4.6, 'haul.end.5'], [8.6, 'haul.end.6']] },
      // the hatch opens
      { dur: 17, fov: 46, cam: [{ t: 0, p: [2.6, 1.7, 13], look: [0, 1.7, 4] }, { t: 7, p: [3.6, 1.9, 15.5], look: [0, 1.5, 6] }, { t: 17, p: [5.5, 3.6, 23], look: [0, 2.6, 6] }],
        actors: [hatch, { model: 'guest-0', way: [{ t: 3.2, p: [0, 0.45, 4], look: [0, 0.3, 9] }, { t: 5, p: [0, 0, 6.2], look: [0.1, 0.6, 12] }, { t: 7.4, p: [0.3, 0, 9.6], look: [0.6, 1.4, 20] }], show: [2.6] }, ...guests(26, 7, 5), tug], lamps: warm,
        do: [[0, (w) => { w.thing('hatch').visible = false; }]], lines: [[0.8, 'haul.end.7'], [7, 'haul.end.8']], sounds: [[0.6, 'hatch'], [6.8, 'crowd.soft']] },
      // over the shaft: the light of the hotel under the water
      { dur: 12, fov: 50, cam: [{ t: 0, p: [2, 9, 21], look: [0, -14, 26] }, { t: 12, p: [1, 6, 22.5], look: [0, -14, 26] }], actors: [at('guest-0', [0.3, 0, 9.6], [0.6, 1.4, 20]), ...standing(26, 5), open, tug], lamps: warm, lines: [[0.6, 'haul.end.9'], [5, 'haul.end.10'], [7.2, 'haul.end.11']], do: [[0, (w) => shaft(w, 0.25, 0)]], sounds: [[0, 'water.deep']] },
      { dur: 13, fov: 44, cam: [{ t: 0, p: [-7, 2.4, 20], look: [1.5, 1.7, 8] }, { t: 13, p: [-9, 3.4, 23], look: [1.5, 1.8, 8] }], actors: [at('guest-0', [0.3, 0, 9.6], [0.6, 1.4, 20]), ...standing(26, 5), open, tug], lamps: warm,
        lines: [[0.8, 'haul.end.12'], [3.4, 'haul.end.13']], ask: 'haul.stars', answer: ['haul.star1', 'haul.star2', 'haul.star3', 'haul.star4', 'haul.star5'] },
      { dur: 10, fov: 50, fadeOut: 2.5, cam: [{ t: 0, p: [1, 6, 22.5], look: [0, -14, 26] }, { t: 10, p: [0, 11, 24], look: [0, -14, 26] }], actors: [...standing(26, 5), open, tug], lines: [[1.4, 'haul.goodbye.1']], do: [[5, (w) => { w.lamp('hotel').on = false; shaft(w, 0.05, 3); }], [6.5, (w) => { const g = w.things.find((t) => t.id === 'hotelglow'); if (g) g.visible = false; }]], sounds: [[5, 'neon.off']] },
      // the coffee machine
      { stage: 'void', dur: 12, fov: 32, fadeIn: 2, fadeOut: 2.5, exposure: 1, cam: [{ t: 0, p: [0.5, 1.0, 2.7], look: [0, 0.52, 0] }, { t: 12, p: [0.25, 0.9, 2.2], look: [0, 0.54, 0] }], actors: [{ model: 'coffee', way: [{ t: 0, p: ringP, look: [0, 0, -1] }] }, { model: 'face-happy', talks: 'biscuit', way: [{ t: 0, p: [0, 0.64, 0.2], look: [0, 0.64, -1] }] }, { model: 'boards', way: [{ t: 0, p: ringP, look: [0, 0, -1] }] }],
        lamps: [{ p: [1.4, 2.2, 1.9], color: [1, 0.78, 0.5], power: 3, range: 7 }, { p: [-1.7, 1.3, 1.6], color: [0.6, 0.75, 1], power: 1.1, range: 6 }], lines: [[3, 'haul.after.1'], [6.4, 'haul.after.2'], [9.4, 'haul.after.3']], sounds: [[2, 'espresso']] },
    ],
  },
  {
    id: 'haul.bell', stage: 'void', shots: [
      { dur: 13, fov: 36, fadeIn: 1.5, fadeOut: 0.3, exposure: 1, cam: [{ t: 0, p: [1.5, 2.5, 3.1], look: [0, 0.45, 0] }, { t: 7, p: [0.75, 1.75, 1.9], look: [0, 0.4, 0.05] }, { t: 13, p: [0.55, 1.5, 1.55], look: [0, 0.42, 0.08] }],
        actors: [{ model: 'boards', way: [{ t: 0, p: ringP, look: [0, 0, -1] }] }, { model: 'open-trunk', way: [{ t: 0, p: ringP, look: [0, 0, -1] }] }, { model: 'bell', scale: 0.62, way: [{ t: 0, p: [0, 0.18, 0.08], look: [0, 0.18, -1] }] }],
        lamps: [{ p: [1.1, 2.5, 1.4], color: [1, 0.76, 0.46], power: 5, range: 7 }, { p: [-1.6, 1.4, 1.6], color: [0.5, 0.7, 1], power: 1.4, range: 5 }], lines: [[1.6, 'haul.bell.1'], [9.2, 'haul.bell.2']], sounds: [[7.6, 'bell']] },
    ],
  },
];
