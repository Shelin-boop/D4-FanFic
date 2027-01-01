import { Quat, V3, v3 } from '../core/math';
import type { Shot, Thing, World } from '../sim/world';
import type { LampDef, PropDef, ThingDef } from './types';

/**
 * What the hotel has put into the cold for the winter, in groups with a reason to be there: the desk where goods come in, luggage
 * nobody has called for, trees for the ballroom, a banquet that was called off, things for the beach, and the chairs of the small
 * orchestra in the bell room. Only furniture: nothing here changes walls or light.
 */
type Row = [model: string, x: number, y: number, z: number, yaw?: number, size?: number];
interface Group { at: [number, number, number]; yaw?: number; rows: Row[] }

const HALL = -9, RING = -38, SNOW = -35;
/** chairs and stands of the orchestra, seen from the middle of the room */
const seats = (from: number, to: number, n: number, f: (i: number, a: number) => Row[]): Row[] => Array.from({ length: n }, (_, i) => f(i, from + ((to - from) * i) / (n - 1))).flat();
const polar = (a: number, r: number): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];

export const STOCK: Group[] = [
  // goods come in: counter, papers, scales, and the one chair
  { at: [13.5, HALL, 21.5], yaw: -2.5, rows: [['counter', 0, 0, 0, 0, 1.7], ['typewriter', -0.9, 1.87, 0.1, 0.2, 1.5], ['phone', 0.9, 1.87, 0.1, -0.3, 1.5], ['banker', 0.15, 1.87, -0.3, 0, 1.5], ['directories', 1.45, 1.87, -0.2, 0.2, 1.1], ['sidechair', 0.2, 0, -1.9, 0.2, 1.5], ['ashtray', 2.5, 0, 0.3, 0, 1.4], ['hatstand', -2.5, 0, 1.4, 0, 1.4], ['menu', 2.9, 0, 1.9, -0.2, 1.5]] },
  // luggage nobody has called for
  { at: [-9.4, HALL, 21.8], yaw: 2.2, rows: [['cart', 0, 0, 0, 0.3, 1.7], ['trunk', 2.3, 0, 0.3, 0.2, 1.8], ['trunk', 2.2, 0.95, 0.2, -0.15, 1.6], ['case2', 2.1, 1.77, 0.3, 0.4, 1.4], ['case1', 0.5, 0, 1.9, 1.1, 1.6], ['case4', 1.3, 0, 2.3, -0.4, 1.6], ['case3', -1.6, 0, 1.3, 0.5, 1.6], ['hatbox', -1.9, 0, -0.4, 0, 1.6], ['hatbox', -1.85, 0.37, -0.35, 0.6, 1.4], ['umbrellas', -2.1, 0, 2.3, 0, 1.6], ['rope', 0.5, 0, 3.9, 0, 1.5]] },
  // trees and flowers for the ballroom
  { at: [14.5, HALL, -9.6], yaw: -1.57, rows: [['orangetree', -3.6, 0, 0, 0.4, 1.35], ['orangetree', 0, 0, -0.5, 2, 1.5], ['orangetree', 3.7, 0, 0.1, 4, 1.3], ['roses', -1.8, 0, 2.2, 1, 1.15], ['roses', 1.7, 0, 2.1, 2.6, 1.2], ['topiary', -5.6, 0, 0.9, 0, 1.7], ['topiary', 4.4, 0, 2.4, 0, 1.7], ['wateringcan', 0, 0, 2.6, 0.9, 1.5]] },
  // a banquet that was called off
  { at: [-14.6, HALL, -38], yaw: 0.25, rows: [['table', -2.6, 0, 0, 0, 2.2], ['table', 0, 0, 0, 0, 2.2], ['table', 2.6, 0, 0, 0, 2.2], ['cake', 0, 1.55, 0, 0.4, 3], ['cloche', -2.6, 1.55, 0.2, 0, 2.2], ['cloche', 2.5, 1.55, 0, 1, 2.2], ['ewer', -1.95, 1.55, -0.4, 0.4, 1.6], ['coupe', -3.2, 1.55, -0.4, 0, 3], ['coupe', 2, 1.55, -0.5, 0, 3], ['coupe', 3.2, 1.55, 0.5, 0, 3],
    ...[-2.6, 0, 2.6].flatMap((x, i) => [['carved', x, 0, 1.9, Math.PI + 0.1 * (i - 1), 1.6], ['carved', x + 0.1, 0, -1.9, 0.12 * (1 - i), 1.6]] as Row[]), ['vaseC', -2.6, 0, 3.9, 0, 1.4], ['vaseD', 2.6, 0, 3.9, 0, 1.4]] },
  // the beach, packed up for the winter
  { at: [14, HALL, -35.6], yaw: -0.3, rows: [['deck', -3, 0, 0.3, 0.15, 1.7], ['deck', -1, 0, 0.1, -0.1, 1.7], ['deck', 1, 0, 0.3, 0.05, 1.7], ['beachball', 3.3, 0, 1.6, 0, 4], ['beachball', 4.6, 0, 0.2, 1, 3.4], ['beachball', 3.1, 0, -0.9, 2, 3], ['swimring', -4.6, 0, 2.2, 0, 1.3], ['swimring', 0.6, 0, 3.4, 0, 1.5], ['swimring', 0.6, 0.33, 3.4, 0.5, 1.4], ['swimring', 0.65, 0.64, 3.4, 1, 1.3], ['submarine', -1.5, 0, 2.6, 0.6, 3], ['bucket', -2.9, 0, 2.7, 0, 1.8], ['spade', -3.5, 0, 2.9, 0.3, 1.4]] },
  // an extinguisher at every second pillar
  ...[14.9, -7.5].flatMap((z): Group[] => [{ at: [-20.4, HALL, z], rows: [['extinguisher', 0, 0, 0, 1.57, 2]] }, { at: [20.4, HALL, z], rows: [['extinguisher', 0, 0, 0, -1.57, 2]] }]),
  // the small orchestra practiced here, because of the bells: chairs in two rows, cases beside them, sheets on the floor
  { at: [1.5, RING + 0.03, -135], rows: [
    ...seats(0.5, 2.7, 4, (i, a) => { const [x, z] = polar(a, 4.6), [u, v] = polar(a + 0.12, 3.6); return [['carved', x, 0, z, a + Math.PI, 1.6], ['paper', u, 0.01, v, a * 3, 1.7]]; }),
    ...seats(0.3, 2.9, 6, (i, a) => { const [x, z] = polar(a, 6.9), [u, v] = polar(a + 0.19, 7); return [['carved', x, 0, z, a + Math.PI, 1.6], i % 2 ? ['case' + (i === 3 ? 1 : 4), u, 0, v, a + 0.4, 1.7] : ['sax', u, 0, v, a + 0.3, 2.4]]; }),
    ['stool', -1.2, 0, 0.1, 0, 1.5], ['bell', -1.2, 1.25, 0.1, 0, 3], ['pianoGrand', -1.4, 0, 5.2, 2.2, 1.3], ['gramophone', -0.9, 0, -4.9, 1.2, 1.7]] },
  // a break at the ice works. The ground is uneven there, so the script puts these down
  { at: [4.2, SNOW, -75], yaw: 0.4, rows: [['table', 0, 0, 0, 0, 2], ['tablelamp', 0.1, 1.41, -0.25, 0, 1.8], ['cup', -0.45, 1.41, 0.2, 0.4, 2.4], ['cup', 0.42, 1.41, 0.3, 2, 2.4], ['cup', 0.5, 1.41, -0.3, 4, 2.4], ['cabledrum', -3.2, 0, 1.6, 0.7, 0.9], ['stool', -1.7, 0, 0.6, 0, 1.6], ['stool', 1.5, 0, 1, 0, 1.6], ['stool', 0.3, 0, -1.9, 0, 1.6], ['stereo', -2.6, 0, -1.2, 0.5, 3.4], ['toolcase', 2.7, 0, -0.5, 0.9, 1.8], ['helmet', -0.9, 0, 2.2, 0.5, 1.7], ['coil', 3.3, 0, 1.3, 0, 1.7]] },
  { at: [9.8, SNOW, -83.6], yaw: -1.1, rows: [['deck', 0, 0, 0, 0, 1.7], ['umbrellas', 1.3, 0, -0.6, 0, 1.7], ['coupe', -0.9, 0, 0.5, 0, 3.4]] },
];

/** Snowmen in the ice works: x, z, yaw, size, hat. Somebody small has been here. */
const MEN: [number, number, number, number, string][] = [[-9.4, -77.2, 2.2, 1, 'hat1'], [-7, -76.4, 2.5, 0.85, 'hat3'], [-8.3, -78.9, 2, 0.55, 'hat4'], [0.6, -93.9, 0, 1, 'hat2']];
const TALL = 2.45;

export function coldStock(): { props: PropDef[]; things: ThingDef[]; lamps: LampDef[] } {
  const props: PropDef[] = STOCK.flatMap((g, n) => { const q = Quat.axis(0, 1, 0, g.yaw ?? 0); return g.rows.map(([m, x, y, z, yaw = 0, s = 1], i) => ({ m, p: q.rot(v3(x, y, z)).add(v3(...g.at)), yaw: yaw + (g.yaw ?? 0), s, ...(g.at[1] === SNOW ? { id: `snow${n}_${i}` } : {}) })); });
  const things: ThingDef[] = MEN.map(([x, z, yaw, s], i) => { props.push({ m: MEN[i][4], id: 'manhat' + i, p: v3(x, SNOW, z), yaw, s: 1.9 * s, fixed: true }); return { id: 'snowman' + i, p: v3(x, SNOW, z), q: Quat.axis(0, 1, 0, yaw), shape: { h: v3(0.75 * s, (TALL / 2) * s, 0.75 * s) }, solid: true, model: 'snowman', scale: s, data: { man: i } }; });
  return { props, things, lamps: [{ id: 'pause', p: v3(4.2, SNOW - 0.4, -75.1), color: [1, 0.72, 0.4], power: 2.2, range: 8 }] };
}

export class ColdStock {
  constructor(private w: World) {
    const down = v3(0, -1, 0), floor = (p: V3) => (w.bvh.cast(v3(p.x, SNOW + 1, p.z), down, 9) ? SNOW + 1 - w.bvh.hitT : SNOW);
    for (const p of w.props.list) if (p.id?.startsWith('snow')) w.props.settle(p, v3(p.p.x, floor(p.p) + p.p.y - SNOW, p.p.z), p.q.clone());
    MEN.forEach(([, , , s], i) => { const t = w.thing('snowman' + i), h = w.props.get('manhat' + i)!, y = floor(t.p) - 0.12; t.p.y = y + (TALL / 2) * s; w.props.settle(h, v3(t.p.x, y + (TALL - 0.07) * s, t.p.z), h.q.clone()); h.hp = 1e9; });
  }
  /** The ship is close to the three snowmen and looks at the small one, who still stands. */
  seen(p: V3, look: V3) { const t = this.w.thing('snowman2'), d = t.p.clone().sub(p), l = d.len(); return t.visible && l < 17 && d.dot(look) > l * 0.8; }
  /** true: the shot has hit a snowman. It falls apart and only the hat is left. */
  hit(t: Thing, s: Shot) {
    if (t.data.man === undefined) return false; if (!s.mine || s.kind === 'flare' || !t.visible) return true; const w = this.w, h = w.props.get('manhat' + t.data.man)!; t.visible = false;
    for (const y of [-0.7, 0, 0.7]) { w.fx('dust', v3(t.p.x, t.p.y + y * t.scale, t.p.z), { size: 1.5 * t.scale }); w.fx('steam', v3(t.p.x, t.p.y + y * t.scale, t.p.z), { d: v3(s.d.x, 0.5, s.d.z), size: 0.8 * t.scale }); }
    w.use('sack.hit', t.p); h.hp = 40; h.fixed = false; w.props.wake(h); h.v.set(s.d.x * 2, 3.2, s.d.z * 2); h.av.set(1.5, 4, 0.8); return true;
  }
}
