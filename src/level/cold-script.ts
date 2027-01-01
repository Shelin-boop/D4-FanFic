import { Quat, V3, clamp, sub, v3 } from '../core/math';
import type { Enemy } from '../sim/enemy';
import type { Lamp, Shot, Thing, World } from '../sim/world';
import { TINT, type TintName } from '../ui/tints';
import { ChapterScript } from './chapter';
import { CreamMachine } from './cold-cream';
import { IceBlocks } from './cold-ice';
import { ColdStock } from './cold-stock';
import { BellWaves } from './cold-waves';

/** Order of the bells: gold circle, aqua square, coral triangle, violet cross. The colors are shared with the menus. */
const TINT_NAME: TintName[] = ['gold', 'aqua', 'coral', 'violet'];
export const TONE_TINT = TINT_NAME.map((n) => TINT[n]);
const ROUNDS = [2, 3, 4], ROPE = 6, ROWS = 7;
const Q = Quat.axis;

interface Hang { t: Thing; top: V3; x: number; z: number; vx: number; vz: number; quiet: number }
interface Eye { l: Lamp; t: Thing; on: number; seen: boolean; dead: boolean }
/** something that has come loose: an icicle that hits whatever is below it, or goods that stay on the floor */
interface Drop { t: Thing; v: V3; ice: boolean; axis: V3; turn: number; q0: Quat; a: number; floor: number }

/** Story, goals and own rules of chapter 4: goods on hooks that swing, lamps with motion sensors, and the tone lock. */
export class ColdScript extends ChapterScript {
  /* goods on hooks */ private hangs: Hang[] = []; private drops: Drop[] = []; private dropN = 0;
  /* lights */ private rowT = -1; private dark = false; private eyes: Eye[] = []; private eyeT = 0;
  /* tone lock */ private seqs: number[][]; round = 0; private at = 0; private show = -1; private showT = 0; private rest = 0; private wins: Thing[][] = []; private glass: Thing[][] = []; private bells: { t: Thing; p0: V3; q: Quat; hit: number; swing: number; dir: V3 }[] = []; private bolts: { t: Thing; x0: number; k: number }[] = []; private quietT = 0; private puzzleT = 0; private slow = 1; private help = false;
  private breathT = 3; private fan: Thing; /** pieces of the hotel in blocks of ice */ ice: IceBlocks; cream: CreamMachine; private stock: ColdStock; private waves: BellWaves; /** seconds since machines last fought in the bell room */ private peace = 9;

  constructor(w: World) {
    super(w);
    // own notes for every game: the level stays loaded when a saved game is continued, and what has fallen must hang again
    for (const t of w.things) t.data = { ...t.data };
    for (const t of w.things) if (t.data.hang) this.hangs.push({ t, top: t.data.top, x: 0, z: 0, vx: 0, vz: 0, quiet: 0 });
    for (const l of w.lamps) if (l.id[0] === 'm') this.eyes.push({ l, t: w.thing('t' + l.id), on: 0, seen: false, dead: false });
    // every game plays another order, never the same tone twice in a row, and all four in the last round
    const mix = () => { const a = [0, 1, 2, 3]; for (let i = 3; i > 0; i--) { const j = w.rng.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }; this.seqs = ROUNDS.map((n) => mix().slice(0, n));
    for (let k = 0; k < 4; k++) { this.wins.push([0, 1, 2, 3].map((i) => w.thing(`win${k}${i}`))); this.glass.push([0, 1, 2, 3].map((i) => w.thing(`glass${k}${i}`))); }
    for (let i = 0; i < 4; i++) { const t = w.thing('bell' + i); this.bells.push({ t, p0: t.p.clone(), q: t.q.clone(), hit: 0, swing: 0, dir: v3(1, 0, 0) }); for (const x of [t, ...this.wins.map((r) => r[i]), ...this.glass.map((r) => r[i])]) { x.tint = TONE_TINT[i]; x.data.tint = TINT_NAME[i]; } }
    for (let i = 0; i < 3; i++) { const t = w.thing('bolt' + i); this.bolts.push({ t, x0: t.p.x, k: 0 }); }
    this.fan = w.thing('bigfan');
    this.stock = new ColdStock(w); this.waves = new BellWaves(w, this.bells.map((b) => b.t), (t, i) => { t.tint = TONE_TINT[i]; t.data.tint = TINT_NAME[i]; }, (t) => this.loosen(t));
    this.cream = new CreamMachine(w, (t, i) => { t.tint = TONE_TINT[i]; t.data.tint = TINT_NAME[i]; }, (i) => this.ring(i));
    this.ice = new IceBlocks(w, (t, floor) => this.drops.push({ t, v: v3(), ice: false, axis: v3(1, 0, 0), turn: 1.6, q0: t.q.clone(), a: 0, floor }));
  }

  target(): V3 | null {
    const R = this.w.level.rooms!;
    switch (this.stage) {
      case 0: return R.rails.c; case 1: return R.works.c; case 2: case 3: return R.bells.c; case 4: return R.camp.c; case 5: return R.list.c; default: return this.w.level.exit!.c;
    }
  }
  aid() {
    if (this.stage !== 3 || !this.near('bells', 1.15)) return null;
    if (this.show >= 0 || this.rest > 0) return { wait: true };
    return { shoot: this.bells[this.seqs[this.round][this.at]].t.p };
  }
  jump(cp: string) {
    const n = ['rails', 'works', 'bells', 'store', 'camp', 'out'].indexOf(cp), w = this.w; if (n < 0) return;
    this.lightsOut(true); if (n > 0) this.fired.add('listen'); w.player.lamp = n < 4;
    if (n >= 3) { this.round = 3; for (const b of this.bolts) b.k = 1; w.door('tones').want = true; }
    if (n >= 5) w.door('slide').want = true;
    this.to([1, 2, 3, 4, 5, 6][n]);
    if (n === 0) w.spawnGroup('rails'); if (n === 1) w.spawnGroup('works'); if (n === 3) w.spawnGroup('store');
  }

  /* ------------------------------------------------------------ light */
  private row(i: number, on: boolean) { for (const s of ['a', 'b']) { this.w.lamp(`row${i}${s}`).on = on; const t = this.w.thing(`tube${i}${s}`); t.glow = on ? 1 : 0; } }
  private lightsOut(now = false) {
    this.dark = true; const w = this.w;
    if (now) { for (let i = 0; i < ROWS; i++) this.row(i, false); w.power(1, 0.05, 0.02); w.power(0, 0.03, 0.02); this.rowT = 99; w.player.lamp = true; } else { this.rowT = 0; w.door('works').mode = 'locked'; }
  }
  /** Rows of tubes go out one after the other, from the far end towards the player, then the room behind. */
  private rowsStep(dt: number) {
    if (this.rowT < 0 || this.rowT > 90) return; const w = this.w, a = Math.floor(this.rowT / 0.45); this.rowT += dt; const b = Math.floor(this.rowT / 0.45); if (a === b && this.rowT > dt * 1.5) return;
    const i = ROWS - 1 - (this.rowT <= dt * 1.5 ? 0 : b), n = ROWS - i;
    if (i >= 0) { this.row(i, false); w.power(1, 1 - (0.95 * n) / ROWS, 0.05); w.use('lamps.off', w.thing(`tube${i}a`).p); w.shake(0.06 + 0.02 * n); if (i === 2) this.loosen(w.thing('icicle2')); if (i === 1) this.loosen(w.thing('icicle1')); }
    else if (i === -2) { w.power(0, 0.03, 0.06); w.use('lamps.off', v3(0, 3, 40)); w.shake(0.2); }
    else if (i <= -4) { this.rowT = 99; w.player.lamp = true; w.say('cold.in'); w.spawnGroup('rails'); w.door('works').mode = 'auto'; }
  }
  /** Store room: a lamp goes on when something moves below it, the player or a machine. */
  private eyesStep(dt: number) {
    const w = this.w; for (const e of this.eyes) if (e.on > 0) { e.on -= dt; const k = 4.2 - e.on; e.l.dim = k < 0.5 ? (Math.sin(k * 47) > -0.2 ? 0.25 + k : 0.05) : 1; e.t.glow = e.l.dim; if (e.on <= 0) { e.l.on = false; e.t.glow = 0; e.seen = false; } }
    if ((this.eyeT -= dt) > 0 || (w.zone !== 5 && w.zone !== 4)) return; this.eyeT = 0.1; const pl = w.player;
    for (const e of this.eyes) {
      if (e.dead) continue; const under = (p: V3, v: V3) => Math.abs(p.x - e.l.p.x) < 5.6 && Math.abs(p.z - e.l.p.z) < 6.5 && v.len2() > 1.5, mine = pl.alive && under(pl.p, pl.v); let foe: Enemy | null = null; for (const x of w.enemies) if (x.hp > 0 && under(x.p, x.v)) foe = x;
      if (!mine && !foe) continue; if (e.on <= 0) { e.l.on = true; e.on = 4.2; w.use('lamp.on', e.l.p); } else e.on = Math.max(e.on, 3.7);
      if (foe && !mine && this.stage === 4 && e.l.p.dist(pl.p) > 16) this.once('lamps', w.zone === 5, () => w.say('cold.lamps'));
    }
  }

  /* ------------------------------------------------------------ goods on hooks */
  private hangStep(dt: number) {
    const w = this.w, pl = w.player; if (w.zone > 3) return; const n = v3();
    for (const h of this.hangs) {
      if (!h.t.visible) continue; h.quiet -= dt;
      const knock = (p: V3, v: V3, r: number, me: boolean) => {
        n.copy(h.t.p).sub(p); const l = n.len(), R = (h.t.shape as { r: number }).r + r; if (l > R + 2.5 || l < 0.01) return; n.mul(1 / l);
        if (l > R) { const k = v.len() * 0.05 * dt * (1 - (l - R) / 2.5); h.vx += v.x * k * 2; h.vz += v.z * k * 2; return; } // the draft of something flying past
        const rel = v.x * n.x + v.z * n.z - (h.vx * n.x + h.vz * n.z); h.x += n.x * (R - l) * 0.9; h.z += n.z * (R - l) * 0.9;
        if (rel > 0) { h.vx += n.x * rel * 0.55; h.vz += n.z * rel * 0.55; if (me) { pl.v.addS(n, -Math.max(0, pl.v.dot(n)) * 0.12); if (rel > 5) w.stats.bumps += 0; } if (rel > 3 && h.quiet < 0) { h.quiet = 0.7; w.use('swing', h.t.p); } }
      };
      if (pl.alive) knock(pl.p, pl.v, w.flight.radius, true); for (const e of w.enemies) if (e.hp > 0) knock(e.p, e.v, e.def.r, false);
      if (Math.abs(h.x) + Math.abs(h.z) + Math.abs(h.vx) + Math.abs(h.vz) < 0.01) continue;
      const g = 9.8 / ROPE; h.vx += (-g * h.x - 0.22 * h.vx) * dt; h.vz += (-g * h.z - 0.22 * h.vz) * dt; h.x += h.vx * dt; h.z += h.vz * dt; const m = Math.hypot(h.x, h.z), M = 4.2; if (m > M) { h.x *= M / m; h.z *= M / m; h.vx *= 0.6; h.vz *= 0.6; }
      const y = Math.sqrt(ROPE * ROPE - h.x * h.x - h.z * h.z); h.t.p.set(h.top.x + h.x, h.top.y - y, h.top.z + h.z);
      h.t.q.copy(Q(0, 0, 1, Math.atan2(h.x, y)).mul(Q(1, 0, 0, -Math.atan2(h.z, y))));
    }
  }

  /** An icicle breaks off, or goods lose their hook. */
  private loosen(t: Thing, push?: V3) {
    const w = this.w; if (!t.visible || t.data.gone) return; t.data.gone = true; const down = v3(0, -1, 0), from = t.p.clone();
    if (t.data.ice) { w.fx('shatter', v3(t.p.x, t.p.y + t.data.len / 2, t.p.z), { size: 0.4 }); w.use('ice.crack', t.p); this.drops.push({ t, v: v3(), ice: true, axis: v3(1, 0, 0), turn: 0, q0: t.q.clone(), a: 0, floor: w.bvh.cast(from, down, 80) ? from.y - w.bvh.hitT : from.y - 30 }); return; }
    const h = this.hangs.find((x) => x.t === t); t.visible = false; w.fx('sparks', v3(t.data.top.x, t.data.top.y - 0.6, t.data.top.z), { size: 0.5 }); w.use('chain', t.p);
    const r = (t.shape as { r: number }).r, d = w.addThing({ id: 'drop' + this.dropN++, p: t.p.clone(), q: t.q.clone(), shape: { r }, solid: false, model: t.model + 'D', data: { lies: true } }), v = v3(h?.vx ?? 0, 0, h?.vz ?? 0); if (push) v.addS(push, 1.5); v.y = 0;
    const floor = (w.bvh.cast(from, down, 80) ? from.y - w.bvh.hitT : from.y - 10) + r * 0.52, T = Math.sqrt(Math.max(0.2, (from.y - floor) / 4.9)), ax = v.len() > 0.1 ? v3(v.z, 0, -v.x).norm() : v3(1, 0, 0);
    this.drops.push({ t: d, v, ice: false, axis: ax, turn: Math.PI / 2 / T, q0: t.q.clone(), a: 0, floor });
  }
  private dropStep(dt: number) {
    const w = this.w, pl = w.player;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i], t = d.t; d.v.y -= 9.8 * dt; t.p.addS(d.v, dt); if (d.turn) { d.a = Math.min(Math.PI / 2, d.a + d.turn * dt); t.q.copy(Q(d.axis.x, d.axis.y, d.axis.z, d.a)).mul(d.q0); }
      const tip = d.ice ? t.data.len / 2 : 0.8; let end = t.p.y - (d.ice ? tip : 0) <= d.floor;
      const below = (p: V3, r: number) => Math.hypot(p.x - t.p.x, p.z - t.p.z) < r + 0.8 && Math.abs(p.y - (t.p.y - tip)) < r + 1;
      if (d.v.y < -3) { for (const e of w.enemies) if (e.hp > 0 && below(e.p, e.def.r)) { e.damage(d.ice ? 60 + 60 * t.data.len / 5 : 60, pl.p, true); end = true; } if (pl.alive && below(pl.p, w.flight.radius)) { w.hurt(d.ice ? 8 : 5, v3(0, 1, 0), true); pl.v.y -= 4; end = true; } }
      if (!end) continue; this.drops.splice(i, 1); const p = v3(t.p.x, t.p.y - tip * 0.8, t.p.z);
      if (d.ice) { t.visible = false; w.fx('shatter', p, { size: t.data.len * 0.6 }); w.fx('dust', p, { size: 0.8 }); w.ev.push({ t: 'break', what: 'ice', p, size: t.data.len * 0.5 }); if (p.dist(pl.p) < 24) w.shake(0.12); }
      else if (t.p.y <= d.floor + 0.05) { t.p.y = d.floor; w.fx('dust', p, { size: 1.2 }); w.use('thud', p); if (p.dist(pl.p) < 24) w.shake(0.12); } else { d.floor = Math.min(d.floor, t.p.y); this.drops.push(d); d.v.set(d.v.x, 1.5, d.v.z); t.p.x += 1.2; }
    }
  }

  /* ------------------------------------------------------------ tone lock */
  private clearWins() { for (const r of this.wins) for (const t of r) t.visible = false; }
  private play() { this.show = 0; this.showT = 0.5; this.at = 0; this.quietT = 0; this.clearWins(); }
  private ring(i: number, d?: V3) { const b = this.bells[i]; b.hit = 1; b.swing = Math.min(1.4, b.swing + 0.8); if (d) b.dir.set(d.x, 0, d.z).norm(); this.w.use('tone' + i, b.t.p); this.waves.start(i, this.fight()); }
  /** Machines fight in this room. The lock does not listen then, and goes on where it was. */
  private fight() { return this.w.alive('bells') > 0 || this.peace < 1; }
  private press(i: number) {
    const w = this.w; if (this.round > 2 || this.stage !== 3 || this.rest > 0) return; const s = this.seqs[this.round];
    if (this.show >= 0) { this.show = -1; this.at = 0; this.clearWins(); } this.quietT = 0;
    if (s[this.at] !== i) { this.at = 0; this.rest = 1.6; this.clearWins(); w.use('tone.wrong', w.thing('win10').p); return; }
    const t = this.wins[this.at][i]; t.visible = true; t.glow = 0.55; this.at++;
    if (this.at === s.length) this.bolt();
  }
  private bolt() {
    const w = this.w, b = this.bolts[this.round]; this.round++; this.at = 0; this.rest = 2.2; this.show = -1; this.puzzleT = Math.min(this.puzzleT, 60); w.use('tone.bolt', b.t.p); w.shake(0.35); w.fx('dust', v3(b.t.p.x, b.t.p.y, b.t.p.z + 0.8), { d: v3(0, 0, 1), size: 2 });
    this.once('good', this.round === 1, () => w.say('cold.tones.good'));
    this.once('bells2', this.round === 2, () => { w.spawnGroup('bells', true); w.say('common.more'); });
    if (this.round === 3) { w.door('tones').want = true; w.ev.push({ t: 'solved', p: w.level.doors!.find((d) => d.id === 'tones')!.c }); this.to(4); w.saveCheck('store'); w.spawnGroup('store'); for (const g of this.glass) for (const t of g) t.visible = false; }
  }
  private lockStep(dt: number) {
    const w = this.w; this.peace = w.enemies.some((e) => e.hp > 0 && e.mode === 'fight' && Math.hypot(e.p.x, e.p.z + 135) < 18 && e.p.y < -14) ? 0 : this.peace + dt; this.waves.step(dt);
    for (const b of this.bells) { if (b.hit > 0) b.hit = Math.max(0, b.hit - dt * 1.4); if (b.swing > 0.01) { b.swing *= 1 - 0.7 * dt; const l = -11.5 - b.p0.y, a = Q(b.dir.z, 0, -b.dir.x, -Math.sin(this.t * 2.2) * 0.07 * b.swing); a.rot(v3(0, -l, 0), b.t.p); b.t.p.x += b.p0.x; b.t.p.y += b.p0.y + l; b.t.p.z += b.p0.z; b.t.q.copy(a).mul(b.q); } b.t.glow = 0.3 + b.hit * 0.6; w.lamp(b.t.id).dim = 0.6 + b.hit * 2.6; }
    this.bolts.forEach((b, i) => { const to = i < this.round ? 1 : 0; if (b.k !== to) { b.k = clamp(b.k + dt / 1.5, 0, to); const e = b.k * b.k * (3 - 2 * b.k); b.t.p.x = b.x0 + b.t.data.x * 16 * e; if (b.k === 1) b.t.visible = false; } else if (to && b.t.visible) { b.t.p.x = b.x0 + b.t.data.x * 16; b.t.visible = false; } });
    if (this.stage !== 3 || this.round > 2) { if (this.stage > 3 && this.rest > 0 && (this.rest -= dt) <= 0) this.clearWins(); return; }
    if (this.fight() || w.zone !== 4) return;
    const s = this.seqs[this.round]; this.puzzleT += dt;
    this.once('tones', true, () => { w.say('cold.tones'); this.rest = 1.2; });
    if (this.rest > 0) { if ((this.rest -= dt) <= 0) this.play(); } else if (this.show >= 0) {
      const beat = 0.8 * this.slow; if ((this.showT -= dt) <= 0) { if (this.show > 0) this.wins[this.show - 1][s[this.show - 1]].visible = false; if (this.show < s.length) { const i = s[this.show]; const t = this.wins[this.show][i]; t.visible = true; t.glow = 0.75; w.use('tone' + i, t.p); this.show++; this.showT = beat; } else { this.show = -1; this.quietT = 0; } }
    } else if ((this.quietT += dt) > (this.at ? 11 : 6)) this.play();
    this.once('h1', this.puzzleT > 90, () => { w.say('cold.tones.h1'); this.slow = 1.6; });
    this.once('h2', this.puzzleT > 180, () => { w.say('cold.tones.h2'); this.help = true; });
    this.once('h3', this.puzzleT > 300, () => { w.say('cold.tones.h3'); this.round = 2; for (let i = 0; i < 3; i++) this.fired.add('bells2'); this.bolt(); });
    // Biscuit writes the order on the windscreen
    const f = w.player.q.fwd(), u = w.player.q.up(), r = w.player.q.right(); this.glass.forEach((g, k) => g.forEach((t, i) => { t.visible = this.help && k >= this.at && s[k] === i; if (t.visible) { t.p.copy(w.player.p).addS(f, 1.9).addS(u, 0.62).addS(r, (k - (s.length - 1) / 2) * 0.22); t.q.copy(w.player.q); t.glow = k === this.at ? 0.8 : 0.35; } }));
  }

  hit(t: Thing, s: Shot) {
    const w = this.w; if (this.ice.hit(t, s) || this.cream.hit(t, s) || this.stock.hit(t, s)) return;
    if (t.data.hang) { const h = this.hangs.find((x) => x.t === t)!, k = Math.min(3, s.dmg * 0.05); h.vx += s.d.x * k; h.vz += s.d.z * k; if ((t.data.hp -= s.dmg) <= 0) this.loosen(t, s.d); else if (h.quiet < 0) { h.quiet = 0.5; w.use('swing', t.p); } return; }
    if (/^bell\d$/.test(t.id)) { const i = +t.id[4], b = this.bells[i]; if (!s.mine || s.kind === 'flare' || b.hit > 0.55) return; this.ring(i, s.d); if (this.fight()) return; if (this.round > 2) this.cream.note(i); else this.press(i); return; }
    if (t.data.ice) { this.loosen(t); return; }
    if (t.data.tub) { if ((t.data.hp -= s.dmg) <= 0) { this.shatter(t, 0.9, 'tub'); w.ev.push({ t: 'break', what: 'porcelain', p: t.p.clone(), size: 0.8 }); } return; }
    const eye = this.eyes.find((e) => e.t === t); if (eye && !eye.dead) { eye.dead = true; eye.l.on = false; eye.on = 0; t.glow = 0; w.fx('sparks', t.p, { d: v3(0, -1, 0), size: 0.9 }); w.ev.push({ t: 'break', what: 'glass', p: t.p.clone(), size: 0.8 }); return; }
    if (t.id.startsWith('tube') && t.glow > 0) { t.glow = 0; w.lamp('row' + t.id.slice(4)).on = false; w.fx('sparks', t.p, { d: v3(0, -1, 0), size: 0.9 }); w.ev.push({ t: 'break', what: 'glass', p: t.p.clone(), size: 0.8 }); return; }
    if (t.id === 'icewall' && t.hp <= 0) { this.shatter(t, 3.4, 'ice.break'); w.door('hatch').want = true; w.door('hatch').mode = 'auto'; }
    if (t.id === 'grille' && t.hp <= 0) { t.visible = false; w.fx('sparks', t.p, { d: v3(-1, 0, 0), size: 1.5 }); w.door('vent').want = true; w.door('vent').mode = 'auto'; }
  }
  private shatter(t: Thing, size: number, sound = '') { t.visible = false; this.w.fx('shatter', t.p, { size }); if (sound) this.w.use(sound, t.p); }

  /* ------------------------------------------------------------ story */
  retreats() { this.once('ret', true, () => this.w.say('common.retreat')); }

  step(dt: number) {
    const w = this.w, p = w.player.p, L = w.level;
    this.rowsStep(dt); this.eyesStep(dt); this.hangStep(dt); this.dropStep(dt); this.ice.step(dt); this.cream.step(dt); this.lockStep(dt);
    if (w.zone === 3) this.fan.q.copy(Q(0, 1, 0, this.t * 1.7));
    // breath in front of the ship
    if (w.zone > 0 && w.zone !== 6 && (this.breathT -= dt) <= 0) { this.breathT = 3.4; w.fx('steam', p.clone().addS(w.player.q.fwd(), 2.2).addS(w.player.q.up(), -0.9), { d: w.player.q.fwd(), size: 0.3 }); }
    this.once('cream', this.near('cream', 0.8), () => w.say('cold.icecream'));
    const calm = !w.talking && !w.enemies.some((e) => e.mode === 'fight' && e.p.dist(p) < 45);
    this.once('snowmen', calm && w.zone === 3 && this.stage > 1 && this.stock.seen(p, w.player.q.fwd()), () => w.say('cold.snowmen'));
    this.once('orchestra', calm && w.zone === 4 && this.stage === 4 && this.stageT > 4 && this.cream.t < 0, () => w.say('cold.orchestra'));
    this.once('shark', w.zone === 3 && this.near('shark') && w.player.q.fwd().dot(sub(v3(-22, -15, -84), p).norm()) > 0.8 && !w.enemies.some((e) => e.mode === 'fight'), () => w.say('cold.shark'));
    switch (this.stage) {
      case 0:
        w.goal('cold.goal.in'); this.once('intro', this.t < 1, () => w.scene('cold.intro'));
        if (w.zone === 1 && p.z < 19) { this.to(1); w.saveCheck('rails'); this.lightsOut(); }
        break;
      case 1:
        w.goal('cold.goal.in');
        this.once('listen', this.rowT > 90 && this.stageT > 13 && w.enemies.some((e) => e.hp > 0 && e.p.dist(p) < 48), () => w.say('cold.listen'));
        this.once('rails2', this.rowT > 90 && this.stageT > 12 && w.alive('rails') === 0, () => { w.spawnGroup('rails2'); });
        if (w.zone === 3) { this.to(2); w.saveCheck('works'); w.spawnGroup('works'); }
        break;
      case 2:
        w.goal('cold.goal.in');
        if (w.zone === 4 && p.z < -119) { const left = w.alive('works'); this.to(3); w.saveCheck('bells'); if (left > 2) this.once('past', true, () => w.say('common.past')); }
        break;
      case 3: w.goal('cold.goal.tones'); break;
      case 4:
        w.goal('cold.goal.in');
        this.once('shelves', w.zone === 5 && (this.near('store') || w.alive('store') < 2) && !w.enemies.some((e) => e.mode === 'fight' && e.p.dist(p) < 40), () => w.say('cold.shelves'));
        if (w.zone === 6 && this.near('camp', 1.4) && (!w.talking || p.z < -234)) { const left = w.alive('store'); this.to(5); w.saveCheck('camp'); w.player.lamp = false; w.scene('cold.camp'); if (left > 3) this.once('past', true, () => w.say('common.past')); }
        break;
      case 5:
        w.goal('cold.goal.camp');
        if (this.stageT > 7 && this.near('list')) { this.to(6); w.saveCheck('out'); w.say('cold.pills'); w.say('cold.out'); w.door('slide').want = true; w.ev.push({ t: 'solved', p: L.rooms!.list.c }); }
        break;
      default:
        w.goal('cold.goal.out'); if (p.dist(L.exit!.c) < L.exit!.r) w.finish();
    }
    // nobody follows into the camp: the machines keep the doors, not the beds
    if (w.zone === 6 && Math.floor(this.t * 2) !== Math.floor((this.t - dt) * 2)) for (const e of w.enemies) if (e.hp > 0 && e.mode !== 'idle') e.forget();
  }
}
