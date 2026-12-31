import type { V3 } from '../core/math';
import type { ShotKind } from './config';

export type Speaker = 'biscuit' | 'concierge' | 'juno';
/** What happened during a step. Sound and visuals are driven by these, the simulation never waits for them. */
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
  | { t: 'say'; who: Speaker; text: string }
  | { t: 'goal'; text: string }
  | { t: 'spawn'; p: V3 }
  | { t: 'dead' } | { t: 'respawn' } | { t: 'bell'; p: V3 }
  | { t: 'complete' };
