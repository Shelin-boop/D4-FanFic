// node tools/split.mjs <zip> <folder> [MB]    the same game as several ordinary zip files, for ways that refuse a large one.
// Every part unpacks into the same folder "Tolliver Deep", in any order.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { basename, resolve } from 'node:path';
const [zip, out, mb = '45'] = process.argv.slice(2); if (!zip || !out) throw new Error('which zip, and where to?');
const tmp = resolve('.cache/split'), max = +mb * 1e6; rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true }); mkdirSync(out, { recursive: true });
const files = execFileSync('unzip', ['-v', zip], { encoding: 'utf8' }).split('\n').map((l) => /^\s*(\d+)\s+\S+\s+(\d+)\s+\S+\s+\S+\s+\S+\s+\S+\s+(.+[^/])$/.exec(l)).filter(Boolean).map((m) => ({ size: +m[2], name: m[3] })).filter((f) => f.name.includes('/')).sort((a, b) => b.size - a.size);
execFileSync('unzip', ['-q', resolve(zip)], { cwd: tmp });
const parts = []; for (const f of files) { let p = parts.find((p) => p.size + f.size < max); if (!p) parts.push((p = { size: 0, names: [] })); p.size += f.size; p.names.push(f.name); }
parts.forEach((p, i) => { const to = resolve(out, `${basename(zip, '.zip')}-part-${i + 1}-of-${parts.length}.zip`); if (existsSync(to)) rmSync(to); execFileSync('zip', ['-q', '-6', to, ...p.names], { cwd: tmp }); console.log(to, (statSync(to).size / 1e6).toFixed(1) + ' MB'); });
rmSync(tmp, { recursive: true, force: true });
