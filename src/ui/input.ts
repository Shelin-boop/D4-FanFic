import { Input, noInput } from '../sim/world';
import type { Settings } from './settings';
import type { Action, Fn, Hold } from './binds';

export type { Action } from './binds';
const ACTIONS: Action[] = ['gun1', 'gun2', 'cycle', 'view', 'lamp', 'flare', 'crumbs', 'help', 'pause', 'fps'];
/** Which kind of input a slot on the controls page waits for. */
export type Kind = 'key' | 'pad';

/** Keyboard, mouse, gamepads and joysticks. Keys go by position, so every keyboard layout works the same. */
export class Controls {
  mx = 0; my = 0; locked = false; active = false; /** true while the computer flies: only the view key works then */ watching = false;
  onAction: (a: Action) => void = () => {}; onLost: () => void = () => {};
  private down = new Set<string>(); private taps = new Set<string>(); private pads = new Map<string, number>(); private since = 0; private settle = 0;
  private grab: { kind: Kind; done: (code: string | null) => void; rest: Map<string, number>; timer: number } | null = null;

  constructor(private el: HTMLElement, private s: Settings) {
    addEventListener('keydown', (e) => {
      if (this.grab) { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; const g = this.grab; if (e.code === 'Escape') this.finish(null); else if (e.code === 'Delete' || e.code === 'Backspace') this.finish(''); else if (g.kind === 'key' && e.code && !e.metaKey) this.finish(e.code); return; }
      if (!this.active) { if (e.code === 'Escape') this.onAction('pause'); else if (this.watching && !e.repeat && this.has('view', e.code)) this.onAction('view'); return; }
      if (e.metaKey || ['F5', 'F11', 'F12'].includes(e.code)) return; e.preventDefault(); if (e.repeat) return;
      if (e.code === 'Escape') this.onAction('pause'); else this.press(e.code);
    }, true);
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.clear());
    addEventListener('mousemove', (e) => {
      // right after locking or going fullscreen some browsers report the jump of the hidden pointer as movement
      const t = performance.now() - this.since, max = t < 90 || performance.now() < this.settle ? 0 : t < 2500 ? 110 : 900; if (this.locked && this.active && Math.abs(e.movementX) < max && Math.abs(e.movementY) < max) { this.mx += e.movementX; this.my += e.movementY; }
    });
    addEventListener('mousedown', (e) => {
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
  private press(code: string) { this.down.add(code); this.taps.add(code); for (const a of ACTIONS) if (this.has(a, code)) { this.onAction(a); return; } }

  /* ------------------------------------------------ choosing a new key */
  /** Waits for the next key, mouse button or gamepad input. null: cancelled, '': remove the binding. */
  listen(kind: Kind, done: (code: string | null) => void) {
    this.finish(null); this.readPads(); const rest = new Map(this.raw);
    const timer = window.setInterval(() => { // sticks and pedals may rest anywhere: only a clear movement counts
      this.readPads(); if (kind !== 'pad') return; for (const [k, v] of this.raw) { const d = v - (rest.get(k) ?? 0); if (Math.abs(d) > 0.55) { this.finish(k.includes(':A') ? k + (d > 0 ? '+' : '-') : k); return; } }
    }, 30);
    this.grab = { kind, done, rest, timer };
  }
  private finish(code: string | null) { const g = this.grab; if (!g) return; clearInterval(g.timer); this.grab = null; g.done(code); }
  /** The click that chose a mouse button must not press the button under the pointer. */
  private swallow() { const stop = (e: Event) => { e.preventDefault(); e.stopPropagation(); }, n = ['click', 'auxclick'] as const; for (const t of n) addEventListener(t, stop, { capture: true, once: true }); setTimeout(() => { for (const t of n) removeEventListener(t, stop, { capture: true }); }, 400); }

  /** Call before asking for fullscreen: ignores the mouse until the browser reports the change, or for 4 s at most. */
  hush(on: boolean) { this.settle = on ? Infinity : 0; if (on) setTimeout(() => { this.settle = 0; }, 4000); }
  clear() { this.down.clear(); this.taps.clear(); this.mx = this.my = 0; }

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
    for (const g of navigator.getGamepads?.() ?? []) { if (!g?.connected) continue; const n = g.mapping === 'standard' ? 'P' : g.id.replace(/[^\w]/g, '').slice(0, 24) || 'J'; g.buttons.forEach((b, i) => { const k = `${n}:B${i}`; this.raw.set(k, Math.max(this.raw.get(k) ?? 0, b.value || (b.pressed ? 1 : 0))); }); g.axes.forEach((v, i) => { const k = `${n}:A${i}`; if (Math.abs(v) >= Math.abs(this.raw.get(k) ?? 0)) this.raw.set(k, v); }); }
  }
  private pollPads() {
    const old = this.pads, now = new Map<string, number>(), dz = this.s.dead; this.readPads();
    for (const [k, v] of this.raw) { if (k.includes(':B')) now.set(k, v); else for (const side of [1, -1]) { const a = v * side; now.set(k + (side > 0 ? '+' : '-'), a <= dz ? 0 : Math.pow(Math.min(1, (a - dz) / (1 - dz)), 1.6)); } }
    for (const [k, v] of now) if (v > 0.5 && (old.get(k) ?? 0) <= 0.5) for (const a of ACTIONS) if (this.has(a, k) && (this.active || a === 'pause')) this.onAction(a);
    this.pads = now;
  }

  private keys(fn: Hold) { return this.s.binds[fn].some((c) => c && (this.down.has(c) || this.taps.has(c))) ? 1 : 0; }
  private pad(fn: Hold) { let v = 0; for (const c of this.s.binds[fn]) if (c) v = Math.max(v, this.pads.get(c) ?? 0); return v; }

  /** Reads everything once per frame. Returns the ship input; mouse movement comes as angles. */
  poll(i: Input): { yaw: number; pitch: number; roll: number } {
    const n = noInput(), S = this.s; this.pollPads();
    const v = (f: Hold) => Math.max(this.keys(f), this.pad(f)), flip = S.invertPad ? -1 : 1;
    n.fwd = v('fwd') - v('back'); n.side = v('right') - v('left'); n.lift = v('up') - v('down'); n.roll = v('rollR') - v('rollL');
    n.yaw = this.keys('turnR') - this.keys('turnL') + (this.pad('turnR') - this.pad('turnL')) * S.padSens; n.pitch = this.keys('lookDown') - this.keys('lookUp') + (this.pad('lookDown') - this.pad('lookUp')) * S.padSens * flip;
    n.boost = v('boost') > 0.3; n.fire = v('fire') > 0.3; n.fire2 = v('fire2') > 0.3; this.taps.clear(); // even a click shorter than a frame counts
    const x = this.mx * 0.0021 * S.sens * (S.invertX ? -1 : 1), y = this.my * 0.0021 * S.sensY * (S.invert ? -1 : 1); this.mx = this.my = 0;
    Object.assign(i, n); return S.mouseRoll ? { yaw: 0, pitch: y, roll: x } : { yaw: x, pitch: y, roll: 0 };
  }
}
