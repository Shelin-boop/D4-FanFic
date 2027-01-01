// Chapter 5, The Baths: everything that stands, hangs and grows in the rooms.
import { Quat, Rng, V3, v3 } from '../core/math';
import { TUBES, type rooms } from './baths-rooms';
import type { PropDef, RGB } from './types';

type O = Partial<Omit<PropDef, 'm' | 'p' | 'yaw' | 's'>>;
export function furniture(r: ReturnType<typeof rooms>): PropDef[] {
  const P: PropDef[] = [], rng = new Rng(511), pi = Math.PI, h = pi / 2;
  const put = (m: string, x: number, y: number, z: number, yaw = 0, s = 1, o: O = {}) => { P.push({ m, p: v3(x, y, z), yaw, s, ...o }); };
  const any = <T,>(a: readonly T[]) => a[rng.int(a.length)], R = (a: number, b: number) => rng.range(a, b);
  const HATS = ['hat1', 'hat2', 'hat3', 'hat4'], CASES = ['case1', 'case2', 'case3', 'case4'], GLASS = ['bottle1', 'bottle2', 'bottle3', 'bottle4'], VASE = ['vaseA', 'vaseB', 'vaseC', 'vaseD'];

  const LEAF: O = { tint: [1.9, 2.1, 1.7] };
  /* ------------------------------------------------ the great hall */
  const piers = [-36, -24, -12, 0, 12, 24, 36], bays = [-42, -30, -18, -6, 6, 18, 30, 42];
  for (const s of [-1, 1]) {
    // tall palms along the pool, smaller green between them
    for (const z of piers) { const x = s * 14.1; put('pot', x, 0, z, 0, 1.9, { fixed: true }); put('palm', x, 1.1, z, R(0, 6), R(1.9, 2.3), LEAF); put('fern', x + R(-0.5, 0.5), 0.02, z + 1.5, R(0, 6), 1.7, LEAF); if (rng.next() < 0.7) put('broad', x + R(-0.5, 0.5), 0, z - 1.5, R(0, 6), 1.8, LEAF); }
    for (const z of bays) {
      const door = (s < 0 && z === -30) || (s > 0 && z === -18), well = (s > 0 && z === -6) || (s < 0 && z === -42);
      if (!door && !well) {
        // a long bench below the mosaic, with towels, cushions and what guests leave behind
        for (const k of [-2.1, -0.7, 0.7, 2.1]) put('bench', s * 25.6, 0, z + k * 1.15, h, 1.75, { fixed: true });
        put('cushion', s * 25.6, 0.9, z + R(-2, 2), s * h, 1.4); if (rng.next() < 0.6) put(any(HATS), s * 25.5, 0.9, z + R(-2.4, 2.4), R(0, 6), 1.2);
        put('urn', s * 25.4, 0, z + 5, 0, 1.5); put('urn', s * 25.4, 0, z - 5, 0, 1.5); put(any(['fern', 'broad', 'flowers']), s * 25.4, 1.98, z + 5, R(0, 6), 1.5, LEAF); put(any(['fern', 'broad', 'flowers']), s * 25.4, 1.98, z - 5, R(0, 6), 1.5, LEAF);
      }
      // little tables beside the loungers
      if (Math.abs(z) < 34) { const x = s * 15.4, a = z + 4.2; put('side', x, 0, a, 0, 1.25); const t = 0.71; put('coupe', x + 0.12, t, a + 0.1); put('coupe', x - 0.12, t, a - 0.08); if (rng.next() < 0.6) put(any(GLASS), x, t, a - 0.18); if (rng.next() < 0.5) put('books', x - 0.1, t, a + 0.16, R(0, 6)); }
      if (rng.next() < 0.5) put('bucket', s * R(12, 13), 0, z + R(-3, 3), R(0, 6), 1.5);
      // gallery: vases under the golden suns, chairs by the rail, ivy over the edge
      const open = (s < 0 && z === 30) || (s > 0 && (z === 6 || z === 42));
      if (!open) { put('topiary', s * 25.7, 10, z - 4.6, 0, 1.5, LEAF); put('topiary', s * 25.7, 10, z + 4.6, 0, 1.5, LEAF); put(any(VASE), s * 25.6, 10, z - 1.6, R(0, 6), 1.8); put(any(VASE), s * 25.6, 10, z + 1.6, R(0, 6), 1.8); put('sofa', s * 25.6, 10, z, s > 0 ? -h : h, 1.1); }
      if (rng.next() < 0.7) { put('bistro', s * 19.4, 10, z + 1, R(0, 6), 1.2); put('table', s * 19.4, 10, z, 0, 1.1); put('sidechair', s * 19.4, 10, z - 1.3, s > 0 ? 0 : pi, 1.1); put('cup', s * 19.3, 10.82, z + 0.1); put('cup', s * 19.5, 10.82, z - 0.15); }
      for (const k of [-4, -1.4, 1.4, 4]) if (rng.next() < 0.8 && !(s > 0 && z + k > -0.5 && z + k < 9.5)) put('ivy', s * 16.02, 11.02, z + k + R(-0.4, 0.4), -s * h, R(1.3, 1.9), LEAF);
      put('sconce', s * 26.44, 6.2, z + 6.8, -s * h, 2.2); put('pendant', s * 22, 18.75, z + 6, 0, 1.6);
    }
    // swimming rings and balls for the children, in heaps
    for (const z of [-33, 34]) { for (let i = 0; i < 4; i++) put('swimring', s * 13, i * 0.33, z, R(0, 6), 1.6); put('beachball', s * 12.6, 0, z + 1.6, 0, 1.6); put('beachball', s * 13.6, 0, z + 1.9, 1, 1.3); }
  }
  // crystal over the water
  for (const z of [-30, -6]) put('chandelier', 0, 33, z, 0, 2.6);
  // south end: tickets, telephone, and the scales nobody likes
  put('counter', -9, 0, 45.4, 0, 1.2); put('counter', -11.4, 0, 45.4, 0, 1.2); put('register', -9, 1.32, 45.4, pi); put('bell', -10.2, 1.32, 45.1); put('phone', -11.8, 1.32, 45.4); put('extinguisher', -13, 0.9, 47.6, pi, 1.3); put('clock', -10.4, 5.4, 47.75, pi, 2.4);
  for (const x of [-6.6, -5.1]) put('rope', x, 0, 43.4, 0, 1); put('cart', 9, 0, 45.6, pi, 1.2); put('cart', 11, 0, 45.4, pi + 0.2, 1.2);
  for (const s of [-1, 1]) { put('palm', s * 6.6, 0, 46, R(0, 6), 2.2); put('palm', s * 8.8, 0, -46.4, R(0, 6), 2.4); put('broad', s * 7.6, 0, -46, R(0, 6), 2); put('banner', s * 14.2, 23, 47.7, pi, 1.5); }
  // a toy that somebody misses, on the ground of the pool
  put('submarine', 4.4, -7, -21, 0.7, 2.6); for (let i = 0; i < 7; i++) put('duck', R(-9, 9), -0.6, R(-30, 30), R(0, 6), 1.8);
  for (let i = 0; i < 9; i++) put(any(['starfish', 'cone', 'spiral', 'coupe', 'hat2']), R(-9, 9), -6.9, R(-32, 32), R(0, 6), 1.6);

  /* ------------------------------------------------ changing rooms */
  for (const z of [70, 84]) { for (const k of [-3.1, -1, 1.2, 3]) { const m = rng.next(); if (m < 0.35) put(any(HATS), R(-0.3, 0.3), 0.63, z + k, R(0, 6), 1.15); else if (m < 0.6) put(any(CASES), 0, 0.63, z + k, h + R(-0.2, 0.2), 1); else put('cushion', R(-0.2, 0.2), 0.63, z + k, R(0, 6), 1.1); } }
  for (const [x, z, a] of [[-6.6, 60, 0.4], [6.6, 74, 2], [-6.6, 90, 1]] as const) { put('hatstand', x, 0, z, a, 1.25); for (let i = 0; i < 2; i++) put(any(HATS), x + (i ? 0.2 : -0.2), 2.06 + i * 0.05, z, R(0, 6), 1.1, {}); put('umbrellas', x + 0.6, 0, z + 0.5, a, 1.2); }
  for (const [x, z] of [[-7.4, 66.4], [7.4, 80.6], [7.4, 61.5], [-7.4, 85.6]]) { put(any(CASES), x, 0, z, R(0, 6), 1.2); put(any(CASES), x + 0.2, 0, z + 0.9, R(0, 6), 1.1); }
  for (const s of [-1, 1]) { put('palm', s * 8.2, 0, 96, R(0, 6), 1.5); put('palm', s * 8.2, 0, 58, R(0, 6), 1.5); for (let z = 61; z < 97; z += 10.5) put('sconce', s * 9.9, 5.2, z, -s * h, 2.2); }
  put('swimring', 5.5, 0, 66, 0.5, 1.4); put('beachball', -5.2, 0, 78, 0, 1.6); put('beachball', 4.8, 0, 90, 0, 1.3); put('clock', 0, 10.4, 97.7, pi, 1); put('extinguisher', -8.9, 1.4, 64.5, h, 1.2); put('bucket', 5.8, 0, 88, 0, 1.5);

  /* ------------------------------------------------ steam bath */
  { const H = r.H, on = (a: number, d: number) => [H.x + Math.sin(a) * d, H.z + Math.cos(a) * d] as const;
    for (let k = 0; k < 8; k++) {
      const a = (k * pi) / 4, [x, z] = on(a, 16.1), door = k === 2 || k === 6 || k === 4;
      if (!door) { put('ewer', x + 1.9, H.y + 0.9, z, R(0, 6), 1.8); for (const d of [-3.6, 3.6]) { const [cx, cz] = [x + Math.cos(a) * d, z - Math.sin(a) * d]; put('urn', cx, H.y + 0.9, cz, 0, 1.2); put('fern', cx, H.y + 2.5, cz, R(0, 6), 1.3); } }
      const [bx, bz] = on(a + 0.4, 9.6); put('stool', bx, H.y, bz, R(0, 6), 1.1); const [ux, uz] = on(a + 0.52, 9.3); put('bucket', ux, H.y, uz, R(0, 6), 1.6); if (k % 2) put('burner', bx, H.y + 0.89, bz, 0, 1.4);
    }
    for (let i = 0; i < 5; i++) { const [x, z] = on(i * 1.3 + 0.3, R(2.5, 5)); put(any(['cushion', 'ewer', 'bucket', 'kylix']), x, H.y + 1.36, z, R(0, 6), 1.6); }
    for (const k of [1, 3, 5, 7]) { const [x, z] = on((k * pi) / 4 + pi / 8 - 0.13, 16.6); put('palm', x, H.y, z, R(0, 6), 1.7); }
  }

  /* ------------------------------------------------ cistern: old jars on the ground, seen when the water is gone */
  for (let i = 0; i < 34; i++) { const x = R(-145, -91), z = R(-9, 25); if (TUBES.some((t) => Math.hypot(t.x - x, t.z - z) < 4) || (Math.abs(((x + 148) % 10) - 5) > 3.6 && Math.abs(((z + 12) % 10) - 5) > 3.6)) continue; put(any([...VASE, ...VASE, 'ewer', 'starfish', 'clam', 'helmetshell']), x, -8, z, R(0, 6), R(1.5, 2.4)); }
  put('helmet', -121.5, -8, 1.5, 0.6, 2); put('trunk', -124, -8, 0, 0.5, 2); put('submarine', -96, -8, 20, 2, 2.4);
  for (const [x, z] of [[-106, -10.6], [-120, -10.6], [-91, 12], [-145.5, 2]] as const) put('vaseB', x, -7.98, z, R(0, 6), 2.6);

  /* ------------------------------------------------ aquarium: a reef on both sides of the glass */
  { const REEF = ['staghorn', 'elkhorn', 'antler', 'plate', 'brain', 'redcoral', 'cupcoral', 'cauli', 'cactus', 'needle', 'rose'] as const;
    const TINT: RGB[] = [[2, 1.9, 1.7], [2.4, 1.1, 0.9], [2.4, 1.7, 0.7], [1.5, 1.2, 2.4], [1, 2.1, 1.8], [2.4, 0.9, 1.6]];
    // the glass tunnel runs along z of about -18 to -26: coral grows higher, the further away it is
    const mid = (x: number) => r.paths.glass.pts.reduce((a, p) => (Math.abs(p.x - x) < Math.abs(a.x - x) ? p : a)).z;
    for (let i = 0; i < 46; i++) {
      const s = i % 2 ? 1 : -1, x = R(52, 110), z0 = mid(x) + s * R(6.8, 14), z = Math.max(-41.5, Math.min(-6.5, z0)), m = any(REEF), k = R(3.6, 7.4);
      put(m, x, r.hgt(x, z) - 0.15, z, R(0, 6), k, { tint: any(TINT) });
      for (let j = 0; j < 3; j++) { const a = R(0, 6), d = R(2.2, 4.2), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (px < 51 || px > 111 || pz > -5.5 || pz < -42.5) continue; put(any(REEF), px, r.hgt(px, pz) - 0.1, pz, R(0, 6), R(1.8, 3.8), { tint: any(TINT) }); }
    }
    for (let i = 0; i < 46; i++) { const x = R(51, 111), z = R(-42, -6); put(i % 4 ? 'blade' : 'fern', x, r.hgt(x, z) - 0.1, z, R(0, 6), R(2.4, 5), { tint: [1, 2.1, 1.3] }); }
    for (let i = 0; i < 26; i++) { const x = R(51, 111), z = R(-42, -6), m = any(['starfish', 'clam', 'helmetshell', 'spiral', 'thorny']); put(m, x, r.hgt(x, z) + 0.05, z, R(0, 6), R(1.6, 3.2), m === 'starfish' ? { q: Quat.axis(1, 0, 0, -h), tint: [1, 0.6, 0.4] } : {}); }
    // somebody has furnished it for him
    const gy = (x: number, z: number) => r.hgt(x, z) - 0.05; put('sofa', 84, gy(84, -36), -36, 0.3, 2); put('gramophone', 88.5, gy(88.5, -35.5), -35.5, -0.5, 2.4); put('trunk', 70, gy(70, -38), -38, 0.8, 2.4); put('helmet', 66, gy(66, -12), -12, 0.4, 2.6); put('longcase', 97, gy(97, -11), -11, pi, 2);
  }

  /* ------------------------------------------------ foot of the tower */
  { const T = r.TW, y = T.y;
    put('counter', T.x + 7.6, y, T.z + 6, -h, 1.2); put('register', T.x + 7.6, y + 1.32, T.z + 6, -h, 1.1); put('bell', T.x + 7.3, y + 1.32, T.z + 5.2); for (let i = 0; i < 5; i++) put('swimring', T.x + 6.6, y + i * 0.35, T.z + 8.2, R(0, 6), 1.7);
    for (const k of [0, 1, 2, 3]) { put('rope', T.x - 4 + k * 1.6, y, T.z + 5.2, 0, 1.05); put('rope', T.x - 4 + k * 1.6, y, T.z - 6.2, 0, 1.05); }
    for (const [x, z] of [[-8, -8], [8, -8.4], [-8, 8]]) { put('palm', T.x + x, y, T.z + z, R(0, 6), 1.8); put('fern', T.x + x * 0.86, y, T.z + z * 0.8, R(0, 6), 1.6); }
    put('poster1', T.x - 4.5, y + 3.4, T.z - 9.85, 0, 1.4); put('poster2', T.x + 4.5, y + 3.4, T.z - 9.85, 0, 1.4); put('poster3', T.x - 4.5, y + 3.4, T.z + 9.85, pi, 1.4); put('poster4', T.x + 4.5, y + 3.4, T.z + 9.85, pi, 1.4);
    // rings on hooks, all the way up
    for (let i = 0; i < 18; i++) { const a = (i % 4) * h, d = v3(Math.sin(a), 0, Math.cos(a)), u = v3(Math.cos(a), 0, -Math.sin(a)), c = v3(T.x, 19.6 + i * 1.72, T.z).addS(d, 9.72).addS(u, ((i * 2.3) % 9) - 4.5); P.push({ m: 'swimring', p: c, q: Quat.look(d.clone().mul(-1)).mul(Quat.axis(1, 0, 0, h)), s: 1.8, fixed: true, tint: [[1, 1, 1], [1, 0.6, 0.5], [0.6, 0.9, 1], [1, 0.9, 0.5]][i % 4] as RGB }); }
    for (let i = 0; i < 6; i++) put(any(['beachball', 'bucket', 'duck']), T.x + R(-6, 6), y, T.z + R(-3, 4), R(0, 6), 1.5);
  }

  /* ------------------------------------------------ quiet room */
  { const y = r.R.y0;
    put('rug', 44.5, y + 0.01, 6.5, 0, 1.9); put('rug', 55, y + 0.012, 5.5, h, 1.7);
    for (const [x, z, a] of [[52, 2.6, pi + 0.35], [55, 2.2, pi], [58, 2.6, pi - 0.35]]) put('clubTeal', x, y, z, a + pi, 1.35);
    put('side', 53.5, y, 1.9, 0, 1.3); put('side', 56.5, y, 1.9, 0, 1.3); put('cup', 53.5, y + 0.75, 1.9, 0, 1.2); put('books', 56.5, y + 0.75, 1.9, 0.4, 1.2);
    for (const x of [36.6, 38.4, 57, 58.8, 60.6]) put('shelfB', x, y, 14.1, pi, 1.35); put('sofa', 49, y, 13.2, pi, 1.4); put('coffee', 49, y, 11.2, 0, 1.3); put('tablelamp', 48.4, y + 0.57, 11.2, 0, 1.4); put('kylix', 49.6, y + 0.57, 11.2, 0, 1.4);
    put('gramophone', 61.4, y, 6.4, -h, 1.6); put('pianoGrand', 59.6, y, 10.4, -h, 1.25); put('stool', 57.2, y, 10.8, 0, 1.1); put('torch', 35.4, y, 13.2, 0, 1.6); put('torch', 61.8, y, -0.4, 0, 1.6); put('torch', 47.6, y, -0.5, 0, 1.6);
    for (const x of [49, 61]) put('curtain', x, y, -1.05, 0, 1.75, { tint: [0.35, 0.75, 0.8] });
    for (const [x, z] of [[35.6, -0.2], [62, 13.4], [62, 3.4]]) { put('palm', x, y, z, R(0, 6), 1.4); } put('fern', 52.5, y, 13.4, 0, 1.4); put('burner', 45.2, y, 9.8, 0, 1.6); put('burner', 45.2, y, 3.2, 0, 1.6);
  }

  /* ------------------------------------------------ cable corridor: the next house begins here */
  for (let i = 0; i < 4; i++) { const z = -64.5 - i * 5.6; put('panel', -3.85, 15.4, z, h, 1.5); put('panel', 3.85, 15.4, z - 2.8, -h, 1.5); put(i % 2 ? 'relay' : 'galvano', -3.2 + (i % 2) * 6.4, 11.05, z, R(0, 6), 1.8); }
  put('trunk', 2.9, 11, -88, 0.2, 1.2); put('typewriter', 2.9, 11.65, -88, pi, 1.2); put('phone', -2.8, 11, -87, 0.4, 1.4);
  void V3; return P;
}
