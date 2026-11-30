import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { ApiError } from '../../../shared/contracts/errors.ts';
import {
  WorkReviewConnectRequest,
  WorkReviewDisconnectRequest,
} from '../../../shared/contracts/work-review.ts';
import {
  WorkReviewAuthError,
  workReviewAccountUnavailable,
  type WorkReviewAuth,
} from '../../integrations/workReviewAuth/index.ts';
import type { Db } from '../../db/open.ts';
import { readSetupState } from '../../db/queries/setup.ts';
import type { WorkReviewService } from '../../services/work-review/service.ts';
import type { HttpEnv } from '../errors.ts';

const limit = bodyLimit({
  maxSize: 1024,
  onError() {
    throw new ApiError('invalid_input', 'The Work Review sign-in request is too large.');
  },
});

function demand(auth: WorkReviewAuth | undefined): WorkReviewAuth {
  if (!auth) throw new ApiError('upstream_unavailable', workReviewAccountUnavailable.message!);
  return auth;
}

function authorizationError(error: unknown): never {
  if (error instanceof WorkReviewAuthError)
    throw new ApiError('upstream_unavailable', error.message);
  throw error;
}

export function workReviewAccountRoutes(
  db: Db,
  auth: WorkReviewAuth | undefined,
  review: Pick<
    WorkReviewService,
    'getAccount' | 'prepareSignIn' | 'whileChangingAccount' | 'disconnect'
  >,
  useSources: boolean,
) {
  const app = new Hono<HttpEnv>();
  async function status() {
    const combined = await review.getAccount();
    if (combined) return { ...combined, legacyGrant: auth?.hasGrant?.() ?? false };
    return auth?.status() ?? workReviewAccountUnavailable;
  }
  app.get('/api/work-review/account', async (c) => c.json(await status()));
  app.post('/api/work-review/account/connect', limit, async (c) => {
    const input = WorkReviewConnectRequest.safeParse(await c.req.json().catch(() => null));
    if (!input.success) throw new ApiError('invalid_input', 'Use the Work Review sign-in control.');
    if (!readSetupState(db).complete)
      throw new ApiError('invalid_input', 'Finish setup before connecting Work Review.');
    if (useSources) throw new ApiError('invalid_input', 'Connect ChatGPT in Sources & repos.');
    const account = demand(auth);
    try {
      const newProfile = input.data.newProfile === true;
      const connect = () => account.connect(newProfile, () => review.prepareSignIn(newProfile));
      return c.json(newProfile ? await review.whileChangingAccount(connect) : await connect());
    } catch (error) {
      authorizationError(error);
    }
  });
  app.post('/api/work-review/account/disconnect', limit, async (c) => {
    const input = WorkReviewDisconnectRequest.safeParse(await c.req.json().catch(() => null));
    if (!input.success)
      throw new ApiError('invalid_input', 'Use the Work Review sign-out control.');
    const account = demand(auth);
    try {
      const result = await review.whileChangingAccount(() =>
        account.disconnect(() => review.disconnect()),
      );
      return c.json(result);
    } catch (error) {
      authorizationError(error);
    }
  });
  return app;
}
