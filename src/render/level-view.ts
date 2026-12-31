import * as pc from 'playcanvas';
import type { LevelDef } from '../level/types';
import { MATS } from '../level/materials';
import { Bake, PROBE_CUBE, fromHalf, toHalf } from '../level/bakefile';
import { Daylight, LIT, SUNLIT } from './daylight';
import { Gfx, lin } from './gfx';
import { loadSurfaces } from './surfaces';
import { TexSet, leafTexture, paint, signTexture, skyCube } from './textures';
import type { Nav } from '../level/nav';
import type { V3 } from '../core/math';

/** Shared exponent texels to half floats: WebGPU cannot use the packed format as a render attachment, which the engine asks for. */
function unpack(src: Uint32Array, w: number, L: LevelDef) {
  const gain = new Float32Array(src.length).fill(1), b = L.b;
  for (const c of b.charts) { const g = L.zones[b.triZone[c.tris[0]]].gain; if (g !== 1) for (let y = c.y; y < c.y + c.h; y++) gain.fill(g, y * w + c.x, y * w + c.x + c.w); }
  const out = new Uint16Array(src.length * 4), mul = new Float32Array(32); for (let e = 0; e < 32; e++) mul[e] = Math.pow(2, e - 24);
  for (let i = 0, o = 0; i < src.length; i++, o += 4) { const v = src[i], k = mul[v >>> 27] * gain[i]; out[o] = toHalf((v & 511) * k); out[o + 1] = toHalf(((v >>> 9) & 511) * k); out[o + 2] = toHalf(((v >>> 18) & 511) * k); out[o + 3] = 0x3c00; }
  return out;
}

const SHADERDEF_LM = 64, SHADERDEF_DIRLM = 128;

export class LevelView {
  root = new pc.Entity('level');
  tex: Record<string, TexSet> = {};
  env: pc.Texture[] = [];
  mats: pc.StandardMaterial[] = [];
  water!: pc.StandardMaterial;
  zoneMeshes: pc.MeshInstance[][] = [];
  light!: pc.Texture; dir!: pc.Texture; day!: Daylight;
  sh: Float32Array; private count: number;

  constructor(private gfx: Gfx, public level: LevelDef, private bake: Bake, private nav: Nav) {
    const p = bake.probes; this.sh = new Float32Array(p.length);
    for (let i = 0; i < p.length; i++) this.sh[i] = fromHalf(p[i]) * level.zones[nav.zone[Math.floor(i / 27)]].gain;
    this.count = p.length / 27;
  }

  /** Builds everything; yields between steps so that the loading screen can move. */
  async build(half: boolean, step: (t: number, s: string) => Promise<void>) {
    const { device } = this.gfx, b = this.level.b, bake = this.bake;
    this.tex = await loadSurfaces(device, half, (t) => step(t * 0.5, 'Polishing the marble'));
    for (const n of ['water', 'hull']) { await step(0.55, 'Polishing the marble'); this.tex[n] = paint(device, n, half); }
    await step(0.62, 'Loading the light');
    const lm = { width: bake.w, height: bake.h, mipmaps: false, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR };
    this.light = new pc.Texture(device, { ...lm, name: 'lightmap', format: pc.PIXELFORMAT_RGBA16F, levels: [unpack(bake.light, bake.w, this.level)] as any });
    this.dir = new pc.Texture(device, { ...lm, name: 'lightdir', format: pc.PIXELFORMAT_RGBA8, levels: [bake.dir] });
    const sign = signTexture(device), leaf = leafTexture(device);
    await step(0.66, 'Loading the reflections');
    // reflections: one prefiltered atlas per zone from the baked cubes
    const S = PROBE_CUBE, fs = S * S;
    for (let z = 0; z < this.level.zones.length; z++) {
      await step(0.68 + z * 0.02, 'Loading the reflections');
      const faces: Uint16Array[] = [], gain = this.level.zones[z].gain, hv = (h: number) => (gain === 1 ? h : toHalf(fromHalf(h) * gain));
      for (let f = 0; f < 6; f++) { const o = (z * 6 + f) * fs * 3, d = new Uint16Array(fs * 4); for (let i = 0; i < fs; i++) { d[i * 4] = hv(bake.cubes[o + i * 3]); d[i * 4 + 1] = hv(bake.cubes[o + i * 3 + 1]); d[i * 4 + 2] = hv(bake.cubes[o + i * 3 + 2]); d[i * 4 + 3] = 0x3c00; } faces.push(d); }
      const cube = new pc.Texture(device, { name: 'cube' + z, width: S, height: S, cubemap: true, format: pc.PIXELFORMAT_RGBA16F, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [faces] as any });
      this.env.push(pc.EnvLighting.generateAtlas(cube, { size: 512, numReflectionSamples: 256, numAmbientSamples: 256 }));
      cube.destroy();
    }
    const sky = skyCube(device, [this.level.sun.x, this.level.sun.y, this.level.sun.z], half ? 256 : 512);
    this.gfx.app.scene.skybox = sky; this.gfx.app.scene.skyboxIntensity = 1;
    await step(0.88, 'Folding the towels');

    // one mesh per zone and surface
    const groups = new Map<string, number[]>();
    for (let t = 0; t < b.triMat.length; t++) { const k = b.triZone[t] + ':' + b.triMat[t]; let l = groups.get(k); if (!l) groups.set(k, (l = [])); l.push(t); }
    const remap = new Int32Array(b.pos.length / 3), leaves: pc.MeshInstance[] = [];
    for (const [k, tris] of groups) {
      const [zone, mi] = k.split(':').map(Number);
      remap.fill(-1);
      const pos: number[] = [], nrm: number[] = [], tan: number[] = [], u0: number[] = [], u1: number[] = [], idx: number[] = [];
      for (const t of tris) for (let c = 0; c < 3; c++) {
        const v = b.idx[t * 3 + c];
        if (remap[v] < 0) {
          remap[v] = pos.length / 3;
          pos.push(b.pos[v * 3], b.pos[v * 3 + 1], b.pos[v * 3 + 2]); nrm.push(b.nrm[v * 3], b.nrm[v * 3 + 1], b.nrm[v * 3 + 2]);
          tan.push(b.tan[v * 4], b.tan[v * 4 + 1], b.tan[v * 4 + 2], b.tan[v * 4 + 3]);
          u0.push(b.uv0[v * 2], b.uv0[v * 2 + 1]); u1.push(b.uv1[v * 2], b.uv1[v * 2 + 1]);
        }
        idx.push(remap[v]);
      }
      const mesh = new pc.Mesh(device);
      mesh.setPositions(pos); mesh.setNormals(nrm); mesh.setVertexStream(pc.SEMANTIC_TANGENT, tan, 4); mesh.setUvs(0, u0); mesh.setUvs(1, u1); mesh.setIndices(idx); mesh.update(pc.PRIMITIVE_TRIANGLES);
      const inst = new pc.MeshInstance(mesh, this.material(zone, mi, sign, leaf));
      inst.castShadows = false;
      if (!MATS[mi].emit && MATS[mi].kind !== 'glass' && MATS[mi].kind !== 'sign') {
        const names = (pc.MeshInstance as any).lightmapParamNames as string[];
        inst.setParameter(names[0], this.light); inst.setParameter(names[1], this.dir);
        const a = inst as any;
        a._updateShaderDefs(a._shaderDefs | SHADERDEF_LM | SHADERDEF_DIRLM);
      }
      const e = new pc.Entity(MATS[mi].name + zone);
      e.addComponent('render', { meshInstances: [inst], castShadows: false, layers: zone === 1 && MATS[mi].kind !== 'water' ? [pc.LAYERID_WORLD, this.gfx.mirrorLayer.id] : [pc.LAYERID_WORLD] });
      inst.mask = LIT | (this.level.zones[zone].sun ? SUNLIT : 0); // after addComponent, which resets it
      this.root.addChild(e);
      if (MATS[mi].kind === 'leaf') { inst.castShadows = true; leaves.push(inst); }
      (this.zoneMeshes[zone] ??= []).push(inst);
    }
    this.gfx.app.root.addChild(this.root);
    this.gfx.casterLayer.addShadowCasters(leaves);
    this.day = new Daylight(this.gfx, this.level); if (this.water) this.day.pool(this.water, this.level.water);
    this.gfx.onApply = () => this.day.apply(); this.gfx.apply();
  }

  private cache = new Map<string, pc.StandardMaterial>();
  private material(zone: number, i: number, sign: pc.Texture, leaf: pc.Texture) {
    const key = zone + ':' + i, had = this.cache.get(key); if (had) return had;
    const d = MATS[i], m = new pc.StandardMaterial(), t = this.tex[d.name];
    m.name = d.name + zone; m.useMetalness = true; m.diffuse = new pc.Color(1, 1, 1); m.envAtlas = this.env[zone]; m.useSkybox = false; m.useFog = false;
    m.ambient = new pc.Color(1, 1, 1);
    if (t) {
      m.diffuseMap = t.color; m.normalMap = t.normal; m.glossMap = t.orm; m.glossMapChannel = 'g'; m.gloss = 1; m.metalnessMap = t.orm; m.metalnessMapChannel = 'b'; m.metalness = 1; m.bumpiness = 1; if (d.name !== 'water') { m.aoMap = t.orm; m.aoMapChannel = 'r'; }
    } else { m.diffuse = lin(...d.albedo); m.gloss = d.gloss; m.metalness = d.metal; }
    if (d.emit) {
      const k = Math.max(...d.emit), L = 0.42; m.diffuse = new pc.Color(0, 0, 0); m.emissive = lin(d.emit[0] / k, d.emit[1] / k, d.emit[2] / k); m.emissiveIntensity = k * L; m.useLighting = false; m.envAtlas = null as any;
    }
    if (d.kind === 'sign') { m.diffuse = new pc.Color(0.02, 0.02, 0.02); m.emissive = new pc.Color(1, 1, 1); m.emissiveMap = sign; m.emissiveIntensity = 1.7; }
    if (d.kind === 'leaf') { m.diffuseMap = leaf; m.opacityMap = leaf; m.opacityMapChannel = 'a'; m.alphaTest = 0.4; m.cull = pc.CULLFACE_NONE; m.twoSidedLighting = true; m.gloss = 0.35; m.metalness = 0; }
    if (d.kind === 'glass') { m.diffuse = new pc.Color(0, 0, 0); m.normalMap = null as any; m.opacity = 0.1; m.blendType = pc.BLEND_NORMAL; m.depthWrite = false; m.gloss = 0.96; m.metalness = 0; m.cull = pc.CULLFACE_NONE; }
    if (d.kind === 'water') { this.water = m; m.reflectivity = 1; m.bumpiness = 0.35; m.metalness = 0; m.metalnessMap = null as any; }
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
    for (let k = 0; k < 27; k++) out[k] += (this.sh[o + k] - out[k]) * blend;
    return this.nav.zone[best];
  }

  update(t: number) {
    if (this.water) { this.water.normalMapOffset.set((t * 0.012) % 1, (t * 0.02) % 1); this.water.update(); }
  }
}
