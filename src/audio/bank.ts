import * as data from '../core/data';
/** Recordings by name. Several takes of one sound are played in random order. */
export type Bank = Record<string, AudioBuffer[]>;
export const RATE = 48000;
const packs = data as typeof data & { loadPack?(name: string): Promise<unknown>; dropPack?(name: string): void };
const text = new TextDecoder();

/** Every folder with sounds has a list of its files under its own name. */
async function open<T>(pack: string): Promise<T | null> {
  try { await packs.loadPack?.(pack); return JSON.parse(text.decode(await data.file(pack + '.json'))) as T; } catch (e) { console.warn('no sounds in', pack, e); return null; }
}
let ears: OfflineAudioContext | null = null;
export async function decode(name: string): Promise<AudioBuffer | null> {
  try { return await (ears ??= new OfflineAudioContext(2, 1, RATE)).decodeAudioData((await data.file(name)).buffer); } catch (e) { console.warn('sound not readable:', name, e); return null; }
}

let loaded: Promise<Bank> | null = null;
/** Unpacks the sound effects. Works before the first click. */
export const load = () => (loaded ??= effects());
async function effects() {
  const bank: Bank = {}, list = (await open<string[]>('sfx')) ?? [];
  await Promise.all(list.map(async (f) => { const b = await decode(f), [name, take] = f.split('.'); if (b) (bank[name] ??= [])[+take] = b; }));
  for (const k of Object.keys(bank)) bank[k] = bank[k].filter(Boolean);
  packs.dropPack?.('sfx'); return bank;
}
/** Music stays packed and is read piece by piece while it plays. */
export async function pieces(mood: string): Promise<Blob[]> {
  const list = (await open<string[]>('music-' + mood)) ?? [], out: Blob[] = [];
  for (const f of list) out.push(new Blob([await data.file(f)], { type: 'audio/ogg' })); packs.dropPack?.('music-' + mood); return out;
}

/** A spoken line: length in seconds, and how far the mouth is open, 20 digits per second. */
export interface Line { secs: number; mouth: string }
/** The recorded lines of one chapter. The files stay packed until they are spoken. */
export const lines = (chapter: string) => open<Record<string, Line>>('voice-' + chapter);
