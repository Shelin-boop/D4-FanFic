import { sampleSore, soreMaterials } from './foe-scars';
import * as pc from 'playcanvas';
import { TINT } from '../ui/tints';
import { Monitor } from './monitor';
import { Quat, Rng, V3, clamp, damp, raySphere, sub, v3, cross } from '../core/math';
import type { ChapterId, ShipKind } from '../level/types';
import type { Ev } from '../sim/events';
import { SHIPS } from '../sim/ships';
import type { Thing, World } from '../sim/world';
import type { Backdrop } from '../scenes/backdrop';
import type { Scene } from '../scenes/types';
import { CHAPTER_MODELS } from './chapter-models';
import { Dash } from './dash';
import { LIT, SUNLIT } from './daylight';
import { Festive, hat } from './festive';
import { Chips } from './chips';
import { Litter, type Scrap } from './litter';
import { Scars } from './scars';
import { FoeView, IMPACT } from './foe-view';
import { Effects, LightReq, QuadBatch } from './fx';
import { Gfx } from './gfx';
import { Debris } from './wreck';
import { CockpitLife } from './cockpit-life';
import { Kit, Part } from './kit';
import { LevelView } from './level-view';
import { Unseen } from './unseen';
import type { Library } from './surfaces';
import { PropItem, PropLibrary, PropSet } from './props';
import * as Mod from './models';
import { KINDS, PODS, Rig, buildShips, partsOf } from './own-ship';
import { cork, gift } from './champagne';
import { outfit, outfitKey, outfitPod, seenFrom } from './outfit';
import { FX, fxTexture, paint } from './textures';

export type Model = { part: Part; mesh: pc.Mesh }[];

/** Strongest light that a lamp may throw on the ship. */
const SHY = 6;
const outlines = new WeakMap<Model, pc.Mesh | null>();
/** The solid parts of a model in one mesh without colors, for its shadow. */
function outline(model: Model) {
  let m = outlines.get(model); if (m !== undefined) return m; const pos: number[] = [], idx: number[] = [], P: number[] = [], I: number[] = [];
  for (const x of model) { if (x.part === 'glow' || x.part === 'glass') continue; P.length = I.length = 0; x.mesh.getPositions(P); x.mesh.getIndices(I); const n = pos.length / 3; for (const v of P) pos.push(v); for (const i of I) idx.push(i + n); }
  let far = 0; for (let i = 0; i < pos.length; i += 3) far = Math.max(far, pos[i] ** 2 + pos[i + 1] ** 2 + pos[i + 2] ** 2);
  m = null; if (idx.length && far > 0.02) { // nobody misses the shadow of a bolt
    m = new pc.Mesh(model[0].mesh.device); m.setPositions(pos); m.setIndices(idx); m.update(pc.PRIMITIVE_TRIANGLES); (m as any).incRefCount(); } outlines.set(model, m); return m;
}

/** The cockpit reaches further than the ship's round hull, so a wall right next to the ship would cut into it. Its parts write a depth close to the eye and always stay in front. */
function snug<T extends pc.StandardMaterial>(m: T) {
  for (const [lang, decl, line] of [[pc.SHADERLANGUAGE_GLSL, 'uniform float uSnug;', 'gl_Position.z = mix(gl_Position.z, -gl_Position.w, uSnug * 0.5);'], [pc.SHADERLANGUAGE_WGSL, 'uniform uSnug: f32;', 'output.position.z = output.position.z * (1.0 - uniform.uSnug * 0.5);']] as const) { const c = m.getShaderChunks(lang); c.set('litUserDeclarationVS', '\n' + decl + '\n'); c.set('litUserMainEndVS', '\n  ' + line + '\n'); }
  m.shaderChunksVersion = '2.25'; m.setParameter('uSnug', 0); m.update(); return m;
}

/** A movable object: meshes, its own light probe and reflections. */
export class Actor {
  /** where the light was sampled last */ at = v3(); e = new pc.Entity(); mis: pc.MeshInstance[] = []; sh = new Float32Array(27); zone = -1; fresh = true; t = 0;
  /** 0..1: takes only little of the color of the light, because foam has to stay white in an orange tunnel */ private pale = 0; private casts = false; private parts: Part[] = []; private dim = -1; private bulbs: pc.MeshInstance[] = []; private lampK = '';
  constructor(private v: View, model: Model, parent: pc.GraphNode, private shadow = true) {
    for (const m of model) { const i = new pc.MeshInstance(m.mesh, v.mat[m.part]); this.mis.push(i); this.parts.push(m.part); if (m.part === 'glow') this.bulbs.push(i); if (m.part === 'foam') this.pale = 0.7; }
    this.e.addComponent('render', { meshInstances: this.mis, castShadows: false, layers: shadow ? v.seen : [pc.LAYERID_WORLD] }); (parent as pc.Entity).addChild(this.e);
    const s = shadow ? outline(model) : null; if (s) { const c = new pc.MeshInstance(s, v.dark, this.e); c.castShadows = true; this.solid = [c]; }
    for (const m of this.mis) m.setParameter('ambientSH[0]', this.sh); this.cast(true);
  }
  /** all solid parts as one mesh, because a shadow does not care about materials */ private solid: pc.MeshInstance[] = [];
  /** Throws shadows or not. The list of casters is kept by hand, because the same mesh is also in the layer of the pool. */
  cast(on: boolean) { for (const k of this.kids) k.cast(on); on = on && this.shadow && this.solid.length > 0; if (on === this.casts) return; this.casts = on; const l = this.v.casters; if (on) l.addShadowCasters(this.solid); else l.removeShadowCasters(this.solid); }
  private kids: Actor[] = [];
  /** shows marks where it was hit, see foe-scars.ts */ sore(data: Float32Array) { for (let i = 0; i < this.mis.length; i++) { const m = this.mis[i], to = this.v.sore[this.parts[i]]; if (!to) continue; if (m.material !== to) m.material = to; m.setParameter('uWound[0]', data); } }
  /** part of the cockpit, see above */ snug() { for (const m of this.mis) m.setParameter('uSnug', 1); return this; }
  child(model: Model) { const k = new Actor(this.v, model, this.e); this.kids.push(k); return k; }
  /** takes a part off again */ drop(k: Actor) { const i = this.kids.indexOf(k); if (i >= 0) this.kids.splice(i, 1); k.destroy(); }
  place(p: V3, q: Quat) { this.e.setLocalPosition(p.x, p.y, p.z); this.e.setLocalRotation(q.x, q.y, q.z, q.w); }
  light(p: V3, dt: number, kids: Actor[] = []) {
    this.t -= dt; if (this.t > 0 && !this.fresh) return; this.t = 0.05;
    const z = this.v.lv.sample(p, this.sh, this.fresh ? 1 : 0.35); this.fresh = false; if (this.pale) for (let i = 0; i < 27; i += 3) { const s = this.sh, l = s[i] * 0.3 + s[i + 1] * 0.55 + s[i + 2] * 0.15, k = this.pale; s[i] += (l - s[i]) * k; s[i + 1] += (l - s[i + 1]) * k; s[i + 2] += (l - s[i + 2]) * k; }
    if (this.v.lv.dim[z] === undefined) return;
    for (const k of [this, ...kids]) {
      if (k !== this) k.sh.set(this.sh); if (k.shine) k.lit(this.e, k.shine / Math.max(0.3, this.v.exposure));
      for (const m of k.mis) { m.setParameter('ambientSH[0]', k.sh); if (k.zone !== z) { m.setParameter('texture_envAtlas', this.v.lv.env[z]); m.mask = LIT | (this.v.lv.level.zones[z].sun ? SUNLIT : 0); } if (this.dim !== this.v.lv.dim[z]) m.setParameter('material_reflectivity', this.v.lv.dim[z]); } k.zone = z;
    }
  }
  /** how bright a small thing in the cockpit is at least, in the light of the screens around it */ shine = 0;
  /** Lifts a thing that would be a dark shape. The light comes from behind the pilot and a little from above, as the instruments would throw it back from the seat. */
  private lit(seat: pc.Entity, least: number) {
    const s = this.sh, miss = least - (s[0] * 0.3 + s[1] * 0.6 + s[2] * 0.1); if (miss <= 0) return; const m = seat.getWorldTransform().data, d = [m[8] * 0.8 + m[4] * 0.5, m[9] * 0.8 + m[5] * 0.5, m[10] * 0.8 + m[6] * 0.5];
    for (let c = 0; c < 3; c++) { const v = miss * [1.04, 1, 0.86][c]; s[c] += v; for (let a = 0; a < 3; a++) s[3 + a * 3 + c] += v * 0.75 * d[a]; }
  }
  /** Color and glow of one object, on top of its model. */
  tint(c?: [number, number, number], glow = 1) {
    if (glow !== this.glows) { this.glows = glow; for (const m of this.mis) m.setParameter('material_emissiveIntensity', 3.2 * glow); } const o = this.tone; if (!c || (o && o[0] === c[0] && o[1] === c[1] && o[2] === c[2])) return;
    this.tone = [c[0], c[1], c[2]]; for (const m of this.mis) m.setParameter((m.material as pc.StandardMaterial).useLighting ? 'material_diffuse' : 'material_emissive', this.tone);
  }
  /** Color of the glowing parts, for models whose glow is white. The array may change later, it is read every frame. */
  neon(c: [number, number, number]) { const o = this.neonC; if (o && o[0] === c[0] && o[1] === c[1] && o[2] === c[2]) return; this.neonC = [c[0], c[1], c[2]]; const v = this.neonC.map((x) => Math.pow(x, 2.2)); for (const m of this.mis) m.setParameter('material_emissive', v); }
  private neonC: [number, number, number] | null = null;
  private glows = 1; private tone: [number, number, number] | null = null;
  /** Factor on the color of its lamps. */
  lamp(c: [number, number, number]) { const k = c.map((x) => x.toFixed(2)).join(); if (k === this.lampK) return; this.lampK = k; for (const m of this.bulbs) m.setParameter('material_emissive', c); }
  /** Light that does not come from a room: objects of a sequence outside the level. */
  fixed(sh: Float32Array, env: pc.Texture) { this.sh.set(sh); for (const m of this.mis) { m.setParameter('ambientSH[0]', this.sh); m.setParameter('texture_envAtlas', env); m.setParameter('material_reflectivity', 1); m.mask = LIT; } for (const k of this.kids) k.fixed(sh, env); }
  show(on: boolean) { if (this.e.enabled !== on) this.e.enabled = on; this.cast(on); }
  /** how far it reaches around its own place, without its scale */ get reach() { if (this.far < 0) { this.far = 0; for (const m of this.mis) { const b = m.mesh!.aabb; this.far = Math.max(this.far, b.center.length() + b.halfExtents.length()); } } return this.far; } private far = -1;
  /** As show, for things in rooms that cannot be seen. Coming back, they take the light of their place at once. */ seen(on: boolean) { if (on && !this.e.enabled) { this.fresh = true; this.t = 0; } this.show(on); return on; }
  destroy() { this.cast(false); for (const m of this.solid) m.destroy(); this.e.destroy(); }
}

export interface ViewOptions { third: boolean; fov: number; sway: boolean; shake: boolean }

/** power of the lamp on the ship */
const LAMP = 42;
/** Turns the state of the simulation into a picture. Never changes the simulation. */
export class View {
  mat!: Record<Part, pc.StandardMaterial>; /** for meshes that only throw a shadow */ dark = new pc.StandardMaterial(); fx = new Effects(); batch!: QuadBatch; over!: QuadBatch; dash = new Dash(); dashTex!: pc.Texture;
  models: Record<string, Model> = {}; lv!: LevelView; w!: World; private foe = new FoeView(this); wreck = new Debris(this); chips = new Chips(this); scars!: Scars; litter!: Litter; private life = new CockpitLife(this); private rigs = {} as Record<ShipKind, Rig>; private kind: ShipKind = 'tern';
  get root() { return this.g.app.root; }
  private items = new Map<object, Actor>(); private doorA: Actor[][] = []; private obsA: Actor[][] = []; private mirA: Actor[] = []; private statics: Actor[] = []; private houndPool: Actor[] = [];
  private ship!: Actor; private pods: Actor[] = []; private cockpit!: Actor; private screens: pc.Entity[] = [];
  private lights: pc.Entity[] = []; private lampPool: pc.Entity[] = []; private spotPool: pc.Entity[] = []; lampL!: pc.Entity; req: LightReq[] = []; rng = new Rng(5);
  /** how far the eye has opened in this room */ get exposure() { return this.exp; }
  camP = v3(); camQ = new Quat(); private sway = v3(); private tilt = v3(); private shakeA = 0; private thirdT = 0; private camBack = 6.4; private bank = v3(); private lastV = v3(); t = 0; private exp = 1; private dashT = 0; private dashNew = true; private tracers: { a: V3; b: V3; t: number }[] = []; private emitAcc = 0;
  hitMark = 0; flashHurt = 0; /** Christmas decorations, only for the extra on the title screen */ festive: Festive | null = null;

  /** layers of a normal object, and the layer that throws shadows */
  private monitor!: Monitor; seen: number[]; casters: pc.Layer; private omni: pc.Entity[] = []; search: pc.Entity[] = []; private inside: boolean | null = null;
  /** the present of the house on the dashboard */ set gift(name: string) { this.life.gift = name; }
  /** the small screen is on and covers the right side of the window */ get screen() { return !!this.monitor?.on; }
  constructor(readonly g: Gfx, private lib: Library) { this.seen = [pc.LAYERID_WORLD, g.mirrorLayer.id]; this.casters = g.casterLayer; }

  /** materials of machines that were hit */ sore: Record<string, pc.StandardMaterial> = {};
  /** furniture: models of all chapters, and what stands in this one */ furniture!: PropLibrary; props!: PropSet;
  private blank!: pc.Texture;
  /** Ships, machines, lights and instruments: everything that stays when the chapter changes. */
  async build(step: (t: number, s: string) => Promise<void>) {
    this.blank = new pc.Texture(this.g.device, { name: 'blank', width: 512, height: 512, format: pc.PIXELFORMAT_RGBA8, mipmaps: false });
    const dev = this.g.device, half = this.lib.half, shade = [...this.g.lightLayers, this.g.lampLayer.id];
    const mk = (metal: number, gloss: number, hull = this.lib.tex.hull) => { const m = new pc.StandardMaterial(); m.useMetalness = true; m.diffuseMap = hull.color; m.normalMap = hull.normal; m.bumpiness = 0.6; m.glossMap = hull.orm; m.glossMapChannel = 'g'; m.metalness = metal; m.gloss = gloss; m.diffuse = new pc.Color(1, 1, 1); m.diffuseVertexColor = true; m.vertexColorGamma = true; (m as any).ambientSH = new Float32Array(27); m.envAtlas = this.blank; m.useSkybox = false; m.useFog = false; return snug(m); };
    const glow = new pc.StandardMaterial(); glow.useLighting = false; glow.useSkybox = false; glow.diffuse = new pc.Color(0, 0, 0); glow.emissive = new pc.Color(1, 1, 1); glow.emissiveVertexColor = true; glow.vertexColorGamma = true; glow.emissiveIntensity = 3.2; snug(glow);
    const glass = mk(0, 0.97); glass.diffuseMap = null as any; glass.normalMap = null as any; glass.glossMap = null as any; glass.opacity = 0.55; glass.blendType = pc.BLEND_NORMAL; glass.depthWrite = false; glass.update();
    this.mat = { paint: mk(0, 0.8), enamel: mk(0, 0.86, paint(dev, 'enamel', half)), cloth: mk(0, 1, paint(dev, 'felt', half)), hide: mk(0, 1, paint(dev, 'hide', half)), metal: mk(1, 0.84, paint(dev, 'steel', half)), glow, glass } as Record<Part, pc.StandardMaterial>;
    this.furniture = new PropLibrary(dev); await this.furniture.load(this.lib.half, (t) => step(t * 0.85, 'Carrying in the furniture')); this.sore = soreMaterials(dev, this.mat, this.furniture.scars);
    await step(0.9, 'Loading ships and machines');
    const M = this.models, put = (n: string, k: Kit, dark?: number) => { M[n] = k.meshes(dev, dark); for (const m of M[n]) (m.mesh as any).incRefCount(); if (dark !== 0) this.wreck.cut(n, k, put); }; // shared by many objects: must survive when the last one of them is removed
    buildShips(put); this.foe.build(put); this.wreck.build(put); this.life.build(put); put('hat', hat()); put('porter', Mod.porter()); put('head', Mod.porter(true)); put('trunk', Mod.trunk()); put('gardener', Mod.gardener()); put('shears', Mod.shears()); put('hound', Mod.hound());
    await step(0.94, 'Sharpening the hedge shears');
    for (const p of ['ammo', 'hound', 'shield', 'energy']) put('p-' + p, Mod.pickup(p)); put('p-magnum', gift()); put('cork', cork());
    for (const t of ['gold', 'aqua', 'coral'] as const) put('m-' + t, Mod.mirror([1, 1, 1])); put('m-', Mod.mirror(null)); put('lens', Mod.lens()); put('ring', Mod.ring()); put('registry', Mod.registry());
    const tex = fxTexture(dev); this.batch = new QuadBatch(this.g.app, tex, 6144, false, this.seen); this.over = new QuadBatch(this.g.app, tex, 512, true); { const sh = new Float32Array(12); this.scars = new Scars(dev, this.g.app.root, this.furniture.scars, (p) => { this.lv.probe(p, sh); return sh; }); } this.monitor = new Monitor(this.g);
    // light pool: shots, flashes and explosions share these
    for (let i = 0; i < 32; i++) { const e = new pc.Entity('l' + i); e.addComponent('light', { type: 'omni', color: new pc.Color(1, 1, 1), intensity: 0, range: 1, castShadows: false, affectLightmapped: true, affectDynamic: true, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED, layers: this.g.lightLayers }); e.enabled = false; this.g.app.root.addChild(e); this.lights.push(e); }
    // lamps of the rooms: the closest ones get these
    for (let i = 0; i < 16; i++) { const e = new pc.Entity('r' + i); e.addComponent('light', { type: 'omni', color: new pc.Color(1, 1, 1), intensity: 0, range: 1, castShadows: false, affectLightmapped: true, affectDynamic: true, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED, layers: this.g.lightLayers }); e.enabled = false; this.g.app.root.addChild(e); this.lampPool.push(e); }
    for (let i = 0; i < 10; i++) { const e = new pc.Entity('rs' + i); e.addComponent('light', { type: 'spot', color: new pc.Color(1, 1, 1), intensity: 0, range: 10, innerConeAngle: 15, outerConeAngle: 35, castShadows: i < 2, shadowBias: 0.1, normalOffsetBias: 0.05, affectLightmapped: true, affectDynamic: true, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED, layers: i < 2 ? shade : this.g.lightLayers }); e.enabled = false; this.g.app.root.addChild(e); this.spotPool.push(e); }
    // two more for flares and explosions that throw shadows, and the search lights of the machines
    for (let i = 0; i < 2; i++) { const e = new pc.Entity('o' + i); e.addComponent('light', { type: 'omni', color: new pc.Color(1, 1, 1), intensity: 0, range: 1, castShadows: true, shadowBias: 0.1, normalOffsetBias: 0.05, affectLightmapped: true, affectDynamic: true, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED, layers: shade }); e.enabled = false; this.g.app.root.addChild(e); this.omni.push(e); }
    for (let i = 0; i < 5; i++) { const e = new pc.Entity('s' + i); e.addComponent('light', { type: 'spot', color: new pc.Color(1, 0.9, 0.7), intensity: 5, range: 30, innerConeAngle: 6, outerConeAngle: 15, castShadows: false, affectLightmapped: true, affectDynamic: true, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED, layers: this.g.lightLayers }); e.enabled = false; this.g.app.root.addChild(e); this.search.push(e); }
    this.lampL = new pc.Entity('lamp'); this.lampL.addComponent('light', { type: 'spot', color: new pc.Color(1, 0.95, 0.85), intensity: LAMP, range: 85, innerConeAngle: 9, outerConeAngle: 27, castShadows: true, shadowBias: 0.1, normalOffsetBias: 0.05, affectLightmapped: true, affectDynamic: true, falloffMode: pc.LIGHTFALLOFF_INVERSESQUARED, layers: shade, volumetricScattering: 0.12 }); this.lampL.enabled = false; this.g.app.root.addChild(this.lampL);
    // instruments
    this.dashTex = new pc.Texture(dev, { name: 'dash', width: this.dash.w, height: this.dash.h, format: pc.PIXELFORMAT_SRGBA8, mipmaps: true, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
    this.dashTex.setSource(this.dash.c);
    for (const n of KINDS) { const ship = new Actor(this, M[n], this.g.app.root), pods = PODS[n].at.map(() => ship.child(M[n + '-pod'])), cockpit = new Actor(this, M[n + '-cockpit'], this.g.cam, false).snug(); this.rigs[n] = { ship, pods, cockpit }; this.life.attach(n, cockpit); ship.show(false); cockpit.show(false); }
    this.board('tern');
    const sm = new pc.StandardMaterial(); sm.useLighting = false; sm.useSkybox = false; sm.diffuse = new pc.Color(0, 0, 0); sm.emissive = new pc.Color(1, 1, 1); sm.emissiveMap = this.dashTex; sm.emissiveIntensity = 1.15; sm.opacityMap = this.dashTex; sm.opacityMapChannel = 'a'; sm.alphaTest = 0.5; snug(sm);
    const screen = (u0: number, u1: number, p: V3, q: Quat, w: number) => { const h = (w * this.dash.h) / ((u1 - u0) * this.dash.w), m = new pc.Mesh(dev); m.setPositions([-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0]); m.setNormals([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]); m.setUvs(0, [u0, 1, u1, 1, u1, 0, u0, 0]); m.setIndices([0, 1, 2, 0, 2, 3]); m.update(); const e = new pc.Entity(); const mi = new pc.MeshInstance(m, sm); mi.setParameter('uSnug', 1); e.addComponent('render', { meshInstances: [mi], castShadows: false }); e.setLocalPosition(p.x, p.y, p.z); e.setLocalRotation(q.x, q.y, q.z, q.w); this.cockpit.e.addChild(e); this.screens.push(e); };
    const rx = Quat.axis(1, 0, 0, -0.5), ry = (s: number) => Quat.axis(0, 1, 0, -s * 0.32).mul(Quat.axis(1, 0, 0, -0.42));
    const o = (q: Quat, p: V3) => p.clone().addS(q.rot(v3(0, 0, 1)), 0.034);
    screen(0, 660 / 2048, o(ry(-1), v3(-0.56, -0.44, -0.98)), ry(-1), 0.42); screen(660 / 2048, 1388 / 2048, o(rx, v3(0, -0.4, -0.98)), rx, 0.5); screen(1388 / 2048, 1, o(ry(1), v3(0.56, -0.44, -0.98)), ry(1), 0.42);
  }

  private own: string[] = []; private keep: Actor[] = [];
  /** A chapter has been loaded. Its own models are made here, those of the last one go. */
  enter(lv: LevelView, id: ChapterId) {
    this.hazes.clear(); this.fx.light = (p) => this.haze(p);
    this.lv = lv; this.hid = new Unseen(lv.level, lv.nav); this.props = new PropSet(this.furniture, this.g, lv); this.litter = new Litter(this.props); for (const m of [...Object.values(this.mat), ...Object.values(this.sore)]) if (m.envAtlas) { m.envAtlas = lv.env[0]; m.update(); }
    for (const r of Object.values(this.rigs)) for (const a of [r.ship, ...r.pods, r.cockpit]) { a.zone = -1; a.fresh = true; } for (const k of KINDS) for (const a of this.life.parts(k)) a.zone = -1;
    for (const n of this.own) { outlines.get(this.models[n])?.destroy(); for (const m of this.models[n]) (m.mesh as any).destroy(); delete this.models[n]; } this.own.length = 0;
    for (const [n, k] of Object.entries(CHAPTER_MODELS[id] ?? {})) this.put(n, k()); this.foe.enter(id);
  }
  /** old ice with cracks, made when the first model asks for it */
  private frozen() { const m = this.mat.enamel.clone(), t = paint(this.g.device, 'ice', true); (m as any).ambientSH = new Float32Array(27); m.diffuseMap = t.color; m.normalMap = t.normal; m.glossMap = t.orm; m.gloss = 1; m.bumpiness = 1; m.diffuse = new pc.Color(1.7, 1.75, 1.75); m.emissive = new pc.Color(0.012, 0.05, 0.075); m.update(); return m; }
  /** Adds a model that belongs to the chapter. It goes away with it. A name that every chapter has already stays as it is. */
  /** soap foam, white and matte, made when the first model asks for it */
  private lather() { const m = this.mat.enamel.clone(), t = paint(this.g.device, 'foam', true); (m as any).ambientSH = new Float32Array(27); m.diffuseMap = t.color; m.normalMap = t.normal; m.glossMap = t.orm; m.gloss = 1; m.bumpiness = 0.5; m.diffuse = new pc.Color(1.3, 1.3, 1.32); m.emissive = new pc.Color(0.11, 0.11, 0.115); m.update(); return m; }
  put(n: string, k: Kit) { if (this.models[n] && !this.own.includes(n)) return; if (k.bufs.ice && !this.mat.ice) this.mat.ice = this.frozen(); if (k.bufs.foam && !this.mat.foam) this.mat.foam = this.lather(); const l = k.meshes(this.g.device); for (const m of l) (m.mesh as any).incRefCount(); this.models[n] = l; this.own.push(n); }
  /** Before a chapter is removed: nothing of it may stay in the scene. */
  leave() { this.clear(); this.props.destroy(); }
  model(name: string): Model { const m = this.models[name]; if (!m) { console.warn('no model ' + name); return this.models.trunk; } return m; }
  private things = new Map<Thing, Actor | PropItem>();
  private clear() {
    this.foe.clear(); this.wreck.clear(); for (const a of this.items.values()) a.destroy(); this.items.clear(); for (const a of this.things.values()) a.destroy(); this.things.clear(); for (const a of this.keep) a.destroy(); this.keep.length = 0;
    for (const a of [...this.doorA.flat(), ...this.obsA.flat(), ...this.mirA, ...this.statics, ...this.houndPool]) a.destroy(); this.doorA = []; this.obsA = []; this.mirA = []; this.statics = []; this.houndPool = [];
    this.fx.pts.length = 0; this.fx.decals.length = 0; this.fx.flashes.length = 0; this.tracers.length = 0; for (const l of [...this.lights, ...this.omni, ...this.search, ...this.lampPool, ...this.spotPool]) l.enabled = false;
  }

  /** The player sits in this ship from now on. */
  private board(n: ShipKind) {
    const r = this.rigs[n]; if (this.ship !== r.ship) { this.ship?.show(false); this.cockpit?.show(false); } this.kind = n; this.ship = r.ship; this.pods = r.pods; this.cockpit = r.cockpit; this.inside = null; this.ship.fresh = this.cockpit.fresh = true;
    for (const s of this.screens) { const p = s.getLocalPosition().clone(), q = s.getLocalRotation().clone(); s.reparent(r.cockpit.e); s.setLocalPosition(p); s.setLocalRotation(q); }
  }
  /** At the workshop: the camera walks around the ship, which stands in the right half of the picture. performance.now() of the moment the page opened, null when it is closed. */
  parade: number | null = null; private ring: { from: number; t: number; d: number; a: number; up: number; /** the part that was just built in: angle and height to see it from, until when */ look?: [number, number]; till: number } | null = null;
  private walk(c: V3) {
    if (this.parade === null) { this.ring = null; return null; }
    const w = this.w, t = (performance.now() - this.parade) / 1000, dir = (a: number, up: number) => v3(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up)), free = (a: number, up: number) => (w.bvh.cast(c, dir(a, up), 9) ? w.bvh.hitT : 9), F = w.player.q.fwd(), nose = Math.atan2(F.x, F.z), turn = (x: number) => Math.atan2(Math.sin(x), Math.cos(x)), far = w.ship === 'drayhorse' ? 7.8 : 6.2;
    if (!this.ring || this.ring.from !== this.parade) { // start where there is room, best behind the ship and a little to the side
      const a0 = nose + Math.PI - 0.5; let best = a0, n = -1; for (let i = 0; i < 24; i++) { const a = a0 + (i / 24) * Math.PI * 2, r = Math.min(6.5, free(a, 0.31), free(a - 0.45, 0.31), free(a + 0.45, 0.31)) - 0.35 * Math.abs(turn(a - a0)); if (r > n) { n = r; best = a; } }
      this.ring = { from: this.parade, t, d: 0, a: best, up: 0.31, till: 0 };
    }
    const r = this.ring, dt = Math.min(0.1, t - r.t), k = damp(2.6, dt); r.t = t; let up = 0.31;
    if (r.look && t < r.till) { const a = nose + r.look[0]; up = free(a, r.look[1]) > 3.6 ? r.look[1] : 0.25; r.a += turn(a + Math.sin(t * 0.9) * 0.12 - r.a) * k; } else r.a += dt * 0.2;
    r.up += (up - r.up) * k; const d = Math.max(2.6, Math.min(r.look && t < r.till ? far * 0.8 : far, free(r.a, r.up) - 0.7)); r.d = r.d ? r.d + (d - r.d) * damp(3, dt) : d;
    const p = c.clone().addS(dir(r.a, r.up), r.d); return { p, q: Quat.look(c.clone().sub(p).norm()).mul(Quat.axis(0, 1, 0, 0.3)), fov: 48 };
  }
  /** Everything built in so far sits on the outside of the ship: [on what, part]. Made anew when something is added, which happens at a workshop. */
  private fits: [Actor, Actor][] = []; private fitK = ''; private fitM: Model[] = [];
  private refit() {
    const w = this.w, k = this.kind + '|' + outfitKey(w.campaign.upgrades, w.campaign.tuned) + (w.campaign.facts.magnum ? '|magnum' : ''); if (k === this.fitK) return; const was = this.fitK; this.fitK = k;
    for (const [on, a] of this.fits) on.drop(a); this.fits.length = 0; for (const m of this.fitM) { const s = outlines.get(m); for (const x of s ? [...m.map((y) => y.mesh), s] : m.map((y) => y.mesh)) { const r = x as unknown as { decRefCount(): void; refCount: number }; r.decRefCount(); if (r.refCount < 1) x.destroy(); } }
    this.fitM = [outfit(this.kind, w), outfitPod(this.kind, w)].map((x) => x.meshes(this.g.device)); for (const m of this.fitM) for (const x of m) (x.mesh as any).incRefCount();
    const [body, pod] = this.fitM; if (body.length) this.fits.push([this.ship, this.ship.child(body)]); if (pod.length) for (const p of this.pods) this.fits.push([p, p.child(pod)]); this.ship.fresh = true; this.inside = null;
    if (this.parade !== null && this.ring) { const l = seenFrom(was, k, w.has('twin')); if (l) { this.ring.look = l; this.ring.till = this.ring.t + 6; } }
    if (this.parade !== null) { const R = this.rng, c = w.player.p; for (let i = 0; i < 3; i++) this.effect('sparks', c.clone().add(w.player.q.rot(v3(R.range(-1.2, 1.2), R.range(-0.3, 0.6), R.range(-1, 1)))), v3(), 0.5); }
  }
  /** where the lamp shines if it is not fixed to the ship: in a headset it follows the hand */ lampAim: { p: V3; f: V3 } | null = null;
  private reach = [40, 40, 40, 40, 40]; private reachI = 0; private level = 1;
  /** The lamp of the ship gets weaker when something is right in front of it, because light grows with the square and everything close would burn out to white. From 11 m on it has its full power. One ray per picture, five directions in turn. */
  private lampLevel(from: V3, F: V3, R: V3, U: V3, dt: number) {
    const w = this.w, i = (this.reachI = (this.reachI + 1) % 5), d = F.clone(), n = v3(); if (i) d.addS(i < 3 ? R : U, i & 1 ? 0.17 : -0.17).norm(); let t = w.bvh.cast(from, d, 40) ? w.bvh.hitT : 40;
    for (const e of w.enemies) if (e.hp > 0) t = Math.min(t, raySphere(from, d, e.p, e.def.r, t)); for (const k of w.things) if (k.visible) t = Math.min(t, k.ray(from, d, t, 0, n)); t = Math.min(t, w.props.ray(from, d, t, 0, n)?.t ?? t);
    const l = this.reach; l[i] = t; const want = clamp(Math.pow((l[0] + Math.min(...l)) / 22, 1.85), 0.04, 1); return (this.level += (want - this.level) * damp(want < this.level ? 10 : 5, dt));
  }
  /** Attaches a new game to the scene. */
  start(w: World) {
    this.w = w; const M = this.models, root = this.g.app.root;
    this.clear(); this.props.start(w); this.litter.start(w); this.chips.start(w);
    const dev = this.g.device, dark: [number, number, number] = [0.2, 0.22, 0.25], yel: [number, number, number] = [0.95, 0.62, 0.08], blk: [number, number, number] = [0.07, 0.07, 0.08];
    const fixed = (m: Model, p: V3, q: Quat) => { const a = new Actor(this, m, root); a.place(p, q); a.light(p, 1); this.statics.push(a); return a; };
    for (const d of w.doors) {
      const k = new Kit(); k.uvs = 0.25; k.use('paint', d.mode === 'staff' ? [0.55, 0.57, 0.58] : [0.1, 0.36, 0.38]).box(v3(), v3(d.hw / 2, d.hh, 0.3), 0.06); k.use('metal', [0.82, 0.62, 0.3]); for (const y of [-0.62, 0, 0.62]) k.box(v3(0, y * d.hh, 0), v3(d.hw / 2 + 0.01, 0.1, 0.35), 0.03);
      k.use('paint', dark).box(v3(0, d.hh * 0.31, 0), v3(d.hw * 0.32, d.hh * 0.2, 0.33), 0.05).box(v3(0, -d.hh * 0.31, 0), v3(d.hw * 0.32, d.hh * 0.2, 0.33), 0.05); k.use('glow', d.mode === 'staff' ? [1, 0.55, 0.15] : [0.2, 0.9, 0.85]).box(v3(0, d.hh * 0.31, 0), v3(d.hw * 0.2, 0.05, 0.35), 0.01);
      const m = k.meshes(dev); this.doorA.push(d.boxes.map(() => new Actor(this, m, root)));
    }
    for (const o of w.obstacles) {
      const k = new Kit(), n = 6, L = o.h; k.uvs = 0.4;
      const long = L.x > L.y; for (let i = 0; i < n * 2; i++) { const t = ((i + 0.5) / (n * 2)) * 2 - 1; k.use('paint', i % 2 ? yel : blk).box(long ? v3(t * L.x, 0, 0) : v3(0, t * L.y, 0), long ? v3(L.x / (n * 2), L.y, L.z) : v3(L.x, L.y / (n * 2), L.z), 0.03); }
      if (o.kind === 'bar') { k.use('metal', [0.4, 0.42, 0.45]).cyl(v3(0, 0, -0.9), v3(0, 0, 0.9), 0.95, 0.95, 20); k.use('glow', [1, 0.15, 0.05]); for (const s of [-1, 1]) k.box(v3(s * L.x * 0.55, 0, L.z), v3(L.x * 0.4, 0.06, 0.05), 0.01).box(v3(s * L.x * 0.55, 0, -L.z), v3(L.x * 0.4, 0.06, 0.05), 0.01); } else { k.use('glow', [1, 0.15, 0.05]); if (long) k.box(v3(0, 0, L.z), v3(L.x, 0.07, 0.05), 0.01).box(v3(0, 0, -L.z), v3(L.x, 0.07, 0.05), 0.01); else k.box(v3(0, 0, L.z), v3(0.07, L.y, 0.05), 0.01).box(v3(0, 0, -L.z), v3(0.07, L.y, 0.05), 0.01); }
      const m = k.meshes(dev); this.obsA.push(o.box.map(() => new Actor(this, m, root)));
    }
    for (const m of w.mirrors) this.mirA.push(new Actor(this, M['m-' + m.tint], root));
    const L = w.level; for (const f of L.puzzle?.fixed ?? []) { const a = fixed(M['m-'], f.c, Quat.look(f.n.clone().mul(-1))); a.e.setLocalScale(f.r, f.r, f.r); }
    if (L.puzzle) fixed(M.lens, L.puzzle.target, new Quat()); for (const b of L.boosts ?? []) fixed(M.ring, b.c, Quat.look(b.d)); if (L.registry) fixed(M.registry, L.registry.clone().add(v3(0, -2.4, 1)), new Quat());
    for (let i = 0; i < 10; i++) { const a = new Actor(this, M.hound, root); a.show(false); this.houndPool.push(a); }
    for (const c of w.crates) { const a = new Actor(this, M.trunk, root); a.place(c.box.c, c.box.q); a.e.setLocalScale(c.box.h.x / 1.25, c.box.h.y / 1.4, c.box.h.z / 0.42); a.light(c.box.c, 1); this.items.set(c, a); }
    this.camP.copy(w.player.p); this.board(w.ship);
  }

  /* -------------------------------------------------- reactions to events */
  handle(e: Ev, shake: boolean) {
    if (e.t === 'parts') { this.dash.gain = (this.dash.gainT > this.t ? this.dash.gain : 0) + e.n; this.dash.gainT = this.t + 2.5; }
    const f = this.fx, w = this.w, near = (p: V3) => p.dist(w.player.p); if (this.foe.event(e)) return; if (e.t === 'ship') { this.board(e.kind); return; }
    switch (e.t) {
      case 'fire':
        if (e.kind === 'cork') break; if (e.kind === 'gauss') {
          const l = w.bvh.cast(e.p, e.d, 250) ? w.bvh.hitT : 250; this.tracers.push({ a: e.p.clone(), b: e.p.clone().addS(e.d, l), t: 0.16 });
          f.flash(e.p, 0.45, 0.75, 1, 9, 16, 0.07); f.add({ cell: FX.flare, p: e.p.clone().addS(e.d, 0.5), v: w.player.v, life: 0.06, s0: 0.75, s1: 0.4, r: 2.2, g: 4, b: 6, drag: 0 }); f.smoke(e.p.clone().addS(e.d, 0.8), 1, 0.28, 0.7, 0.12, 0.5);
        } else if (e.kind === 'cutter') f.add({ cell: FX.glow, p: e.p.clone().addS(e.d, 0.4), v: w.player.v, life: 0.05, s0: 0.4, s1: 0.25, r: 1, g: 4, b: 3.6, drag: 0 });
        else if (e.kind === 'hound') { f.flash(e.p, 1, 0.6, 0.3, 8, 14, 0.15); f.smoke(e.p, 5, 0.6, 2, 0.3, 0.8); } else if (!e.mine) { const c = e.kind === 'thorn' ? [1.6, 4, 0.6] : [5, 1.8, 0.4]; f.add({ cell: FX.flare, p: e.p, life: 0.1, s0: 1.3, s1: 0.5, r: c[0], g: c[1], b: c[2] }); }
        break;
      case 'break': this.splinters(e.what, e.p, e.size, e.v ?? v3()); if (e.i !== undefined) this.props.shatter(e.i, e.v ?? v3()); break;
      case 'impact': {
        if (e.kind === 'cork') { for (let i = 0; i < 4; i++) f.add({ cell: FX.dot, p: e.p, v: this.rng.dir().mul(4).addS(e.n, 3), life: 0.45, s0: 0.05, s1: 0.02, r: 1.5, g: 1.25, b: 0.75, grav: 8 }); f.smoke(e.p, 1, 0.5, 1, 0.8, 0.4); if (e.on === 'machine') { this.foe.mark(e.p, false); f.sparks(e.p, e.n, 5, 9, 3, 2.4, 1.2, 0.03, 0.3); } if (e.on === 'machine' || e.on === 'case') this.hitMark = 1; break; }
        const c = IMPACT[e.kind], big = e.kind === 'gauss' ? 1.6 : 1;
        const wall = e.on === 'wall' ? this.chips.hit(e.p, e.n, e.kind, [c[0] / 5, c[1] / 5, c[2] / 5]) : 1; f.sparks(e.p, e.n, e.on === 'machine' ? 13 * big : 8 * big * wall, 14 * big, c[0], c[1], c[2], 0.035 * big, 0.4); const eye = e.on === 'ship' && e.p.dist(this.camP) < 2.5 ? 0.35 : 1; /* right in front of the window the glow would flood the whole picture */ f.add({ cell: FX.glow, p: e.p, life: 0.1, s0: 0.75 * big * (eye < 1 ? 0.7 : 1), s1: 1.2 * big * (eye < 1 ? 0.7 : 1), r: c[0] * eye, g: c[1] * eye, b: c[2] * eye }); f.flash(e.p.clone().addS(e.n, 0.8), c[0] / 5, c[1] / 5, c[2] / 5, 4 * big * (eye < 1 ? 0.6 : 1), 9 * big, 0.12);
        if (e.kind === 'gauss') f.add({ cell: FX.ring, p: e.p, life: 0.18, s0: 0.3, s1: 2.3, r: 0.8, g: 1.6, b: 2.6 });
        if (e.on === 'thing') this.chips.thing(e.p, e.n, e.kind); if (e.on === 'machine') this.foe.mark(e.p, e.kind === 'gauss' || e.kind === 'hound'); if (e.on === 'machine' || e.on === 'case') { this.hitMark = 1; } break;
      }
      case 'boom': f.boom(e.p, e.size, e.kind, clamp((e.p.dist(this.camP) - 1.2) / (e.size * 4), 0.14, 1)); this.chips.burst(e.p, e.size); this.foe.soot(e.p, 1.5 + e.size * 1.5); this.gust(e.p, 2.6 + e.size * 2.2, 4 + e.size * 2.4); if (e.kind === 'ship') this.wreck.burst(this.kind, e.p, w.player.q, w.player.v, 8); if (e.kind === 'case') { const o = w.enemies.filter((x) => x.cases.length).sort((x, y) => x.p.dist(e.p) - y.p.dist(e.p))[0], c = o?.cases.find((c) => c.box.c.dist(e.p) < 0.2); this.wreck.burst('trunk', e.p, c?.box.q ?? new Quat(), o?.v ?? v3(), 5, c ? c.box.h.x / 1.25 : 1); this.wreck.clothes(e.p, o?.v ?? v3(), 5); } if (shake) this.shakeA = Math.min(1.2, this.shakeA + (e.size * 7) / (6 + near(e.p))); break;
      case 'hurt': this.flashHurt = Math.min(1, this.flashHurt + e.dmg / 22 + 0.15); if (shake) this.shakeA = Math.min(1, this.shakeA + e.dmg * 0.02); break;
      case 'bump': f.sparks(e.p, e.n, 14, 12, 4, 2.4, 1); this.chips.scrape(e.p, e.n, w.player.v); if (shake) this.shakeA = Math.min(0.7, this.shakeA + e.v * 0.008); break;
      case 'pickup': f.add({ cell: FX.ring, p: e.p, life: 0.3, s0: 0.4, s1: 2.2, r: 0.6, g: 2, b: 1.7 }); break;
      case 'spawn': f.add({ cell: FX.glow, p: e.p, life: 0.4, s0: 3, s1: 0.5, r: 2.4, g: 1.3, b: 0.4 }); break;
      case 'mirror': f.sparks(e.p, null, 18, 9, 4, 3.4, 1.8); break;
      case 'solved': f.boom(e.p.clone().add(v3(0, 0, 1.4)), 0.4, 'x'); for (let i = 0; i < 60; i++) f.add({ cell: FX.flare, p: e.p, v: this.rng.dir().mul(this.rng.range(3, 14)), life: this.rng.range(0.6, 1.8), s0: 0.35, s1: 0.05, r: 4, g: 3, b: 1.2, drag: 1.6 }); break;
      case 'ring': for (let i = 0; i < 18; i++) f.add({ cell: FX.spark, p: e.p.clone().addS(this.rng.dir(), 2), v: w.player.push.clone().mul(this.rng.range(0.6, 1.2)), life: 0.5, s0: 0.05, s1: 0.02, r: 0.6, g: 3.4, b: 4, drag: 0.4, streak: 0.05 }); break;
      case 'fx': this.effect(e.kind, e.p, e.d, e.size); break;
      case 'shake': if (shake) this.shakeA = Math.min(1.4, Math.max(this.shakeA, e.v * 1.4)); break;
      case 'dodge': f.add({ cell: FX.streak, p: e.p, life: 0.15, s0: 1.4, s1: 0.6, r: 1.4, g: 0.8, b: 0.3 }); break;
    }
  }

  /** A camera that is not the ship's: sequences, and things the player steers instead of the ship. */
  eye: { p: V3; q: Quat; fov: number; exp?: number; zone?: number } | null = null; /** draws glowing things of a sequence */ extra: ((b: QuadBatch) => void) | null = null; back: Backdrop | null = null; /** the own ship stays out of a postcard */ bare = false; private away = false; private cineMode = false;
  cineOn(on: boolean) { this.cineMode = on; if (!on) this.eye = null; }
  /** A sequence plays outside the level: only its own objects are in the picture. */
  setAway(on: boolean) { this.away = on; if (on) { this.ship.show(false); this.cockpit.show(false); } this.indoors(!on); }
  /** Sky of the level and light in its dust. Outdoors they are switched off in every picture: the engine builds both anew whenever it likes, and then they are on again. */
  private indoors(on: boolean) { this.lv.day.away(!on); this.scars.show(on); const S = this.g.app.scene as any; if (!on && !S.sky?.skyMesh) S._updateSkyMesh(); const m = S.sky?.skyMesh?.meshInstance; if (m) m.visible = on; }
  private furnish(dt: number, zone = this.w.zone) { this.scars.frame(this.camP, this.g.q.particles); this.props.frame(dt, zone, this.camP, this.g.cam.camera!, (this.g.canvas.height * this.g.q.scale) / (2 * Math.tan((this.g.cam.camera!.fov * Math.PI) / 360))); }
  private outsideFrame(dt: number) { this.indoors(false);
    const e = this.eye!; this.t += dt; this.camP.copy(e.p); this.camQ.copy(e.q); this.exp = e.exp ?? 1; this.g.app.scene.exposure = this.exp;
    this.g.rig.setPosition(e.p.x, e.p.y, e.p.z); this.g.rig.setRotation(e.q.x, e.q.y, e.q.z, e.q.w); this.g.cam.camera!.fov = e.fov; this.furnish(dt);
    const b = this.batch; b.begin(this.camP, this.camQ.right(), this.camQ.up()); this.extra?.(b); this.fx.step(dt); this.fx.draw(b); b.end(); this.over.begin(this.camP, this.camQ.right(), this.camQ.up()); this.over.end();
  }
  /** An object for a sequence. The caller places and destroys it. */
  actor(name: string): Actor | PropItem { if (!this.models[name] && this.furniture.has(name)) return this.props.item(name); const a = new Actor(this, this.model(name), this.g.app.root); const own = name === this.kind && !!this.w; if (own) { this.refit(); if (this.fitM[0].length) a.child(this.fitM[0]); } for (const [part, p] of partsOf(name)) { a.child(this.models[part]).place(p, new Quat()); if (own && this.fitM[1].length) a.child(this.fitM[1]).place(p, new Quat()); } return a; }

  private effect(kind: string, p: V3, d: V3, size: number) {
    const f = this.fx, R = this.rng, k = f.amount;
    if (kind === 'steam') for (let i = 0; i < 8 * k; i++) f.add({ cell: FX.smoke, p: p.clone().addS(R.dir(), 0.2 * size), v: d.clone().mul(R.range(2, 7) * size).addS(R.dir(), 0.8 * size), life: R.range(0.7, 1.7), s0: 0.4 * size, s1: 2.2 * size, vr: R.range(-1, 1), r: 0.42, g: 0.44, b: 0.46, a: 0.35, drag: 2.2, grav: -1 });
    // a swarm, d is its speed: call it 20 times a second
    else if (kind === 'bees') for (let i = 0; i < 9; i++) { const o = R.dir().mul(R.range(size > 1 ? 0.8 : 0.2, 1) * size), t = cross(o, R.dir()).norm(), y = i % 3 === 0 ? 1 : 0; f.add({ cell: FX.dot, p: p.clone().add(o), v: d.clone().addS(t, R.range(1.5, 4)).addS(o, -2.2), life: R.range(0.3, 0.7), s0: 0.05, s1: 0.05, r: 0.02 + 0.5 * y, g: 0.015 + 0.27 * y, b: 0.004, a: 1, drag: 0, grav: 0 }); }
    // flakes of soap foam, small lumps of a few bubbles each
    else if (kind === 'foam') for (let i = 0; i < 2; i++) { if (R.next() > k) continue; const o = p.clone().addS(R.dir(), 0.5 * size), v = d.clone().addS(R.dir(), 1.6), life = R.range(0.5, 1.1), s = size * R.range(0.03, 0.06); for (let j = 0; j < 4; j++) { const g = R.range(0.55, 0.8); f.add({ cell: FX.dot, p: o.clone().addS(R.dir(), s * 0.95), v, life, s0: s * R.range(0.6, 1.2), s1: s * 0.5, r: g, g, b: g * 1.03, a: 1, drag: 0.5, grav: 0.8 }); } }
    // gas out of a bottle: call it about 35 times a second
    else if (kind === 'spray') for (let i = 0; i < 2; i++) { if (R.next() > k) continue; const s = Math.min(2.4, size); f.add({ cell: FX.smoke, p: p.clone().addS(R.dir(), 0.03 * s), v: d.clone().mul(R.range(5, 9)).addS(R.dir(), 1.1), life: R.range(0.45, 1.1), s0: 0.09 * s, s1: 0.75 * s, vr: R.range(-2, 2), r: 0.5, g: 0.52, b: 0.54, a: 0.4, drag: 3.4, grav: -0.4 }); }
    else if (kind === 'splash') { for (let i = 0; i < 26 * size * k; i++) { const a = R.range(0, 6.3), s = R.range(1, 4) * size; f.add({ cell: FX.dot, p, v: v3(Math.cos(a) * s, R.range(3, 8) * Math.sqrt(size), Math.sin(a) * s), life: R.range(0.5, 1.2), s0: 0.05 * size + 0.02, s1: 0.02, r: 0.55, g: 0.75, b: 0.8, a: 0.5, drag: 0.4, grav: 9.8, streak: 0.03 }); } f.add({ cell: FX.ring, p, life: 0.8, s0: 0.4 * size, s1: 4 * size, r: 0.25, g: 0.35, b: 0.38 }); }
    else if (kind === 'sparks') { f.sparks(p, d.len2() > 0.1 ? d : null, 22 * size, 12, 5, 3.2, 1.2, 0.035, 0.7); f.flash(p, 1, 0.7, 0.35, 6 * size, 10, 0.12); }
    else if (kind === 'dust') for (let i = 0; i < 9 * k; i++) f.add({ cell: FX.smoke, p: p.clone().addS(R.dir(), 0.6 * size), v: d.clone().mul(R.range(0.2, 1.4)).addS(R.dir(), 0.9 * size), life: R.range(1.4, 3), s0: 0.6 * size, s1: 2.6 * size, vr: R.range(-0.4, 0.4), r: 0.2, g: 0.18, b: 0.15, a: 0.3, drag: 1.6, grav: 0.2 });
    else if (kind === 'jet') { // water under pressure: call it about 14 times a second as long as it runs. Thin threads and drops inside a soft veil
      const q = d.clone().mul(13 * Math.sqrt(size)), at = (r: number) => p.clone().addS(R.dir(), r * size).addS(q, R.range(0, 0.07));
      for (let i = 0; i < 32 * k; i++) f.add({ cell: FX.dot, p: at(0.12), v: q.clone().mul(R.range(0.7, 1.25)).addS(R.dir(), R.range(0.2, 1.5) * size), life: R.range(0.4, 1.3), s0: 0.006 * size + 0.007, s1: 0.01, r: 0.26, g: 0.37, b: 0.41, a: 0.5, drag: 0.25, grav: 9.8, streak: R.range(0.014, 0.034) });
      for (let i = 0; i < 4 * k; i++) f.add({ cell: FX.smoke, p: at(0.1), v: q.clone().mul(R.range(0.7, 1.05)).addS(R.dir(), 0.7), life: R.range(0.4, 1), s0: 0.12 * size, s1: 0.8 * size, vr: R.range(-2, 2), r: 0.045, g: 0.062, b: 0.07, a: 0.06, drag: 0.6, grav: 8 });
    }
    else if (kind === 'shatter') for (let i = 0; i < 30 * size * k; i++) f.add({ cell: FX.shard, p: p.clone().addS(R.dir(), 0.3 * size), v: R.dir().mul(R.range(2, 9)).addS(d, 2), life: R.range(0.6, 1.4), s0: R.range(0.04, 0.14), s1: 0.03, vr: R.range(-16, 16), r: 0.6, g: 0.75, b: 0.8, a: 0.7, drag: 0.5, grav: 9.8 });
    else { const cols = [[3, 0.5, 0.3], [2.6, 2, 0.4], [0.4, 2.2, 2.4], [2.4, 0.6, 2.2], [0.6, 2.6, 0.6]]; for (let i = 0; i < 60 * size * k; i++) { const c = R.pick(cols); f.add({ cell: FX.solid, p, v: d.clone().mul(R.range(3, 9)).addS(R.dir(), 4), life: R.range(1.6, 3.4), s0: 0.06, s1: 0.05, vr: R.range(-9, 9), r: c[0] * 0.4, g: c[1] * 0.4, b: c[2] * 0.4, a: 1, drag: 1.5, grav: 2.4 }); } }
  }

  /** Rubble on the floor is blown away. */
  gust(p: V3, r: number, power: number) { this.litter.blow(p, r, power); this.props.blow(p, r, power); this.wreck.blow(p, r, power); }
  /** Splinters and dust of a broken piece of furniture, on top of its flying parts. */
  private splinters(what: string, p: V3, size: number, v: V3) {
    const f = this.fx, R = this.rng, k = f.amount, clear = what === 'glass' || what === 'crystal' || what === 'lamp', C = ({ glass: [0.6, 0.75, 0.8], crystal: [1.1, 1.1, 1.2], lamp: [0.9, 0.85, 0.7], porcelain: [0.75, 0.73, 0.68], wood: [0.2, 0.11, 0.05], metal: [0.35, 0.34, 0.33], plastic: [0.5, 0.45, 0.35], leather: [0.3, 0.2, 0.13], plant: [0.12, 0.26, 0.06], fabric: [0.4, 0.36, 0.3], stone: [0.4, 0.38, 0.35], shell: [0.7, 0.62, 0.52], coral: [0.65, 0.6, 0.55], paper: [0.7, 0.67, 0.6] } as Record<string, number[]>)[what] ?? [0.5, 0.5, 0.5];
    const n = Math.min(46, (clear ? 26 : 14) * (0.6 + size)) * k; for (let i = 0; i < n; i++) f.add({ cell: clear ? FX.shard : FX.solid, p: p.clone().addS(R.dir(), 0.35 * size), v: R.dir().mul(R.range(1.2, 6)).addS(v, 0.35).add(v3(0, 1.4, 0)), life: R.range(0.7, 1.7), s0: R.range(0.02, clear ? 0.09 : 0.055) * Math.min(1.6, 0.7 + size * 0.5), s1: 0.015, vr: R.range(-16, 16), r: C[0], g: C[1], b: C[2], a: clear ? 0.7 : 1, drag: what === 'paper' || what === 'plant' || what === 'fabric' ? 2.4 : 0.5, grav: what === 'paper' ? 2 : 9.8 });
    if (!clear || size > 1) for (let i = 0; i < (3 + size * 2) * k; i++) f.add({ cell: FX.smoke, p: p.clone().addS(R.dir(), 0.4 * size), v: R.dir().mul(0.7).addS(v, 0.12), life: R.range(0.9, 1.8), s0: 0.35 * size, s1: 1.3 * size, vr: R.range(-0.5, 0.5), r: C[0] * 0.35 + 0.1, g: C[1] * 0.35 + 0.1, b: C[2] * 0.35 + 0.09, a: 0.22, drag: 2, grav: -0.1 });
    const kind = ({ wood: 'splinter', stone: 'crumb', coral: 'crumb', paper: 'rag', fabric: 'rag', leather: 'rag', plant: 'rag', metal: null } as Record<string, Scrap | null>)[what]; if (kind !== null) { const c = kind ?? 'shard'; this.litter.add(c, p, v.clone().mul(0.2).add(v3(0, 0.8, 0)), Math.min(20, 3 + size * 7), { splinter: 0.16, crumb: 0.1, rag: what === 'plant' ? 0.07 : 0.12, shard: 0.085 }[c] * (0.7 + size * 0.3), c === 'splinter' ? [1.1, 1, 0.9] : [C[0] * 1.2, C[1] * 1.2, C[2] * 1.2], 1, 0.35 * size); }
    if (what === 'lamp' || what === 'crystal') { f.sparks(p, null, 12, 7, 4, 3, 1.4, 0.03, 0.5); f.flash(p, 1, 0.8, 0.5, 5, 8, 0.14); }
  }
  private due = new Map<object, number>();
  private beamed = false;
  /** Visible cones of light under lamps that ask for them. */
  private cones() {
    this.beamed = false; const b = this.batch, cam = this.camP; for (const l of this.w.lamps) {
      const k = (l.beam ?? 0) * l.k * l.dim; if (k < 0.01 || !l.spot || l.p.dist(cam) > l.range + 80) continue;
      const d = l.spot.clone().norm(), hit = this.w.bvh.cast(l.p, d, l.range) ? this.w.bvh.hitT : l.range, end = l.p.clone().addS(d, hit), w = Math.tan(((l.angle ?? 35) * Math.PI) / 180) * hit, side = sub(cam, l.p).cross(d); if (side.len2() < 1e-4) continue; side.norm();
      const A = l.p, c = l.color, m = 0.16 * k; for (const [f, g] of [[1, 0.35], [0.62, 0.5], [0.3, 0.6]]) b.fan(FX.glow, A, end, side, 0.12, w * f, c[0] * m * g * 2, c[1] * m * g * 2, c[2] * m * g * 2);
      b.sprite(FX.flare, A, 0.5 + k * 0.5, 0, c[0] * k * 2, c[1] * k * 2, c[2] * k * 2);
    }
  }
  /** Steam, drips, sparks, dust ... of the rooms. */
  private emitters(dt: number) {
    const f = this.fx, R = this.rng, cam = this.camP; for (const e of this.w.emitters) {
      if (!e.on) continue; const d2 = (e.p.x - cam.x) ** 2 + (e.p.y - cam.y) ** 2 + (e.p.z - cam.z) ** 2; if (d2 > 3600) continue;
      const base = { steam: 14, drip: 1.2, sparks: 0.5, dust: 5, frost: 9, bubbles: 6, leaves: 1.5 }[e.kind], s = e.size ?? 1, dir = e.d ?? v3(0, e.kind === 'drip' || e.kind === 'leaves' ? -1 : 1, 0); let n = (this.due.get(e) ?? R.next()) + dt * base * (e.rate ?? 1) * f.amount * (d2 > 1200 ? 0.5 : 1);
      while (n >= 1) { n--;
        if (e.kind === 'steam') f.add({ cell: FX.smoke, p: e.p.clone().addS(R.dir(), 0.1 * s), v: dir.clone().mul(R.range(2.2, 4) * s).addS(R.dir(), 0.35 * s), life: R.range(1, 1.9), s0: 0.22 * s, s1: 1.7 * s, vr: R.range(-0.9, 0.9), r: 0.34, g: 0.36, b: 0.38, a: 0.26, drag: 1.3, grav: -0.6 });
        else if (e.kind === 'drip') f.add({ cell: FX.dot, p: e.p, v: v3(0, -0.5, 0), life: 1.6, s0: 0.03 * s, s1: 0.03 * s, r: 0.5, g: 0.7, b: 0.75, a: 0.6, drag: 0.02, grav: 9.8, streak: 0.025 });
        else if (e.kind === 'sparks') { f.sparks(e.p, dir, 9 * s, 7, 5, 3, 1.1, 0.03, 0.8); f.flash(e.p, 1, 0.75, 0.4, 5 * s, 9, 0.1); }
        else if (e.kind === 'dust') f.add({ cell: FX.dot, p: e.p.clone().add(v3(R.range(-6, 6) * s, R.range(-3, 3) * s, R.range(-6, 6) * s)), v: R.dir().mul(0.25), life: R.range(3, 6), s0: 0.018, s1: 0.018, r: 0.6, g: 0.55, b: 0.45, a: 0.1, drag: 0, grav: 0.02 });
        else if (e.kind === 'frost') f.add({ cell: FX.smoke, p: e.p.clone().add(v3(R.range(-1, 1) * s, 0, R.range(-1, 1) * s)), v: v3(R.range(-0.5, 0.5), -0.25, R.range(-0.5, 0.5)), life: R.range(1.8, 3.2), s0: 0.5 * s, s1: 1.7 * s, vr: R.range(-0.3, 0.3), r: 0.05, g: 0.062, b: 0.074, a: 0.1, drag: 0.5, grav: 0.15 });
        else if (e.kind === 'bubbles') f.add({ cell: FX.ring, p: e.p.clone().addS(R.dir(), 0.4 * s), v: v3(R.range(-0.2, 0.2), R.range(1, 2.2), R.range(-0.2, 0.2)), life: R.range(1.2, 2.6), s0: 0.03 * s, s1: 0.09 * s, r: 0.4, g: 0.6, b: 0.65, a: 0.1, drag: 0.1, grav: -0.3 });
        else f.add({ cell: FX.solid, p: e.p.clone().add(v3(R.range(-3, 3) * s, 0, R.range(-3, 3) * s)), v: v3(R.range(-0.7, 0.7), -0.5, R.range(-0.7, 0.7)), life: R.range(3, 6), s0: 0.06, s1: 0.06, vr: R.range(-3, 3), r: 0.12, g: 0.3, b: 0.06, a: 1, drag: 0.8, grav: 0.5 });
      }
      this.due.set(e, n);
    }
  }

  /** The closest live lamps of the rooms get a real light. */
  private roomLamps(pos: V3) {
    const w = this.w, near: { l: World['lamps'][0]; s: number }[] = [];
    for (const l of w.lamps) { const k = l.k * l.dim; if (k < 0.01) continue; const d = l.p.dist(pos); if (d > l.range + 70) continue; near.push({ l, s: (l.power * l.range) / (12 + d * d) }); }
    near.sort((a, b) => b.s - a.s); let o = 0, c = 0, s = 2; const q = Math.min(1, this.g.q.lights / 24), maxO = Math.ceil(this.lampPool.length * q), maxS = 2 + Math.ceil((this.spotPool.length - 2) * q);
    for (const { l } of near) {
      let e: pc.Entity | undefined; if (l.spot) { if (l.cast && c < 2 && this.g.q.cast > 0) e = this.spotPool[c++]; else if (s < maxS) e = this.spotPool[s++]; } else if (o < maxO) e = this.lampPool[o++]; if (!e) continue;
      const fl = l.flicker && !this.fx.calm ? 1 - l.flicker * Math.max(0, Math.sin(this.t * 31 + l.p.x) * Math.sin(this.t * 7.3 + l.p.z) * 1.4 - 0.2) : 1, L = e.light!;
      if (!e.enabled) e.enabled = true; e.setPosition(l.p.x, l.p.y, l.p.z); L.color.set(Math.pow(l.color[0], 1 / 2.2), Math.pow(l.color[1], 1 / 2.2), Math.pow(l.color[2], 1 / 2.2)); L.color = L.color; L.intensity = l.power * l.k * l.dim * fl * this.shy(l, pos); if (L.range !== l.range) L.range = l.range;
      if (l.spot) { this.aimQ.setFromDirections(this.downV, this.aimV.set(l.spot.x, l.spot.y, l.spot.z).normalize()); e.setRotation(this.aimQ); const A = l.angle ?? 35; if (L.outerConeAngle !== A) { L.outerConeAngle = A; L.innerConeAngle = A * 0.55; } }
    }
    for (let i = o; i < this.lampPool.length; i++) if (this.lampPool[i].enabled) this.lampPool[i].enabled = false; for (let i = 0; i < this.spotPool.length; i++) if ((i < 2 ? i >= c : i >= s) && this.spotPool[i].enabled) this.spotPool[i].enabled = false;
  }
  /** Light for smoke at a place, 1 = a normally lit room. Rooms without power are nearly black, but one still sees a little of the steam. */
  private haze(p: V3) {
    const o = this.hazeC; if (!this.lv || this.away) { o[0] = o[1] = o[2] = 1; return o; }
    // places are looked up once per 2 m, steam comes from the same pipe again and again
    const key = (((Math.round(p.x / 2) + 512) * 1024 + Math.round(p.y / 2) + 512) * 1024) + Math.round(p.z / 2) + 512; let c = this.hazes.get(key);
    if (!c) { const s = this.hazeP, z = this.lv.probe(p, s); if (this.hazes.size > 4000) this.hazes.clear(); this.hazes.set(key, (c = [s[0], s[4], s[8], z])); }
    const e = (this.lv.dim[c[3]] ?? 1) * this.exp * 2; for (let k = 0; k < 3; k++) { const x = 0.05 + Math.max(0, c[k]) * e; o[k] = x < 0.6 ? x : 0.6 + 0.35 * (1 - Math.exp((0.6 - x) * 2)); } return o;
  }
  private hazes = new Map<number, [number, number, number, number]>(); private hazeC = new Float32Array(3); private hazeP = new Float32Array(12);
  /** For the loading screen: every material is drawn once, in every kind of light, so that no shader has to be made during a fight. */
  all(on: boolean) {
    this.every = on; this.lv.all(on); this.props.all(on); this.scars.all(on); for (const a of this.samples) a.destroy(); this.samples.length = 0; for (const m of this.forced) m.cull = true; this.forced.length = 0; if (!on) return;
    const parts = new Map<string, Model>(); for (const m of Object.values(this.models)) for (const x of m) if (!parts.has(x.part)) parts.set(x.part, [x]);
    const mark = sampleSore();
    for (const mask of [LIT, LIT | SUNLIT]) for (const m of parts.values()) for (const sore of this.sore[m[0].part] ? [false, true] : [false]) { const a = new Actor(this, m, this.root); if (sore) a.sore(mark); a.place(this.camP, new Quat()); for (const x of a.mis) { x.mask = mask; x.setParameter('texture_envAtlas', this.lv.env[0]); } this.samples.push(a); }
  }
  /** Before the picture is drawn: things behind the camera count too. */
  force() { for (const l of this.g.app.scene.layers.layerList) for (const m of l.meshInstances ?? []) if (m.cull) { m.cull = false; this.forced.push(m); } }
  /** nothing is put away */ private every = false; /** what stands in rooms that cannot be seen from here */ hid!: Unseen;
  uncull() { for (const m of this.forced) m.cull = true; this.forced.length = 0; }
  private samples: Actor[] = []; private forced: pc.MeshInstance[] = [];
  /** A lamp right next to the ship is turned down, as an eye would do it. Otherwise the cockpit burns out white. */
  private shy(l: World['lamps'][0], pos: V3) { return this.tame(l.p, l.spot ? l.spot.clone().norm() : null, Math.cos((((l.angle ?? 35) + 8) * Math.PI) / 180), l.power * l.k * l.dim * Math.max(l.color[0], l.color[1], l.color[2]), pos); }
  /** The same for any light: how much of it is left so that the ship is not blinded. cone: cosine of its half angle */
  tame(at: V3, dir: V3 | null, cone: number, power: number, pos: V3) {
    const x = pos.x - at.x, y = pos.y - at.y, z = pos.z - at.z, d2 = x * x + y * y + z * z; if (d2 > 900 || (dir && d2 > 1 && x * dir.x + y * dir.y + z * dir.z < cone * Math.sqrt(d2))) return 1;
    const e = (power * 16 * this.exp) / (d2 + 1); return e > SHY ? SHY / e : 1;
  }
  private aimQ = new pc.Quat(); private downV = new pc.Vec3(0, -1, 0); private aimV = new pc.Vec3();

  /* -------------------------------------------------- one picture */
  frame(dt: number, ahead: number, o: ViewOptions) {
    this.g.n++;
    if (this.away && this.eye) { this.outsideFrame(dt); return; }
    this.fx.amount = this.g.q.particles;
    const w = this.w, p = w.player, root = this.g.app.root; this.t += dt; this.req.length = 0;
    const pos = p.p.clone().addS(p.v, p.alive ? ahead : 0).addS(p.push, p.alive ? ahead : 0), q = p.q, R = q.right(), U = q.up(), F = q.fwd();
    // camera: rotation is never delayed, only position eases in the outside view
    this.thirdT += ((o.third ? 1 : 0) - this.thirdT) * damp(12, dt); const third = o.third;
    const S = SHIPS[w.ship], wantBack = third ? S.back * (1 + Math.min(0.24, (p.v.len() + p.push.len()) * 0.0033)) : 0; let back = wantBack; const up = third ? S.up : S.eye.y;
    if (third) { const base = pos.clone().addS(U, up); if (w.bvh.ray(pos.x, pos.y, pos.z, U.x, U.y, U.z, up + 0.4)) base.copy(pos).addS(U, Math.max(0.2, w.bvh.hitT - 0.4)); const B = F.clone().mul(-1); if (w.bvh.cast(base, B, wantBack + 0.5)) back = Math.max(1.6, w.bvh.hitT - 0.5); this.camBack += (back - this.camBack) * damp(back < this.camBack ? 40 : 7, dt); this.camP.copy(base).addS(B, this.camBack); } else this.camP.copy(pos).addS(U, up).addS(F, -S.eye.z);
    w.camOff.set(0, up, 0);
    this.shakeA *= Math.exp(-6.5 * dt); this.camQ.copy(q);
    if (this.shakeA > 0.01) { const a = this.shakeA * 0.022, s = this.t * 46; this.camQ.mul(new Quat(Math.sin(s) * a, Math.sin(s * 1.27 + 2) * a, Math.sin(s * 0.83 + 4) * a * 1.4, 1)).norm(); }
    this.g.rig.setPosition(this.camP.x, this.camP.y, this.camP.z); this.g.rig.setRotation(this.camQ.x, this.camQ.y, this.camQ.z, this.camQ.w);
    const speedFov = 1 + Math.min(0.14, Math.max(0, p.v.len() + p.push.len() - 30) * 0.003), asp = this.g.canvas.width / this.g.canvas.height;
    const vf = 2 * Math.atan((Math.tan((o.fov * Math.PI) / 360) * 9) / 16) * (180 / Math.PI) * speedFov; this.g.cam.camera!.fov = asp < 1.5 ? vf * 1.1 : vf;
    const eye = this.eye ?? this.walk(pos) ?? (w.drone ? { p: w.drone.p, q: w.drone.q, fov: w.drone.fov ?? vf } : null), inner = !third && !eye;
    if (eye) { this.camP.copy(eye.p); if (!w.drone || this.eye) this.camQ.copy(eye.q); else this.camQ.copy(eye.q); this.g.rig.setPosition(eye.p.x, eye.p.y, eye.p.z); this.g.rig.setRotation(this.camQ.x, this.camQ.y, this.camQ.z, this.camQ.w); this.g.cam.camera!.fov = eye.fov; }
    // eye adaptation between bright and dark zones
    const zone = this.eye?.zone ?? w.zone, near = eye?.p ?? pos, ex = this.eye?.exp ?? w.level.zones[zone]?.exposure ?? 1; if (this.eye) this.exp = ex; else this.exp += (ex - this.exp) * damp(1.6, dt); this.g.app.scene.exposure = this.exp;

    // own ship
    const acc = sub(p.v, this.lastV).mul(1 / Math.max(dt, 1e-3)); this.lastV.copy(p.v); const la = q.unrot(acc), lv = q.unrot(p.v);
    this.bank.x += (clamp(lv.y * 0.008 - p.av.x * 0.06, -0.3, 0.3) - this.bank.x) * damp(7, dt); this.bank.z += (clamp(-lv.x * 0.014 - p.av.y * 0.12, -0.5, 0.5) - this.bank.z) * damp(7, dt);
    this.refit(); this.ship.show(p.alive && !this.cineMode && !this.bare); this.outside(!inner); this.cockpit.show(inner && p.alive);
    // in the cockpit view the ship is still there for the pool to mirror
    this.ship.place(pos, q.clone().mul(Quat.axis(1, 0, 0, this.bank.x)).mul(Quat.axis(0, 0, 1, this.bank.z)));
    const th = v3(clamp(la.x * 0.01 + lv.x * 0.02, -0.7, 0.7), clamp(la.y * 0.01 + lv.y * 0.02, -0.7, 0.7), 0), pod = PODS[this.kind];
    this.pods.forEach((d, i) => d.place(pod.at[i], Quat.axis(0, 1, 0, th.x * pod.swing).mul(Quat.axis(1, 0, 0, -th.y * pod.swing)))); this.ship.light(pos, dt, this.worn());
    if (inner) {
      const k = o.sway ? 1 : 0; this.sway.x += (clamp(-la.x * 0.00022, -0.02, 0.02) * k - this.sway.x) * damp(8, dt); this.sway.y += (clamp(-la.y * 0.00022, -0.02, 0.02) * k - this.sway.y) * damp(8, dt); this.sway.z += (clamp(-la.z * 0.0002, -0.025, 0.025) * k + p.recoil * 0.008 - this.sway.z) * damp(12, dt);
      this.tilt.x += (clamp(p.av.x * 0.008, -0.025, 0.025) * k - this.tilt.x) * damp(9, dt); this.tilt.z += (clamp(p.av.y * 0.01 + lv.x * 0.0009, -0.04, 0.04) * k - this.tilt.z) * damp(9, dt);
      this.cockpit.place(this.sway, Quat.axis(1, 0, 0, this.tilt.x).mul(Quat.axis(0, 0, 1, this.tilt.z))); this.life.step(this.kind, w, dt); this.cockpit.light(pos, dt, this.life.parts(this.kind));
    }
    this.lampL.enabled = p.lamp && p.alive && !this.cineMode; if (p.lamp) { /* in front of the nose, or the own hull would throw a shadow across the upper half of the beam, but never behind a wall */ const lp = pos.clone().addS(U, -0.35), out = 2.5; lp.addS(F, w.bvh.cast(lp, F, out + 0.4) ? Math.max(0.3, w.bvh.hitT - 0.4) : out); this.lampL.setPosition(lp.x, lp.y, lp.z); const lq = q.clone().mul(Quat.axis(1, 0, 0, -Math.PI / 2 + Math.PI)); this.lampL.setRotation(lq.x, lq.y, lq.z, lq.w); this.lampL.light!.intensity = LAMP * this.lampLevel(this.lampAim?.p ?? lp, this.lampAim?.f ?? F, R, U, dt); }
    this.dash.talk = Math.max(0, this.dash.talk - dt); this.dash.saidT -= dt; this.dash.mood = p.shield < 30 ? 'worried' : this.dash.saidT > 0 ? this.dash.said : 'ok'; this.dashT -= dt; if (this.dashT <= 0) { this.dashT = 0.075; if (this.dash.draw(w, this.t)) this.dashNew = true; if (this.dashNew && inner) { this.dashNew = false; this.dashTex.upload(); } }

    this.hid.from(zone, this.every || !!this.monitor?.on); this.actors(dt, ahead); this.roomLamps(near);
    // quads
    const b = this.batch; b.near = third || eye ? 0.5 : 2.6; b.begin(this.camP, this.camQ.right(), this.camQ.up()); this.emitAcc += dt; const emit = this.emitAcc > 0.012; if (emit) this.emitAcc = 0; this.wreck.step(dt, emit); this.litter.amount = this.fx.amount; this.litter.step(dt); if (p.alive && p.v.len() > 7) this.gust(p.p, 2.9, p.v.len() * 0.24);
    this.shots(ahead, emit); this.beam(); this.emitters(dt); this.cones();
    const fl = 0.85 + Math.sin(this.t * 50) * 0.12;
    if ((third || eye) && p.alive && !this.cineMode && !this.bare) { const pw = (0.45 + Math.min(1, p.v.len() / 28) * 0.6 + (p.boosting ? 0.9 : 0)) * pod.size; this.pods.forEach((d) => { const m = d.e.getWorldTransform(), a = v3(m.data[12], m.data[13], m.data[14]), z = v3(m.data[8], m.data[9], m.data[10]).norm(); a.addS(z, 0.5); b.sprite(FX.glow, a, 0.42 * pw, 0, 0.8 * fl, 2 * fl, 4 * fl); b.streak(FX.streak, a.clone().addS(z, 1.7 * pw), a, 0.2, 0.7 * fl, 1.7 * fl, 3.6 * fl); }); this.req.push({ p: pos.clone().addS(F, -2.4), r: 0.35, g: 0.65, b: 1, i: 1.6 * pw, range: 9 }); }
    this.foe.draw(pos, ahead, emit, dt);
    for (const k of w.pickups) if (!k.taken && k.p.dist(pos) < 90) { const c = k.kind === 'ammo' ? [0.4, 0.9, 1.5] : k.kind === 'hound' ? [1.5, 0.7, 0.25] : k.kind === 'shield' ? [0.5, 1.5, 1] : k.kind === 'magnum' ? [2.4, 1.8, 0.7] : [1.4, 1.1, 0.35]; b.sprite(FX.glow, k.p, 1.7 + Math.sin(this.t * 3 + k.p.x) * 0.15, 0, c[0] * 0.33, c[1] * 0.33, c[2] * 0.33); }
    if (w.crumbT > 0) { const n = w.crumbs.length; w.crumbs.forEach((c, i) => { const s = 0.5 + 0.5 * Math.sin(this.t * 7 - i * 0.7), a = Math.min(1, w.crumbT) * (0.35 + s); b.sprite(FX.dot, c, 0.16 + s * 0.05, i, 1.7 * a, 1.05 * a, 0.4 * a); b.sprite(FX.glow, c, 0.55, 0, 0.9 * a, 0.5 * a, 0.14 * a); void n; }); }
    if (p.boosting || p.push.len() > 14) { if (emit) for (let i = 0; i < 2; i++) { const d = this.rng.dir(), c = pos.clone().addS(F, 26).addS(R, d.x * 7).addS(U, d.y * 6); this.fx.add({ cell: FX.spark, p: c, v: F.clone().mul(-46), life: 0.55, s0: 0.022, s1: 0.022, r: 0.5, g: 0.9, b: 1.1, drag: 0, streak: 0.05 }); } }
    for (const x of this.tracers) { x.t -= dt; const k = Math.max(0, x.t / 0.16); b.streak(FX.beam, x.a, x.b, 0.1 + (1 - k) * 0.12, 0.7 * k * k, 1.7 * k * k, 3.4 * k * k); } this.tracers = this.tracers.filter((x) => x.t > 0);
    this.furnish(dt, zone);
    this.fx.step(dt); this.fx.draw(b); this.festive?.draw(b, this.t, this.g.q.particles, this.req); this.extra?.(b); b.end();
    const beams = this.foe.searchLights(near, ahead) || this.beamed; if (eye) { this.over.begin(this.camP, R, U); this.over.end(); } else this.reticle(dt, F, R, U); this.assignLights(near); this.lv.day.inside(!third && !eye); this.lv.day.frame(this.camP, zone, beams || this.lampL.enabled, w.sun.v); void root;
    this.monitor.frame(w, this.t, dt, p.alive && !eye); this.lv.update(this.t, w, this.camP, zone); this.flashHurt = Math.max(0, this.flashHurt - dt * 2.4);
  }

  private worn() { return this.fits.length ? [...this.pods, ...this.fits.map((x) => x[1])] : this.pods; }
  private outside(on: boolean) {
    if (this.inside === !on) return; this.inside = !on; for (const a of [this.ship, ...this.pods, ...this.fits.map((x) => x[1])]) { a.e.render!.layers = on ? this.seen : [this.g.mirrorLayer.id]; a.cast(on); }
  }

  /** Title picture: the ship waits in the atrium while the camera drifts around it. */
  title(dt: number, fov: number) {
    const w = this.w, p = v3(11.5, 4.2, 15.5); this.t += dt; this.req.length = 0; const t = this.t, bob = v3(p.x, p.y + Math.sin(t * 0.9) * 0.25, p.z);
    this.refit(); this.cockpit.show(false); this.ship.show(true); this.outside(true); this.ship.place(bob, Quat.look(v3(0.96, 0, 0.42).norm()).mul(Quat.axis(0, 0, 1, Math.sin(t * 0.7) * 0.07))); PODS[this.kind].at.forEach((a, i) => this.pods[i].place(a, new Quat())); this.ship.light(bob, dt, this.worn());
    const a = 0.62 + Math.sin(t * 0.11) * 0.2, c = v3(p.x + Math.sin(a) * 8, p.y + 0.9 + Math.sin(t * 0.17) * 0.4, p.z + Math.cos(a) * 8), q = Quat.look(p.clone().sub(c).norm()).mul(Quat.axis(0, 1, 0, 0.4));
    this.camP.copy(c); this.camQ.copy(q); this.g.rig.setPosition(c.x, c.y, c.z); this.g.rig.setRotation(q.x, q.y, q.z, q.w); this.g.cam.camera!.fov = fov; this.exp = 1; this.g.app.scene.exposure = 1; this.lampL.enabled = false;
    this.hid.from(-1, true); this.actors(dt, 0); this.furnish(dt); const b = this.batch; b.begin(c, q.right(), q.up()); this.pods.forEach((d) => { const m = d.e.getWorldTransform().data, o = v3(m[12], m[13], m[14]), z = v3(m[8], m[9], m[10]).norm(); b.sprite(FX.glow, o.addS(z, 0.5), 0.3, 0, 0.6, 1.5, 3); }); b.end(); this.over.begin(c, q.right(), q.up()); this.over.end(); for (const l of this.search) l.enabled = false; this.assignLights(c); this.lv.day.frame(c, w.zone, false, w.sun.v); this.lv.update(t, w);
  }

  private actors(dt: number, ahead: number) {
    const w = this.w, M = this.models, root = this.g.app.root, H = this.hid;
    this.foe.actors(dt, ahead);
    for (const k of w.pickups) { let a = this.items.get(k); if (k.taken) { if (a) { a.destroy(); this.items.delete(k); } continue; } if (!a) { a = new Actor(this, M['p-' + k.kind], root); this.items.set(k, a); } if (!a.seen(!H.hides(k, k.p, 1))) continue; a.place(v3(k.p.x, k.p.y + Math.sin(this.t * 2 + k.home.x) * 0.15, k.p.z), Quat.axis(0, 1, 0, this.t * 1.4 + k.home.z)); if (k.v.len2() > 0.05 || a.fresh) a.light(k.p, dt); }
    for (const c of w.crates) { const a = this.items.get(c); if (!a) continue; if (c.dead) { a.destroy(); this.items.delete(c); } else a.seen(!H.hides(c, c.box.c, c.box.h.len())); }
    w.doors.forEach((d, i) => d.boxes.forEach((b, j) => { const a = this.doorA[i][j]; a.place(b.c, b.q); a.seen(d.open < 0.99 && !H.hides(a, b.c, Math.max(b.h.x, b.h.y))); if (a.fresh) a.light(d.c, dt); }));
    w.obstacles.forEach((o, i) => o.box.forEach((b, j) => { const a = this.obsA[i][j]; if (!a.seen(!H.hides(a, b.c, Math.max(b.h.x, b.h.y, b.h.z)))) return; a.place(b.c, b.q); if (a.fresh) a.light(o.c, dt); }));
    w.mirrors.forEach((m, i) => { const a = this.mirA[i]; a.neon(TINT[m.tint]); a.place(m.c, Quat.look(m.n.clone().mul(-1))); if (a.fresh) a.light(m.c, dt); });
    for (const t of w.things) {
      if (!t.model) continue; let a = this.things.get(t); const near = t.visible && t.p.dist(this.camP) < 260;
      if (!a) { if (!near) continue; a = this.models[t.model] || !this.furniture.has(t.model) ? new Actor(this, this.model(t.model), root) : this.props.item(t.model); this.things.set(t, a); } a.tint(t.tint, t.glow);
      const on = near && !H.hides(t, t.p, (a instanceof Actor ? a.reach : a.m.c.len() + a.m.r) * Math.max(1, t.scale)); if (a instanceof Actor) a.seen(on); else a.show(on); if (on && a instanceof PropItem) { const moved = a.zone < 0 || a.c.dist(t.p) > a.r + 0.4 || Math.abs(a.data[0] - t.p.x) + Math.abs(a.data[1] - t.p.y) + Math.abs(a.data[2] - t.p.z) > 0.01; a.place(t.p, t.q, t.scale); if (moved) a.light(t.p, dt); } else if (on && a instanceof Actor) { const moved = a.fresh || a.at.dist(t.p) > 0.4; a.place(t.p, t.q); if (t.scale !== 1) a.e.setLocalScale(t.scale, t.scale, t.scale); if (moved) { a.light(t.p, dt); a.at.copy(t.p); } }
    }
    let h = 0; for (const s of w.shots) if (s.kind === 'hound' && h < this.houndPool.length) { const a = this.houndPool[h++]; a.show(true); a.place(s.p.clone().addS(s.d, s.speed * ahead), Quat.look(s.d)); a.light(s.p, dt); } for (; h < this.houndPool.length; h++) this.houndPool[h].show(false);
  }

  private shots(ahead: number, emit: boolean) {
    const b = this.batch, t = this.t;
    for (const s of this.w.shots) {
      const p = s.p.clone().addS(s.d, s.stuck ? 0 : s.speed * ahead), tail = (l: number) => p.clone().addS(s.d, -l);
      switch (s.kind) {
        default: this.foe.shot(s, p, tail, emit); break;
        case 'cutter': b.streak(FX.beam, tail(2.6), p, 0.17, 0.9, 4.4, 3.8); b.sprite(FX.glow, p, 0.42, 0, 0.5, 2.6, 2.3); this.req.push({ p, r: 0.2, g: 1, b: 0.85, i: 2.2, range: 9 }); break;
        case 'gauss': b.streak(FX.beam, tail(11), p, 0.12, 2, 4, 7); this.req.push({ p, r: 0.4, g: 0.7, b: 1, i: 2.4, range: 9 }); break;
        case 'hound': { const e = tail(0.55), k = 0.8 + Math.sin(t * 60) * 0.2; b.sprite(FX.glow, e, 0.75 * k, 0, 5, 2.4, 0.8); b.streak(FX.streak, tail(2.3), e, 0.17, 5, 2.8, 1.2); this.req.push({ p: e, r: 1, g: 0.6, b: 0.25, i: 5, range: 13 }); if (emit) this.fx.add({ cell: FX.smoke, p: e, v: this.rng.dir().mul(0.4), life: 0.9, s0: 0.14, s1: 0.65, r: 0.25, g: 0.24, b: 0.24, a: 0.45, drag: 1 }); break; }
        case 'flare': { const k = Math.min(1, s.life) * (0.85 + Math.sin(t * 23 + s.id) * 0.1); b.sprite(FX.flare, p, 0.8 * k, t * 2, 4 * k, 3 * k, 1.6 * k); this.req.push({ p, r: 1, g: 0.78, b: 0.45, i: 62 * k, range: 34, cast: true }); if (emit && this.rng.next() < 0.25) this.fx.sparks(p, null, 1, 4, 5, 3.4, 1.4); break; }
        case 'bolt': { const k = 1 + Math.sin(t * 40 + s.id) * 0.15; b.sprite(FX.glow, p, 0.95 * k, 0, 4.4, 1.5, 0.35); b.sprite(FX.dot, p, 0.2, 0, 7, 5, 2.4); b.streak(FX.streak, tail(1.8), p, 0.28, 3, 0.9, 0.2); this.req.push({ p, r: 1, g: 0.4, b: 0.1, i: 3.2, range: 10 }); break; }
        case 'thorn': b.streak(FX.beam, tail(1.5), p, 0.15, 2.2, 5, 0.7); b.sprite(FX.glow, p, 0.4, 0, 1, 2.8, 0.3); this.req.push({ p, r: 0.4, g: 1, b: 0.15, i: 1.4, range: 7 }); break;
        case 'parcel': b.sprite(FX.glow, p, 1.5 + Math.sin(t * 20) * 0.2, 0, 4.6, 0.8, 0.3); b.sprite(FX.hex, p, 0.7, t * 2, 5, 1.6, 0.6); if (emit) this.fx.add({ cell: FX.smoke, p, life: 0.8, s0: 0.3, s1: 0.8, r: 0.3, g: 0.12, b: 0.1, a: 0.4 }); this.req.push({ p, r: 1, g: 0.2, b: 0.08, i: 5, range: 13 }); break;
      }
    }
  }

  private beam() {
    const w = this.w, b = this.batch; const P = w.level.puzzle; if (!P || this.camP.dist(P.target) > 150) return; const p = w.beam, c = [[4.2, 3.2, 1.5], [4.2, 2.6, 0.8], [0.8, 3.8, 4.2], [4.4, 1.7, 1.4]];
    // the beam takes the colour of the last movable mirror it touched
    let k = 0; const pul = 0.9 + Math.sin(this.t * 6) * 0.1;
    for (let i = 0; i < p.length - 1; i++) {
      const m = w.mirrors.findIndex((x) => x.c.dist(p[i]) < 1.8); if (m >= 0) k = m + 1; const C = c[k]; b.streak(FX.beam, p[i], p[i + 1], 0.55, C[0] * 0.75 * pul, C[1] * 0.75 * pul, C[2] * 0.75 * pul); b.streak(FX.beam, p[i], p[i + 1], 1.7, C[0] * 0.1, C[1] * 0.1, C[2] * 0.1); b.sprite(FX.flare, p[i + 1], 1.5, this.t, C[0], C[1], C[2]); this.req.push({ p: p[i + 1].clone().lerp(p[i], 0.03), r: C[0] / 4.4, g: C[1] / 4.4, b: C[2] / 4.4, i: 4, range: 13 });
    }
    if (w.beamHit) b.sprite(FX.flare, P.target, 3.2 + w.solveT, -this.t * 2, 5, 3.6, 1.4);
  }

  /** Crosshair and target lock live in the 3D scene, so they also work in a headset. */
  private reticle(dt: number, F: V3, R: V3, U: V3) {
    const o = this.over, w = this.w, p = w.player, c = this.camP; o.begin(c, R, U); if (p.alive) {
      const D = 24, m = c.clone().addS(F, D), s = D * 0.026, heat = p.recoil, hit = this.hitMark; this.hitMark = Math.max(0, hit - dt * 6);
      const C = hit > 0 ? [2, 0.5, 0.12] : p.gun === 'gauss' ? [0.25, 0.9, 1.9] : p.gun === 'magnum' ? [1.7, 1.25, 0.4] : [0.12, 1.3, 1];
      // every stroke gets a dark edge, so that it reads on bright walls as well as in the dark
      const line = (A: V3, B: V3, t: number, K: number[]) => { const d = sub(B, A).norm().mul(t * 0.5); o.streak(FX.solid, A.clone().sub(d), B.clone().add(d), t * 1.15, 0, 0, 0, 0.55); };
      const line2 = (A: V3, B: V3, t: number, K: number[]) => o.streak(FX.solid, A, B, t * 0.5, K[0], K[1], K[2], 1);
      const segs: [V3, V3, number, number[]][] = [], put = (A: V3, B: V3, t: number, K: number[]) => segs.push([A, B, t, K]);
      const at = (x: number, y: number) => m.clone().addS(R, x).addS(U, y), g = s * (0.95 + heat * 0.6 + (p.gun === 'magnum' ? 0.9 - p.shake * 0.5 : 0)), th = s * 0.2;
      o.sprite(FX.dot, m, s * 0.3, 0, 0, 0, 0, 0.6); 
      for (let i = 0; i < 4; i++) { const a = p.gun === 'gauss' ? i * 1.5708 + 0.7854 : i * 1.5708, x = Math.cos(a), y = Math.sin(a); put(at(x * g, y * g), at(x * (g + s * 0.9), y * (g + s * 0.9)), th, C); }
      if (hit > 0.3) for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.7854, x = Math.cos(a), y = Math.sin(a); put(at(x * s * 2.4, y * s * 2.4), at(x * s * 3.3, y * s * 3.3), th, [3.4, 2.4, 1.4]); }
      const L = p.lock; if (L && L.hp > 0) { const d = L.p.dist(c), q = L.def.r * 1.25 + d * 0.006, t = d * 0.0042, K = [1.9, 0.38, 0.08], e = L.p; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const k = e.clone().addS(R, sx * q).addS(U, sy * q); put(k, k.clone().addS(R, -sx * q * 0.4), t, K); put(k, k.clone().addS(U, -sy * q * 0.4), t, K); }
        const hw = q * 0.95, y = e.clone().addS(U, q * 1.22), f = Math.max(0.02, L.hp / L.max); o.streak(FX.solid, y.clone().addS(R, -hw), y.clone().addS(R, hw), t * 1.6, 0, 0, 0, 0.5); put(y.clone().addS(R, -hw), y.clone().addS(R, -hw + 2 * hw * f), t * 1.4, K); }
      for (const k of segs) line(...k); for (const k of segs) line2(...k);
      o.sprite(FX.dot, m, s * 0.17, 0, C[0], C[1], C[2], 1);
    } o.end();
  }

  private omniAt = [0, 1].map(() => ({ p: v3(1e9, 0, 0), range: 0 }));
  private assignLights(pos: V3) {
    for (const f of this.fx.flashes) this.req.push({ p: f.p, r: f.r, g: f.g, b: f.b, i: f.i * Math.pow(f.life / f.max, 1.5), range: f.range, cast: f.cast });
    const score = (l: LightReq) => (l.i * l.range) / (30 + (l.p.x - pos.x) ** 2 + (l.p.y - pos.y) ** 2 + (l.p.z - pos.z) ** 2); const n = Math.min(this.lights.length, this.g.q.lights);
    if (this.req.length > n) this.req.sort((a, b) => score(b) - score(a));
    // the strongest flares and explosions get the lights that throw shadows
    const put = (e: pc.Entity, r: LightReq | undefined) => { if (!r) { if (e.enabled) e.enabled = false; return; } if (!e.enabled) e.enabled = true; e.setPosition(r.p.x, r.p.y, r.p.z); const l = e.light!; l.color.set(Math.sqrt(r.r), Math.sqrt(r.g), Math.sqrt(r.b)); l.color = l.color; l.intensity = r.i * 0.14; l.range = r.range; };
    const strong = this.req.filter((r) => r.cast && r.i > 0.5).sort((a, b) => score(b) - score(a)).slice(0, this.g.q.cast); this.omni.forEach((e, i) => {
      const r = strong[i], at = this.omniAt[i], l = e.light!; put(e, r); if (!r) return;
      // a flare that sticks to a wall gets a new shadow every second picture, in turns with the sun
      const calm = at.p.dist(r.p) < 0.02 && Math.abs(at.range - r.range) < 0.01; at.p.copy(r.p); at.range = r.range; if (!calm) l.shadowUpdateMode = pc.SHADOWUPDATE_REALTIME; else l.shadowUpdateMode = (this.g.n + i) & 1 ? pc.SHADOWUPDATE_THISFRAME : pc.SHADOWUPDATE_NONE;
    });
    const rest = strong.length ? this.req.filter((r) => !strong.includes(r)) : this.req; for (let i = 0; i < this.lights.length; i++) put(this.lights[i], i < n ? rest[i] : undefined);
  }
}
void ({} as Part);
