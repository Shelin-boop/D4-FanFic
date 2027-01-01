import { Quat, V3, clamp, cross, v3 } from '../core/math';
import { UNDER } from './hats';
import { Kit, Rgb } from './kit';
import { FX } from './textures';
import { Actor, type View } from './view';

/** Which piece a triangle belongs to, by its middle. */
type Cut = (x: number, y: number, z: number, part: string) => number;
const side = (x: number) => (x < 0 ? 0 : 1);
const CUTS: Record<string, Cut> = {
  // hat, head, arms, skirt, front and back of the jacket
  porter: (x, y, z) => (y > 1.235 ? 0 : y > 0.8 ? 1 : y < -0.98 ? 4 : z < 0.55 && y > -0.62 && (Math.abs(x) > 0.86 || (z < -0.62 && Math.abs(x) > 0.5 && x * x + z * z > 0.9)) ? 2 + side(x) : z < 0 ? 5 : 6),
  // hat, wings, watering can, head, shell in two halves
  gardener: (x, y, z, part) => ((part === 'cloth' && y - 0.34 - 0.18 * (z + 0.5) > -0.09 && Math.hypot(x, z + 0.5) < 0.85) || Math.hypot(x + 0.27, y - 0.49, z + 0.74) < 0.21 ? 0 : Math.abs(x) > 0.55 ? 1 + side(x) : y < -0.27 && Math.abs(x) < 0.24 ? 3 : z < -0.34 ? 4 : 5 + side(x)),
  // cap, bell, fans, jacket with tray
  bellhop: (x, y) => (y > 0.5 ? 0 : y > 0.07 ? 1 : Math.abs(x) > 0.42 ? 2 + side(x) : 4),
  // sunshade, head, floats, arms, body
  lifeguard: (x, y, z, part) => (y > 1.75 || (part === 'cloth' && y > 1.3) ? 0 : y > 0.98 && Math.abs(x) < 0.62 ? 1 : y < -0.72 ? 2 + side(x) : Math.abs(x) > 0.36 && y > 0.1 ? 4 + side(x) : z < 0.12 ? 6 : 7),
  // hat, watch, shoulders, coat in four parts
  manager: (x, y, z, part) => (y > 2.2 || (part === 'cloth' && y > 1.85) ? 0 : y > 1.12 ? 1 : y > 0.1 ? 2 + side(x) : z < 0 ? 4 + side(x) : 6),
  // frame with the handles, glasses, shoes, bag in four parts
  finder: (x, y, z) => (y > 0.3 ? 0 : y < -0.72 ? 1 + side(x) : z < -0.44 ? 3 : 4 + side(x) + (z < 0 ? 0 : 2)),
  // cap, head, arms, runners, front and back of the canister
  keeper: (x, y, z, part) => (y > 0.9 && Math.abs(x) < 0.6 && (part === 'cloth' || y > 1.04) ? 0 : y > 0.38 && Math.abs(x) < 0.6 ? 1 : Math.abs(x) > 0.66 ? 2 + side(x) : y < -0.93 ? 4 : z < -0.1 ? 5 : 6),
  // lid, front, back, straps with corners
  trunk: (x, y, z) => (y > 1.085 ? 0 : z < -0.1 ? 1 : z > 0.1 ? 2 : 3 + side(x)),
  // ring in five parts, nose, tail, underside
  tern: (x, y, z) => { const r = Math.hypot(x, z); return r > 1.12 && Math.abs(y) < 0.42 ? Math.floor(((Math.atan2(x, z) / Math.PI + 1) / 2) * 4.999) : y < -0.2 ? 7 : z < -0.1 ? 5 : 6; },
};
CUTS.head = CUTS.porter; CUTS['manager-worn'] = CUTS.manager;
const eighth: Cut = (x, y, z) => (x < 0 ? 0 : 1) + (y < 0 ? 0 : 2) + (z < 0 ? 0 : 4); CUTS.darter = eighth; CUTS.drayhorse = (x, y, z) => (x < 0 ? 0 : 1) + (z < -0.8 ? 0 : z < 0.8 ? 2 : 4) + (y < 0 ? 0 : 6);

const none = () => ({ pos: [] as number[], nrm: [] as number[], uv: [] as number[], col: [] as number[], idx: [] as number[] });
interface Part { name: string; at: V3; r: number }
/** Cuts a finished model into hollow pieces with a dark inside. */
function cut(k: Kit, f: Cut): { kit: Kit; at: V3; r: number }[] {
  const out: { kit: Kit; lo: V3; hi: V3 }[] = [], map = new Map<number, number>();
  for (const [part, b] of Object.entries(k.bufs)) {
    if (!b) continue; const solid = part !== 'glow' && part !== 'glass'; map.clear();
    for (let i = 0; i < b.idx.length; i += 3) {
      const [A, B, C] = [b.idx[i], b.idx[i + 1], b.idx[i + 2]], m = (o: number) => (b.pos[A * 3 + o] + b.pos[B * 3 + o] + b.pos[C * 3 + o]) / 3, n = f(m(0), m(1), m(2), part), p = (out[n] ??= { kit: new Kit(), lo: v3(1e9, 1e9, 1e9), hi: v3(-1e9, -1e9, -1e9) }), t = (p.kit.bufs[part as keyof typeof k.bufs] ??= { pos: [], nrm: [], uv: [], col: [], idx: [] });
      const vert = (j: number, inner: boolean) => {
        const key = (j * 16 + n) * 2 + (inner ? 1 : 0), old = map.get(key); if (old !== undefined) return old; const c = t.pos.length / 3, s = inner ? -0.018 : 0, g = inner ? -1 : 1, x = b.pos[j * 3] + b.nrm[j * 3] * s, y = b.pos[j * 3 + 1] + b.nrm[j * 3 + 1] * s, z = b.pos[j * 3 + 2] + b.nrm[j * 3 + 2] * s;
        t.pos.push(x, y, z); t.nrm.push(b.nrm[j * 3] * g, b.nrm[j * 3 + 1] * g, b.nrm[j * 3 + 2] * g); t.uv.push(b.uv[j * 2], b.uv[j * 2 + 1]); if (inner) t.col.push(b.col[j * 4] * 0.16 + 6, b.col[j * 4 + 1] * 0.16 + 6, b.col[j * 4 + 2] * 0.16 + 6, 255); else t.col.push(b.col[j * 4], b.col[j * 4 + 1], b.col[j * 4 + 2], 255);
        if (!inner) { p.lo.set(Math.min(p.lo.x, x), Math.min(p.lo.y, y), Math.min(p.lo.z, z)); p.hi.set(Math.max(p.hi.x, x), Math.max(p.hi.y, y), Math.max(p.hi.z, z)); } map.set(key, c); return c;
      };
      t.idx.push(vert(A, false), vert(B, false), vert(C, false)); if (solid) t.idx.push(vert(A, true), vert(C, true), vert(B, true));
    }
  }
  return out.filter(Boolean).map(({ kit, lo, hi }) => {
    const at = lo.clone().add(hi).mul(0.5), h = hi.clone().addS(at, -1); for (const b of Object.values(kit.bufs)) for (let i = 0; i < b!.pos.length; i += 3) { b!.pos[i] -= at.x; b!.pos[i + 1] -= at.y; b!.pos[i + 2] -= at.z; }
    const s = [h.x, h.y, h.z].sort((a, b) => a - b); return { kit, at, r: s[0] * 0.65 + s[1] * 0.35 };
  });
}
/** What was in the trunks. */
const CLOTHES: Record<string, [Rgb, Rgb, [number, number][]]> = {
  'cl-shirt': [[0.8, 0.82, 0.86], [0.2, 0.35, 0.6], [[-0.3, -0.42], [0.3, -0.42], [0.29, 0.12], [0.52, -0.08], [0.62, 0.12], [0.3, 0.42], [0.1, 0.38], [-0.1, 0.38], [-0.3, 0.42], [-0.62, 0.12], [-0.52, -0.08], [-0.29, 0.12]]],
  'cl-trunks': [[0.9, 0.35, 0.08], [0.95, 0.85, 0.6], [[-0.34, -0.25], [-0.04, -0.25], [0, 0], [0.04, -0.25], [0.34, -0.25], [0.26, 0.26], [-0.26, 0.26]]],
  'cl-towel': [[0.1, 0.5, 0.5], [0.85, 0.85, 0.8], [[-0.26, -0.5], [0.26, -0.5], [0.26, 0.5], [-0.26, 0.5]]],
  'cl-sock': [[0.62, 0.05, 0.08], [0.9, 0.88, 0.8], [[-0.09, -0.26], [0.2, -0.26], [0.22, -0.14], [0.08, -0.08], [0.08, 0.28], [-0.09, 0.28]]],
};
function cloth([a, b, o]: [Rgb, Rgb, [number, number][]]) {
  const k = new Kit(); k.uvs = 1; const n = o.length, cy = o.reduce((s, p) => s + p[1], 0) / n;
  // a fan around the middle, a little crumpled, with a stripe
  k.use('cloth', a); const z = (x: number, y: number) => Math.sin(x * 7 + y * 3) * 0.05 + Math.sin(y * 9) * 0.035, P = ([x, y]: [number, number], s: number, d: number) => v3(x * s, cy + (y - cy) * s, z(x * s, y * s) + d);
  for (let i = 0; i < n; i++) { const p = o[i], q = o[(i + 1) % n]; for (const d of [0.008, -0.008]) for (const [s0, s1, c] of [[0, 0.5, a], [0.5, 0.86, a], [0.86, 1, b]] as [number, number, Rgb][]) { k.use('cloth', c); const A = P(p, s0, d), B = P(p, s1, d), C = P(q, s1, d), D = P(q, s0, d); if (d > 0) { k.tri(A, B, C); if (s0) k.tri(A, C, D); } else { k.tri(A, C, B); if (s0) k.tri(A, D, C); } } }
  return k;
}

interface Bit { a: Actor; p: V3; q: Quat; v: V3; av: V3; r: number; t: number; drag: number; rest: boolean; smoke: number; s: number; hits: number }
const MAX = 64;
/** Pieces of machines, trunks and ships that fly through the room, bounce and stay for a while. Only a picture: nothing collides with them. */
export class Debris {
  private bits: Bit[] = []; private parts: Record<string, Part[]> = {};
  constructor(private v: View) {}
  build(put: (n: string, k: Kit) => void) { for (const [n, c] of Object.entries(CLOTHES)) put(n, cloth(c)); }
  /** Prepares the pieces of a model that has just been made. */
  cut(n: string, k: Kit, put: (n: string, k: Kit, dark?: number) => void) { const f = CUTS[n]; if (!f) return; this.parts[n] = cut(k, f).map((p, i) => { const name = `${n}~${i}`; put(name, p.kit, 0); return { name, at: p.at, r: p.r }; });
    // the same machine without its hat: piece 0 is missing, something else is there instead
    const u = UNDER[n]; if (!u) return; const b = new Kit(), t = u(); put(n + '-top', t); const [top] = cut(t, () => 0); put(n + '-under', top.kit, 0);
    for (const [part, s] of Object.entries(k.bufs) as [keyof Kit['bufs'], NonNullable<Kit['bufs'][keyof Kit['bufs']]>][]) {
      const d = (b.bufs[part] = none()), map = new Map<number, number>(), m = (i: number, o: number) => (s.pos[s.idx[i] * 3 + o] + s.pos[s.idx[i + 1] * 3 + o] + s.pos[s.idx[i + 2] * 3 + o]) / 3;
      const vert = (j: number) => { let c = map.get(j); if (c === undefined) { c = d.pos.length / 3; map.set(j, c); for (let o = 0; o < 3; o++) { d.pos.push(s.pos[j * 3 + o]); d.nrm.push(s.nrm[j * 3 + o]); } d.uv.push(s.uv[j * 2], s.uv[j * 2 + 1]); for (let o = 0; o < 4; o++) d.col.push(s.col[j * 4 + o]); } return c; };
      for (let i = 0; i < s.idx.length; i += 3) if (f(m(i, 0), m(i, 1), m(i, 2), part)) d.idx.push(vert(s.idx[i]), vert(s.idx[i + 1]), vert(s.idx[i + 2]));
    }
    for (const [part, s] of Object.entries(t.bufs) as [keyof Kit['bufs'], NonNullable<Kit['bufs'][keyof Kit['bufs']]>][]) { const d = (b.bufs[part] ??= none()), c = d.pos.length / 3; for (const x of ['pos', 'nrm', 'uv', 'col'] as const) for (const v of s[x]) d[x].push(v); for (const i of s.idx) d.idx.push(i + c); }
    put(n + '-bare', b, 0); this.parts[n + '-bare'] = [{ name: n + '-under', at: top.at, r: top.r }, ...this.parts[n].slice(1)];
  }
  /** One piece flies off, the rest stays: the hat. */
  lose(model: string, p: V3, q: Quat, v: V3, s = 1) { const x = this.parts[model]?.[0]; if (x) this.add(x.name, q.rot(x.at.clone().mul(s)).add(p), q, v.clone().mul(0.5).add(v3(0, 6.5, 0)).addS(this.v.rng.dir(), 2.4), x.r, { s, spin: 6, drag: 0.8, life: 12 }); }
  clear() { for (const b of this.bits) b.a.destroy(); this.bits = []; }

  add(model: string, p: V3, q: Quat, v: V3, r: number, o: { spin?: number; drag?: number; smoke?: number; s?: number; life?: number } = {}) {
    const V = this.v, m = V.models[model]; if (!m) return; if (this.bits.length >= MAX) { const old = this.bits.findIndex((b) => b.rest), i = old < 0 ? 0 : old; this.bits[i].a.destroy(); this.bits.splice(i, 1); }
    const a = new Actor(V, m, V.root), s = o.s ?? 1; a.e.setLocalScale(s, s, s); a.place(p, q); this.bits.push({ a, p: p.clone(), q: q.clone(), v: v.clone(), av: V.rng.dir().mul(o.spin ?? 6), r: r * s, t: (o.life ?? 40) * V.rng.range(0.85, 1.2), drag: o.drag ?? 0.15, rest: false, smoke: o.smoke ?? 0, s, hits: 0 });
  }
  /** A model breaks into its pieces. power: m/s away from the middle */
  burst(model: string, p: V3, q: Quat, v: V3, power: number, s = 1, look = model) {
    const l = this.parts[model]; if (!l) return; const R = this.v.rng; void look;
    l.forEach((x, i) => { const o = q.rot(x.at.clone().mul(s)), hat = i === 0 && model !== 'tern' && model !== 'trunk', d = o.clone().norm().addS(R.dir(), 0.45); if (hat) d.y += 0.9; this.add(x.name, o.add(p), q, v.clone().mul(0.6).addS(d, power * R.range(0.6, 1.25)), x.r, { s, spin: hat ? 5 : R.range(4, 9), drag: hat ? 0.9 : 0.15, smoke: hat ? 0 : R.range(0.3, 1.6) }); });
  }
  clothes(p: V3, v: V3, n = 4) { const R = this.v.rng, l = Object.keys(CLOTHES); for (let i = 0; i < n; i++) this.add(l[R.int(l.length)], p.clone().addS(R.dir(), 0.4), Quat.look(R.dir()), v.clone().addS(R.dir(), R.range(2, 6)).add(v3(0, 2.5, 0)), 0.1, { drag: 1.9, spin: R.range(1.5, 4), life: 8 }); }

  /** An explosion or the ship close by. */
  blow(c: V3, r: number, power: number) { for (const b of this.bits) { const d = b.p.dist(c); if (d > r || (!b.rest && b.hits < 1)) continue; const k = (1 - d / r) * power; if (k < 0.6) continue; b.rest = false; b.v.copy(b.p).addS(c, -1).norm().mul(k).add(v3(0, k * 0.5, 0)); b.av.copy(this.v.rng.dir()).mul(2 + k); } }

  step(dt: number, emit: boolean) {
    if (!this.bits.length) return; const V = this.v, w = V.w, R = V.rng; dt = Math.min(dt, 0.05);
    for (const b of this.bits) {
      b.t -= dt; if (b.t < 0.6) { const s = b.s * clamp(b.t / 0.6, 0.02, 1); b.a.e.setLocalScale(s, s, s); if (b.rest) b.p.y -= dt * 0.25; }
      if (!b.rest) {
        const wet = w.depth(b.p) > 0; b.v.y -= (wet ? 2.2 : 11) * dt; b.v.mul(Math.exp(-(b.drag + (wet ? 1.6 : 0)) * dt)); const sp = b.v.len(), step = sp * dt;
        if (step > 1e-4 && w.bvh.ray(b.p.x, b.p.y, b.p.z, b.v.x / sp, b.v.y / sp, b.v.z / sp, step + b.r) && !w.bvh.hitBack) {
          const n = w.bvh.hitN.clone(), vn = b.v.dot(n), go = Math.max(0, w.bvh.hitT - b.r); b.p.addS(b.v, go / sp); if (vn < 0) { b.v.addS(n, -vn * (b.drag > 1 ? 1.02 : 1.34)); b.v.mul(0.74); b.av.lerp(cross(n, b.v).mul(1 / Math.max(0.25, b.r)), 0.6); if (-vn > 4 && b.drag < 0.5 && b.hits < 3) { b.hits++; V.fx.sparks(b.p.clone().addS(n, -b.r * 0.8), n, 5, 7, 0.8, 4, 2); } }
          if (n.y > 0.6 && b.v.len() < 1.1) { b.rest = true; b.v.set(0, 0, 0); }
        } else b.p.addS(b.v, dt);
        const a = Math.min(18, b.av.len()); if (a > 0.05) { const u = b.av.clone().norm(); b.q.copy(Quat.axis(u.x, u.y, u.z, a * dt).mul(b.q)).norm(); } b.av.mul(Math.exp(-(b.drag > 1 ? 0.8 : 0.25) * dt));
        if (b.smoke > 0) { b.smoke -= dt; if (emit) { V.fx.add({ cell: FX.smoke, p: b.p.clone().addS(R.dir(), b.r * 0.4), v: v3(0, 0.6, 0), life: 0.9, s0: 0.15, s1: 0.65, r: 0.1, g: 0.09, b: 0.085, a: 0.42 }); if (R.next() < 0.4) V.fx.add({ cell: FX.spark, p: b.p, v: R.dir().mul(2), life: 0.35, s0: 0.03, s1: 0.01, r: 4, g: 1.8, b: 0.5, grav: 6, streak: 0.04 }); } }
        b.a.place(b.p, b.q);
      } else if (b.t < 0.6) b.a.place(b.p, b.q);
      const k = clamp(b.smoke * 1.2, 0, 1) * (0.4 + 0.6 * Math.abs(Math.sin(V.t * 37 + b.r * 50))); b.a.lamp([k, k * 0.5, k * 0.4]); b.a.light(b.p, b.rest ? dt * 0.2 : dt);
    }
    for (const b of this.bits) if (b.t <= 0) b.a.destroy(); this.bits = this.bits.filter((b) => b.t > 0);
  }
}
