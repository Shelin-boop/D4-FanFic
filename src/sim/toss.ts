import { Quat, V3, damp, sub, v3 } from '../core/math';
import { pace } from './config';
import type { Enemy } from './enemy';
import type { Prop } from './props';
import type { World } from './world';

/** Furniture that a machine is holding or has just thrown. slot, slots: place in the circle of the Night Manager */
export interface Load { e: Enemy; p: Prop; fly: boolean; /** seconds until it is thrown, then seconds in the air */ t: number; wait: number; slot: number; slots: number; spin: V3; size: number; /** a calm machine is putting it back where it belongs */ tidy?: boolean }
/** How heavy a thing each kind can lift, in kg, and from how far away, in m. */
const LIFT: Record<string, { mass: number; reach: number }> = { porter: { mass: 60, reach: 14 }, head: { mass: 140, reach: 17 }, manager: { mass: 140, reach: 22 } };

const light = (p: Prop, mass: number) => !(p.fixed || p.soft || p.id || p.held || p.kind.hangs || p.kind.use || p.mass < 5 || p.mass > mass || p.r > 2.4);

/** Machines pick up the furniture around them and throw it. It can be shot out of their hands, or out of the air. */
export class Toss {
  list: Load[] = []; /** Gardeners at work */ water = new Map<Enemy, { p: Prop; t: number; on: boolean }>(); private next = 4; private n = v3(); private at = v3();
  constructor(private w: World) {}
  loads(e: Enemy) { let n = 0; for (const l of this.list) if (l.e === e && !l.fly && !l.tidy) n++; return n; }

  /** What stands around and can be lifted, the best things first. Never something that a puzzle needs. */
  find(e: Enemy): Prop[] {
    const w = this.w, { mass, reach } = LIFT[e.kind], out: [Prop, number][] = [];
    w.props.around(e.p, reach, (p) => {
      if (!light(p, mass)) return; const l = p.c.dist(e.p); if (l > reach || !w.bvh.clear(e.p, this.at.copy(p.c).add(v3(0, p.box.h.y * 0.5 + 0.1, 0)))) return;
      out.push([p, Math.min(p.mass, 40) * 0.12 - l * 0.3 + w.rng.range(0, 2)]);
    });
    return out.sort((a, b) => b[1] - a[1]).map((x) => x[0]);
  }
  /** Is there something to throw close to q? Porters like to fight from such places. */
  stock(e: Enemy, q: V3) { const o = LIFT[e.kind]; if (!o || this.w.time < this.next - 3) return false; let any = false; this.w.props.around(q, 8, (p) => { any ||= light(p, o.mass); }); return any; }
  /** A Porter would like to throw something. Returns false when there is nothing around, or somebody else has just done it. */
  one(e: Enemy) {
    const w = this.w; if (w.time < this.next || !LIFT[e.kind] || !w.bvh.clear(e.p, this.at.copy(e.p).add(v3(0, e.def.r + 2.6, 0)))) return false; const p = this.find(e)[0]; if (!p) { this.next = w.time + 1.5; return false; }
    this.next = w.time + w.rng.range(6, 11) / (0.6 + w.diff.rate * 0.4); const t = 1.15 + w.diff.react * 0.6; this.grab(e, p, t); w.ev.push({ t: 'warn', p: e.p.clone(), kind: e.kind, time: t, move: 'throw' }); return true;
  }
  /** Everything around the Night Manager starts to circle. Returns how many things. */
  many(e: Enemy, max: number, wait: number, gap: number) { const l = this.find(e).slice(0, max); if (l.length < 3) return 0; l.forEach((p, i) => this.grab(e, p, wait + i * gap, i, l.length)); return l.length; }

  private grab(e: Enemy, p: Prop, wait: number, slot = 0, slots = 1) {
    const w = this.w; w.props.grab(p); this.list.push({ e, p, fly: false, t: wait, wait, slot, slots, spin: w.rng.dir().mul(slots > 1 ? 1.6 : 0.7), size: Math.min(1.6, p.r) }); w.ev.push({ t: 'lift', p: p.c.clone(), what: p.kind.what, size: p.r });
  }
  /** Calm Porters put furniture back where it belongs, calm Gardeners water the plants. Returns true while there is something to do. */
  job(e: Enemy) {
    const w = this.w; if (e.kind === 'gardener') return this.pour(e); if (e.kind !== 'porter' && e.kind !== 'head') return false;
    // somebody has to answer the telephone
    const G = w.props.gadgets, ring = G.call(e); if (ring) { if (e.p.dist(ring.c) < 7 && w.bvh.clear(e.p, this.at.copy(ring.c).add(v3(0, ring.box.h.y + 0.1, 0)))) { G.answer(ring); e.hasGoal = false; } else if (!e.hasGoal) e.visit(ring.c, 6); return true; }
    const own = this.list.find((l) => l.e === e && l.tidy); if (own) { if (e.p.dist(own.p.d.p) > 7.5 && !e.hasGoal) e.visit(own.p.d.p, 7); return true; }
    let best: Prop | null = null, bd = 34; for (const p of w.props.list) { if (!p.loose || p.awake || p.gone || p.held || p.fixed || p.soft || p.id || p.kind.hangs || p.mass > LIFT[e.kind].mass || p.mass < 1.5) continue; const l = p.c.dist(e.p); if (l < bd && (!e.post || p.d.p.dist(e.post.c) < 45) && this.moved(p) && this.stands(p) && !this.list.some((x) => x.p === p)) { bd = l; best = p; } }
    if (!best) return false; if (bd < 9 && w.bvh.clear(e.p, this.at.copy(best.c).add(v3(0, best.box.h.y * 0.5 + 0.1, 0)))) { this.grab(e, best, 9); const l = this.list[this.list.length - 1]; l.tidy = true; l.t = 25; e.hasGoal = false; } else if (!e.hasGoal) e.visit(best.c, 7); return true;
  }
  private moved(p: Prop) { const d = p.d.p, up = p.q.rot(v3(0, 1, 0), this.n); return Math.hypot(p.p.x - d.x, p.p.z - d.z) > 0.45 || Math.abs(p.p.y - d.y) > 0.2 || up.y < 0.96; }
  /** Is the floor still there? Things from a table that is gone stay where they are. */
  private stands(p: Prop) { const d = p.d.p; return this.w.bvh.ray(d.x, d.y + 0.3, d.z, 0, -1, 0, 0.5) && Math.abs(this.w.bvh.hitT - 0.3) < 0.15; }
  private pour(e: Enemy) {
    const w = this.w, now = this.water.get(e); if (now) { if (w.time > now.t || now.p.gone) { this.water.delete(e); return false; } now.on = e.p.dist(now.p.c) < 8 && w.bvh.clear(e.p, this.at.copy(now.p.c).add(v3(0, now.p.box.h.y, 0))); if (!now.on && !e.hasGoal) e.visit(now.p.c, 6); return true; }
    if (w.rng.next() > 0.3) return false; const l: Prop[] = []; w.props.around(e.p, 24, (p) => { if (p.kind.what === 'plant' && !p.soft && !p.gone && (!e.post || p.c.dist(e.post.c) < 45)) l.push(p); }); if (!l.length) return false;
    this.water.set(e, { p: l[w.rng.int(l.length)], t: w.time + w.rng.range(7, 13), on: false }); return true;
  }
  /** Lifts it, carries it over and sets it down. Returns true when that is done. */
  private bring(l: Load, dt: number) {
    const { e, p } = l, d = p.d, q = d.q ?? Quat.axis(0, 1, 0, d.yaw ?? 0), c = p.box.c, off = q.rot(p.off, v3()).add(d.p), flat = Math.hypot(c.x - off.x, c.z - off.z), near = e.p.dist(d.p) < 9.5 && this.w.bvh.clear(e.p, this.at.copy(off).add(v3(0, 0.25, 0)));
    const to = near ? (flat > 0.12 ? off.clone().add(v3(0, Math.min(1.1, 0.25 + flat * 0.5), 0)) : off) : this.hold(l).clone(), s = sub(to, c), len = s.len(), step = (near ? (flat > 0.12 ? 3.6 : 1.1) : 5) * dt; c.addS(s, Math.min(1, step / (len || 1))); p.q.slerp(q, damp(near ? 4 : 1.5, dt)).norm();
    if (!near || flat > 0.02 || Math.abs(c.y - off.y) > 0.01) return false; this.w.props.settle(p, d.p, q); this.w.ev.push({ t: 'knock', what: p.kind.knock ?? p.kind.what, p: c.clone(), v: 1 }); return true;
  }
  /** Where a held thing belongs right now. */
  private hold(l: Load) {
    const { e, p } = l, o = this.at; if (l.slots > 1) { const a = (l.slot / l.slots) * Math.PI * 2 + this.w.time * 2.1; return o.copy(e.p).addS(e.q.right(), Math.cos(a) * 4).addS(e.q.up(), Math.sin(a) * 2.7 + 0.4).addS(e.q.fwd(), 0.8 + Math.sin(a * 2) * 0.5); }
    return o.copy(e.p).addS(e.q.up(), e.def.r + 0.7 + Math.min(1.5, p.box.h.len() * 0.75)).addS(e.q.fwd(), 0.5);
  }
  private fall(l: Load) { l.p.held = false; l.p.v.copy(l.e.v); l.p.age = 0; }

  step(dt: number) {
    for (const e of this.water.keys()) if (e.hp <= 0 || e.mode !== 'idle') this.water.delete(e);
    if (!this.list.length) return; const w = this.w, pl = w.player; let out = false;
    for (const l of this.list) {
      const { e, p } = l; l.t -= dt;
      if (!l.fly) {
        if (p.gone) { // shot out of its hands: that hurts
          l.t = -99; out = true; if (e.hp > 0) { e.blind = Math.max(e.blind, 1.6); e.warnT = 0; e.damage(18, pl.p, true); } continue;
        }
        if (l.tidy) { if (e.hp <= 0 || e.mode !== 'idle' || e.blind > 0 || l.t < 0) { this.fall(l); if (l.t < 0) p.loose = false; l.t = -99; out = true; } else if (this.bring(l, dt)) { l.t = -99; out = true; } continue; }
        if (e.hp <= 0 || e.mode !== 'fight' || e.blind > 0 || !pl.alive) { this.fall(l); l.t = -99; out = true; continue; }
        const h = this.hold(l), c = p.box.c; c.lerp(h, damp(l.wait - l.t < 0.25 ? 3 : 8, dt)); const a = l.spin.len(); p.q.copy(Quat.axis(l.spin.x / a, l.spin.y / a, l.spin.z / a, a * dt).mul(p.q)).norm();
        if (l.t <= 0) { if (c.dist(h) > 2.2 && l.t > -0.5) continue; this.fling(l); }
        continue;
      }
      if (p.gone || !p.awake || l.t < -3) { l.t = -99; out = true; continue; }
      if (pl.alive && !w.drone && p.box.sphere(pl.p, w.flight.radius * 0.98, this.n) > 0) {
        const into = Math.max(0, -sub(pl.v, p.v).dot(this.n)); if (into > 5 && pl.inv < 1) { w.hurt(Math.min(42, Math.min(26, 9 + p.mass * 0.24) * w.squad.damage), sub(p.c, pl.p)); pl.v.addS(this.n, Math.min(9, p.mass * 0.14)); w.ev.push({ t: 'shake', v: 0.5 }); w.props.smash(p, p.v.clone().mul(0.35)); }
        l.t = -99; out = true;
      }
    }
    if (out) this.list = this.list.filter((l) => l.t > -90);
  }
  /** In a curve to where the ship is going to be, as good as this level of difficulty can aim. */
  private fling(l: Load) {
    const w = this.w, { e, p } = l, D = w.diff, pl = w.player, o = p.box.c, S = 23 * (0.7 + 0.3 * D.shotSpeed) * pace(w.flight), aim = (e.sees ? pl.p : e.known).clone(); let T = Math.max(0.35, aim.dist(o) / S);
    if (e.sees) { aim.addS(pl.v, T * D.lead).addS(pl.push, T * D.lead); T = Math.max(0.35, aim.dist(o) / S); } T = Math.min(T, 2.2); aim.addS(w.rng.dir(), T * S * D.aimErr);
    const v = sub(aim, o).mul(1 / T); v.y += 4.9 * T; const s = v.len(); if (s > 29) v.mul(29 / s); p.held = false; p.v.copy(v); p.av.copy(l.spin).mul(5); p.age = 0; l.fly = true; l.t = 0; w.ev.push({ t: 'toss', p: o.clone(), what: p.kind.what, size: p.r }); if (l.slots === 1) e.v.addS(e.q.fwd(), -3);
  }
}
