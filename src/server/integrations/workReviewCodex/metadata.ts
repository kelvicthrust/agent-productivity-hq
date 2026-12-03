import { createHash } from 'node:crypto';
import { WorkReviewWorkerError } from '../../services/work-review/worker-error.ts';
import { runCodexProcess, type CodexProcessOptions, type Send } from './process.ts';

/** The first Codex release Work Review was verified with. Later releases are accepted (owner decision, 2026-12-02). */
export const MIN_CODEX_VERSION = '0.169.1';

/** A plain `major.minor.patch` release at or after MIN_CODEX_VERSION. Pre-release and unparseable versions are refused. */
export function isSupportedCodexVersion(version: unknown): boolean {
  if (typeof version !== 'string') return false;
  const parse = (value: string) =>
    value
      .match(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
      ?.slice(1)
      .map(Number);
  const found = parse(version);
  const minimum = parse(MIN_CODEX_VERSION)!;
  if (!found) return false;
  for (let index = 0; index < 3; index += 1) {
    if (found[index]! !== minimum[index]!) return found[index]! > minimum[index]!;
  }
  return true;
}
export const CHATGPT_ORIGIN = 'https://chatgpt.com';

export type RunCodexProcess = typeof runCodexProcess;

export type CodexWorkReviewStatus =
  | { status: 'connected'; connectionId: string }
  | { status: 'sign_in_required' | 'unsupported' | 'unavailable' };

export function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function call(send: Send, id: number | undefined, method: string, params: object) {
  send(JSON.stringify({ id, method, params }) + '\n');
}

function isUrl(value: unknown, origin: string, path: string): boolean {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return (
      url.origin === origin &&
      url.pathname.replace(/\/$/, '') === path &&
      !url.username &&
      !url.password &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

function supportedConfig(config: Record<string, unknown>): boolean {
  const backend = config['chatgpt_base_url'];
  const openAiBase = config['openai_base_url'];
  const provider = config['model_provider'];
  return (
    (backend == null || isUrl(backend, CHATGPT_ORIGIN, '/backend-api')) &&
    (openAiBase == null ||
      isUrl(openAiBase, 'https://api.openai.com', '/v1') ||
      isUrl(openAiBase, CHATGPT_ORIGIN, '/backend-api/codex')) &&
    (provider == null || provider === 'openai') &&
    config['forced_login_method'] == null &&
    config['forced_chatgpt_workspace_id'] == null
  );
}

function parseConfig(result: unknown): boolean {
  const reply = record(result);
  const effective = record(reply?.['config']);
  const origins = record(reply?.['origins']);
  const layers = reply?.['layers'];
  if (!effective || !origins || !Array.isArray(layers)) return false;
  // The pinned version defaults to file storage. Other modes can select an alternative login.
  const store = effective['cli_auth_credentials_store'];
  if (!(store === undefined || store === 'file')) return false;

  return (
    supportedConfig(effective) &&
    Object.values(origins).every((value) => {
      const type = record(record(value)?.['name'])?.['type'];
      return type === 'user' || type === 'sessionFlags' || type === 'packagedDefaults';
    }) &&
    layers.every((value) => {
      const layer = record(value);
      const type = record(layer?.['name'])?.['type'];
      const config = record(layer?.['config']);
      if (!config) return false;
      // Session flags protect startup. Check the original source settings too.
      if (type === 'user' || type === 'packagedDefaults') return supportedConfig(config);
      return type === 'sessionFlags' || Object.keys(config).length === 0;
    })
  );
}

function parseAccount(result: unknown): CodexWorkReviewStatus {
  const reply = record(result);
  if (!reply || !('account' in reply)) return { status: 'unavailable' };
  if (reply['account'] === null) return { status: 'sign_in_required' };
  if (record(reply['account'])?.['type'] !== 'chatgpt') return { status: 'unsupported' };

  const routing = record(reply['workspaceRouting']);
  const workspaceId = routing?.['chatgptAccountId'];
  const userId = reply['userId'];
  if (
    !isUrl(routing?.['backendOrigin'], CHATGPT_ORIGIN, '') ||
    typeof workspaceId !== 'string' ||
    !workspaceId ||
    typeof userId !== 'string' ||
    !userId
  ) {
    return { status: 'unsupported' };
  }
  return {
    status: 'connected',
    connectionId: createHash('sha256')
      .update(JSON.stringify(['hq-work-review-codex', userId, workspaceId]))
      .digest('hex'),
  };
}

export async function readCodexMetadata(
  run: RunCodexProcess,
  options: Omit<CodexProcessOptions, 'args' | 'protocol' | 'input'>,
  args: readonly string[],
): Promise<CodexWorkReviewStatus> {
  let status: CodexWorkReviewStatus = { status: 'unavailable' };
  let step = 1;

  await run({
    ...options,
    args,
    protocol: {
      start(send) {
        call(send, 1, 'initialize', {
          clientInfo: { name: 'agent-productivity', version: '1' },
          capabilities: { experimentalApi: true },
        });
      },
      line(line, send, stop) {
        const message = record(JSON.parse(line));
        if (!message || message['id'] !== step || 'method' in message) return;

        if ('error' in message) {
          const error = record(message['error']);
          if (
            step === 4 &&
            /sign in|unauthori[sz]ed|\b401\b/i.test(String(error?.['message'] ?? ''))
          ) {
            status = { status: 'sign_in_required' };
          }
          stop();
          return;
        }

        const result = message['result'];
        switch (step) {
          case 1:
            call(send, undefined, 'initialized', {});
            call(send, ++step, 'config/read', { includeLayers: true });
            break;
          case 2:
            if (parseConfig(result)) call(send, ++step, 'configRequirements/read', {});
            else {
              status = { status: 'unsupported' };
              stop();
            }
            break;
          case 3:
            if (record(result)?.['requirements'] === null) {
              call(send, ++step, 'account/read', { refreshToken: false });
            } else {
              status = { status: 'unsupported' };
              stop();
            }
            break;
          case 4:
            status = parseAccount(result);
            stop();
            break;
        }
      },
    },
  });
  return status;
}

/** Starts the app server and waits for `initialize` to finish, which is when Codex has created and migrated its state. */
export async function initializeOnly(
  run: RunCodexProcess,
  options: Omit<CodexProcessOptions, 'args' | 'protocol' | 'input'>,
  args: readonly string[],
): Promise<boolean> {
  let initialized = false;
  await run({
    ...options,
    args,
    protocol: {
      start(send) {
        call(send, 1, 'initialize', {
          clientInfo: { name: 'agent-productivity', version: '1' },
          capabilities: { experimentalApi: true },
        });
      },
      line(line, _send, stop) {
        const message = record(JSON.parse(line));
        if (!message || message['id'] !== 1 || 'method' in message) return;
        initialized = 'result' in message && !('error' in message);
        stop();
      },
    },
  });
  return initialized;
}

export function modelText(stdout: string, code: number | null): string {
  let text: string | undefined;
  let completed = false;
  let finalFailure: string | undefined;
  for (const line of stdout.split('\n')) {
    if (!line) continue;
    let value: Record<string, unknown> | undefined;
    try {
      value = record(JSON.parse(line));
    } catch {
      throw new WorkReviewWorkerError('invalid_output', 'codex_events');
    }
    const type = value?.['type'];
    if (type === 'turn.completed') {
      if (completed) throw new WorkReviewWorkerError('invalid_output', 'codex_events');
      completed = true;
    } else if (type === 'turn.failed') {
      const message = record(value?.['error'])?.['message'];
      finalFailure = typeof message === 'string' ? message : '';
    } else if (type === 'item.completed' || type === 'item.started' || type === 'item.updated') {
      const item = record(value?.['item']);
      const kind = item?.['type'];
      if (kind !== 'agent_message' && kind !== 'reasoning' && kind !== 'error') {
        throw new WorkReviewWorkerError('invalid_output', 'codex_events');
      }
      if (type === 'item.completed' && kind === 'agent_message') {
        if (typeof item?.['text'] !== 'string')
          throw new WorkReviewWorkerError('invalid_output', 'codex_events');
        text = item['text'];
      }
    } else if (type !== 'thread.started' && type !== 'turn.started' && type !== 'error') {
      throw new WorkReviewWorkerError('invalid_output', 'codex_events');
    }
  }

  if (code !== 0 || finalFailure !== undefined) {
    if (/\b401\b|sign in|unauthori[sz]ed/i.test(finalFailure ?? '')) {
      throw new WorkReviewWorkerError('sign_in_required');
    }
    if (/\b429\b|usage limit|quota exceeded|rate limit/i.test(finalFailure ?? '')) {
      throw new WorkReviewWorkerError('usage_limit');
    }
    if (/model (?:is not available|not found|is not supported)/i.test(finalFailure ?? '')) {
      throw new WorkReviewWorkerError('model_unavailable');
    }
    throw new WorkReviewWorkerError('unavailable');
  }
  if (!completed || !text) throw new WorkReviewWorkerError('invalid_output', 'codex_events');
  return text;
}
