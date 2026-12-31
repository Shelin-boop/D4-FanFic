import type { ChapterId, ZoneDef } from './types';
// Rooms that can be seen from another room through doors in a row, found by shooting rays from every flight node
// (tools: overnight check-sees). The chapters name their direct neighbors themselves, this adds the far ones.
const FAR: Partial<Record<ChapterId, [number, number][]>> = {
  orchard: [[0, 2], [0, 5], [2, 6], [3, 5], [4, 7]],
  laundry: [[0, 2], [0, 3], [0, 4], [0, 9], [1, 4], [1, 9], [1, 12], [2, 3], [2, 9], [2, 10], [3, 9], [4, 7], [4, 10], [4, 12], [5, 6], [5, 7], [9, 12]],
  switchboard: [[0, 2], [0, 4], [0, 5], [2, 5], [4, 5], [5, 6], [3, 6]],
};
/** Completes the lists: who is seen sees back. */
export function widen(id: ChapterId, zones: ZoneDef[]) {
  const link = (a: number, b: number) => { const s = zones[a]?.sees; if (s && zones[b] && !s.includes(b)) s.push(b); };
  for (const [a, b] of FAR[id] ?? []) { link(a, b); link(b, a); } zones.forEach((z, a) => z.sees?.slice().forEach((b) => link(b, a)));
}
