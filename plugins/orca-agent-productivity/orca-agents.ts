import { createHash } from 'node:crypto';
import type { HqProvider, HqOrcaAgent } from '../../src/shared/contracts/hq.ts';
import { type Caller, type Operation, REPLY_LIMIT } from '../../src/shared/orca-request.ts';
import { cancellable } from './remote-session.ts';

// The agents Orca itself reports on this Mac, added to a successful live HQ reply.
// Read on each request and never kept. Orca's rows carry identifiers, paths and task
// text: only the fields named in `OrcaAgent` may leave this module.

const BUDGET_MS = 200;
const CONCURRENCY = 4;
const MAX_WORKSPACES = 64;
const MAX_ROWS = 200; // Per workspace.
const MAX_AGENTS = 60;
// Across requests. A call the host never settles keeps its place.
const MAX_CALLS = 16;
const MAX_TIME = Date.UTC(9999, 11, 31);
// In the order that decides which agents the cap keeps.
const STATES = ['blocked', 'waiting', 'working', 'done'] as const;
// An absolute, home or drive path at the start of a word. Branch names stay.
const PATH = /(?:^|[\s"'`([=:,])(?:~[\\/]|\/[^\s/]+\/|[A-Za-z]:[\\/])/;

export type OrcaAgentsHost = {
  api?: { major: number; minor: number } | undefined;
  host: {
    call(
      name: string,
      input: Record<string, unknown>,
      options?: { signal: AbortSignal },
    ): Promise<unknown>;
  };
};
type Reply = { status: number; body: string };
type Connector = (input: unknown, caller: Caller) => Promise<Reply>;
type Workspace = { id: string; name: string; secrets: string[] };
type Found = {
  session: string | null;
  provider: HqProvider;
  title: string | null;
  workspace: string;
  state: HqOrcaAgent['state'];
  startedAt: number;
};

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
const filled = (value: unknown): value is string => typeof value === 'string' && value !== '';

// Free text from Orca. Withheld whole when it carries an identifier or a path.
function text(value: unknown, max: number, secrets: string[]): string | null {
  if (typeof value !== 'string' || PATH.test(value)) return null;
  // A short identifier counts only as the whole text: "1" is not a leak in "Step 1".
  if (secrets.some((s) => value === s || (s.length >= 8 && value.includes(s)))) return null;
  let result = '';
  // By code point, so the cut never leaves half a character.
  for (const char of value.replace(/[\s\p{Cc}]+/gu, ' ').trim()) {
    if (result.length + char.length > max) break;
    result += char;
  }
  return result.trimEnd() || null;
}

function localWorkspace(row: Record<string, unknown>): Workspace | null {
  const { id, name, path } = row;
  if (!filled(id)) return null;
  const secrets = [id, path].filter(filled);
  const label = text(name, 80, secrets);
  return label ? { id, name: label, secrets } : null;
}

function found(row: unknown, workspace: Workspace): Found | null {
  if (!record(row)) return null;
  const { agent, sessionId, terminalId, title, state: reported, stateStartedAt } = row;
  const state = STATES.find((known) => known === reported);
  if (
    !state ||
    typeof stateStartedAt !== 'number' ||
    !(stateStartedAt >= 0 && stateStartedAt <= MAX_TIME)
  )
    return null;
  const provider =
    agent === 'claude' || agent === 'codex' || agent === 'antigravity' ? agent : 'other';
  const secrets = [...workspace.secrets, ...[sessionId, terminalId].filter(filled)];
  return {
    session: provider !== 'other' && filled(sessionId) ? provider + ':' + sessionId : null,
    provider,
    title: text(title, 120, secrets),
    workspace: workspace.name,
    state,
    startedAt: stateStartedAt,
  };
}

// The same opaque id as `keyId` in the server's HQ roster.
function rosterKey(key: string) {
  return 'a' + createHash('sha256').update(key).digest('hex').slice(0, 12);
}

// The live roster a reply holds, with each agent's provider by id. Null for anything
// else, including a dashboard whose setup is not complete.
function liveRoster({ status, body }: Reply) {
  if (status !== 200) return null;
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return null;
  }
  if (
    !record(value) ||
    typeof value.generatedAt !== 'string' ||
    typeof value.truncated !== 'boolean' ||
    typeof value.exactPrompts !== 'string' ||
    !Array.isArray(value.feeds) ||
    !value.feeds.every((feed) => record(feed) && feed.status !== 'setup_incomplete') ||
    !Array.isArray(value.agents)
  )
    return null;
  const ids = new Map<string, string>();
  for (const agent of value.agents) {
    if (!record(agent) || !filled(agent.id) || !filled(agent.provider)) return null;
    ids.set(agent.id, agent.provider);
  }
  return { response: value, ids };
}

/** Wraps a data connector of this Mac. `lifetime` ends with the worker. */
export function orcaAgents({ api, host }: OrcaAgentsHost, lifetime: AbortSignal) {
  let calls = 0;

  async function call(name: string, input: Record<string, unknown>, signal: AbortSignal) {
    signal.throwIfAborted();
    if (calls >= MAX_CALLS) throw Error();
    calls++;
    const work = (async () => host.call(name, input, { signal }))();
    const settled = () => {
      calls--;
    };
    void work.then(settled, settled);
    return cancellable(work, signal);
  }

  async function collect(signal: AbortSignal) {
    let partial = false;
    const rows: Found[] = [];
    const workspaces: Workspace[] = [];
    try {
      const listed = await call('workspace.list', {}, signal);
      if (!record(listed) || !Array.isArray(listed.workspaces)) throw Error();
      partial = listed.truncated !== false;
      for (const row of listed.workspaces) {
        if (record(row) && row.hostId !== 'local') continue;
        const workspace = record(row) ? localWorkspace(row) : null;
        if (!workspace || workspaces.length >= MAX_WORKSPACES) partial = true;
        else workspaces.push(workspace);
      }
    } catch {
      partial = true;
    }
    let next = 0;
    async function drain() {
      while (next < workspaces.length && !signal.aborted) {
        const workspace = workspaces[next++]!;
        try {
          const listed = await call('agents.list', { workspaceId: workspace.id }, signal);
          if (!record(listed) || !Array.isArray(listed.agents)) throw Error();
          if (listed.agents.length > MAX_ROWS) partial = true;
          for (const value of listed.agents.slice(0, MAX_ROWS)) {
            const row = found(value, workspace);
            if (row) rows.push(row);
            else partial = true;
          }
        } catch {
          partial = true;
        }
      }
    }
    await Promise.all(Array.from({ length: CONCURRENCY }, drain));
    return { partial: partial || next < workspaces.length, rows };
  }

  function project(rows: Found[], ids: Map<string, string>) {
    rows.sort(
      (a, b) => STATES.indexOf(a.state) - STATES.indexOf(b.state) || b.startedAt - a.startedAt,
    );
    // One row per known provider session: the one whose state changed last.
    const latest = new Map<string, Found>();
    for (const row of rows) {
      if (!row.session) continue;
      const held = latest.get(row.session);
      if (!held || row.startedAt > held.startedAt) latest.set(row.session, row);
    }
    return rows
      .filter((row) => !row.session || latest.get(row.session) === row)
      .map((row): HqOrcaAgent => {
        const id = row.session ? rosterKey(row.session) : null;
        return {
          agentId: id && ids.get(id) === row.provider ? id : null,
          provider: row.provider,
          title: row.title,
          workspace: row.workspace,
          state: row.state,
          since: new Date(row.startedAt).toISOString(),
        };
      });
  }

  return (connect: Connector): Connector => {
    if (api?.major !== 1 || !(api.minor >= 10)) return connect;
    return async (input, caller) => {
      const reply = await connect(input, caller);
      // The connector accepted the input, so it is an operation.
      const { method, url } = input as Operation;
      if (method !== 'GET' || url.split('?')[0] !== '/api/hq') return reply;
      const roster = liveRoster(reply);
      if (!roster) return reply;
      const canceled = AbortSignal.any([caller.signal, lifetime]);
      const { partial, rows } = await collect(
        AbortSignal.any([canceled, AbortSignal.timeout(BUDGET_MS)]),
      );
      if (canceled.aborted) throw new Error('Agent Productivity HQ is unavailable.');
      const agents = project(rows, roster.ids);
      const orca = {
        partial: partial || agents.length > MAX_AGENTS,
        agents: agents.slice(0, MAX_AGENTS),
      };
      const enriched = {
        status: reply.status,
        body: JSON.stringify({ ...roster.response, orca }),
      };
      // The same bound the transports put on a reply.
      return Buffer.byteLength(JSON.stringify(enriched)) > REPLY_LIMIT - 4096 ? reply : enriched;
    };
  };
}
