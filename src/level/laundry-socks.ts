import { Quat, V3, add, clamp, damp, v3 } from '../core/math';
import type { Thing, World } from '../sim/world';
import type { ThingDef } from './types';

// Lost socks: eight big odd socks on two lines between the shelves. A shot takes one down, two that match fold into a pair
// and move to the shelf NO REGRET. The cash register on the counter counts. Optional, nothing in the chapter depends on it.
const TAU = Math.PI * 2, LINES = [-46.5, -53.4], ROPE = -7.05, AT = [8.1, 10.7, 13.3, 15.9], SHOW = v3(-55.3, -9.9, 12);
/** which pattern hangs where. The two of a pair never share a line */
const ORDER = [[0, 2, 1, 3], [3, 1, 0, 2]];
/** middle of the sock model seen from the cuff, where it hangs */
export const CUFF = v3(0, 0.68, -0.3);
const BIG = 1.35, TILL = v3(-56.64, -14.569, 10.86), TURN = Quat.axis(0, 1, 0, Math.PI / 2), SHELF = [1.92, 3.08, 4.24, 5.4].map((z) => v3(-61.2, -10.33, z));
const sag = (z: number) => ROPE - 0.34 * (1 - ((z - 12) / 5.9) ** 2), onTill = (x: number, y: number, z: number) => add(TILL, TURN.rot(v3(x, y, z)).mul(BIG));
const flagAt = (k: number, up: number) => onTill(-0.405 + k * 0.27, 0.9 + 0.35 * up, 0.02), drawerAt = (k: number) => onTill(0, 0.17, 0.02 + 0.5 * k);
const ease = (u: number) => u * u * (3 - 2 * u), lerp3 = (a: V3, b: V3, t: number) => a.clone().lerp(b, t);

export function sockThings(thing: (id: string, p: V3, shape: ThingDef['shape'], model: string | undefined, o?: Partial<ThingDef>) => void) {
  LINES.forEach((x, i) => {
    thing('sockrope' + i, v3(x, ROPE, 12), { r: 0.05 }, 'sockrope');
    ORDER[i].forEach((k, j) => thing('psock' + (i * 4 + j), v3(x, sag(AT[j]), AT[j]).addS(CUFF, -1), { r: 0.8 }, 'psock' + k));
  });
  for (let k = 0; k < 4; k++) { thing('spair' + k, SHELF[k].clone(), { r: 0.4 }, 'spair' + k, { visible: false }); thing('tillflag' + k, flagAt(k, 0), { r: 0.1 }, 'tillflag' + k, { q: TURN, scale: BIG, visible: false, glow: 0.3 }); }
  thing('grandtill', onTill(0, 0.84, 0), { h: v3(0.68 * BIG, 0.84 * BIG, 0.45 * BIG) }, 'grandtill', { q: TURN, scale: BIG, solid: true }); thing('tilldrawer', drawerAt(0), { r: 0.1 }, 'tilldrawer', { q: TURN, scale: BIG });
}

interface Sock { t: Thing; kind: number; cuff: V3; /** swing and its speed, turn on the line */ a: number; v: number; w: number; /** seconds since it left its place */ u: number; s: 'line' | 'show' | 'back' | 'gone'; from: V3; slot: number }
interface Ball { t: Thing; u: number; to: V3 }

export class Pairs {
  found = 0; /** seconds since the drawer opened */ open = -1;
  private socks: Sock[]; private pick: Sock[] = []; private both = 0; private balls: Ball[] = []; private t = 0; private end = 0; private rattle = 0; private up = [0, 0, 0, 0];
  constructor(private w: World) {
    this.socks = ORDER.flat().map((kind, i) => { const t = w.thing('psock' + i); return { t, kind, cuff: add(t.p, CUFF), a: 0, v: 0, w: 0, u: 0, s: 'line', from: t.p.clone(), slot: 0 }; });
  }
  /** patterns from left to right on the first line, then on the second. For the test. */
  get kinds() { return this.socks.map((s) => s.kind); }

  hit(t: Thing, d: V3) {
    const w = this.w; if (t.id === 'grandtill') { if (this.rattle <= 0) w.use('coins', t.p); this.rattle = 0.5; return; }
    const s = this.socks.find((x) => x.t === t); if (!s) return; s.v += clamp(d.x * 3, -3, 3);
    if (s.s === 'show' && s.u > 1.1 && this.pick.length === 1) { this.pick = []; this.back(s); return; }
    if (s.s !== 'line' || this.pick.length > 1) return;
    s.s = 'show'; s.u = 0; s.from.copy(s.t.p); s.slot = this.pick.length ? -this.pick[0].slot : 1; this.pick.push(s); this.both = 0; w.use('sheet', s.t.p);
  }
  private back(s: Sock) { s.s = 'back'; s.u = 0; s.from.copy(s.t.p); this.w.use('sheet', s.t.p); }

  step(dt: number, near: boolean) {
    if (!near && !this.pick.length && !this.balls.length && !this.end) return;
    const w = this.w; this.t += dt; this.rattle -= dt; for (const s of this.socks) if (s.s !== 'gone') this.move(s, dt);
    const [a, b] = this.pick;
    if (b && a.u > 0.75 && b.u > 0.75) {
      const was = this.both; this.both += dt;
      if (a.kind !== b.kind) { if (was === 0) w.use('cloth', SHOW); if (this.both > 0.95) { this.pick = []; this.back(a); this.back(b); } }
      else if (this.both > 0.62) {
        a.s = b.s = 'gone'; a.t.visible = b.t.visible = false; this.pick = []; const t = w.thing('spair' + a.kind); t.visible = true; t.p.copy(SHOW); this.balls.push({ t, u: 0, to: SHELF[this.found] });
        this.found++; w.use('deskbell', w.thing('grandtill').p); w.fx('dust', SHOW, { size: 0.2 });
      }
    }
    for (const b of this.balls) {
      b.u += dt; const e = ease(clamp((b.u - 0.7) / 0.95, 0, 1)), pop = Math.max(0, 1 - b.u / 0.35); b.t.p = lerp3(SHOW, b.to, e); b.t.p.y += Math.sin(e * Math.PI) * 1.6;
      b.t.scale = 0.999 + 0.45 * pop * Math.abs(Math.cos(b.u * 16)); b.t.q = Quat.axis(0, 1, 0, -0.66 + (1 - e) * (7 - b.u * 3));
      if (e === 1) { b.t.p.copy(b.to); b.t.scale = 1; w.use('sack-hit', b.to); w.fx('dust', b.to, { size: 0.15 }); if (this.found === 4 && this.balls.length === 1) this.end = 0.01; }
    }
    this.balls = this.balls.filter((b) => b.u < 1.65);
    for (let k = 0; k < 4; k++) { const f = w.thing('tillflag' + k); this.up[k] += ((k < this.found ? 1 : 0) - this.up[k]) * damp(11, dt); f.visible = this.up[k] > 0.02; f.p.copy(flagAt(k, this.up[k])); f.glow = 0.3 + (this.open >= 0 ? 0.35 * (0.5 + 0.5 * Math.sin(this.open * 9 - k * 1.3)) * Math.max(0, 1 - this.open / 6) : 0); }
    if (this.end) { this.end += dt; if (this.end > 0.7 && this.open < 0) this.pay(); }
    if (this.open >= 0) { this.open += dt; const o = Math.min(1, this.open / 0.22), k = o < 1 ? o * o : 1 + 0.12 * Math.exp(-(this.open - 0.22) * 7) * Math.sin((this.open - 0.22) * 30); w.thing('tilldrawer').p.copy(drawerAt(k)); }
  }
  private pay() {
    const w = this.w, p = onTill(0, 0.3, 0.8); this.open = 0; w.use('coins', p); w.use('deskbell', p); w.shake(0.08); w.fx('confetti', onTill(0, 1.5, 0.3), { d: v3(0.45, 1, 0.1), size: 1 }); w.fx('sparks', p, { d: v3(1, 0.6, 0), size: 0.7 });
    for (const [kind, z] of [['kite', 0], ['ammo', -0.7], ['ammo', 0.7], ['hound', 0.2]] as const) w.drop(kind, add(p, v3(1.1, 0.9, z))); w.say('laundry.pairs');
  }

  private move(s: Sock, dt: number) {
    const t = s.t, p = this.w.player; s.u += dt;
    if (s.s === 'line') { // hangs, and a ship that flies through sets it swinging
      const d = t.p.dist(p.p); if (d < 2.6) s.v += clamp(p.v.x * 0.5 + (t.p.x - p.p.x) * 0.8, -7, 7) * dt * 4; s.v += (-s.a * 11 - s.v * 0.8) * dt; s.a = clamp(s.a + s.v * dt, -1.3, 1.3); s.w = 0.16 * Math.sin(this.t * 0.7 + s.cuff.z);
      t.q = Quat.axis(0, 0, 1, s.a + 0.035 * Math.sin(this.t * 1.3 + s.cuff.z * 2 + s.cuff.x)).mul(Quat.axis(0, 1, 0, s.w)); t.p = add(s.cuff, t.q.rot(CUFF).mul(-1)); return;
    }
    const go = s.s === 'show', e = ease(clamp(s.u / 0.75, 0, 1)), to = go ? add(SHOW, v3(0, 0.1 * Math.sin(this.t * 2.2 + s.slot), s.slot * 0.85)) : s.cuff.clone().addS(CUFF, -1); t.p = lerp3(s.from, to, e); t.p.y += Math.sin(e * Math.PI) * 0.7;
    let yaw = (go ? 1 : -1) * TAU * (e - 1), roll = 0;
    if (go && this.pick.length === 2 && this.both > 0) {
      const [a, b] = this.pick; if (a.kind === b.kind) { const k = clamp((this.both - 0.25) / 0.37, 0, 1); t.p = lerp3(t.p, SHOW, k * k); yaw += k * k * TAU; } else yaw += 0.55 * Math.sin(this.both * 21) * Math.max(0, 1 - this.both / 0.8);
    } else if (go) roll = 0.07 * Math.sin(this.t * 2.6);
    t.q = Quat.axis(0, 1, 0, yaw).mul(Quat.axis(1, 0, 0, roll)); if (!go && e === 1) { s.s = 'line'; s.a = 0; s.v = 1.5; }
  }
}
