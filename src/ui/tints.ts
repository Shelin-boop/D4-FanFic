/** Colors of the puzzles. Things keep a reference to these arrays, so a change in the options shows at once. No imports, everybody may use this file. */
export type TintName = 'gold' | 'aqua' | 'coral' | 'violet';
type RGB = [number, number, number];
const SETS: Record<'normal' | 'contrast', Record<TintName, RGB>> = {
  normal: { gold: [1, 0.72, 0.2], aqua: [0.15, 0.95, 1], coral: [1, 0.35, 0.3], violet: [0.68, 0.42, 1] },
  // told apart by brightness as well: very light yellow, strong blue, dark red, pale gray violet
  contrast: { gold: [1, 0.92, 0.32], aqua: [0.05, 0.32, 1], coral: [0.62, 0.04, 0.12], violet: [0.82, 0.8, 0.9] },
};
export const TINT: Record<TintName, RGB> = { gold: [...SETS.normal.gold], aqua: [...SETS.normal.aqua], coral: [...SETS.normal.coral], violet: [...SETS.normal.violet] };
/** Every color also has a shape, for the option "Shapes on puzzle colors". */
export const SHAPE: Record<TintName, 'circle' | 'square' | 'triangle' | 'cross'> = { gold: 'circle', aqua: 'square', coral: 'triangle', violet: 'cross' };
export function setTints(k: 'normal' | 'contrast') { for (const n of Object.keys(TINT) as TintName[]) TINT[n].splice(0, 3, ...SETS[k][n]); }
export const css = (n: TintName) => `rgb(${TINT[n].map((v) => Math.round(Math.pow(v, 0.8) * 255)).join()})`;
