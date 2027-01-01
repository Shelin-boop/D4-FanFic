import { Quat, V3, clamp, cross, damp, sub, v3 } from '../core/math';
import type { Drone, Input, Thing, World } from './world';

/** Why a flight ended: a wall, no fuel left, something else was hit, or the player let go of it. */
export type KiteWhy = 'wall' | 'fuel' | 'thing' | 'machine' | 'cancel';
export interface KiteEnd { why: KiteWhy; p: V3; thing?: Thing }
export interface KiteOpts {
  /** m/s, without input */ speed?: number;
  /** puzzle flight: touching a wall only bumps, flying straight into it breaks the Kite */ free?: boolean;
  /** seconds */ fuel?: number;
  /** view angle */ fov?: number; label?: string;
  /** meters up to which the wall may come. The Kite is 0.35 m thick */ radius?: number;
}

/**
 * The Kite: a rocket with a camera in the nose. The player looks through it and steers it, the ship waits.
 * `launchKite` puts it into the world as w.drone, `step` moves it and says when the flight is over.
 */
export class Kite implements Drone {
  /** charges left after the one that is about to go */ more = 0; p: V3; q: Quat; v: V3; fov: number; label: string; fuel: number; speed: number; free: boolean; radius: number; age = 0;
  /** wanted factor on the speed, for junctions */ slow = 1;
  private n = v3(); private roll = 0;
  constructor(private w: World, p: V3, q: Quat, o: KiteOpts = {}) {
    this.p = p.clone(); this.q = q.clone(); this.speed = o.speed ?? 26; this.free = o.free ?? false; this.fuel = o.fuel ?? 12; this.fov = o.fov ?? 84; this.label = o.label ?? 'KITE'; this.radius = o.radius ?? 0.35;
    this.v = this.q.fwd().mul(this.speed * 0.4);
  }

  step(dt: number, i: Input): KiteEnd | null {
    const w = this.w, n = this.n; this.age += dt; this.fuel -= dt;
    if (i.tow && this.age > 0.4) return this.end('cancel');
    // the nose shows where it wants to go, the body follows a moment later
    const f = this.q.fwd(), k = (i.fwd < 0 ? 1 + i.fwd * 0.68 : 1 + i.fwd * 0.35) * this.slow * (i.boost && !this.free ? 1.4 : 1);
    const want = f.clone().mul(this.speed * k).addS(this.q.right(), i.side * this.speed * 0.3).addS(this.q.up(), i.lift * this.speed * 0.3);
    this.v.lerp(want, damp(this.free ? 9 : 5, dt));
    // stays upright by itself, leans a little into curves
    const r = this.q.right(), u = this.q.up(); if (Math.abs(f.y) < 0.85) { const a = clamp(Math.atan2(r.y, u.y), -1, 1) * damp(3, dt); this.q.mul(Quat.axis(0, 0, 1, -a)).norm(); }
    const l = this.v.len() * dt, d = this.v.clone().norm();
    const hard = this.v.len() > (this.free ? 8 : 4); if (hard && l > this.radius * 0.2 && w.bvh.cast(this.p, d, l + this.radius) && w.bvh.hitN.dot(d) < -0.85) { this.p.addS(d, Math.max(0, w.bvh.hitT - this.radius)); return this.end('wall'); }
    this.p.addS(this.v, dt);
    if (w.bvh.pushOut(this.p, this.radius, n)) {
      const on = this.v.clone().norm().dot(n);
      if (on < (this.free ? -0.9 : -0.55) && hard) return this.end('wall');
      if (on < 0) { this.v.addS(n, -this.v.dot(n) * 1.25); if (this.age % 0.2 < dt) w.ev.push({ t: 'bump', p: this.p.clone().addS(n, -this.radius), n: n.clone(), v: 17 }); }
      // a careful hand on the rudder: the nose turns along the wall
      const fn = f.dot(n); if (this.free && fn < 0) { const to = f.clone().addS(n, -fn * 1.1).norm(), ax = cross(f, to), s = ax.len(); if (s > 1e-4) { ax.mul(1 / s); const m = Math.min(Math.asin(Math.min(1, s)), 2.6 * dt); this.q = Quat.axis(ax.x, ax.y, ax.z, m).mul(this.q).norm(); } }
    }
    for (const o of w.doors) if (o.open < 0.97 && o.c.dist(this.p) < 12) for (const b of o.boxes) if (b.sphere(this.p, this.radius, n) > 0) return this.end('wall');
    for (const t of w.things) if (t.solid && t.visible && t.p.dist(this.p) < t.reach + this.radius && t.touch(this.p, this.radius, n) > 0) return this.end('thing', t);
    for (const e of w.enemies) if (e.hp > 0 && e.p.dist(this.p) < e.def.r + this.radius) { if (!this.free) e.damage(160, w.player.p, true); return this.end('machine'); }
    if (this.fuel <= 0) return this.end('fuel');
    return null;
  }
  private end(why: KiteWhy, thing?: Thing): KiteEnd {
    const w = this.w; if (w.drone === this) w.drone = null;
    if (why !== 'cancel') w.ev.push({ t: 'boom', p: this.p.clone(), size: this.free ? 0.7 : 2, kind: 'shot' }); else w.fx('sparks', this.p);
    return { why, p: this.p.clone(), thing };
  }
}

export function launchKite(w: World, p: V3, q: Quat, o: KiteOpts = {}) {
  const k = new Kite(w, p, q, o); w.drone = k; w.ev.push({ t: 'fire', kind: 'hound', p: p.clone(), d: k.q.fwd(), mine: true }); return k;
}

/** The computer pilot at the rudder: turns the nose towards a point and brakes when it has to turn a lot. */
export function steerKite(w: World, k: Kite, to: V3, dt: number, i: Input) {
  const l = k.q.unrot(sub(to, k.p).norm()), yaw = Math.atan2(l.x, -l.z), pitch = -Math.atan2(l.y, Math.hypot(l.x, l.z)), m = 5 * dt, off = Math.hypot(yaw, pitch);
  w.look(clamp(yaw * 0.25, -m, m), clamp(pitch * 0.25, -m, m), 0); i.fwd = off > 0.5 ? -1 : off > 0.2 ? -0.4 : 0; return i;
}
