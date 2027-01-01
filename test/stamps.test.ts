import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TAGS } from '../src/story/hotel';
import { billRows, billSum } from '../src/ui/bill';
import { LEDGER, climbed, nth, placeOf } from '../src/ui/ledger';
import { CHAPTERS, Store } from '../src/ui/save';
import { standing, AIMS, ALL, ORDER, RANKS, account, addUp, ahead, aimOf, judge, nameOf, rankOf } from '../src/ui/stamps';

const shelf = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const world = (stats: any = {}, o: any = {}) => ({ time: 200, diffIndex: 1, enemies: [], player: {}, campaign: { tags: [], facts: {} }, stats: { start: 0, end: 200, shots: 100, hits: 70, kills: {}, deaths: 0, ...stats }, ...o });

test('every chapter has six stamps with a name and a clear goal, and the two bills exclude each other', () => {
  for (const c of CHAPTERS) { assert.ok(AIMS[c].small < AIMS[c].big, c); const names = ORDER.map((id) => nameOf(c, id)); assert.equal(new Set(names).size, 6); for (const id of ORDER) assert.ok(aimOf(c, id).endsWith('.') && !/undefined|NaN/.test(aimOf(c, id)), aimOf(c, id)); }
  assert.equal(ALL, 58); assert.equal(RANKS.at(-1)!.at < ALL, true);
});
test('a clean and quick chapter 1 earns its stamps, a slow and expensive one others', () => {
  const ok = (w: any) => judge(w, 'arrivals', []).filter((r) => r.ok).map((r) => r.id).join();
  assert.equal(ok(world({ chute: 10 })), 'time,ship,small,own'); assert.equal(ok(world({ end: 900, deaths: 2, broken: 900, chute: 14 })), 'big');
  const all = TAGS.filter((t) => t.chapter === 'arrivals').map((t) => t.id); assert.ok(judge(world(), 'arrivals', all).find((r) => r.id === 'tags')!.ok); assert.ok(!judge(world(), 'arrivals', all.slice(1)).find((r) => r.id === 'tags')!.ok);
});
test('stamps stay, a higher difficulty goes on top, a lower one changes nothing', () => {
  const s = shelf(), a = new Store(s); a.done(world(), 'cold', 100); assert.deepEqual(a.news.fresh, ['time', 'ship', 'small', 'own']); assert.equal(a.stamped, 4);
  a.done(world({}, { diffIndex: 0 }), 'cold', 100); assert.deepEqual(a.news.fresh, []); a.done(world({ deaths: 1 }, { diffIndex: 3 }), 'cold', 900); assert.deepEqual(a.news.fresh, ['time', 'small', 'own']); assert.equal(a.stamped, 4);
  const b = new Store(s); assert.deepEqual(b.p.stamps.cold, { time: 3, ship: 1, small: 3, own: 3 });
});
test('overtime has two stamps for every room', () => {
  const a = new Store(shelf()); a.night(world({}, { time: 300 }), 'baths', 5, 9000); assert.equal(a.stamped, 0); a.night(world({}, { time: 300 }), 'baths', 11, 9000); assert.deepEqual(a.p.stamps.baths, { five: 1, ten: 1 }); assert.equal(a.p.total.nights, 2);
});
test('a saved game from before the stamp card gets what its best results prove', () => {
  const s = shelf(); s.setItem('tolliver-deep-save', JSON.stringify({ v: 1, open: ['arrivals', 'orchard'], done: ['arrivals'], best: { arrivals: { time: 200, bill: 26000, hits: 0.4, diff: 2 } }, tags: TAGS.filter((t) => t.chapter === 'arrivals').map((t) => t.id) }));
  const a = new Store(s); assert.deepEqual(a.p.stamps.arrivals, { time: 2, big: 2, tags: 2 }); assert.equal(a.p.gift, null); assert.deepEqual(a.p.total, { kills: {} }); assert.equal(Store.read(a.text())!.stamps.arrivals!.time, 2);
});
test('the account adds up to what all bills came to', () => {
  const a = new Store(shelf()), w = world({ kills: { porter: 3, gardener: 2 }, broken: 12, gauss: 40, hounds: 4, bumps: 9, deaths: 1, chute: 12 }, { enemies: [{ hp: 5 }, { hp: 0 }] }), sum = billSum(w);
  a.done(w, 'arrivals', sum); a.done(w, 'arrivals', sum); assert.equal(a.p.total.bill, 2 * sum); assert.equal(account(a.p.total).reduce((x, r) => x + r[2], 0), 2 * sum); assert.equal(a.p.total.kills.porter, 6);
});
test('the way to the next rank is told in words', () => {
  assert.equal(rankOf(0), 0); assert.equal(ahead(0), '4 more stamps and you are a returning guest.'); assert.equal(ahead(9), 'One more stamp and you are a preferred guest.'); assert.equal(ahead(57), 'One more stamp and the card is full.'); assert.equal(ahead(58), 'There is nothing left to stamp.');
});
test('damaged stamps never stop the game', () => {
  const p = Store.read('{"v":1,"stamps":{"cold":{"time":"x","ship":9,"moon":1},"mars":{"time":1},"baths":null},"total":{"kills":{"porter":"a","head":2},"bill":"x"},"gift":4}')!; assert.deepEqual(p.stamps, { cold: { ship: 3 } }); assert.deepEqual(p.total, { kills: { head: 2 } }); assert.equal(p.gift, null);
});
test('a new rank puts its present on the dashboard, and the player can choose another one or none', () => {
  const s = shelf(), a = new Store(s); assert.equal(a.gift, ''); a.done(world(), 'cold', 100); assert.ok(a.stamped >= 4); assert.equal(a.gift, 'duck'); a.gift = ''; assert.equal(new Store(s).gift, '');
  a.gift = 'palm'; assert.equal(a.gift, 'duck'); a.p.stamps.baths = { time: 1, ship: 1, small: 1, big: 1, tags: 1 }; a.gift = 'duck'; assert.equal(a.gift, 'duck'); a.p.stamps.baths = {}; for (const c of ['laundry', 'baths'] as const) a.done(world(), c, 100); assert.equal(a.gift, a.gifts.at(-1)); assert.equal(a.p.gift, null);
});
test('the ledger: every bill counts, and the bill tells about a better place', () => {
  for (let i = 1; i < LEDGER.length; i++) assert.ok(LEDGER[i].bill < LEDGER[i - 1].bill); assert.equal(placeOf(0), 0); assert.equal(placeOf(50), 12); assert.equal(placeOf(1e7), 1); assert.deepEqual([1, 2, 3, 4, 11, 12, 21].map(nth), ['1st', '2nd', '3rd', '4th', '11th', '12th', '21st']); assert.equal(climbed(5, 5), null);
  const a = new Store(shelf()); a.done(world(), 'cold', 5000); assert.equal(a.news.climbed, 'You are now the 10th most expensive guest this house has ever had.'); a.done(world(), 'cold', 10); assert.equal(a.news.climbed, null); a.done(world(), 'cold', 9e5); assert.match(a.news.climbed!, /now the most expensive/);
});
test('the pause menu tells how the stamps stand in the middle of a flight', () => {
  const now = (st: any, o: any = {}, card = {}, d = 1) => Object.fromEntries(standing(world(st, o), 'cold', [], card, d).map((r) => [r.name, r.state + ': ' + r.text]));
  assert.deepEqual(now({}), { 'In good time': 'open: 3:20 of 3:30', 'One ship was enough': 'open: none lost', 'Model guest': 'open: 0 of 5,000 cr', Redecorated: 'open: 0 of 8,500 cr', 'Lost property': now({})['Lost property'], 'Not a scratch': 'open: 0 times, 12 allowed' });
  const bad = now({ deaths: 1, bumps: 30, broken: 400, end: 900 }); for (const k of ['In good time', 'One ship was enough', 'Model guest', 'Not a scratch']) assert.match(bad[k], /^gone/, k); assert.match(bad.Redecorated, /^done/); assert.match(now({}, {}, { time: 1, ship: 0 }, 1)['In good time'], /^held/); assert.match(now({}, {}, { ship: 0 }, 1)['One ship was enough'], /^open/);
});
test('every line of a bill is a line of the account too, not one of the other services', () => {
  const st = { gauss: 3, hounds: 2, kites: 1, bottles: 1, crates: 2, lamps: 4, doors: 2, broken: 5, bumps: 6, bell: 2, deaths: 1, kills: { porter: 2 } }, w: any = world(st), t: any = { kills: {} }; addUp(t, w, billSum(w), 200, 'stays');
  const names = account(t).map((r) => r[0]); for (const r of billRows(w)) assert.ok(names.includes(r[0]), r[0]); assert.ok(!names.includes('Other services'), names.join());
});
