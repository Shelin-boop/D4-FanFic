import { Quat, V3, cross, v3 } from '../core/math';
import type { Thing, World } from '../sim/world';

/** how high the water of the canal stands */
export const POND = -16.35;
interface State { v: V3; w: V3; r: number; on: 'stem' | 'air' | 'rest' | 'water'; t: number; /** rolls well and never lies still, for the copper funnel */ slick?: boolean }
export const fruit = (r: number): State => ({ v: v3(), w: v3(), r, on: 'stem', t: 0 });

/** Apples, oranges and tomatoes: a shot or the ship knocks them off, they fall, bounce, roll and float. */
export class Fruit {
  private all: Thing[]; private n = v3(); picked = 0;
  constructor(private w: World) {
    this.all = w.things.filter((t) => t.id.startsWith('fruit'));
    for (const t of this.all) t.data = { ...t.data, v: v3(), w: v3(), on: 'stem', t: 0 }; // the level is loaded once, every new game needs its own
  }

  shot(t: Thing, d: V3) { if (this.all.includes(t)) this.knock(t, d, 7); }
  knock(t: Thing, d: V3, speed: number) {
    const s = t.data as State; if (s.on === 'stem') { if (!s.slick) this.picked++; this.w.ev.push({ t: 'break', what: 'plant', p: t.p.clone(), size: 0.3 }); }
    s.on = 'air'; s.t = 0; s.v.addS(d, speed); s.v.y += 1.2; s.w.copy(this.w.rng.dir()).mul(3 + speed * 0.5);
  }
  step(dt: number) {
    const w = this.w, p = w.player, pl = p.p;
    for (const t of this.all) {
      const s = t.data as State; if (!t.visible) continue;
      if (Math.abs(t.p.x - pl.x) < 4 && Math.abs(t.p.y - pl.y) < 4 && p.alive && t.touch(pl, w.flight.radius, this.n) > 0) { const push = -Math.min(0, p.v.dot(this.n)); if (s.on === 'stem' || push > 0.5) this.knock(t, this.n.clone().mul(-1), 1 + push * 0.8 - Math.max(0, -s.v.dot(this.n))); t.p.addS(this.n, -0.1); }
      if (s.on === 'stem' || s.on === 'rest') continue;
      s.t += dt; s.v.y -= 9.8 * dt; t.p.addS(s.v, dt); const l = s.w.len(); if (l > 0.05) t.q.copy(Quat.axis(s.w.x / l, s.w.y / l, s.w.z / l, l * dt).mul(t.q)).norm();
      const deep = POND + 0.06 - (t.p.y - s.r * 0.35);
      if (deep > 0 && !s.slick && t.p.y < POND + 1 && t.p.z < 47) {
        if (s.on !== 'water') { s.on = 'water'; w.fx('splash', v3(t.p.x, POND, t.p.z), { size: 0.7 }); w.ev.push({ t: 'knock', what: 'water', p: t.p.clone(), v: s.v.len() }); }
        s.v.y += Math.min(deep, s.r) * 34 * dt; const k = Math.exp(-2.2 * dt); s.v.mul(k); s.w.mul(k); if (s.t > 14) { s.v.set(0, 0, 0); s.on = 'rest'; }
      }
      if (w.bvh.pushOut(t.p, s.r, this.n)) {
        const h = -s.v.dot(this.n);
        if (h > 0) { s.v.addS(this.n, h * (h > 1.5 ? 1.42 : 1)); s.v.mul(1 - Math.min(0.5, (s.slick ? 0.7 : 3) * dt)); if (h > 2.5) w.ev.push({ t: 'knock', what: 'plant', p: t.p.clone(), v: h }); }
        const roll = cross(this.n, s.v).mul(1 / s.r); s.w.copy(roll); if (!s.slick && this.n.y > 0.8 && s.v.len2() < 0.05) { s.v.set(0, 0, 0); s.on = 'rest'; }
      }
      if (t.p.y < -60) t.visible = false;
    }
  }
}
