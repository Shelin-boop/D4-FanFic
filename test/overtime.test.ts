import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Campaign } from '../src/sim/campaign';
import { FLIGHT } from '../src/sim/config';
import { loadLevel, newWorld } from '../src/sim/create';
import { HALLS, Overtime, overtime } from '../src/sim/overtime';
import { Pilot } from '../src/sim/pilot';
import { billSum } from '../src/ui/bill';
import { Store } from '../src/ui/save';

const DT = 1 / 120, own = (magnum: boolean) => { const c = new Campaign(); if (magnum) c.facts.magnum = 1; return c; };
for (const h of HALLS) test(`overtime: rounds follow each other and end with the ship, ${h.id}`, () => {
  const data = overtime(loadLevel(h.id), h), w = newWorld(data, 1, 5, FLIGHT, own(h.id === 'orchard')), s = w.script as Overtime, pilot = new Pilot(w, false), home = new Set(h.zones); let most = 0, outside = 0, at = 0, bill = 0; const stars = new Set<object>(); const starts: number[] = [];
  for (let n = 0; n < 120 * 600 && !w.done; n++) { for (const e of w.enemies) if (e.star) stars.add(e);
    if (s.round < 6) w.player.shield = Math.max(w.player.shield, 60); // the first rounds are safe here, the test wants to see them
    w.step(DT, pilot.steer(DT)); for (const e of w.ev) assert.notEqual(e.t, 'check', 'no saved game'); w.ev.length = 0; if (s.round > at) { at = s.round; starts.push(Math.round(w.time)); }
    if (n % 30 === 0) { const b = billSum(w); assert.ok(b >= bill, 'the bill never goes down'); bill = b; }
    most = Math.max(most, w.enemies.filter((e) => e.hp > 0).length); if (!home.has(w.zone)) outside++;
  }
  console.log(h.id, 'round', s.round, 'starts', starts.join(' '), 'end', Math.round(w.time), 'most at once', most, 'outside', (outside / 120).toFixed(0) + ' s', 'bill', billSum(w), 'left', w.enemies.filter((e) => e.hp > 0).map((e) => e.kind + ':' + e.mode).join(' '));
  assert.ok(s.round >= 5, 'five rounds'); assert.equal(w.magnum, h.id === 'orchard' || data.chapter.no >= 4); assert.ok(!w.pickups.some((k) => k.kind === 'magnum')); assert.ok(stars.size >= 1 && stars.size <= Math.ceil(s.round / 3), 'an Employee of the Month every third round: ' + stars.size); assert.ok(most <= 12, 'not too many at once');
});
test('overtime: the highest bill of a room is kept and survives a broken file', () => {
  const kept = new Map<string, string>(), shelf = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) }, s = new Store(shelf), w = { time: 100, diffIndex: 2, campaign: { tags: [] } };
  assert.equal(s.night(w, 'arrivals', 4, 5000), true); assert.equal(s.night(w, 'arrivals', 3, 4000), false); assert.deepEqual(new Store(shelf).p.nights.arrivals, { bill: 5000, round: 4, diff: 2 });
  s.p.entry.orchard = { upgrades: ['skipper', 'nonsense'] }; s.p.entry.laundry = { upgrades: ['skipper', 'magnet'] }; assert.deepEqual(s.built(), ['skipper', 'magnet']); s.p.entry = {};
  assert.equal(s.p.game, null); assert.deepEqual(Store.read(s.text().replace('"bill":5000', '"bill":"x"'))!.nights, {});
});
