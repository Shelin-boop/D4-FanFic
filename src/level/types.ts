import type { Quat, V3 } from '../core/math';
import type { LevelBuilder, Path } from './builder';

export type ChapterId = 'arrivals' | 'orchard' | 'laundry' | 'cold' | 'baths' | 'switchboard' | 'black' | 'haul';
export type PickupKind = 'ammo' | 'hound' | 'shield' | 'energy' | 'kite' | 'magnum';
export type EnemyKind = 'porter' | 'gardener' | 'head' | 'bellhop' | 'lifeguard' | 'manager' | 'finder' | 'keeper';
export type ShipKind = 'tern' | 'darter' | 'drayhorse';
export type RGB = [number, number, number];
/** What a room sounds like without anything happening, and which echo it has. */
export type Air = 'none' | 'dock' | 'hall' | 'ice' | 'wind' | 'belt' | 'pool' | 'vent' | 'duct' | 'lift' | 'garden' | 'laundry' | 'steam' | 'freezer' | 'relays' | 'station' | 'flood' | 'vault' | 'shaft';
export type Echo = 'none' | 'garage' | 'hall' | 'tube' | 'room' | 'dome';

export interface MirrorDef { c: V3; r: number; normals: V3[]; start: number; solution: number; tint: 'gold' | 'aqua' | 'coral'; arm: V3 }
export interface ObstacleDef { kind: 'bar' | 'gate' | 'lift'; path: string; s: number; speed: number; h: V3; phase?: number }
/** name: shown in the door log. inside: a staff door always opens for a ship in this zone, so that nobody gets locked in. */
export interface DoorDef { id: string; name?: string; c: V3; q: Quat; hw: number; hh: number; mode: 'staff' | 'locked' | 'auto'; inside?: number }
export interface ZoneDef {
  name: string; probe: V3;
  /** eye adaptation */ exposure: number;
  /** factor on the baked light, tunable without a new bake */ gain: number;
  /** box around the room, only where sunlight comes in */ sun?: { c: V3; h: V3 };
  air?: Air; echo?: Echo;
  /** dust in the air that shows light beams, 0.01 to 0.03 */ dust?: number;
  mood?: string;
  /** zones that can be seen from here. Without it everything in front of the camera is drawn. */ sees?: number[];
}
/** Neither wall nor furniture: switches, valves, floating pieces, platforms. */
export interface ThingDef { id: string; p: V3; q?: Quat; shape: { r: number } | { h: V3 }; solid?: boolean; hp?: number; model?: string; scale?: number; tint?: RGB; glow?: number; visible?: boolean; data?: any }
export interface PropDef { m: string; p: V3; yaw?: number; q?: Quat; s?: number; id?: string; fixed?: boolean; tint?: RGB; on?: string }
/** A live light. Without `spot` it shines in all directions. cast: throws shadows, at most two per room. */
export interface LampDef { id: string; p: V3; color: RGB; power: number; range: number; spot?: V3; angle?: number; flicker?: number; on?: boolean; cast?: boolean; /** visible cone of light in the air, 0 to 1, needs spot */ beam?: number }
export interface EmitterDef { id?: string; kind: 'steam' | 'drip' | 'sparks' | 'dust' | 'frost' | 'bubbles' | 'leaves'; p: V3; d?: V3; rate?: number; size?: number; on?: boolean }
export interface WaterDef { id: string; y: number; box: { c: V3; h: V3 }; /** nets of light on the ground and, weaker, on the walls above: which rooms, meters of one picture, how far up it reaches */ light?: { zones: number[]; color: RGB; power: number; size?: number; reach?: number; above?: number } }
/** Carries the ship along a path, like the luggage chute. zone: only there. */
export interface CurrentDef { path: string; r: number; speed: number; zone?: number }
export interface SpawnDef { kind: EnemyKind; p: V3; /** door it defends */ guard?: string; patrol?: V3[]; /** goes away at this part of its health, to `exit` or to its door */ leaves?: number; exit?: V3; /** stays above this height, for rooms with water */ floor?: number }

/** A display on a wall with rows of letters. q looks out of the wall. */
export interface ScreenDef { id: string; p: V3; q: Quat; w: number; h: number; cols: number; rows: number; style?: 'flap' | 'crt' }
export interface LevelDef {
  name: string;
  b: LevelBuilder;
  zones: ZoneDef[];
  /** direction of the sunlight. Without a sun: straight down, and no light of kind 'sun' in the builder */
  sun: V3; sky: RGB; /** brightness of the blue haze at the horizon, 1 = as seen from the atrium */ haze?: number;
  /** the planet as a mesh behind everything: direction, and apparent radius in radians. Without it the sky has a painted one */ planet?: { d: V3; r: number };
  /** height of a still water surface made of the material 'water' */ water?: number;
  paths: Record<string, Path>;
  start: { p: V3; q: Quat };
  exit?: { c: V3; r: number };
  navSeeds: V3[]; navPaths: Path[];
  ship?: ShipKind;
  doors?: DoorDef[];
  things?: ThingDef[]; props?: PropDef[]; lamps?: LampDef[]; emitters?: EmitterDef[]; waters?: WaterDef[]; currents?: CurrentDef[]; screens?: ScreenDef[];
  puzzle?: { src: V3; dir: V3; mirrors: MirrorDef[]; fixed: { c: V3; n: V3; r: number }[]; target: V3; targetR: number; door: string };
  boosts?: { c: V3; d: V3; r: number }[];
  obstacles?: ObstacleDef[];
  crates?: { c: V3; h: V3; q: Quat; drop: PickupKind }[];
  pickups?: { kind: PickupKind; p: V3 }[];
  groups?: Record<string, SpawnDef[]>;
  rooms?: Record<string, { c: V3; r: number }>;
  /** steady noises: fridge, clock, pump ... */ hums?: { what: string; p: V3 }[];
  /** 11 good hiding places for luggage tags */ tags?: V3[];
  workshop?: { p: V3; q: Quat };
  registry?: V3;
  /** own signs: b.sign(..., SIGNS.length + i) shows number i. At most 24. */ signs?: string[];
}
