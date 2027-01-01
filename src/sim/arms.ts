import { V3, clamp, cross, raySphere, sub, v3 } from '../core/math';
import { GUNS, type Gun, KITE, SHOTS, ShotKind, pace } from './config';
import type { Enemy } from './enemy';
import { Kite, launchKite } from './kite';
import { MAGNUM, Magnum } from './magnum';
import { SHIPS } from './ships';
import type { Input, World } from './world';

export interface Shot {
  kind: ShotKind; p: V3; d: V3; speed: number; life: number; mine: boolean; dmg: number; target: Enemy | null; stuck: boolean; id: number; owner: Enemy | null; seen: boolean;
  /** shot out of the air */ dead?: boolean; /** bounces left */ bounce: number; /** machines and trunks a Breaker slug has already gone through */ through: object[] | null;
}

/** Everything that is fired: the ship's weapons, flying shots, hits and explosions. */
export class Arms {
  shots: Shot[] = []; /** the Kite the player has fired and steers right now */ kite: Kite | null = null; private id = 1; private a = v3(); private lures: Shot[] = [];
  /** the bottle of champagne */ magnum: Magnum;
  constructor(private w: World) { this.magnum = new Magnum(w); }

  /** The ship's weapons, once per step. */
  step(dt: number, i: Input) {
    const w = this.w, p = w.player, S = SHIPS[w.ship]; p.cool -= dt; p.cool2 -= dt; p.coolF -= dt;
    p.energy = Math.min(100, p.energy + 8.5 * dt);
    if (S.flares && p.flares < S.flares.max && (p.flareT += dt / S.flares.back) >= 1) { p.flareT = 0; p.flares++; }
    if (!S.gauss) p.gun = 'cutter';
    const f = p.q.fwd(), from = p.q.rot(w.camOff).add(p.p), used = w.campaign.used;
    const muzzle = (m: V3) => { const o = p.q.rot(m).add(p.p), d = sub(o, p.p), l = d.len(); return w.bvh.cast(p.p, d.mul(1 / (l || 1)), l) ? p.p.clone().addS(d, Math.max(0, w.bvh.hitT - 0.2)) : o; };
    if (p.gun === 'magnum') { const m = this.magnum; if (m.step(dt, i.fire)) m.pop(muzzle(MAGNUM.at), (o) => sub(from.clone().addS(f, this.aim(from, f)), o).norm()); } else if (i.fire && p.cool <= 0) {
      const g = GUNS[p.gun as 'cutter' | 'gauss'], fast = p.gun === 'cutter' && w.tuned('cutter') > 0 ? 1.15 : 1, gap = g.interval / fast, cost = (g.energy! * (w.has('heatsink') ? 0.5 : 1)) / fast, ok = p.gun === 'cutter' ? p.energy >= cost : p.ammo >= 1;
      if (!ok) { w.ev.push({ t: 'empty', gun: p.gun }); p.cool = 0.4; p.gun = p.gun === 'cutter' && p.ammo > 0 && S.gauss ? 'gauss' : 'cutter'; w.ev.push({ t: 'select', gun: p.gun }); } else {
        p.cool = Math.max(gap, p.cool + gap); used[p.gun] = (used[p.gun] ?? 0) + gap;
        const hit = from.clone().addS(f, this.aim(from, f)), shoot = (m: V3, kind: ShotKind) => { const o = muzzle(m); return this.fire(kind, o, sub(hit, o).norm(), true); };
        if (p.gun === 'cutter') {
          p.energy -= cost; for (const m of S.guns.cutter.slice(0, w.has('barrel3') ? 3 : 2)) { const s = shoot(m, 'cutter'); s.dmg *= S.cutter * (w.has('heatsink') ? 1.25 : 1) * (w.tuned('cutter') > 1 ? 1.2 : 1); w.stats.shots++; } p.recoil = 0.25;
        } else { p.ammo--; w.stats.gauss++; w.stats.shots++; p.side = -p.side; shoot(S.guns.gauss[p.side > 0 ? 0 : S.guns.gauss.length - 1], 'gauss'); p.recoil = 1; }
      }
    }
    if (i.alt) this.launch();
    if (i.fire2 && p.cool2 <= 0 && S.hounds) {
      if (p.hounds < 1) { w.ev.push({ t: 'empty', gun: 'hound' }); p.cool2 = 0.5; } else {
        p.hounds--; p.cool2 = GUNS.hound.interval * (w.tuned('hound') > 0 ? 0.5 : 1); w.stats.hounds++; w.stats.shots++; used.hound = (used.hound ?? 0) + GUNS.hound.interval * 2;
        const hit = from.clone().addS(f, this.aim(from, f)), r = p.q.right(), twin = w.has('twin');
        for (const x of twin ? [-1, 1] : [0]) { const t = S.guns.twin, o = muzzle(x ? v3(x * t.x, t.y, t.z) : S.guns.hound.clone()), s = this.fire('hound', o, sub(hit, o).norm().addS(r, x * 0.054).norm(), true); s.target = p.lock ?? this.marked(from, f); s.speed += Math.max(0, p.v.dot(f)); } p.recoil = 0.7;
      }
    }
  }
  /** Fires a Kite. The ship waits until it is gone. */
  private launch() {
    const w = this.w, p = w.player, S = SHIPS[w.ship]; if (p.cool2 > 0 || w.drone || !S.hounds) return; if (p.kites < 1) { w.ev.push({ t: 'empty', gun: 'kite' }); p.cool2 = 0.4; return; }
    p.kites--; p.cool2 = 0.6; p.recoil = 0.8; w.stats.shots++; w.stats.kites++; w.campaign.used.hound = (w.campaign.used.hound ?? 0) + 1; const f = p.q.fwd(), room = w.bvh.cast(p.p, f, 3.2) ? Math.max(0, w.bvh.hitT - 0.6) : 2.4; const l = w.tuned('kite'); this.kite = launchKite(w, p.p.clone().addS(f, room), p.q, { fuel: KITE.fuel * (l > 0 ? 1.5 : 1), speed: KITE.speed * (l > 0 ? 1.25 : 1) }); this.kite.more = l > 2 ? 1 : 0;
  }
  /** One step of the fired Kite. Fire lets it explode where it is. */
  fly(dt: number, i: Input) {
    const w = this.w, k = this.kite!; let end = k.step(dt, i); const go = !end && k.age > 0.35 && (i.fire || i.fire2 || i.alt); if (go && k.more > 0) { k.more--; k.age = 0; this.blast('kite', k.p.clone().addS(k.v, 0.12), true); w.shake(0.5); } else if (go) { end = { why: 'wall', p: k.p.clone() }; w.drone = null; }
    if (!end) w.props.around(k.p, 0.4, (x) => { if (end || x.soft || x.gone || x.box.sphere(k.p, 0.35, this.a) <= 0) return; if (x.mass < 25 && !x.fixed) w.props.hit(x, 20, k.q.fwd(), 10); else end = { why: 'wall', p: k.p.clone() }; });
    if (!end && w.player.alive) return; if (!end) { w.drone = null; end = { why: 'wall', p: k.p.clone() }; }
    if (w.drone === k) w.drone = null; // also when furniture was in the way
    this.kite = null; w.player.cool = w.player.cool2 = 0.35; this.blast('kite', end.p, true); if (end.thing) { const s = this.fire('kite', end.p, k.q.fwd(), true); this.shots.pop(); w.hitThing(end.thing, s); }
  }
  flare() { const w = this.w, p = w.player; if (!p.alive || p.coolF > 0) return; if (p.flares < 1) { w.ev.push({ t: 'empty', gun: 'flare' }); p.coolF = 0.35; return; } p.flares--; p.coolF = 0.35; const f = p.q.fwd(); this.fire('flare', p.p.clone().addS(f, 1).addS(p.q.up(), -0.5), f, true); }
  select(g: Gun) { const w = this.w, p = w.player; if (p.gun === g || (g === 'gauss' && !SHIPS[w.ship].gauss) || (g === 'magnum' && !this.magnum.here)) return; p.gun = g; p.shake = p.shakeT = 0; p.cool = Math.max(p.cool, 0.08); w.ev.push({ t: 'select', gun: g }); }

  fire(kind: ShotKind, p: V3, d: V3, mine: boolean, owner: Enemy | null = null): Shot {
    const w = this.w, def = SHOTS[kind], s: Shot = { kind, p: p.clone(), d: d.clone(), speed: def.speed * (mine ? 1 : w.diff.shotSpeed * pace(w.flight)), life: def.life, mine, dmg: def.dmg * (mine ? 1 : w.squad.damage), target: null, stuck: false, id: this.id++, owner, seen: false, bounce: mine && kind === 'cutter' && w.has('skipper') ? 2 : 0, through: null };
    this.shots.push(s); if (kind !== 'spark') w.ev.push({ t: 'fire', kind, p: p.clone(), d: d.clone(), mine });
    if (mine && kind !== 'flare' && kind !== 'spark') w.squad.noise(p, kind === 'cutter' ? 42 : 60);
    return s;
  }

  /** What the crosshair points at, seen from the camera position. */
  aim(from: V3, dir: V3, max = 260) {
    const w = this.w; let t = w.bvh.cast(from, dir, max) ? w.bvh.hitT : max;
    for (const e of w.enemies) if (e.hp > 0) t = Math.min(t, raySphere(from, dir, e.p, e.def.r, max));
    for (const k of w.things) if (k.visible) t = Math.min(t, k.ray(from, dir, t, 0, this.a));
    return Math.max(t, 6);
  }
  findLock() {
    const w = this.w, p = w.player, f = p.q.fwd(this.a); let best = 0.93; p.lock = null;
    for (const e of w.enemies) if (e.hp > 0) { const d = sub(e.p, p.p), l = d.len(), c = d.dot(f) / l; if (l < 130 && c > best && w.bvh.clear(p.p, e.p)) { best = c; p.lock = e; } }
  }

  /** A machine that a flare has marked, roughly ahead. Hounds find it without a lock, also around a corner. */
  private marked(from: V3, f: V3) { let best: Enemy | null = null, bd = 90; for (const e of this.w.enemies) if (e.hp > 0 && e.lit > 0) { const d = sub(e.p, from), l = d.len(); if (l < bd && d.dot(f) > l * 0.3) { bd = l; best = e; } } return best; }
  /** The closest flare around p. */
  private lure(p: V3, r: number) { let best: Shot | null = null; for (const f of this.lures) { const d = f.p.dist(p); if (d < r) { r = d; best = f; } } return best; }
  /** A shot of the player meets a machine. */
  private strike(e: Enemy, s: Shot) {
    const w = this.w; e.damage(s.dmg, w.player.p, true, s.kind); if (e.hp <= 0) return;
    if (s.kind === 'flare') e.mark(); else if (s.kind === 'hound') e.stagger(0.8, 'heavy'); else if (s.kind === 'cutter' && w.tuned('cutter') > 2) e.burn = 3;
  }
  /** A parcel or a key is hit in the air. A parcel blows up where it is, which its owner does not like. */
  private down(o: Shot) {
    const w = this.w; o.dead = true; w.ev.push({ t: 'shotdown', p: o.p.clone(), kind: o.kind }); if (o.kind !== 'parcel') return; w.learn('parcel');
    w.ev.push({ t: 'boom', p: o.p.clone(), size: 1.2, kind: 'shot' }); for (const e of w.enemies) if (e.hp > 0 && e.p.dist(o.p) - e.def.r < 7 && w.bvh.clear(o.p, e.p)) { e.damage(60, w.player.p, true); e.stagger(1, 'heavy'); }
  }

  /** Flying shots, once per step. */
  move(dt: number) {
    const w = this.w, pl = w.player, keep: Shot[] = [], list = this.shots; this.shots = []; this.lures = list.filter((s) => s.kind === 'flare' && s.mine && s.life > 8); const bend = w.tuned('flare') > 2;
    for (const s of list) {
      if (s.dead) continue; s.life -= dt;
      if (s.life <= 0) { if (s.kind === 'hound' || s.kind === 'parcel' || s.kind === 'spark') this.explode(s, s.p, v3(0, 1, 0)); continue; }
      if (s.stuck) { keep.push(s); continue; }
      const def = SHOTS[s.kind];
      if (def.accel) s.speed = Math.min(s.kind === 'hound' ? 92 : 34 * w.diff.shotSpeed, s.speed + def.accel * dt);
      if (s.kind === 'spark') { s.speed *= Math.exp(-2.4 * dt); s.d.y -= 0.5 * dt; s.d.norm(); }
      if (def.turn) {
        const tp = s.mine ? (s.target && s.target.hp > 0 ? s.target.p : null) : this.lure(s.p, 26)?.p ?? (pl.alive ? pl.p : null), turn = def.turn * (s.kind === 'hound' && w.tuned('hound') > 1 ? 2 : 1);
        if (tp && s.life < def.life - 0.12) { const u = sub(tp, s.p).norm(), c = clamp(u.dot(s.d), -1, 1), a = Math.acos(c); if (a > 1e-3) { const t = Math.min(1, (turn * dt) / a); s.d.lerp(u, t).norm(); } }
      } else if (bend && !s.mine && s.kind !== 'buoy') { const f = this.lure(s.p, 10); if (f) { const u = sub(f.p, s.p).norm(), a = Math.acos(clamp(u.dot(s.d), -1, 1)); if (a > 1e-3) s.d.lerp(u, Math.min(1, (4 * dt) / a)).norm(); } }
      const step = s.speed * dt;
      let t = step, hit: (() => void) | null = null, wall = false; const n = v3(-s.d.x, -s.d.y, -s.d.z), n2 = v3(), solid = () => { wall = true; hit = () => this.impact(s, 'wall', n); };
      if (w.bvh.cast(s.p, s.d, step)) { t = w.bvh.hitT; n.copy(w.bvh.hitN); solid(); }
      for (const d of w.doors) if (d.open < 0.97 && d.c.dist(s.p) < 9 + step) for (const b of d.boxes) { const q = b.ray(s.p, s.d, t, 0, n2); if (q < t) { t = q; n.copy(n2); solid(); } }
      const thing = (f: () => void) => { wall = false; hit = f; };
      for (const o of w.obstacles) if (o.c.dist(s.p) < 9 + step) for (const b of o.box) { const q = b.ray(s.p, s.d, t, 0, n2); if (q < t) { t = q; n.copy(n2); thing(() => this.impact(s, 'thing', n)); } }
      for (const c of w.crates) if (!c.dead && c.box.c.dist(s.p) < 4 + step) { const q = c.box.ray(s.p, s.d, t, def.r * 0.5, n2); if (q < t) { t = q; n.copy(n2); thing(() => { this.impact(s, 'thing', n); if (s.mine) w.hitCrate(c, s.dmg); }); } }
      for (const k of w.things) if (k.visible && (s.mine || k.solid) && k.p.dist(s.p) < k.reach + 1 + step) { const q = k.ray(s.p, s.d, t, def.r * 0.5, n2); if (q < t) { t = q; n.copy(n2); thing(() => { this.impact(s, 'thing', n); w.hitThing(k, s); }); } }
      { const f = w.props.ray(s.p, s.d, t, 0, n2, s.through); if (f) { t = f.t; n.copy(n2); thing(() => { this.impact(s, 'thing', n); if (s.kind !== 'flare') w.props.hit(f.p, s.mine ? s.dmg : s.dmg * 0.7, s.d, s.kind === 'gauss' ? 14 : s.kind === 'cutter' ? 3 : 5); if (f.p.broken || f.p.mass < 3) this.pierce(s, f.p, true); }); } }
      if (s.mine) {
        if (s.kind !== 'flare') for (const o of list) if (!o.mine && !o.dead && (o.kind === 'parcel' || o.kind === 'key') && o.life > 0) { const q = raySphere(s.p, s.d, o.p, s.kind === 'cutter' ? 1.3 : 0.9, t); if (q < t) { t = q; n.copy(s.d).mul(-1); thing(() => { this.impact(s, 'thing', n); this.down(o); }); } }
        for (const m of w.mirrors) { const q = raySphere(s.p, s.d, m.c, 1.75, t); if (q < t) { t = q; thing(() => { this.impact(s, 'mirror', n); if (s.kind !== 'flare') w.turnMirror(m); }); } }
        for (const e of w.enemies) if (e.hp > 0) {
          if (e.p.dist(s.p) > 8 + step) continue;
          for (const c of e.cases) if (c.hp > 0 && !s.through?.includes(c)) { const q = c.box.ray(s.p, s.d, t, def.r * 0.5, n2); if (q < t) { t = q; n.copy(n2); thing(() => { this.impact(s, 'case', n); w.stats.hits++; e.hitCase(c, s.dmg * (s.kind === 'gauss' ? 1.5 : s.kind === 'cutter' ? 2.5 : 1), s.kind); this.pierce(s, c); }); } }
          if (s.through?.includes(e)) continue;
          const q = raySphere(s.p, s.d, e.p, e.def.r + def.r, t); if (q < t) { t = q; n.copy(s.p).addS(s.d, q).sub(e.p).norm(); thing(() => { this.impact(s, 'machine', n); w.stats.hits++; this.strike(e, s); if (s.kind === 'gauss' && w.has('jumper')) this.jump(e, s.dmg); this.pierce(s, e); }); }
        }
      } else if (pl.alive && !w.drone) {
        const q = raySphere(s.p, s.d, pl.p, w.flight.radius * 0.92 + def.r, t); if (q < t) { t = q; thing(() => { this.impact(s, 'ship', n); if (pl.inv < 1) w.hurt(s.dmg, sub(s.p, pl.p).addS(s.d, -4)); }); }
      }
      s.p.addS(s.d, t);
      if (hit && wall && s.bounce > 0) { s.bounce--; s.d.addS(n, -2 * s.d.dot(n)).norm(); s.p.addS(n, 0.08); if (s.kind === 'cork') { s.speed *= 0.82; s.dmg *= 0.85; } w.ev.push({ t: 'bounce', p: s.p.clone(), n: n.clone(), kind: s.kind }); keep.push(s); continue; }
      if (hit) { const had = s.through?.length ?? 0; (hit as () => void)(); if (s.stuck || (s.through?.length ?? 0) > had) keep.push(s); } else keep.push(s);
    }
    this.shots = keep.filter((s) => !s.dead).concat(this.shots);
  }

  /** Breaker slugs fly on. */
  private pierce(s: Shot, o: object, soft = false) { if ((s.kind === 'gauss' || s.kind === 'cutter') && (soft || (s.kind === 'gauss' && this.w.has('breaker'))) && (s.through?.length ?? 0) < 4) (s.through ??= []).push(o); }
  /** The arc of the Jumper coil: to the two closest machines in sight. */
  private jump(from: Enemy, dmg: number) {
    const w = this.w, near = w.enemies.filter((e) => e !== from && e.hp > 0 && e.p.dist(from.p) - e.def.r < 12).sort((a, b) => a.p.dist(from.p) - b.p.dist(from.p)); let n = 0;
    for (const e of near) { if (n >= 2) break; if (!w.bvh.clear(from.p, e.p)) continue; n++; w.ev.push({ t: 'arc', a: from.p.clone(), b: e.p.clone() }); e.damage(dmg * 0.55, w.player.p, true, 'gauss'); }
  }

  private impact(s: Shot, on: 'wall' | 'machine' | 'case' | 'ship' | 'mirror' | 'thing', n: V3) {
    if (s.kind === 'flare' && on === 'wall') { s.stuck = true; s.p.addS(n, 0.15); return; }
    this.w.ev.push({ t: 'impact', kind: s.kind, p: s.p.clone(), n: n.clone(), on });
    if (SHOTS[s.kind].splash) this.explode(s, s.p, n);
  }
  private explode(s: Shot, p: V3, n: V3) {
    const w = this.w; this.blast(s.kind, p.clone().addS(n, 0.3), s.mine);
    if (s.kind === 'hound' && s.mine && w.has('firecracker')) for (let i = 0; i < 8; i++) { const z = 1 - ((i + 0.5) / 8) * 2, a = i * 2.39996 + s.id, r = Math.sqrt(1 - z * z), d = v3(r * Math.cos(a), z, r * Math.sin(a)).addS(n, 0.7).norm(), c = this.fire('spark', p.clone().addS(n, 0.4), d, true); c.life *= 0.7 + ((i * 7) % 5) * 0.12; }
  }
  /** An explosion of this kind at c. Scripts may use it too. */
  blast(kind: ShotKind, c: V3, mine: boolean) {
    const w = this.w, def = SHOTS[kind], r = kind === 'kite' && mine && w.tuned('kite') > 1 ? 13 : def.splash!, heavy = kind === 'hound' || kind === 'kite';
    if (kind !== 'gauss') w.ev.push({ t: 'boom', p: c, size: kind === 'kite' ? 2.4 : kind === 'hound' ? 1.5 : kind === 'spark' ? 0.45 : kind === 'buoy' ? 0.8 : 1.2, kind: 'shot' });
    w.props.blast(c, r, def.splashDmg! * 0.8);
    if (mine) {
      const foam = heavy && w.has('foamer'), stun = kind === 'kite' ? 2.4 : kind === 'hound' && w.tuned('hound') > 2 ? 1 : 0;
      for (const e of w.enemies) if (e.hp > 0) { const d = e.p.dist(c) - e.def.r; if (d < r && w.bvh.clear(c, e.p)) { if (foam) e.foam = 5; e.damage(def.splashDmg! * (1 - Math.max(0, d) / r), w.player.p, true, kind); if (stun && e.hp > 0) e.stagger(stun, 'heavy'); e.v.addS(sub(e.p, c).norm(), heavy ? 9 : 2.5); } }
      for (const k of w.crates) if (!k.dead && k.box.c.dist(c) < r + 1) w.hitCrate(k, def.splashDmg!);
    }
    const pd = w.player.p.dist(c) - 1.4;
    if (pd < r && w.player.alive && (!mine || heavy)) w.hurt(def.splashDmg! * (1 - Math.max(0, pd) / r) * (mine ? 0.35 : w.squad.damage), sub(c, w.player.p));
  }
}
void cross;
