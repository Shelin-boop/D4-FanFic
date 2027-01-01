import * as pc from 'playcanvas';
import { Quat, V3, clamp, cross, damp, sub, v3 } from '../core/math';
import { bottle, cork } from './champagne';
import { Soap, putSoap } from './cockpit-soap';
import type { ShipKind } from '../level/types';
import type { World } from '../sim/world';
import { rivets, tube } from './foe-models';
import { dial } from './cockpit-parts';
import { GIFTS, GLOBE, flakes, stand } from './gifts';
import { Kit, Rgb } from './kit';
import { MUG, mug } from './ships';
import { Actor, type View } from './view';

const P = Math.PI, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const STEEL: Rgb = [0.55, 0.58, 0.62], GUN: Rgb = [0.16, 0.18, 0.21], BRASS: Rgb = [0.72, 0.5, 0.22], GOLD: Rgb = [0.95, 0.72, 0.32], ORANGE: Rgb = [0.92, 0.3, 0.06], WHITE: Rgb = [0.86, 0.85, 0.8], NAVY: Rgb = [0.07, 0.11, 0.2], HIDE: Rgb = [0.2, 0.085, 0.04], ROPE: Rgb = [0.75, 0.64, 0.42], DARK: Rgb = [0.05, 0.055, 0.065];

export function needle() { const k = new Kit(); k.at(v3(0, 0.011, 0), undefined, () => { k.use('enamel', [0.72, 0.05, 0.03]).box(v3(0, 0, -0.018), v3(0.0014, 0.0008, 0.026), 0.0004); k.use('metal', GOLD).ball(v3(0, 0.001, 0), v3(0.0065, 0.004, 0.0065), 10, 5); }); return k; }

/** The place Juno sits in every day: worn leather, brass, rope around the frame, and somebody who nods. In camera space. */
export function ternCockpit() {
  const k = new Kit(); k.uvs = 1.6;
  // dashboard in leather with a stitched edge, shelf behind the screens
  k.use('hide', HIDE).box(v3(0, -0.7, -0.86), v3(1.35, 0.1, 0.28), 0.045, rx(0.25)); k.box(v3(0, -0.47, -1.2), v3(1.12, 0.035, 0.16), 0.03); k.box(v3(0, -0.56, -1.12), v3(1.05, 0.1, 0.06), 0.03);
  k.use('cloth', ROPE); for (let i = 0; i < 70; i++) k.box(v3(-1.07 + i * 0.031, -0.431, -1.335), v3(0.009, 0.0025, 0.003), 0.001); k.use('metal', BRASS); tube(k, [v3(-1.12, -0.447, -1.366), v3(1.12, -0.447, -1.366)], 0.009, 8);
  // frames around the three screens
  const face = (p: V3, q: Quat, w: number, h: number) => k.at(p, q, () => { k.use('enamel', GUN).box(v3(), v3(w, h, 0.03), 0.02); k.use('metal', STEEL); for (const x of [-1, 1]) for (const y of [-1, 1]) k.ball(v3(x * (w - 0.012), y * (h - 0.012), 0.0305), v3(0.005, 0.005, 0.002), 8, 4); });
  face(v3(0, -0.4, -0.98), rx(-0.5), 0.285, 0.125); for (const s of [-1, 1]) face(v3(s * 0.56, -0.44, -0.98), ry(-s * 0.32).mul(rx(-0.42)), 0.235, 0.125);
  for (const s of [-1, 1]) {
    // two tubes on each side, rope around the lower one, bands of the lifebuoy, brass knuckle where they meet
    k.use('enamel', [0.2, 0.22, 0.25]); tube(k, [v3(s * 1.24, -0.5, -0.92), v3(s * 1.2, -0.1, -1.0), v3(s * 1.0, 0.36, -1.06), v3(s * 0.78, 0.66, -1.1)], 0.03, 12); tube(k, [v3(s * 0.78, 0.66, -1.1), v3(s * 0.42, 0.76, -1.13), v3(0, 0.79, -1.15)], 0.026, 12);
    k.use('metal', BRASS).ball(v3(s * 0.78, 0.66, -1.1), v3(0.044, 0.044, 0.044), 16, 10); k.at(v3(s * 0.78, 0.66, -1.1), Quat.look(v3(s * 0.42, -0.6, 0).norm()).mul(rx(P / 2)), () => { k.at(v3(0, -0.05, 0), undefined, () => k.torus(0.033, 0.007, 18, 6)); });
    const a = v3(s * 1.2, -0.1, -1.0), b = v3(s * 1.0, 0.36, -1.06), d = sub(b, a), q = Quat.look(d.clone().norm()).mul(rx(P / 2)); k.use('cloth', ROPE); for (let i = 0; i < 9; i++) k.at(a.clone().addS(d, 0.62 + i * 0.026), q, () => k.torus(0.034, 0.0068, 16, 6)); k.use('cloth', WHITE); k.cyl(a.clone().addS(d, 0.08), a.clone().addS(d, 0.5), 0.0325, 0.0325, 16, false); k.use('cloth', ORANGE).cyl(a.clone().addS(d, 0.2), a.clone().addS(d, 0.38), 0.0335, 0.0335, 16, false);
    k.use('metal', STEEL); rivets(k, [0.1, 0.35, 0.65, 0.9].map((t) => v3(s * (0.78 - 0.36 * t), 0.66 + 0.1 * t - 0.012, -1.078 - 0.03 * t)), 0.006);
    // handle to pull oneself out
    k.use('hide', [0.1, 0.05, 0.03]); tube(k, [v3(s * 1.1, 0.02, -0.98), v3(s * 1.03, 0.04, -0.93), v3(s * 0.97, 0.18, -0.95), v3(s * 1.03, 0.22, -1.0)], 0.012, 8);
    // instruments left and right of the screens
    k.at(v3(s * 0.905, -0.44, -0.99), ry(-s * 0.42).mul(rx(1.08)), () => { k.use('hide', HIDE).box(v3(0, -0.035, 0.01), v3(0.085, 0.022, 0.09), 0.02); dial(k, s < 0 ? [1.2, 3] : [0.7, 3]); });
    // switches between the screens: two are always on
    k.use('enamel', DARK).box(v3(s * 0.318, -0.47, -0.955), v3(0.022, 0.085, 0.02), 0.008, rx(-0.42)); for (let i = 0; i < 4; i++) { const y = -0.41 - i * 0.034, z = -0.955 + i * 0.015; k.use('metal', BRASS).cyl(v3(s * 0.318, y, z), v3(s * 0.318, y, z + 0.014), 0.0075, 0.0075, 10); k.use('metal', STEEL).cyl(v3(s * 0.318, y, z + 0.012), v3(s * 0.318, y + (i % 2 ? 0.012 : -0.01), z + 0.032), 0.0028, 0.0042, 7); }
    for (let i = 0; i < 2; i++) k.use('glow', i ? [0.15, 0.8, 0.4] : [0.9, 0.5, 0.1]).ball(v3(s * 0.342, -0.425 - i * 0.068, -0.945 + i * 0.03), v3(0.0045, 0.0045, 0.0045), 8, 4);
  }
  // brass plate with a number on the shelf, sockets of the two warning lamps
  k.use('metal', BRASS).box(v3(0, -0.428, -1.3), v3(0.07, 0.004, 0.022), 0.003);
  // a little stage for the nodding dog
  k.use('metal', BRASS).at(DOG[0].clone().add(v3(0, -0.024, 0)), undefined, () => k.lathe([[0.0001, -0.03], [0.075, -0.03], [0.082, 0.012], [0.078, 0.022], [0.0001, 0.024]], 28));
  // the ship itself below: canvas ring of the lifebuoy with rope
  k.use('cloth', WHITE).at(v3(0, -0.98, -0.6), undefined, () => k.torus(1.55, 0.2, 60, 14, (t) => ((t * 6 + 0.25) % 2 < 0.8 ? ORANGE : WHITE), P * 0.62, P * 1.38)); return k;
}
/** where the dog lies and how big it is */
const DOG: [V3, Quat] = [v3(-0.33, -0.375, -1.17), ry(0.5 + P)], DOGS = 1.55;
const FUR: Rgb = [0.55, 0.24, 0.08], PALE: Rgb = [0.86, 0.8, 0.68];
/** Facing -Z, 13 cm long, without its head. */
export function dog() {
  const k = new Kit(); k.uvs = 2; k.use('cloth', FUR).ball(v3(0, 0.03, 0.05), v3(0.034, 0.03, 0.062), 16, 10).ball(v3(0, 0.034, 0.01), v3(0.028, 0.032, 0.03), 14, 8); for (const s of [-1, 1]) { k.ball(v3(s * 0.027, 0.016, 0.085), v3(0.016, 0.016, 0.03), 10, 6); k.use('cloth', PALE).ball(v3(s * 0.019, 0.008, -0.034), v3(0.01, 0.008, 0.026), 10, 6); k.use('cloth', FUR); }
  k.use('cloth', PALE).ball(v3(0, 0.026, -0.014), v3(0.02, 0.024, 0.014), 12, 7); tube(k, [v3(0, 0.03, 0.108), v3(0.02, 0.026, 0.13), v3(0.045, 0.016, 0.125)], 0.007, 7); k.use('hide', [0.62, 0.06, 0.05]).at(v3(0, 0.056, -0.006), rx(0.35), () => k.torus(0.0215, 0.0045, 20, 6)); k.use('metal', STEEL).cyl(v3(0, 0.056, -0.004), v3(0, 0.072, -0.008), 0.004, 0.003, 7); return k;
}
export function dogHead() {
  const k = new Kit(); k.uvs = 2; k.use('cloth', FUR).ball(v3(0, 0.018, -0.004), v3(0.027, 0.025, 0.028), 16, 10); k.use('cloth', PALE).ball(v3(0, 0.01, -0.03), v3(0.016, 0.0135, 0.02), 14, 8).ball(v3(0, 0.03, -0.022), v3(0.006, 0.016, 0.012), 10, 6); k.use('hide', DARK).ball(v3(0, 0.016, -0.049), v3(0.0065, 0.005, 0.005), 10, 6);
  for (const s of [-1, 1]) { k.use('enamel', DARK).ball(v3(s * 0.0125, 0.025, -0.0265), v3(0.0042, 0.005, 0.0035), 10, 6); k.use('cloth', [0.3, 0.12, 0.04]).at(v3(s * 0.025, 0.03, 0.004), rz(s * 0.32), () => k.ball(v3(0, -0.018, 0), v3(0.006, 0.022, 0.013), 10, 7)); } k.use('cloth', [0.7, 0.2, 0.2]).box(v3(0, -0.001, -0.04), v3(0.0045, 0.0015, 0.007), 0.001);
  // the little barrel
  k.use('hide', [0.42, 0.2, 0.08]).at(v3(0, -0.02, -0.02), rz(P / 2), () => { k.lathe([[0.0001, -0.013], [0.0085, -0.013], [0.0108, 0], [0.0085, 0.013], [0.0001, 0.013]], 14); k.use('metal', GOLD); for (const y of [-0.007, 0.007]) k.at(v3(0, y, 0), undefined, () => k.torus(0.0101, 0.0012, 16, 5)); }); return k;
}
/** Hangs from the frame. Origin at the knot, everything below it. */
export function charm(kind: ShipKind | 'dice') {
  const k = new Kit(); k.uvs = 2;
  if (kind === 'tern') { k.use('cloth', ROPE).cyl(v3(), v3(0, -0.1, 0), 0.0022, 0.0022, 6); k.at(v3(0, -0.145, 0), rx(P / 2), () => { k.use('cloth', WHITE).torus(0.034, 0.0125, 40, 12, (t) => ((t * 8) % 2 < 1 ? ORANGE : WHITE)); k.use('cloth', ROPE); for (let i = 0; i < 4; i++) { const a = (i / 4) * P * 2 + P / 8; k.at(v3(Math.sin(a) * 0.034, 0, Math.cos(a) * 0.034), ry(a).mul(rx(P / 2)).mul(rz(P / 2)), () => k.torus(0.0135, 0.0016, 12, 5)); } }); k.use('metal', GOLD).cyl(v3(0.012, -0.1, 0.004), v3(0.02, -0.165, 0.012), 0.0014, 0.0014, 5).at(v3(0.02, -0.18, 0.012), rx(P / 2), () => { k.lathe([[0.0085, -0.004], [0.0085, 0.004]], 12); k.box(v3(0.012, 0, 0), v3(0.01, 0.004, 0.0035), 0.001); }); }
  if (kind === 'darter') { k.use('cloth', ROPE).cyl(v3(), v3(0, -0.145, 0), 0.0025, 0.0025, 5); k.at(v3(0, -0.2, 0), undefined, () => { k.use('hide', [0.7, 0.6, 0.45]).plate([[-0.045, -0.06], [0.045, -0.06], [0.045, 0.045], [0.025, 0.06], [-0.025, 0.06], [-0.045, 0.045]], 0.002); k.use('metal', BRASS).at(v3(0, 0.047, 0), rx(P / 2), () => k.torus(0.006, 0.002, 12, 5)); k.use('enamel', [0.25, 0.1, 0.08]).box(v3(0, 0.005, 0.0025), v3(0.03, 0.003, 0.0008), 0.0005).box(v3(-0.006, -0.018, 0.0025), v3(0.024, 0.003, 0.0008), 0.0005); }); }
  if (kind === 'dice') for (const [x, y, z, a] of [[-0.024, -0.13, 0, 0.3], [0.03, -0.165, 0.012, 0.9]]) { k.use('cloth', ROPE).cyl(v3(), v3(x, y + 0.026, z), 0.0016, 0.0016, 5); k.at(v3(x, y, z), ry(a).mul(rx(0.2)), () => { k.use('cloth', [0.75, 0.06, 0.05]).box(v3(), v3(0.026, 0.026, 0.026), 0.007); k.use('cloth', WHITE); const o = [[[0, 0]], [[-1, -1], [1, 1]], [[-1, -1], [0, 0], [1, 1]], [[-1, -1], [1, 1], [-1, 1], [1, -1]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], [[-1, -1], [1, 1], [-1, 1], [1, -1], [-1, 0], [1, 0]]]; [new Quat(), ry(P / 2), rx(P / 2), rx(-P / 2), ry(-P / 2), ry(P)].forEach((q, i) => k.at(v3(), q, () => { for (const [u, v] of o[i]) k.ball(v3(u * 0.0125, v * 0.0125, 0.0262), v3(0.0042, 0.0042, 0.0014), 8, 4); })); }); }
  if (kind === 'drayhorse') { k.use('metal', GOLD).cyl(v3(), v3(0, -0.05, 0), 0.005, 0.005, 8).at(v3(0, -0.07, 0), undefined, () => k.lathe([[0.062, -0.075], [0.053, -0.062], [0.038, -0.02], [0.027, 0.012], [0.001, 0.024]], 26)); k.use('metal', GUN).ball(v3(0, -0.142, 0), v3(0.013, 0.013, 0.013), 10, 6); k.use('cloth', ROPE).cyl(v3(0, -0.15, 0), v3(0, -0.25, 0), 0.0032, 0.0032, 6).ball(v3(0, -0.255, 0), v3(0.009, 0.012, 0.009), 10, 6); }
  return k;
}
/** The surface of a drink. */
export function coffee() { const k = new Kit(); k.use('enamel', [0.07, 0.03, 0.012]).lathe([[0.0455, 0], [0.0001, 0]], 28); k.use('enamel', [0.2, 0.1, 0.045]).lathe([[0.0458, 0.0004], [0.042, 0.0006]], 28); return k; }
export function warnLamp() { const k = new Kit(); k.use('glow', [1, 1, 1]).ball(v3(0, 0.004, 0), v3(0.0135, 0.018, 0.0135), 14, 7, 0, 1); k.use('metal', GOLD).lathe([[0.019, -0.04], [0.019, 0.002], [0.0145, 0.006]], 18); return k; }
/** Cracks in the glass around one hit: rays that split, and pieces of rings between them. Flat, in the XY plane. */
export function crack(seed: number, r: number) {
  const k = new Kit(); let s = seed * 7919 + 13; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647); k.use('glass', [0.95, 0.98, 1]); const line = (a: V3, b: V3, w: number, w2 = w) => { const d = sub(b, a).norm(), n = v3(-d.y, d.x, 0), q = [a.clone().addS(n, w), a.clone().addS(n, -w), b.clone().addS(n, -w2), b.clone().addS(n, w2)]; k.c = [0.95, 0.98, 1]; k.quad(q[0], q[1], q[2], q[3]); const o = n.clone().mul(-w * 2); o.z = -0.0004; k.c = [0.015, 0.02, 0.025]; k.quad(...(q.map((x) => x.clone().add(o)) as [V3, V3, V3, V3])); };
  const rays = 9 + ((rnd() * 4) | 0), at: V3[][] = [];
  for (let i = 0; i < rays; i++) { let a = (i / rays) * P * 2 + rnd() * 0.4, p = v3(Math.cos(a) * 0.006, Math.sin(a) * 0.006, 0), l = 0; const end = r * (0.35 + rnd() * 0.65), pts = [p]; while (l < end) { const d = 0.012 + rnd() * 0.035, q = v3(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 0), w = 0.0014 * (1 - l / end) + 0.0006; line(p, q, w, w * 0.85); if (rnd() < 0.3 && l > 0.02) { const b = a + (rnd() < 0.5 ? 1 : -1) * (0.5 + rnd() * 0.4), e = 0.02 + rnd() * 0.05; line(q, v3(q.x + Math.cos(b) * e, q.y + Math.sin(b) * e, 0), 0.0009, 0.0003); } pts.push(q); p = q; l += d; a += (rnd() - 0.5) * 0.5; } at.push(pts); }
  for (let i = 0; i < rays; i++) for (const n of [1, 2, 3]) { const a = at[i][n], b = at[(i + 1) % rays][n]; if (a && b && rnd() < 0.62 - n * 0.1) line(a, b, 0.0009); } for (let i = 0; i < 7; i++) { const a = rnd() * 7, b = rnd() * 0.012; k.tri(v3(Math.cos(a) * b, Math.sin(a) * b, 0), v3(Math.cos(a + 1.9) * 0.012, Math.sin(a + 1.9) * 0.012, 0), v3(Math.cos(a + 3.4) * 0.01, Math.sin(a + 3.4) * 0.01, 0)); }
  return k;
}

interface Place { charm: V3; /** something else on a string */ more?: [string, V3]; mug?: V3; dials: [V3, Quat][]; lamps: V3[]; dog?: [V3, Quat]; cracks: V3[]; /** the free end of the shelf */ gift: V3 }
const side = (s: number, x = 0.905, y = -0.44, z = -0.99): [V3, Quat] => [v3(s * x, y, z), ry(-s * 0.42).mul(rx(1.08))];
const LAMPS = [v3(-0.215, -0.262, -1.04), v3(0.215, -0.262, -1.04)];
const PLACES: Record<ShipKind, Place> = {
  tern: { charm: v3(-0.44, 0.735, -1.13), dials: [side(-1), side(1)], lamps: LAMPS, dog: DOG, gift: v3(0.335, -0.382, -1.17), cracks: [v3(0.74, 0.27, -1.22), v3(-0.7, 0.12, -1.24), v3(0.3, 0.5, -1.2)] },
  darter: { charm: v3(-0.86, 0.33, -1.02), more: ['dice', v3(0.3, 0.7, -1.09)], dials: [side(1)], lamps: LAMPS, gift: v3(-0.335, -0.382, -1.17), cracks: [v3(0.72, 0.2, -1.2), v3(-0.62, 0.3, -1.22), v3(0.3, 0.45, -1.2)] },
  drayhorse: { charm: v3(0.52, 0.66, -1.12), mug: MUG, dials: [[v3(-0.9, -0.47, -0.96), rx(0.95)], [v3(0.9, -0.47, -0.96), rx(0.95)]], lamps: LAMPS, gift: v3(0.335, -0.382, -1.17), cracks: [v3(0.78, 0.2, -1.2), v3(-0.72, 0.3, -1.2), v3(-0.2, 0.48, -1.2)] },
};
const big = (a: Actor) => { a.e.setLocalScale(DOGS, DOGS, DOGS); return a; };
const GIFT = 1.25, large = (a: Actor) => { a.e.setLocalScale(GIFT, GIFT, GIFT); return a; };
/** A value that follows with a little too much energy, like a needle or a head on a spring. */
class Spring { x = 0; v = 0; constructor(private k: number, private d: number) {} to(t: number, dt: number) { this.v += ((t - this.x) * this.k - this.v * this.d) * dt; this.x += this.v * dt; if (!Number.isFinite(this.x)) this.x = this.v = 0; return this.x; } }

/** Everything in the cockpit that moves by itself: needles, warning lamps, what hangs and what nods, cracks in the glass. */
export class CockpitLife {
  private sets = {} as Record<ShipKind, { all: Actor[]; charm: Actor; more: Actor | null; coffee: Actor | null; needles: Actor[]; lamps: Actor[]; still: Actor[]; head: Actor | null; cracks: Actor[]; gifts: Record<string, Actor>; snow: Actor; stand: Actor; soap: Actor[]; magnum: Actor | null }>; private up = 0; private kick = 0; private soap = new Soap();
  /** thing on the shelf, a name from gifts.ts */ gift = ''; private jolt = new Spring(190, 4.5); private whirl = 0; private fall = 0; private spun = 0;
  private hang = v3(0, -1, 0); private spin = v3(); private last = v3(); private acc = v3(); private n = [new Spring(70, 9), new Spring(24, 6)]; private nod = new Spring(150, 3.2); private roll = new Spring(130, 3); private turn = 0; private broken = 0; private t = 0;
  constructor(private v: View) {}
  build(put: (n: string, k: Kit) => void) { putSoap(put); put('c-needle', needle()); put('c-lamp', warnLamp()); put('c-head', dogHead()); put('c-coffee', coffee()); put('c-mug', mug()); put('c-dog', dog()); for (const k of ['tern', 'darter', 'drayhorse', 'dice'] as const) put('c-charm-' + k, charm(k)); [0.3, 0.36, 0.42].forEach((r, i) => put('c-crack' + i, crack(i + 3, r))); for (const [n, f] of Object.entries(GIFTS)) put('c-gift-' + n, f()); put('c-flakes', flakes()); put('c-stand', stand()); const b = bottle(); b.at(v3(0, 0, -0.64), rx(-P / 2), () => cork(true, b)); put('c-magnum', b); }
  attach(kind: ShipKind, cockpit: Actor) {
    const v = this.v, M = v.models, all: Actor[] = [], add = (m: string, p: V3, q = new Quat()) => { const a = new Actor(v, M[m], cockpit.e, false).snug(); a.place(p, q); all.push(a); return a; }, L = PLACES[kind];
    this.sets[kind] = { all, charm: add('c-charm-' + kind, L.charm), more: L.more ? add('c-charm-' + L.more[0], L.more[1]) : null, coffee: L.mug ? add('c-coffee', L.mug) : null, needles: L.dials.map(([p, q]) => add('c-needle', p, q)), lamps: L.lamps.map((p) => add('c-lamp', p)), still: [...(L.dog ? [big(add('c-dog', L.dog[0], L.dog[1]))] : []), ...(L.mug ? [add('c-mug', L.mug)] : [])], head: L.dog ? big(add('c-head', L.dog[0], L.dog[1])) : null, cracks: L.cracks.map((p, i) => { const a = add('c-crack' + i, p, Quat.look(p.clone().norm())); a.show(false); return a; }), gifts: Object.fromEntries(Object.keys(GIFTS).map((n) => { const a = large(add('c-gift-' + n, L.gift)); a.show(false); return [n, a]; })), snow: large(add('c-flakes', L.gift)), stand: add('c-stand', L.gift), soap: Soap.make((m) => add(m, v3())), magnum: kind === 'darter' ? null : add('c-magnum', v3()) }; this.sets[kind].snow.show(false); this.sets[kind].stand.show(false); const clear = (v.mat.glass as pc.StandardMaterial).clone(); clear.opacity = 0.14; clear.update(); for (const m of this.sets[kind].gifts.globe.mis) if (m.material === v.mat.glass) m.material = clear; const o = this.sets[kind]; for (const a of [...Object.values(o.gifts), o.snow, o.stand, ...o.still, ...(o.head ? [o.head] : []), ...(o.magnum ? [o.magnum] : [])]) a.shine = 0.3; if (o.magnum) { o.magnum.e.setLocalScale(0.5, 0.5, 0.5); o.magnum.show(false); }
  }
  /** Actors of this ship, so that they get the same light. */
  parts(kind: ShipKind) { return this.sets[kind].all; }
  step(kind: ShipKind, w: World, dt: number) {
    const s = this.sets[kind], p = w.player, L = PLACES[kind]; if (!s) return; dt = clamp(dt, 0.001, 0.04); this.t += dt; const now = p.v.clone().add(p.push);
    // what one feels in the seat: gravity of the moon and the push of the ship, both seen from the ship
    const a = sub(now, this.last).mul(1 / dt); this.last.copy(now); if (a.len() > 160) a.mul(160 / a.len()); this.acc.lerp(p.q.unrot(a), damp(14, dt)); const g = p.q.unrot(v3(0, -9.8, 0)).addS(this.acc, -0.32), want = g.clone().norm();
    // the thing on the string: a pendulum that never leaves its half of the cabin
    this.spin.add(cross(this.hang, want).mul(Math.min(16, g.len()) * 3.6 * dt)).mul(Math.exp(-0.9 * dt)); const u = this.spin.len(); if (u > 1e-4) this.hang.copy(Quat.axis(this.spin.x / u, this.spin.y / u, this.spin.z / u, Math.min(u, 12) * dt).rot(this.hang)).norm(); if (this.hang.y > 0.1) { this.hang.y = 0.1; this.hang.norm(); this.spin.mul(0.6); } if (this.hang.z < -0.35) { this.hang.z = -0.35; this.hang.norm(); this.spin.mul(0.7); }
    const d = this.hang, c = cross(v3(0, -1, 0), d), l = c.len(), ang = Math.acos(clamp(-d.y, -1, 1)); this.turn += (d.x * 2.2 - this.turn * 0.8) * dt; s.charm.place(L.charm, (l > 1e-4 ? Quat.axis(c.x / l, c.y / l, c.z / l, ang) : new Quat()).mul(ry(this.turn * 1.6 + 0.3)));
    if (s.more && L.more) s.more.place(L.more[1], (l > 1e-4 ? Quat.axis(c.x / l, c.y / l, c.z / l, ang) : new Quat()).mul(ry(0.5 - this.turn * 2)));
    // a drink stays level as long as it can
    if (s.coffee && L.mug) { const m = Math.min(ang, 0.34); s.coffee.place(L.mug.clone().add(v3(0, 0.022, 0)), l > 1e-4 ? Quat.axis(c.x / l, c.y / l, c.z / l, m) : new Quat()); }
    if (s.head && L.dog) { const x = this.nod.to(clamp(this.acc.z * 0.012 - this.acc.y * 0.014 + Math.sin(this.t * 2.1) * 0.02, -0.6, 0.6), dt), z = this.roll.to(clamp(this.acc.x * 0.016, -0.6, 0.6), dt); s.head.place(L.dog[1].rot(v3(0, 0.068, -0.012).mul(DOGS)).add(L.dog[0]), L.dog[1].clone().mul(rx(clamp(x, -0.55, 0.55))).mul(rz(clamp(z, -0.5, 0.5)))); }
    // the present of the house: the duck rocks, the palm bends, the snow in the globe flies up and settles again
    const G = this.gift, to = Math.sign(L.gift.x) * -0.42 + P; for (const [n, a] of Object.entries(s.gifts)) a.show(n === G); s.snow.show(G === 'globe'); s.stand.show(!!s.gifts[G]);
    if (s.gifts[G]) {
      const soft = G === 'duck' ? 0.02 : G === 'palm' ? 0.016 : G === 'hat' ? 0.008 : 0, z = this.jolt.to(clamp(this.acc.x * soft, -0.45, 0.45), dt), x = clamp(this.acc.z * soft * 0.7, -0.3, 0.3), q = rz(z).mul(rx(-x)).mul(ry(to)); s.gifts[G].place(L.gift, q);
      if (G === 'globe') { const e = Math.min(1, this.acc.len() / 45); this.whirl += ((e > 0.25 ? e : 0) * 7 - this.whirl * 0.55) * dt; this.fall = clamp(this.whirl / 1.6, 0, 1); const t = this.t * 0.6 + this.whirl, k = this.fall, y = 0.1 + 0.9 * k; s.snow.e.setLocalScale(GIFT * (0.85 + 0.15 * k), GIFT * y, GIFT * (0.85 + 0.15 * k)); this.spun += this.whirl * 2.2 * dt; s.snow.place(L.gift.clone().addS(GLOBE, GIFT).add(v3(0, -0.026 * GIFT * (1 - k), 0)), ry(this.spun).mul(rx(k * Math.sin(t) * 0.7))); }
    }
    // the Magnum comes up beside the instruments, and trembles the more it is shaken
    if (s.magnum) { const on = p.gun === 'magnum', k = p.shake; this.up += ((on ? 1 : 0) - this.up) * damp(on ? 9 : 14, dt); this.kick = p.recoil > 0.45 && on ? Math.max(this.kick, p.recoil) : this.kick * (1 - damp(8, dt)); const j = k * k * 0.008, t = this.t; s.magnum.show(this.up > 0.02); s.magnum.place(v3(0.47 + Math.sin(t * 67) * j, -0.35 - (1 - this.up) * 0.5 + Math.sin(t * 31) * k * 0.02, -1.5 + this.kick * 0.07), rx(0.1 + this.kick * 0.1 + Math.sin(t * 31 + 1) * k * 0.05).mul(ry(0.1)).mul(rz(Math.sin(t * 53) * k * 0.05))); }
    // needles: speed on the left, depth on the right
    const speed = -2.3 + 4.6 * clamp(now.len() / Math.max(20, w.flight.speed * w.flight.boost * 1.08), 0, 1.04), val = kind === 'darter' ? [speed] : [speed, -2.3 + 4.6 * clamp(0.5 - p.p.y / 160, 0, 1)]; s.needles.forEach((n, i) => n.place(L.dials[i][0], L.dials[i][1].clone().mul(ry(-this.n[i].to(val[i], dt)))));
    // left: a machine is about to attack. Right: the shield is low
    const aimed = w.enemies.some((e) => e.hp > 0 && (e.warnT > 0 || w.squad.toss.loads(e) > 0) && e.p.dist(p.p) < 90), low = p.shield < p.max * 0.28, on = Math.sin(this.t * 22) > -0.2; s.lamps[0].lamp(aimed && on ? [1.4, 0.72, 0.1] : [0.05, 0.03, 0.01]); s.lamps[1].lamp(low && Math.sin(this.t * 9) > 0 ? [1.5, 0.12, 0.06] : [0.05, 0.01, 0.01]);
    // the glass: every third of the shield that is lost leaves a mark, repairs take it away again
    const f = p.shield / p.max, n = f < 0.18 ? 3 : f < 0.38 ? 2 : f < 0.6 ? 1 : 0; if (n > this.broken) this.broken = n; else if (f > [0.72, 0.72, 0.5, 0.3][this.broken]) this.broken = n; s.cracks.forEach((x, i) => x.show(i < this.broken)); this.soap.step(s.soap, p.soap, now.len(), dt);
  }
}
