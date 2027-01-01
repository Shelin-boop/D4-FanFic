// Shaders of the furniture: many copies at once, pictures from arrays, light from the probes around each copy.
// WGSL: exactly one declaration per line, the engine reads them line by line.
type Look = 'solid' | 'cut' | 'glass';
// hurt: up to three holes or dents, each from the direction of one side of the box. Code: side + 8 * picture + 128 * half its size in cm.
export const PROP_W = (look: Look, broken: boolean, hurt = false): Record<string, string> => ({
  litUserDeclarationVS: `
attribute aUv: vec2f;
attribute aTone: vec4f;
attribute aInfo: vec4f;
attribute iPlace: vec4f;
attribute iTurn: vec4f;
attribute iShR: vec4f;
attribute iShG: vec4f;
attribute iShB: vec4f;
attribute iTint: vec4f;
varying vPuv: vec2f;
varying vTone: vec4f;
varying vInfo: vec4f;
varying vShR: vec4f;
varying vShG: vec4f;
varying vShB: vec4f;
${broken ? 'uniform uPiece: array<vec4f, 32>;' : ''}${hurt ? `
attribute iHitA: vec4f;
attribute iHitB: vec4f;
attribute iHitC: vec4f;
varying vHitA: vec4f;
varying vHitB: vec4f;
varying vHitC: vec4f;
fn wound(h: vec4f, p: vec3f, n: vec3f) -> vec4f {
  let c = i32(h.w + 0.5);
  if (c < 128) { return vec4f(9.0, 9.0, 0.0, 0.5); }
  let k = c & 7; let s = select(1.0, -1.0, (k & 1) == 1); let d = p - h.xyz; let z = 100.0 / f32(c >> 7u);
  var r = vec4f(d.x * z, d.y * z, n.z * s, d.z * s);
  if (k < 2) { r = vec4f(d.z * z, d.y * z, n.x * s, d.x * s); } else if (k < 4) { r = vec4f(d.x * z, d.z * z, n.y * s, d.y * s); }
  return vec4f(r.xy, smoothstep(0.1, 0.5, r.z) * smoothstep(-0.7, -0.35, r.w), f32((c >> 3u) & 15) + 0.5);
}` : ''}
fn propMatrix(t: vec4f, q: vec4f) -> mat4x4f {
  let a = q.xyz + q.xyz;
  let xx = q.x * a.x; let xy = q.x * a.y; let xz = q.x * a.z; let yy = q.y * a.y; let yz = q.y * a.z; let zz = q.z * a.z; let wx = q.w * a.x; let wy = q.w * a.y; let wz = q.w * a.z;
  return mat4x4f(vec4f(1.0 - yy - zz, xy + wz, xz - wy, 0.0) * t.w, vec4f(xy - wz, 1.0 - xx - zz, yz + wx, 0.0) * t.w, vec4f(xz + wy, yz - wx, 1.0 - xx - yy, 0.0) * t.w, vec4f(t.xyz, 1.0));
}`,
  transformInstancingVS: `
fn getModelMatrix() -> mat4x4f {
  ${broken ? 'let k = i32(aInfo.z * 255.0 + 0.5) * 2;\n  return propMatrix(uniform.uPiece[k], uniform.uPiece[k + 1]);' : 'return propMatrix(iPlace, iTurn);'}
}`,
  litUserMainEndVS: `
  output.vPuv = aUv;
  output.vTone = vec4f(aTone.rgb * iTint.rgb * 1.25, aTone.a);
  output.vInfo = vec4f(aInfo.x, aInfo.y * iTint.w, 0.0, 0.0);
  output.vShR = iShR;
  output.vShG = iShG;
  output.vShB = iShB;${hurt ? `
  output.vHitA = wound(iHitA, vertex_position.xyz, vertex_normal);
  output.vHitB = wound(iHitB, vertex_position.xyz, vertex_normal);
  output.vHitC = wound(iHitC, vertex_position.xyz, vertex_normal);` : ''}`,
  litUserDeclarationPS: `
varying vPuv: vec2f;
varying vTone: vec4f;
varying vInfo: vec4f;
varying vShR: vec4f;
varying vShG: vec4f;
varying vShB: vec4f;
var propColor: texture_2d_array<f32>;
var propColorSampler: sampler;
var propNormal: texture_2d_array<f32>;
var propNormalSampler: sampler;
var propOrm: texture_2d_array<f32>;
var propOrmSampler: sampler;
var<private> propC: vec4f;
var<private> propM: vec4f;${hurt ? `
varying vHitA: vec4f;
varying vHitB: vec4f;
varying vHitC: vec4f;
var scarMap: texture_2d<f32>;
var scarMapSampler: sampler;
var<private> propH: f32;
` : ''}
fn propLayer() -> i32 { return i32(vInfo.x * 255.0 + 0.5); }`,
  ...(look === 'cut' ? { opacityPS: `
fn getOpacity() {
  propC = textureSample(propColor, propColorSampler, vPuv, propLayer());
  dAlpha = propC.a;
}` } : {}),
  diffusePS: `${hurt ? `
fn wound(h: vec4f) {
  let c = floor(h.w);
  let uv = clamp(h.xy, vec2f(-1.0), vec2f(1.0)) * 0.123 + 0.125 + vec2f((c % 4.0) * 0.25, floor(c * 0.25) * 0.25);
  let t = textureSample(scarMap, scarMapSampler, uv);
  let a = t.a * h.z; let n = t.xy * 2.0 - 1.0;
  var b = dAlbedo * 0.9 + 0.02;
  if (c < 4.0) { b = dAlbedo * 0.35 + vec3f(0.34, 0.32, 0.29); } else if (c < 7.0) { b = vec3f(0.36, 0.215, 0.105); } else if (c < 11.0) { b = vec3f(0.42, 0.41, 0.4); }
  let l = clamp(sqrt(max(0.0, 1.0 - dot(n, n))) * 0.9 + 0.1 + dot(n, vec2f(0.25, 0.75)), 0.15, 2.2);
  dAlbedo = mix(dAlbedo, mix(vec3f(0.018, 0.016, 0.015), b, t.b) * l, a);
  propH = max(propH, a);
}` : ''}
fn getAlbedo() {
  ${look === 'cut' ? '' : 'propC = textureSample(propColor, propColorSampler, vPuv, propLayer());'}
  propM = textureSample(propOrm, propOrmSampler, vPuv, propLayer());
  dAlbedo = propC.rgb * vTone.rgb;${hurt ? '\n  propH = 0.0;\n  wound(vHitA);\n  wound(vHitB);\n  wound(vHitC);' : ''}
}`,
  normalMapPS: `
fn getNormal() {
  let N = dVertexNormalW;
  let p1 = dpdx(vPositionW);
  let p2 = dpdy(vPositionW);
  let u1 = dpdx(vPuv);
  let u2 = dpdy(vPuv);
  let a = cross(p2, N);
  let b = cross(N, p1);
  let T = a * u1.x + b * u2.x;
  let B = a * u1.y + b * u2.y;
  let s = 1.0 / sqrt(max(dot(T, T), dot(B, B)) + 1e-24);
  let t = textureSample(propNormal, propNormalSampler, vPuv, propLayer()).xyz * 2.0 - 1.0;
  dNormalW = normalize(T * (s * t.x) - B * (s * t.y) + N * max(t.z, 0.05));
}`,
  metalnessPS: `
fn getMetalness() {
  dMetalness = ${look === 'glass' ? '0.0' : 'propM.b'}${hurt ? ' * (1.0 - propH)' : ''};
}`,
  glossPS: `
fn getGlossiness() {
  dGlossiness = propM.g${hurt ? ' * (1.0 - 0.65 * propH)' : ''} + 0.0000001;
}`,
  aoPS: `
fn getAO() {
  dAo = propM.r * vTone.a;
}`,
  emissivePS: `
fn getEmission() {
  dEmission = dAlbedo * (vInfo.y * 7.0);
}`,
  ambientPS: `
uniform uPower: f32;
fn addAmbient(worldNormal: vec3f) {
  let n = vec4f(1.0, cubeMapRotate(worldNormal));
  let c = max(vec3f(dot(vShR, n), dot(vShG, n), dot(vShB, n)), 0.3 * vec3f(vShR.x, vShG.x, vShB.x)) * uniform.uPower;
  dDiffuseLight += modifyAmbient(processEnvironment(c), worldNormal);
}`,
});

export const PROP_G = (look: Look, broken: boolean, hurt = false): Record<string, string> => ({
  litUserDeclarationVS: `
attribute vec2 aUv;
attribute vec4 aTone;
attribute vec4 aInfo;
attribute vec4 iPlace;
attribute vec4 iTurn;
attribute vec4 iShR;
attribute vec4 iShG;
attribute vec4 iShB;
attribute vec4 iTint;
varying vec2 vPuv;
varying vec4 vTone;
varying vec4 vInfo;
varying vec4 vShR;
varying vec4 vShG;
varying vec4 vShB;
${broken ? 'uniform vec4 uPiece[32];' : ''}${hurt ? `
attribute vec4 iHitA;
attribute vec4 iHitB;
attribute vec4 iHitC;
varying vec4 vHitA;
varying vec4 vHitB;
varying vec4 vHitC;
vec4 wound(vec4 h, vec3 p, vec3 n) {
  int c = int(h.w + 0.5);
  if (c < 128) return vec4(9.0, 9.0, 0.0, 0.5);
  int k = c & 7; float s = (k & 1) == 1 ? -1.0 : 1.0; vec3 d = p - h.xyz; float z = 100.0 / float(c >> 7);
  vec4 r = k < 2 ? vec4(d.z * z, d.y * z, n.x * s, d.x * s) : k < 4 ? vec4(d.x * z, d.z * z, n.y * s, d.y * s) : vec4(d.x * z, d.y * z, n.z * s, d.z * s);
  return vec4(r.xy, smoothstep(0.1, 0.5, r.z) * smoothstep(-0.7, -0.35, r.w), float((c >> 3) & 15) + 0.5);
}` : ''}
mat4 propMatrix(vec4 t, vec4 q) {
  vec3 a = q.xyz + q.xyz;
  float xx = q.x * a.x, xy = q.x * a.y, xz = q.x * a.z, yy = q.y * a.y, yz = q.y * a.z, zz = q.z * a.z, wx = q.w * a.x, wy = q.w * a.y, wz = q.w * a.z;
  return mat4(vec4(1.0 - yy - zz, xy + wz, xz - wy, 0.0) * t.w, vec4(xy - wz, 1.0 - xx - zz, yz + wx, 0.0) * t.w, vec4(xz + wy, yz - wx, 1.0 - xx - yy, 0.0) * t.w, vec4(t.xyz, 1.0));
}`,
  transformInstancingVS: `
mat4 getModelMatrix() {
  ${broken ? 'int k = int(aInfo.z * 255.0 + 0.5) * 2;\n  return propMatrix(uPiece[k], uPiece[k + 1]);' : 'return propMatrix(iPlace, iTurn);'}
}`,
  litUserMainEndVS: `
  vPuv = aUv;
  vTone = vec4(aTone.rgb * iTint.rgb * 1.25, aTone.a);
  vInfo = vec4(aInfo.x, aInfo.y * iTint.w, 0.0, 0.0);
  vShR = iShR;
  vShG = iShG;
  vShB = iShB;${hurt ? `
  vHitA = wound(iHitA, vertex_position.xyz, vertex_normal);
  vHitB = wound(iHitB, vertex_position.xyz, vertex_normal);
  vHitC = wound(iHitC, vertex_position.xyz, vertex_normal);` : ''}`,
  litUserDeclarationPS: `
varying vec2 vPuv;
varying vec4 vTone;
varying vec4 vInfo;
varying vec4 vShR;
varying vec4 vShG;
varying vec4 vShB;
uniform mediump sampler2DArray propColor;
uniform mediump sampler2DArray propNormal;
uniform mediump sampler2DArray propOrm;
vec4 propC;
vec4 propM;${hurt ? `
varying vec4 vHitA;
varying vec4 vHitB;
varying vec4 vHitC;
uniform sampler2D scarMap;
float propH;
` : ''}
float propLayer() { return floor(vInfo.x * 255.0 + 0.5); }`,
  ...(look === 'cut' ? { opacityPS: `
void getOpacity() {
  propC = texture(propColor, vec3(vPuv, propLayer()));
  dAlpha = propC.a;
}` } : {}),
  diffusePS: `${hurt ? `
void wound(vec4 h) {
  float c = floor(h.w);
  vec4 t = texture2D(scarMap, clamp(h.xy, vec2(-1.0), vec2(1.0)) * 0.123 + 0.125 + vec2(mod(c, 4.0) * 0.25, floor(c * 0.25) * 0.25));
  float a = t.a * h.z; vec2 n = t.xy * 2.0 - 1.0;
  vec3 b = c < 4.0 ? dAlbedo * 0.35 + vec3(0.34, 0.32, 0.29) : c < 7.0 ? vec3(0.36, 0.215, 0.105) : c < 11.0 ? vec3(0.42, 0.41, 0.4) : dAlbedo * 0.9 + 0.02;
  float l = clamp(sqrt(max(0.0, 1.0 - dot(n, n))) * 0.9 + 0.1 + dot(n, vec2(0.25, 0.75)), 0.15, 2.2);
  dAlbedo = mix(dAlbedo, mix(vec3(0.018, 0.016, 0.015), b, t.b) * l, a);
  propH = max(propH, a);
}` : ''}
void getAlbedo() {
  ${look === 'cut' ? '' : 'propC = texture(propColor, vec3(vPuv, propLayer()));'}
  propM = texture(propOrm, vec3(vPuv, propLayer()));
  dAlbedo = propC.rgb * vTone.rgb;${hurt ? '\n  propH = 0.0;\n  wound(vHitA);\n  wound(vHitB);\n  wound(vHitC);' : ''}
}`,
  normalMapPS: `
void getNormal() {
  vec3 N = dVertexNormalW, p1 = dFdx(vPositionW), p2 = dFdy(vPositionW);
  vec2 u1 = dFdx(vPuv), u2 = dFdy(vPuv);
  vec3 a = cross(p2, N), b = cross(N, p1), T = a * u1.x + b * u2.x, B = a * u1.y + b * u2.y;
  float s = 1.0 / sqrt(max(dot(T, T), dot(B, B)) + 1e-24);
  vec3 t = texture(propNormal, vec3(vPuv, propLayer())).xyz * 2.0 - 1.0;
  dNormalW = normalize(T * (s * t.x) - B * (s * t.y) + N * max(t.z, 0.05));
}`,
  metalnessPS: `
void getMetalness() {
  dMetalness = ${look === 'glass' ? '0.0' : 'propM.b'}${hurt ? ' * (1.0 - propH)' : ''};
}`,
  glossPS: `
void getGlossiness() {
  dGlossiness = propM.g${hurt ? ' * (1.0 - 0.65 * propH)' : ''} + 0.0000001;
}`,
  aoPS: `
void getAO() {
  dAo = propM.r * vTone.a;
}`,
  emissivePS: `
void getEmission() {
  dEmission = dAlbedo * (vInfo.y * 7.0);
}`,
  ambientPS: `
uniform float uPower;
void addAmbient(vec3 worldNormal) {
  vec4 n = vec4(1.0, cubeMapRotate(worldNormal));
  vec3 c = max(vec3(dot(vShR, n), dot(vShG, n), dot(vShB, n)), 0.3 * vec3(vShR.x, vShG.x, vShB.x)) * uPower;
  dDiffuseLight += modifyAmbient(processEnvironment(c), worldNormal);
}`,
});

/** Soft dark spot below something that stands on the floor. */
export const SHADE_G = [`
attribute vec3 aPos; attribute vec4 aBox; attribute vec2 aSoft; uniform mat4 matrix_viewProjection; varying vec4 vBox; varying vec2 vSoft;
void main(void) { gl_Position = matrix_viewProjection * vec4(aPos, 1.0); vBox = aBox; vSoft = aSoft; }`, `
varying vec4 vBox; varying vec2 vSoft;
void main(void) { vec2 d = max(abs(vBox.xy) - vBox.zw * 0.8, vec2(0.0)) / (vBox.zw * 0.2 + max(vSoft.x, 0.001)); float k = max(0.0, 1.0 - length(d)); gl_FragColor = vec4(0.0, 0.0, 0.0, vSoft.y * k * k); }`];
export const SHADE_W = [`
attribute aPos: vec3f;
attribute aBox: vec4f;
attribute aSoft: vec2f;
uniform matrix_viewProjection: mat4x4f;
varying vBox: vec4f;
varying vSoft: vec2f;
@vertex fn vertexMain(input: VertexInput) -> VertexOutput { var output: VertexOutput; output.position = uniform.matrix_viewProjection * vec4f(input.aPos, 1.0); output.vBox = input.aBox; output.vSoft = input.aSoft; return output; }`, `
varying vBox: vec4f;
varying vSoft: vec2f;
@fragment fn fragmentMain(input: FragmentInput) -> FragmentOutput { var output: FragmentOutput; let d: vec2f = max(abs(input.vBox.xy) - input.vBox.zw * 0.8, vec2f(0.0)) / (input.vBox.zw * 0.2 + max(input.vSoft.x, 0.001)); let k: f32 = max(0.0, 1.0 - length(d)); output.color = vec4f(0.0, 0.0, 0.0, input.vSoft.y * k * k); return output; }`];
