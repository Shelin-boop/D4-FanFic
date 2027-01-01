import { Quat, v3 } from '../core/math';
import type { ScreenDef } from './types';
import type { World } from '../sim/world';

/** The split-flap wall in the door log. */
export const WALL: ScreenDef = { id: 'log', p: v3(0, -10.7, -77.84), q: Quat.axis(0, 1, 0, Math.PI), w: 16.5, h: 9.5, cols: 48, rows: 16, style: 'flap' };
const HEAD = row('TIME', 'DOOR', 'WATER BELOW'), FIRST = [row('DAY 1', 'ALL DOORS SHUT', '0.0 M'), row('', '63 GUESTS TO PRESSURE VAULT', ''), row('', 'TOW REQUESTED', '')];

function row(time: string, name: string, water: string) { const n = name.toUpperCase().slice(0, 48 - 10 - water.length - 1); return (time.padEnd(10) + n).padEnd(48 - water.length) + water; }
const two = (n: number) => String(Math.floor(n)).padStart(2, '0');
/** Real time of day if it is known, otherwise the time since the game began. */
const time = (clock: number, sec: number) => { if (clock > 0) { const d = new Date(clock); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(two).join(':'); } return [sec / 3600, (sec / 60) % 60, sec % 60].map(two).join(':'); };

/** Every door this player has opened. Behind it the water level one floor down, which goes up with every door. */
export function rows(w: World) { const l = w.campaign.doors, n = l.length; return l.map((d, i) => row(time(d.clock, d.time), d.name, (0.3 + 11.3 * Math.pow((i + 1) / n, 1.6)).toFixed(1) + ' M')); }

export type Page = 'off' | 'doors' | 'first' | 'mad';
/** What the wall shows. 'doors': the newest doors, 'first': what stood there before we came, 'mad': the water is in the walls. */
export function page(w: World, p: Page): string[] {
  // the newest door stands at the bottom. A short list (chapter started from the key board) stands where the sequence reads along
  const N = WALL.rows - 1, l = rows(w), none = (n: number) => Array<string>(Math.max(0, n)).fill(''), pad = (a: string[], top = 0) => [HEAD, ...none(top), ...a, ...none(N - top - a.length)];
  if (p === 'off') return Array<string>(WALL.rows).fill(''); if (p === 'doors') return pad(l.slice(-N), l.length < 4 ? 10 : Math.max(0, 12 - l.length)); if (p === 'first') return pad([...FIRST, ...l.slice(0, N - 3)]);
  return Array.from({ length: WALL.rows }, (_, i) => Array.from({ length: WALL.cols }, (_, k) => 'ACEHKMORTWX0123456789 .-'[(i * 31 + k * 17 + ((i * k) % 7) * 5) % 24]).join(''));
}
