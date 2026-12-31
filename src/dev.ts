// Development page: looks at the level and at a running game from fixed points. Not part of the game build.
import * as pc from 'playcanvas';
import { hasFile, loadPack, unzip } from './core/data';
import { decodeBake, flatBake } from './level/bakefile';
import { Gfx } from './render/gfx';
import { LevelView } from './render/level-view';
import { Library } from './render/surfaces';
import { View } from './render/view';
import type { ChapterId } from './level/types';
import { Quat, sub, v3 } from './core/math';
import { loadLevel, newWorld } from './sim/create';
import { Pilot } from './sim/pilot';
import { noInput } from './sim/world';

(async () => {
  const q = new URLSearchParams(location.search);
  const c = document.getElementById('c') as HTMLCanvasElement;
  const g = new Gfx(c); await g.init({ api: (q.get('api') as any) ?? 'auto' });
  const id = (q.get('chapter') ?? 'arrivals') as ChapterId; await loadPack('base'); await loadPack('level-' + id);
  const data = loadLevel(id), L = data.level, light = id + '.light.gz';
  let bake = hasFile(light) ? decodeBake(await unzip(light)) : null;
  if (bake && bake.hash !== L.b.hash()) { console.warn('light data is stale'); if (bake.probes.length !== data.nav.p.length * 27 || bake.cubes.length !== L.zones.length * 6 * 64 * 64 * 3) bake = null; }
  const lib = new Library(g.device, q.has('half')), lv = new LevelView(g, lib, L, bake ?? flatBake(L.b.hash(), L.b.atlasW, L.b.atlasH, data.nav.p.length, L.zones.length), data.nav), step = async (t: number, m: string) => { console.log(t.toFixed(2), m); };
  await lv.build(step);
  const W = window as any;
  if (q.has('game')) {
    const v = new View(g, lib); await v.build(step); v.enter(lv, id);
    let w = newWorld(data, +(q.get('diff') ?? 1), 7); v.start(w); let pilot = new Pilot(w, true), third = false, run = true;
    const DT = 1 / 120;
    W.w = w; W.v = v; W.noInput = noInput; W.v3 = v3; W.Quat = Quat; W.sub = sub;
    /** lets the pilot fly for s seconds, or until cond() is true */
    W.sim = (s: number, cond?: () => boolean) => { let n = 0; for (; n < s * 120; n++) { const i = pilot.steer(DT); w.step(DT, i); for (const e of w.ev) v.handle(e, false); w.ev.length = 0; if (n % 2 === 0) { v.fx.step(DT * 2); } if (cond?.()) break; } return n / 120; };
    W.idle = (s: number, input: any = {}) => { const i = Object.assign(noInput(), input); for (let n = 0; n < s * 120; n++) { w.step(DT, i); for (const e of w.ev) v.handle(e, false); w.ev.length = 0; } };
    W.third = (b: boolean) => { third = b; };
    W.put = (x: number, y: number, z: number, tx: number, ty: number, tz: number) => { w.player.p.set(x, y, z); w.player.q.copy(Quat.look(v3(tx - x, ty - y, tz - z).norm())); w.player.v.set(0, 0, 0); w.player.push.set(0, 0, 0); };
    W.hold = (b: boolean) => { run = b; };
    g.app.on('update', (dt: number) => { if (run) v.frame(Math.min(dt, 1 / 60), 0, { third, fov: 95, sway: true, shake: false }); });
  }
  W.view = (x: number, y: number, z: number, tx: number, ty: number, tz: number, ex = 1, fov = 80) => {
    g.rig.setPosition(x, y, z); g.rig.lookAt(tx, ty, tz); g.app.scene.exposure = ex; g.cam.camera!.fov = fov;
  };
  W.g = g; W.lv = lv; W.pc = pc; W.ready = true;
})().catch((e) => { console.error('FAIL ' + (e.stack ?? e)); });
