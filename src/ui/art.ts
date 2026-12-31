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
  flare: '<circle cx="60" cy="48" r="10"/><path d="M60 8v18M60 70v18M20 48h18M82 48h18M32 20l12 12M76 64l12 12M88 20L76 32M44 64L32 76"/>',
  tow: '<path d="M8 20h26v22H8z"/><path d="M34 31c20 0 14 30 36 30"/><path d="M70 61a12 12 0 1 0 12-12v-9"/><circle cx="82" cy="33" r="7"/>',
};
export const icon = (k: string) => svg('0 0 120 94', `<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ICON[k] ?? ICON.ship}</g>`, 'icon');
/** The double line with a small diamond under every page title. */
export const rule = () => h('div.rule', {}, h('i'));
export const star = () => svg('0 0 40 40', '<path d="M20 3l5.2 11 12 1.6-8.800 8.300 2.200 11.900L20 30l-10.600 5.800 2.200-11.900L2.800 15.600l12-1.600z"/>', 'star');
