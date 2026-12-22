// @vitest-environment jsdom
import { QueryClientProvider } from '@tanstack/react-query';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { openPanelLink } from '../../src/client/app/openPanelLink';
import { ChatgptRow as Setup } from '../../src/client/features/setup/ChatgptRow';
import { ChatgptRow as Sources } from '../../src/client/features/sources/accounts/ChatgptRow';
import { CHATGPT_CONNECT_PATH } from '../../src/client/lib/accounts';
import { createQueryClient } from '../../src/client/lib/queryClient';

const toast = vi.fn();
vi.mock('@astryxdesign/core/Toast', () => ({ useToast: () => toast }));

const host = 'sample-host.example.ts.net';
const page = 'https://auth.openai.com/codex/device';
const loginId = '6b75c125-cdc2-4230-83ec-ec0e0857a014';
const offer = () => ({
  mode: 'device',
  loginId,
  userCode: 'ABCD-1234',
  verificationUri: page,
  expiresAt: new Date(Date.now() + 600_000).toISOString(),
});
const openExternal = vi.fn().mockResolvedValue({ opened: true });
const request = vi.fn();

beforeEach(() => {
  vi.stubEnv('MODE', 'orca');
  vi.stubGlobal('__HQ_ORCA_HOST__', host);
  vi.stubGlobal('orca', { plugin: { request }, shell: { openExternal } });
  vi.stubGlobal('open', vi.fn());
  document.addEventListener('click', openPanelLink);
});

afterEach(() => {
  cleanup();
  document.removeEventListener('click', openPanelLink);
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe.each(['setup', 'sources'])('%s ChatGPT sign-in', (row) => {
  function mount(answer: unknown, status: 'notconnected' | 'connecting' = 'notconnected') {
    const client = createQueryClient();
    const card = { id: 'chatgpt', name: 'ChatGPT', status } as const;
    request.mockImplementation(async (_name, { url }) => {
      const body =
        url === CHATGPT_CONNECT_PATH
          ? answer
          : url === '/api/bootstrap'
            ? {
                setupComplete: true,
                timezone: 'UTC',
                today: '2026-12-09',
                lookbackStart: '2025-12-09',
                issues: [],
              }
            : { state: 'pending' };
      return { status: 200, body: JSON.stringify(body) };
    });
    render(
      <QueryClientProvider client={client}>
        {row === 'setup' ? (
          <Setup card={card} noLocalCodex={false} checking={false} onCheckAgain={vi.fn()} />
        ) : (
          <Sources card={card} />
        )}
      </QueryClientProvider>,
    );
    return client;
  }
  const connect = () => screen.getByRole('button', { name: 'Connect ChatGPT' });
  it('names the data Mac before consent and opens only the clicked verification link', async () => {
    const client = mount(offer());
    expect(
      screen
        .getByRole('button', { name: 'Connect ChatGPT', description: /Codex/ })
        .getAttribute('aria-describedby'),
    ).toBeTruthy();
    expect(
      document.getElementById(connect().getAttribute('aria-describedby')!)?.textContent,
    ).toContain(host);
    expect(document.body.textContent).not.toContain('this computer');
    expect(request.mock.calls.some(([, input]) => input.url === CHATGPT_CONNECT_PATH)).toBe(false);
    fireEvent.click(connect());
    const link = await screen.findByRole('link');
    expect(link.getAttribute('href')).toBe(page);
    expect(document.body.textContent).toContain(host);
    expect(document.body.textContent).not.toContain('new tab');
    expect(screen.getByText(offer().userCode)).toBeTruthy();
    expect(openExternal).not.toHaveBeenCalled();
    expect(window.open).not.toHaveBeenCalled();
    fireEvent.click(link);
    expect(openExternal).toHaveBeenCalledWith(page);
    await waitFor(() =>
      expect(
        request.mock.calls.some(([, input]) => input.url === CHATGPT_CONNECT_PATH + '/' + loginId),
      ).toBe(true),
    );
    act(() => {
      client.setQueryData(['chatgpt-signin', loginId], { state: 'expired' });
    });
    await waitFor(() => expect(screen.queryByRole('link')).toBeNull());
    expect(screen.queryByText(offer().userCode)).toBeNull();
    await waitFor(() => expect(client.getMutationCache().getAll()).toHaveLength(0));
  });

  it('hides the code at the deadline while the host still reports pending', async () => {
    vi.useFakeTimers();
    mount(offer());
    fireEvent.click(connect());
    await act(async () => {
      await vi.advanceTimersByTimeAsync(20);
    });
    expect(screen.getByText(offer().userCode)).toBeTruthy();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(600_000);
    });
    expect(screen.queryByText(offer().userCode)).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByRole('button', { name: 'Start again' })).toBeTruthy();
  });

  it('keeps the local Orca browser sign-in and disclosure', async () => {
    vi.stubGlobal('__HQ_ORCA_HOST__', '');
    const authUrl = 'https://auth.openai.com/start';
    mount({ mode: 'browser', loginId, authUrl });
    expect(screen.getByText('This signs Codex in on this computer too.')).toBeTruthy();
    fireEvent.click(connect());
    expect((await screen.findByRole('link')).getAttribute('href')).toBe(authUrl);
    expect(window.open).not.toHaveBeenCalled();
    expect(openExternal).not.toHaveBeenCalled();
  });

  it('names the Mac before restarting a sign-in without a code', () => {
    mount(offer(), 'connecting');
    expect(
      screen.getByRole('button', { name: 'Start again', description: /sample-host/ }),
    ).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('reuses an existing sign-in without a device step', async () => {
    const client = mount({ mode: 'existing', loginId: null });
    fireEvent.click(connect());
    await waitFor(() => expect(client.isMutating()).toBe(0));
    expect(screen.queryByRole('alert')).toBeNull();
    if (row === 'sources')
      expect(toast).toHaveBeenCalledWith({ body: expect.stringContaining(host) });
    expect(screen.queryByRole('link')).toBeNull();
    expect(window.open).not.toHaveBeenCalled();
    expect(openExternal).not.toHaveBeenCalled();
  });

  it.each([
    { mode: 'browser', authUrl: 'https://auth.openai.com/start' },
    { verificationUri: page + '?redirect=elsewhere' },
    { verificationUri: ' ' + page },
    { loginId: ' ' },
    { userCode: 'invalid code' },
    { expiresAt: '2020-01-01T00:00:00Z' },
  ])('refuses unsafe or expired offers %j', async (invalid) => {
    mount('mode' in invalid ? { ...invalid, loginId } : { ...offer(), ...invalid });
    fireEvent.click(connect());
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByText(offer().userCode)).toBeNull();
    expect(window.open).not.toHaveBeenCalled();
    expect(openExternal).not.toHaveBeenCalled();
  });
});
