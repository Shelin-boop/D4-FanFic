import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quat, sub, v3 } from '../src/core/math';
import { loadLevel, newWorld } from '../src/sim/create';
import { Campaign } from '../src/sim/campaign';
import { Finds } from '../src/sim/finds';
import { UPGRADES } from '../src/sim/upgrades';
import { noInput } from '../src/sim/world';
import { TAGS } from '../src/story/hotel';
import { Assist } from '../src/ui/assist';
import { DEFAULTS } from '../src/ui/settings';

const data = loadLevel('arrivals'), S = data.level.start.p;
const world = (c = new Campaign()) => { const L = data.level as any, t = L.tags, k = L.workshop; L.tags = Array.from({ length: 11 }, (_, i) => v3(S.x - 2 + i * 0.4, S.y + 6, S.z)); L.workshop = { p: v3(S.x, S.y, S.z - 12), q: new Quat() }; const w = newWorld(data, 1, 3, undefined, c), f = new Finds(w, 'arrivals'); L.tags = t; L.workshop = k; return { w, f }; };

test('a luggage tag is picked up once, stays found and is gone in the next world', () => {
  const { w, f } = world(); assert.equal(f.tags.length, TAGS.filter((t) => t.chapter === 'arrivals').length); w.ev.length = 0; f.step(0.1); assert.equal(w.campaign.tags.length, 0);
  w.player.p.copy(f.tags[0].t.p); f.step(0.1); const n = w.campaign.tags.length; assert.ok(n >= 1); assert.equal(w.ev.filter((e) => e.t === 'tag').length, n); f.step(0.1); assert.equal(w.campaign.tags.length, n);
  const again = world(Campaign.from(w.campaign)); assert.equal(again.f.tags.filter((t) => !t.t.visible).length, n);
});
test('the workshop opens once per visit, gives one improvement and then stays dark', () => {
  const { w, f } = world(); assert.equal(f.step(0.1), false); w.player.p.copy(f.shop!.p); assert.equal(f.step(0.1), true); assert.equal(f.step(0.1), false); f.take(UPGRADES.arrivals[1].id); f.take(UPGRADES.arrivals[0].id); assert.deepEqual(w.campaign.upgrades, [UPGRADES.arrivals[1].id]);
  w.player.p.copy(S); f.step(0.1); w.player.p.copy(f.shop!.p); assert.equal(f.step(0.1), false); assert.ok(new Finds(w, 'arrivals').used);
});
test('the workshop opens again after leaving it without a choice', () => { const { w, f } = world(); w.player.p.copy(f.shop!.p); assert.equal(f.step(0.1), true); w.player.p.z += 8; f.step(0.1); w.player.p.copy(f.shop!.p); assert.equal(f.step(0.1), true); });

const angle = (aim: 'off' | 'pad', device: 'pad' | 'mouse', stick: number) => {
  const { w } = world(), a = new Assist(), s = { ...DEFAULTS, aim } as any, p = w.player; w.enemies.length = 0; p.q.copy(Quat.look(v3(0, 0, -1))); w.spawn('porter', v3(p.p.x + 1.7, p.p.y, p.p.z - 24), 'x'); const e = w.enemies[0];
  for (let i = 0; i < 40; i++) { const inp = noInput(), l = { yaw: 0, pitch: 0, roll: 0 }; inp.yaw = stick; a.apply(w, inp, l, 1 / 60, s, device); w.look(l.yaw, l.pitch, l.roll); w.turn(inp, 1 / 60, false); }
  const d = p.q.unrot(sub(e.p, p.p)); return Math.abs(Math.atan2(d.x, -d.z));
};
test('aiming help leans towards the machine with a gamepad, never without touching the stick and never when it is off', () => {
  const start = Math.atan2(1.7, 24); assert.ok(Math.abs(angle('pad', 'pad', 0) - start) < 1e-3); assert.ok(Math.abs(angle('pad', 'mouse', 0) - start) < 1e-3);
  const w = angle('off', 'pad', 0.06), helped = angle('pad', 'pad', 0.06); assert.ok(w < start, 'stick to the right turns towards the machine'); assert.ok(helped < w, `with help ${helped}, without ${w}`);
});
test('a second story with the old ship offers only what is not built in yet', () => {
  const c = new Campaign(); c.upgrades = ['skipper']; const a = world(c); assert.deepEqual(a.f.two!.map((u) => u.id), ['barrel3']); a.f.take('skipper'); assert.ok(a.f.two); a.f.take('barrel3'); assert.equal(a.f.two, null); assert.deepEqual(c.upgrades, ['skipper', 'barrel3']);
  const d = new Campaign(); d.upgrades = ['skipper', 'barrel3']; const b = world(d); assert.equal(b.f.two, null); b.w.player.p.copy(b.f.shop!.p); assert.equal(b.f.step(0.1), false); d.parts = 40; for (let i = 0; i < 20; i++) b.f.step(0.1); b.w.player.p.z += 8; b.f.step(0.1); b.w.player.p.copy(b.f.shop!.p); assert.equal(b.f.step(0.1), true);
});
