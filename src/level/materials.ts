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
}
export const MATS: Mat[] = [
  { name: 'panel', tile: 4, albedo: [0.72, 0.68, 0.6], metal: 0, gloss: 0.62 },
  { name: 'tile', tile: 4, albedo: [0.5, 0.46, 0.4], metal: 0, gloss: 0.8 },
  { name: 'brass', tile: 2, albedo: [0.62, 0.42, 0.17], metal: 1, gloss: 0.7 },
  { name: 'dark', tile: 4, albedo: [0.13, 0.14, 0.16], metal: 0.6, gloss: 0.5 },
  { name: 'teal', tile: 4, albedo: [0.06, 0.3, 0.32], metal: 0, gloss: 0.72 },
  { name: 'hazard', tile: 2, albedo: [0.4, 0.3, 0.05], metal: 0.1, gloss: 0.45 },
  { name: 'grate', tile: 2, albedo: [0.12, 0.12, 0.13], metal: 0.8, gloss: 0.45 },
  { name: 'wood', tile: 3, albedo: [0.32, 0.17, 0.08], metal: 0, gloss: 0.6 },
  { name: 'rubber', tile: 2, albedo: [0.05, 0.05, 0.055], metal: 0, gloss: 0.35 },
  { name: 'cloth', tile: 2, albedo: [0.55, 0.12, 0.1], metal: 0, gloss: 0.2 },
  { name: 'leaf', tile: 1, albedo: [0.1, 0.28, 0.06], metal: 0, gloss: 0.4, kind: 'leaf' },
  { name: 'glass', tile: 4, albedo: [0.1, 0.12, 0.14], metal: 0, gloss: 0.95, kind: 'glass' },
  { name: 'water', tile: 6, albedo: [0.03, 0.16, 0.18], metal: 0, gloss: 0.97, kind: 'water' },
  { name: 'sign', tile: 1, albedo: [0.05, 0.05, 0.05], metal: 0, gloss: 0.8, kind: 'sign' },
  { name: 'warm', tile: 1, albedo: [0.8, 0.8, 0.8], emit: [9, 6.6, 3.9], metal: 0, gloss: 0.5 },
  { name: 'cool', tile: 1, albedo: [0.8, 0.8, 0.8], emit: [4.6, 6.6, 8], metal: 0, gloss: 0.5 },
  { name: 'red', tile: 1, albedo: [0.5, 0.1, 0.1], emit: [7.5, 0.55, 0.25], metal: 0, gloss: 0.5 },
  { name: 'aqua', tile: 1, albedo: [0.2, 0.6, 0.6], emit: [0.5, 5, 5.2], metal: 0, gloss: 0.5 },
  { name: 'amber', tile: 1, albedo: [0.6, 0.4, 0.1], emit: [7.5, 3.1, 0.45], metal: 0, gloss: 0.5 },
  { name: 'case', tile: 2, albedo: [0.3, 0.16, 0.1], metal: 0, gloss: 0.45 },
];
export type MatName = 'panel' | 'tile' | 'brass' | 'dark' | 'teal' | 'hazard' | 'grate' | 'wood' | 'rubber' | 'cloth' | 'leaf' | 'glass' | 'water' | 'sign' | 'warm' | 'cool' | 'red' | 'aqua' | 'amber' | 'case';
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
