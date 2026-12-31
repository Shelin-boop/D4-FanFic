import { Quat, V3, add, scale, sub, v3 } from '../core/math';

/**
 * The floating hedge: the hotel crest, a bell in a wreath, cut into pieces that hang at different distances from one spot.
 * Drawn in a flat unit frame (radius of the wreath = 1), seen from the eye point every piece covers exactly its part of the picture.
 */
const eye = v3(40.5, -9.2, -177.6), F = sub(v3(38, -0.4, -224), eye).norm(), q = Quat.look(F), K = 0.3;
export const CREST = { eye, F, q, K, R: q.right(), U: q.up() };

/** where the pieces go afterwards: around the door of the nursery */
export const GATE = { c: v3(38, -6.9, -224.6), r: 8.3 };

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
  { polys: [Array.from({ length: 10 }, (_, i) => { const p = at(0.12, -(i / 10) * T); return [p[0], p[1] - 0.55] as Pt; })], d: 12.5 },
];

export interface CrestPiece { i: number; u: number; v: number; d: number; r: number; s: number; p: V3; q: Quat; polys: Pt[][] }
/** Where a piece has to be so that it fits the picture seen from `from`. */
export const crestAt = (from: V3, u: number, v: number, d: number) => add(from, scale(F, d)).addS(CREST.R, u * K * d).addS(CREST.U, v * K * d);
let list: CrestPiece[] | null = null;
export function crestPieces(): CrestPiece[] {
  return (list ??= parts.map((a, i) => {
    let x0 = 9, y0 = 9, x1 = -9, y1 = -9; for (const g of a.polys) for (const [x, y] of g) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
    const u = (x0 + x1) / 2, v = (y0 + y1) / 2; let r = 0; const polys = a.polys.map((g) => { const o = g.map(([x, y]): Pt => { r = Math.max(r, Math.hypot(x - u, y - v)); return [x - u, y - v]; }), area = o.reduce((s, p, k) => { const n = o[(k + 1) % o.length]; return s + p[0] * n[1] - n[0] * p[1]; }, 0); return area < 0 ? o.reverse() : o; });
    return { i, u, v, d: a.d, r: r * K * a.d, s: K * a.d, p: crestAt(eye, u, v, a.d), q: q.clone(), polys };
  }));
}
