import { DIFFS } from '../sim/config';
import { HALLS } from '../sim/overtime';
import { TAGS } from '../story/hotel';
import { billRows, billSum, credits, type Row } from './bill';
import type { Chapter } from './save';

/** The stamp card: small goals for playing a chapter again, and the thanks of the house for them. No engine imports: the tests run this file in Node. */
export type StampId = 'time' | 'ship' | 'small' | 'big' | 'tags' | 'own' | 'five' | 'ten';
/** place of the highest difficulty a stamp was earned on */
export type Stamps = Partial<Record<StampId, number>>;
export interface StampRow { id: StampId; name: string; /** what has to be done */ what: string; /** how it went this time */ got: string; ok: boolean }

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
interface Aim { /** seconds */ time: number; /** the bill stays below */ small: number; /** or goes above */ big: number; own: { name: string; what: string; got: (st: any, w: any) => string; ok: (st: any, w: any) => boolean; /** out of reach for the rest of this flight */ gone?: (st: any, w: any) => boolean; /** the mark to reach, for the pause menu */ need?: string } }
const hit = (st: any) => (st.shots ? st.hits / st.shots : 0), fired = (st: any) => (st.gauss || 0) + (st.hounds || 0) + (st.kites || 0) + (st.bottles || 0), left = (w: any) => (w.enemies ?? []).filter((e: any) => e.hp > 0).length, bumps = (w: any) => w.campaign?.facts?.vaultBumps ?? 0;
/** About twice the time of the computer pilot, which knows the way. The bills were measured the same way. */
export const AIMS: Record<Chapter, Aim> = {
  arrivals: { time: 240, small: 17500, big: 25000, own: { name: 'Express luggage', what: 'Go down the luggage chute in under 11 seconds.', got: (st) => (st.chute ? st.chute.toFixed(1) + ' s' : 'not yet'), ok: (st) => st.chute > 0 && st.chute < 11, gone: (st) => st.chute >= 11, need: '11 s allowed' } },
  orchard: { time: 180, small: 5600, big: 13000, own: { name: 'Light luggage', what: 'Use nothing but the Cutter.', got: (st) => (fired(st) ? `${fired(st)} other shots` : 'Cutter only'), ok: (st) => st.shots > 0 && !fired(st), gone: (st) => fired(st) > 0 } },
  laundry: { time: 300, small: 4200, big: 10000, own: { name: 'Nothing wasted', what: 'Put 60% of your shots on target.', got: (st) => Math.round(hit(st) * 100) + '%', ok: (st) => hit(st) >= 0.6, need: '60% needed' } },
  cold: { time: 210, small: 5000, big: 8500, own: { name: 'Not a scratch', what: 'Touch the walls 12 times at most.', got: (st) => `${st.bumps || 0} times`, ok: (st) => (st.bumps || 0) <= 12, gone: (st) => (st.bumps || 0) > 12, need: '12 allowed' } },
  baths: { time: 270, small: 6200, big: 14000, own: { name: 'Do not disturb', what: 'Leave 3 machines in working order.', got: (_, w) => `${left(w)} left`, ok: (_, w) => left(w) >= 3, need: '3 needed' } },
  switchboard: { time: 330, small: 18000, big: 27000, own: { name: 'No pets', what: 'Do not fire a single Hound missile.', got: (st) => (st.hounds ? `${st.hounds} fired` : 'none fired'), ok: (st) => !st.hounds, gone: (st) => st.hounds > 0 } },
  black: { time: 180, small: 400, big: 2500, own: { name: 'Nobody saw you', what: 'Never let a watchman come after you.', got: (st) => (st.caught ? 'you were seen' : 'not seen'), ok: (st) => !st.caught, gone: (st) => !!st.caught } },
  haul: { time: 480, small: 2400, big: 5500, own: { name: 'Handle with care', what: 'Let the vault touch the walls 8 times at most.', got: (_, w) => `${bumps(w)} times`, ok: (_, w) => bumps(w) <= 8, gone: (_, w) => bumps(w) > 8, need: '8 allowed' } },
};
export const ORDER: StampId[] = ['time', 'ship', 'small', 'big', 'tags', 'own'];
export const NAMES: Record<Exclude<StampId, 'own'>, string> = { time: 'In good time', ship: 'One ship was enough', small: 'Model guest', big: 'Redecorated', tags: 'Lost property', five: 'Five rounds', ten: 'Ten rounds' };
const on = (c: Chapter) => TAGS.filter((t) => t.chapter === c);
export const nameOf = (c: Chapter, id: StampId) => (id === 'own' ? AIMS[c].own.name : NAMES[id]);
export function aimOf(c: Chapter, id: StampId): string {
  const a = AIMS[c]; return { time: `Check out within ${clock(a.time)}.`, ship: 'Lose no ship.', small: `Keep the bill under ${credits(a.small)}.`, big: `Run up a bill of ${credits(a.big)} or more.`, tags: `Find all ${on(c).length} luggage tags of this floor. The ones from earlier stays count.`, own: a.own.what, five: 'Get through round 5.', ten: 'Get through round 10.' }[id];
}
/** How a finished chapter did, one line for each stamp. `tags` are all tags ever found. */
export function judge(w: any, c: Chapter, tags: string[]): StampRow[] {
  const st = w.stats ?? {}, a = AIMS[c], t = Math.max(0, (st.end || w.time) - (st.start || 0)), sum = billSum(w), mine = on(c), n = mine.filter((x) => tags.includes(x.id)).length;
  const row = (id: StampId, got: string, ok: boolean): StampRow => ({ id, name: nameOf(c, id), what: aimOf(c, id), got, ok });
  return [row('time', clock(t), t <= a.time), row('ship', st.deaths ? `${st.deaths} lost` : 'none lost', !st.deaths), row('small', credits(sum), sum < a.small), row('big', credits(sum), sum >= a.big), row('tags', `${n} of ${mine.length}`, mine.length > 0 && n === mine.length), row('own', a.own.got(st, w), a.own.ok(st, w))];
}
/** How the six stamps stand in the middle of a flight, for the pause menu. `gone`: no longer possible this time. `held`: on the card already, on this difficulty or a higher one. */
export function standing(w: any, c: Chapter, tags: string[], card: Stamps = {}, diff = 0): { name: string; text: string; state: 'open' | 'done' | 'gone' | 'held' }[] {
  const a = AIMS[c], st = w.stats ?? {}; return judge(w, c, tags).map((r) => {
    const gone = r.id === 'own' ? !!a.own.gone?.(st, w) : !r.ok && /^(time|ship|small)$/.test(r.id), sure = r.ok && /^(big|tags)$/.test(r.id); if ((card[r.id] ?? -1) >= diff) return { name: r.name, text: 'on your card', state: 'held' as const };
    return { name: r.name, text: r.id === 'time' ? `${r.got} of ${clock(a.time)}` : r.id === 'small' || r.id === 'big' ? `${billSum(w).toLocaleString('en-US')} of ${credits(a[r.id])}` : r.id === 'own' && a.own.need ? `${r.got}, ${a.own.need}` : r.got, state: gone ? ('gone' as const) : sure ? ('done' as const) : ('open' as const) };
  });
}
/** Stamps an older saved game has earned already, as far as its best results tell. */
export function backdate(c: Chapter, best: { time: number; bill: number; diff: number } | undefined, tags: string[]): Stamps {
  const out: Stamps = {}, a = AIMS[c]; if (!best) return out; if (best.time <= a.time) out.time = best.diff; if (best.bill >= a.big) out.big = best.diff; else if (best.bill > 0 && best.bill < a.small) out.small = best.diff; const mine = on(c); if (mine.length && mine.every((t) => tags.includes(t.id))) out.tags = best.diff; return out;
}

export interface Rank { at: number; name: string; /** in a sentence */ as: string; gift?: string; /** model on the dashboard */ thing?: string; label?: string }
export const RANKS: Rank[] = [
  { at: 0, name: 'Walk-in', as: 'a walk-in' },
  { at: 4, name: 'Returning guest', as: 'a returning guest', gift: 'a rubber duck', thing: 'duck', label: 'rubber duck' },
  { at: 10, name: 'Preferred guest', as: 'a preferred guest', gift: 'a reception bell', thing: 'deskbell', label: 'reception bell' },
  { at: 18, name: 'Friend of the house', as: 'a friend of the house', gift: 'a snow globe of the hotel', thing: 'globe', label: 'snow globe' },
  { at: 30, name: 'Honorary guest', as: 'an honorary guest', gift: 'a potted palm', thing: 'palm', label: 'potted palm' },
  { at: 45, name: 'Part of the furniture', as: 'part of the furniture', gift: 'the hat of the head porter', thing: 'hat', label: "head porter's hat" },
];
export const ALL = ORDER.length * Object.keys(AIMS).length + HALLS.length * 2;
export const rankOf = (n: number) => RANKS.reduce((a, r, i) => (n >= r.at ? i : a), 0);
/** What is still missing to the next rank, in words. */
export function ahead(n: number): string { const r = RANKS[rankOf(n) + 1], k = r ? r.at - n : ALL - n; return !k ? 'There is nothing left to stamp.' : `${k === 1 ? 'One more stamp' : `${k} more stamps`} and ${r ? `you are ${r.as}` : 'the card is full'}.`; }

/** Everything that was ever on a bill, added up. */
export interface Total { kills: Record<string, number>; [k: string]: number | Record<string, number> }
const SUMS = ['gauss', 'hounds', 'kites', 'crates', 'broken', 'bumps', 'bell', 'deaths', 'shots', 'hits', 'wishes', 'stars', 'bottles', 'lamps', 'doors'];
export function addUp(t: Total, w: any, sum: number, time: number, tag: 'stays' | 'nights') {
  const st = w.stats ?? {}, n = (k: string) => (t[k] as number) || 0; for (const k of SUMS) if (st[k] > 0) t[k] = n(k) + st[k]; for (const [k, v] of Object.entries(st.kills ?? {}) as [string, number][]) t.kills[k] = (t.kills[k] ?? 0) + v;
  t.bill = n('bill') + sum; t.time = n('time') + time; t[tag] = n(tag) + 1;
}
/** The same lines as on a bill. What one bill adds or takes off besides them, for example the discount, becomes the last line. */
export function account(t: Total): Row[] { const rows = billRows({ stats: t, heat: true }), rest = ((t.bill as number) || 0) - rows.reduce((a, r) => a + r[2], 0); if (rest) rows.push([rest < 0 ? 'Discounts' : 'Other services', '', rest]); return rows; }
export const diffName = (d: number) => DIFFS[d]?.name ?? '';
