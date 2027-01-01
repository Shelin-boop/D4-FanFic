// What stands in rooms that cannot be seen is not drawn. Here: whatever can be seen in a straight line has to be drawn.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bvh } from '../src/core/bvh';
import { Quat, v3 } from '../src/core/math';
import { MATS } from '../src/level/materials';
import type { ChapterId } from '../src/level/types';
import { Unseen } from '../src/render/unseen';
import * as scenes from '../src/scenes/index';
import { pose } from '../src/scenes/path';
import { loadLevel, newWorld } from '../src/sim/create';

const IDS: ChapterId[] = ['arrivals', 'orchard', 'laundry', 'cold', 'baths', 'switchboard', 'black', 'haul'];
for (const id of IDS)
  test(`${id}: nothing in sight is put away`, () => {
    const d = loadLevel(id), w = newWorld(d, 1), z = d.level.zones, H = new Unseen(d.level, d.nav), b = d.solid.bvh, lost = new Map<string, number>(); w.drone = null; let seen = 0, hidden = 0;
    z.forEach((x, i) => { assert.ok(x.sees, `room ${i} has no list`); for (const k of x.sees) assert.ok(z[k] && (k === i || z[k].sees?.includes(i)), `room ${i} sees ${k}, but not the other way around`); });
    const all = [...w.things.filter((t) => t.model).map((t) => ({ k: t as object, p: t.p, n: `thing ${t.id}` })), ...w.pickups.map((t) => ({ k: t as object, p: t.p, n: 'pickup' })), ...w.enemies.map((t) => ({ k: t as object, p: t.p, n: t.kind }))];
    for (let i = 0; i < d.nav.p.length; i += 2) {
      const p = d.nav.p[i]; w.player.p.copy(p); w.locate(); H.from(w.zone, false);
      for (const t of all) { const off = H.hides(t.k, t.p, 0.5); if (!off) { seen++; continue; } hidden++; if (t.p.dist(p) < 150 && b.clear(p, t.p)) lost.set(t.n + ' from room ' + w.zone, (lost.get(t.n + ' from room ' + w.zone) ?? 0) + 1); }
    }
    assert.deepEqual([...lost], []); assert.ok(hidden > seen * 0.1, `hides hardly anything: ${hidden} of ${hidden + seen}`);
  });

const CLEAR = ['glass', 'water', 'leaf'];
for (const id of IDS)
  test(`${id}: the cameras of the sequences see only rooms that are drawn`, () => {
    const d = loadLevel(id), w = newWorld(d, 1), L = d.level.b, S = new Bvh(L.pos, L.idx), miss = new Map<string, number>(); let shots = 0; w.drone = null;
    for (const c of scenes.SCENES.values()) {
      if (!c.id.startsWith(id)) continue;
      c.shots.forEach((s, n) => {
        if ((s.stage ?? c.stage ?? 'level') !== 'level' || s.follow) return; shots++; let o = v3(), q = new Quat(); const a = c.anchor;
        if (typeof a === 'function') ({ p: o, q } = a(w)); else if (a) { const [k, name] = a.split(':'); if (k === 'thing') { o = w.thing(name).p; q = w.thing(name).q; } else o = w.level.rooms![name].c; }
        for (let t = 0; t <= s.dur; t += Math.max(0.5, s.dur / 12)) {
          const c1 = pose(s.cam, t, !s.steady), p = q.rot(c1.p).add(o), Q = q.clone().mul(c1.q), room = d.nav.zone[d.nav.nearest(p, d.solid.bvh)], sees = d.level.zones[room]?.sees, T = Math.tan(((c1.fov ?? s.fov ?? 50) * Math.PI) / 360); if (!sees) continue;
          for (let y = -9; y <= 9; y++) for (let x = -16; x <= 16; x++) {
            const r = Q.rot(v3((x / 16) * T * 1.778, (y / 9) * T, -1)).norm(), e = p.clone();
            for (let k = 0; k < 8 && S.ray(e.x, e.y, e.z, r.x, r.y, r.z, 700); k++) { const i = S.hitTri, z = L.triZone[i], l = S.hitT + 0.005, kind = MATS[L.triMat[i]].kind ?? ''; if (!S.hitBack || kind === 'leaf') { if (z !== room && !sees.includes(z)) { const m = `${c.id} picture ${n}: room ${z} from room ${room}`; miss.set(m, (miss.get(m) ?? 0) + 1); } if (!CLEAR.includes(kind)) break; } e.addS(r, l); }
          }
        }
      });
    }
    assert.deepEqual([...miss], []); assert.ok(shots > 0 || id === 'arrivals', 'no picture looked at');
  });
