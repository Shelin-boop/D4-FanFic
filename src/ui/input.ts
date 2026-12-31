import { Input, noInput } from '../sim/world';
import type { Settings } from './settings';

export type Action = 'gun1' | 'gun2' | 'cycle' | 'view' | 'lamp' | 'flare' | 'crumbs' | 'help' | 'pause' | 'fps';
const KEYS: Record<string, Action> = { Digit1: 'gun1', Numpad1: 'gun1', Digit2: 'gun2', Numpad2: 'gun2', KeyV: 'view', KeyL: 'lamp', KeyF: 'flare', KeyB: 'crumbs', KeyH: 'help', Escape: 'pause', KeyP: 'pause', F3: 'fps' };

/** Keyboard, mouse and gamepad. Keys go by position, so every keyboard layout works the same. */
export class Controls {
  down = new Set<string>(); mx = 0; my = 0; locked = false; pad = false; private b0 = false; private b2 = false; private tap0 = false; private tap2 = false; private prev: boolean[] = []; private since = 0;
  onAction: (a: Action) => void = () => {}; onLost: () => void = () => {}; active = false; private settle = 0;
  constructor(private el: HTMLElement, private s: Settings) {
    addEventListener('keydown', (e) => {
      if (!this.active) { if (e.code === 'Escape') this.onAction('pause'); return; }
      if (e.metaKey || e.altKey) return;
      if (['Space', 'Tab', 'F3', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Quote'].includes(e.code) || !e.ctrlKey) e.preventDefault();
      if (e.repeat) return; this.down.add(e.code); const a = KEYS[e.code]; if (a) this.onAction(a);
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('blur', () => this.clear());
    addEventListener('mousemove', (e) => { 
      // right after locking or going fullscreen some browsers report the jump of the hidden pointer as movement
      const t = performance.now() - this.since, max = t < 90 || performance.now() < this.settle ? 0 : t < 2500 ? 110 : 900; if (this.locked && this.active && Math.abs(e.movementX) < max && Math.abs(e.movementY) < max) { this.mx += e.movementX; this.my += e.movementY; }
    });
    addEventListener('mousedown', (e) => { if (!this.active) return; if (!this.locked) { void this.lock(); return; } if (e.button === 0) this.b0 = this.tap0 = true; if (e.button === 2) this.b2 = this.tap2 = true; });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.b0 = false; if (e.button === 2) this.b2 = false; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('wheel', (e) => { if (this.active && e.deltaY) this.onAction('cycle'); }, { passive: true });
    document.addEventListener('fullscreenchange', () => { this.settle = 0; this.since = performance.now(); this.mx = this.my = 0; });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === this.el; this.mx = this.my = 0; this.since = performance.now(); if (was && !this.locked) { this.clear(); if (this.active) this.onLost(); } });
  }
  /** Call before asking for fullscreen: ignores the mouse until the browser reports the change, or for 4 s at most. */
  hush(on: boolean) { this.settle = on ? Infinity : 0; if (on) setTimeout(() => { this.settle = 0; }, 4000); }
  clear() { this.down.clear(); this.b0 = this.b2 = this.tap0 = this.tap2 = false; this.mx = this.my = 0; }

  /** Raw mouse movement without the acceleration of the operating system, where the browser offers it. */
  async lock() {
    if (this.locked) return true;
    try { await (this.el as any).requestPointerLock({ unadjustedMovement: true }); return true; } catch (e: any) {
      if (e?.name !== 'NotSupportedError') return false;
      try { await (this.el as any).requestPointerLock(); return true; } catch { return false; }
    }
  }
  unlock() { this.active = false; this.clear(); if (document.pointerLockElement) document.exitPointerLock(); }

  /** Reads everything once per frame. Returns the ship input; mouse movement comes as angles. */
  poll(i: Input): { yaw: number; pitch: number } {
    const d = this.down, k = (...c: string[]) => (c.some((x) => d.has(x)) ? 1 : 0), n = noInput();
    n.fwd = k('KeyW') - k('KeyS'); n.side = k('KeyD') - k('KeyA'); n.lift = k('Space') - k('KeyC'); n.roll = k('KeyE') - k('KeyQ');
    n.yaw = k('ArrowRight') - k('ArrowLeft'); n.pitch = (k('ArrowDown') - k('ArrowUp')) * (this.s.invert ? -1 : 1); n.boost = !!k('ShiftLeft', 'ShiftRight'); n.fire = this.b0 || this.tap0; n.fire2 = this.b2 || this.tap2; this.tap0 = this.tap2 = false; // even a click shorter than a frame counts
    this.gamepad(n);
    const s = 0.0021 * this.s.sens, r = { yaw: this.mx * s, pitch: this.my * s * (this.s.invert ? -1 : 1) }; this.mx = this.my = 0;
    Object.assign(i, n); return r;
  }
  private gamepad(n: Input) {
    const g = navigator.getGamepads?.().find((x) => x && x.mapping === 'standard'); this.pad = !!g; if (!g) return;
    const ax = (v: number) => { const a = Math.abs(v); return a < 0.13 ? 0 : (Math.sign(v) * Math.pow((a - 0.13) / 0.87, 1.6)); }, b = g.buttons.map((x) => x.pressed), hit = (i: number) => b[i] && !this.prev[i];
    n.side += ax(g.axes[0]); n.fwd -= ax(g.axes[1]); n.yaw += ax(g.axes[2]); n.pitch += ax(g.axes[3]) * (this.s.invert ? -1 : 1); n.lift += (b[0] ? 1 : 0) - (b[1] ? 1 : 0); n.roll += (b[5] ? 1 : 0) - (b[4] ? 1 : 0); n.boost ||= b[10]; n.fire ||= g.buttons[7]?.value > 0.3; n.fire2 ||= g.buttons[6]?.value > 0.3;
    if (this.active) { if (hit(2)) this.onAction('cycle'); if (hit(3)) this.onAction('view'); if (hit(12)) this.onAction('lamp'); if (hit(13)) this.onAction('flare'); if (hit(14)) this.onAction('crumbs'); if (hit(8)) this.onAction('help'); }
    if (hit(9)) this.onAction('pause');
    this.prev = b;
  }
}
