import type { V3 } from '../core/math';
import type { Enemy } from '../sim/enemy';
import type { Ev } from '../sim/events';
import type { World } from '../sim/world';
import { Bank, RATE, load } from './bank';
import { type Mood, Music } from './music';
import { AIR, type Air, ECHO, type Echo, FIRST, NEAREST } from './rooms';
import { type VoicePlace, Voices } from './voices';

/** Distance in m at which a sound has lost half of its strength. */
/** Shortest time between two of the same, in seconds, in case a script reports something again and again. */
const GAP: Record<string, number> = { goal: 1.5, energy: 0.08, pickup: 0.06, ring: 0.12, dead: 2, respawn: 2, reserve: 2, empty: 0.12, select: 0.06, hurt: 0.05, bump: 0.08 };
const FAR: Record<string, number> = { boom: 30, bigboom: 60, smallboom: 20, gausshit: 30, head: 40, porter: 24, gardener: 22, servo: 11, warn: 26, bolt: 22, thorn: 22, parcel: 26, hound: 24, metal: 20, bell: 30, door: 24, mirror: 22, clank: 60, groan: 60, ice: 60, drip: 30, hum_porter: 7, hum_keeper: 8, hum_suck: 26, warn_keeper: 34, keeper_gulp: 22, keeper_burp: 30, keeper_blow: 26, keeper_burst: 40, hum_gardener: 6, hum_head: 14, bellhop: 26, lifeguard: 34, manager: 34, warn_bellhop: 34, warn_lifeguard: 45, lockon: 45, warn_keys: 40, warn_circle: 40, warn_dash: 40, warn_dark: 40, ward: 40, unward: 40, lights_on: 80, lights_off: 80, vanish: 50, duty_on: 26, duty_off: 20, tip: 20, buoy: 40, key: 34, hit_coin: 12, hit_buoy: 28, hit_key: 20, sparkle: 18, bounce: 22, arc: 26, hum_bellhop: 6, hum_lifeguard: 9, hum_manager: 14,
  warn_throw: 30, warn_room: 50, lift: 22, toss: 24, hum_beam: 10, hum_boiler: 14, hum_cascade: 18, hum_flood: 18, hum_compressor: 12, hum_machinery: 16, hum_gramophone: 12, hum_mangle: 12, hum_dryer: 12, hum_spin: 12,
  use_phonering: 24, use_extinguisher: 26, hum_extinguisher: 18, hum_gramophone2: 12, hum_gramophone3: 12, hum_radio1: 10, hum_radio2: 10, hum_radio3: 10, hum_leak: 14, hum_bees: 12, use_sonar: 24 };
/** Music of the sequences, by the names in src/scenes. */
const SCENE: Record<string, Mood> = { title: 'theme', log: 'quiet', farewell: 'farewell', ending: 'home', black: 'none' };
/** In the cold everything carries, and the machines are heard long before they are seen. */
const CARRY: Record<string, number> = { cold: 2.6 };
/** Volume of the music by mood. */
const SPREAD: Record<Mood, number> = { calm: 0.85, dark: 0.85, fight: 0.64, hotel: 0.55, end: 0.8, theme: 1, quiet: 0.7, farewell: 1, boss: 0.95, escape: 0.95, home: 1, none: 0 };
// Loops have a little more at both ends than they need, for the encoder.
const LEAD = 0.1, TAIL = 0.3;
interface Tone { s: AudioBufferSourceNode; g: GainNode; f: BiquadFilterNode; pan: StereoPannerNode; send: GainNode; open: number; look: number; d: number }

/** Sound effects, engine, rooms and music of the game. Recordings, see docs/sounds.md. */
export class Sound {
  ctx: AudioContext | null = null; volume = 0.8; music = 0.6; speech = 0.8; effects = 0.8; /** the same in both ears */ mono = false; private end: AudioNode | null = null;
  /** Music of the sequence that is running, '' for the music of the room, null when no sequence is running. */
  film: Mood | '' | null = null; private quietTill = 0;
  /** Spoken lines. Null until the first click. */
  voices: Voices | null = null;
  private c!: BaseAudioContext; private bank = new Bank(); private master!: GainNode; private field!: GainNode; private sfx!: GainNode; private talk!: GainNode; private wet!: GainNode; private mus!: GainNode; private duck!: GainNode; private echoes: Record<string, GainNode> = {}; private player: Music | null = null;
  private beams = new WeakMap<object, object>(); private motors = new WeakMap<object, object>();
  private loops: Record<string, { g: GainNode; s: AudioBufferSourceNode; idle: number }> = {}; private take: Record<string, number> = {}; private last: Record<string, number> = {}; private playing = 0; private hums = new Map<object, Tone>();
  private fight = 0; private calm = 0; private busy = 0; private echo = ''; private chapter = ''; private boosting = false; private hooked = false; private odd = 6; private was: Mood = 'calm'; private big = 0; private begun = false; private over = false; private seen = new WeakMap<Enemy, { sees: boolean; next: number }>();

  prepare() { return load(); }

  /** Browsers allow sound only after a click or key. */
  start() {
    if (this.ctx) { void this.ctx.resume(); this.player?.resume(); this.levels(); return; }
    try { this.ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: RATE }); } catch { return; }
    const c = this.ctx; this.mixer(c); void c.resume(); void load().then((b) => this.fill(b));
  }
  /** Stops all sound until the next start(). */
  rest() { const c = this.ctx; if (!c) return; this.master.gain.setTargetAtTime(0, c.currentTime, 0.03); setTimeout(() => { if (this.master.gain.value < 0.02) { this.player?.hold(); void c.suspend(); } }, 250); }
  levels() { if (!this.c) return; if (this.end) this.end.channelCount = this.mono ? 1 : 2; const t = this.c.currentTime; this.master.gain.setTargetAtTime(this.volume, t, 0.05); this.mus.gain.setTargetAtTime(this.music / 0.6, t, 0.05); this.talk.gain.setTargetAtTime(this.speech / 0.56, t, 0.05); }
  /** A new game: the music starts over. */
  again() { this.over = this.begun = false; this.fight = this.calm = this.big = 0; this.was = 'calm'; this.film = null; this.player?.rewind(); }

  mixer(c: BaseAudioContext) {
    this.c = c; const gain = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -9; comp.knee.value = 12; comp.ratio.value = 2.5; comp.attack.value = 0.012; comp.release.value = 0.25;
    // last stage: anything above 0.7 is bent softly below 1, to avoid clipping in big fights
    const soft = c.createWaveShaper(), cv = new Float32Array(4097), half = c.createGain(); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); }
    half.gain.value = 0.5; soft.curve = cv; comp.connect(half); half.connect(soft); this.end = soft; soft.channelCountMode = 'explicit'; soft.channelCount = this.mono ? 1 : 2; soft.connect(c.destination);
    this.master = gain(this.volume, comp); 
    // noises get tighter the more there are, so that a big fight stays below the voices and every shot is still heard. The browser adds gain after a compressor, `back` takes it away again.
    const tight = c.createDynamicsCompressor(), back = gain(0.5, this.master); tight.threshold.value = -18; tight.knee.value = 12; tight.ratio.value = 2.6; tight.attack.value = 0.006; tight.release.value = 0.22; tight.connect(back); this.field = gain(this.effects / 0.8, tight); this.wet = c.createGain(); this.sfx = gain(1, this.field); this.sfx.connect(this.wet); this.talk = gain(this.speech / 0.56, this.master); this.mus = gain(this.music / 0.6, this.master); this.duck = gain(1, this.mus);
  }
  fill(bank: Bank) {
    this.bank = bank; const c = this.c, gain = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    for (const n of bank.names) if (n.startsWith('ir_')) { const v = c.createConvolver(), g = gain(0, this.field); v.normalize = false; v.buffer = bank.get(n)![0]; this.wet.connect(v); v.connect(g); this.echoes[n] = g; }
    if (!(c instanceof AudioContext)) return;
    const band = (lo: number, hi: number, to: AudioNode, room: number) => { const hp = c.createBiquadFilter(), lp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = lo; lp.type = 'lowpass'; lp.frequency.value = hi; hp.connect(lp); lp.connect(to); if (room) lp.connect(gain(room, this.wet)); return hp; };
    // the hotel's own speakers: small, a bit worn, and the room answers
    this.player = new Music(c, { hotel: band(330, 4200, this.duck, 4.5), all: this.duck });
    const drive = c.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 1.7) / Math.tanh(1.7) * 0.86; } drive.curve = curve; drive.connect(this.talk);
    const room = gain(1, this.talk), scene = gain(1, this.talk); room.connect(gain(1.7, this.wet)); scene.connect(gain(0.4, this.wet));
    this.voices = new Voices(c, { radio: band(210, 5600, drive, 0), hotel: band(280, 5000, this.talk, 3), room, cutscene: scene }, (on) => { this.play(on ? 'radio_on' : 'radio_off', 0.8, 1, this.talk); });
    if (this.chapter) { this.player.at(this.chapter); void this.voices.chapter(this.chapter); }
  }
  private endless(name: string) { const b = this.bank.get(name)?.[0]; if (!b) { if (this.bank.has(name)) void this.bank.unpack(name); return null; } const s = this.c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = LEAD; s.loopEnd = b.duration - TAIL; return s; }
  has(name: string) { return this.bank.has(name); }
  /** The sound made for it, or the one that stands in until there is one. */
  private pick(name: string, other: string) { return this.has(name) ? name : other; }
  /** Volume and speed of an endless sound. It starts when it is first heard and is dropped after a while in silence. */
  private loop(name: string, v: number, k = 0.1, rate = 0) {
    const t = this.c.currentTime; let l = this.loops[name];
    if (!l) { if (v < 0.004) return; const s = this.endless(name); if (!s) return; const g = this.c.createGain(); g.gain.value = 0; s.connect(g); g.connect(this.field); s.start(t, LEAD + (name.startsWith('air_') ? Math.random() * (s.buffer!.duration - 1) : 0)); l = this.loops[name] = { g, s, idle: t }; }
    if (v > 0.004) l.idle = t; else if (t - l.idle > 20) { l.s.stop(); l.g.disconnect(); delete this.loops[name]; if (name.startsWith('air_')) this.bank.drop(name); return; }
    l.g.gain.setTargetAtTime(v, t, k); if (rate) l.s.playbackRate.setTargetAtTime(rate, t, 0.15);
  }

  play(name: string, vol = 1, rate = 1, to: AudioNode = this.sfx) {
    const c = this.c, takes = c && this.bank.get(name); if (!takes) { if (c && this.bank.has(name)) this.later(name, () => this.play(name, vol, rate, to)); return null; } if (!takes.length || (this.playing > 48 && vol < 0.3)) return null;
    // never the same take twice in a row
    const n = takes.length, k = (this.take[name] = n < 2 ? 0 : ((this.take[name] ?? 0) + 1 + Math.floor(Math.random() * (n - 1))) % n), s = c.createBufferSource(), g = c.createGain();
    s.buffer = takes[k]; s.playbackRate.value = rate * (0.96 + Math.random() * 0.08); g.gain.value = vol * (0.92 + Math.random() * 0.12); s.connect(g); g.connect(to); s.start(); this.playing++;
    s.onended = () => { this.playing--; g.disconnect(); }; return s;
  }
  /** Plays a sound that has to be unpacked first, if that does not take too long. */
  private later(name: string, f: () => void) { const t = this.c.currentTime; void this.bank.unpack(name).then((l) => { if (l.length && this.c.currentTime - t < 0.4) f(); }); }
  /** Not twice within `gap` seconds. */
  private once(name: string, gap: number) { const t = this.c.currentTime; if (t - (this.last[name] ?? -9) < gap) return false; this.last[name] = t; return true; }
  /** Walls and closed doors between the ship and a point. The point is pulled a little towards the ship, otherwise a hit on a wall counts as behind that wall. */
  private hidden(p: V3, w: World, d: number, door = false) { if (d < 3) return false; const me = w.player.p, q = p.clone().addS(me.clone().sub(p), Math.min(0.5, 1.2 / d)); return !w.bvh.clear(me, q) || (!door && w.squad.doorBetween(me, q)); }
  private side(p: V3, w: World, d: number) { const l = w.player.q.unrot(p.clone().sub(w.player.p)); return d < 0.5 ? 0 : Math.max(-0.85, Math.min(0.85, (l.x / d) * Math.min(1, d / 6))); }
  /** A sound somewhere in the level: volume and highs by distance, left and right by direction, muffled behind walls and closed doors. The farther away, the more echo in proportion. */
  at(name: string, p: V3, w: World, vol = 1, rate = 1) {
    const c = this.c; if (!c || !this.bank.has(name)) return; if (!this.bank.get(name)) { const q = p.clone(); this.later(name, () => this.at(name, q, w, vol, rate)); return; } if (!this.once(name, 0.03)) return; const d = p.dist(w.player.p);
    let a = vol / (1 + Math.pow(d / (FAR[name] ?? 16), 1.6)), cut = 19000 / (1 + Math.pow(d / 55, 1.5)); if (a < 0.012) return; let wet = a * (0.5 + Math.min(1.6, d / 22));
    if (this.hidden(p, w, d, name === 'door')) { a *= 0.45; wet *= 0.8; cut = Math.min(cut, 1100); }
    const f = c.createBiquadFilter(), pan = c.createStereoPanner(), send = c.createGain(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = cut; pan.pan.value = this.side(p, w, d); send.gain.value = wet / a; f.connect(pan); pan.connect(this.field); f.connect(send); send.connect(this.wet);
    const s = this.play(name, a, rate, f), off = () => { pan.disconnect(); send.disconnect(); }; if (!s) off(); else s.addEventListener('ended', off);
  }

  /** Steady noises that belong to a thing: machines hovering in the air, a fountain, a vending machine. Only the nearest ones are played. */
  private hum(w: World, dt: number, on: boolean) {
    const c = this.c, t = c.currentTime, all: { o: object; n: string; p: V3; v: number; go: number; k: number }[] = [];
    if (on) {
      for (const e of w.enemies) if (e.hp > 0) all.push({ o: e, n: 'hum_' + e.kind, p: e.p, v: 0.75 + Math.min(0.5, e.v.len() / 24), go: e.v.len(), k: CARRY[this.chapter] ?? 1 });
      for (const h of (w.level as { hums?: { what: string; p: V3; off?: boolean }[] }).hums ?? []) if (!h.off) all.push({ o: h, n: 'hum_' + h.what, p: h.p, v: 1, go: 0, k: 1 });
      for (const h of w.props.gadgets.hums) all.push({ o: h, n: 'hum_' + h.what, p: h.p, v: 1, go: 0, k: 1 });
    }
    // a vacuum cleaner at work
    if (on) for (const e of w.enemies as (typeof w.enemies[number] & { power?: number })[]) if (e.hp > 0 && e.power) { let o = this.motors.get(e); if (!o) this.motors.set(e, (o = {})); all.push({ o, n: 'hum_suck', p: e.p, v: 1.25 * e.power, go: 14 * (e.power - 0.5), k: 1 }); }
    // one machine repairs another one
    if (on) for (const e of w.enemies as (typeof w.enemies[number] & { mend?: object | null; mending?: boolean })[]) if (e.hp > 0 && e.mend && e.mending) { let o = this.beams.get(e); if (!o) this.beams.set(e, (o = {})); all.push({ o, n: 'hum_mend', p: e.p, v: 1, go: 0, k: 1 }); }
    if (on) for (const o of w.squad.toss.list) if (!o.fly) all.push({ o, n: 'hum_beam', p: o.p.p, v: 1, go: 0, k: 1 });
    const near = all.map((h) => ({ ...h, d: h.p.dist(w.player.p) })).filter((h) => h.d < 5 * h.k * (FAR[h.n] ?? 8) && this.has(h.n)).sort((a, b) => a.d - b.d).slice(0, 8), keep = new Set(near.map((h) => h.o));
    for (const [o, v] of this.hums) if (!keep.has(o)) { v.g.gain.setTargetAtTime(0, t, 0.06); v.s.stop(t + 0.4); this.hums.delete(o); }
    for (const h of near) {
      let v = this.hums.get(h.o);
      if (!v) { const s = this.endless(h.n); if (!s) continue; const g = c.createGain(), f = c.createBiquadFilter(), pan = c.createStereoPanner(), send = c.createGain(); g.gain.value = 0; f.type = 'lowpass'; f.Q.value = 0.4; s.connect(g); g.connect(f); f.connect(pan); pan.connect(this.field); f.connect(send); send.connect(this.wet); v = { s, g, f, pan, send, open: 1, look: 0, d: h.d }; const x = v; s.onended = () => { x.pan.disconnect(); x.send.disconnect(); }; s.start(t, LEAD + Math.random() * (s.buffer!.duration - 1)); this.hums.set(h.o, v); }
      if ((v.look -= dt) < 0) { v.look = 0.15 + Math.random() * 0.1; v.open = this.hidden(h.p, w, h.d) ? 0 : 1; }
      // a machine that rushes past changes its pitch
      const toward = Math.max(-40, Math.min(40, (v.d - h.d) / Math.max(dt, 0.004))); v.d = h.d;
      v.g.gain.setTargetAtTime((h.v * (v.open ? 1 : 0.35)) / (1 + Math.pow(h.d / (h.k * (FAR[h.n] ?? 8)), 1.7)), t, 0.08); v.f.frequency.setTargetAtTime(v.open ? 17000 / (1 + h.d / 30) : 700, t, 0.08); v.pan.pan.setTargetAtTime(this.side(h.p, w, h.d), t, 0.04); v.send.gain.setTargetAtTime(0.4 + Math.min(1.4, h.d / 20), t, 0.1);
      v.s.playbackRate.setTargetAtTime((0.92 + Math.min(0.3, h.go / 45)) * (1 + toward / 260), t, 0.12);
    }
  }

  handle(e: Ev, w: World) {
    if (!this.c) return; const v = (n: string, x = 1, r = 1) => { if (this.once('ev ' + n, GAP[n] ?? 0.03)) this.play(n, x, r); }, thing = e as { t: string; what?: string; p?: V3; size?: number; v?: number };
    if (thing.p && (thing.t === 'lift' || thing.t === 'toss')) { const big = Math.min(1.2, 0.6 + (thing.size ?? 1) * 0.25); if (thing.t === 'lift') this.at('lift', thing.p, w, big); else this.at('toss', thing.p, w, big, 1.15 - Math.min(0.3, (thing.size ?? 1) * 0.1)); return; }
    if (thing.t === 'hat' && thing.p) { const n = 'hat_' + (e as { kind?: string }).kind; this.at(this.has(n) ? n : 'hat_manager', thing.p, w, 1.2); return; }
    if (thing.what && thing.p) { this.thing(thing.t, thing.what, thing.p, w, thing.t === 'break' ? (thing.size ?? 1) : (thing.v ?? 4)); return; }
    switch (e.t) {
      case 'pop': { const own = this.has('magnum'); v(own ? 'magnum' : 'hound', 0.45 + e.power * 0.6, (own ? 1.3 : 1.6) - e.power * 0.3); this.busy += 0.3 + e.power * 0.4; break; }
      case 'fire':
        if (e.kind === 'cork') break; if (!e.mine) { const n = e.kind === 'key' ? 0.25 : e.kind === 'tip' ? 0.05 : 0; if (!n || this.once('far' + e.kind, n)) this.at(e.kind, e.p, w); } else if (this.once('my' + e.kind, 0.03)) { v(e.kind); this.busy += e.kind === 'gauss' ? 0.45 : e.kind === 'hound' ? 0.6 : 0.25; }
        break;
      case 'impact': {
        if (e.on === 'ship' || e.kind === 'flare' || e.kind === 'hound' || e.kind === 'parcel') break; const slug = e.kind === 'gauss', mine = slug || e.kind === 'cutter';
        const own = e.kind === 'tip' ? 'hit_coin' : e.kind === 'buoy' ? 'hit_buoy' : e.kind === 'key' ? 'hit_key' : e.kind === 'cork' && e.on !== 'machine' ? this.pick('cork', 'hit_coin') : ''; if (own) { this.at(own, e.p, w); break; }
        if (slug) this.at('gausshit', e.p, w, 0.9); if (e.on === 'wall' && slug && Math.random() < 0.2) this.at('ricochet', e.p, w);
        this.at(e.on === 'machine' ? 'metal' : e.on === 'case' ? 'case' : 'wall', e.p, w, mine ? 1 : 0.7, slug ? 0.9 : 1.05); break;
      }
      case 'boom':
        if (e.kind === 'ship') break; if (e.kind === 'shot' && e.size < 0.5) { this.at('sparkle', e.p, w); break; } this.busy += e.size * 0.5;
        if (e.size > 2) this.at('bigboom', e.p, w, 1.15); else if (e.kind === 'machine') { this.at('boom', e.p, w, 0.85 + e.size * 0.15); this.at('debris', e.p, w, 0.9); } else if (e.kind === 'shot') this.at('boom', e.p, w, 0.8, 1.12); else { this.at('smallboom', e.p, w, 1.1); this.at('case', e.p, w, 1, 0.8); }
        break;
      case 'hurt': v('hurt', Math.min(1.1, 0.55 + e.dmg / 22)); break;
      case 'bump': v('bump', Math.min(1, e.v / 26)); break;
      case 'pickup': if (e.kind === 'magnum') { v(this.pick('magnum_get', 'solved')); break; } v(e.kind === 'energy' || e.kind === 'shield' ? 'energy' : 'pickup'); break;
      case 'warn': { const n = 'warn_' + (e.move ?? e.kind); this.at(this.has(n) ? n : 'warn', e.p, w, this.has(n) ? 1.2 : 1); break; }
      case 'lockon': this.at('lockon', e.p, w, 1.2); break;
      case 'duty': this.at(e.on ? 'duty_on' : 'duty_off', e.p, w); break;
      case 'ward': this.at(e.kind ? 'ward' : 'unward', e.p, w, 1.2); break;
      case 'lights': this.at(e.on ? 'lights_on' : 'lights_off', e.p, w, 1.2); break;
      case 'vanish': this.at('vanish', e.p, w, 1.2); break;
      case 'arc': this.at('arc', e.b, w); break;
      case 'caught': this.at(this.pick('caught', e.by === 'flare' ? 'duty_on' : 'unward'), e.p, w, 1, 1.25); break;
      case 'keeper': { const [n, o, g] = ({ suck: ['', '', 0], gulp: ['keeper_gulp', 'case', 1], burp: ['keeper_burp', 'boom', 1.3], blow: ['keeper_blow', 'toss', 1.2], burst: ['keeper_burst', 'break_fabric', 1.4] } as Record<string, [string, string, number]>)[e.how]; if (n) this.at(this.pick(n, o), e.p, w, g); break; }
      case 'star': { const [n, g, r] = ({ seen: [this.pick('star', 'sting_solved'), 0.8, 1], won: ['solved', 0.9, 1], clank: ['clank', 0.7, 1.35], soft: ['break_fabric', 1.1, 0.9], crack: ['use_ice-crack', 1, 1], thaw: ['use_ice-break', 1.3, 1], whistle: ['use_whistle', 1.5, 1] } as Record<string, [string, number, number]>)[e.how]; this.at(n, e.p, w, g, r); break; }
      case 'squeal': this.at(this.pick('squeal', 'warn_lifeguard'), e.p, w, 1.1, 1.5); break;
      case 'snatch': this.at(this.pick('snatch', 'pickup'), e.p, w, 0.8, 0.8); break;
      case 'shotdown': this.at(this.pick('shotdown', 'hit_coin'), e.p, w, 1.1); break;
      case 'parts': v(this.pick('parts', 'hit_coin'), 0.6, 0.9); break;
      case 'jump': v(this.pick('jump', 'ring'), 0.6, 1.35); break;
      case 'bounce': if (e.kind === 'cork') { if (this.once('cork', 0.04)) this.at(this.pick('cork', 'hit_coin'), e.p, w, 0.6, 0.9 + Math.random() * 0.25); } else this.at('bounce', e.p, w, 0.8); break;
      case 'reserve': v('reserve'); break;
      case 'dodge': this.at('servo', e.p, w, 1.6, 1.3); break;
      case 'door': this.at('door', e.p, w); break;
      case 'mirror': this.at('mirror', e.p, w, 1.2); break;
      case 'beam': if (e.ok) v('goal'); break;
      case 'solved': this.sting('sting_solved'); break;
      case 'ring': v('ring'); break;
      case 'tag': v('tag'); break;
      case 'empty': v('empty'); break;
      case 'select': v('select'); break;
      case 'bell': this.at('bell', e.p, w, 1.3); break;
      case 'dead': v('dead'); this.busy += 3; break;
      case 'respawn': v('respawn'); break;
      case 'goal': v('goal'); break;
      case 'complete': this.sting('sting_complete'); this.over = true; break;
    }
  }
  /** A few bars of the waltz after a solved task. The music makes room for them. */
  private sting(name: string) { if (!this.once(name, 5)) return; const s = this.play(name, 1, 1, this.mus); if (s) this.quietTill = this.c.currentTime + s.buffer!.duration * 0.72; }
  /** Something breaks, is bumped into or answers. `x` is the size, or the speed of the bump in m/s. */
  private thing(t: string, what: string, p: V3, w: World, x: number) {
    what = what.replace(/\./g, '-'); const big = t === 'break', n = this.has(`${t}_${what}`) ? `${t}_${what}` : `knock_${what}`; FAR[n] ??= big ? 16 : 10;
    if (big) this.at(n, p, w, Math.min(1.25, 0.6 + x * 0.3), Math.max(0.72, Math.min(1.3, 1.12 - Math.log2(Math.max(0.2, x)) * 0.14))); else if (t === 'use') { if (!this.once('use ' + n, 0.1)) return; FAR[n] = Math.max(FAR[n], 18); this.at(n, p, w); } else if (x > 0.4) this.at(n, p, w, Math.min(1, 0.12 + x / 9), 1.06 - Math.min(0.14, x / 90));
  }
  /** A sequence starts with its music, or ends (null). */
  scene(music: string | null) { this.film = music === null ? null : ((SCENE[music] ?? (music in SPREAD ? music : music ? 'quiet' : '')) as Mood | ''); if (music === null) this.hush(0.5); }
  private cues: { name: string; s: AudioBufferSourceNode; g: GainNode }[] = [];
  private hush(secs: number) { const t = this.c?.currentTime ?? 0; this.cues = this.cues.filter((q) => { q.g.gain.setTargetAtTime(0, t, secs / 3); q.s.stop(t + secs * 1.6); return false; }); }
  /** Sounds of a sequence. An empty name means that the picture has changed: what runs in a loop goes on only if it is asked for again. */
  cue(name: string) {
    const c = this.c; if (!c) return; if (!name) { const old = this.cues.map((q) => q.name); setTimeout(() => { for (const n of old) if (!this.fresh.has(n)) this.stopCue(n, 0.5); this.fresh.clear(); }, 60); return; }
    const n = 'cine_' + name.replace(/\./g, '-'), l = 'loop_' + n; if (name === 'flaps.stop') this.stopCue('flaps.run', 0.05);
    if (this.has(l)) { this.fresh.add(name); if (this.cues.some((q) => q.name === name)) return; void this.bank.unpack(l).then(() => { const s = this.film === null ? null : this.endless(l); if (!s) return; const g = c.createGain(), t = c.currentTime; g.gain.value = 0; g.gain.setTargetAtTime(1, t, 0.25); s.connect(g); g.connect(this.sfx); s.start(t, LEAD); this.cues.push({ name, s, g }); }); return; }
    const m = this.has(n) ? n : name.replace(/\./g, '-'); if (this.has(m)) void this.bank.unpack(m).then(() => this.play(m));
  }
  private fresh = new Set<string>();
  private stopCue(name: string, secs: number) { const t = this.c.currentTime; this.cues = this.cues.filter((q) => { if (q.name !== name) return true; q.g.gain.setTargetAtTime(0, t, secs / 3); q.s.stop(t + secs * 1.6); return false; }); }
  /** Loads the spoken lines of a chapter. */
  async story(chapter: string) { this.chapter = chapter; this.player?.at(chapter); await this.voices?.chapter(chapter); }
  /** Says the line `id`. The promise ends with the line. Null: there is no recording, or no sound yet. */
  voice(id: string, place: VoicePlace) { return this.voices?.say(id, place) ?? null; }
  stopVoice() { this.voices?.stop(); }
  /** How far the speaker's mouth is open, 0 to 1. */
  get mouth() { return this.voices?.mouth ?? 0; }
  /** Length of a recorded line in seconds, null without a recording. */
  secs(id: string) { return this.voices?.secs(id) || null; }

  frame(dt: number, w: World | null, playing: boolean, thrust: number) {
    const c = this.c; if (!c) return; const t = c.currentTime, p = w?.player, on = playing && p?.alive ? 1 : 0;
    const here = w?.level.zones[w.zone] as { air?: Air; echo?: Echo; mood?: Mood } | undefined, first = FIRST[w?.zone ?? 1] ?? FIRST[1], place = AIR[here?.air ?? first[0]], echo = ECHO[here?.echo ?? first[1]];
    // engine: 1 is full speed without boost, whatever speed is set in the options
    const go = on && w && p ? Math.min(2.2, (p.v.len() + p.push.len()) / w.flight.speed) : 0, boost = !!(on && p?.boosting), turn = on && p ? Math.min(1, p.av.len() / 2.2) : 0, ship = w?.ship ?? 'tern', tow = w?.tow as { hooked?: unknown; strain?: number } | null | undefined, load = on && tow?.hooked ? Math.min(1, tow.strain ?? 0) : 0, fly = on && w?.drone ? 1 : 0, own = on * (fly ? 0.25 : 1);
    this.loop('loop_engine', ship === 'tern' ? own * (0.8 + go * 0.12) : 0, 0.1, 0.94 + go * 0.1); this.loop('loop_darter', ship === 'darter' ? own * (0.7 + go * 0.16) : 0, 0.1, 0.9 + go * 0.16 + (boost ? 0.1 : 0)); this.loop('loop_drayhorse', ship === 'drayhorse' ? own * (0.75 + go * 0.12 + load * 0.35) : 0, 0.3, 0.86 + go * 0.12 + thrust * 0.06 - load * 0.08);
    this.loop('loop_thrust', own * (0.06 + thrust * 0.5 + load * 0.25 + (boost ? 0.55 : 0)), thrust ? 0.09 : 0.25, (ship === 'darter' ? 1.12 : ship === 'drayhorse' ? 0.78 : 0.92) + go * 0.1 + (boost ? 0.12 : 0));
    this.loop('loop_rush', own * Math.min(1.3, go * go * 0.45), 0.2, 0.85 + go * 0.2); this.loop('loop_jets', own * Math.min(0.8, turn * 0.55 + Math.max(0, thrust - 0.2) * 0.15), 0.05);
    this.loop('loop_strain', Math.max(0, load - 0.55) * 2.2, 0.15, 0.85 + load * 0.25); this.loop('loop_kite', fly * 0.9, 0.08, 0.95 + turn * 0.12); this.loop('loop_fizz', w?.player.alive ? w.player.shake * 0.9 : 0, 0.05, 0.8 + (w?.player.shake ?? 0) * 0.5);
    if (!!tow?.hooked !== this.hooked) { this.hooked = !!tow?.hooked; if (on) this.play(this.hooked ? 'hook_on' : 'hook_off'); }
    if (boost && !this.boosting && this.once('boost', 0.6)) this.play('boost'); this.boosting = boost;
    // the room around the ship
    const film = !playing && !!w && this.film !== null, outside = film && this.cues.some((q) => /^(wind\.space|water|hum\.cockpit)/.test(q.name)), live = playing ? 1 : film && !outside ? 0.6 : 0, air: Record<string, number> = {}; if (echo.ir !== this.echo) { this.echo = echo.ir; const ir = this.echoes[echo.ir] ? echo.ir : 'ir_hall'; for (const n in this.echoes) this.echoes[n].gain.setTargetAtTime(n === ir && echo.wet ? echo.wet : 0, t, 0.3); }
    for (const n in place.air) { const k = this.has('air_' + n) ? n : NEAREST[n]; if (!k) continue; air[k] = Math.max(air[k] ?? 0, place.air[n]); }
    for (const n in this.loops) if (n.startsWith('air_') && !((n.slice(4)) in air)) this.loop(n, 0, 0.5); for (const n in air) this.loop('air_' + n, live * air[n], 0.5);
    if (w && playing && place.odd.length && (this.odd -= dt) < 0) { this.odd = 6 + Math.random() * 13; const a = Math.random() * 6.28, d = 14 + Math.random() * 30, q = w.player.p.clone(); q.x += Math.cos(a) * d; q.y += Math.random() * 14 - 4; q.z += Math.sin(a) * d; this.somewhere(place.odd[Math.floor(Math.random() * place.odd.length)], q, w, d); }
    // machines call out when they notice the ship, and now and then during the fight
    let foes = 0; if (playing) this.begun = true;
    if (w && playing) for (const e of w.enemies) {
      if (e.hp <= 0) continue; if (e.sees) foes++; let s = this.seen.get(e); if (!s) this.seen.set(e, (s = { sees: false, next: 0 }));
      if (e.sees && (!s.sees ? t > s.next - 6 : t > s.next)) { if (this.once('call', 0.7)) { this.at(e.kind, e.p, w, s.sees ? 0.7 : 1); s.next = t + 8 + Math.random() * 8; s.sees = true; } } else if (!e.sees) s.sees = false;
      if (e.p.dist(w.player.p) < 30 && Math.random() < dt * 0.2) this.at('servo', e.p, w);
    }
    if (w) this.hum(w, dt, playing || (film && !outside));
    // music: a fight brings in the band at once, and it stays for a while after the last machine has lost sight. Everything steps back a little while the guns are busy.
    this.fight = foes ? this.fight + dt : 0; this.calm = foes ? 0 : this.calm + dt; this.busy = Math.min(4, this.busy * Math.exp(-dt / 0.6));
    const boss = !!w && w.enemies.some((e) => e.kind === 'manager' && e.hp > 0 && e.sees), over: Mood = this.chapter === 'haul' ? 'home' : 'end'; this.big = boss ? 6 : this.big - dt; let m: Mood = 'theme', much = 1;
    if (film && this.film) m = this.film; else if (this.over) m = over; else if (film) m = 'quiet';
    else if (w && playing) { const war = this.fight > 0.25 || (this.was === 'fight' && this.calm < 7), own = here?.mood ?? place.mood; m = own === 'escape' || own === 'home' ? own : this.big > 0 ? 'boss' : war ? 'fight' : own; this.was = m; }
    else if (this.begun) { m = this.was; much = 0.45; }
    this.player?.frame(dt, { [m]: SPREAD[m] * much });
    // music and noises step back while somebody speaks
    const talking = this.voices?.talking; const still = t < this.quietTill; this.duck.gain.setTargetAtTime((still ? 0.06 : talking ? (m === 'fight' || m === 'boss' || m === 'escape' ? 0.26 : 0.42) : 1) / (1 + this.busy * 0.22), t, still ? 0.1 : talking ? 0.12 : this.quietTill && t < this.quietTill + 6 ? 1.2 : 0.35); this.field.gain.setTargetAtTime((this.effects / 0.8) * (talking ? 0.28 : 1), t, talking ? 0.1 : 0.4);
  }
  /** Noises of the building. They come from outside the room, so no wall is checked. */
  private somewhere(name: string, p: V3, w: World, d: number) {
    const c = this.c, f = c.createBiquadFilter(), pan = c.createStereoPanner(), send = c.createGain(); f.type = 'lowpass'; f.frequency.value = 2500 + 90000 / d; pan.pan.value = this.side(p, w, d); send.gain.value = 1.6; f.connect(pan); pan.connect(this.field); f.connect(send); send.connect(this.wet);
    const s = this.play(name, 0.45 + Math.random() * 0.55, 0.88 + Math.random() * 0.2, f), off = () => { pan.disconnect(); send.disconnect(); }; if (!s) off(); else s.addEventListener('ended', off);
  }
}
