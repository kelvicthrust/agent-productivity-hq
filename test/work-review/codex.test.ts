import {
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createWorkReviewCodex } from '../../src/server/integrations/workReviewCodex/index.ts';
import {
  CHATGPT_ORIGIN,
  MIN_CODEX_VERSION,
  type RunCodexProcess,
} from '../../src/server/integrations/workReviewCodex/metadata.ts';
import { runCodexProcess } from '../../src/server/integrations/workReviewCodex/process.ts';
import { childEnvironmentProbe, excludedChildEnvironment } from '../fixtures/child-environment.ts';

const signal = () => new AbortController().signal;
const roots: string[] = [];

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
const reviewInput = {
  date: '2026-11-02',
  title: 'Fixture day',
  turns: [{ role: 'user' as const, text: 'Synthetic selected evidence' }],
};
const validNotes = JSON.stringify({
  notes: [{ kind: 'progress', text: 'I completed a fixture.' }],
});

afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })));
});

async function fixture() {
  const home = await mkdtemp(join(tmpdir(), 'hq-review-codex-test-'));
  roots.push(home);
  const codex = join(home, 'codex');
  const nativeHome = join(home, 'native-codex');
  await mkdir(nativeHome);
  await writeFile(codex, '');
  await chmod(codex, 0o700);
  const program = await realpath(codex);
  const auth = join(nativeHome, 'auth.json');
  // Runtime identity is read from RPC metadata. The fake credential isn't valid JSON.
  await writeFile(auth, 'synthetic fixture');
  const active = {
    userId: 'user-a',
    workspaceId: 'workspace-a',
    origin: CHATGPT_ORIGIN,
    authStore: 'file',
    backend: `${CHATGPT_ORIGIN}/backend-api/`,
    version: MIN_CODEX_VERSION,
    authType: 'chatgpt',
    managed: false,
    hostManaged: false,
    replaceCredential: false,
    output: validNotes,
    includedTool: false,
  };
  let beforeModel: (() => Promise<void>) | undefined;
  const rpc: { method: string; params: unknown }[] = [];
  const prompts: string[] = [];
  const contexts: { cwd: string; schema: string }[] = [];
  const run: RunCodexProcess = async (options) => {
    expect(options.program).toBe(program);
    expect(Object.keys(options.env).sort()).toEqual([
      'CODEX_HOME',
      'CODEX_SQLITE_HOME',
      'HOME',
      'PATH',
      'TMPDIR',
    ]);
    expect(options.env['PATH']).toBe('/usr/bin:/bin:/usr/sbin:/sbin');

    if (options.args.includes('--print-startup-config')) {
      expect(options.env['CODEX_HOME']).not.toBe(nativeHome);
      expect(await readdir(options.env['CODEX_HOME']!)).toEqual([]);
      return {
        code: 0,
        stdout: JSON.stringify({
          appServerVersion: active.version,
          configRequirements: { requirements: active.hostManaged ? {} : null },
        }),
      };
    }
    expect(options.env['CODEX_HOME']).toBe(nativeHome);
    if (options.protocol) {
      expect(options.input).toBeUndefined();
      expect(options.args).toEqual(
        expect.arrayContaining([
          'model_provider="openai"',
          `chatgpt_base_url="${CHATGPT_ORIGIN}/backend-api"`,
          `openai_base_url="${CHATGPT_ORIGIN}/backend-api/codex"`,
          'otel.exporter="none"',
        ]),
      );
      const protocol = options.protocol;
      let stopped = false;
      const results: Record<string, object> = {
        initialize: {},
        'config/read': {
          config: {
            cli_auth_credentials_store: active.authStore,
            chatgpt_base_url: `${CHATGPT_ORIGIN}/backend-api`,
          },
          origins: {},
          layers: [{ name: { type: 'user' }, config: { chatgpt_base_url: active.backend } }],
        },
        'configRequirements/read': { requirements: active.managed ? {} : null },
        'account/read': {
          account: { type: active.authType, email: 'synthetic-email@example.invalid' },
          userId: active.userId,
          workspaceRouting: { backendOrigin: active.origin, chatgptAccountId: active.workspaceId },
        },
      };
      const send = (value: string) => {
        expect(stopped).toBe(false);
        const request = JSON.parse(value) as { method: string; params: unknown; id?: number };
        rpc.push({ method: request.method, params: request.params });
        if (request.id !== undefined) {
          protocol.line(
            JSON.stringify({ id: request.id, result: results[request.method] }),
            send,
            () => {
              stopped = true;
            },
          );
        }
      };
      protocol.start(send);
      expect(stopped).toBe(true);
      return { code: null, stdout: '' };
    }

    expect(options.args).toEqual(
      expect.arrayContaining([
        'exec',
        '--ephemeral',
        '--ignore-user-config',
        '--ignore-rules',
        '--strict-config',
        '--json',
        'cli_auth_credentials_store="file"',
        'approval_policy="never"',
        'permissions.hq-work-review.filesystem={":root"="deny"}',
        'permissions.hq-work-review.network.enabled=false',
        'features.shell_tool=false',
        'features.apps=false',
        'features.hooks=false',
        'features.plugins=false',
        'skills.include_instructions=false',
        'web_search="disabled"',
      ]),
    );
    expect(options.args).not.toEqual(
      expect.arrayContaining([expect.stringMatching(/selected evidence/)]),
    );
    expect(await readdir(options.cwd)).toEqual([]);
    const schema = options.args[options.args.indexOf('--output-schema') + 1]!;
    expect(JSON.parse(await readFile(schema, 'utf8'))).toMatchObject({
      additionalProperties: false,
      required: ['notes'],
    });
    contexts.push({ cwd: options.cwd, schema });
    prompts.push(options.input ?? '');
    if (beforeModel) await beforeModel();
    if (active.replaceCredential) {
      active.userId = 'user-switched';
      await writeFile(auth, 'different version of the synthetic fixture');
    }
    const events = [
      { type: 'thread.started' },
      { type: 'turn.started' },
      ...(active.includedTool
        ? [{ type: 'item.completed', item: { type: 'command_execution' } }]
        : []),
      { type: 'item.completed', item: { type: 'agent_message', text: active.output } },
      { type: 'turn.completed' },
    ];
    return { code: 0, stdout: events.map((event) => JSON.stringify(event)).join('\n') };
  };
  const codexReview = createWorkReviewCodex({
    home,
    env: {
      PATH: home,
      CODEX_HOME: nativeHome,
      OPENAI_API_KEY: 'should-not-be-forwarded',
      CLAUDE_CODE_OAUTH_TOKEN: 'should-not-be-forwarded',
      NODE_OPTIONS: 'should-not-be-forwarded',
    },
    runProcess: run,
  });
  async function connection() {
    const status = await codexReview.status();
    if (status.status !== 'connected') throw Error(status.status);
    expect(status.connectionId).toMatch(/^[a-f0-9]{64}$/);
    return status.connectionId;
  }
  return {
    codexReview,
    nativeHome,
    rpc,
    prompts,
    contexts,
    active,
    connection,
    pauseModel(callback: () => Promise<void>) {
      beforeModel = callback;
    },
  };
}

describe('native Codex Work Review', () => {
  it('uses the guarded runtime, sends evidence through stdin and removes the temporary files', async () => {
    const { codexReview, rpc, prompts, contexts, connection } = await fixture();
    const worker = codexReview.worker(await connection());
    expect(await worker.extract(reviewInput, signal())).toEqual(JSON.parse(validNotes).notes);
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain('Synthetic selected evidence');
    expect(rpc.filter(({ method }) => method === 'account/read')).toEqual([
      { method: 'account/read', params: { refreshToken: false } },
      { method: 'account/read', params: { refreshToken: false } },
    ]);
    await expect(readFile(contexts[0]!.schema)).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(readdir(contexts[0]!.cwd)).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('runs one bound account inspection for manual generation on a later Codex release', async () => {
    const { active, codexReview, rpc, prompts } = await fixture();
    active.version = '0.172.0';
    const worker = await codexReview.manualWorker();
    expect(rpc).toEqual([]);
    expect(await worker.extract(reviewInput, signal())).toEqual(JSON.parse(validNotes).notes);
    expect(rpc.filter(({ method }) => method === 'account/read')).toEqual([
      { method: 'account/read', params: { refreshToken: false } },
    ]);
    expect(prompts).toHaveLength(1);
  });

  it('keeps prescribed evidence local if the manual confirmation sign-in changes', async () => {
    const { codexReview, nativeHome, prompts } = await fixture();
    const worker = await codexReview.manualWorker();
    await writeFile(join(nativeHome, 'auth.json'), 'a different synthetic sign-in');
    await expect(worker.extract(reviewInput, signal())).rejects.toMatchObject({
      code: 'sign_in_required',
    });
    expect(prompts).toEqual([]);
  });

  it.each(['0.169.2', '0.172.0', '1.0.0'])(
    'accepts the later Codex release %s',
    async (version) => {
      const { active, codexReview } = await fixture();
      active.version = version;
      expect(await codexReview.status()).toMatchObject({ status: 'connected' });
    },
  );

  it.each([
    { version: '0.169.0' },
    { version: '0.168.9' },
    { version: '0.172.0-alpha.1' },
    { version: '0.0172.0' },
    { version: 'unknown' },
    { authStore: 'auto' },
    { authStore: 'keyring' },
    { managed: true },
    { hostManaged: true },
    { authType: 'apiKey' },
    { origin: 'https://other.example.invalid' },
    { backend: `${CHATGPT_ORIGIN}/backend-api?unverified=value` },
    { userId: '' },
  ])('rejects unverified runtime or account conditions %j', async (overrides) => {
    const { active, codexReview, prompts } = await fixture();
    Object.assign(active, overrides);
    expect(await codexReview.status()).toEqual({ status: 'unsupported' });
    expect(prompts).toEqual([]);
  });

  it('reuses only unchanged successful status checks and supports explicit Sources invalidation', async () => {
    const { codexReview, nativeHome, rpc, connection } = await fixture();
    const original = await connection();
    expect(await connection()).toBe(original);
    expect(rpc.filter(({ method }) => method === 'account/read')).toHaveLength(1);

    await writeFile(join(nativeHome, 'config.toml'), '# synthetic config change');
    expect(await connection()).toBe(original);
    expect(rpc.filter(({ method }) => method === 'account/read')).toHaveLength(2);

    codexReview.invalidateStatus();
    expect(await connection()).toBe(original);
    expect(rpc.filter(({ method }) => method === 'account/read')).toHaveLength(3);
  });

  it('checks the bound identity again before sending any prompt', async () => {
    const { codexReview, active, prompts, connection } = await fixture();
    const worker = codexReview.worker(await connection());
    active.workspaceId = 'different-workspace';
    await expect(worker.extract(reviewInput, signal())).rejects.toMatchObject({
      code: 'sign_in_required',
    });
    expect(prompts).toEqual([]);
  });

  it('keeps concurrent callers from starting a second native model process', async () => {
    const { codexReview, prompts, connection, pauseModel } = await fixture();
    const worker = codexReview.worker(await connection());
    const entered = deferred();
    const release = deferred();
    pauseModel(async () => {
      entered.resolve();
      await release.promise;
    });
    const first = worker.extract(reviewInput, signal());
    try {
      await entered.promise;
      await expect(worker.extract(reviewInput, signal())).rejects.toMatchObject({
        code: 'unavailable',
      });
      expect(prompts).toHaveLength(1);
    } finally {
      release.resolve();
      await first;
    }
  });

  it('discards a response if the native login changes during the turn', async () => {
    const { codexReview, active, prompts, connection } = await fixture();
    const worker = codexReview.worker(await connection());
    active.replaceCredential = true;
    await expect(worker.extract(reviewInput, signal())).rejects.toMatchObject({
      code: 'sign_in_required',
    });
    expect(prompts).toHaveLength(1);
  });

  it('rejects unexpected tool events and data outside the expected output schema', async () => {
    const { codexReview, active, connection } = await fixture();
    const worker = codexReview.worker(await connection());
    active.includedTool = true;
    await expect(worker.extract(reviewInput, signal())).rejects.toMatchObject({
      code: 'invalid_output',
    });
    active.includedTool = false;
    active.output = '{"notes": [], "unexpected": true}';
    await expect(worker.extract(reviewInput, signal())).rejects.toMatchObject({
      code: 'invalid_output',
    });
  });
});

describe('bounded Codex process', () => {
  const launch = {
    program: process.execPath,
    cwd: tmpdir(),
    env: {},
    signal: signal(),
    timeoutMs: 2_000,
  };

  it('filters the final caller-supplied environment at the process boundary', async () => {
    const report = await runCodexProcess({
      ...launch,
      env: { ...excludedChildEnvironment, CODEX_HOME: '/fixture/codex' },
      args: ['-e', childEnvironmentProbe],
    });
    expect(report.code).toBe(0);
    expect(JSON.parse(report.stdout)).toEqual({ excluded: [], codexHome: '/fixture/codex' });
  });

  it('caps combined process output and kills a timed-out process before resolving', async () => {
    await expect(
      runCodexProcess({
        ...launch,
        args: ['-e', 'process.stdout.write("x".repeat(1024 * 1024));'],
      }),
    ).rejects.toMatchObject({ code: 'invalid_output' });
    await expect(
      runCodexProcess({
        ...launch,
        args: ['-e', 'setInterval(() => {}, 1000);'],
        timeoutMs: 20,
      }),
    ).rejects.toMatchObject({ code: 'timeout' });
  });

  it('kills the subprocess when its caller cancels', async () => {
    const controller = new AbortController();
    const running = runCodexProcess({
      ...launch,
      signal: controller.signal,
      args: ['-e', 'setInterval(() => {}, 1000);'],
    });
    controller.abort();
    await expect(running).rejects.toMatchObject({ code: 'cancelled' });
  });
});
