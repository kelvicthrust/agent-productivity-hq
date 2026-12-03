import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  claudePlanProfile,
  createClaudePlanCredentialReader,
  securityKeychain,
} from '../../src/server/integrations/claudePlan/credentials.ts';

// Claude Code's sign-in is read with Apple's `security` tool, as Claude Code and Paseo read it, so macOS does not ask the owner to
// approve this app: the account-specific item first, then the item without an account that older Claude Code versions saved.

const TOKEN = `sk-ant-oat01-${'a'.repeat(40)}`;
const NOW = 1_800_000_000_000;
const saved = JSON.stringify({
  claudeAiOauth: { accessToken: TOKEN, expiresAt: NOW + 3_600_000 },
});

type SecurityExit = Error & { code?: number | string };
const { execFile } = vi.hoisted(() => ({
  execFile:
    vi.fn<
      (
        program: string,
        args: string[],
        options: { shell?: boolean },
        callback: (error: SecurityExit | null, stdout: string) => void,
      ) => void
    >(),
}));
vi.mock('node:child_process', () => ({ execFile }));
afterEach(() => {
  execFile.mockReset();
});

describe('reading Claude Code’s sign-in with the security tool', () => {
  it('uses the fixed binary without a shell and reads the legacy item after exit 44', async () => {
    execFile
      .mockImplementationOnce((_program, _args, _options, done) =>
        done(Object.assign(new Error('Item not found'), { code: 44 }), ''),
      )
      .mockImplementationOnce((_program, _args, _options, done) => done(null, `${saved}\n`));
    const profile = claudePlanProfile({ USER: 'work.user-1' }, '/Users/owner', 'darwin')!;
    const file = vi.fn(async () => null);
    const read = createClaudePlanCredentialReader({ platform: 'darwin', file });

    expect(await read(profile, NOW)).toEqual({ state: 'ok', accessToken: TOKEN });
    expect(file).not.toHaveBeenCalled();
    expect(
      execFile.mock.calls.map(([program, args, options]) => [
        program,
        args,
        options.shell ?? false,
      ]),
    ).toEqual([
      [
        '/usr/bin/security',
        ['find-generic-password', '-a', 'work.user-1', '-s', 'Claude Code-credentials', '-w'],
        false,
      ],
      [
        '/usr/bin/security',
        ['find-generic-password', '-s', 'Claude Code-credentials', '-w'],
        false,
      ],
    ]);
  });

  it('does not fall back to another credential when the security tool refuses the lookup', async () => {
    execFile.mockImplementationOnce((_program, _args, _options, done) =>
      done(Object.assign(new Error('Access denied'), { code: 51 }), saved),
    );
    const profile = claudePlanProfile({ USER: 'owner' }, '/Users/owner', 'darwin')!;
    const file = vi.fn(async () => saved);
    const read = createClaudePlanCredentialReader({ platform: 'darwin', file });

    expect(await read(profile, NOW)).toEqual({ state: 'credential_denied' });
    expect(execFile).toHaveBeenCalledTimes(1);
    expect(file).not.toHaveBeenCalled();
  });

  it('asks for the account-specific item, then the item without an account', async () => {
    const calls: (readonly string[])[] = [];
    const read = securityKeychain(async (args) => {
      calls.push(args);
      return args.includes('-a') ? null : saved;
    });
    expect(await read('Claude Code-credentials', 'kelvin')).toBe(saved);
    expect(calls).toEqual([
      ['find-generic-password', '-a', 'kelvin', '-s', 'Claude Code-credentials', '-w'],
      ['find-generic-password', '-s', 'Claude Code-credentials', '-w'],
    ]);
  });

  it('stops at the account-specific item when it exists', async () => {
    let count = 0;
    const read = securityKeychain(async () => {
      count += 1;
      return saved;
    });
    expect(await read('Claude Code-credentials', 'kelvin')).toBe(saved);
    expect(count).toBe(1);
  });

  it('turns the saved sign-in into a usable token, a missing one into signed out, and a refusal into denied', async () => {
    const profile = claudePlanProfile({ USER: 'kelvin' }, '/Users/kelvin', 'darwin')!;
    const reader = (keychain: (service: string, account: string) => Promise<string | null>) =>
      createClaudePlanCredentialReader({ platform: 'darwin', keychain, file: async () => null });
    expect(await reader(securityKeychain(async () => saved))(profile, NOW)).toEqual({
      state: 'ok',
      accessToken: TOKEN,
    });
    expect(await reader(securityKeychain(async () => null))(profile, NOW)).toEqual({
      state: 'signed_out',
    });
    expect(
      await reader(
        securityKeychain(async () => {
          throw new Error('denied');
        }),
      )(profile, NOW),
    ).toEqual({ state: 'credential_denied' });
  });
});
