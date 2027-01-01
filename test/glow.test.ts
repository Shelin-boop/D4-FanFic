// One pixel without a valid number must not reach the glow, which would spread it over most of the screen. The engine's shader text is changed for that,
// so this looks whether the places still exist after an update of the engine, and whether the cap is low enough.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { GLOW_G, GLOW_MAX, GLOW_W, TONE_G, TONE_W } from '../src/render/glow';
const E = 'node_modules/playcanvas/build/playcanvas/src/', read = (f: string) => readFileSync(E + f, 'utf8');
test('the engine still has the places in its shaders that are changed', () => {
  for (const [f, change] of [['extras/render-passes/wgsl/downsample-ps.js', GLOW_W], ['extras/render-passes/glsl/downsample-ps.js', GLOW_G], ['scene/shader-lib/wgsl/chunks/render-pass/frag/compose/compose.js', TONE_W], ['scene/shader-lib/glsl/chunks/render-pass/frag/compose/compose.js', TONE_G]] as const) { const s = read(f), n = change(s); assert.notEqual(n, s, f); assert.ok(n.length > s.length, f); }
  // the picture goes through this step before the glow starts
  assert.match(read('extras/render-passes/frame-pass-camera-frame.js'), /new RenderPassDownsample\(this\.device, sourceTexture, \{\s*boxFilter: true,\s*removeInvalid: true/);
});
test('the brightest picture still fits into half precision while the glow adds it up', () => { const f = readFileSync('src/render/gfx.ts', 'utf8'), levels = Number(/bloom\.blurLevel = (\d+)/.exec(f)?.[1]); assert.ok(4 * levels * GLOW_MAX < 65504, `${levels} levels`); });
