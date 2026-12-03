import { z } from 'zod';

// Building blocks shared by every contract. docs/tech/local-api.md is the reviewable copy; test/contract/openapi.test.ts
// fails when these and that document disagree.

/** `YYYY-MM-DD`, a calendar date in the report timezone. */
export const DateString = z.iso.date();
/** An ISO-8601 UTC instant. */
export const Instant = z.iso.datetime();
/** An API integer. */
export const Int = z.int();

export const Provider = z.enum(['codex', 'claude']);
export const ActivityProvider = z.enum(['codex', 'claude', 'antigravity']);
export const ProviderFilter = z.enum(['all', ...ActivityProvider.options]);
export const Granularity = z.enum(['day', 'week', 'month']);
export const AuthorFilter = z.enum(['mine', 'all']);

export const UsageCoverage = z.enum(['ok', 'partial', 'unavailable', 'stale', 'none', 'future']);
export const DeliveryCoverage = z.enum(['ok', 'syncing', 'none', 'future']);

export const AntigravityActivity = z.object({
  coverage: UsageCoverage,
  coveredFrom: DateString.nullable(),
  sessions: Int,
});

/**
 * What Antigravity's retained CLI records say about a scope. The recorded total is input + output. Cache reads are a separate
 * category no total includes, and thinking and cache writes are not recorded.
 */
export const AntigravityLedger = AntigravityActivity.extend({
  input: Int.optional(),
  output: Int.optional(),
  cacheRead: Int.optional(),
  /** input + output. Left out, with every category, where the counters are not verified for the scope. */
  total: Int.optional(),
});

/** A provider headline total. null when coverage is unavailable, none or future; 0 means covered with no activity. */
export const TokenCount = Int.nullable();

export const LinkClass = z.enum(['evidence', 'owner', 'suggested', 'unlinked']);

export const Scope = z.object({
  start: DateString,
  end: DateString,
  gran: Granularity,
  repos: z.array(z.string()),
  ignoredRepos: z.array(z.string()).optional(),
  provider: ProviderFilter,
  author: AuthorFilter,
  timezone: z.string(),
});

export type Provider = z.infer<typeof Provider>;
export type ActivityProvider = z.infer<typeof ActivityProvider>;
export type ProviderFilter = z.infer<typeof ProviderFilter>;
export type Granularity = z.infer<typeof Granularity>;
export type AuthorFilter = z.infer<typeof AuthorFilter>;
export type UsageCoverage = z.infer<typeof UsageCoverage>;
export type DeliveryCoverage = z.infer<typeof DeliveryCoverage>;
export type Scope = z.infer<typeof Scope>;
