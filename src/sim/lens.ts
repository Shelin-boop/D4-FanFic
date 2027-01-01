import { clamp, damp, Quat, scale, sub, V3, v3 } from '../core/math';
import type { Input, World } from './world';

/** Focal lengths and the height of the picture in degrees. */
export const LENSES: [string, number][] = [['20 mm', 62], ['35 mm', 38], ['50 mm', 27], ['85 mm', 16]];
export const FILMS = ['Color', 'Black and white', 'Old print'] as const;
/** Part of the screen height that ends up on the card. */
export const FRAME = 0.84;
const SIZE = 0.45, LEASH = 22;

/** A camera the player flies around the ship while everything stands still. It touches nothing and stays on a leash, so that it cannot be used to look behind closed doors. No engine imports: the tests run this file in Node. */
export class Lens {
  p = v3(); q = new Quat(); zone = 0; exp = 1; glass = 1; film = 0; /** the own ship is in the picture */ ship = true; /** the camera hangs at the end of its leash */ far = false;
  private v = v3(); private av = v3(); private n = v3(); private home = v3(); private held = true;
  constructor(private w: World) {
    const a = w.drone ?? w.player, f = a.q.fwd(), u = a.q.up(), r = a.q.right(), way = v3().addS(f, -7).addS(u, 1.9).addS(r, 2.6), l = way.len(), d = scale(way, 1 / l);
    this.home.copy(a.p); this.p.copy(a.p); const free = w.bvh.cast(a.p, d, l + SIZE) ? Math.max(0, w.bvh.hitT - SIZE - 0.1) : l; for (let s = 0; s < free; s += 0.3) { const at = this.p.clone(); this.p.addS(d, 0.3); if (this.push()) { this.p.copy(at); break; } }
    const look = a.p.clone().addS(f, 5); this.q.copy(Quat.look(sub(look, this.p).norm(), u)); this.zone = w.zone; this.exp = this.light; this.place();
  }
  /** Degrees from the top of the screen to the bottom. */
  get fov() { return (2 * Math.atan(Math.tan((LENSES[this.glass][1] * Math.PI) / 360) / FRAME) * 180) / Math.PI; }
  private get light() { return this.w.level.zones[this.zone]?.exposure ?? 1; }
  /** Out of walls, closed doors and furniture that stops a ship. */
  private push() {
    const w = this.w, n = this.n, p = this.p; let hit = w.bvh.pushOut(p, SIZE, n); const out = (e: number) => { if (e > 0) { p.addS(n, e); hit = true; } };
    for (const d of w.doors) if (d.open < 0.97 && d.c.dist(p) < 14) for (const b of d.boxes) out(b.sphere(p, SIZE, n)); for (const o of w.obstacles) if (o.c.dist(p) < 14) for (const b of o.box) out(b.sphere(p, SIZE, n)); return hit;
  }
  private place() { const w = this.w, p = this.p, b = w.bvh; this.zone = b.ray(p.x, p.y, p.z, 0, -1, 0, 25) && !b.hitBack ? w.triZone[b.hitTri] : w.nav.zone[w.nav.nearest(p, b)] ?? this.zone; }
  /** Returns true when the player has pressed the button. */
  step(dt: number, i: Input, l: { yaw: number; pitch: number; roll: number }) {
    dt = Math.min(dt, 0.1); const calm = clamp(LENSES[this.glass][1] / 50, 0.35, 1.1), k = damp(9, dt), av = this.av, turn = 1.7 * calm;
    av.x += (i.pitch * turn - av.x) * k; av.y += (i.yaw * turn - av.y) * k; av.z += (i.roll * 1.3 - av.z) * k;
    this.q.mul(Quat.axis(0, 1, 0, -(l.yaw * calm + av.y * dt))).mul(Quat.axis(1, 0, 0, -(l.pitch * calm + av.x * dt))).mul(Quat.axis(0, 0, 1, -(l.roll + av.z * dt))).norm();
    const fast = i.boost ? 15 : 6, want = v3().addS(this.q.fwd(), i.fwd * fast).addS(this.q.right(), i.side * fast).addS(this.q.up(), i.lift * fast); this.v.lerp(want, damp(7, dt));
    const parts = Math.max(1, Math.ceil((this.v.len() * dt) / 0.3)); for (let s = 0; s < parts; s++) { this.p.addS(this.v, dt / parts); if (this.push()) this.v.mul(0.9); }
    const away = sub(this.p, this.home), d = away.len(); this.far = d > LEASH - 0.05; if (d > LEASH) { this.p.copy(this.home).addS(away, LEASH / d); this.push(); }
    this.place(); this.exp += (this.light - this.exp) * damp(3, dt); const shot = i.fire && !this.held; this.held = i.fire; return shot;
  }
}
