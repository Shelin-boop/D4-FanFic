import { Bvh } from '../core/bvh';
import { Obb, Quat, Rng, V3, clamp, cross, damp, raySphere, sub, v3 } from '../core/math';
import type { Chapter, ChapterScript } from '../level/chapter';
import type { EmitterDef, EnemyKind, LampDef, LevelDef, MirrorDef, PickupKind, RGB, ShipKind, SpawnDef, ThingDef, WaterDef } from '../level/types';
import type { Nav } from '../level/nav';
import { GOALS } from '../story';
import { Campaign } from './campaign';
import { DIFFS, Difficulty, ENEMIES, FLIGHT, Flight, GUNS, SHOTS, ShotKind, pace } from './config';
import type { Ev, FxKind, Place, Speaker } from './events';
import { Enemy, Squad } from './enemy';

export interface Input {
  /** -1..1 */
  fwd: number; side: number; lift: number; yaw: number; pitch: number; roll: number;
  boost: boolean; fire: boolean; fire2: boolean;
  /** tow line, and the other missile (Kite) */ tow: boolean; alt: boolean;
}
export const noInput = (): Input => ({ fwd: 0, side: 0, lift: 0, yaw: 0, pitch: 0, roll: 0, boost: false, fire: false, fire2: false, tow: false, alt: false });

export interface Shot { kind: ShotKind; p: V3; d: V3; speed: number; life: number; mine: boolean; dmg: number; target: Enemy | null; stuck: boolean; id: number; owner: Enemy | null; seen: boolean }
export interface Pickup { kind: PickupKind; p: V3; v: V3; taken: boolean; home: V3; dropped: boolean; age: number }
export interface Door { id: string; name: string; inside?: number; logged: boolean; c: V3; q: Quat; hw: number; hh: number; mode: 'staff' | 'locked' | 'auto'; open: number; want: boolean; boxes: [Obb, Obb]; idx: number }
export interface Obstacle { kind: 'bar' | 'gate' | 'lift'; box: Obb[]; c: V3; q: Quat; h: V3; speed: number; phase: number; r: V3; u: V3; t: V3 }
export interface Crate { box: Obb; hp: number; drop: PickupKind; dead: boolean }
export interface Mirror extends MirrorDef { i: number; n: V3; turn: number; locked: boolean }

/** Switches, valves, floating pieces: everything that is neither wall nor furniture. Move p and q, the picture follows. */
export class Thing {
  id: string; p: V3; q: Quat; shape: { r: number } | { h: V3 }; solid: boolean; hp: number; max: number; model?: string; scale: number; tint?: RGB; glow: number; visible: boolean; data: any; box: Obb | null;
  constructor(d: ThingDef) { this.id = d.id; this.p = d.p.clone(); this.q = (d.q ?? new Quat()).clone(); this.shape = d.shape; this.solid = d.solid ?? true; this.hp = this.max = d.hp ?? Infinity; this.model = d.model; this.scale = d.scale ?? 1; this.tint = d.tint; this.glow = d.glow ?? 1; this.visible = d.visible ?? true; this.data = d.data ?? {}; this.box = 'h' in d.shape ? new Obb(this.p, d.shape.h, this.q) : null; }
  get reach() { return 'r' in this.shape ? this.shape.r : this.shape.h.len(); }
  /** Keeps the box where the thing is, also when a script replaced p or q. */
  sync() { if (this.box) { this.box.c = this.p; this.box.q = this.q; } }
  /** distance along a ray, or something >= max */
  ray(o: V3, d: V3, max: number, r: number, n: V3) {
    if (this.box) return this.box.ray(o, d, max, r, n);
    const t = raySphere(o, d, this.p, (this.shape as { r: number }).r + r, max); if (t < max) n.copy(o).addS(d, t).sub(this.p).norm(); return t;
  }
  /** How deep a ball is inside, direction out in n. Zero or less when it does not touch. */
  touch(p: V3, r: number, n: V3) {
    if (this.box) return this.box.sphere(p, r, n);
    n.copy(p).sub(this.p); const l = n.len(); n.mul(1 / (l || 1)); return (this.shape as { r: number }).r + r - l;
  }
}
export interface Lamp extends LampDef { on: boolean; /** current brightness 0..1, eases towards on */ k: number; /** factor for scripts */ dim: number }
export interface Emitter extends EmitterDef { on: boolean }
export interface Water extends WaterDef { /** where the surface is going, and how fast in m/s */ to: number; speed: number; /** speed it has right now */ v: number }
/** Something the player steers instead of the ship: the ship waits and cannot be hurt. */
export interface Drone { p: V3; q: Quat; v?: V3; /** view angle */ fov?: number; label?: string }

export class Player {
  p = v3(); q = new Quat(); v = v3(); push = v3(); av = v3();
  shield = 100; energy = 100; boost = 100;
  ammo = GUNS.gauss.start; hounds = GUNS.hound.start;
  gun: 'cutter' | 'gauss' = 'cutter'; cool = 0; cool2 = 0; coolF = 0; side = 1;
  lamp = false; alive = true; deadT = 0; lock: Enemy | null = null; boosting = false; recoil = 0; inv = 0;
}

export class World {
  player = new Player(); enemies: Enemy[] = []; shots: Shot[] = []; pickups: Pickup[] = []; doors: Door[] = []; obstacles: Obstacle[] = []; crates: Crate[] = [];
  mirrors: Mirror[] = []; beam: V3[] = []; beamHit = false; solveT = 0; solved = false; beamTint = 0;
  ev: Ev[] = []; time = 0; rng: Rng; squad: Squad; script: ChapterScript;
  diff: Difficulty; flight: Flight; campaign: Campaign; ship: ShipKind;
  things: Thing[] = []; lamps: Lamp[] = []; emitters: Emitter[] = []; waters: Water[] = []; drone: Drone | null = null; tow: { step(dt: number): void; toggle(): void } | null = null; private towHeld = false;
  /** brightness of the baked light per zone, and of the sun */ dim: { v: number; to: number; rate: number }[] = []; sun = { v: 1, to: 1, rate: 1 };
  /** text on the displays of the chapter, rev goes up with every change */ screens: Record<string, { lines: string[]; rev: number }> = {};
  /** speakers that have nothing to say for now */ muted = new Set<Speaker>();
  /** a question on the screen: nothing moves until answer() */ asking: { id: string; done: (i: number) => void } | null = null;
  goalId = ''; goalText = ''; /** carried by a current right now */ inCurrent = false;
  private thingAt = new Map<string, Thing>();
  zone = 0; crumbs: V3[] = []; crumbT = 0;
  stats = { kills: {} as Record<string, number>, shots: 0, hits: 0, deaths: 0, taken: 0, crates: 0, gauss: 0, hounds: 0, bumps: 0, chute: 0, start: 0, end: 0, bell: 0 };
  check = { p: v3(), q: new Quat() };
  done = false; private shotId = 1; private tick = 0; private boostSeen = new Set<number>();
  private n = v3(); private a = v3(); private b = v3();

  constructor(public chapter: Chapter, public level: LevelDef, public bvh: Bvh, public nav: Nav, public triZone: ArrayLike<number>, public diffIndex = 1, seed = 7, flight: Flight = FLIGHT, campaign = new Campaign()) {
    this.rng = new Rng(seed); this.diff = DIFFS[diffIndex]; this.flight = flight; this.campaign = campaign;
    const L = level; this.ship = L.ship ?? 'tern';
    this.player.p.copy(L.start.p); this.player.q.copy(L.start.q); this.check.p.copy(L.start.p); this.check.q.copy(L.start.q);
    const c0 = campaign.carry; if (c0) { this.player.ammo = Math.max(c0.ammo, this.player.ammo); this.player.hounds = Math.max(c0.hounds, this.player.hounds); }
    this.dim = L.zones.map(() => ({ v: 1, to: 1, rate: 1 }));
    for (const t of L.things ?? []) this.addThing(t);
    for (const l of L.lamps ?? []) this.lamps.push({ ...l, on: l.on ?? true, k: l.on === false ? 0 : 1, dim: 1 });
    for (const e of L.emitters ?? []) this.emitters.push({ ...e, on: e.on ?? true });
    for (const s of L.screens ?? []) this.screens[s.id] = { lines: [], rev: 0 };
    for (const a of L.waters ?? []) this.waters.push({ ...a, to: a.y, speed: 0.1, v: 0 });
    (L.doors ?? []).forEach((d, idx) => this.doors.push({ ...d, name: d.name ?? d.id, logged: false, open: 0, want: false, idx, boxes: [new Obb(d.c.clone(), v3(d.hw / 2, d.hh, 0.35), d.q), new Obb(d.c.clone(), v3(d.hw / 2, d.hh, 0.35), d.q)] }));
    for (const o of L.obstacles ?? []) {
      const path = L.paths[o.path], a = path.at(o.s * path.len), q = Quat.look(a.t), n = o.kind === 'gate' ? 2 : 1;
      this.obstacles.push({ kind: o.kind, c: a.p, q, h: o.h, speed: o.speed, phase: o.phase ?? 0, r: q.right(), u: q.up(), t: a.t, box: Array.from({ length: n }, () => new Obb(a.p.clone(), o.h.clone(), q.clone())) });
    }
    for (const c of L.crates ?? []) this.crates.push({ box: new Obb(c.c.clone(), c.h.clone(), c.q), hp: 24, drop: c.drop, dead: false });
    for (const p of L.pickups ?? []) this.drop(p.kind, p.p, false);
    L.puzzle?.mirrors.forEach((m, i) => this.mirrors.push({ ...m, i, n: m.normals[m.start].clone(), turn: m.start, locked: false }));
    this.squad = new Squad(this); this.script = chapter.script(this);
    this.placeDoors(0); this.moveObstacles(0); this.trace();
  }

  /* -------------------------------------------------- what scripts use */
  /** Speaks a beat: laundry.robes stands for laundry.robes.1, .2 ... A set picks one of its versions. */
  say(id: string, place?: Place) { this.ev.push({ t: 'say', id, place }); }
  mute(who: Speaker, on = true) { if (on) this.muted.add(who); else this.muted.delete(who); }
  goal(id: string) { if (this.goalId === id) return; this.goalId = id; this.goalText = GOALS[id] ?? id; this.ev.push({ t: 'goal', id, text: this.goalText }); }
  /** Three answers from the story file. The game stands still until one is chosen. */
  ask(id: string, done: (i: number) => void) { this.asking = { id, done }; this.ev.push({ t: 'ask', id }); }
  answer(i: number) { const a = this.asking; if (!a) return; this.asking = null; this.campaign.choices[a.id] = i; a.done(i); }
  scene(id: string) { this.ev.push({ t: 'scene', id }); }
  /** Place to come back to after losing the ship. With a name it is also a saved game. */
  saveCheck(name?: string) { this.check.p.copy(this.player.p); this.check.q.copy(this.player.q); if (name) { this.checkName = name; const { p, q } = this.check; this.campaign.at = { p: [p.x, p.y, p.z], q: [q.x, q.y, q.z, q.w] }; this.ev.push({ t: 'check', name }); } }
  checkName = '';
  addThing(d: ThingDef) { const t = new Thing(d); this.things.push(t); this.thingAt.set(t.id, t); return t; }
  thing(id: string) { const t = this.thingAt.get(id); if (!t) throw new Error('no thing ' + id); return t; }
  touching(t: Thing, reach = 0.5) { t.sync(); return this.player.alive && t.touch(this.player.p, this.flight.radius + reach, this.n) > 0; }
  lamp(id: string) { const l = this.lamps.find((x) => x.id === id); if (!l) throw new Error('no lamp ' + id); return l; }
  emitter(id: string) { const l = this.emitters.find((x) => x.id === id); if (!l) throw new Error('no emitter ' + id); return l; }
  water(id: string) { const l = this.waters.find((x) => x.id === id); if (!l) throw new Error('no water ' + id); return l; }
  /** Meters under water, 0 when dry. */
  depth(p: V3) { let d = 0; for (const a of this.waters) if (p.y < a.y && Math.abs(p.x - a.box.c.x) < a.box.h.x && Math.abs(p.z - a.box.c.z) < a.box.h.z) d = Math.max(d, a.y - p.y); return d; }
  /** Dims the baked light of a room to 0..1 within some seconds. */
  power(zone: number, to: number, seconds = 1) { const d = this.dim[zone]; d.to = to; d.rate = Math.abs(to - d.v) / Math.max(0.02, seconds); }
  sunlight(to: number, seconds = 1) { this.sun.to = to; this.sun.rate = Math.abs(to - this.sun.v) / Math.max(0.02, seconds); }
  fx(kind: FxKind, p: V3, o: { d?: V3; size?: number } = {}) { this.ev.push({ t: 'fx', kind, p: p.clone(), d: (o.d ?? v3(0, 1, 0)).clone(), size: o.size ?? 1 }); }
  shake(v: number) { this.ev.push({ t: 'shake', v }); }
  use(what: string, p: V3) { this.ev.push({ t: 'use', what, p: p.clone() }); }
  /** The chapter is done. */
  finish() {
    if (this.done) return; this.done = true; this.stats.end = this.time; const c = this.campaign, p = this.player;
    c.time += this.time; c.carry = { ammo: p.ammo, hounds: p.hounds, shield: p.shield }; for (const n of Object.values(this.stats.kills)) c.kills += n; this.ev.push({ t: 'complete' });
  }
  /** Continues a saved game: the script brings the chapter to this checkpoint, the ship stands where it was. */
  resume(name: string) { const a = this.campaign.at, c = this.check; if (a) { c.p.set(...a.p); c.q.copy(new Quat(...a.q)); this.player.p.copy(c.p); this.player.q.copy(c.q); } this.checkName = name; this.findZone(); this.script.jump(name); }
  /** Real time for the door log. The game sets it, tests leave it at 0. */
  clock: () => number = () => 0;

  drop(kind: PickupKind, p: V3, dropped = true) { this.pickups.push({ kind, p: p.clone(), v: dropped ? this.rng.dir().mul(5) : v3(), taken: false, home: p.clone(), dropped, age: 0 }); }
  door(id: string) { return this.doors.find((d) => d.id === id)!; }
  doorPass(i: number) { const d = this.doors[i]; return d.mode !== 'locked' || d.open > 0.5; }
  /** Doors the player can use: staff doors stay shut for guests at first. */
  myPass(i: number) { const d = this.doors[i]; return d.open > 0.5 || d.want || d.mode === 'auto' || (d.mode === 'staff' && (this.script.staffPass || (d.inside !== undefined && this.zone === d.inside))); }
  spawn(kind: EnemyKind, p: V3, group: string, alert = false, spec?: SpawnDef) { const e = new Enemy(this, kind, p, group, spec); if (alert) e.hear(this.player.p, 0.3); this.enemies.push(e); this.ev.push({ t: 'spawn', p: p.clone() }); return e; }
  spawnGroup(g: string, alert = false) { for (const e of this.level.groups?.[g] ?? []) this.spawn(e.kind, e.p, g, alert, e); }
  alive(...groups: string[]) { let n = 0; for (const e of this.enemies) if (e.hp > 0 && (!groups.length || groups.includes(e.group))) n++; return n; }

  /** Applied once per rendered frame, before the physics: mouse movement turns the view in the same frame. */
  look(yaw: number, pitch: number, roll: number) {
    const p = this.drone ?? this.player; if (!this.player.alive) return;
    if (yaw) p.q.mul(Quat.axis(0, 1, 0, -yaw)); if (pitch) p.q.mul(Quat.axis(1, 0, 0, -pitch)); if (roll) p.q.mul(Quat.axis(0, 0, 1, -roll));
    p.q.norm();
  }

  /** Turning by keys or stick and automatic leveling: also at frame rate. */
  turn(i: Input, dt: number, level: boolean) {
    const p = this.player, f = this.flight, k = damp(f.turnResponse, dt); if (!p.alive) return;
    p.av.x += (i.pitch * f.turnRate - p.av.x) * k; p.av.y += (i.yaw * f.turnRate - p.av.y) * k; p.av.z += (i.roll * f.rollRate - p.av.z) * k;
    this.look(p.av.y * dt, p.av.x * dt, p.av.z * dt);
    if (level && !i.roll && !this.drone) {
      const r = p.q.right(this.a), u = p.q.up(this.b);
      if (Math.abs(p.q.fwd(this.n).y) < 0.8) this.look(0, 0, clamp(Math.atan2(r.y, u.y), -1, 1) * damp(1.4, dt));
    }
  }

  /** One fixed physics step. */
  step(dt: number, i: Input) {
    if (this.asking) return;
    this.time += dt; this.tick++;
    const p = this.player;
    this.placeDoors(dt); this.moveObstacles(dt); this.surroundings(dt);
    if (this.drone) { p.inv = Math.max(p.inv, 1); p.v.mul(1 - damp(4, dt)); p.push.mul(1 - damp(4, dt)); this.script.drive(dt, i); }
    else { if (p.alive) { this.movePlayer(dt, i); if (this.tow) { if (i.tow && !this.towHeld) this.tow.toggle(); this.towHeld = i.tow; this.tow.step(dt); } } else if ((p.deadT -= dt) <= 0) this.respawn(); if (p.alive) this.weapons(dt, i); }
    this.squad.step(dt);
    for (const e of this.enemies) e.step(dt);
    this.moveShots(dt); this.movePickups(dt); this.puzzle(dt);
    if (this.tick % 12 === 0) { this.findZone(); this.findLock(); this.enemies = this.enemies.filter((e) => e.hp > 0 || e.goneT > 0); }
    if (this.crumbT > 0) this.crumbT -= dt;
    this.script.tick(dt);
  }

  private findZone() { const p = (this.drone ?? this.player).p, b = this.bvh; this.zone = b.ray(p.x, p.y, p.z, 0, -1, 0, 25) && !b.hitBack ? this.triZone[b.hitTri] : this.nav.zone[this.nav.nearest(p, b)] ?? this.zone; }

  /** Lamps, water and the light of the rooms ease towards what the script wants. */
  private surroundings(dt: number) {
    for (const l of this.lamps) { const to = l.on ? 1 : 0; if (l.k !== to) l.k = clamp(l.k + Math.sign(to - l.k) * dt * 6, 0, 1); }
    for (const a of this.waters) { const d = a.to - a.y, m = a.speed * dt; a.v = Math.abs(d) <= m ? d / dt : Math.sign(d) * a.speed; a.y = Math.abs(d) <= m ? a.to : a.y + Math.sign(d) * m; }
    const ease = (d: { v: number; to: number; rate: number }) => { if (d.v !== d.to) { const m = d.rate * dt; d.v = Math.abs(d.to - d.v) <= m ? d.to : d.v + Math.sign(d.to - d.v) * m; } };
    for (const d of this.dim) ease(d); ease(this.sun); for (const t of this.things) t.sync();
  }

  private movePlayer(dt: number, i: Input) {
    const p = this.player, f = this.flight, w = this.a.set(i.side, i.lift, -i.fwd), l = w.len(); if (l > 1) w.mul(1 / l);
    p.boosting = i.boost && p.boost > 1 && l > 0.1;
    p.boost = clamp(p.boost + (p.boosting ? -f.boostDrain : f.boostFill) * dt, 0, 100);
    const m = p.boosting ? f.boost : 1;
    w.x *= f.strafe * m; w.y *= f.strafe * m; w.z *= f.speed * m;
    const want = p.q.rot(w, this.b), k = damp(l > 0.05 ? f.accel : f.coast, dt);
    p.v.lerp(want, k);
    // currents, for example the luggage chute: they carry the ship along a curve
    let mag = p.push.len(); this.inCurrent = false; let here = false;
    for (const cu of this.level.currents ?? []) { if (cu.zone !== undefined && cu.zone !== this.zone) continue; if (cu.zone !== undefined) here = true; const c = this.level.paths[cu.path].closest(p.p); if (c.d < cu.r) { mag = Math.max(mag * (1 - damp(0.55, dt)), cu.speed); p.push.copy(c.t).mul(mag); this.inCurrent = true; break; } }
    if (!this.inCurrent && !here && mag > 0.01) p.push.mul(1 - damp(1.8, dt));
    p.p.addS(p.v, dt).addS(p.push, dt);
    const boosts = this.level.boosts ?? [];
    for (let k2 = 0; k2 < boosts.length; k2++) {
      const b = boosts[k2], d = sub(p.p, b.c), ax = d.dot(b.d);
      if (Math.abs(ax) < 1.2 && d.addS(b.d, -ax).len() < b.r) { if (!this.boostSeen.has(k2)) { this.boostSeen.add(k2); p.push.copy(b.d).mul(Math.min(44, Math.max(mag, 12) + 17)); this.ev.push({ t: 'ring', p: b.c }); } } else if (d.len2() > 400) this.boostSeen.delete(k2);
    }
    // contacts
    const n = this.n;
    if (this.bvh.pushOut(p.p, f.radius, n)) this.contact(n, 1, true);
    for (const o of this.obstacles) if (o.c.dist(p.p) < 14) for (const b of o.box) { const d = b.sphere(p.p, f.radius, n); if (d > 0) { p.p.addS(n, d); this.contact(n, 1.4, true); this.hurt(7 * (0.6 + this.diff.damage * 0.4), sub(b.c, p.p), true); p.v.addS(n, 14); } }
    for (const d of this.doors) if (d.open < 0.97 && d.c.dist(p.p) < 12) for (const b of d.boxes) { const e = b.sphere(p.p, f.radius, n); if (e > 0) { p.p.addS(n, e); this.contact(n, 0.5, false); } }
    for (const c of this.crates) if (!c.dead && c.box.c.dist(p.p) < 6) { const e = c.box.sphere(p.p, f.radius, n); if (e > 0) { p.p.addS(n, e); if (p.boosting && p.v.len() > f.speed * f.boost * 0.7) this.hitCrate(c, 99); this.contact(n, 0.5, false); } }
    for (const m of this.mirrors) { const d = sub(p.p, m.c), l2 = d.len(); if (l2 < 2.7) { p.p.addS(d, (2.7 - l2) / (l2 || 1)); this.contact(d.norm(), 0.5, false); } }
    for (const t of this.things) if (t.solid && t.visible && t.p.dist(p.p) < t.reach + f.radius) { const e = t.touch(p.p, f.radius, n); if (e > 0) { p.p.addS(n, e); this.contact(n, 0.5, false); } }
    for (const e of this.enemies) if (e.hp > 0) { const d = sub(p.p, e.p), l2 = d.len(), r = e.def.r + f.radius; if (l2 < r) { d.mul(1 / (l2 || 1)); p.p.addS(d, (r - l2) * 0.6); e.p.addS(d, -(r - l2) * 0.4); const rel = -(p.v.dot(d) - e.v.dot(d)); if (rel > 8) { this.hurt(rel * 0.18, sub(e.p, p.p)); e.damage(rel * 1.2, this.player.p, false); } e.v.addS(d, -Math.max(0, rel) * 0.6); this.contact(d, 0.4, false); } }
    p.inv = Math.max(0, p.inv - dt); p.recoil *= 1 - damp(14, dt);
    if (this.diff.regen && p.shield < 60) p.shield = Math.min(60, p.shield + this.diff.regen * dt);
  }

  private contact(n: V3, scale: number, wall: boolean) {
    const p = this.player, vn = p.v.dot(n), pn = p.push.dot(n), hit = -(Math.min(0, vn) + Math.min(0, pn));
    if (vn < 0) p.v.addS(n, -vn * 1.12);
    if (pn < 0) { p.push.addS(n, -pn); if (hit > 26) p.push.mul(0.7); }
    if (wall && hit > 16) {
      this.ev.push({ t: 'bump', p: p.p.clone().addS(n, -this.flight.radius), n: n.clone(), v: hit });
      this.stats.bumps++;
      if (hit > 30) this.hurt((hit - 28) * 0.12 * scale, v3(-n.x, -n.y, -n.z), true);
    }
  }

  hurt(dmg: number, from: V3, soft = false) {
    const p = this.player; if (!p.alive || this.done || this.drone) return;
    if (soft) { if (p.inv > 0) return; p.inv = 0.35; }
    p.shield -= dmg; this.stats.taken += dmg;
    this.ev.push({ t: 'hurt', p: p.p.clone(), d: from.clone().norm(), dmg });
    if (p.shield <= 0) {
      p.shield = 0; p.alive = false; p.deadT = 2.6; this.stats.deaths++; p.v.mul(0.2); p.push.set(0, 0, 0);
      this.ev.push({ t: 'boom', p: p.p.clone(), size: 3.4, kind: 'ship' }, { t: 'dead' });
    }
  }
  /** "Back to last checkpoint" in the pause menu. Does not count as a lost ship. */
  backToCheck() { if (!this.done) this.respawn(); }
  private respawn() {
    const p = this.player; p.p.copy(this.check.p); p.q.copy(this.check.q); p.v.set(0, 0, 0); p.push.set(0, 0, 0); p.av.set(0, 0, 0);
    p.shield = 100; p.energy = 100; p.alive = true; p.inv = 2; p.ammo = Math.max(p.ammo, 200); p.hounds = Math.max(p.hounds, 8);
    this.shots = this.shots.filter((s) => s.mine); for (const e of this.enemies) e.forget();
    this.ev.push({ t: 'respawn' });
  }

  /** What the crosshair points at, seen from the camera position. */
  aim(from: V3, dir: V3, max = 260) {
    let t = this.bvh.cast(from, dir, max) ? this.bvh.hitT : max;
    for (const e of this.enemies) if (e.hp > 0) t = Math.min(t, raySphere(from, dir, e.p, e.def.r, max));
    for (const k of this.things) if (k.visible) t = Math.min(t, k.ray(from, dir, t, 0, this.n));
    return Math.max(t, 6);
  }
  camOff = v3();

  private weapons(dt: number, i: Input) {
    const p = this.player; p.cool -= dt; p.cool2 -= dt; p.coolF -= dt;
    p.energy = Math.min(100, p.energy + 8.5 * dt);
    const f = p.q.fwd(), r = p.q.right(), u = p.q.up();
    const from = p.q.rot(this.camOff).add(p.p);
    if (i.fire && p.cool <= 0) {
      const g = GUNS[p.gun];
      const ok = p.gun === 'cutter' ? p.energy >= g.energy! : p.ammo >= 1;
      if (!ok) { this.ev.push({ t: 'empty', gun: p.gun }); p.cool = 0.4; p.gun = p.gun === 'cutter' && p.ammo > 0 ? 'gauss' : 'cutter'; this.ev.push({ t: 'select', gun: p.gun }); } else {
        p.cool = Math.max(g.interval, p.cool + g.interval);
        const hit = from.clone().addS(f, this.aim(from, f));
        const shoot = (s: number, kind: ShotKind, y: number) => { const o = p.p.clone().addS(r, s).addS(u, y).addS(f, 0.9); this.fire(kind, o, sub(hit, o).norm(), true); };
        const used = this.campaign.used; used[p.gun] = (used[p.gun] ?? 0) + g.interval; if (p.gun === 'cutter') { p.energy -= g.energy!; shoot(0.95, 'cutter', -0.35); shoot(-0.95, 'cutter', -0.35); p.recoil = 0.25; this.stats.shots += 2; } else { p.ammo--; this.stats.gauss++; this.stats.shots++; p.side = -p.side; shoot(0.62 * p.side, 'gauss', -0.55); p.recoil = 1; }
      }
    }
    if (i.fire2 && p.cool2 <= 0) {
      if (p.hounds < 1) { this.ev.push({ t: 'empty', gun: 'hound' }); p.cool2 = 0.5; } else {
        p.hounds--; p.cool2 = GUNS.hound.interval; this.stats.hounds++; this.stats.shots++;
        const o = p.p.clone().addS(u, -0.8).addS(f, 0.8); const hit = from.clone().addS(f, this.aim(from, f));
        const s = this.fire('hound', o, sub(hit, o).norm(), true); s.target = p.lock; s.speed += Math.max(0, p.v.dot(f)); p.recoil = 0.7;
      }
    }
  }
  flare() { const p = this.player; if (!p.alive || p.coolF > 0) return; p.coolF = 0.35; const f = p.q.fwd(); this.fire('flare', p.p.clone().addS(f, 1).addS(p.q.up(), -0.5), f, true); }
  select(g: 'cutter' | 'gauss') { if (this.player.gun !== g) { this.player.gun = g; this.player.cool = Math.max(this.player.cool, 0.08); this.ev.push({ t: 'select', gun: g }); } }

  fire(kind: ShotKind, p: V3, d: V3, mine: boolean, owner: Enemy | null = null) {
    const def = SHOTS[kind], s: Shot = { kind, p: p.clone(), d: d.clone(), speed: def.speed * (mine ? 1 : this.diff.shotSpeed * pace(this.flight)), life: def.life, mine, dmg: def.dmg * (mine ? 1 : this.diff.damage), target: null, stuck: false, id: this.shotId++, owner, seen: false };
    this.shots.push(s); this.ev.push({ t: 'fire', kind, p: p.clone(), d: d.clone(), mine });
    if (mine && kind !== 'flare') this.squad.noise(p, kind === 'cutter' ? 42 : 60);
    return s;
  }

  private findLock() {
    const p = this.player, f = p.q.fwd(this.a); let best = 0.93; p.lock = null;
    for (const e of this.enemies) if (e.hp > 0) { const d = sub(e.p, p.p), l = d.len(), c = d.dot(f) / l; if (l < 130 && c > best && this.bvh.clear(p.p, e.p)) { best = c; p.lock = e; } }
  }

  private moveShots(dt: number) {
    const pl = this.player, keep: Shot[] = [];
    for (const s of this.shots) {
      s.life -= dt;
      if (s.life <= 0) { if (s.kind === 'hound' || s.kind === 'parcel') this.explode(s, s.p, v3(0, 1, 0)); continue; }
      if (s.stuck) { keep.push(s); continue; }
      const def = SHOTS[s.kind];
      if (def.accel) s.speed = Math.min(s.kind === 'hound' ? 92 : 34 * this.diff.shotSpeed, s.speed + def.accel * dt);
      if (def.turn) {
        const tp = s.mine ? (s.target && s.target.hp > 0 ? s.target.p : null) : pl.alive ? pl.p : null;
        if (tp && s.life < def.life - 0.12) { const w = sub(tp, s.p).norm(), c = clamp(w.dot(s.d), -1, 1), a = Math.acos(c); if (a > 1e-3) { const t = Math.min(1, (def.turn * dt) / a); s.d.lerp(w, t).norm(); } }
      }
      const step = s.speed * dt;
      let t = step, hit: (() => void) | null = null; const n = v3(-s.d.x, -s.d.y, -s.d.z), n2 = v3();
      if (this.bvh.cast(s.p, s.d, step)) { t = this.bvh.hitT; n.copy(this.bvh.hitN); hit = () => this.impact(s, 'wall', n); }
      for (const d of this.doors) if (d.open < 0.97 && d.c.dist(s.p) < 9 + step) for (const b of d.boxes) { const q = b.ray(s.p, s.d, t, 0, n2); if (q < t) { t = q; n.copy(n2); hit = () => this.impact(s, 'wall', n); } }
      for (const o of this.obstacles) if (o.c.dist(s.p) < 9 + step) for (const b of o.box) { const q = b.ray(s.p, s.d, t, 0, n2); if (q < t) { t = q; n.copy(n2); hit = () => this.impact(s, 'thing', n); } }
      for (const c of this.crates) if (!c.dead && c.box.c.dist(s.p) < 4 + step) { const q = c.box.ray(s.p, s.d, t, def.r * 0.5, n2); if (q < t) { t = q; n.copy(n2); hit = () => { this.impact(s, 'thing', n); if (s.mine) this.hitCrate(c, s.dmg); }; } }
      for (const k of this.things) if (k.visible && (s.mine || k.solid) && k.p.dist(s.p) < k.reach + 1 + step) { const q = k.ray(s.p, s.d, t, def.r * 0.5, n2); if (q < t) { t = q; n.copy(n2); hit = () => { this.impact(s, 'thing', n); this.hitThing(k, s); }; } }
      if (s.mine) {
        for (const m of this.mirrors) { const q = raySphere(s.p, s.d, m.c, 1.75, t); if (q < t) { t = q; hit = () => { this.impact(s, 'mirror', n); if (s.kind !== 'flare') this.turnMirror(m); }; } }
        for (const e of this.enemies) if (e.hp > 0) {
          if (e.p.dist(s.p) > 8 + step) continue;
          for (const c of e.cases) if (c.hp > 0) { const q = c.box.ray(s.p, s.d, t, def.r * 0.5, n2); if (q < t) { t = q; n.copy(n2); hit = () => { this.impact(s, 'case', n); this.stats.hits++; e.hitCase(c, s.dmg * (s.kind === 'gauss' ? 1.5 : 1)); }; } }
          const q = raySphere(s.p, s.d, e.p, e.def.r + def.r, t); if (q < t) { t = q; n.copy(s.p).addS(s.d, q).sub(e.p).norm(); hit = () => { this.impact(s, 'machine', n); this.stats.hits++; e.damage(s.dmg, this.player.p, true); }; }
        }
      } else if (pl.alive) {
        const q = raySphere(s.p, s.d, pl.p, this.flight.radius * 0.92 + def.r, t); if (q < t) { t = q; hit = () => { this.impact(s, 'ship', n); if (pl.inv < 1) this.hurt(s.dmg, sub(s.p, pl.p).addS(s.d, -4)); }; }
      }
      s.p.addS(s.d, t);
      if (hit) { hit(); if (s.stuck) keep.push(s); } else keep.push(s);
    }
    this.shots = keep;
  }

  private impact(s: Shot, on: 'wall' | 'machine' | 'case' | 'ship' | 'mirror' | 'thing', n: V3) {
    if (s.kind === 'flare' && on === 'wall') { s.stuck = true; s.p.addS(n, 0.15); return; }
    this.ev.push({ t: 'impact', kind: s.kind, p: s.p.clone(), n: n.clone(), on });
    if (SHOTS[s.kind].splash) this.explode(s, s.p, n);
  }
  private explode(s: Shot, p: V3, n: V3) {
    const def = SHOTS[s.kind], r = def.splash!; const c = p.clone().addS(n, 0.3);
    if (s.kind !== 'gauss') this.ev.push({ t: 'boom', p: c, size: s.kind === 'hound' ? 1.5 : 1.2, kind: 'shot' });
    if (s.mine) {
      for (const e of this.enemies) if (e.hp > 0) { const d = e.p.dist(c) - e.def.r; if (d < r && this.bvh.clear(c, e.p)) { e.damage(def.splashDmg! * (1 - Math.max(0, d) / r), this.player.p, true); e.v.addS(sub(e.p, c).norm(), s.kind === 'hound' ? 9 : 2.5); } }
      for (const k of this.crates) if (!k.dead && k.box.c.dist(c) < r + 1) this.hitCrate(k, def.splashDmg!);
    }
    const pd = this.player.p.dist(c) - 1.4;
    if (pd < r && this.player.alive && (!s.mine || s.kind === 'hound')) this.hurt(def.splashDmg! * (1 - Math.max(0, pd) / r) * (s.mine ? 0.35 : this.diff.damage), sub(c, this.player.p));
  }
  hitCrate(c: Crate, d: number) {
    if (c.dead) return; c.hp -= d;
    if (c.hp <= 0) { c.dead = true; this.stats.crates++; this.ev.push({ t: 'boom', p: c.box.c.clone(), size: 0.9, kind: 'crate' }); this.drop(c.drop, c.box.c); if (this.rng.next() < 0.5) this.drop('ammo', c.box.c); }
  }

  private hitThing(k: Thing, s: Shot) {
    if (s.mine && k.hp !== Infinity && k.hp > 0) { k.hp = Math.max(0, k.hp - s.dmg); if (k.hp === 0) this.ev.push({ t: 'boom', p: k.p.clone(), size: Math.min(2.5, 0.5 + k.reach * 0.5), kind: 'crate' }); }
    this.script.hit(k, s);
  }

  private movePickups(dt: number) {
    const p = this.player;
    for (const k of this.pickups) {
      if (k.taken) continue; k.age += dt;
      if (k.v.len2() > 0.01) { k.p.addS(k.v, dt); k.v.mul(1 - damp(1.6, dt)); this.bvh.pushOut(k.p, 0.8, this.n) && k.v.addS(this.n, -k.v.dot(this.n) * 1.5); }
      if (!p.alive) continue;
      const d = k.p.dist(p.p), full = k.kind === 'shield' ? p.shield >= 150 : k.kind === 'energy' ? p.energy > 95 : k.kind === 'ammo' ? p.ammo >= GUNS.gauss.max : p.hounds >= GUNS.hound.max;
      if (full) continue;
      if (d < 8) k.p.addS(sub(p.p, k.p), damp(d < 5 ? 6 : 2, dt));
      if (d < 2.6) {
        k.taken = true; this.ev.push({ t: 'pickup', kind: k.kind, p: k.p.clone() });
        if (k.kind === 'ammo') p.ammo = Math.min(GUNS.gauss.max, p.ammo + GUNS.gauss.box); else if (k.kind === 'hound') p.hounds = Math.min(GUNS.hound.max, p.hounds + GUNS.hound.box);
        else if (k.kind === 'shield') p.shield = Math.min(150, p.shield + 25); else { p.energy = 100; p.boost = 100; }
      }
    }
    if (this.tick % 240 === 0) this.pickups = this.pickups.filter((k) => !k.taken);
  }

  private placeDoors(dt: number) {
    for (const d of this.doors) {
      let want = d.want;
      if (d.mode !== 'locked') {
        want = false; const r = 11;
        if (this.player.p.dist(d.c) < r && this.myPass(d.idx)) want = true; // staff doors always open from the inside: nobody gets locked in
        for (const e of this.enemies) if (e.hp > 0 && e.p.dist(d.c) < 9) { want = true; break; }
      }
      if (d.mode !== 'locked' && want && this.player.p.dist(d.c) < 11 && this.myPass(d.idx)) { if (!d.logged) { d.logged = true; this.campaign.doors.push({ chapter: this.chapter.id, id: d.id, name: d.name, time: this.campaign.time + this.time, clock: this.clock() }); } } else if (d.open === 0) d.logged = false;
      const was = d.open; d.open = clamp(d.open + (want ? 1 : -1) * dt * 1.7, 0, 1);
      if (was === 0 && d.open > 0) this.ev.push({ t: 'door', p: d.c, open: true }); if (was === 1 && d.open < 1) this.ev.push({ t: 'door', p: d.c, open: false });
      const o = d.open * d.open * (3 - 2 * d.open), r = d.q.right(this.a);
      for (let s = 0; s < 2; s++) d.boxes[s].c.copy(d.c).addS(r, (s ? 1 : -1) * (d.hw / 2 + o * (d.hw + 0.1)));
    }
  }

  private moveObstacles(dt: number) {
    for (const o of this.obstacles) {
      o.phase += o.speed * dt;
      if (o.kind === 'bar') { o.box[0].q.copy(o.q).mul(Quat.axis(0, 0, 1, o.phase)); } else if (o.kind === 'gate') {
        const g = 2.9 + Math.sin(o.phase * 1.6) * 2.1; o.box[0].c.copy(o.c).addS(o.r, -(g + o.h.x)); o.box[1].c.copy(o.c).addS(o.r, g + o.h.x);
      } else o.box[0].c.copy(o.c).addS(o.u, Math.sin(o.phase * 1.5) * 3.2);
    }
  }

  /* -------------------------------------------------- light puzzle */
  turnMirror(m: Mirror) { if (m.locked) return; m.turn = (m.turn + 1) % m.normals.length; this.ev.push({ t: 'mirror', i: m.i, p: m.c }); }
  solvePuzzle() { for (const m of this.mirrors) m.turn = m.solution; }
  /** Follows the light beam through all mirrors. */
  trace() {
    const L = this.level.puzzle, pts = this.beam; pts.length = 0; if (!L) return; pts.push(L.src);
    let o = L.src, d = L.dir.clone(); this.beamHit = false;
    for (let b = 0; b < 9; b++) {
      let t = this.bvh.cast(o, d, 120) ? this.bvh.hitT : 120, n: V3 | null = null, end = false;
      const disc = (c: V3, m: V3, r: number) => { const dn = d.dot(m); if (dn > -0.02) return Infinity; const q = sub(c, o).dot(m) / dn; if (q < 0.4 || q >= t) return Infinity; return o.clone().addS(d, q).dist(c) <= r ? q : Infinity; };
      for (const m of this.mirrors) { const q = disc(m.c, m.n, m.r); if (q < t) { t = q; n = m.n; } }
      for (const m of L.fixed) { const q = disc(m.c, m.n, m.r); if (q < t) { t = q; n = m.n; } }
      const h = raySphere(o, d, L.target, L.targetR, t); if (h < t) { t = h; n = null; end = true; }
      const p = o.clone().addS(d, t); pts.push(p);
      if (end) { this.beamHit = true; return; }
      if (!n) return;
      d = d.clone().addS(n, -2 * d.dot(n)).norm(); o = p.clone().addS(d, 0.02);
    }
  }
  private puzzle(dt: number) {
    const L = this.level.puzzle; if (!L) return; let moving = false;
    for (const m of this.mirrors) { const w = m.normals[m.turn]; if (m.n.dist(w) > 1e-3) { moving = true; m.n.lerp(w, damp(9, dt)).norm(); if (m.n.dist(w) < 4e-3) m.n.copy(w); } }
    if (moving || this.tick % 60 === 0) { const was = this.beamHit; this.trace(); if (this.beamHit !== was) this.ev.push({ t: 'beam', ok: this.beamHit, p: L.target }); }
    if (this.solved) return;
    if (this.beamHit && !moving) { this.solveT += dt; if (this.solveT > 1.1) { this.solved = true; for (const m of this.mirrors) m.locked = true; this.door(L.door).want = true; this.ev.push({ t: 'solved', p: L.target }); } } else this.solveT = 0;
  }

  /** Biscuit's crumbs: a trail towards the current goal. */
  showWay() {
    const g = this.script.target(); if (!g) return;
    const a = this.nav.nearest(this.player.p, this.bvh), b = this.nav.nearest(g), path = this.nav.path(a, b, 1.6, (d) => this.myPass(d)) ?? this.nav.path(a, b, 1.6, () => true);
    if (!path) return;
    this.crumbs.length = 0; const pts = [this.player.p.clone(), ...path.map((i) => this.nav.p[i]), g];
    let i = 0;
    while (i < pts.length - 1) { let j = Math.min(pts.length - 1, i + 7); while (j > i + 1 && !this.bvh.clear(pts[i], pts[j])) j--; const l = pts[i].dist(pts[j]), n = Math.max(1, Math.round(l / 2.4)); for (let k = 0; k < n; k++) this.crumbs.push(pts[i].clone().lerp(pts[j], k / n)); i = j; if (this.crumbs.length > 42) break; }
    this.crumbs.splice(0, 2); this.crumbT = 9;
  }
}
void cross; void ENEMIES;
