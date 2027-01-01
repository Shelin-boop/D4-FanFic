import { Quat, V3, clamp, cross, damp, sub, v3 } from '../core/math';
import type { World } from './world';

/** Something the line can be hooked to: the load itself, or a fixed point such as a lever. */
export interface TowPoint { id: string; p: V3; on: boolean }
export interface TowDef {
  p: V3; q?: Quat;
  /** radius of the load, half its height measured between the centres of the two end balls */
  r: number; half?: number;
  /** weight compared to the ship */
  mass: number;
  /** length of the line from ship to load */
  length: number;
  /** id of the thing that shows the load */
  thing?: string; model?: string;
}

const G = 6.2, EYE = v3(0, -0.7, 2.0), NEAR = 14;
/** number of points of the visible line */
export const LINKS = 18;

/**
 * Tow line of the Drayhorse: a load on a line of fixed length. The line only pulls, never pushes.
 * The load swings, bumps into walls and drags on the ship. Knows nothing about the picture.
 */
export class Tow {
  load: { p: V3; q: Quat; v: V3; r: number; half: number; mass: number; fixed: boolean };
  points: TowPoint[] = [];
  hooked = false; held = ''; near: string | null = null; lock = false;
  /** 0 slack .. 1 at the limit */
  strain = 0;
  /** length of the line right now, shortens after hooking until it reaches `length` */
  len: number; length: number;
  /** ship end and load end of the line, and the points in between for drawing */
  a = v3(); b = v3(); rope: V3[] = Array.from({ length: LINKS }, () => v3()); private old: V3[] = Array.from({ length: LINKS }, () => v3());
  /** share of the ship's speed that is left with a load */
  drag = 0.62;
  /** below this height the load is in water */
  water = -1e9; wet = 0;
  bumps = 0; private bumpT = 0; private lostT = 0; private route: V3[] = []; private n = v3();

  constructor(private w: World, public def: TowDef) {
    this.load = { p: def.p.clone(), q: (def.q ?? new Quat()).clone(), v: v3(), r: def.r, half: def.half ?? 0, mass: def.mass, fixed: true };
    this.length = this.len = def.length; this.points.push({ id: 'load', p: this.top(), on: true }); this.ends();
  }

  /** where the line is hooked to the load */
  top(out = v3()) { const l = this.load; return l.q.up(out).mul(l.half + l.r + 0.9).add(l.p); }
  private ends() { const p = this.w.player; p.q.rot(EYE, this.a).add(p.p); if (this.held && this.held !== 'load') this.b.copy(this.point(this.held)!.p); else this.top(this.b); }
  point(id: string) { return this.points.find((x) => x.id === id); }
  add(id: string, p: V3) { this.points.push({ id, p: p.clone(), on: true }); }

  hook(id = this.near ?? 'load') {
    const q = this.point(id); if (!q || this.hooked) return false;
    this.hooked = true; this.held = id; this.ends(); this.len = id === 'load' ? Math.max(this.length, this.a.dist(this.b)) : clamp(this.a.dist(this.b), 5, NEAR); this.strain = 0;
    if (id === 'load') this.load.fixed = false;
    for (let i = 0; i < LINKS; i++) { this.rope[i].copy(this.a).lerp(this.b, i / (LINKS - 1)); this.old[i].copy(this.rope[i]); }
    this.w.script.towed(id); return true;
  }
  release() { if (!this.hooked || this.lock) return false; this.hooked = false; this.held = ''; this.strain = 0; return true; }
  toggle() { return this.hooked ? this.release() : this.near ? this.hook(this.near) : false; }

  step(dt: number) {
    const w = this.w, pl = w.player, l = this.load; this.bumpT -= dt;
    this.point('load')!.p.copy(this.top(this.n)); this.ends();
    if (!this.hooked) { this.near = null; let bd = NEAR; if (pl.alive) for (const q of this.points) if (q.on) { const d = q.p.dist(this.a); if (d < bd) { bd = d; this.near = q.id; } } } else this.near = this.held;
    if (this.hooked && !pl.alive) { this.strain = 0; }
    if (!l.fixed) this.move(dt);
    if (this.hooked && pl.alive) this.pull(dt);
    this.string(dt);
  }

  private move(dt: number) {
    const w = this.w, l = this.load, n = this.n, up = l.q.up(), ends = l.half ? [1, -1] : [0];
    this.wet = clamp((this.water - (l.p.y - l.half - l.r)) / (2 * (l.half + l.r)), 0, 1);
    l.v.y -= G * (1 - this.wet * 0.45) * dt; l.v.mul(1 - damp((w.campaign.upgrades.includes('rope') ? 0.75 : 0.32) + this.wet * 1.1, dt)); l.p.addS(l.v, dt);
    // two balls stand for the long body
    for (const s of ends) {
      const c = l.p.clone().addS(up, s * l.half);
      if (w.bvh.pushOut(c, l.r, n)) {
        l.p.copy(c).addS(up, -s * l.half); const vn = l.v.dot(n);
        if (vn < 0) { l.v.addS(n, -vn * 1.3); l.v.mul(1 - damp(1.2, dt)); if (vn < -2.2 && this.bumpT <= 0) { this.bumpT = 0.7; this.bumps++; w.script.loadHit(-vn, c.addS(n, -l.r)); } }
      }
      for (const t of w.things) if (t.solid && t.visible && t.id !== this.def.thing && t.p.dist(c) < t.reach + l.r) { const e = t.touch(c, l.r, n); if (e > 0) { l.p.addS(n, e); const vn = l.v.dot(n); if (vn < 0) l.v.addS(n, -vn); } }
      for (const d of w.doors) if (d.open < 0.97 && d.c.dist(c) < 14 + l.r) for (const b of d.boxes) { const e = b.sphere(c, l.r, n); if (e > 0) { l.p.addS(n, e); const vn = l.v.dot(n); if (vn < 0) l.v.addS(n, -vn); } }
    }
    // hangs below the hook when the line is slack, points along the line when it is tight
    const want = this.hooked && this.held === 'load' ? sub(this.a, l.p).norm().mul(0.8 + this.strain).add(v3(0, 0.35, 0)).norm() : v3(0, 1, 0), ax = cross(up, want), s = ax.len();
    if (s > 1e-4) { const a = Math.atan2(s, up.dot(want)) * damp(2.6, dt); ax.mul(1 / s); l.q = Quat.axis(ax.x, ax.y, ax.z, a).mul(l.q).norm(); }
  }

  private pull(dt: number) {
    const w = this.w, pl = w.player, l = this.load, heavy = this.held === 'load'; this.ends();
    const d = sub(this.b, this.a), dist = d.len();
    // the winch takes the line in: to its working length with the load, to 9 m and then only the slack with a fixed point
    const least = heavy ? this.length : clamp(dist + 0.2, 5, 9); if (this.len > least) this.len = Math.max(least, this.len - (heavy ? 5 : 3.5) * dt);
    const n = d.mul(1 / (dist || 1)), over = dist - this.len;
    // a load costs speed, on top of the ship's own values
    if (heavy) { const k = w.flight.accel * (1 / this.drag - 1); pl.v.mul(1 - damp(k, dt)); if (over > -0.6) pl.v.y -= 1.1 * dt; }
    let force = 0;
    if (over > 0) {
      const share = heavy ? 0.2 : 1, rel = (heavy ? l.v.dot(n) : 0) - pl.v.dot(n);
      pl.p.addS(n, over * share); if (heavy) l.p.addS(n, -over * (1 - share));
      if (rel > 0) { pl.v.addS(n, rel * share); if (heavy) l.v.addS(n, -rel * (1 - share)); }
      // at a fixed point it counts how much of the engine pulls: half throttle is enough for the clamps, whatever speed is set in the options
      force = heavy ? 0.45 + rel * 0.25 + Math.abs(l.v.len()) * 0.02 : clamp(0.35 + (0.55 * rel) / (damp(w.flight.accel, dt) * w.flight.speed), 0, 1);
    }
    this.strain += (clamp(force, 0, 1) - this.strain) * damp(force > this.strain ? 7 : 2.5, dt);
    if (!heavy) return;
    // the line can't cut through a corner for long: slide the load around it
    if (over > 2.5) this.lostT += dt; else this.lostT = Math.max(0, this.lostT - dt * 2);
    if (this.lostT > 1.6) {
      if (!this.route.length) { const a = w.nav.nearest(l.p, w.bvh), b = w.nav.nearest(pl.p, w.bvh), r = w.nav.path(a, b, 1.6, () => true, undefined, 9000); if (r) this.route = r.map((i) => w.nav.p[i].clone()); }
      const g = this.route[0]; if (g) { const to = sub(g, l.p), k = to.len(); l.p.addS(to, Math.min(1, (14 * dt) / (k || 1))); l.v.mul(0.96); if (k < 2) this.route.shift(); }
      if (dist < this.len + 0.6 || !this.route.length) { this.lostT = 0; this.route.length = 0; }
    }
  }
  /** Direction from the ship to the hooked point. */
  dir(out = v3()) { return out.copy(this.b).sub(this.a).norm(); }

  /** Picture of the line: loose points held together by equal distances. */
  private string(dt: number) {
    const R = this.rope, O = this.old; this.ends();
    if (!this.hooked) return;
    const seg = Math.max(this.len, this.a.dist(this.b)) / (LINKS - 1);
    for (let i = 1; i < LINKS - 1; i++) { const p = R[i], o = O[i], x = (p.x - o.x) * 0.985, y = (p.y - o.y) * 0.985, z = (p.z - o.z) * 0.985; o.copy(p); p.x += x; p.y += y - 7 * dt * dt; p.z += z; }
    for (let k = 0; k < 7; k++) {
      R[0].copy(this.a); R[LINKS - 1].copy(this.b);
      for (let i = 0; i < LINKS - 1; i++) { const p = R[i], q = R[i + 1], dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, e = (l - seg) / l, wa = i === 0 ? 0 : i + 1 === LINKS - 1 ? 1 : 0.5, wb = 1 - wa; p.x += dx * e * wa; p.y += dy * e * wa; p.z += dz * e * wa; q.x -= dx * e * wb; q.y -= dy * e * wb; q.z -= dz * e * wb; }
    }
    R[0].copy(this.a); R[LINKS - 1].copy(this.b);
  }
}
