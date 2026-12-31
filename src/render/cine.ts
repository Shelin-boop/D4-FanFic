import { Quat, V3, clamp, smooth, v3 } from '../core/math';
import type { Key, P3, Scene, Shot } from '../scenes/types';
import type { Speech } from '../story/speech';
import type { World } from '../sim/world';
import type { View } from './view';

const vec = (p: P3) => v3(p[0], p[1], p[2]);
/** Smooth way through keys with uneven times (cubic Hermite, tangents from the neighbors). */
export function along(keys: Key[], t: number, get: (k: Key) => V3): V3 {
  if (keys.length === 1) return get(keys[0]); let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], h = Math.max(1e-3, b.t - a.t), u = clamp((t - a.t) / h, 0, 1), A = get(a), B = get(b);
  const slope = (k: number) => { const l = keys[Math.max(0, k - 1)], r = keys[Math.min(keys.length - 1, k + 1)]; return k === 0 || k === keys.length - 1 ? v3() : get(r).sub(get(l)).mul(1 / Math.max(1e-3, r.t - l.t)); };
  const two = keys.length === 2; // only two keys: constant speed with soft ends
  if (two) { const s = u * u * (3 - 2 * u) * 0.5 + u * 0.5; return A.lerp(B, s); }
  const m0 = slope(i), m1 = slope(i + 1), u2 = u * u, u3 = u2 * u;
  return A.mul(2 * u3 - 3 * u2 + 1).addS(m0, (u3 - 2 * u2 + u) * h).addS(B, -2 * u3 + 3 * u2).addS(m1, (u3 - u2) * h);
}
const num = (keys: Key[], t: number, get: (k: Key) => number) => { let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++; const a = keys[i], b = keys[i + 1] ?? a; return get(a) + (get(b) - get(a)) * smooth(a.t, b.t || a.t + 1e-3, t); };

export interface CineOut { fade(v: number): void; title(text: string | null, sub?: string): void; bars(on: boolean): void; /** a question on the screen, the sequence waits */ ask(id: string, done: (i: number) => void): void }

/** Plays a sequence in the running engine. The world stands still meanwhile. */
export class Cine {
  private i = -1; private t = 0; private ran = 0; private said = 0; private acts: { a: ReturnType<View['actor']>; way: Key[] }[] = []; done = false; private steps: [number, (w: World) => void][] = [];
  constructor(private scene: Scene, private view: View, private world: World, private speech: Speech, private out: CineOut, private onEnd: () => void) { speech.clear(); out.bars(true); view.cineOn(true); this.next(); }
  private get shot(): Shot { return this.scene.shots[this.i]; }

  private next() {
    for (const x of this.acts) x.a.destroy(); this.acts.length = 0; this.i++; this.t = 0; this.ran = 0; this.said = 0; this.out.title(null);
    if (this.i >= this.scene.shots.length) { this.finish(); return; }
    const s = this.shot; this.steps = [...(s.do ?? [])].sort((a, b) => a[0] - b[0]); this.out.fade(s.fadeIn ? 1 : 0);
    for (const d of s.actors ?? []) { const a = this.view.actor(d.model); if (d.scale) a.e.setLocalScale(d.scale, d.scale, d.scale); this.acts.push({ a, way: d.way }); }
  }
  private finish() { if (this.done) return; this.done = true; for (const x of this.acts) x.a.destroy(); this.acts.length = 0; this.out.fade(0); this.out.title(null); this.out.bars(false); this.view.cineOn(false); this.onEnd(); }

  /** Everything the sequence changes in the world happens at once, in order. */
  skip() {
    if (this.done) return; this.speech.clear();
    for (let k = this.ran; k < this.steps.length; k++) this.steps[k][1](this.world);
    for (let i = this.i + 1; i < this.scene.shots.length; i++) for (const [, f] of [...(this.scene.shots[i].do ?? [])].sort((a, b) => a[0] - b[0])) f(this.world);
    this.finish();
  }

  frame(dt: number) {
    if (this.done) return; const s = this.shot, lines = s.lines ?? []; this.t += dt; const t = this.t;
    while (this.ran < this.steps.length && this.steps[this.ran][0] <= t) this.steps[this.ran++][1](this.world);
    while (this.said < lines.length && lines[this.said][0] <= t) this.speech.say(lines[this.said++][1], 'cutscene');
    const waiting = this.said < lines.length || this.speech.busy, end = t >= s.dur && !waiting && this.ran >= this.steps.length;
    // the camera reaches its last point with the end of the shot, a late line only holds it there
    const p = v3(), look = v3(); let fov = s.fov ?? 50, roll = 0;
    if (s.follow) { const pl = this.world.player; p.copy(pl.q.rot(vec(s.follow.p)).add(pl.p)); look.copy(pl.q.rot(vec(s.follow.look)).add(pl.p)); } else { p.copy(along(s.cam, t, (k) => vec(k.p))); look.copy(along(s.cam, t, (k) => vec(k.look))); if (s.cam.some((k) => k.roll)) roll = num(s.cam, t, (k) => k.roll ?? 0); if (s.cam.some((k) => k.fov)) fov = num(s.cam, t, (k) => k.fov ?? fov); }
    const q = Quat.look(look.sub(p).norm()); if (roll) q.mul(Quat.axis(0, 0, 1, roll));
    this.view.eye = { p, q, fov };
    for (const { a, way } of this.acts) { const at = along(way, t, (k) => vec(k.p)), to = along(way, t, (k) => vec(k.look)), aq = Quat.look(to.sub(at).norm()), r = way.some((k) => k.roll) ? num(way, t, (k) => k.roll ?? 0) : 0; if (r) aq.mul(Quat.axis(0, 0, 1, r)); a.place(at, aq); a.light(at, dt); }
    const left = Math.max(0, s.dur - t), dark = Math.max(s.fadeIn ? 1 - t / s.fadeIn : 0, s.fadeOut && !waiting ? 1 - left / s.fadeOut : 0); this.out.fade(clamp(dark, 0, 1));
    if (s.title) { const on = t >= s.title.t && t < s.title.t + s.title.dur; this.out.title(on ? s.title.text : null, s.title.sub); }
    if (end) this.next();
  }
}
