import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadSettings, saveSettings } from '../src/ui/settings';

const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }, configurable: true });

test('the ship does not level itself unless the player wants it', () => {
  assert.equal(loadSettings().level, false);
  store.set('tolliver-deep', '{"level":true,"speed":31}'); // saved by an older version
  const s = loadSettings(); assert.equal(s.level, false); assert.equal(s.speed, 31);
  s.level = true; saveSettings(s); assert.equal(loadSettings().level, true);
});
