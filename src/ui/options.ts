import { DIFFS } from '../sim/config';
import { h } from './el';
import type { Stepper } from './nav';
import type { Settings } from './settings';

type El = HTMLElement;
type Num = { [K in keyof Settings]: Settings[K] extends number ? K : never }[keyof Settings];
type Bool = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];
export const pc = (v: number) => Math.round(v * 100) + '%';

/** Rows of the options pages. All of them work with mouse, arrow keys and gamepad alike. */
export class Form {
  private shown: (() => void)[] = [];
  constructor(private s: Settings, private save: (k: keyof Settings) => void, private tick: () => void) {}
  /** Shows the values again after something else has changed them. */
  refresh() { for (const f of this.shown) f(); }

  private row(label: string, about: string, control: El, role: string) { const e = h('div.opt', { tabIndex: 0, role, 'aria-label': label }, h('span.name', {}, label), control) as Stepper; if (about) e.dataset.about = about; return e; }

  toggle(k: Bool, label: string, about = '') {
    const s = this.s, val = h('b'), e = this.row(label, about, h('span.switch', {}, h('i'), val), 'switch'), show = () => { e.setAttribute('aria-checked', String(s[k])); val.textContent = s[k] ? 'On' : 'Off'; }, set = (v: boolean) => { if (s[k] === v) return; (s as any)[k] = v; show(); this.tick(); this.save(k); };
    e.onclick = () => set(!s[k]); e.step = (d) => set(d > 0); this.shown.push(show); show(); return e;
  }
  pick<K extends keyof Settings>(k: K, list: [Settings[K], string][], label: string, about = '') {
    const s = this.s, val = h('b'), at = () => Math.max(0, list.findIndex((x) => x[0] === s[k])), go = (d: number) => { const n = (at() + d + list.length) % list.length; s[k] = list[n][0]; show(); this.tick(); this.save(k); };
    const arrow = (d: number, t: string) => h('span.arrow', { onclick: (ev: Event) => { ev.stopPropagation(); go(d); } }, t), e = this.row(label, about, h('span.pick', {}, arrow(-1, '◂'), val, arrow(1, '▸')), 'spinbutton'), show = () => { val.textContent = list[at()][1]; e.setAttribute('aria-valuetext', list[at()][1]); };
    e.onclick = () => go(1); e.step = (d) => go(d); this.shown.push(show); show(); return e;
  }
  range(k: Num, min: number, max: number, step: number, f: (v: number) => string, label: string, about = '') {
    const s = this.s, fill = h('i'), out = h('b'), track = h('span.track', {}, fill), e = this.row(label, about, h('span.range', {}, track, out), 'slider');
    const show = () => { const v = s[k] as number; fill.style.width = `${((v - min) / (max - min)) * 100}%`; out.textContent = f(v); e.setAttribute('aria-valuetext', f(v)); }, set = (v: number) => { v = Math.min(max, Math.max(min, Math.round(v / step) * step)); v = +v.toFixed(3); if (v === s[k]) return; (s as any)[k] = v; show(); this.save(k); };
    const from = (ev: PointerEvent) => { const r = track.getBoundingClientRect(); set(min + ((ev.clientX - r.left) / r.width) * (max - min)); };
    track.onpointerdown = (ev) => { track.setPointerCapture(ev.pointerId); from(ev); }; track.onpointermove = (ev) => { if (ev.buttons & 1) from(ev); }; track.onpointerup = () => this.tick();
    e.step = (d) => { set((s[k] as number) + d * step); this.tick(); }; this.shown.push(show); show(); return e;
  }
}

export type Tab = 'game' | 'picture' | 'sound' | 'reading' | 'controls';
export const TABS: [Tab, string][] = [['game', 'Game'], ['picture', 'Picture'], ['sound', 'Sound'], ['reading', 'Reading and comfort'], ['controls', 'Controls']];

/** Everything except the key table. */
export function optionRows(tab: Tab, f: Form, s: Settings, save: (k: keyof Settings) => void): El[] {
  const mps = (v: number) => v + ' m/s', times = (v: number) => v.toFixed(2);
  switch (tab) {
    case 'game': return [
      f.pick('diff', DIFFS.map((d, i) => [i, d.name]), 'Difficulty', 'How smart, strong and tough the machines are. The amount of ammunition is the same everywhere.'),
      f.pick('aim', [['off', 'Off'], ['pad', 'With a gamepad'], ['all', 'Always']], 'Aiming help', 'The view turns a little slower near a machine and leans towards it while you steer or shoot.'),
      f.range('speed', 10, 40, 1, mps, 'Flight speed', 'The machines adapt their own speed to yours.'), f.range('boost', 20, 80, 1, mps, 'Boost speed'),
      f.toggle('level', 'Level the ship by itself', 'Slowly turns the floor back to the bottom of the picture.'),
      f.toggle('third', 'Outside view', 'Looks over the shoulder of the ship instead of out of the cockpit.'),
      f.toggle('help', 'Show the list of controls', 'The key list on the right side while you fly.'),
      f.toggle('boostToggle', 'Boost: press once', 'Press once to switch the boost on, again to switch it off. It also stops when the ship stops.'), f.toggle('fireToggle', 'Fire: press once', 'Press once to keep firing, again to stop.'),
    ];
    case 'picture': return [
      f.pick('quality', [['auto', 'Automatic'], ['full', 'Always high'], ['fast', 'Always low']], 'Graphics quality', 'Automatic takes back light effects first and resolution last when a frame takes too long.'),
      f.pick('target', [[0, 'Automatic'], [60, '60 fps'], [90, '90 fps'], [120, '120 fps'], [240, 'Monitor maximum']], 'Target frame rate'),
      f.range('fov', 70, 120, 1, (v) => v + '°', 'Field of view', 'Wider shows more and feels faster.'),
      f.toggle('fullscreen', 'Play in full screen'), f.toggle('fps', 'Show the frame rate'),
      f.pick('api', [['auto', 'WebGPU'], ['webgl2', 'WebGL 2']], 'Graphics interface', 'Only change this if the picture is broken. Reload the page afterwards.'),
    ];
    case 'sound': return [f.range('volume', 0, 1, 0.05, pc, 'Everything'), f.range('music', 0, 1, 0.05, pc, 'Music'), f.range('voice', 0, 1, 0.05, pc, 'Voices'), f.range('effects', 0, 1, 0.05, pc, 'Ships, machines and rooms'),
      f.toggle('mono', 'The same sound in both ears', 'For a single earphone, or if you hear better on one side. Switch on Describe sounds as well, it names the direction.'), f.toggle('captions', 'Describe sounds', 'Writes down important sounds and where they come from, for example a whistle behind you.')];
    case 'reading': return [
      f.range('text', 0.85, 1.6, 0.05, pc, 'Text size', 'Menus, goals, key list. Subtitles have their own size.'),
      f.toggle('subs', 'Subtitles'), f.range('subSize', 0.8, 2, 0.1, pc, 'Subtitle size'), f.range('subBack', 0, 1, 0.05, pc, 'Subtitle background', 'How dark the box behind the subtitles is.'), f.toggle('faces', 'Portraits', 'Shows who is speaking next to the subtitles.'),
      f.pick('colors', [['normal', 'Standard'], ['contrast', 'High contrast']], 'Puzzle colors', 'High contrast keeps gold, aqua and coral apart by brightness too. For red-green and blue-yellow color blindness.'),
      f.toggle('shapes', 'Shapes on puzzle colors', 'Puts a sign on everything that is told apart by its color: circle, square, triangle.'),
      f.toggle('calm', 'Less flashing', 'Softer explosions and muzzle flashes, no red flash when you are hit, no flickering lamps.'),
      f.toggle('shake', 'Camera shake'), f.toggle('sway', 'Cockpit sway', 'The cockpit moves a little when the ship speeds up or turns.'),
    ];
    case 'controls': return [
      f.range('sens', 0.1, 4, 0.05, times, 'Mouse speed, sideways'), f.range('sensY', 0.1, 4, 0.05, times, 'Mouse speed, up and down'),
      f.toggle('invertX', 'Invert mouse, sideways'), f.toggle('invert', 'Invert mouse, up and down'),
      f.pick('mouseRoll', [[false, 'Turns the ship'], [true, 'Rolls the ship']], 'Moving the mouse sideways'),
      f.range('padSens', 0.2, 2, 0.05, times, 'Stick turning speed'), f.range('dead', 0, 0.4, 0.01, pc, 'Stick dead zone', 'Raise this if the ship turns while you are not touching the stick.'),
      f.toggle('invertPad', 'Invert stick, up and down'), f.range('rumble', 0, 1, 0.1, pc, 'Vibration'),
    ];
  }
}
