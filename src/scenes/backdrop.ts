import * as pc from 'playcanvas';
import { Rng, type V3 } from '../core/math';
import { LIT } from '../render/daylight';
import type { Gfx } from '../render/gfx';
import { paint } from '../render/textures';
import type { Scene, Stage } from './types';

const HALF1 = 0x3c00;
const half = (x: number) => { if (x < 6e-5) return 0; const e = Math.floor(Math.log2(x)), m = Math.round((x / 2 ** e - 1) * 1024); return m === 1024 ? (e + 16) << 10 : ((e + 15) << 10) | m; };
type Look = { up: number[]; down: number[]; side: number[]; spots: { d: number[]; c: number[]; r: number }[] };
/** Light from all around for objects that are not in a room of the level: outside on the ice, and in the dark. */
const LOOKS: Record<Exclude<Stage, 'level'>, Look> = {
  space: { up: [0.004, 0.006, 0.012], side: [0.03, 0.05, 0.085], down: [0.12, 0.19, 0.29], spots: [{ d: [-0.32, 0.12, -0.94], c: [0.5, 0.42, 0.34], r: 0.86 }] },
  void: { up: [0.05, 0.045, 0.04], side: [0.022, 0.026, 0.034], down: [0.008, 0.009, 0.012], spots: [{ d: [0.5, 0.75, 0.4], c: [2.1, 1.6, 1], r: 0.9 }, { d: [-0.85, 0.3, 0.25], c: [0.3, 0.42, 0.6], r: 0.92 }] },
  deep: { up: [0.03, 0.15, 0.18], side: [0.008, 0.035, 0.046], down: [0.002, 0.007, 0.01], spots: [] },
};
const shine = (l: Look, x: number, y: number, z: number, k: number) => {
  const a = Math.abs(y), e = y > 0 ? l.up : l.down; let v = l.side[k] + (e[k] - l.side[k]) * Math.min(1, a * 1.8);
  for (const s of l.spots) { const n = Math.hypot(s.d[0], s.d[1], s.d[2]), c = (x * s.d[0] + y * s.d[1] + z * s.d[2]) / n; if (c > s.r) v += s.c[k] * Math.min(1, (c - s.r) / 0.04); } return v;
};

/** Small things seen from close up: no panel lines of ships on them. */
const SMALL = /^(biscuit|seat|coffee|boards|open-trunk|bell|guest-\d)/;

/** Everything around a sequence that does not play in a room: stars, sun, soft light and reflections. */
export class Backdrop {
  root = new pc.Entity('backdrop'); private sun = new pc.Entity('scene-sun'); private stars: pc.Entity | null = null;
  private sets = new Map<Stage, { env: pc.Texture; sh: Float32Array }>(); private clip: [number, number, pc.Color] | null = null; stage: Stage = 'level';
  constructor(private g: Gfx) {
    this.sun.addComponent('light', { type: 'directional', intensity: 0, castShadows: true, shadowType: pc.SHADOW_PCF5_32F, shadowResolution: 2048, shadowDistance: 240, numCascades: 2, shadowBias: 0.2, normalOffsetBias: 0.1, layers: g.lightLayers });
    this.sun.light!.light.mask = LIT; this.root.addChild(this.sun); this.root.enabled = false; g.app.root.addChild(this.root);
  }
  /** Reflections and soft light for objects on this stage. */
  light(stage: Exclude<Stage, 'level'>) {
    let s = this.sets.get(stage); if (s) return s; const l = LOOKS[stage], S = 32, sh = new Float32Array(27), faces: Uint16Array[] = []; let W = 0;
    const F: ((u: number, v: number) => number[])[] = [(u, v) => [1, -v, -u], (u, v) => [-1, -v, u], (u, v) => [u, 1, v], (u, v) => [u, -1, -v], (u, v) => [u, -v, 1], (u, v) => [-u, -v, -1]];
    for (const f of F) {
      const d = new Uint16Array(S * S * 4);
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const p = f(((i + 0.5) / S) * 2 - 1, ((j + 0.5) / S) * 2 - 1), n = Math.hypot(p[0], p[1], p[2]), w = 1 / (n * n * n), [x, y, z] = [p[0] / n, p[1] / n, p[2] / n], o = (j * S + i) * 4; W += w;
        for (let k = 0; k < 3; k++) { const c = shine(l, x, y, z, k); d[o + k] = half(c); sh[k] += c * w; sh[3 + k] += c * w * x * 2; sh[6 + k] += c * w * y * 2; sh[9 + k] += c * w * z * 2; } d[o + 3] = HALF1;
      }
      faces.push(d);
    }
    for (let k = 0; k < 12; k++) sh[k] /= W;
    const dev = this.g.device, cube = new pc.Texture(dev, { name: 'scene-cube', width: S, height: S, cubemap: true, format: pc.PIXELFORMAT_RGBA16F, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, levels: [faces] as any });
    s = { env: pc.EnvLighting.generateAtlas(cube, { size: 256, numReflectionSamples: 128, numAmbientSamples: 128 }), sh }; cube.destroy(); this.sets.set(stage, s); return s;
  }
  private field() {
    const r = new Rng(77), pos: number[] = [], nrm: number[] = [], col: number[] = [], idx: number[] = [], R = 45000;
    for (let i = 0; i < 2600; i++) {
      const d = r.dir(); if (i % 3 === 0) { d.y *= 0.25; d.x += d.y * 0.8; d.norm(); } // a third of them in a band
      const m = r.next(), big = m > 0.985, s = R * (big ? 0.0011 : 0.00045 + m * m * 0.0004), b = big ? 1 : 0.12 + m * m * 0.7, t = r.next(), c = t < 0.2 ? [1, 0.8, 0.6] : t > 0.75 ? [0.7, 0.85, 1] : [1, 0.97, 0.93];
      const h = Math.hypot(d.x, d.z) || 1, u = [d.z / h, 0, -d.x / h], v = [d.y * u[2], d.z * u[0] - d.x * u[2], -d.y * u[0]], n = pos.length / 3;
      for (const [a, e] of [[-1, 0], [0, -1], [1, 0], [0, 1]]) { pos.push(d.x * R + (u[0] * a + v[0] * e) * s, d.y * R + (u[1] * a + v[1] * e) * s, d.z * R + (u[2] * a + v[2] * e) * s); nrm.push(-d.x, -d.y, -d.z); col.push(c[0] * b * 255, c[1] * b * 255, c[2] * b * 255, 255); }
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
    }
    const m = new pc.Mesh(this.g.device); m.setPositions(pos); m.setNormals(nrm); m.setColors32(col); m.setIndices(idx); m.update(pc.PRIMITIVE_TRIANGLES);
    const mat = new pc.StandardMaterial(); mat.useLighting = false; mat.useSkybox = false; mat.useFog = false; mat.diffuse = new pc.Color(0, 0, 0); mat.emissive = new pc.Color(1, 1, 1); mat.emissiveVertexColor = true; mat.vertexColorGamma = true; mat.emissiveIntensity = 1.6; mat.cull = pc.CULLFACE_NONE; mat.update();
    const e = new pc.Entity('stars'), mi = new pc.MeshInstance(m, mat); mi.cull = false; e.addComponent('render', { meshInstances: [mi], castShadows: false }); this.root.addChild(e); return e;
  }
  set(stage: Stage, sun?: Scene['sun']) {
    this.stage = stage; const cam = this.g.cam.camera!, on = stage !== 'level'; this.root.enabled = on;
    if (on && !this.clip) { this.clip = [cam.nearClip, cam.farClip, cam.clearColor.clone()]; cam.clearColor = new pc.Color(0, 0, 0); } if (!on && this.clip) { [cam.nearClip, cam.farClip, cam.clearColor] = this.clip; this.clip = null; }
    if (!on) return; const space = stage === 'space'; if (space) { this.stars ??= this.field(); cam.nearClip = 0.3; cam.farClip = 60000; } else { cam.nearClip = 0.05; cam.farClip = 400; } if (this.stars) this.stars.enabled = space;
    const L = this.sun.light!; L.enabled = !!sun; if (sun) { L.color = new pc.Color(sun.color[0], sun.color[1], sun.color[2]).gamma(); L.intensity = sun.power; this.sun.setRotation(new pc.Quat().setFromDirections(new pc.Vec3(0, -1, 0), new pc.Vec3(sun.d[0], sun.d[1], sun.d[2]).normalize())); }
  }
  private skins = new Map<string, pc.StandardMaterial>();
  /** Natural surfaces for the outside, instead of the painted metal of ships and machines. */
  skin(model: string, metal: boolean, from: pc.StandardMaterial) {
    const kind = metal ? (SMALL.test(model) ? 'metal' : null) : SMALL.test(model) ? 'smooth' : { ice: 'snow', shaft: 'ice', planet: 'plain', seabed: 'snow' }[model]; if (!kind) return null; let m = this.skins.get(kind); if (m) return m; const t = kind === 'snow' || kind === 'ice' ? paint(this.g.device, kind) : null;
    m = from.clone(); (m as any).ambientSH = new Float32Array(27); m.diffuseMap = t?.color ?? null as any; m.normalMap = t?.normal ?? null as any; m.glossMap = t?.orm ?? null as any; m.glossMapChannel = 'g'; m.gloss = t ? 1 : kind === 'plain' ? 0.1 : metal ? 0.74 : 0.5; m.bumpiness = 0.9; m.update(); this.skins.set(kind, m); return m;
  }
  frame(cam: V3) { this.stars?.setPosition(cam.x, cam.y, cam.z); }
}
