// Loaded before the game reads its options: the difficulty and the flight values of the headset version.
import { DIFFS, FLIGHT, type Flight } from '../sim/config';

/** Fifth difficulty, only in this program. One machine at a time, slow shots, one or two hits are enough. */
DIFFS.push({
  id: 'tour', name: 'Tour', blurb: 'Slow flight for the headset. One machine attacks at a time and falls apart after one or two hits.',
  react: 1.3, attackers: 1, dodge: 0, lead: 0, flank: 0, talk: 0, search: 3, retreat: false, aimErr: 0.1, think: 0.6, damage: 0.25, rate: 0.4, shotSpeed: 0.5, hp: 0.3, regen: 6,
});
export const TOUR = DIFFS.length - 1;

export interface VrOptions { turn: 'step' | 'smooth'; angle: number; speed: number; tunnel: number; left: boolean; card: boolean; /** size of the picture relative to what the headset asks for */ sharp: number; /** takes light effects back when the picture is late */ auto: boolean }
export const VR_DEFAULTS: VrOptions = { turn: 'step', angle: 30, speed: 9, tunnel: 0.6, left: false, card: true, sharp: 1, auto: true };
const KEY = 'headset';
export function readVr(): VrOptions {
  const o = { ...VR_DEFAULTS }; try { const d = JSON.parse(localStorage.getItem(KEY) ?? '{}'); for (const k of Object.keys(o) as (keyof VrOptions)[]) if (typeof d[k] === typeof o[k]) (o as any)[k] = d[k]; } catch { /* nothing saved yet */ }
  if (o.turn !== 'smooth') o.turn = 'step'; if (![20, 30, 45].includes(o.angle)) o.angle = 30; o.speed = Math.min(16, Math.max(4, o.speed)); o.tunnel = Math.min(1, Math.max(0, o.tunnel)); o.sharp = Math.min(1.4, Math.max(0.6, o.sharp)); return o;
}
export function writeVr(o: VrOptions) { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* fine */ } }

/** The same speed in every direction, because the hand decides where the ship aims and the stick where it flies. Starts softly, stops quickly. */
export const tourFlight = (o: VrOptions): Flight => ({ ...FLIGHT, speed: o.speed, strafe: o.speed, boost: 1.6, accel: 5, coast: 6 });
