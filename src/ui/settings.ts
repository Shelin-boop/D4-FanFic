import { Binds, defaultBinds, readBinds } from './binds';

export interface Settings {
  diff: number; third: boolean; help: boolean; fps: boolean; fullscreen: boolean;
  /** mouse speed sideways and up or down, stick speed and dead zone */
  sens: number; sensY: number; invert: boolean; invertX: boolean; mouseRoll: boolean; padSens: number; dead: number; invertPad: boolean; binds: Binds;
  /** flight speeds in m/s */
  speed: number; boost: number;
  fov: number; level: boolean; sway: boolean; shake: boolean;
  target: number; quality: 'auto' | 'full' | 'fast'; api: 'auto' | 'webgl2';
  volume: number; music: number;
}
export const DEFAULTS: Omit<Settings, 'binds'> = { diff: 1, third: false, help: true, fps: true, fullscreen: true, sens: 1, sensY: 1, invert: false, invertX: false, mouseRoll: false, padSens: 1, dead: 0.13, invertPad: false, speed: 20, boost: 40, fov: 95, level: false, sway: true, shake: true, target: 0, quality: 'auto', api: 'auto', volume: 0.8, music: 0.6 };
const KEY = 'tolliver-deep';

/** Options survive a reload where the browser allows it. */
export function loadSettings(): Settings {
  const s: Settings = { ...DEFAULTS, binds: defaultBinds() };
  try {
    const d = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!d.v) delete d.level; // saved while leveling was still the default, so nobody chose it
    for (const k of Object.keys(DEFAULTS) as (keyof typeof DEFAULTS)[]) if (typeof d[k] === typeof s[k]) (s as any)[k] = d[k];
    s.binds = readBinds(d.binds); if (d.sens && d.sensY === undefined) { s.sensY = d.sens; s.invertPad = !!d.invert; }
  } catch { /* storage can be switched off */ }
  s.diff = Math.min(3, Math.max(0, Math.round(s.diff))); return s;
}
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify({ ...s, v: 2 })); } catch { /* fine */ } }
