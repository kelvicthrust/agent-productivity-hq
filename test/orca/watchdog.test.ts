import { execFileSync, fork } from 'node:child_process';
import { once } from 'node:events';
import { constants, copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';

// On Darwin, inheriting the listening socket as stdio can clear O_NONBLOCK
// on every copy of it. Bun's HTTP accept loop then hangs on the first request.
// Exercise the real guard with a process that prints a synthetic Serve URL only.
it.runIf(process.platform === 'darwin')(
  'keeps the shared listener nonblocking when Serve becomes ready',
  async () => {
    const dir = mkdtempSync(join(tmpdir(), 'hq-orca-guard-'));
    const server = createServer();
    const authority = 'viewer.example.ts.net:44691';
    try {
      const plugin = 'plugins/orca-agent-productivity';
      copyFileSync(join(plugin, 'node-executable.ts'), join(dir, 'node-executable.ts'));
      const fake = join(dir, 'fake-serve');
      writeFileSync(fake, `#!/bin/sh\necho https://${authority}\nexec /bin/sleep 10\n`, {
        mode: 0o700,
      });
      const source = readFileSync(join(plugin, 'private-route.ts'), 'utf8');
      const cli = '/Applications/Tailscale.app/Contents/MacOS/Tailscale';
      expect(source).toContain(cli);
      const file = join(dir, 'private-route.ts');
      writeFileSync(file, source.replaceAll(cli, fake));
      server.listen(0, '127.0.0.1');
      await once(server, 'listening');
      const address = server.address();
      if (!address || typeof address === 'string') throw Error('Missing listener');
      const fd = (server as typeof server & { _handle: { fd: number } })._handle.fd;
      const target = 'http://127.0.0.1:' + address.port;
      const child = fork(file, ['--hq-private-serve', 'a'.repeat(36), target, authority], {
        cwd: dir,
        env: { HOME: dir },
        execArgv: [],
        stdio: ['ignore', 'ignore', 'ignore', 'ipc', fd],
        timeout: 7000,
      });
      const exit = once(child, 'exit');
      try {
        await once(child, 'message', { signal: AbortSignal.timeout(4000) });
        const flags = execFileSync(
          '/usr/sbin/lsof',
          ['-nP', '-p', String(process.pid), '-a', '-d', String(fd), '-FfG'],
          { encoding: 'utf8', timeout: 2000 },
        );
        const mask = flags.match(/^G(0x[0-9a-f]+)/im)?.[1];
        expect(mask).toBeDefined();
        expect(Number(mask) & constants.O_NONBLOCK).toBe(constants.O_NONBLOCK);
      } finally {
        if (child.connected) child.disconnect();
        expect(await exit).toEqual([0, null]);
      }
    } finally {
      server.close();
      rmSync(dir, { recursive: true, force: true });
    }
  },
  12000,
);
