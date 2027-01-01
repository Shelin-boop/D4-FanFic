import { Quat, Rng, V3, clamp, cross, v3 } from '../core/math';
import type { Ev } from '../sim/events';
import type { Thing, World } from '../sim/world';
import type { ThingDef } from './types';

const LIBRARY = 5, TAU = Math.PI * 2, UP = v3(0, 1, 0);
/** One front of the picture `drawers` is 3.4 m wide and high: eight drawers in a row, ten rows. The names stand on it in this order, from the top left (SEEDS in tools/surfaces/garden.py). */
const CW = 3.4 / 8, CH = 3.4 / 10, NAMES = 'Broad bean,Sweet pea,Radish,Marrow,Beetroot,Dill,Borage,Poppy,Kale,Leek,Endive,Fennel,Chard,Parsnip,Turnip,Lupin,Foxglove,Marigold,Cress,Sorrel,Thyme,Chervil,Rocket,Lentil,Chickpea,Barley,Rye,Oat,Flax,Hemp,Mustard,Caraway,Anise,Cumin,Lovage,Savory,Hyssop,Mallow,Aster,Zinnia,Cosmos,Larkspur,Stock,Nigella,Teasel,Onion,Shallot,Carrot,Celery,Cabbage,Lettuce,Spinach,Cucumber,Melon,Pumpkin,Squash,Tomato,Pepper,Maize,Millet,Buckwheat,Quinoa,Amaranth,Sesame,Sunflower,Safflower,Cotton,Clover,Vetch,Lucerne,Basil,Parsley,Chive,Mint,Oregano,Sage,Tansy,Yarrow,Valerian,Rhubarb'.split(',');
/** what grows from it, everything else becomes a pot herb */
const KINDS: Record<string, string> = {
  sunflower: 'Sunflower,Safflower', poppy: 'Poppy,Sweet pea,Teasel', gold: 'Marigold,Mustard,Tansy,Yarrow,Fennel,Dill', pink: 'Foxglove,Mallow,Zinnia,Cosmos,Stock,Clover,Valerian,Cotton', blue: 'Borage,Lupin,Flax,Aster,Larkspur,Nigella,Vetch,Lucerne,Hyssop', pumpkin: 'Marrow,Cucumber,Melon,Pumpkin,Squash,Tomato,Pepper',
  carrot: 'Radish,Beetroot,Parsnip,Turnip,Carrot,Celery,Onion,Shallot,Leek', cabbage: 'Kale,Endive,Chard,Cabbage,Lettuce,Spinach,Rhubarb,Rocket,Sorrel', grain: 'Barley,Rye,Oat,Maize,Millet,Buckwheat,Quinoa,Amaranth,Sesame',
};
const KIND = (n: string) => Object.keys(KINDS).find((k) => KINDS[k].split(',').includes(n)) ?? 'herb';
/** how many of each can stand in the room. After that the oldest one makes room. */
const PLENTY: Record<string, number> = { sunflower: 3, poppy: 3, gold: 4, pink: 4, blue: 4, pumpkin: 4, carrot: 5, cabbage: 5, grain: 5, herb: 6 }, DRAWERS = 42, FALLS = 12;
/** The three walls with cabinets: lower left corner of a front, direction to the right, length, number of pictures side by side. */
const WALLS = [[v3(-66, -3.4, -8.9), v3(1, 0, 0), 26], [v3(-40, -3.4, 16.9), v3(-1, 0, 0), 26], [v3(-64.9, -3.4, 16.9), v3(0, 0, -1), 25.8]].map(([o, u, w]) => ({ o: o as V3, u: u as V3, n: cross(u as V3, UP), w: w as number, k: 4 }));
const POSTS = [[0, 1, 2, 3, 4].map((i) => 0.6 + i * 6.2), [0, 1, 2, 3, 4].map((i) => 25.4 - i * 6.2), [1, 2, 3].map((i) => 26.9 - i * 7)];

export function seedThings(): ThingDef[] {
  const o: ThingDef[] = [], far = v3(-53, 2, 4);
  for (let i = 0; i < DRAWERS; i++) o.push({ id: 'drawer' + i, p: far.clone(), shape: { h: v3(0.2, 0.16, 0.2) }, solid: false, visible: false, model: 'drawer', glow: 0 });
  for (let i = 0; i < FALLS; i++) o.push({ id: 'seedfall' + i, p: far.clone(), shape: { r: 0.01 }, solid: false, visible: false, model: 'seedfall', glow: 0 });
  for (const k in PLENTY) for (let i = 0; i < PLENTY[k]; i++) o.push({ id: `grow-${k}${i}`, p: far.clone(), shape: { r: 0.7 }, solid: false, visible: false, model: 'grow-' + k, glow: 0 });
  return o;
}

interface Drawer { t: Thing; key: string; home: V3; n: V3; q: Quat; /** how far out, and where it is going */ x: number; v: number; to: number; age: number; kind: string; fed: boolean; own: boolean }
interface Fall { t: Thing; p: V3; v: V3; land: V3; rest: number; kind: string }
interface Plant { t: Thing; age: number; size: number; yaw: number; lean: V3; born: number }

/** The seed library: a shot opens the drawer it hits. Seeds fall out, and what stands on the label grows out of the floor. */
export class Seeds {
  /** drawers opened so far */
  opened = 0; private last: Ev | null = null; private n = 0; private shown = true; private drawers: Drawer[]; private falls: Fall[]; private plants: Plant[]; private rng = new Rng(77);
  constructor(private w: World) {
    const f = (s: string) => w.things.filter((t) => t.id.startsWith(s));
    this.drawers = f('drawer').map((t) => ({ t, key: '', home: v3(), n: v3(), q: new Quat(), x: 0, v: 0, to: 0, age: -1, kind: 'herb', fed: true, own: false }));
    this.falls = f('seedfall').map((t) => ({ t, p: t.p, v: v3(), land: v3(), rest: 0, kind: 'herb' })); this.plants = f('grow-').map((t) => ({ t, age: 0, size: 1, yaw: 0, lean: v3(), born: -1 }));
  }
  /** What the label of the drawer at this point of a cabinet says, and its middle. Null where no whole drawer is. */
  static at(p: V3, du = 0, dv = 0) {
    for (let i = 0; i < WALLS.length; i++) {
      const W = WALLS[i], d = p.clone().sub(W.o); if (Math.abs(d.dot(W.n)) > 0.3) continue; const pic = W.w / W.k, x = d.dot(W.u) + du * CW, y = d.y + dv * CH, m = Math.floor(x / pic), c = Math.floor((x - m * pic) / CW), r = Math.floor(y / CH);
      if (x < 0 || x > W.w || y < 0 || (r + 1) * CH > 8 || (c + 1) * CW > pic) continue; const cx = m * pic + (c + 0.5) * CW; if (POSTS[i].some((q) => Math.abs(q - cx) < 0.38)) continue;
      return { key: `${i} ${m} ${c} ${r}`, name: NAMES[(9 - (r % 10)) * 8 + (c % 8)], p: W.o.clone().addS(W.u, cx).addS(UP, (r + 0.5) * CH).addS(W.n, 0.004), n: W.n, q: Quat.basis(W.u, UP, W.n) };
    } return null;
  }
  /** Opens the drawer at a point of the wall. Its neighbors only jump out a little. */
  private pull(p: V3, du = 0, dv = 0, jolt = false) {
    const a = Seeds.at(p, du, dv); if (!a || this.drawers.some((d) => d.key === a.key && (jolt || (d.own && d.to > 0)))) return;
    const d = this.drawers.find((d) => d.key === a.key) ?? this.drawers.find((d) => d.age < 0) ?? this.drawers.reduce((m, x) => (x.age > m.age ? x : m)); const fresh = d.key !== a.key;
    if (jolt) { Object.assign(d, { key: a.key, home: a.p, n: a.n, q: a.q, to: this.rng.range(0.05, 0.16), age: 0, x: 0, v: 1, fed: true, own: false }); d.t.visible = true; return; }
    Object.assign(d, { key: a.key, home: a.p, n: a.n, q: a.q, to: 0.3 + this.rng.range(-0.05, 0.06), age: 0, kind: KIND(a.name) }); if (fresh) { d.x = 0; d.v = 0; } const first = !d.own; if (first) { d.fed = false; d.own = true; } d.v += 2.4; d.t.visible = true; this.w.use('latch', a.p);
    for (const u of [-1, 1]) if (this.rng.next() < 0.7) this.pull(p, du + u, dv, true); if (this.rng.next() < 0.5) this.pull(p, du, dv - 1, true);
    if (first) { this.opened++; const gift = this.opened === 5 ? 'shield' : this.opened === 12 ? 'hound' : this.opened === 20 ? 'energy' : null; if (gift) this.w.drop(gift, a.p.clone().addS(a.n, 1.2), false); }
  }
  /** A shot hit a drawer that is open, or a plant. */
  shot(t: Thing) {
    const d = this.drawers.find((x) => x.t === t); if (d) { if (d.age > 0.35) { d.to = 0; d.v -= 1.5; this.w.use('latch', t.p); } return true; }
    const g = this.plants.find((x) => x.t === t); if (!g) return false; t.visible = false; g.born = -1; this.w.fx('shatter', t.p.clone().addS(UP, 0.5), { size: 0.5 }); this.w.ev.push({ t: 'break', what: 'plant', p: t.p.clone(), size: 0.8 }); return true;
  }
  step(dt: number) {
    const w = this.w, E = w.ev;
    if (w.zone === LIBRARY && E.length) for (let i = this.last ? E.lastIndexOf(this.last) + 1 : 0, n = E.length; i < n; i++) { const e = E[i]; if (e.t !== 'impact' || e.on !== 'wall') continue; this.pull(e.p); if (e.kind === 'hound') for (const [u, v] of [[1, 0], [-1, 1], [0, -2], [2, 1], [-2, -1]]) this.pull(e.p, u, v); }
    this.last = E.length ? E[E.length - 1] : null; if (!this.opened) return; this.n++; const ship = w.player.p;
    const show = w.zone === LIBRARY || w.door('seeds').open > 0.01; if (show !== this.shown) { this.shown = show; for (const d of this.drawers) if (d.age >= 0) d.t.visible = show; for (const g of this.plants) if (g.born >= 0) g.t.visible = show; } // nobody can see them from outside
    if (!show) return;
    for (const d of this.drawers) if (d.age >= 0) {
      d.age += dt; d.v += ((d.to - d.x) * 260 - d.v * 15) * dt; d.x += d.v * dt; if (d.x < 0) { d.x = 0; d.v *= -0.25; } if (d.x > 0.36) { d.x = 0.36; d.v *= -0.3; }
      d.t.p.copy(d.home).addS(d.n, d.x); d.t.q.copy(d.q).mul(Quat.axis(1, 0, 0, d.x * 0.22)); if (d.to === 0 && d.x < 0.002 && Math.abs(d.v) < 0.05) { d.t.visible = false; d.age = -1; d.key = ''; d.own = false; }
      if (!d.fed && d.x > 0.24) { d.fed = true; this.pour(d); }
    }
    for (const f of this.falls) if (f.t.visible) {
      if (f.p.y > f.land.y) { f.v.y -= 9.8 * dt; f.p.addS(f.v, dt); f.t.scale = Math.min(1.5, f.t.scale + dt); if (f.p.y <= f.land.y) { f.p.copy(f.land); f.rest = 0; } }
      else if ((f.rest += dt) > 0.7) { f.t.scale -= dt * 1.1; if (f.t.scale < 0.1) f.t.visible = false; if (f.kind) { this.sprout(f.kind, f.land); f.kind = ''; } }
    }
    for (const g of this.plants) if (g.born >= 0) {
      g.age += dt; const s = clamp(g.age / 2.2, 0, 1), e = s < 1 ? 1 - (1 - s) ** 3 * Math.cos(s * 7) : 1; g.t.scale = g.size * Math.max(0.03, e); // plants lean away from the ship
      const d = g.t.p.clone().sub(ship); d.y = 0; const l = d.len(), push = clamp(1 - l / 3.4, 0, 1) * (Math.abs(ship.y - g.t.p.y) < 4 ? 0.7 : 0); g.lean.x += ((d.x / (l || 1)) * push - g.lean.x) * Math.min(1, dt * 5); g.lean.z += ((d.z / (l || 1)) * push - g.lean.z) * Math.min(1, dt * 5);
      const sway = Math.sin(w.time * 1.3 + g.yaw * 5) * 0.025; g.t.q.copy(Quat.axis(0, 0, 1, -g.lean.x + sway)).mul(Quat.axis(1, 0, 0, g.lean.z)).mul(Quat.axis(0, 1, 0, g.yaw));
    }
  }
  private pour(d: Drawer) {
    const r = this.rng, from = d.home.clone().addS(d.n, 0.36).addS(UP, -0.1), side = cross(UP, d.n), f = this.falls.find((x) => !x.t.visible); let land = v3(); if (!f) return;
    for (let i = 0; i < 12; i++) { land = from.clone().addS(d.n, r.range(0.6, 4.2)).addS(side, r.range(-1.4, 1.4)); land.y = -3.99; if (!this.plants.some((g) => g.born >= 0 && g.t.p.dist(land) < 1.25)) break; }
    const T = Math.sqrt((2 * (from.y - land.y)) / 9.8); f.p = f.t.p; f.p.copy(from); f.v = v3((land.x - from.x) / T, 0, (land.z - from.z) / T); f.land = land; f.kind = d.kind; f.rest = 0; f.t.scale = 0.35; f.t.q = Quat.axis(0, 1, 0, r.range(0, TAU)); f.t.visible = true;
  }
  private sprout(kind: string, p: V3) {
    const own = this.plants.filter((g) => g.t.model === 'grow-' + kind), g = own.find((g) => g.born < 0) ?? own.reduce((m, x) => (x.born < m.born ? x : m)), r = this.rng;
    g.t.p.copy(p); g.t.p.y = -4; g.age = 0; g.born = this.n; g.size = r.range(1.6, 2.2); g.yaw = r.range(0, TAU); g.t.scale = 0.03; g.t.visible = true; this.w.use('leaves', p); this.w.fx('dust', p, { size: 0.4 });
  }
}
