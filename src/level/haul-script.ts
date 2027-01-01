import { Quat, V3, add, clamp, cross, damp, scale, sub, v3 } from '../core/math';
import { LINKS, Tow } from '../sim/tow';
import { LINES, beat } from '../story';
import type { Shot, Thing, World } from '../sim/world';
import { ChapterScript } from './chapter';
import { Chess } from './haul-chess';
import { CREW, CUT, R, SEA, TOP, VAULT, Z, aim, places } from './haul';

const G = 'haul.goal.', Y = v3(0, 1, 0), HINGE = v3(-3.92, -5.02, 0), TURN = Quat.axis(0, 1, 0, 1.45);
/** Rough length of a beat in seconds. Lines are spoken by the page, the rules only need to know when to go on. */
const len = (id: string) => beat(id).reduce((a, k) => a + 0.9 + (LINES[k]?.text.split(' ').length ?? 0) * 0.36, 0);
type Step = { say?: string; ask?: string; then?: (i: number) => void; go?: () => void; wait?: number };
/** Where a helping machine wants to be. */
type Post = { p: V3; look: V3 } | null;

/** A machine that no longer fights. It is only a picture that moves: the rules never hurt it, and it never hurts anybody. */
class Helper {
  v = v3(); post: () => Post = () => null; speed = 14; here = false; brace = 0; private t: number;
  constructor(private w: World, public kind: string, public i: number, private kid: { good: boolean }) { this.t = i * 1.7; }
  get body() { return this.w.thing(this.kind + this.i); }
  get p() { return this.body.p; }
  put(p: V3) { this.here = true; this.body.p.copy(p); this.v.set(0, 0, 0); }
  step(dt: number, n: V3) {
    const w = this.w, a = this.body, b = w.thing(this.kind + this.i + 'k'), k = this.kind === 'porter' ? w.thing('trunk' + this.i) : null, to = this.here ? this.post() : null;
    this.t += dt; if (!to) { a.visible = b.visible = false; if (k) k.visible = false; return; }
    const d = sub(to.p, a.p), l = d.len(), want = d.mul(Math.min(this.speed, l * 2.2) / (l || 1)); want.y += Math.sin(this.t * 1.5) * 0.35;
    this.v.lerp(want, damp(4, dt)); a.p.addS(this.v, dt); if (l > 1 && w.bvh.pushOut(a.p, 1.3, n)) this.v.addS(n, -Math.min(0, this.v.dot(n)));
    const f = l > 6 ? this.v.clone() : sub(to.look, a.p); if (f.len2() > 0.05) a.q.slerp(Quat.look(f.norm()), damp(4, dt));
    a.visible = !this.kid.good; b.visible = this.kid.good; b.p.copy(a.p); b.q.copy(a.q);
    this.brace = Math.max(0, this.brace - dt);
    if (k) { k.visible = true; const low = this.kid.good || w.script.stage < 3 ? 1 : 0; a.q.rot(v3(low * 2.3, -0.1 - low * 0.8, -2.05 + low * 1.6), k.p).add(a.p); k.q.copy(a.q); if (low) k.q.mul(TURN); }
  }
}

/** In a headset the view is never turned for the player. */
const HEADSET = /vr\.html$/.test((globalThis as { location?: { pathname?: string } }).location?.pathname ?? '');
/** Between the hotel's name and the door for staff, and a place from where all of it is in the picture. */
const DESK = v3(0, -6.2, 54), STAND = v3(0, -6.6, 77);

/** Story, goals and own rules of chapter 8. */
export class HaulScript extends ChapterScript {
  chess: Chess; private P = places(); private kid = { good: false }; crew: Helper[] = []; private plan: Step[] = []; private planT = 0; private n = v3();
  private hatch = 0;
  /** clamps */ open = [false, false, false, false]; private ease = [0, 0, 0, 0]; private pullT = 0; private wrongT = 0; private clampT = 0; private askPorters = 0;
  /** escape */ s = 0; private best = 0; private hold = 0; private holdY = 0; private tug = 0.62; private dead = 0; private fall: { t: Thing; m: Thing; v: number; wait: number; off: V3 }[] = []; private fallT = 0; private wetT = 0; private torn = false; private settled = 0; private boss: { p: V3; t: number } | null = null; private jets: { t: Thing; life: number }[] = [];
  private get load() { return this.tow.load; }
  get tow() { return this.w.tow as Tow; }

  /** Music of a room. 'none' is silence. */
  private mood(zones: number[], m: string) { for (const z of zones) this.w.level.zones[z].mood = m; }

  constructor(w: World) {
    super(w); this.mood([Z.lock], 'hotel'); this.mood([Z.cellar], 'dark'); this.mood([Z.s1, Z.s0], 'fight'); for (const [kind, n] of CREW) for (let i = 0; i < n; i++) this.crew.push(new Helper(w, kind, i, this.kid));
    const t = new Tow(w, { p: VAULT.p, r: VAULT.r, half: VAULT.half, mass: 1.3, length: 9, thing: 'vault' }); w.tow = t; t.point('load')!.on = false;
    for (const l of this.P.levers) { t.add(l.id, l.p.clone().addS(l.d, 2.35)); t.point(l.id)!.on = false; }
    for (const g of this.P.gates) if (g.id !== 'gate0') w.door(g.id).want = true;
    w.water('sea').speed = 0.4; w.mute('biscuit');
    // points in the middle of the shaft where no ray finds a wall get the room of the floor far below or room 0: give them the room of their height, otherwise the light and the fog of the cellar come up there
    this.chess = new Chess(w);
    const nav = w.nav; for (let i = 0; i < nav.p.length; i++) { const y = nav.p[i].y; if (y < CUT[0] + 1) continue; let k = 0; while (k < 7 && y > CUT[k + 1]) k++; const z = y > TOP - 1 ? Z.top : Z.s7 + k; if (Math.abs(nav.zone[i] - z) > 1) nav.zone[i] = z; }
  }

  /* -------------------------------------------------- small helpers */
  private run(...steps: Step[]) { this.plan.push(...steps); }
  private playing() { return this.plan.length > 0 || this.planT > 0; }
  /** Runs the planned steps one after the other. The page tells when a voice is still talking, without it the length is a guess. */
  private talk(dt: number) {
    const w = this.w, talking = (w as { talking?: boolean }).talking; this.planT -= dt; if (this.voice > 0) { this.voice -= dt; if (talking === false && this.voice < this.voiceMax - 0.8) { this.voice = 0; this.planT = Math.min(this.planT, 0.25); } else if (talking && this.planT < 0.1 && this.voice > 0) this.planT = 0.1; }
    if (this.planT > 0) return; this.planT = 0; const s = this.plan.shift(); if (!s) return;
    if (s.say) { w.say(s.say); this.planT = len(s.say) + 0.3; this.voice = this.voiceMax = this.planT * 2.2 + 4; }
    if (s.go) s.go(); if (s.wait) this.planT = s.wait; if (s.ask) w.ask(s.ask, (i) => s.then?.(i));
  }
  private voice = 0; private voiceMax = 0;
  private of(kind: string) { return this.crew.filter((h) => h.kind === kind); }
  private path(s: number) { return this.P.shaft.at(clamp(s, 0, this.P.shaft.len)); }
  private yOf(s: number) { return this.path(s).p.y; }
  /** a point in the shaft: height, angle around the middle, distance from the middle */
  private inShaft(s: number, a: number, r: number) { const f = this.path(s), e = cross(f.t, v3(0, 0, 1)).norm(), g = cross(f.t, e); return f.p.addS(e, Math.cos(a) * r).addS(g, Math.sin(a) * r); }

  /** Turns the view gently towards a point and takes the ship to a good place. Whoever steers in the meantime keeps the wheel. */
  private guide(to: V3, stand: V3 | null, left: number) { if (!HEADSET) this.eye = { to, stand, left, t: 0, moved: 0, q: null }; }
  private eye: { to: V3; stand: V3 | null; left: number; t: number; moved: number; q: Quat | null } | null = null;
  private turnView(dt: number) {
    const e = this.eye, p = this.w.player; if (!e) return; e.t += dt; if (!p.alive || e.t > e.left) { this.eye = null; return; }
    if (e.q) { const a = e.q, b = p.q; e.moved = e.moved * (1 - damp(2, dt)) + 2 * Math.acos(Math.min(1, Math.abs(a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w))); }
    if (e.t > 0.6 && (e.moved > 0.3 || p.v.len() > 9)) { this.eye = null; return; }
    const soft = Math.min(1, e.t / 0.7, (e.left - e.t) / 0.5); p.q.slerp(Quat.look(sub(e.to, p.p).norm()), damp(2.3 * soft, dt)); e.q = p.q.clone();
    if (e.stand) { const d = sub(e.stand, p.p), l = d.len(); p.push.lerp(d.mul(Math.min(4.6, l * 1.2) / (l || 1)), damp(3 * soft, dt)); }
  }
  /** The bell, a ring of bulbs above the staff door and a lamp there glow with the voice of the Concierge. */
  private glow = 0; private low = 1;
  private voiceLight(dt: number) {
    const w = this.w, on = w.speaker === 'concierge', to = on ? 0.5 + 0.5 * Math.abs(Math.sin(this.t * 6.1) * Math.sin(this.t * 3.7 + 1)) : 0; this.glow += (to - this.glow) * damp(on ? 13 : 5, dt);
    w.thing('voicebox').glow = 0.12 + this.glow * 1.3; w.thing('bell').glow = 0.2 + this.glow * 1.2; w.lamp('voice').dim = this.glow; w.lamp('bell').dim = this.low * (1 + this.glow * 1.5);
  }

  /* -------------------------------------------------- where to go */
  target(): V3 | null {
    const w = this.w, P = this.P;
    switch (this.stage) {
      case 0: return w.door('hall').mode === 'auto' ? v3(0, -6, 80) : this.did('last') ? this.foe() ?? v3(0, -8, 101) : v3(24, -7, 126);
      case 1: return add(P.bell, v3(0, 1.4, 3.4));
      case 2: return v3(0, -6, 76);
      case 3: return P.phone.clone().addS(sub(P.phone, v3(0, P.phone.y, 0)).norm(), 5);
      case 4: { const l = P.levers.find((_, i) => !this.open[i]); return l ? l.p.clone().addS(l.d, 7) : v3(0, 14, 10); }
      case 5: return v3(4, 12, 8);
      case 6: return this.s > this.P.shaft.len - 14 ? add(v3(0, TOP + 21, 0), v3(6, 0, 0)) : this.path(this.s + 22).p;
      case 7: return add(P.pad, v3(0, 21, 0));
      default: return null;
    }
  }
  aid() {
    const w = this.w, t = this.tow, p = w.player.p, P = this.P;
    if (this.stage === 1 && p.dist(P.bell) < 9) return { go: add(P.bell, v3(0, 1.2, 0)) };
    if (this.stage === 2) return { wait: true };
    if (this.stage === 4 && !this.playing()) {
      const l = P.levers.find((_, i) => !this.open[i]); if (!l) return { wait: true };
      if (!t.hooked) return t.near === l.id && sub(p, l.p).norm().dot(l.d) > 0.85 ? { wait: true, hook: true } : { go: l.p.clone().addS(l.d, 8) };
      const f = w.bvh.cast(l.p.clone().addS(l.d, 2.5), l.d, 40); return { go: l.p.clone().addS(l.d, 2.5 + Math.max(4, (f ? w.bvh.hitT : 40) - 3)), boost: true };
    }
    if (this.stage === 5) return t.near === 'load' && !t.hooked ? { wait: true, hook: true } : null;
    if (this.stage === 6) { const b = this.blocker(); if (b) return { shoot: b.p }; return { boost: w.player.boost > 20 && this.gap() < 40 }; }
    if (this.stage === 7) { const h = add(P.pad, v3(0, 21, 0)), d = sub(this.load.p, P.pad); d.y = 0; return d.len() > 1.6 ? { go: h } : { go: add(P.pad, v3(0, 15, 0)) }; }
    return null;
  }
  private blocker() { const y = this.w.player.p.y; for (const t of this.w.things) if (t.solid && t.data.plug !== undefined && t.id.startsWith('ice') && t.p.y > y - 3 && t.p.y < y + 42 && this.w.bvh.clear(this.w.player.p, t.p)) return t; return null; }

  /* -------------------------------------------------- saved game */
  jump(cp: string) {
    const w = this.w, order = ['shed', 'desk', 'vault', 'clamps', 'hook', 'up7', 'up6', 'up5', 'up4', 'up3', 'up2', 'up1', 'sky'], n = order.indexOf(cp); if (n < 0) return;
    this.fired.add('intro'); this.fired.add('dray'); if (n >= 1) { for (const k of ['last', 'more', 'hall']) this.fired.add(k); w.door('hall').mode = 'auto'; this.enterDesk(true); }
    if (n >= 2) { this.hire(true); this.to(3); }
    if (n >= 3) { w.mute('biscuit', false); this.fired.add('fink'); this.startClamps(); }
    if (n >= 4) { this.open = [true, true, true, true]; this.ease = [1, 1, 1, 1]; for (let i = 0; i < 4; i++) w.lamp('jaw' + i).on = false; this.startHook(true); }
    if (n >= 5) { const at = (y: number) => { let lo = 0, hi = this.P.shaft.len; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (this.yOf(m) < y) lo = m; else hi = m; } return lo; }, c = this.P.shaft.closest(w.player.p), here = c.d < 11 && w.player.p.y > 40, s = here ? c.s : [30, 250, 470, at(560), at(890), at(1116), 1300, 1560][n - 5]; if (!here) { w.player.p.copy(this.path(s).p); w.player.q.copy(Quat.look(this.path(s).t, v3(0, 0, 1))); } this.reset(); this.tow.hook('load'); this.startUp(true); this.s = this.best = s; for (const y of ['7', '6', '5', '4', '3', '2', '1']) if (this.zoneS(+y) < s - 5) this.fired.add('up' + y); if (s > 1290) this.torn = true; this.escort(); }
  }
  /** arc length where floor k begins */
  private zoneS(k: number) { const y = CUT[7 - k]; let lo = 0, hi = this.P.shaft.len; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (this.yOf(m) < y) lo = m; else hi = m; } return lo; }
  /** The load hangs below the ship again, and the water is a good way down. */
  private reset() { const w = this.w, l = this.load, t = this.tow; l.p.copy(w.player.p).add(v3(0, -(t.length + l.r + l.half + 1.4), 0)); const c = this.P.shaft.closest(l.p); if (c.d > R - l.r - 1.5) l.p.copy(this.path(Math.max(4, c.s)).p); l.v.set(0, 0, 0); l.q = new Quat(); l.fixed = false; const a = w.water('sea'); a.y = a.to = Math.min(a.y, l.p.y - 34); this.wetT = 0; for (const f of this.fall) { f.t.visible = f.m.visible = false; } this.fall.length = 0; }

  /* -------------------------------------------------- reception */
  private posts() {
    const at = (p: V3, look: () => V3) => () => ({ p, look: look() }), pl = () => this.w.player.p;
    this.of('porter').forEach((h, i) => { h.post = at(v3((i < 3 ? -1 : 1) * (5.6 + (i % 3) * 3.6), -9.6 + (i % 3) * 0.7, 58.5 - (i % 3) * 0.6), pl); });
    this.of('hop').forEach((h, i) => { h.post = at(v3(-8.75 + i * 2.5, -12.4, 60.6), pl); });
    this.of('gardener').forEach((h, i) => { h.post = at(v3((i - 1.5) * 5.4, -4.2, 57.2), pl); });
    this.of('guard').forEach((h) => { h.post = at(v3(0, -7.4, 57), pl); });
  }
  private enterDesk(quiet = false) {
    const w = this.w; this.to(1); this.posts(); const old = w.enemies.filter((e) => e.hp > 0).map((e) => ({ k: e.kind as string, p: e.p.clone() })); w.enemies = []; w.shots = w.shots.filter((s) => s.mine);
    for (const h of this.crew) { const q = h.post()!, was = old.findIndex((o) => (o.k === 'bellhop' ? 'hop' : o.k) === h.kind); h.put(was >= 0 && !quiet ? old.splice(was, 1)[0].p : q.p); }
    if (!quiet) { w.saveCheck('desk'); w.say('haul.desk'); } w.goal(G + 'ring');
  }
  private ring() {
    const w = this.w; w.ev.push({ t: 'bell', p: this.P.bell.clone() }); w.stats.bell++; if (this.stage !== 1) return; this.to(2); w.goal(G + 'vault'); this.guide(DESK, STAND, 4.2);
    const zones = [Z.pipe, Z.lock];
    this.run({ wait: 1.8 }, { say: 'haul.ring' }, { ask: 'haul.talk1', then: (i) => this.plan.unshift({ say: 'haul.talk1' + 'abc'[i] }, { say: 'haul.why' }) }, { wait: 0.4 }, { ask: 'haul.talk2', then: (i) => this.plan.unshift({ say: 'haul.talk2' + 'abc'[i] }, { say: 'haul.hired' }) },
      { go: () => { for (const z of zones) w.power(z, 0.35, 3); this.low = 0.3; this.guide(DESK, null, 2.6); for (const l of ['desk', 'staffdoor', 'chand', 'lobby-12', 'lobby12']) w.lamp(l).dim = 0.3; this.mood([Z.lock], 'none'); }, wait: 2.6 }, { say: 'haul.flood' }, { wait: 0.8 }, { ask: 'haul.talk3', then: (i) => this.plan.unshift({ say: 'haul.talk3' + 'abc'[i] }) }, { wait: 0.6 },
      { go: () => { for (const z of zones) w.power(z, 1, 2.5); this.low = 1; this.guide(DESK, null, 2.8); for (const l of ['desk', 'staffdoor', 'chand', 'lobby-12', 'lobby12']) w.lamp(l).dim = 1; this.mood([Z.lock, Z.cellar], 'hotel'); this.hire(false); } }, { say: 'haul.staff' });
  }
  /** From here on the staff works for Juno: green lamps, trunks down, the door behind the desk opens. */
  private hire(quiet: boolean) {
    const w = this.w; this.kid.good = true; if (!quiet) w.use('hired', this.P.bell);
    const look = () => w.player.p; this.of('porter').forEach((h, i) => { const s = i < 3 ? -1 : 1, p = v3(s * 9.5, -10, 56 + (i % 3) * 6); h.post = () => ({ p, look: v3(0, -9, p.z) }); });
    this.of('hop').forEach((h, i) => { const s = i % 2 ? 1 : -1, p = v3(s * 7.4, -5.2, 55 + i * 2.2); h.post = () => ({ p, look: look() }); }); this.of('gardener').forEach((h, i) => { const p = v3((i % 2 ? 1 : -1) * 8, 0, 56 + i * 4); h.post = () => ({ p, look: look() }); }); this.of('guard').forEach((h) => { const p = v3(14, -4, 60); h.post = () => ({ p, look: look() }); });
    for (const d of ['staff', 'loft']) { w.door(d).mode = 'auto'; } w.door('staff').want = true; w.goal(G + 'vault'); this.to(3); if (!quiet) w.saveCheck();
  }

  /* -------------------------------------------------- clamps */
  private startClamps() {
    const w = this.w; this.to(4); w.goal(G + 'clamps'); w.saveCheck('clamps'); w.say('haul.clamps');
    this.P.levers.forEach((l, i) => { this.tow.point(l.id)!.on = !this.open[i]; w.thing(l.id + 'a').visible = !this.open[i]; });
    // the staff takes its places in the cellar
    this.of('porter').forEach((h, i) => { const a = (i / 6) * 6.283 + 0.3, p = v3(Math.cos(a) * 21, 10.5, Math.sin(a) * 21); h.post = () => ({ p, look: this.load.p }); });
    this.of('hop').forEach((h, i) => { const a = (i / 8) * 6.283, r = 9; h.post = () => { const b = a + this.t * 0.12; return { p: v3(Math.cos(b) * r, 7 + Math.sin(b * 3) * 1.5, Math.sin(b) * r), look: this.load.p }; }; });
    this.of('gardener').forEach((h, i) => { const a = i * 1.571 + 0.8, p = v3(Math.cos(a) * 24, 18, Math.sin(a) * 24); h.post = () => ({ p, look: v3(p.x * 2, 17, p.z * 2) }); }); this.of('guard').forEach((h) => { const p = v3(-14, 22, 8); h.post = () => ({ p, look: this.load.p }); });
  }
  private clamps(dt: number) {
    const w = this.w, t = this.tow, P = this.P; this.clampT += dt;
    P.levers.forEach((l, i) => {
      const held = t.held === l.id, a = w.thing(l.id), m = w.thing(l.id + 'a');
      if (held && !this.open[i]) {
        const d = sub(t.a, l.p).norm(), ok = d.dot(l.d) > 0.76, hard = t.strain > 0.6;
        this.pullT = ok && hard ? this.pullT + dt : Math.max(0, this.pullT - dt * 2); this.wrongT = !ok && hard ? this.wrongT + dt : this.wrongT;
        a.q.slerp(aim(add(scale(l.d, 1.6 - this.pullT * 0.3), scale(d, t.strain * 0.6))), damp(8, dt)); m.p.copy(l.p).addS(l.d, 4.2 + Math.sin(this.t * 6) * 0.5);
        if (this.pullT > 1.1) this.release(i);
      } else if (!held) { a.q.slerp(aim(this.open[i] ? add(scale(l.d, 0.5), scale(sub(v3(l.p.x * 1.4, l.p.y, l.p.z * 1.4), v3(0, l.p.y, 0)).norm(), -1)) : l.d), damp(5, dt)); m.p.copy(l.p).addS(l.d, 4.2 + Math.sin(this.t * 2.2 + i) * 0.35); }
    });
    const left = this.open.filter((x) => !x).length;
    this.once('ch1', this.clampT > 90 && left > 0, () => w.say('haul.clamps.h1')); this.once('ch2', (this.clampT > 180 || this.wrongT > 2.5) && left > 0, () => w.say('haul.clamps.h2')); this.once('ch3', this.clampT > 300 && left > 0, () => { w.say('haul.clamps.h3'); this.askPorters = 6; });
    if (this.askPorters > 0 && (this.askPorters -= dt) <= 0 && left > 0) { this.release(this.open.indexOf(false)); this.askPorters = 3; }
    if (left === 0 && !this.playing() && this.ease.every((e) => e > 0.95)) this.startHook();
  }
  private release(i: number) {
    const w = this.w, l = this.P.levers[i], t = this.tow; this.open[i] = true; this.pullT = 0; if (t.held === l.id) { t.lock = false; t.release(); } t.point(l.id)!.on = false; w.thing(l.id + 'a').visible = false;
    w.use('clamp', this.arm(l.arm)); w.lamp('jaw' + l.arm).on = false; w.fx('sparks', this.arm(l.arm), { size: 2 }); w.fx('dust', this.arm(l.arm), { size: 2 }); w.shake(0.35); this.once('good', true, () => w.say('haul.clamps.good')); w.saveCheck();
  }
  private arm(a: number) { return scale(this.P.arms[a].d, 4.4).add(v3(0, 1.5, 0)); }

  /* -------------------------------------------------- hook on, and up */
  private startHook(quiet = false) { const w = this.w; this.to(5); w.goal(G + 'hook'); for (const l of this.P.levers) this.tow.point(l.id)!.on = false; this.tow.point('load')!.on = true; if (!quiet) w.saveCheck('hook'); }
  private startUp(quiet = false) {
    const w = this.w; this.to(6); w.goal(G + 'up'); this.tow.lock = true; const a = w.water('sea'); a.speed = 1.2; a.to = -8; w.door('gate0').want = true;
    if (!quiet) { w.use('shaft', v3(0, 36, 0)); w.shake(0.5); w.saveCheck(); }
  }
  towed(id: string) { const w = this.w; if (id !== 'load' || this.stage !== 5) return; this.tow.lock = true; this.escort(); this.to(5); this.fired.add('hooked'); this.run({ wait: 0.6 }, { say: 'haul.hook' }, { say: 'haul.go' }, { go: () => this.startUp() }); w.saveCheck(); }
  loadHit(v: number, p: V3) { const w = this.w; if (this.stage < 6 || this.stage > 7) return; w.shake(Math.min(0.5, v * 0.04)); w.fx('sparks', p, { size: 1.4 }); w.use('vaultbump', p); this.w.campaign.facts.vaultBumps = (w.campaign.facts.vaultBumps ?? 0) + 1; if (v > 4 && this.t - (this.said.bump ?? -99) > 14) { this.said.bump = this.t; w.say('haul.bump'); } }
  /** The small screen: a bellhop flies next to the vault with a camera, and the Concierge picks the pictures. */
  monitor() {
    const w = this.w, l = this.load, st = this.stage; if (st < 5 || st > 7 || !this.tow.hooked || (st === 5 && this.stageT < 1)) return null;
    const up = l.q.up(), e = cross(up, v3(0, 0, 1)).norm(), g = cross(up, e), a = this.t * 0.16 + 1, at = (r: number, h: number, b = a) => l.p.clone().addS(up, h).addS(e, Math.cos(b) * r).addS(g, Math.sin(b) * r), sea = w.water('sea').y;
    if (this.boss && this.boss.t > 0.5 && this.did('g5') && !this.did('through')) { const d = w.door('gate5'); return { p: d.c.clone().addS(d.q.up(), 7).addS(d.q.fwd(), 9), look: w.thing('manager').p.clone(), up: d.q.fwd(), fov: 62, label: 'GATE 5, SHAFT CAMERA' }; }
    if (this.hold > 5) { const f = this.path(this.P.shaft.closest(v3(l.p.x, this.holdY + 3, l.p.z)).s); return { p: f.p.clone().addS(f.t, 13).addS(v3(1, 0, 0), 4), look: f.p.clone(), up: v3(0, 0, 1), fov: 70, label: 'GATE CLOSED' }; }
    if (st === 6 && this.gap() < 9 && this.gap() > -4) return { p: at(8.5, 7.5), look: v3(l.p.x, Math.max(sea, l.p.y - 6), l.p.z), up, fov: 58, label: 'WATER, ' + Math.max(0, Math.round(this.gap())) + ' M' };
    if (st === 6 && this.s > this.zoneS(3) - 4 && this.s < this.zoneS(2) - 60) return { p: at(6.5, -10.5), look: l.p.clone().addS(up, -4.4), up, fov: 62, label: 'BELLHOPS, PUSHING' };
    if (st === 6 && this.torn && this.s < this.zoneS(1) + 90) return { p: at(10, -9), look: l.p.clone().addS(up, -2), up, fov: 60, label: 'ALL STAFF, PUSHING' };
    return { p: at(9.4, 1.6), look: l.p.clone(), up, fov: 60, label: 'LUGGAGE, HANDLE WITH CARE' };
  }
  private said: Record<string, number> = {};
  gap() { return this.load.p.y - 5 - this.w.water('sea').y; }

  /** The crew around the vault. Who is there depends on the floor. */
  private escort() {
    const P = this.P, up = () => this.path(this.s).t, frame = (a: number, r: number, h: number) => { const t = this.load.q.up(), e = cross(t, v3(0, 0, 1)).norm(), g = cross(t, e); return this.load.p.clone().addS(t, h).addS(e, Math.cos(a) * r).addS(g, Math.sin(a) * r); };
    const land = (k: number) => P.landings.find((l) => l.n === k)!;
    const wait = (k: number, x: number, h: number) => { const l = land(k), sd = cross(Y, l.d).norm(); const p = l.c.clone().addS(l.d, 1.5).addS(sd, x).add(v3(0, h, 0)); return { p, look: l.c.clone().addS(l.d, -14) }; };
    this.of('porter').forEach((h, i) => { h.speed = 40; h.post = () => (this.s < this.zoneS(6) - 6 ? wait(6, (i - 2.5) * 2.7, 3 + (i % 2) * 2.6) : (() => { const a = (i / 6) * 6.283 + this.t * 0.15, p = frame(a, 6.3, i % 2 ? 2.2 : -1.6); return { p, look: frame(a, 14, i % 2 ? 6 : 2) }; })()); });
    this.of('guard').forEach((h) => { h.speed = 40; h.post = () => (this.s < this.zoneS(6) - 30 ? wait(6, 0, 7) : this.s < this.zoneS(1) ? { p: this.inShaft(this.s + 34, 2.2 + Math.sin(this.t * 0.4), 8), look: this.inShaft(this.s + 70, 0, 0) } : { p: frame(0.5, 6.4, -6.5), look: frame(0, 0, 20) }); });
    this.of('hop').forEach((h, i) => { h.speed = 44; h.post = () => (this.s < this.zoneS(3) - 6 ? wait(3, (i - 3.5) * 1.9, 2.4 + (i % 3) * 1.9) : (() => { const a = (i / 8) * 6.283 + (i % 2) * 0.2 + this.t * 0.3; return { p: frame(a, 2.9, -6.4 - Math.max(0, Math.sin(this.t * 3 + i * 2.4)) * 1.2), look: frame(a, 1, 20) }; })()); });
    this.of('gardener').forEach((h, i) => { h.speed = 44; h.post = () => (this.s < this.zoneS(2) - 6 ? wait(2, (i - 1.5) * 3.4, 4 + (i % 2) * 2) : this.s < this.zoneS(1) ? { p: this.inShaft(this.s + 26, i * 1.571 + this.t * 0.9, 6), look: this.inShaft(this.s + 60, i * 1.571, 4) } : (() => { const a = i * 1.571 + 0.4; return { p: frame(a, 5.4, -6.2), look: frame(a, 0, 20) }; })()); });
    void up;
  }

  private climb(dt: number) {
    const w = this.w, pl = w.player, t = this.tow, l = this.load, P = this.P, sea = w.water('sea');
    // lost the ship, or went back to the checkpoint: put the load below it again
    if (w.stats.deaths !== this.dead || l.p.dist(pl.p) > t.len + 26) { if (pl.alive) { this.dead = w.stats.deaths; this.reset(); } }
    const c = P.shaft.closest(pl.p); if (pl.p.y > TOP - 2) this.s = P.shaft.len; else if (c.d < 20) this.s = c.s; this.best = Math.max(this.best, this.s);
    const zone = [7, 6, 5, 4, 3, 2, 1, 0].find((_, i) => pl.p.y < CUT[i + 1]) ?? 0;
    const floor = (k: number, lead: number, f: () => void) => this.once('up' + k, this.s > this.zoneS(k) - lead, () => { f(); w.saveCheck('up' + k); });
    floor(7, -14, () => { w.say('haul.up7'); }); for (const [k, y] of [[0, 104], [1, 146], [2, 186]] as const) this.once('jet' + k, this.stage === 6 && pl.p.y > y - 8 && pl.p.y < y + 30, () => this.burst(k, y));
    floor(6, 12, () => { w.say('haul.up6'); this.fallT = 7; this.once('whistle', true, () => this.run({ wait: 7 }, { say: 'haul.whistle' })); });
    floor(5, 10, () => { this.fallT = 1e9; }); this.gate(dt);
    floor(4, 10, () => { w.say('haul.up4'); });
    floor(3, 10, () => { w.say('haul.up3'); }); floor(2, 10, () => { w.say('haul.up2'); });
    floor(1, -40, () => { this.torn = true; w.say('haul.up1'); w.fx('sparks', t.a, { size: 3 }); w.use('strand', t.a); w.shake(0.4); });
    this.shut('gate4', 868); this.shut('gate3', 1094);
    // how much of its speed the tug has left
    const want = zone >= 4 ? 0.62 : zone === 3 ? 0.95 : zone === 2 ? 0.8 : this.torn ? (this.s < this.zoneS(1) + 78 ? 0.42 : 1) : 0.66; this.tug += (want - this.tug) * damp(1.2, dt); t.drag = this.tug;
    if ((zone === 3 || (this.torn && this.s > this.zoneS(1) + 78)) && pl.alive) pl.boost = Math.min(100, pl.boost + 22 * dt);
    this.sea(dt, sea); this.falling(dt, zone); this.hedge(zone);
    this.once('sky', pl.p.y > 1560, () => { this.run({ say: 'haul.sky' }); w.saveCheck('sky'); });
    if (pl.p.y > TOP + 6 && l.p.y > TOP + 1) { this.to(7); { const a = w.water('sea'); a.y = Math.max(a.y, TOP - 150); } w.goal(G + 'down'); w.thing('hoop').visible = w.thing('hotelglow').visible = true; w.saveCheck(); w.say('haul.down'); const r = (i: number, n: number) => { const a = 2.2 + (i / n) * 3.9; return v3(Math.cos(a) * 26, TOP + 3.4, Math.sin(a) * 26); }; this.crew.forEach((h, i) => { const p = r(i, this.crew.length); h.speed = 16; h.post = () => ({ p, look: this.load.p }); }); }
  }

  /** Rises behind the load. Never far away, and never faster than a player who keeps going. */
  private sea(dt: number, a: { y: number; to: number; speed: number }) {
    const w = this.w, l = this.load, D = w.diff, gap = this.gap(), easy = D.damage < 0.6; this.tow.water = a.y;
    if (this.hold > 0) { this.hold -= dt; a.to = Math.min(SEA, this.holdY); a.speed = 6; if (this.hold <= 0) { w.fx('splash', v3(l.p.x, this.holdY, l.p.z), { size: 6 }); w.use('gateburst', v3(l.p.x, this.holdY, l.p.z)); w.shake(0.45); } return; }
    if (this.stageT < 4 && this.s < 60) { a.to = l.p.y - 16; a.speed = 4; return; }
    const near = this.torn ? 6 : easy ? 24 : 15, base = easy ? 1.2 : 2 + D.damage * 0.9; a.to = SEA; a.speed = a.y >= SEA ? 0 : clamp(base + (gap - near) * 0.42 + Math.max(0, l.v.y) * 0.5, 0.4, 46);
    if (gap < 1) a.speed = Math.min(a.speed, this.wetT > 6 ? 2.6 : 1.1);
    const wet = this.tow.wet; if (wet > 0.12) { this.wetT += dt; if (this.t - (this.said.wet ?? -99) > 11) { this.said.wet = this.t; w.say('haul.wet'); } } else this.wetT = Math.max(0, this.wetT - dt * 3);
    if (this.wetT > 7 && wet > 0.7 && w.player.alive && !easy) w.hurt(4 * D.damage, v3(0, -1, 0), true);
    if (a.y > w.player.p.y) w.hurt(5, v3(0, -1, 0), true);
    if (a.y < SEA - 4 && ((this.t * 3) | 0) !== (((this.t - dt) * 3) | 0)) w.fx('splash', add(v3(l.p.x, a.y, l.p.z), v3(w.rng.range(-9, 9), 0, w.rng.range(-9, 9))), { size: 2.4 });
  }
  /** Water breaks through the wall. */
  private burst(k: number, y: number) {
    const w = this.w, s = this.P.shaft.closest(v3(this.path(this.s).p.x, y, this.path(this.s).p.z)).s; for (let i = 0; i < 2; i++) { const a = k * 2.1 + i * 2.6, p = this.inShaft(s + i * 5, a, R - 0.4), d = sub(this.inShaft(s + i * 5 - 2, a, 0), p).norm(), q = w.thing('jet' + ((k * 2 + i) % 5)); q.p.copy(p); q.q = Quat.look(d); q.visible = true; this.jets.push({ t: q, life: 14 }); w.fx('splash', p, { d, size: 4 }); w.fx('dust', p, { d, size: 3 }); w.use('wallburst', p); }
    w.shake(0.5);
  }
  private spray(dt: number) { for (const j of this.jets) { j.life -= dt; const d = j.t.q.fwd(); if (((this.t * 8) | 0) !== (((this.t - dt) * 8) | 0)) this.w.fx('splash', j.t.p.clone().addS(d, 9), { d, size: 1.4 }); for (const [p, v, k] of [[this.load.p, this.load.v, 9], [this.w.player.p, this.w.player.v, 14]] as const) { const r = sub(p, j.t.p), x = r.dot(d); if (x > 0 && x < 16 && r.addS(d, -x).len() < 4) v.addS(d, k * dt); } if (j.life <= 0 || j.t.p.y < this.w.water('sea').y - 2) j.t.visible = false; } this.jets = this.jets.filter((j) => j.t.visible); }

  /** Floor 6: the Lifeguard whistles, a red ring shows the place, then something falls. */
  private falling(dt: number, zone: number) {
    const w = this.w, pl = w.player; if (zone === 6 || (zone === 1 && !this.torn)) this.fallT -= dt;
    if (this.fallT <= 0) {
      this.fallT = clamp(4.6 - w.diff.rate * 0.9, 2.4, 5); const i = [0, 1, 2, 3, 4].find((k) => !this.fall.some((f) => f.t.id === 'block' + k)), m = [0, 1, 2].find((k) => !this.fall.some((f) => f.m.id === 'mark' + k));
      if (i !== undefined && m !== undefined) { const a = w.rng.range(0, 6.283), r = w.rng.range(2, 6.5), t = w.thing('block' + i), k = w.thing('mark' + m), g = this.of('guard')[0]; t.p.copy(this.inShaft(this.s + 74, a, r)); this.fall.push({ t, m: k, v: 0, wait: 1.5, off: v3(a, r, 0) }); w.use('whistle', g.p); }
    }
    for (const f of this.fall) {
      f.wait -= dt; const ahead = this.path(this.s + 20); f.m.visible = f.t.p.y > pl.p.y + 2; if (f.m.visible) { f.m.p.copy(this.inShaft(Math.min(this.s + 20, this.P.shaft.closest(f.t.p).s), f.off.x, f.off.y)); f.m.q = aim(ahead.t); }
      if (f.wait > 0) continue; f.t.visible = true; f.v = Math.min(26, f.v + 9 * dt); const s = this.P.shaft.closest(f.t.p).s, to = this.inShaft(s - 4, f.off.x, f.off.y), d = sub(to, f.t.p).norm(); f.t.p.addS(d, f.v * dt); f.t.q.mul(Quat.axis(0.6, 0.3, 0.74, dt * 2.2)).norm();
      if (pl.alive && f.t.p.dist(pl.p) < 1.5 + w.flight.radius + 0.4) { w.hurt(9 * (0.6 + w.diff.damage * 0.4), sub(f.t.p, pl.p)); pl.v.addS(sub(pl.p, f.t.p).norm(), 12); this.smash(f.t); f.v = -1; }
      else if (this.gap() < 60 && f.t.p.dist(this.load.p) < 7.6) { const h = this.of('porter').reduce((a, b) => (a.p.dist(f.t.p) < b.p.dist(f.t.p) ? a : b)); h.brace = 0.6; h.v.addS(d, 9); w.use('trunkblock', h.p); w.fx('sparks', h.p, { size: 2 }); this.load.v.addS(d, 1.5); this.smash(f.t); f.v = -1; }
    }
    this.fall = this.fall.filter((f) => { const out = f.v < 0 || (f.v > 0 && f.t.p.y < this.w.water('sea').y); if (out) { if (f.v > 0) w.fx('splash', f.t.p, { size: 4 }); f.t.visible = f.m.visible = false; f.t.p.set(0, -60, 0); } return !out; });
  }
  private smash(t: Thing) { const w = this.w; w.ev.push({ t: 'boom', p: t.p.clone(), size: 1.3, kind: 'crate' }); w.fx('shatter', t.p, { size: 2 }); w.fx('dust', t.p, { size: 2 }); }

  /** Floor 5: the gate comes down too early, and the Night Manager puts its shoulders between the halves. */
  private gate(dt: number) {
    const w = this.w, d = w.door('gate5'), y = d.c.y, pl = w.player, m = w.thing('manager'), gl = w.thing('gloveL'), gr = w.thing('gloveR');
    this.once('g5', this.stage === 6 && pl.p.y > y - 62 && pl.p.y < y + 5, () => { w.say('haul.up5'); d.want = false; w.use('gatefall', d.c); w.shake(0.3); this.boss = { p: this.path(this.s + 85).p, t: 0 }; });
    if (!this.boss) return; const b = this.boss; b.t += dt; const past = this.load.p.y > y + 9;
    if (!past) {
      // it catches the halves at a bit more than half
      if (d.open < 0.6) { d.open = 0.6 + Math.sin(this.t * 7) * 0.008; d.want = true; this.once('caught', true, () => { w.use('gatehold', d.c); w.fx('sparks', d.c, { size: 3 }); w.shake(0.35); }); } else if (d.open < 0.68 && d.want) { d.open = 0.6; }
      const r = d.q.right(), side = d.q.up(), c = d.c.clone().addS(side, -8.6).add(v3(0, 1.2, 0)); b.p.lerp(c, damp(3.2, dt)); m.visible = gl.visible = gr.visible = true; m.p.copy(b.p); m.q.slerp(Quat.look(sub(pl.p, b.p).norm()), damp(4, dt));
      const o = d.open * d.open * (3 - 2 * d.open) * (d.hw + 0.1); for (const [g, s] of [[gl, -1], [gr, 1]] as const) { const at = d.c.clone().addS(r, s * (o + 0.3)).addS(side, -5.5).add(v3(0, 0.3, 0)); g.p.lerp(at, damp(b.t < 1.4 ? 2 : 9, dt)); g.q = Quat.look(scale(r, s), Y); }
    } else if (!this.did('through')) { this.fired.add('through'); d.want = false; this.hold = 9; this.holdY = y - 1; w.use('gateshut', d.c); w.saveCheck('up4'); } else { gl.p.lerp(m.p, damp(3, dt)); gr.p.lerp(m.p, damp(3, dt)); if (d.open === 0) { m.visible = gl.visible = gr.visible = false; this.boss = null; w.shake(0.4); w.fx('dust', d.c, { size: 5 }); } else { d.open = Math.max(0, d.open - dt * 0.6); m.p.y -= dt * 3; } }
  }
  /** Floors 4 and 3: the Concierge closes a gate behind us. It holds the ocean for some seconds. */
  private shut(id: string, y: number) { this.once(id, this.load.p.y > y + 9 && this.stage === 6, () => { const w = this.w, d = w.door(id); d.want = false; this.hold = 7; this.holdY = y - 1; w.use('gateshut', d.c); }); }
  /** Floor 2: gardeners cut the hedge open before we get there. */
  private hedge(zone: number) {
    if (zone > 3 || zone < 1) return; const w = this.w, y = w.player.p.y;
    for (const t of w.things) if (t.visible && t.data.plug !== undefined && t.id.startsWith('bush') && t.p.y < y + 27 + (t.data.k ?? 0)) { t.visible = t.solid = false; w.fx('dust', t.p, { size: 3 }); w.ev.push({ t: 'fx', kind: 'leaves' as any, p: t.p.clone(), d: v3(0, -1, 0), size: 4 }); w.use('hedgecut', t.p); break; }
  }
  /** Floors that are under water go out, one after the other. */
  private dark(y: number) { if (this.stage < 6) return; const w = this.w; for (let k = 0; k < 7; k++) this.once('dark' + k, y > CUT[k + 1] - 60, () => { w.power(Z.s7 + k, 0.12, 3); w.lamp('land' + (7 - k)).on = false; }); this.once('darkcellar', y > 30, () => { w.power(Z.cellar, 0.1, 2); }); }
  /** A shot opens the tap of a barrel for some seconds. */
  private taps(dt: number) { if (this.stage > 5) return; const w = this.w; for (const t of w.things) if (t.model === 'tap' && t.data.tap > 0) { const n = t.data.tap, d = t.q.fwd(); t.data.tap -= dt; if (((n * 14) | 0) !== ((t.data.tap * 14) | 0)) w.fx('splash', t.p.clone().addS(d, 0.4).add(v3(0, -0.8, 0)), { d: v3(d.x * 0.5, -1, d.z * 0.5), size: 0.8 }); } }
  hit(t: Thing, s: Shot) {
    const w = this.w; if (!s.mine || this.chess.hit(t, s)) return;
    if (t.model === 'tap') { t.data.tap = 5; w.use('tap', t.p); return; }
    if (t.id === 'bell') { this.ring(); return; }
    if (t.data.plug !== undefined && t.id.startsWith('ice') && t.hp <= 0 && t.visible) { t.visible = t.solid = false; w.fx('shatter', t.p, { size: 4 }); w.use('icebreak', t.p); return; }
    const h = this.crew.find((x) => x.here && (t === x.body || t.id === x.kind + x.i + 'k' || (x.kind === 'porter' && t.id === 'trunk' + x.i))); if (h) { h.v.addS(s.d, 4); this.once('shot', this.stage < 3, () => w.say('haul.shot')); }
  }

  /* -------------------------------------------------- the last meters */
  private land(dt: number) {
    const w = this.w, l = this.load, P = this.P, t = this.tow, sea = w.water('sea'); t.drag = 0.7; sea.to = TOP - 56; sea.speed = sea.y < sea.to ? Math.min(15, sea.speed + 4 * dt) : 0;
    if (w.stats.deaths !== this.dead && w.player.alive) { this.dead = w.stats.deaths; l.p.copy(w.player.p).add(v3(0, -16, 0)); if (l.p.y < TOP + 5.2) l.p.y = TOP + 5.2; }
    const d = sub(l.p, P.pad), low = d.y - 5.05; d.y = 0; const off = d.len();
    if (off < 6 && low < 12) l.v.addS(d, -1.1 * dt).mul(1 - damp(0.9, dt));
    if (off < 2.4 && low < 1.6 && l.v.len() < 7) { this.settled += dt; } else this.settled = 0;
    if (this.settled > 0.25 && this.stage === 7) { this.to(8); l.fixed = true; t.lock = false; t.release(); t.point('load')!.on = false; w.thing('hoop').visible = false; w.use('vaultdown', P.pad); w.fx('dust', P.pad, { size: 5 }); w.fx('sparks', t.a, { size: 2 }); w.shake(0.3); w.saveCheck(); this.run({ wait: 1.6 }, { say: 'haul.stop' }, { wait: 0.8 }, { go: () => { w.scene('haul.end'); this.to(9); } }); }
  }

  /* -------------------------------------------------- */
  step(dt: number) {
    const w = this.w, p = w.player.p, L = w.level, t = this.tow; this.talk(dt); this.chess.step(dt, this.stage < 5); if (this.stage < 4) { this.turnView(dt); this.voiceLight(dt); }
    if (this.stage >= 7) { const y = w.water('sea').y; w.thing('hotelglow').p.y = y - 2.2; w.lamp('hotel').p.y = y + 3; } // the lights of the hotel, in the water below the hall
    switch (this.stage) {
      case 0:
        w.goal(G + 'corridor'); this.once('intro', true, () => { w.scene('haul.intro'); w.saveCheck('shed'); }); this.once('dray', this.t > 1.5, () => w.say('haul.dray'));
        this.once('break', w.zone === Z.rest, () => w.say('haul.break'));
        this.once('last', w.zone === Z.pipe && p.x < 44, () => { w.saveCheck(); w.spawnGroup('last'); w.say('haul.last'); this.said.last = this.t; });
        // the door gives way when the guards do
        if (this.did('last')) { this.once('more', w.alive('last') <= 2 && p.z > 104, () => w.spawnGroup('last2', true)); this.once('hall', (this.did('more') && w.alive('last', 'last2') <= 1) || this.t - this.said.last > 90, () => { w.door('hall').mode = 'auto'; w.use('clamp', w.door('hall').c); }); }
        if (w.zone === Z.lock && p.z < 91) { if (!this.did('last')) { this.fired.add('last'); w.say('common.past'); } this.enterDesk(); }
        break;
      case 1: if (w.touching(w.thing('bell'), 0.35)) this.ring(); break;
      case 2: break;
      case 3:
        this.once('in', w.zone === Z.cellar && p.z < 29, () => { w.saveCheck('vault'); w.say('haul.in'); this.said.in = this.t; });
        this.once('fink', this.did('in') && (p.dist(this.P.phone) < 9.5 || this.t - this.said.in > 40), () => { w.use('phone', this.P.phone); this.run({ wait: 0.5 }, { say: 'haul.fink' }, { wait: 0.6 }, { go: () => w.mute('biscuit', false) }, { say: 'haul.coffee' }, { go: () => this.startClamps() }); });
        break;
      case 4: this.clamps(dt); break;
      case 5: break;
      case 6: this.climb(dt); break;
      case 7: this.land(dt); break;
      case 9: w.finish(); break;
    }
    if (this.stage === 6) this.spray(dt);
    // the arms let go one by one, and the vault settles a little each time
    this.ease.forEach((e, i) => { this.ease[i] = e + ((this.open[i] ? 1 : 0) - e) * damp(1.8, dt); const a = this.P.levers[i].arm, d = this.P.arms[a].d, j = w.thing('jaw' + a); j.p.copy(scale(d, 7 + this.ease[i] * 2.2)).add(v3(0, 1.5 + this.ease[i] * 0.6, 0)); });
    if (this.stage < 5 || (this.stage === 5 && !t.hooked)) { const n = this.ease.reduce((a, b) => a + b, 0); this.load.p.set(Math.sin(this.t * 0.9) * 0.05 * n, -0.12 * n + Math.sin(this.t * 1.3) * 0.04 * n, Math.cos(this.t * 0.8) * 0.05 * n); }
    else if (this.stage === 5 && this.load.p.y < -1.2) { this.load.p.y = -1.2; this.load.v.y = Math.max(0, this.load.v.y); }
    if (this.stage >= 8) { this.load.p.lerp(add(this.P.pad, v3(0, 5.45, 0)), damp(5, dt)); this.load.q.slerp(new Quat(), damp(4, dt)); }
    const v = w.thing('vault'); v.p.copy(this.load.p); v.q.copy(this.load.q); const g = w.thing('guests'); g.p.copy(v.p); g.q.copy(v.q);
    // the hatch is part of the vault, the light of its windows goes with it, and so does the shine of the water
    const h = w.thing('hatch'); this.hatch += ((v.data?.hatch ? 1 : 0) - this.hatch) * damp(1.6, dt); v.q.rot(HINGE, h.p).add(v.p); h.q = v.q.clone().mul(Quat.axis(0, 0, 1, this.hatch * 1.72));
    w.lamp('vault').p.copy(v.p).add(v3(-1.5, -7.2, 0)); const sea = w.water('sea'), sl = w.lamp('sea'); sl.p.set(this.load.p.x, sea.y + 3.4, this.load.p.z); sl.on = this.stage === 6; this.dark(sea.y); this.taps(dt);
    for (let i = 0; i < LINKS - 1; i++) { const k = w.thing('link' + i); k.visible = t.hooked; if (!t.hooked) continue; const a = t.rope[i], b = t.rope[i + 1], d = sub(b, a), l = d.len(); k.p.copy(a).lerp(b, 0.5); k.q = aim(d); k.scale = l; }
    for (const h of this.crew) h.step(dt, this.n);
    void L; void SEA;
  }
}
