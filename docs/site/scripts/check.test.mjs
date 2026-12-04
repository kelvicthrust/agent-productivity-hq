import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { check } from './check.mjs';

const policy = {
  title: 'Docs',
  base: '/example',
  repositoryVisibility: 'private',
  indexing: 'unlisted',
  privateText: ['org/private-tool', 'Internal Person'],
  pages: ['index.html', '404.html', 'guide/index.html'],
  publicFiles: ['diagrams/flow.html', 'diagrams/flow-light.svg'],
};
const robots = '<meta content="noindex, nofollow" name="robots">';
const page = (body = '<h1 id="top">Example</h1>', meta = robots) =>
  `<!doctype html><html><head><title>Docs</title>${meta}</head><body>${body}</body></html>`;

function fixture(t, changes = {}) {
  const dist = mkdtempSync(join(tmpdir(), 'docs-site-check-'));
  t.after(() => rmSync(dist, { recursive: true, force: true }));
  const files = {
    'index.html': page(
      '<a href="/example/guide/#top">Guide</a><img src="diagrams/flow-light.svg" alt="Flow">',
    ),
    '404.html': page(),
    'guide/index.html': page('<h1 id="top">Guide</h1><a href="../">Home</a>'),
    'diagrams/flow.html': page(),
    'diagrams/flow-light.svg': '<svg/>',
    ...changes,
  };
  for (const [file, body] of Object.entries(files)) {
    if (body === null) continue;
    const output = join(dist, file);
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, body);
  }
  return dist;
}

const issues = (t, changes, sitePolicy = policy) =>
  check(fixture(t, changes), sitePolicy).join('\n');

test('a complete private site and public diagram pass with the Pages base', (t) => {
  assert.equal(issues(t), '');
});

test('rejects stale Pagefind output when search is disabled', (t) => {
  const publicPolicy = {
    ...policy,
    repositoryVisibility: 'public',
    indexing: 'listed',
    siteUrl: 'https://docs.example.invalid',
    privateText: [],
  };
  assert.match(
    issues(
      t,
      { 'index.html': page(undefined, ''), 'pagefind/pagefind-entry.json': '{}' },
      publicPolicy,
    ),
    /pagefind\/pagefind-entry\.json: unexpected publish file/,
  );
});

test('private policies require a project denylist and unlisted output', (t) => {
  const dist = fixture(t);
  assert.throws(() => check(dist, { ...policy, privateText: [] }), /configure.*privateText/);
  assert.throws(() => check(dist, { ...policy, indexing: 'listed' }), /require unlisted/);
});

test('every private HTML route requires a real noindex tag in its head', (t) => {
  for (const file of ['index.html', '404.html', 'diagrams/flow.html']) {
    for (const content of [
      page(robots, ''),
      page(undefined, `<!--${robots}-->`),
      page(undefined, robots.repeat(2)),
      page(undefined, robots.replace('noindex', 'noindex, index')),
    ]) {
      const found = issues(t, { [file]: content });
      assert.ok(found.includes(`${file}: expected one robots meta tag`), found);
    }
  }
});

test('a public listed site can have a sitemap without private safeguards', (t) => {
  const publicPolicy = {
    ...policy,
    repositoryVisibility: 'public',
    privateText: [],
    indexing: 'listed',
    siteUrl: 'https://docs.example.test',
  };
  const html = page('<h1 id="top">Internal Person</h1><p>/Users/someone/example</p>', '');
  const canonical = '<link rel="canonical" href="https://docs.example.test/example/404/">';
  assert.equal(
    issues(
      t,
      {
        'index.html': page('<a href="https://docs.example.test/example/guide/#top">Guide</a>', ''),
        '404.html': page(undefined, robots + canonical),
        'guide/index.html': html,
        'diagrams/flow.html': html,
        'sitemap-index.xml': '<sitemapindex/>',
        'sitemap-0.xml': '<urlset/>',
      },
      publicPolicy,
    ),
    '',
  );
  assert.match(
    issues(
      t,
      { '404.html': page('<a href="/example/404/">Broken link</a>', canonical) },
      publicPolicy,
    ),
    /404.html: target does not exist/,
  );
  assert.match(
    issues(t, { 'index.html': page() }, publicPolicy),
    /listed home page has an unlisted robots directive/,
  );
});

test('unlisted output rejects sitemap variants and unexpected internal exports', (t) => {
  const found = issues(t, {
    'sitemap-index.xml': '<sitemapindex/>',
    'robots.txt': 'Disallow: /',
    'diagrams/internal.html': page(),
    'guide/index.html': null,
    '_astro/site.js.map': '{}',
    '_astro/text.woff2': 'font',
  });
  for (const pattern of [
    /sitemap-index.xml: unlisted/,
    /robots.txt: unlisted/,
    /internal.html: unexpected/,
    /guide\/index.html: missing/,
    /site.js.map: packaged fonts and source maps/,
    /text.woff2: packaged fonts/,
  ]) {
    assert.match(found, pattern);
  }
  assert.match(
    issues(
      t,
      { 'routes.xml': '<urlset xmlns="https://www.sitemaps.org/schemas/sitemap/0.9"></urlset>' },
      { ...policy, publicFiles: [...policy.publicFiles, 'routes.xml'] },
    ),
    /routes.xml: unlisted build must omit sitemaps/,
  );
  assert.match(
    issues(
      t,
      { 'diagram.HTM': page(undefined, '') },
      { ...policy, publicFiles: [...policy.publicFiles, 'diagram.HTM'] },
    ),
    /diagram.HTM: expected one robots meta/,
  );
});

test('a generated route must carry the generator provenance line', (t) => {
  const withGenerated = { ...policy, pages: [...policy.pages, 'whats-new/index.html'] };
  assert.match(
    issues(t, { 'whats-new/index.html': page('<p>Hand-written notes.</p>') }, withGenerated),
    /whats-new\/index.html: generated route is not the generator/,
  );
  const describedOnly = page(
    '<p>Notes.</p>',
    `${robots}<meta name="description" content="Generated from the version file.">`,
  );
  assert.match(
    issues(t, { 'whats-new/index.html': describedOnly }, withGenerated),
    /generated route is not the generator/,
  );
  for (const body of [
    '<template><span data-generated-page="whats-new"></span></template><main><p>Notes.</p></main>',
    '<template><main><span data-generated-page="whats-new"></span></main></template><main><p>Notes.</p></main>',
    '<main><meta data-generated-page="whats-new"><p>Notes.</p></main>',
    '<span hidden data-generated-page="whats-new"></span><main><p>Notes.</p></main>',
  ]) {
    assert.match(
      issues(t, { 'whats-new/index.html': page(body) }, withGenerated),
      /generated route is not the generator/,
    );
  }
  assert.match(
    issues(
      t,
      {
        'whats-new/index.html': page(
          '<p>Notes.</p>',
          `${robots}<meta name="x" data-generated-page="whats-new">`,
        ),
      },
      withGenerated,
    ),
    /generated route is not the generator/,
  );
  assert.doesNotMatch(
    issues(
      t,
      {
        'whats-new/index.html': page(
          '<template><main></main></template><main><span hidden data-generated-page="whats-new"></span></main>',
        ),
      },
      withGenerated,
    ),
    /generated route is not the generator/,
  );
  assert.doesNotMatch(
    issues(
      t,
      {
        'whats-new/index.html': page(
          '<main><span hidden data-generated-page="whats-new"></span><p>Generated from the version file.</p></main>',
        ),
      },
      withGenerated,
    ),
    /generated route is not the generator/,
  );
});

test('allowlisted files with unscanned types fail the gate', (t) => {
  const withLog = { ...policy, publicFiles: [...policy.publicFiles, 'session.log'] };
  assert.match(
    issues(t, { 'session.log': 'org/private-tool' }, withLog),
    /session.log: file type is not scanned/,
  );
  assert.match(
    issues(t, { 'session.log': 'plain text' }, withLog),
    /session.log: file type is not scanned/,
  );
});

test('private text is checked across assets, escapes, and syntax highlighting', (t) => {
  for (const body of [
    '/Users/reader/demo',
    'org&#47;private-tool',
    'org%2fprivate-tool',
    '<span>org/</span><span>private-tool</span>',
    '<span>Internal</span> <span>Person</span>',
  ]) {
    const found = issues(t, { 'index.html': page(body) });
    assert.match(found, /index.html: private text/);
    assert.doesNotMatch(found, /private-tool|Internal Person|\/Users\/reader/);
  }
  const found = issues(t, {
    '_astro/site.js': String.raw`const place = "org\u002fprivate-tool";`,
    'Internal Person.txt': 'sample',
    'diagrams/flow-light.svg': '<svg><text>org/private-tool</text></svg>',
  });
  assert.match(found, /site.js: private text/);
  assert.match(found, /\[filename withheld\]: private text in path/);
  assert.match(found, /flow-light.svg: private text/);
});

test('a missing or empty index fails even with otherwise valid HTML', (t) => {
  assert.match(
    issues(t, { 'index.html': page('Search is only available in production builds.') }),
    /development search/,
  );
});

test('malformed markup, empty rendered bullets, and broken links fail', (t) => {
  const found = issues(t, {
    'index.html': page(`
    <ul><li><p>&nbsp;</p></li><li><code>command</code></li></ul>
    <a href="/guide/">Wrong base</a><a href="/example/missing/">Missing page</a>
    <a href="/example/guide/#missing">Missing fragment</a><a href="/example/%xx">Bad encoding</a>
    <h2 id="a" id="b">Duplicate attribute</h2>`),
  });
  for (const pattern of [
    /empty bullet/,
    /leaves the site base/,
    /target does not exist/,
    /fragment does not exist/,
    /malformed URL encoding/,
    /duplicate-attribute/,
  ])
    assert.match(found, pattern);
});

test('a symlink cannot be included as a public file', (t) => {
  const dist = fixture(t);
  symlinkSync('index.html', join(dist, 'copy.html'));
  assert.match(
    check(dist, { ...policy, publicFiles: [...policy.publicFiles, 'copy.html'] }).join('\n'),
    /copy.html: unexpected link/,
  );
});
