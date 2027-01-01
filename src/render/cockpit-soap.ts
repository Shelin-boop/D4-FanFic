import { Quat, Rng, V3, clamp, v3 } from '../core/math';
import { Kit } from './kit';
import type { Actor } from './view';

/** Flakes of foam on the window: each one lands, sticks for a moment, and then the air takes it along towards the edge. */
const KINDS = 3, MANY = 14;
export const soapModel = (seed: number) => {
  const k = new Kit(), r = new Rng(seed * 31 + 5); k.dark = 0.35; const lump = (x: number, y: number, s: number) => { const g = r.range(0.92, 1); k.use('enamel', [g, g, g]).at(v3(x, y, 0), Quat.axis(1, 0, 0, Math.PI / 2), () => k.ball(v3(), v3(s, s * 0.7, s), s > 0.25 ? 14 : 8, s > 0.25 ? 5 : 3, 0, 1)); };
  lump(0.05, 0, 0.56); lump(-0.38, 0.22, 0.4); lump(0.3, -0.36, 0.36); for (let i = 0; i < 34; i++) { const a = i * 2.39996 + seed, d = (0.25 + 0.55 * Math.sqrt(i / 34)) * (1 + 0.22 * Math.sin(a * 3 + seed * 2) + r.range(-0.1, 0.1)); lump(Math.sin(a) * d * 1.15, Math.cos(a) * d, r.range(0.15, 0.32) * (1.25 - d * 0.5)); }
  const N = k.bufs.enamel!.nrm; for (let i = 0; i < N.length; i += 3) { const n = v3(N[i], N[i + 1] + 0.3, N[i + 2] + 0.9).norm(); N[i] = n.x; N[i + 1] = n.y; N[i + 2] = n.z; } return k;
};
export const putSoap = (put: (n: string, k: Kit) => void) => { for (let i = 0; i < KINDS; i++) put('c-soap' + i, soapModel(i)); };

interface Flake { t: number; life: number; at: V3; v: V3; s: number; turn: number; q: Quat }
export class Soap {
  private seen = -1; private r = new Rng(7); private n = 0; private l: Flake[] = Array.from({ length: MANY }, () => ({ t: 9, life: 0, at: v3(), v: v3(), s: 0, turn: 0, q: new Quat() }));
  /** the flakes of one cockpit */ static make(add: (m: string) => Actor) { return Array.from({ length: MANY }, (_, i) => { const a = add('c-soap' + (i % KINDS)); a.show(false); a.tint([1.7, 1.7, 1.75]); return a; }); }
  /** soap: how many flakes have hit the window since the start, counted by the simulation. */
  step(actors: Actor[], soap: number, speed: number, dt: number) {
    if (this.seen < 0 || this.seen > soap) this.seen = soap; this.seen = Math.max(this.seen, soap - 6); const r = this.r;
    while (this.seen + 1 <= soap) {
      this.seen++; const f = this.l[this.n++ % MANY], side = r.next() < 0.5 ? -1 : 1, x = side * r.range(0.16, 0.78), y = r.range(-0.24, 0.52); // never in the middle, where the sight is
      f.t = 0; f.life = r.range(0.9, 2.1); f.at = v3(x, Math.abs(x) < 0.3 && y < 0.12 && y > -0.12 ? y + 0.3 : y, -1.24 + Math.abs(x) * 0.12); f.s = r.range(0.032, 0.085); f.turn = r.range(0, Math.PI * 2); f.v = v3(f.at.x, f.at.y + 0.1, 0).norm().mul(r.range(0.05, 0.16)); f.q = Quat.look(f.at.clone().norm());
    }
    this.l.forEach((f, i) => {
      const a = actors[i]; if (f.t >= f.life) { a.show(false); return; } f.t += dt; const k = f.t / f.life, land = clamp(f.t / 0.07, 0, 1), go = Math.max(0, f.t - f.life * 0.45); f.at.addS(f.v, dt * go * (1 + speed * 0.05));
      const z = f.s * (1.35 - 0.35 * land) * clamp((1 - k) * 3.2, 0, 1), w = v3(Math.cos(f.turn), Math.sin(f.turn), 0); a.show(true); a.place(f.at, f.q.clone().mul(Quat.axis(0, 0, 1, Math.atan2(w.y, w.x)))); a.e.setLocalScale(z * (1 + 0.2 * (1 - land)), z, z * (0.4 + 0.5 * land));
    });
  }
}
