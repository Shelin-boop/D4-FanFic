import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAPTERS } from '../src/level/chapters';
import { finish } from './play';

process.env.TIMES = '0';
/** Rooms that can't be seen from the room of the ship are not drawn. So that room must be right in the very step in which the ship is put somewhere else. */
for (const { id } of CHAPTERS) test(`${id}: after a lost ship the room is right at once`, () => {
  let n = 0, at = 0;
  finish(id, { diff: 2, seed: 3, each: (w) => {
    if (n < 3 && w.player.alive && !w.drone && w.checkName && w.time > at + 7) { n++; at = w.time; w.backToCheck(); const z = w.zone; w.locate(); assert.equal(z, w.zone); }
  } });
  assert.ok(n > 0, 'never tried');
});
