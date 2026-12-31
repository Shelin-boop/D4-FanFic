import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rng, v3 } from '../src/core/math';
import type { ChapterId } from '../src/level/types';
import { applyScene } from '../src/scenes';
import { Campaign } from '../src/sim/campaign';
import { newWorld } from '../src/sim/create';
import { Pilot } from '../src/sim/pilot';
import { load, settle } from './play';

const DT = 1 / 120;
/** Loses the ship at random moments, again and again. After every restart the chapter must still have an end. */
export function deaths(id: ChapterId, seeds = [1, 2, 3, 4, 5, 6]) {
  test(`${id}: losing the ship at any moment never leads to a dead end`, () => {
    const bad: string[] = []; let all = 0;
    for (const seed of seeds) {
      const w = newWorld(load(id), 1, seed, undefined, new Campaign()), rng = new Rng(seed * 77), at: string[] = []; applyScene(id + '.intro', w);
      const p = new Pilot(w); let next = rng.range(3, 12), lost = 0, end = 900;
      while (!w.done && w.time < end) {
        w.step(DT, p.steer(DT)); settle(w); if (w.player.alive && !w.drone) next -= DT;
        if (next < 0 && lost < 14) { w.player.inv = 0; w.hurt(9999, v3(1, 0, 0)); if (!w.player.alive) { lost++; at.push(`${w.script.stage}@${w.player.p.x.toFixed(0)},${w.player.p.y.toFixed(0)},${w.player.p.z.toFixed(0)}`); next = rng.range(lost % 3 ? 5 : 14, lost % 3 ? 16 : 40); end = w.time + 600; } }
      }
      all += lost; if (!w.done) bad.push(`seed ${seed}: stuck in stage ${w.script.stage}, goal ${w.goalId}, ship at ${w.player.p.x.toFixed(0)}, ${w.player.p.y.toFixed(0)}, ${w.player.p.z.toFixed(0)}, last losses ${at.slice(-3).join(' ')}`);
    }
    assert.deepEqual(bad, []); console.log(`${id}: ${all} ships lost, every chapter finished`);
  });
}
