import type { Actor, Lamp, P3, Scene } from './types';

// Places in the last room of the station, see AT in src/level/black.ts.
const GATE: P3 = [16, -76, -265], SOCKET: P3 = [7.2, -76.1, -258.6], SHIP: P3 = [16, -76, -252];
const ship = (p: P3 = SHIP, look: P3 = GATE): Actor => ({ model: 'darter', way: [{ t: 0, p, look }] });
/** Biscuit's box in the socket on the wall, face towards the room. */
const plugged = (face: string, talks = true): Actor[] => [{ model: 'biscuit', scale: 1.5, turn: [0, 90, 0], way: [{ t: 0, p: SOCKET, look: SHIP }] }, { model: face, scale: 1.5, turn: [0, 90, 0], talks: talks ? 'biscuit' : undefined, way: [{ t: 0, p: SOCKET, look: SHIP }] }];
/** Biscuit's box in its place between the instruments: a close-up in the dark cockpit. */
const seat = (face: string): Actor[] => [{ model: 'biscuit', way: [{ t: 0, p: [0, 0, 0], look: [0, 0, -1] }] }, { model: face, talks: 'biscuit', way: [{ t: 0, p: [0, 0, 0], look: [0, 0, -1] }] }, { model: 'seat', way: [{ t: 0, p: [0, 0, 0], look: [0, 0, -1] }] }];
const cockpit: Lamp[] = [{ p: [0.7, 0.9, 0.9], color: [1, 0.72, 0.42], power: 1.5, range: 4 }, { p: [-0.9, 0.3, 0.8], color: [0.3, 0.8, 0.75], power: 0.7, range: 4 }];
const glow: Lamp = { p: [7.9, -76, -258.6], color: [0.35, 1, 0.8], power: 3.2, range: 9 }, beam: Lamp = { p: [16, -76, -255.5], color: [1, 0.9, 0.75], power: 9, range: 17 };

export const scenes: Scene[] = [{
  id: 'black.biscuit', music: 'farewell', shots: [
    // the gate, the ship, the socket on the wall
    { dur: 10, fov: 56, cam: [{ t: 0, p: [25.2, -79.6, -246.5], look: [12.5, -75.6, -261] }, { t: 10, p: [24, -78.8, -248], look: [12, -75.8, -260] }], actors: [ship()], lamps: [beam], lines: [[1.6, 'black.biscuit.1'], [2.8, 'black.biscuit.2'], [5, 'black.biscuit.3'], [7.6, 'black.biscuit.4']] },
    // inside: Biscuit on its shelf
    { stage: 'void', dur: 9, fov: 30, exposure: 1, cam: [{ t: 0, p: [0.42, 0.1, 1.75], look: [0.02, 0, 0.1] }, { t: 9, p: [0.24, 0.06, 1.5], look: [0, 0, 0.1] }], actors: seat('face-calm'), lamps: cockpit, lines: [[0.4, 'black.biscuit.5'], [2.8, 'black.biscuit.6']] },
    // what it is talking about
    { dur: 8, fov: 42, cam: [{ t: 0, p: [14.4, -74.6, -254.2], look: [7.4, -76.4, -259.6] }, { t: 8, p: [11.2, -75.3, -256.6], look: [7.3, -76.2, -259] }], actors: [ship()], lamps: [{ ...beam, p: [13, -75.6, -255.6], power: 6 }], lines: [[0.4, 'black.biscuit.7']] },
    { stage: 'void', dur: 11, fov: 28, exposure: 1, cam: [{ t: 0, p: [-0.3, 0.06, 1.7], look: [0, 0, 0.1] }, { t: 11, p: [-0.12, 0.03, 1.32], look: [0, 0, 0.1] }], actors: seat('face-brave'), lamps: cockpit, lines: [[1.6, 'black.biscuit.8'], [5.6, 'black.biscuit.9'], [8, 'black.biscuit.10']] },
    // out of the ship, into the socket
    { dur: 11, fov: 46, cam: [{ t: 0, p: [13.6, -77.8, -262], look: [12.4, -76.2, -256] }, { t: 11, p: [12.4, -76.9, -261.8], look: [8.2, -76.1, -258.4] }], actors: [ship([14.6, -76, -254.6], [7.2, -76.1, -258.6]),
        { model: 'biscuit', scale: 1.5, turn: [0, 90, 0], way: [{ t: 0, p: [12.9, -76.3, -255.6], look: SOCKET }, { t: 5, p: [8.4, -76, -258.4], look: SOCKET }, { t: 6.4, p: SOCKET, look: [0, -76, -258] }] }, { model: 'face-brave', talks: 'biscuit', scale: 1.5, turn: [0, 90, 0], way: [{ t: 0, p: [12.9, -76.3, -255.6], look: SOCKET }, { t: 5, p: [8.4, -76, -258.4], look: SOCKET }, { t: 6.4, p: SOCKET, look: [0, -76, -258] }] }],
      lamps: [{ ...beam, p: [12, -75.4, -256.6], power: 7 }, { ...glow, show: [6.5], flicker: true }], lines: [[7.2, 'black.biscuit.11']], sounds: [[6.4, 'plug.in']] },
    // it holds
    { dur: 8, fov: 30, cam: [{ t: 0, p: [11.2, -76.4, -257], look: [7.4, -76.1, -258.6] }, { t: 8, p: [10.2, -76.3, -257.6], look: [7.4, -76.1, -258.6] }], actors: plugged('face-brave'), lamps: [glow], shake: 0.12, do: [[0.6, (w) => { w.thing('gate').data.open = 1; }]], lines: [[3.4, 'black.biscuit.12']], sounds: [[0.4, 'lever'], [0.7, 'gate.up']] },
    // from the other side: the gate goes up, a small green light stays behind
    { dur: 9, fov: 52, fadeOut: 0.8, cam: [{ t: 0, p: [18.6, -80, -279], look: [14, -77, -262] }, { t: 9, p: [17.6, -79.4, -281], look: [13.4, -76.4, -262] }], actors: [ship(), ...plugged('face-calm', false)], lamps: [beam, glow] },
  ],
}];
