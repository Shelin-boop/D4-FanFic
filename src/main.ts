import { Ghost } from './render/ghost';
import { grant } from './sim/requests';
import { FILMS, LENSES, Lens } from './sim/lens';
import { Flights, Race, Recorder } from './sim/trace';
import { tune } from './sim/tuning';
import { grain } from './ui/art';
import type { Stay } from './ui/menus';
import * as pc from 'playcanvas';
import about from '../docs/credits.md';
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
import * as finds from './render/finds-models';
import { Gfx, fresh } from './render/gfx';
import { Governor, LADDER } from './render/governor';
import { LevelView } from './render/level-view';
import { Library } from './render/surfaces';
import { View } from './render/view';
import { SCENES, applyScene } from './scenes/index';
import { CREDITS, TITLE } from './scenes/title';
import { DIFFS, withSpeed } from './sim/config';
import { HALLS, Overtime, overtime, type Hall } from './sim/overtime';
import { Campaign } from './sim/campaign';
import { DT, advance } from './sim/advance';
import { Loaded, loadLevel, newWorld } from './sim/create';
import { ACTIVITIES, type Activity, attended } from './sim/activities';
import { Finds } from './sim/finds';
import { TAG_PARTS } from './sim/tuning';
import { Kite } from './sim/kite';
import type { Speaker } from './sim/events';
import { SHIPS } from './sim/ships';
import { World, noInput } from './sim/world';
import { ASKS, TAGS, beat, line } from './story/index';
import { Speech, reading } from './story/speech';
import { Assist } from './ui/assist';
import { billSum, credits } from './ui/bill';
import { Hud, $ } from './ui/hud';
import { Fn, keyFor, label, readLayout } from './ui/binds';
import { DoorLog } from './ui/doorlog';
import { loadFonts } from './ui/fonts';
import { Controls, Action } from './ui/input';
import { Explorer, type MapData } from './ui/map';
import { Menus } from './ui/menus';
import { Finder, print, snapshot } from './ui/postcard';
import { Store, restore, type SavedGame } from './ui/save';
import { hooks } from './dev-hooks';
import { loadSettings, saveSettings } from './ui/settings';

declare const DEV: boolean;
const BISCUIT: Speaker = 'biscuit';
const HEADSET = /vr\.html$/.test(location.pathname);
type Mode = 'load' | 'gate' | 'title' | 'play' | 'pause' | 'scene' | 'end' | 'bench' | 'flight' | 'photo';
type Step = (t: number, m: string) => Promise<void>;
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

class Game {
  s = loadSettings(); g = new Gfx($<HTMLCanvasElement>('c')); gov = new Governor(this.g); snd = new Sound(); arcade = new Arcade(); view!: View; hud!: Hud; world!: World; mode: Mode = 'load'; menus: Menus; ctl: Controls; input = noInput(); bench: Bench | null = null; flight: Flight | null = null; /** overtime in this room */ private hall: Hall | null = null; store = new Store(); assist = new Assist();
  /** the loaded chapter */ id: ChapterId | null = null; /** the graphics card has everything of it, see warm() */ private ready = false; data!: Loaded; lv: LevelView | null = null; lib!: Library; campaign = new Campaign();
  cine: Cine | null = null; private after: (() => void) | null = null; private hint = 0; private map: Explorer | null = null; private question = false; private finds: Finds | null = null; private shown = ''; private keysShown = ''; private at = new pc.Vec3(); private log = new DoorLog($('hud'), () => this.snd.play('ui', 0.2, 1.7));
  private squeak = 0;
  /** how the running chapter is flown again, see Menus.checkIn */ private stay: Stay = { wishes: [], race: false }; private plea = { over: false }; /** the camera for postcards, while it is out */ private lens: Lens | null = null; private finder: Finder | null = null; private printing = false; private flights = new Flights(); private rec: Recorder | null = null; private race: Race | null = null; private ghost: Ghost | null = null;
  private press = { alt: false, tow: false }; private acc = 0; private endT = 0; private cycleT = 0; private t0 = 0; private cpu = 0; private ms = 16.7; private starting = false;
  speech = new Speech({ voice: (id, place) => this.snd.voice(id, place), stop: () => this.snd.stopVoice(), fill: (t) => this.hud.fill(t) });

  constructor() {
    this.volumes();
    this.menus = new Menus(this.s, {
      play: (ship) => { const k = new Campaign(); if (ship) { k.upgrades = this.store.built(); this.store.equip(k); } void this.story('arrivals', k, true); }, continueSaved: () => void this.resumeSaved(), start: (c, o) => void this.visit(c, o), flown: (c) => this.flights.time(c), campaign: () => this.world.campaign, parade: (on) => { this.view.parade = on && !HEADSET ? performance.now() : null; /* nobody moves the eyes of somebody who wears a headset */ }, tune: (id) => { if (!tune(this.world.campaign, id)) return false; this.store.keep(this.world.campaign); return true; },
      resume: () => void this.go(), restart: () => void this.again(), checkpoint: () => { this.world.backToCheck(); this.speech.clear(); void this.go(); }, title: () => void this.title(), bench: () => void this.test(), flight: () => void this.christmas(), night: (c) => void this.night(c), hall: () => this.hall?.name ?? null,
      changed: (k) => this.changed(k), photo: () => void this.photo(), gift: (n) => { this.view.gift = n; if (n === 'duck' || n === 'deskbell') this.snd.play('use_' + n, 0.5); }, sound: (n, v, x) => void this.snd.play(n, v, x), click: () => { this.snd.start(); this.snd.play('ui'); }, tick: () => this.snd.play('ui', 0.3, 1.5), info: () => this.info(), fullscreen: (on) => this.fullscreen(on), listen: (k, f) => this.ctl.listen(k, f),
      replay: (id) => { const l = line(id); return !!l && !!this.snd.voice(id, l.place ?? 'radio'); }, map: () => this.mapData(), goal: () => this.hud.fill(this.world.goalText), doors: () => (this.campaign.facts.doorlog ? this.campaign.doors : null),
    }, this.store);
    this.menus.tags = TAGS; this.menus.about = about; this.ctl = new Controls(this.g.canvas, this.s); this.ctl.onAction = (a) => this.action(a); this.ctl.onLost = () => (this.mode === 'photo' ? this.pack() : this.pause()); void readLayout().then(() => this.menus.help());
    this.ctl.onDevice = (d) => { this.menus.use(d); this.keysShown = ''; }; this.ctl.onStick = (x, y, z, dt) => this.menus.sticks(x, y, z, dt);
    this.ctl.onMenu = (k) => { if (this.mode === 'scene' && !this.question) { if (k === 'ok') this.skip(); else this.showSkip(); } else this.menus.key(k); };
    this.store.watch(() => this.map?.text() ?? '');
    addEventListener('keydown', (e) => this.keys(e), true); addEventListener('pointerdown', () => { if (this.mode === 'scene') this.showSkip(); });
  }

  /** The loading screen stays alive between two steps. */
  private stepper(chapter?: ChapterId, from = 0, to = 1): Step { const bar = this.menus.loading(chapter); return async (t, m) => { bar(from + t * (to - from), m); await new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); requestAnimationFrame(() => c.port2.postMessage(0)); setTimeout(r, 120); }); }; }

  async boot() {
    const fonts = loadFonts(), step = this.stepper(); await fonts;
    await step(0.02, 'Starting the graphics');
    await this.g.init({ api: this.s.api }); this.g.app.autoRender = false;
    await step(0.05, 'Unpacking'); if (!(await loadPack('base'))) throw new Error('The folder "data" next to the start page is missing. Please unpack the whole zip file first and then open the start page from the unpacked folder.');
    const sounds = this.snd.prepare(); this.lib = new Library(this.g.device);
    this.view = new View(this.g, this.lib); await this.view.build((t, m) => step(0.05 + t * 0.12, m));
    this.hud = new Hud(this.view.dash); this.hud.s = this.s; this.hud.keyName = (f) => this.key(f as Fn); this.hud.mouth = () => (this.snd['voices']?.talking ? this.snd.mouth : null);
    this.speech.onStart.push((l) => {
      const guest = /^guest\.(\d+)$/.exec(l.id)?.[1], name = guest ? TAGS.find((t) => t.id === guest)?.name : undefined; this.hud.line({ ...l, name }); if (l.id === 'switchboard.log.1') this.campaign.facts.doorlog = 1; if (this.log.open || this.s.text >= 1.3) this.log.line(l.id, this.campaign.doors, this.s.calm);
      if (this.id && !guest && !this.hall && this.mode !== 'title') this.store.say({ c: this.id, who: l.who, text: l.text, id: l.id });
    });
    this.speech.onEnd.push(() => { this.hud.end(); this.view.dash.talk = 0; });
    this.quality(); await this.load('arrivals', (t, m) => step(0.17 + t * 0.75, m), !HEADSET);
    addEventListener('resize', () => this.resize()); document.addEventListener('fullscreenchange', () => this.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    try { if (this.g.device.gpuProfiler) this.g.device.gpuProfiler.enabled = true; } catch { /* no GPU times then */ }
    this.g.device.once('devicelost', () => { this.g.app.autoRender = false; this.lv = null; this.ctl.unlock(); this.speech.clear(); this.menus.lost(() => location.reload()); });
    const app = this.g.app; app.on('frameupdate', (ms: number) => { this.t0 = performance.now(); this.ms = ms; }); app.on('update', (dt: number) => this.frame(dt)); app.on('frameend', () => { this.cpu = performance.now() - this.t0; });
    await step(0.95, 'Loading the sounds'); await sounds; await step(0.98, 'Checking the monitor'); await this.countRefresh(); this.resize();
    this.world = this.idle(); this.view.start(this.world); this.outdoors(true); this.mode = 'gate'; this.quality(); $('hud').hidden = true; let drawn = 0; app.on('frameend', () => { drawn++; }); app.autoRender = true;
    for (let i = 0; i < 90 && drawn < 3 && !document.hidden; i++) await step(0.99, 'Cleaning the window'); // the first picture of the moon takes longer, nobody has to watch that
    this.menus.gate(() => { this.snd.start(); if (this.s.fullscreen && !document.fullscreenElement) void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { /* only after a click or a key */ }); void this.title(); });
  }

  /* ------------------------------------------------ chapters */
  /** Puts a chapter into the scene. The one before it goes first, so that both never share the memory.
      `later`: only the title needs it, so the graphics card gets the rest when somebody wants to fly there. */
  private async load(id: ChapterId, step: Step, later = false) {
    if (this.id === id) { if (this.ready || later) return; const auto = this.g.app.autoRender; this.g.app.autoRender = false; this.speech.clear(); await this.warm(step, 0); this.ready = true; this.g.app.autoRender = auto; return; }
    const auto = this.g.app.autoRender; this.g.app.autoRender = false; this.speech.clear();
    if (this.lv) { this.view.leave(); this.lv.destroy(); this.lv = null; dropPack('level-' + this.id); }
    this.id = null; this.ready = false; const part = later ? 0.9 : 0.5; await step(0.01, 'Opening the doors'); await loadPack('level-' + id); this.data = loadLevel(id); const { level, nav } = this.data, b = level.b, name = id + '.light.gz';
    await step(0.06, 'Turning on the lights'); let bake = hasFile(name) ? decodeBake(await unzip(name)) : null;
    if (bake && bake.hash !== b.hash()) { console.warn('the light data does not match the level ' + id); if (bake.probes.length !== nav.p.length * 27 || bake.cubes.length !== level.zones.length * 6 * 64 * 64 * 3) bake = null; }
    const lv = new LevelView(this.g, this.lib, level, bake ?? flatBake(b.hash(), b.atlasW, b.atlasH, nav.p.length, level.zones.length), nav); await lv.build((t, m) => step(0.08 + t * part, m)); this.lv = lv; this.view.enter(lv, id); this.view.put('tag', finds.tag()); this.view.put('bench', finds.bench()); this.id = id;
    const voices = this.snd.story(id); if (!later) { await this.warm(step, 0.6); this.ready = true; } await voices; this.g.app.autoRender = auto;
  }
  private flying() { return withSpeed(this.s.speed, this.s.boost); }
  /** Starts a chapter with its opening sequence, or continues it at a checkpoint. */
  private async story(id: ChapterId, campaign: Campaign, fresh = false, from: SavedGame | null = null, hall: Hall | null = null) {
    if (this.starting) return; this.starting = true; this.hall = hall; this.outdoors(false); this.snd.start(); void this.capture(); if (fresh) this.store.fresh(); this.mode = 'load'; $('hud').hidden = true; this.toy(false); this.speech.clear(); this.view.festive = null; this.bench = null; this.flight = null;
    try { await this.load(id, this.stepper(id)); } catch (e) { console.error(e); this.menus.fail(String((e as Error)?.message ?? e)); return; }
    this.snd.again(); this.campaign = campaign; if (!from) this.store.enter(id, campaign);
    const w = (this.world = newWorld(hall ? overtime(this.data, hall) : this.data, this.s.diff, 1 + Math.floor(Math.random() * 1e6), this.flying(), campaign)); w.clock = () => Date.now(); this.speech.world = w; this.map = new Explorer(this.data.solid.bvh, this.data.solid.zone, from?.seen ?? '');
    const stay = this.store.visit && !hall ? this.stay : { wishes: [], race: false }, old = stay.race ? this.flights.get(id) : null; this.plea = grant(w, stay.wishes); (w.stats as any).wishes = stay.wishes.length; this.reel(stay.wishes.includes('film')); this.ghost?.destroy(); this.ghost = null; this.race = old && new Race(old); this.rec = from || hall ? null : new Recorder(w);
    this.hud.reset(); this.hud.race(null); this.hud.coffee = id === 'haul'; if (from) { applyScene(id + '.intro', w); restore(w, from); w.ev.length = 0; this.hud.goal(w.goalText); }
    this.finds = hall ? null : new Finds(w, id); this.tried = []; $('dead').lastElementChild!.textContent = hall ? 'Your bill is being printed.' : stay.wishes.includes('one') ? 'Your stay starts over.' : 'A replacement is on its way.';
    w.locate(); this.view.start(w); if (this.race) this.ghost = new Ghost(this.view, this.race); this.view.gift = this.store.gift; this.quality(); this.acc = 0; this.endT = 0; this.starting = false; const intro = id + '.intro';
    this.curtain(false); if (!from && !hall && SCENES.has(intro)) { this.menus.close(); this.scene(intro, () => void this.go()); } else void this.go();
  }
  private async resumeSaved() { const g = this.store.game; if (!g) return; this.store.visit = false; this.s.diff = g.diff; await this.story(g.chapter, Campaign.from(g.campaign), false, g); }
  /** One chapter from the key board. The saved story is not touched. */
  private async visit(c: ChapterId, o: Stay = { wishes: [], race: false }) { this.stay = o; this.store.visit = true; const e = this.store.p.entry[c]; const k = e ? Campaign.from(e) : new Campaign(); k.tags = [...new Set([...k.tags, ...this.store.p.tags])]; /* only the missing tags hang there */ await this.story(c, this.store.equip(k)); }
  /** Black and white with grain, for the request "Newsreel". The pages between the chapters keep their colors. */
  private reel(on: boolean) { const g = $('grain'); document.documentElement.classList.toggle('film', on); this.hud.gray = on; if (on && !g.style.backgroundImage) g.style.backgroundImage = `url(${grain()})`; }
  /** Round after round in one room, apart from the story. */
  private async night(c: ChapterId) { const hall = HALLS.find((h) => h.id === c); if (!hall) return; this.store.visit = true; const k = new Campaign(); k.upgrades = this.store.built(); this.store.equip(k); if (this.store.p.game?.campaign.facts?.magnum) k.facts.magnum = 1; await this.story(c, k, false, null, hall); }
  private async again() { if (this.hall) return this.night(this.hall.id); const id = this.id!, e = this.store.p.entry[id]; if (this.store.visit) return this.visit(id, this.stay); await this.story(id, e ? Campaign.from(e) : new Campaign()); }

  /** After the last goal of a chapter: closing sequence, bill, next chapter. */
  private finish() {
    const w = this.world, hall = this.hall; if (hall) { const round = (w.script as Overtime).round; this.mode = 'end'; this.speech.clear(); this.ctl.unlock(); this.menus.close(); $('hud').hidden = true; const record = this.store.night(w, hall.id, round, billSum(w)); this.menus.bill(w, hall.id, { record, stars: false, hall: { name: hall.name, round } }); return; }
    const id = this.id!, last = id === 'haul', show = () => {
      this.mode = 'end'; this.ctl.unlock(); this.menus.close(); $('hud').hidden = true; if (this.rec) this.flights.offer(id, w.stats.end - w.stats.start, this.rec.data); this.rec = null; if (this.store.visit) this.store.granted(id, this.stay.wishes); const again = !!this.store.p.best[id], record = this.store.done(w, id, billSum(w)) && again, next = this.store.visit ? null : nextChapter(id)?.id;
      this.menus.bill(w, id, { record, stars: !last, next: next ? () => void this.story(next, this.campaign) : last ? () => this.ending() : undefined, answer: (n) => { const own = `bill.${id}.star${n}`; this.speech.clear(); this.speech.say(beat(own).length ? own : 'bill.star' + n, 'hotel'); return ''; } });
    };
    this.speech.clear(); if (SCENES.has(id + '.outro')) this.scene(id + '.outro', show); else show();
  }
  /** After the last chapter: the guests whose luggage was found speak while the names go by, then one more sequence. */
  private ending() {
    this.mode = 'end'; this.speech.clear(); this.outdoors(true, CREDITS); this.curtain(false); $('hud').hidden = true; const found = TAGS.filter((t) => this.campaign.tags.includes(t.id)); let over = false, secs = 0;
    for (const t of found) { const id = 'guest.' + t.id; secs += (this.snd['voices']?.secs(id) || reading(line(id)?.text ?? '')) + 0.6; this.speech.say(id); }
    this.menus.credits(() => { if (over) return; over = true; this.speech.clear(); this.outdoors(false); this.menus.close(); this.scene('haul.bell', () => { this.store.close(); void this.title(); }); }, { names: found, secs, busy: () => this.speech.busy });
  }

  /* ------------------------------------------------ sequences and questions */
  scene(id: string, then: () => void) {
    const s = SCENES.get(id); if (!s) { console.warn('no sequence ' + id); then(); return; }
    this.mode = 'scene'; this.ctl.clear(); $('hud').hidden = false; document.body.classList.add('cine'); $('cine').hidden = false; this.hint = 0; $('cine').classList.remove('hint'); this.after = then; this.snd.scene(s.music ?? ''); void this.capture();
    this.cine = new Cine(s, this.view, this.world, this.speech, {
      fade: (v) => { const e = $('fade'), t = v.toFixed(3); if (e.style.opacity !== t) e.style.opacity = t; },
      title: (text, sub) => { const c = $('card'); c.classList.toggle('on', text !== null); if (text !== null) { c.children[0].textContent = text; c.children[1].textContent = sub ?? ''; } },
      bars: (on) => { $('cine').hidden = !on; document.body.classList.toggle('cine', on); }, ask: (q, f) => this.ask(q, f), sound: (n) => this.snd.cue(n), mouth: () => this.snd.mouth, secs: (l) => this.snd.secs(l),
    }, () => { this.cine = null; this.snd.scene(null); this.hud.end(); this.log.close(); const f = this.after; this.after = null; this.world.ev.length = 0; f?.(); });
  }
  /** A sequence that the chapter asked for is over. If it was the last thing in the chapter, the bill comes at once: nobody wants to sit in the ship that has just sunk. */
  private back() {
    const w = this.world, still = noInput(); w.locate(); for (let i = 0; i < 18 && !w.done && !w.ev.some((e) => e.t === 'scene'); i++) w.step(1 / 120, still);
    if (!w.done) { void this.go(); return; } this.drain(); this.curtain(true); this.finish();
  }
  /** black behind the menus */
  private curtain(on: boolean) { $('fade').style.opacity = on ? '1' : '0'; }
  private showSkip() { $('cine').querySelector('em')!.textContent = `${this.ctl.device === 'pad' ? label('P:B0') : 'Space'}: skip`; $('cine').classList.add('hint'); this.hint = 3; }
  /** The first press only shows how to skip, so that nobody loses a scene by accident. */
  private skip() { if (!this.cine || this.question) return; if (this.hint > 0) this.cine.skip(); else this.showSkip(); }
  /** A question with a few answers. Time stands still. */
  ask(id: string, done: (i: number) => void) {
    const list = ASKS[id] ?? []; if (!list.length) { console.warn('no answers for ' + id); done(0); return; }
    this.question = true; this.ctl.clear(); this.menus.ask(list, (i) => { this.question = false; this.ctl.clear(); done(i); });
  }
  /** The two offers of the workshop. The world waits meanwhile. */
  /** Activities of the house, see sim/activities.ts: whatever was tried for the first time gets a line in the guest file and a few spare parts. */
  private tryT = 0; private tried: Activity[] = [];
  private attend(dt: number) {
    const w = this.world; if (!this.finds || (this.tryT -= dt) > 0) return; this.tryT = 0.4; for (const a of attended(this.id!, this.store.p.acts, w)) { this.store.attend(a.id); this.tried.push(a); }
    if (!this.tried.length || $('found').className === 'on' || !w.player.alive) return; const a = this.tried.shift()!, all = this.store.p.acts; this.hud.attended(a.name, a.note, all.length - this.tried.length, ACTIVITIES.length); w.use('deskbell', w.player.p.clone()); w.gain(TAG_PARTS, w.player.p, ['activity']);
  }
  private shop() { const f = this.finds; if (!f || this.mode !== 'play') return; this.mode = 'pause'; this.ctl.unlock(); $('hud').hidden = true; const w = this.world; this.menus.workshop({ two: f.two, c: w.campaign, take: (id) => f.take(id), tune: (id) => { const ok = w.tune(id); if (ok) { w.fx('sparks', f.shop!.p, { size: 1 }); this.store.keep(w.campaign); } return ok; }, done: () => void this.go() }); }
  private keys(e: KeyboardEvent) {
    if (this.question) return;
    if (this.mode === 'scene' && !e.repeat) { if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); this.skip(); } else if (!/^F\d|Meta|Alt|Control/.test(e.code)) this.showSkip(); }
  }

  private mapData(): MapData | null {
    const w = this.world, m = this.map; if (!m || !this.data) return null; const p = w.player, marks: MapData['marks'] = [], aid = w.script.aid(), goal = aid?.go ?? aid?.shoot ?? w.script.target(); if (goal) marks.push({ kind: 'goal', p: goal });
    for (const d of w.doors) if (m.near(d.c)) marks.push({ kind: d.mode === 'locked' ? 'shut' : 'door', p: d.c });
    if (this.finds) marks.push(...this.finds.marks());
    return { bvh: this.data.solid.bvh, seen: m.seen, zone: this.data.solid.zone, zones: this.data.level.zones.map((z, i) => ({ name: z.name, at: z.probe, on: i === w.zone })), me: { p: p.p, q: p.q }, marks };
  }

  /** Frame distance without any drawing shows the refresh rate of the monitor. */
  private countRefresh() { return new Promise<void>((done) => { const l: number[] = []; let last = 0; const f = (t: number) => { if (last) l.push(t - last); last = t; if (l.length < 45) requestAnimationFrame(f); else end(); }; const end = () => { this.gov.detect(l); done(); }; requestAnimationFrame(f); setTimeout(end, 2500); }); }
  /** Draws every kind of object and every zone once, so that no shader has to be built during play. */
  private async warm(step: Step, from: number) {
    const w = (this.world = newWorld(this.data, 1)); this.view.start(w); const o = { third: false, fov: 100, sway: false, shake: false }, p = w.player, zones = this.data.level.zones, S = this.data.level.start.p; let at = 0;
    const c = v3(S.x, S.y, S.z); p.p.copy(c); p.q.copy(Quat.look(v3(0, 0, -1))); p.lamp = true; let x = -6; for (const k of ['porter', 'gardener', 'head'] as const) { const e = w.spawn(k, v3(c.x + (x += 4), c.y, c.z - 16), 'warm'); w.fire('bolt', e.p, v3(0, 0, 1), false); } w.fire('hound', v3(c.x + 1, c.y - 1, c.z - 10), v3(0, 0, -1), true); w.fire('flare', v3(c.x + 2, c.y - 1, c.z - 10), v3(0, 0, -1), true);
    for (const e of w.enemies) e.step(DT); this.view.handle({ t: 'boom', p: v3(c.x, c.y, c.z - 14), size: 2, kind: 'machine' }, false); for (const e of w.ev) this.view.handle(e, false);
    const levels = this.s.quality === 'auto' ? [0, 2] : [this.gov.level], pool = this.lv!.day.above, spots = [pool, zones.find((z) => z.sun)?.probe, zones.find((z) => !z.sun)?.probe].filter((q) => !!q), total = 2 + levels.length * (1 + spots.length) + zones.length;
    const draw = async (third: boolean, all = false) => { this.view.frame(1 / 60, 0, { ...o, third }); if (all) this.view.force(); this.g.app.renderNextFrame = true; const k = from + (1 - from) * at++ / total, m = `Preparing the graphics card, ${at} of ${total}`; for (let i = 0; i < 60 && this.g.app.renderNextFrame && !document.hidden; i++) await step(k, m); /* not before it was really drawn: building shaders takes longer than a step waits */ };
    await draw(false); await draw(true);
    // the automatic quality may switch some effects off later: those shaders too, or the switch itself would stutter
    this.view.all(true); const was = this.gov.level; for (const l of levels) { this.gov.set(l); p.p.copy(c); await draw(false, true); for (const q of spots) { p.p.copy(q); w.locate(); await draw(true, true); } } // with and without daylight
    this.gov.set(was); this.view.all(false); w.enemies.length = 0; w.shots.length = 0;
    p.q.copy(Quat.look(v3(0, 0, -1))); for (const z of zones) { p.p.copy(z.probe); w.locate(); await draw(false, true); this.view.uncull(); }
  }

  resize() { this.g.resize(); this.gov.goal(this.s.target); }
  private info() { const d: any = this.g.device, c = this.g.canvas; return `${this.device()}, ${d.isWebGPU ? 'WebGPU' : 'WebGL 2'}, ${c.width} x ${c.height}, ${this.gov.refresh} Hz. Automatic quality aims for ${this.gov.target} fps. Reload the page after changing the graphics API.`; }
  private device() { const d: any = this.g.device, i = d.gpuAdapter?.info; return (i ? [i.vendor, i.architecture, i.description].filter(Boolean).join(' ') : d.unmaskedRenderer) || 'Unknown graphics card'; }

  private quality() { const q = this.s.quality; this.gov.enabled = q === 'auto'; this.gov.set(q === 'fast' ? 4 : q === 'full' ? 0 : this.gov.level); }
  private changed(k: string) {
    if (k === 'volume' || k === 'music' || k === 'voice' || k === 'effects' || k === 'mono') { this.volumes(); this.snd.levels(); }
    if (k === 'target') this.gov.goal(this.s.target); if (k === 'quality') this.quality(); if (k === 'diff' && this.mode === 'pause') { this.world.diff = DIFFS[this.s.diff]; this.world.diffIndex = this.s.diff; }
    if ((k === 'speed' || k === 'boost') && this.world && this.mode === 'pause') this.world.flight = this.flying();
    if (k === 'fullscreen' && !this.s.fullscreen && document.fullscreenElement) void document.exitFullscreen();
  }

  /** Menu item: also remembers the choice, otherwise the next "Continue" would switch it back. */
  private fullscreen(on: boolean) { this.s.fullscreen = on; saveSettings(this.s); if (on) void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { /* not allowed here */ }); else if (document.fullscreenElement) void document.exitFullscreen(); }

  /** The frame rate test and the Christmas flight keep the calculated sounds of the first version. */
  private volumes() { const a = this.snd, s = this.s; a.volume = s.volume; a.music = s.music; a.speech = s.voice; a.effects = s.effects; a.mono = s.mono; }
  private toy(on: boolean) { if (on) { this.arcade.volume = this.s.volume; this.arcade.music = this.s.music; this.arcade.start(); this.arcade.levels(); this.snd.rest(); } else { this.arcade.rest(); if (this.snd.ctx) this.snd.start(); } }

  /** Behind the title menu: the moon outside. The headset version has its own place for the menu and keeps the lobby. */
  /** The world behind the title. The ship there wears what has been built into it. */
  private idle() { return newWorld(this.data, this.s.diff, 7, this.flying(), Campaign.from(this.store.game?.campaign ?? this.campaign)); }
  private outdoors(on: boolean, scene = TITLE) {
    const old = this.yard; this.yard = null; old?.skip(); document.body.classList.toggle('outside', on && !HEADSET); if (!on || HEADSET) return;
    const nothing = () => { /* no bars, no texts, no sounds */ }; this.yard = new Cine(scene, this.view, this.world, this.speech, { fade: (v) => { this.g.canvas.style.opacity = v ? (1 - v).toFixed(3) : ''; }, title: nothing, bars: nothing, ask: nothing }, () => { if (this.yard) this.outdoors(true, scene); });
  }
  private yard: Cine | null = null;

  async title() {
    if (this.starting) return; this.curtain(false); this.starting = true; this.ctl.peek = null; this.toy(false); this.speech.clear(); this.snd.again(); this.bench = null; this.flight = null; this.view.festive = null; this.ctl.watching = false; this.store.visit = false; this.map = null; this.ghost?.destroy(); this.ghost = null; this.race = null; this.rec = null; this.reel(false); this.ctl.unlock(); $('hud').hidden = true;
    if (HEADSET && this.id !== 'arrivals') { this.mode = 'load'; await this.load('arrivals', this.stepper()); } this.starting = false;
    this.mode = 'title'; this.quality(); this.world = this.idle(); this.view.start(this.world); if (!this.yard) this.outdoors(true); this.menus.title();
  }
  /** Full screen and mouse. Both need a click or key right before, so this runs before anything is loaded. */
  private async capture() {
    if (this.s.fullscreen && !document.fullscreenElement) { this.ctl.hush(true); try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await (navigator as any).keyboard?.lock?.(this.lockKeys()); } catch { this.ctl.hush(false); /* plays in the window then */ } }
    if (!this.ctl.locked) await this.ctl.lock();
  }
  async go() {
    this.world?.locate(); // a sequence or a saved game may have moved the ship
    if (this.starting) return; this.starting = true; this.snd.start(); this.ctl.clear(); await this.capture();
    this.menus.close(); $('hud').hidden = false; this.g.canvas.focus(); this.mode = 'play'; this.ctl.active = true; this.ctl.peek = null; this.starting = false;
    setTimeout(() => { if (this.mode === 'play' && !this.ctl.locked && this.ctl.device !== 'pad') this.hud.note('Click to take control'); }, 700);
  }
  /** Keys the browser would otherwise take in full screen: Esc, and Ctrl combinations when Ctrl is a flight key. */
  private lockKeys() { const all = Object.values(this.s.binds).flat().filter((c) => /^(Key|Digit|Control|Tab|Space)/.test(c)); return all.some((c) => c.startsWith('Control')) ? ['Escape', ...all] : ['Escape']; }
  pause(open?: 'map' | 'log') { if (this.mode !== 'play' || this.question) return; this.mode = 'pause'; this.ctl.unlock(); this.ctl.peek = open ?? 'pause'; /* the same key goes back into the flight */ $('hud').hidden = true; const back = () => void this.go(); if (open === 'map') this.menus.map(back); else if (open === 'log') this.menus.log(back); else this.menus.pause(this.world, this.id!); }
  /** Everything stands still and the player flies a camera around the ship. */
  private async photo() { if (this.mode !== 'pause' || this.starting) return; this.starting = true; this.lens = new Lens(this.world); this.view.eye = this.lens; this.ctl.clear(); await this.capture(); this.starting = false; if (!this.lens || this.mode !== 'pause') return; this.menus.close(); this.finder = new Finder(this.g.canvas); this.g.canvas.focus(); this.mode = 'photo'; this.ctl.active = true; }
  /** The camera goes back into its bag. Without a card the player has changed their mind. */
  private pack(card: HTMLCanvasElement | null = null) { const back = () => this.menus.pause(this.world, this.id!); this.lens = null; this.view.eye = null; this.view.bare = false; this.finder?.close(); this.finder = null; this.ctl.unlock(); this.ctl.peek = 'pause'; this.mode = 'pause'; if (card) this.menus.developed(this.id!, card, () => void this.photo(), back); else back(); }
  /** One picture with the camera. It is copied right after it was drawn, later the browser has cleared it. */
  private shoot(dt: number) {
    const l = this.lens, f = this.finder; if (!l || !f) return; const look = this.ctl.poll(this.input); if (this.lens !== l) return; /* put away with the gamepad */ const shot = l.step(dt, this.input, look) && !this.printing; this.view.bare = !l.ship; this.view.frame(0, 0, this.s); f.show(l, (k) => this.key(k));
    if (!shot) return; this.printing = true; this.snd.play('cine_flaps-one', 0.9, 1.5); this.g.app.once('frameend', () => { const shown = snapshot(this.g.canvas), cut = f.cut; f.flash(this.s.calm); setTimeout(async () => { const from = await shown; this.printing = false; if (this.mode !== 'photo') return; this.pack(from && print(from, cut, { c: this.id!, hall: this.hall?.name ?? null, film: l.film })); if (!from) this.menus.notice('The film is empty. This browser keeps the picture to itself.', () => this.menus.pause(this.world, this.id!)); }, 420); });
  }
  private async lobby() { if (this.id !== 'arrivals' || !this.ready) { this.mode = 'load'; await this.load('arrivals', this.stepper()); } }
  async test() { this.outdoors(false); await this.lobby(); this.toy(true); this.gov.enabled = false; this.mode = 'bench'; $('hud').hidden = true; this.menus.benchmark('Preparing the test'); const run = async () => { if (this.s.fullscreen && !document.fullscreenElement) { try { await document.documentElement.requestFullscreen(); } catch { /* window */ } } await pause(400); this.resize(); this.bench = new Bench(this.g, this.data, (w) => { this.world = w; this.view.start(w); this.acc = 0; }); this.menus.benchmark(this.bench.label); }; void run(); }

  /** The computer flies the route of the frame rate test through a decorated hotel. */
  async christmas() {
    this.outdoors(false); await this.lobby(); this.toy(true); this.mode = 'flight'; $('hud').hidden = true; this.menus.benchmark('Hanging up the lights');
    if (this.s.fullscreen && !document.fullscreenElement) { try { await document.documentElement.requestFullscreen(); } catch { /* window */ } }
    await pause(300); if ((this.mode as Mode) !== 'flight') return; this.resize(); this.view.festive = new Festive(this.data.level); this.ctl.watching = true;
    this.flight = new Flight(this.data, (w) => { this.world = w; this.view.start(w); this.acc = 0; }); this.menus.benchmark(`Christmas flight. ${this.key('view')} changes the view, Esc brings you back.`); setTimeout(() => { if (this.mode === 'flight') this.menus.close(); }, 5000);
  }

  private action(a: Action) {
    const s = this.s, w = this.world, p = w?.player;
    const l = this.lens; if (this.mode === 'photo' && l) { if (a === 'pause') this.pack(); else if (a === 'view') l.ship = !l.ship; else if (a === 'flare') l.film = (l.film + 1) % FILMS.length; else if (a === 'lamp') p.lamp = !p.lamp; else if (a === 'cycle' && performance.now() - this.cycleT > 160) { this.cycleT = performance.now(); l.glass = (l.glass + 1) % LENSES.length; } else return; this.snd.play('select', 0.4, 1.2); return; }
    if (a === 'pause') { if (this.mode === 'play') this.pause(); else if (this.mode === 'bench' || this.mode === 'flight') void this.title(); else if (!this.menus.escape() && this.mode === 'pause') void this.go(); return; }
    if (this.mode === 'pause' && a === this.ctl.peek) { void this.go(); return; }
    if (this.mode === 'flight' && a === 'view') s.third = !s.third;
    if (this.mode !== 'play' || this.question) return;
    switch (a) {
      case 'gun1': w.select('cutter'); break; case 'gun2': w.select(p.gun === 'gauss' ? 'magnum' : 'gauss'); break; // pressed again: the Magnum, as soon as it has been found
      case 'cycle': if (performance.now() - this.cycleT > 160) { this.cycleT = performance.now(); const l = ['cutter', 'gauss', ...(w.arms.magnum.here ? ['magnum'] : [])] as const; w.select(l[(l.indexOf(p.gun) + (this.ctl.back ? l.length - 1 : 1)) % l.length] as typeof p.gun); } break;
      case 'view': s.third = !s.third; saveSettings(s); break; case 'lamp': p.lamp = !p.lamp; this.snd.play('select', 0.6, 0.8); break; case 'flare': w.flare(); break;
      case 'kite': this.press.alt = true; break; case 'tow': this.press.tow = true; break;
      case 'map': this.pause('map'); break; case 'log': this.pause('log'); break;
      case 'crumbs': w.showWay(); this.hud.note('Follow the crumbs'); this.snd.play('goal', 0.7, 1.25); break; case 'help': s.help = !s.help; saveSettings(s); break; case 'fps': s.fps = !s.fps; saveSettings(s); break;
    }
  }

  private key(f: Fn) { return keyFor(this.s.binds, f, this.ctl.device === 'pad'); }
  /** Key list and instruments only name what this ship has. */
  private keyList() {
    const w = this.world, D = this.view.dash, S = SHIPS[w.ship], hide: Fn[] = []; if (!S.gauss) hide.push('gun2', 'cycle'); if (!S.hounds) hide.push('fire2'); if (!w.player.kites) hide.push('kite'); if (!(w as any).tow) hide.push('tow');
    const d = w.drone, steer = !d ? null : d instanceof Kite ? (d.free ? 'pipe' : 'kite') : 'walk', magnum = !!w.campaign.facts.magnum, now = [w.ship, steer, magnum, ...hide, this.ctl.device, JSON.stringify(this.s.binds)].join(); const off = w.muted.has(BISCUIT); D.aboard = !this.hud.coffee && !off; D.coffee = this.hud.coffee && !off; if (now === this.keysShown) return; this.keysShown = now; this.menus.hide = hide; this.menus.steer = steer; this.menus.magnum = magnum; this.menus.help();
    const pad = this.ctl.device === 'pad', gun = (f: Fn) => (pad && !this.s.binds[f][2] ? this.key('cycle') : this.key(f)); D.keys = { gun1: gun('gun1'), gun2: gun('gun2'), fire2: this.key('fire2'), kite: this.key('kite'), tow: this.key('tow'), flare: this.key('flare') };
  }
  /** Place in the picture in CSS pixels, null behind the camera or the instruments. */
  private onScreen(p: { x: number; y: number; z: number }) { const c = fresh(this.g.cam.camera!); this.at.set(p.x, p.y, p.z); const f = this.g.cam.forward, e = this.g.cam.getPosition(); if ((p.x - e.x) * f.x + (p.y - e.y) * f.y + (p.z - e.z) * f.z < 0.1) return null; const o = c.worldToScreen(this.at); return !this.s.third && o.y > innerHeight * 0.7 ? null : { x: o.x, y: o.y }; }

  private frame(dt: number) {
    if (this.mode === 'load' || !this.lv) return; if (this.shown !== this.mode) { document.body.dataset.mode = this.shown = this.mode; document.body.classList.toggle('reel', /^(play|scene|pause)$/.test(this.mode)); } this.view.fx.calm = this.s.calm; const w = this.world, s = this.s, m = this.mode, gpu = this.g.device.gpuProfiler?.frameTime ?? 0;
    if (m !== 'bench' || !this.bench) this.gov.frame(this.ms, this.cpu, gpu); else this.gov.frame(this.ms, this.cpu, gpu);
    if ((m !== 'play' && m !== 'photo') || this.question) { this.ctl.menu(); if (this.mode !== m || !this.lv) return; /* a button of the gamepad has just opened something else, perhaps the next chapter */ } if (m !== 'bench' && m !== 'flight' && m !== 'pause' && m !== 'photo') { this.speech.frame(dt); if (this.world) { this.world.talking = this.speech.busy; this.world.speaker = this.speech.speaking; } }
    if (m === 'photo') this.shoot(dt);
    else if (m === 'title' || m === 'gate') { if (this.yard) { this.yard.frame(dt); this.view.frame(dt, 0, s); } else this.view.title(dt, 52); }
    else if (m === 'scene') { if (this.hint > 0 && (this.hint -= dt) <= 0) $('cine').classList.remove('hint'); if (!this.question) this.cine?.frame(dt); if (this.lv) { this.view.frame(dt, 0, s); this.drain(); this.hud.frame(dt, w, !!this.cine || s.third, false); } }  // the last picture of a sequence may already unload the chapter
    else if (m === 'bench') {
      const b = this.bench; if (!b) this.view.title(dt, 52); else {
        if (b.frame(this.ms, this.cpu, gpu)) { this.menus.benchmark(b.label); }
        if (b.done) { this.menus.result(b.result(this.device(), this.g.api === 'webgpu' ? 'WebGPU' : 'WebGL 2', this.gov.refresh)); this.bench = null; this.world = newWorld(this.data, s.diff); this.view.start(this.world); this.outdoors(true); this.mode = 'title'; this.toy(false); this.quality(); return; }
        this.run(dt, () => b.input()); this.view.frame(dt, this.acc, { third: false, fov: s.fov, sway: true, shake: true });
      }
    } else if (m === 'flight') {
      const f = this.flight; if (!f) this.view.title(dt, 52); else { f.frame(dt); this.run(dt, () => f.input()); this.view.frame(dt, this.acc, s); }
    } else if (m === 'play') {
      // mouse first: the picture of this very frame already shows the new direction
      const l = this.ctl.poll(this.input); this.input.alt = this.press.alt; this.input.tow = this.press.tow; this.press.alt = this.press.tow = false; if (this.question) { Object.assign(this.input, noInput()); l.yaw = l.pitch = l.roll = 0; } this.assist.apply(w, this.input, l, dt, s, this.ctl.device); this.map?.look(w.player.p, dt); this.keyList(); w.look(l.yaw, l.pitch, l.roll); w.turn(this.input, dt, s.level && !s.mouseRoll); this.run(dt, () => this.input);
      if (this.plea.over) { this.plea.over = false; void this.again(); return; } this.rec?.step(); if (this.race) { this.race.step(w); this.ghost?.frame(dt); this.hud.race(this.race.near && w.time - w.stats.start > 4 ? this.race.text : null); }
      this.view.frame(dt, this.acc, s); this.hud.frame(dt, w, s.third, s.help, this.view.screen); if (s.shapes || this.hud.gray) this.hud.signs(w, (p) => this.onScreen(p)); if (!this.question && this.finds?.step(dt)) this.shop(); this.attend(dt); if (w.done) { if (!this.endT) this.speech.wrap(30, (l) => this.snd.secs(l)); if ((this.endT += dt) > 2.4 && (!this.speech.busy || this.endT > 45)) this.finish(); }
    } else { if (m === 'end') this.yard?.frame(dt); this.view.frame(m === 'pause' && this.view.parade === null ? 0 : dt, 0, s); if (m === 'end') this.hud.speak(dt); }
    const i = this.input; (m === 'bench' || m === 'flight' ? this.arcade : this.snd).frame(dt, w, m === 'play' || (m === 'flight' && !!this.flight), Math.min(1, Math.hypot(i.fwd, i.side, i.lift)));
    const c = this.g.canvas, q = this.g.q.scale; this.hud.perf(this.ms, this.gov, s.fps && (m === 'play' || (m === 'bench' && !!this.bench)), `${Math.round(c.width * q)} x ${Math.round(c.height * q)}`, this.g.api === 'webgpu' ? 'WebGPU' : 'WebGL 2');
  }
  private run(dt: number, input: () => import('./sim/world').Input) {
    this.acc = advance(this.world, this.acc + Math.min(dt, 0.1), input);
    this.drain();
  }
  /** Hands everything that has happened to the picture, the sound and the texts. */
  private drain() {
    const w = this.world, list = w.ev; w.ev = [];
    for (const e of list) {
      this.view.handle(e, this.s.shake); if (this.mode === 'bench') continue; if (this.mode === 'flight') { this.arcade.handle(e, w); continue; } this.snd.handle(e, w);
      // a good knock against the wall and the present on the dashboard has something to say about it
      if (e.t === 'bump' && e.v > 9 && !this.s.third && performance.now() - this.squeak > 1500) { this.squeak = performance.now(); const G = this.store.gift; if (G === 'duck' || G === 'deskbell') this.snd.play('use_' + G, Math.min(0.5, e.v / 40)); }
      this.ctl.feel(e, w.player.p); this.hud.hear(e, w); if (e.t === 'say') this.speech.say(e.id, e.place); else if (e.t === 'ask') this.ask(e.id, (i) => w.answer(i)); else if (e.t === 'scene') { if (this.mode === 'play') this.scene(e.id, () => this.back()); else applyScene(e.id, w); } else if (e.t === 'check') { this.store.check(w, this.id!, e.name); } else if (e.t === 'dead') this.speech.clear(); else if (e.t === 'tag') { const t = TAGS.find((x) => x.id === e.id); if (t) this.hud.tag(t, w.campaign.tags.length); }
      else if (e.t === 'goal') this.hud.goal(this.hall && billSum(w) > 0 ? `${e.text}. Your bill: ${credits(billSum(w))}` : e.text); else if (e.t === 'hurt') this.hud.hurt(e.d, w.player.q, e.dmg); else if (e.t === 'empty') this.hud.note({ cutter: 'Cutter is recharging', flare: 'No flare ready' }[e.gun] ?? 'Out of ammunition');
      else if (e.t === 'pickup') this.hud.note({ ammo: 'Gauss ammunition +150', hound: 'Hound missiles +8', shield: 'Shield +25', energy: 'Energy and boost full', kite: 'Kite +1', magnum: 'Magnum. Hold, then let go' }[e.kind] ?? '');
    }
  }
}

export const game = new Game(); void LADDER;
if (DEV) hooks(game);
game.boot().catch((e) => { console.error(e); game.menus.fail(String(e?.message ?? e)); });
