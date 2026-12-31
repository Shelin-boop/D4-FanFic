import { V3, v3 } from '../core/math';
import { MATS, type Mat } from '../level/materials';
import type { ShotKind } from '../sim/config';
import type { World } from '../sim/world';
import { FX } from './textures';
import type { View } from './view';

type Stuff = 'stone' | 'wood' | 'metal' | 'glass' | 'soft' | 'leaf' | 'powder';
const NAMES: [RegExp, Stuff][] = [[/hedge|lawn/, 'leaf'], [/snow|sand|soil|gravel|straw$|mint$|vanil|choc/, 'powder'], [/ice|glass|frost/, 'glass'], [/wood|parquet|walnut|deck|case|drawers|print|mural/, 'wood'], [/cloth|carpet|terry|pile|pad$|blanket|insul|rubber/, 'soft']];
const stuff = (m: Mat | null): Stuff => !m ? 'metal' : m.kind === 'leaf' && m.name === 'leaf' ? 'leaf' : m.metal ? 'metal' : m.emit || m.kind ? 'glass' : (NAMES.find(([r]) => r.test(m.name))?.[1] ?? 'stone');
const POWER: Partial<Record<ShotKind, number>> = { cutter: 0.55, gauss: 1, hound: 2, kite: 2.4, bolt: 0.5, thorn: 0.35, spark: 0.4, parcel: 1.6, tip: 0.35, buoy: 1.4, key: 0.5 };

/** What flies off a wall depends on what it is made of. */
export class Chips {
  private mat: number[] = []; private c = new Float32Array(27);
  constructor(private v: View) {}
  start(w: World) { const b = w.level.b; this.mat = []; for (let i = 0; i < b.triFlag.length; i++) if (b.triFlag[i] & 1) this.mat.push(b.triMat[i]); }
  /** The surface at p, null for doors and other moving things. */
  private at(p: V3, n: V3): Mat | null { const b = this.v.w.bvh; return b.ray(p.x + n.x * 0.15, p.y + n.y * 0.15, p.z + n.z * 0.15, -n.x, -n.y, -n.z, 0.5) ? MATS[this.mat[b.hitTri]] ?? null : null; }

  kind(p: V3, n: V3) { return stuff(this.at(p, n)); }
  /** Returns how many sparks fit to this surface. */
  hit(p: V3, n: V3, kind: ShotKind, hot: [number, number, number]) {
    const k = POWER[kind]; if (!k) return 1; const f = this.v.fx, R = f.rng, m = this.at(p, n), s = stuff(m), N = (x: number) => Math.ceil(x * k * f.amount);
    // particles have no light of their own, so they take over the light of the place
    this.v.lv.sample(p, this.c, 1); const lit = (i: number) => Math.min(1, Math.max(0.03, this.c[i] * 0.3)), a = m?.albedo ?? [0.4, 0.4, 0.4], [r, g, b] = [0, 1, 2].map((i) => Math.min(0.9, a[i] * 1.25 + 0.02) * lit(i));
    const out = (lo: number, hi: number, up = 0.7) => { const d = R.dir(); if (d.dot(n) < 0) d.mul(-1); return d.addS(n, up).norm().mul(R.range(lo, hi) * (0.8 + k * 0.3)); }, o = p.clone().addS(n, 0.06);
    const dust = (count: number, size: number, alpha: number, life = 1) => { for (let i = 0; i < N(count); i++) f.add({ cell: FX.smoke, p: o, v: out(0.6, 2.6), life: life * R.range(0.7, 1.4), s0: size * 0.4, s1: size * R.range(1.1, 1.9) * (0.7 + k * 0.4), vr: R.range(-0.6, 0.6), r: r * 0.8 + 0.02, g: g * 0.8 + 0.02, b: b * 0.8 + 0.02, a: alpha, drag: 2.4, grav: -0.05 }); };
    const mark = f.mark(p, n, (kind === 'gauss' ? 0.5 : k > 1.2 ? 1.5 : 0.27) * (s === 'metal' ? 0.8 : 1), ...hot);
    if (s === 'stone') { for (let i = 0; i < N(9); i++) f.add({ cell: FX.solid, p: o, v: out(2, 8), life: R.range(0.5, 1.2), s0: R.range(0.012, 0.045), s1: 0.01, vr: R.range(-16, 16), r, g, b, a: 1, drag: 0.4, grav: 9.8 }); dust(3, 0.45, 0.3); return 0.6; }
    if (s === 'wood') { for (let i = 0; i < N(11); i++) f.add({ cell: FX.solid, p: o, v: out(2, 9, 1), life: R.range(0.5, 1.1), s0: R.range(0.008, 0.02), s1: 0.006, r: r + 0.1 * lit(0), g: g + 0.055 * lit(1), b: b + 0.02 * lit(2), a: 1, drag: 1.1, grav: 9, streak: 0.028 }); dust(1.5, 0.4, 0.22); mark.cool = 0.5; return 0.35; }
    if (s === 'metal') { for (let i = 0; i < N(2); i++) f.add({ cell: FX.spark, p: o, v: out(12, 24, 0.2), life: R.range(0.3, 0.7), s0: 0.03, s1: 0.01, r: 5, g: 3, b: 1.3, drag: 0.8, grav: 9, streak: 0.05 }); mark.cool = 0.45; return 1.5; }
    if (s === 'glass') { for (let i = 0; i < N(9); i++) f.add({ cell: FX.shard, p: o, v: out(1.5, 6), life: R.range(0.6, 1.3), s0: R.range(0.02, 0.07), s1: 0.02, vr: R.range(-14, 14), r: 0.25 + 0.5 * lit(0), g: 0.3 + 0.55 * lit(1), b: 0.33 + 0.6 * lit(2), a: 0.55, drag: 0.5, grav: 9.8 }); dust(1, 0.35, 0.16); const c = Math.min(9, 4 + Math.round(k * 3)); mark.cracks = Array.from({ length: c }, (_, i) => [(i / c) * 6.28 + R.range(-0.3, 0.3), R.range(0.8, 1.9), 0.1 + 0.32 * lit(1)] as [number, number, number]); mark.s *= 0.6; return 0.5; }
    if (s === 'soft') { for (let i = 0; i < N(10); i++) f.add({ cell: FX.dot, p: o, v: out(0.8, 3.4), life: R.range(1.2, 2.8), s0: R.range(0.012, 0.04), s1: 0.02, vr: R.range(-3, 3), r: r * 1.2, g: g * 1.2, b: b * 1.2, a: 0.9, drag: 3, grav: 0.9 }); f.smoke(o, 1, 0.3, 0.3, 0.08, 1.8); mark.cool = 0.25; return 0.15; }
    if (s === 'leaf') { for (let i = 0; i < N(10); i++) f.add({ cell: FX.shard, p: o, v: out(1, 5), life: R.range(1.2, 2.6), s0: R.range(0.03, 0.07), s1: 0.03, vr: R.range(-6, 6), r: r * R.range(0.8, 1.7), g: g * R.range(0.9, 1.5), b, a: 1, drag: 2.6, grav: 2.2 }); mark.s = 0.001; mark.heat = 0; return 0.1; }
    for (let i = 0; i < N(16); i++) f.add({ cell: FX.dot, p: o, v: out(1.5, 6, 1.6), life: R.range(0.4, 0.9), s0: R.range(0.01, 0.028), s1: 0.01, r, g, b, a: 1, drag: 1.2, grav: 9.8 }); dust(3.5, 0.6, 0.34); return 0.1;
  }
}
