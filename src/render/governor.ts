import type { Gfx, Quality } from './gfx';

/** Steps from full picture to fastest picture. The frame rate is never what gives way. */
export const LADDER: Quality[] = [
  { scale: 1, bloom: true, msaa: 4, lights: 24, particles: 1 },
  { scale: 0.9, bloom: true, msaa: 4, lights: 24, particles: 1 },
  { scale: 0.8, bloom: true, msaa: 4, lights: 20, particles: 0.9 },
  { scale: 0.72, bloom: true, msaa: 4, lights: 16, particles: 0.8 },
  { scale: 0.62, bloom: true, msaa: 4, lights: 14, particles: 0.7 },
  { scale: 0.54, bloom: true, msaa: 2, lights: 10, particles: 0.6 },
  { scale: 0.45, bloom: false, msaa: 2, lights: 8, particles: 0.5 },
];

/** Measures frames and holds the target frame rate by lowering the picture quality early enough. */
export class Governor {
  level = 0; enabled = true; refresh = 60; fps = 60; ms = 16.7; worst = 16.7; gpu = 0; cpu = 0; target = 60;
  private win: number[] = []; private all: number[] = []; private bad = 0; private good = 0; private wait = 8; private hold = 1.5; private failed = -1; private t = 0;
  constructor(private g: Gfx) {}

  /** Refresh rate from the shortest typical frame distance. */
  detect(ms: number[]) { const s = ms.filter((x) => x > 1.5 && x < 60).sort((a, b) => a - b); if (s.length < 20) return; const m = s[Math.floor(s.length * 0.25)], f = 1000 / m; this.refresh = [30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 160, 165, 170, 180, 200, 240, 280, 300, 360, 480].reduce((a, b) => (Math.abs(b - f) < Math.abs(a - f) ? b : a)); }

  goal(set: number) { const px = this.g.canvas.width * this.g.canvas.height, want = set || (px > 6e6 ? 90 : 120); this.target = Math.max(60, Math.min(this.refresh, want)); }

  set(level: number) { this.level = Math.max(0, Math.min(LADDER.length - 1, level)); Object.assign(this.g.q, LADDER[this.level]); this.g.apply(); this.hold = 1.2; this.bad = this.good = 0; this.win.length = 0; }

  /** ms: distance to the previous frame, cpu and gpu: work per frame (gpu is 0 when the browser does not tell). */
  frame(ms: number, cpu: number, gpu: number) {
    if (ms > 250) { this.win.length = 0; this.hold = 1; return; } // tab was in the background
    this.cpu += (cpu - this.cpu) * 0.05; if (gpu > 0) this.gpu += (gpu - this.gpu) * 0.05;
    this.all.push(ms); this.t += ms;
    if (this.t > 500) { const s = this.all.slice().sort((a, b) => a - b); this.ms = this.t / this.all.length; this.fps = 1000 / this.ms; this.worst = s[Math.min(s.length - 1, Math.floor(s.length * 0.98))]; this.all.length = 0; this.t = 0; }
    if (!this.enabled) return;
    if (this.hold > 0) { this.hold -= ms / 1000; return; }
    this.win.push(ms); const n = Math.round(this.target / 3); if (this.win.length < n) return;
    const s = this.win.sort((a, b) => a - b), mean = s.reduce((a, b) => a + b, 0) / s.length, goal = 1000 / this.target, p80 = s[Math.floor(s.length * 0.8)]; this.win = [];
    const late = mean > goal * 1.07 || p80 > goal * 1.35, alarm = mean > 17.6, span = (mean * s.length) / 1000;
    const cpuBound = this.gpu > 0 && this.gpu < goal * 0.55 && this.cpu > goal * 0.75;
    if (late && !cpuBound) {
      this.good = 0; this.bad += alarm ? 2 : 1;
      if (this.bad >= 2 && this.level < LADDER.length - 1) { this.failed = this.level; this.wait = Math.min(120, this.wait * 1.8); const over = this.gpu > 0 ? this.gpu / goal : mean / goal; this.set(this.level + (over > 1.7 ? 3 : over > 1.3 ? 2 : 1)); }
    } else {
      this.bad = 0; this.good += span; if (this.level === 0) return;
      const up = LADDER[this.level - 1], cur = LADDER[this.level], cost = (up.scale / cur.scale) ** 2;
      // step back up only when the measured GPU time leaves room for it
      const room = this.gpu > 0 ? this.gpu * cost < goal * 0.78 : this.good > this.wait * 2; if (this.good > (this.level - 1 === this.failed ? this.wait : 4) && room) this.set(this.level - 1);
    }
  }
}
