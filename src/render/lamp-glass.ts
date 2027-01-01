import * as pc from 'playcanvas';
import { type V3, v3 } from '../core/math';

/**
 * Lamps in walls and ceilings are flat rectangles. Here they get an inside: a narrow one is a row of tubes with a joint every
 * 1.2 m, a middle one has the metal grid of an office lamp, a large one is made of panes of milk glass. All of them have a frame.
 * Nothing is added to the scene, the surface only knows how large it is (corner color = place in m, half size in m).
 */
/** broken places per surface: middle and radius in m. The oldest is repaired when there are more. */ export const HOLES = 24;
export const LAMPS = /^(warm|cool|red|aqua|amber|grow|l-peach|l-milk|b7tube|b7sick|b7red|b7home)$/;

const body = (v2: string, v4: string, f: string, sel: (a: string, b: string, c: string) => string, let_: string, shot: string) => `
  ${let_}lq${v4} = vVertexColor; ${let_}lh${v2} = max(lq.zw, ${v2 ? 'vec2f' : 'vec2'}(0.001)); ${let_}ls${f} = min(lh.x, lh.y); ${let_}la${f} = max(max(fwidth(lq.x), fwidth(lq.y)), 0.0015);
  ${let_}lc${f} = ${sel('ls < 0.25', '1.2', sel('ls < 1.3', '0.32', '1.25'))}; ${let_}lb${f} = ${sel('ls < 1.3', '0.011', '0.022')};
  ${let_}ln${v2} = max(floor(2.0 * lh / lc + 0.5), ${v2 ? 'vec2f' : 'vec2'}(1.0)); ${let_}lw${v2} = 2.0 * lh / ln; ${let_}lp${v2} = (0.5 - abs(fract((lq.xy / lh * 0.5 + 0.5) * ln) - 0.5)) * lw;
  ${let_}ld${f} = min(lp.x, lp.y); ${let_}lm${f} = min(lw.x, lw.y) * 0.5; ${let_}le${f} = min(lh.x - abs(lq.x), lh.y - abs(lq.y)); ${let_}lf${f} = min(0.032, ls * 0.2);
  ${let_}lk${f} = (0.4 + 0.85 * smoothstep(0.0, 1.0, ld / lm)) * mix(0.03, 1.0, smoothstep(lb - la, lb + la, ld));
  ${let_}lo${f} = mix(lk, 0.78, smoothstep(0.25, 0.9, la / lm)) * mix(0.025, 1.0, smoothstep(lf - la, lf + la, le));
  ${shot}
  dEmission = dEmission * ${sel('lq.z > 0.0', 'lo', '1.0')} * lx;`;
// a place that was shot out: a jagged hole without light, cracks around it
const HOLE = (v: string) => `if (lb4.w <= 0.0) { break; } ${v}lr3 = vPositionW - lb4.xyz; lt = length(lr3); if (lt > lb4.w * 2.6) { continue; }
    lg = atan2_(lr3.y + lr3.z * 0.6, lr3.x + lr3.z * 0.7) * 0.159155; lu = lb4.w * (0.62 + 0.5 * abs(fract(lg * 5.0 + lb4.x * 3.0) * 2.0 - 1.0) + 0.34 * abs(fract(lg * 8.0 + lb4.z * 5.0) * 2.0 - 1.0));
    lx = lx * mix(0.014, 1.0, smoothstep(lu - la, lu + la, lt)) * (1.0 - 0.85 * (1.0 - smoothstep(0.0025, 0.0025 + la, lt * abs(fract(lg * 6.0 + lb4.y * 2.0 + 0.09 * fract(lt * 9.0)) - 0.5) * 0.9)) * (1.0 - smoothstep(lb4.w * 1.5, lb4.w * 2.5, lt)));`;
const LOOP_G = `float lx = 1.0; float lt; float lg; float lu; for (int i = 0; i < ${HOLES}; i++) { vec4 lb4 = uBroken[i]; ${HOLE('vec3 ').replace('atan2_', 'atan')} }`;
const LOOP_W = `var lx: f32 = 1.0; var lt: f32; var lg: f32; var lu: f32; for (var i: i32 = 0; i < ${HOLES}; i++) { let lb4: vec4f = uniform.uBroken[i]; ${HOLE('let ').replace('atan2_', 'atan2')} }`;
const GLSL = `uniform vec4 uBroken[${HOLES}]; uniform vec3 material_emissive; uniform float material_emissiveIntensity;
void getEmission() { dEmission = material_emissive * material_emissiveIntensity;${body('', '', '', (a, b, c) => `(${a} ? ${b} : ${c})`, '§', LOOP_G)}
}`.replace(/§(l[hnwp]) /g, 'vec2 $1 ').replace('§lq', 'vec4 lq').replace(/§/g, 'float ');
const WGSL = `uniform uBroken: array<vec4f, ${HOLES}>; uniform material_emissive: vec3f; uniform material_emissiveIntensity: f32;
fn getEmission() { dEmission = uniform.material_emissive * uniform.material_emissiveIntensity;${body(': vec2f', ': vec4f', ': f32', (a, b, c) => `select(${c}, ${b}, ${a})`, 'let ', LOOP_W)}
}`;

export function lampGlass(m: pc.StandardMaterial) {
  m.emissiveVertexColor = true; m.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('emissivePS', GLSL); m.getShaderChunks(pc.SHADERLANGUAGE_WGSL).set('emissivePS', WGSL); m.shaderChunksVersion = '2.25';
}

/** Signs that glow keep their letters and can be shot out like a lamp. */
export function signGlass(m: pc.StandardMaterial, dev: pc.GraphicsDevice) {
  for (const [lang, decl, line] of [[pc.SHADERLANGUAGE_GLSL, `uniform vec4 uBroken[${HOLES}];`, `float la = max(length(fwidth(vPositionW)), 0.0015); ${LOOP_G} dEmission *= lx;`], [pc.SHADERLANGUAGE_WGSL, `uniform uBroken: array<vec4f, ${HOLES}>;`, `let la: f32 = max(length(fwidth(vPositionW)), 0.0015); ${LOOP_W} dEmission = dEmission * lx;`]] as const) {
    const src = (pc.ShaderChunks.get(dev, lang) as unknown as Map<string, string>).get('emissivePS')!, i = src.lastIndexOf('}'); m.getShaderChunks(lang).set('emissivePS', decl + src.slice(0, i) + '  ' + line + '\n}');
  }
  m.shaderChunksVersion = '2.25';
}

/** one lamp: middle, axes, half size in m */ export interface Lamp { c: V3; u: V3; v: V3; n: V3; x: number; y: number; mi: pc.MeshInstance; /** how far behind it the wall may be that stops the shot */ deep: number }
/** pos and nrm of one surface, idx its triangles. Gives every flat rectangle its place and size, and zero to everything round. */
export function lampCorners(pos: number[], nrm: number[], idx: number[], out?: Omit<Lamp, 'mi' | 'deep'>[]) {
  const col = new Array((pos.length / 3) * 4).fill(0), P = (i: number, k: number) => pos[i * 3 + k], N = (i: number, k: number) => nrm[i * 3 + k];
  for (let t = 0; t + 5 < idx.length; t += 3) {
    const [i0, i1, i2, j0, j1, j2] = idx.slice(t, t + 6), one = i0 === j0 && i2 === j1, two = i1 === j0 && i2 === j2; if (!one && !two) continue; const a = i0, b = i1, c = one ? i2 : j1, d = one ? j2 : i2; // split along one diagonal or the other
    const way = (i: number, j: number) => [0, 1, 2].map((k) => P(j, k) - P(i, k)), u = way(a, b), v = way(a, d), u2 = way(d, c), v2 = way(b, c), U0 = Math.hypot(...u), V0 = Math.hypot(...v), U2 = Math.hypot(...u2), V2 = Math.hypot(...v2), U = (U0 + U2) / 2, W = (V0 + V2) / 2;
    // in a bend a lamp is a little narrower on one side, that is fine
    if (Math.min(U0, U2, V0, V2) < 0.12 || Math.max(U0, U2) > 1.7 * Math.min(U0, U2) || Math.max(V0, V2) > 1.7 * Math.min(V0, V2) || Math.abs(u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) > 0.4 * U0 * V0) continue;
    const q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...q), n = q.map((x) => x / l); if ([a, b, c, d].some((i) => Math.abs(n[0] * N(i, 0) + n[1] * N(i, 1) + n[2] * N(i, 2)) < 0.999)) continue;
    const x = U / 2, y = W / 2; for (const [i, sx, sy] of [[a, -1, -1], [b, 1, -1], [c, 1, 1], [d, -1, 1]] as const) { col[i * 4] = sx * x; col[i * 4 + 1] = sy * y; col[i * 4 + 2] = x; col[i * 4 + 3] = y; } t += 3;
    const V = (w: number[], l: number) => v3(w[0] / l, w[1] / l, w[2] / l); out?.push({ c: v3((P(a, 0) + P(c, 0)) / 2, (P(a, 1) + P(c, 1)) / 2, (P(a, 2) + P(c, 2)) / 2), u: V(u, U0), v: V(v, V0), n: v3(nrm[a * 3], nrm[a * 3 + 1], nrm[a * 3 + 2]), x, y });
  }
  return col;
}

/** The lamps of a chapter and where they were shot out. */
export class LampGlass {
  lamps: Lamp[] = []; private fresh: { s: Float32Array; i: number; r: number; t: number; mi: pc.MeshInstance }[] = []; private of = new Map<pc.MeshInstance, { s: Float32Array; n: number }>(); private t = 0;
  add(mi: pc.MeshInstance, l: Omit<Lamp, 'mi' | 'deep'>[], deep = 0.35) { const s = new Float32Array(HOLES * 4); this.of.set(mi, { s, n: 0 }); mi.setParameter('uBroken[0]', s as any); for (const x of l) this.lamps.push({ ...x, mi, deep }); }
  /** the lamp at a place on a wall */
  at(p: V3, n: V3): Lamp | null { for (const l of this.lamps) { const x = p.x - l.c.x, y = p.y - l.c.y, z = p.z - l.c.z, h = x * l.n.x + y * l.n.y + z * l.n.z; if (h > 0.1 || h < -l.deep || n.dot(l.n) < 0.7 || Math.abs(x * l.u.x + y * l.u.y + z * l.u.z) > l.x || Math.abs(x * l.v.x + y * l.v.y + z * l.v.z) > l.y) continue; return l; } return null; }
  /** p moved onto the glass */ on(l: Lamp, p: V3) { const d = p.clone().addS(l.c, -1); return p.clone().addS(l.n, 0.01 - d.dot(l.n)); }
  /** true for a new hole, false when an old one only gets larger */ smash(l: Lamp, p: V3, r: number) {
    const o = this.of.get(l.mi)!; let fresh = false; if (Math.min(l.x, l.y) < 0.25) r = Math.max(r * 1.3, Math.min(l.x, l.y) * 1.5); // a tube goes out over its whole width
    let i = 0; for (; i < Math.min(o.n, HOLES); i++) { const k = i * 4; if (Math.hypot(o.s[k] - p.x, o.s[k + 1] - p.y, o.s[k + 2] - p.z) < o.s[k + 3] * 0.7) { r = Math.min(1.1, Math.max(r, o.s[k + 3]) * 1.18); p = v3(o.s[k], o.s[k + 1], o.s[k + 2]); break; } } if (i >= Math.min(o.n, HOLES)) { i = o.n % HOLES; o.n++; fresh = true; }
    o.s.set([p.x, p.y, p.z, r], i * 4); l.mi.setParameter('uBroken[0]', o.s as any); this.fresh = this.fresh.filter((f) => f.s !== o.s || f.i !== i); this.fresh.push({ s: o.s, i, r, t: this.t, mi: l.mi }); return fresh;
  }
  /** an explosion at p */ blast(p: V3, r: number) { for (const l of this.lamps) { const d = p.clone().addS(l.c, -1), h = d.dot(l.n); if (h < -0.1 || h > r) continue; const a = d.dot(l.u), b = d.dot(l.v), x = Math.max(-l.x, Math.min(l.x, a)), y = Math.max(-l.y, Math.min(l.y, b)); if (Math.hypot(h, a - x, b - y) < r) this.smash(l, l.c.clone().addS(l.u, x).addS(l.v, y), r * 0.45); } }
  /** What was just hit flickers for half a second, until the last part of the glass has gone out. */
  frame(t: number) { this.t = t; for (let k = this.fresh.length - 1; k >= 0; k--) { const f = this.fresh[k], a = t - f.t; f.s[f.i * 4 + 3] = a > 0.55 || a < 0 ? f.r : f.r * (Math.sin(a * 71 + f.i) + Math.sin(a * 113) > 0.2 ? 1.7 : 1); f.mi.setParameter('uBroken[0]', f.s as any); if (a > 0.55 || a < 0) this.fresh.splice(k, 1); } }
}
