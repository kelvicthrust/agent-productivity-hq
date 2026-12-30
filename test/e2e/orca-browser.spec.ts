import { execFileSync } from 'node:child_process';
import { createBrowserHandoff } from '../../plugins/orca-agent-productivity/browser-handoff.ts';
import { createMachines } from '../../plugins/orca-agent-productivity/machines.ts';
import { panelHandler } from '../../plugins/orca-agent-productivity/panel-handler.ts';
import { HQ_HOOKS_PROMPT_KEY } from '../../src/client/lib/shownOnce';
import { createHqHandler } from '../../src/shared/orca-request.ts';
import { expect, test } from './fixtures';
import { ORIGIN, serveBuild } from './helpers/virtualOrigin';
import { createWorld } from './helpers/world';

test('Open in browser follows the selected Orca dashboard and never switches an old tab', async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const dir = info.outputPath('plugin');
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
  const browser = createBrowserHandoff(dir);
  const world = createWorld({ hq: 'office' });
  const writes: boolean[] = [];
  const dashboard = (remoteOrca: boolean) =>
    createHqHandler('0.0.0-world', async (url, init) => {
      const headers = new Headers(init.headers);
      headers.set('host', new URL(url).host);
      if (new URL(url).pathname === '/api/refresh' && init.method === 'POST')
        writes.push(remoteOrca);
      return world.app.request(url, { ...init, headers }, { remoteOrca });
    });
  const machines = createMachines({
    label: 'Laptop',
    local: dashboard(false),
    list: async () => [
      {
        label: 'Studio',
        id: '211d7917-2b77-4b9f-909a-9cf1bab71016',
        installationId: 'studio',
        pairedDeviceId: 'viewer',
        pairingRevision: 1,
        runtimeId: null,
        tailnetHost: 'studio.example.ts.net',
      },
    ],
    create: ({ id, label }) => ({
      scan: async () => ({ state: 'ready' as const, id, label, hosts: [] }),
      request: dashboard(true),
      close: () => {},
    }),
  });
  const unexpected = async () => {
    throw Error('unexpected access change');
  };
  const handler = panelHandler(
    {
      state: () => ({
        active: false,
        automatic: false,
        viewerLabel: null,
        cleanupPending: false,
        remembered: false,
        pending: null,
        blocked: false,
        canRetry: false,
      }),
      retryRestore: unexpected,
      approve: unexpected,
      revoke: unexpected,
      start: unexpected,
      stop: unexpected,
    },
    machines,
    async () => [],
  );
  const caller = {
    panel: { id: 'panel', surface: 'panel', contributionId: 'hq' },
    signal: new AbortController().signal,
  };
  try {
    await serveBuild(page, dir);
    let launch = '';
    let denied = true;
    await page.exposeFunction('launch', (url: string) => {
      if (denied) return { opened: false };
      launch = url;
      return { opened: true };
    });
    await page.exposeFunction('worker', (name: string, input: unknown) => {
      if (name === 'hq.connection') return handler(input, caller);
      if (name === 'hq.request') return handler.request(input, caller);
      if (name === 'hq.browser')
        return browser.issue(handler.browser(input, caller), caller.signal);
      throw Error('unexpected method');
    });
    await page.context().addInitScript((key) => {
      if (location.protocol === 'http:') localStorage.setItem(key, '1');
    }, HQ_HOOKS_PROMPT_KEY);
    await page.addInitScript(() =>
      Object.assign(window, {
        orca: {
          plugin: { request: Reflect.get(window, 'worker') },
          shell: { openExternal: Reflect.get(window, 'launch') },
        },
      }),
    );
    await page.goto(ORIGIN + '/index.html');
    const open = page.getByRole('button', { name: 'Open in browser' });
    await page.getByRole('button', { name: 'Studio' }).click();
    await expect(page.getByText('6 working · 1 needs you')).toBeVisible();
    await page.setViewportSize({ width: 320, height: 780 });
    await open.click();
    await expect(page.getByText(/Couldn’t open HQ in your browser/).first()).toBeVisible();
    denied = false;
    const tab = await page.context().newPage();
    const closed = 'Reopen this dashboard from Agent HQ in Orca.';
    for (const machine of ['Studio', 'Laptop']) {
      launch = '';
      const remote = machine === 'Studio';
      if (remote) await page.getByRole('link', { name: 'Overview', exact: true }).first().click();
      await open.click();
      await expect.poll(() => Boolean(launch)).toBe(true);
      await page.getByRole('banner').screenshot({ path: info.outputPath(machine + '-header.png') });
      // Freeze the one-time exchange so even a fast machine renders the loading state.
      let release!: () => void;
      const ready = new Promise<void>((resolve) => {
        release = resolve;
      });
      await tab.route(
        '**/_hq/open',
        async (route) => {
          await ready;
          await route.continue();
        },
        { times: 1 },
      );
      try {
        await tab.setViewportSize({ width: remote ? 390 : 1280, height: 800 });
        await tab.emulateMedia({
          colorScheme: remote ? 'dark' : 'light',
          reducedMotion: remote ? 'reduce' : 'no-preference',
        });
        await tab.goto(launch);
        const loader = tab.getByRole('status').filter({ hasText: 'Opening dashboard…' });
        await expect(loader).toBeVisible();
        await expect(loader.locator('svg')).toBeVisible();
        if (remote)
          await expect(loader.locator('.animate-spin')).toHaveCSS('animation-name', 'none');
        await tab.screenshot({ path: info.outputPath(machine + '-loading.png') });
      } finally {
        release();
      }
      await tab.setViewportSize({ width: 1280, height: 800 });
      await expect(tab.getByRole('banner').getByTitle(machine)).toBeVisible();
      expect(new URL(tab.url()).hash).toBe('');
      expect(new URL(tab.url()).pathname).toBe(remote ? '/' : '/hq');
      await expect(
        tab.getByRole('button', { name: /Open in browser|Switch machine|Manage data Mac/ }),
      ).toHaveCount(0);
      await tab.reload();
      if (remote)
        await expect(tab.getByRole('group', { name: 'Merged PRs', exact: true })).toBeVisible();
      else await expect(tab.getByText('6 working · 1 needs you')).toBeVisible();
      await tab
        .getByRole('button', { name: /^Refresh/ })
        .first()
        .click();
      await expect.poll(() => writes.at(-1)).toBe(remote);
      if (!remote) break;
      const replay = await page.context().newPage();
      await replay.goto(launch);
      await expect(replay.getByText(closed)).toBeVisible();
      await replay.close();
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.getByRole('button', { name: /Switch machine/ }).click();
      await page.getByRole('button', { name: 'Laptop This Mac' }).click();
      await expect(page.getByRole('button', { name: 'Switch machine: Laptop' })).toBeVisible();
      await tab.reload();
      await expect(tab.getByText(closed)).toBeVisible();
    }
    expect(writes).toEqual([true, false]);
  } finally {
    await handler.dispose();
    await browser.close();
    world.close();
  }
});
