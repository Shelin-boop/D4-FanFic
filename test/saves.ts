import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ChapterId } from '../src/level/types';
import { applyScene } from '../src/scenes';
import { Campaign } from '../src/sim/campaign';
import { newWorld } from '../src/sim/create';
import { Finds } from '../src/sim/finds';
import { Pilot } from '../src/sim/pilot';
import type { World } from '../src/sim/world';
import { Store, restore, type SavedGame } from '../src/ui/save';
import { load, settle } from './play';

const DT = 1 / 120;
const memory = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as any; };
function play(w: World, each?: (w: World) => void, limit = 900) { const p = new Pilot(w), end = w.time + limit; while (!w.done && w.time < end) { w.step(DT, p.steer(DT)); each?.(w); settle(w); } return w.done; }

/** Plays a chapter and saves at every checkpoint like the page does, then continues each of these games to the end. */
export function savedGames(id: ChapterId) {
  test(`${id}: every saved game can be continued to the end`, () => {
    (globalThis as any).localStorage = memory(); const store = new Store(), games: SavedGame[] = [], w = newWorld(load(id), 1, 7, undefined, new Campaign()); applyScene(id + '.intro', w);
    const done = play(w, (w) => { for (const e of w.ev) if (e.t === 'check') { store.check(w, id, e.name); games.push(new Store().game!); /* read back like the page does after it was closed */ } }); assert.ok(done, `${id} cannot be finished at all, stage ${w.script.stage}`);
    const bad: string[] = [];
    for (const g of games) {
      const v = newWorld(load(id), 1, 11, undefined, Campaign.from(g.campaign)); applyScene(id + '.intro', v); restore(v, g); v.ev.length = 0; new Finds(v, id); 
      if (Math.hypot(v.player.p.x - g.hold.p![0], v.player.p.y - g.hold.p![1], v.player.p.z - g.hold.p![2]) > 1) bad.push(`${g.check}: the ship is somewhere else`);
      const p = new Pilot(v); for (let i = 0; i < 240; i++) { v.step(DT, p.steer(DT)); settle(v); } if (!v.goalText) bad.push(`${g.check}: no goal is shown`);
      if (!play(v)) bad.push(`${g.check}: stuck in stage ${v.script.stage}, goal ${v.goalId}, ship at ${v.player.p.x.toFixed(0)}, ${v.player.p.y.toFixed(0)}, ${v.player.p.z.toFixed(0)}`);
    }
    assert.deepEqual(bad, []); console.log(`${id}: ${games.length} saved games, ${games.map((g) => g.check).join(', ')}`);
  });
}
