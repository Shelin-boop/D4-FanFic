import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { ENEMIES, SHOTS } from '../src/sim/config';

const files = readdirSync('assets/sounds'), names = new Set(files.map((f) => f.split('.')[0]));
/** Length of an Ogg Opus file in samples: position of the last page minus the lead-in of the encoder. */
const length = (file: string) => { const b = readFileSync('assets/sounds/' + file); return Number(b.readBigInt64LE(b.lastIndexOf('OggS') + 6)) - b.readUInt16LE(b.indexOf('OpusHead') + 10); };

test('every sound the game asks for is there', () => {
  const src = readFileSync('src/audio/audio.ts', 'utf8') + readFileSync('src/main.ts', 'utf8'), asked = [...src.matchAll(/(?:\bv|play|at|loop)\('(\w+)'/g)].map((m) => m[1]);
  assert.ok(asked.length > 25); for (const n of [...asked, 'cutter', 'gauss', 'hound', ...Object.keys(ENEMIES), ...Object.keys(SHOTS), 'loop_engine', 'loop_thrust', 'loop_vent', 'loop_wind', 'loop_ice']) assert.ok(names.has(n), n);
});
test('the three pieces of music stay in step', () => {
  for (const n of ['mus_calm', 'mus_fight', 'mus_dark']) assert.ok(Math.abs(length(n + '.0.ogg') / 48000 - (0.1 + (16 * 4 * 60) / 116 + 0.3)) < 0.002, n);
});
