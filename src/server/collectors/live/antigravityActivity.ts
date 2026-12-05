import { normalizeAntigravityConversationId } from '../../../shared/domain/antigravity-session.ts';
import { createdConversation } from '../antigravity/transcript.ts';
import { asRecord, asString, parseTimestamp } from '../ingest/index.ts';
import type { ProjectedLine } from './claudeActivity.ts';
import type { MachineEvent } from './machine.ts';
import { antigravityToolInfo } from './toolCategory.ts';

// What a live Antigravity CLI transcript line means for the roster (data-and-sources › Live roster (HQ) › The transcript feeds).
// Each line is read through a whitelist and built field by field; the parsed line is not referenced afterwards.
//
// Read: `type`, `status`, `created_at`, `step_index`, and of `tool_calls` each entry's `name` (mapped to a category at once and
// dropped). Only for a completed `GENERIC` row answering a positional `invoke_subagent` call is `content` scanned in memory for
// the runtime's "Created the following subagent:" JSON `conversationId`, keeping only the normalized UUID. Line 0 of a
// `SYSTEM_MESSAGE` may separately be checked by `senderParentHint` for a `sender=<uuid>` lookup hint (never trusted as a parent
// link on its own).
//
// Never read or kept: `content` of prompts/responses/other results, `thinking`, `tool_calls[].args`, `error`, `media`, `model`,
// token counts, or anything else.

export interface AntigravityProjectedLine extends ProjectedLine {
  /** Normalized child conversation UUID when this line is a completed `invoke_subagent` result. */
  claimedChildId: string | null;
}

export interface AntigravityProjector {
  project(line: unknown): AntigravityProjectedLine | null;
  /** Clears pending positional tool-call alignment after an unreadable or overlong line. */
  resetCalls(): void;
}

interface PendingCall {
  id: string;
  invokeSubagent: boolean;
}

const SENDER_HINT = /\bsender=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/i;

/**
 * Untrusted lookup hint from a subagent's initial `SYSTEM_MESSAGE` (`sender=<uuid>`). Never establishes parentage by itself;
 * the feed still requires a verified `invoke_subagent` claim in the named parent's own transcript.
 */
export function senderParentHint(line: unknown): string | null {
  const record = asRecord(line);
  if (record === null || asString(record['type']) !== 'SYSTEM_MESSAGE') return null;
  const content = record['content'];
  if (typeof content !== 'string') return null;
  const match = content.match(SENDER_HINT);
  return match?.[1] ? normalizeAntigravityConversationId(match[1]) : null;
}

/**
 * Projects Antigravity CLI transcript lines into `MachineEvent`s and native `invoke_subagent` child claims.
 * Stateful only in the current step's positional `tool_calls` slots because `GENERIC` rows carry no call ID.
 */
export function createAntigravityProjector(): AntigravityProjector {
  let calls: PendingCall[] = [];
  let answered = 0;
  let expectedStepIndex: number | null = null;
  let sequence = 0;

  const resetCalls = (): void => {
    calls = [];
    answered = 0;
    expectedStepIndex = null;
  };

  return {
    resetCalls,
    project(line: unknown): AntigravityProjectedLine | null {
      const record = asRecord(line);
      if (record === null) {
        resetCalls();
        return null;
      }
      const type = asString(record['type']);
      const status = asString(record['status']);
      const at = parseTimestamp(record['created_at']);
      const events: MachineEvent[] = [];
      let claimedChildId: string | null = null;

      if (type === 'PLANNER_RESPONSE') {
        const rawCalls = record['tool_calls'];
        if (status === 'CANCELED') {
          resetCalls();
          events.push({ kind: 'aborted' });
        } else if (Array.isArray(rawCalls) && rawCalls.length > 0) {
          const hasStepIndex =
            typeof record['step_index'] === 'number' && Number.isInteger(record['step_index']);
          const stepIndex = hasStepIndex ? (record['step_index'] as number) : ++sequence;
          const batchId = `${stepIndex}:${++sequence}`;
          calls = [];
          answered = 0;
          expectedStepIndex = hasStepIndex ? stepIndex + 1 : null;
          for (let index = 0; index < rawCalls.length; index++) {
            const rawCall = asRecord(rawCalls[index]);
            const name = rawCall === null ? null : asString(rawCall['name']);
            const id = `${batchId}:${index}`;
            calls.push({ id, invokeSubagent: name === 'invoke_subagent' });
            const tool = antigravityToolInfo(name);
            events.push({
              kind: 'tool_start',
              id,
              category: tool.category,
              longRunning: tool.longRunning,
              wait: tool.wait,
            });
          }
        } else {
          resetCalls();
          events.push(status === 'DONE' ? { kind: 'turn_end' } : { kind: 'thinking' });
        }
        return { at, cwd: null, events, claimedChildId };
      }

      if (type === 'GENERIC') {
        const rowStepIndex =
          typeof record['step_index'] === 'number' && Number.isInteger(record['step_index'])
            ? (record['step_index'] as number)
            : null;
        const stepContinuous =
          expectedStepIndex === null || rowStepIndex === null || rowStepIndex === expectedStepIndex;
        if (answered < calls.length && stepContinuous) {
          const call = calls[answered++]!;
          if (expectedStepIndex !== null) expectedStepIndex += 1;
          if (status === 'CANCELED') {
            events.push({ kind: 'aborted' });
          } else {
            events.push({ kind: 'tool_end', id: call.id });
            if (call.invokeSubagent && status === 'DONE') {
              const content = record['content'];
              if (typeof content === 'string') claimedChildId = createdConversation(content);
            }
          }
        } else {
          resetCalls();
          events.push(status === 'CANCELED' ? { kind: 'aborted' } : { kind: 'thinking' });
        }
        return { at, cwd: null, events, claimedChildId };
      }

      resetCalls();
      if (type === 'USER_INPUT' || type === 'SYSTEM_MESSAGE') {
        events.push({ kind: 'prompt' });
      } else if (type === 'ERROR_MESSAGE') {
        events.push({ kind: 'error' });
      }
      // `CHECKPOINT` and unrecognized records are bookkeeping (no conversation events).
      return { at, cwd: null, events, claimedChildId };
    },
  };
}
