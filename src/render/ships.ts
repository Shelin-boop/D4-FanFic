import { Quat, V3, v3 } from '../core/math';
import { dial } from './cockpit-parts';
import { Kit, Rgb } from './kit';
import { circle, rivets, tube } from './foe-models';

// The two ships of the second half. The nose points along -Z, the origin is where the pilot sits.
const STEEL: Rgb = [0.55, 0.57, 0.6], GUN: Rgb = [0.2, 0.21, 0.24], BRASS: Rgb = [0.82, 0.62, 0.3], GOLD: Rgb = [0.95, 0.72, 0.32], CREAM: Rgb = [0.9, 0.85, 0.72], BOTTLE: Rgb = [0.05, 0.22, 0.17], RUBBER: Rgb = [0.05, 0.05, 0.055], AMBER: Rgb = [0.95, 0.6, 0.08];
const ICE: Rgb = [0.62, 0.7, 0.75], SLATE: Rgb = [0.13, 0.17, 0.22], RUST: Rgb = [0.6, 0.16, 0.08];
const P = Math.PI, rx = (a: number) => Quat.axis(1, 0, 0, a), ry = (a: number) => Quat.axis(0, 1, 0, a), rz = (a: number) => Quat.axis(0, 0, 1, a);
type Prof = [number, number][];
const hazard = (k: Kit, c: V3, h: V3, n: number, q?: Quat) => k.at(c, q, () => { for (let i = 0; i < n; i++) { const w = h.x / n; k.use('paint', i % 2 ? RUBBER : AMBER).box(v3(-h.x + w * (2 * i + 1), 0, 0), v3(w, h.y, h.z), 0.012); } });

/** The Drayhorse: the hotel's own tug. Square, green and cream, tires on the flanks, two folding arms, winch and tow eye at the stern (0, -0.7, 2.0). */
export function drayhorse() {
  const k = new Kit(); k.uvs = 0.3;
  // hull: a barge with a cream deck line
  k.use('paint', BOTTLE).box(v3(0, -0.42, 0.05), v3(1.12, 0.5, 1.72), 0.16); k.use('paint', CREAM).box(v3(0, 0.02, 0.05), v3(1.16, 0.055, 1.77), 0.04); k.use('metal', BRASS).box(v3(0, 0.07, 0.05), v3(1.13, 0.012, 1.74), 0.008); for (let i = 0; i < 13; i++) k.use('paint', i % 3 === 1 ? [0.4, 0.24, 0.12] : i % 3 ? [0.34, 0.2, 0.1] : [0.37, 0.22, 0.11]).box(v3(-1.02 + i * 0.17, 0.085, 0.05), v3(0.08, 0.012, 1.68), 0.006);
  k.use('paint', SLATE).box(v3(0, -0.96, 0.1), v3(0.8, 0.09, 1.45), 0.05); for (const s of [-1, 1]) { k.use('metal', GUN).box(v3(s * 0.62, -1.08, 0.1), v3(0.07, 0.07, 1.5), 0.03); }
  // bow: wide bumper with hazard stripes and a tire
  hazard(k, v3(0, -0.36, -1.78), v3(0.98, 0.17, 0.09), 10); k.use('metal', GUN).box(v3(0, -0.36, -1.74), v3(1.06, 0.23, 0.07), 0.04); k.use('metal', STEEL).box(v3(0, -0.72, -1.7), v3(0.9, 0.09, 0.09), 0.03);
  k.at(v3(0, -0.62, -1.86), rx(P / 2), () => k.use('paint', RUBBER).torus(0.23, 0.095, 28, 10));
  // tires along the sides, hanging on ropes
  for (const s of [-1, 1]) for (const z of [-0.95, 0.05, 1.05]) { k.at(v3(s * 1.2, -0.42, z), rz(P / 2), () => { k.use('paint', RUBBER).torus(0.25, 0.105, 28, 10); k.use('paint', [0.1, 0.1, 0.11]); for (let i = 0; i < 14; i++) { const a = (i / 14) * P * 2; k.box(v3(Math.sin(a) * 0.352, 0, Math.cos(a) * 0.352), v3(0.018, 0.075, 0.03), 0.006, ry(a)); } }); k.use('paint', [0.72, 0.62, 0.42]).cyl(v3(s * 1.2, -0.15, z - 0.09), v3(s * 1.15, 0.08, z - 0.13), 0.02, 0.02, 6).cyl(v3(s * 1.2, -0.15, z + 0.09), v3(s * 1.15, 0.08, z + 0.13), 0.02, 0.02, 6); }
  // wheelhouse
  k.use('paint', CREAM).box(v3(0, 0.42, -0.35), v3(0.66, 0.36, 0.72), 0.1); k.use('paint', BOTTLE).box(v3(0, 0.83, -0.38), v3(0.76, 0.055, 0.86), 0.04); k.use('metal', BRASS).box(v3(0, 0.775, -0.38), v3(0.72, 0.015, 0.8), 0.01);
  k.use('glass', [0.08, 0.16, 0.18]).box(v3(0, 0.5, -1.065), v3(0.5, 0.19, 0.03), 0.03); for (const s of [-1, 1]) { k.box(v3(s * 0.655, 0.5, -0.55), v3(0.02, 0.17, 0.3), 0.02); k.at(v3(s * 0.67, 0.48, 0.12), rz(P / 2), () => { k.use('glass', [0.08, 0.16, 0.18]).cyl(v3(0, -0.02, 0), v3(0, 0.01, 0), 0.12, 0.12, 20); k.use('metal', BRASS).torus(0.13, 0.022, 24, 6); }); k.use('metal', BRASS).box(v3(s * 0.17, 0.5, -1.08), v3(0.013, 0.2, 0.02), 0.005); }
  k.use('metal', BRASS).box(v3(0, 0.695, -1.07), v3(0.52, 0.016, 0.03), 0.006).box(v3(0, 0.305, -1.07), v3(0.52, 0.016, 0.03), 0.006);
  // roof: two work lamps, horn, small bell, amber light
  for (const s of [-1, 1]) { k.use('paint', GUN).cyl(v3(s * 0.42, 0.99, -1.0), v3(s * 0.42, 0.99, -1.18), 0.1, 0.13, 18); k.use('metal', STEEL).cyl(v3(s * 0.42, 0.87, -1.05), v3(s * 0.42, 0.95, -1.05), 0.03, 0.03, 8); k.use('glow', [1, 0.9, 0.7]).ball(v3(s * 0.42, 0.99, -1.17), v3(0.11, 0.11, 0.03), 16, 6); k.use('metal', GUN).at(v3(s * 0.42, 0.99, -1.18), rx(P / 2), () => k.torus(0.13, 0.014, 20, 5)); }
  k.use('metal', GOLD).cyl(v3(0.1, 0.95, -0.55), v3(0.1, 0.95, -0.95), 0.025, 0.07, 14); k.cyl(v3(-0.08, 0.95, -0.55), v3(-0.08, 0.95, -0.86), 0.022, 0.06, 14); k.use('metal', GUN).lathe([[0.1, 0.87], [0.1, 0.92]], 14); k.at(v3(0, 0, -0.1), undefined, () => { k.use('metal', GUN).lathe([[0.1, 0.88], [0.105, 0.94]], 16); k.use('glow', [1, 0.55, 0.08]).lathe([[0.09, 0.94], [0.09, 1.05], [0.05, 1.11], [0.001, 1.12]], 16); });
  // funnel with the hotel crest, two stacks
  k.use('paint', BOTTLE).at(v3(0, 0.08, 0.82), rx(0.1), () => { k.lathe([[0.36, 0], [0.35, 0.55]], 26); k.use('paint', CREAM).lathe([[0.352, 0.55], [0.345, 0.78]], 26); k.use('paint', BOTTLE).lathe([[0.346, 0.78], [0.35, 1.0]], 26); k.use('metal', BRASS).torus(0.352, 0.02, 28, 6); k.at(v3(0, 0.55, 0), undefined, () => k.torus(0.356, 0.018, 28, 6)); k.at(v3(0, 1.0, 0), undefined, () => k.torus(0.345, 0.03, 28, 6)); k.use('paint', RUBBER).lathe([[0.33, 1.0], [0.3, 0.7], [0.001, 0.68]], 20); });
  for (const s of [-1, 1]) k.at(v3(s * 0.352, 0.74, 0.745), rz(-s * P / 2), () => k.use('metal', GOLD).lathe([[0.1, 0.0], [0.105, 0.012], [0.09, 0.03], [0.055, 0.065], [0.001, 0.08]], 18));
  // folding arms: shoulder, elbow, wrist with cutter and grab
  for (const s of [-1, 1]) {
    k.use('metal', GUN).cyl(v3(s * 0.95, 0.12, -0.95), v3(s * 1.4, 0.12, -0.95), 0.17, 0.17, 20); k.use('metal', BRASS).cyl(v3(s * 1.4, 0.12, -0.95), v3(s * 1.43, 0.12, -0.95), 0.1, 0.09, 16);
    k.use('paint', AMBER).box(v3(s * 1.28, -0.1, -0.58), v3(0.1, 0.13, 0.5), 0.05, rx(0.42)); k.use('metal', STEEL).cyl(v3(s * 1.28, 0.1, -0.6), v3(s * 1.28, -0.12, -0.12), 0.035, 0.035, 10); k.use('metal', GUN).cyl(v3(s * 1.28, 0.02, -0.77), v3(s * 1.28, 0.1, -0.55), 0.05, 0.05, 10);
    k.use('metal', GUN).cyl(v3(s * 1.15, -0.32, -0.16), v3(s * 1.41, -0.32, -0.16), 0.15, 0.15, 18); k.use('paint', AMBER).box(v3(s * 1.28, -0.5, -0.8), v3(0.085, 0.1, 0.62), 0.04, rx(-0.24)); k.use('metal', STEEL); tube(k, [v3(s * 1.38, -0.3, -0.2), v3(s * 1.42, -0.42, -0.7), v3(s * 1.38, -0.6, -1.25)], 0.022, 7);
    k.use('metal', GUN).cyl(v3(s * 1.28, -0.65, -1.36), v3(s * 1.28, -0.67, -1.6), 0.13, 0.11, 18); for (let i = 0; i < 3; i++) k.at(v3(s * 1.28, -0.67, -1.6), rz((i / 3) * P * 2), () => { k.use('metal', STEEL).box(v3(0, 0.12, -0.13), v3(0.035, 0.025, 0.15), 0.012, rx(0.3)); k.box(v3(0, 0.13, -0.34), v3(0.03, 0.02, 0.1), 0.01, rx(-0.5)); }); k.use('metal', GUN).cyl(v3(s * 1.28, -0.67, -1.6), v3(s * 1.28, -0.67, -1.86), 0.045, 0.036, 12); k.use('glow', [0.3, 1, 0.85]).cyl(v3(s * 1.28, -0.67, -1.85), v3(s * 1.28, -0.67, -1.875), 0.03, 0.03, 10);
  }
  // Gauss gun under the bow
  k.use('metal', GUN).box(v3(0, -1.06, -1.05), v3(0.13, 0.1, 0.9), 0.03); k.use('metal', GOLD); for (let i = 0; i < 6; i++) k.at(v3(0, -1.06, -1.85 + i * 0.24), rx(P / 2), () => k.torus(0.15, 0.035, 14, 6)); k.use('glow', [0.35, 0.75, 1]).box(v3(0, -1.06, -1.965), v3(0.05, 0.05, 0.03), 0.01);
  // stern: winch drum with rope, frame and the tow eye
  k.use('metal', GUN).box(v3(-0.44, 0.24, 1.45), v3(0.05, 0.22, 0.2), 0.03).box(v3(0.44, 0.24, 1.45), v3(0.05, 0.22, 0.2), 0.03); k.use('metal', STEEL).cyl(v3(-0.42, 0.3, 1.45), v3(0.42, 0.3, 1.45), 0.08, 0.08, 14); k.use('paint', [0.72, 0.62, 0.42]); for (let i = 0; i < 11; i++) k.at(v3(-0.35 + i * 0.07, 0.3, 1.45), rz(P / 2), () => k.torus(0.13, 0.04, 20, 6)); tube(k, [v3(0.05, 0.3, 1.62), v3(0.02, -0.1, 1.86), v3(0, -0.52, 1.95)], 0.032, 7);
  k.use('metal', GUN).box(v3(0, -0.7, 1.82), v3(0.3, 0.16, 0.1), 0.05); k.use('metal', GOLD).at(v3(0, -0.7, 2.0), rz(P / 2), () => k.torus(0.15, 0.042, 22, 8)); hazard(k, v3(0, -0.15, 1.79), v3(0.92, 0.1, 0.03), 12);
  // lights: red left, green right
  k.use('glow', [1, 0.12, 0.05]).ball(v3(-1.17, 0.16, -1.35), v3(0.05, 0.05, 0.07), 10, 6); k.use('glow', [0.1, 1, 0.3]).ball(v3(1.17, 0.16, -1.35), v3(0.05, 0.05, 0.07), 10, 6);
  k.use('metal', BRASS); rivets(k, [-1, 1].flatMap((s) => Array.from({ length: 12 }, (_, i) => v3(s * 1.125, -0.1, -1.5 + i * 0.28))), 0.022); for (const s of [-1, 1]) { tube(k, [v3(s * 1.05, 0.08, -1.5), v3(s * 1.05, 0.34, -1.5), v3(s * 0.55, 0.34, -1.68), v3(0, 0.34, -1.72)], 0.018, 6); tube(k, [v3(s * 1.05, 0.08, 1.6), v3(s * 1.05, 0.34, 1.6), v3(s * 1.05, 0.34, 0.5), v3(s * 1.05, 0.08, 0.5)], 0.018, 6); }
  return k;
}
/** Engine of the Drayhorse, two of them at the stern and one below. */
export function drayPod() {
  const k = new Kit(); k.uvs = 0.4; k.at(v3(), rx(P / 2), () => { k.use('paint', BOTTLE).lathe([[0.001, -0.62], [0.24, -0.58], [0.36, -0.4], [0.38, 0.12]], 24); k.use('paint', CREAM).lathe([[0.384, 0.02], [0.386, 0.12]], 24); k.use('metal', STEEL).lathe([[0.36, 0.12], [0.34, 0.32], [0.4, 0.5], [0.36, 0.52], [0.26, 0.3]], 24); k.use('metal', GUN).lathe([[0.26, 0.3], [0.001, 0.26]], 18); k.use('glow', [1, 0.62, 0.25]).lathe([[0.27, 0.36], [0.001, 0.32]], 18); k.use('metal', BRASS).at(v3(0, -0.38, 0), undefined, () => k.torus(0.372, 0.018, 26, 6)); });
  for (let i = 0; i < 6; i++) k.at(v3(), rz((i / 6) * P * 2), () => k.use('metal', GUN).box(v3(0, 0.3, 0.42), v3(0.012, 0.05, 0.12), 0.005)); return k;
}

/** The Darter: spare ship of the old research station. Flat like a ray, split tail, faded paint, hardly any armor. */
export function darter() {
  const k = new Kit(); k.uvs = 0.3;
  // body built from cross sections: x half width, y top, y bottom at z
  const S: [number, number, number, number][] = [[-2.0, 0.02, 0.0, -0.03], [-1.75, 0.16, 0.07, -0.09], [-1.3, 0.3, 0.17, -0.15], [-0.7, 0.42, 0.27, -0.2], [0.0, 0.5, 0.3, -0.23], [0.7, 0.46, 0.25, -0.21], [1.25, 0.34, 0.17, -0.15]], N = 20;
  const pt = (i: number, a: number) => { const [z, w, t, b] = S[i], c = Math.cos(a), s = Math.sin(a), y0 = -0.04; return v3(Math.sign(c) * Math.pow(Math.abs(c), 0.8) * w, y0 + (s > 0 ? (t - y0) * Math.pow(s, 0.85) : (y0 - b) * -Math.pow(-s, 0.8)), z); };
  const nm = (i: number, a: number) => { const e = 0.05, u = pt(i, a + e).sub(pt(i, a - e)), d = pt(Math.min(S.length - 1, i + 1), a).sub(pt(Math.max(0, i - 1), a)); return d.cross(u).mul(-1).norm(); };
  for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < N; j++) { const A = (j / N) * P * 2, B = ((j + 1) / N) * P * 2, m = (A + B) / 2; k.use('paint', Math.sin(m) < -0.25 ? SLATE : i === 1 && Math.sin(m) > 0.2 ? RUST : ICE); k.quad(pt(i, A), pt(i, B), pt(i + 1, B), pt(i + 1, A), [nm(i, A), nm(i, B), nm(i + 1, B), nm(i + 1, A)]); }
  for (let j = 0; j < N; j++) k.use('metal', GUN).tri(v3(0, 0, 1.25), pt(6, (j / N) * P * 2), pt(6, ((j + 1) / N) * P * 2));
  // wings of a ray, with a darker edge and a thin panel line
  for (const s of [-1, 1]) {
    const wing = (o: Prof, y: number, h: number, c: Rgb) => k.at(v3(0, y, 0), rx(P / 2), () => { const l = o.map(([x, z]) => [s * x, z] as [number, number]); k.use('paint', c).plate(s > 0 ? l : l.reverse(), h); });
    k.at(v3(0, 0, 0), rz(s * 0.1), () => { wing([[0.3, 1.1], [0.32, -0.95], [0.75, -0.55], [1.62, 0.35], [1.72, 0.62], [1.2, 0.78], [0.8, 1.35]], -0.03, 0.035, ICE); wing([[1.05, 0.42], [1.1, -0.12], [1.62, 0.35], [1.72, 0.62], [1.2, 0.76]], -0.03, 0.043, RUST); wing([[0.34, -0.96], [0.36, -1.02], [0.8, -0.6], [1.68, 0.32], [1.62, 0.36], [0.75, -0.54]], -0.03, 0.05, SLATE); k.use('paint', SLATE); for (const z of [0.05, 0.5]) k.box(v3(s * 0.8, 0.006, z), v3(0.34, 0.004, 0.008), 0.002); k.box(v3(s * 0.62, 0.006, 0.28), v3(0.008, 0.004, 0.55), 0.002); k.use('glow', s < 0 ? [1, 0.12, 0.05] : [0.1, 1, 0.3]).ball(v3(s * 1.7, -0.03, 0.55), v3(0.03, 0.03, 0.07), 8, 5); });
    // split tail
    k.at(v3(s * 0.42, 0.06, 1.15), ry(s * 0.14).mul(rz(-s * 0.55)), () => { k.at(v3(), rz(P / 2).mul(rx(0)), () => { k.at(v3(), rx(P / 2), () => { k.use('paint', ICE); k.push(v3(0, 0, 0), ry(0)); k.plate([[-0.02, -0.3], [0.1, -0.32], [0.95, 0.5], [1.0, 0.95], [0.82, 0.9], [0.0, 0.32]].map(([a, b]) => [a, b]) as Prof, 0.022); k.use('paint', RUST).plate([[0.62, 0.19], [0.95, 0.5], [1.0, 0.95], [0.82, 0.9], [0.55, 0.7]], 0.028); k.pop(); }); }); });
    // intakes and a thin gun on each side
    k.use('metal', GUN).box(v3(s * 0.52, 0.06, -0.35), v3(0.13, 0.085, 0.22), 0.04); k.use('paint', RUBBER).box(v3(s * 0.52, 0.06, -0.565), v3(0.1, 0.058, 0.012), 0.004); k.use('metal', STEEL).box(v3(s * 0.52, 0.06, -0.575), v3(0.1, 0.006, 0.01), 0.002); k.use('metal', GUN).cyl(v3(s * 0.36, -0.16, -0.55), v3(s * 0.36, -0.16, -1.5), 0.045, 0.028, 12); k.use('glow', [0.3, 1, 0.85]).cyl(v3(s * 0.36, -0.16, -1.495), v3(s * 0.36, -0.16, -1.51), 0.018, 0.018, 8);
  }
  // canopy with frame
  k.use('glass', [0.05, 0.12, 0.17]).ball(v3(0, 0.2, -0.55), v3(0.27, 0.27, 0.78), 24, 10, 0, 1); k.use('metal', GUN); for (const z of [-0.85, -0.35]) { const w = Math.sqrt(1 - ((z + 0.55) / 0.78) ** 2); k.at(v3(0, 0.2, z), rx(P / 2), () => k.torus(0.272 * w, 0.013, 20, 5, undefined, P / 2, P * 1.5)); } k.box(v3(0, 0.205, -0.55), v3(0.275, 0.014, 0.6), 0.01);
  // spine, antenna, stencil stripes, one bulb that still works
  k.use('paint', SLATE).box(v3(0, 0.3, 0.55), v3(0.07, 0.05, 0.5), 0.03); k.use('metal', STEEL).cyl(v3(0.12, 0.28, 0.4), v3(0.16, 0.75, 0.62), 0.01, 0.005, 6); k.use('paint', [0.85, 0.85, 0.8]); for (let i = 0; i < 4; i++) k.box(v3(-0.3 + i * 0.07, 0.262, 0.25), v3(0.018, 0.006, 0.1), 0.002); k.use('glow', [1, 0.75, 0.4]).ball(v3(0, -0.02, -1.93), v3(0.055, 0.03, 0.05), 10, 6);
  k.use('metal', STEEL); rivets(k, circle(16, 0.5, 0, 0.1).filter((p) => Math.abs(p.x) > 0.2).map((p) => v3(p.x * 0.78, 0.22, p.z * 1.4 + 0.2)), 0.012);
  return k;
}
export function darterPod() {
  const k = new Kit(); k.uvs = 0.5; k.at(v3(), rx(P / 2), () => { k.use('paint', SLATE).lathe([[0.02, -0.6], [0.12, -0.45], [0.17, -0.1], [0.165, 0.2]], 18); k.use('metal', STEEL).lathe([[0.165, 0.2], [0.14, 0.42], [0.115, 0.42], [0.1, 0.2]], 18); k.use('glow', [0.45, 0.75, 1]).lathe([[0.11, 0.28], [0.001, 0.22]], 14); }); return k;
}

/* ---------------------------------------------------------------- cockpits, in camera space like the one of the Tern: the screens sit at the same places */
/** Bent frames of a glass canopy that somebody has repaired with tape, and the flat nose in front of it. */
export function darterCockpit() {
  const k = new Kit(); k.uvs = 1.1; const hull: Rgb = [0.16, 0.19, 0.22];
  k.use('enamel', hull).box(v3(0, -0.7, -0.86), v3(1.1, 0.09, 0.24), 0.03, rx(0.25)); k.box(v3(0, -0.52, -1.1), v3(0.86, 0.1, 0.04), 0.03, rx(-0.35)); k.box(v3(0, -0.4, -0.98), v3(0.28, 0.12, 0.03), 0.02, rx(-0.5));
  for (const s of [-1, 1]) {
    k.use('enamel', hull).box(v3(s * 0.56, -0.44, -0.98), v3(0.23, 0.12, 0.03), 0.02, ry(-s * 0.32).mul(rx(-0.42)));
    // two thin frames close to the head, one far in front
    k.use('metal', GUN); tube(k, [v3(s * 1.02, -0.45, -0.95), v3(s * 0.98, 0.05, -1.0), v3(s * 0.78, 0.42, -1.05), v3(s * 0.42, 0.66, -1.08), v3(0, 0.74, -1.1)], 0.017, 7); tube(k, [v3(s * 0.62, -0.86, -1.7), v3(s * 0.63, -0.42, -1.75), v3(s * 0.6, -0.12, -1.78), v3(s * 0.44, 0.16, -1.82), v3(s * 0.2, 0.3, -1.85), v3(0, 0.34, -1.86)], 0.015, 7);
    k.use('metal', STEEL); rivets(k, [v3(s * 1.0, -0.2, -0.965), v3(s * 0.99, -0.02, -0.98), v3(s * 0.88, 0.24, -1.01), v3(s * 0.6, 0.55, -1.05)], 0.008);
    // toggles with a bit of paint left
    for (let i = 0; i < 5; i++) { k.use('metal', STEEL).cyl(v3(s * (0.36 + i * 0.05), -0.575, -0.87), v3(s * (0.36 + i * 0.05), -0.545, -0.86 + (i % 2) * 0.02), 0.006, 0.008, 7); k.use('glow', i === 1 ? [1, 0.55, 0.1] : [0.12, 0.3, 0.22]).ball(v3(s * (0.36 + i * 0.05), -0.572, -0.9), v3(0.007, 0.007, 0.007), 6, 4); }
    // the front edge of the wings
    k.use('enamel', ICE); const w = [v3(s * 0.62, -0.78, -1.35), v3(s * 1.45, -0.82, -0.55), v3(s * 1.45, -0.86, -0.3), v3(s * 0.62, -0.84, -0.5)]; if (s > 0) k.quad(w[3], w[2], w[1], w[0]); else k.quad(w[0], w[1], w[2], w[3]); k.use('enamel', RUST); const r = [v3(s * 1.15, -0.8, -0.85), v3(s * 1.45, -0.815, -0.555), v3(s * 1.45, -0.83, -0.42), v3(s * 1.15, -0.82, -0.7)]; if (s > 0) k.quad(r[3], r[2], r[1], r[0]); else k.quad(r[0], r[1], r[2], r[3]);
  }
  // one instrument from another ship, held with tape, and a strip of leather to rest the hand on
  k.at(v3(0.905, -0.44, -0.99), ry(-0.42).mul(rx(1.08)), () => { k.use('metal', GUN).box(v3(0, -0.03, 0.005), v3(0.075, 0.02, 0.075), 0.012); dial(k, [1.2, 3]); k.use('cloth', [0.72, 0.7, 0.62]); for (const [x, z, a] of [[-0.062, -0.04, 0.5], [0.06, 0.045, 0.6], [0.058, -0.05, -0.7]]) k.at(v3(x, 0.013, z), ry(a), () => k.box(v3(), v3(0.026, 0.006, 0.009), 0.002)); });
  // long spar between the frames, tape around it
  k.use('metal', GUN).cyl(v3(0, 0.74, -1.1), v3(0, 0.34, -1.86), 0.013, 0.013, 7); k.use('cloth', [0.72, 0.7, 0.62]).cyl(v3(0, 0.6, -1.365), v3(0, 0.56, -1.44), 0.021, 0.021, 9); k.at(v3(0.93, 0.15, -1.012), rz(0.5), () => k.box(v3(0, 0, 0), v3(0.026, 0.05, 0.024), 0.01)); k.at(v3(-0.985, -0.03, -0.99), rz(-0.1), () => k.box(v3(0, 0, 0), v3(0.025, 0.035, 0.024), 0.01));
  // nose
  k.use('enamel', ICE); const n = [[0.42, -0.74, -1.15], [0.3, -0.76, -1.75], [0.12, -0.8, -2.25], [0.01, -0.84, -2.5]]; for (let i = 0; i < 3; i++) { const [a, b, c] = n[i], [d, e, f] = n[i + 1]; k.use('enamel', i === 1 ? RUST : ICE); k.quad(v3(-a, b, c), v3(a, b, c), v3(d, e, f), v3(-d, e, f)); for (const s of [-1, 1]) { const q = [v3(s * a, b, c), v3(s * (a + 0.12), b - 0.14, c), v3(s * (d + 0.1), e - 0.12, f), v3(s * d, e, f)]; if (s > 0) k.quad(q[0], q[1], q[2], q[3]); else k.quad(q[3], q[2], q[1], q[0]); } }
  return k;
}
/** A wheelhouse: thick posts, wooden dashboard, brass, a small bell under the roof and the yellow bumper far below. */
/** where the mug stands */
export const MUG = v3(-0.34, -0.33, -1.16);
/** Coffee for a long tow. */
export function mug() {
  const k = new Kit(); k.uvs = 2; k.use('enamel', [0.88, 0.87, 0.82]).lathe([[0.0001, -0.055], [0.045, -0.055], [0.05, -0.05], [0.052, 0.045], [0.0545, 0.05], [0.049, 0.05], [0.047, 0.044], [0.046, -0.03], [0.0001, -0.03]], 30); k.use('enamel', BOTTLE).at(v3(0, 0.0495, 0), undefined, () => k.torus(0.0517, 0.0036, 30, 6)); k.use('enamel', [0.88, 0.87, 0.82]); tube(k, [v3(0.05, 0.03, 0), v3(0.082, 0.03, 0), v3(0.09, 0, 0), v3(0.075, -0.03, 0), v3(0.05, -0.034, 0)], 0.0065, 8); k.use('metal', GUN).box(v3(0.035, -0.02, 0.039), v3(0.009, 0.006, 0.004), 0.002, ry(0.7)); return k;
}
export function drayCockpit() {
  const k = new Kit(); k.uvs = 0.9; const wood: Rgb = [0.34, 0.17, 0.08];
  k.use('hide', wood).box(v3(0, -0.72, -0.86), v3(1.45, 0.11, 0.3), 0.04, rx(0.22)); k.use('metal', BRASS).box(v3(0, -0.6, -1.13), v3(1.4, 0.016, 0.016), 0.007);
  k.use('enamel', BOTTLE).box(v3(0, -0.52, -1.14), v3(1.12, 0.09, 0.05), 0.03, rx(-0.3)); k.box(v3(0, -0.4, -0.98), v3(0.29, 0.13, 0.03), 0.02, rx(-0.5)); k.use('metal', BRASS); for (const s of [-1, 1]) for (const y of [-0.5, -0.3]) k.ball(v3(s * 0.275, y, -0.955 + (y + 0.3) * 0.5), v3(0.01, 0.01, 0.006), 8, 4);
  // roof beam with a rail of rivets, bell and lamp cord
  k.use('enamel', BOTTLE).box(v3(0, 0.74, -1.18), v3(1.4, 0.07, 0.07), 0.03); k.use('enamel', CREAM).box(v3(0, 0.665, -1.17), v3(1.3, 0.012, 0.06), 0.005); k.use('metal', BRASS); rivets(k, Array.from({ length: 15 }, (_, i) => v3(-1.12 + i * 0.16, 0.725, -1.107)), 0.01);
  for (const s of [-1, 1]) {
    k.use('enamel', BOTTLE).box(v3(s * 0.56, -0.44, -0.98), v3(0.23, 0.13, 0.03), 0.02, ry(-s * 0.32).mul(rx(-0.42)));
    // corner posts and one slim bar, straight like in a real wheelhouse
    k.use('enamel', BOTTLE).box(v3(s * 1.16, 0.05, -1.14), v3(0.055, 0.72, 0.055), 0.022, rz(s * 0.05)); k.use('enamel', CREAM).box(v3(s * 1.1, 0.05, -1.12), v3(0.008, 0.68, 0.05), 0.003, rz(s * 0.05)); k.use('metal', BRASS); rivets(k, Array.from({ length: 7 }, (_, i) => v3(s * (1.165 - (-0.38 + i * 0.16) * 0.05), -0.38 + i * 0.16, -1.082)), 0.009);
    // speaking tube, gauge and valve wheels
    k.at(v3(s * 0.9, -0.47, -0.96), rx(0.95), () => { k.use('hide', wood).box(v3(0, -0.04, 0), v3(0.09, 0.024, 0.09), 0.02); dial(k, s < 0 ? [1.2, 3] : [0.7, 3]); });
    k.use('metal', GUN).cyl(v3(s * 1.02, -0.6, -0.9), v3(s * 1.02, -0.5, -0.92), 0.008, 0.008, 6); k.use('enamel', RUST).at(v3(s * 1.02, -0.5, -0.92), undefined, () => { k.torus(0.05, 0.009, 20, 6); for (let i = 0; i < 3; i++) k.at(v3(), ry((i / 3) * P), () => k.box(v3(), v3(0.046, 0.004, 0.005), 0.002)); });
    for (let i = 0; i < 4; i++) k.use(i % 2 ? 'metal' : 'glow', i % 2 ? BRASS : i ? [0.2, 1, 0.5] : [1, 0.6, 0.1]).box(v3(s * (0.31 + i * 0.012), -0.52 - i * 0.03, -0.93), v3(0.01, 0.01, 0.012), 0.003);
  }
  // a rag over the rail behind the screens, a shelf with a lip
  k.use('hide', wood).box(v3(0, -0.43, -1.24), v3(1.2, 0.02, 0.12), 0.012); k.use('metal', BRASS); tube(k, [v3(-1.18, -0.385, -1.34), v3(1.18, -0.385, -1.34)], 0.007, 8); for (const x of [-1.1, -0.55, 0, 0.55, 1.1]) k.cyl(v3(x, -0.415, -1.34), v3(x, -0.385, -1.34), 0.005, 0.005, 7);
  k.use('cloth', [0.55, 0.12, 0.08]); for (let i = 0; i < 7; i++) k.box(v3(0.72 + i * 0.021, -0.405 - (i % 2) * 0.004, -1.33 + (i % 3) * 0.003), v3(0.0115, 0.034 + (i % 3) * 0.005, 0.006), 0.004, rz((i - 3) * 0.02));
  // deck, railing and bumper
  k.use('enamel', CREAM).box(v3(0, -1.12, -1.75), v3(1.15, 0.035, 0.62), 0.02); k.use('enamel', BOTTLE).box(v3(0, -1.2, -1.75), v3(1.2, 0.06, 0.66), 0.03); k.use('metal', BRASS); tube(k, [v3(-1.05, -1.08, -1.4), v3(-1.05, -0.86, -1.45), v3(-0.62, -0.86, -2.2), v3(0.62, -0.86, -2.2), v3(1.05, -0.86, -1.45), v3(1.05, -1.08, -1.4)], 0.018, 8); for (const x of [-0.62, 0, 0.62]) k.cyl(v3(x, -0.86, -2.2), v3(x, -1.1, -2.2), 0.014, 0.014, 6);
  hazard(k, v3(0, -1.08, -2.42), v3(1.0, 0.13, 0.06), 10);
  return k;
}

/* ---------------------------------------------------------------- Kite */
/** The missile you steer: cloth fins like a real kite, a camera in the nose, a tail with bows. Nose along -Z, 1.3 m without the tail. */
export function kite() {
  const k = new Kit(); k.uvs = 0.8; const RED: Rgb = [0.78, 0.09, 0.07], YEL: Rgb = [0.95, 0.68, 0.12];
  k.at(v3(), rx(-P / 2), () => { k.use('paint', CREAM).lathe([[0.07, -0.55], [0.11, -0.45], [0.125, 0.1], [0.12, 0.36]], 18); k.use('paint', RED).lathe([[0.1265, -0.1], [0.1275, -0.09], [0.1275, 0.05], [0.1265, 0.06]], 18); k.use('metal', GUN).lathe([[0.12, 0.36], [0.135, 0.38], [0.135, 0.52], [0.11, 0.56], [0.085, 0.54]], 18); k.use('metal', STEEL).lathe([[0.05, -0.62], [0.085, -0.6], [0.07, -0.55]], 14); });
  // the camera: lens, small red light
  k.use('metal', GOLD).at(v3(0, 0, -0.55), rx(P / 2), () => k.torus(0.092, 0.012, 20, 6)); k.use('glow', [0.35, 0.8, 1]).ball(v3(0, 0, -0.515), v3(0.05, 0.05, 0.02), 12, 5); k.use('glass', [0.05, 0.12, 0.17]).ball(v3(0, 0, -0.52), v3(0.085, 0.085, 0.05), 16, 7); k.use('glow', [1, 0.12, 0.05]).ball(v3(0, 0.135, -0.44), v3(0.014, 0.014, 0.014), 7, 5);
  // cloth on two sticks, front and back side
  for (let i = 0; i < 4; i++) k.at(v3(0, 0, 0.12), rz((i * P) / 2 + P / 4), () => { const a = v3(0.1, 0, -0.42), b = v3(0.4, 0, 0.0), c = v3(0.1, 0, 0.42), n = v3(0, 1, 0), m = v3(0, -1, 0); k.use('paint', i % 2 ? YEL : RED).tri(a, c, b, n, n, n); k.tri(a, b, c, m, m, m); k.use('paint', [0.45, 0.3, 0.16]).cyl(v3(0.08, 0, 0), v3(0.41, 0, 0), 0.009, 0.007, 6); k.use('metal', GOLD).ball(v3(0.41, 0, 0), v3(0.014, 0.014, 0.014), 7, 4); });
  // tail with four bows
  const t = Array.from({ length: 9 }, (_, i) => v3(Math.sin(i * 0.9) * 0.045, Math.cos(i * 1.1) * 0.04 - 0.02, 0.62 + i * 0.11)); k.use('paint', [0.72, 0.62, 0.42]); tube(k, t, 0.006, 5);
  for (const [j, i] of [2, 4, 6, 8].entries()) k.at(t[i], rz(j * 0.7), () => { k.use('paint', [RED, YEL, BOTTLE, RED][j]); for (const s of [-1, 1]) { const a = v3(0, 0, 0), b = v3(s * 0.085, 0.045, 0.01), c = v3(s * 0.085, -0.045, -0.01), n = v3(0, 0, 1), m = v3(0, 0, -1); k.tri(a, b, c, n, n, n); k.tri(a, c, b, m, m, m); } k.ball(v3(), v3(0.016, 0.016, 0.016), 7, 4); });
  return k;
}
/** One Kite in a wooden crate frame. */
export function kiteBox() {
  const k = kite(); k.uvs = 0.6; for (const s of [-1, 1]) for (const u of [-1, 1]) { k.use('paint', [0.5, 0.33, 0.17]).box(v3(s * 0.46, u * 0.46, 0), v3(0.035, 0.035, 0.7), 0.01).box(v3(s * 0.46, 0, u * 0.66), v3(0.035, 0.48, 0.035), 0.01).box(v3(0, s * 0.46, u * 0.66), v3(0.48, 0.035, 0.035), 0.01); k.use('metal', BRASS); for (const z of [-0.66, 0.66]) k.box(v3(s * 0.46, u * 0.46, z), v3(0.045, 0.045, 0.045), 0.012); }
  k.use('glow', [1, 0.7, 0.25]).box(v3(0, -0.47, 0), v3(0.42, 0.012, 0.03), 0.006).box(v3(0, 0.47, 0), v3(0.42, 0.012, 0.03), 0.006); return k;
}
