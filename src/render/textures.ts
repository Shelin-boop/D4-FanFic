import * as pc from 'playcanvas';
import { SIGNS } from '../level/materials';

// All surfaces are painted by code at load time: nothing to download, nothing borrowed.

const fract = (x: number) => x - Math.floor(x);
const cl = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const sm = (a: number, b: number, x: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const h2 = (x: number, y: number, s = 0) => { let n = (x * 374761393 + y * 668265263 + s * 1274126177) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
/** value noise that repeats every p cells */
function noise(x: number, y: number, p: number, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % p) + p) % p, y0 = ((yi % p) + p) % p, x1 = (x0 + 1) % p, y1 = (y0 + 1) % p;
  const a = h2(x0, y0, s), b = h2(x1, y0, s), c = h2(x0, y1, s), d = h2(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(u: number, v: number, p: number, oct: number, s = 0) {
  let a = 0.5, r = 0, t = 0;
  for (let i = 0; i < oct; i++) { r += a * noise(u * p, v * p, p, s + i); t += a; a *= 0.5; p *= 2; }
  return r / t;
}
/** distance from a repeating grid line, in cells */
const line = (x: number) => Math.abs(fract(x + 0.5) - 0.5);

type Px = { h: number; r: number; g: number; b: number; gl: number; m: number };
type Fn = (u: number, v: number, o: Px) => void;

const P: Record<string, { n: number; bump: number; f: Fn }> = {
  panel: { n: 1024, bump: 7, f: (u, v, o) => {
    const row = Math.floor(v * 4), uu = u * 2 + (row % 2) * 0.5, cx = Math.floor(uu) & 1;
    const dx = line(uu) * 2, dy = line(v * 4) * 1; // metres to the seam
    const seam = Math.min(dx, dy), e = sm(0.008, 0.035, seam), g = sm(0.0, 0.012, seam);
    const t = h2(cx, row, 3), n = fbm(u, v, 8, 5, 1), fine = noise(u * 256, v * 256, 256, 9);
    const bolt = Math.hypot(Math.abs(fract(uu) - 0.5) * 2 - 0.9, (Math.abs(fract(v * 4) - 0.5) - 0.41) * 1);
    const bl = 1 - sm(0.018, 0.026, bolt);
    o.h = e * 0.7 + bl * 0.35 + fine * 0.012 + n * 0.05;
    const c = 0.86 + t * 0.06 + (n - 0.5) * 0.1 - (1 - g) * 0.55 - (1 - e) * 0.12;
    o.r = 0.93 * c; o.g = 0.885 * c; o.b = 0.8 * c;
    if (bl > 0.1) { o.r = o.r * (1 - bl) + 0.75 * bl; o.g = o.g * (1 - bl) + 0.58 * bl; o.b = o.b * (1 - bl) + 0.3 * bl; }
    o.m = bl; o.gl = 0.6 + (n - 0.5) * 0.25 + t * 0.08 - (1 - e) * 0.2;
  } },
  tile: { n: 1024, bump: 3, f: (u, v, o) => {
    const x = u * 4, y = v * 4, cx = Math.floor(x), cy = Math.floor(y);
    const e = sm(0.006, 0.014, Math.min(line(x), line(y)));
    // terrazzo chips
    let bd = 9, id = 0; const q = 56, px = u * q, py = v * q, ix = Math.floor(px), iy = Math.floor(py);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const gx = ((ix + a) % q + q) % q, gy = ((iy + b) % q + q) % q; const d = Math.hypot(ix + a + h2(gx, gy, 5) - px, iy + b + h2(gx, gy, 6) - py) + h2(gx, gy, 7) * 0.45; if (d < bd) { bd = d; id = h2(gx, gy, 8); } }
    const chip = 1 - sm(0.36, 0.42, bd), n = fbm(u, v, 6, 4, 2), t = h2(cx & 3, cy & 3, 1);
    let r = 0.8, g = 0.76, b = 0.68;
    if ((cx + cy) & 1) { r = 0.68; g = 0.65; b = 0.59; }
    const cr = id < 0.3 ? [0.28, 0.45, 0.45] : id < 0.55 ? [0.62, 0.42, 0.26] : id < 0.8 ? [0.93, 0.9, 0.85] : [0.3, 0.26, 0.24];
    r += (cr[0] - r) * chip; g += (cr[1] - g) * chip; b += (cr[2] - b) * chip;
    const s = (0.92 + t * 0.08 + (n - 0.5) * 0.12) * (0.45 + 0.55 * e);
    o.r = r * s; o.g = g * s; o.b = b * s; o.h = e; o.gl = (0.86 - n * 0.14) * (0.5 + 0.5 * e); o.m = 0;
  } },
  brass: { n: 512, bump: 3, f: (u, v, o) => {
    const br = noise(u * 8, v * 256, 256, 1) * 0.6 + noise(u * 16, v * 512, 512, 2) * 0.4, n = fbm(u, v, 6, 4, 3);
    const e = sm(0.004, 0.02, Math.min(line(v * 2) * 1, line(u * 1) * 2));
    o.h = e * 0.6 + br * 0.03; const c = 0.86 + br * 0.12 + (n - 0.5) * 0.24 - (1 - e) * 0.4;
    o.r = 0.86 * c; o.g = 0.66 * c; o.b = 0.36 * c; o.m = 1; o.gl = 0.68 + (n - 0.5) * 0.3 + br * 0.06;
  } },
  dark: { n: 1024, bump: 8, f: (u, v, o) => {
    const x = u * 2, y = v * 2, cx = Math.floor(x), cy = Math.floor(y), fx = fract(x), fy = fract(y), t = h2(cx, cy, 2);
    const s = Math.min(line(x), line(y)) * 2, e = sm(0.012, 0.04, s);
    const n = fbm(u, v, 8, 5, 4), sc = noise(u * 40 + n * 6, v * 300, 300, 5);
    let h = e * 0.8, dark = 0;
    if ((cx + cy) % 2 === 0) { // louvre block
      const ix = sm(0.14, 0.17, fx) * (1 - sm(0.83, 0.86, fx)), iy = sm(0.2, 0.23, fy) * (1 - sm(0.77, 0.8, fy)), k = ix * iy;
      const l = fract(fy * 14); h -= k * (0.2 + 0.6 * sm(0, 0.8, l)) ; dark = k * sm(0.45, 0.95, l) * 0.75;
    } else { // raised cross ribs
      const r = Math.max(1 - sm(0.03, 0.05, Math.abs(fx - 0.5)), 1 - sm(0.03, 0.05, Math.abs(fy - 0.5))) * sm(0.05, 0.09, Math.min(fx, 1 - fx, fy, 1 - fy)); h += r * 0.5;
    }
    const rv = Math.hypot(Math.abs(fx - 0.5) - 0.44, Math.abs(fy - 0.5) - 0.44), rb = 1 - sm(0.012, 0.02, rv); h += rb * 0.4;
    const wear = sm(0.6, 0.75, n) * 0.5 + (1 - e) * sm(0.4, 0.7, n) * 0.8, rust = sm(0.62, 0.8, fbm(u, v, 5, 4, 14));
    let c = 0.33 + t * 0.06 + (n - 0.5) * 0.12 + sc * 0.03; c *= 1 - dark; c *= 0.5 + 0.5 * sm(0, 0.02, s);
    o.r = c * 0.94 + wear * 0.12 + rust * 0.16; o.g = c * 1.0 + wear * 0.12 + rust * 0.06; o.b = c * 1.1 + wear * 0.12;
    o.h = h + n * 0.05; o.m = cl(0.75 - rust * 0.7); o.gl = 0.5 + (n - 0.5) * 0.4 + wear * 0.2 - rust * 0.25 - dark * 0.3;
  } },
  teal: { n: 1024, bump: 7, f: (u, v, o) => {
    // glazed fish-scale tiles
    const S = 8; let x = u * S, y = v * S * 2, best = -1, bx = 0, by = 0, d = 0;
    for (let k = 2; k >= 0 && best < 0; k--) { const ry = Math.floor(y) + k - 1, ox = ry & 1 ? 0.5 : 0, cx = Math.floor(x - ox) + 0.5 + ox, dd = Math.hypot(x - cx, (y - ry) * 0.5); if (dd < 0.5 && y >= ry - 1) { best = k; bx = Math.floor(cx); by = ry; d = dd; } }
    if (best < 0) { bx = Math.floor(x); by = Math.floor(y); d = 0.49; }
    x = ((bx % S) + S) % S; y = ((by % (S * 2)) + S * 2) % (S * 2);
    const t = h2(x, y, 4), e = 1 - sm(0.43, 0.485, d), n = fbm(u, v, 10, 4, 6);
    o.h = e * (0.75 + (0.5 - d) * 0.5) + t * 0.12; const c = (0.55 + t * 0.4 + (n - 0.5) * 0.3) * (0.35 + 0.65 * e);
    const gold = t > 0.93 ? 1 : 0;
    o.r = c * (0.14 + gold * 0.75); o.g = c * (0.56 + gold * 0.1); o.b = c * (0.58 - gold * 0.3); o.m = gold; o.gl = (0.84 - n * 0.16) * (0.5 + 0.5 * e);
  } },
  hazard: { n: 512, bump: 4, f: (u, v, o) => {
    const s = fract((u + v) * 2), k = sm(0.48, 0.5, s) * (1 - sm(0.98, 1, s)), n = fbm(u, v, 8, 5, 8), w = sm(0.56, 0.68, n);
    const e = sm(0.01, 0.03, Math.min(line(u), line(v)) * 2);
    let r = 0.1 + k * 0.78, g = 0.1 + k * 0.5, b = 0.1 - k * 0.04; r += (0.26 - r) * w; g += (0.25 - g) * w; b += (0.25 - b) * w;
    const c = (0.85 + n * 0.25) * (0.4 + 0.6 * e); o.r = r * c; o.g = g * c; o.b = b * c; o.h = e * 0.7 - w * 0.12 + n * 0.05; o.m = w * 0.8; o.gl = 0.5 + w * 0.12 - n * 0.2;
  } },
  grate: { n: 512, bump: 8, f: (u, v, o) => {
    const a = 1 - sm(0.1, 0.16, line(u * 16)), b = 1 - sm(0.16, 0.2, line(v * 5)), f = 1 - sm(0.02, 0.04, Math.min(line(u), line(v)));
    const k = Math.max(a, b * 0.85, f), n = fbm(u, v, 8, 4, 11);
    o.h = k; const c = 0.04 + k * (0.36 + n * 0.16); o.r = c; o.g = c * 1.02; o.b = c * 1.06; o.m = 0.2 + k * 0.7; o.gl = 0.25 + k * 0.3 + (n - 0.5) * 0.2;
  } },
  wood: { n: 1024, bump: 5, f: (u, v, o) => {
    const k = 20, i = Math.floor(u * k), f = fract(u * k), e = sm(0.03, 0.12, Math.min(f, 1 - f)), t = h2(i, 0, 3);
    const g = noise(u * 160 + fbm(u, v, 4, 3, 7) * 8, v * 6 + t * 20, 160, 4), g2 = noise(u * 600, v * 14, 600, 5);
    const c = (0.62 + t * 0.3 + (g - 0.5) * 0.42 + (g2 - 0.5) * 0.16) * (0.22 + 0.78 * e);
    o.r = c * 0.8; o.g = c * 0.5; o.b = c * 0.29; o.h = e + g * 0.05; o.m = 0; o.gl = (0.62 + (g - 0.5) * 0.2) * (0.4 + 0.6 * e);
  } },
  rubber: { n: 512, bump: 8, f: (u, v, o) => {
    const r = Math.sin(v * Math.PI * 2 * 10) * 0.5 + 0.5, e = 1 - sm(0.01, 0.02, line(v * 2)), n = fbm(u, v, 12, 4, 2), c = 0.14 + n * 0.08 + r * 0.05;
    o.h = r * 0.7 - e * 0.5; o.r = c; o.g = c; o.b = c * 1.05; o.m = 0; o.gl = 0.3 + n * 0.2;
  } },
  cloth: { n: 256, bump: 3, f: (u, v, o) => {
    const w = (Math.sin(u * Math.PI * 2 * 64) + Math.sin(v * Math.PI * 2 * 64)) * 0.25 + 0.5, s = fract(u * 4) < 0.5 ? 1 : 0, c = 0.75 + w * 0.25;
    o.h = w; o.r = (s ? 0.92 : 0.8) * c; o.g = (s ? 0.9 : 0.2) * c; o.b = (s ? 0.84 : 0.17) * c; o.m = 0; o.gl = 0.18;
  } },
  case: { n: 512, bump: 5, f: (u, v, o) => {
    const n = fbm(u, v, 24, 4, 3), st = Math.min(Math.abs(u - 0.25), Math.abs(u - 0.75)), k = 1 - sm(0.045, 0.05, st), b = k * (1 - sm(0.03, 0.035, Math.abs(v - 0.5)));
    const e = sm(0.01, 0.03, Math.min(u, 1 - u, v, 1 - v)), c = 0.75 + (n - 0.5) * 0.6;
    o.r = (k ? 0.2 : 0.58) * c; o.g = (k ? 0.11 : 0.31) * c; o.b = (k ? 0.07 : 0.17) * c;
    if (b > 0.5) { o.r = 0.85; o.g = 0.68; o.b = 0.36; }
    o.h = n * 0.25 + k * 0.35 + b * 0.3 + e * 0.4; o.m = b; o.gl = 0.45 + b * 0.25 + (n - 0.5) * 0.2;
  } },
  water: { n: 512, bump: 5, f: (u, v, o) => { const n = fbm(u, v, 4, 4, 1) * 0.6 + Math.sin((u * 3 + v * 2) * Math.PI * 2 + fbm(u, v, 3, 3, 5) * 6) * 0.2 + 0.2; o.h = n; o.r = 0.12; o.g = 0.42; o.b = 0.46; o.gl = 0.97; o.m = 0; } },
  hull: { n: 1024, bump: 4, f: (u, v, o) => {
    // light detail for machines and ships: panel lines and scratches, colour comes from the vertices
    const a = Math.min(line(u * 3), line(v * 3 + (Math.floor(u * 3) & 1) * 0.5)) / 3, c = Math.min(line(u * 11 + 0.3), line(v * 7)) / 9;
    const e = sm(0.0012, 0.005, a), e2 = h2(Math.floor(u * 3), Math.floor(v * 3), 2) > 0.6 ? sm(0.0008, 0.003, c) : 1, n = fbm(u, v, 9, 5, 6), s = sm(0.72, 0.8, noise(u * 20 + n * 3, v * 260, 260, 5));
    o.h = e * 0.5 + e2 * 0.25 - s * 0.03; const k = (0.9 + (n - 0.5) * 0.22) * (0.5 + 0.5 * e) * (0.8 + 0.2 * e2) + s * 0.06; o.r = o.g = o.b = cl(k); o.m = 1; o.gl = 0.85 + (n - 0.5) * 0.3 - s * 0.15;
  } },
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
export const PAINTED = Object.keys(P);

function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return { c, g: c.getContext('2d', { willReadFrequently: true })! }; }
function fromCanvas(device: pc.GraphicsDevice, name: string, c: HTMLCanvasElement, srgb = true, premul = false) {
  const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data, w = c.width, h = c.height, out = new Uint8Array(w * h * 4);
  // rows bottom-up so that v = 0 is the lower edge
  for (let y = 0; y < h; y++) out.set(d.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  if (premul) for (let i = 0; i < out.length; i += 4) { const a = out[i + 3] / 255; out[i] *= a; out[i + 1] *= a; out[i + 2] *= a; }
  return new pc.Texture(device, { name, width: w, height: h, format: srgb ? pc.PIXELFORMAT_SRGBA8 : pc.PIXELFORMAT_RGBA8, mipmaps: true, anisotropy: 8, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [out] });
}

export function signTexture(device: pc.GraphicsDevice) {
  const W = 1024, R = 96, { c, g } = canvas(W, 2048);
  const h = 2048 / SIGNS.length;
  g.fillStyle = '#04110f'; g.fillRect(0, 0, W, 2048); void R;
  SIGNS.forEach((s, i) => {
    const y = i * h, warn = /STAFF|DIVING|REFUNDS|BELT/.test(s);
    g.save(); g.beginPath(); g.rect(0, y, W, h); g.clip();
    g.fillStyle = warn ? '#120802' : '#03100f'; g.fillRect(0, y, W, h);
    g.strokeStyle = warn ? '#8a4a10' : '#14716a'; g.lineWidth = 3; g.strokeRect(10, y + 10, W - 20, h - 20);
    g.fillStyle = warn ? '#ffb45a' : '#aef7ea'; g.textAlign = 'center'; g.textBaseline = 'middle';
    let f = 84; do { g.font = `600 ${f}px "Futura","Century Gothic","Avenir Next","Trebuchet MS",sans-serif`; f -= 2; } while (g.measureText(s).width > W - 110);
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
  cell(FX.hex, (x, y, r, u, v) => { const q = Math.abs(fract(u * 7 + (Math.floor(v * 8) % 2) * 0.5) - 0.5), w = Math.abs(fract(v * 8) - 0.5), a = (sm(0.38, 0.5, Math.max(q, w)) * 0.8 + 0.2) * cl(1.05 - r * 1.05); void x; void y; return [a, a]; });
  cell(FX.solid, (_x, y) => { const a = 1 - sm(0.62, 0.86, Math.abs(y)); return [a, a]; });
  cell(FX.dot, (_x, _y, r) => { const a = 1 - sm(0.55, 0.75, r); return [a, a]; });
  cell(FX.shard, (x, y) => { const a = Math.abs(x) * 1.2 + Math.abs(y) * 2.2 < 0.95 ? 1 : 0; return [a * (0.6 + 0.4 * (y > 0 ? 1 : 0)), a]; });
  cell(FX.beam, (_x, y) => { const a = Math.exp(-y * y * 90) + Math.exp(-y * y * 9) * 0.28; return [a, a]; });
  return new pc.Texture(device, { name: 'fx', width: N, height: N, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [d] });
}

/** Sky seen through the glass roof: a pale giant planet, its rings and stars. Cube faces in +X -X +Y -Y +Z -Z order. */
export function skyCube(device: pc.GraphicsDevice, sun: [number, number, number], n = 512) {
  const faces: Uint8Array[] = [];
  const pd = norm3([-0.42, 0.78, -0.46]), pr = 0.5;
  const ux = norm3(cr3(pd, [0, 1, 0.2])), uy = cr3(ux, pd);
  for (let f = 0; f < 6; f++) {
    const d = new Uint8Array(n * n * 4);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const a = ((x + 0.5) / n) * 2 - 1, e = ((y + 0.5) / n) * 2 - 1;
      const v = norm3([[1, -e, -a], [-1, -e, a], [a, 1, e], [a, -1, -e], [a, -e, 1], [-a, -e, -1]][f] as any);
      let r = 0.02, g = 0.035, b = 0.07;
      const hz = Math.pow(cl(1 - Math.abs(v[1]) * 1.3), 3); r += hz * 0.2; g += hz * 0.32; b += hz * 0.42;
      const sx = Math.floor((v[0] / (Math.abs(v[1]) + 1.2)) * 260), sy = Math.floor((v[2] / (Math.abs(v[1]) + 1.2)) * 260), st = h2(sx, sy, 3);
      if (st > 0.985) { const k = (st - 0.985) * 60; r += k * 0.8; g += k * 0.85; b += k; }
      const px = dot3(v, ux) / pr, py = dot3(v, uy) / pr, c = dot3(v, pd);
      if (c > 0) {
        const R = Math.hypot(px, py);
        const ry = py * 3.6 + px * 0.5, rr = Math.hypot(px, ry), front = py < 0;
        const ring = rr > 1.25 && rr < 2.05 ? (0.35 + 0.65 * noise(rr * 38, 1, 256, 2)) * sm(1.25, 1.32, rr) * (1 - sm(1.95, 2.05, rr)) : 0;
        if (R < 1) {
          const z = Math.sqrt(1 - R * R), bnd = noise(4, py * 9 + Math.sin(px * 3 + py * 5) * 0.35 + 20, 64, 7), nl = cl(z * 0.45 + px * 0.55 + py * 0.5 + 0.12), k = nl * (1 - sm(0.97, 1, R));
          const w = sm(0.96, 1, R); r = r * w + (0.95 - bnd * 0.35) * k; g = g * w + (0.72 - bnd * 0.24) * k; b = b * w + (0.52 - bnd * 0.05) * k;
        }
        if (ring > 0 && (R > 1 || front)) { r = r * (1 - ring * 0.7) + ring * 0.75; g = g * (1 - ring * 0.7) + ring * 0.66; b = b * (1 - ring * 0.7) + ring * 0.55; }
      }
      const s = -(v[0] * sun[0] + v[1] * sun[1] + v[2] * sun[2]); const gl = Math.pow(cl(s), 900) * 6 + Math.pow(cl(s), 60) * 0.5 + Math.pow(cl(s), 8) * 0.12;
      r += gl; g += gl * 0.93; b += gl * 0.8;
      const k = (y * n + x) * 4; d[k] = Math.sqrt(cl(r)) * 255; d[k + 1] = Math.sqrt(cl(g)) * 255; d[k + 2] = Math.sqrt(cl(b)) * 255; d[k + 3] = 255;
    }
    faces.push(d);
  }
  return new pc.Texture(device, { name: 'sky', width: n, height: n, cubemap: true, format: pc.PIXELFORMAT_SRGBA8, mipmaps: true, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [faces] as any });
}
type T3 = [number, number, number];
const dot3 = (a: T3, b: T3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cr3 = (a: T3, b: T3): T3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm3 = (a: T3): T3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
