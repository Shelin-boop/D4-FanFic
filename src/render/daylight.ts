import * as pc from 'playcanvas';
import type { LevelDef } from '../level/types';
import { MATS } from '../level/materials';
import { type V3, v3 } from '../core/math';
import { type Gfx, fresh } from './gfx';
import type { Pool } from './level-view';

/**
 * Light groups. Every mesh is in LIT and gets lamps, shots and explosions. Meshes in rooms with a skylight are in
 * SUNLIT too, everything else skips the sun entirely. The engine offers fixed bits only, so its names do not fit.
 */
export const LIT = pc.MASK_AFFECT_LIGHTMAPPED;
export const SUNLIT = pc.MASK_AFFECT_DYNAMIC;

/* ------------------------------------------------ changes to the engine's fog
   The fog is only calculated inside the sunlit room: sharper beams for the same work, and no light
   leaks into rooms that lie outside the shadow map. */
const swap = (s: string, pairs: [string, string][]) => { for (const [a, b] of pairs) { if (!s.includes(a)) console.warn('fog shader has changed: ' + a); s = s.replace(a, b); } return s; };
const FOG_W = (s: string) => swap(s, [
  ['uniform uFogExtinction: f32;', 'uniform uFogExtinction: f32;\n\tuniform uRoomMin: vec3f;\n\tuniform uRoomMax: vec3f;'],
  ['let dt: f32 = rayLength / stepCount;', `let inv: vec3f = 1.0 / (rayDir + vec3f(1e-5));
		let ra: vec3f = (uniform.uRoomMin - uniform.uFogCameraPos) * inv;
		let rb: vec3f = (uniform.uRoomMax - uniform.uFogCameraPos) * inv;
		let lo: vec3f = min(ra, rb);
		let hi: vec3f = max(ra, rb);
		let t0: f32 = max(max(lo.x, max(lo.y, lo.z)), 0.0);
		let t1: f32 = min(min(hi.x, min(hi.y, hi.z)), rayLength);
		if (t1 <= t0) {
			output.color = vec4f(0.0, 0.0, 0.0, 1.0);
			return output;
		}
		let dt: f32 = (t1 - t0) / stepCount;`],
  ['let t: f32 = (i + noise) * dt;', 'let t: f32 = t0 + (i + noise) * dt;'],
]);
const FOG_G = (s: string) => swap(s, [
  ['uniform float uFogExtinction;', 'uniform float uFogExtinction;\n\tuniform vec3 uRoomMin;\n\tuniform vec3 uRoomMax;'],
  ['float dt = rayLength / stepCount;', `vec3 inv = 1.0 / (rayDir + vec3(1e-5));
		vec3 ra = (uRoomMin - uFogCameraPos) * inv;
		vec3 rb = (uRoomMax - uFogCameraPos) * inv;
		vec3 lo = min(ra, rb);
		vec3 hi = max(ra, rb);
		float t0 = max(max(lo.x, max(lo.y, lo.z)), 0.0);
		float t1 = min(min(hi.x, min(hi.y, hi.z)), rayLength);
		if (t1 <= t0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
		float dt = (t1 - t0) / stepCount;`],
  ['float t = (i + noise) * dt;', 'float t = t0 + (i + noise) * dt;'],
]);

// The engine blends the half size fog back with 2 x 2 samples and leaves smoothing to its temporal filter, which
// would smear a fast game. A 4 x 4 window is exactly as large as the noise pattern and removes it in one picture.
const JOIN_W = (s: string) => swap(s, [
  [s.slice(s.indexOf('let texel: vec2f'), s.indexOf('output.color = sum')), `let base: vec2f = floor(input.uv0 * uniform.uFogTextureSize.xy - 0.5) + 0.5;
		let f: vec2f = input.uv0 * uniform.uFogTextureSize.xy - base;
		var sum: vec4f = vec4f(0.0);
		var sumWeight: f32 = 0.0;
		for (var y: i32 = -1; y <= 2; y += 1) {
			for (var x: i32 = -1; x <= 2; x += 1) {
				let o: vec2f = vec2f(f32(x), f32(y));
				let uv: vec2f = (base + o) * uniform.uFogTextureSize.zw;
				let k: vec2f = clamp(vec2f(2.0) - abs(o - f), vec2f(0.0), vec2f(1.0));
				let w: f32 = (k.x * k.y + 0.001) / (1.0 + 24.0 * abs(getLinearScreenDepth(uv) - depth) / max(depth, 0.001));
				sum += textureSampleLevel(uFogTexture, uFogTextureSampler, uv, 0.0) * w;
				sumWeight += w;
			}
		}
		`]]);
const JOIN_G = (s: string) => swap(s, [
  [s.slice(s.indexOf('vec2 texel'), s.indexOf('gl_FragColor = sum')), `vec2 base = floor(uv0 * uFogTextureSize.xy - 0.5) + 0.5;
		vec2 f = uv0 * uFogTextureSize.xy - base;
		vec4 sum = vec4(0.0);
		float sumWeight = 0.0;
		for (int y = -1; y <= 2; y++) {
			for (int x = -1; x <= 2; x++) {
				vec2 o = vec2(float(x), float(y));
				vec2 uv = (base + o) * uFogTextureSize.zw;
				vec2 k = clamp(vec2(2.0) - abs(o - f), vec2(0.0), vec2(1.0));
				float w = (k.x * k.y + 0.001) / (1.0 + 24.0 * abs(getLinearScreenDepth(uv) - depth) / max(depth, 0.001));
				sum += texture2DLod(uFogTexture, uv, 0.0) * w;
				sumWeight += w;
			}
		}
		`]]);

/** Must run once, before the first fog pass exists: the engine registers its shader parts when it builds the pass. */
export function patchFog(device: pc.GraphicsDevice) {
  for (const [lang, fog, join] of [[pc.SHADERLANGUAGE_WGSL, FOG_W, JOIN_W], [pc.SHADERLANGUAGE_GLSL, FOG_G, JOIN_G]] as const) {
    const map = pc.ShaderChunks.get(device, lang) as unknown as Map<string, string>, set = map.set.bind(map);
    map.set = (k, v) => set(k, k === 'volumetricFogPS' ? fog(v) : k === 'volumetricFogCombinePS' ? join(v) : v);
  }
}

/* ------------------------------------------------ water that shows the room */
const WATER_W = `
uniform material_emissive: vec3f;
uniform material_emissiveIntensity: f32;
uniform uMirrorVP: mat4x4f;
uniform uMirrorGain: f32;
uniform uDry: f32;
var uMirror: texture_2d<f32>;
var uMirrorSampler: sampler;
fn getEmission() {
	// no water inside the cockpit
	if (distance(uniform.view_position, vPositionW) < uniform.uDry) { discard; }
	dEmission = uniform.material_emissive * uniform.material_emissiveIntensity;
	if (uniform.uMirrorGain > 0.0) {
		let p: vec4f = uniform.uMirrorVP * vec4f(vPositionW, 1.0);
		let toEye: vec3f = uniform.view_position - vPositionW;
		let far: f32 = length(toEye);
		let bend: vec2f = dNormalW.xz * 0.16 / (1.0 + far * 0.03);
		var uv: vec2f = p.xy / p.w * 0.5 + 0.5 + bend;
		uv.y = 1.0 - uv.y;
		let c: vec3f = textureSampleLevel(uMirror, uMirrorSampler, clamp(uv, vec2f(0.002), vec2f(0.998)), 0.0).rgb;
		let f: f32 = pow(1.0 - clamp(dot(toEye / far, dNormalW), 0.0, 1.0), 3.0);
		dEmission += min(c, vec3f(8.0)) * (0.13 + 0.8 * f) * uniform.uMirrorGain;
	}
}`;
const WATER_G = `
uniform vec3 material_emissive;
uniform float material_emissiveIntensity;
uniform mat4 uMirrorVP;
uniform float uMirrorGain;
uniform float uDry;
uniform sampler2D uMirror;
void getEmission() {
	if (distance(view_position, vPositionW) < uDry) discard;
	dEmission = material_emissive * material_emissiveIntensity;
	if (uMirrorGain > 0.0) {
		vec4 p = uMirrorVP * vec4(vPositionW, 1.0);
		vec3 toEye = view_position - vPositionW;
		float far = length(toEye);
		vec2 bend = dNormalW.xz * 0.16 / (1.0 + far * 0.03);
		vec2 uv = p.xy / p.w * 0.5 + 0.5 + bend;
		vec3 c = texture2DLod(uMirror, clamp(uv, vec2(0.002), vec2(0.998)), 0.0).rgb;
		float f = pow(1.0 - clamp(dot(toEye / far, dNormalW), 0.0, 1.0), 3.0);
		dEmission += min(c, vec3(8.0)) * (0.13 + 0.8 * f) * uMirrorGain;
	}
}`;

/** Sunlight with moving shadows, light in the dust, and the mirror image in the pool. */
export class Daylight {
  sun = new pc.Entity('sun'); private room = -1; private box = new pc.BoundingBox();
  private mirror = new pc.Entity('mirror'); private tex!: pc.Texture; private rt: pc.RenderTarget | null = null; private vp = new pc.Mat4(); private wet: Pool[] = []; private now: Pool | null = null; private node: pc.Entity | null = null; private solid: pc.MeshInstance[] = []; private has: boolean;
  private whole: Record<number, { mi: pc.MeshInstance; n: number }> = {};
  /** no water closer to the eye than this */ private dry = 1.7;
  /** A place above the first mirroring water, if there is one. */ get above(): V3 | null { const w = this.wet[0]; return w ? v3((w.lo.x + w.hi.x) / 2, w.y + 3, (w.lo.z + w.hi.z) / 2) : null; }
  /** The cockpit reaches 2.7 m forward. Seen from outside, the water may come close. */
  inside(on: boolean) { const d = on ? 2.7 : 0.4; if (d === this.dry) return; this.dry = d; for (const w of this.wet) w.mat.setParameter('uDry', d); }
  private stale = true; private seen = true; private lo = new Float32Array(3); private hi = new Float32Array(3);

  constructor(private g: Gfx, private level: LevelDef) {
    const app = g.app, d = level.sun; this.has = level.zones.some((z) => z.sun);
    this.sun.addComponent('light', { type: 'directional', color: new pc.Color(Math.pow(1, 1 / 2.2), Math.pow(0.895, 1 / 2.2), Math.pow(0.737, 1 / 2.2)), intensity: 4.8, castShadows: true, shadowType: pc.SHADOW_PCF5_32F, shadowResolution: 2048, shadowBias: 0.12, normalOffsetBias: 0.06, layers: [...g.lightLayers, g.sunLayer.id] });
    this.sun.light!.light.mask = SUNLIT;
    // a light entity shines along its negative y axis
    const q = new pc.Quat().setFromDirections(new pc.Vec3(0, -1, 0), new pc.Vec3(d.x, d.y, d.z)); this.sun.setRotation(q);
    app.root.addChild(this.sun); this.sun.enabled = this.has;
    this.mirror.addComponent('camera', { layers: [pc.LAYERID_SKYBOX, g.mirrorLayer.id], priority: -5, nearClip: 0.1, farClip: 300, clearColor: new pc.Color(0.02, 0.03, 0.04), frustumCulling: true });
    this.mirror.camera!.gammaCorrection = pc.GAMMA_NONE; this.mirror.camera!.toneMapping = pc.TONEMAP_NONE; this.mirror.enabled = false; app.root.addChild(this.mirror);
    this.casters(); this.enter(level.zones.findIndex((z) => z.sun)); g.frame.volumetricFog.light = (this.has ? this.sun.light! : null) as any;
  }

  /** Everything solid in the level as a few plain meshes: cut into blocks for lamps, so that a small light only draws what it can reach, and in one piece per room for the sun. */
  private casters() {
    const b = this.level.b, dev = this.g.device, S = 18, cells = new Map<string, number[]>(), mat = new pc.StandardMaterial(); mat.cull = pc.CULLFACE_NONE; mat.name = 'caster'; mat.update();
    for (let t = 0; t < b.triMat.length; t++) {
      if (!(b.triFlag[t] & 2) || MATS[b.triMat[t]].kind === 'leaf' || MATS[b.triMat[t]].kind === 'water') continue;
      const c = [0, 1, 2].map((k) => Math.floor((b.pos[b.idx[t * 3] * 3 + k] + b.pos[b.idx[t * 3 + 1] * 3 + k] + b.pos[b.idx[t * 3 + 2] * 3 + k]) / 3 / S)).join(',');
      let l = cells.get(c); if (!l) cells.set(c, (l = [])); l.push(t);
    }
    const node = (this.node = new pc.Entity('casters')); this.g.app.root.addChild(node); const out: pc.MeshInstance[] = [];
    const make = (tris: number[]) => {
      const at = new Map<string, number>(), pos: number[] = [], idx: number[] = [];
      for (const t of tris) for (let c = 0; c < 3; c++) {
        const v = b.idx[t * 3 + c] * 3, x = b.pos[v], y = b.pos[v + 1], z = b.pos[v + 2], k = x.toFixed(3) + y.toFixed(3) + '|' + z.toFixed(3); let i = at.get(k);
        if (i === undefined) { at.set(k, (i = pos.length / 3)); pos.push(x, y, z); } idx.push(i);
      }
      const m = new pc.Mesh(dev); m.setPositions(pos); m.setIndices(idx); m.update(pc.PRIMITIVE_TRIANGLES);
      const mi = new pc.MeshInstance(m, mat, node); mi.castShadows = true; return mi;
    };
    for (const tris of cells.values()) out.push(make(tris));
    this.solid = out; this.g.lampLayer.addShadowCasters(out);
    // for the sun: all blocks that lie in the beam through the room, seen along the light
    const d = this.level.sun, L = Math.hypot(d.x, d.y, d.z) || 1;
    this.level.zones.forEach((z, i) => {
      const s = z.sun; if (!s) return; const r = Math.hypot(s.h.x, s.h.y, s.h.z) + S * 0.87, tris: number[] = [];
      for (const [k, l] of cells) { const [x, y, w] = k.split(',').map((n) => (Number(n) + 0.5) * S), a = x - s.c.x, b = y - s.c.y, c = w - s.c.z, t = (a * d.x + b * d.y + c * d.z) / L; if (a * a + b * b + c * c - t * t <= r * r) for (const n of l) tris.push(n); }
      const same = Object.values(this.whole).find((x) => x.n === tris.length); if (same) { this.whole[i] = same; return; } const mi = make(tris); mi.visible = false; this.whole[i] = { mi, n: tris.length }; this.g.sunLayer.addShadowCasters([mi]);
    });
  }

  /** These water surfaces mirror what is in the mirror layer, one at a time: the one the camera is above. */
  pools(list: Pool[]) {
    this.wet = list; if (!list.length) return; this.tex = this.texture(4, 4);
    for (const { mat: m } of list) {
      m.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('emissivePS', WATER_G); m.getShaderChunks(pc.SHADERLANGUAGE_WGSL).set('emissivePS', WATER_W); m.shaderChunksVersion = '2.25';
      m.setParameter('uMirror', this.tex); m.setParameter('uMirrorGain', 0); m.setParameter('uMirrorVP', this.vp.data); m.setParameter('uDry', this.dry); m.update();
    }
  }
  private texture(w: number, h: number) { const d = this.g.device; return new pc.Texture(d, { name: 'mirror', width: w, height: h, format: d.getRenderableHdrFormat([pc.PIXELFORMAT_RG11B10F, pc.PIXELFORMAT_RGBA16F], true, 1) ?? pc.PIXELFORMAT_RGBA8, mipmaps: false, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE }); }

  /** Moves the shadow map to another sunlit room. */
  private enter(zone: number) {
    const s = this.level.zones[zone]?.sun; if (!s || zone === this.room) return; this.room = zone; this.stale = true; for (const x of Object.values(this.whole)) x.mi.visible = false; if (this.whole[zone]) this.whole[zone].mi.visible = true;
    this.box.center.set(s.c.x, s.c.y, s.c.z); this.box.halfExtents.set(s.h.x, s.h.y, s.h.z); this.sun.light!.shadowBounds = this.box;
    this.lo.set([s.c.x - s.h.x, s.c.y - s.h.y, s.c.z - s.h.z]); this.hi.set([s.c.x + s.h.x, s.c.y + s.h.y, s.c.z + s.h.z]);
  }

  /** Called before every picture. zone: where the camera is. beams: a lamp or search light is on. */
  frame(p: V3, zone: number, beams: boolean, power = 1) {
    // the shadow map covers the closest sunlit room
    let best = this.room, bd = 1e9; this.level.zones.forEach((z, i) => { if (!z.sun) return; const d = Math.hypot(p.x - z.sun.c.x, p.z - z.sun.c.z) - z.sun.h.x; if (d < bd) { bd = d; best = i; } });
    this.enter(best); const g = this.g, bright = this.has && bd < 45 && power > 0.004, L = this.sun.light!, q = this.g.q; if (L.intensity !== 4.8 * power) L.intensity = 4.8 * power;
    // the map lies still in the room, so every second picture is enough for what moves in it, and none while no sunlit room can be seen
    const S = this.level.zones[zone], seen = !S?.sees || !!S.sun || S.sees.some((z) => this.level.zones[z]?.sun); if (seen && !this.seen) this.stale = true; this.seen = seen;
    L.shadowUpdateMode = bright && ((seen && g.n & 1) || this.stale) ? pc.SHADOWUPDATE_THISFRAME : pc.SHADOWUPDATE_NONE; this.stale = !bright;
    const f = this.g.frame.volumetricFog, dev = this.g.device;
    const P = (f as any)._pass; // changes per picture go straight to the pass: the effect only copies its settings when the quality changes
    if (f.enabled && P) {
      const on = bright || beams; for (const x of [P.fogPass, P.localPass, P.combinePass]) x.enabled = on;
      dev.scope.resolve('uRoomMin').setValue(this.lo); dev.scope.resolve('uRoomMax').setValue(bright ? this.hi : this.lo);
      P.density = this.level.zones[zone]?.dust ?? 0.02; P.localSpotLights = beams;
    }
    this.reflect(p, q.mirror);
  }

  /** A sequence plays outside the level: no light in the dust. */
  away(on: boolean) { const P = (this.g.frame.volumetricFog as any)._pass; if (on && P) for (const x of [P.fogPass, P.localPass, P.combinePass]) x.enabled = false; }

  private reflect(p: V3, size: number) {
    let best: Pool | null = null; if (size > 0) for (const w of this.wet) if (p.y > w.y + 0.1 && p.y < w.hi.y && p.y - w.y < 45 && p.x > w.lo.x && p.x < w.hi.x && p.z > w.lo.z && p.z < w.hi.z && (!best || w.y > best.y)) best = w;
    if (best !== this.now) { for (const w of [this.now, best]) if (w) { const on = w === best; w.mat.reflectivity = on ? 0 : 1; w.mat.setParameter('uMirrorGain', 0); w.mat.update(); } this.now = best; this.mirror.enabled = !!best; }
    if (!best) return; const m = best.mat;
    const c = this.g.canvas, w = Math.max(16, Math.round(c.width * this.g.q.scale * size)), h = Math.max(16, Math.round(c.height * this.g.q.scale * size));
    if (this.tex.width !== w || this.tex.height !== h) { this.rt?.destroy(); this.tex.destroy(); this.tex = this.texture(w, h); this.rt = new pc.RenderTarget({ name: 'mirror', colorBuffer: this.tex, depth: true, samples: 1 }); this.mirror.camera!.renderTarget = this.rt; for (const w of this.wet) w.mat.setParameter('uMirror', this.tex); }
    // the camera below the surface, looking up at the same angle
    const src = this.g.cam, pos = src.getPosition(), fwd = src.forward, up = src.up, y = 2 * best.y - pos.y, M = this.mirror, cam = M.camera!, sc = src.camera!;
    M.setPosition(pos.x, y, pos.z); M.lookAt(pos.x + fwd.x, y - fwd.y, pos.z + fwd.z, up.x, -up.y, up.z);
    cam.fov = sc.fov; cam.aspectRatioMode = pc.ASPECT_MANUAL; cam.aspectRatio = c.width / c.height;
    this.vp.mul2(cam.projectionMatrix, fresh(cam).viewMatrix); m.setParameter('uMirrorVP', this.vp.data); m.setParameter('uMirrorGain', 1 / this.g.app.scene.exposure);
  }

  /** Applies a new quality level. */
  apply() {
    const q = this.g.q, L = this.sun.light!; if (L.shadowResolution !== q.sun) L.shadowResolution = q.sun;
  }

  destroy() {
    this.g.lampLayer.removeShadowCasters(this.solid); for (const m of this.solid) m.destroy(); const all = [...new Set(Object.values(this.whole).map((x) => x.mi))]; this.g.sunLayer.removeShadowCasters(all); for (const m of all) m.destroy(); this.node?.destroy();
    if (this.g.frame.volumetricFog.light === this.sun.light) this.g.frame.volumetricFog.light = null as any;
    this.sun.destroy(); this.mirror.destroy(); this.rt?.destroy(); this.tex?.destroy();
  }
}
