import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quat, sub, v3 } from '../src/core/math';
import { LevelBuilder } from '../src/level/builder';
import { ChapterScript, type Chapter } from '../src/level/chapter';
import { grayBox } from '../src/level/gray';
import { M } from '../src/level/materials';
import { Nav } from '../src/level/nav';
import type { EnemyKind, LevelDef, PropDef } from '../src/level/types';
import { subset } from '../src/level/world-geo';
import { Campaign } from '../src/sim/campaign';
import { newWorld } from '../src/sim/create';
import type { Ev } from '../src/sim/events';
import { noInput, type World } from '../src/sim/world';

const DT = 1 / 120;
class Empty extends ChapterScript { step() { /* nothing happens by itself */ } target() { return null; } }
/** One hall of 80 x 24 x 60 m, floor at -12, with furniture. */
function hall(props: PropDef[]) {
  const build = (): LevelDef => {
    const b = new LevelBuilder(); b.zone = 0; grayBox(b, v3(0, 0, 0), v3(40, 12, 30), M.concrete); b.pack();
    return { name: 'Test', b, zones: [{ name: 'A', probe: v3(), exposure: 1, gain: 1 }], sun: v3(0, -1, 0), sky: [0, 0, 0], paths: {}, start: { p: v3(-24, -4, 0), q: Quat.look(v3(1, 0, 0)) }, navSeeds: [v3(0, 0, 0)], navPaths: [], doors: [], props };
  };
  const chapter: Chapter = { id: 'arrivals', no: 1, title: 'Test', place: 'Test', build, script: (w) => new Empty(w) }, level = build(), solid = subset(level.b, 1), nav = new Nav(level, solid.bvh, solid.zone);
  return { chapter, level, solid, nav };
}
const some = (m: string[], x = 0): PropDef[] => m.map((k, i) => ({ m: k, p: v3(x + (i % 4) * 3, -12, -6 + ((i / 4) | 0) * 5) }));
const make = (props: PropDef[], kind: EnemyKind, diff = 1) => { const w = newWorld(hall(props), diff, 7, undefined, new Campaign()), e = w.spawn(kind, v3(3, -8, 0), 'g', true); w.player.max = w.player.shield = 1e6; return { w, e }; };
const run = (w: World, s: number, f?: () => boolean | void) => { const ev: (Ev & { at: number })[] = []; for (let i = 0; i < s * 120; i++) { w.step(DT, noInput()); for (const x of w.ev) ev.push({ ...x, at: w.time }); w.ev.length = 0; if (f?.()) break; } return ev; };

test('a porter lifts furniture, warns first and hits a ship that stands still', () => {
  const { w } = make(some(['club', 'case1', 'armchair', 'case2', 'table', 'club', 'armchair', 'case3']), 'porter'), ev = run(w, 60), up = ev.filter((e) => e.t === 'lift'), off = ev.filter((e) => e.t === 'toss');
  if (process.env.SHOW) console.log(up.length, 'lifted', off.length, 'thrown', ev.filter((e) => e.t === 'break').length, 'broken', up.map((u) => u.at.toFixed(1)).join(' '));
  assert.ok(off.length >= 3, `${off.length} thrown`); for (const o of off) { const u = up.filter((x) => x.at <= o.at).pop()!; assert.ok(o.at - u.at > 1.2, 'time to react'); assert.ok(ev.some((x) => x.t === 'warn' && x.move === 'throw' && Math.abs(x.at - u.at) < 0.02)); }
  assert.ok(ev.filter((e) => e.t === 'hurt' && e.dmg > 11 * w.squad.damage).length >= 2, 'hits'); assert.ok(ev.some((e) => e.t === 'break'), 'something breaks');
});
test('shot out of its hands it stuns the porter', () => {
  const { w, e } = make(some(['club', 'case1', 'armchair', 'case2']), 'porter'); let held = null as any; run(w, 40, () => { held = w.squad.toss.list.find((l) => !l.fly && l.t < 0.6); return !!held; }); assert.ok(held);
  const hp = e.hp; w.props.hit(held.p, 500, v3(1, 0, 0), 4); run(w, 0.1); assert.ok(e.hp < hp); assert.ok(e.blind > 1); assert.equal(w.squad.toss.loads(e), 0); assert.ok(e.hp > 0);
});
test('it falls down when the porter is beaten', () => {
  const { w, e } = make(some(['club', 'case1', 'armchair', 'case2']), 'porter'); let held = null as any; run(w, 40, () => { held = w.squad.toss.list.find((l) => !l.fly && l.t < 0.6); return !!held; });
  e.damage(1e5, w.player.p, true); run(w, 8); assert.equal(held.p.held, false); assert.ok(held.p.broken || (!held.p.awake && held.p.c.y < -10), `${held.p.c.y}`);
});
test('the Night Manager lets furniture circle, which stops shots, and throws all of it', () => {
  const { w, e } = make(some(['club', 'case1', 'armchair', 'case2', 'table', 'club', 'armchair', 'case3', 'sofa', 'case1', 'club', 'club']), 'manager'); let most = 0, far = 0;
  const ev = run(w, 40, () => { const l = w.squad.toss.list.filter((x) => !x.fly); most = Math.max(most, l.length); for (const x of l) if (x.t < 0.5) far = Math.max(far, sub(x.p.c, e.p).len()); }), n = ev.filter((x) => x.t === 'toss').length;
  if (process.env.SHOW) console.log(most, 'at once', n, 'thrown, distance', far.toFixed(1)); assert.ok(most >= 4); assert.ok(n >= 4, `${n}`); assert.ok(far < 9, `${far}`);
});
test('things that a puzzle needs stay where they are', () => {
  const { w } = make(some(['club', 'case1', 'armchair', 'case2']).map((p, i) => ({ ...p, id: 'x' + i })), 'porter'); assert.equal(run(w, 30).filter((e) => e.t === 'lift').length, 0);
});
/** calm machines: the ship is far away behind a corner of the furniture and out of sight */
const calm = (props: PropDef[], kind: EnemyKind) => { const w = newWorld(hall(props), 1, 7, undefined, new Campaign()), e = w.spawn(kind, v3(10, -8, 0), 'g', false); w.player.alive = false; w.player.deadT = 1e9; return { w, e }; };
test('a calm porter puts furniture back where it belongs', () => {
  const { w, e } = calm(some(['club', 'case1', 'armchair', 'table'], 4), 'porter'); for (const p of w.props.list) w.props.hit(p, 1, v3(1, 0, 0.4).norm(), 9); run(w, 3); const off = () => w.props.list.map((p) => p.p.dist(p.d.p)); const before = off(); assert.ok(before.some((d) => d > 0.5), before.join());
  let t = 0; run(w, 90, () => { t = w.time; return off().every((d) => d < 0.46); }); if (process.env.SHOW) console.log('moved', before.map((d) => d.toFixed(1)).join(' '), 'm, tidy after', t.toFixed(0), 's'); assert.ok(off().every((d) => d < 0.46), off().join()); assert.equal(e.mode, 'idle'); run(w, 3); assert.equal(w.props.awake.length, 0);
});
test('a calm gardener waters plants and stops when it is alarmed', () => {
  const { w, e } = calm(some(['palm', 'palm', 'fern'], 4), 'gardener'); let on = 0; run(w, 40, () => { if (w.squad.toss.water.get(e)?.on) on++; }); assert.ok(on > 300, `${on}`); run(w, 60, () => !!w.squad.toss.water.get(e)?.on); e.mode = 'fight'; run(w, 0.1); assert.equal(w.squad.toss.water.size, 0);
});
test('a calm porter answers the telephone', () => {
  const { w, e } = calm(some(['phone', 'club', 'table'], 9), 'porter'), p = w.props.list[0]; run(w, 1); e.p.copy(p.c).add(v3(14, 3, 0)); w.props.hit(p, 1, v3(1, 0, 0), 1); const ev = run(w, 25, () => w.props.gadgets.called(e) === null && w.time > 4 && e.p.dist(p.c) < 8), n = (k: string) => ev.filter((x) => x.t === 'use' && x.what === k).length; assert.ok(n('phoneoff') === 1 && n('phonering') > 0, `picked up ${n('phoneoff')}, rang ${n('phonering')}`); assert.ok(e.p.dist(p.c) < 8); assert.equal(e.mode, 'idle');
});
