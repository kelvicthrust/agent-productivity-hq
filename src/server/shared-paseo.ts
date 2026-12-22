import { Hono } from 'hono';
import type { PaseoClientLike } from './collectors/paseo/agents.ts';
import { openPaseoClient, openPaseoLiveClient } from './collectors/paseo/open.ts';
import type { BootDeps } from './boot.ts';
import type { HttpEnv } from './http/errors.ts';
import { paseoBootDeps, type PaseoRead } from './paseo-native.ts';
import type { HqService } from './services/hq/service.ts';
import { unavailableRoster } from './services/hq/service.ts';

export interface SharedClaims {
  browserEnabled(): boolean;
  active(): boolean;
  /** The same function for one authenticated adapter's lifetime. Never reused across connections. */
  paseoRead(): PaseoRead | undefined;
}

/** Each listing, including pagination, belongs to the connection it opened with. A late page
 * cannot be stored or retried on a replacement. Discovery uses the same batch opener. */
export function sharedPaseoSource(claims: SharedClaims, deps: BootDeps, generation: () => number) {
  function borrowed() {
    const read = claims.paseoRead();
    if (!read) return;
    const verify = () => {
      if (claims.paseoRead() !== read) throw new Error('Paseo connection closed.');
    };
    return paseoBootDeps(async (request) => {
      verify();
      const reply = await read(request);
      verify();
      return reply;
    });
  }

  // As in regular boot, only explicit local source configuration enables the real SDK.
  const unavailable = () => {
    throw new Error('No local Paseo connection.');
  };
  const batch = deps.paseo ? (deps.paseo.open ?? openPaseoClient) : unavailable;
  const live = deps.hq?.open ?? (deps.paseo ? openPaseoLiveClient : unavailable);
  return {
    paseo: {
      ...deps.paseo,
      async open(url: string): Promise<PaseoClientLike> {
        // Local SDK clients have no connection identity. An attach followed by a detach
        // still invalidates any outstanding work from the earlier local source.
        const source = generation();
        const client = await (borrowed()?.paseo?.open ?? batch)(url);
        const verify = () => {
          if (generation() !== source) throw new Error('Paseo connection closed.');
        };
        async function current<T>(operation: () => Promise<T>): Promise<T> {
          verify();
          try {
            return await operation();
          } finally {
            verify();
          }
        }
        return {
          connect: () => current(() => client.connect()),
          agents: { list: (options) => current(() => client.agents.list(options)) },
          close: () => client.close(),
        };
      },
    },
    hq: {
      ...deps.hq,
      open: (url: string) => (borrowed()?.hq?.open ?? live)(url),
    },
    paseoUsage: async () => {
      const read = borrowed()?.paseoUsage;
      if (!read) throw new Error('Paseo connection closed.');
      return read();
    },
  };
}

/** The same demand gate and memo serve both apps. Never reuse a roster across a connection
 * change, even if an outstanding snapshot finishes before the old feeders have stopped. */
export function sharedRoster(
  hq: HqService & { stop(): Promise<void> },
  claims: SharedClaims,
  now: () => number,
) {
  let stopping = Promise.resolve();
  const forApp = (managed: boolean): HqService => ({
    close: hq.close,
    async snapshot() {
      const current = stopping;
      await current;
      if (current !== stopping || !claims.active()) return unavailableRoster(now());
      const roster = await hq.snapshot();
      if (current !== stopping || !claims.active()) return unavailableRoster(now());
      if (!managed) {
        for (const agent of roster.agents) delete agent.paseoAgentId;
      }
      return roster;
    },
  });
  return {
    standalone: forApp(false),
    managed: forApp(true),
    stop() {
      stopping = hq.stop();
    },
  };
}

/** A managed request and any reply belong to the same authenticated Paseo connection.
 * A remote share is additionally bound to the connection which opened it. */
export function connectionApp(app: Hono<HttpEnv>, claims: SharedClaims, owner?: PaseoRead) {
  const guarded = new Hono<HttpEnv>();
  guarded.all('*', async (c) => {
    const read = claims.paseoRead();
    if (!read || (owner && owner !== read)) return c.body(null, 503);
    const response = await app.request(c.req.raw);
    return claims.paseoRead() === read ? response : c.body(null, 503);
  });
  return guarded;
}
