import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HALL_WATER, TUBE_GOAL, TUBE_START } from '../src/level/baths-rooms';
import { Campaign } from '../src/sim/campaign';
import { newWorld } from '../src/sim/create';
import { chapterTests, finish, load } from './play';
import { savedGames } from './saves';

// geometry, light, way to the exit and a complete run by the computer pilot on all difficulties
chapterTests('baths');
savedGames('baths');

test('baths: the pumps can be solved from every filling, and no water is lost', () => {
  const s: any = newWorld(load('baths'), 1, 7, undefined, new Campaign()).script, sum = (TUBE_START as readonly number[]).reduce((a, b) => a + b, 0); let n = 0;
  assert.equal((TUBE_GOAL as readonly number[]).reduce((a, b) => a + b, 0), sum);
  for (let a = 0; a <= 4; a++) for (let b = 0; b <= 4; b++) { const c = sum - a - b; if (c < 0 || c > 4) continue; s.level = [a, b, c]; let k = 0; for (; k < 40; k++) { const i = s.next(); if (i < 0) break; s.pump(i); assert.equal(s.level[0] + s.level[1] + s.level[2], sum); } assert.deepEqual([...s.level], [...TUBE_GOAL], `from ${a} ${b} ${c}`); n++; }
  s.level = [...TUBE_START]; let least = 0; while (s.next() >= 0) { s.pump(s.next()); least++; } assert.ok(least >= 4 && least <= 9, `${least} turns`); assert.ok(n > 10);
});

test('baths: the water stands higher on every visit, and two doors open between the second and the third', () => {
  const seen: Record<number, number> = {}, doors: Record<number, number> = {}; const w = finish('baths', { each: (w) => { const s = w.script.stage; seen[s] = w.water('hall').y; doors[s] = w.campaign.doors.length; } });
  assert.ok(seen[1] < 0 && Math.abs(seen[4] - HALL_WATER[1]) < 0.1 && Math.abs(seen[7] - HALL_WATER[2]) < 0.1 && Math.abs(seen[9] - HALL_WATER[3]) < 0.1, JSON.stringify(seen));
  assert.equal(doors[7] - doors[3], 2, w.campaign.doors.map((d) => d.id).join());
});

test('baths: tags and workshop can be reached, lamps and furniture stay inside the budget', () => {
  const { level: L, solid, nav } = load('baths'); assert.equal(L.tags!.length, 11); assert.ok(solid.bvh.clearance(L.workshop!.p, 5) >= 3.2, 'workshop ' + solid.bvh.clearance(L.workshop!.p, 5));
  const near: string[] = [];
  for (const [i, t] of L.tags!.entries()) { const c = solid.bvh.clearance(t, 3), n = nav.p[nav.nearest(t, solid.bvh)]; if (c < 1.2) near.push(`${i}: ${c.toFixed(2)}`); if (n.dist(t) > 6 || !solid.bvh.clear(n, t)) near.push(`${i} cannot be reached`); }
  for (const l of L.lamps!) if (solid.bvh.clearance(l.p, 1) <= 0.05) near.push('lamp in a wall ' + l.id);
  assert.deepEqual(near, []); assert.ok(L.b.triMat.length <= 150000 && L.props!.length <= 1500, `${L.b.triMat.length} triangles, ${L.props!.length} pieces`); for (const d of L.doors!) assert.ok(d.name && d.name.length > 5);
});
