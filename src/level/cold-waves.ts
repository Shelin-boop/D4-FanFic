import { Quat, V3, clamp, v3 } from '../core/math';
import type { Enemy } from '../sim/enemy';
import type { Thing, World } from '../sim/world';
import type { ThingDef } from './types';

/**
 * A struck bell sends out a ring in its color. Machines lose their balance when it reaches them, icicles tremble, and in a fight
 * the nearest ones come down. Nobody explains it. The ring does nothing to the ship, and nothing to the tone lock.
 */
/** how far it reaches, and how fast it runs */ const REACH = 15.5, FAST = 21, DIZZY = 2;
/** the eight-sided room around the bells */ const C = v3(0, 0, -135), ROOM = 17, FLOOR = -38, LAYER = 0.62, OFF = v3(0, -60, 0);
interface Trace { t: Thing; /** middle of the circle, and how far this wall is from the bell */ p: V3; d: number }
interface Wave { bell: Thing; from: V3; r: number; on: boolean; fight: boolean; ring: Thing; traces: Trace[]; done: Set<unknown>; /** icicles it has brought down */ drops: number }
interface Shaken { t: Thing; x: number; z: number; k: number; fall: number }

/** icicles that hang from the ceiling right above the fight: angle in degrees, distance, big or small */
const ICE: [number, number, number][] = [[22, 7, 1], [63, 6.4, 0], [112, 6.6, 0], [152, 7.2, 1], [205, 6.8, 0], [243, 6.5, 1], [296, 6.3, 1], [332, 7, 0]];

export function waveDefs(): ThingDef[] {
  const no = { r: 0.01 }, things: ThingDef[] = [];
  for (let i = 0; i < 4; i++) for (let k = 0; k < 5; k++) things.push({ id: `wave${i}${k}`, p: OFF, shape: no, solid: false, model: k ? 'wavelow' : 'wavering', glow: 0, visible: false });
  ICE.forEach(([deg, r, big], i) => { const a = (deg / 180) * Math.PI, l = big ? 5 : 3, top = -9 - ((r - 5) / 5) * 1.6 + 0.25; things.push({ id: 'bellice' + i, p: v3(C.x + Math.sin(a) * r, top - l / 2, C.z + Math.cos(a) * r), shape: { h: v3(0.5, l / 2, 0.5) }, solid: false, model: 'icicle' + big, data: { ice: true, len: l } }); });
  return things;
}

export class BellWaves {
  private waves: Wave[] = []; private ice: Thing[]; private shaken: Shaken[] = [];
  /** loosen: an icicle comes down. tint: color of bell i */
  constructor(private w: World, bells: Thing[], tint: (t: Thing, i: number) => void, private loosen: (t: Thing) => void) {
    this.ice = w.things.filter((t) => t.data.ice && Math.hypot(t.p.x - C.x, t.p.z - C.z) < ROOM && t.p.y < 0);
    bells.forEach((bell, i) => {
      const T = [0, 1, 2, 3, 4].map((k) => w.thing(`wave${i}${k}`)), from = bell.p.clone(), out = Math.round((Math.atan2(from.x - C.x, from.z - C.z) / Math.PI) * 4); T.forEach((t) => tint(t, i));
      // a ball that grows cuts a wall in a circle: three walls next to the bell and the floor
      const traces = [-1, 0, 1].map((s, k): Trace => { const a = ((out + s) / 4) * Math.PI, n = v3(Math.sin(a), 0, Math.cos(a)), d = ROOM - LAYER - (from.x - C.x) * n.x - (from.z - C.z) * n.z, t = T[1 + k]; t.q = Quat.basis(v3(n.z, 0, -n.x), n, v3(0, -1, 0)); return { t, p: from.clone().addS(n, d), d }; });
      traces.push({ t: T[4], p: v3(from.x, FLOOR + 0.5, from.z), d: from.y - FLOOR - 0.5 }); this.waves.push({ bell, from, r: 0, on: false, fight: false, ring: T[0], traces, done: new Set(), drops: 0 });
    });
  }
  start(i: number, fight: boolean) { const a = this.waves[i]; a.on = true; a.r = 1; a.fight = fight; a.drops = 0; a.done.clear(); }
  private reach(a: Wave, e: Enemy) { const w = this.w; e.stagger(DIZZY, 'pass'); const d = e.p.clone().sub(a.from).norm(); e.v.addS(d, 4); }
  step(dt: number) {
    const w = this.w;
    for (const a of this.waves) {
      if (!a.on) continue; a.r += FAST * dt; const k = a.r / REACH, left = clamp(1.25 - k, 0, 1); const ends = k > 1.25;
      for (const e of w.enemies) if (e.hp > 0 && !a.done.has(e)) { const d = e.p.dist(a.from) - e.def.r; if (d < a.r && d < REACH) { a.done.add(e); this.reach(a, e); } }
      if (k < 1.05) for (const t of this.ice) if (t.visible && !t.data.gone && !a.done.has(t)) { const d = Math.hypot(t.p.x - a.from.x, t.p.z - a.from.z); if (d < a.r && d < 11) { a.done.add(t); this.shake(t, a); } }
      const put = (t: Thing, p: V3, r: number, g: number) => { t.visible = g > 0.06 && r > 0.3; if (t.visible) { t.p.copy(p); t.scale = r; t.glow = g; } };
      put(a.ring, a.from, a.r, Math.min(1, left * 1.3)); for (const c of a.traces) put(c.t, c.p, a.r > c.d ? Math.sqrt(a.r * a.r - c.d * c.d) : 0, Math.min(1, left * 1.6));
      if (ends) { a.on = false; for (const t of [a.ring, ...a.traces.map((c) => c.t)]) t.visible = false; }
    }
    for (let i = this.shaken.length - 1; i >= 0; i--) {
      const s = this.shaken[i]; s.k -= dt; const q = Math.max(0, s.k) * 0.09; if (!s.t.visible || s.t.data.gone) { this.shaken.splice(i, 1); continue; }
      s.t.p.x = s.x + Math.sin(s.k * 71) * q; s.t.p.z = s.z + Math.cos(s.k * 83) * q; if (s.fall > 0 && (s.fall -= dt) <= 0) { s.t.p.x = s.x; s.t.p.z = s.z; this.shaken.splice(i, 1); this.loosen(s.t); } else if (s.k <= 0) this.shaken.splice(i, 1);
    }
  }
  /** It trembles for a second. In a fight the two nearest ones fall, each after a moment that lets the ship get away. */
  private shake(t: Thing, a: Wave) {
    const falls = a.fight && a.drops < 2, old = this.shaken.find((s) => s.t === t); this.w.fx('dust', v3(t.p.x, t.p.y + t.data.len / 2 - 0.3, t.p.z), { size: 0.5 }); if (falls && !old?.fall) a.drops++;
    if (old) { old.k = 1; if (falls && !old.fall) old.fall = 0.45; } else this.shaken.push({ t, x: t.p.x, z: t.p.z, k: 1, fall: falls ? 0.45 : 0 });
  }
}
