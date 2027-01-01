import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../src/core/math';
import type { ColdScript } from '../src/level/cold-script';
import { newWorld } from '../src/sim/create';
import { noInput } from '../src/sim/world';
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
