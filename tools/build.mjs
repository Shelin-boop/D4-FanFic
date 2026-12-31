// Bundles the game. node tools/build.mjs [--dev]  ->  dist/
import { build } from 'esbuild';
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const dev = process.argv.includes('--dev');
mkdirSync('dist/assets', { recursive: true });
const common = { bundle: true, format: 'iife', target: 'chrome120', legalComments: 'none', minify: !dev, sourcemap: dev ? 'inline' : false, logLevel: 'error', define: { DEV: String(dev) }, ...(process.env.ENGINE_DEBUG ? { alias: { playcanvas: './node_modules/playcanvas/build/playcanvas.dbg.mjs' } } : {}) };
if (dev) {
  await build({ ...common, entryPoints: ['src/dev.ts'], outfile: 'dist/dev.js' });
  writeFileSync('dist/dev.html', '<!doctype html><meta charset=utf-8><style>html,body,canvas{margin:0;width:100%;height:100%;display:block;background:#000}</style><canvas id=c></canvas><script src=dev.js></script>');
}
// name in the page -> file
const data = new Map([['arrivals.light.gz', 'assets/arrivals.light.gz'], ...readdirSync('assets/surfaces').map((f) => [f, 'assets/surfaces/' + f]), ...readdirSync('assets/sounds').flatMap((d) => readdirSync('assets/sounds/' + d).map((f) => [f, `assets/sounds/${d}/${f}`]))]);
if (dev) for (const [name, path] of data) copyFileSync(path, 'dist/assets/' + name);
if (existsSync('src/main.ts')) {
  const r = await build({ ...common, entryPoints: ['src/main.ts'], write: false });
  const css = readFileSync('src/ui/style.css', 'utf8'), html = readFileSync('src/index.html', 'utf8');
  const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const embedded = [...data].map(([name, path]) => `<script type="application/octet-stream" id="${name}">${readFileSync(path).toString('base64')}</script>`).join('\n');
  // one self-contained page: open it from disk, no server needed
  const page = html.replace('/*CSS*/', () => css).replace('<!--DATA-->', () => embedded).replace('<!--JS-->', () => `<script>${js}</script>`);
  writeFileSync('dist/index.html', page);
  console.log(`dist/index.html ${(page.length / 1e6).toFixed(1)} MB`);
}
