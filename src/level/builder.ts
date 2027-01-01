import { Quat, V3, add, cross, mix3, scale, sub, v3 } from '../core/math';
import { M, MATS, SIGN_ROWS } from './materials';

/** One lightmap rectangle: texels are mapped to the surface through its triangles. */
export interface Chart { w: number; h: number; x: number; y: number; vtx: number; n: number; tris: number[]; zone: number }
export type BakeLight =
  | { kind: 'rect'; c: V3; u: V3; v: V3; n: V3; col: [number, number, number] }
  | { kind: 'sun'; d: V3; col: [number, number, number]; spread: number }
  | { kind: 'ball'; c: V3; r: number; col: [number, number, number] };

export interface Opt {
  mat?: number; collide?: boolean; occlude?: boolean; uvOff?: [number, number]; uvScale?: number;
  n?: [V3, V3, V3, V3]; dens?: number; light?: boolean; sign?: number;
}

/** Collects level geometry with collision flags, texture coordinates and lightmap charts. */
export class LevelBuilder {
  pos: number[] = []; nrm: number[] = []; tan: number[] = []; uv0: number[] = [];
  /** lightmap coordinate in chart texels until pack() converts it to 0..1 */
  uv1: number[] = [];
  idx: number[] = [];
  triMat: number[] = []; triZone: number[] = []; triFlag: number[] = [];
  charts: Chart[] = [];
  lights: BakeLight[] = [];
  zone = 0;
  density = 3.4;
  atlasW = 2048; atlasH = 0;
  o = v3(); q = new Quat();
  private stack: { o: V3; q: Quat }[] = [];

  push(o: V3, q = new Quat()) {
    this.stack.push({ o: this.o, q: this.q });
    this.o = add(this.o, this.q.rot(o));
    this.q = this.q.clone().mul(q);
    return this;
  }
  pop() { const s = this.stack.pop()!; this.o = s.o; this.q = s.q; return this; }
  w(p: V3) { return this.q.rot(p).add(this.o); }

  private vert(p: V3, n: V3, t: V3, tw: number, u: number, v: number, lu: number, lv: number) {
    this.pos.push(p.x, p.y, p.z); this.nrm.push(n.x, n.y, n.z); this.tan.push(t.x, t.y, t.z, tw);
    this.uv0.push(u, v); this.uv1.push(lu, lv);
  }
  private face(a: number, b: number, c: number, mat: number, flag: number) {
    this.idx.push(a, b, c); this.triMat.push(mat); this.triZone.push(this.zone); this.triFlag.push(flag);
  }
  private flag(o: Opt) { return (o.collide === false ? 0 : 1) | (o.occlude === false ? 0 : 2); }
  private chartSize(l: number, d: number) { return Math.max(2, Math.min(200, Math.ceil(l * d) + 1)); }

  /** Quad seen with corners counter-clockwise: p0 -> p1 is the texture U axis, p0 -> p3 is V. */
  quad(p0: V3, p1: V3, p2: V3, p3: V3, o: Opt = {}) {
    p0 = this.w(p0); p1 = this.w(p1); p2 = this.w(p2); p3 = this.w(p3);
    const mat = o.mat ?? 0, tile = MATS[mat].tile / (o.uvScale ?? 1);
    const fn = cross(sub(p2, p0), sub(p3, p1)).norm();
    const n = o.n ? o.n.map((k) => this.q.rot(k)) : [fn, fn, fn, fn];
    const lu = Math.max(p0.dist(p1), p3.dist(p2)), lv = Math.max(p0.dist(p3), p1.dist(p2));
    if (lu < 1e-4 || lv < 1e-4) return;
    const t = sub(p1, p0).add(sub(p2, p3)).norm(), bt = sub(p3, p0).add(sub(p2, p1)).norm();
    const tw = cross(fn, t).dot(bt) > 0 ? 1 : -1;
    const d = o.dens ?? this.density, cw = this.chartSize(lu, d), ch = this.chartSize(lv, d);
    const base = this.pos.length / 3;
    const [ou, ov] = o.uvOff ?? [0, 0];
    let uv = [ou, ov, ou + lu / tile, ov, ou + lu / tile, ov + lv / tile, ou, ov + lv / tile];
    if (o.sign !== undefined) { const r = SIGN_ROWS, a = 1 - (o.sign + 1) / r, b = 1 - o.sign / r; uv = [0, a, 1, a, 1, b, 0, b]; }
    const P = [p0, p1, p2, p3], L = [0.5, 0.5, cw - 0.5, 0.5, cw - 0.5, ch - 0.5, 0.5, ch - 0.5];
    for (let i = 0; i < 4; i++) {
      const tt = t.clone().addS(n[i], -t.dot(n[i])).norm();
      this.vert(P[i], n[i], tt, tw, uv[i * 2], uv[i * 2 + 1], L[i * 2], L[i * 2 + 1]);
    }
    const f = this.flag(o), ft = this.triMat.length;
    // split along the shorter diagonal
    if (p0.dist(p2) <= p1.dist(p3)) { this.face(base, base + 1, base + 2, mat, f); this.face(base, base + 2, base + 3, mat, f); } else { this.face(base, base + 1, base + 3, mat, f); this.face(base + 1, base + 2, base + 3, mat, f); }
    this.charts.push({ w: cw, h: ch, x: 0, y: 0, vtx: base, n: 4, tris: [ft, ft + 1], zone: this.zone });
    if (o.light !== false && MATS[mat].emit) {
      const c = scale(add(add(p0, p1), add(p2, p3)), 0.25);
      this.lights.push({ kind: 'rect', c, u: scale(sub(p1, p0), 0.5), v: scale(sub(p3, p0), 0.5), n: fn, col: MATS[mat].emit! });
    }
  }

  /** Flat polygon given as triangles in a local 2D frame (origin o, axes u, v). */
  flat(o: V3, u: V3, v: V3, pts: [number, number][], tris: number[], opt: Opt = {}) {
    const mat = opt.mat ?? 0, tile = MATS[mat].tile / (opt.uvScale ?? 1), d = opt.dens ?? this.density;
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of pts) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const cw = this.chartSize(x1 - x0, d), ch = this.chartSize(y1 - y0, d);
    const n = this.q.rot(cross(u, v).norm()), t = this.q.rot(u);
    const base = this.pos.length / 3;
    for (const [x, y] of pts) {
      const p = this.w(add(o, add(scale(u, x), scale(v, y))));
      this.vert(p, n, t, 1, x / tile, y / tile, 0.5 + ((x - x0) / (x1 - x0)) * (cw - 1), 0.5 + ((y - y0) / (y1 - y0)) * (ch - 1));
    }
    const f = this.flag(opt), ft: number[] = [];
    for (let i = 0; i < tris.length; i += 3) { ft.push(this.triMat.length); this.face(base + tris[i], base + tris[i + 1], base + tris[i + 2], mat, f); }
    this.charts.push({ w: cw, h: ch, x: 0, y: 0, vtx: base, n: pts.length, tris: ft, zone: this.zone });
  }

  /** Convex polygon (counter-clockwise in the u, v frame). */
  poly(o: V3, u: V3, v: V3, pts: [number, number][], opt: Opt = {}) {
    const tris: number[] = [];
    for (let i = 1; i < pts.length - 1; i++) tris.push(0, i, i + 1);
    this.flat(o, u, v, pts, tris, opt);
  }

  /** Rectangle w x h with an optional octagonal opening. */
  wall(o: V3, u: V3, v: V3, w: number, h: number, hole: { u: number; v: number; hw: number; hh: number; c: number } | null, opt: Opt = {}) {
    if (!hole) { this.flat(o, u, v, [[0, 0], [w, 0], [w, h], [0, h]], [0, 1, 2, 0, 2, 3], opt); return; }
    const xs = [0, hole.u - hole.hw, hole.u + hole.hw, w], ys = [0, hole.v - hole.hh, hole.v + hole.hh, h];
    const pts: [number, number][] = [], tris: number[] = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) pts.push([xs[i], ys[j]]);
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) if (i !== 1 || j !== 1) { const a = j * 4 + i; tris.push(a, a + 1, a + 5, a, a + 5, a + 4); }
    const c = hole.c, [, x0, x1] = xs, [, y0, y1] = ys;
    const k = pts.length;
    pts.push([x0 + c, y0], [x0, y0 + c], [x1, y0 + c], [x1 - c, y0], [x1 - c, y1], [x1, y1 - c], [x0, y1 - c], [x0 + c, y1]);
    tris.push(5, k, k + 1, 6, k + 2, k + 3, 10, k + 4, k + 5, 9, k + 6, k + 7);
    this.flat(o, u, v, pts, tris, opt);
  }

  /** Box centred at c with half sizes h. faces: subset of 'xXyYzZ' (lower case = negative side). */
  box(c: V3, h: V3, mat: number, o: Opt & { faces?: string; q?: Quat; top?: number } = {}) {
    const f = o.faces ?? 'xXyYzZ';
    this.push(c, o.q);
    const { x, y, z } = h, k = { ...o, mat }, kt = { ...o, mat: o.top ?? mat };
    if (f.includes('Z')) this.quad(v3(-x, -y, z), v3(x, -y, z), v3(x, y, z), v3(-x, y, z), k);
    if (f.includes('z')) this.quad(v3(x, -y, -z), v3(-x, -y, -z), v3(-x, y, -z), v3(x, y, -z), k);
    if (f.includes('X')) this.quad(v3(x, -y, z), v3(x, -y, -z), v3(x, y, -z), v3(x, y, z), k);
    if (f.includes('x')) this.quad(v3(-x, -y, -z), v3(-x, -y, z), v3(-x, y, z), v3(-x, y, -z), k);
    if (f.includes('Y')) this.quad(v3(-x, y, z), v3(x, y, z), v3(x, y, -z), v3(-x, y, -z), kt);
    if (f.includes('y')) this.quad(v3(-x, -y, -z), v3(x, -y, -z), v3(x, -y, z), v3(-x, -y, z), k);
    this.pop();
  }

  /** Surface of revolution around local Y. prof = [radius, y][], listed bottom to top for an outward surface. */
  lathe(c: V3, prof: [number, number][], seg: number, mats: number | number[], o: Opt & { flat?: boolean; a0?: number; a1?: number } = {}) {
    this.push(c);
    const a0 = o.a0 ?? 0, a1 = o.a1 ?? Math.PI * 2;
    for (let j = 0; j < prof.length - 1; j++) {
      const [r0, y0] = prof[j], [r1, y1] = prof[j + 1];
      const mat = Array.isArray(mats) ? mats[j] : mats;
      const l = Math.hypot(r1 - r0, y1 - y0) || 1, nr = (y1 - y0) / l, ny = -(r1 - r0) / l;
      for (let i = 0; i < seg; i++) {
        const A = a0 + ((a1 - a0) * i) / seg, B = a0 + ((a1 - a0) * (i + 1)) / seg;
        const p = (r: number, y: number, a: number) => v3(r * Math.sin(a), y, r * Math.cos(a));
        const n = (a: number) => v3(nr * Math.sin(a), ny, nr * Math.cos(a));
        const uo: [number, number] = [(A * Math.max(r0, r1)) / MATS[mat].tile, 0];
        const nn = o.flat ? undefined : ([n(A), n(B), n(B), n(A)] as [V3, V3, V3, V3]);
        this.quad(p(r0, y0, A), p(r0, y0, B), p(r1, y1, B), p(r1, y1, A), { ...o, mat, n: nn, uvOff: uo });
      }
    }
    this.pop();
  }

  /** Straight cylinder between two points. */
  cyl(a: V3, b: V3, r: number, seg: number, mat: number, o: Opt = {}) {
    const d = sub(b, a), l = d.len();
    const y = scale(d, 1 / l), x = Math.abs(y.y) > 0.9 ? cross(y, v3(0, 0, 1)).norm() : cross(y, v3(0, 1, 0)).norm(), z = cross(x, y);
    this.push(a, Quat.basis(x, y, z));
    this.lathe(v3(), [[r, 0], [r, l]], seg, mat, o);
    this.pop();
  }

  /** Raised frame around an octagonal opening. axis = direction the frame sticks out. */
  frame(c: V3, axis: V3, hw: number, hh: number, ch: number, t: number, depth: number, mat: number, up = v3(0, 1, 0)) {
    const q = Quat.look(scale(axis, -1), up);
    this.push(c, q);
    const a = oct(hw, hh, ch), b = oct(hw + t, hh + t, ch + t * 0.41);
    for (let i = 0; i < 8; i++) {
      const j = (i + 1) % 8;
      const A = a[i], B = a[j], C = b[j], D = b[i];
      this.quad(v3(D[0], D[1], depth), v3(C[0], C[1], depth), v3(B[0], B[1], depth), v3(A[0], A[1], depth), { mat });
      this.quad(v3(D[0], D[1], 0), v3(C[0], C[1], 0), v3(C[0], C[1], depth), v3(D[0], D[1], depth), { mat });
      this.quad(v3(B[0], B[1], 0), v3(A[0], A[1], 0), v3(A[0], A[1], depth), v3(B[0], B[1], depth), { mat });
    }
    this.pop();
  }

  sign(c: V3, axis: V3, w: number, h: number, row: number, border = M.brass) {
    const q = Quat.look(scale(axis, -1));
    this.push(c, q);
    this.quad(v3(-w / 2, -h / 2, 0.12), v3(w / 2, -h / 2, 0.12), v3(w / 2, h / 2, 0.12), v3(-w / 2, h / 2, 0.12), { mat: M.sign, sign: row, collide: false, occlude: false });
    this.box(v3(0, 0, 0), v3(w / 2 + 0.12, h / 2 + 0.12, 0.1), border, { faces: 'xXyYZ', collide: false, occlude: false });
    this.pop();
  }

  /** Assigns atlas positions and converts lightmap coordinates to 0..1. */
  pack() {
    const order = this.charts.map((_, i) => i).sort((a, b) => this.charts[b].h - this.charts[a].h || this.charts[b].w - this.charts[a].w || a - b);
    let x = 0, y = 0, row = 0;
    for (const i of order) {
      const c = this.charts[i];
      if (x + c.w > this.atlasW) { x = 0; y += row; row = 0; }
      c.x = x; c.y = y; x += c.w; row = Math.max(row, c.h);
    }
    this.atlasH = Math.ceil((y + row) / 4) * 4;
    for (const c of this.charts) for (let i = 0; i < c.n; i++) {
      const k = (c.vtx + i) * 2;
      this.uv1[k] = (this.uv1[k] + c.x) / this.atlasW; this.uv1[k + 1] = (this.uv1[k + 1] + c.y) / this.atlasH;
    }
  }

  /** Cheap fingerprint so stale light data is noticed. */
  hash() {
    let h = 2166136261;
    const f = (n: number) => { h = Math.imul(h ^ Math.round(n * 512), 16777619); };
    for (const p of this.pos) f(p);
    // by name, because numbers of own surfaces depend on the order in which chapters are loaded
    const names = MATS.map((m) => { let k = 7; for (let i = 0; i < m.name.length; i++) k = (k * 31 + m.name.charCodeAt(i)) % 65521; return k; });
    for (const p of this.triMat) f(names[p]);
    f(this.atlasW); f(this.atlasH);
    return h >>> 0;
  }
}

/** Octagon with chamfer c, counter-clockwise, starting at the bottom left corner of the floor. */
export function oct(hw: number, hh: number, c: number): [number, number][] {
  return [[-hw + c, -hh], [hw - c, -hh], [hw, -hh + c], [hw, hh - c], [hw - c, hh], [-hw + c, hh], [-hw, hh - c], [-hw, -hh + c]];
}

/** Smooth curve through points, resampled to an even step. */
export class Path {
  pts: V3[] = []; tan: V3[] = []; s: number[] = [];
  len = 0;
  constructor(ctrl: V3[], startDir: V3, endDir: V3, step: number) {
    const n = ctrl.length;
    const T = ctrl.map((p, i) => {
      if (i === 0) return scale(startDir, ctrl[1].dist(p));
      if (i === n - 1) return scale(endDir, ctrl[n - 2].dist(p));
      const a = ctrl[i - 1], b = ctrl[i + 1];
      return scale(sub(b, a).norm(), (p.dist(a) + p.dist(b)) / 2);
    });
    const raw: V3[] = [];
    for (let i = 0; i < n - 1; i++) {
      const p0 = ctrl[i], p1 = ctrl[i + 1], l = p0.dist(p1), m0 = T[i].clone().norm().mul(l), m1 = T[i + 1].clone().norm().mul(l);
      const N = Math.ceil(l * 4);
      for (let k = 0; k < N; k++) {
        const t = k / N, t2 = t * t, t3 = t2 * t;
        raw.push(scale(p0, 2 * t3 - 3 * t2 + 1).addS(m0, t3 - 2 * t2 + t).addS(p1, -2 * t3 + 3 * t2).addS(m1, t3 - t2));
      }
    }
    raw.push(ctrl[n - 1].clone());
    const cum = [0];
    for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + raw[i].dist(raw[i - 1]));
    this.len = cum[cum.length - 1];
    const N = Math.max(1, Math.round(this.len / step));
    let j = 0;
    for (let i = 0; i <= N; i++) {
      const s = (this.len * i) / N;
      while (j < raw.length - 2 && cum[j + 1] < s) j++;
      const t = (s - cum[j]) / (cum[j + 1] - cum[j] || 1);
      this.pts.push(mix3(raw[j], raw[j + 1], t)); this.s.push(s);
    }
    for (let i = 0; i <= N; i++) {
      this.tan.push(i === 0 ? startDir.clone().norm() : i === N ? endDir.clone().norm() : sub(this.pts[i + 1], this.pts[i - 1]).norm());
    }
  }
  at(s: number) {
    const f = Math.max(0, Math.min(this.pts.length - 1.0001, (s / this.len) * (this.pts.length - 1))), i = Math.floor(f);
    return { p: mix3(this.pts[i], this.pts[i + 1], f - i), t: mix3(this.tan[i], this.tan[i + 1], f - i).norm() };
  }
  /** Closest sample to p: arc length and distance. */
  closest(p: V3) {
    let bi = 0, bd = 1e9;
    for (let i = 0; i < this.pts.length; i++) { const d = this.pts[i].dist(p); if (d < bd) { bd = d; bi = i; } }
    return { s: this.s[bi], d: bd, t: this.tan[bi], i: bi };
  }
}

export interface TunnelStyle {
  hw: number; hh: number; c: number;
  floor: number; low: number; side: number; high: number; ceil: number;
  /** light strips on the upper chamfers: material and on/off pattern in segments */
  strip?: { mat: number; every: number; on: number; phase?: number };
  floorStrip?: { mat: number; every: number; on: number };
  rib?: { mat: number; every: number; depth: number; width: number };
  pipes?: { a: number; b: number; r: number; mat: number }[];
}

/** Sweeps an octagonal tunnel along a path. The profile starts and ends exactly on the portal planes. */
export function tunnel(b: LevelBuilder, path: Path, st: TunnelStyle) {
  const prof = oct(st.hw, st.hh, st.c), N = path.pts.length;
  const fr = path.pts.map((p, i) => {
    const t = path.tan[i], r = cross(t, v3(0, 1, 0)).norm(), u = cross(r, t);
    return { p, r, u, t };
  });
  const pt = (i: number, x: number, y: number) => fr[i].p.clone().addS(fr[i].r, x).addS(fr[i].u, y);
  const mats = [st.floor, st.low, st.side, st.high, st.ceil, st.high, st.side, st.low];
  const nl = prof.map((a, k) => { const e = prof[(k + 1) % 8]; const l = Math.hypot(e[0] - a[0], e[1] - a[1]); return [-(e[1] - a[1]) / l, (e[0] - a[0]) / l]; });
  let peri = 0;
  for (let k = 0; k < 8; k++) {
    const A = prof[k], B = prof[(k + 1) % 8], len = Math.hypot(B[0] - A[0], B[1] - A[1]);
    for (let i = 0; i < N - 1; i++) {
      const n = (j: number) => scale(fr[j].r, nl[k][0]).addS(fr[j].u, nl[k][1]);
      const nn: [V3, V3, V3, V3] = [n(i), n(i), n(i + 1), n(i + 1)];
      const seg = (t0: number, t1: number, mat: number) => {
        const x0 = A[0] + (B[0] - A[0]) * t0, y0 = A[1] + (B[1] - A[1]) * t0, x1 = A[0] + (B[0] - A[0]) * t1, y1 = A[1] + (B[1] - A[1]) * t1;
        const tl = MATS[mat].tile;
        b.quad(pt(i, x0, y0), pt(i, x1, y1), pt(i + 1, x1, y1), pt(i + 1, x0, y0), { mat, n: nn, uvOff: [(peri + len * t0) / tl, path.s[i] / tl] });
      };
      const isHigh = k === 3 || k === 5, sp = st.strip;
      if (isHigh && sp && (i + (sp.phase ?? 0)) % sp.every < sp.on) { seg(0, 0.32, mats[k]); seg(0.32, 0.68, sp.mat); seg(0.68, 1, mats[k]); }
      else if ((k === 1 || k === 7) && st.floorStrip && i % st.floorStrip.every < st.floorStrip.on) { seg(0, 0.4, mats[k]); seg(0.4, 0.6, st.floorStrip.mat); seg(0.6, 1, mats[k]); }
      else seg(0, 1, mats[k]);
    }
    peri += len;
  }
  if (st.rib) {
    const R = st.rib, inn = oct(st.hw - R.depth, st.hh - R.depth, st.c - R.depth * 0.3);
    for (let i = R.every; i < N - 1; i += R.every) {
      const f = fr[i], hw = R.width / 2;
      const P = (q: [number, number], z: number) => f.p.clone().addS(f.r, q[0]).addS(f.u, q[1]).addS(f.t, z);
      for (let k = 0; k < 8; k++) {
        const j = (k + 1) % 8, A = prof[k], B = prof[j], C = inn[j], D = inn[k];
        const m = { mat: R.mat };
        b.quad(P(D, -hw), P(C, -hw), P(C, hw), P(D, hw), m);
        b.quad(P(A, -hw), P(B, -hw), P(C, -hw), P(D, -hw), m);
        b.quad(P(B, hw), P(A, hw), P(D, hw), P(C, hw), m);
      }
    }
  }
  for (const pi of st.pipes ?? []) {
    for (let i = 0; i < N - 1; i += 2) {
      const j = Math.min(N - 1, i + 2);
      for (let k = 0; k < 6; k++) {
        const a0 = (k / 6) * Math.PI * 2, a1 = ((k + 1) / 6) * Math.PI * 2;
        const P = (q: number, a: number) => pt(q, pi.a + Math.cos(a) * pi.r, pi.b + Math.sin(a) * pi.r);
        const nq = (q: number, a: number) => scale(fr[q].r, Math.cos(a)).addS(fr[q].u, Math.sin(a));
        b.quad(P(i, a1), P(i, a0), P(j, a0), P(j, a1), { mat: pi.mat, collide: false, dens: 1, n: [nq(i, a1), nq(i, a0), nq(j, a0), nq(j, a1)] });
      }
    }
  }
}
