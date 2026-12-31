// Bundles and runs the tests. npm test runs all, npm test -- laundry only test/laundry.test.ts.
// Other arguments go to node, for example --test-name-pattern=puzzle
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
const args = process.argv.slice(2), names = args.filter((a) => !a.startsWith('-')), rest = args.filter((a) => a.startsWith('-'));
const files = readdirSync('test').filter((f) => f.endsWith('.test.ts') && (!names.length || names.some((n) => f.startsWith(n))));
if (!files.length) { console.error('no such test: ' + names.join(' ')); process.exit(1); }
await build({ entryPoints: files.map((f) => 'test/' + f), bundle: true, platform: 'node', format: 'cjs', outdir: '.cache/test', logLevel: 'error' });
process.exit(spawnSync(process.execPath, ['--test', '--test-reporter=spec', ...rest, ...files.map((f) => '.cache/test/' + f.replace('.ts', '.js'))], { stdio: 'inherit' }).status ?? 1);
