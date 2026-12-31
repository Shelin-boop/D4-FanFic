// node tools/release.mjs <folder> [name]    builds the game and writes a zip that can be given to a player
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
const [out, name = 'Tolliver-Deep'] = process.argv.slice(2); if (!out) throw new Error('where to?');
execFileSync('node', ['tools/build.mjs'], { stdio: 'inherit' });
const top = '.cache/release', dir = `${top}/Tolliver Deep`; rmSync(top, { recursive: true, force: true }); mkdirSync(`${dir}/data`, { recursive: true });
cpSync('dist/index.html', `${dir}/Tolliver Deep.html`); for (const f of ['main.js', 'vr.js']) if (existsSync('dist/' + f)) cpSync('dist/' + f, `${dir}/${f}`);
for (const f of readdirSync('dist/data')) if (f.endsWith('.js')) cpSync('dist/data/' + f, `${dir}/data/${f}`);
if (existsSync('docs/credits.md')) cpSync('docs/credits.md', `${dir}/Credits.txt`);
writeFileSync(`${dir}/Read me.txt`, ['Tolliver Deep', '', '1. Unpack the whole zip file into a folder.', '2. Open "Tolliver Deep.html" in Google Chrome (Edge works too).', '3. Click once, then choose Play.', '', 'Mouse, keyboard and gamepad work. All keys can be changed under Options.', 'The game needs no internet connection. The saved game is kept by the browser on this PC.', ''].join('\r\n'));
const zip = `${top}/${name}.zip`; execFileSync('zip', ['-r', '-q', '-6', `../../${zip}`, 'Tolliver Deep'], { cwd: top }); mkdirSync(out, { recursive: true }); cpSync(zip, `${out}/${name}.zip`);
console.log(`${out}/${name}.zip`, (statSync(zip).size / 1e6).toFixed(1) + ' MB');
