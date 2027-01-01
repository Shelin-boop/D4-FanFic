import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ASKS, GOALS, LINES, beat } from '../src/story';
import { Speech } from '../src/story/speech';
import { CHAPTERS } from '../src/level/chapters';

test('every text a script asks for exists', () => {
  const missing: string[] = [];
  for (const c of CHAPTERS) {
    const s = readFileSync(`src/level/${c.id}-script.ts`, 'utf8');
    for (const m of s.matchAll(/\.say\(([^;]*?)\)/g)) for (const q of m[1].matchAll(/'([a-z]+\.[\w.]+)'/g)) if (!beat(q[1]).length && !Object.keys(LINES).some((k) => k.startsWith(q[1]))) missing.push('say ' + q[1]);
    for (const m of s.matchAll(/\.goal\(([^;]*?)\)/g)) for (const q of m[1].matchAll(/'([a-z]+\.[\w.]+)'/g)) if (!GOALS[q[1]]) missing.push('goal ' + q[1]);
    for (const m of s.matchAll(/\.ask\('([^']+)'/g)) if (!ASKS[m[1]]) missing.push('ask ' + m[1]);
  }
  assert.deepEqual(missing, []);
});
test('texts have no em-dashes and no single-character ellipsis', () => {
  const bad = [...Object.entries(LINES).map(([k, l]) => [k, l.text] as const), ...Object.entries(GOALS)].filter(([, t]) => /[\u2014\u2013\u2026]/.test(t)).map((x) => x[0]);
  assert.deepEqual(bad, []);
});
test('sets never repeat a version directly', () => { let last = ''; for (let i = 0; i < 50; i++) { const b = beat('common.low'); assert.equal(b.length, 1); assert.notEqual(b[0], last); last = b[0]; } });

test('the last word of a chapter is always said, in 30 s or so', () => {
  const said: string[] = [], sp = new Speech({ voice: () => null, stop: () => {}, fill: (t) => t }); sp.onStart.push((l) => said.push(l.id)); let t = 0;
  for (const id of ['cold.camp', 'cold.pills', 'cold.out']) sp.say(id); for (let i = 0; i < 60; i++) sp.frame(1 / 60);
  sp.wrap(30); while (sp.busy && t < 90) { sp.frame(1 / 60); t += 1 / 60; }
  assert.equal(said.at(-1), beat('cold.out').at(-1)); assert.ok(t < 32, t.toFixed(1) + ' s'); assert.ok(said.includes('cold.camp.4'), 'the beat that has begun is finished');
  const few = new Speech({ voice: () => null, stop: () => {}, fill: (x) => x }), all: string[] = []; few.onStart.push((l) => all.push(l.id)); few.say('cold.pills'); few.say('cold.out'); few.frame(0.1); few.wrap(30);
  for (let i = 0; i < 6000; i++) few.frame(1 / 60); assert.deepEqual(all, [...beat('cold.pills'), ...beat('cold.out')], 'nothing is dropped when it fits');
});
