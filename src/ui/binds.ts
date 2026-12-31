/** Everything a key, a mouse button or a gamepad can do. The first two slots are for keys and mouse, the third for a gamepad or joystick. */
export type Hold = 'fwd' | 'back' | 'left' | 'right' | 'up' | 'down' | 'rollL' | 'rollR' | 'turnL' | 'turnR' | 'lookUp' | 'lookDown' | 'boost' | 'fire' | 'fire2';
export type Action = 'gun1' | 'gun2' | 'cycle' | 'view' | 'lamp' | 'flare' | 'crumbs' | 'help' | 'pause' | 'fps';
export type Fn = Hold | Action;
export type Binds = Record<Fn, string[]>;

export const GROUPS: [string, [Fn, string][]][] = [
  ['Flying', [['fwd', 'Forward'], ['back', 'Backward'], ['left', 'Slide left'], ['right', 'Slide right'], ['up', 'Up'], ['down', 'Down'], ['rollL', 'Roll left'], ['rollR', 'Roll right'], ['boost', 'Boost']]],
  ['Looking around without the mouse', [['turnL', 'Turn left'], ['turnR', 'Turn right'], ['lookUp', 'Look up'], ['lookDown', 'Look down']]],
  ['Weapons', [['fire', 'Fire'], ['fire2', 'Hound missile'], ['gun1', 'Cutter'], ['gun2', 'Gauss gun'], ['cycle', 'Switch weapon'], ['flare', 'Flare']]],
  ['Everything else', [['lamp', 'Lamp'], ['view', 'Cockpit or outside view'], ['crumbs', 'Show me the way'], ['pause', 'Pause'], ['help', 'List of controls'], ['fps', 'Frame rate']]],
];

/** P:B7 is button 7 and P:A1- the negative side of axis 1 on a normal gamepad. Other devices have their own name in front. */
export const defaultBinds = (): Binds => ({
  fwd: ['KeyW', '', 'P:A1-'], back: ['KeyS', '', 'P:A1+'], left: ['KeyA', '', 'P:A0-'], right: ['KeyD', '', 'P:A0+'], up: ['Space', '', 'P:B0'], down: ['KeyC', '', 'P:B1'], rollL: ['KeyQ', '', 'P:B4'], rollR: ['KeyE', '', 'P:B5'],
  turnL: ['ArrowLeft', '', 'P:A2-'], turnR: ['ArrowRight', '', 'P:A2+'], lookUp: ['ArrowUp', '', 'P:A3-'], lookDown: ['ArrowDown', '', 'P:A3+'], boost: ['ShiftLeft', 'ShiftRight', 'P:B10'], fire: ['Mouse0', '', 'P:B7'], fire2: ['Mouse2', '', 'P:B6'],
  gun1: ['Digit1', 'Numpad1', ''], gun2: ['Digit2', 'Numpad2', ''], cycle: ['WheelUp', 'WheelDown', 'P:B2'], view: ['KeyV', '', 'P:B3'], lamp: ['KeyL', '', 'P:B12'], flare: ['KeyF', '', 'P:B13'], crumbs: ['KeyB', '', 'P:B14'], help: ['KeyH', '', 'P:B8'], pause: ['KeyP', '', 'P:B9'], fps: ['F3', '', ''],
});
const FNS = Object.keys(defaultBinds()) as Fn[];

/** Saved bindings may be older than the game or damaged: anything odd falls back to the default. */
export function readBinds(d: unknown): Binds {
  const out = defaultBinds(); if (!d || typeof d !== 'object') return out;
  for (const f of FNS) { const a = (d as any)[f]; if (Array.isArray(a) && a.length === 3 && a.every((x) => typeof x === 'string' && x.length < 60)) out[f] = a.slice(); }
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
const BTN = ['Button A', 'Button B', 'Button X', 'Button Y', 'Left bumper', 'Right bumper', 'Left trigger', 'Right trigger', 'Back', 'Start', 'Left stick press', 'Right stick press', 'D-pad up', 'D-pad down', 'D-pad left', 'D-pad right', 'Guide'];
const AXIS = ['Left stick left', 'Left stick right', 'Left stick up', 'Left stick down', 'Right stick left', 'Right stick right', 'Right stick up', 'Right stick down'];
export function label(code: string): string {
  if (!code) return ''; if (KEY[code]) return KEY[code];
  const p = /^(.*):([AB])(\d+)([+-]?)$/.exec(code);
  if (p) { const n = +p[3]; if (p[1] === 'P') return p[2] === 'B' ? BTN[n] ?? `Button ${n + 1}` : AXIS[n * 2 + (p[4] === '+' ? 1 : 0)] ?? `Axis ${n + 1} ${p[4]}`; return p[2] === 'B' ? `Joystick button ${n + 1}` : `Joystick axis ${n + 1} ${p[4]}`; }
  const l = layout?.get(code); if (l) return l.length === 1 ? l.toUpperCase() : l;
  return code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Numpad ').replace(/([a-z])([A-Z])/g, '$1 $2');
}
/** First input of a function, for texts such as "Press L for the lamp". */
export const keyFor = (b: Binds, fn: Fn) => label(b[fn].find((c) => c) ?? '') || 'an unassigned key';

/** The list next to the picture while playing. */
export function keylist(b: Binds): [string, string][] {
  const k = (...f: Fn[]) => f.map((x) => label(b[x][0] || b[x][1] || b[x][2]) || '?'), short = (a: string[]) => (a.every((x) => x.length < 3) ? a.join(' ') : a.join(' / '));
  const wheel = b.cycle[0].startsWith('Wheel') ? ['Wheel'] : k('cycle');
  return [['Mouse', 'Look'], [short(k('fwd', 'left', 'back', 'right')), 'Fly'], [k('up', 'down').join(' / '), 'Up / down'], [k('rollL', 'rollR').join(' / '), 'Roll'], k('boost').concat('Boost') as [string, string], k('fire').concat('Fire') as [string, string], k('fire2').concat('Hound missile') as [string, string], [[...k('gun1', 'gun2'), ...wheel].join(' / '), 'Cutter / Gauss gun'], ...(['view', 'lamp', 'flare', 'crumbs'] as Fn[]).map((f) => [k(f)[0], nameOf(f)] as [string, string]), [k('help')[0], 'Hide this list'], ['Esc', 'Pause']];
}
