import { generateKeyPairSync } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import {
  createRequestGrant,
  signOperation,
} from '../../plugins/orca-agent-productivity/request-grant.ts';
import {
  bundleStartup,
  openStartup,
  startupKind,
  startupOperation,
} from '../../plugins/orca-agent-productivity/startup.ts';
import type { Operation } from '../../src/shared/orca-request.ts';
import { createWorld } from '../e2e/helpers/world.ts';

const signal = new AbortController().signal;
const today = '2026-12-23';
const setup = {
  setupComplete: true,
  timezone: 'UTC',
  today,
  lookbackStart: '2026-11-01',
  issues: [],
};
const plain = JSON.stringify(setup);
const card = {
  state: 'ready',
  today,
  timezone: 'UTC',
  sessions: 4,
  mergedPrs: null,
  tokens: { codex: 0, claude: null, antigravity: 2 },
  lastSync: '2026-12-22T23:50:00Z',
  partial: false,
  refreshFailed: false,
};
const roster = {
  generatedAt: '2026-12-23T00:00:00.000Z',
  feeds: [],
  agents: [],
  truncated: false,
  exactPrompts: 'off',
};

it('recognizes only the two exact startup reads', () => {
  expect(startupKind(startupOperation('card'))).toBe('card');
  expect(startupKind(startupOperation('dashboard'))).toBe('dashboard');
  for (const url of ['/api/bootstrap', '/api/bootstrap?other', '/api/bootstrap?orca=card&x=1'])
    expect(startupKind({ method: 'GET', url })).toBeUndefined();
  expect(startupKind({ method: 'POST', url: '/api/bootstrap?orca=card' })).toBeUndefined();
});

it('signs the startup mode, so one cannot be changed into another', () => {
  const { privateKey, publicKey } = generateKeyPairSync('ed25519');
  const target = { hostId: 'mini', viewerId: 'laptop', version: '1.8.0' };
  const grant = createRequestGrant(target, publicKey);
  const sign = () => signOperation(target, grant.challenge(), startupOperation('card'), privateKey);
  expect(grant.consume(sign())).toEqual(startupOperation('card'));
  for (const request of [startupOperation('dashboard'), startupOperation()])
    expect(() => grant.consume({ ...sign(), request })).toThrow();
});

it('passes on only a card that matches its own bootstrap exactly', () => {
  const open = (orcaCard: unknown) =>
    openStartup('card', JSON.stringify({ ...setup, orcaCard, orcaHq: roster }));
  expect(open(card)).toStrictEqual({ summary: card });
  const { tokens, ...rest } = card;
  for (const bad of [
    undefined,
    null,
    rest,
    { ...card, accounts: ['private'] },
    { ...card, tokens: { ...tokens, account: 1 } },
    { ...card, tokens: { codex: 0 } },
    { ...card, state: 'setup' },
    { ...card, today: '2026-12-24' },
    { ...card, timezone: 'Pacific/Auckland' },
    { ...card, sessions: -1 },
    { ...card, mergedPrs: '1' },
    { ...card, lastSync: 'private' },
    { ...card, partial: 'no' },
  ])
    expect(open(bad)).toStrictEqual({ bootstrap: plain });
});

it('passes on only a well-formed roster that fits with its bootstrap', () => {
  const open = (orcaHq: unknown) =>
    openStartup('dashboard', JSON.stringify({ ...setup, orcaHq, orcaCard: card }));
  expect(open(roster)).toStrictEqual({ bootstrap: JSON.stringify({ ...setup, orcaHq: roster }) });
  for (const bad of [
    undefined,
    [],
    { ...roster, agents: 'private' },
    { ...roster, agents: [null] },
    { ...roster, exactPrompts: 'private' },
    { ...roster, truncated: undefined },
    { ...roster, agents: [{ title: 'x'.repeat(64 * 1024) }] },
  ])
    expect(open(bad)).toStrictEqual({ bootstrap: plain });
  const large = JSON.stringify({ ...setup, issues: [{ label: 'x'.repeat(64 * 1024) }] });
  expect(openStartup('dashboard', large)).toStrictEqual({});
  expect(openStartup(undefined, large)).toStrictEqual({});
  expect(openStartup(undefined, plain)).toStrictEqual({ bootstrap: plain });
});

it('makes no extra read before setup', async () => {
  const read = vi.fn();
  const body = JSON.stringify({ ...setup, setupComplete: false });
  for (const kind of ['card', 'dashboard'] as const)
    expect(await bundleStartup(kind, { status: 200, body }, read, signal)).toBeUndefined();
  expect(read).not.toHaveBeenCalled();
});

it('bundles what the real seeded dashboard serves', async () => {
  const world = createWorld({ hq: 'office' });
  try {
    const read = async (op: Operation) => {
      const res = await world.app.request('http://127.0.0.1:4317' + op.url, {
        headers: { host: '127.0.0.1:4317' },
      });
      return { status: res.status, body: await res.text() };
    };
    const first = await read(startupOperation());
    const dashboard = await bundleStartup('dashboard', first, read, signal);
    const opened = openStartup('dashboard', dashboard!.body);
    const live = JSON.parse((await read({ method: 'GET', url: '/api/hq' })).body);
    expect(JSON.parse(opened.bootstrap!).orcaHq.agents).toHaveLength(live.agents.length);
    const preview = await bundleStartup('card', first, read, signal);
    expect(openStartup('card', preview!.body).summary).toMatchObject({ state: 'ready' });
  } finally {
    world.close();
  }
});
