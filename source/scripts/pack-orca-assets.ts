import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { InlineConfig, Plugin } from 'vite';

const client = 'host/runtime/app/dist/client/';

// Keep the panel's memory router and Orca bridge out of the HTTP dashboard.
// Vite resolves imports and lazy preloads relative to each entry point. Only
// libraries and static assets may be supplied by the browser build.
export function orcaClientAssets(panel: boolean): InlineConfig {
  const shared = (panel ? client : '') + 'assets/[name]-[hash]';
  return {
    experimental: {
      renderBuiltUrl: (_, { hostType }) => (hostType === 'css' ? { relative: true } : undefined),
    },
    build: {
      // Keep the libraries shared by both entry points readable for review.
      minify: false,
      rolldownOptions: {
        output: {
          codeSplitting: { groups: [{ name: 'libraries', test: /node_modules/ }] },
          chunkFileNames: ({ name }) =>
            name === 'libraries' || name === 'rolldown-runtime'
              ? shared + '.js'
              : 'assets/[name]-[hash].js',
          assetFileNames: shared + '[extname]',
        },
      },
    },
  };
}

// Leave host/ to the runtime packer. A filename alone isn't proof the two
// independent builds agree. Compare the full bytes before writing the manifest.
export function sharedOrcaAssets() {
  const expected = new Map<string, Buffer>();
  const plugin: Plugin = {
    name: 'hq-orca-shared-assets',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        for (const [file, output] of Object.entries(bundle)) {
          if (!file.startsWith(client + 'assets/')) continue;
          expected.set(file, Buffer.from(output.type === 'asset' ? output.source : output.code));
          delete bundle[file];
        }
      },
    },
  };
  return {
    plugin,
    verify(outDir: string) {
      if (!expected.size) throw Error('Missing shared Orca assets');
      for (const [file, bytes] of expected) {
        if (!readFileSync(join(outDir, file)).equals(bytes))
          throw Error('Different shared Orca asset: ' + file);
      }
    },
  };
}
