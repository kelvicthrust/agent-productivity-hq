import { mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { isBuiltin } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import ts from 'typescript';
import { build } from 'vite';

// Compacts the compiled and linked Orca service into a few readable modules.

// These locate packaged files from their own folder, so bundled code must keep
// naming the folder each one was compiled into.
const relocated = new Set([
  'src/server/boot.js',
  'src/server/db/migrate.js',
  'src/server/integrations/claudeHooks/index.js',
  'src/server/lib/config.js',
]);
// This only probes a real folder of the program. Its compiled folder is gone
// after bundling, so it must keep naming the folder of the file it lands in.
const chunkLocal = 'src/server/collectors/live/confined.js';
// Claude Code runs this by path and the service imports it, so it stays a file.
const hook = 'src/server/integrations/claudeHooks/assets/claude-hook.mjs';
const external = 'hq-external:';

/** The app modules the installed bin files import. Their paths and exports must survive. */
export function orcaServiceEntries(bin: string, files: readonly string[]): string[] {
  const prefix = '../runtime/app/';
  const entries = new Set<string>();
  for (const file of files) {
    const code = readFileSync(join(bin, file), 'utf8');
    for (const { fileName } of ts.preProcessFile(code, true, true).importedFiles) {
      if (fileName.startsWith(prefix)) entries.add(fileName.slice(prefix.length));
    }
  }
  return [...entries].sort();
}

/**
 * Replaces `app/src` with what `entries` can reach, keeping the hook script.
 * The vendor files stay external. Other files under `src` are dropped, so copy
 * data such as migrations afterwards.
 */
export async function bundleOrcaService(app: string, entries: readonly string[]): Promise<void> {
  const root = realpathSync(app);
  const inApp = (path: string) => relative(root, path);
  const folders: string[] = [];
  const result = await build({
    root,
    configFile: false,
    envDir: false,
    logLevel: 'warn',
    publicDir: false,
    ssr: { noExternal: true },
    build: {
      ssr: true,
      write: false,
      target: 'esnext',
      minify: false,
      sourcemap: false,
      rolldownOptions: {
        cwd: root,
        input: Object.fromEntries(
          entries.map((entry) => [entry.slice('src/'.length, -'.js'.length), join(root, entry)]),
        ),
        preserveEntrySignatures: 'strict',
        output: {
          format: 'es',
          keepNames: true,
          entryFileNames: '[name].js',
          // No hashes, so each file name is final when its paths are rewritten.
          chunkFileNames: 'server/chunks/[name].js',
        },
      },
    },
    plugins: [
      {
        name: 'hq-orca-service',
        enforce: 'pre',
        resolveId(id, importer) {
          if (!importer || !inApp(importer).startsWith('src/')) return;
          if (isBuiltin(id)) return { id, external: true };
          // The link pass has already made every other specifier relative.
          if (!id.startsWith('./') && !id.startsWith('../'))
            throw new Error(`Unlinked Orca service import: ${id}`);
          const target = inApp(resolve(dirname(importer), id));
          if (target === hook || target.startsWith('vendor/'))
            return { id: external + target, external: true };
          if (!target.startsWith('src/')) throw new Error(`Invalid Orca service import: ${id}`);
          return join(root, target);
        },
        transform(code, id) {
          const module = inApp(id);
          if (!module.startsWith('src/')) return;
          const source = ts.createSourceFile(id, code, ts.ScriptTarget.Latest, true);
          const edits: { start: number; end: number; text: string }[] = [];
          function visit(node: ts.Node) {
            if (ts.isMetaProperty(node) && node.keywordToken === ts.SyntaxKind.ImportKeyword) {
              const use = node.parent;
              if (
                !ts.isPropertyAccessExpression(use) ||
                use.name.text !== 'dirname' ||
                (module !== chunkLocal && !relocated.has(module))
              )
                throw new Error(`Unreviewed import.meta in Orca service module: ${module}`);
              if (module !== chunkLocal) {
                const text = `__HQ_DIR_${folders.push(dirname(module)) - 1}__`;
                edits.push({ start: use.getStart(source), end: use.end, text });
              }
            }
            ts.forEachChild(node, visit);
          }
          visit(source);
          if (!edits.length) return;
          for (const { start, end, text } of edits.reverse()) {
            code = code.slice(0, start) + text + code.slice(end);
          }
          return { code, map: null };
        },
        renderChunk(code, chunk) {
          const from = join('src', dirname(chunk.fileName));
          return code
            .replace(/(["'])hq-external:([^"']+)\1/g, (_, _quote, target: string) => {
              const path = relative(from, target);
              return JSON.stringify(path.startsWith('.') ? path : './' + path);
            })
            .replace(
              /__HQ_DIR_(\d+)__/g,
              (_, index) =>
                'globalThis.process.getBuiltinModule("node:path").join(import.meta.dirname, ' +
                `${JSON.stringify(relative(from, folders[Number(index)]!))})`,
            );
        },
        generateBundle(_, bundle) {
          for (const output of Object.values(bundle)) {
            if (output.type !== 'chunk') throw new Error('Unexpected Orca service asset.');
            for (const id of [...output.imports, ...output.dynamicImports]) {
              if (!isBuiltin(id) && !id.startsWith(external) && !Object.hasOwn(bundle, id))
                throw new Error(`Unbundled Orca service dependency: ${id}`);
            }
          }
        },
      },
    ],
  });
  const [built] = [result].flat();
  if (!built || !('output' in built)) throw new Error('Expected one Orca service build.');

  const script = readFileSync(join(root, hook));
  rmSync(join(root, 'src'), { recursive: true });
  const emit = (file: string, data: string | Buffer) => {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), data, { flag: 'wx', mode: 0o644 });
  };
  emit(hook, script);
  for (const output of built.output) {
    if (output.type === 'chunk') emit(join('src', output.fileName), output.code);
  }
}
