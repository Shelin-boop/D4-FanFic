// Helpers for the rooms of chapter 3 that the shared builder does not have.
import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import { LevelBuilder, Opt, Path } from './builder';
import { MATS } from './materials';

export const TAU = Math.PI * 2;
export const X = v3(1, 0, 0), Y = v3(0, 1, 0), pZ = v3(0, 0, 1), nX = v3(-1, 0, 0), nZ = v3(0, 0, -1);
export type Hole = { u: number; v: number; hw: number; hh: number; c: number };
export type Prof = [number, number][];

/** Outline of a regular polygon, counter-clockwise. */
export const round = (r: number, n: number, sq = 1): Prof => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * TAU - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r * sq]; });

/** Distance from the middle to the outline in direction a. */
const reach = (p: Prof, a: number) => {
  const dx = Math.cos(a), dy = Math.sin(a); let best = 0;
  for (let i = 0; i < p.length; i++) { const [ax, ay] = p[i], [bx, by] = p[(i + 1) % p.length], ex = bx - ax, ey = by - ay, d = dx * ey - dy * ex; if (Math.abs(d) < 1e-12) continue; const t = (ax * ey - ay * ex) / d, s = (ax * dy - ay * dx) / d; if (t > 0 && s > -1e-9 && s < 1 + 1e-9) best = Math.max(best, t); }
  return best;
};
const angles = (...ps: Prof[]) => { const l = ps.flat().map(([x, y]) => (Math.atan2(y, x) + TAU) % TAU).sort((a, b) => a - b), o: number[] = []; for (const a of l) if (!o.length || a - o[o.length - 1] > 1e-6) o.push(a); return o; };

/** Flat ring between a small and a big outline. The front looks along u x v. */
export function collar(b: LevelBuilder, o: V3, u: V3, v: V3, small: Prof, big: Prof, opt: Opt = {}) {
  const A = angles(small, big), n = A.length, pts: Prof = [], tris: number[] = [];
  for (const a of A) { const r = reach(small, a); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  for (const a of A) { const r = reach(big, a); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tris.push(n + i, n + j, j, n + i, j, i); }
  b.flat(o, u, v, pts, tris, opt);
}
/** Rectangle w x h with a round (or any) opening around (cu, cv). */
export function holed(b: LevelBuilder, o: V3, u: V3, v: V3, w: number, h: number, cu: number, cv: number, hole: Prof, opt: Opt = {}) {
  collar(b, add(o, add(scale(u, cu), scale(v, cv))), u, v, hole, [[-cu, -cv], [w - cu, -cv], [w - cu, h - cv], [-cu, h - cv]], opt);
}

/** Horizontal stripes of a wall: material from this height (in meters above the lower edge) up to the next one. */
export type Bands = [number, number][];
/** Wall with stripes of different materials and any number of openings next to each other (octagons, or any outline as prof). */
export function wall(b: LevelBuilder, o: V3, u: V3, v: V3, w: number, h: number, bands: Bands, holes: Hole[] = [], opt: Opt = {}) {
  const T: Prof[] = [], hs = holes.slice().sort((p, q) => p.u - q.u), cut = [0]; for (let i = 0; i < hs.length - 1; i++) cut.push((hs[i].u + hs[i].hw + hs[i + 1].u - hs[i + 1].hw) / 2); cut.push(w);
  const rect = (x0: number, y0: number, x1: number, y1: number) => { if (x1 - x0 > 1e-4 && y1 - y0 > 1e-4) T.push([[x0, y0], [x1, y0], [x1, y1]], [[x0, y0], [x1, y1], [x0, y1]]); };
  if (!hs.length) rect(0, 0, w, h);
  hs.forEach((k, i) => {
    const x0 = cut[i], x1 = cut[i + 1], a = k.u - k.hw, e = k.u + k.hw, c = k.v - k.hh, d = k.v + k.hh, f = k.c;
    rect(x0, 0, a, c); rect(a, 0, e, c); rect(e, 0, x1, c); rect(x0, c, a, d); rect(e, c, x1, d); rect(x0, d, a, h); rect(a, d, e, h); rect(e, d, x1, h);
    T.push([[a, c], [a + f, c], [a, c + f]], [[e, c], [e, c + f], [e - f, c]], [[e, d], [e - f, d], [e, d - f]], [[a, d], [a, d - f], [a + f, d]]);
  });
  const clip = (p: Prof, y: number, up: boolean) => { const r: Prof = []; for (let i = 0; i < p.length; i++) { const A = p[i], B = p[(i + 1) % p.length], ia = up ? A[1] >= y : A[1] <= y, ib = up ? B[1] >= y : B[1] <= y; if (ia) r.push(A); if (ia !== ib) { const t = (y - A[1]) / (B[1] - A[1]); r.push([A[0] + (B[0] - A[0]) * t, y]); } } return r; };
  bands.forEach(([y0, mat], i) => {
    const y1 = bands[i + 1]?.[0] ?? h, pts: Prof = [], tris: number[] = [];
    for (const t of T) { let p = t as Prof; if (y0 > 0) p = clip(p, y0, true); if (y1 < h && p.length) p = clip(p, y1, false); if (p.length < 3) continue; const k = pts.length; pts.push(...p); for (let j = 1; j < p.length - 1; j++) { const [q, r, s] = [p[0], p[j], p[j + 1]]; if (Math.abs((r[0] - q[0]) * (s[1] - q[1]) - (r[1] - q[1]) * (s[0] - q[0])) > 1e-6) tris.push(k, k + j, k + j + 1); } }
    if (tris.length) b.flat(o, u, v, pts, tris, { ...opt, mat });
  });
}

export interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
export type Side = 's' | 'n' | 'w' | 'e';
/** Room with striped walls. Openings are given with world coordinates: u = x or z, v = y. skip: walls that are built elsewhere. */
export function room(b: LevelBuilder, r: Box, bands: Bands, floor: number | null, ceil: number | null, holes: Partial<Record<Side, Hole[]>> = {}, skip = '') {
  const w = r.x1 - r.x0, h = r.y1 - r.y0, d = r.z1 - r.z0, k = (s: Side, f: (u: number) => number) => (holes[s] ?? []).map((q) => ({ ...q, u: f(q.u), v: q.v - r.y0 }));
  if (!skip.includes('s')) wall(b, v3(r.x1, r.y0, r.z1), nX, Y, w, h, bands, k('s', (u) => r.x1 - u));
  if (!skip.includes('n')) wall(b, v3(r.x0, r.y0, r.z0), X, Y, w, h, bands, k('n', (u) => u - r.x0));
  if (!skip.includes('w')) wall(b, v3(r.x0, r.y0, r.z1), nZ, Y, d, h, bands, k('w', (u) => r.z1 - u));
  if (!skip.includes('e')) wall(b, v3(r.x1, r.y0, r.z0), pZ, Y, d, h, bands, k('e', (u) => u - r.z0));
  if (floor !== null) b.wall(v3(r.x0, r.y0, r.z1), X, nZ, w, d, null, { mat: floor });
  if (ceil !== null) b.wall(v3(r.x0, r.y1, r.z0), X, pZ, w, d, null, { mat: ceil });
}

/** Part of a path, so that one long way can have several looks. */
export function part(p: Path, i0: number, i1: number): Path {
  const q = Object.create(Path.prototype) as Path; q.pts = p.pts.slice(i0, i1 + 1); q.tan = p.tan.slice(i0, i1 + 1); q.s = p.s.slice(i0, i1 + 1).map((s) => s - p.s[i0]); q.len = p.s[i1] - p.s[i0]; return q;
}
export const frameAt = (p: Path, i: number) => { const t = p.tan[i], r = cross(t, Y).norm(), u = cross(r, t); return { p: p.pts[i], t, r, u }; };

/** Sweeps any outline along a path, seen from the inside. mat(k, i): side k of the outline in segment i. */
export function sweep(b: LevelBuilder, path: Path, prof: Prof, mat: (k: number, i: number) => number, o: Opt & { flat?: boolean } = {}) {
  const n = prof.length, N = path.pts.length, fr = path.pts.map((_, i) => frameAt(path, i));
  const P = (i: number, q: [number, number]) => fr[i].p.clone().addS(fr[i].r, q[0]).addS(fr[i].u, q[1]);
  const Nn = (i: number, q: [number, number]) => scale(fr[i].r, -q[0]).addS(fr[i].u, -q[1]).norm();
  let peri = 0;
  for (let k = 0; k < n; k++) {
    const A = prof[k], B = prof[(k + 1) % n], len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    for (let i = 0; i < N - 1; i++) { const m = mat(k, i), tl = MATS[m].tile; b.quad(P(i, A), P(i, B), P(i + 1, B), P(i + 1, A), { ...o, mat: m, n: o.flat ? undefined : [Nn(i, A), Nn(i, B), Nn(i + 1, B), Nn(i + 1, A)], uvOff: [peri / tl, path.s[i] / tl] }); }
    peri += len;
  }
}
/** Pipe seen from the outside along points. */
export function pipe(b: LevelBuilder, pts: V3[], r: number, seg: number, mat: number, o: Opt = {}) {
  const N = pts.length, T = pts.map((_, i) => sub(pts[Math.min(N - 1, i + 1)], pts[Math.max(0, i - 1)]).norm());
  let u = (Math.abs(T[0].y) > 0.9 ? cross(T[0], pZ) : cross(T[0], Y)).norm(), s = 0; const R: V3[][] = [], S: number[] = [], C: V3[][] = [];
  for (let i = 0; i < N; i++) { if (i) s += pts[i].dist(pts[i - 1]); S.push(s); u = sub(u, scale(T[i], u.dot(T[i]))).norm(); const w = cross(T[i], u); const row: V3[] = [], nr: V3[] = []; for (let j = 0; j <= seg; j++) { const a = (j / seg) * TAU, n = scale(u, Math.cos(a)).addS(w, Math.sin(a)); nr.push(n); row.push(add(pts[i], scale(n, r))); } R.push(row); C.push(nr); }
  for (let i = 0; i < N - 1; i++) for (let j = 0; j < seg; j++) b.quad(R[i][j], R[i][j + 1], R[i + 1][j + 1], R[i + 1][j], { dens: 1.2, ...o, mat, n: [C[i][j], C[i][j + 1], C[i + 1][j + 1], C[i + 1][j]], uvOff: [(j / seg) * TAU * r / MATS[mat].tile, S[i] / MATS[mat].tile] });
}
/** Pipe with rounded corners, collars at the joints and brackets. */
export function plumbing(b: LevelBuilder, pts: V3[], r: number, mat: number, ring: number, o: Opt = {}) {
  const out: V3[] = [pts[0]], bend = r * 2.2;
  for (let i = 1; i < pts.length - 1; i++) { const a = sub(pts[i - 1], pts[i]), c = sub(pts[i + 1], pts[i]), k = Math.min(bend, a.len() * 0.45, c.len() * 0.45); const p0 = pts[i].clone().addS(a.norm(), k), p1 = pts[i].clone().addS(c.norm(), k); for (let j = 0; j <= 4; j++) { const t = j / 4; out.push(scale(p0, (1 - t) * (1 - t)).addS(pts[i], 2 * t * (1 - t)).addS(p1, t * t)); } flange(b, p0, a, r, ring); flange(b, p1, c, r, ring); }
  out.push(pts[pts.length - 1]); pipe(b, out, r, r > 0.5 ? 14 : 8, mat, { collide: r > 0.25, ...o });
}
export function flange(b: LevelBuilder, p: V3, d: V3, r: number, mat: number) {
  const y = d.clone().norm(), x = (Math.abs(y.y) > 0.9 ? cross(y, pZ) : cross(y, Y)).norm(), z = cross(x, y);
  b.push(p, Quat.basis(x, y, z)); b.lathe(v3(), [[r, -0.12 - r * 0.1], [r * 1.28 + 0.04, -0.12 - r * 0.1], [r * 1.28 + 0.04, 0.12 + r * 0.1], [r, 0.12 + r * 0.1]], r > 0.5 ? 14 : 8, mat, { collide: false, dens: 1 }); b.pop();
}

/** A hill of laundry: a dome with lumps. The picture is laid out from the top, so that it has no seam. Returns places on it, for loose pieces. */
export function heap(b: LevelBuilder, rng: Rng, c: V3, rx: number, rz: number, h: number, mats: number[], o: { a?: number; rows?: number; seg?: number } = {}): { p: V3; n: V3 }[] {
  const seg = o.seg ?? Math.max(18, Math.round((rx + rz) * 2.1)), rows = o.rows ?? Math.max(6, Math.round(h * 1.7)), ph = Array.from({ length: 8 }, () => rng.range(0, 6.28)), A = o.a ?? 0, ou = rng.next(), ov = rng.next(), k = Math.min(1, h / 5);
  const P = (i: number, j: number) => {
    const t = i / rows, a = (j / seg) * TAU, rr = Math.cos(t * Math.PI / 2) ** 0.8, low = 1 - t, bump = 1 + 0.09 * Math.sin(a * 3 + ph[0] + t * 3) + 0.05 * Math.sin(a * 7 + ph[1] - t * 7);
    const x = Math.sin(a) * rx * rr * (t < 1 ? bump : 1), z = Math.cos(a) * rz * rr * (t < 1 ? bump : 1), y = h * Math.sin(t * Math.PI / 2) ** 0.92;
    const l = t === 0 ? 0 : 0.42 * Math.sin(x * 1.15 + ph[2]) * Math.sin(z * 1.35 + ph[3] + y * 0.5) + 0.24 * Math.sin(x * 2.5 + ph[4] + y) * Math.sin(z * 2.2 + ph[5] - y * 1.3) + 0.5 * Math.sin(x * 0.55 + z * 0.4 + ph[6]) * low;
    const out = 0.55 * l * k, q = 1 + out / Math.max(2.5, Math.hypot(x, z));
    return v3(c.x + (x * Math.cos(A) + z * Math.sin(A)) * q, c.y + y + (t === 0 ? -0.05 : l * 0.8 * k), c.z + (z * Math.cos(A) - x * Math.sin(A)) * q);
  };
  const g: V3[][] = [], nn: V3[][] = [], arc: number[] = [0]; for (let i = 0; i <= rows; i++) { g.push([]); for (let j = 0; j < seg; j++) g[i].push(P(i, j)); }
  for (let i = 0; i <= rows; i++) { nn.push([]); for (let j = 0; j < seg; j++) { const l = g[i][(j + seg - 1) % seg], r = g[i][(j + 1) % seg], d = g[Math.max(0, i - 1)][j], u = g[Math.min(rows, i + 1)][j]; const n = i === rows ? v3(0, 1, 0) : cross(sub(r, l), sub(u, d)).norm(); nn[i].push(n); } }
  const mean = (rx + rz) / 2; for (let i = rows - 1, s = 0; i >= 0; i--) { const t0 = (i + 1) / rows, t1 = i / rows, r = (t: number) => mean * Math.cos(t * Math.PI / 2) ** 0.8, y = (t: number) => h * Math.sin(t * Math.PI / 2) ** 0.92; s += Math.hypot(r(t1) - r(t0), y(t1) - y(t0)); arc[i] = s; } arc[rows] = 0;
  for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) {
    const m = (j + 1) % seg, mat = mats[(Math.floor(j / 3) * 7 + i * 3) % mats.length], tile = MATS[mat].tile, had = b.uv0.length;
    b.quad(g[i][j], g[i][m], g[i + 1][m], g[i + 1][j], { mat, dens: 2, n: [nn[i][j], nn[i][m], nn[i + 1][m], nn[i + 1][j]] });
    if (b.uv0.length === had) continue;
    [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].forEach(([p, q], e) => {
      const an = (q / seg) * TAU, w = q % seg, n = nn[p][w], down = sub(g[Math.max(0, p - 1)][w], g[Math.min(rows, p + 1)][w]), er = down.addS(n, -down.dot(n)).norm(), ea = cross(n, er), t = scale(er, Math.sin(an)).addS(ea, Math.cos(an)), bt = scale(er, Math.cos(an)).addS(ea, -Math.sin(an));
      b.uv0[had + e * 2] = ou + (arc[p] * Math.sin(an)) / tile; b.uv0[had + e * 2 + 1] = ov + (arc[p] * Math.cos(an)) / tile;
      const k4 = had * 2 + e * 4; b.tan[k4] = t.x; b.tan[k4 + 1] = t.y; b.tan[k4 + 2] = t.z; b.tan[k4 + 3] = cross(n, t).dot(bt) > 0 ? 1 : -1;
    });
  }
  const spots: { p: V3; n: V3 }[] = []; for (let i = 1; i < rows; i += 2) { const m = Math.max(2, Math.round((TAU * mean * Math.cos((i / rows) * Math.PI / 2) ** 0.8) / 2.7)); for (let q = 0; q < m; q++) { const j = Math.round(((q + (i % 2) / 2) / m) * seg + rng.range(-0.8, 0.8) + seg) % seg; spots.push({ p: g[i][j].clone(), n: nn[i][j].clone() }); } } return spots;
}
/** Hanging sheet, seen from both sides. Too thin to stop a ship. */
export function sheet(b: LevelBuilder, p: V3, d: V3, w: number, h: number, mat: number, wave = 0.35, ph = 0) {
  const n = 8, u = d.clone().norm(), s = cross(u, Y), at = (i: number, y: number) => p.clone().addS(u, (i / n - 0.5) * w).addS(s, Math.sin(i * 1.5 + ph) * wave * (0.35 + 0.65 * (1 - y))).add(v3(0, -h * (1 - y) + (y > 0.5 ? -Math.abs(Math.sin(i * Math.PI / 2)) * 0.1 : 0), 0));
  for (let i = 0; i < n; i++) { const o = { mat, collide: false, dens: 1.6, uvOff: [i * w / n / 2, 0] as [number, number] }; b.quad(at(i, 0), at(i + 1, 0), at(i + 1, 1), at(i, 1), o); b.quad(at(i + 1, 0), at(i, 0), at(i, 1), at(i + 1, 1), o); }
}
