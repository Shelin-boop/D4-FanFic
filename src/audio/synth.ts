// All sounds are calculated here from sine waves and noise. No recordings, nothing borrowed.
export const RATE = 44100;
type Gen = (t: number, i: number) => number;
const TAU = Math.PI * 2;
let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
const env = (t: number, a: number, d: number) => (t < a ? t / a : Math.exp(-(t - a) / d));
const make = (len: number, f: Gen) => { seed = 4711; const n = Math.floor(len * RATE), o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = f(i / RATE, i); const m = Math.min(400, n); for (let i = 0; i < m; i++) o[n - 1 - i] *= i / m; return o; };
/** one pole filters with moving cutoff */
const lp = () => { let y = 0; return (x: number, hz: number) => (y += (x - y) * Math.min(1, 1 - Math.exp((-TAU * hz) / RATE))); };
const hp = () => { const l = lp(); return (x: number, hz: number) => x - l(x, hz); };
const sweep = (f0: number, f1: number, k: number) => { let p = 0; return (t: number) => { p += (f1 + (f0 - f1) * Math.exp(-t * k)) / RATE; return p; }; };
const sin = (p: number) => Math.sin(p * TAU), saw = (p: number) => 2 * (p - Math.floor(p)) - 1, sat = (x: number) => Math.tanh(x);
const bellTone = (t: number, f: number, d: number, parts = [1, 2.76, 5.4, 8.93], amp = [1, 0.55, 0.35, 0.18]) => { let s = 0; for (let k = 0; k < parts.length; k++) s += sin(t * f * parts[k]) * amp[k] * Math.exp((-t * (1 + k * 0.9)) / d); return s; };

export function sounds(): Record<string, Float32Array> {
  const S: Record<string, Float32Array> = {};
  { const p = sweep(1900, 420, 34), q = sweep(960, 210, 30), f = lp(); S.cutter = make(0.17, (t) => f(sat((saw(p(t)) * 0.4 + sin(q(t)) * 0.8) * 1.4), 6500) * env(t, 0.002, 0.045) * 0.5); }
  { // Gauss gun: hard crack, metal ring and a low push
    const a = sweep(260, 46, 30), h = hp(), l = lp(), z = sweep(5200, 700, 60); S.gauss = make(0.42, (t) => { const n = rnd(); return sat(h(n, 1800) * env(t, 0.0006, 0.012) * 1.6 + l(n, 900) * env(t, 0.001, 0.05) * 1.5 + sin(a(t)) * env(t, 0.001, 0.075) * 1.5 + saw(z(t)) * env(t, 0.0005, 0.016) * 0.5 + bellTone(t, 1480, 0.06) * 0.12) * 0.72; }); }
  { const f = lp(), p = sweep(90, 230, 3); S.hound = make(0.75, (t) => sat((f(rnd(), 500 + 2600 * Math.exp(-t * 5)) * 2.2 + sin(p(t)) * 0.5) * env(t, 0.012, 0.22)) * 0.6); }
  { const f = lp(); S.flare = make(0.5, (t) => f(rnd(), 3500) * env(t, 0.004, 0.12) * 0.8); }
  { const p = sweep(620, 170, 14), f = lp(); S.bolt = make(0.32, (t) => f(sat(saw(p(t)) * 0.7 + sin(p(0) * 0.5) * 0.5), 2400) * env(t, 0.004, 0.09) * 0.55); }
  { const p = sweep(2600, 1100, 40); S.thorn = make(0.14, (t) => (sin(p(t)) * 0.6 + rnd() * 0.25) * env(t, 0.001, 0.03) * 0.5); }
  { const p = sweep(70, 160, 6); S.parcel = make(0.6, (t) => sat(sin(p(t)) + saw(t * 82) * 0.4) * env(t, 0.02, 0.2) * 0.6); }
  const boom = (len: number, f0: number, d: number, crack: number) => { const p = sweep(f0, 26, 9 / len), l = lp(), l2 = lp(); return make(len, (t) => { const n = rnd(); return sat(l(n, 240 + 5200 * Math.exp((-t * 9) / len)) * env(t, 0.002, d) * 2.4 + sin(p(t)) * env(t, 0.003, d * 0.9) * 1.3 + l2(n, 7000) * env(t, 0.0005, 0.015) * crack) * 0.85; }); };
  S.boom = boom(1.5, 120, 0.26, 1); S.bigboom = boom(2.8, 95, 0.6, 1.2); S.smallboom = boom(0.8, 170, 0.12, 0.8);
  S.metal = make(0.4, (t) => (bellTone(t, 720, 0.07, [1, 1.51, 2.32, 3.9]) * 0.3 + rnd() * env(t, 0.0005, 0.01) * 0.8) * 0.7);
  S.case = make(0.3, (t) => (sin(t * 190 - t * t * 160) * env(t, 0.001, 0.04) + rnd() * env(t, 0.0005, 0.018) * 0.7) * 0.7);
  { const f = lp(); S.wall = make(0.22, (t) => (f(rnd(), 2600) * env(t, 0.0005, 0.03) * 1.6 + sin(t * 130) * env(t, 0.001, 0.03) * 0.5) * 0.6); }
  { const f = lp(); S.hurt = make(0.5, (t) => sat(f(rnd(), 1300) * env(t, 0.001, 0.07) * 2.5 + sin(t * 74) * env(t, 0.002, 0.12) * 1.3 + bellTone(t, 410, 0.09, [1, 1.41, 2.2, 3.1]) * 0.35) * 0.75); }
  { const f = lp(); S.bump = make(0.55, (t) => sat(f(rnd(), 520) * env(t, 0.002, 0.09) * 2.6 + sin(t * 58) * env(t, 0.003, 0.13) * 1.2 + bellTone(t, 230, 0.13, [1, 1.7, 2.6, 4.1]) * 0.3) * 0.7); }
  const run = (notes: number[], step: number, d: number, len: number, amp = 0.35) => make(len, (t) => { let s = 0; notes.forEach((f, k) => { const u = t - k * step; if (u > 0) s += (sin(u * f) + sin(u * f * 2) * 0.35 + sin(u * f * 3.01) * 0.12) * env(u, 0.004, d); }); return s * amp; });
  S.pickup = run([659, 988, 1319], 0.055, 0.12, 0.6); S.energy = run([523, 784, 1047, 1568], 0.045, 0.13, 0.7); S.select = run([880, 1175], 0.035, 0.03, 0.2, 0.25); S.ui = run([740], 0, 0.035, 0.15, 0.25); S.goal = run([587, 880], 0.11, 0.25, 1, 0.22);
  S.solved = run([392, 494, 587, 784, 988, 1175, 1568], 0.085, 0.6, 2.6, 0.2); S.respawn = run([294, 440, 587, 880], 0.09, 0.3, 1.4, 0.25);
  S.empty = make(0.12, (t) => (rnd() * env(t, 0.0005, 0.006) + sin(t * 320) * env(t, 0.001, 0.012)) * 0.5);
  S.bell = make(2.6, (t) => bellTone(t, 2093, 0.7, [1, 2.71, 5.15]) * 0.3 * Math.min(1, t * 900));
  S.mirror = make(0.9, (t) => bellTone(t, 1245, 0.2, [1, 2.1, 3.7, 6.1]) * 0.28 + rnd() * env(t, 0.001, 0.01) * 0.3 + bellTone(Math.max(0, t - 0.09), 1661, 0.2) * (t > 0.09 ? 0.2 : 0));
  { const f = lp(); S.door = make(0.85, (t) => { const u = Math.min(1, t / 0.6); return (f(rnd(), 900) * Math.sin(u * Math.PI) * 0.9 + sin(t * (70 + 60 * u)) * Math.sin(u * Math.PI) * 0.3 + (t > 0.6 ? sin((t - 0.6) * 95) * env(t - 0.6, 0.001, 0.05) : 0)) * 0.6; }); }
  { const f = lp(), g = hp(); S.ring = make(1.1, (t) => g(f(rnd(), 700 + 5200 * Math.sin(Math.min(1, t / 0.5) * Math.PI)), 300) * Math.sin(Math.min(1, t / 1.1) * Math.PI) * 1.1 + sin(t * (300 + 500 * t)) * env(t, 0.05, 0.25) * 0.12); }
  S.warn = make(0.2, (t) => (sin(t * 1480) * 0.5 + sin(t * 2220) * 0.3) * (t % 0.07 < 0.045 ? 1 : 0) * 0.35);
  { const p = sweep(520, 60, 4), f = lp(); S.dead = make(2.2, (t) => sat(saw(p(t)) * 0.4 + f(rnd(), 800) * 0.8) * env(t, 0.01, 0.6) * 0.6); }
  // loops
  { const f = lp(), g = lp(), n = RATE * 3, r = make(3.25, () => g(f(rnd(), 420), 420) * 5), o = new Float32Array(n); for (let i = 0; i < n; i++) { const m = Math.min(1, i / (RATE * 0.25)); o[i] = r[i] * m + (i < RATE * 0.25 ? r[n + i] * (1 - m) : 0); } S.noise = o; }
  { const n = RATE, o = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / RATE; o[i] = sat((sin(t * 55) + sin(t * 110) * 0.6 + sin(t * 111) * 0.5 + sin(t * 165) * 0.3 + sin(t * 222) * 0.22) * 0.8) * 0.5; } S.hum = o; }
  // instruments for the music, all at A = 220 Hz or untuned
  S.ep = make(2.4, (t) => { const m = sin(t * 220 * 14) * Math.exp(-t * 9) * 0.35 + sin(t * 220) * Math.exp(-t * 2.2) * 0.9; return Math.sin(TAU * t * 220 + m) * env(t, 0.004, 0.75) * 0.5; });
  S.vibes = make(3, (t) => (sin(t * 220) + sin(t * 880) * 0.22 * Math.exp(-t * 4) + sin(t * 2200) * 0.06 * Math.exp(-t * 12)) * (1 + 0.22 * sin(t * 5.2)) * env(t, 0.003, 0.9) * 0.45);
  S.bass = make(1.1, (t) => sat((sin(t * 220) + sin(t * 440) * 0.3 * Math.exp(-t * 7)) * 1.2) * env(t, 0.006, 0.4) * 0.6);
  { const f = lp(); S.growl = make(0.6, (t) => sat(f(saw(t * 220) + saw(t * 221.3) * 0.7, 400 + 3200 * Math.exp(-t * 14)) * 1.7) * env(t, 0.003, 0.17) * 0.55); }
  { const f = lp(); S.brass = make(1, (t) => f(saw(t * 220) + saw(t * 220.9) + saw(t * 219.2), 500 + 3400 * Math.min(1, t * 14) * Math.exp(-t * 3.2)) * env(t, 0.018, 0.28) * 0.28); }
  { const p = sweep(150, 46, 26); S.kick = make(0.3, (t) => sat(sin(p(t)) * 1.5) * env(t, 0.001, 0.085) * 0.8); }
  { const h = hp(); S.hat = make(0.09, (t) => h(rnd(), 7500) * env(t, 0.001, 0.018) * 0.5); }
  { const h = hp(), f = lp(); S.brush = make(0.26, (t) => f(h(rnd(), 1500), 7000) * env(t, 0.03, 0.05) * 0.5); }
  { const h = hp(); S.snare = make(0.22, (t) => (h(rnd(), 1400) * env(t, 0.001, 0.05) * 0.8 + sin(t * 195) * env(t, 0.001, 0.035) * 0.6) * 0.7); }
  S.rim = make(0.07, (t) => (sin(t * 1650) + sin(t * 2460) * 0.6) * env(t, 0.0005, 0.01) * 0.4);
  return S;
}

/** Room echo: decaying noise that gets darker over time. */
export function room(len: number, bright: number): [Float32Array, Float32Array] {
  const ch = (s: number) => { seed = s; const f = lp(), n = Math.floor(len * RATE), o = new Float32Array(n); let e = 0; for (let i = 0; i < n; i++) { const t = i / n; o[i] = f(rnd(), bright * Math.exp(-t * 2.4) + 200) * Math.pow(1 - t, 3); e += o[i] * o[i]; } const k = 1 / Math.sqrt(e || 1); for (let i = 0; i < n; i++) o[i] *= k; return o; };
  return [ch(11), ch(97)];
}
