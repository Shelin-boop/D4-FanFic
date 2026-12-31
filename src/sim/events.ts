import type { V3 } from '../core/math';
import type { ShotKind } from './config';

export type Speaker = 'biscuit' | 'concierge' | 'juno' | 'hollis' | 'night' | 'fink' | 'guest1' | 'guest2' | 'guest3' | 'guest4' | 'guest5' | 'guest6' | 'guest7' | 'guest8';
export type Place = 'radio' | 'hotel' | 'room' | 'cutscene';
export type FxKind = 'steam' | 'splash' | 'sparks' | 'dust' | 'shatter' | 'confetti';
/** Things that happened during a step, for sound, effects and the HUD. */
export type Ev =
  | { t: 'fire'; kind: ShotKind; p: V3; d: V3; mine: boolean }
  | { t: 'impact'; kind: ShotKind; p: V3; n: V3; on: 'wall' | 'machine' | 'case' | 'ship' | 'mirror' | 'thing' }
  | { t: 'boom'; p: V3; size: number; kind: 'shot' | 'machine' | 'crate' | 'case' | 'ship' }
  | { t: 'hurt'; p: V3; d: V3; dmg: number }
  | { t: 'bump'; p: V3; n: V3; v: number }
  | { t: 'pickup'; kind: string; p: V3 }
  | { t: 'warn'; p: V3; kind: string }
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
  | { t: 'break'; what: string; p: V3; size: number; m?: string }
  | { t: 'knock'; what: string; p: V3; v: number }
  | { t: 'use'; what: string; p: V3 }
  | { t: 'tag'; id: string; p: V3 }
  | { t: 'spawn'; p: V3 }
  | { t: 'dead' } | { t: 'respawn' } | { t: 'bell'; p: V3 }
  | { t: 'complete' };
