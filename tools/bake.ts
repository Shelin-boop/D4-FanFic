// Offline light baker. Traces light panels and bounced light into a lightmap, plus light probes and
// reflection cubes. The sun counts for the bounced light only: the game draws it with real shadows. Runs on all CPU cores: npm run bake laundry [-- --rays 160]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { mkdirSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { CHAPTERS, chapterOf } from '../src/level/chapters';
import { subset } from '../src/level/world-geo';
import { Nav } from '../src/level/nav';
import { MATS } from '../src/level/materials';
import { V3, cross, v3 } from '../src/core/math';
import type { BakeLight } from '../src/level/builder';
import { PROBE_CUBE, encodeBake, toHalf } from '../src/level/bakefile';

const arg = (n: string, d: number) => { const i = process.argv.indexOf('--' + n); return i > 0 ? Number(process.argv[i + 1]) : d; };

const NAME: string = isMainThread ? process.argv.slice(2).find((a) => CHAPTERS.some((c) => c.id === a)) ?? (process.argv.slice(2).some((a, i, l) => !a.startsWith('--') && !(l[i - 1] ?? '').startsWith('--')) ? '?' : 'arrivals') : workerData.name;
if (!CHAPTERS.some((c) => c.id === NAME)) { console.error('Which chapter? ' + CHAPTERS.map((c) => c.id).join(', ')); process.exit(1); }

function setup() {
  const L = chapterOf(NAME).build(), b = L.b, occ = subset(b, 2);
  const W = b.atlasW, H = b.atlasH;
  return { L, b, occ, W, H };
}

type Shared = { pos: Float32Array; nrm: Float32Array; owner: Int32Array; direct: Float32Array; ddir: Float32Array; total: Float32Array; tdir: Float32Array; sun: Float32Array; sdir: Float32Array; ctl: Int32Array };
const alloc = (n: number, T: any) => new T(new SharedArrayBuffer(n * T.BYTES_PER_ELEMENT));

function worker() {
  const { sh, nav, cubeCount, rays } = workerData as { sh: Shared; nav: Float32Array; cubeCount: number; rays: number; sh9: Float32Array; cubes: Float32Array };
  const { sh9, cubes } = workerData as { sh9: Float32Array; cubes: Float32Array };
  const { L, b, occ, W, H } = setup(), bvh = occ.bvh, N = W * H;
  const uv = b.uv1, idx = b.idx;
  const lum = (r: number, g: number, c: number) => r * 0.3 + g * 0.59 + c * 0.11;
  const sun = b.lights.find((l) => l.kind === 'sun') as Extract<BakeLight, { kind: 'sun' }> | undefined;
  const rects = b.lights.filter((l) => l.kind === 'rect') as Extract<BakeLight, { kind: 'rect' }>[];
  const areas = rects.map((r) => 4 * r.u.len() * r.v.len());
  // spatial buckets for lights
  const CELL = 8, buckets = new Map<string, number[]>();
  const range = rects.map((r, i) => Math.min(60, Math.sqrt((Math.max(...r.col) * areas[i]) / (Math.PI * 0.006))));
  const near = (p: V3) => {
    const k = Math.floor(p.x / CELL) + ',' + Math.floor(p.y / CELL) + ',' + Math.floor(p.z / CELL);
    let l = buckets.get(k);
    if (!l) { l = []; const c = v3((Math.floor(p.x / CELL) + 0.5) * CELL, (Math.floor(p.y / CELL) + 0.5) * CELL, (Math.floor(p.z / CELL) + 0.5) * CELL); rects.forEach((r, i) => { if (r.c.dist(c) < range[i] + CELL * 0.87) l!.push(i); }); buckets.set(k, l); }
    return l;
  };
  const S = v3(), D = v3(), O = v3();
  /** direct light at a point; n = null gathers without cosine (for probes) */
  const direct = (p: V3, n: V3 | null, add: (r: number, g: number, b: number, d: V3, fromSun?: boolean) => void) => {
    const d = sun ? D.copy(sun.d).mul(-1) : D, c = !sun ? 0 : n ? d.dot(n) : 1;
    if (sun && c > 0) {
      let vis = 0;
      for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4, x = Math.cos(a) * sun.spread, y = Math.sin(a) * sun.spread; const q = O.set(d.x + x, d.y, d.z + y).norm(); if (!bvh.ray(p.x, p.y, p.z, q.x, q.y, q.z, 500)) vis += 0.25; }
      if (vis) add(sun.col[0] * c * vis, sun.col[1] * c * vis, sun.col[2] * c * vis, d, true);
    }
    for (const i of near(p)) {
      const r = rects[i];
      const dist = r.c.dist(p);
      if (dist > range[i]) continue;
      const ext = Math.max(r.u.len(), r.v.len());
      const nu = dist < ext * 6 ? (r.u.len() > r.v.len() * 2 ? 4 : r.u.len() * 2 < r.v.len() ? 1 : 2) : 1, nv = dist < ext * 6 ? (r.v.len() > r.u.len() * 2 ? 4 : r.v.len() * 2 < r.u.len() ? 1 : 2) : 1;
      const w = areas[i] / (nu * nv) / Math.PI;
      for (let a = 0; a < nu; a++) for (let e = 0; e < nv; e++) {
        S.copy(r.c).addS(r.u, ((a + 0.5) / nu) * 2 - 1).addS(r.v, ((e + 0.5) / nv) * 2 - 1);
        const q = D.copy(S).sub(p), l = q.len();
        if (l < 0.02) continue;
        q.mul(1 / l);
        const c1 = n ? q.dot(n) : 1, c2 = -q.dot(r.n);
        if (c1 <= 0.001 || c2 <= 0.001) continue;
        const g = (c1 * c2 * w) / Math.max(l * l, areas[i] * 0.12);
        if (g * Math.max(...r.col) < 0.0004) continue;
        if (bvh.ray(p.x, p.y, p.z, q.x, q.y, q.z, l - 0.03)) continue;
        add(r.col[0] * g, r.col[1] * g, r.col[2] * g, q);
      }
    }
  };
  /** radiance arriving along a ray, using the current lightmap */
  const C = [0, 0, 0];
  const radiance = (p: V3, x: number, y: number, z: number, emit: boolean) => {
    if (!bvh.ray(p.x, p.y, p.z, x, y, z, 600)) {
      const k = 0.35 + 0.65 * Math.max(0, y); C[0] = L.sky[0] * k; C[1] = L.sky[1] * k; C[2] = L.sky[2] * k; return;
    }
    C[0] = C[1] = C[2] = 0;
    if (bvh.hitBack) return;
    const t = occ.src[bvh.hitTri], m = MATS[b.triMat[t]];
    if (m.emit) { if (emit) { C[0] = m.emit[0]; C[1] = m.emit[1]; C[2] = m.emit[2]; } return; }
    const a = idx[t * 3] * 2, e = idx[t * 3 + 1] * 2, f = idx[t * 3 + 2] * 2, u = bvh.hitU, v = bvh.hitV, w = 1 - u - v;
    const px = Math.min(W - 1, ((uv[a] * w + uv[e] * u + uv[f] * v) * W) | 0), py = Math.min(H - 1, ((uv[a + 1] * w + uv[e + 1] * u + uv[f + 1] * v) * H) | 0);
    const o = (py * W + px) * 3, s = m.metal > 0.5 ? 0.75 : 1;
    C[0] = sh.total[o] * m.albedo[0] * s; C[1] = sh.total[o + 1] * m.albedo[1] * s; C[2] = sh.total[o + 2] * m.albedo[2] * s;
  };
  // fixed cosine directions: the same set for every texel gives smooth results without noise
  const dirs = new Float32Array(rays * 3);
  for (let i = 0; i < rays; i++) { const u = (i + 0.5) / rays, a = i * 2.39996323, r = Math.sqrt(u); dirs.set([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)], i * 3); }
  const P = v3(), Nn = v3(), T = v3(), B = v3();
  const jobs: ((from: number, to: number) => void)[] = [
    (f, t) => {
      for (let i = f; i < t; i++) {
        if (sh.owner[i] < 0) continue;
        P.set(sh.pos[i * 3], sh.pos[i * 3 + 1], sh.pos[i * 3 + 2]); Nn.set(sh.nrm[i * 3], sh.nrm[i * 3 + 1], sh.nrm[i * 3 + 2]);
        let r = 0, g = 0, c = 0, x = 0, y = 0, z = 0;
        direct(P, Nn, (R, G, Bb, d, fromSun) => {
          r += R; g += G; c += Bb; const l = lum(R, G, Bb); x += d.x * l; y += d.y * l; z += d.z * l;
          if (fromSun) { sh.sun.set([R, G, Bb], i * 3); sh.sdir.set([d.x * l, d.y * l, d.z * l], i * 3); }
        });
        sh.direct[i * 3] = r; sh.direct[i * 3 + 1] = g; sh.direct[i * 3 + 2] = c;
        sh.ddir[i * 3] = x; sh.ddir[i * 3 + 1] = y; sh.ddir[i * 3 + 2] = z;
      }
    },
    (f, t) => {
      const last = Atomics.load(sh.ctl, 2) === 1, step = last ? 1 : 4;
      for (let i = f; i < t; i++) {
        if (sh.owner[i] < 0) continue;
        P.set(sh.pos[i * 3], sh.pos[i * 3 + 1], sh.pos[i * 3 + 2]); Nn.set(sh.nrm[i * 3], sh.nrm[i * 3 + 1], sh.nrm[i * 3 + 2]);
        if (Math.abs(Nn.y) < 0.95) T.set(0, 1, 0).cross(Nn).norm(); else T.set(1, 0, 0).cross(Nn).norm();
        B.copy(Nn).cross(T);
        let r = 0, g = 0, c = 0, x = 0, y = 0, z = 0, n = 0;
        for (let k = (i % step); k < rays; k += step) {
          const a = dirs[k * 3], e = dirs[k * 3 + 1], h = dirs[k * 3 + 2];
          const dx = T.x * a + B.x * e + Nn.x * h, dy = T.y * a + B.y * e + Nn.y * h, dz = T.z * a + B.z * e + Nn.z * h;
          radiance(P, dx, dy, dz, false);
          r += C[0]; g += C[1]; c += C[2]; n++;
          const l = lum(C[0], C[1], C[2]); x += dx * l; y += dy * l; z += dz * l;
        }
        const o = i * 3;
        next[o - base] = sh.direct[o] + r / n; next[o + 1 - base] = sh.direct[o + 1] + g / n; next[o + 2 - base] = sh.direct[o + 2] + c / n;
        if (last) { sh.tdir[o] = sh.ddir[o] + x / n; sh.tdir[o + 1] = sh.ddir[o + 1] + y / n; sh.tdir[o + 2] = sh.ddir[o + 2] + z / n; }
      }
      // written straight back: Gauss-Seidel style, converges faster than a copy
      for (let i = f; i < t; i++) if (sh.owner[i] >= 0) for (let k = 0; k < 3; k++) sh.total[i * 3 + k] = next[i * 3 + k - base];
    },
    (f, t) => {
      // probes: 2nd order spherical harmonics, scaled so that the shader gets irradiance / pi
      for (let i = f; i < t; i++) {
        P.set(nav[i * 3], nav[i * 3 + 1], nav[i * 3 + 2]);
        const c = new Float64Array(27);
        const put = (r: number, g: number, bb: number, d: V3, w: number) => {
          const { x, y, z } = d;
          const Y = [0.282095, 0.488603 * x, 0.488603 * y, 0.488603 * z, 1.092548 * x * z, 1.092548 * z * y, 1.092548 * y * x, 0.315392 * (3 * z * z - 1), 0.546274 * (x * x - y * y)];
          const A = [1, 2 / 3, 2 / 3, 2 / 3, 0.25, 0.25, 0.25, 0.25, 0.25], K = [0.282095, 0.488603, 0.488603, 0.488603, 1.092548, 1.092548, 1.092548, 0.315392, 0.546274];
          for (let k = 0; k < 9; k++) { const q = Y[k] * A[k] * K[k] * w; c[k * 3] += r * q; c[k * 3 + 1] += g * q; c[k * 3 + 2] += bb * q; }
        };
        const n = 384, d = v3();
        for (let k = 0; k < n; k++) { const z = 1 - ((k + 0.5) / n) * 2, a = k * 2.39996323, r = Math.sqrt(1 - z * z); d.set(r * Math.cos(a), r * Math.sin(a), z); radiance(P, d.x, d.y, d.z, false); put(C[0], C[1], C[2], d, (4 * Math.PI) / n); }
        direct(P, null, (r, g, bb, dd, fromSun) => { if (!fromSun) put(r * Math.PI * 0.8, g * Math.PI * 0.8, bb * Math.PI * 0.8, dd, 1); });
        sh9.set(c, i * 27);
      }
    },
    (f, t) => {
      const sz = PROBE_CUBE;
      for (let q = f; q < t; q++) {
        const zc = Math.floor(q / (6 * sz)), face = Math.floor(q / sz) % 6, y = q % sz, p = L.zones[zc].probe;
        for (let x = 0; x < sz; x++) {
          let r = 0, g = 0, c = 0;
          for (let s = 0; s < 4; s++) {
            const a = ((x + (s % 2 ? 0.75 : 0.25)) / sz) * 2 - 1, e = ((y + (s > 1 ? 0.75 : 0.25)) / sz) * 2 - 1;
            const d = [[1, -e, -a], [-1, -e, a], [a, 1, e], [a, -1, -e], [a, -e, 1], [-a, -e, -1]][face], l = Math.hypot(d[0], d[1], d[2]);
            radiance(p, d[0] / l, d[1] / l, d[2] / l, true);
            r += C[0] / 4; g += C[1] / 4; c += C[2] / 4;
          }
          cubes.set([r, g, c], (q * sz + x) * 3);
        }
      }
    },
  ];
  const next = new Float32Array(W * 3 * 4);
  let base = 0;
  void cross; void cubeCount; void N;
  parentPort!.on('message', ({ job, chunk, count }: { job: number; chunk: number; count: number }) => {
    for (;;) {
      const i = Atomics.add(sh.ctl, 0, 1) * chunk;
      if (i >= count) break;
      base = i * 3;
      jobs[job](i, Math.min(count, i + chunk));
    }
    parentPort!.postMessage(0);
  });
  parentPort!.postMessage(0);
}

async function main() {
  const t0 = Date.now(), log = (s: string) => console.log(((Date.now() - t0) / 1000).toFixed(1) + ' s  ' + s);
  const { L, b, occ, W, H } = setup(), N = W * H, rays = arg('rays', 160);
  const sh: Shared = { pos: alloc(N * 3, Float32Array), nrm: alloc(N * 3, Float32Array), owner: alloc(N, Int32Array), direct: alloc(N * 3, Float32Array), ddir: alloc(N * 3, Float32Array), total: alloc(N * 3, Float32Array), tdir: alloc(N * 3, Float32Array), sun: alloc(N * 3, Float32Array), sdir: alloc(N * 3, Float32Array), ctl: alloc(4, Int32Array) };
  sh.owner.fill(-1);
  // surface position of every texel
  let used = 0;
  b.charts.forEach((c, ci) => {
    const tri = c.tris.map((t) => {
      const v = [b.idx[t * 3], b.idx[t * 3 + 1], b.idx[t * 3 + 2]];
      return { v, u: v.map((i) => [b.uv1[i * 2] * W - c.x, b.uv1[i * 2 + 1] * H - c.y]) };
    });
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const px = Math.min(Math.max(x + 0.5, 0.68), c.w - 0.68), py = Math.min(Math.max(y + 0.5, 0.68), c.h - 0.68);
      let best = 1e9, bw = [1, 0, 0], bt = tri[0];
      for (const t of tri) {
        const [a, e, f] = t.u, d = (e[0] - a[0]) * (f[1] - a[1]) - (f[0] - a[0]) * (e[1] - a[1]);
        if (Math.abs(d) < 1e-9) continue;
        let w1 = ((px - a[0]) * (f[1] - a[1]) - (f[0] - a[0]) * (py - a[1])) / d, w2 = ((e[0] - a[0]) * (py - a[1]) - (px - a[0]) * (e[1] - a[1])) / d;
        let w0 = 1 - w1 - w2;
        const out = Math.max(0, -w0) + Math.max(0, -w1) + Math.max(0, -w2);
        if (out < best) {
          best = out;
          if (out > 0) { w0 = Math.max(0, w0); w1 = Math.max(0, w1); w2 = Math.max(0, w2); const s = w0 + w1 + w2; w0 /= s; w1 /= s; w2 /= s; const e2 = 0.02; w0 = w0 * (1 - 3 * e2) + e2; w1 = w1 * (1 - 3 * e2) + e2; w2 = w2 * (1 - 3 * e2) + e2; }
          bw = [w0, w1, w2]; bt = t;
        }
      }
      const i = (c.y + y) * W + c.x + x;
      for (let k = 0; k < 3; k++) {
        sh.pos[i * 3 + k] = bw[0] * b.pos[bt.v[0] * 3 + k] + bw[1] * b.pos[bt.v[1] * 3 + k] + bw[2] * b.pos[bt.v[2] * 3 + k];
        sh.nrm[i * 3 + k] = bw[0] * b.nrm[bt.v[0] * 3 + k] + bw[1] * b.nrm[bt.v[1] * 3 + k] + bw[2] * b.nrm[bt.v[2] * 3 + k];
      }
      const l = Math.hypot(sh.nrm[i * 3], sh.nrm[i * 3 + 1], sh.nrm[i * 3 + 2]) || 1;
      for (let k = 0; k < 3; k++) { sh.nrm[i * 3 + k] /= l; sh.pos[i * 3 + k] += sh.nrm[i * 3 + k] * 0.03; }
      sh.owner[i] = ci; used++;
    }
  });
  const solid = subset(b, 1), nv = new Nav(L, solid.bvh, solid.zone);
  const nav = alloc(nv.p.length * 3, Float32Array) as Float32Array; nv.p.forEach((p, i) => nav.set([p.x, p.y, p.z], i * 3));
  const sh9 = alloc(nv.p.length * 27, Float32Array) as Float32Array, sz = PROBE_CUBE, cubes = alloc(L.zones.length * 6 * sz * sz * 3, Float32Array) as Float32Array;
  log(`atlas ${W}x${H}, ${used} texels, ${b.triMat.length} triangles, ${b.lights.length} lights, ${nv.p.length} probes`);
  const n = Math.max(1, cpus().length), ws: Worker[] = [];
  await Promise.all(Array.from({ length: n }, () => new Promise<void>((ok, no) => { const w = new Worker(__filename, { workerData: { name: NAME, sh, nav, sh9, cubes, rays, cubeCount: L.zones.length } }); ws.push(w); w.once('message', () => ok()); w.once('error', no); })));
  const run = async (job: number, count: number, chunk: number, name: string) => {
    sh.ctl[0] = 0;
    await Promise.all(ws.map((w) => new Promise<void>((ok) => { w.once('message', () => ok()); w.postMessage({ job, chunk, count }); })));
    log(name);
  };
  await run(0, N, W, 'direct light');
  sh.total.set(sh.direct);
  await run(1, N, W, 'bounce 1'); await run(1, N, W, 'bounce 2');
  sh.ctl[2] = 1;
  await run(1, N, W, 'final gather');
  await run(2, nv.p.length, 8, 'light probes');
  await run(3, L.zones.length * 6 * sz, 2, 'reflection cubes');
  for (const w of ws) void w.terminate();
  void occ;

  // pack: rgb9e5 colour, 8 bit direction at full size
  const light = new Uint32Array(N), dir = new Uint8Array(N * 4);
  const f9 = (r: number, g: number, c: number) => {
    const m = Math.max(r, g, c, 1e-6), e = Math.max(-15, Math.floor(Math.log2(m)) + 1), s = Math.pow(2, 9 - e);
    const q = (v: number) => Math.min(511, Math.round(Math.max(0, v) * s));
    return (q(r) | (q(g) << 9) | (q(c) << 18) | ((e + 15) << 27)) >>> 0;
  };
  for (let i = 0; i < N; i++) {
    if (sh.owner[i] < 0) continue;
    // the game adds the direct sun itself, with moving shadows: only its bounced light is stored
    const o = i * 3, r = Math.max(0, sh.total[o] - sh.sun[o]), g = Math.max(0, sh.total[o + 1] - sh.sun[o + 1]), c = Math.max(0, sh.total[o + 2] - sh.sun[o + 2]);
    light[i] = f9(r, g, c);
    // dominant direction, pulled towards the normal where light is diffuse
    let x = sh.tdir[o] - sh.sdir[o], y = sh.tdir[o + 1] - sh.sdir[o + 1], z = sh.tdir[o + 2] - sh.sdir[o + 2];
    const l = Math.hypot(x, y, z) || 1, lm = r * 0.3 + g * 0.59 + c * 0.11 || 1, k = Math.min(1, l / lm) * 0.85;
    x = (x / l) * k + sh.nrm[o] * (1 - k); y = (y / l) * k + sh.nrm[o + 1] * (1 - k); z = (z / l) * k + sh.nrm[o + 2] * (1 - k);
    const m = Math.hypot(x, y, z) || 1;
    // 5 significant bits compress far better and are enough for detail shading
    const q = (v: number) => Math.min(255, Math.max(0, Math.round((-v / m * 0.5 + 0.5) * 63) * 4 + 2));
    dir[i * 4] = q(x); dir[i * 4 + 1] = q(y); dir[i * 4 + 2] = q(z); dir[i * 4 + 3] = 255;
  }
  const half = (a: Float32Array) => { const h = new Uint16Array(a.length); for (let i = 0; i < a.length; i++) h[i] = toHalf(a[i]); return h; };
  const bin = encodeBake({ hash: b.hash(), w: W, h: H, light, dir, probes: half(sh9), cubes: half(cubes) });
  const gz = gzipSync(bin, { level: 9 });
  mkdirSync('assets/light', { recursive: true }); writeFileSync(`assets/light/${NAME}.light.gz`, gz);
  let avg = 0; for (let i = 0; i < N * 3; i++) avg += sh.total[i];
  log(`written: ${(gz.length / 1e6).toFixed(2)} MB, mean ${(avg / used / 3).toFixed(3)}`);
}
if (isMainThread) void main(); else worker();
