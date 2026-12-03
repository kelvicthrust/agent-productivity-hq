import AxeBuilder from '@axe-core/playwright';
import { writeFileSync } from 'node:fs';
import type { Locator, Page } from '@playwright/test';
import { replaceRateLimits } from '../../src/server/db/queries/accounts.ts';
import { FIXED_NOW } from '../fixtures/seed.ts';
import { expect, test } from './fixtures';
import { cutLabels, failures, measureContainment } from './helpers/containment';
import { ORIGIN } from './helpers/virtualOrigin';

// Exercise account actions through the production build and real API. Codex responses come from the scripted world; Claude plan
// limits go through the real status-line switch in a temporary Claude Code settings folder.
const CAPTION = 'This signs Codex in on this computer too.';
const SIGN_IN_URL = 'https://auth.example.test/oauth/authorize?state=SENTINEL_STATE_e2';

const section = (page: Page): Locator =>
  page.getByRole('region', { name: 'Accounts', exact: true });
/** One account's row. The list is the section's own: the preview's notes are a list inside a row, not a row. */
const row = (page: Page, name: 'ChatGPT' | 'Claude'): Locator =>
  section(page)
    .locator(':scope > ul > li')
    .filter({
      has: page.getByText(name === 'Claude' ? 'Claude plan limits' : name, { exact: true }),
    });
const turnOn = (page: Page): Locator =>
  row(page, 'Claude').getByRole('button', { name: 'Turn on', exact: true });
const removeHook = (page: Page): Locator =>
  row(page, 'Claude').getByRole('button', { name: 'Turn off', exact: true });
const panel = (page: Page): Locator =>
  row(page, 'Claude').getByRole('group', { name: /Turn (on|off) Claude plan limits/ });
const card = (page: Page, name: string): Locator => page.getByRole('region', { name, exact: true });
const overviewCards = (page: Page): Locator =>
  card(page, 'Account-reported usage').getByRole('listitem');
/** A toast, found in the visible notifications (Astryx also repeats its words in a hidden live region for screen readers). */
const toastWith = (page: Page, text: string): Locator =>
  page.getByRole('region', { name: 'Notifications' }).getByText(text);

test.beforeEach(async ({ page, world }) => {
  void world;
  await page.clock.setFixedTime(new Date(FIXED_NOW));
});

/**
 * Runs axe on the page once it has settled, and says what it found (an empty list is a clean page).
 *
 * When the preview lands, the Verify removal button stops being `aria-disabled` and Astryx fades it from 70% to full opacity over about
 * 150 ms. axe skips an `aria-disabled` control but reads an enabled one at its colour of that instant, so a scan that falls inside
 * the fade reports a contrast failure (4.4 against 4.5 at 79% opacity) that nobody sees on the settled screen. It showed as one
 * failure in about 300 runs under load, always on that button. Waiting for every running transition and animation to end first
 * makes the scan read the screen as it stays; an animation that never ends (a spinner) is not waited for.
 */
async function axeViolations(page: Page): Promise<string[]> {
  await page.evaluate(async () => {
    for (let round = 0; round < 5; round++) {
      const running = document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity);
      if (running.length === 0) return;
      await Promise.all(running.map((animation) => animation.finished.catch(() => undefined)));
    }
  });
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
}

/** The left edge of an element: used to say which of two buttons is on the left. */
async function leftOf(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (!box) throw new Error('the element has no box, so it is not on screen');
  return box.x;
}

/** Every visible control inside `root` that is under 44px in either direction: what a finger cannot be expected to hit. */
async function smallTargets(root: Locator): Promise<string[]> {
  return root.evaluate((element) => {
    const controls =
      'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], [role="switch"], summary';
    const small: string[] = [];
    for (const el of Array.from(element.querySelectorAll(controls))) {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      let { width, height } = rect;
      // A hit area drawn as a pseudo-element counts, as it does for a finger.
      for (const pseudo of ['::before', '::after']) {
        const grown = getComputedStyle(el, pseudo);
        if (grown.content !== 'none' && grown.position === 'absolute') {
          width = Math.max(width, parseFloat(grown.width) || 0);
          height = Math.max(height, parseFloat(grown.height) || 0);
        }
      }
      if (width < 44 || height < 44) {
        small.push(
          `${el.tagName.toLowerCase()} "${(el.textContent ?? '').trim().slice(0, 30)}" ${Math.round(width)}x${Math.round(height)}`,
        );
      }
    }
    return small;
  });
}

/** Records every address the page asks the browser to open, instead of opening a tab. */
async function recordOpenedTabs(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const opened: string[] = [];
    (window as unknown as { __opened: string[] }).__opened = opened;
    window.open = (url?: string | URL) => {
      opened.push(String(url));
      return null;
    };
  });
  return () => page.evaluate(() => (window as unknown as { __opened: string[] }).__opened);
}

/** Answers the sign-in poll "pending" until `release()`, then lets the real server answer. */
async function holdSignIn(page: Page): Promise<{ release: () => void }> {
  let held = true;
  await page.route(/\/api\/accounts\/chatgpt\/connect\/[^/]+$/, async (route) => {
    if (held) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ state: 'pending' }),
      });
      return;
    }
    await route.fallback();
  });
  return {
    release: () => {
      held = false;
    },
  };
}

/** Confirms the open switch panel and waits for it to close. */
async function confirmPanel(page: Page, name: 'Turn on' | 'Turn off'): Promise<void> {
  await panel(page).getByRole('button', { name, exact: true }).click();
  await expect(panel(page)).toHaveCount(0);
}

const statusLineOf = (text: string | null): unknown =>
  text === null ? undefined : (JSON.parse(text) as Record<string, unknown>)['statusLine'];

// ===========================================================================================================================
// Sources: ChatGPT
// ===========================================================================================================================

test.describe('the ChatGPT row', () => {
  test('says Not connected, and Connect carries the sign-in disclosure beside it', async ({
    page,
  }) => {
    await page.goto(`${ORIGIN}/sources`);
    const chatgpt = row(page, 'ChatGPT');
    await expect(chatgpt).toBeVisible();
    await expect(chatgpt.getByText('Not connected', { exact: true })).toBeVisible();
    await expect(chatgpt).toContainText('Optional · account-reported Codex usage');
    await expect(chatgpt).toContainText('Usage report: none until connected');

    const connect = chatgpt.getByRole('button', { name: 'Connect ChatGPT' });
    const caption = chatgpt.getByText(CAPTION, { exact: true });
    await expect(connect).toBeVisible();
    await expect(caption).toBeVisible();
    // The disclosure is read with the button, not only seen near it.
    await expect(connect).toHaveAccessibleDescription(CAPTION);
    // It sits in the button's own column, under it, so it cannot be missed.
    const buttonBox = await connect.boundingBox();
    const captionBox = await caption.boundingBox();
    expect(buttonBox && captionBox && captionBox.y >= buttonBox.y + buttonBox.height - 1).toBe(
      true,
    );
  });

  test('Connect starts the sign-in, opens its page and waits for the server before it says connected', async ({
    page,
    world,
  }) => {
    world.chatgpt.useScenario('login-ok');
    const opened = await recordOpenedTabs(page);
    const signIn = await holdSignIn(page);
    await page.goto(`${ORIGIN}/sources`);

    await row(page, 'ChatGPT').getByRole('button', { name: 'Connect ChatGPT' }).click();

    const waiting = row(page, 'ChatGPT').getByRole('group', {
      name: 'Finish signing in to ChatGPT',
    });
    await expect(waiting).toBeVisible();
    await expect(waiting.getByText('Waiting for sign-in…')).toBeVisible();
    // The sign-in page was opened in its own tab, and the panel keeps its link in case the browser refused the tab.
    expect(await opened()).toEqual([SIGN_IN_URL]);
    const open = waiting.getByRole('link', { name: 'Open the ChatGPT sign-in page' });
    await expect(open).toHaveAttribute('href', SIGN_IN_URL);
    await expect(open).toHaveAttribute('target', '_blank');
    await expect(open).toHaveAttribute('rel', /noopener/);
    // Cancel on the left, the primary action on the right.
    const cancel = waiting.getByRole('button', { name: 'Cancel' });
    expect(await leftOf(cancel)).toBeLessThan(await leftOf(open));
    // The Connect button went with the focus it had: the panel's heading has it.
    await expect(
      waiting.getByRole('heading', { name: 'Finish signing in to ChatGPT' }),
    ).toBeFocused();
    // Nothing says connected yet: the server has not been asked about the sign-in's end.
    await expect(toastWith(page, 'ChatGPT connected. Usage report updated.')).toHaveCount(0);

    signIn.release();
    await expect(toastWith(page, 'ChatGPT connected. Usage report updated.')).toBeVisible();
    await expect(waiting).toHaveCount(0);
  });

  test('a sign-in that finishes is read as a connection: Connected, a report, and Disconnect', async ({
    page,
    world,
  }) => {
    // Codex signs in at once, then a read finds the usage (the scenario that has usage).
    world.chatgpt.useScenario('login-ok');
    await page.goto(`${ORIGIN}/sources`);
    await row(page, 'ChatGPT').getByRole('button', { name: 'Connect ChatGPT' }).click();
    await expect(toastWith(page, 'ChatGPT connected. Usage report updated.')).toBeVisible();

    world.chatgpt.useScenario('chatgpt-with-threads');
    await world.chatgpt.read();
    await page.reload();

    const chatgpt = row(page, 'ChatGPT');
    await expect(chatgpt.getByText('Connected', { exact: true })).toBeVisible();
    await expect(chatgpt).toContainText('Connected through Codex');
    await expect(chatgpt.getByRole('button', { name: 'Disconnect' })).toBeVisible();
    await expect(chatgpt.getByRole('button', { name: /^Connect ChatGPT$/ })).toHaveCount(0);
    // A connected row does not repeat the disclosure: nothing is being started.
    await expect(chatgpt.getByText(CAPTION)).toHaveCount(0);

    await page.getByRole('link', { name: 'Overview' }).first().click();
    const overview = overviewCards(page).nth(0);
    await expect(overview.getByText('Connected', { exact: true })).toBeVisible();
    await expect(overview.getByRole('link')).toHaveCount(0);
  });

  test('an existing Codex sign-in is used, and nothing is asked of the owner', async ({
    page,
    world,
  }) => {
    const opened = await recordOpenedTabs(page);
    await page.goto(`${ORIGIN}/sources`);
    await row(page, 'ChatGPT').getByRole('button', { name: 'Connect ChatGPT' }).click();

    await expect(toastWith(page, 'Using your existing Codex sign-in.')).toBeVisible();
    expect(await opened()).toEqual([]);
    await world.chatgpt.read();
    await page.reload();
    await expect(row(page, 'ChatGPT').getByRole('button', { name: 'Disconnect' })).toBeVisible();
  });

  test('Disconnect stops the dashboard reading; it does not sign Codex out', async ({
    page,
    world,
  }) => {
    await world.chatgpt.read();
    await page.goto(`${ORIGIN}/sources`);
    const chatgpt = row(page, 'ChatGPT');
    await expect(chatgpt.getByRole('button', { name: 'Disconnect' })).toBeVisible();

    await chatgpt.getByRole('button', { name: 'Disconnect' }).click();

    await expect(
      toastWith(
        page,
        'ChatGPT disconnected. Codex stays signed in, and what was imported stays on this machine.',
      ),
    ).toBeVisible();
    await expect(chatgpt.getByText('Not connected', { exact: true })).toBeVisible();
    // The button that replaced Disconnect has the focus it had, and says what it does.
    const connect = chatgpt.getByRole('button', { name: 'Connect ChatGPT' });
    await expect(connect).toBeFocused();
    await expect(connect).toHaveAccessibleDescription(CAPTION);
  });

  test('a computer with no Codex says so, and the row says it is unavailable', async ({
    page,
    world,
  }) => {
    world.chatgpt.useScenario(null);
    await page.goto(`${ORIGIN}/sources`);
    const chatgpt = row(page, 'ChatGPT');
    await chatgpt.getByRole('button', { name: 'Connect ChatGPT' }).click();

    await expect(chatgpt.getByRole('alert')).toContainText(
      'Codex isn’t installed on this computer, so ChatGPT can’t be connected here. Install Codex, then try again.',
    );
    // The server now knows there is no Codex, so the row stops offering a sign-in that cannot start: it says why instead.
    await expect(chatgpt.getByText('Unavailable', { exact: true })).toBeVisible();
    await expect(chatgpt).toContainText('Unavailable: Codex CLI not found');
    await expect(chatgpt.getByRole('button', { name: 'Connect ChatGPT' })).toHaveCount(0);
    await expect(toastWith(page, 'ChatGPT connected. Usage report updated.')).toHaveCount(0);
  });

  test('a sign-in Codex refuses is said in words, and Connect is offered again', async ({
    page,
    world,
  }) => {
    world.chatgpt.useScenario('login-denied');
    await page.goto(`${ORIGIN}/sources`);
    const chatgpt = row(page, 'ChatGPT');
    await chatgpt.getByRole('button', { name: 'Connect ChatGPT' }).click();

    await expect(chatgpt.getByRole('alert')).toContainText(
      'ChatGPT didn’t complete the sign-in. Start again.',
    );
    await expect(chatgpt.getByRole('button', { name: 'Connect ChatGPT' })).toBeVisible();
    await expect(toastWith(page, 'ChatGPT connected. Usage report updated.')).toHaveCount(0);
    // The refused sentence is Codex's own: none of it reaches the page.
    await expect(page.getByText('SENTINEL_NOTE_f3')).toHaveCount(0);
  });

  test('Cancel ends a sign-in that is waiting', async ({ page, world }) => {
    world.chatgpt.useScenario('login-ok');
    await recordOpenedTabs(page);
    await holdSignIn(page);
    await page.goto(`${ORIGIN}/sources`);
    const chatgpt = row(page, 'ChatGPT');
    await chatgpt.getByRole('button', { name: 'Connect ChatGPT' }).click();
    const waiting = chatgpt.getByRole('group', { name: 'Finish signing in to ChatGPT' });
    await expect(waiting).toBeVisible();

    await waiting.getByRole('button', { name: 'Cancel' }).click();

    await expect(waiting).toHaveCount(0);
    await expect(chatgpt.getByRole('button', { name: 'Connect ChatGPT' })).toBeFocused();
    await expect(chatgpt.getByText('Not connected', { exact: true })).toBeVisible();
  });
});

// ===========================================================================================================================
// Sources: Claude plan checks and legacy hook removal
// ===========================================================================================================================

test.describe('Claude plan limits in Sources', () => {
  test('turns on after a preview, reads Claude Code’s report and turns off restoring the owner’s status line', async ({
    page,
    world,
  }) => {
    const mine = { type: 'command', command: 'echo mine', padding: 2 };
    world.claude.writeSettings({ theme: 'dark', statusLine: mine });
    const before = world.claude.settings();
    await page.goto(`${ORIGIN}/sources`);
    const claude = row(page, 'Claude');
    await expect(claude.getByRole('status').first()).toContainText('Off');
    await expect(claude).not.toContainText('Keychain');
    await expect(claude.getByRole('link', { name: 'View usage on Claude.ai' })).toHaveAttribute(
      'href',
      'https://claude.ai/settings/usage',
    );

    await turnOn(page).click();
    await expect(panel(page).getByLabel('Status line now')).toContainText('echo mine');
    await expect(panel(page).getByLabel('Status line after')).toContainText('statusline');
    expect(world.claude.settings()).toBe(before);
    await confirmPanel(page, 'Turn on');
    await expect(toastWith(page, 'Claude plan limits are on.')).toBeVisible();
    await expect(claude.getByRole('status').first()).toContainText('Waiting for Claude Code');
    const on = JSON.parse(world.claude.settings() ?? '{}') as Record<string, unknown>;
    expect(on['theme']).toBe('dark');
    expect(JSON.stringify(on['statusLine'])).toContain('echo mine');

    world.claude.report({ fiveHour: 23, sevenDay: 62 });
    await page.reload();
    await expect(claude.getByRole('status').first()).toContainText('Reading from Claude Code');
    await expect(claude).toContainText('Weekly · 62% used');
    await expect(claude).toContainText('5-hour · 23% used');
    await page.getByRole('link', { name: 'Overview' }).first().click();
    await expect(overviewCards(page).nth(1)).toContainText('62%');

    await page.getByRole('link', { name: 'Sources & repos' }).first().click();
    await removeHook(page).click();
    await expect(panel(page).getByLabel('Status line after')).toContainText('echo mine');
    await confirmPanel(page, 'Turn off');
    await expect(toastWith(page, 'Claude plan limits are off.')).toBeVisible();
    expect(statusLineOf(world.claude.settings())).toEqual(mine);
    await expect(claude.getByRole('status').first()).toContainText('Off');
    await expect(turnOn(page)).toBeFocused();
  });

  test('without a status line of its own, turning off removes the key HQ added', async ({
    page,
    world,
  }) => {
    world.claude.writeSettings({ theme: 'dark' });
    await page.goto(`${ORIGIN}/sources`);
    await turnOn(page).click();
    await expect(panel(page).getByLabel('Status line now')).toContainText('None');
    await confirmPanel(page, 'Turn on');
    await removeHook(page).click();
    await confirmPanel(page, 'Turn off');
    expect(JSON.parse(world.claude.settings() ?? '{}')).toEqual({ theme: 'dark' });
  });

  test('refuses settings that changed after the preview and changes nothing', async ({
    page,
    world,
  }) => {
    world.claude.writeSettings({ theme: 'dark' });
    await page.goto(`${ORIGIN}/sources`);
    await turnOn(page).click();
    await expect(panel(page).getByLabel('Status line now')).toBeVisible();
    world.claude.writeSettings({
      theme: 'light',
      statusLine: { type: 'command', command: 'echo new' },
    });
    const changed = world.claude.settings();
    await panel(page).getByRole('button', { name: 'Turn on', exact: true }).click();
    await expect(panel(page).getByRole('alert')).toContainText('settings changed');
    expect(world.claude.settings()).toBe(changed);
  });

  test('a capture an earlier version paused is offered for removal and restores the status line', async ({
    page,
    world,
  }) => {
    const original = { type: 'command', command: 'echo mine', padding: 2 };
    await world.claude.seedLegacyHook({ theme: 'dark', statusLine: original });
    await page.goto(`${ORIGIN}/sources`);
    await removeHook(page).click();
    await confirmPanel(page, 'Turn off');
    expect(statusLineOf(world.claude.settings())).toEqual(original);
    await expect(turnOn(page)).toBeVisible();
  });

  test('shows unreadable settings without changing them', async ({ page, world }) => {
    writeFileSync(world.claude.settingsPath, '{ broken');
    await page.goto(`${ORIGIN}/sources`);
    await turnOn(page).click();
    await expect(panel(page).getByRole('alert')).toContainText('settings file can’t be read');
    expect(world.claude.settings()).toBe('{ broken');
  });
});

// ===========================================================================================================================
// Overview: the account cards
// ===========================================================================================================================

test.describe('the Overview account cards', () => {
  test('disconnected ChatGPT and unchecked Claude offer setup in Sources', async ({ page }) => {
    await page.goto(`${ORIGIN}/`);
    const items = overviewCards(page);
    await expect(items).toHaveCount(2);
    const chatgpt = items.nth(0);
    await expect(chatgpt).toContainText('Not connected');
    await expect(chatgpt.getByRole('link', { name: 'Connect ChatGPT in Sources' })).toBeVisible();
    const claude = items.nth(1);
    await expect(claude).toContainText('Claude plan limits are off. Turn them on in Sources.');
    await expect(claude.getByText('5-hour window unavailable.')).toBeVisible();
    await expect(
      claude.getByRole('link', { name: 'Turn on Claude plan limits in Sources' }),
    ).toBeVisible();
  });

  test('connected accounts show weekly percentages and separate windows without setup actions', async ({
    page,
    world,
  }) => {
    await world.chatgpt.read();
    await world.claude.turnOn();
    await page.goto(`${ORIGIN}/`);
    const items = overviewCards(page);
    await expect(items).toHaveCount(2);

    const chatgpt = items.nth(0);
    await expect(chatgpt).toContainText('ChatGPT');
    await expect(chatgpt).toContainText('Codex plan');
    await expect(chatgpt).toContainText('Using your existing sign-in');
    await expect(chatgpt).toContainText('41%');
    await expect(chatgpt).toContainText('of weekly usage limit used');
    await expect(chatgpt.getByText('Resets Nov 6, 9:42 AM', { exact: true })).toBeVisible();
    await expect(chatgpt).toContainText('As of today, 9:42 AM');
    await expect(chatgpt).not.toContainText('23%');
    await expect(chatgpt).not.toContainText('tokens');

    const claude = items.nth(1);
    await expect(claude).toContainText('Claude Code plan');
    await expect(claude).toContainText('62%');
    await expect(claude).toContainText('of weekly usage limit used');
    await expect(claude.getByText('Resets Nov 5, 9:42 AM', { exact: true })).toBeVisible();
    await expect(claude.getByText('5-hour window: 23% · resets today, 10:42 AM')).toBeVisible();
    await expect(items.getByRole('link')).toHaveCount(0);
    await expect(items.getByRole('button', { name: /^Why\?/ })).toHaveCount(0);
  });

  test('ChatGPT shows unavailable when only a short limit and daily buckets are stored', async ({
    page,
    world,
  }) => {
    await world.chatgpt.read();
    replaceRateLimits(
      world.db,
      'chatgpt',
      [
        {
          limitId: 'primary',
          usedPercent: 23,
          windowMinutes: 300,
          resetsAt: FIXED_NOW + 3_600_000,
        },
      ],
      FIXED_NOW,
    );
    await page.goto(`${ORIGIN}/`);
    const chatgpt = overviewCards(page).nth(0);
    await expect(chatgpt.getByText('Weekly usage unavailable.')).toBeVisible();
    await expect(chatgpt).not.toContainText(/\d+%|tokens/);
    await expect(chatgpt.getByRole('link')).toHaveCount(0);
  });

  test('evaluates reset times independently in Overview and Sources', async ({ page, world }) => {
    await world.claude.turnOn();

    const twoHoursLater = FIXED_NOW + 2 * 3_600_000;
    await page.clock.setFixedTime(new Date(twoHoursLater));
    world.setNow(twoHoursLater);
    await page.goto(`${ORIGIN}/`);
    const claude = overviewCards(page).nth(1);
    await expect(claude.getByText('5-hour window reset today, 10:42 AM.')).toBeVisible();
    await expect(claude).not.toContainText('23%');
    await expect(claude).toContainText('62%');

    await page.goto(`${ORIGIN}/sources`);
    const sources = row(page, 'Claude');
    await expect(sources).toContainText('5-hour · Window reset');
    await expect(sources).not.toContainText('23%');
    await expect(sources).toContainText('62%');

    await page.clock.setFixedTime(new Date(FIXED_NOW + 2 * 86_400_000));
    await page.goto(`${ORIGIN}/`);
    await expect(overviewCards(page).nth(1)).toContainText('Weekly window reset Nov 5, 9:42 AM.');
    await expect(overviewCards(page).nth(1)).not.toContainText('62%');
  });

  test('repo and date filters leave connected reports alone while the provider filter selects cards', async ({
    page,
    world,
  }) => {
    await world.chatgpt.read();
    await world.claude.turnOn();
    await page.goto(`${ORIGIN}/`);
    await expect(overviewCards(page)).toHaveCount(2);
    const before = await overviewCards(page).allInnerTexts();
    await page.goto(`${ORIGIN}/?repos=kelvin/atlas-api`);
    await expect(overviewCards(page)).toHaveCount(2);
    expect(await overviewCards(page).allInnerTexts()).toEqual(before);

    await page.goto(`${ORIGIN}/?start=2026-09-20&end=2026-09-20`);
    await expect(overviewCards(page)).toHaveCount(2);
    expect(await overviewCards(page).allInnerTexts()).toEqual(before);

    await page.goto(`${ORIGIN}/?provider=codex`);
    await expect(overviewCards(page)).toHaveCount(1);
    await expect(overviewCards(page).first()).toContainText('Codex plan');
  });

  test('a ChatGPT sign-in that needs renewing keeps its last report, marks it stale, and links to Sources', async ({
    page,
    world,
  }) => {
    await world.chatgpt.read();
    world.chatgpt.useScenario('auth-error');
    await world.chatgpt.read();
    await page.goto(`${ORIGIN}/`);

    const chatgpt = overviewCards(page).nth(0);
    await expect(chatgpt.getByText('Reconnect needed', { exact: true })).toBeVisible();
    await expect(chatgpt).toContainText('41%');
    await expect(chatgpt).toContainText(
      'Last report today, 9:42 AM, so these figures may be out of date.',
    );
    await expect(chatgpt).not.toContainText('As of today');
    // The card cannot start a sign-in, so its next step is the page that can.
    await chatgpt.getByRole('link', { name: 'Reconnect ChatGPT in Sources' }).click();
    await expect(page).toHaveURL(`${ORIGIN}/sources`);
    await expect(row(page, 'ChatGPT').getByRole('button', { name: 'Reconnect' })).toBeVisible();
    await expect(row(page, 'ChatGPT').getByText(CAPTION)).toBeVisible();
  });

  test('a ChatGPT card that is not connected links to Sources to connect', async ({ page }) => {
    await page.goto(`${ORIGIN}/`);
    await overviewCards(page)
      .nth(0)
      .getByRole('link', { name: 'Connect ChatGPT in Sources' })
      .click();
    await expect(page).toHaveURL(`${ORIGIN}/sources`);
    await expect(section(page)).toBeVisible();
  });
});

test.describe('managed weekly subscription quota', () => {
  test.use({
    worldOptions: {
      paseoUsage: {
        fetchedAt: new Date(FIXED_NOW).toISOString(),
        providers: [
          {
            providerId: 'codex',
            status: 'available',
            windows: [
              {
                id: 'weekly',
                label: 'Weekly',
                usedPct: 41,
                resetsAt: new Date(FIXED_NOW + 86_400_000).toISOString(),
              },
              { id: 'limit:gpt-x:weekly', label: 'GPT X · Weekly', usedPct: 17 },
            ],
          },
        ],
      },
    },
  });

  test('shows Paseo quota, offers no Claude check and falls back to the status-line reading @a11y @responsive', async ({
    page,
    world,
  }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(`${ORIGIN}/`);
    const quota = card(page, 'Weekly subscription quota');
    await expect(quota).toContainText('41% of general weekly limit used');
    await expect(quota).toContainText('Paseo report');
    await expect(quota).toContainText('GPT X · Weekly · 17% used');
    await expect(quota.getByRole('button')).toHaveCount(0);
    expect(failures(await measureContainment(page))).toEqual([]);
    expect(await axeViolations(page)).toEqual([]);

    await world.claude.turnOn();
    await page.reload();
    await expect(quota).toContainText('62% of general weekly limit used');
    await expect(quota).toContainText('Saved Claude Code reading');
    await expect(quota.getByRole('button')).toHaveCount(0);
  });
});

test.describe('managed weekly subscription quota with Antigravity', () => {
  test.use({
    worldOptions: {
      paseoUsage: {
        fetchedAt: new Date(FIXED_NOW).toISOString(),
        providers: [
          {
            providerId: 'antigravity',
            status: 'available',
            windows: [
              {
                id: 'pro',
                label: 'Gemini Pro · Weekly',
                usedPct: 38,
                durationSeconds: 604_800,
                summary: true,
                resetsAt: new Date(FIXED_NOW + 86_400_000).toISOString(),
              },
              {
                id: 'flash',
                label: 'Gemini Flash · Weekly',
                usedPct: 12,
                durationSeconds: 604_800,
                resetsAt: new Date(FIXED_NOW + 86_400_000).toISOString(),
              },
            ],
          },
        ],
      },
    },
  });

  for (const width of [1280, 390]) {
    test(`names the Antigravity model group and offers no direct check at ${width}px @a11y @responsive`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${ORIGIN}/?provider=antigravity`);
      const quota = card(page, 'Weekly subscription quota');
      await expect(quota).toContainText('38% of Gemini Pro · Weekly limit used');
      await expect(quota).toContainText('Gemini Flash · Weekly · 12% used');
      await expect(quota).not.toContainText('Codex');
      await expect(quota.getByRole('button')).toHaveCount(0);
      expect(failures(await measureContainment(page))).toEqual([]);
      expect(await axeViolations(page)).toEqual([]);
    });
  }
});

test.describe('managed weekly subscription quota without an Antigravity report', () => {
  test.use({ worldOptions: { paseoUsage: { providers: [] } } });

  for (const width of [1280, 390]) {
    test(`shows Antigravity plan limits as unavailable at ${width}px @a11y @responsive`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${ORIGIN}/?provider=antigravity`);
      const quota = card(page, 'Weekly subscription quota');
      await expect(quota).toContainText('Plan limits unavailable.');
      await expect(quota).toContainText(
        'Paseo reports these when its Antigravity quota source is on.',
      );
      await expect(quota.getByRole('button')).toHaveCount(0);
      expect(failures(await measureContainment(page))).toEqual([]);
      expect(await axeViolations(page)).toEqual([]);
    });
  }
});

// ===========================================================================================================================
// Layout and accessibility
// ===========================================================================================================================

test.describe('layout and accessibility', () => {
  for (const width of [1280, 390, 320]) {
    test(`Sources with the preview open stays inside the window and has no axe violations at ${width}px`, async ({
      page,
      world,
    }) => {
      await world.claude.seedLegacyHook({ theme: 'dark' });
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${ORIGIN}/sources`);
      await removeHook(page).click();
      await expect(panel(page).getByLabel('Status line now')).toBeVisible();

      expect(failures(await measureContainment(page))).toEqual([]);
      expect(await axeViolations(page)).toEqual([]);
    });

    test(`the Overview account cards, connected, stay inside the window and have no axe violations at ${width}px`, async ({
      page,
      world,
    }) => {
      await world.chatgpt.read();
      await world.claude.turnOn();
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${ORIGIN}/`);
      await expect(overviewCards(page)).toHaveCount(2);
      await expect(card(page, 'Account-reported usage')).toContainText('Not filtered by repo');
      await expect(overviewCards(page).nth(1)).toContainText('of weekly usage limit used');

      expect(failures(await measureContainment(page))).toEqual([]);
      expect(await axeViolations(page)).toEqual([]);
    });

    test(`the Overview account cards, not connected, stay inside the window and have no axe violations at ${width}px`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`${ORIGIN}/`);
      await expect(overviewCards(page)).toHaveCount(2);
      await expect(overviewCards(page).nth(0)).toContainText('Not connected');

      expect(failures(await measureContainment(page))).toEqual([]);
      expect(await axeViolations(page)).toEqual([]);
    });
  }

  test('on a phone every control in the accounts section is a 44px target, the preview and the sign-in panel included', async ({
    page,
    world,
  }) => {
    await world.claude.seedLegacyHook({ theme: 'dark' });
    world.chatgpt.useScenario('login-ok');
    await recordOpenedTabs(page);
    await holdSignIn(page);
    await page.setViewportSize({ width: 390, height: 900 });
    await page.goto(`${ORIGIN}/sources`);
    expect(await smallTargets(section(page))).toEqual([]);

    await removeHook(page).click();
    await expect(panel(page).getByLabel('Status line now')).toBeVisible();
    expect(await smallTargets(section(page))).toEqual([]);
    await panel(page).getByRole('button', { name: 'Close' }).click();

    await row(page, 'ChatGPT').getByRole('button', { name: 'Connect ChatGPT' }).click();
    await expect(
      row(page, 'ChatGPT').getByRole('group', { name: 'Finish signing in to ChatGPT' }),
    ).toBeVisible();
    expect(await smallTargets(section(page))).toEqual([]);
  });

  test('Claude legacy removal preview returns focus when closed', async ({ page, world }) => {
    await world.claude.seedLegacyHook({});
    await page.goto(`${ORIGIN}/sources`);
    await removeHook(page).focus();
    await page.keyboard.press('Space');
    await expect(panel(page).getByLabel('Status line now')).toBeVisible();
    await page.keyboard.press('Tab');
    await expect(panel(page).getByRole('button', { name: 'Close' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(panel(page)).toHaveCount(0);
    await expect(removeHook(page)).toBeFocused();
  });
});

test.describe('a long button label wraps instead of being cut', () => {
  // At 320px, "Open the ChatGPT sign-in page" and the Claude link to Sources were cut with an ellipsis (Astryx's own label
  // style truncates). The buttons now wrap their label and grow, still at least 44px tall, so the whole name is on screen.
  test('the Overview card link and the ChatGPT sign-in link at 320px', async ({ page, world }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(`${ORIGIN}/`);
    const card = page.getByRole('link', { name: 'Turn on Claude plan limits in Sources' });
    await expect(card).toBeVisible();
    expect(await cutLabels(card)).toEqual([]);
    expect((await card.boundingBox())?.height).toBeGreaterThanOrEqual(44);

    world.chatgpt.useScenario('login-ok');
    await recordOpenedTabs(page);
    const signIn = await holdSignIn(page);
    await page.goto(`${ORIGIN}/sources`);
    await row(page, 'ChatGPT').getByRole('button', { name: 'Connect ChatGPT' }).click();
    const waiting = row(page, 'ChatGPT').getByRole('group', {
      name: 'Finish signing in to ChatGPT',
    });
    const open = waiting.getByRole('link', { name: 'Open the ChatGPT sign-in page' });
    await expect(open).toBeVisible();
    expect(await cutLabels(open)).toEqual([]);
    expect((await open.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    signIn.release();
  });
});
