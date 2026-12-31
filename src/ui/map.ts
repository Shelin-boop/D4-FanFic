import type { Bvh } from '../core/bvh';
import type { Quat, V3 } from '../core/math';
import { h } from './el';
import { pack, unpack } from './save';

export interface Mark { kind: 'you' | 'goal' | 'door' | 'shut' | 'shop' | 'tag'; p: V3; name?: string }
export interface MapData { bvh: Bvh; seen: Uint8Array; zone: ArrayLike<number>; zones: { name: string; at: V3; on: boolean }[]; me: { p: V3; q: Quat }; marks: Mark[] }

const CELL = 4;
/** Remembers which walls the player has seen: rays in all directions, a few at a time. */
export class Explorer {
  seen: Uint8Array; zones = new Set<number>(); private cells = new Map<number, number[]>(); private done = new Set<number>(); private t = 0; private n = 0;
  constructor(private bvh: Bvh, private zone: ArrayLike<number>, saved = '') {
    const T = bvh.tri; this.seen = saved ? unpack(saved, bvh.count) : new Uint8Array(bvh.count);
    for (let i = 0; i < bvh.count; i++) { const o = i * 12, k = this.cell(T[o] + (T[o + 3] + T[o + 6]) / 3, T[o + 1] + (T[o + 4] + T[o + 7]) / 3, T[o + 2] + (T[o + 5] + T[o + 8]) / 3); const c = this.cells.get(k); if (c) c.push(i); else this.cells.set(k, [i]); if (this.seen[i]) this.zones.add(zone[i]); }
  }
  private cell(x: number, y: number, z: number) { return (Math.floor(x / CELL) + 512) * 1048576 + (Math.floor(y / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512; }
  /** Has the player seen the walls around this place? */
  near(p: V3) { for (let i = 0; i < 27; i++) for (const j of this.cells.get(this.cell(p.x + ((i % 3) - 1) * CELL, p.y + ((Math.floor(i / 3) % 3) - 1) * CELL, p.z + (Math.floor(i / 9) - 1) * CELL)) ?? []) if (this.seen[j]) return true; return false; }
  /** Call once per frame while playing. */
  look(p: V3, dt: number) {
    this.t -= dt; if (this.t > 0) return; this.t = 0.1; const b = this.bvh;
    for (let i = 0; i < 36; i++) { // evenly spread directions that shift with every call
      const k = this.n++ % 1597, y = 1 - (2 * (k + 0.5)) / 1597, r = Math.sqrt(1 - y * y), a = k * 2.399963; if (!b.ray(p.x, p.y, p.z, Math.cos(a) * r, y, Math.sin(a) * r, 75)) continue;
      const id = b.hitTri, t = b.hitT, c = this.cell(p.x + Math.cos(a) * r * t, p.y + y * t, p.z + Math.sin(a) * r * t); this.seen[id] = 1; if (this.done.has(c)) continue; this.done.add(c); for (const j of this.cells.get(c) ?? []) this.seen[j] = 1; if (t < 40) this.zones.add(this.zone[id]);
    }
  }
  text() { return pack(this.seen); }
}

const VS = `#version 300 es
uniform mat4 m; uniform vec3 eye; layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in vec3 c; out vec3 vn; out vec3 vc; out vec3 vp;
void main() { vn = n; vc = c; vp = p; gl_Position = m * vec4(p, 1.0); }`;
const FS = `#version 300 es
precision highp float; uniform vec3 eye; uniform vec3 me; uniform float t; uniform float line; in vec3 vn; in vec3 vc; in vec3 vp; out vec4 o;
void main() {
  vec3 d = eye - vp; float dist = length(d); float wave = t < 0.0 ? 0.0 : exp(-pow((length(vp - me) - mod(t * 38.0, 190.0)) * 0.35, 2.0));
  if (line > 0.0) { o = vec4(vc * 1.5 + wave * vec3(0.5, 0.9, 0.85), 0.95) * line; return; }
  float f = dot(normalize(vn), d / dist); if (f <= 0.0) discard; float up = 0.5 + 0.5 * vn.y; float rim = pow(1.0 - f, 2.0);
  o = vec4(vc * (0.12 + 0.2 * up + 0.22 * rim) + wave * vec3(0.05, 0.16, 0.15), 1.0);
}`;
const HUES: [number, number, number][] = [[0.45, 0.95, 0.88], [0.95, 0.72, 0.38], [0.5, 0.75, 1], [1, 0.55, 0.42], [0.62, 0.92, 0.5], [0.85, 0.65, 1], [0.95, 0.88, 0.55], [0.5, 0.9, 1]];

/** The map: only the far walls are drawn, so every room looks like a doll house from any side. */
export class MapView {
  private gl: WebGL2RenderingContext | null; private solid = { v: null as WebGLVertexArrayObject | null, n: 0 }; private lines = { v: null as WebGLVertexArrayObject | null, n: 0 }; private ship = { v: null as WebGLVertexArrayObject | null, n: 0 };
  private yaw = 0; private pitch = 0.62; private dist = 70; private at: [number, number, number]; private goal: { yaw: number; pitch: number; dist: number; at: [number, number, number] }; private tags: { e: HTMLElement; p: V3; pin: boolean }[] = []; private prog!: WebGLProgram; private ok = false;
  constructor(private c: HTMLCanvasElement, layer: HTMLElement, private d: MapData, private calm = false) {
    const me = d.me.p; this.at = [me.x, me.y, me.z]; this.goal = { yaw: 0, pitch: 0, dist: 0, at: this.at }; this.home(); this.yaw = this.goal.yaw + 0.5; this.pitch = this.goal.pitch; this.dist = this.goal.dist * 1.7;
    this.gl = c.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true }); if (this.gl) { this.build(); this.ok = true; }
    for (const z of d.zones) if (z.on) { const e = h('span.zone', {}, z.name); layer.append(e); this.tags.push({ e, p: z.at, pin: false }); }
    for (const m of d.marks) { const e = h('span.mark.' + m.kind, {}, m.name ? h('em', {}, m.name) : null); layer.append(e); this.tags.push({ e, p: m.p, pin: true }); }
    c.onpointerdown = (e) => c.setPointerCapture(e.pointerId);
    c.onpointermove = (e) => { if (!e.buttons) return; const k = 1 / Math.max(300, c.clientHeight); if (e.buttons & 1 && !e.shiftKey) { this.goal.yaw -= e.movementX * k * 4; this.goal.pitch = this.tilt(this.goal.pitch + e.movementY * k * 4); } else this.pan(-e.movementX * k * this.dist * 1.1, e.movementY * k * this.dist * 1.1); };
    c.onwheel = (e) => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.15 : 1 / 1.15); };
  }
  private tilt(v: number) { return Math.min(1.5, Math.max(-1.5, v)); }
  private zoom(k: number) { this.goal.dist = Math.min(420, Math.max(14, this.goal.dist * k)); }
  private pan(x: number, y: number) { const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), sp = Math.sin(this.pitch), cp = Math.cos(this.pitch), a = this.goal.at; this.goal.at = [a[0] + cy * x - sy * sp * y, a[1] + cp * y, a[2] - sy * x - cy * sp * y]; }
  /** Back to the ship, seen from behind and above. */
  home() { const f = this.d.me.q, p = this.d.me.p, x = -2 * (f.x * f.z + f.w * f.y), z = -(1 - 2 * (f.x * f.x + f.y * f.y)); this.goal = { yaw: Math.atan2(-x, -z), pitch: 0.72, dist: 115, at: [p.x, p.y, p.z] }; }
  turn(x: number, y: number, z: number) { this.goal.yaw -= x; this.goal.pitch = this.tilt(this.goal.pitch + y); if (z) this.zoom(Math.exp(-z * 1.6)); }

  private build() {
    const gl = this.gl!, T = this.d.bvh.tri, n = this.d.bvh.count, seen = this.d.seen, V: number[] = [], L: number[] = [], edges = new Map<string, { a: number[]; b: number[]; n: number[]; c: number[]; skip: boolean }>();
    const sh = (t: number, s: string) => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x) ?? 'map shader'); return x; };
    const p = (this.prog = gl.createProgram()!); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p);
    const key = (v: number[]) => v.map((x) => Math.round(x * 12)).join();
    for (let i = 0; i < n; i++) {
      if (!seen[i]) continue; const o = i * 12, a = [T[o], T[o + 1], T[o + 2]], b = [a[0] + T[o + 3], a[1] + T[o + 4], a[2] + T[o + 5]], c = [a[0] + T[o + 6], a[1] + T[o + 7], a[2] + T[o + 8]], N = [T[o + 9], T[o + 10], T[o + 11]], col = HUES[(this.d.zone[i] ?? 0) % HUES.length];
      for (const v of [a, b, c]) V.push(...v, ...N, ...col);
      for (const [s, e] of [[a, b], [b, c], [c, a]]) { const ks = key(s), ke = key(e); if (ks === ke) continue; const k = ks < ke ? ks + '|' + ke : ke + '|' + ks, x = edges.get(k); if (!x) edges.set(k, { a: s, b: e, n: N, c: col, skip: false }); else if (x.n[0] * N[0] + x.n[1] * N[1] + x.n[2] * N[2] > 0.86) x.skip = true; }
    }
    for (const e of edges.values()) { if (e.skip) continue; const len = Math.hypot(e.a[0] - e.b[0], e.a[1] - e.b[1], e.a[2] - e.b[2]); if (len < 0.9) continue; L.push(...e.a, ...e.n, ...e.c, ...e.b, ...e.n, ...e.c); }
    const vao = (d: number[]) => { const v = gl.createVertexArray(), b = gl.createBuffer(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 36, i * 12); } return { v, n: d.length / 9 }; };
    this.solid = vao(V); this.lines = vao(L);
    const S: number[] = [], q = this.d.me.q, me = this.d.me.p, w = (x: number, y: number, z: number) => { const tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x); return [me.x + x + q.w * tx + q.y * tz - q.z * ty, me.y + y + q.w * ty + q.z * tx - q.x * tz, me.z + z + q.w * tz + q.x * ty - q.y * tx]; };
    const pts = [w(0, 0, -3.4), w(-2, 0, 2.2), w(2, 0, 2.2), w(0, 0.9, 1.2), w(0, -0.9, 1.2)]; for (const [a, b, c] of [[0, 1, 3], [0, 3, 2], [0, 4, 1], [0, 2, 4], [1, 4, 3], [2, 3, 4]]) for (const i of [a, b, c]) S.push(...pts[i], 0, 0, 0, 1, 0.98, 0.9); this.ship = vao(S);
  }

  /** Draws until the returned function is called. */
  run() { let on = true, last = performance.now(); const t0 = last, f = (t: number) => { if (!on) return; this.draw(Math.min(0.1, (t - last) / 1000), (t - t0) / 1000); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); return () => { on = false; this.gl?.getExtension('WEBGL_lose_context')?.loseContext(); }; }

  private draw(dt: number, t: number) {
    const g = this.goal, k = 1 - Math.exp(-11 * dt); this.yaw += (g.yaw - this.yaw) * k; this.pitch += (g.pitch - this.pitch) * k; this.dist += (g.dist - this.dist) * k; this.at = this.at.map((v, i) => v + (g.at[i] - v) * k) as any;
    const c = this.c, r = Math.min(2, devicePixelRatio || 1), W = Math.max(2, Math.round(c.clientWidth * r)), H = Math.max(2, Math.round(c.clientHeight * r)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), b = [sy * cp, sp, cy * cp], x = [cy, 0, -sy], y = [-sy * sp, cp, -cy * sp], e = this.at.map((v, i) => v + b[i] * this.dist);
    const fl = 1 / Math.tan(0.42), asp = W / H, n = 0.5, fr = 1200, dot = (a: number[]) => -(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]), za = (fr + n) / (n - fr), zb = (2 * fr * n) / (n - fr), tx = dot(x), ty = dot(y), tz = dot(b);
    const m = new Float32Array([(x[0] * fl) / asp, y[0] * fl, b[0] * za, -b[0], (x[1] * fl) / asp, y[1] * fl, b[1] * za, -b[1], (x[2] * fl) / asp, y[2] * fl, b[2] * za, -b[2], (tx * fl) / asp, ty * fl, tz * za + zb, -tz]);
    if (this.ok) {
      const gl = this.gl!, u = (s: string) => gl.getUniformLocation(this.prog, s); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.useProgram(this.prog); gl.uniformMatrix4fv(u('m'), false, m); gl.uniform3f(u('eye'), e[0], e[1], e[2]); gl.uniform3f(u('me'), this.d.me.p.x, this.d.me.p.y, this.d.me.p.z); gl.uniform1f(u('t'), this.calm ? -1 : t);
      gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.uniform1f(u('line'), 0); gl.bindVertexArray(this.solid.v); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); gl.drawArrays(gl.TRIANGLES, 0, this.solid.n); gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.lines.v); gl.depthMask(false); gl.uniform1f(u('line'), 0.6); gl.drawArrays(gl.LINES, 0, this.lines.n); gl.disable(gl.DEPTH_TEST); gl.uniform1f(u('line'), 0.05); gl.drawArrays(gl.LINES, 0, this.lines.n); gl.depthMask(true);
      gl.disable(gl.BLEND); gl.uniform1f(u('line'), 1); gl.bindVertexArray(this.ship.v); gl.drawArrays(gl.TRIANGLES, 0, this.ship.n);
    }
    const w = c.clientWidth, hh = c.clientHeight; for (const s of this.tags) { const p = s.p, cx = m[0] * p.x + m[4] * p.y + m[8] * p.z + m[12], cY = m[1] * p.x + m[5] * p.y + m[9] * p.z + m[13], cw = m[3] * p.x + m[7] * p.y + m[11] * p.z + m[15]; const show = cw > 1 && Math.abs(cx) < cw && Math.abs(cY) < cw && (s.pin || cw < 260); s.e.hidden = !show; if (show) s.e.style.transform = `translate(${((cx / cw) * 0.5 + 0.5) * w}px,${(0.5 - (cY / cw) * 0.5) * hh}px)`; }
  }
}
