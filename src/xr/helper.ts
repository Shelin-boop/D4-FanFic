import { V3, sub, v3 } from '../core/math';
import type { Enemy } from '../sim/enemy';
import type { World } from '../sim/world';

/** Biscuit at the controls: follows the way to the goal and waits where there is something to shoot or to solve. */
export class Helper {
  private path: V3[] = []; private t = 0; private hookT = 0; waiting = ''; /** the ship should pull with all it has */ boost = false; /** the tow line has to be used right now */ hook = false; /** where the player should look right now */ look: V3 | null = null; /** straight at it, not only somewhere in view */ exact = false;
  /** Direction to fly, not longer than 1. */
  steer(w: World, dt: number, hurry: boolean): V3 {
    // caught on a corner or a piece of furniture: a short hop to the side
    const go = this.course(w, dt, hurry), p = w.player.p; if (this.away > 0) { this.away -= dt; return go.copy(this.side); } if (this.last.dist(p) > 1.2 || go.len() < 0.2) { this.last.copy(p); this.still = 0; } else if ((this.still += dt) > 2) { this.still = 0; this.away = 0.8; this.t = 0; w.rng.dir(this.side).mul(0.8); } return go;
  }
  private last = v3(); private still = 0; private away = 0; private side = v3();
  private course(w: World, dt: number, hurry: boolean): V3 {
    const p = w.player, go = v3(); this.waiting = ''; this.boost = this.hook = false; this.look = null; this.exact = false; this.hookT -= dt; if (!p.alive || w.asking || w.drone) return go;
    if (!hurry) for (const e of w.enemies) if (e.hp > 0 && e.mode !== 'leave' && e.p.dist(p.p) < 48 && this.minds(e) && w.bvh.clear(p.p, e.p)) { this.waiting = 'machine'; this.look = sub(e.p, p.p); return go; }
    const aid = w.script.aid(), direct = (g: V3) => { go.copy(g).sub(p.p); const l = go.len(); return l < 0.3 ? go.set(0, 0, 0) : go.mul(Math.min(1, l / 3) / l); };
    if (aid && !hurry) {
      this.boost = !!aid.boost; if (aid.hook && this.hookT <= 0) { this.hook = true; this.hookT = 0.9; }
      if (aid.shoot && aid.wait) { this.waiting = 'puzzle'; this.look = sub(aid.shoot, p.p); this.exact = true; return go; }
      if (aid.shoot) {
        if (this.free(w, p.p, aid.shoot) && aid.shoot.dist(p.p) < 45) { this.waiting = 'puzzle'; this.spot = null; this.look = sub(aid.shoot, p.p); return go; }
        // from here something is in the way: look for the nearest place with a view
        if (!this.spot || this.spot.dist(p.p) < 1 || !this.spotFor || this.spotFor.dist(aid.shoot) > 0.5) { let best = 1e9; this.spot = null; this.spotFor = aid.shoot.clone(); for (const n of w.nav.p) { const d = n.dist(p.p); if (d > 1 && d < best && n.dist(aid.shoot) < 40 && n.dist(aid.shoot) > 5 && w.bvh.clear(p.p, n) && this.free(w, n, aid.shoot)) { best = d; this.spot = n; } } }
        if (this.spot) return direct(this.spot);
      }
      if (aid.go && w.bvh.clear(p.p, aid.go)) return direct(aid.go);
      if (aid.wait && !aid.shoot) { this.waiting = 'puzzle'; return go; }
    }
    const g = w.script.target() ?? aid?.go ?? null; if (!g) return go;
    if ((this.t -= dt) <= 0) {
      this.t = 0.4; const a = w.nav.nearest(p.p, w.bvh), b = w.nav.nearest(g), pass = (d: number) => w.myPass(d), n = (w.tow ? w.nav.path(a, b, 4, pass) : null) ?? w.nav.path(a, b, 1.6, pass);
      this.path = n ? n.map((k) => w.nav.p[k]) : []; if (n && w.bvh.clear(w.nav.p[b], g)) this.path.push(g); if (w.bvh.clear(p.p, g) && g.dist(p.p) < 12) this.path = [g];
    }
    if (!this.path.length) return go;
    let k = 0; while (k < this.path.length - 1 && k < 8 && w.bvh.clear(p.p, this.path[k + 1])) k++; go.copy(this.path[k]).sub(p.p); const l = go.len(), last = k === this.path.length - 1; return l < 0.3 ? go.set(0, 0, 0) : go.mul((last ? Math.min(1, l / 3) : 1) / l);
  }
  private spot: V3 | null = null; private spotFor: V3 | null = null; private n = v3();
  /** No wall and no other thing of the chapter between the two places. */
  private free(w: World, a: V3, b: V3) {
    if (!w.bvh.clear(a, b)) return false; const d = sub(b, a), l = d.len(); d.mul(1 / (l || 1)); let t = l, hit: V3 | null = null; for (const k of w.things) if (k.visible) { const q = k.ray(a, d, t, 0.15, this.n); if (q < t) { t = q; hit = k.p; } } return !hit || hit.dist(b) < 1.5;
  }
  private minds(e: Enemy) { return e.sees || e.hot || e.notice > 0.2; }
}

/** The ray of the hand leans towards what it almost hits. Returns the corrected direction. */
export function lean(w: World, from: V3, d: V3): { d: V3; on: Enemy | null } {
  let best: Enemy | null = null, bs = 0; const p = w.player, v = p.gun === 'gauss' ? 440 : p.gun === 'magnum' ? 80 : 150, out = d.clone();
  for (const e of w.enemies) {
    if (e.hp <= 0) continue; const s = sub(e.p, from), l = s.len(); if (l < 1.5 || l > 130) continue; const c = s.dot(d) / l, off = Math.acos(Math.min(1, c)), size = Math.atan2(e.def.r, l), room = size + 0.075; if (off > room) continue;
    const k = 1 - off / room + 0.2 / l; if (k > bs && w.bvh.clear(from, e.p)) { bs = k; best = e; out.copy(e.p).addS(e.v, l / v).sub(from).norm(); if (off < size * 0.7) out.lerp(d, 0.4).norm(); }
  }
  return { d: out, on: best };
}
