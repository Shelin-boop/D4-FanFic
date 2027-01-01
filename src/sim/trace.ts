import { Quat, V3, v3 } from '../core/math';
import type { ShipKind } from '../level/types';
import type { World } from './world';

/** The best flight through a chapter, written down four times a second, so that the player can race against it. No engine imports: the tests run this file in Node. */
const STEP = 0.25, WIDE = 8, MOST = 7200, KEY = 'tolliver-deep-flights', SCALE = 16, TURN = 30000;
const KINDS: ShipKind[] = ['tern', 'darter', 'drayhorse'];
const clip = (x: number) => Math.max(-32767, Math.min(32767, Math.round(x)));

/** Writes while the player flies. */
export class Recorder {
  private d: number[] = []; private t0 = 0;
  constructor(private w: World) {}
  step() {
    const w = this.w, t0 = w.stats.start, t = w.time - t0; if (t0 !== this.t0) { this.t0 = t0; this.d.length = 0; } /* the clock of the bill starts when the script says so */ while (this.d.length / WIDE <= t / STEP && this.d.length / WIDE < MOST) { const p = w.player.p, q = w.player.q; this.d.push(clip(p.x * SCALE), clip(p.y * SCALE), clip(p.z * SCALE), clip(q.x * TURN), clip(q.y * TURN), clip(q.z * TURN), clip(q.w * TURN), Math.max(0, KINDS.indexOf(w.ship))); }
  }
  get data() { return Int16Array.from(this.d); }
}

export interface Flown { time: number; d: Int16Array }
const pack = (a: Int16Array) => { const b = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < b.length; i += 4096) s += String.fromCharCode(...b.subarray(i, i + 4096)); return btoa(s); };
const unpack = (t: string) => { const s = atob(t), b = new Uint8Array(s.length & ~15); for (let i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); return new Int16Array(b.buffer); };

/** One flight for each chapter, apart from the saved game: losing them costs nothing but the race. */
export class Flights {
  private all: Record<string, { time: number; d: string }> = {};
  constructor(private shelf: { getItem(k: string): string | null; setItem(k: string, v: string): void } | null = (() => { try { return localStorage; } catch { return null; } })()) {
    try { const o = JSON.parse(this.shelf?.getItem(KEY) ?? '{}'); for (const [k, v] of Object.entries(o ?? {}) as [string, any][]) if (v && v.time > 0 && typeof v.d === 'string') this.all[k] = { time: v.time, d: v.d }; } catch { /* a damaged file means no race */ }
  }
  time(c: string): number | null { return this.all[c]?.time ?? null; }
  get(c: string): Flown | null { const f = this.all[c]; if (!f) return null; try { const d = unpack(f.d); return d.length > WIDE * 8 ? { time: f.time, d } : null; } catch { return null; } }
  /** Keeps the flight when it was the fastest so far. */
  offer(c: string, time: number, d: Int16Array): boolean { if (!(time > 0) || d.length < WIDE * 8 || time >= (this.all[c]?.time ?? Infinity)) return false; this.all[c] = { time, d: pack(d) }; try { this.shelf?.setItem(KEY, JSON.stringify(this.all)); } catch { /* no room left, then only until the game is closed */ } return true; }
}

/** The old flight next to the new one: where the other ship is now, and how far ahead or behind the player is. */
export class Race {
  p = v3(); q = new Quat(); kind: ShipKind = 'tern'; /** the other ship has arrived */ home = false; /** seconds, above zero: behind */ gap = 0; /** false while the player is somewhere the old flight never was */ near = false;
  private at = 0; private n: number; private nextT = 0; private a = v3(); private b = v3(); private r = new Quat();
  constructor(private f: Flown) { this.n = f.d.length / WIDE; }
  private place(i: number, p: V3, q?: Quat) { const d = this.f.d, k = i * WIDE; p.set(d[k] / SCALE, d[k + 1] / SCALE, d[k + 2] / SCALE); if (q) { q.x = d[k + 3] / TURN; q.y = d[k + 4] / TURN; q.z = d[k + 5] / TURN; q.w = d[k + 6] / TURN; } }
  step(w: World) {
    const t = Math.max(0, w.time - w.stats.start), x = t / STEP, i = Math.min(this.n - 1, Math.floor(x)), j = Math.min(this.n - 1, i + 1), u = Math.min(1, x - i); this.home = x >= this.n - 1; this.kind = KINDS[this.f.d[i * WIDE + 7]] ?? 'tern';
    this.place(i, this.a, this.q); this.place(j, this.b, this.r); const far = this.a.dist(this.b) > 20; /* a new ship at the checkpoint does not fly there */ this.p.copy(this.a); if (!far) { this.p.lerp(this.b, u); this.q.slerp(this.r, u); }
    if (w.time < this.nextT) return; this.nextT = w.time + 0.5;
    // where was the old flight when it was here? Only a little back and some way on, so that a way flown twice is not mistaken
    let best = 15, k = -1; for (let s = Math.max(0, this.at - 20); s < Math.min(this.n, this.at + 160); s++) { this.place(s, this.a); const d = this.a.dist(w.player.p) + Math.abs(s - this.at) * 0.02; if (d < best) { best = d; k = s; } }
    if (k < 0) k = this.lost(w); this.near = k >= 0; if (k < 0) return; this.at = k;
    // both may have waited here: as long as the clock lies within that time nobody is ahead
    const by = (s: number) => { this.place(s, this.a); return this.a.dist(w.player.p); }, lim = by(k) + 3; let lo = k, hi = k; while (lo > 0 && by(lo - 1) < lim) lo--; while (hi < this.n - 1 && by(hi + 1) < lim) hi++; this.gap = (x < lo ? x - lo : x > hi ? x - hi : 0) * STEP;
  }
  /** Far away from the line for long: look at all of it again. */
  private lost(w: World): number { let best = 10, k = -1; for (let s = this.at; s < this.n; s += 2) { this.place(s, this.a); const d = this.a.dist(w.player.p); if (d < best) { best = d; k = s; } } return k; }
  /** In words, for the line under the goal. */
  get text() { const s = Math.round(Math.abs(this.gap)); return s < 1 ? 'Level with your best flight' : `${s} s ${this.gap > 0 ? 'behind' : 'ahead of'} your best flight`; }
}
