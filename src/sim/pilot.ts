import type { Aid } from '../level/chapter';
import { V3, clamp, sub, v3 } from '../core/math';
import type { Gun, Weapon } from './config';
import type { Enemy } from './enemy';
import { Manager } from './foes';
import { Kite, steerKite } from './kite';
import { SHIPS } from './ships';
import { Input, World, noInput } from './world';

/** Simple computer pilot. Plays the chapters in tests and flies the frame rate test. */
export class Pilot {
  private path: V3[] = []; private t = 0; private strafe = v3(); private st = 0; private stuck = 0; private last = v3(); private avoid = 0; private aimP = v3(1e9); private aimT = 0;
  private seenT = 0; private wob = v3(); private foe: Enemy | null = null; private burstT = 0; private wardT = 0; private ward: Weapon | null = null; private hookT = 0;
  /** godly: never loses its shield. human: slower and less precise, for balancing the machines */
  constructor(private w: World, public godly = false, public human = false) {}

  steer(dt: number): Input {
    const w = this.w, p = w.player, i = noInput(); if (!p.alive) return i; if (w.asking) w.answer(0); if (w.drone) return this.drive(dt, i);
    this.t -= dt; this.st -= dt; this.hookT -= dt; let aid = w.script.aid();
    const foes = aid?.calm ? [] : w.enemies.filter((e) => e.hp > 0 && e.mode !== 'leave' && e.p.dist(p.p) < 75 && w.bvh.clear(p.p, e.p)).sort((a, b) => a.p.dist(p.p) - b.p.dist(p.p)), foe = foes[0]; if (foe) aid = null;
    const go = v3(); let want: V3 | null = this.follow(w.script.target(), p.p, go);
    if (aid) want = this.puzzle(aid, i, go, want);
    if (foe) want = this.fight(foe, dt, i, go);
    else this.foe = null;
    // unstick
    if (this.last.dist(p.p) > 1.5) { this.last.copy(p.p); this.stuck = 0; } else if ((this.stuck += dt) > 2.5 && go.len() > 0.1) { this.avoid = 0.8; this.stuck = 0; w.rng.dir(this.strafe); }
    if (this.avoid > 0) { this.avoid -= dt; go.copy(this.strafe); }
    if (want && want.len2() > 0.01) this.turn(p.q.unrot(want.norm()), (this.human ? 2.6 : 4.5) * dt / SHIPS[w.ship].look);
    if (go.len2() > 0.01) { const l = p.q.unrot(go.len() > 1 ? go.norm() : go); i.side = l.x; i.lift = l.y; i.fwd = -l.z; }
    if (this.godly) p.shield = Math.max(p.shield, p.max * 0.6);
    return i;
  }
  private turn(l: V3, m: number) { const yaw = Math.atan2(l.x, -l.z), pitch = -Math.atan2(l.y, Math.hypot(l.x, l.z)); this.w.look(clamp(yaw * 0.25, -m, m), clamp(pitch * 0.25, -m, m), 0); }

  /** Way to a place: fills in the direction to fly and returns where to look. With something on the tow line it keeps away from walls where it can. */
  private follow(g: V3 | null, from: V3, go: V3) {
    const w = this.w;
    if (this.t <= 0) {
      this.t = 0.4;
      if (g) { const a = w.nav.nearest(from, w.bvh), b = w.nav.nearest(g), pass = (d: number) => w.myPass(d), wide = w.tow ? w.nav.path(a, b, 4, pass) : null, n = wide ?? w.nav.path(a, b, 1.6, pass); this.path = n ? n.map((k) => w.nav.p[k]) : []; if (n && w.bvh.clear(w.nav.p[b], g)) this.path.push(g); }
    }
    if (!this.path.length) return null;
    let k = 0; while (k < this.path.length - 1 && k < 9 && w.bvh.clear(from, this.path[k + 1])) k++; go.copy(this.path[k]).sub(from); return go.clone();
  }
  /** Puzzles the way a player would do them: look at the right thing, then shoot it or fly there. */
  private puzzle(aid: Aid, i: Input, go: V3, want: V3 | null) {
    const w = this.w, p = w.player; if (aid.boost) i.boost = true; if (aid.gun) w.select(aid.gun);
    if (aid.hook && this.hookT <= 0) { i.tow = true; if (this.hookT < -0.1) this.hookT = 0.8; }
    if (aid.shoot && w.bvh.clear(p.p, aid.shoot)) { want = sub(aid.shoot, p.p); if (want.len() < 5) go.copy(want).mul(-1); else if (want.len() < 14) go.set(0, 0, 0); const f = p.q.fwd(); if (!aid.wait && f.dot(want.clone().norm()) > 0.998 && p.cool < -0.35) i.fire = true;
      // furniture may be in the way: look for another angle
      if (this.aimP.dist(aid.shoot) > 0.2) { this.aimP.copy(aid.shoot); this.aimT = w.time; } else if (!aid.wait && w.time - this.aimT > 4.5) { this.aimT = w.time; this.avoid = 0.8; w.rng.dir(this.strafe); } }
    else if (aid.go && w.bvh.clear(p.p, aid.go)) { go.copy(aid.go).sub(p.p); want = go.clone(); }
    else if (aid.wait && !aid.shoot) go.set(0, 0, 0);
    return want;
  }
  private fight(foe: Enemy, dt: number, i: Input, go: V3) {
    const w = this.w, p = w.player, l = foe.p.dist(p.p), s = p.gun === 'gauss' ? 440 : p.gun === 'magnum' ? 80 : 150, want = sub(foe.p, p.p).addS(foe.v, l / s), c = p.q.fwd().dot(want.clone().norm());
    if (this.st <= 0) { this.st = w.rng.range(0.5, 1.4); w.rng.dir(this.strafe); }
    if (!w.inCurrent) { go.norm().mul(l > 22 ? 0.7 : l < 10 ? -0.8 : 0.1).addS(this.strafe, 0.9); if (l > 25) go.addS(want.clone().norm(), 0.5); }
    if (foe !== this.foe) { this.foe = foe; this.seenT = 0; } this.seenT += dt;
    if (this.human) { // needs a moment to find a target, aims roughly, shoots in bursts
      const t = w.time * 1.9; this.wob.set(Math.sin(t) + Math.sin(t * 2.3 + 1), Math.sin(t * 1.3 + 2) + Math.sin(t * 2.9), Math.cos(t * 1.1) + Math.sin(t * 1.7 + 4)).mul(l * 0.028); want.add(this.wob); this.burstT -= dt; if (this.burstT < -0.7) this.burstT = 0.9;
    }
    // sees after a moment which weapon the Night Manager is protected against
    let gun: Gun = p.ammo > 0 ? 'gauss' : 'cutter';
    if (foe instanceof Manager) { if (foe.ward !== this.ward && (this.wardT += dt) > (this.human ? 2.5 : 0.6)) { this.ward = foe.ward; this.wardT = 0; } if (this.ward === 'gauss') gun = 'cutter'; }
    // several machines close by: shakes the Magnum and lets go as soon as the nose points at them
    else if (w.arms.magnum.here && p.corks >= 12 && l < 24 && (p.gun === 'magnum' || p.ammo < 200 || w.enemies.filter((e) => e.hp > 0 && e.p.dist(p.p) < 32).length > 1)) { w.select('magnum'); i.fire = !(p.shake > 0.75 && c > 0.97); i.fire2 = c > 0.97 && p.lock !== null && w.rng.next() < 0.02; return want; }
    w.select(gun); const ready = !this.human || (this.seenT > 0.45 && this.burstT > 0);
    i.fire = c > 0.985 && ready; i.fire2 = c > 0.97 && p.lock !== null && w.rng.next() < 0.02 && !(foe instanceof Manager && this.ward === 'hound'); if (p.kites > 0 && l > 22 && c > 0.97 && foe.max > 100 && w.rng.next() < 0.004) i.alt = true; return want;
  }
  /** Steers w.drone: a Kite, or whatever a chapter hands over. */
  private drive(dt: number, i: Input) {
    const w = this.w, d = w.drone!, go = v3(); this.t -= dt;
    if (w.arms.kite === d) { const f = w.enemies.filter((e) => e.hp > 0 && w.bvh.clear(d.p, e.p)).sort((a, b) => a.p.dist(d.p) - b.p.dist(d.p))[0]; if (f) steerKite(w, w.arms.kite, f.p.clone().addS(f.v, f.p.dist(d.p) / 30), dt, i); else if (w.arms.kite.age > 3) i.alt = true; return i; }
    const aid = w.script.aid(); let want = this.follow(aid?.go ?? w.script.target(), d.p, go);
    if (aid?.go && w.bvh.clear(d.p, aid.go)) want = sub(aid.go, d.p); if (!want || want.len2() < 0.01) return i; if (d instanceof Kite) return steerKite(w, d, want.add(d.p), dt, i);
    const l = d.q.unrot(want.norm()); this.turn(l, 3 * dt); i.fwd = -l.z > 0.9 ? 1 : 0; i.boost = !!aid?.boost && -l.z > 0.97; return i;
  }
}
