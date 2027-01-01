import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../src/core/math';
import { HAZ, KWAY, RUN, wayAt } from '../src/level/laundry-route';
import { newWorld } from '../src/sim/create';
import { Pilot } from '../src/sim/pilot';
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
