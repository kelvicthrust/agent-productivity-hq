import { Hono } from 'hono';
import { ApiError } from '../../../shared/contracts/errors.ts';
import type { PaseoQuotaService } from '../../services/paseo-quota.ts';
import type { HttpEnv } from '../errors.ts';

export function paseoQuotaRoutes(quota: PaseoQuotaService | undefined): Hono<HttpEnv> {
  const app = new Hono<HttpEnv>();
  const service = () => {
    if (!quota)
      throw new ApiError('not_found', 'Paseo quota reports are unavailable in this session.');
    return quota;
  };
  app.get('/api/paseo-quota', async (c) => c.json(await service().read()));
  app.post('/api/paseo-quota/:provider/check', async (c) => {
    // Only Codex is checked directly; Claude Code's limits come from Paseo or its status line, Antigravity's from Paseo.
    if (c.req.param('provider') !== 'codex')
      throw new ApiError('not_found', 'That provider has no direct quota check here.');
    return c.json(await service().check('codex'));
  });
  return app;
}
