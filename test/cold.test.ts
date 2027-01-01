import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quat, v3 } from '../src/core/math';
import { TUNE } from '../src/level/cold-cream';
import type { ColdScript } from '../src/level/cold-script';
import { newWorld } from '../src/sim/create';
import { noInput, type World } from '../src/sim/world';
import { chapterTests, finish, load, settle } from './play';

// geometry, light, way to the exit and a complete run by the computer pilot on all difficulties
chapterTests('cold');

const DT = 1 / 120;
const at = (name: string, p: [number, number, number]) => { const w = newWorld(load('cold'), 1); w.script.jump(name); w.player.p.set(...p); w.saveCheck(); return w; };

test('cold: can be continued from every checkpoint', () => {
  const at: [string, { x: number; y: number; z: number }][] = []; finish('cold', { each: (w) => { for (const e of w.ev) if (e.t === 'check') at.push([e.name, { ...w.check.p }]); } });
  assert.deepEqual(at.map((x) => x[0]), ['rails', 'works', 'bells', 'store', 'camp', 'out']); for (const [name, p] of at) finish('cold', { jump: { name, p } });
});

test('cold: the tone lock can not be lost, wrong tones start the round again, and it opens by itself in the end', () => {
  const w = at('bells', [0, -28, -125]), s = w.script as ColdScript, i = noInput(), run = (t: number) => { for (let n = 0; n < t * 120; n++) { w.player.shield = 100; w.step(DT, i); settle(w); } };
  run(4); const shoot = (k: number) => { const b = w.thing('bell' + k), d = v3(b.p.x, b.p.y, b.p.z).sub(w.player.p).norm(); w.fire('cutter', w.player.p, d, true); run(0.8); };
  for (let k = 0; k < 40 && s.round === 0; k++) shoot(k % 4); // hammering on everything must not break it
  run(320); assert.equal(s.stage, 4); assert.ok(w.door('tones').want);
});

test('cold: both side ways open and lead around the guarded doors', () => {
  const l = load('cold'), w = newWorld(l, 1), way = (a: any, b: any) => l.nav.path(l.nav.nearest(a, l.solid.bvh), l.nav.nearest(b, l.solid.bvh), 1.6, (d) => ['lock', 'camp'].includes(w.doors[d].id) ? false : w.doorPass(d) || ['hatch', 'vent'].includes(w.doors[d].id));
  assert.ok(way(v3(12, -10, -84), l.level.rooms!.bells.c)); assert.ok(way(l.level.rooms!.store.c, l.level.rooms!.camp.c));
  for (const [thing, door] of [['icewall', 'hatch'], ['grille', 'vent']]) { const t = w.thing(thing); t.hp = 1; const s = w.fire('cutter', t.p, v3(1, 0, 0), true); (w as any).hitThing(t, s); assert.equal(t.visible, false); assert.equal(w.door(door).want, true); }
});

test('cold: nothing on the hooks ever leaves its rope', () => {
  const w = at('rails', [0, 0, 10]); let n = 0; for (const t of w.things) if (t.data.hang) { n++; for (let k = 0; k < 20; k++) (w.script as any).hit(t, { d: v3(1, 0, 0.3).norm(), dmg: 36, mine: true, kind: 'gauss' }); }
  for (let k = 0; k < 1200; k++) { w.player.shield = 100; w.step(DT, noInput()); w.ev.length = 0; } for (const t of w.things) if (t.data.hang) assert.ok(Math.abs(t.p.dist(t.data.top) - 6) < 0.01); assert.ok(n > 20);
});

test('cold: every block of ice cracks, bursts and sets free what it holds, and nothing falls through the floor', () => {
  const w = at('rails', [0, 0, 10]), ice = (w.script as ColdScript).ice; assert.equal(ice.list.length, 14); w.enemies.length = 0;
  for (const b of ice.list) {
    const pick = w.pickups.length; assert.ok(b.held.every((h) => h.p.fixed && !h.p.gone)); w.props.blast(b.t.p, 6, 400); assert.ok(b.held.every((h) => !h.p.gone), 'a blast reaches through the ice');
    const d = v3(0.1, -1, 0).norm(), o = b.t.p.clone().addS(d, -b.f.h / 2 - 1.5); let n = 0; while (b.t.visible && n++ < 30) { w.fire('cutter', o, d, true); for (let k = 0; k < 12; k++) { w.player.shield = 100; w.step(DT, noInput()); settle(w); } if (n === 4) assert.ok(b.crack.visible, `no cracks in block ${b.i}`); }
    assert.ok(!b.t.visible && n < 12, `block ${b.i} needs ${n} shots`); if (b.f.loot) assert.ok(w.pickups.length > pick);
  }
  for (let k = 0; k < 120 * 12; k++) { w.player.shield = 100; w.step(DT, noInput()); settle(w); }
  for (const b of ice.list) for (const { p } of b.held) if (!p.gone) assert.ok(p.c.y > b.floor - 0.5 && p.c.dist(b.t.p) < 14, `${p.m} of block ${b.i} ended at ${p.c.y.toFixed(1)}, floor ${b.floor.toFixed(1)}`);
  const broken = ice.list.flatMap((b) => b.held.filter((h) => h.p.gone).map((h) => h.p.m)); assert.ok(broken.length < 3, 'broken by the fall: ' + broken); assert.ok(w.thing('frostbell').p.y < -7.5);
});

test('cold: the tune from the ice cream room starts the machine, but only when the lock is open', () => {
  const ring = (w: World, i: number) => { const t = w.thing('bell' + i), d = v3(0, -1, 0); w.fire('cutter', t.p.clone().addS(d, -3), d, true); for (let k = 0; k < 60; k++) { w.player.shield = 100; w.step(DT, noInput()); settle(w); } };
  const w = at('store', [3, -33, -130]), c = (w.script as ColdScript).cream; w.enemies.length = 0; const tunes = [0, 1, 2, 3, 4, 5].map((k) => +w.thing('tune' + k).model!.slice(5)); assert.deepEqual(tunes, TUNE);
  for (const i of [0, 2, 1]) ring(w, i); assert.equal(c.at, 0, 'a wrong note starts again'); assert.ok(c.t < 0); const loot = w.pickups.length;
  for (const i of TUNE) ring(w, i); assert.ok(c.t >= 0, 'the machine stands still'); const said: string[] = []; for (let k = 0; k < 120 * 13; k++) { w.player.shield = 100; w.step(DT, noInput()); for (const e of w.ev) if (e.t === 'say') said.push(e.id); settle(w); } w.enemies.length = 0; assert.equal(said.filter((x) => x === 'cold.cream').length, 1);
  assert.equal(c.size, 11); assert.ok(w.thing('creamcherry').visible && w.pickups.length >= loot + 2); assert.ok((w.script as ColdScript).stage === 4);
  const o = w.thing('creamcone').p.clone().add(v3(6, 0.2, 0)); w.fire('cutter', o, v3(-1, 0, 0), true); for (let k = 0; k < 60; k++) { w.step(DT, noInput()); settle(w); } assert.equal(c.size, 9, 'a shot takes the top off');
  const e = at('bells', [3, -33, -130]); e.enemies.length = 0; for (const i of TUNE) ring(e, i); assert.ok((e.script as ColdScript).cream.t < 0);
});

test('cold: a snowman falls apart and leaves his hat, and all furniture stands on something', () => {
  const w = at('rails', [0, 0, 10]); w.enemies.length = 0; const was = w.props.list.map((p) => p.c.y), t = w.thing('snowman0'), h = w.props.get('manhat0')!; for (let k = 0; k < 240; k++) { w.step(DT, noInput()); settle(w); }
  w.props.list.forEach((p, i) => { if (!p.fixed) assert.ok(Math.abs(p.c.y - was[i]) < 0.3, `${p.m} falls by itself`); }); w.fire('cutter', t.p.clone().add(v3(0, 4, 0)), v3(0, -1, 0), true); w.fire('cutter', t.p.clone().add(t.q.rot(v3(0, 0.2, 2))), t.q.rot(v3(0, 0, -1)), true); for (let k = 0; k < 240; k++) { w.step(DT, noInput()); settle(w); }
  assert.ok(!t.visible && !h.gone && h.c.y < t.p.y, 'the hat stays in the air');
});

test('cold: the snowmen and the chairs of the orchestra get their remark once', () => {
  const hear = (w: World, secs: number) => { const said: string[] = []; for (let k = 0; k < secs * 120; k++) { w.enemies.length = 0; w.player.shield = 100; w.step(DT, noInput()); for (const e of w.ev) if (e.t === 'say') said.push(e.id); settle(w); } return said; };
  const a = at('works', [-2, -33.5, -84]), t = a.thing('snowman2'); a.player.q = Quat.look(t.p.clone().sub(a.player.p).norm()); assert.equal(hear(a, 25).filter((x) => x === 'cold.snowmen').length, 1);
  assert.equal(hear(at('store', [3, -30, -130]), 25).filter((x) => x === 'cold.orchestra').length, 1); assert.ok(!hear(at('bells', [3, -30, -130]), 10).includes('cold.orchestra'));
});

test('cold: a struck bell throws machines off balance and brings icicles down, and a fight leaves the puzzle as it is', () => {
  const w = at('bells', [0, -33, -135]), s = w.script as any, run = (t: number) => { for (let n = 0; n < t * 120; n++) { w.player.shield = 100; w.player.p.set(0, -33, -135); w.player.v.set(0, 0, 0); w.step(DT, noInput()); settle(w); } }, shoot = (k: number) => { const b = w.thing('bell' + k), d = v3(0, -1, 0); w.fire('cutter', b.p.clone().addS(d, -3), d, true); run(0.1); };
  w.enemies.length = 0; run(6); const first = s.seqs[0][0], wrong = (first + 1) % 4, ice = () => w.things.filter((t) => t.data.ice && t.id.startsWith('bellice') && !t.data.gone).length; shoot(first); assert.equal(s.at, 1); run(1); assert.equal(ice(), 8, 'icicles stay up while the room is quiet');
  w.spawnGroup('bells', true); w.enemies.forEach((e, i) => { e.p.set(i * 2 - 3, -27, -135); e.mode = 'fight'; }); run(0.1); const near = w.enemies.length; assert.ok(near > 2); for (const e of w.enemies) (e as any).steadyT = -99;
  shoot(wrong); run(0.8); assert.ok(w.enemies.filter((e) => e.blind > 1).length >= 2, 'the ring does nothing to machines'); assert.equal(s.at, 1, 'a tone in a fight must not count'); assert.equal(s.round, 0); run(3); assert.ok(ice() <= 7, 'no icicle has fallen');
  w.enemies.length = 0; run(1.6); assert.equal(s.at, 1); shoot(wrong); assert.equal(s.at, 0, 'a wrong tone stays a wrong tone');
});

test('cold: everything that can be hit takes a hit, in every part of the chapter, and the icicles in the bell room come down', () => {
  for (const cp of ['rails', 'works', 'bells', 'store', 'camp']) {
    const w = at(cp, [0, -33, -135]), kinds = ['cutter', 'gauss', 'hound', 'flare'] as const; w.enemies.length = 0;
    for (const t of [...w.things]) for (const kind of kinds) for (const mine of [true, false]) { if (!t.visible) continue; const s = w.fire(kind, t.p.clone(), v3(0, -1, 0), mine); if (!s) continue; w.script.hit?.(t, s); w.shots.length = 0; }
    for (let k = 0; k < 120; k++) { w.player.shield = 100; w.enemies.length = 0; w.step(DT, noInput()); settle(w); }
  }
  const w = at('bells', [0, -36, -125]); w.enemies.length = 0; const ice = w.things.filter((t) => t.id.startsWith('bellice')); assert.equal(ice.length, 8); assert.ok(w.things.every((t) => !t.data.gone), 'something is still gone from the last game');
  for (const t of ice) { const d = v3(0, 0, 1); w.fire('cutter', t.p.clone().addS(d, -2), d, true); for (let k = 0; k < 30; k++) { w.player.shield = 100; w.step(DT, noInput()); settle(w); } assert.ok(t.data.gone, t.id + ' does not come loose'); }
  for (let k = 0; k < 480; k++) { w.player.shield = 100; w.step(DT, noInput()); settle(w); } assert.ok(ice.every((t) => !t.visible), 'an icicle has not reached the floor');
});
