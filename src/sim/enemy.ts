import { Obb, Quat, V3, clamp, cross, damp, sub, v3 } from '../core/math';
import { ENEMIES, EnemyDef, SHOTS, pace } from './config';
import type { EnemyKind, SpawnDef } from '../level/types';
import type { World } from './world';

export type Mode = 'idle' | 'fight' | 'search' | 'retreat';
export type Role = 'none' | 'press' | 'flank' | 'hold';
export interface Case { box: Obb; hp: number; max: number; off: V3; a: number }

/**
 * One machine. It only knows what it has seen or heard: the last known position, not the real one.
 * Thinking happens a few times per second, movement and aiming every step.
 */
export class Enemy {
  def: EnemyDef; hp: number; max: number; p: V3; v = v3(); q = new Quat(); cases: Case[] = [];
  mode: Mode = 'idle'; role: Role = 'none';
  known = v3(); knownV = v3(); seenT = -99; sees = false; notice = 0; heardT = -99;
  path: number[] = []; pi = 0; goal = v3(); hasGoal = false; goalT = 0; thinkT: number; stuckT = 0;
  fireT = 1.5; warnT = 0; burst = 0; burstT = 0; aim = v3(); firstShot = true; open = 0;
  dodgeT = 0; jink = v3(); repairs = 0; hitT = 0; goneT = 1; home: V3; token = false; phase: number; clearR: number;
  private a = v3(); private b = v3(); private lastD = 0;

  constructor(private w: World, public kind: EnemyKind, p: V3, public group: string, public spec?: SpawnDef) {
    this.def = ENEMIES[kind]; this.p = p.clone(); this.home = p.clone(); this.max = this.hp = this.def.hp * w.diff.hp;
    this.thinkT = w.rng.range(0, 0.4); this.phase = w.rng.range(0, 6); this.clearR = Math.max(1.8, Math.min(2.4, this.def.r + 0.5));
    this.fireT = w.rng.range(0.6, 1.6);
    const n = kind === 'porter' ? 1 : kind === 'head' ? 3 : 0;
    for (let i = 0; i < n; i++) this.cases.push({ box: new Obb(v3(), kind === 'head' ? v3(1.5, 1.8, 0.45) : v3(1.25, 1.35, 0.4)), hp: this.def.case * w.diff.hp, max: this.def.case * w.diff.hp, off: v3(), a: (i / n) * Math.PI * 2 });
    this.q = Quat.look(sub(w.player.p, p).norm()); this.placeCases(0);
  }

  hear(p: V3, delay: number) { if (this.w.time - this.heardT < 0.8) return; this.heardT = this.w.time + delay; this.known.copy(p).add(v3(this.w.rng.range(-3, 3), this.w.rng.range(-2, 2), this.w.rng.range(-3, 3))); if (this.mode === 'idle') { this.mode = 'search'; this.goalT = delay; this.seenT = Math.max(this.seenT, this.w.time - 1); } }
  forget() { this.mode = 'idle'; this.seenT = -99; this.sees = false; this.token = false; this.notice = 0; this.hasGoal = false; this.burst = 0; this.warnT = 0; }

  damage(d: number, from: V3, byShot: boolean) {
    if (this.hp <= 0) return;
    this.hp -= d; this.hitT = 0.12;
    if (byShot && !this.sees) { this.known.copy(from); this.seenT = this.w.time - 0.1; if (this.mode === 'idle') this.mode = 'fight'; this.hasGoal = false; }
    if (this.hp <= 0) this.die();
  }
  hitCase(c: Case, d: number) { c.hp -= d; if (c.hp <= 0) this.w.ev.push({ t: 'boom', p: c.box.c.clone(), size: 0.8, kind: 'case' }); }
  private die() {
    const w = this.w; this.hp = 0; this.token = false; w.stats.kills[this.kind] = (w.stats.kills[this.kind] ?? 0) + 1;
    w.ev.push({ t: 'boom', p: this.p.clone(), size: this.kind === 'head' ? 4 : this.kind === 'porter' ? 1.9 : 1.4, kind: 'machine' });
    // ammunition is generous on every level: most machines drop some
    const r = w.rng.next(); w.drop(r < 0.5 ? 'ammo' : r < 0.75 ? 'shield' : 'hound', this.p);
    if (w.player.shield < 45 || this.kind === 'head') w.drop('shield', this.p); if (w.player.ammo < 150 || this.kind === 'head') w.drop('ammo', this.p);
    w.script.killed(this);
  }

  private look() {
    const w = this.w, pl = w.player, d = sub(pl.p, this.p), l = d.len();
    const front = d.dot(this.q.fwd(this.a)) / (l || 1);
    const cone = this.mode === 'idle' ? 0.25 : -0.35;
    const can = pl.alive && l < 120 && (front > cone || l < 9) && w.bvh.clear(this.p, pl.p) && !w.squad.doorBetween(this.p, pl.p);
    const th = w.diff.think + 0.02;
    this.notice = clamp(this.notice + (can ? th / w.diff.react : -th * 1.5), 0, 1);
    this.sees = can && this.notice >= 1;
    if (this.sees) { this.known.copy(pl.p); this.knownV.copy(pl.v).add(pl.push); this.seenT = w.time; if (this.mode !== 'fight' && this.mode !== 'retreat') { this.mode = 'fight'; this.hasGoal = false; this.firstShot = true; w.squad.alert(this); } }
  }

  private think() {
    const w = this.w, D = w.diff, t = w.time; this.look();
    if (this.hp < this.max * 0.32 && D.retreat && this.repairs < (this.kind === 'head' ? 1 : 2) && this.mode === 'fight') { this.mode = 'retreat'; this.hasGoal = false; this.repairs++; this.token = false; w.squad.retreat(this); }
    if (this.mode === 'retreat') {
      if (!this.hasGoal) this.pickCover();
      if (this.hp > this.max * 0.7) { this.mode = 'search'; this.hasGoal = false; }
      return;
    }
    if (this.mode === 'fight' && t - this.seenT > 1.6) { this.mode = 'search'; this.hasGoal = false; }
    if (this.mode === 'search') {
      if (t < this.heardT) return;
      if (!this.hasGoal) {
        if (t - this.seenT > D.search + 4) { this.mode = 'idle'; return; }
        // first the last known place, extended along the known movement, then rooms around it
        const late = t - this.seenT; const g = this.a.copy(this.known).addS(this.knownV, Math.min(1.2, late * 0.5) * D.lead);
        if (late < 3 || this.p.dist(this.known) > 8) this.go(this.nearNode(g, 0, 7)); else this.go(this.nearNode(this.known, 8, 26));
        if (!this.hasGoal) this.seenT -= 2;
      }
      return;
    }
    if (this.mode === 'idle') { if (!this.hasGoal && w.rng.next() < 0.12) this.go(this.nearNode(this.home, 3, 14)); return; }
    this.goalT -= D.think;
    if (this.goalT <= 0 || (!this.hasGoal && w.rng.next() < 0.6)) { this.position(); this.goalT = w.rng.range(1.1, 2.4) * (0.7 + D.react); }
  }

  /** Chooses a place to fight from: scored by role, sight, distance and the player's line of fire. */
  private position() {
    const w = this.w, D = w.diff, pl = this.known, pf = w.player.q.fwd(), d = this.def, nav = w.nav; let best = -1, bs = -1e9;
    const pref = this.role === 'press' ? d.near + (d.far - d.near) * 0.35 : this.role === 'flank' ? d.near + 4 : d.far * 0.85, cand: number[] = [];
    nav.around(pl, d.far, (i, d2) => { if (d2 > d.near * d.near * 0.5 && nav.clear[i] >= this.clearR) cand.push(i); });
    const n = Math.min(cand.length, 14), smart = D.flank;
    for (let k = 0; k < n; k++) {
      const i = cand[w.rng.int(cand.length)], q = nav.p[i], to = sub(q, pl), l = to.len() || 1, front = to.dot(pf) / l;
      let s = -Math.abs(l - pref) * 0.35 - this.p.dist(q) * 0.07;
      const clear = w.bvh.clear(q, pl);
      if (this.role === 'hold') s += clear ? -3 * smart : 2; else s += clear ? 7 : -5;
      if (front > 0.94) s -= 7 * smart;
      if (this.role === 'flank') s -= front * 9 * smart;
      for (const e of w.enemies) if (e !== this && e.hp > 0) { const g = e.hasGoal ? e.goal : e.p; const a = g.dist(q); if (a < 7) s -= (7 - a) * 1.2; }
      if (s > bs) { bs = s; best = i; }
    }
    if (best >= 0) this.go(best, this.role === 'flank');
  }
  private pickCover() {
    const w = this.w, nav = w.nav, c: number[] = []; nav.around(this.p, 38, (i) => c.push(i)); let best = -1, bs = -1e9;
    for (let k = 0; k < Math.min(16, c.length); k++) { const i = c[w.rng.int(c.length)], q = nav.p[i]; if (nav.clear[i] < this.clearR) continue; const s = Math.min(45, q.dist(this.known)) - this.p.dist(q) * 0.35 + (w.bvh.clear(q, this.known) ? -30 : 0); if (s > bs) { bs = s; best = i; } }
    if (best >= 0) this.go(best, true);
  }
  private nearNode(p: V3, r0: number, r1: number) { const w = this.w, c: number[] = []; w.nav.around(p, r1, (i, d2) => { if (d2 >= r0 * r0 && w.nav.clear[i] >= this.clearR) c.push(i); }); return c.length ? c[w.rng.int(c.length)] : w.nav.nearest(p); }

  private go(node: number, sly = false) {
    const w = this.w, nav = w.nav; if (node < 0 || w.squad.budget < 1) return; w.squad.budget--;
    const from = nav.nearest(this.p, w.bvh), pl = w.player.p, pf = w.player.q.fwd(this.b), sm = w.diff.flank;
    // smart machines avoid the corridor in front of the player's guns
    const cost = sly && sm > 0.3 ? (n: number) => { const q = nav.p[n], x = q.x - pl.x, y = q.y - pl.y, z = q.z - pl.z, l = Math.sqrt(x * x + y * y + z * z) || 1; return l < 55 && (x * pf.x + y * pf.y + z * pf.z) / l > 0.8 ? 9 * sm : l < 6 ? 12 : 0; } : undefined;
    const path = nav.path(from, node, this.clearR, (d) => w.doorPass(d), cost, 2200);
    if (!path) { this.hasGoal = false; return; }
    this.path = path; this.pi = 0; this.goal.copy(nav.p[node]); this.hasGoal = true; this.stuckT = 0; this.lastD = 1e9;
  }

  step(dt: number) {
    if (this.hp <= 0) { this.goneT -= dt * 4; return; }
    const w = this.w, D = w.diff, d = this.def; this.hitT -= dt; this.phase += dt;
    this.thinkT -= dt; if (this.thinkT <= 0) { this.thinkT = D.think * w.rng.range(0.85, 1.2) * (this.p.dist(w.player.p) > 90 ? 3 : 1); this.think(); }
    // movement
    const want = this.a.set(0, 0, 0); let speed = d.speed * (this.mode === 'idle' ? 0.35 : this.mode === 'retreat' ? 1.15 : 1) * (0.85 + D.flank * 0.25) * pace(w.flight);
    if (this.hasGoal) {
      const nav = w.nav;
      // cut corners: head for the furthest point of the path that is in sight
      if (((w.time * 120) | 0) % 10 === (this.phase * 7 | 0) % 10) while (this.pi < this.path.length - 1 && w.bvh.clear(this.p, nav.p[this.path[this.pi + 1]]) && this.p.dist(nav.p[this.path[this.pi + 1]]) < 16) this.pi++;
      const t = nav.p[this.path[this.pi]]; want.copy(t).sub(this.p); const l = want.len();
      if (l < 1.6) { if (this.pi < this.path.length - 1) this.pi++; else { this.hasGoal = false; if (this.mode === 'search') this.goalT = 0.4; } }
      if (this.pi === this.path.length - 1) speed *= clamp(l / 5, 0.25, 1);
      want.mul(speed / (l || 1));
      const dg = this.p.dist(this.goal); if (dg < this.lastD - 0.2) { this.lastD = dg; this.stuckT = 0; } else if ((this.stuckT += dt) > 2.2) { this.hasGoal = false; this.stuckT = 0; }
    } else if (this.mode === 'fight') {
      // hover: slow orbit so that nobody hangs still in the crosshair
      const to = sub(this.known, this.p).norm(), s = cross(to, v3(0, 1, 0)); want.copy(s).mul(Math.sin(this.phase * 0.9) * speed * 0.4); want.y += Math.cos(this.phase * 1.3) * speed * 0.22;
    } else want.y = Math.sin(this.phase * 1.4) * 0.8;
    if (this.mode === 'retreat' && !this.hasGoal && !this.sees) this.hp = Math.min(this.max * 0.75, this.hp + this.max * 0.09 * dt);
    this.dodge(dt); if (this.dodgeT > 0) { this.dodgeT -= dt; want.addS(this.jink, d.speed * 1.35); }
    for (const e of w.enemies) if (e !== this && e.hp > 0) { const s = sub(this.p, e.p), l = s.len(), r = d.r + e.def.r + 1.6; if (l < r && l > 0.01) want.addS(s, ((r - l) / l) * 7); }
    this.v.lerp(want, damp(d.accel, dt)); this.p.addS(this.v, dt);
    const n = this.b; if (w.bvh.pushOut(this.p, d.r, n)) { const vn = this.v.dot(n); if (vn < 0) this.v.addS(n, -vn); }
    for (const c of w.crates) if (!c.dead && c.box.c.dist(this.p) < 6) { const e = c.box.sphere(this.p, d.r, n); if (e > 0) this.p.addS(n, e); }
    for (const dr of w.doors) if (dr.open < 0.9 && dr.c.dist(this.p) < 12) for (const b of dr.boxes) { const e = b.sphere(this.p, d.r, n); if (e > 0) { this.p.addS(n, e); const vn = this.v.dot(n); if (vn < 0) this.v.addS(n, -vn); } }
    // facing
    const f = this.sees || this.mode === 'fight' || this.burst > 0 || this.warnT > 0 ? sub(this.known, this.p) : this.v.len2() > 2 ? this.v.clone() : this.q.fwd();
    if (f.len2() > 0.01) { const tq = Quat.look(f.norm()); this.q.slerp(tq, damp(d.turn * (0.8 + D.flank * 0.5), dt)); }
    this.placeCases(dt); this.shoot(dt);
  }

  private dodge(dt: number) {
    const w = this.w, D = w.diff; if (this.dodgeT > -0.55) { if (this.dodgeT <= 0) this.dodgeT -= dt; return; }
    if (this.mode === 'idle' || !D.dodge) return;
    const jump = (away: V3) => { this.jink.copy(away).norm(); const l = this.def.r + 3.5; if (w.bvh.ray(this.p.x, this.p.y, this.p.z, this.jink.x, this.jink.y, this.jink.z, l)) this.jink.mul(-1); this.dodgeT = 0.34; w.ev.push({ t: 'dodge', p: this.p.clone() }); };
    for (const s of w.shots) if (s.mine && !s.stuck && !s.seen && s.kind !== 'gauss' && s.kind !== 'flare') {
      const to = sub(this.p, s.p), along = to.dot(s.d); if (along < 0 || along > s.speed * 0.6) continue;
      const off = sub(to, s.d.clone().mul(along)); if (off.len() > this.def.r + 1.2) continue;
      s.seen = true; if (w.rng.next() < D.dodge * (this.kind === 'gardener' ? 1 : 0.6)) { const a = off.len() > 0.2 ? off : cross(s.d, w.rng.dir()); jump(a); return; }
    }
    // Gauss slugs are too fast to dodge: clever machines get nervous when the crosshair rests on them
    if (this.sees && w.player.lock === this && w.rng.next() < D.dodge * dt * 1.1) jump(cross(w.player.q.fwd(), w.rng.dir()));
  }

  private placeCases(dt: number) {
    const k = this.kind; this.open += ((this.warnT > 0 || this.burst > 0 ? 1 : 0) - this.open) * damp(9, dt);
    for (const c of this.cases) {
      if (k === 'porter') { c.off.set(this.open * 1.55, -0.1 - this.open * 0.25, -this.def.r - 0.35 + this.open * 0.5); c.box.q.copy(this.q).mul(Quat.axis(0, 1, 0, -this.open * 0.75)); this.q.rot(c.off, c.box.c).add(this.p); } else {
        c.a += dt * (0.9 + (1 - this.hp / this.max) * 1.3); const r = this.def.r + 0.9 + this.open * 0.5; c.off.set(Math.sin(c.a) * r, -0.2, Math.cos(c.a) * r); c.box.q.copy(this.q).mul(Quat.axis(0, 1, 0, c.a)); this.q.rot(c.off, c.box.c).add(this.p);
      }
    }
  }

  private shoot(dt: number) {
    const w = this.w, D = w.diff, d = this.def; this.fireT -= dt * D.rate;
    if (this.warnT > 0) { this.warnT -= dt; if (this.warnT <= 0) { this.burst = d.burst; this.burstT = 0; } return; }
    if (this.burst > 0) {
      this.burstT -= dt; if (this.burstT > 0) return; this.burstT = d.gap; this.burst--;
      const f = this.q.fwd(), o = this.p.clone().addS(f, d.r + 0.2), pl = w.player, sp = SHOTS[d.shot].speed * D.shotSpeed * pace(w.flight);
      const tgt = (this.sees ? pl.p : this.known).clone(), l = tgt.dist(o); if (this.sees) tgt.addS(pl.v, (l / sp) * D.lead).addS(pl.push, (l / sp) * D.lead);
      const dir = sub(tgt, o).norm(); if (dir.dot(f) < 0.55) { this.burst = 0; return; }
      const err = D.aimErr * (this.firstShot && D.react >= 0.5 ? 3.2 : 1); if (this.burst === 0) this.firstShot = false;
      const r = this.q.right(), u = this.q.up();
      const put = (x: number, y: number) => w.fire(d.shot, o, dir.clone().addS(r, x + w.rng.range(-err, err)).addS(u, y + w.rng.range(-err, err)).norm(), false, this);
      if (d.shot === 'thorn') { put(-0.07, 0); put(0, 0.03); put(0.07, 0); } else if (this.kind === 'head') { const a = this.burst * 1.05; put(Math.sin(a) * 0.09, Math.cos(a) * 0.09); if (this.burst === 0 && w.rng.next() < 0.7) w.fire('parcel', this.p.clone().addS(u, d.r), u.clone().addS(dir, 0.6).norm(), false, this); } else put(0, 0);
      return;
    }
    if (this.fireT <= 0 && this.token && this.sees && this.mode === 'fight') {
      const to = sub(w.player.p, this.p), l = to.len();
      if (l < 85 && to.dot(this.q.fwd(this.a)) / l > 0.8) { this.warnT = d.warn; this.fireT = d.fire * w.rng.range(0.8, 1.25); w.ev.push({ t: 'warn', p: this.p.clone(), kind: this.kind }); }
    }
  }
}

/** Shares sightings within a group and decides who may attack. */
export class Squad {
  budget = 1; private t = 0; private turnT = 0; private calls: { e: Enemy; at: number; p: V3 }[] = [];
  constructor(private w: World) {}

  noise(p: V3, r: number) { for (const e of this.w.enemies) if (e.hp > 0 && e.mode === 'idle' && e.p.dist(p) < r && (e.p.dist(p) < r * 0.5 || this.w.bvh.clear(e.p, p))) e.hear(p, this.w.diff.react + 0.2); }
  alert(by: Enemy) { const k = this.w.diff.talk; if (!k) return; for (const e of this.w.enemies) if (e !== by && e.hp > 0 && e.mode !== 'fight' && e.p.dist(by.p) < 60) this.calls.push({ e, at: this.w.time + k, p: this.w.player.p.clone() }); }
  retreat(e: Enemy) { this.w.script.retreats(e); this.alert(e); }
  doorBetween(a: V3, b: V3) { const d = sub(b, a), l = d.len(); d.mul(1 / (l || 1)); for (const o of this.w.doors) if (o.open < 0.85) for (const x of o.boxes) if (x.ray(a, d, l) < l) return true; return false; }

  step(dt: number) {
    const w = this.w; this.budget = Math.min(1, this.budget + dt * 50);
    for (let i = this.calls.length - 1; i >= 0; i--) if (this.calls[i].at <= w.time) { const c = this.calls[i]; this.calls.splice(i, 1); if (c.e.hp > 0) { c.e.hear(c.p, 0); if (c.e.mode === 'search') c.e.hasGoal = false; } }
    this.t -= dt; this.turnT -= dt; if (this.t > 0) return; this.t = 0.25;
    const f = w.enemies.filter((e) => e.hp > 0 && e.mode === 'fight');
    if (this.turnT <= 0) { this.turnT = w.rng.range(2.2, 4); for (const e of f) if (!e.warnT && !e.burst) e.token = false; }
    let n = 0; for (const e of w.enemies) if (e.token && e.hp > 0) { if (e.mode !== 'fight') e.token = false; else n++; }
    // whoever sees the player, is close and has waited longest gets the next turn
    const wait = f.filter((e) => !e.token && e.sees).sort((a, b) => a.fireT - b.fireT + (a.p.dist(w.player.p) - b.p.dist(w.player.p)) * 0.03);
    while (n < w.diff.attackers && wait.length) { wait.shift()!.token = true; n++; }
    let press = f.some((e) => e.role === 'press');
    for (const e of f) {
      const old = e.role;
      if (e.kind === 'gardener' && f.length > 1 && (old === 'flank' || (old === 'none' && w.rng.next() < w.diff.flank))) e.role = 'flank';
      else if (e.token || !press) { e.role = 'press'; press = true; } else e.role = w.diff.flank > 0.7 && w.rng.next() < 0.02 ? 'flank' : old === 'flank' ? 'flank' : 'hold';
      if (e.role !== old) e.goalT = 0;
    }
    for (const e of w.enemies) if (e.mode !== 'fight') e.role = 'none';
  }
}
