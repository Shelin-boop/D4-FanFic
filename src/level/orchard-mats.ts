import { M, MATS, addMat } from './materials';

/* ------------------------------------------------------------ surfaces of this chapter */
type C3 = [number, number, number];
/** a surface with its own pictures: assets/surfaces/<name>.{c,n,o}.avif */
const own = (name: string, o: Parameters<typeof addMat>[2]) => { const i = addMat('cloth', name, o); MATS[i].like = name; return i; };
export const HEDGE = own('hedge', { tile: 2, albedo: [0.045, 0.1, 0.022], gloss: 0.3 }), LAWN = own('lawn', { tile: 3, albedo: [0.07, 0.15, 0.03], gloss: 0.2 });
export const GRAVEL = own('gravel', { tile: 2.5, albedo: [0.42, 0.36, 0.27], gloss: 0.2 }), SOIL = own('soil', { tile: 2, albedo: [0.05, 0.03, 0.018], gloss: 0.15 });
export const IRON = addMat('plaster', 'iron', { tint: [1.25, 1.3, 1.3], gloss: 0.6 }), CLAY = addMat('plaster', 'clay', { tint: [0.72, 0.36, 0.22], gloss: 0.35 }), WHITE = addMat('plaster', 'limewash', { tint: [0.95, 0.9, 0.79] });
export const COPPER = addMat('brass', 'copper', { tint: [1.15, 0.72, 0.62] }), MINT = addMat('plaster', 'mint', { tint: [0.42, 0.72, 0.58] });
const mixC = (a: C3, b: C3, t: number): C3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shades = (name: string, stops: C3[], n: number) => Array.from({ length: n }, (_, i) => { const f = (i / (n - 1)) * (stops.length - 1), k = Math.min(stops.length - 2, Math.floor(f)); return addMat('cool', name + i, { emit: mixC(stops[k], stops[k + 1], f - k) }); });
/** painted sky: from the horizon up */
export const DAY = shades('day', [[1.45, 1.5, 1.35], [0.85, 1.3, 1.6], [0.36, 0.85, 1.6], [0.2, 0.58, 1.35]], 8);
export const DUSK = shades('dusk', [[1.75, 0.92, 0.36], [1.5, 0.6, 0.4], [0.8, 0.32, 0.56], [0.27, 0.19, 0.58], [0.09, 0.09, 0.34]], 18);
export const SUN = addMat('warm', 'sundisc', { emit: [60, 50, 32] }), GROW = addMat('warm', 'grow', { emit: [8, 4.2, 7.6] }), BRIGHT = addMat('cool', 'bright', { emit: [11, 11.6, 10.4] }), PALE = addMat('warm', 'palelight', { emit: [4.4, 4.6, 4] }), LANTERN = addMat('warm', 'lantern', { emit: [16, 8.2, 2.7] });

/** evening sky over the hedge walk, daylight behind the panes of the shed */
export const EVE = addMat('cool', 'evening', { emit: [0.2, 0.27, 0.78] }), EVE2 = addMat('cool', 'evening2', { emit: [0.3, 0.36, 1] }), PANE = addMat('cool', 'pane', { emit: [2.3, 2.5, 2] }), DIAL = addMat('warm', 'dial', { emit: [1.6, 1.4, 1] });
/** the same plants under the orange evening of the dome */
const shade = (of: number, name: string, tint: C3) => { const { albedo: a, tile, gloss, like } = MATS[of], i = addMat('cloth', name, { tile, gloss, tint, albedo: [a[0] * tint[0], a[1] * tint[1], a[2] * tint[2]] }); MATS[i].like = like; return i; };
export const HEDGE2 = shade(HEDGE, 'hedge2', [0.72, 1.12, 0.95]), LAWN2 = shade(LAWN, 'lawn2', [0.72, 1.15, 0.95]);
/** leaves standing out of the hedges: as light as the hedge behind them */
export const LEAF = addMat('leaf', 'hedgeleaf', { albedo: [0.24, 0.6, 0.13] });
/** painted canvas with a landscape, and the front of a seed cabinet */
export const VISTA = own('vista', { tile: 24, albedo: [0.28, 0.38, 0.27], gloss: 0.16 }), DRAWERS = own('drawers', { tile: 3.4, albedo: [0.28, 0.16, 0.08], gloss: 0.45 });
export const CLOUD = addMat('plaster', 'cloud', { tint: [1.35, 1.35, 1.35], emit: [0.85, 0.84, 0.8] }), WET = addMat('tile', 'wettile', { gloss: 1, tint: [0.75, 0.82, 0.85] }), PUMPKIN = addMat('plaster', 'pumpkin', { tint: [1.15, 0.42, 0.07], gloss: 0.6 }), RED = addMat('plaster', 'redpaint', { tint: [0.85, 0.12, 0.08], gloss: 0.65 });
