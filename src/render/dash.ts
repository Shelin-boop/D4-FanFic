import { Keeper } from '../sim/keeper';
import type { World } from '../sim/world';
import { drawFace, wafer, type Mood } from '../ui/faces';

/** What the player has to press, in the words of the device in use. Filled in by the menus. */
export interface DashKeys { gun1: string; gun2: string; fire2: string; kite: string; tow: string; flare: string }
/** The three instrument screens. One canvas: a texture inside the cockpit, a page element in the outside view. */
export class Dash {
  c: HTMLCanvasElement; g: CanvasRenderingContext2D; w = 2048; h = 400; private key = ''; talk = 0; /** 0 to 1 while Biscuit speaks */ mouth = 0; mood: Mood = 'ok'; /** face of the line that is being said, and how long it stays */ said: Mood = 'ok'; saidT = 0; /** false after Biscuit has left the ship */ aboard = true; /** he calls from a coffee machine */ coffee = false;
  keys: DashKeys = { gun1: '1', gun2: '2', fire2: 'Right mouse', kite: 'G', tow: 'T', flare: 'F' };
  /** spare parts that have just come in, and until when to show that */ gain = 0; gainT = 0;
  constructor() { this.c = document.createElement('canvas'); this.c.width = this.w; this.c.height = this.h; this.g = this.c.getContext('2d')!; }

  /** What works best against the machine in the crosshair right now, and why. */
  private advice(w: World): { gun: string; why: string } | null {
    const p = w.player, e = p.lock; if (!e || e.hp <= 0 || e.kind === 'manager') return null; if (e.star?.remedy) return e.star.remedy; const d = e.p.dist(p.p);
    if (e instanceof Keeper && (e.suck > 0 || e.warnT > 0)) return p.hounds > 0 ? { gun: 'hound', why: 'fills the bag' } : { gun: 'cutter', why: 'fills the bag' };
    if (e.warnT > 0 && p.hounds > 0) return { gun: 'hound', why: 'stops an attack' };
    if (e.cases.some((c) => c.hp > 0) && e.open < 0.3) return { gun: 'cutter', why: 'cuts luggage open' };
    if (e.kind === 'lifeguard' && d > 30 && p.kites > 0) return { gun: 'kite', why: 'arrives unseen' };
    if (e.lit > 0) return { gun: 'hound', why: 'follows the mark' };
    return null;
  }

  /** Returns true when something changed and the texture needs an update. */
  draw(w: World, t: number): boolean {
    const p = w.player as World['player'] & { kites?: number }, x = w as any, mouth = this.talk > 0 ? Math.round(this.mouth * 6) / 6 : 0, blink = t % 4.1 < 0.12, spin = Math.floor(t * 6), ship: string = x.ship ?? 'tern', max = Math.max(50, p.max ?? 100);
    const kite = x.kite as { fuel: number } | null | undefined, tow = x.tow as { hooked?: boolean; near?: boolean; strain?: number } | null | undefined, seen: number = typeof x.seen === 'number' ? x.seen : 0, guard: string | null = (w.enemies.find((e) => e.hp > 0 && (e as any).ward) as any)?.ward ?? null;
    const blips = w.enemies.filter((e) => e.hp > 0 && (e.sees || e.p.dist(p.p) < 45)).slice(0, 16), tight = tow?.hooked ? Math.round((tow.strain ?? 0) * 20) : -1;
    const best = ship === 'darter' ? null : this.advice(w), tip = (n: string, other: string) => (best?.gun === n ? best.why : other);
    const key = [best?.why, Math.ceil(p.shield), p.energy | 0, p.boost | 0, p.ammo, Math.ceil(p.corks), Math.floor(p.shake * 24), p.hounds, p.kites, p.flares, Math.round(p.flareT * 10), p.gun, mouth, blink, this.mood, p.lock ? 1 : 0, blips.length || p.v.len2() > 1 ? spin : 0, x.campaign?.parts ?? 0, this.gainT > t ? 1 : 0, this.talk > 0, this.aboard, this.coffee, ship, guard, kite ? Math.round(kite.fuel * 30) : -1, tight, !!tow?.near, Math.round(seen * 24), ...Object.values(this.keys)].join();
    if (key === this.key) return false; this.key = key;
    const g = this.g, W = this.w, H = this.h; g.clearRect(0, 0, W, H);
    const F = '"Barlow","Bahnschrift","DIN Alternate","Roboto Condensed","Arial Narrow",sans-serif', teal = '#7ff3e2', dim = '#3d8a82', hot = '#ff7a3a', amber = '#ffc066';
    const panel = (x0: number, w2: number) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#06211f'); gr.addColorStop(1, '#020c0c'); g.fillStyle = gr; g.beginPath(); g.roundRect(x0 + 6, 6, w2 - 12, H - 12, 26); g.fill(); g.strokeStyle = '#0f4a46'; g.lineWidth = 3; g.stroke(); };
    const text = (s: string, x0: number, y: number, size: number, col: string, al: CanvasTextAlign = 'left', wt = 600, room = 9999) => { g.font = `${wt} ${size}px ${F}`; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillText(s, x0, y, room); };
    const bar = (x0: number, y: number, w2: number, h2: number, v: number, col: string, n: number) => { const s = w2 / n; for (let i = 0; i < n; i++) { g.fillStyle = i < Math.ceil(v * n) ? col : '#0b3532'; g.fillRect(x0 + i * s, y, s - 5, h2); } };
    // left: ship
    panel(0, 660); const low = p.shield < max * 0.3, sc = low ? hot : teal;
    text('SHIELD', 44, 66, 34, dim); { const n = x.campaign?.parts ?? 0, on = this.gainT > t; if (n || on) text(on ? `+${this.gain}  PARTS ${n}` : `PARTS ${n}`, 616, 62, 34, on ? amber : dim, 'right'); } text(String(Math.ceil(p.shield)), 40, 178, 128, sc); bar(270, 96, 346, 74, Math.min(1, p.shield / max), sc, 14); if (p.shield > max) bar(270, 78, 346 * Math.min(1, (p.shield / max - 1) * 2), 12, 1, '#fff1c8', 8);
    text('ENERGY', 44, 256, 34, dim); bar(210, 228, 406, 34, p.energy / 100, amber, 20); text('BOOST', 44, 334, 34, dim); bar(210, 306, 406, 34, p.boost / 100, '#6fb7ff', 20);
    // centre: tactical ball and Biscuit
    panel(660, 728); const cx = 860, cy = 200, R = 160; g.strokeStyle = '#14544f'; g.lineWidth = 3; for (const r of [1, 0.66, 0.33]) { g.beginPath(); g.arc(cx, cy, R * r, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
    g.fillStyle = teal; g.beginPath(); g.moveTo(cx, cy - 15); g.lineTo(cx + 11, cy + 12); g.lineTo(cx - 11, cy + 12); g.fill();
    for (const e of blips) { const l = p.q.unrot(e.p.clone().sub(p.p)), d = Math.min(1, l.len() / 70), a = Math.atan2(l.x, -l.z), bx = cx + Math.sin(a) * R * d, by = cy - Math.cos(a) * R * d, big = e.def.r > 2.2; g.fillStyle = e.sees ? hot : amber; g.beginPath(); g.arc(bx, by, big ? 16 : 9, 0, 7); g.fill(); g.fillRect(bx - 2, Math.min(by, by - l.y * 1.2), 4, Math.abs(l.y * 1.2)); }
    if (this.aboard) { wafer(g, 1215, 176, 112, { mouth, t, mood: this.mood }); text(this.talk > 0 ? 'BISCUIT: ON AIR' : 'BISCUIT', 1215, 350, 32, this.talk > 0 ? teal : dim, 'center'); }
    else if (this.coffee) { g.save(); g.translate(1115, 66); g.scale(1.06, 1.06); drawFace(g, 'coffee', { mouth, t, mood: this.mood }); g.restore(); text(this.talk > 0 ? 'BISCUIT: ON AIR' : 'BISCUIT, BY RADIO', 1215, 350, 32, this.talk > 0 ? teal : dim, 'center'); }
    else { g.strokeStyle = '#1b4541'; g.lineWidth = 6; g.setLineDash([16, 14]); g.beginPath(); g.arc(1215, 176, 104, 0, 7); g.stroke(); g.setLineDash([]); text('NO SIGNAL', 1215, 350, 32, '#2b6f69', 'center'); } // the empty place stays empty
    // right: weapons, or what matters more right now
    panel(1388, 660); const gauss = p.gun === 'gauss', magnum = p.gun === 'magnum', row = (y: number, hh: number, on: boolean, k: string, name: string, val: string, note: string, blocked = false) => { const mid = y + hh / 2; if (on) { g.fillStyle = '#0d4a45'; g.beginPath(); g.roundRect(1416, y, 604, hh, 14); g.fill(); /* pressure in the bottle */ if (name === 'MAGNUM' && p.shake > 0.02) { g.fillStyle = p.shake >= 1 ? '#a8720f' : '#1d857a'; g.beginPath(); g.roundRect(1416, y, 604 * p.shake, hh, 14); g.fill(); } } const c = blocked ? '#8a5a4a' : on ? '#eafffb' : '#5fb3aa'; const low = hh < 70; text(name, 1440, mid + (note ? (low ? 2 : 0) : 15), note && low ? 38 : 46, c); const hint = !blocked && !!note && note === best?.why; if (note) text(note, 1440, mid + (low ? 25 : 34), low ? 25 : 29, blocked ? hot : hint ? amber : on ? '#8fd8cf' : dim, 'left', hint ? 600 : 400); if (hint) { g.fillStyle = amber; g.beginPath(); g.moveTo(1404, mid - 16); g.lineTo(1426, mid); g.lineTo(1404, mid + 16); g.fill(); } text(val, 1996, mid + 20, 62, note === 'none left' ? hot : c, 'right'); if (k.length < 14) text(k, 1832, mid + (note ? 1 : 15), 32, dim, 'right', 400, 180); if (blocked) { g.strokeStyle = '#8a5a4a'; g.lineWidth = 4; g.beginPath(); g.moveTo(1436, mid - 8); g.lineTo(1440 + 210, mid - 8); g.stroke(); } };
    const K = this.keys, prot = (n: string) => guard === n, left = (n: number, note: string) => (n < 1 ? 'none left' : note), cut = Math.round(p.energy) + '%';
    if (ship === 'darter') { row(22, 88, true, '', 'CUTTER', cut, 'weak, for emergencies'); row(116, 88, false, K.flare, 'FLARE', String(Math.floor(p.flares)), p.flares < 3 ? `next one ${Math.round(p.flareT * 100)}%` : 'ready'); text('NOTICED', 1440, 250, 34, dim); bar(1440, 266, 556, 50, seen, seen > 0.66 ? hot : seen > 0.33 ? amber : teal, 24); text(seen > 0.95 ? 'They have found you' : seen > 0.66 ? 'They are looking for you' : seen > 0.33 ? 'Something heard you' : 'Nobody knows you are here', 1440, 362, 34, seen > 0.66 ? hot : '#8fd8cf', 'left', 400); }
    else if (kite) { text('KITE', 1440, 92, 60, '#eafffb'); text('steer it, fire makes it burst', 1440, 134, 30, '#8fd8cf', 'left', 400); text('FUEL', 1440, 214, 34, dim); bar(1440, 236, 556, 74, kite.fuel, kite.fuel < 0.25 ? hot : amber, 24); }
    else {
      const extra = (p.kites ?? 0) > 0, hooked = !!tow?.hooked, n = 4 + (extra ? 1 : 0) + (hooked ? 1 : 0), hh = (H - 40) / n - 8; let y = 24; const next = () => { const v = y; y += hh + 8; return v; }, small = n > 4;
      row(next(), hh, !gauss && !magnum, K.gun1, 'CUTTER', cut, prot('cutter') ? 'has no effect right now' : tip('cutter', small ? '' : 'energy, recharges'), prot('cutter')); if (magnum) row(next(), hh, true, K.gun2, 'MAGNUM', String(Math.ceil(p.corks)), left(p.corks, small ? '' : 'hold, then let go')); else row(next(), hh, gauss, K.gun2, 'GAUSS GUN', String(p.ammo), prot('gauss') && p.ammo ? 'has no effect right now' : left(p.ammo, tip('gauss', small ? '' : gauss && x.arms?.magnum?.here ? 'press again: Magnum' : 'heavy slugs')), prot('gauss') && p.ammo > 0);
      const hy = next(); row(hy, hh, false, K.fire2, 'HOUND', String(p.hounds), prot('hound') && p.hounds ? 'has no effect right now' : left(p.hounds, tip('hound', small ? '' : p.lock ? 'target locked' : 'homing missile')), prot('hound') && p.hounds > 0); if (p.lock && p.hounds > 0) { g.strokeStyle = hot; g.lineWidth = 5; g.beginPath(); g.roundRect(1416, hy, 604, hh, 14); g.stroke(); }
      row(next(), hh, false, K.flare, 'FLARE', '', tip('flare', small ? '' : 'blinds and marks')); if (extra) row(next(), hh, false, K.kite, 'KITE', String(p.kites), tip('kite', '')); if (hooked) { const ty = next(), s = tow!.strain ?? 0; text('TOW LINE', 1440, ty + hh / 2 + 14, 40, '#eafffb'); bar(1660, ty + hh / 2 - 14, 336, 32, s, s > 0.8 ? hot : s > 0.55 ? amber : teal, 16); }
    }
    return true;
  }
}
