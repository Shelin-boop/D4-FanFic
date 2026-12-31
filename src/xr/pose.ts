import * as pc from 'playcanvas';
import { Quat, V3, v3 } from '../core/math';

/** One controller, in the space of the room the player stands in. */
export class Hand {
  on = false; p = v3(); q = new Quat(); /** where it points */ rp = v3(); rq = new Quat();
  x = 0; y = 0; trigger = 0; grip = 0; private b: boolean[] = []; private was: boolean[] = []; private since: number[] = []; pad: Gamepad | null = null;
  constructor(public side: 'left' | 'right') {}
  read(pad: Gamepad | null, now: number) {
    this.pad = pad; [this.b, this.was] = [this.was, this.b]; const n = pad?.buttons ?? [];
    this.trigger = n[0]?.value ?? 0; this.grip = n[1]?.value ?? 0; for (let i = 0; i < 6; i++) { this.b[i] = i < 2 ? (n[i]?.value ?? 0) > 0.5 : !!n[i]?.pressed; if (this.b[i] && !this.was[i]) this.since[i] = now; }
    const a = pad?.axes ?? [], k = a.length >= 4 ? 2 : 0, dz = (v: number) => { const m = Math.abs(v); return m < 0.18 ? 0 : (Math.sign(v) * (m - 0.18)) / 0.82; }; this.x = dz(a[k] ?? 0); this.y = dz(a[k + 1] ?? 0);
  }
  /** 0 trigger, 1 grip, 3 stick, 4 lower button, 5 upper button */
  down(i: number) { return !!this.b[i]; }
  hit(i: number) { return !!this.b[i] && !this.was[i]; }
  up(i: number) { return !this.b[i] && !!this.was[i]; }
  held(i: number, now: number) { return this.b[i] ? (now - (this.since[i] ?? now)) / 1000 : 0; }
  buzz(v: number, ms: number) { const h: any = (this.pad as any)?.hapticActuators?.[0] ?? (this.pad as any)?.vibrationActuator; try { if (h?.pulse) void h.pulse(Math.min(1, v), ms); } catch { /* not every controller can */ } }
  /** Forgets presses, so that the click that closed a menu does not fire a gun. */
  calm() { for (let i = 0; i < 6; i++) this.was[i] = this.b[i]; }
}

const set = (p: V3, q: Quat, t: XRRigidTransform) => { p.set(t.position.x, t.position.y, t.position.z); q.x = t.orientation.x; q.y = t.orientation.y; q.z = t.orientation.z; q.w = t.orientation.w; };
/** Turn around the vertical axis that a rotation contains. */
export const yawOf = (q: Quat) => { const f = q.fwd(); if (Math.abs(f.y) > 0.92) { const u = q.up(); const s = f.y > 0 ? -1 : 1; return Math.atan2(-u.x * s, -u.z * s); } return Math.atan2(-f.x, -f.z); };

/** Reads head and controllers once per picture. */
export class Tracking {
  head = v3(0, 1.65, 0); headQ = new Quat(); hands = [new Hand('left'), new Hand('right')]; seen = false; resets = 0; private space: XRReferenceSpace | null = null;
  read(frame: XRFrame, space: XRReferenceSpace) {
    if (space !== this.space) { this.space = space; space.addEventListener?.('reset', () => this.resets++); }
    const pose = frame.getViewerPose(space); if (pose) { set(this.head, this.headQ, pose.transform); this.seen = true; }
    const now = performance.now(); for (const h of this.hands) {
      let src: XRInputSource | null = null; for (const s of frame.session.inputSources) if (s.handedness === h.side && s.gamepad && !s.hand) src = s;
      const grip = src?.gripSpace ? frame.getPose(src.gripSpace, space) : null, ray = src ? frame.getPose(src.targetRaySpace, space) : null; h.on = !!(ray ?? grip);
      if (ray) set(h.rp, h.rq, ray.transform); if (grip) set(h.p, h.q, grip.transform); else if (ray) { h.p.copy(h.rp); h.q.copy(h.rq); } h.read((src?.gamepad as Gamepad | undefined) ?? null, now);
    }
  }
}
void pc;
