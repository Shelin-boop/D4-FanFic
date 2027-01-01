// Builds assets/props.bin.gz (all models) and src/level/props.json (sizes and pieces).
// npm run props -- <folder from scans.mjs>
import { gzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { MODELS as COMMON } from './models';
import { MODELS as ORCHARD } from './orchard';
import { MODELS as ARRIVALS } from './arrivals';
import { MODELS as LAUNDRY } from './laundry';
import { MODELS as SWITCHBOARD } from './switchboard';
import { Shape } from './kit';
import { MeshoptSimplifier } from 'meshoptimizer';
import { LAYER, LayerName } from '../../src/level/layers';
import { Bvh } from '../../src/core/bvh';
import { far, shadow, thin } from './thin';

const MODELS = { ...COMMON, ...ORCHARD, ...ARRIVALS, ...LAUNDRY, ...SWITCHBOARD };
interface Out { name: string; pos: Float32Array; nrm: Float32Array; uv: Float32Array; col: Uint8Array; lay: Uint8Array; glow: Uint8Array; l0: number[]; l1: number[]; l2: number[]; pieces: number[]; of: Uint8Array; cut: boolean; glass: boolean }
const src = process.argv[2], list: Out[] = [];

/** How open the surroundings of every corner are, 0 to 1. floor: things that stand also get darker near the ground. */
function occlusion(o: Out, floor: boolean) {
  const pos: number[] = Array.from(o.pos), idx = o.l0.slice(); let lo = 1e9; for (let i = 1; i < pos.length; i += 3) lo = Math.min(lo, pos[i]);
  if (floor) { const b = pos.length / 3, y = lo - 0.002; pos.push(-9, y, -9, 9, y, -9, 9, y, 9, -9, y, 9); idx.push(b, b + 2, b + 1, b, b + 3, b + 2); }
  const bvh = new Bvh(new Float32Array(pos), new Uint32Array(idx)), n = o.pos.length / 3, R = 48, out = new Float32Array(n), r = Math.max(0.12, Math.min(1.5, size(o) * 0.5));
  const open = (X: number, Y: number, Z: number, x: number, y: number, z: number) => {
    const e = 0.0015 + r * 0.004, px = X + x * e, py = Y + y * e, pz = Z + z * e; let s = 0, w = 0;
    for (let k = 0; k < R; k++) { const c = 1 - (2 * (k + 0.5)) / R, a = k * 2.39996, q = Math.sqrt(1 - c * c); let dx = x + Math.cos(a) * q, dy = y + Math.sin(a) * q, dz = z + c; const l = Math.hypot(dx, dy, dz); if (l < 1e-3) continue; dx /= l; dy /= l; dz /= l; w++; if (bvh.ray(px, py, pz, dx, dy, dz, r)) s += Math.min(1, bvh.hitT / r) * 0.6; else s++; }
    return w ? s / w : 1;
  };
  // a corner under a frame says nothing about the large face next to it: every corner takes the mean of points on its triangles
  const sum = new Float32Array(n), wt = new Float32Array(n), I = o.l0, P = o.pos, N = o.nrm;
  for (let t = 0; t < I.length; t += 3) {
    const v = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3], ab = [0, 1, 2].map((k) => P[v[1] + k] - P[v[0] + k]), ac = [0, 1, 2].map((k) => P[v[2] + k] - P[v[0] + k]), area = Math.hypot(ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0]) + 1e-9;
    for (let c = 0; c < 3; c++) for (const m of area > 0.002 ? [0.72, 0.5] : [0.7]) {
      const g = [(1 - m) / 2, (1 - m) / 2, (1 - m) / 2]; g[c] = m; const at = (a: Float32Array, k: number) => a[v[0] + k] * g[0] + a[v[1] + k] * g[1] + a[v[2] + k] * g[2]; let x = at(N, 0), y = at(N, 1), z = at(N, 2); const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      const q = open(at(P, 0), at(P, 1), at(P, 2), x, y, z), w = area * (q < 0.06 ? 0.02 : 1), i = I[t + c]; sum[i] += q * w; wt[i] += w;
    }
  }
  for (let i = 0; i < n; i++) out[i] = wt[i] ? sum[i] / wt[i] : 1;
  return out;
}
function size(o: { pos: ArrayLike<number> }) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < o.pos.length; i++) { a[i % 3] = Math.min(a[i % 3], o.pos[i]); b[i % 3] = Math.max(b[i % 3], o.pos[i]); } return Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }

/** Splits a model into shards around random points. Pieces that the model already has stay apart. */
function shards(pos: ArrayLike<number>, idx: number[], piece: number[] | null, n: number) {
  const T = idx.length / 3, c: number[][] = [], out = new Array<number>(T).fill(0); for (let t = 0; t < T; t++) c.push([0, 1, 2].map((k) => (pos[idx[t * 3] * 3 + k] + pos[idx[t * 3 + 1] * 3 + k] + pos[idx[t * 3 + 2] * 3 + k]) / 3));
  if (piece) return piece; const seeds: number[][] = [c[0]]; const d = c.map((p) => dist(p, seeds[0]));
  while (seeds.length < n) { let b = 0; for (let t = 1; t < T; t++) if (d[t] * (0.6 + 0.8 * ((t * 7919) % 97) / 97) > d[b]) b = t; seeds.push(c[b]); for (let t = 0; t < T; t++) { const q = dist(c[t], c[b]); if (q < d[t]) { d[t] = q; out[t] = seeds.length - 1; } } } return out;
}
const dist = (a: number[], b: number[]) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
/** Fewer triangles with at most this much deviation in meters. */
function coarse(o: { pos: Float32Array; nrm: Float32Array; uv: Float32Array; lay: Uint8Array }, idx: number[], err: number, rough = false) {
  const n = o.pos.length / 3, A = new Float32Array(n * 6); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) A[i * 6 + k] = o.nrm[i * 3 + k]; A[i * 6 + 3] = o.uv[i * 2]; A[i * 6 + 4] = o.uv[i * 2 + 1]; A[i * 6 + 5] = o.lay[i]; }
  const S = MeshoptSimplifier, u = new Uint32Array(idx), w = rough ? [0.1, 0.1, 0.1, 0, 0, 0] : [0.4, 0.4, 0.4, 0.2, 0.2, 1];
  let [r] = S.simplifyWithAttributes(u, o.pos, 3, A, 6, w, null, 0, err, ['ErrorAbsolute', 'Prune', 'Permissive']); if (rough && r.length > 900) [r] = S.simplifySloppy(u, o.pos, 3, null, 900, 0.08); return Array.from(r.length ? r : u);
}
/** Corners that belong to several pieces are doubled, so that every corner knows its piece. */
function split(o: Out) {
  const n = o.pos.length / 3, at = new Map<number, number>(), first = new Int16Array(n).fill(-1), more: [number, number][] = []; let k = n;
  o.l0 = o.l0.map((v, i) => { const p = o.pieces[Math.floor(i / 3)]; if (first[v] < 0) first[v] = p; if (first[v] === p) return v; const key = v * 64 + p; let w = at.get(key); if (w === undefined) { at.set(key, (w = k++)); more.push([v, p]); } return w; });
  const grow = <T extends Float32Array | Uint8Array>(a: T, s: number): T => { const r = new (a.constructor as any)(k * s) as T; r.set(a as any); more.forEach(([v], i) => { for (let q = 0; q < s; q++) r[(n + i) * s + q] = a[v * s + q]; }); return r; };
  o.pos = grow(o.pos, 3); o.nrm = grow(o.nrm, 3); o.uv = grow(o.uv, 2); o.col = grow(o.col, 4); o.lay = grow(o.lay, 1); o.glow = grow(o.glow, 1); o.of = new Uint8Array(k); for (let i = 0; i < n; i++) o.of[i] = Math.max(0, first[i]); more.forEach(([, p], i) => { o.of[n + i] = p; });
}

await MeshoptSimplifier.ready;
for (const [name, f] of Object.entries(MODELS)) {
  const s: Shape = f(), n = s.pos.length / 3; for (const v of s.pos) if (!Number.isFinite(v)) throw new Error('bad corner in ' + name);
  const o: Out = { name, pos: new Float32Array(s.pos), nrm: new Float32Array(s.nrm), uv: new Float32Array(s.uv), col: new Uint8Array(n * 4), lay: new Uint8Array(s.lay), glow: new Uint8Array(s.glow.map((g) => Math.round(g * 255))), l0: s.idx, l1: [], l2: [], of: new Uint8Array(0), pieces: s.piece, cut: s.cut, glass: s.glass };
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o.col[i * 4 + k] = Math.max(0, Math.min(255, Math.round((s.col[i * 3 + k] / 1.25) * 255)));
  if (s.pieces === 1) o.pieces = shards(o.pos, o.l0, null, Math.min(12, Math.max(4, Math.round(s.idx.length / 240)))); split(o); o.l1 = s.cut ? thin(o, o.l0, far(size(o) / 2), true) : s.idx.length < 600 ? o.l0.slice() : coarse(o, o.l0, Math.max(0.0015, size(o) * 0.007)); o.l2 = s.glass ? [] : s.cut ? thin(o, o.l0, shadow(size(o) / 2), false) : coarse(o, o.l0, 0.02, true); list.push(o);
}
if (src) {
  const place = JSON.parse(readFileSync(src + '/place.json', 'utf8')) as Record<string, [number, number, number]>;
  for (const q of JSON.parse(readFileSync(src + '/scans.json', 'utf8')) as { name: string; pos: number[]; nrm: number[]; uv: number[]; l0: number[]; l1: number[]; color: boolean; fish: boolean }[]) {
    const n = q.pos.length / 3, [l, u, v] = place[q.name], o: Out = { name: q.name, pos: new Float32Array(q.pos), nrm: new Float32Array(q.nrm), uv: new Float32Array(q.uv.map((x, i) => (i % 2 ? v : u) + (0.003 + x * 0.994) * 0.5)), col: new Uint8Array(n * 4).fill(204), lay: new Uint8Array(n).fill(LAYER[('scan' + l) as LayerName]), glow: new Uint8Array(n), l0: q.l0, l1: q.l1, l2: [], of: new Uint8Array(0), pieces: shards(q.pos, q.l0, null, /^vase|ewer|kylix/.test(q.name) ? 16 : 8), cut: q.fish, glass: false };
    if (!q.color) for (let i = 0; i < n; i++) { const y = q.pos[i * 3 + 1], x = q.pos[i * 3], z = q.pos[i * 3 + 2], sit = q.name !== 'crab' && y > 0.4 && y < 0.53 && Math.abs(x) < 0.25 && Math.abs(z) < 0.28 && (q.nrm[i * 3 + 1] > 0.3 || y > 0.45), c = q.name === 'crab' ? [205, 150, 80] : sit ? [120, 30, 32] : [74, 36, 20]; for (let k = 0; k < 3; k++) o.col[i * 4 + k] = c[k] / 1.25; }
    split(o); o.l2 = coarse(o, o.l1, 0.02, true); list.push(o);
  }
} else throw new Error('folder with the scanned models is missing');

// shading in the corners, then everything into one file
const meta: Record<string, unknown> = {}, head: unknown[] = []; const W = 19, V: Buffer[] = [], I: number[] = []; let v0 = 0; const t0 = Date.now();
for (const o of list) {
  const n = o.pos.length / 3; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < o.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], o.pos[i]); hi[i % 3] = Math.max(hi[i % 3], o.pos[i]); }
  const stands = Math.abs(lo[1]) < 0.01 && !o.glass, ao = o.glass ? new Float32Array(n).fill(1) : occlusion(o, stands);
  let ulo = [1e9, 1e9], uhi = [-1e9, -1e9]; for (let i = 0; i < o.uv.length; i++) { ulo[i % 2] = Math.min(ulo[i % 2], o.uv[i]); uhi[i % 2] = Math.max(uhi[i % 2], o.uv[i]); }
  const b = Buffer.alloc(n * W); // position 3 x 16 bit, normal 2 x 8, texture 2 x 16, color 3 x 8, occlusion, layer, light, piece
  for (let i = 0; i < n; i++) {
    const p = i * W; for (let k = 0; k < 3; k++) b.writeUInt16LE(Math.round(((o.pos[i * 3 + k] - lo[k]) / (hi[k] - lo[k] || 1)) * 65535), p + k * 2);
    let [x, y, z] = [o.nrm[i * 3], o.nrm[i * 3 + 1], o.nrm[i * 3 + 2]]; const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; z /= l; if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), c = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; y = c; }
    b.writeInt8(Math.round(x * 127), p + 6); b.writeInt8(Math.round(y * 127), p + 7); for (let k = 0; k < 2; k++) b.writeUInt16LE(Math.round(((o.uv[i * 2 + k] - ulo[k]) / (uhi[k] - ulo[k] || 1)) * 65535), p + 8 + k * 2);
    for (let k = 0; k < 3; k++) b[p + 12 + k] = o.col[i * 4 + k]; b[p + 15] = Math.round(ao[i] * 255); b[p + 16] = o.lay[i]; b[p + 17] = o.glow[i]; b[p + 18] = o.of[i];
  }
  V.push(b);
  const P = Math.max(...o.of) + 1, at = Array.from({ length: P }, () => [0, 0, 0, 0, 0]); for (let i = 0; i < n; i++) { const a = at[o.of[i]]; for (let k = 0; k < 3; k++) a[k] += o.pos[i * 3 + k]; a[4]++; } for (const a of at) for (let k = 0; k < 3; k++) a[k] /= a[4] || 1; for (let i = 0; i < n; i++) { const a = at[o.of[i]]; a[3] = Math.max(a[3], Math.hypot(...[0, 1, 2].map((k) => a[k] - o.pos[i * 3 + k]))); }
  if (P > 16) throw new Error('too many pieces: ' + o.name);
  const range = [o.l0, o.l1, o.l2].map((l) => { const i = I.length; for (const x of l) I.push(x); return [i, l.length]; });
  head.push({ name: o.name, v: v0, n, i: range, lo, hi, ulo, uhi, p: at.map((a) => a.slice(0, 4).map((x) => +x.toFixed(4))), cut: o.cut ? 1 : 0, glass: o.glass ? 1 : 0 }); v0 += n;
  meta[o.name] = { lo: lo.map((x) => +x.toFixed(3)), hi: hi.map((x) => +x.toFixed(3)) };
}
// all corners by column: compresses better
const all = Buffer.concat(V), cols = Buffer.alloc(all.length); for (let k = 0, o = 0; k < W; k++) for (let i = 0; i < v0; i++) cols[o++] = all[i * W + k];
const ix = Buffer.alloc(I.length * 2); let prev = 0; I.forEach((x, i) => { ix.writeUInt16LE((x - prev) & 65535, i * 2); prev = x; }); const ixc = Buffer.alloc(ix.length); for (let i = 0; i < I.length; i++) { ixc[i] = ix[i * 2]; ixc[I.length + i] = ix[i * 2 + 1]; }
const js = Buffer.from(JSON.stringify(head)), sz = Buffer.alloc(16); sz.writeUInt32LE(0x44545031, 0); sz.writeUInt32LE(js.length, 4); sz.writeUInt32LE(v0, 8); sz.writeUInt32LE(I.length, 12); const gz = gzipSync(Buffer.concat([sz, js, cols, ixc]), { level: 9 });
writeFileSync('assets/props.bin.gz', gz); writeFileSync('src/level/props.json', '{\n' + Object.entries(meta).map(([k, v]) => `  "${k}": ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
console.log(`${list.length} models, ${v0} corners, ${I.length / 3} triangles, ${(gz.length / 1e6).toFixed(2)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
for (const h of head as any[]) if (process.env.LIST || h.i[0][1] / 3 > 7000) console.log(' ', h.name.padEnd(14), h.i.map((r: number[]) => r[1] / 3).join(' / '), 'pieces', h.p.length);
