import { expect, it } from 'vitest';
import {
  parseHookCommand,
  renderHookCommand,
} from '../../src/server/integrations/claudeHooks/command.ts';
import {
  buildWrapper,
  previousCommandOf,
} from '../../src/server/integrations/claudeCapture/wrapper.ts';
it('scopes Electron node mode to the owned hook and round-trips both command formats', () => {
  const node = '/Applications/Orca.app/Contents/MacOS/Orca';
  const script = '/Users/Test User/agent-productivity-hook.mjs';
  const hook = renderHookCommand({ node, script, electron: true });
  expect(hook).toContain('then /usr/bin/env ELECTRON_RUN_AS_NODE=1 "' + node + '"');
  expect(parseHookCommand(hook)).toEqual({ node, script, electron: true });
  expect(parseHookCommand(hook.replace('NODE=1', 'NODE=2'))).toBeNull();
  expect(parseHookCommand(renderHookCommand({ node, script }))).toEqual({ node, script });
  const wrapper = buildWrapper({ node, script, electron: true, previousCommand: 'echo keep' });
  expect(wrapper).toContain('then /usr/bin/env ELECTRON_RUN_AS_NODE=1 ');
  expect(previousCommandOf(wrapper)).toBe('echo keep');
});
