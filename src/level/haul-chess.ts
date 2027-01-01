import { Quat, V3, clamp, damp, sub, v3 } from '../core/math';
import type { Shot, Thing, World } from '../sim/world';
import { Z } from './haul';

/** A porter on its break, in front of a chessboard. Bump or shoot the board, or just wait next to it, and a piece moves for the player. The porter answers, and it knows its openings. */

/** Two games out of old books: Legal's mate (Paris, about 1750) and a trap known as the Blackburne Shilling Gambit. `porter`: the side it plays. */
export const GAMES: { porter: 'w' | 'b'; moves: string[] }[] = [
  { porter: 'w', moves: ['e2e4', 'e7e5', 'f1c4', 'd7d6', 'g1f3', 'c8g4', 'b1c3', 'g7g6', 'f3e5', 'g4d1', 'c4f7', 'e8e7', 'c3d5'] },
  { porter: 'b', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'c6d4', 'f3e5', 'd8g5', 'e5f7', 'g5g2', 'h1f1', 'g2e4', 'c4e2', 'd4f3'] },
];
const ROW = 'rnbqkbnr', SQ = 0.3, H: Record<string, number> = { p: 0.27, r: 0.31, n: 0.37, b: 0.4, q: 0.47, k: 0.53 };
/** Middle of the board's surface. The player's side is local +z and looks at the door of the room. */
export const BOARD = v3(78.9, -16.62, 93.1); const TURN = Quat.axis(0, 1, 0, -0.42), HOME = Quat.axis(0, 1, 0, 0.42);
export interface Piece { t: Thing; kind: string; side: 'w' | 'b'; /** 0 to 63, or -1 next to the board */ sq: number; home: number; from: V3; to: V3; k: number; time: number; lift: number }
const sqOf = (s: string) => s.charCodeAt(0) - 97 + (s.charCodeAt(1) - 49) * 8;
const ease = (k: number) => k * k * (3 - 2 * k);

export class Chess {
  pieces: Piece[] = []; game = 0; /** moves played */ n = 0; over = false; private t = 0; private idle = 0; private wait = 0;
  /** what the porter does with its hand right now */ private act: { name: 'take' | 'carry' | 'back' | 'point' | 'cap'; t: number; p: Piece | null } | null = null;
  private think = 0; private endT = 0; private hand = v3(-0.8, 0.13, -1.28); private from = v3(); private taken = { w: 0, b: 0 }; private shove = v3(); private armed = true; private q = new Quat(); private cap = 0; private looks = 0;
  private porter: Thing; private hat: Thing; private arm: Thing; private tubes: Thing[]; private glove: Thing; table: Thing; private all: Thing[] = [];

  constructor(private w: World) {
    const add = (id: string, model: string, r: number, solid = false, h?: V3) => { const t = w.addThing({ id: 'chess-' + id, model, p: BOARD.clone(), q: TURN.clone(), shape: h ? { h } : { r }, solid, visible: false }); this.all.push(t); return t; };
    this.table = add('table', 'chesstable', 1, true, v3(1.72, 0.12, 1.4)); this.table.p = this.at(0, -0.12, 0); this.table.sync();
    this.porter = add('porter', 'chessporter', 0.95); this.hat = add('hat', 'chesscap', 0.01); this.arm = add('arm', 'chessarm', 0.01); this.tubes = [0, 1, 2].map((i) => add('tube' + i, 'chesstube', 0.01)); this.glove = add('glove', 'chessglove', 0.01);
    for (const side of ['w', 'b'] as const) for (let i = 0; i < 16; i++) { const kind = i < 8 ? ROW[i] : 'p', home = side === 'w' ? i : 56 - 8 * Math.floor(i / 8) + (i % 8); this.pieces.push({ t: add(side + i, 'chess-' + kind + side, 0.13), kind, side, sq: home, home, from: v3(), to: v3(), k: 1, time: 1, lift: 0 }); }
    this.porter.p = this.seat(); this.q.copy(this.porter.q); this.setup();
  }
  private at(x: number, y: number, z: number) { return TURN.rot(v3(x, y, z)).add(BOARD); }
  private seat() { return this.at(0, 0.42, -2.5); }
  /** Middle of a square, local. White sits at the porter's side when the porter plays white. */
  private square(sq: number) { const s = GAMES[this.game].porter === 'w' ? 1 : -1; return v3(-((sq % 8) - 3.5) * SQ * s, 0, (Math.floor(sq / 8) - 3.5) * SQ * s); }
  private facing(side: 'w' | 'b') { return side === GAMES[this.game].porter ? TURN.clone().mul(Quat.axis(0, 1, 0, Math.PI)) : TURN; }
  private send(p: Piece, to: V3, time: number, lift: number) { p.from.copy(p.t.p); p.to.copy(this.at(to.x, to.y, to.z)); p.k = 0; p.time = time; p.lift = lift; }
  private setup() { for (const p of this.pieces) { p.sq = p.home; const s = this.square(p.home); p.t.p = this.at(s.x, 0, s.z); p.t.q.copy(this.facing(p.side)); p.k = 1; } }
  private get turn() { return this.n % 2 ? 'b' : 'w'; }
  /** nothing moves and it is the player's move */
  get yours() { return !this.over && !this.act && this.think <= 0 && this.n < GAMES[this.game].moves.length && this.turn !== GAMES[this.game].porter && this.pieces.every((p) => p.k >= 1); }
  private next() { const m = GAMES[this.game].moves[this.n]; return this.pieces.find((p) => p.sq === sqOf(m)) ?? null; }
  private knock(p: V3, v = 2.4) { this.w.ev.push({ t: 'knock', what: 'wood', p: p.clone(), v }); }

  /** The move itself: the piece that stands on the new square goes to the edge of the table. */
  private settle(p: Piece) {
    const to = sqOf(GAMES[this.game].moves[this.n].slice(2)), hit = this.pieces.find((o) => o.sq === to);
    if (hit) { const mine = hit.side === GAMES[this.game].porter ? -1 : 1, i = this.taken[hit.side]++; hit.sq = -1; this.send(hit, v3(1.46 * mine, 0, (-0.9 + i * 0.32) * mine), 0.6, 0.45); }
    p.sq = to; this.n++; return this.square(to);
  }
  /** The player's piece moves. */
  nudge() {
    if (!this.yours) return; const p = this.next(); if (!p) return; this.armed = false; this.idle = 0; this.send(p, this.settle(p), 0.75, p.kind === 'n' ? 0.55 : 0.2);
    // after the queen has gone it takes its time
    this.think = 1.5 + ((this.n * 7) % 5) * 0.22 + (this.game === 0 && this.n === 10 ? 1.3 : 0); this.looks = this.game === 0 && this.n === 10 ? 1.6 : 0;
  }
  hit(t: Thing, s: Shot) {
    if (!t.id.startsWith('chess-')) return false; if (t === this.porter || t === this.hat || t === this.glove || t === this.arm) { this.shove.addS(s.d, 0.5); if (this.shove.len() > 1.1) this.shove.norm().mul(1.1); this.looks = 1.2; } else if (this.armed) this.nudge(); return true;
  }

  step(dt: number, on: boolean) {
    const w = this.w, pl = w.player, near = pl.p.dist(BOARD), show = on && near < 42 && (w.zone === Z.rest || w.zone === Z.shed); for (const t of this.all) t.visible = show; this.table.solid = show; if (!show || near > 30) return;
    this.t += dt; const here = pl.alive && near < 7;
    // the three ways to make a move
    if (this.yours) {
      this.wait += dt; const touch = pl.alive && w.touching(this.table, 0.3); if (!touch && this.wait > 0.5) this.armed = true;
      if (touch && this.armed) this.nudge(); else if (here && pl.v.len() < 3.5) { this.idle += dt; if (this.idle > 2.8) this.nudge(); } else this.idle = Math.max(0, this.idle - dt);
    } else this.wait = 0;
    for (const p of this.pieces) this.slide(p, dt);
    if (here || this.n > 0) this.play(dt);
    this.body(dt);
  }
  private slide(p: Piece, dt: number) {
    if (p.k < 1) { p.k = Math.min(1, p.k + dt / p.time); const e = ease(p.k); p.t.p.copy(p.from).lerp(p.to, e); p.t.p.y += Math.sin(e * Math.PI) * p.lift; if (p.k === 1) this.knock(p.to, p.sq < 0 ? 1.6 : 2.6); return; }
    // the piece that is about to move trembles a little
    if (this.yours && p === this.next()) p.t.p.y = BOARD.y + Math.max(0, Math.sin(this.t * 5)) * 0.018;
  }

  /** The porter's side of the game. */
  private play(dt: number) {
    const game = GAMES[this.game], a = this.act;
    if (a) { a.t += dt; this.move(a); return; }
    if (this.over) { this.endT += dt; if (this.endT > 5.5) this.again(); return; }
    if (this.pieces.some((p) => p.k < 1)) return; if (this.think > 0) { this.think -= dt; return; }
    if (this.n >= game.moves.length) { this.over = true; this.endT = 0; this.start('cap', null); } // mate
    else if (this.turn === game.porter) this.start('take', this.next());
  }
  private start(name: NonNullable<Chess['act']>['name'], p: Piece | null) { this.act = { name, t: 0, p }; this.from.copy(this.hand); }
  private reach(to: V3, k: number, lift: number) { const e = ease(clamp(k, 0, 1)); this.hand.copy(this.from).lerp(to, e); this.hand.y += Math.sin(e * Math.PI) * lift; }
  private rest() { return v3(-0.8, 0.13, -1.28); }
  private move(a: NonNullable<Chess['act']>) {
    const p = a.p;
    if (a.name === 'take' && p) { const s = this.square(p.sq); this.reach(v3(s.x, H[p.kind] + 0.02, s.z), a.t / 0.75, 0.35); if (a.t > 0.85) { const to = this.settle(p); this.send(p, to, 0.8, p.kind === 'n' ? 0.5 : 0.32); this.start('carry', p); } return; }
    if (a.name === 'carry' && p) { const q = HOME.rot(sub(p.t.p, BOARD)); this.hand.set(q.x, q.y + H[p.kind] + 0.02, q.z); if (p.k >= 1 && a.t > 0.9) { this.start('back', null); this.wait = 0; this.think = this.n >= GAMES[this.game].moves.length ? 0.9 : 0; } return; }
    if (a.name === 'back') { this.reach(this.rest(), a.t / 0.7, 0.3); if (a.t > 0.7) { this.act = null; this.wait = 0; this.idle = 0; } return; }
    if (a.name === 'cap') {
      // the beaten king lies down, the cap goes up and down again
      const king = this.pieces.find((x) => x.kind === 'k' && x.side !== GAMES[this.game].porter)!, f = ease(clamp((a.t - 0.1) / 0.5, 0, 1)); king.t.q.copy(this.facing(king.side)).mul(Quat.axis(0, 0, 1, 1.47 * f)); const s = this.square(king.sq); king.t.p = this.at(s.x, 0.1 * f, s.z); if (a.t > 0.6 && !this.cap) this.knock(king.t.p, 4);
      const brim = HOME.rot(sub(this.porter.q.rot(v3(0.34, 1.44, -0.1)).add(this.porter.p), BOARD)); const up = ease(clamp((a.t - 1.5) / 0.45, 0, 1)) * (1 - ease(clamp((a.t - 2.9) / 0.45, 0, 1))); this.cap = Math.max(0.001, up); brim.y += up * 0.42; brim.z += up * 0.3;
      if (a.t < 1.5) this.reach(brim, (a.t - 0.7) / 0.7, 0.1); else this.hand.copy(brim); if (a.t > 3.5) { this.cap = 0; this.start('back', null); }
    }
  }
  private again() {
    this.over = false; this.n = 0; this.taken = { w: 0, b: 0 }; this.game = (this.game + 1) % GAMES.length; this.armed = false; this.idle = -2;
    this.pieces.forEach((p, i) => { p.sq = p.home; p.t.q.copy(this.facing(p.side)); this.send(p, this.square(p.home), 0.9 + (i % 16) * 0.07, 0.35); }); this.think = 2;
  }

  /** Porter, cap and the arm that gets longer. */
  private body(dt: number) {
    const w = this.w, pl = w.player.p, b = this.porter, s = this.seat(), busy = this.act?.name === 'take' || this.act?.name === 'carry'; this.looks = Math.max(0, this.looks - dt); this.shove.mul(1 - damp(1.6, dt));
    const d = sub(b.p, pl), l = d.len(); if (l < 2.5 && l > 0.01) { d.y *= 0.3; this.shove.addS(d, ((2.5 - l) / l) * damp(9, dt)); }
    const lean = busy ? 0.3 : 0, back = TURN.rot(v3(0, 0, 1)); s.addS(back, lean).add(this.shove); s.y += Math.sin(this.t * 1.5) * 0.035; b.p.lerp(s, damp(5, dt));
    // on its move it looks at the board, otherwise at its guest, but never over its shoulder
    const eye = HOME.rot(sub(pl, b.p)), guest = (this.yours || this.over || this.looks > 0) && eye.z > 0.5, yaw = guest ? clamp(Math.atan2(eye.x, eye.z), -0.75, 0.75) * 0.8 : Math.sin(this.t * 0.7) * 0.08, pitch = guest ? clamp(Math.atan2(eye.y - 1, Math.hypot(eye.x, eye.z)), -0.1, 0.3) : this.over ? 0 : -0.16 - lean * 0.35, bow = this.cap * 0.2;
    // models look along -z, the porter along +z of the table
    this.q.slerp(TURN.clone().mul(Quat.axis(0, 1, 0, Math.PI + yaw)).mul(Quat.axis(1, 0, 0, pitch - bow)).mul(Quat.axis(0, 0, 1, this.think > 0.4 && !this.yours ? Math.sin(this.t * 1.1) * 0.07 : 0)), damp(4, dt)); b.q.copy(this.q);
    const up = this.cap; this.hat.q.copy(this.q).mul(Quat.axis(0, 0, 1, -up * 0.45)); this.hat.p = this.q.rot(v3(0.12 * up, 1.24 + up * 0.42, -0.25 * up)).add(b.p);
    const sh = this.q.rot(v3(0.94, 0.3, -0.04)).add(b.p), hand = this.at(this.hand.x, this.hand.y + 0.13, this.hand.z), dir = sub(hand, sh), len = dir.len(), look = Quat.look(dir.mul(1 / (len || 1)));
    this.arm.p = sh; this.arm.q.copy(look); this.tubes.forEach((t, i) => { t.p = sh.clone().addS(look.fwd(), Math.max(0.25, ((len - 0.9) * (i + 1)) / 3)); t.q.copy(look); }); this.glove.p = this.at(this.hand.x, this.hand.y, this.hand.z); this.glove.q.copy(TURN).mul(Quat.axis(0, 1, 0, Math.PI - 0.2));
  }
}
