import { widen } from '../level/sees';
import type { Chapter } from '../level/chapter';
import { chapterOf } from '../level/chapters';
import type { ChapterId } from '../level/types';
import { subset } from '../level/world-geo';
import { Nav } from '../level/nav';
import type { Campaign } from './campaign';
import { FLIGHT } from './config';
import { World } from './world';

/** Data of a chapter that never changes while playing. Built once, shared by every restart. */
export function loadLevel(id: ChapterId = 'arrivals') {
  const chapter: Chapter = chapterOf(id), level = chapter.build(), _ = widen(id, level.zones), solid = subset(level.b, 1), nav = new Nav(level, solid.bvh, solid.zone);
  return { chapter, level, solid, nav };
}
export type Loaded = ReturnType<typeof loadLevel>;
export const newWorld = (l: Loaded, diff: number, seed = 7, flight = FLIGHT, campaign?: Campaign) => new World(l.chapter, l.level, l.solid.bvh, l.nav, l.solid.zone, diff, seed, flight, campaign);
