import type { Place, Speaker } from '../sim/events';
/** story is the normal case. cutscene speaks before story, story before hint, hint before chat. */
export type Rank = 'cutscene' | 'story' | 'hint' | 'chat';
export interface Line { who: Speaker; text: string; mood?: string; place?: Place; rank?: Rank; /** versions of the same event: say(set) picks one of them */ set?: string; /** pronunciation, only for making the voice */ say?: string; cut?: boolean }
/** Ids: laundry.robes.1, laundry.robes.2 ... say('laundry.robes') speaks all of them in order. */
export type Lines = Record<string, Line>;
/** Answers to a question, usually three. */
export type Asks = Record<string, string[]>;
