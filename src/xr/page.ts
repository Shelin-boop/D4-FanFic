import * as pc from 'playcanvas';
import { FONTS } from './fontspy';
import { board, pictureMaterial } from './paint';

const FOCUS = 'vr-focus', HOVER = 'vr-hover';
/**
 * Shows the menus of the flat game on a board in the headset. The page is still there, only nobody sees it: every time
 * something changes, a copy goes into an SVG picture, the picture onto a canvas and the canvas onto the board.
 * What the hand points at gets the same pointer events a mouse would send.
 */
export class PageBoard {
  e = new pc.Entity('page'); open = false; w = 0; h = 0; ready = false; private c = document.createElement('canvas'); private g = this.c.getContext('2d')!; private tex!: pc.Texture; private mat!: pc.ShaderMaterial; private mi: pc.MeshInstance | null = null;
  private dirty = true; private busy = false; private next = 0; private css = ''; private at: Element | null = null; private pressed: Element | null = null; private root: HTMLElement | null = null; onDraw: (ms: number) => void = () => {};
  constructor(private app: pc.AppBase, private layer: number, private wide: number) {
    const mark = () => { this.dirty = true; }; new MutationObserver(mark).observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class', 'style', 'hidden', 'aria-checked', 'aria-selected', 'data-in'] });
    addEventListener('focusin', mark); addEventListener('scroll', mark, true); addEventListener('resize', () => { this.dirty = true; });
  }
  private style() { return (this.css ||= FONTS.join('') + [...document.querySelectorAll('style')].map((s) => s.textContent).join('\n').replace(/:focus/g, '.' + FOCUS).replace(/:hover/g, '.' + HOVER).replace(/transition:[^;}]+/g, '')); }

  /** Which part of the page is on the board. null: none. */
  show(root: HTMLElement | null) { if (root !== this.root) { this.root = root; this.dirty = true; this.ready = false; this.at = this.pressed = null; if (!root) this.e.enabled = false; } this.open = !!root; }

  /** Called every picture. Makes a new copy when something has changed, not more often than eight times per second. */
  frame(now: number, moving: boolean) {
    const r = this.root; if (!r || this.busy || (!this.dirty && !moving) || now < this.next) return; this.dirty = false; this.busy = true; this.next = now + (moving ? 160 : 90);
    void this.copy(r).catch((e) => console.warn('page board: ' + e)).finally(() => { this.busy = false; });
  }
  private async copy(root: HTMLElement) {
    const W = innerWidth, H = innerHeight, t0 = performance.now(), html = document.documentElement, c = root.cloneNode(true) as HTMLElement;
    const live = [root, ...root.querySelectorAll('*')], dead = [c, ...c.querySelectorAll('*')], focus = document.activeElement;
    live.forEach((a, i) => {
      const b = dead[i] as HTMLElement; if (a === focus) b.classList.add(FOCUS); if (this.at && a.contains(this.at)) b.classList.add(HOVER);
      if (a.scrollTop > 0) for (const k of b.children) if ((k as HTMLElement).style) { (k as HTMLElement).style.position = 'relative'; (k as HTMLElement).style.top = -a.scrollTop + 'px'; }
      if (a instanceof HTMLCanvasElement && a.width) { const im = document.createElement('img'); im.className = a.className; im.setAttribute('style', a.getAttribute('style') ?? ''); try { im.src = a.toDataURL('image/png'); } catch { /* stays empty */ } b.replaceWith(im); }
    });
    const x = new XMLSerializer().serializeToString(c), esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;'), fs = getComputedStyle(html).fontSize;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" class="${html.className}" style="${esc(html.getAttribute('style') ?? '').replace(/"/g, "'")};font-size:${fs}"><style>${esc(this.style())} body{background:none!important}</style><foreignObject width="100%" height="100%"><body xmlns="http://www.w3.org/1999/xhtml" class="${document.body.className}" data-in="${document.body.dataset.in ?? ''}" style="width:${W}px;height:${H}px">${x}</body></foreignObject></svg>`;
    const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg); await im.decode(); if (root !== this.root) return;
    const k = Math.min(2048 / W, 1536 / H, 2), pw = Math.round(W * k), ph = Math.round(H * k); if (this.c.width !== pw || this.c.height !== ph) { this.c.width = pw; this.c.height = ph; this.make(pw, ph); } else this.g.clearRect(0, 0, pw, ph);
    this.g.drawImage(im, 0, 0, pw, ph); this.tex.upload(); this.ready = true; this.e.enabled = this.open; this.onDraw(performance.now() - t0);
  }
  private make(pw: number, ph: number) {
    const dev = this.app.graphicsDevice; this.tex?.destroy(); this.tex = new pc.Texture(dev, { name: 'vr page', width: pw, height: ph, format: pc.PIXELFORMAT_SRGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE, anisotropy: 8 }); this.tex.setSource(this.c);
    this.w = this.wide; this.h = (this.wide * ph) / pw; this.mat = pictureMaterial(this.tex); this.mi = new pc.MeshInstance(board(dev, this.w, this.h), this.mat); this.mi.cull = false; this.mi.drawBucket = 60;
    if (this.e.render) this.e.removeComponent('render'); this.e.addComponent('render', { meshInstances: [this.mi], castShadows: false, layers: [this.layer] });
  }
  exposure(v: number) { this.mat?.setParameter('uExposure', v); }

  /** The hand points at u, v (0 to 1 from the upper left corner), or away from the board. */
  point(u: number, v: number, on: boolean, press: boolean, release: boolean, scroll: number, dt: number) {
    const r = this.root; if (!r) return; const x = u * innerWidth, y = v * innerHeight, t = on ? document.elementsFromPoint(x, y).find((e) => r.contains(e)) ?? null : null;
    const ev = (type: string, to: Element | null, buttons = 0) => { try { to?.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, movementX: 1, movementY: 1, buttons, button: type === 'pointermove' ? -1 : 0, pointerId: 77, isPrimary: true, view: window })); } catch (e) { console.warn(e); } };
    if (t !== this.at) { this.at = t; this.dirty = true; } ev('pointermove', this.pressed ?? t, this.pressed ? 1 : 0);
    if (press && t) { this.pressed = t; ev('pointerdown', t, 1); }
    if (release && this.pressed) { const p = this.pressed; this.pressed = null; ev('pointerup', p); const own = (e: Element | null) => e?.closest('button,a,label,input,[role="slider"],[tabindex]') ?? e, b = own(t); if (t && b === own(p)) { if (b instanceof HTMLElement) b.click(); else t.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window })); } }
    if (scroll) { const s = (t?.closest('.scroll') ?? r.querySelector('.scroll')) as HTMLElement | null; if (s) s.scrollTop += scroll * dt * 900; }
  }
  get aimed() { return !!this.at?.closest('button:not([disabled]),[tabindex="0"]'); }
}
