import { Quat, V3 } from '../core/math';
import type { Dash } from '../render/dash';
import type { Governor } from '../render/governor';
import type { Ev } from '../sim/events';
import { Kite } from '../sim/kite';
import type { World } from '../sim/world';
import { voiceOf } from './chapters';
import { $, h } from './el';
import { line as lineOf } from '../story';
import { drawFace, feeling, type Mood } from './faces';
import type { Tag } from './menus';
import { guessMouth } from './mouth';
import type { Settings } from './settings';
import { SHAPE, css, type TintName } from './tints';

export { $ } from './el';
/** A line that is being spoken right now. */
export interface Spoken { id: string; who: string; text: string; place?: string; secs: number; /** shown instead of the speaker's name */ name?: string }

/** Everything flat on top of the picture: goal, subtitles with portrait, key list, frame time. */
export class Hud {
  private dmg = { l: 0, r: 0, t: 0, b: 0 }; private goalT = 0; private bars: number[] = []; private g: CanvasRenderingContext2D; private noteT = 0; private fpsT = 0; private foundT = 0; private caps: { e: HTMLElement; t: number; text: string }[] = [];
  private face = h('canvas', { width: 256, height: 256 }) as HTMLCanvasElement; private fg = this.face.getContext('2d')!; private now: Spoken | null = null; private t = 0; private clock = 0; private faceT = 0; private lastMouth = -1; private feel: Mood = 'ok';
  /** 0 to 1 from the voice data, null when there is none for this line */ mouth: (id: string, t: number) => number | null = () => null;
  /** The computer lives somewhere else in the last chapter. */ coffee = false;
  s: Settings | null = null; private screen = false;
  constructor(private dash: Dash) {
    $('dash').append(dash.c); this.g = $<HTMLCanvasElement>('graph').getContext('2d')!; $('say').replaceChildren(this.face, h('div', {}, h('b', { id: 'who' }), h('span', { id: 'line' }))); this.fg.scale(1.28, 1.28);
  }

  reset() { this.end(); $('goal').textContent = ''; this.dmg = { l: 0, r: 0, t: 0, b: 0 }; for (const c of this.caps) c.e.remove(); this.caps = []; $('found').className = ''; this.foundT = 0; $('note').classList.remove('on'); this.noteT = 0; }
  /** Fills in key names: {lamp} becomes the key or button the player has chosen for the lamp. */
  keyName: (fn: string) => string = (fn) => fn;
  fill(line: string) { return line.replace(/\{(\w+)\}/g, (_, f) => this.keyName(f)); }
  goal(s: string) { $('goal').textContent = this.fill(s); $('goalbox').hidden = !s; $('goal').classList.add('new'); this.goalT = 3; }
  /** colors cannot be told apart in the newsreel, so their shapes are shown */ gray = false;
  /** the race against the best flight, null for none */ race(s: string | null) { const e = $('race'); if (e.hidden !== (s === null)) e.hidden = s === null; if (s !== null && e.textContent !== s) e.textContent = s; }
  note(s: string, secs = 2.2) { if (!s) return; $('note').textContent = s; $('note').classList.add('on'); this.noteT = secs; }

  /* ------------------------------------------------ subtitles */
  line(l: Spoken) {
    this.now = l; this.t = 0; this.lastMouth = -1; const v = voiceOf(l.who), e = $('say'), faces = (this.s?.faces ?? true) && (l.who === 'fink' || !l.id.startsWith('guest.')); // the guests have voices, not portraits
    this.feel = l.who === 'biscuit' ? feeling(lineOf(l.id)?.mood) : 'ok'; if (this.dash && l.who === 'biscuit') { this.dash.talk = l.secs; this.dash.said = this.feel; this.dash.saidT = l.secs + 1.5; }
    if (this.s && !this.s.subs) { e.className = ''; return; } $('who').textContent = l.name ?? v.name; $('line').textContent = l.text; e.style.setProperty('--who', v.color); e.className = 'on' + (faces ? '' : ' plain'); this.face.hidden = !faces; if (faces) this.paint(0);
  }
  end() { this.now = null; $('say').className = this.face.hidden ? 'plain' : ''; }
  private paint(m: number) { drawFace(this.fg, this.now!.who === 'biscuit' && this.coffee ? 'coffee' : this.now!.who, { mouth: m, t: this.clock, mood: this.feel }); }
  /** Call once per frame, also during sequences and on the bill. */
  speak(dt: number) {
    this.clock += dt; const l = this.now; if (!l) return; this.t += dt; const m = this.mouth(l.id, this.t) ?? guessMouth(l.text, this.t, l.secs); if (l.who === 'biscuit' && this.dash) (this.dash as any).mouth = m;
    this.faceT -= dt; if (this.face.hidden || this.faceT > 0) return; this.faceT = 1 / 30; this.lastMouth = this.lastMouth < 0 ? m : this.lastMouth + (m - this.lastMouth) * 0.6; this.paint(this.lastMouth);
  }

  /* ------------------------------------------------ hits, sounds, finds */
  hurt(d: V3, q: Quat, dmg: number) { const l = q.unrot(d), k = Math.min(1, 0.3 + dmg / 25); if (l.x < -0.3) this.dmg.l = Math.max(this.dmg.l, k); if (l.x > 0.3) this.dmg.r = Math.max(this.dmg.r, k); if (l.y > 0.4 || Math.abs(l.x) < 0.3) this.dmg.t = Math.max(this.dmg.t, k); if (l.y < -0.4 || l.z > 0.6) this.dmg.b = Math.max(this.dmg.b, k); }
  tag(t: Tag, n: number) { const e = $('found'); e.replaceChildren(h('div.slip', {}, h('p.no', {}, `Luggage tag, ${n} of 63`), h('h3', {}, t.name), h('p', {}, `Room ${t.room}`), h('p', {}, t.line))); e.className = 'on'; this.foundT = 6.5; }
  /** An activity of the house was tried for the first time: what the guest file says about it. */
  attended(name: string, note: string, n: number, of: number) { const e = $('found'); e.replaceChildren(h('div.slip', {}, h('p.no', {}, `Activities, ${n} of ${of}`), h('h3', {}, name), h('p', {}, note))); e.className = 'on'; this.foundT = 6.5; }
  /** Written sounds for people who can't hear them, with the direction seen from the ship. */
  hear(e: Ev, w: World) {
    if (e.t === 'star' && e.how === 'seen') this.note(`Employee of the month: ${e.name}`, 3.5);
    if (!this.s?.captions) return; const at = (e as any).p as V3 | undefined, me = w.player, far = at ? at.dist(me.p) : 0; let text = '';
    if (e.t === 'warn') text = ({ head: 'Loud charging', lifeguard: 'Whistle', bellhop: 'Bell', keeper: 'Vacuum cleaner', manager: 'Low hum' } as Record<string, string>)[e.kind] ?? 'Charging'; else if (e.t === 'door' && e.open && far < 45) text = 'Door opens'; else if (e.t === 'spawn' && far < 90) text = 'Machine starts up'; else if (e.t === 'boom' && e.kind === 'machine') text = 'Machine explodes'; else if (e.t === 'solved') text = 'Chime'; else if (e.t === 'bell') text = 'Reception bell'; else if (e.t === 'break' && far < 40 && e.size > 0.6) text = 'Something breaks'; else if (e.t === 'dead') text = 'Your ship explodes';
    if (!text) return; if (at && far > 3) { const l = me.q.unrot(at.clone().sub(me.p)).mul(1 / far); text += Math.abs(l.y) > 0.75 ? (l.y > 0 ? ', above' : ', below') : l.z > 0.55 ? ', behind you' : l.x < -0.45 ? ', left' : l.x > 0.45 ? ', right' : ', ahead'; }
    const old = this.caps.find((c) => c.text === text); if (old) { old.t = 1.8; return; } if (this.caps.length > 3) this.caps.shift()!.e.remove(); const el = h('span', {}, text); $('caps').append(el); this.caps.push({ e: el, t: 1.8, text });
  }

  /** Shapes on things that are told apart by color. `see` turns a place into picture coordinates, null when it is behind the camera. */
  signs(w: World, see: (p: V3) => { x: number; y: number } | null) {
    const box = $('signs'), list: { p: V3; tint: TintName }[] = []; if (this.s?.shapes || this.gray) { for (const m of w.mirrors) list.push({ p: m.c, tint: m.tint }); for (const t of w.things) if (t.visible !== false && t.data?.tint in SHAPE) list.push({ p: t.p, tint: t.data.tint }); }
    const near = list.filter((x) => x.p.dist(w.player.p) < 70 && w.bvh.clear(w.player.p, x.p)); while (box.children.length > near.length) box.lastElementChild!.remove(); while (box.children.length < near.length) box.append(h('i'));
    near.forEach((x, i) => { const e = box.children[i] as HTMLElement, at = see(x.p); e.hidden = !at; if (at) { e.className = SHAPE[x.tint]; e.style.setProperty('--c', css(x.tint)); e.style.transform = `translate(${at.x}px,${at.y}px)`; } });
  }

  private told = ''; private pull: HTMLElement | null = null;
  /** What one key does right now: tow line in reach, tow line under load, or whatever the player steers instead of the ship. */
  private prompt(w: World) {
    const t = (w as any).tow as { near?: unknown; hooked?: boolean; lock?: boolean; strain?: number } | null | undefined, d = w.drone, kite = d instanceof Kite ? d : null, label = d?.label;
    if (kite !== this.kite) { this.kite = kite; this.fuel = kite?.fuel ?? 1; }
    const key = !w.player.alive ? '' : kite ? (kite.free ? 'kite:pipe' : 'kite') : label ? 'drone:' + label : t?.hooked ? (t.lock ? 'tow' : 'tow:go') : t?.near ? 'tow:hook' : '', now = key && key + this.keyName('tow') + this.keyName('fire');
    if (now !== this.told) {
      this.told = now; const e = $('prompt'), line = (f: string, s: string) => h('span', {}, h('kbd', {}, this.keyName(f)), s); e.className = now ? 'on' : ''; this.pull = kite || t?.hooked ? h('i') : null;
      if (now) e.replaceChildren(...[this.pull, key === 'tow:hook' ? line('tow', 'Tow line') : key === 'tow:go' ? line('tow', 'Let go') : key === 'kite' ? line('fire', 'Blow it up') : key === 'kite:pipe' ? line('tow', 'Let go of it') : key.startsWith('drone') ? h('span', {}, this.fill(label!)) : null].filter((x): x is HTMLElement => !!x));
    }
    if (!this.pull) return; const v = Math.max(0, Math.min(1, kite ? kite.fuel / this.fuel : t?.strain ?? 0)), bad = kite ? 1 - v : v; this.pull.style.setProperty('--v', v.toFixed(2)); this.pull.className = bad > 0.85 ? 'hot' : bad > 0.6 ? 'mid' : '';
  }
  /** the Kite in flight and the fuel it started with */ private kite: Kite | null = null; private fuel = 1;

  frame(dt: number, w: World, third: boolean, help: boolean, screen = false) {
    this.prompt(w);
    if (this.goalT > 0 && (this.goalT -= dt) <= 0) $('goal').classList.remove('new'); if (this.noteT > 0 && (this.noteT -= dt) <= 0) $('note').classList.remove('on'); if (this.foundT > 0 && (this.foundT -= dt) <= 0) $('found').className = '';
    this.speak(dt); for (const c of this.caps) c.t -= dt; while (this.caps.length && this.caps[0].t <= 0) this.caps.shift()!.e.remove();
    for (const k of ['l', 'r', 't', 'b'] as const) { this.dmg[k] = Math.max(0, this.dmg[k] - dt * 1.7); const e = $('d' + k), v = this.dmg[k].toFixed(2); if (e.style.opacity !== v) e.style.opacity = v; }
    $('dash').hidden = !third || !w.player.alive; $('help').hidden = !help; if (screen !== this.screen) $('hud').classList.toggle('screen', (this.screen = screen)); $('dead').hidden = w.player.alive;
  }

  /** Small frame time graph. Green is inside the target, amber is above it, red is below 60 per second. */
  perf(ms: number, gov: Governor, show: boolean, res: string, api: string) {
    $('perf').hidden = !show; if (!show || ms > 250) return; this.bars.push(ms); if (this.bars.length > 120) this.bars.shift();
    this.fpsT -= ms; if (this.fpsT > 0) return; this.fpsT = 200;
    const g = this.g, H = 34; g.clearRect(0, 0, 240, H); g.fillStyle = '#ffffff30'; g.fillRect(0, H - 16.7 * 1.2, 240, 1);
    this.bars.forEach((b, i) => { const h = Math.min(H, b * 1.2); g.fillStyle = b > 17.6 ? '#ff5a3c' : b > (1000 / gov.target) * 1.2 ? '#ffc066' : '#7ff3e2'; g.fillRect(i * 2, H - h, 1.5, h); });
    $('fps').textContent = `${Math.round(gov.fps)} fps`; $('ms').textContent = `${gov.ms.toFixed(1)} ms  worst ${gov.worst.toFixed(1)}\ncpu ${gov.cpu.toFixed(1)}  gpu ${gov.gpu > 0 ? gov.gpu.toFixed(1) : '?'} ms\n${res}  ${api}`;
  }
}
