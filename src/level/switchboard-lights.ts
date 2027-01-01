import { Rng, V3, add, scale, v3 } from '../core/math';
import { GMID, GRAND, INN } from './switchboard-stairs';
import type { Rooms } from './switchboard-rooms';
import { HALOS } from './switchboard-things';
import { BAR, BAT, DRUMS, drumX } from './switchboard-wires';
import type { EmitterDef, LampDef, RGB } from './types';

// Live lamps, sparks, drips and steady noises of chapter 6. Everything that never changes is baked, see switchboard-rooms.ts.
const WARM: RGB = [1, 0.6, 0.28], GOLDEN: RGB = [1, 0.5, 0.1], SKY: RGB = [0.12, 0.7, 1], RED: RGB = [1, 0.07, 0.03], AMBER: RGB = [1, 0.42, 0.08];

export function lamps(R: Rooms): LampDef[] {
  const l: LampDef[] = [], put = (id: string, p: V3, color: RGB, power: number, range: number, o: Partial<LampDef> = {}) => { l.push({ id, p, color, power, range, ...o }); };
  // the desks of the operators have their own current, so there is a small warm island in the dark hall
  for (const s of [-1, 1]) { put('desk' + (s < 0 ? 0 : 1), v3(s * 6.5, -17.2, -36), WARM, 7, 8); put('desk' + (s < 0 ? 2 : 3), v3(s * 8.5, -16.4, -30.2), WARM, 7, 8); put('desk' + (s < 0 ? 4 : 5), v3(s * 9.5, -17.4, 43.6), WARM, 7, 8); }
  // above the two doors that matter first
  put('doorG', v3(-24.2, -7.4, 14), GOLDEN, 14, 11); put('doorA', v3(24.2, 8.4, -14), SKY, 14, 11);
  HALOS.forEach((z, i) => put('halo' + i, v3(0, 9.6, z), WARM, 42, 12, { on: false }));
  // light of the cables on the board
  put('boardG', v3(-9.5, 0, -42.5), GOLDEN, 16, 12, { on: false }); put('boardA', v3(9.5, 0, -42.5), SKY, 16, 12, { on: false }); put('master', v3(0, 17.5, -42.5), WARM, 34, 12, { on: false });
  // battery room and barrel: they get brighter with every part that carries light
  put('column', add(BAT, v3(7.5, 0, 0)), GOLDEN, 20, 12); put('column2', add(BAT, v3(-4, 5, 6.4)), GOLDEN, 14, 12);
  put('barrel0', v3(BAR.x0 + 4, BAR.y + 4, BAR.z), SKY, 14, 12); DRUMS.forEach((_, i) => put('barrel' + (i + 1), v3(drumX(i), BAR.y, BAR.z), SKY, 13, 12, { on: false })); put('lounge', v3(112.6, 1.4, -14), WARM, 13, 10); put('station', v3(117, 7, -14), SKY, 16, 12, { on: false });
  // recorded calls: red, and never quite still
  put('calls', v3(50, -11, 21), RED, 7, 10); put('chair', v3(50.9, -17.9, 22.2), WARM, 4, 6);
  // two lamps on the wall of the door log
  for (const s of [-1, 1]) put('log' + (s < 0 ? 0 : 1), v3(s * 4.4, -3, -67), WARM, 60, 14, { spot: v3(-s * 0.05, -0.55, -0.83), angle: 42, beam: 0.35 });
  put('logdesk', v3(-0.7, -18.2, -70.1), WARM, 5, 6);
  // when the water comes: red light in the hall, and one way out that is bright
  for (const [i, z] of [-28, 0, 28].entries()) for (const s of [-1, 1]) put('alarm' + (i * 2 + (s < 0 ? 0 : 1)), v3(s * 13, -9, z), RED, 26, 12, { on: false, flicker: 0.9 });
  for (const s of [-1, 1]) put('shelf' + (s < 0 ? 0 : 1), v3(s * 7.4, -11.5, -62), WARM, 14, 11);
  put('call', v3(0, 0, -45), [0.12, 1, 0.22], 22, 9, { on: false }); // next to the lamp of the line that rings
  put('surf', v3(0, -20, 0), [0.25, 0.95, 0.85], 34, 13, { on: false }); // rides on the water
  put('out', v3(0, 15, 58), [1, 0.8, 0.55], 220, 60, { on: false, spot: v3(0, -0.42, -0.9), angle: 26, beam: 0.9 });
  const every = (id: string, path: 'riser' | 'floor' | 'main', step: number, from: number, up: number, color: RGB, power: number, flicker: number) => { const c = R.paths[path]; for (let s = from, i = 0; s < c.len - 4; s += step, i++) { const a = c.at(s); put(id + i, add(a.p, v3(0, up, 0)), color, power, 12, { flicker: i % 3 === 1 ? flicker : 0 }); } };
  every('riser', 'riser', 17, 12, 3, AMBER, 16, 0.9); every('floor', 'floor', 24, 14, 2.4, WARM, 14, 1); every('main', 'main', 42, 16, 2, SKY, 14, 0.8);
  // the staircase: one lamp at each end, and one in every chandelier
  for (const [i, y] of [[0, 161], [4, 226]]) put('stairs' + i, v3(64, y, 84), WARM, 26, 12); for (const g of GRAND) put(g.lamp, v3(g.x, g.y - GMID, g.z), AMBER, 34, 15); put('stairs5', v3(71, 146.5, 84), WARM, 40, 16); put('gallery', add(INN.at(11).p, v3(0, 1.5, 0)), WARM, 5, 13);
  for (const s of [-1, 1]) { put('lock' + (s < 0 ? 0 : 1), v3(66 + s * 8, 328, -8), RED, 22, 12, { flicker: 0.9 }); put('lockA' + (s < 0 ? 0 : 1), v3(66 + s * 9, 326, 12), AMBER, 16, 12); }
  return l;
}

export function emitters(R: Rooms): EmitterDef[] {
  const l: EmitterDef[] = [], rng = new Rng(8), down = v3(0, -1, 0);
  // the ocean is already looking for a way in: drips below the aisle roofs and in the vault
  for (const [i, [x, y, z]] of ([[-22, 9.6, 31], [21, 9.6, 3], [-19, -4.9, -10], [23, -4.9, 24], [-5, 35, 21], [6, 34, -9], [18, 9.6, -34], [-24, -4.9, 41]] as const).entries()) l.push({ id: 'drip' + i, kind: 'drip', p: v3(x, y, z), rate: 1.4, size: 1.3 });
  // dust in the light of the nave
  for (const z of [-24, 4, 32]) l.push({ kind: 'dust', p: v3(0, 2, z), size: 2, rate: 1.4 });
  l.push({ kind: 'dust', p: v3(0, -10, -67), size: 1.2 }, { kind: 'dust', p: add(BAT, v3(8, 0, 0)), size: 1.4 });
  // loose cables
  for (const [i, [x, y, z]] of ([[-15.6, -7, 7], [15.6, 12.2, -21], [-13.2, 21, -46], [12.9, -5, -45]] as const).entries()) l.push({ id: 'loose' + i, kind: 'sparks', p: v3(x, y, z), d: down, rate: 0.45, size: 0.8 });
  l.push({ id: 'batspark', kind: 'sparks', p: add(BAT, v3(2.4, 7.6, 3)), d: down, rate: 0.6 }, { id: 'barspark', kind: 'sparks', p: v3(drumX(1) - BAR.half - 1, BAR.y + 8.4, BAR.z + 2), d: down, rate: 0.6 });
  // battery acid is warm
  for (const a of [0.8, 2.9, 5.2]) l.push({ kind: 'steam', p: v3(BAT.x + Math.sin(a) * 6.4, -19.8, BAT.z + Math.cos(a) * 6.4), rate: 0.35, size: 0.8 });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + 0.3; l.push({ kind: 'bubbles', p: v3(BAT.x + Math.sin(a) * 14.4, -17.5, BAT.z + Math.cos(a) * 14.4), rate: 0.5, size: 1.6 }); }
  // the breach: water dust at every opening of the hall
  for (const [i, [x, y, z, dx, dz]] of ([[-26, -13, 14, 1, 0], [26, 3, -14, -1, 0], [26, -13, 14, -1, 0], [0, -14, -48, 0, 1], [0, -11, -77, 0, 1.3], [-5, -14, -77, 0.2, 1], [5.5, -8, -77, -0.2, 1]] as const).entries()) l.push({ id: 'spray' + i, kind: 'steam', p: v3(x, y, z), d: v3(dx * 2.4, 0.5, dz * 2.4), rate: 2.2, size: 3, on: false });
  // on the way up
  for (const [n, step] of [['riser', 24], ['main', 30], ['floor', 40]] as const) { const c = R.paths[n]; for (let s = 16; s < c.len - 6; s += step) { const a = c.at(s), side = scale(v3(-a.t.z, 0, a.t.x).norm(), rng.next() < 0.5 ? -1 : 1); l.push(n === 'riser' ? { kind: 'steam', p: add(a.p, scale(side, 6)), d: add(scale(side, -1), v3(0, 0.4, 0)), rate: 0.7, size: 1.1 } : { kind: 'drip', p: add(a.p, v3(side.x * 2, 4, side.z * 2)), rate: 5, size: 1.6 }); } }
  for (const s of [-1, 1]) l.push({ kind: 'steam', p: v3(66 + s * 11.5, 314, -9), d: v3(-s, 0.6, 0), rate: 0.8, size: 1.3 });
  return l;
}

/** relays: before the power is back. relaysBusy: after it, switched by the script. */
export function hums(): { what: string; p: V3; off?: boolean }[] {
  const l: { what: string; p: V3; off?: boolean }[] = [];
  for (const s of [-1, 1]) for (const z of [-35, 0, 35]) for (const w of ['relays', 'relaysBusy']) l.push({ what: w, p: v3(s * 23, z ? -12 : 2, z) });
  l.push({ what: 'battery', p: BAT.clone() }, { what: 'relays', p: v3(116, 3, -14) }, { what: 'clock', p: v3(6.2, -18, -57) }, { what: 'clock', p: v3(-12.6, -18, -46) });
  return l;
}

/** Eleven places where a luggage tag can hide. All can be reached by the ship before the water comes. */
export const TAGS: V3[] = [
  v3(-10.4, -18.2, 47.3), // behind the reception
  v3(0, 13.4, -7), // above a chandelier
  v3(0.6, -18.3, -40.5), // between the desks and the board
  v3(24.7, -1.6, 47.1), // end of the east gallery
  v3(-34.3, 1.3, -29.6), // workshop, in the back corner
  v3(-65, -18.2, 27.2), // battery room, behind the column
  v3(drumX(1) + BAR.half + 1, BAR.y - BAR.r + 1.9, BAR.z), // in the gap between two sections of the barrel
  v3(119, 9.2, -19.4), // end station, under the ceiling
  v3(93.5, -11.4, 25.6), // the long way back
  v3(54.4, -18.3, 25.1), // message room, behind the chair
  v3(8.4, -18.3, -57.5), // door log, behind the clock
];
