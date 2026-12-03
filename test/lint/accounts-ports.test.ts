import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// Claude credential reads and its outbound address each stay behind one port. The legacy removal flow
// remains separate, and account percentages do not reach session, link, or repository data.

const ROOT = join(import.meta.dirname, '../..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? sourceFiles(path) : [path];
  });
}

const files = sourceFiles(join(ROOT, 'src'))
  .filter((path) => /\.(ts|tsx|mjs)$/.test(path))
  .map((path) => ({ path: relative(ROOT, path), text: readFileSync(path, 'utf8') }));

const where = (pattern: RegExp): string[] =>
  files.filter(({ text }) => pattern.test(text)).map(({ path }) => path);

describe('Claude plan usage and ChatGPT: what the code may not do', () => {
  it('never contacts Anthropic for Claude plan limits: they come from Claude Code’s status line', () => {
    expect(where(/https?:\/\/api\.anthropic\.com/i)).toEqual([]);
    expect(where(/oauth-2025-04-20|\/api\/oauth\/usage/)).toEqual([]);
  });

  it('never reads Claude Code’s credential store', () => {
    expect(where(/\.credentials\.json|Claude Code-credentials/i)).toEqual([]);
    expect(where(/find-generic-password|\bsecurity\s+find/)).toEqual([]);
    expect(where(/@napi-rs\/keyring/)).toEqual(['src/server/collectors/github/live.ts']);
  });

  it('names Claude Code’s settings files only inside integrations/claudeCapture and, for the owner’s opt-in hooks switch, integrations/claudeHooks', () => {
    const named = where(/settings\.local\.json|['"`/]settings\.json/);
    expect(
      named.filter(
        (path) =>
          !path.startsWith('src/server/integrations/claudeCapture/') &&
          !path.startsWith('src/server/integrations/claudeHooks/'),
      ),
    ).toEqual([]);
  });

  it('limits program launches to the account, review and Claude status-line adapters', () => {
    const spawns = where(/\bspawn\(/);
    expect(spawns).toEqual([
      'src/server/collectors/chatgpt/live.ts',
      'src/server/integrations/claudeCapture/assets/claude-statusline.mjs',
      'src/server/integrations/workReviewCodex/process.ts',
    ]);
  });

  it('has no account percentage in the contracts of a series, a repo row, a session or a link', () => {
    for (const name of ['series', 'overview', 'prs', 'usage']) {
      const text = readFileSync(join(ROOT, `src/shared/contracts/${name}.ts`), 'utf8');
      expect(text, name).not.toMatch(/usedPercent|used_percentage|rateLimits/);
    }
  });
});
