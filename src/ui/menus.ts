import { DIFFS, ENEMIES } from '../sim/config';
import type { World } from '../sim/world';
import { GROUPS, bind, defaultBinds, keylist, label, nameOf } from './binds';
import { $ } from './hud';
import type { Kind } from './input';
import { DEFAULTS, Settings, saveSettings } from './settings';
import type { BenchResult } from '../bench';

type El = HTMLElement;
/** Tiny element builder: h('button.main', { onclick }, 'Text') */
export function h(sel: string, props: Record<string, any> = {}, ...kids: (El | string | null)[]): El {
  const [tag, ...cls] = sel.split('.'), e = document.createElement(tag || 'div'); if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) (e as any)[k] = v; else if (k in e && k !== 'list') (e as any)[k] = v; else e.setAttribute(k, v);
  for (const c of kids) if (c !== null) e.append(c); return e;
}
export interface MenuActions { play(): void; resume(): void; restart(): void; checkpoint(): void; title(): void; bench(): void; flight(): void; changed(k: keyof Settings): void; click(): void; info(): string; fullscreen(on: boolean): void; listen(kind: Kind, done: (code: string | null) => void): void }

export class Menus {
  private root = $('screen'); private back: (() => void) | null = null;
  constructor(private s: Settings, private a: MenuActions) { this.help(); document.addEventListener('fullscreenchange', () => document.querySelectorAll('button.full').forEach((b) => { b.textContent = this.fullText(); })); }
  /** The list beside the picture shows the keys as they are set now. */
  help() { $('help').replaceChildren(...keylist(this.s.binds).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])); }
  private fullText() { return document.fullscreenElement ? 'Leave full screen' : 'Full screen'; }
  private full() { return h('button.full', { onclick: () => { this.a.click(); this.a.fullscreen(!document.fullscreenElement); } }, this.fullText()); }
  close() { this.root.replaceChildren(); this.back = null; }
  get open() { return this.root.childElementCount > 0; }
  /** Escape inside a sub page goes one page back. Returns false when there is nothing to go back to. */
  escape() { if (this.back) { this.back(); return true; } return false; }
  private show(e: El, back: (() => void) | null = null, focus = true) { this.root.replaceChildren(e); this.back = back; if (focus) (e.querySelector('button.main') as El | null)?.focus({ preventScroll: true }); }
  private btn(t: string, f: () => void, main = false) { return h(main ? 'button.main' : 'button', { onclick: () => { this.a.click(); f(); } }, t); }

  loading() { const bar = h('i'), txt = h('div', {}, 'Loading'); this.show(h('div.load', {}, h('h1', {}, 'Tolliver Deep'), h('div.bar', {}, bar), txt), null, false); return (t: number, m: string) => { bar.style.width = Math.round(t * 100) + '%'; txt.textContent = m; }; }
  fail(msg: string) { this.show(h('div.page.panel', {}, h('h2', {}, 'The game could not start'), h('p', {}, 'Try a current version of Chrome or Edge, and check that hardware acceleration is turned on in the browser settings.'), h('p.fine.err', {}, msg)), null, false); }

  private diffs() {
    const blurb = h('p.blurb', {}, DIFFS[this.s.diff].blurb), row = h('div.diffs', { role: 'group', 'aria-label': 'Difficulty' });
    DIFFS.forEach((d, i) => row.append(h('button', { 'aria-pressed': String(i === this.s.diff), onclick: () => { this.a.click(); this.s.diff = i; [...row.children].forEach((c, k) => c.setAttribute('aria-pressed', String(k === i))); blurb.textContent = d.blurb; this.save('diff'); } }, d.name)));
    return [row, blurb];
  }
  private save(k: keyof Settings) { saveSettings(this.s); this.a.changed(k); }

  title() {
    this.show(h('div', {}, h('div.shade'), h('div.title', {}, h('h1', {}, 'Tolliver Deep'), h('p.sub', {}, '63 guests have gone missing in a hotel under the ice. The hotel says they are all resting. You fly the tug that was sent to look for them.'), ...this.diffs(),
      h('div.row', {}, this.btn('Play', this.a.play, true), this.btn('Options', () => this.options(() => this.title())), this.btn('Controls', () => this.keys(() => this.title())), this.btn('Frame rate test', this.a.bench), this.btn('Christmas flight', this.a.flight), this.full()))));
  }
  pause() {
    this.show(h('div.page.panel', {}, h('h2', {}, 'Paused'), ...this.diffs(), h('div.row', {}, this.btn('Continue', this.a.resume, true), this.btn('Back to last checkpoint', this.a.checkpoint), this.btn('Restart level', this.a.restart)),
      h('div.row', {}, this.btn('Options', () => this.options(() => this.pause())), this.btn('Controls', () => this.keys(() => this.pause())), this.full(), this.btn('Back to the title', this.a.title))), null);
  }
  /** Every function with its keys, plus everything about mouse, sticks and flight speed. */
  keys(back: () => void, scroll = 0, message = '') {
    const s = this.s, page = h('div.page.panel.wide'), msg = h('p.msg', { role: 'status' }, message), again = (m = '') => { saveSettings(s); this.help(); this.keys(back, page.scrollTop, m); };
    const show: Record<string, () => void> = {}, pair = (k: string) => { if (s.boost >= s.speed || (k !== 'speed' && k !== 'boost')) return; const o = k === 'speed' ? 'boost' : 'speed'; s[o] = s[k]; show[o](); this.save(o); }; // boost is never slower than normal flight
    const range = (k: 'sens' | 'sensY' | 'padSens' | 'dead' | 'speed' | 'boost', min: number, max: number, step: number, f: (v: number) => string) => { const o = h('output', {}, f(s[k])), i = h('input', { type: 'range', min, max, step, oninput: (e: Event) => { s[k] = +(e.target as HTMLInputElement).value; o.textContent = f(s[k]); this.save(k); pair(k); } }) as HTMLInputElement; i.value = String(s[k]); show[k] = () => { i.value = String(s[k]); o.textContent = f(s[k]); }; return h('span.v', {}, i, o); };
    const check = (k: 'invert' | 'invertX' | 'invertPad' | 'level') => h('input', { type: 'checkbox', checked: s[k], onchange: (e: Event) => { s[k] = (e.target as HTMLInputElement).checked; this.save(k); } }), L = (t: string, e: El) => h('label', {}, t, e);
    const side = h('select', { onchange: (e: Event) => { s.mouseRoll = (e.target as HTMLSelectElement).selectedIndex === 1; this.save('mouseRoll'); } }, h('option', { selected: !s.mouseRoll }, 'Turns the ship'), h('option', { selected: s.mouseRoll }, 'Rolls the ship'));
    const mps = (v: number) => v + ' m/s', x2 = (v: number) => v.toFixed(2), table = h('table.binds');
    for (const [group, list] of GROUPS) {
      table.append(h('tr', {}, h('th', {}, group), h('th', {}, 'Key or mouse'), h('th', {}, 'Second key'), h('th', {}, 'Gamepad')));
      for (const [fn, name] of list) {
        const row = h('tr', {}, h('td', {}, name));
        s.binds[fn].forEach((code, i) => {
          const pad = i === 2, b = h('button.bind', { title: 'Click to change', 'aria-label': `${name}, ${['first key', 'second key', 'gamepad'][i]}: ${label(code) || 'not set'}` }, label(code) || 'not set');
          b.onclick = () => { this.a.click(); b.textContent = pad ? 'Press or move ...' : 'Press ...'; b.classList.add('wait'); msg.textContent = `${name}: ${pad ? 'press a button or move a stick' : 'press a key or a mouse button, or turn the wheel'}. Esc keeps the old one, Delete removes it.`; this.a.listen(pad ? 'pad' : 'key', (c) => { if (c === null) { again(); return; } const lost = bind(s.binds, fn, i, c); again(lost ? `${label(c)} is now used for "${name}". "${nameOf(lost)}" no longer has it.` : ''); }); };
          row.append(h('td', {}, b));
        });
        table.append(row);
      }
    }
    page.append(h('h2', {}, 'Controls'), h('div.opts', {},
      L('Flight speed', range('speed', 10, 40, 1, mps)), L('Boost speed', range('boost', 20, 80, 1, mps)),
      L('Mouse speed, sideways', range('sens', 0.1, 4, 0.05, x2)), L('Mouse speed, up and down', range('sensY', 0.1, 4, 0.05, x2)),
      L('Invert mouse, sideways', check('invertX')), L('Invert mouse, up and down', check('invert')),
      L('Moving the mouse sideways', side), L('Level the ship by itself', check('level')),
      L('Stick turning speed', range('padSens', 0.2, 2, 0.05, x2)), L('Stick dead zone', range('dead', 0, 0.4, 0.01, (v) => Math.round(v * 100) + '%')), L('Invert stick, up and down', check('invertPad'))),
      table, h('p.fine', {}, 'Esc always pauses. Joysticks and throttles work too: click a field in the gamepad column and move them. You can smash crates by boosting through them.'),
      h('div.stay', {}, msg, h('div.row', {}, this.btn('Back', back, true), this.btn('Restore the default controls', () => { s.binds = defaultBinds(); for (const k of ['sens', 'sensY', 'invert', 'invertX', 'mouseRoll', 'padSens', 'dead', 'invertPad', 'speed', 'boost', 'level'] as const) (s as any)[k] = DEFAULTS[k]; this.a.changed('speed'); again('All controls are back to the defaults.'); }))));
    this.show(page, back, !scroll && !message); page.scrollTop = scroll;
  }

  options(back: () => void) {
    const s = this.s, range = (k: 'fov' | 'volume' | 'music', min: number, max: number, step: number, f: (v: number) => string) => { const o = h('output', {}, f(s[k])), i = h('input', { type: 'range', min, max, step, oninput: (e: Event) => { s[k] = +(e.target as HTMLInputElement).value; o.textContent = f(s[k]); this.save(k); } }) as HTMLInputElement; i.value = String(s[k]); return h('span.v', {}, i, o); };
    const check = (k: 'sway' | 'shake' | 'help' | 'fps' | 'fullscreen' | 'third') => h('input', { type: 'checkbox', checked: s[k], onchange: (e: Event) => { s[k] = (e.target as HTMLInputElement).checked; this.save(k); } });
    const pick = <K extends 'target' | 'quality' | 'api'>(k: K, o: [Settings[K], string][]) => { const e = h('select', { onchange: (ev: Event) => { s[k] = o[(ev.target as HTMLSelectElement).selectedIndex][0]; this.save(k); } }) as HTMLSelectElement; for (const [v, t] of o) e.append(h('option', { selected: v === s[k] }, t)); return e; };
    const L = (t: string, e: El) => h('label', {}, t, e), pc = (v: number) => Math.round(v * 100) + '%';
    this.show(h('div.page.panel', {}, h('h2', {}, 'Options'), h('div.opts', {},
      L('Graphics quality', pick('quality', [['auto', 'Automatic'], ['full', 'Always high'], ['fast', 'Always low']])), L('Target frame rate', pick('target', [[0, 'Automatic'], [60, '60 fps'], [90, '90 fps'], [120, '120 fps'], [240, 'Monitor maximum']])),
      L('Field of view', range('fov', 70, 120, 1, (v) => v + '°')), L('Graphics API', pick('api', [['auto', 'WebGPU'], ['webgl2', 'WebGL 2']])),
      L('Play in full screen', check('fullscreen')), L('Show frame rate', check('fps')),
      L('Cockpit sway', check('sway')), L('Show controls', check('help')),
      L('Screen shake', check('shake')), L('Start in the outside view', check('third')),
      L('Sound', range('volume', 0, 1, 0.05, pc)), L('Music', range('music', 0, 1, 0.05, pc))),
      h('p.fine', {}, this.a.info()), h('div.row', {}, this.btn('Back', back, true), this.btn('Controls and flight speed', () => this.keys(() => this.options(back))))), back);
  }

  /** The end of the level: a hotel bill. */
  bill(w: World) {
    const st = w.stats, rows: [string, string, number][] = [], t = st.end - st.start, mm = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    for (const k of ['porter', 'gardener', 'head'] as const) if (st.kills[k]) rows.push([`Replacement ${ENEMIES[k].name.toLowerCase()}`, String(st.kills[k]), st.kills[k] * ENEMIES[k].price]);
    if (st.gauss) rows.push(['Removing Gauss slugs from the walls', String(st.gauss), st.gauss * 2]);
    if (st.hounds) rows.push(['Pet fee, Hound missiles', String(st.hounds), st.hounds * 45]);
    if (st.crates) rows.push(['Damaged luggage', String(st.crates), st.crates * 60]);
    if (st.bumps) rows.push(['Scratched brass', String(st.bumps), st.bumps * 15]);
    if (st.bell) rows.push(['Reception bell', String(st.bell), st.bell]);
    rows.push([`Luggage Express, one way (${st.chute.toFixed(1)} s)`, '1', 25]); if (st.deaths) rows.push(['Wreck removal', String(st.deaths), st.deaths * 800]);
    const sum = rows.reduce((a, r) => a + r[2], 0), tb = h('table'), acc = st.shots ? Math.round((100 * st.hits) / st.shots) : 0; for (const [a, b, c] of rows) tb.append(h('tr', {}, h('td', {}, a), h('td', {}, b), h('td', {}, c.toLocaleString('en-US') + ' cr'))); tb.append(h('tr.sum', {}, h('td', {}, 'Total'), h('td'), h('td', {}, sum.toLocaleString('en-US') + ' cr')));
    this.show(h('div.page.bill', {}, h('h2', {}, 'Your bill'), h('p', {}, `Difficulty: ${w.diff.name}. Time: ${mm}. Shots on target: ${acc}%.`), tb, h('p', {}, 'Please pay at reception before you leave. This is the end of the first level, the next one is not built yet.'),
      h('div.row', {}, this.btn('Play again', this.a.restart, true), this.btn('Back to the title', this.a.title))));
  }

  benchmark(text: string) { this.show(h('div', { style: 'margin:auto auto 6vh' }, h('p.panel', { style: 'padding:.8rem 1.4rem;font-size:1.3rem' }, text)), null, false); }
  result(r: BenchResult) {
    const f = (v: number, d = 1) => (v > 0 ? v.toFixed(d) : '?'), t = h('table.res'); t.append(h('tr', {}, ...['Resolution', 'Average', 'Slowest 1%', 'Below 60 fps', 'CPU', 'GPU', 'Without limit'].map((x) => h('th', {}, x))));
    for (const p of r.rows) t.append(h('tr', {}, h('td', {}, p.name), h('td', {}, f(p.fps, 0) + ' fps'), h('td', {}, f(p.p99) + ' ms'), h('td', {}, f2(p.late)), h('td', {}, f(p.cpu) + ' ms'), h('td', {}, f(p.gpu) + ' ms'), h('td', {}, p.room > 0 ? '~' + Math.round(p.room) + ' fps' : '?')));
    function f2(v: number) { return v === 0 ? 'none' : (v * 100).toFixed(1) + '%'; }
    const b = h('button', { onclick: async () => { this.a.click(); const x = r.text(); let ok = false; try { await navigator.clipboard.writeText(x); ok = true; } catch { const a = h('textarea', { value: x }) as HTMLTextAreaElement; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); } b.textContent = ok ? 'Copied' : 'Could not copy, please take a screenshot'; } }, 'Copy result');
    this.show(h('div.page.panel', {}, h('h2', {}, 'Frame rate test'), t, h('p.fine', {}, `${r.device}. ${r.api}. The browser draws at most ${r.refresh} frames per second on this monitor. "Without limit" is an estimate based on the CPU and GPU times.`), h('div.row', {}, b, this.btn('Back', this.a.title, true))), () => this.a.title());
  }
}
