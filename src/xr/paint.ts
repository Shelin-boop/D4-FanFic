import * as pc from 'playcanvas';

/* Everything in the headset runs through the film curve of the game. Panels and the cinema screen show finished
   pictures, so their shader calculates backwards which light gives exactly this color after the curve. */
const VERT = `
attribute vec3 aPos; attribute vec2 aUv; uniform mat4 matrix_viewProjection; uniform mat4 matrix_model; varying vec2 vUv;
void main(void) { gl_Position = matrix_viewProjection * matrix_model * vec4(aPos, 1.0); vUv = aUv; }`;
const FRAG = `
varying vec2 vUv; uniform sampler2D uPicture; uniform float uExposure; uniform float uAlpha; uniform float uGain;
const mat3 OUT = mat3(0.643038, 0.311187, 0.045775, 0.059269, 0.931436, 0.009295, 0.005962, 0.063929, 0.930118);
const mat3 INP = mat3(1.764740, -0.675777, -0.088963, -0.147028, 1.160251, -0.013224, -0.036337, -0.162436, 1.198773);
void main(void) {
  vec4 t = texture2D(uPicture, vUv); vec3 y = clamp(t.rgb * uGain, 0.0, 0.86) * OUT;
  vec3 a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.4329510 * y, c = -(0.000090537 + 0.238081 * y);
  vec3 v = (-b + sqrt(max(b * b - 4.0 * a * c, 0.0))) / (2.0 * a);
  vec3 l = max(v * INP, 0.0) * 0.6 / uExposure; float k = t.a * uAlpha; gl_FragColor = vec4(l * k, k);
}`;

/** Material for finished pictures. straight: no transparency. */
export function pictureMaterial(tex: pc.Texture, o: { depth?: boolean } = {}) {
  const m = new pc.ShaderMaterial({ uniqueName: 'vrPicture', vertexGLSL: VERT, fragmentGLSL: FRAG, attributes: { aPos: pc.SEMANTIC_POSITION, aUv: pc.SEMANTIC_TEXCOORD0 } } as any);
  m.blendType = pc.BLEND_PREMULTIPLIED; m.depthWrite = false; m.depthTest = o.depth ?? true; m.cull = pc.CULLFACE_NONE; m.setParameter('uPicture', tex); m.setParameter('uExposure', 1); m.setParameter('uAlpha', 1); m.setParameter('uGain', 1); m.update(); return m;
}

/** A flat or slightly bent board, center at the origin, front towards +Z. */
export function board(dev: pc.GraphicsDevice, w: number, h: number, bend = 0) {
  const n = bend ? 24 : 1, pos: number[] = [], uv: number[] = [], idx: number[] = [], R = bend ? w / bend : 0;
  for (let i = 0; i <= n; i++) { const t = i / n - 0.5, a = t * bend, x = bend ? Math.sin(a) * R : t * w, z = bend ? R - Math.cos(a) * R : 0; for (const s of [-1, 1]) { pos.push(x, (s * h) / 2, z); uv.push(i / n, s < 0 ? 1 : 0); } if (i < n) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }
  const m = new pc.Mesh(dev); m.setPositions(pos); m.setUvs(0, uv); m.setIndices(idx); m.update(); return m;
}

/** A canvas in the room. Redraws only when the text changes. */
export class Board {
  c = document.createElement('canvas'); g: CanvasRenderingContext2D; tex: pc.Texture; mat: pc.ShaderMaterial; e = new pc.Entity(); private key = '';
  constructor(app: pc.AppBase, layer: number, public pw: number, public ph: number, public w: number, public h: number, bend = 0, order = 0) {
    this.c.width = pw; this.c.height = ph; this.g = this.c.getContext('2d')!;
    this.tex = new pc.Texture(app.graphicsDevice, { name: 'vr board', width: pw, height: ph, format: pc.PIXELFORMAT_SRGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, anisotropy: 8 }); this.tex.setSource(this.c);
    this.mat = pictureMaterial(this.tex); const mi = new pc.MeshInstance(board(app.graphicsDevice, w, h, bend), this.mat); mi.cull = false; mi.drawBucket = 100 - order;
    this.e.addComponent('render', { meshInstances: [mi], castShadows: false, layers: [layer] });
  }
  /** Returns the canvas cleared when there is something new to paint. */
  paint(key: string) { if (key === this.key) return null; this.key = key; this.g.setTransform(1, 0, 0, 1, 0, 0); this.g.clearRect(0, 0, this.pw, this.ph); return this.g; }
  sent() { this.tex.upload(); }
  exposure(v: number) { this.mat.setParameter('uExposure', v); }
}

/** Breaks a text into lines. */
export function wrap(g: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = []; let line = ''; for (const w of text.split(/\s+/)) { const t = line ? line + ' ' + w : w; if (line && g.measureText(t).width > max) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out;
}

const SHADE_V = `
attribute vec3 aPos; uniform mat4 matrix_viewProjection; uniform vec3 uEye; varying vec3 vDir;
void main(void) { vDir = aPos; gl_Position = matrix_viewProjection * vec4(uEye + aPos * 9.0, 1.0); }`;
const SHADE_F = `
varying vec3 vDir; uniform vec3 uLook; uniform vec4 uShade; uniform vec3 uInk;
void main(void) { float c = dot(normalize(vDir), uLook), k = max(uShade.x, uShade.y * (1.0 - smoothstep(uShade.z, uShade.w, c))); k = 1.0 - pow(1.0 - min(k, 1.0), 2.2); gl_FragColor = vec4(uInk * k, k); }`;
/** A ball around the head between the world and the bridge. Darkens the edge of the view, or everything. */
export class Shade {
  e = new pc.Entity('shade'); private m: pc.ShaderMaterial; private v = new Float32Array(4); private eye = new Float32Array(3); private look = new Float32Array(3);
  constructor(app: pc.AppBase, layer: number) {
    const s = 24, r = 16, pos: number[] = [], idx: number[] = []; for (let j = 0; j <= r; j++) for (let i = 0; i <= s; i++) { const a = (i / s) * Math.PI * 2, b = (j / r) * Math.PI; pos.push(Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)); }
    for (let j = 0; j < r; j++) for (let i = 0; i < s; i++) { const k = j * (s + 1) + i; idx.push(k, k + 1, k + s + 1, k + 1, k + s + 2, k + s + 1); }
    const mesh = new pc.Mesh(app.graphicsDevice); mesh.setPositions(pos); mesh.setIndices(idx); mesh.update();
    this.m = new pc.ShaderMaterial({ uniqueName: 'vrShade', vertexGLSL: SHADE_V, fragmentGLSL: SHADE_F, attributes: { aPos: pc.SEMANTIC_POSITION } } as any); this.m.blendType = pc.BLEND_PREMULTIPLIED; this.m.depthTest = false; this.m.depthWrite = false; this.m.cull = pc.CULLFACE_NONE; this.m.setParameter('uInk', [0.004, 0.012, 0.012]);
    const mi = new pc.MeshInstance(mesh, this.m); mi.cull = false; this.e.addComponent('render', { meshInstances: [mi], castShadows: false, layers: [layer] }); this.set(0, 0, 60);
  }
  /** Red instead of black, 0..1, for hits. */
  ink(red: number) { this.m.setParameter('uInk', [0.004 + red * 0.9, 0.012 * (1 - red), 0.012 * (1 - red)]); }
  /** all: everything, 0..1. edge: the rim, 0..1. angle: half opening of the clear part in degrees. */
  set(all: number, edge: number, angle: number) { const r = Math.PI / 180; this.v[0] = all; this.v[1] = edge; this.v[2] = Math.cos((angle + 9) * r); this.v[3] = Math.cos((angle - 9) * r); this.m.setParameter('uShade', this.v); this.e.enabled = all > 0.003 || edge > 0.003; }
  place(p: { x: number; y: number; z: number }, f: { x: number; y: number; z: number }) { this.eye.set([p.x, p.y, p.z]); this.look.set([f.x, f.y, f.z]); this.m.setParameter('uEye', this.eye); this.m.setParameter('uLook', this.look); }
}
