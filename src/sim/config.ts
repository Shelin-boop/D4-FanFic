import type { EnemyKind } from '../level/types';

// All feel and balance numbers live here. Another profile (for example a slow headset mode)
// only needs another Flight and another Difficulty object.

export interface Flight {
  radius: number; speed: number; strafe: number; boost: number;
  /** response rates in 1/s: speeding up is quicker than coasting to a stop */
  accel: number; coast: number; turnRate: number; rollRate: number; turnResponse: number;
  boostDrain: number; boostFill: number;
}
/** speed and boost in m/s are the player's choice in the options. The frame rate test always uses the values below. */
export const withSpeed = (speed: number, boost: number): Flight => ({ ...FLIGHT, speed, strafe: speed * 0.9, boost: Math.max(1, boost / speed) });
/** How much slower or faster the machines get when the player changes the flight speed, so that dodging stays about as hard. */
export const pace = (f: Flight) => 0.4 + 0.6 * Math.min(1.3, Math.max(0.5, f.speed / 27));
export const FLIGHT: Flight = { radius: 1.45, speed: 27, strafe: 24, boost: 1.85, accel: 15.5, coast: 5, turnRate: 2.9, rollRate: 2.6, turnResponse: 30, boostDrain: 26, boostFill: 15 };

export interface Difficulty {
  id: string; name: string; blurb: string;
  // intelligence
  react: number; attackers: number; dodge: number; lead: number; flank: number; talk: number; search: number; retreat: boolean; aimErr: number; think: number;
  /** how well they work together. 0: everybody for himself, 1: Porters stand in front of damaged machines and Gardeners mend them, 2: several fire on one signal, 3: they hide after every attack */ team?: number;
  // firepower
  damage: number; rate: number; shotSpeed: number;
  // resistance
  hp: number;
  // comfort for the player
  regen: number;
}
/** Intelligence, firepower and resistance per difficulty. Ammunition is the same on all of them. */
export const DIFFS: Difficulty[] = [
  { id: 'guest', name: 'Guest', blurb: 'Slow machines. They attack one at a time and take their time about it.', react: 0.75, attackers: 1, dodge: 0.05, lead: 0, flank: 0.15, talk: 0, search: 5, retreat: false, aimErr: 0.07, think: 0.45, damage: 0.45, rate: 0.6, shotSpeed: 0.75, hp: 0.65, regen: 2 },
  { id: 'regular', name: 'Regular', blurb: 'Machines look for you, come at you from the side, and stand in front of a damaged colleague.', react: 0.5, attackers: 2, dodge: 0.35, lead: 0.45, flank: 0.45, talk: 0.8, search: 12, retreat: true, aimErr: 0.045, think: 0.3, team: 1, damage: 1, rate: 1, shotSpeed: 1, hp: 1, regen: 0 },
  { id: 'vip', name: 'VIP', blurb: 'Machines dodge, aim where you are going to be, and fire together on a signal.', react: 0.33, attackers: 3, dodge: 0.65, lead: 0.85, flank: 0.75, talk: 0.45, search: 22, retreat: true, aimErr: 0.026, think: 0.2, team: 2, damage: 1.5, rate: 1.3, shotSpeed: 1.2, hp: 1.45, regen: 0 },
  { id: 'norefunds', name: 'No Refunds', blurb: 'Five at once, from all sides. They hide after every attack, and nobody waits for their turn.', react: 0.25, attackers: 5, dodge: 0.88, lead: 1, flank: 0.92, talk: 0.2, search: 60, retreat: true, aimErr: 0.015, think: 0.14, team: 3, damage: 2.1, rate: 1.65, shotSpeed: 1.38, hp: 2, regen: 0 },
];

/** The hotel warms up: share of the damage that machines do in each chapter, and how many may attack at once at most. */
export const HEAT: Record<string, [damage: number, attackers: number]> = { arrivals: [0.65, 2], orchard: [0.75, 3], laundry: [0.85, 4], cold: [0.92, 4], baths: [0.9, 5], switchboard: [0.85, 5] };

export type ShotKind = 'cutter' | 'gauss' | 'hound' | 'flare' | 'spark' | 'kite' | 'bolt' | 'thorn' | 'parcel' | 'tip' | 'buoy' | 'key' | 'cork';
/** What the fire button belongs to. The Magnum is a bottle of champagne, found in the Cold Stores, see magnum.ts. */
export type Gun = 'cutter' | 'gauss' | 'magnum';
export interface ShotDef { speed: number; dmg: number; life: number; r: number; splash?: number; splashDmg?: number; turn?: number; accel?: number }
export const SHOTS: Record<ShotKind, ShotDef> = {
  cutter: { speed: 150, dmg: 13, life: 2, r: 0.35 },
  gauss: { speed: 440, dmg: 36, life: 1.2, r: 0.3, splash: 3.2, splashDmg: 12 },
  hound: { speed: 34, dmg: 85, life: 6, r: 0.4, splash: 7.5, splashDmg: 45, turn: 3.4, accel: 60 },
  flare: { speed: 62, dmg: 2, life: 16, r: 0.2 },
  // corks bounce three times and get slower every time
  cork: { speed: 72, dmg: 15, life: 1.3, r: 0.3 },
  bolt: { speed: 44, dmg: 9, life: 4, r: 0.3 },
  thorn: { speed: 58, dmg: 5, life: 3, r: 0.2 },
  // small charges of the Firecracker improvement, and the burst of the Kite
  spark: { speed: 40, dmg: 9, life: 0.55, r: 0.25, splash: 3, splashDmg: 9 },
  kite: { speed: 14, dmg: 120, life: 30, r: 0.35, splash: 9, splashDmg: 70 },
  // coins of the Bellhops, heavy round of the Lifeguard, keys of the Night Manager
  tip: { speed: 46, dmg: 4, life: 2, r: 0.2 },
  buoy: { speed: 125, dmg: 24, life: 2, r: 0.35, splash: 3.5, splashDmg: 8 },
  key: { speed: 36, dmg: 8, life: 4, r: 0.35 },
  parcel: { speed: 22, dmg: 18, life: 7, r: 0.5, splash: 6, splashDmg: 12, turn: 1.25, accel: 6 },
};

export interface GunDef { id: 'cutter' | 'gauss' | 'hound'; name: string; interval: number; energy?: number; start: number; max: number; box: number; note: string }
export const GUNS: Record<GunDef['id'], GunDef> = {
  cutter: { id: 'cutter', name: 'CUTTER', interval: 0.15, energy: 1.5, start: 0, max: 0, box: 0, note: 'energy, recharges by itself' },
  gauss: { id: 'gauss', name: 'GAUSS GUN', interval: 0.185, start: 300, max: 999, box: 150, note: 'very fast heavy slugs' },
  hound: { id: 'hound', name: 'HOUND', interval: 0.5, start: 16, max: 60, box: 8, note: 'missile, follows its target' },
};

/** The steered missile: how many the ship can carry, seconds of fuel, m/s */
export const KITE = { max: 5, fuel: 12, speed: 26 };

export interface EnemyDef { name: string; r: number; hp: number; speed: number; accel: number; turn: number; near: number; far: number; fire: number; burst: number; gap: number; warn: number; shot: ShotKind; case: number; price: number; /** how often it leaves to repair itself */ flees: number }
/** Machines with a door to defend: near/far: distance ship to door in m where they start and stop, rest: s until they calm down, anger: s after being shot at. */
export const GUARD = { near: 26, far: 38, rest: 3, anger: 12 };
export type Weapon = 'cutter' | 'gauss' | 'hound';
export const weaponOf = (k?: ShotKind): Weapon | null => (k === 'cutter' || k === 'gauss' ? k : k === 'hound' || k === 'spark' || k === 'kite' ? 'hound' : null);
export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  porter: { name: 'Porter', r: 1.7, hp: 140, speed: 13, accel: 3.2, turn: 2.6, near: 14, far: 34, fire: 2.1, burst: 3, gap: 0.16, warn: 0.5, shot: 'bolt', case: 130, price: 340, flees: 2 },
  gardener: { name: 'Gardener', r: 1.25, hp: 72, speed: 22, accel: 4.6, turn: 4.4, near: 9, far: 24, fire: 1.7, burst: 2, gap: 0.2, warn: 0.32, shot: 'thorn', case: 0, price: 275, flees: 2 },
  head: { name: 'Head Porter', r: 2.7, hp: 1150, speed: 12, accel: 2.4, turn: 1.9, near: 16, far: 38, fire: 1.7, burst: 6, gap: 0.12, warn: 0.6, shot: 'bolt', case: 220, price: 4900, flees: 1 },
  bellhop: { name: 'Bellhop', r: 0.75, hp: 26, speed: 26, accel: 6, turn: 8, near: 6, far: 16, fire: 1, burst: 3, gap: 0.1, warn: 0.45, shot: 'tip', case: 0, price: 45, flees: 0 },
  lifeguard: { name: 'Lifeguard', r: 1.6, hp: 130, speed: 17, accel: 2.6, turn: 2.6, near: 34, far: 80, fire: 3.4, burst: 1, gap: 0.1, warn: 1.25, shot: 'buoy', case: 0, price: 520, flees: 1 },
  manager: { name: 'Night Manager', r: 2, hp: 4600, speed: 15, accel: 3, turn: 3.4, near: 15, far: 34, fire: 1.5, burst: 7, gap: 0.14, warn: 0.7, shot: 'key', case: 0, price: 12000, flees: 0 },
  // a flying vacuum cleaner, see keeper.ts
  keeper: { name: 'Housekeeper', r: 1.45, hp: 200, speed: 15, accel: 3, turn: 2, near: 11, far: 26, fire: 3.6, burst: 0, gap: 0.1, warn: 1, shot: 'tip', case: 0, price: 410, flees: 1 },
  finder: { name: 'Lost and Found', r: 1, hp: 170, speed: 9, accel: 6, turn: 5, near: 0, far: 0, fire: 9, burst: 0, gap: 1, warn: 0, shot: 'tip', case: 0, price: 610, flees: 0 },
};
