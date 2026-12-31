import { pieces } from './bank';
/** What the music has to fit: flying around, dark rooms, a fight, the hotel's own speakers, the end of the level. */
export type Mood = 'calm' | 'dark' | 'fight' | 'hotel' | 'end' | 'none';
type Played = Exclude<Mood, 'none'>;
interface Deck { el: HTMLAudioElement; g: GainNode; list: string[]; at: number; on: boolean; rest: number; left: number }
/** Seconds to fade in and out, and the silence between two pieces, in which only the rooms can be heard. */
const FADE: Record<Played, [number, number]> = { calm: [3, 1.2], dark: [4, 1.5], fight: [0.35, 3.5], hotel: [1.5, 2], end: [0.8, 2] };
const REST: Record<Played, [number, number]> = { calm: [18, 40], dark: [10, 25], fight: [0, 0], hotel: [4, 9], end: [1e9, 1e9] };

/** Plays finished pieces of music, one deck per mood. The files are read piece by piece while they play, not unpacked at the start. */
export class Music {
  private decks = new Map<Played, Deck>();

  constructor(private c: AudioContext, private out: Partial<Record<Mood, AudioNode>> & { all: AudioNode }) { for (const mood of Object.keys(FADE) as Played[]) void pieces(mood).then((files) => this.add(mood, files)); }
  private add(mood: Played, files: Blob[]) {
    const list = files.map((b) => URL.createObjectURL(b)), c = this.c; if (!list.length) return;
    const el = new Audio(), g = c.createGain(); g.gain.value = 0; el.preload = 'auto'; c.createMediaElementSource(el).connect(g); g.connect(this.out[mood] ?? this.out.all);
    const d: Deck = { el, g, list, at: Math.floor(Math.random() * list.length), on: false, rest: 0, left: 0 }; el.src = list[d.at]; this.decks.set(mood, d);
    el.onended = () => { const [a, b] = REST[mood]; this.next(d); d.rest = a + Math.random() * (b - a); if (d.on && !d.rest) void el.play().catch(() => {}); };
  }
  private next(d: Deck) { d.at = (d.at + 1) % d.list.length; d.el.src = d.list[d.at]; }

  /** Call every frame with the moods that should be heard. A piece goes on where it stopped, or the next one starts after a long break. */
  frame(dt: number, want: Partial<Record<Mood, number>>) {
    const t = this.c.currentTime;
    for (const [mood, d] of this.decks) {
      const v = want[mood] ?? 0, on = v > 0, [fin, fout] = FADE[mood];
      if (on) {
        if (!d.on) { d.on = true; if (d.left > 45 || (mood === 'fight' && d.left > 12)) { this.next(d); d.rest = 0; } d.left = 0; if (!d.rest) void d.el.play().catch(() => {}); }
        else if (d.rest && (d.rest -= dt) <= 0) { d.rest = 0; void d.el.play().catch(() => {}); }
        d.g.gain.setTargetAtTime(v, t, fin / 3);
      } else {
        if (d.on) { d.on = false; d.left = 0; d.g.gain.cancelScheduledValues(t); d.g.gain.setTargetAtTime(0, t, fout / 3); }
        const was = d.left; d.left += dt; if (was < fout * 1.7 && d.left >= fout * 1.7) d.el.pause();
      }
    }
  }
  /** From the beginning, for example when a level starts. */
  rewind() { for (const d of this.decks.values()) { d.el.pause(); d.on = false; d.left = 0; d.rest = 0; this.next(d); } }
  hold() { for (const d of this.decks.values()) d.el.pause(); }
  resume() { for (const d of this.decks.values()) if (d.on && !d.rest) void d.el.play().catch(() => {}); }
}
