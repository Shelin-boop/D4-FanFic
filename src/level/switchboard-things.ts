import { TINT } from '../ui/tints';
import { Quat, V3, add, scale, v3 } from '../core/math';
import { BAR, BAT, BOARD_Z, DISCS, DISC_R, DRUMS, FIXED, LINES, RING, RINGS, STEPS, drumX, ringY } from './switchboard-wires';
import { stairThings } from './switchboard-stairs';
import type { RGB, ThingDef } from './types';

// Everything in chapter 6 that moves, lights up or can be shot at.
/** a line that rings: no cable and no socket has this color */ export const CALL: RGB = [0.12, 1, 0.22];
export const GOLD: RGB = [1, 0.4, 0.05], AQUA: RGB = [0.06, 0.62, 1], IDLE: RGB = [0.85, 0.8, 0.7];
/** The two currents have the colors of the options page, deeper, because glowing glass looks paler than paint. */
export function tones() { const k = (c: RGB, t: RGB, g: number) => { for (let i = 0; i < 3; i++) c[i] = Math.pow(t[i], 2.4) * (i === 1 ? g : 1); }; k(GOLD, TINT.gold, 0.88); k(AQUA, TINT.aqua, 0.75); }
/** nothing can touch a thing with this shape */
const AIR = { r: NaN };
/** local y runs along the barrel, that is along +x */
export const BARQ = Quat.basis(v3(0, 0, -1), v3(1, 0, 0), v3(0, -1, 0));
export const JACKS = 16, STARS = 6, TINY = 8, CALLS63 = 7, HALOS = [-28, -7, 14, 35];
export const DIAL = v3(0, 14, 48.2), CABIN = v3(73.6, 224, 84);
/** direction of contact k around a local y axis */
export const spoke = (k: number) => { const a = (k * Math.PI * 2) / STEPS; return v3(Math.sin(a), 0, Math.cos(a)); };

export function things(): ThingDef[] {
  const l: ThingDef[] = [], ghost = (id: string, model: string, p: V3, o: Partial<ThingDef> = {}) => l.push({ id, model, p, shape: AIR, solid: false, ...o });
  // three rings on the column
  RINGS.forEach((r, i) => {
    const c = v3(BAT.x, ringY(i), BAT.z); ghost(r.id, 'battery-ring', c); r.wires.forEach((_, k) => ghost(`${r.id}w${k}`, `${r.id}w${k}`, c, { tint: IDLE, glow: 0.02 }));
    for (let k = 0; k < STEPS; k++) l.push({ id: `${r.id}t${k}`, p: add(c, scale(spoke(k), RING.r)), q: Quat.look(scale(spoke(k), -1)), shape: { h: v3(1.5, RING.h, 0.12) }, solid: false, data: { part: r.id } });
  });
  // a strip between the walls and the dome of the battery room, both end at different heights
  ghost('cornice', 'cornice', v3(BAT.x, 2, BAT.z));
  // four sections of the barrel
  DRUMS.forEach((r, i) => {
    const c = v3(drumX(i), BAR.y, BAR.z); ghost(r.id, 'drum', c); r.wires.forEach((_, k) => ghost(`${r.id}w${k}`, `${r.id}w${k}`, c, { tint: IDLE, glow: 0.02 }));
    for (let k = 0; k < STEPS; k++) { const d = BARQ.rot(spoke(k)); l.push({ id: `${r.id}t${k}`, p: add(c, scale(d, BAR.r - 0.25)), q: Quat.look(d, v3(1, 0, 0)), shape: { h: v3(4, BAR.half, 0.15) }, solid: false, data: { part: r.id } }); }
  });
  // discs and cables of the board
  for (const d of DISCS) {
    const c = v3(d.x, d.y, BOARD_Z + 0.25); l.push({ id: d.id, model: 'disc', p: c, shape: { h: v3(DISC_R * 0.94, DISC_R * 0.94, 0.4) }, solid: false, data: { part: d.id } });
    d.wires.forEach((_, k) => ghost(`${d.id}w${k}`, `${d.id}w${k}`, c, { tint: IDLE, glow: 0.02 }));
  }
  for (const f of FIXED) ghost(f.id, 'fix.' + f.id, v3(0, 0, BOARD_Z), { tint: IDLE, glow: 0.02 });
  ghost('lampL', 'masterL', v3(0, 18.4, BOARD_Z + 0.3), { tint: IDLE, glow: 0.04 }); ghost('lampR', 'masterR', v3(0, 18.4, BOARD_Z + 0.3), { tint: IDLE, glow: 0.04 });
  // be the operator: lamps of the lines, and the cord that hangs there once a call has been put through
  ghost('linerims', 'linerims', v3(0, 0, BOARD_Z)); LINES.forEach(([x, y], i) => { l.push({ id: 'line' + i, model: 'linelamp', p: v3(x, y, BOARD_Z + 0.2), shape: { r: 0.8 }, solid: false, tint: CALL, glow: 0.03, data: { line: i } }); ghost('cord' + i, 'cord' + i, v3(0, 0, 0), { tint: i % 2 ? [0.9, 0.36, 0.05] : [0.75, 0.07, 0.03], glow: 0.14, visible: false }); });
  ghost('linehalo', 'linehalo', v3(0, 0, BOARD_Z + 0.5), { tint: CALL, glow: 0, visible: false });
  // lines from room to room
  ghost('batIn', 'line.batIn', BAT, { tint: GOLD, glow: 0.5 }); ghost('batOut', 'line.batOut', BAT, { tint: GOLD, glow: 0.03 }); ghost('batLamp', 'bigLamp', v3(BAT.x + 14.6, -5.6, BAT.z), { tint: GOLD, glow: 0.1, data: { tint: 'gold' } });
  ghost('longIn', 'line.longIn', v3(BAR.x0, BAR.y, BAR.z), { tint: AQUA, glow: 0.5 }); ghost('longOut', 'line.longOut', v3(drumX(3) + BAR.half, BAR.y, BAR.z), { tint: AQUA, glow: 0.03 }); ghost('longLamp', 'bigLamp', v3(drumX(3) + BAR.half + 1.6, BAR.y + BAR.r - 1.1, BAR.z), { tint: AQUA, glow: 0.1, data: { tint: 'aqua' } });
  ghost('hallG', 'line.hallG', v3(0, 0, 0), { tint: GOLD, glow: 0.03 }); ghost('hallA', 'line.hallA', v3(0, 0, 0), { tint: AQUA, glow: 0.03 });
  // the light itself, running along the cable
  for (const [id, x, y, tint] of [['signG', -9.5, 0, 'gold'], ['signA', 9.5, 0, 'aqua']] as const) l.push({ id, p: v3(x, y, BOARD_Z + 1.2), shape: { h: v3(0.1, 0.1, 0.1) }, solid: false, data: { tint } });
  ghost('sparkG', 'spark', v3(0, 0, 0), { tint: GOLD, glow: 1, visible: false }); ghost('sparkA', 'spark', v3(0, 0, 0), { tint: AQUA, glow: 1, visible: false });
  // small lamps in groups
  for (let i = 0; i < JACKS; i++) ghost('jack' + i, 'jack' + i, v3(0, 0, BOARD_Z), { tint: [1, 0.75, 0.4], glow: 0 });
  for (let i = 0; i < TINY; i++) ghost('tiny' + i, 'tiny' + i, v3(0, 0, 0), { tint: i % 3 ? [1, 0.6, 0.2] : [0.3, 0.9, 0.9], glow: i < 3 ? 0.5 : 0 });
  for (let i = 0; i < STARS; i++) ghost('star' + i, 'star' + i, v3(0, 0, 0), { tint: [1, 0.85, 0.6], glow: 0 });
  for (let i = 0; i < CALLS63; i++) ghost('call' + i, 'call' + i, v3(50, -13, 21), { tint: [1, 0.12, 0.05], glow: 1 });
  // the great dial
  ghost('plate', 'dialPlate', DIAL, { tint: [1, 0.8, 0.5], glow: 0.35 }); l.push({ id: 'rose', model: 'dial', p: v3(DIAL.x, DIAL.y, DIAL.z - 0.35), shape: { h: v3(6.6, 6.6, 0.45) }, solid: true });
  // chandeliers: the chain can be shot
  HALOS.forEach((z, i) => { l.push({ id: 'halo' + i, model: 'halo', p: v3(0, 11, z), shape: { r: 1.1 }, solid: true, hp: 60, tint: [1, 0.72, 0.4], glow: 0.05 }); ghost('chain' + i, 'chain', v3(0, 11, z)); l.push({ id: 'link' + i, p: v3(0, 24.5, z), shape: { h: v3(0.45, 11.5, 0.45) }, solid: false, data: { halo: i } }); });
  l.push({ id: 'cabin', model: 'cabin', p: CABIN, shape: { h: v3(1.7, 2.3, 1.7) }, solid: true, glow: 1 }, ...stairThings());
  return l;
}
