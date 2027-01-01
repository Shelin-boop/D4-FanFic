import assert from 'node:assert/strict';
import { test } from 'node:test';
import { models } from '../src/level/haul-models';
import { isProp } from '../src/level/props';
import { GUESTS, PORTER, SPOTS, leaving, standing } from '../src/scenes/guests';
import { scenes } from '../src/scenes/haul';
import { models as shared } from '../src/scenes/models';
import { place } from '../src/scenes/path';
import { TAGS } from '../src/story/hotel';
import { v3 } from '../src/core/math';

const HOLE = v3(0, 0, 25);

test('the last scene shows every guest of the list once, and no two of them look the same', () => {
  assert.equal(GUESTS.length, TAGS.length); assert.deepEqual(SPOTS.map((s) => s.n).sort((a, b) => a - b), TAGS.map((t) => +t.id));
  assert.equal(new Set(GUESTS.map((g) => JSON.stringify([g.h, g.b, g.skin, g.hair, g.cut, g.robe]))).size, 63); assert.equal(new Set(GUESTS.map((g) => g.robe)).size, 5);
  const shot = standing(1, []).filter((a) => a.model.startsWith('body')); assert.equal(shot.length, 62, 'all but Noor, who sleeps');
});

test('nobody stands in the shaft, in the vault, in the porter or in somebody else', () => {
  for (const a of SPOTS) { assert.ok(a.p.dist(HOLE) > 12.6, `guest ${a.n} at the edge`); assert.ok(Math.hypot(a.p.x, a.p.z) > 6, `guest ${a.n} in the vault`); if (a.n !== 25) assert.ok(a.p.dist(v3(PORTER.x, 0, PORTER.z)) > 1, `guest ${a.n} in the porter`); for (const b of SPOTS) if (b !== a) assert.ok(a.p.dist(b.p) > 0.5, `${a.n} and ${b.n}`); }
});

test('everybody walks out on the floor, and nobody jumps', () => {
  for (const a of leaving([]).filter((x) => x.model.startsWith('body'))) { let last = place(a, a.show![0]).p; for (let t = a.show![0]; t < 40; t += 0.05) { const p = place(a, t).p; assert.ok(p.dist(last) < 0.12, `${a.model} at ${t.toFixed(1)}`); assert.ok(p.y > -0.03 && p.y < 0.5); assert.ok(p.dist(HOLE) > 12.5, `${a.model} walks into the shaft`); last = p; } const s = SPOTS.find((x) => a.model === 'body' + x.n)!; assert.ok(Math.hypot(last.x - s.p.x, last.z - s.p.z) < 0.02, `${a.model} never arrives`); }
});

test('every model of the sequences of chapter 8 exists', () => {
  const known = (n: string) => n in models || n in shared || isProp(n) || n === 'drayhorse'; for (const s of scenes) for (const q of s.shots) for (const a of q.actors ?? []) assert.ok(known(a.model), a.model);
});
