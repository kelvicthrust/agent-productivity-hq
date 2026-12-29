import type {
  WorkReviewAccount,
  WorkReviewProvider,
  WorkReviewState,
  WorkReviewVersion,
} from './report-contracts.ts';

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

export function reviewGenerationLabel(connection: ReviewConnection, hasReport: boolean) {
  const name = reviewProviderName(connection.provider);
  return hasReport ? `Regenerate with ${name}` : `Generate with ${name}`;
}

export const workReviewSections = [
  ['shipped', 'Shipped'],
  ['team', 'Team merges'],
  ['progress', 'Other progress'],
  ['open', 'Still open'],
] as const;

export function reviewHighlights(review: WorkReviewVersion) {
  const normalize = (text: string) =>
    text
      .trim()
      .toLowerCase()
      .replace(/[.!?]+$/, '');
  const seen = new Set([normalize(review.headline)]);
  return review.bullets
    .filter(({ text }) => {
      const key = normalize(text);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 2);
}

export function reviewProgressLabel(
  phase: WorkReviewState['phase'],
  fallback = 'Generating the work review…',
) {
  if (phase === 'preparing') return 'Preparing evidence…';
  if (phase === 'writing') return 'Writing review…';
  return fallback;
}

export function reviewEmptyMessage(hasReport: boolean, message?: string | null) {
  if (message) return message;
  return hasReport
    ? 'There’s no usable work evidence for an update. Showing your last saved review.'
    : 'There’s no work evidence for this period.';
}

export function reviewDataDisclosure({ provider, source }: ReviewSelection) {
  if (provider === 'claude') {
    return 'HQ sends selected session excerpts and pull request metadata to Anthropic using your Claude plan allowance. This single request can include previously derived session notes.';
  }
  if (source === 'legacy') {
    return 'HQ sends selected session excerpts and pull request metadata to OpenAI using your connected ChatGPT plan allowance.';
  }
  return 'HQ sends selected session excerpts and pull request metadata to OpenAI using the ChatGPT account signed into Codex at send time. This single request can include previously derived session notes. This uses that account’s plan allowance. Codex can also send your global Codex instructions and the path of an empty working folder.';
}
