import type { AccountReport } from '../../shared/contracts/accounts';
import type { AccountStatus } from '../../shared/contracts/sources';

type HealthState = NonNullable<AccountStatus['captureHealth']>['state'];

/** Problems the status-line capture can report, with what the owner can do. Anything else is covered by on/off/waiting/reading. */
const PROBLEMS: Partial<Record<HealthState, { text: string; guidance: string }>> = {
  replaced: {
    text: 'Status line changed',
    guidance: 'Claude Code’s status line no longer runs HQ. Turn plan limits off and on again.',
  },
  node_missing: {
    text: 'Needs repair',
    guidance: 'The Node.js HQ’s status line runs is gone. Turn plan limits off and on again.',
  },
  settings_unreadable: {
    text: 'Settings unreadable',
    guidance: 'HQ can’t read Claude Code’s settings file. Fix or restore it, then try again.',
  },
  profile_changed: {
    text: 'Profile changed',
    guidance:
      'Claude Code now uses a different settings profile. Turn plan limits off and on again.',
  },
  state_unreadable: {
    text: 'Needs attention',
    guidance: 'HQ couldn’t read its saved status-line record. Turn plan limits off to clean it up.',
  },
  idle: {
    text: 'No recent report',
    guidance: 'Claude Code hasn’t run for a week, so these figures may be out of date.',
  },
};

export function claudePlanPresentation(account: AccountStatus) {
  const problem = account.captureHealth ? PROBLEMS[account.captureHealth.state] : undefined;
  if (problem) return { kind: 'warn', ...problem } as const;
  if (account.via !== 'statusline') return { kind: 'none', text: 'Off', guidance: null } as const;
  if (account.planLimits?.report)
    return { kind: 'ok', text: 'Reading from Claude Code', guidance: null } as const;
  return {
    kind: 'checking',
    text: 'Waiting for Claude Code',
    guidance: 'Plan limits appear after Claude Code’s next reply.',
  } as const;
}

export const CLAUDE_PLAN_COPY = {
  missing: 'No Claude plan limits available.',
  off: 'Claude plan limits are off. Turn them on in Sources.',
  reported: (when: string) => `Reported by Claude Code ${when}`,
  staleReport: (when: string) => `Saved limits from ${when}. These figures may be out of date.`,
  hasReset: 'Window reset',
} as const;

type Limit = NonNullable<AccountReport['rateLimits']>[number];

export const limitHasReset = (limit: Limit, now: number): boolean =>
  limit.resetsAt != null && Date.parse(limit.resetsAt) <= now;

export const limitPercent = (limit: Limit): number =>
  Math.min(100, Math.max(0, Math.round(limit.usedPercent)));
