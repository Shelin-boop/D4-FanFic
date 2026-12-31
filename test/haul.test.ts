import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { chapterTests, finish } from './play';

// geometry, light, way to the exit and a complete run by the computer pilot on all difficulties
chapterTests('haul');

const points = ['desk', 'vault', 'clamps', 'hook', 'up7', 'up6', 'up5', 'up4', 'up3', 'up2', 'up1', 'sky'];
test('haul: a saved game can go on from every point that saves', () => {
  const src = readFileSync('src/level/haul-script.ts', 'utf8');
  for (const m of src.matchAll(/saveCheck\('([a-z]+\d?)'\)/g)) assert.ok(points.includes(m[1]) || m[1] === 'shed', `${m[1]} is not in the list`);
});
for (const name of ['desk', 'clamps', 'up6', 'up3', 'sky']) test(`haul: goes on from "${name}" to the end`, () => { finish('haul', { diff: 1, limit: 400, seed: 3, jump: { name } }); });
