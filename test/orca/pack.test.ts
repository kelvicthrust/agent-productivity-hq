import { basename } from 'node:path';
import { expect, it } from 'vitest';
import { orcaBuildOptions } from '../../scripts/pack-orca.ts';

const target = 'user@sample-host.example.ts.net';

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
