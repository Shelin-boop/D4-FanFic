import { Input, noInput } from '../sim/world';
import type { Settings } from './settings';
import type { Ev } from '../sim/events';
import type { V3 } from '../core/math';
import { padFamily, type Action, type Fn, type Hold } from './binds';

export type { Action } from './binds';
const ACTIONS: Action[] = ['gun1', 'gun2', 'cycle', 'kite', 'tow', 'view', 'lamp', 'flare', 'crumbs', 'map', 'log', 'help', 'pause', 'fps'];
const nowMs = () => performance.now();
/** Which kind of input a slot on the controls page waits for. */
export type Kind = 'key' | 'pad';
/** What a gamepad says while a menu is open. */
export type MenuKey = 'up' | 'down' | 'left' | 'right' | 'ok' | 'back' | 'prev' | 'next';
export type Device = 'mouse' | 'pad';

/** Keyboard, mouse, gamepads and joysticks. Keys go by position, so every keyboard layout works the same. */
export class Controls {
  mx = 0; my = 0; locked = false; active = false; /** true while the computer flies: only the view key works then */ watching = false; /** map or list of lines, opened in flight: the same key closes it */ peek: Action | null = null;
  onAction: (a: Action) => void = () => {}; onLost: () => void = () => {};
  /** Gamepad in menus: directions and buttons, and the right stick with the triggers for scrolling and turning the map. */
  onMenu: (k: MenuKey) => void = () => {}; onStick: (x: number, y: number, zoom: number, dt: number) => void = () => {};
  /** What the player used last. Decides which names the texts and the key list show. */
  device: Device = 'mouse'; onDevice: (d: Device) => void = () => {};
  private use(d: Device) { if (this.device !== d) { this.device = d; this.onDevice(d); } }
  private down = new Set<string>(); private taps = new Set<string>(); private pads = new Map<string, number>(); private since = 0; private settle = 0;
  private grab: { kind: Kind; done: (code: string | null) => void; rest: Map<string, number>; timer: number } | null = null;

  constructor(private el: HTMLElement, private s: Settings) {
    addEventListener('keydown', (e) => {
      if (e.isTrusted || !this.active) this.use('mouse');
      if (this.grab) { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; const g = this.grab; if (e.code === 'Escape') this.finish(null); else if (e.code === 'Delete' || e.code === 'Backspace') this.finish(''); else if (g.kind === 'key' && e.code && !e.metaKey) this.finish(e.code); return; }
      if (!this.active) { if (e.code === 'Escape') this.onAction('pause'); else if (this.peek && this.has(this.peek, e.code)) { e.preventDefault(); if (!e.repeat) this.onAction(this.peek); } else if (this.watching && !e.repeat && this.has('view', e.code)) this.onAction('view'); return; }
      if (e.metaKey || ['F5', 'F11', 'F12'].includes(e.code)) return; e.preventDefault(); if (e.repeat) return;
      if (e.code === 'Escape') this.onAction('pause'); else this.press(e.code);
    }, true);
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.clear());
    addEventListener('mousemove', (e) => {
      // right after locking or going fullscreen some browsers report the jump of the hidden pointer as movement
      const t = performance.now() - this.since, max = t < 90 || performance.now() < this.settle ? 0 : t < 2500 ? 110 : 900; if (this.locked && this.active && Math.abs(e.movementX) < max && Math.abs(e.movementY) < max) { this.mx += e.movementX; this.my += e.movementY; if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) this.use('mouse'); }
    });
    addEventListener('mousedown', (e) => {
      this.use('mouse');
      if (this.grab) { e.preventDefault(); e.stopPropagation(); if (this.grab.kind === 'key') { this.swallow(); this.finish('Mouse' + e.button); } else this.finish(null); return; }
      if (!this.active) return; if (e.button > 2) e.preventDefault(); if (!this.locked) { void this.lock(); return; } this.press('Mouse' + e.button);
    }, true);
    addEventListener('mouseup', (e) => { if (e.button > 2) e.preventDefault(); this.down.delete('Mouse' + e.button); });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => {
      const c = e.deltaY > 0 ? 'WheelDown' : 'WheelUp'; if (!e.deltaY) return;
      if (this.grab) { e.preventDefault(); if (this.grab.kind === 'key') this.finish(c); } else if (this.active) { this.press(c); this.down.delete(c); }
    }, { passive: false });
    // Ctrl + W closes the tab in a window: ask first, but only when Ctrl is a flight key
    addEventListener('beforeunload', (e) => { if (this.active && Object.values(this.s.binds).some((b) => b.some((c) => c.startsWith('Control')))) e.preventDefault(); });
    document.addEventListener('fullscreenchange', () => { this.settle = 0; this.since = performance.now(); this.mx = this.my = 0; });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === this.el; this.mx = this.my = 0; this.since = performance.now(); if (was && !this.locked) { this.clear(); if (this.active) this.onLost(); } });
  }

  private has(fn: Fn, code: string) { return this.s.binds[fn].includes(code); }
  /** the wheel was turned up: switches to the weapon before */ back = false;
  private press(code: string) { this.back = code === 'WheelUp'; this.down.add(code); this.taps.add(code); for (const a of ACTIONS) if (this.has(a, code)) { this.onAction(a); return; } }

  /* ------------------------------------------------ choosing a new key */
  /** Waits for the next key, mouse button or gamepad input. null: cancelled, '': remove the binding. */
  listen(kind: Kind, done: (code: string | null) => void) {
    this.finish(null); this.readPads(); const rest = new Map(this.raw);
    const timer = window.setInterval(() => { // sticks and pedals may rest anywhere: only a clear movement counts
      this.readPads(); for (const [k, v] of this.raw) {
        const d = v - (rest.get(k) ?? 0); if (k.includes(':B') && d < 0) rest.set(k, v); // letting go of the button that opened the field is no choice
        if (kind !== 'pad') { if (k.endsWith(':B1') && d > 0.55) { this.finish(null); return; } continue; }
        if (Math.abs(d) > 0.55 && (d > 0 || k.includes(':A'))) { this.finish(k.includes(':A') ? k + (d > 0 ? '+' : '-') : k); return; } }
    }, 30);
    this.grab = { kind, done, rest, timer };
  }
  private finish(code: string | null) { const g = this.grab; if (!g) return; clearInterval(g.timer); this.grab = null; g.done(code); }
  /** The click that chose a mouse button must not press the button under the pointer. */
  private swallow() { const stop = (e: Event) => { e.preventDefault(); e.stopPropagation(); }, n = ['click', 'auxclick'] as const; for (const t of n) addEventListener(t, stop, { capture: true, once: true }); setTimeout(() => { for (const t of n) removeEventListener(t, stop, { capture: true }); }, 400); }

  /** Call before asking for fullscreen: ignores the mouse until the browser reports the change, or for 4 s at most. */
  hush(on: boolean) { this.settle = on ? Infinity : 0; if (on) setTimeout(() => { this.settle = 0; }, 4000); }
  clear() { this.down.clear(); this.taps.clear(); this.mx = this.my = 0; this.latchB = this.latchF = this.wasB = this.wasF = false; for (const [k, v] of this.pads) if (v > 0.3) this.held.add(k); }
  /** gamepad inputs that were already pressed when the game took over, for example the button that chose "Play" */
  private held = new Set<string>(); private latchB = false; private latchF = false; private wasB = false; private wasF = false;

  /** Raw mouse movement without the acceleration of the operating system, where the browser offers it. */
  async lock() {
    if (this.locked) return true;
    try { await (this.el as any).requestPointerLock({ unadjustedMovement: true }); return true; } catch (e: any) {
      if (e?.name !== 'NotSupportedError') return false;
      try { await (this.el as any).requestPointerLock(); return true; } catch { return false; }
    }
  }
  unlock() { this.active = false; this.clear(); if (document.pointerLockElement) document.exitPointerLock(); }

  /* ------------------------------------------------ gamepads and joysticks */
  private raw = new Map<string, number>();
  private readPads() {
    this.raw.clear();
    for (const g of navigator.getGamepads?.() ?? []) { if (!g?.connected) continue; if (g.mapping === 'standard' && g.id !== this.padId) { this.padId = g.id; if (padFamily(g.id)) this.onDevice(this.device); } const n = g.mapping === 'standard' ? 'P' : g.id.replace(/[^\w]/g, '').slice(0, 24) || 'J'; g.buttons.forEach((b, i) => { const k = `${n}:B${i}`; this.raw.set(k, Math.max(this.raw.get(k) ?? 0, b.value || (b.pressed ? 1 : 0))); }); g.axes.forEach((v, i) => { const k = `${n}:A${i}`; if (Math.abs(v) >= Math.abs(this.raw.get(k) ?? 0)) this.raw.set(k, v); }); }
  }
  private pollPads() {
    const old = this.pads, now = new Map<string, number>(), dz = this.s.dead; this.readPads();
    for (const [k, v] of this.raw) { if (k.includes(':B')) now.set(k, v); else for (const side of [1, -1]) { const a = v * side; now.set(k + (side > 0 ? '+' : '-'), a <= dz ? 0 : Math.pow(Math.min(1, (a - dz) / (1 - dz)), 1.6)); } }
    for (const [k, v] of now) {
      const was = old.get(k) ?? 0; if (v > 0.5 && was <= 0.5) { this.back = false; this.use('pad'); if (this.active || !this.grab) for (const a of ACTIONS) if (this.has(a, k) && (this.active || a === 'pause' || a === this.peek)) this.onAction(a); } else if (v > 0.2 && k.includes(':A') && was <= 0.2 && was > 0) this.use('pad');
      if (v <= 0.3) this.held.delete(k);
    }
    this.pads = now;
  }
  private menuAt = 0; private menuDir: MenuKey | '' = ''; private menuOld = new Set<MenuKey>(); private menuT = 0; private rested = false;
  /** The gamepad while a menu is open. Directions repeat while they are held. */
  menu() {
    this.pollPads(); if (this.grab) { this.menuDir = ''; this.menuOld = new Set(['ok', 'back', 'prev', 'next']); return; }
    const t = nowMs(), dt = Math.min(0.1, (t - this.menuT) / 1000); this.menuT = t; const on = new Set<MenuKey>(); let x = 0, y = 0, rx = 0, ry = 0, zoom = 0;
    for (const [k, v] of this.raw) {
      const m = /:([AB])(\d+)$/.exec(k); if (!m) continue; const n = +m[2], std = k.startsWith('P:');
      if (m[1] === 'B') { if (v < 0.5) { if (std && n === 6) zoom -= v; if (std && n === 7) zoom += v; continue; } if (n === 0) on.add('ok'); else if (n === 1) on.add('back'); else if (std) { const d = ({ 4: 'prev', 5: 'next', 12: 'up', 13: 'down', 14: 'left', 15: 'right' } as Record<number, MenuKey>)[n]; if (d) on.add(d); if (n === 6) zoom -= v; if (n === 7) zoom += v; } } else if (n === 0) x = v; else if (n === 1) y = v; else if (std && n === 2) rx = v; else if (std && n === 3) ry = v;
    }
    if (Math.max(Math.abs(x), Math.abs(y)) < 0.4) this.rested = true; else if (this.rested && Math.max(Math.abs(x), Math.abs(y)) > 0.55) on.add(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'right' : 'left') : y > 0 ? 'down' : 'up');
    const dir = (['up', 'down', 'left', 'right'] as MenuKey[]).find((d) => on.has(d)) ?? '';
    if (dir && dir !== this.menuDir) { this.menuAt = t + 380; this.onMenu(dir); } else if (dir && t > this.menuAt) { this.menuAt = t + 95; this.onMenu(dir); } this.menuDir = dir;
    for (const k of ['ok', 'back', 'prev', 'next'] as MenuKey[]) if (on.has(k) && !this.menuOld.has(k)) { this.menuOld = on; this.onMenu(k); return; }
    this.menuOld = on; const dead = (v: number) => (Math.abs(v) < 0.18 ? 0 : v); rx = dead(rx); ry = dead(ry); if (rx || ry || zoom) { this.use('pad'); this.onStick(rx, ry, zoom, dt); }
  }

  private padId = '';
  /** Vibration: heavy and light motor 0 to 1. The strongest wish of the moment wins. */
  buzz(heavy: number, light: number, ms: number) {
    const k = this.s.rumble; if (k <= 0 || this.device !== 'pad') return; const t = nowMs(), power = heavy + light * 0.6; if (t < this.buzzT && power < this.buzzP) return; this.buzzT = t + ms * 0.7; this.buzzP = power;
    for (const g of navigator.getGamepads?.() ?? []) (g as any)?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, startDelay: 0, strongMagnitude: Math.min(1, heavy * k), weakMagnitude: Math.min(1, light * k) })?.catch?.(() => { /* not every gamepad can do it */ });
  }
  private buzzT = 0; private buzzP = 0;
  /** What the hands feel of the things that happen around the ship. */
  feel(e: Ev, me: V3) {
    switch (e.t) {
      case 'pop': this.buzz(0.15 + e.power * 0.6, 0.35 + e.power * 0.3, 60 + e.power * 120); break;
      case 'fire': if (e.mine && e.kind !== 'cork') { if (e.kind === 'gauss') this.buzz(0.16, 0.4, 60); else if (e.kind === 'cutter') this.buzz(0, 0.14, 40); else if (e.kind !== 'flare') this.buzz(0.5, 0.4, 130); } break;
      case 'hurt': this.buzz(Math.min(1, 0.35 + e.dmg / 30), 0.6, 160 + Math.min(200, e.dmg * 8)); break;
      case 'boom': { const d = Math.max(0, 1 - e.p.dist(me) / (18 + e.size * 14)); if (d > 0.05) this.buzz(d * Math.min(1, 0.4 + e.size * 0.3), d * 0.5, 220 + e.size * 90); break; }
      case 'bump': this.buzz(Math.min(1, e.v * 0.02), 0.3, 90); break;
      case 'ring': this.buzz(0.4, 0.7, 180); break; case 'pickup': this.buzz(0, 0.35, 70); break; case 'dead': this.buzz(1, 1, 700); break;
    }
  }

  private keys(fn: Hold) { return this.s.binds[fn].some((c) => c && (this.down.has(c) || this.taps.has(c))) ? 1 : 0; }
  private pad(fn: Hold) { let v = 0; for (const c of this.s.binds[fn]) if (c && !this.held.has(c)) v = Math.max(v, this.pads.get(c) ?? 0); return v; }

  /** Reads everything once per frame. Returns the ship input; mouse movement comes as angles. */
  poll(i: Input): { yaw: number; pitch: number; roll: number } {
    const n = noInput(), S = this.s; this.pollPads();
    const v = (f: Hold) => Math.max(this.keys(f), this.pad(f)), flip = S.invertPad ? -1 : 1;
    n.fwd = v('fwd') - v('back'); n.side = v('right') - v('left'); n.lift = v('up') - v('down'); n.roll = v('rollR') - v('rollL');
    n.yaw = this.keys('turnR') - this.keys('turnL') + (this.pad('turnR') - this.pad('turnL')) * S.padSens; n.pitch = this.keys('lookDown') - this.keys('lookUp') + (this.pad('lookDown') - this.pad('lookUp')) * S.padSens * flip;
    const b = v('boost') > 0.3, f = v('fire') > 0.3; n.fire2 = v('fire2') > 0.3; this.taps.clear(); // even a click shorter than a frame counts
    if (b && !this.wasB) this.latchB = !this.latchB; if (f && !this.wasF) this.latchF = !this.latchF; this.wasB = b; this.wasF = f;
    if (Math.hypot(n.fwd, n.side, n.lift) < 0.1 && !b) this.latchB = false; // standing still ends a boost that was switched on
    n.boost = S.boostToggle ? this.latchB : b; n.fire = S.fireToggle ? this.latchF : f;
    const x = this.mx * 0.0021 * S.sens * (S.invertX ? -1 : 1), y = this.my * 0.0021 * S.sensY * (S.invert ? -1 : 1); this.mx = this.my = 0;
    Object.assign(i, n); return S.mouseRoll ? { yaw: 0, pitch: y, roll: x } : { yaw: x, pitch: y, roll: 0 };
  }
}
