// Bundles and runs the tests. npm test runs all, npm test -- laundry only test/laundry.test.ts.
// Other arguments go to node, for example --test-name-pattern=puzzle
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
const args = process.argv.slice(2), names = args.filter((a) => !a.startsWith('-')), rest = args.filter((a) => a.startsWith('-'));
const files = readdirSync('test').filter((f) => f.endsWith('.test.ts') && (!names.length || names.some((n) => f.startsWith(n))));
if (!files.length) { console.error('no such test: ' + names.join(' ')); process.exit(1); }
await build({ entryPoints: files.map((f) => 'test/' + f), bundle: true, platform: 'node', format: 'cjs', outdir: '.cache/test', logLevel: 'error' });
const run = (list, env, more = []) => spawnSync(process.execPath, ['--test', '--test-reporter=spec', ...rest, ...more, ...list.map((f) => '.cache/test/' + f.replace('.ts', '.js'))], { stdio: 'inherit', env: { ...process.env, ...env } }).status ?? 1;
let bad = run(files, { TIMES: files.length > 1 ? '0' : '1' });
// Several files at once slow each other down, so the time per step is measured afterwards, one file after the other.
const timed = files.filter((f) => /^(arrivals|orchard|laundry|cold|baths|switchboard|black|haul|machines|gadgets|props)\./.test(f));
if (files.length > 1 && timed.length && !rest.length) bad = run(timed, { TIMES: '1' }, ['--test-concurrency=1', '--test-name-pattern=can be finished, Regular|every machine can be beaten|cost little time|clears the room']) || bad;
process.exit(bad);
