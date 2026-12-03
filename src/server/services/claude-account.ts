import type { AccountReport, CaptureRequest } from '../../shared/contracts/accounts.ts';
import type { AccountStatus } from '../../shared/contracts/sources.ts';
import { limitsOf } from '../collectors/claudeAccount/collector.ts';
import type { Db } from '../db/open.ts';
import { readAccountSnapshot, replaceRateLimits } from '../db/queries/accounts.ts';
import type {
  CaptureHealth,
  CapturePreview,
  ClaudeCapture,
} from '../integrations/claudeCapture/index.ts';
import { windowLabel } from './accounts.ts';

// Claude plan limits (data-and-sources › Claude account report). Claude Code passes its 5-hour and 7-day plan windows to its status
// line; with the owner's switch on, HQ's status-line hook keeps a private snapshot of them. Nothing here reads a credential or makes a
// network call. In a Paseo session, Paseo's own report comes first (services/paseo-quota.ts) and this reading is its fallback.

const CLAUDE_NAME = 'Claude';
const iso = (ms: number): string => new Date(ms).toISOString();
const isoOrNull = (ms: number | null): string | null => (ms === null ? null : iso(ms));

function buildClaudeReport(db: Db, now: number): AccountReport | null {
  const { rateLimits, fetchedAt } = readAccountSnapshot(db, 'claude');
  if (rateLimits.length === 0 || fetchedAt === null) return null;
  const allWindowsReset = rateLimits.every(
    (window) => (window.resetsAt ?? fetchedAt + (window.windowMinutes ?? Infinity) * 60_000) <= now,
  );
  return {
    account: 'claude',
    unit: 'percent',
    scopeLabel: 'Claude subscription plan limits',
    provenance: 'claude_statusline',
    refreshedAt: iso(fetchedAt),
    stale: allWindowsReset,
    rateLimits: rateLimits.map((limit) => ({
      limitId: limit.limitId,
      label: windowLabel(limit.windowMinutes),
      usedPercent: limit.usedPercent,
      windowMinutes: limit.windowMinutes,
      resetsAt: limit.resetsAt === null ? null : iso(limit.resetsAt),
    })),
  };
}

/** Passive reads use only the saved report. `enabled` is whether the status-line switch is on and working. */
export function claudePlanStatus(db: Db, now: number, enabled = false): AccountStatus {
  const report = buildClaudeReport(db, now);
  const [status, statusText] = enabled
    ? report === null
      ? (['connected', 'Waiting for Claude Code to report plan limits'] as const)
      : (['connected', 'Reading plan limits from Claude Code’s status line'] as const)
    : (['notconnected', 'Plan limits are off'] as const);
  return {
    id: 'claude',
    name: CLAUDE_NAME,
    status,
    statusText,
    via: enabled ? 'statusline' : null,
    planLimits: {
      state: report === null ? 'unchecked' : 'ok',
      lastCheckedAt: report?.refreshedAt ?? null,
      report,
    },
  };
}

export interface ClaudeAccounts {
  status(): Promise<AccountStatus>;
  planStatus(): AccountStatus;
  preview(action: 'install' | 'remove'): Promise<CapturePreview>;
  change(request: CaptureRequest): Promise<{ account: AccountStatus }>;
}

export interface ClaudeAccountsDeps {
  capture: ClaudeCapture;
  db: Db;
  now?: () => number;
}

function healthOf(health: CaptureHealth): NonNullable<AccountStatus['captureHealth']> {
  return {
    phase: health.phase,
    state: health.state,
    recorded: health.recorded,
    lastInvokedAt: isoOrNull(health.lastInvokedAt),
    capturedAt: isoOrNull(health.capturedAt),
    settingsPath: health.settingsPath,
    projectOverrides: health.projectOverrides,
    backupPath: health.backupPath,
  };
}

export function createClaudeAccounts(deps: ClaudeAccountsDeps): ClaudeAccounts {
  const { capture, db } = deps;
  const now = deps.now ?? Date.now;
  let importedStamp: string | null = null;

  /** Brings the saved windows up to the snapshot the hook last wrote. Cheap when nothing changed: one file stat. */
  function sync(): boolean {
    let enabled = false;
    try {
      enabled = capture.canCollect();
      if (!enabled) return false;
      const stamp = capture.snapshotStamp();
      if (stamp === null || stamp === importedStamp) return true;
      const read = capture.snapshot();
      if (read.kind !== 'ok') return true;
      const { snapshot } = read;
      const at = snapshot.captured_at ?? snapshot.invoked_at;
      if (at !== null) replaceRateLimits(db, 'claude', limitsOf(snapshot), at * 1000);
      importedStamp = stamp;
    } catch {
      // An unreadable snapshot keeps the last saved windows; the health below says what is wrong.
    }
    return enabled;
  }

  const planStatus = (): AccountStatus => claudePlanStatus(db, now(), sync());
  async function status(): Promise<AccountStatus> {
    const account = planStatus();
    const health = await capture.health().catch(() => null);
    return {
      ...account,
      captureEnabled: account.via === 'statusline',
      captureHealth: health === null ? null : healthOf(health),
    };
  }

  return {
    planStatus,
    status,
    preview: (action) => capture.preview(action),
    async change(request) {
      if (request.action === 'turn_on') await capture.turnOn(request.confirm);
      else await capture.turnOff();
      importedStamp = null;
      return { account: await status() };
    },
  };
}
