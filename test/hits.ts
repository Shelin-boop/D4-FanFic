import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng, type V3 } from '../src/core/math';
import type { ChapterId } from '../src/level/types';
import { applyScene } from '../src/scenes';
import { Campaign } from '../src/sim/campaign';
import { FLIGHT, type ShotKind } from '../src/sim/config';
import { type Loaded, newWorld } from '../src/sim/create';
import { HALLS, overtime } from '../src/sim/overtime';
import { Pilot } from '../src/sim/pilot';
import type { World } from '../src/sim/world';
import { finish, load, settle } from './play';

process.env.TIMES = '0'; // this file is not about the time per step
/**
 * Fires every weapon at everything: things, furniture, crates, mirrors and machines, at every checkpoint and again while the computer
 * pilot plays. Nothing may throw an error, no place may become NaN, and the next game with the same level must start like the first.
 */
const MINE: ShotKind[] = ['cutter', 'gauss', 'hound', 'flare', 'spark', 'kite', 'cork'], THEIRS: ShotKind[] = ['bolt', 'thorn', 'parcel', 'tip', 'buoy', 'key'], DT = 1 / 120;
const ok = (p: V3) => Number.isFinite(p.x + p.y + p.z);

/** Collects errors with the first own line of the stack, each only once. */
class Faults {
  list = new Map<string, string>();
  run(what: string, f: () => void) { try { f(); return true; } catch (e) { const x = e as Error, at = (x.stack ?? '').split('\n').slice(1, 4).map((l) => l.trim().replace(/\(.*[\\/]/, '(')).join(' < '), k = `${x.message} ${at}`; if (!this.list.has(k)) this.list.set(k, `${what}: ${k}`); return false; } }
  add(what: string) { if (!this.list.has(what)) this.list.set(what, what); }
}
const mix = <T,>(r: Rng, l: readonly T[]) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = r.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** every weapon at everything. near: only what is at most this far from the ship */
function barrage(w: World, r: Rng, bad: Faults, where: string, near = Infinity) {
  const at = (p: V3) => p.dist(w.player.p) < near, shot = (k: ShotKind, p: V3, d: V3, mine: boolean) => { const s = w.fire(k, p, d, mine); w.shots = w.shots.filter((x) => x !== s); return s; };
  for (const t of mix(r, w.things)) if (at(t.p)) for (const [kinds, mine] of [[MINE, true], [THEIRS, false]] as const) for (const k of mix(r, kinds)) if (t.visible && (mine || t.solid)) bad.run(`${where}, ${k} at thing ${t.id}`, () => w.hitThing(t, shot(k, t.p, r.dir(), mine)));
  for (const c of w.crates) if (at(c.box.c)) bad.run(`${where}, crate`, () => w.hitCrate(c, 40));
  for (const m of w.mirrors) if (at(m.c)) bad.run(`${where}, mirror`, () => w.turnMirror(m));
  for (const p of mix(r, w.props.list)) if (!p.gone && !p.hidden && at(p.c)) bad.run(`${where}, furniture ${p.m} ${p.id ?? ''}`, () => { w.props.hit(p, 13, r.dir(), 3); if (!p.gone && r.next() < 0.5) w.props.hit(p, 200, r.dir(), 14); });
  for (const e of [...w.enemies]) if (e.hp > 0 && at(e.p)) for (const k of MINE) bad.run(`${where}, ${k} at ${e.kind}`, () => { if (k === 'flare') e.mark(); else { e.stagger(1, 'heavy'); for (const c of e.cases) e.hitCase(c, 8, k); e.damage(4, w.player.p, true, k); } });
}
/** The pilot flies on for some seconds, and everything that moves must stay in the world of numbers. */
function fly(w: World, secs: number, bad: Faults, where: string) {
  const p = new Pilot(w); for (let n = 0; n < secs * 120 && !w.done; n++) if (!bad.run(`${where}, afterwards`, () => { w.player.shield = Math.max(60, w.player.shield); w.step(DT, p.steer(DT)); settle(w); })) return false;
  if (!ok(w.player.p)) bad.add(`${where}: the ship is nowhere`); for (const t of w.things) if (!ok(t.p) || !Number.isFinite(t.q.w + t.glow + t.scale)) bad.add(`${where}: thing ${t.id} is nowhere`); for (const q of w.props.list) if (!ok(q.p)) bad.add(`${where}: furniture ${q.m} is nowhere`); return true;
}
const plain = (x: unknown, deep = 0): unknown => (typeof x === 'number' ? Math.round(x * 1e4) / 1e4 : typeof x !== 'object' || x === null ? (typeof x === 'function' ? 0 : x) : deep > 3 ? 0 : Array.isArray(x) ? x.map((y) => plain(y, deep + 1)) : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, plain(v, deep + 1)])));
/** how a new game looks, to compare it with the next one */
const look = (w: World) => new Map<string, string>([
  ...w.things.map((t) => ['thing ' + t.id, JSON.stringify(plain([t.p, t.q, t.visible, t.solid, t.glow, t.hp, t.scale, t.data]))] as [string, string]), ...w.props.list.map((p, i) => [`furniture ${i} ${p.m}`, JSON.stringify(plain([p.p, p.q, p.fixed, p.hidden, p.gone, p.hp]))] as [string, string]),
  ...w.lamps.map((l) => ['lamp ' + l.id, JSON.stringify(plain([l.p, l.on, l.dim, l.power, l.range, l.color, l.spot, l.angle, l.flicker]))] as [string, string]), ...w.emitters.map((e, i) => [`air ${i} ${e.id ?? e.kind}`, JSON.stringify(plain([e.p, e.d, e.on, e.rate, e.size]))] as [string, string]),
  ...w.waters.map((a) => ['water ' + a.id, JSON.stringify(plain([a.y, a.to, a.box]))] as [string, string]), ...w.doors.map((d) => ['door ' + d.id, JSON.stringify(plain([d.c, d.q, d.mode, d.open]))] as [string, string]), ...w.mirrors.map((m) => ['mirror ' + m.i, JSON.stringify(plain([m.c, m.n, m.turn]))] as [string, string]), ...w.crates.map((c, i) => ['crate ' + i, JSON.stringify(plain([c.hp, c.dead, c.box.c]))] as [string, string]), ...w.pickups.map((c, i) => ['pickup ' + i, JSON.stringify(plain([c.kind, c.p, c.taken]))] as [string, string]),
]);

function everything(name: string, l: Loaded, play?: () => [string, V3][]) {
  test(`${name}: every weapon at everything, no error`, () => {
    const bad = new Faults(), fresh = () => newWorld(l, 1, 7, FLIGHT, new Campaign()), first = look(fresh()), points = play?.() ?? [];
    for (const [cp, p] of [['', null], ...points] as [string, V3 | null][]) {
      const w = fresh(), r = new Rng(31), where = `${name} ${cp || 'start'}`; if (cp) { w.script.jump(cp); w.player.p.copy(p!); w.saveCheck(cp); w.locate(); }
      barrage(w, r, bad, where); if (fly(w, 2, bad, where)) { barrage(w, r, bad, where + ' again'); fly(w, 3, bad, where + ' again'); }
    }
    const next = look(fresh()); for (const [k, v] of first) if (next.get(k) !== v) { bad.add(`the next game starts with another ${k}: ${v.slice(0, 200)} became ${(next.get(k) ?? 'nothing').slice(0, 200)}`); if (bad.list.size > 30) break; }
    assert.deepEqual([...bad.list.values()], []);
  });
}
/** The tests of some chapters. They are in several files, because files run side by side. */
export function hits(...ids: ChapterId[]) {
  for (const id of ids) {
    everything(id, load(id), () => { const points: [string, V3][] = []; finish(id, { each: (w) => { for (const e of w.ev) if (e.t === 'check' && e.name) points.push([e.name, w.check.p.clone()]); } }); return points; });
    test(`${id}: can still be finished when everything around the ship is hit all the time`, () => {
      const bad = new Faults(), stuck: string[] = [];
      {
        const seed = 3, w = newWorld(load(id), 1, seed, FLIGHT, new Campaign()), r = new Rng(seed), p = new Pilot(w); applyScene(id + '.intro', w); let next = 4;
        while (!w.done && w.time < 900) { w.player.shield = Math.max(60, w.player.shield); if (!bad.run(`${id} in flight`, () => { w.step(DT, p.steer(DT)); settle(w); })) break; if (w.time > next) { next = w.time + 9; barrage(w, r, bad, `${id} in flight, stage ${w.script.stage}`, 45); } }
        if (!w.done) stuck.push(`seed ${seed}: stuck in stage ${w.script.stage} at ${w.player.p.x.toFixed(0)}, ${w.player.p.y.toFixed(0)}, ${w.player.p.z.toFixed(0)}, goal ${w.goalId}`);
      }
      assert.deepEqual([...bad.list.values(), ...stuck], []);
    });
    for (const h of HALLS) if (h.id === id) everything(`overtime in ${id}`, overtime(load(id), h));
  }
}
