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
  const reads: string[] = [];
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
        reads.push(input.operation.url);
        if (input.operation.url === '/api/hq') {
          const roster = answer('roster', input.session);
          if (roster) return { status: 200, body: JSON.stringify(roster) };
        }
        const reply = handle(input.operation, {
          panel: { surface: 'panel', id: 'one', contributionId: 'hq' },
          signal: new AbortController().signal,
        });
        // An older shared service can still include a healthy Paseo daemon.
        if (firstLaunch && input.operation.url === '/api/setup/discover')
          return reply.then((result) => ({
            ...result,
            body: JSON.stringify({
              ...JSON.parse(result.body),
              sources: [
                { id: 'codex', name: 'Codex', status: 'ok' },
                { id: 'claude', name: 'Claude Code', status: 'notfound' },
                { id: 'paseo', name: 'Paseo', status: 'ok' },
              ],
            }),
          }));
        return reply;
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
  return { calls, sessions, reads, close: () => world.close() };
}

const card = (page: Page, label: string) => page.getByRole('listitem').filter({ hasText: label });
const fits = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
const violations = async (page: Page) =>
  (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id);
const switcherIn = (page: Page) => page.getByRole('button', { name: /^Switch machine:/ });
const machineMenu = (page: Page) => page.getByRole('dialog', { name: 'Switch machine' });
const onMac = (label: string) => `Switch machine: ${label}`;
async function choose(page: Page, name: string) {
  await switcherIn(page).click();
  await machineMenu(page).getByRole('button', { name, exact: true }).click();
}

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

test('the first roster renders without another request and the next poll still reads live data', async ({
  page,
}, info) => {
  const panel = await openPanel(page, info, (action, id) => {
    if (action !== 'select' || id !== 'mini-1') return;
    const bootstrap = JSON.stringify({
      today: today.today,
      timezone: today.timezone,
      setupComplete: true,
      lookbackStart: '2026-01-01',
      issues: [],
      orcaHq: {
        generatedAt: '2026-12-23T18:02:00Z',
        feeds: [{ id: 'codex', status: 'live' }],
        agents: [],
        truncated: false,
        exactPrompts: 'off',
      },
    });
    return { ...selected(id), bootstrap };
  });
  try {
    await page.getByRole('button', { name: 'Mac mini' }).click();
    await expect(page.getByText(/A quiet one/)).toBeVisible();
    expect(panel.reads).not.toContain('/api/bootstrap');
    expect(panel.reads).not.toContain('/api/hq');
    await page.clock.fastForward(2500);
    await expect(page.getByText('6 working · 1 needs you')).toBeVisible();
    expect(panel.reads).toContain('/api/hq');
  } finally {
    panel.close();
  }
});

test('only the selected dashboard shows live Orca context @responsive @a11y', async ({
  page,
}, info) => {
  const title = 'Review the release checklist';
  const workspace = 'Studio-' + 'x'.repeat(70);
  const since = '2026-12-23T18:02:00Z';
  const roster = {
    generatedAt: since,
    feeds: [{ id: 'codex', status: 'live' }],
    agents: [],
    truncated: false,
    exactPrompts: 'unavailable',
    orca: {
      partial: false,
      agents: [{ agentId: null, provider: 'codex', title, workspace, state: 'working', since }],
    },
  };
  const panel = await openPanel(page, info, (action, id) => {
    if (action === 'roster' && id === 'session-mini-1') return roster;
    if (action !== 'select' || id !== 'mini-1') return;
    const bootstrap = JSON.stringify({
      today: today.today,
      timezone: today.timezone,
      setupComplete: true,
      lookbackStart: '2026-01-01',
      issues: [],
      orcaHq: roster,
    });
    return { ...selected(id), bootstrap };
  });
  try {
    await page.getByRole('button', { name: 'Mac mini' }).click();
    await expect(page.getByText(title)).toBeVisible();
    await expect(page.getByTestId('hq-scene')).toBeVisible();
    await expect(page.getByRole('list', { name: 'Sessions' })).toHaveCount(0);
    await expect(page.getByText(new RegExp(workspace))).toBeVisible();
    await expect(page.getByText(/A quiet one/)).toHaveCount(0);
    expect(await violations(page)).toEqual([]);
    for (const width of [1200, 320]) {
      await page.setViewportSize({ width, height: 830 });
      expect(await fits(page)).toBe(true);
    }
    await choose(page, 'MacBook Pro This Mac');
    await expect(switcherIn(page)).toHaveAccessibleName(onMac('MacBook Pro'));
    await expect(page.getByText(title)).toHaveCount(0);
    await expect(page.getByText(new RegExp(workspace))).toHaveCount(0);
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
    const switcher = switcherIn(page);
    const menu = machineMenu(page);
    await expect(switcher).toHaveAccessibleName(onMac('Mac mini'));
    await switcher.click();
    await expect(menu.getByRole('listitem')).toHaveText([
      'All machines',
      'MacBook Pro This Mac',
      'Mac mini',
      'Mac Studio',
    ]);
    await expect(menu.getByRole('button', { name: 'Manage access' })).toBeVisible();
    await expect(menu.locator('[aria-current="true"]')).toHaveText('Mac mini');
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(page.getByText('6 working · 1 needs you')).toBeVisible();
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 700 });
      await expect(switcher).toBeVisible();
      // The current name is shown whole.
      expect(
        await switcher
          .getByTitle('Mac mini')
          .evaluate((element) => element.scrollWidth <= element.clientWidth),
        `${width}px`,
      ).toBe(true);
      // Compact to look at, with a 44px area to touch.
      expect((await switcher.boundingBox())!.height).toBeLessThan(44);
      expect(
        await switcher.evaluate((element) => {
          const box = element.getBoundingClientRect();
          const x = box.x + box.width / 2;
          const middle = box.y + box.height / 2;
          const hits = (dy: number) => element.contains(document.elementFromPoint(x, middle + dy));
          return hits(-21) && hits(21);
        }),
        `${width}px touch area`,
      ).toBe(true);
      expect(await fits(page), `${width}px`).toBe(true);
    }
    await page.evaluate(() => Object.assign(window, { previousDocument: true }));
    const listed = panel.calls.filter((c) => c === 'machines').length;
    panel.calls.length = 0;
    // Choosing the current Mac only closes the menu.
    await choose(page, 'Mac mini');
    await expect(menu).toBeHidden();
    expect(await page.evaluate(() => 'previousDocument' in window)).toBe(true);
    await choose(page, 'MacBook Pro This Mac');
    await expect(switcher).toHaveAccessibleName(onMac('MacBook Pro'));
    await expect(page.getByText('6 working · 1 needs you')).toBeVisible();
    expect(await page.evaluate(() => 'previousDocument' in window)).toBe(false);
    expect(await page.evaluate(() => window.location.hash)).toBe('');
    expect(panel.calls).toEqual(['status', 'select local-1']);
    expect(listed).toBe(1);
    expect([...panel.sessions]).toEqual(['session-mini-1', 'session-local-1']);
    await choose(page, 'All machines');
    await expect(page.getByRole('heading', { name: 'Machines' })).toBeVisible();
    await expect.poll(() => panel.calls.filter((c) => c === 'machines').length).toBe(1);
    expect(panel.calls.filter((c) => c.startsWith('select'))).toEqual(['select local-1']);
  } finally {
    panel.close();
  }
});

test('the machine menu works by keyboard and holds long, repeated and many names @responsive @a11y', async ({
  page,
}, info) => {
  const long = 'A very long Mac Studio in the upstairs office next to the big window by the stairs';
  const roster = [
    { id: 'local-1', label: 'This Mac', local: true },
    { id: 'mini-1', label: 'Mac mini', local: false },
    { id: 'long-1', label: long, local: false },
    { id: 'mini-2', label: 'Mac mini', local: false },
    ...Array.from({ length: 12 }, (_, index) => ({
      id: `spare-${index}`,
      label: `Spare Mac ${index + 1}`,
      local: false,
    })),
  ];
  await page.setViewportSize({ width: 1280, height: 800 });
  const panel = await openPanel(page, info, (action, id) => {
    if (action === 'machines') return { machines: roster, incomplete: false };
    if (action === 'select' && id === 'mini-1') return { ...selected(id), machines: roster };
  });
  try {
    await page.getByRole('button', { name: 'Mac mini' }).first().click();
    const switcher = switcherIn(page);
    const menu = machineMenu(page);
    const items = menu.getByRole('listitem').getByRole('button');
    await expect(switcher).toHaveAccessibleName(onMac('Mac mini'));
    await expect(page.getByText('6 working · 1 needs you')).toBeVisible();

    // The closed button fits its own name, not the longest one, at the app bar's small control height.
    const button = (await switcher.boundingBox())!;
    const name = (await switcher.getByTitle('Mac mini').boundingBox())!;
    expect(button.width - name.width).toBeLessThan(60);
    const about = (await page.locator('#appbar-actions > button').last().boundingBox())!;
    expect(button.height).toBeCloseTo(about.height, 0);

    await page.setViewportSize({ width: 320, height: 560 });
    await switcher.press('Enter');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('button', { name: 'All machines' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(items.nth(1)).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(items.nth(2)).toBeFocused();
    await expect(items.nth(2)).toHaveAttribute('aria-current', 'true');
    await expect(menu.getByRole('button', { name: 'Mac mini', exact: true })).toHaveCount(2);
    await expect(menu.locator('[aria-current="true"]')).toHaveCount(1);
    await expect(menu.getByRole('button', { name: 'This Mac', exact: true })).toBeVisible();

    const wrapped = menu.getByRole('button', { name: long });
    expect((await wrapped.boundingBox())!.height).toBeGreaterThan(
      (await items.nth(1).boundingBox())!.height,
    );
    expect(await wrapped.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true,
    );
    const surface = (await menu.boundingBox())!;
    expect(surface.x).toBeGreaterThanOrEqual(0);
    expect(surface.x + surface.width).toBeLessThanOrEqual(320);
    expect(await fits(page)).toBe(true);

    // Many names scroll, and Manage access stays in view below them.
    const list = menu.getByRole('list');
    expect(await list.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(
      true,
    );
    await items.last().scrollIntoViewIfNeeded();
    await expect(items.last()).toBeInViewport();
    await expect(menu.getByRole('button', { name: 'Manage access' })).toBeInViewport();

    const menuViolations = async () =>
      (await new AxeBuilder({ page }).include('[role="dialog"]').analyze()).violations.map(
        (v) => v.id,
      );
    expect(await menuViolations()).toEqual([]);
    const current = menu.locator('[aria-current="true"]');
    const light = await current.evaluate((element) => getComputedStyle(element).backgroundColor);
    await page.evaluate(() => (document.documentElement.dataset.theme = 'dark'));
    await expect(current).not.toHaveCSS('background-color', light);
    expect(await menuViolations()).toEqual([]);

    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(switcher).toBeFocused();
    await switcher.click();
    await expect(menu).toBeVisible();
    await page.mouse.click(2, 300);
    await expect(menu).toBeHidden();
    expect(panel.calls.filter((c) => c.startsWith('select'))).toEqual(['select mini-1']);

    await choose(page, 'Manage access');
    await expect(page.getByRole('heading', { name: 'Manage access' })).toBeVisible();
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
    const switcher = switcherIn(page);
    await expect(switcher).toHaveAccessibleName(onMac('MacBook Pro'));
    await expect(page.getByText(/Orca adds live agent/)).toBeVisible();
    await expect(page.getByText(/^1 of 2 sources found/)).toBeVisible();
    await expect(page.getByText(/Paseo/)).toHaveCount(0);
    expect(await fits(page)).toBe(true);
    await choose(page, 'Mac mini');
    await expect(switcher).toHaveAccessibleName(onMac('Mac mini'));
    await expect(page.getByRole('heading', { level: 1, name: /^Setup/ })).toBeVisible();
    await expect(page.getByText(/^1 of 2 sources found/)).toBeVisible();
    await expect(page.getByText(/Paseo/)).toHaveCount(0);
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
    const switcher = switcherIn(page);
    await expect(switcher).toHaveAccessibleName(onMac('Mac mini'));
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
      await expect(switcher).toHaveAccessibleName(onMac('Mac mini'), { timeout: 1000 });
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
    const switcher = switcherIn(page);
    await expect(switcher).toHaveAccessibleName(onMac('Mac mini'));
    restarted = true;
    panel.calls.length = 0;
    await choose(page, 'Mac Studio');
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

test('the local card recovers from an upgrade without blocking remote summaries or retrying writes', async ({
  page,
}, info) => {
  let updating = true;
  const panel = await openPanel(page, info, (action, id) => {
    if (action === 'summary' && id === 'local-1' && updating) return { state: 'updating' };
  });
  try {
    const local = card(page, 'MacBook Pro');
    await expect(local.getByRole('status')).toContainText('Finishing update');
    await expect(card(page, 'Mac mini')).toContainText('1.2M');
    await expect(local.getByRole('button')).toHaveCount(0);
    for (let attempt = 2; attempt <= 14; attempt++) {
      await page.clock.runFor(5000);
      await expect
        .poll(() => panel.calls.filter((c) => c === 'summary local-1').length)
        .toBeGreaterThanOrEqual(attempt);
    }
    updating = false;
    await page.clock.runFor(10000);
    await expect(local).toContainText('1.2M');
    expect(panel.calls.some((call) => call.startsWith('select'))).toBe(false);
    await page.getByRole('button', { name: 'MacBook Pro This Mac' }).click();
    await expect(switcherIn(page)).toHaveAccessibleName(onMac('MacBook Pro'));
  } finally {
    panel.close();
  }
});

test('a persistently busy older service gets actionable guidance and still recovers', async ({
  page,
}, info) => {
  let busy = true;
  const panel = await openPanel(page, info, (action, id) =>
    action === 'summary' && busy && id === 'local-1' ? { state: 'updating' } : undefined,
  );
  try {
    const local = card(page, 'MacBook Pro');
    await expect(local).toContainText('Finishing update');
    await page.clock.runFor(105000);
    await expect(local).toContainText('older version');
    busy = false;
    await page.getByRole('button', { name: 'Check again: MacBook Pro' }).click();
    await expect(local).toContainText('1.2M');
  } finally {
    panel.close();
  }
});
