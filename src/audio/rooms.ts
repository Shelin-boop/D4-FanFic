import type { Mood } from './music';
export type Air = 'none' | 'dock' | 'hall' | 'ice' | 'wind' | 'belt' | 'pool' | 'vent' | 'duct' | 'lift' | 'garden' | 'laundry' | 'steam' | 'freezer' | 'relays' | 'station' | 'flood' | 'vault' | 'shaft';
export type Echo = 'none' | 'garage' | 'hall' | 'tube' | 'room' | 'dome';
/** The noises of a place with their volume, sounds that happen now and then somewhere around the ship, and the music. */
interface Place { air: Record<string, number>; odd: string[]; mood: Mood }
export const AIR: Record<Air, Place> = {
  none: { air: {}, odd: [], mood: 'calm' },
  dock: { air: { dock: 1, hall: 0.5 }, odd: ['ice', 'groan', 'clank', 'drip'], mood: 'calm' },
  hall: { air: { hall: 1 }, odd: ['groan', 'clank'], mood: 'calm' },
  ice: { air: { hall: 0.8, ice: 0.6 }, odd: ['ice', 'ice', 'groan'], mood: 'hotel' },
  wind: { air: { wind: 1, belt: 0.35 }, odd: [], mood: 'calm' },
  pool: { air: { pool: 1, hall: 0.35, ice: 0.4 }, odd: ['ice', 'drip'], mood: 'calm' },
  vent: { air: { vent: 1 }, odd: ['clank', 'groan'], mood: 'calm' },
  duct: { air: { duct: 1, vent: 0.4 }, odd: ['clank', 'groan', 'drip'], mood: 'dark' },
  belt: { air: { belt: 0.9, hall: 0.6, ice: 0.5 }, odd: ['groan', 'clank', 'ice', 'drip'], mood: 'dark' },
  lift: { air: { lift: 1 }, odd: ['groan'], mood: 'hotel' },
  garden: { air: { garden: 1, vent: 0.25 }, odd: ['drip'], mood: 'calm' },
  laundry: { air: { laundry: 1, steam: 0.3 }, odd: ['clank', 'hiss'], mood: 'calm' },
  steam: { air: { steam: 1, laundry: 0.35 }, odd: ['hiss', 'clank', 'drip'], mood: 'dark' },
  freezer: { air: { freezer: 1 }, odd: ['ice', 'clank'], mood: 'dark' },
  relays: { air: { relays: 1, vent: 0.25 }, odd: ['relay', 'relay', 'clank'], mood: 'calm' },
  station: { air: { station: 1 }, odd: ['groan', 'drip', 'drip', 'clank'], mood: 'dark' },
  flood: { air: { flood: 1, shaft: 0.3 }, odd: ['groan', 'clank'], mood: 'escape' },
  vault: { air: { vault: 1, hall: 0.4 }, odd: ['groan', 'clank'], mood: 'dark' },
  shaft: { air: { shaft: 1, flood: 0.35 }, odd: ['groan', 'clank'], mood: 'escape' },
};
/** What is played as long as a recording is missing. */
export const NEAREST: Record<string, string> = { garden: 'pool', laundry: 'belt', steam: 'vent', freezer: 'vent', relays: 'lift', station: 'duct', flood: 'dock', vault: 'hall', shaft: 'wind' };
/** Recorded echo and its volume. */
export const ECHO: Record<Echo, { ir: string; wet: number }> = { none: { ir: '', wet: 0 }, garage: { ir: 'ir_garage', wet: 0.146 }, hall: { ir: 'ir_hall', wet: 0.129 }, tube: { ir: 'ir_tube', wet: 0.138 }, room: { ir: 'ir_room', wet: 0.095 }, dome: { ir: 'ir_dome', wet: 0.172 } };
/** Chapter 1, in the order of its zones, for levels that don't name their sounds. */
export const FIRST: [Air, Echo][] = [['dock', 'garage'], ['ice', 'hall'], ['wind', 'tube'], ['pool', 'hall'], ['vent', 'room'], ['duct', 'tube'], ['belt', 'garage'], ['lift', 'room']];
