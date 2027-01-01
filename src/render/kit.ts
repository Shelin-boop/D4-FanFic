import * as pc from 'playcanvas';
import { Quat, V3, cross, scale, sub, v3 } from '../core/math';
import { shade } from './shade';

/** paint: hull with panel lines. enamel: smooth paint. cloth: felt and canvas. hide: leather and wood. */
export type Part = 'paint' | 'enamel' | 'cloth' | 'hide' | 'metal' | 'glow' | 'glass' | 'ice' | 'foam';
/** how fine the pattern is compared to paint */ const FINE: Partial<Record<Part, number>> = { cloth: 2.6, hide: 1.6 };
type Buf = { pos: number[]; nrm: number[]; uv: number[]; col: number[]; idx: number[] };
export type Rgb = [number, number, number];
const buf = (): Buf => ({ pos: [], nrm: [], uv: [], col: [], idx: [] });

/** Builds ship, machine and prop meshes from a few primitives with vertex colours. */
export class Kit {
  bufs: Partial<Record<Part, Buf>> = {};
  part: Part = 'paint'; c: Rgb = [1, 1, 1];
  private o = v3(); private q = new Quat(); private s = v3(1, 1, 1); private st: [V3, Quat, V3][] = [];
  uvs = 0.32;

  use(part: Part, c: Rgb) { this.part = part; this.c = c; return this; }
  push(o: V3, q = new Quat(), s = v3(1, 1, 1)) {
    this.st.push([this.o, this.q, this.s]);
    this.o = this.pt(o); this.q = this.q.clone().mul(q); this.s = v3(this.s.x * s.x, this.s.y * s.y, this.s.z * s.z); return this;
  }
  pop() { [this.o, this.q, this.s] = this.st.pop()!; return this; }
  at(o: V3, q: Quat | undefined, f: () => void, s = v3(1, 1, 1)) { this.push(o, q, s); f(); return this.pop(); }
  private pt(p: V3) { return this.q.rot(v3(p.x * this.s.x, p.y * this.s.y, p.z * this.s.z)).add(this.o); }
  private get b() { return (this.bufs[this.part] ??= buf()); }

  tri(a: V3, b: V3, c: V3, na?: V3, nb?: V3, nc?: V3) {
    const B = this.b, P = [this.pt(a), this.pt(b), this.pt(c)], fn = cross(sub(P[1], P[0]), sub(P[2], P[0])).norm();
    const ns = [na, nb, nc].map((n) => (n ? this.q.rot(v3(n.x / this.s.x, n.y / this.s.y, n.z / this.s.z)).norm() : fn));
    const ax = Math.abs(fn.x), ay = Math.abs(fn.y), az = Math.abs(fn.z), fine = FINE[this.part] ?? 1;
    for (let i = 0; i < 3; i++) {
      const p = P[i]; B.idx.push(B.pos.length / 3); B.pos.push(p.x, p.y, p.z); B.nrm.push(ns[i].x, ns[i].y, ns[i].z);
      const [u, v] = ax > ay && ax > az ? [p.z, p.y] : ay > az ? [p.x, p.z] : [p.x, p.y]; B.uv.push(u * this.uvs * fine, v * this.uvs * fine);
      for (let q = 0; q < 3; q++) B.col.push(Math.min(255, this.c[q] * 255)); B.col.push(255);
    }
  }
  quad(a: V3, b: V3, c: V3, d: V3, n?: [V3, V3, V3, V3]) { this.tri(a, b, c, n?.[0], n?.[1], n?.[2]); this.tri(a, c, d, n?.[0], n?.[2], n?.[3]); }

  /** Box with bevelled edges. */
  box(c: V3, h: V3, bev = 0.04, q?: Quat) {
    this.push(c, q); const { x, y, z } = h, b = Math.min(bev, x * 0.9, y * 0.9, z * 0.9);
    const f = (n: V3, u: V3, v: V3, hn: number, hu: number, hv: number) => {
      const P = (a: number, e: number, d: number) => scale(n, d).addS(u, a).addS(v, e);
      this.quad(P(-hu + b, -hv + b, hn), P(hu - b, -hv + b, hn), P(hu - b, hv - b, hn), P(-hu + b, hv - b, hn));
      if (b > 0.001) { this.quad(P(hu - b, -hv + b, hn), P(hu, -hv + b, hn - b), P(hu, hv - b, hn - b), P(hu - b, hv - b, hn)); this.tri(P(hu - b, hv - b, hn), P(hu, hv - b, hn - b), P(hu - b, hv, hn - b)); this.tri(P(hu, -hv + b, hn - b), P(hu - b, -hv + b, hn), P(hu - b, -hv, hn - b)); }
    };
    const X = v3(1, 0, 0), Y = v3(0, 1, 0), Zz = v3(0, 0, 1), m = (a: V3) => scale(a, -1);
    f(Zz, X, Y, z, x, y); f(m(Zz), m(X), Y, z, x, y); f(X, m(Zz), Y, x, z, y); f(m(X), Zz, Y, x, z, y); f(Y, X, m(Zz), y, x, z); f(m(Y), X, Zz, y, x, z);
    if (b > 0.001) for (const s of [1, -1]) for (const w of [1, -1]) { // horizontal edges not covered above
      const a = v3(-x + b, s * (y - b), w * z), e = v3(x - b, s * (y - b), w * z), g = v3(x - b, s * y, w * (z - b)), i = v3(-x + b, s * y, w * (z - b)); if (s * w > 0) this.quad(a, e, g, i); else this.quad(e, a, i, g);
    }
    if (b > 0.001) for (const s of [1, -1]) for (const w of [1, -1]) { const a = v3(w * x, s * (y - b), z - b), e = v3(w * x, s * (y - b), -z + b), g = v3(w * (x - b), s * y, -z + b), i = v3(w * (x - b), s * y, z - b); if (s * w > 0) this.quad(a, e, g, i); else this.quad(e, a, i, g); }
    this.pop(); return this;
  }
  /** Surface of revolution around local Y, bottom to top. */
  lathe(prof: [number, number][], seg = 20, a0 = 0, a1 = Math.PI * 2, smooth = true) {
    const nr: V3[] = prof.map((_, j) => { const a = prof[Math.max(0, j - 1)], b = prof[Math.min(prof.length - 1, j + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return v3((b[1] - a[1]) / l, -(b[0] - a[0]) / l, 0); });
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) {
      const A = a0 + ((a1 - a0) * i) / seg, B = a0 + ((a1 - a0) * (i + 1)) / seg, P = (k: number, a: number) => v3(prof[k][0] * Math.sin(a), prof[k][1], prof[k][0] * Math.cos(a));
      const l = Math.hypot(prof[j + 1][0] - prof[j][0], prof[j + 1][1] - prof[j][1]) || 1, fr = (prof[j + 1][1] - prof[j][1]) / l, fy = -(prof[j + 1][0] - prof[j][0]) / l;
      const N = (k: number, a: number) => { const n = nr[k], hard = !smooth || n.x * fr + n.y * fy < 0.8; return v3((hard ? fr : n.x) * Math.sin(a), hard ? fy : n.y, (hard ? fr : n.x) * Math.cos(a)); };
      this.quad(P(j, A), P(j, B), P(j + 1, B), P(j + 1, A), [N(j, A), N(j, B), N(j + 1, B), N(j + 1, A)]);
    }
    return this;
  }
  cyl(a: V3, b: V3, r0: number, r1 = r0, seg = 14, caps = true) {
    const y = sub(b, a), l = y.len(); y.mul(1 / l); const x = (Math.abs(y.y) > 0.9 ? cross(y, v3(0, 0, 1)) : cross(y, v3(0, 1, 0))).norm(), z = cross(x, y);
    this.push(a, Quat.basis(x, y, z)); this.lathe(caps ? [[0.0001, 0], [r0, 0], [r1, l], [0.0001, l]] : [[r0, 0], [r1, l]], seg); return this.pop();
  }
  ball(c: V3, r: V3, seg = 18, rows = 10, y0 = -1, y1 = 1) {
    const p: [number, number][] = []; for (let i = 0; i <= rows; i++) { const y = y0 + ((y1 - y0) * i) / rows, a = Math.asin(y); p.push([Math.max(1e-4, Math.cos(a)), y]); }
    // even angular steps look rounder than even heights
    const q: [number, number][] = []; const A = Math.asin(y0), B = Math.asin(y1); for (let i = 0; i <= rows; i++) { const a = A + ((B - A) * i) / rows; q.push([Math.max(1e-4, Math.cos(a)), Math.sin(a)]); }
    this.push(c, undefined, r); this.lathe(q, seg); return this.pop();
  }
  /** Ring around local Y; colour may change per segment. */
  torus(R: number, r: number, seg = 48, tube = 14, col?: (t: number) => Rgb, a0 = 0, a1 = Math.PI * 2) {
    const c0 = this.c;
    for (let i = 0; i < seg; i++) {
      if (col) this.c = col((i + 0.5) / seg);
      const A = a0 + ((a1 - a0) * i) / seg, B = a0 + ((a1 - a0) * (i + 1)) / seg;
      for (let j = 0; j < tube; j++) {
        const s = (j / tube) * Math.PI * 2, t = ((j + 1) / tube) * Math.PI * 2;
        const P = (a: number, e: number) => v3((R + r * Math.cos(e)) * Math.sin(a), r * Math.sin(e), (R + r * Math.cos(e)) * Math.cos(a)), N = (a: number, e: number) => v3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a));
        this.quad(P(A, s), P(B, s), P(B, t), P(A, t), [N(A, s), N(B, s), N(B, t), N(A, t)]);
      }
    }
    this.c = c0; return this;
  }
  /** Extruded outline in the XY plane, counter-clockwise, thickness 2h along Z. */
  plate(pts: [number, number][], h: number) {
    for (let i = 1; i < pts.length - 1; i++) { const [a, b, c] = [pts[0], pts[i], pts[i + 1]]; this.tri(v3(a[0], a[1], h), v3(b[0], b[1], h), v3(c[0], c[1], h)); this.tri(v3(a[0], a[1], -h), v3(c[0], c[1], -h), v3(b[0], b[1], -h)); }
    for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; this.quad(v3(a[0], a[1], -h), v3(b[0], b[1], -h), v3(b[0], b[1], h), v3(a[0], a[1], h)); }
    return this;
  }

  private shaded = false; /** 0..1, how much corners and gaps are darkened */ dark = 0.72;
  meshes(device: pc.GraphicsDevice, dark = this.dark) {
    if (dark && !this.shaded) { this.shaded = true; shade(Object.entries(this.bufs).map(([p, b]) => ({ b: b as Buf, solid: p !== 'glow' && p !== 'glass' })), dark); }
    const out: { part: Part; mesh: pc.Mesh }[] = [];
    for (const [part, b] of Object.entries(this.bufs) as [Part, Buf][]) {
      const m = new pc.Mesh(device); m.setPositions(b.pos); m.setNormals(b.nrm); m.setUvs(0, b.uv); m.setColors32(b.col); m.setIndices(b.idx);
      m.setVertexStream(pc.SEMANTIC_TANGENT, pc.calculateTangents(b.pos, b.nrm, b.uv, b.idx), 4); m.update(pc.PRIMITIVE_TRIANGLES); out.push({ part, mesh: m });
    }
    return out;
  }
}
