import { Quat, V3, clamp, sub, v3 } from '../core/math';
import type { ChapterId, EnemyKind, SpawnDef } from '../level/types';
import { ShotKind, pace } from './config';
import { Enemy } from './enemy';
import type { Shot, World } from './world';

/** Which machines of a group are Housekeepers: number in the list of the level. They take the place of a Porter or a Gardener. */
export const KEEPERS: Partial<Record<ChapterId, Record<string, number>>> = { cold: { works: 4, store: 4 }, baths: { drain: 1 }, switchboard: { battery: 2, station: 1 } };
export const kindOf = (c: ChapterId, g: string, i: number, kind: EnemyKind): EnemyKind => (KEEPERS[c]?.[g] === i ? 'keeper' : kind);

/** size: what fits into the bag, in damage. reach: m, from which the ship feels the pull. pull: m/s2. time: s. near: a ship this close to the nozzle blocks it. */
export const BAG = { size: 150, reach: 32, cone: 0.8, pull: 15, time: 3.3, bend: 22, near: 1.9 };

/**
 * A flying vacuum cleaner. After a warning it sucks for about three seconds: shots from the front bend into its nozzle, and the ship is pulled towards it.
 * Everything goes into the bag on its back. A bag that is not full is emptied in the direction of the ship. A full one bursts.
 */
export class Keeper extends Enemy {
  /** seconds left: sucking, before it blows, blowing */ suck = 0; ready = 0; blow = 0; /** 0 to 1 */ bag = 0; /** shakes after every swallowed shot */ gulp = 0; /** of the motor, 0 to 1: it already swallows shots while it starts */ power = 0; private coins = 0; private n3 = v3();

  /** The opening of the nozzle. */
  nozzle(out = v3()) { return this.q.rot(out.set(0, -0.35, -this.def.r - 0.75), out).add(this.p); }

  protected steer(_dt: number, want: V3) { if (this.suck <= 0 && this.ready <= 0 && this.blow <= 0 && this.warnT <= 0) return false; want.set(0, Math.sin(this.phase * 2.1) * 0.8, 0); return true; }
  protected dodge(dt: number) { if (this.suck <= 0) super.dodge(dt); }

  /** The bag on the back is soft. */
  damage(d: number, from: V3, byShot: boolean, kind?: ShotKind) { const b = sub(from, this.p).norm().dot(this.q.fwd()); super.damage(byShot && b < -0.3 ? d * 1.6 : d, from, byShot, kind); }

  protected shoot(dt: number) {
    const w = this.w, D = w.diff, d = this.def, pl = w.player; this.fireT -= dt * D.rate; this.gulp = Math.max(0, this.gulp - dt * 4);
    if (this.warnT > 0) { this.warnT -= dt; this.power = Math.min(1, this.power + dt / d.warn); this.draw(dt); if (this.hp <= 0) return; if (this.warnT <= 0) { this.warnT = 0; this.suck = BAG.time + D.react * 0.4; w.ev.push({ t: 'keeper', p: this.p.clone(), how: 'suck' }); } return; }
    if (this.suck > 0) { this.suck -= dt; this.power = Math.min(1, this.power + dt * 3); this.draw(dt); if (this.hp > 0 && this.suck <= 0) this.stop(); return; } this.power = Math.max(0, this.power - dt * 1.5);
    if (this.ready > 0) { this.ready -= dt; if (this.ready <= 0) { this.coins = Math.ceil(this.bag * (6 + D.flank * 6)); this.blow = 0.7; w.ev.push({ t: 'keeper', p: this.nozzle(), how: 'blow' }); } return; }
    if (this.blow > 0) {
      const was = this.blow; this.blow -= dt; this.bag *= Math.exp(-3.5 * dt); const total = this.coins, a = Math.floor((1 - was / 0.7) * total), b = Math.min(total, Math.floor((1 - Math.max(0, this.blow) / 0.7) * total)), o = this.nozzle(this.n3), to = sub(this.known, o).norm();
      for (let i = a; i < b; i++) w.fire('tip', o, to.clone().addS(w.rng.dir(), 0.13).norm(), false, this); if (this.blow <= 0) { this.bag = 0; this.token = false; this.goalT = 0; } return;
    }
    if (this.fireT <= 0 && this.token && this.sees && this.mode === 'fight') { const l = pl.p.dist(this.p); if (l < BAG.reach * 0.85 && sub(pl.p, this.p).dot(this.q.fwd()) > l * 0.8) { this.warnT = d.warn * (0.8 + D.react * 0.5); this.fireT = d.fire * w.rng.range(0.85, 1.25); this.hasGoal = false; w.ev.push({ t: 'warn', p: this.p.clone(), kind: this.kind, time: this.warnT }); } }
  }

  /** One step of sucking. The ship feels it only when the motor is at full speed. */
  private draw(dt: number) {
    const w = this.w, pl = w.player, o = this.nozzle(this.n3), f = this.q.fwd(), reach = BAG.bend * this.power; if (this.suck > 0) w.learn('keeper.first');
    for (const s of w.shots) if (s.mine && !s.dead && !s.stuck && s.kind !== 'kite') {
      const to = sub(o, s.p), l = to.len() || 1e-3; if (l > reach) continue; const step = s.speed * dt; if (l < 0.9 + step) { this.swallow(s); if (this.hp <= 0) return; continue; }
      if (to.dot(f) > -l * 0.5 || to.dot(s.d) < l * 0.2) continue; s.d.lerp(to.mul(1 / l), Math.min(1, (step / l) * 2.4 + dt * 2)).norm(); s.target = null;
    }
    if (!pl.alive || w.drone || this.suck <= 0) return; const d = sub(o, pl.p), l = d.len() || 1e-3; if (l > BAG.reach || d.dot(f) > -l * BAG.cone || !w.bvh.clear(pl.p, this.p)) return;
    if (l < BAG.near + w.flight.radius) {
      // the ship blocks the nozzle: both are blown apart
      pl.push.copy(d).mul(-24 / l); pl.v.mul(0.2); this.v.addS(d, 9 / l); w.hurt(7 * w.squad.damage, d); w.ev.push({ t: 'keeper', p: o.clone(), how: 'burp' }); w.ev.push({ t: 'shake', v: 0.35 }); this.stop(); return;
    }
    const k = BAG.pull * (1 - (l / BAG.reach) * 0.65) * pace(w.flight) * Math.min(1, this.suck * 3); pl.push.addS(d, (k * dt) / l);
  }
  private swallow(s: Shot) {
    const w = this.w; s.dead = true; this.by.add(s.kind === 'spark' ? 'hound' : s.kind); w.stats.hits++; this.gulp = 1; w.ev.push({ t: 'keeper', p: s.p.clone(), how: 'gulp' });
    // a flare burns inside the bag, a Hound goes off in it
    this.bag += (s.kind === 'flare' ? BAG.size * 0.25 : s.kind === 'hound' ? BAG.size * 0.5 : s.dmg) / (BAG.size * w.diff.hp); if (s.kind === 'flare') this.lit = 8; if (this.bag >= 1) { if (this.suck > 0) this.burst2(); else this.bag = 0.99; }
  }
  /** Too much. Hurts everybody around it, and it has no bag any more. */
  private burst2() {
    const w = this.w, p = this.p.clone(); this.bag = 1; this.suck = 0; w.ev.push({ t: 'keeper', p, how: 'burst' }); w.ev.push({ t: 'shake', v: 0.3 });
    for (const e of w.enemies) if (e !== this && e.hp > 0 && e.p.dist(p) - e.def.r < 11 && w.bvh.clear(p, e.p)) { e.damage(70, w.player.p, true); e.stagger(1.5, 'heavy'); } w.squad.soon(1.1, 'keeper.burst'); super.damage(this.max * 2, w.player.p, true);
  }
  private stop() { this.suck = 0; this.v.addS(this.q.fwd(), -2); if (this.bag > 0.04) this.ready = 0.55; else { this.token = false; this.goalT = 0; } }
  /** Nothing comes out any more, but what is in the bag stays there. */
  protected breakOff() { super.breakOff(); this.suck = this.ready = this.blow = 0; }
  protected die() { if (this.w.campaign.facts['first.keeper.burst']) this.w.squad.soon(2, 'keeper.got'); super.die(); }
  forget() { super.forget(); this.suck = this.ready = this.blow = 0; }
  constructor(w: World, p: V3, group: string, spec: Partial<SpawnDef>) { super(w, 'keeper', p, group, spec); this.q = Quat.look(sub(w.player.p, p).norm()); this.fireT = clamp(this.fireT * 0.4, 0.1, 0.5); }
}
