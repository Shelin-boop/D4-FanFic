import { voiceOf } from './chapters';

/** Portraits of everybody who speaks, drawn as vectors in a field of 200 x 200. `mouth` 0 to 1, `t` seconds. */
type G = CanvasRenderingContext2D;
export interface Look { mouth: number; t: number; mood?: Mood }
export type Mood = 'ok' | 'worried' | 'happy' | 'surprised';
/** The face that fits to how a line is spoken, from the notes for the voices. */
export const feeling = (m = ''): Mood => /worr|nervous|tense|scared|fright|panick|alarm|urgent|uneasy|hurt|pain|sorry|guilty|small|losing|rattled|overwhelm|shout|strain|rush|apolog|reproach|hesit|brave|breath|alert|warning|defens|sheepish|shock|not wanting|sober|annoyed|longing|trying|easier for/.test(m) ? 'worried' : /pleased|happy|cheer|glad|delight|excit|thrill|amus|relie|proud|enjoy|kind|gentle|friendly|relaxed|moved|encourag|hope|impress|caring|loyal|approv/.test(m) ? 'happy' : /amaz|awe|surpris|startl|yelp|curious|puzzl|baffl|confus|unsure|daze|looking up/.test(m) ? 'surprised' : 'ok';
const TAU = Math.PI * 2;
const path = (g: G, d: string, fill?: string, stroke?: string, w = 3) => { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(p); } };
const oval = (g: G, x: number, y: number, rx: number, ry: number, c: string, rot = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU); g.fill(); };
const blinks = (t: number, k = 0) => ((t + k) % 4.1 < 0.12 || (t + k) % 9.7 < 0.1);
const back = (g: G, a: string, b: string) => { const r = g.createRadialGradient(100, 80, 10, 100, 100, 150); r.addColorStop(0, a); r.addColorStop(1, b); g.fillStyle = r; g.fillRect(0, 0, 200, 200); };
/** Lines of a screen, and a little shine. */
const glass = (g: G, t: number, k = 0.13) => { g.fillStyle = `rgba(0,0,0,${k})`; for (let y = (t * 9) % 5; y < 200; y += 5) g.fillRect(0, y, 200, 1.6); const s = g.createLinearGradient(0, 0, 200, 200); s.addColorStop(0, 'rgba(255,255,255,.10)'); s.addColorStop(0.35, 'rgba(255,255,255,0)'); g.fillStyle = s; g.fillRect(0, 0, 200, 200); };

/** The wafer. Also used on the instrument panel. */
export function wafer(g: G, x: number, y: number, r: number, o: Look) {
  const blink = blinks(o.t), m = o.mouth; g.save(); g.translate(x, y); g.scale(r / 100, r / 100);
  g.fillStyle = '#c98842'; g.beginPath(); for (let i = 0; i <= 90; i++) { const a = (i / 90) * TAU, q = 100 * (1 + 0.05 * Math.cos(a * 18)); if (i) g.lineTo(Math.cos(a) * q, Math.sin(a) * q); else g.moveTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill();
  const c = g.createRadialGradient(-25, -30, 8, 0, 0, 92); c.addColorStop(0, '#f8d08a'); c.addColorStop(1, '#e2a656'); g.fillStyle = c; g.beginPath(); g.arc(0, 0, 86, 0, TAU); g.fill();
  for (let i = 0; i < 16; i++) { const a = i * 2.4 + 0.5, q = 52 + ((i * 7) % 5) * 6; oval(g, Math.cos(a) * q, Math.sin(a) * q * 0.96, 4, 4, 'rgba(140,80,25,.4)'); }
  const ey = -16; for (const s of [-1, 1]) if (blink) { g.fillStyle = '#2b1505'; g.fillRect(s * 33 - 14, ey - 2, 28, 5); } else { const b = o.mood === 'surprised' ? 1.22 : 1; oval(g, s * 33, ey, 11.5 * b, 16.5 * b, '#2b1505'); oval(g, s * 33 + 4, ey - 6 * b, 4.2 * b, 4.2 * b, '#fff'); if (o.mood === 'happy') { oval(g, s * 33, ey + 23, 22, 14, '#ecb867'); oval(g, s * 52, 14, 13, 8, 'rgba(214,92,50,.32)'); } }
  g.strokeStyle = '#2b1505'; g.lineWidth = 6.5; g.lineCap = 'round'; if (o.mood === 'worried') for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 48, ey - 24); g.lineTo(s * 20, ey - 35); g.stroke(); }
  if (o.mood === 'surprised') for (const s of [-1, 1]) { g.beginPath(); g.arc(s * 34, ey - 18, 20, -2.35, -0.8); g.stroke(); }
  g.beginPath(); if (m > 0.08) { oval(g, 0, 36, 19 - m * 3, 3 + m * 17, '#2b1505'); if (m > 0.45) oval(g, 0, 36 + m * 10, 10, m * 5, '#b8583e'); } else if (o.mood === 'worried') { g.arc(0, 62, 26, Math.PI * 1.22, Math.PI * 1.78); g.stroke(); } else if (o.mood === 'surprised') { g.ellipse(0, 40, 7, 9, 0, 0, TAU); g.stroke(); } else if (o.mood === 'happy') { g.arc(0, 10, 38, 0.32, Math.PI - 0.32); g.stroke(); } else { g.arc(0, 16, 32, 0.4, Math.PI - 0.4); g.stroke(); }
  g.restore();
}

/** One face for the three people: shape, colors and what they wear differ. */
interface Person { skin: string; shade: string; line: string; hair: (g: G) => void; behind?: (g: G) => void; body: (g: G) => void; front?: (g: G) => void; brow: string; lid: number; lips: string; age: number; thin?: boolean; k: number }
function person(g: G, p: Person, o: Look) {
  const m = o.mouth, nod = Math.sin(o.t * 1.7 + p.k) * 1.2 - m * 1.6, blink = blinks(o.t, p.k); p.body(g); g.save(); g.translate(0, nod); p.behind?.(g); const both = g.createLinearGradient(0, 0, 200, 0); both.addColorStop(0.637, p.skin); both.addColorStop(0.638, p.shade);
  path(g, 'M82 128 L82 152 Q100 166 118 152 L118 128 Z', p.shade); // neck
  path(g, `M61 78 Q59 40 100 38 Q141 40 139 78 Q139 ${108 + m * 2} 124 ${128 + m * 4} Q112 ${142 + m * 6} 100 ${142 + m * 6} Q88 ${142 + m * 6} 76 ${128 + m * 4} Q61 ${108 + m * 2} 61 78 Z`, p.skin);
  path(g, `M126 60 Q139 66 139 78 Q139 ${108 + m * 2} 124 ${128 + m * 4} Q112 ${142 + m * 6} 100 ${142 + m * 6} Q121 128 126 98 Z`, p.shade); // the side away from the light
  for (const s of [-1, 1]) {
    const x = 100 + s * 18; if (blink) path(g, `M${x - 9} 85 Q${x} 89 ${x + 9} 85`, undefined, p.line, 2.6); else { oval(g, x, 84, 9, 6.4, '#f4ece0'); oval(g, x + 0.6, 84, 4.6, 5, '#2a2320'); oval(g, x + 2.2, 82, 1.4, 1.4, '#fff'); path(g, `M${x - 11} ${84 - 6 + p.lid * 5} Q${x} ${74 + p.lid * 8} ${x + 11} ${84 - 5 + p.lid * 5} L${x + 10} 72 L${x - 10} 72 Z`, both as any); path(g, `M${x - 10} ${84 - 5 + p.lid * 5} Q${x} ${75 + p.lid * 8} ${x + 10} ${84 - 4 + p.lid * 5}`, undefined, p.line, 2.2); }
    path(g, `M${x - 11} ${69 + (s > 0 ? 0 : 1)} Q${x} ${63 - m * 2} ${x + 11} ${69 + (s > 0 ? 1 : 0)}`, undefined, p.brow, p.thin ? 2.8 : 4.2); if (p.thin && !blink) path(g, `M${x + s * 9} ${84 - 4 + p.lid * 5} l${s * 3.500} -2.5`, undefined, p.line, 2.4); path(g, `M${x - 7} 94 Q${x} ${96 + p.age * 2} ${x + 7} 93`, undefined, p.shade, 1.4 + p.age);
  }
  path(g, 'M101 86 Q106 101 104 105 Q100 109 95 105', undefined, p.line, 2);
  if (p.age > 0.5) { path(g, 'M80 105 Q75 114 77 122', undefined, p.shade, 2.4); path(g, 'M121 105 Q126 114 124 122', undefined, p.line + '88', 2); }
  if (m > 0.08) { oval(g, 100, 121 + m * 2, 12 - m * 2, 1.5 + m * 8, '#4a1c1a'); if (m > 0.35) { g.fillStyle = '#f4ece0'; g.fillRect(92, 118 - m * 3.500, 16, 2.6); } path(g, `M88 ${120 - m * 1.5} Q100 ${116 - m * 7} 112 ${120 - m * 1.5}`, undefined, p.lips, 2.6); path(g, `M89 ${122 + m * 2} Q100 ${125 + m * 12} 111 ${122 + m * 2}`, undefined, p.lips, 3); } else path(g, 'M88 120 Q100 124 112 119.500', undefined, p.lips, 3);
  p.hair(g); p.front?.(g); g.restore();
}
const headset = (g: G, c: string, big = 1, mouth = true) => { path(g, 'M56 82 Q54 26 100 25 Q146 26 144 82', undefined, c, 6 * big); for (const x of [56, 144]) { g.fillStyle = '#20262a'; g.beginPath(); g.roundRect(x - 8 * big, 70 - 4 * big, 16 * big, 32 * big, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(x - 4 * big, 74, 8 * big, 18 * big, 4); g.fill(); } if (mouth) { path(g, 'M56 102 Q58 130 82 133', undefined, '#20262a', 4.500); oval(g, 85, 133, 6.5, 4.6, '#20262a'); } };

const PEOPLE: Record<string, Person> = {
  juno: {
    skin: '#d9a27c', shade: '#b57f5e', line: '#6d4130', brow: '#3a2a28', lid: 0.45, lips: '#b5594f', age: 0.15, thin: true, k: 0,
    behind: (g) => path(g, 'M55 118 Q46 34 100 28 Q154 34 145 118 Q138 126 130 122 L128 60 L72 60 L70 122 Q62 126 55 118 Z', '#1f1a1e'),
    body: (g) => { path(g, 'M14 200 Q18 160 62 150 L84 146 Q100 160 116 146 L138 150 Q182 160 186 200 Z', '#24625c'); path(g, 'M62 150 L84 144 L100 172 L116 144 L138 150 L122 190 L100 174 L78 190 Z', '#17433f'); path(g, 'M82 146 L100 170 L118 146 L118 140 L82 140 Z', '#e6e0d2'); g.fillStyle = '#e8b565'; g.beginPath(); g.roundRect(138, 168, 24, 13, 2); g.fill(); path(g, 'M142 175 h16', undefined, '#24625c', 2.5); },
    hair: (g) => { path(g, 'M57 112 Q50 34 100 30 Q150 34 143 112 Q136 100 136 78 Q134 62 126 56 Q104 66 84 52 Q68 62 65 80 Q65 102 57 112 Z', '#2a2226'); path(g, 'M84 54 Q92 42 112 40 M76 60 Q80 46 94 38', undefined, '#8d8886', 2.6); headset(g, '#e8b565'); },
  },
  hollis: {
    skin: '#d8a98a', shade: '#b48467', line: '#6b4636', brow: '#8f8a86', lid: 0.8, lips: '#9a6455', age: 1, k: 1.3,
    body: (g) => { path(g, 'M10 200 Q14 158 60 148 L86 144 Q100 158 114 144 L140 148 Q186 158 190 200 Z', '#6b4a2f'); path(g, 'M80 146 L100 200 L120 146 Z', '#d6cfc0'); path(g, 'M80 146 L97 200 M120 146 L103 200', undefined, '#4b3220', 5); for (const y of [172, 188]) oval(g, 90 + (y - 172) * 0.3, y, 2.6, 2.6, '#e8d9b8'); },
    hair: (g) => { path(g, 'M59 76 Q56 40 100 34 Q144 40 141 76 Q136 54 100 50 Q64 54 59 76 Z', '#a39e98'); g.fillStyle = 'rgba(120,112,106,.45)'; for (let i = 0; i < 70; i++) { const a = 0.35 + (i % 24) * 0.1, r = 0.86 + ((i * 7) % 5) * 0.045; g.fillRect(100 + Math.cos(a) * 38 * r, 96 + Math.sin(a) * 44 * r, 1.6, 2.6); } headset(g, '#8b8f92', 1.25, true); },
    front: (g) => { g.save(); g.translate(0, 6); g.fillStyle = '#e9e3d3'; g.beginPath(); g.roundRect(146, 142, 34, 40, 4); g.fill(); path(g, 'M180 150 q14 2 12 12 q-2 10 -12 11', undefined, '#e9e3d3', 5); g.fillStyle = '#24625c'; g.fillRect(146, 154, 34, 9); g.restore(); },
  },
  fink: {
    skin: '#ecc7ab', shade: '#cda084', line: '#7c5444', brow: '#c9c4bd', lid: 0.35, lips: '#b0524f', age: 1, k: 2.6,
    behind: (g) => oval(g, 100, 72, 50, 48, '#d9d5ce'),
    body: (g) => { path(g, 'M12 200 Q16 158 60 149 L84 144 L116 144 L140 149 Q184 158 188 200 Z', '#f1ead9'); path(g, 'M66 148 L100 196 L134 148 L146 151 L108 200 L92 200 L54 151 Z', '#d8cbb0'); path(g, 'M84 146 L100 172 L116 146 Z', '#ecc7ab'); path(g, 'M150 176 h16 M158 170 v12', undefined, '#24625c', 3); },
    hair: (g) => { path(g, 'M56 80 Q48 30 100 26 Q152 30 144 80 Q140 58 126 52 Q112 60 94 50 Q70 54 56 80 Z', '#f3f0ea'); path(g, 'M72 52 Q84 38 104 36 M112 40 Q130 44 136 60', undefined, '#d0cbc3', 2.4); for (const x of [82, 118]) { g.strokeStyle = '#7a4a12'; g.lineWidth = 2.4; g.beginPath(); g.arc(x, 85, 13.5, 0, TAU); g.stroke(); } path(g, 'M95.500 84 q4.500 -3 9 0', undefined, '#7a4a12', 2.4); },
    front: (g) => { path(g, 'M160 118 Q160 146 172 148 Q184 146 184 118 Z', 'rgba(230,240,240,.35)'); path(g, 'M161 130 Q162 146 172 147 Q182 146 183 130 Z', '#8c1f33'); path(g, 'M172 148 V178 M162 180 h20', undefined, 'rgba(235,245,245,.75)', 2.6); },
  },
};

function concierge(g: G, o: Look) {
  const { t, mouth: m } = o, blink = blinks(t, 0.7), c = '#ffb27a', d = '#e88a4c', tilt = Math.sin(t * 0.8) * 0.02; back(g, '#4a2412', '#170a06'); g.save(); g.shadowColor = '#ff8a40'; g.shadowBlur = 7; g.translate(100, 100); g.rotate(tilt); g.translate(-100, -100 + Math.sin(t * 1.1) * 1.2);
  path(g, `M58 72 Q58 34 100 34 Q142 34 142 72 V${104 + m * 2} Q142 ${140 + m * 5} 100 ${142 + m * 5} Q58 ${140 + m * 5} 58 ${104 + m * 2} Z`, 'rgba(255,150,80,.09)', c, 3.6);
  path(g, 'M58 70 Q60 36 100 35 Q142 36 142 70 Q134 52 112 50 Q92 58 72 50 Q62 56 58 70 Z', c); path(g, 'M112 50 Q106 42 110 35', undefined, '#170a06', 2.4);
  for (const s of [-1, 1]) { const x = 100 + s * 20; if (blink) path(g, `M${x - 8} 84 h16`, undefined, c, 3.4); else { path(g, `M${x - 9} 85 Q${x} 75 ${x + 9} 85`, undefined, c, 3.4); oval(g, x, 86, 4.4, 5, c); } path(g, `M${x - 10} ${69 - m * 2 + (s > 0 ? -1.5 : 0)} Q${x} ${63 - m * 3} ${x + 10} ${68 - m * 2}`, undefined, d, 3); }
  path(g, 'M100 88 Q106 101 98 104', undefined, d, 2.8); path(g, `M100 ${112 - m} Q88 ${107 - m} 76 ${115 - m} Q88 ${116 - m} 100 ${113 - m} Q112 ${116 - m} 124 ${115 - m} Q112 ${107 - m} 100 ${112 - m} Z`, c, c, 1.6);
  if (m > 0.08) { g.beginPath(); g.ellipse(100, 123 + m * 2.5, 10 - m, 1.5 + m * 7.5, 0, 0, TAU); g.fillStyle = '#170a06'; g.fill(); g.strokeStyle = c; g.lineWidth = 3; g.stroke(); } else path(g, 'M91 123 Q100 127 109 122', undefined, c, 3);
  path(g, 'M100 164 L70 150 V180 Z M100 164 L130 150 V180 Z', c, c, 3); oval(g, 100, 164, 7, 8, '#170a06'); oval(g, 100, 164, 5, 6, c); path(g, 'M58 146 Q34 156 24 200 M142 146 Q166 156 176 200', undefined, d, 3.4); g.restore();
  g.fillStyle = '#170a06'; for (const [x, y, w] of [[41, 47, 4], [151, 118, 4], [155, 118, 4], [124, 28, 4], [70, 172, 4]]) g.fillRect(x, y, w, 4); g.fillStyle = '#7ff3e2'; g.fillRect(147, 61, 4, 4); glass(g, t, 0.2);
}
function night(g: G, o: Look) {
  const { t, mouth: m } = o, glow = 0.55 + m * 0.45 + Math.sin(t * 1.3) * 0.05; back(g, '#1c2026', '#07090c'); path(g, 'M10 200 Q14 150 56 140 L144 140 Q186 150 190 200 Z', '#14181d', '#2d343c', 2.5); path(g, 'M52 58 Q56 30 100 28 Q144 30 148 58 L152 118 Q140 146 100 148 Q60 146 48 118 Z', '#1a1f25', '#3a424b', 3); path(g, 'M50 74 Q100 62 150 74 L151 96 Q100 86 49 96 Z', '#0a0c0f');
  const r = g.createRadialGradient(100, 80, 1, 100, 80, 46); r.addColorStop(0, `rgba(255,214,140,${glow})`); r.addColorStop(0.18, `rgba(255,160,50,${glow})`); r.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = r; g.fillRect(50, 34, 100, 92); oval(g, 100, 80, 7, 7, `rgba(255,236,190,${glow})`);
  for (let i = 0; i < 7; i++) { const on = m * 7 > Math.abs(i - 3) * 1.7 + 0.4; g.fillStyle = on ? '#ffb04a' : '#333b44'; const h = on ? 5 + m * 12 : 5; g.fillRect(73 + i * 8, 121 - h / 2, 4.500, h); }
  g.fillStyle = '#c98d3f'; g.beginPath(); g.roundRect(56, 164, 88, 22, 3); g.fill(); g.fillStyle = '#2b1a08'; g.font = '600 10.500px "Barlow",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('NIGHT MANAGER', 100, 175.500); glass(g, t, 0.18);
}
/** Biscuit after the move: the display of a coffee machine. */
function coffee(g: G, o: Look) {
  const { t, mouth: m } = o, blink = blinks(t); back(g, '#5a3a22', '#1c0f08'); g.fillStyle = '#b9bdbd'; g.beginPath(); g.roundRect(24, 14, 152, 186, 12); g.fill(); g.fillStyle = '#8e9494'; g.fillRect(24, 128, 152, 8); g.fillStyle = '#07201d'; g.beginPath(); g.roundRect(40, 30, 120, 84, 8); g.fill(); g.fillStyle = '#7ff3e2'; g.shadowColor = '#7ff3e2'; g.shadowBlur = 8;
  const px = (x: number, y: number, w: number, h: number) => g.fillRect(40 + x * 6, 30 + y * 6, w * 6 - 1, h * 6 - 1); if (blink) { px(5, 5, 3, 1); px(12, 5, 3, 1); } else { px(5, 3, 3, 4); px(12, 3, 3, 4); } if (m > 0.08) { const h = 1 + Math.round(m * 3); px(8, 9, 4, h); } else { px(6, 9, 1, 1); px(7, 10, 6, 1); px(13, 9, 1, 1); } g.shadowBlur = 0;
  g.fillStyle = '#2a2f30'; g.fillRect(84, 136, 32, 12); g.fillRect(92, 148, 5, 8); g.fillRect(103, 148, 5, 8); path(g, 'M78 164 h44 l-5 32 h-34 Z', '#f4efe4'); path(g, 'M120 169 q16 1 13 12 q-3 8 -15 7', undefined, '#f4efe4', 5); g.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 3; i++) { const y = 160 - ((t * 14 + i * 9) % 26); oval(g, 92 + i * 9 + Math.sin(t * 3 + i) * 3, y, 3, 4, 'rgba(255,255,255,.2)'); } for (const [i, c] of ['#e8b565', '#7ff3e2', '#ff7a3a'].entries()) oval(g, 152, 150 + i * 14, 4, 4, c);
}
function stranger(g: G, who: string, o: Look) {
  const c = voiceOf(who).color; back(g, '#23424a', '#081a1e'); path(g, 'M30 200 Q34 150 78 142 L122 142 Q166 150 170 200 Z', '#0d2a30'); oval(g, 100, 92, 38, 46, '#0d2a30'); g.fillStyle = c; for (let i = 0; i < 11; i++) { const h = 4 + o.mouth * 52 * (0.35 + 0.65 * Math.abs(Math.sin(o.t * 11 + i * 1.7))) * (1 - Math.abs(i - 5) / 8); g.fillRect(46 + i * 10, 174 - h / 2, 5, h); } glass(g, o.t);
}

export function drawFace(g: G, who: string, o: Look) {
  g.save(); g.clearRect(0, 0, 200, 200); g.beginPath(); g.roundRect(0, 0, 200, 200, 18); g.clip();
  if (who === 'biscuit') { back(g, '#0d4a45', '#041a19'); path(g, 'M100 4 A96 96 0 1 1 99.900 4 Z', undefined, '#c98d3f', 8); path(g, 'M28 38 A92 92 0 0 1 74 10', undefined, '#ffe1a0', 3); wafer(g, 100, 102 + Math.sin(o.t * 2.1) * 1.6 - o.mouth * 3, 74, o); glass(g, o.t, 0.09); }
  else if (who === 'coffee') coffee(g, o); else if (who === 'concierge') concierge(g, o); else if (who === 'night') night(g, o);
  else if (PEOPLE[who]) { const b: Record<string, [string, string]> = { juno: ['#2d6f68', '#0a2422'], hollis: ['#5d6a5c', '#1b211b'], fink: ['#7a5a3a', '#26170c'] }; back(g, ...b[who]); person(g, PEOPLE[who], o); glass(g, o.t, 0.08); }
  else stranger(g, who, o);
  g.restore(); g.strokeStyle = voiceOf(who === 'coffee' ? 'biscuit' : who).color; g.globalAlpha = 0.75; g.lineWidth = 3; g.beginPath(); g.roundRect(1.5, 1.5, 197, 197, 17); g.stroke(); g.globalAlpha = 1;
}
