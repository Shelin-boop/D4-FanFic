import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { LevelBuilder, Path, oct, tunnel } from './builder';
import { M } from './materials';
import type { Chapter } from './chapter';
import { ArrivalsScript } from './arrivals-script';
import type { LevelDef, MirrorDef } from './types';

const TAU = Math.PI * 2;
export const Z = { dock: 0, atrium: 1, chute: 2, solarium: 3, staff: 4, duct: 5, hall: 6, exit: 7 } as const;

/** Level 1, "Arrivals". Geometry, bake lights and everything the simulation needs to know. */
export function buildArrivals(): LevelDef {
  const b = new LevelBuilder();
  const rng = new Rng(63);
  const zones: LevelDef['zones'] = [];
  const X = v3(1, 0, 0), Y = v3(0, 1, 0), nX = v3(-1, 0, 0), nZ = v3(0, 0, -1), pZ = v3(0, 0, 1);

  /* ------------------------------------------------------------ helpers */
  /** wall k of a 12-sided room: outward direction, tangent (left to right seen from inside) */
  const side = (k: number) => { const a = (k * Math.PI) / 6, d = v3(Math.sin(a), 0, Math.cos(a)); return { d, u: cross(Y, d).mul(-1) }; };
  const leaves = (c: V3, r: number, n: number, up = 0.6) => {
    for (let i = 0; i < n; i++) {
      const a = rng.range(0, TAU), rr = r * Math.sqrt(rng.next()), s = rng.range(0.7, 1.5);
      const p = add(c, v3(Math.cos(a) * rr, 0, Math.sin(a) * rr));
      const dir = v3(Math.cos(a), up + rng.range(0, 0.8), Math.sin(a)).norm(), sd = cross(dir, rng.dir()).norm().mul(s * 0.5);
      const tip = add(p, scale(dir, s * 1.6));
      b.quad(sub(p, sd), add(p, sd), add(tip, sd), sub(tip, sd), { mat: M.leaf, collide: false, occlude: false, dens: 0.8 });
    }
  };
  const planterBox = (c: V3, h: V3, q: Quat) => {
    b.push(c, q);
    b.box(v3(), h, M.teal, { faces: 'xXzZy' });
    b.box(v3(0, h.y, 0), v3(h.x + 0.06, 0.08, h.z + 0.06), M.brass);
    for (let x = -h.x + 0.5; x < h.x; x += 0.9) leaves(v3(x, h.y + 0.05, 0), h.z * 0.8, 3);
    b.pop();
  };

  /* ------------------------------------------------------------ atrium */
  b.zone = Z.atrium;
  zones[Z.atrium] = { name: 'Atrium', air: 'ice', echo: 'hall', dust: 0.011, probe: v3(12, 4, 12), exposure: 1, gain: 1, sun: { c: v3(0, 10, 0), h: v3(34, 25, 34) } };
  const AR = 32, AS = 2 * AR * Math.tan(Math.PI / 12), Ay0 = -14;
  const portalsA: Record<number, { hw: number; hh: number; c: number }> = {
    0: { hw: 7, hh: 5.5, c: 2 }, 3: { hw: 4, hh: 4, c: 1.2 }, 6: { hw: 6, hh: 6, c: 2 }, 9: { hw: 5.5, hh: 4.5, c: 1.8 },
  };
  for (let k = 0; k < 12; k++) {
    const { d, u } = side(k), o = scale(d, AR).addS(u, -AS / 2), P = portalsA[k];
    b.wall(add(o, v3(0, Ay0, 0)), u, Y, AS, 3, null, { mat: M.teal });
    b.wall(add(o, v3(0, -11, 0)), u, Y, AS, 16, P ? { u: AS / 2, v: 8, ...P } : null, { mat: M.panel });
    b.wall(add(o, v3(0, 6, 0)), u, Y, AS, 13, null, { mat: M.panel });
    const c = scale(d, AR), q = Quat.look(d);
    if (P) {
      b.frame(add(c, v3(0, -3, 0)), scale(d, -1), P.hw, P.hh, P.c, 0.7, 0.5, M.brass);
    } else {
      // niche lights and art between the pilasters
      b.push(add(c, v3(0, -3.5, 0)), q);
      b.box(v3(0, 0, 0.12), v3(5.4, 4.2, 0.14), M.wood, { faces: 'xXyYZ' });
      b.quad(v3(-4.6, 3.1, 0.3), v3(4.6, 3.1, 0.3), v3(4.6, 3.6, 0.3), v3(-4.6, 3.6, 0.3), { mat: M.warm });
      b.box(v3(0, -3.8, 0.5), v3(4.8, 0.2, 0.5), M.brass);
      b.pop();
    }
    // upper light slots
    b.push(add(c, v3(0, 12, 0)), q);
    for (const x of [-4.4, 0, 4.4]) {
      b.box(v3(x, 0, 0.15), v3(0.9, 4.4, 0.16), M.brass, { faces: 'xXyYZ' });
      b.quad(v3(x - 0.45, -4, 0.34), v3(x + 0.45, -4, 0.34), v3(x + 0.45, 4, 0.34), v3(x - 0.45, 4, 0.34), { mat: M.warm });
    }
    b.pop();
    // pilaster in the corner
    const a = ((k + 0.5) * Math.PI) / 6, cr = AR / Math.cos(Math.PI / 12), cd = v3(Math.sin(a), 0, Math.cos(a));
    b.push(scale(cd, cr - 0.4), Quat.look(cd));
    b.box(v3(0, 2, 0), v3(0.95, 16, 0.9), M.panel, { faces: 'xXZ' });
    b.box(v3(0, -13, 0.1), v3(1.2, 1, 1), M.brass, { faces: 'xXZY' });
    b.box(v3(0, 17.4, 0.1), v3(1.2, 0.6, 1.1), M.brass, { faces: 'xXZy' });
    b.pop();
  }
  // floor with pool
  const ring12 = (r0: number, r1: number, y: number, mat: number, up: boolean, z = v3(), seg = 24) =>
    b.lathe(z, up ? [[r1, y], [r0, y]] : [[r0, y], [r1, y]], seg, mat, { flat: true });
  const floorR = AR / Math.cos(Math.PI / 12) + 0.1;
  ring12(25, floorR, Ay0, M.wood, true); ring12(15, 25, Ay0, M.tile, true);
  b.lathe(v3(), [[15, Ay0], [15, Ay0 + 0.9], [14, Ay0 + 0.9], [14, Ay0 + 0.4]], 48, [M.brass, M.tile, M.tile]);
  b.lathe(v3(), [[14, Ay0 + 0.45], [2.4, Ay0 + 0.45]], 48, M.water, { flat: true });
  // balcony ring
  const bi = 24.5;
  b.lathe(v3(), [[floorR, 6], [bi, 6]], 48, M.tile, { flat: true });
  b.lathe(v3(), [[bi, 5], [floorR, 5]], 48, M.panel, { flat: true });
  b.lathe(v3(), [[bi, 6.2], [bi, 5]], 48, M.brass);
  for (let k = 0; k < 24; k++) {
    const a = ((k + 0.5) / 24) * TAU, d = v3(Math.sin(a), 0, Math.cos(a));
    if (k % 2) planterBox(add(scale(d, bi + 0.7), v3(0, 6.6, 0)), v3(2.9, 0.6, 0.55), Quat.look(d));
    // downlights under the balcony
    const c = scale(d, 28), t = cross(Y, d);
    b.push(add(c, v3(0, 4.96, 0)), Quat.basis(t, v3(0, 1, 0), cross(t, Y)));
    b.quad(v3(-1.3, 0, -0.25), v3(1.3, 0, -0.25), v3(1.3, 0, 0.25), v3(-1.3, 0, 0.25), { mat: M.warm });
    b.pop();
  }
  // dome and skylight
  const domeProf: [number, number][] = [[17, 28.5], [22, 26.5], [27.5, 23], [31.2, 19], [floorR, 18]];
  b.lathe(v3(), domeProf, 48, [M.panel, M.panel, M.panel, M.brass]);
  b.lathe(v3(), [[18.2, 28.1], [17.9, 27.5], [16.5, 27.7], [16.5, 28.9], [17.2, 28.9]].reverse() as [number, number][], 48, M.brass, {});
  const glass: [number, number][] = [[0.6, 34], [6, 33.4], [11.5, 31.8], [17, 28.5]];
  b.lathe(v3(), glass, 48, M.glass, { occlude: false });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * TAU, d = v3(Math.sin(a), 0, Math.cos(a));
    for (let i = 0; i < glass.length - 1; i++) b.cyl(add(scale(d, glass[i][0]), v3(0, glass[i][1] - 0.1, 0)), add(scale(d, glass[i + 1][0]), v3(0, glass[i + 1][1] - 0.1, 0)), 0.22, 5, M.brass, { collide: false, dens: 1 });
  }
  for (let k = 0; k < 12; k++) {
    // ribs on the solid part of the dome
    const a = ((k + 0.5) / 12) * TAU, d = v3(Math.sin(a), 0, Math.cos(a));
    for (let i = 0; i < domeProf.length - 2; i++) b.cyl(add(scale(d, domeProf[i][0] - 0.1), v3(0, domeProf[i][1] - 0.1, 0)), add(scale(d, domeProf[i + 1][0] - 0.1), v3(0, domeProf[i + 1][1] - 0.1, 0)), 0.45, 6, M.brass, { dens: 1 });
  }
  // central column with hanging gardens
  b.lathe(v3(), [[3, Ay0], [3, -8], [2.2, -7], [2.2, 20], [3.4, 23], [0.2, 25]], 32, [M.teal, M.brass, M.panel, M.brass, M.brass]);
  for (const [y, r] of [[-6, 7], [3, 5.6], [12, 4.4]] as const) {
    b.lathe(v3(), [[2.2, y - 1.6], [r - 0.6, y - 0.5], [r, y], [r, y + 0.7], [r - 0.35, y + 0.7], [r - 0.35, y + 0.35], [2.2, y + 0.35]], 40, [M.panel, M.brass, M.teal, M.brass, M.teal, M.dark]);
    for (let i = 0; i < 26; i++) { const a = rng.range(0, TAU), rr = rng.range(2.8, r - 0.8); leaves(v3(Math.sin(a) * rr, y + 0.35, Math.cos(a) * rr), 0.5, 3); }
    b.lathe(v3(), [[r - 0.9, y - 0.62], [r - 1.4, y - 0.78]].reverse() as [number, number][], 40, M.warm, {});
  }
  // reception desk with an unreasonably large bell
  b.push(v3(17.5, Ay0, 10.1), Quat.look(v3(17.5, 0, 10.1).norm()));
  b.box(v3(0, 1.1, 0), v3(4.2, 1.1, 1.1), M.wood, { faces: 'xXYzZ' });
  b.box(v3(0, 2.3, 0), v3(4.5, 0.12, 1.4), M.brass);
  b.lathe(v3(0, 2.42, 0), [[1.35, 0], [1.35, 0.15], [1.2, 0.3], [1.05, 0.8], [0.65, 1.2], [0.2, 1.35], [0.2, 1.6], [0.02, 1.62]], 32, M.brass);
  b.sign(v3(0, 1.2, 1.15), pZ, 6, 0.8, 9);
  b.pop();
  // floating planters give cover on the open side
  for (const [x, y, z, r] of [[-17, 12, 14, 2.6], [17, 14, -13, 2.6], [-15, -4, -17, 2.4]] as const) {
    b.lathe(v3(x, y, z), [[0.05, -1.9], [r * 0.7, -1.2], [r, 0], [r, 0.6], [r - 0.3, 0.6], [r - 0.3, 0.3], [0.05, 0.3]], 28, [M.brass, M.teal, M.teal, M.brass, M.teal, M.dark]);
    for (let i = 0; i < 12; i++) { const a = rng.range(0, TAU), rr = rng.range(0, r - 0.6); leaves(v3(x + Math.sin(a) * rr, y + 0.3, z + Math.cos(a) * rr), 0.4, 3); }
    b.cyl(v3(x, y + 0.3, z), v3(x * 0.9, 24.5, z * 0.9), 0.08, 4, M.brass, { collide: false, dens: 0.5 });
  }
  b.sign(v3(0, 4, AR - 0.3), nZ, 9, 1, 2);
  b.sign(v3(-AR + 0.3, 3.1, 0), X, 9.5, 1.05, 3);
  b.sign(v3(AR - 0.3, 2.5, 0), nX, 7, 0.8, 5);
  b.sign(v3(0, 4.35, -AR + 0.3), pZ, 11, 1.1, 6);
  b.sign(v3(0, 8.6, -AR + 0.4), pZ, 13, 1.4, 0);
  // closed guest wing: a shallow recess with a heavy double door
  {
    const P = portalsA[6];
    tunnel(b, new Path([v3(0, -3, -AR), v3(0, -3, -AR - 2.4)], nZ, nZ, 1.2), { ...P, floor: M.tile, low: M.brass, side: M.brass, high: M.brass, ceil: M.brass });
    b.poly(v3(0, -3, -AR - 2.4), X, Y, oct(P.hw, P.hh, P.c), { mat: M.teal });
    for (const s of [-1, 1]) {
      b.box(v3(s * 2.9, -3, -AR - 2.3), v3(2.7, 4.6, 0.25), M.panel, { faces: 'xXyYZ' });
      b.box(v3(s * 0.7, -3, -AR - 1.9), v3(0.12, 1.6, 0.15), M.brass);
    }
    b.box(v3(0, -1, -AR - 1.7), v3(5.2, 0.35, 0.15), M.hazard);
    b.box(v3(0, -5, -AR - 1.7), v3(5.2, 0.35, 0.15), M.hazard);
  }

  /* ------------------------------------------------------------ dock */
  b.zone = Z.dock;
  zones[Z.dock] = { name: 'Dock 3', air: 'dock', echo: 'garage', dust: 0.012, probe: v3(0, -3, 52), exposure: 1.1, gain: 1.25 };
  const dockPath = new Path([v3(0, -3, 74), v3(0, -3, 53), v3(0, -3, AR)], nZ, nZ, 2.1);
  tunnel(b, dockPath, { ...portalsA[0], floor: M.grate, low: M.hazard, side: M.panel, high: M.panel, ceil: M.panel, strip: { mat: M.warm, every: 4, on: 2, phase: 1 }, rib: { mat: M.brass, every: 4, depth: 0.5, width: 0.7 }, pipes: [{ a: -5.6, b: 4.9, r: 0.22, mat: M.brass }, { a: 5.6, b: 4.9, r: 0.22, mat: M.teal }] });
  b.poly(v3(0, -3, 74), nX, Y, oct(7, 5.5, 2), { mat: M.dark });
  b.lathe(v3(0, -3, 73.4), [[3.6, 0], [3.6, 0.01]], 6, M.dark, { collide: false });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; b.box(v3(Math.cos(a) * 2.4, -3 + Math.sin(a) * 2.4, 73.7), v3(1.5, 0.5, 0.35), M.hazard, { q: Quat.axis(0, 0, 1, a + 0.9) }); }
  b.sign(v3(0, 1.6, 33.2), pZ, 8, 0.9, 1);
  for (const [x, z, s] of [[-5, 66, 1], [-5.2, 63.4, 0.8], [5, 58, 1.1], [5.1, 44, 0.9], [-5, 47, 1]] as const) b.box(v3(x, -8.5 + s, z), v3(s, s, s), M.case, { faces: 'xXzZY', q: Quat.axis(0, 1, 0, x * z) });

  /* ------------------------------------------------------------ luggage chute */
  b.zone = Z.chute;
  zones[Z.chute] = { name: 'Luggage Express', air: 'wind', echo: 'tube', dust: 0.016, probe: v3(-92, -20, -30), exposure: 1.25, gain: 2.2 };
  const SC = v3(10, 0, -130), SR = 24;
  const cx = -62, cz = -30, hr = 30;
  const ctrl = [v3(-AR, -3, 0), v3(-48, -3, 0)];
  for (let i = 0; i <= 10; i++) { const ph = (i / 8) * TAU; ctrl.push(v3(cx - hr * Math.sin(ph), -3 - 23 * (ph / TAU), cz + hr * Math.cos(ph))); }
  ctrl.push(v3(-91, -31, -62), v3(-84, -27, -92), v3(-68, -18, -114), v3(-46, -8, -127), v3(-28, -2.5, -130), v3(SC.x - SR, -2, SC.z));
  const chute = new Path(ctrl, nX, X, 2.3);
  zones[Z.chute].probe = chute.at(chute.len * 0.3).p;
  tunnel(b, chute, { ...portalsA[9], floor: M.rubber, low: M.hazard, side: M.dark, high: M.dark, ceil: M.dark, strip: { mat: M.aqua, every: 5, on: 2 }, floorStrip: { mat: M.amber, every: 4, on: 1 }, rib: { mat: M.teal, every: 5, depth: 0.35, width: 0.5 }, pipes: [{ a: -2.6, b: 4.2, r: 0.2, mat: M.brass }, { a: 2.6, b: 4.2, r: 0.28, mat: M.teal }] });

  /* ------------------------------------------------------------ solarium */
  b.zone = Z.solarium;
  zones[Z.solarium] = { name: 'Solarium', air: 'pool', echo: 'hall', dust: 0.017, probe: v3(SC.x + 8, 3, SC.z + 8), exposure: 1.15, gain: 3.6, sun: { c: v3(SC.x, 6, SC.z), h: v3(26, 20, 26) } };
  const SS = 2 * SR * Math.tan(Math.PI / 12), Sy0 = -12, sfr = SR / Math.cos(Math.PI / 12) + 0.1;
  const portalsS: Record<number, { hw: number; hh: number; c: number }> = { 3: { hw: 4, hh: 4, c: 1.2 }, 6: { hw: 3.6, hh: 3.6, c: 1.2 }, 9: portalsA[9] };
  for (let k = 0; k < 12; k++) {
    const { d, u } = side(k), o = add(SC, scale(d, SR)).addS(u, -SS / 2), P = portalsS[k];
    b.wall(add(o, v3(0, Sy0, 0)), u, Y, SS, 18, P ? { u: SS / 2, v: 10, ...P } : null, { mat: M.teal });
    const c = add(SC, scale(d, SR)), q = Quat.look(d);
    if (P) b.frame(add(c, v3(0, -2, 0)), scale(d, -1), P.hw, P.hh, P.c, 0.5, 0.5, M.brass);
    else {
      b.push(c, q);
      b.box(v3(0, -4.5, 0.1), v3(4.4, 6.2, 0.12), M.wood, { faces: 'xXyYZ' });
      b.box(v3(0, -11.2, 0.5), v3(4.6, 0.25, 0.4), M.brass);
      b.quad(v3(-4, -10.9, 0.75), v3(4, -10.9, 0.75), v3(4, -10.9, 0.3), v3(-4, -10.9, 0.3), { mat: M.amber });
      b.pop();
    }
    const a = ((k + 0.5) * Math.PI) / 6, cd = v3(Math.sin(a), 0, Math.cos(a));
    b.push(add(SC, scale(cd, sfr - 0.4)), Quat.look(cd));
    b.box(v3(0, -3.5, 0), v3(0.7, 8.5, 0.7), M.brass, { faces: 'xXZ' });
    b.pop();
  }
  b.lathe(SC, [[sfr, Sy0], [9, Sy0]], 48, M.tile, { flat: true });
  b.lathe(SC, [[9, Sy0], [9, Sy0 + 0.8], [6, Sy0 + 0.8]], 48, [M.brass, M.wood]);
  b.lathe(SC, [[6, Sy0 + 0.8], [2.2, Sy0 + 1.4], [1.5, Sy0 + 2.4], [1.1, -6.6], [2, -5.6], [2, -5.2], [0.05, -5.2]], 48, [M.dark, M.brass, M.brass, M.brass, M.dark, M.dark]);
  const domeS: [number, number][] = [];
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * (Math.PI / 2 - 0.12); domeS.push([Math.cos(a) * (i ? SR : sfr), 5 + Math.sin(a) * 19]); }
  b.lathe(SC, domeS.slice().reverse(), 48, [M.brass, M.dark, M.dark, M.dark, M.dark, M.dark, M.brass, M.dark]);
  b.lathe(SC, [[0.05, 24], [domeS[8][0], domeS[8][1]]], 48, M.glass, { occlude: false });
  b.lathe(SC, [[2.4, 23.9], [2.4, 21.5], [3, 21.5], [3.4, 23.6]].reverse() as [number, number][], 48, M.brass);
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * TAU, d = v3(Math.sin(a), 0, Math.cos(a));
    for (let i = 0; i < 7; i++) b.cyl(add(SC, add(scale(d, domeS[i][0] - 0.2), v3(0, domeS[i][1], 0))), add(SC, add(scale(d, domeS[i + 1][0] - 0.2), v3(0, domeS[i + 1][1], 0))), 0.3, 5, M.brass, { dens: 1 });
  }
  // cove lights below the dome, light ring around the dais
  for (let k = 0; k < 12; k++) {
    const { d, u } = side(k), c = add(SC, add(scale(d, SR - 0.7), v3(0, 4.7, 0)));
    b.push(c, Quat.look(d));
    b.box(v3(0, 0.1, 0.1), v3(4.6, 0.12, 0.55), M.brass, { faces: 'xXYZz' });
    b.quad(v3(-4.4, -0.03, -0.35), v3(4.4, -0.03, -0.35), v3(4.4, -0.03, 0.55), v3(-4.4, -0.03, 0.55), { mat: M.warm });
    b.pop(); void u;
  }
  b.lathe(SC, [[9.03, Sy0 + 0.25], [9.03, Sy0 + 0.5]], 48, M.aqua, { flat: true });
  // loungers, reserved by towels, no guests in sight
  for (let k = 0; k < 24; k++) {
    if (k % 6 === 0) continue;
    const a = (k / 24) * TAU, d = v3(Math.sin(a), 0, Math.cos(a));
    b.push(add(SC, add(scale(d, 15.5), v3(0, Sy0, 0))), Quat.look(scale(d, -1)));
    b.box(v3(0, 0.45, 0), v3(0.7, 0.1, 1.5), M.wood);
    b.box(v3(0, 0.95, 1.75), v3(0.7, 0.1, 0.75), M.wood, { q: Quat.axis(1, 0, 0, -0.9) });
    b.box(v3(0, 0.6, -0.1), v3(0.55, 0.05, 1.2), k % 3 ? M.cloth : M.panel);
    b.box(v3(0, 0.2, 0), v3(0.5, 0.18, 1.1), M.brass, { faces: 'xXzZ' });
    b.pop();
  }
  b.sign(v3(SC.x, 2.6, SC.z - SR + 0.3), pZ, 6.4, 0.75, 7);
  b.sign(v3(SC.x - SR + 0.3, 3.7, SC.z), X, 7, 0.8, 4);
  b.sign(v3(SC.x + SR - 0.3, 2.9, SC.z), nX, 6, 0.7, 5);
  b.sign(v3(SC.x, -9.2, SC.z + SR - 0.5), nZ, 4, 0.6, 10);

  // light puzzle: three mirrors that turn, many that only look busy
  const A = v3(SC.x, -3.6, SC.z), B = v3(-7, 4, SC.z - 9), C = v3(26, 1.5, SC.z + 9), R = v3(SC.x, 6.6, SC.z - SR + 0.6), src = v3(SC.x, 21, SC.z);
  const facing = (at: V3, from: V3, to: V3) => sub(to, at).norm().add(sub(from, at).norm()).norm();
  const mk = (at: V3, from: V3, targets: V3[], start: number, tint: MirrorDef['tint'], arm: V3): MirrorDef => ({ c: at, r: 1.7, normals: targets.map((t) => facing(at, from, t)), start, solution: targets.length - 1, tint, arm });
  const mirrors: MirrorDef[] = [
    mk(A, src, [v3(28, 6, -118), v3(20, 8, -150), v3(-4, 10, -118), B], 0, 'gold', v3(0, -1, 0)),
    mk(B, A, [v3(10, 12, -108), v3(30, 3, -140), v3(2, 12, -150), C], 1, 'aqua', v3(-0.9, 0, -0.35).norm()),
    mk(C, B, [v3(-10, 8, -116), v3(12, 16, -140), v3(-2, 0, -112), R], 0, 'coral', v3(0.93, 0, 0.35).norm()),
  ];
  for (const m of mirrors) if (m.tint !== 'gold') b.cyl(add(m.c, scale(m.arm, 1.2)), add(m.c, scale(m.arm, 7)), 0.28, 6, M.brass, { collide: false });
  const fixed: { c: V3; n: V3; r: number }[] = [];
  for (let i = 0; i < 34; i++) {
    const a = i * 2.399963, t = (i + 0.5) / 34, el = 0.12 + t * 1.05;
    const p = v3(SC.x + Math.sin(a) * Math.cos(el) * 21.4, 5 + Math.sin(el) * 16.4, SC.z + Math.cos(a) * Math.cos(el) * 21.4);
    if (p.dist(B) < 5 || p.dist(C) < 5 || p.dist(R) < 5) continue;
    const n = sub(v3(SC.x + rng.range(-9, 9), rng.range(-6, 6), SC.z + rng.range(-9, 9)), p).norm();
    fixed.push({ c: p, n, r: rng.range(0.8, 1.35) });
    b.cyl(add(p, scale(n, -0.15)), add(p, scale(sub(p, v3(SC.x, 5, SC.z)).norm(), 2.8)), 0.09, 4, M.brass, { collide: false, dens: 0.8 });
  }
  b.box(add(R, v3(0, 0, -0.2)), v3(1.6, 1.3, 0.5), M.brass);

  /* ------------------------------------------------------------ staff corridor */
  b.zone = Z.staff;
  zones[Z.staff] = { name: 'Staff corridor', air: 'vent', echo: 'room', dust: 0.02, probe: v3(64, 0, -60), exposure: 1.2, gain: 2.4 };
  const staff = new Path([v3(AR, -3, 0), v3(46, -3, 0), v3(59, -3, -9), v3(65, -2.5, -28), v3(65, 0, -68), v3(63, 0, -104), v3(55, -1.5, -124), v3(44, -2, -130), v3(SC.x + SR, -2, SC.z)], X, nX, 2.4);
  zones[Z.staff].probe = staff.at(staff.len * 0.5).p;
  tunnel(b, staff, { ...portalsA[3], floor: M.tile, low: M.dark, side: M.panel, high: M.panel, ceil: M.dark, strip: { mat: M.cool, every: 5, on: 1 }, rib: { mat: M.dark, every: 5, depth: 0.3, width: 0.4 }, pipes: [{ a: 1.9, b: 3.65, r: 0.25, mat: M.dark }, { a: 1.2, b: 3.7, r: 0.16, mat: M.brass }, { a: -2, b: 3.65, r: 0.3, mat: M.teal }] });

  /* ------------------------------------------------------------ dark duct */
  b.zone = Z.duct;
  zones[Z.duct] = { name: 'Service duct', air: 'duct', echo: 'tube', dust: 0.026, probe: v3(-8, -20, -204), exposure: 1.7, gain: 5 };
  const duct = new Path([v3(SC.x, -2, SC.z - SR), v3(SC.x, -2, -168), v3(12, -8, -183), v3(3, -15, -197), v3(-12, -21, -206), v3(-20, -27, -220), v3(-12, -31.5, -234), v3(-2, -32, -243), v3(0, -32, -250)], nZ, nZ, 2.2);
  zones[Z.duct].probe = duct.at(duct.len * 0.5).p;
  tunnel(b, duct, { ...portalsS[6], floor: M.grate, low: M.dark, side: M.dark, high: M.dark, ceil: M.dark, strip: { mat: M.red, every: 9, on: 1, phase: 4 }, floorStrip: { mat: M.amber, every: 12, on: 1 }, rib: { mat: M.dark, every: 4, depth: 0.35, width: 0.5 }, pipes: [{ a: 3.2, b: 1.6, r: 0.2, mat: M.brass }, { a: 3.25, b: 1.1, r: 0.14, mat: M.dark }, { a: -3.1, b: 2, r: 0.32, mat: M.dark }, { a: -1.2, b: 3.3, r: 0.2, mat: M.teal }] });

  /* ------------------------------------------------------------ baggage hall */
  b.zone = Z.hall;
  zones[Z.hall] = { name: 'Baggage hall', air: 'belt', echo: 'garage', dust: 0.026, probe: v3(0, -30, -275), exposure: 1.45, gain: 9 };
  const H = { x0: -34, x1: 34, z0: -302, z1: -250, y0: -44, y1: -18 };
  const hx = H.x1 - H.x0, hz = H.z1 - H.z0, hy = H.y1 - H.y0;
  const belt = { hw: 3.4, hh: 3.4, c: 1 };
  b.wall(v3(H.x1, H.y0, H.z1), nX, Y, hx, hy, { u: H.x1, v: 12, ...portalsS[6] }, { mat: M.dark });
  b.wall(v3(H.x0, H.y0, H.z0), X, Y, hx, hy, { u: -H.x0, v: 12, hw: 5, hh: 5, c: 2 }, { mat: M.dark });
  b.wall(v3(H.x0, H.y0, H.z1), nZ, Y, hz, hy, { u: H.z1 + 268, v: 18, ...belt }, { mat: M.dark });
  b.wall(v3(H.x1, H.y0, H.z0), pZ, Y, hz, hy, { u: -284 - H.z0, v: 18, ...belt }, { mat: M.dark });
  b.wall(v3(H.x0, H.y0, H.z1), X, nZ, hx, hz, null, { mat: M.grate });
  b.wall(v3(H.x0, H.y1, H.z0), X, pZ, hx, hz, null, { mat: M.dark });
  b.frame(v3(0, -32, H.z1), nZ, 3.6, 3.6, 1.2, 0.6, 0.5, M.hazard);
  b.frame(v3(0, -32, H.z0), pZ, 5, 5, 2, 0.8, 0.7, M.brass);
  b.frame(v3(H.x0, -26, -268), X, 3.4, 3.4, 1, 0.6, 0.5, M.hazard);
  b.frame(v3(H.x1, -26, -284), nX, 3.4, 3.4, 1, 0.6, 0.5, M.hazard);
  const beltSt = { ...belt, floor: M.rubber, low: M.hazard, side: M.dark, high: M.dark, ceil: M.dark };
  tunnel(b, new Path([v3(H.x0, -26, -268), v3(H.x0 - 16, -26, -268)], nX, nX, 2.3), beltSt);
  b.poly(v3(H.x0 - 16, -26, -268), nZ, Y, oct(3.4, 3.4, 1), { mat: M.rubber });
  tunnel(b, new Path([v3(H.x1, -26, -284), v3(H.x1 + 16, -26, -284)], X, X, 2.3), beltSt);
  b.poly(v3(H.x1 + 16, -26, -284), pZ, Y, oct(3.4, 3.4, 1), { mat: M.rubber });
  b.sign(v3(H.x0 + 0.2, -21.2, -268), X, 4, 0.9, 14); b.sign(v3(H.x1 - 0.2, -21.2, -284), nX, 4, 0.9, 15);
  b.sign(v3(0, -25.4, H.z0 + 0.4), pZ, 11, 1.2, 8); b.sign(v3(-20, -36, H.z0 + 0.3), pZ, 8, 1, 12);
  b.sign(v3(20, -30, H.z0 + 0.3), pZ, 9, 1, 11);
  // pillars, beams, hanging lamps
  for (const px of [-16, 16]) for (const pz of [-264, -288]) {
    b.box(v3(px, (H.y0 + H.y1) / 2, pz), v3(1.5, hy / 2, 1.5), M.dark, { faces: 'xXzZ' });
    b.box(v3(px, H.y0 + 1.4, pz), v3(1.75, 1.4, 1.75), M.hazard, { faces: 'xXzZY' });
    b.box(v3(px, -24, pz), v3(1.8, 0.4, 1.8), M.brass);
    for (const s of [-1, 1]) b.quad(v3(px + s * 1.52, -26.6, pz + s * 0.6), v3(px + s * 1.52, -26.6, pz - s * 0.6), v3(px + s * 1.52, -24.8, pz - s * 0.6), v3(px + s * 1.52, -24.8, pz + s * 0.6), { mat: M.amber });
  }
  for (const pz of [-264, -276, -288]) b.box(v3(0, H.y1 - 1, pz), v3(hx / 2, 0.8, 0.5), M.dark, { faces: 'yzZ' });
  for (const [lx, lz] of [[-8, -270], [8, -282], [-24, -290], [24, -262], [-24, -260], [24, -292], [0, -258], [-6, -294]] as const) {
    b.lathe(v3(lx, -25.5, lz), [[2.2, 0], [0.5, 1.1], [0.15, 1.4], [0.05, 7.4]], 24, [M.brass, M.brass, M.dark]);
    b.lathe(v3(lx, -25.5, lz), [[0.05, 0.9], [2.1, 0.02]], 24, M.rubber, { occlude: false });
    b.quad(v3(lx - 1, -25.2, lz - 1), v3(lx + 1, -25.2, lz - 1), v3(lx + 1, -25.2, lz + 1), v3(lx - 1, -25.2, lz + 1), { mat: M.warm });
  }
  // wall washers
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
    const z = -256.5 - i * 13, x = s < 0 ? H.x0 : H.x1;
    b.push(v3(x, -36.5, z), Quat.look(v3(s, 0, 0)));
    b.box(v3(0, 0, 0.25), v3(2.4, 0.25, 0.28), M.brass, { faces: 'xXyYZ' });
    b.quad(v3(-2.2, 0.27, 0.5), v3(2.2, 0.27, 0.5), v3(2.2, 0.27, 0.05), v3(-2.2, 0.27, 0.05), { mat: i % 2 ? M.amber : M.cool });
    b.pop();
  }
  // two luggage carousels
  for (const [x, z] of [[-10, -278], [11, -268]] as const) {
    const y = H.y0;
    b.lathe(v3(x, y, z), [[7, 0], [7, 1.2], [6.6, 1.5], [4.2, 1.9], [4, 2.6], [1.5, 3.6], [0.05, 3.7]], 48, [M.dark, M.brass, M.rubber, M.brass, M.dark, M.dark]);
    b.lathe(v3(x, y, z), [[4.02, 2.3], [3.98, 2.5]], 48, M.aqua, {});
    for (let i = 0; i < 9; i++) {
      const a = rng.range(0, TAU), s = rng.range(0.5, 0.9);
      b.box(v3(x + Math.sin(a) * 5.4, y + 1.7 + s, z + Math.cos(a) * 5.4), v3(s * 1.3, s, s * 0.5), rng.next() < 0.5 ? M.case : rng.next() < 0.5 ? M.cloth : M.teal, { q: Quat.axis(0, 1, 0, a), faces: 'xXzZY' });
    }
  }
  // container stacks
  for (const [x, z, n, r] of [[-27, -256, 3, 0.1], [27, -295, 3, 0], [-27, -282, 2, 0.05], [26, -272, 2, -0.1], [-22, -297, 1, 0.3], [4, -256.5, 1, 1.3]] as const)
    for (let i = 0; i < n; i++) b.box(v3(x + i * 0.3, H.y0 + 2.1 + i * 4.25, z), v3(3.2, 2.1, 2.4), i % 2 ? M.teal : M.hazard, { q: Quat.axis(0, 1, 0, r + i * 0.12), top: M.dark });
  // lost and found: a small niche behind a loose panel
  b.box(v3(-20, -40.5, H.z0 + 2), v3(4, 0.25, 2), M.dark);

  /* ------------------------------------------------------------ exit */
  b.zone = Z.exit;
  zones[Z.exit] = { name: 'Express lift', air: 'lift', echo: 'room', dust: 0.015, probe: v3(0, -32, -316), exposure: 1.2, gain: 1 };
  tunnel(b, new Path([v3(0, -32, H.z0), v3(0, -32, H.z0 - 30)], nZ, nZ, 2.3), { hw: 5, hh: 5, c: 2, floor: M.tile, low: M.brass, side: M.panel, high: M.panel, ceil: M.brass, strip: { mat: M.warm, every: 2, on: 1 }, rib: { mat: M.brass, every: 4, depth: 0.35, width: 0.5 } });
  b.poly(v3(0, -32, H.z0 - 30), X, Y, oct(5, 5, 2), { mat: M.wood });
  b.box(v3(0, -32, H.z0 - 29.6), v3(3.4, 3.8, 0.3), M.brass, { faces: 'xXyYZ' });

  /* ------------------------------------------------------------ sun and sky */
  const sun = v3(0.36, -0.86, 0.36).norm();
  b.lights.push({ kind: 'sun', d: sun, col: [7.6, 6.8, 5.6], spread: 0.02 });
  b.pack();

  const q0 = new Quat();
  const door = (id: string, name: string, c: V3, axis: V3, hw: number, hh: number, mode: 'staff' | 'locked' | 'auto', inside?: number) => ({ id, name, c, q: Quat.look(axis), hw, hh, mode, inside });
  return {
    name: 'Arrivals', b, zones, sun,
    sky: [1.15, 1.35, 1.7], water: Ay0 + 0.45,
    paths: { dock: dockPath, chute, staff, duct },
    start: { p: v3(0, -3, 66), q: q0 },
    exit: { c: v3(0, -32, H.z0 - 24), r: 5 },
    navSeeds: [v3(0, -3, 60), v3(16, 0, 8), v3(SC.x + 8, 0, SC.z + 8), v3(0, -30, -275), v3(0, -32, -312)],
    navPaths: [dockPath, chute, staff, duct],
    doors: [
      door('staffA', 'Staff door, atrium', v3(AR + 1.2, -3, 0), X, 4, 4, 'staff', Z.staff),
      door('staffS', 'Staff door, solarium', v3(SC.x + SR + 1.2, -2, SC.z), X, 4, 4, 'staff'),
      door('duct', 'Service duct', v3(SC.x, -2, SC.z - SR - 1.2), nZ, 3.6, 3.6, 'locked'),
      door('chute', 'Luggage Express', v3(-AR - 1.2, -3, 0), nX, 5.5, 4.5, 'locked'),
      door('exit', 'Express lift', v3(0, -32, H.z0 - 1.4), nZ, 5, 5, 'locked'),
      door('hall', 'Baggage hall', v3(0, -32, H.z1 + 1.4), nZ, 3.6, 3.6, 'auto'),
    ],
    puzzle: { src, dir: v3(0, -1, 0), mirrors, fixed, target: R, targetR: 1.5, door: 'duct' },
    currents: [{ path: 'chute', r: 7, speed: 9, zone: Z.chute }],
    things: [{ id: 'bell', p: v3(17.5, -10.6, 10.1), shape: { r: 1.3 }, solid: false, visible: true }],
    boosts: [0.06, 0.2, 0.34, 0.48, 0.62, 0.75, 0.86].map((t) => { const a = chute.at(t * chute.len); return { c: a.p, d: a.t, r: 4.6 }; }),
    obstacles: [
      { kind: 'bar', path: 'chute', s: 0.13, speed: 1.3, h: v3(5.4, 0.55, 0.4) },
      { kind: 'gate', path: 'chute', s: 0.27, speed: 0.9, h: v3(2.6, 4.4, 0.5), phase: 0 },
      { kind: 'bar', path: 'chute', s: 0.4, speed: -1.7, h: v3(5.4, 0.55, 0.4) },
      { kind: 'lift', path: 'chute', s: 0.54, speed: 1.1, h: v3(4.6, 1.7, 0.8), phase: 1 },
      { kind: 'gate', path: 'chute', s: 0.67, speed: 1.2, h: v3(2.6, 4.4, 0.5), phase: 2 },
      { kind: 'bar', path: 'chute', s: 0.8, speed: 2, h: v3(5.4, 0.55, 0.4) },
      { kind: 'lift', path: 'chute', s: 0.9, speed: 1.5, h: v3(4.6, 1.7, 0.8), phase: 0 },
    ],
    crates: [
      ...[[-9, -12.9, 21], [-11, -12.9, 20], [-10, -10.8, 20.6], [22, -12.9, -14], [20, -12.9, -16], [-22, 7.1, -17], [-24, 7.1, -14], [8, 7.1, 27], [10.4, 7.1, 26.4]].map(([x, y, z], i) => ({ c: v3(x, y, z), h: v3(1.05, 1.05, 1.05), q: Quat.axis(0, 1, 0, i * 0.7), drop: (['ammo', 'hound', 'shield', 'ammo', 'energy', 'hound', 'ammo', 'shield', 'ammo'] as const)[i] })),
      ...[[-6, -42.9, -290], [-4, -42.9, -292], [24, -42.9, -283], [22, -42.9, -281], [-28, -42.9, -270], [18, -42.9, -256], [15.6, -42.9, -256.4]].map(([x, y, z], i) => ({ c: v3(x, y, z), h: v3(1.05, 1.05, 1.05), q: Quat.axis(0, 1, 0, i * 0.9), drop: (['ammo', 'shield', 'hound', 'ammo', 'shield', 'ammo', 'energy'] as const)[i] })),
    ],
    pickups: [
      { kind: 'ammo', p: v3(0, -6, 50) }, { kind: 'hound', p: v3(3, -5.5, 44) },
      { kind: 'ammo', p: v3(-20, -10, -8) }, { kind: 'shield', p: v3(18, 10, 20) }, { kind: 'hound', p: v3(0, 20, 14) }, { kind: 'ammo', p: v3(12, -9, -22) },
      { kind: 'shield', p: v3(-20, -2, -130) }, { kind: 'ammo', p: v3(-24, -2, -130) },
      { kind: 'ammo', p: v3(24, -8, -140) }, { kind: 'hound', p: v3(0, 10, -118) }, { kind: 'shield', p: v3(16, -9, -146) }, { kind: 'energy', p: v3(-4, -9, -120) },
      { kind: 'ammo', p: v3(64, -1, -50) }, { kind: 'shield', p: v3(64, 0, -84) }, { kind: 'hound', p: v3(64, 0, -88) },
      { kind: 'ammo', p: v3(10, -3, -172) }, { kind: 'shield', p: v3(-18, -26, -216) }, { kind: 'hound', p: v3(-16, -29, -228) },
      { kind: 'ammo', p: v3(-26, -38, -262) }, { kind: 'ammo', p: v3(26, -38, -290) }, { kind: 'shield', p: v3(0, -24, -276) }, { kind: 'hound', p: v3(-20, -43, -299) }, { kind: 'hound', p: v3(-22, -43, -299) }, { kind: 'shield', p: v3(-18, -43, -299) },
    ],
    groups: {
      atrium: [
        { kind: 'porter', p: v3(-8, -9, -16) }, { kind: 'porter', p: v3(14, 2, -18) }, { kind: 'porter', p: v3(-18, 2, 6) }, { kind: 'gardener', p: v3(10, 16, 4) }, { kind: 'gardener', p: v3(-10, 14, -8) }, { kind: 'porter', p: v3(6, -9, -22) },
      ],
      atrium2: [{ kind: 'gardener', p: v3(50, -3, -1) }, { kind: 'gardener', p: v3(56, -3, -6) }, { kind: 'porter', p: v3(46, -3, 0) }, { kind: 'porter', p: v3(62, -3, -15) }, { kind: 'gardener', p: v3(65, -2.5, -26) }],
      solarium: [{ kind: 'porter', p: v3(16, -4, -146) }, { kind: 'gardener', p: v3(-4, 8, -120) }, { kind: 'gardener', p: v3(22, 8, -140) }, { kind: 'porter', p: v3(24, 4, -122) }, { kind: 'porter', p: v3(4, -6, -144) }],
      solarium2: [{ kind: 'gardener', p: v3(48, -2, -129) }, { kind: 'porter', p: v3(44, -2, -130) }, { kind: 'gardener', p: v3(54, -1.6, -125) }, { kind: 'gardener', p: v3(59, -1, -117) }],
      duct: [{ kind: 'gardener', p: v3(-6, -19, -203) }, { kind: 'gardener', p: v3(-19, -28, -224) }, { kind: 'gardener', p: v3(-20, -26.5, -219) }],
      hall: [{ kind: 'porter', p: v3(-10, -30, -286) }, { kind: 'porter', p: v3(14, -34, -290) }, { kind: 'gardener', p: v3(0, -23, -270) }, { kind: 'porter', p: v3(24, -30, -270) }, { kind: 'gardener', p: v3(-24, -28, -290) }],
      hall2: [{ kind: 'porter', p: v3(-46, -26, -268) }, { kind: 'gardener', p: v3(-42, -26, -268) }, { kind: 'gardener', p: v3(46, -26, -284) }, { kind: 'porter', p: v3(42, -26, -284) }, { kind: 'gardener', p: v3(-38, -26, -268) }, { kind: 'porter', p: v3(38, -26, -284) }],
      boss: [{ kind: 'head', p: v3(45, -26, -284) }, { kind: 'gardener', p: v3(-45, -26, -268) }, { kind: 'gardener', p: v3(-41, -26, -268) }, { kind: 'porter', p: v3(-37.5, -26, -268) }],
    },
    rooms: {
      atrium: { c: v3(0, 5, 0), r: 34 }, solarium: { c: v3(SC.x, 4, SC.z), r: 25 }, hall: { c: v3(0, -31, -276), r: 42 },
    },
    registry: v3(0, -34, -296),
  };
}

export const chapter: Chapter = { id: 'arrivals', no: 1, title: 'Arrivals', place: 'Dock 3 and atrium', build: buildArrivals, script: (w) => new ArrivalsScript(w) };
