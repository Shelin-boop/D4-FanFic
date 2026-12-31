import * as pc from 'playcanvas';

export type Api = 'webgpu' | 'webgl2';
export interface GfxOptions { api?: Api | 'auto'; }

/** Quality ladder. Graphics gives way to speed: the governor walks down this list, never the frame rate. */
export interface Quality { scale: number; bloom: boolean; msaa: number; lights: number; particles: number }

/**
 * Device, camera rig and post processing.
 * The rig (a plain entity) is separate from the ship so that a headset can drive the camera later.
 */
export class Gfx {
  app!: pc.AppBase; device!: pc.GraphicsDevice; rig!: pc.Entity; cam!: pc.Entity; frame!: pc.CameraFrame;
  canvas: HTMLCanvasElement;
  api: Api = 'webgl2';
  q: Quality = { scale: 1, bloom: true, msaa: 4, lights: 24, particles: 1 };
  fxLayer!: pc.Layer;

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
    app.setCanvasFillMode(pc.FILLMODE_NONE); app.setCanvasResolution(pc.RESOLUTION_FIXED, 1280, 720);
    const sc = app.scene;
    sc.clusteredLightingEnabled = true;
    sc.lighting.shadowsEnabled = false; sc.lighting.cookiesEnabled = false; sc.lighting.areaLightsEnabled = false;
    sc.lighting.cells = new pc.Vec3(16, 8, 16); sc.lighting.maxLightsPerCell = 24;
    sc.ambientLight = new pc.Color(0, 0, 0);
    sc.lightmapHDR = true;
    // opaque front to back: hidden surfaces cost almost nothing
    const world = sc.layers.getLayerById(pc.LAYERID_WORLD)!;
    world.opaqueSortMode = pc.SORTMODE_FRONT2BACK;
    this.rig = new pc.Entity('rig'); this.cam = new pc.Entity('camera');
    this.cam.addComponent('camera', { fov: 75, nearClip: 0.06, farClip: 700, clearColor: new pc.Color(0.01, 0.012, 0.016) });
    this.rig.addChild(this.cam); app.root.addChild(this.rig);
    this.frame = new pc.CameraFrame(app, this.cam.camera!);
    this.frame.rendering.toneMapping = pc.TONEMAP_ACES2;
    this.frame.rendering.samples = 4;
    this.frame.vignette.intensity = 0.35; this.frame.vignette.inner = 0.55; this.frame.vignette.outer = 1.25; this.frame.vignette.curvature = 0.6;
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
    f.update();
  }

  /** Output size in physical pixels: a 4K monitor gets 4K whatever the Windows scaling is. */
  resize() {
    const r = window.devicePixelRatio || 1, w = Math.max(2, Math.round(this.canvas.clientWidth * r)), h = Math.max(2, Math.round(this.canvas.clientHeight * r));
    if (this.canvas.width !== w || this.canvas.height !== h) { this.app.setCanvasResolution(pc.RESOLUTION_FIXED, w, h); }
  }
}

export const lin = (r: number, g: number, b: number) => new pc.Color(Math.pow(r, 1 / 2.2), Math.pow(g, 1 / 2.2), Math.pow(b, 1 / 2.2));
