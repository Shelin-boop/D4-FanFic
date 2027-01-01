import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { Kit, type Rgb } from '../render/kit';
import { ARCH, BAY, GAL, FLOOR, HZ, SIDE } from './switchboard-rooms';
import { CALLS63, JACKS, STARS, TINY, spoke } from './switchboard-things';
import { phonePlaces } from './switchboard-furniture';
import { BAR, BAT, BOARD_Z, DISCS, DISC_R, DRUMS, DRUM_IN, DRUM_OUT, FIXED, LINES, RING, RINGS, RING_IN, RING_OUT, Rotor, SOCKETS, STEPS, contact, drumX, ringY } from './switchboard-wires';

// Own objects of chapter 6, drawn by name: things use them with `model: 'name'`.
const TAU = Math.PI * 2, BRASS: Rgb = [0.82, 0.62, 0.3], STEEL: Rgb = [0.5, 0.52, 0.55], INK: Rgb = [0.045, 0.045, 0.055], CORD: Rgb = [0.03, 0.03, 0.035], IVORY: Rgb = [0.86, 0.8, 0.66], WHITE: Rgb = [1, 1, 1];
const rx = (a: number) => Quat.axis(1, 0, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const tube = (k: Kit, p: V3[], r: number, seg = 6) => { for (let i = 0; i < p.length - 1; i++) k.cyl(p[i], p[i + 1], r, r, seg, i === 0 || i === p.length - 2); return k; };
const ease = (t: number) => t * t * (3 - 2 * t);
/** cable on a round wall from contact a (end where y = s * h) to contact b on the other end */
const wrap = (a: number, d: number, r: number, h: number, s: number, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, w = ((a + d * ease(Math.min(1, Math.max(0, (t - 0.12) / 0.76)))) * TAU) / STEPS; return v3(Math.sin(w) * r, s * h * (1 - 2 * t), Math.cos(w) * r); });
const bend = (a: V3, c: V3, m: V3, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return scale(a, (1 - t) * (1 - t)).addS(m, 2 * t * (1 - t)).addS(c, t * t); });
const round = (p: V3[], n = 5, r = 0.8) => { const o = [p[0]]; for (let i = 1; i < p.length - 1; i++) { const a = p[i - 1], b = p[i], c = p[i + 1], q = Math.min(r, a.dist(b) / 2, b.dist(c) / 2); o.push(...bend(add(b, scale(sub(a, b).norm(), q)), add(b, scale(sub(c, b).norm(), q)), b, n)); } o.push(p[p.length - 1]); return o; };

export const models: Record<string, () => Kit> = {};
const wire = (name: string, r: number, pts: () => V3[], seg = 6) => { models[name] = () => { const k = new Kit(); k.use('glow', WHITE); return tube(k, pts(), r, seg); }; };

/* ---------------------------------------------------------------- rings on the column */
models['battery-ring'] = () => {
  const k = new Kit(), { r, h } = RING, rng = new Rng(5);
  k.use('paint', [0.11, 0.21, 0.2]).lathe([[r - 0.12, -h], [r - 0.06, -h + 0.02], [r - 0.06, h - 0.02], [r - 0.12, h]], 48);
  k.use('metal', BRASS); for (const s of [-1, 1]) k.lathe([[r - 0.12, s * (h - 0.14) - 0.14], [r + 0.1, s * (h - 0.14) - 0.12], [r + 0.1, s * (h - 0.14) + 0.12], [r - 0.12, s * (h - 0.14) + 0.14]], 48);
  for (let i = 0; i < STEPS; i++) for (const s of [-1, 1]) { const d = spoke(i); k.use('metal', STEEL).ball(add(scale(d, r + 0.06), v3(0, s * (h - 0.14), 0)), v3(0.17, 0.17, 0.17), 10, 6); }
  k.use('paint', [0.055, 0.1, 0.095]); for (let i = 0; i < 6; i++) tube(k, wrap(rng.range(0, 8), rng.range(-3, 3), r + 0.01, h - 0.3, 1, 10), 0.045, 5); // old cables under the enamel, quiet, so that only the live ones read
  // handles, so that it looks like something that turns
  for (let i = 0; i < 4; i++) { const d = spoke(i * 2 + 1); k.at(scale(d, r + 0.05), Quat.look(scale(d, -1)), () => { k.use('metal', BRASS).cyl(v3(-0.5, -0.35, 0.32), v3(0.5, -0.35, 0.32), 0.06, 0.06, 8); for (const x of [-0.45, 0.45]) k.cyl(v3(x, -0.35, 0), v3(x, -0.35, 0.32), 0.05, 0.05, 8); }); }
  return k;
};
for (const [parts, r, h, s, thick] of [[RINGS, RING.r + 0.03, RING.h - 0.14, 1, 0.1], [DRUMS, BAR.r - 0.62, BAR.half - 0.1, -1, 0.17]] as [Rotor[], number, number, number, number][])
  for (const p of parts) p.wires.forEach(([a, c], i) => wire(`${p.id}w${i}`, thick, () => wrap(a, c - a, r, h, s, 24)));

/* ---------------------------------------------------------------- the barrel, seen from inside */
models.drum = () => {
  const k = new Kit(), R = BAR.r - 0.12, h = BAR.half, rng = new Rng(9);
  k.uvs = 0.2; k.use('paint', [0.06, 0.09, 0.1]).lathe([[R, h - 0.02], [R, -h + 0.02]], 32);
  for (const s of [-1, 1]) k.use('metal', BRASS).lathe([[R, s * (h - 0.3) + 0.3], [R - 0.5, s * (h - 0.3) + 0.24], [R - 0.5, s * (h - 0.3) - 0.24], [R, s * (h - 0.3) - 0.3]], 32);
  for (let i = 0; i < STEPS; i++) {
    const d = spoke(i), e = spoke(i + 0.5);
    for (const s of [-1, 1]) k.use('metal', STEEL).ball(add(scale(d, R - 0.5), v3(0, s * (h - 0.3), 0)), v3(0.26, 0.26, 0.26), 10, 6);
    k.at(scale(e, R), Quat.look(e), () => { // relay boxes between the ways of the cables
      k.use('metal', BRASS).box(v3(0, 0, 0.08), v3(0.09, h - 0.6, 0.12), 0.03);
      for (let j = 0; j < 9; j++) { const y = -h + 1.2 + j * 1.2; if (rng.next() < 0.3) continue; const w = rng.range(0.4, 1.1), x = rng.range(-0.6, 0.6); k.use('paint', rng.next() < 0.5 ? [0.16, 0.05, 0.03] : [0.05, 0.06, 0.07]).box(v3(x, y, 0.14), v3(w, 0.42, 0.14), 0.04); if (rng.next() < 0.4) k.use('metal', BRASS).box(v3(x, y, 0.3), v3(w * 0.7, 0.05, 0.02), 0.01); }
    });
  }
  k.use('paint', CORD); for (let i = 0; i < 16; i++) tube(k, wrap(rng.range(0, 8), rng.range(-3, 3), R - rng.range(0.3, 0.42), h - 0.5, 1, 10), rng.range(0.07, 0.12), 5);
  return k;
};

/* ---------------------------------------------------------------- the board */
models.disc = () => {
  const k = new Kit(), rng = new Rng(3), R = DISC_R;
  k.at(v3(), rx(Math.PI / 2), () => {
    k.use('paint', INK).lathe([[R - 0.2, 0.02], [R - 0.2, 0.26], [0.001, 0.26]], 48); k.use('metal', BRASS).lathe([[R, 0], [R, 0.3], [R - 0.12, 0.38], [R - 0.34, 0.38], [R - 0.38, 0.24]], 48);
    k.lathe([[0.62, 0.24], [0.62, 0.5], [0.45, 0.6], [0.001, 0.62]], 24); k.torus(R * 0.62, 0.035, 48, 6); k.use('paint', [0.3, 0.05, 0.04]).lathe([[0.3, 0.6], [0.26, 0.68], [0.001, 0.7]], 16);
  });
  for (let i = 0; i < STEPS; i++) { const [x, y] = contact(i, R - 0.24); k.use('metal', STEEL).ball(v3(x, y, 0.4), v3(0.17, 0.17, 0.14), 10, 6); }
  k.use('paint', CORD); for (let i = 0; i < 6; i++) { const a = rng.range(0, 8), c = a + rng.range(1.5, 4.5), [x, y] = contact(a, R - 0.5), [u, w] = contact(c, R - 0.5), m = rng.range(-0.2, 0.4); tube(k, bend(v3(x, y, 0.3), v3(u, w, 0.3), v3((x + u) * m, (y + w) * m, 0.42), 10), 0.05, 5); }
  return k;
};
for (const d of DISCS) d.wires.forEach(([a, c], i) => wire(`${d.id}w${i}`, 0.12, () => { const [x, y] = contact(a, DISC_R - 0.24), [u, w] = contact(c, DISC_R - 0.24), z = 0.46 + i * 0.22, far = (c - a) === 4; return bend(v3(x, y, 0.42), v3(u, w, 0.42), v3(far ? 0 : (x + u) * 0.22, far ? 0 : (y + w) * 0.22, z + 0.35), 18); }));
export const ends: Record<string, [number, number]> = { gold: [-14.6, -7], aqua: [14.6, -7], lampL: [-1.1, 18.4], lampR: [1.1, 18.4], x1: [-3.4, -6.6], x2: [3.4, -6.6], x3: [-11.8, 6.4], x4: [11.8, 6.4] };
/** points of a fixed cable on the board, relative to the board */
export const fixedWay = (id: string) => { const f = FIXED.find((x) => x.id === id)!, at = (e: [string, number] | string): V3 => { if (typeof e === 'string') return v3(ends[e][0], ends[e][1], 0.35); const d = DISCS.find((x) => x.id === e[0])!, [x, y] = contact(e[1], DISC_R + 0.05); return v3(d.x + x, d.y + y, 0.55); }; const out = (e: [string, number] | string): V3[] => { if (typeof e === 'string') return []; const d = DISCS.find((x) => x.id === e[0])!, [x, y] = contact(e[1], DISC_R + 0.7); return [v3(d.x + x, d.y + y, 0.35)]; }; return round([at(f.from), ...out(f.from), ...(f.way ?? []).map(([x, y]) => v3(x, y, 0.35)), ...out(f.to), at(f.to)]); };
for (const f of FIXED) models['fix.' + f.id] = () => { const k = new Kit(), w = fixedWay(f.id); k.use('glow', WHITE); tube(k, w, 0.13, 6); if (typeof f.to === 'string' && f.to[0] === 'x') { const e = w[w.length - 1]; k.use('metal', BRASS).at(e, undefined, () => k.torus(0.4, 0.12, 20, 8), v3(1, 1, 1)); } return k; };
for (const s of [-1, 1]) models[s < 0 ? 'masterL' : 'masterR'] = () => {
  const k = new Kit(); k.at(v3(), rx(Math.PI / 2), () => { const a0 = s < 0 ? Math.PI : 0, a1 = a0 + Math.PI; k.use('glow', WHITE).lathe([[1.35, 0.2], [1.2, 0.55], [0.7, 0.8], [0.001, 0.9]], 16, a0, a1); k.use('metal', BRASS).torus(1.55, 0.16, 24, 8, undefined, a0, a1); }); return k;
};
models.bigLamp = () => { const k = new Kit(); k.use('glow', WHITE).ball(v3(), v3(0.62, 0.62, 0.62), 20, 12); k.use('metal', BRASS); k.torus(0.72, 0.07, 28, 8); k.at(v3(), rx(Math.PI / 2), () => k.torus(0.72, 0.07, 28, 8)); k.at(v3(), rz(Math.PI / 2), () => k.torus(0.72, 0.07, 28, 8)); return k; };
models.spark = () => { const k = new Kit(); k.use('glow', WHITE).ball(v3(), v3(0.3, 0.3, 0.3), 12, 8); return k; };

/* ---------------------------------------------------------------- lines with a call */
models.linelamp = () => { const k = new Kit(); k.at(v3(), rx(Math.PI / 2), () => k.use('glow', WHITE).lathe([[0.42, -0.1], [0.4, 0.1], [0.26, 0.26], [0.001, 0.32]], 20)); return k; };
models.linerims = () => { const k = new Kit(); k.use('metal', BRASS); for (const [x, y] of LINES) k.at(v3(x, y, 0.2), rx(Math.PI / 2), () => { k.torus(0.5, 0.085, 28, 8); k.lathe([[0.62, -0.2], [0.58, -0.06], [0.42, -0.04]], 24); }); return k; };
models.linehalo = () => { const k = new Kit(); k.use('glow', WHITE); k.at(v3(), rx(Math.PI / 2), () => { k.torus(1.05, 0.1, 32, 6); k.torus(1.65, 0.07, 40, 6); }); return k; };
LINES.forEach(([x, y], i) => wire('cord' + i, 0.06, () => { const a = 0.42 + (i >> 1) * 0.15, s = Math.sign(x), e = v3(s * Math.sin(a) * 13.6, FLOOR + 2.3, -50.5 + Math.cos(a) * 13.6); return [v3(x, y - 0.75, BOARD_Z + 0.1), ...bend(v3(x, y - 0.75, BOARD_Z + 0.55), e, v3(x + s * 2.6, -19 + i * 0.35, -44.6), 22)]; }, 5));

/* ---------------------------------------------------------------- lines between the rooms */
const top = RING.top - BAT.y, low = ringY(2) - RING.h - BAT.y;
wire('line.batIn', 0.12, () => { const d = spoke(RING_IN); return round([add(scale(d, 9), v3(0, 17.4, 0)), add(scale(d, 4.6), v3(0, 13, 0)), add(scale(d, 3.9), v3(0, top + 1.8, 0)), add(scale(d, RING.r + 0.05), v3(0, top - 0.1, 0))]); });
wire('line.batOut', 0.12, () => { const d = spoke(RING_OUT), f = FLOOR - BAT.y + 0.12; const o: V3[] = [add(scale(d, RING.r + 0.05), v3(0, low + 0.1, 0)), add(scale(d, 3.85), v3(0, low - 0.8, 0)), add(scale(d, 3.85), v3(0, f + 1.1, 0)), add(scale(d, 5.9), v3(0, f + 0.9, 0)), add(scale(d, 6.4), v3(0, f, 0))]; const a0 = (RING_OUT * TAU) / STEPS; for (let i = 1; i <= 8; i++) { const a = a0 + ((Math.PI / 2 + 0.42 - a0) * i) / 8; o.push(v3(Math.sin(a) * (6.4 + i * 1.2), f, Math.cos(a) * (6.4 + i * 1.2))); } const e = o[o.length - 1]; o.push(v3(16.6, f, e.z), v3(16.6, 2.4, e.z), v3(16.6, 2.4, 0), v3(14.9, 2.4, 0)); return round(o, 4, 0.6); });
const along = (c: number, r: number, x0: number, x1: number) => { const w = (c * TAU) / STEPS, y = -Math.cos(w) * r, z = -Math.sin(w) * r; return [v3(x0, y, z), v3(x1, y, z)]; };
wire('line.longIn', 0.17, () => [v3(0.2, 3.6, 0), ...along(DRUM_IN, BAR.r - 0.62, 1.4, drumX(0) - BAR.half - BAR.x0)]);
wire('line.longOut', 0.17, () => along(DRUM_OUT, BAR.r - 0.62, 0, 1.6));
// from the doors of the two rooms along the walls of the nave to the board
wire('line.hallG', 0.13, () => round([v3(-SIDE + 0.9, -8.3, 14), v3(-SIDE + 1.6, -5.4, 14), v3(-SIDE + 1.6, -5.4, -46), v3(-15.2, -5.4, -47.6), v3(-14.6, -5.4, -46.9), v3(-14.6, -7, BOARD_Z + 0.35)]));
wire('line.hallA', 0.13, () => round([v3(SIDE - 0.9, 7.7, -14), v3(SIDE - 1.6, 9.3, -14), v3(SIDE - 1.6, 9.3, -46), v3(16.8, 9.3, -47.4), v3(16.8, -7, -47.2), v3(14.6, -7, BOARD_Z + 0.35)]));

/* ---------------------------------------------------------------- thousands of small lamps */
const flat = (k: Kit, p: V3, u: V3, n: V3, w: number, h: number) => { const v = cross(n, u); k.quad(add(p, scale(u, -w)).addS(v, -h), add(p, scale(u, w)).addS(v, -h), add(p, scale(u, w)).addS(v, h), add(p, scale(u, -w)).addS(v, h)); };
/** group of a socket: by distance from the master lamp, so that the light can spread */
export const ringOf = (x: number, y: number) => Math.min(JACKS - 1, Math.floor(Math.hypot(x, y - 18.4) / 27 * JACKS));
for (let g = 0; g < JACKS; g++) models['jack' + g] = () => { const k = new Kit(); k.use('glow', WHITE); for (const [x, y] of SOCKETS) if (ringOf(x, y) === g) { flat(k, v3(x, y + 0.4, 0.13), v3(1, 0, 0), v3(0, 0, 1), 0.11, 0.075); flat(k, v3(x, y + 0.475, 0.06), v3(1, 0, 0), v3(0, 1, 0), 0.11, 0.07); flat(k, v3(x, y + 0.325, 0.06), v3(-1, 0, 0), v3(0, -1, 0), 0.11, 0.07); } return k; };
for (let g = 0; g < TINY; g++) models['tiny' + g] = () => {
  const k = new Kit(), rng = new Rng(100 + g); k.use('glow', WHITE);
  for (let i = 0; i < 230; i++) { const s = rng.next() < 0.5 ? -1 : 1, up = rng.next() < 0.5, bay = rng.int(7); if (!up && bay === 4) continue; if (up && ((s > 0 && bay === 2) || (s < 0 && bay === 1))) continue; const z = -HZ + bay * BAY + rng.range(1.2, BAY - 1.2), y = up ? GAL + 1.4 + rng.int(12) * 0.7 : FLOOR + 1 + rng.int(13) * 0.79; flat(k, v3(s * (SIDE - 0.93), y, z), v3(0, 0, -s), v3(-s, 0, 0), 0.07, 0.045); }
  return k;
};
for (let g = 0; g < STARS; g++) models['star' + g] = () => {
  const k = new Kit(), rng = new Rng(200 + g); k.use('glow', WHITE);
  for (let i = 0; i < 70; i++) { const j = rng.int(ARCH.length - 1), t = rng.next(), a = ARCH[j], b = ARCH[j + 1], p = v3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, rng.range(-HZ + 2, HZ - 2)), e = v3(b[0] - a[0], b[1] - a[1], 0).norm(), n = v3(-e.y, e.x, 0), s = rng.range(0.05, 0.11); flat(k, p.addS(n, 0.06), e, n, s, s); }
  return k;
};
for (let g = 0; g < CALLS63; g++) models['call' + g] = () => { const k = new Kit(); k.use('glow', WHITE); phonePlaces().forEach((f, i) => { if (i % CALLS63 === g) k.at(sub(f.p, v3(50, -13, 21)), Quat.axis(0, 1, 0, f.yaw), () => k.box(v3(0.34, 0.1, 0.12), v3(0.05, 0.05, 0.05), 0.02)); }); return k; };

/* ---------------------------------------------------------------- the great dial */
const HOLES = 10, holeAt = (i: number, r = 4.75) => { const a = 0.75 - (i * TAU) / 12.2; return v3(Math.cos(a) * r, Math.sin(a) * r, 0); };
const SEG = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
/** turned so that the front looks into the nave (-z) */
const front = Quat.axis(0, 1, 0, Math.PI);
models.dialPlate = () => {
  const k = new Kit();
  k.at(v3(), front, () => {
    k.use('paint', [0.09, 0.06, 0.05]).at(v3(0, 0, -0.1), rx(Math.PI / 2), () => k.lathe([[7.4, 0], [0.001, 0.02]], 48));
    for (let i = 0; i < HOLES; i++) {
      const c = holeAt(i), n = (i + 1) % 10, bits = SEG[n]; k.use('glow', WHITE).at(add(c, v3(0, 0, 0.02)), rx(Math.PI / 2), () => k.lathe([[1.0, 0], [0.001, 0.02]], 28));
      k.use('paint', INK); const s = 0.3, seg = (x: number, y: number, up: boolean) => k.box(add(c, v3(x, y, 0.08)), up ? v3(0.055, s * 0.92, 0.03) : v3(s * 0.8, 0.055, 0.03), 0.01);
      if (bits & 1) seg(0, 2 * s, false); if (bits & 2) seg(s, s, true); if (bits & 4) seg(s, -s, true); if (bits & 8) seg(0, -2 * s, false); if (bits & 16) seg(-s, -s, true); if (bits & 32) seg(-s, s, true); if (bits & 64) seg(0, 0, false);
    }
  });
  return k;
};
models.dial = () => {
  const k = new Kit();
  k.at(v3(), front, () => {
    k.use('metal', BRASS).at(v3(), rx(Math.PI / 2), () => { k.torus(6.9, 0.32, 72, 10); k.lathe([[3.2, -0.05], [3.2, 0.12], [2.7, 0.3], [0.9, 0.42], [0.001, 0.45]], 40); k.torus(6.1, 0.08, 64, 6); });
    for (let i = 0; i < HOLES; i++) { const c = holeAt(i), a = Math.atan2(c.y, c.x); k.use('metal', BRASS).at(c, rx(Math.PI / 2), () => k.torus(1.12, 0.17, 28, 8)); k.at(v3(), rz(a + TAU / 24.4), () => { k.use('paint', IVORY).box(v3(4.75, 0, 0), v3(1.55, 0.11, 0.1), 0.05); }); k.at(v3(), rz(a), () => { k.use('metal', BRASS).box(v3(6.25, 0, 0), v3(0.42, 0.5, 0.08), 0.04); k.box(v3(3.35, 0, 0), v3(0.35, 0.5, 0.08), 0.04); }); }
    k.use('glass', [0.5, 0.4, 0.25]).at(v3(0, 0, 0.1), rx(Math.PI / 2), () => k.lathe([[6.8, 0], [0.001, 0.12]], 48));
    k.use('metal', STEEL).at(v3(), rz(-0.62), () => k.box(v3(6.2, 0, 0.45), v3(1, 0.16, 0.1), 0.06));
  });
  return k;
};

/* ---------------------------------------------------------------- chandeliers and the lift */
models.halo = () => {
  const k = new Kit(); k.use('metal', BRASS); k.torus(4.2, 0.17, 64, 8); k.at(v3(0, -0.7, 0), undefined, () => k.torus(3.4, 0.11, 56, 8));
  k.lathe([[0.001, -1.1], [0.5, -0.8], [0.75, -0.2], [0.5, 0.5], [0.18, 0.9], [0.12, 1.6]], 20);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU, d = v3(Math.sin(a), 0, Math.cos(a)); k.use('metal', BRASS).cyl(scale(d, 4.2), add(scale(d, 4.2), v3(0, 0.35, 0)), 0.1, 0.13, 8); k.use('glow', WHITE).ball(add(scale(d, 4.2), v3(0, 0.56, 0)), v3(0.17, 0.22, 0.17), 10, 6); if (i % 3 === 0) { k.use('metal', BRASS).cyl(scale(d, 4.2), add(scale(d, 3.4), v3(0, -0.7, 0)), 0.04, 0.04, 6); k.cyl(scale(d, 4.1), add(scale(d, 0.12), v3(0, 1.5, 0)), 0.045, 0.045, 6); k.cyl(add(scale(d, 3.4), v3(0, -0.7, 0)), add(scale(d, 0.5), v3(0, -0.5, 0)), 0.05, 0.05, 6); } }
  return k;
};
models.chain = () => { const k = new Kit(); k.use('metal', BRASS); for (let i = 0; i < 46; i++) k.at(v3(0, 1.8 + i * 0.55, 0), rz(0).mul(Quat.axis(0, 1, 0, i % 2 ? 0 : Math.PI / 2)).mul(rx(Math.PI / 2)), () => k.torus(0.2, 0.055, 10, 5, undefined, 0, TAU), v3(1, 1, 1.6)); return k; };
models.cabin = () => {
  const k = new Kit(); k.use('metal', BRASS); for (const y of [-2.2, 2.2]) k.box(v3(0, y, 0), v3(1.7, 0.14, 1.7), 0.05); for (const x of [-1.6, 1.6]) for (const z of [-1.6, 1.6]) k.box(v3(x, 0, z), v3(0.1, 2.2, 0.1), 0.03);
  k.use('paint', [0.3, 0.09, 0.06]).box(v3(0, -1.3, 0), v3(1.55, 0.8, 1.55), 0.05); k.use('metal', STEEL); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { k.cyl(v3(-1.3 + i * 0.52, -0.5, s * 1.55), v3(-1.3 + i * 0.52, 2.1, s * 1.55), 0.03, 0.03, 6); k.cyl(v3(s * 1.55, -0.5, -1.3 + i * 0.52), v3(s * 1.55, 2.1, -1.3 + i * 0.52), 0.03, 0.03, 6); }
  k.use('glow', [1, 0.7, 0.35]).box(v3(0, 2, 0), v3(0.7, 0.06, 0.7), 0.02); k.use('metal', STEEL).cyl(v3(0, 2.3, 0), v3(0, 3.2, 0), 0.3, 0.12, 12); return k;
};
