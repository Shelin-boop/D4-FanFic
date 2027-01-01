import type { Quat, V3 } from '../core/math';
import type { Speaker } from '../sim/events';
import type { World } from '../sim/world';

export type P3 = [number, number, number];
export interface Key { t: number; p: P3; look: P3; /** banking in radians */ roll?: number; fov?: number }
export interface Pose { p: V3; q: Quat }
export interface Actor {
  /** name from scenes/models.ts, the chapter's models, the machines or the furniture */ model: string;
  /** smooth way through the points. One point: stands still */ way: Key[]; scale?: number;
  /** visible from, to, in seconds of the shot */ show?: [number, number?];
  /** lights up unevenly in the first half second, like an old tube */ flicker?: boolean;
  /** exact turn in degrees around x, y, z instead of `look` */ turn?: P3;
  /** moves by itself: place and turn at a second of the shot. `way` is then only where it belongs */ move?: (t: number) => Pose;
  /** a face on a display: its mouth moves while this speaker talks */ talks?: Speaker;
}
export interface Lamp { p: P3; color: P3; power: number; range: number; show?: [number, number?]; /** moves to this point until the end of the shot */ to?: P3; flicker?: boolean }
export interface Shot {
  /** seconds. The shot also waits for its last line. */ dur: number;
  fov?: number; /** seconds from black */ fadeIn?: number; fadeOut?: number;
  /** smooth way through the points */ cam: Key[]; /** the camera keeps its speed instead of starting and stopping gently, for flights beside a ship */ steady?: boolean;
  /** a camera that follows the player's ship instead: offset and look offset in ship coordinates */ follow?: { p: P3; look: P3 };
  /** other stage for this shot only */ stage?: Stage;
  /** camera shake, 0 to 1 */ shake?: number;
  /** seconds, line. A line never starts before the one before it has ended. */ lines?: [number, string][];
  actors?: Actor[]; lamps?: Lamp[]; exposure?: number;
  /** changes in the world. When the sequence is skipped, all of them run at once, in order. */ do?: [number, (w: World) => void][];
  /** large text in the picture, for example the place and the time */ title?: { t: number; dur: number; text: string; sub?: string };
  /** question at the end of the shot, also when it is skipped. answer: what is spoken for answer 0, 1, 2 ... */ ask?: string; answer?: string[];
  /** seconds, name of the sound */ sounds?: [number, string][];
}
export type Stage = 'level' | 'space' | 'void' | 'deep';
export interface Scene {
  id: string; shots: Shot[]; /** music mood */ music?: string;
  /** level: where the player is. space: outside on the ice, black sky with stars. void: nothing but black, for close-ups and under water */ stage?: Stage;
  /** All points are relative to this thing or room of the level: `thing:gate`, `room:hall`, or a function. Only on the stage 'level' */ anchor?: string | ((w: World) => { p: V3; q: Quat });
  /** direction the sunlight travels, color, strength. Not on the stage 'level' */ sun?: { d: P3; color: P3; power: number };
}
