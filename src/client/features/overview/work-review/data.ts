import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import {
  WorkReviewAccount,
  WorkReviewAutomation,
  GenerateWorkReview,
  WorkReviewAutomationRequest,
  WorkReviewState,
} from '../../../../shared/contracts/work-review';
import { overviewQuery } from '../../../lib/analytics';
import { apiGet, apiSend, queryString } from '../../../lib/api';
import { useBootstrap } from '../../../lib/bootstrap';
import { weekEnd, weekStart, type Filters } from '../../../lib/filters';
import { queryKeys } from '../../../lib/queryClient';

const PATH = '/api/work-review';
const ACCOUNT_PATH = `${PATH}/account`;
const ACCOUNT_KEY = ['work-review-account'] as const;
const AUTOMATION_PATH = `${PATH}/automation`;
const AUTOMATION_KEY = ['work-review-automation'] as const;
// An open view can discover background updates without repeatedly collecting a week's evidence.
const AUTOMATION_READ_INTERVAL_MS = 5 * 60_000;
const AUTOMATION_SETTING_INTERVAL_MS = 60_000;

export const reviewScopeKey = (filters: Filters): string => queryString(overviewQuery(filters));

function reviewKey(filters: Filters, version?: number) {
  return queryKeys.analytics('work-review', { ...overviewQuery(filters), version });
}

export function useWorkReview(filters: Filters, version?: number) {
  const client = useQueryClient();
  const today = useBootstrap().data?.today;
  const automationScope =
    today !== undefined &&
    version === undefined &&
    filters.start === weekStart(today) &&
    filters.end === weekEnd(today) &&
    filters.author === 'mine' &&
    filters.provider === 'all' &&
    filters.repos.length === 0;
  const automation = useReviewAutomation(automationScope);
  const followAutomaticUpdates = automationScope && !automation.isError && automation.data?.enabled;
  return useQuery({
    queryKey: reviewKey(filters, version),
    queryFn: async ({ signal }) => {
      const state = await apiGet(PATH, WorkReviewState, {
        signal,
        query: { ...overviewQuery(filters), version },
      });
      if (state.status === 'failed')
        void client.invalidateQueries({ queryKey: ACCOUNT_KEY, exact: true });
      return state;
    },
    refetchInterval: ({ state }) => {
      if (state.data?.status === 'running') return 1_500;
      if (!followAutomaticUpdates || state.data?.locked !== false) return false;
      return state.data.status === 'idle' && !state.data.review
        ? 15_000
        : AUTOMATION_READ_INTERVAL_MS;
    },
  });
}

export function useGenerateWorkReview(filters: Filters) {
  const client = useQueryClient();
  const key = reviewKey(filters);
  return useMutation({
    mutationFn: (input: z.input<typeof GenerateWorkReview>) =>
      apiSend('POST', `${PATH}/generate`, WorkReviewState, GenerateWorkReview.parse(input), {
        query: overviewQuery(filters),
      }),
    onSuccess: async (state) => {
      await client.cancelQueries({ queryKey: key, exact: true });
      client.setQueryData(key, state);
    },
    // A lost response can still have started the review. Read the status without resending the POST.
    onError: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: key, exact: true }),
        client.invalidateQueries({ queryKey: ACCOUNT_KEY, exact: true }),
      ]);
    },
  });
}

export function useReviewAccount(enabled = true) {
  return useQuery({
    queryKey: ACCOUNT_KEY,
    enabled,
    queryFn: ({ signal }) => apiGet(ACCOUNT_PATH, WorkReviewAccount, { signal }),
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function useReviewAutomation(enabled = true) {
  return useQuery({
    queryKey: AUTOMATION_KEY,
    queryFn: ({ signal }) => apiGet(AUTOMATION_PATH, WorkReviewAutomation, { signal }),
    enabled,
    staleTime: 0,
    refetchInterval: AUTOMATION_SETTING_INTERVAL_MS,
  });
}

export function useChangeReviewAutomation() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: z.input<typeof WorkReviewAutomationRequest>) =>
      apiSend('POST', AUTOMATION_PATH, WorkReviewAutomation, input),
    onSuccess: async (setting) => {
      await client.cancelQueries({ queryKey: AUTOMATION_KEY, exact: true });
      client.setQueryData(AUTOMATION_KEY, setting);
    },
    // A lost response may still have changed the setting.
    onError: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ACCOUNT_KEY }),
        client.invalidateQueries({ queryKey: AUTOMATION_KEY }),
      ]),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: queryKeys.analytics('work-review') });
    },
  });
}

export function useDisconnectReviewAccount() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => apiSend('POST', `${ACCOUNT_PATH}/disconnect`, WorkReviewAccount, {}),
    onSettled: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: ACCOUNT_KEY }),
        client.invalidateQueries({ queryKey: AUTOMATION_KEY }),
      ]),
  });
}
