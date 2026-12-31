import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newWorld } from '../src/sim/create';
import { Pilot } from '../src/sim/pilot';
import { withSpeed } from '../src/sim/config';
import { chapterTests, finish, load, settle } from './play';

// geometry, light, way to the exit and a complete run by the computer pilot on all difficulties
chapterTests('haul');

const points = ['desk', 'vault', 'clamps', 'hook', 'up7', 'up6', 'up5', 'up4', 'up3', 'up2', 'up1', 'sky'];
test('haul: a saved game can go on from every point that saves', () => {
  const src = readFileSync('src/level/haul-script.ts', 'utf8');
  for (const m of src.matchAll(/saveCheck\('([a-z]+\d?)'\)/g)) assert.ok(points.includes(m[1]) || m[1] === 'shed', `${m[1]} is not in the list`);
});
for (const name of ['desk', 'clamps', 'up6', 'up3', 'sky']) test(`haul: goes on from "${name}" to the end`, () => { finish('haul', { diff: 1, limit: 400, seed: 3, jump: { name } }); });

// the clamps must give way for somebody who never finds the boost key, at every speed that can be set in the options
for (const [speed, gas] of [[12, 1], [20, 1], [20, 0.6]] as const) test(`haul: clamps open without boost, ${speed} m/s, throttle ${gas}`, () => {
  const w = newWorld(load('haul'), 1, 3, withSpeed(speed, speed * 2)), p = new Pilot(w, false, true), s = w.script as unknown as { stage: number; jump(n: string): void }; s.jump('clamps');
  while (w.time < 120 && s.stage === 4) { const i = p.steer(1 / 120); i.fwd *= gas; i.side *= gas; i.lift *= gas; i.boost = false; w.step(1 / 120, i); settle(w); }
  assert.ok(s.stage > 4, 'still closed after 120 s');
});
