// Surface table shared by the level builder, the light baker and the renderer.
export interface Mat {
  name: string;
  /** texture repeat size in metres */
  tile: number;
  /** average colour used for bounced light (linear) */
  albedo: [number, number, number];
  /** emitted radiance (linear), used by the baker and the renderer */
  emit?: [number, number, number];
  metal: number;
  gloss: number;
  kind?: 'opaque' | 'glass' | 'leaf' | 'sign' | 'water';
  /** uses the pictures of another surface, multiplied by tint */ like?: string; /** own pictures: assets/surfaces/<chapter>/<name>.c.avif, .n.avif, .o.avif */ own?: boolean; tint?: [number, number, number];
}
export const MATS: Mat[] = [
  { name: 'panel', tile: 4, albedo: [0.64, 0.55, 0.45], metal: 0, gloss: 0.62 },
  { name: 'tile', tile: 4, albedo: [0.35, 0.31, 0.23], metal: 0, gloss: 0.8 },
  { name: 'brass', tile: 2, albedo: [0.65, 0.42, 0.16], metal: 1, gloss: 0.7 },
  { name: 'dark', tile: 4, albedo: [0.073, 0.069, 0.068], metal: 0.6, gloss: 0.5 },
  { name: 'teal', tile: 4, albedo: [0.024, 0.18, 0.18], metal: 0, gloss: 0.72 },
  { name: 'hazard', tile: 2, albedo: [0.31, 0.18, 0.03], metal: 0.1, gloss: 0.45 },
  { name: 'grate', tile: 2, albedo: [0.05, 0.045, 0.05], metal: 0.8, gloss: 0.45 },
  { name: 'wood', tile: 3, albedo: [0.11, 0.03, 0.01], metal: 0, gloss: 0.6 },
  { name: 'rubber', tile: 2, albedo: [0.02, 0.02, 0.02], metal: 0, gloss: 0.35 },
  { name: 'cloth', tile: 2, albedo: [0.37, 0.44, 0.41], metal: 0, gloss: 0.2 },
  { name: 'leaf', tile: 1, albedo: [0.1, 0.28, 0.06], metal: 0, gloss: 0.4, kind: 'leaf' },
  { name: 'glass', tile: 4, albedo: [0.1, 0.12, 0.14], metal: 0, gloss: 0.95, kind: 'glass' },
  { name: 'water', tile: 6, albedo: [0.03, 0.16, 0.18], metal: 0, gloss: 0.97, kind: 'water' },
  { name: 'sign', tile: 1, albedo: [0.05, 0.05, 0.05], metal: 0, gloss: 0.8, kind: 'sign' },
  { name: 'warm', tile: 1, albedo: [0.8, 0.8, 0.8], emit: [9, 6.6, 3.9], metal: 0, gloss: 0.5 },
  { name: 'cool', tile: 1, albedo: [0.8, 0.8, 0.8], emit: [4.6, 6.6, 8], metal: 0, gloss: 0.5 },
  { name: 'red', tile: 1, albedo: [0.5, 0.1, 0.1], emit: [7.5, 0.55, 0.25], metal: 0, gloss: 0.5 },
  { name: 'aqua', tile: 1, albedo: [0.2, 0.6, 0.6], emit: [0.5, 5, 5.2], metal: 0, gloss: 0.5 },
  { name: 'amber', tile: 1, albedo: [0.6, 0.4, 0.1], emit: [7.5, 3.1, 0.45], metal: 0, gloss: 0.5 },
  { name: 'case', tile: 2, albedo: [0.12, 0.04, 0.015], metal: 0, gloss: 0.45 },
  { name: 'checker', tile: 4, albedo: [0.17, 0.12, 0.09], metal: 0, gloss: 0.9 },
  { name: 'parquet', tile: 3, albedo: [0.105, 0.036, 0.02], metal: 0, gloss: 0.7 },
  { name: 'carpet', tile: 2.5, albedo: [0.18, 0.055, 0.03], metal: 0, gloss: 0.12 },
  { name: 'wallpaper', tile: 2, albedo: [0.09, 0.12, 0.1], metal: 0, gloss: 0.3 },
  { name: 'plaster', tile: 3, albedo: [0.7, 0.63, 0.51], metal: 0, gloss: 0.45 },
  { name: 'marbleT', tile: 4, albedo: [0.044, 0.1, 0.12], metal: 0, gloss: 0.73 },
  { name: 'marbleB', tile: 3, albedo: [0.03, 0.02, 0.012], metal: 0, gloss: 0.86 },
  { name: 'concrete', tile: 4, albedo: [0.12, 0.11, 0.1], metal: 0, gloss: 0.3 },
  { name: 'coffer', tile: 3, albedo: [0.18, 0.086, 0.03], metal: 0.1, gloss: 0.55 },
  { name: 'mosaic', tile: 4, albedo: [0.07, 0.215, 0.231], metal: 0, gloss: 0.8 },
  { name: 'gold', tile: 2, albedo: [0.55, 0.35, 0.134], metal: 0.65, gloss: 0.7 },
  { name: 'zellige', tile: 2, albedo: [0.04, 0.208, 0.17], metal: 0, gloss: 0.85 },
  { name: 'travertine', tile: 4, albedo: [0.653, 0.514, 0.353], metal: 0, gloss: 0.73 },
];
export type MatName = 'panel' | 'tile' | 'brass' | 'dark' | 'teal' | 'hazard' | 'grate' | 'wood' | 'rubber' | 'cloth' | 'leaf' | 'glass' | 'water' | 'sign' | 'warm' | 'cool' | 'red' | 'aqua' | 'amber' | 'case' | 'checker' | 'parquet' | 'carpet' | 'wallpaper' | 'plaster' | 'marbleT' | 'marbleB' | 'concrete' | 'coffer' | 'mosaic' | 'gold' | 'zellige' | 'travertine';
export const M = Object.fromEntries(MATS.map((m, i) => [m.name, i])) as Record<MatName, number>;

/** Signs share one texture: a column of rows. Index = row. */
export const SIGNS = [
  'WELCOME TO TOLLIVER DEEP',
  'ARRIVALS',
  'DOCK 3',
  'LUGGAGE EXPRESS',
  'SOLARIUM',
  'STAFF ONLY',
  'GUEST WING: RENOVATIONS',
  'BAGGAGE HALL',
  'EXPRESS LIFT  DOWN',
  'PLEASE RING FOR SERVICE',
  'NO DIVING',
  'NO REFUNDS',
  'LOST AND FOUND',
  'SMILE: YOU ARE A GUEST',
  'BELT 1',
  'BELT 2',
];
/** Signs share one picture with a fixed number of rows: the common ones first, then those of the chapter. */
export const SIGN_ROWS = 40;

/** Own color or glow for a chapter: the pictures of `like`, multiplied by `tint` (linear). Returns the number of the surface. Call it at the top of the chapter's file. */
export function addMat(like: MatName, name: string, o: Partial<Mat> & { tint?: [number, number, number] } = {}) {
  const had = MATS.findIndex((m) => m.name === name); if (had >= 0) return had;
  const d = MATS[M[like]], t = o.tint ?? [1, 1, 1];
  MATS.push({ ...d, albedo: [d.albedo[0] * t[0], d.albedo[1] * t[1], d.albedo[2] * t[2]], ...o, name, like: o.own ? undefined : d.like ?? d.name }); return MATS.length - 1;
}
