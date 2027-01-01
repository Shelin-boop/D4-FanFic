// node tools/release.mjs <folder> [name]    builds the game and writes a zip that can be given to a player
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
const [out, name = 'Tolliver-Deep'] = process.argv.slice(2); if (!out) throw new Error('where to?');
execFileSync('node', ['tools/build.mjs'], { stdio: 'inherit' });
const HEADSET = ['Headset version (Quest or SteamVR, standing)', '',
  'The same eight chapters at half speed, with weak machines and Biscuit as a second pilot. It has its own saved game.', 'It was only tried in a simulated headset so far. Clear 2 m of floor, start with ten minutes, and take the headset off at once if you feel unwell.', '',
  '1. Start SteamVR on the PC. With a Quest: open Steam Link in the headset and connect to the PC, that starts SteamVR.', '2. In SteamVR, open Settings, OpenXR, and make SteamVR the active OpenXR runtime.', '3. Open "vr.html" in Google Chrome, or choose "Headset version" in the title menu. Other browsers may not work.', '4. Wait for "The headset is ready", press the button, allow the headset if Chrome asks, and put it on.', '',
  'If nothing happens after step 4, close the page and start "Headset version with server.cmd". It opens the same page through a small server that only this PC can reach.', '',
  'Left stick: fly. Right stick: turn, up and down. Your hand aims, the trigger fires. Let go of both sticks and the ship stops.', 'Click the left stick and Biscuit flies. Y pauses, holding Y puts you back into the middle of the bridge.', ''];
const top = '.cache/release', dir = `${top}/Tolliver Deep`; rmSync(top, { recursive: true, force: true }); mkdirSync(`${dir}/data`, { recursive: true });
cpSync('dist/index.html', `${dir}/Tolliver Deep.html`); for (const f of ['main.js', 'vr.js']) if (existsSync('dist/' + f)) cpSync('dist/' + f, `${dir}/${f}`);
// headset version: its page, and a small server for the case that Chrome does not start it from disk
const xr = existsSync('dist/vr.html'); if (xr) { writeFileSync(`${dir}/vr.html`, readFileSync('dist/vr.html', 'utf8').replace('<head>', '<head><script>window.FLAT = "Tolliver Deep.html"</script>')); for (const [f, to] of [['server.ps1', 'data/'], ['Headset version with server.cmd', '']]) cpSync('src/xr/start/' + f, `${dir}/${to}${f}`); }
for (const f of readdirSync('dist/data')) if (f.endsWith('.js')) cpSync('dist/data/' + f, `${dir}/data/${f}`);
if (existsSync('docs/credits.md')) cpSync('docs/credits.md', `${dir}/Credits.txt`);
writeFileSync(`${dir}/Read me.txt`, ['Tolliver Deep', '', '1. Unpack the whole zip file into a folder.', '2. Open "Tolliver Deep.html" in Google Chrome (Edge works too).', '3. Click once, then choose Play.', '', 'Mouse, keyboard and gamepad work. All keys can be changed under Options.', 'Every chapter prepares the graphics card the first time it is started. The loading screen counts the steps, this can take a little while.', 'The game needs no internet connection. The saved game is kept by the browser on this PC.', '', ...(xr ? HEADSET : [])].join('\r\n'));
const zip = `${top}/${name}.zip`; execFileSync('zip', ['-r', '-q', '-6', `../../${zip}`, 'Tolliver Deep'], { cwd: top }); mkdirSync(out, { recursive: true }); cpSync(zip, `${out}/${name}.zip`);
console.log(`${out}/${name}.zip`, (statSync(zip).size / 1e6).toFixed(1) + ' MB');
