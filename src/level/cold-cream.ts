import { Quat, V3, clamp, v3 } from '../core/math';
import type { Shot, Thing, World } from '../sim/world';
import type { LampDef, ThingDef } from './types';

/**
 * The big ice cream machine in the bell room. Its tune hangs as a board in the ice cream room: whoever plays it on the bells,
 * once the lock is open, starts the machine. Nothing in the chapter needs it. After loading a game it stands still again.
 */
/** numbers of the bells, low to high */ export const TUNE = [0, 2, 3, 2, 1, 0];
/** pieces of the ice cream */ export const SWIRL = 11;
const M = v3(-13.1, -38, -135), Q = Quat.axis(0, 1, 0, Math.PI / 2), at = (x: number, y: number, z: number) => Q.rot(v3(x, y, z)).add(M);
/** middle of the board, and the places of the signs on it */ const BOARD = v3(-46.25, 1.55, -12), STEP = [-0.42, -0.14, 0.14, 0.42];
/** the cone stands here, then it rolls forward out of the machine */ const CONE = 1.95, OUT = 1.5;
const BULB = (k: number) => v3(Math.sign(k - 2.5) * (0.78 + (k < 3 ? 2 - k : k - 3) * 0.57), 5.42, 1.42), LEVER = v3(1.15, 4.5, 1.5), MARK = ['bulbsA', 'bulbsB'];

export function creamDefs(): { things: ThingDef[]; lamps: LampDef[] } {
  const no = { r: 0.01 }, things: ThingDef[] = [
    { id: 'tuneboard', p: BOARD, q: Q, shape: no, solid: false, model: 'tuneboard', glow: 0.35 },
    ...TUNE.map((n, k) => ({ id: 'tune' + k, p: Q.rot(v3(-3.25 + k * 1.3, STEP[n], 0.14)).add(BOARD), q: Q, shape: no, solid: false, model: 'shape' + n, scale: 0.29, glow: 0.24 })),
    { id: 'creamer', p: at(0, 3.5, 0), q: Q, shape: { h: v3(2.35, 3.5, 1.35) }, solid: true, model: 'creamer', glow: 0.12 },
    { id: 'creamice', p: at(0, 0, 0), q: Q, shape: no, solid: false, model: 'creamice' },
    { id: 'creamlever', p: at(LEVER.x, LEVER.y, LEVER.z), q: Q, shape: no, solid: false, model: 'creamlever' },
    { id: 'creamcone', p: at(0, 1.6, CONE), q: Q, shape: { h: v3(0.75, 1.15, 0.75) }, solid: true, model: 'creamcone', glow: 0.05 },
    { id: 'creamjet', p: at(0, 3, CONE), q: Q, shape: no, solid: false, model: 'creamjet', glow: 0.05, visible: false },
    { id: 'creamcherry', p: at(0, 3, CONE), q: Q, shape: no, solid: false, model: 'creamcherry', visible: false },
    ...MARK.map((m, i) => ({ id: m, p: at(0, 0, 0), q: Q, shape: no, solid: false, model: m, glow: 0.05 + i * 0.01 })),
    ...Array.from({ length: SWIRL }, (_, i) => ({ id: 'swirl' + i, p: at(0, 2.7, CONE), q: Q, shape: no, solid: false, model: 'swirl' + i, glow: 0.05, visible: false })),
  ];
  for (let k = 0; k < TUNE.length; k++) for (let i = 0; i < 4; i++) { const b = BULB(k); things.push({ id: `note${k}${i}`, p: at(b.x, b.y, b.z), q: Q, shape: no, solid: false, model: 'shape' + i, scale: 0.19, glow: 0.34, visible: false }); }
  return { things, lamps: [{ id: 'cream', p: at(0, 4.6, 4.2), color: [1, 0.62, 0.7], power: 3, range: 13, on: false }] };
}

export class CreamMachine {
  /** how many notes are right so far */ at = 0; /** seconds since the start, below 0: stands still */ t = -1; /** pieces on the cone */ size = 0;
  private quiet = 0; private paid = false; private rest = 0; private sung = 0; private wrong = 0;
  private cone: Thing; private jet: Thing; private cherry: Thing; private lever: Thing; private swirl: Thing[]; private notes: Thing[][]; private marks: Thing[];
  /** sing: rings a bell without a shot */
  constructor(private w: World, tint: (t: Thing, i: number) => void, private sing: (i: number) => void) {
    const g = (id: string) => w.thing(id); this.cone = g('creamcone'); this.jet = g('creamjet'); this.cherry = g('creamcherry'); this.lever = g('creamlever'); this.marks = MARK.map(g);
    this.swirl = Array.from({ length: SWIRL }, (_, i) => g('swirl' + i)); this.notes = TUNE.map((_, k) => [0, 1, 2, 3].map((i) => g(`note${k}${i}`)));
    this.notes.forEach((r) => r.forEach(tint)); TUNE.forEach((n, k) => tint(g('tune' + k), n)); for (const t of this.swirl) t.data.cream = true; this.cone.data.cream = true;
  }
  private show(n: number) { this.notes.forEach((r, k) => r.forEach((t, i) => { t.visible = k < n && TUNE[k] === i; })); }
  /** A bell has been rung by the player. */
  note(i: number) {
    if (this.t >= 0 && this.t < 12) return; this.quiet = 0;
    if (TUNE[this.at] !== i) this.at = 0; if (TUNE[this.at] === i) this.at++; this.show(this.at); if (this.at === TUNE.length) this.start();
  }
  private start() {
    const w = this.w, ice = w.thing('creamice'); this.t = 0; this.at = 0; this.size = 0; this.sung = 0; this.cherry.visible = false; for (const s of this.swirl) s.visible = false; w.use('machinery.start', at(0, 3, 0)); w.shake(0.15); w.lamp('cream').on = true;
    if (ice.visible) { ice.visible = false; for (const [x, y] of [[0, 7.2], [-1.6, 6.4], [1.6, 6.4], [-2, 3.6], [2, 3.2]]) w.fx('shatter', at(x, y, 1.2), { size: 1.1 }); w.use('ice.break', at(0, 6, 1)); }
  }
  /** true: the shot has hit ice cream */
  hit(t: Thing, s: Shot) {
    if (!t.data.cream) return false; if (!s.mine || s.kind === 'flare' || this.size < 1 || this.t < 9) return true; const w = this.w;
    if (this.cherry.visible) { this.cherry.visible = false; w.fx('sparks', this.cherry.p, { size: 0.5 }); }
    for (let k = 0; k < 2 && this.size > 0; k++) this.swirl[--this.size].visible = false; w.fx('steam', s.p, { d: v3(s.d.x * -1, 0.6, s.d.z * -1), size: 0.9 }); w.use('tub', s.p); return true;
  }
  step(dt: number) {
    const w = this.w;
    if (this.t < 0 || this.t > 12) { if (this.at && (this.quiet += dt) > 14) { this.at = 0; this.show(0); } }
    if (this.t < 0) return; const was = this.t, t = (this.t += dt), passed = (x: number) => was < x && t >= x, ease = (x: number) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
    // lever down, ice cream comes, lever up, the cone rolls out, a cherry hops onto it
    const pull = ease((t - 0.9) / 0.4) - ease((t - 5.2) / 0.4), out = ease((t - 5.8) / 1.1) * OUT, flow = t > 1.5 && t < 5.3, turn = Math.min(t, 5.4) * 2.2, c = at(0, 0, CONE + out), spin = Q.clone().mul(Quat.axis(0, 1, 0, turn));
    this.lever.q.copy(Q).mul(Quat.axis(1, 0, 0, pull * 1.1)); this.cone.p.set(c.x, c.y + 1.6, c.z); this.cone.q.copy(spin);
    if (passed(1)) w.use('lever.creak', this.lever.p); if (passed(1.5)) w.use('steam.on', at(0, 4, CONE)); this.jet.visible = flow; if (flow) { const top = 2.7 + this.size * 0.15; this.jet.scale = clamp((4.72 - top) / 2, 0.05, 1); this.jet.p.copy(at(0, 4.72, CONE)); this.jet.q.copy(spin); }
    if (flow) { const n = Math.min(SWIRL, Math.floor((t - 1.7) / 0.32) + 1); while (this.size < n) { this.swirl[this.size++].visible = true; w.use('tub', c.clone().add(v3(0, 3, 0))); } }
    for (const s of this.swirl) if (s.visible) { s.p.set(c.x, c.y + 2.7, c.z); s.q.copy(spin); }
    const hop = clamp((t - 7) / 0.9, 0, 1); if (passed(7)) { this.cherry.visible = true; w.use('ball', at(1.1, 7.6, 0)); } if (this.cherry.visible) { const a = at(1.1, 7.6, 0.4), b = v3(c.x, c.y + 4.62, c.z); this.cherry.p.copy(a).addS(v3(b.x - a.x, b.y - a.y, b.z - a.z), hop); this.cherry.p.y += Math.sin(hop * Math.PI) * 1.6; }
    if (passed(7.9)) { w.ev.push({ t: 'solved', p: this.cherry.p.clone() }); w.fx('sparks', this.cherry.p, { d: v3(0, 1, 0), size: 0.35 }); if (!this.paid) { this.paid = true; w.say('cold.cream'); [-2.6, 2.6].forEach((x, i) => w.drop(i ? 'kite' : 'shield', at(x, 2.4, CONE + 1.6))); w.drop('hound', at(0, 5.8, CONE + OUT + 0.6)); } }
    // the bells play the tune once more by themselves
    if (t > 9.6 && this.sung < TUNE.length && t > 9.6 + this.sung * 0.42) this.sing(TUNE[this.sung++]);
    if (passed(12.5)) this.show(0);
    const run = t < 30 ? 1 : Math.max(0.25, 1 - (t - 30) / 6), on = Math.floor(t * 3.2) % 2; this.marks.forEach((m, i) => { m.glow = clamp(t * 2, 0, 1) * run * (i === on ? 0.9 : 0.25); }); w.lamp('cream').dim = clamp(t, 0, 1) * run;
    if (t < 6 && (this.rest -= dt) <= 0) { this.rest = 0.55; w.fx('steam', at(this.rest > 0 && Math.floor(t * 2) % 2 ? 1.1 : -1.1, 8, 0), { d: v3(0, 1, 0), size: 0.5 }); }
  }
}
