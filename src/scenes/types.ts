import type { World } from '../sim/world';

export type P3 = [number, number, number];
export interface Key { t: number; p: P3; look: P3; /** banking in radians */ roll?: number; fov?: number }
export interface Actor { model: string; way: Key[]; scale?: number }
export interface Shot {
  /** seconds. The shot also waits for its last line. */ dur: number;
  fov?: number; /** seconds from black */ fadeIn?: number; fadeOut?: number;
  /** smooth way through the points */ cam: Key[];
  /** a camera that follows the player's ship instead: offset and look offset in ship coordinates */ follow?: { p: P3; look: P3 };
  lines?: [number, string][];
  actors?: Actor[];
  /** changes in the world. When the sequence is skipped, all of them run at once, in order. */ do?: [number, (w: World) => void][];
  /** large text in the picture, for example the place and the time */ title?: { t: number; dur: number; text: string; sub?: string };
}
export interface Scene { id: string; shots: Shot[]; /** music mood */ music?: string }
