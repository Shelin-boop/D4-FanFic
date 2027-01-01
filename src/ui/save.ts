import { ACTIVITIES } from '../sim/activities';
import { DIFFS } from '../sim/config';
import { type WishId, isWish } from '../sim/requests';
import { Campaign } from '../sim/campaign';
import { TUNES } from '../sim/tuning';
import { UPGRADES } from '../sim/upgrades';
import { RANKS, type StampId, type StampRow, type Stamps, type Total, addUp, backdate, judge, rankOf } from './stamps';
import { ride } from './bill';
import { climbed, placeOf } from './ledger';

/** The saved game. No engine imports: the tests run this file in Node. */
export const CHAPTERS = ['arrivals', 'orchard', 'laundry', 'cold', 'baths', 'switchboard', 'black', 'haul'] as const;
export type Chapter = (typeof CHAPTERS)[number];

/** What is on board at a checkpoint. */
export interface Hold { shield: number; energy: number; ammo: number; hounds: number; kites?: number; gun: string; lamp: boolean; /** place and direction of the ship at the checkpoint */ p?: number[]; q?: number[] }
export interface SavedGame {
  chapter: Chapter; check: string; /** id of the goal at that moment, in case the script does not set one */ goal?: string; diff: number; campaign: any; hold: Hold; stats: any; time: number;
  /** triangles the player has seen, as text */ seen: string; /** when it was saved */ at: string;
}
export interface Best { time: number; bill: number; hits: number; diff: number }
export interface Night { bill: number; round: number; diff: number }
export interface Said { c: Chapter; who: string; text: string; id?: string }
export interface Garage { parts: number; tuned: Record<string, number> }
/** Only what is true of a real ship. Older games get what Campaign.from gives them for their improvements. */
const garageOf = (x: any): Garage => { const c = Campaign.from(x && typeof x === 'object' ? x : null), tuned: Record<string, number> = {}; for (const t of TUNES) { const n = Math.min(t.steps.length, Math.floor(+c.tuned[t.id]) || 0); if (n > 0) tuned[t.id] = n; } return { parts: c.parts, tuned }; };
interface Profile {
  v: 1; game: SavedGame | null; /** state on entering a chapter, for playing it again later */ entry: Partial<Record<Chapter, any>>;
  open: Chapter[]; done: Chapter[]; best: Partial<Record<Chapter, Best>>; stars: Partial<Record<Chapter, number>>; tags: string[]; ended: boolean; said: Said[]; /** the highest bill of an overtime in each room */ nights: Partial<Record<Chapter, Night>>; /** the best time in the fast passage of a chapter */ rides: Partial<Record<Chapter, number>>; /** seconds in flight, all games together */ flown: number;
  /** spare parts and steps of tuning of the player's ship. Chapters played again and overtime use it and add to it */ garage: Garage;
  /** special requests that were granted and survived */ wishes: Partial<Record<Chapter, WishId[]>>;
  /** activities of the house that were tried once, see sim/activities.ts */ acts: string[];
  stamps: Partial<Record<Chapter, Stamps>>; total: Total; /** thing on the dashboard, '' for none, null for the newest one */ gift: string | null;
}
const STAMPS: StampId[] = ['time', 'ship', 'small', 'big', 'tags', 'own', 'five', 'ten'];
const KEY = 'tolliver-deep-save', SAID = 900;
const empty = (): Profile => ({ v: 1, game: null, entry: {}, open: ['arrivals'], done: [], best: {}, stars: {}, tags: [], ended: false, said: [], nights: {}, rides: {}, flown: 0, garage: { parts: 0, tuned: {} }, wishes: {}, acts: [], stamps: {}, total: { kills: {} }, gift: null });
export interface Shelf { getItem(k: string): string | null; setItem(k: string, v: string): void }
const plain = (x: any) => JSON.parse(JSON.stringify(x ?? null));
/** place of the running difficulty in the list */
export const level = (w: any): number => w.diffIndex ?? Math.max(0, DIFFS.indexOf(w.diff));
const isChapter = (c: unknown): c is Chapter => CHAPTERS.includes(c as Chapter);

export class Store {
  p: Profile = empty(); /** false when the browser refuses to keep anything, for example in a private window */ kept = true;
  /** a chapter played again from the key board leaves the story alone */ visit = false;
  private seenNow: (() => string) | null = null;
  constructor(private shelf: Shelf | null = (() => { try { return localStorage; } catch { return null; } })()) { this.load(); }

  private load() { try { const t = this.shelf?.getItem(KEY); if (t) this.p = Store.read(t) ?? empty(); } catch { this.kept = false; } }
  private write() { try { if (!this.shelf) throw 0; this.shelf.setItem(KEY, JSON.stringify(this.p)); this.kept = true; } catch { this.kept = false; } }

  /** Accepts only what fits. Anything damaged falls back to a fresh start or loses the damaged part. */
  static read(text: string): Profile | null {
    let d: any; try { d = JSON.parse(text); } catch { return null; } if (!d || typeof d !== 'object' || d.v !== 1) return null;
    const p = empty(), list = (x: any) => (Array.isArray(x) ? [...new Set(x.filter(isChapter))] : []), g = d.game;
    if (g && isChapter(g.chapter) && typeof g.check === 'string' && g.campaign && g.hold && Number.isFinite(g.hold.shield)) p.game = { chapter: g.chapter, check: g.check, goal: typeof g.goal === 'string' ? g.goal : undefined, diff: Math.min(3, Math.max(0, Math.round(+g.diff || 0))), campaign: g.campaign, hold: g.hold, stats: g.stats ?? null, time: +g.time || 0, seen: String(g.seen ?? ''), at: String(g.at ?? '') };
    p.open = [...new Set<Chapter>(['arrivals', ...list(d.open), ...(p.game ? [p.game.chapter] : [])])]; p.done = list(d.done); p.ended = !!d.ended; p.flown = +d.flown || 0; p.tags = Array.isArray(d.tags) ? [...new Set<string>(d.tags.filter((t: any) => typeof t === 'string'))] : [];
    for (const c of CHAPTERS) { const b = d.best?.[c], s = d.stars?.[c]; if (b && Number.isFinite(b.time)) p.best[c] = { time: b.time, bill: +b.bill || 0, hits: +b.hits || 0, diff: +b.diff || 0 }; if (s >= 1 && s <= 5) p.stars[c] = Math.round(s); if (d.entry?.[c]) p.entry[c] = d.entry[c]; const o = d.nights?.[c]; if (o && Number.isFinite(o.bill) && Number.isFinite(o.round)) p.nights[c] = { bill: o.bill, round: o.round, diff: Math.min(3, Math.max(0, Math.round(+o.diff || 0))) }; const r = d.rides?.[c]; if (Number.isFinite(r) && r > 0) p.rides[c] = r; }
    p.acts = Array.isArray(d.acts) ? [...new Set<string>(d.acts.filter((t: any) => typeof t === 'string'))] : ACTIVITIES.filter((a) => a.fact && p.game?.campaign?.facts?.[a.fact]).map((a) => a.id); // older games: what the story still knows of
    for (const c of CHAPTERS) { const s = d.stamps ? d.stamps[c] : backdate(c, p.best[c], p.tags), o: Stamps = {}; if (s && typeof s === 'object') for (const k of STAMPS) if (Number.isFinite(s[k])) o[k] = Math.min(3, Math.max(0, Math.round(s[k]))); if (Object.keys(o).length) p.stamps[c] = o; }
    if (d.total && typeof d.total === 'object') { for (const [k, v] of Object.entries(d.total)) if (Number.isFinite(v)) p.total[k] = v as number; for (const [k, v] of Object.entries(d.total.kills ?? {})) if (Number.isFinite(v)) p.total.kills[k] = v as number; }
    p.garage = garageOf(d.garage ?? p.game?.campaign ?? Object.values(p.entry).pop());
    if (typeof d.gift === 'string') p.gift = d.gift; for (const c of CHAPTERS) { const l = d.wishes?.[c]; if (Array.isArray(l)) { const k = [...new Set(l.filter(isWish))]; if (k.length) p.wishes[c] = k; } }
    if (Array.isArray(d.said)) p.said = d.said.filter((x: any) => x && isChapter(x.c) && typeof x.text === 'string').slice(-SAID); return p;
  }

  get game() { return this.p.game; }
  isOpen(c: Chapter) { return this.p.open.includes(c); }
  openAll() { this.p.open = [...CHAPTERS]; this.write(); }
  /** The map tells what has been seen so far when a checkpoint is saved. */
  watch(seen: () => string) { this.seenNow = seen; }

  /** A new story. Results, stars and tags of earlier games stay. */
  fresh() { this.p.game = null; this.p.entry = {}; this.p.garage = { parts: 0, tuned: {} }; this.p.said = []; this.visit = false; this.write(); }
  /** On entering a chapter: keeps the campaign as it was at the door. */
  enter(c: Chapter, campaign: any) { if (!this.p.open.includes(c)) this.p.open.push(c); if (!this.visit) this.p.entry[c] = plain(campaign); this.write(); }

  /** At every checkpoint. `w` is the running world. */
  check(w: any, c: Chapter, name: string) {
    this.collect(w); this.park(w.campaign); if (this.visit) { this.write(); return; }
    const p = w.player, k = w.check ?? { p, q: { x: 0, y: 0, z: 0, w: 1 } }; this.p.game = { chapter: c, check: name, goal: w.goalId || undefined, diff: level(w), campaign: plain(w.campaign), hold: { shield: Math.round(p.shield), energy: Math.round(p.energy), ammo: p.ammo, hounds: p.hounds, kites: p.kites, gun: p.gun, lamp: !!p.lamp, p: [k.p.x, k.p.y, k.p.z].map((v) => +v.toFixed(2)), q: [k.q.x, k.q.y, k.q.z, k.q.w].map((v) => +v.toFixed(4)) }, stats: plain(w.stats), time: w.time, seen: this.seenNow?.() ?? '', at: new Date().toISOString() };
    this.write();
  }
  /** The player's own ship for a chapter that is played again or for overtime. */
  equip(c: Campaign) { Object.assign(c, plain(this.p.garage)); return c; }
  /** After tuning, and whenever parts were collected. Away from the story the running story gets them as well, so that an old floor is worth a visit. */
  /** The story is over, credits and all: nothing left to continue. What was built in during the last chapter stays known for a second story. */
  close() { const g = this.p.game; if (!g || this.visit || !this.p.ended) return; const e: any = (this.p.entry[g.chapter] ??= plain(g.campaign)); e.upgrades = [...new Set([...(e.upgrades ?? []), ...((g.campaign as any).upgrades ?? [])])]; this.p.game = null; this.write(); }
  park(c: any) { if (!c || !Number.isFinite(c.parts)) return; this.p.garage = garageOf(c); if (this.visit) for (const k of [this.p.game?.campaign, this.p.game && this.p.entry[this.p.game.chapter]]) if (k) Object.assign(k, plain(this.p.garage)); }
  keep(c: any) { this.park(c); const g = this.p.game; if (!this.visit && g?.campaign) Object.assign(g.campaign, plain(this.p.garage)); this.write(); }
  private collect(w: any) { for (const t of w.campaign?.tags ?? []) if (!this.p.tags.includes(t)) this.p.tags.push(t); }

  /** Number of stamps on the whole card. */
  get stamped() { return Object.values(this.p.stamps).reduce((a, s) => a + Object.keys(s!).length, 0); }
  /** Presents of the house so far, and the one that stands on the dashboard. */
  get gifts() { return RANKS.slice(1, rankOf(this.stamped) + 1).map((r) => r.thing!); }
  get gift() { const g = this.p.gift, all = this.gifts; return g === '' ? '' : g && all.includes(g) ? g : all.at(-1) ?? ''; }
  set gift(g: string) { this.p.gift = g; this.write(); }
  /** An activity was tried for the first time. Kept at once, also when the flight comes to nothing. */
  attend(id: string) { if (this.p.acts.includes(id)) return; this.p.acts.push(id); this.write(); }
  /** A chapter was finished with these requests. */
  granted(c: Chapter, list: WishId[]) { if (!list.length) return; this.p.wishes[c] = [...new Set([...(this.p.wishes[c] ?? []), ...list])]; this.write(); }
  /** What the last finished chapter or overtime has brought. */
  news: { rows: StampRow[]; fresh: StampId[]; before: number; /** a better place in the ledger, in words */ climbed: string | null } = { rows: [], fresh: [], before: 0, climbed: null };
  /** Adds a bill to the account, and looks whether that is worth a better place in the ledger. */
  private book(w: any, bill: number, time: number, tag: 'stays' | 'nights') { const t = this.p.total, was = placeOf((t.bill as number) || 0); addUp(t, w, bill, time, tag); this.news.climbed = climbed(was, placeOf(t.bill as number)); }
  /** A higher difficulty replaces the ink of a lower one, and counts as fresh as well. */
  private stamp(c: Chapter, rows: StampRow[], d: number) { const s = (this.p.stamps[c] ??= {}), before = this.stamped, had = rankOf(before), fresh: StampId[] = []; for (const r of rows) if (r.ok && (s[r.id] === undefined || s[r.id]! < d)) { s[r.id] = d; fresh.push(r.id); } if (rankOf(this.stamped) > had && this.p.gift !== '') this.p.gift = null; this.news = { rows, fresh, before, climbed: null }; }
  /** A chapter is finished. Returns true when this was the best time on this difficulty or a higher one. */
  done(w: any, c: Chapter, bill = 0): boolean {
    this.collect(w); this.park(w.campaign); const st = w.stats ?? {}, time = Math.max(0, (st.end || w.time) - (st.start || 0)), b = this.p.best[c], d = level(w); if (!this.p.done.includes(c)) this.p.done.push(c);
    const better = !b || d > b.diff || (d === b.diff && time < b.time); if (better) this.p.best[c] = { time, bill, hits: st.shots ? st.hits / st.shots : 0, diff: d }; this.p.flown += time;
    const r = ride(st), old = this.p.rides[c]; if (r) { st.rideBest = old ?? 0; if (!old || r < old) this.p.rides[c] = r; }
    this.stamp(c, judge(w, c, this.p.tags), d); this.book(w, bill, time, 'stays');
    const n = CHAPTERS[CHAPTERS.indexOf(c) + 1]; if (n && !this.p.open.includes(n)) this.p.open.push(n); if (!n) this.p.ended = true; this.write(); return better;
  }
  /** An overtime is over. Returns true when the bill is the highest so far in this room. */
  night(w: any, c: Chapter, round: number, bill: number): boolean { this.collect(w); this.park(w.campaign); const b = this.p.nights[c], better = !b || bill > b.bill; if (better) this.p.nights[c] = { bill, round, diff: level(w) }; this.p.flown += w.time; this.stamp(c, ([['five', 5], ['ten', 10]] as const).map(([id, n]) => ({ id, name: id === 'five' ? 'Five rounds' : 'Ten rounds', what: `Get through round ${n}.`, got: `round ${round}`, ok: round > n })), level(w)); this.book(w, bill, w.time, 'nights'); this.write(); return better; }
  /** Improvements built in during the running story, they come along into overtime. */
  built(): string[] { const known = Object.values(UPGRADES).flat().map((u) => u.id as string); const all = [...Object.values(this.p.entry), this.p.game?.campaign].flatMap((c: any) => (Array.isArray(c?.upgrades) ? c.upgrades : [])); return [...new Set<string>(all.filter((u) => known.includes(u)))]; }
  rate(c: Chapter, stars: number) { this.p.stars[c] = stars; this.write(); }
  say(l: Said) { const s = this.p.said, last = s[s.length - 1]; if (last && last.text === l.text && last.c === l.c) return; s.push(l); if (s.length > SAID) s.splice(0, s.length - SAID); }

  /* ------------------------------------------------ as a file, for another PC or as a backup */
  text() { return JSON.stringify(this.p); }
  take(text: string) { const p = Store.read(text); if (!p) return false; this.p = p; this.write(); return true; }
}

/** Puts a new world of the right chapter into the state of a saved game. The campaign has to be in the world already. */
export function restore(w: any, g: SavedGame) {
  if (g.stats) Object.assign(w.stats, plain(g.stats)); w.time = g.time; if (w.resume) w.resume(g.check); else { w.script.jump?.(g.check); w.checkName = g.check; } if (!w.goalId && g.goal) w.goal?.(g.goal); const p = w.player, h = g.hold, n = (v: unknown, d: number, max: number) => (Number.isFinite(v) ? Math.min(max, Math.max(0, v as number)) : d);
  if (h.p?.length === 3 && h.p.every(Number.isFinite)) { p.p.set(h.p[0], h.p[1], h.p[2]); w.check.p.copy(p.p); } if (h.q?.length === 4 && h.q.every(Number.isFinite)) { [p.q.x, p.q.y, p.q.z, p.q.w] = h.q; p.q.norm(); w.check.q.copy(p.q); }
  p.shield = Math.max(40, n(h.shield, 100, 200)); p.energy = n(h.energy, 100, 100); p.ammo = Math.max(200, n(h.ammo, 300, 999)); p.hounds = Math.max(8, n(h.hounds, 16, 60)); if (Number.isFinite(h.kites)) p.kites = h.kites; if (h.gun === 'cutter' || h.gun === 'gauss') p.gun = h.gun; p.lamp = !!h.lamp;
}

/** One bit per triangle, as text for the storage. */
export function pack(bits: Uint8Array): string { const n = bits.length, b = new Uint8Array(Math.ceil(n / 8)); for (let i = 0; i < n; i++) if (bits[i]) b[i >> 3] |= 1 << (i & 7); let s = ''; for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
export function unpack(text: string, n: number): Uint8Array { const out = new Uint8Array(n); try { const s = atob(text); if (s.length === Math.ceil(n / 8)) for (let i = 0; i < n; i++) if (s.charCodeAt(i >> 3) & (1 << (i & 7))) out[i] = 1; } catch { /* damaged: the map starts empty */ } return out; }
export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
