import type { Campaign } from './campaign';
import type { EnemyKind } from '../level/types';
import type { Upgrade } from './upgrades';

/**
 * Tuning: small jobs on the ship, paid with the spare parts that machines leave behind. Three steps per system.
 * The big improvements of the workshops (one of two, once per chapter) are in upgrades.ts. The Gauss gun has no steps, on purpose.
 * The effects are in arms.ts, enemy.ts, kite.ts, ships.ts and world.ts, always through w.tuned(id).
 */
export type TuneId = 'cutter' | 'hound' | 'kite' | 'flare' | 'hull' | 'thrust' | 'magnum';
export interface Tune { id: TuneId; name: string; icon: Upgrade['icon']; steps: { what: string; cost: number }[] }

const COST = [10, 20, 34], steps = (...what: string[]) => what.map((t, i) => ({ what: t, cost: COST[i] }));
export const TUNES: Tune[] = [
  { id: 'cutter', name: 'Cutter', icon: 'cutter', steps: steps('Fires 15% faster.', 'Every pulse hits 20% harder.', 'Machines it hits catch fire and burn for 3 seconds.') },
  { id: 'hound', name: 'Hounds', icon: 'hound', steps: steps('The next one is ready in half the time.', 'Turns twice as sharply.', 'Stuns every machine near the hit, not just the one it meets.') },
  { id: 'kite', name: 'Kites', icon: 'hound', steps: steps('Fuel for 18 seconds instead of 12, and 25% faster.', 'The blast reaches 13 m instead of 9 m.', 'Two charges. After the first one it flies on.') },
  { id: 'flare', name: 'Flares', icon: 'flare', steps: steps('A machine that is hit stays dazzled for 3 seconds instead of 1.5.', 'Everything hits a marked machine 40% harder instead of 20%.', 'Shots that pass within 10 m of a flare turn towards it.') },
  { id: 'hull', name: 'Hull', icon: 'ship', steps: steps('20 more shield.', 'After 6 seconds without a hit, the shield repairs itself up to half.', 'Another 30 shield, and bumping into walls no longer hurts.') },
  { id: 'thrust', name: 'Thrusters', icon: 'ship', steps: steps('The boost tank fills up twice as fast.', 'Nothing can hit you in the first half second of a boost.', 'Boost past a machine at less than 5 m, and it loses sight of you.') },
  { id: 'magnum', name: 'Magnum', icon: 'cutter', steps: steps('Full pressure in half the time.', 'Corks bounce five times and lose no speed.', 'After a bounce, corks turn towards the nearest machine.') },
];
/** What can be improved on this ship: the Magnum only once it has been found. */
export const tunesOf = (c: Campaign) => TUNES.filter((t) => t.id !== 'magnum' || !!c.facts?.magnum);

/** What a broken machine leaves behind. Every further kind of weapon that hit it adds one. */
export const PARTS: Record<EnemyKind, number> = { bellhop: 0, gardener: 1, porter: 1, lifeguard: 2, head: 8, manager: 15, finder: 10, keeper: 2 };
/** For a luggage tag, and for a game from before there were parts: for every improvement already built in. */
export const TAG_PARTS = 3, OLD_PARTS = 25;

export const levelOf = (c: Campaign, id: TuneId) => Math.min(3, Math.max(0, Math.floor(Number(c.tuned?.[id]) || 0)));
export function canTune(c: Campaign, id: TuneId): 'ok' | 'poor' | 'done' { const t = TUNES.find((x) => x.id === id)!, l = levelOf(c, id); return l >= t.steps.length ? 'done' : c.parts >= t.steps[l].cost ? 'ok' : 'poor'; }
/** Pays and builds the next step. In flight use w.tune(id), which also changes the ship. */
export function tune(c: Campaign, id: TuneId) { if (canTune(c, id) !== 'ok') return false; const l = levelOf(c, id); c.parts -= TUNES.find((x) => x.id === id)!.steps[l].cost; c.tuned[id] = l + 1; return true; }
