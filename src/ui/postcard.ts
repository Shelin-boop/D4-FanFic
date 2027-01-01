import { FILMS, FRAME, LENSES, type Lens } from '../sim/lens';
import type { Chapter } from './save';
import { stampArt } from './art';
import { ABOUT } from './chapters';
import { h } from './el';

/** What is printed under the picture. */
export const GREETINGS: Record<Chapter, string> = {
  arrivals: 'The beach is indoors. All the loungers are reserved.',
  orchard: 'The oranges are included. The gardeners are armed.',
  laundry: 'Everything here comes back clean and one size smaller.',
  cold: 'Forty below. The ice cream is fine.',
  baths: 'Water lovely. Some of it is where it belongs.',
  switchboard: 'Tried to call home. Somebody else answered.',
  black: 'This floor does not exist. Please show this card to nobody.',
  haul: 'On our way up. More when we get there.',
};
export const LATE = 'Stayed a little longer than planned.';
/** The same colors as on the screen while the camera is out. */
export const TONES = ['none', 'grayscale(1) contrast(1.05) brightness(1.12)', 'sepia(.62) saturate(.8) contrast(.94) brightness(1.05)'];

export interface Cut { x: number; y: number; w: number; h: number }
export interface Note { c: Chapter; /** name of a room of overtime */ hall: string | null; film: number }
const W = 1920, RIM = 46, PW = W - 2 * RIM, PH = Math.round((PW * 2) / 3), FOOT = 212, H = RIM + PH + FOOT, INK = '#2b2013';
const STAMPS: [string, string][] = [['#0e6a5d', '#f3dfb4'], ['#5d7a2c', '#f6e6c4'], ['#a8322a', '#f6e6c4'], ['#3f6f93', '#eef4f6'], ['#1f7f86', '#f6e6c4'], ['#a86a08', '#fbf3df'], ['#2b2b33', '#d8b46a'], ['#7a2f4f', '#f3dfb4']];

/** A postage stamp with a porthole, the number of the floor and a value nobody has ever paid. */
function postage(g: CanvasRenderingContext2D, x: number, y: number, no: number) {
  const w = 148, h = 180, [paint, paper] = STAMPS[no - 1] ?? STAMPS[0], r = 6.2; g.save(); g.translate(x, y); g.rotate(0.035); g.shadowColor = '#0006'; g.shadowBlur = 9; g.shadowOffsetY = 3; g.fillStyle = '#fdf8ea'; g.fillRect(0, 0, w, h); g.shadowColor = 'transparent';
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#fbf3df'; for (let i = 0; i <= 10; i++) for (const yy of [0, h]) { g.beginPath(); g.arc((i * w) / 10, yy, r, 0, 7); g.fill(); } for (let i = 1; i < 12; i++) for (const xx of [0, w]) { g.beginPath(); g.arc(xx, (i * h) / 12, r, 0, 7); g.fill(); }
  g.fillStyle = paint; g.fillRect(13, 13, w - 26, h - 26); g.strokeStyle = g.fillStyle = paper; g.lineWidth = 3; g.strokeRect(19, 19, w - 38, h - 38); g.beginPath(); g.arc(w / 2, 76, 39, 0, 7); g.lineWidth = 6; g.stroke(); g.lineWidth = 2; g.beginPath(); g.arc(w / 2, 76, 31, 0, 7); g.stroke();
  for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; g.beginPath(); g.arc(w / 2 + Math.cos(a) * 39, 76 + Math.sin(a) * 39, 2.6, 0, 7); g.fillStyle = paint; g.fill(); } g.fillStyle = paper; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '48px Federo,serif'; g.fillText(String(no), w / 2, 79);
  g.font = '600 15px "Barlow","Arial Narrow",sans-serif'; g.fillText('TOLLIVER DEEP', w / 2, 132); g.font = '600 17px "Barlow","Arial Narrow",sans-serif'; g.fillText('63 cr', w / 2, 151); g.restore();
}

/** True when nothing but one color is there. */
function empty(from: CanvasImageSource, w: number, h: number) { const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true })!; c.width = 48; c.height = 27; g.drawImage(from, 0, 0, w, h, 0, 0, 48, 27); const d = g.getImageData(0, 0, 48, 27).data; for (let i = 4; i < d.length; i++) if (Math.abs(d[i] - d[i & 3]) > 2) return false; return true; }
/** A copy of what the game has just drawn. Call it in the same moment, the browser clears the canvas afterwards. Some browsers hand out a WebGPU canvas as a file only, so there are two ways. null: neither of them worked. */
export async function snapshot(from: HTMLCanvasElement): Promise<CanvasImageSource | null> {
  const c = document.createElement('canvas'), { width: w, height: h } = from; c.width = w; c.height = h; c.getContext('2d')!.drawImage(from, 0, 0); if (!empty(c, w, h)) return c; const i = new Image(); i.src = from.toDataURL('image/jpeg', 0.96); try { await i.decode(); } catch { return null; } return empty(i, w, h) ? null : i;
}
/** Prints the cut of the screen on a card of the house. */
export function print(from: CanvasImageSource, cut: Cut, o: Note): HTMLCanvasElement {
  const c = document.createElement('canvas'), g = c.getContext('2d')!, a = ABOUT[o.c]; c.width = W; c.height = H; g.fillStyle = '#fbf3df'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < 0.5 ? '#8a6a3a0d' : '#ffffff24'; g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 5, 1 + Math.random() * 2); }
  g.save(); g.filter = TONES[o.film] ?? 'none'; g.imageSmoothingQuality = 'high'; g.drawImage(from, cut.x, cut.y, cut.w, cut.h, RIM, RIM, PW, PH); g.restore(); g.strokeStyle = '#2b201340'; g.lineWidth = 2; g.strokeRect(RIM, RIM, PW, PH);
  const y = RIM + PH; g.fillStyle = '#7a4a12'; g.textBaseline = 'alphabetic'; g.font = '600 29px "Barlow","Arial Narrow",sans-serif'; g.letterSpacing = '4px'; g.fillText('GREETINGS FROM', RIM + 6, y + 52); g.letterSpacing = '0px'; g.fillStyle = INK; g.font = '78px Federo,serif'; g.fillText(o.hall ?? a.title, RIM + 2, y + 126); g.font = '31px "Courier Prime",monospace'; g.fillText(o.hall ? LATE : GREETINGS[o.c], RIM + 6, y + 177);
  postage(g, W - RIM - 158, y + 15, a.no); const mark = stampArt('ship', 'Tolliver Deep', `Floor ${a.no}`, 0, a.no * 13 + 5); g.save(); g.globalAlpha = 0.82; g.globalCompositeOperation = 'multiply'; g.translate(W - RIM - 212, y + 106); g.rotate(-0.16); g.drawImage(mark, -88, -88, 176, 176);
  g.strokeStyle = '#3f6f93'; g.lineWidth = 3.5; g.lineCap = 'round'; for (let k = 0; k < 4; k++) { g.beginPath(); for (let x = 0; x <= 150; x += 6) g.lineTo(-96 - x, -34 + k * 21 + Math.sin(x / 13) * 5); g.stroke(); } g.restore(); return c;
}
const smaller = (c: HTMLCanvasElement) => { const s = document.createElement('canvas'), g = s.getContext('2d')!; s.width = 760; s.height = Math.round((760 * c.height) / c.width); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height); return s.toDataURL('image/jpeg', 0.8); };

/** A card in the album. */
export interface Kept { c: Chapter; t: number; img: string }
const KEY = 'tolliver-deep-postcards', PAGES = 12;
type Shelf = { getItem(k: string): string | null; setItem(k: string, v: string): void } | null;
/** The last twelve postcards, small, apart from the saved game. */
export class Album {
  list: Kept[] = [];
  constructor(private shelf: Shelf = (() => { try { return localStorage; } catch { return null; } })()) {
    try { const a = JSON.parse(this.shelf?.getItem(KEY) ?? '[]'); if (Array.isArray(a)) this.list = a.filter((x) => x && ABOUT[x.c as Chapter] && typeof x.img === 'string' && /^data:image\/(jpeg|png);base64,/.test(x.img)).slice(0, PAGES); } catch { /* a damaged album is an empty one */ }
  }
  /** Puts a card in front. The oldest makes room, and if the browser has none left, so do the ones before it. */
  add(c: Chapter, img: string, t = Date.now()) { this.list.unshift({ c, t, img }); this.list.length = Math.min(this.list.length, PAGES); while (!this.write() && this.list.length > 1) this.list.pop(); return this.list[0]; }
  keep(c: Chapter, card: HTMLCanvasElement) { return this.add(c, smaller(card)); }
  drop(k: Kept) { this.list = this.list.filter((x) => x !== k); this.write(); }
  private write() { try { this.shelf?.setItem(KEY, JSON.stringify(this.list)); return true; } catch { return false; } }
}

/** What lies over the picture while the camera is out: the edge of the card and the keys. */
export class Finder {
  private frame = h('div.cut', {}, h('i'), h('i'), h('i'), h('i')); private keys = h('div.hints'); private note = h('p'); private e = h('div', { id: 'lens' }, this.frame, h('div.under', {}, this.keys, this.note)); private shown = '';
  constructor(private c: HTMLCanvasElement) { this.e.style.setProperty('--cut', String(FRAME)); document.body.append(this.e); }
  /** `name`: what is printed on the key of a function */
  show(l: Lens, name: (f: 'fire' | 'cycle' | 'flare' | 'view' | 'lamp' | 'pause') => string) {
    const parts: [string, string][] = [[name('fire'), 'Take the picture'], [name('cycle'), 'Lens, ' + LENSES[l.glass][0]], [name('flare'), 'Film, ' + FILMS[l.film].toLowerCase()], [name('view'), l.ship ? 'Ship out of the picture' : 'Ship into the picture'], [name('lamp'), 'Lamp'], [name('pause'), 'Back']], text = l.far ? 'This is as far as the camera goes.' : 'The camera flies like your ship. Everybody else holds still.', all = JSON.stringify([parts, text]);
    if (all !== this.shown) { this.shown = all; this.keys.replaceChildren(...parts.flatMap(([k, t]) => [h('kbd', { 'data-k': k }, k), t])); this.note.textContent = text; } const tone = TONES[l.film]; if (this.c.style.filter !== tone) this.c.style.filter = tone;
  }
  /** The part of the canvas inside the frame, in its own pixels. */
  get cut(): Cut { const a = this.frame.getBoundingClientRect(), b = this.c.getBoundingClientRect(), k = this.c.width / b.width; return { x: (a.left - b.left) * k, y: (a.top - b.top) * k, w: a.width * k, h: a.height * k }; }
  /** What the player sees of the shutter. */
  flash(calm: boolean) { if (!calm) this.e.classList.add('flash'); }
  close() { this.e.remove(); this.c.style.filter = ''; }
}
/** Hands a picture to the browser as a file. */
export function download(href: string, c: Chapter) { h('a', { href, download: `tolliver-deep-${ABOUT[c].title.toLowerCase().replace(/^the /, '').replace(/ /g, '-')}.${href.startsWith('data:image/png') ? 'png' : 'jpg'}` }).click(); }
