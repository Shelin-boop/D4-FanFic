import assert from 'node:assert/strict';
import { test } from 'node:test';
import { V3, v3 } from '../src/core/math';
import { GUEST } from '../src/level/arrivals-atrium';
import { CHAPTERS } from '../src/level/chapters';
import type { ChapterId } from '../src/level/types';
import { ACTIVITIES, attended } from '../src/sim/activities';
import { newWorld } from '../src/sim/create';
import { noInput, type World } from '../src/sim/world';
import { Store } from '../src/ui/save';
import { load, settle } from './play';

const DT = 1 / 120, shot = (p: V3) => ({ mine: true, p, d: v3(0, 0, -1), dmg: 200, kind: 'bolt' }) as any;
const world = (c: ChapterId, jump?: string) => { const w = newWorld(load(c), 1, 5); if (jump) w.script.jump(jump); w.enemies.length = 0; return w; };
const ids = (c: ChapterId, w: World) => attended(c, [], w).map((a) => a.id);
const run = (w: World, secs: number, at?: V3) => { for (let i = 0; i < secs * 120; i++) { if (at) { w.player.p.copy(at); w.player.v.set(0, 0, 0); } w.player.shield = Math.min(w.player.shield, 60); w.player.inv = 1; w.talking = false; w.enemies.length = 0; w.step(DT, noInput()); settle(w); } };
const hit = (w: World, id: string) => w.hitThing(w.thing(id), shot(w.thing(id).p));

test('activities: three on every floor, and none of them done at the start', () => {
  assert.equal(new Set(ACTIVITIES.map((a) => a.id)).size, 24); assert.ok(!/[\u2013\u2014\u2026]|undefined/.test(ACTIVITIES.map((a) => a.name + a.text + a.note).join(' ')));
  for (const { id } of CHAPTERS) { const w = newWorld(load(id), 1); assert.equal(ACTIVITIES.filter((a) => a.chapter === id).length, 3, id); w.step(DT, noInput()); assert.deepEqual(ids(id, w), []); for (const a of ACTIVITIES) if (a.chapter === id) assert.doesNotThrow(() => a.did(w.script, w), a.id); }
});
test('activities of chapters 1 to 4 are noticed when they are done', () => {
  const a = world('arrivals', 'baggage'); for (let i = 0; i < 5; i++) { hit(a, 'bell'); run(a, 0.5); } assert.deepEqual(ids('arrivals', a), ['bell']); hit(a, 'go0'); run(a, 1); hit(a, 'go0'); run(a, 20, v3(0, 200, 0)); assert.deepEqual(ids('arrivals', a), ['bell', 'belt']);
  const r = world('arrivals'); r.stats.shots = 1; run(r, 2); run(r, 1, GUEST.clone()); assert.deepEqual(ids('arrivals', r), ['room']);
  const o = world('orchard'); run(o, 0.1); hit(o, 'sun'); assert.deepEqual(ids('orchard', o), ['sun']); (o.script as any).seeds.opened = 10; (o.script as any).meeting = { looked: 1, step: () => false, empty() {} }; assert.deepEqual(ids('orchard', o), ['gnomes', 'sun', 'seeds']);
  const l = world('laundry'); for (let i = 1; i < 5; i++) for (const s of 'LR') (l.script as any).press(s + i, { ...l.things[0], data: {} }); assert.deepEqual(ids('laundry', l), ['wash']);
  const c = world('cold', 'rails'); hit(c, 'frost0'); assert.deepEqual(ids('cold', c), ['piano']); (c.script as any).cream.start(); run(c, 7); assert.deepEqual(ids('cold', c), ['cream', 'piano']);
});
test('activities of chapters 5 to 8 are noticed when they are done', () => {
  const b = world('baths'); hit(b, 'duck'); assert.deepEqual(ids('baths', b), ['duck']); run(b, 4, b.thing('massage').p.clone().add(v3(0, 3, 0))); assert.deepEqual(ids('baths', b), ['massage', 'duck']);
  const s = world('switchboard', 'log'); hit(s, 'halo0'); run(s, 6, v3(0, 0, -25)); s.campaign.facts.operator = 1; assert.deepEqual(ids('switchboard', s), ['calls', 'halo']);
  const k = world('black', 'lab'); (k.script as any).lure('vend'); run(k, 1); (k.script as any).lure('slides'); let seen = false; for (let i = 0; i < 80 && !seen; i++) { run(k, 0.25); seen = ids('black', k).includes('slides'); } assert.ok(seen, 'the slide show is not noticed'); assert.ok(ids('black', k).includes('vend'));
  const h = world('haul'), p = h.props.get('piano')!; assert.deepEqual(ids('haul', h), []); h.props.use(p); (h.script as any).chess.over = true; assert.deepEqual(ids('haul', h), ['chess', 'grand']);
});
test('activities stay, and an older saved game keeps what the story knows of', () => {
  const m = new Map<string, string>(), shelf = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }, s = new Store(shelf); s.attend('duck'); s.attend('duck'); s.attend('sun'); assert.deepEqual(new Store(shelf).p.acts, ['duck', 'sun']);
  const w = world('baths'); w.campaign.facts.cold_bowl = 1; s.check(w, 'baths', 'hall'); const old = JSON.parse(m.get('tolliver-deep-save')!); delete old.acts; m.set('tolliver-deep-save', JSON.stringify(old)); assert.deepEqual(new Store(shelf).p.acts, ['bowl']);
});
