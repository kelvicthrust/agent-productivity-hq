import type {
  AntigravityDiscovery,
  AccountReport,
  AccountStatus as ReportAccount,
  SourceStatus as ReportSource,
} from '../shared/report-contracts.ts';

// Fields of the dashboard's allowlisted REST responses that the published client renders.
export interface NativeBootstrap {
  setupComplete: boolean;
  version?: string;
  timezone: string;
  today: string;
  lookbackStart: string;
  githubLogin?: string | null;
  greetingName?: string | null;
  issues: Array<{ kind?: 'source' | 'account' | 'repo'; id?: string; label?: string }>;
}

export interface SourceStatus extends Omit<ReportSource, 'name'> {
  name?: string;
  records?: number;
}

export interface AccountStatus {
  id: 'github' | 'chatgpt' | 'claude';
  status:
    | 'existing'
    | 'connected'
    | 'notconnected'
    | 'needsapp'
    | 'reconnect'
    | 'unavailable'
    | 'connecting'
    | 'failed';
  statusText?: string;
  name?: string;
  login?: string | null;
  via?: 'gh' | 'app' | 'codex' | 'statusline' | 'claude_code' | null;
  planLimits?: ReportAccount['planLimits'];
}

export interface SourceReport {
  sources?: SourceStatus[];
  accounts?: AccountStatus[];
  chatgptCoverage?: Pick<AccountReport, 'unit' | 'bucketSpan' | 'stale'>;
  running?: number | null;
  antigravityDiscovery?: AntigravityDiscovery;
}

export interface ConnectResponse {
  loginId?: string | null;
  mode?: 'existing' | 'browser' | 'device';
  authUrl?: string | null;
  userCode?: string | null;
  verificationUri?: string | null;
}

export interface ConnectPollResponse {
  state?: 'pending' | 'connected' | 'failed' | 'expired' | 'cancelled';
  account?: AccountStatus;
  message?: string | null;
}

export interface RosterAgent {
  id: string;
  paseoAgentId?: string;
  provider: 'codex' | 'claude' | 'antigravity' | 'other';
  model?: string | undefined;
  thinking?: string | undefined;
  kind: 'root' | 'child';
  parentId: string | null;
  parentAway: boolean;
  title: string | null;
  repo: string | null;
  workspace: string | null;
  state: 'starting' | 'working' | 'waiting' | 'idle' | 'error' | 'finished';
  activity:
    | 'thinking'
    | 'responding'
    | 'reading'
    | 'editing'
    | 'command'
    | 'delegating'
    | 'planning'
    | 'tool'
    | 'none';
  since: string;
  lastActivityAt?: string;
  startedAt: string | null;
  waitReason: 'permission' | 'question' | 'plan_approval' | null;
  confidence: 'reported' | 'inferred';
  reviewPending?: boolean;
  backgroundWorkActive?: boolean;
  backgroundWork?: {
    subagents: number;
    shellJobs: number;
    monitors: number;
    reportedAt: string;
    stale: boolean;
  };
  backgroundSubagent?: boolean;
  confirmedEmpty?: boolean;
  seenBy: { paseo: boolean };
}

export interface NativeRoster {
  generatedAt?: string;
  agents: RosterAgent[];
  feeds: Array<{
    id: 'paseo' | 'claude' | 'codex' | 'antigravity';
    status:
      | 'unavailable'
      | 'setup_incomplete'
      | 'starting'
      | 'live'
      | 'notrunning'
      | 'needspassword'
      | 'notfound'
      | 'denied'
      | 'failed';
  }>;
  truncated: boolean;
  exactPrompts?: 'off' | 'on' | 'needs_repair' | 'unavailable';
}

export interface GithubRepoAccount {
  login: string;
  via: 'gh' | 'app';
}

export interface Repo {
  id: string;
  displayName: string;
  githubNodeId?: string | null;
  accessState: 'ok' | 'inaccessible' | 'unknown';
  accessError?: string | null;
  mergedPrsLast12Months?: number;
  backfillComplete?: boolean;
  lastSyncSuccessAt?: string | null;
  stoppedAt?: string | null;
}

export interface DiscoveredRepo {
  displayName: string;
  nodeId: string;
  visibility?: 'public' | 'private' | 'internal';
  trackingState?: 'untracked' | 'active' | 'stopped';
  trackedRepoId: string | null;
}

interface QuotaWindow {
  source: 'paseo' | 'direct' | 'saved';
  usedPercent: number;
  resetsAt: string | null;
  refreshedAt: string | null;
  stale: boolean;
}

export type NativeUsageProvider = 'codex' | 'claude' | 'antigravity';

export interface NativeQuota extends Omit<QuotaWindow, 'source' | 'usedPercent'> {
  provider: NativeUsageProvider;
  /** The headline window's label; Antigravity names the model group it covers. */
  label?: string | null;
  source: QuotaWindow['source'] | null;
  usedPercent: number | null;
  canCheck: boolean;
  windows: Array<QuotaWindow & { id: string; label: string }>;
}
