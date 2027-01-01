import { LOOSE } from './laundry-robes';
import { Quat, Rng, V3, cross, v3 } from '../core/math';
import { BOIL, END, ROBES, ROBE_R, SORT, WASH } from './laundry-route';
import { isProp } from './props';
import type { PropDef, RGB } from './types';

// Furniture of chapter 3. Own models: tools/props/laundry.ts, all others: tools/props/models.ts
const TAU = Math.PI * 2, H = Math.PI / 2;

/** loose: places on the hills of washing, where pieces lie that fly away when something explodes */
export function props(loose: { p: V3; n: V3 }[], hooks: { p: V3; n: V3; what: string }[]): PropDef[] {
  const o: PropDef[] = [], r = new Rng(63);
  const put = (m: string, x: number, y: number, z: number, yaw = 0, more: Partial<PropDef> = {}) => { o.push({ m, p: v3(x, y, z), yaw, ...more }); };
  const turn = (a = 0.35) => r.range(-a, a);
  // This is a laundry for a very large hotel: carts, tables and drums are K times as big as usual
  const K = 1.7, big = { s: K };
  /** steel table with folded washing */
  const table = (x: number, y: number, z: number, yaw: number, what: string[]) => { put('steeltable', x, y, z, yaw, big); what.forEach((m, i) => { const k = (i - (what.length - 1) / 2) * 0.56 * K; put(m, x + Math.cos(yaw) * k, y + 0.903 * K, z - Math.sin(yaw) * k, yaw + turn(0.2), big); }); };
  const board = (x: number, y: number, z: number, yaw: number) => { put('ironboard', x, y, z, yaw, big); put('flatiron', x + Math.cos(yaw) * -0.35 * K, y + 0.906 * K, z + Math.sin(yaw) * 0.35 * K, yaw + H + turn(0.6), big); };
  const drums = (x: number, y: number, z: number, n: number, yaw = 0) => { const d = 0.54 * K; for (let i = 0; i < n; i++) put('soapdrum', x + Math.cos(yaw) * i * d, y, z - Math.sin(yaw) * i * d, r.range(0, 6), { s: K, tint: i % 3 === 1 ? [1.6, 0.6, 0.5] : undefined }); for (let i = 0; i < n - 1; i++) put('soapdrum', x + Math.cos(yaw) * (i + 0.5) * d, y + 0.714 * K, z - Math.sin(yaw) * (i + 0.5) * d, r.range(0, 6), big); put(r.next() < 0.5 ? 'soapbox' : 'jug', x + Math.cos(yaw) * d, y + 1.43 * K, z - Math.sin(yaw) * d, yaw + turn(1), big); };
  const carts = (x: number, y: number, z: number, n: number, dx: number, dz: number) => { const yaw = Math.atan2(-dz, dx); for (let i = 0; i < n; i++) put('linencart', x + (dx * i + turn(0.12)) * K, y, z + (dz * i + turn(0.12)) * K, yaw + turn(0.12), big); };

  /* ------------------------------------------------------------ sorting hall */
  {
    const y = SORT.y0, sets = [['towels', 'towelsB', 'towelsC'], ['towelRolls', 'towels'], ['towelsC', 'soapbox', 'towels'], ['towelsB', 'flatiron', 'towelsB']];
    for (let i = 0; i < 6; i++) table(-14 + i * 3.5 + (i > 2 ? 3.4 : 0), y, 32.6, Math.PI, sets[i % 4]);
    for (let i = 0; i < 4; i++) { board(-5 + i * 3.4, y, 12.6, turn(0.12)); board(-5.8 + i * 3.4, y, 17, turn(0.12)); put('washbasket', -3.6 + i * 3.4, y, 14.8, turn(3), big); }
    carts(-14, y, 9, 4, 0, 1.35); carts(3, y, 6.5, 3, 1.35, 0.1); carts(11, y, -9, 3, 1.3, -0.3); carts(-7, y, -11, 2, 1.4, 0.4); carts(1, y, -17, 3, 0.3, -1.3); carts(10, y, -30.8, 3, 1.35, 0);
    for (const z of [-8, -10.9, -13.8]) put('robeRack', 31, y, z, H + turn(0.06), { s: 1.5 });
    for (let i = 0; i < 3; i++) put('smallwasher', -31.6, y, 6.1 + i * 0.68, H, { id: 'wash' + i }); put('soapbox', -31.6, y + 0.855, 6.2, H + 0.3); put('washbasket', -30.6, y, 6.3, 1.2);
    drums(-6.5, y, -33.2, 5); drums(3.6, y, -33.2, 6); drums(30.5, y, 28.6, 2, H);
    for (const [x, z, a] of [[-8.6, -15.4, 0.4], [16, 2, 2], [-14, -7, 1.1], [13.5, -21, 0], [3, 23, 2.8], [-13.2, 27.6, 1]] as const) put('laundryheap', x, y, z, a, { s: 1.9 });
    for (const [x, z] of [[-12.4, 8.2], [8.6, 18.6], [-9.2, 20.4], [15.4, -11.4], [-1.4, -29], [9.4, -26], [14.6, -30]] as const) put('hamper', x, y, z, turn(3), { s: 1.6 });
    put('wetfloor', 0.6, y, 3.2, 0.5, { s: 1.6 }); put('wetfloor', -6.6, y, 24.4, 2.2, { s: 1.6 }); put('mopbucket', -6, y, 23.2, 1, { s: 1.4 }); put('mopbucket', 12.6, y, -13.4, 2.2, { s: 1.4 }); put('extinguisher', -31.85, y + 1.2, 16.9, H); put('clock', 31.8, y + 9.5, -8, -H, { s: 3 });
    put('slippers', -30.3, y, 5.2, 1); put('duck', -31.6, y + 0.855, 6.8, H, { s: 1.6 });
  }
  /* ------------------------------------------------------------ wash hall */
  {
    const y = WASH.y0;
    for (let k = 1; k <= 3; k++) { const z = WASH.z1 - 27 * k; for (const s of [-1, 1]) { drums(s * 13.9, y, z - 2.2, 4, s < 0 ? H : H); put('zinctub', s * 12.6, y, z - 1, turn(3)); if (k % 2) put('mopbucket', s * 12.9, y, z + 2.4, turn(3), { s: 1.4 }); } }
    carts(-6, y, -93, 5, 0, -1.4); carts(6.4, y, -147, 6, 0, -1.4); carts(5, y, -86, 3, 1.4, 0.2); carts(-5.5, y, -174, 4, -1.4, 0.3);
    for (const [x, z, a] of [[-9, -111, 0], [-9, -114.4, 0], [9, -166, 0], [9, -169.4, 0], [9.6, -99, H], [6.2, -99, H]] as const) table(x, y, z, a, ['towels', 'towelsC', 'towelsB']);
    // the only machine here of the usual size
    put('smallwasher', 6.2, y, -112.4, -0.5); put('wetfloor', 4.7, y, -111.6, 0.3, { s: 1.6 }); put('washbasket', 7.4, y, -111.8, 0.6); put('soapbox', 6.1, y + 0.855, -112.5, -0.3); put('slippers', 5.6, y, -110.9, 2.7);
    for (const [x, z] of [[-8, -122], [-10, -132], [-12.5, -175.4], [4.8, -120], [12.6, -137], [4.6, -181], [-4.6, -80], [-12, -101]] as const) put('washbasket', x, y, z, turn(3), { s: 1.7 }); for (const [x, z] of [[-13, -137.6], [12.8, -110.6], [-7.8, -181.5], [12.9, -156]] as const) put('hamper', x, y, z, turn(3), { s: 1.6 });
    for (const [x, z, a] of [[6.6, -132, 1], [-6.6, -154, 2], [7.2, -174.6, 0], [-6.9, -88, 2.4]] as const) put('laundryheap', x, y, z, a, { s: 2 }); for (const [x, z] of [[3.4, -100], [-3.6, -139], [3.8, -160]] as const) put('wetfloor', x, y, z, turn(3), { s: 1.6 });
    for (const z of [-118, -120.4]) put('robeRack', -9, y, z, turn(0.1), { s: 1.6 }); for (const z of [-141, -143.4]) put('robeRack', 10.4, y, z, turn(0.1), { s: 1.6 });
    // on top of the machines: somebody forgot a duck
    put('duck', -17.2, WASH.top, -96, 1.2, { s: 7 }); drums(17.4, WASH.top, -120, 4, H); put('trunk', -18, WASH.top, -118, 0.6); put('case2', -18.2, WASH.top + 0.555, -118, 0.7); put('bucket', 17.3, WASH.top, -112, 0); put('mopbucket', -17, WASH.top, -150, 2, { s: 1.4 });
  }
  /* ------------------------------------------------------------ workshop */
  {
    const y = -15, top = -13.199, x = -60.2; put('sewing', x, top, -141.2, H); put('banker', x - 0.7, top, -143.2, H); put('towelsB', x - 0.4, top, -139.6, 1.4); put('phone', x, top, -145.6, H); put('stereo', x - 0.5, top, -146.8, H + 0.3); put('books', x - 0.4, top, -148, H); put('cup', x + 0.7, top, -144.3, 0, { s: 0.16 }); put('jug', x - 0.5, top, -149.2, 1); put('pegs', x + 0.6, top, -139.2, 0); put('flatiron', x + 0.4, top, -148.8, 0.6); put('soapbox', x - 0.6, top, -138, 1.3); put('typewriter', x, top, -150.1 + 0.4, H); put('sockpair', x + 0.7, top, -142.4, 0); put('bottle4', x - 0.7, top, -145, 0);
    put('stool', -58, y, -141.4, 0); put('stool', -58.1, y, -146.2, 0); put('dummy', -44.2, y, -137, -1.9); put('dummy', -45.6, y, -136.2, -2.2, { tint: [1.1, 0.75, 0.7] }); put('ironboard', -47.6, y, -135.4, 0.3); put('robeRack', -52.6, y, -132.9, 0.05); put('shelf', -52.6, y, -154.7, 0); put('shelfB', -54.1, y, -154.7, 0); put('shelfC', -55.6, y, -154.7, 0); put('vending', -42, y, -150.6, -H); put('trunk', -43, y, -139.2, 1.2); put('hamper', -57.2, y, -133.4, 0);
    for (const z of [-154, -133]) { put('soapdrum', -47.5, -11, z, 0); put('case1', -45.6, -11, z, 0.4); put('case3', -44.4, -11, z, -0.2); } drums(-59.6, y, -153.9, 3); put('poster2', -61.93, -8.6, -137.4, H); put('poster3', -61.93, -8.6, -149.6, H); put('clock', -61.9, -5.6, -140, H, { s: 1.6 }); put('extinguisher', -41.15, y + 1.2, -138, -H); put('mopbucket', -58.6, y, -134.6, 1, { s: 1.4 });
  }
  /* ------------------------------------------------------------ boiler room: the stoker's corner, gauges, drums */
  {
    const y = -22, at = (a: number, d: number) => v3(BOIL.x + Math.sin(a) * d, y, BOIL.z + Math.cos(a) * d), on = (m: string, a: number, d: number, yaw = a + Math.PI, more: Partial<PropDef> = {}) => { const p = at(a, d); put(m, p.x, p.y + (more.s && m === 'cup' ? 0.57 : 0), p.z, yaw, more); };
    const a0 = 5.5; { const c = at(a0, 19), f = a0 + Math.PI; put('rug', c.x, c.y + 0.01, c.z, f); put('club', c.x + 0.3, y, c.z + 0.2, f + 0.3); put('side', c.x - 1.1, y, c.z - 0.6, f); put('banker', c.x - 1.15, y + 0.567, c.z - 0.65, f); put('cup', c.x - 0.95, y + 0.567, c.z - 0.55, 1, { s: 0.16 }); put('gramophone', c.x + 1.9, y, c.z + 1.3, f - 0.4); put('slippers', c.x + 0.5, y + 0.03, c.z - 0.9, f); put('books', c.x - 0.7, y, c.z - 1.2, 0.4); }
    for (const [a, n] of [[0.1, 4], [2.75, 5], [3.6, 3]] as const) { const p = at(a, 21.6); drums(p.x, y, p.z, n, a); } for (const a of [0.55, 1.9, 3.3, 6.0]) on('mopbucket', a, 20, a); for (const a of [1.5, 2.9, 4.95]) on('extinguisher', a, 21.5); for (const a of [4.3, 5.1]) on('wetfloor', a, 14.5); for (const a of [1.45, 2.95]) on('linencart', a, 20.6); on('zinctub', 5.95, 18.2); on('trunk', 0.35, 21); on('helmet', 0.62, 21.4);
  }
  /* ------------------------------------------------------------ pressing */
  {
    const y = -20; for (const z of [-215, -218, -234.5, -237.6]) put('robeRack', -18.6, y, z, H + turn(0.05), { s: 1.6 }); for (const z of [-233.6, -236.6, -215, -218]) put('robeRack', 18.6, y, z, H + turn(0.05), { s: 1.6 });
    for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) table(s * (8.2 + i * 3.6), y, -195.4, Math.PI, [['towels', 'towelsC'], ['towelsB', 'towelRolls', 'towels']][i % 2]); for (let i = 0; i < 3; i++) table(s * (7.4 + i * 3.6), y, -256.6, 0, [['towelsC', 'towels', 'towelsC'], ['towelRolls', 'towelsB']][i % 2]); }
    for (let i = 0; i < 3; i++) { board(-2.4 + i * 0.4, y, -214 - i * 3, 0.1 + turn(0.1)); } carts(4, y, -199.6, 3, 1.4, 0); carts(-4, y, -200, 3, -1.4, 0.1); carts(0.4, y, -250, 4, 0, -1.35); carts(-11, y, -251.6, 3, 1.35, 0); carts(10, y, -216.6, 2, 1.35, 0.1);
    for (const [x, z, a] of [[10, -206, 0], [-10, -222, 2], [10, -243, 1]] as const) put('laundryheap', x, y, z, a, { s: 1.4 }); for (const [x, z] of [[2.6, -221], [-9.4, -236.6], [4.4, -253], [16.4, -209.6]] as const) put('washbasket', x, y, z, turn(3), { s: 1.7 }); put('wetfloor', 2.4, y, -203, 0.4, { s: 1.6 }); put('mopbucket', -16.4, y, -200.2, 1, { s: 1.4 }); drums(18.4, y, -199, 4, H); drums(-18.6, y, -249.6, 4, H);
    for (const p of [[-12, -209], [-4.4, -209], [12, -226], [3.4, -226], [-11, -243], [-3.6, -243]] as const) put('towels', p[0], -11, p[1] + 5, turn(0.3), { s: 1.5 });
  }
  /* ------------------------------------------------------------ bathrobe room: shelves, a warm lamp, chairs. Nothing here is broken yet */
  {
    const y = -18, at = (a: number, d: number, h = 0) => v3(ROBES.x + Math.sin(a) * d, y + h, ROBES.z + Math.cos(a) * d), M = ['towels', 'towelsC', 'towelsB', 'towelRolls', 'towels'];
    for (let k = 0; k < 12; k++) if (k % 6) { const a = (k * Math.PI) / 6, u = cross(v3(Math.sin(a), 0, Math.cos(a)), v3(0, 1, 0)).norm(); for (let j = 0; j < 4; j++) for (let i = 0; i < 5; i++) { if (r.next() < 0.14) continue; const p = at(a, ROBE_R - 0.78, 4.71 + j * 2.6).addS(u, (i - 2) * 1.3 + turn(0.1)); put(r.pick(M), p.x, p.y, p.z, a + Math.PI + turn(0.08), { s: 2.1 }); } }
    // sixty-three, and every one can be counted: white, cream, mint, rose, light blue. Those at the rim lie along it. The 15 on top, one with jam, are real cloth, see laundry-robes.ts
    const ROBES63: RGB[] = [[1, 1, 1], [1, 0.86, 0.62], [0.6, 0.94, 0.78], [1, 0.66, 0.62], [0.62, 0.8, 1]];
    const hill = (d: number) => 2.62 + 2.1 * Math.max(0, 1 - (d / 4.2) ** 2.2); for (let i = 0; i < 63; i++) { const f = (i + 0.5) / 63, d0 = 3.5 * Math.sqrt(1 - f), d = d0 > 1 ? 1 + (d0 - 1) * 1.04 : d0, a = i * 2.39996, q = v3(ROBES.x + Math.sin(a) * d, y + hill(d) + 0.08 + Math.min(f, 0.4) * 0.42 - Math.max(0, f - 0.4) * 0.75, ROBES.z + Math.cos(a) * d), sl = d > 0.2 ? (hill(d - 0.1) - hill(d + 0.1)) / 0.2 : 0, n = v3(Math.sin(a) * sl, 1, Math.cos(a) * sl).norm(), b = a + turn(0.9) * (d > 2.3 ? 0.4 : 1) + (d > 2.3 ? Math.PI / 2 : 0) + (i % 3 ? 0 : Math.PI), fw = v3(Math.sin(b), 0, Math.cos(b)), x = cross(n, fw).norm(), zz = cross(x, n); let out = 0; for (const e of [-0.78, 0.78]) for (const g of [-1.03, 1.27]) out = Math.max(out, Math.hypot(q.x - ROBES.x + x.x * e + zz.x * g, q.z - ROBES.z + x.z * e + zz.z * g) - 4.15); if (out > 0) q.addS(v3(Math.sin(a), 0, Math.cos(a)), -out); // no corner through the wood
      const tint = ROBES63[(r.next(), i % 5)]; if (i < 63 - LOOSE) o.push({ m: 'robeFlat', p: q, q: Quat.basis(x, n, cross(x, n)), s: 2.05, fixed: true, tint }); }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * TAU + 0.22; if (Math.abs(Math.sin(a)) < 0.3) continue; const p = at(a, 6.3 + turn(0.25), 0.36); put('slippers', p.x, p.y, p.z, a + Math.PI + turn(0.25), { s: 1.5 }); }
    for (const a of [H - 0.75, H + 0.75, -H - 0.75, -H + 0.75]) { const p = at(a, 11.6); put('club', p.x, p.y, p.z, a + Math.PI, { s: 1.5 }); const q = at(a + 0.17, 12.2); put('side', q.x, q.y, q.z, 0, { s: 1.5 }); put('tablelamp', q.x, q.y + 0.849, q.z, 0, { s: 1.5 }); } for (const a of [H, -H]) { const p = at(a, 12.6); put('robeRack', p.x, p.y, p.z, a, { s: 1.4 }); }
    for (const a of [0.62, -0.62, Math.PI - 0.62, Math.PI + 0.62]) { const p = at(a, 14.2); put('palm', p.x, p.y, p.z, a); } put('hamper', 3.6, y, ROBES.z + 12, 0, { s: 1.4 }); put('trunk', -3.8, y, ROBES.z + 12.2, 0.3, { s: 1.4 });
  }
  /* ------------------------------------------------------------ lost socks */
  {
    const y = -16, C: RGB[] = [[1, 1, 1], [1.2, 0.6, 0.5], [0.6, 1.1, 0.9], [1.3, 1.1, 0.5], [0.6, 0.7, 1.3], [1.3, 1.3, 1.3]];
    ([[2.5, 0.2], [12, 0.5], [21.5, 0.85]] as const).forEach(([z, full]) => { for (const x of z === 12 ? [-61.4] : [-61.4, -53.4, -46.5]) for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) if (r.next() < full) { const pair = r.next() < (full > 0.8 ? 0.06 : 0.6), m = pair ? 'sockpair' : r.next() < 0.5 ? 'sock' : 'sockB'; put(m, x + (x < -60 ? 0.12 : turn(0.15)), y + 0.582 + j * 1.6, z - 2.9 + i * 1.16 + turn(0.12), H + turn(0.7), { s: pair ? 3 : 2.4, tint: r.pick(C) }); } });
    for (const [x, z, a] of [[-42.5, 7.5, H], [-49.9, 2.5, H], [-49.9, 21.5, H], [-57.6, 2.5, H], [-57.6, 21.5, H], [-42.4, 17, H], [-42.4, 2.5, H], [-42.4, 23.5, H]] as const) put('sockline', x, y + 9.6 + turn(0.5), z, a, { s: 2 });
    // the counter where socks are handed in. The cash register is a thing of its own, see laundry-socks.ts
    put('counter', -56.6, y, 11, H, { s: 1.3 }); put('counter', -56.6, y, 13.6, H, { s: 1.3 }); const t = y + 1.431; put('banker', -56.9, t, 14.3, H, { s: 1.4 }); put('bell', -56.2, t, 12.6, 0, { s: 1.6 }); put('books', -56.4, t, 12.08, 1.4, { s: 1.5 }); put('sock', -56.4, t, 13.4, 0.4, { s: 1.4 }); put('stool', -58.4, y, 12.4, 0, { s: 1.2 }); put('typewriter', -56.8, t, 9.6, H, { s: 1.2 });
    for (const z of [6.8, 17.4]) { put('washbasket', -45, y, z, turn(3)); put('hamper', -59.8, y, z, 0, { s: 1.3 }); } put('sidechair', -44, y, 16.2, -2.2, { s: 1.2 }); put('sidechair', -42.8, y, 16.8, -2.5, { s: 1.2 }); put('fern', -39, y, 7.2, 0); put('poster1', -50, -8.4, 27.92, Math.PI); put('poster4', -45, -8.4, 27.92, Math.PI); put('poster2', -50, -8.4, -3.92, 0); put('clock', -38.1, -5.4, 12, -H, { s: 1.6 }); put('umbrellas', -39, y, 17, 0); put('rug', -49.6, y + 0.01, 12, 0, { s: 1.6 });
  }
  /* ------------------------------------------------------------ dispatch */
  {
    const y = -14, X = END.x, Z = END.z; for (let i = 0; i < 4; i++) carts(X - 14 - i * 2.4, y, Z - 5 + i * 0.1, 4, 0, 1.4); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) table(X - 21 - i * 3.6, y, Z + s * 20.8, s > 0 ? Math.PI : 0, [['towels', 'towelsC'], ['towelsB', 'towels', 'towelRolls']][i % 2]); for (const z of [9, 11.6]) put('robeRack', X - 46, y, Z + s * z, turn(0.1), { s: 1.6 }); drums(X - 51, y, Z + s * 8, 4, s * H); }
    put('clock', X - 51.9, 8.6, Z, H, { s: 6.5 }); for (const s of [-1, 1]) put('banner', X - 51.95, 12.6, Z + s * 11.5, H, { s: 2 });
    put('case4', X - 40, y, Z + 4, 0.3); put('trunk', X - 40.6, y, Z + 5.2, 1); put('case1', X - 39.4, y, Z + 5, 1.9); put('wetfloor', X - 29, y, Z - 1, 0.6, { s: 1.6 }); put('mopbucket', X - 28, y, Z - 2.2, 0, { s: 1.4 }); put('duck', X - 50.4, y, Z - 2.6, H, { s: 3 }); for (const [x, z] of [[-24, 3], [-36, -3], [-44, -6]] as const) put('washbasket', X + x, y, Z + z, turn(3)); put('laundryheap', X - 24, y, Z - 8, 0, { s: 1.4 });
  }
  {
    const C: RGB[] = [[1, 1, 1], [1, 0.97, 0.9], [1, 1, 1], [1.02, 0.7, 0.64], [0.62, 0.92, 0.82], [1.05, 0.76, 0.3], [0.95, 0.9, 0.8], [0.22, 0.5, 0.52], [0.78, 0.2, 0.15], [1, 1, 1]];
    for (const { p, n } of loose) { const robe = r.next() < 0.13, m = robe ? 'robeFlat' : r.pick(['rag', 'ragB', 'rag']), a = r.range(0, TAU), f = v3(Math.sin(a), 0, Math.cos(a)), x = cross(n, f).norm(), z = cross(x, n); o.push({ m, p: p.clone().addS(n, robe ? 0.02 : -0.04), q: Quat.basis(x, n, z), s: robe ? r.range(1.6, 1.9) : r.range(2.1, 3), tint: robe ? undefined : r.pick(C) }); }
  }
  hooks.forEach(({ p, n, what }, i) => { const yaw = Math.atan2(n.x, n.z); if (what === 'poster') put('poster' + (1 + (i % 4)), p.x, p.y, p.z, yaw, { s: 1.5 }); else if (r.next() < 0.82) put(what, p.x, p.y, p.z, yaw, { s: 1.7, tint: r.pick([[1, 1, 1], [1, 1, 1], [1, 0.8, 0.75], [0.8, 1, 0.92]] as RGB[]) }); });
  return o.filter((p) => isProp(p.m));
}
