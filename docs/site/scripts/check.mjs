import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { decodeHTML } from 'entities';
import { parse } from 'parse5';
import { loadPolicy, validatePolicy } from './site-policy.mjs';

const HTML = /\.html?$/i;
const TEXT = /\.(?:html?|svg|css|[cm]?js|json|txt|mdx?|csv|ya?ml|xml|webmanifest)$/i;
const BUILD_ASSET = /^_astro\/[\w.-]+\.(?:[cm]?js|css|svg|avif|gif|ico|jpe?g|png|webp)$/i;
const SITEMAP = /(?:^|\/)sitemap[^/]*\.xml(?:\.gz)?$/i;
// Binary formats the gate cannot scan; raster images still need manual review.
const REVIEWED_BINARY = /\.(?:avif|gif|ico|jpe?g|png|webp)$/i;
const FONT_FILE = /\.(?:woff2?|ttf|otf|eot)$/i;
const FONT_DATA = /data:(?:font\/|application\/(?:font|x-font|vnd\.ms-fontobject))/i;
const MACHINE_PATHS =
  /\/(?:Users|private\/(?:tmp|var))\/|\bfile:\/\/|\b[A-Z]:[\\/]Users[\\/]|\b[\w-]+\.ts\.net\b/i;
// Pages that scripts/generate.mjs owns, by built path.
const GENERATED = { 'whats-new/index.html': 'whats-new' };
const attr = (node, name) => node.attrs?.find((item) => item.name === name)?.value;

const NOT_RENDERED = new Set(['template', 'meta', 'link', 'script', 'style', 'noscript']);

// Elements rendered inside the page's live <main>, skipping inert and metadata elements.
function rendered(document) {
  const live = (node, visit) => {
    if (NOT_RENDERED.has(node.tagName)) return;
    visit(node);
    for (const child of node.childNodes ?? []) live(child, visit);
  };
  let main;
  live(document, (node) => {
    if (!main && node.tagName === 'main') main = node;
  });
  const found = [];
  if (main) live(main, (node) => found.push(node));
  return found;
}

function* nodes(node) {
  yield node;
  for (const child of node.childNodes ?? []) yield* nodes(child);
  if (node.content) yield* nodes(node.content);
}

function visibleText(node) {
  if (node.nodeName === '#text') return node.value;
  if (['script', 'style'].includes(node.tagName)) return '';
  return (node.childNodes ?? []).map(visibleText).join('');
}

function hasBulletContent(node) {
  if (node.nodeName === '#text') return /[^\s\u200b\u200d]/u.test(node.value);
  if (['ul', 'ol', 'script', 'style'].includes(node.tagName)) return false;
  if (node.tagName === 'img' && attr(node, 'alt')?.trim()) return true;
  return (node.childNodes ?? []).some(hasBulletContent);
}

function decoded(text) {
  const entities = decodeHTML(text);
  return entities
    .replace(/\\(?:u([0-9a-f]{4})|x([0-9a-f]{2}))/gi, (_, u, x) =>
      String.fromCharCode(parseInt(u ?? x, 16)),
    )
    .replace(/(?:%[0-9a-f]{2})+/gi, (encoded) => {
      try {
        return decodeURIComponent(encoded);
      } catch {
        return encoded;
      }
    });
}

function privateRule(value, policy) {
  if (policy.repositoryVisibility === 'private' && MACHINE_PATHS.test(value))
    return 'machine path or private host';
  const folded = value.toLowerCase();
  const match = policy.privateText.findIndex((literal) => folded.includes(literal.toLowerCase()));
  return match < 0 ? null : `project rule ${match + 1}`;
}

function checkLink(link, file, origin, base, files, ids) {
  if (/^(?:mailto:|tel:|data:)/i.test(link)) return null;
  const here =
    file === 'index.html' || file.endsWith('/index.html')
      ? file.slice(0, -'index.html'.length)
      : file;
  const url = URL.parse(link, `${origin}${base}/${here}`);
  if (!url || !['http:', 'https:'].includes(url.protocol)) return 'invalid link';
  if (url.origin !== origin) return null;
  if (url.pathname !== base && !url.pathname.startsWith(`${base}/`))
    return 'link leaves the site base';
  try {
    const path = decodeURIComponent(url.pathname.slice(base.length + 1));
    const index = path ? `${path.replace(/\/$/, '')}/index.html` : 'index.html';
    const target = files.has(path) ? path : index;
    if (!files.has(target)) return 'target does not exist';
    if (
      url.hash &&
      ids.has(target) &&
      !ids.get(target).has(decodeURIComponent(url.hash.slice(1)))
    ) {
      return 'fragment does not exist';
    }
  } catch (error) {
    if (error instanceof URIError) return 'malformed URL encoding';
    throw error;
  }
  return null;
}

export function check(dist, policy) {
  validatePolicy(policy);
  if (!lstatSync(dist).isDirectory()) throw new Error('dist must be a real directory');
  const problems = [];
  const expected = new Set([...policy.pages, ...policy.publicFiles]);
  const files = new Set();
  const ids = new Map();
  const links = new Map();
  const scan = policy.repositoryVisibility === 'private' || policy.privateText.length > 0;
  const unlisted = policy.indexing === 'unlisted';
  const origin = policy.siteUrl ? new URL(policy.siteUrl).origin : 'https://docs.example.invalid';
  const base = policy.base === '/' ? '' : policy.base;
  const report = (file, message) => {
    const label = scan && privateRule(decoded(file), policy) ? '[filename withheld]' : file;
    problems.push(`${label}: ${message}`);
  };

  for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
    const file = relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/');
    const rule = scan && privateRule(decoded(file), policy);
    if (rule) report(file, `private text in path (${rule})`);
    if (entry.isDirectory()) continue;
    if (!entry.isFile()) {
      report(file, 'unexpected link or special file');
      continue;
    }
    files.add(file);
    if (unlisted && (SITEMAP.test(file) || /(?:^|\/)robots\.txt$/i.test(file))) {
      report(file, 'unlisted build must omit sitemaps and robots.txt');
    } else if (
      !expected.has(file) &&
      !BUILD_ASSET.test(file) &&
      !(!unlisted && SITEMAP.test(file))
    ) {
      report(file, 'unexpected publish file');
    }
    if (FONT_FILE.test(file) || /\.map$/i.test(file))
      report(file, 'packaged fonts and source maps are not allowed');
    if (!TEXT.test(file)) {
      if (!REVIEWED_BINARY.test(file) && !FONT_FILE.test(file) && !/\.map$/i.test(file)) {
        report(
          file,
          'file type is not scanned for private text; publish it in a scanned format or add tested handling',
        );
      }
      continue;
    }

    const body = readFileSync(join(dist, file), 'utf8');
    const views = [body, decoded(body)];
    if (HTML.test(file)) {
      const document = parse(body, {
        onParseError: ({ code, startLine }) =>
          report(file, `HTML parse error (${code}, line ${startLine})`),
      });
      const html = document.childNodes.find((node) => node.tagName === 'html');
      const head = html?.childNodes.find((node) => node.tagName === 'head');
      const robots =
        head?.childNodes.filter(
          (node) =>
            node.tagName === 'meta' && attr(node, 'name')?.trim().toLowerCase() === 'robots',
        ) ?? [];
      const directives = robots.flatMap((meta) =>
        (attr(meta, 'content') ?? '').toLowerCase().split(/[\s,]+/),
      );
      if (
        unlisted &&
        (robots.length !== 1 || !directives.includes('noindex') || directives.includes('index'))
      ) {
        report(file, 'expected one robots meta tag with noindex in head');
      }
      if (
        !unlisted &&
        file === 'index.html' &&
        directives.some((value) => ['noindex', 'none'].includes(value))
      ) {
        report(file, 'listed home page has an unlisted robots directive');
      }
      if (/Search is only available in production builds/i.test(body))
        report(file, 'development search placeholder');
      const generated = GENERATED[file];
      if (
        generated &&
        !rendered(document).some((node) => attr(node, 'data-generated-page') === generated)
      ) {
        report(
          file,
          "generated route is not the generator's page; a hand-written page may claim it",
        );
      }
      ids.set(file, new Set());
      links.set(file, []);
      for (const node of nodes(document)) {
        if (node.tagName === 'li' && !hasBulletContent(node)) report(file, 'empty bullet');
        const id = attr(node, 'id');
        if (id) ids.get(file).add(id);
        if (node.tagName === 'base') report(file, 'base tag overrides checked URL resolution');
        for (const name of ['href', 'src']) {
          const link = attr(node, name);
          // Starlight's 404 canonical names a logical route, while Pages serves 404.html.
          if (
            !unlisted &&
            file === '404.html' &&
            node.parentNode === head &&
            name === 'href' &&
            node.tagName === 'link' &&
            attr(node, 'rel')?.toLowerCase() === 'canonical' &&
            link === `${origin}${base}/404/`
          )
            continue;
          if (link != null) links.get(file).push(link);
        }
      }
      views.push(decoded(visibleText(document)));
    } else if (/\.svg$/i.test(file)) {
      views.push(decoded(body.replace(/<[^>]+>/g, '')));
    }
    if (views.some((value) => FONT_DATA.test(value))) report(file, 'embedded font data');
    if (
      unlisted &&
      /\.xml$/i.test(file) &&
      /<(?:\w+:)?(?:sitemapindex|urlset)[\s>]/i.test(body) &&
      !SITEMAP.test(file)
    ) {
      report(file, 'unlisted build must omit sitemaps');
    }
    if (scan) {
      const match = views.map((value) => privateRule(value, policy)).find(Boolean);
      if (match) report(file, `private text (${match})`);
    }
  }

  for (const file of expected) if (!files.has(file)) report(file, 'missing expected file');
  for (const [file, urls] of links) {
    for (const url of new Set(urls)) {
      const problem = checkLink(url, file, origin, base, files, ids);
      if (problem)
        report(
          file,
          `${problem}: ${scan && privateRule(decoded(url), policy) ? '[URL withheld]' : JSON.stringify(url)}`,
        );
    }
  }
  return problems;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const problems = check(fileURLToPath(new URL('../dist', import.meta.url)), loadPolicy());
    if (problems.length) {
      console.error(problems.join('\n'));
      process.exitCode = 1;
    } else {
      console.log('Site artifact passed the publish checks.');
    }
  } catch (error) {
    console.error(`Site check: ${error.message}`);
    process.exitCode = 1;
  }
}
