// The automatic quality against a made-up graphics card: how fast does it get back to 60 pictures a second, and does it stay calm afterwards?
import test from 'node:test'; import assert from 'node:assert/strict';
import { Governor, LADDER } from '../src/render/governor';
/** full: milliseconds for one picture at full quality. Returns what happens in two minutes at 120 Hz in 4K. */
function run(full: number, tells = true, hz = 120, spike?: (t: number) => number) {
  const g: any = { q: {}, canvas: { width: 3840, height: 2160 }, apply() {} }, gov = new Governor(g); gov.detect(Array.from({ length: 45 }, () => 1000 / hz)); gov.goal(0); gov.set(0);
  const cost = (l: number, t: number) => { const q = LADDER[l], fx = (q.cast * 0.06 + q.shafts * 0.008 + q.mirror * 0.16 + (q.ao ? 0.15 : 0)), all = 0.12 + 0.192 + 0.08 + 0.15; return full * (spike?.(t) ?? 1) * (0.1 + 0.9 * q.scale ** 2) * ((1 + fx) / (1 + all)); };
  const tick = 1000 / hz; let t = 0, done = 0, shown = 0, slowUntil = 0, changes = 0, last = 0; const second: number[] = [];
  while (t < 120000) {
    const c = cost(gov.level, t); done = Math.max(done, shown) + c; const next = Math.max(shown + tick, Math.ceil(done / tick - 1e-6) * tick), ms = next - shown; if (done < next - tick) done = next - tick; shown = next; t = next;
    gov.frame(ms, 2, tells ? c : 0); if (gov.level !== last) { changes++; last = gov.level; }
    second.push(ms); let s = 0; for (const x of second) s += x; while (s > 1000) s -= second.shift()!; if (s > 900 && second.length < 58 * (s / 1000)) slowUntil = t;
  }
  return { full, slow: +(slowUntil / 1000).toFixed(1), level: gov.level, fps: Math.round(second.length), changes };
}
test('automatic quality gets back above 60 pictures a second and settles', () => {
  for (const tells of [true, false]) for (const full of [5, 9, 12, 16, 22, 30, 45]) { const r = run(full, tells); console.log(`${full} ms at full quality, ${tells ? 'time of the card known' : 'not known'}: below 60 for ${r.slow} s, then step ${r.level}, ${r.fps} fps, ${r.changes} changes`);
    assert.ok(r.slow < 6, `${full} ms: too slow for ${r.slow} s`); assert.ok(r.fps >= 60, `${full} ms ends at ${r.fps} fps`); assert.ok(r.changes <= 9, `${full} ms: ${r.changes} changes`); }
});
test('a fight that needs twice the time does not leave the picture coarse for good', () => { const r = run(6, true, 120, (t) => (t > 20000 && t < 35000 ? 2.6 : 1)); console.log(JSON.stringify(r)); assert.ok(r.level <= 1, `still at step ${r.level}`); });

/** cpu: milliseconds of the processor for one picture with everything. Shadows are two thirds of its work, the rest depends on how many small things there are. */
function busy(cpu: number, quiet = 1e9) {
  const g: any = { q: {}, canvas: { width: 3840, height: 2160 }, apply() {} }, gov = new Governor(g); gov.detect(Array.from({ length: 45 }, () => 1000 / 120)); gov.goal(0); gov.set(0);
  const tick = 1000 / 120; let t = 0, changes = 0, was = ''; const last: number[] = [];
  while (t < 120000) { const q = g.q, work = (t > quiet ? 0.3 : 1) * cpu * (0.25 + 0.2 * q.cast + 0.35 * q.particles), ms = Math.max(1, Math.ceil(work / tick - 1e-6)) * tick; t += ms; gov.frame(ms, work, 2.5); const s = gov.level + '/' + gov.lean; if (s !== was) { was = s; changes++; } last.push(ms); if (last.length > 240) last.shift(); }
  return { cpu, level: gov.level, lean: gov.lean, fps: Math.round(1000 / (last.reduce((a, b) => a + b, 0) / last.length)), changes };
}
test('a processor that is too slow gets less to do, without a coarser picture', () => {
  for (const cpu of [5, 12, 18, 24]) { const r = busy(cpu); console.log(JSON.stringify(r)); assert.ok(r.fps >= 60, `${cpu} ms: ${r.fps} fps`); assert.ok(r.level <= 2, 'the picture got coarser for nothing'); assert.ok(r.changes <= 12, `${r.changes} changes`); }
  const r = busy(18, 50000); console.log(JSON.stringify(r)); assert.ok(r.lean === 0 && r.level === 0, 'everything comes back when it is calm again');
});
