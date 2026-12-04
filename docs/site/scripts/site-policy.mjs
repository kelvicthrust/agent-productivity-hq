import { readFileSync } from 'node:fs';

export function isFilePath(path) {
  return (
    typeof path === 'string' &&
    path.split('/').every((part) => /^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$/.test(part))
  );
}

function strings(values, valid) {
  return Array.isArray(values) && values.every(valid) && new Set(values).size === values.length;
}

export function validatePolicy(policy) {
  const fail = (reason) => {
    throw new Error(`site.policy.json: ${reason}`);
  };
  if (!policy || typeof policy !== 'object') fail('expected a site policy object');
  if (typeof policy.title !== 'string' || !policy.title.trim()) fail('expected a site title');
  if (
    typeof policy.base !== 'string' ||
    (policy.base !== '/' && !(policy.base.startsWith('/') && isFilePath(policy.base.slice(1))))
  ) {
    fail('invalid base path');
  }
  if (!['private', 'public'].includes(policy.repositoryVisibility))
    fail('set repositoryVisibility explicitly');
  if (!['unlisted', 'listed'].includes(policy.indexing)) fail('set indexing explicitly');
  if (policy.repositoryVisibility === 'private' && policy.indexing !== 'unlisted') {
    fail('private repositories require unlisted output');
  }
  if (policy.indexing === 'listed' || policy.siteUrl != null) {
    const url = typeof policy.siteUrl === 'string' ? URL.parse(policy.siteUrl) : null;
    if (
      !url ||
      url.protocol !== 'https:' ||
      ![url.origin, `${url.origin}/`].includes(policy.siteUrl)
    ) {
      fail('siteUrl must be a bare HTTPS origin; put the path in base');
    }
  }
  if (
    !strings(
      policy.privateText,
      (value) => typeof value === 'string' && value.trim() === value && value.length > 0,
    )
  ) {
    fail('privateText must be a list of unique nonempty literals');
  }
  if (policy.repositoryVisibility === 'private' && !policy.privateText.length) {
    fail('configure the project-specific privateText denylist');
  }
  if (
    !strings(policy.pages, (path) => isFilePath(path) && path.endsWith('.html')) ||
    !['index.html', '404.html'].every((path) => policy.pages.includes(path))
  ) {
    fail('pages must list unique HTML paths, including home and 404');
  }
  if (
    !strings(policy.publicFiles, isFilePath) ||
    policy.publicFiles.some((path) => policy.pages.includes(path))
  ) {
    fail('publicFiles must list unique file paths separate from pages');
  }
  return policy;
}

export function loadPolicy() {
  const policy = validatePolicy(
    JSON.parse(readFileSync(new URL('../site.policy.json', import.meta.url), 'utf8')),
  );
  const actual = process.env.DOCS_REPOSITORY_PRIVATE;
  if (actual !== undefined && actual !== String(policy.repositoryVisibility === 'private')) {
    throw new Error('site.policy.json: repository visibility does not match hosting metadata');
  }
  return policy;
}
