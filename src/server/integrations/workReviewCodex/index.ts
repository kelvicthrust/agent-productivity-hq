import { constants } from 'node:fs';
import { access, mkdir, mkdtemp, realpath, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { delimiter, isAbsolute, join } from 'node:path';
import type { ModelRequest } from '../../services/work-review/responses.ts';
import {
  MAX_WORK_REVIEW_REQUEST_BYTES,
  createWorkReviewWorker,
  type WorkReviewWorker,
} from '../../services/work-review/worker.ts';
import { WorkReviewWorkerError } from '../../services/work-review/worker-error.ts';
import {
  CHATGPT_ORIGIN,
  isSupportedCodexVersion,
  modelText,
  readCodexMetadata,
  record,
  type CodexWorkReviewStatus,
  type RunCodexProcess,
} from './metadata.ts';
import { runCodexProcess } from './process.ts';

export type { CodexWorkReviewStatus } from './metadata.ts';

const PROBE_TIMEOUT_MS = 20_000;
const STATUS_TIMEOUT_MS = 23_000;
const STATUS_CACHE_MS = 15_000;
const MODEL_TIMEOUT_MS = 60_000;
const DEFAULT_MODEL = 'gpt-6.2-sol';
export type WorkReviewCodexModel = typeof DEFAULT_MODEL | 'gpt-6-luna' | 'gpt-6.1-terra';
const NATIVE_PATH = '/usr/bin:/bin:/usr/sbin:/sbin';
const MAX_PROMPT_BYTES = MAX_WORK_REVIEW_REQUEST_BYTES + 16 * 1024;

const DISABLED_FEATURES = [
  'apps',
  'goals',
  'hooks',
  'memories',
  'multi_agent_v2',
  'plugins',
  'shell_snapshot',
  'shell_tool',
  'view_image',
] as const;

function flags(...overrides: string[]) {
  return overrides.flatMap((value) => ['-c', value]);
}

function firstPartyFlags() {
  return flags(
    'model_provider="openai"',
    `chatgpt_base_url="${CHATGPT_ORIGIN}/backend-api"`,
    `openai_base_url="${CHATGPT_ORIGIN}/backend-api/codex"`,
  );
}

function commonFlags(logDirectory: string) {
  return flags(
    ...DISABLED_FEATURES.map((feature) => `features.${feature}=false`),
    'analytics.enabled=false',
    'otel.exporter="none"',
    'otel.log_user_prompt=false',
    'otel.metrics_exporter="none"',
    'otel.trace_exporter="none"',
    'check_for_update_on_startup=false',
    'project_doc_max_bytes=0',
    'project_root_markers=[]',
    'skills.bundled.enabled=false',
    'skills.include_instructions=false',
    'web_search="disabled"',
    `log_dir=${JSON.stringify(logDirectory)}`,
  );
}

// These flags are checked against the pinned CLI. The named profile also denies calls
// to file tools that may remain registered even when they are omitted from the prompt.
function modelArgs(cwd: string, logs: string, schema: string, model: WorkReviewCodexModel) {
  return [
    'exec',
    '--ephemeral',
    '--ignore-user-config',
    '--ignore-rules',
    '--strict-config',
    '--json',
    '--skip-git-repo-check',
    '--cd',
    cwd,
    '--output-schema',
    schema,
    '--model',
    model,
    ...commonFlags(logs),
    ...flags(
      'approval_policy="never"',
      'cli_auth_credentials_store="file"',
      'default_permissions="hq-work-review"',
      'permissions.hq-work-review.filesystem={":root"="deny"}',
      'permissions.hq-work-review.network.enabled=false',
      'model_provider="openai"',
      'model_reasoning_effort="low"',
      `chatgpt_base_url="${CHATGPT_ORIGIN}/backend-api"`,
    ),
    '-',
  ];
}

export interface WorkReviewCodex {
  status(signal?: AbortSignal): Promise<CodexWorkReviewStatus>;
  worker(connectionId: string): WorkReviewWorker;
  manualWorker(): Promise<WorkReviewWorker>;
  invalidateStatus(): void;
}

export interface WorkReviewCodexOptions {
  home: string;
  env?: NodeJS.ProcessEnv;
  /** A supported candidate for controlled benchmarks. The app uses its verified default. */
  model?: WorkReviewCodexModel;
  /** Subprocess seam for offline contract tests. */
  runProcess?: RunCodexProcess;
}

async function findCodex(path: string): Promise<string | undefined> {
  for (const directory of path.split(delimiter)) {
    if (!isAbsolute(directory)) continue;
    const source = join(directory, 'codex');
    try {
      await access(source, constants.X_OK);
    } catch {
      continue;
    }
    // Resolve once per operation so a versioned installation's current symlink
    // cannot silently select a different binary between inspection and generation.
    return await realpath(source);
  }
}

async function fileStamp(file: string, allowMissing = false): Promise<string | undefined> {
  try {
    const value = await stat(file, { bigint: true });
    if (value.isFile()) {
      return [value.dev, value.ino, value.mtimeNs, value.ctimeNs, value.size].join(':');
    }
  } catch (error) {
    if (allowMissing && (error as NodeJS.ErrnoException).code === 'ENOENT') return 'missing';
  }
}

function cancelled(signal: AbortSignal) {
  if (signal.aborted) throw new WorkReviewWorkerError('cancelled');
}

export function createWorkReviewCodex(options: WorkReviewCodexOptions): WorkReviewCodex {
  const home = options.home;
  const env = options.env ?? process.env;
  const model = options.model ?? DEFAULT_MODEL;
  const run = options.runProcess ?? runCodexProcess;
  const configuredHome = env['CODEX_HOME'];
  const codexHome = configuredHome ?? join(home, '.codex');
  let modelInProgress = false;
  let statusInProgress: Promise<CodexWorkReviewStatus> | undefined;
  let statusGeneration = 0;
  let displayCache:
    | {
        stamp: string;
        expiresAt: number;
        account: Extract<CodexWorkReviewStatus, { status: 'connected' }>;
      }
    | undefined;
  // Only metadata is inspected. Codex owns every read or write of the credential itself.
  const credentialStamp = () => fileStamp(join(codexHome, 'auth.json'));

  async function statusStamp(): Promise<string | undefined> {
    const program = await findCodex(env['PATH'] ?? NATIVE_PATH);
    if (!program) return undefined;
    const stamps = await Promise.all([
      credentialStamp(),
      fileStamp(join(codexHome, 'config.toml'), true),
      fileStamp(program),
    ]);
    if (stamps.every((stamp) => stamp !== undefined)) return JSON.stringify([program, ...stamps]);
    return undefined;
  }

  async function inScratch<T>(
    signal: AbortSignal,
    work: (
      program: string,
      paths: { cwd: string; privateDir: string; logs: string },
      childEnv: NodeJS.ProcessEnv,
    ) => Promise<T>,
  ): Promise<T> {
    cancelled(signal);
    if (
      (options.runProcess === undefined &&
        (process.platform !== 'darwin' || process.arch !== 'arm64')) ||
      !isAbsolute(home) ||
      !isAbsolute(codexHome)
    ) {
      throw new WorkReviewWorkerError('unsupported');
    }
    const program = await findCodex(env['PATH'] ?? NATIVE_PATH);
    if (!program) throw new WorkReviewWorkerError('unsupported');

    const privateDir = await mkdtemp(join(tmpdir(), 'hq-review-'));
    try {
      const cwd = join(privateDir, 'work');
      const logs = join(privateDir, 'logs');
      const state = join(privateDir, 'state');
      await Promise.all([
        mkdir(cwd, { mode: 0o700 }),
        mkdir(logs, { mode: 0o700 }),
        mkdir(state, { mode: 0o700 }),
      ]);
      const childEnv = {
        HOME: home,
        PATH: NATIVE_PATH,
        TMPDIR: state,
        CODEX_SQLITE_HOME: state,
        ...(configuredHome === undefined ? {} : { CODEX_HOME: configuredHome }),
      };
      // Managed policy can override CLI routing flags. Check local managed
      // requirements from a home with no native credential before opening ours.
      const startup = await run({
        program,
        args: ['app-server', '--print-startup-config', '--strict-config', ...firstPartyFlags()],
        cwd,
        env: { ...childEnv, CODEX_HOME: state },
        signal,
        timeoutMs: PROBE_TIMEOUT_MS,
      });
      const metadata = startup.code === 0 ? record(JSON.parse(startup.stdout)) : undefined;
      if (
        !metadata ||
        !isSupportedCodexVersion(metadata['appServerVersion']) ||
        record(metadata['configRequirements'])?.['requirements'] !== null
      ) {
        throw new WorkReviewWorkerError('unsupported');
      }
      cancelled(signal);
      return await work(program, { cwd, privateDir, logs }, childEnv);
    } finally {
      await rm(privateDir, { recursive: true, force: true });
    }
  }

  async function inspect(
    program: string,
    cwd: string,
    logs: string,
    childEnv: NodeJS.ProcessEnv,
    signal: AbortSignal,
  ): Promise<{ account: CodexWorkReviewStatus; stamp?: string }> {
    const before = await credentialStamp();
    const account = await readCodexMetadata(
      run,
      { program, cwd, env: childEnv, signal, timeoutMs: PROBE_TIMEOUT_MS },
      [
        'app-server',
        '--strict-config',
        ...commonFlags(logs),
        // Codex can perform workspace discovery before handling our first RPC.
        // Keep that startup traffic on the approved origin even for a user
        // configuration we will subsequently reject.
        ...firstPartyFlags(),
      ],
    );
    if (account.status !== 'connected') return { account };
    if (!before || before !== (await credentialStamp())) {
      return { account: { status: 'unavailable' } };
    }
    return { account, stamp: before };
  }

  async function discover(signal: AbortSignal): Promise<CodexWorkReviewStatus> {
    try {
      return await inScratch(signal, async (program, paths, childEnv) => {
        const { account } = await inspect(program, paths.cwd, paths.logs, childEnv, signal);
        return account;
      });
    } catch (error) {
      if (error instanceof WorkReviewWorkerError && error.code === 'unsupported') {
        return { status: 'unsupported' };
      }
      return { status: 'unavailable' };
    }
  }

  async function displayStatus(signal: AbortSignal): Promise<CodexWorkReviewStatus> {
    const generation = statusGeneration;
    const stamp = await statusStamp().catch(() => undefined);
    if (signal.aborted || generation !== statusGeneration) return { status: 'unavailable' };
    if (stamp && displayCache?.stamp === stamp && performance.now() < displayCache.expiresAt) {
      return displayCache.account;
    }
    const account = await discover(signal);
    if (signal.aborted || generation !== statusGeneration) return { status: 'unavailable' };
    if (account.status !== 'connected' || !stamp) return account;
    const after = await statusStamp().catch(() => undefined);
    if (signal.aborted || generation !== statusGeneration || stamp !== after) {
      return { status: 'unavailable' };
    }
    displayCache = { stamp, expiresAt: performance.now() + STATUS_CACHE_MS, account };
    return account;
  }

  async function runModel(
    binding: { id: string } | { approvedStamp: string },
    request: ModelRequest,
    signal: AbortSignal,
  ): Promise<string> {
    cancelled(signal);
    if (modelInProgress) throw new WorkReviewWorkerError('unavailable');
    const prompt = `${request.instructions}\n\nEvidence (JSON):\n${request.input}\n`;
    if (Buffer.byteLength(prompt) > MAX_PROMPT_BYTES) {
      throw new WorkReviewWorkerError('invalid_input');
    }
    modelInProgress = true;
    try {
      return await inScratch(signal, async (program, paths, childEnv) => {
        const { account, stamp } = await inspect(program, paths.cwd, paths.logs, childEnv, signal);
        if (account.status !== 'connected') throw new WorkReviewWorkerError(account.status);
        if ('id' in binding ? account.connectionId !== binding.id : stamp !== binding.approvedStamp)
          throw new WorkReviewWorkerError('sign_in_required');
        const schema = join(paths.privateDir, 'schema.json');
        await writeFile(schema, JSON.stringify(request.outputSchema), { mode: 0o600, flag: 'wx' });
        if ((await credentialStamp()) !== stamp) {
          throw new WorkReviewWorkerError('sign_in_required');
        }
        const reply = await run({
          program,
          args: modelArgs(paths.cwd, paths.logs, schema, model),
          cwd: paths.cwd,
          env: childEnv,
          input: prompt,
          timeoutMs: MODEL_TIMEOUT_MS,
          signal,
        });
        // Codex can refresh its own login during inference. Discard the result if
        // the changed credential no longer identifies the agreed account.
        if ((await credentialStamp()) !== stamp) {
          const current = await inspect(program, paths.cwd, paths.logs, childEnv, signal);
          if (
            current.account.status !== 'connected' ||
            current.account.connectionId !== account.connectionId
          ) {
            throw new WorkReviewWorkerError('sign_in_required');
          }
        }
        return modelText(reply.stdout, reply.code);
      });
    } finally {
      modelInProgress = false;
    }
  }

  return {
    status(signal) {
      if (signal) {
        return displayStatus(AbortSignal.any([signal, AbortSignal.timeout(STATUS_TIMEOUT_MS)]));
      }
      if (!statusInProgress) {
        const pending = displayStatus(AbortSignal.timeout(STATUS_TIMEOUT_MS)).finally(() => {
          if (statusInProgress === pending) statusInProgress = undefined;
        });
        statusInProgress = pending;
      }
      return statusInProgress;
    },
    invalidateStatus() {
      statusGeneration++;
      statusInProgress = undefined;
      displayCache = undefined;
    },
    worker(connectionId) {
      return createWorkReviewWorker({
        runModel: (request, signal) => runModel({ id: connectionId }, request, signal),
      });
    },
    async manualWorker() {
      // Capture the approved local sign-in at confirmation. The one complete policy and account
      // inspection runs inside runModel, just before the model starts, against that same stamp.
      const approvedStamp = await credentialStamp();
      if (!approvedStamp) throw new WorkReviewWorkerError('sign_in_required');
      return createWorkReviewWorker({
        runModel: (request, signal) => runModel({ approvedStamp }, request, signal),
      });
    },
  };
}
