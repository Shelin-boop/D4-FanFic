import { Quat, V3, add, scale, v3 } from '../core/math';
import type { LevelBuilder } from './builder';
import { M } from './materials';

/** A plain box room with light panels, for a chapter that is not furnished yet. Open sides get a hole of 10 x 10 m and a short passage. */
export function grayBox(b: LevelBuilder, c: V3, h: V3, mat: number, open: { north?: boolean; south?: boolean; east?: boolean; west?: boolean } = {}, light = M.warm) {
  const Y = v3(0, 1, 0), side = (d: V3, u: V3, w: number, l: number, hole?: boolean) => {
    const o = add(c, scale(d, w)).addS(u, -l).addS(Y, -h.y);
    b.wall(o, u, Y, l * 2, h.y * 2, hole ? { u: l, v: h.y, hw: 5, hh: 5, c: 1 } : null, { mat });
    if (hole) b.frame(add(c, scale(d, w)), scale(d, -1), 5, 5, 1, 0.5, 0.5, M.brass);
  };
  side(v3(0, 0, -1), v3(1, 0, 0), h.z, h.x, open.north); side(v3(0, 0, 1), v3(-1, 0, 0), h.z, h.x, open.south);
  side(v3(1, 0, 0), v3(0, 0, 1), h.x, h.z, open.east); side(v3(-1, 0, 0), v3(0, 0, -1), h.x, h.z, open.west);
  b.wall(v3(c.x - h.x, c.y - h.y, c.z + h.z), v3(1, 0, 0), v3(0, 0, -1), h.x * 2, h.z * 2, null, { mat: M.dark });
  b.wall(v3(c.x - h.x, c.y + h.y, c.z - h.z), v3(1, 0, 0), v3(0, 0, 1), h.x * 2, h.z * 2, null, { mat });
  for (let x = -h.x + 5; x < h.x; x += 10) for (let z = -h.z + 5; z < h.z; z += 10) b.box(v3(c.x + x, c.y + h.y - 0.15, c.z + z), v3(1.6, 0.12, 0.5), light, { faces: 'y', collide: false });
  void Quat;
}
