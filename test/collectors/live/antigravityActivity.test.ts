import { describe, expect, it } from 'vitest';
import {
  createAntigravityProjector,
  senderParentHint,
} from '../../../src/server/collectors/live/antigravityActivity.ts';
import { createSessionMachine } from '../../../src/server/collectors/live/machine.ts';
import {
  FINISHED_VISIBLE_MS,
  PERMISSION_GUESS_MS,
  QUIET_IDLE_MS,
} from '../../../src/server/collectors/live/heuristics.ts';
import { SENTINELS } from './lines.ts';

const T0 = Date.parse('2026-12-04T12:00:00Z');
const iso = (offsetMs: number) => new Date(T0 + offsetMs).toISOString();

describe('Antigravity CLI line projection', () => {
  it('maps user/system prompts, tool categories, positional results, running background tools, and turn end', () => {
    const projector = createAntigravityProjector();
    const machine = createSessionMachine();

    const feed = (row: unknown) => {
      const projected = projector.project(row);
      expect(projected).not.toBeNull();
      machine.apply(projected!.events, projected!.at ?? T0);
      return projected!;
    };

    feed({
      step_index: 0,
      type: 'USER_INPUT',
      source: 'USER_EXPLICIT',
      status: 'DONE',
      created_at: iso(0),
      content: SENTINELS[0],
    });
    expect(machine.evaluate(T0 + 1_000)).toMatchObject({ state: 'working', activity: 'thinking' });

    feed({
      step_index: 1,
      type: 'PLANNER_RESPONSE',
      source: 'MODEL',
      status: 'DONE',
      created_at: iso(2_000),
      thinking: SENTINELS[1],
      tool_calls: [
        { name: 'read_file', args: { Path: SENTINELS[2] } },
        { name: 'run_command', args: { CommandLine: SENTINELS[3] } },
      ],
    });
    expect(machine.evaluate(T0 + 3_000)).toMatchObject({ state: 'working', activity: 'command' });

    // First GENERIC completes read_file; run_command stays pending and long-running (no false permission guess).
    feed({
      step_index: 2,
      type: 'GENERIC',
      source: 'MODEL',
      status: 'DONE',
      created_at: iso(4_000),
      content: SENTINELS[4],
    });
    expect(machine.evaluate(T0 + 4_000 + PERMISSION_GUESS_MS + 5_000)).toMatchObject({
      state: 'working',
      activity: 'command',
    });

    // Backgrounded run_command writes GENERIC with status RUNNING, completing the step for the model.
    feed({
      step_index: 3,
      type: 'GENERIC',
      source: 'MODEL',
      status: 'RUNNING',
      created_at: iso(25_000),
      content: SENTINELS[5],
    });
    expect(machine.evaluate(T0 + 26_000)).toMatchObject({ state: 'working', activity: 'thinking' });

    // PLANNER_RESPONSE DONE without tool_calls ends the turn.
    feed({
      step_index: 4,
      type: 'PLANNER_RESPONSE',
      source: 'MODEL',
      status: 'DONE',
      created_at: iso(30_000),
      content: SENTINELS[6],
    });
    expect(machine.evaluate(T0 + 35_000)).toMatchObject({ state: 'finished', activity: 'none' });
    expect(machine.evaluate(T0 + 30_000 + FINISHED_VISIBLE_MS)).toMatchObject({
      state: 'idle',
      activity: 'none',
    });

    // SYSTEM_MESSAGE wakes the conversation (also row 0 of subagents).
    feed({
      step_index: 5,
      type: 'SYSTEM_MESSAGE',
      source: 'SYSTEM',
      status: 'DONE',
      created_at: iso(120_000),
      content: SENTINELS[7],
    });
    expect(machine.evaluate(T0 + 121_000)).toMatchObject({
      state: 'working',
      activity: 'thinking',
    });
  });

  it('infers waiting for ask_question immediately and for stalled non-long-running tools after PERMISSION_GUESS_MS', () => {
    const projector = createAntigravityProjector();
    const machine = createSessionMachine();

    const ask = projector.project({
      step_index: 0,
      type: 'PLANNER_RESPONSE',
      source: 'MODEL',
      status: 'DONE',
      created_at: iso(0),
      tool_calls: [{ name: 'ask_question', args: { questions: [{ question: SENTINELS[0] }] } }],
    })!;
    machine.apply(ask.events, ask.at!);
    expect(machine.evaluate(T0 + 500)).toMatchObject({
      state: 'waiting',
      waitReason: 'question',
      activity: 'none',
    });

    const answered = projector.project({
      step_index: 1,
      type: 'GENERIC',
      source: 'MODEL',
      status: 'DONE',
      created_at: iso(2_000),
      content: SENTINELS[1],
    })!;
    machine.apply(answered.events, answered.at!);
    expect(machine.evaluate(T0 + 2_500)).toMatchObject({ state: 'working', activity: 'thinking' });

    const edit = projector.project({
      step_index: 2,
      type: 'PLANNER_RESPONSE',
      source: 'MODEL',
      status: 'DONE',
      created_at: iso(5_000),
      tool_calls: [{ name: 'edit_file', args: { Path: '/tmp/a' } }],
    })!;
    machine.apply(edit.events, edit.at!);
    expect(machine.evaluate(T0 + 5_000 + PERMISSION_GUESS_MS - 1)).toMatchObject({
      state: 'working',
      activity: 'editing',
    });
    expect(machine.evaluate(T0 + 5_000 + PERMISSION_GUESS_MS)).toMatchObject({
      state: 'waiting',
      waitReason: 'permission',
    });
  });

  it('maps CANCELED to idle (aborted), ERROR_MESSAGE to error, and CHECKPOINT as bookkeeping', () => {
    const projector = createAntigravityProjector();
    const machine = createSessionMachine();

    const p1 = projector.project({
      step_index: 0,
      type: 'PLANNER_RESPONSE',
      status: 'DONE',
      created_at: iso(0),
      tool_calls: [{ name: 'run_command' }],
    })!;
    machine.apply(p1.events, p1.at!);
    const c1 = projector.project({
      step_index: 1,
      type: 'GENERIC',
      status: 'CANCELED',
      created_at: iso(5_000),
      content: SENTINELS[0],
    })!;
    machine.apply(c1.events, c1.at!);
    expect(machine.evaluate(T0 + 6_000)).toMatchObject({ state: 'idle' });

    const p2 = projector.project({
      step_index: 2,
      type: 'PLANNER_RESPONSE',
      status: 'CANCELED',
      created_at: iso(10_000),
      tool_calls: [{ name: 'read_file' }],
    })!;
    machine.apply(p2.events, p2.at!);
    expect(machine.evaluate(T0 + 11_000)).toMatchObject({ state: 'idle' });

    const err = projector.project({
      step_index: 3,
      type: 'ERROR_MESSAGE',
      status: 'DONE',
      created_at: iso(12_000),
      error: SENTINELS[1],
    })!;
    machine.apply(err.events, err.at!);
    expect(machine.evaluate(T0 + 13_000)).toMatchObject({ state: 'error' });

    const prompt = projector.project({
      step_index: 4,
      type: 'USER_INPUT',
      status: 'DONE',
      created_at: iso(20_000),
      content: SENTINELS[2],
    })!;
    machine.apply(prompt.events, prompt.at!);
    const ckpt = projector.project({
      step_index: 5,
      type: 'CHECKPOINT',
      status: 'DONE',
      created_at: iso(20_000 + QUIET_IDLE_MS),
      content: SENTINELS[3],
    })!;
    expect(ckpt.events).toEqual([]);
    machine.apply(ckpt.events, ckpt.at!);
    // Bookkeeping does not reset quiet-idle elapsed time.
    expect(machine.evaluate(T0 + 20_000 + QUIET_IDLE_MS)).toMatchObject({ state: 'idle' });
  });

  it('extracts invoke_subagent claims positionally and drops all other content', () => {
    const childId = 'fded7be4-d600-4423-b4b6-3c3205df1c71';
    const projector = createAntigravityProjector();
    const call = projector.project({
      step_index: 10,
      type: 'PLANNER_RESPONSE',
      status: 'DONE',
      created_at: iso(0),
      tool_calls: [
        { name: 'update_steps', args: { steps: [] } },
        { name: 'invoke_subagent', args: { Prompt: SENTINELS[0], Role: 'Researcher' } },
      ],
    })!;
    expect(call.claimedChildId).toBeNull();

    // First GENERIC answers update_steps; even if its content mentions the marker it is NOT invoke_subagent.
    const first = projector.project({
      step_index: 11,
      type: 'GENERIC',
      status: 'DONE',
      created_at: iso(1_000),
      content: `Created the following subagent:\n{"conversationId":"${childId}"}`,
    })!;
    expect(first.claimedChildId).toBeNull();

    // Second GENERIC answers invoke_subagent.
    const second = projector.project({
      step_index: 12,
      type: 'GENERIC',
      status: 'DONE',
      created_at: iso(2_000),
      content: `Created the following subagent:\n{"conversationId":"${childId.toUpperCase()}","extra":"${SENTINELS[1]}"}`,
    })!;
    expect(second.claimedChildId).toBe(childId);

    const serialized = JSON.stringify({ call, first, second });
    for (const sentinel of SENTINELS.slice(0, 2)) expect(serialized).not.toContain(sentinel);
  });

  it('keeps the second tool result aligned when the first result is canceled', () => {
    const childId = 'fded7be4-d600-4423-b4b6-3c3205df1c71';
    const projector = createAntigravityProjector();
    projector.project({
      step_index: 10,
      type: 'PLANNER_RESPONSE',
      status: 'DONE',
      created_at: iso(0),
      tool_calls: [{ name: 'read_file' }, { name: 'invoke_subagent' }],
    });
    expect(
      projector.project({
        step_index: 11,
        type: 'GENERIC',
        status: 'CANCELED',
        created_at: iso(1_000),
      })?.claimedChildId,
    ).toBeNull();
    expect(
      projector.project({
        step_index: 12,
        type: 'GENERIC',
        status: 'DONE',
        created_at: iso(2_000),
        content: `Created the following subagent:\n{"conversationId":"${childId}"}`,
      })?.claimedChildId,
    ).toBe(childId);
  });

  it('does not attribute a tool result to invoke_subagent when a skipped step breaks alignment', () => {
    const childId = 'fded7be4-d600-4423-b4b6-3c3205df1c71';
    const projector = createAntigravityProjector();
    projector.project({
      step_index: 10,
      type: 'PLANNER_RESPONSE',
      status: 'DONE',
      created_at: iso(0),
      tool_calls: [{ name: 'invoke_subagent' }, { name: 'read_file' }],
    });
    expect(
      projector.project({
        step_index: 12,
        type: 'GENERIC',
        status: 'DONE',
        created_at: iso(2_000),
        content: `Created the following subagent:\n{"conversationId":"${childId}"}`,
      })?.claimedChildId,
    ).toBeNull();
  });

  it('clears positional alignment on resetCalls and extracts untrusted senderParentHint only from SYSTEM_MESSAGE', () => {
    const parentId = '3db10800-5fb8-463e-9d6f-dd4f7f2893d6';
    const childId = 'fded7be4-d600-4423-b4b6-3c3205df1c71';
    const projector = createAntigravityProjector();
    projector.project({
      step_index: 1,
      type: 'PLANNER_RESPONSE',
      status: 'DONE',
      created_at: iso(0),
      tool_calls: [{ name: 'invoke_subagent' }],
    });
    projector.resetCalls();
    const afterReset = projector.project({
      step_index: 2,
      type: 'GENERIC',
      status: 'DONE',
      created_at: iso(1_000),
      content: `Created the following subagent:\n{"conversationId":"${childId}"}`,
    })!;
    expect(afterReset.claimedChildId).toBeNull();

    expect(
      senderParentHint({
        type: 'SYSTEM_MESSAGE',
        content: `[Message] timestamp=2026-12-04T12:02:26Z sender=${parentId.toUpperCase()} content=hi`,
      }),
    ).toBe(parentId);
    expect(
      senderParentHint({
        type: 'USER_INPUT',
        content: `sender=${parentId}`,
      }),
    ).toBeNull();
  });
});
