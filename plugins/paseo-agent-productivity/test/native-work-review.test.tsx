import type { PluginScreenProps } from '@getpaseo/plugin/client';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useImperativeHandle, type ReactNode, type Ref } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NativeRequestError, type NativeRequest } from '../client/native-api.ts';
import { ReportingProvider } from '../client/native-reporting.tsx';
import { NativeAppearance } from '../client/native-ui.tsx';
import { NativeWorkReview, NativeWorkReviewPreview } from '../client/native-work-review.tsx';
import type {
  WorkReviewAccount,
  WorkReviewAutomation,
  WorkReviewState,
} from '../shared/report-contracts.ts';

const { copyText, scrollTo } = vi.hoisted(() => ({
  copyText: vi.fn<(text: string) => Promise<void>>(),
  scrollTo: vi.fn(),
}));

vi.mock('@getpaseo/plugin/client/ui', () => ({
  copyText,
  Icon: () => null,
  Modal: Object.assign(
    ({ title, children }: { title: string; children: ReactNode }) => (
      <div role="dialog" aria-label={title}>
        {children}
      </div>
    ),
    {
      Content: ({ children, scrollable }: { children: ReactNode; scrollable?: boolean }) => (
        <div data-host-scrollable={scrollable}>{children}</div>
      ),
    },
  ),
  ScrollView: ({
    children,
    ref,
  }: {
    children: ReactNode;
    ref?: Ref<{ scrollTo: typeof scrollTo }>;
  }) => {
    useImperativeHandle(ref, () => ({ scrollTo }));
    return <div data-testid="review-scroll-body">{children}</div>;
  },
}));

vi.mock('react-native', () => ({
  View: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  Text: ({
    accessibilityRole,
    children,
    selectable,
  }: {
    accessibilityRole?: string;
    children: ReactNode;
    selectable?: boolean;
  }) => (
    <span
      role={accessibilityRole === 'header' ? 'heading' : undefined}
      data-selectable={selectable}
    >
      {children}
    </span>
  ),
  Pressable: ({
    accessibilityLabel,
    accessibilityRole,
    accessibilityState,
    children,
    disabled,
    onPress,
  }: {
    accessibilityLabel?: string;
    accessibilityRole?: 'button' | 'link' | 'radio';
    accessibilityState?: { checked?: boolean; expanded?: boolean };
    children: ReactNode;
    disabled?: boolean;
    onPress(): void;
  }) => (
    <button
      role={accessibilityRole}
      aria-label={accessibilityLabel}
      aria-expanded={accessibilityState?.expanded}
      aria-checked={accessibilityState?.checked}
      disabled={disabled}
      onClick={onPress}
    >
      {children}
    </button>
  ),
}));

const idle: WorkReviewState = {
  status: 'idle',
  locked: false,
  changed: false,
  message: null,
  review: null,
  versions: [],
};
const saved: WorkReviewState = {
  ...idle,
  versions: [2, 1],
  review: {
    version: 2,
    createdAt: '2026-11-20T10:00:00Z',
    headline: 'Shipped the release tools.',
    headlineEvidence: [],
    bullets: [{ kind: 'open', text: 'The publish check is open.', evidence: [] }],
    coverage: [],
  },
};
const account: WorkReviewAccount = {
  status: 'connected',
  account: null,
  message: null,
  providers: [
    {
      provider: 'claude',
      source: 'sources',
      status: 'connected',
      account: 'Claude user',
      message: null,
    },
    {
      provider: 'chatgpt',
      source: 'sources',
      status: 'connected',
      account: 'ChatGPT user',
      message: null,
    },
  ],
};
const themeColors = {} as PluginScreenProps['theme']['colors'];
const layout = { compact: true, rail: false, web: false, width: 390 };

function renderWorkReview(request: NativeRequest, preview = true, web = false) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const navigate = vi.fn();
  render(
    <QueryClientProvider client={client}>
      <NativeAppearance colors={themeColors} layout={{ ...layout, web }}>
        <ReportingProvider
          hostId="test-mac"
          request={request}
          navigate={navigate}
          bootstrap={{
            setupComplete: true,
            today: '2026-11-20',
            timezone: 'UTC',
            lookbackStart: '2026-01-01',
            issues: [],
          }}
        >
          {preview ? <NativeWorkReviewPreview /> : <NativeWorkReview />}
        </ReportingProvider>
      </NativeAppearance>
    </QueryClientProvider>,
  );
  return { client, navigate };
}

beforeEach(() => {
  copyText.mockReset().mockResolvedValue(undefined);
  scrollTo.mockReset();
});
afterEach(cleanup);

it('shows one scoped saved report with an expandable evidence disclosure and a compact history selector', async () => {
  const session = {
    kind: 'session' as const,
    id: 'session-1',
    label: 'Fixture session',
    repo: null,
    date: '2026-11-20',
    notes: ['I checked the release package contents.'],
  };
  const request = vi.fn(async (operation: string, input?: { version?: number }) => {
    if (operation === 'workReviewAccount') return account;
    if (operation === 'workReviewAutomation') return { enabled: false };
    return {
      ...saved,
      review: {
        ...saved.review!,
        version: input?.version ?? saved.review!.version,
        headlineEvidence: [session],
      },
    };
  });
  renderWorkReview(request as NativeRequest, false, true);

  expect(await screen.findByRole('heading', { name: 'Shipped the release tools.' })).toBeTruthy();
  expect(screen.getAllByRole('heading', { name: 'Work Review', exact: true })).toHaveLength(1);
  expect(
    screen.getByText(/PRs: All repos · Authored by you · Sessions: This machine/),
  ).toBeTruthy();
  const disclosure = screen.getByRole('button', { name: 'Fixture session', expanded: false });
  expect(screen.queryByText(session.notes[0]!)).toBeNull();
  fireEvent.click(disclosure);
  expect(screen.getByRole('button', { name: 'Fixture session', expanded: true })).toBeTruthy();
  expect(screen.getByText(session.notes[0]!)).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Manage accounts in Sources & repos' })).toBeTruthy();

  fireEvent.change(screen.getByRole('combobox', { name: 'Review version' }), {
    target: { value: '1' },
  });
  expect(await screen.findByText(/Version 1 · Saved/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Regenerate with ChatGPT' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Copy update' })).toBeTruthy();
});

it('chooses either provider in the anchored footer and shows inline consent in the scroll body', async () => {
  let current = idle;
  const followUp = Promise.withResolvers<WorkReviewState>();
  const readAfterGenerate = vi.fn(() => followUp.promise);
  const request = vi.fn(async (operation: string) => {
    if (operation === 'workReviewAccount') return account;
    if (operation === 'workReviewAutomation') return { enabled: false };
    if (operation === 'workReviewGenerate') {
      current = {
        ...idle,
        status: 'running',
        phase: 'preparing',
        coverage: ['Considered 4 merged PRs and 495 session-days.'],
      };
      return current;
    }
    if (operation === 'workReview' && current.status === 'running') return readAfterGenerate();
    return current;
  });
  const { navigate } = renderWorkReview(request as NativeRequest);
  fireEvent.click(await screen.findByRole('button', { name: /Choose a provider for Work Review/ }));
  const dialog = within(screen.getByRole('dialog', { name: 'Weekly work review' }));
  const body = dialog.getByTestId('review-scroll-body');
  const reportContent = within(body);
  expect(body.closest('[data-host-scrollable]')?.getAttribute('data-host-scrollable')).toBe(
    'false',
  );
  expect(reportContent.queryByRole('button', { name: 'Manage review' })).toBeNull();
  expect(reportContent.queryByRole('heading', { name: /Generate with/ })).toBeNull();
  fireEvent.click(await dialog.findByRole('button', { name: 'Generate with Claude' }));
  expect(reportContent.getByRole('heading', { name: /Generate with Claude for/ })).toBeTruthy();
  expect(reportContent.getByText(/to Anthropic using your Claude plan allowance/)).toBeTruthy();
  expect(
    reportContent.getByText(/single request can include previously derived session notes/),
  ).toBeTruthy();
  expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: false });
  expect(screen.getAllByRole('dialog')).toHaveLength(1);
  fireEvent.click(reportContent.getByRole('button', { name: 'Cancel' }));
  expect(request.mock.calls.some(([operation]) => operation === 'workReviewGenerate')).toBe(false);

  fireEvent.click(dialog.getByRole('button', { name: 'Generate with ChatGPT' }));
  fireEvent.click(reportContent.getByRole('button', { name: 'Generate with ChatGPT' }));
  await waitFor(() =>
    expect(request).toHaveBeenCalledWith('workReviewGenerate', {
      start: '2026-11-16',
      end: '2026-11-22',
      author: 'mine',
      provider: 'all',
      generationProvider: 'chatgpt',
      source: 'sources',
      consent: true,
    }),
  );
  try {
    await waitFor(() => expect(readAfterGenerate).toHaveBeenCalled());
    expect(await dialog.findByText('Preparing evidence…')).toBeTruthy();
    expect(reportContent.getByRole('heading', { name: 'Evidence coverage' })).toBeTruthy();
    expect(reportContent.getByText(/Considered 4 merged PRs and 495 session-days/)).toBeTruthy();
    expect(dialog.getByRole('button', { name: 'Generate with Claude' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(reportContent.queryByText('Preparing evidence…')).toBeNull();
  } finally {
    followUp.resolve({ ...current, phase: 'writing' });
  }
  expect(await dialog.findByText('Writing review…')).toBeTruthy();
  expect(navigate).not.toHaveBeenCalled();
});

it('keeps a saved review visible after a failed refresh and exposes clipboard fallback in the body', async () => {
  let fail = false;
  let current: WorkReviewState = {
    ...saved,
    status: 'running',
    phase: 'writing',
    message:
      'This review is taking longer than expected. You can keep using Agent HQ while it finishes.',
    coverage: ['Included 4 merged PRs and 12 session-days.'],
  };
  const request = vi.fn(async (operation: string) => {
    if (operation === 'workReviewAccount') return account;
    if (operation === 'workReviewAutomation') return { enabled: false };
    if (fail) throw new Error('Query failed');
    return current;
  });
  const { client } = renderWorkReview(request as NativeRequest);
  fireEvent.click(await screen.findByRole('button', { name: /Shipped the release tools/ }));
  const dialog = within(screen.getByRole('dialog'));
  const body = within(dialog.getByTestId('review-scroll-body'));
  expect(await dialog.findByText(/^Writing review…/)).toBeTruthy();
  expect(dialog.getByText(/This review is taking longer than expected/)).toBeTruthy();
  expect(body.getByText(/Included 4 merged PRs and 12 session-days/)).toBeTruthy();
  expect(body.getByRole('heading', { name: 'Shipped the release tools.' })).toBeTruthy();
  expect(await dialog.findByRole('button', { name: 'Regenerate with ChatGPT' })).toHaveProperty(
    'disabled',
    true,
  );

  fail = true;
  await act(() => client.invalidateQueries({ queryKey: ['agent-hq', 'test-mac', 'workReview'] }));
  expect(
    await body.findByText('Couldn’t refresh the work review. Showing the last saved update.'),
  ).toBeTruthy();
  expect(body.getByRole('heading', { name: 'Shipped the release tools.' })).toBeTruthy();
  expect(dialog.queryByRole('button', { name: 'Regenerate with ChatGPT' })).toBeNull();

  fireEvent.click(dialog.getByRole('button', { name: 'Copy update' }));
  expect(await body.findByText('Copied to clipboard.')).toBeTruthy();
  scrollTo.mockClear();
  copyText.mockRejectedValueOnce(new Error('Clipboard blocked'));
  fireEvent.click(dialog.getByRole('button', { name: 'Copy update' }));
  expect(await body.findByText(/Clipboard access is unavailable/)).toBeTruthy();
  expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: false });
  expect(body.getByText(/Work Review.*Nov 16.*Nov 22/s).getAttribute('data-selectable')).toBe(
    'true',
  );
  expect(body.queryByRole('button', { name: 'Copy update' })).toBeNull();

  fail = false;
  current = saved;
  fireEvent.click(body.getByRole('button', { name: 'Try again' }));
  await dialog.findByRole('button', { name: 'Regenerate with ChatGPT' });
  expect(body.queryByRole('button', { name: 'Try again' })).toBeNull();
  expect(body.getByRole('heading', { name: 'Shipped the release tools.' })).toBeTruthy();
});

it('keeps evidence coverage visible when no review could be saved', async () => {
  const message = 'There was work activity, but no usable evidence fit the review budget.';
  const empty: WorkReviewState = {
    ...idle,
    empty: true,
    message,
    coverage: ['Considered 495 session-days.', '483 session-days were outside the review budget.'],
  };
  const request = vi.fn(async (operation: string) => {
    if (operation === 'workReviewAccount') return account;
    if (operation === 'workReviewAutomation') return { enabled: false };
    return empty;
  });
  renderWorkReview(request as NativeRequest, false);

  expect(await screen.findByText(message)).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Evidence coverage' })).toBeTruthy();
  expect(screen.getByText(/483 session-days were outside the review budget/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Generate with ChatGPT' })).toBeNull();
});

it('shows the reconciled automatic setting when a saved write loses its response', async () => {
  let setting: WorkReviewAutomation = { enabled: false };
  const request = vi.fn(async (operation: string, input?: unknown) => {
    if (operation === 'workReviewAccount') return account;
    if (operation === 'workReviewSetAutomation') {
      setting = input as WorkReviewAutomation;
      if (setting.enabled)
        throw new NativeRequestError('unavailable', 'Lost automatic setting response.');
      return setting;
    }
    return operation === 'workReviewAutomation' ? setting : idle;
  });
  renderWorkReview(request as NativeRequest, false);
  fireEvent.click(await screen.findByRole('button', { name: 'Turn on with Claude' }));
  await screen.findByText('On · Claude');
  expect(request).toHaveBeenCalledWith('workReviewSetAutomation', {
    enabled: true,
    provider: 'claude',
    source: 'sources',
  });
  expect(screen.queryByText('Lost automatic setting response.')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Turn off automatic refresh' }));
  expect(await screen.findByText('Off')).toBeTruthy();
  expect(request).toHaveBeenCalledWith('workReviewSetAutomation', { enabled: false });
});
