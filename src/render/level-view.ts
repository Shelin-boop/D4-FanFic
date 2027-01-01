import { LAMPS, LampGlass, lampCorners, lampGlass, signGlass } from './lamp-glass';
import * as pc from 'playcanvas';
import type { LevelDef } from '../level/types';
import { MATS, SIGN_ROWS } from '../level/materials';
import { Bake, PROBE_CUBE, fromHalf, toHalf } from '../level/bakefile';
import { Daylight, LIT, SUNLIT } from './daylight';
import { Gfx, lin } from './gfx';
import { WetLight } from './water';
import type { Library } from './surfaces';
import { planet } from './planet';
import { signTexture, skyCube } from './textures';
import type { World } from '../sim/world';
import { Screens } from './screens';
import type { WaterDef } from '../level/types';
import type { Nav } from '../level/nav';
import { V3, v3 } from '../core/math';

/** Shared exponent texels to half floats: WebGPU cannot use the packed format as a render attachment, which the engine asks for. */
function unpack(src: Uint32Array, w: number, L: LevelDef) {
  const gain = new Float32Array(src.length).fill(1), b = L.b;
  for (const c of b.charts) { const g = L.zones[b.triZone[c.tris[0]]].gain; if (g !== 1) for (let y = c.y; y < c.y + c.h; y++) gain.fill(g, y * w + c.x, y * w + c.x + c.w); }
  const out = new Uint16Array(src.length * 4), mul = new Float32Array(32); for (let e = 0; e < 32; e++) mul[e] = Math.pow(2, e - 24);
  for (let i = 0, o = 0; i < src.length; i++, o += 4) { const v = src[i], k = mul[v >>> 27] * gain[i]; out[o] = toHalf((v & 511) * k); out[o + 1] = toHalf(((v >>> 9) & 511) * k); out[o + 2] = toHalf(((v >>> 18) & 511) * k); out[o + 3] = 0x3c00; }
  return out;
}

const SHADERDEF_LM = 64, SHADERDEF_DIRLM = 128, SHADERDEF_LMAMBIENT = 4096;

/** The baked light of a room can be dimmed: the shader part for the lightmap gets one more factor. */
const dimmable = (m: pc.StandardMaterial, device: pc.GraphicsDevice) => {
  for (const [lang, from, to, decl] of [[pc.SHADERLANGUAGE_WGSL, 'dLightmap = vec3f(1.0);', 'dLightmap = vec3f(uniform.uPower);', 'uniform uPower: f32;\n'], [pc.SHADERLANGUAGE_GLSL, 'dLightmap = vec3(1.0);', 'dLightmap = vec3(uPower);', 'uniform float uPower;\n']] as const) {
    const src = (pc.ShaderChunks.get(device, lang) as unknown as Map<string, string>).get('lightmapPS'); if (!src?.includes(from)) { console.warn('lightmap shader has changed'); continue; }
    m.getShaderChunks(lang).set('lightmapPS', decl + src.replace(from, to));
  }
  m.shaderChunksVersion = '2.25';
};
export interface Pool { mat: pc.StandardMaterial; y: number; lo: V3; hi: V3; mi?: pc.MeshInstance; def?: WaterDef }

/** Painted skies are strips of one color each. Here the colors of neighboring strips meet halfway at each corner, so that no steps show. */
const SHADES = /^(day|dusk)\d+$/, SKY_TOP = 2;
const spot = (g: string, p: ArrayLike<number>, v: number) => g + Math.round(p[v * 3] * 20) + ',' + Math.round(p[v * 3 + 1] * 20) + ',' + Math.round(p[v * 3 + 2] * 20);
function skyShades(b: { triMat: ArrayLike<number>; idx: ArrayLike<number>; pos: ArrayLike<number> }) {
  const at = new Map<string, Set<number>>(), out = new Map<string, number[]>();
  for (let t = 0; t < b.triMat.length; t++) { const g = SHADES.exec(MATS[b.triMat[t]].name)?.[1]; if (g) for (let c = 0; c < 3; c++) { const k = spot(g, b.pos, b.idx[t * 3 + c]); if (!at.has(k)) at.set(k, new Set()); at.get(k)!.add(b.triMat[t]); } }
  for (const [k, l] of at) { const s = [0, 0, 0]; for (const m of l) MATS[m].emit!.forEach((e, i) => { s[i] += e / l.size; }); out.set(k, s); }
  return out;
}

export class LevelView {
  root = new pc.Entity('level');
  env: pc.Texture[] = [];
  /** surfaces of still or moving water */ pools: Pool[] = [];
  zoneMeshes: pc.MeshInstance[][] = [];
  light!: pc.Texture; dir!: pc.Texture; day!: Daylight; private ripple: WetLight;
  /** brightness of the baked light per zone, kept up to date by update() */ dim: Float32Array;
  private junk: { destroy(): void }[] = []; private leaves: pc.MeshInstance[] = [];
  /** walls of flaps, clocks, signs that change */ private screens!: Screens;
  /** lamps in the walls, and where they were shot out */ glass = new LampGlass();
  /** rooms that a water surface mirrors */ mirrored = new Set<number>();
  sh: Float32Array; private count: number;

  constructor(private gfx: Gfx, private lib: Library, public level: LevelDef, private bake: Bake, readonly nav: Nav) {
    this.ripple = new WetLight(gfx, level); const p = bake.probes; this.sh = new Float32Array(p.length);
    for (let i = 0; i < p.length; i++) this.sh[i] = fromHalf(p[i]) * level.zones[nav.zone[Math.floor(i / 27)]].gain;
    this.count = p.length / 27; this.dim = new Float32Array(level.zones.length).fill(1);
  }

  /** Builds everything; yields between steps so that the loading screen can move. */
  async build(step: (t: number, s: string) => Promise<void>) {
    const { device } = this.gfx, b = this.level.b, bake = this.bake;
    const used = [...new Set(b.triMat)].map((i) => MATS[i]); if (this.level.waters?.length) used.push(MATS.find((m) => m.name === 'water')!);
    await this.lib.need(used.filter((d) => (!d.emit || d.inner) && d.kind !== 'glass' && d.kind !== 'sign').map((d) => d.like ?? d.name), (t) => step(t * 0.6, 'Polishing the marble'));
    await this.ripple.load(); await step(0.62, 'Loading the light');
    const lm = { width: bake.w, height: bake.h, mipmaps: false, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR };
    this.light = new pc.Texture(device, { ...lm, name: 'lightmap', format: pc.PIXELFORMAT_RGBA16F, levels: [unpack(bake.light, bake.w, this.level)] as any });
    this.dir = new pc.Texture(device, { ...lm, name: 'lightdir', format: pc.PIXELFORMAT_RGBA8, levels: [bake.dir] });
    const sign = signTexture(device, this.level.signs ?? [], SIGN_ROWS), leaf = this.lib.leaf; this.junk.push(this.light, this.dir, sign);
    await step(0.66, 'Loading the reflections');
    // reflections: one prefiltered atlas per zone from the baked cubes
    const S = PROBE_CUBE, fs = S * S;
    for (let z = 0; z < this.level.zones.length; z++) {
      await step(0.68 + z * 0.02, 'Loading the reflections');
      const faces: Uint16Array[] = [], gain = this.level.zones[z].gain, hv = (h: number) => (gain === 1 ? h : toHalf(fromHalf(h) * gain));
      for (let f = 0; f < 6; f++) { const o = (z * 6 + f) * fs * 3, d = new Uint16Array(fs * 4); for (let i = 0; i < fs; i++) { d[i * 4] = hv(bake.cubes[o + i * 3]); d[i * 4 + 1] = hv(bake.cubes[o + i * 3 + 1]); d[i * 4 + 2] = hv(bake.cubes[o + i * 3 + 2]); d[i * 4 + 3] = 0x3c00; } faces.push(d); }
      const cube = new pc.Texture(device, { name: 'cube' + z, width: S, height: S, cubemap: true, format: pc.PIXELFORMAT_RGBA16F, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [faces] as any });
      const atlas = pc.EnvLighting.generateAtlas(cube, { size: 512, numReflectionSamples: 256, numAmbientSamples: 256 }); this.env.push(atlas); this.junk.push(atlas);
      cube.destroy();
    }
    const sunny = this.level.zones.some((z) => z.sun);
    if (sunny) { const sky = skyCube(device, [this.level.sun.x, this.level.sun.y, this.level.sun.z], this.lib.half ? 256 : 512, this.level.haze, !this.level.planet); this.gfx.app.scene.skybox = sky; this.gfx.app.scene.skyboxIntensity = 1; this.junk.push(sky); const pl = this.level.planet, out = this.level.zones.find((z) => z.sun); if (pl && out) this.root.addChild(planet(device, this.level.sun, pl.d, pl.r, new V3(out.sun!.c.x, out.sun!.c.y, out.sun!.c.z))); } else this.gfx.app.scene.skybox = null as any;
    await step(0.88, 'Folding the towels');

    // one mesh per zone and surface
    const groups = new Map<string, number[]>();
    for (let t = 0; t < b.triMat.length; t++) { const k = b.triZone[t] + ':' + b.triMat[t]; let l = groups.get(k); if (!l) groups.set(k, (l = [])); l.push(t); }
    const remap = new Int32Array(b.pos.length / 3), leaves = this.leaves;
    const wet = this.mirrored;
    for (let t = 0; t < b.triMat.length; t++) if (MATS[b.triMat[t]].kind === 'water') wet.add(b.triZone[t]);
    for (const w of this.level.waters ?? []) this.level.zones.forEach((z, i) => { if (Math.abs(z.probe.x - w.box.c.x) < w.box.h.x && Math.abs(z.probe.z - w.box.c.z) < w.box.h.z) wet.add(i); });
    const sky = skyShades(b);
    for (const [k, tris] of groups) {
      const [zone, mi] = k.split(':').map(Number);
      remap.fill(-1);
      const pos: number[] = [], nrm: number[] = [], tan: number[] = [], u0: number[] = [], u1: number[] = [], col: number[] = [], idx: number[] = [], shade = SHADES.exec(MATS[mi].name)?.[1];
      for (const t of tris) for (let c = 0; c < 3; c++) {
        const v = b.idx[t * 3 + c];
        if (remap[v] < 0) {
          remap[v] = pos.length / 3;
          pos.push(b.pos[v * 3], b.pos[v * 3 + 1], b.pos[v * 3 + 2]); nrm.push(b.nrm[v * 3], b.nrm[v * 3 + 1], b.nrm[v * 3 + 2]);
          tan.push(b.tan[v * 4], b.tan[v * 4 + 1], b.tan[v * 4 + 2], b.tan[v * 4 + 3]);
          u0.push(b.uv0[v * 2], b.uv0[v * 2 + 1]); u1.push(b.uv1[v * 2], b.uv1[v * 2 + 1]);
          if (shade) { const m = sky.get(spot(shade, b.pos, v))!; col.push(m[0] / SKY_TOP, m[1] / SKY_TOP, m[2] / SKY_TOP, 1); }
        }
        idx.push(remap[v]);
      }
      const mesh = new pc.Mesh(device);
      mesh.setPositions(pos); mesh.setNormals(nrm); mesh.setVertexStream(pc.SEMANTIC_TANGENT, tan, 4); mesh.setUvs(0, u0); mesh.setUvs(1, u1); mesh.setIndices(idx); const lamp = LAMPS.test(MATS[mi].name), glass: Parameters<typeof lampCorners>[3] = [], text = MATS[mi].kind === 'sign', corners = lamp || text ? lampCorners(pos, nrm, idx, glass) : col; if (shade || lamp) mesh.setColors(corners); mesh.update(pc.PRIMITIVE_TRIANGLES);
      const mat = this.material(zone, mi, sign, leaf), inst = new pc.MeshInstance(mesh, mat); inst.setParameter('uPower', 1); if (lamp || text) this.glass.add(inst, glass!, text ? 1.2 : 0.35);
      if (MATS[mi].kind === 'water') { const bb = mesh.aabb, c = bb.center, h = bb.halfExtents; this.pools.push({ mat, y: c.y, lo: v3(c.x - h.x - 1, c.y, c.z - h.z - 1), hi: v3(c.x + h.x + 1, c.y + 40, c.z + h.z + 1), mi: inst }); }
      inst.castShadows = false;
      const e = new pc.Entity(MATS[mi].name + zone);
      e.addComponent('render', { meshInstances: [inst], castShadows: false, layers: wet.has(zone) && MATS[mi].kind !== 'water' ? [pc.LAYERID_WORLD, this.gfx.mirrorLayer.id] : [pc.LAYERID_WORLD] });
      // both after addComponent, which takes light map and mask away again
      if ((!MATS[mi].emit || MATS[mi].inner) && MATS[mi].kind !== 'glass' && MATS[mi].kind !== 'sign') {
        const names = (pc.MeshInstance as any).lightmapParamNames as string[];
        inst.setParameter(names[0], this.light); inst.setParameter(names[1], this.dir);
        const a = inst as any;
        a._updateShaderDefs(a._shaderDefs | SHADERDEF_LM | SHADERDEF_DIRLM | SHADERDEF_LMAMBIENT);
      }
      inst.mask = LIT | (this.level.zones[zone].sun ? SUNLIT : 0);
      this.root.addChild(e);
      if (MATS[mi].kind === 'leaf') { inst.castShadows = true; leaves.push(inst); }
      (this.zoneMeshes[zone] ??= []).push(inst);
    }
    for (const w of this.level.waters ?? []) this.surface(w);
    this.gfx.app.root.addChild(this.root);
    this.gfx.casterLayer.addShadowCasters(leaves);
    this.day = new Daylight(this.gfx, this.level); this.day.pools(this.pools);
    this.gfx.onApply = () => this.day.apply(); this.gfx.apply(); this.screens = new Screens(this.gfx, this, this.level.screens);
  }

  /** A water surface that can move: one sheet over the whole box, walls cut it off by themselves. */
  private surface(w: WaterDef) {
    const { c, h } = w.box, dev = this.gfx.device, m = new pc.Mesh(dev), nx = Math.max(1, Math.ceil(h.x / 20)), nz = Math.max(1, Math.ceil(h.z / 20)), pos: number[] = [], nrm: number[] = [], tan: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = c.x - h.x + (2 * h.x * i) / nx, z = c.z - h.z + (2 * h.z * j) / nz; pos.push(x, 0, z); nrm.push(0, 1, 0); tan.push(1, 0, 0, 1); uv.push(x / 6, -z / 6); if (i < nx && j < nz) { const k = j * (nx + 1) + i; idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2); } }
    m.setPositions(pos); m.setNormals(nrm); m.setVertexStream(pc.SEMANTIC_TANGENT, tan, 4); m.setUvs(0, uv); m.setIndices(idx); m.update(pc.PRIMITIVE_TRIANGLES);
    let zone = 0, bd = 1e9; this.level.zones.forEach((z, i) => { const d = Math.hypot(z.probe.x - c.x, z.probe.z - c.z) + Math.abs(z.probe.y - w.y) * 0.3; if (d < bd) { bd = d; zone = i; } });
    const t = this.lib.tex.water, mat = new pc.StandardMaterial(); mat.name = 'water:' + w.id; mat.useMetalness = true; mat.metalness = 0; mat.gloss = 0.97; mat.diffuse = lin(0.012, 0.075, 0.085); mat.normalMap = t.normal; mat.bumpiness = 0.35; mat.envAtlas = this.env[zone]; mat.useSkybox = false; mat.useFog = false; mat.opacity = 0.62; mat.blendType = pc.BLEND_NORMAL; mat.depthWrite = false; mat.cull = pc.CULLFACE_NONE; mat.twoSidedLighting = true; (mat as any).ambientSH = new Float32Array(27); this.junk.push(mat);
    const mi = new pc.MeshInstance(m, mat); mi.castShadows = false; mi.drawBucket = 100; const e = new pc.Entity('water:' + w.id); e.addComponent('render', { meshInstances: [mi], castShadows: false }); e.setLocalPosition(0, w.y, 0); mi.mask = LIT | (this.level.zones[zone].sun ? SUNLIT : 0); this.root.addChild(e);
    const near = this.nav.nearest(v3(c.x, w.y + 3, c.z)); if (near >= 0 && near < this.count) mi.setParameter('ambientSH[0]', this.sh.slice(near * 27, near * 27 + 27));
    this.pools.push({ mat, y: w.y, lo: v3(c.x - h.x, 0, c.z - h.z), hi: v3(c.x + h.x, 1e6, c.z + h.z), mi, def: w });
  }

  private cache = new Map<string, pc.StandardMaterial>();
  private material(zone: number, i: number, sign: pc.Texture, leaf: pc.Texture) {
    const key = zone + ':' + i, had = this.cache.get(key); if (had) return had;
    const d = MATS[i], m = new pc.StandardMaterial(), t = d.emit && !d.inner ? undefined : this.lib.tex[d.like ?? d.name]; this.junk.push(m);
    m.name = d.name + zone; m.useMetalness = true; m.diffuse = new pc.Color(1, 1, 1); m.envAtlas = this.env[zone]; m.useSkybox = false; m.useFog = false;
    m.ambient = new pc.Color(1, 1, 1);
    if (t) {
      m.diffuseMap = t.color; m.normalMap = t.normal; m.glossMap = t.orm; m.glossMapChannel = 'g'; m.gloss = 1; m.metalnessMap = t.orm; m.metalnessMapChannel = 'b'; m.metalness = 1; m.bumpiness = 1; if (d.kind !== 'water') { m.aoMap = t.orm; m.aoMapChannel = 'r'; } if (d.tint) m.diffuse = lin(...d.tint);
    } else { m.diffuse = lin(...d.albedo); m.gloss = d.gloss; m.metalness = d.metal; }
    if (d.emit && d.inner && t) { const e = d.emit.map((x, c) => x / d.albedo[c]), k = Math.max(...e); m.emissive = lin(e[0] / k, e[1] / k, e[2] / k); m.emissiveMap = t.color; m.emissiveIntensity = k * 0.42; } else if (d.emit) {
      const k = Math.max(...d.emit), L = 0.42; m.diffuse = new pc.Color(0, 0, 0); m.emissive = lin(d.emit[0] / k, d.emit[1] / k, d.emit[2] / k); m.emissiveIntensity = k * L; m.useLighting = false; m.envAtlas = null as any; if (SHADES.test(d.name)) { m.emissive = new pc.Color(1, 1, 1); m.emissiveIntensity = SKY_TOP * L; m.emissiveVertexColor = true; } if (LAMPS.test(d.name)) lampGlass(m);
    }
    if (d.kind === 'sign') { m.diffuse = new pc.Color(0.02, 0.02, 0.02); m.emissive = new pc.Color(1, 1, 1); m.emissiveMap = sign; m.emissiveIntensity = 1.7; signGlass(m, this.gfx.device); }
    if (d.kind === 'leaf') { m.diffuseMap = leaf; m.opacityMap = leaf; m.opacityMapChannel = 'a'; m.alphaTest = 0.4; m.cull = pc.CULLFACE_NONE; m.twoSidedLighting = false; m.gloss = 0.35; m.metalness = 0; }
    if (d.kind === 'glass') { m.diffuse = new pc.Color(0, 0, 0); m.normalMap = null as any; m.opacity = 0.1; m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; m.gloss = 0.96; m.metalness = 0; m.cull = pc.CULLFACE_NONE; }
    if (d.kind === 'water') { m.reflectivity = 1; m.bumpiness = 0.35; m.metalness = 0; m.metalnessMap = null as any; }
    if ((!d.emit || d.inner) && d.kind !== 'glass' && d.kind !== 'sign') { dimmable(m, this.gfx.device); this.ripple.add(m, zone); }
    m.update();
    this.cache.set(key, m);
    return m;
  }

  private near = -1;
  /** Copies the light probe closest to p into out (27 floats), blending over time. */
  sample(p: V3, out: Float32Array, blend: number) {
    let best = -1, bd = 1e9;
    this.nav.around(p, 6, (i, d) => { if (d < bd) { bd = d; best = i; } });
    if (best < 0) best = this.near < 0 ? 0 : this.near;
    this.near = best;
    if (best >= this.count) return this.nav.zone[best];
    const o = best * 27;
    const dim = this.dim[this.nav.zone[best]] ?? 1;
    for (let k = 0; k < 27; k++) out[k] += (this.sh[o + k] * dim - out[k]) * blend;
    return this.nav.zone[best];
  }

  /** Average light around p for something that stands there: four numbers per color. Returns the room. */
  probe(p: V3, out: Float32Array): number {
    out.fill(0); let sum = 0, best = -1, bd = 1e9; for (const r of [4, 9, 20]) { this.nav.around(p, r, (i, d) => { if (i >= this.count) return; if (d < bd) { bd = d; best = i; } }); if (best >= 0) break; }
    if (best < 0) return Math.max(0, this.nav.zone[0]); const z = this.nav.zone[best], reach = Math.sqrt(bd) + 3;
    this.nav.around(p, Math.min(20, reach), (i, d) => { if (i >= this.count || this.nav.zone[i] !== z) return; const w = 1 / (d + 0.6); sum += w; for (let k = 0; k < 4; k++) for (let c = 0; c < 3; c++) out[c * 4 + k] += this.sh[i * 27 + k * 3 + c] * w; });
    if (sum > 0) for (let k = 0; k < 12; k++) out[k] /= sum; return z;
  }

  /** For the loading screen: all rooms at once. */ private every = false; all(on: boolean) { this.every = on; this.lastZone = -2; }
  private lastDim = new Map<number, number>(); private lastZone = -2;
  /** Water, dimmed rooms, and which rooms can be seen from here. */
  update(t: number, w?: World, eye?: V3, zone = w?.zone ?? -1) {
    this.ripple.frame(t, w, eye); this.glass.frame(t);
    for (const p of this.pools) {
      const m = p.mat; m.normalMapOffset.set((t * 0.012) % 1, (t * 0.02) % 1); m.update();
      if (p.def && w) { const s = w.waters.find((x) => x.id === p.def!.id); if (s) { p.y = s.y; p.mi!.node.setLocalPosition(0, s.y, 0); } }
    }
    if (!w) return; this.screens.update(t, w);
    for (let z = 0; z < this.dim.length; z++) {
      const v = w.dim[z]?.v ?? 1; if (this.lastDim.get(z) === v) continue; this.lastDim.set(z, v); this.dim[z] = v;
      for (const mi of this.zoneMeshes[z] ?? []) { mi.setParameter('uPower', v); const m = mi.material as pc.StandardMaterial; if (m.emissiveIntensity !== 1 || m.emissiveMap) mi.setParameter('material_emissiveIntensity', m.emissiveIntensity * v); if (m.envAtlas) mi.setParameter('material_reflectivity', m.reflectivity * v); }
    }
    if (zone !== this.lastZone) { this.lastZone = zone; const sees = this.level.zones[zone]?.sees; for (let z = 0; z < this.zoneMeshes.length; z++) { const on = this.every || !sees || z === zone || sees.includes(z); for (const mi of this.zoneMeshes[z] ?? []) mi.visible = on; } }
  }

  /** Removes everything that belongs to this chapter. Surfaces and models stay for the next one. */
  destroy() {
    this.gfx.casterLayer.removeShadowCasters(this.leaves); this.gfx.onApply = () => {}; this.gfx.app.scene.skybox = null as any;
    this.screens.destroy(); this.ripple.destroy(); this.day.destroy(); this.root.destroy(); for (const j of this.junk) j.destroy(); this.junk.length = 0;
  }
}
