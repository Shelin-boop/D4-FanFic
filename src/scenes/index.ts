import * as arrivals from './arrivals';
import * as baths from './baths';
import * as black from './black';
import * as cold from './cold';
import * as haul from './haul';
import * as laundry from './laundry';
import * as orchard from './orchard';
import * as switchboard from './switchboard';
import type { World } from '../sim/world';
import type { Scene } from './types';

export const SCENES = new Map<string, Scene>([arrivals, orchard, laundry, cold, baths, switchboard, black, haul].flatMap((c) => c.scenes).map((s) => [s.id, s]));
/** Everything a sequence changes in the world, without showing it: used when it is skipped and in tests. */
export function applyScene(id: string, w: World) { for (const s of SCENES.get(id)?.shots ?? []) for (const [, f] of [...(s.do ?? [])].sort((a, b) => a[0] - b[0])) f(w); }
