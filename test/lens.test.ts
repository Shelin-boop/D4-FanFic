import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS } from '../src/level/chapters';
import { loadLevel, newWorld } from '../src/sim/create';
import { Lens } from '../src/sim/lens';
import { noInput } from '../src/sim/world';
import { Album } from '../src/ui/postcard';

const still = { yaw: 0, pitch: 0, roll: 0 };
for (const { id } of CHAPTERS) test(`${id}: the camera for postcards stays in the room and on its leash`, () => {
  const w = newWorld(loadLevel(id), 1, 5), at = (w.drone ?? w.player).p.clone(), t = w.time, l = new Lens(w); let r = 7, worst = 9; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
  assert.ok(l.p.dist(at) < 9, 'begins next to the ship');
  for (let k = 0; k < 60; k++) { const i = { ...noInput(), fwd: 1, side: rnd() * 2 - 1, lift: rnd() * 2 - 1, yaw: rnd() * 2 - 1, pitch: rnd() * 2 - 1, boost: k % 2 > 0 }; for (let f = 0; f < 60; f++) { const from = l.p.clone(); l.step(1 / 60, i, still); const way = l.p.clone().addS(from, -1), d = way.len(); if (d > 0.02) assert.ok(!w.bvh.cast(from, way.mul(1 / d), d), `through a wall at ${[l.p.x, l.p.y, l.p.z].map((x) => x.toFixed(1))}`); worst = Math.min(worst, w.bvh.clearance(l.p, 1)); assert.ok(l.p.dist(at) < 22.6, 'leash'); } }
  assert.ok(worst > 0.2, `as close as ${worst.toFixed(2)} m to a wall`); assert.ok(l.zone >= 0 && l.zone < w.level.zones.length && l.exp > 0); assert.equal(w.time, t); assert.ok((w.drone ?? w.player).p.dist(at) === 0, 'nothing else moves');
});
test('the button takes one picture each time it is pressed', () => {
  const l = new Lens(newWorld(loadLevel('arrivals'), 1, 5)), on = { ...noInput(), fire: true }, off = noInput();
  assert.deepEqual([on, on, off, on, on, off, on].map((i) => l.step(1 / 60, i, still)), [false, false, false, true, false, false, true], 'the press that chose the page does not count');
});
test('album: twelve cards, the oldest goes, and a full browser costs old cards only', () => {
  const box = new Map<string, string>(), shelf = (room: number) => ({ getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { if (v.length > room) throw new Error('full'); box.set(k, v); } }), img = (n: number) => 'data:image/jpeg;base64,' + String(n).padStart(200, 'A');
  const a = new Album(shelf(1e6)); for (let i = 0; i < 15; i++) a.add('cold', img(i), i); assert.equal(a.list.length, 12); assert.equal(a.list[0].t, 14); const b = new Album(shelf(1e6)); assert.deepEqual(b.list, a.list); b.drop(b.list[3]); assert.equal(new Album(shelf(1e6)).list.length, 11);
  const c = new Album(shelf(900)); c.add('baths', img(99), 99); assert.ok(c.list.length < 5 && c.list[0].c === 'baths'); box.set('tolliver-deep-postcards', '{"a":1}'); assert.equal(new Album(shelf(900)).list.length, 0); box.set('tolliver-deep-postcards', '[{"c":"cold","img":"javascript:alert(1)"}]'); assert.equal(new Album(shelf(900)).list.length, 0);
});
