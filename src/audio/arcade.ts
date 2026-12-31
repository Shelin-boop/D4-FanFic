import type { V3 } from '../core/math';
import type { Ev } from '../sim/events';
import type { World } from '../sim/world';
import { RATE, room, sounds } from './synth';

const LOUD: Record<string, number> = { cutter: 1.1, gauss: 1.15, hound: 0.9, flare: 0.8, bolt: 1.2, thorn: 1.5, parcel: 1, wall: 1.1, metal: 1.4, case: 1, boom: 0.9, bigboom: 0.9, smallboom: 0.8, door: 0.55, mirror: 0.8, bell: 0.7, warn: 1, bump: 0.6, hurt: 0.75, dead: 1 };
// chords as semitone steps from A2: Dm9, Bbmaj9, Gm9, A7(b9), then Dm9, Fmaj9, Em7(b5), A7(b9). First number is the bass.
const PROG = [[5, 15, 19, 20, 24], [1, 15, 17, 20, 24], [-2, 13, 17, 20, 24], [0, 13, 16, 19, 22], [5, 15, 19, 20, 24], [-4, 15, 19, 22, 24], [-5, 13, 17, 19, 22], [0, 13, 16, 19, 22]];
const TUNE = [24, -1, 27, 29, -1, 32, -1, 29, 25, -1, 24, -1, 20, -1, -1, -1, 22, -1, 25, 27, -1, 29, -1, 25, 24, -1, 22, -1, 19, -1, -1, -1];

/**
 * The calculated sounds of the first version. They belong to the frame rate test and the Christmas flight,
 * the game itself uses audio.ts.
 */
export class Arcade {
  ctx: AudioContext | null = null; private buf: Record<string, AudioBuffer> = {}; private master!: GainNode; private sfx!: GainNode; private wet!: GainNode; private mus!: GainNode; private calm!: GainNode; private heat!: GainNode;
  private hum!: { g: GainNode; s: AudioBufferSourceNode }; private air!: { g: GainNode; f: BiquadFilterNode; s: AudioBufferSourceNode }; private last: Record<string, number> = {}; private next = 0; private step = 0; private hot = 0; private babble = 0; private who = 'biscuit'; private conv: ConvolverNode[] = []; private zone = -1; private convG: GainNode[] = [];
  volume = 0.8; music = 0.6; private raw: Record<string, Float32Array> | null = null;

  /** Calculates all samples. Can run before the first click. */
  prepare() { this.raw ??= sounds(); }

  /** Browsers allow sound only after a click or key. */
  start() {
    if (this.ctx) { void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: RATE }); } catch { return; }
    this.prepare(); this.build(this.ctx); void this.ctx.resume();
  }
  /** Stops all sound until the next start(). */
  rest() { void this.ctx?.suspend(); }
  build(c: BaseAudioContext) {
    for (const [k, d] of Object.entries(this.raw!)) { const b = c.createBuffer(1, d.length, RATE); b.copyToChannel(d as Float32Array<ArrayBuffer>, 0); this.buf[k] = b; }
    const gain = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.16; 
    // last stage: anything above 0.7 is bent softly below 1, to avoid clipping in big fights
    const soft = c.createWaveShaper(), cv = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); }
    const half = c.createGain(); half.gain.value = 0.5; soft.curve = cv; comp.connect(half); half.connect(soft); soft.connect(c.destination);
    this.master = gain(this.volume * 0.8, comp); this.sfx = gain(1, this.master); this.wet = gain(0.3, this.master); this.mus = gain(this.music * 0.5, this.master); this.calm = gain(1, this.mus); this.heat = gain(0, this.mus);
    // two echoes: big bright hall and small metal tube
    for (const [len, br] of [[2.3, 5200], [0.9, 2600]] as const) { const ir = room(len, br), b = c.createBuffer(2, ir[0].length, RATE); b.copyToChannel(ir[0] as Float32Array<ArrayBuffer>, 0); b.copyToChannel(ir[1] as Float32Array<ArrayBuffer>, 1); const v = c.createConvolver(); v.normalize = false; v.buffer = b; const g = gain(this.conv.length ? 0 : 1, v); v.connect(this.wet); this.conv.push(v); this.convG.push(g); this.sfx.connect(g); }
    const send = gain(0.35, this.convG[0]); this.calm.connect(send);
    const loop = (name: string, to: AudioNode) => { const s = c.createBufferSource(); s.buffer = this.buf[name]; s.loop = true; s.connect(to); s.start(); return s; };
    const hg = gain(0, this.master); this.hum = { g: hg, s: loop('hum', hg) };
    const ag = gain(0, this.master), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 500; f.Q.value = 0.6; f.connect(ag); this.air = { g: ag, f, s: loop('noise', f) };
  }
  levels() { if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(this.volume * 0.8, t, 0.05); this.mus.gain.setTargetAtTime(this.music * 0.5, t, 0.05); }

  play(name: string, vol = 1, rate = 1, to: AudioNode = this.sfx, when = 0) {
    const c = this.ctx; if (!c || !this.buf[name]) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[name]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(to); s.start(when); s.onended = () => g.disconnect(); return g;
  }
  /** A sound somewhere in the level: volume by distance, left and right by direction. */
  at(name: string, p: V3, w: World, vol = 1, rate = 1) {
    const c = this.ctx; if (!c) return; const now = c.currentTime; if (now - (this.last[name] ?? -1) < 0.025) return; this.last[name] = now;
    const l = w.player.q.unrot(p.clone().sub(w.player.p)), d = l.len(), a = (LOUD[name] ?? 0.6) * vol / (1 + Math.pow(d / 16, 1.5)); if (a < 0.012) return;
    const pan = c.createStereoPanner(); pan.pan.value = d < 0.5 ? 0 : Math.max(-0.85, Math.min(0.85, (l.x / d) * Math.min(1, d / 6))); pan.connect(this.sfx); const g = this.play(name, a, rate * (0.95 + Math.random() * 0.1), pan); if (!g) pan.disconnect(); else setTimeout(() => pan.disconnect(), 3500);
  }

  handle(e: Ev, w: World) {
    if (!this.ctx) return; const v = (n: string, x = 1, r = 1) => this.play(n, (LOUD[n] ?? 0.6) * x, r * (0.97 + Math.random() * 0.06));
    switch (e.t) {
      case 'fire': if (e.mine) { if (e.kind === 'cutter') { const n = this.ctx.currentTime; if (n - (this.last.my ?? -1) > 0.03) { this.last.my = n; v('cutter'); } } else v(e.kind); } else this.at(e.kind, e.p, w); break;
      case 'impact': if (e.on === 'ship') break; if (e.kind === 'flare' || e.kind === 'hound' || e.kind === 'parcel') break; this.at(e.on === 'machine' ? 'metal' : e.on === 'case' ? 'case' : 'wall', e.p, w, e.kind === 'gauss' ? 1.3 : 0.8, e.kind === 'gauss' ? 0.8 : 1.1); break;
      case 'boom': this.at(e.size > 2 ? 'bigboom' : e.kind === 'crate' ? 'smallboom' : 'boom', e.p, w, Math.min(1.4, 0.7 + e.size * 0.2)); if (e.kind === 'machine') this.at('case', e.p, w, 1, 0.6); break;
      case 'hurt': v('hurt', Math.min(1.2, 0.5 + e.dmg / 20)); break;
      case 'bump': v('bump', Math.min(1, e.v / 40)); break;
      case 'pickup': v(e.kind === 'energy' || e.kind === 'shield' ? 'energy' : 'pickup', 0.8); break;
      case 'warn': this.at('warn', e.p, w); break;
      case 'door': this.at('door', e.p, w); break;
      case 'mirror': this.at('mirror', e.p, w); break;
      case 'beam': if (e.ok) v('goal'); break;
      case 'solved': v('solved', 1.1); break;
      case 'ring': v('ring', 1); break;
      case 'empty': v('empty'); break;
      case 'select': v('select', 0.6); break;
      case 'bell': this.at('bell', e.p, w, 1.4); break;
      case 'dead': v('dead'); break;
      case 'respawn': v('respawn'); break;
      case 'goal': v('goal', 0.7); break;
      case 'complete': v('solved', 1.1, 0.75); break;
    }
  }
  /** Short tones instead of voices. Every character has its own pitch. */
  talk(who: string, len: number) { this.who = who; this.babble = Math.min(16, Math.ceil(len / 6)); }

  frame(dt: number, w: World | null, playing: boolean, thrust: number) {
    const c = this.ctx; if (!c) return; const t = c.currentTime, set = (p: AudioParam, v: number, k = 0.06) => p.setTargetAtTime(v, t, k);
    const p = w?.player, sp = p && p.alive && playing ? p.v.len() + p.push.len() : 0, on = p && p.alive && playing ? 1 : 0;
    set(this.hum.g.gain, on * (0.05 + thrust * 0.07 + (p?.boosting ? 0.06 : 0))); set(this.hum.s.playbackRate, 0.8 + sp * 0.011 + (p?.boosting ? 0.25 : 0), 0.1);
    set(this.air.g.gain, on * Math.min(0.55, Math.pow(sp / 60, 1.6) * 0.5 + (p?.boosting ? 0.12 : 0))); set(this.air.f.frequency, 280 + sp * 17, 0.1);
    const z = w?.zone ?? 1; if (z !== this.zone) { this.zone = z; const big = z === 1 || z === 3 || z === 6; set(this.convG[0].gain, big ? 1 : 0.12, 0.3); set(this.convG[1].gain, big ? 0 : 1, 0.3); set(this.wet.gain, z === 5 ? 0.45 : 0.3, 0.3); }
    if (this.babble > 0 && t > (this.last.bab ?? 0)) { const v = this.who === 'biscuit' ? [1.9, 0.5] : this.who === 'juno' ? [1.15, 0.25] : [0.62, 0.12]; this.play(this.who === 'concierge' ? 'vibes' : 'ep', 0.13, v[0] + Math.random() * v[1], this.master); this.last.bab = t + 0.075 + Math.random() * 0.06; this.babble--; }
    this.band(dt, w, t, playing);
  }

  private band(dt: number, w: World | null, t: number, playing: boolean) {
    const foes = w && playing ? w.enemies.filter((e) => e.hp > 0 && e.sees).length : 0, want = foes ? Math.min(1, 0.55 + foes * 0.15) : 0; this.hot += (want - this.hot) * Math.min(1, dt * (want > this.hot ? 1.6 : 0.3));
    const dark = w?.zone === 5 || w?.zone === 6; this.heat.gain.setTargetAtTime(this.hot, t, 0.1); this.calm.gain.setTargetAtTime((dark ? 0.4 : 0.85) * (1 - this.hot * 0.65), t, 0.2);
    const eighth = 60 / 116 / 2; if (this.next < t - 0.3) this.next = t + 0.05;
    while (this.next < t + 0.18) { this.beat(this.next, this.step++, eighth, dark); this.next += eighth; }
  }
  private beat(at: number, s: number, e: number, dark: boolean) {
    const bar = Math.floor(s / 8), k = s % 8, ch = PROG[bar % 8], r = (n: number) => Math.pow(2, n / 12) / 2, C = this.calm, H = this.heat, hum = () => (Math.random() - 0.5) * 0.012;
    const sw = k % 2 ? e * 0.12 : 0, t = at + sw;
    if (!dark) {
      if (k === 0 || k === 3 || k === 6) for (let i = 1; i < 5; i++) this.play('ep', 0.13, r(ch[i]), C, t + hum() + 0.01);
      if (k === 0 || k === 3 || k === 4 || k === 7) this.play('bass', 0.42, r(ch[0] + (k === 3 || k === 7 ? 7 : 0)) / 2, C, t);
      this.play('brush', k % 2 ? 0.1 : 0.17, 1, C, t); if ([0, 3, 6, 10, 12].includes(s % 16)) this.play('rim', 0.24, 1, C, t);
      if (Math.floor(bar / 8) % 2 === 1) { const n = TUNE[(s % 64) % 32]; if (n > 0 && s % 64 < 60) this.play('vibes', 0.24, r(n), C, t + hum() + 0.01); }
    } else { if (k === 0 && bar % 2 === 0) for (const i of [1, 3]) this.play('vibes', 0.2, r(ch[i]) / 2, C, t); if (k === 5 && bar % 4 === 1) this.play('vibes', 0.2, r(ch[4]), C, t); if (k === 0) this.play('bass', 0.3, r(ch[0]) / 2, C, t); }
    if (this.hot > 0.05) {
      if (k % 2 === 0) this.play('kick', 0.6, 1, H, at); if (k === 2 || k === 6) this.play('snare', 0.42, 1, H, at); this.play('hat', k % 2 ? 0.34 : 0.2, 1, H, at); this.play('hat', 0.13, 1.1, H, at + e / 2);
      const o = [0, 0, 12, 0, 0, 10, 0, 7][k]; this.play('growl', 0.34, r(ch[0] + o) / 2, H, at); if (k % 3 === 0) this.play('growl', 0.2, r(ch[0] + o) / 2, H, at + e / 2);
      if (this.hot > 0.6 && (k === 0 || k === 3) && bar % 2 === 0) for (const i of [2, 3, 4]) this.play('brass', 0.2, r(ch[i]), H, at);
    }
  }
}
