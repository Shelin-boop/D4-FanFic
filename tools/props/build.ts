// Builds assets/props.bin.gz (all models) and src/level/props.json (sizes and pieces).
// npm run props [-- <folder from scans.mjs>]   Without the folder the scanned models are taken from the last file.
import { gunzipSync, gzipSync } from 'node:zlib';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { MODELS } from './models';
import { Shape } from './kit';
import { LAYER, LayerName } from '../../src/level/layers';
import { Bvh } from '../../src/core/bvh';

interface Out { name: string; pos: Float32Array; nrm: Float32Array; uv: Float32Array; col: Uint8Array; lay: Uint8Array; glow: Uint8Array; l0: number[]; l1: number[]; pieces: number[]; cut: boolean; glass: boolean }
const src = process.argv[2], list: Out[] = [];

/** How open the surroundings of every corner are, 0 to 1. floor: things that stand also get darker near the ground. */
function occlusion(o: Out, floor: boolean) {
  const pos: number[] = Array.from(o.pos), idx = o.l0.slice(); let lo = 1e9; for (let i = 1; i < pos.length; i += 3) lo = Math.min(lo, pos[i]);
  if (floor) { const b = pos.length / 3, y = lo - 0.002; pos.push(-9, y, -9, 9, y, -9, 9, y, 9, -9, y, 9); idx.push(b, b + 2, b + 1, b, b + 3, b + 2); }
  const bvh = new Bvh(new Float32Array(pos), new Uint32Array(idx)), n = o.pos.length / 3, R = 48, out = new Float32Array(n), r = Math.max(0.12, Math.min(1.5, size(o) * 0.5));
  for (let i = 0; i < n; i++) {
    const x = o.nrm[i * 3], y = o.nrm[i * 3 + 1], z = o.nrm[i * 3 + 2], e = 0.0015 + r * 0.004, px = o.pos[i * 3] + x * e, py = o.pos[i * 3 + 1] + y * e, pz = o.pos[i * 3 + 2] + z * e; let s = 0, w = 0;
    for (let k = 0; k < R; k++) { const c = 1 - (2 * (k + 0.5)) / R, a = k * 2.39996, q = Math.sqrt(1 - c * c); let dx = x + Math.cos(a) * q, dy = y + Math.sin(a) * q, dz = z + c; const l = Math.hypot(dx, dy, dz); if (l < 1e-3) continue; dx /= l; dy /= l; dz /= l; w++; if (bvh.ray(px, py, pz, dx, dy, dz, r)) s += Math.min(1, bvh.hitT / r) * 0.6; else s++; }
    out[i] = w ? s / w : 1;
  }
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
/** Cheap version for the distance: welds corners on a grid and drops what collapses. */
function coarse(pos: ArrayLike<number>, nrm: ArrayLike<number>, lay: ArrayLike<number>, idx: number[], cells: number) {
  const s = size({ pos }) / cells, at = new Map<string, number>(), m = new Map<number, number>(); const key = (v: number) => { let r = m.get(v); if (r === undefined) { const k = [0, 1, 2].map((q) => Math.round(pos[v * 3 + q] / s)).join() + ',' + [0, 1, 2].map((q) => Math.round(nrm[v * 3 + q] * 0.8)).join() + ',' + lay[v]; r = at.get(k) ?? v; at.set(k, r); m.set(v, r); } return r; };
  const out: number[] = []; for (let i = 0; i < idx.length; i += 3) { const a = key(idx[i]), b = key(idx[i + 1]), c = key(idx[i + 2]); if (a !== b && b !== c && a !== c) out.push(a, b, c); } return out;
}

for (const [name, f] of Object.entries(MODELS)) {
  const s: Shape = f(), n = s.pos.length / 3; for (const v of s.pos) if (!Number.isFinite(v)) throw new Error('bad corner in ' + name);
  const o: Out = { name, pos: new Float32Array(s.pos), nrm: new Float32Array(s.nrm), uv: new Float32Array(s.uv), col: new Uint8Array(n * 4), lay: new Uint8Array(s.lay), glow: new Uint8Array(s.glow.map((g) => Math.round(g * 255))), l0: s.idx, l1: [], pieces: s.piece, cut: s.cut, glass: s.glass };
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) o.col[i * 4 + k] = Math.max(0, Math.min(255, Math.round((s.col[i * 3 + k] / 1.25) * 255)));
  if (s.pieces === 1) o.pieces = shards(o.pos, o.l0, null, Math.min(12, Math.max(4, Math.round(s.idx.length / 240)))); o.l1 = s.cut || s.idx.length < 900 ? s.idx.slice() : coarse(o.pos, o.nrm, o.lay, o.l0, 26); list.push(o);
}
if (src) {
  const place = JSON.parse(readFileSync(src + '/place.json', 'utf8')) as Record<string, [number, number, number]>;
  for (const q of JSON.parse(readFileSync(src + '/scans.json', 'utf8')) as { name: string; pos: number[]; nrm: number[]; uv: number[]; l0: number[]; l1: number[]; color: boolean; fish: boolean }[]) {
    const n = q.pos.length / 3, [l, u, v] = place[q.name], o: Out = { name: q.name, pos: new Float32Array(q.pos), nrm: new Float32Array(q.nrm), uv: new Float32Array(q.uv.map((x, i) => (i % 2 ? v : u) + (0.003 + x * 0.994) * 0.5)), col: new Uint8Array(n * 4).fill(204), lay: new Uint8Array(n).fill(LAYER[('scan' + l) as LayerName]), glow: new Uint8Array(n), l0: q.l0, l1: q.l1, pieces: shards(q.pos, q.l0, null, /^vase|ewer|kylix/.test(q.name) ? 16 : 8), cut: q.fish, glass: false };
    if (!q.color) for (let i = 0; i < n; i++) { const y = q.pos[i * 3 + 1], x = q.pos[i * 3], z = q.pos[i * 3 + 2], sit = q.name !== 'crab' && y > 0.4 && y < 0.53 && Math.abs(x) < 0.25 && Math.abs(z) < 0.28 && (q.nrm[i * 3 + 1] > 0.3 || y > 0.45), c = q.name === 'crab' ? [205, 150, 80] : sit ? [120, 30, 32] : [74, 36, 20]; for (let k = 0; k < 3; k++) o.col[i * 4 + k] = c[k] / 1.25; }
    list.push(o);
  }
} else if (existsSync('assets/props.bin.gz')) { console.log('keeping the scanned models of the last build is not possible without their folder'); process.exit(1); }

// shading in the corners, then everything into one file
const meta: Record<string, unknown> = {}, head: unknown[] = []; const V: Buffer[] = [], I: number[] = []; let v0 = 0; const t0 = Date.now();
for (const o of list) {
  const n = o.pos.length / 3; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < o.pos.length; i++) { lo[i % 3] = Math.min(lo[i % 3], o.pos[i]); hi[i % 3] = Math.max(hi[i % 3], o.pos[i]); }
  const stands = Math.abs(lo[1]) < 0.01 && !o.glass, ao = o.glass ? new Float32Array(n).fill(1) : occlusion(o, stands);
  let ulo = [1e9, 1e9], uhi = [-1e9, -1e9]; for (let i = 0; i < o.uv.length; i++) { ulo[i % 2] = Math.min(ulo[i % 2], o.uv[i]); uhi[i % 2] = Math.max(uhi[i % 2], o.uv[i]); }
  const b = Buffer.alloc(n * 18); // position 3 x 16 bit, normal 2 x 8, texture 2 x 16, color 3 x 8, occlusion, layer, light
  for (let i = 0; i < n; i++) {
    const p = i * 18; for (let k = 0; k < 3; k++) b.writeUInt16LE(Math.round(((o.pos[i * 3 + k] - lo[k]) / (hi[k] - lo[k] || 1)) * 65535), p + k * 2);
    let [x, y, z] = [o.nrm[i * 3], o.nrm[i * 3 + 1], o.nrm[i * 3 + 2]]; const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; z /= l; if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), c = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; y = c; }
    b.writeInt8(Math.round(x * 127), p + 6); b.writeInt8(Math.round(y * 127), p + 7); for (let k = 0; k < 2; k++) b.writeUInt16LE(Math.round(((o.uv[i * 2 + k] - ulo[k]) / (uhi[k] - ulo[k] || 1)) * 65535), p + 8 + k * 2);
    for (let k = 0; k < 3; k++) b[p + 12 + k] = o.col[i * 4 + k]; b[p + 15] = Math.round(ao[i] * 255); b[p + 16] = o.lay[i]; b[p + 17] = o.glow[i];
  }
  V.push(b);
  // triangles sorted by piece: every piece is one range of the index list
  const P = Math.max(...o.pieces) + 1, sorted: number[] = [], ranges: number[][] = []; for (let k = 0; k < P; k++) { const from = sorted.length, c = [0, 0, 0]; let m = 0, r = 0; for (let t = 0; t < o.pieces.length; t++) if (o.pieces[t] === k) for (let q = 0; q < 3; q++) { const v = o.l0[t * 3 + q]; sorted.push(v); for (let a = 0; a < 3; a++) c[a] += o.pos[v * 3 + a]; m++; } if (!m) continue; for (let a = 0; a < 3; a++) c[a] /= m; for (let i = from; i < sorted.length; i++) r = Math.max(r, Math.hypot(...c.map((x, a) => x - o.pos[sorted[i] * 3 + a]))); ranges.push([from, sorted.length - from, ...c.map((x) => +x.toFixed(4)), +r.toFixed(4)]); }
  const i0 = I.length; for (const x of sorted) I.push(x); const i1 = I.length; for (const x of o.l1) I.push(x);
  head.push({ name: o.name, v: v0, n, i0, n0: sorted.length, i1, n1: o.l1.length, lo, hi, ulo, uhi, p: ranges, cut: o.cut ? 1 : 0, glass: o.glass ? 1 : 0 }); v0 += n;
  meta[o.name] = { lo: lo.map((x) => +x.toFixed(3)), hi: hi.map((x) => +x.toFixed(3)) };
}
// all corners by column: compresses better
const all = Buffer.concat(V), cols = Buffer.alloc(all.length); for (let k = 0, o = 0; k < 18; k++) for (let i = 0; i < v0; i++) cols[o++] = all[i * 18 + k];
const ix = Buffer.alloc(I.length * 2); let prev = 0; I.forEach((x, i) => { ix.writeUInt16LE((x - prev) & 65535, i * 2); prev = x; }); const ixc = Buffer.alloc(ix.length); for (let i = 0; i < I.length; i++) { ixc[i] = ix[i * 2]; ixc[I.length + i] = ix[i * 2 + 1]; }
const js = Buffer.from(JSON.stringify(head)), sz = Buffer.alloc(16); sz.writeUInt32LE(0x44545031, 0); sz.writeUInt32LE(js.length, 4); sz.writeUInt32LE(v0, 8); sz.writeUInt32LE(I.length, 12); const gz = gzipSync(Buffer.concat([sz, js, cols, ixc]), { level: 9 });
writeFileSync('assets/props.bin.gz', gz); writeFileSync('src/level/props.json', '{\n' + Object.entries(meta).map(([k, v]) => `  "${k}": ${JSON.stringify(v)}`).join(',\n') + '\n}\n'); void gunzipSync;
console.log(`${list.length} models, ${v0} corners, ${I.length / 3} triangles, ${(gz.length / 1e6).toFixed(2)} MB, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
for (const h of head as any[]) if (h.n0 / 3 > 7000) console.log(' ', h.name, h.n0 / 3, 'far', h.n1 / 3, 'pieces', h.p.length);
