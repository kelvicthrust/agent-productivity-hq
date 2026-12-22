import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build } from 'vite';
import pkg from '../package.json' with { type: 'json' };
import { validateSshTarget } from '../src/shared/orca-request.ts';

const { version } = pkg;
const root = resolve(import.meta.dirname, '..');
const plugin = join(root, 'plugins/orca-agent-productivity');

export function orcaBuildOptions(args: string[]) {
  if (!args.length) return { outDir: join(root, 'dist/orca') };
  if (args.length !== 2 || args[0] !== '--ssh' || !args[1]) {
    throw new Error('Usage: pnpm pack:orca [--ssh user@machine.tailnet.ts.net]');
  }
  return { outDir: join(root, 'dist/orca-remote'), sshTarget: validateSshTarget(args[1]) };
}

export async function packOrca(outDir: string, sshTarget?: string) {
  const target = sshTarget === undefined ? '' : validateSshTarget(sshTarget);
  // Only the worker needs the account name. The panel displays the pinned host, even offline.
  const host = target.slice(target.indexOf('@') + 1);
  const manifest = JSON.parse(readFileSync(join(plugin, 'manifest.json'), 'utf8'));
  if (host) manifest.description = `Open Agent Productivity HQ on ${host} over SSH.`;
  let worker = readFileSync(join(plugin, 'worker.ts'), 'utf8');
  for (const [marker, value] of [
    ["'__HQ_VERSION__'", version],
    ["'__HQ_SSH_TARGET__'", target],
    ["'../../src/shared/orca-request.ts'", './orca-request.ts'],
  ] as const) {
    if (!worker.includes(marker)) throw new Error(`Missing HQ worker marker: ${marker}`);
    worker = worker.replaceAll(marker, () => JSON.stringify(value));
  }

  // Use the dashboard's production build and license notices, with all URLs local to the panel.
  await build({
    root,
    mode: 'orca',
    base: './',
    define: { __HQ_ORCA_HOST__: JSON.stringify(host) },
    logLevel: 'warn',
    build: { outDir, sourcemap: false },
  });
  copyFileSync(join(root, 'LICENSE'), join(outDir, 'LICENSE'));
  copyFileSync(join(root, 'src/shared/orca-request.ts'), join(outDir, 'orca-request.ts'));
  writeFileSync(join(outDir, 'worker.ts'), worker);
  writeFileSync(
    join(outDir, 'orca-plugin.json'),
    JSON.stringify({ ...manifest, version }, null, 2) + '\n',
  );
}

if (import.meta.main) {
  const { outDir, sshTarget } = orcaBuildOptions(process.argv.slice(2));
  await packOrca(outDir, sshTarget);
}
