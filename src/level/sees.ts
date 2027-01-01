import type { ChapterId, ZoneDef } from './types';
// Rooms that can be seen from another room through doors in a row, found by shooting rays from every flight node
// (tools/sees.ts, without most slivers that fewer than about 200 of these rays find). The chapters name their direct neighbors themselves, this adds the far ones.
const FAR: Partial<Record<ChapterId, [number, number][]>> = {
  orchard: [[0, 2], [0, 5], [2, 5], [2, 6], [3, 5], [4, 7], [6, 10]],
  laundry: [[0, 2], [0, 3], [0, 4], [0, 9], [0, 10], [0, 11], [0, 12], [2, 11], [3, 11], [1, 4], [1, 9], [1, 10], [1, 12], [2, 3], [2, 9], [2, 10], [2, 12], [3, 9], [4, 7], [4, 10], [4, 12], [5, 6], [5, 7], [9, 12]],
  switchboard: [[0, 2], [0, 3], [0, 4], [0, 5], [2, 3], [2, 5], [3, 5], [3, 6], [4, 5], [5, 6]],
};
/** Chapters that name no neighbors at all: for every room what can be seen from it (tools/sees.ts). */
const ALL: Partial<Record<ChapterId, number[][]>> = {
  cold: [[1, 2, 3], [0, 2, 3, 4], [0, 1, 3], [0, 1, 2, 4, 5, 6, 7], [1, 3, 5, 6, 7], [3, 4, 6, 7], [3, 4, 5, 7], [3, 4, 5, 6]],
  baths: [[1, 2, 4, 5, 8, 9], [0, 2, 4, 5, 6, 7, 8, 9], [0, 1, 3, 4, 5, 7, 8, 9, 10], [2, 4, 10], [0, 1, 2, 3, 5, 7, 8, 9, 10], [0, 1, 2, 4, 6, 7, 8, 9], [1, 5, 7, 8], [1, 2, 4, 5, 6, 8, 9], [0, 1, 2, 4, 5, 6, 7, 9], [0, 1, 2, 4, 5, 7, 8], [2, 3, 4]],
  black: [[1, 2], [0, 2, 3, 5], [0, 1, 3, 5, 6], [1, 2, 4, 5, 6], [3, 5, 6], [1, 2, 3, 4, 6], [2, 3, 4, 5, 7, 8], [6, 8], [6, 7, 9], [8]],
  haul: [[1, 2, 3, 4], [0, 2, 4, 5], [0, 1, 5, 6], [0, 4], [0, 1, 3], [1, 2, 6, 7], [2, 5, 7, 8], [5, 6, 8, 9], [6, 7, 9], [7, 8, 10, 11], [9, 11, 12, 13], [9, 10, 12, 13], [10, 11, 13, 14], [10, 11, 12, 14], [12, 13]],
};
/** Completes the lists: who is seen sees back. */
export function widen(id: ChapterId, zones: ZoneDef[]) {
  const link = (a: number, b: number) => { const s = zones[a]?.sees; if (s && zones[b] && !s.includes(b)) s.push(b); };
  ALL[id]?.forEach((l, i) => { if (zones[i]) zones[i].sees ??= [i, ...l]; });
  for (const [a, b] of FAR[id] ?? []) { link(a, b); link(b, a); } zones.forEach((z, a) => z.sees?.slice().forEach((b) => link(b, a)));
}
