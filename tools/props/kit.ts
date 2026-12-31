// Modeling kit for furniture and decoration. Used while building the asset file, not in the game.
import { Quat, V3, add, cross, scale, sub, v3 } from '../../src/core/math';
import { LAYER, LayerName } from '../../src/level/layers';

export type RGB = [number, number, number];
interface Mat { o: V3; q: Quat; s: V3 }
const TAU = Math.PI * 2;

/** One model: triangles with texture layer, tint, light and the piece it belongs to when it breaks. */
export class Shape {
  pos: number[] = []; nrm: number[] = []; uv: number[] = []; col: number[] = []; lay: number[] = []; glow: number[] = []; idx: number[] = []; piece: number[] = [];
  private st: Mat[] = []; private m: Mat = { o: v3(), q: new Quat(), s: v3(1, 1, 1) };
  private layer = 0; private tint: RGB = [1, 1, 1]; private tile = 1; private gl = 0; private rect: [number, number, number, number] | null = null;
  pieces = 1; /** leaves and fins: drawn with holes from the texture */ cut = false; glass = false;

  /** Surface for the following parts. tint in screen colors, tile in meters. */
  use(l: LayerName, tint: RGB = [1, 1, 1], o: { tile?: number; glow?: number; rect?: [number, number, number, number] } = {}) { this.layer = LAYER[l]; this.tint = tint; this.tile = o.tile ?? 0.8; this.gl = o.glow ?? 0; this.rect = o.rect ?? null; return this; }
  /** Following parts break off as one. */
  next() { if (this.piece.length) this.pieces++; return this; }
  at(x: number, y: number, z: number, q = new Quat(), s: number | V3 = 1) { this.st.push(this.m); const m = this.m, k = typeof s === 'number' ? v3(s, s, s) : s, p = v3(x * m.s.x, y * m.s.y, z * m.s.z); this.m = { o: add(m.o, m.q.rot(p)), q: m.q.clone().mul(q), s: v3(m.s.x * k.x, m.s.y * k.y, m.s.z * k.z) }; return this; }
  end() { this.m = this.st.pop()!; return this; }

  vert(p: V3, n: V3, u: number, v: number) {
    const m = this.m, w = m.q.rot(v3(p.x * m.s.x, p.y * m.s.y, p.z * m.s.z)).add(m.o), k = m.q.rot(v3(n.x / m.s.x, n.y / m.s.y, n.z / m.s.z)).norm();
    if (this.rect) { const r = this.rect; u = r[0] + (r[2] - r[0]) * u; v = r[1] + (r[3] - r[1]) * v; } else { u /= this.tile; v /= this.tile; }
    this.pos.push(w.x, w.y, w.z); this.nrm.push(k.x, k.y, k.z); this.uv.push(u, v); this.col.push(...this.tint); this.lay.push(this.layer); this.glow.push(this.gl);
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) { this.idx.push(a, b, c); this.piece.push(this.pieces - 1); }
  quad(a: V3, b: V3, c: V3, d: V3, uv?: [number, number, number, number]) {
    const n = cross(sub(c, a), sub(d, b)).norm(), w = a.dist(b), h = a.dist(d), [u0, v0, u1, v1] = uv ?? (this.rect ? [0, 0, 1, 1] : [0, 0, w, h]);
    const i = this.vert(a, n, u0, v0); this.vert(b, n, u1, v0); this.vert(c, n, u1, v1); this.vert(d, n, u0, v1); this.tri(i, i + 1, i + 2); this.tri(i, i + 2, i + 3); return this;
  }
  /** Surface from a function of two values 0..1. uv in meters. close: the last column meets the first one. */
  grid(f: (u: number, v: number) => V3, nu: number, nv: number, su: number, sv: number, flip = false) {
    const base = this.pos.length / 3, e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, p = f(u, v), a = sub(f(Math.min(1, u + e), v), f(Math.max(0, u - e), v)), b = sub(f(u, Math.min(1, v + e)), f(u, Math.max(0, v - e)));
      let n = cross(a, b); if (n.len() < 1e-9) { const v2 = v < 0.5 ? v + 0.02 : v - 0.02, u2 = u < 0.5 ? u + 0.01 : u - 0.01; n = cross(sub(f(Math.min(1, u2 + e), v2), f(Math.max(0, u2 - e), v2)), sub(f(u2, Math.min(1, v2 + e)), f(u2, Math.max(0, v2 - e)))); }
      n.norm(); if (flip) n.mul(-1); this.vert(p, n, this.rect ? u : u * su, this.rect ? v : v * sv);
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1; if (flip) { this.tri(a, c, b); this.tri(a, d, c); } else { this.tri(a, b, c); this.tri(a, c, d); } }
    return this;
  }

  /** Box with rounded edges. n: steps in the rounding. */
  box(c: V3, h: V3, r = 0.008, n = 1, q = new Quat()) {
    r = Math.min(r, h.x * 0.98, h.y * 0.98, h.z * 0.98); this.at(c.x, c.y, c.z, q);
    const ax: [V3, V3, V3, number, number, number][] = [[v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1), h.x, h.y, h.z], [v3(-1, 0, 0), v3(0, 1, 0), v3(0, 0, -1), h.x, h.y, h.z], [v3(0, 0, -1), v3(0, 1, 0), v3(1, 0, 0), h.z, h.y, h.x], [v3(0, 0, 1), v3(0, 1, 0), v3(-1, 0, 0), h.z, h.y, h.x], [v3(1, 0, 0), v3(0, 0, -1), v3(0, 1, 0), h.x, h.z, h.y], [v3(1, 0, 0), v3(0, 0, 1), v3(0, -1, 0), h.x, h.z, h.y]];
    // each side reaches half way around its rounded edges, so neighbors share position and normal there
    for (const [U, V, N, hu, hv, hn] of ax) {
      const st = (a: number): [number, number][] => { const o: [number, number][] = []; for (let i = 0; i <= n; i++) o.push([-a + r, -(1 - i / n)]); for (let i = 0; i <= n; i++) o.push([a - r, i / n]); return o; };
      const su = st(hu), sv = st(hv), base = this.pos.length / 3, w = su.length;
      for (const [y, b] of sv) for (const [x, a] of su) { const d = scale(N, 1).addS(U, Math.tan(a * Math.PI / 4)).addS(V, Math.tan(b * Math.PI / 4)).norm(), p = scale(U, x).addS(V, y).addS(N, hn - r).addS(d, r); this.vert(p, d, this.rect ? p.dot(U) / hu / 2 + 0.5 : p.dot(U) + c.x, this.rect ? p.dot(V) / hv / 2 + 0.5 : p.dot(V) + c.y); }
      for (let j = 0; j < sv.length - 1; j++) for (let i = 0; i < w - 1; i++) { if (r < 1e-4 && (i !== n || j !== n)) continue; const a = base + j * w + i; this.tri(a, a + 1, a + w + 1); this.tri(a, a + w + 1, a + w); }
    }
    return this.end();
  }
  /** Padded cushion: a box whose faces bulge. */
  cushion(c: V3, h: V3, puff = 0.35, q = new Quat(), n = 8) {
    this.at(c.x, c.y, c.z, q); const k = 0.42;
    const sp = (x: number, e: number) => Math.sign(x) * Math.pow(Math.abs(x), e);
    this.grid((u, v) => { const a = -u * TAU, b = (v - 0.5) * Math.PI, cb = sp(Math.cos(b), k); const x = sp(Math.cos(a), k) * cb, z = sp(Math.sin(a), k) * cb, y = sp(Math.sin(b), 0.75), f = 1 - puff * 0.35 * (x * x + z * z); return v3(x * h.x * (1 - puff * 0.06 * y * y), y * h.y * f, z * h.z * (1 - puff * 0.06 * y * y)); }, n * 4, n, (h.x + h.z) * 4, (h.y + Math.min(h.x, h.z)) * 2, true);
    return this.end();
  }
  /** Turned part around the y axis. prof: [radius, y] from bottom to top. Edges sharper than 40 degrees stay sharp. */
  lathe(prof: [number, number][], seg = 24, o: { a0?: number; a1?: number; wave?: (a: number, i: number) => number; smooth?: boolean } = {}) {
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? TAU, N = prof.length, dir = (i: number) => { const a = prof[i], b = prof[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
    let s = 0;
    for (let i = 0; i < N - 1; i++) {
      const d = dir(i), l = Math.hypot(prof[i + 1][0] - prof[i][0], prof[i + 1][1] - prof[i][1]); if (l < 1e-6) continue;
      const mix = (j: number) => { if (j < 0 || j >= N - 1) return d; const e = dir(j), c = e[0] * d[0] + e[1] * d[1]; if (c < 0.75 && !o.smooth) return d; const x = e[0] + d[0], y = e[1] + d[1], k = Math.hypot(x, y) || 1; return [x / k, y / k]; };
      const n0 = mix(i - 1), n1 = mix(i + 1), base = this.pos.length / 3, R = Math.max(prof[i][0], prof[i + 1][0]);
      for (let j = 0; j <= seg; j++) { const a = a0 + ((a1 - a0) * j) / seg, x = Math.sin(a), z = Math.cos(a); for (const [k, nn] of [[i, n0], [i + 1, n1]] as const) { const w = o.wave ? o.wave(a, k) : 1, r = prof[k][0] * w; this.vert(v3(x * r, prof[k][1], z * r), v3(x * nn[0], nn[1], z * nn[0]), this.rect ? j / seg : (a - a0) * R, this.rect ? k / (N - 1) : s + (k > i ? l : 0)); } }
      for (let j = 0; j < seg; j++) { const a = base + j * 2; if (prof[i][0] > 1e-5) this.tri(a, a + 2, a + 1); if (prof[i + 1][0] > 1e-5) this.tri(a + 1, a + 2, a + 3); }
      s += l;
    }
    return this;
  }
  cyl(a: V3, b: V3, r0: number, r1 = r0, seg = 12, caps = true) { const d = sub(b, a), l = d.len(), y = scale(d, 1 / l), x = (Math.abs(y.y) > 0.9 ? cross(y, v3(0, 0, 1)) : cross(y, v3(0, 1, 0))).norm(); this.at(a.x, a.y, a.z, Quat.basis(x, y, cross(x, y))); this.lathe(caps ? [[0, 0], [r0, 0], [r1, l], [0, l]] : [[r0, 0], [r1, l]], seg); return this.end(); }
  /** Bent rod along points. */
  tube(pts: V3[], r: number | ((t: number) => number), seg = 8, closed = false, caps = true) {
    const N = pts.length, R = typeof r === 'number' ? () => r : r, T = pts.map((_, i) => sub(pts[closed ? (i + 1) % N : Math.min(N - 1, i + 1)], pts[closed ? (i + N - 1) % N : Math.max(0, i - 1)]).norm());
    let u = (Math.abs(T[0].y) > 0.9 ? cross(T[0], v3(0, 0, 1)) : cross(T[0], v3(0, 1, 0))).norm(); let s = 0; const base = this.pos.length / 3, M = closed ? N + 1 : N;
    for (let k = 0; k < M; k++) { const i = k % N; if (k) s += pts[i].dist(pts[(k - 1) % N]); u = sub(u, scale(T[i], u.dot(T[i]))).norm(); const w = cross(T[i], u), q = R(k / (M - 1)); for (let j = 0; j <= seg; j++) { const a = (j / seg) * TAU, n = scale(u, Math.cos(a)).addS(w, Math.sin(a)); this.vert(add(pts[i], scale(n, q)), n, a * Math.max(q, 0.01), s); } }
    for (let k = 0; k < M - 1; k++) for (let j = 0; j < seg; j++) { const a = base + k * (seg + 1) + j; this.tri(a, a + 1, a + seg + 2); this.tri(a, a + seg + 2, a + seg + 1); }
    if (caps && !closed) for (const e of [0, N - 1]) { const n = scale(T[e], e ? 1 : -1), c = this.vert(pts[e], n, 0, 0), b = base + e * (seg + 1); const ring = Array.from({ length: seg + 1 }, (_, j) => this.vert(v3(this.pos[(b + j) * 3], this.pos[(b + j) * 3 + 1], this.pos[(b + j) * 3 + 2]), n, 0, 0)); if (this.st.length) this.rawFix(ring, b); for (let j = 0; j < seg; j++) e ? this.tri(c, ring[j], ring[j + 1]) : this.tri(c, ring[j + 1], ring[j]); }
    return this;
  }
  /** Copies finished positions: cap vertices must not go through the transform twice. */
  private rawFix(to: number[], from: number) { to.forEach((t, j) => { for (let k = 0; k < 3; k++) this.pos[t * 3 + k] = this.pos[(from + j) * 3 + k]; }); }
  ball(c: V3, r: number | V3, su = 16, sv = 10) { const h = typeof r === 'number' ? v3(r, r, r) : r; this.at(c.x, c.y, c.z); this.grid((u, v) => { const a = -u * TAU, b = (v - 0.5) * Math.PI, k = Math.cos(b); return v3(Math.cos(a) * k * h.x, Math.sin(b) * h.y, Math.sin(a) * k * h.z); }, su, sv, TAU * h.x, Math.PI * h.y, true); return this.end(); }
  torus(c: V3, R: number, r: number, su = 28, sv = 10, q = new Quat()) { this.at(c.x, c.y, c.z, q); const p: V3[] = []; for (let i = 0; i < su; i++) { const a = (i / su) * TAU; p.push(v3(Math.sin(a) * R, 0, Math.cos(a) * R)); } this.tube(p, r, sv, true); return this.end(); }
  /** Flat outline in x and y, given a thickness along z, front at +z. Counter-clockwise. */
  plate(pts: [number, number][], z0: number, z1: number, o: { sides?: boolean; back?: boolean; sharp?: boolean } = {}) {
    const P = pts.length, area = pts.reduce((s, p, i) => { const q = pts[(i + 1) % P]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); if (area < 0) pts = pts.slice().reverse();
    const tr = earcut(pts), put = (z: number, n: V3, flip: boolean) => { const b = this.pos.length / 3; for (const [x, y] of pts) this.vert(v3(x, y, z), n, x, y); for (let i = 0; i < tr.length; i += 3) flip ? this.tri(b + tr[i], b + tr[i + 2], b + tr[i + 1]) : this.tri(b + tr[i], b + tr[i + 1], b + tr[i + 2]); };
    put(z1, v3(0, 0, 1), false); if (o.back !== false) put(z0, v3(0, 0, -1), true);
    if (o.sides !== false) { const n = pts.map((p, i) => { const q = pts[(i + 1) % P]; return v3(q[1] - p[1], p[0] - q[0], 0).norm(); }); let s = 0; for (let i = 0; i < P; i++) { const j = (i + 1) % P, a = pts[i], b = pts[j], l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = n[i], pr = n[(i + P - 1) % P], nx = n[j]; const na = !o.sharp && k.dot(pr) > 0.7 ? add(k, pr).norm() : k, nb = !o.sharp && k.dot(nx) > 0.7 ? add(k, nx).norm() : k; const v = this.vert(v3(a[0], a[1], z0), na, s, z0); this.vert(v3(b[0], b[1], z0), nb, s + l, z0); this.vert(v3(b[0], b[1], z1), nb, s + l, z1); this.vert(v3(a[0], a[1], z1), na, s, z1); this.tri(v, v + 1, v + 2); this.tri(v, v + 2, v + 3); s += l; } }
    return this;
  }
  /** Leaf or feather: a ribbon along points, width by w(t), texture rectangle from use(). Seen from both sides. */
  leaf(pts: V3[], side: V3, w: (t: number) => number, fold = 0) {
    const N = pts.length, base = this.pos.length / 3;
    for (let i = 0; i < N; i++) { const t = i / (N - 1), T = sub(pts[Math.min(N - 1, i + 1)], pts[Math.max(0, i - 1)]).norm(), s = sub(side, scale(T, side.dot(T))).norm(), n = cross(T, s).norm(), h = w(t); for (const k of [-1, 0, 1]) this.vert(pts[i].clone().addS(s, k * h).addS(n, Math.abs(k) * fold * h), n.clone().addS(s, k * fold * 0.7).norm(), k * 0.5 + 0.5, t); }
    for (let i = 0; i < N - 1; i++) for (let k = 0; k < 2; k++) { const a = base + i * 3 + k; this.tri(a, a + 1, a + 4); this.tri(a, a + 4, a + 3); }
    return this;
  }
}

/** Triangles for a simple outline. */
export function earcut(p: [number, number][]) {
  const n = p.length, ix = p.map((_, i) => i), out: number[] = [], cr = (a: number, b: number, c: number) => (p[b][0] - p[a][0]) * (p[c][1] - p[a][1]) - (p[b][1] - p[a][1]) * (p[c][0] - p[a][0]);
  let guard = n * n;
  while (ix.length > 3 && guard-- > 0) { let done = false; for (let i = 0; i < ix.length; i++) { const a = ix[(i + ix.length - 1) % ix.length], b = ix[i], c = ix[(i + 1) % ix.length]; if (cr(a, b, c) <= 1e-12) continue; let ok = true; for (const q of ix) if (q !== a && q !== b && q !== c && cr(a, b, q) >= 0 && cr(b, c, q) >= 0 && cr(c, a, q) >= 0) { ok = false; break; } if (!ok) continue; out.push(a, b, c); ix.splice(i, 1); done = true; break; } if (!done) ix.splice(0, 1); }
  if (ix.length === 3) out.push(ix[0], ix[1], ix[2]); return out;
}
/** Smooth curve through points. */
export function curve(c: V3[], n: number) { const o: V3[] = [], g = (i: number) => c[Math.max(0, Math.min(c.length - 1, i))]; for (let k = 0; k <= n; k++) { const t = (k / n) * (c.length - 1), i = Math.min(c.length - 2, Math.floor(t)), f = t - i, a = g(i - 1), b = g(i), d = g(i + 1), e = g(i + 2), h = (s: 'x' | 'y' | 'z') => 0.5 * (2 * b[s] + (d[s] - a[s]) * f + (2 * a[s] - 5 * b[s] + 4 * d[s] - e[s]) * f * f + (3 * b[s] - a[s] - 3 * d[s] + e[s]) * f * f * f); o.push(v3(h('x'), h('y'), h('z'))); } return o; }
