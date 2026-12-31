import { Quat, V3 } from '../core/math';
import type { Speaker } from '../sim/events';
import type { World } from '../sim/world';
import type { Governor } from '../render/governor';
import type { Dash } from '../render/dash';

const NAMES: Record<Speaker, string> = { biscuit: 'Biscuit', concierge: 'Concierge', juno: 'Juno' };
export const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

/** Everything flat on top of the picture: goal, speech, key list, frame time. */
export class Hud {
  private q: { who: Speaker; text: string; at: number; stage: number }[] = []; private left = 0; private now = 0; private dmg = { l: 0, r: 0, t: 0, b: 0 }; private goalT = 0; private bars: number[] = []; private g: CanvasRenderingContext2D; private noteT = 0; private fpsT = 0;
  onLine: (who: Speaker, text: string, secs: number) => void = () => {};
  constructor(dash: Dash) { $('dash').append(dash.c); this.g = $<HTMLCanvasElement>('graph').getContext('2d')!; }

  reset() { this.q.length = 0; this.left = 0; $('say').className = ''; this.now = 0; $('goal').textContent = ''; this.dmg = { l: 0, r: 0, t: 0, b: 0 }; }
  goal(s: string) { $('goal').textContent = s; $('goal').classList.add('new'); this.goalT = 3; }
  note(s: string) { $('note').textContent = s; $('note').classList.add('on'); this.noteT = 2.2; }
  say(who: Speaker, text: string, stage: number) {
    this.q.push({ who, text, at: this.now, stage });
    // when a lot happens at once, old small talk is dropped instead of running late
    while (this.q.length > 5) this.q.shift();
  }
  hurt(d: V3, q: Quat, dmg: number) { const l = q.unrot(d), k = Math.min(1, 0.3 + dmg / 25); if (l.x < -0.3) this.dmg.l = Math.max(this.dmg.l, k); if (l.x > 0.3) this.dmg.r = Math.max(this.dmg.r, k); if (l.y > 0.4 || Math.abs(l.x) < 0.3) this.dmg.t = Math.max(this.dmg.t, k); if (l.y < -0.4 || l.z > 0.6) this.dmg.b = Math.max(this.dmg.b, k); }

  frame(dt: number, w: World, third: boolean, help: boolean) {
    this.now += dt; if (this.goalT > 0 && (this.goalT -= dt) <= 0) $('goal').classList.remove('new'); if (this.noteT > 0 && (this.noteT -= dt) <= 0) $('note').classList.remove('on');
    if (this.left > 0) { this.left -= dt; if (this.left <= 0) $('say').className = ''; } else if (this.q.length) {
      let n = this.q.shift()!; const st = w.script.stage; while (((this.now - n.at > 4 && n.stage < st) || this.now - n.at > 16) && this.q.length) n = this.q.shift()!;
      if (n.stage < st && this.now - n.at > 9) return; // the moment has passed
      this.left = Math.max(2.4, 1 + n.text.length * 0.052); $('who').textContent = NAMES[n.who]; $('line').textContent = n.text; $('say').className = 'on ' + n.who; this.onLine(n.who, n.text, this.left);
    }
    for (const k of ['l', 'r', 't', 'b'] as const) { this.dmg[k] = Math.max(0, this.dmg[k] - dt * 1.7); const e = $('d' + k), v = this.dmg[k].toFixed(2); if (e.style.opacity !== v) e.style.opacity = v; }
    $('dash').hidden = !third || !w.player.alive; $('help').hidden = !help; $('dead').hidden = w.player.alive;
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

export const KEYLIST: [string, string][] = [['Mouse', 'Look'], ['W A S D', 'Fly'], ['Space / C', 'Up / down'], ['Q / E', 'Roll'], ['Shift', 'Boost'], ['Left mouse', 'Fire'], ['Right mouse', 'Hound missile'], ['1 / 2 / wheel', 'Cutter / Gauss gun'], ['V', 'Cockpit / outside view'], ['L', 'Lamp'], ['F', 'Flare'], ['B', 'Show me the way'], ['H', 'Hide this list'], ['Esc', 'Pause']];
