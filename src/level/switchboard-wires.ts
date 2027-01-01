import { Rng, V3, v3 } from '../core/math';

// The power puzzle of chapter 6 as plain data. Rooms, models, script and test read the same numbers.
// One rule everywhere: a part turns one step when it is shot, and the light follows the cable it meets.

export const STEPS = 8;
/** Something that turns. wires: pairs of contacts that are joined by a live cable. For rings and drums the first
 *  contact is on the side the light comes from, for discs both ends are on the rim. */
export interface Rotor { id: string; wires: [number, number][]; start: number }

/** Battery room: three rings on a column, light runs from top to bottom. One live cable each. */
export const RINGS: Rotor[] = [
  { id: 'ring0', wires: [[0, 2]], start: 3 },
  { id: 'ring1', wires: [[0, 5]], start: 1 },
  { id: 'ring2', wires: [[0, 3]], start: 6 },
];
export const RING_IN = 0, RING_OUT = (0 + 2 + 5 + 3) % STEPS;

/** Long Distance: four wall sections around the ship. A short and a long cable in each, only some mixtures arrive. */
export const DRUMS: Rotor[] = [
  { id: 'drum0', wires: [[0, 1], [4, 7]], start: 2 },
  { id: 'drum1', wires: [[0, 3], [5, 6]], start: 5 },
  { id: 'drum2', wires: [[0, 1], [3, 6]], start: 1 },
  { id: 'drum3', wires: [[0, 3], [4, 5]], start: 6 },
];
/** in at the top, out at the top again: two long and two short cables end there */
export const DRUM_IN = 4, DRUM_OUT = (4 + 1 + 1 + 3 + 3) % STEPS;

/** The board: contacts counted counter-clockwise from three o'clock. */
export const DISC_R = 3.3;
export const DISCS: (Rotor & { x: number; y: number })[] = [
  { id: 'discA', x: -8.6, y: -1.5, wires: [[0, 3], [5, 6]], start: 3 },
  { id: 'discC', x: 8.6, y: -1.5, wires: [[0, 3], [5, 7]], start: 6 },
  { id: 'discB', x: 0, y: 4.4, wires: [[0, 2], [4, 6]], start: 1 },
  { id: 'discD', x: 0, y: 13.2, wires: [[0, 4], [2, 6]], start: 2 },
];
/** Cables fixed to the wall. from/to: disc and contact, or a named end. way: extra points on the board. */
export interface Fixed { id: string; from: [string, number] | string; to: [string, number] | string; way?: [number, number][] }
export const FIXED: Fixed[] = [
  { id: 'inG', from: 'gold', to: ['discA', 4], way: [[-14.6, -1.5]] },
  { id: 'inA', from: 'aqua', to: ['discC', 0], way: [[14.6, -1.5]] },
  { id: 'ab', from: ['discA', 1], to: ['discB', 5] },
  { id: 'cb', from: ['discC', 3], to: ['discB', 7] },
  { id: 'bd1', from: ['discB', 3], to: ['discD', 5], way: [[-3.6, 8.8]] },
  { id: 'bd2', from: ['discB', 1], to: ['discD', 7], way: [[3.6, 8.8]] },
  { id: 'up1', from: ['discD', 3], to: 'lampL', way: [[-3.4, 17.4]] },
  { id: 'up2', from: ['discD', 1], to: 'lampR', way: [[3.4, 17.4]] },
  // these end at an empty socket
  { id: 'no1', from: ['discA', 7], to: 'x1', way: [[-5.2, -6.2]] },
  { id: 'no2', from: ['discC', 5], to: 'x2', way: [[5.2, -6.2]] },
  { id: 'no3', from: ['discA', 3], to: 'x3', way: [[-12, 4.6]] },
  { id: 'no4', from: ['discC', 1], to: 'x4', way: [[12, 4.6]] },
];

const mod = (n: number) => ((n % STEPS) + STEPS) % STEPS;
/** One lit cable, in the order in which the light runs through. wire: number of the cable on the part. flip: enters at the second contact. */
export interface Lit { id: string; wire: number; flip: boolean }

/** Follows the light through rings or drums. turns: how many steps each part has been turned. */
export function chain(parts: Rotor[], turns: number[], from: number, to: number) {
  const lit: Lit[] = []; let c = from;
  for (let i = 0; i < parts.length; i++) {
    const k = parts[i].wires.findIndex((w) => mod(w[0] + turns[i]) === c); if (k < 0) return { lit, end: -1, ok: false, at: i };
    lit.push({ id: parts[i].id, wire: k, flip: false }); c = mod(parts[i].wires[k][1] + turns[i]);
  }
  return { lit, end: c, ok: c === to, at: parts.length };
}

/** Follows both lights over the board. gold, aqua: is there current on that line? */
export function board(turns: Record<string, number>, gold: boolean, aqua: boolean) {
  const lit: Lit[][] = [], ends: string[] = [];
  for (const [src, on] of [['gold', gold], ['aqua', aqua]] as const) {
    if (!on) continue;
    const run: Lit[] = []; lit.push(run); let f = FIXED.find((x) => x.from === src)!, back = false;
    for (let guard = 0; guard < 24; guard++) {
      run.push({ id: f.id, wire: -1, flip: back }); const e: [string, number] | string = back ? f.from : f.to; if (typeof e === 'string') { ends.push(e); break; }
      const d: Rotor = DISCS.find((x) => x.id === e[0])!, t = turns[d.id]; let out = -1;
      d.wires.forEach((w, k) => { for (const s of [0, 1]) if (mod(w[s] + t) === e[1]) { out = mod(w[1 - s] + t); run.push({ id: d.id, wire: k, flip: s === 1 }); } });
      if (out < 0) break;
      const n: Fixed | undefined = FIXED.find((x) => (Array.isArray(x.from) && x.from[0] === d.id && x.from[1] === out) || (Array.isArray(x.to) && x.to[0] === d.id && x.to[1] === out)); if (!n) break;
      back = !(Array.isArray(n.from) && n.from[0] === d.id && n.from[1] === out); f = n;
    }
  }
  return { lit, ends, ok: ends.includes('lampL') && ends.includes('lampR') };
}

/** The fewest shots from here to an answer: for hints and for the computer pilot. */
export function solveChain(parts: Rotor[], turns: number[], from: number, to: number) {
  let best: number[] | null = null, bc = 1e9; const t = parts.map(() => 0);
  const go = (i: number) => { if (i === parts.length) { if (!chain(parts, t, from, to).ok) return; const c = t.reduce((s, x, k) => s + mod(x - turns[k]), 0); if (c < bc) { bc = c; best = t.slice(); } return; } for (let k = 0; k < STEPS; k++) { t[i] = k; go(i + 1); } };
  go(0); return best!;
}
export function solveBoard(turns: Record<string, number>) {
  const ids = DISCS.map((d) => d.id), t: Record<string, number> = {}; let best: Record<string, number> | null = null, bc = 1e9;
  const go = (i: number, c: number) => { if (c >= bc) return; if (i === ids.length) { if (board(t, true, true).ok) { bc = c; best = { ...t }; } return; } for (let k = 0; k < STEPS; k++) { t[ids[i]] = k; go(i + 1, c + mod(k - turns[ids[i]])); } };
  go(0, 0); return best!;
}

/* ---------------------------------------------------------------- where it stands */
export const BAT = v3(-64, -8, 14);
export const RING = { r: 3.5, h: 1.45, gap: 0.35, top: -3.2 };
export const ringY = (i: number) => RING.top - RING.h - i * (2 * RING.h + RING.gap);
export const BAR = { y: 3, z: -14, x0: 40, r: 9.6, half: 6, gap: 2, first: 49 };
export const drumX = (i: number) => BAR.first + i * (2 * BAR.half + BAR.gap);
export const BAR_END = drumX(3) + BAR.half + 3;
export const BOARD_Z = -47.2;
/** contact k on a circle seen from the front, counted counter-clockwise */
export const contact = (k: number, r: number) => { const a = (k * Math.PI * 2) / STEPS; return [Math.cos(a) * r, Math.sin(a) * r] as [number, number]; };
export const discAt = (id: string): V3 => { const d = DISCS.find((x) => x.id === id)!; return v3(d.x, d.y, BOARD_Z + 0.5); };

/** 412 sockets around the discs: x, y on the board */
export const SOCKETS: [number, number][] = (() => {
  const l: [number, number][] = [], rng = new Rng(63);
  for (let j = 0; j < 27; j++) for (let i = 0; i < 26; i++) { const x = -12.5 + i, y = -6.2 + j; if (DISCS.every((d) => Math.hypot(x - d.x, y - d.y) > DISC_R + 0.85) && Math.hypot(x, y - 18.4) > 2) l.push([x, y]); }
  while (l.length > 412) l.splice(rng.int(l.length), 1); return l;
})();

/** Sockets with a call lamp, x and y on the board, in the order in which they ring. Well away from discs and cables. */
export const LINES: [number, number][] = [[6.5, 4.8], [-6.5, 5.8], [12.5, -5.2], [-12.5, -5.2], [8.5, 10.8], [-8.5, 11.8], [12.5, 7.8], [-11.5, 8.8]];

/* ---------------------------------------------------------------- where the light stops */
/** Place where the current jumps into nothing, and the direction out of the wall. null: it arrives where it should. */
export function deadEnds(p: 'battery' | 'long' | 'board', turns: Record<string, number>, gold: boolean, aqua: boolean): { p: V3; d: V3 }[] {
  if (p !== 'board') {
    const l = p === 'battery' ? RINGS : DRUMS, t = l.map((r) => turns[r.id]), r = chain(l, t, p === 'battery' ? RING_IN : DRUM_IN, p === 'battery' ? RING_OUT : DRUM_OUT); if (r.ok) return [];
    const i = r.lit.length, x = r.lit[i - 1], c = x ? mod(l[i - 1].wires[x.wire][1] + t[i - 1]) : p === 'battery' ? RING_IN : DRUM_IN, a = (c * Math.PI * 2) / STEPS;
    if (p === 'battery') { const d = v3(Math.sin(a), 0, Math.cos(a)); return [{ p: v3(BAT.x + d.x * (RING.r + 0.25), i < 3 ? ringY(i) + RING.h + 0.2 : ringY(2) - RING.h - 0.25, BAT.z + d.z * (RING.r + 0.25)), d }]; }
    const d = v3(0, Math.cos(a), Math.sin(a)); return [{ p: v3(i < 4 ? drumX(i) - BAR.half - 0.6 : drumX(3) + BAR.half + 0.4, BAR.y - d.y * (BAR.r - 0.8), BAR.z - d.z * (BAR.r - 0.8)), d }];
  }
  const o: { p: V3; d: V3 }[] = [], out = v3(0, 0, 1), onDisc = (id: string, k: number) => { const d = DISCS.find((x) => x.id === id)!, [x, y] = contact(k, DISC_R); return v3(d.x + x, d.y + y, BOARD_Z + 0.75); };
  for (const run of board(turns, gold, aqua).lit) {
    const x = run[run.length - 1]; if (x.wire >= 0) { const w = DISCS.find((d) => d.id === x.id)!.wires[x.wire]; o.push({ p: onDisc(x.id, mod(w[x.flip ? 0 : 1] + turns[x.id])), d: out }); continue; }
    const f = FIXED.find((k) => k.id === x.id)!, e = x.flip ? f.from : f.to; if (typeof e !== 'string') o.push({ p: onDisc(e[0], e[1]), d: out }); else if (e[0] === 'x' && f.way) { const [a, b] = f.way[f.way.length - 1]; o.push({ p: v3(a, b, BOARD_Z + 0.75), d: out }); }
  }
  return o;
}
