import { describe, expect, it } from 'vitest';
import {
  claudePlanProfile,
  createClaudePlanCredentialReader,
  securityKeychain,
} from '../../src/server/integrations/claudePlan/credentials.ts';

// Claude Code's sign-in is read with Apple's `security` tool, as Claude Code and Paseo read it, so macOS does not ask the owner to
// approve this app: the account-specific item first, then the item without an account that older Claude Code versions saved.

const TOKEN = `sk-ant-oat01-${'a'.repeat(40)}`;
const saved = JSON.stringify({
  claudeAiOauth: { accessToken: TOKEN, expiresAt: Date.now() + 3_600_000 },
});

describe('reading Claude Code’s sign-in with the security tool', () => {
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
    expect(await reader(securityKeychain(async () => saved))(profile, Date.now())).toEqual({
      state: 'ok',
      accessToken: TOKEN,
    });
    expect(await reader(securityKeychain(async () => null))(profile, Date.now())).toEqual({
      state: 'signed_out',
    });
    expect(
      await reader(
        securityKeychain(async () => {
          throw new Error('denied');
        }),
      )(profile, Date.now()),
    ).toEqual({ state: 'credential_denied' });
  });
});
