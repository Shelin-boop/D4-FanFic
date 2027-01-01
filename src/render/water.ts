import * as pc from 'playcanvas';
import type { LevelDef } from '../level/types';
import type { V3 } from '../core/math';
import type { World } from '../sim/world';
import type { Gfx } from './gfx';
import { picture } from './surfaces';

/* Light that comes back from water: nets of light on the ground of a pool, and moving on the walls and ceilings above it.
   It is part of the diffuse light of a surface, right after the light map. Two samples of one small picture per pixel. */
const W_HEAD = `
uniform uWetA: vec4f;
uniform uWetC: vec4f;
var uCaustic: texture_2d<f32>;
var uCausticSampler: sampler;
fn wetLight(p: vec3f, n: vec3f) -> vec3f {
	let d: f32 = uniform.uWetA.x - p.y;
	let t: f32 = uniform.uWetA.y;
	let an: vec3f = abs(n);
	let q: vec2f = select(select(p.xy, p.zy, an.x > an.z), p.xz, an.y > 0.7) * uniform.uWetC.w;
	let a: vec3f = textureSample(uCaustic, uCausticSampler, q + vec2f(0.011, 0.017) * t).rgb;
	let b: vec3f = textureSample(uCaustic, uCausticSampler, q * 0.87 + vec2f(0.37 - 0.015 * t, 0.61 - 0.008 * t)).rgb;
	let m: f32 = min(a.g, b.g);
	let net: f32 = m * m * 9.0;
	let below: f32 = (0.4 + 0.6 * max(n.y, 0.0)) * exp(-max(d, 0.0) * 0.05) * (0.35 + net);
	let above: f32 = uniform.uWetA.w * exp(min(d, 0.0) / uniform.uWetA.z) * (1.0 - max(n.y, 0.0)) * (net - 0.05);
	return uniform.uWetC.rgb * max(mix(above, below, clamp(d * 8.0 + 0.5, 0.0, 1.0)), 0.0);
}
`;
const G_HEAD = `
uniform vec4 uWetA;
uniform vec4 uWetC;
uniform sampler2D uCaustic;
vec3 wetLight(vec3 p, vec3 n) {
	float d = uWetA.x - p.y;
	float t = uWetA.y;
	vec3 an = abs(n);
	vec2 q = (an.y > 0.7 ? p.xz : an.x > an.z ? p.zy : p.xy) * uWetC.w;
	float a = texture2D(uCaustic, q + vec2(0.011, 0.017) * t).g;
	float b = texture2D(uCaustic, q * 0.87 + vec2(0.37 - 0.015 * t, 0.61 - 0.008 * t)).g;
	float m = min(a, b);
	float net = m * m * 9.0;
	float below = (0.4 + 0.6 * max(n.y, 0.0)) * exp(-max(d, 0.0) * 0.05) * (0.35 + net);
	float above = uWetA.w * exp(min(d, 0.0) / uWetA.z) * (1.0 - max(n.y, 0.0)) * (net - 0.05);
	return uWetC.rgb * max(mix(above, below, clamp(d * 8.0 + 0.5, 0.0, 1.0)), 0.0);
}
`;

export class WetLight {
  private tex: pc.Texture | null = null; private mats: { m: pc.StandardMaterial; k: number }[] = []; private c: Float32Array[] = []; private under = -1; private a: Float32Array[] = [];
  constructor(private g: Gfx, private level: LevelDef) {}

  async load() {
    if (!this.level.waters?.some((w) => w.light)) return;
    const im = await picture('caustic.avif', false); this.tex = new pc.Texture(this.g.device, { name: 'caustic', width: im.width, height: im.height, format: pc.PIXELFORMAT_RGBA8, mipmaps: true, anisotropy: 4, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_REPEAT, addressV: pc.ADDRESS_REPEAT });
    this.tex.setSource(im as any); this.a = this.level.waters!.map((w) => new Float32Array([w.y, 0, w.light?.reach ?? 6, w.light?.above ?? 0.5])); this.c = this.level.waters!.map((w) => new Float32Array([...(w.light?.color ?? [0, 0, 0]).map((c) => c * (w.light?.power ?? 0)), 1 / (w.light?.size ?? 5)]));
  }

  /** Surfaces of these rooms show the light. After the light map part of the shader has been set. */
  add(m: pc.StandardMaterial, zone: number) {
    const k = (this.level.waters ?? []).findIndex((w) => w.light?.zones.includes(zone)); if (k < 0 || !this.tex) return;
    for (const [lang, head] of [[pc.SHADERLANGUAGE_WGSL, W_HEAD], [pc.SHADERLANGUAGE_GLSL, G_HEAD]] as const) {
      const c = m.getShaderChunks(lang), src = c.get('lightmapPS'), i = src?.lastIndexOf('}') ?? -1; if (!src || i < 0) continue;
      c.set('lightmapPS', head + src.slice(0, i) + '\tdLightmap = dLightmap + wetLight(vPositionW, normalize(vNormalW));\n}\n');
    }
    m.setParameter('uCaustic', this.tex); m.setParameter('uWetC', this.c[k] as any); m.setParameter('uWetA', this.a[k] as any); this.mats.push({ m, k });
  }

  frame(t: number, w: World | undefined, eye?: V3) {
    if (!this.tex) return;
    this.level.waters!.forEach((d, i) => { const s = w?.waters[i]; this.a[i][0] = s ? s.y : d.y; this.a[i][1] = t % 1000;
      // a dark room has less of it, but what comes from lamps in the water stays
      const l = d.light; if (l && w) { const v = l.power * (0.4 + 0.6 * (w.dim[l.zones[0]]?.v ?? 1)); for (let n = 0; n < 3; n++) this.c[i][n] = l.color[n] * v; } });
    for (const x of this.mats) { x.m.setParameter('uWetA', this.a[x.k] as any); x.m.setParameter('uWetC', this.c[x.k] as any); }
    const deep = w && eye ? Math.min(1, w.depth(eye) * 4) : 0, step = Math.round(deep * 4) / 4; if (step === this.under) return; this.under = step;
    const f = this.g.frame; f.grading.enabled = step > 0; f.grading.tint.set(1 - 0.5 * step, 1 - 0.04 * step, 1); f.grading.saturation = 1 + 0.12 * step; f.grading.contrast = 1 - 0.06 * step; f.grading.brightness = 1 - 0.1 * step; f.update();
  }

  destroy() { this.tex?.destroy(); this.tex = null; this.mats.length = 0; if (this.under > 0) { this.g.frame.grading.enabled = false; this.g.frame.update(); } }
}
