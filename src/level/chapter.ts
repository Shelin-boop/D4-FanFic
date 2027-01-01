import type { V3 } from '../core/math';
import type { Enemy } from '../sim/enemy';
import type { Shot, Thing, World } from '../sim/world';
import type { ChapterId, LevelDef } from './types';

export interface Chapter {
  id: ChapterId; no: number; title: string; place: string;
  /** Rooms. No Math.random here, use Rng(seed): the baked light belongs to exactly this geometry. */
  build(): LevelDef;
  script(w: World): ChapterScript;
}

/** shoot: at this point. go: fly there, straight. wait: stay, or only look at `shoot`. boost: hurry. hook: press the key of the tow line. gun: with this weapon.
 * calm: fly on and don't start fights. */
export interface Aid { shoot?: V3; go?: V3; wait?: boolean; boost?: boolean; hook?: boolean; gun?: 'cutter' | 'gauss'; calm?: boolean }

/** Story flow and own rules of one chapter. step() runs 120 times per second. */
export abstract class ChapterScript {
  stage = 0;
  /** seconds since the start of the chapter, and since the last to() */
  t = 0; stageT = 0;
  /** doors marked as staff doors open for the player */ staffPass = false;
  protected fired = new Set<string>();
  constructor(protected w: World) {}

  /** Called by the world. Own rules go into step(). */
  tick(dt: number) { this.t += dt; this.stageT += dt; this.remarks(); this.step(dt); }
  /** Small talk that fits every chapter. */
  protected remarks() {
    const w = this.w, st = w.stats, pl = w.player;
    if (pl.shield > 60) this.fired.delete('low'); this.once('low', pl.alive && pl.shield < 25, () => w.say('common.low'));
    this.once('dead' + st.deaths, st.deaths > 0 && st.deaths !== 4 && pl.alive, () => { const c = w.campaign.facts; w.say(c.crashed ? 'common.again' : 'common.again.first'); c.crashed = 1; }); this.once('deaths', st.deaths > 3 && pl.alive, () => w.say('common.easier'));
    this.once('gauss', w.chapter.no === 1 && st.gauss > 40, () => w.say('common.gauss'));
  }
  abstract step(dt: number): void;
  /** Where Biscuit's crumbs lead and the computer pilot flies. */
  abstract target(): V3 | null;
  /** The world is new, bring it to this checkpoint: stage, doors, puzzles, water. The position is restored by the saved game. */
  jump(checkpoint: string): void { void checkpoint; }
  /** Runs instead of step() while a sequence plays: only movement of objects, no rules and no lines. */
  still(dt: number): void { void dt; }
  /** What the computer pilot has to do for a puzzle. */
  aid(): Aid | null { return null; }
  killed(e: Enemy): void { void e; }
  retreats(e: Enemy): void { void e; }
  /** A machine with `leaves` gives up (first call) and is gone (second call). */
  leaves(e: Enemy): void { void e; }
  left(e: Enemy): void { void e; }
  /** The Night Manager has lost a third of its strength (1), two thirds (2). */
  phase(e: Enemy, n: number): void { void e; void n; }
  /** The Night Manager protects itself against another weapon from now on. */
  shifted(e: Enemy, weapon: 'cutter' | 'gauss' | 'hound'): void { void e; void weapon; }
  /** Guards have calmed down because the ship left their door: a fight avoided. Once per group. */
  past(group: string): void { void group; }
  hit(t: Thing, s: Shot): void { void t; void s; }
  broke(p: { id?: string; m: string; p: V3 }): void { void p; }
  /** The tow line was hooked to the load or to a fixed point, and the load bumped into something at p. */
  towed(id: string): void { void id; }
  loadHit(speed: number, p: V3): void { void speed; void p; }
  /** What the small screen in the corner shows, for example the load on the line. */
  monitor(): { p: V3; look: V3; up?: V3; fov?: number; label: string } | null { return null; }
  /** Steering of w.drone, while there is one. */
  drive(dt: number, i: import('../sim/world').Input): void { void dt; void i; }

  protected once(key: string, when: boolean, f: () => void) { if (when && !this.fired.has(key)) { this.fired.add(key); f(); return true; } return false; }
  protected did(key: string) { return this.fired.has(key); }
  protected to(stage: number) { this.stage = stage; this.stageT = 0; }
  protected near(room: string, factor = 1) { const r = this.w.level.rooms![room]; return this.w.player.p.dist(r.c) < r.r * factor; }
  /** The closest living machine, for target(). */
  protected foe(): V3 | null { let b: V3 | null = null, bd = 1e9; for (const e of this.w.enemies) if (e.hp > 0 && e.kind !== 'finder') { const d = e.p.dist(this.w.player.p); if (d < bd) { bd = d; b = e.p; } } return b; }
}
