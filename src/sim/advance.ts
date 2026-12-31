import type { Input, World } from './world';

export const DT = 1 / 120;

/**
 * Runs the simulation for the time in `acc` and returns what is left of it. One picture covers one step at 120 pictures per second, two at 60, more after a hitch.
 * As soon as a script asks for a sequence nothing moves any more: what comes after the sequence must not happen before it.
 */
export function advance(w: World, acc: number, input: () => Input): number {
  while (acc >= DT) { acc -= DT; w.step(DT, input()); if (w.ev.some((e) => e.t === 'scene')) return 0; }
  return acc;
}
