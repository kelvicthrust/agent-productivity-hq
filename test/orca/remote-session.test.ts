import { expect, it, vi } from 'vitest';
import { createRemoteSession } from '../../plugins/orca-agent-productivity/remote-session.ts';
import { selectOrcaHost } from '../../plugins/orca-agent-productivity/selection.ts';
import { createHqHandler } from '../../src/shared/orca-request.ts';
import type { OrcaHost } from '../../plugins/orca-agent-productivity/discovery.ts';

const mini: OrcaHost = {
  id: '211d7917-2b77-4b9f-909a-9cf1bab71016',
  label: 'Mac mini',
  installationId: 'installation',
  runtimeId: 'runtime',
  pairingRevision: 1,
  pairedDeviceId: 'device',
  tailnetHost: null,
  status: 'installed',
};
const caller = {
  panel: { id: 'panel1', surface: 'panel', contributionId: 'hq' },
  signal: new AbortController().signal,
};
const read = { method: 'GET', url: '/api/overview' };
const refresh = { method: 'POST', url: '/api/refresh', body: '{}' };
const version = '1.8.0';

function harness() {
  let writes = 0;
  let connected = true;
  const verify = vi.fn(async () => {
    const host = { ...mini };
    return {
      inventory: { hosts: [host], complete: true },
      proofs: new Map([
        [
          host,
          connected
            ? { state: 'verified' as const, identity: 'approved-mini' }
            : { state: 'revoked' as const },
        ],
      ]),
    };
  });
  const serve = createHqHandler(version, async (url) => {
    const path = new URL(url).pathname;
    if (path === '/api/health') return Response.json({ status: 'ok', version, schemaVersion: 9 });
    if (path === '/api/refresh') writes++;
    return Response.json({ machine: 'synthetic-mini', writes });
  });
  const dispatch = vi.fn(async (host: OrcaHost, request: typeof read, source: typeof caller) => {
    expect(host.id).toBe(mini.id);
    return serve(request, source);
  });
  return {
    verify,
    dispatch,
    revoke: () => {
      connected = false;
    },
    writes: () => writes,
  };
}
async function open() {
  const h = harness();
  const { inventory, proofs } = await h.verify();
  const selected = selectOrcaHost(inventory, null, proofs);
  if (selected.state !== 'ready') throw Error('Invalid fixture');
  return { ...h, session: createRemoteSession(selected.binding, h.verify, h.dispatch) };
}
it('reads a distinct synthetic report and sends one refresh to the same authorized Mac', async () => {
  const { session, writes } = await open();
  expect(JSON.parse((await session.request(read, caller)).body)).toEqual({
    machine: 'synthetic-mini',
    writes: 0,
  });
  await session.request(refresh, caller);
  expect(JSON.parse((await session.request(read, caller)).body)).toMatchObject({ writes: 1 });
  expect(writes()).toBe(1);
});
it('rejects routing input before dispatch and checks the grant before every operation', async () => {
  const { session, revoke, dispatch } = await open();
  await expect(session.request({ ...read, remote: false }, caller)).rejects.toThrow();
  await expect(
    session.request(read, { ...caller, panel: { ...caller.panel, contributionId: 'other' } }),
  ).rejects.toThrow();
  revoke();
  await expect(session.request(refresh, caller)).rejects.toThrow();
  expect(dispatch).not.toHaveBeenCalled();
});
it('discards a late reply after switching, even if transport ignores abort', async () => {
  const { session, dispatch } = await open();
  let finish!: (reply: { status: number; body: string }) => void;
  const late = new Promise<{ status: number; body: string }>((resolve) => {
    finish = resolve;
  });
  dispatch.mockImplementationOnce(() => late);
  const pending = session.request(read, caller);
  await vi.waitFor(() => expect(dispatch).toHaveBeenCalledTimes(1));
  session.close();
  finish({ status: 200, body: 'old host secret' });
  await expect(pending).rejects.toThrow();
  await expect(session.request(read, caller)).rejects.toThrow();
  expect(dispatch).toHaveBeenCalledTimes(1);
});
it.each([
  { status: 301, body: '' },
  { status: 200, body: 'x'.repeat(1024 * 1024) },
  { status: 200, body: '\u0001'.repeat(200_000) },
])('refuses redirects and oversized transport replies ($status)', async (reply) => {
  const { session, dispatch } = await open();
  dispatch.mockResolvedValueOnce(reply);
  await expect(session.request(read, caller)).rejects.toThrow();
});
it('does not replay a write after a lost acknowledgement or reveal transport details', async () => {
  const { session, dispatch } = await open();
  dispatch.mockRejectedValueOnce(new Error('private path'));
  await expect(session.request(refresh, caller)).rejects.toThrow(
    /^Agent Productivity HQ is unavailable\.$/,
  );
  expect(dispatch).toHaveBeenCalledTimes(1);
});

it('discards a reply when authorization changes during dispatch and closes the session', async () => {
  const { session, dispatch, revoke } = await open();
  dispatch.mockImplementationOnce(async () => {
    revoke();
    return { status: 200, body: 'suppressed' };
  });
  await expect(session.request(refresh, caller)).rejects.toThrow();
  await expect(session.request(read, caller)).rejects.toThrow();
  expect(dispatch).toHaveBeenCalledOnce();
});

it('cancels one caller without forcing another panel to reconnect', async () => {
  const { session, dispatch } = await open();
  const cancel = new AbortController();
  dispatch.mockImplementationOnce(async () => {
    cancel.abort();
    return { status: 200, body: 'late' };
  });
  await expect(session.request(refresh, { ...caller, signal: cancel.signal })).rejects.toThrow();
  expect((await session.request(read, caller)).status).toBe(200);
  expect(dispatch).toHaveBeenCalledTimes(2);
});
