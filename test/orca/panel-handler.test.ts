import { expect, it, vi } from 'vitest';
import { panelHandler } from '../../plugins/orca-agent-productivity/panel-handler.ts';

const caller = {
  panel: { id: 'one', surface: 'panel', contributionId: 'hq' },
  signal: new AbortController().signal,
};
const second = { ...caller, panel: { ...caller.panel, id: 'two' } };
function setup() {
  const view = {
    state: 'ready' as const,
    hosts: [],
    label: 'Mini',
    id: 'mac',
  };
  const viewer = {
    list: vi.fn(async () => ({
      state: 'choose' as const,
      hosts: [{ label: 'Mini', id: 'choice' }],
    })),
    scan: vi.fn(async () => view),
    request: vi.fn(async () => ({ status: 200, body: 'remote' })),
    choose: vi.fn(async () => view),
  };
  let active = false;
  const host = {
    state: () => ({
      active,
      automatic: false,
      viewerLabel: null,
      cleanupPending: false,
      remembered: false,
      pending: null,
      blocked: false,
      canRetry: false,
    }),
    retryRestore: vi.fn(async () => {}),
    approve: vi.fn(async () => {}),
    revoke: vi.fn(async () => {
      active = false;
    }),
    start: vi.fn(async () => {
      active = true;
    }),
    stop: vi.fn(async () => {
      active = false;
    }),
  };
  const devices = vi.fn(async () => [{ id: 'stable-device', label: 'My laptop' }]);
  let local = false;
  const handler = panelHandler(host, viewer, devices, {
    selected: async () => local,
    select: async () => {
      local = true;
    },
    request: async () => ({ status: 200, body: 'local' }),
  });
  return { host, viewer, handler, devices };
}
it('only grants an offered viewer with the same panel instance, once', async () => {
  const { host, handler } = setup();
  await expect(handler({ action: 'allow', id: 'stable-device' }, caller)).rejects.toThrow();
  const options = await handler({ action: 'devices' }, caller);
  if (!('devices' in options) || !options.devices) throw Error();
  const allow = { action: 'allow', id: options.devices[0]!.id };
  expect(allow.id).not.toBe('stable-device');
  await expect(handler(allow, second)).rejects.toThrow();
  expect(host.start).not.toHaveBeenCalled();
  await handler(allow, caller);
  expect(host.start).toHaveBeenCalledWith('stable-device');
  await handler({ action: 'stop' }, caller);
  await expect(handler(allow, caller)).rejects.toThrow();
  expect(host.start).toHaveBeenCalledTimes(1);
});
it('never refreshes a different selection from a stale panel', async () => {
  const { viewer, handler } = setup();
  const first = await handler({ action: 'open' }, caller);
  if (!('session' in first)) throw Error();
  const op = { method: 'POST', url: '/api/refresh' };
  const data = { session: first.session, operation: op };
  await expect(handler.request(data, second)).rejects.toThrow();
  const next = await handler({ action: 'open' }, second);
  if (!('session' in next)) throw Error();
  await expect(handler.request(data, caller)).rejects.toThrow();
  expect(await handler.request({ ...data, session: next.session }, second)).toEqual({
    status: 200,
    body: 'remote',
  });
  expect(viewer.request).toHaveBeenCalledOnce();
});
it('revalidates the same device for an offer left open during the second installation', async () => {
  const { handler, host } = setup();
  const options = await handler({ action: 'devices' }, caller);
  if (!('devices' in options) || !options.devices) throw Error();
  const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 90_000);
  try {
    await handler({ action: 'allow', id: options.devices[0]!.id }, caller);
    expect(host.start).toHaveBeenCalledWith('stable-device');
  } finally {
    clock.mockRestore();
  }
});
it('rejects extra fields, wrong contributions and cancellation before access', async () => {
  const { viewer, handler } = setup();
  await expect(handler({ action: 'scan', host: 'bad' }, caller)).rejects.toThrow();
  await expect(
    handler({ action: 'scan' }, { ...caller, panel: { ...caller.panel, surface: 'editor' } }),
  ).rejects.toThrow();
  await expect(
    handler({ action: 'scan' }, { ...caller, signal: AbortSignal.abort() }),
  ).rejects.toThrow();
  expect(viewer.scan).not.toHaveBeenCalled();
});
it('cannot start a share after disposal during a pending device check', async () => {
  const { handler, host, devices } = setup();
  const options = await handler({ action: 'devices' }, caller);
  if (!('devices' in options) || !options.devices) throw Error();
  let finish!: () => void;
  devices.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = () => resolve([{ id: 'stable-device', label: 'My laptop' }]);
      }),
  );
  const request = handler({ action: 'allow', id: options.devices[0]!.id }, caller);
  const closed = handler.dispose();
  finish();
  await expect(request).rejects.toThrow();
  await closed;
  expect(host.start).not.toHaveBeenCalled();
});
it('retrying cleanup preserves the user grant', async () => {
  const { handler, host } = setup();
  const state = host.state();
  host.state = () => ({ ...state, cleanupPending: true });
  await handler({ action: 'cleanup' }, caller);
  expect(host.stop).toHaveBeenCalledOnce();
  expect(host.revoke).not.toHaveBeenCalled();
});
it('opens local data only by explicit choice and invalidates the remote session', async () => {
  const { handler, viewer } = setup();
  const operation = { method: 'GET', url: '/api/overview' };
  await expect(handler.request({ session: 'fake', operation }, caller)).rejects.toThrow();
  const remote = await handler({ action: 'open' }, caller);
  const local = await handler({ action: 'local' }, caller);
  if (!('session' in remote) || !('session' in local)) throw Error();
  await expect(handler.request({ session: remote.session, operation }, caller)).rejects.toThrow();
  expect((await handler.request({ session: local.session, operation }, caller)).body).toBe('local');
  expect(await handler({ action: 'open' }, caller)).toMatchObject({ state: 'ready', local: true });
  expect(viewer.scan).toHaveBeenCalledTimes(1);
  await expect(
    handler.request({ session: local.session, operation, target: 'remote' }, caller),
  ).rejects.toThrow();
});
it('keeps management read-only after local selection and while waiting on a Mac', async () => {
  const { viewer, handler } = setup();
  await handler({ action: 'local' }, caller);
  await handler({ action: 'manage' }, caller);
  expect(await handler({ action: 'scan' }, caller)).toMatchObject({ state: 'choose' });
  expect(viewer.list).toHaveBeenCalledOnce();
  expect(viewer.scan).not.toHaveBeenCalled();
  expect(await handler({ action: 'open' }, caller)).toMatchObject({ state: 'ready', local: true });
});
it('lets management cancel a pending selection instead of opening the late result', async () => {
  const { handler, viewer } = setup();
  await handler({ action: 'scan' }, caller);
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  viewer.choose.mockImplementationOnce(async () => {
    await gate;
    return { state: 'ready', id: 'mac', label: 'Mini', hosts: [] };
  });
  const pending = handler({ action: 'choose', id: 'choice' }, caller);
  try {
    await handler({ action: 'manage' }, caller);
    expect(await handler({ action: 'scan' }, caller)).toMatchObject({ state: 'choose' });
  } finally {
    release();
    await pending.catch(() => {});
  }
  await expect(pending).rejects.toThrow();
});
it('accepts a displayed choice from the same panel during automatic reconnect', async () => {
  const { handler, viewer } = setup();
  await handler({ action: 'scan' }, caller);
  let started!: () => void;
  let release!: () => void;
  const scanning = new Promise<void>((resolve) => {
    started = resolve;
  });
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  viewer.scan.mockImplementationOnce(async () => {
    started();
    await gate;
    return { state: 'ready', id: 'old', label: 'Other', hosts: [] };
  });
  const reconnect = handler({ action: 'open' }, caller);
  await scanning;
  const choose = { action: 'choose', id: 'choice' };
  try {
    await expect(handler(choose, second)).rejects.toThrow();
    await expect(handler(choose, caller)).resolves.toMatchObject({ state: 'ready', label: 'Mini' });
  } finally {
    release();
    await reconnect.catch(() => {});
  }
  await expect(reconnect).rejects.toThrow();
});
it('retries protected storage separately from changing the grant', async () => {
  const { handler, host } = setup();
  await handler({ action: 'retry-storage' }, caller);
  expect(host.retryRestore).toHaveBeenCalledOnce();
  expect(host.revoke).not.toHaveBeenCalled();
});

it('binds machine choices to this panel and never dispatches stale writes after switching', async () => {
  const { host, viewer, devices } = setup();
  const select = vi.fn(async () => ({
    state: 'ready' as const,
    label: 'Desk',
    local: false,
    id: 'choice',
    machines: [],
    hosts: [],
    close: vi.fn(),
    request: viewer.request,
  }));
  const machines = { list: vi.fn(), summary: vi.fn(), select, cancel: vi.fn(), reset: vi.fn() };
  const api = panelHandler(host, machines, devices);
  expect(await api({ action: 'status' }, caller)).toMatchObject({ fleet: true });
  const first = await api({ action: 'select', id: 'choice' }, caller);
  if (!('session' in first)) throw Error();
  const write = { session: first.session, operation: { method: 'POST', url: '/api/refresh' } };
  await expect(api.request(write, second)).rejects.toThrow();
  await api.request(write, caller);
  await api({ action: 'machines' }, caller);
  await expect(api.request(write, caller)).rejects.toThrow();
  expect(viewer.request).toHaveBeenCalledOnce();
  await expect(
    api({ action: 'summary', id: 'x', operation: write.operation }, caller),
  ).rejects.toThrow();
  await expect(
    api(
      { action: 'summary', id: 'x' },
      { ...caller, panel: { ...caller.panel, contributionId: 'unrelated' } },
    ),
  ).rejects.toThrow();
  expect(machines.summary).not.toHaveBeenCalled();
  await api.dispose();
  expect(machines.reset).toHaveBeenCalled();
});
