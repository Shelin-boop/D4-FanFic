import { CALM, KNOWN, NOTICES } from '../src/ui/chapters';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bind, defaultBinds, GROUPS, keylist, label, readBinds, type Fn } from '../src/ui/binds';

const FNS = Object.keys(defaultBinds()) as Fn[];

test('every function can be changed on the controls page', () => {
  assert.deepEqual(GROUPS.flatMap((g) => g[1].map((x) => x[0])).sort(), FNS.slice().sort());
});

test('the default controls use no input twice', () => {
  const all = FNS.flatMap((f) => defaultBinds()[f]).filter((c) => c); assert.equal(new Set(all).size, all.length);
});

test('a key given to another function is taken away from the old one', () => {
  const b = defaultBinds(); assert.equal(bind(b, 'fwd', 0, 'Space'), 'up'); assert.equal(b.fwd[0], 'Space'); assert.equal(b.up[0], '');
  assert.equal(bind(b, 'fwd', 1, 'Space'), null); assert.deepEqual(b.fwd.slice(0, 2), ['', 'Space']);
  assert.equal(bind(b, 'fwd', 1, ''), null); assert.deepEqual(b.fwd.slice(0, 2), ['', '']);
});

test('damaged settings fall back to the default controls', () => {
  assert.deepEqual(readBinds(null), defaultBinds()); assert.deepEqual(readBinds({ fwd: 'KeyX', back: ['KeyX', 3, ''], other: ['a', 'b', 'c'] }), defaultBinds());
  assert.equal(readBinds({ fwd: ['KeyX', '', ''] }).fwd[0], 'KeyX');
});

test('a new function never takes a key the player already uses, and the map gets the old button of the key list', () => {
  const old: any = defaultBinds(); for (const f of ['map', 'kite', 'tow', 'log']) delete old[f]; old.help[2] = 'P:B8'; old.fwd[1] = 'KeyG';
  const b = readBinds(old, 2); assert.equal(b.fwd[1], 'KeyG'); assert.equal(b.kite[0], ''); assert.equal(b.map[2], 'P:B8'); assert.equal(b.help[2], '');
  const all = Object.values(b).flat().filter(Boolean); assert.equal(new Set(all).size, all.length);
});

test('every default input and the list on the screen have readable names', () => {
  for (const f of FNS) for (const c of defaultBinds()[f]) if (c) assert.match(label(c), /^[A-Za-z0-9][A-Za-z0-9 -]*$/, c);
  for (const pad of [false, true]) for (const [k, what] of keylist(defaultBinds(), { pad })) assert.ok(k && what && !k.includes('?'), what);
  for (const pad of [false, true]) for (const steer of ['kite', 'pipe', 'walk'] as const) for (const [k, what] of keylist(defaultBinds(), { pad, steer })) assert.ok(k && what && !k.includes('?'), steer + ' ' + what);
  const pad = Object.fromEntries(keylist(defaultBinds(), { pad: true }).map(([k, v]) => [v, k])); assert.equal(pad.Look, 'Right stick'); assert.equal(pad.Fly, 'Left stick'); assert.equal(pad.Fire, 'RT'); assert.equal(pad.Pause, 'Start');
});
test('the house notices name keys that exist', () => {
  for (const t of [...Object.values(NOTICES), ...KNOWN, CALM]) { for (const m of t.matchAll(/\{(\w+)\}/g)) assert.ok(m[1] in defaultBinds(), t); assert.ok(t.length < 110, t); }
});
test('the list of keys names the third gun only after it has been found', () => { const has = (o: any) => keylist(defaultBinds(), o).some(([, v]) => /Magnum/.test(v)); assert.ok(!has({}) && has({ magnum: true }) && has({ magnum: true, pad: true })); });
