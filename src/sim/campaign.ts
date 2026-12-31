import type { ChapterId } from '../level/types';

export interface DoorRecord { chapter: ChapterId; id: string; name: string; /** seconds of play since the game began */ time: number; /** real time in ms since 1970, 0 in tests */ clock: number }

/** What is kept between chapters. Plain data, so that it can be saved as JSON. */
export class Campaign {
  doors: DoorRecord[] = [];
  tags: string[] = [];
  upgrades: string[] = [];
  choices: Record<string, number> = {};
  kills = 0; bill = 0;
  /** seconds of play in all finished chapters */ time = 0;
  /** machines and shots per weapon, for the Night Manager */ used: Record<string, number> = {};
  /** facts scripts want to remember in later chapters */ facts: Record<string, number> = {};
  /** ammunition and shield carried over */ carry: { ammo: number; hounds: number; kites?: number; shield: number } | null = null;

  /** ship at the last named checkpoint */ at: { p: [number, number, number]; q: [number, number, number, number] } | null = null;

  usedMost() { let b = 'gauss', n = -1; for (const [k, v] of Object.entries(this.used)) if (v > n) { n = v; b = k; } return b; }
  toJSON() { const { doors, tags, upgrades, choices, kills, bill, time, used, facts, carry, at } = this; return { doors, tags, upgrades, choices, kills, bill, time, used, facts, carry, at }; }
  static from(j: Partial<Campaign> | null | undefined) { return Object.assign(new Campaign(), j ? JSON.parse(JSON.stringify(j)) : {}); }
}
