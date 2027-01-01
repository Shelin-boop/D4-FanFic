import test from 'node:test';
import assert from 'node:assert/strict';
import { Quat, sub, v3 } from '../src/core/math';
import { noInput } from '../src/sim/world';
import { newWorld } from '../src/sim/create';
import { BOARD, GAMES, type Chess } from '../src/level/haul-chess';
import { load, settle } from './play';

/** The rules of chess as far as these games need them: no castling, no promotion, no en passant. Capital letters are white. */
type Board = (string | null)[];
const white = (c: string) => c < 'a', sq = (s: string) => s.charCodeAt(0) - 97 + (s.charCodeAt(1) - 49) * 8;
const start = (): Board => [...'RNBQKBNR', ...'PPPPPPPP', ...Array<null>(32).fill(null), ...'pppppppp', ...'rnbqkbnr'];
function reaches(b: Board, from: number, to: number): boolean {
  const c = b[from]!, t = b[to]; if (from === to || (t && white(t) === white(c))) return false; const dx = (to % 8) - (from % 8), dy = (to >> 3) - (from >> 3), ax = Math.abs(dx), ay = Math.abs(dy), up = white(c) ? 1 : -1;
  const free = () => { const n = Math.max(ax, ay), s = Math.sign(dx) + 8 * Math.sign(dy); for (let i = 1; i < n; i++) if (b[from + s * i]) return false; return true; };
  switch (c.toLowerCase()) {
    case 'p': return dx === 0 ? !t && (dy === up || (dy === 2 * up && (from >> 3) === (up > 0 ? 1 : 6) && !b[from + 8 * up])) : ax === 1 && dy === up && !!t;
    case 'n': return ax * ay === 2;
    case 'b': return ax === ay && free();
    case 'r': return ax * ay === 0 && free();
    case 'q': return (ax === ay || ax * ay === 0) && free();
    default: return Math.max(ax, ay) === 1;
  }
}
const checked = (b: Board, w: boolean) => { const k = b.indexOf(w ? 'K' : 'k'); return b.some((c, i) => c && white(c) !== w && reaches(b, i, k)); };
const moved = (b: Board, f: number, t: number) => { const n = b.slice(); n[t] = n[f]; n[f] = null; return n; };
const canMove = (b: Board, w: boolean) => b.some((c, i) => c && white(c) === w && b.some((_, j) => reaches(b, i, j) && !checked(moved(b, i, j), w)));

test('chess: both games follow the rules and end in mate for the porter', () => {
  for (const g of GAMES) {
    let b = start(), w = true;
    for (const m of g.moves) { const f = sq(m), t = sq(m.slice(2)); assert.ok(b[f] && white(b[f]!) === w && reaches(b, f, t), m); b = moved(b, f, t); assert.ok(!checked(b, w), m + ' leaves the king in check'); w = !w; }
    assert.ok(checked(b, w) && !canMove(b, w), 'mate'); assert.equal(w ? 'b' : 'w', g.porter, 'the porter wins');
  }
});

const captured = (g: number) => { let b = start(), n = 0; for (const m of GAMES[g].moves) { if (b[sq(m.slice(2))]) n++; b = moved(b, sq(m), sq(m.slice(2))); } return n; };
const world = () => { const w = newWorld(load('haul'), 1, 3), c = (w.script as unknown as { chess: Chess }).chess; w.step(1 / 120, noInput()); settle(w); return { w, c }; };

test('chess: waiting next to the board plays both games to the end, and the pieces stand where they belong', () => {
  const { w, c } = world(), at = v3(BOARD.x - 1.5, BOARD.y + 2, BOARD.z + 3.6), ends: number[] = []; let was = false;
  for (let i = 0; i < 260 * 120 && ends.length < 2; i++) { w.player.p.copy(at); w.player.v.set(0, 0, 0); w.step(1 / 120, noInput()); settle(w); if (c.over && !was) ends.push(w.time); was = c.over;
    if (c.over && i % 50 === 0) { const live = c.pieces.filter((p) => p.sq >= 0); assert.equal(new Set(live.map((p) => p.sq)).size, live.length); assert.equal(c.pieces.length - live.length, captured(c.game)); } }
  assert.equal(ends.length, 2, 'two games'); assert.ok(ends[0] < 95, `first game takes ${ends[0].toFixed(0)} s`);
});

test('chess: a bump and a shot make a move, and nothing of it can break', () => {
  const { w, c } = world(), p = w.player; p.p.set(BOARD.x - 1.5, BOARD.y + 2.2, BOARD.z + 4); p.q.copy(Quat.look(sub(BOARD, p.p).norm()));
  const wait = (n: number) => { for (let i = 0; i < 60 * 120 && !(c.yours && (c.n as number) === n); i++) { p.v.set(0, 0, 0); p.p.set(BOARD.x - 3, BOARD.y + 3, BOARD.z + 8); w.step(1 / 120, noInput()); } assert.equal(c.n, n); };
  p.p.copy(v3(BOARD.x, BOARD.y + 3, BOARD.z + 5)); for (let i = 0; i < 5 * 120; i++) w.step(1 / 120, noInput()); wait(1);
  p.p.set(BOARD.x, BOARD.y + 1.5, BOARD.z); p.v.set(0, -6, 0); for (let i = 0; i < 90 && c.n === 1; i++) w.step(1 / 120, noInput()); assert.equal(c.n as number, 2, 'bump'); wait(3);
  p.p.set(BOARD.x - 1.5, BOARD.y + 3, BOARD.z + 7); p.q.copy(Quat.look(sub(BOARD, p.p).norm())); for (let i = 0; i < 240 && c.n === 3; i++) w.step(1 / 120, { ...noInput(), fire: true }); assert.equal(c.n as number, 4, 'shot');
  for (let i = 0; i < 600; i++) w.step(1 / 120, { ...noInput(), fire: true }); assert.ok(c.table.hp > 0 && w.player.alive && w.stats.deaths === 0);
});
