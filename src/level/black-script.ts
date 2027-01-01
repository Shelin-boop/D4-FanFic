import { Quat, V3, clamp, damp, sub, v3 } from '../core/math';
import type { Input, Shot, Thing, World } from '../sim/world';
import { Night, WatchDef } from './black-watch';
import { SLIDES } from './black-slides';
import { ChapterScript } from './chapter';

/** Zone of the gate room, ZB.lock in black.ts. */
const LOCK = 7;

const Y = v3(0, 1, 0), P = { lo: v3(-34, -24, -106), hi: v3(30, 4, -46) }, well = (lo: number, hi: number) => ({ lo: v3(-12, lo, -228), hi: v3(44, hi, -172) });
const ring = (y: number, r: number, dir: number, a0 = y) => Array.from({ length: 10 }, (_, i) => { const a = a0 + (dir * i * Math.PI) / 5; return v3(16 + Math.sin(a) * r, y, -200 + Math.cos(a) * r); });
/** The way along the wall, through the holes in the ribs: dark, but it is patrolled against the direction one comes from. */
const outer = (y: number, start: number) => Array.from({ length: 20 }, (_, i) => { const a = ((start - 9 - i * 18) * Math.PI) / 180, R = i % 2 ? 23.8 : 24.4; return v3(16 + Math.sin(a) * R, y, -200 + Math.cos(a) * R); });
/** Tubes in the gallery that the four flywheels bring back. */
const EMERGENCY = ['tube0', 'tube1'];
/** Laboratory and canteen: the two at the gate go in there to put out a light. */
const INNER = { lo: v3(-31, -27, -172), hi: v3(37, -6, -106) };
export const WATCH: WatchDef[] = [
  { id: 'watch0', area: P, route: [v3(-4, -13, -56), v3(-4, -13, -94), v3(-26, -13, -98), v3(-27, -13, -72), v3(-27, -4, -54), v3(-4, -3.5, -60)] },
  { id: 'watch1', area: P, post: { p: v3(11.5, -15, -99), look: v3(-0.45, -0.1, 1).norm() }, errand: INNER },
  { id: 'watch2', area: P, post: { p: v3(20.5, -15, -99), look: v3(0.3, -0.12, 1).norm() }, errand: INNER },
  { id: 'watch3', area: well(-55, -41), route: outer(-48, 180) },
  { id: 'watch4', area: well(-92, -69), route: outer(-79, 216) },
  { id: 'watch5', area: well(-41, -27), route: ring(-32, 11, -1) },
  { id: 'watch6', area: well(-69, -55), route: ring(-64, 12, 1) },
];
const LAMPS = ['old0', 'old1', 'old2'];
/** More lights that bring the patrol, if somebody switches them on with a shot or a push. None of them is needed. */
export const LURES = ['work', 'vend', 'slides', 'deck0', 'deck1', 'deck2'];

/** Story, goals and own rules of chapter 7. */
export class BlackScript extends ChapterScript {
  night: Night;
  /** Juno on foot */ private roll = 1.25; private rise = 0; private idle = 0; private feet = 0; private climb = -1; private from = { p: v3(), q: new Quat() };
  private hintT = 0; private quiet = 0; private lines = 0; private fell = false; private sheetT = -1; private s = 0;
  constructor(w: World) {
    super(w); this.night = new Night(w, WATCH); this.night.lamps = [...LAMPS, ...LURES].map((id) => ({ id })); this.night.open = () => { const d = w.door('pumps'); return d.mode !== 'locked' || d.open > 0.5; }; this.night.solid = w.thing('glassbox');
    this.night.beacons = [{ lamp: 'beam0', lens: 'lens0', turn: 0.42 + w.diff.flank * 0.12, a: 0.6 }, { lamp: 'beam1', lens: 'lens1', turn: -(0.5 + w.diff.flank * 0.14), a: 2.4 }];
    this.night.onSeen = () => { if (this.stage > 0) this.once('seen', true, () => w.say('black.seen')); };
    this.night.onLured = () => { this.once('lured', true, () => w.say('black.flare')); };
    this.night.onDone = (m) => { if (m.def.post) this.once('lamps', w.zone === 2, () => w.say('black.lamps')); };
    w.level.hums = (w.level.hums ?? []).filter((h) => h.what !== 'watch').concat(this.night.men.map((m) => ({ what: 'watch', p: m.p })));
    w.power(0, 0.02, 0); w.lamp('beaconH').on = false; w.lamp('old2').on = true;
    const L = w.level; w.drone = { p: v3(-9, -10.15, 10.4), q: Quat.look(v3(0.35, 0.25, -1).norm()).mul(Quat.axis(0, 0, 1, this.roll)), fov: 78, label: '' }; void L;
  }
  /** For the instruments: how visible the ship is, and the flares. */
  get meter() { return this.stage < 1 || this.stage > 5 ? null : { v: this.night.meter, alarm: this.night.chased, flares: this.w.player.flares }; }

  target(): V3 | null {
    const R = this.w.level.rooms!, w = this.w, p = w.player.p;
    switch (this.stage) {
      case 0: return w.level.start.p;
      case 1: return v3(-24, -4.5, -48);
      case 2: return w.door('pumps').mode === 'locked' ? v3(16, -14, -84) : R.lab.c;
      case 3: return !this.did('model') || p.z > R.lab.c.z ? v3(R.lab.c.x + 8.5, -17, R.lab.c.z - 1) : v3(16, -16, -178); // past the model, not through it
      case 4: return R.lock.c;
      case 5: return R.lock.c;
      default: return w.level.exit!.c;
    }
  }
  /** The computer pilot solves the lamps the way a player would: two switches, then the gate. */
  aid() {
    const w = this.w; if (w.drone) return { wait: true };
    if (this.stage === 2 && w.door('pumps').mode === 'locked' && w.zone === 2) { const g = this.night.men.slice(1, 3).filter((m) => m.home && m.mode !== 'glim').length; if (!g) return null; const next = ['old1', 'old0', 'old2'].find((id) => !w.lamp(id).on); return next ? { go: w.thing('sw' + next.slice(3)).p.clone().addS(w.thing('sw' + next.slice(3)).q.fwd(), -0.4) } : null; }
    if (this.stage === 5 && this.did('door') && !this.did('scene')) return { wait: true };
    return null;
  }
  jump(cp: string) {
    const w = this.w, n = ['ship', 'pumps', 'lab', 'well', 'lock', 'alone'].indexOf(cp); if (n < 0) return;
    this.land(); this.to(n + 1 > 5 ? 6 : n + 1); if (n >= 1) this.fired.add('gallery'); if (n >= 2) { this.openGate(); for (const id of [...LAMPS, ...LURES]) w.lamp(id).on = false; } if (n >= 3) { w.door('shaft').mode = 'auto'; this.fired.add('model'); this.fired.add('lab'); } if (n === 5) { this.fired.add('door').add('scene'); this.after(); }
  }

  /* -------------------------------------------------- on foot */
  drive(dt: number, i: Input) {
    const w = this.w, d = w.drone!, ship = w.player; if (!d) return;
    if (this.climb >= 0) {
      // climbing in: the eyes move into the cockpit, then the ship takes over
      this.climb += dt / 1.5; const k = clamp(this.climb, 0, 1), e = k * k * (3 - 2 * k); d.p.copy(this.from.p).lerp(ship.p, e); d.p.y += Math.sin(e * Math.PI) * 0.9; d.q.copy(this.from.q).slerp(ship.q, e); d.fov = 78 + 17 * e; if (this.climb >= 1) this.land(); return;
    }
    // lying first, then up: 0 on the floor, 1 on both feet
    const up = this.t > 11 || (this.t > 7 && (Math.abs(i.fwd) + Math.abs(i.side) > 0.3 || i.lift > 0.3)); if (up || this.rise > 0) this.rise = Math.min(1, this.rise + dt / 2.8);
    const e = this.rise * this.rise * (3 - 2 * this.rise); this.roll = 1.25 * (1 - e);
    const f = d.q.fwd(); f.y = clamp(f.y, -0.9, 0.9); f.norm(); d.q.copy(Quat.look(f)).mul(Quat.axis(0, 0, 1, this.roll));
    const flat = v3(f.x, 0, f.z).norm(), right = v3(-flat.z, 0, flat.x), goal = sub(ship.p, d.p); goal.y = 0; const far = goal.len(), want = v3(); goal.norm();
    const moves = Math.hypot(i.fwd, i.side); if (moves > 0.15) this.idle = 0; else this.idle += dt;
    if (this.rise > 0.7) {
      if (moves > 0.15) want.copy(flat).mul(i.fwd).addS(right, i.side).mul((i.boost ? 4.6 : 3.1) / Math.max(1, moves));
      // nobody gets stuck here: after a while Juno finds the way alone
      else if (this.idle > 13) { want.copy(goal).mul(2.8); const l = goal.clone(); l.y = 0.05; f.lerp(l, damp(1.6, dt)).norm(); d.q.copy(Quat.look(f)); }
    }
    const v = (d.v ??= v3()); v.lerp(want, damp(9, dt)); d.p.addS(v, dt); const n = v3();
    if (w.bvh.pushOut(d.p, 0.45, n)) { const vn = v.dot(n); if (vn < 0) v.addS(n, -vn); }
    const floor = w.bvh.ray(d.p.x, d.p.y + 0.3, d.p.z, 0, -1, 0, 8) ? d.p.y + 0.3 - w.bvh.hitT : -10; this.feet += v.len() * dt;
    const eye = floor + 0.45 + 1.25 * e + Math.sin(this.feet * 4) * 0.035 * Math.min(1, v.len() / 3); d.p.y += (eye - d.p.y) * damp(this.rise < 1 ? 30 : 12, dt);
    if (v.len() > 0.8 && Math.floor(this.feet / 0.78) !== Math.floor((this.feet - v.len() * dt) / 0.78)) w.use('step', v3(d.p.x, floor, d.p.z));
    if (this.rise >= 1) this.once('darter', this.free('darter', far < 13, 5) || far < 4.6, () => w.say('black.darter'));
    if (this.rise >= 1 && far < 4.6) { if (this.sheetT < 0) { this.sheetT = 0; w.use('cloth', ship.p); } if (this.sheetT > 1.9) { this.climb = 0; this.from.p.copy(d.p); this.from.q.copy(d.q); w.use('hatch', ship.p); } }
  }
  /** In the ship, whatever happened before. */
  private land() {
    const w = this.w; w.drone = null; w.power(0, 1, 1.5); w.lamp('beaconH').on = true; w.thing('darter').visible = false; w.thing('sheet').visible = false; if (this.stage === 0) { this.to(1); w.saveCheck('ship'); w.use('darter.start', w.player.p); }
    w.player.lamp = false;
  }

  /* -------------------------------------------------- lamps, gate, model */
  hit(t: Thing, s: Shot) {
    if (!s.mine) return; const w = this.w;
    if (t.id.startsWith('sw') || t.id.startsWith('old')) this.toggle(t.id.slice(-1)); if (LURES.includes(t.id)) this.lure(t.id);
    if (t.id === 'glassbox') this.floor(this.level(s.p.y), true);
    if (t.id.startsWith('watch')) w.use('watch.clang', s.p);
    if (t.id.startsWith('fly')) { t.data.push = Math.min(14, (t.data.push ?? 0) + 2.5); w.fx('sparks', s.p, { size: 0.4 }); if (t.data.push > 9 && !t.data.run) this.wheel(t); }
    if (t.id === 'grate' && t.hp <= 0) { t.solid = false; t.visible = false; w.fx('dust', t.p, { size: 1.4 }); }
  }
  /** A flywheel that is up to speed keeps it for a while. All four at once, and the gallery behind the window has its light back. */
  private wheel(t: Thing) {
    const w = this.w, all = [0, 1, 2, 3].map((i) => w.thing('fly' + i)); t.data.run = 45; const n = all.filter((f) => f.data.run > 0).length; w.use('floor.on' + n, t.p);
    if (n === 4) this.once('wheels', this.stage < 6, () => { for (const f of all) f.data.run = 1e9; for (const id of EMERGENCY) w.lamp(id).on = true; w.power(1, 1.8, 2.5); w.use('machinery.start', t.p); w.use('lamp.on', w.lamp(EMERGENCY[0]).p); });
  }
  private pressT = 0;
  private toggle(k: string) { const w = this.w, l = w.lamp('old' + k); if (this.pressT > 0 || l.on) return; this.pressT = 0.8; l.on = true; w.use('switch', w.thing('sw' + k).p); }
  /** A light that somebody has to come and put out again. */
  private lure(id: string) {
    const w = this.w, l = w.lamp(id); if (this.pressT > 0 || l.on || this.stage > 5) return; this.pressT = 0.8; l.on = true; w.use(id === 'vend' ? 'vending' : id === 'slides' ? 'switch' : 'lamp.on', w.thing(id).p);
    if (id === 'vend') this.once('vend', true, () => { w.drop('shield', w.thing(id).p.clone().add(v3(0, 1.2, 1.6))); });
  }
  /** The projector goes on to the next picture by itself, and after a break where it stopped. */
  private reel = { i: 0, t: 2.8 };
  private slides(dt: number) {
    const w = this.w, l = w.lamp('slides'), r = this.reel; if (l.on && (r.t -= dt) <= 0) { r.i = (r.i + 1) % SLIDES; r.t = 2.8; w.use('switch', w.thing('slides').p); }
    for (let i = 0; i < SLIDES; i++) { const t = w.thing('slide' + i); t.visible = l.k > 0.05 && i === r.i && r.t < 2.55; t.glow = l.k; }
  }
  private openGate() { const d = this.w.door('pumps'); if (d.mode !== 'auto') { d.mode = 'auto'; this.w.use('unlock', d.c); } }
  /** Which floor of the station model lies at this height. */
  private level(y: number) { let k = 0; for (let i = 1; i < 5; i++) if (Math.abs(this.w.thing('floor' + i).p.y - y) < Math.abs(this.w.thing('floor' + k).p.y - y)) k = i; return k; }
  private floor(i: number, on: boolean) { const t = this.w.thing('floor' + i); if (on && !t.data.lit) this.w.use('floor.on' + i, t.p); t.data.lit = on; }
  /** After the sequence: the gate is up, and it is quiet. */
  private after() { const w = this.w; for (const id of LURES) w.lamp(id).on = false; w.mute('biscuit', true); w.thing('gate').data.open = 1; w.lamp('biscuit').on = true; w.lamp('lever').on = false; w.power(LOCK, 0.24, 0.05); w.thing('face').visible = w.thing('box').visible = true; w.goal('black.goal.alone'); this.to(6); }

  /** True once `now` has come and nobody is talking any more, so that no line arrives when its moment is over. Waits `max` seconds at most. */
  private due: Record<string, number> = {};
  private free(name: string, now: boolean, max = 14) { if (now) this.due[name] ??= this.t; const d = this.due[name]; return d !== undefined && (!this.w.talking || this.t - d > max); }

  step(dt: number) {
    const w = this.w, p = w.player.p, pl = w.player; this.pressT -= dt; this.things(dt);
    if (this.stage > 0) this.night.step(dt); if (!pl.alive) this.night.calm(); w.seen = this.stage > 0 && this.stage < 6 ? this.night.meter : 0;
    switch (this.stage) {
      case 0:
        w.goal('black.goal.wake'); this.once('wake', this.t > 0.6, () => { w.power(0, 0.75, 7); w.say('black.wake'); }); this.once('red', this.t > 3, () => { w.lamp('beaconH').on = true; });
        break;
      case 1:
        w.goal('black.goal.hide'); this.patrol(); if (w.zone === 0) w.lamp('old2').on = true;
        if (w.zone === 2) { this.to(2); w.saveCheck('pumps'); }
        break;
      case 2: {
        this.patrol();
        const guards = this.night.men.slice(1, 3), gate = w.door('pumps'), seesGate = p.dist(gate.c) < 62 && w.bvh.clear(p, v3(16, -14, -104));
        this.once('gate', seesGate || this.stageT > 25, () => w.goal('black.goal.lamps')); if (this.did('gate')) this.hintT += dt;
        if (gate.open < 0.2) { const free = guards.every((g) => !g.home || g.mode === 'blind'); if (free) this.openGate(); else if (!guards.some((g) => g.abroad)) gate.mode = 'locked'; } else gate.want = true;
        this.once('h1', this.hintT > 90, () => w.say('black.lamps.h1')); this.once('h2', this.hintT > 180, () => w.say('black.lamps.h2')); this.once('h3', this.hintT > 300, () => w.say('black.lamps.h3'));
        if (this.hintT > 300) for (const id of LAMPS) w.lamp(id).on = true;
        if (w.zone === 4) this.once('mess', this.near('mess'), () => { w.say('black.mess'); w.saveCheck(); });
        if (w.zone === 5) { this.openGate(); gate.want = true; this.to(3); w.saveCheck('lab'); w.goal('black.goal.lab'); }
        break;
      }
      case 3:
        if (w.zone === 4) this.once('mess', this.near('mess'), () => w.say('black.mess'));
        this.once('lab', this.free('lab', this.near('lab', 0.95)), () => { w.say('black.lab'); this.lines = this.stageT; }); if (this.did('lab')) { const t = this.stageT - this.lines; for (let i = 0; i < 5; i++) this.once('fl' + i, t > 0.8 + i * 1.7, () => this.floor(i, true)); this.once('model', t > 9.5 && (!w.talking || t > 30), () => { w.goal('black.goal.well'); w.door('shaft').mode = 'auto'; w.use('unlock', w.door('shaft').c); }); }
        if (w.zone === 6) { this.to(4); w.goal('black.goal.well'); w.saveCheck('well'); w.say('black.well'); }
        break;
      case 4:
        this.once('deep', p.y < -54 && !this.night.chased, () => w.saveCheck());
        if (w.zone === 7) { this.to(5); w.goal('black.goal.door'); w.saveCheck('lock'); const a = w.water('shaft'); a.speed = 0.5; a.to = -79; }
        break;
      case 5:
        this.once('door', this.free('door', this.near('lock')), () => { w.say('black.door'); this.lines = this.stageT; });
        if (this.did('door') && this.once('scene', this.stageT - this.lines > (w.talking === undefined ? 12.5 : 3) && (!w.talking || this.stageT - this.lines > 30), () => { pl.v.set(0, 0, 0); w.scene('black.biscuit'); this.quiet = this.stageT; })) break;
        // the sequence opens the gate itself. The time only counts where nobody shows it, in the tests
        if (this.did('scene') && (w.thing('gate').data.open || this.stageT > this.quiet + 0.4)) this.after();
        break;
      default: this.alone(dt);
    }
    void pl;
  }

  private patrol() { this.once('gallery', this.free('patrol', this.w.zone > 0 && !this.w.drone), () => this.w.say('black.patrol')); }

  /** Behind the door. Nobody comments, nobody helps. */
  private alone(dt: number) {
    const w = this.w, p = w.player.p, way = w.level.paths.way, f = w.flight, g = w.thing('gate');
    this.once('slow', p.z < -268, () => { w.flight = { ...f, speed: f.speed * 0.62, strafe: f.strafe * 0.62, boost: 1.15 }; });
    if (!this.fell && p.z < -276.5) { this.fell = true; g.data.open = 0; g.data.fall = 0; this.s = this.stageT; w.saveCheck('alone'); }
    if (this.fell) this.once('fork', (this.near('fork') || p.z < -296) && this.stageT - this.s > 1.5, () => w.say('black.alone1'));
    const c = way.closest(p); if (w.zone === 8 && c.d < 5) { this.once('carpet', c.s > way.len * 0.3, () => { w.say('black.alone2'); w.saveCheck(); }); this.once('light', c.s > way.len * 0.8, () => w.say('black.out')); }
    if (p.dist(w.level.exit!.c) < w.level.exit!.r) w.finish(); void dt;
  }

  /** Eleven thousand two hundred and four days without an accident. Until somebody comes in. */
  private days = { dayH: { n: 11204, at: 11204, left: 0, z: 0, in: 0 }, dayC: { n: 11204, at: 11204, left: 0, z: 4, in: 0 } };
  private count(dt: number) {
    const w = this.w; for (const [id, c] of Object.entries(this.days)) {
      if (w.zone === c.z && !w.drone) { c.in += dt; let whole = 0; for (const p of w.props.list) if (!p.gone && this.at(c.z, p.p)) whole++; if (c.left && whole < c.left && c.n) { c.n = 0; w.use('switch', w.thing(id + '2').p); if (this.did('mess')) this.once('told', c.z === 4, () => w.say('black.told')); else this.once('days', c.z === 0, () => w.say('black.days')); } c.left = whole; if (c.n && c.in > 40 && c.n < 11205) { c.n++; w.use('switch', w.thing(id + '2').p); } }
      // the drums run after the number, the last one fastest
      for (let i = 0; i < 5; i++) { const t = w.thing(id + i), goal = Math.floor(c.n / 10 ** (4 - i)), d = t.data; d.v ??= goal; const step = (goal - d.v) as number; if (Math.abs(step) > 1e-4) { const m = step % 10 || step; d.v = Math.abs(m) < 1e-3 ? goal : goal - m + m * Math.exp(-dt * (2 + i * 0.5)); } t.q.copy(Quat.axis(0, 1, 0, d.yaw as number)).mul(Quat.axis(1, 0, 0, ((d.v as number) % 10) * Math.PI * 0.2)); }
    }
  }
  private at(z: number, p: V3) { return z === 0 ? p.z > -26 : p.x < -8 && p.x > -30 && p.z < -113 && p.z > -131 && p.y < -14; }

  private things(dt: number) {
    this.count(dt);
    const w = this.w, t = w.time;
    if (this.sheetT >= 0) { this.sheetT += dt; const s = w.thing('sheet'), k = clamp(this.sheetT / 1.5, 0, 1); s.p.copy(w.level.start.p).add(v3(-3.4 * k, -2.4 * k * k, 2.2 * k)); s.scale = 1 - 0.35 * k; }
    for (const id of LAMPS) { const l = w.lamp(id), n = id.slice(3); w.thing(id).glow = l.k; w.thing('sw' + n).glow = l.on ? 1 : 0.35 + 0.2 * Math.sin(t * 3); if (w.touching(w.thing('sw' + n), 0.3) || w.touching(w.thing(id), 0.3)) this.toggle(n); }
    for (const id of LURES) { const l = w.lamp(id), t = w.thing(id); t.glow = Math.max(l.k, 0.07 + 0.05 * Math.sin(w.time * 3)); if (!l.on && w.touching(t, 0.25)) this.lure(id); }
    for (const id of EMERGENCY) { const t = w.thing(id), l = w.lamp(id); t.visible = l.k > 0.02; t.glow = l.k; }
    this.slides(dt); 
    // the gate slides open for a man on his way, too (doors only know the ship and the machines)
    const pg = w.door('pumps'); if (pg.mode !== 'locked' && pg.open < 0.98 && this.night.men.some((m) => m.abroad && m.p.dist(pg.c) < 9)) { if (pg.open === 0) w.ev.push({ t: 'door', p: pg.c, open: true }); pg.open = Math.min(0.99, pg.open + dt * 3.4); }
    for (let i = 0; i < 4; i++) { const f = w.thing('fly' + i), d = f.data; d.run = Math.max(0, (d.run ?? 0) - dt); d.push = Math.max(d.run > 0 ? 5 : 0, (d.push ?? 0) * (1 - damp(0.35, dt))); d.a = (d.a ?? i) + dt * ([1.5, 0.9, 0, 1.15][i] + d.push) * (i % 2 ? -1 : 1); f.q.copy(Quat.axis(1, 0, 0, d.a)); }
    for (let i = 0; i < 5; i++) { const f = w.thing('floor' + i), to = f.data.lit ? (i === 4 ? 0.65 + 0.35 * Math.sin(t * 4) : 1) : 0.06; f.glow += (to - f.glow) * damp(5, dt); }
    if (this.stage > 0 && w.touching(w.thing('glassbox'), 0.4)) this.floor(this.level(w.player.p.y), true);
    for (const x of w.things) if (x.id.startsWith('core')) x.q.copy(Quat.axis(0, 1, 0, t * 0.12 + x.p.x));
    this.gate(dt);
  }
  /** The vault gate and its lever. */
  private gate(dt: number, still = false) {
    const w = this.w;
    const g = w.thing('gate'), closed = w.level.things!.find((x) => x.id === 'gate')!.p.y;
    if (g.data.open) { if (!g.data.y && !still) w.use('gate.lift', g.p); g.data.y = Math.min(10.6, (g.data.y ?? 0) + dt * 2.4); if (g.data.y < 10.5) w.shake(0.06); } else if (g.data.y > 0) { g.data.fall = (g.data.fall ?? 0) + 26 * dt; g.data.y -= g.data.fall * dt; if (g.data.y <= 0) { g.data.y = 0; w.shake(0.8); w.use('gate.slam', g.p); w.fx('dust', v3(g.p.x, closed - 5, g.p.z), { size: 3 }); w.lamp('biscuit').on = false; } }
    g.p.y = closed + (g.data.y ?? 0); const lv = w.thing('lever'); lv.data.a = (lv.data.a ?? 0) + ((g.data.open ? 1 : 0) - (lv.data.a ?? 0)) * damp(5, dt); lv.q.copy(Quat.look(v3(-1, 0, 0))).mul(Quat.axis(1, 0, 0, -0.9 * lv.data.a)); void Y;
  }
  /** During a sequence only the gate moves. */
  still(dt: number) { this.gate(dt, true); }
}
