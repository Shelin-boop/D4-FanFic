// Drawing kit for the murals and prints of chapter 1. Two canvases: C is the color, M is where gold leaf lies.
const TAU = Math.PI * 2, COL = { cream: '#efe0c0', sand: '#e0bf87', coral: '#d8593c', brick: '#a5331f', wine: '#5c1a22', teal: '#0f5f61', aqua: '#58aaa4', pale: '#a9d3c8', deep: '#0a3345', navy: '#0b1d33', ink: '#10131b', gold: '#d8a646' };
let C, M, seed = 7;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, rr = (a, b) => a + (b - a) * rnd();
function both(f) { f(C, false); f(M, true); }
const lin = (x0, y0, x1, y1, ...st) => { const g = C.createLinearGradient(x0, y0, x1, y1); st.forEach((c, i) => (Array.isArray(c) ? g.addColorStop(c[0], c[1]) : g.addColorStop(i / (st.length - 1), c))); return g; };
const rad = (x, y, r0, r1, ...st) => { const g = C.createRadialGradient(x, y, r0, x, y, r1); st.forEach((c, i) => (Array.isArray(c) ? g.addColorStop(c[0], c[1]) : g.addColorStop(i / (st.length - 1), c))); return g; };
const goldG = (x0, y0, x1, y1) => lin(x0, y0, x1, y1, '#f3d58a', '#c98f34', '#f0cd7c', '#b67c2a', '#e9c06a');
let GG = null;
/** fills or strokes a path; with gold also on the gold canvas; anything else covers gold below it */
function shape(path, o) {
  const p = path instanceof Path2D ? path : new Path2D(path);
  if (o.shadow) { C.save(); C.shadowColor = o.shadow; C.shadowBlur = (o.blur ?? 18) * SC; C.shadowOffsetY = (o.dy ?? 6) * SC; C.fillStyle = '#000'; C.fill(p); C.restore(); }
  if (o.fill) { C.fillStyle = o.fill === 'gold' ? GG : o.fill; C.fill(p); M.fillStyle = o.fill === 'gold' ? '#fff' : '#000'; if (!o.soft) M.fill(p); }
  if (o.line) { for (const g of [C, M]) { g.lineWidth = o.w ?? 2.5; g.lineJoin = 'round'; g.lineCap = o.cap ?? 'round'; if (o.dash) g.setLineDash(o.dash); g.strokeStyle = g === C ? (o.line === 'gold' ? GG : o.line) : o.line === 'gold' ? '#fff' : '#000'; if (g === C || !o.soft) g.stroke(p); g.setLineDash([]); } }
  return p;
}
const clip = (p, f) => { for (const g of [C, M]) { g.save(); g.clip(p instanceof Path2D ? p : new Path2D(p)); } f(); for (const g of [C, M]) g.restore(); };
const tr = (x, y, a, s, f) => { for (const g of [C, M]) { g.save(); g.translate(x, y); g.rotate(a); if (Array.isArray(s)) g.scale(s[0], s[1]); else g.scale(s, s); } f(); for (const g of [C, M]) g.restore(); };
const circ = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
const ell = (x, y, a, b, t = 0) => { const p = new Path2D(); p.ellipse(x, y, a, b, t, 0, TAU); return p; };
const poly = (pts) => { const p = new Path2D(); pts.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; };
const rect = (x, y, w, h, r = 0) => { const p = new Path2D(); r ? p.roundRect(x, y, w, h, r) : p.rect(x, y, w, h); return p; };
/** rays of a sun: every second wedge */
function rays(x, y, r0, r1, n, fill, a0 = 0, soft = true) { for (let i = 0; i < n; i++) { const a = a0 + (i / n) * TAU, b = a0 + ((i + 0.5) / n) * TAU; shape(poly([[x + Math.cos(a) * r0, y + Math.sin(a) * r0], [x + Math.cos(a) * r1, y + Math.sin(a) * r1], [x + Math.cos(b) * r1, y + Math.sin(b) * r1], [x + Math.cos(b) * r0, y + Math.sin(b) * r0]]), { fill, soft }); } }
/** ribbon along points with a width by t */
function ribbon(pts, w) { const p = new Path2D(), L = [], R = []; const n = pts.length; for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, k = w(i / (n - 1)); L.push([pts[i][0] + nx * k, pts[i][1] + ny * k]); R.push([pts[i][0] - nx * k, pts[i][1] - ny * k]); } [...L, ...R.reverse()].forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); return p; }
const bez = (P, n = 40) => { const o = []; for (let s = 0; s + 3 < P.length; s += 3) for (let i = s ? 1 : 0; i <= n; i++) { const t = i / n, u = 1 - t, a = P[s], b = P[s + 1], c = P[s + 2], d = P[s + 3]; o.push([u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]); } return o; };
/** one tower of the hotel, hanging from y0 downward */
function tower(x, y0, w, h, o = {}) {
  const n = o.n ?? 4, a = o.a ?? '#1b5a62', b = o.b ?? '#0a2836', lit = o.lit ?? '#ffdc8a'; let y = y0, ww = w; const parts = [];
  for (let i = 0; i < n; i++) { const hh = (h / n) * (1.2 - i * 0.13); parts.push([y, ww, hh]); y += hh; ww *= 0.72; }
  for (const [yy, k, hh] of parts) {
    shape(rect(x - k / 2, yy, k, hh), { fill: lin(x - k / 2, 0, x + k / 2, 0, b, a, a, b) });
    const cols = Math.max(2, Math.round(k / 13)), rows = Math.floor(hh / 20); for (let c = 0; c < cols; c++) for (let q = 0; q < rows; q++) if (rnd() < (o.p ?? 0.7)) shape(rect(x - k / 2 + (k * (c + 0.5)) / cols - 2.6, yy + 9 + q * 20, 5.2, 11, 2.4), { fill: rnd() < 0.85 ? lit : '#f0904a' });
    for (let c = 0; c <= cols; c += Math.max(1, Math.round(cols / 4))) shape(`M${x - k / 2 + (k * c) / cols} ${yy}V${yy + hh}`, { line: 'gold', w: 1.3 });
    shape(poly([[x - k / 2 - 5, yy + hh - 5], [x + k / 2 + 5, yy + hh - 5], [x + k / 2 - 2, yy + hh + 5], [x - k / 2 + 2, yy + hh + 5]]), { fill: 'gold' });
  }
  const k = ww; shape(poly([[x - k * 0.55, y + 4], [x + k * 0.55, y + 4], [x + 2, y + 42], [x, y + 70], [x - 2, y + 42]]), { fill: 'gold' }); shape(circ(x, y + 74, 4), { fill: '#f0603a' }); return y + 74;
}
/** ceiling of ice, facets hang down */
function ice(w, y, amp, n, c0 = '#d9f0ea', c1 = '#6fb5b5') { const top = -10, st = w / n; for (let i = -1; i <= n; i++) { const x = i * st, d = y + rr(-0.4, 1) * amp, m = x + st * rr(0.35, 0.65); shape(poly([[x - 1, top], [x + st + 1, top], [x + st + 1, y - amp * 0.3], [m, d], [x - 1, y - amp * 0.3]]), { fill: lin(0, 0, 0, d, c0, c1) }); shape(poly([[x + st * 0.1, top], [m, top], [m, d], [x, y - amp * 0.3]]), { fill: 'rgba(255,255,255,.28)', soft: true }); shape(`M${x} ${y - amp * 0.3}L${m} ${d}L${x + st} ${y - amp * 0.3}`, { line: 'gold', w: 1.6 }); } }
/** scallop waves in rows */
function waves(y0, y1, r, cols, w = 760, edge = 'gold') { let k = 0; for (let y = y0; y < y1 + r; y += r * 0.55, k++) for (let x = -r + (k % 2) * r; x < w + r; x += 2 * r) { for (let j = 0; j < 3; j++) shape(circ(x, y + r, r * (1 - j * 0.3)), { fill: cols[(j + k) % cols.length] }); shape(`M${x - r} ${y + r}A${r} ${r} 0 0 1 ${x + r} ${y + r}`, { line: edge, w: 1.8 }); } }
function bubbles(list) { for (const [x, y, r] of list) { shape(circ(x, y, r), { fill: rad(x - r * 0.3, y - r * 0.4, r * 0.1, r, 'rgba(255,255,255,.75)', 'rgba(200,240,235,.15)'), soft: true }); shape(circ(x, y, r), { line: 'rgba(235,250,245,.85)', w: 1.5, soft: true }); } }
function fish(x, y, s, a, c, c2) { tr(x, y, a, s, () => { shape('M-26 0C-14 -13 10 -13 24 0C10 13 -14 13 -26 0Z', { fill: c }); shape('M-24 0L-40 -12L-35 0L-40 12Z', { fill: c }); shape('M4 -9C8 -4 8 4 4 9', { line: c2, w: 2 }); shape(circ(14, -3, 2), { fill: c2 }); }); }
/** gold frame with stepped corners */
function frame(w, h) { const m = 16, k = 34; shape(rect(0, 0, w, h), { line: '#0c2027', w: 22 }); for (const [d, l] of [[m, 4], [m + 9, 1.6]]) shape(`M${d + k} ${d}H${w - d - k}V${d + k / 2}H${w - d - k / 2}V${d + k}H${w - d}V${h - d - k}H${w - d - k / 2}V${h - d - k / 2}H${w - d - k}V${h - d}H${d + k}V${h - d - k / 2}H${d + k / 2}V${h - d - k}H${d}V${d + k}H${d + k / 2}V${d + k / 2}H${d + k}Z`, { line: 'gold', w: l, cap: 'butt' }); }
const text = (t, x, y, font, fill, sp = 0, align = 'center') => { for (const g of [C, M]) { g.save(); g.font = font; g.textAlign = align; g.textBaseline = 'middle'; g.letterSpacing = sp + 'px'; g.fillStyle = g === C ? (fill === 'gold' ? GG : fill) : fill === 'gold' ? '#fff' : '#000'; g.fillText(t, x + (align === 'center' ? sp / 2 : 0), y); g.restore(); } };
