import type { MenuKey } from './input';

/** Something that can be changed with left and right while it has the focus. Returns false when it ignores the direction. */
export interface Stepper extends HTMLElement { step?: (dir: 1 | -1) => boolean | void }
const PICK = 'button:not([disabled]),[tabindex="0"]';

/** Moves the focus through a menu by direction, for the arrow keys and the gamepad. */
export class Nav {
  onMove: () => void = () => {};
  constructor(private root: HTMLElement) {
    // one highlight for everything: the pointer takes the focus with it
    root.addEventListener('pointermove', (e) => { if (!e.movementX && !e.movementY) return; const t = (e.target as HTMLElement).closest?.(PICK) as HTMLElement | null; if (t && t !== document.activeElement && root.contains(t) && !e.buttons) { t.focus({ preventScroll: true }); this.onMove(); } });
  }
  items() { return [...this.root.querySelectorAll<Stepper>(PICK)].filter((e) => e.offsetParent !== null || e.getClientRects().length > 0); }
  get at() { const a = document.activeElement as Stepper | null; return a && this.root.contains(a) && a.matches(PICK) ? a : null; }
  focus(e: HTMLElement | null | undefined) { if (!e) return; e.focus({ preventScroll: true }); this.reveal(e); }
  private reveal(e: HTMLElement) {
    const box = e.closest('.scroll') as HTMLElement | null; if (!box) return; const a = e.getBoundingClientRect(), b = box.getBoundingClientRect(), room = Math.min(70, b.height * 0.18);
    if (a.top < b.top + room) box.scrollTop -= b.top + room - a.top; else if (a.bottom > b.bottom - room) box.scrollTop += a.bottom - b.bottom + room;
  }
  key(k: MenuKey) {
    const at = this.at, all = this.items(); if (!all.length) return;
    if (k === 'ok') { at?.click(); return; }
    if (!at) { this.focus(all.find((e) => e.matches('.main,[data-first]')) ?? all[0]); this.onMove(); return; }
    if ((k === 'left' || k === 'right') && at.step && at.step(k === 'right' ? 1 : -1) !== false) return;
    const n = this.next(at, all, k); if (n) { this.focus(n); this.onMove(); } else if (k === 'up' || k === 'down') this.scroll(k === 'up' ? -1 : 1);
  }
  /** Text pages without anything to select still scroll. */
  scroll(d: number) { const s = this.root.querySelector<HTMLElement>('.scroll'); if (s) s.scrollBy({ top: d * 120, behavior: 'smooth' }); }
  private next(at: HTMLElement, all: HTMLElement[], k: MenuKey) {
    const a = at.getBoundingClientRect(), dx = k === 'right' ? 1 : k === 'left' ? -1 : 0, dy = k === 'down' ? 1 : k === 'up' ? -1 : 0, ax = a.left + a.width / 2, ay = a.top + a.height / 2; let best: HTMLElement | null = null, bs = 1e9;
    for (const e of all) {
      if (e === at) continue; const b = e.getBoundingClientRect(), x = b.left + b.width / 2 - ax, y = b.top + b.height / 2 - ay, along = x * dx + y * dy; if (along < 4) continue;
      // the gap to the side counts more than the way ahead, nothing at all when both lie in one line
      const gap = dx ? Math.max(0, b.top - a.bottom + 2, a.top - b.bottom + 2) : Math.max(0, b.left - a.right + 2, a.left - b.right + 2), off = dx ? Math.abs(y) : Math.abs(x), front = dx ? Math.max(0, dx > 0 ? b.left - a.right : a.left - b.right) : Math.max(0, dy > 0 ? b.top - a.bottom : a.top - b.bottom);
      if (dx && gap > 0) continue; const s = front + gap * 3 + off * 0.18; if (s < bs) { bs = s; best = e; }
    }
    return best;
  }
}
