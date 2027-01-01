import type { Gfx, Quality } from './render/gfx';
import { LADDER, PLAIN } from './render/governor';
import { Pilot } from './sim/pilot';
import { Loaded, newWorld } from './sim/create';
import type { Input, World } from './sim/world';

const DT = 1 / 120;
export interface BenchRow { name: string; fps: number; p99: number; max: number; late: number; cpu: number; gpu: number; room: number; frames: number }
export interface BenchResult { rows: BenchRow[]; device: string; api: string; refresh: number; text(): string }
/** The three heaviest places: a crowded atrium, the fast chute, the baggage hall with the boss. */
export const SCENES: { name: string; until: (w: World) => boolean; setup?: (w: World) => void }[] = [
  { name: 'atrium', until: (w) => w.script.stage === 1 && w.enemies.some((e) => e.p.dist(w.player.p) < 32), setup: (w) => w.spawnGroup('atrium2', true) },
  { name: 'chute', until: (w) => w.zone === 2 },
  { name: 'hall', until: (w) => w.script.stage === 5, setup: (w) => { w.spawnGroup('hall2', true); w.spawnGroup('boss', true); } },
];

/** Flies the same route at three resolutions, and once without the new light effects, with automatic quality turned off. */
export class Bench {
  private i = 0; private k = -1; private t = 0; private ms: number[] = []; private cpu: number[] = []; private gpu: number[] = []; world!: World; private pilot!: Pilot; rows: BenchRow[] = []; done = false; private sizes: { name: string; scale: number; base?: Quality }[] = [];
  constructor(private g: Gfx, private data: Loaded, private begin: (w: World) => void, private secs = 8) {
    const W = g.canvas.width, H = g.canvas.height, add = (h: number, n: string) => { const s = h / H; if (s < 0.97) this.sizes.push({ name: `${n} ${Math.round(W * s)} x ${h}`, scale: s }); };
    this.sizes.push({ name: `Full screen ${W} x ${H}`, scale: 1 }, { name: 'Full screen without shadows from machines, light beams and pool reflection', scale: 1, base: PLAIN }); add(1440, 'QHD'); add(1080, 'Full HD'); if (this.sizes.length < 3) this.sizes.push({ name: `Two thirds ${Math.round(W * 0.67)} x ${Math.round(H * 0.67)}`, scale: 0.67 });
    this.size(); this.scene();
  }
  get label() { return `Frame rate test ${this.i * 3 + this.k + 1} of ${this.sizes.length * 3}: ${this.sizes[this.i].name}. The computer flies.`; }
  private size() { Object.assign(this.g.q, this.sizes[this.i].base ?? LADDER[0], { scale: this.sizes[this.i].scale }); this.g.apply(); this.ms = []; this.cpu = []; this.gpu = []; }
  /** Plays forward without pictures until the interesting place is reached. */
  private scene() {
    this.k++; const s = SCENES[this.k], w = (this.world = newWorld(this.data, 1, 7)); this.pilot = new Pilot(w, true);
    for (let n = 0; n < 120 * 150 && !s.until(w); n++) { w.step(DT, this.pilot.steer(DT)); w.ev.length = 0; } s.setup?.(w); w.ev.length = 0; this.t = -0.8; this.begin(w);
  }
  input(): Input { return this.pilot.steer(DT); }
  /** Called once per rendered frame. Returns true when a new scene started. */
  frame(ms: number, cpu: number, gpu: number): boolean {
    this.t += Math.min(ms, 250) / 1000; if (this.t <= 0) return false; this.ms.push(ms); this.cpu.push(cpu); if (gpu > 0) this.gpu.push(gpu);
    if (this.t < this.secs) return false;
    if (this.k < SCENES.length - 1) { this.scene(); return true; }
    const s = this.ms.slice().sort((a, b) => a - b), mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), hi = (a: number[]) => (a.length ? a.slice().sort((x, y) => x - y)[Math.floor(a.length * 0.95)] : 0), m = mean(s), g = hi(this.gpu), c = hi(this.cpu);
    this.rows.push({ name: this.sizes[this.i].name, fps: 1000 / m, p99: s[Math.floor(s.length * 0.99)], max: s[s.length - 1], late: s.filter((x) => x > 18.5).length / s.length, cpu: mean(this.cpu), gpu: mean(this.gpu), room: g > 0 ? 1000 / Math.max(g, c) : 0, frames: s.length });
    this.i++; this.k = -1; if (this.i >= this.sizes.length) { this.done = true; return false; }
    this.size(); this.scene(); return true;
  }
  result(device: string, api: string, refresh: number): BenchResult {
    const rows = this.rows; return { rows, device, api, refresh, text: () => ['Tolliver Deep frame rate test', `${device}, ${api}, monitor about ${refresh} Hz`, ...rows.map((r) => `${r.name}: ${r.fps.toFixed(1)} fps average, slowest 1% ${r.p99.toFixed(1)} ms, longest frame ${r.max.toFixed(1)} ms, below 60 fps ${(r.late * 100).toFixed(2)}% of ${r.frames} frames, CPU ${r.cpu.toFixed(2)} ms, GPU ${r.gpu > 0 ? r.gpu.toFixed(2) : '?'} ms, without limit about ${r.room > 0 ? Math.round(r.room) : '?'} fps`), navigator.userAgent].join('\n') };
  }
}
