import { Obb, V3, sub } from '../core/math';
import type { ChapterId, EnemyKind } from '../level/types';
import type { ShotKind } from './config';
import type { Enemy } from './enemy';
import type { World } from './world';

/**
 * The Employee of the Month: in six chapters one machine wears its own portrait frame. It is tougher than the others and has one trick,
 * and every trick has a remedy that is not simply more of the same weapon. Leaves many spare parts. No door waits for it alone.
 */
export type Trick = 'cases' | 'mends' | 'starch' | 'ice' | 'whistle' | 'boss';
/** In which group of the chapter it comes, which one of its kind, and the name on the brass plate. */
export const STARS: Partial<Record<ChapterId, { group: string; kind: EnemyKind; nth: number; trick: Trick; name: string }>> = {
  arrivals: { group: 'hall', kind: 'porter', nth: 0, trick: 'cases', name: 'Atlas' },
  orchard: { group: 'bell', kind: 'gardener', nth: 0, trick: 'mends', name: 'Evergreen' },
  laundry: { group: 'press', kind: 'porter', nth: 0, trick: 'starch', name: 'Starch' },
  cold: { group: 'store', kind: 'porter', nth: 1, trick: 'ice', name: 'Icebox' },
  baths: { group: 'second', kind: 'lifeguard', nth: 0, trick: 'whistle', name: 'Whistler' },
  switchboard: { group: 'east', kind: 'gardener', nth: 0, trick: 'boss', name: 'Foreman' },
};
export const STAR_PARTS = 14, TRICK_OF: Partial<Record<EnemyKind, Trick[]>> = { porter: ['cases', 'starch', 'ice'], gardener: ['mends', 'boss'], lifeguard: ['whistle'] };
/** What helps against it, for the instruments: weapon and a few words. */
const REMEDY: Record<Trick, { gun: string; why: string }> = { cases: { gun: 'cutter', why: 'cuts luggage open' }, mends: { gun: 'cutter', why: 'keep firing' }, starch: { gun: 'hound', why: 'softens starch' }, ice: { gun: 'flare', why: 'thaws the ice' }, whistle: { gun: 'hound', why: 'stops the whistle' }, boss: { gun: 'gauss', why: 'get this one first' } };
const CALL = 2.6, REACH = 34;

export class Star {
  /** ice that is left, 0 to 1; the starch holds; how often it may still mend itself, as a part of its health */ ice = 0; stiff = false; private mends = 2.2; /** mending right now */ well = 0;
  /** seconds of the whistle that are left, 0: silent */ call = 0; private callT = 5; private rest = 0; private seen = false; private clankT = 0;
  constructor(private w: World, readonly e: Enemy, readonly trick: Trick, readonly name: string) {
    e.max = e.hp = e.max * (trick === 'ice' || trick === 'starch' ? 1.4 : trick === 'boss' ? 1.9 : 1.7);
    if (trick === 'cases') { const c = e.cases[0]; for (let i = 1; i < 3; i++) e.cases.push({ box: new Obb(c.box.c.clone(), c.box.h.clone()), hp: c.hp, max: c.max, off: c.off.clone(), a: (i / 3) * Math.PI * 2 }); }
    if (trick === 'ice' || trick === 'starch') e.cases.length = 0;
    if (trick === 'ice') this.ice = 1; if (trick === 'starch') this.stiff = true;
  }
  /** what is best against it right now */
  get remedy() { return (this.trick === 'ice' && !this.ice) || (this.trick === 'starch' && !this.stiff) || (this.trick === 'cases' && !this.e.cases.some((c) => c.hp > 0)) || (this.trick === 'whistle' && !this.call) ? null : REMEDY[this.trick]; }
  get rings() { return this.trick === 'cases'; }

  /** What is left of a hit. */
  hit(d: number, from: V3, kind?: ShotKind) {
    const w = this.w, e = this.e; this.rest = 0; this.well = 0;
    if (this.ice > 0) { this.melt((d / (110 * w.diff.hp)) * (e.burn > 0 ? 3 : 1)); return this.ice > 0 ? d * 0.12 : d; }
    if (this.stiff) {
      const front = sub(from, e.p).norm().dot(e.q.fwd()), blast = kind === 'hound' || kind === 'kite' || kind === 'spark' || kind === undefined || e.burn > 0;
      if (blast || e.blind > 0) { if (e.hp - d < e.max * 0.55) { this.stiff = false; w.ev.push({ t: 'star', p: e.p.clone(), how: 'soft', name: this.name }); e.stagger(2, 'heavy'); } return d; }
      if (front > 0.25) { if (this.clankT <= 0) { this.clankT = 0.12; w.ev.push({ t: 'star', p: e.p.clone().addS(e.q.fwd(), e.def.r), how: 'clank', name: this.name }); } return d * 0.1; } return d * 1.3;
    }
    return d;
  }
  /** A flare has hit it. */
  /** Champagne on a starched shirt: nothing stays stiff. */
  wet(k: number) { if (!this.stiff || k < 0.5) return; this.stiff = false; this.w.ev.push({ t: 'star', p: this.e.p.clone(), how: 'soft', name: this.name }); this.e.stagger(2, 'heavy'); }
  flare() { if (this.ice > 0) this.melt(0.55); }
  private melt(k: number) {
    const was = this.ice; this.ice = Math.max(0, this.ice - k); const e = this.e;
    if (this.ice <= 0) { this.w.ev.push({ t: 'star', p: e.p.clone(), how: 'thaw', name: this.name }); e.stagger(2.5, 'heavy'); } else if (Math.floor(was * 4) !== Math.floor(this.ice * 4)) this.w.ev.push({ t: 'star', p: e.p.clone(), how: 'crack', name: this.name });
  }
  /** Out of breath: a whistle stops. */
  broken() { if (this.call > 0) { this.call = 0; this.callT = 12; } }

  step(dt: number) {
    const w = this.w, e = this.e; this.rest += dt; this.clankT -= dt;
    if (!this.seen && e.onDuty && w.player.alive && e.p.dist(w.player.p) < 70 && w.player.q.fwd().dot(sub(e.p, w.player.p).norm()) > 0.5 && w.bvh.clear(w.player.p, e.p)) { this.seen = true; w.ev.push({ t: 'star', p: e.p.clone(), how: 'seen', name: this.name }); this.hint = 'star.' + w.chapter.id; this.hintT = 15; }
    if (this.hint) { w.learn(this.hint); if (w.campaign.facts['first.' + this.hint] || (this.hintT -= dt) <= 0) this.hint = null; }
    if (this.ice > 0 && e.burn > 0) this.melt(dt * 0.25);
    if (this.trick === 'mends') { const on = this.rest > 1.3 && e.burn <= 0 && e.blind <= 0 && this.mends > 0 && e.hp < e.max; this.well = on ? 1 : 0; if (on) { const k = Math.min(e.max - e.hp, e.max * 0.13 * dt); e.hp += k; this.mends -= k / e.max; } }
    if (this.trick === 'whistle' && e.mode === 'fight') {
      if (this.call > 0) { this.call -= dt; e.fireT = Math.max(e.fireT, 1.2); e.token = false; if (this.call <= 0) { this.call = 0; this.callT = 17; this.bells(); } }
      else if ((this.callT -= dt) <= 0 && e.sees && e.blind <= 0 && e.warnT <= 0 && !(e as { line?: unknown }).line) { if (this.mates() > 3) { this.callT = 5; return; } this.call = CALL; w.ev.push({ t: 'star', p: e.p.clone(), how: 'whistle', name: this.name }); }
    }
  }
  private mates() { let n = 0; for (const x of this.w.enemies) if (x.hp > 0 && x.kind === 'bellhop') n++; return n; }
  /** Three Bellhops come around the corner, out of sight if there is such a place. */
  private bells() {
    const w = this.w, nav = w.nav, p = w.player.p, c: number[] = []; nav.around(this.e.p, 26, (i, d2) => { if (d2 > 30 && nav.clear[i] >= 1.6 && nav.p[i].dist(p) > 16) c.push(i); }); if (!c.length) return;
    for (let n = 0; n < 3; n++) { let best = c[w.rng.int(c.length)]; for (let k = 0; k < 8 && w.bvh.clear(nav.p[best], p); k++) best = c[w.rng.int(c.length)]; w.spawn('bellhop', nav.p[best], this.e.group + '.call', true); }
  }
  /** The hint waits until nobody else is talking, but not for long. */
  private hint: string | null = null; private hintT = 0;
  won() {
    const w = this.w, e = this.e; w.gain(STAR_PARTS, e.p); w.drop('kite', e.p); w.drop('shield', e.p); w.drop('hound', e.p); const s = w.stats as { stars?: number; star?: string }; s.stars = (s.stars ?? 0) + 1; s.star = this.name;
    w.campaign.facts['star.' + w.chapter.id] = 1; w.stars.done = true; w.ev.push({ t: 'star', p: e.p.clone(), how: 'won', name: this.name }); w.learn('star.got');
  }
}

export class Stars {
  /** beaten in this flight */ done = false;
  constructor(private w: World) {}
  get one() { return this.w.enemies.find((e) => e.star && e.hp > 0)?.star ?? null; }
  /** A group has just come: does the chosen one belong to it? */
  group(g: string, l: Enemy[]) { const s = STARS[this.w.chapter.id]; if (!s || s.group !== g || this.done || this.w.heat || this.one) return; const e = l.filter((x) => x.kind === s.kind)[s.nth]; if (e) this.promote(e, s.trick, s.name); }
  promote(e: Enemy, trick: Trick, name: string) { e.star = new Star(this.w, e, trick, name); return e.star; }
  /** While the supervisor is there, the machines around it are hard to hurt. */
  cover(e: Enemy) { const s = this.one; return s && s.trick === 'boss' && s.e !== e && s.e.blind <= 0 && e.p.dist(s.e.p) < REACH && e.mode !== 'idle' ? 0.45 : 1; }
}
