import { Quat, Rng, V3, add, scale, v3 } from '../core/math';
import { isProp } from './props';
import type { Rooms } from './switchboard-rooms';
import type { PropDef } from './types';

// Furniture of chapter 6. Names and sizes: src/level/props.json. The front of a model looks along +z, yaw turns it.
const CALLS = v3(50, -13, 21), FLOOR = -20, UP = -3.6;
/** 63 telephones on the shelves of the message room, one for every family. */
export function phonePlaces(): { p: V3; yaw: number }[] {
  const o: { p: V3; yaw: number }[] = [];
  for (let k = 0; k < 8; k++) if (k !== 2 && k !== 6) { const a = (k * Math.PI) / 4, d = v3(Math.sin(a), 0, Math.cos(a)), u = v3(d.z, 0, -d.x); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) if (o.length < 63 && !(k === 7 && j === 3)) o.push({ p: add(CALLS, add(scale(d, 8.1), v3(0, -6 + j * 1.9 + 0.07, 0))).addS(u, (i - 1) * 2.1), yaw: a + Math.PI }); }
  return o;
}

export function props(R: Rooms): PropDef[] {
  const l: PropDef[] = [], rng = new Rng(63), PI = Math.PI;
  const put = (m: string, x: number, y: number, z: number, yaw = 0, o: Partial<PropDef> = {}) => { l.push({ m, p: v3(x, y, z), yaw, ...o }); };
  /** the halls are so high that furniture of normal size looks like a toy */ const BIG = 1.35;
  /** several things around one place that turns as a whole. Local +z is the front */
  const group = (x: number, y: number, z: number, yaw: number, f: (at: (m: string, u: number, h: number, w: number, turn?: number, o?: Partial<PropDef>) => void) => void) => { const c = Math.cos(yaw) * BIG, s = Math.sin(yaw) * BIG; f((m, u, h, w, turn = 0, o = {}) => put(m, x + u * c + w * s, y + h * BIG, z - u * s + w * c, yaw + turn, { ...o, s: (o.s ?? 1) * BIG })); };

  /* ---------------------------------------------- the operators' desks */
  // the front row was left in the middle of a call: cords, coffee, a hat
  const on = ['headset', 'phone', 'directories', 'paper', 'cup1', 'typewriter', 'headset', 'stereo'];
  R.seats.forEach(({ p, a, r, y }, i) => {
    const d = v3(Math.sin(a), 0, Math.cos(a)), u = v3(d.z, 0, -d.x), top = FLOOR + y + 1.13, c = v3(0, 0, -49 - 1.5), at = (rr: number, s: number) => add(c, scale(d, rr)).addS(u, s);
    const st = add(p, v3(rng.range(-0.25, 0.25), 0, rng.range(-0.25, 0.25))); put(i % 5 === 3 ? 'sidechair' : 'stool', st.x, st.y, st.z, a + PI + rng.range(-0.7, 0.7), { s: 1.2 });
    const b = at(r + 0.28, -0.72); put('banker', b.x, top, b.z, a, { id: 'banker' + i, s: 1.4 });
    const m = on[(i * 5 + 2) % on.length], q = at(r + 0.33, 0.1 + rng.range(-0.15, 0.15)); if (m !== 'cup1') put(m, q.x, top, q.z, a + rng.range(-0.25, 0.25), { s: 1.4 }); if (i % 2) { const e = at(r + 0.36, 0.62); put(i % 4 === 1 ? 'paper' : 'ashtray', e.x, i % 4 === 1 ? top : FLOOR + y, e.z, a + rng.range(-0.6, 0.6)); }
  });
  /* ---------------------------------------------- people used to wait here: rows of chairs on both sides of the runner */
  for (let r = 0; r < 7; r++) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) {
    const z = 14 + r * 3.5, x = s * (5.8 + k * 1.75), n = rng.next(); if (n < 0.1) continue; // a few are missing, a few have fallen over
    if (n < 0.17) l.push({ m: 'carved', p: v3(x + rng.range(-0.6, 0.6), FLOOR + 0.32, z + rng.range(-0.5, 0.5)), q: Quat.axis(0, 1, 0, rng.range(0, 6)).mul(Quat.axis(1, 0, 0, -PI / 2)), s: BIG }); else put('carved', x, FLOOR, z, PI + rng.range(-0.12, 0.12), { s: BIG });
    if (n > 0.93) put(['hat1', 'hat3', 'umbrellas', 'case2'][rng.int(4)], x + 0.85, FLOOR, z + 0.2, rng.range(0, 6), { s: BIG });
  }
  // between the columns, close to the board: seats for guests with patience. The Night Manager throws with these
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) group(s * 10.6, FLOOR, -20.5 + i * 11.5, -s * PI / 2, (at) => {
    if ((i + (s > 0 ? 1 : 0)) % 2) { at('sofa', 0, 0, 0); at('coffee', 0, 0, 1.3); at('ashtray', 1.4, 0, 0.3); at('case' + (1 + i), -1.6, 0, 0.3, 0.4); at('books', 0.2, 0.44, 1.3, 0.5); }
    else { at('clubRed', -0.8, 0, 0, 0.3); at('clubRed', 0.8, 0, 0, -0.3); at('side', 0, 0, 0.2); at('tablelamp', 0, 0.57, 0.2); at('trunk', 1.9, 0, 0.2, 0.5); at('hat1', 1.9, 0.55, 0.2); }
  });
  /* ---------------------------------------------- the reception at the entrance */
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) put('counter', s * (7.6 + i * 2), FLOOR, 44.6, PI); put('bell', s * 7.3, FLOOR + 1.1, 44.4); put('phone', s * 9.4, FLOOR + 1.1, 44.5, PI); put(s < 0 ? 'register' : 'typewriter', s * 11.2, FLOOR + 1.1, 44.5, PI); put('banker', s * 8.3, FLOOR + 1.1, 44.6, PI); put('paper', s * 10.2, FLOOR + 1.1, 44.3, 0.3);
    put('stool', s * 8.2, FLOOR, 46, PI); put('stool', s * 10.4, FLOOR, 46.2, 2.6); for (let i = 0; i < 3; i++) put('rope', s * 5.4 + (s < 0 ? -0 : 0), FLOOR, 39.4 + i * 1.35, -PI / 2);
    put('urn', s * 13, FLOOR, 47.4); put('palm', s * 13, FLOOR + 1.1, 47.4, s, { s: 0.9 }); put('longcase', s * 12.6, FLOOR, -46.4 + 0, 0);
  }
  /* ---------------------------------------------- aisles: benches of the mechanics between the relays */
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const z = -49 + (i + 0.5) * 14, door = i === 4, x = s * (i < 2 ? 22.6 : 19.6); if (door) { put('extinguisher', s * 25.9, FLOOR, z + 6.4, -s * PI / 2); put('hatstand', s * 25.8, FLOOR, z - 6.6); continue; }
    if ((i + (s > 0 ? 1 : 0)) % 2 === 0) group(x, FLOOR, z, s * PI / 2, (at) => {
      at('cabinet', -1.9, 0, -0.4, 0); at('table', 0, 0, 0, 0, { s: 1.35 }); at('table', 1, 0, 0, 0, { s: 1.35 }); const h = 1.0; at('relay', -0.2, h, 0.1, 0.4, { s: 1.5 }); at('galvano', 0.35, h, -0.1, -0.3, { s: 1.4 }); at('relay', 0.9, h, 0.12, -0.5, { s: 1.5 }); at('banker', 1.35, h, -0.15, 0.2); at('books', 0.7, h, -0.3, 0.5); at('stool', 0.4, 0, 1.05, rng.range(0, 6)); at('toolcase', 1.9, 0, 0.3, 0.3); at('coil', 2.7, 0, 0.1);
    });
    else group(x, FLOOR, z, s * PI / 2, (at) => { at('cart', 0, 0, 0, 0.3 + rng.range(-0.5, 0.5)); at('testset', -1.9, 0, 0, 0.3); at('directories', -1.1, 0, 0.5, 0.4); at('coil', 1.4, 0, 0.6); at('cabledrum', 2.6, 0, -0.2, 0.25); });
  }
  for (const s of [-1, 1]) for (const [y, z] of [[FLOOR, -36], [FLOOR, -8], [FLOOR, 30], [UP, -22], [UP, 20], [UP, 36]]) if (!(y === UP && s > 0 && z === -22)) { put('ladder', s * 24.2, y, z + s * 1.5, -s * PI / 2, { s: 1.6 }); if (z % 4 === 0) put('toolcase', s * 23.2, y, z + s * 3.4, 0.6, { s: 1.4 }); }
  for (const s of [-1, 1]) { put('cabledrum', s * 12.2, FLOOR, -40.6, 0.9 * s, { s: 1.5 }); put('cabledrum', s * 12.6, FLOOR, -4.2, 0.4 * s, { s: 1.5 }); put('coil', s * 11, FLOOR, -38.4, 0, { s: 1.5 }); }
  for (const s of [-1, 1]) for (let i = 1; i < 7; i++) {
    const z = -49 + i * 14, k = (i + (s > 0 ? 2 : 0)) % 4; if (i === 4 || i === 5) continue; // the side doors
    group(s * 21.4, FLOOR, z, s * PI / 2, (at) => {
      if (k === 0) { at('vending', -0.7, 0, 0); at('postbox', 0.6, 0, 0); at('ashtray', 1.3, 0, 0.1); }
      if (k === 1) { at('directories', -1.1, 0, 0, 0.1); at('directories', -0.7, 0, 0.1, 0.6); at('directories', -0.9, 0, -0.45, 1.4); at('cart', 0.4, 0, 0, 0.3); at('directories', 0.4, 0.17, 0, 0.5); at('cabledrum', 1.9, 0, 0, 1.2); }
      if (k === 2) { at('ladder', -2.7, 0, 0, 0.5); at('cabinet', -0.9, 0, 0); at('cabinet', 0.9, 0, 0, PI); at('hat4', -0.6, 2.31, 0, 1); at('bucket', 1.9, 0, 0.2); at('toolcase', 0.8, 2.31, 0, 0.6); }
      if (k === 3) { at('counter', 0, 0, 0); at('galvano', -0.5, 1.1, 0, 0.4, { s: 1.4 }); at('relay', 0, 1.1, 0.1, 0.3, { s: 1.4 }); at('relay', 0.4, 1.1, -0.1, 1.1, { s: 1.4 }); at('stool', -0.3, 0, 0.9); at('stool', 0.7, 0, 1, 1); }
    });
  }
  /* ---------------------------------------------- galleries: small seats with a view, books, a globe */
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const z = -49 + (i + 0.5) * 14; if ((s > 0 && i === 2) || (s < 0 && i === 1)) { put('extinguisher', s * 25.9, UP, z + 5.8, -s * PI / 2); continue; }
    if (s < 0 && i === 5) { group(-18.6, UP, z, 0.6, (at) => { at('rug', 0, 0.004, 0, 0, { fixed: true, s: 1.4 }); at('pianoGrand', 0, 0, 0); at('stool', 0, 0, 2.4); at('coupe', 0.4, 1.02, 0.6); at('torch', -1.5, 0, 0.8); }); continue; }
    group(s * 17.4, UP, z, s * PI / 2, (at) => {
      const k = (i + (s > 0 ? 3 : 0)) % 4; at('rug', 0, 0.004, 0.2, 0, { fixed: true });
      if (k === 0) { at('clubTeal', -1.1, 0, 0.1, 0.5); at('clubTeal', 1.1, 0, 0.1, -0.5); at('side', 0, 0, 0.3); at('tablelamp', 0, 0.57, 0.3); at('ashtray', 1.9, 0, 0.8); }
      if (k === 1) { at('sofaTeal', 0, 0, -0.1); at('coffee', 0, 0, 1.2); at('bottle3', 0.3, 0.44, 1.2); at('coupe', 0.05, 0.44, 1.3); at('coupe', -0.25, 0.44, 1.1); at('torch', -1.6, 0, -0.2); at('books', -0.4, 0.44, 1.15, 0.6); }
      if (k === 2) { at('globe', -1.2, 0, 0.3); at('armchair', 0.3, 0, 0, 0.2); at('armchair', 1.4, 0, 0.3, -0.6); at('torch', 2.2, 0, -0.1); at('gramophone', -0.2, 0, -0.9); }
      if (k === 3) { at('table', 0, 0, 0.3); at('sidechair', -0.8, 0, 0.3, PI / 2); at('sidechair', 0.8, 0, 0.3, -PI / 2); at('phone', 0, 0.74, 0.35); at('paper', 0.2, 0.74, 0.1, 0.5); at('pot', -1.9, 0, 0); at('fern', -1.9, 0.6, 0); }
    });
    if (i % 2) { put('pot', s * 15.4, UP, z + 6.2); put(i % 4 === 1 ? 'broad' : 'blade', s * 15.4, UP + 0.6, z + 6.2, i, { s: 1.1 }); }
  }
  for (const s of [-1, 1]) for (let i = 1; i < 7; i++) put('banner', s * 14.9, 9.2, -49 + i * 14, -s * PI / 2, { fixed: true });
  /* ---------------------------------------------- lift lobby */
  for (const s of [-1, 1]) { put('bench', s * 4.6, -18.5, 68, -s * PI / 2); put('ashtray', s * 4.4, -18.5, 66.4); put('poster' + (s < 0 ? 1 : 3), s * 5.36, -13.6, 61.4, -s * PI / 2, { fixed: true }); put('poster' + (s < 0 ? 4 : 2), s * 5.36, -13.6, 70.4, -s * PI / 2, { fixed: true }); put('sconce', s * 5.36, -12.4, 65.9, -s * PI / 2, { fixed: true }); put('pot', s * 4.3, -18.5, 73.6); put('palm', s * 4.3, -17.9, 73.6, s * 2, { s: 0.75 }); }
  put('case3', 2.7, -18.5, 72, 0.5); put('hatbox', 3.3, -18.5, 72.3);
  /* ---------------------------------------------- battery room */
  for (let k = 0; k < 6; k++) { const a = k * PI / 3 + 0.27, x = -64 + Math.sin(a) * 9.6, z = 14 + Math.cos(a) * 9.6; if (k % 2) { put('table', x, FLOOR, z, a, { s: 1.3 }); put('galvano', x, FLOOR + 0.96, z, a + 1, { s: 1.4 }); put('helmet', x + 0.9, FLOOR, z + 0.3, a); put('bucket', x - 0.8, FLOOR, z - 0.5); } else { put(k ? 'testset' : 'cabledrum', x, FLOOR, z, a + 0.6, { s: 1.4 }); put(k ? 'toolcase' : 'coil', x + 1.9, FLOOR, z + 0.9, a, { s: 1.4 }); } }
  put('extinguisher', -48.4, FLOOR, 8.4, -PI / 2); put('extinguisher', -48.4, FLOOR, 19.6, -PI / 2); put('stool', -56.5, FLOOR, 10, 1); put('cup', -57.4, FLOOR, 20, 0.4, { s: 1.4 });
  /* ---------------------------------------------- end station of Long Distance: five clocks, five cities */
  const TX = 112.6, TY = -4, TZ = -14; put('rug', TX, TY + 0.004, TZ, 0, { fixed: true, s: 2 }); put('globe', TX, TY, TZ, 0.6, { s: 2.2 });
  for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4, x = TX + Math.sin(a) * 3.4, z = TZ + Math.cos(a) * 3.4; put(k % 2 ? 'sofa' : 'club', x, TY, z, a, { s: BIG }); put('ashtray', x + Math.cos(a) * 1.9, TY, z - Math.sin(a) * 1.9, 0, { s: BIG }); }
  for (let k = 1; k < 6; k++) { const a = k * PI / 4, d = 6.5; put('longcase', TX + Math.sin(a) * d, TY, TZ + Math.cos(a) * d, a + PI, { s: 1.8 }); if (k % 2) { put('case' + (1 + (k >> 1)), TX + Math.sin(a + 0.22) * d, TY, TZ + Math.cos(a + 0.22) * d, a, { s: BIG }); put('trunk', TX + Math.sin(a - 0.24) * d, TY, TZ + Math.cos(a - 0.24) * d, a + 0.3, { s: BIG }); } }
  /* ---------------------------------------------- recorded calls: one chair for somebody who listens */
  phonePlaces().forEach((f, i) => put('phone', f.p.x, f.p.y, f.p.z, f.yaw, { id: 'call' + i, s: 2 }));
  const bags = ['case1', 'case2', 'case3', 'case4', 'trunk', 'hatbox', 'umbrellas', 'case2', 'trunk'];
  for (const k of [0, 1, 3, 4, 5, 7]) for (let i = 0; i < 7; i++) {
    const a = (k * PI) / 4 + (i - 3) * 0.105, d = 6.9 - (i % 2) * 0.75, m = bags[(k * 5 + i * 2) % bags.length], y = i === 2 && k % 2 ? 0.55 * 1.5 : 0;
    if (y) { put('trunk', CALLS.x + Math.sin(a) * d, FLOOR, CALLS.z + Math.cos(a) * d, a, { s: 1.5 }); put('hatbox', CALLS.x + Math.sin(a) * d, FLOOR + y, CALLS.z + Math.cos(a) * d, a + 1, { s: 1.5 }); } else put(m, CALLS.x + Math.sin(a) * d, FLOOR, CALLS.z + Math.cos(a) * d, a + rng.range(-0.8, 0.8), { s: 1.5 });
  }
  group(CALLS.x + 0.4, FLOOR, CALLS.z + 1.6, 2.4, (at) => { at('rug', 0, 0.004, 0.2, 0, { fixed: true, s: 1.6 }); at('club', 0, 0, 0); at('side', 0.95, 0, 0.15); at('tablelamp', 0.95, 0.57, 0.05); at('coupe', 1.05, 0.57, 0.25); at('gramophone', -1.2, 0, 0.3, 0.4); at('paper', 0.3, 0, 0.9, 0.3); at('paper', -0.4, 0, 1.2, 1.3); at('books', 1.0, 0, 0.8, 0.8); });
  /* ---------------------------------------------- door log: one desk in front of the wall */
  group(0, FLOOR, -70.5, 0, (at) => { at('table', -0.5, 0, 0, 0, { s: 1.35 }); at('table', 0.5, 0, 0, 0, { s: 1.35 }); at('carved', 0, 0, 1.1, PI); at('banker', -0.8, 1, 0, PI); at('typewriter', 0.1, 1, 0, PI); at('bell', 0.75, 1, 0.2); at('books', 0.75, 1, -0.2, 0.3); at('paper', -0.4, 1, 0.2, 0.1); });
  for (const s of [-1, 1]) {
    put('longcase', s * 5.6, FLOOR, -56.6, PI, { s: 1.6 }); put('longcase', s * 7, FLOOR, -56.6, PI, { s: 1.6 }); put('clock', s * 6.3, -5.4, -55.62, PI, { fixed: true, s: 1.6 }); put('ashtray', s * 4.6, FLOOR, -57.4, 0, { s: BIG });
    // the archive: every door since the opening year, in rows
    for (let r = 0; r < 4; r++) { const z = -59.6 - r * 3.7; for (let k = 0; k < 2; k++) put(['shelfB', 'cabinet', 'shelfC', 'shelfB'][(r + k * 2 + (s > 0 ? 1 : 0)) % 4], s * (6.5 + k * 2.15), FLOOR, z, 0, { s: 1.5 }); if (r % 2 === (s > 0 ? 0 : 1)) put('cart', s * 7.4, FLOOR, z + 1.7, 0.5 * s, { s: BIG }); else { put('trunk', s * 8.6, FLOOR, z + 1.6, 0.4, { s: BIG }); put('books', s * 8.6, FLOOR + 0.75, z + 1.6, 1, { s: 1.6 }); put('books', s * 6.4, FLOOR, z + 1.4, 2, { s: 1.8 }); } }
  }
  // drawers were pulled out in a hurry
  for (let i = 0; i < 16; i++) put('paper', rng.range(-8, 8), FLOOR, rng.range(-76, -58), rng.range(0, 6), { s: 1.3 });
  /* ---------------------------------------------- guest floor: doors, lamps and what stands in front of doors at night */
  const F = R.paths.floor; let no = 0;
  for (let s = 16; s < F.len - 6; s += 9) for (const e of [-1, 1]) {
    const a = F.at(s + (e > 0 ? 4.5 : 0)), r = v3(-a.t.z, 0, a.t.x).norm(), up = v3(r.y * a.t.z - r.z * a.t.y, r.z * a.t.x - r.x * a.t.z, r.x * a.t.y - r.y * a.t.x).norm(), q = Quat.look(scale(r, e), up); // front looks into the corridor
    const at = (m: string, along: number, h: number, out: number, o: Partial<PropDef> = {}, turn = 0) => l.push({ m, p: add(add(a.p, scale(r, e * (5 - out))), add(scale(up, h - 4.4), scale(a.t, along))), q: q.clone().mul(Quat.axis(0, 1, 0, turn)), ...o });
    at('door', 0, 0, 0.05, { fixed: true, s: 2 }); at('sconce', 2.5, 4, 0.06, { fixed: true, s: 2 }); no++;
    if (no % 7 === 2) { at('side', -2.2, 0, 0.6); at('vaseB', -2.2, 0.57, 0.6, { s: 0.6 }); } else if (no % 7 === 4) { at('coffee', -2, 0, 0.8); at('cloche', -2.1, 0.44, 0.8); at('bottle1', -1.7, 0.44, 0.9); } else if (no % 7 === 6) { at('case2', -1.9, 0, 0.5); at('hatbox', -2.5, 0, 0.6); } else if (no % 7 === 0) at('poster' + (1 + (no % 4)), -2.4, 3, 0.05, { fixed: true });
  }
  /* ---------------------------------------------- staircase and lock */
  for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; if (i % 2) put('poster' + (1 + (i >> 1)), 70 + Math.sin(a) * 13.4, 168 + i * 6, 84 + Math.cos(a) * 13.4, a + PI, { fixed: true, s: 1.8 }); }
  for (const s of [-1, 1]) { put('extinguisher', 66 + s * 12.2, 313, 20, -s * PI / 2); put('cart', 66 + s * 9.5, 313, -8, s); put('helmet', 66 + s * 9.2, 313, 2, 1); put('trunk', 66 + s * 10, 313, 12, s * 0.6); put('case1', 66 + s * 8.8, 313, 13, 2); }
  return l.filter((d) => isProp(d.m)); // own models appear as soon as they are in the shared file
}
