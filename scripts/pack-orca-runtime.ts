import { execFileSync } from 'node:child_process';
import {
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { createRequire, isBuiltin } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { build } from 'vite';
import { orcaClientAssets } from './pack-orca-assets.ts';
import { bundleOrcaService, orcaServiceEntries } from './pack-orca-service.ts';
import pkg from '../package.json' with { type: 'json' };
import { listMigrations } from '../src/server/db/migrate.ts';
import {
  nunitoNoticeFile,
  packageNotices,
  playpenNoticeFile,
  thirdPartyNoticesFile,
} from './third-party-notices.ts';

const root = resolve(import.meta.dirname, '..');
const { orcaBinFiles, orcaPackageName, orcaPayloadDigest } = createRequire(import.meta.url)(
  '../packages/cli/bin/runtime.js',
) as {
  orcaBinFiles: readonly string[];
  orcaPackageName: string;
  orcaPayloadDigest(root: string): string;
};

// Third-party JS is bundled apart from the server, sharing one graph across all entries.
const entries = new Map([
  ['@hono/node-server', 'node-server'],
  ['hono', 'hono'],
  ['hono/body-limit', 'body-limit'],
  ['hono/cookie', 'cookie'],
  ['hono/http-exception', 'http-exception'],
  ['zod', 'zod'],
  ['@getpaseo/client', 'paseo'],
  ['@getpaseo/client/internal/daemon-client', 'daemon-client'],
  ['@getpaseo/client/node', 'paseo-node'],
]);

async function bundleVendor(vendor: string) {
  const inputs = new Map<string, string>();
  const input: Record<string, string> = {};
  for (const [specifier, name] of entries) {
    const path = join(root, `hq-orca-${name}.virtual.js`);
    input[name] = path;
    inputs.set(path, `export * from ${JSON.stringify(specifier)};`);
  }
  const packages = new Set<string>();
  await build({
    root,
    configFile: false,
    envDir: false,
    logLevel: 'warn',
    publicDir: false,
    ssr: { noExternal: true },
    // ws has optional native accelerators. Always compile its portable paths.
    define: {
      'process.env.WS_NO_BUFFER_UTIL': '"1"',
      'process.env.WS_NO_UTF_8_VALIDATE': '"1"',
    },
    build: {
      ssr: true,
      outDir: vendor,
      emptyOutDir: false,
      target: 'es2023',
      // Keep the third-party implementation readable in the tagged plugin.
      minify: false,
      sourcemap: false,
      rolldownOptions: {
        input,
        preserveEntrySignatures: 'strict',
        output: {
          format: 'es',
          entryFileNames: '[name].js',
          chunkFileNames: 'shared-[hash].js',
          // CommonJS dependencies may still require Node builtins. Do not
          // search the installed host's ancestors for any optional modules.
          banner:
            'const require = id => { const mod = process.getBuiltinModule(id);' +
            'if (!mod) throw Error("Unknown Orca vendor module"); return mod; };',
        },
      },
    },
    plugins: [
      {
        name: 'hq-orca-vendor',
        enforce: 'pre',
        resolveId: (id) => (inputs.has(id) ? id : undefined),
        load: (id) => inputs.get(id),
        generateBundle(_, bundle) {
          for (const entry of Object.values(bundle)) {
            if (entry.type !== 'chunk') throw new Error('Unexpected Orca vendor asset.');
            for (const id of [...entry.imports, ...entry.dynamicImports]) {
              if (!isBuiltin(id) && !Object.hasOwn(bundle, id))
                throw new Error(`Unbundled Orca dependency: ${id}`);
            }
            for (const id of entry.moduleIds) {
              if (id.startsWith('\0')) continue;
              const directory = /^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(id)?.[1];
              if (directory) packages.add(directory);
            }
          }
        },
      },
    ],
  });
  const notices = packageNotices(packages);
  for (const name of ['@getpaseo/client', '@hono/node-server', 'hono', 'zod'] as const) {
    if (!notices.includes(`## ${name}@${pkg.dependencies[name]} (`))
      throw new Error(`Missing pinned Orca vendor package: ${name}`);
  }
  return notices;
}

// Link module specifiers, including Paseo's three lazy imports, and disable
// the subscription endpoint in the embedded service's network allowlist.
// Never allow an unknown package to resolve from an ancestor of the installed host.
function linkServerModule(path: string, vendor: string) {
  let code = readFileSync(path, 'utf8');
  const source = ts.createSourceFile(path, code, ts.ScriptTarget.Latest);
  const edits: { start: number; end: number; text: string }[] = [];
  const network = path === join(dirname(vendor), 'src/server/lib/net.js');
  let disabled = false;
  function visit(node: ts.Node) {
    if (
      network &&
      ts.isVariableDeclaration(node) &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'CLAUDE_PLAN_LIMITS_URL' &&
      node.initializer &&
      ts.isStringLiteral(node.initializer)
    ) {
      // A normalized string URL can never match null.
      edits.push({
        start: node.initializer.getStart(source),
        end: node.initializer.end,
        text: 'null',
      });
      disabled = true;
    }
    let specifier: ts.Expression | undefined;
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      specifier = node.moduleSpecifier;
    } else if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) {
      specifier = node.arguments[0];
    }
    if (specifier) {
      if (!ts.isStringLiteral(specifier)) throw new Error('Computed Orca server import.');
      const id = specifier.text;
      if (isBuiltin(id)) return;
      if (id.startsWith('./') || id.startsWith('../')) {
        const target = resolve(dirname(path), id);
        if (!target.startsWith(join(dirname(vendor), 'src') + '/') || !lstatSync(target).isFile())
          throw new Error(`Invalid Orca server import: ${id}`);
        return;
      }
      const name = entries.get(id);
      const file = id === '@napi-rs/keyring' ? 'keychain.mjs' : name && name + '.js';
      if (!file || !lstatSync(join(vendor, file)).isFile())
        throw new Error(`Unexpected Orca server dependency: ${id}`);
      edits.push({
        start: specifier.getStart(source),
        end: specifier.end,
        text: JSON.stringify(relative(dirname(path), join(vendor, file))),
      });
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  if (network && !disabled) throw Error('Could not disable the Orca Claude plan endpoint');
  if (!edits.length) return;
  for (const { start, end, text } of edits.reverse()) {
    code = code.slice(0, start) + text + code.slice(end);
  }
  writeFileSync(path, code);
}

function copy(file: string, destination: string) {
  mkdirSync(dirname(destination), { recursive: true });
  writeFileSync(destination, readFileSync(join(root, file)), { flag: 'wx', mode: 0o644 });
}

export async function packOrcaRuntime(outDir: string): Promise<void> {
  const host = resolve(outDir, 'host');
  const app = join(host, 'runtime/app');
  const vendor = join(app, 'vendor');
  // The panel build owns outDir. Never overlay a stale, redirected or partial host.
  if (!lstatSync(outDir).isDirectory()) throw new Error('Expected an Orca output directory.');
  mkdirSync(host, { mode: 0o700 });
  const assets = orcaClientAssets(false);
  await build({
    root,
    ...assets,
    configFile: join(root, 'vite.config.ts'),
    configLoader: 'runner',
    mode: 'production',
    base: '/',
    envDir: false,
    logLevel: 'warn',
    build: {
      ...assets.build,
      outDir: join(app, 'dist/client'),
      sourcemap: false,
      emptyOutDir: false,
    },
  });

  execFileSync(
    process.execPath,
    [
      join(root, 'node_modules/typescript/bin/tsc'),
      '-p',
      'tsconfig.paseo.json',
      '--removeComments',
      '--outDir',
      app,
    ],
    { cwd: root, stdio: 'inherit' },
  );
  const notices = await bundleVendor(vendor);
  copy('plugins/orca-agent-productivity/keychain.mjs', join(vendor, 'keychain.mjs'));
  // Remove the reader and network client even if another dashboard connects.
  // The link pass below rejects dangling imports.
  const plan = join(app, 'src/server/integrations/claudePlan');
  renameSync(join(plan, 'orca.js'), join(plan, 'index.js'));
  for (const name of ['credentials', 'usage']) unlinkSync(join(plan, name + '.js'));
  // Retain cleanup without the legacy installer or chained status-line script.
  const capture = join(app, 'src/server/integrations/claudeCapture');
  renameSync(join(capture, 'orca.js'), join(capture, 'index.js'));
  for (const name of ['apply', 'health', 'plan', 'wrapper'])
    unlinkSync(join(capture, name + '.js'));
  const hook = 'src/server/integrations/claudeHooks/assets/claude-hook.mjs';
  copy(hook, join(app, hook));
  const src = join(app, 'src');
  for (const file of readdirSync(src, { recursive: true, encoding: 'utf8' })) {
    if (file.endsWith('.js')) linkServerModule(join(src, file), vendor);
  }
  await bundleOrcaService(app, orcaServiceEntries(join(root, 'packages/cli/bin'), orcaBinFiles));
  const migrations = 'src/server/db/migrations';
  for (const { file } of listMigrations(join(root, migrations))) {
    copy(join(migrations, file), join(app, migrations, file));
  }

  for (const file of orcaBinFiles) copy(join('packages/cli/bin', file), join(host, 'bin', file));
  copy('LICENSE', join(host, 'LICENSE'));
  writeFileSync(
    join(app, 'package.json'),
    JSON.stringify({ name: 'agent-productivity', version: pkg.version, type: 'module' }),
  );
  writeFileSync(
    join(host, thirdPartyNoticesFile),
    [
      'Third-party notices for the Agent Productivity HQ Orca host',
      `Dashboard libraries: runtime/app/dist/client/${thirdPartyNoticesFile}`,
      `Nunito license: runtime/app/dist/client/${nunitoNoticeFile}`,
      `Playpen Sans license: runtime/app/dist/client/${playpenNoticeFile}`,
      '',
      notices,
      '',
    ].join('\n'),
  );
  const manifest = {
    name: orcaPackageName,
    version: pkg.version,
    private: true,
    type: 'module',
    license: pkg.license,
    payloadSha256: orcaPayloadDigest(host),
  };
  writeFileSync(join(host, 'package.json'), JSON.stringify(manifest, null, 2) + '\n', {
    flag: 'wx',
  });
}
