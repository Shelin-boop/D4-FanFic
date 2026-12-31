import assert from 'node:assert/strict';
import { test } from 'node:test';
import { V3, clamp, sub } from '../src/core/math';
import { crestAt, crestPieces, CREST } from '../src/level/orchard-crest';
import type { OrchardScript } from '../src/level/orchard-script';
import { DIFFS } from '../src/sim/config';
import { newWorld } from '../src/sim/create';
import { noInput, type World } from '../src/sim/world';
import { chapterTests, finish, load, settle } from './play';

// geometry, light, way to the exit and a complete run by the computer pilot on all difficulties
chapterTests('orchard');

const DT = 1 / 120;
/** Flies the quiet way without firing a shot. */
function sneak(w: World, limit = 400) {
  let path: V3[] = [], t = 0; const said: string[] = [];
  while (!w.done && w.time < limit) {
    const p = w.player, i = noInput(); t -= DT;
    if (t <= 0) { t = 0.3; const g = w.script.target()!, n = w.nav.path(w.nav.nearest(p.p, w.bvh), w.nav.nearest(g), 1.6, (d) => w.myPass(d)); path = n ? n.map((k) => w.nav.p[k]) : []; path.push(g); }
    const a = w.script.aid(), go = a?.go ?? a?.shoot; let q = path[0]; if (path.length) { let k = 0; while (k < path.length - 1 && k < 9 && w.bvh.clear(p.p, path[k + 1])) k++; q = path[k]; } if (a?.wait) q = p.p;
    const l = p.q.unrot(sub(go ?? q, p.p).norm()); w.look(clamp(Math.atan2(l.x, -l.z) * 0.2, -0.05, 0.05), clamp(-Math.atan2(l.y, Math.hypot(l.x, l.z)) * 0.2, -0.05, 0.05), 0);
    const m = p.q.unrot(sub(q, p.p)), s = m.len(); if (s > 0.3) { m.mul(Math.min(1, s / 3) / s); i.fwd = -m.z; i.side = m.x; i.lift = m.y; }
    const g = w.thing('grille'); if (g.visible && g.p.dist(p.p) < 5) i.boost = true;
    w.step(DT, i); for (const e of w.ev) if (e.t === 'say') said.push(e.id); settle(w);
  }
  return said;
}

test('orchard: seen from the bench the pieces of the hedge form one picture, from anywhere else they don\'t', () => {
  const spread = (from: V3) => { let e = 0; for (const c of crestPieces()) { const d = sub(c.p, from), z = d.dot(CREST.F); e = Math.max(e, Math.hypot(d.dot(CREST.R) / z / CREST.K - c.u, d.dot(CREST.U) / z / CREST.K - c.v)); } return e; };
  assert.ok(spread(CREST.eye) < 1e-9); for (const o of [[6, 0, 0], [0, 4, 0], [-5, 0, 3]]) assert.ok(spread(CREST.eye.clone().add(new V3(o[0], o[1], o[2]))) > 0.3);
  for (const c of crestPieces()) assert.ok(crestAt(CREST.eye, c.u, c.v, c.d).dist(c.p) < 1e-9);
});

test('orchard: every room can be reached', () => {
  const { level, nav, solid } = load('orchard'), a = nav.nearest(level.start.p, solid.bvh);
  for (const [k, r] of Object.entries(level.rooms!)) assert.ok(nav.path(a, nav.nearest(r.c), 1.6, () => true, undefined, 1e6), k + ' is cut off');
  for (const [g, l] of Object.entries(level.groups!)) for (const e of l) assert.ok(solid.bvh.clearance(e.p, 8) > 1.8, `${e.kind} of ${g} stands in a wall`);
});

for (const i of [1, 3]) test(`orchard: the quiet way works without a shot, ${DIFFS[i].name}`, () => {
  const w = newWorld(load('orchard'), i, 7); (w.script as OrchardScript).quiet = true; const said = sneak(w);
  assert.ok(w.done, `stuck in stage ${w.script.stage} at ${w.player.p.x.toFixed(0)}, ${w.player.p.y.toFixed(0)}, ${w.player.p.z.toFixed(0)}`);
  assert.equal(w.stats.shots, 0); assert.ok(said.filter((x) => x === 'common.past').length >= 3, 'remarks: ' + said.join());
  assert.ok(!w.campaign.doors.some((d) => ['walk', 'arbor', 'laundry'].includes(d.id)), 'a guarded door was opened');
});

for (const [name, p] of [['terraces', new V3(0, 0, 40)], ['walk', new V3(0, -7, -84)], ['crest', new V3(16, -7, -200)], ['nursery', new V3(38, -5, -243)], ['out', new V3(38, -7, -320)]] as const)
  test(`orchard: a saved game continues at "${name}"`, () => { finish('orchard', { jump: { name, p } }); });

test('orchard: fruit falls, floats or comes to rest, valves and the sun answer', () => {
  const w = newWorld(load('orchard'), 1, 3), fruit = w.things.filter((t) => t.id.startsWith('fruit')); assert.ok(fruit.length > 20);
  w.player.p.set(0, 2, 30); w.step(DT, noInput()); for (const t of fruit) w.hitThing(t, { mine: true, d: new V3(0, 0, -1), dmg: 1 } as any);
  for (let i = 0; i < 30 * 120; i++) { w.step(DT, noInput()); w.ev.length = 0; }
  for (const t of fruit) { assert.ok(t.p.y < -10 && t.p.y > -17, `${t.id} hangs at ${t.p.y.toFixed(1)}`); assert.equal(t.data.on, 'rest', `${t.id} is still moving at ${t.p.x.toFixed(1)}, ${t.p.y.toFixed(1)}, ${t.p.z.toFixed(1)}`); }
  const valve = w.thing('valveB'), rain = w.emitters.filter((e) => e.id === 'valveB'); assert.ok(rain.length && rain.every((e) => !e.on)); w.hitThing(valve, { mine: true, d: new V3(1, 0, 0), dmg: 1 } as any); for (let i = 0; i < 240; i++) w.step(DT, noInput()); assert.ok(rain.every((e) => e.on));
  const sun = w.sun.v; w.hitThing(w.thing('sun'), { mine: true, d: new V3(0, 0, -1), dmg: 1 } as any); for (let i = 0; i < 240; i++) w.step(DT, noInput()); assert.ok(w.sun.v < sun * 0.3); for (let i = 0; i < 12 * 120; i++) w.step(DT, noInput()); assert.ok(w.sun.v > 0.99);
});
