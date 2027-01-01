import { V3, sub } from '../core/math';
import type { ChapterId, PickupKind, SpawnDef } from '../level/types';
import { type ShotKind } from './config';
import { Enemy } from './enemy';
import type { World } from './world';

/** Chapters in which the Lost and Found comes by, once per flight. */
const ROUNDS: ChapterId[] = ['orchard', 'cold', 'baths', 'switchboard'];

/**
 * The Lost and Found: a carpet bag under an umbrella. Collects whatever lies around, never fires a shot, and runs as soon as it is looked at.
 * Every hit shakes something out of it. Whoever catches it gets everything back and a good handful of spare parts.
 * It is always in the mode 'leave', so that scripts, squad and computer pilot take no notice of it.
 */
export class Finder extends Enemy {
  loot: PickupKind[] = ['kite']; run = false; /** seconds until it has found its way out */ left = 0; private caught = 0; private shaken = 0; private idle = 0;
  constructor(w: World, p: V3, group: string, spec: Partial<SpawnDef> = {}) { super(w, 'finder', p, group, spec); this.def = { ...this.def }; this.mode = 'leave'; this.pace(); }
  get hot() { return this.run; }
  private pace() { this.def.speed = this.run ? 20 + this.w.diff.flank * 6 : 9; }

  /** Runs every normal hit through the rules of the others, but never lets it get angry. */
  private as(f: () => void) { this.mode = 'idle'; f(); if (this.hp > 0) this.mode = 'leave'; this.token = false; }
  damage(d: number, from: V3, byShot: boolean, kind?: ShotKind) {
    if (this.hp <= 0) return; this.as(() => super.damage(d, from, byShot, kind)); if (this.hp <= 0) return; this.flee();
    for (this.shaken += d; this.shaken > this.max * 0.22; this.shaken -= this.max * 0.22) { this.w.drop(this.loot.length > 1 ? this.loot.pop()! : this.w.rng.next() < 0.5 ? 'ammo' : 'hound', this.p); this.w.gain(1, this.p); }
  }
  stagger(s: number, by: 'heavy' | 'case' | 'pass') { this.as(() => super.stagger(s, by)); }
  mark() { this.as(() => super.mark()); }
  protected die() { for (const k of this.loot) this.w.drop(k, this.p); super.die(); this.w.learn('finder.got'); }
  forget() { super.forget(); this.mode = 'leave'; }

  private flee() { if (this.run) return; this.run = true; this.left = 24; this.pace(); this.hasGoal = false; const w = this.w; w.ev.push({ t: 'squeal', p: this.p.clone() }); w.learn('finder'); }
  private vanish() { const w = this.w; this.gone = true; this.hp = 0; this.goneT = 0.3; w.ev.push({ t: 'vanish', p: this.p.clone() }); w.learn('finder.lost'); }

  protected think() {
    const w = this.w, pl = w.player, d = this.p.dist(pl.p), see = pl.alive && d < 60 && w.bvh.clear(this.p, pl.p); this.known.copy(pl.p);
    if (this.run) {
      if (this.left <= 0 && (!see || d > 45 || this.left < -7)) { this.vanish(); return; }
      if (!this.hasGoal || (d < 16 && this.goal.dist(pl.p) < 14)) { // away from the ship, around a corner if there is one
        const nav = w.nav, c: number[] = []; nav.around(this.p, 50, (i, d2) => { if (d2 > 150 && nav.clear[i] >= this.clearR) c.push(i); }); let best = -1, bs = -1e9; const to = sub(pl.p, this.p).norm();
        for (let k = 0; k < Math.min(22, c.length); k++) { const i = c[w.rng.int(c.length)], q = nav.p[i], a = sub(q, this.p), l = a.len() || 1, s = q.dist(pl.p) * 0.8 - Math.max(0, a.dot(to) / l) * 40 + (w.bvh.clear(q, pl.p) ? -8 : 6) - Math.abs(l - 30) * 0.2; if (s > bs) { bs = s; best = i; } } if (best >= 0) this.go(best, true);
      }
      return;
    }
    // looked at from close by: stands still for a moment as if nobody could see it then
    this.caught = see && d < 30 ? this.caught + w.diff.think : Math.max(0, this.caught - 0.1); if (this.caught > 1.3) { this.flee(); return; }
    if (this.caught > 0) { this.hasGoal = false; return; }
    let best = null, bd = 42; for (const k of w.pickups) if (!k.taken && k.p.dist(pl.p) > 9) { const l = k.p.dist(this.p); if (l < bd) { bd = l; best = k; } }
    if (best && bd < 3.2) { best.taken = true; if (this.loot.length < 9) this.loot.push(best.kind); w.ev.push({ t: 'snatch', p: best.p.clone() }); this.hasGoal = false; this.idle = 0; return; }
    if (this.hasGoal) return; if (best && this.idle < 4) { this.idle++; this.visit(best.p, 2.6); return; } this.idle = 0;
    // otherwise towards where the player will come across it
    const nav = w.nav, c: number[] = []; nav.around(pl.p, 30, (i, d2) => { if (d2 > 200 && nav.clear[i] >= this.clearR) c.push(i); }); if (!c.length) return; let to = c[w.rng.int(c.length)]; const f = pl.q.fwd(); for (let k = 0; k < 8; k++) { const i = c[w.rng.int(c.length)]; if (sub(nav.p[i], pl.p).dot(f) > 8 && w.bvh.clear(nav.p[i], pl.p)) { to = i; break; } } this.go(to);
  }
  protected shoot() { /* never */ }
  protected steer(dt: number, want: V3, speed: number) { this.left -= dt; if (this.run || this.caught <= 0 || this.hasGoal) return false; void speed; want.set(0, Math.sin(this.phase * 9) * 0.5, 0); return true; }
  protected face() { return this.caught > 0 && !this.run ? sub(this.w.player.p, this.p) : null; }
}

/** Decides when it comes by: in a quiet moment, out of sight, where the ship can get to. */
export class LostAndFound {
  /** the one that is here right now */ one: Finder | null = null; private at: number; private t = 0; done = false;
  constructor(private w: World) { this.at = 45 + (w.diffIndex * 7919 + w.nav.p.length) % 50; }
  step(dt: number) {
    const w = this.w; if (this.done || (this.t -= dt) > 0) return; this.t = 1; if (!ROUNDS.includes(w.chapter.id) || w.heat || w.stealth) { this.done = true; return; }
    if (w.time < this.at || !w.player.alive || w.drone || w.talking || w.done || w.enemies.some((e) => e.hp > 0 && (e.mode === 'fight' || e.kind === 'manager')) || w.waters.some((a) => Math.abs(a.to - a.y) > 0.05)) return;
    const s = this.place(); if (s) { this.one = w.spawn('finder', s, 'lost') as Finder; this.done = true; }
  }
  private place(): V3 | null {
    const w = this.w, nav = w.nav, p = w.player.p, c: number[] = [], from = nav.nearest(p, w.bvh); nav.around(p, 46, (i, d2) => { if (d2 > 18 * 18 && nav.clear[i] >= 2.2) c.push(i); });
    for (let k = 0; k < Math.min(10, c.length); k++) { const i = c[w.rng.int(c.length)], q = nav.p[i]; if (w.bvh.clear(p, q)) continue; const way = nav.path(from, i, 1.8, (d) => w.myPass(d), undefined, 2200); if (way && way.length > 1) { let l = 0; for (let j = 1; j < way.length; j++) l += nav.p[way[j]].dist(nav.p[way[j - 1]]); if (l < 85) return q.clone(); } } return null;
  }
}
