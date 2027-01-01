import { Quat, type V3, sub, v3 } from '../core/math';
import { ChapterScript } from '../level/chapter';
import type { ChapterId, EnemyKind } from '../level/types';
import type { Loaded } from './create';
import type { World } from './world';
import { MAGNUM } from './magnum';
import { STARS } from './stars';

/** Overtime: one room, one ship, machines round after round. The bill is the score. Nothing of it touches the story. */
export interface Hall { id: ChapterId; name: string; zones: number[] }
export const HALLS: Hall[] = [
  { id: 'arrivals', name: 'The Atrium', zones: [1, 8] }, { id: 'orchard', name: 'The Terraces', zones: [1] }, { id: 'laundry', name: 'The Wash Hall', zones: [4] },
  { id: 'baths', name: 'The Grand Bath', zones: [1] }, { id: 'switchboard', name: 'The Telephone Exchange', zones: [1] },
];
/** The same rooms with the doors locked and other rules. */
export const overtime = (l: Loaded, h: Hall): Loaded => ({ ...l, chapter: { ...l.chapter, script: (w: World) => new Overtime(w, h.zones) } });

/** what a machine costs the round, and from which round on it comes */
const MIX: [kind: EnemyKind, cost: number, from: number][] = [['porter', 1.5, 1], ['gardener', 1.2, 1], ['bellhop', 0.4, 2], ['lifeguard', 2, 3], ['keeper', 1.8, 4]];
const AIR = 7, PAUSE = 7;

export class Overtime extends ChapterScript {
  round = 0; private star = false; private queue: EnemyKind[] = []; private spots: V3[] = []; private rest = 2.5; private next = 0; private call = 0; private busy = false;
  constructor(w: World, zones: number[]) {
    super(w); w.heat = [0.5, 1]; if (w.chapter.no >= MAGNUM.from) w.campaign.facts.magnum = 1; // whoever comes this far has found the bottle
    const N = w.nav, all: number[] = []; N.p.forEach((_, i) => { if (zones.includes(N.zone[i]) && N.clear[i] > 3.4) all.push(i); }); this.spots = all.map((i) => N.p[i]);
    const mid = v3(); for (const p of this.spots) mid.addS(p, 1 / this.spots.length); const free = all.filter((i) => N.clear[i] > 5.5), from = free.length ? free : all;
    const at = N.p[from.reduce((a, b) => (N.p[b].dist(mid) < N.p[a].dist(mid) ? b : a))]; let look = mid, far = 0;
    for (const p of this.spots) { const d = p.dist(at); if (Math.abs(p.y - at.y) < 3 && d > far && w.bvh.clear(at, p)) { far = d; look = p; } }
    const p = w.player; p.p.copy(at); p.q.copy(Quat.look(sub(look, at).norm())); w.check.p.copy(p.p); w.check.q.copy(p.q); p.ammo = 400; p.hounds = 16; p.inv = 3;
    for (const d of w.doors) { d.mode = 'locked'; d.want = false; } for (const z of zones) w.dim[z] = { v: 1, to: 1, rate: 1 }; w.goal('They are on their way');
  }
  private get alive() { let n = 0; for (const e of this.w.enemies) if (e.hp > 0) n++; return n; }
  step(dt: number) {
    const w = this.w, p = w.player; if (w.done) return;
    if (!p.alive) { if (p.deadT < 0.7) { p.deadT = 99; w.done = true; w.stats.end = w.time; } return; }
    const left = this.alive;
    if (this.busy && !this.queue.length && !left) { this.busy = false; this.rest = PAUSE; w.say('common.clear'); this.supply(); w.goal(`Round ${this.round} is over, take what you need`); }
    if (!this.busy) { if ((this.rest -= dt) <= 0) this.begin(); return; }
    // the last ones have hidden themselves: the next round comes anyway
    if (this.stageT > 110 && left < 3 && !this.queue.length && this.round % 5) { this.supply(); this.begin(); }
    if ((this.next -= dt) <= 0 && this.queue.length) { let air = 0, n = 0; for (const e of w.enemies) if (e.hp > 0) { n++; air += e.kind === 'bellhop' ? 0.34 : 1; } if (air < AIR && n < 12) { this.arrive(this.queue.shift()!); this.next = 0.6; } else this.next = 1; }
    if ((this.call -= dt) <= 0) { this.call = 5; for (const e of w.enemies) if (e.hp > 0 && (e.mode === 'idle' || e.mode === 'search')) e.hear(p.p, 0.2); }
  }
  private begin() {
    const w = this.w, n = ++this.round, R = w.rng; this.busy = true; this.to(n); this.next = 0; w.heat = [0.5 + 0.055 * n, Math.min(w.diff.attackers, 1 + Math.ceil(n / 2)) + Math.floor(n / 5)];
    let budget = 2.4 + 1.6 * n; this.queue = []; if (n % 5 === 0) { this.queue.push('head'); budget -= 5; }
    const mix = MIX.filter((m) => n >= m[2]);
    while (budget > 0) { const [kind, cost] = mix[Math.floor(R.next() * mix.length)], many = kind === 'bellhop' ? 4 : 1; for (let i = 0; i < many; i++) this.queue.push(kind); budget -= cost * many; }
    const s = STARS[w.chapter.id]; this.star = !!s && n % 3 === 0; if (this.star) this.queue.unshift(s!.kind); // every third round the Employee of the Month is on duty
    w.goal(`Round ${n}`); if (n > 1) w.say('common.more');
  }
  /** Out of sight if there is such a place, never right next to the ship or to another machine. */
  private arrive(kind: EnemyKind) {
    const w = this.w, p = w.player, R = w.rng; let best = this.spots[0], top = -1e9;
    for (let k = 0; k < 24; k++) { const s = this.spots[Math.floor(R.next() * this.spots.length)], d = s.dist(p.p); let v = -Math.abs(d - 38) - (w.bvh.clear(p.p, s) ? 14 : 0) - (d < 18 ? 60 : 0); for (const e of w.enemies) if (e.hp > 0 && e.p.dist(s) < 7) v -= 40; if (v > top) { top = v; best = s; } }
    const e = w.spawn(kind, best, 'round' + this.round, true), s = STARS[w.chapter.id]; if (this.star && s && s.kind === kind) { this.star = false; w.stars.promote(e, s.trick, s.name); }
  }
  /** Something for everybody who is still there, in sight of the ship. */
  private supply() {
    const w = this.w, p = w.player, near = this.spots.filter((s) => { const d = s.dist(p.p); return d > 8 && d < 30 && w.bvh.clear(p.p, s); }), from = near.length > 6 ? near : this.spots;
    if (w.pickups.filter((k) => !k.taken).length > 40) return;
    for (const kind of ['shield', 'shield', 'ammo', 'hound', ...(this.round % 2 ? [] : ['shield', 'energy'])] as const) w.drop(kind as any, from[Math.floor(w.rng.next() * from.length)], false);
  }
  target(): V3 | null { const f = this.foe(); if (f) return f; const w = this.w, p = w.player; let b: V3 | null = null, bd = 60; for (const k of w.pickups) if (!k.taken && (k.kind !== 'shield' || p.shield < p.max)) { const d = k.p.dist(p.p); if (d < bd) { bd = d; b = k.p; } } return b; }
}
