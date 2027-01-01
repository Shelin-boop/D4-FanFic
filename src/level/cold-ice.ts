import { Quat, V3, v3 } from '../core/math';
import type { Prop } from '../sim/props';
import type { Shot, Thing, World } from '../sim/world';
import { sizeOf } from './props';
import type { PickupKind, PropDef, ThingDef } from './types';

/**
 * Pieces of the hotel that the cold has caught: blocks of clear ice with something inside. Shots crack a block, then it bursts
 * and sets free what it holds. None of them is needed to finish the chapter. After loading a game they are whole again.
 */
interface In { m: string; /** place of the middle of its floor area inside the block, y above the floor */ x?: number; y: number; z?: number; yaw?: number; q?: Quat; s: number; /** kg, where the size would make it too heavy to push */ kg?: number }
export interface Frozen { x: number; z: number; /** somewhere above the floor at this place */ y: number; yaw: number; /** width, height, depth */ w: number; h: number; d: number; loot?: PickupKind; in: In[]; /** the one that holds a machine */ bellhop?: boolean }

const rz = (a: number) => Quat.axis(0, 0, 1, a), ry = (a: number) => Quat.axis(0, 1, 0, a);
export const FROZEN: Frozen[] = [
  // rail hall
  { x: -8, z: -26.5, y: -5, yaw: 0.5, w: 4, h: 3.5, d: 6.4, in: [{ m: 'pianoGrand', y: 0.45, s: 1.35 }] },
  { x: 8.5, z: 7, y: -5, yaw: -0.35, w: 3.5, h: 3.1, d: 2.8, in: [{ m: 'trunk', y: 0.35, s: 1.9 }, { m: 'case1', x: -0.3, y: 1.55, yaw: 0.35, s: 1.5 }, { m: 'case3', x: 0.75, y: 1.6, z: 0.1, q: ry(-0.5).mul(rz(0.5)), s: 1.5 }] },
  { x: -7, z: 13.5, y: -5, yaw: 0.45, w: 2.7, h: 3.3, d: 2.6, in: [{ m: 'gramophone', y: 0.55, s: 2.4, kg: 40 }] },
  { x: 5.5, z: -7.5, y: -5, yaw: 0.2, w: 3.3, h: 3.2, d: 3.2, loot: 'ammo', in: [{ m: 'beachball', y: 0.5, s: 5.5, kg: 9 }] },
  { x: 2.5, z: -31, y: -5, yaw: 2.7, w: 3.5, h: 3, d: 3, bellhop: true, in: [] },
  { x: 10.5, z: -23, y: -5, yaw: -1.1, w: 2.7, h: 3.9, d: 2.5, loot: 'kite', in: [{ m: 'vending', y: 0.35, s: 1.6 }] },
  { x: -4.5, z: -2, y: -5, yaw: 1, w: 3.9, h: 3.1, d: 2.3, in: [{ m: 'fishLion', x: -0.7, y: 1.2, z: 0.1, yaw: 0.2, s: 4, kg: 8 }, { m: 'fishIdol', x: 0.85, y: 0.7, z: 0.3, yaw: 0.5, s: 3.6, kg: 6 }, { m: 'fishYellow', x: 0.55, y: 2, z: -0.25, yaw: -0.3, s: 3.4, kg: 6 }, { m: 'fishRegal', x: -0.5, y: 0.5, z: -0.4, yaw: -0.1, s: 3, kg: 6 }] },
  // ice works
  { x: 7.5, z: -96.3, y: -34, yaw: -0.3, w: 3.1, h: 2.9, d: 3.1, in: [{ m: 'duck', y: 0.55, s: 13, kg: 24 }, { m: 'swimring', y: 0.75, s: 2.4, kg: 8 }] },
  { x: -7.1, z: -92.8, y: -34, yaw: 0.5, w: 2.8, h: 3.1, d: 2.9, in: [{ m: 'armchair', y: 0.45, s: 2.1, kg: 50 }] },
  { x: 2.9, z: -68.2, y: -34, yaw: 0.2, w: 3.4, h: 3.3, d: 3.4, loot: 'hound', in: [{ m: 'roses', y: 0.45, s: 1.6, kg: 30 }] },
  { x: -12.5, z: -78, y: -34, yaw: 1.9, w: 2.3, h: 3.7, d: 2.3, loot: 'shield', in: [{ m: 'postbox', y: 0.5, s: 1.7, kg: 55 }] },
  // bell room, in front of the windows
  { x: 8.7, z: -143.7, y: -34, yaw: 2.35, w: 2.3, h: 3.5, d: 2, in: [{ m: 'sax', y: 0.6, q: rz(0.12), s: 3.2, kg: 20 }] },
  { x: -8.7, z: -143.7, y: -34, yaw: -2.35, w: 2.8, h: 3.3, d: 2.8, loot: 'kite', in: [{ m: 'globe', y: 0.45, s: 1.9, kg: 40 }] },
  { x: -8.7, z: -126.3, y: -34, yaw: -0.8, w: 2.4, h: 4, d: 2.1, in: [{ m: 'longcase', y: 0.45, s: 1.35, kg: 58 }] },
];
const HP = 84, FAR = v3(0, -60, 0), TINY = 0.01;

/** Level part: the blocks and what is in them. The places on the floor are corrected when the game starts. */
export function frozenDefs(): { things: ThingDef[]; props: PropDef[] } {
  const things: ThingDef[] = [], props: PropDef[] = [];
  FROZEN.forEach((f, i) => {
    const q = ry(f.yaw), c = v3(f.x, f.y, f.z);
    things.push({ id: 'frost' + i, p: c, q, shape: { h: v3(f.w / 2, f.h / 2, f.d / 2) }, solid: true, model: 'frost' + i, glow: 0.06, data: { frost: i } });
    things.push({ id: 'crack' + i, p: FAR, q, shape: { r: TINY }, solid: false, model: 'crack' + i, glow: 0.3, visible: false }, { id: 'rubble' + i, p: FAR, q, shape: { r: TINY }, solid: false, model: 'rubble', scale: (f.w + f.d) / 4, glow: 0.05, visible: false });
    if (f.bellhop) things.push({ id: 'frostbell', p: c, q: q.clone().mul(Quat.axis(0, 0, 1, 0.3)), shape: { r: 0.9 }, solid: false, model: 'bellhop', glow: 0.04 });
    f.in.forEach((g, k) => props.push({ m: g.m, id: `frost${i}_${k}`, p: c, q: q.clone().mul(g.q ?? ry(g.yaw ?? 0)), s: g.s, fixed: true }));
  });
  return { things, props };
}

interface Block { f: Frozen; i: number; t: Thing; crack: Thing; rubble: Thing; held: { p: Prop; hp: number }[]; hp: number; flash: number; floor: number }
export class IceBlocks {
  list: Block[] = []; private after: { t: number; f: () => void }[] = [];
  /** fall: lets a thing drop to the floor */
  constructor(private w: World, private fall: (t: Thing, floor: number) => void) {
    const down = v3(0, -1, 0);
    FROZEN.forEach((f, i) => {
      const t = w.thing('frost' + i), rot = (x: number, y: number, z: number) => t.q.rot(v3(x, y, z));
      // stands on the lowest point under its corners, so that no gap shows
      let floor = Infinity; for (const [x, z] of [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]]) { const o = rot((x * f.w) / 2.4, 0, (z * f.d) / 2.4).add(v3(f.x, f.y, f.z)); if (w.bvh.cast(o, down, 12)) floor = Math.min(floor, o.y - w.bvh.hitT); } if (floor === Infinity) floor = f.y - 4;
      const base = v3(f.x, floor - 0.06, f.z); t.p.copy(base).add(v3(0, f.h / 2, 0)); const crack = w.thing('crack' + i), rubble = w.thing('rubble' + i); rubble.p.copy(base).add(v3(0, 0.08, 0));
      const held = f.in.map((g, k) => { const p = w.props.get(`frost${i}_${k}`)!, { lo, hi } = sizeOf(g.m), s = g.s; if (g.kg) p.mass = g.kg;
        // the middle of its box goes to the place in the table
        const mid = p.q.rot(v3(((lo[0] + hi[0]) / 2) * s, ((lo[1] + hi[1]) / 2) * s, ((lo[2] + hi[2]) / 2) * s)), to = rot(g.x ?? 0, g.y + ((hi[1] - lo[1]) / 2) * s, g.z ?? 0).add(base);
        w.props.settle(p, to.sub(mid), p.q.clone()); const hp = p.hp; p.hp = 1e9; p.nextUse = Infinity; return { p, hp }; });
      if (f.bellhop) w.thing('frostbell').p.copy(t.p);
      this.list.push({ f, i, t, crack, rubble, held, hp: HP, flash: 0, floor });
    });
  }
  /** true: the shot has hit a block */
  hit(t: Thing, s: Shot) {
    const b = t.data.frost === undefined ? null : this.list[t.data.frost]; if (!b) return false; if (!s.mine || s.kind === 'flare' || !t.visible) return true;
    const w = this.w; b.hp -= s.dmg; b.flash = 1; w.fx('shatter', s.p, { size: 0.35 });
    if (b.hp <= 0) this.burst(b, s.d); else if (b.hp <= HP / 2 && !b.crack.visible) { b.crack.visible = true; b.crack.p.copy(t.p); w.use('ice.crack', t.p); w.fx('dust', t.p, { size: 1.2 }); }
    return true;
  }
  burst(b: Block, d: V3) {
    const w = this.w, { f, t } = b; t.visible = false; b.crack.visible = false; b.rubble.visible = true;
    for (const [x, y, z] of [[0, 0, 0], [0.3, 0.3, -0.3], [-0.3, -0.25, 0.3], [-0.25, 0.3, 0.25], [0.3, -0.25, -0.2]]) w.fx('shatter', t.q.rot(v3(x * f.w, y * f.h, z * f.d)).add(t.p), { size: x ? 1.3 : 2.2 });
    w.fx('dust', t.p, { size: 2.4 }); w.ev.push({ t: 'break', what: 'ice', p: t.p.clone(), size: 2.4 }); w.use('ice.break', t.p); if (t.p.dist(w.player.p) < 30) w.shake(0.22);
    for (const { p, hp } of b.held) { p.hp = hp; p.fixed = false; p.nextUse = 0; w.props.wake(p); p.v.set(d.x * 1.2, 0.4, d.z * 1.2); p.av.copy(w.rng.dir()).mul(p.mass > 60 ? 0.2 : 0.9); if (p.kind.use) this.after.push({ t: 0.7, f: () => w.props.use(p) }); }
    if (f.bellhop) { const m = w.thing('frostbell'); this.fall(m, b.floor + 0.55); this.after.push({ t: 0.75, f: () => { w.use('bell', m.p); w.fx('sparks', m.p, { size: 0.6 }); } }); }
    if (f.loot) w.drop(f.loot, v3(t.p.x, t.p.y + 0.6, t.p.z));
  }
  step(dt: number) {
    for (const b of this.list) if (b.flash > 0) { b.flash = Math.max(0, b.flash - dt * 2.2); b.t.glow = 0.06 + b.flash * 0.5; b.crack.glow = 0.3 + b.flash * 0.6; }
    for (let i = this.after.length - 1; i >= 0; i--) if ((this.after[i].t -= dt) <= 0) { const a = this.after.splice(i, 1)[0]; a.f(); }
  }
}
