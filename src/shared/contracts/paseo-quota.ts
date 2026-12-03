import { z } from 'zod';
import { ActivityProvider, Instant } from './common.ts';

// `saved` is a reading HQ stored earlier: its own ChatGPT account read or Claude Code's last status-line report.
const QuotaSource = z.enum(['paseo', 'direct', 'saved']);

const PaseoQuotaWindow = z.object({
  id: z.string(),
  label: z.string(),
  usedPercent: z.number(),
  resetsAt: Instant.nullable(),
  source: QuotaSource,
  refreshedAt: Instant.nullable(),
  stale: z.boolean(),
});
export type PaseoQuotaWindow = z.infer<typeof PaseoQuotaWindow>;

const PaseoProviderQuota = z.object({
  provider: ActivityProvider,
  // The general window's own label. Antigravity's headline is one model group's weekly bucket, so clients name it.
  label: z.string().nullable(),
  // These fields describe the general seven-day subscription window.
  source: QuotaSource.nullable(),
  usedPercent: z.number().nullable(),
  resetsAt: Instant.nullable(),
  refreshedAt: Instant.nullable(),
  stale: z.boolean(),
  canCheck: z.boolean(),
  // Additional weekly model, feature or surface windows retain their own labels and provenance.
  windows: z.array(PaseoQuotaWindow),
});
export type PaseoProviderQuota = z.infer<typeof PaseoProviderQuota>;

export const PaseoQuotaResponse = z.object({ providers: z.array(PaseoProviderQuota) });
export type PaseoQuotaResponse = z.infer<typeof PaseoQuotaResponse>;
