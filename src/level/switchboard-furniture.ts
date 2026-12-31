import { V3, add, scale, v3 } from '../core/math';
import { CALLS } from './switchboard-rooms';
import type { PropDef } from './types';

// Furniture of chapter 6. Names and sizes: src/level/props.json
/** 63 telephones on the shelves of the message room, one for every family. */
export function phonePlaces(): { p: V3; yaw: number }[] {
  const o: { p: V3; yaw: number }[] = [];
  for (let k = 0; k < 8; k++) if (k !== 2 && k !== 6) { const a = (k * Math.PI) / 4, d = v3(Math.sin(a), 0, Math.cos(a)), u = v3(d.z, 0, -d.x); for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) if (o.length < 63 && !(k === 7 && j === 3)) o.push({ p: add(CALLS, add(scale(d, 8.1), v3(0, -6 + j * 1.9 + 0.07, 0))).addS(u, (i - 1) * 2.1), yaw: a + Math.PI }); }
  return o;
}
export function props(): PropDef[] {
  return phonePlaces().map((f) => ({ m: 'phone', p: f.p, yaw: f.yaw, fixed: true }));
}
