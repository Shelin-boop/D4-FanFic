import { pieces } from './bank';
/**
 * What the music has to fit: flying around, dark rooms, a fight, the hotel's own speakers, the bill after a chapter.
 * The hotel has a waltz of its own. theme: the title, quiet: pieces of it under sequences, boss: the Night Manager, escape: the way out, home: the ending, farewell: for one scene.
 */
export type Mood = 'calm' | 'dark' | 'fight' | 'hotel' | 'end' | 'theme' | 'quiet' | 'boss' | 'escape' | 'home' | 'farewell' | 'none';
type Played = Exclude<Mood, 'none'>;
interface Deck { el: HTMLAudioElement; g: GainNode; list: string[]; at: number; on: boolean; rest: number; left: number }
/** Seconds to fade in and out, and the silence between two pieces, in which only the rooms can be heard. */
const FADE: Record<Played, [number, number]> = { theme: [0.4, 2], fight: [0.35, 3.5], quiet: [1.5, 2.5], calm: [3, 1.2], dark: [4, 1.5], hotel: [1.5, 2], boss: [0.3, 3], escape: [0.8, 3], end: [0.8, 2], home: [1.2, 3], farewell: [1, 3] };
const REST: Record<Played, [number, number]> = { theme: [6, 12], fight: [0, 0], quiet: [2, 4], calm: [18, 40], dark: [10, 25], hotel: [4, 9], boss: [0, 0], escape: [0, 0], end: [8, 14], home: [1e9, 1e9], farewell: [1e9, 1e9] };
/** Goes on where it stopped, however long ago. */
const PATIENT = new Set<Played>(['boss', 'escape', 'home', 'farewell']);
/** The first fight of each chapter has a piece that suits the place. The others follow in turn, recorded and composed pieces take turns. */
const FIRST: Record<string, number> = { arrivals: 0, orchard: 3, laundry: 2, cold: 5, baths: 1, switchboard: 4, black: 5, haul: 0 };
/** Every chapter has the hotel's waltz in its own dress, in this order. It is heard first, and again between the recorded pieces. */
const PLACES = ['arrivals', 'orchard', 'laundry', 'cold', 'baths', 'switchboard', 'black', 'haul'];

/** Plays finished pieces of music, one deck per mood. The files are read piece by piece while they play, not unpacked at the start. */
export class Music {
  private decks = new Map<Played, Deck>();
  private first: number | undefined; private here = ''; private own: string[] = []; private base = new Map<Played, string[]>();

  constructor(private c: AudioContext, private out: Partial<Record<Mood, AudioNode>> & { all: AudioNode }) { void this.open(); }
  /** One after the other, what is needed first comes first. */
  private async open() { for (const mood of Object.keys(FADE) as Played[]) this.add(mood, await pieces(mood)); this.own = (await pieces('place')).map((b) => URL.createObjectURL(b)); this.dress(); }
  private add(mood: Played, files: Blob[]) {
    const list = files.map((b) => URL.createObjectURL(b)), c = this.c; if (!list.length) return;
    const el = new Audio(), g = c.createGain(); g.gain.value = 0; el.preload = 'auto'; c.createMediaElementSource(el).connect(g); g.connect(this.out[mood] ?? this.out.all);
    const d: Deck = { el, g, list, at: mood === 'hotel' ? 0 : mood === 'fight' && this.first !== undefined ? this.first % list.length : Math.floor(Math.random() * list.length), on: false, rest: 0, left: 0 }; el.src = list[d.at]; el.loop = list.length === 1 && !REST[mood][1]; this.decks.set(mood, d);
    el.onended = () => { const [a, b] = REST[mood]; this.next(d); d.rest = a + Math.random() * (b - a); if (d.on && !d.rest) void el.play().catch(() => {}); };
  }
  private next(d: Deck) { d.at = (d.at + 1) % d.list.length; d.el.src = d.list[d.at]; }

  /** Call every frame with the moods that should be heard. A piece goes on where it stopped, or the next one starts after a long break. */
  frame(dt: number, want: Partial<Record<Mood, number>>) {
    const t = this.c.currentTime;
    for (const [mood, d] of this.decks) {
      const v = want[mood] ?? 0, on = v > 0, [fin, fout] = FADE[mood];
      if (on) {
        if (!d.on) { d.on = true; if (!PATIENT.has(mood) && (d.left > 45 || (mood === 'fight' && d.left > 12))) { this.next(d); d.rest = 0; } d.left = 0; if (!d.rest) void d.el.play().catch(() => {}); }
        else if (d.rest && (d.rest -= dt) <= 0) { d.rest = 0; void d.el.play().catch(() => {}); }
        d.g.gain.setTargetAtTime(v, t, fin / 3);
      } else {
        if (d.on) { d.on = false; d.left = 0; d.g.gain.cancelScheduledValues(t); d.g.gain.setTargetAtTime(0, t, fout / 3); }
        const was = d.left; d.left += dt; if (was < fout * 1.7 && d.left >= fout * 1.7) d.el.pause();
      }
    }
  }
  /** From the beginning, for example when a level starts. */
  rewind() { for (const d of this.decks.values()) { d.el.pause(); d.on = false; d.left = 0; d.rest = 0; this.next(d); } this.opener(); }
  /** Which chapter it is. */
  at(chapter: string) { this.here = chapter; this.first = FIRST[chapter]; this.dress(); this.opener(); }
  /** Puts the chapter's own piece between the others. What is playing right now goes on. */
  private dress() {
    for (const mood of ['calm', 'dark'] as const) {
      const d = this.decks.get(mood); if (!d) continue; const base = this.base.get(mood) ?? d.list, own = mood === (this.here === 'black' ? 'dark' : 'calm') ? this.own[PLACES.indexOf(this.here)] : undefined, now = d.list[d.at]; this.base.set(mood, base);
      d.list = own ? base.flatMap((x) => [own, x]) : base; d.at = Math.max(0, d.list.indexOf(now)); if (!d.on) { if (own) d.at = 0; d.el.src = d.list[d.at]; }
    }
  }
  /** The long silence before the first fight is no reason to take the next piece. */
  private opener() { for (const m of ['calm', 'dark'] as const) { const d = this.decks.get(m); if (d && !d.on && d.list[0] === this.own[PLACES.indexOf(this.here)]) { d.at = 0; d.el.src = d.list[0]; d.left = -1e9; } } const d = this.decks.get('fight'); if (d && !d.on && this.first !== undefined) { d.at = this.first % d.list.length; d.el.src = d.list[d.at]; d.left = -1e9; } }
  hold() { for (const d of this.decks.values()) d.el.pause(); }
  resume() { for (const d of this.decks.values()) if (d.on && !d.rest) void d.el.play().catch(() => {}); }
}
