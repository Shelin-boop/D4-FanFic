import { Quat, V3, v3 } from '../core/math';
import { bellhop, fan, glove, lifeguard, manager } from '../render/foe-models';
import { Kit, Rgb } from '../render/kit';
import { gardener, porter, trunk } from '../render/models';

const BRASS: Rgb = [0.82, 0.62, 0.3], STEEL: Rgb = [0.55, 0.57, 0.6], GUN: Rgb = [0.2, 0.21, 0.24], WHITE: Rgb = [0.92, 0.9, 0.85], RED: Rgb = [0.75, 0.1, 0.07], DARK: Rgb = [0.05, 0.05, 0.06], WARM: Rgb = [1, 0.72, 0.38], ROBE: Rgb = [0.93, 0.91, 0.86], GREEN: Rgb = [0.2, 0.42, 0.16], ORANGE: Rgb = [0.93, 0.36, 0.1];
const P = Math.PI, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
/** steady random numbers, so that a model looks the same every time */
const dice = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

/** Same machine with friendly lamps: everything that glows turns green. */
const calm = (k: Kit) => { const b = (k as any).bufs.glow; if (b) for (let i = 0; i < b.col.length; i += 4) { const v = Math.max(b.col[i], b.col[i + 1], b.col[i + 2]) / 255; b.col[i] = 0.25 * v * 255; b.col[i + 1] = v * 255; b.col[i + 2] = 0.55 * v * 255; } return k; };
const hop = () => { const k = bellhop(); for (const s of [-1, 1]) { const f = fan(); merge(k, f, v3(s * 0.62, -0.05, 0.05)); } return k; };
/** adds the triangles of another kit, moved */
function merge(k: Kit, o: Kit, at: V3) { for (const [part, b] of Object.entries(o.bufs) as any) { const t = ((k.bufs as any)[part] ??= { pos: [], nrm: [], uv: [], col: [], idx: [] }), n = t.pos.length / 3; for (let i = 0; i < b.pos.length; i += 3) t.pos.push(b.pos[i] + at.x, b.pos[i + 1] + at.y, b.pos[i + 2] + at.z); for (const x of b.nrm) t.nrm.push(x); for (const x of b.uv) t.uv.push(x); for (const x of b.col) t.col.push(x); for (const x of b.idx) t.idx.push(x + n); } return k; }

/** A guest in a bathrobe. pose: 0 stands, 1 waves, 2 holds a glass. Feet at y = 0, about 1.75 m. */
function person(k: Kit, seed: number, pose = 0, flat = false) {
  const r = dice(seed * 7919 + 13), skin: Rgb = ([[0.9, 0.7, 0.56], [0.55, 0.36, 0.24], [0.76, 0.55, 0.4], [0.36, 0.23, 0.16], [0.95, 0.78, 0.66]] as Rgb[])[Math.floor(r() * 5)], hair: Rgb = ([[0.1, 0.07, 0.05], [0.4, 0.26, 0.14], [0.7, 0.7, 0.7], [0.62, 0.45, 0.2], [0.25, 0.12, 0.07]] as Rgb[])[Math.floor(r() * 5)];
  const h = 0.92 + r() * 0.16, w = 0.9 + r() * 0.3, s = v3(w, h, w * 0.85), seg = flat ? 8 : 14, robe: Rgb = flat ? [0.09, 0.07, 0.06] : ROBE, sk: Rgb = flat ? [0.12, 0.08, 0.06] : skin;
  k.push(v3(), undefined, s);
  k.use('paint', flat ? robe : [0.85, 0.83, 0.78]); for (const x of [-0.09, 0.09]) k.box(v3(x, 0.035, -0.04), v3(0.05, 0.035, 0.12), 0.02);
  k.use('paint', sk).cyl(v3(-0.09, 0.05, 0), v3(-0.09, 0.4, 0), 0.045, 0.05, 8).cyl(v3(0.09, 0.05, 0), v3(0.09, 0.4, 0), 0.045, 0.05, 8);
  k.use('paint', robe).lathe([[0.235, 0.3], [0.225, 0.6], [0.165, 0.95], [0.17, 1.0], [0.2, 1.2], [0.19, 1.36], [0.1, 1.45], [0.06, 1.47]], seg);
  if (!flat) { k.at(v3(0, 0.97, 0), undefined, () => k.torus(0.172, 0.022, 16, 6)); k.box(v3(0.05, 0.86, -0.18), v3(0.018, 0.1, 0.01), 0.005); k.use('paint', [0.8, 0.78, 0.72]).box(v3(0, 1.28, -0.165), v3(0.03, 0.14, 0.02), 0.01, rz(0.35)); k.box(v3(0, 1.28, -0.165), v3(0.03, 0.14, 0.02), 0.01, rz(-0.35)); }
  k.use('paint', sk).cyl(v3(0, 1.42, 0), v3(0, 1.52, 0), 0.05, 0.048, 8).ball(v3(0, 1.62, 0), v3(0.095, 0.125, 0.11), seg, flat ? 6 : 10);
  if (!flat) { k.use('paint', hair).ball(v3(0, 1.655, 0.025), v3(0.105, 0.115, 0.112), 14, 8, r() < 0.25 ? 0.5 : 0.05, 1); if (r() < 0.45) k.ball(v3(0, 1.6, 0.06), v3(0.11, 0.17, 0.08), 12, 7); k.use('paint', [0.05, 0.04, 0.04]); for (const x of [-0.036, 0.036]) k.ball(v3(x, 1.635, -0.101), v3(0.011, 0.012, 0.008), 6, 4); k.use('paint', [0.6, 0.25, 0.22]).box(v3(0, 1.565, -0.1), v3(0.026, 0.005, 0.008), 0.003); if (r() < 0.3) { k.use('paint', [0.85, 0.85, 0.82]).at(v3(0, 1.72, 0.01), rx(-0.1), () => k.lathe([[0.11, -0.02], [0.13, 0.05], [0.1, 0.13], [0.03, 0.16], [0.001, 0.16]], 12)); } }
  const arm = (x: number, e: V3, f: V3) => { const S = v3(x * 0.185, 1.32, 0); k.use('paint', robe).cyl(S, e, 0.062, 0.058, 8).cyl(e, S.clone().lerp(f, 0.88).lerp(e, 0.12), 0.058, 0.066, 8); k.use('paint', sk).ball(f, v3(0.045, 0.05, 0.045), 8, 6); };
  const L = pose === 1 ? 1 : r() < 0.5 ? 1 : -1;
  if (pose === 1) arm(L, v3(L * 0.36, 1.5, -0.05), v3(L * 0.42, 1.8, -0.08)); else if (pose === 2) { arm(L, v3(L * 0.27, 1.08, -0.06), v3(L * 0.16, 1.2, -0.3)); if (!flat) { k.use('glass', [0.4, 0.1, 0.1]).cyl(v3(L * 0.16, 1.24, -0.31), v3(L * 0.16, 1.34, -0.31), 0.02, 0.045, 8); } } else arm(L, v3(L * 0.27, 1.08, 0), v3(L * 0.25, 0.84, -0.06));
  arm(-L, v3(-L * 0.27, 1.08, 0.02), v3(-L * 0.23, 0.84, -0.07)); k.pop(); return k;
}

/** The pressure vault with a cellar full of guests in it. Origin in the middle, 7 m wide, 10 m high. */
export function vault() {
  const k = new Kit(); k.uvs = 0.4; const R = 3.5;
  k.use('metal', [0.4, 0.42, 0.45]).lathe([[0.5, -5.05], [1.6, -4.85], [2.7, -4.2], [3.3, -3.3], [R, -2.5]], 40).lathe([[R, 2.5], [3.3, 3.3], [2.7, 4.2], [1.6, 4.85], [0.5, 5.05], [0.001, 5.05]], 40).lathe([[0.001, -5.05], [0.5, -5.05]], 24);
  k.use('metal', BRASS); for (const y of [-2.55, -0.85, 0.85, 2.55]) k.at(v3(0, y, 0), undefined, () => k.torus(R + 0.02, 0.13, 64, 8));
  for (const y of [-2.55, 2.55]) for (let i = 0; i < 36; i++) { const a = (i / 36) * P * 2; k.ball(v3(Math.sin(a) * (R + 0.13), y, Math.cos(a) * (R + 0.13)), v3(0.06, 0.06, 0.06), 6, 4); }
  // three decks with lit windows, people behind them
  let who = 1;
  for (let d = 0; d < 3; d++) {
    const y0 = -2.42 + d * 1.7, y1 = y0 + 1.44, n = 12;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * P * 2, a1 = ((i + 1) / n) * P * 2, m = 0.17;
      k.use('metal', [0.36, 0.38, 0.41]).lathe([[R, y0 - 0.02], [R, y1 + 0.02]], 2, a0 - m * 0.5, a0 + m * 0.5);
      k.use('paint', [0.42, 0.2, 0.08]).lathe([[R - 0.95, y0 + 0.02], [R - 0.95, y1 - 0.02]], 3, a0, a1); k.use('glow', [0.98, 0.62, 0.28]).lathe([[R - 0.93, y1 - 0.5], [R - 0.93, y1 - 0.12]], 2, a0 + 0.14, a1 - 0.14);
      k.use('glow', [1, 0.8, 0.5]).lathe([[R - 0.9, y1 - 0.02], [R - 0.35, y1 - 0.02]].reverse() as [number, number][], 2, a0 + 0.05, a1 - 0.05); k.use('paint', [0.3, 0.15, 0.08]).lathe([[R - 0.02, y0 + 0.01], [R - 0.95, y0 + 0.01]], 3, a0, a1);
      k.use('glass', [0.5, 0.36, 0.2]).lathe([[R - 0.04, y0 + 0.1], [R - 0.04, y1 - 0.06]], 3, a0 + m * 0.5, a1 - m * 0.5);
      k.use('metal', BRASS); for (const a of [a0 + m * 0.5, a1 - m * 0.5]) k.at(v3(), ry(a), () => k.box(v3(0, (y0 + y1) / 2, R), v3(0.035, (y1 - y0) / 2, 0.05), 0.015)); for (const y of [y0 + 0.06, y1 - 0.03]) k.lathe([[R + 0.02, y - 0.04], [R + 0.05, y], [R + 0.02, y + 0.04]], 3, a0 + m * 0.5, a1 - m * 0.5);
      const cnt = (i + d) % 3 === 0 ? 2 : 1; for (let q = 0; q < cnt; q++) { const a = a0 + (a1 - a0) * (cnt === 2 ? 0.32 + q * 0.36 : 0.5); k.at(v3(Math.sin(a) * (R - 0.45), y0 + 0.02, Math.cos(a) * (R - 0.45)), ry(a + P), () => person(k, who, [1, 2, 0, 1][who % 4]), v3(0.76, 0.76, 0.76)); who++; }
    }
  }
  // eye for the tow line, feet, the old plate and the door
  k.use('metal', BRASS).at(v3(0, 5.55, 0), rx(P / 2), () => k.torus(0.42, 0.14, 24, 10)); k.use('metal', GUN).cyl(v3(0, 4.95, 0), v3(0, 5.2, 0), 0.7, 0.35, 18);
  k.use('metal', GUN); for (let i = 0; i < 4; i++) k.at(v3(), ry((i / 4) * P * 2 + P / 4), () => { k.box(v3(0, -4.3, 2.7), v3(0.16, 0.85, 0.16), 0.04, rx(-0.3)); k.box(v3(0, -5.08, 2.95), v3(0.5, 0.09, 0.4), 0.05); });
  for (let i = 0; i < 4; i++) k.at(v3(), ry((i / 4) * P * 2 + P / 4), () => { k.use('metal', GUN).box(v3(0, 3.35, 3.3), v3(0.75, 0.42, 0.35), 0.08, rx(-0.55)); k.use('paint', ORANGE).box(v3(0, 3.42, 3.62), v3(0.55, 0.1, 0.06), 0.03, rx(-0.55)); });
  for (let i = 0; i < 8; i++) k.at(v3(), ry((i / 8) * P * 2), () => { k.use('metal', STEEL).box(v3(0, 3.75, 3.03), v3(0.09, 0.8, 0.1), 0.03, rx(-0.72)); k.box(v3(0, -3.75, 3.03), v3(0.09, 0.8, 0.1), 0.03, rx(0.72)); });
  // porch of the hatch, on the side of -X, with the light of the cellar behind it. The hatch itself is a model of its own
  k.use('metal', GUN).box(v3(-3.15, -2.62, 0), v3(0.75, 0.14, 1.25), 0.06); for (const s of [-1, 1]) k.box(v3(-3.15, -3.85, s * 1.18), v3(0.75, 1.3, 0.12), 0.05); k.box(v3(-3.15, -5.02, 0), v3(0.75, 0.1, 1.25), 0.04);
  k.use('metal', BRASS); for (const s of [-1, 1]) k.box(v3(-3.92, -3.85, s * 1.08), v3(0.05, 1.2, 0.07), 0.02); k.box(v3(-3.92, -2.7, 0), v3(0.05, 0.07, 1.14), 0.02); k.use('glow', [1, 0.66, 0.32]).box(v3(-2.62, -3.85, 0), v3(0.03, 1.16, 1.05), 0.01); k.use('glow', [1, 0.8, 0.5]).box(v3(-3.2, -2.79, 0), v3(0.45, 0.03, 0.5), 0.01);
  k.use('glow', [1, 0.5, 0.15]); for (let i = 0; i < 8; i++) { const a = ((i + 0.5) / 8) * P * 2; k.ball(v3(Math.sin(a) * 2.45, 4.4, Math.cos(a) * 2.45), v3(0.07, 0.07, 0.07), 8, 6); }
  return k;
}
/** Hatch of the vault. Origin in the hinge at the floor, the leaf reaches 2.25 m along +Y when shut, its outside looks to -X. Open, it is the gangway. */
function hatch(k = new Kit()) {
  k.use('metal', [0.4, 0.42, 0.45]).box(v3(0, 1.13, 0), v3(0.09, 1.13, 1.02), 0.05); k.use('metal', BRASS).cyl(v3(0, 0, -1.05), v3(0, 0, 1.05), 0.11, 0.11, 14); k.at(v3(-0.13, 1.25, 0), rz(P / 2), () => k.torus(0.42, 0.05, 28, 8)); for (let i = 0; i < 3; i++) k.at(v3(-0.13, 1.25, 0), rx((i * P) / 3), () => k.box(v3(), v3(0.03, 0.4, 0.035), 0.01));
  k.use('paint', [0.45, 0.07, 0.06]).box(v3(0.1, 1.13, 0), v3(0.015, 1.08, 0.62), 0.005); k.use('metal', BRASS); for (let i = 0; i < 7; i++) k.box(v3(0.115, 0.25 + i * 0.3, 0), v3(0.012, 0.02, 0.62), 0.005); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) k.ball(v3(-0.1, 0.22 + i * 0.45, s * 0.92), v3(0.04, 0.04, 0.04), 6, 4); return k;
}
/** The same hatch for the last sequence: hinge in the origin, the leaf along -Z, carpet side up. */
function gangway() { const k = new Kit(); k.push(v3(), rx(-P / 2).mul(ry(-P / 2))); hatch(k); k.pop(); return k; }
/** Tap in the head of a barrel, spout along -Z. */
function tap() {
  const k = new Kit(); k.use('metal', BRASS).at(v3(0, 0, 0.7), rx(-P / 2), () => k.lathe([[0.5, 0], [0.5, 0.12], [0.22, 0.2], [0.18, 0.9]], 20)); k.cyl(v3(0, 0, -0.2), v3(0, -0.55, -0.35), 0.17, 0.13, 14); k.ball(v3(0, 0, -0.2), v3(0.2, 0.2, 0.2), 12, 8); k.cyl(v3(0, 0.15, -0.15), v3(0, 0.55, -0.15), 0.07, 0.07, 10); k.box(v3(0, 0.6, -0.15), v3(0.45, 0.07, 0.09), 0.04); return k;
}
/** A game of chess that two porters have not finished. */
function chess() {
  const k = new Kit(); for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) k.use('paint', (x + z) % 2 ? [0.16, 0.08, 0.04] : [0.8, 0.7, 0.52]).box(v3((x - 3.5) * 0.056, 0.012, (z - 3.5) * 0.056), v3(0.028, 0.012, 0.028), 0.001);
  k.use('paint', [0.3, 0.16, 0.08]).box(v3(0, 0.006, 0), v3(0.25, 0.006, 0.25), 0.004); const r = dice(97);
  for (let i = 0; i < 19; i++) { const x = Math.floor(r() * 8), z = Math.floor(r() * 8), h = 0.05 + r() * 0.05; k.use('paint', i % 2 ? [0.9, 0.86, 0.76] : [0.09, 0.05, 0.04]).at(v3((x - 3.5) * 0.056, 0.024, (z - 3.5) * 0.056), undefined, () => k.lathe([[0.019, 0], [0.017, 0.012], [0.008, 0.03], [0.007, h * 0.7], [0.013, h * 0.8], [0.01, h], [0.001, h + 0.006]], 9)); } return k;
}
/** Get-well card, a hand high, standing open. */
function card() {
  const k = new Kit(); for (const s of [-1, 1]) k.at(v3(s * 0.052, 0.13, 0), ry(s * 0.5), () => { k.use('paint', [0.94, 0.9, 0.8]).box(v3(), v3(0.095, 0.13, 0.002), 0.001); });
  k.at(v3(0.052, 0.13, 0), ry(0.5), () => { k.use('paint', [0.78, 0.13, 0.1]); for (const s of [-1, 1]) k.ball(v3(s * 0.018, 0.035, 0.004), v3(0.026, 0.026, 0.003), 12, 6); k.at(v3(0, 0.012, 0.004), rz(P / 4), () => k.box(v3(), v3(0.026, 0.026, 0.002), 0.001)); k.use('paint', [0.2, 0.16, 0.3]); for (let i = 0; i < 3; i++) k.box(v3(0, -0.045 - i * 0.022, 0.004), v3(0.05 - i * 0.01, 0.003, 0.001), 0.001); }); return k;
}
/** The lit windows of the drowned hotel, seen from the dome through 190 m of shaft. */
function hotelglow() { const k = new Kit(); for (let q = 0; q < 5; q++) { const r = 11 - q * 2.1; k.use('glow', [1 - q * 0.1, 0.66 - q * 0.05, 0.3]); for (let i = 0; i < 16; i++) k.at(v3(0, -q * 3.4, 0), ry((i / 16) * P * 2), () => k.box(v3(0, 0, r), v3(r * 0.13, 0.05, 0.32), 0.02)); } return k; }
/** Head of one of the four arms, holds the vault. Origin at the pivot, reaches 3 m along -Z. */
function jaw() {
  const k = new Kit(); k.use('metal', GUN).box(v3(0, 0, -0.9), v3(0.55, 0.6, 1.1), 0.1); k.use('metal', BRASS).cyl(v3(-0.8, 0, 0), v3(0.8, 0, 0), 0.42, 0.42, 18);
  for (const s of [-1, 1]) { k.use('metal', STEEL).box(v3(s * 0.75, 0, -2.2), v3(0.22, 0.45, 1.3), 0.08, ry(s * 0.16)); k.use('paint', RED).box(v3(s * 0.62, 0, -3.35), v3(0.3, 0.55, 0.16), 0.06); }
  k.use('glow', [1, 0.12, 0.05]).box(v3(0, 0.66, -0.9), v3(0.3, 0.07, 0.6), 0.03); return k;
}
/** Lever of a clamp, 2.6 m long, points along +Y. The ring at its end is for the tow line. */
function lever() {
  const k = new Kit(); k.use('metal', GUN).cyl(v3(-0.5, 0, 0), v3(0.5, 0, 0), 0.38, 0.38, 18); k.use('paint', RED).box(v3(0, 1, 0), v3(0.16, 0.95, 0.12), 0.05); k.use('metal', BRASS).at(v3(0, 2.35, 0), rx(P / 2), () => k.torus(0.42, 0.1, 24, 8));
  k.use('glow', [1, 0.72, 0.2]).at(v3(0, 2.35, 0), rx(P / 2), () => k.torus(0.3, 0.035, 20, 6)); return k;
}
/** Housing of a lever with an arrow that shows where to pull (+Y). */
function mount() {
  const k = new Kit(); k.use('metal', GUN).box(v3(0, -0.45, 0), v3(1, 0.45, 0.8), 0.1); k.use('paint', [0.9, 0.62, 0.1]); for (let i = -3; i <= 3; i++) k.box(v3(i * 0.28, -0.45, -0.8), v3(0.07, 0.36, 0.02), 0.01, rz(0.5));
  for (const s of [-1, 1]) k.use('metal', BRASS).box(v3(s * 0.72, 0.1, 0), v3(0.12, 0.5, 0.35), 0.05); return k;
}
/** Arrow of light in the air, tip along +Y. */
function arrow() { const k = new Kit(); k.use('glow', [0.35, 0.95, 1]).plate([[-0.16, 0], [0.16, 0], [0.16, 1.3], [0.5, 1.3], [0, 2.1], [-0.5, 1.3], [-0.16, 1.3]], 0.03); return k; }
/** The unreasonably large bell. */
export function bell() {
  const k = new Kit(); k.use('metal', [0.95, 0.72, 0.32]).lathe([[1.35, 0], [1.35, 0.15], [1.2, 0.3], [1.05, 0.8], [0.65, 1.2], [0.2, 1.35], [0.2, 1.6], [0.001, 1.62]], 44); k.at(v3(0, 0.16, 0), undefined, () => k.torus(1.33, 0.05, 44, 8)); k.use('glow', [1, 0.62, 0.24]).at(v3(0, 0.05, 0), undefined, () => k.torus(1.42, 0.035, 44, 6)); return k;
}
/** The hotel's loudspeaker above the staff door: a brass funnel behind bars, with bulbs around it. Looks along +Z. */
function voicebox() {
  const k = new Kit(); k.at(v3(), rx(P / 2), () => { k.use('metal', BRASS).lathe([[1.28, 0], [1.28, 0.16], [1.18, 0.26], [0.92, 0.26], [0.86, 0.18], [0.5, 0.06], [0.16, 0.03]], 48); k.use('metal', GUN).ball(v3(0, 0.05, 0), v3(0.17, 0.12, 0.17), 14, 8); k.use('metal', BRASS); for (const r of [0.3, 0.52, 0.74]) k.at(v3(0, 0.24, 0), undefined, () => k.torus(r, 0.022, 40, 6)); });
  for (let i = 0; i < 3; i++) k.at(v3(0, 0, 0.24), rz((i * P) / 3), () => k.box(v3(), v3(0.88, 0.022, 0.016), 0.008));
  k.use('glow', [1, 0.66, 0.28]); for (let i = 0; i < 20; i++) { const a = (i / 20) * P * 2; k.ball(v3(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0.28), v3(0.065, 0.065, 0.05), 8, 6); } return k;
}
/** Intercom with a brass funnel and a light. */
function phone() {
  const k = new Kit(); k.use('metal', GUN).cyl(v3(0, -1.2, 0), v3(0, 0.1, 0), 0.11, 0.09, 12); k.use('paint', [0.36, 0.12, 0.06]).box(v3(0, 0.45, 0), v3(0.36, 0.48, 0.16), 0.06); k.use('metal', BRASS).at(v3(0, 0.58, -0.16), rx(-P / 2), () => k.lathe([[0.06, 0], [0.08, 0.08], [0.24, 0.24]], 20));
  k.use('glow', [0.4, 1, 0.6]).ball(v3(0.2, 0.2, -0.17), v3(0.05, 0.05, 0.03), 8, 6); k.use('metal', BRASS); for (let i = 0; i < 4; i++) k.box(v3(-0.06, 0.12 + i * 0.05, -0.17), v3(0.14, 0.012, 0.01), 0.004); return k;
}
/** One piece of the tow line, 1 m along Y. */
function link() { const k = new Kit(); k.use('metal', [0.62, 0.6, 0.55]).cyl(v3(0, -0.5, 0), v3(0, 0.5, 0), 0.075, 0.075, 8, false); k.use('paint', ORANGE).cyl(v3(0, -0.06, 0), v3(0, 0.06, 0), 0.1, 0.1, 8); return k; }
/** What falls down a lift shaft when nobody has looked after it for eleven years. */
function block(n: number) {
  const k = new Kit(), r = dice(31 + n * 17);
  if (n === 0) { k.use('metal', GUN).box(v3(), v3(1.5, 0.35, 1.1), 0.08); k.use('metal', STEEL); for (let i = 0; i < 6; i++) k.box(v3(-1.25 + i * 0.5, 0.45, 0), v3(0.06, 0.12, 1), 0.02); k.use('paint', [0.9, 0.62, 0.1]).box(v3(0, 0, 1.12), v3(1.4, 0.12, 0.02), 0.01); }
  else if (n === 1) { k.use('paint', [0.4, 0.38, 0.36]); for (let i = 0; i < 5; i++) k.box(v3(r() - 0.5, r() - 0.5, r() - 0.5), v3(0.5 + r() * 0.5, 0.4 + r() * 0.4, 0.5 + r() * 0.5), 0.12, rx(r() * 3).mul(ry(r() * 3))); }
  else { k.use('paint', [0.36, 0.2, 0.1]).box(v3(), v3(1.1, 1, 0.8), 0.06); k.use('metal', BRASS); for (const s of [-1, 1]) k.box(v3(s * 0.7, 0, 0), v3(0.1, 1.03, 0.83), 0.03); k.use('glow', [1, 0.7, 0.3]).box(v3(0, 0.2, -0.82), v3(0.3, 0.16, 0.02), 0.01); }
  return k;
}
/** Warning light that shows where something is about to fall. */
function mark() { const k = new Kit(); k.use('glow', [1, 0.16, 0.05]).torus(2.6, 0.06, 40, 6); k.torus(1.9, 0.04, 36, 6); for (let i = 0; i < 4; i++) k.at(v3(), ry((i * P) / 2), () => k.box(v3(0, 0, 2.6), v3(0.06, 0.05, 0.5), 0.02)); return k; }
/** Lump of ice about 1 m in radius: a cloudy core and crystals that grow out of it. */
function ice(n: number) {
  const k = new Kit(), r = dice(77 + n * 31), N = 30, M = 18, wave = Array.from({ length: 9 }, () => ({ d: v3(r() - 0.5, r() - 0.5, r() - 0.5).norm(), f: 2 + r() * 5, o: r() * 6.3 })); k.uvs = 0.3;
  // the lump: broad steps with sharp edges in between, like ice that broke and froze again
  const at = (a: number, e: number) => { const d = v3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); let q = 0; for (const w of wave) q += Math.abs(Math.sin(d.dot(w.d) * w.f + w.o)); q = Math.round((q / 9) * 9) / 9 * 0.75 + (q / 9) * 0.25; return d.mul(0.36 + q * 0.66); };
  const g: V3[][] = []; for (let y = 0; y <= M; y++) { g.push([]); for (let x = 0; x < N; x++) g[y].push(at((x / N) * P * 2, (y / M - 0.5) * P)); }
  const tone = (p: V3) => { const l = Math.min(1, Math.max(0, (p.len() - 0.68) / 0.2)); k.use('ice', [0.08 + l * 0.86, 0.27 + l * 0.7, 0.38 + l * 0.6]); };
  for (let y = 0; y < M; y++) for (let x = 0; x < N; x++) { const a = g[y][x], b = g[y][(x + 1) % N], c = g[y + 1][(x + 1) % N], d = g[y + 1][x]; tone(a); if (y < M - 1) k.tri(a, d, c); if (y > 0) k.tri(a, c, b); }
  for (let i = 0; i < 46; i++) { // crystals: six-sided, cut off at a slant
    const u = 1 - (2 * (i + 0.5)) / 46, a = i * 2.39996 + r(), q = Math.sqrt(1 - u * u), d = v3(q * Math.cos(a) + (r() - 0.5) * 0.5, u + (r() - 0.5) * 0.5, q * Math.sin(a) + (r() - 0.5) * 0.5).norm(), L = 0.42 + r() * r() * 0.62, w = 0.045 + r() * 0.07, clear = i % 5 === 0, l = 0.62 + r() * 0.36;
    k.use(clear ? 'glass' : 'ice', clear ? [0.7, 0.9, 1] : [l * 0.94, l * 0.99, l]); k.at(d.clone().mul(0.4), Quat.look(d).mul(rx(-P / 2)).mul(ry(r() * 3)), () => k.lathe([[w * 0.8, 0], [w, L * 0.55], [w * 0.86, L * 0.86], [w * 0.2, L], [0.001, L * 1.01]], 6, 0, P * 2, false));
  }
  return k;
}
/** Ball of branches and leaves about 1 m in radius. */
function bush(n: number) {
  const k = new Kit(), r = dice(5 + n * 41);
  k.use('paint', [0.25, 0.15, 0.07]); for (let i = 0; i < 6; i++) { const a = r() * P * 2, e = (r() - 0.5) * 2.4; k.cyl(v3(-Math.cos(a) * 0.9, -e * 0.4, -Math.sin(a) * 0.9), v3(Math.cos(a) * 0.9, e * 0.4, Math.sin(a) * 0.9), 0.05, 0.035, 6); }
  // leaves: pointed, folded along the middle, lighter towards the outside
  for (let i = 0; i < 520; i++) {
    const u = r() * 2 - 1, a = r() * P * 2, q = Math.sqrt(1 - u * u), d = v3(q * Math.cos(a), u, q * Math.sin(a)), R = 0.5 + Math.sqrt(r()) * 0.46, l = 0.8 + (R - 0.5) * 2.2, y = r();
    k.use('hide', [(0.1 + y * 0.16) * l, (0.36 + r() * 0.2) * l, (0.06 + y * 0.05) * l]); k.at(d.clone().mul(R), Quat.look(d).mul(rz(r() * 6)).mul(rx(-0.5 + r() * 0.7)), () => {
      const L = 0.2 + r() * 0.12, w = L * 0.24, f = w * 0.55, A = v3(0, 0, 0), T = v3(0, L, 0.03), m = [v3(-w, L * 0.32, -f), v3(-w * 0.72, L * 0.68, -f * 0.7), v3(w, L * 0.32, -f), v3(w * 0.72, L * 0.68, -f * 0.7)];
      for (const [x, y, z] of [[A, m[0], m[1]], [A, m[1], T], [A, m[3], m[2]], [A, T, m[3]]]) { k.tri(x, y, z); k.tri(x, z, y); }
    });
  }
  for (let i = 0; i < 9; i++) { const u = r() * 2 - 1, a = r() * P * 2, q = Math.sqrt(1 - u * u), d = v3(q * Math.cos(a), u, q * Math.sin(a)); k.use('enamel', i % 3 ? [1, 0.5, 0.08] : [0.98, 0.96, 0.9]); k.ball(d.mul(0.9), i % 3 ? v3(0.055, 0.055, 0.055) : v3(0.035, 0.035, 0.035), 10, 7); }
  void GREEN; return k;
}
/** Water shooting out of a burst wall, 1 m long along -Z, gets wider. */
function jet() { const k = new Kit(); k.at(v3(), rx(-P / 2), () => { k.use('paint', [0.75, 0.9, 0.97]).lathe([[0.03, 0], [0.05, 0.4], [0.1, 1]], 9); k.use('glass', [0.6, 0.85, 0.95]).lathe([[0.06, 0], [0.11, 0.45], [0.2, 1]], 11); }); return k; }
/** The desk of the coffee machine that Biscuit lives in, seen through the door of the vault. */
function hoop() { const k = new Kit(); k.use('glow', [1, 0.8, 0.45]).torus(5.2, 0.07, 64, 6); k.torus(4.4, 0.04, 56, 6); return k; }
function manager1() { return manager(true); }

/** Own objects of chapter 8, drawn by name: things use them with `model: 'name'`. */
export const models: Record<string, () => Kit> = {
  vault, hatch: () => hatch(), gangway, tap, chess, card, hotelglow, jaw, lever, mount, arrow, deskbell: bell, voicebox, phone, link, mark, jet, hoop,
  block0: () => block(0), block1: () => block(1), block2: () => block(2), ice0: () => ice(0), ice1: () => ice(1), bush0: () => bush(0), bush1: () => bush(1),
  porter: () => porter(), porterOk: () => calm(porter()), trunk, gardener: () => gardener(), gardenerOk: () => calm(gardener()), hop, hopOk: () => calm(hop()), guard: () => lifeguard(), guardOk: () => calm(lifeguard()),
  oldmanager: manager1, gloveL: () => glove(-1), gloveR: () => glove(1),
  ...Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['guest' + i, () => person(new Kit(), i + 60, i % 3)])),
};
void WHITE; void DARK; void WARM;
