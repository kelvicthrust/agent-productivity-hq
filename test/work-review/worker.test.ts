import { describe, expect, it, vi } from 'vitest';
import type { ModelRequest } from '../../src/server/services/work-review/responses.ts';
import {
  createWorkReviewWorker,
  MAX_WORK_REVIEW_PREPARED_BYTES,
  MAX_WORK_REVIEW_PREPARED_ITEMS,
  MAX_WORK_REVIEW_PREPARED_SESSIONS,
  type WorkReviewPreparedInput,
  type WorkReviewPreparedItem,
  type WorkReviewPreparedResult,
} from '../../src/server/services/work-review/worker.ts';

const input = {
  date: '2026-11-24',
  title: 'Example work',
  turns: [
    {
      role: 'user' as const,
      text: 'Please simplify the report controls before we share the prototype.',
    },
    {
      role: 'assistant' as const,
      text: 'I removed three duplicate filters and verified the report.',
    },
  ],
};
const summary = {
  startDate: '2026-11-23',
  endDate: '2026-11-24',
  items: [
    { id: 'a', kind: 'shipped' as const, text: 'Report filters', group: 'report' },
    {
      id: 'b',
      kind: 'progress' as const,
      text: 'I tried a clearer filter layout.',
      group: 'report',
    },
  ],
};
const signal = new AbortController().signal;

describe('Work Review model output', () => {
  it('passes only approved text fields and accepts short progress and open notes', async () => {
    const notes = [
      { kind: 'progress', text: 'I simplified reporting by consolidating the filters.' },
      { kind: 'open', text: 'I still need to share the prototype.' },
    ];
    const runModel = vi.fn(async () => JSON.stringify({ notes }));
    const worker = createWorkReviewWorker({ runModel });
    const credential = 'sk-proj-' + 'A'.repeat(36);
    const result = await worker.extract(
      {
        ...input,
        turns: [
          ...input.turns,
          { role: 'assistant', text: `Use the token ${credential} when publishing.` },
        ],
      },
      signal,
    );
    expect(result).toEqual(notes);
    const call = runModel.mock.calls[0];
    expect(JSON.stringify(call)).not.toContain(credential);
    expect(JSON.stringify(call)).toContain('simplify the report controls');
  });

  it.each([
    { kind: 'progress', text: input.turns[1]?.text ?? '' },
    {
      kind: 'progress',
      text: 'I agreed to simplify the report controls before we share the prototype.',
    },
    { kind: 'open', text: 'I should use sk-' + 'z'.repeat(32) + '.' },
    { kind: 'shipped', text: 'I merged the report.' },
  ])('rejects copied, credential-bearing or misclassified notes', async (note) => {
    const worker = createWorkReviewWorker({
      runModel: async () => JSON.stringify({ notes: [note] }),
    });
    await expect(worker.extract(input, signal)).rejects.toMatchObject({ code: 'invalid_output' });
  });

  it('checks summary references against the supplied item and category', async () => {
    const result = {
      headline: 'I made the reporting workflow clearer.',
      ids: ['a', 'b'],
      bullets: [{ kind: 'shipped', text: 'I simplified report filters.', ids: ['a'] }],
    };
    const runModel = vi.fn(async () => JSON.stringify(result));
    const worker = createWorkReviewWorker({ runModel });
    await expect(worker.summarize(summary, signal)).resolves.toEqual(result);
    runModel.mockResolvedValueOnce(
      JSON.stringify({
        ...result,
        bullets: [{ kind: 'shipped', text: 'I simplified report filters.', ids: ['b'] }],
      }),
    );
    await expect(worker.summarize(summary, signal)).rejects.toMatchObject({
      code: 'invalid_output',
    });
    runModel.mockResolvedValueOnce(JSON.stringify({ ...result, ids: ['invented'] }));
    await expect(worker.summarize(summary, signal)).rejects.toMatchObject({
      code: 'invalid_output',
    });
  });

  it('allows cautious topic evidence from a recorded title alone', async () => {
    const notes = [{ kind: 'progress', text: 'I focused on reporting for narrow screens.' }];
    const runModel = vi.fn(async () => JSON.stringify({ notes }));
    const worker = createWorkReviewWorker({ runModel });
    const titleOnly = { date: input.date, title: 'Mobile report layout', turns: [] };
    await expect(worker.extract(titleOnly, signal)).resolves.toEqual(notes);
    runModel.mockResolvedValueOnce(
      JSON.stringify({
        notes: [{ kind: 'open', text: 'I still need to complete mobile reports.' }],
      }),
    );
    await expect(worker.extract(titleOnly, signal)).rejects.toMatchObject({
      code: 'invalid_output',
    });
  });

  it('gives team merges their own evidence category and rejects personal attribution', async () => {
    const runModel = vi.fn(async () =>
      JSON.stringify({ headline: 'I improved the report builder.', ids: ['a'], bullets: [] }),
    );
    const worker = createWorkReviewWorker({ runModel });
    await worker.summarize(
      {
        ...summary,
        items: [
          ...summary.items,
          { id: 'c', kind: 'team', text: 'Team contribution', group: 'report' },
        ],
      },
      signal,
    );
    expect(JSON.stringify(runModel.mock.calls[0])).toContain('Team contribution');

    const team = [{ id: 'c', kind: 'team' as const, text: 'Team contribution', group: 'report' }];
    runModel.mockResolvedValueOnce(
      JSON.stringify({ headline: 'I merged the fix.', ids: ['c'], bullets: [] }),
    );
    const period = { startDate: '2026-11-23', endDate: '2026-11-24', items: team };
    await expect(worker.summarize(period, signal)).rejects.toMatchObject({
      code: 'invalid_output',
    });
    runModel.mockResolvedValueOnce(
      JSON.stringify({
        headline: 'The team merged the fix.',
        ids: ['c'],
        bullets: [{ kind: 'team', text: 'Other contributors shipped the fix.', ids: ['c'] }],
      }),
    );
    await expect(worker.summarize(period, signal)).resolves.toMatchObject({
      headline: 'The team merged the fix.',
      bullets: [{ kind: 'team' }],
    });
  });

  it('keeps oversized or cancelled input out of the worker', async () => {
    const runModel = vi.fn(async () => '{"notes":[]}');
    const worker = createWorkReviewWorker({ runModel });
    const tooLarge = { ...input, turns: [{ role: 'user' as const, text: 'x'.repeat(300_000) }] };
    await expect(worker.extract(tooLarge, signal)).rejects.toMatchObject({ code: 'invalid_input' });
    await expect(worker.extract(input, AbortSignal.abort())).rejects.toMatchObject({
      code: 'cancelled',
    });
    expect(runModel).not.toHaveBeenCalled();
  });
});

const prepared: WorkReviewPreparedInput = {
  startDate: summary.startDate,
  endDate: summary.endDate,
  items: [
    {
      id: 'github:example:42',
      kind: 'shipped',
      text: 'Consolidate report filters',
      date: summary.startDate,
      group: 'example/report',
    },
    { ...input, id: 'session:example:24', kind: 'session', group: 'example/report' },
    {
      id: 'github:example:43',
      kind: 'team',
      text: 'Restore spreadsheet download',
      date: summary.startDate,
      group: 'example/report',
    },
    {
      ...input,
      id: 'session:title:24',
      kind: 'session',
      group: 'example/mobile',
      title: 'Mobile report layout',
      turns: [],
    },
  ],
};

const preparedOutput: WorkReviewPreparedResult = {
  summary: {
    headline: 'I streamlined the reporting filters.',
    ids: ['wr_1', 'wr_2'],
    bullets: [
      { kind: 'shipped', text: 'I shipped simpler filters.', ids: ['wr_1'] },
      { kind: 'open', text: 'I still need to circulate the preview.', ids: ['wr_2'] },
      { kind: 'team', text: 'The team restored spreadsheet downloads.', ids: ['wr_3'] },
      { kind: 'progress', text: 'I focused on small-screen reporting.', ids: ['wr_4'] },
    ],
  },
  notes: [
    {
      id: 'wr_2',
      notes: [
        { kind: 'open', text: 'I still need to circulate the preview.' },
        { kind: 'progress', text: 'I simplified the filters in the preview.' },
      ],
    },
    { id: 'wr_4', notes: [{ kind: 'progress', text: 'I focused on small-screen reporting.' }] },
  ],
};

describe('Writing a Work Review from prepared evidence', () => {
  it('keeps a cited review when optional notes and their dependent claims fail validation', async () => {
    const runModel = vi.fn(async () =>
      JSON.stringify({
        summary: {
          ...preparedOutput.summary,
          headline: 'I shipped simpler filters.',
          ids: ['wr_1'],
        },
        notes: [
          { id: 'wr_2', notes: [{ kind: 'progress', text: input.turns[1]!.text }] },
          preparedOutput.notes[1],
        ],
      }),
    );
    const { write } = createWorkReviewWorker({ runModel });
    const result = await write!(prepared, signal);
    expect(result.summary?.bullets.map(({ kind }) => kind)).toEqual([
      'shipped',
      'team',
      'progress',
    ]);
    expect(result.notes.map(({ id }) => id)).toEqual(['session:title:24']);
    expect(result.omissions).toEqual({ noteGroups: 1, claims: 1 });
    expect(runModel).toHaveBeenCalledOnce();
  });

  it('makes one structured call using opaque IDs and returns local IDs for claims and notes', async () => {
    const runModel = vi.fn<(request: ModelRequest) => Promise<string>>(async () =>
      JSON.stringify(preparedOutput),
    );
    const { write } = createWorkReviewWorker({ runModel });
    const credential = 'sk-proj-' + 'Z'.repeat(32);
    const items = prepared.items.map((item) =>
      item.id === 'session:example:24' && item.kind === 'session'
        ? { ...item, turns: [...item.turns, { role: 'assistant' as const, text: credential }] }
        : item,
    );
    const result = await write!({ ...prepared, items }, signal);
    expect(runModel).toHaveBeenCalledTimes(1);
    const call = runModel.mock.calls[0]![0];
    expect(call.outputSchema).toMatchObject({ type: 'object', additionalProperties: false });
    expect(JSON.parse(call.input)).toMatchObject({
      startDate: prepared.startDate,
      endDate: prepared.endDate,
      items: [
        { id: 'wr_1', group: 'wg_1', date: summary.startDate, kind: 'shipped' },
        { id: 'wr_2', group: 'wg_1', date: input.date, kind: 'session', turns: input.turns },
        { id: 'wr_3', group: 'wg_1', date: summary.startDate, kind: 'team' },
        { id: 'wr_4', group: 'wg_2', date: input.date, kind: 'session', turns: [] },
      ],
    });
    expect(call.input).not.toMatch(/github:example|session:example|example\/report|sk-proj-/);
    expect(result.summary?.ids).toEqual(['github:example:42', 'session:example:24']);
    expect(result.summary?.bullets.map(({ ids }) => ids)).toEqual([
      ['github:example:42'],
      ['session:example:24'],
      ['github:example:43'],
      ['session:title:24'],
    ]);
    expect(result.notes.map(({ id }) => id)).toEqual(['session:example:24', 'session:title:24']);
  });

  it.each([
    ['unknown source', { kind: 'shipped', text: 'I shipped simpler filters.', ids: ['wrong'] }],
    [
      'duplicate citation',
      { kind: 'shipped', text: 'I shipped simpler filters.', ids: ['wr_1', 'wr_1'] },
    ],
    ['wrong author', { kind: 'team', text: 'I restored spreadsheet downloads.', ids: ['wr_3'] }],
    ['wrong kind', { kind: 'shipped', text: 'I restored spreadsheet downloads.', ids: ['wr_3'] }],
    [
      'shipping from a session',
      { kind: 'shipped', text: 'I shipped simpler filters.', ids: ['wr_2'] },
    ],
    [
      'open from a title',
      { kind: 'open', text: 'I still need to implement mobile reports.', ids: ['wr_4'] },
    ],
    [
      'completion from a title',
      { kind: 'progress', text: 'I implemented mobile reports.', ids: ['wr_4'] },
    ],
    [
      'completion in a title topic',
      { kind: 'progress', text: 'I focused on the mobile layout and completed it.', ids: ['wr_4'] },
    ],
    [
      'a finished state claimed in a title topic',
      {
        kind: 'progress',
        text: 'I focused on the mobile layout, which is now complete.',
        ids: ['wr_4'],
      },
    ],
    ['copied excerpt', { kind: 'progress', text: input.turns[1]!.text, ids: ['wr_2'] }],
    ['credential', { kind: 'open', text: 'I need sk-' + 'z'.repeat(32) + '.', ids: ['wr_2'] }],
    ['opaque ID in prose', { kind: 'open', text: 'I need to finish wr_2.', ids: ['wr_2'] }],
  ])('omits a claim with %s', async (_reason, bullet) => {
    const { write } = createWorkReviewWorker({
      runModel: async () =>
        JSON.stringify({
          ...preparedOutput,
          summary: { ...preparedOutput.summary, bullets: [bullet] },
        }),
    });
    await expect(write!(prepared, signal)).resolves.toMatchObject({
      summary: { headline: preparedOutput.summary!.headline, bullets: [] },
      omissions: { noteGroups: 0, claims: 1 },
    });
  });

  it.each([
    ['missing notes for a cited session', preparedOutput.notes.slice(1), ['session:title:24'], 0],
    [
      'a duplicate note record',
      [...preparedOutput.notes, preparedOutput.notes[0]],
      ['session:title:24'],
      2,
    ],
    ['a record for an unknown session', [{ id: 'wr_8', notes: [] }], [], 1],
    [
      'a record for a PR',
      [{ id: 'wr_1', notes: [] }, ...preparedOutput.notes],
      ['session:example:24', 'session:title:24'],
      1,
    ],
    [
      'over two notes',
      [
        {
          id: 'wr_2',
          notes: [
            ...preparedOutput.notes[0]!.notes,
            { kind: 'progress', text: 'I narrowed the prototype scope.' },
          ],
        },
        preparedOutput.notes[1],
      ],
      ['session:title:24'],
      1,
    ],
    [
      'a title-only note claiming open work',
      [
        preparedOutput.notes[0],
        {
          id: 'wr_4',
          notes: [{ kind: 'open', text: 'I still need to implement mobile reports.' }],
        },
      ],
      ['session:example:24'],
      1,
    ],
  ])(
    'keeps only validated note groups when the draft contains %s',
    async (_reason, notes, ids, noteGroups) => {
      const { write } = createWorkReviewWorker({
        runModel: async () => JSON.stringify({ ...preparedOutput, notes }),
      });
      const result = await write!(prepared, signal);
      expect(result.notes.map(({ id }) => id)).toEqual(ids);
      expect(result.omissions?.noteGroups).toBe(noteGroups);
      expect(result.summary?.headline).toBeTruthy();
      const claims = [result.summary!.ids, ...result.summary!.bullets.map(({ ids }) => ids)];
      for (const id of ['session:example:24', 'session:title:24']) {
        if (!ids.includes(id)) expect(claims.flat()).not.toContain(id);
      }
    },
  );

  it('replaces a headline with incompatible citations with a validated bullet', async () => {
    const runModel = vi.fn(async () => JSON.stringify(preparedOutput));
    const { write } = createWorkReviewWorker({ runModel });
    const headline = preparedOutput.summary!;
    for (const ids of [
      ['wr_1', 'wr_3'],
      ['wr_2', 'wr_4'],
      ['wr_2', 'wr_2'],
    ]) {
      runModel.mockResolvedValueOnce(
        JSON.stringify({
          ...preparedOutput,
          summary: { ...headline, ids },
        }),
      );
      const result = await write!(prepared, signal);
      expect(result.summary).toMatchObject({
        headline: headline.bullets[0]!.text,
        ids: ['github:example:42'],
      });
      expect(result.summary?.bullets.map(({ text }) => text)).not.toContain(
        headline.bullets[0]!.text,
      );
      expect(result.omissions).toEqual({ noteGroups: 0, claims: 1 });
    }
  });

  it('fails when invalid notes leave no supported headline or bullet', async () => {
    const { write } = createWorkReviewWorker({
      runModel: async () =>
        JSON.stringify({
          summary: {
            headline: 'I completed the mobile layout.',
            ids: ['wr_4'],
            bullets: [{ kind: 'open', text: 'I still need to confirm the layout.', ids: ['wr_4'] }],
          },
          notes: [{ id: 'wr_4', notes: [{ kind: 'open', text: 'I need to verify the layout.' }] }],
        }),
    });
    await expect(write!(prepared, signal)).rejects.toMatchObject({
      code: 'invalid_output',
      outputIssue: 'session_notes',
    });
  });

  it('limits cached topic notes to topic claims', async () => {
    const runModel = vi.fn(async () =>
      JSON.stringify({
        summary: { headline: 'I focused on reporting layout.', ids: ['wr_1'], bullets: [] },
        notes: [],
      }),
    );
    const { write } = createWorkReviewWorker({ runModel });
    const onlyTopic: WorkReviewPreparedInput = {
      ...prepared,
      items: [
        {
          id: 'cached-topic',
          group: 'reporting',
          date: input.date,
          kind: 'progress',
          text: 'I focused on the mobile report layout.',
        },
      ],
    };
    await expect(write!(onlyTopic, signal)).resolves.toMatchObject({
      summary: { ids: ['cached-topic'] },
    });
    runModel.mockResolvedValueOnce(
      JSON.stringify({
        summary: { headline: 'I finished the report layout.', ids: ['wr_1'], bullets: [] },
        notes: [],
      }),
    );
    await expect(write!(onlyTopic, signal)).rejects.toMatchObject({ code: 'invalid_output' });
  });

  it('accepts an empty result after explicit session evaluation with no reportable work', async () => {
    const runModel = vi.fn(async () => JSON.stringify({ summary: null, notes: [] }));
    const { write } = createWorkReviewWorker({ runModel });
    await expect(write!({ ...prepared, items: [] }, signal)).resolves.toEqual({
      summary: null,
      notes: [],
    });
    expect(runModel).not.toHaveBeenCalled();
    await expect(write!(prepared, signal)).rejects.toMatchObject({ code: 'invalid_output' });

    const onlySession = { ...prepared, items: [prepared.items[1]!] };
    await expect(write!(onlySession, signal)).rejects.toMatchObject({ code: 'invalid_output' });
    runModel.mockResolvedValueOnce(
      JSON.stringify({ summary: null, notes: [{ id: 'wr_1', notes: [] }] }),
    );
    await expect(write!(onlySession, signal)).resolves.toEqual({
      summary: null,
      notes: [{ id: 'session:example:24', notes: [] }],
    });
  });

  it('rejects oversized, duplicated, out-of-scope and cancelled requests before contacting a model', async () => {
    const runModel = vi.fn(async () => JSON.stringify(preparedOutput));
    const { write } = createWorkReviewWorker({ runModel });
    const pr = prepared.items[0]!;
    const session = prepared.items[1]!;
    const repeated = (item: WorkReviewPreparedItem, count: number) =>
      Array.from({ length: count }, (_, index) => ({ ...item, id: String(index) }));
    const invalid: WorkReviewPreparedItem[][] = [
      [{ ...pr, kind: 'shipped', text: 'ü'.repeat(MAX_WORK_REVIEW_PREPARED_BYTES / 2) }],
      repeated(pr, MAX_WORK_REVIEW_PREPARED_ITEMS + 1),
      repeated(session, MAX_WORK_REVIEW_PREPARED_SESSIONS + 1),
      [pr, pr],
      [{ ...pr, date: '2026-11-30' }],
    ];
    for (const items of invalid) {
      await expect(write!({ ...prepared, items }, signal)).rejects.toMatchObject({
        code: 'invalid_input',
      });
    }
    await expect(write!(prepared, AbortSignal.abort())).rejects.toMatchObject({
      code: 'cancelled',
    });
    expect(runModel).not.toHaveBeenCalled();
  });
});
