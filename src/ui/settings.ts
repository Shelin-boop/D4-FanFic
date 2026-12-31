export interface Settings {
  diff: number; third: boolean; help: boolean; fps: boolean; fullscreen: boolean;
  sens: number; invert: boolean; fov: number; level: boolean; sway: boolean; shake: boolean;
  target: number; quality: 'auto' | 'full' | 'fast'; api: 'auto' | 'webgl2';
  volume: number; music: number;
}
export const DEFAULTS: Settings = { diff: 1, third: false, help: true, fps: true, fullscreen: true, sens: 1, invert: false, fov: 95, level: true, sway: true, shake: true, target: 0, quality: 'auto', api: 'auto', volume: 0.8, music: 0.6 };
const KEY = 'tolliver-deep';

/** Options survive a reload where the browser allows it. */
export function loadSettings(): Settings {
  const s = { ...DEFAULTS };
  try { const d = JSON.parse(localStorage.getItem(KEY) ?? '{}'); for (const k of Object.keys(s) as (keyof Settings)[]) if (typeof d[k] === typeof s[k]) (s as any)[k] = d[k]; } catch { /* storage can be switched off */ }
  s.diff = Math.min(3, Math.max(0, Math.round(s.diff))); return s;
}
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* fine */ } }
