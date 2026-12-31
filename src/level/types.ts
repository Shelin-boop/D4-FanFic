import type { Quat, V3 } from '../core/math';
import type { LevelBuilder, Path } from './builder';

export type PickupKind = 'ammo' | 'hound' | 'shield' | 'energy';
export type EnemyKind = 'porter' | 'gardener' | 'head';
export interface MirrorDef { c: V3; r: number; normals: V3[]; start: number; solution: number; tint: 'gold' | 'aqua' | 'coral'; arm: V3 }
export interface ObstacleDef { kind: 'bar' | 'gate' | 'lift'; path: string; s: number; speed: number; h: V3; phase?: number }
export interface DoorDef { id: string; c: V3; q: Quat; hw: number; hh: number; mode: 'staff' | 'locked' | 'auto' }
export interface LevelDef {
  name: string;
  b: LevelBuilder;
  /** exposure: eye adaptation in this zone. gain: factor on the baked light, tunable without a new bake. sun: box around the room, only where sunlight comes in. */
  zones: { name: string; probe: V3; exposure: number; gain: number; sun?: { c: V3; h: V3 } }[];
  /** water: height of the pool surface */
  sun: V3; sky: [number, number, number]; water: number;
  paths: Record<string, Path>;
  start: { p: V3; q: Quat };
  exit: { c: V3; r: number };
  navSeeds: V3[]; navPaths: Path[];
  doors: DoorDef[];
  puzzle: { src: V3; dir: V3; mirrors: MirrorDef[]; fixed: { c: V3; n: V3; r: number }[]; target: V3; targetR: number; door: string };
  boosts: { c: V3; d: V3; r: number }[];
  obstacles: ObstacleDef[];
  crates: { c: V3; h: V3; q: Quat; drop: PickupKind }[];
  pickups: { kind: PickupKind; p: V3 }[];
  groups: Record<string, { kind: EnemyKind; p: V3 }[]>;
  rooms: Record<string, { c: V3; r: number }>;
  registry: V3;
}
