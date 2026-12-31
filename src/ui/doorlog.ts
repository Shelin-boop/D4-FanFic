import type { DoorRecord } from '../sim/campaign';
import { ABOUT } from './chapters';
import { h } from './el';

const two = (n: number) => String(n).padStart(2, '0');
/** The real time when the player opened the door. Without a clock: the time in the game. */
export function stamp(d: DoorRecord) { if (d.clock > 0) { const t = new Date(d.clock); return `${two(t.getHours())}:${two(t.getMinutes())}:${two(t.getSeconds())}`; } return `${two(Math.floor(d.time / 3600))}:${two(Math.floor(d.time / 60) % 60)}:${two(Math.floor(d.time) % 60)}`; }
/** Water one floor down, in meters: goes up with every door, a little faster towards the end. */
export const level = (i: number, n: number) => (n > 0 ? 11.4 * Math.pow((i + 1) / n, 1.35) : 0);

/** The list on paper: the days before the player came, then every door the player has opened. */
export function printout(doors: DoorRecord[]) {
  const n = doors.length, row = (cls: string, a: string, b: string, c: string, v: number) => { const r = h('tr' + cls, {}, h('td', {}, a), h('td', {}, b), h('td', {}, c), h('td', {}, h('i'), a === '...' ? '' : v.toFixed(2) + ' m')); r.style.setProperty('--v', String(v / 11.4)); return r; };
  const day = (d: number) => row('.day.on', `Day ${d}`, 'All floors', 'All doors shut.', 0), first = [row('.day.first.on', 'Day 1', 'All floors', 'All doors shut. 63 guests taken to the pressure vault. Tow requested.', 0), ...[2, 3, 4, 5].map(day), row('.day.gap.on', '...', '', '', 0), ...[18, 19].map(day)];
  const ours = doors.map((d, i) => row('.mine', stamp(d), ABOUT[d.chapter]?.title ?? '', `${d.name || d.id}, opened from outside`, level(i, n)));
  return { table: h('table', {}, h('tr.top.on', {}, h('th', {}, 'Time'), h('th', {}, 'Floor'), h('th', {}, 'Door'), h('th', {}, 'Water below')), ...first, ...ours), ours };
}

/** Chapter 6, for players who use large text: the list from the wall as a page in front of the picture. Follows the spoken lines switchboard.log.1 to .10. */
export class DoorLog {
  private e: HTMLElement | null = null; private sheet!: HTMLElement; private timer = 0; private step = 0;
  constructor(private host: HTMLElement, private tick: () => void) {}
  get open() { return !!this.e; }

  /** Returns true when the line belongs to the log. */
  line(id: string, doors: DoorRecord[], calm = false): boolean {
    const n = Number(/^switchboard\.log\.(\d+)$/.exec(id)?.[1] ?? 0); if (!n) { if (this.e && this.step >= 10) this.close(); return false; }
    if (!this.e) this.build(doors, calm); this.step = n; const c = this.e!.classList; if (n >= 2) c.add('ours'); if (n >= 3) c.add('water'); if (n >= 4) c.add('rise'); if (n >= 5) { clearInterval(this.timer); this.sheet.querySelectorAll('tr').forEach((r) => r.classList.add('on')); this.scroll(0, calm); } if (n >= 6) c.add('before'); if (n >= 9) c.add('dim'); return true;
  }
  close() { clearInterval(this.timer); const e = this.e; this.e = null; this.step = 0; if (e) { e.classList.add('gone'); setTimeout(() => e.remove(), 900); } }

  private build(doors: DoorRecord[], calm: boolean) {
    const { table, ours } = printout(doors); this.sheet = table; this.e = h('div.doorlog', { role: 'document' }, h('div.printout', {}, table)); this.host.append(this.e); let i = 0; const each = Math.max(45, Math.min(240, 5200 / Math.max(1, ours.length)));
    this.timer = window.setInterval(() => { const r = ours[i++]; if (!r) { clearInterval(this.timer); return; } r.classList.add('on'); this.tick(); this.scroll(1, true); }, calm ? each * 1.5 : each); this.scroll(1, true);
  }
  /** 0 is the top of the sheet, 1 the end of what has been printed so far. */
  private scroll(to: 0 | 1, jump: boolean) { const box = this.e!.firstElementChild as HTMLElement, on = this.sheet.querySelectorAll<HTMLElement>('tr.on'), last = on[on.length - 1]; box.scrollTo({ top: to ? Math.max(0, last.offsetTop + last.offsetHeight - box.clientHeight + 40) : 0, behavior: jump ? 'auto' : 'smooth' }); }
}
