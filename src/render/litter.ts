import { Quat, Rng, V3, clamp, cross, v3 } from '../core/math';
import type { LayerName } from '../level/layers';
import type { RGB } from '../level/types';
import type { World } from '../sim/world';
import type { PropItem, PropSet } from './props';

export type Scrap = 'crumb' | 'splinter' | 'shard' | 'rag';
export interface Shape { name: string; layer: LayerName; pos: number[]; nrm: number[]; uv: number[]; idx: number[] }
const MODELS: Record<Scrap, string[]> = { crumb: ['bit-crumb0', 'bit-crumb1'], splinter: ['bit-splinter'], shard: ['bit-shard0', 'bit-shard1'], rag: ['bit-rag'] };

/** Small shapes of rubble, about one meter in size, drawn much smaller. They go into the same file in memory as the furniture, so they get the same light. */
export function shapes(): Shape[] {
  const R = new Rng(31), out: Shape[] = [];
  const make = (name: string, layer: LayerName, pts: V3[], faces: number[][], uv = 0.35, both = false) => {
    const s: Shape = { name, layer, pos: [], nrm: [], uv: [], idx: [] }; for (const f of faces) for (const back of both ? [false, true] : [false]) { const l = back ? [...f].reverse() : f, a = pts[l[0]], n = cross(pts[l[1]].clone().addS(a, -1), pts[l[2]].clone().addS(a, -1)).norm(), b = s.pos.length / 3; for (const i of l) { const p = pts[i]; s.pos.push(p.x, p.y, p.z); s.nrm.push(n.x, n.y, n.z); const ax = Math.abs(n.x) > 0.6 ? 0 : Math.abs(n.y) > 0.6 ? 1 : 2; s.uv.push((ax === 0 ? p.y : p.x) * uv, (ax === 2 ? p.y : p.z) * uv); } for (let i = 1; i + 1 < l.length; i++) s.idx.push(b, b + i, b + i + 1); } out.push(s);
  };
  // broken stone: a twenty-sided body, knocked about
  const g = (1 + Math.sqrt(5)) / 2, I = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]], T = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let k = 0; k < 2; k++) { const sx = R.range(0.42, 0.56), sy = k ? 0.2 : 0.3, sz = R.range(0.3, 0.42); make('bit-crumb' + k, 'marble', I.map(([x, y, z]) => { const m = R.range(0.55, 1.12) / 1.9; return v3(x * m * sx * 2, y * m * sy * 2, z * m * sz * 2); }), T); }
  // a splinter of wood: a long wedge with frayed ends
  { const P = [v3(-0.06, 0, -0.8), v3(0.05, 0.03, -1), v3(-0.1, 0, 0.1), v3(0.09, 0, 0), v3(0.05, 0.11, -0.1), v3(-0.06, 0.1, 0.2), v3(0.02, 0.02, 1), v3(-0.06, 0.05, 0.75)]; make('bit-splinter', 'oak', P, [[0, 4, 1], [0, 2, 5], [0, 5, 4], [1, 4, 3], [0, 1, 3], [0, 3, 2], [2, 7, 5], [5, 7, 6], [5, 6, 4], [4, 6, 3], [3, 6, 2], [2, 6, 7]], 0.5); }
  // a piece of a plate or a pane
  for (let k = 0; k < 2; k++) { const n = 4 + k, h = 0.05, top: V3[] = [], low: V3[] = []; for (let i = 0; i < n; i++) { const a = -((i + R.range(-0.28, 0.28)) / n) * Math.PI * 2, r = R.range(0.35, 0.95); top.push(v3(Math.cos(a) * r, h, Math.sin(a) * r)); low.push(v3(Math.cos(a) * r, 0, Math.sin(a) * r)); } const ring = top.map((_, i) => i); make('bit-shard' + k, 'smooth', [...top, ...low], [ring, ring.map((i) => 2 * n - 1 - i), ...ring.map((i) => [i, i + n, ((i + 1) % n) + n, (i + 1) % n])], 0.2); }
  // paper, cloth and leaves: a bent patch with two sides
  { const P: V3[] = [], F: number[][] = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { const x = (i / 3 - 0.5) * 1.3 * (j === 1 ? 1.15 : R.range(0.75, 1)), z = j - 1; P.push(v3(x, 0.16 * Math.sin(i * 1.7 + j * 0.8) + 0.14 + (i === 3 ? 0.22 : 0), z * R.range(0.6, 0.8))); } for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; F.push([a, a + 1, a + 4, a + 3]); } make('bit-rag', 'fabric', P, F, 0.5, true); }
  return out;
}

interface Bit { it: PropItem; p: V3; v: V3; q: Quat; av: V3; s: number; kind: Scrap; rest: boolean; t: number }
/** Rubble: what shots knock out of walls and furniture falls down, stays on the floor, and blows away when the ship or an explosion comes close. Only a picture, nothing collides with it. */
export class Litter {
  private bits: Bit[] = []; private rng = new Rng(71); private w: World | null = null; private busy = 0; /** share of the full amount */ amount = 1;
  constructor(private set: PropSet) {}
  start(w: World) { this.w = w; for (const b of this.bits) b.it.destroy(); this.bits = []; }
  get count() { return this.bits.length; }

  /** n pieces from p, thrown in direction d. size: in meters. tone: color, multiplied with the picture of the material */
  add(kind: Scrap, p: V3, d: V3, n: number, size: number, tone: RGB, power = 1, spread = 0.1) {
    const w = this.w, R = this.rng; if (!w) return; const most = 900 * this.amount; n = Math.round(n * (0.35 + 0.65 * this.amount));
    for (let i = 0; i < n && this.busy < 320; i++) {
      if (this.bits.length >= most) { let far = -1, fd = -1; for (let k = 0; k < 14; k++) { const j = R.int(this.bits.length), b = this.bits[j]; if (!b.rest) continue; const e = b.p.dist(w.player.p); if (e > fd) { fd = e; far = j; } } if (far < 0) return; this.bits[far].it.destroy(); this.bits[far] = this.bits[this.bits.length - 1]; this.bits.pop(); }
      const o = R.dir(); if (o.dot(d) < 0) o.mul(-1); const it = this.set.item(R.pick(MODELS[kind])), s = size * R.range(0.35, 1.25), k = R.range(0.8, 1.15), v = d.clone().mul(R.range(0.5, 2.4)).addS(o, R.range(0.4, 2.6)).mul(power); v.y += R.range(0, 1.6) * power;
      const b: Bit = { it, p: p.clone().addS(o, spread * R.next()), v, q: Quat.axis(0, 1, 0, R.range(0, 6.3)).mul(Quat.axis(1, 0, 0, R.range(0, 6.3))), av: R.dir().mul(R.range(3, 14)), s, kind, rest: false, t: 0 }; it.tone = [tone[0] * k, tone[1] * k, tone[2] * k]; it.tint(); it.place(b.p, b.q, s); it.light(b.p, 1); this.bits.push(b); this.busy++;
    }
  }
  /** Wind: everything closer than r to c flies away from it. */
  blow(c: V3, r: number, power: number) { const R = this.rng; for (const b of this.bits) { const x = b.p.x - c.x, y = b.p.y - c.y, z = b.p.z - c.z, d2 = x * x + y * y + z * z; if (d2 > r * r || (!b.rest && b.t < 0.15)) continue; const d = Math.sqrt(d2) + 0.01, k = ((1 - d / r) * power * (b.kind === 'rag' ? 1.3 : 0.8)) / d; if (k * d < 0.5) continue; if (b.rest) { b.rest = false; this.busy++; } b.t = 0; b.v.set(x * k, Math.abs(y) * k * 0.4 + k * d * R.range(0.25, 0.6), z * k).addS(R.dir(), k * d * 0.3); b.av.copy(R.dir()).mul(4 + k * d * 2); } }

  step(dt: number) {
    const w = this.w; if (!w) return; for (let k = 0; k < 12 && this.bits.length > 900 * this.amount; k++) { const j = this.rng.int(this.bits.length), b = this.bits[j]; if (!b.rest || b.p.dist(w.player.p) < 6) continue; b.it.destroy(); this.bits[j] = this.bits[this.bits.length - 1]; this.bits.pop(); } /* the automatic quality wants less */ if (!this.busy) return; dt = Math.min(dt, 0.04); const d = v3(); let busy = 0, gone = false;
    for (const b of this.bits) {
      if (b.rest) continue; b.t += dt; const light = b.kind === 'rag', wet = w.depth(b.p) > 0; b.v.y -= (light ? 4.5 : 9.8) * (wet ? 0.2 : 1) * dt; b.v.mul(Math.exp(-(light ? 2.4 : 0.25) * (wet ? 3 : 1) * dt)); const l = b.v.len(), r = b.s * (b.kind === 'crumb' ? 0.3 : 0.06);
      if (l > 1e-3 && w.bvh.cast(b.p, d.copy(b.v).mul(1 / l), l * dt + r) && !w.bvh.hitBack) {
        const n = w.bvh.hitN, vn = b.v.dot(n); b.p.addS(d, Math.max(0, w.bvh.hitT - r)); if (vn < 0) b.v.addS(n, -vn * (light ? 1 : 1.32)); b.v.mul(0.66); b.av.mul(0.6);
        if (n.y > 0.55 && (b.v.len() < 0.75 || light || b.t > 5)) { b.rest = true; if (b.kind !== 'crumb') { const x = n.z, z = -n.x, a = Math.acos(clamp(n.y, -1, 1)), h = Math.hypot(x, z); b.q.copy((h > 1e-3 ? Quat.axis(x / h, 0, z / h, a) : new Quat()).mul(Quat.axis(0, 1, 0, this.rng.range(0, 6.3)))); } b.it.place(b.p, b.q, b.s); b.it.light(b.p, 1); continue; }
      } else b.p.addS(b.v, dt);
      const a = b.av.len(); if (a > 0.05) { const u = b.av; b.q.copy(Quat.axis(u.x / a, u.y / a, u.z / a, Math.min(a, 20) * dt).mul(b.q)).norm(); } b.it.place(b.p, b.q, b.s); b.it.light(b.p, dt * 0.4); if (b.t > 14 || b.p.y < -400) { gone = true; b.t = 99; } busy++;
    }
    this.busy = busy; if (gone) this.bits = this.bits.filter((b) => { if (b.t < 99) return true; b.it.destroy(); this.busy--; return false; });
  }
}
