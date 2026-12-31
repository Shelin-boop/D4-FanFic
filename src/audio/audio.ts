import type { V3 } from '../core/math';
import type { Enemy } from '../sim/enemy';
import type { Ev } from '../sim/events';
import type { World } from '../sim/world';
import { Bank, RATE, echo, load } from './bank';

/** Distance in m at which a sound has lost half of its strength. */
const FAR: Record<string, number> = { boom: 28, bigboom: 60, smallboom: 20, gausshit: 30, head: 40, porter: 24, gardener: 22, servo: 11, warn: 26, bolt: 22, thorn: 22, parcel: 26, hound: 24, metal: 20, bell: 30, door: 22, mirror: 20 };
/** Per zone (order as Z in level/arrivals.ts): air vents, wind, creaking ice, then the echo of a big hall, a room and a metal tube. */
const AIR = [
  /* dock     */ [0.9, 0.7, 0.4, 0.13, 0, 0], /* atrium   */ [0.5, 0.3, 1, 0.13, 0, 0], /* chute    */ [0.3, 1, 0, 0, 0, 0.13], /* solarium */ [0.4, 0.8, 1, 0.11, 0, 0],
  /* corridor */ [1.1, 0, 0, 0, 0.07, 0], /* duct     */ [1.5, 0.4, 0, 0, 0, 0.17], /* hall     */ [0.6, 0.9, 1.2, 0.17, 0, 0], /* lift     */ [1, 0, 0.3, 0, 0.09, 0],
];
const DARK = [5, 6], ICY = [0, 1, 3, 6];
// The three pieces of music have the same length and run side by side. Every file has a little more at both ends than the loop needs.
const LEAD = 0.1, BARS = (16 * 4 * 60) / 116;

/** Sound effects, engine, background and music of the game. Recordings, see docs/sounds.md. */
export class Sound {
  ctx: AudioContext | null = null; volume = 0.8; music = 0.6;
  private c!: BaseAudioContext; private bank: Bank = {}; private master!: GainNode; private sfx!: GainNode; private mus!: GainNode; private duck!: GainNode; private rooms: GainNode[] = [];
  private loops: Record<string, { g: GainNode; s: AudioBufferSourceNode }> = {}; private take: Record<string, number> = {}; private last: Record<string, number> = {}; private voices = 0;
  private hot = 0; private busy = 0; private zone = -1; private boosting = false; private hangUp = 0; private crack = 8; private seen = new WeakMap<Enemy, { sees: boolean; next: number }>();

  prepare() { return load(); }

  /** Browsers allow sound only after a click or key. */
  start() {
    if (this.ctx) { void this.ctx.resume(); this.levels(); return; }
    try { this.ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: RATE }); } catch { return; }
    const c = this.ctx; this.mixer(c); void c.resume(); void load().then((b) => this.fill(b));
  }
  /** Stops all sound until the next start(). */
  rest() { const c = this.ctx; if (!c) return; this.master.gain.setTargetAtTime(0, c.currentTime, 0.03); setTimeout(() => { if (this.master.gain.value < 0.02) void c.suspend(); }, 250); }
  levels() { if (!this.c) return; const t = this.c.currentTime; this.master.gain.setTargetAtTime(this.volume, t, 0.05); this.mus.gain.setTargetAtTime(this.music / 0.6, t, 0.05); }

  mixer(c: BaseAudioContext) {
    this.c = c; const gain = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.2;
    // last stage: anything above 0.7 is bent softly below 1, to avoid clipping in big fights
    const soft = c.createWaveShaper(), cv = new Float32Array(4097), half = c.createGain(); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); }
    half.gain.value = 0.5; soft.curve = cv; comp.connect(half); half.connect(soft); soft.connect(c.destination);
    this.master = gain(this.volume, comp); this.sfx = gain(1, this.master); this.mus = gain(this.music / 0.6, this.master); this.duck = gain(1, this.mus);
    this.rooms = ([[2.8, 5200, 0.03], [0.8, 4200, 0.008], [1.1, 2600, 0.005]] as const).map(([secs, bright, gap]) => { const v = c.createConvolver(), g = gain(0, this.master); v.normalize = false; v.buffer = echo(c, secs, bright, gap); this.sfx.connect(v); v.connect(g); return g; });
  }
  fill(bank: Bank) {
    this.bank = bank; const c = this.c, at = c.currentTime + 0.05;
    const loop = (name: string, to: AudioNode) => { const b = bank[name]?.[0]; if (!b) return; const s = c.createBufferSource(), g = c.createGain(); g.gain.value = 0; s.buffer = b; s.loop = true; s.loopStart = LEAD; s.loopEnd = name.startsWith('mus') ? LEAD + BARS : b.duration - 0.3; s.connect(g); g.connect(to); s.start(at, LEAD); this.loops[name] = { g, s }; };
    for (const n of ['mus_calm', 'mus_fight', 'mus_dark']) loop(n, this.duck);
    for (const n of ['loop_engine', 'loop_thrust', 'loop_vent', 'loop_wind', 'loop_ice']) loop(n, this.master);
  }

  play(name: string, vol = 1, rate = 1, to: AudioNode = this.sfx) {
    const c = this.c, takes = c && this.bank[name]; if (!takes?.length || (this.voices > 40 && vol < 0.3)) return null;
    const k = (this.take[name] = ((this.take[name] ?? Math.floor(Math.random() * takes.length)) + 1) % takes.length), s = c.createBufferSource(), g = c.createGain();
    s.buffer = takes[k]; s.playbackRate.value = rate * (0.97 + Math.random() * 0.06); g.gain.value = vol; s.connect(g); g.connect(to); s.start(); this.voices++;
    s.onended = () => { this.voices--; g.disconnect(); }; return s;
  }
  /** Not twice within `gap` seconds. */
  private once(name: string, gap: number) { const t = this.c.currentTime; if (t - (this.last[name] ?? -9) < gap) return false; this.last[name] = t; return true; }
  /** A sound somewhere in the level: volume and highs by distance, left and right by direction, muffled behind walls and closed doors. */
  at(name: string, p: V3, w: World, vol = 1, rate = 1) {
    const c = this.c; if (!c || !this.once(name, 0.03)) return; const me = w.player.p, l = w.player.q.unrot(p.clone().sub(me)), d = l.len();
    let a = vol / (1 + Math.pow(d / (FAR[name] ?? 16), 1.6)), cut = 19000 / (1 + Math.pow(d / 45, 1.5)); if (a < 0.012) return;
    // the point is pulled a little towards the ship, otherwise a hit on a wall counts as behind that wall
    if (d > 3) { const q = p.clone().addS(me.clone().sub(p), Math.min(0.5, 1.2 / d)); if (!w.bvh.clear(me, q) || (name !== 'door' && w.squad.doorBetween(me, q))) { a *= 0.55; cut = Math.min(cut, 1100); } }
    const f = c.createBiquadFilter(), pan = c.createStereoPanner(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = cut; pan.pan.value = d < 0.5 ? 0 : Math.max(-0.85, Math.min(0.85, (l.x / d) * Math.min(1, d / 6))); f.connect(pan); pan.connect(this.sfx);
    const s = this.play(name, a, rate, f); if (!s) { pan.disconnect(); return; } s.addEventListener('ended', () => pan.disconnect());
  }

  handle(e: Ev, w: World) {
    if (!this.c) return; const v = (n: string, x = 1, r = 1) => this.play(n, x, r);
    switch (e.t) {
      case 'fire':
        if (!e.mine) this.at(e.kind, e.p, w); else if (this.once('my' + e.kind, 0.03)) { v(e.kind); this.busy += e.kind === 'gauss' ? 0.45 : e.kind === 'hound' ? 0.6 : 0.25; }
        break;
      case 'impact': {
        if (e.on === 'ship' || e.kind === 'flare' || e.kind === 'hound' || e.kind === 'parcel') break; const slug = e.kind === 'gauss', mine = slug || e.kind === 'cutter';
        if (slug) this.at('gausshit', e.p, w, 0.9); if (e.on === 'wall' && slug && Math.random() < 0.18) this.at('ricochet', e.p, w);
        this.at(e.on === 'machine' ? 'metal' : e.on === 'case' ? 'case' : 'wall', e.p, w, mine ? 1 : 0.7, slug ? 0.9 : 1.05); break;
      }
      case 'boom':
        if (e.kind === 'ship') break; this.busy += e.size * 0.5;
        if (e.size > 2) this.at('bigboom', e.p, w, 1.15); else if (e.kind === 'machine') this.at('boom', e.p, w, 0.85 + e.size * 0.15); else if (e.kind === 'shot') this.at('boom', e.p, w, 0.8, 1.12); else { this.at('smallboom', e.p, w, 1.1); this.at('case', e.p, w, 1, 0.7); }
        break;
      case 'hurt': v('hurt', Math.min(1.1, 0.55 + e.dmg / 22)); break;
      case 'bump': v('bump', Math.min(1, e.v / 26)); break;
      case 'pickup': v(e.kind === 'energy' || e.kind === 'shield' ? 'energy' : 'pickup'); break;
      case 'warn': this.at('warn', e.p, w); break;
      case 'dodge': this.at('servo', e.p, w, 1.6, 1.35); break;
      case 'door': this.at('door', e.p, w); break;
      case 'mirror': this.at('mirror', e.p, w, 1.2); break;
      case 'beam': if (e.ok) v('goal'); break;
      case 'solved': v('solved'); break;
      case 'ring': v('ring'); break;
      case 'empty': v('empty'); break;
      case 'select': v('select'); break;
      case 'bell': this.at('bell', e.p, w, 1.3); break;
      case 'dead': v('dead'); this.busy += 3; break;
      case 'respawn': v('respawn'); break;
      case 'goal': v('goal'); break;
      case 'complete': v('complete'); break;
    }
  }
  /** Somebody speaks on the radio for `secs` seconds. The hotel's speakers sound lower and echo. */
  talk(who: string, secs: number) { if (!this.c) return; this.play('radio_on', 1, who === 'concierge' ? 0.75 : who === 'juno' ? 0.92 : 1.05, who === 'concierge' ? this.sfx : this.master); this.hangUp = this.c.currentTime + secs; }

  frame(dt: number, w: World | null, playing: boolean, thrust: number) {
    const c = this.c; if (!c) return; const t = c.currentTime, p = w?.player, on = playing && p?.alive ? 1 : 0, dark = !!w && DARK.includes(w.zone);
    const lvl = (n: string, v: number, k = 0.1) => this.loops[n]?.g.gain.setTargetAtTime(v, t, k), tune = (n: string, v: number, k = 0.15) => this.loops[n]?.s.playbackRate.setTargetAtTime(v, t, k);
    // engine: 1 is full speed without boost, whatever speed is set in the options
    const go = on && w && p ? Math.min(2.2, (p.v.len() + p.push.len()) / w.flight.speed) : 0, boost = !!(on && p?.boosting);
    lvl('loop_engine', on * (0.75 + go * 0.2)); tune('loop_engine', 0.85 + go * 0.22); lvl('loop_thrust', on * (0.1 + thrust * 0.4 + go * 0.15 + (boost ? 0.45 : 0)), 0.12); tune('loop_thrust', 0.85 + go * 0.18 + (boost ? 0.15 : 0));
    if (boost && !this.boosting && this.once('boost', 0.6)) this.play('boost'); this.boosting = boost;
    // the room around the ship
    const z = w?.zone ?? 0, a = AIR[z] ?? AIR[1]; if (z !== this.zone) { this.zone = z; this.rooms.forEach((g, i) => g.gain.setTargetAtTime(a[3 + i], t, 0.3)); }
    const live = playing ? 1 : 0; lvl('loop_vent', live * a[0], 0.6); lvl('loop_wind', live * (a[1] + go * go * 0.25), 0.3); lvl('loop_ice', live * a[2], 0.6);
    if (playing && ICY.includes(z) && (this.crack -= dt) < 0) { this.crack = 9 + Math.random() * 18; const pan = c.createStereoPanner(); pan.pan.value = Math.random() * 1.6 - 0.8; pan.connect(this.sfx); const s = this.play('ice', 0.6 + Math.random() * 0.6, 0.85 + Math.random() * 0.3, pan); if (s) s.addEventListener('ended', () => pan.disconnect()); else pan.disconnect(); }
    if (this.hangUp && t > this.hangUp) { this.hangUp = 0; this.play('radio_off', 1, 1, this.master); }
    // machines call out when they notice the ship, and now and then during the fight
    let foes = 0;
    if (w && playing) for (const e of w.enemies) {
      if (e.hp <= 0) continue; if (e.sees) foes++; let s = this.seen.get(e); if (!s) this.seen.set(e, (s = { sees: false, next: 0 }));
      if (e.sees && (!s.sees ? t > s.next - 6 : t > s.next)) { if (this.once('call', 0.7)) { this.at(e.kind, e.p, w, s.sees ? 0.7 : 1); s.next = t + 8 + Math.random() * 8; s.sees = true; } } else if (!e.sees) s.sees = false;
      if (e.p.dist(w.player.p) < 30 && Math.random() < dt * 0.25) this.at('servo', e.p, w);
    }
    // music: a faster arrangement fades in during fights, and everything steps back a little while the guns are busy
    const want = foes ? Math.min(1, 0.55 + foes * 0.15) : 0; this.hot += (want - this.hot) * Math.min(1, dt * (want > this.hot ? 1.6 : 0.3)); this.busy = Math.min(4, this.busy * Math.exp(-dt / 0.6));
    const quiet = Math.sqrt(1 - this.hot); lvl('mus_calm', dark ? 0 : quiet, dark ? 1 : 0.3); lvl('mus_dark', dark ? quiet : 0, 1); lvl('mus_fight', this.hot < 0.02 ? 0 : Math.pow(this.hot, 0.7)); this.duck.gain.setTargetAtTime(1 / (1 + this.busy * 0.28), t, 0.12);
  }
}
