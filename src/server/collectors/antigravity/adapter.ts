import { opendir, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { setImmediate } from 'node:timers/promises';
import { normalizeAntigravityConversationId } from '../../../shared/domain/antigravity-session.ts';
import { RETENTION_DAYS } from '../../../shared/domain/coverage.ts';
import { addDays, todayIn, utcBounds } from '../../../shared/domain/periods.ts';
import {
  activitySnapshots,
  clearActivitySnapshot,
  linkAntigravitySubagents,
  markActivitySnapshotsStale,
  replaceActivitySnapshot,
  summarizeActivity,
} from '../../db/queries/antigravity.ts';
import { classifyFsError } from '../ingest/errors.ts';
import type { SourceAdapter } from '../types.ts';
import { MAX_DIRECTORY_ENTRIES, transcriptPath } from './discovery.ts';
import {
  readCounters,
  readSnapshot,
  readSubagentClaims,
  type CliCounterRecord,
} from './transcript.ts';

const HISTORY_RETAINED =
  'Some Antigravity CLI activity could not be verified. Earlier activity was kept.';

/** Read the known CLI transcripts. The adapter never starts a runtime or opens another provider file. */
export function createAntigravityAdapter(home: string, timezone: string): SourceAdapter {
  return {
    id: 'antigravity',
    async refresh({ db, now, progress }) {
      const previous = activitySnapshots(db);
      const paths: string[] = [];
      let root: string | null = null;
      let incomplete = false;
      try {
        root = join(await realpath(home), '.gemini', 'antigravity-cli', 'brain');
        if ((await realpath(root)) !== root)
          throw new Error('Expected the canonical CLI directory.');
        const entries = await opendir(root);
        let inspected = 0;
        for await (const entry of entries) {
          if (++inspected > MAX_DIRECTORY_ENTRIES) {
            incomplete = true;
            break;
          }
          if (
            entry.isDirectory() &&
            normalizeAntigravityConversationId(entry.name) === entry.name
          ) {
            paths.push(entry.name);
          }
        }
      } catch (error) {
        const { kind } = classifyFsError(error);
        markActivitySnapshotsStale(db, [...previous.values()]);
        if (kind === 'notfound' && previous.size === 0) {
          return { result: 'skipped', message: 'No local Antigravity CLI history found.' };
        }
        return { result: 'failed', status: kind, errorDetail: HISTORY_RETAINED };
      }

      const at = now();
      const cutoff = utcBounds(addDays(todayIn(at, timezone), -RETENTION_DAYS), timezone).start;
      let imported = 0;
      let duplicatesSkipped = 0;
      let verified = 0;
      let unreadable = 0;
      const stale: number[] = [];
      const claims = new Map<string, string[]>();
      if (paths.length > 0) progress({ done: 0, total: paths.length });
      for (const [index, id] of paths.entries()) {
        await setImmediate();
        const path = transcriptPath(join(root, id));
        const existing = previous.get(id);
        previous.delete(id);
        let events: CliCounterRecord[] | undefined;
        try {
          const bytes = readSnapshot(path);
          const records = readCounters(bytes, { requireRecognizedEmpty: true });
          if (new Set(records.map(({ step }) => step)).size !== records.length) {
            throw new Error('Ambiguous Antigravity activity steps.');
          }
          events = records;
          const children = readSubagentClaims(bytes);
          if (children.length > 0) claims.set(id, children);
        } catch (error) {
          if (existing !== undefined || classifyFsError(error).kind !== 'notfound') unreadable++;
        }
        if (events) {
          let started = events[0]?.at;
          for (const event of events) started = Math.min(started ?? event.at, event.at);
          const retained = events.filter((event) => event.at >= cutoff);
          if (started !== undefined && retained.length > 0) {
            const changed = replaceActivitySnapshot(db, id, retained, started, at);
            if (!changed) duplicatesSkipped++;
            else if (existing === undefined) imported++;
          } else if (existing !== undefined) {
            clearActivitySnapshot(db, existing, at);
          }
          verified++;
        } else if (existing !== undefined) {
          stale.push(existing);
        }
        progress({ done: index + 1, total: paths.length });
      }
      linkAntigravitySubagents(db, claims);
      markActivitySnapshotsStale(db, [...stale, ...previous.values()]);
      unreadable += previous.size + Number(incomplete);
      if (verified === 0 && unreadable === 0) {
        return { result: 'skipped', message: 'No dated Antigravity CLI activity found.' };
      }
      const { oldest } = summarizeActivity(db);
      return {
        result: unreadable === 0 ? 'succeeded' : verified > 0 ? 'partial' : 'failed',
        imported,
        duplicatesSkipped,
        unreadable,
        oldestEventAt: oldest,
        ...(unreadable > 0 && { message: HISTORY_RETAINED, errorDetail: HISTORY_RETAINED }),
      };
    },
  };
}
