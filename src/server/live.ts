import { homedir } from 'node:os';
import { join } from 'node:path';
import type { BootDeps } from './boot.ts';
import { createLiveLauncher } from './collectors/chatgpt/live.ts';
import { createLiveGithub } from './collectors/github/live.ts';
import { claudePlan } from './integrations/claudePlan/index.ts';
import { createWorkReviewCodex } from './integrations/workReviewCodex/index.ts';
import { loadConfig } from './lib/config.ts';
import { createNet } from './lib/net.ts';

/** The same live sources and account tools for local and Paseo-managed startup. */
export function liveBootDeps(): BootDeps {
  const home = homedir();
  const env = process.env;
  const github = createLiveGithub();
  return {
    workReviewCodex: createWorkReviewCodex({
      home,
      env,
      stateDir: join(loadConfig(env).dataDir, 'work-review-codex'),
    }),
    workReview: {
      keyring: github.keyring,
      authNet: createNet({ scope: 'work-review-auth' }),
      modelNet: createNet({ scope: 'work-review', timeoutMs: 60_000 }),
    },
    local: { env, home },
    github,
    paseo: {},
    chatgpt: { launch: createLiveLauncher() },
    claude: {
      env,
      home,
      ...(claudePlan && {
        planLimits: {
          readCredential: claudePlan.createReader(),
          net: createNet({ scope: 'claude-plan' }),
        },
      }),
    },
  };
}
