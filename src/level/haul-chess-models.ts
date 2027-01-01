import { Quat, V3, v3 } from '../core/math';
import { UNDER } from '../render/hats';
import { Kit, Rgb } from '../render/kit';
import { porter } from '../render/models';

/** Board, pieces and player of the game of chess in the staff room of chapter 8. */
const P = Math.PI, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const BRASS: Rgb = [0.82, 0.62, 0.3], STEEL: Rgb = [0.55, 0.57, 0.6], WOOD: Rgb = [0.34, 0.17, 0.08], WINE: Rgb = [0.36, 0.05, 0.07], IVORY: Rgb = [0.94, 0.88, 0.74], RED: Rgb = [0.34, 0.045, 0.04], SQ = 0.3;

/** the triangles for which all corners pass the test */
function part(k: Kit, keep: (p: V3) => boolean) {
  const o = new Kit(); for (const [n, b] of Object.entries(k.bufs)) { const at = (i: number) => v3(b.pos[i * 3], b.pos[i * 3 + 1], b.pos[i * 3 + 2]), idx: number[] = []; for (let i = 0; i < b.idx.length; i += 3) if (keep(at(b.idx[i])) && keep(at(b.idx[i + 1])) && keep(at(b.idx[i + 2]))) idx.push(b.idx[i], b.idx[i + 1], b.idx[i + 2]); if (idx.length) (o.bufs as Record<string, typeof b>)[n] = { ...b, idx }; } return o;
}
/** every vertex of the kit, moved */
function shift(k: Kit, d: V3) { for (const b of Object.values(k.bufs)) for (let i = 0; i < b.pos.length; i += 3) { b.pos[i] += d.x; b.pos[i + 1] += d.y; b.pos[i + 2] += d.z; } return k; }
function join(k: Kit, o: Kit) { for (const [n, b] of Object.entries(o.bufs)) { const t = ((k.bufs as Record<string, typeof b>)[n] ??= { ...b, pos: [], nrm: [], uv: [], col: [], idx: [] }), at = t.pos.length / 3; for (const q of ['pos', 'nrm', 'uv', 'col'] as const) for (const v of b[q]) t[q].push(v); for (const i of b.idx) t.idx.push(i + at); } return k; }
/** friendly lamps, as the rest of the staff has them later */
function green(k: Kit) { const b = k.bufs.glow; if (b) for (let i = 0; i < b.col.length; i += 4) { const v = Math.max(b.col[i], b.col[i + 1], b.col[i + 2]); b.col[i] = 0.25 * v; b.col[i + 1] = v; b.col[i + 2] = 0.55 * v; } return k; }

const HAT = 1.238, LINE = [v3(0.92, 0.3, 0), v3(1.05, 0, -0.25), v3(1.02, -0.16, -0.6), v3(0.86, -0.26, -1), v3(0.78, -0.3, -1.32)];
/** part of the right arm, which a longer one replaces */
const isArm = (p: V3) => { if (!(p.x > 0.872 && p.y < 0.24) && !(p.z < -0.56 && p.x > 0.45)) return false; for (let i = 1; i < LINE.length; i++) { const a = LINE[i - 1], d = LINE[i].clone().addS(a, -1), t = Math.min(1, Math.max(0, p.clone().addS(a, -1).dot(d) / d.dot(d))); if (p.dist(a.clone().addS(d, t)) < 0.27) return true; } return false; };
const body = () => { const k = green(porter()), o = part(k, (p) => p.y < HAT + 0.03 && !isArm(p)); return join(o, UNDER.porter()); };
const cap = () => shift(part(porter(), (p) => p.y >= HAT - 0.002 && Math.hypot(p.x, p.z) < 0.62), v3(0, -1.24, 0));
/** sleeve with a cuff, from the shoulder along -z */
function arm() { const k = new Kit(); k.uvs = 0.5; k.at(v3(), rx(-P / 2), () => { k.use('cloth', WINE).lathe([[0.15, -0.06], [0.155, 0.2], [0.135, 0.62]], 18); k.use('metal', BRASS).lathe([[0.15, 0.6], [0.155, 0.66], [0.15, 0.74], [0.11, 0.75]], 20); k.at(v3(0, 0.67, 0), undefined, () => k.torus(0.152, 0.02, 22, 6)); }); return k; }
/** one of three steel tubes that slide out of each other */
function tube() { const k = new Kit(); k.at(v3(), rx(-P / 2), () => { k.use('metal', STEEL).cyl(v3(0, 0, 0), v3(0, 0.88, 0), 0.062, 0.058, 14); k.use('metal', BRASS).cyl(v3(0, 0.84, 0), v3(0, 0.9, 0), 0.076, 0.076, 14); }); return k; }
/** hand in a white glove that holds something from above. Its finger tips are the origin. */
function hand() {
  const k = new Kit(); k.uvs = 0.6; const W: Rgb = [0.95, 0.94, 0.9]; k.use('cloth', W).ball(v3(0, 0.15, 0.03), v3(0.1, 0.07, 0.12), 16, 10); k.at(v3(0, 0.15, 0.13), rx(P / 2), () => k.torus(0.075, 0.028, 18, 7));
  for (const [x, z, a, l] of [[-0.055, -0.05, 0.16, 0.19], [0, -0.075, 0, 0.2], [0.055, -0.05, -0.16, 0.19], [0.05, 0.05, -0.3, 0.15]] as const) k.at(v3(x, 0.14, z), rz(-a * 2).mul(rx(z < 0 ? -0.35 : 0.3)), () => { k.ball(v3(0, -l * 0.35, 0), v3(0.026, l * 0.42, 0.028), 9, 7); k.ball(v3(0, -l * 0.72, z < 0 ? 0.02 : -0.02), v3(0.022, l * 0.24, 0.024), 9, 6); }); return k;
}
/** Table with the board let into it. The origin is the middle of the slab, its top is 0.12 higher. */
function table() {
  const k = new Kit(); k.uvs = 0.5; k.use('hide', WOOD).box(v3(0, 0, 0), v3(1.72, 0.12, 1.4), 0.05); k.use('metal', BRASS); for (const s of [-1, 1]) { k.box(v3(0, 0, s * 1.4), v3(1.66, 0.03, 0.012), 0.01); k.box(v3(s * 1.72, 0, 0), v3(0.012, 0.03, 1.34), 0.01); k.box(v3(s * 1.222, 0.12, 0), v3(0.014, 0.006, 1.236), 0.003); k.box(v3(0, 0.12, s * 1.222), v3(1.236, 0.006, 0.014), 0.003); }
  for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) k.use('enamel', (f + r) % 2 ? [0.86, 0.77, 0.58] : [0.07, 0.24, 0.2]).box(v3((3.5 - f) * SQ, 0.118, (r - 3.5) * SQ), v3(SQ / 2, 0.008, SQ / 2), 0.002);
  k.use('cloth', [0.05, 0.16, 0.12]); for (const s of [-1, 1]) k.box(v3(s * 1.47, 0.118, 0), v3(0.17, 0.008, 1.15), 0.004);
  k.use('hide', WOOD).lathe([[0.95, -1.26], [0.95, -1.18], [0.8, -1.12], [0.42, -1], [0.26, -0.86], [0.2, -0.6], [0.3, -0.42], [0.24, -0.36], [0.5, -0.18], [0.7, -0.11]], 36); k.use('metal', BRASS).at(v3(0, -1.21, 0), undefined, () => k.torus(0.955, 0.03, 44, 7)).at(v3(0, -0.39, 0), undefined, () => k.torus(0.285, 0.022, 30, 6)); return k;
}
const foot = (r: number, neck: number, y: number): [number, number][] => [[0.001, 0], [r, 0], [r, 0.03], [r * 0.93, 0.045], [r * 0.95, 0.06], [r * 0.7, 0.085], [neck * 1.15, 0.13], [neck, y]];
function piece(kind: string, c: Rgb) {
  const k = new Kit(); k.uvs = 1.4; k.use('enamel', c);
  if (kind === 'p') { k.lathe([...foot(0.084, 0.032, 0.17), [0.056, 0.18], [0.056, 0.19], [0.03, 0.2]], 20); k.ball(v3(0, 0.222, 0), v3(0.05, 0.05, 0.05), 16, 10); }
  if (kind === 'r') { k.lathe([...foot(0.096, 0.052, 0.2), [0.076, 0.225], [0.078, 0.275], [0.056, 0.276], [0.054, 0.255], [0.001, 0.255]], 22); for (let i = 0; i < 6; i++) k.at(v3(), ry((i * P) / 3), () => k.box(v3(0, 0.288, 0.066), v3(0.022, 0.018, 0.011), 0.003)); }
  if (kind === 'b') { k.lathe([...foot(0.09, 0.034, 0.24), [0.06, 0.25], [0.06, 0.262], [0.03, 0.275], [0.05, 0.305], [0.052, 0.33], [0.036, 0.365], [0.012, 0.382]], 22); k.ball(v3(0, 0.39, 0), v3(0.017, 0.017, 0.017), 10, 7); k.at(v3(0, 0.345, -0.03), rx(0.6), () => k.use('enamel', [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4]).box(v3(), v3(0.04, 0.005, 0.022), 0.002)); }
  if (kind === 'q') { k.lathe([...foot(0.103, 0.04, 0.3), [0.07, 0.315], [0.07, 0.33], [0.04, 0.345], [0.052, 0.39], [0.078, 0.43], [0.06, 0.425], [0.03, 0.44], [0.001, 0.445]], 24); for (let i = 0; i < 9; i++) k.ball(v3(Math.cos((i / 9) * P * 2) * 0.072, 0.434, Math.sin((i / 9) * P * 2) * 0.072), v3(0.013, 0.013, 0.013), 8, 6); k.ball(v3(0, 0.458, 0), v3(0.019, 0.019, 0.019), 10, 7); }
  if (kind === 'k') { k.lathe([...foot(0.106, 0.043, 0.32), [0.074, 0.335], [0.074, 0.352], [0.044, 0.365], [0.056, 0.41], [0.072, 0.448], [0.06, 0.462], [0.001, 0.478]], 24); k.box(v3(0, 0.505, 0), v3(0.011, 0.034, 0.011), 0.003); k.box(v3(0, 0.51, 0), v3(0.029, 0.01, 0.011), 0.003); }
  if (kind === 'n') {
    k.lathe([...foot(0.094, 0.064, 0.14), [0.07, 0.15], [0.05, 0.165], [0.001, 0.17]], 22);
    // neck, head, jaw, ears and mane; looks along -z
    k.box(v3(0, 0.21, 0.018), v3(0.034, 0.075, 0.046), 0.022, rx(-0.28)); k.box(v3(0, 0.285, -0.008), v3(0.034, 0.042, 0.05), 0.022, rx(0.1)); k.box(v3(0, 0.275, -0.066), v3(0.027, 0.028, 0.056), 0.018, rx(-0.5)); for (const s of [-1, 1]) k.cyl(v3(s * 0.019, 0.315, 0.014), v3(s * 0.023, 0.366, 0.008), 0.013, 0.002, 7);
    const d: Rgb = [c[0] * 0.62, c[1] * 0.62, c[2] * 0.62]; k.use('enamel', d); for (let i = 0; i < 6; i++) { const u = i / 5; k.ball(v3(0, 0.325 - u * 0.15, 0.035 + Math.sin(u * 2.2) * 0.032), v3(0.011, 0.02, 0.015), 7, 5); } k.use('enamel', [0.05, 0.03, 0.03]); for (const s of [-1, 1]) k.ball(v3(s * 0.031, 0.292, -0.038), v3(0.006, 0.008, 0.008), 7, 5);
  }
  return k;
}
export const chessModels: Record<string, () => Kit> = { chesstable: table, chessporter: body, chesscap: cap, chessarm: arm, chesstube: tube, chessglove: hand, ...Object.fromEntries('rnbqkp'.split('').flatMap((n) => [['chess-' + n + 'w', () => piece(n, IVORY)], ['chess-' + n + 'b', () => piece(n, RED)]])) };
