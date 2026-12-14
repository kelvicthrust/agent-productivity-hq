import type {
  PluginHandlerContext,
  PluginNotificationSendInput,
  PluginNotifications,
} from '@getpaseo/plugin/server';
import type { LavishDetectionOptions } from './lavish-handoff.ts';
import { collectWorkspaceHandoffs, type WorkspaceHandoffSnapshot } from './workspace-handoffs.ts';

type Paseo = PluginHandlerContext['paseo'];

export const HANDOFF_POLL_MS = 5_000;
export const HANDOFF_CACHE_TTL_MS = 2_000;
const MAX_TITLE_WORKSPACE_CHARS = 60;
const LAVISH_NOTIFICATION_BODY = 'A Lavish review is waiting for your feedback.';
const EXPLICIT_DEFAULT_BODY = 'Waiting for your review or input.';

interface ActiveWaitState {
  lavishKeys: Set<string>;
  explicit: boolean;
  signaledAtPoll?: number;
}

export interface ExplicitWaitNotice {
  workspaceId: string;
  agentId: string;
  summary?: string;
}

export interface HandoffWatcherOptions {
  notifications: PluginNotifications;
  pollIntervalMs?: number;
  cacheTtlMs?: number;
  lavishOptions?: LavishDetectionOptions;
  collect?: (paseo: Paseo, options?: LavishDetectionOptions) => Promise<WorkspaceHandoffSnapshot>;
  now?: () => number;
}

export interface HandoffWatcher {
  attach(paseo: Paseo): void;
  readHandoffs(
    paseo: Paseo,
  ): Promise<{ pending: string[]; suggestions: { workspaceId: string; stamp: string }[] }>;
  notifyExplicitWaiting(notice: ExplicitWaitNotice): Promise<void>;
  clearExplicit(workspaceId: string): void;
  dropWorkspace(workspaceId: string): void;
  workspaceName(workspaceId: string): string | null;
  stop(): void;
}

function stripControlChars(input: string): string {
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    out += code <= 0x1f || code === 0x7f ? ' ' : input[i]!;
  }
  return out;
}

function formatNotificationTitle(workspaceName: string | null): string {
  if (!workspaceName) return 'Action needed';
  const cleaned = stripControlChars(workspaceName).replace(/\s+/g, ' ').trim();
  if (!cleaned) return 'Action needed';
  const short =
    cleaned.length > MAX_TITLE_WORKSPACE_CHARS
      ? `${cleaned.slice(0, MAX_TITLE_WORKSPACE_CHARS - 1)}…`
      : cleaned;
  return `Action needed — ${short}`;
}

/**
 * Serialized background watcher + edge-triggered Paseo notification dispatcher.
 * - Seeds baseline on first successful poll so daemon/plugin restarts never replay stale alerts.
 * - Deduplicates across Option 1 (explicit tool) and Option 2 (Lavish listener) per workspace so
 *   both firing on the same review produces a single notification.
 * - Coalesces `handoffs.read` RPC calls onto the single in-flight snapshot.
 */
export function createHandoffWatcher(options: HandoffWatcherOptions): HandoffWatcher {
  const pollIntervalMs = options.pollIntervalMs ?? HANDOFF_POLL_MS;
  const cacheTtlMs = options.cacheTtlMs ?? HANDOFF_CACHE_TTL_MS;
  const collect = options.collect ?? collectWorkspaceHandoffs;
  const now = options.now ?? Date.now;

  let attachedPaseo: Paseo | null = null;
  let stopped = false;
  let initialized = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  let inFlight: Promise<WorkspaceHandoffSnapshot | null> | null = null;
  let activeAbort: AbortController | null = null;
  let cached: {
    at: number;
    pending: string[];
    suggestions: { workspaceId: string; stamp: string }[];
  } | null = null;
  let noticeSeq = 0;
  let pollSeq = 0;

  const activeWorkspaces = new Map<string, ActiveWaitState>();
  const explicitClearedAtPoll = new Map<string, number>();
  const workspaceNames = new Map<string, string>();

  async function sendSafely(input: PluginNotificationSendInput): Promise<void> {
    if (stopped) return;
    try {
      await options.notifications.send(input);
    } catch {
      // Notification delivery failures never break badge polling or lifecycle hooks.
    }
  }

  function scheduleNext(): void {
    if (stopped || !attachedPaseo || timer !== null) return;
    timer = setTimeout(() => {
      timer = null;
      if (stopped || !attachedPaseo) return;
      void runPoll(attachedPaseo).finally(() => {
        scheduleNext();
      });
    }, pollIntervalMs);
    timer.unref?.();
  }

  async function reconcileSnapshot(
    snapshot: WorkspaceHandoffSnapshot,
    pollStartedSeq: number,
  ): Promise<void> {
    workspaceNames.clear();
    for (const [id, name] of snapshot.workspaceNames) workspaceNames.set(id, name);

    const lavishByWorkspace = new Map(snapshot.lavish.map((match) => [match.workspaceId, match]));
    const freshExplicit = snapshot.explicit.filter(
      (entry) => (explicitClearedAtPoll.get(entry.workspaceId) ?? 0) < pollStartedSeq,
    );
    const explicitSet = new Set(freshExplicit.map((entry) => entry.workspaceId));

    if (!initialized) {
      initialized = true;
      for (const match of snapshot.lavish) {
        const current = activeWorkspaces.get(match.workspaceId) ?? {
          lavishKeys: new Set<string>(),
          explicit: false,
        };
        current.lavishKeys.add(match.key);
        activeWorkspaces.set(match.workspaceId, current);
      }
      for (const entry of freshExplicit) {
        const current = activeWorkspaces.get(entry.workspaceId) ?? {
          lavishKeys: new Set<string>(),
          explicit: false,
        };
        current.explicit = true;
        activeWorkspaces.set(entry.workspaceId, current);
      }
      return;
    }

    const notificationsToSend: PluginNotificationSendInput[] = [];

    // Reconcile Lavish listeners against active workspace wait state.
    for (const match of snapshot.lavish) {
      if (snapshot.nativeNeedsInput.has(match.workspaceId)) continue;
      const existing = activeWorkspaces.get(match.workspaceId);
      const isNewWorkspaceWait = !existing;
      const isNewLavishRound = Boolean(
        existing && !existing.explicit && !existing.lavishKeys.has(match.key),
      );
      const next: ActiveWaitState = existing ?? { lavishKeys: new Set<string>(), explicit: false };
      next.lavishKeys.add(match.key);
      if (explicitSet.has(match.workspaceId)) next.explicit = true;
      activeWorkspaces.set(match.workspaceId, next);

      if (isNewWorkspaceWait || isNewLavishRound) {
        notificationsToSend.push({
          title: formatNotificationTitle(
            match.workspaceName ?? workspaceNames.get(match.workspaceId) ?? null,
          ),
          body: LAVISH_NOTIFICATION_BODY,
          key: `handoff:${match.workspaceId}:lavish:${++noticeSeq}`,
          open: match.agentId
            ? { type: 'agent', agentId: match.agentId }
            : { type: 'workspace', workspaceId: match.workspaceId },
        });
      }
    }

    // Track explicit metadata flags set externally (e.g., via Paseo update_workspace).
    for (const entry of freshExplicit) {
      if (snapshot.nativeNeedsInput.has(entry.workspaceId)) continue;
      const existing = activeWorkspaces.get(entry.workspaceId);
      if (!existing) {
        activeWorkspaces.set(entry.workspaceId, { lavishKeys: new Set<string>(), explicit: true });
        notificationsToSend.push({
          title: formatNotificationTitle(
            entry.workspaceName ?? workspaceNames.get(entry.workspaceId) ?? null,
          ),
          body: EXPLICIT_DEFAULT_BODY,
          key: `handoff:${entry.workspaceId}:explicit:${++noticeSeq}`,
          open: { type: 'workspace', workspaceId: entry.workspaceId },
        });
      } else {
        existing.explicit = true;
      }
    }

    // Drop cleared or archived workspaces so future review rounds notify cleanly.
    for (const [workspaceId, state] of [...activeWorkspaces.entries()]) {
      // A tool signal can land after this poll captured the workspace listing.
      if (state.signaledAtPoll === pollStartedSeq) continue;
      if (snapshot.nativeNeedsInput.has(workspaceId)) {
        activeWorkspaces.delete(workspaceId);
        continue;
      }
      const liveLavish = lavishByWorkspace.get(workspaceId);
      const liveExplicit = explicitSet.has(workspaceId);
      if (!liveLavish && !liveExplicit) {
        activeWorkspaces.delete(workspaceId);
        continue;
      }
      if (!liveLavish) {
        state.lavishKeys.clear();
      } else {
        state.lavishKeys = new Set([liveLavish.key]);
      }
      state.explicit = liveExplicit;
    }

    for (const notification of notificationsToSend) {
      await sendSafely(notification);
    }
  }

  async function runPoll(paseo: Paseo): Promise<WorkspaceHandoffSnapshot | null> {
    if (stopped) return null;
    if (inFlight) return inFlight;

    const pollStartedSeq = ++pollSeq;
    const controller = new AbortController();
    activeAbort = controller;
    const task = (async (): Promise<WorkspaceHandoffSnapshot | null> => {
      try {
        const snapshot = await collect(paseo, {
          ...options.lavishOptions,
          signal: controller.signal,
        });
        if (stopped || controller.signal.aborted) return null;
        cached = {
          at: now(),
          pending: snapshot.pending,
          suggestions: snapshot.suggestions,
        };
        await reconcileSnapshot(snapshot, pollStartedSeq);
        return snapshot;
      } catch {
        return null;
      }
    })();

    inFlight = task;
    try {
      return await task;
    } finally {
      if (activeAbort === controller) activeAbort = null;
      if (inFlight === task) inFlight = null;
    }
  }

  return {
    attach(paseo: Paseo): void {
      if (stopped) return;
      const firstAttach = attachedPaseo === null;
      attachedPaseo = paseo;
      if (firstAttach) {
        void runPoll(paseo).finally(() => {
          scheduleNext();
        });
      } else {
        scheduleNext();
      }
    },

    async readHandoffs(paseo: Paseo) {
      this.attach(paseo);
      if (cached && now() - cached.at < cacheTtlMs) {
        return { pending: cached.pending, suggestions: cached.suggestions };
      }
      const snapshot = await runPoll(paseo);
      if (snapshot) {
        return { pending: snapshot.pending, suggestions: snapshot.suggestions };
      }
      return { pending: [], suggestions: [] };
    },

    async notifyExplicitWaiting(notice: ExplicitWaitNotice): Promise<void> {
      if (stopped) return;
      const existing = activeWorkspaces.get(notice.workspaceId);
      const shouldNotify = !existing || !existing.explicit;
      const next: ActiveWaitState = existing ?? { lavishKeys: new Set<string>(), explicit: false };
      const hadLavishAlready = Boolean(existing && existing.lavishKeys.size > 0);
      next.explicit = true;
      next.signaledAtPoll = pollSeq;
      activeWorkspaces.set(notice.workspaceId, next);

      // Avoid double-notifying if Lavish already notified for this active wait.
      if (!shouldNotify || hadLavishAlready) return;

      const seq = ++noticeSeq;
      await sendSafely({
        title: formatNotificationTitle(workspaceNames.get(notice.workspaceId) ?? null),
        body: notice.summary || EXPLICIT_DEFAULT_BODY,
        key: `handoff:${notice.workspaceId}:explicit:${notice.agentId}:${seq}`,
        open: { type: 'agent', agentId: notice.agentId },
      });
    },

    clearExplicit(workspaceId: string): void {
      explicitClearedAtPoll.set(workspaceId, pollSeq);
      const existing = activeWorkspaces.get(workspaceId);
      if (!existing) return;
      existing.explicit = false;
      delete existing.signaledAtPoll;
      if (existing.lavishKeys.size === 0) {
        activeWorkspaces.delete(workspaceId);
      }
    },

    dropWorkspace(workspaceId: string): void {
      explicitClearedAtPoll.set(workspaceId, pollSeq);
      activeWorkspaces.delete(workspaceId);
      workspaceNames.delete(workspaceId);
    },

    workspaceName(workspaceId: string): string | null {
      return workspaceNames.get(workspaceId) ?? null;
    },

    stop(): void {
      stopped = true;
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      activeAbort?.abort();
      activeAbort = null;
      attachedPaseo = null;
      cached = null;
      activeWorkspaces.clear();
      explicitClearedAtPoll.clear();
      workspaceNames.clear();
    },
  };
}
