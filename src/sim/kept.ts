import { Quat, V3, v3 } from '../core/math';
import type { ChapterId, RGB } from '../level/types';
import type { World } from './world';

/** What the hotel has kept ready for the pilot it booked nineteen days ago. Small optional finds: whoever looks at one hears two or three lines about it. Made of ordinary things, no script needs to know them. */
interface Place { model: string; p: V3; yaw: number; s: number; say: string; /** how close, m */ near: number; /** seconds in the room before */ after?: number; /** height of the part one looks at */ eye: number; lamp?: { p: V3; color: RGB; power: number; range: number }; steam?: V3 }
const WARM: RGB = [1, 0.8, 0.52], PLACES: Partial<Record<ChapterId, Place>> = {
  laundry: { model: 'marrStand', p: v3(-55.5, -15, -136), yaw: 2.24, s: 1, say: 'laundry.uniform', near: 15, eye: 2, lamp: { p: v3(-52.6, -11.4, -138.2), color: WARM, power: 3, range: 7 } },
  cold: { model: 'marrBowl', p: v3(-9.19, -35.94, -256.92), yaw: Math.PI / 6, s: 1.3, say: 'cold.bowl', near: 11, after: 5, eye: 0.4, lamp: { p: v3(-7.9, -34, -254.7), color: WARM, power: 1.6, range: 5 }, steam: v3(-8.5, -35.4, -257.3) },
  baths: { model: 'marrLocker', p: v3(9.45, 0, 81), yaw: -Math.PI / 2, s: 1, say: 'baths.locker', near: 12, after: 2, eye: 1.8, lamp: { p: v3(7.4, 2.6, 81), color: WARM, power: 1.2, range: 4 } },
  switchboard: { model: 'towTelex', p: v3(107.5, -4, -8.9), yaw: 2.356, s: 1.35, say: 'switchboard.telex', near: 12, eye: 2, lamp: { p: v3(110.2, 0.6, -10.2), color: WARM, power: 1.1, range: 7 } },
  haul: { model: 'marrBoard', p: v3(83.92, -13.1, 92), yaw: -Math.PI / 2, s: 1.6, say: 'haul.peg', near: 14, after: 2.5, eye: 0, lamp: { p: v3(81.2, -12.2, 92.6), color: WARM, power: 2, range: 6 } },
};

export class Kept {
  readonly at: Place | undefined; private zone: number | undefined; private inside = 0;
  constructor(private w: World, chapter: ChapterId) {
    const a = (this.at = PLACES[chapter]); if (!a) return; const q = Quat.axis(0, 1, 0, a.yaw);
    w.addThing({ id: a.model, p: a.p, q, scale: a.s, shape: { r: 1 }, solid: false, model: a.model });
    // the uniform from the laundry has come along, if the pilot has seen it there
    if (chapter === 'haul' && w.campaign.facts.laundry_uniform) w.addThing({ id: 'marrCoat', p: a.p.clone().add(q.rot(v3(1.86, -0.18, 0.4))), q, scale: 1.3, shape: { r: 1 }, solid: false, model: 'marrCoat' });
    if (a.lamp) w.lamps.push({ id: 'kept', ...a.lamp, on: true, k: 1, dim: 1 }); if (a.steam) w.emitters.push({ kind: 'steam', p: a.steam, rate: 0.6, size: 0.3, on: true });
  }
  private get fact() { return this.at!.say.replace('.', '_'); }
  /** Once per frame while playing. */
  step(dt: number) {
    const a = this.at, w = this.w; if (!a || w.campaign.facts[this.fact]) return; const p = w.player.p, eye = a.p.clone().add(v3(0, a.eye * a.s, 0)), d = eye.dist(p);
    if (d > a.near * 2.5) { this.inside = 0; return; } if (w.zone !== this.zone) { this.zone = w.zone; this.inside = 0; } this.inside += dt; if (w.talking || d > a.near || this.inside < (a.after ?? 0.5)) return;
    const to = eye.clone().sub(p).norm(), f = w.player.q.rot(v3(0, 0, -1)); if (to.x * f.x + to.y * f.y + to.z * f.z < 0.72 || w.enemies.some((e) => e.hp > 0 && e.mode === 'fight' && e.p.dist(p) < 30)) return;
    if (!w.bvh.clear(p, eye.addS(to, -1))) return; w.say(a.say); w.campaign.facts[this.fact] = 1; if (a.model === 'marrBoard' && w.campaign.facts.laundry_uniform) w.say('haul.sleeves');
  }
}
