import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { transcriptPath } from '../../src/server/collectors/antigravity/discovery.ts';
import { FIXED_NOW } from '../fixtures/seed.ts';
import { expect, test } from './fixtures';
import { makeHome, openMachine } from './helpers/machine';
import { ORIGIN } from './helpers/virtualOrigin';

for (const width of [1280, 390]) {
  test(`shows CLI activity with unavailable tokens at ${width}px @responsive`, async ({ page }) => {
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
    await expect(ledger.getByText('Token totals unavailable', { exact: true })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Codex', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Expand Unknown repo' }).click();
    await page.getByRole('button', { name: 'Show sessions with unknown relationship' }).click();
    await expect(page.getByText(/session 1234…9abc/)).toBeVisible();

    await page.goto(`${ORIGIN}/trends${scope}`);
    await expect(page.getByText('Token share by model unavailable')).toBeVisible();
    await expect(
      page.getByText('Antigravity token totals unavailable.', { exact: false }),
    ).toBeVisible();
    await page.locator('[data-bucket-index="0"]').first().click();
    await expect(
      page.getByRole('list', { name: 'Sessions' }).getByText(/session 1234…9abc/),
    ).toBeVisible();

    await page.goto(`${ORIGIN}/${scope}`);
    await expect(page.getByText('Token totals unavailable', { exact: true })).toBeVisible();
    await expect(page.getByText('Relationship unavailable', { exact: true })).toBeVisible();
    expect(runtimeErrors).toEqual([]);
  });
}
