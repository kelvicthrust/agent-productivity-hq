import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { setMeta } from '../../../src/server/db/queries/meta.ts';
import { saveWorkNotes } from '../../../src/server/db/queries/work-review.ts';
import {
  collectWorkReviewEvidence,
  preparedWorkNoteKey,
} from '../../../src/server/services/work-review/evidence.ts';
import { prepareWorkReview } from '../../../src/server/services/work-review/prepared.ts';
import type { Scope } from '../../../src/shared/contracts/common.ts';
import { dateInZone } from '../../../src/shared/domain/periods.ts';
import { NOW, TZ, memoryDb, tempDir } from '../helpers.ts';
import { addEvent, addRepo, addSession, at } from '../usage/helpers.ts';

const repo = 'example/desk';
const other = 'example/second';
const first = '2026-11-02';
const last = '2026-11-04';
const scope: Scope = {
  start: first,
  end: '2026-11-30',
  gran: 'day',
  repos: [],
  provider: 'all',
  author: 'all',
  timezone: TZ,
};

describe('prepared Work Review evidence', () => {
  it('keeps merges with unknown authorship out of personal and team claims', async () => {
    const db = memoryDb();
    try {
      addRepo(db, repo);
      const insertPr = db.prepare(
        `INSERT INTO pull_request (node_id, repo_id, number, title, url, author_login, merged_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const [number, author] of [
        [1, 'owner'],
        [2, 'teammate'],
        [3, null],
      ] as const)
        insertPr.run(
          `pr-${number}`,
          repo,
          number,
          `Update ${number}`,
          'https://github.com',
          author,
          at(first),
        );
      const prepare = () =>
        prepareWorkReview(
          db,
          scope,
          collectWorkReviewEvidence(db, scope, NOW),
          undefined,
          new AbortController().signal,
        );
      const disconnected = await prepare();
      expect(disconnected.input.items).toEqual([]);
      expect(disconnected.omitted).toBe(false);
      expect(disconnected.coverage).toContain(
        'Author attribution was unavailable for 3 merged pull requests.',
      );
      setMeta(db, 'github_login', 'Owner');
      const connected = await prepare();
      expect(connected.input.items).toMatchObject([
        { kind: 'shipped', text: 'Update 1' },
        { kind: 'team', text: 'Update 2' },
      ]);
      expect(connected.coverage).toContain(
        'Author attribution was unavailable for 1 merged pull request.',
      );
      expect(connected.omitted).toBe(false);
    } finally {
      db.close();
    }
  });

  it('caches empty notes only after an eligible pair and keeps budget-limited notes out of the cache', async () => {
    const db = memoryDb();
    const home = tempDir();
    const root = join(home, '.codex', 'sessions');
    mkdirSync(root, { recursive: true });
    try {
      addRepo(db, repo);
      const timestamp = new Date(at(first)).toISOString();
      const message = (role: 'user' | 'assistant', text: string) => ({
        timestamp,
        type: 'response_item',
        payload: {
          type: 'message',
          role,
          content: [{ type: role === 'user' ? 'input_text' : 'output_text', text }],
        },
      });
      for (const id of [1, 2, 3]) {
        const psid = `evidence-session-${id}`;
        addSession(db, { id, repo, psid, startedAt: at(first) });
        addEvent(db, { session: id, at: at(first) });
        const path = join(root, `${psid}.jsonl`);
        const lines: unknown[] = [
          { type: 'session_meta', payload: { id: psid } },
          message('user', 'Review the export flow.'),
          message(
            'assistant',
            id === 2 ? 'password: synthetic phrase' : 'The formatter keeps headers intact.',
          ),
        ];
        if (id === 3)
          lines.push({ type: 'tool_result', payload: { output: 'x'.repeat(2 * 1024 * 1024) } });
        const data = Buffer.from(`${lines.map((line) => JSON.stringify(line)).join('\n')}\n`);
        writeFileSync(path, data);
        db.prepare(
          `INSERT INTO source_file (id, source_id, path, size, mtime_ms, head_hash, read_offset, state)
           VALUES (?, 'codex', ?, ?, ?, ?, ?, 'ok')`,
        ).run(
          id,
          path,
          data.length,
          at(first),
          createHash('sha256').update(data.subarray(0, 4096)).digest('hex'),
          data.length,
        );
      }
      db.exec('UPDATE usage_event SET source_file_id = session_id');
      const evidence = collectWorkReviewEvidence(db, scope, NOW);
      const prepared = await prepareWorkReview(
        db,
        scope,
        evidence,
        { home, env: {} },
        new AbortController().signal,
      );
      expect(
        [...prepared.fresh.values()].map(({ unit, cacheable, cacheEmpty }) => [
          unit.sessionId,
          cacheable,
          cacheEmpty,
        ]),
      ).toEqual([
        [1, true, true],
        [2, true, false],
        [3, false, false],
      ]);
      expect(prepared.coverage).toContain(
        'Transcript excerpts hit evidence limits for 1 session-day.',
      );
      expect(JSON.stringify(prepared.input)).not.toContain('synthetic phrase');
    } finally {
      db.close();
    }
  });

  it('is reproducible under input reorder and covers representative dates and repos within all writer caps', async () => {
    const db = memoryDb();
    try {
      addRepo(db, repo);
      addRepo(db, other);
      setMeta(db, 'github_login', 'owner');
      const insertPr = db.prepare(
        `INSERT INTO pull_request (node_id, repo_id, number, title, url, author_login, merged_at)
         VALUES (?, ?, ?, ?, ?, 'other', ?)`,
      );
      for (let id = 1; id <= 72; id++) {
        const day = id > 68 ? last : first;
        const repository = id > 68 ? other : repo;
        insertPr.run(
          `private-pr-${id}`,
          repository,
          id,
          `Update ${id}: ${'界'.repeat(220)}`,
          'https://github.com',
          at(day),
        );
      }
      for (let id = 1; id <= 30; id++) {
        const day = id > 24 ? last : first;
        addSession(db, {
          id,
          repo: id > 24 ? other : repo,
          name: `Research changeset ${id}`,
          startedAt: at(day),
        });
        addEvent(db, { session: id, at: at(day) });
      }
      const evidence = collectWorkReviewEvidence(db, scope, NOW);
      const signal = new AbortController().signal;
      const review = await prepareWorkReview(db, scope, evidence, undefined, signal);
      const reordered = await prepareWorkReview(
        db,
        scope,
        {
          ...evidence,
          prs: [...evidence.prs].reverse(),
          sessionDays: [...evidence.sessionDays].reverse(),
        },
        undefined,
        signal,
      );
      expect(reordered.input).toEqual(review.input);
      expect(review.input.endDate).toBe(dateInZone(NOW, TZ));
      expect(review.input.items.length).toBeLessThanOrEqual(48);
      expect(Buffer.byteLength(JSON.stringify(review.input))).toBeLessThanOrEqual(24 * 1024);
      expect(review.fresh.size).toBe(12);
      expect(
        [...review.fresh.values()].every(({ partial, cacheEmpty }) => partial && !cacheEmpty),
      ).toBe(true);
      expect(
        review.input.items.every(({ id, group }) => /^e\d{4}$/.test(id) && /^g\d{4}$/.test(group)),
      ).toBe(true);
      expect(JSON.stringify(review.input)).not.toMatch(/private-pr|example\/desk/);
      const citations = [...review.sources.values()].flat();
      expect(new Set(citations.map(({ date }) => date))).toEqual(new Set([first, last]));
      expect(new Set(citations.map(({ repo }) => repo))).toEqual(new Set([repo, other]));
      expect(review.omitted).toBe(true);
      expect(review.coverage).toContain('Excerpts were missing or incomplete for 30 session-days.');
    } finally {
      db.close();
    }
  });

  it('uses complete versioned and regular cache notes before title-only fallbacks and deduplicates exact group repeats', async () => {
    const db = memoryDb();
    try {
      addRepo(db, repo);
      for (const id of [1, 2, 3, 4]) {
        addSession(db, {
          id,
          repo,
          name: `Title-only fallback ${id}`,
          kind: id === 3 ? 'child' : 'root',
          parent: id === 3 ? 2 : null,
          startedAt: at(first),
        });
        addEvent(db, { session: id, at: at(first) });
      }
      const evidence = collectWorkReviewEvidence(db, scope, NOW);
      for (const unit of evidence.sessionDays) {
        const { cacheKey, fingerprint, sourceHash, sessionId } = unit;
        if (sessionId === 1) {
          saveWorkNotes(db, cacheKey, fingerprint, sourceHash, at(first), [], true);
          saveWorkNotes(
            db,
            preparedWorkNoteKey(cacheKey),
            fingerprint,
            sourceHash,
            at(first),
            [],
            false,
          );
        } else if (sessionId !== 4) {
          saveWorkNotes(
            db,
            cacheKey,
            fingerprint,
            sourceHash,
            at(first),
            [{ kind: 'progress', text: 'I explored the export flow.' }],
            false,
          );
        }
      }
      const prepared = await prepareWorkReview(
        db,
        scope,
        evidence,
        undefined,
        new AbortController().signal,
      );
      expect(prepared.input.items).toMatchObject([
        { kind: 'progress', text: 'I explored the export flow.' },
        { kind: 'session', title: 'Title-only fallback 4', turns: [] },
      ]);
      expect(prepared.fresh.size).toBe(1);
      expect(prepared.omitted).toBe(true);
      expect(prepared.coverage).toContain('Excerpts were missing or incomplete for 1 session-day.');
    } finally {
      db.close();
    }
  });
});
