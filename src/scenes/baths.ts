import { Quat, sub, v3 } from '../core/math';
import type { World } from '../sim/world';
import { ZONE } from '../level/baths-rooms';
import { intro } from './intro';
import type { Actor, Key, P3, Scene } from './types';

/** The Night Manager comes through the upper gate and stops where it stands when the fight begins. */
const POST: P3 = [0, 15, -56], SOUTH: P3 = [0, 14.4, -10];
const walk = (...k: [number, number][]): Key[] => k.map(([t, z]) => ({ t, p: [0, 15, z], look: [0, 14.8, z + 40] }));
/** Its keys: a slow ring around the waist that opens. */
const keys = (secs: number, r0: number, r1: number): Actor[] => Array.from({ length: 8 }, (_, i) => ({ model: 'key', scale: 1.5, way: Array.from({ length: 13 }, (_, k) => { const t = (k / 12) * secs, a = (i / 8) * Math.PI * 2 + t * 1.5, r = r0 + (r1 - r0) * Math.min(1, Math.max(0, (t - secs * 0.45) / (secs * 0.35))), p: P3 = [Math.cos(a) * r, 14.3 + Math.sin(a * 2) * 0.12, -56 + Math.sin(a) * r]; return { t, p, look: [p[0] + Math.cos(a) * 5, p[1], p[2] + Math.sin(a) * 5 + 0.4] as P3 }; }) }));
const lamps = (w: World, from: number, to: number) => { for (const l of w.lamps) if (/^night-[pw]/.test(l.id) && l.p.z >= from && l.p.z < to) l.on = true; };

export const scenes: Scene[] = [
  intro('baths', 5, 'The Baths', 'Please shower before entering.', [
    [[-13, 22, 42], [2, 1, -16], [-6, 13, 20], [0, 6, -48]],
    [[9, 1.6, 12], [-1, 9, -54], [4, 3.2, -16], [0, 12, -60]],
  ]), {
    id: 'baths.night', music: 'dark', shots: [
      // ten o'clock: the daylight goes, and the night lamps come on from the door to the gate
      { dur: 6.4, fov: 60, cam: [{ t: 0, p: [-7, 10.5, 28], look: [1, 9, -40] }, { t: 6.4, p: [-5, 10, 17], look: [0, 12, -60] }], lines: [[0.8, 'baths.night.1']], sounds: [[0.3, 'use_lights-off'], [1.6, 'use_lamp-on'], [2.9, 'use_lamp-on'], [4.2, 'use_lamp-on']],
        do: [[0.3, (w) => { w.power(ZONE.bath, 0.16, 2.6); w.sunlight(0, 2.2); }], [1.6, (w) => lamps(w, 10, 99)], [2.9, (w) => lamps(w, -14, 10)], [4.2, (w) => lamps(w, -99, -14)]] },
      // the gate goes up, and somebody stands in the light behind it
      { dur: 5, fov: 40, cam: [{ t: 0, p: [3.2, 14.2, -44], look: [0, 15.3, -61] }, { t: 5, p: [2.2, 14.4, -46], look: [0, 15.4, -58] }], lines: [[2.2, 'baths.night.2']], sounds: [[0.2, 'gate.up']], actors: [{ model: 'manager', way: walk([0, -70], [1.4, -69], [5, -58.4]) }],
        lamps: [{ p: [0, 17.4, -73], color: [0.62, 0.76, 1], power: 26, range: 20 }], do: [[0.2, (w) => { w.door('gate').want = true; }]] },
      // eye to eye
      { dur: 4.4, fov: 34, cam: [{ t: 0, p: [-1.7, 15.5, -47.6], look: [0, 15.5, -56] }, { t: 4.4, p: [-1, 15.4, -49.4], look: [0, 15.55, -56] }], lines: [[0.7, 'baths.night.3']], sounds: [[0.3, 'use_gateshut'], [1.8, 'warn_keys']], actors: [{ model: 'manager', way: walk([0, -57.2], [1.6, -56], [4.4, -56]) }, ...keys(4.4, 1.9, 2.9)],
        lamps: [{ p: [-3.6, 17.6, -50.5], color: [1, 0.72, 0.42], power: 4.5, range: 12 }, { p: [3.4, 17.5, -59.4], color: [0.55, 0.72, 1], power: 9, range: 9 }],
        do: [[0.3, (w) => { w.door('gate').want = false; }], [4.4, (w) => { arrive(w); }]] },
    ],
  },
];
/** The real one takes the actor's place, and the player looks at it from a fair distance. */
function arrive(w: World) {
  w.lamp('night-gate').on = true; const p = w.player, to = v3(...POST); if (p.p.dist(to) < 18 && w.bvh.clear(p.p, v3(...SOUTH))) p.p.set(0, 13, -34); p.v.set(0, 0, 0);
  p.q = Quat.look(sub(to, p.p).norm()); w.spawnGroup('manager', true);
}
