import * as pc from 'playcanvas';
import { V3, Rng, v3 } from '../core/math';
import { FX } from './textures';

const VG = `
attribute vec3 aPos; attribute vec2 aUv; attribute vec4 aCol;
uniform mat4 matrix_viewProjection; varying vec2 vUv; varying vec4 vCol; varying vec3 vPos;
void main(void) { gl_Position = matrix_viewProjection * vec4(aPos, 1.0); vUv = aUv; vCol = aCol; vPos = aPos; }`;
const FG = `
varying vec2 vUv; varying vec4 vCol; varying vec3 vPos; uniform sampler2D fxMap; uniform vec4 uEye;
void main(void) { vec4 t = texture2D(fxMap, vUv); float d = distance(vPos, uEye.xyz), k = uEye.w <= 0.0 || vCol.a >= 1.9 ? 1.0 : vCol.a > 0.001 ? smoothstep(uEye.w * 0.6, uEye.w, d) : smoothstep(0.35, 1.25, d); gl_FragColor = vec4(t.rgb * vCol.rgb, t.a * (vCol.a >= 1.9 ? vCol.a - 2.0 : vCol.a)) * k; }`;
// the engine reads these declarations line by line: exactly one per line
const VW = `
attribute aPos: vec3f;
attribute aUv: vec2f;
attribute aCol: vec4f;
uniform matrix_viewProjection: mat4x4f;
varying vUv: vec2f;
varying vCol: vec4f;
varying vPos: vec3f;
@vertex fn vertexMain(input: VertexInput) -> VertexOutput { var output: VertexOutput; output.position = uniform.matrix_viewProjection * vec4f(input.aPos, 1.0); output.vUv = input.aUv; output.vCol = input.aCol; output.vPos = input.aPos; return output; }`;
const FW = `
varying vUv: vec2f;
varying vCol: vec4f;
varying vPos: vec3f;
uniform uEye: vec4f;
var fxMap: texture_2d<f32>;
var fxMapSampler: sampler;
@fragment fn fragmentMain(input: FragmentInput) -> FragmentOutput { var output: FragmentOutput; let t: vec4f = textureSample(fxMap, fxMapSampler, input.vUv); let d: f32 = distance(input.vPos, uniform.uEye.xyz); let k: f32 = select(1.0, select(smoothstep(0.35, 1.25, d), smoothstep(uniform.uEye.w * 0.6, uniform.uEye.w, d), input.vCol.a > 0.001), uniform.uEye.w > 0.0 && input.vCol.a < 1.9); output.color = vec4f(t.rgb * input.vCol.rgb, t.a * select(input.vCol.a, input.vCol.a - 2.0, input.vCol.a >= 1.9)) * k; return output; }`;

/** Draws any number of glowing or smoky quads in one draw call. */
export class QuadBatch {
  private data: Float32Array; private n = 0; private tiers: { vb: pc.VertexBuffer; mi: pc.MeshInstance; cap: number }[] = [];
  private mat!: pc.ShaderMaterial; private eye = new Float32Array(4); /** smoke closer than this to the camera is invisible, so that it never hides the instruments. Light (a = 0) fades out in the last meter, or a shot that starts at the ship would cover half the picture */ near = 0;
  cam = v3(); camR = v3(1); camU = v3(0, 1); dropped = 0;

  constructor(app: pc.AppBase, tex: pc.Texture, max: number, overlay = false, layers: number[] = [pc.LAYERID_WORLD]) {
    const dev = app.graphicsDevice;
    const mat = new pc.ShaderMaterial({ uniqueName: 'fxQuad', vertexGLSL: VG, fragmentGLSL: FG, vertexWGSL: VW, fragmentWGSL: FW, attributes: { aPos: pc.SEMANTIC_POSITION, aUv: pc.SEMANTIC_TEXCOORD0, aCol: pc.SEMANTIC_ATTR10 } });
    mat.blendType = pc.BLEND_PREMULTIPLIED; mat.depthWrite = false; mat.depthTest = !overlay; mat.cull = pc.CULLFACE_NONE; mat.setParameter('fxMap', tex); mat.setParameter('uEye', this.eye); mat.update(); this.mat = mat;
    this.data = new Float32Array(max * 4 * 9);
    const fmt = new pc.VertexFormat(dev, [{ semantic: pc.SEMANTIC_POSITION, components: 3, type: pc.TYPE_FLOAT32 }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 2, type: pc.TYPE_FLOAT32 }, { semantic: pc.SEMANTIC_ATTR10, components: 4, type: pc.TYPE_FLOAT32 }]);
    const ent = new pc.Entity(overlay ? 'overlay' : 'fx'), mis: pc.MeshInstance[] = [];
    // several sizes, so that a quiet scene does not upload the buffer of a big fight
    for (const cap of [max / 16, max / 4, max]) {
      const vb = new pc.VertexBuffer(dev, fmt, cap * 4, { usage: pc.BUFFER_DYNAMIC });
      const idx = new Uint32Array(cap * 6); for (let i = 0; i < cap; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
      const ib = new pc.IndexBuffer(dev, pc.INDEXFORMAT_UINT32, cap * 6, pc.BUFFER_STATIC, idx.buffer);
      const mesh = new pc.Mesh(dev); mesh.vertexBuffer = vb; mesh.indexBuffer[0] = ib; mesh.primitive[0] = { type: pc.PRIMITIVE_TRIANGLES, base: 0, baseVertex: 0, count: 0, indexed: true } as any;
      mesh.aabb = new pc.BoundingBox(new pc.Vec3(), new pc.Vec3(2000, 2000, 2000));
      const mi = new pc.MeshInstance(mesh, mat); mi.cull = false; mi.visible = false; mi.drawBucket = overlay ? 10 : 200; mis.push(mi); this.tiers.push({ vb, mi, cap });
    }
    ent.addComponent('render', { meshInstances: mis, castShadows: false, layers }); app.root.addChild(ent);
  }
  begin(cam: V3, r: V3, u: V3) { this.eye[0] = cam.x; this.eye[1] = cam.y; this.eye[2] = cam.z; this.eye[3] = this.near; this.mat.setParameter('uEye', this.eye); this.n = 0; this.cam.copy(cam); this.camR.copy(r); this.camU.copy(u); }

  /** Quad from centre and two half axes. a = 0 is additive, a = 1 covers what is behind. 2 more: a mark on something, which does not fade when the camera comes close. */
  quad(cell: number, x: number, y: number, z: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, r: number, g: number, b: number, a: number) {
    const o0 = this.n * 36, d = this.data; if (o0 + 36 > d.length) { this.dropped++; return; } this.n++;
    const u0 = (cell % 4) * 0.25 + 0.002, v0 = (cell >> 2) * 0.25 + 0.002, u1 = u0 + 0.246, v1 = v0 + 0.246;
    let o = o0;
    for (let i = 0; i < 4; i++) {
      const s = i === 1 || i === 2 ? 1 : -1, t = i > 1 ? 1 : -1;
      d[o] = x + ax * s + bx * t; d[o + 1] = y + ay * s + by * t; d[o + 2] = z + az * s + bz * t; d[o + 3] = s > 0 ? u1 : u0; d[o + 4] = t > 0 ? v1 : v0; d[o + 5] = r; d[o + 6] = g; d[o + 7] = b; d[o + 8] = a; o += 9;
    }
  }
  sprite(cell: number, p: V3, size: number, rot: number, r: number, g: number, b: number, a = 0) {
    const c = Math.cos(rot) * size, s = Math.sin(rot) * size, R = this.camR, U = this.camU;
    this.quad(cell, p.x, p.y, p.z, R.x * c + U.x * s, R.y * c + U.y * s, R.z * c + U.z * s, U.x * c - R.x * s, U.y * c - R.y * s, U.z * c - R.z * s, r, g, b, a);
  }
  /** A cone of light seen from the side: narrow at a, wide at b, fading towards its edges and its end. Cut into steps, so that the picture on it is not bent. */
  fan(cell: number, a: V3, b: V3, side: V3, w0: number, w1: number, r: number, g: number, bl: number) {
    const N = 6, u0 = (cell % 4) * 0.25 + 0.002, v0 = (cell >> 2) * 0.25 + 0.002, um = u0 + 0.123, d = this.data;
    for (let i = 0; i < N * 2; i++) { // left and right half on their own: a crooked four-sided piece would bend the bright middle line
      const o0 = this.n * 36; if (o0 + 36 > d.length) { this.dropped++; return; } this.n++; const h = i & 1, t0 = (i >> 1) / N, t1 = ((i >> 1) + 1) / N; let o = o0;
      for (const [t, s] of [[t0, h - 1], [t0, h], [t1, h], [t1, h - 1]]) { const w = w0 + (w1 - w0) * t, f = Math.pow(1 - t, 1.3) / (0.35 + t * 1.4); d[o] = a.x + (b.x - a.x) * t + side.x * w * s; d[o + 1] = a.y + (b.y - a.y) * t + side.y * w * s; d[o + 2] = a.z + (b.z - a.z) * t + side.z * w * s; d[o + 3] = um + s * 0.12; d[o + 4] = v0 + 0.123; d[o + 5] = r * f; d[o + 6] = g * f; d[o + 7] = bl * f; d[o + 8] = 0; o += 9; }
    }
  }
  /** Line from a to b that always shows its broad side to the camera. */
  streak(cell: number, a: V3, b: V3, w: number, r: number, g: number, bl: number, al = 0) {
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, z = (a.z + b.z) / 2, dx = (b.x - a.x) / 2, dy = (b.y - a.y) / 2, dz = (b.z - a.z) / 2;
    const vx = this.cam.x - x, vy = this.cam.y - y, vz = this.cam.z - z; let sx = dy * vz - dz * vy, sy = dz * vx - dx * vz, sz = dx * vy - dy * vx; const l = Math.hypot(sx, sy, sz) || 1; sx *= w / l; sy *= w / l; sz *= w / l;
    this.quad(cell, x, y, z, dx, dy, dz, sx, sy, sz, r, g, bl, al);
  }
  end() {
    let used = false;
    for (const t of this.tiers) {
      if (!used && this.n > 0 && (this.n <= t.cap || t === this.tiers[2])) { used = true; new Float32Array(t.vb.lock() as ArrayBuffer).set(this.data.subarray(0, this.n * 36)); t.vb.unlock(); (t.mi.mesh!.primitive[0] as any).count = this.n * 6; t.mi.visible = true; } else t.mi.visible = false;
    }
    return this.n;
  }
}

interface Pt { cell: number; p: V3; v: V3; life: number; max: number; s0: number; s1: number; rot: number; vr: number; r: number; g: number; b: number; a: number; drag: number; grav: number; streak: number; fire: boolean }
export interface LightReq { p: V3; r: number; g: number; b: number; i: number; range: number; cast?: boolean }
interface Flash extends LightReq { life: number; max: number }
interface Decal { p: V3; n: V3; s: number; rot: number; heat: number; r: number; g: number; b: number; /** how fast it cools down */ cool: number; /** lines around it: angle, length, brightness */ cracks?: [number, number, number][]; /** soot around it, gone when it is cold */ soot: boolean }

/** Particles, flashes and scorch marks. */
export class Effects {
  pts: Pt[] = []; flashes: Flash[] = []; decals: Decal[] = []; private di = 0; rng = new Rng(99); amount = 1; /** option "Less flashing": weak flashes that fade slowly, lamps do not flicker */ calm = false;
  /** light of the room at a place: smoke, steam and splinters do not glow by themselves */ light: ((p: V3) => ArrayLike<number>) | null = null;
  add(o: Partial<Pt> & { cell: number; p: V3 }) {
    if (this.pts.length > 2200 * this.amount + 200) return;
    this.pts.push({ v: v3(), life: 0.5, max: 0, s0: 0.3, s1: 0.3, rot: this.rng.range(0, 6.3), vr: 0, r: 1, g: 1, b: 1, a: 0, drag: 1.5, grav: 0, streak: 0, fire: false, ...o, p: o.p.clone() });
    const q = this.pts[this.pts.length - 1]; q.max = q.life; if (q.a > 0 && !q.fire && this.light) { const l = this.light(q.p); q.r *= l[0]; q.g *= l[1]; q.b *= l[2]; }
  }
  flash(p: V3, r: number, g: number, b: number, i: number, range: number, life: number, cast = false) { if (this.calm) { i *= 0.22; life = Math.max(life, 0.35); } this.flashes.push({ p: p.clone(), r, g, b, i, range, life, max: life, cast }); }
  mark(p: V3, n: V3, s: number, r = 1, g = 0.4, b = 0.1) { const d: Decal = { p: p.clone().addS(n, 0.025 + (this.di % 7) * 0.002), n: n.clone(), s, rot: this.rng.range(0, 6.3), heat: 1, r, g, b, cool: 1.4, soot: true }; if (this.decals.length < 160) this.decals.push(d); else this.decals[this.di % 160] = d; this.di++; return d; }

  sparks(p: V3, n: V3 | null, count: number, speed: number, r: number, g: number, b: number, size = 0.035, life = 0.5) {
    for (let i = 0; i < count * this.amount; i++) { const d = this.rng.dir(); if (n && d.dot(n) < 0) d.mul(-1); if (n) d.addS(n, 0.5); this.add({ cell: FX.spark, p, v: d.mul(speed * this.rng.range(0.25, 1)), life: life * this.rng.range(0.4, 1.2), s0: size, s1: size * 0.3, r, g, b, drag: 2.2, grav: 7, streak: 0.045 }); }
  }
  smoke(p: V3, n: number, size: number, speed: number, dark: number, life = 1.6) {
    for (let i = 0; i < n * this.amount; i++) this.add({ cell: FX.smoke, p, v: this.rng.dir().mul(speed * this.rng.range(0.3, 1)), life: life * this.rng.range(0.6, 1.2), s0: size * 0.45, s1: size * this.rng.range(1, 1.7), vr: this.rng.range(-0.8, 0.8), r: dark, g: dark, b: dark * 1.05, a: 0.55, drag: 1.8, grav: -0.8 });
  }
  /** near: below 1 when it happens right in front of the window, where the glow would turn the whole picture white */
  boom(p: V3, size: number, kind: string, near = 1) {
    const R = this.rng, k = this.amount;
    this.flash(p, 1, 0.62, 0.28, 55 * size * (0.4 + 0.6 * near), 17 + 10 * size, 0.42 + size * 0.1, true);
    this.add({ cell: FX.glow, p, life: 0.16, s0: size * 3.4, s1: size * 4.6, r: 5 * near, g: 3.6 * near, b: 2 * near });
    this.add({ cell: FX.ring, p, life: 0.34 + size * 0.06, s0: size * 0.7, s1: size * 5, r: 1.5 * near, g: 0.9 * near, b: 0.5 * near });
    for (let i = 0; i < 9 * size * k + 3; i++) this.add({ cell: [FX.fire0, FX.fire1, FX.fire2, FX.fire3][i & 3], p: p.clone().addS(R.dir(), size * R.range(0, 0.7)), v: R.dir().mul(size * R.range(1, 6)), life: R.range(0.28, 0.75), s0: size * R.range(0.5, 0.9), s1: size * R.range(1.2, 2), vr: R.range(-2, 2), r: 5.5 * near, g: 2.4 * near, b: 0.75 * near, a: 0.2, drag: 3, fire: true });
    this.sparks(p, null, 26 * size, 24 + 9 * size, 5, 2.6, 0.9, 0.05, 0.9); this.smoke(p, 5 * size + 2, size * 1.5, size * 2.4, 0.07, 2.1);
    if (kind === 'machine' || kind === 'ship') for (let i = 0; i < 16 * k; i++) this.add({ cell: FX.shard, p, v: R.dir().mul(R.range(6, 20)), life: R.range(0.8, 1.7), s0: R.range(0.08, 0.26), s1: 0.06, vr: R.range(-14, 14), r: 0.32, g: 0.3, b: 0.28, a: 1, drag: 0.6, grav: 9 });
    if (kind === 'case' || kind === 'crate') { // clothes everywhere
      const cols = [[0.75, 0.12, 0.12], [0.1, 0.45, 0.5], [0.85, 0.82, 0.74], [0.85, 0.6, 0.12], [0.2, 0.22, 0.4]];
      for (let i = 0; i < 26 * k; i++) { const c = R.pick(cols); this.add({ cell: FX.dot, p, v: R.dir().mul(R.range(3, 12)), life: R.range(1.2, 2.8), s0: R.range(0.12, 0.34), s1: 0.2, vr: R.range(-5, 5), r: c[0] * 0.7, g: c[1] * 0.7, b: c[2] * 0.7, a: 1, drag: 1.6, grav: 3.4 }); }
    }
  }
  step(dt: number) {
    const P = this.pts; let j = 0;
    for (let i = 0; i < P.length; i++) { const q = P[i]; q.life -= dt; if (q.life <= 0) continue; const k = Math.exp(-q.drag * dt); q.v.x *= k; q.v.y = q.v.y * k - q.grav * dt; q.v.z *= k; q.p.addS(q.v, dt); q.rot += q.vr * dt; P[j++] = q; }
    P.length = j;
    for (const f of this.flashes) f.life -= dt; this.flashes = this.flashes.filter((f) => f.life > 0);
    for (const d of this.decals) d.heat = Math.max(0, d.heat - dt * d.cool);
  }
  draw(b: QuadBatch) {
    const t = v3(), u = v3(), w = v3();
    for (const d of this.decals) {
      if ((d.p.x - b.cam.x) ** 2 + (d.p.y - b.cam.y) ** 2 + (d.p.z - b.cam.z) ** 2 > 4900) continue;
      t.set(0, 1, 0); if (Math.abs(d.n.y) > 0.9) t.set(1, 0, 0); u.copy(t).cross(d.n).norm(); w.copy(d.n).cross(u);
      const c = Math.cos(d.rot) * d.s, s = Math.sin(d.rot) * d.s;
      const ax = u.x * c + w.x * s, ay = u.y * c + w.y * s, az = u.z * c + w.z * s, bx = w.x * c - u.x * s, by = w.y * c - u.y * s, bz = w.z * c - u.z * s;
      if (d.soot && d.heat > 0) b.quad(FX.scorch, d.p.x, d.p.y, d.p.z, ax, ay, az, bx, by, bz, 1, 1, 1, 2 + Math.min(0.99, d.heat * 2));
      if (d.cracks) for (const [q, l, m] of d.cracks) { const C = Math.cos(q) * l * d.s * 0.5, S = Math.sin(q) * l * d.s * 0.5, x = u.x * C + w.x * S, y = u.y * C + w.y * S, z = u.z * C + w.z * S, h = 0.007 / (l * d.s * 0.5); b.quad(FX.solid, d.p.x + x, d.p.y + y, d.p.z + z, x, y, z, (w.x * C - u.x * S) * h, (w.y * C - u.y * S) * h, (w.z * C - u.z * S) * h, m * 0.82, m * 0.98, m * 1.12, 2.55); }
      // the hot spot shrinks and turns from the color of the shot to the red of cooling metal
      if (d.heat > 0) { const h = d.heat, z = 0.26 + 0.3 * h, e = Math.min(1, (1 - h) * 2.2), i = 1.7 * h * h; b.quad(FX.glow, d.p.x, d.p.y, d.p.z, ax * z, ay * z, az * z, bx * z, by * z, bz * z, (d.r + (1 - d.r) * e) * i, (d.g + (0.3 - d.g) * e) * i, (d.b + (0.06 - d.b) * e) * i, 0); }
    }
    for (const q of this.pts) {
      const k = q.life / q.max, s = q.s0 + (q.s1 - q.s0) * (1 - k); let f = k < 0.5 ? k * 2 : 1; let { r, g, b: bl } = q;
      if (q.fire) { const h = k * k; r *= 0.15 + h; g *= 0.05 + h * h; bl *= h * h; f = Math.min(1, k * 1.6); }
      if (q.streak) { t.copy(q.p).addS(q.v, -q.streak); b.streak(q.cell, t, q.p, s, r * f, g * f, bl * f, q.a * f); } else b.sprite(q.cell, q.p, s, q.rot, r * f, g * f, bl * f, q.a * f);
    }
  }
}
