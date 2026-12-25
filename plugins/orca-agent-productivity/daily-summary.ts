import type { Caller, Operation } from '../../src/shared/orca-request.ts';
import type { OverviewResponse } from '../../src/shared/contracts/overview.ts';

type Read = (op: Operation, caller: Caller) => Promise<{ status: number; body: string }>;
export type DailySummary = Awaited<ReturnType<typeof dailySummary>>;

function count(value: unknown) {
  if (value == null) return null;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw Error();
  return value;
}

function instant(value: unknown) {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(value) ||
    !Number.isFinite(Date.parse(value))
  )
    throw Error();
  return value;
}

// The day a card covers, from a bootstrap. Throws on anything a card cannot show.
function dailyScope(bootstrap: string) {
  const { today, timezone, setupComplete, paseoManaged } = JSON.parse(bootstrap);
  if (
    paseoManaged !== undefined ||
    typeof setupComplete !== 'boolean' ||
    typeof today !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(today) ||
    new Date(today).toISOString().slice(0, 10) !== today ||
    typeof timezone !== 'string' ||
    !timezone ||
    timezone.length > 128
  )
    throw Error();
  // Validate before a bad timezone can break rendering of other machines.
  new Intl.DateTimeFormat('en', { timeZone: timezone });
  return { today, timezone, setupComplete };
}

function exactly(value: unknown, keys: string[]): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

const CARD = [
  'state',
  'today',
  'timezone',
  'sessions',
  'tokens',
  'mergedPrs',
  'lastSync',
  'partial',
  'refreshFailed',
];

// A card projected on the data Mac is untrusted until it has exactly the shape and
// day this module would produce from the same bootstrap. Rebuild it field by field.
export function checkedSummary(value: unknown, bootstrap: string): DailySummary | undefined {
  try {
    const { today, timezone, setupComplete } = dailyScope(bootstrap);
    if (
      !setupComplete ||
      !exactly(value, CARD) ||
      value.state !== 'ready' ||
      value.today !== today ||
      value.timezone !== timezone ||
      typeof value.partial !== 'boolean' ||
      typeof value.refreshFailed !== 'boolean'
    )
      return undefined;
    const { tokens, lastSync } = value;
    const antigravity =
      typeof tokens === 'object' && tokens !== null && Object.hasOwn(tokens, 'antigravity');
    if (!exactly(tokens, ['codex', 'claude', ...(antigravity ? ['antigravity'] : [])]))
      return undefined;
    return {
      state: 'ready',
      today,
      timezone,
      sessions: count(value.sessions),
      tokens: {
        codex: count(tokens.codex),
        claude: count(tokens.claude),
        ...(antigravity ? { antigravity: count(tokens.antigravity) } : {}),
      },
      mergedPrs: count(value.mergedPrs),
      lastSync: lastSync === null ? null : instant(lastSync),
      partial: value.partial,
      refreshFailed: value.refreshFailed,
    };
  } catch {
    return undefined;
  }
}

// Keep the worker dependency-free. Read only the two fixed operations and project
// scalar fields, never issue a refresh or send the account and repository rows to cards.
export async function dailySummary(read: Read, caller: Caller, bootstrap?: string) {
  async function get(url: string) {
    caller.signal.throwIfAborted();
    const response = await read({ method: 'GET', url }, caller);
    caller.signal.throwIfAborted();
    if (response.status !== 200) throw Error();
    return response.body;
  }
  const { today, timezone, setupComplete } = dailyScope(bootstrap ?? (await get('/api/bootstrap')));
  if (!setupComplete) return { state: 'setup' } as const;
  const { scope, kpis, coverage }: OverviewResponse = JSON.parse(
    await get('/api/overview?start=' + today + '&end=' + today),
  );
  if (
    scope.start !== today ||
    scope.end !== today ||
    scope.timezone !== timezone ||
    scope.provider !== 'all' ||
    scope.author !== 'mine' ||
    scope.repos.length
  )
    throw Error();

  const local = kpis.localTokens;
  let partial = !!kpis.rootSessions?.unknownRelationship || kpis.mergedPrs?.delivery === 'syncing';
  function tokens(key: 'codex' | 'claude' | 'antigravity') {
    const entry = local?.[key];
    if (!entry || !['ok', 'partial', 'stale'].includes(entry.coverage)) return null;
    if (entry.coverage !== 'ok') partial = true;
    return count(entry.value);
  }
  // lastRefreshAt is an attempt. Never present a failed attempt as a successful sync.
  let lastSync: string | null = null;
  for (const source of coverage.sources ?? []) {
    const at = source.lastSuccessAt;
    if (at == null) continue;
    const success = instant(at);
    if (!lastSync || Date.parse(success) > Date.parse(lastSync)) lastSync = success;
  }
  return {
    state: 'ready' as const,
    today,
    timezone,
    sessions: count(kpis.rootSessions?.value),
    tokens: {
      codex: tokens('codex'),
      claude: tokens('claude'),
      ...(local?.antigravity ? { antigravity: tokens('antigravity') } : {}),
    },
    mergedPrs: count(kpis.mergedPrs?.value),
    lastSync,
    partial,
    refreshFailed: coverage.refreshFailed === true,
  };
}
