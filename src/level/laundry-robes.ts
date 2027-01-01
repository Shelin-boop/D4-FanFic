import { Quat, Rng, V3, cross, sub, v3 } from '../core/math';
import { Kit, type Rgb } from '../render/kit';

/** The bathrobes on top of the basket of chapter 3: real cloth that fell on the heap once, is stiff now and never moves again. Origin: middle of the basket, UP m above its floor. */
export const UP = 6.5, /** so many lie here, the others are furniture below them */ LOOSE = 15;
type Robe = [/** place: angle, distance from the middle */ number, number, /** where the collar points */ number, color: number, sleeves: [number, number]];
const STEP = 0.1, NX = 20, NL = 28, SL = 11, SW = 7; // grid: body 2.0 x 2.8 m, sleeves 1.1 x 0.7 m
const CLOTH: Rgb[] = [[0.93, 0.92, 0.89], [0.92, 0.8, 0.58], [0.55, 0.85, 0.7], [0.92, 0.6, 0.56], [0.56, 0.72, 0.92]], TRIM: Rgb[] = [[0.2, 0.45, 0.45], [0.75, 0.56, 0.3], [0.3, 0.6, 0.47], [0.72, 0.33, 0.32], [0.3, 0.46, 0.7]];
const LIST: Robe[] = [
  // over the rim: the skirt hangs outside, or the sleeves
  [0.6, 4.3, 0.6 + Math.PI, 0, [0.53, 0.05]], [1.75, 4.2, 1.75 + 2.8, 3, [0.11, 0.65]], [2.85, 3.9, 2.85 + 0.25, 1, [0.65, 0.47]], [4.1, 4.3, 4.1 + 3.4, 2, [0.23, 0.71]], [5.35, 4.0, 5.35 - 0.3, 4, [0.41, 0.65]],
  // a ring around the top
  [0.9, 2.3, 2.3, 4, [0.71, 0.11]], [2.0, 2.1, 5.2, 0, [0.05, 0.53]], [3.1, 2.3, 1.1, 3, [0.47, 0.77]], [4.2, 2.2, 5.9, 0, [0.8, 0.23]], [5.2, 2.3, 3.4, 1, [0.17, 0.59]], [6.1, 2.2, 0.8, 2, [0.65, 0.65]],
  // and those the camera sees from close by
  [2.6, 0.9, 4.4, 2, [0.59, -0.01]], [4.9, 1.0, 0.5, 3, [0.11, 0.77]], [0.4, 1.25, 2.0, 1, [0.77, 0.41]], [5.9, 0.35, 5.0, 0, [0.17, 0.71]],
];
const hill = (d: number) => 2.62 + 2.1 * Math.max(0, 1 - (d / 4.2) ** 2.2), RIM = 4.33, TOP = 3.74;
const under = (d: number) => (d < RIM ? Math.max(Math.min(4.84, hill(d) + 0.4 + 0.42 * Math.max(0, 1 - (d / 3.5) ** 2)), d > 4.02 ? TOP - (RIM - d) * 2.6 : 0) : TOP), wall = (y: number) => (y > 3.2 ? 4.82 : 3.72 + Math.max(0, (y - 0.65) / 2.6) * 0.82);

interface Sheet { n: number; p: Float64Array; q: Float64Array; quads: [number, number, number, number][]; col: Rgb[]; /** collar and belt lie on top */ up: Float32Array; /** point of the body at a place of the grid */ body: (i: number, j: number) => number | undefined; trim: Rgb }
/** jam: where the spots go, seen from the middle of the basket. */
export function robeHeap(jam: [number, number, number][]): Kit {
  const k = new Kit(), r = new Rng(63); k.uvs = 0.75; const N = 128, C = 11 / N, H = new Float32Array(N * N), at = (x: number, z: number) => { const a = Math.max(0, Math.min(N - 2, x / C + N / 2)), b = Math.max(0, Math.min(N - 2, z / C + N / 2)), i = a | 0, j = b | 0, u = a - i, v = b - j; return (H[j * N + i] * (1 - u) + H[j * N + i + 1] * u) * (1 - v) + (H[(j + 1) * N + i] * (1 - u) + H[(j + 1) * N + i + 1] * u) * v; };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) H[j * N + i] = under(Math.hypot((i - N / 2) * C, (j - N / 2) * C));
  for (const robe of LIST) {
    const s = fall(robe, r, at); draw(k, s);
    for (let i = 0; i < s.n; i++) { const x = s.p[i * 3], y = s.p[i * 3 + 1], z = s.p[i * 3 + 2]; if (Math.hypot(x, z) > RIM + 0.45) continue; const a = Math.round(x / C + N / 2), b = Math.round(z / C + N / 2); for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const o = (b + v) * N + a + u; if (o >= 0 && o < N * N && H[o] < y + 0.03) H[o] += (y + 0.03 - H[o]) * (u || v ? 0.6 : 1); } }
  }
  k.use('enamel', [0.55, 0.015, 0.035]); for (const [x, z, q] of jam) { const e = 0.08, n = v3(at(x - e, z) - at(x + e, z), 2 * e, at(x, z - e) - at(x, z + e)).norm(), t = cross(n, v3(0, 0, 1)).norm(); k.at(v3(x, at(x, z) - UP + 0.005, z), Quat.basis(t, n, cross(t, n)), () => k.ball(v3(), v3(q, 0.022, q * 0.85), 14, 6)); }
  return k;
}

/** Lets one robe fall: points with threads between them, pushed together first, so that it has folds. */
function fall([a, d, yaw, color, arms]: Robe, r: Rng, at: (x: number, z: number) => number): Sheet {
  const P: number[] = [], id = new Map<string, number>(), quads: Sheet['quads'] = [], col: Rgb[] = [], raised: number[] = [], rest: [number, number, number, number][] = [], U: [number, number][] = [], c = CLOTH[color], t = TRIM[color], dark = (x: Rgb, f: number): Rgb => [x[0] * f, x[1] * f, x[2] * f];
  const cx = Math.sin(a) * d, cz = Math.cos(a) * d, X = [Math.cos(yaw), -Math.sin(yaw)], Z = [Math.sin(yaw), Math.cos(yaw)], ph = [r.range(0, 6), r.range(0, 6), r.range(0, 6), r.range(0, 6)];
  // u: across, v: along, the collar is at v = NL. Flat places first, in meters
  const add = (key: string, u: number, v: number) => { let i = id.get(key); if (i === undefined) { id.set(key, (i = P.length / 3)); U.push([u, v]); P.push(0, 0, 0); } return i; };
  const body = (i: number, j: number) => add(`b${i},${j}`, (i - NX / 2) * STEP, (j - NL * 0.5) * STEP);
  const cell = (f: (i: number, j: number) => number, i: number, j: number, color: Rgb, turn = false) => { const q: [number, number, number, number] = [f(i, j), f(i + 1, j), f(i + 1, j + 1), f(i, j + 1)]; if (turn) q.reverse(); quads.push(q); col.push(color); };
  for (let j = 0; j < NL; j++) for (let i = 0; i < NX; i++) { const m = Math.abs(i + 0.5 - NX / 2), top = NL - j; if (top <= 2 && m < 3 - top) continue; // neck
    const mid: Rgb = [c[0] * 0.55 + t[0] * 0.45, c[1] * 0.55 + t[1] * 0.45, c[2] * 0.55 + t[2] * 0.45], lapel = j > 15 && Math.abs(m - (j > NL * 0.45 ? 1.2 + (j - NL * 0.45) * 0.16 : 1.2)) < 1, belt = j === 15; if (belt || lapel) raised.push(body(i, j), body(i + 1, j), body(i + 1, j + 1), body(i, j + 1)); cell(body, i, j, belt ? t : j === 0 ? dark(c, 0.86) : m < 0.6 && j < 15 ? dark(c, 0.62) : lapel ? mid : c); }
  for (const s of [0, 1]) { const g = s ? 1 : -1, w = arms[s], arm = (i: number, j: number) => { if (i === 0) return body(s ? NX : 0, NL - SW - 1 + j); const x = i * STEP, A = -0.35 + w * 0.9; return add(`s${s},${i},${j}`, g * (NX * STEP * 0.5 + Math.cos(A) * x), (NL * 0.5 - SW - 1 + j) * STEP + Math.sin(A) * x); }; for (let i = 0; i < SL; i++) for (let j = 0; j < SW; j++) cell(arm, i, j, i >= SL - 2 ? t : c, !s); }
  const n = P.length / 3, p = Float64Array.from(P), has = new Set<number>();
  // threads along, across and over the corner, and weak ones over two cells, which keep the folds round
  const link = (i: number, j: number, l: number, k: number) => { const key = Math.min(i, j) * n + Math.max(i, j); if (!has.has(key)) { has.add(key); rest.push([i, j, l, k]); } };
  const near = new Map<number, number[]>(); for (const q of quads) for (let e = 0; e < 4; e++) { const i = q[e], j = q[(e + 1) % 4]; link(i, j, STEP, 1); link(i, q[(e + 2) % 4], STEP * 1.414, 0.35); for (const [x, y] of [[i, j], [j, i]]) { const l = near.get(x) ?? []; l.push(y); near.set(x, l); } }
  for (const [i, l] of near) for (const x of l) for (const y of l) if (x < y) { const du = U[x][0] + U[y][0] - 2 * U[i][0], dv = U[x][1] + U[y][1] - 2 * U[i][1]; if (Math.hypot(du, dv) < STEP * 0.5) link(x, y, STEP * 2, 0.16); }
  let top = 0; for (let i = 0; i < n; i++) { const u = U[i][0] * 0.7, v = U[i][1] * 0.76, w = 0.24 * Math.sin(u * 6.5 + ph[0] + Math.sin(v * 1.9 + ph[1]) * 1.5) * (0.6 + 0.4 * Math.sin(v * 1.3 + ph[2])) + 0.15 * Math.sin(v * 5.2 + ph[2] + u * 2.6) + 0.05 * Math.sin(u * 12 + v * 7 + ph[3]); p[i * 3] = cx + X[0] * u + Z[0] * v; p[i * 3 + 2] = cz + X[1] * u + Z[1] * v; p[i * 3 + 1] = w; top = Math.max(top, at(p[i * 3], p[i * 3 + 2]) - w); } for (let i = 0; i < n; i++) p[i * 3 + 1] += Math.hypot(p[i * 3], p[i * 3 + 2]) < RIM ? at(p[i * 3], p[i * 3 + 2]) * 0.8 + top * 0.2 + 0.25 : top + 0.25;
  const q = Float64Array.from(p), thick = 0.045, many = rest.length, ia = Int32Array.from(rest, (x) => x[0] * 3), ja = Int32Array.from(rest, (x) => x[1] * 3), la = Float64Array.from(rest, (x) => x[2]), ka = Float64Array.from(rest, (x) => x[3]);
  for (let step = 0; step < 100; step++) {
    for (let i = 0; i < n * 3; i++) { const v = (p[i] - q[i]) * 0.955; q[i] = p[i]; p[i] += v - (i % 3 === 1 ? 0.0065 : 0); }
    for (let it = 0; it < 4; it++) {
      for (let m = 0; m < many; m++) { const I = ia[m], J = ja[m], l = la[m], k = ka[m], x = p[J] - p[I], y = p[J + 1] - p[I + 1], z = p[J + 2] - p[I + 2], e = Math.sqrt(x * x + y * y + z * z) || 1e-6; if (k < 0.2 && e > l * 0.97) continue; const f = ((e - l) / e) * 0.5 * k; p[I] += x * f; p[I + 1] += y * f; p[I + 2] += z * f; p[J] -= x * f; p[J + 1] -= y * f; p[J + 2] -= z * f; }
      for (let i = 0; i < n; i++) { const I = i * 3, x = p[I], y = p[I + 1], z = p[I + 2], R = Math.hypot(x, z); if (R > RIM && (R > 4.75 || y < TOP - 0.3)) { const W = wall(y) + thick; if (y < TOP && R < W) { const f = W / R; p[I] = x * f; p[I + 2] = z * f; p[I + 1] += (q[I + 1] - y) * 0.25; } if (y < 0.05) p[I + 1] = 0.05; continue; } const h = at(x, z) + thick; if (y < h) { p[I + 1] = h; p[I] += (q[I] - x) * 0.35; p[I + 2] += (q[I + 2] - z) * 0.35; } }
    }
  }
  // the outline without the steps of the grid
  const open = new Map<string, [number, number]>(); for (const k of quads) for (let e = 0; e < 4; e++) { const i = k[e], j = k[(e + 1) % 4]; if (!open.delete(`${j},${i}`)) open.set(`${i},${j}`, [i, j]); }
  const side = new Map<number, number[]>(); for (const [i, j] of open.values()) { side.set(i, [...(side.get(i) ?? []), j]); side.set(j, [...(side.get(j) ?? []), i]); }
  for (let m = 0; m < 4; m++) { const o = Float64Array.from(p); for (const [i, l] of side) if (l.length === 2) for (let c = 0; c < 3; c++) p[i * 3 + c] = o[i * 3 + c] * 0.5 + (o[l[0] * 3 + c] + o[l[1] * 3 + c]) * 0.25; }
  const up = new Float32Array(n); for (const i of raised) up[i] = 0.03; return { n, p, q, quads, col, up, body: (i, j) => id.get(`b${i},${j}`), trim: t };
}
/** Both sides, with a thick hem. */
function draw(k: Kit, s: Sheet) {
  const P = Array.from({ length: s.n }, (_, i) => v3(s.p[i * 3], s.p[i * 3 + 1] - UP, s.p[i * 3 + 2])), M = P.map(() => v3()), edge = new Map<string, [number, number, Rgb]>();
  s.quads.forEach((q, n) => { const f = cross(sub(P[q[2]], P[q[0]]), sub(P[q[3]], P[q[1]])); for (const i of q) M[i].add(f); for (let e = 0; e < 4; e++) { const i = q[e], j = q[(e + 1) % 4], b = `${j},${i}`; if (edge.has(b)) edge.delete(b); else edge.set(`${i},${j}`, [i, j, s.col[n]]); } });
  for (const m of M) m.norm(); let up = 0; for (const m of M) up += m.y; const g = up < 0 ? -1 : 1, T = 0.034, F = P.map((p, i) => p.clone().addS(M[i], g * (T + s.up[i]))), B = P.map((p, i) => p.clone().addS(M[i], -g * T)), f = M.map((m) => m.clone().mul(g)), b = M.map((m) => m.clone().mul(-g));
  s.quads.forEach((q, n) => { const [x, y, z, w] = g > 0 ? q : [q[3], q[2], q[1], q[0]]; k.use('cloth', s.col[n]).quad(F[x], F[y], F[z], F[w], [f[x], f[y], f[z], f[w]]); k.quad(B[w], B[z], B[y], B[x], [b[w], b[z], b[y], b[x]]); });
  // the belt: a knot, and two ends that lie on the cloth
  const on = (u: number, v: number, h: number) => { const i = Math.max(0, Math.min(NX - 1, Math.floor(u))), j = Math.max(0, Math.min(NL - 1, Math.floor(v))), x = u - i, y = v - j, o = v3(), m = v3(); for (const [a, b, w] of [[i, j, (1 - x) * (1 - y)], [i + 1, j, x * (1 - y)], [i, j + 1, (1 - x) * y], [i + 1, j + 1, x * y]] as const) { const e = s.body(a, b); if (e === undefined) continue; o.addS(F[e], w); m.addS(f[e], w); } return { p: o.addS(m.norm(), h), n: m }; };
  k.use('cloth', s.trim); { const c = on(NX / 2, 15.5, 0.05), t = cross(c.n, Math.abs(c.n.x) < 0.8 ? v3(1, 0, 0) : v3(0, 0, 1)).norm(); k.at(c.p, Quat.basis(t, c.n, cross(t, c.n)), () => k.ball(v3(), v3(0.1, 0.06, 0.085), 10, 6)); }
  for (const g of [-1, 1]) { const way = (e: number) => [NX / 2 + g * (0.3 + e * (g > 0 ? 3.4 : 2.2) + Math.sin(e * 5 + g) * 0.5), 15.2 - e * (g > 0 ? 7 : 8.5)], n = 12, row = Array.from({ length: n + 1 }, (_, x) => { const [u, v] = way(x / n), [a, b] = way(x / n + 0.01), l = Math.hypot(a - u, b - v) || 1, px = ((b - v) / l) * 0.48, py = (-(a - u) / l) * 0.48; return [on(u - px, v - py, 0.02), on(u, v, 0.045), on(u + px, v + py, 0.02)]; }); for (let x = 0; x < n; x++) for (let y = 0; y < 2; y++) { const A = row[x][y], B = row[x][y + 1], C = row[x + 1][y + 1], D = row[x + 1][y]; if (cross(sub(B.p, A.p), sub(D.p, A.p)).dot(A.n) > 0) k.quad(A.p, B.p, C.p, D.p, [A.n, B.n, C.n, D.n]); else k.quad(D.p, C.p, B.p, A.p, [D.n, C.n, B.n, A.n]); } }
  for (const [i, j, c] of edge.values()) { k.use('cloth', c); if (g > 0) k.quad(F[j], F[i], B[i], B[j]); else k.quad(F[i], F[j], B[j], B[i]); }
}
