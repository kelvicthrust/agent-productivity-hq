import { z } from 'zod';
import type { Scope } from '../../../shared/contracts/common.ts';
import { ApiError } from '../../../shared/contracts/errors.ts';
import {
  WorkReviewConnectionSource,
  WorkReviewProvider,
  type WorkReviewAccount,
  type WorkReviewBullet,
  type WorkReviewEvidence,
  type WorkReviewState,
  type WorkReviewVersion,
} from '../../../shared/contracts/work-review.ts';
import { todayIn, utcBounds } from '../../../shared/domain/periods.ts';
import type { RawFilters } from '../../../shared/domain/scope.ts';
import type { DiscoveryInput } from '../../collectors/discovery.ts';
import type { Db } from '../../db/open.ts';
import { getMeta, setMeta } from '../../db/queries/meta.ts';
import { readSetupState } from '../../db/queries/setup.ts';
import {
  readVersion,
  readWorkNotes,
  reviewVersions,
  saveVersion,
  saveWorkNotes,
} from '../../db/queries/work-review.ts';
import { resolveUsageScope } from '../usage.ts';
import { collectWorkReviewEvidence, readWorkReviewTurns } from './evidence.ts';
import type { WorkReviewWorker } from './worker.ts';

const WORKER_ERRORS: Record<string, string> = {
  sign_in_required:
    'Check your provider connection in Sources & repos before trying Work Review again.',
  model_unavailable: 'The model is unavailable for this Work Review connection.',
  usage_limit: 'Your ChatGPT plan or this app has reached its usage limit. Check Manage usage.',
  not_eligible: 'This account or workspace does not allow plan use for Work Review.',
  unsupported: 'This connection cannot complete restricted Work Review requests.',
  timeout: 'The request to OpenAI timed out. You can retry this update.',
  unavailable: 'OpenAI could not complete the request. Check your connection and try again.',
};
const AUTOMATION_ENABLED = 'work_review_automatic_refresh';
const WAITING_FOR_CONNECTION = 'waiting_for_connection';
const LAST_AUTOMATIC_ATTEMPT = 'work_review_last_automatic_attempt';
const AUTOMATIC_INTERVAL_MS = 6 * 60 * 60_000;
const AutomationConsent = z.object({
  provider: WorkReviewProvider,
  source: WorkReviewConnectionSource,
  connectionId: z.string().nullable(),
});
type AutomationConsent = z.infer<typeof AutomationConsent>;
type AccountStatus = Pick<WorkReviewAccount, 'status' | 'account' | 'message'>;

export interface WorkReviewProviderPort {
  provider: WorkReviewProvider;
  source: WorkReviewConnectionSource;
  read(): Promise<{ account: AccountStatus; connectionId: string | null }>;
  worker(connectionId: string): WorkReviewWorker;
  invalidate?(): void;
}

type Evidence = ReturnType<typeof collectWorkReviewEvidence>;
interface Item {
  kind: WorkReviewBullet['kind'];
  text: string;
  group: string;
  evidence: WorkReviewEvidence[];
}
interface ReviewRun {
  signal: AbortSignal;
  check(at?: number): void;
}
interface Options {
  db: Db;
  timezone: string;
  now: () => number;
  local?: DiscoveryInput | undefined;
  worker?: WorkReviewWorker | undefined;
  accountStatus?: (() => WorkReviewAccount['status']) | undefined;
  onAutomationEnabled?: () => void;
  providers?: readonly WorkReviewProviderPort[];
}

function citations(items: Item[]): WorkReviewEvidence[] {
  const result = new Map<string, WorkReviewEvidence>();
  for (const item of items) {
    for (const ref of item.evidence) {
      const key = JSON.stringify([ref.kind, ref.id, ref.date]);
      const earlier = result.get(key);
      result.set(
        key,
        earlier?.notes && ref.notes
          ? { ...ref, notes: [...new Set([...earlier.notes, ...ref.notes])] }
          : ref,
      );
    }
  }
  return [...result.values()];
}

async function summarizeBatch(
  worker: WorkReviewWorker,
  scope: Scope,
  batch: Item[],
  run: ReviewRun,
) {
  run.check();
  const entries = batch.map((item, index) => ({
    id: String(index),
    kind: item.kind,
    text: item.text,
    group: item.group,
  }));
  const summary = await worker.summarize(
    { startDate: scope.start, endDate: scope.end, items: entries },
    run.signal,
  );
  const resolve = (ids: string[], kind?: Item['kind']) => {
    if (!ids.length) throw new Error('Missing citation');
    return ids.map((id) => {
      const index = Number(id);
      const item = batch[index];
      if (!item || String(index) !== id || (kind && item.kind !== kind))
        throw new Error('Invalid citation');
      return item;
    });
  };
  const headlineEvidence = citations(resolve(summary.ids));
  const bullets = summary.bullets.map((bullet) => {
    const sources = resolve(bullet.ids, bullet.kind);
    return {
      kind: bullet.kind,
      text: bullet.text,
      group: sources[0]!.group,
      evidence: citations(sources),
    };
  });
  return { headline: summary.headline, headlineEvidence, bullets };
}

async function compose(worker: WorkReviewWorker, scope: Scope, items: Item[], run: ReviewRun) {
  let compacted = items;
  // Resolve roll-up citations back to the original items at each level.
  while (compacted.length > 80) {
    const next: Item[] = [];
    for (const kind of ['shipped', 'team', 'progress', 'open'] as const) {
      const section = compacted.filter((item) => item.kind === kind);
      for (let offset = 0; offset < section.length; offset += 80) {
        const batch = section.slice(offset, offset + 80);
        const result = await summarizeBatch(worker, scope, batch, run);
        if (result.bullets.length) next.push(...result.bullets);
        else
          next.push({
            kind,
            text: result.headline,
            group: batch[0]!.group,
            evidence: result.headlineEvidence,
          });
      }
    }
    compacted = next;
  }
  const result = await summarizeBatch(worker, scope, compacted, run);
  const bullets: WorkReviewBullet[] = result.bullets.map(({ kind, text, evidence }) => ({
    kind,
    text,
    evidence,
  }));
  return { headline: result.headline, headlineEvidence: result.headlineEvidence, bullets };
}

export function createWorkReviewService({
  db,
  timezone,
  now,
  local,
  worker,
  accountStatus,
  onAutomationEnabled,
  providers,
}: Options) {
  let active: {
    key: string;
    automatic: boolean;
    source: WorkReviewConnectionSource;
    controller: AbortController;
    done: Promise<void>;
  } | null = null;
  let failure: { key: string; message: string } | null = null;
  let empty: { key: string; fingerprint: string } | null = null;
  let closed = false;
  let accountChanges = 0;
  let consentRevision = 0;
  let accountRevision = 0;

  function providerPort(provider: WorkReviewProvider, source: WorkReviewConnectionSource) {
    return providers?.find((port) => port.provider === provider && port.source === source);
  }

  async function getAccount(): Promise<WorkReviewAccount | undefined> {
    if (!providers) return;
    const results = await Promise.all(
      providers.map(async (port) => ({
        ...(await port.read()).account,
        provider: port.provider,
        source: port.source,
      })),
    );
    const supported = ['chatgpt', 'claude'] as const;
    const preferred = supported.flatMap((provider) => {
      const entries = results.filter((entry) => entry.provider === provider);
      const entry = entries.find(({ status }) => status === 'connected') ?? entries[0];
      return entry ? [entry] : [];
    });
    const primary = preferred.find(({ status }) => status === 'connected') ?? preferred[0];
    return {
      status: primary?.status ?? 'unavailable',
      message: primary?.message ?? null,
      account: primary?.account ?? null,
      providers: preferred,
    };
  }

  function selection(raw: RawFilters, nowMs = now()) {
    const scope = resolveUsageScope(db, raw, { nowMs, timezone });
    if (scope.ignoredRepos?.length)
      throw new ApiError('invalid_input', 'Select a known repository for this review.');
    const key = JSON.stringify([
      scope.start,
      scope.end,
      timezone,
      [...scope.repos].sort(),
      scope.provider,
      scope.author,
      getMeta(db, 'github_login')?.toLowerCase() ?? null,
    ]);
    return { scope, key };
  }

  function state(scope: Scope, key: string, version?: number, inputs?: Evidence): WorkReviewState {
    const versions = reviewVersions(db, key);
    const chosen = version ?? versions[0];
    const saved = chosen === undefined ? null : readVersion(db, key, chosen);
    if (version !== undefined && !saved)
      throw new ApiError('not_found', 'This review version is unavailable.');
    const running = active?.key === key;
    const message = failure?.key === key ? failure.message : null;
    const fingerprint =
      saved || empty?.key === key
        ? (inputs ?? collectWorkReviewEvidence(db, scope, now())).fingerprint
        : undefined;
    return {
      status: running ? 'running' : message ? 'failed' : 'idle',
      message,
      review: saved?.review ?? null,
      versions,
      changed: saved !== null && saved.hash !== fingerprint,
      ...(version === undefined &&
      !running &&
      empty?.key === key &&
      empty.fingerprint === fingerprint
        ? { empty: true }
        : {}),
      locked: scope.end < todayIn(now(), timezone),
    };
  }

  async function generateVersion(
    worker: WorkReviewWorker,
    scope: Scope,
    key: string,
    inputs: Evidence,
    version: number,
    run: ReviewRun,
  ) {
    run.check();
    const items: Item[] = [];
    const prs = new Map<string, WorkReviewEvidence>();
    for (const pr of inputs.prs) {
      const ref: WorkReviewEvidence = {
        kind: 'pr',
        id: pr.id,
        label: `${pr.repo}#${pr.number} · ${pr.title}`,
        repo: pr.repo,
        date: pr.date,
      };
      prs.set(pr.id, ref);
      items.push({
        kind: pr.mine ? 'shipped' : 'team',
        text: pr.title,
        group: `pr:${pr.id}`,
        evidence: [ref],
      });
    }
    let partialDays = 0;
    for (const unit of inputs.sessionDays) {
      run.check();
      let saved = readWorkNotes(db, unit.cacheKey, unit.fingerprint, unit.sourceHash);
      if (!saved) {
        const result = local
          ? await readWorkReviewTurns(unit, local, run.signal)
          : { turns: [], partial: true };
        run.check();
        const notes =
          unit.title || result.turns.length
            ? await worker.extract(
                {
                  date: unit.date,
                  title: result.turns.length ? null : unit.title,
                  turns: result.turns,
                },
                run.signal,
              )
            : [];
        run.check();
        saved = { notes, partial: result.partial || !result.turns.length };
        saveWorkNotes(
          db,
          unit.cacheKey,
          unit.fingerprint,
          unit.sourceHash,
          utcBounds(unit.date, timezone).start,
          notes,
          saved.partial,
        );
      }
      if (saved.partial) partialDays++;
      const session: WorkReviewEvidence = {
        kind: 'session',
        id: String(unit.sessionId),
        label: unit.title ?? `${unit.provider === 'codex' ? 'Codex' : 'Claude Code'} session`,
        date: unit.date,
        repo: unit.repo,
      };
      const linked = unit.linkedPrIds.flatMap((id) => prs.get(id) ?? []);
      for (const note of saved.notes)
        items.push({
          kind: note.kind,
          text: note.text,
          group: unit.group,
          evidence: [{ ...session, notes: [note.text] }, ...linked],
        });
    }
    if (items.length === 0) {
      run.check();
      empty = { key, fingerprint: inputs.fingerprint };
      return;
    }
    const result = await compose(worker, scope, items, run);
    const completedAt = now();
    run.check(completedAt);
    const coverage = [...inputs.coverage];
    if (partialDays)
      coverage.push(
        `Excerpts were missing or incomplete for ${partialDays} session-day${partialDays === 1 ? '' : 's'}. The update uses the available evidence.`,
      );
    const review: WorkReviewVersion = {
      ...result,
      version,
      createdAt: new Date(completedAt).toISOString(),
      coverage,
    };
    saveVersion(db, key, utcBounds(scope.start, timezone).start, inputs.fingerprint, review);
  }

  function read(raw: RawFilters, version?: number) {
    const { key, scope } = selection(raw);
    return state(scope, key, version);
  }

  function start(
    selectedWorker: WorkReviewWorker,
    source: WorkReviewConnectionSource,
    scope: Scope,
    key: string,
    evidence: Evidence,
    version: number,
    automatic: boolean,
  ) {
    const controller = new AbortController();
    const deadline = automatic ? utcBounds(scope.end, timezone).end : null;
    const timer =
      deadline === null
        ? undefined
        : setTimeout(() => controller.abort(), deadline - now()).unref();
    const run: ReviewRun = {
      signal: controller.signal,
      check(at) {
        if (deadline !== null && (at ?? now()) >= deadline) controller.abort();
        controller.signal.throwIfAborted();
      },
    };
    failure = null;
    if (empty?.key === key) empty = null;
    const done = Promise.resolve()
      .then(() => generateVersion(selectedWorker, scope, key, evidence, version, run))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const code = error && typeof error === 'object' && 'code' in error ? error.code : null;
        const message =
          typeof code === 'string' && Object.hasOwn(WORKER_ERRORS, code)
            ? WORKER_ERRORS[code]!
            : 'The review could not be completed. Try again to reuse the notes already prepared.';

        failure = { key, message };
      })
      .finally(() => {
        clearTimeout(timer);
        active = null;
      });
    active = { key, automatic, source, controller, done };
    return done;
  }

  function generate(
    raw: RawFilters,
    revision: boolean,
    regenerateVersion?: number,
    selectedWorker = accountStatus && accountStatus() !== 'connected' ? undefined : worker,
    source: WorkReviewConnectionSource = 'legacy',
  ) {
    const { scope, key } = selection(raw);
    if (closed || !readSetupState(db).complete)
      throw new ApiError('invalid_input', 'Finish setup before generating a work review.');
    if (regenerateVersion === undefined && active?.key === key) return state(scope, key);
    const evidence = collectWorkReviewEvidence(db, scope, now());
    const current = state(scope, key, undefined, evidence);
    if (regenerateVersion !== undefined) {
      if (!current.versions.includes(regenerateVersion))
        throw new ApiError('invalid_input', 'Select an existing review version to regenerate.');
      // A newer version satisfies a retry without another model run.
      if (current.versions[0] !== regenerateVersion) return current;
    } else if (current.review && !current.changed) {
      return current;
    }
    if (current.review && current.locked && !revision)
      throw new ApiError('invalid_input', 'Create a revision to update this saved review.');
    if (active?.key === key) return current;
    if (active)
      throw new ApiError(
        'refresh_running',
        'Another work review is being generated. Try again when it finishes.',
      );
    if (accountChanges > 0)
      throw new ApiError(
        'refresh_running',
        'Wait for the Work Review connection to finish changing.',
      );
    if (!selectedWorker)
      throw new ApiError(
        'upstream_unavailable',
        'Connect an eligible provider in Sources & repos before generating a Work Review.',
      );
    if (evidence.prs.length === 0 && evidence.sessionDays.length === 0) {
      failure = null;
      empty = { key, fingerprint: evidence.fingerprint };
      return state(scope, key, undefined, evidence);
    }
    void start(selectedWorker, source, scope, key, evidence, (current.versions[0] ?? 0) + 1, false);
    return { ...current, status: 'running' as const, message: null };
  }

  async function requestGeneration(
    raw: RawFilters,
    revision: boolean,
    provider: WorkReviewProvider = 'chatgpt',
    source: WorkReviewConnectionSource = 'legacy',
    regenerateVersion?: number,
  ) {
    if (!providers) return generate(raw, revision, regenerateVersion);
    const port = providerPort(provider, source);
    const at = accountRevision;
    const connectionId = (await port?.read())?.connectionId;
    if (at !== accountRevision)
      throw new ApiError('refresh_running', 'The Work Review connection changed. Try again.');
    return generate(
      raw,
      revision,
      regenerateVersion,
      port && connectionId ? port.worker(connectionId) : undefined,
      source,
    );
  }

  function readConsent(): AutomationConsent | null {
    const raw = getMeta(db, AUTOMATION_ENABLED);
    if (!raw || raw === '0') return null;
    if (raw === '1' || raw === WAITING_FOR_CONNECTION)
      return { provider: 'chatgpt', source: 'legacy', connectionId: null };
    try {
      const parsed = AutomationConsent.safeParse(JSON.parse(raw));
      return parsed.success ? parsed.data : null;
    } catch {
      return null;
    }
  }

  function getAutomation() {
    const consent = readConsent();
    if (!consent) return { enabled: false };
    return providers
      ? { enabled: true, provider: consent.provider, source: consent.source }
      : { enabled: true };
  }

  async function readAutomation() {
    const consent = readConsent();
    const setting = getAutomation();
    if (!providers || !consent) return setting;
    const at = consentRevision;
    const port = providerPort(consent.provider, consent.source);
    const connectionId = (await port?.read())?.connectionId;
    if (at !== consentRevision) return getAutomation();
    return {
      ...setting,
      ready: !!connectionId && (!consent.connectionId || consent.connectionId === connectionId),
    };
  }

  async function setAutomation(
    enabled: boolean,
    provider: WorkReviewProvider = 'chatgpt',
    source: WorkReviewConnectionSource = 'legacy',
  ) {
    if (enabled) {
      if (accountChanges > 0)
        throw new ApiError(
          'refresh_running',
          'Work Review is changing its connection. Try again when it finishes.',
        );
      if (closed || !readSetupState(db).complete)
        throw new ApiError('invalid_input', 'Finish setup before enabling automatic Work Review.');
      const current = readConsent();
      if (current) {
        if (providers && (provider !== current.provider || source !== current.source))
          throw new ApiError(
            'refresh_running',
            'Turn off automatic refresh before changing its provider.',
          );
        return readAutomation();
      }
      if (providers) {
        if (provider !== 'chatgpt' && !providerPort(provider, source))
          throw new ApiError(
            'invalid_input',
            'That provider is unavailable for automatic Work Review.',
          );
        const at = ++consentRevision;
        const port = providerPort(provider, source);
        const connectionId = (await port?.read())?.connectionId ?? null;
        if (at !== consentRevision || closed || accountChanges > 0)
          throw new ApiError(
            'refresh_running',
            'The automatic refresh setting changed. Try again.',
          );
        setMeta(db, AUTOMATION_ENABLED, JSON.stringify({ provider, source, connectionId }));
        if (connectionId) onAutomationEnabled?.();
        return { ...getAutomation(), ready: connectionId !== null };
      }
      const connected = worker && accountStatus?.() === 'connected';
      setMeta(db, AUTOMATION_ENABLED, connected ? '1' : WAITING_FOR_CONNECTION);
      if (connected) onAutomationEnabled?.();
    } else {
      consentRevision++;
      setMeta(db, AUTOMATION_ENABLED, '0');
      if (active?.automatic) await cancel();
    }
    return getAutomation();
  }

  async function tick() {
    if (closed || active || accountChanges > 0 || !readSetupState(db).complete) return;
    const consent = readConsent();
    if (!consent) return;
    const revision = consentRevision;
    let selectedWorker = worker;
    if (providers) {
      const port = providerPort(consent.provider, consent.source);
      const connectionId = (await port?.read())?.connectionId;
      if (!connectionId || !port || (consent.connectionId && connectionId !== consent.connectionId))
        return;
      if (closed || active || accountChanges > 0 || revision !== consentRevision) return;
      if (!consent.connectionId) {
        consentRevision++;
        setMeta(db, AUTOMATION_ENABLED, JSON.stringify({ ...consent, connectionId }));
      }
      selectedWorker = port.worker(connectionId);
    } else if (accountStatus?.() !== 'connected') {
      return;
    } else if (getMeta(db, AUTOMATION_ENABLED) === WAITING_FOR_CONNECTION) {
      setMeta(db, AUTOMATION_ENABLED, '1');
    }
    if (!selectedWorker) return;
    const at = now();
    const previous = getMeta(db, LAST_AUTOMATIC_ATTEMPT);
    if (previous !== null && at - Number(previous) < AUTOMATIC_INTERVAL_MS) return;

    // The dashboard's default scope stays fixed through Sunday. The collector stops at today.
    const { scope, key } = selection({}, at);
    const evidence = collectWorkReviewEvidence(db, scope, at);
    const version = reviewVersions(db, key)[0] ?? 0;
    if (!evidence.prs.length && !evidence.sessionDays.length) {
      empty = { key, fingerprint: evidence.fingerprint };
      return;
    }
    if (version > 0 && readVersion(db, key, version)?.hash === evidence.fingerprint) return;
    // Claim the window before any outbound call, including attempts interrupted by a restart.
    setMeta(db, LAST_AUTOMATIC_ATTEMPT, String(at));
    await start(selectedWorker, consent.source, scope, key, evidence, version + 1, true);
  }

  async function cancel() {
    active?.controller.abort();
    await active?.done;
    failure = null;
  }

  async function whileChangingAccount<T>(change: () => Promise<T>): Promise<T> {
    accountChanges++;
    accountRevision++;
    consentRevision++;
    try {
      return await change();
    } finally {
      accountChanges--;
    }
  }

  async function disconnect(source: WorkReviewConnectionSource = 'legacy') {
    for (const port of providers ?? []) {
      if (port.source === source) port.invalidate?.();
    }
    consentRevision++;
    if (readConsent()?.source === source) setMeta(db, AUTOMATION_ENABLED, '0');
    if (active?.source === source) await cancel();
  }

  async function prepareSignIn(newProfile: boolean) {
    const consent = readConsent();
    const waiting = providers
      ? consent?.source === 'legacy' && consent.connectionId === null
      : getMeta(db, AUTOMATION_ENABLED) === WAITING_FOR_CONNECTION;
    if (newProfile || !waiting) await disconnect();
  }

  return {
    read,
    generate,
    requestGeneration,
    getAccount,
    getAutomation,
    readAutomation,
    setAutomation,
    tick,
    prepareSignIn,
    whileChangingAccount,
    disconnect,
    idle: async () => {
      await active?.done;
    },
    cancel,
    close: () => {
      closed = true;
      return cancel();
    },
  };
}
export type WorkReviewService = ReturnType<typeof createWorkReviewService>;
