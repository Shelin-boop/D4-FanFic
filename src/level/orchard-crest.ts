import { Quat, V3, add, scale, sub, v3 } from '../core/math';

/**
 * The floating hedge: the hotel crest, a bell in a wreath, cut into pieces that hang at different distances from one spot.
 * Drawn in a flat unit frame (radius of the wreath = 1), seen from the eye point every piece covers exactly its part of the picture.
 */
export interface Picture { eye: V3; F: V3; q: Quat; K: number; R: V3; U: V3 }
const picture = (eye: V3, at: V3, K: number): Picture => { const F = sub(at, eye).norm(), q = Quat.look(F); return { eye, F, q, K, R: q.right(), U: q.up() }; };
export const CREST = picture(v3(40.5, -9.2, -177.6), v3(38, -0.4, -224), 0.3);
/** The second one, in the nursery: a shirt on a hanger, for the door of the Laundry. */
export const SHIRT = picture(v3(49.5, -8.6, -243), v3(38, -4, -300), 0.23);

/** where the pieces go afterwards: around the door of the nursery */
export const GATE = { c: v3(38, -6.9, -224.6), r: 8.3 };
/** the shirt hangs on the brass rail in front of the Laundry door */
export const RAIL = { c: v3(38, -4.85, -295.2), y: 0, s: 5 };

type Pt = [number, number];
/** Convex parts of one piece, and how far away it hangs. */
interface Part { polys: Pt[][]; d: number }
const at = (r: number, a: number): Pt => [Math.sin(a) * r, Math.cos(a) * r];
const arc = (a0: number, a1: number, r0 = 0.82, r1 = 1): Pt[][] => { const n = 4, o: Pt[][] = []; for (let i = 0; i < n; i++) { const A = a0 + ((a1 - a0) * i) / n, B = a0 + ((a1 - a0) * (i + 1)) / n; o.push([at(r0, A), at(r0, B), at(r1, B), at(r1, A)]); } return o; };
/** half width of the bell by height */
const bell: Pt[] = [[0.6, -0.42], [0.58, -0.33], [0.43, -0.2], [0.36, 0], [0.33, 0.2], [0.27, 0.36], [0.14, 0.47]];
const slice = (i0: number, i1: number, s: number): Pt[][] => { const o: Pt[][] = []; for (let i = i0; i < i1; i++) { const [w0, y0] = bell[i], [w1, y1] = bell[i + 1]; o.push([[0, y0], [s * w0, y0], [s * w1, y1], [0, y1]]); } return o; };
const T = Math.PI * 2, parts: Part[] = [
  ...[19, 27, 13.5, 24, 16, 30, 21.5].map((d, i) => ({ polys: arc((i / 7) * T + 0.03, ((i + 1) / 7) * T - 0.03), d })),
  { polys: slice(0, 2, -1), d: 25.5 }, { polys: slice(0, 2, 1), d: 14.5 }, { polys: slice(2, 5, -1), d: 17.5 }, { polys: slice(2, 5, 1), d: 28 },
  { polys: [...slice(5, 6, -1), ...slice(5, 6, 1), [[-0.07, 0.47], [0.07, 0.47], [0.07, 0.62], [-0.07, 0.62]]], d: 22 },
  { polys: [Array.from({ length: 10 }, (_, i) => { const p = at(0.12, -(i / 10) * T); return [p[0], p[1] - 0.55] as Pt; })], d: 27 },
];

const L = (g: Pt[]): Pt[] => g.map(([x, y]) => [-x, y]);
const chest: Pt[] = [[0, -0.02], [0.47, -0.02], [0.54, 0.42], [0.18, 0.58], [0, 0.4]], skirt: Pt[] = [[0, -0.85], [0.52, -0.85], [0.47, -0.04], [0, -0.04]], sleeve: Pt[] = [[0.52, 0.02], [0.76, -0.24], [1.04, 0.04], [0.56, 0.41]];
const hook = (a: number): Pt => [Math.sin(a) * 0.1, 0.84 + Math.cos(a) * 0.1], hook2 = (a: number): Pt => [Math.sin(a) * 0.14, 0.84 + Math.cos(a) * 0.14];
/** gold are the collar, the pocket and the hook */
export const SHIRT_GOLD = 6;
const shirt: Part[] = [
  { polys: [chest], d: 27 }, { polys: [L(chest)], d: 14 }, { polys: [skirt], d: 17.5 }, { polys: [L(skirt)], d: 31 }, { polys: [sleeve], d: 11.5 }, { polys: [L(sleeve)], d: 22 },
  { polys: [[[0, 0.36], [0.2, 0.46], [0.17, 0.62], [0, 0.56]], [[0, 0.36], [0, 0.56], [-0.17, 0.62], [-0.2, 0.46]], [[-0.035, -0.8], [0.035, -0.8], [0.035, 0.36], [-0.035, 0.36]]], d: 19.5 },
  { polys: [[[0.12, 0.02], [0.34, 0.02], [0.34, 0.26], [0.12, 0.26]]], d: 9.5 },
  { polys: [[[-0.025, 0.58], [0.025, 0.58], [0.025, 0.74], [-0.025, 0.74]], ...Array.from({ length: 6 }, (_, i): Pt[] => { const a = Math.PI - i * 0.75, e = a - 0.75; return [hook(a), hook2(a), hook2(e), hook(e)]; })], d: 25 },
];

/** number of the clapper among the pieces of the bell */
export const CLAPPER = 12;
export interface CrestPiece { i: number; u: number; v: number; d: number; r: number; s: number; p: V3; q: Quat; polys: Pt[][] }
/** Where a piece has to be so that it fits the picture seen from `from`. */
export const pieceAt = (P: Picture, from: V3, u: number, v: number, d: number) => add(from, scale(P.F, d)).addS(P.R, u * P.K * d).addS(P.U, v * P.K * d);
export const crestAt = (from: V3, u: number, v: number, d: number) => pieceAt(CREST, from, u, v, d);
const cut = (P: Picture, l: Part[]): CrestPiece[] => l.map((a, i) => {
  let x0 = 9, y0 = 9, x1 = -9, y1 = -9; for (const g of a.polys) for (const [x, y] of g) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  const u = (x0 + x1) / 2, v = (y0 + y1) / 2; let r = 0; const polys = a.polys.map((g) => { const o = g.map(([x, y]): Pt => { r = Math.max(r, Math.hypot(x - u, y - v)); return [x - u, y - v]; }), area = o.reduce((s, p, k) => { const n = o[(k + 1) % o.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0); return area < 0 ? o.reverse() : o; });
  return { i, u, v, d: a.d, r: r * P.K * a.d, s: P.K * a.d, p: pieceAt(P, P.eye, u, v, a.d), q: P.q.clone(), polys };
});
let list: CrestPiece[] | null = null, list2: CrestPiece[] | null = null;
export const crestPieces = () => (list ??= cut(CREST, parts));
export const shirtPieces = () => (list2 ??= cut(SHIRT, shirt));
