import type { WorkReviewAccount, WorkReviewProvider } from './report-contracts.ts';

export type ReviewConnection = NonNullable<WorkReviewAccount['providers']>[number];
export type ReviewSelection = Pick<ReviewConnection, 'provider' | 'source'>;

export const waitingReviewConnection = { provider: 'chatgpt', source: 'sources' } as const;

export const reviewProviderName = (provider: WorkReviewProvider) =>
  provider === 'chatgpt' ? 'ChatGPT' : 'Claude';

export function availableReviewConnections(account: WorkReviewAccount | undefined) {
  const connections = account?.providers ?? [];
  return connections.filter(
    (connection) =>
      connection.status === 'connected' &&
      (connection.source === 'sources' ||
        !connections.some(
          (candidate) =>
            candidate.provider === connection.provider &&
            candidate.status === 'connected' &&
            candidate.source === 'sources',
        )),
  );
}

export function reviewAccountUnavailable(account: WorkReviewAccount | undefined) {
  return (
    account?.status === 'unavailable' ||
    Boolean(account?.providers?.some((connection) => connection.status === 'unavailable'))
  );
}

export function reviewStartLabel(connections: readonly ReviewConnection[], checking: boolean) {
  if (checking) return 'Checking Work Review accounts…';
  const first = connections[0];
  if (connections.length > 1) return 'Choose a provider for Work Review';
  if (first) return `Generate with ${reviewProviderName(first.provider)}`;
  return 'Set up Work Review';
}

export function reviewGenerationLabel(
  connection: ReviewConnection,
  hasReport: boolean,
  revision: boolean,
) {
  const name = reviewProviderName(connection.provider);
  if (!hasReport) return `Generate with ${name}`;
  return revision ? `Revise with ${name}` : `Update with ${name}`;
}

export function reviewEmptyMessage(hasReport: boolean) {
  return hasReport
    ? 'There’s no usable work evidence for an update. Showing your last saved review.'
    : 'There’s no work evidence for this period.';
}

export function reviewDataDisclosure({ provider, source }: ReviewSelection) {
  if (provider === 'claude') {
    return 'HQ sends selected session excerpts and pull request metadata to Anthropic using your Claude plan allowance.';
  }
  if (source === 'legacy') {
    return 'HQ sends selected session excerpts and pull request metadata to OpenAI using your connected ChatGPT plan allowance.';
  }
  return 'HQ sends selected session excerpts and pull request metadata to OpenAI using the ChatGPT account signed into Codex at send time. This uses that account’s plan allowance. Codex can also send your global Codex instructions and the path of an empty working folder.';
}
