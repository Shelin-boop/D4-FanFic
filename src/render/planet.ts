import * as pc from 'playcanvas';
import { Quat, V3, add, cross, scale, sub, v3 } from '../core/math';

/** The planet of the opening for skies inside a level: a mesh with its light painted on, at a fixed distance behind everything. Radius of the planet is 1 here. */
type RGB = [number, number, number];
const FAR = 640, BANDS: RGB[] = [[0.62, 0.45, 0.33], [0.8, 0.66, 0.5], [0.52, 0.34, 0.27], [0.86, 0.76, 0.62], [0.68, 0.5, 0.38], [0.44, 0.31, 0.3]];
const dots = (i: number, j: number) => { let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1; };
const soft = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), w = g * g * (3 - 2 * g); return (dots(i, j) * (1 - u) + dots(i + 1, j) * u) * (1 - w) + (dots(i, j + 1) * (1 - u) + dots(i + 1, j + 1) * u) * w; };
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function planet(device: pc.GraphicsDevice, sun: V3, d: V3, r: number, center: V3) {
  const D = 1 / Math.sin(r), P = scale(d.clone().norm(), D), light = scale(sun.clone().norm(), -1), tilt = Quat.axis(0, 0, 1, 0.42).mul(Quat.axis(1, 0, 0, 0.31)), axis = tilt.rot(v3(0, 1, 0)), ax = tilt.rot(v3(1, 0, 0)), az = tilt.rot(v3(0, 0, 1));
  const ring = (q: number) => (q < 1.32 || q > 2.12 ? 0 : (0.45 + 0.55 * Math.abs(soft(q * 23, 4))) * (Math.abs(q - 1.77) < 0.022 ? 0.05 : 1) * smooth(1.32, 1.4, q) * (1 - smooth(2.05, 2.12, q)));
  const pos: number[] = [], nrm: number[] = [], col: number[] = [], idx: number[] = [], vert = (u: V3, far: number, c: RGB) => { pos.push(u.x * far, u.y * far, u.z * far); nrm.push(-u.x, -u.y, -u.z); for (const k of c) col.push(Math.min(255, Math.max(0, k) * 255)); col.push(255); return pos.length / 3 - 1; };
  // the disc, as seen from the middle of the dome
  const front = scale(P, 1 / D), right = cross(front, v3(0, 1, 0)).norm(), up = cross(right, front), A = 90, S = 200;
  for (let i = 0; i <= A; i++) for (let j = 0; j <= S; j++) {
    const m = Math.sin((i / A) * Math.PI * 0.5), al = Math.min(r * m, r * 0.99999), f = (j / S) * Math.PI * 2, u = add(scale(front, Math.cos(al)), scale(add(scale(right, Math.cos(f)), scale(up, Math.sin(f))), Math.sin(al)));
    const h = u.dot(P), n = sub(scale(u, h - Math.sqrt(Math.max(0, h * h - D * D + 1))), P).norm(), y = n.dot(axis), lon = Math.atan2(n.dot(ax), n.dot(az)), lat = Math.asin(Math.max(-1, Math.min(1, y)));
    const t = (lat / Math.PI + 0.5) * 15 + soft(lat * 9 + 40, lon * 1.6 + 9) * 0.8 + soft(lat * 26, lon * 5 + 3) * 0.3 + soft(lat * 70 + 5, lon * 13) * 0.12, k = Math.floor(t), g = smooth(0, 1, t - k), a = BANDS[k % 6], b = BANDS[(k + 1) % 6];
    // the ring throws a shadow on it
    const toward = -y / light.dot(axis), hit = toward > 0 ? add(n, scale(light, toward)).len() : 0, lit = Math.pow(smooth(-0.06, 1.05, n.dot(light)), 0.8) * (1 - 0.72 * ring(hit)), rim = Math.pow(m, 9) * smooth(-0.1, 0.5, n.dot(light)) * 0.3;
    vert(u, FAR, [0, 1, 2].map((q) => (a[q] + (b[q] - a[q]) * g) * lit * (1 - 0.35 * m * m * m) + rim * [1, 0.72, 0.5][q] + 0.0015) as RGB);
    if (i < A && j < S) { const v = i * (S + 1) + j; idx.push(v, v + S + 1, v + S + 2, v, v + S + 2, v + 1); }
  }
  // thin rings with gaps, dark where the planet stands in the light
  const N = 74, G = 260, q0 = 1.33, dq = (2.11 - q0) / N;
  for (let i = 0; i < N; i++) {
    const q = q0 + i * dq, w = ring(q + dq / 2); if (w < 0.42 || i % 5 === 3) continue; let last = -1;
    for (let j = 0; j <= G; j++) {
      const f = (j / G) * Math.PI * 2, e = add(scale(ax, Math.cos(f)), scale(az, Math.sin(f))), at = (z: number) => add(P, scale(e, z)), c0 = scale(e, q), s = c0.dot(light), dark = s < 0 && sub(c0, scale(light, s)).len() < 1 ? 0.04 : 1, X = at(q), Y = at(q + dq);
      const far = (z: V3) => FAR + Math.max(-1, Math.min(1, z.len() - D)) * 8, c = [0.36, 0.31, 0.25].map((k) => k * w * dark * 0.75) as RGB, a = vert(X.clone().norm(), far(X), c), b = vert(Y.clone().norm(), far(Y), c); if (last >= 0) idx.push(last, last + 1, b, last, b, a); last = a;
    }
  }
  const mesh = new pc.Mesh(device); mesh.setPositions(pos); mesh.setNormals(nrm); mesh.setColors32(col); mesh.setIndices(idx); mesh.update(pc.PRIMITIVE_TRIANGLES);
  const mat = new pc.StandardMaterial(); mat.useLighting = false; mat.useSkybox = false; mat.useFog = false; mat.diffuse = new pc.Color(0, 0, 0); mat.emissive = new pc.Color(1, 1, 1); mat.emissiveVertexColor = true; mat.vertexColorGamma = true; mat.emissiveIntensity = 3.1; mat.cull = pc.CULLFACE_NONE; mat.update();
  const e = new pc.Entity('planet'); e.addComponent('render', { meshInstances: [new pc.MeshInstance(mesh, mat)], castShadows: false, receiveShadows: false }); e.setPosition(center.x, center.y, center.z); return e;
}
