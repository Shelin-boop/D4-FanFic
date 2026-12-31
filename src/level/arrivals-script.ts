import type { V3 } from '../core/math';
import type { Enemy } from '../sim/enemy';
import type { Shot, Thing } from '../sim/world';
import { ChapterScript } from './chapter';

/** Story, goals and hints of chapter 1. */
export class ArrivalsScript extends ChapterScript {
  private chuteT0 = 0; private puzzleT = 0; private quiet = 0; private wave = 0; private turns = '';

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
    if (t.id !== 'bell' || !s.mine) return; const w = this.w; w.stats.bell++; w.ev.push({ t: 'bell', p: t.p.clone() });
    this.once('bell', true, () => w.say('arrivals.bell')); this.once('bell5', w.stats.bell > 4, () => w.say('arrivals.bell2'));
  }

  step(dt: number) {
    const w = this.w, p = w.player.p, L = w.level, st = w.stats;
    switch (this.stage) {
      case 0:
        w.goal('arrivals.goal.dock'); this.once('a', this.t > 1, () => w.say('arrivals.dock'));
        if (this.near('atrium', 0.98) && w.zone === 1) { this.to(1); w.saveCheck('atrium'); w.spawnGroup('atrium'); w.say('arrivals.porters'); w.say('arrivals.trunks'); }
        break;
      case 1:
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
