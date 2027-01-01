import * as pc from 'playcanvas';

/**
 * Lamps in walls and ceilings are flat rectangles. Here they get an inside: a narrow one is a row of tubes with a joint every
 * 1.2 m, a middle one has the metal grid of an office lamp, a large one is made of panes of milk glass. All of them have a frame.
 * Nothing is added to the scene, the surface only knows how large it is (corner color = place in m, half size in m).
 */
export const LAMPS = /^(warm|cool|red|aqua|amber|grow|l-peach|l-milk|b7tube|b7sick|b7red|b7home)$/;

const body = (v2: string, v4: string, f: string, sel: (a: string, b: string, c: string) => string, let_: string) => `
  ${let_}lq${v4} = vVertexColor; ${let_}lh${v2} = max(lq.zw, ${v2 ? 'vec2f' : 'vec2'}(0.001)); ${let_}ls${f} = min(lh.x, lh.y); ${let_}la${f} = max(max(fwidth(lq.x), fwidth(lq.y)), 0.0015);
  ${let_}lc${f} = ${sel('ls < 0.25', '1.2', sel('ls < 1.3', '0.32', '1.25'))}; ${let_}lb${f} = ${sel('ls < 1.3', '0.011', '0.022')};
  ${let_}ln${v2} = max(floor(2.0 * lh / lc + 0.5), ${v2 ? 'vec2f' : 'vec2'}(1.0)); ${let_}lw${v2} = 2.0 * lh / ln; ${let_}lp${v2} = (0.5 - abs(fract((lq.xy / lh * 0.5 + 0.5) * ln) - 0.5)) * lw;
  ${let_}ld${f} = min(lp.x, lp.y); ${let_}lm${f} = min(lw.x, lw.y) * 0.5; ${let_}le${f} = min(lh.x - abs(lq.x), lh.y - abs(lq.y)); ${let_}lf${f} = min(0.032, ls * 0.2);
  ${let_}lk${f} = (0.4 + 0.85 * smoothstep(0.0, 1.0, ld / lm)) * mix(0.03, 1.0, smoothstep(lb - la, lb + la, ld));
  ${let_}lo${f} = mix(lk, 0.78, smoothstep(0.25, 0.9, la / lm)) * mix(0.025, 1.0, smoothstep(lf - la, lf + la, le));
  dEmission = dEmission * ${sel('lq.z > 0.0', 'lo', '1.0')};`;
const GLSL = `uniform vec3 material_emissive; uniform float material_emissiveIntensity;
void getEmission() { dEmission = material_emissive * material_emissiveIntensity;${body('', '', '', (a, b, c) => `(${a} ? ${b} : ${c})`, '§')}
}`.replace(/§(l[hnwp]) /g, 'vec2 $1 ').replace('§lq', 'vec4 lq').replace(/§/g, 'float ');
const WGSL = `uniform material_emissive: vec3f; uniform material_emissiveIntensity: f32;
fn getEmission() { dEmission = uniform.material_emissive * uniform.material_emissiveIntensity;${body(': vec2f', ': vec4f', ': f32', (a, b, c) => `select(${c}, ${b}, ${a})`, 'let ')}
}`;

export function lampGlass(m: pc.StandardMaterial) {
  m.emissiveVertexColor = true; m.getShaderChunks(pc.SHADERLANGUAGE_GLSL).set('emissivePS', GLSL); m.getShaderChunks(pc.SHADERLANGUAGE_WGSL).set('emissivePS', WGSL); m.shaderChunksVersion = '2.25';
}

/** pos and nrm of one surface, idx its triangles. Gives every flat rectangle its place and size, and zero to everything round. */
export function lampCorners(pos: number[], nrm: number[], idx: number[]) {
  const col = new Array((pos.length / 3) * 4).fill(0), P = (i: number, k: number) => pos[i * 3 + k], N = (i: number, k: number) => nrm[i * 3 + k];
  for (let t = 0; t + 5 < idx.length; t += 3) {
    const [i0, i1, i2, j0, j1, j2] = idx.slice(t, t + 6), one = i0 === j0 && i2 === j1, two = i1 === j0 && i2 === j2; if (!one && !two) continue; const a = i0, b = i1, c = one ? i2 : j1, d = one ? j2 : i2; // split along one diagonal or the other
    const way = (i: number, j: number) => [0, 1, 2].map((k) => P(j, k) - P(i, k)), u = way(a, b), v = way(a, d), u2 = way(d, c), v2 = way(b, c), U0 = Math.hypot(...u), V0 = Math.hypot(...v), U2 = Math.hypot(...u2), V2 = Math.hypot(...v2), U = (U0 + U2) / 2, V = (V0 + V2) / 2;
    // in a bend a lamp is a little narrower on one side, that is fine
    if (Math.min(U0, U2, V0, V2) < 0.12 || Math.max(U0, U2) > 1.7 * Math.min(U0, U2) || Math.max(V0, V2) > 1.7 * Math.min(V0, V2) || Math.abs(u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) > 0.4 * U0 * V0) continue;
    const q = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...q), n = q.map((x) => x / l); if ([a, b, c, d].some((i) => Math.abs(n[0] * N(i, 0) + n[1] * N(i, 1) + n[2] * N(i, 2)) < 0.999)) continue;
    const x = U / 2, y = V / 2; for (const [i, sx, sy] of [[a, -1, -1], [b, 1, -1], [c, 1, 1], [d, -1, 1]] as const) { col[i * 4] = sx * x; col[i * 4 + 1] = sy * y; col[i * 4 + 2] = x; col[i * 4 + 3] = y; } t += 3;
  }
  return col;
}
