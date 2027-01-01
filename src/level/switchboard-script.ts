import { Quat, V3, add, clamp, damp, scale, sub, v3 } from '../core/math';
import type { Enemy } from '../sim/enemy';
import type { Shot, Thing, World } from '../sim/world';
import type { Path } from './builder';
import { ChapterScript } from './chapter';
import { type Page, WALL, page } from './switchboard-log';
import { LOG, LOGDOOR, WELL, Z } from './switchboard-rooms';
import { AQUA, BARQ, CALLS63, CABIN, DIAL, GOLD, HALOS, IDLE, JACKS, STARS, TINY, tones } from './switchboard-things';
import { BAR, BAT, DISCS, DRUMS, DRUM_IN, DRUM_OUT, FIXED, LINES, RING, RINGS, RING_IN, RING_OUT, STEPS, board, chain, deadEnds, discAt, drumX, ringY, solveBoard, solveChain } from './switchboard-wires';

/** Stages: way in, power, Night Manager, door log, quiet before the flood, climb, lock. */
export const ST = { in: 0, power: 1, night: 2, log: 3, quiet: 4, climb: 5, end: 6 } as const;
type Puzzle = 'battery' | 'long' | 'board';
/** light in the hall before the power is back */ const DARK = 0.4;
/** Calls that come in on the great board, in this order. Only lines with a recording: a call nobody hears must not blink. */
export const CALLS = ['switchboard.dial.1', 'switchboard.dial.2', 'switchboard.dial.3'];
/** Lines around them, as soon as they are recorded: when the first lamp blinks, and after the last call. */
export const AROUND: { hint?: string; done?: string } = {};
const DIALS = ['switchboard.dial.1', 'switchboard.dial.2', 'switchboard.dial.3'];
const STEP = (Math.PI * 2) / STEPS, Y = v3(0, 1, 0);

/** Story, goals and own rules of chapter 6. */
export class SwitchboardScript extends ChapterScript {
  /** steps every part has been turned, and the angle it shows */
  turns: Record<string, number> = {}; private ang: Record<string, number> = {}; private moving: Record<string, boolean> = {};
  ok: Record<Puzzle, boolean> = { battery: false, long: false, board: false };
  private think: Record<Puzzle, number> = { battery: 0, long: 0, board: 0 };
  private glow: Record<string, number> = {}; private want: Record<string, { g: number; c: 0 | 1 | 2; o: number }> = {};
  private calm = 1; private wave = -1; private ring = 0; private fall: { v: number; done: boolean; hit: Set<Enemy> }[] = HALOS.map(() => ({ v: 0, done: false, hit: new Set() }));
  private dial = { a: 0, v: 0, go: 0, quiet: 0 }; private boss: Enemy | null = null;
  private logT = 0; private held = -1; private drop = -1; private jets: { p: V3; d: V3; t: number; s?: number }[] = []; private cabin = { v: 0, on: false, done: false }; private spark = [0, 0]; private jetAt = 0; private dead = false; private shiftAt = -99;

  constructor(w: World) {
    super(w);
    for (const r of [...RINGS, ...DRUMS, ...DISCS]) { this.turns[r.id] = r.start; this.ang[r.id] = r.start; }
    w.dim[Z.hall].v = w.dim[Z.hall].to = DARK;
    this.place(); this.wall('off'); this.busyHum(false);
  }

  /* ---------------------------------------------------------------- puzzles */
  private list(p: Puzzle) { return p === 'battery' ? RINGS : p === 'long' ? DRUMS : DISCS; }
  private puzzleOf(part: string): Puzzle { return part.startsWith('ring') ? 'battery' : part.startsWith('drum') ? 'long' : 'board'; }
  private now(l: { id: string }[]) { return l.map((r) => this.turns[r.id]); }
  /** The next puzzle: the one in whose room the ship is, otherwise in the order of the story. */
  current(): Puzzle | null { const z = this.w.zone; if (!this.ok.battery && z === Z.battery) return 'battery'; if (!this.ok.long && z === Z.long) return 'long'; return !this.ok.battery ? 'battery' : !this.ok.long ? 'long' : !this.ok.board ? 'board' : null; }
  turn(part: string) {
    const p = this.puzzleOf(part); if (this.ok[p] || this.moving[part]) return; this.turns[part] = (this.turns[part] + 1) % STEPS; this.moving[part] = true;
    const t = this.w.thing(part); this.w.use(p === 'long' ? 'drum' : 'ring', t.p);
  }
  solve(p: Puzzle) {
    if (p === 'board') Object.assign(this.turns, solveBoard(this.turns));
    else { const l = this.list(p), s = p === 'battery' ? solveChain(l, this.now(l), RING_IN, RING_OUT) : solveChain(l, this.now(l), DRUM_IN, DRUM_OUT); l.forEach((r, i) => { this.turns[r.id] = s[i]; }); }
  }
  hit(t: Thing, s: Shot) {
    if (!s.mine || s.kind === 'flare') return; const w = this.w;
    if (t.data.part && !this.busy()) this.turn(t.data.part);
    if (t.data.halo !== undefined) { const h = w.thing('halo' + t.data.halo); if (h.hp > 0) { h.hp = Math.max(0, h.hp - s.dmg); w.fx('sparks', s.p, { size: 0.5 }); } }
    if (t.data.line !== undefined) this.connect(t.data.line);
    if (t.id === 'rose' && this.stage < ST.climb && this.dial.go <= 0) { this.dial.go = 1; this.dial.v = 0; w.use('dial', t.p); }
  }
  /** machines around: parts don't turn by accident in a fight */
  private busy() { const p = this.w.player.p; return this.w.enemies.some((e) => e.hp > 0 && e.mode === 'fight' && e.p.dist(p) < 24); }

  /** Which cables carry light. Order: the light needs a moment from one to the next. */
  private busyHum(on: boolean) { for (const h of (this.w.level.hums ?? []) as { what: string; off?: boolean }[]) { if (h.what === 'relays') h.off = on; if (h.what === 'relaysBusy') h.off = !on; } }
  private light() {
    const w = this.w, want = this.want; for (const k of Object.keys(want)) want[k].g = -1;
    const on = (id: string, c: 0 | 1, o: number) => { want[id] = { g: 1, c, o }; };
    const still = (id: string) => !this.moving[id];
    for (const [p, l, a, e, tail, c] of [['battery', RINGS, RING_IN, RING_OUT, 'batOut', 0], ['long', DRUMS, DRUM_IN, DRUM_OUT, 'longOut', 1]] as const) {
      const r = chain(l, this.now(l), a, e); let o = 1, all = true;
      for (const x of r.lit) { if (!still(x.id)) { all = false; break; } on(x.id + 'w' + x.wire, c, o++); }
      if (all && r.ok && r.lit.length === l.length) { on(tail, c, o++); on(p === 'battery' ? 'batLamp' : 'longLamp', c, o++); on(c ? 'hallA' : 'hallG', c, o++); if (!this.ok[p] && this.glow[p === 'battery' ? 'batLamp' : 'longLamp'] > 0.9) this.done(p); }
    }
    const b = board(this.turns, this.ok.battery, this.ok.long); let all = b.ok;
    b.lit.forEach((run) => { const c = run[0].id === 'inG' ? 0 : 1; let o = 6; for (const x of run) { const id = x.wire < 0 ? x.id : x.id + 'w' + x.wire; if (x.wire >= 0 && !still(x.id)) { all = false; break; } on(id, c, o++); } const end = FIXED.find((f) => f.id === run[run.length - 1].id)?.to; if (typeof end === 'string' && end.startsWith('lamp') && want[run[run.length - 1].id]?.g === 1) on(end, c, o++); });
    if (all && !this.ok.board && this.glow.lampL > 0.9 && this.glow.lampR > 0.9) this.done('board');
    void w;
  }
  private done(p: Puzzle) {
    const w = this.w; this.ok[p] = true; w.ev.push({ t: 'solved', p: w.thing(p === 'battery' ? 'batLamp' : p === 'long' ? 'longLamp' : 'lampL').p.clone() });
    if (p !== 'board') { w.say(p === 'battery' ? 'switchboard.power.one' : 'switchboard.power.two'); w.saveCheck(p + (this.ok.battery && this.ok.long ? '2' : '')); return; }
    this.wave = 0; this.busyHum(true); w.use('power', v3(0, 6, -46)); w.power(Z.hall, 1, 2.6); w.lamp('doorG').on = w.lamp('doorA').on = false; this.to(ST.night); w.saveCheck('board');
  }

  /** Where the light stops, it sparks: that is the place to look at. */
  private short = { t: 0, n: 0 };
  private arcs(dt: number) {
    if ((this.short.t -= dt) > 0) return; const w = this.w; this.short.t = 1.1 + (this.short.n++ % 3) * 0.35; if (this.stage > ST.power) return; const z = w.zone;
    const p: Puzzle | null = z === Z.battery ? 'battery' : z === Z.long ? 'long' : z === Z.hall && w.player.p.z < 24 && (this.ok.battery || this.ok.long) ? 'board' : null; if (!p || this.ok[p] || this.list(p).some((r) => this.moving[r.id])) return;
    for (const e of deadEnds(p, this.turns, this.ok.battery, this.ok.long)) { w.fx('sparks', e.p, { d: e.d, size: 0.45 }); w.use('short', e.p); }
  }

  /* ---------------------------------------------------------------- picture */
  private place() {
    const w = this.w;
    for (const r of RINGS) w.thing(r.id).q = Quat.axis(0, 1, 0, this.ang[r.id] * STEP);
    for (const r of DRUMS) w.thing(r.id).q = BARQ.clone().mul(Quat.axis(0, 1, 0, this.ang[r.id] * STEP));
    for (const r of DISCS) w.thing(r.id).q = Quat.axis(0, 0, 1, this.ang[r.id] * STEP);
    for (const r of [...RINGS, ...DRUMS, ...DISCS]) r.wires.forEach((_, k) => { w.thing(`${r.id}w${k}`).q = w.thing(r.id).q; });
  }
  private show(dt: number) {
    const w = this.w; let turned = false; tones();
    for (const r of [...RINGS, ...DRUMS, ...DISCS]) {
      const to = this.turns[r.id], d = ((to - this.ang[r.id] + STEPS * 1.5) % STEPS) - STEPS / 2; if (d === 0) { this.moving[r.id] = false; continue; }
      const m = Math.max(0.3, Math.abs(d)) * dt * 6.5; turned = true; this.moving[r.id] = Math.abs(d) > 0.08; this.ang[r.id] = Math.abs(d) <= m ? to : (this.ang[r.id] + Math.sign(d) * m + STEPS) % STEPS;
    }
    if (turned) this.place();
    this.light();
    if (this.stage >= ST.climb) for (const k of Object.keys(this.want)) this.want[k].g = -1; // everything goes dark again
    const chains: number[] = [1, 1]; // how far the light has come: a cable starts when the one before it is bright
    for (const id of Object.keys(this.want).sort((a, b) => this.want[a].o - this.want[b].o)) {
      const x = this.want[id], t = w.thing(id), base = 0.011; let g = this.glow[id] ?? 0;
      if (x.g > 0 && x.c < 2) { if (chains[x.c] > 0.75) g = Math.min(1, g + dt * 7); chains[x.c] = g; t.tint = x.c ? AQUA : GOLD; } else { g = Math.max(0, g - dt * 9); if (g === 0 && !/^(bat|long|hall)/.test(id)) t.tint = IDLE; }
      this.glow[id] = g; t.glow = base + ((/amp/.test(id) ? 0.9 : 0.5) - base) * g;
    }
    // the great board: a wave of lamps, later every lamp has a life of its own
    const T = this.t, alive = this.wave >= 0 && this.stage < ST.climb; if (this.wave >= 0) this.wave += dt;
    this.calm += ((this.op.state === 'ring' ? 0.3 : 1) - this.calm) * damp(3, dt); // one line rings: the others step back
    for (let i = 0; i < JACKS; i++) { const k = alive ? clamp((this.wave - 0.3 - i * 0.13) * 5, 0, 1) : 0, r = this.ring > 0 ? 0.55 + 0.45 * Math.sign(Math.sin(T * 22 + i)) : 0.55 + 0.4 * Math.sin(T * (0.7 + (i % 5) * 0.23) + i * 1.7); w.thing('jack' + i).glow = k * r * this.calm + (this.wave < 0 && i % 7 === 3 ? 0.1 : 0); }
    for (let i = 0; i < TINY; i++) w.thing('tiny' + i).glow = this.stage >= ST.climb ? 0 : alive ? clamp((this.wave - 1.2) * 2, 0, 1) * (Math.sin(T * (2.3 + i * 0.7) + i) > -0.35 ? 0.9 : 0.15) : i < 3 ? (Math.sin(T * (0.9 + i * 0.4) + i * 2) > 0.2 ? 0.5 : 0.08) : 0;
    for (let i = 0; i < STARS; i++) w.thing('star' + i).glow = alive ? clamp((this.wave - 1.6 - i * 0.2) * 1.5, 0, 1) * (0.7 + 0.3 * Math.sin(T * 0.6 + i * 1.1)) : 0;
    for (let i = 0; i < HALOS.length; i++) if (!this.fall[i].done) w.thing('halo' + i).glow = alive ? clamp((this.wave - 0.9 - i * 0.35) * 3, 0, 1) : 0.05;
    for (let i = 0; i < CALLS63; i++) w.thing('call' + i).glow = Math.sin(T * (this.bells.q.length ? 15 : 2.1) + i * 0.9) > 0 ? 1 : 0.06;
    // live lamps follow what is lit
    const lit = (id: string) => this.glow[id] ?? 0, on = (id: string, k: number) => { const l = w.lamp(id); l.on = k > 0.02; l.dim = k; }, off = this.stage >= ST.climb;
    HALOS.forEach((_, i) => { const l = w.lamp('halo' + i), t = w.thing('halo' + i); l.p.copy(t.p); l.p.y -= 1.4; on('halo' + i, this.fall[i].done ? 0 : t.glow); });
    on('boardG', off ? 0 : lit('inG')); on('boardA', off ? 0 : lit('inA')); on('master', off ? 0 : (lit('lampL') + lit('lampR')) / 2);
    const part = (l: { id: string }[], tail: string) => (l.reduce((n, r) => n + Math.max(lit(r.id + 'w0'), lit(r.id + 'w1'), lit(r.id + 'w2'), lit(r.id + 'w3')), 0) + lit(tail)) / (l.length + 1);
    const col = part(RINGS, 'batOut'); on('column', off ? 0 : 0.2 + 0.8 * col); on('column2', off ? 0 : 0.2 + 0.8 * col); on('barrel0', off ? 0 : 1); DRUMS.forEach((r, i) => on('barrel' + (i + 1), off ? 0 : Math.max(lit(r.id + 'w0'), lit(r.id + 'w1'), lit(r.id + 'w2'), lit(r.id + 'w3')))); on('station', off ? 0 : lit('longLamp'));
    w.lamp('calls').dim = 0.55 + 0.45 * Math.sin(T * 2.1);
    w.thing('plate').glow = this.stage >= ST.climb ? 0 : alive ? 1 : 0.3;
  }

  /* ---------------------------------------------------------------- things to play with */
  private toys(dt: number) {
    const w = this.w, D = this.dial; D.quiet -= dt;
    // the dial turns up to the stop and runs back, like a real one
    if (D.go > 0) { if (D.go === 1) { D.a = Math.min(4.2, D.a + dt * 6.5); if (D.a >= 4.2) D.go = 2; } else { D.a = Math.max(0, D.a - dt * 2.6); if (D.a === 0) { D.go = 0; if (D.quiet <= 0 && !this.busy() && this.op.state !== 'talk') { D.quiet = 9; const id = DIALS.find((x) => !this.heard(x)); w.say(id ?? 'switchboard.dial'); if (id) w.campaign.facts[id] = 1; } } } }
    if (this.stage < ST.climb) w.thing('rose').q = Quat.axis(0, 0, 1, D.a);
    // somebody bumps into a telephone: the others start to ring, the closest first, and one at the far end is the last
    const B = this.bells; for (const q of w.props.awake) if (q.m === 'phone' && !B.seen.has(q)) { B.seen.add(q); this.ringAll(q.c); }
    if (B.q.length && (B.wait -= dt) <= 0) { w.use('phone', B.q.shift()!); B.wait = B.q.length === 1 ? 1.5 : 0.12; }
    // chandeliers fall when their chain is shot
    this.fall.forEach((f, i) => {
      const t = w.thing('halo' + i); if (f.done || t.hp > 0) return; const c = w.thing('chain' + i); if (c.visible) { c.visible = w.thing('link' + i).visible = false; w.use('chain', t.p); if (this.stage < ST.climb) this.once('crash', true, () => w.say('switchboard.crash')); }
      f.v += 14 * dt; t.p.y -= f.v * dt; t.q = Quat.axis(1, 0, 0.3, Math.min(0.28, f.v * 0.02)).norm(); t.glow = 0.9;
      if (t.p.y < -18.4) {
        f.done = true; t.p.y = -18.4; t.glow = 0.12; w.shake(0.5); w.fx('sparks', t.p, { size: 3 }); w.fx('dust', t.p, { size: 3 }); w.ev.push({ t: 'break', what: 'glass', p: t.p.clone(), size: 3 });
        for (const e of w.enemies) if (e.hp > 0 && e.p.dist(t.p) < 9) e.damage(260, w.player.p, false);
      }
      // half a ton of brass, also for the Night Manager
      for (const e of w.enemies) if (e.hp > 0 && !f.hit.has(e) && Math.abs(e.p.y - t.p.y) < 2.6 && Math.hypot(e.p.x - t.p.x, e.p.z - t.p.z) < 5.4) { f.hit.add(e); e.damage(950, w.player.p, false); w.fx('sparks', e.p, { size: 2 }); w.shake(0.4); }
      const pl = w.player; if (!f.done && pl.alive && Math.abs(pl.p.y - t.p.y) < 1.6 && Math.hypot(pl.p.x - t.p.x, pl.p.z - t.p.z) < 5) w.hurt(12, v3(0, -1, 0), true);
    });
  }

  private bells = { q: [] as V3[], wait: 0, next: 0, seen: new Set<unknown>() };
  private ringAll(c: V3) {
    const w = this.w, B = this.bells; if (B.q.length || w.time < B.next || w.talking || this.stage >= ST.climb || this.busy()) return; B.next = w.time + 14; B.wait = 0.25;
    const l = w.props.list.filter((x) => x.m === 'phone' && !x.gone && x.c.dist(c) > 0.3 && x.c.dist(c) < 30).sort((a, b) => a.c.dist(c) - b.c.dist(c)), n = Math.min(26, l.length); B.q = Array.from({ length: n }, (_, i) => l[Math.round((i * (l.length - 1)) / Math.max(1, n - 1))].c.clone());
  }
  broke(p: { id?: string; m: string; p: V3 }) { if (p.m === 'phone') this.ringAll(p.p); }

  /* ---------------------------------------------------------------- be the operator */
  /** n: cords plugged in, line: the lamp that rings or is connected */
  private op = { state: 'idle' as 'idle' | 'ring' | 'talk', t: 0, n: 0, line: 0, id: '', bell: 0, chat: -1 };
  /** Small talk of this game: the door log does not wait for it. */
  private chat(id: string) { this.op.chat = this.t + 9; this.w.say(id); }
  private heard(id: string) { return !!this.w.campaign.facts[id]; }
  /** Between the Night Manager and the door log somebody calls. Nothing waits for it: no goal, no door, silent in a fight and outside the hall. */
  private operator(dt: number) {
    const w = this.w, o = this.op, here = this.stage === ST.log && w.zone === Z.hall && w.player.alive && !w.enemies.some((e) => e.hp > 0 && e.mode === 'fight'), id = CALLS.find((x) => !this.heard(x));
    for (let i = 0; i < LINES.length; i++) { const on = i === o.line && o.state === 'ring' && here && (o.t % 2.6) < 1.5 && (o.t % 0.5) < 0.28, lit = this.stage < ST.climb && (i < o.n || (o.state === 'talk' && i === o.line)); w.thing('line' + i).glow = on ? 0.6 : lit ? 0.3 : 0.03; w.thing('cord' + i).glow = lit ? 0.14 : 0.01; if (i === o.line) { const h = w.thing('linehalo'); h.visible = o.state === 'ring' && here; h.glow = on ? 0.4 : 0.03; const l = w.lamp('call'); l.on = on || (o.state === 'talk' && here); l.dim = on ? 1 : 0.3; } }
    if (this.stage > ST.log) { o.state = 'idle'; return; }
    if (o.state === 'idle') {
      if (!here || w.talking) { o.t = 0; return; } if ((o.t += dt) < (o.n ? 1.6 : 3)) return; o.t = 0;
      if (id && o.n < LINES.length) { o.state = 'ring'; o.line = o.n; o.id = id; o.bell = 0; const q = w.thing('line' + o.line).p; w.thing('linehalo').p.set(q.x, q.y, q.z + 0.15); w.lamp('call').p.copy(q).addS(v3(0, 0, 1), 2.2); this.once('ophint', !!AROUND.hint, () => this.chat(AROUND.hint!)); }
      else if (o.n && !this.heard('operator')) { w.campaign.facts.operator = 1; this.ring = 3.4; w.use('coins', w.thing('line' + o.line).p); if (AROUND.done) this.chat(AROUND.done); for (const k of ['kite', 'hound'] as const) w.drop(k, add(w.thing('line' + o.line).p, v3(0, -0.6, 1.8))); }
    } else if (o.state === 'ring') {
      if (!here) return; if (!w.talking && (o.bell -= dt) <= 0) { o.bell = 5.2; w.use('phone', w.thing('line' + o.line).p); } o.t += dt;
      if (w.touching(w.thing('line' + o.line), 0.5)) this.connect(o.line);
    } else if ((o.t += dt) > (w.talking === false ? 1.2 : 9)) { o.state = 'idle'; o.t = 0; }
  }
  private connect(i: number) {
    const w = this.w, o = this.op; if (o.state !== 'ring' || o.line !== i || this.stage !== ST.log) return; o.state = 'talk'; o.t = 0; o.n++; w.campaign.facts[o.id] = 1;
    w.thing('cord' + i).visible = true; w.use('switch', w.thing('line' + i).p); this.chat(o.id);
  }

  /* ---------------------------------------------------------------- flood */
  private flood(dt: number) {
    const w = this.w, p = w.player, a = w.water('flood'), P = w.level.paths, z = w.zone;
    // it keeps a distance that is exciting, but only the slow ones ever meet it
    const waits = this.held >= 0, gap = p.p.y - a.y, room = z === Z.hall || z === Z.log ? 13 : waits ? 6 : 9;
    let v = clamp((gap - room) * 1.1, waits ? 1 : 1.5, 16); if (this.drop > 0) { this.drop -= dt; v = 0; if (this.drop <= 0) { w.shake(0.6); w.use('burst', add(p.p, v3(0, -8, 0))); w.fx('splash', v3(p.p.x, a.y + 1, p.p.z), { size: 3 }); } }
    // a new try starts dry, nobody drowns deeper than a few meters, and the log room keeps its door in the air
    if (!p.alive) { this.dead = true; v = 0; } else if (this.dead) { this.dead = false; for (let i = 0; i < 3; i++) if (this.did('bulk' + i + 'o') && !this.did('bulk' + i + 's')) { this.fired.delete('bulk' + i + 'o'); w.door('bulk' + i).want = false; } this.held = -1; this.drop = -1; a.y = Math.min(a.y, p.p.y - 13); }
    const y0 = a.y; a.y = Math.min(a.y + v * dt, Math.max(y0, z === Z.log ? -14.5 : p.p.y + 3)); if (a.y > p.p.y + 6) a.y = p.p.y + 6; a.to = a.y; a.v = (a.y - y0) / dt;
    const c = z === Z.floor ? P.floor : z === Z.riser ? P.riser : z === Z.main ? P.main : null;
    const d = a.y - p.p.y; if (d > 0 && p.alive) { p.shield -= dt * 7 * (0.5 + 0.5 * w.diff.damage) * (d > 3 ? 1.6 : 1); w.stats.taken += dt * 7; if (p.shield <= 0) w.hurt(1, Y); const out = c ? c.at(c.closest(p.p).s).t : z === Z.log ? sub(LOGDOOR, p.p).norm() : Y; p.push.lerp(scale(out, 9), damp(2, dt)); }
    // bulkheads: the Concierge opens them, slowly, and lets them fall shut behind us
    for (let i = 0; i < 3; i++) {
      const b = w.door('bulk' + i), to = sub(p.p, b.c), along = -to.dot(b.q.fwd()), dist = to.len(), key = 'bulk' + i;
      if (!this.did(key + 'o') && dist < 34 && along > 0 && this.w.bvh.clear(p.p, b.c)) { this.once(key + 'o', true, () => { this.held = i; this.jetAt = w.time; w.use('bulkhead', b.c); if (i < 2) w.say('switchboard.held'); }); }
      if (this.held === i) { const k = (w.time - this.jetAt - 0.5) / 2.4; b.want = b.open < k; if (k >= 1) { b.want = true; this.held = -1; } }
      this.once(key + 's', p.alive && this.did(key + 'o') && along < -7 && dist < 34, () => { b.want = false; w.use('slam', b.c); this.drop = 2.2; w.saveCheck(['floor', 'stairs', 'main'][i]); });
    }
    this.churn(dt);
    // water breaks through the walls next to the ship
    for (const j of this.jets) { j.t -= dt; if (((j.t * 14) | 0) !== (((j.t + dt) * 14) | 0)) w.fx('jet' as 'splash', j.p, { d: j.d, size: j.s ?? 1.4 }); } this.jets = this.jets.filter((j) => j.t > 0);
    if (c) { const k = Math.floor(c.closest(p.p).s / 19); this.once('jet' + z + ':' + k, k > 0, () => { const q = c.at(Math.min(c.len - 1, k * 19 + 15)), r = v3(q.t.z, 0, -q.t.x).norm().mul(k % 2 ? 1 : -1), hw = z === Z.floor ? 4.8 : 5.2; this.jets.push({ p: add(q.p, scale(r, hw)), d: add(scale(r, -1), v3(0, 0.25, 0)), t: 2.6 }); w.use('jet', add(q.p, scale(r, hw))); w.shake(0.18); }); }
    // the lift comes down through the staircase
    const cab = this.cabin, t = w.thing('cabin'); if (!cab.on && z === Z.stairs && p.p.y > WELL.y + 158) { cab.on = true; w.use('cable', t.p); w.fx('sparks', add(t.p, v3(0, 3, 0)), { size: 2 }); }
    if (cab.on && !cab.done) { cab.v += 9 * dt; t.p.y -= cab.v * dt; if ((w.time * 20 | 0) % 3 === 0) w.fx('sparks', add(t.p, v3(1.6, 2, 0)), { size: 0.7 }); if (w.touching(t, 0.3)) { w.hurt(10, v3(0, 1, 0), true); p.push.add(v3(-6, 0, 0)); } if (t.p.y < a.y) { cab.done = true; t.visible = false; w.fx('splash', t.p, { size: 4 }); w.use('burst', t.p); w.shake(0.5); } }
  }

  /** Where the water stands in the room or tunnel of the ship, and the direction out of it. */
  private surf(): { p: V3; t: V3; c: Path | null; s: number } {
    const w = this.w, p = w.player.p, y = w.water('flood').y, z = w.zone, P = w.level.paths, c = z === Z.riser ? P.riser : z === Z.floor ? P.floor : z === Z.main ? P.main : null;
    if (!c) return { p: z === Z.stairs ? v3(WELL.x, y, WELL.z) : v3(p.x * 0.5, y, Math.max(-26, p.z) - 8), t: Y.clone(), c, s: 0 };
    let s = c.closest(p).s; for (let i = 0; i < 30 && s > 0 && c.at(s).p.y > y; i++) s = Math.max(0, s - 2); const a = c.at(s); return { p: v3(a.p.x, Math.max(y, a.p.y - 5), a.p.z), t: a.t.clone(), c, s };
  }
  /** Foam and light on the water, so that it can be seen coming. */
  private foam = { t: 0, n: 0 };
  private churn(dt: number) {
    const w = this.w, l = w.lamp('surf'), y = w.water('flood').y; l.on = w.zone !== Z.log && w.zone !== Z.lock; if (!l.on) return; l.p.y = y + 1.7; if ((this.foam.t -= dt) > 0) return;
    const f = this.surf(), n = this.foam.n++, wide = f.c ? 3.6 : w.zone === Z.stairs ? 9 : 14, a = n * 2.4, r = wide * Math.sqrt((n * 0.618) % 1), q = add(f.p, v3(Math.cos(a) * r, 0.1, Math.sin(a) * r)); this.foam.t = 0.11; l.p.set(f.p.x, y + 1.7, f.p.z); l.dim = f.c ? 0.32 : 0.9;
    w.fx('splash', q, { size: 0.8 }); if (n % 3 === 0) w.fx('jet' as 'splash', q, { d: add(scale(f.t, 0.35), v3(0, 0.35, 0)), size: 1.2 });
  }
  /** The small screen shows the water on the way up: from a few meters above it, looking down at the surface. */
  monitor() {
    const w = this.w, p = w.player.p, y = w.water('flood').y, z = w.zone; if (this.stage !== ST.climb || z === Z.log || z === Z.lock || z === Z.lift) return null;
    const label = 'WATER, ' + Math.max(0, Math.round(p.y - y)) + ' M', f = this.surf(); let eye: V3, look: V3, up = Y;
    if (f.c) { eye = f.c.at(Math.min(f.c.len, f.s + 8)).p.clone().addS(Y, 1.2); look = add(f.p, scale(f.t, -1)); up = v3(-f.t.x, 0, -f.t.z).norm().addS(Y, 0.5); }
    else if (z === Z.stairs) { eye = v3(WELL.x, y + 8, WELL.z + 6); look = v3(WELL.x, y, WELL.z - 3); } else { eye = v3(p.x * 0.6, y + 4.5, Math.max(-22, p.z)); look = v3(0, y, eye.z - 16); }
    return { p: eye, look, up, fov: 66, label };
  }

  /* ---------------------------------------------------------------- the story */
  step(dt: number) {
    const w = this.w, p = w.player.p, L = w.level; this.show(dt); this.toys(dt); this.arcs(dt); this.operator(dt); if (this.ring > 0) this.ring -= dt;
    switch (this.stage) {
      case ST.in:
        this.once('intro', true, () => w.scene('switchboard.intro')); w.goal('switchboard.goal.power');
        if (w.zone === Z.hall && p.z < 47) { this.to(ST.power); w.saveCheck('hall'); w.spawnGroup('duster'); w.spawnGroup('nave'); w.spawnGroup('east'); w.say('switchboard.in'); }
        break;
      case ST.power: {
        w.goal('switchboard.goal.power'); const c = this.current();
        this.once('gb', w.zone === Z.battery && p.x < -44, () => { w.saveCheck(); w.spawnGroup('battery'); });
        this.once('gl', w.zone === Z.long && p.x > 44, () => { w.saveCheck(); w.spawnGroup('long'); });
        this.once('gs', w.zone === Z.long && p.x > drumX(2), () => w.spawnGroup('station'));
        const du = w.enemies.find((e) => e.group === 'duster'); this.once('past', !!du && du.hp > 0 && du.mode === 'idle' && this.stageT > 14 && du.p.dist(p) < 19 && w.bvh.clear(du.p, p) && !this.busy(), () => w.say('switchboard.past'));
        const there = c === 'battery' ? w.zone === Z.battery : c === 'long' ? w.zone === Z.long : w.zone === Z.hall && p.z < 10;
        if (c && there && !this.busy()) {
          this.think[c] += dt; const q = this.think[c];
          this.once('explain', q > 1.2, () => w.say('switchboard.power'));
          this.once('h1' + c, q > 90, () => w.say('switchboard.h1')); this.once('h2' + c, q > 180, () => w.say('switchboard.h2')); this.once('h3' + c, q > 300, () => { w.say('switchboard.h3'); this.solve(c); });
        }
        break;
      }
      case ST.night: {
        w.goal('switchboard.goal.night');
        this.once('ringing', this.stageT > 1.6, () => { this.ring = 4.2; w.use('phones', v3(0, 6, -46)); w.say('switchboard.power.three'); });
        this.once('night', this.stageT > 10.5, () => { w.spawnGroup('night'); this.boss = w.enemies.find((e) => e.group === 'night') ?? null; w.say('switchboard.night'); w.say('switchboard.night.' + w.campaign.usedMost()); });
        const b = this.boss; this.once('halo', !!b && b.hp > 0 && this.stageT > 26 && this.fall.every((f) => f.v === 0), () => w.say('switchboard.halo'));
        this.once('down', this.did('night') && (!b || b.hp <= 0) && w.alive('night') === 0, () => { w.say('switchboard.nightdown'); w.power(Z.hall, 0.75, 2); });
        if (this.did('down') && w.alive('night2', 'night3') === 0) { this.to(ST.log); w.door('log').mode = 'auto'; w.saveCheck('log'); }
        break;
      }
      case ST.log:
        w.goal('switchboard.goal.log');
        if (w.zone === Z.log && p.z < LOG.c.z + 7 && (!w.talking || this.t < this.op.chat || (this.logT += dt) > 9)) { this.to(ST.quiet); this.wall('doors'); w.scene('switchboard.log'); w.saveCheck('breach'); } // the Night Manager's last words first
        break;
      case ST.quiet: if (this.stageT > 3) this.breach(); break;
      case ST.climb: {
        w.goal('switchboard.goal.climb'); this.flood(dt);
        if (w.zone === Z.hall) for (const [i, t] of [[0, 1.2], [2, 2.6], [1, 4.2]]) this.once('drop' + i, p.z > [-44, -34, -12][[0, 1, 2].indexOf(i)] - (i === 0 ? 4 : 0) || this.stageT > 12 + t, () => { const h = w.thing('halo' + i); h.hp = Math.min(h.hp, 0); });
        this.once('c1', w.zone === Z.riser, () => { w.say('switchboard.climb1'); w.saveCheck('riser'); });
        this.once('c2', w.zone === Z.floor && this.did('bulk0s'), () => { w.say('switchboard.climb2'); });
        this.once('c3', w.zone === Z.main, () => { w.say('switchboard.climb3'); });
        if (w.zone === Z.lock && p.dist(L.exit!.c) < L.exit!.r) { this.to(ST.end); w.scene('switchboard.tern'); }
        break;
      }
      case ST.end: if (this.stageT > 0.1) w.finish(); break;
    }
    const cr = L.rooms!.calls; this.once('calls', this.stage === ST.power && p.dist(cr.c) < 7 && !this.busy(), () => w.say('switchboard.calls'));
  }
  /** Turns the flaps of the big wall in the door log. The sequence 'switchboard.log' calls it too. */
  wall(p: Page) { const s = this.w.screens[WALL.id]; s.lines = page(this.w, p); s.rev++; if (p !== 'off') this.w.use('flap', WALL.p); }
  /** The wall gives way: dark, red, and water through every door we opened. */
  private breach() {
    const w = this.w, a = w.water('flood'); this.to(ST.climb); this.wall('mad'); a.y = a.to = -21; w.door('rose').want = true; w.thing('rose').visible = false; w.thing('plate').visible = false; w.door('log').mode = 'locked'; w.door('log').want = true;
    for (const id of ['battery', 'long', 'calls']) { w.door(id).mode = 'locked'; w.door(id).want = true; }
    w.power(Z.hall, 0.2, 0.5); w.power(Z.log, 0.14, 0.4); w.shake(1); w.use('breach', v3(0, -12, -77)); w.fx('splash', v3(0, -12, -77), { d: v3(0, 0, 1), size: 4 }); w.fx('shatter', DIAL, { d: v3(0, 0, -1), size: 5 });
    for (const [x, y, z, dx] of [[-27, -13, 14, 1], [27, 3, -14, -1], [27, -13, 14, -1]]) this.jets.push({ p: v3(x, y, z), d: v3(dx, 0.1, 0), t: 40, s: 3 }); for (const [x, y] of [[0, -11], [-5.5, -8], [5, -14], [3, -7.5]]) { this.jets.push({ p: v3(x, y, -77.4), d: v3(-x * 0.03, 0.15, 1), t: 16, s: 2.2 }); w.fx('shatter', v3(x, y, -77), { d: v3(0, 0, 1), size: 4 }); }
    for (const l of w.lamps) { if (/^(alarm|out)/.test(l.id)) l.on = true; if (/^(desk|door|logdesk|chair|calls|shelf)/.test(l.id)) l.on = false; if (/^log\d/.test(l.id)) { l.color = [1, 0.07, 0.03]; l.flicker = 1; } }
    for (const e of w.emitters) if (e.id?.startsWith('spray')) e.on = true;
    w.player.push.add(v3(0, 0, 9)); w.say('switchboard.breach');
  }

  /* ---------------------------------------------------------------- saved game, way, pilot */
  jump(at: string) {
    const w = this.w, all = ['battery', 'long', 'battery2', 'long2', 'board', 'log', 'breach', 'riser', 'floor', 'stairs', 'main'], n = all.indexOf(at); this.stage = ST.power;
    const seen = (...k: string[]) => { for (const x of k) this.once(x, true, () => {}); }; seen('explain', 'past');
    const set = (p: Puzzle) => { this.solve(p); this.ok[p] = true; for (const r of this.list(p)) this.ang[r.id] = this.turns[r.id]; };
    if (at === 'hall' || n < 0) { w.spawnGroup('duster'); w.spawnGroup('nave'); w.spawnGroup('east'); this.fired.delete('explain'); this.fired.delete('past'); return; }
    if (at !== 'long') { set('battery'); seen('gb'); } if (at !== 'battery') { set('long'); seen('gl', 'gs'); }
    if (n < 2) { w.spawnGroup(at === 'battery' ? 'east' : 'nave'); this.place(); return; }
    if (n >= 4) { set('board'); this.wave = 9; w.lamp('doorG').on = w.lamp('doorA').on = false; this.busyHum(true); w.dim[Z.hall].v = w.dim[Z.hall].to = 1; seen('calls'); this.to(ST.night); }
    this.place();
    if (n >= 5) { seen('ringing', 'night', 'half', 'down'); w.door('log').mode = 'auto'; this.to(ST.log); }
    if (n >= 6) this.breach();
    if (n >= 7) { seen('c1'); } if (n >= 8) { seen('bulk0o', 'bulk0s', 'c2'); } if (n >= 9) seen('bulk1o', 'bulk1s'); if (n >= 10) { seen('bulk2o', 'bulk2s', 'c3'); this.cabin.done = true; w.thing('cabin').visible = false; }
    if (n >= 7) { const a = w.water('flood'); a.y = a.to = w.check.p.y - 16; }
  }
  target(): V3 | null {
    const w = this.w, L = w.level;
    switch (this.stage) {
      case ST.in: return v3(0, -6, 30);
      case ST.power: { const c = this.current(); return c === 'battery' ? v3(BAT.x + 10, BAT.y, BAT.z) : c === 'long' ? (() => { const s = this.first('long'); return v3(s ? drumX(DRUMS.findIndex((d) => d.id === s)) : drumX(3), BAR.y, BAR.z); })() : v3(0, 3, -22); }
      case ST.night: return this.foe() ?? v3(0, 2, -10);
      case ST.log: case ST.quiet: return LOG.c;
      default:
        // from one bulkhead to the next: first up to it, then through
        for (let i = 0; i < 3; i++) if (!this.did('bulk' + i + 's')) { const b = w.door('bulk' + i); return add(b.c, scale(b.q.fwd(), b.want || b.open > 0.5 ? 10 : -7)); }
        return L.exit!.c;
    }
  }
  /** first part of a puzzle that has to be turned */
  private first(p: Puzzle) {
    const l = this.list(p); if (p === 'board') { const s = solveBoard(this.turns); return l.find((r) => s[r.id] !== this.turns[r.id])?.id ?? null; }
    const s = p === 'battery' ? solveChain(l, this.now(l), RING_IN, RING_OUT) : solveChain(l, this.now(l), DRUM_IN, DRUM_OUT); const i = l.findIndex((r, k) => s[k] !== this.turns[r.id]); return i < 0 ? null : l[i].id;
  }
  private memo = { key: '', part: null as string | null };
  aid() {
    if (this.stage === ST.climb) return { boost: true } as { wait?: boolean };
    if (this.stage !== ST.power) return null; const c = this.current(); if (!c) return null; const w = this.w, p = w.player.p;
    const key = c + this.list(c).map((r) => this.turns[r.id]).join(); if (key !== this.memo.key) this.memo = { key, part: this.first(c) };
    const s = this.memo.part; if (!s) return w.zone === (c === 'battery' ? Z.battery : c === 'long' ? Z.long : Z.hall) ? { wait: true } : null;
    let at: V3; if (c === 'battery') { const y = ringY(RINGS.findIndex((r) => r.id === s)), d = v3(p.x - BAT.x, 0, p.z - BAT.z); if (d.len() < 4) return null; at = add(v3(BAT.x, y, BAT.z), scale(d.norm(), RING.r + 0.05)); }
    else if (c === 'long') { at = v3(drumX(DRUMS.findIndex((r) => r.id === s)), BAR.y - 0.5, BAR.z - BAR.r + 0.4); if (Math.abs(p.x - at.x) > 16) return null; }
    else { at = discAt(s); if (p.z > 6) return null; }
    return { shoot: at, wait: !!this.moving[s] };
  }
  /** The Night Manager calls for help, and it changes what it protects itself against. */
  phase(e: Enemy, n: number) { if (e !== this.boss) return; if (n === 1) this.w.say('switchboard.half'); this.w.spawnGroup(n === 1 ? 'night2' : 'night3', true); }
  shifted(e: Enemy, weapon: 'cutter' | 'gauss' | 'hound') { if (e === this.boss && this.w.time - this.shiftAt > 14) { this.shiftAt = this.w.time; this.w.say('switchboard.shift.' + weapon); } }
}
void CABIN;
