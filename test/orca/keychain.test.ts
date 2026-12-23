import assert from 'node:assert/strict';
import { inspect } from 'node:util';
import { runInNewContext } from 'node:vm';
import { it } from 'vitest';
// @ts-expect-error The stand-alone vendor module ships without TypeScript declarations.
import { Entry } from '../../plugins/orca-agent-productivity/keychain.mjs';
import { childEnvironment } from '../../src/server/lib/child-environment.ts';

const github = ['agent-productivity', 'github-app-user-token'] as const;
const review = ['agent-productivity-work-review', 'af'.repeat(32)] as const;
const secret = 'fixture-only "中文"\n$()\\\u0000';
const ok = (reply: string) => ({ status: 0, signal: null, stdout: Buffer.from(reply + '\n') });
const read = (value: string) => ok(JSON.stringify([0, Buffer.from(value).toString('base64')]));

interface Launch {
  input: string;
  shell: boolean;
  stdio: string[];
  env: Record<string, string>;
}

it('passes only HQ item data on stdin to a fixed interpreter and script', () => {
  const calls: (Omit<Launch, 'input'> & { binary: string; args: string[] })[] = [];
  const requests: unknown[] = [];
  const programs = new Set<string>();
  const run = (binary: string, args: string[], options: Launch) => {
    const { input, ...rest } = options;
    calls.push({ binary, args, ...rest });
    programs.add(args[3]!);
    const request = JSON.parse(input);
    requests.push(request);
    return request.operation === 'get' ? read(secret) : ok('[0]');
  };
  for (const [service, account] of [github, review]) {
    const item = new Entry(service, account, run);
    assert.equal(item.setPassword(secret), undefined);
    assert.equal(item.getPassword(), secret);
    assert.equal(item.deletePassword(), true);
    assert.deepEqual(requests.splice(0), [
      { operation: 'set', service, account, value: secret },
      { operation: 'get', service, account },
      { operation: 'delete', service, account },
    ]);
  }
  assert.equal(calls.length, 6);
  assert.equal(programs.size, 1);
  assert(!inspect(calls, { depth: null }).includes('fixture-only'));
  for (const call of calls) {
    assert.equal(call.binary, '/usr/bin/osascript');
    assert.deepEqual(call.args.slice(0, 3), ['-l', 'JavaScript', '-e']);
    assert.equal(call.args.length, 4);
    assert.equal(call.shell, false);
    assert.deepEqual(call.env, {});
    assert.deepEqual(call.stdio, ['pipe', 'pipe', 'ignore']);
  }
});

it('runs the embedded program against a simulated Security framework', () => {
  const calls: string[] = [];
  let update = -25300;
  let add = 0;
  const run = (_binary: string, args: string[], { input }: Launch) => {
    const identity = (value: unknown) => value;
    const framework = Object.assign(
      (value: unknown) => (value === secret ? { dataUsingEncoding: () => secret } : value),
      {
        NSFileHandle: { fileHandleWithStandardInput: { readDataToEndOfFile: input } },
        NSString: { alloc: { initWithDataEncoding: identity } },
        NSMutableDictionary: {
          alloc: {
            get init() {
              const map = new Map<string, unknown>();
              return Object.assign(map, {
                setObjectForKey: (value: unknown, key: string) => map.set(key, value),
              });
            },
          },
        },
        kSecClass: 'class',
        kSecClassGenericPassword: 'generic',
        kSecAttrService: 'service',
        kSecAttrAccount: 'account',
        kSecReturnData: 'return',
        kSecMatchLimit: 'limit',
        kSecMatchLimitOne: 'one',
        kSecValueData: 'data',
      },
    );
    const scope = { class: 'generic', service: github[0], account: github[1] };
    type Dict = Map<string, unknown>;
    Object.assign(framework, {
      SecItemCopyMatching(query: Dict, out: unknown[]) {
        calls.push('read');
        assert.deepEqual(Object.fromEntries(query), { ...scope, return: true, limit: 'one' });
        out[0] = { base64EncodedStringWithOptions: () => Buffer.from(secret).toString('base64') };
        return 0;
      },
      SecItemUpdate(query: Dict, change: Dict) {
        calls.push('update');
        assert.deepEqual(Object.fromEntries(query), scope);
        assert.deepEqual(Object.fromEntries(change), { data: secret });
        return update;
      },
      SecItemAdd(query: Dict) {
        calls.push('add');
        assert.deepEqual(Object.fromEntries(query), { ...scope, data: secret });
        return add;
      },
      SecItemDelete(query: Dict) {
        calls.push('delete');
        assert.deepEqual(Object.fromEntries(query), scope);
        return -25300;
      },
    });
    return ok(
      runInNewContext(args[3] + '\nrun()', {
        $: framework,
        ObjC: { import: identity, castRefToObject: identity, unwrap: identity },
        Ref: () => [],
      }),
    );
  };
  const entry = new Entry(...github, run);
  entry.setPassword(secret);
  update = 0;
  entry.setPassword(secret);
  assert.equal(entry.getPassword(), secret);
  assert.equal(entry.deletePassword(), false);
  update = -25308; // Locked
  assert.throws(() => entry.setPassword(secret));
  update = -25300;
  add = -25299; // Another writer inserted the item after our miss
  assert.throws(() => entry.setPassword(secret));
  assert.deepEqual(calls, ['update', 'add', 'update', 'read', 'delete', 'update', 'update', 'add']);
});

it('rejects all other targets and malformed secrets before spawning', () => {
  let calls = 0;
  const run = () => {
    calls++;
    return ok('[0]');
  };
  for (const pair of [
    [github[0], review[1]],
    [review[0], github[1]],
    [review[0], review[1].toUpperCase()],
    [review[0], review[1] + '\n'],
    [review[0], review[1].slice(1)],
    [review[0], [review[1]]],
    ['Claude Code-credentials', 'fixture'],
  ]) {
    assert.throws(() => new Entry(...pair, run).getPassword());
  }
  const item = new Entry(...github, run);
  for (const invalid of [null, {}, ['fixture'], '\ud800']) {
    assert.throws(() => item.setPassword(invalid));
  }
  assert.equal(calls, 0);
});

it('maps only errSecItemNotFound to missing and preserves an empty password', () => {
  const missing = new Entry(...github, () => ok('[-25300]'));
  assert.equal(missing.getPassword(), null);
  assert.equal(missing.deletePassword(), false);
  assert.throws(() => missing.setPassword(secret));
  assert.equal(new Entry(...review, () => read('')).getPassword(), '');
});

it('fails closed without leaking diagnostics or retrying ambiguous writes', () => {
  for (const failure of [
    ok('[-25308]'),
    ok('[-25293]'),
    ok('["-25300"]'),
    ok('[-25300,0]'),
    ok('[0,null]'),
    ok('[0,"/w=="]'), // Invalid UTF-8
    ok('[0,"AB=="]'), // Noncanonical base64
    ok('[0,"!!!"]'),
    ok('[0, "YQ==", 1]'),
    ok('[]'),
    ok('[0]\n[0]'),
    ok(secret),
    { ...ok('[-25300]'), status: 1, stderr: Buffer.from(secret) },
    { ...ok('[0]'), error: new Error(secret) },
    { ...ok('[0]'), signal: 'SIGTERM' },
    null,
    new Error(secret),
  ]) {
    let calls = 0;
    const item = new Entry(...review, () => {
      calls++;
      if (failure instanceof Error) throw failure;
      return failure;
    });
    for (const attempt of [
      () => item.getPassword(),
      () => item.setPassword(secret),
      () => item.deletePassword(),
    ]) {
      assert.throws(attempt, (error) => {
        assert(error instanceof Error);
        assert.equal(error.message, 'Keychain unavailable');
        assert(!inspect(error).includes('fixture-only'));
        return true;
      });
    }
    assert.equal(calls, 3);
  }
  assert.throws(() => new Entry(...github, () => ok('[0]')).getPassword());
  assert.throws(() => new Entry(...github, () => read(secret)).deletePassword());
});

it('removes Electron node mode from ordinary children without mutating the parent', () => {
  const env = { PATH: '/usr/bin', ELECTRON_RUN_AS_NODE: '1', GEMINI_API_KEY: 'fixture' };
  assert.deepEqual(childEnvironment(env), { PATH: '/usr/bin' });
  assert.equal(env.ELECTRON_RUN_AS_NODE, '1');
});
