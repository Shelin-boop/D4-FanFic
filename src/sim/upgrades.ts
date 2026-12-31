/** Improvements from the workshops. Every chapter offers two, the player takes one. The effects are in arms.ts, enemy.ts, tow.ts and world.ts. */
export interface Upgrade { id: UpgradeId; name: string; what: string; icon: 'cutter' | 'gauss' | 'hound' | 'ship' | 'flare' | 'tow' }
export type UpgradeId = 'skipper' | 'barrel3' | 'magnet' | 'plating' | 'twin' | 'firecracker' | 'jumper' | 'breaker' | 'tank' | 'reserve' | 'foamer' | 'heatsink' | 'quiet' | 'flash' | 'rope' | 'ram';

export const UPGRADES: Record<'arrivals' | 'orchard' | 'laundry' | 'cold' | 'baths' | 'switchboard' | 'black' | 'haul', [Upgrade, Upgrade]> = {
  arrivals: [
    { id: 'skipper', name: 'Skipper coils', what: 'Cutter pulses bounce off walls, up to 2 times.', icon: 'cutter' },
    { id: 'barrel3', name: 'Third barrel', what: 'The Cutter fires 3 pulses instead of 2, for the same energy.', icon: 'cutter' },
  ],
  orchard: [
    { id: 'magnet', name: 'Pickup magnet', what: 'Boxes come to the ship from 24 m away instead of 8 m.', icon: 'ship' },
    { id: 'plating', name: 'Second hull layer', what: 'Every hit costs 20% less shield.', icon: 'ship' },
  ],
  laundry: [
    { id: 'twin', name: 'Twin launcher', what: 'Fires 2 Hounds and only takes 1 from your stock.', icon: 'hound' },
    { id: 'firecracker', name: 'Firecracker heads', what: 'Every Hound bursts into 8 small charges.', icon: 'hound' },
  ],
  cold: [
    { id: 'jumper', name: 'Jumper coil', what: 'Gauss slugs send an arc to 2 more machines within 12 m.', icon: 'gauss' },
    { id: 'breaker', name: 'Breaker slugs', what: 'Gauss slugs go through trunks and machines and hit whatever is behind them.', icon: 'gauss' },
  ],
  baths: [
    { id: 'tank', name: 'Bigger boost tank', what: 'Boost lasts twice as long.', icon: 'ship' },
    { id: 'reserve', name: 'Reserve cell', what: 'Once per checkpoint, an empty shield jumps back to 50.', icon: 'ship' },
  ],
  switchboard: [
    { id: 'foamer', name: 'Foam warheads', what: 'Hounds cover machines in foam. They move at a third of their speed for 5 seconds.', icon: 'hound' },
    { id: 'heatsink', name: 'Bigger capacitor', what: 'The Cutter needs half the energy and hits 25% harder.', icon: 'cutter' },
  ],
  black: [
    { id: 'quiet', name: 'Soft thrusters', what: 'Machines notice you from half the distance.', icon: 'ship' },
    { id: 'flash', name: 'Bright flares', what: 'Flares blind machines within 14 m for 4 seconds.', icon: 'flare' },
  ],
  haul: [
    { id: 'rope', name: 'Stiff tow line', what: 'The load on the line swings half as much.', icon: 'tow' },
    { id: 'ram', name: 'Reinforced bumper', what: 'Ramming hurts the machine 4 times as much, and you not at all.', icon: 'ship' },
  ],
};
