import AxeBuilder from '@axe-core/playwright';
import type { Page, TestInfo } from '@playwright/test';
import { buildOrcaPanel } from '../../scripts/pack-orca.ts';
import { createHqHandler } from '../../src/shared/orca-request.ts';
import { test, expect } from './fixtures';
import { ORIGIN, serveBuild } from './helpers/virtualOrigin';
import { createWorld } from './helpers/world';

const proof = 'ABCD 1234 ABCD 1234 ABCD 1234 ABCD 1234';
const macs = [
  { id: 'local-1', label: 'MacBook Pro', local: true },
  { id: 'mini-1', label: 'Mac mini', local: false },
  { id: 'studio-1', label: 'Mac Studio', local: false },
];
const idle = {
  active: false,
  remembered: false,
  pending: null,
  cleanupPending: false,
  blocked: false,
};
const today = {
  state: 'ready',
  today: '2026-12-23',
  timezone: 'America/Los_Angeles',
  sessions: 5,
  tokens: { codex: 1_200_000, claude: 402_000 },
  mergedPrs: 2,
  lastSync: '2026-12-23T18:02:00Z',
  partial: false,
  refreshFailed: false,
};
const selected = (id: string) => {
  const mac = macs.find((m) => m.id === id);
  if (!mac) throw Error('unknown id');
  const { label, local } = mac;
  return { state: 'ready', id, label, local, machines: macs, session: 'session-' + id, hosts: [] };
};
const hold = () => {
  let release!: (value: unknown) => void;
  const reply = new Promise<unknown>((resolve) => {
    release = resolve;
  });
  return { reply, release };
};

// A synthetic worker: no credentials, and dashboard reads go to a seeded world.
async function openPanel(
  page: Page,
  info: TestInfo,
  answer: (action: string, id?: string) => unknown = () => undefined,
  offline: () => boolean = () => false,
  firstLaunch = false,
) {
  const dir = info.outputPath('panel');
  await buildOrcaPanel(dir);
  await serveBuild(page, dir);
  await page.clock.install();
  const world = createWorld(firstLaunch ? { firstLaunch } : { hq: 'office' });
  const handle = createHqHandler('0.0.0-world', async (url, init) => {
    const headers = new Headers(init.headers);
    headers.set('host', new URL(url).host);
    return world.app.request(url, { ...init, headers }, { remoteOrca: true });
  });
  const calls: string[] = [];
  const sessions = new Set<string>();
  await page.exposeFunction(
    'mockOrca',
    (
      name: string,
      input: {
        action: string;
        id?: string;
        session?: string;
        operation?: { method: string; url: string };
      },
    ) => {
      if (name === 'hq.request') {
        if (offline() || !input.session || !input.operation) throw Error('unreachable');
        sessions.add(input.session);
        return handle(input.operation, {
          panel: { surface: 'panel', id: 'one', contributionId: 'hq' },
          signal: new AbortController().signal,
        });
      }
      const { action, id } = input;
      calls.push(id ? `${action} ${id}` : action);
      const custom = answer(action, id);
      if (custom !== undefined) return custom;
      if (action === 'status') return { ...idle, fleet: true };
      if (action === 'machines') return { machines: macs, incomplete: false };
      if (action === 'summary') return today;
      if (action === 'select' && id) return selected(id);
      if (action === 'manage') return idle;
      throw Error('unexpected action');
    },
  );
  await page.addInitScript(() =>
    Object.assign(window, { orca: { plugin: { request: Reflect.get(window, 'mockOrca') } } }),
  );
  await page.goto(ORIGIN + '/index.html');
  return { calls, sessions, close: () => world.close() };
}

const card = (page: Page, label: string) => page.getByRole('listitem').filter({ hasText: label });
const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id);

test('each Mac loads on its own, without totals or invented zeros @responsive @a11y', async ({
  page,
}, info) => {
  const slow = hold();
  let waiting = true,
    failing = false;
  await page.setViewportSize({ width: 390, height: 800 });
  const panel = await openPanel(page, info, (action, id) => {
    if (action !== 'summary') return;
    if (failing) throw Error('offline');
    if (id === 'mini-1' && waiting) return slow.reply;
    if (id === 'studio-1') return { state: 'missing' };
  });
  try {
    await expect(page.getByRole('heading', { level: 2 })).toHaveText([
      /MacBook Pro\s*This Mac/,
      'Mac mini',
      'Mac Studio',
    ]);
    const local = card(page, 'MacBook Pro');
    await expect(local).toContainText('1.2M');
    await expect(local).toContainText('402K');
    await expect(local).toContainText('Last sync today, 10:02 AM PT');
    const mini = card(page, 'Mac mini');
    await expect(mini).toContainText('Loading today…');
    const studio = card(page, 'Mac Studio');
    await expect(studio).toContainText('Install Agent HQ');
    await expect(studio.getByRole('definition')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Check again: Mac Studio' })).toBeVisible();
    const before = (await mini.boundingBox())?.height;
    waiting = false;
    slow.release({ ...today, mergedPrs: null });
    await expect(mini).toContainText('Not available');
    expect((await mini.boundingBox())?.height).toBe(before);
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await fits(page), `${width}px`).toBe(true);
    }
    expect(await violations(page)).toEqual([]);
    // The colour tokens key on this attribute.
    const light = await local.evaluate((element) => getComputedStyle(element).backgroundColor);
    await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
    await expect(local).not.toHaveCSS('background-color', light);
    expect(await violations(page)).toEqual([]);
    failing = true;
    await page.clock.runFor(31000);
    await expect(card(page, 'MacBook Pro')).toContainText('Couldn’t read today’s summary.');
    await expect(page.getByRole('definition')).toHaveCount(0);
    // A failed summary does not lock its Mac's dashboard away.
    await expect(page.getByRole('heading', { level: 2 }).getByRole('button')).toHaveCount(3);
  } finally {
    panel.close();
  }
});

test('access stays reachable while a Mac opens, and the late selection is dropped', async ({
  page,
}, info) => {
  const late = hold();
  const panel = await openPanel(page, info, (action) =>
    action === 'select' ? late.reply : undefined,
  );
  try {
    await page.getByRole('button', { name: 'Mac mini' }).click();
    await expect(page.getByText('Opening Mac mini…')).toHaveCount(1);
    await page.getByRole('button', { name: 'Manage access' }).click();
    await expect(page.getByRole('heading', { name: 'Manage access' })).toBeVisible();
    late.release(selected('mini-1'));
    await page.clock.runFor(6000);
    await expect(page.getByRole('heading', { name: 'Manage access' })).toBeVisible();
    expect(panel.sessions.size).toBe(0);
  } finally {
    panel.close();
  }
});

test('summary reads are bounded, and a new list never inherits numbers by name', async ({
  page,
}, info) => {
  const roster = (round: string) =>
    ['MacBook Pro', 'Mac 2', 'Mac 3', 'Mac 4', 'Mac 5', 'Mac 6'].map((label, index) => ({
      id: `${round}-${index}`,
      label,
      local: index === 0,
    }));
  const held: ((value: unknown) => void)[] = [];
  let round = 'first',
    holding = true;
  const panel = await openPanel(page, info, (action) => {
    if (action === 'machines') return { machines: roster(round), incomplete: true };
    if (action !== 'summary' || !holding) return;
    const next = hold();
    held.push(next.release);
    return next.reply;
  });
  const reads = () => panel.calls.filter((c) => c.startsWith('summary')).length;
  try {
    await expect.poll(reads).toBe(4);
    await page.clock.runFor(1000);
    expect(reads()).toBe(4);
    holding = false;
    held.splice(0).forEach((release) => release(today));
    await expect(page.getByRole('definition')).toHaveCount(24);
    // Same names under new ids: nothing carries over while the new reads are still out.
    round = 'second';
    holding = true;
    await page.getByRole('button', { name: 'List Macs again' }).click();
    await expect(page.getByText('Loading today…')).toHaveCount(6);
    await expect(page.getByRole('definition')).toHaveCount(0);
  } finally {
    panel.close();
  }
});

test('the first Mac binds in place; every later switch starts a new document @responsive', async ({
  page,
}, info) => {
  const panel = await openPanel(page, info);
  try {
    await page.getByRole('button', { name: 'Mac mini' }).press('Enter');
    const switcher = page.getByRole('combobox', { name: 'Switch machine' });
    await expect(switcher).toHaveValue('mini-1');
    await expect(switcher.getByRole('option')).toHaveText([
      'All machines',
      'MacBook Pro (This Mac)',
      'Mac mini',
      'Mac Studio',
      'Manage access',
    ]);
    await expect(page.getByText('6 working · 1 needs you')).toBeVisible();
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 700 });
      await expect(switcher).toBeVisible();
      expect((await switcher.boundingBox())!.width).toBeGreaterThanOrEqual(115);
      expect(await fits(page), `${width}px`).toBe(true);
    }
    await page.evaluate(() => Object.assign(window, { previousDocument: true }));
    const listed = panel.calls.filter((c) => c === 'machines').length;
    panel.calls.length = 0;
    await switcher.selectOption('local-1');
    await expect(switcher).toHaveValue('local-1');
    await expect(page.getByText('6 working · 1 needs you')).toBeVisible();
    expect(await page.evaluate(() => 'previousDocument' in window)).toBe(false);
    expect(await page.evaluate(() => window.location.hash)).toBe('');
    expect(panel.calls).toEqual(['status', 'select local-1']);
    expect(listed).toBe(1);
    expect([...panel.sessions]).toEqual(['session-mini-1', 'session-local-1']);
    await switcher.selectOption({ label: 'All machines' });
    await expect(page.getByRole('heading', { name: 'Machines' })).toBeVisible();
    await expect.poll(() => panel.calls.filter((c) => c === 'machines').length).toBe(1);
    expect(panel.calls.filter((c) => c.startsWith('select'))).toEqual(['select local-1']);
  } finally {
    panel.close();
  }
});

test('an unconfigured Mac can switch directly from Setup without completing it @responsive', async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 320, height: 780 });
  const panel = await openPanel(
    page,
    info,
    (action) => (action === 'summary' ? { state: 'setup' } : undefined),
    undefined,
    true,
  );
  try {
    await page.getByRole('button', { name: 'MacBook Pro This Mac', exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: /^Setup/ })).toBeVisible();
    const switcher = page.getByRole('combobox', { name: 'Switch machine' });
    await expect(switcher).toHaveValue('local-1');
    expect(await fits(page)).toBe(true);
    await switcher.selectOption('mini-1');
    await expect(switcher).toHaveValue('mini-1');
    await expect(page.getByRole('heading', { level: 1, name: /^Setup/ })).toBeVisible();
    expect(await fits(page)).toBe(true);
  } finally {
    panel.close();
  }
});

test('a sleeping Mac is reconnected by the same id, without relisting or opening another', async ({
  page,
}, info) => {
  let asleep = false;
  const panel = await openPanel(
    page,
    info,
    (action) => {
      if (action === 'select' && asleep) return { state: 'unavailable', hosts: [] };
    },
    () => asleep,
  );
  try {
    await page.getByRole('button', { name: 'Mac mini' }).click();
    const switcher = page.getByRole('combobox', { name: 'Switch machine' });
    await expect(switcher).toHaveValue('mini-1');
    panel.calls.length = 0;
    asleep = true;
    await page.clock.fastForward(31000);
    await expect(page.getByRole('heading', { name: 'Waiting for Mac mini' })).toBeVisible();
    await expect(page.getByRole('alert')).toContainText('Connection interrupted');
    await expect(async () => {
      await page.clock.fastForward(7000);
      expect(panel.calls).toContain('select mini-1');
    }).toPass();
    await expect(page.getByRole('heading', { name: 'Waiting for Mac mini' })).toBeVisible();
    asleep = false;
    await expect(async () => {
      await page.clock.fastForward(13000);
      await expect(switcher).toHaveValue('mini-1', { timeout: 1000 });
    }).toPass();
    expect([...new Set(panel.calls.filter((c) => c !== 'status'))]).toEqual(['select mini-1']);
  } finally {
    panel.close();
  }
});

test('an expired selection is reported and nothing else is opened in its place', async ({
  page,
}, info) => {
  let restarted = false;
  const panel = await openPanel(page, info, (action) => {
    if (action === 'select' && restarted) throw Error('unknown id');
  });
  try {
    await page.getByRole('button', { name: 'Mac mini' }).click();
    const switcher = page.getByRole('combobox', { name: 'Switch machine' });
    await expect(switcher).toHaveValue('mini-1');
    restarted = true;
    panel.calls.length = 0;
    await switcher.selectOption('studio-1');
    await expect(page.getByRole('alert')).toContainText('no longer be valid');
    await expect(card(page, 'MacBook Pro')).toContainText('1.2M');
    await page.clock.runFor(20000);
    expect(panel.calls.filter((c) => /^(select|open|local|choose|scan)/.test(c))).toEqual([
      'select studio-1',
    ]);
    await expect(switcher).toHaveCount(0);
  } finally {
    panel.close();
  }
});

test('approval repeats the same selection, and leaving it discards the late reply', async ({
  page,
}, info) => {
  const late = hold();
  let selects = 0;
  const panel = await openPanel(page, info, (action, id) => {
    if (action !== 'select') return;
    if (++selects === 1)
      return { state: 'pending', id, label: 'Mac mini', fingerprint: proof, hosts: [] };
    return late.reply;
  });
  try {
    await page.getByRole('button', { name: 'Mac mini' }).click();
    await expect(page.getByText(proof)).toBeVisible();
    await page.clock.fastForward(4700);
    await expect.poll(() => selects).toBe(2);
    await page.getByRole('button', { name: 'All machines' }).click();
    await expect(page.getByRole('heading', { name: 'Machines' })).toBeVisible();
    late.release(selected('mini-1'));
    await page.clock.fastForward(6000);
    await expect(page.getByRole('heading', { name: 'Machines' })).toBeVisible();
    expect(panel.sessions.size).toBe(0);
    expect(panel.calls.filter((c) => c.startsWith('select'))).toEqual([
      'select mini-1',
      'select mini-1',
    ]);
  } finally {
    panel.close();
  }
});

test('this Mac’s approval, cleanup and revoke stay reachable from the overview @a11y', async ({
  page,
}, info) => {
  let pending = true;
  const host = () => ({ ...idle, active: pending, pending: pending ? proof : null });
  const panel = await openPanel(page, info, (action) => {
    if (action === 'status') return { ...host(), fleet: true };
    if (action === 'manage') return host();
    if (action === 'stop') {
      pending = false;
      return host();
    }
  });
  try {
    await expect(page.getByRole('alert')).toContainText('waiting for your approval');
    await page.getByRole('button', { name: 'Manage access' }).press('Enter');
    await expect(page.getByText(proof)).toBeVisible();
    await expect(page.getByRole('button', { name: 'All machines' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel pairing' }).click();
    await expect(page.getByRole('heading', { name: 'Manage access' })).toBeVisible();
    await page.getByRole('button', { name: 'All machines' }).click();
    await expect(card(page, 'Mac mini')).toContainText('1.2M');
    await expect(page.getByRole('alert')).toHaveCount(0);
    expect(panel.calls).not.toContain('scan');
  } finally {
    panel.close();
  }
});
