import { Quat, V3, v3 } from '../core/math';
import type { ShipKind } from '../level/types';
import type { TuneId } from '../sim/tuning';
import type { UpgradeId } from '../sim/upgrades';
import { bottle, cork } from './champagne';
import { tube } from './foe-models';
import { Kit, Rgb } from './kit';

/** Everything the player has built in, bolted to the outside of the ship: one model per ship, made anew when something is added. */
export interface Fitted { has(u: UpgradeId): boolean; tuned(t: TuneId): number; /** the bottle of champagne */ magnum?: boolean }

const ORANGE: Rgb = [0.93, 0.36, 0.1], WHITE: Rgb = [0.92, 0.9, 0.85], STEEL: Rgb = [0.55, 0.57, 0.6], GUN: Rgb = [0.24, 0.25, 0.28], BRASS: Rgb = [0.82, 0.62, 0.3], NAVY: Rgb = [0.1, 0.16, 0.25], GOLD: Rgb = [0.95, 0.72, 0.32], COPPER: Rgb = [0.8, 0.4, 0.2];
const RED: Rgb = [0.72, 0.08, 0.07], BLACK: Rgb = [0.05, 0.05, 0.055], AMBER: Rgb = [0.95, 0.6, 0.08], GREEN: Rgb = [0.1, 0.3, 0.2], CREAM: Rgb = [0.9, 0.85, 0.72], ROPE: Rgb = [0.75, 0.64, 0.42], MUSTARD: Rgb = [0.78, 0.55, 0.12];
const P = Math.PI, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
const both = (f: (s: number) => void) => { f(-1); f(1); };

/** Where things sit. Cutter: middle of the right barrel, its half length and radius. Everything else: the spot on the right side, or in the middle. */
interface Mount { gun: V3; len: number; r: number; /** muzzle of the third barrel, its length */ third: V3; long: number; tube: V3; /** single launcher */ one: V3; /** muzzle of the Gauss gun */ gauss: V3 | null; bottle: V3; cheek: V3; box: V3; nose: V3; bar: number; side: V3; /** tow hook */ hook: V3; fin: V3; /** radius and half length of a thruster */ pod: [number, number] }
const AT: Record<ShipKind, Mount> = {
  tern: { gun: v3(0.95, -0.33, -0.82), len: 0.52, r: 0.075, third: v3(0, -0.34, -1.78), long: 0.8, tube: v3(0.86, 0.3, 0.0), one: v3(0, -0.86, -0.1), gauss: v3(0, -0.58, -1.4), bottle: v3(0.37, 0.5, 0.72), cheek: v3(0.6, 0.14, -0.72), box: v3(0.68, 0.06, 0.62), nose: v3(0, 0.05, -1.86), bar: 0.52, side: v3(0.55, 0.05, 0.1), hook: v3(0, -0.45, 1.3), fin: v3(0, 0.62, 0.9), pod: [0.3, 0.42] },
  darter: { gun: v3(0.36, -0.16, -1.05), len: 0.4, r: 0.04, third: v3(0, 0.1, -2.1), long: 0.5, tube: v3(0.8, 0.16, 0.2), one: v3(0, -0.4, 0), gauss: null, bottle: v3(0.26, 0.34, 0.75), cheek: v3(0.56, 0.2, -0.5), box: v3(0.6, 0.12, 0.62), nose: v3(0, -0.02, -2.12), bar: 0.34, side: v3(0.5, 0.05, 0.1), hook: v3(0, -0.22, 1.1), fin: v3(0, 0.36, 0.9), pod: [0.2, 0.3] },
  drayhorse: { gun: v3(1.28, -0.67, -1.7), len: 0.14, r: 0.05, third: v3(0, 1.02, -1.3), long: 0.5, tube: v3(0.62, -1.24, -0.5), one: v3(0, -1.3, -0.4), gauss: v3(0, -1.06, -1.95), bottle: v3(0.72, 0.25, 0.75), cheek: v3(0.86, 0.3, -0.9), box: v3(0.86, 0.26, 1.15), nose: v3(0, -0.08, -1.98), bar: 0.95, side: v3(1.16, -0.3, 0.5), hook: v3(0, -0.7, 2.0), fin: v3(0, 0.9, 0.3), pod: [0.39, 0.4] },
};

const bolts = (k: Kit, l: V3[], r = 0.014) => { k.use('metal', STEEL); for (const p of l) k.ball(p, v3(r, r, r), 7, 4); };
/** wire or pipe wound around the z axis */
const coil = (k: Kit, r: number, z0: number, z1: number, turns: number, wire: number) => tube(k, Array.from({ length: turns * 9 + 1 }, (_, i) => { const a = (i / 9) * P * 2; return v3(Math.cos(a) * r, Math.sin(a) * r, z0 + ((z1 - z0) * i) / (turns * 9)); }), wire, 5);
const hazard = (k: Kit, half: number, h: number, d: number, n: number) => { const w = half / n; for (let i = 0; i < n; i++) k.use('paint', i % 2 ? BLACK : AMBER).box(v3(-half + w * (2 * i + 1), 0, 0), v3(w, h, d), 0.012); };

export function outfit(ship: ShipKind, f: Fitted) {
  const k = new Kit(), m = AT[ship], tern = ship === 'tern', big = ship === 'drayhorse'; k.uvs = 0.34; const has = (u: UpgradeId) => f.has(u), T = (t: TuneId) => f.tuned(t);

  // Cutter: copper windings, a third barrel, cooling fins with capacitors; tuned: geared motor, heavy collar, pilot flame
  const barrel = (at: V3, len: number, r: number) => k.at(at, undefined, () => {
    if (has('skipper')) { k.use('metal', COPPER); coil(k, r + 0.035, len * 0.45, -len * 0.8, 6, 0.014); for (const z of [len * 0.5, -len * 0.84]) k.use('enamel', CREAM).at(v3(0, 0, z), rx(P / 2), () => k.torus(r + 0.03, 0.022, 18, 6)); }
    if (has('heatsink')) { for (let i = 0; i < 7; i++) k.use('metal', GOLD).box(v3(0, 0, len * 0.62 + i * 0.05), v3(r + 0.105, r + 0.105, 0.008), 0.004); k.use('enamel', [0.12, 0.3, 0.55]).cyl(v3(0, r + 0.16, len * 0.55), v3(0, r + 0.16, len * 0.62 + 0.34), 0.062, 0.062, 14); k.use('enamel', WHITE).cyl(v3(0, r + 0.16, len * 0.62 + 0.25), v3(0, r + 0.16, len * 0.62 + 0.29), 0.064, 0.064, 14); k.use('metal', BRASS).ball(v3(0, r + 0.16, len * 0.52), v3(0.025, 0.025, 0.03), 8, 5); }
    if (T('cutter') > 0) { const z = len * 0.62 + 0.42; k.use('enamel', RED).cyl(v3(0, 0, z - 0.08), v3(0, 0, z + 0.14), r + 0.04, r + 0.03, 14); k.use('metal', BRASS); for (let i = 0; i < 10; i++) k.at(v3(0, 0, z + 0.17), rz((i / 10) * P * 2), () => k.box(v3(0, r + 0.05, 0), v3(0.016, 0.022, 0.018), 0.004)); k.cyl(v3(0, 0, z + 0.15), v3(0, 0, z + 0.19), r + 0.035, r + 0.035, 16); }
    if (T('cutter') > 1) k.at(v3(0, 0, -len - 0.02), rx(-P / 2), () => { k.use('metal', BRASS).lathe([[r + 0.045, -0.08], [r + 0.075, -0.05], [r + 0.075, 0.06], [r + 0.05, 0.15], [r + 0.022, 0.15]], 18); });
    if (T('cutter') > 2) { k.use('enamel', RED).cyl(v3(0, -r - 0.09, len * 0.3), v3(0, -r - 0.09, -len * 0.3), 0.045, 0.045, 12); k.use('metal', STEEL); tube(k, [v3(0, -r - 0.09, -len * 0.3), v3(0, -r - 0.1, -len * 0.8), v3(0, -r - 0.07, -len - 0.1)], 0.014, 6); k.use('glow', [1, 0.5, 0.1]).ball(v3(0, -r - 0.06, -len - 0.14), v3(0.02, 0.02, 0.045), 8, 6); }
  });
  both((s) => barrel(v3(m.gun.x * s, m.gun.y, m.gun.z), m.len, m.r));
  if (has('barrel3')) { const q = m.third, L = m.long / 2, r = Math.max(0.05, m.r * 0.9); k.at(v3(q.x, q.y, q.z + L), undefined, () => { k.use('metal', GUN).cyl(v3(0, 0, L), v3(0, 0, -L), r, r * 0.85, 14).cyl(v3(0, 0, -L + 0.12), v3(0, 0, -L - 0.02), r * 1.4, r * 1.35, 14, false); k.use('metal', STEEL); for (let i = 0; i < 3; i++) k.at(v3(0, 0, -L * 0.5 + i * 0.16), rx(P / 2), () => k.torus(r * 1.1, 0.014, 14, 5)); k.use('glow', [0.2, 0.9, 0.75]).cyl(v3(0, 0, -L + 0.05), v3(0, 0, -L + 0.04), r * 0.6, r * 0.6, 10); k.use('paint', ORANGE).box(v3(0, big ? -0.08 : 0.08, L * 0.7), v3(0.07, 0.07, 0.13), 0.03); bolts(k, [-1, 1].flatMap((s) => [0.6, 0.8].map((z) => v3(s * 0.072, big ? -0.08 : 0.08, L * z)))); }); barrel(v3(q.x, q.y, q.z + L), L, r); }

  // Hounds: one tube or two with the noses looking out; paper crackers, a foam bottle; tuned: drum, vanes, horn
  const h = T('hound'); if (ship !== 'darter' && (has('twin') || has('firecracker') || has('foamer') || h)) {
    const launcher = (at: V3) => k.at(at, undefined, () => {
      k.use('metal', GUN).cyl(v3(0, 0, 0.5), v3(0, 0, -0.5), 0.165, 0.165, 20, false); k.at(v3(), rx(-P / 2), () => k.use('metal', GUN).lathe([[0.15, 0.5], [0.15, -0.45], [0.001, -0.46]], 20)); for (const z of [0.3, -0.3]) k.use('metal', BRASS).at(v3(0, 0, z), rx(P / 2), () => k.torus(0.168, 0.016, 22, 6)); k.use('paint', NAVY).cyl(v3(0, 0, 0.14), v3(0, 0, -0.14), 0.169, 0.169, 20, false);
      k.use('enamel', ORANGE).ball(v3(0, 0, -0.34), v3(0.115, 0.115, 0.2), 16, 8); k.use('enamel', BLACK).ball(v3(0, 0, -0.53), v3(0.045, 0.045, 0.035), 10, 6); k.use('glow', [1, 0.7, 0.2]); both((s) => k.ball(v3(s * 0.05, 0.065, -0.46), v3(0.018, 0.018, 0.018), 8, 5));
      k.use('metal', STEEL).box(v3(0, at.y > 0 ? -0.2 : 0.2, 0.05), v3(0.045, 0.07, 0.16), 0.015);
      if (h > 0) { k.use('enamel', CREAM).cyl(v3(-0.1, 0.06, 0.66), v3(0.1, 0.06, 0.66), 0.24, 0.24, 22); for (let i = 0; i < 6; i++) { const a = (i / 6) * P * 2; for (const s of [-1, 1]) k.use('enamel', ORANGE).ball(v3(s * 0.1, 0.06 + Math.sin(a) * 0.15, 0.66 + Math.cos(a) * 0.15), v3(0.014, 0.05, 0.05), 10, 5); } k.use('metal', BRASS).cyl(v3(-0.13, 0.06, 0.66), v3(0.13, 0.06, 0.66), 0.035, 0.035, 10); }
      if (h > 1) for (let i = 0; i < 4; i++) k.at(v3(0, 0, -0.36), rz((i * P) / 2 + P / 4), () => k.use('enamel', i % 2 ? NAVY : ORANGE).push(v3(0.16, 0, 0), rx(P / 2)).plate([[0, -0.2], [0.13, -0.06], [0.13, 0.05], [0, 0.14]], 0.012).pop());
      if (h > 2) k.at(v3(0, 0, -0.5), rx(-P / 2), () => k.use('metal', GOLD).lathe([[0.168, -0.05], [0.175, 0.02], [0.2, 0.08], [0.25, 0.12], [0.24, 0.13], [0.18, 0.085], [0.155, 0.03]], 24));
      if (has('firecracker')) for (let i = 0; i < 4; i++) k.at(v3(0.2, -0.05 + i * 0.045, -0.12 + (i % 2) * 0.05), undefined, () => { k.use('paint', RED).cyl(v3(0, 0, 0.11), v3(0, 0, -0.11), 0.022, 0.022, 8); k.use('paint', CREAM).cyl(v3(0, 0, 0.02), v3(0, 0, -0.02), 0.0225, 0.0225, 8); k.use('cloth', ROPE); tube(k, [v3(0, 0, -0.11), v3(0.015, 0.012, -0.17), v3(0.035, 0.0, -0.2)], 0.005, 4); });
      if (has('foamer')) { k.use('enamel', WHITE).cyl(v3(0, 0.235, 0.34), v3(0, 0.235, -0.02), 0.07, 0.07, 14).ball(v3(0, 0.235, -0.02), v3(0.07, 0.07, 0.05), 14, 6); k.use('enamel', [0.1, 0.45, 0.6]).cyl(v3(0, 0.235, 0.2), v3(0, 0.235, 0.12), 0.0715, 0.0715, 14); k.use('enamel', BLACK); tube(k, [v3(0, 0.235, -0.07), v3(0.02, 0.24, -0.2), v3(0, 0.2, -0.4)], 0.013, 6); k.use('cloth', [0.97, 0.97, 0.95]); for (let i = 0; i < 7; i++) { const a = 0.5 + i * 0.35; k.ball(v3(Math.cos(a) * 0.16, Math.sin(a) * 0.16, -0.49), v3(0.035 + (i % 3) * 0.008, 0.035, 0.035), 8, 6); } }
    });
    if (has('twin')) both((s) => launcher(v3(s * m.tube.x, m.tube.y, m.tube.z))); else launcher(m.one);
  }

  // the Magnum
  if (f.magnum && ship !== 'darter') k.at(tern ? v3(0.5, -0.62, -0.62) : v3(0.8, -1.1, -1.05), undefined, () => { bottle(true, k); k.at(v3(0, 0, -0.64), rx(-P / 2), () => cork(true, k)); k.uvs = 0.34; const l = T('magnum'); // tuned: a motor that shakes, spare corks in a belt, a small brass telescope
    if (l > 0) { k.use('enamel', ORANGE).cyl(v3(-0.2, -0.12, 0.3), v3(-0.2, -0.12, 0.08), 0.075, 0.075, 18); k.use('metal', STEEL).cyl(v3(-0.2, -0.12, 0.08), v3(-0.2, -0.12, 0.0), 0.022, 0.022, 10); k.at(v3(-0.2, -0.12, 0.02), rx(P / 2), () => k.torus(0.045, 0.014, 18, 6)); }
    if (l > 1) { k.use('hide', BLACK).at(v3(0, 0, 0.09), rx(P / 2), () => k.torus(0.183, 0.014, 26, 6)); for (let i = 0; i < 7; i++) { const a = P * 0.62 + i * 0.3; k.at(v3(Math.sin(a) * 0.225, Math.cos(a) * 0.225, 0.09), rx(-P / 2), () => cork(false, k)); } k.uvs = 0.34; }
    if (l > 2) { k.use('metal', BRASS).cyl(v3(0.13, 0.17, 0.0), v3(0.13, 0.17, -0.3), 0.032, 0.042, 16); k.use('glass', [0.1, 0.3, 0.4]).ball(v3(0.13, 0.17, -0.3), v3(0.038, 0.038, 0.012), 14, 6); } }, tern ? v3(0.92, 0.92, 0.92) : v3(1.2, 1.2, 1.2));

  // Gauss gun: glass insulators with steel balls, or a heavy muzzle
  if (m.gauss && has('jumper')) both((s) => k.at(v3(m.gauss!.x + s * 0.24, m.gauss!.y, m.gauss!.z + 0.12), rx(-P / 2), () => { for (let i = 0; i < 4; i++) k.use('glass', [0.15, 0.4, 0.5]).lathe([[0.025, -0.16 + i * 0.07], [0.062, -0.14 + i * 0.07], [0.025, -0.11 + i * 0.07]], 14); k.use('metal', STEEL).cyl(v3(0, -0.3, 0), v3(0, 0.16, 0), 0.016, 0.016, 8).ball(v3(0, 0.2, 0), v3(0.052, 0.052, 0.052), 14, 9); k.use('metal', COPPER); tube(k, [v3(0, -0.3, 0), v3(-s * 0.1, -0.34, 0)], 0.014, 6); k.use('glow', [0.35, 0.75, 1]).torus(0.03, 0.007, 14, 5); }));
  if (m.gauss && has('breaker')) k.at(m.gauss, rx(-P / 2), () => { k.use('metal', GUN).lathe([[0.1, -0.08], [0.17, -0.04], [0.17, 0.3], [0.13, 0.36], [0.07, 0.36], [0.07, 0.02]], 8, 0, P * 2, false); for (let i = 0; i < 8; i++) k.at(v3(), ry((i / 8) * P * 2 + P / 8), () => { k.use('paint', BLACK); for (const y of [0.06, 0.15, 0.24]) k.box(v3(0, y, 0.158), v3(0.035, 0.018, 0.006), 0.003); }); k.use('paint', AMBER).lathe([[0.174, -0.03], [0.174, 0.015]], 8, 0, P * 2, false); });

  // Kites: a drum with cord under the tail, and bows on the line, one more for every step
  const kt = T('kite'); if (kt) k.at(v3(-m.hook.x + (tern ? -0.24 : -0.3), m.hook.y - 0.2, m.hook.z - 0.55), undefined, () => {
    both((s) => k.use('paint', [0.45, 0.3, 0.16]).cyl(v3(s * 0.1, 0, 0), v3(s * 0.125, 0, 0), 0.16, 0.16, 20)); k.use('cloth', ROPE).cyl(v3(-0.1, 0, 0), v3(0.1, 0, 0), 0.115, 0.115, 18); for (let i = 0; i < 5; i++) k.at(v3(-0.08 + i * 0.04, 0, 0), rz(P / 2), () => k.torus(0.115, 0.02, 18, 5)); k.use('metal', BRASS).cyl(v3(-0.15, 0, 0), v3(0.15, 0, 0), 0.03, 0.03, 10).box(v3(0, 0.15, 0), v3(0.04, 0.05, 0.1), 0.012);
    const l = Array.from({ length: 6 }, (_, i) => v3(0.02 * Math.sin(i * 1.7), -0.1 - i * 0.012, 0.06 + i * 0.16)); k.use('cloth', ROPE); tube(k, l, 0.008, 5);
    for (let j = 0; j < kt; j++) k.at(l[2 + j], rz(0.3 + j * 0.8), () => { k.use('cloth', [RED, MUSTARD, GREEN][j]); both((s) => k.at(v3(s * 0.06, 0, 0), rz(s * 0.15), () => k.box(v3(), v3(0.055, 0.035, 0.008), 0.006))); k.ball(v3(), v3(0.02, 0.02, 0.02), 8, 5); });
  });

  // Flares: a rack of tubes, two more for every step; the dish of a photographer
  const fl = T('flare'); if (fl) k.at(m.cheek, ry(-0.05), () => { k.use('metal', GUN).box(v3(0, 0.06, 0.1), v3(0.1, 0.03 + fl * 0.045, 0.1), 0.02); for (let i = 0; i < fl * 2; i++) { const x = i % 2 ? 0.045 : -0.045, y = 0.06 + (Math.floor(i / 2) - (fl - 1) / 2) * 0.09; k.use('enamel', CREAM).cyl(v3(x, y, 0.18), v3(x, y, -0.16), 0.036, 0.036, 12); k.use('enamel', RED).cyl(v3(x, y, -0.16), v3(x, y, -0.2), 0.037, 0.03, 12); } k.use('metal', BRASS).box(v3(0, 0.06, -0.06), v3(0.095, 0.035 + fl * 0.045, 0.01), 0.005); });
  if (has('flash')) k.at(v3(-m.cheek.x - 0.03, m.cheek.y + 0.05, m.cheek.z - 0.1), rx(-P / 2), () => { k.use('metal', [0.85, 0.87, 0.9]).lathe([[0.03, -0.06], [0.1, -0.03], [0.17, 0.05], [0.18, 0.055], [0.11, -0.05], [0.03, -0.09]], 24); k.use('glow', [0.9, 0.95, 1]).ball(v3(0, 0.02, 0), v3(0.04, 0.05, 0.04), 12, 8); k.use('enamel', BLACK).cyl(v3(0, -0.09, 0), v3(0, -0.24, 0), 0.05, 0.05, 12); k.use('metal', STEEL).box(v3(0.1, -0.16, 0), v3(0.08, 0.025, 0.025), 0.01); });

  // hull: second layer as half shells and plates, patches, an arm that welds, fenders
  if (has('plating')) {
    if (tern) for (const a of [0.62, 2.32, -0.62, -2.32]) { const w = 0.21; k.use('paint', NAVY).torus(1.5, 0.322, 12, 16, undefined, P - a - w, P - a + w); k.use('metal', STEEL); bolts(k, [-w * 0.86, w * 0.86].flatMap((d) => [0.5, 1.3, 2.1, 2.7].map((e) => { const r = 1.5 + 0.325 * Math.cos(e), b = P - a + d; return v3(r * Math.sin(b), 0.325 * Math.sin(e), r * Math.cos(b)); })), 0.02); }
    both((s) => k.at(tern ? v3(s * 0.46, 0.4, 0.06) : v3(s * (m.side.x + 0.015), m.side.y, m.side.z - 0.1), rz(tern ? s * 0.66 : 0), () => { k.use('paint', NAVY).box(v3(), v3(0.022, 0.15, 0.3), 0.015); bolts(k, [-0.25, 0, 0.25].flatMap((z) => [-0.115, 0.115].map((y) => v3(s * 0.024, y, z))), 0.016); }));
  }
  const hl = T('hull'); if (hl) {
    // two strips of sticking plaster, as large as they come
    const strip = (at: V3, q: Quat) => k.at(at, q, () => { k.use('cloth', [0.86, 0.62, 0.45]).box(v3(0, 0, 0), v3(0.2, 0.06, 0.012), 0.012); k.use('cloth', [0.95, 0.9, 0.8]).box(v3(0, 0, 0.006), v3(0.07, 0.045, 0.012), 0.008); k.use('enamel', [0.55, 0.36, 0.25]); for (const e of [-1, 1]) for (let i = 0; i < 6; i++) k.ball(v3(e * (0.1 + (i % 3) * 0.03), i < 3 ? -0.025 : 0.025, 0.012), v3(0.005, 0.005, 0.003), 5, 3); });
    if (tern) for (const [a, e, r] of [[P - 0.27, 0.85, 0.7], [P - 0.27, 0.85, -0.7], [-1.08, 0.9, 0.3]]) { const c = 1.5 + 0.306 * Math.cos(e), n = v3(Math.cos(e) * Math.sin(a), Math.sin(e), Math.cos(e) * Math.cos(a)); strip(v3(c * Math.sin(a), 0.306 * Math.sin(e), c * Math.cos(a)), Quat.look(n.mul(-1)).mul(rz(r))); }
    else both((s) => strip(v3(s * (m.side.x + 0.02), m.side.y + 0.1, s < 0 ? 0.5 : -0.35), ry(s * P / 2).mul(rz(0.45 * s))));
  }
  if (hl > 1) k.at(v3(-m.bottle.x * 0.6, m.fin.y + 0.02, m.fin.z - 0.72), undefined, () => { const a = v3(0, 0.12, 0), b = v3(-0.12, 0.42, 0.14), c = v3(-0.36, 0.36, -0.2); k.use('metal', GUN).cyl(v3(0, -0.12, 0), a, 0.07, 0.06, 14); k.use('paint', AMBER).cyl(a, b, 0.035, 0.03, 10).cyl(b, c, 0.03, 0.024, 10); k.use('metal', STEEL).ball(a, v3(0.05, 0.05, 0.05), 12, 8).ball(b, v3(0.045, 0.045, 0.045), 12, 8).ball(c, v3(0.035, 0.035, 0.035), 10, 7); const t = c.clone().add(v3(-0.05, -0.13, -0.06)); k.use('metal', GUN).cyl(c, t, 0.022, 0.01, 8); k.use('glow', [0.55, 0.85, 1]).ball(t, v3(0.013, 0.013, 0.013), 8, 5); k.use('enamel', BLACK); tube(k, [v3(0.05, 0, 0.02), v3(0.03, 0.3, 0.16), v3(-0.14, 0.5, 0.1), v3(-0.34, 0.41, -0.16)], 0.011, 5); });
  if (hl > 2 && tern) both((s) => { for (const z of [-0.75, 0.85]) { const x = 1.5 + 0.34 - 0.24 * z * z; k.at(v3(s * x, -0.05, z), ry(s * 0.5 * z).mul(rz(P / 2)), () => { k.use('hide', BLACK).torus(0.17, 0.075, 24, 9); for (let i = 0; i < 12; i++) { const a = (i / 12) * P * 2; k.box(v3(Math.sin(a) * 0.245, 0, Math.cos(a) * 0.245), v3(0.014, 0.05, 0.022), 0.005, ry(a)); } }); k.use('cloth', ROPE); for (const e of [-0.05, 0.05]) tube(k, [v3(s * x, 0.1, z + e), v3(s * x * 0.92, 0.27, z * 0.92 + e), v3(s * x * 0.82, 0.315, z * 0.82 + e)], 0.016, 6); } });
  if (has('ram')) k.at(m.nose, undefined, () => { hazard(k, m.bar, 0.085, 0.06, 7); k.use('metal', GUN).box(v3(0, 0, 0.075), v3(m.bar * 1.04, 0.11, 0.03), 0.02); both((s) => { k.at(v3(s * m.bar * 0.42, 0, 0), undefined, () => { k.use('metal', STEEL); coil(k, 0.055, 0.1, 0.5, 5, 0.014); k.use('metal', GUN).cyl(v3(0, 0, 0.1), v3(0, 0, 0.62), 0.025, 0.025, 8); }); }); });

  // behind: gas bottles, battery, magnet, scoops, a second hook
  if (has('tank')) both((s) => k.at(v3(s * m.bottle.x, m.bottle.y, m.bottle.z), rx(-P / 2), () => { k.use('enamel', ORANGE).lathe([[0.001, -0.42], [0.09, -0.4], [0.135, -0.33], [0.135, 0.3], [0.09, 0.39], [0.04, 0.42]], 20); k.use('enamel', WHITE).lathe([[0.1365, 0.1], [0.1365, 0.17]], 20); k.use('metal', BRASS).cyl(v3(0, 0.41, 0), v3(0, 0.5, 0), 0.03, 0.022, 10).torus(0.14, 0.014, 22, 5); k.at(v3(0, 0.5, 0), undefined, () => k.torus(0.05, 0.011, 14, 5)); k.use('enamel', BLACK); tube(k, [v3(0, 0.47, 0), v3(-s * 0.1, 0.52, 0.06), v3(-s * 0.2, 0.4, 0.02)], 0.014, 6); }));
  if (has('reserve')) k.at(v3(-m.box.x, m.box.y, m.box.z), undefined, () => { k.use('enamel', BLACK).box(v3(), v3(0.13, 0.12, 0.19), 0.02); k.use('enamel', MUSTARD).box(v3(0, 0.0, 0), v3(0.134, 0.055, 0.15), 0.006); k.use('metal', STEEL).box(v3(0.06, -0.02, 0), v3(0.12, 0.02, 0.215), 0.01); for (const [z, c] of [[-0.11, RED], [0.11, [0.1, 0.12, 0.3] as Rgb]] as [number, Rgb][]) { k.use('metal', BRASS).cyl(v3(-0.03, 0.12, z), v3(-0.03, 0.16, z), 0.028, 0.024, 10); k.use('enamel', c).ball(v3(-0.03, 0.165, z), v3(0.036, 0.022, 0.036), 10, 6); tube(k, [v3(-0.03, 0.17, z), v3(0.06, 0.25, z * 0.8), v3(0.18, 0.2, z * 0.5)], 0.015, 6); } });
  if (has('magnet')) k.at(v3(m.box.x + 0.12, m.box.y + 0.2, m.box.z + 0.02), rz(-0.3), () => { k.use('enamel', RED).torus(0.17, 0.06, 20, 10, undefined, P * 0.5, P * 1.5); both((s) => { k.use('enamel', RED).cyl(v3(s * 0.17, 0, 0), v3(s * 0.17, 0, 0.1), 0.06, 0.06, 12); k.use('metal', [0.82, 0.84, 0.87]).cyl(v3(s * 0.17, 0, 0.1), v3(s * 0.17, 0, 0.2), 0.061, 0.061, 12); }); k.use('metal', GUN).box(v3(-0.06, -0.12, -0.15), v3(0.05, 0.14, 0.03), 0.012); });
  const th = T('thrust'); if (th) both((s) => k.at(v3(s * m.side.x * 0.86, m.side.y - 0.28 * (tern ? 1 : 0.4), m.side.z + 0.55), undefined, () => { k.use('paint', WHITE).box(v3(0, 0, 0), v3(0.075, 0.075, 0.24), 0.035); k.use('enamel', BLACK).box(v3(0, 0, -0.235), v3(0.058, 0.055, 0.012), 0.005); k.use('metal', STEEL); for (const y of [-0.03, 0, 0.03]) k.box(v3(0, y, -0.25), v3(0.06, 0.005, 0.006), 0.002); k.use('paint', ORANGE).box(v3(0, 0, 0.1), v3(0.078, 0.078, 0.03), 0.02); }));
  if (has('rope')) k.at(m.hook, rz(P / 2), () => { k.use('metal', GOLD).torus(0.2, 0.045, 24, 8, undefined, 0, 4.4); k.use('cloth', GREEN); for (let i = 0; i < 3; i++) { k.push(v3(0.1 + i * 0.03, 0, -0.1)); k.torus(0.14, 0.02, 20, 6); k.pop(); } });
  return k;
}

/** What belongs to every single thruster and swivels with it: a knitted cover, rings, fins. */
export function outfitPod(ship: ShipKind, f: Fitted) {
  const k = new Kit(), [r, l] = AT[ship].pod, t = f.tuned('thrust'); k.uvs = 0.4;
  if (f.has('quiet')) k.at(v3(), rx(P / 2), () => { const n = 9, c = [GREEN, CREAM, GREEN, MUSTARD]; for (let i = 0; i < n; i++) { const y = -l * 1.25 + (i * l * 2) / n; k.push(v3(0, y, 0)); k.use('cloth', c[i % 4]).torus((i === 0 ? r * 0.72 : r) + 0.005, 0.042, 26, 7); k.pop(); } }).at(v3(0, r + 0.06, -l * 0.7), undefined, () => { k.use('cloth', RED).ball(v3(), v3(0.06, 0.06, 0.06), 10, 7); });
  if (t > 1) for (const z of [0.2, 0.32]) k.at(v3(0, 0, l * z * 1.6), rx(P / 2), () => k.use('metal', GOLD).torus(r + 0.03, 0.026, 28, 7));
  if (t > 2) for (let i = 0; i < 3; i++) k.at(v3(0, 0, l * 0.5), rz((i / 3) * P * 2 + P / 2), () => k.use('enamel', RED).push(v3(r, 0, 0), rx(P / 2)).plate([[0, -0.18], [0.17, 0.12], [0.17, 0.3], [0, 0.2]], 0.014).pop());
  return k;
}
/** Changes when something is added, for comparing. */
export const outfitKey = (up: readonly string[], tuned: Record<string, number>) => up.join() + '|' + Object.entries(tuned).map(([k, v]) => k + v).join();
/** Where to look at the newest part from: angle from the nose (negative: from the right), height. was, now: keys from above. */
export function seenFrom(was: string, now: string, twin: boolean): [number, number] | null {
  const a = was.split('|'), b = now.split('|'), old = new Set([...(a[1] ?? '').split(','), ...(a[2] ?? '').split(',')]), n = [...b[1].split(','), ...b[2].split(',')].filter((x) => x && !old.has(x)).pop(); if (a[0] !== b[0] || !n) return null;
  const id = n.replace(/\d+$/, ''), front = -0.55, back = Math.PI - 0.5;
  if (/^magnum/.test(id)) return [-0.5, -0.35];
  if (/^(cutter|skipper|barrel|heatsink|jumper|breaker)/.test(id)) return [front, -0.3];
  if (/^(hound|twin|firecracker|foamer)/.test(id)) return [front, twin ? 0.42 : -0.35];
  if (/^(kite|rope)/.test(id)) return [back, -0.3];
  if (/^flare/.test(id)) return [-0.7, 0.4]; if (/^flash/.test(id)) return [0.7, 0.4];
  if (/^(plating|hull|ram)/.test(id)) return [front, 0.38];
  return /^(tank|reserve|magnet|thrust|quiet)/.test(id) ? [back, 0.42] : null;
}
