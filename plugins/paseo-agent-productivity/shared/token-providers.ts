import type { ActivityProvider, Provider, ProviderFilter } from './report-contracts.ts';

/** The Codex and Claude Code providers a provider filter selects. Antigravity has its own switch below. */
export const providersInScope = (provider: ProviderFilter): Provider[] =>
  provider === 'all' ? ['codex', 'claude'] : provider === 'antigravity' ? [] : [provider];

/** The providers with a token figure in this scope: Codex and Claude Code as filtered, then Antigravity when the API reports it. */
export const tokenProvidersIn = (
  provider: ProviderFilter,
  hasAntigravity: boolean,
): ActivityProvider[] => [
  ...providersInScope(provider),
  ...(hasAntigravity ? (['antigravity'] as const) : []),
];
