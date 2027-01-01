import { V3, cross, damp, scale, sub, v3 } from '../core/math';
import type { RGB } from '../level/types';
import type { Prop, Props } from './props';
import type { World } from './world';

const Y = v3(0, 1, 0), MAXJETS = 6, LOOSE = 40;
interface Run { p: Prop; k: string; t: number; /** seconds left */ left: number; n: number; dir: V3; next: number; cool: number; /** when it may turn round again */ stuck: number }
interface Hum { what: string; p: V3; off?: boolean }

/** Furniture that answers when it is hit: what it does after that. The names are the `use` field in level/props.ts, the sounds are use_<name> and hum_<name>. */
export class Gadgets {
  /** steady noises that belong to a piece of furniture, same form as in the level */ hums: Hum[] = [];
  private runs: Run[] = []; private music = new Map<Prop, Hum>(); private spent = new Set<Prop>(); private record = 0; private station = new Map<Prop, number>(); private extra = 0; private quiet = new Map<Prop, number>(); private calls = { q: [] as Prop[], wait: 0, next: 0 }; /** no telephone rings, a script sets this */ mute = false;

  constructor(private w: World, private all: Props) {
    // records that turn from the start belong to the next gramophone
    for (const h of (w.level.hums ?? []) as Hum[]) if (h.what === 'gramophone') { h.off = false; const g = all.list.filter((p) => p.m === 'gramophone' && p.c.dist(h.p) < 3).sort((a, b) => a.c.dist(h.p) - b.c.dist(h.p))[0]; if (g) this.music.set(g, h); }
  }

  /** Something has touched or hit p. Returns false when this kind has nothing of its own. */
  use(p: Prop): boolean {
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
      case 'clock': w.use(k, p.c); p.nextUse = w.time + 1.2; if (!this.spent.has(p) && this.extra < LOOSE) { this.spent.add(p); this.out('duck', p, p.q.rot(v3(0, 0, 1), v3()), 4.2, 2.2, 0.9); w.use('duck', p.c); } return true;
      case 'longcase': w.use(k, p.c); p.nextUse = w.time + 5; return true;
      case 'globe': w.use(k, p.c); if (busy) busy.left = 2.4; else this.start(p, k, 2.4, Y); return true;
      case 'hose': if (busy) return true; w.use('jet', p.c); this.start(p, k, 3, r.dir()); return true;
      case 'espresso': if (busy) return true; w.use(k, p.c); this.start(p, k, 1.6, Y); return true;
      case 'walker': if (busy) return true; w.use('washer-start', p.c); this.hums.push({ what: 'washer', p: p.c }); this.start(p, k, 5, Y); return true;
      default: return false;
    }
  }
  /** It is broken: whatever it was doing ends. */
  broke(p: Prop) {
    const w = this.w, q = this.runs.find((x) => x.p === p); if (q) this.stop(q); this.silence(p);
    if (p.kind.use === 'extinguisher' && (q || !this.spent.has(p))) { w.use('extinguisher', p.c); for (let i = 0; i < 7; i++) w.fx('spray', p.c, { d: w.rng.dir(), size: 2.2 * p.s }); }
    if (p.kind.use === 'post') this.papers(p, 4); if (p.kind.use === 'phone') this.wave(p);
  }

  private start(p: Prop, k: string, left: number, dir: V3) { const q: Run = { p, k, t: 0, left, n: 0, dir: dir.clone(), next: 0, cool: 0, stuck: 0.7 }; this.runs.push(q); return q; }
  private stop(q: Run) { q.left = 0; this.runs = this.runs.filter((x) => x !== q); if (q.k === 'extinguisher' || q.k === 'walker') this.hush(q.p); if (q.k === 'extinguisher') q.p.hp = Math.min(q.p.hp, q.p.kind.hp); }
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
  private hop(p: Prop, v: number) { if (p.fixed || p.held) return; this.all.wake(p); p.v.y += v; p.av.addS(this.w.rng.dir(), v * 1.4); }
  /** Something comes out of it. */
  private out(m: string, p: Prop, d: V3, v: number, up: number, s: number, tint?: RGB) { this.extra++; const c = this.all.add({ m, p: p.c.clone().addS(d, 0.1 + p.box.h.z * 1.2), s: s * Math.min(2, p.s), tint }); this.all.wake(c); c.v.copy(d).mul(v).add(v3(0, up, 0)); c.av.copy(this.w.rng.dir()).mul(7); return c; }
  private papers(p: Prop, n: number) { const r = this.w.rng; for (let i = 0; i < n && this.extra < LOOSE; i++) { const d = p.q.rot(v3(r.range(-0.5, 0.5), 0, 1), v3()).norm(); this.out('paper', p, d, r.range(2, 5), r.range(2, 4.5), 1); } }

  step(dt: number) {
    if (this.music.size) for (const [p, h] of this.music) if (p.gone || (p.awake && p.q.up().y < 0.4)) { void h; this.silence(p); }
    const w = this.w, r = w.rng, B = this.calls;
    if (B.q.length && (B.wait -= dt) <= 0) { const p = B.q.shift()!; B.wait = B.q.length === 1 ? 1.5 : 0.12; if (!p.gone) { w.use('phone', p.c); this.hop(p, 0.8); } }
    if (!this.runs.length) return; let jets = 0;
    for (const q of [...this.runs]) {
      const p = q.p; q.t += dt; q.left -= dt; q.cool -= dt; if (p.gone || q.left <= 0) { this.stop(q); continue; }
      if (p.held) continue; const up = p.q.up(), free = !p.fixed;
      if (q.k === 'extinguisher') {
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
