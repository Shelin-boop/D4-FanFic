import { Quat, Rng, V3, add, cross, scale, sub, v3 } from '../core/math';
import type { Path } from './builder';
import type { EmitterDef, LampDef, PropDef, RGB, ThingDef } from './types';

/** Furniture, live lamps, drips and dust of chapter 8. Nothing here changes the walls, so none of it needs a new bake. */
export interface Rooms { dir(j: number): V3; shaft: Path; landings: { n: number; c: V3; d: V3; y: number }[]; top: number; bell: V3; phone: V3; levers: { p: V3 }[] }
const WARM: RGB = [1, 0.66, 0.34], GOLD: RGB = [1, 0.55, 0.18], RED: RGB = [1, 0.1, 0.04], COOL: RGB = [0.55, 0.8, 1], AQUA: RGB = [0.1, 0.8, 0.9], GREEN: RGB = [0.45, 1, 0.55], WHITE: RGB = [1, 0.92, 0.8];
/** turn that makes a front (+z) look along d */
const yawTo = (d: V3) => Math.atan2(d.x, d.z);

export function furnish(R: Rooms) {
  const rng = new Rng(88), props: PropDef[] = [], lamps: LampDef[] = [], emitters: EmitterDef[] = [], tags: V3[] = [], hums: { what: string; p: V3 }[] = [], things: ThingDef[] = [];
  // The rooms are made for ships and for porters, so the furniture is larger than at home: `room` sets floor and size, `grp` enlarges a group around its middle
  let floor = 0, size = 1, G: { x: number; y: number; z: number; k: number } | null = null;
  const room = (y: number, k: number) => { floor = y; size = k; }, grp = (x: number, y: number, z: number, k: number, f: () => void) => { const was = G; G = { x, y, z, k }; f(); G = was; };
  const put = (m: string, x: number, y: number, z: number, yaw = 0, o: Partial<PropDef> = {}) => {
    let q = o.p ?? v3(x, y, z), s = o.s ?? 1; if (G) { q = v3(G.x + (q.x - G.x) * G.k, G.y + (q.y - G.y) * G.k, G.z + (q.z - G.z) * G.k); s *= G.k; } else if (o.s === undefined && !o.fixed) { s = size; if (q.y - floor < 2.8) q = v3(q.x, floor + (q.y - floor) * size, q.z); }
    props.push({ m, yaw, ...o, p: q, s });
  };
  const pick = (...l: string[]) => l[Math.floor(rng.next() * l.length)], jit = (a = 0.25) => rng.range(-a, a), PI = Math.PI, H = PI / 2;
  const lamp = (id: string, p: V3, color: RGB, power: number, range: number, o: Partial<LampDef> = {}) => { lamps.push({ id, p, color, power, range, ...o }); };
  const thing = (id: string, model: string, p: V3, yaw = 0, o: Partial<ThingDef> = {}) => { const q = G ? v3(G.x + (p.x - G.x) * G.k, G.y + (p.y - G.y) * G.k, G.z + (p.z - G.z) * G.k) : p; things.push({ id, model, p: q, q: Quat.axis(0, 1, 0, yaw), shape: { r: 0.4 * (G?.k ?? 1) }, scale: G?.k, solid: false, ...o }); };
  /** a stack of luggage */
  const luggage = (x: number, y: number, z: number, yaw: number) => grp(x, y, z, size, () => { put('trunk', x, y, z, yaw); put(pick('case1', 'case3'), x + jit(0.1), y + 0.55, z, yaw + jit(), {}); if (rng.next() < 0.6) put('hatbox', x + 0.75, y, z + 0.3, yaw); put(pick('case2', 'case4'), x - 0.85, y, z + jit(0.2), yaw + jit()); });
  /** two chairs, a sofa, a low table on a rug */
  const lounge = (x: number, y: number, z: number, yaw: number, teal = false, k = 1.7, more?: () => void) => grp(x, y, z, k, () => {
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (a: number, b: number): [number, number, number] => [x + a * c + b * s, y, z - a * s + b * c];
    put('rug', ...P(0, 0), yaw, { s: 1.4 }); put(teal ? 'sofaTeal' : 'sofa', ...P(0, -1.7), yaw); put(teal ? 'clubTeal' : 'clubRed', ...P(-1.9, 0.5), yaw + H - 0.2); put(teal ? 'clubTeal' : 'clubRed', ...P(1.9, 0.5), yaw - H + 0.2);
    put('coffee', ...P(0, 0), yaw); const [a, b, d] = P(0.3, 0.05); put(pick('books', 'menu'), a, b + 0.44, d, yaw + 0.4); const e = P(-0.35, -0.1); put(pick('ashtray', 'cup', 'vaseA'), e[0], e[1] + 0.44, e[2], yaw); put('side', ...P(1.6, -1.7), yaw); const g = P(1.6, -1.7); put('tablelamp', g[0], g[1] + 0.57, g[2], yaw); more?.();
  });

  /* ---------------------------------------------- tug shed: a garage where things get repaired */
  {
    const y = -18, B = -14.8; room(y, 1.5); // floor, bench top
    for (const [m, z, a] of [['banker', 120.4, -H], ['books', 121.6, 0.4], ['cup', 122.5, 0], ['typewriter', 124, -H], ['paper', 125.2, 0.2], ['helmet', 131.6, -H - 0.3], ['submarine', 133, 0.6], ['bottle2', 134, 0], ['banker', 135.6, -H], ['duck', 126.2, -H], ['bucket', 136.4, 0]] as const) put(m, m === 'banker' ? 87.4 : 87.9 + jit(0.2), B, z, a);
    for (const z of [139.6, 142.4]) put('shelfB', 91.6, y, z, -H, { fixed: true }); put('cabinet', 91.4, y, 116.4, -H); put('cabinet', 91.4, y, 114.2, -H); put('extinguisher', 91.7, y + 1.2, 110, -H, { fixed: true }); put('clock', 91.8, y + 11, 122, -H, { s: 2.2, fixed: true });
    put('stool', 85.6, y, 124.5); put('stool', 85.4, y, 131); put('cart', 82, y, 141.5, 0.4); luggage(79, y, 142.6, 0.2); put('cart', 62.5, y, 142.4, -0.6); put('bucket', 83, y, 121.2); put('swimring', 56, y + 0.1 + 5 * 0.85, 142.5, 0, { tint: [1, 0.4, 0.25] });
    put('vending', 81.4, y, 107, 0); put('poster2', 85, y + 3.2, 106.12, 0, { fixed: true, s: 1.3 }); put('poster4', 88.4, y + 3.2, 106.12, 0, { fixed: true, s: 1.3 }); put('club', 78.6, y, 108.4, 0.3, { tint: [0.8, 0.75, 0.7] }); put('ashtray', 77.4, y, 108, 0); put('hatstand', 70, y, 107.4); put('umbrellas', 70.8, y, 107.2);
    for (const [x, z] of [[64, 107.2], [65.4, 107.2], [62.4, 107.4]] as const) put(pick('bottle1', 'bottle3', 'bottle4'), x, y + 4.4, z, rng.range(0, 6)); put('gramophone', 64.6, y + 4.4, 107.7, 0.2, { id: 'gram' }); put('beachball', 58, y + 2.8, 107.8); put('rack', 91.7, y + 1.4, 146 - 0.4 - 1.8 - 8, -H, { fixed: true }); put('fern', 90.5, y, 145); put('longcase', 54, y, 145.4, PI);
    for (const [i, x, z] of [[0, 67, 117], [1, 77, 117], [2, 67, 135], [3, 77, 135]] as const) lamp('shed' + i, v3(x, 3.3, z), WARM, 46, 24, { spot: v3(i % 2 ? 0.12 : -0.05, -1, z < 126 ? 0.18 : -0.18), angle: 34, beam: 0.55, cast: i === 0 || i === 3 } as Partial<LampDef>);
    lamp('bench', v3(85.8, -9.4, 128), COOL, 3.5, 10); lamp('dock', v3(74, -16, 126), GOLD, 10, 9, { flicker: 0.25 });
    emitters.push({ kind: 'dust', p: v3(72, -6, 126), rate: 1.4, size: 1.6 }, { kind: 'steam', p: v3(90.8, -16.5, 112), d: v3(-0.7, 0.7, 0), rate: 0.7 }, { kind: 'drip', p: v3(60, 7.6, 118) }, { kind: 'drip', p: v3(83, 7.6, 132) }, { kind: 'sparks', p: v3(88.4, -14, 129.5), d: v3(-0.5, 0.8, 0), rate: 0.35 });
    tags.push(v3(90.3, -16.4, 144.4), v3(53.6, -16.4, 117), v3(76, 6.1, 138.6));
  }

  /* ---------------------------------------------- corridor */
  { room(-12.4, 1.5); for (let i = 0; i < 7; i++) { const x = 47 - i * 6.2, s = i % 2 ? 1 : -1, z = 126.4 + s * 4.9; if (x < 14) break; put(pick('cart', 'trunk', 'cabinet', 'urn'), x, -12.4, z, s > 0 ? PI : 0); if (i % 3 === 0) luggage(x + 2.4, -12.4, z, s > 0 ? PI : 0); }
    for (const [x, z] of [[44, 122], [24, 122.4]] as const) lamp('pipe' + x, v3(x, -3.4, z + 3), GOLD, 16, 12, { flicker: x === 24 ? 0.7 : 0.1 }); emitters.push({ kind: 'drip', p: v3(30, -1.8, 127) }, { kind: 'dust', p: v3(20, -7, 126) }, { kind: 'steam', p: v3(12, -4, 124), d: v3(0, -0.4, -1), rate: 0.5 }); }

  /* ---------------------------------------------- staff room: here the machines are at home */
  {
    const y = -18; room(y, 1.7); put('rug', 75, y, 93.5, 0, { s: 3 }); lounge(66.6, y, 90.8, 0.12, true, 1.9, () => put('duck', 66.5, y + 0.44, 91, 0.4));
    grp(79, y, 93.4, 1.9, () => { put('table', 79, y, 93.4); put('sidechair', 79, y, 92.2); put('sidechair', 79, y, 94.7, PI); thing('chess', 'chess', v3(79, y + 0.74, 93.4), 0.1); });
    grp(79, y, 85.7, 1.8, () => { put('counter', 78, y, 85.5, 0, { fixed: true }); put('counter', 80, y, 85.5, 0, { fixed: true }); put('espresso', 80.2, y + 1.1, 85.5, 0); put('cup', 78.9, y + 1.1, 85.6, 0.2); put('cake', 78.3, y + 1.1, 85.6); put('flowers', 77.4, y + 1.1, 85.4, 0.5, { s: 0.7 }); });
    put('vending', 82.5, y, 97.3, -H); put('hatstand', 82.4, y, 94.6); put('hat1', 82.4, y + 1.8, 94.6); put('hat3', 82.2, y + 1.55, 94.3, 0.4); put('longcase', 82.6, y, 89.4, -H); put('gramophone', 62, y + 0.57, 97.6, H); put('side', 62, y, 97.6); put('shelf', 61.8, y, 100, PI - 0.5); put('shelfC', 65, y, 100.6, PI); put('shelfB', 67.6, y, 100.6, PI); put('globe', 69.6, y, 99.6, 0.4); put('fern', 61.3, y, 85.6, 0, { s: 2 }); put('palm', 82, y, 99.8, 0, { s: 1.8 }); put('beachball', 71, y, 97.4);
    // eleven frames, one for every month the hotel was closed, the Head Porter in most of them
    for (let i = 0; i < 6; i++) put('poster' + (1 + (i % 4)), 64.6 + i * 2.96, y + 4.4, 84.12, 0, { fixed: true, s: 1.15 });
    // the card, and what the others have put next to it
    grp(73.4, y, 87.4, 1.8, () => { put('table', 73.4, y, 87.4, 0, { s: 1.2 }); thing('card', 'card', v3(73.45, y + 0.89, 87.4), 0.25); put('flowers', 73, y + 0.89, 87.1, 0.3, { s: 0.8 }); put('bottle4', 73.75, y + 0.89, 87.25); }); put('trunk', 71.2, y, 85.6, 0.2);
    for (const [i, x] of [[0, 66], [1, 78]] as const) lamp('rest' + i, v3(x, -10.9, 92.5), WARM, 34, 15, { spot: v3(0, -1, 0), angle: 72, beam: 0.2, cast: true } as Partial<LampDef>); lamp('card', v3(73.4, -13, 88.6), GOLD, 9, 7); hums.push({ what: 'vending', p: v3(82.7, -17, 97.5) });
    tags.push(v3(61.6, -16.6, 99.4), v3(83, -13.4, 85.6));
  }

  /* ---------------------------------------------- air duct and tasting stairs */
  emitters.push({ kind: 'steam', p: v3(44, -10, 86), d: v3(0, 1, 0.3), rate: 0.5 }); lamp('duct', v3(45, -8, 87.5), RED, 14, 12, { flicker: 0.5 }); lamp('loft', v3(-34, 7, 45), GOLD, 14, 13); tags.push(v3(35, -3.6, 80.6), v3(-35.6, 4, 50));

  /* ---------------------------------------------- reception */
  {
    const y = -16; room(y, 1.6); for (const [x, z, a, t] of [[-13.6, 70, H, false], [13.6, 70, -H, false], [-13.6, 80.4, H, true]] as const) lounge(x, y, z, a, t);
    put('pianoGrand', 13.4, y, 80.6, -2.3, { id: 'piano' }); put('stool', 11.8, y, 79.2); put('longcase', 19.3, y, 86, -H); put('longcase', -19.3, y, 74.6, H);
    for (const [x, z, s] of [[-17.6, 54.4, 1.6], [17.6, 54.4, 1.6], [-17.4, 89.6, 1.5], [17.4, 89.6, 1.5]] as const) put('palm', x, y, z, rng.range(0, 6), { s }); for (const x of [-7.6, 7.6]) { put('urn', x, y, 53.6, 0, { s: 1.5 }); put('flowers', x, y + 2.04, 53.6, x, { s: 1.6 }); }
    // the way to the desk, between ropes
    for (const s of [-1, 1]) for (let i = 0; i < 5; i++) put('rope', s * 4.6, y, 76.4 + i * 1.75, H, { s: 1.15 }); put('rug', 0, y, 79, H, { s: 2.6 });
    for (const s of [-1, 1]) { put('cart', s * 9.6, y, 60.4, s * 0.6); luggage(s * 11.6, y, 59, s * 0.3); } put('postbox', 18.8, y, 63.6, -H); put('hatstand', -18.6, y, 62.6); put('umbrellas', -18.7, y, 61.6); put('vending', -19.2, y, 87.4, H);
    const d = y + 0.5 + 2.42; put('register', 3.1, d, 66, 0); put('banker', -3.4, d, 66.2, 0); put('banker', 4.1, d, 66.3, 0); put('books', -2.4, d, 66.3, 0.3); put('menu', -4.1, d, 65.4, 0.5, { s: 0.6 }); put('flowers', 2.2, d, 65.3, 0.4, { s: 0.8 }); put('cup', -1.9, d, 65.2, 0.9); put('typewriter', -2.8, d, 65.2, 0); put('phone', 2.4, d, 66.5, 0.2);
    for (const x of [-9.4, 9.4]) put('poster' + (x < 0 ? 1 : 3), x, y + 4, 91.88, PI, { fixed: true, s: 1.8 }); for (const x of [-15.4, 15.4]) put('banner', x, 7.2, 52.1, 0, { fixed: true, s: 1.7 });
    lamp('desk', v3(0, 6.8, 67), WARM, 90, 32, { spot: v3(0, -1, -0.02), angle: 24, beam: 0.7, cast: true } as Partial<LampDef>); lamp('bell', v3(0, -10.6, 68.6), GOLD, 14, 8); lamp('voice', v3(0, 0.6, 55.4), GOLD, 46, 17); lamp('staffdoor', v3(0, -4, 54.6), GOLD, 16, 12); for (const x of [-12, 12]) lamp('lobby' + x, v3(x, -9.6, 75), WARM, 18, 13); lamp('chand', v3(0, 0.8, 72), WARM, 26, 18);
    emitters.push({ kind: 'dust', p: v3(0, -6, 70), rate: 2, size: 1.8 }); tags.push(v3(16.4, -13.6, 54.6), v3(18, 5.6, 90));
  }

  /* ---------------------------------------------- cellar */
  {
    const at = (r: number, j: number, y: number, off = 0) => { const d = R.dir(j), s = cross(v3(0, 1, 0), d); return v3(d.x * r + s.x * off, y, d.z * r + s.z * off); }, face = (j: number) => yawTo(scale(R.dir(j), -1));
    const P = (m: string, r: number, j: number, y: number, off = 0, turn = 0, o: Partial<PropDef> = {}) => { const p = at(r, j, y, off); put(m, p.x, y, p.z, face(j) + turn, o); };
    for (let j = 0; j < 16; j++) {
      room(8, 1.6); if (j !== 10) { // full racks on the gallery, some of them with a table in front
        for (const o of [-3.7, 0, 3.7]) P('rack', 29.3, j, 8.1, o, 0, { fixed: true }); if (j % 2) { const c = at(26, j, 8); grp(c.x, 8, c.z, 1.6, () => { P('bistro', 26, j, 8, -1.6); P('bistro', 26, j, 8, 1.6, PI); P('table', 26, j, 8); for (const [m, a, b] of [['bottle1', 0.1, 0.15], ['coupe', -0.2, 0.1], ['coupe', 0.2, -0.2]] as const) P(m, 26 + a, j, 8.74, b); }); } else if (j % 4 === 0) P('fern', 25.4, j, 8, 4, 0, { s: 1.4 }); else P(pick('cabinet', 'globe', 'gramophone'), 28, j, 8, 5, 0);
      }
      room(-16, 1.6); if (j === 12) continue; const k = j % 4;
      if (k === 0) { P('cart', 25.4, j, -16, -4.4, 0.5); P('bottle3', 27.2, j, -16, 4.6); P('bottle1', 27, j, -16, 4.9); P('bottle2', 27.3, j, -16, 5.2); } else if (k === 1) { P('case4', 26.8, j, -16, 5, 0.3); P('trunk', 26.6, j, -16, -5); P('bottle1', 26.6, j, -15.45, -5); P('bottle4', 26.6, j, -15.45, -4.7); } else if (k === 2) { const c = at(24.4, j, -16, 5.4); grp(c.x, -16, c.z, 1.6, () => { P('table', 24.4, j, -16, 5.4); P('stool', 24.4, j, -16, 4.4); P('bottle1', 24.4, j, -15.26, 5.3); P('coupe', 24.5, j, -15.26, 5.6); }); P('torch', 27.6, j, -16, 6); } else { P('bucket', 25.6, j, -16, 0.6); P('umbrellas', 28, j, -16, 5.2); P('palm', 27, j, -16, -5.4, 0, { s: 1.2 }); }
      // the tap of every barrel. Shoot it
      if (![2, 6, 10, 14].includes(j)) things.push({ id: 'tap' + j, model: 'tap', p: at(28.2, j, -9.2), q: Quat.look(scale(R.dir(j), -1)), shape: { r: 0.75 }, solid: false, data: { tap: 0 } });
    }
    // the tasting that has been going on for nineteen days: a long table right below the vault
    for (const j of [13, 15]) { const c = at(23, j, -16); grp(c.x, -16, c.z, 1.6, () => { for (let i = -1; i <= 1; i++) { P('counter', 23, j, -16, i * 2, 0, { fixed: true }); P(pick('bottle1', 'bottle2', 'bottle3'), 23, j, -14.9, i * 2 + 0.3); P('coupe', 23.1, j, -14.9, i * 2 - 0.2); P('coupe', 22.9, j, -14.9, i * 2 - 0.5); } P('cloche', 23, j, -14.9, 2.6); }); }
    [0, 4, 8, 12].forEach((j, i) => { void i; const p = at(16.5, j, 16.2); lamp('cellar' + j, p, WARM, 60, 36, { spot: v3(-p.x * 0.012, -1, -p.z * 0.012), angle: 30, beam: 0.45, cast: j === 4 } as Partial<LampDef>); });
    R.levers.forEach((l, i) => { const c = Math.hypot(l.p.x, l.p.z); lamp('lever' + i, v3(l.p.x * (1 - 3.4 / c), l.p.y + 2.2, l.p.z * (1 - 3.4 / c)), GOLD, 13, 8); });
    [2, 6, 10, 14].forEach((a, i) => { const p = at(9.5, a, 4.4); lamp('jaw' + i, p, RED, 16, 10); }); lamp('phone', v3(R.phone.x * 1.2, R.phone.y + 1.6, R.phone.z * 1.2), GREEN, 8, 8); lamp('pit', v3(0, -21, 0), AQUA, 30, 22);
    emitters.push({ kind: 'drip', p: v3(6, 22, 5) }, { kind: 'drip', p: v3(-8, 22, -4) }, { kind: 'frost', p: v3(8, -18, 8), size: 3 }, { kind: 'frost', p: v3(-9, -18, -6), size: 3 }, { kind: 'dust', p: v3(0, 8, 0), rate: 2, size: 2.4 }, { kind: 'bubbles', p: v3(3, -23.6, -5), size: 2 });
    const T = (r: number, j: number, y: number, o: number) => { const p = at(r, j, y, o); tags.push(p); }; T(27.4, 7, -14.4, 5.4); T(17.4, 3, -23.2, 0); hums.push({ what: 'fountain', p: v3(0, -24, 0) });
  }

  /* ---------------------------------------------- rooms at the landings: a last look at every floor */
  const SETS: Record<number, [string, number, number, number, number?, number?][]> = { // name, along the wall, depth, turn, size, height
    7: [['shelf', -6, 9.9, 0], ['globe', -3.4, 8, 0.3], ['helmet', 3.4, 8.6, 0.4, 1.6], ['whaleshark', 2, 7.4, 0.5, 0.45, 5.6], ['trunk', -6.4, 6, 0.2], ['banker', -6.4, 6, 0, 1, 0.55], ['cabinet', 5.6, 9.8, 0], ['side', 7.4, 6.4, 1], ['typewriter', 7.4, 6.4, 1, 1, 0.57], ['fossil', 2, 6.4, 0.4]],
    6: [['cabinet', -6.6, 9.8, 0], ['relay', -4.6, 9, 0, 2], ['stereo', 5.4, 9.4, 0, 1.6], ['side', -5, 6.4, 0.4], ['phone', -5, 6.4, 0.4, 1.3, 0.57], ['sidechair', -4, 6.6, 2], ['longcase', 7.4, 9.9, 0], ['trunk', 6, 6.4, 0.6], ['typewriter', 6, 6.4, 0.6, 1, 0.55], ['books', 3.4, 6, 0.4, 1.6]],
    5: [['deck', -6, 6, 0.3], ['deck', -4, 6.2, 0.1], ['swimring', 3.6, 5.6, 0], ['beachball', 5, 6.6, 0], ['duck', 2.6, 6, 0.2, 5], ['palm', 7, 9, 0, 1.4], ['palm', -7.6, 9.4, 1, 1.4], ['vending', 5, 9.8, 0]],
    4: [['counter', -5.4, 8.8, 0], ['counter', -3.4, 8.8, 0], ['cloche', -5.6, 8.8, 0.2, 1.1, 1.1], ['cake', -3.2, 8.8, 0.2, 1.2, 1.1], ['cart', 4.6, 7.4, 0.5], ['bucket', 6.4, 6.4, 0, 1.4], ['cabinet', 6.6, 9.8, 0]],
    3: [['cart', -5, 7, 0.3], ['cart', -7, 7.6, 1], ['cushion', 3.4, 6.4, 0, 2], ['cushion', 4.6, 7.2, 1, 2], ['curtain', 6.4, 9.9, 0, 1.3], ['bucket', 5.8, 5.8, 0, 1.4], ['hatstand', -3.6, 9, 0]],
    2: [['palm', -6, 7.6, 0, 1.7], ['palm', 6.4, 8, 2, 1.8], ['topiary', -3.4, 9, 0, 1.6], ['topiary', 3.4, 9, 0, 1.6], ['pot', 4.6, 5.8, 0, 1.3], ['flowers', 4.6, 5.8, 0, 1.3], ['fern', -4.4, 5.6, 0.4, 1.7], ['broad', -7.4, 5.6, 0.4, 1.6]],
    1: [['trunk', -5, 6.4, 0.3, 1.4], ['case2', -3.4, 6, 0.6, 1.4], ['cart', -6.8, 8, 0.2, 1.3], ['postbox', 5, 9.4, 0, 1.3], ['bench', 4.6, 6, 0, 1.4], ['club', 6.8, 7.4, -0.6, 1.2], ['palm', 7.6, 9.6, 0, 1.4], ['hatbox', -4, 5.4, 0, 1.6]],
  };
  const TONE: Record<number, RGB> = { 7: RED, 6: GOLD, 5: AQUA, 4: COOL, 3: WARM, 2: GREEN, 1: WARM };
  for (const l of R.landings) { const side = cross(v3(0, 1, 0), l.d).norm(), f = yawTo(scale(l.d, -1)); for (const [m, x, z, a, s, h] of SETS[l.n]) { const p = l.c.clone().addS(l.d, z - 4.5).addS(side, x); put(m, p.x, l.y + 0.05 + (h ?? 0) * (h && h > 2 ? 1 : 1.6), p.z, f + a, { s: (s ?? 1) * 1.6 }); } lamp('land' + l.n, l.c.clone().addS(l.d, -1).add(v3(0, 6.5, 0)), TONE[l.n], 13, 16); }
  // what comes out of the walls
  const S = (y: number, a: number, r = 11.4) => { let lo = 0, hi = R.shaft.len; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (R.shaft.at(m).p.y < y) lo = m; else hi = m; } const p = R.shaft.at(lo).p; return v3(p.x + Math.cos(a) * r, y, p.z + Math.sin(a) * r); };
  for (let i = 0; i < 6; i++) { const y = 60 + i * 30; emitters.push({ kind: i % 2 ? 'drip' : 'steam', p: S(y, i * 2), d: i % 2 ? undefined : v3(-Math.cos(i * 2), 0.2, -Math.sin(i * 2)), rate: 0.9, size: 1.4 }); }
  for (let i = 0; i < 5; i++) emitters.push({ kind: 'sparks', p: S(262 + i * 40, i * 2.3), d: v3(-Math.cos(i * 2.3), -0.3, -Math.sin(i * 2.3)), rate: 0.8 }); for (let i = 0; i < 5; i++) emitters.push({ kind: 'drip', p: S(470 + i * 38, i * 1.4, 10), rate: 2 });
  for (let i = 0; i < 6; i++) emitters.push({ kind: 'frost', p: S(680 + i * 30, i * 1.9, 9), size: 4, rate: 1.2 }); for (let i = 0; i < 6; i++) emitters.push({ kind: 'steam', p: S(880 + i * 34, i * 2.6), d: v3(-Math.cos(i * 2.6), 0.3, -Math.sin(i * 2.6)), size: 2, rate: 1.2 });
  for (let i = 0; i < 6; i++) emitters.push({ kind: 'leaves', p: S(1110 + i * 30, i * 1.1, 4), size: 2.4, rate: 3 }); for (let i = 0; i < 6; i++) emitters.push({ kind: 'dust', p: S(1310 + i * 60, i, 0), size: 1.6, rate: 2 });

  /* ---------------------------------------------- departures. The side towards the ring stays free for sixty-three people */
  {
    const y = R.top; room(y, 1.6); const at = (r: number, j: number, off = 0) => { const d = R.dir(j), s = cross(v3(0, 1, 0), d); return v3(d.x * r + s.x * off, y, d.z * r + s.z * off); }, P = (m: string, r: number, j: number, off = 0, turn = 0, o: Partial<PropDef> = {}) => { const p = at(r, j, off); put(m, p.x, y, p.z, yawTo(scale(R.dir(j), -1)) + turn, o); };
    for (let j = 0; j < 16; j++) { P('palm', 35.4, j, 6.6, j, { s: 2 + (j % 3) * 0.25 }); if (j % 2 === 0) { P('bench', 36.4, j, -1, 0, { s: 1.6 }); P('bench', 36.4, j, 1, 0, { s: 1.6 }); } else if (j % 4 === 1) { P('cart', 34.6, j, -2, 0.4, { s: 1.2 }); const p = at(34.4, j, 1.4); luggage(p.x, y, p.z, j); } else P('banner', 37.4, j, 0, 0, { fixed: true, s: 1.5, p: at(37.4, j).add(v3(0, 13.2, 0)) }); }
    for (const [x, z, a] of [[-27, -13, 1.2], [-14, -28, 0.4], [-13, 29, 2.8]] as const) lounge(x, y, z, a, x < -20); put('longcase', -37, y, 0.8, H, { s: 1.5 }); put('postbox', -36.6, y, -3, H, { s: 1.3 }); put('globe', -30, y, 5, 0.4, { s: 1.6 });
    for (let i = 0; i < 4; i++) put('rope', -19.4 + i * 1.7 * 0.5, y, 10.4 - i * 1.7 * 0.86, 1.04); const D = v3(-24, y + 2.42, 14); put('register', D.x + 1.2, D.y, D.z + 2, 2.09); put('banker', D.x - 1.4, D.y, D.z - 2.6, 2.09); put('bell', D.x + 0.3, D.y, D.z + 0.4, 0, { s: 3 }); put('books', D.x - 0.6, D.y, D.z - 1, 2.3); put('flowers', D.x + 1.7, D.y, D.z + 3, 0.4);
    lamp('checkout', v3(-21.6, y + 6, 12.6), WARM, 22, 13); lamp('ring', v3(25, y + 1.6, 0), GOLD, 14, 10); emitters.push({ kind: 'dust', p: v3(6, y + 10, 0), rate: 3, size: 3 });
    // the light of the hotel, far below. The last sequence switches it off
    lamp('hotel', v3(0, 1504, 0), GOLD, 90, 40); things.push({ id: 'hotelglow', model: 'hotelglow', p: v3(0, 1506, 0), shape: { r: 1 }, solid: false, visible: false });
  }
  // lights that move: the windows of the vault, and the water behind it
  lamp('vault', v3(0, 0, 0), WARM, 26, 15); lamp('sea', v3(0, -20, 0), AQUA, 34, 26);
  void sub; void add; void WHITE; return { props, lamps, emitters, tags, hums, things };
}
