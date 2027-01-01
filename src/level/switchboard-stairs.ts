import { Quat, Rng, V3, add, clamp, cross, damp, scale, v3 } from '../core/math';
import type { Prop } from '../sim/props';
import type { Thing, World } from '../sim/world';
import { Path } from './builder';
import { WELL, WR, WY0, WY1, Z } from './switchboard-rooms';
import type { PropDef, ThingDef } from './types';

// The grand staircase: what hangs, stands and lies there, and what the water does with it. The walls and the steps are in switchboard-rooms.ts.
const TAU = Math.PI * 2, UP = v3(0, 1, 0), AIR = { r: NaN };
/** the steps, same numbers as in buildRooms (the test compares them) */
export const STEP = { n: 150, a0: 0.9, turns: 3.2, y0: 88 + 45 * TAU * 0.215 + 10.6, y1: WY1 - 15, r: 11.3, rail: 9.45 };
/** step i: direction from the middle, height of its tread */
export const step = (i: number) => { const t = i / STEP.n, a = STEP.a0 + t * TAU * STEP.turns; return { a, d: v3(Math.sin(a), 0, Math.cos(a)), y: STEP.y0 + (STEP.y1 - STEP.y0) * t + 0.16 }; };
/** lamps on the handrail: every third post, in groups that go out together */
export const PEARLS = 6, pearl = (g: number) => Array.from({ length: 8 }, (_, k) => { const s = step(g * 25 + k * 3 + 1); return v3(s.d.x * STEP.rail, s.y + 1.42, s.d.z * STEP.rail); });
/** chandeliers: where they hang and how high their upper end is. The lamps with the same place: switchboard-lights.ts */
export const GRAND: { x: number; z: number; y: number; lamp: string }[] = [{ x: 66.6, z: 89.6, y: 186, lamp: 'stairs1' }, { x: 64.2, z: 80.6, y: 201, lamp: 'stairs2' }, { x: 74.7, z: 88.8, y: 216, lamp: 'stairs3' }];
export const GSIZE = 1.35, /** middle of the crystal below its upper end */ GMID = 4.4;

/** the corridor in front of the staircase, the same path as `wellIn` in buildRooms */
const TOP = 88 + 45 * TAU * 0.215; export const INN = new Path([v3(70, TOP, 130), v3(70, TOP + 4, 112), v3(70, TOP + 4.6, 97)], v3(0, 0.215, -1).norm(), v3(0, 0, -1), 2.2);

export interface Picture { p: V3; q: Quat; m: number; w: number; h: number }
/** Paintings: eight in the corridor, the others along the steps. m is the motif, the last frame is empty. */
export function pictures(): Picture[] {
  const l: Picture[] = [], inn = INN;
  for (let i = 0; i < 4; i++) for (const e of [-1, 1]) { const a = inn.at(4.4 + i * 5.5), r = v3(-a.t.z, 0, a.t.x).norm(), up = cross(r, a.t).norm(); l.push({ p: add(add(a.p, scale(r, e * 4.94)), scale(up, 0.55)), q: Quat.look(scale(r, e), up), m: i * 2 + (e > 0 ? 1 : 0), w: 1.15, h: 1.5 }); }
  let n = 0;
  for (let k = 0; k < 8; k++) for (let m = -1; m < 4; m++) for (const e of [-1, 1]) {
    const a = (k * Math.PI) / 4, t = (a - STEP.a0 + m * TAU) / (TAU * STEP.turns); if (t < 0.03 || t > 0.94 || (k * 3 + (m + 1) * 5 + (e > 0 ? 4 : 0)) % 7 > 2) continue; // about every second place stays free
    const d = v3(Math.sin(a), 0, Math.cos(a)), u = v3(-d.z, 0, d.x), y = STEP.y0 + (STEP.y1 - STEP.y0) * t - e * 0.7 + 4.2, big = n % 3 === 0 ? 1.2 : 1; if ((k === 4 && y > WY1 - 17) || (k === 0 && y < STEP.y0 + 1)) continue;
    l.push({ p: add(add(v3(WELL.x, y, WELL.z), scale(d, WR - 0.06)), scale(u, e * 3)), q: Quat.look(d), m: (n * 5 + 3) % 8, w: 1.1 * big, h: (n % 2 ? 0.85 : 1.45) * big }); n++;
  }
  l[l.length - 1].m = -1; return l;
}

export function stairThings(): ThingDef[] {
  const l: ThingDef[] = [], c = v3(WELL.x, 188, WELL.z); l.push({ id: 'stairdress', model: 'stairdress', p: c, shape: AIR, solid: false }, { id: 'stairart', model: 'stairart', p: c.clone(), shape: AIR, solid: false });
  for (let i = 0; i < PEARLS; i++) l.push({ id: 'pearl' + i, model: 'pearl' + i, p: v3(WELL.x, 0, WELL.z).addS(UP, 190), shape: AIR, solid: false, tint: [1, 0.74, 0.42], glow: 0.9 });
  GRAND.forEach((g, i) => l.push({ id: 'grand' + i, model: 'chandelier', scale: GSIZE, p: v3(g.x, g.y, g.z), shape: AIR, solid: false }, { id: 'gchain' + i, model: 'gchain' + i, p: v3(g.x, WY1, g.z), shape: AIR, solid: false }, { id: 'ghit' + i, p: v3(g.x, g.y - GMID, g.z), shape: { h: v3(1.7, 1.5, 1.7) }, solid: false, data: { grand: i } }));
  return l;
}

/** Furniture of the corridor, the hall at the bottom and the steps. Ids that start with 'afloat' are carried by the water. */
export function stairProps(): PropDef[] {
  const inn = INN, l: PropDef[] = [], BIG = 1.35, PI = Math.PI;
  /* the corridor: where hotel guests used to wait for the lift */
  const at = (s: number, e: number, m: string, out: number, h = 0, turn = 0, o: Partial<PropDef> = {}) => { const a = inn.at(s), r = v3(-a.t.z, 0, a.t.x).norm(), up = cross(r, a.t).norm(); l.push({ m, p: add(add(a.p, scale(r, e * (5 - out))), scale(up, h - 4.4)), q: Quat.look(scale(r, e), up).mul(Quat.axis(0, 1, 0, turn)), s: BIG, ...o }); };
  for (const s of [7.1, 12.6, 18.2]) for (const e of [-1, 1]) at(s, e, 'sconce', 0.05, 5, 0, { fixed: true, s: 2 });
  for (const e of [-1, 1]) { at(24.3, e, 'urn', 1.75); at(24.3, e, 'palm', 1.75, 1.36 * BIG, e, { s: 1 }); }
  at(4.4, -1, 'side', 1.6); at(4.4, -1, 'vaseB', 1.6, 0.57 * BIG, 0, { s: 0.8 }); at(4.4, 1, 'longcase', 1.45, 0, 0, { s: 1.6 });
  at(9.4, 1, 'clubRed', 1.9, 0, 0.3); at(11.1, 1, 'side', 1.8); at(11.1, 1, 'tablelamp', 1.8, 0.57 * BIG); at(12.8, 1, 'clubRed', 1.9, 0, -0.3);
  // left standing in the hurry: a trolley, and the luggage that fell off it
  at(10.6, -1, 'cart', 2, 0, 0.5); at(12.2, -1, 'trunk', 1.9, 0, 0.3); at(12.2, -1, 'case3', 1.8, 0.55 * BIG, 0.2); at(13.5, -1, 'case1', 2.4, 0, 1.1); at(14, -1, 'hat2', 3, 0, 0.5); at(18.6, -1, 'sofa', 1.8); at(18.4, -1, 'umbrellas', 3); at(18.8, 1, 'trunk', 1.8, 0, -0.2); at(18.8, 1, 'hatbox', 1.8, 0.55 * BIG, 0.6); at(20.3, 1, 'slippers', 2.3, 0, 2);
  /* the hall at the bottom, and what stands on the steps: all this comes up with the water */
  let n = 0; const fl = (m: string, x: number, y: number, z: number, yaw = 0, s = BIG) => l.push({ id: 'afloat' + n++, m, p: v3(WELL.x + x, WY0 + y, WELL.z + z), yaw, s }), T = 0.57 * BIG;
  fl('pianoGrand', -3.6, 0, -2.4, 0.9); fl('stool', -1.6, 0, -0.6); fl('sofa', 5.2, 0, 1.2, -PI / 2); fl('clubRed', 2.6, 0, 3.6, PI - 0.5); fl('clubRed', 2.9, 0, -1.4, 0.4); fl('coffee', 3, 0, 1.1, PI / 2); fl('cloche', 3, 0.44 * BIG, 1.3); fl('side', 5.3, 0, -1.3); fl('tablelamp', 5.3, T, -1.3);
  for (const [i, a] of [0.4, 1.3, 2.5, 3.6, 4.6, 5.6].entries()) fl('carved', Math.sin(a) * 7.6, 0, Math.cos(a) * 7.6, a + PI);
  fl('trunk', -6.2, 0, 3.2, 0.5); fl('case2', -6.1, T, 3.2, 0.7); fl('case4', -4.9, 0, 4.6, 1.9); fl('case1', -3.9, 0, 5.4, 2.6); fl('hatbox', -2.8, 0, 6, 0); fl('hat3', -2.1, 0, 5.1, 1); fl('hat1', 0.6, 0, -4.6, 2); fl('hat4', 1.8, 0, 6.4, 0.5); fl('globe', -7.2, 0, -1.6, 0.4); fl('swimring', 0.5, 0, 2.4, 0); fl('umbrellas', 6.9, 0, 3.5); fl('side', -7, 0, 0.8); fl('beachball', 1.1, 0, -7.2); fl('duck', 0.5, 0.02, 2.4, 1, 1.6);
  for (const e of [-1, 1]) { l.push({ m: 'urn', p: v3(WELL.x + e * 9, WY0, WELL.z - 6), s: BIG }, { m: 'palm', p: v3(WELL.x + e * 9, WY0 + 1.36 * BIG, WELL.z - 6), yaw: e, s: 1.2 }); }
  const on = ['trunk', 'case2', 'hatbox', 'case1', 'carved', 'case4', 'trunk', 'umbrellas', 'case3', 'hat2'];
  on.forEach((m, i) => { const s = step(6 + i * 14), r = m === 'hat2' ? 10.8 : 12; l.push({ id: 'afloat' + n++, m, p: v3(WELL.x + s.d.x * r, s.y + 0.01, WELL.z + s.d.z * r), yaw: s.a + (m === 'carved' ? PI : PI / 2 + (i % 2 ? 0.25 : -0.2)), s: BIG }); });
  return l;
}

/** How something lies on the water, seen from the way it stands on the floor: turned over by this much around its x axis, and how deep its middle is. */
const LIE: Record<string, [number, number]> = { pianoGrand: [0.1, 0], sofa: [0.25, 0], clubRed: [-0.7, 0], carved: [-1.35, 0.02], side: [2.6, 0], coffee: [0.05, 0.02], trunk: [0.12, 0.02], case1: [1.5, 0.02], case2: [1.5, 0.02], case3: [1.5, 0.02], case4: [1.5, 0.02], tablelamp: [1.4, 0], umbrellas: [1.45, 0], stool: [1.3, 0], globe: [0.7, 0] };
interface Afloat { p: Prop; rest: number; lie: Quat; lift: number; yaw: number; turn: number; ph: number; up: boolean }
interface Hanging { g: (typeof GRAND)[number]; ax: number; az: number; vx: number; vz: number; hurt: number; fall: number; lit: number }

/** What the water does in the staircase. Costs nothing while the ship is somewhere else. */
export class Staircase {
  private list: Afloat[] = []; private grand: Hanging[] = GRAND.map((g) => ({ g, ax: 0, az: 0, vx: 0, vz: 0, hurt: 0, fall: -1, lit: 1 })); private on = false; private last = 0; private t = 0; private tick = 0; private knock = 0; private tune = 2; private out = new Set<string>(); private rng = new Rng(412);
  constructor(private w: World) {
    for (const p of w.props.list) if (p.id?.startsWith('afloat')) {
      const r = this.rng, [x, deep] = LIE[p.m] ?? [0.15, 0.01], lie = Quat.axis(1, 0, 0, x), h = p.box.h, up = lie.unrot(UP), tall = Math.abs(up.x) * h.x + Math.abs(up.y) * h.y + Math.abs(up.z) * h.z;
      this.list.push({ p, rest: WY0 + tall, lie, lift: tall * 0.3 - deep, yaw: 0, turn: r.range(0.12, 0.5) * (r.next() < 0.5 ? -1 : 1), ph: r.range(0, 6), up: false });
    }
  }
  /** is something to be seen here at all */
  private here() { const w = this.w, p = w.player.p; return w.zone === Z.stairs || (w.zone === Z.main && p.y < WY1 + 8 && Math.hypot(p.x - WELL.x, p.z - WELL.z) < 60); }
  step(dt: number, climb: boolean) {
    const w = this.w, on = this.here();
    if (on !== this.on) { this.on = on; for (const f of this.list) if (f.up) w.props.hide(f.p, !on); if (on) for (const f of this.list) if (f.up && !f.p.broken) { f.p.awake = false; w.props.grab(f.p); } }
    if (!on) return; this.t += dt; this.tick++; this.knock -= dt; this.tune -= dt; const y = climb ? w.water('flood').y : -90; this.lamps(y); this.swing(dt, y); if (y > WY0 - 1) this.float(dt, y);
  }

  /** Lamps burn until the water has them. */
  private lamps(y: number) {
    const w = this.w, pop = (id: string, p: V3, under: boolean) => { if (under === this.out.has(id)) return; if (!under) { this.out.delete(id); return; } this.out.add(id); if (Math.abs(p.y - y) < 3 && w.player.p.dist(p) < 60) { w.fx('sparks', p, { size: 1 }); w.use('short', p); } };
    /** close above the water the current is not what it was */ const k = (h: number) => (h < y ? 0 : h < y + 5 ? (Math.sin(this.t * 31 + h) + Math.sin(this.t * 17.3 + h * 2) > -0.5 ? 0.9 : 0.25) : 1);
    for (let i = 0; i < PEARLS; i++) { const q = this.pearls[i], t = w.thing('pearl' + i); pop('p' + i, q, q.y < y); t.glow = 0.9 * k(q.y); }
    for (const id of ['stairs0', 'stairs4', 'stairs5']) { const l = w.lamp(id); l.dim = k(l.p.y); l.on = l.dim > 0; }
    this.grand.forEach((g, i) => { const t = w.thing('grand' + i), l = w.lamp(g.g.lamp), h = t.p.y - GMID; pop('g' + i, w.thing('ghit' + i).p, h < y); g.lit = g.fall >= 0 ? 0 : k(h); t.glow = g.lit; l.dim = g.lit; l.on = g.lit > 0; });
  }
  private pearls = Array.from({ length: PEARLS }, (_, g) => add(pearl(g)[4], v3(WELL.x, 0, WELL.z)));

  /** A shot into the crystal. After a few of them the chain gives way. */
  hit(t: Thing, dmg: number, d: V3) {
    const g = this.grand[t.data.grand], w = this.w; if (!g || g.fall >= 0) return; g.hurt += dmg; g.vx += d.z * 0.12; g.vz -= d.x * 0.12; w.fx('shatter', t.p, { d, size: 0.6 }); w.ev.push({ t: 'knock', what: 'crystal', p: t.p.clone(), v: 5 });
    if (g.hurt > 150) { g.fall = 0; w.use('chain', t.p); }
  }
  /** They hang on long chains and give way to the ship: nothing here ever stops it. */
  private swing(dt: number, y: number) {
    const w = this.w, p = w.player;
    this.grand.forEach((h, i) => {
      const t = w.thing('grand' + i), c = w.thing('gchain' + i), b = w.thing('ghit' + i); if (!t.visible) return; const L = WY1 - h.g.y;
      if (h.fall >= 0) { h.fall += 14 * dt; t.p.y -= h.fall * dt; b.p.copy(t.p).y -= GMID; c.visible = false; if (t.p.y - GMID < Math.max(y, WY0 + 1)) { t.visible = false; w.use(y > WY0 ? 'splash' : 'slam', b.p); w.fx(y > WY0 ? 'splash' : 'shatter', b.p, { size: 3 }); w.ev.push({ t: 'break', what: 'glass', p: b.p.clone(), size: 2.5 }); } return; }
      const dx = b.p.x - p.p.x, dz = b.p.z - p.p.z, dy = Math.abs(b.p.y - p.p.y), far = Math.hypot(dx, dz) || 1, reach = 1.9 * GSIZE + 1.9; let fx = 0, fz = 0;
      if (dy < 3.4 && far < reach) { const k = (reach - far) * 30 * (1 - dy / 3.4); fx = (dx / far) * k; fz = (dz / far) * k; } // the ship pushes it aside
      if (dy < 7 && far < 11) { const k = p.v.len() * 0.05 * (1 - far / 11); fx += (dx / far) * k; fz += (dz / far) * k; } // and the air does
      const wind = y > WY0 ? 0.12 : 0.05; fx += Math.sin(this.t * 0.9 + i * 2) * wind; fz += Math.cos(this.t * 0.7 + i) * wind;
      // like a pendulum: ax leans along x, az along z
      h.vx += (-h.ax * 1.5 + fx / L) * dt; h.vz += (-h.az * 1.5 + fz / L) * dt; h.vx *= 1 - damp(0.35, dt); h.vz *= 1 - damp(0.35, dt); h.ax = clamp(h.ax + h.vx * dt, -0.3, 0.3); h.az = clamp(h.az + h.vz * dt, -0.3, 0.3);
      const d = v3(h.ax, -1, h.az).norm(), q = Quat.axis(0, 0, 1, h.ax).mul(Quat.axis(1, 0, 0, -h.az)); t.p = add(v3(h.g.x, WY1, h.g.z), scale(d, L)); t.q = q; c.q = q; b.p = add(t.p, scale(d, GMID)); const l = w.lamp(h.g.lamp); l.p.copy(b.p);
    });
  }

  /** Everything that was on the floor turns slowly on the water and bumps into the rail. */
  private float(dt: number, y: number) {
    const w = this.w, pl = w.player, l = this.list, T = this.t, rise = clamp(y - this.last, 0, 0.3); this.last = y;
    for (let i = 0; i < l.length; i++) {
      const f = l[i], p = f.p, c = p.c; if (p.gone) continue;
      if (!f.up) { if (c.y - p.box.h.y * 0.5 > y) continue; f.up = true; f.yaw = 2 * Math.atan2(p.q.y, p.q.w); w.props.grab(p); p.awake = true; if (p.mass > 60) p.soft = true; p.v.set(this.rng.range(-0.8, 0.8), 0, this.rng.range(-0.8, 0.8)); }
      const v = p.v, r = Math.min(1.9, p.r), x = c.x - WELL.x, z = c.z - WELL.z, d = Math.hypot(x, z) || 1, to = Math.max(f.rest, y + f.lift + Math.sin(T * 1.3 + f.ph) * 0.07 + Math.sin(T * 0.7 + x * 0.5 + z * 0.3) * 0.09);
      // up and down with the surface
      if (Math.abs(c.y - to) > 5) c.y = to; else { c.y += (c.y < to + 0.3 && to > f.rest ? rise : 0) + clamp(v.y, -2, 2) * dt; c.y += (to - c.y) * damp(5, dt); } v.y *= 1 - damp(3, dt);
      // around the middle, a little different for each
      const s = 0.75 + 0.35 * Math.sin(f.ph * 3); v.x += ((-z / d) * s - v.x) * damp(0.35, dt) + Math.sin(T * 0.5 + f.ph * 5) * 0.25 * dt; v.z += ((x / d) * s - v.z) * damp(0.35, dt) + Math.cos(T * 0.43 + f.ph * 4) * 0.25 * dt;
      if ((i + this.tick) % 4 === 0) for (let j = 0; j < l.length; j++) { const o = l[j]; if (j === i || !o.up || o.p.gone) continue; const ex = c.x - o.p.c.x, ez = c.z - o.p.c.z, e = Math.hypot(ex, ez) || 1, near = (r + Math.min(1.9, o.p.r)) * 0.72; if (e < near && Math.abs(c.y - o.p.c.y) < 2) { const k = ((near - e) * 9 * dt * 4 * o.p.mass) / (o.p.mass + p.mass); v.x += (ex / e) * k; v.z += (ez / e) * k; } }
      const qx = c.x - pl.p.x, qz = c.z - pl.p.z, q = Math.hypot(qx, qz) || 1, room = r + 1.8; if (q < room && Math.abs(c.y - pl.p.y) < 2.4) { const k = (room - q) * 26 * dt; v.x += (qx / q) * k; v.z += (qz / q) * k; } // it makes room for the ship
      c.x += v.x * dt; c.z += v.z * dt;
      // the rail from the first step on, the wall below it. What stood on the steps comes in quickly, the next turn is above it
      const X = c.x - WELL.x, V = c.z - WELL.z, D = Math.hypot(X, V) || 1, most = (y > STEP.y0 - 3 ? 9.2 : 11.6) - r * 0.8, over = D - most;
      if (over > 0) { const nx = X / D, nz = V / D, out = v.x * nx + v.z * nz, back = Math.min(over, over > 0.6 ? 5 * dt : over); c.x -= nx * back; c.z -= nz * back; if (out > 0) { v.x -= nx * out * 1.5; v.z -= nz * out * 1.5; f.turn = clamp(-f.turn * 0.8 + this.rng.range(-0.25, 0.25), -0.8, 0.8); this.bump(p, out); } }
      f.yaw += f.turn * dt; const lean = Math.sin(T * 1.1 + f.ph) * 0.07, goal = Quat.axis(0, 1, 0, f.yaw).mul(Quat.axis(0, 0, 1, lean)).mul(Quat.axis(1, 0, 0, Math.cos(T * 0.9 + f.ph * 2) * 0.06)).mul(f.lie); p.q.slerp(goal, damp(1.8, dt)).norm(); p.back();
    }
  }
  private bump(p: Prop, v: number) {
    const w = this.w; if (v < 0.35 || p.c.dist(w.player.p) > 45) return;
    if (p.m === 'pianoGrand' && this.tune <= 0) { this.tune = 3.2; w.use('piano', p.c); } // nobody plays, and it still does
    if (this.knock <= 0) { this.knock = 0.3; w.ev.push({ t: 'knock', what: p.kind.knock ?? p.kind.what, p: p.c.clone(), v: Math.min(5, 1.6 + v * 2) }); }
  }
}
