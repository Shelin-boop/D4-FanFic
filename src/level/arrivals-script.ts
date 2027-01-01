import { Quat, Rng, V3, sub, v3 } from '../core/math';
import type { Enemy } from '../sim/enemy';
import type { Prop } from '../sim/props';
import type { Shot, Thing } from '../sim/world';
import { BAR, GUEST } from './arrivals-atrium';
import { Carousel, Stand } from './arrivals-carousel';
import { BOARD } from './arrivals-dock';
import { ChapterScript } from './chapter';

/** Rows of the board above the way in: name, time, remark. The first one is the player. */
const row = (name: string, time: string, remark: string) => name.padEnd(12) + time.padEnd(6) + remark;
const NIGHT = [['FINK', '14:10'], ['OSEI', '14:10'], ['LINDQVIST', '15:35'], ['RIVERA', '16:20'], ['BRENNAN', '17:05']].map(([n, t]) => row(n, t, 'RESTING'));

/** turn the scanned animals so that the head points forward (to -z) and the back up */
const MANTA = Quat.axis(1, 0, 0, -Math.PI / 2), FISH = Quat.axis(0, 1, 0, Math.PI / 2);

/** Story, goals and hints of chapter 1. */
export class ArrivalsScript extends ChapterScript {
  private chuteT0 = 0; private puzzleT = 0; private quiet = 0; private wave = 0; private turns = ''; private seen = 0; private mixed = 0; private truce = 0; private said = 0; private shots0 = 0; private rows: string[] = [];

  /** The board changes while the ship comes closer: whoever was unexpected is welcome now, at the real time. */
  private board() {
    const w = this.w, s = w.screens[BOARD.id]; if (!s) return; const state = this.stage > 0 || (this.t > 2 && w.player.p.dist(BOARD.p) < 22) ? 2 : 1;
    if (state <= this.seen) return; const d = new Date(w.clock()), two = (n: number) => String(n).padStart(2, '0');
    this.rows = [state > 1 ? row('MARR', two(d.getHours()) + ':' + two(d.getMinutes()), 'WELCOME') : row('MARR', '--:--', 'UNEXPECTED'), ...NIGHT]; s.lines = this.rows; s.rev++; if (this.seen && w.zone === 0) w.use('flap', BOARD.p); this.seen = state;
  }
  /** A shot at the board mixes up the letters. It sorts itself again. */
  private mixUp(dt: number) {
    const w = this.w, s = w.screens[BOARD.id]; if (!s || w.zone !== 0 || !this.seen) return;
    if (this.mixed > 0) { if ((this.mixed -= dt) <= 0) { s.lines = this.rows; s.rev++; w.use('flap', BOARD.p); } return; }
    if (!w.ev.some((e) => e.t === 'impact' && Math.abs(e.p.x) < BOARD.w / 2 && Math.abs(e.p.y - BOARD.p.y) < BOARD.h / 2 && Math.abs(e.p.z - BOARD.p.z) < 0.6)) return;
    const R = new Rng(Math.floor(this.t * 120)); s.lines = this.rows.map((l) => l.replace(/[^ ]/g, () => 'ABCDEFGHIKLMNOPRSTUW0123456789'[R.int(30)])); s.rev++; this.mixed = 1.6; w.use('flap', BOARD.p);
  }
  /** What swims in front of the window of the dock: a manta on a wide round, a school that turns together. */
  private swim() {
    const w = this.w, t = this.t; if (w.zone !== 0) return;
    const ring = (c: V3, a: number, b: number, h: number, k: number) => v3(c.x + Math.cos(k) * a, c.y + Math.sin(k * 2 + 1) * h, c.z + Math.sin(k) * b);
    const put = (id: string, p: V3, n: V3, turn: Quat) => { const f = w.thing(id); f.p.copy(p); f.q = Quat.look(sub(n, p).norm()).mul(turn); };
    const m = v3(25, -0.5, 66), k = 2.6 + t * 0.085, bank = Math.sin(t * 0.9) * 0.12; put('manta', ring(m, 7, 15, 1.6, k), ring(m, 7, 15, 1.6, k + 0.02), Quat.axis(0, 0, 1, 0.3 + bank).mul(MANTA));
    const s = v3(19.5, -1.2, 58), o = v3(); for (let i = 0; i < 14; i++) {
      const j = 4.54 - t * 0.16 + (i % 7) * 0.045 + Math.sin(i * 2.3 + t * 0.7) * 0.01, wag = Math.sin(t * 7 + i * 1.7) * 0.12; o.set(Math.sin(i * 4.1) * 0.8, Math.cos(i * 2.7) * 0.8, 0);
      put('school' + i, ring(s, 4, 10.5, 1.1, j).add(o), ring(s, 4, 10.5, 1.1, j - 0.02).add(o), Quat.axis(0, 1, 0, wag).mul(FISH));
    }
  }
  /** The porters are polite: nobody shoots before the hotel has said hello, for 15 s at most. The first shot of the player ends it at once. */
  private greeting(dt: number) {
    if (!this.truce) return false; const w = this.w, first = w.stats.shots !== this.shots0; this.truce += dt;
    if (!this.said && (first || !w.talking || this.truce > 12)) { this.said = this.truce; w.say('arrivals.porters'); }
    if (first || this.truce > 15 || (this.said && this.truce > this.said + 5.4)) { this.truce = 0; w.say('arrivals.trunks'); return false; }
    for (const e of w.enemies) if (e.hp > 0) e.notice = 0; return true;
  }
  /** Small talk about things beside the way, only while nobody shoots. */
  private aside() {
    const w = this.w, p = w.player.p, calm = w.alive('atrium', 'atrium2') === 0; if (w.talking) return;
    this.once('window', w.zone === 0 && this.t > 12 && p.x > 3 && p.dist(v3(13, -1, 61)) < 12.5, () => w.say('arrivals.window'));
    this.once('bar', calm && this.did('w2') && p.dist(BAR) < 9.5, () => w.say('arrivals.bar'));
    this.once('room', calm && p.dist(GUEST) < 8.5 && p.y > GUEST.y - 1, () => w.say('arrivals.room'));
  }
  /** The two baggage carousels in the last hall, see arrivals-carousel.ts. */
  private belts: Carousel[] | null = null;
  get carousels() { return (this.belts ??= [0, 1].map((i) => new Carousel(this.w, i))); }
  private stand: Stand | null = null; get pieces() { return (this.stand ??= new Stand(this.w)); }
  private baggage(dt: number) {
    for (const c of this.carousels) c.step(dt); this.pieces.step(dt); const w = this.w, calm = !w.talking && !w.enemies.some((e) => e.hp > 0 && e.sees), sum = (k: 'lost' | 'struck') => this.carousels.reduce((a, c) => a + c[k], 0);
    // these answer "Please do not touch the luggage."
    const asked = this.stage > 5 || (this.stage === 5 && this.stageT > 14), gone = this.pieces.counted; if (gone > 1) this.fired.add('st1'); this.once('st1', calm && asked && gone === 1 && this.pieces.rest > 1.2, () => w.say('arrivals.stand')); this.once('st2', calm && asked && gone > 19, () => w.say('arrivals.stand.many'));
    this.once('ca1', calm && asked && this.carousels.some((c) => c.mode > 0), () => w.say('arrivals.carousel')); this.once('ca2', !w.talking && sum('lost') > 2, () => w.say('arrivals.carousel.fast')); this.once('ca3', !w.talking && sum('struck') > 0, () => w.say('arrivals.carousel.hit'));
  }
  broke(p: Prop) { for (const c of this.carousels) c.broke(p); }
  still(dt: number) { this.board(); this.swim(); for (const c of this.carousels) c.still(dt); this.pieces.step(dt); }

  target(): V3 | null {
    const w = this.w, L = w.level, R = L.rooms!;
    switch (this.stage) {
      case 0: return R.atrium.c;
      case 1: return this.foe() ?? R.atrium.c;
      case 2: return R.solarium.c;
      case 3: { const m = w.mirrors.find((x) => x.turn !== x.solution); return m ? m.c : L.puzzle!.target; }
      case 4: return R.hall.c;
      case 5: return this.foe() ?? L.registry!;
      case 6: return L.registry!;
      default: return L.exit!.c;
    }
  }
  aid() {
    if (this.stage !== 3) return null;
    // the way a player would do it: look at the first wrong mirror and shoot it
    const m = this.w.mirrors.find((x) => x.turn !== x.solution); if (!m) return { wait: true };
    return m.n.dist(m.normals[m.turn]) < 0.02 ? { shoot: m.c } : { shoot: m.c, wait: true };
  }
  jump(cp: string) {
    const w = this.w, n = ['atrium', 'chute', 'belt', 'solarium', 'duct', 'hall', 'boss', 'registry', 'lift'].indexOf(cp); if (n < 0) return;
    this.did('a') || this.fired.add('a');
    if (n >= 1) { w.door('chute').mode = 'auto'; w.door('chute').want = true; }
    if (n >= 3) this.staffPass = true;
    if (n >= 4) { w.solvePuzzle(); w.solved = true; for (const m of w.mirrors) { m.locked = true; m.n.copy(m.normals[m.turn]); } w.trace(); w.door('duct').want = true; }
    if (n >= 8) w.door('exit').mode = 'auto';
    this.to([1, 2, 2, 3, 4, 5, 5, 6, 7][n]);
    if (n === 0) w.spawnGroup('atrium'); if (n === 2) { this.fired.add('ch'); this.chuteT0 = w.time; } if (n === 3) w.spawnGroup('solarium');
    if (n === 5) { this.wave = 1; w.spawnGroup('hall'); } if (n === 6) { this.wave = 3; w.spawnGroup('boss', true); }
  }

  killed(e: Enemy) {
    const w = this.w, n = Object.values(w.stats.kills).reduce((a, b) => a + b, 0);
    this.once('k1', n === 1, () => w.say('arrivals.first'));
    this.once('kg', e.kind === 'gardener', () => w.say('arrivals.gardener'));
    this.once('kh', e.kind === 'head', () => w.say('arrivals.head'));
    this.once('k8', n === 8, () => w.say('arrivals.many'));
  }
  retreats() { this.once('ret', true, () => this.w.say('common.retreat')); }
  hit(t: Thing, s: Shot) {
    if (this.carousels.some((c) => c.hit(t, s))) return; if (t.id !== 'bell' || !s.mine) return; const w = this.w; w.stats.bell++; w.ev.push({ t: 'bell', p: t.p.clone() });
    this.once('bell', true, () => w.say('arrivals.bell')); this.once('bell5', w.stats.bell > 4, () => w.say('arrivals.bell2'));
  }

  step(dt: number) {
    const w = this.w, p = w.player.p, L = w.level, st = w.stats; w.padding = w.zone === 2 && w.diff.id !== 'norefunds' ? 0.5 : 1; this.board(); this.mixUp(dt); this.swim(); this.aside(); this.baggage(dt);
    switch (this.stage) {
      case 0:
        w.goal('arrivals.goal.dock'); this.once('a', this.t > 1, () => w.say('arrivals.dock'));
        if (this.near('atrium', 0.98) && w.zone === 1) { this.to(1); w.saveCheck('atrium'); w.spawnGroup('atrium'); this.truce = 1e-6; this.shots0 = st.shots; }
        break;
      case 1:
        if (this.greeting(dt)) break;
        w.goal('arrivals.goal.atrium');
        this.once('w2', this.stageT > 6 && w.alive('atrium') <= 1, () => { w.spawnGroup('atrium2', true); w.say('arrivals.staff'); });
        if (this.did('w2') && w.alive('atrium', 'atrium2') === 0) { this.to(2); w.saveCheck('chute'); w.door('chute').mode = 'auto'; w.door('chute').want = true; w.say('arrivals.chute'); }
        break;
      case 2:
        w.goal('arrivals.goal.chute');
        this.once('ch', w.zone === 2, () => { this.chuteT0 = w.time; w.saveCheck('belt'); w.say('arrivals.express'); });
        this.once('chh', st.bumps >= 4 && this.did('ch'), () => w.say('arrivals.bumps'));
        if (w.zone === 3 && p.dist(L.rooms!.solarium.c) < 23) {
          st.chute = w.time - this.chuteT0; this.to(3); w.saveCheck('solarium'); this.staffPass = true; w.spawnGroup('solarium');
          w.say(st.chute < 13 ? 'arrivals.fast' : 'arrivals.slow'); w.say('arrivals.solarium');
        }
        break;
      case 3: {
        w.goal(w.alive('solarium', 'solarium2') ? 'arrivals.goal.clear' : 'arrivals.goal.mirrors');
        const turns = w.mirrors.map((m) => m.turn).join(); if (turns !== this.turns) { this.turns = turns; this.quiet = 0; }
        const calm = w.alive('solarium') === 0; if (calm) { this.puzzleT += dt; this.quiet += dt; }
        this.once('pz', calm, () => w.say('arrivals.mirrors'));
        this.once('pa', w.mirrors[0].turn === w.mirrors[0].solution && calm, () => w.say('arrivals.mirrors.good'));
        const need = w.mirrors.find((m) => m.turn !== m.solution);
        this.once('h1', this.puzzleT > 90 && this.quiet > 12, () => w.say('arrivals.mirrors.h1'));
        this.once('h2', this.puzzleT > 180 && !!need, () => w.say('arrivals.mirrors.h2' + { gold: 'a', aqua: 'b', coral: 'c' }[need!.tint]));
        this.once('h3', this.puzzleT > 300 && !w.solved, () => { w.say('arrivals.mirrors.h3'); w.solvePuzzle(); });
        if (w.solved) { this.to(4); w.saveCheck('duct'); w.say('arrivals.open'); w.spawnGroup('solarium2', true); }
        break;
      }
      case 4:
        w.goal('arrivals.goal.duct');
        this.once('d', w.zone === 5, () => { w.saveCheck(); w.spawnGroup('duct'); w.say('arrivals.duct'); });
        if (w.zone === 6 && p.z < -252) { this.to(5); this.wave = 1; w.saveCheck('hall'); w.spawnGroup('hall'); w.say('arrivals.hall'); }
        break;
      case 5: {
        w.goal('arrivals.goal.hall'); const left = w.alive('hall', 'hall2', 'boss');
        if (this.wave === 1 && left <= 1 && this.stageT > 5) { this.wave = 2; w.spawnGroup('hall2', true); w.say('arrivals.belts'); }
        else if (this.wave === 2 && left === 0) { this.wave = 3; w.saveCheck('boss'); w.spawnGroup('boss', true); w.say('arrivals.boss'); }
        else if (this.wave === 3 && left === 0) { this.to(6); w.saveCheck('registry'); w.say('arrivals.quiet'); }
        break;
      }
      case 6:
        w.goal('arrivals.goal.registry');
        if (p.dist(L.registry!) < 7) { this.to(7); w.saveCheck('lift'); w.door('exit').mode = 'auto'; w.ev.push({ t: 'solved', p: L.registry! }); w.say('arrivals.registry'); w.say('arrivals.leave'); }
        break;
      case 7:
        w.goal('arrivals.goal.lift'); if (p.dist(L.exit!.c) < L.exit!.r) w.finish();
        break;
    }
  }
}
