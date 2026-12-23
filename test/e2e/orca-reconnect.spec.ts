import { buildOrcaPanel } from '../../scripts/pack-orca.ts';
import { createWorld } from './helpers/world';
import { createHqHandler } from '../../src/shared/orca-request.ts';
import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures';
import { ORIGIN, serveBuild } from './helpers/virtualOrigin';

const proof = 'ABCD 1234 ABCD 1234 ABCD 1234 ABCD 1234';
test('automatic host verifies once and can turn off access @responsive @a11y', async ({
  page,
}, info) => {
  const dir = info.outputPath('panel');
  await buildOrcaPanel(dir);
  await serveBuild(page, dir);
  await page.clock.install();
  let connected = false,
    stopped = false;
  const actions: string[] = [];
  await page.exposeFunction('mockOrca', (_name: string, { action }: { action: string }) => {
    actions.push(action);
    if (action === 'stop') stopped = true;
    if (action === 'scan' || action === 'open') return { state: 'choose', hosts: [] };
    return {
      active: !stopped,
      automatic: !stopped && !connected,
      remembered: !stopped && connected,
      viewerLabel: 'Laptop',
      pending: null,
    };
  });
  await page.addInitScript(() =>
    Object.assign(window, { orca: { plugin: { request: Reflect.get(window, 'mockOrca') } } }),
  );
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto(ORIGIN + '/index.html');
  await expect(page.getByRole('heading', { name: 'Ready for Laptop' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Turn off automatic access' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([]);
  connected = true;
  await page.clock.fastForward(3200);
  await expect(page.getByRole('heading', { name: 'Sharing from this Mac' })).toBeVisible();
  expect(actions.every((a) => a === 'status')).toBe(true);
  await page.getByRole('button', { name: 'Revoke access' }).click();
  await expect(page.getByRole('heading', { name: 'Choose a data Mac' })).toBeVisible();
  expect(stopped).toBe(true);
});

test('an outgoing Orca pairing switches the open waiting panel to viewer discovery', async ({
  page,
}, info) => {
  const dir = info.outputPath('panel');
  await buildOrcaPanel(dir);
  await serveBuild(page, dir);
  await page.clock.install();
  const actions: string[] = [];
  await page.exposeFunction('mockOrca', (_method: string, { action }: { action: string }) => {
    actions.push(action);
    if (actions.length === 1) return { active: true, automatic: true, viewerLabel: 'Other Mac' };
    if (action === 'status') return { active: false, automatic: false };
    return { state: 'unverified', hosts: [{ id: 'data', label: 'Mini' }] };
  });
  await page.addInitScript(() =>
    Object.assign(window, { orca: { plugin: { request: Reflect.get(window, 'mockOrca') } } }),
  );
  await page.goto(ORIGIN + '/index.html');
  await expect(page.getByRole('heading', { name: 'Ready for Other Mac' })).toBeVisible();
  await page.clock.fastForward(3000);
  await expect(page.getByText(/private Tailscale HTTPS/)).toBeVisible();
  await expect(page.getByText(/pair manually|fingerprint|approve and remember/i)).toHaveCount(0);
  expect(actions).toEqual(['status', 'status', 'open']);
});

test('Agent HQ · explicit host approval, reconnect and revoke @responsive @a11y', async ({
  page,
}, info) => {
  let cleanupPending = false,
    pending = false,
    active = false,
    approved = false,
    calls = 0;
  await page.clock.install();
  const dir = info.outputPath('panel');
  await buildOrcaPanel(dir);
  await serveBuild(page, dir);
  await page.exposeFunction(
    'mockOrca',
    (_name: string, { action, id }: { action: string; id?: string }) => {
      if (action === 'scan' || action === 'open') return { state: 'choose', hosts: [] };
      if (action === 'devices') return { devices: [{ id: 'device', label: 'My laptop' }] };
      if (action === 'allow' && id === 'device') active = true;
      if (action === 'approve' && id === proof) {
        approved = true;
        pending = false;
        calls++;
      }
      if (action === 'stop') {
        approved = false;
        active = false;
      }
      if (action === 'cleanup') throw Error('still closing');
      return {
        cleanupPending,
        active,
        refreshes: 0,
        remembered: approved,
        pending: pending ? proof : undefined,
      };
    },
  );
  await page.addInitScript(() => {
    Object.assign(window, { orca: { plugin: { request: Reflect.get(window, 'mockOrca') } } });
  });
  await page.setViewportSize({ width: 320, height: 680 });
  await page.goto(ORIGIN + '/index.html');
  await page.getByRole('button', { name: 'Share this Mac’s dashboard' }).click();
  await page.getByRole('button', { name: 'Pair with My laptop' }).click();
  await expect(page.getByText('Waiting for the viewing Mac')).toBeVisible();
  pending = true;
  await page.clock.fastForward(3200);
  await expect(page.getByText(proof)).toBeVisible();
  expect(calls).toBe(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const findings = await new AxeBuilder({ page }).analyze();
  expect(findings.violations.map((v) => v.id)).toEqual([]);
  await page.getByRole('button', { name: 'Approve and remember' }).press('Enter');
  await expect(page.getByText('Sharing from this Mac')).toBeVisible();
  await page.setViewportSize({ width: 960, height: 720 });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Revoke access' })).toBeVisible();
  expect(calls).toBe(1);
  active = false;
  cleanupPending = true;
  await page.clock.fastForward(2800);
  await page.getByRole('button', { name: 'Check route removal' }).click();
  expect(approved).toBe(true);
  await expect(page.getByRole('button', { name: 'Revoke access' })).toBeVisible({ timeout: 1200 });
  await page.getByRole('button', { name: 'Revoke access' }).click();
  await expect(page.getByRole('button', { name: 'Revoke access' })).toHaveCount(0);
  cleanupPending = false;
  await page.reload();
  await expect(page.getByRole('button', { name: 'Share this Mac’s dashboard' })).toBeVisible();
  expect(approved).toBe(false);
});

test('a reinstalled viewer opens the mini automatically when it wakes, including after reload', async ({
  page,
}, info) => {
  const dir = info.outputPath('panel');
  await buildOrcaPanel(dir);
  await serveBuild(page, dir);
  await page.clock.install();
  const world = createWorld({ hq: 'office' });
  const handle = createHqHandler('0.0.0-world', async (url, init) => {
    const headers = new Headers(init.headers);
    headers.set('host', new URL(url).host);
    return world.app.request(url, { ...init, headers }, { remoteOrca: true });
  });
  const calls: string[] = [];
  let awake = false;
  await page.exposeFunction(
    'mockOrca',
    (
      name: string,
      input: { action: string; session?: string; operation?: { method: string; url: string } },
    ) => {
      if (name === 'hq.connection') {
        calls.push(input.action);
        if (input.action === 'status') return { active: false };
        if (input.action !== 'open') throw Error();
        return awake
          ? { state: 'ready', local: false, label: 'Mini', session: 'remote', hosts: [] }
          : { state: 'unavailable', hosts: [] };
      }
      if (name !== 'hq.request' || input.session !== 'remote' || !input.operation) throw Error();
      return handle(input.operation, {
        panel: { surface: 'panel', id: 'one', contributionId: 'hq' },
        signal: new AbortController().signal,
      });
    },
  );
  await page.addInitScript(() =>
    Object.assign(window, { orca: { plugin: { request: Reflect.get(window, 'mockOrca') } } }),
  );
  try {
    await page.goto(ORIGIN + '/index.html');
    await expect(page.getByText('Waiting for the data Mac')).toBeVisible();
    awake = true;
    await page.clock.fastForward(13000);
    const header = page.getByRole('button', { name: 'Manage data Mac · Mini' });
    await expect(header).toBeVisible();
    await expect(page.getByText('6 working · 1 needs you')).toBeVisible();
    await page.reload();
    await expect(header).toBeVisible();
    expect(calls).toEqual(['status', 'open', 'status', 'open', 'status', 'open']);
  } finally {
    world.close();
  }
});

test('the viewer uses only a readable first bootstrap, then reads through the transport', async ({
  page,
}, info) => {
  const dir = info.outputPath('panel');
  // Match pack:orca. Development StrictMode remounts the fallback query.
  const previous = process.env.NODE_ENV;
  try {
    process.env.NODE_ENV = 'production';
    await buildOrcaPanel(dir);
  } finally {
    if (previous === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previous;
  }
  await serveBuild(page, dir);
  await page.clock.install();
  const world = createWorld({ hq: 'office' });
  const handle = createHqHandler('0.0.0-world', async (url, init) => {
    const headers = new Headers(init.headers);
    headers.set('host', new URL(url).host);
    return world.app.request(url, { ...init, headers }, { remoteOrca: true });
  });
  const caller = {
    panel: { surface: 'panel', id: 'one', contributionId: 'hq' },
    signal: new AbortController().signal,
  };
  let bootstrap: string | undefined;
  let reads = 0;
  await page.exposeFunction(
    'mockOrca',
    (
      name: string,
      input: { action: string; session?: string; operation?: { method: string; url: string } },
    ) => {
      if (name === 'hq.connection') {
        if (input.action === 'status') return { active: false };
        if (input.action !== 'open') throw Error();
        return {
          state: 'ready',
          local: false,
          label: 'Mini',
          session: 'remote',
          hosts: [],
          bootstrap,
        };
      }
      if (name !== 'hq.request' || input.session !== 'remote' || !input.operation) throw Error();
      if (input.operation.url === '/api/bootstrap') reads++;
      return handle(input.operation, caller);
    },
  );
  await page.addInitScript(() =>
    Object.assign(window, { orca: { plugin: { request: Reflect.get(window, 'mockOrca') } } }),
  );
  try {
    const { body } = await handle({ method: 'GET', url: '/api/bootstrap' }, caller);
    const variants: [name: string, value: string | undefined, initialReads: number][] = [
      ['readable', body, 0],
      ['absent', undefined, 1],
      ['not JSON', '{', 1],
      ['wrong shape', '{"setupComplete":true}', 1],
      ['Paseo managed', JSON.stringify({ ...JSON.parse(body), paseoManaged: true }), 1],
    ];
    for (const [name, value, initialReads] of variants) {
      bootstrap = value;
      reads = 0;
      await page.goto(ORIGIN + '/index.html');
      await expect(page.getByRole('button', { name: 'Manage data Mac · Mini' })).toBeVisible();
      await expect(page.getByText('6 working · 1 needs you')).toBeVisible();
      expect(reads, name).toBe(initialReads);
      await page.clock.fastForward(31000);
      await expect.poll(() => reads, name).toBeGreaterThan(initialReads);
    }
  } finally {
    world.close();
  }
});

test('the viewer recovers without retrying a refresh or showing local data', async ({
  page,
}, info) => {
  const dir = info.outputPath('panel');
  await buildOrcaPanel(dir);
  await serveBuild(page, dir);
  await page.clock.install();
  const world = createWorld({ hq: 'office' });
  let ready = false,
    offline = false;
  const writes: string[] = [];
  const handle = createHqHandler('0.0.0-world', async (url, init) => {
    const headers = new Headers(init.headers);
    headers.set('host', new URL(url).host);
    return world.app.request(url, { ...init, headers }, { remoteOrca: true });
  });
  const calls: string[] = [];
  await page.exposeFunction(
    'mockOrca',
    (
      name: string,
      input: { action: string; session?: string; operation?: { method: string; url: string } },
    ) => {
      if (name === 'hq.connection') {
        calls.push(input.action);
        if (input.action === 'status' || input.action === 'manage') return { active: false };
        if (input.action === 'scan')
          return { state: 'choose', hosts: [{ id: 'choice', label: 'Mini' }] };
        if (offline) return { state: 'unavailable', hosts: [] };
        if (!ready)
          return { state: 'pending', id: 'choice', fingerprint: proof, hosts: [], label: 'Mini' };
        return { state: 'ready', label: 'Mini', hosts: [], session: 'approved', local: false };
      }
      if (name !== 'hq.request' || input.session !== 'approved' || !input.operation) throw Error();
      if (input.operation.method === 'POST') {
        writes.push(input.operation.url);
        offline = true;
        throw Error('lost response');
      }
      return handle(input.operation, {
        panel: { surface: 'panel', id: 'one', contributionId: 'hq' },
        signal: new AbortController().signal,
      });
    },
  );
  await page.addInitScript(() =>
    Object.assign(window, { orca: { plugin: { request: Reflect.get(window, 'mockOrca') } } }),
  );
  try {
    await page.goto(ORIGIN + '/index.html');
    await expect(page.getByText(proof)).toBeVisible();
    await page.getByRole('button', { name: 'Choose another Mac' }).click();
    await expect(page.getByText('Choose a data Mac')).toBeVisible();
    await page.clock.fastForward(6000);
    expect(calls.filter((c) => c === 'choose')).toHaveLength(0);
    await page.getByRole('button', { name: 'Mini', exact: true }).click();
    await expect(page.getByText(proof)).toBeVisible();
    ready = true;
    await page.clock.fastForward(4700);
    await expect(page.getByText('6 working · 1 needs you')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Manage data Mac · Mini' })).toBeVisible();
    await page.getByRole('link', { name: 'Overview' }).click();
    await page.getByRole('button', { name: 'Refresh', exact: true }).click();
    await expect(page.getByRole('main').getByRole('alert')).toContainText('Connection interrupted');
    await page.clock.fastForward(6500);
    await expect(page.getByText('Waiting for the data Mac')).toBeVisible();
    offline = false;
    await page.clock.fastForward(13000);
    await expect(page.getByText('6 working · 1 needs you')).toBeVisible();
    expect(calls).not.toContain('local');
    expect(writes.filter((path) => path === '/api/refresh')).toHaveLength(1);
    expect(new Set(writes).size).toBe(writes.length);
  } finally {
    world.close();
  }
});
test('failed local startup and failed switching both return to an inventory-only picker', async ({
  page,
}, info) => {
  const dir = info.outputPath('panel');
  await buildOrcaPanel(dir);
  await serveBuild(page, dir);
  await page.clock.install();
  const calls: string[] = [];
  await page.exposeFunction('mockOrca', (name: string, { action }: { action: string }) => {
    if (name === 'hq.request') throw Error('local service unavailable');
    calls.push(action);
    if (action === 'open')
      return { state: 'ready', session: 'local', label: 'This Mac', local: true, hosts: [] };
    if (action === 'scan') return { state: 'choose', hosts: [{ label: 'Other Mac', id: 'two' }] };
    if (action === 'choose') return { state: 'unavailable', hosts: [] };
    return { active: false };
  });
  await page.addInitScript(() =>
    Object.assign(window, { orca: { plugin: { request: Reflect.get(window, 'mockOrca') } } }),
  );
  await page.goto(ORIGIN + '/index.html');
  await page.getByRole('button', { name: 'Manage connection' }).click({ timeout: 3000 });
  await page.getByRole('button', { name: 'Other Mac' }).click();
  await expect(page.getByText(/Could not switch/)).toBeVisible();
  await page.clock.fastForward(20000);
  expect(calls.filter((c) => c === 'open')).toHaveLength(1);
  await expect(page.getByRole('button', { name: 'Other Mac' })).toBeVisible();
});
test('leaving a pairing poll discards its late success and Keychain retry preserves consent', async ({
  page,
}, info) => {
  const dir = info.outputPath('panel');
  await buildOrcaPanel(dir);
  await serveBuild(page, dir);
  await page.clock.install();
  let locked = true,
    polling = false,
    release!: () => void;
  const wait = new Promise<void>((resolve) => {
    release = resolve;
  });
  const actions: string[] = [];
  await page.exposeFunction('mockOrca', async (name: string, { action }: { action: string }) => {
    actions.push(action ?? name);
    if (action === 'status') return { blocked: locked, canRetry: locked, remembered: false };
    if (action === 'retry-storage') {
      locked = false;
      return { active: false };
    }
    if (action === 'open')
      return { state: 'pending', id: 'id', fingerprint: proof, label: 'Mini', hosts: [] };
    if (action === 'choose') {
      polling = true;
      await wait;
      return { state: 'ready', session: 'stale', label: 'Mini', local: false, hosts: [] };
    }
    if (action === 'manage') return { active: false };
    return { state: 'choose', hosts: [] };
  });
  await page.addInitScript(() =>
    Object.assign(window, { orca: { plugin: { request: Reflect.get(window, 'mockOrca') } } }),
  );
  await page.goto(ORIGIN + '/index.html');
  await page.getByRole('button', { name: 'Retry Keychain' }).click({ timeout: 1700 });
  expect(actions).not.toContain('stop');
  await page.reload();
  await expect(page.getByText(proof)).toBeVisible();
  await page.clock.fastForward(5000);
  await expect.poll(() => polling).toBeTruthy();
  await page.getByRole('button', { name: 'Choose another Mac' }).click();
  await expect(page.getByText('Choose a data Mac')).toBeVisible();
  release();
  await page.clock.fastForward(6000);
  await expect(page.getByText('Choose a data Mac')).toBeVisible();
  expect(actions).not.toContain('hq.request');
});
