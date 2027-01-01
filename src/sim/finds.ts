import { Quat, v3 } from '../core/math';
import type { ChapterId } from '../level/types';
import { TAGS } from '../story/hotel';
import { TAG_PARTS, canTune, tunesOf } from './tuning';
import { Kept } from './kept';
import { UPGRADES, type Upgrade } from './upgrades';
import type { Thing, World } from './world';

/** Things to find in every chapter: luggage tags and the workshop. Made of ordinary things, so scripts and pilot do not need to know them. */
export class Finds {
  tags: { id: string; t: Thing; got: boolean; seen: boolean }[] = []; shop: Thing | null = null; private away = true; private t = 0; private called = false; private kept: Kept;
  constructor(private w: World, public chapter: ChapterId) {
    const L = w.level, places = L.tags ?? [], mine = TAGS.filter((t) => t.chapter === chapter), n = Math.min(places.length, mine.length);
    for (let i = 0; i < n; i++) { const id = mine[i].id, p = places[Math.floor((i * places.length) / n)], got = w.campaign.tags.includes(id); this.tags.push({ id, got, seen: false, t: w.addThing({ id: 'tag-' + id, p, shape: { r: 0.5 }, solid: false, model: 'tag', visible: !got }) }); }
    this.kept = new Kept(w, chapter);
    if (L.workshop) this.shop = w.addThing({ id: 'workshop', p: L.workshop.p, q: L.workshop.q, shape: { r: 0.4 }, solid: false, model: 'bench', glow: this.two ? 1 : 0.06 });
  }
  get used() { return !!this.w.campaign.facts['workshop.' + this.chapter]; }
  /** The choice of this floor, null once it is made. In a second story with the old ship only what is not built in yet. Tuning with spare parts goes on. */
  get two(): Upgrade[] | null { const l = this.used ? [] : UPGRADES[this.chapter].filter((u) => !this.w.has(u.id)); return l.length ? l : null; }
  /** Something at the bench can be paid right now. */
  get rich() { return tunesOf(this.w.campaign).some((t) => canTune(this.w.campaign, t.id) === 'ok'); }
  /** The choice in the workshop. */
  take(id: string) { const w = this.w, u = this.two?.find((x) => x.id === id); if (!u) return; w.campaign.facts['workshop.' + this.chapter] = 1; w.improve(u.id); if (this.shop) { w.fx('sparks', this.shop.p, { size: 1.4 }); w.use('workshop', this.shop.p); } }

  /** Call once per frame while playing. Returns true when the workshop has to open. */
  step(dt: number): boolean {
    this.t += dt; const w = this.w, p = w.player, reach = w.flight.radius + 1.3; if (!p.alive || w.drone) return false; this.kept.step(dt);
    if ((w.script as any).night?.chased) (w.stats as any).caught = 1; // for the stamp of chapter 7
    for (const x of this.tags) {
      if (x.got) continue; const d = x.t.p.dist(p.p); if (d > 60) continue; x.t.q = Quat.axis(0, 1, 0, this.t * 1.1 + x.t.p.x).mul(Quat.axis(0, 0, 1, Math.sin(this.t * 1.7 + x.t.p.z) * 0.12));
      if (d < 45 && !x.seen) x.seen = w.bvh.clear(p.p, x.t.p); if (d > reach) continue; x.got = true; x.t.visible = false; w.campaign.tags.push(x.id); w.ev.push({ t: 'tag', id: x.id, p: x.t.p.clone() }); w.gain(TAG_PARTS, x.t.p, ['tag']); w.fx('confetti', x.t.p, { size: 0.5 });
    }
    const s = this.shop; if (!s) return false; const on = this.two ? 1 : this.rich ? 0.7 : 0.06; s.glow = (s.glow ?? 1) + (on - (s.glow ?? 1)) * Math.min(1, dt * 3); if (on < 0.1) return false; const d = s.p.dist(p.p);
    if (d < 20 && !this.called && this.two && !w.talking && w.bvh.clear(p.p, s.p)) { this.called = true; w.say('common.workshop'); }
    if (d > 3.2) this.away = true; if (d < 1.5 && this.away) { this.away = false; p.v.mul(0.2); return true; } return false;
  }
  /** Shown on the map. */
  marks() { const l: { kind: 'tag' | 'shop'; p: ReturnType<typeof v3> }[] = []; for (const x of this.tags) if (x.seen && !x.got) l.push({ kind: 'tag', p: x.t.p }); if (this.shop && this.called) l.push({ kind: 'shop', p: this.shop.p }); return l; }
}
