import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { transcriptPath } from '../../src/server/collectors/antigravity/discovery.ts';
import { FIXED_NOW } from '../fixtures/seed.ts';
import { expect, test } from './fixtures';
import { makeHome, openMachine } from './helpers/machine';
import { ORIGIN } from './helpers/virtualOrigin';

for (const width of [1280, 390]) {
  test(`shows CLI activity with recorded token totals at ${width}px @responsive`, async ({
    page,
  }) => {
    const home = makeHome({ empty: true });
    const machine = await openMachine(page, { home, includeAntigravity: true });
    const id = '12345678-1234-1234-1234-123456789abc';
    const transcript = transcriptPath(join(home, '.gemini', 'antigravity-cli', 'brain', id));
    mkdirSync(dirname(transcript), { recursive: true });
    writeFileSync(
      transcript,
      `${JSON.stringify({
        step_index: 5,
        created_at: new Date(FIXED_NOW).toISOString(),
        input_tokens: 2,
        output_tokens: 5,
        cache_read_tokens: 40,
        model: 'gemini-4-neon-high',
      })}\n`,
    );
    machine.startFirstRun();
    await machine.runner.idle();

    const runtimeErrors: string[] = [];
    page.on('pageerror', (error) => runtimeErrors.push(error.message));
    await page.setViewportSize({ width, height: 900 });
    const scope = '?provider=antigravity&start=2026-11-04&end=2026-11-04';
    await page.goto(`${ORIGIN}/usage${scope}`);
    const ledger = page.getByRole('region', { name: 'Antigravity', exact: true });
    await expect(ledger.getByText('1 session', { exact: true })).toBeVisible();
    const ledgerRow = (label: string) => ledger.getByRole('row', { name: new RegExp(`^${label}`) });
    await expect(ledgerRow('Input')).toContainText('2');
    await expect(ledgerRow('Output')).toContainText('5');
    await expect(ledgerRow('Cache reads')).toContainText('40');
    await expect(ledgerRow('Provider total')).toContainText('7');
    await expect(page.getByRole('region', { name: 'Codex', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Expand Unknown repo' }).click();
    await page.getByRole('button', { name: 'Show sessions with unknown relationship' }).click();
    await expect(page.getByText(/session 1234…9abc/)).toBeVisible();

    await page.goto(`${ORIGIN}/trends${scope}`);
    await expect(page.getByText('gemini-4-neon-high', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Antigravity tokens are recorded input plus output', { exact: false }),
    ).toBeVisible();
    await page.locator('[data-bucket-index="0"]').first().click();
    await expect(
      page.getByRole('list', { name: 'Sessions' }).getByText(/session 1234…9abc/),
    ).toBeVisible();

    await page.goto(`${ORIGIN}/${scope}`);
    const metrics = page.getByRole('region', { name: 'Summary metrics' });
    await expect(metrics.getByText('Antigravity', { exact: true })).toBeVisible();
    await expect(metrics.getByText('7', { exact: true })).toBeVisible();
    await expect(metrics.getByText('From Nov 4, 2026 only')).toBeVisible();
    const roots = metrics.getByRole('group', { name: 'Root sessions' });
    await expect(roots.getByText('0', { exact: true })).toBeVisible();
    await expect(roots.getByText('1 with unknown relationship', { exact: true })).toBeVisible();
    await expect(
      roots.getByText('From retained Antigravity CLI records', { exact: true }),
    ).toBeVisible();
    const children = metrics.getByRole('group', { name: 'Child agents' });
    await expect(children.getByText('0', { exact: true })).toBeVisible();
    await expect(children.getByText('Paseo 0 · native 0', { exact: true })).toBeVisible();
    await expect(
      children.getByText('From retained Antigravity CLI records', { exact: true }),
    ).toBeVisible();
    expect(runtimeErrors).toEqual([]);
  });
}
