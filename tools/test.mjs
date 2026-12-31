// Bundles and runs every test/*.test.ts file. Extra arguments go to node, for example --test-name-pattern=puzzle
import { build } from 'esbuild';
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
const files = readdirSync('test').filter((f) => f.endsWith('.test.ts'));
await build({ entryPoints: files.map((f) => 'test/' + f), bundle: true, platform: 'node', format: 'cjs', outdir: '.cache/test', logLevel: 'error' });
process.exit(spawnSync(process.execPath, ['--test', '--test-reporter=spec', ...process.argv.slice(2), ...files.map((f) => '.cache/test/' + f.replace('.ts', '.js'))], { stdio: 'inherit' }).status ?? 1);
