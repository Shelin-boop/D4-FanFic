import { V3 } from './math';

/** Static triangle BVH with ray and sphere queries. Flat typed arrays, no allocation per query. */
export class Bvh {
  nodeMin: Float32Array; nodeMax: Float32Array; nodeA: Int32Array; nodeB: Int32Array;
  order: Uint32Array; nodes = 0;
  // triangle data: p0, e1, e2, normal
  tri: Float32Array;
  readonly count: number;
  hitT = 0; hitTri = -1; hitU = 0; hitV = 0; hitBack = false;
  readonly hitN = new V3();
  private stack = new Int32Array(96);

  constructor(pos: ArrayLike<number>, idx: ArrayLike<number>) {
    const n = (this.count = idx.length / 3);
    const tri = (this.tri = new Float32Array(n * 12));
    const cen = new Float32Array(n * 3), mn = new Float32Array(n * 3), mx = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const a = idx[i * 3] * 3, b = idx[i * 3 + 1] * 3, c = idx[i * 3 + 2] * 3;
      const o = i * 12;
      for (let k = 0; k < 3; k++) {
        tri[o + k] = pos[a + k]; tri[o + 3 + k] = pos[b + k] - pos[a + k]; tri[o + 6 + k] = pos[c + k] - pos[a + k];
        mn[i * 3 + k] = Math.min(pos[a + k], pos[b + k], pos[c + k]);
        mx[i * 3 + k] = Math.max(pos[a + k], pos[b + k], pos[c + k]);
        cen[i * 3 + k] = (mn[i * 3 + k] + mx[i * 3 + k]) / 2;
      }
      const e1x = tri[o + 3], e1y = tri[o + 4], e1z = tri[o + 5], e2x = tri[o + 6], e2y = tri[o + 7], e2z = tri[o + 8];
      let nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      const l = Math.hypot(nx, ny, nz) || 1;
      tri[o + 9] = nx / l; tri[o + 10] = ny / l; tri[o + 11] = nz / l;
    }
    const order = (this.order = new Uint32Array(n));
    for (let i = 0; i < n; i++) order[i] = i;
    const maxNodes = Math.max(1, n * 2);
    this.nodeMin = new Float32Array(maxNodes * 3); this.nodeMax = new Float32Array(maxNodes * 3);
    this.nodeA = new Int32Array(maxNodes); this.nodeB = new Int32Array(maxNodes);
    const BINS = 12;
    const build = (lo: number, hi: number): number => {
      const id = this.nodes++;
      const b0 = [1e30, 1e30, 1e30], b1 = [-1e30, -1e30, -1e30], c0 = [1e30, 1e30, 1e30], c1 = [-1e30, -1e30, -1e30];
      for (let i = lo; i < hi; i++) {
        const t = order[i] * 3;
        for (let k = 0; k < 3; k++) {
          if (mn[t + k] < b0[k]) b0[k] = mn[t + k];
          if (mx[t + k] > b1[k]) b1[k] = mx[t + k];
          if (cen[t + k] < c0[k]) c0[k] = cen[t + k];
          if (cen[t + k] > c1[k]) c1[k] = cen[t + k];
        }
      }
      this.nodeMin.set(b0, id * 3); this.nodeMax.set(b1, id * 3);
      const cnt = hi - lo;
      let best = cnt * 1.0, bAxis = -1, bSplit = 0;
      const area = (a: number[], b: number[]) => {
        const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2];
        return x < 0 ? 0 : x * y + y * z + z * x;
      };
      if (cnt > 3) {
        const pa = area(b0, b1) || 1e-9;
        for (let ax = 0; ax < 3; ax++) {
          const w = c1[ax] - c0[ax];
          if (w < 1e-5) continue;
          const bc = new Array(BINS).fill(0), bn: number[][] = [], bx: number[][] = [];
          for (let i = 0; i < BINS; i++) { bn.push([1e30, 1e30, 1e30]); bx.push([-1e30, -1e30, -1e30]); }
          for (let i = lo; i < hi; i++) {
            const t = order[i] * 3;
            const b = Math.min(BINS - 1, ((cen[t + ax] - c0[ax]) / w * BINS) | 0);
            bc[b]++;
            for (let k = 0; k < 3; k++) { bn[b][k] = Math.min(bn[b][k], mn[t + k]); bx[b][k] = Math.max(bx[b][k], mx[t + k]); }
          }
          const ra = new Array(BINS).fill(0), rc = new Array(BINS).fill(0);
          let an = [1e30, 1e30, 1e30], ax2 = [-1e30, -1e30, -1e30], c = 0;
          for (let i = BINS - 1; i > 0; i--) {
            for (let k = 0; k < 3; k++) { an[k] = Math.min(an[k], bn[i][k]); ax2[k] = Math.max(ax2[k], bx[i][k]); }
            c += bc[i]; ra[i] = area(an, ax2); rc[i] = c;
          }
          an = [1e30, 1e30, 1e30]; ax2 = [-1e30, -1e30, -1e30]; c = 0;
          for (let i = 0; i < BINS - 1; i++) {
            for (let k = 0; k < 3; k++) { an[k] = Math.min(an[k], bn[i][k]); ax2[k] = Math.max(ax2[k], bx[i][k]); }
            c += bc[i];
            const cost = 1.2 + (area(an, ax2) * c + ra[i + 1] * rc[i + 1]) / pa;
            if (c > 0 && rc[i + 1] > 0 && cost < best) { best = cost; bAxis = ax; bSplit = c0[ax] + (w * (i + 1)) / BINS; }
          }
        }
      }
      if (bAxis < 0 && cnt > 8) { bAxis = 0; for (let k = 1; k < 3; k++) if (c1[k] - c0[k] > c1[bAxis] - c0[bAxis]) bAxis = k; bSplit = (c0[bAxis] + c1[bAxis]) / 2; }
      let mid = lo;
      if (bAxis >= 0) {
        for (let i = lo; i < hi; i++) if (cen[order[i] * 3 + bAxis] < bSplit) { const t = order[i]; order[i] = order[mid]; order[mid++] = t; }
      }
      if (mid === lo || mid === hi) { this.nodeA[id] = -(lo + 1); this.nodeB[id] = cnt; return id; }
      build(lo, mid);
      const r = build(mid, hi);
      this.nodeA[id] = r; this.nodeB[id] = 0; // left child is always id + 1
      return id;
    };
    if (n) build(0, n);
  }

  /** Closest hit along a unit ray. mask(tri) may skip triangles. Fills hit* fields. */
  ray(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number, skip?: Uint8Array): boolean {
    const { nodeMin, nodeMax, nodeA, nodeB, order, tri, stack } = this;
    if (!this.nodes) return false;
    const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12);
    let best = max, bt = -1, bu = 0, bv = 0, sp = 0, node = 0;
    for (;;) {
      const a = nodeA[node];
      if (a < 0) {
        const lo = -a - 1, hi = lo + nodeB[node];
        for (let i = lo; i < hi; i++) {
          const ti = order[i];
          if (skip && skip[ti]) continue;
          const o = ti * 12;
          const e1x = tri[o + 3], e1y = tri[o + 4], e1z = tri[o + 5], e2x = tri[o + 6], e2y = tri[o + 7], e2z = tri[o + 8];
          const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
          const det = e1x * px + e1y * py + e1z * pz;
          if (det > -1e-10 && det < 1e-10) continue;
          const inv = 1 / det, tx = ox - tri[o], ty = oy - tri[o + 1], tz = oz - tri[o + 2];
          const u = (tx * px + ty * py + tz * pz) * inv;
          if (u < -1e-6 || u > 1.000001) continue;
          const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
          const v = (dx * qx + dy * qy + dz * qz) * inv;
          if (v < -1e-6 || u + v > 1.000001) continue;
          const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
          if (t > 1e-5 && t < best) { best = t; bt = ti; bu = u; bv = v; }
        }
      } else {
        const l = node + 1, r = a;
        const tl = slab(nodeMin, nodeMax, l * 3, ox, oy, oz, ix, iy, iz, best), tr = slab(nodeMin, nodeMax, r * 3, ox, oy, oz, ix, iy, iz, best);
        if (tl < Infinity) {
          if (tr < Infinity) { if (tl < tr) { stack[sp++] = r; node = l; } else { stack[sp++] = l; node = r; } } else node = l;
          continue;
        } else if (tr < Infinity) { node = r; continue; }
      }
      if (sp === 0) break;
      node = stack[--sp];
    }
    this.hitTri = bt; this.hitT = best; this.hitU = bu; this.hitV = bv;
    if (bt < 0) return false;
    const o = bt * 12 + 9;
    const d = tri[o] * dx + tri[o + 1] * dy + tri[o + 2] * dz;
    this.hitBack = d > 0;
    const s = d > 0 ? -1 : 1;
    this.hitN.set(tri[o] * s, tri[o + 1] * s, tri[o + 2] * s);
    return true;
  }

  cast(o: V3, d: V3, max: number, skip?: Uint8Array) { return this.ray(o.x, o.y, o.z, d.x, d.y, d.z, max, skip); }

  /** True when nothing blocks the segment a-b. */
  clear(a: V3, b: V3) {
    const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (l < 1e-6) return true;
    return !this.ray(a.x, a.y, a.z, dx / l, dy / l, dz / l, l);
  }

  /** Visits triangles closer than r to p. cb gets the closest point and squared distance. */
  near(px: number, py: number, pz: number, r: number, cb: (tri: number, cx: number, cy: number, cz: number, d2: number) => void) {
    const { nodeMin, nodeMax, nodeA, nodeB, order, tri, stack } = this;
    if (!this.nodes) return;
    const r2 = r * r;
    let sp = 0;
    stack[sp++] = 0;
    while (sp) {
      const node = stack[--sp], o3 = node * 3;
      const ex = Math.max(nodeMin[o3] - px, 0, px - nodeMax[o3]), ey = Math.max(nodeMin[o3 + 1] - py, 0, py - nodeMax[o3 + 1]), ez = Math.max(nodeMin[o3 + 2] - pz, 0, pz - nodeMax[o3 + 2]);
      if (ex * ex + ey * ey + ez * ez > r2) continue;
      const a = nodeA[node];
      if (a >= 0) { stack[sp++] = a; stack[sp++] = node + 1; continue; }
      const lo = -a - 1, hi = lo + nodeB[node];
      for (let i = lo; i < hi; i++) {
        const ti = order[i];
        closest(tri, ti * 12, px, py, pz);
        const x = CP[0] - px, y = CP[1] - py, z = CP[2] - pz, d2 = x * x + y * y + z * z;
        if (d2 < r2) cb(ti, CP[0], CP[1], CP[2], d2);
      }
    }
  }

  /** Distance from p to the closest triangle, capped at r. */
  clearance(p: V3, r: number) {
    let b = r * r;
    this.near(p.x, p.y, p.z, r, (_t, _x, _y, _z, d2) => { if (d2 < b) b = d2; });
    return Math.sqrt(b);
  }

  /** Pushes a sphere out of the walls. Returns true on contact; n receives the summed contact normal. */
  pushOut(p: V3, r: number, n: V3) {
    let hit = false;
    n.set(0, 0, 0);
    for (let it = 0; it < 4; it++) {
      let bd = r * r, bx = 0, by = 0, bz = 0, bt = -1;
      this.near(p.x, p.y, p.z, r, (t, x, y, z, d2) => { if (d2 < bd) { bd = d2; bx = x; by = y; bz = z; bt = t; } });
      if (bt < 0) break;
      const d = Math.sqrt(bd);
      let nx = p.x - bx, ny = p.y - by, nz = p.z - bz;
      const o = bt * 12 + 9, tn = this.tri;
      if (d > 1e-4) { nx /= d; ny /= d; nz /= d; } else { nx = tn[o]; ny = tn[o + 1]; nz = tn[o + 2]; }
      const push = r - d + 1e-4;
      p.x += nx * push; p.y += ny * push; p.z += nz * push;
      n.x += nx; n.y += ny; n.z += nz;
      hit = true;
    }
    if (hit) n.norm();
    return hit;
  }
}

function slab(mn: Float32Array, mx: Float32Array, o: number, ox: number, oy: number, oz: number, ix: number, iy: number, iz: number, best: number) {
  const x0 = (mn[o] - ox) * ix, x1 = (mx[o] - ox) * ix, y0 = (mn[o + 1] - oy) * iy, y1 = (mx[o + 1] - oy) * iy, z0 = (mn[o + 2] - oz) * iz, z1 = (mx[o + 2] - oz) * iz;
  const t0 = Math.max(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), 0), t1 = Math.min(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1), best);
  return t0 <= t1 ? t0 : Infinity;
}

const CP = [0, 0, 0];
function closest(T: Float32Array, o: number, px: number, py: number, pz: number) {
  // Ericson, Real-Time Collision Detection, closest point on triangle
  const ax = T[o], ay = T[o + 1], az = T[o + 2];
  const abx = T[o + 3], aby = T[o + 4], abz = T[o + 5], acx = T[o + 6], acy = T[o + 7], acz = T[o + 8];
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) { CP[0] = ax; CP[1] = ay; CP[2] = az; return; }
  const bpx = apx - abx, bpy = apy - aby, bpz = apz - abz;
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) { CP[0] = ax + abx; CP[1] = ay + aby; CP[2] = az + abz; return; }
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); CP[0] = ax + v * abx; CP[1] = ay + v * aby; CP[2] = az + v * abz; return; }
  const cpx = apx - acx, cpy = apy - acy, cpz = apz - acz;
  const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) { CP[0] = ax + acx; CP[1] = ay + acy; CP[2] = az + acz; return; }
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); CP[0] = ax + w * acx; CP[1] = ay + w * acy; CP[2] = az + w * acz; return; }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const w = (d4 - d3) / (d4 - d3 + (d5 - d6));
    CP[0] = ax + abx + w * (acx - abx); CP[1] = ay + aby + w * (acy - aby); CP[2] = az + abz + w * (acz - abz); return;
  }
  const dn = 1 / (va + vb + vc), v = vb * dn, w = vc * dn;
  CP[0] = ax + abx * v + acx * w; CP[1] = ay + aby * v + acy * w; CP[2] = az + abz * v + acz * w;
}
