import { Quat, Rng, V3, clamp, v3 } from '../core/math';
import type { Thing, World } from '../sim/world';
import { POND } from './orchard-fruit';
import type { EmitterDef, LampDef, ThingDef } from './types';

const TAU = Math.PI * 2, TERRACES = 1;
/** The artificial sun is a switch: every shot brings the next weather, and it stays until the next shot. */
export const WEATHER = ['day', 'evening', 'night', 'rain'] as const;
const SKY = [{ sun: 1, power: 1, t: 2.5 }, { sun: 0.1, power: 0.42, t: 1.2 }, { sun: 0, power: 0.13, t: 2.2 }, { sun: 0.04, power: 0.4, t: 2 }];
/** paper lanterns: where they hang in the evening. They come down from the roof on their cords. */
const LANTERNS = [[-13, 4, 34], [12, 8, 37], [-20, 7, 15], [21, 5, 19], [3, 10, 20], [-11, 6, -2], [10, 9, -24], [-20, 3, -27], [18, 4, -41], [-4, 7, -40]].map(([x, y, z]) => v3(x, y, z));
/** moonflowers: open in the evening. The first one keeps something for whoever sees it. */
const FLOWERS = [[3.3, -15, -10.9, 2.1], [-16, -12, 27, 1.5], [16.2, -12, 24, 1.4], [-22.6, -8, 2, 1.7], [23, -8, 33, 1.5], [-29, -4, -21, 1.6], [16, -12, -36, 1.5], [-10, -16, -41, 1.3], [29.4, -4, 12, 1.5]];
const roof = (x: number) => 8 + 20 * Math.sqrt(Math.max(0, 1 - (x / 32) ** 2)) - 0.4;

export function weatherThings(): ThingDef[] {
  const r = new Rng(6), o: ThingDef[] = [];
  LANTERNS.forEach((p, i) => o.push({ id: 'paper' + i, p, shape: { r: 0.8 }, solid: false, model: 'paperlantern', visible: false, scale: 1 + (i % 3) * 0.14, glow: 0 }));
  FLOWERS.forEach(([x, y, z, s], i) => o.push({ id: 'moon' + i, p: v3(x, y, z), q: Quat.axis(0, 1, 0, r.range(0, TAU)), shape: { r: 0.6 * s }, solid: false, model: 'moonflower', visible: false, scale: s, glow: 0, data: { s } }));
  for (let i = 0; i < 16; i++) o.push({ id: 'fly' + i, p: v3(0, 0, 0), shape: { r: 0.1 }, solid: false, model: 'firefly', visible: false, glow: 0, data: { c: v3(r.range(-24, 24), r.range(-11, 3), r.range(-44, 40)), a: r.range(0, TAU), w: r.range(0.25, 0.6) } });
  o.push({ id: 'stars', p: v3(0, 8, -2), shape: { r: 1 }, solid: false, model: 'starvault', visible: false, glow: 0 }); return o;
}
export const weatherLamps = (): LampDef[] => LANTERNS.map((p, i) => ({ id: 'paper' + i, p: p.clone().add(v3(0, -0.9, 0)), color: [1, 0.6, 0.26], power: 9, range: 12, on: false }));
export const weatherEmitters = (): EmitterDef[] => Array.from({ length: 12 }, () => ({ id: 'rain', kind: 'drip', p: v3(0, 20, 0), rate: 14, size: 1.3, on: false }));

export class Weather {
  kind = 0; private t = 99; private time = 0; private open = 0; private down = 0; private dark = 0; private found = false; private drum = 0;
  private lanterns: Thing[]; private flowers: Thing[]; private flies: Thing[]; private stars: Thing; private rng = new Rng(44);
  constructor(private w: World) { const f = (s: string) => w.things.filter((t) => t.id.startsWith(s)); this.lanterns = f('paper'); this.flowers = f('moon'); this.flies = f('fly'); this.stars = w.thing('stars'); for (const e of w.emitters) if (e.id === 'rain') e.p = e.p.clone(); }
  /** the sun was hit: false while it is still turning */
  next() {
    if (this.t < 1.4) return false; const w = this.w, p = w.thing('sun').p; this.t = 0; this.kind = (this.kind + 1) % 4; const s = SKY[this.kind]; w.sunlight(s.sun, s.t); w.power(TERRACES, s.power, s.t); w.use('switch', p); w.fx('sparks', p, { size: 2 });
    for (const l of w.lamps) if (l.id.startsWith('paper')) l.on = this.kind === 1 || this.kind === 2; for (const e of w.emitters) if (e.id === 'rain') e.on = this.kind === 3; return true;
  }
  step(dt: number) {
    this.t += dt; const k = this.kind, near = (v: number, to: number, r: number) => v + clamp(to - v, -r * dt, r * dt); this.time += dt; if (k === 0 && this.open === 0 && this.down === 0 && this.dark === 0) return;
    const w = this.w, p = w.player.p, t = this.time, see = w.zone <= 3 || w.zone === 5 /* rooms with a view of the terraces */, ease = (x: number) => x * x * (3 - 2 * x); this.down = near(this.down, k === 1 || k === 2 ? 1 : 0, 0.45); this.open = near(this.open, k === 1 || k === 2 ? 1 : 0, 0.3); this.dark = near(this.dark, k === 2 ? 1 : 0, 0.5);
    this.lanterns.forEach((l, i) => { const h = LANTERNS[i], e = ease(clamp(this.down * 1.5 - (i % 5) * 0.12, 0, 1)), top = roof(h.x); l.visible = see && e > 0.01; l.p.set(h.x + Math.sin(t * 0.7 + i) * 0.22, top + (h.y - top) * e, h.z + Math.cos(t * 0.6 + i * 2) * 0.22); l.q.copy(Quat.axis(0, 0, 1, Math.sin(t * 0.7 + i) * 0.03)); l.glow = e * (0.5 + Math.sin(t * 5 + i * 3) * 0.02); });
    this.flowers.forEach((f, i) => { const e = ease(clamp(this.open * 1.4 - (i % 4) * 0.1, 0, 1)); f.visible = see && e > 0.01; f.scale = (f.data.s as number) * (0.15 + 0.85 * e); f.glow = e * (0.34 + Math.sin(t * 1.2 + i) * 0.06); });
    for (const f of this.flies) { f.visible = see && this.dark > 0.05; const { c, a, w: s } = f.data as { c: V3; a: number; w: number }; f.p.set(c.x + Math.sin(t * s + a) * 4 + Math.sin(t * s * 2.3) * 1.2, c.y + Math.sin(t * s * 1.7 + a * 2) * 1.6, c.z + Math.cos(t * s * 0.9 + a) * 4); f.glow = this.dark * Math.max(0, Math.sin(t * 1.9 + a * 5)) * 1.3; }
    this.stars.visible = see && this.dark > 0.02; this.stars.glow = this.dark * 0.5;
    if (this.open === 1 && !this.found) { this.found = true; const [x, y, z] = FLOWERS[0]; w.drop('hound', v3(x, y + 3.2, z), false); w.drop('shield', v3(x + 1.6, y + 2.6, z + 1.4), false); }
    if (k === 3) { // it rains around the ship, from the sprinklers under the roof
      const here = w.zone === TERRACES, r = this.rng; for (const e of w.emitters) if (e.id === 'rain') { e.on = here; e.p.set(clamp(p.x + r.range(-13, 13), -30, 30), Math.min(roof(p.x) - 1, p.y + r.range(5, 9)), clamp(p.z + r.range(-13, 13), -48, 44)); }
      if (here && (this.drum -= dt) <= 0) { this.drum = 0.16; if (r.next() < 0.03) w.use('sprinkler', v3(p.x, p.y + 6, p.z)); const x = r.range(-4.6, 4.6), z = clamp(p.z + r.range(-16, 16), -48, 44); w.fx('splash', v3(x, POND, z), { size: 0.22 }); }
    }
  }
}
