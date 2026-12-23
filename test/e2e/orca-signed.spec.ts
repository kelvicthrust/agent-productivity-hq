import { test, expect } from './fixtures';
import { createWorld } from './helpers/world';
import { serveBuild, ORIGIN } from './helpers/virtualOrigin';
import { packOrca } from '../../scripts/pack-orca.ts';
import { createHqHandler } from '../../src/shared/orca-request.ts';
import {
  createRequestGrant,
  signOperation,
} from '../../plugins/orca-agent-productivity/request-grant.ts';
import { createRemoteSession } from '../../plugins/orca-agent-productivity/remote-session.ts';
import { viewerIdentity } from '../../plugins/orca-agent-productivity/viewer-identity.ts';
import { createPublicKey } from 'node:crypto';

// Exercise the real dashboard with a simulated paired transport and a seeded data Mac.
// No pilot endpoint or owner service is used. This checks protocol compatibility only.
test('signed read requests load HQ and Overview again after an isolated worker restart', async ({
  page,
}, info) => {
  const dir = info.outputPath('dashboard');
  await packOrca(dir, 'fixture@mini.example.ts.net');
  const world = createWorld({ hq: 'office' });
  try {
    const version = '0.0.0-world';
    const service = createHqHandler(version, async (url, init) => {
      const headers = new Headers(init.headers);
      headers.set('host', new URL(url).host);
      return world.app.request(url, { ...init, headers }, { remoteOrca: true });
    });
    const host = {
      id: '211d7917-2b77-4b9f-909a-9cf1bab71016',
      installationId: 'mini',
      pairedDeviceId: 'book',
      pairingRevision: 7,
      label: 'Mini',
      runtimeId: 'runtime',
      status: 'installed' as const,
      tailnetHost: 'mini.example.ts.net',
    };
    const binding = {
      id: host.id,
      installationId: 'mini',
      pairedDeviceId: 'book',
      pairingRevision: 7,
      identity: 'nHost',
    };
    const status = {
      inventory: { hosts: [host], complete: true },
      proofs: new Map([[host, { state: 'verified' as const, identity: binding.identity }]]),
    };
    const target = { hostId: 'nHost', viewerId: 'nViewer', version };
    const keys = new Map<string, string>();
    const store = {
      protection: async () => true,
      get: async (k: string) => keys.get(k) ?? null,
      set: async (k: string, v: string) => {
        keys.set(k, v);
      },
    };
    const approval = (await viewerIdentity(store)).publicKey;
    const requests: string[] = [];
    async function connect() {
      const grant = createRequestGrant(
        target,
        createPublicKey({ key: Buffer.from(approval, 'base64url'), format: 'der', type: 'spki' }),
      );
      const viewer = await viewerIdentity(store);
      return createRemoteSession(
        binding,
        async () => status,
        async (_, input, caller) => {
          const signed = signOperation(target, grant.challenge(), input, viewer.privateKey);
          const checked = grant.consume(JSON.parse(JSON.stringify(signed)));
          requests.push(checked.url);
          return service(checked, caller);
        },
      );
    }
    let session = await connect();
    await serveBuild(page, dir);
    await page.exposeFunction('bridge', async (name: string, input: unknown) => {
      expect(name).toBe('hq.request');
      return session.request(input, {
        signal: new AbortController().signal,
        panel: { id: 'test', surface: 'panel', contributionId: 'hq' },
      });
    });
    await page.addInitScript(() =>
      Object.assign(window, { orca: { plugin: { request: Reflect.get(window, 'bridge') } } }),
    );
    for (let i = 0; i < 2; i++) {
      await page.goto(ORIGIN + '/index.html');
      await expect(page.getByText('6 working · 1 needs you')).toBeVisible();
      await page.getByRole('link', { name: 'Overview' }).click();
      await expect(page.getByRole('group', { name: 'Merged PRs', exact: true })).toBeVisible();
      await page.goto('about:blank');
      session.close();
      if (i === 0) session = await connect();
    }
    expect(requests.filter((url) => url.startsWith('/api/overview')).length).toBeGreaterThanOrEqual(
      2,
    );
  } finally {
    world.close();
  }
});
