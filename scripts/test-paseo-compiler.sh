#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 1 || ! -f "$1" ]]; then
  echo "Usage: bash scripts/test-paseo-compiler.sh <paseo-tarball>" >&2
  exit 1
fi
if [[ $(uname -sm) != 'Darwin arm64' ]]; then
  echo "The Paseo compiler check requires Apple Silicon macOS." >&2
  exit 1
fi

paseo_version=0.20.2
paseo_sha256=126ab1f1613766ad217f3aef2b0fdb87acf060e76f2d7664d0ef1b8ec2d4f772
scratch=$(mktemp -d "${TMPDIR:-/tmp}/agent-hq-paseo-compiler.XXXXXX")
trap 'rm -rf -- "$scratch"' EXIT

archive="$scratch/Paseo.zip"
curl --fail --location --silent --show-error --retry 3 --connect-timeout 15 --max-time 180 \
  --proto '=https' --proto-redir '=https' --output "$archive" \
  "https://github.com/getpaseo/paseo/releases/download/v$paseo_version/Paseo-$paseo_version-arm64.zip"
printf '%s  %s\n' "$paseo_sha256" "$archive" | shasum -a 256 -c -
ditto -x -k "$archive" "$scratch/host"

mkdir "$scratch/plugin"
tar -xzf "$1" -C "$scratch/plugin"

# Invoke the compiler shipped with this Paseo version in its own Electron runtime.
cat > "$scratch/compile.mjs" <<'JS'
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [resources, directory, version] = process.argv.slice(2);
const compiler = join(
  resources,
  'app.asar/node_modules/@getpaseo/server/dist/server/server/plugins/compiler-build.js',
);
const { compileDirectoryPlugin } = await import(pathToFileURL(compiler).href);
const { clientBundle, serverBundle } = await compileDirectoryPlugin(directory, version);
if (!clientBundle || !serverBundle) {
  throw new Error('The Agent HQ archive must compile both client and server bundles.');
}
console.log(`Paseo ${version} compiled both Agent HQ plugin bundles.`);
JS

contents="$scratch/host/Paseo.app/Contents"
resources="$contents/Resources"
ELECTRON_RUN_AS_NODE=1 "$contents/Frameworks/Paseo Helper.app/Contents/MacOS/Paseo Helper" \
  "$resources/app.asar.unpacked/dist/daemon/node-entrypoint-runner.js" \
  node-script "$scratch/compile.mjs" "$resources" "$scratch/plugin/package" "$paseo_version"
