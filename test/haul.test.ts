import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Quat, sub, v3, type V3 } from '../src/core/math';
import { noInput } from '../src/sim/world';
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

test('haul: the bell turns the view to the desk, but not against the player', () => {
  const run = (steer: number) => {
    const w = newWorld(load('haul'), 1, 3), s = w.script as unknown as { stage: number; jump(n: string): void; ring(): void }, p = w.player; s.jump('desk');
    p.p.set(2, -8.5, 72); p.q.copy(Quat.look(v3(1, 0, 0.6).norm())); w.step(1 / 120, noInput()); s.ring(); assert.equal(s.stage, 2);
    for (let i = 0; i < 3.4 * 120 && !w.asking; i++) { if (steer) w.look(steer / 120, 0, 0); w.step(1 / 120, noInput()); }
    return { ahead: p.q.fwd().dot(sub(v3(0, -6, 54), p.p).norm()), z: p.p.z };
  };
  const calm = run(0); assert.ok(calm.ahead > 0.96, 'looks at the desk: ' + calm.ahead.toFixed(2)); assert.ok(calm.z > 74, 'and stands back: ' + calm.z.toFixed(1));
  assert.ok(run(3).ahead < 0.9, 'whoever turns the ship keeps the wheel');
});

test('haul: light and fog in the shaft belong to the height', () => {
  const w = newWorld(load('haul'), 1, 3), S = w.script as unknown as { P: { shaft: { len: number; at(s: number): { p: V3 } } } }, find = w as unknown as { findZone(): void }; let last = 99;
  for (let s = 40; s < S.P.shaft.len; s += 6) { w.player.p.copy(S.P.shaft.at(s).p); if (w.player.p.y < 40) continue; find.findZone(); assert.ok(w.zone >= 5, `room ${w.zone} at ${w.player.p.y.toFixed(0)} m`); last = w.zone; }
  w.player.p.set(3, 1709, -2); find.findZone(); assert.equal(w.zone, 13); assert.ok(last >= 12);
});
