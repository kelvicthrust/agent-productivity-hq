import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { createWorkReviewCodex } from '../src/server/integrations/workReviewCodex/index.ts';
import { runCodexProcess } from '../src/server/integrations/workReviewCodex/process.ts';

// Times the Codex launches Work Review makes before the model call, against the real Codex on this Mac. It never starts
// a model run, so nothing is sent to OpenAI. Each `status()` check performs the startup probe and the account
// inspection that every generation performs first. Compare a fresh state folder per check (cold) with the reusable
// template (warm). Usage: node scripts/measure-work-review-codex.ts [checks-per-mode]

const checks = Math.max(1, Number(process.argv[2] ?? 3) || 3);

async function measure(label: string, stateDir: string | undefined) {
  let launches = 0;
  const codex = createWorkReviewCodex({
    home: homedir(),
    ...(stateDir ? { stateDir } : {}),
    runProcess: (options) => {
      launches += 1;
      return runCodexProcess(options);
    },
  });
  const phases: string[] = [];
  codex.observeTiming((phase, elapsedMs) => phases.push(`${phase}=${elapsedMs}ms`));
  for (let index = 1; index <= checks; index += 1) {
    phases.length = 0;
    launches = 0;
    const started = performance.now();
    codex.invalidateStatus();
    const result = await codex.status();
    const total = Math.round(performance.now() - started);
    console.log(
      `${label} #${index}: ${result.status} total=${total}ms launches=${launches} ${phases.join(' ')}`,
    );
  }
}

console.log('cold: no reusable state folder');
await measure('cold', undefined);

const stateDir = await mkdtemp(join(tmpdir(), 'hq-measure-'));
try {
  console.log('warm: first check seeds the template, later checks copy it');
  await measure('warm', join(stateDir, 'work-review-codex'));
  console.log(`template: ${(await readdir(join(stateDir, 'work-review-codex'))).join(', ')}`);
} finally {
  await rm(stateDir, { recursive: true, force: true });
}
