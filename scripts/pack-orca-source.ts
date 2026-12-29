import { execFileSync } from 'node:child_process';
import {
  closeSync,
  constants,
  lstatSync,
  mkdirSync,
  openSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');

// First-party inputs of the bundled client. orca_archive.py accepts only this set.
const inputs = [
  'src/client/**/*.ts',
  'src/client/**/*.tsx',
  'src/client/**/*.css',
  'src/shared/**/*.ts',
  // About and Work Review import these modules from outside src/.
  'plugins/paseo-agent-productivity/shared/about.ts',
  'plugins/paseo-agent-productivity/shared/work-review-provider.ts',
  'plugins/paseo-agent-productivity/shared/report-contracts.ts',
  'index.html',
  'vite.config.ts',
  'scripts/pack-orca-assets.ts',
  'scripts/third-party-notices.ts',
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
];

// No dot files, traversal or unusual characters, as in the archive's path rules.
const safePath = /^[\w-][\w.-]*(?:\/[\w-][\w.-]*)*$/;

// Check every component so a linked file or directory cannot redirect the read.
function readSource(file: string): Buffer {
  if (!safePath.test(file)) throw Error('Unsafe Orca source path: ' + file);
  const parts = file.split('/');
  let path = root;
  for (const [index, part] of parts.entries()) {
    path = join(path, part);
    const info = lstatSync(path);
    if (!(index < parts.length - 1 ? info.isDirectory() : info.isFile()))
      throw Error('Expected a regular Orca source file: ' + file);
  }
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW);
  try {
    return readFileSync(fd);
  } finally {
    closeSync(fd);
  }
}

// Ship readable client source beside the bundle, outside host/ and the served web root.
export function copyOrcaSource(outDir: string): void {
  if (!lstatSync(outDir).isDirectory()) throw Error('Expected an Orca output directory.');
  // Git supplies tracked names only. An input that matches no tracked file fails the build.
  const files = execFileSync(
    'git',
    ['ls-files', '-z', '--error-unmatch', '--', ...inputs.map((input) => ':(glob)' + input)],
    { cwd: root, encoding: 'utf8' },
  )
    .split('\0')
    .filter(Boolean);
  const source = join(outDir, 'source');
  mkdirSync(source); // Never overlay a stale or redirected copy.
  for (const file of files) {
    const data = readSource(file);
    const destination = join(source, file);
    mkdirSync(dirname(destination), { recursive: true });
    writeFileSync(destination, data, { flag: 'wx', mode: 0o644 });
  }
}
