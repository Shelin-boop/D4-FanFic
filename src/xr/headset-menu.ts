import { h } from '../ui/el';
import { Form, TABS } from '../ui/options';
import { VR_DEFAULTS } from './tour';
import type { Vr } from './vr';

/** Rows of the option pages that mean nothing in a headset. */
const AWAY = new Set(['Camera shake', 'Cockpit sway', 'Subtitle background', 'Describe sounds', 'Shapes on puzzle colors']);

/** Changes the menus of the flat game: no full screen, no key table, one page for the headset instead. */
export function menus(vr: Vr, g: any) {
  const m = g.menus, o = vr.o; TABS.splice(0, TABS.length, ['game', 'Headset'], ['sound', 'Sound'], ['reading', 'Reading']); document.body.dataset.in = 'pad'; m.device = 'pad'; m.use = () => { /* always the controllers */ };
  const strip = () => { for (const b of m.root.querySelectorAll('button')) if (b.querySelector('.full') || /^(Christmas flight|Frame rate test|Keep a copy|Load a saved)/.test(b.textContent ?? '')) b.remove(); for (const e of m.root.querySelectorAll('.opt')) if (AWAY.has(e.getAttribute('aria-label') ?? '')) e.remove(); };
  const show = m.show.bind(m); m.show = (...a: any[]) => { show(...a); strip(); if (!m.nav.at && a[2] !== false) m.focusFirst(); };
  m.hints = (e: HTMLElement) => { const k = (t: string) => h('kbd', { 'data-k': t }, t), t = e.dataset.tabs; e.replaceChildren(k('Trigger'), 'Select', ...(e.dataset.only ? [] : [k('B'), 'Back']), ...(t ? [k('Grip'), t] : [])); };
  m.fresh = () => { const s = g.store.game; if (s) m.sure('Start a new game?', 'This replaces the saved game of the headset version. The normal version keeps its own.', 'Start', () => g.menus.a.play(), () => m.title()); else m.a.play(); };
  const options = m.options.bind(m);
  m.options = (back: () => void, tab = 'game', focus: any = true, scroll = 0, message = '') => {
    if (tab !== 'game') { options(back, tab, focus, scroll, message); return; }
    options(back, 'reading', false, 0, ''); const root = m.root as HTMLElement, about = root.querySelector('.about') as HTMLElement; root.querySelectorAll('.tab').forEach((t, i) => t.setAttribute('aria-selected', String(i === 0)));
    const f = new Form(o as any, () => vr.save(), () => m.a.tick()) as any, rows = h('div.opts', {},
      f.range('speed', 4, 16, 1, (v: number) => v + ' m/s', 'Flight speed', 'Slower is easier on the stomach. The machines adapt.'),
      f.pick('turn', [['step', 'In steps'], ['smooth', 'Smoothly']], 'Turning', 'Steps are the safer choice when you get dizzy easily.'), f.pick('angle', [[20, '20°'], [30, '30°'], [45, '45°']], 'Size of a step'),
      f.range('tunnel', 0, 1, 0.1, (v: number) => Math.round(v * 100) + '%', 'Darken the edges while moving', 'More of it helps against dizziness.'),
      f.toggle('left', 'Swap the sticks', 'Fly with the right stick, turn with the left one.'), f.toggle('card', 'Show the list of controls', 'The card on the left side of the bridge.'),
      f.range('sharp', 0.6, 1.4, 0.1, (v: number) => Math.round(v * 100) + '%', 'Sharpness', 'Works the next time you put on the headset. Lower it when the picture stutters.'), f.toggle('auto', 'Take back light effects when the picture stutters'));
    (rows.firstElementChild as HTMLElement).dataset.first = '1'; root.querySelector('.opts')!.replaceWith(rows); const foot = root.querySelector('footer .row')!, old = foot.querySelector('button')!;
    old.replaceWith(h('button', { onclick: () => { m.a.click(); vr.center(); } }, 'Stand here'), h('button', { onclick: () => { m.a.click(); Object.assign(o, VR_DEFAULTS); vr.save(); m.options(back); } }, 'Restore the defaults')); m.focusFirst(); m.tabStep = (d: number) => { m.a.click(); m.options(back, TABS[(d + TABS.length) % TABS.length][0]); }; if (about) about.textContent = message;
  };
  m.look();
}
