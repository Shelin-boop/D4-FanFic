import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quat, v3 } from '../src/core/math';
import { KINDS, isProp } from '../src/level/props';
import SIZES from '../src/level/props.json';
import type { PropDef } from '../src/level/types';
import { withSpeed } from '../src/sim/config';
import { LevelBuilder } from '../src/level/builder';
import { grayBox } from '../src/level/gray';
import { Nav } from '../src/level/nav';
import { subset } from '../src/level/world-geo';
import { loadLevel, newWorld } from '../src/sim/create';
import { noInput } from '../src/sim/world';

const DT = 1 / 120, data = loadLevel('arrivals');
// an empty room of its own, so that a change in a chapter can't stand in the way
const level = (() => { const b = new LevelBuilder(); grayBox(b, v3(0, 14, 0), v3(30, 14, 30), 0); return { ...data.level, b, crates: [], obstacles: [], doors: [], things: [] }; })();
const solid = subset(level.b, 1), empty = { ...data, level, solid, nav: new Nav(level as any, solid.bvh, solid.zone) } as any;
/** the middle of the floor */
const F = v3(0, 0, 0);
const world = (props: PropDef[]) => { const w = newWorld({ ...empty, level: { ...level, props } }, 1); w.enemies.length = 0; w.script.tick = () => {}; w.player.p.set(0, 8, 14); w.check.p.copy(w.player.p); return w; };
const run = (w: ReturnType<typeof world>, s: number) => { let ev: any[] = []; for (let n = 0; n < s * 120; n++) { w.step(DT, noInput()); ev = ev.concat(w.ev); w.ev = []; } return ev; };
const floor = (() => { const b = solid.bvh; assert.ok(b.ray(F.x, 6, F.z, 0, -1, 0, 30)); return 6 - b.hitT; })();
const on = (m: string, dx = 0, dy = 0, dz = 0): PropDef => ({ m, p: v3(F.x + dx, floor + dy, F.z + dz) });

test('every model has a kind and every kind a model', () => { for (const m of Object.keys(SIZES)) assert.ok(KINDS[m], m); for (const m of Object.keys(KINDS)) assert.ok(isProp(m), m); });
test('untouched furniture does not move and costs nothing', () => { const w = world([on('club'), on('table', 3), on('cup', 3, 0.74)]); run(w, 2); assert.equal(w.props.awake.length, 0); assert.equal(w.props.list[2].on, w.props.list[1]); });
test('everything that is pushed comes to rest above the floor', () => {
  const names = Object.keys(KINDS).filter((m) => !KINDS[m].fixed && !KINDS[m].soft && !KINDS[m].hangs), bad: string[] = [];
  for (const m of names) { const w = world([on(m)]), p = w.props.list[0]; p.hp = 1e9; p.kind = { ...p.kind, crash: 1e9 }; w.props.hit(p, 1, v3(0.6, 0.1, 0.8).norm(), 6); run(w, 14); if (p.awake || p.c.y < floor - 0.05 || p.c.y > floor + p.r + 1.2) bad.push(`${m} ${p.awake ? 'awake' : ''} ${(p.c.y - floor).toFixed(2)}`); }
  assert.deepEqual(bad, []);
});
test('a cup falls when its table is pushed away, and breaks', () => { const w = world([on('table'), on('cup', 0, 0.74)]); w.props.hit(w.props.list[0], 1, v3(1, 0, 0), 20); const ev = run(w, 4); assert.ok(ev.some((e) => e.t === 'break' && e.m === 'cup')); assert.equal(w.stats.broken, 1); });
test('shots break glass and fly on', () => { const w = world([on('coupe', 0, 1), on('vaseA', 0, 1, -2)]); w.props.list.forEach((p) => { p.kind = { ...p.kind, hangs: true }; }); const c = w.props.list[0].c.clone(); w.fire('gauss', c.clone().add(v3(0, 0, 3)), v3(0, 0, -1), true); const ev = run(w, 1); assert.equal(ev.filter((e) => e.t === 'break').length, 2); });
test('the ship pushes a chair aside and is slowed down by a heavy counter', () => {
  const go = (m: string) => { const w = world([{ ...on(m), yaw: Math.PI / 2 }]), p = w.player; w.flight = withSpeed(20, 40); p.p.set(F.x + 9, floor + 1.5, F.z); p.q.copy(Quat.axis(0, 1, 0, Math.PI / 2)); const i = { ...noInput(), fwd: 1 }; for (let n = 0; n < 100; n++) { w.step(DT, i); w.ev = []; } return { x: p.p.x, prop: w.props.list[0] }; };
  const a = go('cart'); assert.ok(a.prop.rev > 0 && !a.prop.broken && a.x < F.x - 3, `ship at ${a.x}, ${a.prop.broken}`); const b = go('counter'); assert.ok(b.x > a.x + 1 && b.prop.rev === 0, `ship at ${b.x}`);
});
test('an explosion clears the room', () => { const l: PropDef[] = []; for (let i = 0; i < 40; i++) l.push(on(['club', 'table', 'vaseA', 'case1'][i % 4], (i % 8) - 3.5, 0, Math.floor(i / 8) - 2)); const w = world(l); w.arms.blast('hound', v3(F.x, floor + 0.5, F.z), true); const t0 = performance.now(); run(w, 3); const ms = (performance.now() - t0) / 360; assert.ok(w.props.list.filter((p) => p.rev > 0).length > 20); assert.ok(process.env.TIMES === '0' || ms < 1, `${ms.toFixed(2)} ms per step`); });
