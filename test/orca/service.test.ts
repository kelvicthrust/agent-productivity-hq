import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { bundleOrcaService, orcaServiceEntries } from '../../scripts/pack-orca-service.ts';

const { orcaBinFiles } = createRequire(import.meta.url)('../../packages/cli/bin/runtime.js') as {
  orcaBinFiles: readonly string[];
};
const hook = 'src/server/integrations/claudeHooks/assets/claude-hook.mjs';

let app: string;
beforeEach(() => {
  app = realpathSync(mkdtempSync(join(tmpdir(), 'hq-orca-service-')));
});
afterEach(() => rmSync(app, { recursive: true, force: true }));

function write(file: string, code: string) {
  mkdirSync(dirname(join(app, file)), { recursive: true });
  writeFileSync(join(app, file), code);
}

const files = () =>
  readdirSync(join(app, 'src'), { recursive: true, encoding: 'utf8' }).filter((file) =>
    statSync(join(app, 'src', file)).isFile(),
  );

it('keeps every app module the installed bin files import as an entry', () => {
  const bin = resolve(import.meta.dirname, '../../packages/cli/bin');
  expect(orcaServiceEntries(bin, orcaBinFiles)).toEqual([
    'src/server/boot.js',
    'src/server/lib/child-environment.js',
    'src/server/lib/config.js',
    'src/server/live.js',
    'src/server/orca-channel.js',
    'src/server/paseo-channel.js',
  ]);
});

it('bundles reachable modules without moving what they locate or import', async () => {
  write('package.json', '{"type":"module"}');
  write('vendor/dep.js', "export const dep = 'vendor';");
  write(hook, "export const hook = 'hook';");
  write('src/server/lib/config.js', 'export const loadConfig = () => import.meta.dirname;');
  write('src/server/db/migrate.js', 'export const migrations = () => import.meta.dirname;');
  write(
    'src/server/collectors/live/confined.js',
    'export const ownFolder = () => import.meta.dirname;',
  );
  write('src/server/unreached.js', "export const unreached = 'unreached';");
  write(
    'src/server/boot.js',
    `import { ownFolder } from './collectors/live/confined.js';
     import { migrations } from './db/migrate.js';
     import { hook } from './integrations/claudeHooks/assets/claude-hook.mjs';
     import { loadConfig } from './lib/config.js';
     export class BootError extends Error {}
     export const boot = async () => ({
       config: loadConfig(),
       migrations: migrations(),
       own: ownFolder(),
       hook,
       dep: (await import('../../vendor/dep.js')).dep,
       error: BootError.name,
     });`,
  );

  await bundleOrcaService(app, ['src/server/boot.js', 'src/server/lib/config.js']);

  const load = (file: string) => JSON.stringify(pathToFileURL(join(app, file)).href);
  const result = JSON.parse(
    execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        `const boot = await import(${load('src/server/boot.js')});
         const config = await import(${load('src/server/lib/config.js')});
         console.log(JSON.stringify({
           names: [Object.keys(boot), Object.keys(config)],
           configEntry: config.loadConfig(),
           ...(await boot.boot()),
         }));`,
      ],
      { encoding: 'utf8' },
    ),
  );
  const { own, ...located } = result;
  expect(located).toEqual({
    names: [['BootError', 'boot'], ['loadConfig']],
    configEntry: join(app, 'src/server/lib'),
    config: join(app, 'src/server/lib'),
    migrations: join(app, 'src/server/db'),
    hook: 'hook',
    dep: 'vendor',
    error: 'BootError',
  });
  expect(statSync(own).isDirectory()).toBe(true);

  const built = files();
  expect(built).toContain('server/integrations/claudeHooks/assets/claude-hook.mjs');
  expect(built).not.toContain('server/db/migrate.js');
  expect(built).not.toContain('server/collectors/live/confined.js');
  expect(built).not.toContain('server/unreached.js');
  for (const file of built) {
    const code = readFileSync(join(app, 'src', file), 'utf8');
    expect(code).not.toContain(app);
    expect(code).not.toMatch(/hq-external:|__HQ_DIR_|unreached/);
  }
}, 30_000);

it.each(['import.meta.dirname', 'import.meta.url'])(
  'refuses an unreviewed %s and leaves the compiled modules alone',
  async (use) => {
    write(hook, '');
    write('src/server/other.js', `export const other = () => ${use};`);
    await expect(bundleOrcaService(app, ['src/server/other.js'])).rejects.toThrow(/import\.meta/);
    expect(files()).toContain('server/other.js');
  },
  30_000,
);
