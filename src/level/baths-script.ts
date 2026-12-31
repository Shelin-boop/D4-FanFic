import { Quat, Rng, V3, clamp, damp, sub, v3 } from '../core/math';
import type { Enemy } from '../sim/enemy';
import type { Prop } from '../sim/props';
import type { Shot, Thing, World } from '../sim/world';
import { ChapterScript } from './chapter';
import { CISTERN_WATER, HALL_WATER, TUBES, TUBE_GOAL, TUBE_START, TUBE_Y, VALVES, WELL_E, WELL_N, ZONE } from './baths-rooms';

const FULL = 4;
/** stages of the chapter */
const enum S { enter, first, steam, cistern, second, aquarium, tower, third, night, gate }

/** Story and rules of chapter 5. One rule runs through all of it: water lifts what floats, and floats open doors. */
export class BathsScript extends ChapterScript {
  /** measures of water in the three glass columns, and the height shown right now */
  level: number[] = [...TUBE_START]; private shown = TUBE_START.map((k) => TUBE_Y[k] as number); private busy = 0; private tried = 0; private quiet = 0; private puzzleT = 0; solved = false; private okT = 0;
  private spin = [0, 0, 0]; private rng = new Rng(55); private n = v3(); private tick2 = 0; private under = 0; private wet = false; private splashT = 0; private crushT = 0;
  goals = 0; private ballOut = 0; private relax = 0; private bell = new Set<string>(); private floats: Thing[] = []; private fish: Thing[] = [];
  private boss: Enemy | null = null; private bossT = 0;

  constructor(w: World) {
    super(w); this.floats = w.things.filter((t) => t.data.float); this.fish = w.things.filter((t) => t.data.swim);
    for (const t of this.floats) t.data.v = v3(); this.swim(0); this.columns(1); this.buoys(1 / 30, true);
  }

  /* -------------------------------------------------- where to go */
  target(): V3 | null {
    const w = this.w, L = w.level, R = L.rooms!, foe = (...g: string[]) => (w.alive(...g) ? this.foe() : null);
    switch (this.stage) {
      case S.enter: return v3(0, 7, 36);
      case S.first: return foe('first') ?? R.steam.c;
      case S.steam: return w.zone === ZONE.vent ? v3(-113, 3, -2) : (foe('steam') ?? v3(-113, 3, -2));
      case S.cistern: return !this.solved ? v3(-113, 3.5, -3) : w.zone === ZONE.overflow ? v3(-18, 15, 24) : v3(-112, 5, 41);
      case S.second: return foe('second') ?? (w.door('aquarium').want ? v3(80, 11, -26.5) : v3(18, 6, -18));
      case S.aquarium: return R.tower.c;
      case S.tower: if (w.zone === ZONE.tower && w.alive('tower')) { const f = this.foe(); if (f) return f; } return w.zone === ZONE.slide ? this.down() : this.did('go') && w.zone === ZONE.bath ? v3(4, 9, 22) : w.player.p.y < 51 ? v3(130, 53, -22) : v3(130, 54, -8);
      case S.third: return v3(0, 9, 4);
      case S.night: return this.boss && this.boss.hp > 0 ? this.boss.p : foe('night') ?? v3(0, 12, -20);
      default: return w.door('gate').want ? L.exit!.c : v3(0, 14, -38);
    }
  }
  /** a point a few meters further down the slide: the short way back through the aquarium is not the way */
  private down() {
    const P = this.w.level.paths.slide, p = this.w.player.p; let k = 0, d = 1e9;
    P.pts.forEach((q, i) => { const l = q.dist(p); if (l < d) { d = l; k = i; } });
    return P.pts[Math.min(P.pts.length - 1, k + 7)];
  }
  aid() {
    if (this.stage !== S.cistern || this.solved) return null;
    const i = this.next(); return i < 0 ? { wait: true } : { shoot: this.w.thing('valve' + i).p, wait: this.busy > 0 };
  }

  /* -------------------------------------------------- story */
  /** Everything that has already happened when the game goes on from a checkpoint. */
  jump(name: string) {
    const w = this.w, k = ({ hall: S.first, steam: S.steam, cistern: S.cistern, second: S.second, aquarium: S.aquarium, tower: S.tower, third: S.third, gate: S.gate } as Record<string, S>)[name]; if (k === undefined) return;
    this.to(k); const hall = w.water('hall'), fill = (y: number) => { hall.y = hall.to = y; };
    if (k > S.enter) this.fired.add('in'); if (k > S.cistern) { this.level = [...TUBE_GOAL]; this.shown = this.level.map((l) => TUBE_Y[l]); this.solve(true); }
    if (k === S.first) w.spawnGroup('first'); if (k === S.steam) w.spawnGroup('steam'); if (k === S.second) { this.fired.add('second'); fill(0.4); hall.to = HALL_WATER[1]; hall.speed = 0.04; w.spawnGroup('second'); }
    if (k > S.second) { this.open('aquarium', true); fill(HALL_WATER[2]); } if (k === S.gate) { fill(HALL_WATER[3]); this.night(true); this.fired.add('gone'); }
    this.buoys(1 / 30, true);
  }

  step(dt: number) {
    const w = this.w, p = w.player.p, z = w.zone, hall = w.water('hall');
    switch (this.stage) {
      case S.enter:
        this.once('intro', true, () => w.scene('baths.intro')); w.goal('baths.goal.in'); this.once('change', this.t > 0.5, () => w.spawnGroup('change'));
        if (z === ZONE.bath) { this.to(S.first); w.saveCheck('hall'); w.say('baths.in'); w.spawnGroup('first'); }
        break;
      case S.first:
        w.goal(this.did('guard') && w.alive('first') ? 'baths.goal.guard' : 'baths.goal.in');
        // no running: said as soon as somebody runs
        this.once('guard', this.stageT > 14 || (this.stageT > 3 && w.player.boosting) || (this.stageT > 5 && w.enemies.some((e) => e.kind === 'lifeguard' && e.mode === 'fight')), () => w.say('baths.guard'));
        if ((z === ZONE.steam && p.x < -47) || z === ZONE.cistern) { this.to(S.steam); w.saveCheck('steam'); w.spawnGroup('steam'); w.say('baths.steam'); }
        break;
      case S.steam:
        w.goal('baths.goal.in');
        if (z === ZONE.cistern && p.x < -86 && p.z > -13) { this.to(S.cistern); w.saveCheck('cistern'); }
        break;
      case S.cistern: {
        w.goal(this.solved ? 'baths.goal.second' : 'baths.goal.valves');
        const calm = w.alive('steam') === 0 || this.stageT > 8;
        if (!this.solved && calm) {
          this.puzzleT += dt; this.quiet += dt;
          this.once('v', this.puzzleT > 1.2, () => w.say('baths.valves'));
          this.once('h1', this.puzzleT > 90 && this.quiet > 8, () => w.say('baths.valves.h1')); this.once('h2', this.puzzleT > 180 && this.quiet > 8, () => w.say('baths.valves.h2'));
          this.once('h3', this.puzzleT > 300, () => { w.say('baths.valves.h3'); this.level = [...TUBE_GOAL]; this.busy = 1.2; });
        }
        // the door that opens lets somebody in as well
        this.once('drain', this.solved && this.sinceSolved > 2.5, () => w.spawnGroup('drain', true)); if (this.solved) this.sinceSolved += dt;
        if (z === ZONE.bath) {
          this.to(S.second); w.saveCheck('second'); w.say('baths.second'); w.spawnGroup('second'); hall.y = Math.max(hall.y, 0.4); hall.to = HALL_WATER[1]; hall.speed = 0.045;
        }
        break;
      }
      case S.second:
        w.goal('baths.goal.second');
        this.once('sign', this.stageT > 9 && hall.y > 1, () => w.say('baths.sign'));
        this.once('fe', hall.y >= HALL_WATER[1] - 0.01, () => { this.open('aquarium'); this.ring(WELL_E); });
        this.once('float', this.did('fe') && this.stageT > 14 && w.alive('second') < 2, () => w.say('baths.float'));
        if (z === ZONE.aquarium && p.x > 47) { this.to(S.aquarium); w.saveCheck('aquarium'); w.say('baths.aquarium'); hall.speed = 5; hall.to = HALL_WATER[2]; for (const e of w.enemies) if (e.group === 'second') e.hp = 0; }
        break;
      case S.aquarium:
        w.goal('baths.goal.slide');
        if (z === ZONE.tower && p.x > 119) { this.to(S.tower); w.saveCheck('tower'); w.spawnGroup('tower'); }
        break;
      case S.tower:
        w.goal('baths.goal.slide'); this.once('slide', this.stageT > 1 && (p.y > 40 || this.stageT > 25), () => w.say('baths.slide'));
        this.once('go', z === ZONE.slide, () => { w.use('slide', p); });
        if (this.did('go') && z === ZONE.bath) { this.to(S.third); w.shake(0.5); this.splash(p, 2.2); }
        break;
      case S.third:
        w.goal('baths.goal.out'); this.once('third', this.stageT > 1.2, () => { w.saveCheck('third'); w.say('baths.third'); });
        if (this.stageT > 15) this.night();
        break;
      case S.night: {
        w.goal('baths.goal.night'); this.bossT += dt; const b = this.boss;
        this.once('help', !!b && b.hp < b.max * 0.7, () => w.spawnGroup('night', true));
        if (this.bossT > 400 && b && b.hp > 0) b.hp = Math.min(b.hp, b.max * 0.56);
        break;
      }
      case S.gate:
        w.goal('baths.goal.out');
        this.once('water', this.stageT > 5, () => { hall.to = HALL_WATER[3]; hall.speed = 0.3; });
        this.once('fg', hall.y >= HALL_WATER[3] - 0.01, () => { this.open('gate'); this.ring(WELL_N); w.saveCheck('gate'); w.power(ZONE.bath, 0.45, 5); });
        this.once('out', (this.did('fg') && p.dist(v3(0, 15, -60)) < 13) || z === ZONE.exit, () => w.say('baths.out'));
        if (p.dist(w.level.exit!.c) < w.level.exit!.r) w.finish();
        break;
    }
    { const c = w.water('change'); c.y = c.to = hall.y; }
    // machines in the great hall stay above the water
    if (this.tick2 % 30 === 0 && z === ZONE.bath) for (const e of w.enemies) if (e.hp > 0 && e.spec) (e.spec as { floor?: number }).floor = Math.abs(e.p.x) < 27 && Math.abs(e.p.z) < 60 ? hall.y + 2 : undefined;
    this.columns(dt); this.depth(dt); this.extras(dt);
    if (++this.tick2 % 4 === 0) { if (z === ZONE.bath || z === ZONE.change || this.t < 1) { this.buoys(dt * 4); this.raft(dt * 4); } if (z === ZONE.aquarium || z === ZONE.quiet || z === ZONE.tower) this.swim(this.t); }
  }

  /** The lights go to night: only the lamps under water and on the gallery stay on. */
  private night(quick = false) {
    const w = this.w; w.power(ZONE.bath, 0.16, quick ? 0.1 : 4); w.sunlight(0, quick ? 0.1 : 4); for (const l of w.lamps) if (l.id.startsWith('night')) l.on = true;
    if (quick) { w.dim[ZONE.bath].v = 0.16; w.sun.v = 0; return; } this.to(S.night); w.say('baths.night'); w.use('lights-off', v3(0, 25, 0)); w.spawnGroup('manager', true); this.boss = w.enemies.find((e) => e.kind === 'manager') ?? null;
  }
  /** The Night Manager has had enough. The upper gate lets it out and closes behind it. */
  leaves(e: Enemy) { if (e.kind !== 'manager') return; const d = this.w.door('gate'); d.want = true; d.open = Math.max(d.open, 0.52); }
  left(e: Enemy) { if (e.kind !== 'manager') return; this.once('gone', true, () => { this.w.door('gate').want = false; this.w.say('baths.nightgone'); this.to(S.gate); }); }
  killed(e: Enemy) { this.left(e); }

  /** A float pulls a door open. It counts for the door log like a door the player opens. */
  private open(id: string, quick = false) {
    const w = this.w, d = w.door(id); d.want = true; if (quick) { d.open = 1; return; }
    d.logged = true; w.campaign.doors.push({ chapter: w.chapter.id, id, name: d.name, time: w.campaign.time + w.time, clock: w.clock() });
  }
  private ring(p: V3) { const w = this.w, q = v3(p.x, 8, p.z); w.use('float-bell', q); w.fx('sparks', q, { d: v3(0, -1, 0), size: 0.7 }); w.ev.push({ t: 'solved', p: q }); }

  /* -------------------------------------------------- puzzle */
  /** Sends one measure from column i to the next one. */
  pump(i: number) {
    const j = (i + 1) % 3, w = this.w, v = VALVES[i]; this.quiet = 0; if (this.solved) return;
    if (this.level[i] === 0 || this.level[j] === FULL) { this.spin[i] = -0.25; w.use('valve-stuck', v); return; }
    this.level[i]--; this.level[j]++; this.busy = 1; this.tried++; this.spin[i] = 2.4; w.use('valve', v); w.use('water-flows', TUBES[j]);
    const right = this.level.filter((l, k) => l === TUBE_GOAL[k]).length; this.once('good', right === 2 && this.tried > 1, () => w.say('baths.valves.good'));
  }
  /** First wheel of a shortest way to the answer, -1 when it is solved. */
  next() {
    const key = (l: number[]) => l.join(), goal = TUBE_GOAL.join(), open: { l: number[]; first: number }[] = [{ l: this.level, first: -1 }], seen = new Set([key(this.level)]);
    for (const c of open) { if (key(c.l) === goal) return c.first; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (!c.l[i] || c.l[j] === FULL) continue; const l = [...c.l]; l[i]--; l[j]++; if (!seen.has(key(l))) { seen.add(key(l)); open.push({ l, first: c.first < 0 ? i : c.first }); } } }
    return -1;
  }
  private solve(quick = false) {
    const w = this.w; this.solved = true; const c = w.water('cistern'); if (quick) { c.y = c.to = CISTERN_WATER[1]; w.door('overflow').want = true; w.door('overflow').open = 1; return; }
    this.open('overflow'); c.to = CISTERN_WATER[1]; c.speed = 0.9; const h = w.water('hall'); h.to = 0.4; h.speed = 0.12; w.ev.push({ t: 'solved', p: TUBES[1] }); w.use('drain', v3(-113, 0, 26)); w.shake(0.3); w.saveCheck('cistern'); w.saveCheck();
  }
  private columns(dt: number) {
    const w = this.w; this.busy = Math.max(0, this.busy - dt); let all = true;
    for (let i = 0; i < 3; i++) {
      const to = TUBE_Y[this.level[i]], d = to - this.shown[i], m = 1.8 * dt; this.shown[i] = Math.abs(d) <= m ? to : this.shown[i] + Math.sign(d) * m; if (Math.abs(d) > 0.02) all = false;
      const y = this.shown[i], ok = this.level[i] === TUBE_GOAL[i] && Math.abs(d) < 0.1; w.thing('fill' + i).p.y = y - 7.2;
      const f = w.thing('float' + i); f.p.y = y + 0.05 + Math.sin(this.t * 1.7 + i * 2) * 0.04; w.thing('mark' + i).glow = ok ? 1 : 0.25 + 0.1 * Math.sin(this.t * 3);
      const bolt = w.thing('bolt' + i); bolt.data.k = (bolt.data.k ?? 0) + ((ok || this.solved ? 1 : 0) - (bolt.data.k ?? 0)) * damp(5, dt); bolt.p.x = bolt.data.x + bolt.data.k * 7.4; if (ok !== !!bolt.data.ok) { bolt.data.ok = ok; if (this.stage === S.cistern) w.use(ok ? 'bolt-open' : 'bolt-shut', bolt.p); }
      const v = w.thing('valve' + i); if (Math.abs(this.spin[i]) > 1e-3) { const s = this.spin[i] * damp(3, dt); this.spin[i] -= s; v.data.a = (v.data.a ?? 0) + s * 2; v.q = (v.data.q as Quat).clone().mul(Quat.axis(0, 0, 1, v.data.a)); }
    }
    if (!this.solved && all && this.level.every((l, k) => l === TUBE_GOAL[k])) { this.okT += dt; if (this.okT > 0.8) this.solve(); } else this.okT = 0;
  }

  /* -------------------------------------------------- water */
  private splash(p: V3, size: number) { const w = this.w, y = this.surface(p); w.fx('splash', v3(p.x, y, p.z), { size }); w.use('splash', p); }
  private surface(p: V3) { const w = this.w; for (const a of w.waters) if (Math.abs(p.x - a.box.c.x) < a.box.h.x && Math.abs(p.z - a.box.c.z) < a.box.h.z) return a.y; return -1e9; }
  /** Deep water presses on the hull and slows the ship down. */
  private depth(dt: number) {
    const w = this.w, pl = w.player, z = w.zone, on = z === ZONE.bath || z === ZONE.change || z === ZONE.cistern, d = on ? w.depth(pl.p) : 0; this.under = d; this.splashT -= dt;
    if ((d > 0) !== this.wet) { this.wet = d > 0; if (this.splashT <= 0 && pl.v.len() + pl.push.len() > 5) { this.splash(pl.p, clamp((pl.v.len() + pl.push.len()) / 14, 0.6, 2)); this.splashT = 0.35; } }
    if (d > 0) { const k = 1 - Math.min(1.6, d) * 0.55 * dt; pl.v.mul(k); pl.push.mul(1 - 1.2 * dt); }
    if (d > 3 && pl.alive) { this.crushT += dt * (0.5 + d * 0.16); if (this.crushT > 1) { this.crushT = 0; w.hurt(2, v3(0, 1, 0), true); w.use('hull-creak', pl.p); } } else this.crushT = 0;
    // shots that go through the surface
    if (on && this.splashT <= 0) for (const s of w.shots) { if (s.stuck) continue; const y = this.surface(s.p), a = s.p.y - y, m = s.d.y * s.speed * dt; if (a !== 0 && (a > 0) !== (a - m > 0)) { w.fx('splash', v3(s.p.x, y, s.p.z), { size: s.kind === 'hound' ? 1.4 : 0.5 }); this.splashT = 0.05; break; } }
  }

  /** Everything that floats in the great hall. It lies on the floor until the water reaches it. */
  private buoys(dt: number, now = false) {
    const w = this.w, y = w.water('hall').y, pl = w.player;
    for (const t of this.floats) {
      const d = t.data, v = d.v as V3, r = d.r as number;
      if (d.float === 'rail') { t.p.y = Math.max(d.rest, Math.min(d.top, y + 0.35)); continue; }
      if (d.float === 'goal') { t.p.y = Math.max(0, y); continue; }
      const floor = Math.abs(t.p.x) < 11 && Math.abs(t.p.z) < 34 ? -7 : 0, line = y + d.sit, up = t.p.y - r < y;
      if (d.float === 'ball') {
        v.y += (up ? clamp((line - t.p.y) * 14, -9, 22) - v.y * 2.2 : -9) * dt; if (up) { v.x *= 1 - 0.55 * dt; v.z *= 1 - 0.55 * dt; }
      } else {
        // furniture: rests, then drifts slowly
        if (now) { t.p.y = Math.max(floor + d.rest, line); continue; }
        if (line <= floor + d.rest) { t.p.y = floor + d.rest; v.mul(0); continue; }
        const phase = d.phase as number; v.x += Math.sin(this.t * 0.23 + phase) * 0.12 * dt; v.z += Math.cos(this.t * 0.19 + phase * 2) * 0.12 * dt; v.x *= 1 - 0.5 * dt; v.z *= 1 - 0.5 * dt; v.y = (line + Math.sin(this.t * 1.3 + phase) * 0.05 - t.p.y) * 2.5;
        d.yaw += (d.turn ?? 0) * dt; d.turn = (d.turn ?? 0) * (1 - 0.4 * dt) + Math.sin(this.t * 0.17 + phase) * 0.02 * dt; t.q = Quat.axis(0, 1, 0, d.yaw).mul(Quat.axis(1, 0, 0, Math.sin(this.t * 1.1 + phase) * 0.05));
      }
      if (now) continue;
      t.p.addS(v, dt);
      if (v.len2() > 0.0025) { const n = this.n; if (w.bvh.pushOut(t.p, r, n)) { const k = v.dot(n); if (k < 0) { v.addS(n, -k * (d.float === 'ball' ? 1.72 : 1.3)); if (k < -5 && d.float === 'ball') w.use('ball', t.p); } } }
      const to = sub(t.p, pl.p), l = to.len(), m = r + w.flight.radius + 0.1; if (l < m && pl.alive) { to.mul(1 / (l || 1)); const k = Math.max(3, pl.v.dot(to)) * (d.float === 'ball' ? 1.35 : 0.8); if (v.dot(to) < k) v.addS(to, k - v.dot(to)); t.p.addS(to, m - l); d.turn = (d.turn ?? 0) + (this.rng.next() - 0.5) * 0.6; }
      if (d.float === 'ball') { t.q = Quat.axis(v.z / (v.len() || 1), 0, -v.x / (v.len() || 1), (Math.hypot(v.x, v.z) * dt) / r).mul(t.q).norm(); this.polo(t, v, y, dt); }
    }
  }
  private sinceSolved = 0;
  private rafts: Prop[] | null = null; private raftT = 0;
  /** Small wooden and plastic things on the floor of the hall start to swim when the water reaches them. */
  private raft(dt: number) {
    const w = this.w; if ((this.raftT -= dt) > 0) return; this.raftT = 0.15;
    this.rafts ??= w.props.list.filter((p) => !p.fixed && p.mass < 60 && ['wood', 'plastic', 'leather'].includes(p.kind.what) && Math.abs(p.p.x) < 27 && Math.abs(p.p.z) < 48 && p.p.y > -1 && p.p.y < 6);
    let n = 0; for (const p of this.rafts) if (!p.awake && !p.gone && n < 2 && w.depth(p.c) > 0.12) { w.props.wake(p); n++; }
  }
  /** Water polo: the ball between the posts counts, no matter who asks. */
  private polo(t: Thing, v: V3, y: number, dt: number) {
    const w = this.w, y0 = Math.max(0, y);
    if (this.ballOut > 0) { this.ballOut -= dt; if (this.ballOut <= 0) { t.p.set(0, y0 + 9, -4); v.set(0, 0, 0); } return; }
    if (Math.abs(t.p.z) > 31.6 && Math.abs(t.p.z) < 34 && Math.abs(t.p.x) < 3.4 && t.p.y < y0 + 3.6) {
      this.ballOut = 1.6; this.goals++; w.fx('confetti', v3(t.p.x, y0 + 3, t.p.z), { size: 1.5 }); w.use('goal', t.p);
      for (let i = 0; i < 6; i++) w.thing('digit' + i).visible = i === Math.min(5, this.goals);
      if (this.goals === 5) { w.say('baths.goal5'); for (const k of ['shield', 'hound', 'ammo'] as const) w.drop(k, v3(0, y0 + 5, -4)); } else this.once('goal', true, () => w.say('baths.goal'));
    }
  }

  /** Fish go around the glass tunnel on their own tracks. */
  private swim(t: number) {
    for (const f of this.fish) {
      const d = f.data.swim as { a: number; b: number; y: number; h: number; s: number; o: number; c: V3; w: number; off: V3 }, at = (k: number) => { const c = Math.cos(k); return v3(d.c.x + c * d.a + d.off.x, d.y + d.h * (c * c) + Math.sin(k * 3 + d.o) * d.w + d.off.y, d.c.z + Math.sin(k) * d.b + d.off.z); };
      const k = d.o + t * d.s, p = at(k), q = at(k + Math.sign(d.s) * 0.02), dir = sub(q, p).norm(); f.p.copy(p); const wag = Math.sin(t * (6 / f.scale) + d.o * 9) * 0.07;
      f.q = Quat.look(dir).mul(Quat.axis(0, 1, 0, Math.PI / 2 + wag)); if (f.data.flat) f.q.mul(Quat.axis(1, 0, 0, Math.PI / 2 + Math.sin(t * 0.7 + d.o) * 0.16)); // their heads are at +x, the manta lies flat
    }
  }

  private extras(dt: number) {
    const w = this.w, pl = w.player, p = pl.p; if (w.zone !== ZONE.quiet) { this.relax = 0; return; }
    this.once('quiet', p.x > 36, () => w.say('baths.quiet'));
    // the massage still takes place
    const bed = w.thing('massage'), near = p.dist(bed.p) < 5.5 && pl.v.len() < 5; this.relax = clamp(this.relax + (near ? dt : -dt) * 0.8, 0, 1);
    for (const s of [0, 1]) { const a = w.thing('roller' + s), k = this.relax; a.p.y = bed.p.y + 6.2 - k * 2.4 + Math.sin(this.t * 3 + s * 3) * 0.25 * k; a.p.x = bed.p.x + Math.sin(this.t * 1.7 + s * 3.1) * 1.4 * k; a.q = Quat.axis(0, 0, 1, -a.p.x * 2); }
    if (this.relax > 0.9 && pl.shield < 100) { pl.shield = Math.min(100, pl.shield + 14 * dt); this.once('massage', true, () => { w.say('baths.massage'); w.use('massage', bed.p); }); }
  }

  hit(t: Thing, s: Shot) {
    if (!s.mine) return; const k = { cutter: 2.2, gauss: 6.5, hound: 13, flare: 0.5 }[s.kind as string] ?? 1, d = t.data;
    if (t.id.startsWith('valve') && s.kind !== 'flare') { if (this.stage === S.cistern && this.busy <= 0.35) this.pump(Number(t.id[5])); return; }
    if (d.float && d.v) { const v = d.v as V3; v.addS(s.d, k * (d.float === 'ball' ? 1 : 0.55)); if (d.float === 'ball') v.y += k * 0.25; d.turn = (d.turn ?? 0) + (this.rng.next() - 0.5) * k * 0.5; }
    if (t.id === 'duck') { this.w.use('duck', t.p); this.once('duck', true, () => this.w.say('baths.duck')); }
    if (t.id === 'grille' && t.hp <= 0 && t.visible) { t.visible = false; t.solid = false; this.w.fx('shatter', t.p, { size: 1.5 }); }
  }
}
void CISTERN_WATER;
