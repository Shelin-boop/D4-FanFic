import { Bvh } from '../core/bvh';
import { Obb, V3, v3 } from '../core/math';
import type { LevelDef } from './types';

/** Navigation graph through free 3D space. Also used as the positions of the baked light probes. */
export class Nav {
  p: V3[] = []; clear: number[] = []; zone: number[] = [];
  /** neighbours as flat triples: node, cost, door index (-1 = free) */
  adj: number[][] = [];
  private grid = new Map<string, number[]>();
  private g: Float32Array; private from: Int32Array; private mark: Int32Array; private closed: Int32Array; private run = 0;
  private heap: number[] = []; private f: Float32Array;

  constructor(level: LevelDef, bvh: Bvh, triZone: ArrayLike<number>) {
    const S = 4, MINC = 2.1;
    const key = (x: number, y: number, z: number) => x + ',' + y + ',' + z;
    const seen = new Map<string, number>();
    const addNode = (p: V3, c: number) => { this.p.push(p); this.clear.push(c); this.zone.push(0); this.adj.push([]); return this.p.length - 1; };
    // 1. explicit centre-line nodes in tunnels
    for (const path of level.navPaths) {
      const n = Math.max(2, Math.round(path.len / 4));
      for (let i = 0; i <= n; i++) { const q = path.at((path.len * i) / n).p; const c = bvh.clearance(q, 8); if (c > 1.8) addNode(q, c); }
    }
    // 2. flood fill of a regular grid from seeds known to be inside
    const open: [number, number, number][] = [];
    for (const s of level.navSeeds) {
      const i = Math.round(s.x / S), j = Math.round(s.y / S), k = Math.round(s.z / S);
      const q = v3(i * S, j * S, k * S);
      if (seen.has(key(i, j, k)) || !bvh.clear(s, q)) continue;
      const c = bvh.clearance(q, 8);
      seen.set(key(i, j, k), c >= MINC ? addNode(q, c) : -1);
      open.push([i, j, k]);
    }
    const D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    while (open.length) {
      const [i, j, k] = open.pop()!;
      const a = v3(i * S, j * S, k * S);
      for (const [dx, dy, dz] of D) {
        const kk = key(i + dx, j + dy, k + dz);
        if (seen.has(kk)) continue;
        const q = v3((i + dx) * S, (j + dy) * S, (k + dz) * S);
        if (!bvh.clear(a, q)) continue;
        const c = bvh.clearance(q, 8);
        if (c < 0.7) continue;
        // safety net: from inside, walls are seen from the front
        let bad = 0;
        for (const [rx, ry, rz] of D) if (!bvh.ray(q.x, q.y, q.z, rx, ry, rz, 400) || bvh.hitBack) bad++;
        if (bad > 2) { seen.set(kk, -1); continue; }
        seen.set(kk, c >= MINC ? addNode(q, c) : -1);
        open.push([i + dx, j + dy, k + dz]);
      }
    }
    for (let i = 0; i < this.p.length; i++) {
      const q = this.p[i], k = this.cell(q);
      let l = this.grid.get(k); if (!l) this.grid.set(k, (l = [])); l.push(i);
      // zone of the closest wall
      let bd = 1e9, bt = 0; bvh.near(q.x, q.y, q.z, this.clear[i] + 0.5, (t, _x, _y, _z, d) => { if (d < bd) { bd = d; bt = t; } });
      this.zone[i] = triZone[bt];
      if (bd > 1e8) { /* a ray straight through a seam of the floor hits nothing */ if (!bvh.ray(q.x, q.y, q.z, 0, -1, 0, 200)) bvh.ray(q.x + 0.13, q.y, q.z + 0.07, 0, -1, 0, 200); this.zone[i] = triZone[Math.max(0, bvh.hitTri)]; }
    }
    // 3. edges
    const doors = (level.doors ?? []).map((d) => new Obb(d.c, v3(d.hw, d.hh, 0.6), d.q));
    const mid = v3(), dir = v3();
    for (let i = 0; i < this.p.length; i++) {
      this.around(this.p[i], 7.3, (j, d2) => {
        if (j <= i) return;
        const a = this.p[i], c = this.p[j], l = Math.sqrt(d2);
        if (!bvh.clear(a, c)) return;
        mid.copy(a).lerp(c, 0.5);
        if (bvh.clearance(mid, 2) < 1.6) return;
        dir.copy(c).sub(a).mul(1 / l);
        let door = -1;
        for (let k = 0; k < doors.length; k++) if (doors[k].ray(a, dir, l) < Infinity) door = k;
        this.adj[i].push(j, l, door); this.adj[j].push(i, l, door);
      });
    }
    const n = this.p.length;
    this.g = new Float32Array(n); this.f = new Float32Array(n); this.from = new Int32Array(n); this.mark = new Int32Array(n); this.closed = new Int32Array(n);
  }

  private cell(p: V3) { return Math.floor(p.x / 8) + ',' + Math.floor(p.y / 8) + ',' + Math.floor(p.z / 8); }

  around(p: V3, r: number, cb: (i: number, d2: number) => void) {
    const x0 = Math.floor((p.x - r) / 8), x1 = Math.floor((p.x + r) / 8), y0 = Math.floor((p.y - r) / 8), y1 = Math.floor((p.y + r) / 8), z0 = Math.floor((p.z - r) / 8), z1 = Math.floor((p.z + r) / 8);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const l = this.grid.get(x + ',' + y + ',' + z);
      if (l) for (const i of l) { const q = this.p[i], d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2; if (d <= r * r) cb(i, d); }
    }
  }

  /** Closest node, preferring ones in direct sight. */
  nearest(p: V3, bvh?: Bvh) {
    let best = -1, bd = 1e9;
    for (const r of [5, 10, 24]) {
      const c: [number, number][] = [];
      this.around(p, r, (i, d) => { c.push([d, i]); });
      c.sort((a, b) => a[0] - b[0]);
      for (const [d, i] of c.slice(0, 12)) if (!bvh || bvh.clear(p, this.p[i])) return i;
      if (c.length && c[0][0] < bd) { bd = c[0][0]; best = c[0][1]; }
    }
    return best;
  }

  /** A* search. cost(node) adds a penalty, pass(door) tells if a door can be used. Returns node indices or null. */
  path(a: number, b: number, need: number, pass: (door: number) => boolean, cost?: (n: number) => number, limit = Math.max(4000, this.p.length)): number[] | null {
    if (a < 0 || b < 0) return null;
    const run = ++this.run, { g, f, from, mark, closed, heap, p } = this, goal = p[b];
    heap.length = 0;
    g[a] = 0; f[a] = p[a].dist(goal); from[a] = -1; mark[a] = run;
    push(heap, f, a);
    let steps = 0;
    while (heap.length) {
      const n = pop(heap, f);
      if (closed[n] === run) continue;
      closed[n] = run;
      if (n === b) { const out = []; for (let k = b; k >= 0; k = from[k]) out.push(k); return out.reverse(); }
      if (++steps > limit) return null;
      const ad = this.adj[n];
      for (let i = 0; i < ad.length; i += 3) {
        const m = ad[i], d = ad[i + 2];
        if (closed[m] === run || (d >= 0 && !pass(d)) || (this.clear[m] < need && m !== b)) continue;
        const ng = g[n] + ad[i + 1] + (cost ? cost(m) : 0);
        if (mark[m] !== run || ng < g[m]) { mark[m] = run; g[m] = ng; f[m] = ng + p[m].dist(goal); from[m] = n; push(heap, f, m); }
      }
    }
    return null;
  }

  /** True if every node can be reached from node 0 when all doors are open. */
  components() {
    const c = new Int32Array(this.p.length).fill(-1); let k = 0;
    const sizes: number[] = [];
    for (let i = 0; i < c.length; i++) {
      if (c[i] >= 0) continue;
      const st = [i]; c[i] = k; let n = 0;
      while (st.length) { const a = st.pop()!; n++; const ad = this.adj[a]; for (let j = 0; j < ad.length; j += 3) if (c[ad[j]] < 0) { c[ad[j]] = k; st.push(ad[j]); } }
      sizes.push(n); k++;
    }
    return { id: c, sizes };
  }
}

function push(h: number[], f: Float32Array, n: number) {
  let i = h.length; h.push(n);
  while (i > 0) { const p = (i - 1) >> 1; if (f[h[p]] <= f[n]) break; h[i] = h[p]; i = p; }
  h[i] = n;
}
function pop(h: number[], f: Float32Array) {
  const top = h[0], last = h.pop()!;
  const n = h.length;
  if (n) {
    let i = 0;
    for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && f[h[c + 1]] < f[h[c]]) c++; if (f[h[c]] >= f[last]) break; h[i] = h[c]; i = c; }
    h[i] = last;
  }
  return top;
}
