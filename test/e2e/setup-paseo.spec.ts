import type { Locator, Page } from '@playwright/test';
import type { Hono } from 'hono';
import type { HttpEnv } from '../../src/server/http/errors.ts';
import { gate } from '../fixtures/scripted-adapters/scripted.ts';
import { FIXED_NOW } from '../fixtures/seed.ts';
import { expect, test } from './fixtures';
import { mountSetup } from './helpers/setupMachine';
import { ORIGIN } from './helpers/virtualOrigin';
import { answerApi, type World } from './helpers/world';

// Paseo and first-run source discovery. Only the managed Paseo app looks at Paseo and records it (its own onboarding shows it);
// the web and universal Orca dashboards neither probe nor record it. The web Setup page never draws it, whatever the answer says.
// The machine is the scripted one of setup.spec.ts, with a Paseo daemon that would answer if anything asked.

test.use({ worldOptions: { firstLaunch: true } });

const sourcesCard = (page: Page): Locator =>
  page.getByRole('region', { name: 'Finding agent records on this machine' });
const sourceRows = (page: Page): Locator => sourcesCard(page).locator(':scope > ul > li');

async function openFirstLaunch(page: Page): Promise<void> {
  await page.clock.setFixedTime(new Date(FIXED_NOW));
  await page.goto(`${ORIGIN}/`);
  await expect(page).toHaveURL(`${ORIGIN}/setup`);
}

async function discover(api: Hono<HttpEnv>) {
  const answer = await answerApi(api, {
    method: 'POST',
    path: '/api/setup/discover',
    headers: { 'content-type': 'application/json', 'x-agent-productivity-request': '1' },
    body: null,
  });
  return JSON.parse(answer.body.toString('utf8')) as {
    sources: Array<{ id: string; status: string }>;
  };
}

const paseoRecords = (world: World) =>
  world.db.prepare("SELECT status FROM source_state WHERE source_id = 'paseo'").all();

// `paseoManaged: true` is also how the page is given an answer that names Paseo, as an older server's would.
for (const paseoManaged of [false, true]) {
  test(`Setup draws and counts no Paseo source, while looking or after (managed: ${paseoManaged})`, async ({
    page,
    world,
  }) => {
    const machine = await mountSetup(page, world, { paseoManaged });
    const answerHeld = gate();
    await page.route(`${ORIGIN}/api/setup/discover`, async (route) => {
      await answerHeld.promise;
      await route.fallback();
    });
    await openFirstLaunch(page);

    await expect(sourceRows(page)).toHaveText([/Codex.*Looking…/, /Claude Code.*Looking…/]);
    await expect(sourcesCard(page)).not.toContainText('Paseo');

    answerHeld.release();
    await expect(sourcesCard(page)).toContainText('2 of 3 sources found.');
    await expect(sourceRows(page)).toHaveCount(3);
    await expect(sourcesCard(page)).not.toContainText('Paseo');
    expect(machine.calls.paseoConnects).toBe(paseoManaged ? 1 : 0);
    expect(machine.calls.paseoLists).toBe(0);
    expect(paseoRecords(world)).toEqual(paseoManaged ? [{ status: 'ok' }] : []);
  });
}

test('the web dashboard’s discovery neither probes nor records Paseo', async ({ page, world }) => {
  const machine = await mountSetup(page, world, { paseo: 'password' });
  const answer = await discover(machine.api);
  expect(answer.sources.map((s) => s.id)).toEqual(['codex', 'claude']);
  expect(machine.calls.paseoConnects).toBe(0);
  expect(paseoRecords(world)).toEqual([]);
});

for (const [paseo, status] of [
  ['running', 'ok'],
  ['down', 'notrunning'],
  ['password', 'needspassword'],
] as const) {
  test(`the managed Paseo app’s discovery answers and records a ${paseo} daemon as ${status}`, async ({
    page,
    world,
  }) => {
    const machine = await mountSetup(page, world, { paseoManaged: true, paseo });
    const answer = await discover(machine.api);
    expect(answer.sources).toContainEqual(expect.objectContaining({ id: 'paseo', status }));
    expect(machine.calls.paseoConnects).toBe(1);
    expect(machine.calls.paseoLists).toBe(0);
    expect(paseoRecords(world)).toEqual([{ status }]);
  });
}
