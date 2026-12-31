import { Bench } from './bench';
import { Flight } from './flight';
import { Festive } from './render/festive';
import { Arcade } from './audio/arcade';
import { Sound } from './audio/audio';
import { v3, Quat } from './core/math';
import { decodeBake, flatBake } from './level/bakefile';
import { hasFile, loadPack, dropPack, unzip } from './core/data';
import { nextChapter } from './level/chapters';
import type { ChapterId } from './level/types';
import { Cine } from './render/cine';
import { Gfx } from './render/gfx';
import { Governor, LADDER } from './render/governor';
import { LevelView } from './render/level-view';
import { Library } from './render/surfaces';
import { View } from './render/view';
import { SCENES, applyScene } from './scenes/index';
import { DIFFS, withSpeed } from './sim/config';
import { Campaign } from './sim/campaign';
import { Loaded, loadLevel, newWorld } from './sim/create';
import { World, noInput } from './sim/world';
import { ASKS, TAGS, beat, line } from './story/index';
import { Speech } from './story/speech';
import { Assist } from './ui/assist';
import { billSum } from './ui/bill';
import { Hud, $ } from './ui/hud';
import { h } from './ui/el';
import { Fn, keyFor, readLayout } from './ui/binds';
import { loadFonts } from './ui/fonts';
import { Controls, Action } from './ui/input';
import { Explorer, type MapData } from './ui/map';
import { Menus } from './ui/menus';
import { Store, type Hold } from './ui/save';
import { hooks } from './dev-hooks';
import { loadSettings, saveSettings } from './ui/settings';

declare const DEV: boolean;
const DT = 1 / 120;
type Mode = 'load' | 'gate' | 'title' | 'play' | 'pause' | 'scene' | 'end' | 'bench' | 'flight';
type Step = (t: number, m: string) => Promise<void>;
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

class Game {
  s = loadSettings(); g = new Gfx($<HTMLCanvasElement>('c')); gov = new Governor(this.g); snd = new Sound(); arcade = new Arcade(); view!: View; hud!: Hud; world!: World; mode: Mode = 'load'; menus: Menus; ctl: Controls; input = noInput(); bench: Bench | null = null; flight: Flight | null = null; store = new Store(); assist = new Assist();
  /** the loaded chapter */ id: ChapterId | null = null; data!: Loaded; lv: LevelView | null = null; lib!: Library; campaign = new Campaign();
  cine: Cine | null = null; private after: (() => void) | null = null; private hint = 0; private map: Explorer | null = null; private question: { n: number; pick(i: number): void } | null = null;
  private press = { alt: false, tow: false }; private acc = 0; private endT = 0; private cycleT = 0; private t0 = 0; private cpu = 0; private ms = 16.7; private starting = false;
  speech = new Speech({ voice: (id, place) => this.snd.voice(id, place), stop: () => this.snd.stopVoice(), fill: (t) => this.hud.fill(t) });

  constructor() {
    this.snd.volume = this.s.volume; this.snd.music = this.s.music; this.snd.speech = this.s.voice;
    this.menus = new Menus(this.s, {
      play: () => void this.story('arrivals', new Campaign(), true), continueSaved: () => void this.resumeSaved(), start: (c) => void this.visit(c),
      resume: () => void this.go(), restart: () => void this.again(), checkpoint: () => { this.world.backToCheck(); this.speech.clear(); void this.go(); }, title: () => void this.title(), bench: () => void this.test(), flight: () => void this.christmas(),
      changed: (k) => this.changed(k), click: () => { this.snd.start(); this.snd.play('ui'); }, tick: () => this.snd.play('ui', 0.3, 1.5), info: () => this.info(), fullscreen: (on) => this.fullscreen(on), listen: (k, f) => this.ctl.listen(k, f),
      replay: (id) => { const l = line(id); return !!l && !!this.snd.voice(id, l.place ?? 'radio'); }, map: () => this.mapData(), goal: () => this.hud.fill(this.world.goalText),
    }, this.store);
    this.menus.tags = TAGS; this.ctl = new Controls(this.g.canvas, this.s); this.ctl.onAction = (a) => this.action(a); this.ctl.onLost = () => this.pause(); void readLayout().then(() => this.menus.help());
    this.ctl.onDevice = (d) => this.menus.use(d); this.ctl.onStick = (x, y, z, dt) => this.menus.sticks(x, y, z, dt);
    this.ctl.onMenu = (k) => { if (this.question) this.choose(k); else if (this.mode === 'scene') { if (k === 'ok') this.skip(); } else this.menus.key(k); };
    this.store.watch(() => this.map?.text() ?? '');
    addEventListener('keydown', (e) => this.keys(e), true); addEventListener('pointerdown', () => { if (this.mode === 'scene') this.showSkip(); });
  }

  /** The loading screen stays alive between two steps. */
  private stepper(from = 0, to = 1): Step { const bar = this.menus.loading(); return async (t, m) => { bar(from + t * (to - from), m); await new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); requestAnimationFrame(() => c.port2.postMessage(0)); setTimeout(r, 120); }); }; }

  async boot() {
    const fonts = loadFonts(), step = this.stepper(); await fonts;
    await step(0.02, 'Starting the graphics');
    await this.g.init({ api: this.s.api }); this.g.app.autoRender = false;
    await step(0.05, 'Unpacking'); if (!(await loadPack('base'))) throw new Error('The folder "data" next to the start page is missing. Please unpack the whole zip file first and then open the start page from the unpacked folder.');
    const sounds = this.snd.prepare(); this.lib = new Library(this.g.device);
    this.view = new View(this.g, this.lib); await this.view.build((t, m) => step(0.05 + t * 0.12, m));
    this.hud = new Hud(this.view.dash); this.hud.keyName = (f) => keyFor(this.s.binds, f as Fn);
    this.speech.onStart.push((l) => { if (this.s.subs || !this.snd.has) this.hud.line(l.who, l.text); if (l.who === 'biscuit') this.view.dash.talk = l.secs; if (this.id && this.mode !== 'title') this.store.say({ c: this.id, who: l.who, text: l.text, id: l.id }); });
    this.speech.onEnd.push(() => { this.hud.hush(); this.view.dash.talk = 0; });
    await this.load('arrivals', (t, m) => step(0.17 + t * 0.75, m));
    addEventListener('resize', () => this.resize()); document.addEventListener('fullscreenchange', () => this.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    try { if (this.g.device.gpuProfiler) this.g.device.gpuProfiler.enabled = true; } catch { /* no GPU times then */ }
    const app = this.g.app; app.on('frameupdate', (ms: number) => { this.t0 = performance.now(); this.ms = ms; }); app.on('update', (dt: number) => this.frame(dt)); app.on('frameend', () => { this.cpu = performance.now() - this.t0; });
    await step(0.95, 'Loading the sounds'); await sounds; await step(0.98, 'Checking the monitor'); await this.countRefresh(); this.resize();
    this.world = newWorld(this.data, this.s.diff); this.view.start(this.world); this.mode = 'gate'; this.quality(); $('hud').hidden = true; app.autoRender = true; this.menus.gate(() => { this.snd.start(); void this.title(); });
  }

  /* ------------------------------------------------ chapters */
  /** Puts a chapter into the scene. The one before it goes first, so that both never share the memory. */
  private async load(id: ChapterId, step: Step) {
    if (this.id === id) return; const auto = this.g.app.autoRender; this.g.app.autoRender = false; this.speech.clear();
    if (this.lv) { this.view.leave(); this.lv.destroy(); this.lv = null; dropPack('level-' + this.id); }
    this.id = null; await step(0.01, 'Opening the doors'); await loadPack('level-' + id); this.data = loadLevel(id); const { level, nav } = this.data, b = level.b, name = id + '.light.gz';
    await step(0.06, 'Turning on the lights'); let bake = hasFile(name) ? decodeBake(await unzip(name)) : null;
    if (bake && bake.hash !== b.hash()) { console.warn('the light data does not match the level ' + id); if (bake.probes.length !== nav.p.length * 27 || bake.cubes.length !== level.zones.length * 6 * 64 * 64 * 3) bake = null; }
    const lv = new LevelView(this.g, this.lib, level, bake ?? flatBake(b.hash(), b.atlasW, b.atlasH, nav.p.length, level.zones.length), nav); await lv.build((t, m) => step(0.08 + t * 0.7, m)); this.lv = lv; this.view.enter(lv, id); this.id = id;
    const voices = this.snd.story(id); await this.warm(step); await voices; this.g.app.autoRender = auto;
  }
  private flying() { return withSpeed(this.s.speed, this.s.boost); }
  /** Starts a chapter with its opening sequence, or continues it at a checkpoint. */
  private async story(id: ChapterId, campaign: Campaign, fresh = false, from: { check: string; hold: Hold; stats: any; time: number; seen: string } | null = null) {
    if (this.starting) return; this.starting = true; this.snd.start(); void this.capture(); if (fresh) this.store.fresh(); this.mode = 'load'; $('hud').hidden = true; this.toy(false); this.speech.clear(); this.view.festive = null; this.bench = null; this.flight = null;
    try { await this.load(id, this.stepper()); } catch (e) { console.error(e); this.menus.fail(String((e as Error)?.message ?? e)); return; }
    this.snd.again(); this.campaign = campaign; if (!from) this.store.enter(id, campaign);
    const w = (this.world = newWorld(this.data, this.s.diff, 1 + Math.floor(Math.random() * 1e6), this.flying(), campaign)); w.clock = () => Date.now(); this.speech.world = w; this.map = new Explorer(this.data.solid.bvh, this.data.solid.zone, from?.seen ?? '');
    if (from) { w.time = from.time; if (from.stats) Object.assign(w.stats, from.stats); applyScene(id + '.intro', w); w.resume(from.check); const p = w.player, o = from.hold; p.shield = Math.max(60, o.shield); p.energy = Math.max(60, o.energy); p.ammo = o.ammo; p.hounds = o.hounds; p.lamp = o.lamp; if (o.kites !== undefined) (p as any).kites = o.kites; w.ev.length = 0; this.hud.reset(); this.hud.goal(w.goalText); } else this.hud.reset();
    this.view.start(w); this.quality(); this.acc = 0; this.endT = 0; this.starting = false; const intro = id + '.intro';
    if (!from && SCENES.has(intro)) { this.menus.close(); this.scene(intro, () => void this.go()); } else void this.go();
  }
  private async resumeSaved() { const g = this.store.game; if (!g) return; this.store.visit = false; this.s.diff = g.diff; await this.story(g.chapter, Campaign.from(g.campaign), false, g); }
  /** One chapter from the key board. The saved story is not touched. */
  private async visit(c: ChapterId) { this.store.visit = true; const e = this.store.p.entry[c]; await this.story(c, e ? Campaign.from(e) : new Campaign()); }
  private async again() { const id = this.id!, e = this.store.p.entry[id]; await this.story(id, e ? Campaign.from(e) : new Campaign()); }

  /** After the last goal of a chapter: closing sequence, bill, next chapter. */
  private finish() {
    const w = this.world, id = this.id!, show = () => {
      this.mode = 'end'; this.ctl.unlock(); $('hud').hidden = true; const record = this.store.done(w, id, billSum(w)), next = this.store.visit ? null : nextChapter(id)?.id;
      this.menus.bill(w, id, { record, next: next ? () => void this.story(next, this.campaign) : id === 'haul' && !this.store.visit ? () => { this.menus.credits(() => void this.title(), true); } : undefined, answer: (n) => { const l = beat('bill.star' + n)[0]; if (!l) return ''; this.speech.clear(); this.snd.voice(l, line(l)!.place ?? 'room'); return line(l)!.text; } });
    };
    if (SCENES.has(id + '.outro')) this.scene(id + '.outro', show); else show();
  }

  /* ------------------------------------------------ sequences and questions */
  scene(id: string, then: () => void) {
    const s = SCENES.get(id); if (!s) { console.warn('no sequence ' + id); then(); return; }
    this.mode = 'scene'; this.ctl.clear(); $('hud').hidden = false; document.body.classList.add('cine'); $('cine').hidden = false; this.hint = 0; $('cine').classList.remove('hint'); this.after = then; void this.capture();
    this.cine = new Cine(s, this.view, this.world, this.speech, {
      fade: (v) => { const e = $('fade'), t = v.toFixed(3); if (e.style.opacity !== t) e.style.opacity = t; },
      title: (text, sub) => { const c = $('card'); c.classList.toggle('on', text !== null); if (text !== null) { c.children[0].textContent = text; c.children[1].textContent = sub ?? ''; } },
      bars: (on) => { $('cine').hidden = !on; document.body.classList.toggle('cine', on); }, ask: (q, f) => this.ask(q, f), sound: (n) => this.snd.play(n), mouth: () => this.snd.mouth, secs: (l) => this.snd.secs(l),
    }, () => { this.cine = null; this.hud.hush(); const f = this.after; this.after = null; this.world.ev.length = 0; f?.(); });
  }
  private showSkip() { $('cine').classList.add('hint'); this.hint = 3; }
  /** The first press only shows how to skip, so that nobody loses a scene by accident. */
  private skip() { if (!this.cine) return; if (this.hint > 0) this.cine.skip(); else this.showSkip(); }
  /** A question with a few answers. Time stands still. */
  ask(id: string, done: (i: number) => void) {
    const box = $('ask'), list = ASKS[id] ?? []; if (!list.length) { console.warn('no answers for ' + id); done(0); return; }
    this.question = { n: 0, pick: (i) => { this.question = null; box.hidden = true; box.replaceChildren(); this.snd.play('ui'); done(i); } }; this.ctl.clear();
    box.replaceChildren(...list.map((t, i) => h('button', { onclick: () => this.question?.pick(i) }, h('b', {}, String(i + 1)), t))); box.children[0].classList.add('on'); box.hidden = false;
  }
  private choose(k: string) { const q = this.question, c = $('ask').children; if (!q) return; if (k === 'ok') { q.pick(q.n); return; } const d = k === 'up' || k === 'left' ? -1 : k === 'down' || k === 'right' ? 1 : 0; if (!d) return; c[q.n].classList.remove('on'); q.n = (q.n + d + c.length) % c.length; c[q.n].classList.add('on'); this.snd.play('ui', 0.3, 1.5); }
  private keys(e: KeyboardEvent) {
    if (this.question) { const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1], k = ({ ArrowUp: 'up', ArrowDown: 'down', KeyW: 'up', KeyS: 'down', Enter: 'ok', Space: 'ok', NumpadEnter: 'ok' } as Record<string, string>)[e.code]; if (n && +n <= $('ask').children.length) this.question.pick(+n - 1); else if (k && !e.repeat) this.choose(k); if (e.code !== 'Escape') { e.preventDefault(); e.stopPropagation(); } }
    else if (this.mode === 'scene' && !e.repeat) { if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.skip(); } else if (!/^F\d|Meta|Alt|Control/.test(e.code)) this.showSkip(); }
  }

  private mapData(): MapData | null {
    const w = this.world, m = this.map; if (!m || !this.data) return null; const p = w.player, marks: MapData['marks'] = [], aid = w.script.aid(), goal = aid?.go ?? aid?.shoot; if (goal) marks.push({ kind: 'goal', p: goal });
    for (const d of w.doors) marks.push({ kind: d.mode === 'locked' ? 'shut' : 'door', p: d.c });
    return { bvh: this.data.solid.bvh, seen: m.seen, zone: this.data.solid.zone, zones: this.data.level.zones.map((z, i) => ({ name: z.name, at: z.probe, on: i === w.zone })), me: { p: p.p, q: p.q }, marks };
  }

  /** Frame distance without any drawing shows the refresh rate of the monitor. */
  private countRefresh() { return new Promise<void>((done) => { const l: number[] = []; let last = 0; const f = (t: number) => { if (last) l.push(t - last); last = t; if (l.length < 45) requestAnimationFrame(f); else end(); }; const end = () => { this.gov.detect(l); done(); }; requestAnimationFrame(f); setTimeout(end, 2500); }); }
  /** Draws every kind of object and every zone once, so that no shader has to be built during play. */
  private async warm(step: Step) {
    const w = (this.world = newWorld(this.data, 1)); this.view.start(w); const o = { third: false, fov: 100, sway: false, shake: false }, p = w.player, zones = this.data.level.zones, S = this.data.level.start.p; let at = 0;
    const c = v3(S.x, S.y, S.z); p.p.copy(c); p.q.copy(Quat.look(v3(0, 0, -1))); p.lamp = true; let x = -6; for (const k of ['porter', 'gardener', 'head'] as const) { const e = w.spawn(k, v3(c.x + (x += 4), c.y, c.z - 16), 'warm'); w.fire('bolt', e.p, v3(0, 0, 1), false); } w.fire('hound', v3(c.x + 1, c.y - 1, c.z - 10), v3(0, 0, -1), true); w.fire('flare', v3(c.x + 2, c.y - 1, c.z - 10), v3(0, 0, -1), true);
    for (const e of w.enemies) e.step(DT); this.view.handle({ t: 'boom', p: v3(c.x, c.y, c.z - 14), size: 2, kind: 'machine' }, false); for (const e of w.ev) this.view.handle(e, false);
    const draw = async (third: boolean, m: string) => { this.view.frame(1 / 60, 0, { ...o, third }); this.g.app.renderNextFrame = true; await step(0.8 + 0.2 * Math.min(1, at++ / (zones.length * 2 + 2)), m); };
    await draw(false, 'Preparing the shaders'); await draw(true, 'Preparing the shaders'); w.enemies.length = 0; w.shots.length = 0;
    for (const z of zones) { p.p.copy(z.probe); for (const d of [v3(0, 0, -1), v3(0, 0, 1)]) { p.q.copy(Quat.look(d)); await draw(false, 'Preparing the shaders'); } }
  }

  resize() { this.g.resize(); this.gov.goal(this.s.target); }
  private info() { const d: any = this.g.device, c = this.g.canvas; return `${this.device()}, ${d.isWebGPU ? 'WebGPU' : 'WebGL 2'}, ${c.width} x ${c.height}, ${this.gov.refresh} Hz. Automatic quality aims for ${this.gov.target} fps. Reload the page after changing the graphics API.`; }
  private device() { const d: any = this.g.device, i = d.gpuAdapter?.info; return (i ? [i.vendor, i.architecture, i.description].filter(Boolean).join(' ') : d.unmaskedRenderer) || 'Unknown graphics card'; }

  private quality() { const q = this.s.quality; this.gov.enabled = q === 'auto'; this.gov.set(q === 'fast' ? 4 : q === 'full' ? 0 : this.gov.level); }
  private changed(k: string) {
    if (k === 'volume' || k === 'music' || k === 'voice') { this.snd.volume = this.s.volume; this.snd.music = this.s.music; this.snd.speech = this.s.voice; this.snd.levels(); }
    if (k === 'target') this.gov.goal(this.s.target); if (k === 'quality') this.quality(); if (k === 'diff' && this.mode === 'pause') { this.world.diff = DIFFS[this.s.diff]; this.world.diffIndex = this.s.diff; }
    if ((k === 'speed' || k === 'boost') && this.world && this.mode === 'pause') this.world.flight = this.flying();
    if (k === 'fullscreen' && !this.s.fullscreen && document.fullscreenElement) void document.exitFullscreen();
  }

  /** Menu item: also remembers the choice, otherwise the next "Continue" would switch it back. */
  private fullscreen(on: boolean) { this.s.fullscreen = on; saveSettings(this.s); if (on) void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { /* not allowed here */ }); else if (document.fullscreenElement) void document.exitFullscreen(); }

  /** The frame rate test and the Christmas flight keep the calculated sounds of the first version. */
  private toy(on: boolean) { if (on) { this.arcade.volume = this.s.volume; this.arcade.music = this.s.music; this.arcade.start(); this.arcade.levels(); this.snd.rest(); } else { this.arcade.rest(); if (this.snd.ctx) this.snd.start(); } }

  /** The title always shows the lobby. */
  async title() {
    if (this.starting) return; this.starting = true; this.toy(false); this.speech.clear(); this.snd.again(); this.bench = null; this.flight = null; this.view.festive = null; this.ctl.watching = false; this.store.visit = false; this.map = null; this.ctl.unlock(); $('hud').hidden = true;
    if (this.id !== 'arrivals') { this.mode = 'load'; await this.load('arrivals', this.stepper()); } this.starting = false;
    this.mode = 'title'; this.quality(); this.world = newWorld(this.data, this.s.diff); this.view.start(this.world); this.menus.title();
  }
  /** Full screen and mouse. Both need a click or key right before, so this runs before anything is loaded. */
  private async capture() {
    if (this.s.fullscreen && !document.fullscreenElement) { this.ctl.hush(true); try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await (navigator as any).keyboard?.lock?.(this.lockKeys()); } catch { this.ctl.hush(false); /* plays in the window then */ } }
    if (!this.ctl.locked) await this.ctl.lock();
  }
  async go() {
    if (this.starting) return; this.starting = true; this.snd.start(); this.ctl.clear(); await this.capture();
    this.menus.close(); $('hud').hidden = false; this.g.canvas.focus(); this.mode = 'play'; this.ctl.active = true; this.starting = false;
    setTimeout(() => { if (this.mode === 'play' && !this.ctl.locked) this.hud.note('Click to take control'); }, 700);
  }
  /** Keys the browser would otherwise take in full screen: Esc, and Ctrl combinations when Ctrl is a flight key. */
  private lockKeys() { const all = Object.values(this.s.binds).flat().filter((c) => /^(Key|Digit|Control|Tab|Space)/.test(c)); return all.some((c) => c.startsWith('Control')) ? ['Escape', ...all] : ['Escape']; }
  pause(open?: 'map' | 'log') { if (this.mode !== 'play' || this.question) return; this.mode = 'pause'; this.ctl.unlock(); $('hud').hidden = true; const back = () => void this.go(); if (open === 'map') this.menus.map(back); else if (open === 'log') this.menus.log(back); else this.menus.pause(this.world, this.id!); }
  private async lobby() { if (this.id !== 'arrivals') { this.mode = 'load'; await this.load('arrivals', this.stepper()); } }
  async test() { await this.lobby(); this.toy(true); this.gov.enabled = false; this.mode = 'bench'; $('hud').hidden = true; this.menus.benchmark('Preparing the test'); const run = async () => { if (this.s.fullscreen && !document.fullscreenElement) { try { await document.documentElement.requestFullscreen(); } catch { /* window */ } } await pause(400); this.resize(); this.bench = new Bench(this.g, this.data, (w) => { this.world = w; this.view.start(w); this.acc = 0; }); this.menus.benchmark(this.bench.label); }; void run(); }

  /** The computer flies the route of the frame rate test through a decorated hotel. */
  async christmas() {
    await this.lobby(); this.toy(true); this.mode = 'flight'; $('hud').hidden = true; this.menus.benchmark('Hanging up the lights');
    if (this.s.fullscreen && !document.fullscreenElement) { try { await document.documentElement.requestFullscreen(); } catch { /* window */ } }
    await pause(300); if ((this.mode as Mode) !== 'flight') return; this.resize(); this.view.festive = new Festive(this.data.level); this.ctl.watching = true;
    this.flight = new Flight(this.data, (w) => { this.world = w; this.view.start(w); this.acc = 0; }); this.menus.benchmark(`Christmas flight. ${keyFor(this.s.binds, 'view')} changes the view, Esc brings you back.`); setTimeout(() => { if (this.mode === 'flight') this.menus.close(); }, 5000);
  }

  private action(a: Action) {
    const s = this.s, w = this.world, p = w?.player;
    if (a === 'pause') { if (this.mode === 'play') this.pause(); else if (this.mode === 'bench' || this.mode === 'flight') void this.title(); else if (!this.menus.escape() && this.mode === 'pause') void this.go(); return; }
    if (this.mode === 'flight' && a === 'view') s.third = !s.third;
    if (this.mode !== 'play' || this.question) return;
    switch (a) {
      case 'gun1': w.select('cutter'); break; case 'gun2': w.select('gauss'); break;
      case 'cycle': if (performance.now() - this.cycleT > 160) { this.cycleT = performance.now(); w.select(p.gun === 'cutter' ? 'gauss' : 'cutter'); } break;
      case 'view': s.third = !s.third; saveSettings(s); break; case 'lamp': p.lamp = !p.lamp; this.snd.play('select', 0.6, 0.8); break; case 'flare': w.flare(); break;
      case 'kite': this.press.alt = true; break; case 'tow': this.press.tow = true; break;
      case 'map': this.pause('map'); break; case 'log': this.pause('log'); break;
      case 'crumbs': w.showWay(); this.hud.note('Follow the crumbs'); this.snd.play('goal', 0.7, 1.25); break; case 'help': s.help = !s.help; saveSettings(s); break; case 'fps': s.fps = !s.fps; saveSettings(s); break;
    }
  }

  private frame(dt: number) {
    if (this.mode === 'load' || !this.lv) return; const w = this.world, s = this.s, m = this.mode, gpu = this.g.device.gpuProfiler?.frameTime ?? 0;
    if (m !== 'bench' || !this.bench) this.gov.frame(this.ms, this.cpu, gpu); else this.gov.frame(this.ms, this.cpu, gpu);
    if (m !== 'play' || this.question) this.ctl.menu(); if (m !== 'bench' && m !== 'flight' && m !== 'pause') this.speech.frame(dt);
    if (m === 'title' || m === 'gate') this.view.title(dt, 52);
    else if (m === 'scene') { if (this.hint > 0 && (this.hint -= dt) <= 0) $('cine').classList.remove('hint'); if (!this.question) this.cine?.frame(dt); this.view.frame(dt, 0, s); this.drain(); this.hud.frame(dt, w, true, false); }
    else if (m === 'bench') {
      const b = this.bench; if (!b) this.view.title(dt, 52); else {
        if (b.frame(this.ms, this.cpu, gpu)) { this.menus.benchmark(b.label); }
        if (b.done) { this.menus.result(b.result(this.device(), this.g.api === 'webgpu' ? 'WebGPU' : 'WebGL 2', this.gov.refresh)); this.bench = null; this.world = newWorld(this.data, s.diff); this.view.start(this.world); this.mode = 'title'; this.toy(false); this.quality(); return; }
        this.run(dt, () => b.input()); this.view.frame(dt, this.acc, { third: false, fov: s.fov, sway: true, shake: true });
      }
    } else if (m === 'flight') {
      const f = this.flight; if (!f) this.view.title(dt, 52); else { f.frame(dt); this.run(dt, () => f.input()); this.view.frame(dt, this.acc, s); }
    } else if (m === 'play') {
      // mouse first: the picture of this very frame already shows the new direction
      const l = this.ctl.poll(this.input); this.input.alt = this.press.alt; this.input.tow = this.press.tow; this.press.alt = this.press.tow = false; if (this.question) { Object.assign(this.input, noInput()); l.yaw = l.pitch = l.roll = 0; } this.assist.apply(w, this.input, l, dt, s, this.ctl.device); this.map?.look(w.player.p, dt); w.look(l.yaw, l.pitch, l.roll); w.turn(this.input, dt, s.level && !s.mouseRoll); this.run(dt, () => this.input);
      this.view.frame(dt, this.acc, s); this.hud.frame(dt, w, s.third, s.help); if (w.done && (this.endT += dt) > 2.4) this.finish();
    } else this.view.frame(m === 'pause' ? 0 : dt, 0, s);
    const i = this.input; (m === 'bench' || m === 'flight' ? this.arcade : this.snd).frame(dt, w, m === 'play' || (m === 'flight' && !!this.flight), Math.min(1, Math.hypot(i.fwd, i.side, i.lift)));
    const c = this.g.canvas, q = this.g.q.scale; this.hud.perf(this.ms, this.gov, s.fps && (m === 'play' || (m === 'bench' && !!this.bench)), `${Math.round(c.width * q)} x ${Math.round(c.height * q)}`, this.g.api === 'webgpu' ? 'WebGPU' : 'WebGL 2');
  }
  private run(dt: number, input: () => import('./sim/world').Input) {
    const w = this.world; this.acc += Math.min(dt, 0.1); while (this.acc >= DT) { this.acc -= DT; w.step(DT, input()); }
    this.drain();
  }
  /** Hands everything that has happened to the picture, the sound and the texts. */
  private drain() {
    const w = this.world, list = w.ev; w.ev = [];
    for (const e of list) {
      this.view.handle(e, this.s.shake); if (this.mode === 'bench') continue; if (this.mode === 'flight') { this.arcade.handle(e, w); continue; } this.snd.handle(e, w);
      this.ctl.feel(e, w.player.p); if (e.t === 'say') this.speech.say(e.id, e.place); else if (e.t === 'ask') this.ask(e.id, (i) => w.answer(i)); else if (e.t === 'scene') { if (this.mode === 'play') this.scene(e.id, () => void this.go()); else applyScene(e.id, w); } else if (e.t === 'check') { this.store.check(w, this.id!, e.name); } else if (e.t === 'dead') this.speech.clear();
      else if (e.t === 'goal') this.hud.goal(e.text); else if (e.t === 'hurt') this.hud.hurt(e.d, w.player.q, e.dmg); else if (e.t === 'empty') this.hud.note(e.gun === 'cutter' ? 'Cutter is recharging' : 'Out of ammunition');
      else if (e.t === 'pickup') this.hud.note({ ammo: 'Gauss ammunition +150', hound: 'Hound missiles +8', shield: 'Shield +25', energy: 'Energy and boost full', kite: 'Kite +1' }[e.kind] ?? '');
    }
  }
}

const game = new Game(); void LADDER;
if (DEV) hooks(game);
game.boot().catch((e) => { console.error(e); game.menus.fail(String(e?.message ?? e)); });
