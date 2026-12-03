import type { NetFetch } from '../../collectors/github/ports.ts';
import {
  WorkReviewAuthError,
  type WorkReviewAuth,
} from '../../integrations/workReviewAuth/index.ts';
import type { WorkReviewProviderPort } from './service.ts';
import { createWorkReviewWorker, WorkReviewWorkerError, type WorkReviewWorker } from './worker.ts';

export interface WorkReviewCodexPort {
  status(
    signal?: AbortSignal,
  ): Promise<
    | { status: 'connected'; connectionId: string }
    | { status: 'sign_in_required' | 'unsupported' | 'unavailable' }
  >;
  worker(connectionId: string): WorkReviewWorker;
  manualWorker?(): Promise<WorkReviewWorker>;
  invalidateStatus?(): void;
  observeTiming?(listener: (phase: string, elapsedMs: number) => void): void;
}

export function sourcesReviewProvider(
  codex: WorkReviewCodexPort,
  allowed: () => boolean,
): WorkReviewProviderPort {
  const disconnected = {
    status: 'disconnected',
    account: null,
    message: 'Connect ChatGPT in Sources & repos to generate a Work Review.',
  } as const;
  const checkConnection = () => {
    if (!allowed()) throw new WorkReviewWorkerError('sign_in_required');
  };
  const manualWorker = codex.manualWorker;
  function protect(worker: WorkReviewWorker): WorkReviewWorker {
    const write = worker.write;
    return {
      extract(input, signal) {
        checkConnection();
        return worker.extract(input, signal);
      },
      summarize(input, signal) {
        checkConnection();
        return worker.summarize(input, signal);
      },
      ...(write && {
        write(input, signal) {
          checkConnection();
          return write(input, signal);
        },
      }),
    };
  }
  return {
    provider: 'chatgpt',
    source: 'sources',
    invalidate: () => codex.invalidateStatus?.(),
    async read() {
      if (!allowed()) return { account: disconnected, connectionId: null };
      const result = await codex.status();
      if (!allowed() || result.status === 'sign_in_required')
        return { account: disconnected, connectionId: null };
      if (result.status === 'connected')
        return {
          account: { status: 'connected', account: null, message: null },
          connectionId: result.connectionId,
        };
      const message =
        result.status === 'unsupported'
          ? 'This Codex installation cannot generate a Work Review with its current configuration.'
          : 'Couldn’t check whether the existing Codex sign-in supports Work Review. Try again.';
      return { account: { status: 'unavailable', account: null, message }, connectionId: null };
    },
    worker(connectionId) {
      return protect(codex.worker(connectionId));
    },
    ...(manualWorker && {
      async manualWorker() {
        return allowed() ? protect(await manualWorker()) : undefined;
      },
    }),
  };
}

export function legacyReviewProvider(auth: WorkReviewAuth, net: NetFetch): WorkReviewProviderPort {
  return {
    provider: 'chatgpt',
    source: 'legacy',
    async read() {
      const account = auth.status();
      return {
        account,
        connectionId: account.status === 'connected' ? (auth.connectionId?.() ?? null) : null,
      };
    },
    worker(connectionId) {
      const checkConnection = () => {
        if (auth.connectionId?.() !== connectionId) throw new WorkReviewAuthError();
      };
      return createWorkReviewWorker({
        net,
        async accessToken(signal) {
          checkConnection();
          const token = await auth.accessToken(signal);
          checkConnection();
          return token;
        },
        invalidateAccessToken: (token) => auth.invalidateAccessToken(token),
      });
    },
  };
}
