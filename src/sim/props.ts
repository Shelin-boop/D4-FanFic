import { Obb, Quat, V3, clamp, cross, damp, sub, v3 } from '../core/math';
import { KINDS, sizeOf, type PropKind } from '../level/props';
import type { PropDef, RGB } from '../level/types';
import { Gadgets } from './gadgets';
import type { World } from './world';

const CELL = 4, G = 9.8, key = (x: number, y: number, z: number) => (x + 512) * 1048576 + (y + 512) * 1024 + z + 512, at = (v: number) => Math.floor(v / CELL);

/** One piece of furniture. p is its origin like in the level file, c the middle of its box. */
export class Prop {
  m: string; id?: string; kind: PropKind; p: V3; q: Quat; s: number; tint?: RGB; box: Obb; hp: number; mass: number;
  /** middle of the box seen from the origin */ off: V3; v = v3(); av = v3(); awake = false; broken = false; /** place in the list */ index = 0; /** taken out of the game by a script */ hidden = false; fixed: boolean; soft: boolean;
  /** stands on this one */ on: Prop | null = null; riders: Prop[] = []; /** goes up with every change of place, for the picture */ rev = 0;
  /** a machine has it in its hands, see toss.ts */ held = false; still = 0; last = v3(1e9); lastQ = new Quat(); age = 0; loose = false; nextUse = 0; r: number; cells: number[] = []; mark = 0;
  constructor(public d: PropDef) {
    const k = KINDS[d.m]; if (!k) throw new Error('no furniture called ' + d.m); const { lo, hi } = sizeOf(d.m), s = d.s ?? 1; this.m = d.m; this.id = d.id; this.kind = k; this.s = s; this.tint = d.tint; this.hp = k.hp * Math.max(0.5, Math.min(2.5, s)); this.mass = k.mass * s * s * s; this.fixed = d.fixed ?? !!k.fixed; this.soft = !!k.soft;
    this.p = d.p.clone(); this.q = d.q ? d.q.clone() : Quat.axis(0, 1, 0, d.yaw ?? 0); this.off = v3(((lo[0] + hi[0]) / 2) * s, ((lo[1] + hi[1]) / 2) * s, ((lo[2] + hi[2]) / 2) * s);
    const h = v3(Math.max(0.02, ((hi[0] - lo[0]) / 2) * s), Math.max(0.02, ((hi[1] - lo[1]) / 2) * s), Math.max(0.02, ((hi[2] - lo[2]) / 2) * s)); this.r = h.len(); this.box = new Obb(v3(), h, this.q); this.place();
  }
  get c() { return this.box.c; }
  place() { this.box.c = this.q.rot(this.off, this.box.c).add(this.p); }
  /** the middle has moved: the origin follows */
  back() { this.q.rot(this.off, this.p); this.p.set(this.box.c.x - this.p.x, this.box.c.y - this.p.y, this.box.c.z - this.p.z); this.rev++; }
  get gone() { return this.broken || this.hidden; }
}

/** All furniture of a chapter: stands around, is pushed over, falls and breaks. Only what moves costs time. */
export class Props {
  list: Prop[] = []; awake: Prop[] = []; private grid = new Map<number, Prop[]>(); private stamp = 0; private byId = new Map<string, Prop>(); private n = v3(); private n2 = v3(); private a = v3(); private knocks = 0; private tick = 0; /** what furniture does after it was hit */ gadgets: Gadgets;
  constructor(private w: World, defs: PropDef[]) {
    for (const d of defs) this.add(d);
    // what stands on something falls when that is gone
    for (const p of this.list) {
      if (p.kind.hangs || p.fixed) continue; if (p.d.on) { const b = this.byId.get(p.d.on); if (b) { p.on = b; b.riders.push(p); } continue; }
      let best: Prop | null = null, bd = 0.06; this.around(v3(p.p.x, p.p.y - 0.1, p.p.z), 0.3, (o) => { if (o === p || o.soft || o.r < p.r * 0.7) return; const l = o.q.unrot(sub(p.p, o.c)); if (Math.abs(l.x) > o.box.h.x || Math.abs(l.z) > o.box.h.z || l.y > o.box.h.y + 0.06 || l.y < -o.box.h.y + 0.05) return; const e = Math.abs(l.y - o.box.h.y); if (e < bd || !best) { bd = Math.min(bd, e); best = o; } });
      if (best) { p.on = best; (best as Prop).riders.push(p); }
    }
    this.gadgets = new Gadgets(w, this);
  }
  add(d: PropDef) { const p = new Prop(d); p.index = this.list.length; this.list.push(p); if (p.id) this.byId.set(p.id, p); this.enter(p); return p; }
  get(id: string) { return this.byId.get(id); }
  /** Takes it away without breaking it, for example because somebody carries it. */
  hide(p: Prop, on = true) { p.hidden = on; p.rev++; }

  private enter(p: Prop) { for (const k of p.cells) { const l = this.grid.get(k); if (l) { const i = l.indexOf(p); if (i >= 0) l.splice(i, 1); } } p.cells.length = 0; const { c, h, q } = p.box, X = q.right(this.a), ex = v3(Math.abs(X.x) * h.x, Math.abs(X.y) * h.x, Math.abs(X.z) * h.x), Y = q.up(this.a); ex.add(v3(Math.abs(Y.x) * h.y, Math.abs(Y.y) * h.y, Math.abs(Y.z) * h.y)); const Z = q.fwd(this.a); ex.add(v3(Math.abs(Z.x) * h.z, Math.abs(Z.y) * h.z, Math.abs(Z.z) * h.z));
    for (let x = at(c.x - ex.x); x <= at(c.x + ex.x); x++) for (let y = at(c.y - ex.y); y <= at(c.y + ex.y); y++) for (let z = at(c.z - ex.z); z <= at(c.z + ex.z); z++) { const k = key(x, y, z), l = this.grid.get(k); if (l) l.push(p); else this.grid.set(k, [p]); p.cells.push(k); } }
  /** Calls f for everything that may be closer than r. */
  around(c: V3, r: number, f: (p: Prop) => void) {
    const m = ++this.stamp; for (let x = at(c.x - r); x <= at(c.x + r); x++) for (let y = at(c.y - r); y <= at(c.y + r); y++) for (let z = at(c.z - r); z <= at(c.z + r); z++) { const l = this.grid.get(key(x, y, z)); if (l) for (let i = l.length - 1; i >= 0; i--) { const p = l[i]; if (p.mark !== m && !p.gone) { p.mark = m; if (p.c.dist(c) < r + p.r) f(p); } } }
  }

  /** First piece of furniture on the way of a shot. Returns null or fills t and n. */
  ray(o: V3, d: V3, max: number, r: number, n: V3, skip?: object[] | null): { p: Prop; t: number } | null {
    let best: Prop | null = null, t = max; const m = this.a.copy(o).addS(d, max / 2).clone(), n2 = this.n2;
    this.around(m, max / 2 + 0.1, (p) => { if (skip?.includes(p)) return; const q = p.box.ray(o, d, t, r, n2); if (q < t) { t = q; best = p; n.copy(n2); } }); return best ? { p: best, t } : null;
  }

  wake(p: Prop) {
    if (p.fixed || p.gone) return; p.still = 0.4; p.last.set(1e9, 0, 0); p.loose = true; if (p.awake) return; p.awake = true; p.age = 0; this.awake.push(p);
    if (p.on) { const i = p.on.riders.indexOf(p); if (i >= 0) p.on.riders.splice(i, 1); p.on = null; }
  }
  /** The support moves away or is gone. */
  private release(p: Prop, v?: V3) { for (const r of [...p.riders]) { this.wake(r); r.v.copy(v ?? r.v); r.v.y += 0.6; r.av.addS(this.w.rng.dir(), 1.5); } p.riders.length = 0; }
  private knock(p: Prop, v: number, what = p.kind.knock ?? p.kind.what) { if (v < 0.9 || this.knocks > 5) return; this.knocks++; this.w.ev.push({ t: 'knock', what, p: p.c.clone(), v }); }
  /** Things that answer. */
  use(p: Prop, hard = false) {
    const w = this.w, k = p.kind.use; if (!k || w.time < p.nextUse || p.broken) return; p.nextUse = w.time + (k === 'vending' ? 0.5 : 0.35); if (this.gadgets.use(p, hard)) return; w.use(k, p.c); if (k === 'bell') w.stats.bell++;
    if (k === 'vending' && this.cans < 24) { this.cans++; const f = p.q.rot(v3(0, 0, 1), v3()), c = this.add({ m: ['bottle1', 'bottle2', 'bottle3', 'bottle4'][this.cans % 4], p: p.p.clone().addS(f, p.box.h.z * 1.4).add(v3(0, 0.5, 0)) }); this.wake(c); c.hp = 4; c.v.copy(f).mul(3.5).add(v3(0, 1.5, 0)); c.av.copy(w.rng.dir()).mul(6); }
  }
  private cans = 0;

  /** Into the hands of a machine. What stood on it falls down. */
  grab(p: Prop) { this.wake(p); this.release(p); p.held = true; p.v.set(0, 0, 0); }

  /** Stands at its place again. */
  settle(p: Prop, at: V3, q: Quat) { p.p.copy(at); p.q.copy(q); p.place(); p.held = false; p.awake = false; p.loose = false; p.v.set(0, 0, 0); p.av.set(0, 0, 0); p.rev++; this.enter(p); const i = this.awake.indexOf(p); if (i >= 0) this.awake.splice(i, 1); }

  /** Damage and a push. */
  hit(p: Prop, dmg: number, d: V3, push: number) {
    if (p.gone) return; this.use(p, true); p.hp -= dmg; const v = Math.min(14, (push * 22) / Math.max(1.5, p.mass));
    if (p.hp <= 0) { this.smash(p, d.clone().mul(Math.min(12, 2 + push * 0.5))); return; } if (p.fixed || (p.soft && p.kind.hangs)) { this.knock(p, 2 + dmg * 0.05); return; }
    this.wake(p); this.release(p); p.v.addS(d, v); p.v.y += Math.min(2.2, v * 0.35); p.av.add(cross(v3(0, 1, 0), d).mul(Math.min(7, v * 1.2))).addS(this.w.rng.dir(), Math.min(3, v * 0.5)); this.knock(p, Math.min(9, 1.5 + v));
  }
  smash(p: Prop, v: V3) {
    if (p.broken) return; p.broken = true; p.rev++; const w = this.w, size = Math.min(3, p.r * 1.1); w.stats.broken++;
    w.ev.push({ t: 'break', what: p.kind.what, p: p.c.clone(), size, m: p.m, i: p.index, v: v.clone() }); this.release(p, v.clone().mul(0.3));
    if (p.id) { const l = w.lamps.find((x) => x.id === p.id); if (l) l.on = false; } if (p.kind.use === 'coins') w.use('coins', p.c); this.gadgets.broke(p); w.script.broke(p);
  }
  blast(c: V3, r: number, dmg: number) {
    const hit: [Prop, number][] = []; this.around(c, r, (p) => { const d = Math.max(0, p.c.dist(c) - p.r * 0.5); if (d < r) hit.push([p, 1 - d / r]); });
    for (const [p, k] of hit) if (this.w.bvh.clear(c, this.a.copy(p.c).add(v3(0, 0.05, 0)))) this.hit(p, dmg * k, sub(p.c, c).add(v3(0, 0.4, 0)).norm(), 26 * k);
  }

  /** The ship among the furniture: light things fly aside, heavy ones stop it. Returns true after a solid contact, the normal is in n. */
  ship(p: V3, v: V3, r: number, boost: boolean, solid: (n: V3, depth: number) => void) {
    const sp = v.len(), near: Prop[] = []; this.around(p, r + 0.05, (x) => { if (!x.soft) near.push(x); });
    for (const x of near) {
      if (x.gone) continue; const n = this.n, heavy = x.mass > 60 || x.fixed, e = x.box.sphere(p, heavy ? r * 0.92 : r * 0.8, n); if (e <= 0) continue; const into = Math.max(0, -v.dot(n));
      if (boost && into > 14 && x.hp < 200) { this.hit(x, 34 + into * 3, n.clone().mul(-1), 8 + into * 0.6); if (x.broken) { v.mul(1 - Math.min(0.35, x.mass / 700)); continue; } }
      if (heavy) { if (into > 3) { this.use(x); this.knock(x, into * 0.8); if (!x.fixed && into > 6) { this.wake(x); this.release(x); x.v.addS(n, -into * 0.12); } } solid(n, e); continue; }
      if (into > 1.2 || x.awake || sp > 3) { this.use(x); if (into > 1.2 && !x.awake) this.knock(x, Math.min(9, into * 0.7)); this.wake(x); this.release(x, v.clone().mul(0.4)); const to = Math.min(12, into * 1.15 + 0.6), have = -x.v.dot(n); const give = Math.max(0, to - have); if (give > 0.3) { x.v.addS(n, -give); x.v.y += give * 0.1; x.av.add(cross(v3(0, 1, 0), n).mul(-give * 0.3)); v.addS(n, (give * x.mass) / 2200); } x.c.addS(n, -e * 0.8); x.back(); if (into > x.kind.crash * 1.6) this.smash(x, v.clone().mul(0.6)); } else solid(n, e);
    }
  }
  /** A machine flies past: light things give way. */
  brush(p: V3, v: V3, r: number) { this.around(p, r, (x) => { if (x.soft || x.fixed || x.held || x.mass > 60) return; const n = this.n, e = x.box.sphere(p, r * 0.8, n); if (e <= 0) return; if (!x.awake) this.knock(x, 2); this.wake(x); this.release(x); x.v.addS(n, -Math.max(0, 1.5 + v.len() * 0.4 + x.v.dot(n))); }); }

  step(dt: number) {
    this.gadgets.step(dt); this.knocks = Math.max(0, this.knocks - dt * 14); if (!this.awake.length) return; const odd = ++this.tick & 1; let out = false;
    // every other step is enough for things that tumble around
    for (let i = 0; i < this.awake.length; i++) { const p = this.awake[i]; if ((i & 1) === odd && this.awake.length > 6) continue; const h = this.awake.length > 6 ? dt * 2 : dt; this.move(p, h); if (!p.awake || p.gone) out = true; }
    if (out) this.awake = this.awake.filter((p) => { if (p.awake && !p.gone) return true; p.awake = false; this.enter(p); return false; });
  }
  private move(p: Prop, dt: number) {
    if (p.gone) return; if (p.held) { p.back(); if (this.tick % 5 === 0) this.enter(p); return; } if (p.age < 3 && this.tick % 5 === 0) this.enter(p); const w = this.w, { c, h } = p.box, float = this.depth(c) > 0; p.age += dt; p.v.y -= G * dt * (float ? (p.kind.what === 'wood' || p.kind.what === 'plastic' || p.kind.what === 'leather' ? -0.5 : 0.35) : 1); const drag = float ? 2.4 : p.kind.what === 'fabric' || p.kind.what === 'paper' ? 1.6 : 0.12; p.v.mul(1 - damp(drag, dt)); p.av.mul(1 - damp(drag + 0.4, dt));
    const sp = p.v.len(); if (sp > 30) p.v.mul(30 / sp); let hits = 0, worst = 0; const thin = Math.min(h.x, h.y, h.z), go = Math.min(30, sp) * dt, e = p.kind.bounce ?? 0.18;
    // thin or fast things would be on the other side of a floor within one step
    if (go > thin * 0.6 && w.bvh.ray(c.x, c.y, c.z, p.v.x * dt / go, p.v.y * dt / go, p.v.z * dt / go, go + thin) && !w.bvh.hitBack) { const n = this.n.copy(w.bvh.hitN), vn = p.v.dot(n); c.addS(p.v, (dt * Math.max(0, w.bvh.hitT - thin)) / go); if (vn < 0) { hits++; worst = -vn; p.v.addS(n, -vn * (1 + (vn < -1 ? e : 0))).mul(0.94); } } else c.addS(p.v, dt);
    const a = p.av.len(); if (a > 1e-3) { const k = Math.min(a, 16); if (a > 16) p.av.mul(16 / a); const u = p.av; const t = Quat.axis(u.x / k, u.y / k, u.z / k, k * dt); p.q.copy(t.mul(p.q)).norm(); }
    // contacts: from the middle to every corner, and along the way that was flown
    const inv = 1 / Math.max(0.02, 0.45 * (h.len2() / 3 + 0.01)), r = v3();
    for (let i = 0; i < 8; i++) {
      p.q.rot(r.set(i & 1 ? h.x : -h.x, i & 2 ? h.y : -h.y, i & 4 ? h.z : -h.z), r); const l = r.len(); if (!w.bvh.ray(c.x, c.y, c.z, r.x / l, r.y / l, r.z / l, l) || w.bvh.hitBack) continue;
      const n = this.n.copy(w.bvh.hitN), deep = (l - w.bvh.hitT) * -(r.dot(n) / l); if (deep <= 0) continue; hits++; c.addS(n, Math.min(0.12, deep) * 0.55);
      const at = cross(p.av, r).add(p.v), vn = at.dot(n); if (vn >= 0) continue; if (-vn > worst) worst = -vn; const rn = cross(r, n), j = (-(1 + (vn < -1 ? e : 0)) * vn) / (1 + rn.len2() * inv), f = at.addS(n, -vn), fl = f.len();
      p.v.addS(n, j * 0.5); p.av.addS(rn, j * inv * 0.5); if (fl > 1e-3) { const jf = Math.min(0.45 * j + 0.02, fl) * 0.5; f.mul(1 / fl); p.v.addS(f, -jf); p.av.addS(cross(r, f), -jf * inv); }
    }
    if (hits) { const tired = Math.max(0, p.age - 4) * 0.8; p.v.mul(1 - damp(1.2 + tired, dt)); p.av.mul(1 - damp(3.2 + tired, dt)); if (worst > p.kind.crash) { this.smash(p, p.v.clone().mul(0.5)); return; } if (worst > 1.4) this.knock(p, worst); }
    // other furniture: rests on it, or knocks it over
    if (p.age < 6) this.around(c, Math.min(p.r, 0.9), (o) => {
      if (o === p || o.soft || p.gone) return; const n = this.n, d = o.box.sphere(c, Math.min(h.x, h.y, h.z) + 0.02, n); if (d <= 0) return; const vn = p.v.dot(n); c.addS(n, d * 0.6); if (vn >= 0) return; hits++; const share = Math.min(1, o.mass / (o.mass + p.mass));
      if (-vn > p.kind.crash) { this.smash(p, p.v.clone().mul(0.4)); return; } if (-vn > 1.4) this.knock(o, -vn); if (!o.fixed && -vn > 1.2 && !o.awake && p.mass > o.mass * 0.25) { this.wake(o); this.release(o); o.v.addS(n, vn * (1 - share) * 1.2); if (-vn > o.kind.crash) this.smash(o, o.v.clone()); } p.v.addS(n, -vn * (1 + e) * share); p.v.mul(0.96);
    });
    p.back(); if (c.y < -400 || !Number.isFinite(c.x)) { this.hide(p); return; }
    // asleep when it has stayed in its place for half a second, no matter how much it trembles
    if ((p.still -= dt) <= 0) { const Q = p.lastQ, rest = hits > 0 && c.dist(p.last) < 0.03 && Math.abs(p.q.x * Q.x + p.q.y * Q.y + p.q.z * Q.z + p.q.w * Q.w) > 0.9995; p.last.copy(c); p.lastQ.copy(p.q); p.still = 0.4; if (!rest && p.age < 30) return; p.awake = false; p.v.set(0, 0, 0); p.av.set(0, 0, 0); }
  }
  private depth(p: V3) { return this.w.depth(p); }
}
void clamp;
