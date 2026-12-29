import AxeBuilder from '@axe-core/playwright';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHqHandler } from '../../src/shared/orca-request.ts';
import { packOrca } from '../../scripts/pack-orca.ts';
import { HQ_HOOKS_PROMPT_KEY } from '../../src/client/lib/shownOnce';
import { expect, test } from './fixtures';
import { failures, measureContainment } from './helpers/containment';
import { ORIGIN, serveBuild } from './helpers/virtualOrigin';
import { createWorld, serveWorld } from './helpers/world';

// Simulate the two Orca host APIs and the helper transport only. Use the real panel bundle,
// worker policy and HQ routes over a fresh SQLite database. No socket or real account is needed.
for (const sshTarget of [undefined, 'user@sample-host.example.ts.net']) {
  test(`Orca ${sshTarget ? 'remote' : 'local'} panel loads reports and handles a new install`, async ({
    page,
  }, info) => {
    const dir = info.outputPath('plugin');
    await packOrca(dir, sshTarget);
    const manifest = JSON.parse(readFileSync(join(dir, 'orca-plugin.json'), 'utf8'));
    const [panel] = manifest.contributes.panels;
    const worker = readFileSync(join(dir, manifest.main), 'utf8');
    expect(worker).toContain(manifest.version);
    expect(worker).toContain(`const TARGET = ${JSON.stringify(sshTarget ?? '')};`);
    expect(worker).toContain('"./orca-request.ts"');
    expect(worker).not.toContain('../../src/');
    expect(readFileSync(join(dir, 'orca-request.ts'), 'utf8')).toContain('validateSshTarget');
    expect(manifest.description).toContain(sshTarget ? 'sample-host.example.ts.net' : 'this Mac');
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const opened: string[] = [];
    await page.route('**/*', (route) => {
      errors.push(route.request().url());
      return route.abort();
    });
    await serveBuild(page, dir);
    await page.route(ORIGIN + '/api/**', (route) => {
      errors.push('Direct panel fetch');
      return route.abort();
    });
    await page.exposeFunction('openLink', (url: string) => {
      opened.push(url);
    });
    let world = createWorld({ hq: 'office' });
    const handle = createHqHandler('0.0.0-world', async (url, init) => {
      const headers = new Headers(init.headers);
      headers.set('host', new URL(url).host);
      return world.app.request(url, { ...init, headers });
    });
    await page.exposeFunction('askWorker', (name: string, input: unknown) => {
      expect(name).toBe('hq.request');
      return handle(input, {
        panel: { id: 'instance', surface: 'panel', contributionId: panel.id },
        signal: new AbortController().signal,
      });
    });
    await page.addInitScript((key) => {
      if (location.protocol === 'about:') return;
      localStorage.setItem(key, '1');
      const host = window as Window & { askWorker?: unknown; openLink?: unknown };
      Object.assign(window, {
        orca: { plugin: { request: host.askWorker }, shell: { openExternal: host.openLink } },
      });
    }, HQ_HOOKS_PROMPT_KEY);
    try {
      const entry = ORIGIN + '/' + panel.entry;
      await page.setViewportSize({ width: 390, height: 900 });
      await page.goto(entry);
      await expect(page.getByText('6 working · 1 needs you')).toBeVisible();
      const banner = page.getByRole('banner');
      if (sshTarget) {
        await expect(banner.getByText('sample-host', { exact: true })).toBeVisible();
        await expect(banner).not.toContainText('This machine');
      }
      expect(failures(await measureContainment(page))).toEqual([]);
      await page.getByRole('link', { name: 'Overview' }).click();
      await expect(page.getByRole('group', { name: 'Merged PRs', exact: true })).toBeVisible();
      await expect(page).toHaveURL(entry);
      for (const name of ['Trends', 'Delivery', 'Usage', 'Sources & repos']) {
        await page
          .getByRole('navigation', { name: 'Sections' })
          .getByRole('link', { name })
          .click();
        await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
      }
      await page.getByRole('link', { name: 'Overview' }).click();
      await expect(page.getByRole('group', { name: 'Merged PRs', exact: true })).toBeVisible();
      await page.setViewportSize({ width: 1200, height: 900 });
      await expect(
        banner.getByText(sshTarget ? 'sample-host' : 'This machine', { exact: true }),
      ).toBeVisible();
      expect(failures(await measureContainment(page))).toEqual([]);
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map((v) => v.id)).toEqual([]);
      await page.getByRole('button', { name: 'About Agent Productivity HQ' }).click();
      if (sshTarget)
        await expect(page.getByRole('dialog')).toContainText('sample-host.example.ts.net');
      await page.getByRole('link', { name: 'GitHub repository' }).click();
      await expect
        .poll(() => opened)
        .toEqual(['https://github.com/kelvicthrust/agent-productivity-hq']);
      await page.goto('about:blank');
      world.close();
      world = createWorld({ firstLaunch: true });
      await page.goto(entry);
      await expect(page.getByRole('heading', { level: 1, name: /^Setup/ })).toBeVisible();
      await page.getByRole('button', { name: 'Continue', exact: true }).click();
      const setupAccounts = page.getByRole('region', { name: 'Connect accounts' });
      await expect(setupAccounts).toBeVisible();
      await expect(setupAccounts).not.toContainText('check Claude plan limits');
      if (sshTarget) {
        await expect(page.getByRole('main')).toContainText('sample-host.example.ts.net');
        await page.setViewportSize({ width: 320, height: 900 });
        await expect(banner.getByText('sample-host', { exact: true })).toBeVisible();
        expect(failures(await measureContainment(page))).toEqual([]);
      }
      expect(errors).toEqual([]);
    } finally {
      world.close();
    }
  });
}

test('Orca panel offers no Claude subscription report and Refresh all never checks it', async ({
  page,
}, info) => {
  const dir = info.outputPath('plugin');
  await packOrca(dir);
  const manifest = JSON.parse(readFileSync(join(dir, 'orca-plugin.json'), 'utf8'));
  const [panel] = manifest.contributes.panels;
  await serveBuild(page, dir);
  const world = createWorld({ hq: 'office' });
  const handle = createHqHandler('0.0.0-world', async (url, init) => {
    const headers = new Headers(init.headers);
    headers.set('host', new URL(url).host);
    return world.app.request(url, { ...init, headers });
  });
  const sent: string[] = [];
  let accountIds: string[] = [];
  await page.exposeFunction(
    'askWorker',
    async (_name: string, input: { method: string; url: string }) => {
      sent.push(`${input.method} ${input.url}`);
      const reply = await handle(input, {
        panel: { id: 'instance', surface: 'panel', contributionId: panel.id },
        signal: new AbortController().signal,
      });
      if (input.url === '/api/sources')
        accountIds = JSON.parse(reply.body).accounts.map((account: { id: string }) => account.id);
      return reply;
    },
  );
  await page.addInitScript((key) => {
    if (location.protocol === 'about:') return;
    localStorage.setItem(key, '1');
    const host = window as Window & { askWorker?: unknown };
    Object.assign(window, { orca: { plugin: { request: host.askWorker } } });
  }, HQ_HOOKS_PROMPT_KEY);
  try {
    await page.setViewportSize({ width: 1200, height: 900 });
    await page.goto(ORIGIN + '/' + panel.entry);
    const sections = page.getByRole('navigation', { name: 'Sections' });

    await sections.getByRole('link', { name: 'Overview' }).click();
    const reports = page.locator('[aria-labelledby="ov-acct-title"]');
    await expect(reports.getByText('ChatGPT').first()).toBeVisible();
    // The data still holds a Claude account, so its absence here is the panel's own choice.
    expect(accountIds).toContain('claude');
    await expect(reports.getByRole('listitem').filter({ hasText: 'Claude' })).toHaveCount(0);

    await sections.getByRole('link', { name: 'Sources & repos' }).click();
    const accounts = page.locator('[aria-labelledby="src-accounts-title"]');
    await expect(accounts.getByText('ChatGPT').first()).toBeVisible();
    await expect(accounts.getByText('Claude plan limits', { exact: true })).toHaveCount(0);
    const coverage = page.getByRole('region', { name: 'Source coverage' });
    await expect(coverage).toContainText('ChatGPT');
    await expect(coverage).not.toContainText('Claude plan limits');
    await expect(accounts.getByRole('button', { name: 'Show Claude plan limits' })).toHaveCount(0);

    await page
      .getByRole('button', { name: /^Refresh all/ })
      .first()
      .click();
    await expect.poll(() => sent).toContain('POST /api/refresh');
    await expect.poll(() => sent.some((call) => /^GET \/api\/refresh\/\d+$/.test(call))).toBe(true);
    expect(sent.filter((call) => call.includes('/plan-limits/'))).toEqual([]);
  } finally {
    world.close();
  }
});

test('universal panel and browser share assets but keep their own entry points', async ({
  page,
}, info) => {
  const dir = info.outputPath('universal');
  // Use Node's native TypeScript loader for the runtime packer and its import.meta paths.
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      "import {packOrca} from './scripts/pack-orca.ts'; await packOrca(process.argv[1], undefined, true);",
      dir,
    ],
    { env: { ...process.env, NODE_ENV: 'production' }, timeout: 60000 },
  );

  const client = join(dir, 'host/runtime/app/dist/client');
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  const web = readFileSync(join(client, 'index.html'), 'utf8');
  for (const name of ['libraries-', 'index-']) {
    const suffix = name === 'libraries-' ? 'js' : 'css';
    const file = html.match(
      new RegExp(
        'href="\\./host/runtime/app/dist/client/assets/(' + name + '[^"]+\\.' + suffix + ')"',
      ),
    )?.[1];
    expect(file).toBeTruthy();
    expect(web).toContain('/assets/' + file);
    expect(existsSync(join(dir, 'assets', file!))).toBe(false);
  }
  const failures: string[] = [];
  page.on('pageerror', (error) => failures.push(error.message));
  page.on('response', (response) => {
    if (!response.ok()) failures.push(response.url());
  });
  await page.addInitScript(() => {
    Object.assign(window, {
      orca: {
        plugin: {
          request: async (_name: string, input: { action: string }) => {
            if (input.action === 'status')
              return {
                fleet: true,
                active: false,
                remembered: false,
                pending: null,
                cleanupPending: false,
                blocked: false,
              };
            if (input.action === 'machines')
              return {
                machines: [{ id: 'local', local: true, label: 'Workstation' }],
                incomplete: false,
              };
            if (input.action === 'summary') return { state: 'setup' };
            throw Error('Unexpected bridge request');
          },
        },
      },
    });
  });
  await serveBuild(page, dir);
  await page.goto(ORIGIN + '/index.html');
  await expect(page.getByRole('heading', { name: 'Machines' })).toBeVisible();
  await expect(
    page.getByRole('button', { name: 'Workstation This Mac', exact: true }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.unrouteAll({ behavior: 'wait' });
  const world = createWorld({ hq: 'office' });
  try {
    await serveWorld(page, world, client);
    // A browser must still use HTTP even when a page defines window.orca.
    await page.goto(ORIGIN + '/hq');
    await expect(page.getByText('6 working · 1 needs you')).toBeVisible();
    await page.getByRole('link', { name: 'Overview', exact: true }).first().click();
    await expect(page.getByRole('group', { name: 'Merged PRs', exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(failures).toEqual([]);
  } finally {
    world.close();
  }
});
