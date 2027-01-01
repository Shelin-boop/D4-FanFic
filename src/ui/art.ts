import { h, svg } from './el';

/** Brass key fob with a room number, for the key board. */
export function fob(no: number, state: 'open' | 'done' | 'shut'): SVGElement {
  const id = `g${no}${state}`, a = state === 'shut' ? ['#37230f', '#2a1a0b', '#1f1307'] : ['#ffe1a0', '#d99a45', '#8a5520'], ink = state === 'shut' ? '#5a3c1c' : '#3a220a';
  return svg('0 0 120 190', `<defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a[0]}"/><stop offset=".45" stop-color="${a[1]}"/><stop offset="1" stop-color="${a[2]}"/></linearGradient></defs>
<path d="M60 4v20" stroke="${state === 'shut' ? '#8a6434' : '#b98a46'}" stroke-width="5" stroke-linecap="round"/><circle cx="60" cy="33" r="13" fill="none" stroke="${a[1]}" stroke-width="5"/>
<path d="M60 44c17 0 19 13 33 30 13 16 19 32 19 50 0 33-23 56-52 56S8 157 8 124c0-18 6-34 19-50 14-17 16-30 33-30z" fill="url(#${id})"/><circle cx="60" cy="58" r="6" fill="#120a04"/>
<path d="M60 74c11 0 14 9 24 21 9 11 14 20 14 32 0 23-17 40-38 40s-38-17-38-40c0-12 5-21 14-32 10-12 13-21 24-21z" fill="none" stroke="${ink}" stroke-opacity=".45" stroke-width="2"/>
<text x="60" y="145" text-anchor="middle" font-family="Federo" font-size="58" fill="${ink}">${state === 'shut' ? '' : no}</text>${state === 'done' ? `<path d="M50 159l7 7 14-15" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>` : ''}`, 'fob');
}
/** Line icons for the workshop. */
const ICON: Record<string, string> = {
  cutter: '<path d="M10 40h34l12-8h24v24H56l-12-8H10zM88 38h22M88 50h22"/><circle cx="68" cy="44" r="5"/><path d="M22 48l-6 22h16l4-22"/>',
  gauss: '<path d="M8 36h28v20H8zM36 40h70v12H36z"/><path d="M46 34v24M58 34v24M70 34v24M82 34v24M94 34v24"/><path d="M16 56l-5 18h14l4-18"/>',
  hound: '<path d="M14 40h58c16 0 26 5 36 8-10 3-20 8-36 8H14z"/><path d="M14 40L4 26h16l12 14M14 56L4 70h16l12-14"/><circle cx="84" cy="48" r="4"/><path d="M44 40v16"/>',
  ship: '<circle cx="60" cy="48" r="30"/><circle cx="60" cy="48" r="20"/><path d="M30 48H12m78 0h18M60 18V6"/><rect x="2" y="38" width="14" height="20" rx="4"/><rect x="104" y="38" width="14" height="20" rx="4"/><path d="M52 48a8 8 0 0 1 16 0"/>',
  magnum: '<path d="M10 34h46c10 0 14 6 22 8h20v14H78c-8 2-12 8-22 8H10z"/><path d="M22 34v30M46 34v30M98 40h10v18H98M78 42v14"/><path d="M112 30l6-8M116 49h10M112 68l6 8"/>',
  flare: '<circle cx="60" cy="48" r="10"/><path d="M60 8v18M60 70v18M20 48h18M82 48h18M32 20l12 12M76 64l12 12M88 20L76 32M44 64L32 76"/>',
  kite: '<path d="M60 10l34 32-34 32-34-32zM60 10v64M26 42h68"/><path d="M60 74c0 7-9 5-9 11"/>',
  hull: '<path d="M60 8l36 12v26c0 20-14 32-36 42-22-10-36-22-36-42V20z"/><path d="M60 8v80M24 44h72"/><circle cx="42" cy="30" r="2.500"/><circle cx="78" cy="30" r="2.500"/><circle cx="46" cy="60" r="2.500"/><circle cx="74" cy="60" r="2.500"/>',
  thrust: '<path d="M14 30h30l16-12v58L44 64H14z"/><path d="M62 28c20 1 34 9 44 19-10 10-24 18-44 19M62 40c10 0 17 3 22 7-5 4-12 7-22 7"/>',
  tow: '<path d="M8 20h26v22H8z"/><path d="M34 31c20 0 14 30 36 30"/><path d="M70 61a12 12 0 1 0 12-12v-9"/><circle cx="82" cy="33" r="7"/>',
};
export const icon = (k: string) => svg('0 0 120 94', `<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ICON[k] ?? ICON.ship}</g>`, 'icon');
/** The double line with a small diamond under every page title. */
export const rule = () => h('div.rule', {}, h('i'));
export const star = () => svg('0 0 40 40', '<path d="M20 3l5.2 11 12 1.6-8.800 8.300 2.200 11.900L20 30l-10.600 5.800 2.200-11.900L2.800 15.600l12-1.600z"/>', 'star');

/** Small line drawings for the special requests. */
const WISH: Record<string, string> = {
  dark: 'M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 2H9s0-1-1-2M4 3l16 17', staff: 'M8 11a3 3 0 1 0 0-6a3 3 0 0 0 0 6M2 20c0-4 2-7 6-7s6 3 6 7M16 11a3 3 0 1 0 0-6M17 13c3 .5 5 3 5 7', fast: 'M3 7h9M2 12h7M3 17h9M13 5l7 7-7 7',
  safe: 'M4 4h16v15H4zM6 19v2M18 19v2M12 15a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7M12 8V6.5M12 15v1.5M8.5 11.5H7M15.5 11.5H17', thin: 'M12 3l8 3v6c0 5-4 8-8 9c-4-1-8-4-8-9V6zM12 3l-2 6 4 3-2 9', one: 'M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18M10 9l2.5-2v10M10 17h5',
  film: 'M3 6h13v12H3zM16 10l5-3v10l-5-3M6 6V3M11 6V3', race: 'M5 21V4M5 5c5-3 8 3 14 0v9c-6 3-9-3-14 0',
};
export const wishArt = (id: string, cls = '') => svg('0 0 24 24', `<path d="${WISH[id] ?? WISH.race}" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>`, 'wishart' + (cls ? ' ' + cls : ''));

/* ------------------------------------------------ rubber stamps */
const INK = ['#3f6f93', '#0e6a5d', '#a8322a', '#a86a08'];
/** Middle of each stamp, on a field of 64 x 64. */
const MARK: Record<string, string> = {
  time: 'M32 14a18 18 0 1 1 0 36a18 18 0 1 1 0-36M32 20v12l8 6M28 8h8M32 8v6',
  ship: 'M12 34a20 12 0 1 0 40 0a20 12 0 1 0-40 0M23 33a9 6 0 1 0 18 0a9 6 0 1 0-18 0M32 22v-8h9l-9 5M14 44l-4 5M50 44l4 5',
  small: 'M12 24q10-7 20 0t20 0M12 24v18M52 24v18M12 42q10-7 20 0t20 0M32 24v18M19 30l8 3M37 33l8-3',
  big: 'M14 50l20-20M28 18l18 18l7-7L35 11zM12 52l4 0M39 14l11 11',
  tags: 'M12 24h40v25H12zM24 24v-7h16v7M20 24v25M44 24v25M30 33h4v6h-4z',
  own: 'M32 10l6.500 14 15.500 1.800-11.500 10.400 3.200 15.300L32 43.700 18.300 51.500l3.200-15.300L10 25.800 25.500 24z',
  five: 'M44 40a17 17 0 1 1-13-27a14 14 0 0 0 13 27z', ten: 'M44 40a17 17 0 1 1-13-27a14 14 0 0 0 13 27zM46 12v8M42 16h8M52 24v6M49 27h6',
};
/** A rubber stamp on paper: two rings, the name around the picture, and a little less ink here and there. Every stamp sits a bit crooked, always the same way. */
export function stampArt(id: string, name: string, foot: string, diff: number, seed = 1): HTMLCanvasElement {
  const c = document.createElement('canvas'), S = 240, g = c.getContext('2d')!; c.width = c.height = S; c.className = 'stamp'; let r = seed * 7919 + id.length * 31 + name.length; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647); rnd();
  c.style.setProperty('--turn', (rnd() * 26 - 13).toFixed(1) + 'deg'); g.translate(S / 2, S / 2); g.strokeStyle = g.fillStyle = INK[diff] ?? INK[1]; g.lineCap = g.lineJoin = 'round';
  for (const [rad, w] of [[112, 6], [103, 2], [66, 2]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, rad, 0, 7); g.stroke(); }
  const arc = (t: string, size: number, top: boolean) => { t = t.toUpperCase(); g.font = `600 ${size}px "Barlow","Arial Narrow",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const R = 84.5, w = [...t].map((ch) => g.measureText(ch).width + size * 0.09), all = w.reduce((a, b) => a + b, 0); let a = -all / 2 / R; [...t].forEach((ch, i) => { a += w[i] / 2 / R; g.save(); g.rotate(top ? a : -a); g.translate(0, top ? -R : R); g.fillText(ch, 0, 1); g.restore(); a += w[i] / 2 / R; }); return all / R; };
  let size = 29; g.font = `600 ${size}px "Barlow","Arial Narrow",sans-serif`; while (size > 17 && g.measureText(name.toUpperCase()).width * 1.1 > 84 * 3.5) g.font = `600 ${--size}px "Barlow","Arial Narrow",sans-serif`; arc(name, size, true); arc(foot, 19, false);
  g.save(); g.scale(1.5, 1.5); g.translate(-32, -32); g.lineWidth = 2.9; g.stroke(new Path2D(MARK[id] ?? MARK.own)); g.restore();
  // dry spots, and one side that was pressed less
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 420; i++) { g.globalAlpha = 0.2 + rnd() * 0.6; const s = rnd() ** 3 * 4 + 0.6; g.beginPath(); g.arc(rnd() * S - S / 2, rnd() * S - S / 2, s, 0, 7); g.fill(); }
  const a = rnd() * 6.3, l = g.createLinearGradient(Math.cos(a) * 120, Math.sin(a) * 120, -Math.cos(a) * 60, -Math.sin(a) * 60); l.addColorStop(0, 'rgba(0,0,0,.5)'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 1; g.fillStyle = l; g.fillRect(-S / 2, -S / 2, S, S); return c;
}

/** Dust and grain of an old film, a small picture that is repeated. */
export function grain(): string {
  const n = 256, c = document.createElement('canvas'), g = c.getContext('2d')!; c.width = c.height = n; const d = g.createImageData(n, n); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0);
  g.strokeStyle = '#fff'; for (let i = 0; i < 5; i++) { const x = Math.random() * n, y = Math.random() * n; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y + Math.random() * 14, x + Math.random() * 12 - 6, y + 12); g.stroke(); } return c.toDataURL();
}
