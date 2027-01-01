import { Quat, V3, clamp, cross, damp, lerp, smooth, sub, v3 } from '../core/math';
import type { Lamp, Thing, World } from '../sim/world';
import type { Path } from './builder';
import { ZONE } from './baths-rooms';

/** Track of a fish: an oval around the glass tunnel, over it at the ends and beside it in the middle. */
interface Track { a: number; b: number; y: number; h: number; s: number; o: number; c: V3; w: number; off: V3 }
/** Place around the axis of the tunnel: along x, angle (0 is beside it, a quarter turn is above it), distance. */
interface Round { x: number; a: number; r: number }
const PI = Math.PI, TAU = PI * 2, turn = (a: number) => a - TAU * Math.round(a / TAU);
/** seconds: all small fish are there, they leave again, the big one comes, it is gone, the feeder works again */
export const FEED = { full: 4.6, leave: 13.5, come: 15, gone: 36, end: 38, again: 66 };

const IDLE = (i: number) => 75.5 + i * 4.6;

/** The aquarium: 49 fish on tracks, and a feeder that makes all of them forget their tracks for a while. Nothing here can hurt or stop anybody. */
export class Shoal {
  /** seconds since the food came, -1: nothing going on */ T = -1;
  private fish: Thing[]; private axis: Path; private t = 0; private rest = 0; private asked = false; private cx = 80; private dark = false; private shown: boolean | undefined;
  /** place of the whale shark on its oval, which half turn it takes over the tunnel, and its speed until then */ private k = 0; private half = 0; private rate = 0; private swing = 0; private swingV = 0; private knock = 0; private food: Thing[]; private rings: Thing[]; private belly: Lamp | undefined; private dt = 1 / 30;

  constructor(private w: World) {
    this.fish = w.things.filter((t) => t.data.swim); this.axis = w.level.paths.glass; this.food = w.things.filter((t) => t.id.startsWith('food')); this.rings = w.things.filter((t) => t.id.startsWith('sardines')); this.belly = w.lamps.find((l) => l.id === 'belly');
    this.rings.forEach((f, i) => { f.data.a = i * 0.9; f.data.v = 0.1; f.data.x = IDLE(i); f.data.r = 1.36; });
    for (const f of this.fish) f.data.dir = undefined; this.k = (this.fish[0].data.swim as Track).o; this.swim();
  }
  get ready() { return this.T < 0 && this.rest <= 0 && !this.asked; }

  /** Somebody shot the feeder or flew into its ring. */
  pull(hard: number) {
    const w = this.w, ring = w.thing('feedring'); this.swingV += hard; if (this.knock > 0) return; this.knock = 0.6;
    if (!this.ready) { w.use('chain', ring.p); return; } this.asked = true; w.use('valve', ring.p);
  }

  /** Out of sight they are not drawn: 50 fish and the grains were drawn through the walls of every room. */
  show(on: boolean) { if (on === this.shown) return; this.shown = on; for (const f of this.fish) f.visible = on; for (const f of this.rings) f.visible = on; for (const f of this.food) f.visible = on && this.T >= 0; }

  step(dt: number, near: boolean) {
    const w = this.w; this.t += dt; this.rest = Math.max(0, this.rest - dt); this.knock -= dt;
    // it waits until nobody speaks and nobody shoots
    if (this.asked && this.knock < 0 && !w.talking && !w.enemies.some((e) => e.hp > 0 && e.mode === 'fight')) { this.asked = false; this.T = 0; this.rest = FEED.again; this.cx = this.ahead(); this.start(); }
    if (this.T >= 0) this.feeding(dt); if (!near) return;
    { // the ring hangs on a chain
      const ring = w.thing('feedring'), a = ring.data.at as V3; this.swingV += (-this.swing * 26 - this.swingV * 1.1) * dt; this.swing = clamp(this.swing + this.swingV * dt, -0.9, 0.9); ring.q = Quat.axis(1, 0, 0, this.swing);
      const down = this.asked || (this.T >= 0 && this.T < 1) ? 0.3 : 0; ring.p.set(a.x, ring.p.y + (a.y - down - ring.p.y) * damp(9, dt), a.z); ring.glow += ((this.ready ? 1 : 0.06) - ring.glow) * damp(3, dt);
      if (w.zone === ZONE.aquarium && w.player.alive && w.player.p.dist(v3(a.x, a.y - 0.75, a.z)) < w.flight.radius + 0.5 && this.knock <= 0) this.pull(1.5 + w.player.v.len() * 0.15);
    }
    this.dt = dt; this.swim(); this.swarm(dt);
  }

  /** The fish gather a little ahead of the ship, where the pilot is looking. */
  private ahead() { const p = this.w.player, f = p.q.fwd(); return clamp(p.p.x + f.x * 8, 65, 93); }
  /** Middle of the tunnel at a given x. */
  private mid(x: number) { const P = this.axis.pts; let i = 0; while (i < P.length - 2 && P[i + 1].x < x) i++; const a = P[i], b = P[i + 1], k = clamp((x - a.x) / (b.x - a.x), 0, 1); return v3(x, lerp(a.y, b.y, k), lerp(a.z, b.z, k)); }
  private round(p: V3): Round { const m = this.mid(p.x), y = p.y - m.y, z = p.z - m.z; return { x: p.x, a: Math.atan2(y, z), r: Math.hypot(y, z) }; }
  private place(c: Round) { const m = this.mid(c.x); return v3(c.x, m.y + Math.sin(c.a) * c.r, m.z + Math.cos(c.a) * c.r); }

  private start() {
    // every school begins on the side where it is right now, the schools share the circle
    const small = this.fish.filter((f) => f.scale > 2), schools = [0, 1, 2, 3, 4, 5].map((n) => small.slice(n * 8, n * 8 + 8)), at = schools.map((l, n) => ({ n, a: this.round(l[3].p).a })).sort((a, b) => a.a - b.a);
    const e = at.map((x, j) => x.a - j * (TAU / 6)), base = Math.atan2(e.reduce((m, a) => m + Math.sin(a), 0), e.reduce((m, a) => m + Math.cos(a), 0));
    this.fish.forEach((f, i) => { f.data.late = 0.8; f.data.diff = undefined; f.data.a0 = this.round(f.p).a - 1; f.data.slot = i * 1.1; });
    at.forEach((x, j) => schools[x.n].forEach((f, k) => { f.data.late = k * 0.14 + x.n * 0.1; f.data.a0 = base + j * (TAU / 6) + (k - 3.5) * 0.17 - 1.9; f.data.slot = x.n + k * 0.17; }));
    for (const f of this.food) f.visible = this.shown !== false; this.w.use('splash', this.w.thing('feeder').p); this.w.emitter('feed').on = true;
    // the whale shark swims on to the next end of its oval and is there in time
    const s = (this.fish[0].data.swim as Track).s; this.half = Math.ceil((this.k + 0.06 * FEED.come) / PI); this.rate = (this.half * PI - this.k) / FEED.come; if (this.rate > 2.2 * s) this.rate = 2.2 * s;
  }

  private feeding(dt: number) {
    const w = this.w; this.T += dt; const T = this.T, x = w.player.p.x; this.cx += (this.ahead() - this.cx) * damp(0.5, dt);
    // while nobody is on a track: each school gets the place on its oval that is close to where it will leave the circle
    if (T > 10 && T - dt <= 10) { let move = 0; this.fish.forEach((f, i) => {
      if (!i) return; if (i < 6 || (i - 6) % 8 === 0) {
        const s = f.data.swim as Track, late = (f.data.late as number) * 1.6 + 2.6, keep = this.T; this.T = FEED.leave + late; const g = this.place(this.goal(f, i)); this.T += 0.2; const g2 = this.place(this.goal(f, i)); this.T = keep; const v = sub(g2, g).norm(); let best = 1e9, k = 0;
        for (let n = 0; n < 72; n++) { const q = (n / 72) * TAU, p = this.track(s, q), h = sub(this.track(s, q + Math.sign(s.s) * 0.02), p).norm(), c = p.dist(g) - 5 * h.dot(v); if (c < best) { best = c; k = q; } }
        move = k - (s.o + (this.t + FEED.leave + late - 10) * s.s);
      } f.data.move = ((f.data.move as number) ?? 0) + move; }); }
    // pellets slide over the glass roof to both sides and sink
    this.food.forEach((f, i) => {
      const s = i % 2 ? 1 : -1, k = T - 0.25 - Math.floor(i / 2) * 1.1; if (k < 0) { f.p.y = -50; return; }
      const a = PI / 2 - s * (0.12 + Math.min(1.55, k * 0.3)), m = this.place({ x: w.thing('feeder').p.x + (Math.floor(i / 2) - 1) * 1.3 * Math.min(1, k * 0.5), a, r: 5.3 + Math.min(1.4, k * 0.35) }); m.y -= Math.max(0, k - 5) * 0.9;
      f.p.copy(m); f.q = Quat.axis(0.3, 1, 0.2 * s, k * 0.35 + i); f.scale = Math.max(0.02, smooth(0, 0.8, k) * (1 - smooth(6, 13, k))); if (k > 13) f.visible = false;
    });
    if (T > 4) w.emitter('feed').on = false;
    // its shadow
const over = T > FEED.come && T < FEED.gone && Math.abs(this.fish[0].p.x - x) < 14;
    if (this.belly) { this.belly.on = over; const m = this.mid(clamp(lerp(x, this.fish[0].p.x, 0.5), 52, 110)); this.belly.p.set(m.x, m.y + 4.9, m.z); }
    if (over && !this.dark) { this.dark = true; w.power(ZONE.aquarium, 0.62, 3); w.use('hull-creak', this.fish[0].p); w.shake(0.12); }
    if (!over && this.dark) { this.dark = false; w.power(ZONE.aquarium, 1, 4); }
    if (T > FEED.end) { this.T = -1; for (const f of this.food) f.visible = false; }
  }

  /** Four rings of sardines around the tunnel. They close in on the food and turn fast. Each ring has a gap, and when the big one comes, all gaps stand above the tunnel. */
  private swarm(dt: number) {
    const T = this.T, close = T < 0 ? 0 : smooth(0.6, 4.4, T) * (1 - smooth(FEED.gone - 3, FEED.end + 0, T)), fast = T < 0 ? 0 : smooth(0.6, 3.6, T) * (1 - smooth(FEED.leave, FEED.leave + 2.5, T));
    this.rings.forEach((f, i) => {
      const d = f.data as { a: number; v: number; x: number; r: number; to?: number; from?: number }, away = T > FEED.leave ? smooth(FEED.leave, FEED.come + 3, T) : 0;
      if (T > FEED.leave && T < FEED.gone) { // turn on until the gap is on top, and stay there
        const D = 4.6; if (d.to === undefined) { d.from = d.a; d.to = Math.ceil((d.a + 1.3) / TAU) * TAU; } const u = clamp((T - FEED.leave) / D, 0, 1), v0 = (0.1 + 0.72) * D, u2 = u * u, u3 = u2 * u;
        d.a = (2 * u3 - 3 * u2 + 1) * d.from! + (u3 - 2 * u2 + u) * v0 + (3 * u2 - 2 * u3) * d.to;
      } else { d.to = undefined; d.v += (0.1 + fast * (0.72 + (i % 2) * 0.1) - d.v) * damp(1.5, dt); d.a += d.v * dt; }
      d.x += (lerp(IDLE(i), this.cx + (i - 1.5) * 4.7, close) - d.x) * damp(1.2, dt); d.r += (lerp(1.36, 1 + away * 0.16, close) - d.r) * damp(1.8, dt);
      const x = clamp(d.x, 60, 102), m = this.mid(x), ax = sub(this.mid(x + 0.5), this.mid(x - 0.5)).norm(); f.p.copy(m); f.scale = d.r + Math.sin(this.t * 0.9 + i * 1.7) * 0.025; f.q = Quat.look(ax).mul(Quat.axis(0, 0, 1, -d.a));
    });
  }

  /** The oval bends with the tunnel, otherwise it would touch the glass where the tunnel turns. */
  private track(d: Track, k: number) { const c = Math.cos(k), x = d.c.x + c * d.a + d.off.x, m = this.mid(clamp(x, 50, 112)); return v3(x, d.y + d.h * (c * c) + Math.sin(k * 3 + d.o) * d.w + d.off.y + (m.y - 10.7) * 0.8, d.c.z + Math.sin(k) * d.b + d.off.z + (m.z + 25) * 0.8); }
  /** How much a fish has left its track, 0 to 1. */
  private away(late: number) { const T = this.T; return T < 0 ? 0 : smooth(0.4 + late, FEED.full + late, T) * (1 - smooth(FEED.leave + late * 1.6, FEED.leave + 5.5 + late * 1.6, T)); }
  /** Where it goes meanwhile. */
  private goal(f: Thing, i: number): Round {
    const T = this.T, d = f.data;
    const big = f.scale < 2, o = d.slot as number, a = (d.a0 as number) + T * (big ? 0.38 : 0.78) + Math.sin(T * 0.9 + o * 3) * 0.12;
    return { x: this.cx + Math.sin(a * 0.5 + o * 2) * (big ? 9 : 5.5) + Math.sin(T * 1.7 + o * 5) * 0.4, a, r: (big ? 9.8 : 6.7 + ((i * 0.37) % 1) * 1.9) + Math.sin(T * 1.3 + o * 4) * 0.3 };
  }

  /** Puts every fish in its place, head first. */
  swim() {
    const t = this.t, ship = this.w.player.p.x, big = this.fish[0].data.swim as Track, pass = this.T > 0 && this.k > (this.half - 0) * PI && this.k < (this.half + 1) * PI;
    this.k += this.dt * (pass ? PI / (FEED.gone - FEED.come) : this.T > 0 && this.k <= this.half * PI ? this.rate : big.s);
    this.fish.forEach((f, i) => {
      const d = f.data, s = d.swim as Track, k = i ? s.o + ((d.move as number) ?? 0) + t * s.s : this.k, p = this.track(s, k), e = i ? this.away((d.late as number) ?? 0) : 0; let dir: V3;
      if (e > 0) {
        // along a circle around the tunnel, never through it
        const c = this.round(p), g = this.goal(f, i); let diff = turn(g.a - c.a); if (e < 0.999 && d.diff !== undefined) diff = (d.diff as number) + turn(diff - (d.diff as number)); d.diff = diff;
        p.copy(this.place({ x: lerp(c.x, g.x, e), a: c.a + diff * e, r: lerp(c.r, g.r, e) }));
      }
      let roll = 0;
      if (!i && pass) { // straight over the tunnel instead of around it
        const u = k / PI - this.half, h = smooth(0, 0.34, u) * (1 - smooth(0.66, 1, u)), c = this.round(p), want = PI / 2 + Math.sin((u - 0.5) * 3) * 0.3;
        const g = smooth(0, 0.2, u) * (1 - smooth(0.8, 1, u)), low = smooth(0.06, 0.48, u) * (1 - smooth(0.52, 0.94, u)); p.copy(this.place({ x: c.x, a: c.a + turn(want - c.a) * g, r: lerp(c.r, lerp(11, 8.5, low), g) })); roll = h * Math.exp(-(((p.x - ship) / 13) ** 2));
      }
      { const c = this.round(p), near = 5.75 + (!i ? 3.1 : d.flat ? 2.6 : i < 6 ? 0.9 : 0.35); if (c.r < near + 3 && p.x > 49 && p.x < 113) { c.r = 0.5 * (c.r + near + Math.sqrt((c.r - near) ** 2 + 0.3)); p.copy(this.place(c)); } } // never through the glass
      const v = sub(p, f.p), l = v.len();
      if ((e > 0 || !i) && d.dir && l > 1e-4 && l < 3) { dir = (d.dir as V3).clone(); dir.addS(v.mul(1 / l).addS(dir, -1), damp(f.scale < 2 ? 2.5 : 7, this.dt)).norm(); }
      else { dir = sub(this.track(s, k + Math.sign(s.s) * 0.02), this.track(s, k)).norm(); if (d.dir && d.back) { const b = d.dir as V3; dir = b.clone().addS(sub(dir, b), damp(2.5, this.dt)).norm(); } }
      if (e > 0) d.back = 2; else if (d.back) { d.back = (d.back as number) - this.dt; if ((d.back as number) <= 0) d.back = 0; }
      d.dir = dir; f.p.copy(p); const busy = i > 0 ? e : 0, wag = Math.sin(t * (6 / f.scale) * (1 + busy * 1.5) + s.o * 9) * (0.07 + busy * 0.05);
      // the big one rolls on its side above the ship and has a look
      let up = v3(0, 1, 0); if (roll > 0.001) { const out = sub(p, this.mid(p.x)).norm(), flat = cross(dir, out).norm(); if (flat.z < 0) flat.mul(-1); up = v3(0, 1, 0).mul(1 - roll).addS(flat, roll).norm(); }
      f.q = Quat.look(dir, up).mul(Quat.axis(0, 1, 0, PI / 2 + wag)); if (d.flat) f.q.mul(Quat.axis(1, 0, 0, PI / 2 + Math.sin(t * 0.7 + s.o) * 0.16)); // their heads are at +x, the manta lies flat
    });
  }
}
