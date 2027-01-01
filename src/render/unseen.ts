import type { Nav } from '../level/nav';
import type { LevelDef } from '../level/types';
import type { V3 } from '../core/math';

/**
 * Which moving things stand in rooms that cannot be seen from the room of the camera. Walls and furniture are put away by
 * the same lists (`sees` of the rooms). A thing counts as seen as soon as one flight node near it belongs to a seen room,
 * so whatever stands in a doorway or reaches through one stays visible.
 */
export class Unseen {
  private at = new WeakMap<object, { x: number; y: number; z: number; r: number; rooms: number[] }>(); private sees: number[] | null = null; private room = -1;
  constructor(private level: LevelDef, private nav: Nav) {}
  /** Once per picture. all: nothing is put away, for the loading screen and the second camera. */
  from(room: number, all: boolean) { this.room = room; this.sees = all ? null : this.level.zones[room]?.sees ?? null; }
  /** r: how far the thing reaches around p */
  hides(key: object, p: V3, r: number) {
    const s = this.sees; if (!s) return false; let a = this.at.get(key);
    if (!a) this.at.set(key, (a = { x: 1e9, y: 0, z: 0, r: 0, rooms: [] }));
    if (Math.abs(p.x - a.x) + Math.abs(p.y - a.y) + Math.abs(p.z - a.z) > 0.7 || r > a.r + 0.5) { a.x = p.x; a.y = p.y; a.z = p.z; a.r = r; a.rooms = this.rooms(p, r); }
    for (const z of a.rooms) if (z === this.room || s.includes(z)) return false; return a.rooms.length > 0;
  }
  private rooms(p: V3, r: number) {
    const n = this.nav, out: number[] = []; let d = 1e9; for (const far of [5, 12, 24]) { n.around(p, far, (_, q) => { if (q < d) d = q; }); if (d < 1e9) break; }
    if (d < 1e9) n.around(p, Math.sqrt(d) + Math.min(r, 12) + 2.5, (i) => { const z = n.zone[i]; if (!out.includes(z)) out.push(z); }); return out;
  }
}
