import * as pc from 'playcanvas';
import { OUTER } from './props';
import { Quat, V3, clamp, smooth, v3 } from '../core/math';
import type { World } from '../sim/world';
import { Backdrop } from '../scenes/backdrop';
import { models } from '../scenes/models';
import { place, pose, shown, tube } from '../scenes/path';
import type { Actor as Def, Lamp, P3, Scene, Shot, Stage } from '../scenes/types';
import { beat, line } from '../story/index';
import { reading, type Speech } from '../story/speech';
import { FX } from './textures';
import { PODS } from './own-ship';
import type { ShipKind } from '../level/types';
import type { QuadBatch } from './fx';
import { Actor as Body, type View } from './view';

const vec = (p: P3) => v3(p[0], p[1], p[2]);
/** Scenes outside the level are built far away from it, so that nothing of the hotel gets into the picture or throws a shadow. */
const FAR = v3(-1500, 0, 0);
const DARK = new Float32Array(27);
type Obj = ReturnType<View['actor']>;
interface Act { d: Def; a: Obj; talk: Obj | null; open: number }

export interface CineOut {
  fade(v: number): void; title(text: string | null, sub?: string): void; bars(on: boolean): void;
  /** a question on the screen, the sequence waits */ ask(id: string, done: (i: number) => void): void;
  /** empty: a new shot has begun */ sound?(name: string): void; /** how far the speaker's mouth is open, 0 to 1 */ mouth?(): number;
  /** length of a recording in seconds, null without one */ secs?(id: string): number | null;
}

/** Plays a sequence in the running engine. The world stands still meanwhile, only what the script moves in idle() goes on. */
export class Cine {
  private i = -1; private t = 0; private k = 1; private ran = 0; private said = 0; private heard = 0; private asked = false; private acts: Act[] = []; private lamps: { d: Lamp; e: pc.Entity }[] = [];
  private steps: [number, (w: World) => void][] = []; private hidden: pc.GraphNode[] = []; private back: Backdrop | null = null; private stage: Stage = 'level'; private o = v3(); private q = new Quat(); private hold = 0; private zone = 0; private zoneT = 0; done = false;

  constructor(private scene: Scene, private view: View, private world: World, private speech: Speech, private out: CineOut, private onEnd: () => void) {
    speech.clear(); out.bars(true); view.cineOn(true); view.extra = (b) => this.draw(b);
    for (const s of scene.shots) for (const d of s.actors ?? []) for (const n of d.talks ? [d.model, 'face-talk'] : [d.model]) if (!view.models[n] && models[n]) view.put(n, models[n]());
    this.next();
  }
  private get shot(): Shot { return this.scene.shots[this.i]; }

  /** Where the origin of the sequence is. */
  private anchor(stage: Stage) {
    this.o = v3(); this.q = new Quat(); const a = this.scene.anchor, w = this.world; if (stage !== 'level') { this.o.copy(FAR); return; } if (!a) return;
    if (typeof a === 'function') { const r = a(w); this.o.copy(r.p); this.q.copy(r.q); return; }
    const [kind, name] = a.split(':'); if (kind === 'thing') { const t = w.thing(name); this.o.copy(t.p); this.q.copy(t.q); } else this.o.copy(w.level.rooms![name].c);
  }
  private set(stage: Stage) {
    this.anchor(stage); if (stage === this.stage) return; const root = this.view.g.app.root; this.stage = stage;
    for (const n of this.hidden) if (n.parent) n.enabled = true; this.hidden.length = 0; const away = stage !== 'level';
    if (away) { this.back = this.view.back ??= new Backdrop(this.view.g); for (const n of root.children as pc.GraphNode[]) if (n.enabled && n !== this.view.g.rig && n !== this.back.root && n.name !== OUTER) { this.hidden.push(n); } for (const n of this.hidden) n.enabled = false; this.hold = 4; }
    this.back?.set(stage, this.scene.sun); this.view.setAway(away);
  }
  private clearShot() { for (const x of this.acts) { x.a.destroy(); x.talk?.destroy(); } this.acts.length = 0; for (const l of this.lamps) l.e.destroy(); this.lamps.length = 0; }

  private next() {
    this.clearShot(); this.i++; this.t = 0; this.ran = 0; this.said = 0; this.heard = 0; this.asked = false; this.out.title(null); this.out.sound?.(''); if (this.i >= this.scene.shots.length) { this.finish(); return; }
    const s = this.shot, stage = s.stage ?? this.scene.stage ?? 'level'; this.set(stage); this.zoneT = 0; this.k = this.stretch(s);
    this.steps = [...(s.do ?? [])].sort((a, b) => a[0] - b[0]); this.out.fade(s.fadeIn || this.hold ? 1 : 0);
    const look = stage === 'level' ? null : this.back!.light(stage);
    const make = (d: Def, name: string) => { const a = this.view.actor(name); if (d.scale) a.e.setLocalScale(d.scale, d.scale, d.scale); if (!(a instanceof Body)) return a; if (look) { a.fixed(name === 'planet' ? DARK : look.sh, look.env); }
      const M = this.view.mat, B = (this.view.back ??= new Backdrop(this.view.g)); for (const x of a.mis) if (x.material === M.paint || x.material === M.metal) { const m = B.skin(name, x.material === M.metal, x.material as pc.StandardMaterial); if (m) x.material = m; } if (/planet|rings|bubbles|deep|surface/.test(name)) a.cast(false); return a; };
    for (const d of s.actors ?? []) this.acts.push({ d, a: make(d, d.model), talk: d.talks ? make(d, 'face-talk') : null, open: 0 });
    for (const d of s.lamps ?? []) { const e = new pc.Entity('cine-lamp'); e.addComponent('light', { type: 'omni', color: new pc.Color(...d.color.map((c) => Math.pow(c, 1 / 2.2)) as P3), intensity: d.power, range: d.range, castShadows: false, affectLightmapped: true, affectDynamic: true, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED, layers: this.view.g.lightLayers }); this.view.g.app.root.addChild(e); this.lamps.push({ d, e }); }
    this.pictures(0);
  }
  /** How much slower the shot has to run so that its lines fit in. Then nothing stands still while somebody finishes a sentence. */
  private stretch(s: Shot) {
    const L = s.lines ?? []; if (!L.length) return 1; const len = (id: string) => this.out.secs?.(id) ?? reading(line(id)?.text ?? '');
    for (let k = 1; k < 4; k += 0.02) { let end = 0; for (const [t, id] of L) { end = Math.max(end, t * k) + 0.15; for (const x of beat(id)) end += len(x) + 0.3; } if (end <= s.dur * k - 0.2) return k; } return 4;
  }

  private finish() {
    if (this.done) return; this.done = true; this.clearShot(); this.set('level'); this.view.extra = null; this.out.fade(0); this.out.title(null); this.out.bars(false); this.view.cineOn(false); this.onEnd();
  }

  /** Everything the sequence changes in the world happens at once, in order. A question is still asked. */
  skip() {
    if (this.done) return; this.speech.clear(); let ask: Shot | null = !this.asked && this.shot.ask ? this.shot : null;
    for (let k = this.ran; k < this.steps.length; k++) this.steps[k][1](this.world);
    for (let i = this.i + 1; i < this.scene.shots.length; i++) { const s = this.scene.shots[i]; if (s.ask) ask ??= s; for (const [, f] of [...(s.do ?? [])].sort((a, b) => a[0] - b[0])) f(this.world); }
    this.steps = []; this.ran = 0; if (!ask) { this.finish(); return; }
    const a = ask; this.asked = true; this.out.ask(a.ask!, (n) => { this.finish(); if (a.answer?.[n]) this.speech.say(a.answer[n], 'cutscene'); });
  }

  frame(dt: number) {
    if (this.done) return; const s = this.shot, lines = s.lines ?? [];
    // the first pictures of a new place may take long, because the graphics card prepares it. They stay black.
    if (this.hold > 0) { this.hold--; this.pictures(0); this.out.fade(1); return; }
    this.world.idle(dt); this.t += Math.min(dt, 0.1) / this.k; const t = this.t;
    while (this.ran < this.steps.length && this.steps[this.ran][0] <= t) this.steps[this.ran++][1](this.world);
    while (this.said < lines.length && lines[this.said][0] <= t) this.speech.say(lines[this.said++][1], 'cutscene');
    const sounds = s.sounds ?? []; while (this.heard < sounds.length && sounds[this.heard][0] <= t) this.out.sound?.(sounds[this.heard++][1]);
    let waiting = this.said < lines.length || this.speech.busy; const over = t >= s.dur && !waiting && this.ran >= this.steps.length;
    if (over && s.ask && !this.asked) { this.asked = waiting = true; this.out.ask(s.ask, (n) => { if (s.answer?.[n]) this.speech.say(s.answer[n], 'cutscene'); }); }
    this.pictures(dt);
    const dark = Math.max(s.fadeIn ? 1 - t / s.fadeIn : 0, s.fadeOut && !waiting ? 1 - Math.max(0, s.dur - t) / s.fadeOut : 0); this.out.fade(clamp(dark, 0, 1));
    if (s.title) { const on = t >= s.title.t && t < s.title.t + s.title.dur; this.out.title(on ? s.title.text : null, s.title.sub); }
    if (over && !waiting) this.next();
  }

  private pictures(dt: number) {
    const s = this.shot, t = Math.min(this.t, s.dur), V = this.view, w = this.world; let p: V3, q: Quat, fov = s.fov ?? 50;
    if (s.follow) { const pl = w.player; p = pl.q.rot(vec(s.follow.p)).add(pl.p); q = Quat.look(pl.q.rot(vec(s.follow.look)).add(pl.p).sub(p)); }
    else { const c = pose(s.cam, t, !s.steady); p = this.q.rot(c.p).add(this.o); q = this.q.clone().mul(c.q); fov = c.fov ?? fov; }
    if (s.shake) { const a = s.shake * 0.02, x = this.t * 34; q.mul(new Quat(Math.sin(x) * a, Math.sin(x * 1.27 + 2) * a, Math.sin(x * 0.83 + 4) * a, 1)).norm(); }
    // a wide picture stays wide on every monitor: fov is meant for 16 to 9
    const c = V.g.canvas, asp = c.width / Math.max(1, c.height); if (asp < 1.7) fov = 2 * Math.atan((Math.tan((fov * Math.PI) / 360) * 1.778) / asp) * (180 / Math.PI);
    if (this.stage === 'level' && (this.zoneT -= dt) <= 0) { this.zoneT = 0.25; const n = w.nav.nearest(p, w.bvh); this.zone = w.nav.zone[n] ?? w.zone; }
    V.eye = { p, q, fov, exp: s.exposure !== undefined || this.stage !== 'level' ? (s.exposure ?? 1) : undefined, zone: this.zone }; this.back?.frame(p);
    for (const x of this.acts) {
      const at = place(x.d, x.d.move ? this.t : t) /* people go on moving while a question waits */, own = s.follow ? w.player : null, ap = (own?.q ?? this.q).rot(at.p).add(own?.p ?? this.o), aq = (own?.q ?? this.q).clone().mul(at.q), on = shown(x.d.show, t), k = x.d.flicker ? tube(t - (x.d.show?.[0] ?? 0), x.d.way[0].p[0]) : 1;
      let talk = false; if (x.talk) { const m = this.speech.speaking === x.d.talks ? Math.max(this.out.mouth?.() ?? 0, 0) || (Math.sin(this.t * 21) + Math.sin(this.t * 13.7) > 0.2 ? 0.6 : 0) : 0; x.open += (m - x.open) * Math.min(1, dt * 30); talk = x.open > 0.3; x.talk.show(on && talk); x.talk.place(ap, aq); }
      x.a.show(on && !talk && (!x.d.flicker || k > 0)); if (x.d.flicker) x.a.tint(undefined, Math.max(0.02, k)); x.a.place(ap, aq); if (this.stage === 'level') { x.a.light(ap, dt); x.talk?.light(ap, dt); }
    }
    for (const { d, e } of this.lamps) { const u = d.to ? clamp(t / s.dur, 0, 1) : 0, l = this.q.rot(vec(d.p).lerp(vec(d.to ?? d.p), u)).add(this.o), on = shown(d.show, t); e.enabled = on; e.setPosition(l.x, l.y, l.z); if (on && (d.flicker || d.show)) e.light!.intensity = d.power * (d.flicker ? tube(t - (d.show?.[0] ?? 0), d.p[0]) : smooth(0, 0.8, t - d.show![0])); }
  }
  /** Glowing engines of the ships in the picture. */
  private draw(b: QuadBatch) {
    // air around the planet, on the side of the sun
    const pl = this.acts.find((x) => x.d.model === 'planet'), sun = this.scene.sun?.d; if (pl && sun) { const p = place(pl.d, 0).p, R = pl.d.scale ?? 1; b.sprite(FX.glow, p.add(this.o).addS(vec(sun).norm(), -R * 0.22), R * 1.75, 0, 0.1, 0.07, 0.045); }
    // deep water: light from the surface, and small things that float
    if (this.stage === 'deep') {
      const c = this.view.camP, y = (this.acts.find((x) => x.d.model === 'surface') ? place(this.acts.find((x) => x.d.model === 'surface')!.d, 0).p.y : 26) + this.o.y;
      for (let i = 0; i < 9; i++) { const a = i * 2.4 + Math.sin(this.t * 0.11 + i) * 0.12, r = 3 + (i * 37 % 11), w = 0.55 + 0.45 * Math.sin(this.t * 0.35 + i * 1.9), p = v3(this.o.x + Math.sin(a) * r, y, this.o.z + Math.cos(a) * r - 5); b.streak(FX.glow, p, v3(p.x + 3 + i * 0.3, y - 24, p.z + 1.5), 1.7, 0.02 * w, 0.11 * w, 0.125 * w); }
      for (let i = 0; i < 110; i++) { const f = (n: number) => { const v = Math.sin(i * n) * 43758.5; return v - Math.floor(v); }, W = (v: number, m: number) => ((v % m) + m) % m, p = v3(c.x - 8 + W(f(12.9) * 16 + this.t * 0.1 - c.x, 16), c.y - 5 + W(f(78.2) * 10 - this.t * (0.06 + f(3.1) * 0.12) - c.y, 10), c.z - 8 + W(f(39.4) * 16 - c.z, 16)), d = p.dist(c), k = clamp((d - 0.8) / 1.5, 0, 1) * clamp((8 - d) / 4, 0, 1) * (0.4 + f(7.7)); b.sprite(FX.dot, p, 0.012 + f(5.3) * 0.018, 0, 0.09 * k, 0.17 * k, 0.18 * k); }
    }
    const f = 0.88 + Math.sin(this.t * 50) * 0.1; for (const x of this.acts) if (x.a instanceof Body && x.a.e.enabled) {
      const pod = PODS[x.d.model as ShipKind]; if (!pod) continue; const k = x.d.model === 'tern' ? 1 : pod.size * 0.7, m = x.a.e.getWorldTransform().data, z = v3(m[8], m[9], m[10]).norm();
      for (const o of pod.at) { const [px, py, pz] = [o.x, o.y, o.z + 0.5 * pod.size], c = v3(m[0] * px + m[4] * py + m[8] * pz + m[12], m[1] * px + m[5] * py + m[9] * pz + m[13], m[2] * px + m[6] * py + m[10] * pz + m[14]); b.sprite(FX.glow, c, 0.5 * k, 0, 0.8 * f, 2 * f, 4 * f); b.streak(FX.streak, c.clone().addS(z, 1.3 * k), c, 0.2 * k, 0.7 * f, 1.7 * f, 3.6 * f); }
    }
  }
}
