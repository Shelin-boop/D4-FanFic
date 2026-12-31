import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../src/core/math';
import { SwitchboardScript, ST } from '../src/level/switchboard-script';
import { DISCS, DRUMS, DRUM_IN, DRUM_OUT, RINGS, RING_IN, RING_OUT, SOCKETS, STEPS, board, chain, solveBoard, solveChain } from '../src/level/switchboard-wires';
import { DIFFS, withSpeed } from '../src/sim/config';
import { newWorld } from '../src/sim/create';
import { noInput, type World } from '../src/sim/world';
import { chapterTests, finish, load } from './play';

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
