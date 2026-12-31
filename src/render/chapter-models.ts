import { models as arrivals } from '../level/arrivals-models';
import { models as baths } from '../level/baths-models';
import { models as black } from '../level/black-models';
import { models as cold } from '../level/cold-models';
import { models as haul } from '../level/haul-models';
import { models as laundry } from '../level/laundry-models';
import { models as orchard } from '../level/orchard-models';
import { models as switchboard } from '../level/switchboard-models';
import type { ChapterId } from '../level/types';
import type { Kit } from './kit';

/** Own objects per chapter. Made when the chapter is loaded, removed when it is left. */
export const CHAPTER_MODELS: Record<ChapterId, Record<string, () => Kit>> = { arrivals, orchard, laundry, cold, baths, switchboard, black, haul };
