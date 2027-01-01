import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { AIR, ECHO, NEAREST } from '../src/audio/rooms';
import { SCENES } from '../src/scenes';
import { ENEMIES, SHOTS } from '../src/sim/config';

const list = (dir: string, pack: string) => JSON.parse(readFileSync(`${dir}/${pack}/${pack}.json`, 'utf8')) as string[];
/** machines whose own sounds are still being made: they stand in for a while (see pick() in audio.ts) */
const LATER = new Set(['finder', 'hum_finder', 'squeal', 'snatch']);
const names = new Set(list('assets/sounds', 'sfx').map((f) => f.split('.')[0]));

test('every folder names exactly the sounds that are in it', () => {
  for (const d of readdirSync('assets/sounds')) assert.deepEqual(list('assets/sounds', d).sort(), readdirSync('assets/sounds/' + d).filter((f) => f.endsWith('.ogg')).sort(), d);
});
test('every sound the game asks for is there', () => {
  const read = (f: string, r: RegExp) => [...readFileSync(f, 'utf8').matchAll(r)].map((m) => m[1]).filter((n) => !n.endsWith('_')), asked = [...read('src/audio/audio.ts', /(?:\bv|play|at|loop|has)\('(\w+)'/g), ...read('src/main.ts', /snd\.play\('(\w+)'/g)];
  assert.ok(asked.length > 25); for (const n of [...asked, 'cutter', 'gauss', 'hound', ...Object.keys(ENEMIES), ...Object.keys(SHOTS).filter((k) => k !== 'spark'), ...Object.keys(ENEMIES).flatMap((k) => ['hum_' + k]), 'warn_bellhop', ...['porter', 'head', 'gardener', 'bellhop', 'lifeguard', 'manager'].map((k) => 'hat_' + k), 'warn_lifeguard', 'warn_keys', 'warn_circle', 'warn_dash', 'warn_dark', 'hit_coin', 'hit_buoy', 'hit_key', 'hook_on', 'hook_off', 'duty_on', 'duty_off', 'lights_on', 'lights_off', 'ward', 'unward']) if (!LATER.has(n)) assert.ok(names.has(n), n);
});
test('every room has its noise and its echo', () => {
  for (const [k, r] of Object.entries(AIR)) { for (const n of Object.keys(r.air)) assert.ok(names.has('air_' + n) || names.has('air_' + NEAREST[n]), `${k}: air_${n}`); assert.ok(r.mood === 'none' || existsSync('assets/sounds/music-' + r.mood), k); }
  for (const e of Object.values(ECHO)) if (e.ir) assert.ok(names.has(e.ir), e.ir);
});
test('every sound of the sequences is there', () => {
  for (const s of SCENES.values()) for (const x of s.shots) for (const [, n] of x.sounds ?? []) { const k = n.replace(/\./g, '-'); assert.ok(names.has('cine_' + k) || names.has('loop_cine_' + k) || names.has(k), `${s.id}: ${n}`); }
});
test('every spoken line has its recording', () => {
  if (!existsSync('assets/voice')) return;
  for (const d of readdirSync('assets/voice')) { const l = JSON.parse(readFileSync(`assets/voice/${d}/voice-${d}.json`, 'utf8')) as Record<string, { secs: number; mouth: string }>; for (const [id, x] of Object.entries(l)) { assert.ok(existsSync(`assets/voice/${d}/${id}.ogg`), id); assert.ok(x.secs > 0.2 && Math.abs(x.mouth.length - x.secs * 20) < 3, id); } }
});
