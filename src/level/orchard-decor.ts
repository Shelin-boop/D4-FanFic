import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import type { LevelBuilder, Opt } from './builder';
import { M } from './materials';
import { CLAY, CLOUD, COPPER, DIAL, HEDGE, IRON, LANTERN, LAWN, PANE, PUMPKIN, RED, SOIL, WHITE } from './orchard-mats';

const TAU = Math.PI * 2, X = v3(1, 0, 0), Y = v3(0, 1, 0), nX = v3(-1, 0, 0);
const rz = (a: number) => Quat.axis(0, 0, 1, a);

/** Bigger decoration that belongs to the walls: gets baked light. */
export class Decor {
  constructor(private b: LevelBuilder, private rng: Rng, private leaf: (p: V3, dir: V3, s: number, out?: V3) => void) {}

  /** Cloud of painted board on two wires, front to +z. top: height of the wires at x */
  cloud(c: V3, w: number, top: (x: number) => number, seed: number) {
    const r = new Rng(seed), h = w * 0.42, puffs: [number, number, number][] = [[0, h * 0.42, h * 0.62], [-w * 0.27, h * 0.24, h * 0.46], [w * 0.28, h * 0.2, h * 0.42]]; for (let i = 0; i < 3; i++) puffs.push([r.range(-0.36, 0.36) * w, h * 0.12, h * r.range(0.26, 0.36)]);
    const N = 56, pts: [number, number][] = [[0, 0]];
    for (let i = 0; i < N; i++) { const a = (i / N) * TAU, dx = Math.cos(a), dy = Math.sin(a); let t = 0.3; for (const [x, y, q] of puffs) { const m = dx * x + dy * y, d = m * m - (x * x + y * y - q * q); if (d > 0) t = Math.max(t, m + Math.sqrt(d)); } if (dy < 0) t = Math.min(t, (h * 0.2) / -dy); pts.push([dx * t, dy * t]); }
    const tri: number[] = []; for (let i = 0; i < N; i++) tri.push(0, 1 + i, 1 + ((i + 1) % N)); const d = 0.18, o: Opt = { mat: CLOUD, dens: 1.5, light: false };
    this.b.flat(add(c, v3(0, 0, d)), X, Y, pts, tri, o); this.b.flat(add(c, v3(0, 0, -d)), nX, Y, pts.map(([x, y]) => [-x, y] as [number, number]), tri.map((_, i) => tri[i - (i % 3) + [0, 2, 1][i % 3]]), { ...o, mat: M.wood });
    for (let i = 0; i < N; i++) { const p = pts[1 + i], q = pts[1 + ((i + 1) % N)]; this.b.quad(add(c, v3(p[0], p[1], -d)), add(c, v3(q[0], q[1], -d)), add(c, v3(q[0], q[1], d)), add(c, v3(p[0], p[1], d)), { mat: M.wood, dens: 0.8, light: false }); }
    // battens on the back, wires to the roof
    this.b.box(add(c, v3(0, h * 0.2, -d - 0.12)), v3(w * 0.4, 0.14, 0.1), M.wood, { collide: false, dens: 1 }); for (const k of [-1, 1]) { this.b.box(add(c, v3(k * w * 0.2, h * 0.3, -d - 0.14)), v3(0.12, h * 0.42, 0.1), M.wood, { collide: false, dens: 1 }); this.b.cyl(add(c, v3(k * w * 0.2, h * 0.6, -d - 0.1)), v3(c.x + k * w * 0.2, top(c.x + k * w * 0.2), c.z - d - 0.1), 0.035, 4, M.brass, { collide: false, occlude: false, dens: 0.4 }); }
  }

  /** String of bulbs from a to e, hanging down in the middle. Every fourth bulb counts for the baked light. */
  garland(a: V3, e: V3, sag: number, n: number) {
    const b = this.b, at = (t: number) => add(add(a, scale(sub(e, a), t)), v3(0, -sag * 4 * t * (1 - t), 0)); for (let i = 0; i < n; i++) b.cyl(at(i / n), at((i + 1) / n), 0.025, 3, M.dark, { collide: false, occlude: false, dens: 0.4 });
    for (let i = 0; i < n; i++) { const p = at((i + 0.5) / n).addS(Y, -0.16); b.lathe(p, [[0.02, -0.13], [0.11, -0.05], [0.11, 0.05], [0.03, 0.14]], 6, LANTERN, { collide: false, occlude: false, light: false, dens: 0.5 }); if (i % 4 === 1) this.shine(p, 0.15, [120, 62, 21]); }
  }
  /** Light for the baker that goes to all sides: the baker only knows flat lamps, so this is a cube of them. */
  shine(c: V3, r: number, col: [number, number, number]) { for (const [n, u] of [[X, Y], [nX, Y], [Y, X], [scale(Y, -1), X], [v3(0, 0, 1), X], [v3(0, 0, -1), X]]) this.b.lights.push({ kind: 'rect', c: add(c, scale(n, r)), u: scale(u, r), v: scale(cross(n, u), r), n: n.clone(), col }); }

  /** Small arched bridge along x. */
  bridge(c: V3, half: number, rise: number) {
    const N = 9, at = (i: number) => { const t = (i / N) * 2 - 1; return v3(c.x + t * half, c.y + rise * Math.cos(t * Math.PI / 2), c.z); };
    for (let i = 0; i < N; i++) {
      const p = at(i), q = at(i + 1), d = sub(q, p), l = d.len(), a = Math.atan2(d.y, d.x), m = scale(add(p, q), 0.5); this.b.box(m, v3(l / 2 + 0.06, 0.16, 1.4), M.wood, { q: rz(a) });
      for (const s of [-1, 1]) { this.b.box(add(m, v3(0, 0, s * 1.42)), v3(l / 2 + 0.08, 0.3, 0.12), WHITE, { q: rz(a), dens: 2 }); this.b.cyl(add(p, v3(0, 1.15, s * 1.42)), add(q, v3(0, 1.15, s * 1.42)), 0.07, 6, WHITE, { collide: false, dens: 1 }); this.b.cyl(add(p, v3(0, 0.1, s * 1.42)), add(p, v3(0, 1.15, s * 1.42)), 0.045, 5, WHITE, { collide: false, dens: 1 }); this.b.cyl(add(p, v3(0, 0.25, s * 1.42)), add(q, v3(0, 1.1, s * 1.42)), 0.03, 4, WHITE, { collide: false, dens: 0.8 }); }
    }
  }

  /** Steps going up along z next to a wall. */
  stairs(x: number, w: number, z0: number, dz: number, y0: number, up: number) { const N = 12, r = up / N, t = 0.42; for (let i = 0; i < N; i++) { const h = (r * (i + 1)) / 2; this.b.box(v3(x, y0 + h, z0 + dz * (i + 0.5) * t), v3(w / 2, h, t / 2), WHITE, { faces: dz > 0 ? 'xXYzZ' : 'xXYzZ', dens: 2 }); } }

  /** Panes with daylight behind them in a wall at x, facing dir. */
  panes(x: number, dir: number, z0: number, z1: number, y0: number, y1: number) {
    const b = this.b, zm = (z0 + z1) / 2, hz = (z1 - z0) / 2, hy = (y1 - y0) / 2, ym = (y0 + y1) / 2, xf = x + dir * 0.06;
    dir > 0 ? b.quad(v3(xf, y0, z1), v3(xf, y0, z0), v3(xf, y1, z0), v3(xf, y1, z1), { mat: PANE, collide: false }) : b.quad(v3(xf, y0, z0), v3(xf, y0, z1), v3(xf, y1, z1), v3(xf, y1, z0), { mat: PANE, collide: false });
    const bar = (y: number, z: number, h: number, l: number, d = 0.12) => b.box(v3(x + dir * d, y, z), v3(d, h, l), WHITE, { collide: false, dens: 2 });
    for (const z of [z0, z1]) bar(ym, z, hy + 0.22, 0.2, 0.2); for (const y of [y0, y1]) bar(y, zm, 0.2, hz, 0.2); bar(ym, zm, hy, 0.07); for (let i = 1; i < 3; i++) bar(y0 + ((y1 - y0) * i) / 3, zm, 0.07, hz);
  }

  /** Pipe along points with round bends and flanges at both ends. */
  pipe(pts: V3[], r: number, mat = COPPER, o: Opt = {}) {
    const b = this.b, k = { dens: 2, ...o };
    for (let i = 0; i < pts.length - 1; i++) { b.cyl(pts[i], pts[i + 1], r, 12, mat, k); const d = sub(pts[i + 1], pts[i]).norm(); if (i < pts.length - 2) { const pr: [number, number][] = []; for (let j = 0; j <= 6; j++) { const a = -Math.PI / 2 + (j / 6) * Math.PI; pr.push([Math.max(0.02, Math.cos(a) * r * 1.06), Math.sin(a) * r * 1.06]); } b.lathe(pts[i + 1], pr, 12, mat, k); }
      for (const [p, s] of [[pts[i], 1], [pts[i + 1], -1]] as const) { const m = add(p, scale(d, s * (i === 0 && s > 0 || i === pts.length - 2 && s < 0 ? 0.1 : r * 1.3))); b.cyl(add(m, scale(d, -0.09)), add(m, scale(d, 0.09)), r * 1.28, 12, mat, k); this.ring(m, d, r, r * 1.28, mat, k); } }
  }
  private ring(c: V3, d: V3, r0: number, r1: number, mat: number, o: Opt) { const y = d, x = (Math.abs(y.y) > 0.9 ? cross(y, v3(0, 0, 1)) : cross(y, Y)).norm(); this.b.push(c, Quat.basis(x, y, cross(x, y))); this.b.lathe(v3(), [[r1, 0.09], [r0, 0.09]], 12, mat, { ...o, flat: true }); this.b.lathe(v3(), [[r0, -0.09], [r1, -0.09]], 12, mat, { ...o, flat: true }); this.b.pop(); }

  /** Round gauge on a wall, axis into the room. */
  gauge(c: V3, axis: V3, r: number, value: number) {
    const b = this.b; b.push(c, Quat.look(scale(axis, -1)).mul(Quat.axis(1, 0, 0, Math.PI / 2))); b.lathe(v3(), [[r * 1.15, 0], [r * 1.15, 0.22], [r * 0.95, 0.26], [r * 0.95, 0.16]], 24, M.brass, { collide: false, dens: 2 }); b.lathe(v3(), [[r * 0.95, 0.16], [0.02, 0.16]], 24, DIAL, { collide: false, light: false, flat: true, dens: 1 }); b.pop();
    b.push(c, Quat.look(scale(axis, -1))); for (let i = 0; i <= 8; i++) { const a = 2.3 - (i / 8) * 4.6; b.push(v3(Math.sin(-a) * r * 0.78, Math.cos(a) * r * 0.78, 0.18), rz(a)); b.box(v3(), v3(r * 0.025, r * 0.09, 0.01), M.dark, { faces: 'Z', collide: false, dens: 1 }); b.pop(); } const a = 2.3 - value * 4.6; b.push(v3(0, 0, 0.2), rz(a)); b.box(v3(0, r * 0.3, 0), v3(r * 0.03, r * 0.42, 0.012), RED, { faces: 'Z', collide: false, dens: 1 }); b.pop(); b.pop();
  }

  /** Clipped shape in a clay tub: bell, cone, ball on ball or spiral. */
  topiary(c: V3, kind: 'bell' | 'cone' | 'balls' | 'drum', s: number) {
    const b = this.b, L: Record<string, [number, number][]> = {
      bell: [[0.1, 0.9], [1.5, 0.95], [1.62, 1.15], [1.3, 1.5], [1.1, 2.1], [0.98, 2.8], [0.72, 3.35], [0.3, 3.65], [0.22, 3.75], [0.4, 3.95], [0.38, 4.2], [0.05, 4.35]],
      cone: [[0.1, 0.8], [1.4, 0.95], [1.3, 1.3], [0.7, 3.2], [0.05, 5]], balls: [[0.1, 0.9], [0.95, 1.2], [1.35, 1.9], [0.95, 2.6], [0.25, 2.85], [0.2, 3.1], [0.7, 3.3], [0.95, 3.8], [0.7, 4.3], [0.05, 4.6]], drum: [[0.1, 0.8], [1.3, 0.85], [1.35, 1], [1.35, 2], [1.25, 2.1], [0.75, 2.12], [0.75, 3], [0.68, 3.1], [0.05, 3.3]],
    };
    b.push(c, undefined); b.lathe(v3(), [[0.1, 0], [0.95 * s, 0], [1.2 * s, 0.85 * s], [1.3 * s, 0.87 * s], [1.3 * s, 1.02 * s], [1.12 * s, 1.02 * s], [1.1 * s, 0.9 * s], [0.05, 0.92 * s]], 18, [CLAY, CLAY, CLAY, CLAY, CLAY, CLAY, SOIL], { dens: 2 }); const p = L[kind].map(([r, y]) => [r * s, y * s] as [number, number]); b.lathe(v3(), p, 18, HEDGE); b.pop();
    for (let i = 0; i < 34 * s; i++) { const k = 1 + this.rng.int(p.length - 2), t = this.rng.next(), r = p[k][0] + (p[k + 1][0] - p[k][0]) * t, y = p[k][1] + (p[k + 1][1] - p[k][1]) * t, a = this.rng.range(0, TAU), d = v3(Math.sin(a), 0.3, Math.cos(a)).norm(); if (r > 0.3) this.leaf(add(c, v3(Math.sin(a) * r * 0.97, y, Math.cos(a) * r * 0.97)), add(d, scale(this.rng.dir(), 0.6)).norm(), 0.45 * s + 0.15, d); }
  }

  /** Low clipped hedge along part of a circle. */
  border(c: V3, r: number, w: number, h: number, a0: number, a1: number) { const seg = Math.max(4, Math.round((a1 - a0) * r / 1.6)); this.b.lathe(c, [[r + w, 0], [r + w, h], [r, h], [r, 0]], seg, HEDGE, { a0, a1, flat: true }); for (const [a, s] of [[a0, -1], [a1, 1]]) { const d = v3(Math.sin(a), 0, Math.cos(a)), t = v3(Math.cos(a) * s, 0, -Math.sin(a) * s), p = add(c, scale(d, r + w / 2)); this.b.push(add(p, v3(0, h / 2, 0)), Quat.look(scale(t, -1))); this.b.box(v3(0, 0, 0.02), v3(w / 2, h / 2, 0.02), HEDGE, { faces: 'Z' }); this.b.pop(); } }

  /** Fountain with three bowls. */
  fountain(c: V3, s: number) {
    this.b.lathe(c, ([[3, 0], [3, 0.8], [3.15, 0.85], [3.15, 1], [2.75, 1], [2.75, 0.55], [0.5, 0.55], [0.4, 0.8], [0.3, 1.5], [0.4, 1.7], [1.5, 2], [1.7, 2.25], [1.6, 2.25], [0.3, 2.05], [0.25, 2.7], [0.85, 2.9], [0.95, 3.1], [0.88, 3.1], [0.2, 2.95], [0.15, 3.3], [0.28, 3.5], [0.02, 3.8]] as [number, number][]).map(([r, y]) => [r * s, y * s]), 24, WHITE, { dens: 3 });
  }

  /** The pride of the nursery. */
  pumpkin(c: V3, R: number) {
    const N = 40, H = 14, p = (i: number, j: number) => { const a = (i / N) * TAU, b = -Math.PI / 2 + (j / H) * Math.PI, rib = 1 - 0.09 * Math.pow(Math.abs(Math.cos(a * 5)), 5) * 1.4, dent = 1 - 0.28 * Math.exp(-((Math.PI / 2 - Math.abs(b)) ** 2) * 6), r = Math.cos(b) * R * rib; return v3(c.x + Math.sin(a) * r, c.y + R * 0.72 + Math.sin(b) * R * 0.74 * dent, c.z + Math.cos(a) * r); };
    const nrm = (i: number, j: number) => { const u = sub(p(i + 0.2, j), p(i - 0.2, j)), v = sub(p(i, Math.min(H, j + 0.2)), p(i, Math.max(0, j - 0.2))); return cross(u, v).norm(); };
    for (let j = 0; j < H; j++) for (let i = 0; i < N; i++) { const n: [V3, V3, V3, V3] = [nrm(i, Math.max(0.5, j)), nrm(i + 1, Math.max(0.5, j)), nrm(i + 1, Math.min(H - 0.5, j + 1)), nrm(i, Math.min(H - 0.5, j + 1))]; this.b.quad(p(i, Math.max(j, 0.05)), p(i + 1, Math.max(j, 0.05)), p(i + 1, Math.min(j + 1, H - 0.05)), p(i, Math.min(j + 1, H - 0.05)), { mat: PUMPKIN, n, dens: 2 }); }
    const t = v3(c.x, c.y + R * 1.12, c.z); this.pipe([t, add(t, v3(0.1, R * 0.32, 0)), add(t, v3(0.5, R * 0.52, 0.1))], R * 0.09, LAWN); for (let i = 0; i < 26; i++) { const a = this.rng.range(0, TAU), d = v3(Math.sin(a), 0.25, Math.cos(a)); this.leaf(add(t, scale(d, this.rng.range(0.1, R * 0.35))), add(d, v3(0, this.rng.range(0, 0.5), 0)).norm(), this.rng.range(1, 1.9), v3(0, 1, 0)); }
  }

  /** Shelf with three planted levels along z at a wall. dir: into the room. lamp: surface of the lamps under each level */
  rack(x: number, dir: number, z0: number, z1: number, levels: number[], depth: number, lamp: number) {
    const b = this.b, zm = (z0 + z1) / 2, hz = (z1 - z0) / 2, xm = x + dir * depth / 2; levels.forEach((y, i) => {
      b.box(v3(xm, y, zm), v3(depth / 2, 0.42, hz), WHITE, { faces: 'xXzZy', dens: 3 }); b.box(v3(xm, y + 0.3, zm), v3(depth / 2 - 0.12, 0.02, hz - 0.12), SOIL, { faces: 'Y', dens: 2 });
      if (i) for (let z = z0 + 2; z < z1; z += 4) b.box(v3(xm, y - 0.5, z), v3(depth * 0.3, 0.05, 1.3), lamp, { faces: 'y', collide: false });
    });
    const top = levels[levels.length - 1]; for (let z = z0 + 0.15; z <= z1 + 0.01; z += (z1 - z0 - 0.3) / Math.max(1, Math.round((z1 - z0) / 8))) for (const k of [0.12, depth - 0.12]) b.box(v3(x + dir * k, (levels[0] + top) / 2 + 0.6, z), v3(0.1, (top - levels[0]) / 2 + 1.3, 0.1), IRON, { faces: 'xXzZY', dens: 1 });
  }
}
