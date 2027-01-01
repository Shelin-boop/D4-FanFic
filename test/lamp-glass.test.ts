import assert from 'node:assert/strict';
import test from 'node:test';
import { v3 } from '../src/core/math';
import { HOLES, LampGlass, lampCorners } from '../src/render/lamp-glass';

const mesh = () => ({ seen: {} as Record<string, unknown>, setParameter(k: string, x: unknown) { this.seen[k] = x; } });
const UP = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];

test('a flat rectangle is a lamp, split along either diagonal, something round is not', () => {
  const pos = [0, 0, 0, 2, 0, 0, 2, 0, -1, 0, 0, -1];
  for (const idx of [[0, 1, 2, 0, 2, 3], [0, 1, 3, 1, 2, 3]]) {
    const out: Parameters<typeof lampCorners>[3] = [], c = lampCorners(pos, UP, idx, out); assert.equal(out!.length, 1); const l = out![0]; assert.ok(l.c.dist(v3(1, 0, -0.5)) < 1e-6); assert.ok(Math.abs(l.x - 1) < 1e-6 && Math.abs(l.y - 0.5) < 1e-6); assert.deepEqual(c.slice(0, 4), [-1, -0.5, 1, 0.5]); assert.deepEqual(c.slice(8, 12), [1, 0.5, 1, 0.5]);
  }
  const bent = [...UP]; bent[3] = 0.5; bent[4] = 0.86; const out: Parameters<typeof lampCorners>[3] = []; assert.ok(lampCorners(pos, bent, [0, 1, 2, 0, 2, 3], out).every((x) => x === 0)); assert.equal(out!.length, 0);
});

test('a shot breaks the lamp it hits, a second one at the same place makes the hole larger, the oldest hole goes first', () => {
  const g = new LampGlass(), m = mesh(), out: Parameters<typeof lampCorners>[3] = []; lampCorners([0, 3, 0, 20, 3, 0, 20, 3, 2, 0, 3, 2], UP.map((x) => -x), [0, 1, 2, 0, 2, 3], out); g.add(m as any, out!);
  const at = (x: number) => g.at(v3(x, 3.06, 1), v3(0, -1, 0)); assert.ok(at(10)); assert.equal(at(25), null); assert.equal(g.at(v3(10, 3.06, 1), v3(0, 1, 0)), null, 'from behind');
  const s = m.seen['uBroken[0]'] as Float32Array, l = at(10)!; g.smash(l, g.on(l, v3(10, 3.06, 1)), 0.2); assert.ok(Math.abs(s[1] - 2.99) < 1e-6 && Math.abs(s[3] - 0.2) < 1e-6); g.smash(l, v3(10.05, 2.99, 1), 0.2); assert.ok(s[3] > 0.2 && s[7] === 0);
  for (let i = 0; i < HOLES + 2; i++) g.smash(l, v3(i * 0.7, 2.99, 1), 0.1); assert.ok(s.every(Number.isFinite)); assert.ok(s[3] > 0);
  g.frame(1); g.frame(1.2); g.frame(3); assert.ok([...Array(HOLES).keys()].every((i) => s[i * 4 + 3] > 0 && s[i * 4 + 3] < 1.2));
  const before = s.slice(); g.blast(v3(5, 20, 1), 2); assert.deepEqual([...s], [...before], 'too far away'); g.blast(v3(5.3, 2, 1), 2); assert.notDeepEqual([...s], [...before]);
});
