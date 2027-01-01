import { Quat, Rng, V3, v3 } from '../core/math';
import type { LevelDef } from '../level/types';
import type { LightReq, QuadBatch } from './fx';
import { Kit } from './kit';
import { FX } from './textures';

const COLORS = [[4.6, 0.5, 0.3], [4.4, 2.9, 0.7], [0.4, 3.6, 2.6], [0.9, 3.4, 0.5], [3.2, 0.9, 3.4]];
const TAU = Math.PI * 2;

/** A red hat with a white rim, sized for the head of a porter. */
export function hat() {
  const k = new Kit(), red: [number, number, number] = [0.6, 0.025, 0.03], white: [number, number, number] = [0.92, 0.92, 0.9];
  k.use('paint', white).torus(0.47, 0.13, 22, 10);
  k.use('paint', red).lathe([[0.47, 0], [0.44, 0.22], [0.33, 0.5], [0.22, 0.72]], 20);
  k.at(v3(0, 0.7, 0), Quat.axis(0, 0, 1, -0.75), () => k.lathe([[0.23, -0.06], [0.15, 0.24], [0.07, 0.5]], 16)); k.use('paint', white).ball(v3(0.42, 1.02, 0), v3(0.15, 0.15, 0.15), 14, 9);
  return k;
}

interface Bulb { p: V3; c: number; s: number }
/** Colored lights and snow for the Christmas flight. */
export class Festive {
  private bulbs: Bulb[] = []; private star: V3; private flakes: V3[] = []; private lamps: Bulb[] = [];
  constructor(level: LevelDef) {
    const rng = new Rng(24), add = (p: V3, i: number, s = 1) => this.bulbs.push({ p, c: i % COLORS.length, s });
    // the column with the hanging gardens makes a good tree: a string of lights winds around it
    const R = (y: number) => [[-7.5, 7.6], [-5.2, 7.3], [-4.6, 5.2], [2.4, 4.2], [3, 6], [3.8, 5.9], [4.6, 4.2], [11.4, 3.4], [12, 4.8], [12.8, 4.7], [13.6, 3.2], [21, 2.6]].reduce((a, q, i, l) => (i && y >= l[i - 1][0] && y <= q[0] ? l[i - 1][1] + ((q[1] - l[i - 1][1]) * (y - l[i - 1][0])) / (q[0] - l[i - 1][0]) : a), 2.6);
    for (let i = 0; i < 230; i++) { const t = i / 230, y = -7.4 + t * 28, a = t * TAU * 11, r = R(y); add(v3(Math.sin(a) * r, y, Math.cos(a) * r), i); }
    this.star = v3(0, 26, 0);
    // garlands along the balcony and from the dome to the column
    for (let i = 0; i < 144; i++) { const a = (i / 144) * TAU; add(v3(Math.sin(a) * 24.3, 5.9 - Math.abs(Math.sin(a * 12)) * 0.75, Math.cos(a) * 24.3), i); }
    for (let g = 0; g < 8; g++) { const a = ((g + 0.5) / 8) * TAU; for (let i = 1; i < 18; i++) { const t = i / 18, r = 3 + t * 21.5; add(v3(Math.sin(a) * r, 21 + t * 3 - Math.sin(t * Math.PI) * 4.5, Math.cos(a) * r), i + g); } }
    // two lines through the chute, and rows under the ceiling of the baggage hall
    const ch = level.paths.chute; for (let s = 4, i = 0; s < ch.len - 3; s += 3, i++) { const f = ch.at(s), up = v3(0, 1, 0), side = f.t.clone().cross(up).norm(), u = side.clone().cross(f.t).norm(); for (const k of [-1, 1]) add(f.p.clone().addS(side, k * 4.6).addS(u, 2.2 + Math.sin(i * 1.05) * 0.35), i + (k > 0 ? 2 : 0), 1.2); }
    const h = level.rooms!.hall; for (let r = 0; r < 5; r++) for (let i = 0; i < 26; i++) { const t = i / 25; add(v3(h.c.x - 30 + t * 60, -20.5 - Math.abs(Math.sin(t * Math.PI * 5)) * 1.8, h.c.z - 20 + r * 10), i + r, 1.3); }
    // a few of them really light the room
    for (let i = 7; i < this.bulbs.length; i += 13) this.lamps.push(this.bulbs[i]);
    for (let i = 0; i < 1300; i++) this.flakes.push(v3(rng.next(), rng.next(), rng.next()));
  }

  draw(b: QuadBatch, t: number, amount: number, req: LightReq[]) {
    const cam = b.cam;
    for (let i = 0; i < this.bulbs.length; i++) {
      const u = this.bulbs[i], d2 = (u.p.x - cam.x) ** 2 + (u.p.y - cam.y) ** 2 + (u.p.z - cam.z) ** 2; if (d2 > 8100) continue;
      const c = COLORS[u.c], k = 0.55 + 0.45 * Math.sin(t * 2.2 + u.c * 1.26);
      b.sprite(FX.dot, u.p, 0.12 * u.s, 0, c[0] * k + 0.5, c[1] * k + 0.5, c[2] * k + 0.5); b.sprite(FX.glow, u.p, 0.6 * u.s, 0, c[0] * k * 0.4, c[1] * k * 0.4, c[2] * k * 0.4);
    }
    if (cam.dist(this.star) < 90) { b.sprite(FX.flare, this.star, 2.6 + Math.sin(t * 1.7) * 0.25, 0, 5, 3.8, 1.5); b.sprite(FX.glow, this.star, 3.6, 0, 1.4, 0.95, 0.3); req.push({ p: this.star, r: 1, g: 0.8, b: 0.45, i: 9, range: 20 }); }
    const near = this.lamps.filter((l) => l.p.dist(cam) < 34).sort((x, y) => x.p.dist(cam) - y.p.dist(cam)).slice(0, 8);
    for (const l of near) { const c = COLORS[l.c], k = 0.55 + 0.45 * Math.sin(t * 2.2 + l.c * 1.26); req.push({ p: l.p, r: c[0] / 4.6, g: c[1] / 4.6, b: c[2] / 4.6, i: 3.4 * k, range: 9 }); }
    // snow: a box around the camera that repeats itself, so it never runs out
    const S = 36, n = Math.floor(this.flakes.length * amount), wrap = (v: number, c: number) => { const x = v - c + S / 2; return c - S / 2 + x - Math.floor(x / S) * S; };
    for (let i = 0; i < n; i++) {
      const f = this.flakes[i], w = i * 0.37, p = v3(wrap(f.x * S + Math.sin(t * 0.7 + w) * 0.7, cam.x), wrap(f.y * S - t * (0.9 + f.x * 0.9), cam.y), wrap(f.z * S + Math.cos(t * 0.6 + w) * 0.7, cam.z)), d = p.dist(cam);
      if (d < 1.6 || d > S / 2) continue; const a = Math.min(1, (S / 2 - d) / 5) * Math.min(1, (d - 1.6) / 2); b.sprite(FX.dot, p, 0.028 + f.z * 0.03, 0, 0.85 * a, 0.9 * a, a, 0.5 * a);
    }
  }
}
