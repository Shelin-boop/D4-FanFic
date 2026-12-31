import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { v3 } from '../src/core/math';
import { decodeBake } from '../src/level/bakefile';
import { DIFFS, type Flight, withSpeed } from '../src/sim/config';
import { loadLevel, newWorld } from '../src/sim/create';
import { Pilot } from '../src/sim/pilot';
import { noInput } from '../src/sim/world';

const data = loadLevel(), { level, nav, solid } = data, DT = 1 / 120;

test('baked light belongs to this level', () => {
  const raw = gunzipSync(readFileSync('assets/arrivals.light.gz')), bake = decodeBake(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
  assert.equal(bake.hash, level.b.hash(), 'geometry changed: run npm run bake');
  assert.equal(bake.probes.length / 27, nav.p.length);
});

test('the way from start to exit is connected', () => {
  const a = nav.nearest(level.start.p, solid.bvh), b = nav.nearest(level.exit.c);
  assert.ok(nav.path(a, b, 1.6, () => true));
});

test('no holes to the outside', () => {
  let miss = 0, n = 0; const d = v3();
  nav.p.forEach((p, i) => { if (i % 3) return; for (let k = 0; k < 40; k++) { const z = 1 - ((k + 0.5) / 40) * 2, a = k * 2.39996 + i, r = Math.sqrt(1 - z * z); d.set(r * Math.cos(a), z, r * Math.sin(a)); n++; if (!solid.bvh.cast(p, d, 400)) miss++; } });
  assert.ok(miss / n < 0.0002, `${miss} of ${n} rays left the level`);
});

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

const finish = (i: number, seed: number, flight?: Flight, limit = 400) => {
  const w = newWorld(data, i, seed, flight), p = new Pilot(w); let slow = 0, n = 0;
  while (!w.done && w.time < limit) { const input = p.steer(DT), t = performance.now(); w.step(DT, input); if (performance.now() - t > 6) slow++; n++; w.ev.length = 0; assert.ok(Number.isFinite(w.player.p.x)); }
  assert.ok(w.done, `stuck in stage ${w.script.stage} at ${w.player.p.x.toFixed(0)}, ${w.player.p.y.toFixed(0)}, ${w.player.p.z.toFixed(0)}`);
  assert.ok(slow / n < 0.002, `${slow} slow steps`);
};
for (const [i, d] of DIFFS.entries()) for (const seed of [7, 11]) test(`level can be finished: ${d.name}, seed ${seed}`, () => finish(i, seed));
for (const [speed, boost] of [[10, 20], [20, 40], [40, 80]]) for (const i of [0, 1, 3]) test(`level can be finished at ${speed} m/s, boost ${boost} m/s: ${DIFFS[i].name}`, () => finish(i, 7, withSpeed(speed, boost), 900));
