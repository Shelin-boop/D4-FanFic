import { V3, v3 } from '../core/math';
import type { ShipKind } from '../level/types';
import * as Mod from './models';
import type { Kit } from './kit';
import * as S from './ships';
import { ternCockpit } from './cockpit-life';
import type { Actor } from './view';

/** Thrusters: where they sit and how far they swivel. */
export const PODS: Record<ShipKind, { at: V3[]; swing: number; size: number }> = {
  tern: { at: [v3(-1.5, 0, 0.1), v3(1.5, 0, 0.1), v3(0, 0.12, 1.55)], swing: 1, size: 1 },
  darter: { at: [v3(-0.24, -0.03, 1.45), v3(0.24, -0.03, 1.45)], swing: 0.45, size: 0.62 },
  drayhorse: { at: [v3(-0.78, 0.36, 1.35), v3(0.78, 0.36, 1.35)], swing: 0.5, size: 1.45 },
};
export interface Rig { ship: Actor; pods: Actor[]; cockpit: Actor }
export const KINDS: ShipKind[] = ['tern', 'darter', 'drayhorse'];

export function buildShips(put: (n: string, k: Kit, dark?: number) => void) {
  put('tern', Mod.tern()); put('tern-pod', Mod.ternPod()); put('tern-cockpit', ternCockpit(), 0.5);
  put('darter', S.darter()); put('darter-pod', S.darterPod()); put('darter-cockpit', S.darterCockpit(), 0.5);
  put('drayhorse', S.drayhorse()); put('drayhorse-pod', S.drayPod()); put('drayhorse-cockpit', S.drayCockpit(), 0.5);
  put('kite', S.kite()); put('p-kite', S.kiteBox());
}
/** Separate parts of a model at rest, for sequences: thrusters, fans, gloves. */
export function partsOf(name: string): [string, V3][] {
  if ((KINDS as string[]).includes(name)) return PODS[name as ShipKind].at.map((p) => [name + '-pod', p]);
  if (name === 'bellhop') return [['fan', v3(-0.62, -0.05, 0.05)], ['fan', v3(0.62, -0.05, 0.05)]];
  if (name === 'manager' || name === 'manager-worn') return [['glove-l', v3(-1.15, -0.25, -0.95)], ['glove-r', v3(1.15, -0.25, -0.95)]];
  return [];
}
