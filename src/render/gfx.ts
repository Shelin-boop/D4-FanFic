import * as pc from 'playcanvas';
import { patchFog } from './daylight';
import { patchGlow } from './glow';

export type Api = 'webgpu' | 'webgl2';
export interface GfxOptions { api?: Api | 'auto'; }

/**
 * Settings the governor can lower to keep the frame rate up.
 * sun: size of the sun's shadow map. cast: how many flares and explosions throw shadows. shafts: steps for light
 * in dust, 0 is off. mirror: size of the image in the pool relative to the screen, 0 is off. ao: darker corners.
 */
export interface Quality { scale: number; bloom: boolean; msaa: number; lights: number; particles: number; sun: number; cast: number; shafts: number; mirror: number; ao: boolean }

// On WebGPU the engine makes a new pipeline for every mesh size, because its key contains where each block of the vertex data begins. The card does
// not need to know that, the blocks are bound one by one. Without it a room that comes into view needs no new pipelines any more
const VF = pc.VertexFormat.prototype as any, hash = VF._evaluateHash, blocks = new Map<string, number>();
VF._evaluateHash = function () {
  hash.call(this); if (this.interleaved) return; const k = 'blocks ' + this._elements.map((e: any) => [e.name, e.dataType, e.numComponents, e.normalize, e.asInt, e.stride].join()).join('_');
  if (!blocks.has(k)) blocks.set(k, 1e6 + blocks.size); this.renderingHashString = k; this.renderingHash = blocks.get(k);
};

/**
 * Device, camera rig and post processing.
 * The rig (a plain entity) is separate from the ship so that a headset can drive the camera later.
 */
export class Gfx {
  app!: pc.AppBase; device!: pc.GraphicsDevice; rig!: pc.Entity; cam!: pc.Entity; frame!: pc.CameraFrame;
  canvas: HTMLCanvasElement;
  api: Api = 'webgl2';
  q: Quality = { scale: 1, bloom: true, msaa: 4, lights: 24, particles: 1, sun: 2048, cast: 2, shafts: 24, mirror: 0.5, ao: true };
  /** objects seen in the pool, and objects that only throw shadows */
  mirrorLayer!: pc.Layer; casterLayer!: pc.Layer; /** walls that throw shadows: whole for the sun, in blocks for lamps */ sunLayer!: pc.Layer; lampLayer!: pc.Layer; lightLayers: number[] = []; onApply: (() => void) | null = null; /** counts pictures */ n = 0;

  constructor(canvas: HTMLCanvasElement) { this.canvas = canvas; }

  async init(opt: GfxOptions) {
    const want = opt.api ?? 'auto';
    const deviceTypes = want === 'webgl2' ? [pc.DEVICETYPE_WEBGL2] : [pc.DEVICETYPE_WEBGPU, pc.DEVICETYPE_WEBGL2];
    // antialias is off for the canvas itself: the scene target does the multisampling
    this.device = await pc.createGraphicsDevice(this.canvas, { deviceTypes, antialias: false, alpha: false, powerPreference: 'high-performance', xrCompatible: false } as any);
    this.api = this.device.isWebGPU ? 'webgpu' : 'webgl2';
    const o = new pc.AppOptions();
    o.graphicsDevice = this.device;
    o.componentSystems = [pc.CameraComponentSystem, pc.LightComponentSystem, pc.RenderComponentSystem] as any;
    o.resourceHandlers = [];
    o.devtools = false;
    const app = (this.app = new pc.AppBase(this.canvas));
    app.init(o);
    // The engine builds every surface anew when its model is shown again after the sky has changed, also when that was done already. Here it remembers
    const re = (app as any).renderer, renew = re.updateShaders; re.updateShaders = function (calls: pc.MeshInstance[], lit: boolean) { renew.call(this, calls, lit); for (const m of calls) if (m.material) (m.material as any)._shaderVersion = this.scene._shaderVersion + 1; };
    app.setCanvasFillMode(pc.FILLMODE_NONE); app.setCanvasResolution(pc.RESOLUTION_FIXED, 1280, 720);
    const sc = app.scene;
    sc.clusteredLightingEnabled = true;
    sc.lighting.shadowsEnabled = true; sc.lighting.shadowType = pc.SHADOW_PCF3_32F; sc.lighting.shadowAtlasResolution = 2048; sc.lighting.cookiesEnabled = false; sc.lighting.areaLightsEnabled = false;
    sc.lighting.cells = new pc.Vec3(16, 8, 16); sc.lighting.maxLightsPerCell = 24;
    sc.ambientLight = new pc.Color(0, 0, 0);
    sc.lightmapHDR = true;
    // front to back, so hidden surfaces are skipped by the depth test
    const world = sc.layers.getLayerById(pc.LAYERID_WORLD)!;
    world.opaqueSortMode = pc.SORTMODE_FRONT2BACK;
    this.mirrorLayer = new pc.Layer({ name: 'mirror', opaqueSortMode: pc.SORTMODE_FRONT2BACK }); this.casterLayer = new pc.Layer({ name: 'casters' }); this.sunLayer = new pc.Layer({ name: 'sun casters' }); this.lampLayer = new pc.Layer({ name: 'lamp casters' });
    sc.layers.push(this.mirrorLayer); sc.layers.push(this.casterLayer); sc.layers.push(this.sunLayer); sc.layers.push(this.lampLayer); this.lightLayers = [pc.LAYERID_WORLD, this.mirrorLayer.id, this.casterLayer.id];
    patchFog(this.device); patchGlow(this.device);
    this.rig = new pc.Entity('rig'); this.cam = new pc.Entity('camera');
    this.cam.addComponent('camera', { fov: 75, nearClip: 0.06, farClip: 700, clearColor: new pc.Color(0.01, 0.012, 0.016) });
    this.rig.addChild(this.cam); app.root.addChild(this.rig);
    this.frame = new pc.CameraFrame(app, this.cam.camera!);
    this.frame.rendering.toneMapping = pc.TONEMAP_ACES2;
    this.frame.rendering.samples = 4;
    this.frame.vignette.intensity = 0.35; this.frame.vignette.inner = 0.55; this.frame.vignette.outer = 1.25; this.frame.vignette.curvature = 0.6;
    const f = this.frame.volumetricFog; f.tint = new pc.Color(1, 1, 1); f.heightFalloff = 0; f.extinction = 0.25; f.anisotropy = 0.35; f.intensity = 1.35; f.ambientIntensity = 0; f.maxDistance = 90; f.scale = 0.5; f.localSteps = 10; f.localIntensity = 2.4;
    const ao = this.frame.ssao; ao.radius = 1.6; ao.samples = 10; ao.intensity = 0.55; ao.power = 3; ao.minAngle = 12; ao.scale = 0.5;
    this.apply();
    this.resize();
    app.start();
  }

  apply() {
    const f = this.frame, q = this.q;
    f.rendering.renderTargetScale = q.scale;
    f.rendering.samples = q.msaa;
    f.rendering.sharpness = q.scale < 0.99 ? 0.55 : 0;
    f.bloom.intensity = q.bloom ? 0.018 : 0;
    f.bloom.blurLevel = 7;
    f.volumetricFog.enabled = q.shafts > 0; f.volumetricFog.steps = q.shafts || 4;
    f.ssao.type = q.ao ? pc.SSAOTYPE_LIGHTING : pc.SSAOTYPE_NONE;
    this.onApply?.();
    f.update();
  }

  /** Output size in physical pixels: a 4K monitor gets 4K whatever the Windows scaling is. */
  resize() {
    const r = window.devicePixelRatio || 1, w = Math.max(2, Math.round(this.canvas.clientWidth * r)), h = Math.max(2, Math.round(this.canvas.clientHeight * r));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.app.setCanvasResolution(pc.RESOLUTION_FIXED, w, h); }
  }
}

/** The engine works out a camera's matrices anew only when it draws. Before that they are those of the last picture, so whoever needs them earlier calls this first. */
export const fresh = <T extends object>(cam: T): T => { const c = (cam as any).camera; c._viewMatDirty = c._viewProjMatDirty = true; return cam; };
export const lin = (r: number, g: number, b: number) => new pc.Color(Math.pow(r, 1 / 2.2), Math.pow(g, 1 / 2.2), Math.pow(b, 1 / 2.2));
