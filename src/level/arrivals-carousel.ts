import { Quat, Rng, V3, add, sub, v3 } from '../core/math';
import { Kit } from '../render/kit';
import type { Prop } from '../sim/props';
import type { Shot, Thing, World } from '../sim/world';
import type { PickupKind, PropDef, ScreenDef, ThingDef } from './types';

const TAU = Math.PI * 2, ry = (a: number) => Quat.axis(0, 1, 0, a), rx = (a: number) => Quat.axis(1, 0, 0, a);
/** floor of the baggage hall, and the middle of both carousels on it */
const FLOOR = -44; export const CAROUSELS = [v3(-10, FLOOR, -278), v3(11, FLOOR, -268)];
/** The belt lies on a slope between these radii and rises towards the middle. */
const R0 = 4.24, R1 = 6.68, SLOPE = 0.18, LIFT = 0.075, top = (r: number) => 1.45 + (6.7 - r) * SLOPE;
/** height of the button, and where the light for belt and button is measured */
const HUB = 4.66, EYE = 6;
/** The stand with the sixty-three suitcases. Nothing that flies off may get in here. */
const STAND = { x0: -6.7, x1: 6.7, z0: -292.8, z1: -283.2, top: FLOOR + 3 };
const inStand = (x: number, z: number, m: number) => x > STAND.x0 - m && x < STAND.x1 + m && z > STAND.z0 - m && z < STAND.z1 + m;
/** rad/s: a speed at which guests find their suitcase, and the other one */
const SLOW = 0.27, FAST = 1.85;

/* ------------------------------------------------------------------ what it looks like */
/** Overlapping rubber plates with a steel edge, and the brass collar of the button. Origin EYE above the floor. */
function belt() {
  const k = new Kit(), N = 20, step = TAU / N, W = [0, 0.25, 0.5, 0.75, 1], at = (r: number, a: number, h: number) => v3(Math.sin(a) * r, top(r) + 0.05 + h - EYE, Math.cos(a) * r);
  // the front edge of a plate is a curve, its back end lies under the next one
  const edge = (t: number) => Math.sin(t * Math.PI) * 0.1; k.uvs = 0.9;
  for (let i = 0; i < N; i++) {
    const a = i * step, P = (t: number, u: number, d = 0) => at(R0 + (R1 - R0) * t, a + edge(t) + (u - 1) * step * 1.02 + d, 0.004 + u * 0.022);
    k.use('hide', i % 2 ? [0.135, 0.135, 0.145] : [0.17, 0.168, 0.17]);
    for (let j = 0; j < 4; j++) for (const [u0, u1] of [[0, 0.5], [0.5, 1]]) k.quad(P(W[j], u0), P(W[j + 1], u0), P(W[j + 1], u1), P(W[j], u1));
    k.use('metal', [0.72, 0.71, 0.7]); for (let j = 0; j < 4; j++) { const A = P(W[j], 1), B = P(W[j + 1], 1), a2 = P(W[j], 1, 0.013), b2 = P(W[j + 1], 1, 0.013); k.quad(A, B, b2, a2); k.quad(a2, b2, v3(b2.x, b2.y - 0.028, b2.z), v3(a2.x, a2.y - 0.028, a2.z)); }
    k.use('metal', [0.85, 0.62, 0.3]); for (const t of [0.06, 0.94]) k.ball(P(t, 0.9), v3(0.06, 0.025, 0.06), 7, 3, 0, 1);
  }
  k.use('metal', [0.3, 0.3, 0.32]); for (const r of [R0, R1]) for (let i = 0; i < 48; i++) { const A = (i / 48) * TAU, B = ((i + 1) / 48) * TAU, p = [at(r, A, -0.06), at(r, B, -0.06), at(r, B, 0.012), at(r, A, 0.012)] as const; if (r === R1) k.quad(...p); else k.quad(p[1], p[0], p[3], p[2]); }
  // collar
  const y = HUB - EYE; k.use('metal', [0.9, 0.66, 0.3]).at(v3(0, y, 0), undefined, () => k.lathe([[1.22, -0.06], [1.24, 0.1], [1.12, 0.24], [1.0, 0.26], [0.97, 0.1]], 40)); k.use('metal', [0.55, 0.55, 0.57]); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; k.ball(v3(Math.sin(a) * 1.14, y + 0.2, Math.cos(a) * 1.14), v3(0.06, 0.05, 0.06), 8, 4, 0, 1); }
  return k;
}
/** The button itself: a dome of milk glass with light inside, pressed flat by a hit. */
function button() { const k = new Kit(); k.use('glow', [1, 1, 1]).lathe([[0.95, -0.2], [0.95, 0.12], [0.86, 0.32], [0.62, 0.47], [0.3, 0.55], [0.001, 0.57]], 36); return k; }
export const carouselModels: Record<string, () => Kit> = { 'carousel-belt': belt, 'carousel-button': button };

/* ------------------------------------------------------------------ what belongs to the level */
/** Place on the belt, lying on its slope. */
const seat = (c: V3, a: number, r: number, yaw: number): { p: V3; q: Quat } => ({ p: v3(c.x + Math.sin(a) * r, c.y + top(r) + LIFT, c.z + Math.cos(a) * r), q: ry(a).mul(rx(SLOPE)).mul(ry(yaw)) });
export const luggage = (i: number, m: string, a: number, r: number, yaw: number, s = 1): PropDef => ({ m, ...seat(CAROUSELS[i], a, r, yaw), s });
/** What guests forget: lies between the suitcases. */
export const forgotten = (i: number): PropDef[] => { const R = new Rng(163 + i), ms: [string, number][] = [['duck', 3.4], ['sax', 1.1], [i ? 'swimring' : 'beachball', 1], ['helmet', 1.1]]; return ms.map(([m, s], j) => luggage(i, m, ((j * 3 + 0.5 + i) / 11) * TAU, R.range(5.1, 5.8), R.range(0, TAU), s)); };
export const carouselThings = (): ThingDef[] => CAROUSELS.flatMap((c, i) => [
  { id: 'belt' + i, p: add(c, v3(0, EYE, 0)), shape: { r: 0.1 }, solid: false, model: 'carousel-belt' },
  { id: 'go' + i, p: add(c, v3(0, HUB, 0)), shape: { r: 1.1 }, solid: false, model: 'carousel-button', tint: GREEN },
]);
const GREEN: [number, number, number] = [0.03, 0.8, 0.2], AMBER: [number, number, number] = [1, 0.36, 0.02], RED: [number, number, number] = [1, 0.03, 0.01];

/* ------------------------------------------------------------------ what it does */
interface Rider { p: Prop; /** angle on the belt while that stands at zero, place and turn there */ off: V3; q: Quat; /** rad/s it can hold on to */ grip: number }
interface Flyer { p: Prop; v: V3; t: number; free: boolean; /** its locks give way at the first bump, and everything lies around */ weak: boolean }

/** One baggage carousel. First hit on the button: it turns. Second: far too fast, and what lies on it flies off. Third: it stops. */
export class Carousel {
  mode: 0 | 1 | 2 = 0; w = 0; turn = 0; riders: Rider[] = []; flying: Flyer[] = []; /** pieces that have flown off, and machines that were hit by them */ lost = 0; struck = 0;
  private c: V3; private bag: Prop[]; private inside = new Map<Prop, PickupKind>(); private press = 0; private lock = 0; private near = false; private bare = 0; private t = 0; private hum: { what: string; p: V3; off?: boolean }[]; private rng: Rng;
  constructor(private world: World, private i: number) {
    const c = (this.c = CAROUSELS[i]); this.rng = new Rng(630 + i); this.bag = world.props.list.filter((p) => this.onBelt(p));
    const big = this.bag.filter((p) => p.m === 'trunk' || p.m === 'case3'); (i ? (['ammo', 'shield', 'ammo'] as const) : (['ammo', 'hound', 'ammo'] as const)).forEach((k, j) => { if (big[j]) this.inside.set(big[j], k); });
    const L = world.level, mine = 'carousel' + i, all = (L.hums ??= []) as { what: string; p: V3; off?: boolean; of?: string }[]; for (let j = all.length - 1; j >= 0; j--) if (all[j].of === mine) all.splice(j, 1);
    const hums = [{ what: 'conveyor', p: add(c, v3(0, 2, 0)), off: true, of: mine }, { what: 'machinery', p: add(c, v3(0, 2.2, 0)), off: true, of: mine }]; all.push(...hums); this.hum = hums;
  }
  private onBelt(p: Prop) { const x = p.p.x - this.c.x, z = p.p.z - this.c.z, r = Math.hypot(x, z); return r > R0 - 0.1 && r < R1 && !p.fixed && !p.kind.hangs && p.mass < 60 && Math.abs(p.p.y - this.c.y - top(r)) < 0.45; }

  /** A hit on the button, or a bump. Steady fire counts once. */
  push() {
    const w = this.world, go = w.thing('go' + this.i); this.press = 1; if (this.lock > 0) { this.lock = 0.45; return; } this.lock = 0.45;
    this.mode = this.mode === 0 ? 1 : this.mode === 1 ? 2 : 0; this.bare = 0; w.use('switch', go.p); w.use(this.mode ? 'machinery-start' : 'slam', this.c);
  }
  hit(t: Thing, s: Shot) { if (t.id !== 'go' + this.i || !s.mine) return false; this.push(); return true; }

  /** Rules. The picture alone goes on in still(). */
  step(dt: number) {
    const w = this.world, go = w.thing('go' + this.i), touch = w.touching(go, 0.1); if (touch && !this.near) this.push(); this.near = touch; this.lock = Math.max(0, this.lock - dt);
    if (this.mode === 2 && !this.riders.length && this.w > 1 && (this.bare += dt) > 2) { this.mode = 0; w.use('slam', this.c); }
    this.move(dt); this.fly(dt);
  }
  still(dt: number) { this.move(dt); this.fly(dt); }

  private move(dt: number) {
    const w = this.world, to = [0, SLOW, FAST][this.mode], rate = this.mode === 2 ? 0.3 : this.w > SLOW * 1.5 ? 0.9 : 0.22, d = to - this.w; this.t += dt; this.w = Math.abs(d) <= rate * dt ? to : this.w + Math.sign(d) * rate * dt; this.press = Math.max(0, this.press - dt * 3.2);
    // belt and button
    const go = w.thing('go' + this.i), bl = w.thing('belt' + this.i), k = this.mode === 2 ? (this.t * 3.4) % 1 < 0.5 ? 0.75 : 0.12 : this.mode === 1 ? 0.45 : 0.32 + 0.16 * Math.sin(this.t * 2.4); go.tint = this.mode === 2 ? RED : this.mode === 1 ? AMBER : GREEN; go.glow = k * (1 + this.press); go.p.y = this.c.y + HUB - 0.3 * Math.sin(Math.min(1, this.press) * Math.PI * 0.5);
    this.hum[0].off = this.w < 0.04; this.hum[1].off = this.w < 0.6;
    if (this.w <= 0) { if (this.riders.length) { for (const r of this.riders) if (this.holds(r)) w.props.settle(r.p, r.p.p.clone(), r.p.q.clone()); this.riders.length = 0; } return; }
    this.turn = (this.turn + this.w * dt) % TAU; bl.q = ry(this.turn);
    // whatever lies still on the belt comes along
    for (const p of this.bag) if (!p.awake && !p.held && !p.gone && this.onBelt(p)) { w.props.grab(p); this.riders.push({ p, off: ry(-this.turn).rot(sub(p.p, this.c)), q: ry(-this.turn).mul(p.q), grip: this.rng.range(0.9, 1.75) }); }
    const q = bl.q; let out = false;
    for (const r of this.riders) {
      if (!this.holds(r)) { out = true; continue; } const p = r.p, pushed = p.v.len2() > 0.2, rel = q.rot(r.off, v3()), R = Math.hypot(rel.x, rel.z), v = v3(rel.z / R, 0, -rel.x / R).mul(this.w * R); p.p.copy(rel).add(this.c); p.q.copy(q).mul(r.q); p.place(); p.rev++;
      if (pushed) { p.v.add(v); this.free(p); out = true; continue; }
      if (this.w < r.grip) continue; const o = v3(rel.x / R, 0, rel.z / R), f = v.clone().mul(1.35).addS(o, 2); f.y = this.rng.range(1.8, 4.4); if (!this.clear(p.p, f)) continue;
      p.v.copy(f); p.av.copy(o).mul(this.rng.range(3, 7)).addS(this.rng.dir(), 2); this.free(p); this.lost++; out = true; w.ev.push({ t: 'knock', what: p.kind.knock ?? p.kind.what, p: p.c.clone(), v: 6 }, { t: 'fx', kind: 'dust', p: p.p.clone(), d: v3(0, 1, 0), size: 0.5 });
    }
    if (out) this.riders = this.riders.filter((r) => r.p.held && !r.p.gone);
  }
  private holds(r: Rider) { return r.p.held && !r.p.gone; }
  private free(p: Prop) { p.held = false; p.age = 0; p.still = 0.4; this.flying.push({ p, v: p.v.clone(), t: 0, free: true, weak: p.kind.what === 'leather' && this.rng.next() < 0.4 }); }
  /** Does the way down stay away from the sixty-three? */
  private clear(p: V3, v: V3) { for (let t = 0.1; t < 1.7; t += 0.2) if (inStand(p.x + v.x * t, p.z + v.z * t, 1.2)) return false; return true; }

  /** Suitcases in the air: they knock machines about, and the full ones burst at the first wall. */
  private fly(dt: number) {
    if (!this.flying.length) return; const w = this.world;
    for (const f of this.flying) {
      const p = f.p; f.t += dt; if (p.gone || !p.awake || p.held || f.t > 8) { f.free = false; continue; } const c = p.c, v = p.v;
      if (c.y < STAND.top && inStand(c.x, c.z, 0.4)) { const l = c.x - STAND.x0, r = STAND.x1 - c.x, b = c.z - STAND.z0, t = STAND.z1 - c.z, m = Math.min(l, r, b, t); if (m === l) v.x = -Math.abs(v.x) - 0.6; else if (m === r) v.x = Math.abs(v.x) + 0.6; else if (m === b) v.z = -Math.abs(v.z) - 0.6; else v.z = Math.abs(v.z) + 0.6; f.v.copy(v); continue; }
      const jolt = v.dist(f.v); if (jolt > 0.7 && f.t > 0.1 && (this.inside.has(p) || f.weak)) { w.props.smash(p, f.v.clone().mul(0.4)); f.free = false; continue; } f.v.copy(v);
      if (f.t < 2.5 && v.len2() > 9) for (const e of w.enemies) if (e.hp > 0 && c.dist(e.p) < e.def.r + Math.min(0.8, p.r)) { this.struck++; e.damage(34, w.player.p, true); w.props.smash(p, v.clone().mul(0.3)); f.free = false; break; }
    }
    this.flying = this.flying.filter((f) => f.free);
  }
  /** Something was in this one. */
  broke(p: Prop) { const k = this.inside.get(p); if (!k) return; this.inside.delete(p); this.world.drop(k, add(p.c, v3(0, 0.6, 0))); }
}

/* ------------------------------------------------------------------ the sixty-three */
/** Flap board in front of their stand. It hangs over the painted sign and counts along. */
export const COUNT: ScreenDef = { id: 'pieces', p: v3(0, FLOOR + 1.2, -283.08), q: Quat.look(v3(0, 0, 1)), w: 6.5, h: 0.62, cols: 27, rows: 1, style: 'flap' };
const WORDS = ['NONE', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE', 'TEN', 'ELEVEN', 'TWELVE'];
export const countText = (gone: number, all = 63) => { const n = all - gone, s = `${n ? (n === 1 ? 'ONE PIECE' : n + ' PIECES') : 'NO PIECES'}. ${WORDS[gone] ?? gone} MISSING`, l = COUNT.cols - s.length; return ' '.repeat(l >> 1) + s + ' '.repeat(l - (l >> 1)); };
export class Stand {
  private bags: Prop[]; private shown = -1; private wait = 0; /** seconds since the board has changed */ rest = 0;
  constructor(private w: World) { this.bags = w.props.list.filter((p) => /^(case\d|trunk)$/.test(p.m) && Math.abs(p.p.x) < 5.6 && p.p.z < -284.4 && p.p.z > -292.2 && p.p.y < FLOOR + 1); }
  get all() { return this.bags.length; }
  get gone() { let n = 0; for (const p of this.bags) if (p.gone) n++; return n; }
  /** what the board says by now */ get counted() { return Math.max(0, this.shown); }
  step(dt: number) {
    const s = this.w.screens[COUNT.id], n = this.gone; this.rest += dt; if (!s || n === this.shown) return; if (this.shown >= 0 && (this.wait += dt) < 0.7) return;
    if (this.shown >= 0) this.w.use('flap', COUNT.p); this.shown = n; this.wait = this.rest = 0; s.lines = [countText(n, this.all)]; s.rev++;
  }
}
