import { it, expect, vi } from 'vitest';
import { automaticViewer } from '../../plugins/orca-agent-productivity/automatic-host.ts';
const signal = new AbortController().signal;

function setup() {
  const ports = {
    read: vi.fn<(key: string) => Promise<unknown>>(async () => null),
    get: vi.fn<(key: string) => Promise<string | null>>(async () => null),
    protection: vi.fn(async () => true),
    noPairings: vi.fn(async () => true),
    devices: vi.fn(async () => [{ id: 'nViewer' }]),
  };
  return ports;
}
it('only offers enrollment on a pristine Mac with no outgoing pairings and distinct candidates', async () => {
  const p = setup();
  expect(await automaticViewer(p, signal)).toBe('nViewer');
  p.noPairings.mockResolvedValue(false);
  expect(await automaticViewer(p, signal)).toBeNull();
  p.noPairings.mockResolvedValue(true);
  p.devices.mockResolvedValue([]);
  expect(await automaticViewer(p, signal)).toBeNull();
  p.devices.mockResolvedValue([{ id: 'nViewer' }, { id: 'another' }]);
  expect(await automaticViewer(p, signal)).toEqual(['nViewer', 'another']);
  p.devices.mockResolvedValue([{ id: 'nViewer' }, { id: 'nViewer' }]);
  expect(await automaticViewer(p, signal)).toBeNull();
});
it.each([
  ['sharing-enabled-v1', false],
  ['sharing-enabled-v1', true],
  ['selected-mac-v1', 'local'],
  ['selected-mac-v1', {}],
  ['viewer-mac-pins-v1', []],
  ['sharing-enabled-v1', undefined],
] as const)('preserves existing selection and off markers for %s = %j', async (key, value) => {
  const p = setup();
  p.read.mockImplementation(async (k) => (k === key ? value : null));
  expect(await automaticViewer(p, signal)).toBeNull();
  expect(p.devices).not.toHaveBeenCalled();
});
it.each(['approved-viewer-v1', 'hq.viewer.ed25519.v1'])(
  'refuses orphaned or withdrawn %s',
  async (key) => {
    const p = setup();
    p.get.mockImplementation(async (k) => (k === key ? 'revoked' : null));
    expect(await automaticViewer(p, signal)).toBeNull();
  },
);
it('fails closed on an unavailable store, cancellation or a parallel selection', async () => {
  const p = setup();
  p.protection.mockResolvedValueOnce(false);
  expect(await automaticViewer(p, signal)).toBeNull();
  p.read.mockRejectedValueOnce(Error());
  expect(await automaticViewer(p, signal)).toBeNull();
  const controller = new AbortController();
  p.devices.mockImplementationOnce(async () => {
    controller.abort();
    return [{ id: 'nViewer' }];
  });
  expect(await automaticViewer(p, controller.signal)).toBeNull();
  p.devices.mockImplementationOnce(async () => {
    p.read.mockResolvedValue(false);
    return [{ id: 'nViewer' }];
  });
  expect(await automaticViewer(p, signal)).toBeNull();
});
