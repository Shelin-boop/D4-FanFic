import { V3, v3 } from '../core/math';
import { MATS, type Mat } from '../level/materials';
import type { ShotKind } from '../sim/config';
import type { World } from '../sim/world';
import type { RGB } from '../level/types';
import { CELLS, type Stuff } from './scars';
import { FX } from './textures';
import type { View } from './view';

const NAMES: [RegExp, Stuff][] = [[/hedge|lawn/, 'leaf'], [/snow|sand|soil|gravel|straw$|mint$|vanil|choc/, 'powder'], [/ice|glass|frost/, 'glass'], [/wood|parquet|walnut|deck|case|drawers|print|mural/, 'wood'], [/cloth|carpet|terry|pile|pad$|blanket|insul|rubber/, 'soft']];
export const stuff = (m: Mat | null): Stuff => !m ? 'metal' : m.kind === 'leaf' && m.name === 'leaf' ? 'leaf' : m.metal ? 'metal' : m.emit || m.kind ? 'glass' : (NAMES.find(([r]) => r.test(m.name))?.[1] ?? 'stone');
/** furniture: which holes fit */ const MADE: Record<string, Stuff | undefined> = { leather: 'soft', fabric: 'soft', paper: 'soft', plant: 'soft', wood: 'wood', metal: 'metal', plastic: 'stone', porcelain: 'stone', stone: 'stone', shell: 'stone', coral: 'stone' };
const big0 = (k: ShotKind) => k === 'gauss'; const POWER: Partial<Record<ShotKind, number>> = { cutter: 0.55, gauss: 1, hound: 2, kite: 2.4, bolt: 0.5, thorn: 0.35, spark: 0.4, parcel: 1.6, tip: 0.35, buoy: 1.4, key: 0.5, cork: 0.4 };

/** shots of the player */ const MINE = new Set<ShotKind>(['cutter', 'gauss', 'hound', 'kite', 'cork']);

/** What flies off a wall depends on what it is made of. */
export class Chips {
  private mat: number[] = []; private c = new Float32Array(27);
  constructor(private v: View) {}
  start(w: World) { const b = w.level.b; this.mat = []; for (let i = 0; i < b.triFlag.length; i++) if (b.triFlag[i] & 1) this.mat.push(b.triMat[i]); this.v.scars.start(w, this.mat); }
  /** The surface at p, null for doors and other moving things. */
  private at(p: V3, n: V3): Mat | null { const b = this.v.w.bvh; return b.ray(p.x + n.x * 0.15, p.y + n.y * 0.15, p.z + n.z * 0.15, -n.x, -n.y, -n.z, 0.5) && b.hitT < 0.24 ? MATS[this.mat[b.hitTri]] ?? null : null; }

  /** Something has exploded close to a wall, a floor or a ceiling: soot where it was nearest. */
  burst(p: V3, size: number) {
    this.v.lv.glass.blast(p, 0.9 + size * 0.7);
    const b = this.v.w.bvh, r = 1.1 + size * 1.1; let d = r * r, x = 0, y = 0, z = 0; b.near(p.x, p.y, p.z, r, (_i, X, Y, Z, e) => { if (e < d) { d = e; x = X; y = Y; z = Z; } }); if (d >= r * r) return; const e = Math.sqrt(d), n = e > 0.02 ? v3((p.x - x) / e, (p.y - y) / e, (p.z - z) / e) : null; if (!n || !b.ray(p.x, p.y, p.z, -n.x, -n.y, -n.z, e + 0.1) || b.hitBack) return;
    const N = b.hitN.clone(), c = v3(x, y, z), s = (0.7 + size * 0.75) * (1.15 - 0.55 * (e / r)), R = this.v.fx.rng; if (!this.v.scars.add('blast', stuff, c, N, s, 0)) return;
    // pieces are knocked out of the wall around the place
    for (let i = 0; i < 2 + size * 1.6 && e < r * 0.75; i++) { const o = R.dir(); o.addS(N, -o.dot(N)); const q = c.clone().addS(o, s * 0.6), m = this.at(q, N); if (!m || b.hitN.dot(N) < 0.95) continue; const k = stuff(m); if (k !== 'glass' && k !== 'leaf') this.v.scars.add(k, stuff, q, N, R.range(0.25, 0.6), 0.5); this.crumbs(q, N, k, m, 3 + size * 2, 1.5); }
  }
  /** The hull along a wall. v: speed along it */
  scrape(p: V3, n: V3, v: V3) { const a = v.clone().addS(n, -v.dot(n)), l = a.len(); if (l < 3) return; const m = this.at(p, n); if (m && stuff(m) !== 'leaf') this.v.scars.add('scrape', stuff, p, n, Math.min(1.5, 0.45 + l * 0.045), 0, a); }
  /** A shot hits furniture: a hole in it, and something flies off. */
  thing(p: V3, n: V3, kind: ShotKind) {
    const k = POWER[kind]; if (!k) return; const big = kind === 'gauss', q = this.v.props.hit(p, n, big ? 0.4 : 0.25, (w) => { const s = MADE[w]; return s ? CELLS[big && s !== 'powder' ? s + 'Big' : s] : []; }); if (!q) return; const s = MADE[q.kind.what]; if (!s || q.soft) return;
    const t = q.tint ?? [1, 1, 1], f = this.v.fx, R = f.rng, b: RGB = s === 'wood' ? [1.1, 1, 0.9] : [0.55 * t[0], 0.5 * t[1], 0.45 * t[2]], o = p.clone().addS(n, 0.06); if (s !== 'metal') this.v.litter.add(s === 'wood' ? 'splinter' : s === 'soft' ? 'rag' : 'shard', o, n, big ? 4 : 1.6, s === 'wood' ? 0.1 : 0.05, b, big ? 1.2 : 0.9);
    f.add({ cell: FX.smoke, p: o, v: n.clone().addS(R.dir(), 0.5), life: R.range(0.6, 1.1), s0: 0.12, s1: 0.5 * (big ? 1.5 : 1), vr: R.range(-0.6, 0.6), r: b[0] * 0.5, g: b[1] * 0.45, b: b[2] * 0.4, a: 0.3, drag: 2.4, grav: -0.05 });
  }
  /** What falls down and stays on the floor. */
  private crumbs(p: V3, n: V3, s: Stuff, m: Mat, count: number, power: number) {
    const L = this.v.litter, a = m.albedo, c = (k: number, lift: number) => a.map((x) => x * k + lift) as [number, number, number], o = p.clone().addS(n, 0.08);
    if (s === 'stone') L.add('crumb', o, n, count, 0.085 * power, c(0.9, 0.16), power); else if (s === 'wood') L.add('splinter', o, n, count, 0.13 * power, [1.1, 1, 0.9], power); else if (s === 'glass') L.add('shard', o, n, count, 0.06 * power, [0.55, 0.72, 0.76], power);
    else if (s === 'soft') L.add('rag', o, n, count * 0.5, 0.07 * power, c(1, 0.02), power * 0.7); else if (s === 'leaf') L.add('rag', o, n, count * 0.8, 0.07 * power, c(1, 0.02), power * 0.6);
  }
  kind(p: V3, n: V3) { return stuff(this.at(p, n)); }
  /** Returns how many sparks fit to this surface. */
  hit(p: V3, n: V3, kind: ShotKind, hot: [number, number, number]) {
    const k = POWER[kind]; if (!k) return 1; const f = this.v.fx, R = f.rng, glass = this.v.lv.glass, lamp = glass.at(p, n); if (lamp) { p = glass.on(lamp, p); if (glass.smash(lamp, p, kind === 'gauss' ? 0.21 : k > 1.2 ? 0.36 : 0.12) && MINE.has(kind)) { const st = this.v.w.stats as { lamps?: number }; st.lamps = (st.lamps ?? 0) + 1; } } const m = lamp ? MATS.find((x) => x.name === 'cool')! : this.at(p, n), s = stuff(m), N = (x: number) => Math.ceil(x * k * f.amount);
    // particles have no light of their own, so they take over the light of the place
    this.v.lv.sample(p, this.c, 1); const lit = (i: number) => Math.min(1, Math.max(0.03, this.c[i] * 0.3)), a = m?.albedo ?? [0.4, 0.4, 0.4], [r, g, b] = [0, 1, 2].map((i) => Math.min(0.9, a[i] * 1.25 + 0.02) * lit(i));
    if (m) this.crumbs(p, n, s, m, big0(kind) ? 7 : 2.4 * Math.min(1, k * 2), big0(kind) ? 1.3 : 1);
    const out = (lo: number, hi: number, up = 0.7) => { const d = R.dir(); if (d.dot(n) < 0) d.mul(-1); return d.addS(n, up).norm().mul(R.range(lo, hi) * (0.8 + k * 0.3)); }, o = p.clone().addS(n, 0.06);
    const dust = (count: number, size: number, alpha: number, life = 1) => { for (let i = 0; i < N(count); i++) f.add({ cell: FX.smoke, p: o, v: out(0.6, 2.6), life: life * R.range(0.7, 1.4), s0: size * 0.4, s1: size * R.range(1.1, 1.9) * (0.7 + k * 0.4), vr: R.range(-0.6, 0.6), r: r * 0.8 + 0.02, g: g * 0.8 + 0.02, b: b * 0.8 + 0.02, a: alpha, drag: 2.4, grav: -0.05 }); };
    const size = kind === 'gauss' ? 0.5 : k > 1.2 ? 1.5 : 0.27, mark = f.mark(p, n, size * (s === 'metal' ? 0.8 : 1), ...hot), big = kind === 'gauss';
    if (m && s !== 'glass' && s !== 'leaf') { mark.soot = false; if (k <= 1.2) this.v.scars.add(big ? (s === 'powder' ? 'powder' : s + 'Big') : s, stuff, p, n, (big ? 0.62 : 0.36) * R.range(0.85, 1.15) * (s === 'soft' ? 0.85 : 1), big || s === 'powder' ? 0.15 : 0.75); } else if (s === 'glass') mark.soot = false;
    if (s === 'stone') { for (let i = 0; i < N(9); i++) f.add({ cell: FX.solid, p: o, v: out(2, 8), life: R.range(0.5, 1.2), s0: R.range(0.012, 0.045), s1: 0.01, vr: R.range(-16, 16), r, g, b, a: 1, drag: 0.4, grav: 9.8 }); dust(3, 0.45, 0.3); return 0.6; }
    if (s === 'wood') { for (let i = 0; i < N(11); i++) f.add({ cell: FX.solid, p: o, v: out(2, 9, 1), life: R.range(0.5, 1.1), s0: R.range(0.008, 0.02), s1: 0.006, r: r + 0.1 * lit(0), g: g + 0.055 * lit(1), b: b + 0.02 * lit(2), a: 1, drag: 1.1, grav: 9, streak: 0.028 }); dust(1.5, 0.4, 0.22); mark.cool = 0.5; return 0.35; }
    if (s === 'metal') { for (let i = 0; i < N(2); i++) f.add({ cell: FX.spark, p: o, v: out(12, 24, 0.2), life: R.range(0.3, 0.7), s0: 0.03, s1: 0.01, r: 5, g: 3, b: 1.3, drag: 0.8, grav: 9, streak: 0.05 }); mark.cool = 0.45; return 1.5; }
    if (s === 'glass') { for (let i = 0; i < N(9); i++) f.add({ cell: FX.shard, p: o, v: out(1.5, 6), life: R.range(0.6, 1.3), s0: R.range(0.02, 0.07), s1: 0.02, vr: R.range(-14, 14), r: 0.25 + 0.5 * lit(0), g: 0.3 + 0.55 * lit(1), b: 0.33 + 0.6 * lit(2), a: 0.55, drag: 0.5, grav: 9.8 }); dust(1, 0.35, 0.16); if (lamp) { mark.s = 0.001; mark.heat = 0; return 0.9; } const c = Math.min(9, 4 + Math.round(k * 3)); mark.cracks = Array.from({ length: c }, (_, i) => [(i / c) * 6.28 + R.range(-0.3, 0.3), R.range(0.8, 1.9), 0.1 + 0.32 * lit(1)] as [number, number, number]); mark.s *= 0.6; return 0.5; }
    if (s === 'soft') { for (let i = 0; i < N(10); i++) f.add({ cell: FX.dot, p: o, v: out(0.8, 3.4), life: R.range(1.2, 2.8), s0: R.range(0.012, 0.04), s1: 0.02, vr: R.range(-3, 3), r: r * 1.2, g: g * 1.2, b: b * 1.2, a: 0.9, drag: 3, grav: 0.9 }); f.smoke(o, 1, 0.3, 0.3, 0.08, 1.8); mark.cool = 0.25; return 0.15; }
    if (s === 'leaf') { for (let i = 0; i < N(10); i++) f.add({ cell: FX.shard, p: o, v: out(1, 5), life: R.range(1.2, 2.6), s0: R.range(0.03, 0.07), s1: 0.03, vr: R.range(-6, 6), r: r * R.range(0.8, 1.7), g: g * R.range(0.9, 1.5), b, a: 1, drag: 2.6, grav: 2.2 }); mark.s = 0.001; mark.heat = 0; return 0.1; }
    for (let i = 0; i < N(16); i++) f.add({ cell: FX.dot, p: o, v: out(1.5, 6, 1.6), life: R.range(0.4, 0.9), s0: R.range(0.01, 0.028), s1: 0.01, r, g, b, a: 1, drag: 1.2, grav: 9.8 }); dust(3.5, 0.6, 0.34); return 0.1;
  }
}
