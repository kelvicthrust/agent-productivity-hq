import { execFileSync } from 'node:child_process';
import { once } from 'node:events';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { getRequestListener } from '@hono/node-server';
import type { Page } from '@playwright/test';
import { boot, type ListenFn } from '../../src/server/boot.ts';
import { saveVersion } from '../../src/server/db/queries/work-review.ts';
import { completeSetup } from '../../src/server/db/queries/setup.ts';
import { TAILSCALE_LOGIN_HEADER } from '../../src/server/http/guards.ts';
import { OWNER_BROWSER_CODE_FILE } from '../../src/server/http/owner-browser.ts';
import { loadConfig } from '../../src/server/lib/config.ts';
import { FIXED_NOW, FIXED_TIMEZONE } from '../fixtures/seed.ts';
import { expect, test } from './fixtures';

async function withPrivateShare(
  page: Page,
  run: (options: {
    origin: string;
    dataDir: string;
    share: Awaited<ReturnType<NonNullable<Awaited<ReturnType<typeof boot>>['attachRemote']>>>;
    advance: (milliseconds: number) => void;
  }) => Promise<void>,
) {
  const dataDir = await mkdtemp(join(tmpdir(), 'agent-hq-owner-browser-'));
  const ownerLogin = 'owner@example.test';
  let now = FIXED_NOW;
  let dispatch: Parameters<ListenFn>[0]['fetch'] | undefined;
  let proxy: ReturnType<typeof createServer> | undefined;
  try {
    const key = join(dataDir, 'proxy-key.pem');
    const cert = join(dataDir, 'proxy-cert.pem');
    execFileSync(
      'openssl',
      [
        'req',
        '-x509',
        '-newkey',
        'rsa:2048',
        '-nodes',
        '-days',
        '1',
        '-subj',
        '/CN=localhost',
        '-keyout',
        key,
        '-out',
        cert,
      ],
      { stdio: 'ignore' },
    );
    // This loopback HTTPS proxy supplies the identity header normally set by Tailscale Serve.
    proxy = createServer(
      { key: await readFile(key), cert: await readFile(cert) },
      getRequestListener((request) => {
        if (!dispatch) throw new Error('Owner browser listener was not registered.');
        const headers = new Headers(request.headers);
        headers.set(TAILSCALE_LOGIN_HEADER, ownerLogin);
        return dispatch(new Request(request, { headers }));
      }),
    );
    proxy.listen(0, '127.0.0.1');
    await once(proxy, 'listening');
    const address = proxy.address();
    if (!address || typeof address === 'string') throw new Error('Missing HTTPS proxy address.');
    const host = `127.0.0.1:${address.port}`;
    const origin = `https://${host}`;
    const browser = await page.context().newCDPSession(page);
    await browser.send('Security.setIgnoreCertificateErrors', { ignore: true });

    const config = loadConfig({ AGENT_PRODUCTIVITY_DATA_DIR: dataDir });
    const server = await boot(config, {
      managed: true,
      paseoUsage: async () => ({ providers: [] }),
      scheduler: false,
      timezone: FIXED_TIMEZONE,
      now: () => now,
      listen: async (options) => {
        dispatch = options.fetch;
        return { address: () => ({ port: 43_192 }), close: (done) => done?.() };
      },
    });
    try {
      completeSetup(server.db!, { at: now, timezone: FIXED_TIMEZONE });
      const scope = JSON.stringify([
        '2026-11-02',
        '2026-11-08',
        FIXED_TIMEZONE,
        [],
        'all',
        'mine',
        null,
      ]);
      for (const version of [1, 2]) {
        saveVersion(server.db!, scope, now, 'fixture', {
          version,
          createdAt: new Date(now).toISOString(),
          headline:
            version === 2
              ? 'Shipped the dashboard improvements.'
              : 'Started the dashboard improvements.',
          headlineEvidence: [],
          bullets: [],
          coverage: [],
        });
      }
      const share = await server.attachRemote!({ host, ownerLogin });
      await run({
        origin,
        dataDir,
        share,
        advance: (milliseconds) => {
          now += milliseconds;
        },
      });
    } finally {
      await server.shutdown();
    }
  } finally {
    const closing = proxy;
    if (closing?.listening) {
      await new Promise<void>((resolve) => {
        closing.close(() => resolve());
        closing.closeAllConnections();
      });
    }
    await rm(dataDir, { force: true, recursive: true });
  }
}

test('unlocking the owner browser returns to Sources & repos and expires @a11y @responsive', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await withPrivateShare(page, async ({ origin, dataDir, advance }) => {
    await page.goto(`${origin}/sources`);
    await expect(page.getByRole('heading', { name: 'Unlock Agent HQ' })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    const field = page.getByLabel('Browser unlock code');
    await field.fill('A'.repeat(43));
    await field.press('Enter');
    await expect(page.getByRole('alert')).toContainText('That code did not match');
    const currentCode = (await readFile(join(dataDir, OWNER_BROWSER_CODE_FILE), 'utf8')).trim();
    await field.fill(currentCode);
    await field.press('Enter');
    await expect(page).toHaveURL(`${origin}/sources`);
    await expect(page.getByRole('heading', { name: 'Sources & repos', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.cookie)).not.toContain('__Host-agent-hq-owner');

    advance(8 * 60 * 60 * 1_000);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Unlock Agent HQ' })).toBeVisible();
  });
});

test('Open full dashboard enters a fresh browser without the owner code @a11y @responsive', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await withPrivateShare(page, async ({ origin, share, advance }) => {
    const { ticket } = share.issueBrowserTicket()!;
    const exchange = page.waitForRequest(`${origin}/api/paseo-handoff`);
    await page.goto(`${origin}/paseo/#ticket=${ticket}`);
    const headers = await (await exchange).allHeaders();
    expect(headers).not.toHaveProperty('x-agent-productivity-browser-session');
    expect(headers).not.toHaveProperty('cookie');
    expect(headers.origin).toBe(origin);
    await expect(page.getByRole('heading', { name: /^Overview:/ })).toBeVisible();
    await expect(page).toHaveURL(`${origin}/paseo/`);
    expect(await page.context().cookies()).toEqual([]);

    await page.getByRole('button', { name: 'Filters', exact: true }).click();
    const filters = page.getByRole('dialog', { name: 'Filters' });
    await filters.getByRole('button', { name: 'Custom' }).click();
    const custom = filters.getByRole('group', { name: 'Custom range' });
    await expect(custom.getByLabel('From', { exact: true })).toHaveAttribute('type', 'date');
    await expect(custom.getByLabel('To', { exact: true })).toHaveAttribute('type', 'date');
    await filters.getByRole('button', { name: 'Cancel' }).click();
    await filters.getByRole('button', { name: 'Show results' }).click();

    await page.reload();
    await expect(page.getByRole('heading', { name: /^Overview:/ })).toBeVisible();
    await page.route(`${origin}/api/work-review/account`, (route) =>
      route.fulfill({
        json: {
          status: 'unavailable',
          account: null,
          message: null,
          legacyGrant: true,
          providers: [],
        },
      }),
    );
    const summary = page.getByRole('button', { name: /Work Review.*Shipped the dashboard/ });
    await expect(summary).toBeVisible();
    await summary.click();
    const review = page.getByRole('dialog', { name: /Weekly work review/i });
    await expect(review.getByText('Shipped the dashboard improvements.')).toBeVisible();
    await expect(review.getByRole('button', { name: 'Copy update' })).toBeVisible();
    await expect(review.getByRole('link', { name: 'Open Sources & repos' })).toBeVisible();
    await expect(review.getByRole('button', { name: 'Retry account check' })).toBeEnabled();
    await expect(
      review.getByRole('button', { name: 'Disconnect old Work Review sign-in' }),
    ).toHaveCount(0);
    await expect(review).toHaveCSS('opacity', '1');
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await review.getByRole('link', { name: 'Manage review' }).click();
    await expect(page.getByRole('heading', { name: 'Delivery', exact: true })).toBeVisible();
    await expect(page.getByText('Shipped the dashboard improvements.')).toBeVisible();
    await page.getByLabel('Review version').selectOption('1');
    await expect(page.getByText('Started the dashboard improvements.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open owner Work Review' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Unlock Agent HQ' })).toHaveCount(0);
    const accounts = page.getByRole('region', { name: 'Work Review accounts' });
    await expect(
      accounts.getByRole('button', { name: 'Disconnect old Work Review sign-in' }),
    ).toBeVisible();
    await expect(page.getByRole('region', { name: 'Keep this week up to date' })).toBeVisible();
    await page.getByRole('link', { name: 'Sources & repos', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Sources & repos', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Open owner settings' })).toHaveAttribute(
      'href',
      '/sources',
    );
    await expect(page.getByRole('heading', { name: 'Reset Agent HQ', exact: true })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

    advance(8 * 60 * 60 * 1_000);
    await page.reload();
    await expect(page.getByText(/reopen.*Paseo/i)).toBeVisible();
  });
});

test('generates the first review in Paseo using an existing Sources sign-in @a11y @responsive', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await withPrivateShare(page, async ({ origin, share }) => {
    let status = 'disconnected';
    let generating = false;
    let ready = false;
    let phase = 'preparing';
    const writes: unknown[] = [];
    const generations: unknown[] = [];
    const saved = {
      version: 1,
      createdAt: new Date(FIXED_NOW).toISOString(),
      headline: 'I finished the first work review.',
      headlineEvidence: [],
      bullets: [],
      coverage: [],
    };
    const reviewState = () => ({
      status: ready || !generating ? 'idle' : 'running',
      review: ready ? saved : null,
      versions: ready ? [1] : [],
      changed: false,
      locked: false,
      message: null,
      ...(generating && !ready ? { phase, coverage: ['495 session-days in this scope.'] } : {}),
    });
    await page.route(
      (url) => url.origin === origin && url.pathname === '/api/work-review',
      (route) => route.fulfill({ json: reviewState() }),
    );
    await page.route(`${origin}/api/work-review/generate?**`, async (route) => {
      const request = route.request();
      expect(await request.headerValue('x-agent-productivity-browser-session')).toBeTruthy();
      generations.push(request.postDataJSON());
      generating = true;
      await route.fulfill({ status: 202, json: reviewState() });
    });
    await page.route(`${origin}/api/work-review/account`, async (route) => {
      const account = { status, account: null, message: null };
      await route.fulfill({
        json: {
          ...account,
          providers: [{ ...account, provider: 'chatgpt', source: 'sources' }],
        },
      });
    });
    const optIn = { enabled: true, provider: 'chatgpt', source: 'sources' };
    page.on('request', (request) => {
      if (request.url() === `${origin}/api/work-review/automation` && request.method() === 'POST')
        writes.push(request.postDataJSON());
    });

    const url = `${origin}/paseo/delivery?section=work-review`;
    await page.goto(`${url}#ticket=${share.issueBrowserTicket()!.ticket}`);
    const activation = page.getByRole('region', { name: 'Generate a work review' });
    const turnOn = page.getByRole('button', { name: 'Turn on automatic refresh' });
    const automation = page.getByRole('region', { name: 'Keep this week up to date' });
    await turnOn.click();
    await expect(automation).toContainText('On. Waiting for a Work Review connection.');
    await page.reload();
    await expect(automation).toContainText('On. Waiting for a Work Review connection.');
    await automation.getByRole('button', { name: 'Turn off automatic refresh' }).click();
    await expect(turnOn).toBeEnabled();
    expect(writes).toEqual([optIn, { enabled: false }]);
    await expect(activation.getByRole('button', { name: 'Generate with ChatGPT' })).toHaveCount(0);
    await expect(activation.getByRole('button', { name: 'Continue with ChatGPT' })).toHaveCount(0);
    await activation.getByRole('link', { name: 'Open Sources & repos' }).click();
    await expect(page).toHaveURL(`${origin}/paseo/sources`);
    status = 'connected';
    await page.goBack();
    await expect(activation).toContainText('ChatGPT plan · Existing sign-in');
    await page.getByRole('link', { name: 'Overview', exact: true }).click();
    const overview = `${origin}/paseo`;
    await expect(page).toHaveURL(overview);
    const card = page.getByRole('button', { name: /^Work Review/ });
    await card.click();
    const review = page.getByRole('dialog', { name: 'Weekly work review' });
    const generate = review.getByRole('button', { name: 'Generate with ChatGPT' }).last();
    const disclosure = review.getByRole('region', { name: /^Generate with ChatGPT/ });
    await expect(
      disclosure.getByRole('button', { name: 'Generate with ChatGPT' }),
    ).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
    await review.evaluate(async (element) => {
      await Promise.allSettled(
        element.getAnimations({ subtree: true }).map((animation) => animation.finished),
      );
    });
    expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
    await review.screenshot({
      path: test.info().outputPath('work-review-first-consent-phone.png'),
      animations: 'disabled',
    });
    await expect(disclosure).toContainText('selected session excerpts and pull request metadata');
    await expect(disclosure).toContainText(
      'global Codex instructions and the path of an empty working folder',
    );
    await disclosure.getByRole('button', { name: 'Cancel' }).click();
    expect(generations).toEqual([]);
    await generate.click();
    await disclosure.getByRole('button', { name: 'Generate with ChatGPT' }).click();
    await expect(review).toContainText('Preparing evidence…');
    await expect(review).toContainText('495 session-days in this scope.');
    phase = 'writing';
    await expect(review).toContainText('Writing review…');
    expect(generations).toEqual([{ consent: true, provider: 'chatgpt', source: 'sources' }]);
    ready = true;
    await expect(review.getByRole('heading', { name: saved.headline })).toBeVisible();
    await expect(review.getByRole('button', { name: 'Copy update' })).toBeVisible();
    await expect(page).toHaveURL(overview);
    await review.getByRole('link', { name: 'Manage review' }).click();
    await expect(turnOn).toBeEnabled();
    expect(writes).toEqual([optIn, { enabled: false }]);
    await turnOn.click();
    await expect(page.getByRole('button', { name: 'Turn off automatic refresh' })).toBeEnabled();
    expect(writes).toEqual([optIn, { enabled: false }, optIn]);
    await expect(page).toHaveURL(url);
    await expect(page.getByRole('heading', { name: 'Unlock Agent HQ' })).toHaveCount(0);
    expect(await page.context().cookies()).toEqual([]);
  });
});
