import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quat, sub, v3 } from '../src/core/math';
import { HAZ, KWAY, RUN, wayAt } from '../src/level/laundry-route';
import type { LaundryScript } from '../src/level/laundry-script';
import { newWorld } from '../src/sim/create';
import { Pilot } from '../src/sim/pilot';
import { noInput } from '../src/sim/world';
import { chapterTests, load, settle } from './play';

// geometry, light, way to the exit and a complete run by the computer pilot on all difficulties
chapterTests('laundry');

test('laundry: own objects stand in free space and can be reached', () => {
  const { level: L, nav, solid } = load('laundry'), bad: string[] = [];
  const free = (what: string, p: { x: number; y: number; z: number }, min: number) => { const q = v3(p.x, p.y, p.z), c = solid.bvh.clearance(q, 6), n = nav.nearest(q, solid.bvh); if (c < min || n < 0 || !solid.bvh.clear(q, nav.p[n])) bad.push(`${what} at ${q.x}, ${q.y}, ${q.z} has ${c.toFixed(2)} m`); };
  assert.equal(L.tags!.length, 11);
  for (const p of L.pickups!) free(p.kind, p.p, 1.2); for (const t of L.tags!) free('tag', t, 0.45); for (const [g, l] of Object.entries(L.groups!)) for (const e of l) free(g, e.p, e.kind === 'porter' ? 1.8 : 1.3);
  assert.deepEqual(bad, []);
});

test('laundry: own pipes leave room for the Kite from the hatch to the valve', () => {
  const { solid } = load('laundry');
  for (let i = 1; i < KWAY.length; i++) { assert.ok(solid.bvh.clear(KWAY[i - 1], KWAY[i]), 'no sight at point ' + i); if (i < KWAY.length - 1) assert.ok(solid.bvh.clearance(KWAY[i], 3) > 0.8, 'too tight at point ' + i); }
});

test('laundry: own machinery always leaves a lane of the width of the ship', () => {
  const { solid } = load('laundry');
  for (const h of HAZ) { const w = wayAt(h.s), p = w.p.clone().addS(w.r, h.lane[0]).addS(w.u, h.lane[1]); assert.ok(solid.bvh.clearance(p, 4) > 1.7, `${h.kind} at ${h.s | 0} m`); }
  assert.ok(RUN.len > 2300);
});

const starts: [string, () => { x: number; y: number; z: number }][] = [['wash', () => v3(0, -6, -84)], ['steam', () => v3(70, -6, -143.5)], ['press', () => v3(0, -6, -198)], ['robes', () => v3(0, -7, -272)], ['run3', () => wayAt(930).p], ['out', () => v3(-1475, 4, -664)]];
for (const [name, at] of starts) test('laundry: checkpoint ' + name + ' leads to the end', () => {
  const w = newWorld(load('laundry'), 0), p = new Pilot(w), q = at(); w.script.jump(name); w.player.p.set(q.x, q.y, q.z); w.saveCheck();
  while (!w.done && w.time < 420) { const i = p.steer(1 / 120); w.step(1 / 120, i); settle(w); }
  assert.ok(w.done, `stuck in stage ${w.script.stage} at ${w.player.p.x | 0}, ${w.player.p.y | 0}, ${w.player.p.z | 0}`);
  const t = (w.stats as any).flight; if (name === 'run3' || name === 'out') assert.equal(t, undefined, 'a part of the flight has no time'); else assert.ok(t > 25 && t < 240, `last flight ${t} s`);
});

test('laundry: lost socks. Two that match fold into a pair, two others go back, and at four pairs the cash register pays once', () => {
  const w = newWorld(load('laundry'), 0), s = (w.script as LaundryScript).pairs, run = (t: number) => { for (let i = 0; i < t * 120; i++) s.step(1 / 120, true); };
  w.player.p.set(-48, -11, 12); w.locate(); for (const e of w.enemies) e.hp = 0;
  // a real shot from the ship takes a sock down
  const first = w.thing('psock0'), p = w.player; p.p.set(-41, -10, 9); p.q.copy(Quat.look(sub(first.p, p.p).norm())); w.locate(); for (let i = 0; i < 60; i++) w.step(1 / 120, { ...noInput(), fire: i < 4 }); assert.ok(first.p.x < -47.5, 'sock 0 still hangs at ' + first.p.x);
  const hit = (i: number) => s.hit(w.thing('psock' + i), v3(-1, 0, 0)), k = s.kinds, other = k.findIndex((x) => x !== k[0]), drops = w.pickups.length;
  hit(other); run(3); assert.equal(s.found, 0); assert.ok(Math.abs(first.p.x + 46.5) < 0.3 && first.visible, 'back on the line');
  for (let n = 0; n < 4; n++) { const a = k.indexOf(n), b = k.lastIndexOf(n); assert.ok(a < 4 && b > 3, 'one on each line'); hit(a); run(0.2); hit(b); run(3.2); assert.equal(s.found, n + 1); assert.equal(w.thing('psock' + a).visible, false); assert.ok(w.thing('spair' + n).p.x < -61); }
  run(2); assert.ok(s.open > 0); assert.equal(w.pickups.length, drops + 4); hit(0); run(3); assert.equal(w.pickups.length, drops + 4);
});

test('laundry: shots into the pigeonholes of Dispatch knock washing out, and the line under the ceiling keeps moving', () => {
  const w = newWorld(load('laundry'), 0), p = w.player, s = w.thing('holes02'); w.script.jump('out'); w.enemies.length = 0; p.p.copy(s.p).add(v3(0, 1, 8)); p.q.copy(Quat.look(v3(0, 0, -1))); p.v.set(0, 0, 0); w.locate();
  const n = w.props.list.length, a = w.thing('hang3').p.clone(); for (let i = 0; i < 120 * 4; i++) { w.step(1 / 120, { ...noInput(), fire: true }); p.inv = 9; }
  const out = w.props.list.slice(n); assert.ok(out.length > 3, `only ${out.length} pieces came out`); for (const o of out) assert.ok(o.c.y > -14.5 && Math.abs(o.c.z - s.p.z) < 40, `${o.m} left the room`);
  assert.ok(w.thing('hang3').p.dist(a) > 3); for (const t of w.things) assert.ok(Number.isFinite(t.p.x + t.q.x + t.q.w), `${t.id} has no place`);
});
