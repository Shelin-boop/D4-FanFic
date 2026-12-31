import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { v3 } from '../src/core/math';
import { decodeBake } from '../src/level/bakefile';
import type { ChapterId } from '../src/level/types';
import { applyScene } from '../src/scenes';
import { Campaign } from '../src/sim/campaign';
import { DIFFS, type Flight } from '../src/sim/config';
import { type Loaded, loadLevel, newWorld } from '../src/sim/create';
import { Pilot } from '../src/sim/pilot';
import type { World } from '../src/sim/world';

const DT = 1 / 120;
const had = new Map<ChapterId, Loaded>();
export const load = (id: ChapterId) => { let l = had.get(id); if (!l) had.set(id, (l = loadLevel(id))); return l; };
export const light = (id: ChapterId) => { const raw = gunzipSync(readFileSync(`assets/light/${id}.light.gz`)); return decodeBake(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer); };

/** What the page does with events that change the world: sequences run their steps, questions get an answer. */
export function settle(w: World) { for (let i = 0; i < w.ev.length; i++) { const e = w.ev[i]; if (e.t === 'scene') applyScene(e.id, w); } w.ev.length = 0; if (w.asking) w.answer(0); }

export interface Run { diff?: number; seed?: number; flight?: Flight; limit?: number; campaign?: Campaign; /** start at a checkpoint: jump(name), and the ship is set to p */ jump?: { name: string; p?: { x: number; y: number; z: number } }; each?: (w: World) => void }
/** The computer pilot plays the chapter to its end. Fails when it gets stuck. */
export function finish(id: ChapterId, o: Run = {}) {
  const w = newWorld(load(id), o.diff ?? 1, o.seed ?? 7, o.flight, o.campaign ?? new Campaign()), p = new Pilot(w), limit = o.limit ?? 900; let slow = 0, n = 0;
  if (o.jump) { w.script.jump(o.jump.name); if (o.jump.p) w.player.p.set(o.jump.p.x, o.jump.p.y, o.jump.p.z); w.saveCheck(); }
  while (!w.done && w.time < limit) { const input = p.steer(DT), t = performance.now(); w.step(DT, input); if (performance.now() - t > 6) slow++; n++; o.each?.(w); settle(w); assert.ok(Number.isFinite(w.player.p.x)); }
  assert.ok(w.done, `stuck in stage ${w.script.stage} at ${w.player.p.x.toFixed(0)}, ${w.player.p.y.toFixed(0)}, ${w.player.p.z.toFixed(0)}, goal ${w.goalId}`);
  // the clock only says something when no other test uses the processor: tools/test.mjs repeats these runs alone
  if (process.env.TIMES !== '0') assert.ok(slow / n < 0.002, `${slow} slow steps`);
  return w;
}

export function geometryTests(id: ChapterId) {
  test(`${id}: baked light belongs to this chapter`, (t) => {
    if (!existsSync(`assets/light/${id}.light.gz`)) return t.skip('no light yet: npm run bake ' + id);
    const { level, nav } = load(id), bake = light(id);
    assert.equal(bake.hash, level.b.hash(), `geometry changed: run npm run bake ${id}`); assert.equal(bake.probes.length / 27, nav.p.length);
  });
  test(`${id}: the way from start to exit is connected`, () => {
    const { level, nav, solid } = load(id); if (!level.exit) return;
    assert.ok(nav.path(nav.nearest(level.start.p, solid.bvh), nav.nearest(level.exit.c), 1.6, () => true));
  });
  test(`${id}: no holes to the outside`, () => {
    const { nav, solid } = load(id); let miss = 0, n = 0; const d = v3(), where: string[] = [];
    nav.p.forEach((p, i) => { if (i % 3) return; for (let k = 0; k < 40; k++) { const z = 1 - ((k + 0.5) / 40) * 2, a = k * 2.39996 + i, r = Math.sqrt(1 - z * z); d.set(r * Math.cos(a), z, r * Math.sin(a)); n++; if (!solid.bvh.cast(p, d, 3000)) { miss++; if (where.length < 4) where.push(`from ${p.x.toFixed(0)},${p.y.toFixed(0)},${p.z.toFixed(0)} towards ${d.x.toFixed(2)},${d.y.toFixed(2)},${d.z.toFixed(2)}`); } } });
    assert.ok(miss / n < 0.0002, `${miss} of ${n} rays left the chapter: ${where.join(' | ')}`);
  });
}

/** Everything a chapter has to pass. Chapters add their own checks after this. */
export function chapterTests(id: ChapterId, o: Run = {}) {
  geometryTests(id);
  for (const [i, d] of DIFFS.entries()) test(`${id}: can be finished, ${d.name}`, () => { finish(id, { ...o, diff: i }); });
}
