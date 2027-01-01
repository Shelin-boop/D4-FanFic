import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Campaign } from '../src/sim/campaign';
import { newWorld } from '../src/sim/create';
import { Pilot } from '../src/sim/pilot';
import { type WishId, grant, wishesFor } from '../src/sim/requests';
import { Flights, Race, Recorder } from '../src/sim/trace';
import { noInput } from '../src/sim/world';
import { applyScene } from '../src/scenes';
import { CHAPTERS } from '../src/ui/save';
import { load, settle } from './play';
const DT = 1 / 120, shelf = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

for (const c of CHAPTERS) test(`requests: ${c} can be finished with all of them`, () => {
  const w = newWorld(load(c), 0, 3, undefined, new Campaign()), list = wishesFor(c).map((x) => x.id).filter((x) => x !== 'one'), g = grant(w, list), p = new Pilot(w); applyScene(c + '.intro', w);
  while (w.time < 900 && !w.done) { w.step(DT, p.steer(DT)); settle(w); } assert.ok(w.done, `stopped at "${w.goalText}"`); assert.equal(g.over, false); assert.equal(w.stats.gauss + w.stats.hounds, 0);
});
test('requests change one world and nothing else', () => {
  const a = newWorld(load('orchard'), 1, 3, undefined, new Campaign()), before = a.diff.rate; const w = newWorld(load('orchard'), 1, 3, undefined, new Campaign()); grant(w, ['dark', 'staff', 'fast', 'safe', 'thin']);
  w.spawn('gardener', w.player.p.clone().add(w.player.q.fwd().mul(12)), 'x'); assert.equal(w.alive('x'), 2); assert.ok(w.diff.rate > before); assert.equal(newWorld(load('orchard'), 1, 3, undefined, new Campaign()).diff.rate, before); assert.equal(w.player.ammo, 0); assert.ok(w.player.max < a.player.max); assert.ok(w.dim[0].v < 0.2); w.power(0, 1, 0.1); assert.ok(w.dim[0].to < 0.2);
});
test('no spare ship: the stay is over with the first loss', () => {
  const w = newWorld(load('arrivals'), 1, 3, undefined, new Campaign()), g = grant(w, ['one'] as WishId[]); w.player.inv = 0; w.hurt(9999, w.player.p.clone()); for (let i = 0; i < 600 && !g.over; i++) w.step(DT, noInput()); assert.ok(g.over); assert.equal(w.player.alive, false);
});
test('the best flight is written down, kept and flown again', () => {
  const fly = (each: (w: any) => void, slow = 1) => { const w = newWorld(load('orchard'), 0, 3, undefined, new Campaign()); applyScene('orchard.intro', w); const p = new Pilot(w); let n = 0; while (w.time < 400 && !w.done) { w.step(DT, n++ % slow ? noInput() : p.steer(DT)); settle(w); if (n % 2 === 0) each(w); } assert.ok(w.done); return w; };
  let rec: Recorder | null = null; const w = fly((x) => { rec ??= new Recorder(x); rec.step(); }), s = shelf(), f = new Flights(s), time = w.stats.end - w.stats.start; assert.ok(f.offer('orchard', time, rec!.data)); assert.equal(f.offer('orchard', time + 5, rec!.data), false);
  const back = new Flights(s).get('orchard')!; assert.deepEqual([...back.d], [...rec!.data]); assert.equal(back.time, time); assert.ok(s.getItem('tolliver-deep-flights')!.length < 60000);
  const r = new Race(back); let far = 0, gap = 0, seen = 0; fly((x) => { r.step(x); if (x.time - x.stats.start > 1) { far = Math.max(far, r.p.dist(x.player.p)); if (r.near) { seen++; gap = Math.max(gap, Math.abs(r.gap)); } } }); assert.ok(far < 3, `the other ship is ${far.toFixed(1)} m away from the same flight`); assert.ok(seen > 100); assert.ok(gap < 2, `gap ${gap}`);
  assert.equal(new Flights({ getItem: () => '{"orchard":{"time":3,"d":"???"},"x":4', setItem() {} }).get('orchard'), null); assert.equal(new Flights({ getItem: () => '{"orchard":{"time":3,"d":"???"}}', setItem() {} }).get('orchard'), null);
});
