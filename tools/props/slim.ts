// Takes the finished furniture file and gives the plants (models with cut leaves that are not scans) coarser models for the distance and for shadows.
// Everything else stays as it is, byte for byte. For when the scans are not at hand: build.ts does the same.
// npx esbuild tools/props/slim.ts --bundle --platform=node --format=esm --outfile=.cache/slim.mjs --log-level=error && node .cache/slim.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync, gzipSync } from 'node:zlib';
import { MeshoptSimplifier } from 'meshoptimizer';
import { far, shadow, thin } from './thin';

await MeshoptSimplifier.ready;
const FILE = 'assets/props.bin.gz', W = 19, u = gunzipSync(readFileSync(FILE)), jl = u.readUInt32LE(4), nv = u.readUInt32LE(8), ni = u.readUInt32LE(12), head = JSON.parse(u.subarray(16, 16 + jl).toString()) as any[], c0 = 16 + jl, i0 = c0 + W * nv;
const old = new Uint32Array(ni); let p = 0; for (let i = 0; i < ni; i++) old[i] = p = (p + (u[i0 + i] | (u[i0 + ni + i] << 8))) & 65535;
const I: number[] = [], sum = [0, 0, 0, 0];
for (const m of head) {
  let l = m.i.map(([a, n]: number[]) => Array.from(old.subarray(a, a + n))) as number[][]; const same = (x: number[], y: number[]) => x.length === y.length && x.every((v, i) => v === y[i]);
  if (m.cut && same(l[0], l[1])) {
    const at = (k: number, i: number) => u[c0 + k * nv + m.v + i], q = (k: number, i: number, a: number, b: number) => a + ((at(k, i) | (at(k + 1, i) << 8)) / 65535) * (b - a), o = { pos: new Float32Array(m.n * 3), nrm: new Float32Array(m.n * 3), uv: new Float32Array(m.n * 2), lay: new Uint8Array(m.n) };
    for (let i = 0; i < m.n; i++) {
      for (let k = 0; k < 3; k++) o.pos[i * 3 + k] = q(k * 2, i, m.lo[k], m.hi[k]); for (let k = 0; k < 2; k++) o.uv[i * 2 + k] = q(8 + k * 2, i, m.ulo[k], m.uhi[k]); o.lay[i] = at(16, i);
      let x = ((at(6, i) << 24) >> 24) / 127, y = ((at(7, i) << 24) >> 24) / 127; const z = 1 - Math.abs(x) - Math.abs(y); if (z < 0) { const a = (1 - Math.abs(y)) * (x < 0 ? -1 : 1), c = (1 - Math.abs(x)) * (y < 0 ? -1 : 1); x = a; y = c; } const d = Math.hypot(x, y, z) || 1; o.nrm.set([x / d, y / d, z / d], i * 3);
    }
    const r = Math.hypot(...[0, 1, 2].map((k) => m.hi[k] - m.lo[k])) / 2; l = [l[0], thin(o, l[0], far(r), true), same(l[0], l[2]) ? thin(o, l[0], shadow(r), false) : l[2]]; sum[0]++; l.forEach((x, k) => { sum[k + 1] += x.length / 3; });
    console.log(m.name.padEnd(14), l.map((x) => x.length / 3).join(' / '));
  }
  m.i = l.map((x) => { const a = I.length; for (const v of x) I.push(v); return [a, x.length]; });
}
const ix = new Uint16Array(I.length); p = 0; I.forEach((x, i) => { ix[i] = (x - p) & 65535; p = x; }); const ixc = Buffer.alloc(I.length * 2); for (let i = 0; i < I.length; i++) { ixc[i] = ix[i] & 255; ixc[I.length + i] = ix[i] >> 8; }
const js = Buffer.from(JSON.stringify(head)), sz = Buffer.from(u.subarray(0, 16)); sz.writeUInt32LE(js.length, 4); sz.writeUInt32LE(I.length, 12); const gz = gzipSync(Buffer.concat([sz, js, u.subarray(c0, i0), ixc]), { level: 9 }); writeFileSync(FILE, gz);
console.log(`${sum[0]} plants: ${sum.slice(1).join(' / ')} triangles, ${ni / 3} -> ${I.length / 3} in all, ${(gz.length / 1e6).toFixed(2)} MB`);
