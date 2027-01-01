import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../src/core/math';
import type { ChapterId } from '../src/level/types';
import { applyScene } from '../src/scenes';
import { Campaign } from '../src/sim/campaign';
import { newWorld } from '../src/sim/create';
import { Pilot } from '../src/sim/pilot';
import type { Shot } from '../src/sim/arms';
import { noInput } from '../src/sim/world';
import { load, settle } from './play';

// A player shoots at everything. At each checkpoint every visible object of the chapter is hit by each weapon, and nothing may stop the game.
const DT = 1 / 120, IDS: ChapterId[] = ['arrivals', 'orchard', 'laundry', 'cold', 'baths', 'switchboard', 'black', 'haul'];
for (const id of IDS) test(`${id}: every object can be shot at, whatever the player has done so far`, () => {
  const names = ['']; { const w = newWorld(load(id), 1, 7, undefined, new Campaign()), p = new Pilot(w); applyScene(id + '.intro', w); while (!w.done && w.time < 900) { w.step(DT, p.steer(DT)); for (const e of w.ev) if (e.t === 'check' && !names.includes(e.name)) names.push(e.name); settle(w); } }
  const bad = new Set<string>(); let n = 0;
  for (const at of names) {
    const w = newWorld(load(id), 1, 11, undefined, new Campaign()); applyScene(id + '.intro', w); if (at) w.script.jump(at); const idle = (s: number) => { for (let i = 0; i < s * 120; i++) { w.player.shield = 100; w.step(DT, noInput()); settle(w); } }; idle(1);
    for (const kind of ['flare', 'cutter', 'gauss', 'hound'] as const) {
      for (const t of w.things.slice()) { if (!t.visible) continue; n++; const s: Shot = { kind, p: t.p.clone(), d: v3(0, 0, 1), speed: 150, life: 1, mine: kind !== 'cutter' || n % 5 > 0, dmg: kind === 'hound' ? 85 : 20, target: null, stuck: false, id: n, owner: null, seen: false, bounce: 0, through: null }; try { w.hitThing(t, s); } catch (e) { bad.add(`${at || 'start'}: ${t.id} hit by ${kind}: ${(e as Error).message}`); } }
      try { idle(0.5); } catch (e) { bad.add(`${at || 'start'}: after ${kind}: ${(e as Error).message}`); }
    }
  }
  assert.deepEqual([...bad], []); console.log(`${id}: ${n} hits at ${names.length} checkpoints`);
});
