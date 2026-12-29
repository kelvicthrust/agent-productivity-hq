import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  generate,
  publishedReleases,
  releaseBody,
  releaseTags,
  renderWhatsNew,
} from './generate.mjs';

// Tests supply release lists explicitly; the workflow's file must not leak in.
delete process.env.PUBLISHED_RELEASES_FILE;

const published = new Set(['1.0.0', '1.2.0', '1.9.1', '1.10.0']);

function fixture(t, notes, version) {
  const root = mkdtempSync(join(tmpdir(), 'hq-site-generate-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'docs/releases'), { recursive: true });
  mkdirSync(join(root, 'docs-out'));
  for (const [name, body] of Object.entries(notes))
    writeFileSync(join(root, 'docs/releases', name), body);
  writeFileSync(join(root, 'package.json'), JSON.stringify({ version }));
  return root;
}

test('renders every release newest first with a GitHub link and the current version', (t) => {
  const root = fixture(
    t,
    {
      'v1.2.0.md':
        "# What's new in v1.2.0\n\n- **First.** Something [setup](https://example.test/setup).\n",
      'v1.10.0.md': "# What's new in v1.10.0\n\n- Tenth.\n",
      'v1.9.1.md': "# What's new in v1.9.1\n\n- Ninth.\n",
    },
    '1.10.0',
  );
  generate(root, join(root, 'docs-out'), published);
  const page = readFileSync(join(root, 'docs-out/whats-new.md'), 'utf8');
  const order = ['## v1.10.0', '## v1.9.1', '## v1.2.0'].map((heading) => page.indexOf(heading));
  assert.ok(
    order.every((index, i) => index > 0 && (i === 0 || index > order[i - 1])),
    'sorted by semantic version',
  );
  assert.match(page, /- \*\*First\.\*\* Something \[setup\]\(https:\/\/example\.test\/setup\)\./);
  assert.match(
    page,
    /\[Release v1\.9\.1 on GitHub\]\(https:\/\/github\.com\/kelvicthrust\/agent-productivity-hq\/releases\/tag\/v1\.9\.1\)/,
  );
  assert.match(page, /current release is \*\*v1\.10\.0\*\*/);
  assert.match(page, /data-generated-page="whats-new"/);
  assert.doesNotMatch(page, /# What's new in/);
});

test('stops when the current version has no notes', (t) => {
  const root = fixture(t, { 'v1.0.0.md': "# What's new in v1.0.0\n\n- One.\n" }, '1.1.0');
  assert.throws(() => generate(root, join(root, 'docs-out'), published), /v1\.1\.0\.md is missing/);
});

test('stops on malformed notes', () => {
  assert.throws(
    () => releaseBody('1.0.0', "# What's new in v1.0.1\n\n- One.\n"),
    /must start with/,
  );
  assert.throws(() => releaseBody('1.0.0', "# What's new in v1.0.0\n"), /no notes/);
  assert.throws(
    () => releaseBody('1.0.0', "# What's new in v1.0.0\n\n- See [setup](../setup.md).\n"),
    /public https/,
  );
  assert.throws(() => releaseBody('1.0.0', "# What's new in v1.0.0\n\n- One\n-\n"), /empty bullet/);
  assert.throws(
    () => releaseBody('1.0.0', "# What's new in v1.0.0\n\n## Extra\n\n- One\n"),
    /heading after the title/,
  );
  assert.throws(() => releaseBody('1.0.0', "# What's new in v1.0.0\n\n<b>raw</b>\n"), /raw HTML/);
  assert.throws(() => renderWhatsNew({}, '1.0.0', published), /no release notes/);
});

test('rejects a current release note that contains only a Markdown separator', (t) => {
  const root = fixture(t, { 'v1.0.0.md': "# What's new in v1.0.0\n\n---\n" }, '1.0.0');
  assert.throws(() => generate(root, join(root, 'docs-out'), published), /no notes/);
});

test('rejects release notes containing only empty Markdown blocks', () => {
  for (const body of ['>', '> ---', '```\n```']) {
    assert.throws(
      () => releaseBody('1.0.0', `# What's new in v1.0.0\n\n${body}\n`),
      /no notes/,
      body,
    );
  }
});

test('rejects an unclosed code fence before it can swallow later releases', () => {
  const note = "# What's new in v1.0.0\n\n- Run this command.\n\n```sh\nhq --help\n";
  assert.doesNotThrow(() => releaseBody('1.0.0', `${note}\n\`\`\`\n`));
  assert.throws(() => releaseBody('1.0.0', note), /fence/i);
});

test('rejects an unclosed fence when the last code line resembles a closing fence', () => {
  const note = ["# What's new in v1.0.0", '', '```sh', 'hq --help', '    ```'].join('\n');
  assert.throws(() => releaseBody('1.0.0', note), /unclosed code fence/i);
});

test('accepts a closed code fence inside a block quote', () => {
  const body = ['> ```sh', '> hq --help', '> ```'].join('\n');
  assert.equal(releaseBody('1.0.0', `# What's new in v1.0.0\n\n${body}`), body);
});

test('preserves indentation when release notes start with an indented code block', () => {
  const body = ['    ```sh', '    hq --help'].join('\n');
  assert.equal(releaseBody('1.0.0', `# What's new in v1.0.0\n\n${body}\n`), body);
});

test('refuses unexpected files and never overwrites a hand-written page', (t) => {
  const stray = fixture(
    t,
    { 'v1.0.0.md': "# What's new in v1.0.0\n\n- One.\n", 'notes.md': 'x' },
    '1.0.0',
  );
  assert.throws(() => generate(stray, join(stray, 'docs-out'), published), /unexpected file/);
  const root = fixture(t, { 'v1.0.0.md': "# What's new in v1.0.0\n\n- One.\n" }, '1.0.0');
  writeFileSync(join(root, 'docs-out/whats-new.md'), 'Manual page');
  assert.throws(() => generate(root, join(root, 'docs-out'), published), /hand-written/);
  assert.equal(readFileSync(join(root, 'docs-out/whats-new.md'), 'utf8'), 'Manual page');
});

test('leaves out versions that were never published and links only tagged releases', (t) => {
  const root = fixture(
    t,
    {
      'v1.0.0.md': "# What's new in v1.0.0\n\n- Shipped.\n",
      'v1.0.1.md': "# What's new in v1.0.1\n\n- Stopped before publication.\n",
      'v1.1.0.md': "# What's new in v1.1.0\n\n- Release candidate.\n",
    },
    '1.1.0',
  );
  generate(root, join(root, 'docs-out'), new Set(['1.0.0']));
  const page = readFileSync(join(root, 'docs-out/whats-new.md'), 'utf8');
  assert.doesNotMatch(page, /v1\.0\.1|Stopped before publication/);
  assert.match(page, /## v1\.1\.0\n\n- Release candidate\.\n/);
  assert.doesNotMatch(page, /releases\/tag\/v1\.1\.0/);
  assert.match(page, /releases\/tag\/v1\.0\.0/);
});

test('reads published releases from the workflow file and rejects anything else', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'hq-site-published-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const file = join(root, 'published.txt');
  writeFileSync(file, 'v1.5.2\nv1.5.1\n\n');
  assert.deepEqual([...publishedReleases(root, file)], ['1.5.2', '1.5.1']);
  for (const tag of [
    'latest',
    'v0.3.0-rc.1',
    'hq-1.2.3',
    'hqv1.2.3',
    'HQ-v1.2.3',
    'orca-v1.2.3',
    'hq-v1.2',
    'hq-v1.2.3-rc.1',
    'hq-v01.2.3',
  ]) {
    writeFileSync(file, `v1.5.2\n${tag}\n`);
    assert.throws(() => publishedReleases(root, file), /must list published release tags/, tag);
  }
  writeFileSync(file, '');
  assert.throws(() => publishedReleases(root, file), /must list published release tags/);
});

const note = (version) => `# What's new in v${version}\n\n- Notes for ${version}.\n`;
const releaseLinks = (page) => [...page.matchAll(/releases\/tag\/([^)]+)\)/g)].map(([, t]) => t);

test('links published app tags and never an Orca-only tag', (t) => {
  const versions = ['1.8.0', '1.9.2', '1.10.0', '1.11.0'];
  const root = fixture(
    t,
    Object.fromEntries(versions.map((version) => [`v${version}.md`, note(version)])),
    '1.11.0',
  );
  const file = join(root, 'published.txt');
  // Both names for one version resolve to hq-v, in either order.
  writeFileSync(file, 'v1.11.0\nv1.10.0\nhq-v1.10.0\nv1.9.2\nhq-v1.8.0\nv1.8.0\n');
  const linked = publishedReleases(root, file);
  assert.deepEqual([...linked], ['1.10.0', '1.9.2', '1.8.0']);
  generate(root, join(root, 'docs-out'), new Set(versions), linked);
  const page = readFileSync(join(root, 'docs-out/whats-new.md'), 'utf8');
  assert.deepEqual(releaseLinks(page), ['hq-v1.10.0', 'v1.9.2', 'hq-v1.8.0']);
  assert.match(page, /\[Release v1\.10\.0 on GitHub\]/);
});

test('reads app releases from local tags alongside Orca plugin tags', (t) => {
  const versions = ['1.8.0', '1.9.2', '1.10.0', '1.11.0'];
  const root = fixture(
    t,
    Object.fromEntries(versions.map((version) => [`v${version}.md`, note(version)])),
    '1.10.0',
  );
  const git = (...args) =>
    execFileSync('git', ['-C', root, ...args], {
      env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null' },
      stdio: 'ignore',
    });
  git('init', '-q');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  git('commit', '-q', '--allow-empty', '-m', 'Fixture');
  for (const tag of [
    'v1.8.0',
    'hq-v1.8.0',
    'v1.9.2',
    'v1.10.0',
    'hq-v1.10.0',
    'v1.11.0',
    'hq-v1.11.0-rc.1',
  ])
    git('tag', tag);
  assert.deepEqual([...releaseTags(root)].sort(), ['1.10.0', '1.8.0', '1.9.2']);
  generate(root, join(root, 'docs-out'));
  const page = readFileSync(join(root, 'docs-out/whats-new.md'), 'utf8');
  assert.deepEqual(releaseLinks(page), ['hq-v1.10.0', 'v1.9.2', 'hq-v1.8.0']);
  assert.doesNotMatch(page, /## v1\.11\.0/);
});

test('lists a shipped version without a GitHub release but does not link it', (t) => {
  const root = fixture(
    t,
    {
      'v1.4.0.md': "# What's new in v1.4.0\n\n- Shipped to npm only.\n",
      'v1.5.0.md': "# What's new in v1.5.0\n\n- Linked.\n",
    },
    '1.5.0',
  );
  generate(root, join(root, 'docs-out'), new Set(['1.4.0', '1.5.0']), new Set(['1.5.0']));
  const page = readFileSync(join(root, 'docs-out/whats-new.md'), 'utf8');
  assert.match(page, /## v1\.4\.0\n\n- Shipped to npm only\.\n/);
  assert.doesNotMatch(page, /releases\/tag\/v1\.4\.0/);
  assert.match(page, /releases\/tag\/v1\.5\.0/);
});
