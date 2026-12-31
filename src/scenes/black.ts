import type { Actor, Lamp, P3, Scene } from './types';

// Places in the last room of the station, see AT in src/level/black.ts.
const GATE: P3 = [16, -76, -265], SOCKET: P3 = [7.2, -76.1, -258.6], SHIP: P3 = [16, -76, -252];
/** Zone of the gate room. Its old lamps go down when the station's power fails, and stay down. */
const ROOM = 7;
const ship = (p: P3 = SHIP, look: P3 = GATE): Actor => ({ model: 'darter', way: [{ t: 0, p, look }] });
/** Biscuit's box in the socket on the wall, face towards the room. */
const plugged = (face: string, talks = true): Actor[] => [{ model: 'biscuit', scale: 1.5, turn: [0, 90, 0], way: [{ t: 0, p: SOCKET, look: SHIP }] }, { model: face, scale: 1.5, turn: [0, 90, 0], talks: talks ? 'biscuit' : undefined, way: [{ t: 0, p: SOCKET, look: SHIP }] }];
/** Biscuit's box in its place between the instruments: a close-up in the dark cockpit. */
const seat = (face: string): Actor[] => [{ model: 'biscuit', way: [{ t: 0, p: [0, 0, 0], look: [0, 0, -1] }] }, { model: face, talks: 'biscuit', way: [{ t: 0, p: [0, 0, 0], look: [0, 0, -1] }] }, { model: 'seat', way: [{ t: 0, p: [0, 0, 0], look: [0, 0, -1] }] }];
const cockpit: Lamp[] = [{ p: [0.7, 0.9, 0.9], color: [1, 0.72, 0.42], power: 0.9, range: 4 }, { p: [-0.9, 0.3, 0.8], color: [0.3, 0.8, 0.75], power: 0.7, range: 4 }];
const glow: Lamp = { p: [9.3, -75.7, -258.4], color: [0.35, 1, 0.8], power: 0.8, range: 9 }, beam: Lamp = { p: [16, -76, -255.5], color: [1, 0.86, 0.66], power: 3.2, range: 17 };

const JUNO: P3 = [-9, -10.05, 10.4];
export const scenes: Scene[] = [{
  // the way the station saw it: gate, slipway, and somebody lying at the edge of the water
  id: 'black.intro', music: 'black', shots: [
    { dur: 7, fov: 58, fadeIn: 2, title: { t: 1.4, dur: 5, text: '7. The Black Level', sub: 'Not on the lift buttons.' }, cam: [{ t: 0, p: [3, 3.4, -18], look: [0, -3.5, 26] }, { t: 7, p: [-1, 1, 1], look: [-6, -9.5, 16] }],
      do: [[0, (w) => { w.power(0, 0.35, 0); w.lamp('beaconH').on = false; }], [1.2, (w) => { w.lamp('beaconH').on = true; }]], sounds: [[0, 'water.deep'], [1.2, 'lever'], [4.4, 'water.drip']] },
    { dur: 7.5, fov: 48, fadeOut: 1.4, cam: [{ t: 0, p: [6, -10.3, 23], look: [-9, -9, 12] }, { t: 7.5, p: [-3.6, -9.5, 17.6], look: [-9, -9.7, 10.6] }], actors: [{ model: 'suit', turn: [-90, 0, 0], way: [{ t: 0, p: JUNO, look: [0, 0, 0] }] }], lamps: [{ p: [-9.3, -9.3, 9.2], color: [1, 0.92, 0.75], power: 1.2, range: 5, flicker: true }],
      do: [[7.4, (w) => { w.power(0, 0.02, 0); w.lamp('beaconH').on = false; }]], sounds: [[1, 'water.hit'], [4, 'water.drip'], [6, 'water.drip']] },
  ],
}, {
  id: 'black.biscuit', music: 'farewell', shots: [
    // the gate, the ship, the socket on the wall
    { dur: 10, fov: 56, cam: [{ t: 0, p: [25.2, -79.6, -246.5], look: [12.5, -75.6, -261] }, { t: 10, p: [24, -78.8, -248], look: [12, -75.8, -260] }], actors: [ship()], lamps: [beam], do: [[0, (w) => { w.power(ROOM, 0.24, 0.05); w.lamp('biscuit').on = false; }]], lines: [[1.6, 'black.biscuit.1'], [2.8, 'black.biscuit.2'], [5, 'black.biscuit.3'], [7.6, 'black.biscuit.4']] },
    // inside: Biscuit on its shelf
    { stage: 'void', dur: 9, fov: 30, exposure: 1, cam: [{ t: 0, p: [0.42, 0.1, 1.75], look: [0.02, 0, 0.1] }, { t: 9, p: [0.24, 0.06, 1.5], look: [0, 0, 0.1] }], actors: seat('face-calm'), lamps: cockpit, lines: [[0.4, 'black.biscuit.5'], [2.8, 'black.biscuit.6']] },
    // what it is talking about
    { dur: 8, fov: 42, cam: [{ t: 0, p: [14.4, -74.6, -254.2], look: [7.4, -76.4, -259.6] }, { t: 8, p: [11.2, -75.3, -256.6], look: [7.3, -76.2, -259] }], actors: [ship()], lamps: [{ ...beam, p: [13, -75.6, -255.6], power: 1.8 }], lines: [[0.4, 'black.biscuit.7']] },
    { stage: 'void', dur: 11, fov: 28, exposure: 1, cam: [{ t: 0, p: [-0.3, 0.06, 1.7], look: [0, 0, 0.1] }, { t: 11, p: [-0.12, 0.03, 1.32], look: [0, 0, 0.1] }], actors: seat('face-brave'), lamps: cockpit, lines: [[1.6, 'black.biscuit.8'], [5.6, 'black.biscuit.9'], [8, 'black.biscuit.10']] },
    // Biscuit is in the socket, the ship backs away
    { dur: 10, fov: 46, cam: [{ t: 0, p: [12.2, -76.9, -262], look: [8.8, -76.2, -258] }, { t: 10, p: [12.6, -77.2, -262.2], look: [9.8, -76.1, -257.4] }], actors: [{ model: 'darter', way: [{ t: 0, p: [11.6, -76, -256.8], look: SOCKET }, { t: 2, p: [11.6, -76, -256.8], look: SOCKET }, { t: 10, p: [14.6, -75.9, -254.6], look: [8.4, -76.1, -258.4] }] }, plugged('face-brave')[0], { ...plugged('face-brave')[1], show: [1.2], flicker: true }],
      lamps: [{ ...beam, p: [10.8, -74.8, -256], power: 0.7 }, { ...glow, show: [1.2], flicker: true }], do: [[0.7, (w) => { w.lamp('lever').on = false; }]], lines: [[2.6, 'black.biscuit.11']], sounds: [[0.5, 'plug.in']] },
    // it holds
    { dur: 8, fov: 30, cam: [{ t: 0, p: [11.4, -76.4, -257], look: [7.4, -76.1, -258.75] }, { t: 8, p: [10.4, -76.3, -257.6], look: [7.4, -76.1, -258.75] }], actors: plugged('face-brave'), lamps: [{ ...glow, power: 0.45 }], shake: 0.12, do: [[0.6, (w) => { w.thing('gate').data.open = 1; }]], lines: [[3.4, 'black.biscuit.12']], sounds: [[0.4, 'lever'], [0.7, 'gate.up']] },
    // from the other side: the gate is open, a small green light stays behind
    { dur: 9, fov: 52, fadeOut: 0.8, cam: [{ t: 0, p: [20.2, -78.8, -270.4], look: [12, -76, -258] }, { t: 9, p: [20.3, -78.5, -273.4], look: [12.6, -75.9, -258] }], actors: [ship(), ...plugged('face-calm', false)], lamps: [{ ...beam, p: [16, -75.6, -256], power: 2, range: 24 }, { ...glow, power: 1.6 }] },
  ],
}];
