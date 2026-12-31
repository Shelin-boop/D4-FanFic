// The automatic quality against a made-up graphics card: how fast does it get back to 60 pictures a second, and does it stay calm afterwards?
import test from 'node:test'; import assert from 'node:assert/strict';
import { Governor, LADDER } from '../src/render/governor';
/** full: milliseconds for one picture at full quality. Returns what happens in two minutes at 120 Hz in 4K. */
function run(full: number, tells = true, hz = 120, spike?: (t: number) => number) {
  const g: any = { q: {}, canvas: { width: 3840, height: 2160 }, apply() {} }, gov = new Governor(g); gov.detect(Array.from({ length: 45 }, () => 1000 / hz)); gov.goal(0); gov.set(0); gov.wait = 8 as any;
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
