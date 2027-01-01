import * as pc from 'playcanvas';
import { Quat, Rng, V3, clamp, cross, damp, smooth, sub, v3 } from '../core/math';
import { unzip } from '../core/data';
import { Unseen } from './unseen';
import { LAYER, LAYERS } from '../level/layers';
import type { RGB } from '../level/types';
import type { Prop } from '../sim/props';
import type { World } from '../sim/world';
import { LIT, SUNLIT } from './daylight';
import { type Gfx, fresh } from './gfx';
import type { LevelView } from './level-view';
import { shapes } from './litter';
import { PROP_G, PROP_W, SHADE_G, SHADE_W } from './props-shader';
import { scarTexture } from './scars';
import { picture } from './surfaces';

/** Model of the furniture file: one index range each for near, far and shadow. */
interface Model { name: string; v: number; n: number; i: [number, number][]; lo: number[]; hi: number[]; ulo: number[]; uhi: number[]; p: number[][]; /** box of each part: half its size, and its middle */ ext: number[][]; cut: number; glass: number; lod: pc.Mesh[]; c: V3; r: number }
type Look = 'solid' | 'cut' | 'glass';
const W = 19, INST = 24, HURT = 36, NEAR = 85, GONE = 1.6, BLOCK = 18, MAX_PIECES = 16, MAX_WRECKS = 70, MAX_HURT = 90;

/** Models, pictures and materials of the furniture. Loaded once, used by all chapters. */
export class PropLibrary {
  models = new Map<string, Model>(); vb!: pc.VertexBuffer; ib!: pc.IndexBuffer; pos!: Float32Array; idx!: Uint32Array; mats!: Record<Look, pc.StandardMaterial>; broken!: Record<Look, pc.StandardMaterial>; /** with holes */ hurt!: Record<Look, pc.StandardMaterial>; format!: pc.VertexFormat; formatHurt!: pc.VertexFormat; /** pictures of holes, see scars.ts */ scars!: pc.Texture; shade!: pc.ShaderMaterial; caster!: pc.StandardMaterial;
  constructor(public dev: pc.GraphicsDevice) {}
  has(n: string) { return this.models.has(n); }

  async load(half: boolean, step: (t: number) => Promise<void>) {
    const raw = await unzip('props.bin.gz'), h = new Uint32Array(raw, 0, 4), u8 = new Uint8Array(raw), nv = h[2], ni = h[3]; if (h[0] !== 0x44545031) throw new Error('bad furniture file');
    const head = JSON.parse(new TextDecoder().decode(u8.subarray(16, 16 + h[1]))) as Model[], col = (k: number) => u8.subarray(16 + h[1] + k * nv, 16 + h[1] + (k + 1) * nv), C = Array.from({ length: W }, (_, k) => col(k));
    // 32 bytes a corner: place, normal, place on the picture, color with shade, layer with glow and piece
    const bits = shapes(), NV = nv + bits.reduce((n, b) => n + b.pos.length / 3, 0), NI = ni + bits.reduce((n, b) => n + b.idx.length, 0), S = 32, buf = new ArrayBuffer(NV * S), F = new Float32Array(buf), B = new Uint8Array(buf), I8 = new Int8Array(buf), pos = new Float32Array(NV * 3);
    for (const m of head) {
      const sx = (m.hi[0] - m.lo[0]) / 65535, sy = (m.hi[1] - m.lo[1]) / 65535, sz = (m.hi[2] - m.lo[2]) / 65535, su = (m.uhi[0] - m.ulo[0]) / 65535, sv = (m.uhi[1] - m.ulo[1]) / 65535;
      for (let v = m.v; v < m.v + m.n; v++) {
        const o = v * 8, b = v * S, x = m.lo[0] + (C[0][v] | (C[1][v] << 8)) * sx, y = m.lo[1] + (C[2][v] | (C[3][v] << 8)) * sy, z = m.lo[2] + (C[4][v] | (C[5][v] << 8)) * sz; F[o] = pos[v * 3] = x; F[o + 1] = pos[v * 3 + 1] = y; F[o + 2] = pos[v * 3 + 2] = z;
        let nx = ((C[6][v] << 24) >> 24) / 127, ny = ((C[7][v] << 24) >> 24) / 127; const nz = 1 - Math.abs(nx) - Math.abs(ny); if (nz < 0) { const a = (1 - Math.abs(ny)) * (nx < 0 ? -1 : 1); ny = (1 - Math.abs(nx)) * (ny < 0 ? -1 : 1); nx = a; } const l = 127 / (Math.hypot(nx, ny, nz) || 1);
        I8[b + 12] = Math.round(nx * l); I8[b + 13] = Math.round(ny * l); I8[b + 14] = Math.round(nz * l); F[o + 4] = m.ulo[0] + (C[8][v] | (C[9][v] << 8)) * su; F[o + 5] = m.ulo[1] + (C[10][v] | (C[11][v] << 8)) * sv;
        B[b + 24] = C[12][v]; B[b + 25] = C[13][v]; B[b + 26] = C[14][v]; B[b + 27] = C[15][v]; B[b + 28] = C[16][v]; B[b + 29] = C[17][v]; B[b + 30] = C[18][v];
      }
    }
    for (const m of head) { const lo = m.p.map(() => [1e9, 1e9, 1e9]), hi = m.p.map(() => [-1e9, -1e9, -1e9]); if (m.p.length) for (let v = m.v; v < m.v + m.n; v++) { const k = C[18][v]; if (k >= lo.length) continue; for (let a = 0; a < 3; a++) { const x = pos[v * 3 + a]; if (x < lo[k][a]) lo[k][a] = x; if (x > hi[k][a]) hi[k][a] = x; } } m.ext = m.p.map((q, k) => (hi[k][0] < lo[k][0] ? [q[3] * 0.5, q[3] * 0.5, q[3] * 0.5, q[0], q[1], q[2]] : [0, 1, 2].map((a) => (hi[k][a] - lo[k][a]) / 2).concat([0, 1, 2].map((a) => (hi[k][a] + lo[k][a]) / 2)))); }
    const dev = this.dev, i0 = 16 + h[1] + W * nv, idx = new Uint32Array(NI); let p = 0; for (let i = 0; i < ni; i++) idx[i] = p = (p + (u8[i0 + i] | (u8[i0 + ni + i] << 8))) & 65535;
    for (const m of head) for (const [a, n] of m.i) for (let i = a; i < a + n; i++) idx[i] += m.v;
    let v0 = nv, q0 = ni; for (const b of bits) { // rubble, see litter.ts
      const n = b.pos.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) { const v = v0 + i, o = v * 8, a = v * S; for (let k = 0; k < 3; k++) { const x = b.pos[i * 3 + k]; F[o + k] = pos[v * 3 + k] = x; lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); I8[a + 12 + k] = Math.round(b.nrm[i * 3 + k] * 127); } F[o + 4] = b.uv[i * 2]; F[o + 5] = b.uv[i * 2 + 1]; B.fill(204, a + 24, a + 27); B[a + 27] = 255; B[a + 28] = LAYER[b.layer]; }
      b.idx.forEach((k, i) => { idx[q0 + i] = v0 + k; }); head.push({ name: b.name, v: v0, n, i: [[q0, b.idx.length], [q0, b.idx.length], [q0, 0]], lo, hi, ulo: [0, 0], uhi: [1, 1], p: [], cut: 0, glass: 0 } as unknown as Model); v0 += n; q0 += b.idx.length;
    }
    this.pos = pos; this.idx = idx;
    const fmt = new pc.VertexFormat(dev, [{ semantic: pc.SEMANTIC_POSITION, components: 3, type: pc.TYPE_FLOAT32 }, { semantic: pc.SEMANTIC_NORMAL, components: 4, type: pc.TYPE_INT8, normalize: true }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 2, type: pc.TYPE_FLOAT32 }, { semantic: pc.SEMANTIC_ATTR10, components: 4, type: pc.TYPE_UINT8, normalize: true }, { semantic: pc.SEMANTIC_ATTR8, components: 4, type: pc.TYPE_UINT8, normalize: true }]);
    this.vb = new pc.VertexBuffer(dev, fmt, NV, { usage: pc.BUFFER_STATIC, data: buf }); this.ib = new pc.IndexBuffer(dev, pc.INDEXFORMAT_UINT32, NI, pc.BUFFER_STATIC, idx.buffer);
    const inst = [pc.SEMANTIC_ATTR11, pc.SEMANTIC_ATTR12, pc.SEMANTIC_ATTR14, pc.SEMANTIC_ATTR15, pc.SEMANTIC_ATTR9, pc.SEMANTIC_ATTR13], form = (l: string[]) => new pc.VertexFormat(dev, l.map((semantic) => ({ semantic, components: 4, type: pc.TYPE_FLOAT32 }))); this.format = form(inst); this.formatHurt = form([...inst, pc.SEMANTIC_ATTR2, pc.SEMANTIC_ATTR3, pc.SEMANTIC_ATTR4]); this.scars = scarTexture(dev);
    for (const m of head) {
      const c = v3((m.lo[0] + m.hi[0]) / 2, (m.lo[1] + m.hi[1]) / 2, (m.lo[2] + m.hi[2]) / 2), e = v3((m.hi[0] - m.lo[0]) / 2, (m.hi[1] - m.lo[1]) / 2, (m.hi[2] - m.lo[2]) / 2); m.c = c; m.r = e.len();
      m.lod = m.i.slice(0, 2).map(([a, n]) => { const q = new pc.Mesh(dev); q.vertexBuffer = this.vb; q.indexBuffer[0] = this.ib; q.primitive[0] = { type: pc.PRIMITIVE_TRIANGLES, base: a, baseVertex: 0, count: n, indexed: true } as any; q.aabb = new pc.BoundingBox(new pc.Vec3(c.x, c.y, c.z), new pc.Vec3(e.x, e.y, e.z)); (q as any).incRefCount(); return q; }); this.models.set(m.name, m);
    }
    // three picture arrays: color with holes, normal, shade / gloss / metal
    const get = async (k: 'c' | 'n' | 'o') => Promise.all(LAYERS.map(async (n) => { const im = await picture(`prop-${n}.${k}.avif`, half || k === 'o'); done++; return im; })); let done = 0, over = false; const jobs = Promise.all([get('c'), get('n'), get('o')]); void jobs.then(() => { over = true; }, () => { over = true; });
    while (!over) { await step(done / (LAYERS.length * 3)); await new Promise((r) => setTimeout(r, 30)); }
    const maps = (await jobs).map((l, k) => new pc.Texture(dev, { name: 'prop' + k, width: l[0].width, height: l[0].height, arrayLength: l.length, format: k ? pc.PIXELFORMAT_RGBA8 : pc.PIXELFORMAT_SRGBA8, mipmaps: true, anisotropy: half ? 2 : 8, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT, levels: [l] } as any));
    const blank = new pc.Texture(dev, { name: 'blankenv', width: 512, height: 512, format: pc.PIXELFORMAT_RGBA8, mipmaps: false });
    const make = (look: Look, broken: boolean, hurt = false) => {
      const m = new pc.StandardMaterial(); m.name = 'prop-' + look + (broken ? '-broken' : hurt ? '-hurt' : ''); m.useMetalness = true; m.metalness = look === 'glass' ? 0 : 1; m.gloss = 1; m.envAtlas = blank; m.useSkybox = false; m.useFog = false; (m as any).ambientSH = new Float32Array(27);
      if (look === 'cut') { m.alphaTest = 0.45; m.cull = pc.CULLFACE_NONE; m.twoSidedLighting = true; } if (look === 'glass') { m.opacity = 0.2; m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; m.cull = pc.CULLFACE_NONE; m.twoSidedLighting = true; }
      for (const [lang, set] of [[pc.SHADERLANGUAGE_WGSL, PROP_W], [pc.SHADERLANGUAGE_GLSL, PROP_G]] as const) for (const [k, src] of Object.entries(set(look, broken, hurt))) m.getShaderChunks(lang).set(k, src); m.shaderChunksVersion = '2.25';
      for (const [n, s] of [['aUv', pc.SEMANTIC_TEXCOORD0], ['aTone', pc.SEMANTIC_ATTR10], ['aInfo', pc.SEMANTIC_ATTR8], ['iPlace', pc.SEMANTIC_ATTR11], ['iTurn', pc.SEMANTIC_ATTR12], ['iShR', pc.SEMANTIC_ATTR14], ['iShG', pc.SEMANTIC_ATTR15], ['iShB', pc.SEMANTIC_ATTR9], ['iTint', pc.SEMANTIC_ATTR13]] as const) m.setAttribute(n, s);
      if (hurt) { m.setAttribute('iHitA', pc.SEMANTIC_ATTR2); m.setAttribute('iHitB', pc.SEMANTIC_ATTR3); m.setAttribute('iHitC', pc.SEMANTIC_ATTR4); m.setParameter('scarMap', this.scars); }
      m.onUpdateShader = (o: any) => { o.useAO = true; o.litOptions.useAo = true; return o; };
      m.setParameter('propColor', maps[0]); m.setParameter('propNormal', maps[1]); m.setParameter('propOrm', maps[2]); m.setParameter('uPower', 1); m.update(); return m;
    };
    this.mats = { solid: make('solid', false), cut: make('cut', false), glass: make('glass', false) }; this.broken = { solid: make('solid', true), cut: make('cut', true), glass: make('glass', true) }; this.hurt = { solid: make('solid', false, true), cut: make('cut', false, true), glass: this.mats.glass };
    this.shade = new pc.ShaderMaterial({ uniqueName: 'propShade', vertexGLSL: SHADE_G[0], fragmentGLSL: SHADE_G[1], vertexWGSL: SHADE_W[0], fragmentWGSL: SHADE_W[1], attributes: { aPos: pc.SEMANTIC_POSITION, aBox: pc.SEMANTIC_ATTR10, aSoft: pc.SEMANTIC_TEXCOORD0 } }); this.shade.blendType = pc.BLEND_PREMULTIPLIED; this.shade.depthWrite = false; this.shade.cull = pc.CULLFACE_NONE; this.shade.update();
    this.caster = new pc.StandardMaterial(); this.caster.cull = pc.CULLFACE_NONE; this.caster.name = 'caster'; this.caster.update();
  }
  look(m: Model): Look { return m.glass ? 'glass' : m.cut ? 'cut' : 'solid'; }
}

const OUT = -2; /** name of the node that stays visible when a sequence hides the level */ export const OUTER = 'props-outside';
/** One visible copy of a model. */
let ids = 0;
export class PropItem {
  /** a number of its own */ no = ++ids;
  data = new Float32Array(HURT); /** has holes */ hurt = false; private next = 0; c = v3(); r: number; on = true; /** in a room that can be seen from here */ near = true; zone = -1; group: Group | null = null; stamp = 0; private t = 0; tone: RGB = [1, 1, 1];
  constructor(private set: PropSet, public m: Model) { this.r = m.r; this.data.set([1, 1, 1, 1], 20); this.data[7] = 1; this.data[3] = 1; }
  place(p: V3, q: Quat, s = this.data[3]) { const d = this.data; d[0] = p.x; d[1] = p.y; d[2] = p.z; d[3] = s; d[4] = q.x; d[5] = q.y; d[6] = q.z; d[7] = q.w; q.rot(this.c.copy(this.m.c).mul(s), this.c).add(p); this.r = this.m.r * s; this.stamp++; }
  /** Same calls as an Actor of the view, so that sequences and things can use furniture too. */
  light(p: V3, dt: number) { this.t -= dt; if (this.t > 0) return; this.t = 0.08; void p; this.set.relight(this); }
  tint(c?: RGB, glow = 1) { const d = this.data, t = c ?? this.tone; if (d[20] === t[0] && d[21] === t[1] && d[22] === t[2] && d[23] === glow) return; d[20] = t[0]; d[21] = t[1]; d[22] = t[2]; d[23] = glow; this.stamp++; }
  /** A hole at l (place on the model), seen from side ax (+x, -x, +y, -y, +z, -z). s: half its size in meters on the model */
  wound(l: V3, ax: number, cell: number, s: number) { if (this.m.glass) return; this.data.set([l.x, l.y, l.z, ax + cell * 8 + 128 * Math.max(1, Math.min(400, Math.round(s * 100)))], INST + this.next * 4); this.next = (this.next + 1) % 3; this.stamp++; if (!this.hurt) { this.hurt = true; this.set.regroup(this); } }
  heal() { if (!this.hurt) return; this.data.fill(0, INST); this.hurt = false; this.next = 0; this.stamp++; this.set.regroup(this); }
  // sequences use furniture and models of the view alike
  private node: pc.Entity | null = null; mis: pc.MeshInstance[] = [];
  get e(): pc.Entity { if (!this.node) { this.node = new pc.Entity('prop'); const me = this; this.node.setLocalScale = function (x: any, y = x, z = x) { me.data[3] = Math.max(+x, +y, +z); me.stamp++; return me.node; } as any; } return this.node; }
  cast(on: boolean) { void on; }
  /** Light that does not come from a room, for sequences outside the level. */
  fixed(sh: Float32Array, env: pc.Texture) { const d = this.data; for (let c = 0; c < 3; c++) for (let k = 0; k < 4; k++) d[8 + c * 4 + k] = sh[k * 3 + c]; this.stamp++; this.set.outside(this, env); }
  show(on: boolean) { this.on = on; }
  destroy() { this.set.drop(this); }
}

/** All copies of one model in one room. */
class Group {
  items: PropItem[] = []; mis: (pc.MeshInstance | null)[] = [null, null]; bufs: (pc.VertexBuffer | null)[] = [null, null]; sums = [0, 0]; node = new pc.Entity('prop');
  constructor(private set: PropSet, public m: Model, public zone: number, private hurt = false) { (zone === OUT ? set.outer : set.root).addChild(this.node); }
  /** Copies what is visible into the buffer of this level of detail. Nothing happens while the same things stay in view. */
  fill(lod: number, list: PropItem[], n: number) {
    let mi = this.mis[lod]; if (!n) { if (mi) mi.visible = false; return; }
    let sum = n; for (let i = 0; i < n; i++) sum = (Math.imul(sum, 31) + list[i].stamp * 7919 + list[i].no) | 0; const lib = this.set.lib; let vb = this.bufs[lod];
    if (!vb || vb.numVertices < n) { vb?.destroy(); const cap = Math.max(4, n + (n >> 1)); vb = this.bufs[lod] = new pc.VertexBuffer(lib.dev, this.hurt ? lib.formatHurt : lib.format, cap, { usage: pc.BUFFER_DYNAMIC }); this.sums[lod] = 0; if (mi) mi.setInstancing(vb); }
    if (!mi) { mi = this.mis[lod] = this.set.instance(this.m, lod, this.zone, this.node, (this.hurt ? lib.hurt : lib.mats)[lib.look(this.m)]); mi.setInstancing(vb); }
    if (this.sums[lod] !== sum) { this.sums[lod] = sum; const out = new Float32Array(vb.lock() as ArrayBuffer); for (let i = 0; i < n; i++) out.set(this.hurt ? list[i].data : list[i].data.subarray(0, INST), i * (this.hurt ? HURT : INST)); vb.unlock(); }
    mi.instancingCount = n; mi.visible = true;
  }
  destroy() { for (const b of this.bufs) b?.destroy(); this.node.destroy(); }
}

interface Piece { c: V3; v: V3; q: Quat; av: V3; r: number; rest: boolean; mid: V3; h: V3; /** lies down flat: where to, and how far it has come */ to: { c: V3; q: Quat; k: number } | null }
interface Wreck { mi: pc.MeshInstance; node: pc.Entity; vb: pc.VertexBuffer; pieces: Piece[]; m: Model; s: number; age: number; at: V3; uni: Float32Array; busy: boolean }

const AX = [v3(), v3(), v3()];
/** Everything drawn of the furniture of one chapter. */
export class PropSet {
  root = new pc.Entity('props'); private groups = new Map<string, Group>(); private items: PropItem[] = []; private of: PropItem[] = []; private revs: number[] = []; private wrecks: Wreck[] = []; private w: World | null = null; private sh = new Float32Array(12); private rng = new Rng(9); private blocks: Block[] = []; private blockOf: (Block | null)[] = []; private slot: number[] = []; private moving = new Set<number>(); /** in the air, its shadow is already gone: nothing to write until it lies still */ private air: boolean[] = []; drawn = 0;
  private hid: Unseen;
  constructor(public lib: PropLibrary, private g: Gfx, private lv: LevelView) { this.hid = new Unseen(lv.level, lv.nav); g.app.root.addChild(this.root); g.app.root.addChild(this.outer); }

  /** For the loading screen: one copy of everything in both levels of detail, and one broken thing of each kind, wherever they are. */
  private every = false; private samples: PropItem[] = []; /** the room for which the shadows of the furniture were sorted out */ private room = -9; private tick = 0;
  all(on: boolean) {
    this.every = on; if (!on) { for (const it of this.samples) it.heal(); this.samples.length = 0; for (const x of this.wrecks) this.junk(x); this.wrecks.length = 0; return; } const had = new Set<string>();
    this.w?.props.list.forEach((p, i) => { const it = this.of[i], k = `${this.lib.look(it.m)} ${!!this.lv.level.zones[it.zone]?.sun} ${this.lv.mirrored.has(it.zone)}`; if (!had.has(k)) { had.add(k); this.shatter(i, v3()); it.wound(v3(), 0, 0, 0.1); this.samples.push(it); } });
  }

  instance(m: Model, lod: number, zone: number, node: pc.Entity, mat: pc.StandardMaterial) {
    const mi = new pc.MeshInstance(m.lod[lod], mat); mi.castShadows = false; const e = new pc.Entity(); node.addChild(e); e.addComponent('render', { meshInstances: [mi], castShadows: false, layers: this.lv.mirrored.has(zone) ? [pc.LAYERID_WORLD, this.g.mirrorLayer.id] : [pc.LAYERID_WORLD] });
    mi.mask = LIT | (this.lv.level.zones[zone]?.sun ? SUNLIT : 0); mi.cull = false; if (m.glass) mi.drawBucket = 110;
    mi.setParameter('texture_envAtlas', zone === OUT ? this.outEnv! : this.lv.env[zone] ?? this.lv.env[0]); return mi;
  }
  /** Light at the place of the item, from the probes around it. */
  relight(it: PropItem) { const z = this.lv.probe(it.c, this.sh); it.data.set(this.sh, 8); it.stamp++; if (z !== it.zone) this.move(it, z); }
  /** Objects of sequences outside the level hang below their own node, because the level is hidden meanwhile. */
  outer = new pc.Entity(OUTER); private outEnv: pc.Texture | null = null;
  outside(it: PropItem, env: pc.Texture) { this.outEnv = env; if (it.zone !== OUT) this.move(it, OUT); for (const [k, g] of this.groups) if (g.zone === OUT && k) for (const mi of g.mis) mi?.setParameter('texture_envAtlas', env); }
  private move(it: PropItem, zone: number) { this.leave(it); it.zone = zone; const k = it.m.name + ':' + zone + (it.hurt ? 'h' : ''); let g = this.groups.get(k); if (!g) this.groups.set(k, (g = new Group(this, it.m, zone, it.hurt))); g.items.push(it); it.group = g; }
  /** After its first hole a piece of furniture is drawn with another material. */
  /** things with holes, each kind of them is drawn apart from the whole ones */ private sick: PropItem[] = [];
  regroup(it: PropItem) { if (it.group) this.move(it, it.zone); if (it.hurt) this.sick.push(it); else { const i = this.sick.indexOf(it); if (i >= 0) this.sick.splice(i, 1); } }
  /** No more broken parts and things with holes than the automatic quality allows. Of the older ones the farthest goes first. */
  private thin(cam: V3) { const k = this.g.q.particles; if (this.wrecks.length > MAX_WRECKS * k) this.junk(this.wrecks.shift()!); if (this.sick.length > MAX_HURT * k) { let far = 0; for (let i = 1; i < this.sick.length / 2; i++) if (this.sick[i].c.dist(cam) > this.sick[far].c.dist(cam)) far = i; this.sick[far].heal(); } }
  /** A shot hits furniture at p. cells: pictures of fitting holes for a kind of material. Returns what was hit. */
  hit(p: V3, n: V3, size: number, cells: (what: string) => number[]): Prop | null {
    const w = this.w; if (!w) return null; let best: Prop | null = null, bd = 0.25; w.props.around(p, 0.3, (q) => { const l = q.box.q.unrot(sub(p, q.c)), h = q.box.h, d = Math.hypot(Math.max(0, Math.abs(l.x) - h.x), Math.max(0, Math.abs(l.y) - h.y), Math.max(0, Math.abs(l.z) - h.z)); if (d < bd) { bd = d; best = q; } });
    const q = best as Prop | null; if (!q || q.gone) return q; const it = this.of[q.index], c = cells(q.kind.what); if (!it || !c.length) return q; const l = q.q.unrot(sub(p, q.p)).mul(1 / q.s), m = q.q.unrot(n.clone()), a = [Math.abs(m.x), Math.abs(m.y), Math.abs(m.z)], k = a.indexOf(Math.max(...a)), small = Math.min(1, q.r * 1.1);
    it.wound(l, k * 2 + ([m.x, m.y, m.z][k] < 0 ? 1 : 0), c[this.rng.int(c.length)], (size * small) / q.s); return q;
  }
  private leave(it: PropItem) { const g = it.group; if (!g) return; g.items.splice(g.items.indexOf(it), 1); g.sums = [0, 0]; it.group = null; }
  drop(it: PropItem) { this.leave(it); const i = this.items.indexOf(it); if (i >= 0) this.items.splice(i, 1); }
  /** A single copy that somebody else moves. */
  item(name: string) { const m = this.lib.models.get(name)!, it = new PropItem(this, m); this.items.push(it); return it; }

  /** A new game: everything stands in its place again. */
  start(w: World) {
    this.w = w; for (const it of [...this.of]) if (it) this.drop(it); this.of = []; this.revs = []; this.air = []; for (const x of this.wrecks) this.junk(x); this.wrecks.length = 0; this.sick.length = 0; this.moving.clear(); for (const b of this.blocks) b.destroy(); this.blocks = []; this.room = -9; this.blockOf = []; this.slot = [];
    const cells = new Map<string, number[]>(); w.props.list.forEach((p, i) => { this.adopt(p, i); const k = [p.c.x, p.c.y, p.c.z].map((v) => Math.floor(v / BLOCK)).join(','); const l = cells.get(k); if (l) l.push(i); else cells.set(k, [i]); });
    for (const l of cells.values()) { const b = new Block(this.lib, this.g, this.root, l.map((i) => w.props.list[i])); this.blocks.push(b); l.forEach((i, k) => { this.blockOf[i] = b; this.slot[i] = k; }); }
  }
  private adopt(p: Prop, i: number) { const it = this.item(p.m); it.place(p.p, p.q, p.s); const k = this.rng.range(0.93, 1.06), t = p.tint ?? [1, 1, 1]; it.tone = [t[0] * k, t[1] * k, t[2] * k]; it.tint(); it.show(!p.gone); this.relight(it); this.of[i] = it; this.revs[i] = p.rev; }

  /** Splits a piece of furniture into its parts. */
  shatter(i: number, v: V3) {
    const p = this.w!.props.list[i], it = this.of[i]; if (!p || !it) return; it.show(false); const m = it.m, s = p.s, R = this.rng; if (this.wrecks.length >= MAX_WRECKS) this.junk(this.wrecks.shift()!);
    const node = new pc.Entity('wreck'); this.root.addChild(node); const vb = new pc.VertexBuffer(this.lib.dev, this.lib.format, 1, { usage: pc.BUFFER_STATIC }), d = it.data.slice(0, INST); d.set([0, 0, 0, 1, 0, 0, 0, 1], 0); d[23] = 0; new Float32Array(vb.lock() as ArrayBuffer).set(d); vb.unlock();
    const mi = this.instance(m, 0, Math.max(0, it.zone), node, this.lib.broken[this.lib.look(m)]); mi.setInstancing(vb); mi.instancingCount = 1; const uni = new Float32Array(MAX_PIECES * 8), soft = p.kind.what === 'fabric' || p.kind.what === 'paper' ? 0.5 : 1;
    const pieces: Piece[] = m.p.map((q, k) => { const e = m.ext[k], mid = v3(e[3], e[4], e[5]).mul(s), c = p.q.rot(mid, v3()).add(p.p), out = sub(c, p.c), l = out.len(); if (l > 1e-3) out.mul(1 / l); return { c, mid, h: v3(Math.max(0.012, e[0] * s), Math.max(0.012, e[1] * s), Math.max(0.012, e[2] * s)), to: null, q: p.q.clone(), r: Math.max(0.02, q[3] * s * 0.55), rest: false, v: v.clone().mul(R.range(0.35, 1)).addS(out, R.range(0.6, 3.2) * soft).add(v3(R.range(-0.7, 0.7), R.range(0.3, 2.4) * soft, R.range(-0.7, 0.7))).addS(p.v, 0.5), av: R.dir().mul(R.range(2, 11) * soft) }; });
    const x: Wreck = { mi, node, vb, pieces, m, s, age: 0, at: p.c.clone(), uni, busy: true }; mi.setParameter('uPiece[0]', uni); this.wrecks.push(x); this.pose(x); this.touch(i);
  }
  private pose(x: Wreck) { const t = v3(); x.pieces.forEach((p, k) => { p.q.rot(t.copy(p.mid), t); const o = k * 8, u = x.uni; u[o] = p.c.x - t.x; u[o + 1] = p.c.y - t.y; u[o + 2] = p.c.z - t.z; u[o + 3] = x.s; u[o + 4] = p.q.x; u[o + 5] = p.q.y; u[o + 6] = p.q.z; u[o + 7] = p.q.w; }); x.mi.setParameter('uPiece[0]', x.uni); }
  private junk(x: Wreck) { x.node.destroy(); x.vb.destroy(); }
  /** Wind and explosions: parts of broken furniture closer than r to c are thrown away from it. */
  blow(c: V3, r: number, power: number) {
    for (const x of this.wrecks) { if (x.at.dist(c) > r + 6) continue; for (const p of x.pieces) { const d = p.c.dist(c); if (d > r || (!p.rest && x.age < 0.3)) continue; const k = (1 - d / r) * power; if (k < 0.6) continue; p.rest = false; p.to = null; p.v.copy(p.c).addS(c, -1).norm().mul(k).add(v3(0, k * 0.45, 0)).addS(this.rng.dir(), k * 0.25); p.av.copy(this.rng.dir()).mul(2 + k); x.busy = true; x.age = Math.min(x.age, 5); } }
  }
  private crumble(dt: number) {
    const b = this.w!.bvh; for (const x of this.wrecks) {
      if (!x.busy) continue; x.age += dt; let busy = false; const n = v3(), d = v3();
      for (const p of x.pieces) {
        if (p.rest) continue; busy = true;
        if (p.to) { const g = p.to; g.k += dt * 4.5; const k = Math.min(1, dt * 9 / Math.max(0.05, 1 - g.k)); p.c.lerp(g.c, k); const s = p.q.x * g.q.x + p.q.y * g.q.y + p.q.z * g.q.z + p.q.w * g.q.w < 0 ? -1 : 1, Q = p.q; Q.x += (g.q.x * s - Q.x) * k; Q.y += (g.q.y * s - Q.y) * k; Q.z += (g.q.z * s - Q.z) * k; Q.w += (g.q.w * s - Q.w) * k; Q.norm(); if (g.k >= 1) { p.rest = true; p.to = null; } continue; }
        p.v.y -= 9.8 * dt; p.v.mul(1 - damp(0.25, dt)); const a = p.av.len(); if (a > 0.01) { const u = p.av; p.q.copy(Quat.axis(u.x / a, u.y / a, u.z / a, Math.min(a, 18) * dt).mul(p.q)).norm(); }
        // how far the box of the part reaches in the direction it flies
        const l = p.v.len(); if (l > 1e-3) d.copy(p.v).mul(1 / l); const X = p.q.right(AX[0]), Y = p.q.up(AX[1]), Z = p.q.fwd(AX[2]), reach = (e: V3) => Math.abs(X.dot(e)) * p.h.x + Math.abs(Y.dot(e)) * p.h.y + Math.abs(Z.dot(e)) * p.h.z, r = reach(d);
        if (l > 1e-3 && b.cast(p.c, d, l * dt + r) && !b.hitBack) {
          n.copy(b.hitN); const gap = (b.hitT - r) * -d.dot(n); p.c.addS(d, clamp(b.hitT - r, -0.05, l * dt)); const vn = p.v.dot(n); if (vn < 0) p.v.addS(n, -vn * 1.28); p.v.mul(0.72); p.av.mul(0.55);
          if (n.y > 0.6 && (l < 1.5 || x.age > 7)) { // comes to lie on one of its sides
            const f = [X, Y, Z].map((e) => e.dot(n)), H = [p.h.x, p.h.y, p.h.z], big = Math.max(...H), score = H.map((e, i) => Math.abs(f[i]) - (0.7 * e) / big), side = score.indexOf(Math.max(...score)), from = [X, Y, Z][side].clone().mul(f[side] < 0 ? -1 : 1), ax = cross(from, n), s = ax.len(), q = s > 1e-3 ? Quat.axis(ax.x / s, ax.y / s, ax.z / s, Math.atan2(s, from.dot(n))).mul(p.q) : p.q.clone();
            const c = p.c.clone(), deep = b.cast(c, n.clone().mul(-1), r + 2) && !b.hitBack ? b.hitT : r + gap; p.to = { q, c: c.addS(n, H[side] - deep), k: 0 }; continue;
          }
        } else p.c.addS(p.v, dt);
        if (x.age > 14) p.rest = true;
      }
      this.pose(x); x.busy = busy;
    }
  }
  private touch(i: number) { const b = this.blockOf[i]; if (b) b.set(this.slot[i], this.w!.props.list[i]); }

  private vp = new pc.Mat4(); private planes = new Float32Array(24); private near: PropItem[] = []; private far: PropItem[] = [];
  /** Once per picture: what has moved, what is visible, and how close it is. px: picture height divided by twice the tangent of half the view angle. */
  frame(dt: number, zone: number, cam: V3, camera: pc.CameraComponent, px: number) {
    const w = this.w; if (!w) return; const list = w.props.list;
    for (let i = this.of.length; i < list.length; i++) { this.adopt(list[i], i); this.blockOf[i] = null; }
    for (const p of w.props.awake) this.moving.add(p.index);
    for (let i = 0; i < list.length; i++) { const p = list[i]; if (this.revs[i] === p.rev) continue; this.revs[i] = p.rev; const it = this.of[i]; it.show(!p.gone); if (!p.gone) { it.place(p.p, p.q, p.s); it.light(p.p, p.awake ? dt : 1); } const up = p.awake && !p.gone; if (!up || !this.air[i]) this.touch(i); this.air[i] = up; }
    for (const i of this.moving) if (!list[i].awake) { this.moving.delete(i); this.relight(this.of[i]); this.touch(i); }
    this.crumble(dt); this.thin(cam);
    const vp = (camera as any).camera.viewProjectionMatrix?.data as Float32Array | undefined ?? this.vp.mul2(camera.projectionMatrix, fresh(camera).viewMatrix).data, P = this.planes;
    for (let k = 0; k < 6; k++) { const s = k & 1 ? -1 : 1, a = k >> 1, x = vp[3] + s * vp[a], y = vp[7] + s * vp[4 + a], z = vp[11] + s * vp[8 + a], d = vp[15] + s * vp[12 + a], l = 1 / (Math.hypot(x, y, z) || 1); P[k * 4] = x * l; P[k * 4 + 1] = y * l; P[k * 4 + 2] = z * l; P[k * 4 + 3] = d * l; }
    if (this.every) { this.room = -9; for (const b of this.blocks) { b.on = true; b.show(); } for (const g of this.groups.values()) if (g.zone !== OUT && g.items.length) { g.fill(0, g.items, 1); g.fill(1, g.items, 1); } for (const x of this.wrecks) x.mi.visible = true; return; }
    // the lists of visible rooms: a lamp under the ceiling can be closer to a flight node of the next room than to one of its own, so every room around a piece counts
    if (zone !== this.room || ++this.tick % 20 === 0) { this.room = zone; this.hid.from(zone, false); for (const b of this.blocks) b.on = false; for (let i = 0; i < this.of.length; i++) { const it = this.of[i], b = this.blockOf[i]; it.near = !this.hid.hides(it, it.c, it.r); if (b && it.near) b.on = true; } for (const b of this.blocks) b.show(); }
    let drawn = 0; const detail = this.g.q.particles < 0.6 ? 1.6 : 1;
    for (const g of this.groups.values()) {
      let a = 0, b = 0; for (const it of g.items) {
        if (!it.on || !it.near) continue; const c = it.c, d = c.dist(cam), r = it.r; if (d > r) { const size = (r * px) / d; if (size < GONE * detail) continue; let out = false; for (let k = 0; k < 24 && !out; k += 4) if (P[k] * c.x + P[k + 1] * c.y + P[k + 2] * c.z + P[k + 3] < -r) out = true; if (out) continue; if (size < NEAR * detail) { this.far[b++] = it; continue; } }
        this.near[a++] = it;
      }
      g.fill(0, this.near, a); g.fill(1, this.far, b); drawn += a + b; const power = g.zone === OUT ? 1 : this.lv.dim[g.zone] ?? 1; for (const mi of g.mis) if (mi?.visible) { mi.setParameter('uPower', power); mi.setParameter('material_reflectivity', power); }
    }
    this.drawn = drawn; 
    for (const x of this.wrecks) {
      const c = x.at, d = c.dist(cam), r = x.m.r * x.s; let on = d < 90 && (d < r + 5 || (r * px) / d > 3); for (let k = 0; k < 24 && on; k += 4) if (P[k] * c.x + P[k + 1] * c.y + P[k + 2] * c.z + P[k + 3] < -(r + 4)) on = false;
      x.mi.visible = on; if (on) { const mesh = x.m.lod[d > r + 3 && (r * px) / d < NEAR * detail ? 1 : 0]; if (x.mi.mesh !== mesh) x.mi.mesh = mesh; }
    }
  }
  destroy() { for (const g of this.groups.values()) g.destroy(); this.groups.clear(); for (const x of this.wrecks) this.junk(x); for (const b of this.blocks) b.destroy(); this.root.destroy(); this.outer.destroy(); }
}

/** Shadows of the furniture in a part of the level: one mesh that throws them, and dark soft spots on the floor below everything that stands. */
class Block {
  private mesh!: pc.Mesh; private mi: pc.MeshInstance | null = null; private spots!: pc.Mesh; private spotMi: pc.MeshInstance | null = null; private at: { v: number; n: number; i: number; k: number }[] = []; private pos!: Float32Array; private idx!: Uint32Array; private sv!: Float32Array; private node = new pc.Entity('block'); private lay!: pc.Layer;
  constructor(private lib: PropLibrary, private g: Gfx, root: pc.Entity, list: Prop[]) {
    root.addChild(this.node); this.lay = g.casterLayer; let nv = 0, ni = 0; for (const p of list) { const m = lib.models.get(p.m)!, [, n] = m.i[2] ?? [0, 0], use = !m.glass && !p.soft && p.r > 0.22 && n > 0; this.at.push({ v: use ? nv : -1, n: 0, i: ni, k: use ? n : 0 }); if (!use) continue; const seen = new Set<number>(); for (let i = m.i[2][0]; i < m.i[2][0] + n; i++) seen.add(lib.idx[i]); this.at[this.at.length - 1].n = seen.size; nv += seen.size; ni += n; }
    if (ni) { this.pos = new Float32Array(nv * 3); this.idx = new Uint32Array(ni); this.mesh = new pc.Mesh(lib.dev); list.forEach((p, k) => this.write(k, p)); this.mesh.setPositions(this.pos); this.mesh.setIndices(this.idx); this.mesh.update(pc.PRIMITIVE_TRIANGLES); this.mi = new pc.MeshInstance(this.mesh, lib.caster, this.node); this.mi.castShadows = true; this.lay.addShadowCasters([this.mi]); }
    this.sv = new Float32Array(list.length * 4 * 9); const fmt = new pc.VertexFormat(lib.dev, [{ semantic: pc.SEMANTIC_POSITION, components: 3, type: pc.TYPE_FLOAT32 }, { semantic: pc.SEMANTIC_ATTR10, components: 4, type: pc.TYPE_FLOAT32 }, { semantic: pc.SEMANTIC_TEXCOORD0, components: 2, type: pc.TYPE_FLOAT32 }]), ix = new Uint32Array(list.length * 6); list.forEach((p, k) => { this.spot(k, p); ix.set([k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3], k * 6); });
    this.spots = new pc.Mesh(lib.dev); this.spots.vertexBuffer = new pc.VertexBuffer(lib.dev, fmt, list.length * 4, { usage: pc.BUFFER_DYNAMIC, data: this.sv.buffer as ArrayBuffer }); this.spots.indexBuffer[0] = new pc.IndexBuffer(lib.dev, pc.INDEXFORMAT_UINT32, ix.length, pc.BUFFER_STATIC, ix.buffer); this.spots.primitive[0] = { type: pc.PRIMITIVE_TRIANGLES, base: 0, baseVertex: 0, count: ix.length, indexed: true } as any;
    const lo = v3(1e9, 1e9, 1e9), hi = v3(-1e9, -1e9, -1e9); for (const p of list) { lo.set(Math.min(lo.x, p.c.x - p.r), Math.min(lo.y, p.c.y - p.r), Math.min(lo.z, p.c.z - p.r)); hi.set(Math.max(hi.x, p.c.x + p.r), Math.max(hi.y, p.c.y + p.r), Math.max(hi.z, p.c.z + p.r)); }
    // roomy, because things roll away
    this.spots.aabb = new pc.BoundingBox(new pc.Vec3((lo.x + hi.x) / 2, (lo.y + hi.y) / 2, (lo.z + hi.z) / 2), new pc.Vec3((hi.x - lo.x) / 2 + 6, (hi.y - lo.y) / 2 + 3, (hi.z - lo.z) / 2 + 6)); if (this.mi) { this.mesh.aabb = this.spots.aabb.clone(); }
    this.spotMi = new pc.MeshInstance(this.spots, lib.shade); this.spotMi.castShadows = false; this.spotMi.drawBucket = 90; this.node.addComponent('render', { meshInstances: [this.spotMi], castShadows: false, layers: [pc.LAYERID_WORLD] }); void g;
  }
  /** Corners of the coarse model at the place of the furniture. Without a place all triangles collapse. */
  private write(k: number, p: Prop) {
    const a = this.at[k]; if (a.v < 0) return; const m = this.lib.models.get(p.m)!, [i0, n] = m.i[2]; if (p.gone || p.awake) { this.idx.fill(a.v, a.i, a.i + n); return; }
    const map = new Map<number, number>(), t = v3(); let v = a.v; for (let i = 0; i < n; i++) { const c = this.lib.idx[i0 + i]; let q = map.get(c); if (q === undefined) { map.set(c, (q = v++)); p.q.rot(t.set(this.lib.pos[c * 3] * p.s, this.lib.pos[c * 3 + 1] * p.s, this.lib.pos[c * 3 + 2] * p.s), t).add(p.p); this.pos[q * 3] = t.x; this.pos[q * 3 + 1] = t.y; this.pos[q * 3 + 2] = t.z; } this.idx[a.i + i] = q; }
  }
  private spot(k: number, p: Prop) {
    const o = k * 36, d = this.sv, up = p.q.up(v3()); d.fill(0, o, o + 36); if (p.gone || p.soft || p.kind.hangs || p.awake || up.y < 0.97 || Math.abs(p.off.y - p.box.h.y) > 0.05 || p.r < 0.08) return;
    const h = p.box.h, e = Math.min(0.55, 0.06 + h.y * 0.45), X = p.q.right(v3()), Z = p.q.fwd(v3()), y = p.p.y + 0.006, dark = Math.min(0.75, 0.3 + h.y * 0.7), c = p.c;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([s, t], i) => { const a = o + i * 9, u = s * (h.x + e), v = t * (h.z + e); d[a] = c.x + X.x * u + Z.x * v; d[a + 1] = y; d[a + 2] = c.z + X.z * u + Z.z * v; d[a + 3] = u; d[a + 4] = v; d[a + 5] = h.x; d[a + 6] = h.z; d[a + 7] = e; d[a + 8] = dark; });
  }
  set(k: number, p: Prop) { if (this.mi && this.at[k].v >= 0) { this.write(k, p); this.mesh.setPositions(this.pos); this.mesh.setIndices(this.idx); const b = this.mesh.aabb.clone(); this.mesh.update(pc.PRIMITIVE_TRIANGLES, false); this.mesh.aabb = b; } this.spot(k, p); const vb = this.spots.vertexBuffer; new Float32Array(vb.lock() as ArrayBuffer).set(this.sv); vb.unlock(); }
  /** some of its furniture stands in a room that can be seen */ on = true;
  show() { if (this.mi) this.mi.visible = this.on; if (this.spotMi) this.spotMi.visible = this.on; }
  destroy() { if (this.mi) { this.lay.removeShadowCasters([this.mi]); this.mi.destroy(); } this.node.destroy(); }
}
void clamp; void cross; void smooth;
