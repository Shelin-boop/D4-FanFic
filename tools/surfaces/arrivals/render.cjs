// Draws the sheets of chapter 1 with a headless browser. node render.cjs <sheet.js> <columns> <rows> <cell width> <cell height> <out> [numbers]
// Writes <out>-c.png (color) and <out>-m.png (gold leaf). fonts.css: Limelight and Josefin Sans (SIL Open Font License) as data addresses, not part of the game.
const { chromium } = require('playwright'), fs = require('fs'), D = __dirname + '/';
(async () => {
  const [, , js, n, m, w, h, out, only] = process.argv, b = await chromium.launch(), p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (e) => console.log(e.text()));
  const fonts = process.env.FONTS ? fs.readFileSync(process.env.FONTS, 'utf8') : ''; await p.setContent(`<style>${fonts}</style>`);
  const [c, g] = await p.evaluate(async ([src, n, m, w, h, only]) => {
    for (const f of ['20px Limelight', '600 20px "Josefin Sans"', '700 20px "Josefin Sans"']) await document.fonts.load(f);
    const mk = () => { const c = document.createElement('canvas'); c.width = n * w; c.height = m * h; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); return g; }, A = mk(), B = mk();
    const f = new Function('A', 'B', 'n', 'm', 'w', 'h', 'only', 'let SC;' + src + `;P.forEach((draw, i) => { if (only && !only.split(',').includes(String(i))) return; const q = P.rect?.[i] ?? [i % n, Math.floor(i / n), 1, 1]; C = A; M = B; seed = 11 + i * 77; const x = q[0] * w, y = q[1] * h, ww = q[2] * w, hh = q[3] * h, LW = q[4] ?? W, LH = q[5] ?? H; SC = ww / LW; for (const g of [A, B]) { g.save(); g.beginPath(); g.rect(x, y, ww, hh); g.clip(); g.translate(x, y); g.scale(ww / LW, hh / LH); } GG = goldG(0, 0, LW, LH); draw(); if (!P.noframe) frame(LW, LH); for (const g of [A, B]) g.restore(); });`); f(A, B, n, m, w, h, only);
    const url = (g) => new Promise((r) => g.canvas.toBlob((b) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); }, 'image/png')); return [await url(A), await url(B)];
  }, [fs.readFileSync(D + 'kit.js', 'utf8') + fs.readFileSync(D + js, 'utf8'), +n, +m, +w, +h, only]);
  fs.writeFileSync(out + '-c.png', Buffer.from(c, 'base64')); fs.writeFileSync(out + '-m.png', Buffer.from(g, 'base64')); await b.close();
})();
