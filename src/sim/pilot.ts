import { V3, clamp, sub, v3 } from '../core/math';
import { Input, World, noInput } from './world';

/** Simple computer pilot. Plays the level in tests and flies the frame rate test. */
export class Pilot {
  private path: V3[] = []; private t = 0; private strafe = v3(); private st = 0; private stuck = 0; private last = v3(); private avoid = 0;
  aimErr = 0.03; log: string[] = [];
  constructor(private w: World, public godly = false) {}

  steer(dt: number): Input {
    const w = this.w, p = w.player, i = noInput(); if (!p.alive) return i;
    this.t -= dt; this.st -= dt;
    const foes = w.enemies.filter((e) => e.hp > 0 && e.p.dist(p.p) < 75 && w.bvh.clear(p.p, e.p)).sort((a, b) => a.p.dist(p.p) - b.p.dist(p.p));
    const foe = foes[0];
    const aid = foe ? null : w.script.aid(); if (w.asking) w.answer(0);
    if (this.t <= 0) {
      this.t = 0.4; const g = w.script.target();
      if (g) { const a = w.nav.nearest(p.p, w.bvh), b = w.nav.nearest(g), n = w.nav.path(a, b, 1.6, (d) => w.myPass(d)); this.path = n ? n.map((k) => w.nav.p[k]) : []; if (n && w.bvh.clear(w.nav.p[b], g)) this.path.push(g); }
    }
    let want: V3 | null = null, go = v3();
    if (this.path.length) { let k = 0; while (k < this.path.length - 1 && k < 9 && w.bvh.clear(p.p, this.path[k + 1])) k++; const q = this.path[k]; go = sub(q, p.p); want = go.clone(); }
    if (aid) {
      // puzzles the way a player would do them: look at the right thing, then shoot it or fly there
      if (aid.shoot && w.bvh.clear(p.p, aid.shoot)) { want = sub(aid.shoot, p.p); if (want.len() < 14) go.set(0, 0, 0); const f = p.q.fwd(); if (!aid.wait && f.dot(want.clone().norm()) > 0.998 && p.cool < -0.35) i.fire = true; }
      else if (aid.go && w.bvh.clear(p.p, aid.go)) { go = sub(aid.go, p.p); want = go.clone(); }
      else if (aid.wait && !aid.shoot) go.set(0, 0, 0);
      if (aid.hook) i.tow = (w.time * 4 | 0) % 2 === 0; if (aid.boost) i.boost = true;
    }
    if (foe) {
      const l = foe.p.dist(p.p), s = p.gun === 'gauss' ? 440 : 150; want = sub(foe.p, p.p).addS(foe.v, l / s);
      const f = p.q.fwd(), c = f.dot(want.clone().norm());
      if (this.st <= 0) { this.st = w.rng.range(0.5, 1.4); w.rng.dir(this.strafe); }
      if (!w.inCurrent) { go.norm().mul(l > 22 ? 0.7 : l < 10 ? -0.8 : 0.1).addS(this.strafe, 0.9); if (l > 25) go.addS(want.clone().norm(), 0.5); }
      i.fire = c > 0.985; i.fire2 = c > 0.97 && p.lock !== null && w.rng.next() < 0.02; p.gun = p.ammo > 0 ? 'gauss' : 'cutter';
    }
    // unstick
    if (this.last.dist(p.p) > 1.5) { this.last.copy(p.p); this.stuck = 0; } else if ((this.stuck += dt) > 2.5 && go.len() > 0.1) { this.avoid = 0.8; this.stuck = 0; w.rng.dir(this.strafe); }
    if (this.avoid > 0) { this.avoid -= dt; go.copy(this.strafe); }
    if (want && want.len2() > 0.01) {
      const l = p.q.unrot(want.norm()), yaw = Math.atan2(l.x, -l.z), pitch = -Math.atan2(l.y, Math.hypot(l.x, l.z)), m = 4.5 * dt;
      w.look(clamp(yaw * 0.25, -m, m), clamp(pitch * 0.25, -m, m), 0);
    }
    if (go.len2() > 0.01) { const l = p.q.unrot(go.len() > 1 ? go.norm() : go); i.side = l.x; i.lift = l.y; i.fwd = -l.z; }
    if (this.godly) p.shield = Math.max(p.shield, 60);
    return i;
  }
}
