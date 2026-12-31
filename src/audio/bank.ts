/** The recorded sounds, by name. Several takes of one sound are played in turn. */
export type Bank = Record<string, AudioBuffer[]>;
export const RATE = 48000;

let loaded: Promise<Bank> | null = null;
/** Unpacks the sounds that are stored in the page. Works before the first click. */
export const load = () => (loaded ??= unpack());

async function unpack() {
  const el = document.getElementById('sounds'), bank: Bank = {}; if (!el) return bank;
  const files = Object.entries(JSON.parse(el.textContent!) as Record<string, string>), c = new OfflineAudioContext(2, 1, RATE); el.remove();
  await Promise.all(files.map(async ([file, b64]) => {
    const s = atob(b64), raw = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) raw[i] = s.charCodeAt(i);
    const [name, take] = file.split('.');
    try { (bank[name] ??= [])[+take] = await c.decodeAudioData(raw.buffer); } catch (e) { console.warn('sound not readable:', file, e); }
  }));
  for (const k of Object.keys(bank)) bank[k] = bank[k].filter(Boolean);
  return bank;
}

/** Echo of a room: a few early reflections after `gap` seconds, then noise that loses its highs first. `secs` is the time until it has dropped by 60 dB. */
export function echo(c: BaseAudioContext, secs: number, bright: number, gap: number) {
  const sr = c.sampleRate, n = Math.floor(secs * sr), b = c.createBuffer(2, n, sr);
  for (let ch = 0; ch < 2; ch++) {
    let seed = 7 + ch * 90, lp = 0, e = 0; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2147483648 - 1; }, o = b.getChannelData(ch);
    for (let i = Math.floor(gap * sr); i < n; i++) { const t = i / n; lp += (rnd() - lp) * (1 - Math.exp((-2 * Math.PI * (200 + bright * Math.exp(-t * 3))) / sr)); o[i] = lp * Math.pow(10, -3 * t); e += o[i] * o[i]; }
    const k = Math.sqrt(0.75 / (e || 1)); for (let i = 0; i < n; i++) o[i] *= k;
    for (let j = 0; j < 7; j++) o[Math.min(n - 1, Math.floor(gap * (0.5 + j * 0.6 + (rnd() + 1) * 0.2) * sr))] += (j % 2 ? -0.3 : 0.3) * Math.pow(0.78, j);
  }
  return b;
}
