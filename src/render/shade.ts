/** Darkens the corners and gaps of a model, once when it is built. Works on the colors of the vertices, so it costs nothing while playing. */
export interface Raw { pos: number[]; nrm: number[]; uv: number[]; col: number[]; idx: number[] }

/** Splits edges longer than max in the middle, so that shadows in the corners don't smear over big faces. */
function split(b: Raw, max: number) {
  const m2 = max * max, { pos, nrm, uv, col } = b, idx: number[] = [], seen = new Map<number, number>();
  const d2 = (a: number, c: number) => (pos[a * 3] - pos[c * 3]) ** 2 + (pos[a * 3 + 1] - pos[c * 3 + 1]) ** 2 + (pos[a * 3 + 2] - pos[c * 3 + 2]) ** 2;
  const mid = (a: number, c: number) => {
    const key = Math.min(a, c) * 0x2000000 + Math.max(a, c), old = seen.get(key); if (old !== undefined) return old; const n = pos.length / 3; seen.set(key, n);
    const h = (l: number[], w: number, i: number) => (l[a * w + i] + l[c * w + i]) / 2; pos.push(h(pos, 3, 0), h(pos, 3, 1), h(pos, 3, 2)); const x = h(nrm, 3, 0), y = h(nrm, 3, 1), z = h(nrm, 3, 2), l = Math.hypot(x, y, z) || 1; nrm.push(x / l, y / l, z / l); uv.push(h(uv, 2, 0), h(uv, 2, 1)); col.push(h(col, 4, 0), h(col, 4, 1), h(col, 4, 2), 255); return n;
  };
  const go = (A: number, B: number, C: number, deep: number) => {
    const ab = d2(A, B), bc = d2(B, C), ca = d2(C, A), l = Math.max(ab, bc, ca); if (l <= m2 || deep > 7) { idx.push(A, B, C); return; }
    if (l === ab) { const m = mid(A, B); go(A, m, C, deep + 1); go(m, B, C, deep + 1); } else if (l === bc) { const m = mid(B, C); go(A, B, m, deep + 1); go(A, m, C, deep + 1); } else { const m = mid(C, A); go(A, B, m, deep + 1); go(m, B, C, deep + 1); }
  };
  for (let i = 0; i < b.idx.length; i += 3) go(b.idx[i], b.idx[i + 1], b.idx[i + 2], 0);
  b.idx = idx;
}

const N = 72, DIRS = Array.from({ length: 14 }, (_, i) => { const z = 0.42 + 0.58 * ((i + 0.5) / 14), a = i * 2.39996, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), r * Math.sin(a), z]; }), STEPS = [0, 1.2, 2.6, 4.4, 6.8];
export function shade(all: { b: Raw; solid: boolean }[], strength = 0.72) {
  let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (const { b, solid } of all) if (solid) for (let i = 0; i < b.pos.length; i += 3) { x0 = Math.min(x0, b.pos[i]); x1 = Math.max(x1, b.pos[i]); y0 = Math.min(y0, b.pos[i + 1]); y1 = Math.max(y1, b.pos[i + 1]); z0 = Math.min(z0, b.pos[i + 2]); z1 = Math.max(z1, b.pos[i + 2]); }
  const size = Math.max(x1 - x0, y1 - y0, z1 - z0); if (!(size > 0)) return; const cell = size / (N - 12), ox = (x0 + x1) / 2 - (N / 2) * cell, oy = (y0 + y1) / 2 - (N / 2) * cell, oz = (z0 + z1) / 2 - (N / 2) * cell, g = new Uint8Array(N * N * N);
  for (const { b, solid } of all) if (solid) {
    split(b, size / 7); const p = b.pos;
    for (let t = 0; t < b.idx.length; t += 3) {
      const a = b.idx[t] * 3, c = b.idx[t + 1] * 3, d = b.idx[t + 2] * 3, ux = p[c] - p[a], uy = p[c + 1] - p[a + 1], uz = p[c + 2] - p[a + 2], vx = p[d] - p[a], vy = p[d + 1] - p[a + 1], vz = p[d + 2] - p[a + 2];
      const n = Math.max(1, Math.ceil(Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz)) / (cell * 0.8)));
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const s = i / n, r = j / n; g[(((p[a + 2] + uz * s + vz * r - oz) / cell) | 0) * N * N + (((p[a + 1] + uy * s + vy * r - oy) / cell) | 0) * N + (((p[a] + ux * s + vx * r - ox) / cell) | 0)] = 1; }
    }
  }
  for (const { b, solid } of all) if (solid) for (let i = 0, k = 0; i < b.pos.length; i += 3, k += 4) {
    const nx = b.nrm[i], ny = b.nrm[i + 1], nz = b.nrm[i + 2]; let ax = 0, ay = 0, az = 0; if (Math.abs(ny) < 0.9) { ax = nz; az = -nx; } else { ay = -nz; az = ny; } const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; const bx = ny * az - nz * ay, by = nz * ax - nx * az, bz = nx * ay - ny * ax;
    const px = (b.pos[i] - ox) / cell + nx * 1.9, py = (b.pos[i + 1] - oy) / cell + ny * 1.9, pz = (b.pos[i + 2] - oz) / cell + nz * 1.9; let dark = 0;
    for (const [u, v, w] of DIRS) { const dx = ax * u + bx * v + nx * w, dy = ay * u + by * v + ny * w, dz = az * u + bz * v + nz * w; for (const s of STEPS) { const X = (px + dx * s) | 0, Y = (py + dy * s) | 0, Z = (pz + dz * s) | 0; if (X < 0 || Y < 0 || Z < 0 || X >= N || Y >= N || Z >= N) break; if (g[Z * N * N + Y * N + X]) { dark += 1 - s / 9; break; } } }
    const f = Math.max(0.16, 1 - strength * Math.pow(dark / DIRS.length, 0.85)); b.col[k] *= f; b.col[k + 1] *= f; b.col[k + 2] *= f;
  }
}
