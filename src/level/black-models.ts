import { Quat, Rng, V3, v3 } from '../core/math';
import { Kit, Rgb } from '../render/kit';
import { darter } from '../render/ships';
import { models as told } from '../scenes/models';
import { slideModels } from './black-slides';

const P = Math.PI, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const IRON: Rgb = [0.2, 0.21, 0.21], STEEL: Rgb = [0.52, 0.54, 0.55], BRASS: Rgb = [0.8, 0.6, 0.28], GREEN: Rgb = [0.09, 0.2, 0.15], RED: Rgb = [0.42, 0.05, 0.04], CREAM: Rgb = [0.72, 0.68, 0.55], BLACK: Rgb = [0.04, 0.04, 0.045], HAZ: Rgb = [0.75, 0.48, 0.08], RUST: Rgb = [0.36, 0.17, 0.08];
const ringOf = (n: number, r: number, f: (p: V3, a: number, i: number) => void, y = 0) => { for (let i = 0; i < n; i++) { const a = (i / n) * P * 2; f(v3(Math.sin(a) * r, y, Math.cos(a) * r), a, i); } };

/** The lamplighter: a ship's lantern in hotel livery, with a cap and a candle snuffer on a pole. Looks along -Z. The lens is a model of its own, because it changes its color. */
function lighter() {
  const k = new Kit(); k.uvs = 0.4;
  k.at(v3(), rx(-P / 2), () => {
    // housing, front at +y after turning
    k.use('paint', GREEN).lathe([[0.0001, -0.95], [0.42, -0.9], [0.72, -0.66], [0.86, -0.3], [0.88, 0.35]], 28); k.use('metal', BRASS).lathe([[0.88, 0.35], [1.0, 0.4], [1.02, 0.62], [0.96, 0.7], [0.84, 0.7], [0.8, 0.5]], 32);
    for (const y of [-0.3, 0.1]) k.lathe([[0.875, y - 0.03], [0.915, y - 0.02], [0.915, y + 0.02], [0.885, y + 0.03]], 28); k.use('metal', IRON); ringOf(12, 0.99, (p) => k.ball(p, v3(0.045, 0.045, 0.045), 8, 5), 0.51);
    k.use('paint', BLACK).lathe([[0.8, 0.5], [0.3, 0.2], [0.0001, 0.15]], 24);
  });
  // chimney with a hot slot, cooling fins at the back
  k.use('metal', IRON); for (let i = 0; i < 6; i++) k.box(v3(0, 0, 0.42 + i * 0.09), v3(0.8 - i * 0.07, 0.62 - i * 0.05, 0.012), 0.005);
  // cap: pillbox with a gold band
  k.at(v3(0, 0.86, 0.02), rx(-0.12), () => { k.use('paint', RED).lathe([[0.36, 0], [0.4, 0.26], [0.36, 0.31], [0.0001, 0.33]], 24); k.use('metal', BRASS).lathe([[0.372, 0.03], [0.385, 0.04], [0.393, 0.1], [0.38, 0.11]], 24); k.ball(v3(0, 0.34, 0), v3(0.04, 0.03, 0.04), 10, 6); k.box(v3(0, 0.17, -0.4), v3(0.07, 0.07, 0.015), 0.01); });
  // lifters left and right
  for (const s of [-1, 1]) { k.use('metal', STEEL).cyl(v3(s * 0.8, -0.1, 0.1), v3(s * 1.15, -0.2, 0.1), 0.06, 0.05, 10); k.at(v3(s * 1.28, -0.22, 0.1), undefined, () => { k.use('paint', GREEN).lathe([[0.2, -0.26], [0.25, 0], [0.22, 0.2]], 18); k.use('metal', BRASS).lathe([[0.22, 0.2], [0.25, 0.22], [0.22, 0.25], [0.16, 0.2]], 18); k.use('glow', [0.5, 0.32, 0.1]).lathe([[0.19, -0.25], [0.0001, -0.2]], 14); }); }
  // arms: the right one holds the pole with the snuffer, the left one a ring of keys
  k.use('metal', STEEL).cyl(v3(0.62, -0.55, -0.1), v3(0.86, -0.92, -0.42), 0.05, 0.04, 8).cyl(v3(0.86, -0.92, -0.42), v3(0.78, -0.86, -0.9), 0.04, 0.035, 8); k.use('metal', IRON).ball(v3(0.86, -0.92, -0.42), v3(0.075, 0.075, 0.075), 10, 7).ball(v3(0.78, -0.86, -0.9), v3(0.08, 0.08, 0.08), 10, 7);
  k.use('paint', [0.3, 0.17, 0.08]).cyl(v3(0.78, -0.98, 0.35), v3(0.78, -0.62, -2.05), 0.03, 0.026, 8); k.use('metal', BRASS).cyl(v3(0.78, -0.62, -2.05), v3(0.78, -0.6, -2.2), 0.036, 0.036, 8); k.at(v3(0.78, -0.74, -2.24), undefined, () => k.lathe([[0.15, -0.16], [0.135, -0.12], [0.05, 0.08], [0.0001, 0.13]], 16));
  k.use('metal', STEEL).cyl(v3(-0.62, -0.55, -0.1), v3(-0.8, -0.95, -0.3), 0.05, 0.04, 8); k.use('metal', BRASS).at(v3(-0.8, -1.08, -0.3), rz(P / 2), () => k.torus(0.12, 0.014, 20, 6)); for (let i = 0; i < 4; i++) k.at(v3(-0.8, -1.2, -0.3), rx(-0.5 + i * 0.33), () => k.box(v3(0, -0.12, 0), v3(0.008, 0.11, 0.018), 0.003).box(v3(0.0, -0.21, 0.025), v3(0.008, 0.02, 0.03), 0.003));
  // brass badge below the lens
  k.box(v3(0, -0.98, -0.42), v3(0.16, 0.05, 0.015), 0.008);
  return k;
}
/** Fresnel lens: rings of glass around a bull's eye. Looks along -Z. */
function fresnel(r: number, c: Rgb = [1, 1, 1]) {
  const k = new Kit(); k.at(v3(), rx(-P / 2), () => { k.use('glow', c); const n = 5; k.lathe([[r * 0.3, 0.02], [r * 0.2, 0.08], [0.0001, 0.11]], 22); for (let i = 1; i < n; i++) { const a = r * (0.3 + (0.7 * (i - 1)) / (n - 1)), b = r * (0.3 + (0.7 * i) / (n - 1)); k.use('glow', [c[0] * (0.75 - i * 0.09), c[1] * (0.75 - i * 0.09), c[2] * (0.75 - i * 0.09)]).lathe([[b, 0], [a + (b - a) * 0.25, 0.055], [a, 0.02]], 26, 0, P * 2, false); } });
  return k;
}
const eye = () => { const k = fresnel(0.8); const o = new Kit(); void o; return k; };

/** Turning lens of the lighthouse lamp: two big panels on a frame. */
function lens() {
  const k = new Kit(); for (const s of [0, 1]) k.at(v3(), ry(s * P), () => { k.at(v3(0, 0, -1.35), rx(-P / 2), () => { const n = 7, r = 1.35; if (!s) { k.use('glow', [1, 0.96, 0.82]).lathe([[0.4, 0.02], [0.25, 0.12], [0.0001, 0.17]], 26); for (let i = 1; i < n; i++) { const a = 0.4 + ((r - 0.4) * (i - 1)) / (n - 1), b = 0.4 + ((r - 0.4) * i) / (n - 1), g = 0.8 - i * 0.08; k.use('glow', [g, g * 0.94, g * 0.76]).lathe([[b, 0], [a + (b - a) * 0.25, 0.08], [a, 0.02]], 32, 0, P * 2, false); } } else k.use('metal', STEEL).lathe([[1.35, 0], [0.9, 0.3], [0.0001, 0.42]], 30); k.use('metal', BRASS).lathe([[1.34, -0.08], [1.48, -0.06], [1.48, 0.08], [1.34, 0.08]], 34); }); });
  k.use('metal', BRASS); for (const x of [-1.42, 1.42]) k.box(v3(x, 0, 0), v3(0.05, 1.5, 0.06), 0.02).cyl(v3(x, 0, -1.3), v3(x, 0, 1.3), 0.05, 0.05, 8); k.use('metal', IRON).lathe([[1.6, -1.72], [1.6, -1.55], [0.3, -1.5]], 32).cyl(v3(0, -2.1, 0), v3(0, -1.5, 0), 0.3, 0.3, 14); k.use('glow', [1, 0.8, 0.5]).cyl(v3(0, -0.5, 0), v3(0, 0.5, 0), 0.09, 0.09, 12); return k;
}

/** Old ceiling lamp of the pump room: enamel shade, wire cage, bulb. */
function oldlamp() {
  const k = new Kit(); k.uvs = 0.5; k.use('paint', GREEN).lathe([[1.15, -0.42], [1.08, -0.3], [0.62, 0.15], [0.3, 0.42], [0.26, 0.75], [0.1, 0.9]], 28); k.use('paint', CREAM).lathe([[0.55, 0.12], [1.05, -0.33], [1.13, -0.44]].reverse() as [number, number][], 28); k.use('glow', [1, 0.72, 0.36]).ball(v3(0, -0.22, 0), v3(0.3, 0.36, 0.3), 16, 10);
  k.use('metal', STEEL); for (let i = 0; i < 6; i++) k.at(v3(0, -0.4, 0), ry((i / 6) * P * 2), () => { k.cyl(v3(1.0, 0, 0), v3(0.72, -0.36, 0), 0.018, 0.018, 6).cyl(v3(0.72, -0.36, 0), v3(0, -0.5, 0), 0.018, 0.018, 6); }); k.at(v3(0, -0.76, 0), undefined, () => k.torus(0.72, 0.018, 28, 6)); return k;
}
/** Wall switch with a big lever and a small light that says where it is. Local -Z points into the wall. */
function lampSwitch() {
  const k = new Kit(); k.uvs = 0.6; k.use('paint', GREEN).box(v3(0, 0, 0.14), v3(0.42, 0.58, 0.14), 0.05); k.use('metal', IRON).box(v3(0, 0, 0.02), v3(0.52, 0.68, 0.03), 0.02); for (const x of [-0.43, 0.43]) for (const y of [-0.58, 0.58]) k.ball(v3(x, y, 0.06), v3(0.035, 0.035, 0.03), 8, 5);
  k.use('paint', BLACK).box(v3(0, -0.08, 0.29), v3(0.07, 0.28, 0.01), 0.005); k.use('metal', BRASS).cyl(v3(0, -0.1, 0.25), v3(0, 0.16, 0.62), 0.035, 0.03, 10); k.use('paint', RED).ball(v3(0, 0.19, 0.66), v3(0.085, 0.085, 0.085), 14, 9); k.use('glow', [1, 0.62, 0.2]).ball(v3(0, 0.4, 0.28), v3(0.11, 0.11, 0.08), 14, 8); k.use('metal', BRASS).at(v3(0, 0.4, 0.28), rx(P / 2), () => k.torus(0.13, 0.025, 20, 8)); return k;
}
/** Loose grating in front of the culvert. Thin along X. */
function hatch() {
  const k = new Kit(); k.uvs = 0.4; k.use('metal', RUST); for (const s of [-1, 1]) k.box(v3(0, s * 2.8, 0), v3(0.09, 0.14, 2.95), 0.03).box(v3(0, 0, s * 2.8), v3(0.09, 2.7, 0.14), 0.03); k.use('metal', IRON); for (let i = -5; i <= 5; i++) k.cyl(v3(0, -2.75, i * 0.48), v3(0, 2.75, i * 0.48), 0.045, 0.045, 7); for (const y of [-1.3, 0, 1.3]) k.box(v3(0.02, y, 0), v3(0.04, 0.05, 2.75), 0.01); return k;
}

/** Ice core with layers of ash and trapped air. Stands upright, 8.4 m long. */
function icecore(seed: number) {
  const k = new Kit(), R = new Rng(seed), h = 4.1; k.uvs = 0.45; let y = -h;
  // drilled in pieces: every piece sits a little beside the one below, with chipped edges and a gap where the lamp from below comes through
  while (y < h - 0.02) {
    const ash = R.next() < 0.24, s = ash ? R.range(0.1, 0.26) : R.range(0.4, 1.7), y1 = h - y - s < 0.3 ? h : y + s, up = (y + h) / (2 * h), clear = !ash && s < 0.75, r = R.range(0.53, 0.58), n = Math.max(2, Math.round((y1 - y) / 0.2));
    const c: Rgb = ash ? [0.2, 0.17, 0.15] : clear ? [0.3, 0.62, 0.78] : ([[0.9, 0.97, 1], [0.62, 0.82, 0.92], [0.78, 0.9, 0.95]] as Rgb[])[Math.floor(R.next() * 3)];
    const prof: [number, number][] = [[0.0001, y + 0.02], [r - 0.07, y + 0.02], [r - 0.02, y + 0.045]]; for (let i = 1; i < n; i++) prof.push([r + R.range(-0.014, 0.014), y + ((y1 - y) * i) / n]); prof.push([r - 0.015, y1 - 0.04], [r - R.range(0.04, 0.1), y1 - 0.01], [0.0001, y1 - 0.01]);
    k.at(v3(R.range(-0.03, 0.03), 0, R.range(-0.03, 0.03)), ry(R.range(0, 6)), () => { k.use(ash ? 'paint' : 'ice', c).lathe(prof, 26); if (!ash && !clear) for (let i = 0; i < 2; i++) { const a = R.range(0, 6.28), b = R.range(y + 0.1, y1 - 0.1); k.use('ice', [1, 1, 1]).ball(v3(Math.sin(a) * (r - 0.03), b, Math.cos(a) * (r - 0.03)), v3(0.06, R.range(0.05, 0.13), 0.06), 7, 5); } });
    if (y1 < h) k.use('glow', [0.09 * (1.5 - up), 0.27 * (1.5 - up), 0.32 * (1.5 - up)]).lathe([[r - 0.045, y1 - 0.05], [r - 0.04, y1 + 0.05]], 26); y = y1;
  }
  return k;
}

/** Cut-open model of the whole place on the plinth: ice, hotel, shaft, station, vault. The five floors are things of their own that light up. */
const FLOORS: { y: number; r: number }[] = [{ y: 8.5, r: 1.5 }, { y: 6.95, r: 1.2 }, { y: 5.4, r: 1.0 }, { y: 3.85, r: 0.85 }, { y: 2.3, r: 0.95 }];
function station() {
  const k = new Kit(); k.uvs = 0.5; k.use('metal', BRASS); for (let i = 0; i < 4; i++) { const a = (i / 4) * P * 2 + P / 4; k.cyl(v3(Math.sin(a) * 3.2, 0, Math.cos(a) * 3.2), v3(Math.sin(a) * 3.2, 11, Math.cos(a) * 3.2), 0.07, 0.07, 10); k.ball(v3(Math.sin(a) * 3.2, 11.05, Math.cos(a) * 3.2), v3(0.13, 0.13, 0.13), 12, 8); }
  for (const y of [0.05, 10.9]) k.at(v3(0, y, 0), undefined, () => k.torus(3.2, 0.09, 56, 10)); k.use('metal', IRON).cyl(v3(0, 0, 0), v3(0, 10.6, 0), 0.16, 0.16, 14);
  // rock and ice in slices behind it, open at the front
  const R = new Rng(11); for (let i = 0; i < 9; i++) { const y = 0.6 + i * 1.12, ice = i > 5; k.use('paint', ice ? [0.45, 0.6, 0.66] : [0.13 + R.next() * 0.04, 0.11, 0.1]); const o: [number, number][] = []; for (let j = 0; j <= 14; j++) { const a = P * 0.12 + (j / 14) * P * 0.76, r = 2.5 + R.range(-0.18, 0.25); o.push([-Math.cos(a) * r, -Math.sin(a) * r]); } for (let j = 14; j >= 0; j--) { const a = P * 0.12 + (j / 14) * P * 0.76, r = 1.75 + R.range(-0.1, 0.1); o.push([-Math.cos(a) * r, -Math.sin(a) * r]); } k.at(v3(0, y, 0), rx(-P / 2), () => { for (let j = 0; j < 14; j++) k.plate([o[j], o[j + 1], o[28 - j], o[29 - j]], 0.07); }); }
  return k;
}
function stationFloor(i: number) {
  const k = new Kit(), r = FLOORS[i].r, warm: Rgb = i < 2 ? [1, 0.7, 0.36] : i === 4 ? [1, 0.82, 0.5] : [0.4, 0.85, 1]; k.use('metal', BRASS).lathe([[0.17, -0.5], [r, -0.46], [r + 0.05, -0.4], [r, -0.36], [0.17, -0.36]], 28); k.lathe([[0.17, 0.38], [r, 0.4], [r + 0.04, 0.46], [r * 0.6, 0.56], [0.17, 0.6]], 28);
  const n = i === 4 ? 10 : 14; ringOf(n, r * 0.86, (p, a) => { k.use('metal', IRON).box(v3(p.x, 0.02, p.z), v3(0.03, 0.4, 0.03), 0.008, ry(a)); }); ringOf(n, r * 0.7, (p, a) => { k.use('glow', warm).box(v3(p.x, 0.0, p.z), v3(r * 0.1, 0.2, 0.02), 0.01, ry(a)); });
  if (i === 0) { k.use('paint', CREAM); for (const [x, z, h] of [[0.5, 0.3, 0.5], [-0.4, 0.5, 0.3], [0.1, -0.6, 0.7]] as const) k.box(v3(x, 0.55 + h / 2, z), v3(0.16, h / 2, 0.16), 0.03); }
  if (i === 4) { k.use('metal', STEEL).lathe([[r + 0.1, -0.34], [r + 0.16, 0], [r + 0.1, 0.36]], 28, 0.5, P * 2 - 0.5); }
  return k;
}

/** Dust sheet over the Darter. The cloth is laid over the model itself: it falls until it touches the ship or hangs free. */
function sheet() {
  const N = 40, X = 2.25, Z = 2.6, W = N + 1, top = new Float32Array(W * W).fill(-1.7), c = new Float32Array(W * W).fill(1.2), ship = darter();
  for (const b of Object.values(ship.bufs)) for (let t = 0; t < b!.idx.length; t += 3) {
    const [A, B, C] = [0, 1, 2].map((q) => b!.idx[t + q] * 3), P = b!.pos;
    for (let u = 0; u <= 8; u++) for (let v = 0; v + u <= 8; v++) { const w = 8 - u - v, x = (P[A] * u + P[B] * v + P[C] * w) / 8, y = (P[A + 1] * u + P[B + 1] * v + P[C + 1] * w) / 8, z = (P[A + 2] * u + P[B + 2] * v + P[C + 2] * w) / 8, i = Math.round(((x / X + 1) / 2) * N), j = Math.round(((z / Z + 1) / 2) * N); for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) { const m = i + a, n = j + e; if (m >= 0 && n >= 0 && m <= N && n <= N) top[n * W + m] = Math.max(top[n * W + m], y + 0.035); } }
  }
  for (let k = 0; k < 260; k++) for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { let s = 0, n = 0; for (const [a, e] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const m = i + a, q = j + e; if (m >= 0 && q >= 0 && m <= N && q <= N) { s += c[q * W + m]; n++; } } c[j * W + i] = Math.max(top[j * W + i], s / n - (n < 4 ? 0.075 : 0.012)); }
  const at = (i: number, j: number) => { const x = ((i / N) * 2 - 1) * X, z = ((j / N) * 2 - 1) * Z, h = c[j * W + i], d = Math.max(0, -h - 0.55), q = 1 - Math.min(0.12, d * 0.1), f = Math.min(1, d); return v3(x * q + f * 0.07 * Math.sin(z * 7.1), h + 0.012 * Math.sin(x * 8 + z * 5) + 0.05 * f * Math.sin(x * 5.3 - z * 4.1), z * q + f * 0.07 * Math.sin(x * 7.7)); };
  const nm = (i: number, j: number) => { const a = at(Math.min(N, i + 1), j).sub(at(Math.max(0, i - 1), j)), b = at(i, Math.min(N, j + 1)).sub(at(i, Math.max(0, j - 1))); return b.cross(a).norm(); };
  const k = new Kit(); k.uvs = 0.45; k.use('cloth', [0.56, 0.55, 0.5]);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const n: [V3, V3, V3, V3] = [nm(i, j), nm(i, j + 1), nm(i + 1, j + 1), nm(i + 1, j)]; k.quad(at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), n); k.quad(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)); }
  return k;
}

/** The last door: one steel plate, 10.4 m square and a meter thick. */
function gate() {
  const k = new Kit(); k.uvs = 0.18; k.use('metal', STEEL).box(v3(), v3(5.2, 5.2, 0.36), 0.08); for (const s of [-1, 1]) { const z = s * 0.4; k.use('paint', [0.16, 0.2, 0.18]); for (const [x, y] of [[-2.6, 2.6], [2.6, 2.6], [-2.6, -2.2], [2.6, -2.2]] as const) k.box(v3(x, y, z), v3(2.2, 2.0, 0.09), 0.06); k.use('metal', IRON).box(v3(0, 0.2, z), v3(5.15, 0.28, 0.16), 0.05).box(v3(0, 0, z), v3(0.28, 5.1, 0.16), 0.05); k.use('metal', BRASS); for (let i = -9; i <= 9; i++) k.ball(v3(i * 0.54, 0.2, z + s * 0.16), v3(0.06, 0.06, 0.05), 8, 5); }
  for (let i = 0; i < 20; i++) k.use('paint', i % 2 ? BLACK : HAZ).box(v3(-4.94 + i * 0.52, -4.85, 0.44), v3(0.26, 0.3, 0.06), 0.01); k.use('paint', CREAM); for (const x of [-2.6, 2.6]) k.box(v3(x, 2.6, 0.5), v3(1.3, 0.08, 0.01), 0.004).box(v3(x, 2.3, 0.5), v3(0.8, 0.08, 0.01), 0.004); return k;
}
/** Dead man's lever: pivot at the origin, grip up. Local -Z points into the wall. */
function lever() {
  const k = new Kit(); k.uvs = 0.6; k.use('metal', IRON).cyl(v3(-0.3, 0, 0), v3(0.3, 0, 0), 0.16, 0.16, 16); k.use('metal', STEEL).box(v3(0, 0.55, 0), v3(0.06, 0.6, 0.045), 0.02); k.use('paint', RED).cyl(v3(-0.26, 1.16, 0), v3(0.26, 1.16, 0), 0.07, 0.07, 14); k.use('metal', BRASS).ball(v3(-0.28, 1.16, 0), v3(0.08, 0.08, 0.08), 10, 7).ball(v3(0.28, 1.16, 0), v3(0.08, 0.08, 0.08), 10, 7); return k;
}
/** The socket next to it. Round, brass, exactly Biscuit's size. */
function socket() {
  const k = new Kit(); k.uvs = 0.6; k.use('paint', GREEN).box(v3(0, 0, 0.06), v3(0.55, 0.5, 0.08), 0.04); k.at(v3(0, 0.04, 0.14), rx(P / 2), () => { k.use('metal', BRASS).lathe([[0.36, 0], [0.38, 0.1], [0.3, 0.12], [0.28, 0.02]], 28); k.use('paint', BLACK).lathe([[0.28, 0.02], [0.0001, 0.0]], 22); }); k.use('metal', STEEL); for (let i = 0; i < 5; i++) { const a = (i / 5) * P * 2; k.cyl(v3(Math.cos(a) * 0.15, 0.04 + Math.sin(a) * 0.15, 0.14), v3(Math.cos(a) * 0.15, 0.04 + Math.sin(a) * 0.15, 0.2), 0.022, 0.022, 8); } k.use('glow', [0.4, 1, 0.5]).box(v3(0, -0.38, 0.15), v3(0.12, 0.03, 0.01), 0.005); return k;
}

/** One drum of the accident counter, digits 0 to 9 around it, zero toward +Z. */
function wheel() {
  const k = new Kit(); k.uvs = 0.6; k.use('paint', BLACK).cyl(v3(-0.19, 0, 0), v3(0.19, 0, 0), 0.42, 0.42, 30); k.use('metal', BRASS); for (const s of [-1, 1]) k.cyl(v3(s * 0.19, 0, 0), v3(s * 0.205, 0, 0), 0.44, 0.44, 30);
  const SEG = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'], w = 0.085, h = 0.095, at: Record<string, [number, number, number, number]> = { a: [0, h, w, 0.016], g: [0, 0, w, 0.016], d: [0, -h, w, 0.016], f: [-w, h / 2, 0.018, h / 2], b: [w, h / 2, 0.018, h / 2], e: [-w, -h / 2, 0.018, h / 2], c: [w, -h / 2, 0.018, h / 2] };
  k.use('glow', [0.9, 0.82, 0.6]); SEG.forEach((t, i) => k.at(v3(), rx(-(i / 10) * P * 2), () => { for (const c of t) { const [x, y, hw, hh] = at[c]; k.box(v3(x, y, Math.sqrt(0.43 * 0.43 - y * y) - 0.004), v3(hw + 0.008, hh + 0.008, 0.012), 0.003); } }));
  return k;
}

/** Flywheel of a pump, axis X, six spokes and a heavy rim. */
function flywheel() {
  const k = new Kit(); k.uvs = 0.4; k.at(v3(), rz(P / 2), () => {
    k.use('paint', RED).lathe([[2.3, -0.14], [2.42, -0.22], [2.74, -0.22], [2.8, -0.16], [2.8, 0.16], [2.74, 0.22], [2.42, 0.22], [2.3, 0.14], [2.3, -0.14]], 48); k.use('metal', STEEL).lathe([[2.805, -0.1], [2.83, -0.08], [2.83, 0.08], [2.805, 0.1]], 48);
    k.use('metal', BRASS).lathe([[0.0001, -0.42], [0.3, -0.42], [0.36, -0.36], [0.36, 0.36], [0.3, 0.42], [0.0001, 0.42]], 24); k.use('metal', IRON).lathe([[0.36, -0.2], [0.62, -0.18], [0.62, 0.18], [0.36, 0.2]], 24);
  });
  for (let i = 0; i < 6; i++) k.at(v3(), rx((i / 6) * P * 2), () => { k.use('paint', RED).cyl(v3(0, 0.55, 0), v3(0, 2.36, 0), 0.17, 0.12, 12); k.use('metal', IRON); for (const y of [0.72, 2.2]) k.cyl(v3(0, y, 0), v3(0, y + 0.07, 0), 0.2, 0.2, 12); });
  k.use('metal', STEEL).cyl(v3(0.2, 1.35, 0.4), v3(0.62, 1.35, 0.4), 0.13, 0.13, 14); return k;
}

/** Own objects of chapter 7, drawn by name: things use them with `model: 'name'`. */
export const models: Record<string, () => Kit> = {
  ...slideModels,
  lighter, eye, 'lighthouse-lens': lens, oldlamp, switch: lampSwitch, hatch, icecore0: () => icecore(3), icecore1: () => icecore(8), icecore2: () => icecore(21), station, sheet, darter, gate, lever, socket, wheel, flywheel, biscuit: told.biscuit, 'face-brave': told['face-brave'],
  ...Object.fromEntries(FLOORS.map((_, i) => ['floor' + i, () => stationFloor(i)])),
};
