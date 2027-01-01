import { V3, v3 } from '../core/math';
import type { ShipKind } from '../level/types';
import type { Flight } from './config';
import type { TuneId } from './tuning';
import type { UpgradeId } from './upgrades';

/** How a ship differs from the Tern. The player's speed options count for every ship, these are factors on top. */
export interface ShipDef {
  name: string; radius: number; speed: number; strafe: number; boost: number; accel: number; coast: number; turn: number; /** factor on mouse movement */ look: number;
  shield: number; gauss: boolean; hounds: boolean; /** strength of one Cutter pulse */ cutter: number; /** null: as many as you like. Otherwise they come back one by one */ flares: { max: number; back: number } | null;
  /** muzzles in ship space */ guns: { cutter: V3[]; gauss: V3[]; hound: V3; /** right tube of the twin launcher */ twin: V3 };
  /** view: eye in the cockpit, distance and height from outside */ eye: V3; back: number; up: number;
}
export const SHIPS: Record<ShipKind, ShipDef> = {
  tern: { name: 'Tern', radius: 1.45, speed: 1, strafe: 1, boost: 1, accel: 15.5, coast: 5, turn: 1, look: 1, shield: 100, gauss: true, hounds: true, cutter: 1, flares: null, guns: { cutter: [v3(0.95, -0.35, -0.9), v3(-0.95, -0.35, -0.9), v3(0, -0.34, -1.6)], gauss: [v3(0.62, -0.55, -0.9), v3(-0.62, -0.55, -0.9)], hound: v3(0, -0.8, -0.8), twin: v3(0.86, 0.3, -0.7) }, eye: v3(0, 0.32, -0.25), back: 6.6, up: 1.6 },
  darter: { name: 'Darter', radius: 1.2, speed: 1.3, strafe: 1.35, boost: 1.1, accel: 24, coast: 8, turn: 1.25, look: 1, shield: 50, gauss: false, hounds: false, cutter: 0.55, flares: { max: 3, back: 12 }, guns: { cutter: [v3(0.36, -0.16, -1.5), v3(-0.36, -0.16, -1.5), v3(0, 0.1, -1.9)], gauss: [v3()], hound: v3(), twin: v3() }, eye: v3(0, 0.36, -0.55), back: 5.6, up: 1.5 },
  drayhorse: { name: 'Drayhorse', radius: 1.9, speed: 0.75, strafe: 0.68, boost: 1.05, accel: 5.5, coast: 1.7, turn: 0.62, look: 0.75, shield: 200, gauss: true, hounds: true, cutter: 1.3, flares: null, guns: { cutter: [v3(1.28, -0.67, -1.9), v3(-1.28, -0.67, -1.9), v3(0, 0.99, -1.2)], gauss: [v3(0.12, -1.06, -2), v3(-0.12, -1.06, -2)], hound: v3(0, -1.2, -1), twin: v3(0.62, -1.24, -1) }, eye: v3(0, 0.62, -1.0), back: 9, up: 2.5 },
};

/** Flight values of a ship: the player's options, the ship, and the improvements. */
export function fit(base: Flight, ship: ShipKind, has: (u: UpgradeId) => boolean, level: (t: TuneId) => number = () => 0): Flight {
  const s = SHIPS[ship], boost = 1 + (base.boost - 1) * s.boost;
  return { radius: s.radius, speed: base.speed * s.speed, strafe: base.strafe * s.strafe, boost, accel: s.accel, coast: s.coast, turnRate: base.turnRate * s.turn, rollRate: base.rollRate * s.turn, turnResponse: base.turnResponse, boostDrain: base.boostDrain * (has('tank') ? 0.5 : 1), boostFill: base.boostFill * (level('thrust') > 0 ? 2 : 1) };
}
