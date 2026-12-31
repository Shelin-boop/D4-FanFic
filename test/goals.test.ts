import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CHAPTERS } from '../src/level/chapters';
import { finish } from './play';

process.env.TIMES = '0'; // this file is not about the time per step
/** Every new goal plays a chime. A goal that comes back this many seconds after another one replaced it was never really gone. It may come back once or twice, when a fight is won quickly. A lost ship starts again at a checkpoint, there an older goal may come back. */
const SOON = 5;

for (const id of CHAPTERS.map((c) => c.id)) for (const diff of [0, 2]) test(`${id}: the goal never flips back and forth, difficulty ${diff}`, () => {
  const left = new Map<string, number>(), flips = new Map<string, number>(); let now = '', n = 0, lost = 0;
  finish(id, { diff, seed: 5 + diff, each: (w) => { if (w.stats.deaths !== lost) { lost = w.stats.deaths; left.clear(); now = ''; } for (const e of w.ev) if (e.t === 'goal') { n++; const t = left.get(e.id); if (t !== undefined && w.time - t < SOON) flips.set(`${now} > ${e.id}`, (flips.get(`${now} > ${e.id}`) ?? 0) + 1); if (now) left.set(now, w.time); now = e.id; } } });
  assert.ok(n > 0, 'no goal at all'); assert.deepEqual([...flips].filter(([, c]) => c > 2).map(([k, c]) => `${k}, ${c} times`), []);
});
