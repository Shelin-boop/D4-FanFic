import * as pc from 'playcanvas';
import { Quat, V3, clamp, damp, sub, v3 } from '../core/math';
import { DIFFS } from '../sim/config';
import { noInput, type Input, type World } from '../sim/world';
import { Actor, View } from '../render/view';
import type { PropSet } from '../render/props';
import { FX } from '../render/textures';
import { CREST } from '../level/orchard-crest';
import { Pilot } from '../sim/pilot';
import { Helper, lean } from './helper';
import { menus } from './headset-menu';
import { SCREENS, bridge, handBottle, line, pointer } from './models';
import { PageBoard } from './page';
import { Board, Shade, board, pictureMaterial, wrap } from './paint';
import { Hand, Tracking, yawOf } from './pose';
import { TOUR, readVr, tourFlight, writeVr } from './tour';

/** Height of the eyes above the middle of the ship, and of somebody who stands on the bridge. */
/** Passages against the clock: Biscuit flies them, at this speed (m/s). The player can take over at any time. */
const RUSH: Record<string, number> = { 'haul.goal.up': 14, 'laundry.goal.run': 13, 'switchboard.goal.climb': 12 };
const EYE = 0.22, STAND = 1.64, DEG = Math.PI / 180, MAXPUSH = 15;
const turnY = (a: number) => Quat.axis(0, 1, 0, a);
/** What the texts of the game call the buttons. */
const KEYS: Record<string, string> = { fire: 'the trigger', fire2: 'the grip button', gun1: 'A', gun2: 'A', cycle: 'A', crumbs: 'B', lamp: 'X', pause: 'Y', flare: 'the right stick', kite: 'the left grip button', tow: 'the left grip button', boost: 'the left stick', map: 'Y', log: 'Y', view: 'Y', help: 'Y', fps: 'Y', fwd: 'the left stick', back: 'the left stick', left: 'the left stick', right: 'the left stick', up: 'the right stick', down: 'the right stick', turnL: 'the right stick', turnR: 'the right stick', lookUp: 'your hand', lookDown: 'your hand', rollL: 'the right stick', rollR: 'the right stick' };

/**
 * The game in a headset. The flat game runs unchanged underneath: this class stands between it and the player,
 * moves the camera, reads the hands, and puts texts, menus and sequences into the room.
 */
export class Vr {
  o = readVr(); app!: pc.AppBase; view!: View; active = false; t = new Tracking(); page!: PageBoard; stats = { page: 0 };
  /** the bridge: origin on its floor */ private base!: pc.Entity; private own!: pc.Entity; private inner!: Actor; private lampR!: Actor; private lampL!: Actor; private ray!: Actor; /** the Magnum in the hand that aims */ private magnum!: Actor; private buzzT = 0;
  private words!: Board; private strip!: Board; private card!: Board; private caption!: Board; private dot!: Board; private slip!: Board; private portrait!: Board; private faceT = 0; private shade!: Shade;
  private layerShade!: pc.Layer; private layerBridge!: pc.Layer; private world: number[] = [];
  private cinema!: pc.Entity; private cinemaFrame!: pc.CameraFrame; private film!: pc.Texture; private filmMat!: pc.ShaderMaterial; private filmE!: pc.Entity; private theatre = false; private shown = '';
  /** where the ship is in this picture, and where its bow points */ private at = v3(); heading = 0; private zero = { x: 0, z: 0, yaw: 0, eye: STAND, set: false }; private low = 0;
  private rigP = v3(); private rigQ = new Quat(); private eyeP = v3(); private eyeQ = new Quat(); private mine: Quat | null = null;
  /** the hand that aims: 0 left, 1 right */ private aimHand = 1; private from = v3(); private aim = v3(0, 0, -1); private on: object | null = null;
  private dt = 0.011; private now = 0; private blink = 0; private edge = 0; private dark = 1; private red = 0; private turned = false; private latch = true; private wordYaw = 0; private menuDir = ''; private menuAt = 0; private paused = false; private resets = 0; private warming = false; private slow = 0; private level = 0;
  helper = new Helper(); /** Biscuit flies */ auto = false; private done: (() => void) | null = null; private cover!: HTMLElement;

  constructor(private g: any) { this.settle(); this.patchEngine(); this.patchView(); this.patchGame(); menus(this, g); }

  /* ------------------------------------------------ before the start */
  private settle() {
    const s = this.g.s; Object.assign(s, { api: 'webgl2', fullscreen: false, third: false, sway: false, shake: false, level: false, aim: 'off', help: false, fps: false, captions: false, shapes: false, quality: 'full' });
    if (!localStorage.getItem('tolliver-deep')) s.text = 1.35; Object.defineProperty(s, 'diff', { get: () => TOUR, set: () => { /* there is only one here */ }, enumerable: true });
    // Chrome may call a covered window hidden while the headset is running
    Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
    // the loading screen waits for pictures of the window, and those can stop while the headset is on
    const raf = window.requestAnimationFrame.bind(window); window.requestAnimationFrame = (f) => (this.active ? window.setTimeout(() => f(performance.now()), 4) : raf(f));
    const c = this.g.g.canvas as HTMLCanvasElement, get = c.getContext.bind(c) as any; (c as any).getContext = (kind: string, a: any) => get(kind, { ...a, xrCompatible: true });
  }

  private patchEngine() {
    const g = this.g.g, init = g.init.bind(g);
    g.init = async (opt: any) => {
      await init(opt); const app = (this.app = g.app as pc.AppBase), L = app.scene.layers; this.world = [...g.cam.camera.layers];
      this.layerShade = new pc.Layer({ name: 'vr-shade' }); this.layerBridge = new pc.Layer({ name: 'vr-bridge', clearDepthBuffer: true });
      const im = L.getLayerById(pc.LAYERID_IMMEDIATE)!, k = L.getOpaqueIndex(im); L.insertOpaque(this.layerBridge, k); L.insertTransparent(this.layerBridge, k + 1); L.insertOpaque(this.layerShade, k); L.insertTransparent(this.layerShade, k + 1);
      g.lightLayers = [...g.lightLayers, this.layerBridge.id]; g.cam.camera.layers = [...this.world, this.layerShade.id, this.layerBridge.id];
      (app as any).xr = new pc.XrManager(app); this.base = new pc.Entity('bridge', app); this.cinema = new pc.Entity('cinema', app); this.filmE = new pc.Entity('film', app);       const own = (this.own = new pc.Entity('headset', app)); app.root.addChild(own); own.addChild(this.base);
      let auto = app.autoRender; Object.defineProperty(app, 'autoRender', { get: () => this.active || auto, set: (v) => { auto = v; } });
      app.xr!.on('update', (f: XRFrame) => { const sp = (app.xr as any)._referenceSpace; if (sp) this.t.read(f, sp); }); app.on('frameupdate', (ms: number) => { this.dt = Math.min(0.05, ms / 1000); this.now = performance.now() / 1000; }); app.on('framerender', () => this.after());
      app.xr!.on('end', () => this.left());
    };
    g.resize = ((f) => () => { if (!this.active) f.call(g); })(g.resize);
  }

  /** Bridge, hands, boards and the cinema. */
  private furnish(v: View) {
    this.view = v; const app = this.app, dev = app.graphicsDevice, B = this.layerBridge.id, V = v as any;
    const make = (kit: ReturnType<typeof bridge>, parent: pc.Entity) => { const a = new Actor(v, kit.meshes(dev), parent, false); a.e.render!.layers = [B]; return a; };
    this.inner = make(bridge(), this.base); this.inner.place = () => { /* the bridge never sways */ }; this.inner.show = () => { /* and never goes away */ }; for (const r of Object.values(V.rigs) as any[]) { r.cockpit.show(false); r.cockpit.e.enabled = false; r.cockpit = this.inner; } V.cockpit = this.inner;
    (V.screens as pc.Entity[]).forEach((s, i) => { this.inner.e.addChild(s); s.render!.layers = [B]; for (const m of s.render!.meshInstances) m.setParameter('uSnug', 0); const S = SCREENS[i]; s.setLocalPosition(S.p.x, S.p.y, S.p.z); s.setLocalRotation(S.q.x, S.q.y, S.q.z, S.q.w); });
    this.lampL = make(pointer([1, 0.66, 0.25]), this.own); this.lampR = make(pointer(), this.own); this.magnum = make(handBottle(), this.own); this.magnum.e.enabled = false;
    // the own lamp shines from the hand: it must not blind the player by lighting the rail
    v.lampL.light!.layers = v.lampL.light!.layers.filter((l) => l !== B);
    for (const m of V.over.tiers) m.mi.drawBucket = 90; const over = app.root.findByName('overlay') as pc.Entity; over.render!.layers = [this.layerShade.id];
    const mon = V.monitor, node = mon.node as pc.Entity, mf = mon.frame.bind(mon); node.reparent(this.base); node.render!.layers = [B]; node.setLocalPosition(0.92, 1.72, -0.86); node.setLocalEulerAngles(4, -44, 0); mon.frame = (...a: any[]) => { const q = this.g.g.q, k = q.mirror; if (this.active) q.mirror = 1; mf(...a); q.mirror = k; };
    this.shade = new Shade(app, this.layerShade.id); this.own.addChild(this.shade.e);
    const put = (b: Board, p: V3, rx = 0, ry = 0) => { this.base.addChild(b.e); b.e.setLocalPosition(p.x, p.y, p.z); b.e.setLocalEulerAngles(rx, ry, 0); return b; };
    this.words = put(new Board(app, B, 1536, 400, 1.72, 0.448, 0.5, 8), v3()); this.strip = put(new Board(app, B, 1280, 160, 0.72, 0.09, 0, 4), v3(0, 1.225, -0.925), -28); this.card = put(new Board(app, B, 900, 1040, 0.45, 0.52, 0, 4), v3(-1.2, 1.4, -0.72), -4, 59); this.caption = put(new Board(app, B, 2048, 640, 4.4, 1.375, 0.45, 8), v3());
    this.slip = put(new Board(app, B, 900, 560, 0.5, 0.311, 0, 6), v3(0.98, 1.3, -1.05), -6, -42); this.portrait = put(new Board(app, B, 256, 256, 0.24, 0.24, 0, 9), v3()); this.dot = put(new Board(app, B, 64, 64, 0.026, 0.026, 0, 30), v3()); const d = this.dot.paint('x')!; d.fillStyle = '#04110f'; d.beginPath(); d.arc(32, 32, 30, 0, 7); d.fill(); d.fillStyle = '#7ff3e2'; d.beginPath(); d.arc(32, 32, 21, 0, 7); d.fill(); this.dot.sent(); this.dot.mat.depthTest = false; this.dot.mat.update();
    this.ray = make(line(), this.own);
    this.page = new PageBoard(app, B, 3); this.base.addChild(this.page.e); this.page.onDraw = (ms) => { this.stats.page = ms; };
    // cinema: a second camera draws the world onto a screen in front of the bridge
    this.film = new pc.Texture(dev, { name: 'film', width: 1920, height: 1080, format: pc.PIXELFORMAT_SRGBA8, mipmaps: false, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
    this.cinema.addComponent('camera', { layers: this.world, priority: -3, fov: 50, nearClip: 0.06, farClip: 700, clearColor: new pc.Color(0.01, 0.012, 0.016), renderTarget: new pc.RenderTarget({ name: 'film', colorBuffer: this.film, depth: false, flipY: true } as any) }); this.own.addChild(this.cinema);
    const F = (this.cinemaFrame = new pc.CameraFrame(app, this.cinema.camera!)); F.rendering.toneMapping = pc.TONEMAP_ACES2; F.rendering.samples = 4; F.bloom.intensity = 0.018; F.bloom.blurLevel = 7; F.vignette.intensity = 0.35; F.vignette.inner = 0.55; F.vignette.outer = 1.25; F.vignette.curvature = 0.6; F.update(); this.cinema.enabled = false;
    this.filmMat = pictureMaterial(this.film); this.filmMat.blendType = pc.BLEND_NONE; this.filmMat.depthWrite = true; this.filmMat.update(); const mi = new pc.MeshInstance(board(dev, 5.7, 3.206, 0.62), this.filmMat); mi.cull = false; mi.drawBucket = 120; this.filmE.addComponent('render', { meshInstances: [mi], castShadows: false, layers: [B] }); this.base.addChild(this.filmE); this.filmE.enabled = false;
  }

  /** The picture is made by the game as always, only from another place. */
  private patchView() {
    const me = this, P = View.prototype as any, build = P.build, frame = P.frame, title = P.title, start = P.start, reticle = P.reticle, furnish = P.furnish;
    P.build = async function (this: View, step: any) { await build.call(this, step); me.furnish(this); };
    P.start = function (this: View, w: World) { start.call(this, w); me.fresh(w); };
    P.frame = function (this: any, dt: number, ahead: number, o: any) {
      if (!me.active) { frame.call(this, dt, ahead, o); return; }
      const w = this.w as World, p = w.player, q = p.q.clone(), k = p.alive ? ahead : 0; me.at.copy(p.p).addS(p.v, k).addS(p.push, k); me.seat(); me.screening(!!this.eye || !!w.drone); p.q.copy(turnY(me.heading)); const free = me.theatre ? null : me.facing(this);
      try { frame.call(this, dt, ahead, { third: false, fov: 95, sway: false, shake: false }); } finally { p.q.copy(q); free?.(); }
      if (me.theatre) me.shoot(this.camP, this.camQ, me.g.g.cam.camera.fov); else me.torch(this, w);
    };
    P.title = function (this: any, dt: number, fov: number) {
      if (!me.active) { title.call(this, dt, fov); return; }
      me.screening(false); me.at.set(16.3, 3.3, 20.6); me.heading = Math.atan2(16.3 - 11.5, 20.6 - 15.5) + 0.36; me.seat(); const free = me.facing(this); try { title.call(this, dt, fov); } finally { free(); }
    };
    // furniture is only drawn where somebody looks: both eyes together, or the camera of the sequence
    P.furnish = function (this: any, dt: number, zone: number = this.w.zone) {
      if (!me.active) { furnish.call(this, dt, zone); return; } let c: any = me.cinema.camera, px = 540 / Math.tan((me.g.g.cam.camera.fov * DEG) / 2);
      if (me.theatre) me.film1(this.camP, this.camQ, me.g.g.cam.camera.fov); else { const e = me.eyeP.clone().addS(me.eyeQ.fwd(), -0.12), q = me.eyeQ; me.wideV.setTRS(new pc.Vec3(e.x, e.y, e.z), new pc.Quat(q.x, q.y, q.z, q.w), pc.Vec3.ONE).invert(); me.wideP.setPerspective(116, 1.12, 0.05, 700); me.wide.camera.viewProjectionMatrix.mul2(me.wideP, me.wideV); c = me.wide; px = 860; }
      this.scars.frame(this.camP, this.g.q.particles); (this.props as PropSet).frame(dt, zone, this.camP, c, px);
    };
    P.reticle = function (this: any, dt: number, F: V3, R: V3, U: V3) { if (me.active) me.mark(this, dt); else reticle.call(this, dt, F, R, U); };
  }
  /** Sprites turn towards the real head, not towards the camera of the flat game. */
  private facing(v: any) {
    const f = this.eyeQ.fwd(), r = f.clone().cross(v3(0, 1, 0)); if (r.len2() < 0.05) r.copy(this.eyeQ.right()); r.norm(); const u = r.clone().cross(f).norm(), un: (() => void)[] = [];
    for (const b of [v.batch, v.over]) { b.begin = function (this: any) { Object.getPrototypeOf(this).begin.call(this, me.eyeP, r, u); }; un.push(() => { delete b.begin; }); } const me = this; return () => un.forEach((x) => x());
  }

  private patchGame() {
    const g = this.g;
    g.flying = () => tourFlight(this.o); g.capture = async () => { /* nothing to capture */ }; g.quality = () => this.quality(); g.gov.set = () => {}; g.gov.frame = () => {}; g.gov.goal = () => {};
    const c = g.ctl; c.locked = true; c.lock = async () => true; c.unlock = () => { c.active = false; this.latch = true; }; const poll = c.poll.bind(c), menu = c.menu.bind(c), clear = c.clear.bind(c);
    c.clear = () => { clear(); this.latch = true; }; c.poll = (i: Input) => (this.active ? this.fly(i, poll) : poll(i)); c.menu = () => { if (this.active) this.point(); else menu(); };
    c.buzz = (a: number, b: number, ms: number) => { const v = Math.min(1, a * 0.8 + b * 0.5); for (const h of this.t.hands) h.buzz(h === this.t.hands[this.aimHand] ? v : v * 0.4, ms); };
    // the ears are where the head is
    for (const n of ['frame', 'handle']) { const f = g.snd[n].bind(g.snd); g.snd[n] = (...a: any[]) => { const x = a[1] as World | null; if (!this.active || !x) return f(...a); const q = x.player.q.clone(); x.player.q.copy(this.eyeQ); try { return f(...a); } finally { x.player.q.copy(q); } }; }
    const warm = g.warm.bind(g); g.warm = async (...a: any[]) => { this.warming = true; try { await warm(...a); } finally { this.warming = false; } };
    g.menus.gate = (done: () => void) => { this.done = done; g.hud.keyName = (f: string) => KEYS[f] ?? f; g.key = (f: string) => this.short(f); g.menus.close(); this.door(); };
  }

  /* ------------------------------------------------ putting the headset on */
  /** Page in the browser window, before and after the time in the headset. */
  private door(text = '') {
    if (!this.cover) { this.cover = document.createElement('div'); this.cover.id = 'vrdoor'; document.body.append(this.cover); }
    const xr: any = (navigator as any).xr, c = this.cover; c.style.pointerEvents = 'auto'; c.hidden = false;
    c.innerHTML = `<div class="sign"><h1>Tolliver Deep</h1><p class="k">Headset version</p><p id="vrmsg"></p><button id="vrgo" class="main" disabled>Put on the headset and start</button><p class="fine">Stand up, with 2 m of free floor around you. Start with ten minutes. Take the headset off at once if you feel unwell.</p><p class="fine">Left stick: fly. Right stick: turn, up and down. Your hand aims, the trigger fires. Let go of both sticks and the ship stops. Y pauses, holding Y puts you back into the middle of the bridge.</p><p><a href="${encodeURI((window as any).FLAT ?? 'index.html')}">Back to the normal version</a></p></div>`;
    const msg = c.querySelector('#vrmsg')!, go = c.querySelector('#vrgo') as HTMLButtonElement; msg.textContent = text || 'Looking for a headset ...';
    const check = async () => {
      if (this.active || c.hidden) return; let ok = false; try { ok = !!(await xr?.isSessionSupported?.('immersive-vr')); } catch { /* no */ }
      go.disabled = !ok; msg.textContent = text || (ok ? 'The headset is ready.' : xr ? 'No headset found yet. Start Steam Link on the headset, then SteamVR on this computer. In SteamVR, open Settings, OpenXR and make SteamVR the active runtime. Then this page finds it by itself.' : 'This browser cannot use a headset. Open the page in Chrome.'); if (!ok) setTimeout(check, 2500);
    };
    xr?.addEventListener?.('devicechange', () => void check()); void check(); go.onclick = () => { go.disabled = true; void this.enter().catch((e) => this.door('The headset did not start: ' + (e?.message ?? e))); };
  }

  enter() {
    return new Promise<void>((ok, no) => {
      const dev: any = this.app.graphicsDevice, k = (window.devicePixelRatio || 1) / (dev.maxPixelRatio || 1); this.g.snd.start();
      this.app.xr!.start(this.g.g.cam.camera, pc.XRTYPE_VR, pc.XRSPACE_LOCALFLOOR, { framebufferScaleFactor: k * this.o.sharp, callback: (e: Error | null) => {
        if (e) { no(e); return; } this.active = true; this.zero.set = false; this.dark = 1; this.quality();
        const s = (this.app.xr as any).session as XRSession; s.addEventListener('visibilitychange', () => { if (s.visibilityState !== 'visible') this.rest(); });
        this.cover.style.pointerEvents = 'none'; this.g.g.canvas.style.pointerEvents = 'none'; this.cover.querySelector('.sign')!.innerHTML = '<h1>Tolliver Deep</h1><p>The game is running in the headset.</p>'; const d = this.done; this.done = null; if (d) d(); ok();
      } } as any);
    });
  }
  /** One or two words for the instruments. */
  private short(f: string) { const L = this.o.left; return ({ gun1: L ? 'X' : 'A', gun2: L ? 'X' : 'A', cycle: L ? 'X' : 'A', fire2: 'Grip', kite: L ? 'Right grip' : 'Left grip', tow: L ? 'Right grip' : 'Left grip', flare: 'Stick click', fire: 'Trigger' } as Record<string, string>)[f] ?? KEYS[f] ?? f; }
  private rest() { if (this.g.mode === 'play') this.g.pause(); }
  private left() { this.active = false; this.g.g.cam.setLocalPosition(0, 0, 0); this.g.g.cam.setLocalRotation(0, 0, 0, 1); this.screening(false); this.rest(); this.g.g.resize(); this.door('Welcome back. The game waits where you left it.'); (this.cover.querySelector('#vrgo') as HTMLButtonElement).disabled = false; }

  /** Everything that is wrong or too slow in a headset stays off. Below the goal of the headset the light effects go first. */
  quality() {
    const L = this.level, g = this.g.g; g.q = { scale: 1, bloom: L < 3, msaa: L < 2 ? 4 : 2, lights: L < 1 ? 24 : 12, particles: L < 1 ? 1 : 0.6, sun: L < 2 ? 1536 : 1024, cast: L < 1 ? 1 : 0, shafts: 0, mirror: 0, ao: false };
    g.frame.vignette.intensity = 0; g.apply();
  }

  /* ------------------------------------------------ where everything is */
  private fresh(w: World) {
    w.flight = tourFlight(this.o); w.diff = DIFFS[TOUR]; for (const c of w.level.currents ?? []) c.speed = Math.min(c.speed, MAXPUSH); this.heading = yawOf(w.player.q); this.mine = null; this.auto = false; this.blink = 1; this.at.copy(w.player.p);
    // a mirror turns once and then rests, so that a held trigger does not spin it past the right place
    const turn = w.turnMirror.bind(w), last = new Map<number, number>(); w.turnMirror = (m) => { const t = this.now; if (t - (last.get(m.i) ?? -9) < 0.8) return; last.set(m.i, t); turn(m); };
    const hit = w.hitThing.bind(w), rest = new Map<string, number>(); w.hitThing = (k, x) => { if (x.mine && k.hp === Infinity && !k.data.float && x.kind !== 'flare') { if (this.now - (rest.get(k.id) ?? -9) < 0.8) return; rest.set(k.id, this.now); } hit(k, x); };
    this.pilot = new Pilot(w); this.rushed = '';
    // the hedge that makes sense from one spot: looking at it with the head counts as much as pointing at it
    const own: any = w.script, crest = own.crest?.bind(own); if (crest) own.crest = (dt: number) => { const q = w.player.q, was = q.clone(), F = CREST.F; if (this.eyeQ.fwd().dot(F) > q.fwd().dot(F)) q.copy(this.eyeQ); try { crest(dt); } finally { q.copy(was); } };
  }
  private face(a: number) { this.heading = a; this.blink = 1; }
  /** Takes the place where the player stands right now as the middle of the bridge. */
  center() { const t = this.t; if (!t.seen) return; this.zero = { x: t.head.x, z: t.head.z, yaw: yawOf(t.headQ), eye: t.head.y, set: true }; this.low = t.head.y < 1.35 ? t.head.y - STAND : 0; this.wordYaw = 0; }
  /** Rig, bridge and eyes for this picture. */
  private seat() {
    const t = this.t, z = this.zero; if (t.resets !== this.resets) { this.resets = t.resets; z.set = false; } if (!z.set) this.center();
    const h = turnY(this.heading), y = turnY(-z.yaw); this.rigQ = h.clone().mul(y); const o = y.rot(v3(-z.x, 0, -z.z)); o.y = EYE - z.eye; this.rigP = h.rot(o).add(this.at);
    this.g.g.rig.setPosition(this.rigP.x, this.rigP.y, this.rigP.z); this.g.g.rig.setRotation(this.rigQ.x, this.rigQ.y, this.rigQ.z, this.rigQ.w);
    this.base.setPosition(this.at.x, this.at.y + EYE - z.eye + this.low, this.at.z); this.base.setRotation(h.x, h.y, h.z, h.w); this.eyeP = this.out(t.head); this.eyeQ = this.rigQ.clone().mul(t.headQ);
  }
  /** From the room of the player into the world. */
  private out(p: V3) { return this.rigQ.rot(p).add(this.rigP); }
  /** Height of the eyes above the floor of the bridge. */
  private get eye() { return this.zero.eye - this.low; }

  /** Sequences, and things the player steers from afar, play on a screen. */
  private screening(on: boolean) { if (on === this.theatre) return; this.theatre = on; this.blink = 1; }
  private wide = { camera: { viewProjectionMatrix: new pc.Mat4() } }; private wideV = new pc.Mat4(); private wideP = new pc.Mat4();
  private film1(p: V3, q: Quat, fov: number) { this.cinema.setPosition(p.x, p.y, p.z); this.cinema.setRotation(q.x, q.y, q.z, q.w); const c = this.cinema.camera!, m = this.g.g.cam.camera as pc.CameraComponent; c.fov = fov; if (c.farClip !== m.farClip) { c.nearClip = m.nearClip; c.farClip = m.farClip; c.clearColor = m.clearColor; } }
  private shoot(p: V3, q: Quat, fov: number) { this.film1(p, q, fov); this.seat(); }
  private torch(v: any, w: World) {
    if (!v.lampL.enabled) return; const f = this.aim, p = this.from.clone().addS(f, 0.35), q = Quat.look(f).mul(Quat.axis(1, 0, 0, Math.PI / 2)); void w; v.lampL.setPosition(p.x, p.y, p.z); v.lampL.setRotation(q.x, q.y, q.z, q.w); v.lampAim = { p, f: f.clone() };
  }
  /** Decides what the camera of the headset draws. */
  private look(kind: 'all' | 'inside') { if (this.shown === kind) return; this.shown = kind; const own = [this.layerShade.id, this.layerBridge.id]; this.g.g.cam.camera.layers = kind === 'all' ? [...this.world, ...own] : own; this.g.g.frame.update(); }

  /* ------------------------------------------------ hands on the controls */
  private get move() { return this.t.hands[this.o.left ? 1 : 0]; }
  private get turn() { return this.t.hands[this.o.left ? 0 : 1]; }
  /** Where the active hand points, in the world. Without controllers the head aims. */
  private sight() {
    const t = this.t; for (const [i, h] of t.hands.entries()) if (h.on && h.hit(0)) this.aimHand = i; if (!t.hands[this.aimHand].on && t.hands[1 - this.aimHand].on) this.aimHand = 1 - this.aimHand;
    const h = t.hands[this.aimHand]; if (h.on) { this.from = this.out(h.rp); return this.rigQ.clone().mul(h.rq).fwd(); } this.from = this.eyeP.clone().addS(this.eyeQ.up(), -0.12); return this.eyeQ.fwd();
  }

  private fly(i: Input, flat: (i: Input) => any) {
    const g = this.g, w = g.world as World, p = w.player, o = this.o, dt = this.dt, L = this.move, R = this.turn, still = { yaw: 0, pitch: 0, roll: 0 }; const pad = noInput(), l = flat(pad); Object.assign(i, noInput());
    if (this.mine) { const m = this.mine, d = Math.abs(m.x * p.q.x + m.y * p.q.y + m.z * p.q.z + m.w * p.q.w); if (d < 0.9999) this.face(yawOf(p.q)); } // somebody has put the ship somewhere else
    this.at.copy(p.p); this.seat(); const raw = this.sight(); if (g.question) return still;
    if (L.hit(5)) { g.action('pause'); return still; }
    if (this.latch && L.trigger < 0.3 && R.trigger < 0.3 && L.grip < 0.3 && R.grip < 0.3) this.latch = false; const press = (h: Hand) => !this.latch && h.trigger > 0.5;
    i.fire = press(L) || press(R) || pad.fire; i.fire2 = !this.latch && R.grip > 0.5 || pad.fire2;
    if (!this.latch && L.hit(1)) { if (w.tow) g.press.tow = true; else if (p.kites > 0) g.press.alt = true; } if (!w.tow && !p.kites && !this.latch && L.grip > 0.5) i.fire2 = true;
    if (R.hit(4)) g.action('cycle'); if (R.hit(5)) g.action('crumbs'); if (R.hit(3)) g.action('flare'); if (L.hit(4)) g.action('lamp'); if (L.hit(3)) { this.auto = !this.auto; g.hud.note(this.auto ? 'Biscuit flies. You shoot.' : 'You fly.'); }

    if (w.goalId !== this.rushed) { const was = RUSH[this.rushed], now = RUSH[w.goalId]; this.rushed = w.goalId; if (was !== now) { w.flight = tourFlight({ ...o, speed: Math.max(o.speed, now ?? 0) }); if (now && !this.auto) { this.auto = true; g.hud.note('Biscuit flies. You shoot.'); } else if (was && !now && this.auto) { this.auto = false; g.hud.note('You fly.'); } } }
    if (w.drone) { // steered from afar, seen on the screen
      if (this.auto && Math.hypot(L.x, L.y, R.x, R.y) > 0.5) { this.auto = false; g.hud.note('You fly.'); } this.mine = p.q.clone(); if (this.auto) { Object.assign(i, noInput()); (this.pilot as any).drive(dt, i); return still; }
      i.fwd = -L.y; i.side = L.x; i.yaw = R.x * 0.55; i.pitch = R.y * 0.45; i.lift = 0; this.mine = p.q.clone(); w.camOff.set(0, 0.32, 0); return still;
    }
    // turning
    const x = Math.abs(R.x) > Math.abs(R.y) * 0.8 ? R.x : 0, rise = Math.abs(R.y) > Math.abs(R.x) ? -R.y : 0; let spin = 0;
    if (o.turn === 'step') { const v = x || pad.yaw; if (Math.abs(v) > 0.6 && !this.turned) { this.turned = true; this.face(this.heading - Math.sign(v) * o.angle * DEG); R.buzz(0.15, 15); } else if (Math.abs(v) < 0.3) this.turned = false; } else { spin = (x || pad.yaw) * 62 * DEG; this.heading -= spin * dt; }
    // flying: the stick is meant from the bridge, not from the hand
    const d = v3(L.x + pad.side, rise + pad.lift, L.y - pad.fwd), idle = d.len() < 0.08, carried = p.push.len() > 5; if (!idle && this.auto && d.len() > 0.5) { this.auto = false; g.hud.note('You fly.'); }
    let go = turnY(this.heading).rot(d); if (idle && (this.auto || carried)) { go = this.helper.steer(w, dt, carried); const view = this.auto ? this.helper.look : null, way = view ? view.norm() : carried ? p.push : go; if (Math.hypot(way.x, way.z) > 0.5 * way.len() && way.len() > 0.4 && (this.auto || carried)) { const to = Math.atan2(-way.x, -way.z), off = Math.atan2(Math.sin(to - this.heading), Math.cos(to - this.heading)); if (Math.abs(off) > (view && this.helper.exact ? 12 : 38) * DEG && this.now > this.autoTurn) { this.autoTurn = this.now + 0.7; this.face(this.heading + Math.sign(off) * Math.min(Math.abs(off), 60 * DEG)); } } }
    // aiming
    const a = lean(w, this.from, raw); this.on = a.on; this.aim.lerp(a.d, damp(34, dt)).norm(); const f = Math.abs(this.aim.y) > 0.995 ? Quat.look(this.aim, this.eyeQ.fwd()) : Quat.look(this.aim); p.q.copy(f).norm(); this.mine = p.q.clone(); w.camOff.copy(p.q.unrot(sub(this.from, p.p)));
    const s = p.q.unrot(go); i.side = s.x; i.lift = s.y; i.fwd = -s.z; i.boost = pad.boost || (this.auto && this.helper.boost); if (this.auto && this.helper.hook) g.press.tow = true; void l; if (p.push.len() > MAXPUSH) p.push.mul(MAXPUSH / p.push.len());
    // on a line that is tied to the building the slow ship pulls as hard as the fast one
    const line: any = w.tow; w.flight.accel = line?.hooked && line.held !== 'load' ? 16 : 5;
    // the edge of the view closes with speed and turning
    const v = p.v.len() + p.push.len(), want = p.alive ? o.tunnel * clamp((v - 1.5) / 8, 0, 1) * 0.92 + (spin ? o.tunnel * 0.4 : 0) : 0; this.edge += (Math.min(0.97, want) - this.edge) * damp(want > this.edge ? 5 : 2.5, dt);
    return still;
  }
  private autoTurn = 0; private pilot!: Pilot; private rushed = '';

  /** Hands in menus, questions and sequences. */
  private point() {
    const g = this.g, L = this.move, R = this.turn, t = this.t, pg = this.page, any = [L, R].some((h) => [0, 1, 4, 5].some((b) => h.hit(b))); this.edge *= 0.9;
    if (g.mode === 'scene' && !g.question) { if (any) g.ctl.onMenu('ok'); return; }
    const d = this.sight(), h = t.hands[this.aimHand]; this.aim.copy(d); let u = 0, v = 0, on = false;
    if (pg.open && pg.ready) {
      const m = pg.e.getWorldTransform().clone().invert(), a = m.transformPoint(new pc.Vec3(this.from.x, this.from.y, this.from.z)), b = m.transformVector(new pc.Vec3(d.x, d.y, d.z)); if (b.z < -1e-3) { const k = -a.z / b.z, x = a.x + b.x * k, y = a.y + b.y * k; u = x / pg.w + 0.5; v = 0.5 - y / pg.h; on = k > 0 && u > 0 && u < 1 && v > 0 && v < 1; this.reach = on ? k : 0; }
    }
    if (!on) this.reach = 0; const trig = h.on ? h.hit(0) : false; pg.point(u, v, on, trig, h.up(0), R.y || 0, this.dt);
    if (R.hit(4) || L.hit(4)) g.ctl.onMenu('ok'); if (R.hit(5)) g.ctl.onMenu('back'); if (L.hit(5) && !g.question) { if (g.mode === 'pause') g.action('pause'); else g.ctl.onMenu('back'); } if (R.hit(1)) g.ctl.onMenu('next'); if (L.hit(1)) g.ctl.onMenu('prev');
    const k = Math.max(Math.abs(L.x), Math.abs(L.y)) > 0.5 ? (Math.abs(L.x) > Math.abs(L.y) ? (L.x > 0 ? 'right' : 'left') : L.y > 0 ? 'down' : 'up') : ''; if (k && (k !== this.menuDir || this.now > this.menuAt)) { this.menuAt = this.now + (k !== this.menuDir ? 0.38 : 0.12); g.ctl.onMenu(k); } this.menuDir = k;
  }
  private reach = 0;

  /* ------------------------------------------------ crosshair in the room */
  private mark(v: any, dt: number) {
    const o = v.over, w = v.w as World, p = w.player, c = this.eyeP; o.begin(c); if (p.alive && this.g.mode === 'play') {
      const D = Math.min(90, w.arms.aim(this.from, this.aim, 90)), m = this.from.clone().addS(this.aim, D - 0.15), dist = m.dist(c), s = dist * 0.021, R = o.camR as V3, U = o.camU as V3, hit = v.hitMark; v.hitMark = Math.max(0, hit - dt * 6);
      const C = hit > 0 ? [2, 0.5, 0.12] : p.gun === 'gauss' ? [0.25, 0.9, 1.9] : p.gun === 'magnum' ? [1.7, 1.25, 0.4] : [0.12, 1.3, 1], segs: [V3, V3, number, number[]][] = [], at = (x: number, y: number) => m.clone().addS(R, x).addS(U, y), g = s * (0.95 + p.recoil * 0.6), th = s * 0.2;
      for (let i = 0; i < 4; i++) { const a = p.gun === 'gauss' ? i * 1.5708 + 0.7854 : i * 1.5708, x = Math.cos(a), y = Math.sin(a); segs.push([at(x * g, y * g), at(x * (g + s * 0.9), y * (g + s * 0.9)), th, C]); }
      const L = this.on as any ?? p.lock; if (L && L.hp > 0) { const d = L.p.dist(c), q = L.def.r * 1.25 + d * 0.006, t = d * 0.0042, K = [1.9, 0.38, 0.08], y = L.p.clone().addS(U, q * 1.22), hw = q * 0.95, f = Math.max(0.02, L.hp / L.max);
        for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const k = L.p.clone().addS(R, sx * q).addS(U, sy * q); segs.push([k, k.clone().addS(R, -sx * q * 0.4), t, K], [k, k.clone().addS(U, -sy * q * 0.4), t, K]); } segs.push([y.clone().addS(R, -hw), y.clone().addS(R, -hw + 2 * hw * f), t * 1.4, K]); }
      for (const [A, B, t] of segs) { const d = sub(B, A).norm().mul(t * 0.5); o.streak(FX.solid, A.clone().sub(d), B.clone().add(d), t * 1.15, 0, 0, 0, 0.55); } for (const [A, B, t, K] of segs) o.streak(FX.solid, A, B, t * 0.5, K[0], K[1], K[2], 1);
      o.sprite(FX.dot, m, s * 0.34, 0, 0, 0, 0, 0.6); o.sprite(FX.dot, m, s * 0.19, 0, C[0], C[1], C[2], 1);
      // a thin thread from the hand shows which way it points
      const e = this.from.clone().addS(this.aim, Math.min(D, 9)); o.streak(FX.beam, this.from.clone().addS(this.aim, 1.2), e, 0.012, C[0] * 0.10, C[1] * 0.10, C[2] * 0.10);
    } o.end();
  }

  /* ------------------------------------------------ last step before the picture */
  private after() {
    if (!this.active || !this.view) return; const g = this.g, w = g.world as World, dt = this.dt, load = g.mode === 'load', play = g.mode === 'play', L = this.move, now = performance.now();
    if (!this.own.enabled) this.own.enabled = true; // sequences outside the hotel switch everything off
    this.seat(); this.watchSpeed(dt); if (L.held(5, now) > 0.8 && !this.paused) { this.paused = true; this.center(); this.seat(); this.blink = 1; L.buzz(0.5, 60); } else if (!L.down(5)) this.paused = false;
    const cine = this.theatre && !load; this.look(load || cine ? 'inside' : 'all'); this.cinema.enabled = cine || (load && this.warming); if (load && this.warming) { const v: any = this.view; this.cinema.setPosition(v.camP.x, v.camP.y, v.camP.z); this.cinema.setRotation(v.camQ.x, v.camQ.y, v.camQ.z, v.camQ.w); }
    const ex = this.app.scene.exposure, eye = this.eye; for (const b of [this.words, this.strip, this.card, this.caption, this.dot]) b.exposure(ex); this.filmMat.setParameter('uExposure', ex); this.page.exposure(ex);
    this.filmE.enabled = cine; if (cine) { this.filmE.setLocalPosition(0, eye + 0.3, -4.4); this.filmMat.setParameter('uGain', clamp(1 - (+$('fade').style.opacity || 0), 0, 1)); }

    // hands
    for (const [i, a] of [this.lampL, this.lampR].entries()) { const h = this.t.hands[i]; a.e.enabled = h.on; if (h.on) { const p = this.out(h.rp), q = this.rigQ.clone().mul(h.rq); a.e.setLocalPosition(p.x, p.y, p.z); a.e.setLocalRotation(q.x, q.y, q.z, q.w); a.light(this.at, dt); } }
    const ship = this.g.world?.player, M = this.magnum, mh = this.t.hands[this.aimHand]; M.e.enabled = !!ship && ship.alive && ship.gun === 'magnum' && !this.g.world.drone && this.g.mode === 'play' && mh.on;
    if (M.e.enabled) { // it trembles under pressure and kicks when it goes off
      const k = ship!.shake, t = this.now, kick = Math.max(0, ship!.recoil), q = this.rigQ.clone().mul(mh.rq), p = this.out(mh.rp).add(q.rot(v3(Math.sin(t * 67) * k * k * 0.003, Math.sin(t * 31) * k * 0.005, kick * 0.03))); q.mul(Quat.axis(1, 0, 0, kick * 0.16 + Math.sin(t * 31 + 1) * k * 0.05)).mul(Quat.axis(0, 0, 1, Math.sin(t * 53) * k * 0.05));
      (this.aimHand ? this.lampR : this.lampL).e.enabled = false; M.e.setLocalPosition(p.x, p.y, p.z); M.e.setLocalRotation(q.x, q.y, q.z, q.w); M.light(this.at, dt); if (k > 0.05 && (this.buzzT -= dt) <= 0) { this.buzzT = 0.08; mh.buzz(0.06 + k * 0.3, 50); }
    } this.inner.light(this.at, dt);

    // menus and questions
    const ask = !!g.question, root = $('screen').childElementCount > 0 ? $('screen') : null; this.page.show(root); this.page.frame(now, load); { const z = ask ? 1.25 : 1, y = ask ? 0.3 : 0.04, s = this.room(this.roomP, !!root && g.mode !== 'title' && g.mode !== 'gate', v3(0, y, -2.2), (this.page.w * z) / 2, (this.page.h * z) / 2, 0); this.page.e.setLocalPosition(0, eye + y * s, -2.2 * s); this.page.e.setLocalScale(z * s, z * s, z * s); }
    this.dot.e.enabled = !!root && this.reach > 0 && (!play || ask); this.ray.e.enabled = !!root && this.t.hands[this.aimHand].on; if (this.ray.e.enabled) { const l = this.reach || 1.4, q = Quat.look(this.aim); this.ray.e.setLocalPosition(this.from.x, this.from.y, this.from.z); this.ray.e.setLocalRotation(q.x, q.y, q.z, q.w); this.ray.e.setLocalScale(1, 1, l); this.ray.light(this.at, dt); } if (this.dot.e.enabled) { const p = this.from.clone().addS(this.aim, this.reach - 0.01); this.dot.e.setPosition(p.x, p.y, p.z); }

    this.texts(play, cine, !!root, eye);

    // darkness: soft when a menu is open, complete when the ship is lost or the player jumps
    this.blink = Math.max(0, this.blink - dt * 5.5); const dead = play && !w.player.alive, all = load || cine ? 1 : dead ? 0.985 : g.mode === 'title' || g.mode === 'gate' ? 0.2 : root ? (ask ? 0.45 : 0.82) : 0; this.dark += (all - this.dark) * damp(all > this.dark ? 9 : 6, dt); if (load || cine) this.dark = 1;
    this.red = Math.max(0, Math.max(this.red - dt * 2, ((this.view as any).flashHurt ?? 0) * 0.55)); this.shade.ink(this.red); this.shade.set(Math.max(this.dark, Math.min(1, this.blink * 1.4)), play && !dead ? Math.max(this.edge, this.red) : 0, 47 - this.edge * 13); this.shade.place(this.eyeP, this.eyeQ.fwd());
  }

  private roomP = { l: [1, 1, 1, 1, 1], i: 0, s: 1, on: false }; private roomW = { l: [1, 1, 1, 1, 1], i: 0, s: 1, on: false };
  /**
   * Walls and furniture must not cut into a board. 1: it hangs at its usual place. Smaller: it comes closer to the eyes and
   * shrinks with the distance, so it looks the same. c: its center seen from the eyes, w, h: half its size. One ray per picture, the middle and the corners in turn.
   */
  private room(k: { l: number[]; i: number; s: number; on: boolean }, on: boolean, c: V3, w: number, h: number, yaw: number) {
    const W = this.g.world as World | null, first = on && !k.on; k.on = on; if (!on || !W?.player) return (k.s = 1); const M = this.base.getWorldTransform(), eye = this.eye, n = v3();
    for (let j = 0; j < (first ? 5 : 1); j++) {
      const i = (k.i = (k.i + 1) % 5), x = i ? (i & 1 ? -w : w) : 0, y = i ? (i < 3 ? -h : h) : 0, q = M.transformPoint(new pc.Vec3(c.x + Math.cos(yaw) * x, eye + c.y + y, c.z - Math.sin(yaw) * x)), d = v3(q.x, q.y, q.z).sub(this.eyeP), l = d.len(); d.mul(1 / (l || 1));
      let t = l + 0.3; if (W.bvh.cast(this.eyeP, d, t)) t = W.bvh.hitT; for (const o of W.things) if (o.visible) t = Math.min(t, o.ray(this.eyeP, d, t, 0, n)); t = Math.min(t, W.props.ray(this.eyeP, d, t, 0, n)?.t ?? t); k.l[i] = Math.min(1, (t - 0.15) / l);
    }
    const want = Math.max(0.42, Math.min(...k.l)); return (k.s = first ? want : k.s + (want - k.s) * damp(want < k.s ? 14 : 2.5, this.dt));
  }

  /** Subtitles, goal, hints. The words come from the page of the flat game, so nothing is written twice. */
  private texts(play: boolean, cine: boolean, menu: boolean, eye: number) {
    const text = (id: string) => $(id).textContent ?? '', hud = !$('hud').hidden, F = '"Bahnschrift","DIN Alternate","Roboto Condensed","Arial Narrow",sans-serif', serif = getComputedStyle(document.body).fontFamily || 'sans-serif', size = this.g.s.subSize as number;
    const H = this.g.hud, say = H.now && $('say').classList.contains('on') ? [text('who'), text('line')] : null, pull = hud && $('prompt').classList.contains('on') ? text('prompt') : '', note = hud && $('note').classList.contains('on') ? text('note') : pull ? this.hint(pull) : '', dead = hud && !$('dead').hidden; const lines = dead ? ['', 'Ship lost. A replacement is on its way.'] : say, who = say ? getComputedStyle($('say')).getPropertyValue('--who') : '';
    // subtitles follow the head slowly when it turns far away from them
    const yaw = yawOf(turnY(-this.heading).mul(this.eyeQ)), off = Math.atan2(Math.sin(yaw - this.wordYaw), Math.cos(yaw - this.wordYaw)); if (Math.abs(off) > 0.42) this.wordYaw += (off - Math.sign(off) * 0.34) * damp(3, this.dt); if (cine) this.wordYaw = 0;
    const W = this.words; W.e.enabled = !!(lines || note) && (!menu || cine || !!this.g.question); const sy = Math.sin(this.wordYaw), cy = Math.cos(this.wordYaw), s = this.room(this.roomW, W.e.enabled && !cine, v3(-sy * 2.2, -0.5, -cy * 2.2), W.w * 0.42, W.h / 2, this.wordYaw), r = cine ? 3.5 : 2.2 * s, k = cine ? 1.75 : s; if (W.e.enabled) {
      W.e.setLocalPosition(-sy * r, eye - (cine ? 1.42 : 0.5 * s), -cy * r); W.e.setLocalEulerAngles(cine ? -14 : -14, (this.wordYaw * 180) / Math.PI, 0); W.e.setLocalScale(k, k, k);
      const c = W.paint([lines?.join('|'), note, size].join('#')); if (c) {
        let y = W.ph - 14; if (lines) { const px = Math.round(58 * size); c.font = `600 ${px}px ${serif}`; const l = wrap(c, lines[1], W.pw - 130), lh = px * 1.26, h = l.length * lh + (lines[0] ? px * 0.86 : 0) + 34, w = Math.min(W.pw - 8, Math.max(...l.map((x) => c.measureText(x).width), 260) + 84); this.box = { w: w / W.pw, y: 0.5 - (y - h / 2) / W.ph }; c.fillStyle = 'rgba(3,12,12,.9)'; c.beginPath(); c.roundRect((W.pw - w) / 2, y - h, w, h, 18); c.fill(); let b = y - h + 14; c.textAlign = 'center'; if (lines[0]) { c.fillStyle = who || '#ffc066'; c.font = `600 ${Math.round(px * 0.66)}px ${serif}`; b += px * 0.72; c.fillText(lines[0], W.pw / 2, b); } c.fillStyle = '#ffffff'; c.font = `600 ${px}px ${serif}`; for (const x of l) { b += lh; c.fillText(x, W.pw / 2, b - px * 0.12); } y -= h + 14; }
        if (note && y > 60) { c.textAlign = 'center'; c.font = `600 40px ${serif}`; const w = c.measureText(note).width + 60; c.fillStyle = 'rgba(3,12,12,.7)'; c.beginPath(); c.roundRect((W.pw - w) / 2, y - 62, w, 62, 14); c.fill(); c.fillStyle = '#ffd99a'; c.fillText(note, W.pw / 2, y - 18); } W.sent();
      }
    }
    // portrait of the speaker, left of the words
    const f = this.portrait, on1 = !!say && W.e.enabled && this.g.s.faces; f.e.enabled = on1; if (on1) { f.e.setLocalPosition(0, 0, 0); const q = W.e.getLocalRotation(), o = q.transformVector(new pc.Vec3(-(this.box.w * W.w * k) / 2 - 0.15 * k, this.box.y * W.h * k, 0.03 + 0.09 * this.box.w * this.box.w)), b = W.e.getLocalPosition(); f.e.setLocalPosition(b.x + o.x, b.y + o.y, b.z + o.z); f.e.setLocalRotation(q); f.e.setLocalScale(k, k, k); if ((this.faceT -= this.dt) <= 0) { this.faceT = 1 / 24; const c = f.paint(String(this.now)); if (c) { c.save(); c.beginPath(); c.roundRect(4, 4, 248, 248, 30); c.fillStyle = '#04201e'; c.fill(); c.clip(); c.drawImage(H.face, 0, 0, 256, 256); c.restore(); f.sent(); } } }
    // a luggage tag that was found (four lines) or an activity that was tried (three)
    const T1 = $('found'), S1 = this.slip; S1.e.enabled = hud && T1.className === 'on'; if (S1.e.enabled) { const p = [...T1.querySelectorAll('p,h3')].map((e) => e.textContent ?? ''), c = S1.paint(p.join('|')); if (c) { c.fillStyle = '#f0e6cf'; c.beginPath(); c.roundRect(6, 6, 888, 548, 26); c.fill(); c.fillStyle = '#0b2a28'; c.beginPath(); c.arc(450, 52, 20, 0, 7); c.fill(); c.textAlign = 'left'; c.fillStyle = '#8a5a1c'; c.font = `500 38px ${serif}`; c.fillText(p[0], 56, 128); c.fillStyle = '#1d2a2b'; c.font = `600 66px ${serif}`; c.fillText(p[1] ?? '', 56, 208, 780); c.font = `500 40px ${serif}`; let y = 268; if (p.length > 3) { c.fillText(p[2], 56, y); y = 340; } for (const l of wrap(c, p[p.length - 1] ?? '', 780).slice(0, 5)) { c.fillText(l, 56, y); y += 52; } S1.sent(); } }
    const goal = play ? text('goal') : ''; this.strip.e.enabled = !!goal; if (goal) { const n = $('goal').classList.contains('new'), c = this.strip.paint(goal + n + this.auto); if (c) { const S = this.strip; c.fillStyle = n ? '#0d4a45' : '#04201e'; c.beginPath(); c.roundRect(4, 4, S.pw - 8, S.ph - 8, 22); c.fill(); c.strokeStyle = '#1b6a62'; c.lineWidth = 4; c.stroke(); let px = 56; do { c.font = `600 ${px}px ${F}`; px -= 3; } while (c.measureText(goal).width > S.pw - 70 && px > 26); const l = c.measureText(goal).width > S.pw - 70 ? wrap(c, goal, S.pw - 70) : [goal]; c.fillStyle = '#eafffb'; c.textAlign = 'center'; c.textBaseline = 'middle'; l.slice(0, 2).forEach((x, i) => c.fillText(x, S.pw / 2, S.ph / 2 + (i - (Math.min(2, l.length) - 1) / 2) * (px + 10))); S.sent(); } }
    this.card.e.enabled = this.o.card && play; if (this.card.e.enabled) { const c = this.card.paint('card' + this.o.left + this.o.turn); if (c) this.drawCard(c, F); }
    // titles and the hint how to skip belong to the cinema
    const T = $('card'), on = cine && T.classList.contains('on'), skip = cine && $('cine').classList.contains('hint'), C = this.caption; C.e.enabled = on || skip; if (C.e.enabled) { C.e.setLocalPosition(0, eye + 0.25, -4.1); const c = C.paint([on ? T.textContent : '', skip].join('#')); if (c) { c.textAlign = 'center'; c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 24; c.fillStyle = '#fff3df'; if (on) { c.font = `600 150px ${serif}`; c.fillText(T.children[0].textContent ?? '', C.pw / 2, 300); c.font = `500 62px ${serif}`; c.fillStyle = '#ffd99a'; c.fillText(T.children[1].textContent ?? '', C.pw / 2, 400); } if (skip) { c.font = `500 46px ${serif}`; c.fillStyle = '#eafffb'; c.fillText('Press again to skip', C.pw / 2, 610); } c.shadowBlur = 0; C.sent(); } }
  }
  private box = { w: 1, y: 0 };
  /** The prompt of the flat game puts the button in front of the words. */
  private hint(t: string) { const k = this.g.hud.keyName('tow'); return t.startsWith(k) ? `${t.slice(k.length)}: ${k}` : t; }
  private drawCard(c: CanvasRenderingContext2D, F: string) {
    const S = this.card, [a, b] = this.o.left ? ['RIGHT HAND', 'LEFT HAND'] : ['LEFT HAND', 'RIGHT HAND']; c.fillStyle = '#04201ef0'; c.beginPath(); c.roundRect(6, 6, S.pw - 12, S.ph - 12, 24); c.fill(); c.strokeStyle = '#1b6a62'; c.lineWidth = 6; c.stroke(); let y = 84;
    const head = (t: string) => { c.font = `700 50px ${F}`; c.fillStyle = '#ffc066'; c.fillText(t, 50, y); y += 60; }, row = (k: string, v: string) => { c.font = `700 42px ${F}`; c.fillStyle = '#7ff3e2'; c.fillText(k, 50, y); c.font = `500 42px ${F}`; c.fillStyle = '#eafffb'; c.fillText(v, 330, y); y += 55; };
    head(a); row('Stick', 'fly, let go to stop'); row('Stick click', 'Biscuit flies for you'); row('Trigger', 'fire'); row('Grip', 'tow line, Kite, Hound'); row(this.o.left ? 'A' : 'X', 'lamp'); row(this.o.left ? 'B' : 'Y', 'pause, hold: center'); y += 26; head(b); row('Stick', this.o.turn === 'step' ? 'turn in steps, up, down' : 'turn, up, down'); row('Stick click', 'flare'); row('Trigger', 'fire'); row('Grip', 'Hound missile'); row(this.o.left ? 'X' : 'A', 'change the gun'); row(this.o.left ? 'Y' : 'B', 'show me the way'); S.sent();
  }

  /** Two seconds of slow pictures take one step of quality back. It never comes back during the game. */
  private watchSpeed(dt: number) { const s: any = (this.app.xr as any).session, goal = 1 / (s?.frameRate || 90); if (this.g.mode !== 'play') { this.slow = 0; return; } this.slow = dt > goal * 1.35 ? this.slow + dt : Math.max(0, this.slow - dt * 0.7); if (this.slow > 2.5 && this.level < 3 && this.o.auto) { this.level++; this.slow = -2; this.quality(); } }
  save() { writeVr(this.o); if (this.g.world) this.g.world.flight = tourFlight(this.o); }
}

const none = document.createElement('div'), $ = (id: string) => document.getElementById(id) ?? none;
