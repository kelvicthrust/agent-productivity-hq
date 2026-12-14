import { constants as fsConstants } from 'node:fs';
import { lstat, open, realpath } from 'node:fs/promises';
import { request as httpRequest } from 'node:http';
import { homedir } from 'node:os';
import { isAbsolute, join, sep } from 'node:path';
import {
  antigravityConversationId,
  normalizeAntigravityConversationId,
} from '../shared/antigravity-session.ts';

export const DEFAULT_LAVISH_PORT = 4387;
export const LAVISH_HEALTH_TIMEOUT_MS = 1_000;
export const LAVISH_HEALTH_MAX_BYTES = 64 * 1024;
export const LAVISH_STATE_MAX_BYTES = 16 * 1024 * 1024;

const KEY_PATTERN = /^[a-zA-Z0-9_-]{4,128}$/;
const PORT_PATTERN = /^[1-9]\d{0,4}$/;
const ANTIGRAVITY_BRAIN_SEGMENTS = ['.gemini', 'antigravity-cli', 'brain'] as const;

export interface LavishListener {
  key: string;
}

export interface ActiveLavishSession {
  key: string;
  file: string;
}

export interface LavishMatchWorkspace {
  id: string;
  name?: string | null;
  workspaceDirectory?: string | null;
  status?: string | null;
  archivingAt?: string | null;
}

export interface LavishMatchAgent {
  id: string;
  workspaceId?: string | null;
  provider?: string | null;
  status?: string | null;
  updatedAt?: string | null;
  archivedAt?: string | null;
  background?: boolean;
  labels?: Record<string, string> | null;
  runtimeInfo?: { provider?: string | null; sessionId?: string | null } | null;
  persistence?: { provider?: string | null; sessionId?: string | null } | null;
}

export interface LavishWorkspaceMatch {
  workspaceId: string;
  workspaceName: string | null;
  agentId: string | null;
  key: string;
}

export interface LavishDetectionOptions {
  port?: number | null;
  stateDir?: string;
  homeDir?: string;
  uid?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
  probeHealth?: (port: number, signal?: AbortSignal) => Promise<LavishListener[] | null>;
  readOpenFiles?: (
    keys: readonly string[],
    stateDir: string,
    uid: number,
  ) => Promise<ActiveLavishSession[]>;
  realpathFn?: (path: string) => Promise<string>;
}

/** Parse LAVISH_AXI_PORT strictly: unset returns default, invalid non-empty fails closed as null. */
export function parseLavishPort(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === '') return DEFAULT_LAVISH_PORT;
  const trimmed = raw.trim();
  if (!PORT_PATTERN.test(trimmed)) return null;
  const parsed = Number(trimmed);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 65535 ? parsed : null;
}

/** Resolve the local Lavish state directory from env or user home. */
export function resolveLavishStateDir(
  env: Record<string, string | undefined> = process.env,
  homeDir = homedir(),
): string {
  const configured = env.LAVISH_AXI_STATE_DIR?.trim();
  return configured ? configured : join(homeDir, '.lavish-axi');
}

/** Validate a `/health` JSON payload from `lavish-axi` and return deduplicated live listener keys. */
export function parseLavishHealthPayload(raw: string): LavishListener[] | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    const record = parsed as Record<string, unknown>;
    if (record.ok !== true || record.app !== 'lavish-axi' || !Array.isArray(record.listeners)) {
      return null;
    }
    const seen = new Set<string>();
    const listeners: LavishListener[] = [];
    for (const entry of record.listeners) {
      if (!entry || typeof entry !== 'object') continue;
      const key = (entry as Record<string, unknown>).key;
      if (typeof key === 'string' && KEY_PATTERN.test(key) && !seen.has(key)) {
        seen.add(key);
        listeners.push({ key });
      }
    }
    return listeners;
  } catch {
    return null;
  }
}

/**
 * Probe Lavish's loopback `/health` endpoint strictly on 127.0.0.1.
 * Returns only validated live listener keys from `activePolls`, or null on any failure.
 */
export async function probeLavishHealth(
  port: number,
  options: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<LavishListener[] | null> {
  const timeoutMs = options.timeoutMs ?? LAVISH_HEALTH_TIMEOUT_MS;
  if (options.signal?.aborted) return null;

  return new Promise((resolvePromise) => {
    let settled = false;
    const finish = (value: LavishListener[] | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(deadline);
      options.signal?.removeEventListener('abort', onAbort);
      resolvePromise(value);
    };

    const req = httpRequest(
      {
        hostname: '127.0.0.1',
        port,
        path: '/health',
        method: 'GET',
        headers: { Accept: 'application/json' },
        timeout: timeoutMs,
      },
      (res) => {
        if (res.statusCode !== 200) {
          res.destroy();
          finish(null);
          return;
        }
        const chunks: Buffer[] = [];
        let totalBytes = 0;
        res.on('data', (chunk: Buffer) => {
          totalBytes += chunk.length;
          if (totalBytes > LAVISH_HEALTH_MAX_BYTES) {
            res.destroy();
            req.destroy();
            finish(null);
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          finish(parseLavishHealthPayload(Buffer.concat(chunks).toString('utf8')));
        });
        res.on('error', () => finish(null));
      },
    );

    const onAbort = () => {
      req.destroy();
      finish(null);
    };

    // Socket inactivity alone does not bound a slow, continuously streaming response.
    const deadline = setTimeout(onAbort, timeoutMs);
    options.signal?.addEventListener('abort', onAbort, { once: true });
    req.on('timeout', () => {
      req.destroy();
      finish(null);
    });
    req.on('error', () => finish(null));
    req.end();
  });
}

function resolveStateDirectory(path: string): string | null {
  if (path.split(sep).includes('..')) return null;
  return join(path, '.');
}

/**
 * Read only `{ key, file }` for live listener keys with `status === 'open'` from a validated,
 * owner-owned non-symlink `state.json`. Never reads or retains chat, prompts, or HTML text.
 */
export async function readLavishOpenFiles(
  keys: readonly string[],
  stateDir: string,
  uid: number,
): Promise<ActiveLavishSession[]> {
  if (keys.length === 0 || !isAbsolute(stateDir)) return [];
  try {
    // A trailing slash or "/." makes lstat follow a directory symlink.
    const directory = resolveStateDirectory(stateDir);
    if (!directory) return [];
    const dirStat = await lstat(directory);
    if (!dirStat.isDirectory() || dirStat.uid !== uid || (dirStat.mode & 0o022) !== 0) {
      return [];
    }
    const statePath = join(directory, 'state.json');
    const fileStat = await lstat(statePath);
    if (
      !fileStat.isFile() ||
      fileStat.uid !== uid ||
      (fileStat.mode & 0o022) !== 0 ||
      fileStat.size > LAVISH_STATE_MAX_BYTES
    ) {
      return [];
    }

    const flags =
      fsConstants.O_RDONLY | (fsConstants.O_NOFOLLOW ?? 0) | (fsConstants.O_NONBLOCK ?? 0);
    const handle = await open(statePath, flags);
    let raw: string;
    try {
      const checkedDir = await lstat(directory);
      if (
        checkedDir.dev !== dirStat.dev ||
        checkedDir.ino !== dirStat.ino ||
        !checkedDir.isDirectory() ||
        checkedDir.uid !== uid ||
        (checkedDir.mode & 0o022) !== 0
      )
        return [];
      const openedStat = await handle.stat();
      if (
        !openedStat.isFile() ||
        openedStat.dev !== fileStat.dev ||
        openedStat.ino !== fileStat.ino ||
        openedStat.uid !== uid ||
        (openedStat.mode & 0o022) !== 0 ||
        openedStat.size > LAVISH_STATE_MAX_BYTES
      ) {
        return [];
      }
      raw = await handle.readFile({ encoding: 'utf8' });
      if (Buffer.byteLength(raw, 'utf8') > LAVISH_STATE_MAX_BYTES) return [];
    } finally {
      await handle.close();
    }

    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return [];
    const sessions = (parsed as Record<string, unknown>).sessions;
    if (!sessions || typeof sessions !== 'object') return [];
    const sessionMap = sessions as Record<string, unknown>;

    const result: ActiveLavishSession[] = [];
    for (const key of keys) {
      const entry = sessionMap[key];
      if (!entry || typeof entry !== 'object') continue;
      const record = entry as Record<string, unknown>;
      if (
        record.status === 'open' &&
        typeof record.file === 'string' &&
        isAbsolute(record.file) &&
        record.file.length <= 4096
      ) {
        result.push({ key, file: record.file });
      }
    }
    return result;
  } catch {
    return [];
  }
}

async function canonicalPath(
  path: string,
  realpathFn: (target: string) => Promise<string>,
): Promise<string | null> {
  try {
    return await realpathFn(path);
  } catch {
    return null;
  }
}

function isInsideDirectory(file: string, directory: string): boolean {
  if (file === directory) return true;
  const prefix = directory.endsWith(sep) ? directory : `${directory}${sep}`;
  return file.startsWith(prefix);
}

/** Extract normalized conversation UUID from `<home>/.gemini/antigravity-cli/brain/<uuid>/...`. */
export function extractAntigravityBrainConversationId(
  canonicalFile: string,
  canonicalHomeDir: string,
): string | null {
  const brainRoot = join(canonicalHomeDir, ...ANTIGRAVITY_BRAIN_SEGMENTS);
  const prefix = brainRoot.endsWith(sep) ? brainRoot : `${brainRoot}${sep}`;
  if (!canonicalFile.startsWith(prefix)) return null;
  const rest = canonicalFile.slice(prefix.length);
  const slashIndex = rest.indexOf(sep);
  const segment = slashIndex === -1 ? rest : rest.slice(0, slashIndex);
  return normalizeAntigravityConversationId(segment);
}

function antigravityAgentConversationId(agent: LavishMatchAgent): string | null {
  if (agent.provider !== 'antigravity') return null;
  if (
    (agent.runtimeInfo?.provider != null && agent.runtimeInfo.provider !== 'antigravity') ||
    (agent.persistence?.provider != null && agent.persistence.provider !== 'antigravity')
  ) {
    return null;
  }
  const rawSessionId = agent.runtimeInfo?.sessionId ?? agent.persistence?.sessionId;
  return rawSessionId ? antigravityConversationId(rawSessionId) : null;
}

function agentUpdatedOrder(agent: LavishMatchAgent): string {
  return typeof agent.updatedAt === 'string' ? agent.updatedAt : '';
}

function pickBestWorkspaceAgent(agents: readonly LavishMatchAgent[]): string | null {
  const eligible = agents.filter((agent) => !agent.archivedAt && !agent.background);
  if (eligible.length === 0) return null;
  const running = eligible.filter((agent) => agent.status === 'running');
  if (running.length === 1) return running[0]!.id;
  if (eligible.length === 1) return eligible[0]!.id;
  return null;
}

/**
 * Match active Lavish review files to Paseo workspaces and agents fail-closed:
 * 1. Antigravity brain scratch paths match strictly by Antigravity conversation UUID.
 * 2. Other paths match strictly by unique longest-prefix workspace directory containment.
 */
export async function matchLavishSessionsToWorkspaces(
  sessions: readonly ActiveLavishSession[],
  workspaces: readonly LavishMatchWorkspace[],
  agents: readonly LavishMatchAgent[],
  options: {
    homeDir?: string;
    realpathFn?: (path: string) => Promise<string>;
  } = {},
): Promise<LavishWorkspaceMatch[]> {
  if (sessions.length === 0) return [];
  const realpathFn = options.realpathFn ?? realpath;
  const canonicalHomeDir = await canonicalPath(options.homeDir ?? homedir(), realpathFn);

  if (!canonicalHomeDir) return [];
  const activeWorkspaces = workspaces.filter((workspace) => !workspace.archivingAt);
  const workspaceById = new Map(activeWorkspaces.map((workspace) => [workspace.id, workspace]));

  const activeAgents = agents.filter(
    (agent) => !agent.archivedAt && !agent.background && agent.workspaceId != null,
  );
  const agentsById = new Map(activeAgents.map((agent) => [agent.id, agent]));
  const rootAgentsByWorkspace = new Map<string, LavishMatchAgent[]>();
  const agyAgentsByUuid = new Map<string, LavishMatchAgent[]>();

  for (const agent of activeAgents) {
    const workspaceId = agent.workspaceId;
    if (!workspaceId || !workspaceById.has(workspaceId)) continue;
    const parentId = agent.labels?.['paseo.parent-agent-id'];
    if (!parentId || agentsById.get(parentId)?.workspaceId !== workspaceId) {
      const list = rootAgentsByWorkspace.get(workspaceId) ?? [];
      list.push(agent);
      rootAgentsByWorkspace.set(workspaceId, list);
    }
    const uuid = antigravityAgentConversationId(agent);
    if (uuid) {
      const list = agyAgentsByUuid.get(uuid) ?? [];
      list.push(agent);
      agyAgentsByUuid.set(uuid, list);
    }
  }

  const canonicalDirs = new Map<string, string>();
  await Promise.all(
    activeWorkspaces.map(async (workspace) => {
      if (workspace.workspaceDirectory && isAbsolute(workspace.workspaceDirectory)) {
        const dir = await canonicalPath(workspace.workspaceDirectory, realpathFn);
        if (dir) canonicalDirs.set(workspace.id, dir);
      }
    }),
  );

  const matchesByWorkspace = new Map<string, LavishWorkspaceMatch>();

  for (const session of sessions) {
    const canonicalFile = await canonicalPath(session.file, realpathFn);
    if (!canonicalFile) continue;
    const brainUuid = extractAntigravityBrainConversationId(canonicalFile, canonicalHomeDir);

    if (
      !brainUuid &&
      isInsideDirectory(canonicalFile, join(canonicalHomeDir, ...ANTIGRAVITY_BRAIN_SEGMENTS))
    )
      continue;
    if (brainUuid) {
      const candidates = agyAgentsByUuid.get(brainUuid) ?? [];
      const matchedWorkspaceIds = new Set(
        candidates
          .map((agent) => agent.workspaceId)
          .filter((id): id is string => typeof id === 'string' && workspaceById.has(id)),
      );
      if (matchedWorkspaceIds.size !== 1) continue;
      const [workspaceId] = matchedWorkspaceIds;
      if (!workspaceId || matchesByWorkspace.has(workspaceId)) continue;
      const workspace = workspaceById.get(workspaceId)!;
      const bestAgent = [...candidates]
        .filter((agent) => agent.workspaceId === workspaceId)
        .sort((a, b) => agentUpdatedOrder(b).localeCompare(agentUpdatedOrder(a)))[0];
      matchesByWorkspace.set(workspaceId, {
        workspaceId,
        workspaceName: workspace.name ?? null,
        agentId: bestAgent?.id ?? null,
        key: session.key,
      });
      continue;
    }

    // Fail-closed longest-prefix match against active workspace directories.
    let bestLength = -1;
    let bestWorkspaces: LavishMatchWorkspace[] = [];
    for (const workspace of activeWorkspaces) {
      const dir = canonicalDirs.get(workspace.id);
      if (!dir || !isInsideDirectory(canonicalFile, dir)) continue;
      if (dir.length > bestLength) {
        bestLength = dir.length;
        bestWorkspaces = [workspace];
      } else if (dir.length === bestLength) {
        bestWorkspaces.push(workspace);
      }
    }

    if (bestWorkspaces.length !== 1) continue;
    const workspace = bestWorkspaces[0]!;
    if (matchesByWorkspace.has(workspace.id)) continue;
    const workspaceAgents = rootAgentsByWorkspace.get(workspace.id) ?? [];
    matchesByWorkspace.set(workspace.id, {
      workspaceId: workspace.id,
      workspaceName: workspace.name ?? null,
      agentId: pickBestWorkspaceAgent(workspaceAgents),
      key: session.key,
    });
  }

  return [...matchesByWorkspace.values()];
}

/**
 * End-to-end Lavish handoff detector: checks loopback `/health` for live pollers,
 * reads only their canonical file paths from validated `state.json`, and matches workspaces.
 */
export async function lavishWorkspaceHandoffs(
  workspaces: readonly LavishMatchWorkspace[],
  agents: readonly LavishMatchAgent[],
  options: LavishDetectionOptions = {},
): Promise<LavishWorkspaceMatch[]> {
  const uid = options.uid ?? process.getuid?.();
  if (uid === undefined) return [];
  const port =
    options.port !== undefined ? options.port : parseLavishPort(process.env.LAVISH_AXI_PORT);
  if (port === null) return [];

  const listeners = options.probeHealth
    ? await options.probeHealth(port, options.signal)
    : await probeLavishHealth(port, { timeoutMs: options.timeoutMs, signal: options.signal });
  if (!listeners || listeners.length === 0) return [];

  const homeDir = options.homeDir ?? homedir();
  const stateDir = options.stateDir ?? resolveLavishStateDir(process.env, homeDir);
  const keys = listeners.map((entry) => entry.key);
  const openFiles = options.readOpenFiles
    ? await options.readOpenFiles(keys, stateDir, uid)
    : await readLavishOpenFiles(keys, stateDir, uid);
  if (openFiles.length === 0) return [];

  return matchLavishSessionsToWorkspaces(openFiles, workspaces, agents, {
    homeDir,
    realpathFn: options.realpathFn,
  });
}
