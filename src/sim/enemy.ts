import { Obb, Quat, V3, clamp, cross, damp, sub, v3 } from '../core/math';
import type { EnemyKind, SpawnDef } from '../level/types';
import { ENEMIES, EnemyDef, GUARD, SHOTS, ShotKind, pace, HEAT } from './config';
import { Toss } from './toss';
import type { Door, World } from './world';

export type Mode = 'idle' | 'fight' | 'search' | 'retreat' | 'leave';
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
  /** the door it defends, null: attacks everywhere */
  post: Door | null = null; onDuty = true; angryT = -99; private dutyT = -99;
  /** seconds: covered in foam, blinded by a flare */
  foam = 0; blind = 0; /** has lost its hat */ bare = false; /** place in the ring of the Bellhops */ slot = 0; slots = 1; diving = false; gone = false; protected sinceT = 0; protected a = v3(); protected b = v3(); private lastD = 0; private leg = 0; private restT = 0; private jobT = 3;

  constructor(protected w: World, public kind: EnemyKind, p: V3, public group: string, public spec: Partial<SpawnDef> = {}) {
    this.def = ENEMIES[kind]; this.p = p.clone(); this.home = p.clone(); this.max = this.hp = this.def.hp * w.diff.hp;
    this.thinkT = w.rng.range(0, 0.4); this.phase = w.rng.range(0, 6); this.clearR = Math.max(1.8, Math.min(2.4, this.def.r + 0.5));
    this.fireT = w.rng.range(0.6, 1.6);
    if (spec.guard) { this.post = w.doors.find((d) => d.id === spec.guard) ?? null; this.onDuty = !this.post; }
    const n = kind === 'porter' ? 1 : kind === 'head' ? 3 : 0;
    for (let i = 0; i < n; i++) this.cases.push({ box: new Obb(v3(), kind === 'head' ? v3(1.5, 1.8, 0.45) : v3(1.25, 1.35, 0.4)), hp: this.def.case * w.diff.hp, max: this.def.case * w.diff.hp, off: v3(), a: (i / n) * Math.PI * 2 });
    this.q = Quat.look(sub(w.player.p, p).norm()); this.placeCases(0);
  }

  /** Lamp color for the picture: calm machines have a white lamp. */
  get hot() { return this.mode === 'fight' || this.mode === 'search' || this.warnT > 0; }
  /** Guards defend their door and nothing else. Runs with every thought. */
  private duty() {
    const g = this.post; if (!g) return; const w = this.w, d = w.player.p.dist(g.c), was = this.onDuty;
    if (w.player.alive && (d < GUARD.near || w.time < this.angryT || (was && d < GUARD.far))) this.dutyT = w.time + GUARD.rest;
    this.onDuty = w.time < this.dutyT; if (this.onDuty === was) return;
    if (this.onDuty) { this.restT = 0; this.w.ev.push({ t: 'duty', p: this.p.clone(), on: true, kind: this.kind }); } else { this.token = false; this.burst = 0; this.warnT = 0; if (this.mode !== 'retreat') { this.mode = 'idle'; this.go(this.nearNode(this.home, 0, 8)); } w.ev.push({ t: 'duty', p: this.p.clone(), on: false, kind: this.kind }); if (w.player.alive && !w.enemies.some((e) => e !== this && e.hp > 0 && e.group === this.group && e.post && e.onDuty)) w.script.past(this.group); }
  }
  /** Shooting at one of them makes the whole group angry for a while. */
  anger() { for (const e of this.w.enemies) if (e.post && e.hp > 0 && (e === this || (e.group === this.group && e.p.dist(this.p) < 70))) e.angryT = this.w.time + GUARD.anger; }

  hear(p: V3, delay: number) { if (this.post && !this.onDuty) return; if (this.w.time - this.heardT < 0.8) return; this.heardT = this.w.time + delay; this.known.copy(p).add(v3(this.w.rng.range(-3, 3), this.w.rng.range(-2, 2), this.w.rng.range(-3, 3))); if (this.mode === 'idle') { this.mode = 'search'; this.goalT = delay; this.seenT = Math.max(this.seenT, this.w.time - 1); } }
  forget() { this.mode = 'idle'; this.seenT = -99; this.sees = false; this.token = false; this.notice = 0; this.hasGoal = false; this.burst = 0; this.warnT = 0; }

  damage(d: number, from: V3, byShot: boolean, kind?: ShotKind) {
    if (this.hp <= 0 || this.mode === 'leave') return; if (byShot && this.post) { this.anger(); this.duty(); } void kind;
    this.hp -= d; this.hitT = 0.12;
    if (byShot && !this.sees) { this.known.copy(from); this.seenT = this.w.time - 0.1; if (this.mode === 'idle') this.mode = 'fight'; this.hasGoal = false; }
    if (this.hp <= 0) this.die();
    else if (!this.bare && this.hp < this.max * 0.5) { this.bare = true; this.w.ev.push({ t: 'hat', p: this.p.clone(), kind: this.kind }); if (!this.warnT && !this.burst) this.fireT = Math.max(this.fireT, 0.8); }
  }
  hitCase(c: Case, d: number) { if (this.post) this.anger(); c.hp -= d; if (c.hp <= 0) this.w.ev.push({ t: 'boom', p: c.box.c.clone(), size: 0.8, kind: 'case' }); }
  protected die() {
    const w = this.w; this.hp = 0; this.token = false; w.stats.kills[this.kind] = (w.stats.kills[this.kind] ?? 0) + 1;
    w.ev.push({ t: 'boom', p: this.p.clone(), size: { porter: 1.9, gardener: 1.4, head: 4, bellhop: 0.8, lifeguard: 1.9, manager: 4.5 }[this.kind], kind: 'machine' });
    // ammunition is generous on every level: most machines drop some
    const r = w.rng.next(); if (this.kind !== 'bellhop' || r < 0.34) w.drop(r < 0.5 ? 'ammo' : r < 0.75 ? 'shield' : 'hound', this.p);
    const big = this.kind === 'head' || this.kind === 'manager'; if ((w.player.shield < 45 && this.kind !== 'bellhop') || big) w.drop('shield', this.p); if ((w.player.ammo < 150 && this.kind !== 'bellhop') || big) w.drop('ammo', this.p);
    w.script.killed(this);
  }

  private look() {
    const w = this.w, pl = w.player, d = sub(pl.p, this.p), l = d.len();
    const front = d.dot(this.q.fwd(this.a)) / (l || 1), idle = this.mode === 'idle';
    // stealth: a machine on its round only sees what is in its search light
    const hid = w.stealth && this.mode !== 'fight', range = (hid ? (pl.lamp ? 75 : 40) : 120) * (w.has('quiet') ? 0.5 : 1);
    const cone = idle ? (hid ? 0.9 : 0.25) : hid ? 0.5 : -0.35;
    const can = pl.alive && this.blind <= 0 && l < range && (front > cone || l < (hid ? 5 : 9)) && w.bvh.clear(this.p, pl.p) && !w.squad.doorBetween(this.p, pl.p);
    const th = w.diff.think + 0.02;
    this.notice = clamp(this.notice + (can ? (th / w.diff.react) * (hid ? clamp(1.1 - (l / range) * 0.8, 0.3, 1) : 1) : -th * (hid ? 0.8 : 1.5)), 0, 1);
    const was = this.sees; this.sees = can && this.notice >= 1; if (this.sees && !was) this.sinceT = w.time;
    if (!this.sees) return;
    this.known.copy(pl.p); this.knownV.copy(pl.v).add(pl.push); this.seenT = w.time;
    if (this.onDuty && this.mode !== 'fight' && this.mode !== 'retreat' && this.mode !== 'leave') { this.mode = 'fight'; this.hasGoal = false; this.firstShot = true; w.squad.alert(this); }
  }
  /** Flares attract machines that have not found the ship yet. */
  private lured() {
    const w = this.w;
    if (this.mode === 'fight' || this.mode === 'retreat' || this.mode === 'leave' || this.post) return;
    for (const s of w.shots) if (s.kind === 'flare' && s.mine && s.id !== this.flareId && s.life < 15.5 && s.p.dist(this.p) < 48 && w.bvh.clear(this.p, s.p)) { this.flareId = s.id; this.known.copy(s.p); this.knownV.set(0, 0, 0); this.seenT = w.time; this.heardT = w.time; this.mode = 'search'; this.hasGoal = false; this.go(this.nearNode(s.p, 0, 9)); return; }
  }
  private flareId = 0; private flashId = 0;

  protected think() {
    const w = this.w, D = w.diff, t = w.time; this.duty(); this.look(); this.lured();
    if (this.hp < this.max * 0.32 && D.retreat && this.def.flees > this.repairs && this.mode === 'fight') { this.mode = 'retreat'; this.hasGoal = false; this.repairs++; this.token = false; w.squad.retreat(this); }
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
    if (this.mode === 'idle') {
      if (!w.stealth && t > this.jobT) { if (w.squad.toss.job(this)) return; this.jobT = t + w.rng.range(1, 2.5); }
      const r = this.spec.patrol;
      if (r?.length) { if (!this.hasGoal && t > this.restT) { const n = Math.max(1, 2 * r.length - 2), k = this.leg % n; this.go(w.nav.nearest(r[k < r.length ? k : n - k])); if (this.hasGoal) { this.leg++; this.restT = t + 1.2; } } }
      else if (!this.hasGoal && t > this.restT) { this.go(this.nearNode(this.home, 3, 14)); this.restT = t + w.rng.range(2, 7); }
      return;
    }
    this.goalT -= D.think;
    if (this.goalT <= 0 || (!this.hasGoal && w.rng.next() < 0.6)) { this.position(); this.goalT = w.rng.range(1.1, 2.4) * (0.7 + D.react); }
  }

  /** Chooses a place to fight from: scored by role, sight, distance and the player's line of fire. */
  protected position() {
    const w = this.w, D = w.diff, pl = this.known, pf = w.player.q.fwd(), d = this.def, nav = w.nav; let best = -1, bs = -1e9;
    const pref = this.role === 'press' ? d.near + (d.far - d.near) * 0.35 : this.role === 'flank' ? d.near + 4 : d.far * 0.85, cand: number[] = [];
    nav.around(pl, d.far, (i, d2) => { if (d2 > d.near * d.near * 0.5 && nav.clear[i] >= this.clearR) cand.push(i); });
    const n = Math.min(cand.length, 14), smart = D.flank;
    for (let k = 0; k < n; k++) {
      const i = cand[w.rng.int(cand.length)], q = nav.p[i], to = sub(q, pl), l = to.len() || 1, front = to.dot(pf) / l;
      let s = -Math.abs(l - pref) * 0.35 - this.p.dist(q) * 0.07;
      const clear = w.bvh.clear(q, pl);
      if (this.role === 'hold') s += clear ? -3 * smart : 2; else s += clear ? 7 : -5;
      if (front > 0.94) s -= 7 * smart; if (clear && w.squad.toss.stock(this, q)) s += 5;
      if (this.role === 'flank') s -= front * 9 * smart;
      for (const e of w.enemies) if (e !== this && e.hp > 0) { const g = e.hasGoal ? e.goal : e.p; const a = g.dist(q); if (a < 7) s -= (7 - a) * 1.2; }
      if (this.post) { const g = this.post.c, a = q.dist(g); s -= Math.max(0, a - 16) * 0.7; if (a < pl.dist(g)) s += 5; }
      if (s > bs) { bs = s; best = i; }
    }
    if (best >= 0) this.go(best, this.role === 'flank');
  }
  protected pickCover() {
    const w = this.w, nav = w.nav, c: number[] = []; nav.around(this.p, 38, (i) => c.push(i)); let best = -1, bs = -1e9;
    for (let k = 0; k < Math.min(16, c.length); k++) { const i = c[w.rng.int(c.length)], q = nav.p[i]; if (nav.clear[i] < this.clearR) continue; const s = Math.min(45, q.dist(this.known)) - this.p.dist(q) * 0.35 + (w.bvh.clear(q, this.known) ? -30 : 0); if (s > bs) { bs = s; best = i; } }
    if (best >= 0) this.go(best, true);
  }
  /** Flies to a place not farther than r from p, for machines at work. */
  visit(p: V3, r: number) { this.go(this.nearNode(p, 0, r)); }
  protected nearNode(p: V3, r0: number, r1: number) { const w = this.w, c: number[] = []; w.nav.around(p, r1, (i, d2) => { if (d2 >= r0 * r0 && w.nav.clear[i] >= this.clearR) c.push(i); }); return c.length ? c[w.rng.int(c.length)] : w.nav.nearest(p); }

  protected go(node: number, sly = false) {
    const w = this.w, nav = w.nav; if (node < 0 || w.squad.budget < 1) return; if (this.spec.floor !== undefined && nav.p[node].y < this.spec.floor && this.p.y > this.spec.floor) return; w.squad.budget--;
    const from = nav.nearest(this.p, w.bvh), pl = w.player.p, pf = w.player.q.fwd(this.b), sm = w.diff.flank;
    // smart machines avoid the corridor in front of the player's guns
    const cost = sly && sm > 0.3 ? (n: number) => { const q = nav.p[n], x = q.x - pl.x, y = q.y - pl.y, z = q.z - pl.z, l = Math.sqrt(x * x + y * y + z * z) || 1; return l < 55 && (x * pf.x + y * pf.y + z * pf.z) / l > 0.8 ? 9 * sm : l < 6 ? 12 : 0; } : undefined;
    const path = nav.path(from, node, this.clearR, (d) => w.doorPass(d), cost, 2200);
    if (!path) { this.hasGoal = false; return; }
    this.path = path; this.pi = 0; this.goal.copy(nav.p[node]); this.hasGoal = true; this.stuckT = 0; this.lastD = 1e9;
  }

  step(dt: number) {
    if (this.hp <= 0) { this.goneT -= dt * 4; return; }
    const w = this.w, D = w.diff, d = this.def; this.hitT -= dt; this.phase += dt; this.foam -= dt; this.blind -= dt;
    if (w.has('flash')) for (const s of w.shots) if (s.kind === 'flare' && s.mine && s.id > this.flashId && s.p.dist(this.p) < 14 + this.def.r && w.bvh.clear(this.p, s.p)) { this.flashId = s.id; this.blind = 4; this.notice = 0; this.sees = false; this.token = false; this.warnT = 0; this.burst = 0; }
    this.thinkT -= dt; if (this.thinkT <= 0) { this.thinkT = D.think * w.rng.range(0.85, 1.2) * (this.p.dist(w.player.p) > 90 ? 3 : 1); this.think(); }
    // movement
    const want = this.a.set(0, 0, 0); let speed = d.speed * (this.mode === 'idle' ? 0.35 : this.mode === 'retreat' ? 1.15 : 1) * (0.85 + D.flank * 0.25) * pace(w.flight);
    if (this.steer(dt, want, speed)) { /* a kind with its own way of moving */ } else if (this.hasGoal) {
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
    if (this.foam <= 0 && this.blind <= 0) this.dodge(dt); if (this.dodgeT > 0) { this.dodgeT -= dt; want.addS(this.jink, d.speed * 1.35); }
    for (const e of w.enemies) if (e !== this && e.hp > 0) { const s = sub(this.p, e.p), l = s.len(), r = d.r + e.def.r + 1.6; if (l < r && l > 0.01) want.addS(s, ((r - l) / l) * 7); }
    if (this.foam > 0) want.mul(0.33); if (this.blind > 0) want.mul(0.25); if (this.spec.floor !== undefined && this.p.y < this.spec.floor + 1) want.y = Math.max(want.y, (this.spec.floor + 1.5 - this.p.y) * 3);
    this.v.lerp(want, damp(d.accel, dt)); this.p.addS(this.v, dt);
    const n = this.b; if (w.bvh.pushOut(this.p, d.r, n)) { const vn = this.v.dot(n); if (vn < 0) this.v.addS(n, -vn); }
    for (const c of w.crates) if (!c.dead && c.box.c.dist(this.p) < 6) { const e = c.box.sphere(this.p, d.r, n); if (e > 0) this.p.addS(n, e); }
    for (const dr of w.doors) if (dr.open < 0.9 && dr.c.dist(this.p) < 12) for (const b of dr.boxes) { const e = b.sphere(this.p, d.r, n); if (e > 0) { this.p.addS(n, e); const vn = this.v.dot(n); if (vn < 0) this.v.addS(n, -vn); } }
    // facing
    const f = this.face() ?? ((this.sees && (this.onDuty || (w.time - this.sinceT) % 9 < 2.6)) || this.mode === 'fight' || this.burst > 0 || this.warnT > 0 ? sub(this.known, this.p) : this.v.len2() > 2 ? this.v.clone() : this.q.fwd());
    if (f.len2() > 0.01) { const tq = Quat.look(f.norm()); this.q.slerp(tq, damp(d.turn * (0.8 + D.flank * 0.5) * (this.foam > 0 ? 0.4 : 1), dt)); }
    this.placeCases(dt); if (this.blind <= 0) this.shoot(dt);
  }
  /** For kinds with their own way of moving: fills in the wanted speed and returns true. */
  protected steer(_dt: number, _want: V3, _speed: number): boolean { return false; }
  /** For kinds that look somewhere special. */
  protected face(): V3 | null { const t = this.w.squad.toss, l = this.mode === 'idle' ? t.list.find((x) => x.e === this && x.tidy)?.p ?? (t.water.get(this)?.on ? t.water.get(this)!.p : null) : null; return l ? sub(l.c, this.p) : null; }


  protected dodge(dt: number) {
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

  protected placeCases(dt: number) {
    const k = this.kind; this.open += ((this.warnT > 0 || this.burst > 0 || (this.kind !== 'bellhop' && this.w.squad.toss.loads(this)) ? 1 : 0) - this.open) * damp(9, dt);
    for (const c of this.cases) {
      if (k === 'porter') { c.off.set(this.open * 1.55, -0.1 - this.open * 0.25, -this.def.r - 0.35 + this.open * 0.5); c.box.q.copy(this.q).mul(Quat.axis(0, 1, 0, -this.open * 0.75)); this.q.rot(c.off, c.box.c).add(this.p); } else {
        c.a += dt * (0.9 + (1 - this.hp / this.max) * 1.3); const r = this.def.r + 0.9 + this.open * 0.5; c.off.set(Math.sin(c.a) * r, -0.2, Math.cos(c.a) * r); c.box.q.copy(this.q).mul(Quat.axis(0, 1, 0, c.a)); this.q.rot(c.off, c.box.c).add(this.p);
      }
    }
  }

  protected shoot(dt: number) {
    const w = this.w, D = w.diff, d = this.def; this.fireT -= dt * D.rate; if (w.squad.toss.loads(this)) { this.warnT = 0; this.burst = 0; return; }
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
      if (l < 85 && to.dot(this.q.fwd(this.a)) / l > 0.8) { if ((this.kind === 'porter' || this.kind === 'head') && l > 8 && w.squad.toss.one(this)) { this.fireT = d.fire * 1.4; return; } this.warnT = d.warn; this.fireT = d.fire * w.rng.range(0.8, 1.25); w.ev.push({ t: 'warn', p: this.p.clone(), kind: this.kind, time: d.warn }); }
    }
  }
}

/** Shares sightings within a group and decides who may attack. */
export class Squad {
  budget = 1; toss: Toss; /** ring of the Bellhops: axis, angle, time until the next dive */ ring = { axis: v3(0, 0, -1), a: 0, next: 0, diving: 0 }; private t = 0; private turnT = 0; private calls: { e: Enemy; at: number; p: V3 }[] = [];
  private lost = 0; private streak = 0; private spot = v3();
  constructor(private w: World) { this.toss = new Toss(w); }

  /** Damage of the machines right now: difficulty, chapter, and a little less for somebody who keeps losing ships at the same checkpoint. No Refunds means what it says. */
  get damage() { const w = this.w, h = w.heat?.[0] ?? HEAT[w.chapter.id]?.[0] ?? 1; return w.diff.damage * h * (w.diff.attackers > 4 ? 1 : Math.max(0.55, 1 - 0.15 * Math.max(0, this.streak - 1))); }
  get attackers() { return this.w.heat?.[1] ?? Math.min(this.w.diff.attackers, HEAT[this.w.chapter.id]?.[1] ?? 9); }

  noise(p: V3, r: number) { for (const e of this.w.enemies) if (e.hp > 0 && e.mode === 'idle' && e.p.dist(p) < r && (e.p.dist(p) < r * 0.5 || this.w.bvh.clear(e.p, p))) e.hear(p, this.w.diff.react + 0.2); }
  alert(by: Enemy) { const k = this.w.diff.talk; if (!k) return; for (const e of this.w.enemies) if (e !== by && e.hp > 0 && e.mode !== 'fight' && e.p.dist(by.p) < 60) this.calls.push({ e, at: this.w.time + k, p: this.w.player.p.clone() }); }
  retreat(e: Enemy) { this.w.script.retreats(e); this.alert(e); }
  doorBetween(a: V3, b: V3) { const d = sub(b, a), l = d.len(); d.mul(1 / (l || 1)); for (const o of this.w.doors) if (o.open < 0.85) for (const x of o.boxes) if (x.ray(a, d, l) < l) return true; return false; }

  step(dt: number) {
    const w = this.w; if (w.stats.deaths > this.lost) { this.lost = w.stats.deaths; this.streak = this.spot.dist(w.check.p) < 1 ? this.streak + 1 : 1; this.spot.copy(w.check.p); } this.budget = Math.min(1, this.budget + dt * 50); this.toss.step(dt);
    for (let i = this.calls.length - 1; i >= 0; i--) if (this.calls[i].at <= w.time) { const c = this.calls[i]; this.calls.splice(i, 1); if (c.e.hp > 0) { c.e.hear(c.p, 0); if (c.e.mode === 'search') c.e.hasGoal = false; } }
    this.bells(dt); this.t -= dt; this.turnT -= dt; if (this.t > 0) return; this.t = 0.25;
    const f = w.enemies.filter((e) => e.hp > 0 && e.mode === 'fight' && e.kind !== 'bellhop');
    if (this.turnT <= 0) { this.turnT = w.rng.range(2.2, 4); for (const e of f) if (!e.warnT && !e.burst && !this.toss.loads(e)) e.token = false; }
    let n = 0; for (const e of w.enemies) if (e.token && e.hp > 0) { if (e.mode !== 'fight') e.token = false; else n++; }
    // whoever sees the player, is close and has waited longest gets the next turn
    const wait = f.filter((e) => !e.token && e.sees).sort((a, b) => a.fireT - b.fireT + (a.p.dist(w.player.p) - b.p.dist(w.player.p)) * 0.03);
    while (n < this.attackers && wait.length) { wait.shift()!.token = true; n++; }
    let press = f.some((e) => e.role === 'press');
    for (const e of f) {
      const old = e.role;
      if (e.kind === 'gardener' && f.length > 1 && (old === 'flank' || (old === 'none' && w.rng.next() < w.diff.flank))) e.role = 'flank';
      else if (e.token || !press) { e.role = 'press'; press = true; } else e.role = w.diff.flank > 0.7 && w.rng.next() < 0.02 ? 'flank' : old === 'flank' ? 'flank' : 'hold';
      if (e.role !== old) e.goalT = 0;
    }
    for (const e of w.enemies) if (e.mode !== 'fight') e.role = 'none';
  }

  /** Bellhops share one ring in front of the ship, on the harder levels all around it, and leave it one after the other. */
  private bells(dt: number) {
    const w = this.w, r = this.ring; r.next -= dt; r.a += dt * (0.75 + w.diff.flank * 0.5); r.axis.lerp(w.player.q.fwd(), damp(0.9, dt)).norm();
    let n = 0, i = 0; for (const e of w.enemies) if (e.kind === 'bellhop' && e.hp > 0) { if (e.mode === 'fight') e.slot = i++; if (e.diving) n++; } r.diving = n;
    for (const e of w.enemies) if (e.kind === 'bellhop') e.slots = Math.max(1, i);
  }
}
