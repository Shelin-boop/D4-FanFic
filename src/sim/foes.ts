import { V3, clamp, cross, damp, sub, v3 } from '../core/math';
import type { EnemyKind, SpawnDef } from '../level/types';
import { SHOTS, ShotKind, Weapon, pace, weaponOf } from './config';
import { Enemy } from './enemy';
import { Finder } from './finder';
import { Keeper } from './keeper';
import type { World } from './world';

/* Machines of the later chapters. They share sight, hearing, paths and collisions with Enemy and only bring their own way of moving and attacking. */

/** Small and quick. A handful of them circles in front of the ship and dives one after the other. Every dive rings first. */
export class Bellhop extends Enemy {
  phaseD: 'ring' | 'ding' | 'dive' | 'away' = 'ring'; private dt2 = 0; private to = v3(); private free = false; private place = v3(); private shotsLeft = 0; private side = v3();

  protected think() {
    super.think(); const w = this.w; if (this.mode !== 'fight') { this.phaseD = 'ring'; this.diving = false; return; }
    // place in the ring, pulled in where a wall is in the way
    const r = w.squad.ring, f = w.diff.flank, c = v3().copy(this.known).addS(r.axis, 14 * (1 - f * 0.8)), x = cross(r.axis, Math.abs(r.axis.y) > 0.9 ? v3(1, 0, 0) : v3(0, 1, 0)).norm(), y = cross(x, r.axis), a = r.a + (this.slot / this.slots) * Math.PI * 2, R = 6 + f * 6;
    this.place.copy(c).addS(x, Math.cos(a + 0.25) * R).addS(y, Math.sin(a + 0.25) * R * 0.75);
    const d = sub(this.place, this.known), l = d.len(); if (l > 0.1 && w.bvh.cast(this.known, d.mul(1 / l), l + 1.4)) this.place.copy(this.known).addS(d, Math.max(3, w.bvh.hitT - 1.4));
    this.free = w.bvh.clear(this.p, this.place);
    if (this.free) this.hasGoal = false; else if (!this.hasGoal) this.go(this.nearNode(this.place, 0, 7));
    // the next one leaves the ring when its turn comes
    const max = w.squad.attackers < 3 ? 1 : w.squad.attackers < 5 ? 2 : 3;
    if (this.phaseD === 'ring' && this.sees && r.next <= 0 && r.diving < max && this.p.dist(this.known) < 30) { r.diving++; this.start(); }
  }
  protected position() { /* the ring decides */ }
  private start() { const w = this.w; this.phaseD = 'ding'; this.diving = true; this.dt2 = this.def.warn * (0.7 + w.diff.react); this.warnT = this.dt2; w.squad.ring.next = (0.55 + w.diff.react * 1.5) / w.diff.rate; w.ev.push({ t: 'warn', p: this.p.clone(), kind: this.kind, time: this.dt2 }); }

  protected steer(dt: number, want: V3, speed: number) {
    if (this.mode !== 'fight') return false; const w = this.w, pl = w.player; this.dt2 -= dt;
    switch (this.phaseD) {
      case 'ring': if (this.hasGoal && !this.free) return false; want.copy(this.place).sub(this.p); { const l = want.len(); want.mul(Math.min(speed, l * 3.2) / (l || 1)); } return true;
      case 'ding': want.copy(sub(this.p, this.known)).norm().mul(2.5); if (this.dt2 <= 0) {
        // aims past the ship, not at it
        this.phaseD = 'dive'; this.dt2 = 1.15; this.shotsLeft = this.def.burst; this.burstT = 0.08; const l = this.p.dist(pl.p), v = speed * 1.35; this.to.copy(pl.p).addS(pl.v, (l / v) * w.diff.lead); const d = sub(this.to, this.p).norm(); this.side = cross(d, w.rng.dir()).norm(); this.to.addS(this.side, 2.6);
      } return true;
      case 'dive': { want.copy(this.to).sub(this.p); const l = want.len(); want.mul((speed * 1.35) / (l || 1)); if (l < 2.6 || this.dt2 <= 0) { this.phaseD = 'away'; this.dt2 = 0.75; this.place.copy(this.p).addS(this.v, 0.5).addS(this.side, 6); } return true; }
      case 'away': want.copy(this.place).sub(this.p).norm().mul(speed * 1.1); if (this.dt2 <= 0) { this.phaseD = 'ring'; this.diving = false; } return true;
    }
  }
  protected face() { return this.phaseD === 'away' ? this.v.clone() : null; }
  protected shoot(dt: number) {
    const w = this.w; this.warnT -= dt; if (this.phaseD !== 'dive' || this.shotsLeft <= 0) return; this.burstT -= dt; if (this.burstT > 0) return;
    const pl = w.player, l = pl.p.dist(this.p); if (l > 26 || l < 3.5) return; this.burstT = this.def.gap; this.shotsLeft--;
    const f = this.q.fwd(), o = this.p.clone().addS(f, this.def.r + 0.1), sp = SHOTS.tip.speed * w.diff.shotSpeed * pace(w.flight), t = pl.p.clone().addS(pl.v, (l / sp) * w.diff.lead), e = w.diff.aimErr * (this.firstShot && w.diff.react >= 0.5 ? 3 : 1.4);
    if (this.shotsLeft === 0) this.firstShot = false; w.fire('tip', o, sub(t, o).norm().addS(w.rng.dir(), e).norm(), false, this);
  }
  protected breakOff() { super.breakOff(); this.phaseD = 'ring'; this.diving = false; }
  forget() { super.forget(); this.phaseD = 'ring'; this.diving = false; }
}

/** Shoots from far away. Whistles, shows where it aims, stops moving the line for a moment, then one heavy round. */
export class Lifeguard extends Enemy {
  /** end of the aim line, null when it isn't aiming. locked: the line doesn't move any more */
  line: V3 | null = null; locked = false; private shots = 0; private dir = v3();

  protected position() {
    const w = this.w, nav = w.nav, pl = this.known, c: number[] = []; nav.around(pl, this.def.far, (i, d2) => { if (d2 > 26 * 26 && nav.clear[i] >= this.clearR) c.push(i); });
    if (!c.length) nav.around(pl, 40, (i) => { if (nav.clear[i] >= this.clearR) c.push(i); });
    let best = -1, bs = -1e9; const floor = this.spec.floor ?? -1e9;
    for (let k = 0; k < Math.min(18, c.length); k++) {
      const i = c[w.rng.int(c.length)], q = nav.p[i], l = q.dist(pl); if (q.y < floor) continue;
      let s = (w.bvh.clear(q, pl) ? 14 : 0) + Math.min(l, 55) * 0.22 + clamp((q.y - pl.y) * 0.3, -3, 3) - this.p.dist(q) * 0.09; if (l < 30) s -= 6;
      for (const e of w.enemies) if (e !== this && e.kind === 'lifeguard' && e.p.dist(q) < 20) s -= 6;
      if (this.post) s -= Math.max(0, q.dist(this.post.c) - 45) * 0.3;
      if (s > bs) { bs = s; best = i; }
    }
    if (best >= 0) this.go(best, true);
  }
  protected think() {
    super.think(); if (this.mode !== 'fight' || this.line) return;
    // too close, or enough shots from here: another place
    const near = this.p.dist(this.known) < 22; if ((near || this.shots >= 2) && !this.hasGoal) { this.shots = 0; this.position(); }
  }
  protected steer(_dt: number, want: V3) { if (!this.line) return false; want.set(0, Math.sin(this.phase * 1.5) * 0.4, 0); return true; }
  protected face() { return this.line ? this.dir.clone() : null; }
  protected shoot(dt: number) {
    const w = this.w, D = w.diff, pl = w.player, d = this.def; this.fireT -= dt * D.rate;
    if (this.line) {
      this.warnT -= dt; const hold = 0.26 + D.react * 0.3, o = this.p.clone().addS(this.dir, d.r);
      if (!this.locked) {
        const sp = SHOTS.buoy.speed * D.shotSpeed, l = pl.p.dist(o), t = pl.p.clone().addS(pl.v, (l / sp + hold) * D.lead * 0.6); this.dir.lerp(sub(t, this.p).norm(), damp(3.4 + D.flank * 3, dt)).norm();
        if (this.warnT <= hold) { this.locked = true; w.ev.push({ t: 'lockon', p: this.p.clone() }); } else if (!this.sees && this.warnT < d.warn * 0.5) { this.line = null; this.warnT = 0; this.fireT = 1; return; }
      }
      const l = w.bvh.cast(o, this.dir, 140) ? w.bvh.hitT : 140; this.line = o.clone().addS(this.dir, l);
      if (this.warnT <= 0) { w.fire('buoy', o, this.dir, false, this); this.v.addS(this.dir, -9); this.line = null; this.locked = false; this.shots++; this.fireT = d.fire * w.rng.range(0.8, 1.2); }
      return;
    }
    if (this.fireT <= 0 && this.token && this.sees && this.mode === 'fight') { const l = pl.p.dist(this.p); if (l > 12 && l < 110) { this.dir.copy(this.q.fwd()); this.warnT = d.warn * (0.75 + D.react * 0.5); this.line = this.p.clone(); this.locked = false; this.hasGoal = false; w.ev.push({ t: 'warn', p: this.p.clone(), kind: this.kind, time: this.warnT }); } }
  }
  protected breakOff() { super.breakOff(); this.line = null; this.locked = false; }
  forget() { super.forget(); this.line = null; }
}

type Move = 'keys' | 'circle' | 'dash' | 'dark' | 'room';
/** Remembers which weapon the player likes best and protects itself against it. Throws keys, dashes, switches the light off. */
export class Manager extends Enemy {
  /** the weapon that hardly hurts it at the moment. null for a moment while it changes: then every hit counts more */
  ward: Weapon | null = null; wardT = 0; private next: Weapon | null = null; private hurtBy: Record<Weapon, number> = { cutter: 0, gauss: 0, hound: 0 }; wardHit = 0;
  move: Move | null = null; moveT = 0; /** throws left */ waves = 0; private keyT = 0; private dashTo = v3(); dashing = 0; private darkT = 14; /** seconds until the furniture may fly again */ private roomT = 7; dark = 0; private order = 0; private leaveT = 0; phaseNo = 0;
  constructor(w: World, p: V3, group: string, spec: Partial<SpawnDef>) { super(w, 'manager', p, group, spec); const u = w.campaign.usedMost(); this.ward = u === 'cutter' || u === 'hound' ? u : 'gauss'; this.fireT = 1.2; }

  damage(d: number, from: V3, byShot: boolean, kind?: ShotKind) {
    if (this.hp <= 0 || this.mode === 'leave') return; const k = weaponOf(kind);
    if (k && k === this.ward) { d *= 0.15; this.wardHit = 0.25; } else if (!this.ward) d *= 1.3;
    const keep = this.spec.leaves ? this.max * this.spec.leaves : -1; if (keep > 0 && this.hp - d <= keep) { this.hp = keep; this.leave(); return; }
    super.damage(d, from, byShot, kind);
    if (k && this.hp > 0) { this.hurtBy[k] += d; if (k !== this.ward && this.ward && this.hurtBy[k] > this.max * 0.17 && !this.next) { this.next = k; this.ward = null; this.wardT = 1.1; this.hurtBy = { cutter: 0, gauss: 0, hound: 0 }; this.w.ev.push({ t: 'ward', p: this.p.clone(), kind: null }); } }
    const ph = this.hp < this.max * 0.33 ? 2 : this.hp < this.max * 0.66 ? 1 : 0; if (ph > this.phaseNo && this.hp > 0) { this.phaseNo = ph; this.w.script.phase(this, ph); }
  }
  /** Goes away through its door. Comes back in a later chapter. */
  private leave() {
    const w = this.w, to = this.spec.exit ?? this.post?.c; this.mode = 'leave'; this.token = false; this.move = null; this.warnT = 0; this.light(false); this.leaveT = 9; w.ev.push({ t: 'ward', p: this.p.clone(), kind: null }); w.script.leaves(this);
    if (to) { w.squad.budget = 1; this.go(w.nav.nearest(to)); } else this.pickCover();
  }
  private roomLit: [number, number] | null = null;
  private light(off: boolean) {
    const w = this.w; if (off === !!this.roomLit) return; if (off) { this.roomLit = [w.zone, w.dim[w.zone].to]; this.dark = 5; w.power(w.zone, 0.12 * this.roomLit[1], 0.35); } else { w.power(this.roomLit![0], this.roomLit![1], 0.8); this.roomLit = null; this.dark = 0; }
    w.ev.push({ t: 'lights', on: !off, p: this.p.clone() });
  }
  protected die() { this.light(false); super.die(); }
  forget() { super.forget(); this.light(false); this.move = null; this.dashing = 0; }

  protected think() { if (this.mode === 'leave') return; super.think(); }
  protected dodge() { /* it doesn't dodge, it dashes */ }
  protected steer(dt: number, want: V3, speed: number) {
    const w = this.w; this.wardHit -= dt; if (this.wardT > 0 && (this.wardT -= dt) <= 0 && this.next) { this.ward = this.next; this.next = null; w.ev.push({ t: 'ward', p: this.p.clone(), kind: this.ward }); w.script.shifted(this, this.ward); }
    if (this.dark > 0 && (this.dark -= dt) <= 0) this.light(false);
    if (this.mode === 'leave') {
      this.leaveT -= dt; const t = this.hasGoal ? this.goal : null; if (this.leaveT <= 0 || !t || this.p.dist(t) < 3) { this.gone = true; this.hp = 0; this.goneT = 0.3; w.ev.push({ t: 'vanish', p: this.p.clone() }); w.script.left(this); return true; }
      return false;
    }
    if (this.dashing > 0) { this.dashing -= dt; want.copy(this.dashTo).sub(this.p); const l = want.len(); if (l < 2) this.dashing = 0; want.mul(Math.min(52, l * 9) / (l || 1)); this.v.lerp(want, damp(12, dt)); return true; }
    if (this.move && this.move !== 'dash') { want.set(0, Math.sin(this.phase * 2) * 0.8, 0).addS(this.q.right(), Math.sin(this.phase * 0.7) * speed * 0.35); return true; }
    return false;
  }
  protected face() { return this.mode === 'leave' ? this.v.clone() : null; }

  protected shoot(dt: number) {
    const w = this.w, D = w.diff, pl = w.player; this.fireT -= dt * D.rate; this.darkT -= dt; this.roomT -= dt; this.open += ((this.move ? 1 : 0) - this.open) * damp(8, dt);
    if (this.mode !== 'fight') { this.move = null; this.warnT = 0; return; }
    if (this.move === 'room') { this.warnT = Math.max(0, this.warnT - dt); if (!w.squad.toss.loads(this)) { this.move = null; this.warnT = 0; this.fireT = 0.9; this.roomT = 15; } return; }
    if (this.move) {
      if (this.warnT > 0) { this.warnT -= dt; if (this.warnT > 0) return; if (this.move === 'dash') { this.dashing = 0.9; this.move = null; this.fireT = 0.35; return; } if (this.move === 'dark') { this.light(true); this.move = null; this.fireT = 0.8; return; } this.keyT = 0; }
      this.keyT -= dt; if (this.keyT > 0) return; const sp = SHOTS.key.speed * D.shotSpeed * pace(w.flight), l = pl.p.dist(this.p), aim = (this.sees ? pl.p : this.known).clone().addS(pl.v, (l / sp) * D.lead * (this.sees ? 1 : 0)), r = this.q.right(), u = this.q.up();
      if (this.move === 'keys') { // a fan, every second one tilted
        const n = 5 + Math.round(D.flank * 4), tilt = this.waves % 2 ? 0.5 : -0.15, x = r.clone().mul(Math.cos(tilt)).addS(u, Math.sin(tilt)), o = this.p.clone().addS(this.q.fwd(), 1.4).addS(r, this.waves % 2 ? 1.1 : -1.1), f = sub(aim, o).norm();
        for (let i = 0; i < n; i++) w.fire('key', o, f.clone().addS(x, (i - (n - 1) / 2) * 0.115).norm(), false, this); this.keyT = 0.5 / D.rate + 0.12;
      } else { // the keys leave the circle one by one
        const a = this.waves * 0.785 + this.phase, o = this.p.clone().addS(r, Math.cos(a) * 3).addS(u, 0.6 + Math.sin(a) * 3); w.fire('key', o, sub(aim, o).norm().addS(w.rng.dir(), D.aimErr).norm(), false, this); this.keyT = 0.15 / Math.sqrt(D.rate);
      }
      if (--this.waves <= 0) { this.move = null; this.fireT = this.def.fire * w.rng.range(0.8, 1.2); } return;
    }
    if (this.fireT > 0 || !this.sees || !this.token) { if (this.sees && !this.token && this.fireT <= 0 && !w.enemies.some((e) => e !== this && e.token)) this.token = true; return; }
    const l = pl.p.dist(this.p); let m: Move = (['keys', 'circle', 'dash', 'keys', 'dash', 'circle'] as Move[])[this.order++ % 6]; if (this.darkT <= 0 && this.hp < this.max * 0.7 && w.zone >= 0) { m = 'dark'; this.darkT = 24; }
    if (m === 'dash') { // beside or behind the ship, where there is room
      const side = cross(sub(pl.p, this.p).norm(), v3(0, 1, 0)).norm().mul(w.rng.next() < 0.5 ? 1 : -1); this.dashTo.copy(pl.p).addS(side, 15).addS(sub(pl.p, this.p).norm(), 6 * D.flank); this.dashTo.y += w.rng.range(-2, 5);
      const d = sub(this.dashTo, this.p), q = d.len(); d.mul(1 / (q || 1)); if (w.bvh.cast(this.p, d, q + 2.5)) this.dashTo.copy(this.p).addS(d, Math.max(0, w.bvh.hitT - 3)); if (this.dashTo.dist(this.p) < 8 || l < 9) m = 'keys';
    }
    if (this.roomT <= 0 && l > 9) { const t = 1.5 + D.react * 0.7; if (w.squad.toss.many(this, 4 + this.phaseNo, t, 0.42 / Math.sqrt(D.rate))) { this.move = 'room'; this.warnT = t; w.ev.push({ t: 'warn', p: this.p.clone(), kind: this.kind, time: t, move: 'room' }); return; } this.roomT = 3; }
    this.move = m; this.waves = m === 'keys' ? 2 + (this.phaseNo > 0 ? 1 : 0) + (D.attackers > 3 ? 1 : 0) : 8 + this.phaseNo * 2; this.warnT = (m === 'dash' ? 0.45 : m === 'dark' ? 0.9 : m === 'circle' ? 0.95 : this.def.warn) * (0.8 + D.react * 0.4);
    w.ev.push({ t: 'warn', p: this.p.clone(), kind: this.kind, time: this.warnT, move: m, to: m === 'dash' ? this.dashTo.clone() : undefined });
  }
}

export function makeEnemy(w: World, kind: EnemyKind, p: V3, group: string, spec: Partial<SpawnDef> = {}): Enemy {
  return kind === 'finder' ? new Finder(w, p, group, spec) : kind === 'keeper' ? new Keeper(w, p, group, spec) : kind === 'bellhop' ? new Bellhop(w, kind, p, group, spec) : kind === 'lifeguard' ? new Lifeguard(w, kind, p, group, spec) : kind === 'manager' ? new Manager(w, p, group, spec) : new Enemy(w, kind, p, group, spec);
}
