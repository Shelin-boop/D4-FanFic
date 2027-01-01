import { Quat, Rng, V3, v3 } from '../core/math';
import { Kit, type Rgb } from '../render/kit';
import type { Thing, World } from '../sim/world';
import { END } from './laundry-route';
import type { RGB, ThingDef } from './types';

// Dispatch, the last room of chapter 3: clean washing waits in pigeonholes along both long walls, and a line under the ceiling brings more.
const TAU = Math.PI * 2, add = (a: V3, b: V3) => a.clone().add(b);
const WOOD: Rgb = [0.4, 0.2, 0.085], EDGE: Rgb = [0.56, 0.3, 0.13], BACK: Rgb = [0.22, 0.105, 0.05], BRASS: Rgb = [0.86, 0.66, 0.34], STEEL: Rgb = [0.5, 0.52, 0.55], COPPER: Rgb = [0.86, 0.47, 0.28];
const PAPER: Rgb = [0.5, 0.33, 0.17], STRING: Rgb = [0.9, 0.84, 0.7], CLOTHS: Rgb[] = [[0.95, 0.94, 0.9], [0.95, 0.94, 0.9], [0.9, 0.82, 0.66], [0.72, 0.17, 0.11], [0.12, 0.42, 0.44], [0.93, 0.62, 0.16], [0.82, 0.42, 0.4], [0.42, 0.68, 0.58]];
const COLS = 8, ROWS = 10, CW = 1.46, CH = 1.48, D = 1.5, W = COLS * CW, H = ROWS * CH;

/** What lies in one hole. x is the middle, y the board it lies on, f the front edge. */
function fill(k: Kit, r: Rng, x: number, y: number, f: number) {
  const what = r.next(), turn = Quat.axis(0, 1, 0, r.range(-0.09, 0.09)), dark = (c: Rgb, q: number): Rgb => [c[0] * q, c[1] * q, c[2] * q];
  if (what < 0.1) return;
  k.at(v3(x + r.range(-0.04, 0.04), y, f - 0.78), turn, () => {
    if (what < 0.52) { // folded towels
      const n = 3 + r.int(4), c = CLOTHS[r.int(CLOTHS.length)], e = r.next() < 0.4 ? CLOTHS[r.int(CLOTHS.length)] : c; let h = 0;
      for (let i = 0; i < n; i++) { const t = r.range(0.075, 0.11), a = i % 2 ? e : c; k.use('cloth', dark(a, r.range(0.9, 1))).box(v3(r.range(-0.03, 0.03), h + t, r.range(-0.04, 0.04)), v3(0.52 + r.range(-0.03, 0.03), t, 0.56), 0.065); h += t * 2; }
    } else if (what < 0.78) { // a parcel in brown paper with string and a label
      const w = r.range(0.36, 0.56), h = r.range(0.24, 0.52), z = 0.55, c = dark(PAPER, r.range(0.85, 1.25)); k.use('hide', c).box(v3(0, h, 0), v3(w, h, z), 0.035);
      k.use('cloth', STRING).box(v3(w * 0.1, h, 0), v3(0.016, h + 0.012, z + 0.012), 0).box(v3(0, h * 1.1, 0), v3(w + 0.012, 0.016, z + 0.012), 0).ball(v3(w * 0.1, h * 1.1, z + 0.02), v3(0.05, 0.04, 0.03), 7, 4); k.box(v3(-w * 0.45, h * 0.55, z + 0.004), v3(w * 0.3, h * 0.2, 0.006), 0);
      if (h < 0.34 && r.next() < 0.6) k.use('hide', dark(PAPER, 1.3)).box(v3(0.05, h * 2 + 0.17, 0), v3(w * 0.75, 0.17, z * 0.8), 0.03).use('cloth', CLOTHS[3]).box(v3(0.05, h * 2 + 0.17, 0), v3(0.05, 0.182, z * 0.8 + 0.012), 0);
    } else if (what < 0.94) { // rolled towels, three below, two on top
      const c = CLOTHS[r.int(CLOTHS.length)], e = CLOTHS[r.int(CLOTHS.length)], R = 0.2; for (const [a, b] of [[-0.41, 0], [0, 0], [0.41, 0], [-0.2, 1], [0.2, 1]]) { const p = v3(a, R + b * 0.35, 0); k.use('cloth', b ? e : c).cyl(add(p, v3(0, 0, -0.5)), add(p, v3(0, 0, 0.56)), R, R, 12); k.use('cloth', dark(b ? e : c, 0.6)).cyl(add(p, v3(0, 0, 0.5)), add(p, v3(0, 0, 0.565)), R * 0.5, R * 0.5, 8); }
    } else { const c = CLOTHS[3 + r.int(4)]; k.use('hide', c).cyl(v3(), v3(0, 0.5, 0), 0.44, 0.44, 20).use('hide', dark(c, 0.8)).cyl(v3(0, 0.46, 0), v3(0, 0.62, 0), 0.47, 0.47, 20).use('cloth', STRING).box(v3(0, 0.31, 0), v3(0.03, 0.32, 0.474), 0); } // a hat box
  });
}
const holes = (seed: number) => () => {
  const k = new Kit(), r = new Rng(seed * 97 + 11); k.uvs = 0.3; k.dark = 0.55; const x0 = -W / 2, y0 = -H / 2, f = D / 2;
  k.use('hide', BACK).box(v3(0, 0, -f + 0.04), v3(W / 2, H / 2, 0.04), 0); k.use('hide', WOOD);
  for (let i = 0; i <= COLS; i++) k.box(v3(x0 + i * CW, 0, 0), v3(i % COLS ? 0.035 : 0.07, H / 2, f - 0.01), 0); for (let j = 0; j <= ROWS; j++) k.box(v3(0, y0 + j * CH, 0), v3(W / 2, 0.04, f - 0.02), 0);
  k.use('hide', EDGE); for (let i = 0; i <= COLS; i++) k.box(v3(x0 + i * CW, 0, f), v3(i % COLS ? 0.05 : 0.11, H / 2, 0.02), 0); for (let j = 0; j <= ROWS; j++) k.box(v3(0, y0 + j * CH, f), v3(W / 2, 0.055, 0.025), 0);
  k.box(v3(0, H / 2 + 0.16, 0.06), v3(W / 2 + 0.1, 0.16, f + 0.1), 0.06).box(v3(0, H / 2 + 0.4, 0.12), v3(W / 2 + 0.18, 0.09, f + 0.18), 0.05).box(v3(0, -H / 2 - 0.14, 0.03), v3(W / 2 + 0.08, 0.14, f + 0.06), 0.05);
  k.use('metal', COPPER); for (const s of [-0.42, -0.14, 0.14, 0.42]) { k.box(v3(s * W, -H / 2 - 0.75, -f + 0.1), v3(0.09, 0.55, 0.1), 0.03).cyl(v3(s * W, -H / 2 - 1.2, -f + 0.16), v3(s * W, -H / 2 - 0.3, f - 0.2), 0.07, 0.07, 8); }
  for (let j = 0; j < ROWS; j++) for (let i = 0; i < COLS; i++) { const x = x0 + (i + 0.5) * CW, y = y0 + j * CH; k.use('metal', BRASS).box(v3(x, y, f + 0.035), v3(0.2, 0.05, 0.014), 0.008); fill(k, r, x, y + 0.04, f); }
  return k;
};

/** The line under the ceiling: a rectangle with round corners. u in meters, goes round and round. */
const C = v3(END.x - 26, 13.6, END.z), LX = 15, LZ = 10.4, R = 5, LEN = 4 * LX + 4 * LZ + TAU * R;
export function hangAt(u: number) {
  u = ((u % LEN) + LEN) % LEN; const q = (Math.PI / 2) * R, legs: [number, number, number, number, number][] = [[-LX, LZ + R, 1, 0, 2 * LX], [LX + R, LZ, 0, -1, 2 * LZ], [LX, -LZ - R, -1, 0, 2 * LX], [-LX - R, -LZ, 0, 1, 2 * LZ]];
  for (const [x, z, dx, dz, l] of legs) {
    if (u < l) return { p: v3(C.x + x + dx * u, C.y, C.z + z + dz * u), t: v3(dx, 0, dz) }; u -= l;
    if (u < q) { const a = u / R, nx = dz, nz = -dx, ex = x + dx * l, ez = z + dz * l, s = Math.sin(a), c = Math.cos(a); return { p: v3(C.x + ex + nx * R * (1 - c) + dx * R * s, C.y, C.z + ez + nz * R * (1 - c) + dz * R * s), t: v3(dx * c + nx * s, 0, dz * c + nz * s) }; } u -= q;
  }
  return { p: C.clone(), t: v3(1, 0, 0) };
}
const track = () => {
  const k = new Kit(), n = 96; k.uvs = 0.3; const at = (i: number) => hangAt((i / n) * LEN).p.sub(C);
  for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1); k.use('metal', STEEL).cyl(a, b, 0.1, 0.1, 8, false); k.use('metal', COPPER).cyl(add(a, v3(0, 0.5, 0)), add(b, v3(0, 0.5, 0)), 0.07, 0.07, 6, false); if (i % 3 === 0) k.use('metal', STEEL).cyl(a, add(a, v3(0, 0.5, 0)), 0.045, 0.045, 6, false); if (i % 12 === 0) { k.cyl(add(a, v3(0, 0.5, 0)), add(a, v3(0, 8.4, 0)), 0.05, 0.05, 6, false); k.ball(add(a, v3(0, 0.5, 0)), v3(0.16, 0.16, 0.16), 10, 6); } }
  return k;
};
export const dispatchModels: Record<string, () => Kit> = { holes0: holes(1), holes1: holes(2), holes2: holes(3), hangtrack: track };

const MANY = 40, TINTS: RGB[] = [[1.1, 1.1, 1.1], [1.1, 0.72, 0.66], [1.1, 1.1, 1.1], [0.72, 1.02, 0.9], [1.1, 0.95, 0.62], [0.72, 0.88, 1.1]];
export function dispatchThings(thing: (id: string, p: V3, shape: ThingDef['shape'], model: string | undefined, o?: Partial<ThingDef>) => void, robe: string | undefined) {
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) thing(`holes${s < 0 ? 0 : 1}${i}`, v3(END.x - 7.6 - i * 11.92, -2.4, END.z + s * (22 - D / 2)), { h: v3(W / 2, H / 2 + 0.3, D / 2) }, 'holes' + ((i + (s > 0 ? 1 : 0)) % 3), { solid: true, q: Quat.axis(0, 1, 0, s > 0 ? Math.PI : 0), tint: [1.9, 1.85, 1.75] });
  thing('hangtrack', C.clone(), { r: 1 }, 'hangtrack'); for (let i = 0; i < MANY; i++) thing('hang' + i, hangAt((i / MANY) * LEN).p, { r: 0.9 }, i % 5 ? robe : 'sack' + ((i / 5) % 3), { scale: i % 5 ? 2.7 : 1.05, tint: i % 5 ? TINTS[(i * 7) % TINTS.length] : undefined });
}
/** t: seconds. The line runs at a walking pace. */
export function dispatchStep(w: World, t: number) {
  for (let i = 0; i < MANY; i++) { const o = w.thing('hang' + i), a = hangAt(t * 1.4 + (i / MANY) * LEN), sack = i % 5 === 0; o.p.copy(a.p); o.p.y -= sack ? 1.95 : 0.34; o.q = Quat.look(a.t).mul(Quat.axis(0, 0, 1, 0.045 * Math.sin(t * 1.5 + i * 1.7))).mul(Quat.axis(1, 0, 0, 0.05 * Math.sin(t * 1.9 + i) + (o.data.sw ?? 0) * 0.7 * Math.sin((t - (o.data.at ?? 0)) * 5))); if (o.data.sw) o.data.sw = Math.max(0, 1 - (t - o.data.at) / 3.5); }
}
/** A shot into the pigeonholes knocks something out, one on the line makes the robe or the sack swing. */
export function dispatchHit(w: World, o: Thing, at: V3, t: number) {
  if (o.id.startsWith('hang')) { o.data.at = t; o.data.sw = 1; return; }
  if (t - (o.data.at ?? -9) < 0.12) return; o.data.at = t; const r = w.rng, d = o.q.rot(v3(r.range(-0.35, 0.35), 0, 1)).norm(), m = (['towels', 'towelRolls', 'towelsB', 'hatbox', 'towelsC'] as const)[r.int(5)];
  w.props.gadgets.toss(m, at.clone().addS(d, 0.9), d, r.range(2, 4.5), r.range(0.5, 2), m === 'hatbox' ? 2.3 : 2.1);
}
