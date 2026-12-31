import { Binds, defaultBinds, readBinds } from './binds';

export interface Settings {
  diff: number; third: boolean; help: boolean; fps: boolean; fullscreen: boolean;
  /** mouse speed sideways and up or down, stick speed and dead zone */
  sens: number; sensY: number; invert: boolean; invertX: boolean; mouseRoll: boolean; padSens: number; dead: number; invertPad: boolean; binds: Binds;
  /** vibration of the gamepad 0 to 1, aiming help for nobody, for the gamepad or for everybody */
  rumble: number; aim: 'off' | 'pad' | 'all';
  /** press once instead of holding */
  boostToggle: boolean; fireToggle: boolean;
  /** flight speeds in m/s */
  speed: number; boost: number;
  fov: number; level: boolean; sway: boolean; shake: boolean;
  target: number; quality: 'auto' | 'full' | 'fast'; api: 'auto' | 'webgl2';
  volume: number; music: number; voice: number; effects: number; /** the same sound in both ears */ mono: boolean;
  /** size of all texts, subtitles with their own size and background */
  text: number; subs: boolean; subSize: number; subBack: number; faces: boolean; captions: boolean;
  /** less flashing, colors of the puzzles, shapes on everything that is told apart by color */
  calm: boolean; colors: 'normal' | 'contrast'; shapes: boolean;
}
export const DEFAULTS: Omit<Settings, 'binds'> = {
  diff: 1, third: false, help: true, fps: false, fullscreen: true, sens: 1, sensY: 1, invert: false, invertX: false, mouseRoll: false, padSens: 1, dead: 0.13, invertPad: false, rumble: 0.7, aim: 'pad', boostToggle: false, fireToggle: false,
  speed: 20, boost: 40, fov: 95, level: false, sway: true, shake: true, target: 0, quality: 'auto', api: 'auto', volume: 0.8, music: 0.6, voice: 1, effects: 0.8, mono: false,
  text: 1, subs: true, subSize: 1, subBack: 0.75, faces: true, captions: false, calm: false, colors: 'normal', shapes: false,
};
const KEY = 'tolliver-deep', VERSION = 3;
/** Values that come from a list. Anything else in the storage is damaged or from another version. */
const LISTS: Partial<Record<keyof Settings, readonly unknown[]>> = { aim: ['off', 'pad', 'all'], quality: ['auto', 'full', 'fast'], api: ['auto', 'webgl2'], colors: ['normal', 'contrast'], target: [0, 60, 90, 120, 240] };
const RANGES: Partial<Record<keyof Settings, [number, number]>> = { diff: [0, 3], sens: [0.1, 4], sensY: [0.1, 4], padSens: [0.2, 2], dead: [0, 0.4], rumble: [0, 1], speed: [10, 40], boost: [20, 80], fov: [70, 120], volume: [0, 1], music: [0, 1], voice: [0, 1], effects: [0, 1], text: [0.85, 1.6], subSize: [0.8, 2], subBack: [0, 1] };

/** Options survive a reload where the browser allows it. */
export function loadSettings(): Settings {
  const s: Settings = { ...DEFAULTS, binds: defaultBinds() };
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!d.v) delete d.level; // saved while leveling was still the default, so nobody chose it
    for (const k of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) if (typeof d[k] === typeof s[k] && (!LISTS[k] || LISTS[k]!.includes(d[k]))) (s as any)[k] = d[k];
    for (const [k, [a, b]] of Object.entries(RANGES)) { const v = (s as any)[k]; (s as any)[k] = Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : (DEFAULTS as any)[k]; }
    s.binds = readBinds(d.binds, d.v ?? 0); if (d.sens && d.sensY === undefined) { s.sensY = d.sens; s.invertPad = !!d.invert; }
  } catch { /* storage can be switched off */ }
  s.diff = Math.round(s.diff); return s;
}
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify({ ...s, v: VERSION })); } catch { /* fine */ } }
