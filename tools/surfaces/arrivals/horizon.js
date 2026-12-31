// painted canvas behind the beach: sky, clouds, sea, islands. Repeats sideways. 1 unit = 1 cm, 7700 x 1700, horizon 5.6 m above the floor
const W = 7700, H = 1700, HZ = 1140; seed = 5;
const wrap = (f) => { for (const dx of [-W, 0, W]) tr(dx, 0, 0, 1, f); };
const again = (s, f) => wrap(() => { seed = s; f(); });
const P = [() => {
  shape(rect(0, 0, W, HZ), { fill: lin(0, 0, 0, HZ, '#3f9fb5', '#7cc4c4', '#c9e2cc', '#f6e2b2', '#f7c79a') });
  // late sun with rings, twice as large as the real one
  wrap(() => { for (let i = 9; i > 0; i--) shape(circ(5300, HZ - 150, 150 + i * 95), { fill: `rgba(255,236,186,${0.05 + (9 - i) * 0.012})`, soft: true }); shape(circ(5300, HZ - 150, 165), { fill: rad(5300, HZ - 150, 10, 165, '#fffbe6', '#ffe6a0', '#ffc96e'), soft: true }); });
  // high thin clouds
  again(41, () => { for (let i = 0; i < 26; i++) { const x = rr(0, W), y = rr(60, 420), l = rr(300, 1100); shape(ribbon(bez([[x, y], [x + l * 0.3, y - rr(10, 40)], [x + l * 0.6, y + rr(-10, 30)], [x + l, y - rr(0, 30)]], 30), (t) => Math.sin(t * Math.PI) * 9), { fill: 'rgba(255,255,246,.38)', soft: true }); } });
  // big clouds: many circles, light from the sun side
  const cloud = (x, y, s) => { const L = []; for (let i = 0; i < 26; i++) { const t = rr(-1, 1), k = 1 - t * t; L.push([x + t * 380 * s, y - rr(0, 1) * k * 250 * s, (50 + k * 96 * rr(0.6, 1)) * s]); } const side = x < 5300 ? 1 : -1; for (const [cx, cy, r] of L) shape(circ(cx - side * r * 0.12, cy + r * 0.16, r), { fill: '#d9b9a4', soft: true }); for (const [cx, cy, r] of L) shape(circ(cx, cy, r * 0.98), { fill: rad(cx + side * r * 0.4, cy - r * 0.45, r * 0.1, r * 1.35, '#fffdf2', '#fbeed8', '#e6cdb8'), soft: true }); for (const [cx, cy, r] of L) if (cy < y - 60 * s) shape(circ(cx + side * r * 0.22, cy - r * 0.22, r * 0.62), { fill: 'rgba(255,255,250,.55)', soft: true }); shape(rect(x - 520 * s, y + 10 * s, 1040 * s, 200 * s), { fill: lin(0, y + 10 * s, 0, y + 200 * s, 'rgba(246,222,186,.0)', 'rgba(246,222,186,0)'), soft: true }); };
  again(87, () => { for (const [x, y, s] of [[640, 900, 1.25], [1500, 780, 0.8], [2350, 930, 1.45], [3500, 820, 1.0], [4250, 940, 0.8], [6350, 860, 1.2], [7150, 950, 0.85], [3000, 560, 0.5], [5750, 560, 0.55], [200, 470, 0.5]]) cloud(x, y, s); });
  // haze over the horizon
  shape(rect(0, HZ - 330, W, 330), { fill: lin(0, HZ - 330, 0, HZ, 'rgba(250,222,176,0)', 'rgba(250,222,176,.85)'), soft: true });
  // islands
  again(13, () => { for (const [x, w, h, c, a] of [[1100, 900, 120, '#7fa8a0', 1], [1500, 500, 190, '#5f938c', 1], [3900, 760, 90, '#94b5a6', 1], [6750, 620, 150, '#6c9c92', 1]]) { const pts = [[x - w / 2, HZ]]; for (let i = 0; i <= 18; i++) { const t = i / 18; pts.push([x - w / 2 + w * t, HZ - Math.sin(t * Math.PI) ** 0.7 * h * (0.75 + 0.25 * Math.sin(t * 11 + x))]); } pts.push([x + w / 2, HZ]); shape(poly(pts), { fill: lin(0, HZ - h, 0, HZ, c, '#c6cfae'), soft: true }); } });
  // sea in bands
  shape(rect(0, HZ, W, H - HZ), { fill: lin(0, HZ, 0, H, '#bfe0cc', '#4fb0ac', '#1f8a92', '#3fa9a4', '#a9dcc6') }); shape(rect(0, HZ - 3, W, 6), { fill: '#f9e9c0', soft: true });
  again(99, () => { for (let i = 0; i < 620; i++) { const t = rnd() ** 1.6, y = HZ + 8 + t * 430, x = rr(0, W), l = 30 + t * 260 * rr(0.4, 1); shape(ribbon([[x, y], [x + l * 0.3, y - 2 - t * 7], [x + l * 0.6, y + 1 + t * 3], [x + l, y]], (q) => Math.sin(q * Math.PI) * (1.5 + t * 6)), { fill: rnd() < 0.55 ? 'rgba(236,255,240,.42)' : 'rgba(10,86,100,.26)', soft: true }); } });
  // way of the sun on the water
  wrap(() => { seed = 7; for (let i = 0; i < 150; i++) { const t = rnd(), y = HZ + 6 + t * 440, w = (26 + t * 190) * rr(0.4, 1), x = 5300 + rr(-1, 1) * (50 + t * 190); shape(ell(x, y, w * 0.5, 2 + t * 5), { fill: 'rgba(255,240,190,.72)', soft: true }); } });
  // surf at the lower edge
  again(3, () => { for (const [y, a, c] of [[1590, 26, 'rgba(255,255,246,.9)'], [1640, 20, 'rgba(255,253,240,1)']]) { const pts = []; for (let i = 0; i <= 154; i++) { const x = (i / 154) * W; pts.push([x, y + Math.sin((i / 154) * TAU * 11) * a + Math.sin((i / 154) * TAU * 29) * a * 0.4]); } shape(poly([...pts, [W, H], [0, H]]), { fill: y < 1600 ? 'rgba(120,205,190,.75)' : '#f1dcae', soft: true }); shape(ribbon(pts, () => 9), { fill: c, soft: true }); } });
  // boats, gulls, one thing that does not belong there
  const boat = (x, y, s, c) => tr(x, y, 0, s, () => { shape('M-70 0H74C66 24 48 34 30 34H-36C-54 30 -64 16 -70 0Z', { fill: c }); shape('M0 -4V-190', { line: '#6a4428', w: 6 }); shape('M8 -184C60 -130 84 -70 88 -16H8Z', { fill: '#fff8e6' }); shape('M-8 -160C-40 -110 -58 -60 -62 -16H-8Z', { fill: '#f0b98a' }); shape(ell(4, 40, 86, 5), { fill: 'rgba(255,255,255,.55)', soft: true }); });
  wrap(() => { boat(2900, HZ + 40, 0.75, '#a5331f'); boat(4650, HZ + 14, 0.36, '#0f5f61'); boat(6100, HZ + 90, 1.05, '#13294b'); boat(700, HZ + 22, 0.45, '#8c4a24'); tr(3600, HZ + 170, 0, 1.25, () => { shape('M-14 10V-76H34', { line: '#8c5a24', w: 13 }); shape(circ(38, -76, 15), { fill: '#d8a646' }); shape(circ(40, -76, 9), { fill: '#0b1d33' }); shape(ell(-4, 14, 70, 8), { fill: 'rgba(255,255,255,.75)', soft: true }); }); });
  again(21, () => { for (let i = 0; i < 17; i++) { const x = rr(0, W), y = rr(330, 900), s = rr(0.5, 1.5); shape(`M${x - 40 * s} ${y - 6 * s}Q${x - 18 * s} ${y - 24 * s} ${x} ${y}Q${x + 18 * s} ${y - 24 * s} ${x + 40 * s} ${y - 6 * s}`, { line: '#5a6a70', w: 5 * s, soft: true }); } });
}]; P.noframe = true;
