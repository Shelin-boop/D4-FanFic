import { Quat, Rng, V3, v3 } from '../core/math';
import { CREST, SHIRT } from './orchard-crest';
import { BOARDS, JUICE, MEETING, SEATS, TREES, at } from './orchard-juice';
import { KINDS, isProp } from './props';
import type { EmitterDef, LampDef, PropDef } from './types';

const TAU = Math.PI * 2, P = Math.PI;

/** Plants, tools and seats of chapter 2. Names and sizes: src/level/props.json, own models: tools/props/orchard.ts */
export function furniture(): PropDef[] {
  const o: PropDef[] = [], r = new Rng(77);
  const put = (m: string, x: number, y: number, z: number, yaw = r.range(0, TAU), s = 1, e: Partial<PropDef> = {}) => { o.push({ m, p: v3(x, y, z), yaw, s, ...e }); };

  /* ------------------------------------------------ potting shed */
  for (const s of [-1, 1]) {
    const y = -0.98, top = (m: string, z: number, k = 1, x = 8.1, yaw = r.range(-0.5, 0.5) - s * P / 2) => put(m, s * x, y, z, yaw, k), low = (m: string, z: number, k = 1) => put(m, s * 8.3, -2.9, z, r.range(0, TAU), k);
    if (s < 0) { top('seedlings', 58.2, 1.3); top('seedlings', 60.4, 1.3); top('claypots', 62.6, 1.7); top('wateringcan', 64.4, 1.3, 8, 2.2); top('applebasket', 66.4, 1.3); top('seedlings', 69.4, 1.3); top('gnome', 71.6, 1.5, 7.9, 1.2); top('claypots', 74, 1.7); }
    else { top('claypots', 57.6, 1.7); top('orchid', 59.6, 1.4); top('banker', 61.2, 1.5); top('books', 62.2, 1.4); top('beanbox', 64, 1.2); top('seedlings', 66.6, 1.3); top('seedlings', 68.8, 1.3); top('wateringcan', 71, 1.3, 8, 4); top('applebasket', 73, 1.3); }
    for (let i = 0; i < 6; i++) low(r.pick(['claypots', 'applebasket', 'claypots', 'bucket', 'clay']), 58.5 + i * 2.9, r.range(1.3, 1.9));
    for (let i = 0; i < 3; i++) put('spade', s * 6.9, -4, 61.8 + i * 0.7 + (s > 0 ? 8 : 0), s * -P / 2, 1.5, { q: Quat.axis(0, 1, 0, s * -P / 2).mul(Quat.axis(1, 0, 0, -0.24)) });
  }
  put('wheelbarrow', -4.6, -4, 58.5, 0.7, 1.5); put('hosereel', 5.4, -4, 57.8, -2.2, 1.5); put('orangetree', 5.8, -4, 75, 0, 1.5); put('orangetree', -5.8, -4, 75, 1, 1.5);

  /* ------------------------------------------------ terraces: beds in blocks of one kind */
  const beds: [number, number, string[]][] = [[13.3, -12, ['lettuce', 'marigolds', 'cabbage', 'lavender', 'lettuce', 'roses']], [19.3, -8, ['tomatoes', 'roses', 'tomatoes', 'marigolds', 'tomatoes', 'lavender']], [26.3, -4, ['sunflowers', 'lavender', 'tomatoes', 'sunflowers', 'roses', 'sunflowers']]];
  for (const s of [-1, 1]) beds.forEach(([x, y, kinds], k) => {
    const runs: [number, number][] = s > 0 ? [[44.6, -7.6], [-20.4, -48.6]] : [[44.6, -48.6]]; let b = s > 0 ? 0 : 2;
    for (const [z0, z1] of runs) for (let z = z0; z > z1;) {
      const m = kinds[b++ % kinds.length], big = m === 'tomatoes', w = big ? 3.5 : m === 'sunflowers' ? 2.3 : m === 'roses' ? 2.1 : 1.6, n = big ? 3 : 5;
      for (let i = 0; i < n && z > z1; i++, z -= w) {
        if (s < 0 && k === 2 && Math.abs(z - 4) < 4.6) continue; // the library door stays free
        if (big) put(m, s * x, y, z - 0.9, P / 2 + (r.next() < 0.5 ? P : 0), 1.38); else if (m === 'lettuce' || m === 'cabbage' || m === 'marigolds') for (const q of [-0.65, 0.65]) put(m, s * (x + q), y, z + r.range(-0.15, 0.15), undefined, r.range(1.15, 1.45)); else put(m, s * x + r.range(-0.2, 0.2), y, z, undefined, m === 'sunflowers' ? r.range(1.15, 1.4) : r.range(1.4, 1.75));
      }
      z -= 0.9;
    }
  });
  for (const s of [-1, 1]) for (const z of [43, 34, 25, 14, 5, -30, -45]) { if (s > 0 && z === -45) continue; put('orangetree', s * 7.4, -16, z, undefined, 1.55); }
  for (const s of [-1, 1]) for (let i = 1; i < 12; i++) { const z = 46 - i * 8; if (s < 0 && Math.abs(z - 4) < 9) continue; put('vine', s * 31.2, -4, z, s * -P / 2, r.range(1.5, 2.1), { fixed: true, tint: [1.35, 1.35, 1.25] }); }
  for (const x of [-21.3, -10.7, 10.7, 21.3]) put('vine', x, -16, -49.7, 0, 2.6, { fixed: true }); for (const x of [-26, -16, 16, 26]) put('vine', x, -16, 45.7, P, 2.6, { fixed: true });
  put('gardenbench', 9.5, -16, 9, -P / 2, 1.35); put('gardenbench', -9.5, -16, -6, P / 2 + 0.3, 1.35); put('gardenbench', -9.8, -16, 21, P / 2, 1.35); put('gardenbench', 29.6, -4, 26, -P / 2, 1.35);
  put('wheelbarrow', 9.7, -16, 16.5, 2.5, 1.5); put('wheelbarrow', -22.4, -8, -12, 0.5, 1.5); put('wheelbarrow', 29.4, -4, -28, 3.6, 1.5); put('hosereel', -16.6, -12, 30, 0.4, 1.5); put('hosereel', 22.6, -8, 36, 2, 1.5);
  put('beehive', 30, -4, 40, -1.6, 1.5); put('beehive', 30, -4, 37.4, -1.4, 1.5); put('beehive', 30, -4, 34.8, -1.7, 1.5); put('beehive', -30, -4, -34, 1.6, 1.5); put('beehive', -30, -4, -36.6, 1.4, 1.5);
  put('gnome', 4.1, -15.6, 21, 0.2, 1.5); put('gnome', -16.4, -12, -20, 1.3, 1.6); put('gnome', 30.2, -4, 2, -1.8, 1.6); put('applebasket', 9.6, -16, -1, undefined, 1.5); put('applebasket', 8.9, -16, 0.4, undefined, 1.4); put('applebasket', -9.8, -16, -29, undefined, 1.5); put('libraryladder', 15.6, -12, -30, 2.2, 1); put('wateringcan', 10.6, -16, 27, undefined, 1.5); put('wateringcan', -16.4, -12, 12, undefined, 1.5); put('wateringcan', -23.6, -8, 22, undefined, 1.5);
  for (let i = 0; i < 5; i++) put('spade', -23.4, -8, 6 + i * 0.6, -P / 2, 1.5, { q: Quat.axis(0, 1, 0, P / 2).mul(Quat.axis(1, 0, 0, -0.2)) });

  /* ------------------------------------------------ irrigation */
  put('hosereel', 56, -15.4, 4, 0.2, 1.6); put('hosereel', 73.5, -15.4, -31, 1.4, 1.6); put('bucket', 71.4, -15.4, -20, undefined, 1.8); put('bucket', 58, -15.4, -25, undefined, 1.8); put('wateringcan', 66, -15.4, -25.4, undefined, 1.7); put('wateringcan', 67.6, -15.4, -26, undefined, 1.7); put('wateringcan', 69.4, -15.4, -25.2, undefined, 1.7); put('extinguisher', 74.6, -13.8, 5.9, P, 1.6); put('libraryladder', 73.2, -15.4, -2, P / 2, 1.1); put('cart', 81.6, -15.4, -14, 0.5, 1.4); put('claypots', 81, -15.4, -17, undefined, 2); put('claypots', 82, -15.4, -11, undefined, 2);

  /* ------------------------------------------------ hedge walk: courts and the quiet arm */
  for (const c of [v3(0, -13, -90), v3(0, -13, -172)]) for (let k = 0; k < 4; k++) { const a = (k / 4) * TAU + P / 4; for (const q of [-0.3, 0.3]) put(k % 2 ? 'roses' : 'lavender', c.x + Math.sin(a + q) * 8.9, c.y, c.z + Math.cos(a + q) * 8.9, undefined, 1.35); }
  put('gardenbench', 5.4, -13, -90 + 2.4, -2, 1.35); put('gardenbench', -4.6, -13, -172 - 3.4, 0.9, 1.35); put('gnome', 1.8, -13, -166.4, 0.4, 1.6); put('wheelbarrow', -3.6, -13, -85.8, 2, 1.5);

  /* ------------------------------------------------ dome */
  put('gardenbench', CREST.eye.x, -11.5, CREST.eye.z + 1.2, P, 1.5); put('applebasket', CREST.eye.x + 1.9, -11.5, CREST.eye.z + 0.9, undefined, 1.1);
  for (let k = 0; k < 6; k++) for (let i = 0; i < 6; i++) { const a = ((k + 0.5) / 6) * TAU + (i - 2.5) * 0.115; put(i % 2 ? 'marigolds' : 'lavender', 38 + Math.sin(a) * 12.9, -16, -200 + Math.cos(a) * 12.9, undefined, 1.3); }
  for (const a of [0.5, 2.4, 3.9, 5.2]) put('gardenbench', 38 + Math.sin(a) * 17.6, -16, -200 + Math.cos(a) * 17.6, a + P, 1.35);
  for (let k = 0; k < 12; k++) { const a = ((k + 0.5) / 12) * TAU; for (const q of [-0.9, 0, 0.9]) put('vine', 38 + Math.sin(a) * 25.9 + Math.cos(a) * q, -16, -200 + Math.cos(a) * 25.9 - Math.sin(a) * q, a + P, 1.9 + (q ? 0 : 0.8), { fixed: true, tint: [1.5, 1.5, 1.35] }); }

  /* ------------------------------------------------ juice hall */
  const jam: [number, number, number][] = [[1.5, 0.75, 0.25], [1.7, 0.5, 0.12], [1.6, 1, 0.3], [1.3, 0.35, 0.1]];
  for (const [k, y] of BOARDS) for (let i = 0; i < 11; i++) { const m = y < -5 ? ['bottle4', 'bottle2', 'bottle4', 'jug'][(i + k) % 4] : ['bottle1', 'bottle3', 'bottle1', 'bottle2'][(i + k) % 4]; if (i === 5 && y > -5) { put(k % 4 ? 'applebasket' : 'claypots', 0, 0, 0, undefined, 1.6); o[o.length - 1].p = at(k, 23.1, y + 0.12, 0); continue; } o.push({ m, p: at(k, 23.15 + r.range(-0.15, 0.15), y + 0.12, -4.4 + i * 0.88), yaw: r.range(0, TAU), s: m === 'bottle4' ? r.range(5, 5.6) : m === 'jug' ? 3.6 : r.range(3.6, 4.2), tint: m === 'jug' ? undefined : jam[(i + k) % 4] }); }
  for (const [k, y] of TREES) for (const q of [-1.1, 1.1]) o.push({ m: 'marigolds', p: at(k, 19.3 - Math.abs(q) * 0.4, y + 1.5, q), yaw: r.range(0, TAU), s: 1.3 });

  /* ------------------------------------------------ gnomes, and the empties in the chute */
  SEATS.forEach(([x, z], i) => o.push({ m: 'gnome', id: 'seat' + i, p: v3(x, MEETING.y0, z), yaw: 0, s: 1.35 + (i % 3) * 0.12 }));
  o.push({ m: 'gnome', id: 'chair', p: MEETING.stand.clone(), yaw: P, s: 2.1 }); put('beanbox', 104.2, 5, -155.3, P, 1.5); put('gramophone', 109, 4.5, -155.6, P, 1.7); put('banker', 107.3, 5, -155.2, P, 1.3);
  for (const s of [-1, 1]) { put('torch', 106 + s * 5.4, 4, -154.6, undefined, 1.5); put('orangetree', 106 + s * 7.6, 4, -155, undefined, 1.4); put('applebasket', 106 + s * 8, 4, -167.4, undefined, 1.5); put('curtain', 106 + s * 2.2, 5, -153.3, P, 1.45); }
  put('wheelbarrow', 99.2, 4, -166.6, 0.6, 1.5); put('rug', 106, 4, -161.8, P / 2, 2.6);

  /* ------------------------------------------------ nursery */
  put('gardenbench', SHIRT.eye.x, -10.9, SHIRT.eye.z + 1.6, P, 1.5); put('gnome', SHIRT.eye.x - 1.9, -10.9, SHIRT.eye.z + 1.2, P, 1.5); put('wateringcan', SHIRT.eye.x + 1.9, -10.9, SHIRT.eye.z + 1.3, 1, 1.5);
  // shelves: one kind of plant per bay of 8 m, every level starts with another one, pots and cans at the posts
  for (const s of [-1, 1]) [-11.6, -6.9, -2.2].forEach((y, l) => {
    const Y = y + 0.32, z0 = s > 0 ? -253.2 : -239.8; for (let bay = 0; z0 - bay * 8 > -294; bay++) {
      const a = z0 - bay * 8, len = Math.min(7.2, a + 296.6), kind = (bay * 2 + l * 3 + (s > 0 ? 1 : 0)) % 6, row = (m: string, x: number, step: number, k: number, yaw?: number) => { const n = Math.max(1, Math.floor(len / step)); for (let e = 0; e < n; e++) put(m, 38 + s * x, Y, a - 0.4 - (len * (e + 0.5)) / n, yaw === undefined ? undefined : yaw + r.range(-0.05, 0.05), k * r.range(0.92, 1.08)); };
      if (kind === 0) { row('tomatoes', 14.9, 3.5, 1.12, P / 2); row('marigolds', 13.4, 1.4, 1.5); }
      else if (kind === 1) { row('lettuce', 13.6, 1.75, 1.7); row('lettuce', 15.1, 1.75, 1.7); }
      else if (kind === 2) { row('lavender', 14.9, 1.45, 1.55); row('lavender', 13.5, 1.8, 1.2); }
      else if (kind === 3) { row('seedlings', 13.4, 2.3, 1.6, P / 2); row('seedlings', 15, 2.3, 1.6, P / 2); }
      else if (kind === 4) { row('roses', 14.8, 1.6, 1.6); row('marigolds', 13.4, 1.4, 1.5); }
      else { row('cabbage', 13.6, 1.75, 1.65); row('cabbage', 15.1, 1.75, 1.65); }
      put(['claypots', 'wateringcan', 'beanbox'][(bay + l) % 3], 38 + s * 13.1, Y, a, s > 0 ? -P / 2 : P / 2, 1.7);
    }
  });
  [[-6.5, -250], [6.5, -254], [-6.5, -278], [6.5, -276], [-6.5, -291], [6.5, -290]].forEach(([x, z], i) => { const m = ['cabbage', 'tomatoes', 'sunflowers', 'cabbage', 'tomatoes', 'lettuce'][i]; if (m === 'tomatoes') for (const q of [-1, 1]) for (const e of [-1.5, 1.5]) put(m, 38 + x + q, -11.86, z + e, P / 2, 1.15); else for (let k = 0; k < 6; k++) put(m, 38 + x + (k % 2 ? 0.95 : -0.95), -11.86, z - 2 + Math.floor(k / 2) * 2, undefined, 1.5); });
  put('wateringcan', 42.8, -13, -243, undefined, 1.6); put('wheelbarrow', 33, -13, -270.6, 0.4, 1.5); put('hosereel', 43.6, -13, -268, 2.6, 1.5); put('gnome', 33.6, -12.4, -262, 1.9, 1.8); put('extinguisher', 45.2, -10.6, -299.8, 0, 1.6); put('claypots', 50.4, -13, -243, undefined, 2); put('claypots', 49, -13, -241, undefined, 1.7); put('applebasket', 51.6, -13, -240, undefined, 1.6);

  /* ------------------------------------------------ way out and duct */
  put('bucket', 33.4, -12, -331, undefined, 1.9); put('bucket', 42, -12, -346, undefined, 1.9); put('bucket', 45.4, -12, -333, undefined, 1.9); put('cart', 47, -12, -328, 0.4, 1.4); put('duck', 35.6, -12, -341, 1, 2.4); put('wheelbarrow', 30.6, -12, -345, 1.1, 1.5); put('gnome', 65.6, -4.2, -290, -1.7, 1.5);

  /* ------------------------------------------------ seed library */
  put('beanbox', -53, -2.2, 4, P / 2, 1.9, { id: 'beans' }); put('rug', -53, -4, 4, P / 2, 2.2); put('libraryladder', -57, -4, -7.1, 0, 1.05); put('libraryladder', -48, -4, 15.1, P, 1.05); put('libraryladder', -63.1, -4, 9, P / 2, 1.05);
  for (const [x, z, a] of [[-60, 11.5, 0.6], [-60, -3.5, 2.4]]) { put('table', x, -4, z, 0, 1.9); put('banker', x, -4 + 0.74 * 1.9, z, a, 1.6); put('books', x + 0.4, -4 + 0.74 * 1.9, z + 0.3, a, 1.5); for (const q of [-1, 1]) put('clubTeal', x + Math.sin(a) * 2 * q, -4, z + Math.cos(a) * 2 * q, a + (q > 0 ? P : 0), 1.5); }
  put('globe', -47.4, -4, -4.4, 0.5, 1.7); put('longcase', -41, -4, -7.6, -P / 2, 1.7); put('orchid', -53, -4, 9.6, undefined, 1.6); put('typewriter', -60.3, -4 + 0.74 * 1.9, 11, 0.8, 1.2); put('applebasket', -44, -4, 13, undefined, 1.5);
  for (let i = 0; i < 9; i++) { const x = -62.2 + i * 2.5; put(['shelf', 'shelfB', 'shelfC'][i % 3], x, 5.1, -9.95, 0, 1.6); put(['shelfB', 'shelfC', 'shelf'][i % 3], x, 5.1, 17.95, P, 1.6); } for (let i = 0; i < 9; i++) put(['shelfC', 'shelf', 'shelfB'][i % 3], -65.95, 5.1, -6 + i * 2.5, P / 2, 1.6);
  for (const [x, z] of [[-41.6, -8.4], [-41.6, 16.4]]) put('broad', x, 5.1, z, undefined, 2);
  // leaves are drawn in the light of their room: evening and lamps make them darker than the walls around them
  const GREEN = new Set(['lettuce', 'cabbage', 'marigolds', 'lavender', 'roses', 'tomatoes', 'sunflowers', 'seedlings', 'vine', 'orangetree']);
  for (const d of o) if (GREEN.has(d.m)) { const k = d.p.z < -230 ? [1.7, 2.3, 1.7] : d.p.z < -170 ? [2.4, 2.8, 2.6] : d.p.z < -60 ? [2, 1.7, 1.3] : [1.4, 1.5, 1.25]; const f = d.m === 'vine' ? 1.9 : 1; d.tint = [k[0] * f, k[1] * f, k[2] * f]; }
  return o.filter((d) => isProp(d.m) && d.m in KINDS); // own models are missing until the furniture file is built again
}

/** Hiding places of the luggage tags: in the air, off the way. */
export const TAGS = [v3(6.4, 5.4, 76), v3(17, 7.4, 10), v3(22, 13, -17.4), v3(0, -14.95, 21), v3(82, -9.5, -31), v3(66, 6.6, -31), v3(-34, -1.6, -117), v3(38, 20, -200), v3(-64.1, 11, 16.2), v3(24.2, 3.4, -297), v3(66, -0.6, -281)];
/** Hoop of the workshop, in the irrigation room. */
export const WORKSHOP = { p: v3(59, -11, -29.2), q: Quat.look(v3(1, 0, 0)) };

export function lamps(): LampDef[] {
  const W: [number, number, number] = [1, 0.62, 0.28], o: LampDef[] = [];
  [[4.5, -9, -84], [-4.5, -9, -96], [4.5, -9, -166], [-4.5, -9, -178]].forEach(([x, y, z], i) => o.push({ id: 'court' + i, p: v3(x, y, z), color: W, power: 5, range: 11 }));
  o.push({ id: 'pumpkin', p: v3(38, 4.6, -264), color: [1, 0.86, 0.62], power: 14, range: 20, spot: v3(0, -1, 0), angle: 24, cast: true, beam: 0.35 }, { id: 'beans', p: v3(-53, 11.6, 4), color: [1, 0.82, 0.55], power: 12, range: 18, spot: v3(0, -1, 0), angle: 21, cast: true, beam: 0.4 });
  o.push({ id: 'basin', p: v3(60, 7.6, -14), color: [0.55, 0.85, 1], power: 14, range: 28, spot: v3(0, -1, 0), angle: 26, beam: 0.35 }, { id: 'tankA', p: v3(73.4, -5, -26), color: W, power: 5, range: 11 }, { id: 'tankB', p: v3(73.4, -5, -2), color: W, power: 5, range: 11 });
  o.push({ id: 'stage', p: v3(CREST.eye.x, CREST.eye.y + 1.4, CREST.eye.z + 2.6), color: [1, 0.86, 0.62], power: 24, range: 60, spot: CREST.F.clone(), angle: 20 }, { id: 'gate', p: v3(38, 2.6, -211), color: [1, 0.8, 0.55], power: 12, range: 26, spot: v3(0, -0.52, -0.85), angle: 34 }); o.push({ id: 'jug', p: v3(JUICE.c.x, 23.2, JUICE.c.z), color: [1, 0.93, 0.78], power: 60, range: 48, spot: v3(0, -1, 0), angle: 17, cast: true, beam: 0.3 }, { id: 'speaker', p: v3(106, 12.4, -158.4), color: [1, 0.84, 0.6], power: 14, range: 16, spot: v3(0, -0.92, 0.38), angle: 20, cast: true, beam: 0.3 }); o.push({ id: 'exit', p: v3(38, 0.4, -346), color: [1, 0.4, 0.25], power: 2.4, range: 11 }); return o;
}
export function emitters(): EmitterDef[] {
  const o: EmitterDef[] = [{ id: 'tree', kind: 'leaves', p: v3(0, 3, -14), size: 6, rate: 1.6 }, { kind: 'dust', p: v3(-4, 2, 8), size: 14 }, { kind: 'steam', p: v3(112.3, -19.4, -200), rate: 0.35, size: 1.5 }, { kind: 'steam', p: v3(102.8, -19.4, -205.5), rate: 0.35, size: 1.5 }, { id: 'valveA', kind: 'drip', p: v3(61, 0.2, -9), rate: 26, size: 1.6 }, { id: 'valveA', kind: 'steam', p: v3(61, -15.8, -9), rate: 0.5, size: 2.2 }, { id: 'valveC', kind: 'steam', p: v3(76.4, 5.6, -26), rate: 0.5, size: 1.6 }];
  for (const [x, y, z, s] of [[0, -9.6, -90, 0.92], [38, -11.7, -200, 1.15]]) for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU; o.push({ kind: 'drip', p: v3(x + Math.sin(a) * 1.6 * s, y - 1.2 * s, z + Math.cos(a) * 1.6 * s), rate: 6 }); }
  for (const x of [56, 63, 70]) for (const z of [-30, -18, -2]) o.push({ id: 'valveB', kind: 'drip', p: v3(x, 7.8, z), rate: 9, on: false });
  for (const x of [30, 34, 42, 46]) for (const z of [-331, -343]) o.push({ id: 'sprinkler', kind: 'drip', p: v3(x, 1.7, z), rate: 7 }); for (const s of [-1, 1]) o.push({ kind: 'steam', p: v3(38 + s * 12, 1.5, -270), rate: 0.25, size: 2 }); return o;
}
export const HUMS = [{ what: 'fountain', p: v3(0, -10, -90) }, { what: 'fountain', p: v3(38, -12.5, -200) }, { what: 'cascade', p: v3(61, -14, -9) }, { what: 'pump', p: v3(78, -8, -14) }, { what: 'birds', p: v3(17, 9, 24) }, { what: 'birds', p: v3(-20, 12, -24) }, { what: 'bees', p: v3(30, -2, 37) }, { what: 'bees', p: v3(-30, -2, -35) }, { what: 'growlamp', p: v3(38, 4, -262) }, { what: 'drip', p: v3(38, -6, -338) }, { what: 'clock', p: v3(-41, -1, -7.6) }, { what: 'pump', p: v3(106, -21, -200) }, { what: 'drip', p: v3(90, -7, -245) }, { what: 'clock', p: v3(106, 6, -155) }];
