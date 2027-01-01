import type { Asks, Line, Lines } from './types';
import * as arrivals from './arrivals';
import * as baths from './baths';
import * as bill from './bill';
import * as black from './black';
import * as cold from './cold';
import * as common from './common';
import * as haul from './haul';
import * as hotel from './hotel';
import * as laundry from './laundry';
import * as orchard from './orchard';
import * as switchboard from './switchboard';

const ALL: { lines: Lines; goals: Record<string, string>; asks: Asks }[] = [common, bill, arrivals, orchard, laundry, cold, baths, switchboard, black, haul];
export const LINES: Lines = Object.assign({}, ...ALL.map((c) => c.lines), hotel.lines);
export const GOALS: Record<string, string> = Object.assign({}, ...ALL.map((c) => c.goals));
export const ASKS: Asks = Object.assign({}, ...ALL.map((c) => c.asks));

/** The parts of every beat in order, and the versions of every set. */
const BEATS = new Map<string, string[]>(), SETS = new Map<string, string[]>();
for (const [id, l] of Object.entries(LINES)) {
  const put = (m: Map<string, string[]>, k: string) => { const a = m.get(k); if (a) a.push(id); else m.set(k, [id]); };
  if (l.set) { put(SETS, l.set); put(BEATS, id); } else { const m = /^(.*)\.(\d+)$/.exec(id); put(BEATS, m ? m[1] : id); }
}
for (const a of BEATS.values()) a.sort((x, y) => Number(/(\d+)$/.exec(x)?.[1] ?? 0) - Number(/(\d+)$/.exec(y)?.[1] ?? 0));
const last = new Map<string, string>();
/** Line ids behind a name used in say(). Sets never give the same version twice in a row. */
export function beat(id: string, rnd: () => number = Math.random): string[] {
  const set = SETS.get(id);
  if (set) { const c = set.length > 1 ? set.filter((x) => x !== last.get(id)) : set, k = c[Math.floor(rnd() * c.length)]; last.set(id, k); return [k]; }
  return BEATS.get(id) ?? (LINES[id] ? [id] : []);
}
export const line = (id: string): Line | undefined => LINES[id];
export { TAGS, type Tag } from './hotel';
