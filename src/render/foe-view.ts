import { Sores, sootCell, soreCell } from './foe-scars';
import { Quat, V3, clamp, cross, damp, sub, v3 } from '../core/math';
import type { ShotKind } from '../sim/config';
import type { Enemy } from '../sim/enemy';
import type { Ev } from '../sim/events';
import { Bellhop, Lifeguard, Manager } from '../sim/foes';
import type { ChapterId } from '../level/types';
import { BAG, Keeper } from '../sim/keeper';
import { STARS, type Star } from '../sim/stars';
import type { Shot } from '../sim/world';
import * as F from './foe-models';
import type { Kit } from './kit';
import { FX } from './textures';
import { Actor, type View } from './view';

type C3 = [number, number, number];
/** Color of sparks and marks per kind of shot. */
export const IMPACT: Record<ShotKind, C3> = { cutter: [0.7, 4, 3.4], gauss: [2, 3.6, 5.5], hound: [5, 2.5, 1], flare: [5, 3, 1.5], spark: [5, 2.6, 0.8], kite: [5, 3, 1.6], bolt: [5, 1.9, 0.5], thorn: [1.8, 4, 0.7], parcel: [5, 2, 0.6], tip: [5, 3.4, 1], buoy: [5, 1.6, 0.7], key: [2.2, 3, 5.5], cork: [1.5, 1.35, 1] };
const WARD: Record<string, C3> = { cutter: [0.15, 2.4, 1.9], gauss: [0.5, 1.3, 3.8], hound: [3.6, 1.3, 0.25] };
/** Lamps: factors on the colors of the model, white while calm, red while defending. at: where the lamp sits, s: its size */
const LAMP: Record<string, { calm: C3; hot: C3; at: V3; s: number; c: C3 }> = {
  porter: { calm: [0.8, 1.2, 4.4], hot: [1.5, 0.3, 0.3], at: v3(0, 1.06, -0.52), s: 0.62, c: [1, 0.94, 0.8] }, head: { calm: [0.8, 4.2, 8.5], hot: [1.5, 1, 1], at: v3(0, 1.86, -0.95), s: 1.1, c: [1, 0.94, 0.8] },
  gardener: { calm: [1.3, 0.75, 4.4], hot: [2.6, 0.14, 0.4], at: v3(0, 0.1, -0.98), s: 0.42, c: [0.94, 1, 0.8] }, bellhop: { calm: [0.8, 1.15, 3.6], hot: [1.6, 0.28, 0.25], at: v3(0, 0.258, -0.52), s: 0.34, c: [1, 0.94, 0.8] },
  lifeguard: { calm: [0.8, 1.5, 5.6], hot: [1.6, 0.4, 0.5], at: v3(0, 1.28, -0.58), s: 0.6, c: [1, 0.94, 0.85] }, manager: { calm: [1, 1, 1], hot: [1, 1, 1], at: v3(0, 1.68, -0.3), s: 1, c: [0.6, 0.75, 1] },
  keeper: { calm: [0.8, 1.5, 5.6], hot: [1.6, 0.4, 0.5], at: v3(0, 0.72, -0.78), s: 0.42, c: [1, 0.94, 0.85] },
  finder: { calm: [1, 1.1, 1.6], hot: [1.3, 0.9, 0.8], at: v3(0, 0, -0.52), s: 0.5, c: [1, 0.85, 0.6] },
};
/** Where the portrait frame sits: height, distance, size, tilt */
const FRAME: Record<string, [number, number, number, number]> = { porter: [1.16, -0.86, 0.84, -0.12], gardener: [0.16, -0.6, 1, 0], lifeguard: [1.12, -0.6, 0.95, 0] };
const HOT: C3 = [1, 0.13, 0.06];
/** Points spread evenly over a ball. */
const BALL = (n: number) => Array.from({ length: n }, (_, i) => { const z = 1 - ((i + 0.5) / n) * 2, a = i * 2.39996, r = Math.sqrt(1 - z * z); return v3(r * Math.cos(a), z, r * Math.sin(a)); });
const HEX = BALL(30), BLOBS = BALL(13);

interface Foe { a: Actor; cases: Actor[]; kids: Actor[]; keys: Actor[]; hot: number; shell: number; hands: [V3, V3]; bare: boolean; waves: number; swing: number; kick: number; /** marks of hits */ sores?: Sores; /** bow of a calm machine: seconds left, time of the next one */ bow: number; next: number; /** ice or starch of an Employee of the Month */ suit?: Actor }

/** Draws the machines: moving parts, lamps, warnings, protection, and the shots they fire. */
export class FoeView {
  private foes = new Map<Enemy, Foe>(); private keyPool: Actor[] = []; private corkPool: Actor[] = []; private corks = new Map<number, { p: V3; v: V3; on: boolean }>(); private used = 0; private n = 0;
  private arcs: { a: V3; b: V3; t: number }[] = []; /** spare parts on their way to the ship */ private bits: { a: V3; side: V3; t: number; life: number; n: number }[] = []; private marks: { p: V3; t: number; max: number }[] = []; private shells: { p: V3; t: number; c: C3 }[] = [];
  constructor(private v: View) {}

  build(put: (n: string, k: Kit) => void) { put('bellhop', F.bellhop()); put('fan', F.fan()); put('lifeguard', F.lifeguard()); put('manager', F.manager()); put('manager-worn', F.manager(true)); put('glove-l', F.glove(-1)); put('glove-r', F.glove(1)); put('key', F.key()); put('finder', F.finder()); put('brolly', F.brolly()); put('teeth', F.teeth()); put('keeper', F.keeper()); put('nozzle', F.nozzle()); put('dustbag', F.dustbag()); }
  /** The frame of the chapter's Employee of the Month, built while the chapter loads. */
  enter(id: ChapterId) { const s = STARS[id], v = this.v; if (!s) return; v.put('star', F.portrait(s.trick)); if (s.trick === 'starch') v.put('star-suit', F.starch()); if (s.trick === 'ice') { v.put('star-suit', F.icecube()); v.put('star-bit', F.icecube(true)); } }
  private drop(e: Enemy, f: Foe) { f.a.destroy(); for (const x of [...f.cases, ...f.keys]) x.destroy(); this.foes.delete(e); }
  clear() { for (const [e, f] of this.foes) this.drop(e, f); for (const a of [...this.keyPool, ...this.corkPool]) a.destroy(); this.keyPool = []; this.corkPool = []; this.corks.clear(); this.arcs = []; this.marks = []; this.shells = []; }

  private make(e: Enemy): Foe {
    const v = this.v, M = v.models, root = v.root, worn = e.kind === 'manager' && v.w.chapter.no >= 8, a = new Actor(v, M[(worn ? 'manager-worn' : e.kind) + (e.bare ? '-bare' : '')], root), f: Foe = { a, cases: e.cases.map(() => new Actor(v, M.trunk, root)), kids: [], keys: [], hot: e.hot ? 1 : 0, shell: 0, hands: [v3(-1.15, -0.25, -0.95), v3(1.15, -0.25, -0.95)], bare: e.bare, waves: 0, swing: 0, kick: 0, bow: 0, next: 0 };
    if (e.kind === 'head') a.e.setLocalScale(1.75, 1.75, 1.75);
    if (e.kind === 'gardener') for (let i = 0; i < 2; i++) f.kids.push(a.child(M.shears));
    if (e.kind === 'bellhop') for (const s of [-1, 1]) { const k = a.child(M.fan); k.place(v3(s * 0.62, -0.05, 0.05), new Quat()); f.kids.push(k); }
    if (e.kind === 'finder') f.kids.push(a.child(M.brolly));
    if (e.kind === 'keeper') f.kids.push(a.child(M.nozzle), a.child(M.dustbag));
    if (e.kind === 'manager') { f.kids.push(a.child(M['glove-l']), a.child(M['glove-r'])); for (let i = 0; i < 8; i++) f.keys.push(new Actor(v, M.key, root)); }
    if (v.festive && !e.bare && (e.kind === 'porter' || e.kind === 'head')) { const h = a.child(M.hat); h.place(v3(0, 1.34, 0), Quat.axis(1, 0, 0, 0.12)); f.kids.push(h); }
    if (e.star && M.star) { // the portrait frame, and what the trick needs
      const [y, z, s, x] = FRAME[e.kind] ?? [0, -0.5, 1, 0], p = a.child(M.star); p.place(v3(0, y, z), Quat.axis(1, 0, 0, x)); p.e.setLocalScale(s, s, s); f.kids.push(p); if (M['star-suit']) { f.suit = a.child(M['star-suit']); f.kids.push(f.suit); }
    }
    this.foes.set(e, f); return f;
  }

  /** Positions of all machines and their parts. */
  actors(dt: number, ahead: number) {
    const v = this.v, w = v.w, t = v.t; this.n++;
    for (const [e, f] of this.foes) if (e.hp <= 0 || !w.enemies.includes(e)) { if (e.hp <= 0 && !e.gone && e.p.dist(v.camP) < 90) this.apart(e, f); this.drop(e, f); }
    for (const e of w.enemies) {
      if (e.hp <= 0) continue; let f = this.foes.get(e) ?? this.make(e); if (e.bare && !f.bare) f = this.bare(e, f);
      // a machine in a room that cannot be seen is not drawn, the Night Manager always is
      const on = e instanceof Manager || !v.hid.hides(e, e.p, e.def.r + 1.5); if (!f.a.seen(on)) { for (const c of f.cases) c.show(false); continue; } const ep = e.p.clone().addS(e.v, ahead), lv = e.q.unrot(e.v), L = LAMP[e.kind];
      f.kick *= Math.exp(-7 * dt); if (f.kick > 0.01) ep.addS(e.q.fwd(), -f.kick);
      const sway = e.kind === 'bellhop' ? 0.035 : e.kind === 'manager' ? 0.012 : 0.022, dizzy = e.blind > 0 ? Math.sin(t * 9 + e.phase) * 0.22 : 0;
      // a calm machine bows when a guest comes close
      if (e.kind !== 'bellhop' && !e.hot && !w.stealth && t > f.next && f.bow <= 0) { const d = sub(w.player.p, e.p), l = d.len(); if (l < 17 && d.dot(e.q.fwd()) > l * 0.72) { f.bow = 1.5; f.next = t + 22; } } if (e.hot) f.bow = 0; f.bow = Math.max(0, f.bow - dt); const bow = f.bow > 0 ? Math.pow(Math.sin((f.bow / 1.5) * Math.PI), 0.7) * (e.kind === 'manager' ? 0.3 : 0.42) : 0;
      f.a.place(ep, e.q.clone().mul(Quat.axis(0, 0, 1, clamp(-lv.x * sway, -0.6, 0.6) + dizzy)).mul(Quat.axis(1, 0, 0, clamp(lv.z * sway * 0.65, -0.35, 0.35) - bow)));
      f.a.light(ep, dt, [...f.cases, ...f.kids, ...f.keys]);
      // lamp: eases between white and red, blinks fast while an attack is coming, flickers when blinded
      f.hot += ((e.hot ? 1 : 0) - f.hot) * damp(9, dt); const k = (e.warnT > 0 || w.squad.toss.loads(e) ? 1.15 + Math.sin(t * 40) * 0.55 : 1) * (e.blind > 0 ? 0.25 + 0.5 * Math.abs(Math.sin(t * 31 + e.phase)) : 1), h = f.hot; f.a.lamp([(L.calm[0] + (L.hot[0] - L.calm[0]) * h) * k, (L.calm[1] + (L.hot[1] - L.calm[1]) * h) * k, (L.calm[2] + (L.hot[2] - L.calm[2]) * h) * k]);
      e.cases.forEach((c, i) => { f.cases[i].show(c.hp > 0); if (c.hp > 0) { f.cases[i].place(c.box.c.clone().addS(e.v, ahead), c.box.q); f.cases[i].e.setLocalScale(c.box.h.x / 1.25, c.box.h.y / 1.35, c.box.h.z / 0.4); } });
      if (e.kind === 'gardener') { const s = 0.18 + Math.abs(Math.sin(t * (e.warnT > 0 ? 24 : e.hot ? 5 : 1.6))) * 0.35; f.kids.slice(0, 2).forEach((x, i) => x.place(v3(0, -0.12, -0.92), Quat.axis(1, 0, 0, -Math.PI / 2).mul(Quat.axis(0, 0, 1, (i ? -1 : 1) * s)))); }
      if (e.kind === 'bellhop') { const r = t * (26 + e.v.len()) + e.phase; f.kids.slice(0, 2).forEach((x, i) => x.place(v3((i ? 1 : -1) * 0.62, -0.05, 0.05), Quat.axis(0, 0, 1, (i ? -1 : 1) * 0.12).mul(Quat.axis(0, 1, 0, (i ? 1 : -1) * r)))); }
      if (e.kind === 'finder') { const go = e.hot ? 1 : 0; f.swing += (go - f.swing) * damp(5, dt); f.waves += dt * (1.6 + f.swing * 16); f.kids[0].place(v3(0, 0.62 + Math.sin(t * 2.2) * 0.02, 0), Quat.axis(1, 0, 0, -0.1 - f.swing * 0.35).mul(Quat.axis(0, 1, 0, f.waves))); }
      if (e instanceof Keeper) { const p = e.power, g = e.gulp, z = e.bag + g * 0.06 + (e.ready > 0 ? Math.sin(t * 46) * 0.07 : 0) + Math.sin(t * 2.3 + e.phase) * 0.015, x = 0.66 + z * 0.95, y = 0.78 + z * 0.5, n = f.kids[0], b = f.kids[1], j = p * 0.05 * Math.sin(t * 71); n.place(v3(j * 0.4, -0.35 + j, -1.5 + g * 0.12), Quat.axis(1, 0, 0, j + (e.hot ? 0 : -0.5 + Math.sin(t * 1.3 + e.phase) * 0.12)).mul(Quat.axis(0, 1, 0, e.hot ? Math.sin(t * 2.7) * 0.06 : Math.sin(t * 0.9 + e.phase) * 0.5))); b.place(v3(0, 0.1, 0.72 - z * 0.1), Quat.axis(1, 0, 0, 1.05 - z * 0.7 + clamp(lv.z * 0.012, -0.2, 0.2) + p * 0.03 * Math.sin(t * 57)).mul(Quat.axis(0, 0, 1, clamp(lv.x * 0.02, -0.25, 0.25)))); b.e.setLocalScale(x, y, x); }
      if (f.suit && e.star) { const i = e.star.ice, on = i > 0 || e.star.stiff, s = i > 0 ? 0.84 + i * 0.16 : 1; if (f.suit.e.enabled !== on) f.suit.show(on); f.suit.e.setLocalScale(s, s, s); }
      if (e instanceof Manager) this.hands(e, f, ep, dt);
    }
    // thrown keys spin
    let i = 0; for (const s of w.shots) if (s.kind === 'key' && i < 36) { const a = (this.keyPool[i] ??= new Actor(v, v.models.key, v.root)); i++; a.show(true); a.place(s.p.clone().addS(s.d, s.speed * ahead), Quat.look(s.d).mul(Quat.axis(0, 0, 1, t * 5 + s.id)).mul(Quat.axis(1, 0, 0, t * 13 + s.id * 2))); a.e.setLocalScale(1.15, 1.15, 1.15); a.light(s.p, dt); }
    for (this.used = i; i < this.keyPool.length; i++) this.keyPool[i].show(false);
    // corks tumble, and half of them lie around afterwards
    let c = 0; for (const x of this.corks.values()) x.on = false; for (const s of w.shots) if (s.kind === 'cork' && c < 40) { const o = this.corks.get(s.id); if (o) { o.on = true; o.p.copy(s.p); o.v.copy(s.d).mul(s.speed * 0.25); } else if (s.id % 2) this.corks.set(s.id, { p: s.p.clone(), v: s.d.clone().mul(s.speed * 0.25), on: true }); const a = (this.corkPool[c] ??= new Actor(v, v.models.cork, v.root)); c++; a.show(true); a.place(s.p.clone().addS(s.d, s.speed * ahead), Quat.look(s.d).mul(Quat.axis(1, 0, 0, t * 17 + s.id * 2)).mul(Quat.axis(0, 0, 1, s.id))); a.e.setLocalScale(1.5, 1.5, 1.5); a.light(s.p, dt); }
    for (; c < this.corkPool.length; c++) this.corkPool[c].show(false); for (const [id, x] of this.corks) if (!x.on) { this.corks.delete(id); v.wreck.add('cork', x.p, Quat.look(v.rng.dir()), x.v, 0.07, { s: 1.5, spin: 12, life: 15 }); }
  }

  /** The hat flies off. */
  private bare(e: Enemy, f: Foe) {
    const { hot, shell, hands, waves, swing, bow, next, sores } = f, v = this.v; this.drop(e, f); const n = this.make(e); Object.assign(n, { hot, shell, hands, waves, swing, bow, next, sores, kick: 0.35 }); if (sores) n.a.sore(sores.data);
    if (e.p.dist(v.camP) < 90) { v.wreck.lose(e.kind === 'manager' && v.w.chapter.no >= 8 ? 'manager-worn' : e.kind, e.p, e.q, e.v, e.kind === 'head' ? 1.75 : 1); v.fx.smoke(e.q.rot(v3(0, e.def.r * 0.8, 0)).add(e.p), 5, 0.7, 2, 0.4, 0.8); } return n;
  }

  private sores(e: Enemy, f: Foe) { if (!f.sores) { f.sores = new Sores(); f.a.sore(f.sores.data); } return f.sores; }
  /** A shot of the ship has hit a machine: a dent or a burnt hole that stays. */
  mark(p: V3, big: boolean) {
    let best: Enemy | null = null, m = 0.9; for (const e of this.foes.keys()) { const d = Math.abs(e.p.dist(p) - e.def.r); if (e.hp > 0 && d < m) { m = d; best = e; } } const f = best && this.foes.get(best); if (!best || !f) return;
    const R = this.v.rng; this.sores(best, f).add(p, this.v.w.player.p, best.p, best.q, best.def.r, soreCell(big, R), (big ? 0.58 : 0.42) * Math.min(1.3, Math.max(0.6, best.def.r / 1.4)) * R.range(0.85, 1.15), big ? 1 : 0.8, best.kind === 'head' ? 1.75 : 1);
  }
  /** An explosion next to it blackens a machine. */
  soot(p: V3, r: number) { for (const [e, f] of this.foes) if (e.hp > 0 && e.p.dist(p) < r + e.def.r) this.sores(e, f).add(e.p.clone().addS(p.clone().addS(e.p, -1).norm(), e.def.r), p, e.p, e.q, e.def.r, sootCell(this.v.rng), e.def.r * 0.7, 0, e.kind === 'head' ? 1.75 : 1); }

  /** A beaten machine: everything it wore and carried flies through the room. */
  private apart(e: Enemy, f: Foe) {
    const W = this.v.wreck, R = this.v.rng, s = e.kind === 'head' ? 1.75 : 1, fly = (n: number) => e.v.clone().mul(0.6).addS(R.dir(), n).add(v3(0, n * 0.4, 0)), at = (x: number, y: number, z: number) => e.q.rot(v3(x, y, z)).add(e.p);
    W.burst((e.kind === 'manager' && this.v.w.chapter.no >= 8 ? 'manager-worn' : e.kind) + (f.bare ? '-bare' : ''), e.p, e.q, e.v, e.kind === 'bellhop' ? 5 : e.kind === 'manager' ? 9 : 7, s);
    if (e.star) { W.add('star', at(0, 0.6, -0.8), e.q, fly(4).add(v3(0, 4, 0)), 0.5, { spin: 3, drag: 0.6, life: 14 }); this.v.fx.flash(e.p, 1, 0.75, 0.3, 30, 24, 0.4); for (let i = 0; i < 26; i++) this.v.fx.add({ cell: FX.solid, p: e.p.clone(), v: R.dir().mul(R.range(3, 9)).add(v3(0, 3, 0)), life: R.range(1.4, 2.8), s0: 0.08, s1: 0.06, vr: R.range(-9, 9), r: 2.2, g: 1.45, b: 0.4, a: 1, drag: 1.3, grav: 3 }); }
    for (const c of e.cases) if (c.hp > 0) W.add('trunk', c.box.c, c.box.q, fly(4), 0.45, { spin: 4, s: c.box.h.x / 1.25 });
    if (e.kind === 'gardener') for (const g of [-0.2, 0.2]) W.add('shears', at(g, -0.12, -1), e.q, fly(6), 0.08);
    if (e.kind === 'bellhop') for (const g of [-0.62, 0.62]) W.add('fan', at(g, 0, 0), e.q, fly(8), 0.05, { spin: 16 });
    if (e.kind === 'finder') { W.add('brolly', at(0, 0.9, 0), e.q, fly(6), 0.5, { spin: 6, drag: 1 }); W.add('teeth', at(0, 0.1, -0.4), e.q, fly(4).add(v3(0, 3, 0)), 0.1, { spin: 9 }); W.add('shears', at(0.2, 0, 0), e.q, fly(6), 0.08); W.add('hat', at(0, 0.3, 0), e.q, fly(5), 0.25, { spin: 7 }); for (let i = 0; i < 5; i++) W.add(['cl-sock', 'cl-shirt', 'cl-towel', 'cl-sock', 'cl-trunks'][i], at(0, 0.1, 0), Quat.look(R.dir()), fly(6), 0.1, { drag: 1.6, spin: 5 }); }
    if (e.kind === 'keeper') { const full = (e as Keeper).bag >= 1; W.add('nozzle', at(0, -0.35, -1.7), e.q, fly(6), 0.3, { spin: 6 }); if (!full) W.add('dustbag', at(0, 0.5, 1.1), e.q, fly(3), 0.5, { spin: 2, drag: 1.6 }); for (let i = 0; i < (full ? 9 : 3); i++) W.add(['cl-sock', 'cl-towel', 'cl-shirt', 'cl-sock', 'cl-trunks'][i % 5], at(0, 0.5, 0.9), Quat.look(R.dir()), fly(full ? 9 : 5), 0.1, { drag: 1.5, spin: 6 }); }
    if (e.kind === 'manager') { W.add('glove-l', at(-1.1, -0.2, -0.9), e.q, fly(5), 0.12, { drag: 1.2 }); W.add('glove-r', at(1.1, -0.2, -0.9), e.q, fly(5), 0.12, { drag: 1.2 }); for (let i = 0; i < f.keys.length; i++) W.add('key', at(Math.cos(i) * 1.5, -0.7, Math.sin(i) * 1.5), Quat.look(R.dir()), fly(9), 0.06, { spin: 14 }); }
  }

  /** Everything that flies into the nozzle of the Housekeeper. The streaks begin around the ship, so that its pull can be seen. */
  private suction(e: Keeper, pos: V3, emit: boolean) {
    const v = this.v, b = v.batch, fx = v.fx, R = v.rng, t = v.t, o = e.nozzle(), f = e.q.fwd(), r = e.q.right(), u = e.q.up();
    if (e.warnT > 0) { const s = 1 + Math.sin(t * 40) * 0.3; b.sprite(FX.flare, o, 1.5 * s * (0.4 + e.power), t * 3, 3.4, 1.7, 0.6); v.req.push({ p: o.clone().addS(f, 0.4), r: 1, g: 0.55, b: 0.22, i: 4, range: 11 }); }
    if (e.ready > 0 && emit && R.next() < 0.5) fx.smoke(e.q.rot(v3(0, 0.9, 1.3)).add(e.p), 1, 0.5, 1.5, 0.5, 0.6);
    // a full bag can be seen in the dark as well
    if (e.bag > 0.1) { const z = e.bag * (e.bag > 0.7 ? 0.8 + 0.35 * Math.sin(t * 17) : 0.8); v.req.push({ p: e.q.rot(v3(0.5, 2.3 + e.bag * 0.5, -0.5)).add(e.p), r: 1, g: e.bag > 0.7 ? 0.55 : 0.8, b: e.bag > 0.7 ? 0.3 : 0.6, i: 9 * z, range: 7 }); }
    if (e.power < 0.05 || (e.suck <= 0 && e.warnT <= 0)) return; const p = e.power, full = e.suck > 0;
    for (let i = 0; i < 4; i++) { const k = 1 - ((t * 1.9 + i / 4) % 1), d = 0.2 + k * 3, a = (1 - k) * p * 0.3; b.sprite(FX.ring, o.clone().addS(f, d), 0.45 + k * 1.3, 0, a, a, a * 0.9); }
    const line = (q: V3, n: number) => { const l = sub(o, q), len = l.len(); if (len < 1.5) return; const sp = 16 + 16 * p; fx.add({ cell: FX.dot, p: q, v: l.mul(sp / len), life: (len - 0.6) / sp, s0: R.range(0.02, 0.05) * n, s1: 0.012, r: 0.95, g: 0.9, b: 0.78, a: 0.9 }); };
    const room = clamp(o.dist(v.camP) - 3.5, 1.5, 11); for (let i = 0; i < 9; i++) { const a = i * 0.698 + Math.sin(i * 7) * 0.3, k = 1 - ((t * (1.5 + (i % 3) * 0.3) + i * 0.37) % 1), d = 0.8 + k * room, w = d * 0.42, x = (z: number, y: number) => o.clone().addS(f, z).addS(r, Math.cos(a + z * 0.12) * y).addS(u, Math.sin(a + z * 0.12) * y), g = p * (1 - k) * 0.42; b.streak(FX.beam, x(d, w), x(Math.max(0.3, d - 2.2), Math.max(0.12, w - 0.95)), 0.06, g, g, g * 0.9); }
    if (!emit) return; for (let i = 0; i < 2; i++) { const d = R.range(4, 15), a = R.range(0, 6.3), w = d * R.range(0.1, 0.5); line(o.clone().addS(f, d).addS(r, Math.cos(a) * w).addS(u, Math.sin(a) * w), 1); }
    const s = sub(pos, o), l = s.len(); if (full && l < BAG.reach && s.dot(f) > l * BAG.cone) for (let i = 0; i < 2; i++) line(pos.clone().addS(s, R.range(-0.25, 0.35)).addS(r, R.range(-3.5, 3.5)).addS(u, R.range(-2.5, 2.5)), 0.8);
  }

  /** The white gloves of the Night Manager say what is coming, the keys circle around it. */
  private hands(e: Manager, f: Foe, ep: V3, dt: number) {
    const t = this.v.t, side = e.waves % 2 ? 1 : 0; if (e.waves !== f.waves) { if (e.waves < f.waves) f.swing = 1; f.waves = e.waves; } f.swing = Math.max(0, f.swing - dt * 4.5);
    for (const i of [0, 1]) {
      const s = i ? 1 : -1, to = v3(s * 1.15, -0.25 + Math.sin(t * 1.7 + i * 2) * 0.07, -0.95), rot = [0, 0, 0];
      if (e.mode === 'leave') { if (i) { to.set(0.52, 2.25, -0.62); rot[0] = 0.5; rot[2] = 0.9; } }
      else if (e.move === 'keys') { to.set(s * 1.5, 0.75, 0.1); rot[0] = 0.9; if (e.warnT <= 0 && side !== i) { to.set(s * 0.8, 0.15, -1.75); rot[0] = -0.25; } }
      else if (e.move === 'room') { const a = t * 2.1 + i * Math.PI; to.set(s * 1.5 + Math.cos(a) * 0.25, 0.9 + Math.sin(a) * 0.45, -0.7); rot[0] = 1.3; rot[2] = -s * 0.7; } else if (e.move === 'circle') { to.set(s * 1.35, 1.1, -0.75); rot[0] = 1.2; rot[2] = -s * 0.5; }
      else if (e.move === 'dash' || e.dashing > 0) { to.set(s * 0.5, 0.35, -0.95); rot[2] = -s * 0.7; rot[1] = s * 0.6; }
      else if (e.move === 'dark') { if (i) { to.set(1.05, 1.75, -0.8); rot[0] = 1.4; } }
      f.hands[i].lerp(to, damp(e.move ? 11 : 6, dt)); f.kids[i].place(f.hands[i], Quat.axis(0, 1, 0, rot[1]).mul(Quat.axis(1, 0, 0, rot[0])).mul(Quat.axis(0, 0, 1, rot[2])));
    }
    const up = e.move === 'circle' ? clamp(e.open * 1.4, 0, 1) : 0;
    f.keys.forEach((k, i) => {
      const a = i * 0.785 + (e.move === 'circle' ? e.phase : e.phase * 0.8), belt = v3(Math.cos(a) * 1.75, -0.75 + Math.sin(a * 2 + 1) * 0.12, Math.sin(a) * 1.75), ring = v3(Math.cos(a) * 3, 0.6 + Math.sin(a) * 3, -0.2), p = belt.lerp(ring, up);
      const gone = e.mode === 'leave' || (e.move === 'circle' && e.warnT <= 0 && !Array.from({ length: Math.max(0, e.waves) }, (_, j) => (j + 1) % 8).includes(i)); k.show(!gone);
      if (!gone) k.place(e.q.rot(p).add(ep), up > 0.5 ? e.q.clone().mul(Quat.axis(0, 0, 1, t * 3 + i)) : e.q.clone().mul(Quat.axis(0, 1, 0, -a)).mul(Quat.axis(1, 0, 0, Math.PI / 2 - 0.2)));
    });
  }

  /** Light, glow and warnings around the machines. */
  draw(pos: V3, ahead: number, emit: boolean, dt: number) {
    const v = this.v, w = v.w, b = v.batch, t = v.t, fx = v.fx, R = v.rng, req = v.req, fl = 0.85 + Math.sin(t * 50) * 0.12, cam = v.camP;
    for (const e of w.enemies) {
      if (e.hp <= 0 || e.p.dist(pos) > 130) continue; const f = this.foes.get(e); if (!f) continue; f.sores?.cool(dt);
      const q = e.q.fwd(), ep = e.p.clone().addS(e.v, ahead), L = LAMP[e.kind], h = f.hot, c: C3 = [L.c[0] + (HOT[0] - L.c[0]) * h, L.c[1] + (HOT[1] - L.c[1]) * h, L.c[2] + (HOT[2] - L.c[2]) * h], lamp = e.q.rot(L.at).add(ep), see = sub(cam, lamp), far = see.len(), face = Math.max(0, see.dot(q) / (far || 1)), boss = e.kind === 'head';
      const k = (0.35 + face) * (e.warnT > 0 ? 1.4 : 1) * (e.blind > 0 ? 0.4 : 1) * Math.min(1, 0.2 + far * 0.16); if (e.kind !== 'manager' && e.kind !== 'finder') b.sprite(FX.glow, lamp, L.s * (1 + far * 0.006), 0, c[0] * 1.5 * k, c[1] * 1.5 * k, c[2] * 1.5 * k);
      if (e.kind === 'porter' || boss) b.sprite(FX.glow, ep.clone().addS(e.q.up(), boss ? -2.3 : -1.42), (boss ? 1.5 : 0.85) * fl, 0, 1.6 * c[0], 1.3 * c[1], c[2]);
      // the light of a searching machine can be seen in the air
      if (w.stealth && e.blind <= 0 && far < 80) for (let i = 1; i < 8; i++) { const d = i * 1.9, a = 0.075 / (0.7 + i * 0.42); b.sprite(FX.glow, lamp.clone().addS(q, d), 0.45 + d * 0.25, 0, c[0] * a, c[1] * a, c[2] * a); }
      if (e.kind === 'porter' || e.kind === 'gardener' || boss) if (e.warnT > 0) { const s = 1 + Math.sin(t * 40) * 0.3, m = ep.clone().addS(q, e.def.r + 0.2), g = e.kind === 'gardener' ? [1.2, 3, 0.5] : [4, 1.2, 0.35]; b.sprite(FX.flare, m, (boss ? 3 : 1.7) * s, t * 3, g[0], g[1], g[2]); req.push({ p: m, r: g[0] / 4, g: g[1] / 4, b: g[2] / 4, i: 5, range: 12 }); }
      if (e instanceof Bellhop) this.bell(e, ep, c, emit); else if (e instanceof Lifeguard) this.guard(e, ep, far); else if (e instanceof Manager) this.night(e, f, ep, emit, dt);
      if (e.hp < e.max * 0.4 && emit && R.next() < 0.35) { fx.smoke(ep, 1, 0.7, 1, 0.08, 1.1); if (R.next() < 0.3) fx.sparks(ep, null, 3, 6, 4, 2.4, 1); }
      if (e.mode === 'retreat' && !e.hasGoal && emit && R.next() < 0.3) fx.add({ cell: FX.glow, p: ep.clone().addS(R.dir(), 1), v: v3(0, 2, 0), life: 0.6, s0: 0.2, s1: 0.05, r: 0.5, g: 3, b: 1.4 });
      if (e instanceof Keeper) this.suction(e, pos, emit);
      if (e.star) this.star(e.star, ep, emit);
      if (e.foam > 0) { const g = Math.min(1, e.foam * 1.5), l = clamp(f.a.sh[0] * 1.5, 0.36, 0.95), r = e.def.r; BLOBS.forEach((d, i) => b.sprite(FX.smoke, ep.clone().addS(e.q.rot(d), r * 0.8), r * (0.62 + (i % 3) * 0.12) * g, i, l, l, l * 0.98, 0.92)); if (emit && R.next() < 0.4) fx.add({ cell: FX.smoke, p: ep.clone().addS(R.dir(), r * 0.8), life: 1, s0: 0.22, s1: 0.1, r: l, g: l, b: l, a: 0.9, grav: 5 }); }
      if (e.lit > 0) { const z = Math.min(1, e.lit * 2), m = ep.clone().addS(e.q.up(), e.def.r * 0.85).addS(e.q.right(), e.def.r * 0.6).addS(q, e.def.r * 0.3), s = z * (0.8 + Math.sin(t * 27 + e.phase) * 0.18); b.sprite(FX.flare, m, 0.75 * s, t * 2, 4 * z, 2.6 * z, 1.2 * z); b.sprite(FX.glow, m, 1.5 * s, 0, 1.2 * z, 0.6 * z, 0.2 * z); req.push({ p: m.clone().addS(q, 0.5), r: 1, g: 0.72, b: 0.4, i: 14 * s, range: 16 }); if (emit && R.next() < 0.3) fx.sparks(m, null, 1, 4, 4, 3, 1.1); }
      if (e.burn > 0) { const z = Math.min(1, e.burn * 2), r = e.def.r; for (let i = 0; i < 5; i++) { const a = i * 2.4 + e.phase, l = (t * 1.7 + i * 0.21) % 1, p = ep.clone().addS(e.q.right(), Math.cos(a) * r * 0.55).addS(q, Math.sin(a) * r * 0.55); p.y += -r * 0.2 + l * r * 1.5; b.sprite(FX.glow, p, (0.55 - l * 0.35) * r * z, 0, 3.4 * (1 - l) * z, 1.2 * (1 - l) * z, 0.25 * (1 - l) * z); } if (emit && R.next() < 0.5) fx.smoke(ep.clone().add(v3(0, r, 0)), 1, 0.5, 1.4, 0.1, 1); req.push({ p: ep.clone().add(v3(0, r * 0.6, 0)), r: 1, g: 0.45, b: 0.12, i: 7 * z, range: 11 }); }
      if (e.blind > 0) for (let i = 0; i < 4; i++) { const a = t * 4.5 + i * 1.571, u = e.q.up(), x = e.q.right(), p = ep.clone().addS(u, e.def.r + 0.5).addS(x, Math.cos(a) * e.def.r * 0.7).addS(q, Math.sin(a) * e.def.r * 0.7); b.sprite(FX.flare, p, 0.36, a, 3.4, 2.7, 1.1); }
    }
    this.loads(ahead, emit); this.pours(ahead, emit); this.team(ahead, emit);
    // nuts and springs fly in a curve to the hatch under the nose
    if (this.bits.length) { const to = pos.clone().addS(w.player.q.up(), -1.1).addS(w.player.q.fwd(), 0.9); for (const x of this.bits) { x.t += dt; const k = clamp(x.t / x.life, 0, 1), z = k * k * (3 - 2 * k), p = x.a.clone().lerp(to, z).addS(x.side, Math.sin(k * Math.PI)); b.sprite(FX.shard, p, 0.1, x.t * 14 + x.n, 1.7, 1.15, 0.45); b.sprite(FX.glow, p, 0.3, 0, 1, 0.62, 0.16); if (emit && R.next() < 0.3) fx.add({ cell: FX.dot, p, life: 0.3, s0: 0.03, s1: 0.01, r: 2.4, g: 1.5, b: 0.5 }); } this.bits = this.bits.filter((x) => x.t < x.life); }
    for (const x of this.arcs) { x.t -= dt; const d = sub(x.b, x.a), l = d.len(), n = Math.max(3, Math.round(l / 1.6)); let p = x.a; for (let i = 1; i <= n; i++) { const z = x.a.clone().addS(d, i / n); if (i < n) z.addS(R.dir(), 0.55); b.streak(FX.beam, p, z, 0.2, 2.2, 4.4, 8); b.streak(FX.beam, p, z, 0.7, 0.3, 0.7, 1.6); p = z; } req.push({ p: x.a.clone().lerp(x.b, 0.5), r: 0.4, g: 0.7, b: 1, i: 14, range: 16 }); }
    this.arcs = this.arcs.filter((x) => x.t > 0);
    for (const m of this.marks) { m.t -= dt; const z = m.t / m.max; b.sprite(FX.ring, m.p, 1.2 + z * 2.6, 0, 1.3, 2, 4.4); b.sprite(FX.glow, m.p, 1.6, 0, 0.5, 0.8, 1.8); } this.marks = this.marks.filter((m) => m.t > 0);
    // pieces of a broken protection
    for (const s of this.shells) { s.t -= dt; const z = Math.max(0, s.t / 0.9), r = 2.5 + (1 - z) * 2.4; HEX.forEach((d, i) => { const p = s.p.clone().addS(d, r + (i % 4) * 0.3 * (1 - z)); b.sprite(FX.hex, p, 0.5 * z + 0.1, i + (1 - z) * 5, s.c[0] * z, s.c[1] * z, s.c[2] * z); }); } this.shells = this.shells.filter((s) => s.t > 0);
  }

  /** What shows that they work together: the beam of a Gardener that mends, and the red thread between those who are about to fire on one signal. */
  private team(ahead: number, emit: boolean) {
    const v = this.v, w = v.w, b = v.batch, R = v.rng, t = v.t, at = (e: Enemy) => e.p.clone().addS(e.v, ahead);
    for (const e of w.enemies) if (e.mend && e.mending && e.hp > 0 && e.blind <= 0 && e.hitT <= 0) {
      const a = at(e).addS(e.q.fwd(), e.def.r), c = at(e.mend), d = sub(c, a), s = cross(d, e.q.up()).norm(); let p = a; for (let i = 1; i <= 7; i++) { const z = a.clone().addS(d, i / 7).addS(s, Math.sin((i / 7) * Math.PI) * Math.sin(t * 9 + i) * 0.35); b.streak(FX.beam, p, z, 0.1, 0.5, 3.4, 1.2); b.streak(FX.beam, p, z, 0.5, 0.06, 0.55, 0.2); p = z; }
      { const u = (t * 1.4) % 1, g = 1 - u; b.sprite(FX.ring, c, e.mend.def.r * (1.1 + u * 0.5), 0, 0.1 * g, 0.9 * g, 0.3 * g); } v.req.push({ p: c, r: 0.3, g: 1, b: 0.45, i: 5, range: 11 }); if (emit && R.next() < 0.5) v.fx.add({ cell: FX.glow, p: c.clone().addS(R.dir(), e.mend.def.r), v: v3(0, 1.6, 0), life: 0.6, s0: 0.16, s1: 0.04, r: 0.4, g: 2.8, b: 1 });
    }
    const V = w.squad.volley; if (V) { const k = 1 - V.t / V.time, l = V.who.filter((e) => e.hp > 0 && e.warnT > 0); for (let i = 0; i + 1 < l.length; i++) { const a = at(l[i]), c = at(l[i + 1]), g = (0.25 + k * 0.9) * (0.8 + Math.sin(t * 40) * 0.2); b.streak(FX.beam, a, c, 0.1, 3.4 * g, 0.6 * g, 0.2 * g); b.streak(FX.beam, a, c, 0.5, 0.45 * g, 0.06 * g, 0.03 * g); } }
  }

  /** Employee of the Month: a glint on the gold, and what its trick looks like. */
  private star(s: Star, ep: V3, emit: boolean) {
    const v = this.v, w = v.w, b = v.batch, t = v.t, R = v.rng, e = s.e, r = e.def.r, [y, z, k] = FRAME[e.kind] ?? [0, -0.5, 1], at = (x: number, h: number, d: number) => e.q.rot(v3(x, h, d)).add(ep), g = Math.max(0, Math.sin(t * 1.9 + e.phase)) ** 12;
    b.sprite(FX.flare, at(0.6 * k, y + 0.78 * k, z - 0.12), 0.9 * g, t, 4 * g, 3 * g, 1.2 * g); v.req.push({ p: at(0, y, z - 1.1), r: 1, g: 0.78, b: 0.4, i: 1.2, range: 6 });
    if (s.well) { const u = (t * 1.1) % 1, f = 1 - u; b.sprite(FX.ring, ep, r * (0.7 + u * 1.1), 0, 0.15 * f, 1.3 * f, 0.35 * f); b.sprite(FX.glow, ep, r * 2.2, 0, 0.04, 0.34, 0.08); v.req.push({ p: ep, r: 0.3, g: 1, b: 0.35, i: 7, range: 11 }); if (emit) for (let i = 0; i < 2; i++) v.fx.add({ cell: FX.glow, p: ep.clone().addS(R.dir(), r), v: v3(0, 1.8, 0), life: 0.8, s0: 0.17, s1: 0.04, r: 0.5, g: 2.9, b: 0.7 }); }
    if (s.call > 0) { const m = at(-0.86, y - 0.25, z - 0.6); for (let i = 0; i < 4; i++) { const u = (t * 1.6 + i / 4) % 1, f = (1 - u) ** 2 * 0.5; b.sprite(FX.ring, m, 0.4 + u * 5, 0, 2.2 * f, 1.3 * f, 0.35 * f); } b.sprite(FX.flare, m, 1 + Math.sin(t * 60) * 0.35, t * 5, 3.4, 2.3, 0.7); v.req.push({ p: m, r: 1, g: 0.65, b: 0.2, i: 5, range: 14 }); }
    if (s.ice > 0 && emit && R.next() < 0.35) v.fx.add({ cell: FX.smoke, p: ep.clone().addS(R.dir(), r), v: v3(0, -0.9, 0), life: 1.3, s0: 0.3, s1: 1, r: 0.55, g: 0.66, b: 0.74, a: 0.12 }); if (s.ice > 0 && (s.ice < 1 || e.lit > 0) && emit && R.next() < 0.6) v.fx.add({ cell: FX.dot, p: ep.clone().add(v3(R.range(-1, 1), -1.3, R.range(-1, 1))), life: 0.9, s0: 0.05, s1: 0.04, r: 0.5, g: 0.72, b: 0.85, a: 0.8, grav: 9.8 });
    if (s.trick === 'boss' && e.blind <= 0) for (const x of w.enemies) if (x !== e && x.hp > 0 && w.stars.cover(x) < 1) { // a golden line to everybody it looks after
      const c = x.p, d = sub(c, ep), q = cross(d, v3(0, 1, 0)).norm(); let p = ep; for (let i = 1; i <= 6; i++) { const n = ep.clone().addS(d, i / 6); n.y -= Math.sin((i / 6) * Math.PI) * 0.6; n.addS(q, Math.sin(t * 2 + i) * 0.08); b.streak(FX.beam, p, n, 0.07, 1.7, 1.15, 0.35); b.streak(FX.beam, p, n, 0.35, 0.2, 0.13, 0.03); p = n; } b.sprite(FX.ring, c, x.def.r * 1.45, 0, 0.5, 0.34, 0.1);
      const u = (t * 0.9 + x.phase) % 1; b.sprite(FX.flare, ep.clone().addS(d, u), 0.4, t * 3, 2.6, 1.8, 0.6);
    }
  }
  /** Calm Gardeners water the plants. */
  private pours(ahead: number, emit: boolean) {
    const v = this.v, R = v.rng; for (const [e, j] of v.w.squad.toss.water) {
      if (!j.on || e.hp <= 0 || e.p.dist(v.camP) > 60) continue; const o = e.q.rot(v3(0, -0.3, -1.12)).add(e.p).addS(e.v, ahead), to = j.p.c.clone(); to.y += j.p.box.h.y * 0.6; const d = sub(to, o), T = Math.max(0.3, Math.hypot(d.x, d.z) / 6);
      if (emit) for (let i = 0; i < 3; i++) v.fx.add({ cell: FX.dot, p: o.clone().addS(R.dir(), 0.1), v: v3(d.x / T, d.y / T + 4.9 * T, d.z / T).addS(R.dir(), 0.45), life: T, s0: 0.035, s1: 0.05, r: 0.5, g: 0.75, b: 0.95, a: 0.7, grav: 9.8, streak: 0.03 });
      if (emit && R.next() < 0.3) v.fx.add({ cell: FX.smoke, p: to.clone().addS(R.dir(), 0.3), life: 0.5, s0: 0.1, s1: 0.4, r: 0.6, g: 0.7, b: 0.75, a: 0.18 });
    }
  }
  /** Furniture in the hands of a machine: beams that get redder until it flies. */
  private loads(ahead: number, emit: boolean) {
    const v = this.v, w = v.w, b = v.batch, t = v.t, R = v.rng;
    for (const l of w.squad.toss.list) {
      const p = l.p.c.clone().addS(l.p.v, l.fly ? ahead : 0); if (p.dist(v.camP) > 110) continue; const s = l.size;
      if (l.fly) { if (l.t > -1.2) { b.streak(FX.streak, p.clone().addS(l.p.v, -0.13), p, s * 0.5, 0.9, 0.35, 0.12); if (emit && R.next() < 0.5) v.fx.add({ cell: FX.smoke, p: p.clone().addS(R.dir(), s * 0.5), life: 0.6, s0: 0.12, s1: 0.45, r: 0.45, g: 0.4, b: 0.34, a: 0.22 }); } continue; }
      const e = l.e, ep = e.p.clone().addS(e.v, ahead), night = e.kind === 'manager', k = l.tidy ? 0 : clamp(1 - l.t / l.wait, 0, 1), late = l.t < 0.45 && !l.tidy ? 1 + Math.sin(t * 60) * 0.45 : 1, c: C3 = l.tidy ? [1.5, 1.4, 1.1] : night ? [0.7 + k * 3.4 * k, 1.1 - k * 0.6, 3 - k * 2.4] : [2.2 + k * 2, 1.35 - k * 1.05, 0.35 - k * 0.2], a = (0.35 + k * 0.65) * late, f = this.foes.get(e), z = e.kind === 'head' ? 1.75 : 1;
      for (const g of [-1, 1]) {
        const h = (night && f ? e.q.rot(f.hands[g > 0 ? 1 : 0]) : e.q.rot(v3(g * 0.72 * z, -0.22 * z, -1.15 * z))).add(ep), d = sub(p, h), side = cross(d, e.q.fwd()).norm(); let from = h;
        for (let i = 1; i <= 5; i++) { const q = h.clone().addS(d, i / 5).addS(side, Math.sin((i / 5) * Math.PI) * (g * 0.35 + Math.sin(t * 13 + i * 2 + g) * 0.12)); b.streak(FX.beam, from, q, 0.07 + k * 0.05, c[0] * a, c[1] * a, c[2] * a); b.streak(FX.beam, from, q, 0.34, c[0] * a * 0.16, c[1] * a * 0.16, c[2] * a * 0.16); from = q; }
        b.sprite(FX.flare, h, (0.5 + k * 0.4) * late, t * 3, c[0] * a, c[1] * a, c[2] * a);
      }
      b.sprite(FX.glow, p, s * 1.7, 0, c[0] * 0.22 * a, c[1] * 0.22 * a, c[2] * 0.22 * a); if (k > 0.6) b.sprite(FX.ring, p, s * (2.1 - k * 1.1), 0, c[0] * 0.28 * a, c[1] * 0.28 * a, c[2] * 0.28 * a);
      if (l.slot === 0) v.req.push({ p, r: c[0] / 4, g: c[1] / 4, b: c[2] / 4, i: 3 + k * 5, range: 11 }); if (emit && R.next() < 0.4) v.fx.add({ cell: FX.dot, p: p.clone().addS(R.dir(), s), v: v3(0, 1.2, 0), life: 0.5, s0: 0.05, s1: 0.01, r: c[0], g: c[1], b: c[2] });
    }
  }

  private bell(e: Bellhop, ep: V3, c: C3, emit: boolean) {
    const v = this.v, b = v.batch; b.sprite(FX.glow, ep.clone().addS(e.q.up(), -0.6), 0.36, 0, 1.4 * c[0], 1.1 * c[1], c[2]);
    if (e.phaseD === 'ding') { const m = ep.clone().addS(e.q.up(), 0.45), s = 1 + Math.sin(v.t * 55) * 0.25; b.sprite(FX.flare, m, 1.25 * s, v.t * 2, 4.6, 3, 0.8); v.req.push({ p: m, r: 1, g: 0.7, b: 0.25, i: 4, range: 9 }); }
    if (e.phaseD === 'dive') { b.streak(FX.streak, ep.clone().addS(e.v, -0.16), ep, 0.3, 3.4, 0.7, 0.2); if (emit) v.fx.add({ cell: FX.spark, p: ep.clone().addS(v.rng.dir(), 0.4), v: e.v.clone().mul(0.3), life: 0.35, s0: 0.03, s1: 0.01, r: 4, g: 1.6, b: 0.4, streak: 0.05 }); }
  }
  private guard(e: Lifeguard, ep: V3, far: number) {
    const v = this.v, b = v.batch; for (const s of [-1, 1]) b.sprite(FX.glow, e.q.rot(v3(s * 0.78, -1.06, 1.32)).add(ep), 0.42, 0, 1, 0.55, 0.2);
    if (!e.line) return; const m = e.q.rot(v3(0.44, 0.73, -2.5)).add(ep), wide = 0.035 + far * 0.0009;
    if (e.locked) { const p = 0.8 + Math.sin(v.t * 70) * 0.2; b.streak(FX.beam, m, e.line, wide * 2.6, 5 * p, 0.8 * p, 0.3 * p); b.streak(FX.beam, m, e.line, wide * 9, 0.6 * p, 0.07, 0.03); b.sprite(FX.flare, m, 1.3, v.t * 4, 5, 1.2, 0.5); b.sprite(FX.flare, e.line, 0.9, v.t * 4, 5, 1, 0.4); v.req.push({ p: m, r: 1, g: 0.25, b: 0.1, i: 6, range: 12 }); }
    else { const p = 0.55 + 0.45 * Math.sin(v.t * 16); b.streak(FX.beam, m, e.line, wide, 1.7 * p, 0.2 * p, 0.08 * p); b.sprite(FX.glow, e.line, 0.35, 0, 2.6, 0.3, 0.1); }
  }
  private night(e: Manager, f: Foe, ep: V3, emit: boolean, dt: number) {
    const v = this.v, b = v.batch, t = v.t, dial = e.q.rot(v3(0, 1.68, -0.35)).add(ep), hem = e.q.rot(v3(0, -1.55, 0)).add(ep); b.sprite(FX.glow, dial, 0.95, 0, 0.35, 0.5, 0.8); b.sprite(FX.glow, hem, 1.1 + Math.sin(t * 3) * 0.08, 0, 0.35, 0.6, 1.7); v.req.push({ p: dial.clone().addS(e.q.fwd(), 0.8), r: 0.6, g: 0.75, b: 1, i: e.dark > 0 ? 7 : 2.4, range: 11 });
    if (emit && v.rng.next() < 0.5) v.fx.add({ cell: FX.smoke, p: hem.clone().addS(v.rng.dir(), 0.4), v: v3(0, -1.2, 0), life: 0.9, s0: 0.3, s1: 0.9, r: 0.02, g: 0.03, b: 0.07, a: 0.35 });
    if (e.move === 'keys' && e.warnT > 0) for (const s of [-1, 1]) { const h = e.q.rot(f.hands[s > 0 ? 1 : 0]).add(ep); b.sprite(FX.flare, h, 0.9 + Math.sin(t * 40) * 0.25, t * 3, 2.4, 2.8, 5); }
    if (e.move === 'circle') { const m = e.q.rot(v3(0, 0.6, -0.2)).add(ep); b.sprite(FX.ring, m, 3.3 * e.open, 0, 0.5, 0.8, 2.2); v.req.push({ p: m, r: 0.5, g: 0.7, b: 1, i: 5, range: 14 }); }
    if (e.move === 'dark') { const h = e.q.rot(f.hands[1]).add(ep); b.sprite(FX.flare, h, 1 + Math.sin(t * 50) * 0.4, t * 5, 4, 4, 4.6); }
    if (e.dashing > 0) { for (let i = 1; i < 5; i++) { const p = ep.clone().addS(e.v, -0.045 * i); b.sprite(FX.glow, p, 2.3 - i * 0.25, 0, 0.5 / i, 0.8 / i, 2.2 / i); } b.streak(FX.streak, ep.clone().addS(e.v, -0.22), ep, 1.5, 0.6, 1, 2.8); }
    // protection: tiles around the figure, brighter at the rim, flash when they stop a shot
    f.shell += ((e.ward ? 1 : 0) - f.shell) * damp(e.ward ? 4 : 14, dt); const c = WARD[e.ward ?? 'gauss']; if (f.shell < 0.03 || !e.ward) return; const hit = Math.max(0, e.wardHit * 4), a = t * 0.35, turn = Quat.axis(0, 1, 0, a);
    for (const h of HEX) { const n = turn.rot(h), p = ep.clone().add(v3(n.x * 2.35, n.y * 2.9 + 0.15, n.z * 2.35)), s = sub(v.camP, p).norm(), rim = 1 - Math.abs(n.dot(s)), k = f.shell * (0.05 + rim * rim * 0.34 + hit * (0.35 + 0.65 * Math.max(0, n.dot(s)))), x = cross(Math.abs(n.y) > 0.95 ? v3(1, 0, 0) : v3(0, 1, 0), n).norm().mul(0.66), y = cross(n, x).norm().mul(0.66); b.quad(FX.hex, p.x, p.y, p.z, x.x, x.y, x.z, y.x, y.y, y.z, c[0] * k, c[1] * k, c[2] * k, 0); }
  }

  /** The new kinds of shots. */
  shot(s: Shot, p: V3, tail: (l: number) => V3, emit: boolean) {
    const v = this.v, b = v.batch, t = v.t;
    switch (s.kind) {
      case 'spark': { const k = 0.7 + Math.sin(t * 50 + s.id) * 0.3; b.sprite(FX.flare, p, 0.55 * k, s.id, 5, 2.8, 0.9); b.streak(FX.streak, tail(1.1), p, 0.12, 4, 1.8, 0.5); if (s.id % 3 === 0) v.req.push({ p, r: 1, g: 0.6, b: 0.25, i: 2, range: 7 }); break; }
      case 'tip': b.sprite(FX.dot, p, 0.13, 0, 6, 4.2, 1.2); b.sprite(FX.glow, p, 0.5, 0, 2.6, 1.5, 0.3); b.streak(FX.streak, tail(1.3), p, 0.13, 3, 1.6, 0.3); break;
      case 'buoy': b.sprite(FX.dot, p, 0.3, 0, 8, 3.6, 1.6); b.sprite(FX.glow, p, 1.2, 0, 4.2, 1, 0.3); b.streak(FX.beam, tail(7), p, 0.3, 5, 1.3, 0.4); v.req.push({ p, r: 1, g: 0.35, b: 0.12, i: 6, range: 14 }); if (emit) v.fx.add({ cell: FX.smoke, p, life: 0.7, s0: 0.15, s1: 0.6, r: 0.3, g: 0.27, b: 0.25, a: 0.4 }); break;
      case 'key': b.sprite(FX.glow, p, 0.95, 0, 0.7, 1, 2.6); b.streak(FX.streak, tail(1.6), p, 0.2, 0.8, 1.2, 2.8); if (s.id % 3 === 0) v.req.push({ p, r: 0.5, g: 0.7, b: 1, i: 2.2, range: 8 }); break;
      case 'kite': b.sprite(FX.glow, tail(0.6), 0.8, 0, 5, 2.6, 1); break;
      case 'cork': b.sprite(FX.glow, p, 0.42, 0, 0.5, 0.42, 0.26); b.streak(FX.streak, tail(Math.min(2.2, s.speed * 0.03)), p, 0.11, 1.1, 0.95, 0.62); if (emit && s.bounce === 3 && v.rng.next() < 0.3) v.fx.add({ cell: FX.dot, p, v: v.rng.dir().mul(1.5), life: 0.35, s0: 0.035, s1: 0.02, r: 1.6, g: 1.4, b: 0.9, grav: 7 }); break;
    }
  }

  event(e: Ev): boolean {
    const v = this.v, fx = v.fx, R = v.rng;
    switch (e.t) {
      case 'warn': if (e.kind === 'bellhop') { fx.add({ cell: FX.ring, p: e.p, life: 0.35, s0: 0.3, s1: 2.4, r: 3, g: 2, b: 0.5 }); fx.add({ cell: FX.ring, p: e.p, life: 0.55, s0: 0.2, s1: 3.6, r: 1.2, g: 0.8, b: 0.2 }); } if (e.to && e.time) this.marks.push({ p: e.to.clone(), t: e.time + 0.25, max: e.time + 0.25 }); return false;
      case 'caught': { const c = e.by === 'flare' ? [4, 3, 1.5] : [3.4, 2.7, 1.1]; fx.add({ cell: FX.ring, p: e.p, life: 0.3, s0: 0.8, s1: 3.6, r: c[0] * 0.45, g: c[1] * 0.45, b: c[2] * 0.45 }); for (let i = 0; i < 9; i++) fx.add({ cell: FX.flare, p: e.p, v: R.dir().mul(R.range(4, 9)), life: R.range(0.3, 0.6), s0: 0.34, s1: 0.05, r: c[0], g: c[1], b: c[2], drag: 2.5 }); return true; }
      case 'shotdown': fx.sparks(e.p, null, 16, 12, 3, 3, 1, 0.035, 0.5); fx.add({ cell: FX.ring, p: e.p, life: 0.2, s0: 0.3, s1: 2, r: 2.6, g: 2.2, b: 1.4 }); return true;
      case 'parts': for (let i = 0; i < Math.min(14, e.n); i++) this.bits.push({ a: e.p.clone().addS(R.dir(), 0.7), side: R.dir().mul(R.range(1, 3)), t: -i * 0.05, life: R.range(0.55, 0.8), n: i }); return true;
      case 'star': {
        const ice = (n: number, big: number) => { for (let i = 0; i < n; i++) fx.add({ cell: FX.shard, p: e.p.clone().addS(R.dir(), 1.2), v: R.dir().mul(R.range(2, 8)), life: R.range(0.6, 1.5), s0: R.range(0.06, 0.2) * big, s1: 0.03, vr: R.range(-14, 14), r: 0.65, g: 0.85, b: 1, a: 0.75, drag: 0.5, grav: 9.8 }); };
        if (e.how === 'clank') { fx.sparks(e.p, null, 5, 9, 2, 3, 2.6, 0.03, 0.25); fx.add({ cell: FX.ring, p: e.p, life: 0.14, s0: 0.2, s1: 1, r: 1.6, g: 1.7, b: 1.9 }); }
        if (e.how === 'soft') { fx.smoke(e.p, 14, 1.2, 4, 0.9, 1.1); const q = Quat.look(R.dir()); v.wreck.add('star-suit', e.p.clone().add(v3(0, 0.3, 0)), q, v3(0, 5, 0).addS(R.dir(), 4), 0.4, { spin: 4, drag: 1.4, life: 10 }); }
        if (e.how === 'crack') { ice(14, 1); fx.smoke(e.p, 4, 1, 2, 0.6, 0.8); }
        if (e.how === 'thaw') { ice(46, 1.7); fx.smoke(e.p, 16, 1.6, 4, 0.7, 1.4); for (let i = 0; i < 7; i++) v.wreck.add('star-bit', e.p.clone().addS(R.dir(), 1), Quat.look(R.dir()), R.dir().mul(R.range(3, 7)), 0.25, { s: R.range(0.6, 1.5), spin: 7, drag: 0.3, life: 9 }); }
        if (e.how === 'seen') { fx.add({ cell: FX.ring, p: e.p, life: 0.7, s0: 0.6, s1: 5, r: 2, g: 1.4, b: 0.5 }); fx.add({ cell: FX.flare, p: e.p.clone().add(v3(0, 1.8, 0)), life: 0.7, s0: 2.6, s1: 0.3, vr: 3, r: 4.5, g: 3.2, b: 1.2 }); }
        return true;
      }
      case 'snatch': fx.add({ cell: FX.ring, p: e.p, life: 0.25, s0: 1.4, s1: 0.2, r: 1.6, g: 1.2, b: 0.5 }); fx.smoke(e.p, 3, 0.4, 1, 0.3, 0.7); return true;
      case 'keeper': {
        const dust = (n: number, s: number, sp: number) => { for (let i = 0; i < n; i++) fx.add({ cell: FX.smoke, p: e.p.clone().addS(R.dir(), s * 0.5), v: R.dir().mul(R.range(sp * 0.4, sp)), life: R.range(0.8, 1.8), s0: s * R.range(0.5, 1), s1: s * R.range(1.6, 2.6), vr: R.range(-0.7, 0.7), r: 0.62, g: 0.56, b: 0.47, a: 0.6, drag: 1.7 }); };
        if (e.how === 'gulp') { fx.sparks(e.p, null, 4, 5, 3, 2.6, 1.6, 0.03, 0.25); fx.add({ cell: FX.ring, p: e.p, life: 0.16, s0: 1.1, s1: 0.2, r: 1.8, g: 1.6, b: 1.1 }); }
        if (e.how === 'burp') { dust(14, 0.8, 9); fx.add({ cell: FX.ring, p: e.p, life: 0.35, s0: 0.5, s1: 6, r: 1.1, g: 1, b: 0.8 }); }
        if (e.how === 'blow') dust(9, 0.5, 6);
        if (e.how === 'burst') { dust(24, 1.2, 12); fx.flash(e.p, 1, 0.85, 0.6, 20, 20, 0.3); fx.add({ cell: FX.ring, p: e.p, life: 0.5, s0: 1, s1: 11, r: 1.5, g: 1.3, b: 0.9 }); for (let i = 0; i < 30; i++) fx.add({ cell: FX.solid, p: e.p.clone(), v: R.dir().mul(R.range(3, 10)), life: R.range(2, 4.5), s0: R.range(0.04, 0.1), s1: 0.05, vr: R.range(-6, 6), r: R.range(0.5, 0.9), g: R.range(0.3, 0.7), b: R.range(0.25, 0.6), a: 1, drag: 1.9, grav: 1 }); }
        return true;
      }
      case 'squeal': fx.smoke(e.p, 9, 1, 3, 0.35, 1); for (let i = 0; i < 6; i++) fx.add({ cell: FX.solid, p: e.p, v: R.dir().mul(R.range(2, 5)).add(v3(0, 2, 0)), life: R.range(0.9, 1.8), s0: 0.09, s1: 0.08, vr: R.range(-9, 9), r: 0.8, g: 0.72, b: 0.5, a: 1, drag: 1.4, grav: 3 }); return true;
      case 'jump': { const p = v.w.player.p, f = v.w.player.v.clone().norm(); fx.add({ cell: FX.ring, p: p.clone().addS(f, 1.5), v: f.clone().mul(v.w.player.v.len() * 0.6), life: 0.4, s0: 0.6, s1: 4.6, r: 0.7, g: 2, b: 3.4, drag: 0 }); for (let i = 0; i < 16; i++) fx.add({ cell: FX.spark, p: p.clone().addS(R.dir(), 2.2).addS(f, 3), v: f.clone().mul(-R.range(6, 20)), life: 0.35, s0: 0.05, s1: 0.02, r: 0.7, g: 2.4, b: 4, drag: 0.5, streak: 0.05 }); return true; }
      case 'lift': fx.smoke(e.p, 5, e.size * 0.7, 1.6, 0.4, 1); return true;
      case 'toss': fx.add({ cell: FX.ring, p: e.p, life: 0.28, s0: e.size * 0.6, s1: e.size * 2.6, r: 2.4, g: 0.9, b: 0.3 }); return true;
      case 'lockon': fx.flash(e.p, 1, 0.3, 0.12, 14, 16, 0.18); return true;
      case 'fire': if (e.kind === 'buoy') { for (const [m, f] of this.foes) if (m instanceof Lifeguard && m.p.dist(e.p) < 3) f.kick = 0.9; fx.flash(e.p, 1, 0.55, 0.25, 22, 20, 0.14); fx.add({ cell: FX.ring, p: e.p.clone().addS(e.d, 1.4), life: 0.25, s0: 0.3, s1: 1.8, r: 4, g: 1.8, b: 0.7 }); fx.smoke(e.p.clone().addS(e.d, 1.4), 5, 0.7, 2.4, 0.3, 0.9); return true; } if (e.kind === 'tip' || e.kind === 'key') { const c = IMPACT[e.kind]; fx.add({ cell: FX.flare, p: e.p, life: 0.08, s0: 0.8, s1: 0.4, r: c[0], g: c[1], b: c[2] }); return true; } return false;
      case 'duty': if (!e.on) fx.add({ cell: FX.ring, p: e.p, life: 0.6, s0: 0.5, s1: 2.6, r: 0.9, g: 0.9, b: 0.8 }); return true;
      case 'ward': { const c = WARD[e.kind ?? 'gauss']; if (!e.kind) { const m = [...this.foes].find(([x]) => x instanceof Manager); void m; this.shells.push({ p: e.p.clone(), t: 0.9, c: [2.4, 2.6, 3.2] }); fx.flash(e.p, 0.7, 0.8, 1, 24, 22, 0.3); } else { fx.add({ cell: FX.ring, p: e.p, life: 0.45, s0: 5, s1: 2.4, r: c[0], g: c[1], b: c[2] }); fx.flash(e.p, c[0] / 4, c[1] / 4, c[2] / 4, 16, 18, 0.3); } return true; }
      case 'vanish': fx.smoke(e.p, 16, 1.8, 4, 0.03, 1.8); fx.add({ cell: FX.ring, p: e.p, life: 0.5, s0: 3.5, s1: 0.4, r: 1, g: 1.5, b: 3.6 }); for (let i = 0; i < 14; i++) fx.add({ cell: FX.shard, p: e.p, v: R.dir().mul(R.range(2, 8)), life: R.range(0.8, 1.6), s0: 0.14, s1: 0.1, vr: R.range(-9, 9), r: 0.9, g: 0.65, b: 0.25, a: 1, grav: 9 }); return true;
      case 'lights': fx.flash(e.p, 0.8, 0.9, 1, e.on ? 10 : 40, 30, 0.2); return true;
      case 'arc': this.arcs.push({ a: e.a.clone(), b: e.b.clone(), t: 0.15 }); fx.sparks(e.b, null, 10, 9, 2, 3.8, 6); return true;
      case 'pop': { // foam, a ring of pressure, and drops of gold
        const k = e.power, d = e.d, o = e.p.clone().addS(d, 0.3), V = v.w.player.v, put = (spread: number, sp: number) => d.clone().addS(R.dir(), spread).norm().mul(sp).add(V); fx.flash(o, 1, 0.9, 0.65, 4 + k * 8, 12, 0.1); fx.add({ cell: FX.ring, p: o.clone().addS(d, 2.5), v: V, life: 0.14 + k * 0.08, s0: 0.2, s1: 0.7 + k * 1.3, r: 0.7, g: 0.62, b: 0.42, drag: 0 });
        for (let i = 0; i < 4 + k * 16; i++) fx.add({ cell: FX.smoke, p: o, v: put(0.28, R.range(8, 15 + k * 22)), life: R.range(0.35, 0.6 + k * 0.5), s0: 0.16, s1: R.range(0.7, 1 + k * 1.1), vr: R.range(-1.5, 1.5), r: 0.95, g: 0.93, b: 0.86, a: 0.5, drag: 3.2, grav: 1.5 });
        for (let i = 0; i < 8 + k * 30; i++) fx.add({ cell: FX.dot, p: o, v: put(0.35, R.range(10, 20 + k * 25)), life: R.range(0.4, 1), s0: R.range(0.03, 0.07), s1: 0.02, r: 1.7, g: 1.35, b: 0.7, drag: 1.3, grav: 9, streak: 0.02 }); return true;
      }
      case 'bounce': if (e.kind === 'cork') { fx.smoke(e.p, 1, 0.3, 1, 0.5, 0.4); for (let i = 0; i < 3; i++) fx.add({ cell: FX.dot, p: e.p, v: R.dir().mul(3).addS(e.n, 2), life: 0.4, s0: 0.04, s1: 0.02, r: 1.3, g: 1.1, b: 0.7, grav: 8 }); return true; } fx.sparks(e.p, e.n, 7, 11, 0.7, 4, 3.4, 0.03, 0.3); fx.add({ cell: FX.ring, p: e.p, life: 0.14, s0: 0.15, s1: 0.8, r: 0.4, g: 2.4, b: 2 }); return true;
      case 'reserve': { const p = v.w.player.p; fx.flash(p, 0.5, 0.8, 1, 40, 26, 0.6); fx.add({ cell: FX.ring, p, life: 0.7, s0: 1, s1: 9, r: 1, g: 2.4, b: 4 }); fx.sparks(p, null, 40, 20, 1.4, 3, 5); return true; }
      default: return false;
    }
  }

  /** Search lights on the front of the closest machines, in rooms without a skylight. */
  searchLights(pos: V3, ahead: number) {
    const v = this.v, w = v.w; let n = 0;
    if (!w.level.zones[w.zone]?.sun) {
      const near = w.enemies.filter((e) => e.hp > 0 && e.blind <= 0 && e.p.dist(pos) < 75).sort((a, b) => a.p.dist(pos) - b.p.dist(pos));
      for (const e of near) {
        if (n >= v.search.length) break; const S = v.search[n++], l = S.light!, boss = e.kind === 'head' || e.kind === 'manager', h = this.foes.get(e)?.hot ?? 0, c = [1, 0.92 - 0.62 * h, 0.78 - 0.6 * h];
        const at = e.p.clone().addS(e.v, ahead).addS(e.q.fwd(), e.def.r * 0.9), q = e.q.clone().mul(Quat.axis(1, 0, 0, Math.PI / 2));
        if (!S.enabled) S.enabled = true; S.setPosition(at.x, at.y, at.z); S.setRotation(q.x, q.y, q.z, q.w); l.color.set(c[0], c[1], c[2]); l.color = l.color; l.intensity = (boss ? 9 : e.kind === 'bellhop' ? 2.5 : 5) * v.tame(at, e.q.fwd(), 0.93, boss ? 9 : 5, pos); l.range = boss ? 42 : 30;
      }
    }
    for (let i = n; i < v.search.length; i++) if (v.search[i].enabled) v.search[i].enabled = false;
    return n > 0;
  }
}
