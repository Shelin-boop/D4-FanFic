// Shaders of the furniture: many copies at once, pictures from arrays, light from the probes around each copy.
// WGSL: exactly one declaration per line, the engine reads them line by line.
type Look = 'solid' | 'cut' | 'glass';
export const PROP_W = (look: Look, broken: boolean): Record<string, string> => ({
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
${broken ? 'uniform uPiece: array<vec4f, 32>;' : ''}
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
  output.vShB = iShB;`,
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
var<private> propM: vec4f;
fn propLayer() -> i32 { return i32(vInfo.x * 255.0 + 0.5); }`,
  ...(look === 'cut' ? { opacityPS: `
fn getOpacity() {
  propC = textureSample(propColor, propColorSampler, vPuv, propLayer());
  dAlpha = propC.a;
}` } : {}),
  diffusePS: `
fn getAlbedo() {
  ${look === 'cut' ? '' : 'propC = textureSample(propColor, propColorSampler, vPuv, propLayer());'}
  propM = textureSample(propOrm, propOrmSampler, vPuv, propLayer());
  dAlbedo = propC.rgb * vTone.rgb;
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
  dMetalness = ${look === 'glass' ? '0.0' : 'propM.b'};
}`,
  glossPS: `
fn getGlossiness() {
  dGlossiness = propM.g + 0.0000001;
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

export const PROP_G = (look: Look, broken: boolean): Record<string, string> => ({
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
${broken ? 'uniform vec4 uPiece[32];' : ''}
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
  vShB = iShB;`,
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
vec4 propM;
float propLayer() { return floor(vInfo.x * 255.0 + 0.5); }`,
  ...(look === 'cut' ? { opacityPS: `
void getOpacity() {
  propC = texture(propColor, vec3(vPuv, propLayer()));
  dAlpha = propC.a;
}` } : {}),
  diffusePS: `
void getAlbedo() {
  ${look === 'cut' ? '' : 'propC = texture(propColor, vec3(vPuv, propLayer()));'}
  propM = texture(propOrm, vec3(vPuv, propLayer()));
  dAlbedo = propC.rgb * vTone.rgb;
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
  dMetalness = ${look === 'glass' ? '0.0' : 'propM.b'};
}`,
  glossPS: `
void getGlossiness() {
  dGlossiness = propM.g + 0.0000001;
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
