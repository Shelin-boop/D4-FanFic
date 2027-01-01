import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../src/core/math';
import { CAROUSELS, countText, type Carousel, type Stand } from '../src/level/arrivals-carousel';
import { newWorld } from '../src/sim/create';
import type { Prop } from '../src/sim/props';
import { noInput, type World } from '../src/sim/world';
import { load } from './play';

const data = load('arrivals'), DT = 1 / 120, of = (w: World) => (w.script as unknown as { carousels: Carousel[] }).carousels;
const run = (w: World, secs: number, each = () => {}) => { for (let t = 0; t < secs; t += DT) { w.player.p.set(0, -24, -258); w.player.v.set(0, 0, 0); w.player.inv = 1; w.step(DT, noInput()); each(); } };
const shoot = (w: World, i: number) => { const c = CAROUSELS[i], from = v3(c.x + 1, c.y + 7.5, c.z + 8), to = v3(c.x, c.y + 4.9, c.z); w.fire('cutter', from, to.sub(from).norm(), true); };

test('baggage carousels: shots start, overdo and stop them', () => {
  for (const i of [0, 1]) {
    const w = newWorld(data, 1, 3 + i), C = of(w)[i], rest = of(w)[1 - i]; run(w, 1); const n = w.pickups.length;
    const stand = w.props.list.filter((p) => Math.abs(p.p.x) < 6.3 && p.p.z < -283.5 && p.p.z > -292.5 && p.p.y < -42).map((p) => ({ p, at: p.p.clone() })); assert.ok(stand.length >= 63);
    shoot(w, i); run(w, 5); assert.equal(C.mode, 1); assert.ok(C.turn > 0.8 && C.riders.length >= 14, `${C.riders.length} pieces go around`); assert.equal(rest.w, 0);
    for (const r of C.riders) assert.ok(Math.abs(r.p.p.y - CAROUSELS[i].y - 1.75) < 0.4 && !r.p.broken);
    shoot(w, i); run(w, 9); assert.ok(C.lost >= 14, `${C.lost} pieces have flown off`); assert.ok(w.pickups.length >= n + 2, 'the full ones have burst');
    run(w, 9); assert.equal(C.mode, 0); assert.equal(C.w, 0); assert.ok(w.props.list.every((p) => !p.held));
    for (const s of stand) assert.ok(!s.p.gone && s.p.p.dist(s.at) < 0.02, 'the sixty-three stay where they are');
    shoot(w, i); run(w, 3); shoot(w, i); run(w, 1); shoot(w, i); run(w, 1); assert.equal(C.mode, 0, 'the third hit stops it');
  }
});
test('baggage carousels: steady fire on the button counts once, and what stops lies still', () => {
  const w = newWorld(data, 2, 5), C = of(w)[0]; for (let k = 0; k < 12; k++) { shoot(w, 0); run(w, 0.2); } assert.equal(C.mode, 1); run(w, 2); C.push(); run(w, 0.6); C.push(); assert.equal(C.mode, 0); run(w, 5); assert.equal(C.riders.length, 0); assert.ok(w.props.awake.length < 4);
});
test('baggage carousels: a suitcase in the air knocks a machine about', () => {
  let struck = 0; for (let seed = 1; seed < 6; seed++) { const w = newWorld(data, 1, seed), C = of(w)[0]; w.spawnGroup('hall'); run(w, 0.5); C.push(); run(w, 1); C.push(); run(w, 9, () => { w.enemies.forEach((e, k) => { const a = (k / w.enemies.length) * 6.28; e.hp = Math.max(e.hp, 60); e.p.set(CAROUSELS[0].x + Math.sin(a) * 10.5, CAROUSELS[0].y + 2.6, CAROUSELS[0].z + Math.cos(a) * 10.5); }); }); struck += C.struck; }
  assert.ok(struck > 5, `${struck} hits`);
});
test('the board in front of the sixty-three counts along', () => {
  const w = newWorld(data, 1, 4), s = w.screens.pieces, st = (w.script as unknown as { pieces: Stand }).pieces; run(w, 0.1); assert.equal(st.all, 63); assert.equal(s.lines[0].trim(), '63 PIECES. NONE MISSING');
  const bags = (st as unknown as { bags: Prop[] }).bags; w.props.smash(bags[0], v3()); run(w, 1); assert.equal(s.lines[0].trim(), '62 PIECES. ONE MISSING');
  for (const p of bags.slice(1, 23)) w.props.smash(p, v3()); run(w, 1); assert.equal(s.lines[0].trim(), '40 PIECES. 23 MISSING'); for (let n = 0; n < 64; n++) assert.equal(countText(n).length, 27);
});
