import { V3, sub, v3 } from '../core/math';
import type { Shot } from './arms';
import { SHIPS } from './ships';
import type { World } from './world';

/** from: chapter in which the bottle lies at the start. full: s of shaking until it is full of pressure, burst: s until it goes off by itself. at: muzzle */
export const MAGNUM = { from: 4, start: 90, max: 160, box: 30, full: 0.9, burst: 3, at: v3(0.55, -0.62, -1.7) };

/**
 * A large bottle of champagne under the ship. Hold fire to shake it, let go, and the corks fly: three after a tap, a dozen after a good shake.
 * They bounce off the walls. The foam slows down and pushes back what is close. Strong against groups and around corners, weak from afar.
 */
export class Magnum {
  constructor(private w: World) {}
  get owned() { return !!this.w.campaign.facts.magnum; }
  /** on board of this ship */ get here() { return this.owned && SHIPS[this.w.ship].gauss; }

  /** At the start of a chapter: the corks are there, or the bottle itself lies in front of the ship. */
  begin() {
    const w = this.w, p = w.player; if (this.owned) { p.corks = Math.max(p.corks, MAGNUM.start); return; } if (w.chapter.no < MAGNUM.from || !SHIPS[w.ship].gauss || w.heat) return;
    // far enough away to be seen before it is collected, but on this side of the first door
    const f = p.q.fwd(), o = v3(); let d = 20; do o.copy(p.p).addS(f, d).addS(p.q.right(), 0.8); while ((d -= 1) > 4 && (!w.bvh.clear(p.p, o.clone().addS(f, 2)) || w.squad.doorBetween(p.p, o.clone().addS(f, 1.5)))); w.drop('magnum', o, false);
  }
  fill(n: number) { if (this.owned) { const p = this.w.player; p.corks = Math.min(MAGNUM.max, p.corks + n); } }
  found() { const w = this.w; w.campaign.facts.magnum = 1; this.fill(MAGNUM.start); w.select('magnum'); w.squad.soon(0.4, 'magnum'); }

  /** One step while the bottle is selected. True: now it goes off. */
  step(dt: number, fire: boolean) {
    const w = this.w, p = w.player; if (!this.here) { w.select('gauss'); return false; } if (p.cool > 0) { p.shake = p.shakeT = 0; return false; }
    if (!fire) return p.shakeT > 0;
    if (p.corks < 1) { w.ev.push({ t: 'empty', gun: 'magnum' }); w.select(p.ammo > 0 ? 'gauss' : 'cutter'); p.cool = 0.4; return false; }
    p.shakeT += dt; p.shake = Math.min(1, p.shakeT / (MAGNUM.full * (w.tuned('magnum') > 0 ? 0.5 : 1))); return p.shakeT >= MAGNUM.burst;
  }
  /** A cork has met a wall. */
  bounced(s: Shot) {
    const w = this.w, l = w.tuned('magnum'); if (l < 2) { s.speed *= 0.82; s.dmg *= 0.85; } if (l < 3) return;
    let b: V3 | null = null, far = 34; for (const e of w.enemies) { const d = e.p.dist(s.p); if (e.hp > 0 && d < far && w.bvh.clear(s.p, e.p)) { far = d; b = e.p.clone().addS(e.v, d / s.speed); } }
    if (b) s.d.copy(sub(b, s.p).norm());
  }
  pop(o: V3, dir: (o: V3) => V3) {
    const w = this.w, p = w.player, k = p.shake, d = dir(o), f = p.q.fwd(), n = Math.min(Math.ceil(p.corks), 3 + Math.round(k * 9)), x = p.q.right(), y = p.q.up(), turn = w.rng.range(0, 6.3); p.corks -= n; p.shake = p.shakeT = 0; p.cool = 0.26 + k * 0.3; p.recoil = 0.5 + k * 0.5;
    const st = w.stats as { bottles?: number }; st.bottles = (st.bottles ?? 0) + 1; w.stats.shots += n; w.campaign.used.magnum = (w.campaign.used.magnum ?? 0) + p.cool;
    for (let i = 0; i < n; i++) { const a = turn + i * 2.39996, r = Math.sqrt((i + 0.3) / n) * (0.05 + k * 0.06), s = w.fire('cork', o, d.clone().addS(x, Math.cos(a) * r).addS(y, Math.sin(a) * r).norm(), true); if (w.tuned('magnum') > 1) { s.bounce = 5; s.life *= 1.5; } else s.bounce = 3; s.speed *= w.rng.range(0.85, 1.1) * (1 + k * 0.2); s.speed += Math.max(0, p.v.dot(f)); s.dmg *= 1 + k * 0.25; }
    w.ev.push({ t: 'pop', p: o.clone(), d: d.clone(), power: k }); if (k > 0.3) { p.push.addS(f, -5 * k); w.shake(0.25 * k); }
    // foam: a short cone
    const R = 6 + k * 8; w.props.blast(p.p.clone().addS(f, 4.5), 3 + k, 6 + 10 * k);
    for (const e of w.enemies) if (e.hp > 0) { const t = sub(e.p, p.p), l = t.len() || 1; if (l - e.def.r > R || t.dot(f) < l * 0.84 || !w.bvh.clear(p.p, e.p)) continue; const z = 1 - Math.max(0, l - e.def.r) / R; e.foam = Math.max(e.foam, 1 + 3.5 * k); e.burn = 0; e.v.addS(f, (5 + 14 * k) * z * (1.6 / Math.max(1, e.def.r))); e.star?.wet(k); if (k > 0.65) e.stagger(0.9, 'heavy'); }
    if (k >= 1) w.squad.soon(0.3, 'magnum.pop', 1); if (((w.campaign.facts['magnum.pops'] = (w.campaign.facts['magnum.pops'] ?? 0) + 1)) === 25) w.squad.soon(8, 'magnum.hotel');
  }
}
