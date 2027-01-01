/** Everything a key, a mouse button or a gamepad can do. The first two slots are for keys and mouse, the third for a gamepad or joystick. */
export type Hold = 'fwd' | 'back' | 'left' | 'right' | 'up' | 'down' | 'rollL' | 'rollR' | 'turnL' | 'turnR' | 'lookUp' | 'lookDown' | 'boost' | 'fire' | 'fire2';
export type Action = 'gun1' | 'gun2' | 'cycle' | 'kite' | 'tow' | 'view' | 'lamp' | 'flare' | 'crumbs' | 'map' | 'log' | 'help' | 'pause' | 'fps';
export type Fn = Hold | Action;
export type Binds = Record<Fn, string[]>;

export const GROUPS: [string, [Fn, string][]][] = [
  ['Flying', [['fwd', 'Forward'], ['back', 'Backward'], ['left', 'Slide left'], ['right', 'Slide right'], ['up', 'Up'], ['down', 'Down'], ['rollL', 'Roll left'], ['rollR', 'Roll right'], ['boost', 'Boost']]],
  ['Looking around without the mouse', [['turnL', 'Turn left'], ['turnR', 'Turn right'], ['lookUp', 'Look up'], ['lookDown', 'Look down']]],
  ['Weapons', [['fire', 'Fire'], ['fire2', 'Hound missile'], ['gun1', 'Cutter'], ['gun2', 'Gauss gun'], ['cycle', 'Switch weapon'], ['kite', 'Kite, the missile you steer'], ['tow', 'Tow line'], ['flare', 'Flare']]],
  ['Everything else', [['lamp', 'Lamp'], ['view', 'Cockpit or outside view'], ['crumbs', 'Show me the way'], ['map', 'Map'], ['log', 'What was said'], ['pause', 'Pause'], ['help', 'List of controls'], ['fps', 'Frame rate']]],
];

/** P:B7 is button 7 and P:A1- the negative side of axis 1 on a normal gamepad. Other devices have their own name in front. */
export const defaultBinds = (): Binds => ({
  fwd: ['KeyW', '', 'P:A1-'], back: ['KeyS', '', 'P:A1+'], left: ['KeyA', '', 'P:A0-'], right: ['KeyD', '', 'P:A0+'], up: ['Space', '', 'P:B0'], down: ['KeyC', '', 'P:B1'], rollL: ['KeyQ', '', 'P:B4'], rollR: ['KeyE', '', 'P:B5'],
  turnL: ['ArrowLeft', '', 'P:A2-'], turnR: ['ArrowRight', '', 'P:A2+'], lookUp: ['ArrowUp', '', 'P:A3-'], lookDown: ['ArrowDown', '', 'P:A3+'], boost: ['ShiftLeft', 'ShiftRight', 'P:B10'], fire: ['Mouse0', '', 'P:B7'], fire2: ['Mouse2', '', 'P:B6'],
  gun1: ['Digit1', 'Numpad1', ''], gun2: ['Digit2', 'Numpad2', ''], cycle: ['WheelUp', 'WheelDown', 'P:B2'], view: ['KeyV', '', 'P:B3'], lamp: ['KeyL', '', 'P:B12'], flare: ['KeyF', '', 'P:B13'], crumbs: ['KeyB', '', 'P:B14'], kite: ['KeyG', '', 'P:B15'], tow: ['KeyT', '', 'P:B11'], map: ['Tab', 'KeyM', 'P:B8'], log: ['KeyJ', '', ''], help: ['KeyH', '', ''], pause: ['KeyP', '', 'P:B9'], fps: ['F3', '', ''],
});
const FNS = Object.keys(defaultBinds()) as Fn[];

/** Saved bindings may be older than the game or damaged: anything odd falls back to the default. */
export function readBinds(d: unknown, version = 3): Binds {
  const out = defaultBinds(); if (!d || typeof d !== 'object') return out; const known = new Set<Fn>();
  for (const f of FNS) { const a = (d as any)[f]; if (Array.isArray(a) && a.length === 3 && a.every((x) => typeof x === 'string' && x.length < 60)) { out[f] = a.slice(); known.add(f); } }
  if (version < 3 && out.help[2] === 'P:B8') out.help[2] = ''; // the map has this button now
  // functions that are new since then must not take a key the player has already given to something else
  const used = new Set([...known].flatMap((f) => out[f]).filter(Boolean)); if (known.size) for (const f of FNS) if (!known.has(f)) out[f] = out[f].map((c) => (used.has(c) ? '' : c));
  return out;
}

/** Puts an input on a function and takes it away from every other one. Returns the function that lost it. */
export function bind(b: Binds, fn: Fn, slot: number, code: string): Fn | null {
  let lost: Fn | null = null;
  if (code) for (const f of FNS) b[f].forEach((c, i) => { if (c === code && !(f === fn && i === slot)) { b[f][i] = ''; if (f !== fn) lost = f; } });
  b[fn][slot] = code; return lost;
}
export const nameOf = (fn: Fn) => GROUPS.flatMap((g) => g[1]).find((x) => x[0] === fn)![1];

/* ---------------------------------------------------------------- names on screen */
let layout: { get(k: string): string | undefined } | null = null;
/** The browser knows what is printed on the keys, for example on a German keyboard. */
export async function readLayout() { try { layout = await (navigator as any).keyboard.getLayoutMap(); } catch { /* names of a US keyboard then */ } }
const KEY: Record<string, string> = { Space: 'Space', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Left Alt', AltRight: 'Right Alt', ArrowUp: 'Up arrow', ArrowDown: 'Down arrow', ArrowLeft: 'Left arrow', ArrowRight: 'Right arrow', Enter: 'Enter', Tab: 'Tab', CapsLock: 'Caps Lock', Backspace: 'Backspace', Escape: 'Esc', PageUp: 'Page up', PageDown: 'Page down',
  Mouse0: 'Left mouse', Mouse1: 'Middle mouse', Mouse2: 'Right mouse', Mouse3: 'Mouse back', Mouse4: 'Mouse forward', WheelUp: 'Wheel up', WheelDown: 'Wheel down' };
const BTN = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'Back', 'Start', 'Left stick press', 'Right stick press', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Guide'];
const BTN_PS = ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'PS button'];
const AXIS = ['Left stick left', 'Left stick right', 'Left stick up', 'Left stick down', 'Right stick left', 'Right stick right', 'Right stick up', 'Right stick down'];
let sony = false;
/** The buttons of a PlayStation gamepad have other names. Returns true when the names changed. */
export function padFamily(id: string): boolean { const s = /054c|dualsense|dualshock|playstation|wireless controller/i.test(id) && !/xbox|xinput/i.test(id), changed = s !== sony; sony = s; return changed; }
export function label(code: string): string {
  if (!code) return ''; if (KEY[code]) return KEY[code];
  const p = /^(.*):([AB])(\d+)([+-]?)$/.exec(code);
  if (p) { const n = +p[3]; if (p[1] === 'P') return p[2] === 'B' ? (sony ? BTN_PS : BTN)[n] ?? `Button ${n + 1}` : AXIS[n * 2 + (p[4] === '+' ? 1 : 0)] ?? `Axis ${n + 1} ${p[4]}`; return p[2] === 'B' ? `Joystick button ${n + 1}` : `Joystick axis ${n + 1} ${p[4]}`; }
  const l = layout?.get(code); if (l) return l.length === 1 ? l.toUpperCase() : l;
  return code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Numpad ').replace(/([a-z])([A-Z])/g, '$1 $2');
}
/** Input of a function, for texts such as "Press L for the lamp". Names the gamepad button while a gamepad is in use. */
export const keyFor = (b: Binds, fn: Fn, pad = false) => label((pad && b[fn][2]) || b[fn].find((c) => c) || '') || 'an unassigned key';

/** What is steered at the moment instead of the ship: a Kite that explodes, a Kite inside pipes, or Juno on foot. */
export type Steered = 'kite' | 'pipe' | 'walk';
export interface ListOptions { pad?: boolean; /** functions the ship or the chapter does not have */ hide?: Fn[]; steer?: Steered | null; /** the third gun has been found */ magnum?: boolean }
/** The list next to the picture while playing. */
export function keylist(b: Binds, o: ListOptions = {}): [string, string][] {
  const pad = !!o.pad, code = (f: Fn) => (pad ? b[f][2] || b[f][0] || b[f][1] : b[f][0] || b[f][1] || b[f][2]), one = (f: Fn) => label(code(f)) || '?', k = (...f: Fn[]) => f.map(one);
  const short = (a: string[]) => (a.every((x) => x.length < 3) ? a.join(' ') : a.join(' / ')), has = (f: Fn) => !o.hide?.includes(f);
  /** four directions on one stick have one name */
  const stick = (...f: Fn[]) => { const m = f.map((x) => /^P:A(\d)[+-]$/.exec(code(x))), n = m.map((x) => (x ? x[1] : '?')); return n.every((x) => x === '0' || x === '1') ? 'Left stick' : n.every((x) => x === '2' || x === '3') ? 'Right stick' : null; };
  const look = pad ? stick('turnL', 'turnR', 'lookUp', 'lookDown') ?? k('turnL', 'turnR').join(' / ') : 'Mouse', fly = (pad && stick('fwd', 'left', 'back', 'right')) || short(k('fwd', 'left', 'back', 'right')), pause: [string, string] = [pad ? one('pause') : 'Esc', 'Pause'];
  if (o.steer === 'walk') return [[look, 'Look'], [fly, 'Walk'], pause];
  if (o.steer) return [[look, 'Steer'], [k('fwd', 'back').join(' / '), 'Faster / slower'], ...(o.steer === 'kite' ? [[one('fire'), 'Blow it up'] as [string, string]] : []), [one('tow'), 'Let go of it'], pause];
  const wheel = !pad && b.cycle[0].startsWith('Wheel') ? ['Wheel'] : k('cycle');
  const out: [string, string][] = [
    [look, 'Look'], [fly, 'Fly'],
    [k('up', 'down').join(' / '), 'Up / down'], [k('rollL', 'rollR').join(' / '), 'Roll'], [one('boost'), 'Boost'], [one('fire'), 'Fire'],
  ];
  if (has('fire2')) out.push([one('fire2'), 'Hound missile']);
  if (has('gun2')) out.push([(pad && b.cycle[2] ? k('cycle') : [...k('gun1', 'gun2'), ...wheel]).join(' / '), o.magnum ? 'Cutter / Gauss / Magnum' : 'Cutter / Gauss gun']);
  if (has('kite')) out.push([one('kite'), 'Kite']); if (has('tow')) out.push([one('tow'), 'Tow line']);
  for (const f of ['view', 'lamp', 'flare', 'crumbs', 'map'] as Fn[]) if (has(f)) out.push([one(f), f === 'view' ? 'Cockpit / outside' : nameOf(f)]);
  if (!pad || b.help[2]) out.push([one('help'), 'Hide this list']); out.push(pause);
  return out;
}
