import { DIFFS } from '../sim/config';
import { HALLS } from '../sim/overtime';
import type { Campaign, DoorRecord } from '../sim/campaign';
import type { World } from '../sim/world';
import type { BenchResult } from '../bench';
import { fob, icon, rule, stampArt, star, wishArt } from './art';
import { ACTIVITIES, activitiesOf } from '../sim/activities';
import { type WishId, wishesFor } from '../sim/requests';
import { type TuneId, canTune, levelOf, tunesOf } from '../sim/tuning';
import { UPGRADES } from '../sim/upgrades';
import { billRows, billSum, credits } from './bill';
import { GROUPS, bind, defaultBinds, keyFor, keylist, label, nameOf, type Fn, type Steered } from './binds';
import { ABOUT, CALM, KNOWN, NOTICES, VOICES, voiceOf } from './chapters';
import { drawFace } from './faces';
import { printout } from './doorlog';
import { $, h } from './el';
import type { Device, Kind, MenuKey } from './input';
import { LEDGER, nth, placeOf, type Entry } from './ledger';
import { MapView, type MapData } from './map';
import { Nav } from './nav';
import { Form, TABS, optionRows, type Tab } from './options';
import { CHAPTERS, clock, level, type Chapter, type Store } from './save';
import { ALL, ORDER, RANKS, type StampId, account, ahead, aimOf, diffName, standing, nameOf as stampName, rankOf } from './stamps';
import { Album, download, type Kept } from './postcard';
import { DEFAULTS, saveSettings, type Settings } from './settings';
import { setTints } from './tints';

export { h } from './el';
type El = HTMLElement;
/** The picture in a headset does not go through the style sheet of the page. */
const HEADSET = typeof location !== 'undefined' && /vr\.html$/.test(location.pathname); if (HEADSET) document.body.classList.add('headset');
export interface Tag { id: string; name: string; room: string; line: string; chapter?: string }
export interface Choice { id: string; name: string; what: string; icon?: string }
/** How a floor is flown again. */
export interface Stay { wishes: WishId[]; race: boolean }
export interface MenuActions {
  /** new story from chapter 1, saved story, one chapter from the key board */
  /** `ship`: with everything that was built in the last time */ play(ship?: boolean): void; continueSaved(): void; /** the ship on the bill, and a step of tuning for it */ campaign(): Campaign; tune(id: TuneId): boolean; /** the camera walks around the ship */ parade(on: boolean): void; start(c: Chapter, o?: Stay): void; /** seconds of the recorded best flight, null without one */ flown(c: Chapter): number | null;
  resume(): void; restart(): void; checkpoint(): void; title(): void; bench(): void; flight(): void; night(c: Chapter): void; /** the room of a running overtime */ hall(): string | null;
  changed(k: keyof Settings): void; click(): void; tick(): void; /** another present of the house for the dashboard */ gift(name: string): void; /** one of the recorded sounds */ sound(name: string, vol?: number, rate?: number): void; info(): string; fullscreen(on: boolean): void; listen(kind: Kind, done: (code: string | null) => void): void;
  /** speaks a line of the log again, false when it has no recording */
  /** the camera comes out, in the middle of a flight */ photo(): void; replay(id: string): boolean; map(): MapData | null; goal(): string;
  /** the door log, once the player has seen it in chapter 6 */ doors(): DoorRecord[] | null;
}
const SENS: (keyof Settings)[] = ['sens', 'sensY', 'invert', 'invertX', 'mouseRoll', 'padSens', 'dead', 'invertPad', 'rumble'];

export class Menus {
  private root = $('screen'); private back: (() => void) | null = null; private device: Device = 'mouse'; private tabStep: ((d: number) => void) | null = null; private stick: ((x: number, y: number, z: number, dt: number) => void) | null = null; private leave: (() => void) | null = null;
  nav = new Nav(this.root); /** table of the luggage tags and the text of the credits, filled in by the story */ tags: Tag[] = []; about = ''; hide: Fn[] = []; steer: Steered | null = null; magnum = false;
  constructor(private s: Settings, private a: MenuActions, private store: Store) {
    this.help(); this.look(); this.nav.onMove = () => a.tick(); document.addEventListener('fullscreenchange', () => document.querySelectorAll('.full').forEach((b) => { b.textContent = this.fullText(); }));
    addEventListener('keydown', (e) => {
      if (!this.open || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return; const k = ({ ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', PageUp: 'prev', PageDown: 'next' } as Record<string, MenuKey>)[e.code];
      if (k) { e.preventDefault(); this.key(k); } else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); if (!this.nav.at) this.focusFirst(); else if (!e.repeat) this.nav.at.click(); } else if (e.code === 'Backspace') this.escape();
    });
  }

  /* ------------------------------------------------ frame around all pages */
  /** Text size, colors and other things the style sheet decides. */
  look() { const r = document.documentElement, s = this.s; r.style.setProperty('--text', String(s.text)); r.style.setProperty('--sub', String(s.subSize)); r.style.setProperty('--subback', String(s.subBack)); r.classList.toggle('calm', s.calm); setTints(s.colors); }
  /** The list beside the picture shows the keys as they are set now. */
  help() { $('help').replaceChildren(...keylist(this.s.binds, { pad: this.device === 'pad', hide: this.hide, steer: this.steer, magnum: this.magnum }).flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])); }
  use(d: Device) { this.device = d; document.body.dataset.in = d; this.help(); document.querySelectorAll('.hints').forEach((e) => this.hints(e as El)); if (d === 'pad' && this.open && !this.nav.at) this.focusFirst(); }
  get open() { return this.root.childElementCount > 0; }
  close() { this.leave?.(); this.leave = null; this.root.replaceChildren(); this.back = null; this.tabStep = null; this.stick = null; }
  /** Escape inside a sub page goes one page back. Returns false when there is nothing to go back to. */
  escape() { if (this.back) { this.a.click(); this.back(); return true; } return false; }
  key(k: MenuKey) { if (!this.open) return; if (k === 'back') this.escape(); else if (k === 'prev' || k === 'next') { this.tabStep?.(k === 'next' ? 1 : -1); } else this.nav.key(k); }
  sticks(x: number, y: number, z: number, dt: number) { if (this.stick) this.stick(x, y, z, dt); else { const e = this.root.querySelector('.scroll'); if (e && y) e.scrollTop += y * dt * 1400; } }

  private show(e: El, back: (() => void) | null = null, focus: boolean | number = true) {
    this.leave?.(); this.leave = null; this.root.replaceChildren(e); this.back = back; this.tabStep = null; this.stick = null; this.root.querySelectorAll('.hints').forEach((x) => this.hints(x as El));
    if (typeof focus === 'number') this.nav.focus(this.nav.items()[focus]); else if (focus) this.focusFirst();
  }
  private focusFirst() { this.nav.focus(this.root.querySelector<El>('.main,[data-first]') ?? this.nav.items()[0]); }
  private btn(t: string, f: () => void, cls = '') { return h('button' + cls, { onclick: () => { this.a.click(); f(); } }, t); }
  /** Line of a big menu, with a small remark on the right. */
  private item(t: string, f: () => void, note = '', cls = '') { return h('button.item' + cls, { onclick: () => { this.a.click(); f(); } }, h('span', {}, t), note ? h('small', {}, note) : null); }
  private fullText() { return document.fullscreenElement ? 'Leave full screen' : 'Full screen'; }
  private full() { const b = this.item('', () => this.a.fullscreen(!document.fullscreenElement)); b.firstElementChild!.className = 'full'; b.firstElementChild!.textContent = this.fullText(); return b; }
  /** What the buttons do, with the names of the device in use. */
  private hints(e: El) {
    const pad = this.device === 'pad', g = (k: string) => h('kbd', { 'data-k': k }, k), t = e.dataset.tabs, one = !!e.dataset.only, parts: (El | string)[] = pad ? [g(label('P:B0')), 'Select', ...(one ? [] : [g(label('P:B1')), 'Back'])] : [g('Enter'), 'Select', ...(one ? [] : [g('Esc'), 'Back'])];
    if (t) parts.push(...(pad ? [g(label('P:B4')), g(label('P:B5')), t] : [g('Page up'), g('Page down'), t])); const x = pad ? e.dataset.pad : e.dataset.keys; if (x) for (const p of x.split('|')) { const [k, w] = p.split('='); parts.push(g(k), w); }
    e.replaceChildren(...parts);
  }
  /** Title, scrolling middle part and a footer that always stays visible. */
  private page(title: string, body: (El | null)[], o: { back?: () => void; foot?: El[]; cls?: string; tabs?: string; keys?: string; pad?: string; head?: El; focus?: boolean | number; only?: boolean; /** like back, when the page has its own button for it */ esc?: () => void } = {}) {
    const hints = h('div.hints'); if (o.tabs) hints.dataset.tabs = o.tabs; if (o.keys) hints.dataset.keys = o.keys; if (o.pad) hints.dataset.pad = o.pad; if (o.only) hints.dataset.only = '1';
    const foot = h('footer', {}, h('div.row', {}, ...(o.foot ?? []), o.back ? this.btn('Back', o.back) : null), hints), e = h('div.page' + (o.cls ?? ''), {}, h('header', {}, h('h2', {}, title), rule(), o.head ?? null), h('div.scroll', {}, ...body), foot);
    this.show(h('div.veil', {}, e), o.back ?? o.esc ?? null, o.focus ?? true); return e;
  }

  /** With a chapter: its key, its name and where it is. */
  loading(c?: Chapter) {
    const bar = h('i'), txt = h('div.step', {}, 'Loading'), a = c && ABOUT[c]; this.show(a ? h('div.load.floor', {}, fob(a.no, 'open'), h('div', {}, h('p', {}, `Chapter ${a.no}`), h('h1', {}, a.title), rule(), h('p.where', {}, a.place), h('div.bar', {}, bar), txt, this.houseNotice(c!))) : h('div.load', {}, h('h1', {}, 'Tolliver Deep'), rule(), h('div.bar', {}, bar), txt), null, false); return (t: number, m: string) => { bar.style.width = Math.round(t * 100) + '%'; txt.textContent = m; };
  }
  /** Something worth knowing, read while the floor is loading. */
  private houseNotice(c: Chapter): El | null {
    const st = this.store, known = st.p.done.includes(c) && (st.visit || st.p.ended), n = ((st.p.total.stays as number) || 0) + CHAPTERS.indexOf(c), t = known ? KNOWN[n % KNOWN.length] : HEADSET && c === 'laundry' ? KNOWN[2] /* no camera there */ : c === 'baths' && !this.s.diff ? CALM : NOTICES[c];
    if (HEADSET && t.includes('{')) return null; /* other buttons than on a gamepad */
    return h('div.notice', {}, h('b', {}, 'House notice'), h('span', {}, t.replace(/\{(\w+)\}/g, (_, f) => keyFor(this.s.binds, f as Fn, this.device === 'pad'))));
  }
  fail(msg: string) { this.show(h('div.veil', {}, h('div.page', {}, h('header', {}, h('h2', {}, 'The game could not start'), rule()), h('div.scroll', {}, h('p', {}, 'Try a current version of Chrome or Edge, and check that hardware acceleration is turned on in the browser settings.'), h('p.fine.err', {}, msg)))), null, false); }
  /** The driver restarted the graphics card: everything on it is gone, the saved game is not. */
  lost(again: () => void) { this.page('The graphics card restarted', [h('p', {}, 'Windows or the driver has restarted the graphics card, and the picture went with it. Your saved game is fine. Load the page again and choose Continue.')], { foot: [this.btn('Load again', again)] }); }
  /** First page: the browser allows sound and full screen only after a click or a key. */
  gate(done: () => void) {
    const p = h('p.press', {}, 'Click or press any key'), e = h('div.gate', {}, h('div.sign', {}, h('h1', {}, 'Tolliver Deep'), rule(), h('p', {}, 'Spa and Conference Hotel. Open all year.')), p); let over = false;
    const go = () => { if (over) return; over = true; clearInterval(t); removeEventListener('keydown', key, true); removeEventListener('click', go, true); this.a.click(); done(); }, key = (ev: KeyboardEvent) => { if (/^(F\d|Meta|Alt|Control)/.test(ev.key)) return; ev.preventDefault(); ev.stopPropagation(); go(); };
    const pressed = () => (navigator.getGamepads?.() ?? []).some((g) => g?.buttons.some((b) => b.pressed)); let was = pressed();
    const t = window.setInterval(() => { const now = pressed(); if (now && !was) { if ((navigator as any).userActivation?.hasBeenActive ?? true) go(); else p.textContent = 'The browser wants one click or key before it plays sound. After that the gamepad is enough.'; } was = now; }, 50);
    addEventListener('keydown', key, true); addEventListener('click', go, true); this.show(e, null, false);
  }

  /* ------------------------------------------------ title and pause */
  title() {
    const g = this.store.game, n = this.store.p.tags.length, me = () => this.title();
    this.show(h('div', {}, h('div.shade'), h('div.title', {}, h('h1', {}, 'Tolliver Deep'), rule(), h('p.sub', {}, '63 guests have gone missing in a hotel under the ice. The hotel says they are resting. It has also ordered a tug, and that is you.'),
      h('div.list', {}, g ? this.item('Continue', this.a.continueSaved, `Chapter ${ABOUT[g.chapter].no}, ${ABOUT[g.chapter].title}`, '.main') : null, this.item(g || this.store.p.ended ? 'New game' : 'Play', () => this.fresh(), '', g ? '' : '.main'),
        this.item('Chapters', () => this.chapters(me), this.store.p.done.length ? `${this.store.p.done.length} of ${CHAPTERS.length} done` : ''), n || this.store.stamped || this.store.p.acts.length || this.store.p.ended ? this.item('Your stay', () => this.stay(me), `${RANKS[rankOf(this.store.stamped)].name.toLowerCase()}, ${this.store.stamped} ${this.store.stamped === 1 ? 'stamp' : 'stamps'}`) : null,
        this.item('Options', () => this.options(me)), this.item('Extras', () => this.extras(me)), 'xr' in navigator && !location.pathname.endsWith('vr.html') ? this.item('Headset version', () => { location.href = 'vr.html'; }, 'Quest or SteamVR, standing') : null, this.full())), h('div.hints', { 'data-only': '1' })), null);
  }
  /** Difficulty before a new story. */
  private fresh() {
    const s = this.s, back = () => this.title(), g = this.store.game, st = this.store, mine = st.p.ended && (st.built().length > 0 || Object.keys(st.p.garage.tuned).length > 0), say = () => `Ship: ${ship ? 'as you have built it' : 'as delivered'}`; let ship = false;
    const own = mine ? this.btn(say(), () => { ship = !ship; own!.textContent = say(); }) : null;
    this.page('How would you like your stay?', [h('div.cards.four', {}, ...DIFFS.map((d, i) => h('button.card' + (i === s.diff ? '.main' : ''), { onclick: () => { this.a.click(); s.diff = i; this.save('diff'); this.a.play(ship); } }, h('b', {}, d.name), h('span', {}, d.blurb)))),
      h('p.fine', {}, 'You can change this at any time in the pause menu. The amount of ammunition is the same everywhere.'), g ? h('p.fine.warn', {}, `This replaces your saved game in chapter ${ABOUT[g.chapter].no}, ${ABOUT[g.chapter].title}. Your stars, best times and luggage tags stay.`) : null,
      h('p.fine', {}, 'Subtitles, text size, puzzle colors, aiming help and all keys can be changed under Options.')], { back, foot: [...(own ? [own] : []), this.btn('Options', () => this.options(() => this.fresh()))] });
  }
  pause(w: World | null = null, c: Chapter = 'arrivals') {
    const me = () => this.pause(w, c), st = w?.stats as any, a = this.a, hall = a.hall(), info: [string, string][] = w ? [['Goal', a.goal()], ['Difficulty', DIFFS[this.s.diff].name], ['Time', clock(w.time - (st.start ?? 0))], ['Shots on target', st.shots ? Math.round((100 * st.hits) / st.shots) + '%' : 'none fired'], ['Ships lost', String(st.deaths)]] : [];
    this.show(h('div.veil', {}, h('div.page.split', {}, h('header', {}, h('h2', {}, 'Paused'), rule()), h('div.scroll.two', {}, h('div.list', {}, this.item('Continue', a.resume, '', '.main'), this.item('Map', () => this.map(me)), hall ? null : this.item('Activities', () => this.activities(me), `${this.tried(c)} on this floor`), hall ? null : this.item('What was said', () => this.log(me)), a.doors() && !hall ? this.item('Door log', () => this.doorLog(me)) : null, HEADSET ? null : this.item('Take a postcard', a.photo), hall ? null : this.item('Back to the last checkpoint', () => this.sure('Back to the last checkpoint?', 'Everything since then is lost.', 'Go back', a.checkpoint, me)),
      hall ? this.item('Start again', () => this.sure('Start again?', 'You begin at round 1 with an empty bill.', 'Start again', a.restart, me)) : this.item('Start this chapter again', () => this.sure('Start this chapter again?', 'Your saved game goes back to the beginning of this chapter.', 'Start again', a.restart, me)), this.item('Options', () => this.options(me)), this.full(), this.item('Back to the title', a.title, hall ? 'this bill will not count' : 'your last checkpoint is saved')),
      h('div.slip', {}, h('p.no', {}, hall ? 'Overtime' : `Chapter ${ABOUT[c].no}`), h('h3', {}, hall ?? ABOUT[c].title), h('dl', {}, ...info.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])), ...this.standing(w, c, hall))), h('footer', {}, h('div.hints')))), () => void a.resume());
  }
  /** The six stamps of this floor as they stand right now. */
  private standing(w: World | null, c: Chapter, hall: string | null): El[] {
    if (!w || hall) return []; const st = this.store; return [h('p.still', {}, 'Stamps on this floor'), h('dl.standing', {}, ...standing(w, c, [...new Set([...st.p.tags, ...w.campaign.tags])], st.p.stamps[c], level(w)).flatMap((r) => [h('dt.' + r.state, {}, r.name), h('dd.' + r.state, {}, r.text)]))];
  }
  private sure(q: string, text: string, yes: string, f: () => void, back: () => void) { this.page(q, [h('p', {}, text)], { back, cls: '.small', foot: [this.btn(yes, f, '.main')] }); }
  private save(k: keyof Settings) { saveSettings(this.s); this.look(); this.a.changed(k); }

  /* ------------------------------------------------ options */
  options(back: () => void, tab: Tab = 'game', focus: boolean | number = true, scroll = 0, message = '') {
    const s = this.s, form = new Form(s, (k) => { if (k === 'speed' && s.boost < s.speed) s.boost = s.speed; if (k === 'boost' && s.speed > s.boost) s.speed = s.boost; form.refresh(); this.save(k); if (k === 'diff') { /* same for both menus */ } }, () => this.a.tick());
    const tabs = h('div.tabs', { role: 'tablist' }, ...TABS.map(([t, name]) => h('button.tab', { role: 'tab', 'aria-selected': String(t === tab), onclick: () => { this.a.click(); this.options(back, t); } }, name))), about = h('p.about', { role: 'status' }, message);
    const again = (m = '') => { const i = this.nav.items().indexOf(this.nav.at as any); saveSettings(s); this.help(); this.options(back, tab, i < 0 ? true : i, box.scrollTop, m); };
    const rows = h('div.opts', {}, ...optionRows(tab, form, s, (k) => this.save(k))); (rows.firstElementChild as El).dataset.first = '1';
    const e = this.page('Options', [rows, tab === 'controls' ? this.table(about, again) : null, tab === 'picture' ? h('p.fine', {}, this.a.info()) : null], { back, tabs: 'Other page', head: tabs, focus, foot: [this.btn(tab === 'controls' ? 'Restore the default controls' : 'Restore the defaults of this page', () => { if (tab === 'controls') { s.binds = defaultBinds(); for (const k of SENS) (s as any)[k] = (DEFAULTS as any)[k]; } else { const keep = { ...s }; for (const [k, v] of Object.entries(DEFAULTS)) if (PAGE[tab].includes(k as keyof Settings)) (s as any)[k] = v; for (const k of PAGE[tab]) if ((keep as any)[k] !== (s as any)[k]) this.a.changed(k); this.look(); } again('Everything on this page is back to the default.'); })] });
    const box = e.querySelector('.scroll') as El; e.querySelector('footer')!.before(about); if (scroll) box.scrollTop = scroll;
    e.addEventListener('focusin', (ev) => { const t = (ev.target as El).dataset?.about; about.textContent = t ?? ''; }); if (!message) about.textContent = this.nav.at?.dataset.about ?? ''; this.tabStep = (d) => { this.a.click(); this.options(back, TABS[(TABS.findIndex((t) => t[0] === tab) + d + TABS.length) % TABS.length][0]); };
  }
  /** Every function with its keys. */
  private table(msg: El, again: (m?: string) => void) {
    const s = this.s, table = h('table.binds');
    for (const [group, list] of GROUPS) {
      table.append(h('tr', {}, h('th', {}, group), h('th', {}, 'Key or mouse'), h('th', {}, 'Second key'), h('th', {}, 'Gamepad')));
      for (const [fn, name] of list) {
        const row = h('tr', {}, h('td', {}, name));
        s.binds[fn].forEach((code, i) => {
          const pad = i === 2, b = h('button.bind' + (code ? '' : '.none'), { 'aria-label': `${name}, ${['first key', 'second key', 'gamepad'][i]}: ${label(code) || 'not set'}` }, label(code) || 'not set');
          b.onclick = () => { this.a.click(); b.textContent = pad ? 'Press or move ...' : 'Press ...'; b.classList.add('wait'); msg.textContent = `${name}: ${pad ? 'press a button or move a stick' : 'press a key or a mouse button, or turn the wheel'}. Esc keeps the old one, Delete removes it.`; this.a.listen(pad ? 'pad' : 'key', (c) => { if (c === null) { again(); return; } const lost = bind(s.binds, fn, i, c); again(lost ? `${label(c)} is now used for "${name}". "${nameOf(lost)}" no longer has it.` : ''); }); };
          row.append(h('td', {}, b));
        });
        table.append(row);
      }
    }
    return h('div', {}, table, h('p.fine', {}, 'Esc always pauses. Joysticks and throttles work too: choose a field in the gamepad column and move them. You can smash crates by boosting through them.'));
  }

  extras(back: () => void) {
    const me = () => this.extras(back);
    this.page('Extras', [h('div.list', {}, this.item('Overtime', () => this.overtime(me), 'machines without end, the bill is your score', '.main'), this.item('Christmas flight', this.a.flight, 'the computer flies, you watch'), this.item('Frame rate test', this.a.bench, 'about two minutes'), this.item('Credits', () => this.credits(me)),
      this.item('Keep a copy of the saved game', () => { const u = URL.createObjectURL(new Blob([this.store.text()], { type: 'application/json' })), l = h('a', { href: u, download: 'tolliver-deep-save.json' }) as HTMLAnchorElement; l.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); }, 'as a file'),
      this.item('Load a saved game from a file', () => { const f = h('input', { type: 'file', accept: '.json,application/json' }) as HTMLInputElement; f.onchange = async () => { const t = await f.files?.[0]?.text(); if (t !== undefined) this.notice(this.store.take(t) ? 'The saved game is loaded.' : 'This file is not a saved game of Tolliver Deep.', () => this.title()); }; f.click(); })),
      this.store.kept ? null : h('p.fine.warn', {}, 'This browser does not let the game save anything, probably because of a private window. Keep a copy as a file before you close the page.')], { back });
  }
  /** The rooms for playing without the story, with the highest bill of each. */
  overtime(back: () => void) {
    const st = this.store, me = () => this.overtime(back);
    this.page('Overtime', [h('p', {}, 'The doors are locked and you have one ship. The machines come round after round, a few more each time. Whatever you break goes on the bill, and the highest bill wins. What you have built into your ship in the workshops comes along.'),
      h('div.list', {}, ...HALLS.map((x, i) => { const b = st.p.nights[x.id], open = st.isOpen(x.id); return this.item(open ? x.name : `Chapter ${ABOUT[x.id].no}`, () => { if (open) this.a.night(x.id); else this.notice(`This room opens with chapter ${ABOUT[x.id].no}.`, me); }, open ? (b ? `${credits(b.bill)}, round ${b.round}, ${DIFFS[b.diff].name}` : 'no bill yet') : 'not open yet', i ? '' : '.main'); })),
      h('p.fine', {}, `Difficulty: ${DIFFS[this.s.diff].name}. You can change it in the options.`)], { back });
  }
  notice(text: string, then: () => void) { this.page(text, [], { back: then, cls: '.small' }); }

  /* ------------------------------------------------ chapters, tags, credits */
  chapters(back: () => void) {
    const st = this.store, slip = h('div.slip'), tell = (c: Chapter) => {
      const a = ABOUT[c], b = st.p.best[c], open = st.isOpen(c), stars = st.p.stars[c];
      slip.replaceChildren(h('p.no', {}, `Chapter ${a.no}`), h('h3', {}, open ? a.title : 'No key for this floor yet'), open ? h('p', {}, a.place) : h('p', {}, 'Finish the chapter before it.'), h('dl', {}, ...(b ? [h('dt', {}, 'Best time'), h('dd', {}, `${clock(b.time)} on ${DIFFS[b.diff]?.name ?? ''}`), h('dt', {}, 'Bill'), h('dd', {}, credits(b.bill)), h('dt', {}, 'Your rating'), h('dd', {}, stars ? '★'.repeat(stars) + '☆'.repeat(5 - stars) : 'none'), h('dt', {}, 'Stamps'), h('dd', {}, `${ORDER.filter((id) => st.p.stamps[c]?.[id] !== undefined).length} of ${ORDER.length}`), h('dt', {}, 'Activities'), h('dd', {}, this.tried(c))] : [])));
    };
    const keys = CHAPTERS.map((c) => { const a = ABOUT[c], open = st.isOpen(c), b = h('button.key' + (open ? '' : '.shut') + (c === (st.game?.chapter ?? 'arrivals') ? '.main' : ''), { 'aria-label': open ? `Chapter ${a.no}, ${a.title}` : `Chapter ${a.no}, locked`, onfocus: () => tell(c), onclick: () => { this.a.click(); if (open) this.checkIn(c, () => this.chapters(back)); else tell(c); } }, fob(a.no, !open ? 'shut' : st.p.done.includes(c) ? 'done' : 'open'), h('span', {}, open ? a.title : '')); return b; });
    this.page('Key board', [h('div.board', {}, ...keys), slip], { back, cls: '.wide', foot: st.p.open.length < CHAPTERS.length ? [this.btn('Hand me all keys', () => this.sure('All keys?', 'You can then start any chapter, but the names alone give away parts of the story.', 'Hand them over', () => { st.openAll(); this.chapters(back); }, () => this.chapters(back)))] : [] });
    tell(st.game?.chapter ?? 'arrivals'); if (st.game) (slip as El).append(h('p.fine', {}, 'Playing a chapter from here does not touch your saved game.'));
  }
  /** Everything the player has earned, found and broken. Three pages with the same head. */
  private stayPage(tab: 'stamps' | 'acts' | 'tags' | 'account' | 'ledger' | 'cards', title: string, body: (El | null)[], back: () => void, cls = '', foot: El[] = []) {
    const list = [['stamps', 'Stamp card'], ['acts', 'Activities'], ['tags', 'Luggage tags'], ['account', 'Account'], ['ledger', 'Ledger'], ['cards', 'Postcards']] as const, open = (t: string) => (t === 'acts' ? this.activities(back) : t === 'tags' ? this.tagWall(back) : t === 'account' ? this.account(back) : t === 'ledger' ? this.ledger(back) : t === 'cards' ? this.cards(back) : this.stay(back)), at = list.findIndex((x) => x[0] === tab);
    const e = this.page(title, body, { back, foot, cls: '.wide' + cls, tabs: 'Other page', head: h('div.tabs', { role: 'tablist' }, ...list.map(([t, n]) => h('button.tab', { role: 'tab', 'aria-selected': String(t === tab), onclick: () => { this.a.click(); open(t); } }, n))) });
    this.tabStep = (d) => { this.a.click(); open(list[(at + d + list.length) % list.length][0]); }; return e;
  }
  /** The stamp card: one line for every chapter, one for the rooms of overtime. */
  stay(back: () => void) {
    const st = this.store, n = st.stamped, rank = rankOf(n), slip = h('div.slip'), cell = (c: Chapter, id: StampId, no: number) => { const d = st.p.stamps[c]?.[id]; return d === undefined ? h('i.hole') : stampArt(id, stampName(c, id), diffName(d), d, no * 11 + ORDER.indexOf(id)); };
    const head = (t: string, sub: string, ids: StampId[], c: Chapter, line: (id: StampId) => string) => slip.replaceChildren(h('p.no', {}, sub), h('h3', {}, t), h('ul.aims', {}, ...ids.map((id) => { const d = st.p.stamps[c]?.[id]; return h('li' + (d === undefined ? '' : '.on'), {}, h('b', {}, stampName(c, id)), h('span', {}, line(id) + (d === undefined ? '' : ` Done on ${diffName(d)}.`))); })));
    const rows = CHAPTERS.map((c) => { const a = ABOUT[c], open = st.isOpen(c); return h('button.stampline' + (open ? '' : '.shut') + (c === (st.game?.chapter ?? 'arrivals') ? '.main' : ''), { onfocus: () => (open ? head(a.title, `Chapter ${a.no}`, ORDER, c, (id) => aimOf(c, id)) : slip.replaceChildren(h('p.no', {}, `Chapter ${a.no}`), h('h3', {}, 'No key for this floor yet'), h('p', {}, 'Finish the chapter before it.'))), onclick: () => { this.a.click(); if (open) this.checkIn(c, () => this.stay(back)); } }, h('b', {}, open ? a.title : `Chapter ${a.no}`, st.p.wishes[c]?.length ? h('span.granted', { title: 'Special requests' }, ...wishesFor(c).map((w) => wishArt(w.id, st.p.wishes[c]!.includes(w.id) ? 'on' : ''))) : null), ...ORDER.map((id) => cell(c, id, a.no))); });
    const nights = HALLS.map((x, i) => { const open = st.isOpen(x.id); return h('button.stampline.nights' + (open ? '' : '.shut'), { onfocus: () => (open ? head(x.name, 'Overtime', ['five', 'ten'], x.id, (id) => aimOf(x.id, id)) : slip.replaceChildren(h('p.no', {}, 'Overtime'), h('h3', {}, 'Not open yet'), h('p', {}, `This room opens with chapter ${ABOUT[x.id].no}.`))), onclick: () => { this.a.click(); if (open) this.overtime(() => this.stay(back)); } }, h('b', {}, open ? x.name : `Chapter ${ABOUT[x.id].no}`), cell(x.id, 'five', 20 + i), cell(x.id, 'ten', 30 + i)); });
    this.stayPage('stamps', `${RANKS[rank].name}, ${n} of ${ALL} stamps`, [h('div.stampcard', {}, h('div.lines', {}, ...rows), h('div.lines.short', {}, h('h4', {}, 'Overtime'), ...nights)), h('div', {}, slip, h('p.fine', {}, ahead(n)), h('p.fine', {}, 'The color of the ink is the difficulty. A higher one goes on top.'))], back, '.staypage', this.shelf());
  }
  /** Which present of the house stands on the dashboard. One button that goes through all of them and through none. */
  private shelf(): El[] {
    const st = this.store, all = ['', ...st.gifts], name = (g: string) => 'On the dashboard: ' + (RANKS.find((r) => r.thing === g)?.label ?? 'nothing'); if (all.length < 2) return [];
    const b = this.btn(name(st.gift), () => { const g = all[(all.indexOf(st.gift) + 1) % all.length]; st.gift = g; b.textContent = name(g); this.a.gift(g); }); return [b];
  }
  /** All bills together. Nobody has ever asked for the money. */
  private account(back: () => void) {
    const t = this.store.p.total, n = (k: string) => (t[k] as number) || 0, rows = account(t), tb = h('table'), plural = (k: number, one: string, many: string) => `${k.toLocaleString('en-US')} ${k === 1 ? one : many}`;
    for (const [a, b, c] of rows) tb.append(h('tr', {}, h('td', {}, a), h('td', {}, b && Number(b).toLocaleString('en-US')), h('td', {}, credits(c)))); if (!rows.length) tb.append(h('tr', {}, h('td', {}, 'Nothing on this account yet'), h('td'), h('td', {}, credits(0)))); tb.append(h('tr.sum', {}, h('td', {}, 'Open balance'), h('td'), h('td', {}, credits(n('bill')))));
    const best = CHAPTERS.filter((c) => this.store.p.best[c]), info: [string, string][] = [['Chapters finished', String(n('stays'))], ['Overtime', plural(n('nights'), 'night', 'nights')], ['Time in flight', clock(n('time'))], ['Shots on target', n('shots') ? Math.round((100 * n('hits')) / n('shots')) + '%' : 'none fired'], ['Luggage tags', `${this.store.p.tags.length} of 63`], ['Spare parts', String(this.store.p.garage.parts)]];
    this.stayPage('account', 'Account', [h('div.paper.flat', { tabIndex: 0, 'data-first': '1' }, h('p.head', {}, h('b', {}, 'Tolliver Deep'), h('span', {}, 'Spa and Conference Hotel'), h('span', {}, 'All stays together')), tb, h('p.pay', {}, 'Payable on departure.')), h('div.slip', {}, h('p.no', {}, 'Guest file'), h('h3', {}, 'J. Marr'), h('dl', {}, ...info.flatMap(([k, v]) => [h('dt', {}, k), h('dd', {}, v)])), best.length ? h('dl.times', {}, ...best.flatMap((c) => { const b = this.store.p.best[c]!; return [h('dt', {}, ABOUT[c].title), h('dd', {}, `${clock(b.time)}, ${diffName(b.diff)}`)]; })) : null)], back);
  }
  /** A chapter from the key board or the stamp card. */
  /** The most expensive guests of all time, with the player somewhere in between. */
  private ledger(back: () => void) {
    const mine = (this.store.p.total.bill as number) || 0, at = placeOf(mine), list: (Entry & { me?: boolean })[] = [...LEDGER]; if (at) list.splice(at - 1, 0, { name: 'J. Marr', why: 'Flies indoors. Still in the house.', bill: mine, me: true });
    const tb = h('table.ledger', {}, ...list.map((e, i) => h('tr' + (e.me ? '.me' : ''), {}, h('td', {}, String(i + 1)), h('td', {}, e.name), h('td', {}, e.why), h('td', {}, credits(e.bill)))));
    this.stayPage('ledger', at ? `The ${at === 1 ? '' : nth(at) + ' '}most expensive guest` : 'The most expensive guests', [h('div.paper.flat', { tabIndex: 0, 'data-first': '1' }, h('p.head', {}, h('b', {}, 'Tolliver Deep'), h('span', {}, 'Not for display at reception')), tb, h('p.pay', {}, at === 1 ? 'The house would like to know when you are leaving.' : at ? `${credits(list[at - 2].bill - mine)} to the next place.` : 'You have not broken anything yet.'))], back, '.ledgerpage');
  }
  album = new Album();
  /** The last twelve postcards. */
  private cards(back: () => void) {
    const list = this.album.list, me = () => this.cards(back);
    this.stayPage('cards', list.length ? `Postcards, ${list.length}` : 'Postcards', [list.length ? h('div.album', {}, ...list.map((k, i) => h('button' + (i ? '' : '.main'), { title: ABOUT[k.c].title, onclick: () => { this.a.click(); this.kept(k, me); } }, h('img', { src: k.img, alt: 'Postcard from ' + ABOUT[k.c].title })))) : h('p', {}, HEADSET ? 'No postcards from the headset. Take them on the screen.' : 'No postcards yet. Pause during a flight and choose "Take a postcard". The last twelve are kept here.')], back);
  }
  /** One card from the album. */
  private kept(k: Kept, back: () => void) {
    const day = new Date(k.t), two = (n: number) => String(n).padStart(2, '0');
    this.page(`Postcard, ${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`, [h('img.postcard', { src: k.img, alt: '' })], { back, cls: '.wide', foot: [this.btn('Save as a file', () => download(k.img, k.c), '.main'), this.btn('Throw it away', () => { this.album.drop(k); back(); })] });
  }
  /** Fresh from the camera, in full size. */
  developed(c: Chapter, print: HTMLCanvasElement, another: () => void, back: () => void) {
    this.album.keep(c, print); const img = h('img.postcard', { src: print.toDataURL('image/jpeg', 0.93), alt: 'Postcard from ' + ABOUT[c].title }) as HTMLImageElement;
    this.page('Your postcard', [img], { esc: back, cls: '.wide', foot: [this.btn('Save as a file', () => download(img.src, c), '.main'), this.btn('Take another one', another), this.btn('Back', back), h('p.still', {}, 'A small copy is in the album, under "Your stay".')] });
  }
  private stayed: Stay = { wishes: [], race: false };
  /** A floor the player has finished before: what the house can do to make it different. The first time there is nothing to ask for. */
  /** Activities of one floor that were tried. */
  private tried(c: Chapter) { const l = activitiesOf(c); return `${l.filter((a) => this.store.p.acts.includes(a.id)).length} of ${l.length}`; }
  checkIn(c: Chapter, back: () => void) {
    const st = this.store; if (!st.p.done.includes(c)) { this.a.start(c); return; }
    const a = ABOUT[c], list = wishesFor(c).filter((w) => w.id !== 'film' || !HEADSET), o = this.stayed, flown = this.a.flown(c), had = st.p.wishes[c] ?? [], best = st.p.best[c], open = ORDER.filter((id) => st.p.stamps[c]?.[id] === undefined); o.wishes = o.wishes.filter((id) => list.some((w) => w.id === id)); if (flown === null) o.race = false;
    const box = (id: string, name: string, text: string, on: () => boolean, flip: () => void, off = false) => { const b: El = h('button.wish' + (off ? '.shut' : ''), { role: 'checkbox', 'aria-checked': String(on()), 'aria-disabled': String(off), onclick: () => { this.a.click(); if (off) return; flip(); b.setAttribute('aria-checked', String(on())); } }, h('i'), wishArt(id), h('span', {}, h('b', {}, name), h('small', {}, text))); return b; };
    const go = this.btn('Check in', () => this.a.start(c, { wishes: [...o.wishes], race: o.race }), '.main');
    this.page(`Check in, ${a.title}`, [h('div.form', {}, h('h3', {}, 'Special requests'), h('p', {}, 'You know this floor already. Tell us how you would like it this time.'), h('div.wishes', { role: 'group' }, ...list.map((w) => box(w.id, w.name, w.text, () => o.wishes.includes(w.id), () => { o.wishes = o.wishes.includes(w.id) ? o.wishes.filter((x) => x !== w.id) : [...o.wishes, w.id]; })),
      box('race', 'Race yourself', flown === null ? 'Fly this floor once from the first door to the last. That flight is recorded, and you can race it afterwards.' : `Your best flight, ${clock(flown)}, comes along as a ship you can see through.`, () => o.race, () => { o.race = !o.race; }, flown === null))),
      h('div.slip', {}, h('p.no', {}, `Chapter ${a.no}`), h('h3', {}, a.title), h('dl', {}, ...(best ? [h('dt', {}, 'Best time'), h('dd', {}, clock(best.time)), h('dt', {}, 'Bill'), h('dd', {}, credits(best.bill))] : []), h('dt', {}, 'Requests'), h('dd', {}, `${had.length} of ${list.length}`), h('dt', {}, 'Activities'), h('dd', {}, this.tried(c))), h('p.still', {}, open.length ? 'Stamps you do not have yet:' : 'All six stamps are on your card.'), open.length ? h('ul.aims', {}, ...open.map((id) => h('li', {}, h('b', {}, stampName(c, id)), h('span', {}, aimOf(c, id))))) : null)],
    { back, cls: '.wide.checkin', foot: [go] });
  }
  /** What there is to do in the house: three things on every floor, and what the guest file says about the ones that were tried. */
  activities(back: () => void) {
    const had = this.store.p.acts, n = had.length, all = ACTIVITIES.length, text = h('div.tagline', {}, h('b', {}, n === all ? 'The program is finished' : 'Three things to do on every floor'), h('span', {}, n === all ? 'We did not expect that.' : 'All included, except for what goes on your bill.')); let first = true;
    const rows = CHAPTERS.flatMap((c) => { const seen = this.store.isOpen(c); return [h('span.floor', {}, h('b', {}, ABOUT[c].title)), ...activitiesOf(c).map((a) => { const on = had.includes(a.id), e = h('button.act' + (on ? '.on' : seen ? '' : '.none') + (first ? '.main' : ''), { 'aria-label': seen || on ? `${a.name}, ${on ? 'done' : 'not yet'}` : 'not open yet', onfocus: () => text.replaceChildren(h('b', {}, seen || on ? a.name : 'Later'), h('span', {}, on ? `From the guest file: ${a.note}` : seen ? a.text : 'On a floor you have not seen yet.')) }, h('i'), h('b', {}, seen || on ? a.name : '')); first = false; return e; })]; });
    const e = this.stayPage('acts', `Activities, ${n} of ${all}`, [h('div.program', {}, ...rows)], back); e.querySelector('footer')!.before(text);
  }
  tagWall(back: () => void) {
    const got = new Set(this.store.p.tags), all: Tag[] = this.tags.length ? this.tags : Array.from({ length: 63 }, (_, i) => ({ id: 't' + i, name: '', room: '', line: '' })), text = h('div.tagline', {}, h('b', {}, 'Every guest has a name'), h('span', {}, 'Tags turn up in every chapter, mostly where nobody has a reason to fly.'));
    const cells = all.map((t, i) => { const on = got.has(t.id); return h('button.tag' + (on ? '' : '.none') + (i === 0 ? '.main' : ''), { 'aria-label': on ? t.name : 'not found yet', onfocus: () => text.replaceChildren(h('b', {}, on ? t.name : 'Not found yet'), h('span', {}, on ? `From the guest file: ${t.line}` : t.chapter && this.store.isOpen(t.chapter as Chapter) ? `Somewhere in ${ABOUT[t.chapter as Chapter]?.title ?? 'the hotel'}.` : 'On a floor you have not seen yet.')) }, h('i'), h('b', {}, on ? t.name : ''), h('span', {}, on ? 'Room ' + t.room : '')); });
    const e = this.stayPage('tags', `Luggage tags, ${got.size} of ${all.length}`, [h('div.wall', {}, ...cells)], back); e.querySelector('footer')!.before(text);
  }
  /** `roll`: moves by itself after the ending, with the names of the found guests first. It closes when it has reached the end and nobody is speaking any more. */
  credits(back: () => void, roll: { names: Tag[]; secs: number; busy(): boolean } | null = null) {
    const out: El[] = []; if (roll?.names.length) out.push(h('h3.big', {}, roll.names.length === 63 ? 'The guests, all of them' : 'Guests whose luggage you found'), ...roll.names.map((t) => h('p.guest', {}, h('b', {}, t.name), h('span', {}, 'Room ' + t.room)))); for (const block of (this.about || '# Tolliver Deep').split(/\n\s*\n/)) { const m = /^(#+)\s+(.*)/.exec(block.trim()), clean = (t: string) => t.replace(/\[([^\]]+)\]\((?:https?:\/\/)?([^)]+?)\/?\)/g, (_, a, b) => (a.toLowerCase() === b.toLowerCase() || roll ? a : `${a} (${b})`)).replace(/[*`]/g, ''); if (m) { out.push(h(m[1].length === 1 ? 'h3.big' : 'h3', {}, clean(m[2]))); const rest = block.trim().split('\n').slice(1).join('\n'); if (rest) out.push(h('p', {}, clean(rest))); } else if (!roll && out[out.length - 1]?.textContent === 'Voices' && /^\s*[-*] /.test(block)) out.push(h('div.cast', {}, ...block.trim().split('\n').map((l) => this.speaker(clean(l.replace(/^\s*[-*] /, '')))))); else if (/^\s*[-*] /.test(block)) out.push(h('ul', {}, ...block.split(/\n(?=\s*[-*] )/).map((l) => h('li', {}, clean(l.replace(/^\s*[-*] /, '').replace(/\n\s*/g, ' ')))))); else if (/^\|/.test(block.trim())) { const t = h('table'); for (const l of block.trim().split('\n')) { if (/^\|[\s:|-]+$/.test(l)) continue; t.append(h('tr', {}, ...l.replace(/^\||\|$/g, '').split('|').map((x) => h('td', {}, clean(x.trim()))))); } out.push(t); } else if (block.trim()) out.push(h('p', {}, clean(block.trim()))); }
    const e = this.page('Credits', [h('div.credits', {}, ...out)], { back, cls: roll ? '.roll' : '' }); if (roll) e.querySelector('footer button')!.textContent = 'Skip'; const box = e.querySelector('.scroll') as El;
    if (!roll) return; const guests = [...box.querySelectorAll<El>('.guest')].pop(), far = guests ? guests.offsetTop : 0, all = box.scrollHeight - box.clientHeight, v1 = far ? Math.max(18, Math.min(60, far / Math.max(8, roll.secs))) : 60; let y = 0, last = performance.now(), on = true, still = 0;
    const f = (t: number) => { if (!on) return; const d = Math.min(100, t - last) / 1000; last = t; if (Math.abs(box.scrollTop - y) > 30) y = box.scrollTop; y += d * (y < far ? v1 : 60) * (innerHeight / 900); box.scrollTop = y; if (y >= all) { still += d; if (still > 2.5 && !roll.busy()) { on = false; back(); return; } } requestAnimationFrame(f); }; requestAnimationFrame(f); this.leave = () => { on = false; };
  }

  /** One of the voices with its face, as the radio shows it. */
  private speaker(line: string): El {
    const [name, role = ''] = line.split(/, (.*)/), who = Object.keys(VOICES).find((k) => name.includes(VOICES[k].name.replace(/^Walburga /, ''))) ?? 'guest1', c = h('canvas') as HTMLCanvasElement; c.width = c.height = 200; drawFace(c.getContext('2d')!, who, { mouth: who === 'guest1' ? 0.5 : 0.12, t: 1.3, mood: 'ok' }); return h('div', {}, c, h('b', {}, name), h('span', {}, role));
  }

  /* ------------------------------------------------ map and log */
  map(back: () => void) {
    const d = this.a.map(); if (!d) { this.notice('There is no map of this floor.', back); return; }
    const c = h('canvas.mapc') as HTMLCanvasElement, names = h('div.names'), box = h('div.mapbox', {}, c, names); const legend = h('div.legend', {}, ...([['you', 'You'], ['goal', 'Goal'], ['shut', 'Locked door'], ['door', 'Door'], ['shop', 'Workshop'], ['tag', 'Tag you have seen']] as const).filter(([k]) => k === 'you' || d.marks.some((m) => m.kind === k)).map(([k, t]) => h('span.' + k, {}, t)));
    const e = this.page('Map', [box], { back, cls: '.mappage', keys: 'Mouse=Turn|Wheel=Closer', pad: 'Right stick=Turn|' + label('P:B7') + '=Closer', foot: [this.btn('Back to the ship', () => view.home(), '.main')] }); e.querySelector('footer')!.before(legend);
    const view = new MapView(c, names, d, this.s.calm); this.stick = (x, y, z, dt) => view.turn(x * dt * 2.4, y * dt * 1.8, z * dt); const stop = view.run(); this.leave = stop;
  }
  doorLog(back: () => void) { const { table, ours } = printout(this.a.doors() ?? []); for (const r of ours) r.classList.add('on'); this.page('Door log', [h('div.printout', {}, table)], { back, cls: '.wide.logsheet' }); }
  log(back: () => void) {
    const said = this.store.p.said, out: El[] = []; let ch = '';
    for (const l of said) { if (l.c !== ch) { ch = l.c; out.push(h('h3', {}, ABOUT[l.c].title)); } const v = voiceOf(l.who), e = h('button.said', { onclick: () => { if (!l.id || !this.a.replay(l.id)) this.a.tick(); } }, h('b', {}, v.name), h('span', {}, l.text)); (e.firstChild as El).style.color = v.color; out.push(e); }
    if (!said.length) out.push(h('p', {}, 'Nobody has said anything yet.')); else { (out[out.length - 1] as El).dataset.first = '1'; out.unshift(h('p.fine', {}, 'Select a line to hear it again.')); }
    this.page('What was said', out, { back, cls: '.logpage' }); const box = this.root.querySelector('.scroll'); if (box) box.scrollTop = box.scrollHeight;
  }

  /* ------------------------------------------------ a question in the story */
  /** Answers to choose from while everything waits. Works with keys 1 to 3, arrows, mouse wheel and gamepad, because the pointer is locked while flying. */
  ask(answers: string[], done: (i: number) => void) {
    let over = false; const pick = (i: number) => { if (over || i >= answers.length) return; over = true; removeEventListener('keydown', key, true); removeEventListener('wheel', wheel); removeEventListener('mousedown', press); this.a.click(); this.close(); done(i); };
    const key = (e: KeyboardEvent) => { const n = Number(/^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1] ?? 0), way = /^(ArrowUp|KeyW)$/.test(e.code) ? 'up' : /^(ArrowDown|KeyS)$/.test(e.code) ? 'down' : null, ok = /^(Enter|NumpadEnter|Space)$/.test(e.code); if (!n && !way && !ok) return;
      e.preventDefault(); e.stopPropagation(); if (n) pick(n - 1); else if (way) this.key(way); else if (!e.repeat && performance.now() - t0 > 350) pick(Math.max(0, this.nav.items().indexOf(this.nav.at as any))); } /* in flight the controls would swallow these keys */, wheel = (e: WheelEvent) => this.key(e.deltaY > 0 ? 'down' : 'up'), t0 = performance.now();
    const press = (e: MouseEvent) => { if (document.pointerLockElement && e.button === 0 && performance.now() - t0 > 350) { const i = this.nav.items().indexOf(this.nav.at as any); if (i >= 0) pick(i); } };
    this.show(h('div.asking', {}, ...answers.map((t, i) => h('button.item' + (i ? '' : '.main'), { onclick: () => { if (performance.now() - t0 > 350) pick(i); } }, h('kbd', {}, String(i + 1)), h('span', {}, t))), h('div.hints')), null);
    const hints = this.root.querySelector<El>('.hints')!; hints.dataset.only = '1'; this.hints(hints); addEventListener('keydown', key, true); addEventListener('wheel', wheel, { passive: true }); addEventListener('mousedown', press); this.leave = () => { over = true; removeEventListener('keydown', key, true); removeEventListener('wheel', wheel); removeEventListener('mousedown', press); };
  }

  /* ------------------------------------------------ workshop and bill */
  /** The bench. The first time on a floor there are two things to choose from, and only one is for the guest. After that, tuning for spare parts. The camera walks around the ship meanwhile. */
  workshop(o: { two: Choice[] | null; c: Campaign; take(id: string): void; tune(id: TuneId): boolean; done(): void }) {
    const more = () => this.tuning(o.c, o.tune, done, 'Back to the ship'), done = () => { this.a.parade(false); o.done(); }; this.a.parade(true); if (!o.two) { more(); return; }
    this.page('Workshop', [h('p.lead', {}, o.two.length > 1 ? 'Take one. The other one stays here.' : 'You already have the other one.'), h('div.cards', {}, ...o.two.map((u, i) => h('button.card.slipcard' + (i ? '' : '.main'), { onclick: () => { this.a.click(); o.take(u.id); more(); } }, icon(u.icon ?? 'ship'), h('b', {}, u.name), h('span', {}, u.what))))], { cls: '.shop', only: true });
  }
  /** Small jobs for spare parts: three steps for each system, the Magnum once it has been found. The Gauss gun is not on the list, on purpose. */
  private tuning(c: Campaign, build: (id: TuneId) => boolean, done: () => void, back: string, at: TuneId | null = null) {
    const ok = tunesOf(c).filter((t) => canTune(c, t.id) === 'ok'), first = at ?? ok[0]?.id ?? null, mine = Object.values(UPGRADES).flat().filter((u) => c.upgrades.includes(u.id));
    const rows = tunesOf(c).map((t) => { const l = levelOf(c, t.id), can = canTune(c, t.id), s = t.steps[l]; return h('button.tune' + (can === 'ok' ? '' : '.' + can) + (t.id === first ? '.main' : ''), { 'aria-disabled': String(can !== 'ok'), onclick: () => { if (!build(t.id)) { this.a.tick(); return; } this.a.sound('use_workshop', 0.8); this.tuning(c, build, done, back, t.id); } },
      icon(t.id), h('span', {}, h('b', {}, t.name, h('i.steps', { 'aria-label': `step ${l} of ${t.steps.length}` }, ...t.steps.map((_, i) => h('i' + (i < l ? '.on' : ''))))), h('small', {}, s ? s.what : 'Nothing left to do here.')), h('em', {}, s ? `${s.cost} parts` : 'done')); });
    const go = this.btn(back, done, first ? '' : '.main');
    this.page('Workshop', [h('div.form', {}, h('h3', {}, 'Small jobs', h('em', {}, `${c.parts} ${c.parts === 1 ? 'part' : 'parts'} in the crate`)), h('p', {}, 'Machines leave spare parts behind. Hit one with different weapons, and it leaves more.'), h('div.tunes', {}, ...rows),
      h('p.fine', {}, `${mine.length ? `Built in: ${mine.map((u) => u.name).join(', ')}. ` : ''}The Gauss gun is finished. Nothing to improve.`))], { cls: '.shop', foot: [go], esc: done });
  }
  /** The end of a chapter: the hotel bill, then the stars. */
  bill(w: World, c: Chapter = 'arrivals', o: { next?: () => void; answer?: (stars: number) => string; record?: boolean; /** false when somebody else has already asked */ stars?: boolean; /** overtime instead of a chapter */ hall?: { name: string; round: number }; /** back from another page, the stamps are dry */ again?: boolean } = {}) {
    const st = w.stats as any, rows = billRows(w), sum = billSum(w), best = o.hall ? this.store.p.nights[c] : undefined, t = Math.max(0, (st.end || w.time) - (st.start || 0)), acc = st.shots ? Math.round((100 * st.hits) / st.shots) : 0, tb = h('table');
    for (const [a, b, n] of rows) tb.append(h('tr', {}, h('td', {}, a), h('td', {}, b), h('td', {}, credits(n)))); if (!rows.length) tb.append(h('tr', {}, h('td', {}, 'Nothing broken, nobody hurt'), h('td'), h('td', {}, credits(0)))); tb.append(h('tr.sum', {}, h('td', {}, 'Total'), h('td'), h('td', {}, credits(sum))));
    const said = h('p.answer', { role: 'status' }), last = c === 'haul', next = o.hall ? this.btn('Once more', this.a.restart, '.go.main') : this.btn(o.next ? (last ? 'Continue' : 'Next chapter') : 'Back to the title', o.next ?? this.a.title, o.stars === false ? '.go.main' : '.go'), stars = h('div.stars', { role: 'group', 'aria-label': 'Rating' });
    const mark = (n: number) => [...stars.children].forEach((x, i) => x.classList.toggle('on', i < n)); let given = this.store.p.stars[c] ?? 0;
    for (let n = 1; n <= 5; n++) { const b = h('button.st' + (n === (given || 5) ? '.main' : ''), { 'aria-label': n + (n > 1 ? ' stars' : ' star'), onfocus: () => mark(n), onblur: () => mark(given), onclick: () => { this.a.click(); given = n; mark(n); this.store.rate(c, n); said.textContent = o.answer?.(n) ?? ''; this.nav.focus(next); } }, star()); stars.append(b); }
    mark(given); const guest = h('p.head', {}, h('b', {}, 'Tolliver Deep'), h('span', {}, 'Spa and Conference Hotel'), h('span', {}, `${o.hall ? 'Overtime, ' + o.hall.name : ABOUT[c].title}, ${DIFFS[(w as any).diffIndex ?? this.s.diff]?.name ?? ''}`), h('span', {}, o.hall ? `Round ${o.hall.round}, length of stay ${clock(t)}` : `Length of stay ${clock(t)}${o.record ? ', your best so far' : ''}`), h('span', {}, `Shots on target ${acc}%`));
    this.show(h('div.veil', {}, h('div.desk', {}, h('div.paper', {}, h('div.scroll', {}, guest, h('h2', {}, 'Your bill'), tb, h('p.pay', {}, this.store.news.climbed && !(o.hall && o.record) ? this.store.news.climbed : o.hall ? (o.record ? 'The highest bill this room has ever seen.' : best ? `The highest bill in this room is ${credits(best.bill)}, round ${best.round}.` : 'Please pay at reception before you leave.') : 'Please pay at reception before you leave.'), o.stars === false ? null : h('div.rate', {}, h('span', {}, 'How was your stay?'), stars), said), h('div.row', {}, next, o.hall ? null : this.btn(this.a.campaign().parts ? `Workshop, ${this.a.campaign().parts} parts` : 'Workshop', () => { this.a.parade(true); this.tuning(this.a.campaign(), this.a.tune, () => { this.a.parade(false); this.bill(w, c, { ...o, again: true }); }, 'Back to the bill'); }), o.hall ? null : this.btn('Play this chapter again', this.a.restart), o.next || o.hall ? this.btn('Back to the title', this.a.title) : null)), this.card(c, o.again))), null); this.press();
  }
  /** Beside the bill: what this stay has brought for the stamp card. */
  private card(c: Chapter, dry = false) {
    const { rows, fresh, before } = this.store.news, n = this.store.stamped, was = rankOf(before), now = rankOf(n), up = now > was && !dry ? RANKS[now] : null; if (!rows.length) return null; let k = 0;
    return h('div.stampslip', {}, h('h2', {}, 'Stamp card'), h('div.lines', {}, ...rows.map((r) => { const d = this.store.p.stamps[c]?.[r.id], isNew = !dry && fresh.includes(r.id), e = d === undefined ? h('i.hole') : stampArt(r.id, r.name, diffName(d), d, ABOUT[c].no * 11 + ORDER.indexOf(r.id)); if (isNew) { e.classList.add('fresh'); e.style.animationDelay = `${0.9 + k++ * 0.42}s`; }
      return h('div.aim' + (d === undefined ? '' : '.on'), {}, e, h('p', {}, h('b', {}, r.name), h('span', {}, r.ok || d === undefined ? r.got : `${r.got}, done before`), d === undefined ? h('small', {}, r.what) : null)); })),
      h('div.todo', {}, h('b', {}, 'Activities on this floor'), ...activitiesOf(c).map((a) => h('span' + (this.store.p.acts.includes(a.id) ? '.on' : ''), {}, h('i'), a.name))),
      h('p.sum' + (up ? '.up' : ''), up ? { style: `animation-delay:${1.2 + k * 0.42}s` } : {}, up ? `You are now ${up.as}. The house has put ${up.gift} on your dashboard.` : ahead(n)));
  }
  /** The sound of every new stamp, at the moment its animation hits the paper. */
  private press() {
    const all = [...this.root.querySelectorAll<HTMLElement>('.stamp.fresh')], t = all.map((_, i) => window.setTimeout(() => { this.a.sound('knock_leather', 0.9, 0.72); this.a.sound('knock_wood', 0.55, 0.9); }, 1060 + i * 420)); if (this.root.querySelector('.sum.up')) t.push(window.setTimeout(() => this.a.sound('tag', 0.9), 1300 + all.length * 420)); const old = this.leave; this.leave = () => { old?.(); t.forEach(clearTimeout); };
  }

  benchmark(text: string) { this.show(h('div.banner', {}, h('p', {}, text)), null, false); }
  result(r: BenchResult) {
    const f = (v: number, d = 1) => (v > 0 ? v.toFixed(d) : '?'), late = (v: number) => (v === 0 ? 'none' : (v * 100).toFixed(1) + '%'), t = h('table.res'); t.append(h('tr', {}, ...['Resolution', 'Average', 'Slowest 1%', 'Below 60 fps', 'CPU', 'GPU', 'Without limit'].map((x) => h('th', {}, x))));
    for (const p of r.rows) t.append(h('tr', {}, h('td', {}, p.name), h('td', {}, f(p.fps, 0) + ' fps'), h('td', {}, `${f(p.p99)} ms (longest ${f(p.max)})`), h('td', {}, late(p.late)), h('td', {}, f(p.cpu) + ' ms'), h('td', {}, f(p.gpu) + ' ms'), h('td', {}, p.room > 0 ? '~' + Math.round(p.room) + ' fps' : '?')));
    const b = h('button.main', { onclick: async () => { this.a.click(); const x = r.text(); let ok = false; try { await navigator.clipboard.writeText(x); ok = true; } catch { const a = h('textarea', { value: x }) as HTMLTextAreaElement; document.body.append(a); a.select(); ok = document.execCommand('copy'); a.remove(); } b.textContent = ok ? 'Copied' : 'Could not copy, please take a screenshot'; } }, 'Copy result');
    this.page('Frame rate test', [t, h('p.fine', {}, `${r.device}. ${r.api}. The browser draws at most ${r.refresh} frames per second on this monitor. "Without limit" is an estimate based on the CPU and GPU times.`)], { back: () => this.a.title(), foot: [b] });
  }
}
const PAGE: Record<Tab, (keyof Settings)[]> = {
  game: ['diff', 'aim', 'speed', 'boost', 'level', 'third', 'help', 'boostToggle', 'fireToggle'], picture: ['quality', 'target', 'fov', 'fullscreen', 'fps', 'api'], sound: ['volume', 'music', 'voice', 'effects', 'mono', 'captions'],
  reading: ['text', 'subs', 'subSize', 'subBack', 'faces', 'colors', 'shapes', 'calm', 'shake', 'sway'], controls: SENS,
};
