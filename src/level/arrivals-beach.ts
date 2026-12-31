import { DECK, Room, SAND, SIGN, TAU, WALNUT, X, Y, Z, add, dirOf, floorRing, nX, nZ, pZ, scale, side, v3, Quat, V3 } from './arrivals-kit';
import { portalsA } from './arrivals-atrium';
import { M, addMat } from './materials';
import type { EmitterDef, LampDef, ThingDef } from './types';

/** The solarium: a beach under a lamp, with a painted sea all around. */
export const SC = v3(10, 0, -130), SR = 24, Sy0 = -12;
const SKY = addMat('plaster', 'arr-sky', { tint: [0.2, 0.42, 0.62] });
/** 77 x 17 m of painted sea, twice around the room */
const HORIZON = addMat('plaster', 'arr-horizon', { own: true, tile: 17, gloss: 0.25, albedo: [0.3, 0.42, 0.42] });
export const portalsS: Record<number, { hw: number; hh: number; c: number }> = { 3: { hw: 4, hh: 4, c: 1.2 }, 6: { hw: 3.6, hh: 3.6, c: 1.2 }, 9: portalsA[9] };

export function beach(r: Room, out: { things: ThingDef[]; emitters: EmitterDef[]; lamps: LampDef[] }) {
  const { b, rng } = r, SS = 2 * SR * Math.tan(Math.PI / 12), sfr = SR / Math.cos(Math.PI / 12) + 0.1; b.zone = Z.solarium;
  /* ---------------------------------------------------------------- walls: paintings between brass posts */
  for (let k = 0; k < 12; k++) {
    const { d, u } = side(k), c = add(SC, scale(d, SR)), o = add(c, v3(0, Sy0, 0)).addS(u, -SS / 2), P = portalsS[k], from = b.uv0.length;
    b.wall(o, u, Y, SS, 18, P ? { u: SS / 2, v: 10, ...P } : null, { mat: HORIZON });
    // side goes right to left as k grows, the picture runs on across the corners
    for (let i = from; i < b.uv0.length; i += 2) { b.uv0[i] = ((11 - k) * SS + b.uv0[i] * 17) / (6 * SS); b.uv0[i + 1] = Math.min(0.998, (b.uv0[i + 1] * 17) / 17.2 + 0.001); }
    r.at(add(c, v3(0, Sy0, 0)), scale(d, -1), () => {
      const e = SS / 2 - 0.65; b.box(v3(0, 0.2, 0.1), v3(e, 0.2, 0.12), WALNUT, { faces: 'YZ' }); b.box(v3(0, 0.46, 0.09), v3(e, 0.06, 0.14), M.brass, { faces: 'yYZ' });
      if (P) { b.frame(v3(0, 10, 0), pZ, P.hw, P.hh, P.c, 0.5, 0.5, M.brass); b.frame(v3(0, 10, 0), pZ, P.hw + 0.5, P.hh + 0.5, P.c + 0.2, 0.35, 0.22, WALNUT); return; }
      // footlights that shine up at the painting
      b.box(v3(0, 0.62, 0.62), v3(4.7, 0.16, 0.2), M.brass, { faces: 'xXzZY' }); b.quad(v3(-4.5, 0.8, 0.74), v3(4.5, 0.8, 0.74), v3(4.5, 0.8, 0.46), v3(-4.5, 0.8, 0.46), { mat: M.amber });
    });
    const cd = dirOf(((k + 0.5) * Math.PI) / 6); b.push(add(SC, scale(cd, sfr - 0.4)), Quat.look(cd)); b.box(v3(0, -3.5, 0), v3(0.42, 8.5, 0.55), WALNUT, { faces: 'xXZ' }); b.box(v3(0, -3.5, 0.55), v3(0.14, 8.5, 0.05), M.brass, { faces: 'xXZ' }); b.box(v3(0, -11.4, 0.05), v3(0.6, 0.6, 0.65), M.brass, { faces: 'xXZY' }); b.pop();
  }
  /* ---------------------------------------------------------------- floor: boards, sand, stage */
  floorRing(b, SC, 18.6, 0, Sy0 + 0.35, DECK, { wall: SR }); b.lathe(SC, [[18.6, Sy0], [18.6, Sy0 + 0.35]].reverse() as [number, number][], 48, WALNUT); b.lathe(SC, [[18.75, Sy0 + 0.36], [18.55, Sy0 + 0.36]], 72, M.brass, { flat: true, collide: false, dens: 1.5 });
  floorRing(b, SC, 8.9, 18.7, Sy0, SAND);
  // low dunes and the tracks of a rake that nobody has walked over
  for (const [a, R, s, h] of [[0.35, 14.6, 3.2, 0.42], [1.15, 12.4, 2.4, 0.3], [2.1, 15.2, 2.8, 0.4], [2.75, 12.2, 2.2, 0.28], [3.7, 14.8, 3, 0.45], [4.4, 12.6, 2.3, 0.3], [5.2, 15, 3.1, 0.42], [5.85, 12.3, 2.2, 0.25]] as const) { const d = dirOf(a); b.lathe(add(SC, add(scale(d, R), v3(0, Sy0, 0))), [[s, 0.005], [s * 0.72, h * 0.4], [s * 0.4, h * 0.85], [0.02, h]], 18, SAND, { dens: 2 }); }
  b.lathe(SC, [[9, Sy0], [9, Sy0 + 0.8], [6, Sy0 + 0.8]], 48, [M.marbleT, DECK]); b.lathe(SC, [[9.08, Sy0 + 0.68], [9.08, Sy0 + 0.84], [8.8, Sy0 + 0.84]], 48, M.brass, { dens: 1.5 });
  b.lathe(SC, [[6, Sy0 + 0.8], [5.8, Sy0 + 0.95], [4.2, Sy0 + 0.95], [2.2, Sy0 + 1.4], [1.5, Sy0 + 2.4], [1.1, -6.6], [2, -5.6], [2, -5.2], [0.05, -5.2]], 48, [M.brass, M.marbleB, M.teal, M.brass, M.brass, M.brass, M.dark, M.dark]);
  b.lathe(SC, [[9.03, Sy0 + 0.25], [9.03, Sy0 + 0.5]], 48, M.aqua, { flat: true });
  /* ---------------------------------------------------------------- sky */
  const domeS: [number, number][] = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2 - 0.12); domeS.push([Math.cos(a) * (i ? SR : sfr), 5 + Math.sin(a) * 19]); }
  b.lathe(SC, domeS.slice().reverse(), 48, [M.brass, SKY, SKY, SKY, SKY, SKY, SKY, WALNUT]); b.lathe(SC, [[0.05, 24], [domeS[8][0], domeS[8][1]]], 48, M.glass, { occlude: false }); b.lathe(SC, [[2.4, 23.9], [2.4, 21.5], [3, 21.5], [3.4, 23.6]].reverse() as [number, number][], 48, M.brass);
  for (let k = 0; k < 12; k++) { const d = dirOf(((k + 0.5) / 12) * TAU); for (let i = 0; i < 7; i++) b.cyl(add(SC, add(scale(d, domeS[i][0] - 0.2), v3(0, domeS[i][1], 0))), add(SC, add(scale(d, domeS[i + 1][0] - 0.2), v3(0, domeS[i + 1][1], 0))), 0.24, 5, M.brass, { dens: 1 }); }
  for (let k = 0; k < 12; k++) { const { d } = side(k); b.push(add(SC, add(scale(d, SR - 0.7), v3(0, 4.7, 0))), Quat.look(d)); b.box(v3(0, 0.1, 0.1), v3(4.6, 0.12, 0.55), M.brass, { faces: 'xXYZz' }); b.quad(v3(-4.4, -0.03, -0.35), v3(4.4, -0.03, -0.35), v3(4.4, -0.03, 0.55), v3(-4.4, -0.03, 0.55), { mat: M.warm }); b.pop(); }
  b.sign(v3(SC.x, 2.6, SC.z - SR + 0.3), pZ, 6.4, 0.75, 7); b.sign(v3(SC.x - SR + 0.3, 3.7, SC.z), X, 7, 0.8, 4); b.sign(v3(SC.x + SR - 0.3, 2.9, SC.z), nX, 6, 0.7, 5);

  /* ---------------------------------------------------------------- what stands on the beach */
  const spot = (a: number, R: number, f: () => void, y = Sy0, out = false) => { const d = dirOf(a); r.at(add(SC, add(scale(d, R), v3(0, y, 0))), scale(d, out ? 1 : -1), f); };
  const parasol = (x: number, z: number, tilt: number, tint: number) => { b.push(v3(x, 0, z), Quat.axis(0, 0, 1, tilt)); b.cyl(v3(0, -0.2, 0), v3(0, 2.75, 0), 0.035, 6, WALNUT, { collide: false, dens: 1 }); b.lathe(v3(0, 2.1, 0), [[1.55, -0.02], [1.1, 0.32], [0.55, 0.56], [0.03, 0.68]], 16, tint, { dens: 2 }); b.lathe(v3(0, 2.08, 0), [[0.03, 0.68], [0.55, 0.56], [1.1, 0.32], [1.55, -0.02]], 16, tint, { dens: 2, collide: false }); b.lathe(v3(0, 2.76, 0), [[0.05, 0], [0.08, 0.06], [0.02, 0.14]], 8, M.brass, { dens: 1, collide: false }); b.pop(); };
  const RED = addMat('cloth', 'arr-stripes', { tint: [2.3, 0.5, 0.35] }), n0 = 10;
  // pairs of loungers, every one with a card: reserved
  for (let k = 0; k < n0; k++) {
    const a = ((k + 0.35) / n0) * TAU; if ([0, 1, 2, 3].some((q) => q !== 2 && Math.abs(Math.sin(a / 2 - (q * Math.PI) / 4)) < 0.1)) continue;
    spot(a, 14, () => { for (const s of [-1, 1]) { r.loose('deck', s * 0.95, 0.02, 0, 0, 0.7); r.loose('paper', s * 0.95, 0.47, 0.35, 0, 0.8); } r.put('side', 0, 0, -0.7); r.loose(k % 3 ? 'coupe' : 'cup', 0, 0.57, -0.7, 0, 0.6); parasol(0, -0.9, k % 2 ? 0.1 : -0.13, k % 2 ? M.cloth : RED); if (k % 3 === 0) r.loose('hat3', 0.95, 0.72, -0.6, 0, 0.5); if (k % 3 === 1) { r.loose('bucket', 1.9, 0, 0.8); r.loose('starfish', 2.4, 0.05, 1.1, 0, 2, { q: Quat.axis(1, 0, 0, -1.5) }); } if (k % 2) r.loose('books', -0.3, 0, 1.2); else r.loose('swimring', -1.95, 0.02, 0.4); });
  }
  // the best sandcastle in the house: it looks like the hotel
  spot(2.45, 11.2, () => {
    const cone = (x: number, z: number, s: number, h: number) => { b.lathe(v3(x, 0, z), [[s, 0], [s * 0.86, h * 0.42], [s * 0.95, h * 0.42], [s * 0.95, h * 0.5], [s * 0.66, h * 0.5], [s * 0.56, h * 0.8], [s * 0.62, h * 0.8], [s * 0.1, h]], 12, SAND, { dens: 4 }); };
    cone(0, 0, 0.62, 1.75); cone(-0.95, 0.3, 0.42, 1.15); cone(0.9, 0.35, 0.45, 1.25); cone(-0.45, -0.8, 0.36, 0.9); cone(0.55, -0.85, 0.34, 0.85); b.lathe(v3(), [[2, 0], [1.85, 0.32], [1.6, 0.32], [1.5, 0.02]], 20, SAND, { dens: 4 }); r.loose('bucket', 2.4, 0, 0.5); r.loose('bucket', 1.9, 0, 1.6, 0, 3); r.loose('duck', 0, 0.33, 1.72, 0, 0.2, { s: 1.6 }); for (let i = 0; i < 7; i++) r.put(['cone', 'comb', 'thorny', 'spiral', 'harp', 'murex', 'starfish'][i], Math.sin(i * 0.9) * 1.73, 0.38, Math.cos(i * 0.9) * 1.73, i, { s: 0.7 });
  });
  // kiosk with a striped roof
  spot(0.55, 20.4, () => {
    for (const x of [-1.9, 0.1]) r.put('counter', x + 0.9, 0, 0.2); for (const s of [-1, 1]) b.box(v3(s * 2.15, 1.45, 0.4), v3(0.07, 1.45, 0.07), WALNUT, { faces: 'xXzZ', dens: 2 }); b.box(v3(0, 1.5, -1.9), v3(2.4, 1.5, 0.08), M.wood, { faces: 'xXYzZ' }); r.shelves(0, -1.82, 2.1, 0.3, [1.3, 1.9]);
    b.quad(v3(-2.5, 2.7, 1.2), v3(2.5, 2.7, 1.2), v3(2.5, 3.35, -2), v3(-2.5, 3.35, -2), { mat: RED, dens: 2 }); b.quad(v3(-2.5, 3.33, -2), v3(2.5, 3.33, -2), v3(2.5, 2.68, 1.2), v3(-2.5, 2.68, 1.2), { mat: RED, dens: 2, collide: false }); b.box(v3(0, 2.62, 1.2), v3(2.5, 0.16, 0.02), RED, { dens: 2 }); r.strip(0, 2.75, -1.8, 1.9, 0.06);
    r.along(['bottle2', 'bottle4', 'bottle1', 'bottle2', 'bottle4', 'bottle3', 'bottle2'], -1.9, 1.9, 1.3, -1.66); r.along(['coupe', 'coupe', 'coupe', 'coupe', 'duck', 'coupe', 'coupe', 'coupe'], -1.9, 1.9, 1.9, -1.66, 0, 0.3, ); r.put('register', 1.1, 1.1, 0.1); r.put('cake', -0.9, 1.1, 0.2); r.put('cloche', -0.9, 1.24, 0.2); r.loose('coupe', 0.2, 1.1, 0.3); for (const x of [-1.4, -0.3, 0.9]) r.loose('stool', x, 0, 1.35); r.loose('beachball', 2.9, 0, 0.4); r.loose('beachball', 3.3, 0, 0.9); r.put('menu', -3, 0, 0.8, 0.2);
  }, Sy0 + 0.35);
  // changing cabins
  spot(5.75, 21.2, () => { for (let i = 0; i < 4; i++) { const x = -3.3 + i * 2.2, m = i % 2 ? RED : M.cloth; for (const s of [-1, 1]) b.box(v3(x + s * 0.9, 1.35, -0.6), v3(0.05, 1.35, 0.85), m, { faces: 'xX', dens: 2 }); b.box(v3(x, 1.35, -1.4), v3(0.9, 1.35, 0.04), WALNUT, { faces: 'zZ', dens: 2 }); b.box(v3(x, 2.35, 0.25), v3(0.95, 0.35, 0.04), m, { faces: 'zZyY', dens: 2 }); b.quad(v3(x - 1.05, 2.7, 0.35), v3(x + 1.05, 2.7, 0.35), v3(x + 1.05, 3.2, -0.6), v3(x - 1.05, 3.2, -0.6), { mat: WALNUT, dens: 2 }); b.quad(v3(x + 1.05, 2.7, -1.55), v3(x - 1.05, 2.7, -1.55), v3(x - 1.05, 3.2, -0.6), v3(x + 1.05, 3.2, -0.6), { mat: WALNUT, dens: 2 }); if (i !== 2) r.put('door', x, 0, 0.18, 0, { fixed: true, s: 0.88 }); else { r.put('bench', x, 0, -0.9); r.loose('hat1', x, 0.52, -0.9); r.loose('case3', x + 0.4, 0, -0.4); } } r.loose('duck', 0.4, 0, 1.2, 0, 1, { s: 1.6 }); }, Sy0 + 0.35);
  // the chair of the Lifeguard, who has the day off
  spot(3.55, 17.2, () => { for (const s of [-1, 1]) for (const z of [-0.7, 0.7]) b.cyl(v3(s * 0.75, 0, z * 1.2), v3(s * 0.45, 3.1, z * 0.6), 0.06, 6, WALNUT, { dens: 1 }); b.box(v3(0, 3.1, 0), v3(0.6, 0.06, 0.55), WALNUT, { dens: 2 }); b.box(v3(0, 3.7, -0.5), v3(0.6, 0.55, 0.05), WALNUT, { dens: 2 }); for (let i = 0; i < 6; i++) b.box(v3(0, 0.45 + i * 0.45, 0.86 - i * 0.075), v3(0.62 - i * 0.03, 0.035, 0.04), WALNUT, { faces: 'yYzZ', dens: 1 }); b.push(v3(0, 1.4, 0)); parasol(0, -0.35, 0.05, M.cloth); b.pop(); r.put('hat4', 0, 3.16, 0); r.put('swimring', 0.95, 1.2, 0.5, 1.4, { q: Quat.axis(0, 0, 1, 1.3) }); });
  // palms in the sand and along the boards
  for (const [a, R, s] of [[0.12, 12.2, 1.7], [0.95, 16.8, 1.9], [1.5, 16.6, 1.4], [1.95, 17.3, 1.8], [2.95, 16.4, 1.6], [3.3, 12.4, 1.5], [4.15, 17, 1.9], [4.62, 16.6, 1.4], [5.05, 12.4, 1.7], [6.05, 16.8, 1.6]] as const) spot(a, R, () => { r.put('palm', 0, -0.05, 0, a * 3, { s, fixed: true }); r.loose('fern', 0.7, 0, 0.3, a, 1); if (s > 1.65) r.loose('blade', -0.5, 0, 0.5, a, 1); });
  for (let k = 0; k < 12; k++) if (k % 3) spot((k * Math.PI) / 6, 22.3, () => { r.put('pot', -5.2, 0, -0.2); r.put(k % 2 ? 'broad' : 'topiary', -5.2, 0.61, -0.2); if (k !== 11 && k !== 1) { r.loose('sidechair', -1, 0, 0, 0, 1); r.put('table', 0, 0, 0); r.loose('sidechair', 1, 0, 0, 0, 1); r.put('tablelamp', 0, 0.74, 0, 0, { s: 0.8 }); } }, Sy0 + 0.35);
  // shells in the sand
  for (let i = 0; i < 26; i++) { const a = rng.range(0, TAU), R = rng.range(9.6, 18); r.props.push({ m: ['cone', 'comb', 'spiral', 'murex', 'thorny', 'starfish', 'harp', 'helmetshell'][i % 8], p: add(SC, v3(Math.sin(a) * R, Sy0 + (i % 8 === 5 ? 0.04 : i % 8 === 7 ? 0 : 0.07), Math.cos(a) * R)), q: i % 8 === 5 ? Quat.axis(1, 0, 0, -Math.PI / 2) : Quat.axis(0, 1, 0, a * 5) }); }
  for (const [a, R] of [[0.7, 10.6], [1.8, 11], [4.9, 16.3], [3.9, 11.5], [5.5, 11.6]] as const) spot(a, R, () => { r.loose('beachball', 0, 0, 0); });
  // sign on a post, and the first water feature: a drip from the painted sky into a bucket
  spot(4.95, 18.0, () => { for (const s of [-1, 1]) b.cyl(v3(s * 2.3, 0, 0), v3(s * 2.3, 2.3, 0), 0.06, 6, M.brass, { dens: 1 }); b.sign(v3(0, 1.95, 0), pZ, 5.2, 0.52, SIGN.beach); });
  spot(1.32, 13.2, () => { r.put('bucket', 0, 0, 0, 0, { s: 1.5 }); b.cyl(v3(0.9, 0, 0), v3(0.9, 0.9, 0), 0.03, 6, M.brass, { dens: 1, collide: false }); b.push(v3(0.9, 1.05, 0), Quat.axis(1, 0, 0, -0.25)); b.sign(v3(), pZ, 1.5, 0.16, SIGN.water); b.pop(); out.emitters.push({ kind: 'drip', p: b.w(v3(0, 22, 0)), rate: 1.2, size: 1 }); });
  void nZ; void ({} as V3);
}
