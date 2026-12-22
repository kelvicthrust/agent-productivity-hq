import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import pkg from '../package.json' with { type: 'json' };

const { version } = pkg;
const root = resolve(import.meta.dirname, '..');
const plugin = join(root, 'plugins/orca-agent-productivity');

export async function packOrca(outDir: string) {
  const manifest = JSON.parse(readFileSync(join(plugin, 'manifest.json'), 'utf8'));
  const worker = readFileSync(join(plugin, 'worker.ts'), 'utf8');
  if (!worker.includes('__HQ_VERSION__')) throw new Error('Missing HQ worker version marker.');

  // Use the dashboard's production build and license notices, with all URLs local to the panel.
  await build({
    root,
    mode: 'orca',
    base: './',
    logLevel: 'warn',
    build: { outDir, sourcemap: false },
  });
  copyFileSync(join(root, 'LICENSE'), join(outDir, 'LICENSE'));
  writeFileSync(join(outDir, 'worker.ts'), worker.replaceAll('__HQ_VERSION__', version));
  writeFileSync(
    join(outDir, 'orca-plugin.json'),
    JSON.stringify({ ...manifest, version }, null, 2) + '\n',
  );
}

if (import.meta.main) await packOrca(join(root, 'dist/orca'));
