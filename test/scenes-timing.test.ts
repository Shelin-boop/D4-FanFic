import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAPTERS } from '../src/level/chapters';
import { DT, advance } from '../src/sim/advance';
import { Campaign } from '../src/sim/campaign';
import { newWorld } from '../src/sim/create';
import { Pilot } from '../src/sim/pilot';
import type { World } from '../src/sim/world';
import { load, settle } from './play';

/** What a sequence finds when it starts: a picture at 120, 60 or 30 per second must not make a difference. */
const state = (w: World) => ({ goal: w.goalId, stage: w.script.stage, things: w.things.map((t) => `${t.id} ${t.visible} ${JSON.stringify(t.data)}`).join('; '), lamps: w.lamps.map((l) => (l.on ? 1 : 0)).join(''), done: w.done });

for (const id of CHAPTERS.map((c) => c.id)) test(`${id}: nothing goes on behind a sequence, at 1, 2 and 4 steps per picture`, () => {
  for (const n of [1, 2, 4]) {
    const w = newWorld(load(id), 1, 7, undefined, new Campaign()), p = new Pilot(w); let asked = 0, before = '';
    // the script speaks last in a step, so the state right after the step that asks is the state the sequence has to find
    const step = w.step.bind(w); w.step = (dt, i) => { assert.ok(!w.ev.some((e) => e.t === 'scene'), `${id}: a step after the script asked for a sequence`); step(dt, i); if (w.ev.some((e) => e.t === 'scene')) { asked++; before = JSON.stringify(state(w)); } };
    let left = 0; while (!w.done && w.time < 900) { left = advance(w, left + n * DT + 1e-9, () => p.steer(DT)); if (before) { assert.equal(JSON.stringify(state(w)), before); assert.equal(left, 0); before = ''; } settle(w); }
    assert.ok(w.done, 'stuck'); if (id === 'black') assert.ok(asked > 0, 'the farewell never came');
  }
});
