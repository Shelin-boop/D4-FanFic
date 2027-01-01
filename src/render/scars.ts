import * as pc from 'playcanvas';
import { Rng, V3, clamp, cross, v3 } from '../core/math';
import { MATS, type Mat } from '../level/materials';
import type { World } from '../sim/world';
import { fbm, h2, noise } from './textures';

/** What a surface is made of, as far as holes are concerned. */
export type Stuff = 'stone' | 'wood' | 'metal' | 'glass' | 'soft' | 'leaf' | 'powder';
export const CELLS: Record<string, number[]> = { stone: [0, 1, 2], stoneBig: [3], wood: [4, 5], woodBig: [6], scrape: [7], metal: [8, 9], metalBig: [10], soft: [11], softBig: [12], powder: [13], powderBig: [13], blast: [14, 15] };

// Marks multiply what is already in the picture: a hole takes the light of its place, moving lamps and shadows included, without being lit itself.
const VG = `
attribute vec3 aPos; attribute vec2 aUv; attribute vec4 aCol; attribute vec3 aDir;
uniform mat4 matrix_viewProjection; uniform vec3 uCam; varying vec2 vUv; varying vec4 vCol; varying vec3 vDir; varying float vFar;
void main(void) { vec3 e = uCam - aPos; float d = length(e); gl_Position = matrix_viewProjection * vec4(aPos + e * (0.0016 + 0.0012 / max(d, 0.1)), 1.0); vUv = aUv; vCol = aCol; vDir = aDir; vFar = d; }`;
const FG = `
varying vec2 vUv; varying vec4 vCol; varying vec3 vDir; varying float vFar; uniform sampler2D scarMap;
void main(void) { vec4 t = texture2D(scarMap, vUv); vec2 n = t.xy * 2.0 - 1.0; float z = sqrt(max(0.0, 1.0 - dot(n, n))), a = t.a * vDir.z * (1.0 - smoothstep(48.0, 64.0, vFar));
  vec3 c = mix(vec3(0.05, 0.045, 0.04), vCol.rgb, t.b * (1.0 - vCol.a * (1.0 - smoothstep(0.0, 0.8, t.b)))) * clamp(z * 0.9 + 0.1 + dot(n, vDir.xy), 0.12, 2.4); gl_FragColor = vec4(mix(vec3(1.0), c, a) * 0.5, 1.0); }`;
const VW = `
attribute aPos: vec3f;
attribute aUv: vec2f;
attribute aCol: vec4f;
attribute aDir: vec3f;
uniform matrix_viewProjection: mat4x4f;
uniform uCam: vec3f;
varying vUv: vec2f;
varying vCol: vec4f;
varying vDir: vec3f;
varying vFar: f32;
@vertex fn vertexMain(input: VertexInput) -> VertexOutput { var output: VertexOutput; let e: vec3f = uniform.uCam - input.aPos; let d: f32 = length(e); output.position = uniform.matrix_viewProjection * vec4f(input.aPos + e * (0.0016 + 0.0012 / max(d, 0.1)), 1.0); output.vUv = input.aUv; output.vCol = input.aCol; output.vDir = input.aDir; output.vFar = d; return output; }`;
const FW = `
varying vUv: vec2f;
varying vCol: vec4f;
varying vDir: vec3f;
varying vFar: f32;
var scarMap: texture_2d<f32>;
var scarMapSampler: sampler;
@fragment fn fragmentMain(input: FragmentInput) -> FragmentOutput { var output: FragmentOutput; let t: vec4f = textureSample(scarMap, scarMapSampler, input.vUv); let n: vec2f = t.xy * 2.0 - 1.0; let z: f32 = sqrt(max(0.0, 1.0 - dot(n, n))); let a: f32 = t.a * input.vDir.z * (1.0 - smoothstep(48.0, 64.0, input.vFar));
  let c: vec3f = mix(vec3f(0.05, 0.045, 0.04), input.vCol.rgb, t.b * (1.0 - input.vCol.a * (1.0 - smoothstep(0.0, 0.8, t.b)))) * clamp(z * 0.9 + 0.1 + dot(n, input.vDir.xy), 0.12, 2.4); output.color = vec4f(mix(vec3f(1.0), c, a) * 0.5, 1.0); return output; }`;

const sm = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, cl = (x: number) => clamp(x, 0, 1), TAU = Math.PI * 2;
/** height, brightness of what the hole lays bare (0 soot, 1 fresh), cover */
type Spot = [number, number, number]; const NONE: Spot = [0, 1, 0];

/** Sixteen kinds of damage: red and green slope, blue fresh or burnt, alpha cover. */
export function scarPicture() {
  const S = 256, N = S * 4, d = new Uint8Array(N * N * 4), H = new Float32Array(S * S), R = new Rng(77);
  const cell = (i: number, bump: number, f: (x: number, y: number, r: number, a: number, s: number) => Spot) => {
    const ox = (i % 4) * S, oy = (i >> 2) * S; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const px = ((x + 0.5) / S) * 2 - 1, py = ((y + 0.5) / S) * 2 - 1, r = Math.hypot(px, py), e = 1 - sm(0.84, 0.97, r), [h, b, a] = e > 0 ? f(px, py, r, Math.atan2(py, px) / TAU + 0.5, i * 17) : NONE, k = ((oy + y) * N + ox + x) * 4; H[y * S + x] = h * e; d[k + 2] = cl(b) * 255; d[k + 3] = cl(a) * e * 255; }
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const g = (X: number, Y: number) => H[Math.min(S - 1, Math.max(0, Y)) * S + Math.min(S - 1, Math.max(0, X))], dx = (g(x - 1, y) - g(x + 1, y)) * bump * 18, dy = (g(x, y - 1) - g(x, y + 1)) * bump * 18, l = 1 / Math.hypot(dx, dy, 1), k = ((oy + y) * N + ox + x) * 4; d[k] = (dx * l * 0.5 + 0.5) * 255; d[k + 1] = (dy * l * 0.5 + 0.5) * 255; }
  };
  const ring = (a: number, p: number, s: number) => noise(a * p, s * 3.7, p, s), F = (x: number, y: number, p: number, s: number, o = 4) => fbm(x * 0.5 + 0.5, y * 0.5 + 0.5, p, o, s);
  /** branching cracks: list of short lines */
  const web = (n: number, r0: number, r1: number) => { const l: number[][] = [], go = (x: number, y: number, a: number, len: number, w: number) => { while (len > 0) { const s = R.range(0.05, 0.13), X = x + Math.cos(a) * s, Y = y + Math.sin(a) * s; l.push([x, y, X, Y, w]); x = X; y = Y; a += R.range(-0.55, 0.55); len -= s; w *= 0.9; if (R.next() < 0.18 && len > 0.15) go(x, y, a + (R.next() < 0.5 ? -1 : 1) * R.range(0.5, 1.1), len * 0.6, w * 0.8); } }; for (let i = 0; i < n; i++) { const a = ((i + R.range(-0.3, 0.3)) / n) * TAU; go(Math.cos(a) * r0, Math.sin(a) * r0, a, r1 - r0 + R.range(-0.15, 0.1), 0.016); } return l; };
  const crack = (l: number[][], x: number, y: number) => { let m = 0; for (const [a, b, c, e, w] of l) { const ux = c - a, uy = e - b, t = clamp(((x - a) * ux + (y - b) * uy) / (ux * ux + uy * uy), 0, 1), q = Math.hypot(x - a - ux * t, y - b - uy * t); if (q < w) m = Math.max(m, 1 - q / w); } return m; };
  /** the crumb a place belongs to: where its middle is, and a number of its own */
  const V = [0, 0, 0], crumb = (x: number, y: number, k: number, s: number) => { const X = x * k + 50, Y = y * k + 50, xi = Math.floor(X), yi = Math.floor(Y); let m = 9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const cx = xi + i, cy = yi + j, px = cx + 0.15 + 0.7 * h2(cx, cy, s), py = cy + 0.15 + 0.7 * h2(cx, cy, s + 1), q = (px - X) ** 2 + (py - Y) ** 2; if (q < m) { m = q; V[0] = (px - 50) / k; V[1] = (py - 50) / k; V[2] = h2(cx, cy, s + 2); } } return V; };
  // plaster, stone and tiles: crumbs are broken out, so the edges are straight and sharp. Flaked layers, cracks and pale dust around it
  const stone = (R0: number, deep: number, l: number[][], hole = 0) => (x: number, y: number, r: number, a: number, s: number): Spot => {
    const n = F(x, y, 18, s + 2, 4), w = (n - 0.5) * 0.07, size = (k: number) => R0 * (0.66 + 0.5 * ring(k, 5, s) + 0.24 * ring(k, 13, s + 1)), at = (p: number[]) => Math.hypot(p[0], p[1]) / size(Math.atan2(p[1], p[0]) / TAU + 0.5), t = r / size(a), c = crack(l, x, y);
    const big = crumb(x + w, y + w * 0.8, 7.5, s + 3), q = at(big), id = big[2], inn = q < 1.02 ? 1 : 0, flake = !inn && id + (1.75 - q) * 0.55 > 0.86 && q < 1.9 ? 1 : 0, small = crumb(x - w, y + w, 13, s + 6), step = at(small) < 0.58 ? 1 : 0, sid = small[2], o = hole ? 1 - sm(hole * 0.8, hole, r + w) : 0, dust = Math.exp(-Math.pow(Math.max(0, t - 1) * 1.25, 2)) * (0.25 + n * 0.7) * 0.75;
    return [-inn * (deep * (0.55 + step * 0.5 + (id - 0.5) * 0.3 + (sid - 0.5) * 0.22 * step) + (n - 0.5) * 0.14) - flake * 0.06 * (0.6 + id) - c * 0.12 * (1 - inn) - o * 0.5, inn ? (0.9 + (n - 0.5) * 0.6 + (sid - 0.5) * 0.16 - step * 0.2) * (1 - o) : flake ? 0.78 + id * 0.2 : c > 0.1 ? 0.02 : 1, Math.max(inn, flake * 0.95, c * 0.85, dust * (1 - c))];
  };
  cell(0, 0.85, stone(0.42, 0.25, web(3, 0.3, 0.7))); cell(1, 0.85, stone(0.38, 0.3, web(4, 0.28, 0.75))); cell(2, 0.85, stone(0.46, 0.22, web(2, 0.34, 0.8))); cell(3, 0.9, stone(0.4, 0.42, web(9, 0.3, 0.95), 0.13));
  // wood: torn out along the grain, pale fibers, splinters at both ends
  const wood = (w0: number, len: number, hole: number) => (x: number, y: number, r: number, _a: number, s: number): Spot => {
    const X = x + (noise(y * 2 + 9, s, 1e6, s) - 0.5) * 0.12, wide = w0 * (0.75 + 0.5 * noise(y * 5 + 9, 1, 1e6, s + 1)), f = noise(X * 30 + 40, y * 1.6 + 9, 1e6, s + 2), g = noise(X * 62 + 90, y * 2.4 + 9, 1e6, s + 3), L = len * (0.35 + 0.95 * f) * Math.sqrt(Math.max(0, 1 - (X / wide) ** 2)), inn = sm(0, 0.02, wide - Math.abs(X)) * sm(0, 0.05, L - Math.abs(y)), o = 1 - sm(hole * 0.75, hole, Math.hypot(X, y * 0.7) + (f - 0.5) * 0.1), lift = sm(0.7, 0.8, g) * inn;
    return [-inn * (0.2 + 0.12 * (1 - Math.abs(y) / (L + 0.01))) + (f - 0.5) * 0.14 * inn + lift * 0.12 - o * 0.3, o > 0.5 ? 0.04 : 0.55 + f * 0.35 + g * 0.25, Math.max(inn, o, Math.exp(-r * r * 9) * 0.25 * (1 - inn))];
  };
  cell(4, 0.45, wood(0.2, 0.62, 0.11)); cell(5, 0.45, wood(0.16, 0.72, 0.1)); cell(6, 0.5, wood(0.32, 0.82, 0.2));
  // the hull along a wall: long parallel scratches
  cell(7, 0.3, (x, y, _r, _a, s) => { const X = x + (noise(y * 1.3 + 7, 2, 1e6, s) - 0.5) * 0.14, e = sm(0.95, 0.35, Math.abs(y)) * sm(0.55, 0.3, Math.abs(X)), f = sm(0.56, 0.72, noise(X * 26 + 30, y * 0.9 + 4, 1e6, s + 1)) * sm(0.3, 0.5, noise(X * 20 + 9, y * 3 + 9, 1e6, s + 2)), g = sm(0.6, 0.8, noise(X * 70 + 90, y * 1.4 + 9, 1e6, s + 3)) * 0.6; return [-f * e * 0.12 - g * e * 0.03, 0.7 + f * 0.3, Math.max(f, g) * e]; });
  // metal: a dent with bare rim and fine rays, burnt in the middle
  const metal = (R0: number, hole: number) => (x: number, y: number, r: number, a: number, s: number): Spot => {
    const n = F(x, y, 14, s, 4), q = r * (1 + (ring(a, 6, s) - 0.5) * 0.3), t = q / R0, pet = hole ? ring(a, 9, s + 4) : 0, o = hole ? 1 - sm(0.92, 1, q / (hole * (0.72 + 0.6 * pet))) : 0, rim = Math.exp(-(((t - 1) / 0.24) ** 2)), ray = sm(0.66, 0.84, ring(a, 64, s + 2)) * sm(2.6, 1.1, t) * sm(0.8, 1.1, t), soot = cl(1.25 - t * 0.5 - (n - 0.4) * 1.5) * 0.72;
    const bare = Math.max(rim * sm(0.35, 0.55, n + 0.12), ray * 0.8); return [-Math.exp(-t * t * 1.7) * 0.34 + rim * 0.1 * (0.6 + pet) - o * 0.6, o > 0.5 ? 0 : bare > 0.25 ? 0.55 + bare * 0.45 : 0.1 + sm(0.5, 1, t) * 0.1, Math.max(o, bare, soot * (1 - bare))];
  };
  cell(8, 0.42, metal(0.28, 0)); cell(9, 0.42, metal(0.24, 0)); cell(10, 0.5, metal(0.34, 0.24));
  // carpet and cloth: burnt through, charred edge, loose threads
  const soft = (R0: number) => (x: number, y: number, r: number, a: number, s: number): Spot => { const n = F(x, y, 16, s, 4), E = R0 * (0.7 + 0.6 * ring(a, 11, s) + 0.25 * ring(a, 37, s + 1)), t = r / E, inn = 1 - sm(0.86, 1, t), th = sm(0.7, 0.82, ring(a, 131, s + 2)) * sm(1.2 + ring(a, 17, s + 5) * 0.7, 1, t) * (1 - inn), char = cl(1.5 - t * 0.62 - (n - 0.45)) * 0.8; return [-inn * 0.3 + th * 0.1 + (n - 0.5) * 0.06 * char, inn ? 0.03 : th > 0.3 ? 0.9 : 0.12, Math.max(inn, th * 0.7, char)]; };
  cell(11, 0.45, soft(0.24)); cell(12, 0.5, soft(0.4));
  // sand, snow and gravel: a soft pit with a wall around it
  cell(13, 0.5, (x, y, r, a, s) => { const n = F(x, y, 20, s, 4), t = (r * (1 + (ring(a, 7, s) - 0.5) * 0.4)) / 0.42, rim = Math.exp(-(((t - 1.1) / 0.28) ** 2)), clod = sm(0.7, 0.76, noise(x * 13 + 30, y * 13 + 30, 1e6, s)) * sm(2.1, 1.3, t); return [-Math.exp(-t * t * 1.8) * 0.5 + rim * 0.2 * (0.5 + n) + clod * 0.1, 0.62 + sm(0, 1.1, t) * 0.38, cl(Math.exp(-((t / 1.45) ** 4)) + clod * 0.8)]; });
  // explosion: soot in rays
  const blast = (x: number, y: number, r: number, a: number, s: number): Spot => { const n = F(x, y, 7, s, 5), ray = ring(a, 17, s) * 0.55 + ring(a, 41, s + 1) * 0.3 + ring(a, 83, s + 2) * 0.15, k = cl(1.5 - r * (1.1 + 1.0 * ray) - (n - 0.45) * 1.1); return [(n - 0.5) * 0.12 * k, 0.02 + r * 0.06, k * k * (1.9 - 0.9 * k) * 0.93]; };
  cell(14, 0.45, blast); cell(15, 0.45, blast);
  return d;
}
export const scarTexture = (dev: pc.GraphicsDevice) => new pc.Texture(dev, { name: 'scars', width: 1024, height: 1024, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, anisotropy: 8, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [scarPicture()] });

const VERTS = 3000, W = 12;
interface Chunk { data: Float32Array; n: number; vb: pc.VertexBuffer; mi: pc.MeshInstance; lo: V3; hi: V3; dirty: boolean }

/** Holes, dents and scorched patches on the walls of the level. They fit around edges, and they stay as long as the chapter runs. */
export class Scars {
  private chunks: Chunk[] = []; private cur: Chunk | null = null; private mat: pc.ShaderMaterial; private node = new pc.Entity('scars'); private fmt: pc.VertexFormat; private cam = new Float32Array(3); private w: World | null = null; private mats: number[] = []; private rng = new Rng(5); private most = 24; count = 0;
  constructor(private dev: pc.GraphicsDevice, root: pc.Entity, map: pc.Texture, private light: (p: V3) => ArrayLike<number>) {
    const m = (this.mat = new pc.ShaderMaterial({ uniqueName: 'scar', vertexGLSL: VG, fragmentGLSL: FG, vertexWGSL: VW, fragmentWGSL: FW, attributes: { aPos: pc.SEMANTIC_POSITION, aUv: pc.SEMANTIC_TEXCOORD0, aCol: pc.SEMANTIC_ATTR10, aDir: pc.SEMANTIC_ATTR11 } }));
    m.blendState = new pc.BlendState(true, pc.BLENDEQUATION_ADD, pc.BLENDMODE_DST_COLOR, pc.BLENDMODE_SRC_COLOR, pc.BLENDEQUATION_ADD, pc.BLENDMODE_ZERO, pc.BLENDMODE_ONE); m.depthWrite = false; m.cull = pc.CULLFACE_NONE; m.setParameter('scarMap', map); m.setParameter('uCam', this.cam); m.update();
    this.fmt = new pc.VertexFormat(dev, [{ semantic: pc.SEMANTIC_POSITION, components: 3, type: pc.TYPE_FLOAT32 }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 2, type: pc.TYPE_FLOAT32 }, { semantic: pc.SEMANTIC_ATTR10, components: 4, type: pc.TYPE_FLOAT32 }, { semantic: pc.SEMANTIC_ATTR11, components: 3, type: pc.TYPE_FLOAT32 }]);
    root.addChild(this.node); this.chunk();
  }
  /** mats: surface of every triangle that stops a shot */
  start(w: World, mats: number[]) { this.w = w; this.mats = mats; this.count = 0; for (const c of this.chunks) { c.n = 0; c.mi.visible = false; } this.cur = this.chunks[0]; }

  private chunk() {
    const vb = new pc.VertexBuffer(this.dev, this.fmt, VERTS, { usage: pc.BUFFER_DYNAMIC }), mesh = new pc.Mesh(this.dev); vb.unlock(); /* WebGPU has no buffer before the first upload, and a picture that draws it is thrown away */ mesh.vertexBuffer = vb; mesh.primitive[0] = { type: pc.PRIMITIVE_TRIANGLES, base: 0, baseVertex: 0, count: 3, indexed: false } as any; mesh.aabb = new pc.BoundingBox(new pc.Vec3(), new pc.Vec3(1, 1, 1));
    const mi = new pc.MeshInstance(mesh, this.mat); mi.castShadows = false; mi.visible = false; mi.drawBucket = 125; const e = new pc.Entity(); this.node.addChild(e); e.addComponent('render', { meshInstances: [mi], castShadows: false, layers: [pc.LAYERID_WORLD] }); mi.visible = false; /* its own entity: setting the list of an entity again destroys what was in it */ const c: Chunk = { data: new Float32Array(VERTS * W), n: 0, vb, mi, lo: v3(), hi: v3(), dirty: false }; this.chunks.push(c); return (this.cur = c);
  }
  /** A part with room for n corners. When all are full, the one farthest away starts again. */
  private room(n: number, p: V3) {
    const c = this.cur!; if (c.n + n <= VERTS) return c; const free = this.chunks.find((x) => x.n === 0); if (free) return (this.cur = free); if (this.chunks.length < this.most) return this.chunk();
    let best = this.chunks[0], bd = -1; for (const x of this.chunks) { const d = (x.lo.x + x.hi.x - p.x * 2) ** 2 + (x.lo.y + x.hi.y - p.y * 2) ** 2 + (x.lo.z + x.hi.z - p.z * 2) ** 2; if (d > bd && x !== c) { bd = d; best = x; } } best.n = 0; return (this.cur = best);
  }

  /** What a hole in this surface shows, compared with the surface itself. */
  private bare(m: Mat, s: Stuff): [number, number, number] {
    const a = m.albedo, top = 2.1 + 2.6 * Math.max(0, 1 - m.gloss), to = s === 'wood' ? [0.3, 0.175, 0.08] : s === 'metal' ? (m.metal > 0.9 ? a.map((x) => x * 1.1) : [0.34, 0.33, 0.32]) : s === 'stone' ? [0.37, 0.35, 0.315] : a.map((x) => x * 0.55), k = s === 'metal' ? 0.25 : 0.4; return [0, 1, 2].map((i) => clamp((a[i] * k + to[i]) / Math.max(0.01, a[i]), 0.2, top)) as [number, number, number];
  }
  /** A mark at p on the surface with direction n. s: half its width in meters. burn: how black its middle is. along: direction of scratches. Returns false where there is no wall. */
  add(kind: string, what: (m: Mat) => Stuff, p: V3, n: V3, s: number, burn: number, along?: V3): boolean {
    const w = this.w; if (!w) return false; const R = this.rng, cells = CELLS[kind], cell = cells[R.int(cells.length)], tri = w.bvh.tri, l = this.light(p), u = v3(), t = v3();
    // wood is torn along its grain, and that mostly runs upright or along the floor
    if (along) u.copy(along).addS(n, -along.dot(n)); else if (kind.startsWith('wood')) u.set(Math.abs(n.y) > 0.8 ? 1 : R.range(-0.06, 0.06), Math.abs(n.y) > 0.8 ? 0 : 1, 0).addS(n, 0); if (u.len2() < 1e-4 || (!along && !kind.startsWith('wood'))) u.copy(cross(R.dir(), n)); u.addS(n, -u.dot(n)).norm(); t.copy(u).cross(n).norm();
    // the side the light comes from: first order of the light probe
    const lum = (k: number) => l[k] * 0.3 + l[4 + k] * 0.6 + l[8 + k] * 0.1, a0 = Math.max(1e-4, lum(0)), L = v3(lum(1) / a0, lum(2) / a0 + 0.15, lum(3) / a0), ll = L.len(); if (ll > 1e-3) L.mul((1.15 * Math.min(1, 0.45 + ll)) / ll); const lx = L.dot(t), ly = L.dot(u);
    const cu = (cell % 4) * 0.25 + 0.125, cv = (cell >> 2) * 0.25 + 0.125, out: number[] = [], deep = s * (kind === 'blast' ? 0.5 : 0.35); let any = false, mine = -1;
    const near: [number, number][] = []; w.bvh.near(p.x, p.y, p.z, s * 1.42, (i, _x, _y, _z, d2) => { near.push([i, d2]); }); near.sort((a, b) => a[1] - b[1]);
    for (const [i] of near) {
      const o = i * 12, nn = tri[o + 9] * n.x + tri[o + 10] * n.y + tri[o + 11] * n.z; if (nn < 0.3) continue; const m = MATS[this.mats[i]]; if (!m || m.kind || m.emit) continue; if (mine < 0) mine = this.mats[i]; if (kind !== 'blast' && kind !== 'scrape' && this.mats[i] !== mine) continue;
      // the triangle in the flat picture of the mark, cut off at its four sides
      let poly: number[] = []; for (let c = 0; c < 3; c++) { const q = o + (c === 1 ? 3 : 6), x = tri[o] + (c ? tri[q] : 0) - p.x, y = tri[o + 1] + (c ? tri[q + 1] : 0) - p.y, z = tri[o + 2] + (c ? tri[q + 2] : 0) - p.z; poly.push(x * t.x + y * t.y + z * t.z, x * u.x + y * u.y + z * u.z, x * n.x + y * n.y + z * n.z); }
      for (let e = 0; e < 6 && poly.length; e++) { const ax = e >> 1, sg = e & 1 ? 1 : -1, lim = ax === 2 ? deep : s, next: number[] = []; for (let k = 0; k < poly.length; k += 3) { const j = (k + 3) % poly.length, A = lim - poly[k + ax] * sg, B = lim - poly[j + ax] * sg; if (A >= 0) next.push(poly[k], poly[k + 1], poly[k + 2]); if (A >= 0 !== B >= 0) { const f = A / (A - B); for (let c = 0; c < 3; c++) next.push(poly[k + c] + (poly[j + c] - poly[k + c]) * f); } } poly = next; }
      if (poly.length < 9) continue; any = true; const c = this.bare(m, what(m)), fade = sm(0.3, 0.75, nn), put = (k: number) => { const x = poly[k], y = poly[k + 1], z = poly[k + 2]; out.push(p.x + t.x * x + u.x * y + n.x * z, p.y + t.y * x + u.y * y + n.y * z, p.z + t.z * x + u.z * y + n.z * z, cu + (x / s) * 0.123, cv + (y / s) * 0.123, c[0], c[1], c[2], burn, lx, ly, fade); };
      for (let k = 3; k + 5 < poly.length; k += 3) { put(0); put(k); put(k + 3); } if (out.length > 200 * W) break;
    }
    if (!any) return false; const c = this.room(out.length / W, p); if (!c.n) { c.lo.copy(p); c.hi.copy(p); } c.data.set(out, c.n * W); c.n += out.length / W; c.lo.set(Math.min(c.lo.x, p.x - s), Math.min(c.lo.y, p.y - s), Math.min(c.lo.z, p.z - s)); c.hi.set(Math.max(c.hi.x, p.x + s), Math.max(c.hi.y, p.y + s), Math.max(c.hi.z, p.z + s)); c.dirty = true; this.count++; return true;
  }
  /** Not outdoors. */ show(on: boolean) { if (this.node.enabled !== on) this.node.enabled = on; }
  /** For the loading screen. */ private every = false; all(on: boolean) { this.every = on; }
  /** Once per picture. */
  /** amount: how much the automatic quality allows */
  frame(cam: V3, amount = 1) {
    this.cam[0] = cam.x; this.cam[1] = cam.y; this.cam[2] = cam.z; this.mat.setParameter('uCam', this.cam);
    for (const c of this.chunks) {
      if (c.dirty) { c.dirty = false; new Float32Array(c.vb.lock() as ArrayBuffer).set(c.data.subarray(0, c.n * W)); c.vb.unlock(); const m = c.mi.mesh!; (m.primitive[0] as any).count = c.n; const b = new pc.BoundingBox(); b.setMinMax(new pc.Vec3(c.lo.x, c.lo.y, c.lo.z), new pc.Vec3(c.hi.x, c.hi.y, c.hi.z)); m.aabb = b; }
      const d = Math.hypot(Math.max(c.lo.x - cam.x, 0, cam.x - c.hi.x), Math.max(c.lo.y - cam.y, 0, cam.y - c.hi.y), Math.max(c.lo.z - cam.z, 0, cam.z - c.hi.z)); c.mi.visible = (c.n > 0 && d < (amount < 0.6 ? 24 : 64)) || (this.every && c === this.chunks[0]);
    }
  }
}
