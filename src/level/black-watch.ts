import { Quat, V3, clamp, cross, damp, sub, v3 } from '../core/math';
import type { Lamp, Thing, World } from '../sim/world';

/** Something that shines and has to be out at night. */
export interface Glim { key: string; p: V3; flare: boolean; out(): void }
export interface Box { lo: V3; hi: V3 }
/** Meters that a man with a post goes further for a lamp than the man on patrol. */
const EAGER = 30;
export interface WatchDef { id: string; area: Box; /** walks this loop */ route?: V3[]; /** or stands here and looks there */ post?: { p: V3; look: V3 }; /** goes here too when a lamp burns, but only through an open door */ errand?: Box }
/** Turning lamp in the shaft: sees nothing itself, but whoever is in its light can be seen. */
export interface Beacon { lamp: string; lens: string; turn: number; a: number }

type Mode = 'round' | 'glim' | 'chase' | 'search' | 'back' | 'blind';
const PALE = [1, 0.93, 0.76], AMBER = [1, 0.6, 0.18], RED = [1, 0.2, 0.08];
/** How strong the visible beam may be: whoever looks straight into a lamp from close by sees the lamp, not a white picture. */
const glare = (L: Lamp, p: V3) => { const to = sub(p, L.p), l = to.len(), c = Math.cos(((L.angle ?? 20) * Math.PI) / 180), k = clamp((to.dot(L.spot!) / (l || 1) - (c - 0.05)) / 0.05, 0, 1); return 1 - k * (1 - clamp((l - 4) / 40, 0.06, 0.8)); };
const inside = (b: Box, p: V3) => p.x > b.lo.x && p.x < b.hi.x && p.y > b.lo.y && p.y < b.hi.y && p.z > b.lo.z && p.z < b.hi.z;

/**
 * Lamplighter. It has one order for the night: every light has to be out. It sees what is in the cone of its own lamp,
 * and it sees everything that shines. It switches lamps off, puts out flares, and tries to put out ships.
 */
export class Lighter {
  p: V3; v = v3(); d = v3(0, 0, -1); mode: Mode = 'round'; t = 0; notice = 0; sees = false; inCone = false; glim: Glim | null = null; dwell = 0;
  last = v3(); private i = 0; private path: V3[] = []; private pathT = 0; private warn = 0; private fireT = 1; private blindT = 0; private los = false; private heard = false; private n = v3(); private sway: number; private tick: number;
  lamp: Lamp; thing: Thing; eye: Thing;
  constructor(private w: World, private night: Night, public def: WatchDef, k: number) {
    this.p = (def.post?.p ?? def.route![0]).clone(); if (def.post) this.d.copy(def.post.look).norm(); this.lamp = w.lamp(def.id); this.thing = w.thing(def.id); this.eye = w.thing(def.id + 'eye'); this.sway = k * 1.7; this.tick = k;
  }
  /** Is it where it belongs? Doors stay shut as long as their guard is there. */
  get home() { return !!this.def.post && this.p.dist(this.def.post.p) < 7; }

  /** Out of its own rooms, or on the way: then doors have to open for it. */
  get abroad() { return !!this.def.errand && ((!!this.glim && !inside(this.def.area, this.glim.p)) || !inside(this.def.area, this.p)); }
  /** May it go to a light at this place? */
  may(p: V3) { return inside(this.def.area, p) || (!!this.def.errand && this.night.open() && inside(this.def.errand, p)); }

  /** Is this point in the light of its lamp? Walls are not checked. */
  lights(p: V3, spare = 0) { const l = p.dist(this.p); return this.mode !== 'blind' && l < this.night.range && sub(p, this.p).dot(this.d) / (l || 1) > this.night.cos - spare; }

  step(dt: number) {
    const w = this.w, N = this.night, pl = w.player, D = w.diff; this.t += dt; this.sway += dt;
    const to = sub(pl.p, this.p), l = to.len(), here = inside(this.def.area, pl.p) || (!!this.def.errand && !inside(this.def.area, this.p) && inside(this.def.errand, pl.p));
    if ((this.tick = (this.tick + 1) % 6) === 0) this.los = pl.alive && here && l < 70 && w.bvh.clear(this.p, pl.p) && !w.squad.doorBetween(this.p, pl.p);
    this.inCone = this.los && this.lights(pl.p);
    if (this.mode === 'blind') { if ((this.blindT -= dt) <= 0) this.set('search'); }
    // seeing: in the cone, or anywhere in sight while something shines on the ship
    const shines = this.los && !this.inCone && (N.lit && l < N.range * 1.5), fill = D.react * 1.25 + 0.15;
    this.notice = clamp(this.notice + (this.mode === 'blind' ? -dt : this.inCone ? dt / fill : shines && this.mode !== 'glim' ? dt / (fill * (N.inBeam >= 0 ? 1.1 : 2.6)) : -dt * 0.45), 0, 1); this.sees = this.inCone && this.notice >= 1;
    if (this.mode !== 'blind') {
      if (this.notice >= 1 && this.mode !== 'chase' && !(this.glim?.flare)) { this.set('chase'); this.warn = 0; this.fireT = 0.25 + D.react; N.seen(this); }
      if (this.los && (this.inCone || shines)) { if (this.mode === 'chase' || this.notice > 0.4) this.last.copy(pl.p); if (shines && (this.mode === 'round' || this.mode === 'back') && !this.def.post && this.notice > 0.3) this.set('search'); }
      // every light has to be out: lamps and flares come before ships
      if (!this.glim && (this.mode !== 'chase' || this.t > 0.4)) { const g = N.pick(this); if (g) { this.glim = g; this.dwell = 0; this.set('glim'); if (g.flare) N.lured(this); } }
    }
    if (this.notice > 0.45 && !this.heard) { this.heard = true; w.use('watch.see', this.p); } else if (this.notice < 0.1 && this.heard && this.mode !== 'chase') { this.heard = false; w.use('watch.lost', this.p); }
    this.move(dt, l); this.show(dt);
  }
  private set(m: Mode) { if (this.mode === 'glim' && m !== 'glim') this.glim = null; this.mode = m; this.t = 0; this.path.length = 0; this.pathT = 0; }
  blind(s: number) { this.blindT = s; this.set('blind'); this.notice = 0; }
  /** The ship is gone: back to work. */
  calm() { this.notice = 0; this.warn = 0; if (this.mode === 'chase' || this.mode === 'search') this.set('back'); }
  alarm(p: V3) { if (this.mode === 'round' || this.mode === 'back') { this.last.copy(p); if (!this.def.post) this.set('search'); } }

  private move(dt: number, l: number) {
    const w = this.w, N = this.night, D = w.diff, pl = w.player; let to: V3 | null = null, look: V3 | null = null, speed = 5, stop = 0.6, turn = 1.5;
    if (this.mode === 'round') {
      if (this.def.post) { to = this.def.post.p; const s = Math.sin(this.sway * 0.7) * 0.3, c = this.def.post.look; look = v3(c.x * Math.cos(s) - c.z * Math.sin(s), c.y, c.x * Math.sin(s) + c.z * Math.cos(s)); if (this.notice > 0.25) look = sub(this.last.len2() ? this.last : pl.p, this.p); }
      else { const r = this.def.route!; to = r[this.i]; if (this.p.dist(to) < 1.6) this.i = (this.i + 1) % r.length; const f = sub(to, this.p).norm(), s = Math.sin(this.sway * 0.8) * 0.55; look = v3(f.x * Math.cos(s) - f.z * Math.sin(s), f.y * 0.6 - 0.12, f.x * Math.sin(s) + f.z * Math.cos(s)); if (this.notice > 0.25) { look = sub(this.last, this.p); speed = 1.5; } }
    } else if (this.mode === 'glim') {
      const g = this.glim; if (!g || !N.burning(g)) { if (g && this.dwell > 0) N.done(this); this.set('back'); return; }
      to = g.p; look = sub(g.p, this.p); speed = N.speed; stop = 3; turn = 2.6;
      if (this.p.dist(g.p) < 4.2) { this.dwell += dt; if (this.dwell > (g.flare ? 1.2 : N.dwell)) { const f = g.flare; g.out(); w.use('watch.out', g.p); w.fx('sparks', g.p, { size: f ? 0.7 : 0.4 }); N.done(this); this.set('back'); return; } }
      if (this.t > 26) { this.set('back'); return; }
    } else if (this.mode === 'chase') {
      turn = 1.5 + D.flank * 1.3; look = sub(this.last, this.p); speed = N.speed * 1.1;
      if (!this.def.post || this.p.dist(this.def.post.p) < 11) to = l > 15 ? this.last : null; stop = 9;
      if (this.sees) this.t = 0.5; else if (this.t > 2.4 + D.search * 0.03) this.set('search');
      this.shoot(dt, l);
    } else if (this.mode === 'search') {
      if (this.def.post) { look = sub(this.last, this.p); if (this.t > 3) this.set('back'); }
      else { to = this.last; speed = N.speed * 0.8; stop = 4; if (this.p.dist(this.last) < 6 || this.t > 9) { to = null; const a = this.sway * 1.3; look = v3(Math.sin(a), -0.15, Math.cos(a)); if (this.t > 9 + Math.min(5, D.search * 0.12)) this.set('back'); } else look = sub(this.last, this.p); }
    } else if (this.mode === 'back') { to = this.def.post?.p ?? this.def.route![this.i]; speed = N.speed * 0.75; if (this.p.dist(to) < 1.5 || this.t > 25) this.set('round'); }
    // flying: straight when the way is free, otherwise along the rooms' network
    const want = v3();
    if (to) {
      let q = to; const d = this.p.dist(to);
      if (d > 3 && !w.bvh.clear(this.p, to)) {
        if ((this.pathT -= dt) <= 0) { this.pathT = 1.4; const ab = this.abroad, n = w.nav.path(w.nav.nearest(this.p, w.bvh), w.nav.nearest(to, w.bvh), 2, () => ab, undefined, 2500); this.path = n ? n.map((k) => w.nav.p[k]) : []; }
        while (this.path.length > 1 && (this.p.dist(this.path[0]) < 1.8 || w.bvh.clear(this.p, this.path[1]))) this.path.shift(); if (this.path.length) q = this.path[0];
      }
      if (d > stop || q !== to) want.copy(q).sub(this.p).norm().mul(speed * (q === to ? clamp((d - stop * 0.5) / 2, 0.15, 1) : 1));
      if (!look) look = want.clone();
    }
    want.y += Math.sin(this.sway * 1.6) * 0.35;
    this.v.lerp(want, damp(2.6, dt)); this.p.addS(this.v, dt); if (w.bvh.pushOut(this.p, 1.5, this.n)) { const vn = this.v.dot(this.n); if (vn < 0) this.v.addS(this.n, -vn); }
    if (N.solid) { const e = N.solid.touch(this.p, 1.5, this.n); if (e > 0) this.p.addS(this.n, e); }
    if (look && look.len2() > 0.01) { look.norm(); const c = clamp(this.d.dot(look), -1, 1), a = Math.acos(c); if (a > 1e-3) { const k = Math.min(1, (turn * dt * Math.min(1, 0.35 + a)) / a); if (c < -0.98) this.d.addS(cross(this.d, v3(0, 1, 0)), 0.05); this.d.lerp(look, k).norm(); } }
  }

  /** Never without a warning: the lamp turns red, then two slow bolts. */
  private shoot(dt: number, l: number) {
    const w = this.w, D = w.diff, pl = w.player; if (!pl.alive) return;
    if (this.warn > 0) {
      this.warn -= dt; if (this.warn > 0) return;
      if (!this.inCone) { this.fireT = 0.4; return; }
      const o = this.p.clone().addS(this.d, 1.7), t = pl.p.clone().addS(pl.v, (l / 44) * D.lead * 0.8), r = w.rng, e = D.aimErr;
      const n = 2, side = cross(this.d, v3(0, 1, 0)).norm(); for (let i = 0; i < n; i++) w.fire('bolt', o.clone().addS(side, (i - (n - 1) / 2) * 0.7), sub(t, o).norm().add(v3(r.range(-e, e), r.range(-e, e), r.range(-e, e))).norm(), false);
      this.fireT = 1.25; return;
    }
    this.fireT -= dt * D.rate; if (this.fireT <= 0 && this.sees) { this.warn = 0.7 - D.flank * 0.25; w.ev.push({ t: 'warn', p: this.p.clone(), kind: 'watch' }); }
  }

  private show(dt: number) {
    const L = this.lamp, hot = this.mode === 'chase' ? (this.warn > 0 ? 1.35 : 1) : 0, c = hot ? RED : this.notice > 0.12 ? AMBER : PALE, k = damp(hot ? 14 : 6, dt);
    for (let i = 0; i < 3; i++) L.color[i] += (c[i] - L.color[i]) * k;
    L.p.copy(this.p).addS(this.d, 0.9); L.spot!.copy(this.d); L.on = this.mode !== 'blind'; L.dim += ((hot > 1 ? 1.6 : 1) - L.dim) * k; const gl = glare(L, this.w.player.p); L.beam = 0.8 * gl;
    this.thing.p.copy(this.p); this.thing.q.copy(Quat.look(this.d)); const e = this.eye; e.p.copy(this.p).addS(this.d, 0.52); e.q.copy(this.thing.q); e.glow = L.on ? (0.9 + hot * 0.6) * (0.5 + 0.5 * gl) : 0.05; e.tint = [L.color[0], L.color[1], L.color[2]];
  }
}

/** All lamplighters of the chapter, and what they can see. */
export class Night {
  men: Lighter[] = []; /** is something shining on the ship that everybody can see? */ lit = false; /** 0..1 for the display: how visible the ship is */ meter = 0; range: number; cos: number; speed: number; dwell: number;
  lamps: { id: string; from?: number }[] = []; beacons: Beacon[] = []; inBeam = -1; private shotT = 0; private shots = 0; private flash: boolean; private taken = new Set<string>(); private seenFlares = new Set<number>();
  /** Is the door to the other rooms unlocked? */ open: () => boolean = () => false; /** something they have to fly around */ solid: Thing | null = null;
  onSeen: () => void = () => {}; onLured: () => void = () => {}; onDone: (m: Lighter) => void = () => {};
  constructor(private w: World, defs: WatchDef[]) {
    const D = w.diff, soft = w.campaign.upgrades.includes('quiet'); this.flash = w.campaign.upgrades.includes('flash');
    this.range = (24 + 18 * D.flank) * (soft ? 0.6 : 1); this.cos = Math.cos(0.28 + D.flank * 0.06); this.speed = 6.5 + D.flank * 4; this.dwell = 3.6 - D.flank * 2;
    defs.forEach((d, i) => this.men.push(new Lighter(w, this, d, i)));
  }
  burning(g: Glim) { return g.flare ? this.w.shots.some((s) => 'f' + s.id === g.key) : this.w.lamp(g.key).on; }
  /** The next light nobody else is taking care of. */
  pick(m: Lighter): Glim | null {
    const w = this.w; let b: Glim | null = null, bd = 1e9;
    const free = (key: string) => !this.men.some((o) => o !== m && o.glim?.key === key);
    for (const s of w.shots) if (s.kind === 'flare' && s.mine && s.life < 15.5 && inside(m.def.area, s.p) && free('f' + s.id)) { const d = s.p.dist(m.p) * 0.7; if (d < 32 && d < bd && w.bvh.clear(m.p, s.p)) { bd = d; b = { key: 'f' + s.id, p: s.p, flare: true, out: () => { s.life = 0; s.stuck = false; } }; } }
    if (m.mode === 'chase') return b;
    // the two at the gate are a bit quicker on their way than the one on patrol, so that two lamps in any order empty the gate, unless one of them is the lamp right next to the patrol
    const eager = (o: Lighter) => (o.def.post ? EAGER : 0);
    for (const L of this.lamps) { const l = w.lamp(L.id); if (l.on && m.may(l.p) && free(L.id)) { const d = l.p.dist(m.p); if (d < bd && !this.men.some((o) => o !== m && !o.glim && o.mode !== 'chase' && o.mode !== 'blind' && o.may(l.p) && o.p.dist(l.p) - eager(o) < d - eager(m) - 0.5)) { bd = d; b = { key: L.id, p: l.p, flare: false, out: () => { l.on = false; } }; } } }
    return b;
  }
  seen(m: Lighter) { this.onSeen(); const D = this.w.diff; if (D.talk) for (const o of this.men) if (o !== m && o.p.dist(m.p) < 24 + D.flank * 26) o.alarm(m.last); }
  lured(m: Lighter) { void m; this.onLured(); }
  done(m: Lighter) { this.onDone(m); }
  calm() { this.meter = 0; for (const m of this.men) m.calm(); }
  get chased() { return this.men.some((m) => m.mode === 'chase'); }

  step(dt: number) {
    const w = this.w, pl = w.player, st = w.stats; if (st.shots !== this.shots) { this.shots = st.shots; this.shotT = 0.7; } this.shotT -= dt;
    this.inBeam = -1; this.beacons.forEach((b, i) => {
      b.a += b.turn * dt; const L = w.lamp(b.lamp), d = L.spot!; d.set(Math.sin(b.a), 0, Math.cos(b.a)); w.thing(b.lens).q.copy(Quat.look(d)); L.beam = glare(L, pl.p);
      const to = sub(pl.p, L.p), l = to.len(); if (l < 34 && l > 4.5 && to.dot(d) / l > 0.972) { to.mul(1 / l); if (w.bvh.clear(L.p.clone().addS(to, 4.4), pl.p)) this.inBeam = i; }
    });
    let near = 0; for (const s of w.shots) if (s.kind === 'flare' && s.mine) { const d = s.p.dist(pl.p); if (s.life < 15.2 && d < 9 && w.bvh.clear(s.p, pl.p)) near = 1; if (this.flash && s.life < 15.6 && !this.seenFlares.has(s.id)) for (const m of this.men) if (m.mode !== 'blind' && m.p.dist(s.p) < 14) { m.blind(4); this.seenFlares.add(s.id); } }
    for (const L of this.lamps) { const l = w.lamp(L.id); if (l.on && l.p.dist(pl.p) < 11 && w.bvh.clear(l.p, pl.p)) near = 1; }
    this.lit = pl.alive && (pl.lamp || pl.boosting || this.shotT > 0 || near > 0 || this.inBeam >= 0);
    for (const m of this.men) if (m.p.dist(pl.p) < 110) m.step(dt);
    const cone = this.men.some((m) => m.inCone), worst = this.men.reduce((a, m) => Math.max(a, m.notice), 0), v = this.chased ? 1 : Math.max(cone ? 0.7 : this.lit ? 0.4 : 0, worst * 0.94); this.meter += (v - this.meter) * damp(9, dt);
  }
}
