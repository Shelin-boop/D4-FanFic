import { DIFFS, ENEMIES } from '../sim/config';
import type { World } from '../sim/world';
import { KEYLIST, $ } from './hud';
import { Settings, saveSettings } from './settings';
import type { BenchResult } from '../bench';

type El = HTMLElement;
/** Tiny element builder: h('button.main', { onclick }, 'Text') */
export function h(sel: string, props: Record<string, any> = {}, ...kids: (El | string | null)[]): El {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) (e as any)[k] = v; else if (k in e && k !== 'list') (e as any)[k] = v; else e.setAttribute(k, v);
  for (const c of kids) if (c !== null) e.append(c); return e;
}
export interface MenuActions { play(): void; resume(): void; restart(): void; checkpoint(): void; title(): void; bench(): void; changed(k: keyof Settings): void; click(): void; info(): string }

export class Menus {
  private root = $('screen'); private back: (() => void) | null = null;
  constructor(private s: Settings, private a: MenuActions) { $('help').replaceChildren(...KEYLIST.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])); }
  close() { this.root.replaceChildren(); this.back = null; }
  get open() { return this.root.childElementCount > 0; }
  /** Escape inside a sub page goes one page back. Returns false when there is nothing to go back to. */
  escape() { if (this.back) { this.back(); return true; } return false; }
  private show(e: El, back: (() => void) | null = null, focus = true) { this.root.replaceChildren(e); this.back = back; if (focus) (e.querySelector('button.main') as El | null)?.focus({ preventScroll: true }); }
  private btn(t: string, f: () => void, main = false) { return h(main ? 'button.main' : 'button', { onclick: () => { this.a.click(); f(); } }, t); }

  loading() { const bar = h('i'), txt = h('div', {}, 'Opening the shutters'); this.show(h('div.load', {}, h('h1', {}, 'Tolliver Deep'), h('div.bar', {}, bar), txt), null, false); return (t: number, m: string) => { bar.style.width = Math.round(t * 100) + '%'; txt.textContent = m; }; }
  fail(msg: string) { this.show(h('div.page.panel', {}, h('h2', {}, 'The game could not start'), h('p', {}, 'Please use a current Chrome or Edge on a PC with a graphics card, and check that hardware acceleration is switched on in the browser settings.'), h('p.fine.err', {}, msg)), null, false); }

  private diffs() {
    const blurb = h('p.blurb', {}, DIFFS[this.s.diff].blurb), row = h('div.diffs', { role: 'group', 'aria-label': 'Difficulty' });
    DIFFS.forEach((d, i) => row.append(h('button', { 'aria-pressed': String(i === this.s.diff), onclick: () => { this.a.click(); this.s.diff = i; [...row.children].forEach((c, k) => c.setAttribute('aria-pressed', String(k === i))); blurb.textContent = d.blurb; this.save('diff'); } }, d.name)));
    return [row, blurb];
  }
  private save(k: keyof Settings) { saveSettings(this.s); this.a.changed(k); }

  title() {
    this.show(h('div', {}, h('div.shade'), h('div.title', {}, h('h1', {}, 'Tolliver Deep'), h('p.sub', {}, '63 guests are missing from the finest hotel under the ice. The hotel says they are resting. You are the tow truck.'), ...this.diffs(),
      h('div.row', {}, this.btn('Check in and play', this.a.play, true), this.btn('Options', () => this.options(() => this.title())), this.btn('Controls', () => this.keys(() => this.title())), this.btn('Frame rate test', this.a.bench)))));
  }
  pause() {
    this.show(h('div.page.panel', {}, h('h2', {}, 'Paused'), ...this.diffs(), h('div.row', {}, this.btn('Continue', this.a.resume, true), this.btn('Back to last checkpoint', this.a.checkpoint), this.btn('Restart level', this.a.restart)),
      h('div.row', {}, this.btn('Options', () => this.options(() => this.pause())), this.btn('Controls', () => this.keys(() => this.pause())), this.btn('Back to the title', this.a.title))), null);
  }
  keys(back: () => void) { const dl = h('dl.keys'); for (const [k, v] of KEYLIST) dl.append(h('dt', {}, k), h('dd', {}, v)); this.show(h('div.page.panel', {}, h('h2', {}, 'Controls'), dl, h('p.fine', {}, 'Boost through a crate to smash it. Mirrors turn when you shoot them. A gamepad works too: sticks to fly and look, triggers to fire, shoulder buttons to roll.'), h('div.row', {}, this.btn('Back', back, true))), back); }

  options(back: () => void) {
    const s = this.s, range = (k: 'sens' | 'fov' | 'volume' | 'music', min: number, max: number, step: number, f: (v: number) => string) => { const o = h('output', {}, f(s[k])), i = h('input', { type: 'range', min, max, step, oninput: (e: Event) => { s[k] = +(e.target as HTMLInputElement).value; o.textContent = f(s[k]); this.save(k); } }) as HTMLInputElement; i.value = String(s[k]); return h('span.v', {}, i, o); };
    const check = (k: 'invert' | 'level' | 'sway' | 'shake' | 'help' | 'fps' | 'fullscreen' | 'third') => h('input', { type: 'checkbox', checked: s[k], onchange: (e: Event) => { s[k] = (e.target as HTMLInputElement).checked; this.save(k); } });
    const pick = <K extends 'target' | 'quality' | 'api'>(k: K, o: [Settings[K], string][]) => { const e = h('select', { onchange: (ev: Event) => { s[k] = o[(ev.target as HTMLSelectElement).selectedIndex][0]; this.save(k); } }) as HTMLSelectElement; for (const [v, t] of o) e.append(h('option', { selected: v === s[k] }, t)); return e; };
    const L = (t: string, e: El) => h('label', {}, t, e), pc = (v: number) => Math.round(v * 100) + '%';
    this.show(h('div.page.panel', {}, h('h2', {}, 'Options'), h('div.opts', {},
      L('Mouse speed', range('sens', 0.2, 3, 0.05, (v) => v.toFixed(2))), L('Picture quality', pick('quality', [['auto', 'Automatic'], ['full', 'Always full'], ['fast', 'Always fast']])),
      L('Invert up and down', check('invert')), L('Frame rate goal', pick('target', [[0, 'Automatic'], [60, '60 fps'], [90, '90 fps'], [120, '120 fps'], [240, 'As the monitor allows']])),
      L('Field of view', range('fov', 70, 120, 1, (v) => v + '°')), L('Graphics interface', pick('api', [['auto', 'WebGPU'], ['webgl2', 'WebGL 2']])),
      L('Level out by itself', check('level')), L('Fullscreen', check('fullscreen')),
      L('Cockpit moves with the ship', check('sway')), L('Show frame rate', check('fps')),
      L('Screen shake', check('shake')), L('Show key list', check('help')),
      L('Sound', range('volume', 0, 1, 0.05, pc)), L('Music', range('music', 0, 1, 0.05, pc))),
      h('p.fine', {}, this.a.info()), h('div.row', {}, this.btn('Back', back, true))), back);
  }

  /** The end of the level: a hotel bill. */
  bill(w: World) {
    const st = w.stats, rows: [string, string, number][] = [], t = st.end - st.start, mm = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    for (const k of ['porter', 'gardener', 'head'] as const) if (st.kills[k]) rows.push([`${ENEMIES[k].name}, dismissed without notice`, String(st.kills[k]), st.kills[k] * ENEMIES[k].price]);
    if (st.gauss) rows.push(['Gauss slugs, removed from walls', String(st.gauss), st.gauss * 2]);
    if (st.hounds) rows.push(['Hound missiles, no pets allowed', String(st.hounds), st.hounds * 45]);
    if (st.crates) rows.push(['Luggage opened without permission', String(st.crates), st.crates * 60]);
    if (st.bumps) rows.push(['Scratched brass', String(st.bumps), st.bumps * 15]);
    if (st.bell) rows.push(['Use of the reception bell', String(st.bell), st.bell]);
    rows.push([`Luggage Express, one way, ${st.chute.toFixed(1)} s`, '1', 25]); if (st.deaths) rows.push(['Wrecks towed away', String(st.deaths), st.deaths * 800]);
    const sum = rows.reduce((a, r) => a + r[2], 0), tb = h('table'), acc = st.shots ? Math.round((100 * st.hits) / st.shots) : 0; for (const [a, b, c] of rows) tb.append(h('tr', {}, h('td', {}, a), h('td', {}, b), h('td', {}, c.toLocaleString('en-US') + ' cr'))); tb.append(h('tr.sum', {}, h('td', {}, 'Total'), h('td'), h('td', {}, sum.toLocaleString('en-US') + ' cr')));
    this.show(h('div.page.bill', {}, h('h2', {}, 'Your bill'), h('p', {}, `Room type: ${w.diff.name}. Length of stay: ${mm}. Shots on target: ${acc}%. Guests found: 0 of 63, but their suitcases say hello.`), tb, h('p', {}, 'Payment is due when you leave. The Concierge notes that nobody ever does. To be continued, deeper down.'),
      h('div.row', {}, this.btn('Play again', this.a.restart, true), this.btn('Back to the title', this.a.title))));
  }

  benchmark(text: string) { this.show(h('div', { style: 'margin:auto auto 6vh' }, h('p.panel', { style: 'padding:.8rem 1.4rem;font-size:1.3rem' }, text)), null, false); }
  result(r: BenchResult) {
    const f = (v: number, d = 1) => (v > 0 ? v.toFixed(d) : '?'), t = h('table.res'); t.append(h('tr', {}, ...['Picture size', 'Average', 'Slowest 1%', 'Below 60 fps', 'Processor', 'Graphics card', 'Room for'].map((x) => h('th', {}, x))));
    for (const p of r.rows) t.append(h('tr', {}, h('td', {}, p.name), h('td', {}, f(p.fps, 0) + ' fps'), h('td', {}, f(p.p99) + ' ms'), h('td', {}, f2(p.late)), h('td', {}, f(p.cpu) + ' ms'), h('td', {}, f(p.gpu) + ' ms'), h('td', {}, p.room > 0 ? '~' + Math.round(p.room) + ' fps' : '?')));
    function f2(v: number) { return v === 0 ? 'none' : (v * 100).toFixed(1) + '%'; }
    const b = h('button', { onclick: async () => { this.a.click(); const x = r.text(); let ok = false; try { await navigator.clipboard.writeText(x); ok = true; } catch { const a = h('textarea', { value: x }) as HTMLTextAreaElement; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); } b.textContent = ok ? 'Copied' : 'Copying is blocked, please send a screenshot'; } }, 'Copy result');
    this.show(h('div.page.panel', {}, h('h2', {}, 'Frame rate test'), t, h('p.fine', {}, `${r.device}. ${r.api}. Monitor in the browser: about ${r.refresh} Hz, so no result can be higher than that. "Room for" is an estimate from the measured work per frame, as if the monitor had no limit.`), h('div.row', {}, b, this.btn('Back', this.a.title, true))), () => this.a.title());
  }
}
