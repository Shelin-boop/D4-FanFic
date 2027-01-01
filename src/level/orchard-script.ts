import { Quat, V3, clamp, damp, sub, v3 } from '../core/math';
import type { Enemy } from '../sim/enemy';
import type { Shot, Thing } from '../sim/world';
import { ChapterScript } from './chapter';
import { CLAPPER, CREST, CrestPiece, GATE, Picture, RAIL, SHIRT, crestAt, pieceAt } from './orchard-crest';
import { Fruit } from './orchard-fruit';
import { Weather } from './orchard-weather';
import { Seeds } from './orchard-seeds';
import { JUICE, Meeting, Press } from './orchard-juice';

const Z = { shed: 0, terraces: 1, walk: 2, pumps: 3, dome: 4, library: 5, nursery: 6, sluice: 7, duct: 8, juice: 9, chute: 10, gnomes: 11 };
/** How close the ship has to be to the spot in front of the bench, and how exactly it has to look at the picture. */
const NEAR = 3.2, LOOK = 0.955;

/**
 * Story and rules of chapter 2. Machines guard the doors: three of the four fights can be avoided by taking the way without a door.
 * Stages: 0 terraces, 1 hedge walk, 2 crest, 3 nursery, 4 way out.
 */
export class OrchardScript extends ChapterScript {
  /** the computer pilot takes the ways around the doors, for the tests */
  quiet = false;
  private puzzleT = 0; private fit = 0; private open = 0; private met = new Set<string>(); private calmT = 0; private leg = 0; private back = 0; private fruit: Fruit | null = null;
  /** the juice hall: what happens in the jug, the gnomes, and whether we know that the clapper is missing */
  private press: Press | null = null; private meeting: Meeting | null = null; private missing = false; private lost = 0; private hint: V3 | null = null; private hintT = 0;
  /** the second picture: time spent on it, how well it fits, time since it was solved */
  private shirtT = 0; private shirtFit = 0; private shirtOpen = 0;

  /* ------------------------------------------------ the way */
  target(): V3 | null {
    const w = this.w, R = w.level.rooms!, P = w.level.paths;
    if (this.quiet) { const r = this.around(); if (r) return r; }
    switch (this.stage) {
      case 0: return R.court1.c;
      case 1: return R.dome.c;
      case 2: return this.errand() ?? CREST.eye;
      case 3: if (!this.shirtOpen && w.zone !== Z.duct && w.zone !== Z.sluice) return SHIRT.eye; return P.out.at(P.out.len).p.clone().add(v3(0, 0, -8));
      default: return w.level.exit!.c;
    }
  }
  /** Where to go for the clapper, null when it is not needed or already in its place. */
  private errand(): V3 | null {
    const p = this.hall(), w = this.w; if (this.open || p.state === 3 || !(this.missing || this.did('juice'))) return null;
    if (p.state === 2) return CREST.eye; if (p.state === 1) return this.w.thing('crest' + CLAPPER).p;
    if (w.zone !== Z.juice) return w.level.rooms!.juice.c; return this.hint ?? w.level.rooms!.juice.c;
  }
  private hall() { return (this.press ??= new Press(this.w, this.w.thing('crest' + CLAPPER))); }
  /** points of the quiet way, one after the other */
  private around(): V3 | null {
    const P = this.w.level.paths, p = this.w.player.p, way: V3[] = [P.culvert.at(6).p, P.pipe.at(20).p, P.pipe.at(P.pipe.len - 3).p, P.loop.at(60).p, P.loop.at(P.loop.len).p, P.bend.at(4).p, CREST.eye, P.duct.at(20).p, P.duct.at(P.duct.len).p, this.w.level.exit!.c];
    if (this.stage === 2) { this.leg = 6; const e = this.errand(), s = this.hall().state; if (!e) return way[6]; if (s < 2) return e; const C = P.chute, back = [C.at(3).p, C.at(C.len * 0.5).p, C.at(C.len).p, CREST.eye]; while (this.back < 3 && p.dist(back[this.back]) < 4) this.back++; return back[this.back]; } if (this.stage > 2) this.leg = Math.max(this.leg, 7);
    while (this.leg < way.length - 1 && p.dist(way[this.leg]) < 5) this.leg++; return way[this.leg];
  }
  aid() {
    if (this.stage === 2 && !this.open && this.w.zone === Z.juice && this.errand()) { const s = this.hall().state; if (s === 1) return { go: this.w.thing('crest' + CLAPPER).p }; if (s === 0 && this.hint) return this.quiet ? { go: this.hint } : { shoot: this.hint }; if (s < 2) return null; }
    const w = this.w, p = w.player.p, P = this.stage === 2 && !w.alive('bell') && !this.open && !this.errand() ? CREST : this.stage === 3 && !this.quiet && !this.shirtOpen && w.zone === Z.nursery ? SHIRT : null; if (!P) return null;
    return p.dist(P.eye) < 2 ? { shoot: p.clone().addS(P.F, 30), wait: true } : { go: P.eye };
  }

  jump(cp: string) {
    const w = this.w, n = ['terraces', 'walk', 'crest', 'nursery', 'out'].indexOf(cp); if (n < 0) return;
    for (const k of ['in', 'ignore', 'lesson', 'roses']) this.fired.add(k); this.to(n);
    if (n === 1) this.garden(); if (n >= 3 || (n === 2 && w.campaign.facts.clapper)) { this.hall().done(n >= 3 ? 3 : 2); this.fired.add('juice'); } if (n >= 3) { this.open = 9; w.door('crest').want = true; this.assemble(9); w.spawnGroup('last'); }
    if (n === 4 || (n === 3 && w.campaign.facts.shirt)) { this.shirtOpen = 9; w.door('laundry').mode = 'auto'; this.hang(9); }
    if (n === 0) w.spawnGroup('walk');
  }
  private garden() { this.once('garden', true, () => { this.w.spawnGroup('loop'); this.w.spawnGroup('arbor'); }); }
  private pieces() { return this.w.things.filter((t) => t.id.startsWith('crest')); }

  /* ------------------------------------------------ machines */
  killed(e: Enemy) { if (e.group === 'roses') this.fired.add('ignore'); }
  retreats() { this.once('ret', true, () => this.w.say('common.retreat')); }
  /** Machines of a group that defend their door right now. */
  private angry(g: string) { return this.w.enemies.some((e) => e.group === g && e.hp > 0 && e.onDuty && e.mode === 'fight'); }
  /** We went near a door, left again, and the guards calmed down. */
  past(group: string) { if (group !== 'roses' && group !== 'loop') this.avoided(group); }
  private fights() {
    const w = this.w;
    for (const g of ['walk', 'arbor', 'juice', 'bell', 'last']) if (!this.met.has(g) && this.angry(g)) {
      this.met.add(g);
      if (!this.once('lesson', true, () => { w.say('orchard.hedge'); }) ) this.once('more' + g, w.alive(g) > 1, () => w.say('common.more'));
    }
    const calm = ![...this.met].some((g) => this.angry(g)); this.calmT = calm ? this.calmT + 1 / 120 : 0;
    this.once('closer', this.did('lesson') && calm && this.calmT > 1.2, () => w.say('orchard.closer'));
    this.once('clear', this.did('closer') && this.met.size > 1 && w.alive(...this.met) === 0, () => w.say('common.clear'));
  }
  /** We are on the other side and the guards of that door never got angry. */
  private slip(g: string) { if (!this.met.has(g) && this.w.alive(g) > 0) this.avoided(g); }
  private avoided(g: string) { this.once('past' + g, true, () => { this.w.campaign.facts['past.' + g] = 1; this.w.say('common.past'); }); }

  /** Gnomes that broke anywhere outside their meeting are counted, their seats stay empty. */
  broke(p: { id?: string; m: string; p: V3 }) { if (p.m === 'gnome' && !p.id?.startsWith('seat') && p.id !== 'chair') { const f = this.w.campaign.facts; f.gnomes = (f.gnomes ?? 0) + 1; this.meeting?.empty(f.gnomes); } }
  hit(t: Thing, s: Shot) { if (!s.mine) return; if (t.model === 'plug') this.cut(t); else if (t.model === 'valve') this.turn(t); else if (t.id === 'sun') this.sunset(); else if (!this.seeds?.shot(t)) this.fruit?.shot(t, s.d); }
  /** Hedges across the way burst when something touches them. */
  private cut(t: Thing) { if (!t.visible) return; t.visible = false; for (let i = 0; i < 5; i++) this.w.fx('shatter', t.p.clone().add(this.w.rng.dir().mul(3)), { size: 1.6 }); this.w.ev.push({ t: 'break', what: 'plant', p: t.p.clone(), size: 3 }); }

  /** A valve turns two rounds, then the water in the room comes or stops. */
  private turn(t: Thing) { const d = t.data as { t: number; on: boolean }; if (d.t < 1.6) return; d.t = 0; d.on = !d.on; this.w.use('valve', t.p); }
  private valves(dt: number) {
    const w = this.w; for (const t of w.things) if (t.model === 'valve') { const d = t.data as { t: number; on: boolean }; if (d.t > 1.6 && w.touching(t, 0.2) && w.player.v.len() > 3) this.turn(t); if (d.t > 1.6) continue; const was = d.t; d.t += dt; t.q.mul(Quat.axis(0, 0, 1, dt * 7.8 * (d.on ? 1 : -1))); if (was < 1.2 && d.t >= 1.2) { for (const e of w.emitters) if (e.id === t.id) e.on = d.on; if (t.id === 'valveB' && d.on) w.use('sprinkler', t.p); } }
  }
  /** Somebody shot the sun: the next weather. */
  private sunset() { if (this.sky().next()) this.once('sun', true, () => this.w.say('orchard.sun')); }
  private weather: Weather | null = null; private seeds: Seeds | null = null; private sky() { return (this.weather ??= new Weather(this.w)); }

  /** Things are drawn through walls, `sees` only hides rooms. So those of the juice hall and both hedge pictures are put away where nobody can see them. */
  private scene = ''; private curtain() {
    const w = this.w, z = w.zone, hall = z === Z.juice || z === Z.chute || z === Z.gnomes || (z === Z.dome && w.door('juice').open > 0.01), crest = hall || z === Z.walk || z === Z.dome || z === Z.nursery || z === Z.sluice, shirt = z === Z.nursery || z === Z.sluice || z === Z.duct || (z === Z.dome && w.door('crest').open > 0.01), garden = z <= Z.pumps || z === Z.library, now = `${hall} ${crest} ${shirt} ${garden}`;
    if (now === this.scene) return; this.scene = now; this.hall().show(hall); for (const t of w.things) if (t.id.startsWith('shirt')) t.visible = shirt; else if (t.id.startsWith('crest') && (t.id !== 'crest' + CLAPPER || this.hall().state === 3)) t.visible = crest; else if (t.id.startsWith('fruit') && !t.id.startsWith('fruitJ') && t.p.z > -58) t.visible = garden && t.p.y > -60;
  }

  step(dt: number) {
    const w = this.w, p = w.player.p, L = w.level, R = L.rooms!;
    this.once('scene', !this.w.checkName, () => w.scene('orchard.intro'));
    this.once('own', true, () => { for (const t of w.things) if (t.model === 'valve') t.data = { ...t.data }; }); // the level is loaded once, every new game turns its own valves
    this.curtain(); this.fights(); (this.fruit ??= new Fruit(w)).step(dt); this.valves(dt); this.juice(dt);
    this.sky().step(dt); (this.seeds ??= new Seeds(w)).step(dt);
    this.once('apple', this.fruit.picked > 2, () => w.say('orchard.apple'));
    for (const t of w.things) if (t.model === 'plug' && t.visible && w.touching(t, 0)) this.cut(t);
    { const g = w.thing('grille'); if (g.visible && (g.hp <= 0 || (w.touching(g, 0.3) && w.player.boosting))) { g.visible = false; g.solid = false; w.ev.push({ t: 'break', what: 'metal', p: g.p.clone(), size: 2 }); } }
    this.once('library', w.zone === Z.library && p.dist(R.library.c) < 9, () => w.say('orchard.library'));
    switch (this.stage) {
      case 0:
        w.goal(this.did('lesson') ? 'orchard.goal.doors' : 'orchard.goal.in'); // one of them, never both: every change plays a chime
        this.once('start', true, () => { w.spawnGroup('roses'); w.spawnGroup('walk'); w.campaign.facts.shirt = 0; w.campaign.facts.clapper = 0; w.campaign.facts.gnomes = 0; });
        this.once('in', w.zone === Z.terraces && p.z < 45, () => { w.saveCheck('terraces'); w.say('orchard.in'); });
        this.once('ignore', this.did('in') && this.watched(), () => w.say('orchard.ignore'));
        if (p.dist(R.court1.c) < 11) { this.to(1); w.saveCheck('walk'); this.slip('walk'); this.garden(); }
        break;
      case 1:
        w.goal('orchard.goal.doors');
        if (p.dist(R.court2.c) < 10) this.slip('arbor');
        if (w.zone === Z.dome && p.dist(R.dome.c) < 25) { this.to(2); w.saveCheck('crest'); this.slip('arbor'); }
        break;
      case 2: this.crest(dt); break;
      case 3:
        w.goal(!this.shirtOpen && this.shirtT > 9 ? 'orchard.goal.crest' : 'orchard.goal.last'); if (this.open < 9) { this.open += dt; this.assemble(this.open); }
        this.shirt(dt);
        this.once('last', w.zone === Z.nursery && p.z < -240 && !this.angry('bell'), () => { w.saveCheck('nursery'); w.say('orchard.last'); });
        if ((w.zone === Z.sluice || w.zone === Z.duct) && p.z < -318) { this.to(4); this.slip('last'); w.saveCheck('out'); w.say('orchard.out'); }
        break;
      case 4:
        if (this.shirtOpen) this.shirt(dt);
        w.goal('orchard.goal.exit'); if (p.dist(L.exit!.c) < L.exit!.r && this.stageT > 3) w.finish();
        break;
    }
  }
  /** The gardener with the roses is close, in sight, and doesn't care. */
  private watched() { const w = this.w, p = w.player.p, e = w.enemies.find((x) => x.group === 'roses' && x.hp > 0); return !!e && e.mode === 'idle' && e.p.dist(p) < 24 && sub(e.p, p).norm().dot(w.player.q.fwd()) > 0.6 && w.bvh.clear(p, e.p); }

  /* ------------------------------------------------ floating hedge */
  /** The juice hall: oranges, press, jug, and the gnomes behind one of its hedges. */
  private juice(dt: number) {
    const w = this.w, h = this.hall(), here = w.zone === Z.juice, p = w.player.p; if (here && (this.hintT -= dt) <= 0) { this.hintT = 0.4; this.hint = h.state ? null : h.next(p); }
    if (!this.meeting) { this.meeting = new Meeting(w); this.meeting.empty(w.campaign.facts.gnomes ?? 0); }
    const got = h.step(dt, here, (t) => this.fruit?.knock(t, new V3(0, -1, 0), 0.5));
    if (here && !this.open && this.stage === 2) {
      this.once('juice', p.x > JUICE.c.x - JUICE.R + 1, () => w.say('orchard.juice')); this.once('jh1', h.stay > 45 && h.n < 3, () => w.say('orchard.juice.h1')); this.once('jhalf', h.n >= JUICE.need / 2 && h.state === 0, () => w.say('orchard.juice.half'));
    }
    if (got) { w.campaign.facts.clapper = 1; w.saveCheck('crest'); w.say('orchard.juice.got'); w.ev.push({ t: 'bell', p: w.thing('crest' + CLAPPER).p.clone() }); if (this.stage === 2) w.spawnGroup('juice'); }
    if (h.state === 2 && this.stage === 2 && w.zone === Z.dome) { h.state = 3; this.slip('juice'); w.ev.push({ t: 'bell', p: w.player.p.clone() }); }
    if (this.meeting.step(dt, w.zone === Z.gnomes)) w.say(w.campaign.facts.gnomes ? 'orchard.gnomes.empty' : 'orchard.gnomes');
  }
  /** After the puzzle: the wreath hangs itself around the door, the bell rings and opens like a gate. */
  private assemble(t: number) {
    const e = (a: number, b: number) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, come = e(0.1, 1.7), apart = e(3.3, 4.8), swing = t > 1.7 ? Math.sin((t - 1.7) * 5.2) * 0.2 * Math.exp(-(t - 1.7) * 0.7) * (1 - apart) : 0;
    for (const k of this.pieces()) {
      const c = k.data as CrestPiece, bell = c.i > 6, s = GATE.r, side = !bell || c.i > 10 ? 0 : c.u < 0 ? -1 : 1, x = c.u * s, y = c.v * s;
      const to = GATE.c.clone(), a = bell ? swing * (c.i === 12 ? 1.5 : 1) : 0, top = 0.55 * s, rx = Math.sin(a) * (top - y) + Math.cos(a) * x, ry = top - Math.cos(a) * (top - y) + Math.sin(a) * x;
      // the halves of the bell turn on hinges beside the door, crown and clapper go up, the wreath stays
      const phi = apart * 1.8, hx = side * 5.4; to.x += side ? hx + (rx - hx) * Math.cos(phi) : rx; if (side) to.z += Math.abs(rx - hx) * Math.sin(phi); to.y += ry; to.z += bell ? 0.9 : 0.3; if (!side && bell) to.y += apart * (c.i === 11 ? 3.4 : 10.4);
      const from = crestAt(CREST.eye, c.u, c.v, c.d); k.p.copy(from).lerp(to, come); k.scale = c.s + (s - c.s) * come; k.q.copy(CREST.q).slerp(new Quat(), come); if (a) k.q.mul(Quat.axis(0, 0, 1, a)); if (side && phi) k.q.copy(Quat.axis(0, 1, 0, side * phi).mul(k.q)); k.glow = 1 - 0.6 * e(3, 6);
    }
  }
  /** Is the ship at the spot and looks at the picture? Close to it the pieces help a little: they line up for the place where the ship really is. */
  private align(P: Picture, id: string, was: number, dt: number) {
    const p = this.w.player.p, near = p.dist(P.eye), look = this.w.player.q.fwd().dot(P.F), fit = near < NEAR && look > LOOK ? was + dt : was >= 9 ? 9 : Math.max(0, was - dt * 2);
    const help = fit > 0 && fit < 9, pull = damp(help ? 5 : 2, dt), from = help ? p : P.eye;
    for (const t of this.w.things) if (t.id.startsWith(id)) { const c = t.data as CrestPiece; if (id === 'crest' && c.i === CLAPPER && this.hall().state !== 3) continue; if (c.i === CLAPPER) t.q.slerp(P.q, pull); t.p.lerp(pieceAt(P, from, c.u, c.v, c.d), pull); t.glow += (0.05 + (near < 9 ? (1 - near / 9) * 0.35 : 0) + Math.min(1, fit) * 0.8 - t.glow) * damp(4, dt); }
    return fit;
  }
  /** The second picture, in the nursery: a shirt. It opens the door of the Laundry, the duct goes around it. */
  private shirt(dt: number) {
    const w = this.w, p = w.player.p;
    if (!this.shirtOpen) {
      if (w.zone !== Z.nursery) return; this.shirtT += dt; this.once('shirt', this.did('last') && this.shirtT > 9, () => w.say('orchard.shirt'));
      this.once('s1', this.shirtT > 75, () => w.say('orchard.crest.h1')); this.once('s2', this.shirtT > 150, () => w.say('orchard.crest.h2')); if (this.shirtT > 240) this.shirtFit = 9;
      this.shirtFit = this.align(SHIRT, 'shirt', this.shirtFit, dt);
      if (this.shirtFit > 1) { this.shirtOpen = 1e-3; w.campaign.facts.shirt = 1; w.saveCheck('nursery'); const at = p.clone().addS(SHIRT.F, 18); w.ev.push({ t: 'solved', p: at }, { t: 'bell', p: at }); }
      return;
    }
    if (this.shirtOpen >= 9) return; this.shirtOpen += dt; this.hang(this.shirtOpen);
    if (this.shirtOpen > 2.8) w.door('laundry').mode = 'auto'; this.once('hung', this.shirtOpen > 1.5, () => w.ev.push({ t: 'bell', p: RAIL.c.clone() }));
  }
  /** The shirt flies to its rail in front of the door, swings, and slides to the side like on a clothes rail. */
  private hang(t: number) {
    const e = (a: number, b: number) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); }, come = e(0.1, 1.5), aside = e(2.4, 4.2), s = RAIL.s, top = RAIL.y - RAIL.c.y, phi = aside * 0.8;
    const a = (t > 1.5 ? Math.sin((t - 1.5) * 4.4) * 0.13 * Math.exp(-(t - 1.5) * 1.1) : 0) - Math.sin(Math.PI * clamp((t - 2.4) / 1.8, 0, 1)) * 0.2 + (t > 4.2 ? Math.sin((t - 4.2) * 4.4) * 0.16 * Math.exp(-(t - 4.2) * 0.9) : 0);
    for (const k of this.w.things) if (k.id.startsWith('shirt')) {
      const c = k.data as CrestPiece, x = c.u * s, y = c.v * s, rx = Math.sin(a) * (top - y) + Math.cos(a) * x, ry = top - Math.cos(a) * (top - y) + Math.sin(a) * x;
      const to = RAIL.c.clone().add(v3(aside * 9 + rx * Math.cos(phi), ry, -rx * Math.sin(phi) + (c.i > 5 ? 0.3 : 0)));
      k.p.copy(pieceAt(SHIRT, SHIRT.eye, c.u, c.v, c.d)).lerp(to, come); k.scale = c.s + (s - c.s) * come; k.q.copy(SHIRT.q).slerp(Quat.axis(0, 1, 0, phi).mul(Quat.axis(0, 0, 1, a)), come); k.glow = 1 - 0.75 * e(3, 6);
    }
  }
  private crest(dt: number) {
    const w = this.w, p = w.player.p, near = p.dist(CREST.eye), look = w.player.q.fwd().dot(CREST.F);
    if (!this.open) {
      const has = this.hall().state === 3, away = this.errand() !== null;
      w.goal(!away || this.hall().state === 2 ? 'orchard.goal.crest' : this.did('juice') ? 'orchard.goal.juice' : 'orchard.goal.clapper'); if (w.zone === Z.dome && !away) this.puzzleT += dt;
      this.once('pz', this.stageT > 2, () => w.say('orchard.crest'));
      this.once('pg', near < 8 && look > 0.8 && this.stageT > 8, () => w.say('orchard.crest.good'));
      this.once('h1', this.puzzleT > 90, () => w.say('orchard.crest.h1')); this.once('h2', this.puzzleT > 180, () => w.say('orchard.crest.h2'));
      this.once('h3', this.puzzleT > 300, () => { w.say('orchard.crest.h3'); this.hall().done(3); this.fit = 9; });
      this.fit = this.align(CREST, 'crest', this.fit, dt);
      // without its clapper the bell only makes a dull sound
      if (this.fit > 1 && !has && this.fit < 9) { this.fit = 0.9; if (!this.lost) { w.ev.push({ t: 'knock', what: 'wood', p: CREST.eye.clone().addS(CREST.F, 20), v: 9 }); this.once('missing', true, () => { this.missing = true; w.say('orchard.clapper'); }); } this.lost = 2; }
      this.lost = Math.max(0, this.lost - dt);
      if (this.fit > 1) { this.open = 1e-3; w.saveCheck(); w.ev.push({ t: 'solved', p: CREST.eye.clone().addS(CREST.F, 20) }, { t: 'bell', p: CREST.eye.clone().addS(CREST.F, 20) }); }
      return;
    }
    this.open += dt; this.assemble(this.open); w.goal('orchard.goal.last');
    this.once('ding', this.open > 1.75, () => w.ev.push({ t: 'bell', p: GATE.c.clone() })); this.once('dong', this.open > 2.9, () => w.ev.push({ t: 'bell', p: GATE.c.clone() }));
    if (this.open > 3.2) { w.door('crest').want = true; this.once('bell', true, () => { w.spawnGroup('bell'); w.spawnGroup('last'); }); this.to(3); }
  }
}
