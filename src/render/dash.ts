import type { World } from '../sim/world';

/** The three instrument screens. One canvas: a texture inside the cockpit, a page element in the outside view. */
export class Dash {
  c: HTMLCanvasElement; g: CanvasRenderingContext2D; w = 2048; h = 400; private key = ''; private blink = 0; talk = 0; mood: 'ok' | 'worried' | 'happy' = 'ok';
  constructor() { this.c = document.createElement('canvas'); this.c.width = this.w; this.c.height = this.h; this.g = this.c.getContext('2d')!; }

  /** Returns true when something changed and the texture needs an update. */
  draw(w: World, t: number, wpn2 = true): boolean {
    const p = w.player, talk = this.talk > 0 ? Math.floor(t * 9) % 3 : 0, blink = (t % 4.3) < 0.13 ? 1 : 0, spin = Math.floor(t * 6);
    const blips = w.enemies.filter((e) => e.hp > 0 && (e.sees || e.p.dist(p.p) < 45)).slice(0, 16), key = [p.shield | 0, p.energy | 0, p.boost | 0, p.ammo, p.hounds, p.gun, p.lamp, talk, blink, this.mood, p.lock ? 1 : 0, blips.length || p.v.len2() > 1 ? spin : 0, this.talk > 0].join();
    if (key === this.key) return false; this.key = key; void wpn2; void this.blink;
    const g = this.g, W = this.w, H = this.h; g.clearRect(0, 0, W, H);
    const F = '"Bahnschrift","DIN Alternate","Avenir Next Condensed","Roboto Condensed","Arial Narrow",sans-serif', teal = '#7ff3e2', dim = '#2b6f69', hot = '#ff7a3a', amber = '#ffc066';
    const panel = (x: number, w2: number) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#06211f'); gr.addColorStop(1, '#020c0c'); g.fillStyle = gr; g.beginPath(); g.roundRect(x + 6, 6, w2 - 12, H - 12, 26); g.fill(); g.strokeStyle = '#0f4a46'; g.lineWidth = 3; g.stroke(); };
    const text = (s: string, x: number, y: number, size: number, col: string, al: CanvasTextAlign = 'left', wt = 600) => { g.font = `${wt} ${size}px ${F}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); };
    const bar = (x: number, y: number, w2: number, h2: number, v: number, col: string, n: number) => { const s = w2 / n; for (let i = 0; i < n; i++) { g.fillStyle = i < Math.ceil(v * n) ? col : '#0b3532'; g.fillRect(x + i * s, y, s - 5, h2); } };
    // left: ship
    panel(0, 660); const low = p.shield < 30, sc = low ? hot : teal;
    text('SHIELD', 44, 66, 34, dim); text(String(Math.ceil(p.shield)), 40, 178, 128, sc); bar(270, 96, 346, 74, Math.min(1, p.shield / 100), sc, 14); if (p.shield > 100) bar(270, 78, 346 * ((p.shield - 100) / 50), 12, 1, '#fff1c8', 8);
    text('ENERGY', 44, 256, 34, dim); bar(210, 228, 406, 34, p.energy / 100, amber, 20); text('BOOST', 44, 334, 34, dim); bar(210, 306, 406, 34, p.boost / 100, '#6fb7ff', 20);
    // centre: tactical ball and Biscuit
    panel(660, 728); const cx = 860, cy = 200, R = 160; g.strokeStyle = '#14544f'; g.lineWidth = 3; for (const r of [1, 0.66, 0.33]) { g.beginPath(); g.arc(cx, cy, R * r, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
    g.fillStyle = teal; g.beginPath(); g.moveTo(cx, cy - 15); g.lineTo(cx + 11, cy + 12); g.lineTo(cx - 11, cy + 12); g.fill();
    for (const e of blips) { const l = p.q.unrot(e.p.clone().sub(p.p)), d = Math.min(1, l.len() / 70), a = Math.atan2(l.x, -l.z), x = cx + Math.sin(a) * R * d, y = cy - Math.cos(a) * R * d; g.fillStyle = e.sees ? hot : amber; g.beginPath(); g.arc(x, y, e.kind === 'head' ? 16 : 9, 0, 7); g.fill(); g.fillStyle = g.fillStyle; g.fillRect(x - 2, y - l.y * 1.2, 4, l.y * 1.2); }
    this.face(1215, 176, 108, talk, blink); text(this.talk > 0 ? 'BISCUIT: ON AIR' : 'BISCUIT', 1215, 350, 32, this.talk > 0 ? teal : dim, 'center');
    // right: weapons
    panel(1388, 660); const G = p.gun === 'gauss', row = (y: number, on: boolean, name: string, val: string, note: string) => { if (on) { g.fillStyle = '#0d4a45'; g.beginPath(); g.roundRect(1416, y - 62, 604, 96, 14); g.fill(); } text(name, 1440, y, 50, on ? '#eafffb' : '#4b9c94'); text(val, 1996, y + 4, 66, on ? '#eafffb' : '#4b9c94', 'right'); text(note, 1440, y + 26, 22, on ? '#8fd8cf' : dim, 'left', 500); };
    row(92, !G, '1  CUTTER', Math.round(p.energy) + '%', 'energy, recharges'); row(206, G, '2  GAUSS GUN', String(p.ammo), 'heavy slugs'); row(320, false, 'R  HOUND', String(p.hounds), p.lock ? 'target locked' : 'homing missile'); if (p.lock) { g.strokeStyle = hot; g.lineWidth = 5; g.beginPath(); g.roundRect(1416, 258, 604, 96, 14); g.stroke(); }
    return true;
  }
  private face(x: number, y: number, r: number, talk: number, blink: number) {
    const g = this.g; g.save(); g.translate(x, y);
    // a round wafer biscuit with a scalloped edge
    g.fillStyle = '#d99a4e'; g.beginPath(); for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2, q = r * (1 + 0.055 * Math.cos(a * 18)); i ? g.lineTo(Math.cos(a) * q, Math.sin(a) * q) : g.moveTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill();
    g.fillStyle = '#ecb768'; g.beginPath(); g.arc(0, 0, r * 0.86, 0, 7); g.fill(); g.fillStyle = 'rgba(140,80,25,.35)'; for (let i = 0; i < 14; i++) { const a = i * 2.4, q = r * (0.55 + 0.25 * ((i * 7) % 5) / 5); g.beginPath(); g.arc(Math.cos(a) * q, Math.sin(a) * q, 4, 0, 7); g.fill(); }
    g.fillStyle = '#2b1505'; const ey = -r * 0.16; for (const s of [-1, 1]) { g.beginPath(); if (blink) g.rect(s * r * 0.34 - 16, ey - 3, 32, 6); else g.ellipse(s * r * 0.34, ey, 13, 19, 0, 0, 7); g.fill(); if (!blink) { g.fillStyle = '#fff'; g.beginPath(); g.arc(s * r * 0.34 + 4, ey - 7, 5, 0, 7); g.fill(); g.fillStyle = '#2b1505'; } }
    g.lineWidth = 8; g.lineCap = 'round'; g.strokeStyle = '#2b1505'; if (this.mood === 'worried') for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * r * 0.5, ey - 28); g.lineTo(s * r * 0.2, ey - 40); g.stroke(); }
    g.beginPath(); if (talk) { g.ellipse(0, r * 0.38, 24, talk === 1 ? 10 : 20, 0, 0, 7); g.fill(); } else if (this.mood === 'worried') { g.arc(0, r * 0.62, 28, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); } else { g.arc(0, r * 0.18, 36, 0.35, Math.PI - 0.35); g.stroke(); }
    g.restore();
  }
}
