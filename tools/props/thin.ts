import { MeshoptSimplifier as S } from 'meshoptimizer';

/**
 * Plants for the distance and for shadows. A plant consists of many small leaves with holes cut by their picture, so it gets
 * coarser leaf by leaf: err is how far a corner may move, in meters. seen: colors and pictures of the leaves have to fit too.
 */
export function thin(o: { pos: Float32Array; nrm: Float32Array; uv: Float32Array; lay: ArrayLike<number> }, idx: number[], err: number, seen: boolean) {
  const n = o.pos.length / 3, A = new Float32Array(n * 6), w = seen ? [0.012, 0.012, 0.012, 0.05, 0.05, 1] : [0.004, 0.004, 0.004, 0, 0, 0];
  for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) A[i * 6 + k] = o.nrm[i * 3 + k]; A[i * 6 + 3] = o.uv[i * 2]; A[i * 6 + 4] = o.uv[i * 2 + 1]; A[i * 6 + 5] = o.lay[i]; }
  const [r] = S.simplifyWithAttributes(new Uint32Array(idx), o.pos, 3, A, 6, w, null, 0, err, seen ? ['ErrorAbsolute'] : ['ErrorAbsolute', 'Prune', 'Permissive']); return r.length ? Array.from(r) : idx.slice();
}
/** How far a corner may move: for the distance less than a pixel where the coarse model takes over, for shadows of large plants about a point of the sun's map. r: radius of the model */
export const far = (r: number) => r * 0.01, shadow = (r: number) => (r > 0.5 ? Math.max(0.032, r * 0.016) : r * 0.016);
