import { dropPack } from '../core/data';
import { type Line, decode, lines } from './bank';
export type VoicePlace = 'radio' | 'hotel' | 'room' | 'cutscene';
interface Talk { s: AudioBufferSourceNode; g: GainNode; line: Line; at: number; done: () => void; place: VoicePlace }

/** Spoken lines. They stay packed until somebody says them; the last few and the ones announced by ready() are kept unpacked. */
export class Voices {
  private known = new Map<string, Line>(); private packs = new Set<string>(); private cache = new Map<string, Promise<AudioBuffer | null>>(); private now: Talk | null = null; private turn = 0; private last = -9;
  /** `out` has one input per place, `click` plays the radio's switch. */
  constructor(private c: AudioContext, private out: Record<VoicePlace, AudioNode>, private click: (on: boolean) => void) {}

  /** Loads the lines of a chapter, and what is said on the bill after it. The ones of the last chapter are dropped. The guests speak during the credits. */
  async chapter(name: string) {
    const need = ['common', 'bill', name, ...(name === 'haul' ? ['guests'] : [])]; for (const p of [...this.packs]) if (!need.includes(p)) { dropPack('voice-' + p); this.packs.delete(p); }
    for (const p of need) if (!this.packs.has(p)) { this.packs.add(p); for (const [id, l] of Object.entries((await lines(p)) ?? {})) this.known.set(id, l); }
  }
  has(id: string) { return this.known.has(id); }
  secs(id: string) { return this.known.get(id)?.secs ?? 0; }
  /** Unpacks a line that will be needed soon, so that it starts without delay. */
  ready(id: string) {
    let b = this.cache.get(id); if (!b) { this.cache.set(id, (b = decode(id + '.ogg'))); if (this.cache.size > 24) this.cache.delete(this.cache.keys().next().value!); } return b;
  }
  /** Says a line. The promise ends with the line, or when stop() cuts it off. Null without a recording. */
  say(id: string, place: VoicePlace): Promise<void> | null {
    const line = this.known.get(id); if (!line) return null; this.stop(); const turn = ++this.turn;
    return new Promise((done) => void this.ready(id).then((b) => {
      if (!b || turn !== this.turn) { done(); return; }
      const c = this.c, s = c.createBufferSource(), g = c.createGain(), radio = place === 'radio', at = c.currentTime + (radio ? 0.14 : 0.02); s.buffer = b; s.connect(g); g.connect(this.out[place]); if (radio && c.currentTime - this.last > 2.5) this.click(true); s.start(at);
      const talk: Talk = { s, g, line, at, place, done }; this.now = talk;
      s.onended = () => { g.disconnect(); if (this.now === talk) { this.now = null; this.last = c.currentTime; } done(); };
    }));
  }
  stop() { this.turn++; const n = this.now; if (!n) return; this.now = null; const t = this.c.currentTime; n.g.gain.setTargetAtTime(0, t, 0.025); n.s.stop(t + 0.12); }
  get talking() { return !!this.now; }
  /** How far the speaker's mouth is open right now, 0 to 1. */
  get mouth() { const n = this.now; if (!n) return 0; const x = (this.c.currentTime - n.at) * 20; if (x < 0) return 0; const m = n.line.mouth, i = Math.floor(x), a = +(m[i] ?? 0), b = +(m[i + 1] ?? 0); return (a + (b - a) * (x - i)) / 9; }
}
