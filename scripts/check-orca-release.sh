#!/usr/bin/env bash
set -euo pipefail

# Exercise an already built release. Only --smoke executes the embedded service.
if [[ $# != 4 || ( "$4" != --offline && "$4" != --smoke ) ]]; then
  echo "Usage: bash scripts/check-orca-release.sh <zip> <built-folder> <Orca.app> --offline|--smoke" >&2
  exit 1
fi
archive=$1
source_dir=$2
app=$3
cli="$app/Contents/Resources/bin/orca"
version=$(node scripts/check-release-version.ts)
scratch=$(mktemp -d "${TMPDIR:-/tmp}/hq-orca-release.XXXXXX")
trap 'rm -rf -- "$scratch"' EXIT
plugin="$scratch/Agent-HQ"

python3 scripts/orca_archive.py unpack "$archive" "$plugin" "$version"
diff -qr "$source_dir" "$plugin"
# Require the complete tagged source even though the extractor also supports
# earlier releases. Compare against the checkout, independently of the ZIP.
node --input-type=module -e "import {copyOrcaSource} from './scripts/pack-orca-source.ts'; copyOrcaSource(process.argv[1])" "$scratch"
diff -qr "$scratch/source" "$plugin/source"
"$cli" plugin validate "$plugin" --json > "$scratch/validate.json"
"$cli" plugin inspect "$plugin" --json > "$scratch/inspect.json"

# Check what a directory installation would get from Git, including files
# normally ignored by a checkout. Never add a remote or publish this fixture.
git init --quiet -b main "$plugin"
# No detached maintenance may still write to this disposable repository at teardown.
git -C "$plugin" config maintenance.auto false
git -C "$plugin" config gc.auto 0
git -C "$plugin" add --force -- .
git -C "$plugin" -c user.name="Orca validation" -c user.email="test@example.invalid" \
  -c commit.gpgsign=false commit --quiet -m "Offline validation of Agent HQ $version"
"$cli" plugin release-entry "$plugin" --json > "$scratch/entry.json"
node --input-type=module - "$scratch" "$version" "$(git -C "$plugin" rev-parse HEAD)" <<'JS'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
const [dir,version,commit] = process.argv.slice(2)
function result(name) {
  const data = JSON.parse(readFileSync(join(dir,name+'.json'),'utf8'))
  assert.equal(data.ok,true)
  return data.result
}
assert.equal(result('validate').valid,true)
const inspected=result('inspect')
assert.equal(inspected.valid,true)
assert.equal(inspected.plugin.pluginKey,'local.agent-productivity-hq')
const {entry}=result('entry')
assert.equal(entry.version,version)
assert.equal(entry.commit,commit)
assert.match(entry.contentHash,/^[a-f0-9]{64}$/)
assert.equal(entry.contentHash,inspected.contentHash)
assert.equal(entry.minimumOrca,'1.4.316')
assert.equal(entry.execution,'trusted-worker')
assert.deepEqual(entry.capabilities.sort(),['agent:read','secrets:own','storage:own','workspace:read'])
console.log('Verified Agent HQ',version,entry.contentHash)
JS

if [[ "$4" == --smoke ]]; then
  pnpm test:orca-package --release "$plugin" "$app"
  if [[ -n "${GITHUB_OUTPUT:-}" ]]; then
    printf 'tree=%s\n' "$(git -C "$plugin" rev-parse 'HEAD^{tree}')" >> "$GITHUB_OUTPUT"
  fi
fi
