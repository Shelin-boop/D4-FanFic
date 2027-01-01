import * as pc from 'playcanvas';
import type { Race } from '../sim/trace';
import type { ShipKind } from '../level/types';
import { Actor, type View } from './view';

/** The best flight so far as a see-through ship. Nothing collides with it, and close to the camera it fades away. */
export class Ghost {
  private ships: Partial<Record<ShipKind, Actor>> = {}; private mat: pc.StandardMaterial; private k = 0;
  constructor(private v: View, private race: Race) {
    const m = (this.mat = new pc.StandardMaterial()); m.name = 'ghost'; m.useLighting = false; m.useFog = false; m.useSkybox = false; m.diffuse.set(0, 0, 0); m.emissive.set(0.3, 0.8, 0.72); m.opacity = 0.34; m.blendType = pc.BLEND_ADDITIVEALPHA; m.depthWrite = false; m.update(); this.ship(race.kind).show(false);
  }
  private ship(n: ShipKind) { let a = this.ships[n]; if (!a) { a = this.ships[n] = new Actor(this.v, this.v.models[n], this.v.root, false); for (const i of a.mis) i.material = this.mat; } return a; }
  frame(dt: number) {
    const r = this.race, d = r.p.dist(this.v.camP), to = r.home || d > 260 ? 0 : Math.min(1, Math.max(0, (d - 5) / 7)); this.k += (to - this.k) * Math.min(1, dt * 5); const a = this.ship(r.kind), on = this.k > 0.02; for (const x of Object.values(this.ships)) if (x !== a) x.show(false);
    a.show(on); if (on) { a.place(r.p, r.q); for (const m of a.mis) m.setParameter('material_opacity', 0.34 * this.k); }
  }
  destroy() { for (const a of Object.values(this.ships)) a.destroy(); this.ships = {}; this.mat.destroy(); }
}
