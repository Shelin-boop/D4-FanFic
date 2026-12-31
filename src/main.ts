import { Bench } from './bench';
import { Flight } from './flight';
import { Festive } from './render/festive';
import { Arcade } from './audio/arcade';
import { Sound } from './audio/audio';
import { v3, Quat } from './core/math';
import { decodeBake } from './level/bakefile';
import { Gfx } from './render/gfx';
import { Governor, LADDER } from './render/governor';
import { LevelView } from './render/level-view';
import { View } from './render/view';
import { DIFFS, withSpeed } from './sim/config';
import { Loaded, loadLevel, newWorld } from './sim/create';
import { World, noInput } from './sim/world';
import { Hud, $ } from './ui/hud';
import { Fn, keyFor, readLayout } from './ui/binds';
import { Controls, Action } from './ui/input';
import { Menus } from './ui/menus';
import { hooks } from './dev-hooks';
import { loadSettings, saveSettings } from './ui/settings';

declare const DEV: boolean;
const DT = 1 / 120;
type Mode = 'load' | 'title' | 'play' | 'pause' | 'end' | 'bench' | 'flight';

class Game {
  s = loadSettings(); g = new Gfx($<HTMLCanvasElement>('c')); gov = new Governor(this.g); snd = new Sound(); arcade = new Arcade(); view!: View; hud!: Hud; world!: World; data!: Loaded; mode: Mode = 'load'; menus: Menus; ctl: Controls; input = noInput(); bench: Bench | null = null; flight: Flight | null = null;
  private acc = 0; private endT = 0; private cycleT = 0; private t0 = 0; private cpu = 0; private ms = 16.7; private starting = false;

  constructor() {
    this.snd.volume = this.s.volume; this.snd.music = this.s.music;
    this.menus = new Menus(this.s, { play: () => this.begin(true), resume: () => this.go(), restart: () => this.begin(true), checkpoint: () => { this.world.backToCheck(); void this.go(); }, title: () => this.title(), bench: () => this.test(), flight: () => void this.christmas(), changed: (k) => this.changed(k), click: () => { this.snd.start(); this.snd.play('ui'); }, info: () => this.info(), fullscreen: (on) => this.fullscreen(on), listen: (k, f) => this.ctl.listen(k, f) });
    this.ctl = new Controls(this.g.canvas, this.s); this.ctl.onAction = (a) => this.action(a); this.ctl.onLost = () => this.pause(); void readLayout().then(() => this.menus.help());
  }

  async boot() {
    const bar = this.menus.loading(), step = async (t: number, m: string) => { bar(t, m); await new Promise<void>((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); requestAnimationFrame(() => c.port2.postMessage(0)); setTimeout(r, 120); }); };
    await step(0.02, 'Starting the graphics');
    await this.g.init({ api: this.s.api }); this.g.app.autoRender = false;
    await step(0.05, 'Loading the level'); this.data = loadLevel(); const sounds = this.snd.prepare();
    const b64 = $('light').textContent!.trim(), s = atob(b64), raw = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) raw[i] = s.charCodeAt(i); $('light').remove();
    const bake = decodeBake(await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    if (bake.hash !== this.data.level.b.hash()) console.warn('light data does not match the level');
    const lv = new LevelView(this.g, this.data.level, bake, this.data.nav); await lv.build(false, (t, m) => step(0.06 + t * 0.8, m)); this.data.nav.zone;
    this.view = new View(this.g, lv); await this.view.build((t, m) => step(t, m));
    this.hud = new Hud(this.view.dash); this.hud.keyName = (f) => keyFor(this.s.binds, f as Fn); this.hud.onLine = (who, text, secs) => { if (who === 'biscuit') this.view.dash.talk = secs; this.snd.talk(who, secs); };
    addEventListener('resize', () => this.resize()); document.addEventListener('fullscreenchange', () => this.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    try { if (this.g.device.gpuProfiler) this.g.device.gpuProfiler.enabled = true; } catch { /* no GPU times then */ }
    const app = this.g.app; app.on('frameupdate', (ms: number) => { this.t0 = performance.now(); this.ms = ms; }); app.on('update', (dt: number) => this.frame(dt)); app.on('frameend', () => { this.cpu = performance.now() - this.t0; });
    await step(0.95, 'Loading the sounds'); await sounds; await step(0.96, 'Checking the monitor'); await this.countRefresh(); await step(0.97, 'Preparing the shaders'); await this.warm(step); this.resize();
    app.autoRender = true; this.title();
  }
  /** Frame distance without any drawing shows the refresh rate of the monitor. */
  private countRefresh() { return new Promise<void>((done) => { const l: number[] = []; let last = 0; const f = (t: number) => { if (last) l.push(t - last); last = t; if (l.length < 45) requestAnimationFrame(f); else end(); }; const end = () => { this.gov.detect(l); done(); }; requestAnimationFrame(f); setTimeout(end, 2500); }); }
  /** Draws every kind of object and every zone once, so that no shader has to be built during play. */
  private async warm(step: (t: number, m: string) => Promise<void>) {
    const w = (this.world = newWorld(this.data, 1)); this.view.start(w); const o = { third: false, fov: 100, sway: false, shake: false }, p = w.player;
    const c = v3(0, 6, 24); p.p.copy(c); p.q.copy(Quat.look(v3(0, 0, -1))); p.lamp = true; let x = -6; for (const k of ['porter', 'gardener', 'head'] as const) { const e = w.spawn(k, v3((x += 4), 6, 8), 'warm'); w.fire('bolt', e.p, v3(0, 0, 1), false); } w.fire('hound', v3(1, 5, 14), v3(0, 0, -1), true); w.fire('flare', v3(2, 5, 14), v3(0, 0, -1), true);
    for (const e of w.enemies) e.step(DT); this.view.handle({ t: 'boom', p: v3(0, 6, 10), size: 2, kind: 'machine' }, false); for (const e of w.ev) this.view.handle(e, false);
    const draw = async (third: boolean, m: string) => { this.view.frame(1 / 60, 0, { ...o, third }); this.g.app.renderNextFrame = true; await step(0.98, m); };
    await draw(false, 'Preparing the shaders'); await draw(true, 'Preparing the shaders'); w.enemies.length = 0; w.shots.length = 0;
    for (const z of this.data.level.zones) { p.p.copy(z.probe); for (const d of [v3(0, 0, -1), v3(0, 0, 1)]) { p.q.copy(Quat.look(d)); await draw(false, 'Preparing the shaders'); } }
  }

  resize() { this.g.resize(); this.gov.goal(this.s.target); }
  private info() { const d: any = this.g.device, c = this.g.canvas; return `${this.device()}, ${d.isWebGPU ? 'WebGPU' : 'WebGL 2'}, ${c.width} x ${c.height}, ${this.gov.refresh} Hz. Automatic quality aims for ${this.gov.target} fps. Reload the page after changing the graphics API.`; }
  private device() { const d: any = this.g.device, i = d.gpuAdapter?.info; return (i ? [i.vendor, i.architecture, i.description].filter(Boolean).join(' ') : d.unmaskedRenderer) || 'Unknown graphics card'; }

  private quality() { const q = this.s.quality; this.gov.enabled = q === 'auto'; this.gov.set(q === 'fast' ? 4 : q === 'full' ? 0 : this.gov.level); }
  private changed(k: string) {
    if (k === 'volume' || k === 'music') { this.snd.volume = this.s.volume; this.snd.music = this.s.music; this.snd.levels(); }
    if (k === 'target') this.gov.goal(this.s.target); if (k === 'quality') this.quality(); if (k === 'diff' && this.mode === 'pause') this.world.diff = DIFFS[this.s.diff];
    if ((k === 'speed' || k === 'boost') && this.world && this.mode === 'pause') this.world.flight = withSpeed(this.s.speed, this.s.boost);
    if (k === 'fullscreen' && !this.s.fullscreen && document.fullscreenElement) void document.exitFullscreen();
  }

  /** Menu item: also remembers the choice, otherwise the next "Continue" would switch it back. */
  private fullscreen(on: boolean) { this.s.fullscreen = on; saveSettings(this.s); if (on) void document.documentElement.requestFullscreen({ navigationUI: 'hide' }).catch(() => { /* not allowed here */ }); else if (document.fullscreenElement) void document.exitFullscreen(); }

  /** The frame rate test and the Christmas flight keep the calculated sounds of the first version. */
  private toy(on: boolean) { if (on) { this.arcade.volume = this.s.volume; this.arcade.music = this.s.music; this.arcade.start(); this.arcade.levels(); this.snd.rest(); } else { this.arcade.rest(); if (this.snd.ctx) this.snd.start(); } }

  title() { this.toy(false); this.mode = 'title'; this.bench = null; this.flight = null; this.view.festive = null; this.ctl.watching = false; this.quality(); this.ctl.unlock(); $('hud').hidden = true; this.world = newWorld(this.data, this.s.diff); this.view.start(this.world); this.menus.title(); }
  begin(fresh: boolean) { if (fresh) { this.world = newWorld(this.data, this.s.diff, 1 + Math.floor(Math.random() * 1e6), withSpeed(this.s.speed, this.s.boost)); this.view.start(this.world); this.hud.reset(); this.acc = 0; this.endT = 0; } void this.go(); }
  async go() {
    if (this.starting) return; this.starting = true; this.snd.start(); this.ctl.clear();
    if (this.s.fullscreen && !document.fullscreenElement) { this.ctl.hush(true); try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await (navigator as any).keyboard?.lock?.(this.lockKeys()); } catch { this.ctl.hush(false); /* plays in the window then */ } }
    await this.ctl.lock(); this.menus.close(); $('hud').hidden = false; this.g.canvas.focus(); this.mode = 'play'; this.ctl.active = true; this.starting = false;
    setTimeout(() => { if (this.mode === 'play' && !this.ctl.locked) this.hud.note('Click to take control'); }, 700);
  }
  /** Keys the browser would otherwise take in full screen: Esc, and Ctrl combinations when Ctrl is a flight key. */
  private lockKeys() { const all = Object.values(this.s.binds).flat().filter((c) => /^(Key|Digit|Control|Tab|Space)/.test(c)); return all.some((c) => c.startsWith('Control')) ? ['Escape', ...all] : ['Escape']; }
  pause() { if (this.mode !== 'play') return; this.mode = 'pause'; this.ctl.unlock(); $('hud').hidden = true; this.menus.pause(); }
  test() { this.toy(true); this.gov.enabled = false; this.mode = 'bench'; $('hud').hidden = true; this.menus.benchmark('Preparing the test'); const run = async () => { if (this.s.fullscreen && !document.fullscreenElement) { try { await document.documentElement.requestFullscreen(); } catch { /* window */ } } await new Promise((r) => setTimeout(r, 400)); this.resize(); this.bench = new Bench(this.g, this.data, (w) => { this.world = w; this.view.start(w); this.acc = 0; }); this.menus.benchmark(this.bench.label); }; void run(); }

  /** The computer flies the route of the frame rate test through a decorated hotel. */
  async christmas() {
    this.toy(true); this.mode = 'flight'; $('hud').hidden = true; this.menus.benchmark('Hanging up the lights');
    if (this.s.fullscreen && !document.fullscreenElement) { try { await document.documentElement.requestFullscreen(); } catch { /* window */ } }
    await new Promise((r) => setTimeout(r, 300)); if ((this.mode as Mode) !== 'flight') return; this.resize(); this.view.festive = new Festive(this.data.level); this.ctl.watching = true;
    this.flight = new Flight(this.data, (w) => { this.world = w; this.view.start(w); this.acc = 0; }); this.menus.benchmark(`Christmas flight. ${keyFor(this.s.binds, 'view')} changes the view, Esc brings you back.`); setTimeout(() => { if (this.mode === 'flight') this.menus.close(); }, 5000);
  }

  private action(a: Action) {
    const s = this.s, w = this.world, p = w?.player;
    if (a === 'pause') { if (this.mode === 'play') this.pause(); else if (this.mode === 'bench' || this.mode === 'flight') this.title(); else if (!this.menus.escape() && this.mode === 'pause') void this.go(); return; }
    if (this.mode === 'flight' && a === 'view') s.third = !s.third;
    if (this.mode !== 'play') return;
    switch (a) {
      case 'gun1': w.select('cutter'); break; case 'gun2': w.select('gauss'); break;
      case 'cycle': if (performance.now() - this.cycleT > 160) { this.cycleT = performance.now(); w.select(p.gun === 'cutter' ? 'gauss' : 'cutter'); } break;
      case 'view': s.third = !s.third; saveSettings(s); break; case 'lamp': p.lamp = !p.lamp; this.snd.play('select', 0.6, 0.8); break; case 'flare': w.flare(); break;
      case 'crumbs': w.showWay(); this.hud.note('Follow the crumbs'); this.snd.play('goal', 0.7, 1.25); break; case 'help': s.help = !s.help; saveSettings(s); break; case 'fps': s.fps = !s.fps; saveSettings(s); break;
    }
  }

  private frame(dt: number) {
    if (this.mode === 'load') return; const w = this.world, s = this.s, m = this.mode, gpu = this.g.device.gpuProfiler?.frameTime ?? 0;
    if (m !== 'bench' || !this.bench) this.gov.frame(this.ms, this.cpu, gpu); else this.gov.frame(this.ms, this.cpu, gpu);
    if (m === 'title') { this.ctl.poll(this.input); this.view.title(dt, 52); }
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
      const l = this.ctl.poll(this.input); w.look(l.yaw, l.pitch, l.roll); w.turn(this.input, dt, s.level && !s.mouseRoll); this.run(dt, () => this.input);
      this.view.frame(dt, this.acc, s); this.hud.frame(dt, w, s.third, s.help); if (w.done && (this.endT += dt) > 2.4) { this.mode = 'end'; this.ctl.unlock(); $('hud').hidden = true; this.menus.bill(w); }
    } else this.view.frame(m === 'pause' ? 0 : dt, 0, s);
    const i = this.input; (m === 'bench' || m === 'flight' ? this.arcade : this.snd).frame(dt, w, m === 'play' || (m === 'flight' && !!this.flight), Math.min(1, Math.hypot(i.fwd, i.side, i.lift)));
    const c = this.g.canvas, q = this.g.q.scale; this.hud.perf(this.ms, this.gov, s.fps && (m === 'play' || (m === 'bench' && !!this.bench)), `${Math.round(c.width * q)} x ${Math.round(c.height * q)}`, this.g.api === 'webgpu' ? 'WebGPU' : 'WebGL 2');
  }
  private run(dt: number, input: () => import('./sim/world').Input) {
    const w = this.world; this.acc += Math.min(dt, 0.1); while (this.acc >= DT) { this.acc -= DT; w.step(DT, input()); }
    for (const e of w.ev) {
      this.view.handle(e, this.s.shake); if (this.mode === 'bench') continue; if (this.mode === 'flight') { this.arcade.handle(e, w); continue; } this.snd.handle(e, w);
      if (e.t === 'say') this.hud.say(e.who, e.text, w.script.stage); else if (e.t === 'goal') this.hud.goal(e.text); else if (e.t === 'hurt') this.hud.hurt(e.d, w.player.q, e.dmg); else if (e.t === 'empty') this.hud.note(e.gun === 'cutter' ? 'Cutter is recharging' : 'Out of ammunition');
      else if (e.t === 'pickup') this.hud.note({ ammo: 'Gauss ammunition +150', hound: 'Hound missiles +8', shield: 'Shield +25', energy: 'Energy and boost full' }[e.kind] ?? '');
    }
    w.ev.length = 0;
  }
}

const game = new Game(); void LADDER;
if (DEV) hooks(game);
game.boot().catch((e) => { console.error(e); game.menus.fail(String(e?.message ?? e)); });
