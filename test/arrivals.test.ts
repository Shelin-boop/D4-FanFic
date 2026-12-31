import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../src/core/math';
import { DIFFS, withSpeed } from '../src/sim/config';
import { newWorld } from '../src/sim/create';
import { noInput } from '../src/sim/world';
import { finish, geometryTests, load } from './play';

const data = load('arrivals'), DT = 1 / 120;
geometryTests('arrivals');

test('light puzzle: unsolved at the start, solvable, and only one answer', () => {
  const w = newWorld(data, 1); w.trace(); assert.equal(w.beamHit, false);
  const count = w.mirrors.map((m) => m.normals.length); let hits = 0;
  for (let i = 0; i < count.reduce((a, b) => a * b, 1); i++) { let k = i; w.mirrors.forEach((m, j) => { m.turn = k % count[j]; k = Math.floor(k / count[j]); m.n.copy(m.normals[m.turn]); }); w.trace(); if (w.beamHit) { hits++; assert.ok(w.mirrors.every((m) => m.turn === m.solution)); } }
  assert.equal(hits, 1);
});

test('difficulty never changes ammunition, always changes the machines', () => {
  const s = DIFFS.map((_, i) => { const w = newWorld(data, i); return [w.player.ammo, w.player.hounds, w.pickups.length].join(); }); assert.equal(new Set(s).size, 1);
  for (let i = 1; i < DIFFS.length; i++) { const a = DIFFS[i - 1], b = DIFFS[i]; assert.ok(b.hp > a.hp && b.damage > a.damage && b.react < a.react && b.attackers > a.attackers && b.dodge > a.dodge); }
});

test('losing the ship leads back to the checkpoint with enough ammunition', () => {
  const w = newWorld(data, 3); w.player.ammo = 0; w.hurt(999, v3(1, 0, 0)); assert.equal(w.player.alive, false);
  for (let i = 0; i < 400; i++) w.step(DT, noInput()); assert.ok(w.player.alive && w.player.shield === 100 && w.player.ammo >= 200);
});

for (const [i, d] of DIFFS.entries()) for (const seed of [7, 11]) test(`arrivals: can be finished, ${d.name}, seed ${seed}`, () => { const w = finish('arrivals', { diff: i, seed, limit: 400 }); assert.ok(w.campaign.doors.length > 2 && w.campaign.time > 30); });
for (const [speed, boost] of [[10, 20], [20, 40], [40, 80]]) for (const i of [0, 1, 3]) test(`arrivals: can be finished at ${speed} m/s, boost ${boost} m/s, ${DIFFS[i].name}`, () => { finish('arrivals', { diff: i, flight: withSpeed(speed, boost) }); });
// the saved game: every checkpoint, set to the place where it was reached
test('arrivals: can be continued from every checkpoint', () => {
  const at: [string, { x: number; y: number; z: number }][] = []; finish('arrivals', { each: (w) => { for (const e of w.ev) if (e.t === 'check') at.push([e.name, { ...w.check.p }]); } });
  assert.ok(at.length >= 8, at.map((x) => x[0]).join()); for (const [name, p] of at) finish('arrivals', { jump: { name, p } });
});
