import { V3, sub, v3 } from '../core/math';
import type { Enemy } from '../sim/enemy';
import type { World } from '../sim/world';

/** Biscuit at the controls: follows the way to the goal and waits where there is something to shoot or to solve. */
export class Helper {
  private path: V3[] = []; private t = 0; waiting = '';
  /** Direction to fly, not longer than 1. */
  steer(w: World, dt: number, hurry: boolean): V3 {
    const p = w.player, go = v3(); this.waiting = ''; if (!p.alive || w.asking || w.drone) return go;
    if (!hurry) for (const e of w.enemies) if (e.hp > 0 && e.mode !== 'leave' && e.p.dist(p.p) < 48 && this.minds(e) && w.bvh.clear(p.p, e.p)) { this.waiting = 'machine'; return go; }
    const aid = w.script.aid(), direct = (g: V3) => { go.copy(g).sub(p.p); const l = go.len(); return l < 0.3 ? go.set(0, 0, 0) : go.mul(Math.min(1, l / 3) / l); };
    if (aid && !hurry) {
      if (aid.shoot && w.bvh.clear(p.p, aid.shoot) && aid.shoot.dist(p.p) < 45) { this.waiting = 'puzzle'; return go; }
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
  private minds(e: Enemy) { return e.sees || e.hot || e.notice > 0.2; }
}

/** The ray of the hand leans towards what it almost hits. Returns the corrected direction. */
export function lean(w: World, from: V3, d: V3): { d: V3; on: Enemy | null } {
  let best: Enemy | null = null, bs = 0; const p = w.player, v = p.gun === 'gauss' ? 440 : 150, out = d.clone();
  for (const e of w.enemies) {
    if (e.hp <= 0) continue; const s = sub(e.p, from), l = s.len(); if (l < 1.5 || l > 130) continue; const c = s.dot(d) / l, off = Math.acos(Math.min(1, c)), size = Math.atan2(e.def.r, l), room = size + 0.075; if (off > room) continue;
    const k = 1 - off / room + 0.2 / l; if (k > bs && w.bvh.clear(from, e.p)) { bs = k; best = e; out.copy(e.p).addS(e.v, l / v).sub(from).norm(); if (off < size * 0.7) out.lerp(d, 0.4).norm(); }
  }
  return { d: out, on: best };
}
