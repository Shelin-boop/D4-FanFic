import { dispatchHit, dispatchStep } from './laundry-dispatch';
import { Quat, V3, add, clamp, cross, damp, scale, sub, v3 } from '../core/math';
import { Pairs } from './laundry-socks';
import type { Enemy } from '../sim/enemy';
import { Kite, launchKite } from '../sim/kite';
import type { Input, Shot, Thing, World } from '../sim/world';
import { ChapterScript } from './chapter';
import { BASKET, BOIL, CUT, DRUM, END, HALL, HAZ, KWAY, NODES, PRESSES, RUN, SORT, STATION, WASH, WASHERS, Z, atDrum, onWay, railAt, wayAt } from './laundry-route';

const NAMES = ['in', 'wash', 'boiler', 'steam', 'press', 'robes', 'run', 'run2', 'run3', 'run4', 'run5', 'out'];
const wrap = (a: number) => { const q = Math.PI * 2; a %= q; return a > Math.PI ? a - q : a < -Math.PI ? a + q : a; };
const TAU = Math.PI * 2, TOWELS = 48, FRAMES = HAZ.map((h) => wayAt(h.s)), CUTS = [CUT.b, CUT.c, CUT.d, CUT.e].map((i) => RUN.s[i]);
/** rooms with enough laundry around that an explosion throws some of it into the air */
const LINEN = new Set<number>([Z.sorting, Z.gate, Z.wash, Z.press, Z.lines, Z.out, Z.socks, Z.belt]);
/** A piece of washing in a drum: sticks to the wall (a: angle from the bottom) or falls (y, z, vy, vz). */
interface Load { t: Thing; x: number; a: number; r: number; y: number; z: number; vy: number; vz: number; up: boolean; w: V3; rest: number }
interface Towel { t: Thing; v: V3; w: V3; life: number }

/** Story, goals and own rules of chapter 3. Stages: see NAMES, all parts of the last flight are stage 6. */
export class LaundryScript extends ChapterScript {
  private towels: Towel[] = []; private seen: object | null = null; private nextTowel = 0;
  private spin: Record<string, { a: number; v: number; run: number }> = {};
  private kite: Kite | null = null; private kiteT = 0; private kiteWait = 0; private away = true; private puzzleT = 0; private step3 = 0;
  private way = { i: 0, s: 0, off: 0 }; private foam = -60; private flakes = { t: 0, n: 0 }; private part = 0; private hitT = 0; private dead = false; private down: number[] = HAZ.map(() => -1); private wind: number[] = HAZ.map(() => 0);
  private calm = 0; private pt = 0; private slam = PRESSES.map(() => 0); private sack = 0; private pressed = new Set<string>();

  readonly pairs: Pairs; private loads: Record<string, Load[]> = {}; private needle = -2.1; private needleV = 0;

  constructor(w: World) {
    super(w); this.pairs = new Pairs(w);
    for (const m of WASHERS) this.loads[m.id] = Array.from({ length: 8 }, (_, j) => ({ t: w.thing(`load_${m.id}_${j}`), x: 2.6 + ((j * 5) % 11), a: 0, r: 8 - (j % 3) * 0.9, y: 0, z: 0, vy: 0, vz: 0, up: false, w: v3(Math.sin(j * 2.3), Math.cos(j * 1.7), Math.sin(j * 5.1)).norm(), rest: (j - 3.5) * 0.13 }));
    for (let i = 0; i < TOWELS; i++) this.towels.push({ t: w.thing('towel' + i), v: v3(), w: v3(), life: 0 });
    for (const m of WASHERS) this.spin[m.id] = { a: m.c.z, v: 0, run: 0 };
  }

  /* -------------------------------------------------- where to go */
  target(): V3 | null {
    const w = this.w, R = w.level.rooms!;
    switch (this.stage) {
      case 0: return w.door('gate').mode === 'locked' ? this.foe() ?? R.sorting.c : R.wash.c;
      case 1: case 2: return STATION;
      case 3: return R.press.c;
      case 4: return R.robes.c;
      case 5: return this.did('start') ? wayAt(16).p : add(BASKET, v3(0, 7, 5));
      case 6: return wayAt(this.way.s + 40).p;
      default: return w.level.exit!.c;
    }
  }
  /** Puzzle and last flight, the way a player does it. */
  aid(): { shoot?: V3; go?: V3; wait?: boolean; kite?: boolean } | null {
    const w = this.w;
    if (this.stage === 2) {
      if (this.kite) return { go: this.kiteWay(), kite: true };
      if (w.player.p.dist(STATION) < 12) return { go: STATION };
    }
    if (this.stage === 5 && !this.did('start') && w.player.p.dist(BASKET) < 9) return { wait: true };
    if (this.stage === 6) {
      const s = this.way.s, h = HAZ.find((q) => q.s > s + 1), f = wayAt(s + 15), k = h ? clamp(1.5 - (h.s - s) / 42, 0, 1) : 0;
      return { go: f.p.addS(f.r, (h?.lane[0] ?? 0) * k).addS(f.u, (h?.lane[1] ?? 0) * k) };
    }
    return null;
  }
  private kiteWay() {
    const k = this.kite!; let i = this.step3; while (i < KWAY.length - 1 && (k.p.dist(KWAY[i]) < 1.5 || k.p.dist(KWAY[i + 1]) < k.p.dist(KWAY[i]))) i++; this.step3 = i;
    let j = i; while (j < KWAY.length - 1 && j < i + 2 && this.w.bvh.clear(k.p, KWAY[j + 1])) j++; return KWAY[j];
  }

  jump(cp: string) {
    const w = this.w, n = NAMES.indexOf(cp); if (n < 0) return;
    for (const k of ['init', 'hello', 'sign', 'bell', 'doors']) if (n >= 1) this.fired.add(k);
    if (n >= 1) { w.door('gate').mode = 'auto'; if (n < 4) w.spawnGroup('wash'); }
    if (n === 2) w.spawnGroup('boiler');
    if (n >= 3) { this.fired.add('kite'); this.steam(false); if (n === 3) { this.fired.add('wave2'); w.spawnGroup('wash2'); } }
    if (n >= 4) { w.door('robes').mode = 'auto'; this.fired.add('wave2'); } if (n === 4) w.spawnGroup('press');
    if (n >= 6) { for (const k of ['robes', 'robe2', 'start', 'open']) this.fired.add(k); w.door('line').want = true; w.door('robes').mode = 'locked'; }
    this.to(n < 6 ? n : n < 11 ? 6 : 7);
    if (this.stage === 6) { this.part = n - 6; this.dead = true; for (let i = 1; i <= this.part; i++) this.fired.add('part' + i); }
  }

  /* -------------------------------------------------- things that happen */
  killed(e: Enemy) {
    const w = this.w; this.throwTowels(e.p, 3, 9);
    if ((e.group === 'gate' || e.group === 'bells1') && !w.alive('gate', 'bells1')) { w.door('gate').mode = 'auto'; w.use('door-free', w.door('gate').c); if (!this.did('past')) this.once('clear1', true, () => w.say('common.clear')); }
    if (this.stage === 4 && !w.alive('press')) this.once('clear3', true, () => w.say('common.clear'));
  }
  retreats() { this.once('ret', true, () => this.w.say('common.retreat')); }
  hit(t: Thing, s: Shot) {
    const w = this.w; if (!s.mine) return;
    if (t.id.startsWith('psock') || t.id === 'grandtill') this.pairs.hit(t, s.d);
    else if (t.id.startsWith('start_')) this.press(t.id.slice(6), t);
    else if (t.id.startsWith('holes') || t.id.startsWith('hang')) dispatchHit(w, t, s.p, this.t);
    else if (t.id.startsWith('towel')) { const k = this.towels[Number(t.id.slice(5))]; k.v.addS(s.d, 9).add(v3(0, 4, 0)); }
    else if (t.id.startsWith('sack') || t.id.startsWith('bin')) {
      if (t.hp > 0) { t.data.swing = 1; w.use('sack-hit', t.p); return; }
      t.visible = false; t.solid = false; t.data.back = 45; this.throwTowels(t.p, 9, 8); w.drop((['ammo', 'ammo', 'shield', 'hound'] as const)[w.rng.int(4)], t.p);
    }
  }
  /** START: the drum spins up and throws out what is in it. */
  private press(id: string, t: Thing) {
    const w = this.w, d = this.spin[id], m = WASHERS.find((x) => x.id === id)!; if (d.run > 5) return;
    d.run = 7; t.data.lit = 7; w.use('washer-start', t.p); w.fx('steam', t.p, { d: v3(-m.side, 0, 0), size: 1 }); this.once('button', m.open, () => w.say('laundry.start.button'));
    if (m.open) { const p = atDrum(m, 1); for (let i = 0; i < 9; i++) this.towel(add(p, v3(0, w.rng.range(-5, 5), w.rng.range(-5, 5))), v3(-m.side * w.rng.range(9, 22), w.rng.range(2, 12), w.rng.range(-6, 6))); }
    if (!this.pressed.has(id)) { this.pressed.add(id); w.drop(this.pressed.size % 3 ? 'ammo' : 'shield', atDrum(m, -3)); if (this.pressed.size === WASHERS.length) for (let i = 0; i < 24; i++) this.towel(v3(w.rng.range(-12, 12), 17, w.rng.range(WASH.z0 + 8, WASH.z1 - 8)), v3(w.rng.range(-3, 3), 0, w.rng.range(-3, 3))); }
  }

  /* -------------------------------------------------- towels in the air */
  private towel(p: V3, v: V3) { const r = this.w.rng, k = this.towels[this.nextTowel++ % TOWELS]; k.t.p.copy(p); k.t.q = Quat.axis(0, 1, 0, r.range(0, 6)).mul(Quat.axis(1, 0, 0, r.range(-1, 1))); k.v.copy(v); k.w.set(r.range(-4, 4), r.range(-4, 4), r.range(-4, 4)); k.life = r.range(5, 8); k.t.visible = true; k.t.scale = 0.999; }
  private throwTowels(p: V3, n: number, speed: number) { const r = this.w.rng; for (let i = 0; i < n; i++) { const d = r.dir(); d.y = Math.abs(d.y) + 0.3; this.towel(add(p, scale(d, 0.8)), d.mul(speed * r.range(0.5, 1.3))); } }
  private fly(dt: number) {
    const w = this.w, q = Quat;
    // everything that exploded since the last step
    const ev = w.ev; let i = this.seen ? ev.lastIndexOf(this.seen as never) + 1 : 0; for (; i < ev.length; i++) { const e = ev[i]; if (e.t === 'boom' && e.size > 0.75 && LINEN.has(w.zone) && e.p.dist(w.player.p) < 80) this.throwTowels(e.p, e.size > 1.6 ? 7 : 4, 7 + e.size * 3); }
    this.seen = ev[ev.length - 1] ?? null;
    for (const k of this.towels) {
      if (k.life <= 0) continue; k.life -= dt; const t = k.t; if (k.life <= 0) { t.visible = false; continue; }
      const sp = k.v.len(); k.v.mul(1 - damp(0.5 + sp * 0.05, dt)); k.v.y -= 8 * dt; if (k.v.y < -4.2) k.v.y = -4.2; k.v.x += Math.sin(k.life * 3 + k.w.x) * 3 * dt; k.v.z += Math.cos(k.life * 2.6 + k.w.y) * 3 * dt;
      const l = sp * dt; if (l > 1e-4 && ((k.life * 120) | 0) % 2 === 0 && w.bvh.cast(t.p, k.v.clone().mul(1 / sp), l * 2 + 0.3)) { if (w.bvh.hitN.y > 0.5) { k.v.set(0, 0, 0); k.w.mul(0); k.life = Math.min(k.life, 3); t.p.addS(w.bvh.hitN, 0.05); } else k.v.addS(w.bvh.hitN, -k.v.dot(w.bvh.hitN) * 1.4); }
      if (k.w.len2() > 0) { t.p.addS(k.v, dt); const a = k.w.len(); t.q = q.axis(k.w.x / a, k.w.y / a, k.w.z / a, a * dt).mul(t.q).norm(); k.w.mul(1 - damp(0.3, dt)); }
      t.scale = Math.min(0.999, k.life * 1.4);
    }
  }

  /* -------------------------------------------------- machines of the hotel */
  private machines(dt: number) {
    const w = this.w, on = this.stage >= 3, here = w.zone;
    if (here === Z.lift || here === Z.sorting || here === Z.gate || here === Z.belt || here === Z.socks) {
      this.sack += dt * 0.045;
      for (let i = 0; i < 8; i++) { const t = w.thing('sack' + i), a = this.sack + (i / 8) * TAU, r = railAt(a); this.back(t, dt); const sw = (t.data.swing = (t.data.swing ?? 0) * (1 - damp(1.1, dt))); t.p.set(r.x, r.y - 2.3, r.z); t.q = Quat.axis(Math.cos(a), 0, -Math.sin(a), 0.05 * Math.sin(this.t * 1.3 + i) + sw * 0.5 * Math.sin(this.t * 6)); }
      for (let i = 0; i < 6; i++) { const t = w.thing('bin' + i); this.back(t, dt); const x = ((this.t * 2.4 + i * 10.4) % 62) - 31; t.p.set(-x, -5.95, -3); }
    }
    if (here === Z.wash || here === Z.workshop || here === Z.gallery || here === Z.gate || here === Z.belt || here === Z.boiler || here === Z.press) for (const m of WASHERS) {
      const d = this.spin[m.id], b = w.thing('start_' + m.id); d.run = Math.max(0, d.run - dt); const to = d.run > 0 ? 3.4 : on ? 0.55 : 0; d.v += (to - d.v) * damp(d.run > 0 ? 1.6 : 0.6, dt); d.a += d.v * dt * m.side;
      b.glow = d.run > 0 ? 2.4 : 1 + 0.35 * Math.sin(this.t * 3 + m.c.z);
      for (let j = 0; j < 3; j++) { const t = w.thing(`lift_${m.id}_${j}`), a = d.a + (j / 3) * TAU, c = atDrum(m, 8.6); t.q = Quat.axis(1, 0, 0, a); t.p.set(c.x, c.y - Math.cos(a) * 8.6, c.z - Math.sin(a) * 8.6); }
      // whoever is inside gets carried around
      const p = w.player, dx = (p.p.x - m.side * WASH.front) * m.side; if (d.v > 1 && dx > 0.5 && dx < DRUM.len && Math.abs(p.p.z - m.c.z) < DRUM.r) { const y = p.p.y - m.c.y, z = p.p.z - m.c.z; p.v.y -= z * d.v * m.side * dt * 2.2; p.v.z += y * d.v * m.side * dt * 2.2; }
    }
    if (here === Z.wash || here === Z.workshop || here === Z.gallery || here === Z.gate || here === Z.belt || here === Z.press) for (const m of WASHERS) if (Math.abs(w.player.p.z - m.c.z) < 75) this.tumble(m, dt);
    if (here === Z.belt || here === Z.sorting || here === Z.wash) this.robeLine(dt); if (here === Z.lines || here === Z.out) dispatchStep(w, this.t);
    if (here === Z.boiler || here === Z.gallery) {
      // the gauge over the hatch: nearly nothing, and with the valve open more than enough
      const to = on ? 1.35 + 0.05 * Math.sin(this.t * 9) : -1.75 + 0.03 * Math.sin(this.t * 2.2); this.needleV += ((to - this.needle) * 26 - this.needleV * 2.6) * dt; this.needle = clamp(this.needle + this.needleV * dt, -2.2, 2.2);
      const t = w.thing('needle0'); t.q = Quat.look(v3(0, 0, -1)).mul(Quat.axis(0, 0, 1, -this.needle));
    }
    if (here === Z.press || here === Z.wash || here === Z.robes) this.presses(dt, on);
      }
  /** Washing in a turning drum: goes up with the wall until it is too steep, falls, and goes up again. */
  private tumble(m: (typeof WASHERS)[0], dt: number) {
    const w = this.w, om = this.spin[m.id].v, fast = this.spin[m.id].run > 0, wet = !m.open, bub = w.emitters.find((e) => e.id === 'bub_' + m.id); if (bub) bub.on = fast || (wet && om > 0.3);
    for (const k of this.loads[m.id]) {
      const R = k.r;
      if (!k.up) {
        if (om < 0.12) { const d = k.rest - wrap(k.a); k.a += clamp(d, -1, 1) * dt * 1.5; } else k.a += om * dt;
        k.y = -Math.cos(k.a) * R; k.z = Math.sin(k.a) * R;
        if (om >= 0.12 && om * om * R + 9.8 * Math.cos(k.a) < 0.6 - k.rest * 2 && Math.sin(k.a) > 0) { k.up = true; k.vy = Math.sin(k.a) * om * R; k.vz = Math.cos(k.a) * om * R; }
      } else {
        k.vy -= 9.8 * dt; k.y += k.vy * dt; k.z += k.vz * dt; const l = Math.hypot(k.y, k.z); if (l > R) { k.up = false; k.a = Math.atan2(k.z, -k.y); k.y *= R / l; k.z *= R / l; }
        if (wet && k.y < -2.4) { k.vy *= 1 - damp(5, dt); k.vz *= 1 - damp(4, dt); }
      }
      const t = k.t; t.p.set(m.side * (WASH.front + k.x), m.c.y + k.y, m.c.z - k.z * m.side);
      if (k.up) t.q = Quat.axis(k.w.x, k.w.y, k.w.z, 2.4 * dt).mul(t.q).norm(); else { const to = Quat.axis(1, 0, 0, k.a * m.side).mul(Quat.axis(0, 1, 0, k.x * 2)); t.q.slerp(to, damp(7, dt)); }
    }
    if (wet) { const t = w.thing('suds_' + m.id); t.q = Quat.axis(1, 0, 0, m.side * (Math.min(0.3, om * 0.11) + 0.045 * Math.sin(this.t * 1.9 + m.c.z) * (om > 0.1 ? 1.4 : 0.4))); }
  }
  /** Bathrobes on their way: up on one side of the belt tunnel, down on the other. They swing when a ship passes. */
  private robeLine(dt: number) {
    const w = this.w, P = w.level.paths.belt, n = 44, L = P.len - 3, p = w.player; this.line = (this.line + dt * 1.5) % (2 * L);
    for (let i = 0; i < n; i++) {
      const t = w.thing('robe' + i), u = (this.line + (i / n) * 2 * L) % (2 * L), side = u < L ? 1 : -1, s = 1.5 + (u < L ? u : 2 * L - u), a = P.at(s), r = cross(a.t, v3(0, 1, 0)).norm();
      t.p.copy(a.p).addS(r, side * 2.75); t.p.y += 3.06; const d = t.p.dist(p.p); if (d < 4.5) t.data.sw = Math.min(1, (t.data.sw ?? 0) + p.v.len() * dt * 0.25);
      const sw = (t.data.sw = (t.data.sw ?? 0) * (1 - damp(0.8, dt))), end = clamp(Math.min(s - 1.5, L + 1.5 - s) / 1.2, 0, 1);
      t.q = Quat.look(scale(a.t, -side)).mul(Quat.axis(1, 0, 0, 0.04 * Math.sin(this.t * 1.7 + i) + sw * 0.8 * Math.sin(this.t * 5 + i * 0.4))).mul(Quat.axis(0, 0, 1, 0.03 * Math.sin(this.t * 1.1 + i * 2) + sw * 0.35 * Math.sin(this.t * 4 + i))); t.scale = 1.75 * Math.max(0.02, end); t.visible = end > 0.02;
    }
  }
  private line = 0;
  /** Sacks and baskets come back after a while, somebody fills them again. */
  private back(t: Thing, dt: number) { if (t.data.back > 0 && (t.data.back -= dt) <= 0) { t.hp = t.max; t.visible = t.solid = true; } }
  private presses(dt: number, on: boolean) {
    const w = this.w, p = w.player; if (on) this.pt += dt;
    PRESSES.forEach((q, i) => {
      const t = w.thing('platen' + i), T = 4.9, a = on ? (this.pt + i * 1.63) % T : 0, up = 2.3, low = q.table + 1.15; let y = up;
      if (a < 2.2) y = up; else if (a < 2.75) y = up + Math.sin(this.pt * 70) * 0.05; else if (a < 2.95) y = up + (low - up) * ((a - 2.75) / 0.2) ** 2; else if (a < 3.75) y = low; else y = low + (up - low) * ((a - 3.75) / (T - 3.75));
      const was = this.slam[i], now = a >= 2.95 && a < 3.75 ? 1 : 0; t.p.y = y; t.sync(); w.thing('rod' + i).p.y = 3.4 - 6.4 * clamp((up - y) / (up - low), 0, 1); t.solid = !(a >= 2.75 && a < 3); t.glow = a >= 2.1 && a < 3.75 ? 1.6 : 0.3;
      const under = (c: V3, r: number) => Math.abs(c.x - q.x) < q.hx - 0.4 + r && Math.abs(c.z - q.z) < q.hz - 0.4 + r;
      if (a >= 2.75 && a < 3.1) {
        for (const e of w.enemies) if (e.hp > 0 && under(e.p, 0.4) && e.p.y < y + 1.2 && e.p.y > q.table - 1) { e.damage(900, e.p, false); w.shake(0.3); }
        if (p.alive && under(p.p, 0.9) && p.p.y < y + 2 && p.p.y > q.table) { const s = Math.sign(p.p.z - q.z) || 1; p.p.z = q.z + s * (q.hz + 1.9); p.v.set(0, 0, s * 20); if (p.inv <= 0.35) w.hurt(24, v3(0, 1, 0), true); p.inv = Math.max(p.inv, 0.9); w.shake(0.8); }
      }
      if (now && !was) { const d = p.p.dist(t.p); w.use('press-slam', t.p); if (d < 50) w.shake(clamp(0.5 - d / 100, 0, 0.45)); for (const s of [-1, 1]) for (const x of [-6, 2]) w.fx('steam', v3(q.x + x, q.table + 0.6, q.z + s * (q.hz + 0.2)), { d: v3(0, 0.25, s), size: 1.5 }); }
      this.slam[i] = now;
    });
  }

  /* -------------------------------------------------- the Kite and the pipes */
  /** Steam for the whole house: the valve is open. */
  private steam(show = true) {
    const w = this.w; w.door('press').mode = 'auto'; for (const e of w.emitters) if (e.id?.startsWith('st')) e.on = true;
    for (const l of w.lamps) if (l.id.startsWith('st')) l.on = true;
    const v = w.thing('valve'); v.data.open = true; v.glow = 2; if (!show) return;
    this.to(3); w.goal('laundry.goal.in'); w.say('laundry.steam'); w.shake(0.7); w.use('steam-on', BOIL);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; w.fx('steam', v3(BOIL.x + Math.sin(a) * 10, -4 + k * 2, BOIL.z + Math.cos(a) * 10), { d: v3(Math.sin(a), 0.4, Math.cos(a)), size: 2.4 }); }
    w.saveCheck('steam');
  }
  /** The ship is at the hatch: a Kite starts by itself, and another one when that one is gone. */
  private launcher(dt: number) {
    const w = this.w, p = w.player, d = p.p.dist(STATION); if (this.kite) return;
    if (d > 7) this.away = true; this.kiteWait -= dt; const quiet = !w.enemies.some((e) => e.hp > 0 && e.mode === 'fight' && e.p.dist(p.p) < 60);
    this.kiteT = p.alive && d < 3.8 && this.away && quiet && p.v.len() < 14 ? this.kiteT + dt : 0;
    if (this.kiteT > 0.45 && this.kiteWait <= 0) {
      this.kiteT = 0; this.step3 = 0; this.kite = launchKite(w, v3(NODES.in.x, NODES.in.y, NODES.in.z + 1.8), Quat.look(v3(0, 0, -1)), { speed: 12, free: true, fuel: 60, fov: 88, label: '{tow} Back to the ship' });
      w.use('kite-start', this.kite.p); w.goal('laundry.goal.pipes'); this.once('pipes', true, () => w.say('laundry.pipes'));
    }
  }
  drive(dt: number, i: Input) {
    const k = this.kite; if (!k) { this.w.drone = null; return; }
    const n = NODES; let slow = 1; for (const c of [n.a, n.b, n.c, n.d]) { const d = k.p.dist(c); if (d < 6) slow = Math.min(slow, 0.42 + 0.58 * clamp((d - 3.4) / 2.6, 0, 1)); } k.slow = slow;
    this.once('good', k.p.dist(n.c) < 2.6, () => this.w.say('laundry.pipes.good'));
    const end = k.step(dt, i); if (!end) return;
    this.kite = null; this.kiteWait = 1.1; if (end.why === 'cancel') this.away = false;
    const v = this.w.thing('valve'); if (end.p.dist(v.p) < 3.6 && !v.data.open) { this.w.fx('steam', v.p, { d: v3(1, 0, 0), size: 3 }); this.steam(); }
  }

  /* -------------------------------------------------- the last flight */
  private run(dt: number) {
    const w = this.w, p = w.player; this.way = onWay(p.p, this.way.i); const s = this.way.s; this.hitT -= dt;
    if (!p.alive) { this.dead = true; return; }
    if (this.dead) { this.dead = false; this.foam = s - 62; this.down.fill(-1); }
    // foam comes after the ship: it catches up with slow pilots and never quite reaches fast ones
    const gap = s - this.foam; this.foam += clamp(21 + (gap - 30) * 0.62, 12, 78) * dt; const f = wayAt(this.foam), foam = w.thing('foam'); foam.visible = this.foam > 2; foam.p.copy(f.p); foam.q = Quat.look(f.t).mul(Quat.axis(0, 0, 1, Math.sin(this.t * 1.7) * 0.2)); foam.scale = 1 + 0.05 * Math.sin(this.t * 5);
    if (gap < 5 && this.stage === 6) { p.push.copy(f.t).mul(Math.max(p.push.len(), 38)); if (this.hitT <= 0) { this.hitT = 0.7; w.hurt(5, scale(f.t, -1), false); p.soap += 5; w.fx('splash', p.p, { d: f.t, size: 1.6 }); w.use('foam-hit', p.p); } }
    if (foam.visible && gap < 60 && (this.flakes.t -= dt) <= 0) this.flake(gap, f, p.push.clone().add(p.v));
    HAZ.forEach((h, i) => this.hazard(h, i, s, dt));
    CUTS.forEach((c, i) => { if (s > c + 6 && this.part < i + 1) { this.part = i + 1; w.saveCheck('run' + (i + 2)); w.use('gate-pass', p.p); } });
    this.once('run1', s > 60, () => w.say('laundry.run1'));
    const iron = HAZ.find((h) => h.kind === 'iron')!; this.once('run2', s > iron.s - 70, () => w.say('laundry.run2'));
    this.once('run3', s > CUTS[3] + 30, () => w.say('laundry.run3'));
  }
  /** Flakes that tear off the front. Close to the ship some overtake it, and some land on the window. */
  private flake(gap: number, f: ReturnType<typeof wayAt>, v: V3) {
    const w = this.w, p = w.player, n = this.flakes.n++, a = n * 2.39996, k = (n * 0.618) % 1, near = gap < 20, side = v3().addS(f.r, Math.cos(a)).addS(f.u, Math.sin(a)); this.flakes.t = near ? 0.035 : 0.07;
    if (near && n % 2) { w.fx('foam', p.p.clone().addS(side, 1.3 + k * 2.6).addS(f.t, -2), { d: v.addS(f.t, 9 + k * 9), size: 0.9 + k }); p.soap += clamp((20 - gap) / 20, 0, 1) * 0.35; }
    else w.fx('foam', f.p.clone().addS(side, 1 + k * 5).addS(f.t, 2), { d: scale(f.t, 26 + k * 16), size: 2 + k * 2.5 });
  }
  private hazard(h: (typeof HAZ)[0], i: number, s: number, dt: number) {
    const w = this.w, p = w.player, d = h.s - s, f = FRAMES[i], T = this.t; if (d > 260 || d < -60) return;
    const l = sub(p.p, f.p), x = l.dot(f.r), y = l.dot(f.u), z = l.dot(f.t), R = w.flight.radius, near = Math.abs(z) < 9;
    const at = (t: Thing, a: number, b: number, c = 0) => t.p.copy(f.p).addS(f.r, a).addS(f.u, b).addS(f.t, c);
    /** push the ship out along a direction in the machine's own axes, towards the free lane */
    const hit = (nx: number, ny: number, nz: number, deep: number, dmg: number) => {
      const n = scale(f.r, nx).addS(f.u, ny).addS(f.t, nz).norm(); p.p.addS(n, deep); const v = p.v.dot(n), q = p.push.dot(n); if (v < 0) p.v.addS(n, -v * 1.1); if (q < 0) p.push.addS(n, -q);
      const a = scale(f.r, h.lane[0] - x).addS(f.u, h.lane[1] - y); if (a.len() > 0.5) p.v.addS(a.norm(), 60 * dt);
      if (this.hitT <= 0) { this.hitT = 0.8; w.hurt(dmg, scale(n, -1), true); w.shake(0.55); p.v.addS(a, 12); w.use(h.kind + '-hit', p.p); w.fx(h.kind === 'brush' ? 'splash' : 'sparks', p.p.clone().addS(n, -R), { d: n, size: 1.4 }); }
    };
    const base = Quat.look(f.t, f.u);
    if (h.kind === 'brush') for (const k of [-1, 1]) {
      const t = w.thing(`haz${i}_${k < 0 ? 0 : 1}`), c = h.k + k * 5.7 + Math.sin(T * 0.9 + h.ph) * 0.4; at(t, c, 0); t.q = base.clone().mul(Quat.axis(0, 1, 0, T * 5 * k));
      if (near) { const dx = x - c, e = Math.hypot(dx, z); if (e < 1.9 + R && Math.abs(y) < 7) hit(dx / (e || 1), 0, z / (e || 1), Math.min(0.4, 1.9 + R - e), 5); }
    } else if (h.kind === 'paddle') {
      const a = h.ph + T * 1.05 * h.k, t = w.thing('haz' + i); at(t, 0, 0); t.q = base.clone().mul(Quat.axis(0, 0, -1, a));
      if (near) for (let j = 0; j < 3; j++) { const b = a + (j / 3) * TAU, c = Math.cos(b), q = Math.sin(b), rx = x * q + y * c, tx = x * c - y * q; const px = clamp(tx, -0.55, 0.55), py = clamp(rx, 3.9, 8.6), pz = clamp(z, -1, 1), dx = tx - px, dy = rx - py, dz = z - pz, e = Math.hypot(dx, dy, dz); if (e < R && e > 1e-3) hit((dx * c + dy * q) / e, (-dx * q + dy * c) / e, dz / e, R - e, 9); }
    } else if (h.kind === 'roller') {
      const c = h.k * 3.9 + Math.sin(T * 1.3 + h.ph) * 0.45, t = w.thing('haz' + i); at(t, 0, c); t.q = base.clone().mul(Quat.axis(1, 0, 0, T * 3.2 * h.k));
      if (near) { const dy = y - c, e = Math.hypot(dy, z); if (e < 2.3 + R) hit(0, dy / (e || 1), z / (e || 1), 2.3 + R - e, 10); }
    } else if (h.kind === 'iron') {
      if (this.down[i] < 0 && d < 66 && d > 6 && this.stage === 6) { this.down[i] = 0; w.use('iron-warn', f.p); }
      if (this.down[i] >= 0) this.down[i] += dt; const a = this.down[i], up = 3.4, low = -4.6; let c = up;
      if (a >= 0) { if (a < 0.5) c = up + Math.sin(a * 90) * 0.08; else if (a < 0.72) c = up + (low - up) * ((a - 0.5) / 0.22) ** 2; else if (a < 4) c = low; else if (a < 5) c = low + (up - low) * (a - 4); else this.down[i] = d > 0 ? -1 : 5; }
      if (a >= 0.72 && a - dt < 0.72) { const q = add(f.p, scale(f.r, h.k * 4.7)).addS(f.u, -5.6); w.use('iron-slam', q); w.shake(0.5); for (const k of [-1, 1]) w.fx('steam', q.clone().addS(f.t, k * 5.4), { d: scale(f.t, k).add(v3(0, 0.3, 0)), size: 2.2 }); }
      const t = w.thing('haz' + i); at(t, h.k * 4.7, c); t.q = base.clone(); t.glow = a >= 0 && a < 4 ? 2 : 0.5;
      if (near) { const px = clamp(x - h.k * 4.7, -4.5, 4.5), py = clamp(y - c, -1.2, 1.6), pz = clamp(z, -5.2, 5.2), dx = x - h.k * 4.7 - px, dy = y - c - py, dz = z - pz, e = Math.hypot(dx, dy, dz); if (e < R) { if (e < 1e-3) hit(-h.k, 0, 0, 0.6, 14); else hit(dx / e, dy / e, dz / e, R - e, 14); } }
    } else {
      // sheets swing out of the way when the ship goes through
      const t = w.thing('haz' + i); if (z > -2.5 && z < 2.5 && this.wind[i] < 0.2) { this.wind[i] = 1.7; w.use('sheet', f.p); if (i % 2) this.towel(at(t, h.k * 3, 0).clone(), scale(f.t, 26).add(v3(0, 5, 0))); }
      this.wind[i] *= 1 - damp(0.9, dt); at(t, h.k * 3.4, 6.6); t.q = base.clone().mul(Quat.axis(1, 0, 0, this.wind[i] * (0.75 + 0.25 * Math.sin(T * 9 + h.ph)) + 0.06 * Math.sin(T * 1.8 + h.ph)));
    }
  }

  /* -------------------------------------------------- story */
  step(dt: number) {
    const w = this.w, p = w.player, z = w.zone;
    this.once('init', true, () => { w.spawnGroup('gate'); w.spawnGroup('bells1'); });
    this.machines(dt); this.fly(dt); this.pairs.step(dt, z === Z.socks || z === Z.sorting);
    this.once('socks', z === Z.socks, () => w.say('laundry.socks'));
    switch (this.stage) {
      case 0: {
        this.once('hello', this.t > 1.2, () => w.say('laundry.in'));
        const g = w.door('gate'), d = p.p.dist(g.c), left = w.alive('gate', 'bells1');
        this.once('sign', p.p.z < SORT.z1 - 14 && this.t > 7, () => w.say('laundry.sign'));
        this.once('bell', left > 0 && (d < 30 || (this.t > 6 && w.enemies.some((e) => e.hp > 0 && e.mode === 'fight'))), () => w.say('laundry.bellhops'));
        w.goal(this.did('bell') && left ? 'laundry.goal.bellhops' : 'laundry.goal.in');
        this.calm = this.did('bell') && left > 0 && d > 32 && !w.enemies.some((e) => e.hp > 0 && e.mode === 'fight') ? this.calm + dt : 0;
        this.once('doors', this.calm > 1.5, () => w.say('laundry.doors'));
        if (z === Z.wash) {
          if (left) { this.fired.add('past'); w.say('common.past'); } g.mode = 'auto'; this.to(1); w.saveCheck('wash'); w.goal('laundry.goal.in'); w.spawnGroup('wash');
        }
        break;
      }
      case 1:
        if (w.door('press').c.dist(p.p) < 16) this.once('shut', true, () => w.say('common.door'));
        if (z === Z.gallery || z === Z.boiler) { this.to(2); w.saveCheck('boiler'); w.spawnGroup('boiler'); }
        break;
      case 2: {
        this.once('kite', z === Z.boiler && !w.alive('boiler') || p.p.dist(STATION) < 14, () => { w.say('laundry.kite'); w.goal('laundry.goal.pipes'); });
        if (this.did('kite')) { this.puzzleT += dt; this.launcher(dt); }
        this.once('h1', this.puzzleT > 90, () => w.say('laundry.pipes.h1')); this.once('h2', this.puzzleT > 180, () => w.say('laundry.pipes.h2'));
        if (this.puzzleT > 300 && !this.kite) { w.say('laundry.pipes.h3'); this.steam(); }
        break;
      }
      case 3:
        this.once('wave2', z === Z.gallery || z === Z.wash, () => { w.spawnGroup('wash2'); w.say('common.more'); for (const m of WASHERS) if (m.open) { this.spin[m.id].run = 5; w.fx('steam', atDrum(m, 0), { d: v3(-m.side, 0, 0), size: 2 }); } for (const e of w.enemies) if (e.group === 'wash2') e.v.x = -Math.sign(e.p.x) * 26; });
        if (z === Z.press) { this.to(4); w.saveCheck('press'); w.spawnGroup('press'); w.door('robes').mode = 'auto'; }
        break;
      case 4:
        if (z === Z.robes && p.p.z < HALL.z0 - 6) {
          const left = w.enemies.filter((e) => e.hp > 0).length; if (left) { w.say('common.past'); w.door('robes').mode = 'locked'; w.door('robes').want = false; for (const e of w.enemies) e.forget(); }
          this.to(5); w.saveCheck('robes'); w.goal('laundry.goal.robes');
        }
        break;
      case 5: {
        const near = p.p.dist(BASKET) < 13.5; this.once('robes', (near && !w.talking) || this.stageT > 14, () => { w.scene('laundry.robes'); this.stageT = 0; });
        this.once('start', this.did('robes') && (this.stageT > 8 || (this.stageT > 3 && p.p.z < BASKET.z - 7)), () => { w.say('laundry.start'); w.goal('laundry.goal.run'); w.use('machinery-start', w.door('line').c); w.shake(0.35); this.stageT = 0; });
        if (this.did('start')) this.once('open', this.stageT > 5, () => { w.door('line').want = true; w.shake(0.5); });
        if (this.did('open') && z === Z.rinse && p.p.z < RUN.pts[0].z - 14) { this.to(6); (w.stats as any).flight0 = w.time; this.foam = -70; this.way = onWay(p.p, 0); w.saveCheck('run'); w.goal('laundry.goal.run'); }
        break;
      }
      case 6:
        this.run(dt); if (p.p.x < END.x - 9 && this.way.s > RUN.len - 40) {
          const t0 = (w.stats as any).flight0; if (t0 >= 0) (w.stats as any).flight = w.time - t0; // for the bill, lost ships included
          this.to(7); w.door('stop').mode = 'locked'; w.door('stop').want = false; w.saveCheck('out'); w.goal('laundry.goal.exit'); this.throwTowels(v3(END.x - 16, 4, END.z), 26, 15); w.shake(0.8); w.use('foam-stop', END);
        }
        break;
      default:
        this.once('out', this.stageT > 1.4, () => w.say('laundry.out')); w.thing('foam').visible = false;
        if (p.p.dist(w.level.exit!.c) < w.level.exit!.r) w.finish();
    }
  }
}
