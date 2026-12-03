import AxeBuilder from '@axe-core/playwright';
import type { Locator, Page } from '@playwright/test';
import type { PullRequest } from '../../src/shared/contracts/prs.ts';
import type {
  WorkReviewAccount,
  WorkReviewEvidence,
  WorkReviewState,
  WorkReviewVersion,
} from '../../src/shared/contracts/work-review.ts';
import { FIXED_NOW } from '../fixtures/seed.ts';
import { expect, test } from './fixtures';
import { ORIGIN } from './helpers/virtualOrigin';
import { openWorld } from './helpers/world';

const SESSION_ID = 'private-session-fixture';
const SESSION = {
  kind: 'session',
  id: SESSION_ID,
  label: 'Import follow-up session',
  date: '2026-10-30',
  repo: 'kelvin/atlas-api',
  notes: [
    'I verified the recovery sequence with a fixture import.',
    'I still need to test recovery with an older database.',
  ],
} satisfies WorkReviewEvidence;

const SHIPPED_PR = {
  kind: 'pr',
  id: 'PR_import_cursor',
  label: 'kelvin/atlas-api #23',
  date: '2026-10-30',
  repo: SESSION.repo,
} as const;
const TEAM_PR = { ...SHIPPED_PR, id: 'PR_updated_checks', label: 'kelvin/atlas-api #24' };
const PR: PullRequest = {
  id: SHIPPED_PR.id,
  repo: SHIPPED_PR.repo,
  number: 23,
  title: 'Save the durable import cursor',
  url: 'https://github.com/kelvin/atlas-api/pull/23',
  mergedAt: '2026-10-30T19:00:00.000Z',
  author: 'kelvin',
  mergedBy: 'kelvin',
  authoredByMe: true,
  linkClass: 'evidence',
  linkedSessionCount: 1,
  suggestedCount: 0,
  providers: ['codex'],
};

const REVIEW: WorkReviewVersion = {
  version: 1,
  createdAt: '2026-11-04T20:00:00.000Z',
  headline: 'I fixed imports losing their place after a restart.',
  headlineEvidence: [SESSION],
  bullets: [
    {
      kind: 'shipped',
      text: 'I shipped a fix that saves the last imported record.',
      evidence: [SHIPPED_PR],
    },
    { kind: 'team', text: 'The team merged updated checks.', evidence: [TEAM_PR] },
    {
      kind: 'progress',
      text: 'I verified the recovery sequence with a fixture import.',
      evidence: [SESSION],
    },
    {
      kind: 'open',
      text: 'I still need to test recovery with an older database.',
      evidence: [SESSION],
    },
  ],
  coverage: ['One older session had a title but no readable transcript.'],
};

const EMPTY: WorkReviewState = {
  status: 'idle',
  message: null,
  review: null,
  versions: [],
  changed: false,
  locked: true,
};

const CHATGPT_CONNECTION = {
  provider: 'chatgpt',
  source: 'sources',
  status: 'connected',
  account: 'review@example.test',
  message: null,
} as const;
const CONNECTED: WorkReviewAccount = {
  ...CHATGPT_CONNECTION,
  providers: [CHATGPT_CONNECTION],
};
const DISCONNECTED: WorkReviewAccount = {
  status: 'disconnected',
  account: null,
  message: null,
  providers: [],
};
const WEEKLY_OPT_IN = { enabled: true, provider: 'chatgpt', source: 'sources' };
const CHATGPT_CONSENT = { consent: true, provider: 'chatgpt', source: 'sources' };
const AUTOMATION_PATH = `${ORIGIN}/api/work-review/automation`;

type Generation = { body: unknown; scope: Record<string, string> };

async function mockReview(
  page: Page,
  read: (query: URLSearchParams) => WorkReviewState,
  generate: () => WorkReviewState,
  account: () => WorkReviewAccount | Promise<WorkReviewAccount> = () => CONNECTED,
) {
  const generations: Generation[] = [];
  await page.route(`${ORIGIN}/api/work-review**`, async (route) => {
    const request = route.request();
    const { pathname, searchParams } = new URL(request.url());
    if (request.method() === 'GET' && pathname === '/api/work-review') {
      await route.fulfill({ json: read(searchParams) });
    } else if (request.method() === 'GET' && pathname === '/api/work-review/account') {
      await route.fulfill({ json: await account() });
    } else if (request.method() === 'GET' && pathname === '/api/work-review/automation') {
      await route.fulfill({ json: { enabled: false } });
    } else if (request.method() === 'POST' && pathname === '/api/work-review/generate') {
      generations.push({
        body: request.postDataJSON() as unknown,
        scope: Object.fromEntries(searchParams),
      });
      await route.fulfill({ status: 202, json: generate() });
    } else {
      await route.fallback();
    }
  });
  return generations;
}

function buttonAppearance(button: Locator) {
  return button.evaluate((element) => {
    const style = getComputedStyle(element);
    return Object.fromEntries(
      [
        'color',
        'background-color',
        'border-block-start-color',
        'border-block-start-style',
        'border-block-start-width',
        'border-radius',
        'padding-block-start',
        'padding-block-end',
        'padding-inline-start',
        'padding-inline-end',
        'font-size',
        'font-weight',
        'line-height',
        'height',
      ].map((property) => [property, style.getPropertyValue(property)]),
    );
  });
}

async function expectReportActionPlacement(
  report: Locator,
  regenerate: Locator,
  copy: Locator,
  phone: boolean,
) {
  await expect(regenerate).toBeVisible();
  await expect(copy).toBeVisible();
  await expect(async () => {
    const article = (await report.boundingBox())!;
    const headline = (await report
      .getByRole('heading', { name: REVIEW.headline, exact: true })
      .boundingBox())!;
    const regenerateBox = (await regenerate.boundingBox())!;
    const copyBox = (await copy.boundingBox())!;
    expect(Math.abs(copyBox.x + copyBox.width - article.x - article.width)).toBeLessThanOrEqual(2);
    expect(regenerateBox.height).toBe(copyBox.height);
    if (phone) {
      const evidence = (await report
        .getByRole('list', { name: 'Evidence' })
        .first()
        .boundingBox())!;
      expect(Math.min(regenerateBox.y, copyBox.y)).toBeGreaterThanOrEqual(
        headline.y + headline.height,
      );
      expect(
        Math.max(regenerateBox.y + regenerateBox.height, copyBox.y + copyBox.height),
      ).toBeLessThanOrEqual(evidence.y);
    } else {
      expect(regenerateBox.x).toBeGreaterThanOrEqual(headline.x + headline.width);
      expect(copyBox.x).toBeGreaterThanOrEqual(regenerateBox.x + regenerateBox.width);
      expect(Math.abs(regenerateBox.y - copyBox.y)).toBeLessThanOrEqual(1);
      expect(regenerateBox.y).toBeLessThan(headline.y + headline.height);
      expect(regenerateBox.y + regenerateBox.height).toBeGreaterThan(headline.y);
    }
  }).toPass({ timeout: 5_000 });
}

test('weekly automation needs separate consent and can be turned off @a11y @responsive', async ({
  page,
}) => {
  await openWorld(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  let account = DISCONNECTED;
  let enabled = false;
  let refuseRead = true;
  let refuseWrite = false;
  let releaseRead!: () => void;
  const followUpRead = new Promise<void>((resolve) => {
    releaseRead = resolve;
  });
  const writes: unknown[] = [];
  const generations = await mockReview(
    page,
    () => ({ ...EMPTY, review: REVIEW, versions: [1] }),
    () => EMPTY,
    () => account,
  );
  await page.route(AUTOMATION_PATH, async (route) => {
    const request = route.request();
    if (request.method() === 'GET') {
      if (enabled) await followUpRead;
      await route.fulfill(refuseRead ? { status: 500, json: {} } : { json: { enabled } });
    } else {
      expect(request.method()).toBe('POST');
      const body = request.postDataJSON() as { enabled: boolean };
      writes.push(body);
      if (refuseWrite) {
        await route.fulfill({ status: 500, json: {} });
      } else {
        enabled = body.enabled;
        await route.fulfill({ json: { enabled } });
      }
    }
  });

  await page.goto(
    `${ORIGIN}/delivery?section=work-review&start=2026-10-26&end=2026-11-01&author=all&provider=codex`,
  );
  const setting = page.getByRole('region', { name: 'Keep this week up to date' });
  const turnOn = setting.getByRole('button', { name: 'Turn on automatic refresh' });
  const turnOff = setting.getByRole('button', { name: 'Turn off automatic refresh' });
  const settingStatus = setting.locator('p[role="status"]');
  async function expectStatusBelow(control: typeof turnOn) {
    await expect(async () => {
      const button = (await control.boundingBox())!;
      const status = (await settingStatus.boundingBox())!;
      expect(status.y).toBeGreaterThanOrEqual(button.y + button.height);
      expect(Math.abs(status.x + status.width - button.x - button.width)).toBeLessThanOrEqual(1);
    }).toPass({ timeout: 5_000 });
  }
  await expect(setting.getByRole('alert')).toContainText('Couldn’t read');
  refuseRead = false;
  const retry = setting.getByRole('button', { name: 'Try again' });
  const retryAppearance = await buttonAppearance(retry);
  await retry.click();
  await expect(setting.locator('p[role="status"]')).toHaveText('Off');
  await expect(
    page.getByRole('heading', { name: 'Delivery', exact: true, level: 1 }),
  ).toBeVisible();
  await expect(turnOn).toBeEnabled();
  expect(retryAppearance).toEqual(await buttonAppearance(turnOn));
  await expect(turnOn).toHaveAccessibleDescription(
    /selected session excerpts and pull request metadata/,
  );
  await expect(setting).toContainText('OpenAI');
  await expect(setting).toContainText('ChatGPT account signed into Codex at send time');
  await expect(setting).toContainText(
    'global Codex instructions and the path of an empty working folder',
  );
  await expect(setting).toContainText('every 6 hours');
  await expect(setting).toContainText('continues each week until you turn it off');
  await expect(setting).toContainText('My PRs');
  await expect(setting).toContainText('all repos');
  await expect(setting).toContainText('both agent providers');
  await expectStatusBelow(turnOn);
  await setting.screenshot({ path: test.info().outputPath('weekly-automation-off-desktop.png') });
  expect(writes).toEqual([]);

  try {
    await turnOn.press('Enter');
    await expect(turnOff).toBeEnabled();
    await expect(setting.locator('p[role="status"]')).toHaveText(
      'On. Waiting for a Work Review connection.',
    );
  } finally {
    releaseRead();
  }
  expect(writes).toEqual([WEEKLY_OPT_IN]);

  account = CONNECTED;
  await page.reload();
  await expect(turnOff).toBeEnabled();
  await expect(setting.locator('p[role="status"]')).toHaveText('On');
  await page.setViewportSize({ width: 320, height: 700 });
  await expectStatusBelow(turnOff);
  await setting.screenshot({ path: test.info().outputPath('weekly-automation-on-phone.png') });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);

  refuseWrite = true;
  await turnOff.click();
  await expect(setting.getByRole('alert')).toContainText('Couldn’t confirm');
  await expect(turnOff).toBeEnabled();

  account = { ...DISCONNECTED, status: 'needs_consent' };
  await page.reload();
  await expect(turnOff).toBeEnabled();
  await expect(setting.locator('p[role="status"]')).toHaveText(
    'On. Waiting for a Work Review connection.',
  );
  refuseWrite = false;
  await turnOff.press('Enter');
  await expect(setting.locator('p[role="status"]')).toHaveText('Off');
  await expect(turnOn).toBeFocused();
  await expect(turnOn).toBeEnabled();
  await expect(page.getByRole('article', { name: REVIEW.headline })).toBeVisible();
  expect(writes).toEqual([WEEKLY_OPT_IN, { enabled: false }, { enabled: false }]);
  expect(generations).toEqual([]);
  expect(errors).toEqual([]);
});

test('the open default week shows an automatic update without polling other scopes', async ({
  page,
}) => {
  await openWorld(page);
  await page.clock.install({ time: new Date(FIXED_NOW) });
  let enabled = true;
  let reads = 0;
  let saved: WorkReviewVersion | null = null;
  const generations = await mockReview(
    page,
    (query) => {
      reads++;
      const locked = query.get('end') === '2026-11-01';
      return {
        ...EMPTY,
        locked,
        review: saved,
        versions: saved ? [saved.version] : [],
      };
    },
    () => EMPTY,
  );
  await page.route(AUTOMATION_PATH, (route) => route.fulfill({ json: { enabled } }));

  const card = page.getByRole('button', { name: /^Work Review/ });
  async function openDefaultWeek() {
    const settings = page.waitForResponse(AUTOMATION_PATH);
    await page.goto(ORIGIN);
    await settings;
  }
  await openDefaultWeek();
  await expect(card).toHaveText(/Generate with ChatGPT/);
  saved = REVIEW;
  await page.clock.fastForward('05:10');
  await expect(card).toContainText(REVIEW.headline);
  expect(reads).toBe(2);
  expect(generations).toEqual([]);

  for (const scope of ['?provider=codex', '?start=2026-10-26&end=2026-11-01']) {
    await page.goto(ORIGIN + scope);
    await expect(card).toContainText(REVIEW.headline);
    const initialReads = reads;
    await page.clock.fastForward('06:00');
    expect(reads).toBe(initialReads);
  }

  enabled = false;
  await openDefaultWeek();
  await expect(card).toContainText(REVIEW.headline);
  const initialReads = reads;
  await page.clock.fastForward('06:00');
  expect(reads).toBe(initialReads);
});

test('Work Review directs the owner to Sources after a rejected grant', async ({ page }) => {
  await openWorld(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  let rejected = false;
  const message = 'Check the Codex sign-in in Sources & repos and try again.';
  await mockReview(
    page,
    () => (rejected ? { ...EMPTY, status: 'failed', message } : EMPTY),
    () => {
      rejected = true;
      return { ...EMPTY, status: 'running' };
    },
    () =>
      rejected
        ? {
            ...DISCONNECTED,
            account: CONNECTED.account,
            message: 'Your ChatGPT connection has expired.',
          }
        : CONNECTED,
  );
  await page.goto(`${ORIGIN}/work-review?start=2026-10-26&end=2026-11-01&author=all`);
  const account = page.getByRole('region', { name: 'Generate a work review' });
  await expect(account).toContainText('ChatGPT plan · review@example.test · Existing sign-in');
  const heading = account.getByRole('heading', { name: 'Generate a work review' });
  const help = account.getByText(/Summarize merged pull requests and local session progress/);
  const generate = account.getByRole('button', { name: 'Generate with ChatGPT' });
  const weekly = page
    .getByRole('region', { name: 'Keep this week up to date' })
    .getByRole('button', { name: 'Turn on automatic refresh' });
  await expect(generate).toBeVisible();
  await expect(weekly).toBeVisible();
  const desktopHeading = (await heading.boundingBox())!;
  const desktopGenerate = (await generate.boundingBox())!;
  expect(desktopGenerate.x).toBeGreaterThanOrEqual(desktopHeading.x + desktopHeading.width);
  expect(desktopGenerate.y).toBeLessThan(desktopHeading.y + desktopHeading.height);
  expect(await buttonAppearance(generate)).toEqual(await buttonAppearance(weekly));

  await page.setViewportSize({ width: 320, height: 700 });
  // The three boxes are read together and again until the page has settled after the resize: read one by one, a layout shift
  // between the reads (data arriving elsewhere on the page) moves one box and not the other.
  await expect
    .poll(async () => {
      const [phoneHelp, phoneGenerate, phoneWeekly] = await Promise.all(
        [help, generate, weekly].map(async (target) => (await target.boundingBox())!),
      );
      return {
        belowHelp: phoneGenerate!.y >= phoneHelp!.y + phoneHelp!.height,
        rightEdgesAlign:
          Math.abs(phoneGenerate!.x + phoneGenerate!.width - phoneWeekly!.x - phoneWeekly!.width) <=
          2,
      };
    })
    .toEqual({ belowHelp: true, rightEdgesAlign: true });
  const weeklyPhone = await buttonAppearance(weekly);
  expect(await buttonAppearance(generate)).toEqual(weeklyPhone);

  await generate.click();
  const consent = page.getByRole('dialog', { name: /^Generate with ChatGPT/ });
  const confirm = consent.getByRole('button', { name: 'Generate with ChatGPT' });
  expect(await buttonAppearance(confirm)).toEqual(weeklyPhone);
  expect(await buttonAppearance(consent.getByRole('button', { name: 'Cancel' }))).toEqual(
    weeklyPhone,
  );
  await confirm.click();
  await expect(page.getByRole('alert')).toHaveText(message);
  await expect(account.getByRole('link', { name: 'Open Sources & repos' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Generate with ChatGPT' })).toHaveCount(0);
});

test('keeps keyboard focus when a loading review resolves to an empty scope', async ({ page }) => {
  await openWorld(page);
  let unblock!: () => void;
  const wait = new Promise<void>((resolve) => {
    unblock = resolve;
  });
  let releaseAccount!: () => void;
  const accountRead = new Promise<void>((resolve) => {
    releaseAccount = resolve;
  });
  await mockReview(
    page,
    () => EMPTY,
    () => EMPTY,
    async () => {
      await accountRead;
      return CONNECTED;
    },
  );
  await page.route(
    (url) => url.pathname === '/api/work-review',
    async (route) => {
      await wait;
      await route.fallback();
    },
  );
  await page.goto(ORIGIN);
  const card = page.getByRole('button', { name: /^Work Review/ });
  await expect(card).toContainText('Loading the work review');
  await card.click();
  const preview = page.getByRole('dialog', { name: 'Weekly work review' });
  await expect(preview).toBeVisible();
  unblock();
  await expect(preview).not.toContainText('Loading the work review');
  await page.keyboard.press('Escape');
  try {
    await expect(card).toBeFocused();
    await expect(card).toContainText('Checking Work Review accounts…');
  } finally {
    releaseAccount();
  }
  await expect(card).toContainText('Generate with ChatGPT');
  await card.press('Enter');
  await expect(preview.getByRole('button', { name: 'Generate with ChatGPT' })).toBeVisible();
  await expect(page).toHaveURL(ORIGIN + '/');
});

test('Overview generates the first review in place and opens the saved review @a11y @responsive', async ({
  page,
}) => {
  await openWorld(page);
  await page.route(`${ORIGIN}/api/prs/${PR.id}`, (route) => route.fulfill({ json: { pr: PR } }));
  await page.setViewportSize({ width: 1280, height: 900 });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (text: string) => sessionStorage.setItem('review-on-clipboard', text),
      },
    });
  });

  let ready = false;
  const generations = await mockReview(
    page,
    (query) =>
      ready && query.get('start') === '2026-10-26'
        ? { ...EMPTY, review: REVIEW, versions: [1] }
        : EMPTY,
    () => ({ ...EMPTY, status: 'running' }),
  );
  await page.goto(`${ORIGIN}/?provider=codex&author=all`);
  const customRange = page.getByRole('dialog', { name: 'Custom range' });
  await page.getByRole('button', { name: 'Custom', exact: true }).click();
  await customRange.getByRole('button', { name: 'Last month', exact: true }).click();
  await expect(page).toHaveURL(
    `${ORIGIN}/?start=2026-10-01&end=2026-10-31&provider=codex&author=all`,
  );
  await page.getByRole('button', { name: 'Last month', exact: true }).click();
  await customRange.getByRole('button', { name: 'Last week', exact: true }).click();
  await expect(page).toHaveURL(
    `${ORIGIN}/?start=2026-10-26&end=2026-11-01&provider=codex&author=all`,
  );

  const preview = page.getByRole('region', { name: 'Work Review' });
  const card = preview.getByRole('button', { name: /^Work Review/ });
  await expect(card).toHaveText(/Generate with ChatGPT/);
  await expect(customRange).toBeHidden();
  const url = page.url();
  await card.click();
  const modal = page.getByRole('dialog', { name: 'Weekly work review' });
  await expect(page).toHaveURL(url);
  const generate = modal.getByRole('button', { name: 'Generate with ChatGPT' }).last();
  const disclosure = modal.getByRole('region', { name: /^Generate with ChatGPT/ });
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await expect(modal.getByRole('link', { name: 'Manage accounts in Sources & repos' })).toHaveCount(
    0,
  );
  await expect(disclosure).toContainText('selected session excerpts and pull request metadata');
  await expect(disclosure).toContainText('ChatGPT account signed into Codex at send time');
  await expect(disclosure).toContainText(
    'global Codex instructions and the path of an empty working folder',
  );
  await expect(disclosure).toContainText('reviews and evidence links on this machine');
  const cancel = disclosure.getByRole('button', { name: 'Cancel' });
  await expect(cancel).toBeFocused();
  await cancel.click();
  await expect(disclosure).toBeHidden();
  await expect(generate).toBeFocused();
  expect(generations).toHaveLength(0);

  await generate.click();
  await disclosure.getByRole('button', { name: 'Generate with ChatGPT' }).click();
  await expect(modal).toContainText('The review will appear here when it’s ready.');
  await expect(page).toHaveURL(url);
  ready = true;
  await expect(modal.getByRole('heading', { name: REVIEW.headline })).toBeVisible();
  expect(generations).toEqual([
    {
      body: CHATGPT_CONSENT,
      scope: { author: 'all', end: '2026-11-01', provider: 'codex', start: '2026-10-26' },
    },
  ]);
  const close = modal.getByRole('button', { name: 'Close', exact: true });
  await close.click();
  await expect(card).toContainText(REVIEW.headline);
  for (const { text } of REVIEW.bullets.slice(0, 2)) await expect(card).toContainText(text);
  await expect(card).not.toContainText(REVIEW.bullets[2]!.text);
  await card.click();
  await expect(close).toBeFocused();
  const manage = modal.getByRole('link', { name: 'Manage review' });
  const copy = modal.getByRole('button', { name: 'Copy update' });
  const regenerate = modal.getByRole('button', { name: 'Regenerate with ChatGPT' }).last();
  const target = new URL((await manage.getAttribute('href'))!, ORIGIN);
  expect(target.pathname).toBe('/delivery');
  expect(Object.fromEntries(target.searchParams)).toEqual({
    start: '2026-10-26',
    end: '2026-11-01',
    provider: 'codex',
    author: 'all',
    section: 'work-review',
  });
  async function expectFooterOrder() {
    await expect(manage).toBeInViewport();
    await expect(regenerate).toBeInViewport();
    await expect(copy).toBeInViewport();
    const left = (await manage.boundingBox())!;
    const right = (await copy.boundingBox())!;
    expect(left.x + left.width).toBeLessThanOrEqual(right.x);
    await manage.focus();
    await page.keyboard.press('Tab');
    await expect(regenerate).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(copy).toBeFocused();
  }
  const report = modal.getByRole('article', { name: REVIEW.headline });
  await expectFooterOrder();
  for (const heading of [
    'Shipped',
    'Team merges',
    'Other progress',
    'Still open',
    'Source coverage',
  ]) {
    await expect(report.getByRole('heading', { name: heading })).toBeVisible();
  }
  for (const bullet of REVIEW.bullets.slice(0, 2)) {
    await expect(report.locator('header').getByText(bullet.text, { exact: true })).toBeVisible();
    await expect(
      report.getByText(bullet.text, { exact: true }).filter({ visible: true }),
    ).toHaveCount(1);
  }
  await expect(report).toContainText(REVIEW.coverage[0]!);
  await page.screenshot({
    path: test.info().outputPath('work-review-modal-desktop.png'),
    animations: 'disabled',
  });
  await report.locator('header summary').filter({ hasText: SESSION.label }).click();
  await expect(report.locator('header')).toContainText(
    'Local session · kelvin/atlas-api · Oct 30, 2026',
  );
  await expect(report.locator('header').getByText(SESSION.notes[0]!)).toBeVisible();
  await report.getByText(SHIPPED_PR.label, { exact: true }).click();
  await expect(
    report.getByRole('link', { name: /^Save the durable import cursor/ }),
  ).toHaveAttribute('href', PR.url);
  await page.getByRole('button', { name: 'Copy update' }).click();
  await expect(page.getByText('Copied to clipboard.')).toBeVisible();
  const clipboard = await page.evaluate(() => sessionStorage.getItem('review-on-clipboard'));
  expect(clipboard).toContain(REVIEW.headline);
  expect(clipboard).toContain(
    'Still open\n- I still need to test recovery with an older database.',
  );
  expect(clipboard).not.toContain(SESSION_ID);
  expect(clipboard).not.toContain(SESSION.label);
  expect(clipboard).not.toContain('Local session ·');

  await page.keyboard.press('Escape');
  await expect(modal).toBeHidden();
  await expect(card).toBeFocused();
  // Capture the card at rest after checking its keyboard focus state.
  await card.evaluate((element: HTMLButtonElement) => {
    element.scrollIntoView({ block: 'center', behavior: 'instant' });
    element.blur();
  });
  await page.mouse.move(0, 0);
  const panel = page.getByRole('region', { name: 'Recently merged' });
  for (const property of [
    'padding-inline-start',
    'padding-block-start',
    'padding-inline-end',
    'padding-block-end',
    'border-left-width',
    'border-left-color',
    'border-radius',
    'box-shadow',
  ]) {
    const expected = await panel.evaluate(
      (element, name) => getComputedStyle(element).getPropertyValue(name),
      property,
    );
    await expect(card).toHaveCSS(property, expected);
  }
  const sectionTitle = panel.getByRole('heading');
  const cardTitle = card.getByText('Work Review', { exact: true });
  for (const property of ['font-family', 'font-size', 'font-weight', 'line-height']) {
    const expected = await sectionTitle.evaluate(
      (element, name) => getComputedStyle(element).getPropertyValue(name),
      property,
    );
    await expect(cardTitle).toHaveCSS(property, expected);
  }
  await page.screenshot({
    path: test.info().outputPath('work-review-overview.png'),
    animations: 'disabled',
  });
  await card.press('Enter');
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(report).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath('work-review-modal-phone.png'),
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 320, height: 700 });
  await expect(modal.getByRole('button', { name: 'Copy update' })).toBeInViewport();
  await expect(close).toBeInViewport();
  const footerY = (await copy.boundingBox())!.y;
  await report.getByText(REVIEW.coverage[0]!, { exact: true }).scrollIntoViewIfNeeded();
  expect((await copy.boundingBox())!.y).toBe(footerY);
  await expectFooterOrder();
  await page.evaluate(() => {
    navigator.clipboard.writeText = async () => {
      throw new Error('Clipboard access denied');
    };
  });
  await copy.click();
  const fallback = modal.getByRole('textbox', { name: /Clipboard access is unavailable/ });
  await expect(fallback).toBeFocused();
  await expect(copy).toBeInViewport();
  await expect(manage).toBeInViewport();
  await expect(fallback).toHaveValue(clipboard!);
  expect(await modal.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await close.click();
  await expect(card).toBeFocused();
  await expect(preview).toContainText(REVIEW.headline);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.getByRole('radio', { name: 'This week' }).click();
  await expect(preview).not.toContainText(REVIEW.headline);
  expect(generations).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('Manage review opens the same filtered section reachable from Delivery navigation @a11y @responsive', async ({
  page,
}) => {
  await openWorld(page);
  await page.setViewportSize({ width: 1280, height: 900 });
  const generations = await mockReview(
    page,
    () => ({ ...EMPTY, review: REVIEW, versions: [1] }),
    () => EMPTY,
  );
  const search = '?start=2026-10-26&end=2026-11-01&author=all&provider=codex';
  await page.goto(ORIGIN + '/' + search);
  const nav = page.getByRole('navigation', { name: 'Sections' });
  const delivery = nav.getByRole('link', { name: 'Delivery' });
  const sections = page.getByRole('radiogroup', { name: 'Delivery section' });
  const workReview = sections.getByRole('radio', { name: 'Work Review' });
  const merged = sections.getByRole('radio', { name: 'Merged PRs' });
  await page.getByRole('button', { name: /^Work Review/ }).click();
  const modal = page.getByRole('dialog', { name: 'Weekly work review' });
  const modalCopy = modal.getByRole('button', { name: 'Copy update' });
  const modalRegenerate = modal.getByRole('button', { name: 'Regenerate with ChatGPT' });
  const modalClose = modal.getByRole('button', { name: 'Close' });
  await expect(modalRegenerate).toBeVisible();
  const modalDesktop = await Promise.all(
    [modalCopy, modalRegenerate, modalClose].map(buttonAppearance),
  );
  await page.setViewportSize({ width: 320, height: 700 });
  const modalPhone = await Promise.all(
    [modalCopy, modalRegenerate, modalClose].map(buttonAppearance),
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await modal.getByRole('link', { name: 'Manage review' }).click();
  await expect(workReview).toBeChecked();
  const sidebarReview = nav.getByRole('link', { name: 'Work Review', exact: true });
  await expect(sidebarReview).toHaveAttribute('aria-current', 'page');
  await expect(
    page.getByRole('heading', { name: 'Delivery', exact: true, level: 1 }),
  ).toBeVisible();
  const report = page.getByRole('article', { name: REVIEW.headline });
  await expect(report).toBeVisible();
  for (const bullet of REVIEW.bullets)
    await expect(
      report.getByText(bullet.text, { exact: true }).filter({ visible: true }),
    ).toHaveCount(1);
  await expect(report.locator('header').getByText(SHIPPED_PR.label, { exact: true })).toBeVisible();
  const copy = page.getByRole('button', { name: 'Copy update' });
  const regenerate = page.getByRole('button', { name: 'Regenerate with ChatGPT' });
  const weekly = page
    .getByRole('region', { name: 'Keep this week up to date' })
    .getByRole('button', { name: 'Turn on automatic refresh' });
  await expect(weekly).toBeVisible();
  const weeklyDesktop = await buttonAppearance(weekly);
  expect(modalDesktop).toEqual([weeklyDesktop, weeklyDesktop, weeklyDesktop]);
  expect(await buttonAppearance(copy)).toEqual(weeklyDesktop);
  expect(await buttonAppearance(regenerate)).toEqual(weeklyDesktop);
  await expectReportActionPlacement(report, regenerate, copy, false);
  const active = new URL(page.url());
  expect(active.pathname).toBe('/delivery');
  expect(Object.fromEntries(active.searchParams)).toEqual({
    start: '2026-10-26',
    end: '2026-11-01',
    provider: 'codex',
    author: 'all',
    section: 'work-review',
  });
  await page.screenshot({
    path: test.info().outputPath('delivery-review-desktop.png'),
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 320, height: 700 });
  const weeklyPhone = await buttonAppearance(weekly);
  expect(modalPhone).toEqual([weeklyPhone, weeklyPhone, weeklyPhone]);
  expect(await buttonAppearance(copy)).toEqual(weeklyPhone);
  expect(await buttonAppearance(regenerate)).toEqual(weeklyPhone);
  await expectReportActionPlacement(report, regenerate, copy, true);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: test.info().outputPath('delivery-review-phone.png'),
    animations: 'disabled',
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goBack();
  await expect(page.getByRole('button', { name: /^Work Review/ })).toBeVisible();
  await sidebarReview.click();
  await expect(workReview).toBeChecked();
  expect(Object.fromEntries(new URL(page.url()).searchParams)).toEqual(
    Object.fromEntries(active.searchParams),
  );
  await delivery.click();
  await expect(merged).toBeChecked();
  await workReview.click();
  await expect(
    page.getByRole('heading', { name: 'Work Review', exact: true, level: 2 }),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 700 });
  await expect(workReview).toBeChecked();
  await expect(nav.getByRole('link', { name: 'Delivery' })).toHaveAttribute('aria-current', 'page');
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await page.reload();
  await expect(workReview).toBeChecked();
  await merged.click();
  await expect(page.getByRole('article', { name: REVIEW.headline })).toHaveCount(0);
  await page.goBack();
  await expect(workReview).toBeChecked();
  expect(generations).toHaveLength(0);
});

test('asks the owner to select a provider when two can generate the first review', async ({
  page,
}) => {
  await openWorld(page);
  const calls = await mockReview(
    page,
    () => EMPTY,
    () => ({ ...EMPTY, status: 'running' }),
    () => ({
      ...CONNECTED,
      providers: [CHATGPT_CONNECTION, { ...CHATGPT_CONNECTION, provider: 'claude' }],
    }),
  );
  await page.goto(ORIGIN);
  const card = page.getByRole('button', { name: /^Work Review/ });
  await expect(card).toContainText('Choose a provider for Work Review');
  await card.click();
  const dialog = page.getByRole('dialog', { name: 'Weekly work review' });
  await expect(dialog.getByRole('region', { name: /^Generate with/ })).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: 'Generate with ChatGPT' })).toBeEnabled();
  await dialog.getByRole('button', { name: 'Generate with Claude' }).click();
  const consent = dialog.getByRole('region', { name: /^Generate with Claude/ });
  await expect(consent).toContainText('Anthropic');
  expect(calls).toHaveLength(0);
  await consent.getByRole('button', { name: 'Generate with Claude' }).click();
  await expect
    .poll(() => calls.map(({ body }) => body))
    .toEqual([{ consent: true, provider: 'claude', source: 'sources' }]);
});

test('regenerates an unchanged open review from the Overview dialog', async ({ page }) => {
  await openWorld(page);
  const fresh: WorkReviewVersion = {
    ...REVIEW,
    version: 2,
    headline: 'Import recovery passed again.',
  };
  let ready = false;
  const saved = { ...EMPTY, review: REVIEW, versions: [1], locked: false };
  const calls = await mockReview(
    page,
    () => (ready ? { ...saved, review: fresh, versions: [2, 1] } : saved),
    () => ({ ...saved, status: 'running' }),
  );
  await page.goto(ORIGIN);
  const card = page.getByRole('button', { name: /^Work Review/ });
  await card.click();
  const modal = page.getByRole('dialog', { name: 'Weekly work review' });
  const regenerate = modal.getByRole('button', { name: 'Regenerate with ChatGPT' }).last();
  await regenerate.click();
  const consent = modal.getByRole('region', { name: /^Regenerate with ChatGPT/ });
  await expect(consent).toContainText('keeps the previous review');
  await expect(page.getByRole('dialog')).toHaveCount(1);
  expect(calls).toHaveLength(0);
  await consent.getByRole('button', { name: 'Regenerate with ChatGPT' }).click();
  await expect(modal).toContainText('Generating the work review');
  await expect(regenerate).toBeFocused();
  await expect(modal.getByRole('article', { name: REVIEW.headline })).toBeVisible();
  expect(calls.map(({ body }) => body)).toEqual([{ ...CHATGPT_CONSENT, regenerateVersion: 1 }]);
  ready = true;
  await expect(modal.getByRole('article', { name: fresh.headline })).toBeVisible();
  await expect(regenerate).toBeFocused();
  await expect(page).toHaveURL(ORIGIN + '/');
});

test('a failed historical revision keeps the original and version history stays readable @a11y @responsive', async ({
  page,
}) => {
  await openWorld(page);
  await page.setViewportSize({ width: 320, height: 860 });
  let attempts = 0;
  const second: WorkReviewVersion = {
    ...REVIEW,
    version: 2,
    headline: 'The import recovery check now passes.',
    bullets: REVIEW.bullets.filter(({ kind }) => kind !== 'open'),
  };
  const saved = { ...EMPTY, review: REVIEW, versions: [1], changed: true };
  const generations = await mockReview(
    page,
    (query) => {
      if (attempts === 0) return saved;
      if (attempts === 1)
        return { ...saved, status: 'failed', message: 'Codex timed out. Try again.' };
      return {
        ...saved,
        review: query.get('version') === '1' ? REVIEW : second,
        versions: [2, 1],
        changed: false,
      };
    },
    () => {
      attempts++;
      return { ...saved, status: 'running' };
    },
  );

  await page.goto(`${ORIGIN}/work-review?start=2026-10-26&end=2026-11-01&author=all`);
  await expect(page.getByRole('article', { name: REVIEW.headline })).toBeVisible();
  await expect(page.getByText('New evidence is available for this closed period.')).toBeVisible();
  await page.getByRole('article').evaluate((report) => report.scrollIntoView({ block: 'start' }));
  await page.screenshot({
    path: test.info().outputPath('work-review-phone.png'),
    animations: 'disabled',
  });
  const revision = page.getByRole('button', { name: 'Regenerate with ChatGPT' });
  const dialog = page.getByRole('dialog', { name: /^Regenerate with ChatGPT/ });
  await revision.click();
  await expect(dialog).toBeVisible();
  await dialog.evaluate(async (element) => {
    await Promise.allSettled(
      element.getAnimations({ subtree: true }).map((animation) => animation.finished),
    );
  });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  await dialog.getByRole('button', { name: 'Regenerate with ChatGPT' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Codex timed out.' })).toBeVisible();
  await expect(page.getByRole('article', { name: REVIEW.headline })).toBeVisible();
  await revision.click();
  await dialog.getByRole('button', { name: 'Regenerate with ChatGPT' }).click();
  await expect(page.getByRole('article', { name: second.headline })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Still open' })).toHaveCount(0);
  await page.getByLabel('Review version').selectOption('1');
  await expect(page.getByRole('article', { name: REVIEW.headline })).toBeVisible();
  await expect(revision).toHaveCount(0);
  expect(generations.map(({ body }) => body)).toEqual([
    { ...CHATGPT_CONSENT, regenerateVersion: 1, revision: true },
    { ...CHATGPT_CONSENT, regenerateVersion: 1, revision: true },
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
});

test('returning from Sources offers newly eligible providers and preserves saved reviews', async ({
  page,
}) => {
  await openWorld(page);
  let account: WorkReviewAccount = {
    ...DISCONNECTED,
    status: 'unavailable',
    providers: [
      {
        ...CHATGPT_CONNECTION,
        status: 'unavailable',
        account: null,
        message: 'Could not check the Codex sign-in.',
      },
    ],
  };
  const generations = await mockReview(
    page,
    () => ({ ...EMPTY, review: REVIEW, versions: [1], changed: true }),
    () => EMPTY,
    () => account,
  );
  const review = page.getByRole('article', { name: REVIEW.headline });
  await page.goto(`${ORIGIN}/delivery?section=work-review`);
  await expect(review).toBeVisible();
  await expect(page.getByRole('button', { name: 'Regenerate with ChatGPT' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continue with ChatGPT' })).toHaveCount(0);

  await expect(page.getByText('Could not check the Codex sign-in.')).toBeVisible();
  account = DISCONNECTED;
  const retry = page.getByRole('button', { name: 'Retry account check' });
  await retry.click();
  await expect(retry).toHaveCount(0);
  await page.getByRole('link', { name: 'Open Sources & repos' }).click();
  await expect(page).toHaveURL(`${ORIGIN}/sources`);
  account = CONNECTED;
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Regenerate with ChatGPT' })).toBeVisible();
  await expect(
    page.getByText('ChatGPT plan · review@example.test · Existing sign-in'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: /Disconnect/ })).toHaveCount(0);

  const claude = {
    ...CHATGPT_CONNECTION,
    provider: 'claude',
    account: 'claude@example.test',
  } as const;
  account = { ...CONNECTED, providers: [CHATGPT_CONNECTION, claude] };
  await page.reload();
  await expect(
    page.getByText('Claude plan · claude@example.test · Existing sign-in'),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Regenerate with ChatGPT' })).toBeVisible();
  await page.getByRole('button', { name: 'Regenerate with Claude' }).click();
  const consent = page.getByRole('dialog', { name: /^Regenerate with Claude/ });
  await expect(consent).toContainText('Anthropic using your Claude plan allowance');
  await expect(consent).not.toContainText('global Codex instructions');
  await consent.getByRole('button', { name: 'Regenerate with Claude' }).click();
  await expect
    .poll(() => generations.map(({ body }) => body))
    .toEqual([
      {
        consent: true,
        regenerateVersion: 1,
        revision: true,
        provider: 'claude',
        source: 'sources',
      },
    ]);
});

test('an existing legacy connection uses its own disclosure and can be removed', async ({
  page,
}) => {
  await openWorld(page);
  let account: WorkReviewAccount = {
    ...CONNECTED,
    legacyGrant: true,
    providers: [{ ...CHATGPT_CONNECTION, source: 'legacy' }],
  };
  const generations = await mockReview(
    page,
    () => EMPTY,
    () => EMPTY,
    () => account,
  );
  const revocationMessage = 'Work Review signed out locally. ChatGPT did not confirm revocation.';
  await page.route(`${ORIGIN}/api/work-review/account/disconnect`, async (route) => {
    account = CONNECTED;
    await route.fulfill({ json: { ...CONNECTED, message: revocationMessage } });
  });
  await page.goto(`${ORIGIN}/delivery?section=work-review`);
  const start = page.getByRole('button', { name: 'Generate with ChatGPT' });
  const consent = page.getByRole('dialog', { name: /^Generate with ChatGPT/ });
  await start.click();
  await expect(consent).toContainText('using your connected ChatGPT plan allowance');
  await expect(consent).not.toContainText('global Codex instructions');
  await consent.getByRole('button', { name: 'Generate with ChatGPT' }).click();
  await expect
    .poll(() => generations.map(({ body }) => body))
    .toEqual([{ consent: true, provider: 'chatgpt', source: 'legacy' }]);
  await page.getByRole('button', { name: 'Disconnect old Work Review sign-in' }).click();
  await expect(
    page.getByRole('button', { name: 'Disconnect old Work Review sign-in' }),
  ).toHaveCount(0);
  await expect(page.getByText(revocationMessage)).toBeVisible();
  await start.click();
  await expect(consent).toContainText('global Codex instructions');
});

for (const review of [null, REVIEW]) {
  test(`reports a scope without work evidence ${review ? 'with' : 'without'} a prior saved review`, async ({
    page,
  }) => {
    await openWorld(page);
    let empty = false;
    const reviewState = () => ({
      ...EMPTY,
      review,
      versions: review ? [review.version] : [],
      changed: Boolean(review),
      empty,
    });
    await mockReview(page, reviewState, () => {
      empty = true;
      return reviewState();
    });
    await page.goto(`${ORIGIN}/delivery?section=work-review`);
    const label = review ? 'Regenerate with ChatGPT' : 'Generate with ChatGPT';
    const start = page.getByRole('button', { name: label });
    await start.click();
    await page
      .getByRole('dialog', { name: new RegExp(`^${label}`) })
      .getByRole('button', {
        name: label,
      })
      .click();
    await expect(
      page.getByText(
        review
          ? 'There’s no usable work evidence for an update. Showing your last saved review.'
          : 'There’s no work evidence for this period.',
      ),
    ).toBeVisible();
    await expect(start).toHaveCount(0);
    await expect(page.getByText(/New evidence is available/)).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Copy update' })).toHaveCount(review ? 1 : 0);
    if (review) {
      await expect(page.getByRole('article', { name: review.headline })).toBeVisible();
      await page.getByRole('link', { name: 'Overview', exact: true }).click();
      await page.getByRole('button', { name: /^Work Review/ }).click();
      const preview = page.getByRole('dialog', { name: 'Weekly work review' });
      await expect(preview.getByRole('article', { name: review.headline })).toBeVisible();
      await expect(preview).toContainText('There’s no usable work evidence for an update.');
      await expect(preview.getByRole('button', { name: 'Copy update' })).toBeVisible();
      await expect(preview.getByRole('button', { name: label })).toHaveCount(0);
    }
  });
}
