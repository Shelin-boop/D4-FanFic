import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../src/core/math';
import { BlackScript, LURES } from '../src/level/black-script';
import { loadLevel, newWorld } from '../src/sim/create';
import { Shot, noInput } from '../src/sim/world';
import { chapterTests } from './play';

// geometry, light, way to the exit and a complete run by the computer pilot on all difficulties
chapterTests('black');

test('black: every extra light is put out again, and the two at the gate come back to their post', () => {
  const data = loadLevel('black');
  for (const id of LURES) {
    const w = newWorld(data, 1, 7), s = w.script as BlackScript, hide = id.startsWith('deck') ? v3(16, -16, -176) : id === 'vend' ? v3(33, -24, -139) : id === 'slides' ? v3(-26, -17, -116) : v3(-33, -4.5, -38);
    s.jump(id.startsWith('deck') ? 'well' : id === 'work' ? 'pumps' : 'lab'); w.player.inv = 1e9;
    const run = (sec: number, end: () => boolean) => { for (let i = 0; i < sec * 120; i++) { w.step(1 / 120, noInput()); w.ev.length = 0; w.player.p.copy(hide); w.player.v.set(0, 0, 0); if (end()) return true; } return false; };
    run(2, () => false); s.hit(w.thing(id), { mine: true, p: w.thing(id).p } as Shot); assert.ok(w.lamp(id).on, id + ' is switched on by a shot');
    assert.ok(run(40, () => !w.lamp(id).on), id + ' is put out'); assert.ok(run(40, () => s.night.men.every((m) => m.mode === 'round')), id + ': everybody is back');
  }
});

test('black: four flywheels at full speed bring the light in the gallery back, three do not', () => {
  const w = newWorld(loadLevel('black'), 1, 7), s = w.script as BlackScript; s.jump('pumps'); w.player.inv = 1e9;
  const spin = (i: number) => { const t = w.thing('fly' + i); for (let k = 0; k < 4; k++) s.hit(t, { mine: true, p: t.p } as Shot); for (let k = 0; k < 1200; k++) { w.step(1 / 120, noInput()); w.ev.length = 0; } };
  for (const i of [2, 0, 3]) spin(i); assert.ok(!w.lamp('tube0').on); spin(1); assert.ok(w.lamp('tube0').on && w.dim[1].v > 1.7);
});
