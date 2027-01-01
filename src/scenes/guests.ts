import { Quat, clamp, cross, smooth, sub, v3, type V3 } from '../core/math';
import { Kit, type Rgb } from '../render/kit';
import type { Actor, Key, Pose } from './types';

/* The 63 guests as people. Row n is the guest with tag n in src/story/hotel.ts, and the looks follow what the Concierge wrote about them.
   Units are meters, feet at y = 0, everybody looks towards -Z. The head is a model of its own, so that it can turn. */

const TAU = Math.PI * 2, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const gauss = (x: number, w: number) => Math.exp(-(x / w) * (x / w)), mix = (a: Rgb, b: Rgb, t: number): Rgb => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], dim = (c: Rgb, f: number): Rgb => [c[0] * f, c[1] * f, c[2] * f];
const dice = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

/* ---------------------------------------------------------------- who they are */
type Hair = 'none' | 'crop' | 'short' | 'full' | 'curly' | 'afro' | 'ring' | 'bob' | 'long' | 'bun' | 'tail' | 'braids' | 'towel';
type Arm = 'hang' | 'pocket' | 'hip' | 'hold' | 'fold' | 'clasp' | 'carry' | 'case' | 'shade' | 'mouth' | 'hug' | 'reach' | 'wave';
export interface Guest {
  /** height, build (1 is slim) */ h: number; b: number; woman?: boolean; skin: Rgb; hair: Rgb; cut: Hair; /** color of the robe */ robe: number; /** 0 young, 1 very old */ age: number; /** left and right arm */ arms: [Arm, Arm];
  beard?: 'full' | 'mustache'; glasses?: boolean; /** furniture they hold or wear */ holds?: string; hat?: string; jam?: boolean; baby?: boolean; /** stands next to this guest */ with?: number;
}
const SKIN: Rgb[] = [[0.8, 0.57, 0.45], [0.74, 0.51, 0.38], [0.68, 0.47, 0.33], [0.52, 0.34, 0.22], [0.38, 0.235, 0.15], [0.25, 0.15, 0.1], [0.77, 0.56, 0.41]];
const HAIR: Record<string, Rgb> = { white: [0.82, 0.81, 0.78], gray: [0.42, 0.41, 0.4], black: [0.035, 0.03, 0.03], dark: [0.09, 0.055, 0.035], brown: [0.2, 0.11, 0.06], light: [0.38, 0.25, 0.13], blond: [0.66, 0.5, 0.26], red: [0.5, 0.17, 0.05], auburn: [0.3, 0.09, 0.045] };
/** The five colors of the bathrobes in the Laundry. */
export const ROBES: Rgb[] = [[0.9, 0.88, 0.83], [0.9, 0.72, 0.45], [0.46, 0.8, 0.62], [0.9, 0.5, 0.45], [0.46, 0.66, 0.88]];
const g = (sex: 'f' | 'm', h: number, b: number, skin: number, hair: string, cut: Hair, robe: number, age: number, l: Arm, r: Arm, more: Partial<Guest> = {}): Guest => ({ h, b, woman: sex === 'f', skin: SKIN[skin], hair: HAIR[hair], cut, robe, age, arms: [l, r], ...more });
export const GUESTS: Guest[] = [
  g('f', 1.6, 1.04, 0, 'white', 'bun', 0, 0.8, 'hang', 'hold', { glasses: true, holds: 'cup' }), g('m', 1.74, 1.14, 5, 'gray', 'short', 1, 0.7, 'pocket', 'hang'), g('f', 1.7, 1.05, 0, 'white', 'bob', 4, 0.75, 'hip', 'hang'), g('m', 1.72, 1.08, 2, 'black', 'short', 0, 0.35, 'pocket', 'case', { beard: 'mustache', holds: 'case3' }),
  g('f', 1.57, 1.15, 0, 'white', 'curly', 3, 0.85, 'hang', 'mouth'), g('m', 1.77, 1, 6, 'black', 'short', 1, 0.1, 'hug', 'hang', { with: 7 }), g('f', 1.63, 0.95, 3, 'black', 'long', 2, 0.1, 'hang', 'clasp'), g('m', 1.84, 1.36, 5, 'gray', 'none', 0, 0.55, 'hang', 'hang', { beard: 'full' }),
  g('f', 1.66, 1, 0, 'gray', 'tail', 2, 0.6, 'hang', 'hip', { hat: 'hat3' }), g('m', 1.7, 1.06, 2, 'dark', 'short', 4, 0.35, 'hang', 'shade', { beard: 'full' }), g('f', 1.62, 0.94, 1, 'brown', 'curly', 3, 0.2, 'fold', 'fold'), g('m', 1.92, 0.94, 0, 'blond', 'short', 0, 0.3, 'hang', 'hang', { glasses: true }),
  g('f', 1.67, 1.16, 5, 'black', 'towel', 1, 0.5, 'hang', 'hold', { holds: 'cup' }), g('m', 1.78, 1.2, 0, 'gray', 'ring', 4, 0.6, 'fold', 'fold'), g('f', 1.68, 0.93, 4, 'dark', 'bun', 2, 0.3, 'hip', 'hang'), g('m', 1.73, 1.05, 3, 'black', 'full', 1, 0.3, 'pocket', 'shade'),
  g('f', 1.72, 0.94, 0, 'gray', 'bob', 0, 0.65, 'carry', 'carry', { glasses: true, holds: 'towels' }), g('m', 1.8, 1.2, 5, 'black', 'short', 3, 0.3, 'hip', 'hang', { jam: true }), g('f', 1.55, 0.92, 6, 'black', 'bob', 4, 0.25, 'clasp', 'clasp'), g('m', 1.69, 1.02, 0, 'white', 'ring', 1, 0.9, 'hang', 'hang', { glasses: true }),
  g('f', 1.71, 1.24, 0, 'auburn', 'long', 3, 0.4, 'hip', 'wave'), g('m', 1.75, 1.04, 0, 'red', 'short', 2, 0.25, 'pocket', 'pocket'), g('f', 1.65, 0.95, 2, 'brown', 'tail', 0, 0.15, 'hang', 'shade'), g('m', 1.87, 1.38, 0, 'white', 'full', 4, 0.7, 'hip', 'hip', { beard: 'full' }),
  g('f', 1.24, 1, 3, 'black', 'braids', 1, 0, 'hang', 'hang'), g('f', 1.66, 1, 3, 'black', 'long', 2, 0.25, 'hang', 'reach'), g('m', 1.77, 1.42, 1, 'brown', 'short', 0, 0.45, 'fold', 'fold', { beard: 'mustache' }), g('f', 1.49, 0.95, 0, 'white', 'bun', 3, 1, 'hang', 'clasp', { glasses: true }),
  g('m', 1.81, 1.05, 4, 'black', 'crop', 2, 0.25, 'pocket', 'wave'), g('f', 1.78, 1.06, 0, 'blond', 'bun', 4, 0.35, 'hip', 'hip'), g('m', 1.79, 1.06, 5, 'gray', 'short', 1, 0.75, 'clasp', 'clasp'), g('f', 1.57, 0.93, 6, 'black', 'long', 3, 0.1, 'carry', 'carry', { holds: 'towelRolls' }),
  g('m', 1.73, 1.05, 2, 'dark', 'full', 4, 0.2, 'hang', 'wave'), g('f', 1.69, 0.92, 0, 'light', 'long', 0, 0.3, 'mouth', 'hang'), g('m', 1.67, 1.32, 1, 'gray', 'ring', 2, 0.65, 'hang', 'hold', { beard: 'mustache', holds: 'duck' }), g('f', 1.58, 1.1, 0, 'white', 'curly', 1, 0.85, 'hang', 'clasp'),
  g('m', 1.94, 1.18, 5, 'black', 'crop', 3, 0.15, 'carry', 'carry', { holds: 'beachball' }), g('f', 1.73, 0.95, 0, 'blond', 'long', 4, 0.15, 'hang', 'hold', { holds: 'books' }), g('m', 1.79, 1.06, 0, 'brown', 'short', 1, 0.35, 'hug', 'hang', { with: 40 }), g('f', 1.69, 0.98, 0, 'brown', 'bob', 1, 0.35, 'hang', 'hang'),
  g('f', 1.61, 1.08, 0, 'gray', 'curly', 2, 0.7, 'clasp', 'clasp', { glasses: true }), g('m', 1.76, 1.05, 5, 'black', 'short', 0, 0.3, 'hang', 'hip', { beard: 'full' }), g('f', 1.67, 1, 1, 'auburn', 'bob', 3, 0.3, 'hang', 'case', { glasses: true, holds: 'case4' }), g('m', 1.74, 1.04, 1, 'dark', 'full', 4, 0.5, 'hip', 'hold', { beard: 'mustache', hat: 'hat1', holds: 'cup' }),
  g('f', 1.64, 1.22, 0, 'red', 'curly', 4, 0.45, 'hip', 'reach'), g('m', 1.83, 0.93, 0, 'brown', 'full', 0, 0.2, 'pocket', 'hang', { glasses: true }), g('f', 1.54, 1.2, 0, 'white', 'bun', 2, 0.9, 'hang', 'hang'), g('m', 1.71, 1.2, 2, 'gray', 'short', 1, 0.5, 'hang', 'hip', { beard: 'full' }),
  g('f', 1.7, 1, 0, 'gray', 'tail', 2, 0.55, 'hip', 'shade', { glasses: true }), g('m', 1.85, 1.1, 0, 'blond', 'short', 4, 0.4, 'hang', 'hang', { beard: 'full' }), g('f', 1.63, 0.97, 2, 'dark', 'curly', 0, 0.3, 'clasp', 'clasp'), g('m', 1.77, 0.94, 0, 'dark', 'crop', 2, 0.3, 'pocket', 'pocket'),
  g('f', 1.6, 1.08, 1, 'gray', 'bob', 3, 0.7, 'hang', 'hip'), g('m', 1.89, 1.34, 4, 'black', 'none', 0, 0.4, 'fold', 'fold', { beard: 'full' }), g('f', 1.68, 0.96, 0, 'red', 'long', 2, 0.15, 'hang', 'wave'), g('m', 1.75, 1.3, 0, 'gray', 'ring', 3, 0.6, 'hip', 'hold', { holds: 'bottle2' }),
  g('f', 1.72, 0.97, 5, 'black', 'afro', 1, 0.05, 'hang', 'wave'), g('m', 1.8, 1, 0, 'white', 'short', 4, 0.75, 'hang', 'clasp', { beard: 'full' }), g('f', 1.62, 1, 0, 'white', 'bob', 0, 0.85, 'hang', 'case', { hat: 'hat2', holds: 'case1' }), g('m', 1.76, 1.05, 2, 'dark', 'short', 4, 0.35, 'hip', 'shade'),
  g('f', 1.69, 1.08, 5, 'black', 'bun', 3, 0.3, 'hang', 'reach'), g('m', 1.73, 0.98, 0, 'brown', 'short', 0, 0.45, 'hang', 'hold', { glasses: true, holds: 'paper' }), g('f', 1.69, 1.1, 0, 'blond', 'tail', 2, 0.15, 'carry', 'carry', { baby: true }),
];

/* ---------------------------------------------------------------- surfaces */
type At = (u: number, v: number) => V3; type Tone = Rgb | ((u: number, v: number, p: V3) => Rgb);
/** Bends the upper body of older people forward. */ let warp: (p: V3) => V3 = (p) => p;
/** how fine: 1 close up, less for the people behind windows */ let fine = 1;
/** Smooth skin over a grid. u goes around (a closed ring when `ring`), v goes up, seen from outside u runs to the right. */
function skin(k: Kit, nu: number, nv: number, f: At, c: Tone, ring = true, weave = 0) {
  nu = Math.max(4, Math.round(nu * fine)); nv = Math.max(nv > 1 ? 2 : 1, Math.round(nv * fine)); const K = k as unknown as { pt(p: V3): V3; q: Quat; s: V3; b: { pos: number[]; nrm: number[]; uv: number[]; col: number[]; idx: number[] } }, B = K.b, n0 = B.pos.length / 3, W = nu + 1;
  const P: V3[] = [], raw: V3[] = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(ring && i === nu ? 0 : i / nu, j / nv); raw.push(p); P.push(warp(p)); }
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = P[j * W + (i > 0 ? i - 1 : ring ? nu - 1 : 0)], b = P[j * W + (i < nu ? i + 1 : ring ? 1 : nu)], lo = P[Math.max(0, j - 1) * W + i], hi = P[Math.min(nv, j + 1) * W + i]; let n = cross(sub(b, a), sub(hi, lo));
    if (n.len2() < 1e-16) { const o = j < nv / 2 ? P[W + i] : P[(nv - 1) * W + i]; n = sub(P[j * W + i], o); } n = K.q.rot(v3(n.x / K.s.x, n.y / K.s.y, n.z / K.s.z)).norm();
    const p = K.pt(P[j * W + i]), t = typeof c === 'function' ? c(i / nu, j / nv, raw[j * W + i]) : c; B.pos.push(p.x, p.y, p.z); B.nrm.push(n.x, n.y, n.z); B.uv.push((i / nu) * (weave || 0.02), (j / nv) * (weave || 0.02)); B.col.push(clamp(t[0], 0, 1) * 255, clamp(t[1], 0, 1) * 255, clamp(t[2], 0, 1) * 255, 255);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = n0 + j * W + i; B.idx.push(a, a + 1, a + W + 1, a, a + W + 1, a + W); }
}
const orb = (k: Kit, c: V3, r: V3, tone: Tone, nu = 12, nv = 8, q?: Quat, top = 1, weave = 0) => skin(k, nu, nv, (u, v) => { const a = u * TAU, b = (v * (0.5 + top / 2) - 0.5) * Math.PI, p = v3(Math.sin(a) * Math.cos(b) * r.x, Math.sin(b) * r.y, Math.cos(a) * Math.cos(b) * r.z); return (q ? q.rot(p) : p).add(c); }, tone, true, weave);
/** Round or flat rope through points, closed at the ends. flat: how wide it is compared to its thickness, measured along `side`. */
function rope(k: Kit, pts: V3[], r: number[], tone: Tone, nu = 8, steps = 4, flat = 1, side = v3(1, 0, 0), weave = 0) {
  const n = pts.length - 1, at = (t: number) => { const x = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), u = x - i, a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n, i + 2)], w = (p: number, q: number, s: number, e: number) => 0.5 * (2 * q + (s - p) * u + (2 * p - 5 * q + 4 * s - e) * u * u + (3 * q - p - 3 * s + e) * u * u * u); return v3(w(a.x, b.x, c.x, d.x), w(a.y, b.y, c.y, d.y), w(a.z, b.z, c.z, d.z)); };
  const wide = (t: number) => { const x = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)); return r[i] + (r[i + 1] - r[i]) * (x - i); }, nv = n * steps + 2;
  skin(k, nu, Math.round(nv * fine) < 2 ? 2 : nv, (u, v) => { const t = clamp((v * nv - 1) / (nv - 2), 0, 1), cap = v < 0.5 / nv || v > 1 - 0.5 / nv ? 0.05 : 1, d = sub(at(t + 0.02), at(t - 0.02)).norm(), x = sub(side, d.clone().mul(side.dot(d))); if (x.len2() < 1e-6) x.set(0, 0, 1); x.norm(); const y = cross(d, x), a = u * TAU, w = wide(t) * cap; return at(t).addS(x, Math.cos(a) * w * flat).addS(y, Math.sin(a) * w); }, tone, true, weave);
}

/* ---------------------------------------------------------------- head */
/** Where the skull sits above the joint of the neck. */ const SKULL = v3(0, 0.135, -0.012);
/** A point of the face: a around (pi is the front), b up, both in radians, seen from the middle of the skull. */
function face(l: Guest, a: number, b: number) {
  const d = v3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)), p = v3(d.x * 0.0745, d.y * 0.115, d.z * 0.094), y = p.y, front = Math.max(0, -d.z), low = clamp(-y / 0.115, 0, 1), jaw = l.woman ? 0.36 : 0.24, heavy = clamp((l.b - 1) * 0.35, 0, 0.14);
  p.x *= 1 - jaw * low ** 1.7 + heavy * low; if (p.z < 0) p.z -= 0.03 * smooth(0.25, 1, low) * front ** 0.5; else p.z *= 1 - 0.42 * smooth(0.2, 0.9, low);
  const x = Math.abs(p.x); if (d.z > 0) return p;
  const nose = y > -0.03 ? smooth(0.026, -0.026, y) : smooth(-0.046, -0.03, y); p.z -= nose * (l.woman ? 0.018 : 0.023) * gauss(x, 0.0085 + 0.007 * smooth(0.0, -0.028, y));
  p.z += 0.0095 * gauss(x - 0.031, 0.016) * gauss(y - 0.009, 0.013); p.z -= (l.woman ? 0.0022 : 0.0045) * gauss(y - 0.031, 0.009) * smooth(0.058, 0.04, x); p.z -= 0.005 * gauss(x - 0.041, 0.019) * gauss(y + 0.02, 0.018);
  p.z -= 0.005 * gauss(y + 0.06, 0.013) * gauss(x, 0.024); p.z += 0.004 * gauss(y + 0.078, 0.007) * gauss(x, 0.02); p.z -= 0.005 * gauss(y + 0.096, 0.012) * gauss(x, 0.02);
  return p;
}
/** More points at the front than at the back. */ const around = (u: number) => { const a = u * TAU; return a + 0.55 * Math.sin(a); };
/** height of the hair line, b in radians above the middle of the head. f: 0 front, pi back */
const line = (f: number, high: number) => f < 0.95 ? high + 0.07 * Math.sin(f * 3.3) - 0.1 * (f / 0.95) ** 2 : f < 1.25 ? high - 0.1 - (high - 0.05) * ((f - 0.95) / 0.3) : f < 1.75 ? -0.05 - 0.5 * ((f - 1.25) / 0.5) ** 2 : -0.55 - 0.2 * smooth(1.75, 2.4, f);
function head(k: Kit, l: Guest, n: number, mood: 'calm' | 'smile' | 'laugh' | 'asleep' = 'smile') {
  const r = dice(n * 7919 + 17), at = (a: number, b: number, out = 0) => { const p = face(l, a, b); return out ? p.addS(v3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)), out) : p; }, H = l.hair, S = l.skin, lips = mix(mix(S, [0.6, 0.16, 0.14], l.woman ? 0.5 : 0.28), [0, 0, 0], 0.08);
  k.push(SKULL);
  skin(k, 34, 24, (u, v) => at(around(u), (v - 0.5) * Math.PI), (_u, _v, p) => { let c = S; const x = Math.abs(p.x); if (p.z < -0.02) { c = mix(c, [S[0] * 1.02, S[1] * 0.72, S[2] * 0.68], 0.5 * gauss(x - 0.042, 0.02) * gauss(p.y + 0.024, 0.018) + 0.3 * gauss(x, 0.012) * gauss(p.y + 0.03, 0.012)); c = dim(c, 1 - (0.2 + 0.2 * l.age) * gauss(x - 0.031, 0.02) * gauss(p.y - 0.008, 0.015)); c = dim(c, 1 - 0.35 * l.age * gauss(x - 0.034 - Math.max(0, -0.03 - p.y) * 0.5, 0.005) * gauss(p.y + 0.045, 0.02)); } if (!l.woman && !l.beard && l.age < 0.9) c = mix(c, dim(mix(S, H, 0.35), 0.85), 0.4 * smooth(-0.035, -0.06, p.y) * smooth(0.03, -0.02, p.z)); return dim(c, 1 - 0.25 * smooth(-0.08, -0.115, p.y)); });
  for (const s of [-1, 1]) orb(k, v3(s * 0.0745, -0.004, 0.008), v3(0.009, 0.029, 0.018), dim(S, 0.9), 8, 6, ry(s * 0.35).mul(rx(0.15)));
  // eyes, lids, brows, mouth
  const surf = (x: number, y: number) => { let a = Math.PI - x / 0.09, b = y / 0.11; for (let i = 0; i < 5; i++) { const p = face(l, a, b); a += (p.x - x) * 11; b += (y - p.y) * 8; } return face(l, a, b); };
  for (const s of [-1, 1]) {
    const e = surf(s * 0.031, 0.008), c = e.clone().add(v3(0, 0, 0.0055)), shut = mood === 'asleep';
    if (!shut) { orb(k, c, v3(0.0135, 0.0095, 0.0095), [0.82, 0.8, 0.76], 10, 7); orb(k, c.clone().add(v3(-s * 0.0008, 0, -0.0062)), v3(0.0058, 0.0062, 0.0042), n % 4 === 1 && l.skin[0] > 0.75 ? [0.08, 0.14, 0.2] : [0.03, 0.018, 0.012], 8, 5); }
    orb(k, c.clone().add(v3(0, shut ? 0 : 0.0028, 0.0006)), v3(0.0152, 0.0095, 0.0108), dim(S, 0.86), 10, 6, rx(shut ? -1.1 : -0.1 - l.age * 0.25)); const lash = [-0.014, 0, 0.014].map((x) => c.clone().add(v3(x, (shut ? -0.0045 : 0.0052) + (x ? -0.0025 : 0) * (shut ? -1 : 1), x ? -0.005 : -0.0102))); rope(k, lash, [0.0009, 0.0015, 0.0009], dim(mix(S, [0.05, 0.03, 0.03], 0.85), 0.8), 5, 3);
    const y = 0.0285 + (mood === 'laugh' ? 0.004 : 0), up = (l.age > 0.5 ? 0.002 : 0.004), brow = [0.014, 0.03, 0.047].map((x, i) => surf(s * x, y + [0, up, -0.002][i]).add(v3(0, 0, -0.0015))); rope(k, brow, l.woman ? [0.002, 0.0026, 0.0012] : [0.0034, 0.004, 0.002], mix(H, dim(S, 0.6), 0.25), 6, 3, 0.7, v3(0, 0, 1));
  }
  const wide = 0.021 + r() * 0.004 + (mood === 'laugh' ? 0.005 : 0), lift = mood === 'calm' ? 0.0005 : mood === 'asleep' ? 0 : 0.0055, my = -0.0605, M = (x: number, y: number, out: number) => surf(x, my + y).add(v3(0, 0, -out));
  if (mood === 'laugh') { orb(k, M(0, -0.002, -0.0045), v3(0.02, 0.0095, 0.006), [0.16, 0.03, 0.03], 12, 6); rope(k, [M(-0.015, 0.004, 0.001), M(0, 0.0028, 0.0025), M(0.015, 0.004, 0.001)], [0.0018, 0.0026, 0.0018], [0.85, 0.82, 0.74], 6, 3); }
  const open = mood === 'laugh' ? 0.007 : 0.0015; rope(k, [M(-wide, lift, 0), M(-wide * 0.5, open * 0.9, 0.0012), M(0, open * 0.7, 0.002), M(wide * 0.5, open * 0.9, 0.0012), M(wide, lift, 0)], [0.0008, 0.0026, 0.0027, 0.0026, 0.0008], lips, 6, 2); rope(k, [M(-wide, lift, 0), M(-wide * 0.5, -open, 0.0012), M(0, -open * 1.6, 0.0022), M(wide * 0.5, -open, 0.0012), M(wide, lift, 0)], [0.0008, 0.0032, 0.0038, 0.0032, 0.0008], dim(lips, 1.08), 6, 2);
  hairdo(k, l, r, at, H);
  if (l.glasses) { k.use('metal', [0.1, 0.08, 0.06]); for (const s of [-1, 1]) { const c = surf(s * 0.031, 0.007).add(v3(s * 0.002, 0, -0.011)); skin(k, 16, 5, (u, v) => { const a = u * TAU, t = v * TAU; return c.clone().add(v3(Math.sin(a) * (0.021 + Math.cos(t) * 0.0016), Math.cos(a) * (0.0175 + Math.cos(t) * 0.0016), Math.sin(t) * 0.0016)); }, [0.1, 0.08, 0.06]); rope(k, [c.clone().add(v3(s * 0.021, 0.004, 0)), v3(s * 0.077, 0.006, -0.03), v3(s * 0.08, 0.004, 0.01)], [0.0015, 0.0015, 0.0015], [0.1, 0.08, 0.06], 5, 2); } const a = surf(0.011, 0.01).add(v3(0, 0, -0.012)); rope(k, [v3(-0.011, a.y, a.z), v3(0, a.y + 0.003, a.z - 0.001), v3(0.011, a.y, a.z)], [0.0014, 0.0014, 0.0014], [0.1, 0.08, 0.06], 5, 2); k.use('cloth', S); }
  k.pop();
}
function hairdo(k: Kit, l: Guest, r: () => number, at: (a: number, b: number, out?: number) => V3, H: Rgb) {
  const cut = l.cut, p1 = r() * TAU, p2 = r() * TAU, strand = (q: number): Rgb => dim(H, 0.8 + 0.35 * (0.5 + 0.5 * Math.sin(q)));
  if (l.beard) { const full = l.beard === 'full', T = full ? 0.013 + r() * 0.008 : 0; if (full) skin(k, 30, 12, (u, v) => { const a = around(u), f = Math.abs(a - Math.PI), b = -1.45 + v * 1.45, p = at(a, b), x = Math.abs(p.x), m = smooth(1.5, 1.25, f) * smooth(0.0, -0.022, p.y + (f > 0.75 ? -0.045 * smooth(0.75, 1.25, f) : 0) + 0.018) * (1 - gauss(x, 0.019) * gauss(p.y + 0.06, 0.0085)); return at(a, b, -0.005 + (T + 0.005 + 0.0015 * Math.sin(a * 23 + b * 9)) * m); }, (u, v) => strand(u * 120 + v * 20)); const y = at(Math.PI, -0.4); for (const s of [-1, 1]) rope(k, [v3(s * 0.002, -0.046, y.z - 0.011), v3(s * 0.016, -0.049, y.z - 0.007), v3(s * 0.029, -0.058, y.z + 0.003)], full ? [0.0045, 0.0055, 0.003] : [0.0055, 0.0065, 0.002], H, 7, 3); }
  if (cut === 'none') return;
  if (cut === 'ring') { skin(k, 30, 9, (u, v) => { const a = around(u) + Math.PI, f = Math.PI - Math.abs(((a + 99 * TAU) % TAU) - Math.PI), F = Math.PI - f, b = -0.75 + v * 1.45, m = smooth(1.2, 1.45, F) * smooth(line(F, 0.6) - 0.06, line(F, 0.6) + 0.1, b) * smooth(0.62, 0.4, b); return at(a, b, -0.005 + 0.017 * m + 0.002 * m * Math.sin(a * 17 + p1)); }, (u) => strand(u * 90)); return; }
  const towel = cut === 'towel', T = { crop: 0.005, short: 0.0125, full: 0.021, curly: 0.03, afro: 0.058, bob: 0.018, long: 0.016, bun: 0.01, tail: 0.01, braids: 0.011, towel: 0.03, none: 0, ring: 0 }[cut] * (l.hat ? 0.6 : 1), rough = cut === 'curly' ? 0.008 : cut === 'afro' ? 0.006 : cut === 'full' ? 0.004 : cut === 'crop' ? 0 : 0.0022, high = towel ? 0.5 : (l.woman ? 0.66 : 0.8) - r() * 0.1 + (l.woman ? 0 : 0.14 * l.age) + (cut === 'afro' ? -0.05 : 0);
  skin(k, 34, 17, (u, v) => { const a = around(u) , f = Math.abs(a - Math.PI), b = -0.8 + v * (Math.PI / 2 + 0.8), h = line(f, high) - (towel ? 0.05 : 0), m = smooth(h - 0.05, h + (cut === 'crop' ? 0.25 : 0.16), b), n = cut === 'curly' || cut === 'afro' ? Math.sin(a * 9 + p1) * Math.sin(b * 11 + p2) + 0.5 * Math.sin(a * 17 + b * 13) : towel ? Math.sin(a * 2 + b * 14) * 0.9 : Math.sin(a * 19 + b * 5 + p1) * 0.6 + Math.sin(a * 7 + p2) * 0.6; return at(a, b, -0.006 + (T + 0.006 + rough * n * (towel ? 1.6 : 1) + (cut === 'full' || cut === 'short' ? 0.007 * smooth(0.6, 1.2, b) * (f < 1.4 ? 1 : 0.6) : 0)) * m); }, towel ? ROBES[0] : (u, v) => strand(around(u) * 19 + v * 9 + p1), true, towel ? 0.5 : 0);
  if (towel) { for (const s of [0, 1]) orb(k, v3(s * 0.012 - 0.01, 0.145 - s * 0.012, -0.03 + s * 0.05), v3(0.045, 0.035, 0.05), dim(ROBES[0], 0.97), 12, 8, rz(0.4 - s * 0.9)); rope(k, [v3(0, 0.12, 0.07), v3(0.01, 0.06, 0.13), v3(0.015, -0.03, 0.135)], [0.03, 0.035, 0.02], ROBES[0], 10, 4, 1.5); return; }
  if (cut === 'bob' || cut === 'long') { // a curtain around the back, closed at the ends
    const end = cut === 'bob' ? -0.115 : -0.27, A = cut === 'bob' ? 1.72 : 1.5; skin(k, 40, 12, (u, v) => { const out = u < 0.5, q = out ? u * 2 : 2 - u * 2, a = -A + 2 * A * q, edge = Math.min(1, Math.min(q, 1 - q) * 9), y = end + (0.055 - end) * v + (cut === 'long' ? 0.03 * Math.abs(q - 0.5) : 0), d = clamp((0.02 - y) / 0.2, 0, 1), w = 0.0015 * Math.sin(a * 27 + p1) + 0.003 * Math.sin(a * 9 + y * 20), X = 0.083 + (cut === 'bob' ? 0.018 : 0.01) * smooth(0, 0.5, d) - 0.02 * smooth(0.75, 1, d), Z = 0.104 + 0.012 * d - (cut === 'bob' ? 0.03 : 0) * smooth(0.6, 1, d), t = out ? w : -0.02 * edge * (v > 0.02 ? 1 : 0.2); return v3(Math.sin(a) * (X + t), y, Math.cos(a) * (Z + t) + 0.006); }, (u, v) => dim(strand(u * 110 + p1), 0.75 + 0.3 * v)); }
  if (cut === 'bun') orb(k, v3(0, l.age > 0.7 ? 0.05 : 0.095, l.age > 0.7 ? 0.108 : 0.07), v3(0.042, 0.04, 0.038), (u, v) => strand(u * 50 + v * 16), 14, 9);
  if (cut === 'tail') { orb(k, v3(0, 0.045, 0.105), v3(0.018, 0.018, 0.018), [0.3, 0.1, 0.08], 8, 6); rope(k, [v3(0, 0.045, 0.1), v3(0, 0.03, 0.145), v3(0.004, -0.05, 0.155), v3(0.008, -0.14, 0.135)], [0.014, 0.026, 0.026, 0.006], (u, v) => strand(u * 40 + v * 8), 10, 4); }
  if (cut === 'braids') for (const s of [-1, 1]) { for (let i = 0; i < 7; i++) orb(k, v3(s * (0.078 + 0.012 * Math.min(1, i / 2)), -0.03 - i * 0.024, 0.012 - i * 0.008), v3(0.0165 - i * 0.0008, 0.0165, 0.0165 - i * 0.0008), strand(i * 2), 8, 6, rz(i % 2 ? 0.5 : -0.5)); orb(k, v3(s * 0.09, -0.2, -0.045), v3(0.011, 0.02, 0.011), [0.75, 0.16, 0.12], 8, 5); }
}

/* ---------------------------------------------------------------- body */
/** half width and half depth of the robe at a height, for somebody of 1.75 m */
const CUT: [number, number, number][] = [[0.36, 0.232, 0.205], [0.6, 0.208, 0.18], [0.84, 0.188, 0.158], [0.98, 0.163, 0.138], [1.14, 0.18, 0.146], [1.3, 0.19, 0.136], [1.385, 0.176, 0.118], [1.435, 0.128, 0.095], [1.465, 0.078, 0.074]];
function size(l: Guest, y: number): [number, number, number] {
  let i = 0; while (i < CUT.length - 2 && y > CUT[i + 1][0]) i++; const a = CUT[i], b = CUT[i + 1], u = smooth(0, 1, clamp((y - a[0]) / (b[0] - a[0]), 0, 1)) * 0.5 + clamp((y - a[0]) / (b[0] - a[0]), 0, 1) * 0.5, w = 1 + (l.b - 1) * (y > 1.38 ? 0.4 : 1), f = l.woman ? 1 - 0.07 * gauss(y - 1.0, 0.12) - 0.06 * gauss(y - 1.33, 0.1) + 0.05 * gauss(y - 0.82, 0.12) : 1, child = l.h < 1.4 ? 0.9 : 1;
  return [(a[1] + (b[1] - a[1]) * u) * w * f * child, (a[2] + (b[2] - a[2]) * u) * w * child, Math.max(0, l.b - 1.1) * 0.42 * gauss(y - 1.03, 0.17) + (l.woman ? 0.03 * gauss(y - 1.24, 0.07) : 0)];
}
/** a point on the front of the robe */
const chest = (l: Guest, x: number, y: number, out = 0) => { const [X, Z, belly] = size(l, y), q = Math.sqrt(Math.max(0, 1 - (x / X) ** 2)); return v3(x, y, -(Z + belly * q) * q - out); };
const ARMS: Record<Exclude<Arm, 'wave'>, [V3, V3]> = { // elbow and wrist of a right arm
  hang: [v3(0.258, 1.09, 0.02), v3(0.252, 0.865, -0.045)], pocket: [v3(0.28, 1.11, 0.05), v3(0.215, 0.92, -0.09)], hip: [v3(0.38, 1.14, 0.05), v3(0.215, 1.0, -0.06)], hold: [v3(0.25, 1.09, -0.02), v3(0.135, 1.165, -0.265)], fold: [v3(0.265, 1.11, -0.1), v3(-0.07, 1.155, -0.225)], clasp: [v3(0.28, 1.08, -0.02), v3(0.05, 0.94, -0.225)],
  carry: [v3(0.25, 1.08, -0.04), v3(0.16, 1.03, -0.3)], case: [v3(0.262, 1.09, 0), v3(0.272, 0.85, -0.015)], shade: [v3(0.34, 1.42, -0.13), v3(0.1, 1.655, -0.17)], mouth: [v3(0.215, 1.13, -0.2), v3(0.045, 1.44, -0.17)], hug: [v3(0.37, 1.3, 0.1), v3(0.6, 1.25, 0.1)], reach: [v3(0.3, 1.2, -0.16), v3(0.28, 1.28, -0.4)],
};
const SHOULDER = v3(0.17, 1.375, 0.005);
function hand(k: Kit, l: Guest, p: V3, d: V3, side: number, fist = false) {
  const q = Quat.look(d), S = l.skin, P = (x: number, y: number, z: number) => q.rot(v3(x, y, z)).add(p); orb(k, P(0, 0, -0.035), v3(0.019, 0.036, 0.046), S, 10, 7, q);
  for (let i = 0; i < 4; i++) { const y = 0.024 - i * 0.016, c = fist ? 0.5 : 1; rope(k, [P(0, y, -0.065), P(-side * (fist ? 0.022 : 0.005), y * 1.05, -0.065 - 0.032 * c), P(-side * (fist ? 0.034 : 0.016), y, -0.065 - (fist ? 0.004 : 0.055))], [0.0088, 0.0085, 0.0065], S, 6, 2); } rope(k, [P(-side * 0.006, 0.028, -0.02), P(-side * 0.016, 0.046, -0.045), P(-side * 0.02, 0.046, -0.072)], [0.011, 0.01, 0.007], S, 6, 2);
}
function arm(k: Kit, l: Guest, side: number, e: V3, w: V3, o: { from?: V3; noHand?: boolean; fist?: boolean } = {}) {
  const wide = 1 + (l.b - 1) * 0.55, R = ROBES[l.robe], S = (o.from ?? SHOULDER).clone(); if (!o.from) S.x = side * (size(l, 1.33)[0] - 0.022); const E = e.clone(), W = w.clone(), d = sub(W, E).norm(), cuff = W.clone().addS(d, -0.035), up = S.clone().add(v3(-side * 0.07, 0.03, 0));
  rope(k, [up, S.clone().add(v3(side * 0.006, -0.014, 0)), S.clone().lerp(E, 0.55).add(v3(side * 0.006, 0, 0)), E, E.clone().lerp(cuff, 0.55), cuff], [0.04, 0.062, 0.064, 0.058, 0.06, 0.066].map((x) => x * wide), (_u, v) => dim(R, 0.94 + 0.06 * Math.sin(v * 46)), 11, 3, 1, v3(1, 0, 0), 0.5);
  rope(k, [cuff.clone().addS(d, -0.03), cuff.clone().addS(d, 0.012)], [0.0745 * wide, 0.0745 * wide], dim(R, 1.07), 12, 2, 1, v3(1, 0, 0), 0.4); rope(k, [cuff, W], [0.03, 0.026], l.skin, 8, 2); if (!o.noHand) hand(k, l, W, d, side, o.fist);
}
/** feet: with the slippers on, standing. Without: a robe for somebody who walks on feet of their own */
function body(k: Kit, l: Guest, n: number, arms = l.arms, feet = false) {
  const r = dice(n * 104729 + 7), R = ROBES[l.robe], s = l.h / 1.75, p1 = r() * TAU, p2 = r() * TAU, lean = l.age > 0.6 ? (l.age - 0.6) * 0.95 : 0; k.push(v3(), undefined, v3(s, s, s)); warp = (p) => { if (!lean || p.y < 0.95) return p; const u = p.y - 0.95; return v3(p.x, p.y - u * u * lean * 0.16, p.z - u * u * lean * 0.75); };
  k.use('cloth', R);
  const wall = (a: number, y: number) => { const [X, Z, belly] = size(l, y), front = Math.max(0, -Math.cos(a)), sk = smooth(0.95, 0.45, y), fold = (0.011 * Math.sin(a * 7 + p1) + 0.007 * Math.sin(a * 12 + p2)) * sk + 0.0035 * Math.sin(a * 15 + p2) * gauss(y - 1.06, 0.07) + 0.003 * Math.sin(a * 15 + p1) * gauss(y - 0.9, 0.06), f = Math.PI - a, lap = y < 1 ? 0.011 * smooth(-0.1, -0.06, f - 0.25 * (1 - y)) * smooth(0.95, 0.3, f) : 0; return v3(Math.sin(a) * (X + fold + lap), y, Math.cos(a) * (Z + fold + lap) - belly * front * front); };
  const vee = (p: V3) => p.z < 0 && p.y > 1.1 && Math.abs(p.x) < 0.006 + (p.y - 1.1) * 0.19;
  skin(k, 42, 24, (u, v) => { const y = 0.36 + 1.105 * v, p = wall(around(u), y); if (vee(p)) p.z += 0.01; return p; }, (u, v, p) => { if (vee(p)) return dim(l.skin, 0.93); const a = around(u), shade = 1 - 0.16 * smooth(0.95, 0.4, p.y) * (0.5 - 0.5 * Math.sin(a * 7 + p1)); if (l.jam && p.z < 0) for (const [x, y, q] of [[0.05, 1.2, 0.022], [0.075, 1.14, 0.014], [-0.03, 0.86, 0.02]]) if (Math.hypot(p.x - x, p.y - y) < q) return [0.4, 0.02, 0.05]; return dim(R, shade * (v < 0.03 ? 0.85 : 1)); }, true, 1.6);
  skin(k, 20, 1, (u, v) => { const a = -u * TAU, p = wall(a, 0.362); return v3(p.x * (1 - v * 0.98), 0.38, p.z * (1 - v * 0.98)); }, dim(R, 0.25));
  rope(k, [v3(0, 1.4, 0.014), v3(0, 1.46, 0.006), v3(0, 1.55, -0.012)], [0.078, 0.055, 0.054], dim(l.skin, 0.92), 12, 3);
  // shawl collar, belt with a knot, pockets
  for (const q of [-1, 1]) { const C = (x: number, y: number, o: number) => chest(l, q * x, y, o); rope(k, [v3(0, 1.487, 0.06), v3(q * 0.062, 1.478, 0.028), C(0.07, 1.42, 0.004), C(0.056, 1.33, 0.006), C(0.033, 1.2, 0.008), C(0.008, 1.06, 0.007), C(-0.014, 0.985, 0.004)], [0.011, 0.012, 0.0125, 0.0125, 0.0115, 0.01, 0.008], dim(R, 1.08), 8, 3, 2.3, v3(q * 0.9, 0.25, 0.25), 0.4); }
  const B = dim(R, 0.8); skin(k, 30, 4, (u, v) => { const a = u * TAU, y = 0.962 + 0.05 * v, p = wall(a, y), o = 0.004 + 0.008 * Math.sin(v * Math.PI); return v3(p.x + Math.sin(a) * o, y, p.z + Math.cos(a) * o); }, B, true, 0.8); const K = chest(l, 0.02, 0.985, 0.014); orb(k, K, v3(0.024, 0.021, 0.015), B, 10, 7); for (const q of [-1, 1]) { const y = 0.66 + r() * 0.08, x = 0.02 + q * (0.03 + r() * 0.012), low = chest(l, x, y, 0.022), mid = chest(l, 0.02 + q * 0.022, 0.87, 0.02); rope(k, [K, mid, low], [0.008, 0.0075, 0.0085], B, 6, 4, 2.2); }
  if (arms[0] !== 'pocket' && arms[1] !== 'pocket') for (const q of [-1, 1]) { const c = chest(l, q * 0.11, 0.82, 0.006); k.uvs = 0.06; k.at(c, ry(-q * 0.62), () => { k.box(v3(), v3(0.052, 0.058, 0.007), 0.006).box(v3(0, 0.05, -0.006), v3(0.054, 0.012, 0.006), 0.005); }); }
  arms.forEach((a, i) => { if (a === 'wave') return; const side = i ? 1 : -1, [e, w] = ARMS[a], m = (p: V3) => v3(p.x * side, p.y, p.z), deep = a === 'fold' || a === 'clasp' || a === 'hold' || a === 'carry' ? -Math.max(0, l.b - 1.1) * 0.35 : 0, x = (l.b - 1) * 0.1, E = m(e.clone().add(v3(x, 0, deep * 0.4))), W = m(w.clone().add(v3(a === 'hang' || a === 'case' ? x : 0, a === 'fold' && i ? -0.035 : 0, deep + (a === 'fold' && i ? 0.03 : 0)))); arm(k, l, side, E, W, { noHand: a === 'pocket', fist: a === 'case' || a === 'hold' }); });
  if (l.baby) baby(k, l);
  if (feet) for (const q of [-1, 1]) k.at(v3(q * 0.095, 0, 0), ry(-q * 0.14), () => foot(k, l, q)); warp = (p) => p; k.pop();
}
/** His name is Tolliver. */
function baby(k: Kit, l: Guest) {
  const c = v3(-0.02, 1.1, -0.235), q = rz(0.22); skin(k, 16, 12, (u, v) => { const a = u * TAU, t = v, w = 0.062 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.07)) ** 0.5 + 0.003 * Math.sin(a * 3 + t * 15); return q.rot(v3(-0.2 + t * 0.36, Math.sin(a) * w, Math.cos(a) * w * 0.9)).add(c); }, (_u, v) => dim(ROBES[0], 0.92 + 0.08 * Math.sin(v * 40)), true, 0.5); orb(k, q.rot(v3(-0.155, 0.03, -0.022)).add(c), v3(0.045, 0.045, 0.045), l.skin, 12, 9); orb(k, q.rot(v3(-0.172, 0.04, -0.008)).add(c), v3(0.046, 0.044, 0.047), ROBES[4], 12, 8); void l;
}
function foot(k: Kit, l: Guest, side: number) {
  const C = dim(mix(ROBES[l.robe], ROBES[0], 0.55), 0.95); k.use('cloth', C); skin(k, 14, 6, (u, v) => { const a = u * TAU, t = v * Math.PI / 2, z = Math.cos(a) * Math.cos(t), w = z < 0 ? 0.05 : 0.04; return v3(Math.sin(a) * Math.cos(t) * w, Math.sin(t) * (z < 0 ? 0.062 : 0.062) + 0.012, z * (z < 0 ? 0.135 : 0.1) - 0.02); }, (_u, _v, p) => (p.z > -0.02 && p.y > 0.045 ? l.skin : C)); skin(k, 14, 1, (u, v) => { const a = u * TAU; return v3(Math.sin(a) * 0.053, v * 0.02, Math.cos(a) * (Math.cos(a) < 0 ? 0.14 : 0.105) - 0.02); }, dim(C, 0.6)); rope(k, [v3(0, 0.04, 0.03), v3(0, 0.12, 0.024), v3(side * 0.004, 0.3, 0.03), v3(side * 0.004, 0.47, 0.015)], [0.036, 0.034, 0.05, 0.046], l.skin, 9, 2);
}

/* ---------------------------------------------------------------- the models */
const fresh = (f: (k: Kit) => void) => () => { const k = new Kit(); k.use('cloth', [1, 1, 1]); f(k); return k; };
/** size of somebody's head: children have larger ones for their height */
const headSize = (l: Guest) => 0.6 + (0.44 * l.h) / 1.75;
/** the joint of the neck, in the space of the body */
export function neck(l: Guest) { const s = l.h / 1.75, lean = l.age > 0.6 ? (l.age - 0.6) * 0.95 : 0, u = 0.54; return v3(0, (1.47 - u * u * lean * 0.16) * s, (-0.006 - u * u * lean * 0.75) * s); }
/** the shoulder of a waving arm, and its model around that point */
export const shoulder = (l: Guest) => v3(size(l, 1.33)[0] - 0.022, SHOULDER.y, SHOULDER.z).mul(l.h / 1.75);
export const MOODS = (n: number): 'calm' | 'smile' | 'laugh' => (['smile', 'calm', 'smile', 'laugh', 'smile'] as const)[(n * 7) % 5];
/** One guest in one piece, for the windows of the vault. */
export function still(k: Kit, n: number, arms: [Arm, Arm], detail = 0.45) { const l = GUESTS[n - 1]; fine = detail; k.use('cloth', l.skin); body(k, l, n, arms.map((a) => (a === 'wave' ? 'hang' : a)) as [Arm, Arm], true); if (arms[1] === 'wave') k.at(shoulder(l), undefined, () => waving(k, l)); k.use('cloth', l.skin).at(neck(l), ry(((n * 37) % 11) * 0.12 - 0.6), () => head(k, l, n, MOODS(n)), v3(1, 1, 1).mul(headSize(l))); fine = 1; }
function waving(k: Kit, l: Guest) { const s = l.h / 1.75; k.push(v3(), undefined, v3(s, s, s)); k.use('cloth', l.skin); arm(k, l, 1, v3(0.15, 0.1, -0.05), v3(0.17, 0.34, -0.1), { from: v3() }); k.pop(); }
/** Noor, 8, asleep under a blanket on the lid of a trunk. Lies along X, head at -X, the lid is y = 0. */
function asleep(k: Kit) {
  const l = GUESTS[24]; k.use('cloth', ROBES[0]); skin(k, 16, 8, (u, v) => { const a = u * TAU, b = (v - 0.5) * Math.PI, e = (x: number) => Math.sign(x) * Math.abs(x) ** 0.55; return v3(-0.43 + e(Math.sin(a)) * e(Math.cos(b)) * 0.17, 0.055 + Math.sin(b) * 0.055, e(Math.cos(a)) * e(Math.cos(b)) * 0.24); }, ROBES[0], true, 0.6);
  // blanket, drawn up to the shoulder, knees pulled up
  skin(k, 24, 26, (u, v) => { const a = (u - 0.5) * Math.PI * 1.12, x = -0.27 + v * 0.86, t = v, h = 0.2 * (0.86 - 0.3 * smooth(0.1, 0.35, t) + 0.36 * gauss(t - 0.55, 0.16) - 0.5 * smooth(0.72, 1, t)), w = 0.2 + 0.09 * gauss(t - 0.55, 0.2) - 0.07 * smooth(0.75, 1, t), side = Math.sin(a), n = 0.007 * Math.sin(u * 17 + t * 21) + 0.005 * Math.sin(u * 9 - t * 33); return v3(x + 0.02 * Math.sin(u * 14), Math.max(0.006, Math.cos(a) * h + n + 0.01), side * (w + Math.max(0, 0.06 - Math.cos(a) * h) * 0.9) - 0.07 * gauss(t - 0.55, 0.18)).addS(v3(0, 1, 0), 0); }, (u, v) => (Math.floor(v * 9) % 3 === 1 ? [0.16, 0.36, 0.36] : dim([0.62, 0.2, 0.14], 0.9 + 0.1 * Math.sin(u * 30))), false, 1.2);
  k.at(v3(-0.335, 0.165, -0.03), rz(Math.PI / 2 - 0.06).mul(ry(-Math.PI / 2 + 0.75)), () => head(k, l, 25, 'asleep'), v3(1, 1, 1).mul(headSize(l)));
  k.use('cloth', l.skin); hand(k, l, v3(-0.21, 0.13, -0.2), v3(-0.9, -0.1, -0.35).norm(), 1);
}
export const guestModels: Record<string, () => Kit> = { noor: fresh(asleep) };
GUESTS.forEach((l, i) => { const n = i + 1, s = l.h / 1.75, S = v3(s, s, s); guestModels['body' + n] = fresh((k) => body(k, l, n)); guestModels['head' + n] = fresh((k) => k.at(v3(), undefined, () => head(k, l, n, MOODS(n)), v3(1, 1, 1).mul(headSize(l)))); for (const q of [-1, 1]) guestModels[(q < 0 ? 'footL' : 'footR') + n] = fresh((k) => k.at(v3(), undefined, () => foot(k, l, q), S)); if (l.arms[1] === 'wave') guestModels['wave' + n] = fresh((k) => waving(k, l)); });

/* ---------------------------------------------------------------- the last sequence: out of the vault, and standing in the sun */
interface Spot { n: number; p: V3; yaw: number; /** neighbor they talk to */ near: number; order: number }
const HOLE = v3(0, 0, 25), OLD = (l: Guest) => l.age > 0.6;
/** Places by hand for those the camera comes close to or who belong together. All numbers relative to the vault. */
const FIXED: Record<number, [number, number, number?]> = {
  1: [0.3, 9.6], 6: [-3.55, 10.3], 7: [-2.95, 10.45], 39: [3.1, 9.7], 40: [3.72, 9.85], 25: [-4.5, 11.6], 26: [-4.78, 10.75, -2.5], 61: [-4.0, 9.4], 63: [-1.5, 10.6], 45: [-0.85, 10.3], 24: [-2.1, 8.7], 57: [-3.9, 11.1], 62: [-1.9, 11.9], 21: [1.55, 10.7], 29: [-8.1, 11.6], 37: [2.2, 8.3], 35: [1.2, 8.9], 8: [-0.5, 8.3], 28: [-3.25, 9.0], 31: [-3.8, 8.0], 60: [-3.3, 12.0], 44: [0.55, 11.5],
};
/** The porter with Noor on its trunk */ export const PORTER = v3(-5.9, 1.16, 9.3);
export const SPOTS: Spot[] = (() => {
  const r = dice(4711), out: Spot[] = [], put = (n: number, x: number, z: number) => out.push({ n, p: v3(x, 0, z), yaw: 0, near: 0, order: 0 }); for (const [n, [x, z]] of Object.entries(FIXED)) put(+n, x, z);
  const ok = (p: V3, d: number) => Math.hypot(p.x, p.z) > 6.7 && p.dist(HOLE) > 13 && out.every((o) => o.p.dist(p) > d) && Math.hypot(p.x - PORTER.x, p.z - PORTER.z - 1) > 2 && !(p.z > 10.5 && Math.abs(p.x + 6.2) < 1.5);
  for (let n = 1; n <= 63; n++) { if (FIXED[n]) continue; for (let t = 0; t < 4000; t++) { const c = r() < 0.55 ? out[Math.floor(r() * out.length)].p : v3((r() * 2 - 1) * 8.5, 0, 6 + r() * 6), a = r() * TAU, d = 0.72 + r() * 0.5, p = v3(c.x + Math.sin(a) * d, 0, c.z + Math.cos(a) * d); if (Math.abs(p.x) < 9.6 && p.z > 3.4 && ok(p, t < 2500 ? 0.68 : 0.5)) { put(n, p.x, p.z); break; } } }
  for (const s of out) { const o = out.filter((x) => x !== s).sort((a, b) => a.p.dist(s.p) - b.p.dist(s.p))[0], k = dice(s.n * 31 + 5); k(); s.near = GUESTS[s.n - 1].with ?? o.n; const to = v3(s.p.x * 0.35 + (k() - 0.5) * 9, 0, 24), d = sub(to, s.p); s.yaw = Math.atan2(-d.x, -d.z) + (k() - 0.5) * 0.5; if (k() < 0.3) { const q = sub(o.p, s.p), t = Math.atan2(-q.x, -q.z), e = Math.atan2(Math.sin(t - s.yaw), Math.cos(t - s.yaw)); s.yaw += clamp(e, -0.9, 0.9); } }
  for (const s of out) s.yaw = FIXED[s.n]?.[2] ?? s.yaw; return out;
})();
const spotOf = (n: number) => SPOTS.find((s) => s.n === n);

const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** What one guest does in the course of a shot. Everything follows from the time, so that a shot always looks the same. */
export class Life {
  private l: Guest; private s: number; private way: V3[] = []; private at: number[] = [0]; private pace: number; private looks: { t: number; yaw: number; pitch: number }[] = []; private k: () => number; private p1: number; private p2: number; readonly end: number;
  /** start: when they step out of the hatch, or null when they already stand. gaze: who looks at what, from second 0 on */
  constructor(private spot: Spot, private start: number | null, lane: number, seed: number, watch: V3[]) {
    const n = spot.n; this.l = GUESTS[n - 1]; this.s = this.l.h / 1.75; this.k = dice(n * 613 + seed * 97 + 11); this.k(); this.p1 = this.k() * TAU; this.p2 = this.k() * TAU; this.pace = (OLD(this.l) ? 1 : 1.3) * (0.92 + this.k() * 0.18);
    const g = spot.p; if (start !== null) { const a = v3(lane, 0.45, 3.9), b = v3(lane, 0, 6.3), c = Math.abs(g.x) > 4.5 && g.z < 9 ? v3(Math.sign(g.x) * 3.2, 0, 8.6) : v3(lane + (g.x - lane) * 0.3, 0, 7.6); this.way.push(a, a.clone().lerp(b, 0.5), b); for (let i = 1; i <= 16; i++) { const u = i / 16, v = 1 - u; this.way.push(v3(v * v * b.x + 2 * u * v * c.x + u * u * g.x, 0, v * v * b.z + 2 * u * v * c.z + u * u * g.z)); } for (let i = 1; i < this.way.length; i++) this.at.push(this.at[i - 1] + this.way[i].dist(this.way[i - 1])); }
    this.end = start === null ? -9 : start + this.at[this.at.length - 1] / this.pace;
    const other = spotOf(spot.near), eye = v3(g.x, this.l.h * 0.93, g.z); let t = start === null ? -this.k() * 2 : this.end - 0.3;
    while (t < 90) { const x = this.k(), to = other && x < 0.3 ? v3(other.p.x, GUESTS[other.n - 1].h * 0.93, other.p.z) : watch.length && x < 0.68 ? watch[Math.floor(this.k() * watch.length)] : null, d = to ? sub(to, eye) : null, yaw = d ? turnTo(spot.yaw, Math.atan2(-d.x, -d.z)) : (this.k() - 0.5) * 0.7; this.looks.push({ t, yaw: Math.abs(yaw) > 1.75 ? (this.k() - 0.5) * 0.5 : clamp(yaw, -1.15, 1.15), pitch: d ? clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.45, 0.5) : -0.02 - this.k() * 0.06 }); t += 1.8 + this.k() * 3.6; }
  }
  /** always looks there from t on */ stare(to: V3, t: number, until = 99) { const g = this.spot.p, d = sub(to, v3(g.x, this.l.h * 0.93, g.z)); this.looks = [...this.looks.filter((x) => x.t < t || x.t > until), { t, yaw: clamp(turnTo(this.spot.yaw, Math.atan2(-d.x, -d.z)), -1.25, 1.25), pitch: clamp(Math.atan2(d.y, Math.hypot(d.x, d.z)), -0.4, 0.5) }].sort((a, b) => a.t - b.t); return this; }
  private look(t: number, slow: number): [number, number] { let y = 0, p = 0; for (const x of this.looks) { const e = smooth(0, slow, t - x.t); if (e <= 0) break; y += (x.yaw - y) * e; p += (x.pitch - p) * e; } return [y, p]; }
  private gone(t: number) { return this.start === null ? 1e9 : clamp((t - this.start) * this.pace, 0, this.at[this.at.length - 1]); }
  private along(d: number): { p: V3; yaw: number } { let i = 1; while (i < this.at.length - 1 && d > this.at[i]) i++; const a = this.way[i - 1], b = this.way[i], u = clamp((d - this.at[i - 1]) / (this.at[i] - this.at[i - 1] || 1), 0, 1), c = this.way[Math.min(this.way.length - 1, i + 1)], f = sub(b, a), g = sub(c, b); if (g.len2() > 1e-6) f.lerp(g, u); return { p: a.clone().lerp(b, u), yaw: Math.atan2(-f.x, -f.z) }; }
  private root(t: number) {
    if (this.start === null) return { p: this.spot.p, yaw: this.spot.yaw, go: 0, d: 0 }; const d = this.gone(t), w = this.along(d), rest = smooth(-0.1, 0.9, t - this.end); return { p: w.p, yaw: w.yaw + turnTo(w.yaw, this.spot.yaw) * rest, go: t > this.end ? 1 - smooth(0, 0.35, t - this.end) : smooth(-0.05, 0.2, t - this.start), d };
  }
  private stride() { return 1.16 * this.s; }
  body(t: number): Pose {
    const r = this.root(t), calm = 1 - r.go, hold = Math.tanh(2.6 * Math.sin(t * 0.62 + this.p1)), breath = Math.sin(t * 1.5 + this.p2), ph = (r.d / this.stride()) * TAU, [ly] = this.look(t, 1.5);
    const yaw = r.yaw + calm * (ly * 0.32 + 0.05 * Math.sin(t * 0.37 + this.p2)) + r.go * 0.05 * Math.sin(ph), roll = calm * 0.024 * hold + r.go * 0.022 * Math.sin(ph), pitch = -0.006 * breath * calm - 0.045 * r.go;
    return { p: v3(r.p.x, r.p.y + r.go * 0.02 * Math.cos(ph * 2) * this.s, r.p.z), q: ry(yaw).mul(rz(roll)).mul(rx(pitch)) };
  }
  head(t: number): Pose { const b = this.body(t), r = this.root(t), calm = 1 - r.go, [y, p] = this.look(t, 0.55), nod = 0.03 * Math.sin(t * 1.9 + this.p1) * Math.max(0, Math.sin(t * 0.5 + this.p2)), up = this.l.age > 0.6 ? (this.l.age - 0.6) * 0.4 : 0; return { p: b.q.rot(neck(this.l)).add(b.p), q: b.q.clone().mul(ry(calm * clamp(y * 0.72, -1, 1))).mul(rx(calm * (p + nod) + 0.045 * r.go + up * 0.3)).mul(rz(0.05 * Math.sin(t * 0.43 + this.p2) * calm)) }; }
  /** the waving arm: a few waves, then down a little, then again */
  wave(t: number): Pose { const b = this.body(t), c = (t * 0.17 + this.p1 / TAU) % 1, on = smooth(0, 0.08, c) * smooth(0.72, 0.6, c); return { p: b.q.rot(shoulder(this.l)).add(b.p), q: b.q.clone().mul(rz(-(1 - on) * 2.45 + on * (0.1 + 0.2 * Math.sin(t * 9.5 + this.p2)))).mul(rx((1 - on) * 0.25)) }; }
  foot(t: number, side: number): Pose {
    const r = this.root(t), s = this.s, S = this.stride(), c = (((r.d / S + (side > 0 ? 0.5 : 0)) % 1) + 1) % 1, swing = c < 0.56 ? 0 : (c - 0.56) / 0.44, z = c < 0.56 ? (c / 0.56 - 0.5) * 0.56 : (0.5 - smooth(0, 1, swing)) * 0.56, lift = Math.sin(swing * Math.PI), q = ry(r.yaw - side * 0.14 * (1 - r.go)), off = v3(side * 0.095 * s, 0, z * S * r.go);
    return { p: q.rot(off).add(r.p).add(v3(0, lift * 0.075 * r.go * s, 0)), q: q.mul(rx(-Math.atan2(z * S * r.go, 0.85 * s) - lift * 0.1 * r.go)) };
  }
}
/** Things in their hands and on their heads: where they sit in the space of the body or the head. */
const HOLD: Record<string, { p: V3; q?: Quat; scale?: number }> = {
  cup: { p: v3(0.1, 1.15, -0.365), scale: 1.05 }, duck: { p: v3(0.1, 1.16, -0.37), q: ry(Math.PI), scale: 1.5 }, books: { p: v3(0.07, 1.12, -0.36), q: ry(0.3), scale: 0.9 }, paper: { p: v3(0.08, 1.2, -0.37), q: rx(0.95) }, bottle2: { p: v3(0.1, 1.06, -0.37) }, towels: { p: v3(0, 1.02, -0.42), scale: 0.85 }, towelRolls: { p: v3(0, 1.0, -0.42), scale: 0.95 }, beachball: { p: v3(0, 0.98, -0.42), scale: 0.95 },
  case1: { p: v3(0.29, 0.26, -0.02), q: ry(Math.PI / 2) }, case3: { p: v3(0.29, 0.34, -0.02), q: ry(Math.PI / 2) }, case4: { p: v3(0.29, 0.28, -0.02), q: ry(Math.PI / 2) },
};
const HAT: Record<string, { p: V3; scale: number }> = { hat1: { p: v3(0, 0.205, 0.0), scale: 0.84 }, hat2: { p: v3(0, 0.2, 0.0), scale: 0.84 }, hat3: { p: v3(0, 0.205, 0.0), scale: 0.84 } };
const rest = (p: V3): Key[] => [{ t: 0, p: [p.x, p.y, p.z], look: [p.x, p.y, p.z + 9] }];
/** All parts of one guest as actors. */
export function actors(n: number, life: Life, spot: Spot, show?: [number, number?]): Actor[] {
  const l = GUESTS[n - 1], s = l.h / 1.75, way = rest(spot.p), A = (model: string, move: (t: number) => Pose, scale?: number): Actor => ({ model, way, move, ...(show ? { show } : {}), ...(scale ? { scale } : {}) }), on = (base: (t: number) => Pose, p: V3, q = new Quat()) => (t: number): Pose => { const b = base(t); return { p: b.q.rot(p).add(b.p), q: b.q.clone().mul(q) }; }, body = (t: number) => life.body(t), head = (t: number) => life.head(t);
  const out = [A('body' + n, body), A('head' + n, head)]; if (show) out.push(A('footL' + n, (t) => life.foot(t, -1)), A('footR' + n, (t) => life.foot(t, 1))); if (l.arms[1] === 'wave') out.push(A('wave' + n, (t) => life.wave(t)));
  if (l.holds) { const h = HOLD[l.holds], deep = l.holds.startsWith('case') ? 0 : -Math.max(0, l.b - 1.1) * 0.35; out.push(A(l.holds, on(body, h.p.clone().add(v3(0, 0, deep)).mul(s), h.q), (h.scale ?? 1) * s)); } if (l.hat) { const h = HAT[l.hat], f = headSize(l); out.push(A(l.hat, on(head, h.p.clone().mul(f)), h.scale * f)); }
  return out;
}
/** Noor's porter waits next to the vault with a trunk in its arms, and later she sleeps on it. */
export function bed(asleep: boolean): Actor[] {
  const S = 0.8, way = rest(PORTER), base = (t: number): Pose => ({ p: PORTER.clone().add(v3(0, 0.022 * Math.sin(t * 1.3), 0)), q: ry(-3.02 + 0.01 * Math.sin(t * 0.7)).mul(rx(0.006 * Math.sin(t * 1.3 + 1))) }), on = (p: V3, q = new Quat()) => (t: number): Pose => { const b = base(t); return { p: b.q.rot(p).add(b.p), q: b.q.clone().mul(q) }; };
  const out: Actor[] = [{ model: 'porterOk', way, scale: S, move: base }, { model: 'trunk', way, scale: 0.62, move: on(v3(0, 0.08, -1.5), rx(Math.PI / 2)) }]; if (asleep) out.push({ model: 'noor', way, move: on(v3(-0.06, 0.345, -1.62)) }); return out;
}
/** All 63 on their way out: who has the longest way goes first, three at a time, and the lady with the menu before everybody else. */
export function leaving(watch: V3[]): Actor[] {
  const far = SPOTS.filter((s) => s.n !== 1).sort((a, b) => b.p.len() - (OLD(GUESTS[b.n - 1]) ? 3 : 0) - a.p.len() + (OLD(GUESTS[a.n - 1]) ? 3 : 0)), out = part(1, 2.6, 0, watch);
  for (let i = 0; i < far.length; i += 3) far.slice(i, i + 3).sort((a, b) => a.p.x - b.p.x).forEach((s, j) => out.push(...part(s.n, 6.9 + (i + [1, 0, 2][j]) * 0.17, (j - 1) * 0.6, watch))); return out;
}
const part = (n: number, start: number, lane: number, watch: V3[]) => { const s = spotOf(n)!; return actors(n, new Life(s, start, lane, 1, watch), s, [start]); };
/** All of them standing. seed: another one for every shot. eyes: these guests look at a point from a second on */
export function standing(seed: number, watch: V3[], eyes: [number, number, V3][] = []): Actor[] {
  return [{ model: 'feet', way: rest(v3()), move: () => ({ p: v3(), q: new Quat() }) } as Actor, ...SPOTS.filter((s) => s.n !== 25).flatMap((s) => { const l = new Life(s, null, 0, seed, watch); for (const [n, t, to] of eyes) if (n === s.n) l.stare(to, t); return actors(s.n, l, s); })];
}
/** The feet of everybody who stands, in one piece, because they stay where they are. That saves 250 draw calls. */
guestModels.feet = fresh((k) => { for (const s of SPOTS) if (s.n !== 25) { const life = new Life(s, null, 0, 1, []), l = GUESTS[s.n - 1], f = l.h / 1.75; for (const q of [-1, 1]) { const o = life.foot(0, q); k.at(o.p, o.q, () => foot(k, l, q), v3(f, f, f)); } } });
