import * as pc from 'playcanvas';
import { Quat, V3, damp, sub, v3 } from '../core/math';
import type { World } from '../sim/world';
import type { Gfx } from './gfx';

const W = 512, H = 288;
/**
 * Small screen in the upper right corner that shows another place: whatever `script.monitor()` points at.
 * A second camera draws it every other picture, small and only up close, so it costs little. Off when the quality drops.
 */
export class Monitor {
  private cam = new pc.Entity('monitor'); private tex: pc.Texture; private rt: pc.RenderTarget; private node = new pc.Entity('monitor-screen'); private pic = new pc.StandardMaterial(); private label: pc.Texture; private can = document.createElement('canvas'); private text = ''; private k = 0; private n = 0; private p = v3(); private look = v3();
  constructor(private g: Gfx) {
    const d = g.device, app = g.app;
    this.tex = new pc.Texture(d, { name: 'monitor', width: W, height: H, format: d.getRenderableHdrFormat([pc.PIXELFORMAT_RG11B10F, pc.PIXELFORMAT_RGBA16F], true, 1) ?? pc.PIXELFORMAT_RGBA8, mipmaps: false, minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE });
    this.rt = new pc.RenderTarget({ name: 'monitor', colorBuffer: this.tex, depth: true, samples: 1 });
    this.cam.addComponent('camera', { layers: [pc.LAYERID_SKYBOX, pc.LAYERID_WORLD], priority: -6, nearClip: 0.2, farClip: 90, fov: 50, clearColor: new pc.Color(0.01, 0.012, 0.016), frustumCulling: true });
    // the screen has a layer of its own, so that the second camera never sees its own picture
    const all = app.scene.layers, own = new pc.Layer({ name: 'monitor' }); all.insert(own, all.getOpaqueIndex(all.getLayerById(pc.LAYERID_WORLD)!) + 1); g.cam.camera!.layers = [...g.cam.camera!.layers, own.id];
    const c = this.cam.camera!; c.gammaCorrection = pc.GAMMA_NONE; c.toneMapping = pc.TONEMAP_NONE; c.renderTarget = this.rt; c.aspectRatioMode = pc.ASPECT_MANUAL; c.aspectRatio = W / H; this.cam.enabled = false; app.root.addChild(this.cam);
    // frame, picture and a line of text, fixed to the camera of the player
    const quad = (x: number, y: number, z: number, w: number, h: number, m: pc.StandardMaterial, flip = false) => { const q = new pc.Mesh(d); q.setPositions([x - w / 2, y - h / 2, z, x + w / 2, y - h / 2, z, x + w / 2, y + h / 2, z, x - w / 2, y + h / 2, z]); q.setNormals([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]); q.setUvs(0, flip ? [0, 1, 1, 1, 1, 0, 0, 0] : [0, 0, 1, 0, 1, 1, 0, 1]); q.setIndices([0, 1, 2, 0, 2, 3]); q.update(); return new pc.MeshInstance(q, m); };
    const plain = (r: number, gr: number, b: number) => { const m = new pc.StandardMaterial(); m.useLighting = false; m.useSkybox = false; m.diffuse = new pc.Color(0, 0, 0); m.emissive = new pc.Color(r, gr, b); return m; };
    const brass = plain(0.42, 0.3, 0.15), dark = plain(0.03, 0.05, 0.05); brass.update(); dark.update(); Object.assign(this.pic, { useLighting: false, useSkybox: false }); this.pic.diffuse = new pc.Color(0, 0, 0); this.pic.emissive = new pc.Color(1, 1, 1); this.pic.emissiveMap = this.tex; this.pic.update();
    this.can.width = 512; this.can.height = 40; this.label = new pc.Texture(d, { name: 'monitor-text', width: 512, height: 40, format: pc.PIXELFORMAT_SRGBA8, mipmaps: false }); this.label.setSource(this.can); const lm = plain(1, 1, 1); lm.emissiveMap = this.label; lm.emissiveIntensity = 1.1; lm.update();
    const w = 0.41, h = (w * H) / W, th = (w * 40) / 512; this.node.addComponent('render', { meshInstances: [quad(0, -th / 2, -0.002, w + 0.03, h + th + 0.03, brass), quad(0, -th / 2, -0.001, w + 0.012, h + th + 0.012, dark), quad(0, 0, 0, w, h, this.pic, !d.isWebGPU ? false : true), quad(0, -h / 2 - th / 2, 0, w, th, lm, true)], castShadows: false, layers: [own.id] });
    this.node.setLocalPosition(0.755, -0.005, -1.02); this.node.setLocalEulerAngles(0, -24, 0); // below the box with the subtitles, above the instruments
    this.node.enabled = false; g.cam.addChild(this.node);
  }
  private write(t: string, dot: boolean) {
    const key = t + dot; if (key === this.text) return; this.text = key; const c = this.can.getContext('2d')!; c.fillStyle = '#04100f'; c.fillRect(0, 0, 512, 40); c.fillStyle = dot ? '#ff4a2a' : '#5a1a10'; c.beginPath(); c.arc(24, 20, 8, 0, 7); c.fill();
    c.font = '600 25px "Barlow","Arial Narrow",sans-serif'; c.fillStyle = '#7ff3e2'; c.textBaseline = 'middle'; c.fillText(t, 44, 21); this.label.upload();
  }
  /** covers the right side of the window at the moment */ get on() { return this.node.enabled; }
  frame(w: World, t: number, dt: number, show: boolean) {
    const m = show && this.g.q.mirror > 0 ? w.script.monitor() : null; this.k += ((m ? 1 : 0) - this.k) * damp(6, dt); const on = this.k > 0.02;
    if (this.node.enabled !== on) this.node.enabled = on; if (!on || !m) { if (this.cam.enabled) this.cam.enabled = false; if (on) this.node.setLocalScale(this.k, this.k, this.k); return; }
    this.node.setLocalScale(this.k, this.k, this.k);
    this.p.copy(m.p); this.look.copy(m.look);
    const d = sub(this.look, this.p), l = d.len() || 1, from = this.p.clone(); if (w.bvh.cast(this.look, d.clone().mul(-1 / l), l + 0.6)) from.copy(this.look).addS(d, -Math.max(0.3, (w.bvh.hitT - 0.6) / l));
    const q = Quat.look(d.mul(1 / l), m.up); this.cam.setPosition(from.x, from.y, from.z); this.cam.setRotation(q.x, q.y, q.z, q.w); if (this.cam.camera!.fov !== (m.fov ?? 50)) this.cam.camera!.fov = m.fov ?? 50;
    this.cam.enabled = this.n++ % 2 === 0; this.pic.emissiveIntensity = 1 / Math.max(0.1, this.g.app.scene.exposure); this.pic.update(); this.write(m.label, t % 1.2 < 0.8);
  }
}
