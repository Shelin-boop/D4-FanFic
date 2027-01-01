import type { Place, Speaker } from '../sim/events';
import type { World } from '../sim/world';
import { beat, line } from './index';
import type { Rank } from './types';

export interface Spoken { id: string; who: Speaker; text: string; place: Place; secs: number }
export interface SpeechOut {
  /** starts the recording. The promise ends with the line, null without a recording */ voice(id: string, place: Place): Promise<unknown> | null;
  stop(): void;
  /** key names in the text: {lamp} becomes the key the player has chosen */ fill(text: string): string;
}
interface Item { ids: string[]; rank: number; at: number; place?: Place; n: number }
const RANK: Record<Rank, number> = { cutscene: 3, story: 2, hint: 1, chat: 0 };
/** how long a beat may wait before nobody wants to hear it any more, in seconds */
const WAIT = [5, 14, 1e9, 1e9];
/** Reading time of a line without a recording. */
export const reading = (t: string) => Math.max(1.9, 0.9 + t.split(/\s+/).length * 0.36);

/** Decides which line is spoken when. One voice at a time, story before hints before small talk. */
export class Speech {
  private q: Item[] = []; private cur: { item: Item; k: number; left: number; voiced: boolean; id: string } | null = null; private gap = 0; private now = 0; private n = 0;
  /** called at the start and at the end of every line */ onStart: ((l: Spoken) => void)[] = []; onEnd: (() => void)[] = [];
  world: World | null = null;
  constructor(private out: SpeechOut) {}

  get busy() { return !!this.cur || this.q.length > 0; }
  get speaking() { return this.cur ? line(this.cur.id)!.who : null; }
  say(id: string, place?: Place) {
    const ids = beat(id); if (!ids.length) { console.warn('no text for ' + id); return; }
    const rank = RANK[line(ids[0])!.rank ?? 'story']; if (this.q.some((x) => x.ids[0] === ids[0])) return;
    this.q.push({ ids, rank, at: this.now, place, n: this.n++ }); this.q.sort((a, b) => b.rank - a.rank || a.n - b.n);
    // something important does not wait for small talk
    if (this.cur && rank >= 2 && this.cur.item.rank === 0 && this.cur.left > 0.6) this.cut();
  }
  /** Repeats one line, for the log in the menu. */
  replay(id: string) { const l = line(id); if (l) { this.cut(); this.out.voice(id, l.place ?? 'radio'); } }
  private cut() { if (!this.cur) return; this.cur = null; this.out.stop(); this.gap = 0.15; for (const f of this.onEnd) f(); }
  /** Nothing more to say: new game, chapter change, skipped sequence. */
  clear() { this.q.length = 0; this.cut(); this.gap = 0; }

  /** The chapter is over: what is still to be said has to fit into `max` seconds. Hints and the oldest waiting lines go first, the line being spoken ends and the last word is always said. */
  wrap(max: number, secs: (id: string) => number | null = () => null) {
    const long = (ids: string[]) => ids.reduce((a, id) => a + (secs(id) || reading(line(id)!.text)) + 0.35, 0), c = this.cur, q = this.q = this.q.filter((x) => x.rank >= 2); if (!q.length) return;
    let sum = q.reduce((a, x) => a + long(x.ids), 0) + (c ? long(c.item.ids.slice(c.k)) : 0);
    if (c && sum > max && c.k + 1 < c.item.ids.length && c.item.rank < 2) { sum -= long(c.item.ids.slice(c.k + 1)); c.item = { ...c.item, ids: c.item.ids.slice(0, c.k + 1) }; }
    for (const x of [...q].sort((a, b) => a.n - b.n).slice(0, -1)) { if (sum <= max) return; q.splice(q.indexOf(x), 1); sum -= long(x.ids); }
    if (c && sum > max) c.item = { ...c.item, ids: c.item.ids.slice(0, c.k + 1) };
  }

  frame(dt: number) {
    this.now += dt; const c = this.cur;
    if (c) { c.left -= dt; if (c.left > 0) return; this.cur = null; for (const f of this.onEnd) f(); if (c.k + 1 < c.item.ids.length) { this.gap = 0.28; this.q.unshift({ ...c.item, ids: c.item.ids.slice(c.k + 1), rank: c.item.rank + 0.5, at: this.now }); } else this.gap = 0.55; return; }
    if ((this.gap -= dt) > 0) return;
    while (this.q.length) {
      const item = this.q.shift()!; if (this.now - item.at > WAIT[Math.floor(item.rank)]) continue;
      const k = item.ids.findIndex((id) => !this.world?.muted.has(line(id)!.who)); if (k < 0) continue; this.start(item, k); return;
    }
  }
  private start(item: Item, k: number) {
    const id = item.ids[k], l = line(id)!, place = item.place ?? l.place ?? (l.who === 'concierge' ? 'hotel' : 'radio'), text = this.out.fill(l.text), v = text === l.text ? this.out.voice(id, place) : null, secs = reading(text);
    const cur = (this.cur = { item, k, id, voiced: !!v, left: v ? secs * 3 + 6 : secs }); // with a recording this is only the emergency exit
    void v?.then(() => { if (this.cur === cur) cur.left = 0; }, () => { cur.left = Math.min(cur.left, secs); });
    for (const f of this.onStart) f({ id, who: l.who, text, place, secs });
  }
}
