/** Binary layout of the baked light: header, lightmap (rgb9e5), light direction, probes (half), cubes (half). */
export const PROBE_CUBE = 64;
export interface Bake { hash: number; w: number; h: number; light: Uint32Array; dir: Uint8Array; probes: Uint16Array; cubes: Uint16Array }

export function encodeBake(b: Bake) {
  const N = b.w * b.h, out = new ArrayBuffer(24 + N * 4 + N * 3 + 4 + b.probes.byteLength + b.cubes.byteLength + 16);
  const h = new Uint32Array(out, 0, 6);
  h.set([0x54444c31, b.hash, b.w, b.h, b.probes.length, b.cubes.length]);
  // byte planes and row deltas compress noticeably better than interleaved texels
  const u8 = new Uint8Array(out); let o = 24;
  const src = new Uint8Array(b.light.buffer, b.light.byteOffset, N * 4);
  for (let c = 0; c < 4; c++) for (let i = 0; i < N; i++) u8[o++] = src[i * 4 + c];
  for (let c = 0; c < 3; c++) { let p = 0; for (let i = 0; i < N; i++) { const v = b.dir[i * 4 + c]; u8[o++] = (v - p) & 255; p = v; } }
  o = (o + 3) & ~3;
  new Uint16Array(out, o, b.probes.length).set(b.probes); o += b.probes.byteLength; o = (o + 3) & ~3;
  new Uint16Array(out, o, b.cubes.length).set(b.cubes);
  return u8;
}

export function decodeBake(buf: ArrayBuffer): Bake {
  const h = new Uint32Array(buf, 0, 6), w = h[2], hh = h[3], N = w * hh, u8 = new Uint8Array(buf);
  if (h[0] !== 0x54444c31) throw new Error('bad light data');
  const light = new Uint32Array(N), l8 = new Uint8Array(light.buffer), dir = new Uint8Array(N * 4);
  let o = 24;
  for (let c = 0; c < 4; c++) for (let i = 0; i < N; i++) l8[i * 4 + c] = u8[o++];
  for (let c = 0; c < 3; c++) { let p = 0; for (let i = 0; i < N; i++) { p = (p + u8[o++]) & 255; dir[i * 4 + c] = p; } }
  for (let i = 0; i < N; i++) dir[i * 4 + 3] = 255;
  o = (o + 3) & ~3;
  const probes = new Uint16Array(buf, o, h[4]); o += h[4] * 2; o = (o + 3) & ~3;
  return { hash: h[1], w, h: hh, light, dir, probes, cubes: new Uint16Array(buf, o, h[5]) };
}

const F = new Float32Array(1), I = new Uint32Array(F.buffer);
export function toHalf(v: number) {
  F[0] = v; const x = I[0], s = (x >>> 16) & 0x8000; let e = ((x >>> 23) & 255) - 112; let m = x & 0x7fffff;
  if (e <= 0) { if (e < -10) return s; m |= 0x800000; const sh = 14 - e; return s | ((m >>> sh) + ((m >>> (sh - 1)) & 1)); }
  if (e >= 31) return s | 0x7bff;
  return Math.min(s | 0x7bff, (s | (e << 10) | (m >>> 13)) + ((m >>> 12) & 1));
}
export function fromHalf(h: number) {
  const s = h & 0x8000 ? -1 : 1, e = (h >>> 10) & 31, m = h & 1023;
  return e === 0 ? s * m * 5.960464477539063e-8 : e === 31 ? s * 65504 : s * (1 + m / 1024) * Math.pow(2, e - 15);
}

/** Even gray light for a chapter that has not been baked yet, so that it can be looked at. */
export function flatBake(hash: number, w: number, h: number, probes: number, zones: number): Bake {
  const light = new Uint32Array(w * h).fill((150 | (140 << 9) | (125 << 18) | (15 << 27)) >>> 0), dir = new Uint8Array(w * h * 4).fill(255), sh = new Uint16Array(probes * 27), cubes = new Uint16Array(zones * 6 * PROBE_CUBE * PROBE_CUBE * 3).fill(toHalf(0.25));
  for (let i = 0; i < w * h; i++) { dir[i * 4] = dir[i * 4 + 2] = 128; dir[i * 4 + 1] = 40; } for (let i = 0; i < probes; i++) { const d = toHalf(0.28); sh[i * 27] = sh[i * 27 + 1] = sh[i * 27 + 2] = d; }
  return { hash, w, h, light, dir, probes: sh, cubes };
}
