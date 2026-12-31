// Building parts of The Baths: arches, vaults and boxes with several openings.
import { Quat, V3, add, cross, scale, sub, v3 } from '../core/math';
import { LevelBuilder, Path, oct } from './builder';
import type { Opt } from './builder';
import { M } from './materials';

export const TAU = Math.PI * 2;
export const X = v3(1, 0, 0), Y = v3(0, 1, 0), Z = v3(0, 0, 1), nX = v3(-1, 0, 0), nY = v3(0, -1, 0), nZ = v3(0, 0, -1);
export interface Hole { u: number; v: number; hw: number; hh: number; c: number }

/** Wall along u with any number of openings side by side, and one material per height band. o = lower left corner seen from inside. */
export function wall(b: LevelBuilder, o: V3, u: V3, len: number, bands: [number, number][], holes: Hole[] = [], opt: Opt = {}, cut = 0) {
  // cut into pieces so that every piece holds at most one opening
  const hs = holes.slice().sort((a, c) => a.u - c.u), cuts = [0];
  for (let i = 0; i < hs.length - 1; i++) cuts.push((hs[i].u + hs[i + 1].u) / 2);
  cuts.push(len);
  const all = cut ? cuts.flatMap((c, i) => { if (i === cuts.length - 1) return [c]; const w = cuts[i + 1] - c, h = hs[i]; if (h || w <= cut) return [c]; const n = Math.ceil(w / cut); return Array.from({ length: n }, (_, k) => c + (w * k) / n); }) : cuts;
  for (let i = 0; i < all.length - 1; i++) {
    const a = all[i], w = all[i + 1] - a, h = hs.find((k) => k.u > a && k.u < a + w);
    let y = 0;
    for (const [mat, top] of bands) {
      const p = add(o, v3().addS(u, a).addS(Y, y)), hh = top - y;
      const inside = h && h.v - h.hh >= y - 1e-6 && h.v + h.hh <= top + 1e-6;
      if (h && !inside && h.v + h.hh > y && h.v - h.hh < top) throw new Error(`opening at ${h.u}, ${h.v} crosses a band ${y}..${top}`);
      b.wall(p, u, Y, w, hh, inside ? { ...h!, u: h!.u - a, v: h!.v - y } : null, { ...opt, mat }); y = top;
    }
  }
}

/** Row of round arches in a wall of thickness th. The wall stands on columns: nothing is built below the spring line. dir = along the row, n = side normal. */
export function arcade(b: LevelBuilder, centers: V3[], dir: V3, n: V3, bay: number, r: number, spring: number, top: number, th: number, mat: { face: number; soffit: number; edge: number }, seg = 14, close = true) {
  for (const c of centers) {
    const P = (a: number, y: number, s: number) => v3(c.x, 0, c.z).addS(dir, a).addS(Y, y).addS(n, (s * th) / 2);
    for (const s of [1, -1]) {
      // seen from side s: left to right is dir * k
      const k = cross(Y, scale(n, s)).dot(dir) > 0 ? 1 : -1;
      const q = (a0: number, a1: number, y0: number, y1: number) => { const [A, B, ya, yb] = k > 0 ? [a0, a1, y0, y1] : [a1, a0, y1, y0]; b.quad(P(A, ya, s), P(B, yb, s), P(B, top, s), P(A, top, s), { mat: mat.face }); };
      if (bay / 2 > r) { q(-bay / 2, -r, spring, spring); q(r, bay / 2, spring, spring); }
      for (let i = 0; i < seg; i++) { const a = Math.PI - (i / seg) * Math.PI, e = Math.PI - ((i + 1) / seg) * Math.PI; q(Math.cos(a) * r, Math.cos(e) * r, spring + Math.sin(a) * r, spring + Math.sin(e) * r); }
      // raised edge along the arch
      for (let i = 0; i < seg; i++) {
        const a = (i / seg) * Math.PI, e = ((i + 1) / seg) * Math.PI, o = th / 2 + 0.12, R = r + 0.42;
        const E = (g: number, rr: number, d: number) => v3(c.x, 0, c.z).addS(dir, -k * Math.cos(g) * rr).addS(Y, spring + Math.sin(g) * rr).addS(n, s * d);
        b.quad(E(a, R, o), E(a, r, o), E(e, r, o), E(e, R, o), { mat: mat.edge, collide: false, dens: 1.5 });
        b.quad(E(a, R, th / 2), E(a, R, o), E(e, R, o), E(e, R, th / 2), { mat: mat.edge, collide: false, dens: 1 });
      }
    }
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI, e = ((i + 1) / seg) * Math.PI, w = th / 2 + 0.12, S = (g: number, s: number) => v3(c.x, 0, c.z).addS(dir, Math.cos(g) * r).addS(Y, spring + Math.sin(g) * r).addS(n, s * w);
      const N = (g: number) => scale(dir, -Math.cos(g)).addS(Y, -Math.sin(g)), up = cross(dir, Y).dot(n) < 0;
      if (up) b.quad(S(a, 1), S(a, -1), S(e, -1), S(e, 1), { mat: mat.soffit, n: [N(a), N(a), N(e), N(e)] });
      else b.quad(S(a, -1), S(a, 1), S(e, 1), S(e, -1), { mat: mat.soffit, n: [N(a), N(a), N(e), N(e)] });
    }
    if (close && bay / 2 > r) for (const s of [-1, 1]) { // underside of the piers, mostly hidden by the capitals
      const a0 = s < 0 ? -bay / 2 : r, a1 = s < 0 ? -r : bay / 2, up = cross(dir, Y).dot(n) < 0;
      const [i, j] = up ? [-1, 1] : [1, -1];
      b.quad(P(a0, spring, -i), P(a1, spring, -i), P(a1, spring, -j), P(a0, spring, -j), { mat: mat.soffit, dens: 1.5 });
    }
  }
}

/** Half barrel over a passage: arc from angle 0 to pi seen from inside. axis = running direction. skip(t) leaves out strips. */
export function barrel(b: LevelBuilder, c: V3, side: V3, axis: V3, len: number, hw: number, rise: number, seg: number, mat: (t: number) => { mat: number; o?: Opt } | null, cuts = 1) {
  const p = (t: number, s: number) => c.clone().addS(side, Math.cos(t) * hw).addS(Y, Math.sin(t) * rise).addS(axis, s);
  const n = (t: number) => scale(side, -Math.cos(t) / hw).addS(Y, -Math.sin(t) / rise).norm();
  const flip = cross(side, axis).dot(Y) < 0;
  for (let j = 0; j < cuts; j++) for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI, e = ((i + 1) / seg) * Math.PI, m = mat((a + e) / 2); if (!m) continue;
    const s0 = (len * j) / cuts, s1 = (len * (j + 1)) / cuts, o = { ...m.o, mat: m.mat };
    if (flip) b.quad(p(a, s0), p(a, s1), p(e, s1), p(e, s0), { ...o, n: [n(a), n(a), n(e), n(e)] });
    else b.quad(p(a, s1), p(a, s0), p(e, s0), p(e, s1), { ...o, n: [n(a), n(a), n(e), n(e)] });
  }
}

/** Rib along an elliptic arc. */
export function rib(b: LevelBuilder, c: V3, side: V3, axis: V3, hw: number, rise: number, depth: number, width: number, seg: number, mat: number, t0 = 0, t1 = Math.PI) {
  const p = (t: number, k: number, s: number) => c.clone().addS(side, Math.cos(t) * (hw - k)).addS(Y, Math.sin(t) * (rise - k)).addS(axis, s);
  const flip = cross(side, axis).dot(Y) < 0;
  for (let i = 0; i < seg; i++) {
    const a = t0 + ((t1 - t0) * i) / seg, e = t0 + ((t1 - t0) * (i + 1)) / seg, w = width / 2, m = { mat, dens: 1.6 };
    const q = (A: V3, B: V3, C: V3, D: V3) => (flip ? b.quad(A, B, C, D, m) : b.quad(D, C, B, A, m));
    q(p(a, depth, -w), p(a, depth, w), p(e, depth, w), p(e, depth, -w));
    q(p(a, 0, -w), p(a, depth, -w), p(e, depth, -w), p(e, 0, -w));
    q(p(a, depth, w), p(a, 0, w), p(e, 0, w), p(e, depth, w));
  }
}

/** Ceiling of crossing vaults over a grid of bays, resting on columns at the grid points. */
export function groin(b: LevelBuilder, o: V3, nx: number, nz: number, bay: number, spring: number, rise: number, mat: number, seg = 6) {
  const arc = (t: number) => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) * rise;
  // finer steps where the arc is steep
  const T = Array.from({ length: seg + 1 }, (_, i) => 0.5 - Math.cos((i / seg) * Math.PI) / 2);
  const h = (x: number, z: number) => spring + Math.max(arc(x), arc(z));
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) for (let k = 0; k < seg; k++) for (let l = 0; l < seg; l++) {
    const P = (a: number, c: number) => add(o, v3((i + T[a]) * bay, h(T[a], T[c]) - o.y, (j + T[c]) * bay));
    const [p0, p1, p2, p3] = [P(k, l), P(k + 1, l), P(k + 1, l + 1), P(k, l + 1)];
    b.quad(p0, p1, p2, p3, { mat, dens: 2.6 });
  }
}

/** Column with base and capital from y0 to y1. */
export function column(b: LevelBuilder, x: number, z: number, y0: number, y1: number, r: number, m: { shaft: number; trim: number }, seg = 20, cap = 1.45) {
  b.lathe(v3(x, 0, z), [[r * 1.42, y0], [r * 1.42, y0 + 0.5], [r * 1.2, y0 + 0.75], [r * 1.06, y0 + 1.0]], seg, m.trim);
  b.lathe(v3(x, 0, z), [[r * 1.02, y0 + 1.0], [r, y0 + (y1 - y0) * 0.4], [r * 0.9, y1 - 1.1]], seg, m.shaft);
  b.lathe(v3(x, 0, z), [[r * 1.0, y1 - 1.1], [r * 1.0, y1 - 0.95], [r * 0.92, y1 - 0.9], [r * 1.12, y1 - 0.5], [r * cap, y1 - 0.2]], seg, m.trim);
  b.box(v3(x, y1 - 0.1, z), v3(r * cap, 0.1, r * cap), m.trim, { faces: 'xXzZyY', dens: 1.5 });
}

export function sphere(b: LevelBuilder, c: V3, r: number, mat: number, seg = 14, rows = 8, o: Opt = {}) {
  const p: [number, number][] = []; for (let i = 0; i <= rows; i++) { const a = -Math.PI / 2 + (i / rows) * Math.PI; p.push([Math.max(0.01, Math.cos(a) * r), Math.sin(a) * r]); }
  b.lathe(c, p, seg, mat, o);
}

/** Outside of a tube, or an inner lining with own materials per side. The eight sides start at the floor. */
export function skin(b: LevelBuilder, path: Path, i0: number, i1: number, hw: number, hh: number, c: number, mats: (k: number, i: number) => number | null, out: boolean, o: Opt = {}) {
  const prof = oct(hw, hh, c), fr = path.pts.map((p, i) => { const t = path.tan[i], r = cross(t, Y).norm(); return { p, r, u: cross(r, t) }; });
  const pt = (i: number, a: [number, number]) => fr[i].p.clone().addS(fr[i].r, a[0]).addS(fr[i].u, a[1]);
  for (let k = 0; k < 8; k++) {
    const A = prof[k], B = prof[(k + 1) % 8], l = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = (-(B[1] - A[1]) / l) * (out ? -1 : 1), ny = ((B[0] - A[0]) / l) * (out ? -1 : 1);
    const n = (i: number) => scale(fr[i].r, nx).addS(fr[i].u, ny);
    for (let i = i0; i < i1; i++) {
      const m = mats(k, i); if (m === null) continue; const e = { ...o, mat: m, uvOff: [0, path.s[i] / 4] as [number, number] };
      if (out) b.quad(pt(i, B), pt(i, A), pt(i + 1, A), pt(i + 1, B), { ...e, n: [n(i), n(i), n(i + 1), n(i + 1)] });
      else b.quad(pt(i, A), pt(i, B), pt(i + 1, B), pt(i + 1, A), { ...e, n: [n(i), n(i), n(i + 1), n(i + 1)] });
    }
  }
}
/** Ring around a tube. */
export function hoop(b: LevelBuilder, path: Path, i: number, hw: number, hh: number, c: number, inner: number, outer: number, width: number, mat: number, o: Opt = {}) {
  const t = path.tan[i], r = cross(t, Y).norm(), u = cross(r, t), p = path.pts[i], A = oct(hw - inner, hh - inner, c - inner * 0.3), B = oct(hw + outer, hh + outer, c + outer * 0.41), w = width / 2;
  const P = (q: [number, number], s: number) => p.clone().addS(r, q[0]).addS(u, q[1]).addS(t, s), m = { ...o, mat, dens: 1.5 };
  for (let k = 0; k < 8; k++) {
    const j = (k + 1) % 8;
    b.quad(P(A[k], -w), P(A[j], -w), P(A[j], w), P(A[k], w), m); b.quad(P(B[j], -w), P(B[k], -w), P(B[k], w), P(B[j], w), m);
    b.quad(P(B[k], -w), P(B[j], -w), P(A[j], -w), P(A[k], -w), m); b.quad(P(B[j], w), P(B[k], w), P(A[k], w), P(A[j], w), m);
  }
}
void sub; void M; void Quat;
