import type { V3 } from '../core/math';
import type { ShotKind } from './config';

export type Speaker = 'biscuit' | 'concierge' | 'juno' | 'hollis' | 'night' | 'fink' | 'guest1' | 'guest2' | 'guest3' | 'guest4' | 'guest5' | 'guest6' | 'guest7' | 'guest8';
export type Place = 'radio' | 'hotel' | 'room' | 'cutscene';
export type FxKind = 'steam' | 'splash' | 'sparks' | 'dust' | 'shatter' | 'jet' | 'spray' | 'bees' | 'foam' | 'confetti';
/** Things that happened during a step, for sound, effects and the HUD. */
export type Ev =
  | { t: 'fire'; kind: ShotKind; p: V3; d: V3; mine: boolean }
  | { t: 'impact'; kind: ShotKind; p: V3; n: V3; on: 'wall' | 'machine' | 'case' | 'ship' | 'mirror' | 'thing' }
  | { t: 'boom'; p: V3; size: number; kind: 'shot' | 'machine' | 'crate' | 'case' | 'ship' }
  | { t: 'hurt'; p: V3; d: V3; dmg: number }
  | { t: 'bump'; p: V3; n: V3; v: number }
  | { t: 'pickup'; kind: string; p: V3 }
  /** an attack is coming in `time` seconds. move: which one (Night Manager), to: end of a dash */
  | { t: 'warn'; p: V3; kind: string; time?: number; move?: 'keys' | 'circle' | 'dash' | 'dark' | 'throw' | 'room' | 'volley'; to?: V3 }
  /** a machine lifts a piece of furniture, and throws it. what: material as in knock and break, size: radius in m */
  | { t: 'lift' | 'toss'; p: V3; what: string; size: number }
  /** a machine has lost its hat, half of its strength is gone */
  | { t: 'hat'; p: V3; kind: string }
  /** spare parts from a broken machine or a tag. why: kinds of weapons that hit it */
  | { t: 'parts'; p: V3; n: number; total: number; why: string[] }
  /** a hit broke off an attack, or a flare dazzled a machine */
  | { t: 'caught'; p: V3; kind: string; by: 'heavy' | 'flare' | 'case' | 'pass' }
  /** a parcel or a key was shot out of the air */
  | { t: 'shotdown'; p: V3; kind: string }
  /** the Lost and Found has been seen and runs, and it puts something into its bag */
  | /** Employee of the Month: seen for the first time, beaten, and what its trick does */ { t: 'star'; p: V3; how: 'seen' | 'won' | 'clank' | 'soft' | 'crack' | 'thaw' | 'whistle'; name: string }
  | /** the Housekeeper: starts to suck, swallows a shot, is blocked by the ship, empties its bag, its bag bursts */ { t: 'keeper'; p: V3; how: 'suck' | 'gulp' | 'burp' | 'blow' | 'burst' }
  | /** the cork leaves the bottle, power: how hard it was shaken, 0 to 1 */ { t: 'pop'; p: V3; d: V3; power: number }
  | { t: 'squeal' | 'snatch'; p: V3 }
  /** the jump at the start of a boost */
  | { t: 'jump'; p: V3 }
  /** the aim line of the Lifeguard stands still now */
  | { t: 'lockon'; p: V3 }
  /** a guard wakes up because the ship is close to its door, or calms down again */
  | { t: 'duty'; p: V3; on: boolean; kind: string }
  /** the Night Manager protects itself against this weapon, null while it changes */
  | { t: 'ward'; p: V3; kind: 'cutter' | 'gauss' | 'hound' | null }
  | { t: 'lights'; on: boolean; p: V3 }
  | { t: 'vanish'; p: V3 }
  /** lightning of the Jumper coil */
  | { t: 'arc'; a: V3; b: V3 }
  | { t: 'bounce'; p: V3; n: V3; kind?: ShotKind }
  /** the reserve cell has saved the ship */
  | { t: 'reserve' }
  | { t: 'ship'; kind: 'tern' | 'darter' | 'drayhorse' }
  | { t: 'dodge'; p: V3 }
  | { t: 'door'; p: V3; open: boolean }
  | { t: 'mirror'; i: number; p: V3 }
  | { t: 'beam'; ok: boolean; p: V3 }
  | { t: 'solved'; p: V3 }
  | { t: 'ring'; p: V3 }
  | { t: 'empty'; gun: string }
  | { t: 'select'; gun: string }
  /** a beat was asked for. The speech queue decides when its lines start and then reports each of them */
  | { t: 'say'; id: string; place?: Place }
  | { t: 'goal'; id: string; text: string }
  | { t: 'ask'; id: string }
  | { t: 'scene'; id: string }
  | { t: 'check'; name: string }
  | { t: 'fx'; kind: FxKind; p: V3; d: V3; size: number }
  | { t: 'shake'; v: number }
  | { t: 'break'; what: string; p: V3; size: number; /** model, number in w.props.list and speed */ m?: string; i?: number; v?: V3 }
  | { t: 'knock'; what: string; p: V3; v: number }
  | { t: 'use'; what: string; p: V3 }
  | { t: 'tag'; id: string; p: V3 }
  | { t: 'spawn'; p: V3 }
  | { t: 'dead' } | { t: 'respawn' } | { t: 'bell'; p: V3 }
  | { t: 'complete' };
