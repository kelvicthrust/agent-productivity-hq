// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';

const request = vi.hoisted(() => vi.fn());
vi.mock('../../src/client/lib/orcaConnection', () => ({ connection: request }));

afterEach(() => {
  cleanup();
  vi.clearAllTimers();
  vi.useRealTimers();
});

it('keeps access management current when a viewer connects while it is open', async () => {
  vi.useFakeTimers();
  // Orca tests compile with the Node project. Load the browser entry in jsdom.
  const { startOrcaPanel } = await vi.importActual<{
    startOrcaPanel(
      render: (node: ReactNode) => void,
      dashboard: () => void,
      clear: () => void,
    ): void;
  }>('../../src/client/app/OrcaConnection');
  let sharing = false;
  request.mockImplementation(async (action: string) => {
    if (action === 'machines')
      return { machines: [{ id: 'local', local: true, label: 'Mini' }], incomplete: false };
    if (action === 'summary') return { state: 'setup' };
    if (action === 'stop') sharing = false;
    return { fleet: true, active: sharing, remembered: sharing, viewerLabel: 'Laptop' };
  });
  const { rerender } = render(null);
  await act(async () => startOrcaPanel(rerender, vi.fn(), vi.fn()));
  const click = async (name: string) => {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name }));
    });
  };
  await click('Manage access');
  expect(screen.getByText(/isn’t sharing/)).toBeTruthy();
  sharing = true;
  request.mockRejectedValueOnce(Error('status unavailable'));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(3000);
  });
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(screen.queryByText(/isn’t sharing/)).toBeNull();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(6000);
  });
  expect(screen.getByText(/Laptop can read/)).toBeTruthy();
  await click('Revoke access');
  expect(sharing).toBe(false);
  expect(screen.getByText(/isn’t sharing/)).toBeTruthy();
  await click('All machines');
  await act(async () => {
    await vi.advanceTimersByTimeAsync(6000);
  });
  expect(screen.getByRole('heading', { name: 'Machines' })).toBeTruthy();
});
