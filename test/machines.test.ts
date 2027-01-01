import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Quat, type V3, sub, v3 } from '../src/core/math';
import { LevelBuilder } from '../src/level/builder';
import { ChapterScript, type Chapter } from '../src/level/chapter';
import { grayBox } from '../src/level/gray';
import { M } from '../src/level/materials';
import { Nav } from '../src/level/nav';
import type { ChapterId, EnemyKind, LevelDef, SpawnDef } from '../src/level/types';
import { subset } from '../src/level/world-geo';
import { Campaign } from '../src/sim/campaign';
import { DIFFS } from '../src/sim/config';
import { loadLevel, newWorld } from '../src/sim/create';
import { Finder } from '../src/sim/finder';
import { Bellhop, Lifeguard, Manager } from '../src/sim/foes';
import { BAG, KEEPERS, Keeper } from '../src/sim/keeper';
import { MAGNUM } from '../src/sim/magnum';
import { Pilot } from '../src/sim/pilot';
import { STARS, STAR_PARTS, type Trick } from '../src/sim/stars';
import { TUNES, canTune, levelOf, tune, tunesOf } from '../src/sim/tuning';
import { noInput, type World } from '../src/sim/world';

const DT = 1 / 120;
class Empty extends ChapterScript { left0 = 0; pasts: string[] = []; step() { /* nothing happens by itself */ } target() { return this.w.enemies.find((e) => e.hp > 0)?.p ?? null; } left() { this.left0++; } past(g: string) { this.pasts.push(g); } }
/** Two halls, 70 x 24 x 50 m and 50 x 24 x 50 m, with a door between them. */
function hall() {
  const build = (): LevelDef => {
    const b = new LevelBuilder(), z = (name: string, x: number) => ({ name, probe: v3(x, 0, 0), exposure: 1, gain: 1 });
    b.zone = 0; grayBox(b, v3(0, 0, 0), v3(35, 12, 25), M.concrete, { east: true }); b.zone = 1; grayBox(b, v3(61, 0, 0), v3(25, 12, 25), M.concrete, { west: true }); b.pack();
    return { name: 'Test', b, zones: [z('A', 0), z('B', 61)], sun: v3(0, -1, 0), sky: [0, 0, 0], paths: {}, start: { p: v3(-28, 0, 0), q: Quat.look(v3(1, 0, 0)) }, navSeeds: [v3(0, 0, 0), v3(61, 0, 0)], navPaths: [], doors: [{ id: 'gate', c: v3(35.5, 0, 0), q: Quat.look(v3(1, 0, 0)), hw: 5, hh: 5, mode: 'auto' }] };
  };
  const chapter: Chapter = { id: 'arrivals', no: 1, title: 'Test', place: 'Test', build, script: (w) => new Empty(w) }, level = build(), solid = subset(level.b, 1), nav = new Nav(level, solid.bvh, solid.zone);
  return { chapter, level, solid, nav };
}
const data = hall(), world = (diff = 1, c = new Campaign(), seed = 7) => newWorld(data, diff, seed, undefined, c);
const group = (w: World, l: [EnemyKind, number, number, number][], spec: Partial<SpawnDef> = {}) => l.map(([k, x, y, z]) => w.spawn(k, v3(x, y, z), 'g', !spec.guard, { kind: k, p: v3(x, y, z), ...spec }));
const run = (w: World, s: number, f?: (w: World) => boolean | void, input = noInput()) => { for (let i = 0; i < s * 120; i++) { w.step(DT, input); w.ev.length = 0; assert.ok(Number.isFinite(w.player.p.x)); for (const e of w.enemies) assert.ok(Number.isFinite(e.p.x) && Number.isFinite(e.q.x), 'broken position of ' + e.kind); if (f?.(w)) return i / 120; } return s; };
const fight = (w: World, limit = 240) => { const p = new Pilot(w, false, !!process.env.SHOW); let n = 0, slow = 0; while (w.alive() && w.time < limit) { const i = p.steer(DT), t = performance.now(); w.step(DT, i); if (performance.now() - t > 6) slow++; n++; w.ev.length = 0; } return { t: w.time, taken: w.stats.taken, deaths: w.stats.deaths, slow, n }; };
const FIVE: [EnemyKind, number, number, number][] = [['bellhop', 5, 0, -4], ['bellhop', 5, 2, -2], ['bellhop', 5, 0, 0], ['bellhop', 5, 2, 2], ['bellhop', 5, 0, 4]];

for (const [i, d] of DIFFS.entries()) test(`every machine can be beaten: ${d.name}`, () => {
  for (const [name, l] of Object.entries({ bellhops: FIVE, lifeguards: [['lifeguard', 25, 6, 10], ['lifeguard', 25, 6, -15]], manager: [['manager', 15, 0, 0]], mixed: [['porter', 10, 0, 5], ['lifeguard', 28, 5, 0], ...FIVE.slice(0, 3)] }) as [string, [EnemyKind, number, number, number][]][]) {
    const w = world(i); group(w, l); const r = fight(w); if (process.env.SHOW) console.log(d.name.padEnd(11), name.padEnd(11), `${r.t.toFixed(0)} s, damage taken ${r.taken.toFixed(0)}, ships lost ${r.deaths}`);
    assert.equal(w.alive(), 0, `${name} still there after ${r.t} s`); if (process.env.TIMES !== '0') assert.ok(r.slow < 4 + r.n * 0.002, `${r.slow} slow steps`);
  }
});

test('bellhops ring before every dive and take turns', () => {
  const w = world(1); group(w, FIVE); let dings = 0, most = 0, dives = 0; const was = new Map<object, string>(); w.player.max = w.player.shield = 1e6;
  for (let i = 0; i < 25 * 120; i++) { w.step(DT, noInput()); for (const e of w.ev) if (e.t === 'warn' && e.kind === 'bellhop') dings++; w.ev.length = 0; let n = 0; for (const e of w.enemies as Bellhop[]) { if (e.phaseD === 'dive') n++; if (e.phaseD === 'dive' && was.get(e) !== 'dive') { dives++; assert.equal(was.get(e), 'ding'); } was.set(e, e.phaseD); } most = Math.max(most, n); }
  assert.ok(dives >= 8, `${dives} dives`); assert.ok(Math.abs(dings - dives) <= 1); assert.equal(most, 1, 'one at a time on Regular');
});

test('the lifeguard warns, keeps its line still and stays away', () => {
  const w = world(1), [e] = group(w, [['lifeguard', 20, 5, 0]]) as Lifeguard[]; w.player.max = w.player.shield = 1e6; let warned = -9, locked = -9, shots = 0, far = 0, n = 0;
  for (let i = 0; i < 40 * 120; i++) { w.step(DT, noInput()); for (const x of w.ev) { if (x.t === 'warn') warned = w.time; if (x.t === 'lockon') locked = w.time; if (x.t === 'fire' && x.kind === 'buoy') { shots++; assert.ok(w.time - warned > 0.8, 'whistle first'); assert.ok(w.time - locked > 0.25, 'line stands still before the shot'); } } w.ev.length = 0; if (i > 1200) { n++; if (e.p.dist(w.player.p) > 26) far++; } }
  assert.ok(shots >= 4, `${shots} shots`); assert.ok(far / n > 0.8, `far away ${far / n}`);
});

test('the Night Manager protects itself against the favorite weapon and changes', () => {
  const c = new Campaign(); c.used = { cutter: 40, gauss: 10 }; const w = world(1, c), [e] = group(w, [['manager', 0, 0, 0]]) as Manager[]; assert.equal(e.ward, 'cutter');
  const hp = e.hp; e.damage(100, w.player.p, true, 'cutter'); assert.ok(hp - e.hp < 20); const h2 = e.hp; e.damage(100, w.player.p, true, 'gauss'); assert.ok(Math.abs(h2 - e.hp - 100) < 1);
  e.damage(e.max * 0.2, w.player.p, true, 'gauss'); assert.equal(e.ward, null); run(w, 2); assert.equal(e.ward, 'gauss');
});

test('the Night Manager leaves instead of dying', () => {
  const w = world(1), [e] = group(w, [['manager', 0, 0, 0]], { leaves: 0.4, exit: v3(70, 0, 0) }); e.damage(5000, w.player.p, true, 'cutter'); assert.ok(e.hp > 0); assert.equal(e.mode, 'leave');
  run(w, 14); assert.equal((w.script as Empty).left0, 1); assert.equal(w.alive(), 0); assert.equal(w.stats.kills.manager ?? 0, 0); assert.equal(w.dim[0].to, 1, 'light is on again');
});

test('guards only defend their door', () => {
  const w = world(2), g = group(w, [['porter', 28, 0, 6], ['gardener', 28, 0, -6]], { guard: 'gate' }); let shots = 0, seen = 0;
  run(w, 20, (x) => { for (const s of x.shots) if (!s.mine) shots++; if (g.some((e) => e.sees)) seen++; }); assert.equal(shots, 0, 'far from the door nobody fires'); assert.ok(seen > 600, 'but they see the ship'); assert.ok(g.every((e) => !e.hot));
  w.player.p.set(18, 0, 0); w.player.max = w.player.shield = 1e6; run(w, 8, (x) => { for (const s of x.shots) if (!s.mine) shots++; }); assert.ok(shots > 0, 'at the door they fire'); assert.ok(g.some((e) => e.hot));
  w.player.p.set(-30, 0, 0); run(w, 12); assert.ok(g.every((e) => !e.onDuty), 'calm again'); assert.deepEqual((w.script as Empty).pasts, ['g']);
  g[0].damage(5, w.player.p, true, 'gauss'); run(w, 1); assert.ok(g.every((e) => e.onDuty), 'shooting at one makes both angry');
});

test('patrols walk their round, stealth hides the ship outside the light', () => {
  const w = world(1), route = [v3(20, 0, -18), v3(20, 0, 18)], [e] = group(w, [['porter', 20, 0, -18]], { patrol: route }); w.stealth = true; e.forget(); w.player.p.set(-30, 0, -22); let a = 1e9, b = 1e9;
  run(w, 30, () => { a = Math.min(a, e.p.dist(route[0])); b = Math.min(b, e.p.dist(route[1])); }); assert.ok(a < 6 && b < 6, `${a.toFixed(1)} ${b.toFixed(1)}`); assert.ok(!e.sees);
});

test('ships differ, and the shield keeps its share', () => {
  const w = world(1), tern = w.flight.speed; w.player.shield = 50; w.setShip('drayhorse'); assert.equal(w.player.shield, 100); assert.ok(w.flight.speed < tern); w.setShip('darter'); assert.equal(w.player.shield, 25); assert.ok(w.flight.speed > tern); w.select('gauss'); assert.equal(w.player.gun, 'cutter');
  for (let i = 0; i < 4; i++) { w.flare(); run(w, 0.5); } assert.equal(w.player.flares, 0); run(w, 13); assert.equal(w.player.flares, 1);
});

test('improvements do what the workshop says', () => {
  const c = (...u: string[]) => { const x = new Campaign(); x.upgrades = u; return x; }, fire = { ...noInput(), fire: true };
  { const w = world(1, c('barrel3')); w.step(DT, fire); assert.equal(w.shots.length, 3); } { const w = world(1, c('twin')); w.step(DT, { ...noInput(), fire2: true }); assert.equal(w.shots.length, 2); assert.equal(w.player.hounds, 15); }
  { const w = world(1, c('skipper')); let n = 0; w.step(DT, fire); for (let i = 0; i < 240; i++) { w.step(DT, noInput()); for (const e of w.ev) if (e.t === 'bounce') n++; w.ev.length = 0; } assert.equal(n, 4, 'two pulses, two bounces each'); }
  const line = (w: World) => { const l = group(w, [['gardener', -10, 0, 0], ['gardener', -4, 0, 0]]); for (const e of l) e.step = () => { /* stands still */ }; w.player.gun = 'gauss'; w.player.p.set(-28, 0.55, 0); w.player.q.copy(Quat.look(sub(v3(-10, 0, 0), v3(-28, 0, 0)).norm())); w.step(DT, fire); run(w, 0.4); return l; };
  { const [a, b] = line(world(1)); assert.ok(a.hp < a.max && b.hp === b.max, 'normal slug stops'); } { const [a, b] = line(world(1, c('breaker'))); assert.ok(a.hp < a.max && b.hp < b.max, 'breaker goes through'); } { const [a, b] = line(world(1, c('jumper'))); assert.ok(a.hp < a.max && b.hp < b.max, 'jumper reaches the second one'); }
  { const w = world(1, c('foamer')), [e] = group(w, [['porter', -10, 0, 0]]); w.arms.blast('hound', v3(-10, 2, 0), true); assert.ok(e.foam > 4); } { const w = world(1, c('firecracker')); w.step(DT, { ...noInput(), fire2: true }); let most = 0; run(w, 4, () => { most = Math.max(most, w.shots.filter((s) => s.kind === 'spark').length); }); assert.equal(most, 8); }
  { const w = world(1, c('reserve')); w.hurt(500, v3(1, 0, 0)); assert.ok(w.player.alive); assert.equal(w.player.shield, 50); w.player.inv = 0; w.hurt(500, v3(1, 0, 0)); assert.ok(!w.player.alive); } { const w = world(1, c('plating')); w.hurt(10, v3(1, 0, 0)); assert.equal(w.player.shield, 92); }
  { const w = world(1, c('flash')), [e] = group(w, [['porter', -8, 0, 0]]); w.flare(); run(w, 1); assert.ok(e.blind > 0, 'blinded'); } { const w = world(1, c('tank')); assert.equal(w.flight.boostDrain, 13); }
});

test('a fired Kite is steered, explodes and gives the ship back', () => {
  const w = world(1), [e] = group(w, [['lifeguard', 10, 2, 0]]), p = w.player; e.step = () => { /* stands still */ }; p.kites = 2; w.step(DT, { ...noInput(), alt: true }); assert.ok(w.drone); assert.equal(p.kites, 1);
  const at = p.p.clone(), pilot = new Pilot(w); let n = 0; while (w.drone && n++ < 1500) { const i = pilot.steer(DT); w.step(DT, i); w.ev.length = 0; } assert.ok(!w.drone && !w.arms.kite); assert.ok(e.hp <= 0, 'one Kite is enough for a Lifeguard'); assert.ok(p.p.dist(at) < 2, 'the ship waits');
  for (let i = 0; i < 90; i++) w.step(DT, noInput()); w.step(DT, { ...noInput(), alt: true }); assert.equal(p.kites, 0); for (let i = 0; i < 60; i++) w.step(DT, noInput()); assert.ok(w.drone); w.step(DT, { ...noInput(), fire: true }); assert.ok(!w.drone, 'fire lets it explode');
  w.drop('kite', p.p, false); w.step(DT, noInput()); assert.equal(p.kites, 1);
});

test('a half beaten machine loses its hat, once', () => {
  for (const k of ['porter', 'head', 'gardener', 'bellhop', 'lifeguard', 'manager'] as EnemyKind[]) {
    const w = world(1), [e] = group(w, [[k, 10, 0, 0]]); e.damage(e.max * 0.4, w.player.p, true, 'gauss'); assert.equal(e.bare, false); e.damage(e.max * 0.2, w.player.p, true, 'hound'); e.damage(e.max * 0.1, w.player.p, true, 'cutter');
    if (k !== 'manager') assert.equal(e.bare, true); assert.equal(w.ev.filter((x) => x.t === 'hat').length, e.bare ? 1 : 0);
  }
});

const tunedC = (tuned: Record<string, number>, parts = 0) => Object.assign(new Campaign(), { tuned, parts });
const still = (l: { step: unknown }[]) => { for (const e of l) e.step = () => { /* stands still */ }; };
const face = (w: World, from: [number, number, number], at: [number, number, number]) => { w.player.p.set(...from); w.player.q.copy(Quat.look(sub(v3(...at), v3(...from)).norm())); };

test('every weapon has its moment', () => {
  const fire = { ...noInput(), fire: true };
  { // the Cutter cuts luggage open three times as fast as it would without straps, and the Porter stumbles
    const w = world(1), [e] = group(w, [['porter', -10, 0, 0]]); const c = e.cases[0], hp = c.hp; e.hitCase(c, 13 * 2.5, 'cutter'); assert.ok(hp - c.hp > 30); e.hitCase(c, 999, 'cutter'); assert.ok(e.blind > 1, 'stumbles'); assert.ok(e.by.has('cutter'));
  }
  { // a Hound breaks off an attack
    const w = world(1), [e] = group(w, [['gardener', -10, 0, 0]]); e.hp = e.max = 1000; still([e]); e.warnT = 0.3; face(w, [-28, 0, 0], [-10, 0, 0]); w.step(DT, { ...noInput(), fire2: true }); let caught = ''; for (let i = 0; i < 200; i++) { w.step(DT, noInput()); for (const x of w.ev) if (x.t === 'caught') caught ||= x.by; w.ev.length = 0; } assert.equal(caught, 'heavy'); assert.equal(e.warnT, 0);
  }
  { // a flare dazzles and marks, Hounds find marked machines without a lock
    const w = world(1), [e] = group(w, [['porter', -12, 0, 0]]); e.cases.length = 0; still([e]); face(w, [-28, 0, 0], [-12, 0.5, 0]); w.flare(); for (let i = 0; i < 60; i++) w.step(DT, noInput()); assert.ok(e.lit > 6 && e.blind > 0); const b = e.hp; e.damage(10, w.player.p, true, 'gauss'); assert.ok(Math.abs(b - e.hp - 12) < 0.01, 'every hit counts more');
    face(w, [-28, 0, 0], [-12, 0, 10]); w.player.lock = null; w.step(DT, { ...noInput(), fire2: true }); assert.equal(w.shots.find((s) => s.kind === 'hound')?.target, e);
  }
  { // parcels can be shot down, and go for flares
    const w = world(1), [e] = group(w, [['head', -10, 0, 0]]); still([e]); face(w, [-28, 0, 0], [-14, 0, 0]); const s = w.fire('parcel', v3(-15, 0, 0), v3(-1, 0, 0), false, e), hp = e.hp; w.step(DT, fire); for (let i = 0; i < 30; i++) w.step(DT, noInput()); assert.ok(s.dead); assert.ok(hp - e.hp >= 60, 'that hurts the one who sent it'); assert.ok(!w.shots.includes(s));
  }
  { const w = world(1), [e] = group(w, [['gardener', 0, 0, 0]]); e.by.add('gauss'); e.damage(5, w.player.p, true, 'hound'); e.damage(999, w.player.p, true, 'cutter'); const x = w.ev.find((q) => q.t === 'parts'); assert.ok(x?.t === 'parts' && x.n === 3 && w.campaign.parts === 3, 'one part, and one for each further weapon'); }
});

test('tuning is paid with parts and does what it says', () => {
  const c = tunedC({}, 80), w = world(1, c); assert.equal(canTune(c, 'hull'), 'ok'); assert.ok(w.tune('hull')); assert.equal(c.parts, 80 - TUNES[4].steps[0].cost); assert.equal(w.player.max, 120); assert.equal(w.player.shield, 120); assert.ok(w.tune('hull') && w.tune('hull')); assert.equal(w.player.max, 150); assert.equal(canTune(c, 'hull'), 'done'); assert.ok(!w.tune('hull')); assert.equal(canTune(c, 'cutter'), 'ok'); c.parts = 0; assert.equal(canTune(c, 'cutter'), 'poor'); assert.ok(!w.tune('cutter'));
  w.hurt(9, v3(1, 0, 0), true); assert.equal(w.player.shield, 150, 'walls no longer hurt'); w.hurt(110, v3(1, 0, 0)); run(w, 5); assert.equal(w.player.shield, 40); run(w, 7); assert.equal(w.player.shield, 75, 'repairs itself up to half');
  const shots = (k: Campaign) => { const x = world(1, k); for (let i = 0; i < 240; i++) x.step(DT, { ...noInput(), fire: true }); return x; }, a = shots(tunedC({})), b = shots(tunedC({ cutter: 2 })); assert.ok(b.stats.shots > a.stats.shots * 1.1, `${a.stats.shots} ${b.stats.shots}`); assert.ok(Math.abs(a.player.energy - b.player.energy) < 3, 'not more energy'); assert.ok(b.shots[0].dmg > a.shots[0].dmg * 1.19);
  { const x = world(1, tunedC({ cutter: 3 })), [e] = group(x, [['gardener', -14, 0, 0]]); e.burn = 3; const hp = e.hp; run(x, 3); assert.ok(hp - e.hp > 15, 'burns'); }
  { const x = world(1, tunedC({ thrust: 2 })); run(x, 0.1, undefined, { ...noInput(), fwd: 1, boost: true }); x.hurt(20, v3(1, 0, 0)); assert.equal(x.player.shield, 100); run(x, 1, undefined, { ...noInput(), fwd: 0, boost: false }); x.hurt(20, v3(1, 0, 0)); assert.equal(x.player.shield, 80); assert.equal(x.flight.boostFill, world(1).flight.boostFill * 2); }
  { const x = world(1, tunedC({ kite: 3 })); x.player.kites = 1; x.step(DT, { ...noInput(), alt: true }); assert.ok(x.arms.kite!.fuel > 17); run(x, 0.5); x.step(DT, { ...noInput(), fire: true }); assert.ok(x.drone, 'flies on after the first charge'); run(x, 0.5); x.step(DT, { ...noInput(), fire: true }); assert.ok(!x.drone); }
  { const x = world(1, tunedC({ flare: 3 })), [e] = group(x, [['porter', 20, 0, 0]]); still([e]); x.player.p.set(-28, 8, 0); const f = x.fire('flare', v3(-10, 6, 0), v3(0, 1, 0), true); f.stuck = true; const s = x.fire('bolt', v3(0, 0, 0), v3(-1, 0, 0), false, e); run(x, 0.5); assert.ok(s.d.y > 0.3, 'bends towards the flare'); }
});

test('saved games from before there were parts still load', () => {
  const old = JSON.parse(JSON.stringify(new Campaign())); delete old.parts; delete old.tuned; old.upgrades = ['skipper', 'magnet']; old.tags = ['a']; const c = Campaign.from(old); assert.equal(c.parts, 50); assert.deepEqual(c.tuned, {}); assert.deepEqual(c.upgrades, ['skipper', 'magnet']); assert.ok(world(1, c).has('magnet'));
  c.parts = 5; c.tuned.hound = 2; const d = Campaign.from(JSON.parse(JSON.stringify(c))); assert.equal(d.parts, 5); assert.equal(levelOf(d, 'hound'), 2); assert.equal(Campaign.from({ parts: NaN, tuned: null as any }).parts, 0);
});

test('machines help each other: one stands in front, one mends', () => {
  const play = (diff: number) => { const w = world(diff), l = group(w, [['porter', 4, 0, 0], ['porter', 8, 0, 8], ['gardener', 10, 0, -8]]), [a] = l; w.player.max = w.player.shield = 1e6; run(w, 2); a.repairs = 0; a.damage(a.hp - a.max * 0.28, w.player.p, true, 'gauss'); let cover = 0, mend = 0, between = 0, n = 0; const hp = a.hp;
    run(w, 9, () => { n++; if (l[1].cover === a) cover++; if (l[2].mending) mend++; const d = sub(w.player.p, a.p), k = sub(l[1].p, a.p), t = k.dot(d) / d.len2(); if (l[1].cover === a && t > 0 && t < 1 && sub(k, d.mul(t)).len() < 3) between++; }); return { cover: cover / n, mend: mend / n, between: between / n, gained: a.hp - hp, max: a.max }; };
  const g = play(0), r = play(1), v = play(2); if (process.env.SHOW) console.log(g, r, v); assert.equal(g.cover + g.mend, 0, 'nobody helps on Guest'); assert.ok(r.cover > 0.1 && r.between > 0.05, 'a Porter steps in front'); assert.ok(r.mend > 0.1 && r.gained > r.max * 0.1, 'a Gardener mends'); assert.ok(v.cover > 0.1 && v.mend > 0.1);
});

test('from VIP on several machines fire on one signal, after a warning', () => {
  const play = (diff: number) => { const w = world(diff), l = group(w, [['porter', 0, 0, -12], ['gardener', 2, 5, 0], ['porter', 0, 0, 12]]); for (const e of l) { e.hp = e.max = 1e6; } w.player.max = w.player.shield = 1e6; let calls = 0, good = 0, at = -9; const fired = new Set<object>();
    for (let i = 0; i < 40 * 120; i++) { w.step(DT, noInput()); for (const e of w.ev) if (e.t === 'warn' && e.move === 'volley') { if (calls && fired.size >= 2) good++; calls++; at = w.time; fired.clear(); } w.ev.length = 0; for (const s of w.shots) if (!s.mine && s.owner && w.time - at > 0.9 && w.time - at < 1.25) fired.add(s.owner); } return { calls, good }; };
  assert.equal(play(1).calls, 0); const v = play(2), n = play(3); if (process.env.SHOW) console.log(v, n); assert.ok(v.calls >= 2 && v.good >= 1, JSON.stringify(v)); assert.ok(n.calls >= 2 && n.good >= 1, JSON.stringify(n));
});

test('a Kite that flies into furniture gives the ship back', () => {
  const w = world(1); w.player.kites = 1; w.step(DT, { ...noInput(), alt: true }); const k = w.arms.kite!; assert.ok(w.drone); const around = w.props.around.bind(w.props); w.props.around = ((p: any, r: number, f: (x: any) => void) => { if (p === k.p) f({ soft: false, gone: false, mass: 400, fixed: true, box: { sphere: () => 0.1 } }); else around(p, r, f); }) as any;
  w.step(DT, noInput()); assert.equal(w.arms.kite, null); assert.equal(w.drone, null, 'the ship can be flown again'); const x = w.player.p.x; run(w, 1, undefined, { ...noInput(), fwd: 1 }); assert.ok(w.player.p.x > x + 2);
});

test('the Lost and Found collects, runs when it is seen, and gives everything back to whoever catches it', () => {
  { // collects what lies around, far from the ship
    const w = world(1), [e] = group(w, [['finder', 10, 0, 0]]) as Finder[]; w.player.alive = false; w.player.deadT = 99; w.drop('ammo', v3(16, 0, 4), false); w.drop('hound', v3(4, 0, -8), false); run(w, 14); assert.equal(e.loot.length, 3, 'two boxes and the Kite it always has'); assert.ok(!e.run); assert.equal(w.alive(), 0, 'nobody has to beat it');
  }
  { // seen: squeals, runs away, and is gone after a while
    const w = world(1), [e] = group(w, [['finder', -4, 0, 0]]) as Finder[]; run(w, 45); assert.ok(e.hp <= 0 && e.gone, 'found its way out'); assert.equal(w.stats.kills.finder ?? 0, 0); assert.equal(w.stats.taken, 0);
  }
  { // caught
    const w = world(1), [e] = group(w, [['finder', -4, 0, 0]]) as Finder[]; e.loot.push('hound', 'ammo'); e.damage(50, w.player.p, true, 'gauss'); assert.ok(e.run); assert.equal(e.mode, 'leave'); const some = w.pickups.length; assert.equal(some, 1, 'a hit shakes something out'); e.mark(); assert.ok(e.blind > 1, 'a flare slows it down'); e.damage(500, w.player.p, true, 'hound'); assert.ok(w.pickups.length >= 4); assert.ok(w.pickups.some((k) => k.kind === 'kite')); assert.ok(w.campaign.parts >= 12, String(w.campaign.parts)); assert.ok(!e.gone);
  }
});

test('every Employee of the Month has a trick and a remedy', () => {
  const star = (trick: Trick, kind: EnemyKind = 'porter', more: [EnemyKind, number, number, number][] = [], diff = 1) => { const w = world(diff), l = group(w, [[kind, 0, 0, -14], ...more]); const e = l[0]; e.q = Quat.look(sub(w.player.p, e.p).norm()); return { w, l, e, s: w.stars.promote(e, trick, 'Somebody') }; };
  { const { e, s } = star('cases'); assert.equal(e.cases.length, 3); assert.equal(s.remedy?.gun, 'cutter'); for (const c of e.cases) e.hitCase(c, 999, 'cutter'); assert.equal(s.remedy, null); }
  { // mends itself when nobody shoots, but not for ever, and not while it burns
    const { w, e } = star('mends', 'gardener'); w.player.alive = false; w.player.deadT = 99; e.damage(e.max * 0.5, w.player.p, true, 'cutter'); const low = e.hp; run(w, 1); assert.ok(e.hp <= low + 0.01); run(w, 4); assert.ok(e.hp > low * 1.3, 'mends'); e.burn = 3; e.damage(e.max * 0.4, w.player.p, true, 'cutter'); const h = e.hp; run(w, 2.5); assert.ok(e.hp <= h);
    for (let i = 0; i < 12 && e.hp > 0; i++) { e.damage(e.max * 0.45, w.player.p, true, 'cutter'); if (e.hp > 0) run(w, 6); } assert.ok(e.hp <= 0, 'ends some day'); }
  { // starch: the front stops shots, the back and blasts do not
    const { w, e, s } = star('starch'), d = (from: V3, kind: 'cutter' | 'hound') => { const h = e.hp; e.damage(20, from, true, kind); return h - e.hp; }, front = e.p.clone().addS(e.q.fwd(), 20), back = e.p.clone().addS(e.q.fwd(), -20); assert.equal(e.cases.length, 0);
    assert.ok(d(front, 'cutter') < 3); assert.ok(d(back, 'cutter') > 19); assert.ok(d(front, 'hound') > 19); assert.equal(s.remedy?.gun, 'hound'); for (let i = 0; i < 9 && s.stiff; i++) d(front, 'hound'); assert.ok(!s.stiff && e.hp > 0, 'the starch gives way before the Porter does'); assert.ok(d(front, 'cutter') > 19); assert.equal(s.remedy, null); void w; }
  { // ice: two flares, or a lot of fire
    const { w, e, s } = star('ice'); e.damage(20, w.player.p, true, 'cutter'); assert.ok(s.ice > 0.7 && e.hp > e.max - 4); e.mark(); e.mark(); assert.equal(s.ice, 0); assert.ok(e.blind > 1); const h = e.hp; e.damage(20, w.player.p, true, 'cutter'); assert.ok(e.hp < h - 19); }
  { // whistle: three Bellhops, unless somebody interrupts it
    const a = star('whistle', 'lifeguard'); let n = 0; a.e.onDuty = true; a.e.mode = 'fight'; a.w.player.inv = 99; for (let t = 0; t < 40 && !a.s.call; t += 0.1) { run(a.w, 0.1); a.w.player.shield = 100; n = t; } assert.ok(a.s.call > 0, 'whistles after ' + n); a.e.stagger(1, 'heavy'); assert.equal(a.s.call, 0); assert.equal(a.w.enemies.filter((e) => e.kind === 'bellhop').length, 0);
    for (let t = 0; t < 60 && !a.w.enemies.some((e) => e.kind === 'bellhop'); t += 0.1) { run(a.w, 0.1); a.w.player.shield = 100; } assert.equal(a.w.enemies.filter((e) => e.kind === 'bellhop').length, 3); }
  { // supervisor: the others are hard to hurt as long as it watches
    const { w, e, l } = star('boss', 'gardener', [['gardener', 6, 0, -14]]), o = l[1]; o.mode = 'fight'; const h = o.hp; o.damage(20, w.player.p, true, 'cutter'); assert.ok(Math.abs(h - o.hp - 9) < 0.01); e.stagger(3, 'heavy'); const k = o.hp; o.damage(4, w.player.p, true, 'cutter'); assert.ok(k - o.hp > 3.9); const parts = w.campaign.parts; e.damage(9999, w.player.p, true, 'gauss'); assert.ok(w.campaign.parts >= parts + STAR_PARTS); assert.equal((w.stats as any).stars, 1); assert.ok(w.pickups.length >= 3); }
});

test('the Employee of the Month of every chapter is in its group, and comes back until it is beaten', () => {
  for (const [id, s] of Object.entries(STARS) as [ChapterId, NonNullable<(typeof STARS)[ChapterId]>][]) {
    const w = newWorld(loadLevel(id), 1, 3); w.enemies.length = 0; w.stars.done = false; w.spawnGroup(s.group); const e = w.enemies.find((x) => x.star); assert.ok(e, id); assert.equal(e!.kind, s.kind); assert.equal(w.enemies.filter((x) => x.star).length, 1); w.spawnGroup(s.group); assert.equal(w.enemies.filter((x) => x.star).length, 1);
    w.enemies.length = 0; w.spawnGroup(s.group); const again = w.enemies.find((x) => x.star)!; assert.ok(again, id + ' again'); again.star!.ice = 0; again.star!.stiff = false; again.damage(99999, w.player.p, true, 'gauss'); w.enemies.length = 0; w.spawnGroup(s.group); assert.ok(!w.enemies.some((x) => x.star), id + ' beaten');
  }
});

test('the Housekeeper swallows shots from the front, and bursts when it has had enough', () => {
  const ready = (diff = 1, z = -18, more: [EnemyKind, number, number, number][] = []) => { const w = world(diff), l = group(w, [['keeper', 0, 0, z], ...more]), e = l[0] as Keeper; w.player.p.set(0, 0, 0); w.player.q.copy(Quat.look(v3(0, 0, -1))); w.player.v.set(0, 0, 0); for (const x of l) x.q = Quat.look(sub(w.player.p, x.p).norm()); (e as any).think = () => {}; e.mode = 'fight'; e.sees = true; e.known.copy(w.player.p); return { w, e, l }; };
  { // warning first, then it sucks: shots that would miss bend into the nozzle, and the ship is pulled
    const { w, e } = ready(); e.token = true; e.fireT = 0; let warn = 0, suck = 0; for (let i = 0; i < 240 && !suck; i++) { w.step(DT, noInput()); for (const x of w.ev) { if (x.t === 'warn') warn = w.time; if (x.t === 'keeper' && x.how === 'suck') suck = w.time; } w.ev.length = 0; } assert.ok(warn && suck - warn > 0.7, 'a warning of ' + (suck - warn));
    const hp = e.hp; for (let i = 0; i < 5; i++) w.fire('cutter', v3(i - 2, 1, -2), v3(0, 0.03, -1).norm(), true); run(w, 0.3); assert.equal(e.hp, hp); assert.ok(Math.abs(e.bag - (5 * 13) / BAG.size / w.diff.hp) < 0.02, 'bag ' + e.bag); run(w, 0.8); assert.ok(w.player.p.z < -0.8, 'pulled ' + w.player.p.z); assert.ok(w.player.v.len() < 21); }
  { // half full: blows it out again, and is empty
    const { w, e } = ready(); e.suck = 0.2; e.bag = 0.5; let n = 0; for (let i = 0; i < 300; i++) { w.step(DT, noInput()); for (const x of w.ev) if (x.t === 'fire' && !x.mine && x.kind === 'tip') n++; w.ev.length = 0; } assert.ok(n >= 3 && n <= 8, n + ' coins'); assert.equal(e.bag, 0); }
  { // full: gone, and whoever is next to it is hurt
    const { w, e, l } = ready(1, -18, [['gardener', 5, 0, -18]]), o = l[1]; (o as any).think = () => {}; const h = o.hp; e.suck = 3; for (const x of [-1, 1]) w.fire('hound', v3(x, 0, -6), v3(0, 0, -1), true); w.fire('flare', v3(0, 0, -5), v3(0, 0, -1), true); run(w, 1.2); assert.ok(e.hp <= 0, 'bursts'); assert.ok(o.hp < h - 50 || o.hp <= 0); assert.ok(w.campaign.parts >= 2); }
  { // from behind it swallows nothing and is soft
    const { w, e } = ready(); e.suck = 3; const h = e.hp; w.fire('cutter', v3(0, 0, -24), v3(0, 0, 1), true); w.step(DT, noInput()); run(w, 0.2); assert.equal(e.bag, 0); w.ev.length = 0; e.q = Quat.look(v3(0, 0, -1)); e.damage(10, w.player.p, true, 'cutter'); assert.ok(h - e.hp >= 15); }
  { // the ship in the nozzle: a little damage, and both are free again
    const { w, e } = ready(1, -6); e.suck = 3; const s = w.player.shield; run(w, 1.5); assert.equal(e.suck, 0); assert.ok(w.player.shield > s - 12 && w.player.shield < s); assert.ok(w.player.p.z > -1); }
  for (const [i, d] of DIFFS.entries()) { const w = world(i); group(w, [['keeper', 15, 0, 0], ['porter', 10, 0, 5]]); const r = fight(w); assert.ok(w.enemies.every((e) => e.hp <= 0), d.name); if (process.env.SHOW) console.log(d.name, r); }
});

test('Housekeepers take the place of one machine in their groups', () => {
  for (const [id, g] of Object.entries(KEEPERS) as [ChapterId, Record<string, number>][]) for (const k of Object.keys(g)) { const w = newWorld(loadLevel(id), 1, 3); w.enemies.length = 0; const n = w.level.groups![k].length; w.spawnGroup(k); const l = w.enemies.filter((e) => e.kind === 'keeper'); assert.equal(w.enemies.length, n); assert.equal(l.length, 1, id + ' ' + k); assert.ok(!l[0].star); if (STARS[id]!.group === k) assert.ok(w.enemies.some((e) => e.star), id + ' keeps its Employee of the Month'); }
});

test('the Magnum: a tap gives three corks, a good shake a dozen, and nobody can hold it forever', () => {
  const c = new Campaign(); c.facts.magnum = 1;
  const ready = () => { const w = world(1, c); w.player.p.set(0, 0, 0); w.player.q.copy(Quat.look(v3(0, 0, -1))); w.select('magnum'); run(w, 0.2); return w; };
  const hold = (w: World, s: number) => { let n = 0, power = 0; for (let i = 0; i < 480 && !n; i++) { w.step(DT, { ...noInput(), fire: i < s * 120 }); for (const e of w.ev) { if (e.t === 'pop') power = e.power; if (e.t === 'fire' && e.kind === 'cork') n++; } w.ev.length = 0; } return { n, power, t: w.time }; };
  const w = ready(); assert.equal(w.player.gun, 'magnum'); assert.ok(w.player.corks >= MAGNUM.start); const was = w.player.corks, tap = hold(w, 0.02); assert.equal(tap.n, 3); assert.equal(w.player.corks, was - 3);
  const full = hold(ready(), 1); assert.equal(full.n, 12); assert.ok(full.power >= 1); const x = ready(), from = x.time, burst = hold(x, 99); assert.equal(burst.n, 12); assert.ok(burst.t - from < MAGNUM.burst + 0.1);
  // the corks bounce, end, and nothing goes wrong
  const y = ready(); hold(y, 1); let b = 0; for (let i = 0; i < 360; i++) { y.step(DT, noInput()); for (const e of y.ev) if (e.t === 'bounce') b++; y.ev.length = 0; } assert.ok(b >= 12, `${b} bounces`); assert.equal(y.shots.length, 0);
  // empty: another gun is in the hand, and a box brings new corks
  const z = ready(); z.player.corks = 0; run(z, 0.1, undefined, { ...noInput(), fire: true }); assert.equal(z.player.gun, 'gauss'); z.drop('ammo', z.player.p.clone(), false); z.player.ammo = 10; run(z, 0.5); assert.equal(z.player.corks, MAGNUM.box);
});

test('the Magnum throws foam over what is close, and softens starch', () => {
  const c = new Campaign(); c.facts.magnum = 1; const w = world(1, c), [e, far] = group(w, [['porter', 0, 0, -9], ['porter', 22, 0, 10]]); w.player.p.set(0, 0, 0); w.player.q.copy(Quat.look(sub(e.p, w.player.p).norm())); w.select('magnum'); run(w, 0.2, () => { w.player.q.copy(Quat.look(sub(e.p, w.player.p).norm())); });
  const star = w.stars.promote(e, 'starch', 'Test'); star.stiff = true; const hp = e.hp; let pop = false;
  for (let i = 0; i < 240 && !pop; i++) { w.player.q.copy(Quat.look(sub(e.p, w.player.p).norm())); w.step(DT, { ...noInput(), fire: i < 115 }); pop = w.ev.some((x) => x.t === 'pop'); w.ev.length = 0; }
  assert.ok(pop && e.foam > 2, `foam ${e.foam}`); assert.equal(star.stiff, false); assert.ok(!(far.foam > 0), `far ${far.foam}`); run(w, 0.5); assert.ok(e.hp < hp, 'the corks hit');
});

test('the Magnum lies at the start of chapter 4, is kept afterwards, and old saved games find it too', () => {
  const start = (id: ChapterId, c = new Campaign()) => newWorld(loadLevel(id), 1, 3, undefined, c), lies = (w: World) => w.pickups.find((k) => k.kind === 'magnum');
  assert.ok(!lies(start('laundry'))); assert.equal(start('laundry').magnum, false);
  for (const id of ['cold', 'baths', 'switchboard'] as ChapterId[]) { const c = new Campaign(), w = start(id, c), k = lies(w); if (w.ship === 'darter') continue; assert.ok(k, id); assert.ok(w.bvh.clear(w.player.p, k.p), `${id}: in sight`); assert.ok(k.p.dist(w.player.p) < 21, id); assert.ok(!w.squad.doorBetween(w.player.p, k.p), `${id}: not behind a door`); w.player.p.copy(k.p); run(w, 0.3); assert.ok(w.magnum, id); assert.equal(w.player.gun, 'magnum'); const v = start(id, c); assert.ok(!lies(v) && v.magnum && v.player.corks >= MAGNUM.start); v.select('magnum'); assert.equal(v.player.gun, 'magnum'); }
});

test('the Magnum can be tuned once it has been found: faster, more bounces, corks that find their way', () => {
  const c = new Campaign(); c.parts = 200; assert.ok(!tunesOf(c).some((t) => t.id === 'magnum')); c.facts.magnum = 1; assert.ok(tunesOf(c).some((t) => t.id === 'magnum')); assert.equal(Campaign.from(JSON.parse(JSON.stringify(c))).facts.magnum, 1);
  const hits = (level: number) => { const d = new Campaign(); d.facts.magnum = 1; d.tuned.magnum = level; let n = 0, t = 0;
    for (let seed = 1; seed < 5; seed++) { const w = world(1, d, seed), [e] = group(w, [['porter', 0, 0, 12]]); (e as any).think = () => {}; e.v.set(0, 0, 0); w.player.p.set(0, 0, 0); w.player.q.copy(Quat.look(v3(0, 0, -1))); w.select('magnum'); run(w, 0.2); const hp = e.hp, at = w.time; // the machine is behind the ship: only what comes back from the wall can hit it
      for (let i = 0; i < 480; i++) { w.player.q.copy(Quat.look(v3(0, 0, -1))); w.step(DT, { ...noInput(), fire: !t && w.player.shake < 1 && w.player.corks === MAGNUM.start }); if (w.player.shake >= 1 && !t) t = w.time - at; w.ev.length = 0; } n += hp - e.hp; t ||= 1; }
    return { n, t }; };
  const plain = hits(0), fast = hits(1), smart = hits(3); assert.ok(fast.t < plain.t * 0.6, `${fast.t} s after ${plain.t} s`); assert.ok(smart.n > plain.n + 60, `damage around the corner: ${smart.n.toFixed(0)}, before ${plain.n.toFixed(0)}`);
  for (let i = 0; i < 3; i++) assert.ok(tune(c, 'magnum')); assert.equal(levelOf(c, 'magnum'), 3); assert.equal(c.parts, 136); assert.equal(canTune(c, 'magnum'), 'done');
});
