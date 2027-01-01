import { V3, cross, damp, scale, sub, v3 } from '../core/math';
import { isProp } from '../level/props';
import type { RGB } from '../level/types';
import type { Enemy } from './enemy';
import type { Prop, Props } from './props';
import type { World } from './world';

const Y = v3(0, 1, 0), MAXJETS = 6, /** things that came out of something: so many lie around at most, and so many come in one flight */ LYING = 56, IN_ALL = 400;
const CLOTHES = ['sock', 'sockB', 'slippers', 'sock', 'hat3', 'hat1', 'sockB', 'books', 'hat4', 'paper', 'duck'], COLORS: RGB[] = [[0.75, 0.2, 0.16], [0.2, 0.55, 0.55], [0.85, 0.62, 0.2], [0.8, 0.78, 0.7], [0.3, 0.34, 0.6], [0.72, 0.45, 0.5]];
/** What falls out when it breaks: which things, and how many at least and at most. */
const INSIDE: Record<string, [string[], number, number]> = {
  case1: [CLOTHES, 2, 3], case2: [CLOTHES, 2, 3], case3: [CLOTHES, 2, 3], case4: [CLOTHES, 2, 3], trunk: [CLOTHES, 3, 4], hatbox: [['hat1', 'hat2', 'hat3', 'hat4'], 1, 1], washbasket: [['sock', 'sockB', 'sockB', 'slippers'], 3, 4], hamper: [['sock', 'sockB', 'slippers', 'sock'], 3, 4], linencart: [['towelsB', 'sock', 'towelsC', 'sockB'], 3, 4],
  books: [['paper'], 2, 3], directories: [['paper'], 2, 3], cabinet: [['paper', 'paper', 'books'], 3, 4], toolcase: [['sock', 'cup1', 'paper'], 2, 2],
};
interface Run { p: Prop; k: string; t: number; /** seconds left */ left: number; n: number; dir: V3; next: number; cool: number; /** when it may turn round again */ stuck: number; /** who is on the way to answer */ by?: Enemy }
/** Bees out of a hive. They go for the nearest machine, otherwise for the ship. */
interface Swarm { c: V3; v: V3; left: number; next: number; sting: number; look: number; at: Enemy | null; hum: Hum; /** height it likes when there is nobody */ y: number }
interface Hum { what: string; p: V3; off?: boolean }

/** Furniture that answers when it is hit: what it does after that. The names are the `use` field in level/props.ts, the sounds are use_<name> and hum_<name>. */
export class Gadgets {
  /** steady noises that belong to a piece of furniture, same form as in the level */ hums: Hum[] = [];
  private runs: Run[] = []; private music = new Map<Prop, Hum>(); private spent = new Set<Prop>(); private record = 0; private station = new Map<Prop, number>(); private extra = 0; private lying: Prop[] = []; private quiet = new Map<Prop, number>(); private calls = { q: [] as Prop[], wait: 0, next: 0 }; /** no telephone rings, a script sets this */ mute = false;

  constructor(private w: World, private all: Props) {
    // records that turn from the start belong to the next gramophone
    for (const h of (w.level.hums ?? []) as Hum[]) if (h.what === 'gramophone') { h.off = false; const g = all.list.filter((p) => p.m === 'gramophone' && p.c.dist(h.p) < 3).sort((a, b) => a.c.dist(h.p) - b.c.dist(h.p))[0]; if (g) this.music.set(g, h); }
  }

  /** Something has touched or hit p. Returns false when this kind has nothing of its own. */
  use(p: Prop, hard = false): boolean {
    const w = this.w, k = p.kind.use!, r = w.rng, busy = this.runs.find((q) => q.p === p);
    switch (k) {
      case 'extinguisher':
        if (this.spent.has(p)) return true; this.spent.add(p); p.hp += 90; w.use('extinguisher', p.c); this.hums.push({ what: 'extinguisher', p: p.c });
        // away from the wall it hangs on, otherwise away from the ship
        { const d = p.loose ? sub(p.c, w.player.p) : p.q.rot(v3(r.range(-0.9, 0.9), 0, 1), v3()); d.y = 0; if (d.len2() < 0.01) d.copy(r.dir()); d.norm(); d.y = 0.3; this.start(p, k, r.range(3.2, 4.4), d.norm()); } return true;
      case 'phone': p.nextUse = w.time + 0.8;
        if (busy) { this.stop(busy); this.quiet.set(p, w.time + 25); w.use('phoneoff', p.c); return true; }
        if ((this.quiet.get(p) ?? -1) < w.time && !this.mute) { this.quiet.set(p, w.time + 25); this.start(p, k, 7.6, Y); this.wave(p); } return true;
      case 'gramophone': p.nextUse = w.time + 1; if (this.music.has(p)) this.silence(p); else { w.use('needle', p.c); this.play(p, ['gramophone', 'gramophone2', 'gramophone3'][this.record++ % 3]); } return true;
      case 'radio': { p.nextUse = w.time + 0.8; const s = ((this.station.get(p) ?? 0) + 1) % 4; this.station.set(p, s); this.silence(p, false); w.use('tune', p.c); if (s) this.play(p, 'radio' + s); return true; }
      case 'typewriter': if (busy) return true; w.use(k, p.c); this.start(p, k, 0.9, Y); return true;
      case 'post': w.use('flap', p.c); this.papers(p, 3); p.nextUse = w.time + 0.8; return true;
      case 'clock': w.use(k, p.c); p.nextUse = w.time + 1.2; if (!this.spent.has(p)) { this.spent.add(p); this.out('duck', p, p.q.rot(v3(0, 0, 1), v3()), 4.2, 2.2, 0.9); w.use('duck', p.c); } return true;
      case 'longcase': w.use(k, p.c); p.nextUse = w.time + 5; return true;
      case 'globe': w.use(k, p.c); if (busy) busy.left = 2.4; else this.start(p, k, 2.4, Y); return true;
      case 'hose': if (busy) return true; w.use('jet', p.c); this.start(p, k, 3, r.dir()); return true;
      case 'espresso': if (busy) return true; w.use(k, p.c); this.start(p, k, 1.6, Y); return true;
      case 'walker': if (busy) return true; w.use('washer-start', p.c); this.hums.push({ what: 'washer', p: p.c }); this.start(p, k, 5, Y); return true;
      // a hole: the air goes out and it flies around the room
      case 'leak': if (!hard) { return true; } if (this.spent.has(p)) return true; this.spent.add(p); p.hp += 60; w.use(k, p.c); this.hums.push({ what: 'leak', p: p.c }); this.start(p, k, r.range(2.2, 3), sub(p.c, w.player.p).norm()); return true;
      case 'water': if (!this.spent.has(p) && hard) { this.spent.add(p); w.use('splash', p.c); w.fx('splash', p.c, { size: 0.3 }); } return true;
      case 'sparks': p.nextUse = w.time + 0.6; w.use('short', p.c); w.fx('sparks', p.c, { size: 0.6 * Math.min(1.5, p.s) }); return true;
      case 'sonar': if (busy) return true; w.use(k, p.c); this.start(p, k, 2.6, Y); return true;
      case 'bees': if (hard) this.bees(p); return true;
      default: return false;
    }
  }
  /** It is broken: whatever it was doing ends. */
  broke(p: Prop) {
    const w = this.w, q = this.runs.find((x) => x.p === p); if (q) this.stop(q); this.silence(p);
    if (p.kind.use === 'extinguisher' && (q || !this.spent.has(p))) { w.use('extinguisher', p.c); for (let i = 0; i < 7; i++) w.fx('spray', p.c, { d: w.rng.dir(), size: 2.2 * p.s }); }
    if (p.kind.use === 'post') this.papers(p, 4); this.spill(p); if (p.kind.use === 'phone') this.wave(p); if (p.kind.use === 'bees') this.bees(p);
  }

  private swarms: Swarm[] = [];
  private bees(p: Prop) { if (this.spent.has(p)) return; this.spent.add(p); const c = p.c.clone().add(v3(0, 0.5, 0)), hum = { what: 'bees', p: c }; if (this.swarms.length > 2) this.swarms[0].left = 0; this.swarms.push({ c, v: v3(0, 3, 0), left: 14, next: 0, sting: 0, look: 0.6, at: null, hum, y: c.y + 2.2 }); this.hums.push(hum); }
  private swarm(s: Swarm, dt: number) {
    const w = this.w, pl = w.player; s.left -= dt; if ((s.look -= dt) < 0) { s.look = 0.4; let d = 40; s.at = null; for (const e of w.enemies) { const l = e.p.dist(s.c); if (e.hp > 0 && l < d && w.bvh.clear(s.c, e.p)) { d = l; s.at = e; } } }
    const to = s.at ? s.at.p : pl.alive && pl.p.dist(s.c) < 40 && w.bvh.clear(s.c, pl.p) ? pl.p.clone().addS(pl.q.fwd(), 2.8).addS(pl.q.right(), 1.7 * Math.cos(s.left * 1.9)).addS(pl.q.up(), 0.4 + 0.7 * Math.sin(s.left * 2.7)) : null, way = to ? sub(to, s.c) : w.rng.dir().add(v3(0, (s.y - s.c.y) * 0.8, 0)), l = way.len(); way.mul(1 / (l || 1));
    s.v.addS(way, 34 * dt).addS(w.rng.dir(), 9 * dt).mul(1 - damp(2.6, dt)); const go = s.v.len() * dt; if (go > 1e-4 && w.bvh.ray(s.c.x, s.c.y, s.c.z, s.v.x * dt / go, s.v.y * dt / go, s.v.z * dt / go, go + 0.4)) s.v.mul(-0.5); else s.c.addS(s.v, dt);
    if (s.at && l < s.at.def.r + 1.4) { s.at.blind = Math.max(s.at.blind, 0.6); if ((s.sting -= dt) <= 0) { s.sting = 0.5; s.at.damage(4, s.c, false); } }
    if ((s.next -= dt) <= 0) { s.next = 0.05; const on = s.at && l < s.at.def.r + 1.4; w.fx('bees', on ? s.at!.p : s.c, { d: on ? s.at!.v : s.v, size: on ? s.at!.def.r + 0.9 : Math.min(1, s.left) }); }
  }
  private start(p: Prop, k: string, left: number, dir: V3) { const q: Run = { p, k, t: 0, left, n: 0, dir: dir.clone(), next: 0, cool: 0, stuck: k === 'leak' ? 0.3 : 0.7 }; this.runs.push(q); return q; }
  private stop(q: Run) { q.left = 0; this.runs = this.runs.filter((x) => x !== q); if (q.k === 'extinguisher' || q.k === 'walker' || q.k === 'leak') this.hush(q.p); if (q.k === 'extinguisher' || q.k === 'leak') q.p.hp = Math.min(q.p.hp, q.p.kind.hp); }
  private hush(p: Prop) { this.hums = this.hums.filter((h) => h.p !== p.c); }
  private play(p: Prop, what: string) { const h = { what, p: p.c }; this.music.set(p, h); this.hums.push(h); }
  private silence(p: Prop, loud = true) { const h = this.music.get(p); if (!h) return; h.off = true; this.music.delete(p); this.hums = this.hums.filter((x) => x !== h); if (loud) this.w.use('scratch', p.c); }
  /** Somebody hits a telephone: the others nearby start to ring, the closest first, and one at the far end is the last. Not during a fight and not while somebody talks. */
  private wave(from: Prop) {
    const w = this.w, c = from.c, B = this.calls; if (this.mute || B.q.length || w.time < B.next || w.talking || w.enemies.some((e) => e.hp > 0 && e.mode === 'fight' && e.p.dist(w.player.p) < 24)) return;
    const l = this.all.list.filter((x) => x.m === 'phone' && !x.gone && x !== from && x.c.dist(c) < 30).sort((a, b) => a.c.dist(c) - b.c.dist(c)), n = Math.min(26, l.length); if (!n) return;
    B.next = w.time + 14; B.wait = 0.25; B.q = Array.from({ length: n }, (_, i) => l[Math.round((i * (l.length - 1)) / Math.max(1, n - 1))]);
  }
  get ringing() { return this.calls.q.length > 0; }
  /** A telephone that rings near a calm machine. It goes on ringing until the machine is there, but not for ever. */
  call(e: Enemy): Prop | null {
    for (const q of this.runs) if (q.k === 'phone' && q.t < 22 && (!q.by || q.by === e || q.by.mode !== 'idle' || q.by.hp <= 0) && q.p.c.dist(e.p) < 30 && (!e.post || q.p.c.dist(e.post.c) < 45)) { q.by = e; q.left = Math.max(q.left, 2.5); return q.p; } return null;
  }
  /** Who picks it up hears nothing. */
  answer(p: Prop) { const q = this.runs.find((x) => x.p === p && x.k === 'phone'); if (!q) return; this.stop(q); this.quiet.set(p, this.w.time + 40); this.w.use('phoneoff', p.c); }
  called(e: Enemy) { return this.runs.find((q) => q.by === e && q.p.c.dist(e.p) < 12)?.p ?? null; }
  private hop(p: Prop, v: number) { if (p.fixed || p.held) return; this.all.wake(p); p.v.y += v; p.av.addS(this.w.rng.dir(), v * 1.4); }
  /** Something comes out of it. The oldest thing that nobody is near to goes when there are too many. */
  private out(m: string, p: Prop, d: V3, v: number, up: number, s: number, tint?: RGB) { this.toss(m, p.c.clone().addS(d, 0.1 + p.box.h.z * 1.2), d, v, up, s * Math.min(2, p.s), tint); }
  /** A loose piece at a place, flying along d. */
  toss(m: string, at: V3, d: V3, v: number, up: number, s: number, tint?: RGB) {
    const w = this.w, L = this.lying; if (this.extra++ > IN_ALL) return; if (L.length >= LYING) { const far = L.findIndex((x) => x.gone || x.c.dist(w.player.p) > 14), o = L.splice(Math.max(0, far), 1)[0]; if (!o.gone) this.all.hide(o); }
    const c = this.all.add({ m, p: at, s, tint }); L.push(c); this.all.wake(c); c.v.copy(d).mul(v).add(v3(0, up, 0)); c.av.copy(w.rng.dir()).mul(7);
  }
  private papers(p: Prop, n: number) { const r = this.w.rng; for (let i = 0; i < n; i++) { const d = p.q.rot(v3(r.range(-0.5, 0.5), 0, 1), v3()).norm(); this.out('paper', p, d, r.range(2, 5), r.range(2, 4.5), 1); } }
  /** It bursts, and what was inside flies out. */
  private spill(p: Prop) {
    const I = INSIDE[p.m]; if (!I || p.held || this.all.awake.length > 70) return; const w = this.w, r = w.rng, n = I[1] + r.int(I[2] - I[1] + 1), at = r.int(I[0].length); if (p.kind.what === 'leather') w.use('latch', p.c);
    for (let i = 0; i < n; i++) { const m = I[0][(at + i) % I[0].length], d = r.dir(); d.y = Math.abs(d.y) * 0.4; d.norm(); if (isProp(m)) this.out(m, p, scale(d, 0.6), r.range(3, 7), r.range(1.5, 4), 1, m === 'paper' || m === 'duck' ? undefined : r.pick(COLORS)); }
  }

  step(dt: number) {
    if (this.music.size) for (const [p, h] of this.music) if (p.gone || (p.awake && p.q.up().y < 0.4)) { void h; this.silence(p); }
    const w = this.w, r = w.rng, B = this.calls;
    if (B.q.length && (B.wait -= dt) <= 0) { const p = B.q.shift()!; B.wait = B.q.length === 1 ? 1.5 : 0.12; if (!p.gone) { w.use('phone', p.c); this.hop(p, 0.8); } }
    for (const s of this.swarms) this.swarm(s, dt); if (this.swarms.some((s) => s.left <= 0)) { this.hums = this.hums.filter((h) => !this.swarms.some((s) => s.hum === h && s.left <= 0)); this.swarms = this.swarms.filter((s) => s.left > 0); }
    if (!this.runs.length) return; let jets = 0;
    for (const q of [...this.runs]) {
      const p = q.p; q.t += dt; q.left -= dt; q.cool -= dt; if (p.gone || q.left <= 0) { this.stop(q); continue; }
      if (p.held) continue; const up = p.q.up(), free = !p.fixed;
      if (q.k === 'leak') {
        if (free) { this.all.wake(p); p.age = Math.min(p.age, 2); if (p.v.len() < 2 && q.t > q.stuck) { q.stuck = q.t + 0.35; q.dir.copy(r.dir()); q.dir.y = Math.abs(q.dir.y) + 0.3; q.dir.norm(); } const f = 1 - 0.13 * dt; p.s *= f; p.r *= f; p.off.mul(f); p.box.h.mul(f); q.dir.addS(r.dir(), 11 * dt).norm(); q.dir.y += (0.25 - q.dir.y) * damp(2, dt); p.v.addS(q.dir, 42 * dt * Math.min(1, q.left)).mul(1 - damp(2.6, dt)); p.v.y += 9.6 * dt; p.av.addS(up, 60 * dt).mul(1 - damp(2.5, dt)); }
      } else if (q.k === 'sonar') {
        // under way for two seconds
        if (!q.n && q.left < 1.2) { q.n = 1; w.use('sonar', p.c); } if (free) { this.all.wake(p); p.v.addS(p.q.fwd(), -7 * dt); p.v.y += 4 * dt; }
      } else if (q.k === 'extinguisher') {
        // flies bottom first, like a balloon that somebody let go of
        if (free) {
          this.all.wake(p); p.age = Math.min(p.age, 2); const nose = scale(up, -1), sp = p.v.len(); if (!q.n) { q.n = 1; p.v.y += 3.4; }
          if (sp > 4) q.dir.lerp(scale(p.v, 1 / sp), damp(4, dt)).norm(); q.dir.addS(r.dir(), 5 * dt).norm(); q.dir.y += (0.1 + 0.4 * Math.sin(q.t * 2.6) - q.dir.y) * damp(3, dt);
          // stuck at a wall or in a corner: it turns and tries the other way
          if (sp < 2.5 && q.t > q.stuck) { q.stuck = q.t + 0.5; q.dir.mul(-1).addS(r.dir(), 0.7); q.dir.y = 0.7; q.dir.norm(); p.v.y += 2.2; }
          const turn = q.t < 0.5 || sp < 3 ? 120 : 46, push = Math.max(0, Math.min(1, (nose.dot(q.dir) + 0.35) * 1.2)) * Math.min(1, q.left * 1.5);
          p.av.addS(cross(nose, q.dir), turn * dt).mul(1 - damp(3.2, dt)); p.v.addS(nose, 36 * dt * push); p.v.y += 9.4 * dt * push; p.v.mul(1 - damp(1.9, dt));
          if (q.cool <= 0 && sp > 6) for (const e of w.enemies) if (e.hp > 0 && e.p.dist(p.c) < e.def.r + p.r + 0.15) { q.cool = 0.5; e.damage(16, p.c, false); e.v.addS(p.v, 0.35); w.ev.push({ t: 'knock', what: 'metal', p: p.c.clone(), v: 9 }); p.v.mul(-0.6); break; }
        }
        if (jets++ < MAXJETS && (q.next -= dt) <= 0) { q.next = 0.028; w.fx('spray', p.c.clone().addS(up, p.box.h.y), { d: up, size: p.s }); }
      } else if (q.k === 'phone') {
        // four rings, and it hops with every one of them
        if ((q.next -= dt) <= 0) { q.next = 1.9; w.use('phonering', p.c); this.hop(p, 1.1); }
      } else if (q.k === 'typewriter') { if (!q.n && q.left < 0.25) { q.n = 1; this.papers(p, 1); }
      } else if (q.k === 'globe') { if (free) { this.all.wake(p); p.av.x *= 1 - damp(6, dt); p.av.z *= 1 - damp(6, dt); p.av.addS(cross(up, Y), 40 * dt); p.av.y = 15 * Math.min(1, q.left / 1.6); }
      } else if (q.k === 'hose') { if ((q.next -= dt) <= 0) { q.next = 0.07; q.dir.addS(r.dir(), 0.5); q.dir.y = Math.max(0.4, q.dir.y); q.dir.norm(); w.fx('jet', p.c.clone().addS(up, p.box.h.y), { d: q.dir, size: 0.5 * p.s }); }
      } else if (q.k === 'espresso') { if ((q.next -= dt) <= 0) { q.next = 0.16; w.fx('spray', p.c.clone().addS(up, p.box.h.y * 0.6), { d: p.q.rot(v3(r.range(-0.6, 0.6), 0.5, 1), v3()).norm(), size: 1.1 * p.s }); }
      } else if (q.k === 'walker') { if (free && (q.next -= dt) <= 0) { q.next = 0.16; this.all.wake(p); p.v.add(v3(r.range(-1.3, 1.3), 0.9, r.range(-1.3, 1.3))); p.av.addS(cross(up, Y), 4).addS(r.dir(), 0.8); } }
    }
  }
}
