import { describe, expect, it } from 'vitest';
import { setTopLevelMember } from '../../src/server/integrations/claudeHooks/splice.ts';

// The Claude plan limits switch changes only `statusLine` in the owner's settings file: every other byte stays.

const LINE = { type: 'command', command: '/usr/bin/node /hq/claude-statusline.mjs' };

describe('setTopLevelMember', () => {
  it('replaces an existing value where it stands and keeps every other byte', () => {
    const text =
      '{\n  "theme": "dark",  // spacing kept\n  "statusLine": {"type": "command", "command": "echo mine"},\n  "model": "opus"\n}\n'.replace(
        '  // spacing kept',
        '',
      );
    const next = setTopLevelMember(text, 'statusLine', LINE)!;
    expect(JSON.parse(next)).toEqual({ theme: 'dark', statusLine: LINE, model: 'opus' });
    expect(next.startsWith('{\n  "theme": "dark",\n  "statusLine": ')).toBe(true);
    expect(next.endsWith(',\n  "model": "opus"\n}\n')).toBe(true);
  });

  it('adds the key after the last member in the file’s layout, and removes it again exactly', () => {
    const text = '{\n    "theme": "dark"\n}\n';
    const added = setTopLevelMember(text, 'statusLine', LINE)!;
    expect(JSON.parse(added)).toEqual({ theme: 'dark', statusLine: LINE });
    expect(added).toContain('\n    "statusLine": {\n        "type": "command",');
    expect(setTopLevelMember(added, 'statusLine', undefined)).toBe(text);
  });

  it('keeps a byte-order mark, starts a missing file, and reports nothing to change', () => {
    expect(setTopLevelMember('﻿{"a": 1}', 'statusLine', LINE)!.startsWith('﻿{')).toBe(true);
    expect(JSON.parse(setTopLevelMember(null, 'statusLine', LINE)!)).toEqual({ statusLine: LINE });
    expect(setTopLevelMember(null, 'statusLine', undefined)).toBeNull();
    expect(
      setTopLevelMember('{"statusLine": {"type": "command", "command": "x"}}', 'statusLine', {
        type: 'command',
        command: 'x',
      }),
    ).toBeNull();
  });

  it('refuses a file that repeats the key at the top level', () => {
    expect(() =>
      setTopLevelMember('{"statusLine": 1, "statusLine": 2}', 'statusLine', LINE),
    ).toThrow('unsupported_layout');
  });
});
