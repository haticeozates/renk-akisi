// Compiles the level generator to CommonJS in node_modules/.tmp and runs it.
// Uses only the TypeScript compiler already in devDependencies; no network.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'node_modules/.tmp/levelgen');
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'package.json'), '{"type":"commonjs"}\n');
execFileSync(process.execPath, [join(root, 'node_modules/typescript/bin/tsc'), '-p', join(root, 'tsconfig.scripts.json')], { stdio: 'inherit' });
const which = process.argv[2] === 'flow' ? 'generate-flow-pack' : 'generate-classic-pack';
process.argv[2] = root;
createRequire(import.meta.url)(join(out, `scripts/${which}.js`));
