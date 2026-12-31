import type { V3 } from '../core/math';
import type { Enemy } from '../sim/enemy';
import type { Ev } from '../sim/events';
import type { World } from '../sim/world';
import { type Bank, RATE, load } from './bank';
import { type Mood, Music } from './music';
import { AIR, type Air, ECHO, type Echo, FIRST, NEAREST } from './rooms';
import { type VoicePlace, Voices } from './voices';

/** Distance in m at which a sound has lost half of its strength. */
const FAR: Record<string, number> = { boom: 30, bigboom: 60, smallboom: 20, gausshit: 30, head: 40, porter: 24, gardener: 22, servo: 11, warn: 26, bolt: 22, thorn: 22, parcel: 26, hound: 24, metal: 20, bell: 30, door: 24, mirror: 22, clank: 60, groan: 60, ice: 60, drip: 30, hum_porter: 7, hum_gardener: 6, hum_head: 14 };
const SPREAD: Record<Mood, number> = { calm: 0.85, dark: 0.85, fight: 0.8, hotel: 0.55, end: 1 };
// Loops have a little more at both ends than they need, for the encoder.
const LEAD = 0.1, TAIL = 0.3;
interface Tone { s: AudioBufferSourceNode; g: GainNode; f: BiquadFilterNode; pan: StereoPannerNode; send: GainNode; open: number; look: number; d: number }

/** Sound effects, engine, rooms and music of the game. Recordings, see docs/sounds.md. */
export class Sound {
  ctx: AudioContext | null = null; volume = 0.8; music = 0.6; speech = 0.8; effects = 0.8;
  /** Spoken lines. Null until the first click. */
  voices: Voices | null = null;
  private c!: BaseAudioContext; private bank: Bank = {}; private master!: GainNode; private field!: GainNode; private sfx!: GainNode; private talk!: GainNode; private wet!: GainNode; private mus!: GainNode; private duck!: GainNode; private echoes: Record<string, GainNode> = {}; private player: Music | null = null;
  private loops: Record<string, { g: GainNode; s: AudioBufferSourceNode }> = {}; private take: Record<string, number> = {}; private last: Record<string, number> = {}; private playing = 0; private hums = new Map<object, Tone>();
  private fight = 0; private calm = 0; private busy = 0; private echo = ''; private chapter = ''; private boosting = false; private odd = 6; private want: Partial<Record<Mood, number>> = {}; private over = false; private seen = new WeakMap<Enemy, { sees: boolean; next: number }>();

  prepare() { return load(); }

  /** Browsers allow sound only after a click or key. */
  start() {
    if (this.ctx) { void this.ctx.resume(); this.player?.resume(); this.levels(); return; }
    try { this.ctx = new AudioContext({ latencyHint: 'interactive', sampleRate: RATE }); } catch { return; }
    const c = this.ctx; this.mixer(c); void c.resume(); void load().then((b) => this.fill(b));
  }
  /** Stops all sound until the next start(). */
  rest() { const c = this.ctx; if (!c) return; this.master.gain.setTargetAtTime(0, c.currentTime, 0.03); setTimeout(() => { if (this.master.gain.value < 0.02) { this.player?.hold(); void c.suspend(); } }, 250); }
  levels() { if (!this.c) return; const t = this.c.currentTime; this.master.gain.setTargetAtTime(this.volume, t, 0.05); this.mus.gain.setTargetAtTime(this.music / 0.6, t, 0.05); this.talk.gain.setTargetAtTime(this.speech / 0.8, t, 0.05); }
  /** A new game: the music starts over. */
  again() { this.over = false; this.fight = this.calm = 0; this.player?.rewind(); }

  mixer(c: BaseAudioContext) {
    this.c = c; const gain = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -9; comp.knee.value = 12; comp.ratio.value = 2.5; comp.attack.value = 0.012; comp.release.value = 0.25;
    // last stage: anything above 0.7 is bent softly below 1, to avoid clipping in big fights
    const soft = c.createWaveShaper(), cv = new Float32Array(4097), half = c.createGain(); for (let i = 0; i < 4097; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); }
    half.gain.value = 0.5; soft.curve = cv; comp.connect(half); half.connect(soft); soft.connect(c.destination);
    this.master = gain(this.volume, comp); this.field = gain(this.effects / 0.8, this.master); this.wet = c.createGain(); this.sfx = gain(1, this.field); this.sfx.connect(this.wet); this.talk = gain(this.speech / 0.8, this.master); this.mus = gain(this.music / 0.6, this.master); this.duck = gain(1, this.mus);
  }
  fill(bank: Bank) {
    this.bank = bank; const c = this.c, at = c.currentTime + 0.05, gain = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    for (const n of Object.keys(bank)) if (n.startsWith('ir_')) { const v = c.createConvolver(), g = gain(0, this.master); v.normalize = false; v.buffer = bank[n][0]; this.wet.connect(v); v.connect(g); this.echoes[n] = g; }
    for (const n of Object.keys(bank)) if (/^(air|loop)_/.test(n)) { const s = this.endless(n)!, g = gain(0, this.field); s.connect(g); s.start(at, LEAD); this.loops[n] = { g, s }; }
    if (!(c instanceof AudioContext)) return;
    const band = (lo: number, hi: number, to: AudioNode, room: number) => { const hp = c.createBiquadFilter(), lp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = lo; lp.type = 'lowpass'; lp.frequency.value = hi; hp.connect(lp); lp.connect(to); if (room) lp.connect(gain(room, this.wet)); return hp; };
    // the hotel's own speakers: small, a bit worn, and the room answers
    this.player = new Music(c, { hotel: band(330, 4200, this.duck, 2.2), all: this.duck });
    const drive = c.createWaveShaper(), curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) { const x = i / 512 - 1; curve[i] = Math.tanh(x * 1.7) / Math.tanh(1.7) * 0.86; } drive.curve = curve; drive.connect(this.talk);
    const room = gain(1, this.talk), scene = gain(1, this.talk); room.connect(gain(0.8, this.wet)); scene.connect(gain(0.2, this.wet));
    this.voices = new Voices(c, { radio: band(210, 5600, drive, 0), hotel: band(280, 5000, this.talk, 1.5), room, cutscene: scene }, (on) => { this.play(on ? 'radio_on' : 'radio_off', 0.8, 1, this.talk); });
    if (this.chapter) void this.voices.chapter(this.chapter);
  }
  private endless(name: string) { const b = this.bank[name]?.[0]; if (!b) return null; const s = this.c.createBufferSource(); s.buffer = b; s.loop = true; s.loopStart = LEAD; s.loopEnd = b.duration - TAIL; return s; }
  has(name: string) { return !!this.bank[name]?.length; }

  play(name: string, vol = 1, rate = 1, to: AudioNode = this.sfx) {
    const c = this.c, takes = c && this.bank[name]; if (!takes?.length || (this.playing > 48 && vol < 0.3)) return null;
    // never the same take twice in a row
    const n = takes.length, k = (this.take[name] = n < 2 ? 0 : ((this.take[name] ?? 0) + 1 + Math.floor(Math.random() * (n - 1))) % n), s = c.createBufferSource(), g = c.createGain();
    s.buffer = takes[k]; s.playbackRate.value = rate * (0.96 + Math.random() * 0.08); g.gain.value = vol * (0.92 + Math.random() * 0.12); s.connect(g); g.connect(to); s.start(); this.playing++;
    s.onended = () => { this.playing--; g.disconnect(); }; return s;
  }
  /** Not twice within `gap` seconds. */
  private once(name: string, gap: number) { const t = this.c.currentTime; if (t - (this.last[name] ?? -9) < gap) return false; this.last[name] = t; return true; }
  /** Walls and closed doors between the ship and a point. The point is pulled a little towards the ship, otherwise a hit on a wall counts as behind that wall. */
  private hidden(p: V3, w: World, d: number, door = false) { if (d < 3) return false; const me = w.player.p, q = p.clone().addS(me.clone().sub(p), Math.min(0.5, 1.2 / d)); return !w.bvh.clear(me, q) || (!door && w.squad.doorBetween(me, q)); }
  private side(p: V3, w: World, d: number) { const l = w.player.q.unrot(p.clone().sub(w.player.p)); return d < 0.5 ? 0 : Math.max(-0.85, Math.min(0.85, (l.x / d) * Math.min(1, d / 6))); }
  /** A sound somewhere in the level: volume and highs by distance, left and right by direction, muffled behind walls and closed doors. The farther away, the more echo in proportion. */
  at(name: string, p: V3, w: World, vol = 1, rate = 1) {
    const c = this.c; if (!c || !this.once(name, 0.03)) return; const d = p.dist(w.player.p);
    let a = vol / (1 + Math.pow(d / (FAR[name] ?? 16), 1.6)), cut = 19000 / (1 + Math.pow(d / 55, 1.5)); if (a < 0.012) return; let wet = a * (0.5 + Math.min(1.6, d / 22));
    if (this.hidden(p, w, d, name === 'door')) { a *= 0.45; wet *= 0.8; cut = Math.min(cut, 1100); }
    const f = c.createBiquadFilter(), pan = c.createStereoPanner(), send = c.createGain(); f.type = 'lowpass'; f.Q.value = 0.5; f.frequency.value = cut; pan.pan.value = this.side(p, w, d); send.gain.value = wet / a; f.connect(pan); pan.connect(this.field); f.connect(send); send.connect(this.wet);
    const s = this.play(name, a, rate, f), off = () => { pan.disconnect(); send.disconnect(); }; if (!s) off(); else s.addEventListener('ended', off);
  }

  /** Steady noises that belong to a thing: machines hovering in the air, a fountain, a vending machine. Only the nearest ones are played. */
  private hum(w: World, dt: number, on: boolean) {
    const c = this.c, t = c.currentTime, all: { o: object; n: string; p: V3; v: number; go: number }[] = [];
    if (on) {
      for (const e of w.enemies) if (e.hp > 0) all.push({ o: e, n: 'hum_' + e.kind, p: e.p, v: 0.75 + Math.min(0.5, e.v.len() / 24), go: e.v.len() });
      for (const h of (w.level as { hums?: { what: string; p: V3; off?: boolean }[] }).hums ?? []) if (!h.off) all.push({ o: h, n: 'hum_' + h.what, p: h.p, v: 1, go: 0 });
    }
    const near = all.map((h) => ({ ...h, d: h.p.dist(w.player.p) })).filter((h) => h.d < 5 * (FAR[h.n] ?? 8) && this.has(h.n)).sort((a, b) => a.d - b.d).slice(0, 8), keep = new Set(near.map((h) => h.o));
    for (const [o, v] of this.hums) if (!keep.has(o)) { v.g.gain.setTargetAtTime(0, t, 0.06); v.s.stop(t + 0.4); this.hums.delete(o); }
    for (const h of near) {
      let v = this.hums.get(h.o);
      if (!v) { const s = this.endless(h.n)!, g = c.createGain(), f = c.createBiquadFilter(), pan = c.createStereoPanner(), send = c.createGain(); g.gain.value = 0; f.type = 'lowpass'; f.Q.value = 0.4; s.connect(g); g.connect(f); f.connect(pan); pan.connect(this.field); f.connect(send); send.connect(this.wet); v = { s, g, f, pan, send, open: 1, look: 0, d: h.d }; const x = v; s.onended = () => { x.pan.disconnect(); x.send.disconnect(); }; s.start(t, LEAD + Math.random() * (s.buffer!.duration - 1)); this.hums.set(h.o, v); }
      if ((v.look -= dt) < 0) { v.look = 0.15 + Math.random() * 0.1; v.open = this.hidden(h.p, w, h.d) ? 0 : 1; }
      // a machine that rushes past changes its pitch
      const toward = Math.max(-40, Math.min(40, (v.d - h.d) / Math.max(dt, 0.004))); v.d = h.d;
      v.g.gain.setTargetAtTime((h.v * (v.open ? 1 : 0.35)) / (1 + Math.pow(h.d / (FAR[h.n] ?? 8), 1.7)), t, 0.08); v.f.frequency.setTargetAtTime(v.open ? 17000 / (1 + h.d / 30) : 700, t, 0.08); v.pan.pan.setTargetAtTime(this.side(h.p, w, h.d), t, 0.04); v.send.gain.setTargetAtTime(0.4 + Math.min(1.4, h.d / 20), t, 0.1);
      v.s.playbackRate.setTargetAtTime((0.92 + Math.min(0.3, h.go / 45)) * (1 + toward / 260), t, 0.12);
    }
  }

  handle(e: Ev, w: World) {
    if (!this.c) return; const v = (n: string, x = 1, r = 1) => this.play(n, x, r), thing = e as { t: string; what?: string; p?: V3; size?: number; v?: number };
    if (thing.what && thing.p) { this.thing(thing.t, thing.what, thing.p, w, thing.t === 'break' ? (thing.size ?? 1) : (thing.v ?? 4)); return; }
    switch (e.t) {
      case 'fire':
        if (!e.mine) this.at(e.kind, e.p, w); else if (this.once('my' + e.kind, 0.03)) { v(e.kind); this.busy += e.kind === 'gauss' ? 0.45 : e.kind === 'hound' ? 0.6 : 0.25; }
        break;
      case 'impact': {
        if (e.on === 'ship' || e.kind === 'flare' || e.kind === 'hound' || e.kind === 'parcel') break; const slug = e.kind === 'gauss', mine = slug || e.kind === 'cutter';
        if (slug) this.at('gausshit', e.p, w, 0.9); if (e.on === 'wall' && slug && Math.random() < 0.2) this.at('ricochet', e.p, w);
        this.at(e.on === 'machine' ? 'metal' : e.on === 'case' ? 'case' : 'wall', e.p, w, mine ? 1 : 0.7, slug ? 0.9 : 1.05); break;
      }
      case 'boom':
        if (e.kind === 'ship') break; this.busy += e.size * 0.5;
        if (e.size > 2) this.at('bigboom', e.p, w, 1.15); else if (e.kind === 'machine') { this.at('boom', e.p, w, 0.85 + e.size * 0.15); this.at('debris', e.p, w, 0.9); } else if (e.kind === 'shot') this.at('boom', e.p, w, 0.8, 1.12); else { this.at('smallboom', e.p, w, 1.1); this.at('case', e.p, w, 1, 0.8); }
        break;
      case 'hurt': v('hurt', Math.min(1.1, 0.55 + e.dmg / 22)); break;
      case 'bump': v('bump', Math.min(1, e.v / 26)); break;
      case 'pickup': v(e.kind === 'energy' || e.kind === 'shield' ? 'energy' : 'pickup'); break;
      case 'warn': this.at('warn', e.p, w); break;
      case 'dodge': this.at('servo', e.p, w, 1.6, 1.3); break;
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
      case 'complete': v('complete'); this.over = true; break;
    }
  }
  /** Something breaks, is bumped into or answers. `x` is the size, or the speed of the bump in m/s. */
  private thing(t: string, what: string, p: V3, w: World, x: number) {
    const big = t === 'break', n = this.has(`${t}_${what}`) ? `${t}_${what}` : `knock_${what}`; FAR[n] ??= big ? 16 : 10;
    if (big) this.at(n, p, w, Math.min(1.25, 0.6 + x * 0.3), Math.max(0.72, Math.min(1.3, 1.12 - Math.log2(Math.max(0.2, x)) * 0.14))); else if (t === 'use') this.at(n, p, w); else if (x > 0.4) this.at(n, p, w, Math.min(1, 0.12 + x / 9), 1.06 - Math.min(0.14, x / 90));
  }
  /** Loads the spoken lines of a chapter. */
  async story(chapter: string) { this.chapter = chapter; await this.voices?.chapter(chapter); }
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
    const lvl = (n: string, v: number, k = 0.1) => this.loops[n]?.g.gain.setTargetAtTime(v, t, k), tune = (n: string, v: number, k = 0.15) => this.loops[n]?.s.playbackRate.setTargetAtTime(v, t, k);
    // engine: 1 is full speed without boost, whatever speed is set in the options
    const go = on && w && p ? Math.min(2.2, (p.v.len() + p.push.len()) / w.flight.speed) : 0, boost = !!(on && p?.boosting), turn = on && p ? Math.min(1, p.av.len() / 2.2) : 0;
    lvl('loop_engine', on * (0.8 + go * 0.12)); tune('loop_engine', 0.94 + go * 0.1); lvl('loop_thrust', on * (0.06 + thrust * 0.5 + (boost ? 0.55 : 0)), thrust ? 0.09 : 0.25); tune('loop_thrust', 0.92 + go * 0.1 + (boost ? 0.12 : 0));
    lvl('loop_rush', on * Math.min(1.3, go * go * 0.45), 0.2); tune('loop_rush', 0.85 + go * 0.2); lvl('loop_jets', on * Math.min(0.8, turn * 0.55 + Math.max(0, thrust - 0.2) * 0.15), 0.05);
    if (boost && !this.boosting && this.once('boost', 0.6)) this.play('boost'); this.boosting = boost;
    // the room around the ship
    const live = playing ? 1 : 0, air: Record<string, number> = {}; if (echo.ir !== this.echo) { this.echo = echo.ir; const ir = this.echoes[echo.ir] ? echo.ir : 'ir_hall'; for (const n in this.echoes) this.echoes[n].gain.setTargetAtTime(n === ir && echo.wet ? echo.wet : 0, t, 0.3); }
    for (const n in place.air) { const k = this.loops['air_' + n] ? n : NEAREST[n]; air[k] = Math.max(air[k] ?? 0, place.air[n]); }
    for (const n in this.loops) if (n.startsWith('air_')) lvl(n, live * (air[n.slice(4)] ?? 0), 0.5);
    if (w && playing && place.odd.length && (this.odd -= dt) < 0) { this.odd = 6 + Math.random() * 13; const a = Math.random() * 6.28, d = 14 + Math.random() * 30, q = w.player.p.clone(); q.x += Math.cos(a) * d; q.y += Math.random() * 14 - 4; q.z += Math.sin(a) * d; this.somewhere(place.odd[Math.floor(Math.random() * place.odd.length)], q, w, d); }
    // machines call out when they notice the ship, and now and then during the fight
    let foes = 0;
    if (w && playing) for (const e of w.enemies) {
      if (e.hp <= 0) continue; if (e.sees) foes++; let s = this.seen.get(e); if (!s) this.seen.set(e, (s = { sees: false, next: 0 }));
      if (e.sees && (!s.sees ? t > s.next - 6 : t > s.next)) { if (this.once('call', 0.7)) { this.at(e.kind, e.p, w, s.sees ? 0.7 : 1); s.next = t + 8 + Math.random() * 8; s.sees = true; } } else if (!e.sees) s.sees = false;
      if (e.p.dist(w.player.p) < 30 && Math.random() < dt * 0.2) this.at('servo', e.p, w);
    }
    if (w) this.hum(w, dt, playing);
    // music: a fight brings in the band at once, and it stays for a while after the last machine has lost sight. Everything steps back a little while the guns are busy.
    this.fight = foes ? this.fight + dt : 0; this.calm = foes ? 0 : this.calm + dt; this.busy = Math.min(4, this.busy * Math.exp(-dt / 0.6));
    if (!w || !playing) { const keep: typeof this.want = {}; if (this.over) keep.end = SPREAD.end; else if (!w || !Object.keys(this.want).length) keep.calm = 0.6; else for (const m in this.want) keep[m as Mood] = SPREAD[m as Mood] * 0.45; this.player?.frame(dt, keep); }
    else { const war = this.fight > 0.25 || (!!this.want.fight && this.calm < 7), m: Mood = this.over ? 'end' : war ? 'fight' : (here?.mood ?? place.mood); this.want = { [m]: SPREAD[m] }; this.player?.frame(dt, this.want); }
    // music and noises step back while somebody speaks
    const talking = this.voices?.talking; this.duck.gain.setTargetAtTime((talking ? 0.5 : 1) / (1 + this.busy * 0.22), t, talking ? 0.12 : 0.35); this.field.gain.setTargetAtTime((this.effects / 0.8) * (talking ? 0.68 : 1), t, talking ? 0.1 : 0.4);
  }
  /** Noises of the building. They come from outside the room, so no wall is checked. */
  private somewhere(name: string, p: V3, w: World, d: number) {
    const c = this.c, f = c.createBiquadFilter(), pan = c.createStereoPanner(), send = c.createGain(); f.type = 'lowpass'; f.frequency.value = 2500 + 90000 / d; pan.pan.value = this.side(p, w, d); send.gain.value = 1.6; f.connect(pan); pan.connect(this.field); f.connect(send); send.connect(this.wet);
    const s = this.play(name, 0.45 + Math.random() * 0.55, 0.88 + Math.random() * 0.2, f), off = () => { pan.disconnect(); send.disconnect(); }; if (!s) off(); else s.addEventListener('ended', off);
  }
}
