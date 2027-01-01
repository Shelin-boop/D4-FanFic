// Bundles the game into dist/: index.html, main.js and the data packs. Opens from disk, no server needed.
// node tools/build.mjs          the game
// node tools/build.mjs --dev    readable code, test hooks, and dist/dev.html?chapter=laundry
import { build } from 'esbuild';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
const dev = process.argv.includes('--dev');
mkdirSync('dist/data', { recursive: true });

/* ---------------------------------------------- data packs: name -> [name in the game, file] */
const dir = (d, keep = () => true) => (existsSync(d) ? readdirSync(d).filter(keep).map((f) => [f, `${d}/${f}`]) : []);
const CHAPTERS = ['arrivals', 'orchard', 'laundry', 'cold', 'baths', 'switchboard', 'black', 'haul'];
const packs = {
  base: [...dir('assets/surfaces', (f) => f.endsWith('.avif')), ...dir('assets/props').map(([f, p]) => ['prop-' + f, p]), ...(existsSync('assets/props.bin.gz') ? [['props.bin.gz', 'assets/props.bin.gz']] : []), ...dir('assets/extra')],
  ...Object.fromEntries(CHAPTERS.map((c) => ['level-' + c, [...dir('assets/light', (f) => f === c + '.light.gz'), ...dir('assets/surfaces/' + c), ...dir('assets/level/' + c)]])),
  ...Object.fromEntries(dir('assets/sounds').map(([d, p]) => [d, dir(p)])),
  ...Object.fromEntries(dir('assets/voice').map(([d, p]) => ['voice-' + d, dir(p)])),
};
let total = 0;
for (const [name, files] of Object.entries(packs)) {
  const out = `dist/data/${name}.js`; if (!files.length) { rmSync(out, { force: true }); continue; }
  const newest = Math.max(...files.map(([, p]) => statSync(p).mtimeMs), statSync('tools/build.mjs').mtimeMs), stamp = files.map((f) => f[0]).join();
  // packs that did not change are left alone
  if (existsSync(out) && statSync(out).mtimeMs > newest && existsSync(out + '.list') && readFileSync(out + '.list', 'utf8') === stamp) { total += statSync(out).size; continue; }
  const text = `PACK(${JSON.stringify(name)},{\n${files.map(([n, p]) => `${JSON.stringify(n)}:"${readFileSync(p).toString('base64')}"`).join(',\n')}\n});`;
  writeFileSync(out, text); writeFileSync(out + '.list', stamp); total += text.length;
}
for (const f of readdirSync('dist/data')) { const n = f.replace(/\.js(\.list)?$/, ''); if (!packs[n]) rmSync('dist/data/' + f); }

/* ---------------------------------------------- code */
const common = { bundle: true, format: 'iife', target: 'chrome120', legalComments: 'none', minify: !dev, sourcemap: dev ? 'inline' : false, logLevel: 'error', loader: { '.md': 'text' }, define: { DEV: String(dev) }, ...(process.env.ENGINE_DEBUG ? { alias: { playcanvas: './node_modules/playcanvas/build/playcanvas.dbg.mjs' } } : {}) };
if (dev) {
  await build({ ...common, entryPoints: ['src/dev.ts'], outfile: 'dist/dev.js' });
  writeFileSync('dist/dev.html', '<!doctype html><meta charset=utf-8><style>html,body,canvas{margin:0;width:100%;height:100%;display:block;background:#000}</style><canvas id=c></canvas><script src=dev.js></script>');
}
await build({ ...common, entryPoints: ['src/main.ts'], outfile: 'dist/main.js' });
// The headset version is a second program with its own saved game. The normal game never loads any of it and runs without these two files.
const xr = existsSync('src/xr/index.ts'); if (xr) await build({ ...common, define: { ...common.define, localStorage: 'VR_STORE' }, entryPoints: ['src/xr/index.ts'], outfile: 'dist/vr.js' });
const css = readFileSync('src/ui/style.css', 'utf8'), html = readFileSync('src/index.html', 'utf8');
writeFileSync('dist/index.html', html.replace('/*CSS*/', () => css));
if (xr) writeFileSync('dist/vr.html', html.replace('/*CSS*/', () => css + readFileSync('src/xr/style.css', 'utf8')).replace('main.js', 'vr.js').replace('<title>Tolliver Deep', '<title>Tolliver Deep, headset version')); else for (const f of ['vr.js', 'vr.html']) rmSync('dist/' + f, { force: true });
console.log(`dist/index.html, code ${(statSync('dist/main.js').size / 1e6).toFixed(1)} MB, data ${(total / 1e6).toFixed(1)} MB in ${Object.values(packs).filter((p) => p.length).length} packs`);
