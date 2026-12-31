import { buildArrivals } from '../level/arrivals';
import { subset } from '../level/world-geo';
import { Nav } from '../level/nav';
import { FLIGHT } from './config';
import { World } from './world';

/** Level data that never changes while playing. Built once, shared by every restart. */
export function loadLevel() {
  const level = buildArrivals(), solid = subset(level.b, 1), nav = new Nav(level, solid.bvh, solid.zone);
  return { level, solid, nav };
}
export type Loaded = ReturnType<typeof loadLevel>;
export const newWorld = (l: Loaded, diff: number, seed = 7, flight = FLIGHT) => new World(l.level, l.solid.bvh, l.nav, l.solid.zone, diff, seed, flight);
