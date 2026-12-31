import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { AIR, ECHO, NEAREST } from '../src/audio/rooms';
import { ENEMIES, SHOTS } from '../src/sim/config';

const list = (dir: string, pack: string) => JSON.parse(readFileSync(`${dir}/${pack}/${pack}.json`, 'utf8')) as string[];
const names = new Set(list('assets/sounds', 'sfx').map((f) => f.split('.')[0]));

test('every folder names exactly the sounds that are in it', () => {
  for (const d of readdirSync('assets/sounds')) assert.deepEqual(list('assets/sounds', d).sort(), readdirSync('assets/sounds/' + d).filter((f) => f.endsWith('.ogg')).sort(), d);
});
test('every sound the game asks for is there', () => {
  const src = readFileSync('src/audio/audio.ts', 'utf8') + readFileSync('src/main.ts', 'utf8'), asked = [...src.matchAll(/(?:\bv|play|at|loop)\('(\w+)'/g)].map((m) => m[1]);
  assert.ok(asked.length > 25); for (const n of [...asked, 'cutter', 'gauss', 'hound', ...Object.keys(ENEMIES), ...Object.keys(SHOTS), 'loop_engine', 'loop_thrust', 'loop_rush', 'loop_jets']) assert.ok(names.has(n), n);
});
test('every room has its noise and its echo', () => {
  for (const [k, r] of Object.entries(AIR)) { for (const n of Object.keys(r.air)) assert.ok(names.has('air_' + n) || names.has('air_' + NEAREST[n]), `${k}: air_${n}`); assert.ok(existsSync('assets/sounds/music-' + r.mood), k); }
  for (const e of Object.values(ECHO)) if (e.ir && e.ir !== 'ir_dome') assert.ok(names.has(e.ir), e.ir);
});
test('every spoken line has its recording', () => {
  if (!existsSync('assets/voice')) return;
  for (const d of readdirSync('assets/voice')) { const l = JSON.parse(readFileSync(`assets/voice/${d}/voice-${d}.json`, 'utf8')) as Record<string, { secs: number; mouth: string }>; for (const [id, x] of Object.entries(l)) { assert.ok(existsSync(`assets/voice/${d}/${id}.ogg`), id); assert.ok(x.secs > 0.2 && Math.abs(x.mouth.length - x.secs * 20) < 3, id); } }
});
