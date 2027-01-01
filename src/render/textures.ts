import * as pc from 'playcanvas';
import { SIGNS } from '../level/materials';

// Textures that are calculated when the game loads: water, hulls, signs, leaves, effects, sky. The rest comes from surfaces.ts.

const fract = (x: number) => x - Math.floor(x);
const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sm = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const h2 = (x: number, y: number, s = 0) => { let n = (x * 374761393 + y * 668265263 + s * 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** value noise that repeats every p cells */
export function noise(x: number, y: number, p: number, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p, x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
  const a = h2(x0, y0, s), b = h2(x1, y0, s), c = h2(x0, y1, s), d = h2(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export function fbm(u: number, v: number, p: number, oct: number, s = 0) {
  let a = 0.5, r = 0, t = 0;
  for (let i = 0; i < oct; i++) { r += a * noise(u * p, v * p, p, s + i); t += a; a *= 0.5; p *= 2; }
  return r / t;
}
/** distance from a repeating grid line, in cells */
const line = (x: number) => Math.abs(fract(x + 0.5) - 0.5);

type Px = { h: number; r: number; g: number; b: number; gl: number; m: number };
type Fn = (u: number, v: number, o: Px) => void;

const P: Record<string, { n: number; bump: number; f: Fn }> = {
  water: { n: 512, bump: 5, f: (u, v, o) => { const n = fbm(u, v, 4, 4, 1) * 0.6 + Math.sin((u * 3 + v * 2) * Math.PI * 2 + fbm(u, v, 3, 3, 5) * 6) * 0.2 + 0.2; o.h = n; o.r = 0.12; o.g = 0.42; o.b = 0.46; o.gl = 0.97; o.m = 0; } },
  // the surface of the moon: old snow with wind ripples, grains and a few glittering crystals
  snow: { n: 1024, bump: 7, f: (u, v, o) => {
    const w = fbm(u, v, 4, 3, 11), n = fbm(u, v, 24, 5, 12), a = noise(u * 9 + w * 2.2, v * 46 + w * 7, 1e6, 13), rip = sm(0.35, 0.85, a) * sm(0.35, 0.6, w), g = noise(u * 256, v * 256, 256, 14);
    o.h = w * 1.3 + n * 0.55 + rip * 0.3 + g * 0.05; const k = 0.8 + (n - 0.5) * 0.5 + rip * 0.07; o.r = cl(k * 0.985); o.g = cl(k * 0.995); o.b = cl(k * 1.01); o.m = 0; o.gl = h2(Math.floor(u * 1024), Math.floor(v * 1024), 15) > 0.996 ? 0.85 : 0.22 + n * 0.2;
  } },
  // clear old ice with cracks and bubbles
  ice: { n: 1024, bump: 5, f: (u, v, o) => {
    const w = fbm(u, v, 3, 4, 21), r = (p: number, s: number) => 1 - Math.abs(2 * fbm(u + w * 0.05, v, p, 4, s) - 1), c1 = sm(0.955, 0.998, r(3, 22)), c2 = sm(0.95, 0.995, r(7, 26)) * 0.6, n = fbm(u, v, 14, 5, 30), b = sm(0.8, 0.88, noise(u * 70, v * 70, 70, 34)) * sm(0.5, 0.7, w);
    o.h = w * 1.6 + n * 0.45 - c1 * 0.35 - c2 * 0.2; const k = 0.55 + w * 0.42 + (n - 0.5) * 0.3 + (c1 + c2) * 0.42 + b * 0.25; o.r = cl(k * 0.93); o.g = cl(k); o.b = cl(k * 1.04); o.m = 0; o.gl = cl(0.62 + (w - 0.5) * 0.5 - (c1 + c2) * 0.35 - b * 0.2);
  } },
  // soap foam: round bubbles of two sizes, pressed together
  foam: { n: 512, bump: 3.2, f: (u, v, o) => {
    const cells = (p: number, s: number) => { const x = u * p, y = v * p, X = Math.floor(x), Y = Math.floor(y); let h = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = ((X + i) % p + p) % p, b = ((Y + j) % p + p) % p, r = 0.42 + 0.5 * h2(a, b, s + 2), dx = X + i + 0.2 + 0.6 * h2(a, b, s) - x, dy = Y + j + 0.2 + 0.6 * h2(a, b, s + 1) - y, e = r * r - dx * dx - dy * dy; if (e > 0) h = Math.max(h, Math.sqrt(e)); } return h; };
    const a = cells(9, 61), b = cells(23, 65), c = cells(52, 69), n = fbm(u, v, 4, 3, 73); o.h = a * 0.9 + b * 0.42 + c * 0.16; const k = 0.8 + Math.min(0.2, a * 0.16 + b * 0.12 + c * 0.06) + (n - 0.5) * 0.06; o.r = cl(k * 0.985); o.g = cl(k); o.b = cl(k * 1.01); o.m = 0; o.gl = 0.3 + 0.2 * b;
  } },
  hull: { n: 1024, bump: 4, f: (u, v, o) => {
    // light detail for machines and ships: panel lines and scratches, colour comes from the vertices
    const a = Math.min(line(u * 3), line(v * 3 + (Math.floor(u * 3) & 1) * 0.5)) / 3, c = Math.min(line(u * 11 + 0.3), line(v * 7)) / 9;
    const e = sm(0.0012, 0.005, a), e2 = h2(Math.floor(u * 3), Math.floor(v * 3), 2) > 0.6 ? sm(0.0008, 0.003, c) : 1, n = fbm(u, v, 9, 5, 6), s = sm(0.72, 0.8, noise(u * 20 + n * 3, v * 260, 260, 5));
    o.h = e * 0.5 + e2 * 0.25 - s * 0.03; const k = (0.9 + (n - 0.5) * 0.22) * (0.5 + 0.5 * e) * (0.8 + 0.2 * e2) + s * 0.06; o.r = o.g = o.b = cl(k); o.m = 1; o.gl = 0.85 + (n - 0.5) * 0.3 - s * 0.15;
  } },
  // smooth paint: a little uneven, chipped here and there, dirt in broad patches
  enamel: { n: 512, bump: 2.2, f: (u, v, o) => { const n = fbm(u, v, 5, 5, 11), c = sm(0.79, 0.82, noise(u * 34, v * 34, 34, 12) * 0.62 + fbm(u, v, 40, 2, 13) * 0.42), p = fbm(u, v, 64, 2, 14); o.h = p * 0.1 - c * 0.35; const k = 0.93 + (n - 0.5) * 0.24 - c * 0.42; o.r = o.g = o.b = cl(k); o.m = 1; o.gl = 0.94 + (n - 0.5) * 0.26 - c * 0.5; } },
  // metal without panel lines: fine scratches in two directions, finger marks
  steel: { n: 1024, bump: 1.6, f: (u, v, o) => { const n = fbm(u, v, 6, 5, 21), a = sm(0.74, 0.86, noise(u * 14 + n * 2, v * 320, 320, 22)), b = sm(0.8, 0.9, noise(u * 300, v * 10 + n * 2, 300, 23)), s = sm(0.52, 0.72, fbm(u, v, 13, 3, 24)); o.h = n * 0.12 - (a + b) * 0.1; const k = 0.9 + (n - 0.5) * 0.2 - s * 0.05 + (a + b) * 0.05; o.r = o.g = o.b = cl(k); o.m = 1; o.gl = 0.96 + (n - 0.5) * 0.22 - (a + b) * 0.2 - s * 0.2; } },
  // felt and canvas: twill with loose fibers
  felt: { n: 512, bump: 3.4, f: (u, v, o) => { const t = Math.abs(fract((u + v) * 56) - 0.5) * 2, w = Math.abs(fract((u - v) * 56 + (Math.floor((u + v) * 56) % 2) * 0.5) - 0.5) * 2, f = fbm(u, v, 48, 3, 31), n = fbm(u, v, 5, 4, 32); o.h = t * 0.3 + w * 0.16 + f * 0.5; const k = 0.72 + t * 0.16 + (f - 0.5) * 0.34 + (n - 0.5) * 0.24 + w * 0.06; o.r = o.g = o.b = cl(k); o.m = 1; o.gl = 0.24 + (f - 0.5) * 0.14; } },
  // leather and wood: pores along the grain, worn edges
  hide: { n: 512, bump: 4, f: (u, v, o) => { const n = fbm(u, v, 6, 5, 41), g = fbm(u * 0.999, v, 30, 3, 42), l = noise(u * 10 + n * 1.5, v * 110, 110, 43), c = sm(0.62, 0.78, noise(u * 6 + n * 2, v * 70, 70, 44)); o.h = g * 0.5 + l * 0.22 - c * 0.2; const k = 0.8 + (n - 0.5) * 0.4 + (l - 0.5) * 0.22 - c * 0.16; o.r = cl(k * 1.02); o.g = cl(k * 0.99); o.b = cl(k * 0.95); o.m = 1; o.gl = 0.55 + (n - 0.5) * 0.3 - (g - 0.5) * 0.3 - c * 0.15; } },
};

export interface TexSet { color: pc.Texture; normal: pc.Texture; orm: pc.Texture }

function make(device: pc.GraphicsDevice, name: string, n: number, data: Uint8Array, srgb: boolean, clamp = false) {
  return new pc.Texture(device, { name, width: n, height: n, format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8, mipmaps: true, anisotropy: 8, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: clamp ? pc.ADDRESS_CLAMP_TO_EDGE : pc.ADDRESS_REPEAT, addressV: clamp ? pc.ADDRESS_CLAMP_TO_EDGE : pc.ADDRESS_REPEAT, levels: [data] });
}

export function paint(device: pc.GraphicsDevice, name: string, half = false): TexSet {
  const d = P[name], n = half ? d.n / 2 : d.n, N = n * n;
  const H = new Float32Array(N), C = new Uint8Array(N * 4), O = new Uint8Array(N * 4), Nm = new Uint8Array(N * 4);
  const o: Px = { h: 0, r: 0, g: 0, b: 0, gl: 0, m: 0 };
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    d.f((x + 0.5) / n, (y + 0.5) / n, o);
    H[i] = o.h; const k = i * 4;
    C[k] = cl(o.r) * 255; C[k + 1] = cl(o.g) * 255; C[k + 2] = cl(o.b) * 255; C[k + 3] = 255;
    O[k] = 255; O[k + 1] = cl(o.gl) * 255; O[k + 2] = cl(o.m) * 255; O[k + 3] = 255;
  }
  const s = d.bump * (n / 1024);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const l = H[y * n + ((x + n - 1) & (n - 1))], r = H[y * n + ((x + 1) & (n - 1))], b = H[((y + n - 1) & (n - 1)) * n + x], t = H[((y + 1) & (n - 1)) * n + x];
    const nx = (l - r) * s, ny = (b - t) * s, q = 1 / Math.sqrt(nx * nx + ny * ny + 1), k = i * 4;
    Nm[k] = (nx * q * 0.5 + 0.5) * 255; Nm[k + 1] = (ny * q * 0.5 + 0.5) * 255; Nm[k + 2] = (q * 0.5 + 0.5) * 255; Nm[k + 3] = 255;
  }
  return { color: make(device, name + '-c', n, C, true), normal: make(device, name + '-n', n, Nm, false), orm: make(device, name + '-o', n, O, false) };
}

function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d', { willReadFrequently: true })! }; }
function fromCanvas(device: pc.GraphicsDevice, name: string, c: HTMLCanvasElement, srgb = true, premul = false) {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height, out = new Uint8Array(w * h * 4);
  // rows bottom-up so that v = 0 is the lower edge
  for (let y = 0; y < h; y++) out.set(d.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  if (premul) for (let i = 0; i < out.length; i += 4) { const a = out[i + 3] / 255; out[i] *= a; out[i + 1] *= a; out[i + 2] *= a; }
  return new pc.Texture(device, { name, width: w, height: h, format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8, mipmaps: true, anisotropy: 8, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [out] });
}

export function signTexture(device: pc.GraphicsDevice, own: string[], rows: number) {
  const W = 1024, H = 4096, { c, g } = canvas(W, H);
  const h = H / rows;
  g.fillStyle = '#04110f'; g.fillRect(0, 0, W, H);
  [...SIGNS, ...own].slice(0, rows).forEach((s, i) => {
    const y = i * h, warn = /STAFF|DIVING|REFUNDS|BELT|DANGER|CAUTION|NO ENTRY|CLOSED/.test(s);
    g.save(); g.beginPath(); g.rect(0, y, W, h); g.clip();
    g.fillStyle = warn ? '#120802' : '#03100f'; g.fillRect(0, y, W, h);
    g.strokeStyle = warn ? '#8a4a10' : '#14716a'; g.lineWidth = 3; g.strokeRect(8, y + 7, W - 16, h - 14);
    g.fillStyle = warn ? '#ffb45a' : '#aef7ea'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let f = 70; do { g.font = `600 ${f}px "Futura","Century Gothic","Avenir Next","Trebuchet MS",sans-serif`; f -= 2; } while (g.measureText(s).width > W - 110);
    g.shadowColor = g.fillStyle; g.shadowBlur = 14; g.fillText(s, W / 2, y + h / 2 + 4);
    g.restore();
  });
  return fromCanvas(device, 'signs', c);
}

export function leafTexture(device: pc.GraphicsDevice) {
  const { c, g } = canvas(256, 256);
  const leaf = (x: number, y: number, a: number, l: number, w: number, col: string) => {
    g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(w, -l * 0.45, 0, -l); g.quadraticCurveTo(-w, -l * 0.45, 0, 0); g.fill();
    g.strokeStyle = 'rgba(200,230,140,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -l * 0.9); g.stroke(); g.restore();
  };
  const cols = ['#2f6b22', '#3f8a2c', '#59a236', '#2a5a28', '#6fb043'];
  for (let i = 0; i < 26; i++) { const t = i / 26; leaf(128 + Math.sin(i * 2.1) * 8, 250 - t * 175, (i % 2 ? 1 : -1) * (1.25 - t * 0.95) + Math.sin(i * 7) * 0.18, 92 - t * 34, 20, cols[i % 5]); }
  leaf(128, 90, 0, 84, 16, cols[4]);
  // bleed colour into transparent texels
  const t = fromCanvas(device, 'leaf', c); return t;
}

/** Sprite sheet for all effects: 4 x 4 cells. */
export const FX = { glow: 0, spark: 1, smoke: 2, ring: 3, scorch: 4, flare: 5, fire0: 6, fire1: 7, streak: 8, hex: 9, solid: 10, dot: 11, shard: 12, beam: 13, fire2: 14, fire3: 15 };
export function fxTexture(device: pc.GraphicsDevice) {
  const S = 256, N = S * 4, d = new Uint8Array(N * N * 4);
  const cell = (i: number, f: (x: number, y: number, r: number, u: number, v: number) => [number, number]) => {
    const ox = (i % 4) * S, oy = Math.floor(i / 4) * S;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const px = (x + 0.5) / S * 2 - 1, py = (y + 0.5) / S * 2 - 1, r = Math.hypot(px, py), edge = 1 - sm(0.9, 1, Math.max(Math.abs(px), Math.abs(py)));
      const [c, a] = f(px, py, r, (x + 0.5) / S, (y + 0.5) / S), k = ((oy + y) * N + ox + x) * 4;
      d[k] = d[k + 1] = d[k + 2] = cl(c * edge) * 255; d[k + 3] = cl(a * edge) * 255;
    }
  };
  const fire = (s: number) => (x: number, y: number, r: number, u: number, v: number): [number, number] => { const n = fbm(u, v, 5, 5, 20 + s), n2 = fbm(u, v, 9, 4, 40 + s), k = cl(1.25 - r * 1.3 - (n - 0.42) * 1.5); return [k * (0.35 + n2 * 0.95), k]; };
  cell(FX.glow, (_x, _y, r) => { const a = Math.pow(cl(1 - r), 2.4); return [a, a]; });
  cell(FX.spark, (x, y) => { const a = Math.pow(cl(1 - Math.abs(y) * 1.4), 3) * Math.pow(cl(1 - Math.abs(x)), 0.7); return [a, a]; });
  cell(FX.smoke, (_x, _y, r, u, v) => { const n = fbm(u, v, 5, 5, 3), a = cl((1 - r) * 1.5 - (n - 0.4) * 1.1) * 0.85; return [a * (0.55 + n * 0.6), a]; });
  cell(FX.ring, (_x, _y, r) => { const a = Math.exp(-Math.pow((r - 0.82) / 0.05, 2)) + Math.exp(-Math.pow((r - 0.72) / 0.14, 2)) * 0.3; return [a, a]; });
  cell(FX.scorch, (_x, _y, r, u, v) => { const n = fbm(u, v, 8, 5, 6), a = cl(1.15 - r * 1.5 - (n - 0.4) * 1.3); return [a * 0.03, a * 0.9]; });
  cell(FX.flare, (x, y, r) => { const a = Math.pow(cl(1 - r), 3) + Math.exp(-Math.abs(y) * 60) * Math.pow(cl(1 - Math.abs(x)), 2) * 0.8 + Math.exp(-Math.abs(x) * 60) * Math.pow(cl(1 - Math.abs(y)), 2) * 0.5; return [a, a]; });
  cell(FX.fire0, fire(0)); cell(FX.fire1, fire(1)); cell(FX.fire2, fire(2)); cell(FX.fire3, fire(3));
  cell(FX.streak, (x, y) => { const a = Math.exp(-y * y * 30) * sm(-1, 0.6, x) * (1 - sm(0.85, 1, x)); return [a, a]; });
  // one hexagonal tile: thin bright rim, faint pattern of smaller ones inside
  cell(FX.hex, (x, y) => { const h = (a: number, b: number) => Math.max(Math.abs(a), Math.abs(a) * 0.5 + Math.abs(b) * 0.866), o = h(x, y) / 0.93, rim = sm(0.78, 0.9, o) * (1 - sm(0.94, 1, o)), k = 5, X = x * k, Y = (y * k) / 1.732; const A = [fract(X) - 0.5, (fract(Y) - 0.5) * 1.732], B = [fract(X + 0.5) - 0.5, (fract(Y + 0.5) - 0.5) * 1.732], c = Math.hypot(A[0], A[1]) < Math.hypot(B[0], B[1]) ? A : B, small = sm(0.4, 0.5, h(c[0], c[1])), a = o > 1 ? 0 : rim + 0.13 + small * 0.2 * sm(0.1, 0.9, o); return [cl(a), cl(a)]; });
  cell(FX.solid, (_x, y) => { const a = 1 - sm(0.62, 0.86, Math.abs(y)); return [a, a]; });
  cell(FX.dot, (_x, _y, r) => { const a = 1 - sm(0.55, 0.75, r); return [a, a]; });
  cell(FX.shard, (x, y) => { const a = Math.abs(x) * 1.2 + Math.abs(y) * 2.2 < 0.95 ? 1 : 0; return [a * (0.6 + 0.4 * (y > 0 ? 1 : 0)), a]; });
  cell(FX.beam, (_x, y) => { const a = Math.exp(-y * y * 90) + Math.exp(-y * y * 9) * 0.28; return [a, a]; });
  return new pc.Texture(device, { name: 'fx', width: N, height: N, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [d] });
}

/** Sky seen through the glass roof: a pale giant planet, its rings and stars. Cube faces in +X -X +Y -Y +Z -Z order. n: size of the soft parts, the stars are drawn into pictures of twice that size. */
export function skyCube(device: pc.GraphicsDevice, sun: [number, number, number], n = 512, haze = 1, planet = true) {
  const N = n * 2, soft: Float32Array[] = [];
  const pd = norm3([-0.42, 0.78, -0.46]), pr = 0.5;
  const ux = norm3(cr3(pd, [0, 1, 0.2])), uy = cr3(ux, pd);
  for (let f = 0; f < 6; f++) {
    const d = new Float32Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const a = ((x + 0.5) / n) * 2 - 1, e = ((y + 0.5) / n) * 2 - 1;
      const v = norm3([[1, -e, -a], [-1, -e, a], [a, 1, e], [a, -1, -e], [a, -e, 1], [-a, -e, -1]][f] as any);
      const base = planet ? 1 : 0.16; let r = 0.02 * base, g = 0.035 * base, b = 0.07 * base, clear = 1;
      const hz = Math.pow(cl(1 - Math.abs(v[1]) * 1.3), 3) * haze; r += hz * 0.2; g += hz * 0.32; b += hz * 0.42;
      const px = dot3(v, ux) / pr, py = dot3(v, uy) / pr, c = dot3(v, pd);
      if (planet && c > 0) {
        const R = Math.hypot(px, py);
        const ry = py * 3.6 + px * 0.5, rr = Math.hypot(px, ry), front = py < 0;
        const ring = rr > 1.25 && rr < 2.05 ? (0.35 + 0.65 * noise(rr * 38, 1, 256, 2)) * sm(1.25, 1.32, rr) * (1 - sm(1.95, 2.05, rr)) : 0;
        if (R < 1) {
          const z = Math.sqrt(1 - R * R), bnd = noise(4, py * 9 + Math.sin(px * 3 + py * 5) * 0.35 + 20, 64, 7), nl = cl(z * 0.45 + px * 0.55 + py * 0.5 + 0.12), k = nl * (1 - sm(0.97, 1, R));
          const w = sm(0.96, 1, R); r = r * w + (0.95 - bnd * 0.35) * k; g = g * w + (0.72 - bnd * 0.24) * k; b = b * w + (0.52 - bnd * 0.05) * k; clear = w;
        }
        if (ring > 0 && (R > 1 || front)) { r = r * (1 - ring * 0.7) + ring * 0.75; g = g * (1 - ring * 0.7) + ring * 0.66; b = b * (1 - ring * 0.7) + ring * 0.55; clear *= 1 - ring; }
      }
      const s = -(v[0] * sun[0] + v[1] * sun[1] + v[2] * sun[2]); const gl = Math.pow(cl(s), 900) * 6 + Math.pow(cl(s), 60) * 0.5 + Math.pow(cl(s), 8) * 0.12;
      const k = (y * n + x) * 4; d[k] = r + gl; d[k + 1] = g + gl * 0.93; d[k + 2] = b + gl * 0.8; d[k + 3] = clear * cl(1 - gl * 3);
    }
    soft.push(d);
  }
  // twice the size, smooth in between
  const big = soft.map((d) => {
    const o = new Float32Array(N * N * 4); for (let y = 0; y < N; y++) { const fy = Math.min(n - 1, Math.max(0, y / 2 - 0.25)), y0 = Math.floor(fy), y1 = Math.min(n - 1, y0 + 1), ty = fy - y0; for (let x = 0; x < N; x++) { const fx = Math.min(n - 1, Math.max(0, x / 2 - 0.25)), x0 = Math.floor(fx), x1 = Math.min(n - 1, x0 + 1), tx = fx - x0, a = (y0 * n + x0) * 4, b = (y0 * n + x1) * 4, c = (y1 * n + x0) * 4, e = (y1 * n + x1) * 4, k = (y * N + x) * 4; for (let q = 0; q < 4; q++) o[k + q] = (d[a + q] * (1 - tx) + d[b + q] * tx) * (1 - ty) + (d[c + q] * (1 - tx) + d[e + q] * tx) * ty; } }
    return o;
  });
  // stars: small round points, few bright ones, most of them faint, slightly blue or orange
  for (let i = 0; i < 5200; i++) {
    const z = h2(i, 1, 5) * 2 - 1, w = h2(i, 2, 5) * Math.PI * 2, q = Math.sqrt(1 - z * z), v: T3 = [q * Math.cos(w), z, q * Math.sin(w)], m = v.map(Math.abs), ax = m[0] >= m[1] && m[0] >= m[2] ? 0 : m[1] >= m[2] ? 1 : 2, f = ax * 2 + (v[ax] < 0 ? 1 : 0), l = m[ax];
    const a = [-v[2], v[2], v[0], v[0], v[0], -v[0]][f] / l, e = [-v[1], -v[1], v[2], -v[2], -v[1], -v[1]][f] / l, X = ((a + 1) / 2) * N - 0.5, Y = ((e + 1) / 2) * N - 0.5;
    const pow = 0.1 + 1.9 * Math.pow(h2(i, 3, 5), 9), size = (0.5 + 0.4 * Math.min(1, pow)) * (N / 1024), t = h2(i, 4, 5), o = big[f], c0 = o[(Math.min(N - 1, Math.max(0, Math.round(Y))) * N + Math.min(N - 1, Math.max(0, Math.round(X)))) * 4 + 3];
    for (let y = Math.max(0, Math.floor(Y - 2)); y <= Math.min(N - 1, Y + 3); y++) for (let x = Math.max(0, Math.floor(X - 2)); x <= Math.min(N - 1, X + 3); x++) { const g = Math.exp(-((x - X) ** 2 + (y - Y) ** 2) / (2 * Math.max(0.45, size) ** 2)) * pow * c0, k = (y * N + x) * 4; o[k] += g * (0.75 + t * 0.35); o[k + 1] += g * 0.88; o[k + 2] += g * (1.15 - t * 0.4); }
  }
  const faces = big.map((o) => { const d = new Uint8Array(N * N * 4); for (let k = 0; k < d.length; k += 4) { d[k] = Math.sqrt(cl(o[k])) * 255; d[k + 1] = Math.sqrt(cl(o[k + 1])) * 255; d[k + 2] = Math.sqrt(cl(o[k + 2])) * 255; d[k + 3] = 255; } return d; });
  return new pc.Texture(device, { name: 'sky', width: N, height: N, cubemap: true, format: pc.PIXELFORMAT_SRGBA8, mipmaps: true, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [faces] as any });
}
type T3 = [number, number, number];
const dot3 = (a: T3, b: T3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cr3 = (a: T3, b: T3): T3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a: T3): T3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
