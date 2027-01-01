import { V3, v3 } from '../core/math';
import type { EnemyKind, SpawnDef } from '../level/types';
import { SHIPS } from './ships';
import type { Enemy } from './enemy';
import type { World } from './world';

/** Special requests for a chapter that has been finished before. They only change one world from outside, the chapters know nothing about them. */
export type WishId = 'dark' | 'staff' | 'fast' | 'safe' | 'thin' | 'one' | 'film';
export interface Wish { id: WishId; name: string; text: string }
export const WISHES: Wish[] = [
  { id: 'dark', name: 'Lights out', text: 'The house is saving electricity. You have a headlight.' },
  { id: 'staff', name: 'Full staff', text: 'Every second machine brings a colleague.' },
  { id: 'fast', name: 'Staff in a hurry', text: 'The machines fly, aim and shoot faster.' },
  { id: 'safe', name: 'Weapons in the safe', text: 'Only the Cutter stays on board. The rest is kept at reception.' },
  { id: 'thin', name: 'Thin walls', text: 'The ship has half its usual shield.' },
  { id: 'one', name: 'No spare ship', text: 'If you lose the ship, your stay starts over.' },
  { id: 'film', name: 'Newsreel', text: 'The whole stay in black and white.' },
];
export const isWish = (x: unknown): x is WishId => WISHES.some((w) => w.id === x);

/** Requests that change something on this floor: nobody works on the Black Level, and the ship there carries no guns. */
export const wishesFor = (c: string) => WISHES.filter((w) => c !== 'black' || (w.id !== 'staff' && w.id !== 'safe'));

/** how dark the rooms get */ const DIM = 0.1;
/** kinds that come alone, whatever the guest asks for */ const ALONE = new Set<EnemyKind>(['head', 'manager']);

/** Grants the requests to a new world. Returns something that tells whether the stay is over. */
export function grant(w: World, list: readonly WishId[]): { over: boolean } {
  const out = { over: false }, on = new Set(list), P = w.player; if (!on.size) return out;
  if (on.has('dark')) {
    const power = w.power.bind(w), sun = w.sunlight.bind(w); P.lamp = true; for (const d of w.dim) { d.v *= DIM; d.to *= DIM; } w.sun.v *= DIM; w.sun.to *= DIM;
    w.power = (z, to, s) => power(z, to * DIM, s); w.sunlight = (to, s) => sun(to * DIM, s);
  }
  if (on.has('fast')) { const D = w.diff; w.diff = { ...D, react: D.react * 0.65, think: D.think * 0.7, rate: D.rate * 1.3, shotSpeed: D.shotSpeed * 1.2, dodge: Math.min(0.95, D.dodge + 0.2) }; }
  if (on.has('staff') || on.has('fast')) {
    const spawn = w.spawn.bind(w); let n = 0;
    const add = (kind: EnemyKind, p: V3, group: string, alert?: boolean, spec?: SpawnDef): Enemy => { const e = spawn(kind, p, group, alert, spec); if (on.has('fast')) e.def = { ...e.def, speed: e.def.speed * 1.3, accel: e.def.accel * 1.3, turn: e.def.turn * 1.2 }; return e; };
    w.spawn = (kind, p, group, alert, spec) => { const e = add(kind, p, group, alert, spec); if (on.has('staff') && !ALONE.has(kind) && n++ % 2 === 0) { const q = beside(w, p, e.def.r); if (q) add(kind, q, group, alert, spec); } return e; };
  }
  if (on.has('safe')) { const drop = w.drop.bind(w), swap = (k: string) => (k === 'ammo' || k === 'hound' || k === 'kite' || k === 'magnum' ? 'energy' : k) as 'energy'; w.drop = (kind, p, dropped) => drop(swap(kind), p, dropped); for (const k of w.pickups) k.kind = swap(k.kind); P.gun = 'cutter'; }
  const step = w.step.bind(w), check = () => {
    if (on.has('safe')) P.ammo = P.hounds = P.kites = P.corks = 0;
    if (on.has('thin')) { const m = SHIPS[w.ship].shield * 0.5; if (P.max !== m) { P.shield = Math.min(m, (P.shield / P.max) * m); P.max = m; } }
    if (on.has('one') && !P.alive && P.deadT < 0.7) { P.deadT = 99; out.over = true; }
  };
  check(); w.step = (dt, i) => { step(dt, i); check(); }; return out;
}
/** A free place next to a machine, for its colleague. */
function beside(w: World, p: V3, r: number): V3 | null {
  const gap = r * 2 + 1.2; for (let i = 0; i < 10; i++) { const a = w.rng.next() * Math.PI * 2, d = v3(Math.cos(a), i > 5 ? 0.4 : 0, Math.sin(a)).norm(), q = p.clone().addS(d, gap); if (!w.bvh.cast(p, d, gap + r + 0.3) && [v3(0, 1, 0), v3(0, -1, 0), v3(d.z, 0, -d.x), v3(-d.z, 0, d.x)].every((s) => !w.bvh.cast(q, s, r + 0.2))) return q; } return null;
}
