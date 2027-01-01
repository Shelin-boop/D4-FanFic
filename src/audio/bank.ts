import { dropPack, file, loadPack } from '../core/data';
export const RATE = 48000;
const text = new TextDecoder();

/** Every folder with sounds has a list of its files under its own name. */
async function open<T>(pack: string): Promise<T | null> {
  try { return (await loadPack(pack)) ? (JSON.parse(text.decode(await file(pack + '.json'))) as T) : null; } catch (e) { console.warn('no sounds in', pack, e); return null; }
}
let ears: OfflineAudioContext | null = null;
export async function decode(name: string): Promise<AudioBuffer | null> {
  try { return await (ears ??= new OfflineAudioContext(2, 1, RATE)).decodeAudioData((await file(name)).buffer); } catch (e) { console.warn('sound not readable:', name, e); return null; }
}

/** Recordings by name. Several takes of one sound are played in random order. What is heard all the time is unpacked at the start, the rest when it is needed for the first time. */
export class Bank {
  private ready = new Map<string, AudioBuffer[]>(); private packed = new Map<string, string[]>(); private busy = new Map<string, Promise<AudioBuffer[]>>();
  get names() { return [...this.packed.keys()]; }
  has(name: string) { return this.packed.has(name); }
  get(name: string) { return this.ready.get(name); }
  unpack(name: string): Promise<AudioBuffer[]> {
    const r = this.ready.get(name), b = this.busy.get(name); if (r) return Promise.resolve(r); if (b) return b;
    const p = Promise.all((this.packed.get(name) ?? []).map(decode)).then((l) => { const all = l.filter((x): x is AudioBuffer => !!x); this.ready.set(name, all); this.busy.delete(name); return all; }); this.busy.set(name, p); return p;
  }
  drop(name: string) { this.ready.delete(name); }
  async open() {
    for (const f of (await open<string[]>('sfx')) ?? []) { const n = f.split('.')[0], l = this.packed.get(n); if (l) l.push(f); else this.packed.set(n, [f]); }
    await Promise.all(this.names.filter((n) => !/^(air|hum|use|break|knock|cine|loop_cine)_/.test(n)).map((n) => this.unpack(n))); return this;
  }
}
let loaded: Promise<Bank> | null = null;
/** Unpacks the sound effects. Works before the first click. */
export const load = () => (loaded ??= new Bank().open());
/** Music stays packed and is read piece by piece while it plays. */
export async function pieces(mood: string): Promise<Blob[]> {
  const list = (await open<string[]>('music-' + mood)) ?? [], out: Blob[] = [];
  for (const f of list) out.push(new Blob([await file(f)], { type: 'audio/ogg' })); dropPack('music-' + mood); return out;
}

/** A spoken line: length in seconds, and how far the mouth is open, 20 digits per second. */
export interface Line { secs: number; mouth: string }
/** The recorded lines of one chapter. The files stay packed until they are spoken. */
export const lines = (chapter: string) => open<Record<string, Line>>('voice-' + chapter);
