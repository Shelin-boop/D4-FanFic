import { ENEMIES } from '../sim/config';

export type Row = [what: string, count: string, credits: number];
const names: Record<string, string> = {};
/** Fast passages with a clock: field in World.stats (seconds) and the line on the bill. `rideBest` is the best time before this one, see Store.done. */
const RIDES: Record<string, string> = { chute: 'Luggage Express, one way', slide: 'Water slide, one way', flight: 'Full wash, one way' };
export const ride = (st: any): number => { for (const k in RIDES) if (st?.[k] > 0) return st[k]; return 0; };
/** The hotel bill of one chapter. Only reads numbers, so it works for every chapter and in the tests. */
export function billRows(w: any): Row[] {
  const st = w.stats ?? {}, rows: Row[] = [], add = (what: string, n: number, each: number) => { if (n > 0) rows.push([what, String(n), Math.round(n * each)]); };
  for (const [k, n] of Object.entries(st.kills ?? {}) as [string, number][]) { const d = (ENEMIES as any)[k]; if (d) add(`Replacement ${(names[k] ?? d.name).toLowerCase()}`, n, d.price); }
  add(st.stars === 1 && st.star ? `Employee of the month, ${st.star}` : 'Employees of the month', st.stars, 1500);
  add('Removing Gauss slugs from the walls', st.gauss, 2); add('Pet fee, Hound missiles', st.hounds, 45); add('Kite, not returned', st.kites, 120); add('Champagne, by the bottle', st.bottles, 95); add('Damaged luggage', st.crates, 60); add('Broken furniture', st.broken, 35); add('Lamps, glass only', st.lamps, 20);
  add('Doors opened without asking', st.doors, 80); add('Scratched brass', st.bumps, 15); add('Reception bell', st.bell, 1); add('Orange juice, by the glass', (st as { juice?: number }).juice ?? 0, 4);
  for (const k in RIDES) if (st[k] > 0) { const t = st[k].toFixed(1), b = st.rideBest > 0 ? st.rideBest.toFixed(1) : ''; rows.push([`${RIDES[k]} (${t} s${!b ? '' : +t < +b ? ', your best so far' : `, your best is ${b} s`})`, '1', 25]); }
  add('Wreck removal', st.deaths, 800); if (st.wishes > 0) rows.push(['Special requests, no charge', String(st.wishes), 0]);
  const left = w.heat /* overtime: the bill is the score and never goes down */ ? 0 : (w.enemies ?? []).filter((e: any) => e.hp > 0).length; if (left > 0) rows.push(['Discount for staff left in working order', String(left), -left * 90]);
  return rows;
}
export const billSum = (w: any) => billRows(w).reduce((a, r) => a + r[2], 0);
export const credits = (n: number) => n.toLocaleString('en-US') + ' cr';
