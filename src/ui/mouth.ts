/** How far the mouth is open while nobody has measured the recording: follows the letters of the text. */
export function guessMouth(text: string, t: number, secs: number) {
  if (t < 0 || t > secs - 0.15) return 0; const i = Math.floor((t / Math.max(0.4, secs - 0.3)) * text.length), c = (text[i] ?? ' ').toLowerCase(); if (/[.,!?;:]/.test(c) || /[.!?]/.test(text[i - 1] ?? '')) return 0;
  return (/[ao]/.test(c) ? 0.95 : /[eiuy]/.test(c) ? 0.62 : /[mbp ]/.test(c) ? 0.05 : 0.32) * (0.8 + 0.2 * Math.sin(t * 23));
}
