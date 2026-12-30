import { basename } from 'node:path';
import { expect, it } from 'vitest';
import { orcaBuildOptions, universalManifest } from '../../scripts/pack-orca.ts';
import pkg from '../../package.json' with { type: 'json' };
import template from '../../plugins/orca-agent-productivity/manifest.json' with { type: 'json' };

const target = 'user@sample-host.example.ts.net';

it('publishes the repository at the shared version without changing folder identity', () => {
  const manifest = universalManifest();
  expect(manifest).toMatchObject({
    version: pkg.version,
    repository: 'https://github.com/kelvicthrust/agent-productivity-hq',
    main: 'universal.ts',
    id: 'agent-productivity-hq',
    capabilities: [
      { kind: 'storage:own' },
      { kind: 'secrets:own' },
      { kind: 'workspace:read' },
      { kind: 'agent:read' },
    ],
  });
  expect(manifest).not.toHaveProperty('publisher');
});

it('adds a cover and one screenshot to the universal listing only', () => {
  expect(universalManifest()).toMatchObject({
    description: expect.stringMatching(/coding agents.*token usage.*GitHub pull requests/i),
    cover: { path: 'images/hq.png', alt: expect.stringMatching(/illustrated rooms.*status/i) },
    screenshots: [
      {
        path: 'images/overview.png',
        alt: expect.stringMatching(/pull requests.*recorded tokens.*sessions/i),
      },
    ],
  });
  // Other builds publish the template as it is.
  expect(template).not.toHaveProperty('cover');
  expect(template).not.toHaveProperty('screenshots');
});

it('uses one unpinned universal build and isolates explicit legacy targets', () => {
  const universal = orcaBuildOptions([]);
  expect(universal.universal).toBe(true);
  expect(basename(universal.outDir)).toBe('orca-universal');
  expect(universal.sshTarget).toBeUndefined();
  const local = orcaBuildOptions(['--local-helper']);
  expect(basename(local.outDir)).toBe('orca');
  expect(local.sshTarget).toBeUndefined();
  const remote = orcaBuildOptions(['--ssh', target]);
  expect(basename(remote.outDir)).toBe('orca-remote');
  expect(remote.sshTarget).toBe(target);
});

it('rejects malformed and ambiguous destinations before choosing an output directory', () => {
  for (const argv of [
    ['--ssh'],
    ['--ssh', ''],
    ['--ssh', 'host'],
    ['--ssh', 'user@host.ts.net'],
    ['--ssh', 'user@host.example.com'],
    ['--ssh', target + ';exit'],
    ['--ssh', target, '--ssh', target],
    ['--shh', target],
    [target],
  ]) {
    expect(() => orcaBuildOptions(argv)).toThrow();
  }
});
