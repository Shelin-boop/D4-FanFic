import { chapter as arrivals } from './arrivals';
import { chapter as baths } from './baths';
import { chapter as black } from './black';
import type { Chapter } from './chapter';
import { chapter as cold } from './cold';
import { chapter as haul } from './haul';
import { chapter as laundry } from './laundry';
import { chapter as orchard } from './orchard';
import { chapter as switchboard } from './switchboard';
import type { ChapterId } from './types';

/** In the order of the story. */
export const CHAPTERS: Chapter[] = [arrivals, orchard, laundry, cold, baths, switchboard, black, haul];
export const chapterOf = (id: ChapterId | string) => CHAPTERS.find((c) => c.id === id) ?? CHAPTERS[0];
/** The one after this, or null after the last. */
export const nextChapter = (id: ChapterId) => CHAPTERS[CHAPTERS.findIndex((c) => c.id === id) + 1] ?? null;
