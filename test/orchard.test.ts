import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quat, V3, clamp, sub } from '../src/core/math';
import { CREST, SHIRT, crestPieces, pieceAt, shirtPieces } from '../src/level/orchard-crest';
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

for (const [name, P, pieces] of [['bell', CREST, crestPieces()], ['shirt', SHIRT, shirtPieces()]] as const) test(`orchard: seen from the bench the pieces of the ${name} form one picture, from anywhere else they don't`, () => {
  const spread = (from: V3) => { let e = 0; for (const c of pieces) { const d = sub(c.p, from), z = d.dot(P.F); e = Math.max(e, Math.hypot(d.dot(P.R) / z / P.K - c.u, d.dot(P.U) / z / P.K - c.v)); } return e; };
  assert.ok(spread(P.eye) < 1e-9); for (const o of [[6, 0, 0], [0, 4, 0], [-5, 0, 3]]) assert.ok(spread(P.eye.clone().add(new V3(o[0], o[1], o[2]))) > 0.3);
  for (const c of pieces) assert.ok(pieceAt(P, P.eye, c.u, c.v, c.d).dist(c.p) < 1e-9);
});

test('orchard: the shirt opens the Laundry door, by itself after four minutes, and stays solved in a saved game', () => {
  const L = load('orchard'), start = (solved = 0) => { const w = newWorld(L, 0, 5); w.campaign.facts.shirt = solved; w.script.jump('nursery'); w.enemies.length = 0; w.player.p.set(38, -5, -243); return w; };
  const run = (w: World, s: number, hold?: () => void) => { for (let i = 0; i < s * 120; i++) { hold?.(); w.step(DT, noInput()); w.ev.length = 0; } }, shut = (w: World) => w.door('laundry').mode === 'locked';
  const w = start(); run(w, 5); assert.ok(shut(w), 'open without the picture'); const sit = () => { w.player.p.copy(SHIRT.eye); w.player.v.set(0, 0, 0); };
  run(w, 4, () => { sit(); w.player.q.copy(Quat.look(new V3(1, 0, 0))); }); assert.ok(shut(w), 'open while looking away');
  run(w, 5, () => { sit(); w.player.q.copy(SHIRT.q); }); assert.ok(!shut(w), 'still locked'); assert.equal(w.campaign.facts.shirt, 1);
  run(w, 5); const low = Math.min(...w.things.filter((t) => t.id.startsWith('shirt')).map((t) => t.p.x)); assert.ok(low > 44, 'the shirt hangs in the way');
  const again = start(1); run(again, 1); assert.ok(!shut(again), 'a saved game forgets the picture');
  const late = start(); run(late, 238); assert.ok(shut(late)); run(late, 8); assert.ok(!shut(late), 'no way out for somebody who does not see it');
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
  assert.ok(!w.campaign.doors.some((d) => ['walk', 'arbor', 'laundry'].includes(d.id)), 'a guarded door was opened'); assert.ok(w.campaign.facts['past.juice'], 'the chute is no way around the guards of the juice hall');
});

for (const [name, p] of [['terraces', new V3(0, 0, 40)], ['walk', new V3(0, -7, -84)], ['crest', new V3(16, -7, -200)], ['nursery', new V3(38, -5, -243)], ['out', new V3(38, -7, -320)]] as const)
  test(`orchard: a saved game continues at "${name}"`, () => { finish('orchard', { jump: { name, p } }); });

test('orchard: the jug: oranges lift the clapper, it stays with the ship in a saved game, and the bell needs it', () => {
  const L = load('orchard'), run = (w: World, s: number, hold?: () => void) => { for (let i = 0; i < s * 120; i++) { hold?.(); w.step(DT, noInput()); w.ev.length = 0; } }, clap = (w: World) => w.thing('crest12');
  const w = newWorld(L, 0, 5); w.script.jump('crest'); w.enemies.length = 0; const bench = () => { w.player.p.copy(CREST.eye); w.player.v.set(0, 0, 0); w.player.q.copy(CREST.q); };
  run(w, 5, bench); assert.equal(w.script.stage, 2, 'the bell rings without its clapper'); assert.equal(w.goalId, 'orchard.goal.clapper');
  const sit = () => { w.player.p.set(118, 9, -200); w.player.v.set(0, 0, 0); }; run(w, 1, sit); assert.equal(w.goalId, 'orchard.goal.juice'); assert.ok(clap(w).p.y < -17);
  // every orange that is knocked off ends in the press
  const all = w.things.filter((t) => t.id.startsWith('fruitJ')); assert.ok(all.length >= 30); for (const t of all.slice(0, 26)) w.hitThing(t, { mine: true, d: new V3(0, -1, 0), dmg: 1 } as any); run(w, 20, sit); assert.ok(clap(w).p.y > 1.5, `the clapper is at ${clap(w).p.y.toFixed(1)}`);
  run(w, 1, () => { w.player.p.set(106, 6, -200); w.player.v.set(0, 0, 0); }); assert.equal(w.campaign.facts.clapper, 1); run(w, 2, () => { w.player.p.set(106, 12, -190); w.player.v.set(0, 0, 0); }); assert.ok(clap(w).p.dist(w.player.p) < 9, 'it does not follow');
  const again = newWorld(L, 0, 5); again.campaign.facts.clapper = 1; again.script.jump('crest'); again.enemies.length = 0; run(again, 6, () => { again.player.p.copy(CREST.eye); again.player.v.set(0, 0, 0); again.player.q.copy(CREST.q); }); assert.equal(again.script.stage, 3, 'a saved game forgets the clapper');
  // nobody has to understand it: after two minutes the oranges fall by themselves
  const late = newWorld(L, 0, 5); late.script.jump('crest'); late.enemies.length = 0; run(late, 240, () => { late.player.p.set(118, 9, -200); late.player.v.set(0, 0, 0); }); assert.ok(clap(late).p.y > 1.5);
});

test('orchard: the gnomes turn around when nobody looks, and broken ones are missing', () => {
  const w = newWorld(load('orchard'), 0, 5), L = w.props.list.filter((p) => p.id?.startsWith('seat')); assert.ok(L.length > 20); w.script.jump('crest'); w.enemies.length = 0; w.campaign.facts.gnomes = 0;
  const look = (x: number, z: number, s: number) => { for (let i = 0; i < s * 120; i++) { w.player.p.set(106, 9, -166); w.player.v.set(0, 0, 0); w.player.q.copy(Quat.look(new V3(x, -0.3, z).norm())); w.step(DT, noInput()); w.ev.length = 0; } };
  const q = L.map((p) => p.q.clone()); look(0, 1, 1); assert.ok(L.every((p, i) => p.q.w === q[i].w), 'they move while somebody looks'); look(0, -1, 1); const f = L.filter((p) => p.q.rot(new V3(0, 0, 1)).dot(sub(w.player.p, p.p).norm()) > 0.5); assert.ok(f.length > 20, `${f.length} look at us`);
  for (const p of w.props.list.filter((p) => p.m === 'gnome' && !p.id).slice(0, 3)) w.script.broke(p); assert.equal(L.filter((p) => p.hidden).length, 3);
});

for (const k of [2, 3]) test(`orchard: can be finished in the ${['', '', 'night', 'rain'][k]}`, () => { let n = 0; finish('orchard', { diff: 1, each: (w) => { if (n < k && w.time > 2 + n * 2) { n++; w.hitThing(w.thing('sun'), { mine: true, d: new V3(0, 0, -1), dmg: 1 } as any); } } }); });

test('orchard: drawers of the seed library open, and what their labels say grows out of the floor', () => {
  const w = newWorld(load('orchard'), 1, 3), V = (x: number, y: number, z: number) => new V3(x, y, z), run = (s: number) => { for (let i = 0; i < s * 120; i++) w.step(DT, noInput()); }, seen = (m: string) => w.things.filter((t) => t.visible && t.model?.startsWith(m)); w.enemies.length = 0;
  w.player.p.copy(V(-53, 0, 4)); w.player.v.set(0, 0, 0); w.player.q.copy(Quat.look(V(0, 0.01, -1).norm())); w.locate(); run(0.1); assert.equal(seen('drawer').length, 0); const from = w.pickups.length;
  for (let k = 0; k < 6; k++) { const a = -0.9 + k * 0.33; w.player.q.copy(Quat.look(V(Math.sin(a), 0.02 * k, -Math.cos(a)).norm())); w.player.p.copy(V(-53, 0, 4)); w.step(DT, { ...noInput(), fire: true } as any); run(0.6); } // real shots, all the way through the rules
  assert.ok(seen('drawer').length >= 3, 'no drawer opened: ' + seen('drawer').length); run(5); const G = seen('grow-'); assert.ok(G.length >= 2, 'nothing grows'); for (const t of G) { assert.ok(Math.abs(t.p.y + 4) < 0.01 && t.scale > 1, `${t.model} ${t.scale}`); }
  w.hitThing(G[0], { mine: true, d: V(0, 0, -1), dmg: 1 } as any); assert.equal(G[0].visible, false); const d = seen('drawer')[0]; w.hitThing(d, { mine: true, d: V(0, 0, -1), dmg: 1 } as any); run(3); assert.equal(d.visible, false, 'the drawer stays open'); assert.ok(w.pickups.length >= from);
  w.player.p.copy(V(0, 0, 30)); w.locate(); run(6); assert.equal(seen('drawer').length + seen('grow-').length, 0, 'drawn although nobody can see it');
});

test('orchard: fruit falls, floats or comes to rest, valves and the sun answer', () => {
  const w = newWorld(load('orchard'), 1, 3), fruit = w.things.filter((t) => t.id.startsWith('fruit') && !t.id.startsWith('fruitJ')); assert.ok(fruit.length > 20);
  w.player.p.set(0, 2, 30); w.step(DT, noInput()); for (const t of fruit) w.hitThing(t, { mine: true, d: new V3(0, 0, -1), dmg: 1 } as any);
  for (let i = 0; i < 30 * 120; i++) { w.step(DT, noInput()); w.ev.length = 0; }
  for (const t of fruit) { assert.ok(t.p.y < -10 && t.p.y > -17, `${t.id} hangs at ${t.p.y.toFixed(1)}`); assert.equal(t.data.on, 'rest', `${t.id} is still moving at ${t.p.x.toFixed(1)}, ${t.p.y.toFixed(1)}, ${t.p.z.toFixed(1)}`); }
  const valve = w.thing('valveB'), rain = w.emitters.filter((e) => e.id === 'valveB'); assert.ok(rain.length && rain.every((e) => !e.on)); w.hitThing(valve, { mine: true, d: new V3(1, 0, 0), dmg: 1 } as any); for (let i = 0; i < 240; i++) w.step(DT, noInput()); assert.ok(rain.every((e) => e.on));
  // the sun is a switch: evening, night, rain, day, and everything works in every weather
  const shoot = () => { w.hitThing(w.thing('sun'), { mine: true, d: new V3(0, 0, -1), dmg: 1 } as any); for (let i = 0; i < 6 * 120; i++) { w.step(DT, noInput()); w.ev.length = 0; } return [w.sun.v, w.dim[1].v, w.lamp('paper0').on, w.emitters.some((e) => e.id === 'rain' && e.on)] as [number, number, boolean, boolean]; };
  w.player.p.set(0, 2, 30); const n = w.pickups.length, [a, b, c, d] = [shoot(), shoot(), shoot(), shoot()]; assert.ok(a[0] < 0.3 && a[2] && !a[3]); assert.ok(b[1] < 0.2 && b[2]); assert.ok(!c[2] && c[3]); assert.deepEqual(d, [1, 1, false, false]); assert.equal(w.pickups.length, n + 2, 'the moonflower keeps something');
});
