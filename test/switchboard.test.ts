import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Quat, v3 } from '../src/core/math';
import { AROUND, CALLS, SwitchboardScript, ST } from '../src/level/switchboard-script';
import { GRAND, INN, STEP, Staircase } from '../src/level/switchboard-stairs';
import { WALL, page } from '../src/level/switchboard-log';
import { DISCS, DRUMS, DRUM_IN, DRUM_OUT, LINES, RINGS, RING_IN, RING_OUT, SOCKETS, STEPS, board, chain, deadEnds, solveBoard, solveChain } from '../src/level/switchboard-wires';
import { beat } from '../src/story';
import { DIFFS, withSpeed } from '../src/sim/config';
import { newWorld } from '../src/sim/create';
import { noInput, type World } from '../src/sim/world';
import { Pilot } from '../src/sim/pilot';
import { chapterTests, finish, load, settle } from './play';

const ID = 'switchboard', DT = 1 / 120;
chapterTests(ID);
test('switchboard: 412 sockets on the board, one for every door', () => assert.equal(SOCKETS.length, 412));

test('switchboard: no puzzle is solved at the start, and every position can still be solved', () => {
  const start = (l: { start: number }[]) => l.map((r) => r.start), all = (n: number) => Array.from({ length: STEPS ** n }, (_, i) => Array.from({ length: n }, (_, k) => Math.floor(i / STEPS ** k) % STEPS));
  for (const [l, a, b] of [[RINGS, RING_IN, RING_OUT], [DRUMS, DRUM_IN, DRUM_OUT]] as const) {
    assert.equal(chain(l, start(l), a, b).ok, false); let hits = 0;
    for (const t of all(l.length)) { if (chain(l, t, a, b).ok) hits++; } assert.ok(hits > 0 && hits / STEPS ** l.length < 0.05, 'too easy to hit by accident: ' + hits);
    for (const t of all(l.length).filter((_, i) => i % 7 === 0)) assert.ok(chain(l, solveChain(l, t, a, b), a, b).ok);
  }
  const s = Object.fromEntries(DISCS.map((d) => [d.id, d.start])); assert.equal(board(s, true, true).ok, false); let hits = 0;
  for (const t of all(DISCS.length)) { const r = Object.fromEntries(DISCS.map((d, i) => [d.id, t[i]])); if (board(r, true, true).ok) hits++; else assert.ok(board(solveBoard(r), true, true).ok); }
  assert.ok(hits > 0 && hits / STEPS ** DISCS.length < 0.05, 'too easy to hit by accident: ' + hits); assert.equal(board(solveBoard(s), true, false).ok, false, 'needs both power rooms');
});

test('switchboard: the third hint solves a puzzle for a player who only looks', () => {
  const w = newWorld(load(ID), 1), s = w.script as SwitchboardScript; w.script.jump('hall'); for (const e of w.enemies) e.hp = 0; w.enemies.length = 0;
  for (const [p, at] of [['battery', v3(-54, -8, 14)], ['long', v3(70, 3, -14)], ['board', v3(0, 3, -22)]] as const) {
    w.player.p.copy(at); for (let i = 0; i < 330 / DT && !s.ok[p]; i++) { w.enemies.length = 0; w.player.p.copy(at); w.player.v.set(0, 0, 0); w.step(DT, noInput()); w.ev.length = 0; } assert.ok(s.ok[p], p + ' not solved by the third hint');
  }
  assert.equal(s.stage, ST.night);
});

test('switchboard: can be continued from every checkpoint', () => {
  const at = new Map<string, { x: number; y: number; z: number }>(); const note = (w: World) => { for (const e of w.ev) if (e.t === 'check') at.set(e.name, { ...w.check.p }); };
  finish(ID, { each: note }); assert.ok(at.size >= 10, [...at.keys()].join()); for (const [name, p] of at) finish(ID, { diff: 2, jump: { name, p } });
});

test('switchboard: the water waits for slow ships, and fast ones do not lose it', () => {
  for (const [speed, boost] of [[10, 20], [40, 80]]) { const w = finish(ID, { diff: 1, flight: withSpeed(speed, boost), jump: { name: 'breach', p: v3(0, -11, -62) } }); assert.ok(w.stats.deaths === 0, `${w.stats.deaths} ships lost at ${speed} m/s`); }
});

test('switchboard: someone who does nothing drowns, comes back above the water and can go on', () => {
  const w = newWorld(load(ID), 3); w.script.jump('breach'); w.player.p.set(0, -11, -62); w.saveCheck(); let low = 0;
  for (let i = 0; i < 60 / DT; i++) { w.step(DT, noInput()); w.ev.length = 0; if (w.player.alive) low = Math.max(low, w.depth(w.player.p)); }
  assert.ok(low < 8, 'far below the water: ' + low); assert.ok(w.script.stage === ST.climb && DIFFS.length === 4);
});

test('switchboard: tags and workshop can be reached, lamps and furniture stay inside the budget', () => {
  const { level: L, solid, nav } = load(ID); assert.equal(L.tags!.length, 11); assert.ok(solid.bvh.clearance(L.workshop!.p, 5) >= 3.2);
  for (const [i, t] of L.tags!.entries()) { assert.ok(solid.bvh.clearance(t, 3) >= 1.45, 'tag ' + i + ' is too close to a wall'); const n = nav.p[nav.nearest(t, solid.bvh)]; assert.ok(n.dist(t) < 6 && solid.bvh.clear(n, t), 'tag ' + i + ' cannot be reached'); }
  for (const l of L.lamps!) assert.ok(solid.bvh.clearance(l.p, 1) > 0.05, 'lamp in a wall: ' + l.id);
  assert.ok(L.b.triMat.length <= 150000 && L.props!.length <= 1500); for (const d of L.doors!) assert.ok(d.name && d.name.length > 5);
});

test('switchboard: the current that goes nowhere sparks where the cable ends', () => {
  const t: Record<string, number> = Object.fromEntries([...RINGS, ...DRUMS, ...DISCS].map((r) => [r.id, r.start]));
  for (const p of ['battery', 'long', 'board'] as const) { const l = deadEnds(p, t, true, true); assert.ok(l.length > 0 && l.every((e) => Number.isFinite(e.p.x)), p); }
  Object.assign(t, solveBoard(t)); assert.equal(deadEnds('board', t, true, true).length, 0);
});

test('switchboard: the wall shows the doors of this player, and first what stood there before', () => {
  const w = newWorld(load(ID), 1); w.campaign.doors.push({ chapter: 'baths', id: 'x', name: 'Baths, main hall', time: 3725, clock: 0 }, { chapter: 'switchboard', id: 'y', name: 'Telephone exchange, main door', time: 5000, clock: 0 });
  const a = page(w, 'doors'), b = page(w, 'first'); for (const l of [...a, ...b]) assert.ok(l.length <= WALL.cols, l); assert.equal(a.length, WALL.rows);
  const f = a.slice(1).filter((l) => l.trim()); assert.equal(f.length, 2); assert.ok(f[0].startsWith('01:02:05  BATHS, MAIN HALL') && f[1].includes('TELEPHONE EXCHANGE, MAIN DOOR')); assert.ok(b[1].startsWith('DAY 1') && b[2].includes('63 GUESTS'));
  // whatever the length of the list: only real doors, in order, the newest 15, and something to read where the sequence looks
  for (let n = 1; n <= 40; n++) {
    w.campaign.doors.length = 0; for (let i = 1; i <= n; i++) w.campaign.doors.push({ chapter: 'baths', id: 'd' + i, name: `Door ${i}.`, time: i * 60, clock: 0 });
    const l = page(w, 'doors'), on = l.map((t, i) => [t, i] as const).filter(([t, i]) => i && t.trim()); assert.equal(l.length, WALL.rows); assert.deepEqual(on.map(([t]) => Number(/DOOR (\d+)\./.exec(t)![1])), Array.from({ length: Math.min(n, 15) }, (_, i) => Math.max(0, n - 15) + i + 1)); assert.ok(on.some(([, i]) => i === 11), `${n} doors, nothing in row 11`);
  }
});

test('switchboard: a ship that is lost in front of an opening bulkhead can still finish', () => {
  // 1: the door is open, the ship has not passed yet
  for (let i = 0; i < 3; i++) for (const at of [0.001, 0.15, 0.6, 0.99]) {
    const w = newWorld(load(ID), 1, 5); w.script.jump(['riser', 'floor', 'stairs'][i]); const b = w.door('bulk' + i), p = new Pilot(w); w.player.p.copy(w.player.p.clone().set(b.c.x, b.c.y, b.c.z)).addS(b.q.fwd(), -14); w.check.p.copy(w.player.p); w.check.q.copy(b.q);
    let lost = 0; for (let n = 0; n < 120 * 90 && !w.done; n++) { w.step(DT, p.steer(DT)); if (!lost && (at < 0.01 ? (w.script as any).fired.has('bulk' + i + 'o') : b.open > at)) { lost = w.time; w.player.inv = 0; w.player.shield = 0; w.hurt(500, v3(0, 1, 0), true); assert.ok(!w.player.alive); } settle(w); }
    assert.ok(lost > 0, 'bulkhead ' + i + ' never opened'); assert.ok(w.done, `stuck behind bulkhead ${i} at ${w.player.p.x.toFixed(0)}, ${w.player.p.y.toFixed(0)}, ${w.player.p.z.toFixed(0)}`);
  }
});

test('switchboard: calls on the board come once, never in a fight, and nothing waits for them', () => {
  const voice = JSON.parse(readFileSync('assets/voice/switchboard/voice-switchboard.json', 'utf8')); for (const id of [...CALLS, ...Object.values(AROUND)]) { assert.ok(beat(id!).length, 'no text: ' + id); for (const k of beat(id!)) assert.ok(voice[k], 'no recording: ' + k); }
  assert.equal(new Set(CALLS).size, CALLS.length); assert.ok(CALLS.length <= LINES.length);
  const w = newWorld(load(ID), 1, 5), said: string[] = []; w.script.jump('log'); w.enemies.length = 0; w.lost.done = true; /* nobody steals the boxes that are counted here */ w.player.p.set(0, 0, -25); w.player.q.copy(Quat.look(v3(0, 0, -1))); w.talking = false; let talk = 0, drops = 0; /* counted when they fall: the ship may catch one of them */ const drop = w.drop.bind(w); w.drop = (...a) => { drops++; drop(...a); }; const op = () => (w.script as any).op;
  const run = (secs: number, answer: boolean) => { for (let n = 0; n < secs * 120; n++) { w.player.v.set(0, 0, 0); w.player.p.set(0, 0, -25); w.step(DT, noInput()); for (const e of w.ev) if (e.t === 'say') { said.push(e.id); talk = 4; } settle(w); w.talking = (talk -= DT) > 0; if (answer && op().state === 'ring' && op().t > 0.5) { const t = w.thing('line' + op().line); assert.ok(w.bvh.clear(w.player.p, v3(t.p.x, t.p.y, t.p.z + 0.6)), 'lamp ' + op().line + ' is hidden'); w.script.hit(t, { mine: true, kind: 'cutter', dmg: 1, p: t.p } as any); } } };
  // nobody has to answer, and one lamp keeps blinking
  run(20, false); assert.equal(op().state, 'ring'); assert.equal(op().n, 0);
  // a machine that fights: dark and silent
  w.enemies = [{ hp: 1, mode: 'fight', p: v3(0, 30, 40) } as any]; for (let n = 0; n < 400; n++) (w.script as any).operator(DT); assert.ok(!w.ev.some((e) => e.t === 'use')); assert.ok([...LINES.keys()].every((i) => w.thing('line' + i).glow < 0.1)); w.enemies = [];
  run(CALLS.length * 12, true);
  assert.deepEqual(said.filter((x) => CALLS.includes(x)), CALLS); assert.equal(drops, 2); run(20, true); assert.equal(said.filter((x) => CALLS.includes(x)).length, CALLS.length); assert.equal(drops, 2);
  // the door log does not wait for small talk
  const u = newWorld(load(ID), 1, 5); u.script.jump('log'); u.enemies.length = 0; u.talking = true; (u.script as any).op.chat = 1e9; u.player.p.set(0, -13, -62); let scene = -1; for (let n = 0; n < 240 && scene < 0; n++) { u.step(DT, noInput()); if (u.ev.some((e) => e.t === 'scene')) scene = n; settle(u); } assert.ok(scene >= 0 && scene < 60, 'scene after ' + scene);
});

test('switchboard: one telephone is hit, the others ring, and then it is quiet again', () => {
  const w = newWorld(load(ID), 1, 5); w.talking = false; w.player.p.set(44, -13, 21); w.enemies = []; const f = w.props.get('call20')!; let rings = 0, last = 0;
  w.props.hit(f, 2, v3(0, 0, 1), 1); for (let n = 0; n < 120 * 12; n++) { w.player.v.set(0, 0, 0); w.step(DT, noInput()); for (const e of w.ev) if (e.t === 'use' && e.what === 'phone') { rings++; last = w.time; } settle(w); w.talking = false; }
  assert.ok(rings > 15 && rings <= 26, rings + ' rings'); assert.ok(last < 7, 'last ring after ' + last);
});

test('switchboard: the furniture of the staircase comes up with the water and is never in the way', () => {
  const L = load(ID).level, end = L.paths!.wellIn.at(L.paths!.wellIn.len).p; assert.ok(end.dist(INN.at(INN.len).p) < 0.01 && Math.abs(end.y + 6 - STEP.y0) < 0.01, 'rooms and staircase have different numbers');
  const w = newWorld(load(ID), 1), s = w.script as any, st = s.stairs as any; s.jump('stairs'); s.flood = () => {}; const a = w.water('flood'), at = v3(70, 150, 84), up = () => st.list.filter((f: any) => f.up && !f.p.gone);
  const stay = (y: number, ship: number, t: number) => { for (let i = 0; i < t / DT; i++) { a.y = a.to = y; w.player.p.set(70, ship, 84); w.player.v.set(0, 0, 0); w.step(DT, noInput()); w.ev.length = 0; } };
  stay(100, 152, 0.5); assert.equal(up().length, 0, 'nothing moves before the water is there'); assert.ok(w.lamp('stairs1').on && w.thing('grand0').glow > 0.5); const shield = w.player.shield;
  for (let y = 141; y < 190; y += 12 * DT) stay(y, y + 9, DT); stay(190, 199, 3); assert.ok(up().length > 30, 'afloat: ' + up().length);
  for (const f of up()) { const c = f.p.c; assert.ok(Math.abs(c.y - 190) < 1, f.p.m + ' is not on the water: ' + (c.y - 190)); assert.ok(Math.hypot(c.x - 70, c.z - 84) < 9.6, f.p.m + ' is in the stairs'); }
  assert.ok(!w.lamp('stairs1').on && w.thing('grand0').glow === 0 && w.lamp('stairs3').on, 'lamps go out one after the other'); assert.equal(w.player.shield, shield);
  // in the middle of it all: the things make room, the ship stays where it is
  w.player.p.set(70, 190.4, 84); w.player.v.set(0, 0, 0); const from = w.player.p.clone(); for (let i = 0; i < 3 / DT; i++) { a.y = a.to = 190; const b = w.player.p.clone(); w.step(DT, noInput()); w.ev.length = 0; if (i === 0) at.copy(b); w.player.shield = shield; w.player.push.set(0, 0, 0); assert.ok(w.player.p.y > from.y - 0.6, 'pushed down'); }
  // a new try starts with the water far below, and it costs nothing anywhere else
  stay(150, 165, 2); for (const f of up()) assert.ok(Math.abs(f.p.c.y - 150) < 1.2); assert.ok(w.lamp('stairs1').on); w.player.p.set(0, -10, 0); for (let i = 0; i < 1 / DT; i++) { w.step(DT, noInput()); w.ev.length = 0; } assert.equal(w.props.awake.filter((p) => p.id?.startsWith('afloat')).length, 0);
});

test('switchboard: a chandelier gives way to the ship, and falls after enough shots', () => {
  const w = newWorld(load(ID), 2), s = w.script as any; s.jump('stairs'); s.flood = () => {}; w.water('flood').y = w.water('flood').to = 100; const g = GRAND[1], hang = w.thing('ghit1');
  for (let i = 0; i < 1.5 / DT; i++) { w.player.p.set(g.x + 1.5, g.y - 4.4, g.z); w.player.v.set(0, 0, 0); w.player.inv = 1; w.step(DT, noInput()); w.ev.length = 0; } assert.ok(hang.p.x < g.x - 0.3, 'it does not move: ' + (hang.p.x - g.x));
  for (let i = 0; i < 12; i++) (s.stairs as Staircase).hit(hang, 20, v3(1, 0, 0)); w.player.p.set(70, 210, 84); for (let i = 0; i < 4 / DT; i++) { w.player.p.set(70, 210, 84); w.step(DT, noInput()); w.ev.length = 0; } assert.ok(!w.thing('grand1').visible && !w.lamp('stairs2').on && w.thing('grand0').visible);
});
