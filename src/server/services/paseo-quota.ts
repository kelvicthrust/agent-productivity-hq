import { z } from 'zod';
import type { AccountReport } from '../../shared/contracts/accounts.ts';
import { ActivityProvider, type Provider } from '../../shared/contracts/common.ts';
import type { PaseoQuotaResponse, PaseoQuotaWindow } from '../../shared/contracts/paseo-quota.ts';

const WEEKLY_MINUTES = 10_080;
const CACHE_MS = 30_000;
/**
 * How long a direct check waits for its fresh Paseo read before deciding. Paseo ends a plugin call after 30 s and HQ's
 * launcher allows 29 s; a direct Codex check makes three sequential calls of up to 7 s and Claude's check up to 20 s.
 */
const CHECK_HOST_WAIT_MS = 2_000;

// Pick only the fields used here. One invalid provider or window should leave the others readable.
const HostReport = z.object({ fetchedAt: z.string().nullish(), providers: z.array(z.unknown()) });
const HostProvider = z.object({
  providerId: ActivityProvider,
  status: z.enum(['available', 'unavailable', 'error']),
  fetchedAt: z.string().nullish(),
  windows: z.array(z.unknown()),
});
const HostWindow = z.object({
  id: z.string(),
  label: z.string(),
  usedPct: z.number().nullish(),
  remainingPct: z.number().nullish(),
  resetsAt: z.string().nullish(),
  durationSeconds: z.number().nullish(),
  summary: z.boolean().nullish(),
});
const WEEKLY_SECONDS = WEEKLY_MINUTES * 60;
const DateTime = z.iso.datetime({ offset: true });

export interface PaseoQuotaService {
  read(): Promise<PaseoQuotaResponse>;
  /**
   * Only Codex has a direct check, through the Mac's Codex sign-in. Claude Code's fallback is the reading its status line reports
   * (no credential is read), and Antigravity's limits come from Paseo alone.
   */
  check(provider: 'codex'): Promise<PaseoQuotaResponse>;
  clear(): void;
  /** Drops this session's Codex check results, including a check still running. Called when ChatGPT is disconnected. */
  forgetCodex(): void;
}

interface PaseoQuotaDeps {
  listUsage: () => Promise<unknown>;
  checkCodex: () => Promise<AccountReport | null>;
  /** The last reading HQ saved for this provider, used when Paseo has no current one and nothing was checked here. */
  savedCodex?: () => AccountReport | null;
  savedClaude?: () => AccountReport | null;
  /** False once the owner disconnects ChatGPT: no Codex reading made or saved here is shown after that. */
  codexAllowed?: () => boolean;
  /** Test seam for CHECK_HOST_WAIT_MS. */
  checkHostWaitMs?: number;
  now?: () => number;
}

interface RankedWindow {
  rank: number;
  quota: PaseoQuotaWindow;
}

interface QuotaReading {
  general: PaseoQuotaWindow | null;
  scoped: PaseoQuotaWindow[];
  /** Antigravity only: each report's weekly windows with their headline rank, chosen among the current ones when answering. */
  reports?: RankedWindow[][];
}

/** The lowest-ranked window becomes the headline; the rest stay scoped in their reported order. */
function byRank(ranked: readonly RankedWindow[]): Pick<QuotaReading, 'general' | 'scoped'> {
  if (ranked.length === 0) return { general: null, scoped: [] };
  const best = Math.min(...ranked.map(({ rank }) => rank));
  const headline = ranked.find(({ rank }) => rank === best)!;
  return {
    general: headline.quota,
    scoped: ranked.filter((entry) => entry !== headline).map(({ quota }) => quota),
  };
}

function timestamp(value: string | null | undefined): string | null {
  if (!DateTime.safeParse(value).success || value == null) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}

const percentIsValid = (value: number | null | undefined): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;

function hostLimits(
  provider: z.infer<typeof HostProvider>,
  fetchedAt: string | null,
): QuotaReading {
  const reading: QuotaReading = { general: null, scoped: [] };
  // The daemon's compatibility response supplies the oldest report time once for the whole list.
  const refreshedAt = timestamp(provider.fetchedAt) ?? fetchedAt;
  const seen = new Set<string>();
  // Antigravity weekly buckets with their headline rank (lower is preferred); see the comment below.
  const ranked: RankedWindow[] = [];
  for (const item of provider.windows) {
    const parsed = HostWindow.safeParse(item);
    if (!parsed.success) continue;
    const { id, label, usedPct, remainingPct, resetsAt, durationSeconds, summary } = parsed.data;
    let general = false;
    let scoped = false;
    let rank = 0;
    if (provider.providerId === 'antigravity') {
      // Antigravity reports model-group buckets, and `summary` is only Paseo's per-window display hint. The headline is
      // the first weekly bucket by preference: a summary with a seven-day duration, a summary labelled weekly without a
      // duration, any seven-day bucket, then any bucket labelled weekly without a duration. Every other weekly bucket
      // stays as a scoped window. Non-weekly buckets are left out like the other providers' short windows.
      const knownWeek = durationSeconds === WEEKLY_SECONDS;
      const labelledWeek = durationSeconds == null && /\bweekly\b/i.test(label);
      scoped = knownWeek || labelledWeek;
      rank = (summary === true ? 0 : 2) + (knownWeek ? 0 : 1);
    } else {
      general = id === 'weekly' || (provider.providerId === 'claude' && id === 'seven_day');
      scoped =
        provider.providerId === 'claude'
          ? /^(?:weekly_(?:model|surface)_|seven_day_)\S+$/.test(id)
          : id === 'code_review:weekly' || /^limit:\S+:weekly$/.test(id);
    }
    if ((!general && !scoped) || seen.has(id)) continue;
    const usedPercent = percentIsValid(usedPct)
      ? usedPct
      : percentIsValid(remainingPct) && remainingPct <= 100
        ? 100 - remainingPct
        : null;
    if (usedPercent === null) continue;

    const quota = {
      id,
      label,
      usedPercent,
      resetsAt: timestamp(resetsAt),
      source: 'paseo' as const,
      refreshedAt,
      stale: refreshedAt === null,
    };
    seen.add(id);
    if (provider.providerId === 'antigravity') ranked.push({ rank, quota });
    else if (general) reading.general ??= quota;
    else reading.scoped.push(quota);
  }
  if (provider.providerId === 'antigravity') return { ...byRank(ranked), reports: [ranked] };
  return reading;
}

function directLimits(
  provider: Provider,
  report: AccountReport | null,
  source: 'direct' | 'saved' = 'direct',
): QuotaReading | undefined {
  if (
    report?.unit !== 'percent' ||
    report.account !== (provider === 'codex' ? 'chatgpt' : 'claude')
  ) {
    return undefined;
  }
  if (provider === 'claude' && report.provenance !== 'claude_statusline') return undefined;

  const reading: QuotaReading = { general: null, scoped: [] };
  const refreshedAt = timestamp(report.refreshedAt);
  for (const window of report.rateLimits ?? []) {
    if (window.windowMinutes !== WEEKLY_MINUTES || !percentIsValid(window.usedPercent)) continue;
    const quota = {
      id: window.limitId,
      label: window.label ?? 'Weekly',
      usedPercent: window.usedPercent,
      resetsAt: timestamp(window.resetsAt),
      source,
      refreshedAt,
      stale: report.stale === true || refreshedAt === null,
    };
    // The Codex port returns only the app's verified general weekly report. Claude's port also has model limits.
    if (provider === 'codex' || window.limitId === 'seven_day') reading.general ??= quota;
    else if (window.limitId.startsWith('seven_day_')) reading.scoped.push(quota);
  }
  return reading;
}

function withFreshness(window: PaseoQuotaWindow | null | undefined, now: number, failed = false) {
  if (!window) return null;
  const expiresAt =
    window.resetsAt === null
      ? window.refreshedAt === null
        ? 0
        : Date.parse(window.refreshedAt) + WEEKLY_MINUTES * 60_000
      : Date.parse(window.resetsAt);
  return { ...window, stale: window.stale || failed || expiresAt <= now };
}

/** Read the daemon's provider reports separately from the live roster. A direct check always starts with a daemon read. */
export function createPaseoQuotaService(deps: PaseoQuotaDeps): PaseoQuotaService {
  const now = deps.now ?? Date.now;
  const host = new Map<ActivityProvider, QuotaReading>();
  const direct = new Map<Provider, QuotaReading>();
  const failed = new Set<ActivityProvider>();
  const checking = new Map<'codex', Promise<PaseoQuotaResponse>>();
  let pending: Promise<void> | undefined;
  let readAt = -Infinity;
  let generation = 0;
  let codexGeneration = 0;

  async function refreshHost(current: number) {
    try {
      const report = HostReport.parse(await deps.listUsage());
      if (current !== generation) return;
      const fetchedAt = timestamp(report.fetchedAt);
      const time = now();
      const reports = report.providers.flatMap((value) => {
        const parsed = HostProvider.safeParse(value);
        return parsed.success ? [parsed.data] : [];
      });
      for (const provider of ActivityProvider.options) {
        const rows = reports.filter((report) => report.providerId === provider);
        const available = rows
          .filter((row) => row.status === 'available')
          .map((row) => hostLimits(row, fetchedAt));
        // Multiple host accounts can share a provider ID. Choose one report without combining their quota windows.
        // Antigravity keeps every report: which one still has a current window is decided when answering.
        const reading =
          provider === 'antigravity'
            ? available.length > 0
              ? {
                  general: null,
                  scoped: [],
                  reports: available.flatMap((value) => value.reports ?? []),
                }
              : undefined
            : (available.find((value) => withFreshness(value.general, time)?.stale === false) ??
              available.find((value) => value.general !== null) ??
              available.find((value) => value.scoped.length > 0));
        if (reading) {
          host.set(provider, reading);
          failed.delete(provider);
        } else if (rows.some((row) => row.status === 'error')) {
          failed.add(provider);
          // Antigravity has no fallback, so an explicit error from Paseo leaves no reading to show.
          if (provider === 'antigravity') host.delete(provider);
        } else {
          host.delete(provider);
          failed.delete(provider);
        }
      }
    } catch {
      if (current === generation) {
        for (const provider of ActivityProvider.options) failed.add(provider);
        // Antigravity has no fallback, so a failed Paseo read leaves no reading to show.
        host.delete('antigravity');
      }
    } finally {
      if (current === generation) readAt = now();
    }
  }

  function refresh(force: boolean): Promise<void> {
    if (pending) return pending;
    if (!force && now() - readAt < CACHE_MS) return Promise.resolve();
    const current = generation;
    pending = refreshHost(current).finally(() => {
      if (current === generation) pending = undefined;
    });
    return pending;
  }

  const codexAllowed = () => deps.codexAllowed?.() ?? true;
  const readingTime = (reading: QuotaReading | undefined) =>
    Date.parse(reading?.general?.refreshedAt ?? '') || -Infinity;

  /** The newer of a check made in this session and the reading HQ saved (its own Codex read or the last Claude plan check). */
  function localReading(provider: Provider): QuotaReading | undefined {
    if (provider === 'codex' && !codexAllowed()) {
      direct.delete('codex');
      return undefined;
    }
    const checked = direct.get(provider);
    const source = provider === 'codex' ? deps.savedCodex : deps.savedClaude;
    let saved: QuotaReading | undefined;
    try {
      saved = directLimits(provider, source?.() ?? null, 'saved');
    } catch {
      saved = undefined;
    }
    if (!checked) return saved;
    if (!saved) return checked;
    return readingTime(saved) > readingTime(checked) ? saved : checked;
  }

  /** Antigravity has no fallback, so a window whose period has ended is gone rather than shown as a stale percentage. */
  const current = (window: PaseoQuotaWindow | null | undefined, time: number) =>
    window && withFreshness({ ...window, stale: false }, time)?.stale === false ? window : null;

  function response(): PaseoQuotaResponse {
    const time = now();
    return {
      providers: ActivityProvider.options.map((provider) => {
        const stored = host.get(provider);
        const hostReading =
          provider === 'antigravity' && stored
            ? ((stored.reports ?? [])
                .map((ranked) =>
                  byRank(ranked.filter(({ quota }) => current(quota, time) !== null)),
                )
                .find((reading) => reading.general !== null) ?? { general: null, scoped: [] })
            : stored;
        const directReading = provider === 'antigravity' ? undefined : localReading(provider);
        const hostFailed = failed.has(provider);
        const hostGeneral = withFreshness(hostReading?.general, time, hostFailed);
        // Without a current Paseo reading, Codex and Claude Code fall back to HQ's own; only Codex can also be checked directly.
        const fallback =
          provider !== 'antigravity' &&
          (provider !== 'codex' || codexAllowed()) &&
          (!hostGeneral || hostGeneral.stale);
        const canCheck = fallback && provider === 'codex';
        const directGeneral = withFreshness(directReading?.general, time);
        const general = fallback ? (directGeneral ?? hostGeneral) : hostGeneral;
        const windows = (hostReading?.scoped ?? []).map((window) =>
          withFreshness(window, time, hostFailed)!,
        );
        if (fallback) {
          for (const window of directReading?.scoped ?? []) {
            windows.push(withFreshness(window, time)!);
          }
        }
        return {
          provider,
          label: general?.label ?? null,
          source: general?.source ?? null,
          usedPercent: general?.usedPercent ?? null,
          resetsAt: general?.resetsAt ?? null,
          refreshedAt: general?.refreshedAt ?? null,
          stale: general?.stale ?? false,
          canCheck,
          windows,
        };
      }),
    };
  }

  async function checkProvider(provider: 'codex', current: number): Promise<PaseoQuotaResponse> {
    // A Codex check started before a ChatGPT disconnect never reads or stores anything, even after a reconnect.
    const codexAtStart = codexGeneration;
    // A slow host read keeps running and updates the cache when it finishes; the check decides with what is known now.
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([
      refresh(true),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, deps.checkHostWaitMs ?? CHECK_HOST_WAIT_MS);
      }),
    ]);
    clearTimeout(timer);
    if (current !== generation) return response();
    const hostGeneral = withFreshness(host.get(provider)?.general, now(), failed.has(provider));
    if ((hostGeneral === null || hostGeneral.stale) && codexAllowed()) {
      if (codexAtStart !== codexGeneration) return response();
      const reading = directLimits(
        provider,
        await Promise.resolve()
          .then(deps.checkCodex)
          .catch(() => null),
      );
      if (current === generation && codexAtStart === codexGeneration) {
        if (reading) direct.set(provider, reading);
        else direct.delete(provider);
      }
    }
    return response();
  }

  return {
    async read() {
      await refresh(false);
      return response();
    },
    check(provider) {
      const existing = checking.get(provider);
      if (existing) return existing;
      const current = generation;
      const operation: Promise<PaseoQuotaResponse> = checkProvider(provider, current).finally(
        () => {
          if (checking.get(provider) === operation) checking.delete(provider);
        },
      );
      checking.set(provider, operation);
      return operation;
    },
    forgetCodex() {
      codexGeneration += 1;
      direct.delete('codex');
      // A check from the old connection finishes on its own but is no longer shared with new requests.
      checking.delete('codex');
    },
    clear() {
      generation += 1;
      host.clear();
      direct.clear();
      failed.clear();
      checking.clear();
      pending = undefined;
      readAt = -Infinity;
    },
  };
}
