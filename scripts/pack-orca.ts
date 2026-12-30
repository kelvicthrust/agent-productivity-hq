import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build, type Plugin } from 'vite';
import { orcaClientAssets, sharedOrcaAssets } from './pack-orca-assets.ts';
import { copyOrcaSource } from './pack-orca-source.ts';
import pkg from '../package.json' with { type: 'json' };
import template from '../plugins/orca-agent-productivity/manifest.json' with { type: 'json' };
import { validateSshTarget } from '../src/shared/orca-request.ts';

const { version } = pkg;
const root = resolve(import.meta.dirname, '..');
const plugin = join(root, 'plugins/orca-agent-productivity');

// Orca listing images for the universal build. orca_archive.py accepts only these paths.
const media = {
  cover: {
    path: 'images/hq.png',
    alt: 'Agent HQ illustrated rooms showing each agent and its status.',
  },
  screenshots: [
    {
      path: 'images/overview.png',
      alt: 'Agent HQ overview of pull requests, recorded tokens and sessions.',
    },
  ],
};

// Orca derives the publisher from Git or the catalog. A literal publisher
// would also rename existing folder installs and strand their private storage.
export function universalManifest() {
  return {
    ...template,
    version,
    repository: 'https://github.com/kelvicthrust/agent-productivity-hq',
    description:
      'See which coding agents need your input, track token usage and review merged GitHub pull requests across this Mac and paired hosts. A verified viewer on your Tailscale account can automatically gain full dashboard access.',
    main: 'universal.ts',
    engines: { orca: '>=1.4.316' },
    capabilities: [
      { kind: 'storage:own' },
      { kind: 'secrets:own' },
      { kind: 'workspace:read' },
      { kind: 'agent:read' },
    ],
    contributes: {
      ...template.contributes,
      statusBarItems: [{ id: 'sharing', text: 'Agent HQ', icon: 'activity' }],
    },
    ...media,
  };
}

export function orcaBuildOptions(args: string[]) {
  if (!args.length) return { outDir: join(root, 'dist/orca-universal'), universal: true };
  if (args.length === 1 && args[0] === '--local-helper') return { outDir: join(root, 'dist/orca') };
  if (args.length !== 2 || args[0] !== '--ssh' || !args[1]) {
    throw new Error('Usage: pnpm pack:orca [--local-helper | --ssh user@machine.tailnet.ts.net]');
  }
  return { outDir: join(root, 'dist/orca-remote'), sshTarget: validateSshTarget(args[1]) };
}

export async function packOrca(outDir: string, sshTarget?: string, universal = false) {
  if (universal && sshTarget !== undefined)
    throw Error('A universal build cannot have a pinned SSH target');
  const target = sshTarget === undefined ? '' : validateSshTarget(sshTarget);
  // Only the worker needs the account name. The panel displays the pinned host, even offline.
  const host = target.slice(target.indexOf('@') + 1);
  const manifest = universal ? universalManifest() : { ...template, version };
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

  const shared = universal ? sharedOrcaAssets() : undefined;
  await buildOrcaPanel(outDir, host, universal, shared?.plugin);
  copyFileSync(join(root, 'LICENSE'), join(outDir, 'LICENSE'));
  copyFileSync(join(root, 'src/shared/orca-request.ts'), join(outDir, 'orca-request.ts'));
  copyFileSync(join(plugin, 'node-executable.ts'), join(outDir, 'node-executable.ts'));
  writeFileSync(join(outDir, 'worker.ts'), worker);
  if (universal) {
    copyFileSync(join(plugin, 'README.md'), join(outDir, 'README.md'));
    mkdirSync(join(outDir, 'images'), { recursive: true });
    for (const { path } of [media.cover, ...media.screenshots]) {
      copyFileSync(join(plugin, path), join(outDir, path));
    }
    for (const name of [
      'universal',
      'orca-agents',
      'automatic-host',
      'enrollment',
      'verification-route',
      'data-host',
      'viewer',
      'viewer-pins',
      'machines',
      'daily-summary',
      'startup',
      'private-route',
      'panel-handler',
      'browser-handoff',
      'discovery',
      'selection',
      'device',
      'remote-session',
      'request-grant',
      'viewer-identity',
      'remembered-access',
    ]) {
      const file = name + '.ts';
      const code = readFileSync(join(plugin, file), 'utf8')
        .replaceAll('../../src/shared/orca-request.ts', './orca-request.ts')
        .replaceAll("'__HQ_VERSION__'", JSON.stringify(version));
      writeFileSync(join(outDir, file), code);
    }
    const { packOrcaRuntime } = await import('./pack-orca-runtime.ts');
    await packOrcaRuntime(outDir);
    copyOrcaSource(outDir);
    shared?.verify(outDir);
  }
  writeFileSync(join(outDir, 'orca-plugin.json'), JSON.stringify(manifest, null, 2) + '\n');
}

export async function buildOrcaPanel(outDir: string, host = '', universal = true, share?: Plugin) {
  // Use the dashboard's production build and license notices, with all URLs local to the panel.
  const assets = universal ? orcaClientAssets(true) : {};
  await build({
    ...assets,
    plugins: share ? [share] : [],
    root,
    mode: 'orca',
    base: './',
    define: { __HQ_ORCA_HOST__: JSON.stringify(host), __HQ_UNIVERSAL__: JSON.stringify(universal) },
    logLevel: 'warn',
    build: { ...assets.build, outDir, sourcemap: false },
  });
}

if (import.meta.main) {
  const { outDir, sshTarget, universal } = orcaBuildOptions(process.argv.slice(2));
  await packOrca(outDir, sshTarget, universal);
}
