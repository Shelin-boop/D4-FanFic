import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../src/core/math';
import { KINDS } from '../src/level/props';
import { newWorld } from '../src/sim/create';
import type { Prop } from '../src/sim/props';
import { noInput, type World } from '../src/sim/world';
import { load } from './play';

const world = (id: 'arrivals' | 'switchboard' | 'orchard') => { const w = newWorld(load(id), 1); w.enemies.length = 0; return w; };
/** runs for s seconds and returns the names of everything that was used */
const go = (w: World, s: number, each?: () => void) => { const used: string[] = []; for (let i = 0; i < s * 120; i++) { w.step(1 / 120, noInput()); for (const e of w.ev) if (e.t === 'use') used.push(e.what); w.ev.length = 0; each?.(); } return used; };
const find = (w: World, m: string) => { const p = w.props.list.find((x) => x.m === m && !x.fixed && !x.gone); assert.ok(p, m); return p; };
const tap = (w: World, p: Prop, dmg = 2) => { p.nextUse = 0; w.props.hit(p, dmg, v3(0, 0, 1), 1); const u = w.ev.filter((e) => e.t === 'use').map((e) => (e as { what: string }).what); w.ev.length = 0; return u; };

test('a fire extinguisher shoots through the room once and stays in one piece', () => {
  const w = world('arrivals'); let far = 0, n = 0;
  for (const p of w.props.list.filter((x) => x.m === 'extinguisher' && !x.fixed)) { const at = p.c.clone(); assert.ok(tap(w, p).includes('extinguisher')); let way = 0; const last = p.c.clone(); go(w, 6, () => { way += last.dist(p.c); last.copy(p.c); assert.ok(Number.isFinite(p.c.x)); }); assert.ok(!p.gone, 'broken'); assert.ok(way > 6, `only ${way.toFixed(1)} m`); far = Math.max(far, at.dist(p.c)); n++; assert.ok(!tap(w, p).includes('extinguisher'), 'empty after that'); }
  assert.ok(n > 3 && far > 4, `${n} of them, farthest ${far.toFixed(1)} m`); assert.equal(w.props.gadgets.hums.length, 0);
});
test('a telephone rings four times and the others nearby join in, a second hit takes it off the hook', () => {
  const w = world('switchboard'), p = find(w, 'phone'); w.talking = false; tap(w, p); const l = go(w, 20, () => { w.talking = false; }); assert.equal(l.filter((x) => x === 'phonering').length, 4); const n = l.filter((x) => x === 'phone').length; assert.ok(n >= 1 && n <= 26, `${n} others`);
  const q = w.props.list.find((x) => x.m === 'phone' && !x.gone && x.c.dist(p.c) > 20)!; tap(w, q); go(w, 1); assert.ok(tap(w, q).includes('phoneoff')); assert.ok(!go(w, 6).includes('phonering'));
});
test('a gramophone plays, stops, and the next flight starts as before', () => {
  const w = world('arrivals'), p = find(w, 'gramophone'), on = () => w.props.gadgets.hums.length, was = on(); tap(w, p); tap(w, p); const a = on(); tap(w, p); assert.equal(Math.abs(on() - a), 1); w.props.smash(p, v3()); assert.equal(on(), was);
});
test('everything that answers can be hit many times without harm', () => {
  const w = world('arrivals'); for (const m of Object.keys(KINDS).filter((k) => KINDS[k].use)) { const p = w.props.list.find((x) => x.m === m && !x.gone); if (!p) continue; for (let i = 0; i < 5; i++) { tap(w, p, 1); go(w, 0.5); } assert.ok(Number.isFinite(p.c.x), m); }
  go(w, 12); assert.ok(w.props.awake.length < 20, `${w.props.awake.length} still move`);
});
test('all extinguishers and telephones at once cost little time', () => {
  const w = world('switchboard'); go(w, 1); for (const p of w.props.list) if (p.kind.use && !p.gone) tap(w, p); const t = performance.now(); go(w, 4); const ms = (performance.now() - t) / 480; assert.ok(process.env.TIMES === '0' || ms < 2.5, `${ms.toFixed(2)} ms per step`); console.log(`      ${ms.toFixed(2)} ms per step with ${w.props.awake.length} pieces awake`);
});
test('suitcases burst open, and no more than a room can take lies around', () => {
  const w = world('arrivals'); w.step(1 / 120, noInput()); const n = w.props.list.length; for (const p of w.props.list.filter((x) => /^case|^trunk|^hatbox/.test(x.m) && !x.fixed).slice(0, 60)) { w.props.smash(p, v3(0, 1, 0)); go(w, 0.1); }
  const out = w.props.list.slice(n), there = out.filter((p) => !p.gone).length; assert.ok(out.length > 60 && there <= 56, `${out.length} came out, ${there} still there`); go(w, 20); assert.ok(w.props.awake.length < 6, `${w.props.awake.length} still move`); for (const p of out) if (!p.gone) assert.ok(p.c.y > -60, p.m + ' fell out of the level');
});
test('a ball with a hole flies around, gets smaller and stays whole until the next shot', () => {
  const w = world('arrivals'); for (const m of ['swimring', 'beachball']) { const p = w.props.list.find((x) => x.m === m && !x.fixed); if (!p) continue; let way = 0; const last = p.c.clone(); tap(w, p, 12); go(w, 4, () => { way += last.dist(p.c); last.copy(p.c); }); assert.ok(!p.gone && p.s < 0.95 && way > 5, `${m}: ${way.toFixed(1)} m, size ${p.s.toFixed(2)}`); tap(w, p, 20); tap(w, p, 90); assert.ok(p.gone); }
});
test('bees go for a machine, blind it and are gone after a while', () => {
  const w = world('orchard'), p = find(w, 'beehive'), e = w.spawn('porter', p.c.clone().add(v3(-6, 3, 0)), 'bees'); const hp = e.hp; w.player.p.copy(p.c).add(v3(0, 30, 0)); tap(w, p, 12); let blind = 0; go(w, 12, () => { if (e.blind > 0) blind++; }); assert.ok(blind > 60 && e.hp < hp, `blind for ${(blind / 120).toFixed(1)} s`); go(w, 4); assert.equal(w.props.gadgets.hums.length, 0);
});
