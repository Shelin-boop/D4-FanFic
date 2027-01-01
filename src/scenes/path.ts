import { Quat, clamp, v3, type V3 } from '../core/math';
import type { Actor, Key, P3 } from './types';

const V = (p: P3) => v3(p[0], p[1], p[2]);
/** Smooth curve through values at uneven times. Starts and stops gently when `ease`. */
function curve(ts: number[], get: (i: number) => number, t: number) {
  const n = ts.length; if (n === 1 || t <= ts[0]) return get(0); if (t >= ts[n - 1]) return get(n - 1);
  let i = 0; while (i < n - 2 && t > ts[i + 1]) i++;
  const slope = (k: number) => (k <= 0 ? (get(1) - get(0)) / (ts[1] - ts[0]) : k >= n - 1 ? (get(n - 1) - get(n - 2)) / (ts[n - 1] - ts[n - 2]) : ((get(k + 1) - get(k)) / (ts[k + 1] - ts[k]) * (ts[k] - ts[k - 1]) + (get(k) - get(k - 1)) / (ts[k] - ts[k - 1]) * (ts[k + 1] - ts[k])) / (ts[k + 1] - ts[k - 1]));
  const h = ts[i + 1] - ts[i], u = (t - ts[i]) / h, a = get(i), b = get(i + 1), u2 = u * u, u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * h * slope(i) + (-2 * u3 + 3 * u2) * b + (u3 - u2) * h * slope(i + 1);
}
export interface Pose { p: V3; look: V3; q: Quat; fov?: number }
/** Position and view on a way. The camera eases in and out over the whole shot, things keep their speed. */
export function pose(k: Key[], t: number, ease = false): Pose {
  const T0 = k[0].t, T1 = k[k.length - 1].t; let s = clamp(t, T0, T1);
  if (ease && T1 > T0) { const u = (s - T0) / (T1 - T0), e = 0.18; s = T0 + (T1 - T0) * (u < e ? u * u / (2 * e * (1 - e)) : u > 1 - e ? 1 - (1 - u) ** 2 / (2 * e * (1 - e)) : (u - e / 2) / (1 - e)); }
  const ts = k.map((x) => x.t), c = (f: (x: Key) => number) => curve(ts, (i) => f(k[i]), s), v = (f: (x: Key) => P3) => v3(c((x) => f(x)[0]), c((x) => f(x)[1]), c((x) => f(x)[2]));
  const p = v((x) => x.p), look = v((x) => x.look), d = look.clone().sub(p), q = d.len2() > 1e-8 ? Quat.look(d) : new Quat(), roll = c((x) => x.roll ?? 0); if (roll) q.mul(Quat.axis(0, 0, 1, roll));
  return { p, look, q, fov: k[0].fov === undefined ? undefined : c((x) => x.fov ?? k[0].fov!) };
}
const R = Math.PI / 180;
export const turned = (e: P3) => Quat.axis(0, 0, 1, e[2] * R).mul(Quat.axis(0, 1, 0, e[1] * R)).mul(Quat.axis(1, 0, 0, e[0] * R));
export const place = (a: Actor, t: number) => { if (a.move) return a.move(t); const x = pose(a.way, t); return { p: x.p, q: a.turn ? turned(a.turn) : x.q }; };
/** Brightness 0 to 1 of something that lights up like an old tube. t: seconds since it was switched on. */
export const tube = (t: number, seed = 0) => (t < 0 ? 0 : t > 0.75 ? 1 : [1, 0, 0.3, 0, 0, 1, 0.2, 0, 0.8, 0, 1, 1][Math.floor(t / 0.0625 + (seed % 1))] ?? 1);
export const shown = (show: [number, number?] | undefined, t: number) => !show || (t >= show[0] && t < (show[1] ?? 1e9));
export { V as toV };
