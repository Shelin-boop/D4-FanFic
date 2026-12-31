import { Bvh } from '../core/bvh';
import type { LevelBuilder } from './builder';

/** Triangle subset with a flag: 1 = solid for ships and shots, 2 = blocks light. */
export function subset(b: LevelBuilder, flag: number) {
  const idx: number[] = [], src: number[] = [], zone: number[] = [], mat: number[] = [];
  for (let i = 0; i < b.triFlag.length; i++) if (b.triFlag[i] & flag) { idx.push(b.idx[i * 3], b.idx[i * 3 + 1], b.idx[i * 3 + 2]); src.push(i); zone.push(b.triZone[i]); mat.push(b.triMat[i]); }
  return { bvh: new Bvh(b.pos, idx), src, zone, mat };
}
