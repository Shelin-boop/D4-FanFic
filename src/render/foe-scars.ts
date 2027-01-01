import * as pc from 'playcanvas';
import { Rng, V3, v3, Quat } from '../core/math';
import { CELLS } from './scars';

// Machines keep the marks of what hit them: dents with a bare rim on metal and enamel, burnt holes in cloth and leather, soot after an explosion. Fresh ones glow for a moment.
// A mark is thrown onto the model along the way of the shot, in the space of the model, so it moves and turns with it.
/** marks on one machine, the oldest is replaced */ const MAX = 6, COOL = 1.1;
const PARTS = ['paint', 'enamel', 'cloth', 'hide', 'metal'] as const;

const VS = { [pc.SHADERLANGUAGE_GLSL]: ['\nvarying vec3 vFoeP;\nvarying vec3 vFoeN;\n', '\n  vFoeP = vertex_position.xyz;\n  vFoeN = vertex_normal;\n'], [pc.SHADERLANGUAGE_WGSL]: ['\nvarying vFoeP: vec3f;\nvarying vFoeN: vec3f;\n', '\n  output.vFoeP = vertex_position.xyz;\n  output.vFoeN = vertex_normal;\n'] };
// uWound: for each mark [middle, 1 / size], [direction it came from, picture], then the heat of all six
const GLSL = (soft: boolean) => ({
  decl: `
varying vec3 vFoeP;
varying vec3 vFoeN;
uniform vec4 uWound[${MAX * 2 + 2}];
uniform sampler2D scarMap;
float foeH;
float foeHot;
`,
  wound: `
void foeWound(vec4 a, vec4 b, float heat, float w) {
  if (a.w <= 0.0) return;
  vec3 d = (vFoeP - a.xyz) * a.w, X = normalize(cross(abs(b.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0), b.xyz)), Y = cross(b.xyz, X);
  vec2 q = vec2(dot(d, X), dot(d, Y)); float t = a.x * 37.0 + a.y * 53.0, s = sin(t), k = cos(t); vec2 u = vec2(q.x * k - q.y * s, q.x * s + q.y * k);
  float f = smoothstep(0.05, 0.4, dot(normalize(vFoeN), b.xyz)) * smoothstep(-0.25, 0.05, dot(vFoeP, b.xyz));
  if (f <= 0.0 || dot(q, q) > 1.0) return;
  float c = ${soft ? 'max(b.w, 12.0)' : 'b.w'};
  vec4 m = textureLod(scarMap, u * 0.123 + 0.125 + vec2(mod(c, 4.0) * 0.25, floor(c * 0.25) * 0.25), max(0.0, log2(w * a.w * 126.0)));
  vec2 n = m.xy * 2.0 - 1.0; n = vec2(n.x * k + n.y * s, n.y * k - n.x * s);
  float l = clamp(sqrt(max(0.0, 1.0 - dot(n, n))) * 0.9 + 0.1 + dot(n, vec2(0.25, 0.75)), 0.15, 2.0), o = m.a * f;
  vec3 h = mix(vec3(0.014, 0.013, 0.012), ${soft ? 'dAlbedo * 0.9 + 0.02' : 'vec3(0.6, 0.575, 0.54)'}, m.b);
  ${soft ? 'h = mix(h, vec3(0.44, 0.43, 0.41) * (0.75 + 0.25 * sin(d.y * 60.0)), smoothstep(0.9, 0.99, m.a) * (1.0 - smoothstep(0.05, 0.1, m.b))); // the steel under the cloth' : ''}
  dAlbedo = mix(dAlbedo, h * l, o);
  foeH = max(foeH, o); foeHot = max(foeHot, heat * o * (1.0 - m.b) * smoothstep(0.16, 0.0, dot(q, q)));
}
`,
  call: `\n  foeH = 0.0;\n  foeHot = 0.0;\n  float foeW = length(fwidth(vFoeP));\n${Array.from({ length: MAX }, (_, i) => `  foeWound(uWound[${i * 2}], uWound[${i * 2 + 1}], uWound[${MAX * 2 + (i >> 2)}].${'xyzw'[i & 3]}, foeW);\n`).join('')}`,
  metal: '\n  dMetalness *= 1.0 - foeH;\n', gloss: '\n  dGlossiness *= 1.0 - 0.6 * foeH;\n', glow: '\n  dEmission += vec3(3.0, 0.62, 0.08) * foeHot * foeHot;\n',
});
const WGSL = (soft: boolean) => ({
  decl: `
varying vFoeP: vec3f;
varying vFoeN: vec3f;
uniform uWound: array<vec4f, ${MAX * 2 + 2}>;
var scarMap: texture_2d<f32>;
var scarMapSampler: sampler;
var<private> foeH: f32;
var<private> foeHot: f32;
`,
  wound: `
fn foeWound(a: vec4f, b: vec4f, heat: f32, w: f32) {
  if (a.w <= 0.0) { return; }
  let d = (vFoeP - a.xyz) * a.w; let X = normalize(cross(select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(b.y) > 0.9), b.xyz)); let Y = cross(b.xyz, X);
  let q = vec2f(dot(d, X), dot(d, Y)); let t = a.x * 37.0 + a.y * 53.0; let s = sin(t); let k = cos(t); let u = vec2f(q.x * k - q.y * s, q.x * s + q.y * k);
  let f = smoothstep(0.05, 0.4, dot(normalize(vFoeN), b.xyz)) * smoothstep(-0.25, 0.05, dot(vFoeP, b.xyz));
  if (f <= 0.0 || dot(q, q) > 1.0) { return; }
  let c = ${soft ? 'max(b.w, 12.0)' : 'b.w'};
  let m = textureSampleLevel(scarMap, scarMapSampler, u * 0.123 + 0.125 + vec2f((c % 4.0) * 0.25, floor(c * 0.25) * 0.25), max(0.0, log2(w * a.w * 126.0)));
  let e = m.xy * 2.0 - 1.0; let n = vec2f(e.x * k + e.y * s, e.y * k - e.x * s);
  let l = clamp(sqrt(max(0.0, 1.0 - dot(n, n))) * 0.9 + 0.1 + dot(n, vec2f(0.25, 0.75)), 0.15, 2.0); let o = m.a * f;
  var h = mix(vec3f(0.014, 0.013, 0.012), ${soft ? 'dAlbedo * 0.9 + 0.02' : 'vec3f(0.6, 0.575, 0.54)'}, m.b);
  ${soft ? 'h = mix(h, vec3f(0.44, 0.43, 0.41) * (0.75 + 0.25 * sin(d.y * 60.0)), smoothstep(0.9, 0.99, m.a) * (1.0 - smoothstep(0.05, 0.1, m.b)));' : ''}
  dAlbedo = mix(dAlbedo, h * l, o);
  foeH = max(foeH, o); foeHot = max(foeHot, heat * o * (1.0 - m.b) * smoothstep(0.16, 0.0, dot(q, q)));
}
`,
  call: `\n  foeH = 0.0;\n  foeHot = 0.0;\n  let foeW = length(fwidth(vFoeP));\n${Array.from({ length: MAX }, (_, i) => `  foeWound(uniform.uWound[${i * 2}], uniform.uWound[${i * 2 + 1}], uniform.uWound[${MAX * 2 + (i >> 2)}].${'xyzw'[i & 3]}, foeW);\n`).join('')}`,
  metal: '\n  dMetalness = dMetalness * (1.0 - foeH);\n', gloss: '\n  dGlossiness = dGlossiness * (1.0 - 0.6 * foeH);\n', glow: '\n  dEmission = dEmission + vec3f(3.0, 0.62, 0.08) * foeHot * foeHot;\n',
});

/** The materials of the machines once more, with room for marks. Only machines that were hit use them. */
export function soreMaterials(dev: pc.GraphicsDevice, mat: Record<string, pc.StandardMaterial>, scars: pc.Texture) {
  const out: Record<string, pc.StandardMaterial> = {};
  for (const p of PARTS) {
    const from = mat[p], m = from.clone(), soft = p === 'cloth' || p === 'hide'; m.name = 'sore-' + p; (m as any).ambientSH = new Float32Array(27);
    for (const lang of [pc.SHADERLANGUAGE_GLSL, pc.SHADERLANGUAGE_WGSL] as const) {
      const have = from.getShaderChunks(lang), std = pc.ShaderChunks.get(dev, lang) as unknown as Map<string, string>, c = m.getShaderChunks(lang), x = (lang === pc.SHADERLANGUAGE_GLSL ? GLSL : WGSL)(soft);
      const end = (k: string, add: string, before = '') => { const src = std.get(k) ?? '', i = src.lastIndexOf('}'); if (i < 0) return console.warn('shader has changed: ' + k); c.set(k, before + src.slice(0, i) + add + src.slice(i)); };
      c.set('litUserDeclarationVS', (have.get('litUserDeclarationVS') ?? '') + VS[lang][0]); c.set('litUserMainEndVS', (have.get('litUserMainEndVS') ?? '') + VS[lang][1]); c.set('litUserDeclarationPS', x.decl);
      end('diffusePS', x.call, x.wound); end('metalnessPS', x.metal); end('glossPS', x.gloss); end('emissivePS', x.glow);
    }
    m.shaderChunksVersion = '2.25'; m.setParameter('uSnug', 0); m.setParameter('scarMap', scars); m.update(); out[p] = m;
  }
  return out;
}

/** The marks on one machine. */
export class Sores {
  data = new Float32Array((MAX * 2 + 2) * 4); private next = 0; private hot = false;
  /** p, from: where it was hit and where the shot came from, in the world. s: half the size in meters. scale: of the model */
  add(p: V3, from: V3, at: V3, q: Quat, r: number, cell: number, s: number, heat: number, scale: number) {
    const ax = from.clone().addS(p, -1).norm(), d = p.clone().addS(at, -1), off = d.clone().addS(ax, -d.dot(ax)), l = off.len(); if (l > r * 0.62) d.addS(off, (r * 0.62) / l - 1); // the round hull is wider than the model
    const o = q.unrot(d).mul(1 / scale), a = q.unrot(ax), i = this.next; this.next = (i + 1) % MAX; this.data.set([o.x, o.y, o.z, scale / s, a.x, a.y, a.z, cell], i * 8); this.data[MAX * 8 + i] = heat; this.hot = true;
  }
  cool(dt: number) { if (!this.hot) return; this.hot = false; for (let i = MAX * 8; i < MAX * 9; i++) if (this.data[i] > 0) { this.data[i] = Math.max(0, this.data[i] - dt / COOL); this.hot = true; } }
}
export const soreCell = (big: boolean, R: Rng) => { const l = big ? CELLS.metalBig : CELLS.metal; return l[R.int(l.length)]; };
export const sootCell = (R: Rng) => CELLS.blast[R.int(CELLS.blast.length)];
/** one mark for the pictures while loading */ export const sampleSore = () => { const s = new Sores(); s.add(v3(0, 0, -1), v3(0, 0, -5), v3(), new Quat(), 1, CELLS.metal[0], 0.5, 1, 1); return s.data; };
