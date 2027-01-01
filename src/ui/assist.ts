import { sub, v3, type V3 } from '../core/math';
import { SHOTS } from '../sim/config';
import type { Enemy } from '../sim/enemy';
import type { Input, World } from '../sim/world';
import type { Device } from './input';
import type { Settings } from './settings';

const RAD = Math.PI / 180;
/** Gentle aiming help: near a machine the view turns a little slower, and while the player steers or shoots it leans towards the machine. It never aims alone. */
export class Assist {
  private target: Enemy | null = null; private t = 0; private at: V3 = v3();
  apply(w: World, i: Input, l: { yaw: number; pitch: number; roll: number }, dt: number, s: Settings, device: Device) {
    if (s.aim === 'off' || (s.aim === 'pad' && device !== 'pad') || !w.player.alive || dt <= 0) { this.target = null; return; }
    const p = w.player; this.t -= dt; if (this.t <= 0) { this.t = 0.06; this.target = this.find(w); }
    const e = this.target; if (!e || e.hp <= 0) return;
    const { x, y, z } = this.local(w, e); if (z > -1) return;
    const yaw = Math.atan2(x, -z), pitch = Math.atan2(-y, Math.hypot(x, z)), off = Math.hypot(yaw, pitch), size = Math.atan2(e.def.r, -z), near = Math.max(0, 1 - Math.max(0, off - size) / (6 * RAD)); if (near <= 0) return;
    // slower over the target, but never while the player turns away from it quickly
    const slow = 1 - 0.42 * near; i.yaw *= slow; i.pitch *= slow; if (device === 'mouse') { l.yaw *= 1 - 0.25 * near; l.pitch *= 1 - 0.25 * near; }
    const busy = Math.min(1, Math.hypot(i.yaw, i.pitch) * 2 + Math.hypot(i.side, i.lift) * 0.8 + (i.fire ? 0.6 : 0)); if (busy < 0.05 || off < size * 0.25) return;
    const pull = (v: number, stick: number) => (stick * v < -0.02 && Math.abs(stick) > 0.35 ? 0 : Math.sign(v) * Math.min(Math.abs(v) * 5, 0.55) * near * busy * dt);
    l.yaw += pull(yaw, i.yaw); l.pitch += pull(pitch, i.pitch); void p;
  }
  /** Where a shot has to go, seen from the ship: the machine moves on while the shot flies. */
  private local(w: World, e: Enemy) { const p = w.player, d = e.p.dist(p.p), v = SHOTS[p.gun === 'magnum' ? 'cork' : p.gun]?.speed ?? 200; return p.q.unrot(this.at.copy(e.p).addS(e.v, Math.min(0.6, d / v)).sub(p.p)); }
  private find(w: World) {
    const p = w.player, f = p.q.fwd(); let best: Enemy | null = null, bs = 0;
    for (const e of w.enemies) { if (e.hp <= 0) continue; const d = sub(e.p, p.p), n = d.len(); if (n > 95 || n < 2) continue; const c = d.dot(f) / n; if (c < Math.cos(11 * RAD)) continue; const s = c * 10 - n * 0.004 + (e === this.target ? 0.02 : 0); if (s > bs && w.bvh.clear(p.p, e.p)) { bs = s; best = e; } }
    return best;
  }
}
