import * as pc from 'playcanvas';
import { Quat } from '../core/math';
import type { ScreenDef } from '../level/types';
import { LIT } from './daylight';
import type { Gfx } from './gfx';
import type { LevelView } from './level-view';
import type { World } from '../sim/world';

// Walls of small flaps with letters, like in an old station. The level says where they are, the script what they show.
const SET = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:-\'&/()!?+*#$%="<>@;_', CW = 96, CH = 160, AC = 8, AR = 8, SPEED = 22, MOST = 9, LIGHT = 0.6;

function atlas(dev: pc.GraphicsDevice) {
  const c = document.createElement('canvas'); c.width = CW * AC; c.height = CH * AR; const g = c.getContext('2d')!; g.fillStyle = '#15120f'; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  for (let i = 0; i < AC * AR; i++) {
    const x = (i % AC) * CW, y = Math.floor(i / AC) * CH, l = g.createLinearGradient(0, y, 0, y + CH); l.addColorStop(0, '#2b2621'); l.addColorStop(0.49, '#1c1815'); l.addColorStop(0.5, '#0a0807'); l.addColorStop(0.53, '#26211c'); l.addColorStop(1, '#1a1613');
    g.fillStyle = l; g.beginPath(); g.roundRect(x + 5, y + 6, CW - 10, CH - 12, 7); g.fill(); g.fillStyle = '#f3e6c8'; g.font = `600 ${CH * 0.72}px "Barlow Condensed", "Oswald", "Arial Narrow", "Helvetica Neue", Arial, sans-serif`; if (SET[i]) g.fillText(SET[i], x + CW / 2, y + CH * 0.755, CW - 22);
    g.fillStyle = '#060505'; g.fillRect(x, y + CH / 2 - 1.5, CW, 3);
  }
  const t = new pc.Texture(dev, { name: 'flaps', width: c.width, height: c.height, format: pc.PIXELFORMAT_SRGBA8, mipmaps: true, anisotropy: 8, minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR, addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE }); t.setSource(c); return t;
}

class Wall {
  private cur: Uint8Array; private to: Uint8Array; private left: Uint8Array; private wait: Float32Array; private f: Float32Array; private pos: Float32Array; private uv: Float32Array; private nrm: Float32Array;
  private mesh: pc.Mesh; mi: pc.MeshInstance; private rev = -1; private busy = true; private n: number; private sh = new Float32Array(27);
  constructor(dev: pc.GraphicsDevice, public d: ScreenDef, mat: pc.StandardMaterial, root: pc.Entity) {
    const n = (this.n = d.cols * d.rows), V = n * 12; this.cur = new Uint8Array(n); this.to = new Uint8Array(n); this.left = new Uint8Array(n); this.wait = new Float32Array(n); this.f = new Float32Array(n);
    this.pos = new Float32Array(V * 3); this.uv = new Float32Array(V * 2); this.nrm = new Float32Array(V * 3); for (let i = 2; i < V * 3; i += 3) this.nrm[i] = 1;
    const idx = new Uint16Array(n * 18), T = [0, 1, 2, 0, 2, 3]; for (let q = 0; q < n * 3; q++) for (let k = 0; k < 6; k++) idx[q * 6 + k] = q * 4 + T[k];
    this.mesh = new pc.Mesh(dev); this.mesh.clear(true, false); this.mesh.setIndices(idx); for (let i = 0; i < n; i++) this.cell(i); this.push();
    this.mi = new pc.MeshInstance(this.mesh, mat); this.mi.castShadow = false; const e = new pc.Entity('screen-' + d.id); e.addComponent('render', { meshInstances: [this.mi], castShadows: false, layers: [pc.LAYERID_WORLD] }); this.mi.mask = LIT; this.mi.setParameter('ambientSH[0]', this.sh);
    e.setLocalPosition(d.p.x, d.p.y, d.p.z); const q = d.q.clone().mul(Quat.axis(0, 1, 0, Math.PI)); e.setLocalRotation(q.x, q.y, q.z, q.w); // q looks out of the wall, the letters are on the +z side root.addChild(e);
  }
  private push() { const m = this.mesh; m.setPositions(this.pos); m.setNormals(this.nrm); m.setUvs(0, this.uv); m.update(pc.PRIMITIVE_TRIANGLES, true); }
  /** half a letter: from y0 to y1 of the cell (0 bottom, 1 top), texture rows the same, tilted outward by z */
  private quad(o: number, i: number, ch: number, y0: number, y1: number, z0: number, z1: number, t0: number, t1: number) {
    const { cols, rows, w, h } = this.d, c = i % cols, r = Math.floor(i / cols), W = w / cols, H = h / rows, x0 = -w / 2 + c * W, yb = h / 2 - (r + 1) * H, P = this.pos, U = this.uv, u = (ch % AC) / AC, v = Math.floor(ch / AC) / AR;
    const put = (k: number, x: number, y: number, z: number, s: number, t: number) => { P[k * 3] = x; P[k * 3 + 1] = y; P[k * 3 + 2] = z; U[k * 2] = u + (0.02 + s * 0.96) / AC; U[k * 2 + 1] = 1 - (v + (1 - t) / AR); };
    put(o, x0, yb + y0 * H, z0, 0, t0); put(o + 1, x0 + W, yb + y0 * H, z0, 1, t0); put(o + 2, x0 + W, yb + y1 * H, z1, 1, t1); put(o + 3, x0, yb + y1 * H, z1, 0, t1);
  }
  private cell(i: number) {
    const a = this.cur[i], f = this.f[i], o = i * 12, on = f > 0, b = on ? this.after(i) : a, H = this.d.h / this.d.rows / 2; this.quad(o, i, b, 0.5, 1, 0, 0, 0.5, 1); this.quad(o + 4, i, a, 0, 0.5, 0, 0, 0, 0.5);
    if (!on) { this.pos.fill(0, (o + 8) * 3, (o + 12) * 3); return; } const t = f * Math.PI, c = Math.cos(t), s = Math.sin(t) * H + 0.004;
    if (c > 0) this.quad(o + 8, i, a, 0.5, 0.5 + 0.5 * c, 0.004, s, 0.5, 1); else this.quad(o + 8, i, b, 0.5 + 0.5 * c, 0.5, s, 0.004, 0, 0.5);
  }
  private after(i: number) { return this.left[i] <= 1 ? this.to[i] : (this.to[i] - this.left[i] + 1 + SET.length) % SET.length; }
  frame(text: { lines: string[]; rev: number } | undefined, dt: number, near: boolean) {
    const { cols, rows } = this.d;
    if (text && text.rev !== this.rev) {
      const first = this.rev < 0; this.rev = text.rev; this.busy = true;
      for (let r = 0; r < rows; r++) { const l = (text.lines[r] ?? '').toUpperCase(); for (let c = 0; c < cols; c++) { const i = r * cols + c, k = Math.max(0, SET.indexOf(l[c] ?? ' ')); this.to[i] = k; const d = (k - this.cur[i] + SET.length) % SET.length; this.left[i] = d === 0 ? 0 : Math.min(MOST, d); this.wait[i] = first ? 0 : r * 0.07 + ((c * 7 + r * 3) % 11) * 0.012; if (first) { this.cur[i] = k; this.left[i] = 0; this.f[i] = 0; } } }
      if (first) { for (let i = 0; i < this.n; i++) this.cell(i); this.push(); }
    }
    if (!this.busy || !near) return; let any = false;
    for (let i = 0; i < this.n; i++) {
      if (!this.left[i]) continue; any = true; if ((this.wait[i] -= dt) > 0) continue; this.f[i] += dt * SPEED;
      while (this.f[i] >= 1 && this.left[i]) { this.cur[i] = this.after(i); this.left[i]--; this.f[i] -= 1; } if (!this.left[i]) this.f[i] = 0; else if (this.f[i] <= 0) this.f[i] = 0.001; this.cell(i);
    }
    this.busy = any; if (any) this.push();
  }
  light(lv: LevelView): number { const z = lv.sample(this.d.p, this.sh, 1); this.mi.setParameter('ambientSH[0]', this.sh); this.mi.setParameter('texture_envAtlas', lv.env[z]); return z; }
}

/** All flap walls of a chapter. One line to make them, one line per picture: update(time, world). */
export class Screens {
  private walls: Wall[] = []; private last = 0; private t = 0; private mats: pc.StandardMaterial[] = []; private tex: pc.Texture | null = null;
  constructor(private g: Gfx, private lv: LevelView, defs: ScreenDef[] = []) {
    if (!defs.length) return; this.tex = atlas(g.device);
    for (const d of defs) {
      const m = new pc.StandardMaterial(); m.useMetalness = true; m.metalness = 0; m.gloss = 0.45; m.diffuseMap = this.tex; m.emissiveMap = this.tex; m.emissive = new pc.Color(1, 0.9, 0.72); m.emissiveIntensity = LIGHT; (m as any).ambientSH = new Float32Array(27); m.envAtlas = lv.env[0]; m.useSkybox = false; m.useFog = false; m.update();
      this.mats.push(m); this.walls.push(new Wall(g.device, d, m, lv.root));
    }
  }
  update(time: number, w: World) {
    const dt = Math.min(0.1, Math.max(0, time - this.last)); this.last = time; if (!this.walls.length) return; this.t -= dt; const slow = this.t <= 0, e = this.g.rig.getPosition(); if (slow) this.t = 0.2;
    this.walls.forEach((k, i) => {
      const near = Math.hypot(e.x - k.d.p.x, e.y - k.d.p.y, e.z - k.d.p.z) < 90; k.mi.visible = near; k.frame(w.screens[k.d.id], dt, near); if (!slow || !near) return;
      const zone = k.light(this.lv), v = LIGHT * (0.25 + 0.75 * (this.lv.dim[zone] ?? 1)), m = this.mats[i]; if (Math.abs(v - m.emissiveIntensity) > 0.01) { m.emissiveIntensity = v; m.update(); }
    });
  }
  destroy() { this.tex?.destroy(); for (const m of this.mats) m.destroy(); }
}
