import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Campaign } from '../src/sim/campaign';
import { loadLevel, newWorld } from '../src/sim/create';
import { noInput } from '../src/sim/world';
import { billRows, billSum } from '../src/ui/bill';
import { guessMouth } from '../src/ui/mouth';
import { CHAPTERS, Store, clock, pack, restore, unpack } from '../src/ui/save';

const shelf = () => { const m = new Map<string, string>(); return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const world = (o: any = {}) => ({ time: 200, diffIndex: 1, check: { p: { x: 1, y: 2, z: 3.456 }, q: { x: 0, y: 1, z: 0, w: 0 } }, player: { shield: 71.6, energy: 40, ammo: 320, hounds: 9, gun: 'gauss', lamp: true }, campaign: { tags: ['a1'], upgrades: ['skipper'], doors: [] }, stats: { start: 10, end: 0, shots: 10, hits: 4 }, ...o });

test('a saved game comes back exactly as it was', () => {
  const s = shelf(), a = new Store(s); a.watch(() => 'abc'); a.enter('laundry', { upgrades: [] }); a.check(world(), 'laundry', 'boiler');
  const b = new Store(s); assert.equal(b.game!.chapter, 'laundry'); assert.equal(b.game!.check, 'boiler'); assert.deepEqual(b.game!.hold, { shield: 72, energy: 40, ammo: 320, hounds: 9, gun: 'gauss', lamp: true, p: [1, 2, 3.46], q: [0, 1, 0, 0] }); assert.deepEqual(b.game!.campaign.upgrades, ['skipper']); assert.equal(b.game!.seen, 'abc'); assert.ok(b.isOpen('laundry')); assert.deepEqual(b.p.tags, ['a1']);
});

test('finishing a chapter opens the next one, the last one ends the story', () => {
  const a = new Store(shelf()); assert.equal(a.isOpen('orchard'), false); a.done(world(), 'arrivals', 900); assert.ok(a.isOpen('orchard')); assert.equal(a.p.best.arrivals!.time, 190); assert.equal(a.p.ended, false); a.done(world(), 'haul'); assert.ok(a.p.ended);
});

test('best results: a higher difficulty counts more than a shorter time', () => {
  const a = new Store(shelf()); a.done(world(), 'cold'); assert.equal(a.done(world({ time: 300 }), 'cold'), false); assert.ok(a.done(world({ time: 900, diffIndex: 2 }), 'cold')); assert.equal(a.done(world({ time: 100 }), 'cold'), false); assert.equal(a.p.best.cold!.diff, 2);
});

test('playing an old chapter again leaves the story where it was', () => {
  const a = new Store(shelf()); a.check(world(), 'baths', 'valves'); a.visit = true; a.enter('arrivals', {}); a.check(world({ campaign: { tags: ['a7'] } }), 'arrivals', 'atrium'); assert.equal(a.game!.chapter, 'baths'); assert.ok(a.p.tags.includes('a7'));
});

test('damaged saves never stop the game', () => {
  for (const t of ['', 'x', '{}', '[]', 'null', '{"v":1}', '{"v":1,"game":{"chapter":"moon","check":"a"},"open":["moon",3],"best":{"cold":{"time":"x"}},"said":[1,null],"tags":[1,"b"]}', '{"v":2}']) { const s = shelf(); s.setItem('tolliver-deep-save', t); const a = new Store(s); assert.equal(a.game, null); assert.deepEqual(a.p.open, ['arrivals']); a.check(world(), 'arrivals', 'x'); assert.equal(new Store(s).game!.check, 'x'); }
  const no = new Store({ getItem: () => { throw 1; }, setItem: () => { throw 1; } }); no.check(world(), 'arrivals', 'x'); assert.equal(no.kept, false); assert.equal(no.game!.check, 'x');
  assert.equal(new Store(null).kept, true); const none = new Store(null); none.openAll(); assert.equal(none.kept, false); assert.equal(none.p.open.length, CHAPTERS.length);
});

test('a save can travel as a file', () => { const a = new Store(shelf()), b = new Store(shelf()); a.check(world(), 'black', 'door'); a.rate('arrivals', 4); assert.ok(b.take(a.text())); assert.equal(b.game!.check, 'door'); assert.equal(b.p.stars.arrivals, 4); assert.equal(b.take('nonsense'), false); assert.equal(b.game!.check, 'door'); });

test('the explored map survives packing', () => { const n = 1237, b = Uint8Array.from({ length: n }, (_, i) => (i * 7919) % 3 === 0 ? 1 : 0); assert.deepEqual(unpack(pack(b), n), b); assert.deepEqual(unpack(pack(b), n + 40), new Uint8Array(n + 40)); assert.deepEqual(unpack('%%%', 9), new Uint8Array(9)); });
test('a new world takes over the state of the saved game', () => {
  const a = new Store(shelf()); a.check(world(), 'arrivals', 'atrium'); const g = a.game!, l = loadLevel('arrivals'), w = newWorld(l, g.diff); restore(w, g);
  assert.equal(w.player.p.z, 3.46); assert.equal(w.check.p.x, 1); assert.equal(w.player.q.y, 1); assert.equal(w.player.shield, 72); assert.equal(w.player.ammo, 320); assert.equal(w.player.gun, 'gauss'); assert.equal(w.time, 200); assert.equal(w.stats.shots, 10); w.step(1 / 120, noInput());
});

test('the bill lists what was broken and gives a discount for machines left alone', () => {
  const w = { stats: { kills: { porter: 2, head: 1, moon: 3 }, gauss: 10, hounds: 0, bumps: 0, chute: 0, deaths: 1 }, enemies: [{ hp: 5 }, { hp: 0 }] }, r = billRows(w); assert.deepEqual(r[0], ['Replacement porter', '2', 680]); assert.ok(r.some((x) => x[0].includes('Discount') && x[2] === -90)); assert.equal(billSum(w), 680 + 4900 + 20 + 800 - 90); assert.equal(billSum({}), 0);
});

test('mouths close at the end of a sentence and stay inside 0 to 1', () => { const t = 'Fine. Maybe there is breakfast.'; for (let i = 0; i < 80; i++) { const m = guessMouth(t, i * 0.05, 3); assert.ok(m >= 0 && m <= 1); } assert.equal(guessMouth(t, 3.5, 3), 0); });
test('times are readable', () => { assert.equal(clock(61.9), '1:01'); assert.equal(clock(600), '10:00'); });

test('the bill shows the time of the fast passage next to the best one so far', () => {
  const s = shelf(), a = new Store(s), line = (t: number) => { const w = world({ stats: { slide: t, start: 0, end: 50 } }); a.done(w, 'baths'); return billRows(w)[0][0]; };
  assert.equal(line(14.2), 'Water slide, one way (14.2 s)'); assert.equal(line(15), 'Water slide, one way (15.0 s, your best is 14.2 s)'); assert.equal(line(12.9), 'Water slide, one way (12.9 s, your best so far)'); assert.equal(new Store(s).p.rides.baths, 12.9);
  s.setItem('tolliver-deep-save', JSON.stringify({ ...a.p, rides: undefined })); assert.deepEqual(new Store(s).p.rides, {});
});
test('the ship keeps its parts and steps between the story, old chapters and overtime', () => {
  const s = shelf(), a = new Store(s), at = (parts: number, tuned: any) => world({ campaign: { tags: [], upgrades: [], parts, tuned } }); a.enter('cold', { parts: 20, tuned: { hull: 1 } }); a.check(at(30, { hull: 1 }), 'cold', 'x'); assert.deepEqual(a.p.garage, { parts: 30, tuned: { hull: 1 } });
  a.visit = true; const c = a.equip(new Campaign()); assert.equal(c.parts, 30); assert.deepEqual({ ...c.tuned }, { hull: 1 }); c.parts = 45; c.tuned.cutter = 2; a.done(world({ campaign: c }), 'arrivals', 100);
  a.visit = false; const b = new Store(s); assert.equal(b.game!.campaign.parts, 45); assert.deepEqual(b.game!.campaign.tuned, { hull: 1, cutter: 2 }); assert.equal(b.p.entry.cold.parts, 45); assert.equal(b.game!.check, 'x'); b.fresh(); assert.deepEqual(b.p.garage, { parts: 0, tuned: {} });
});
test('a game from before there were spare parts gets some for its improvements', () => {
  const p = Store.read(JSON.stringify({ v: 1, game: { chapter: 'laundry', check: 'boiler', campaign: { tags: [], upgrades: ['skipper', 'magnet'] }, hold: { shield: 50 } } }))!; assert.deepEqual(p.garage, { parts: 50, tuned: {} });
  assert.deepEqual(Store.read('{"v":1,"garage":{"parts":"x","tuned":{"hull":9,"moon":2,"kite":-1}}}')!.garage, { parts: 0, tuned: { hull: 3 } });
});
test('after the ending there is nothing to continue, and nothing that was built is forgotten', () => {
  const s = shelf(), a = new Store(s), w = world({ campaign: { tags: [], upgrades: ['skipper', 'magnet'], facts: {}, parts: 4 } }); a.enter('haul', { upgrades: ['skipper'] }); a.check(w, 'haul', 'shaft'); a.close(); assert.equal(a.game!.check, 'shaft', 'not before the story has ended');
  a.done(w, 'haul'); a.visit = true; a.close(); assert.ok(a.game, 'a visit leaves the running story alone'); a.visit = false; a.close(); assert.equal(new Store(s).game, null); assert.deepEqual(new Store(s).built(), ['skipper', 'magnet']);
});
