import { useId } from 'react';
import type { HqAgent, HqOrcaAgent } from '../../../shared/contracts/hq';
import { Buddy } from '../../components/Buddy';
import { Icon } from '../../components/Icon';
import { statusAppearance } from '../../components/StatusTag';
import { cx } from '../../lib/cx';
import { dotJoin } from '../../lib/format';
import { HQ_COPY, elapsed, providerName } from './copy';
import { BUDDY_KIND, type RosterAgent } from './Roster';

// What Orca on the selected Mac reports (universal Orca only), laid over the roster: an exactly matched agent is named in its
// own row, and every other one is listed apart. A listed one is not a session and counts in no total.

type OrcaState = HqOrcaAgent['state'];

export const ORCA_COPY = {
  title: 'Orca activity',
  partial: 'Some Orca activity may be missing.',
  state: { working: 'Working', blocked: 'Blocked', waiting: 'Needs you', done: 'Done' },
} as const;

/** Lower comes first: what needs the owner, then what is running. */
const URGENCY: Record<OrcaState, number> = { blocked: 0, waiting: 0, working: 1, done: 2 };

/** Orca's name and place for the agent, and its state only where HQ had merely inferred one. An error is never covered. */
function withOrca(agent: HqAgent, orca: HqOrcaAgent): RosterAgent {
  const named: RosterAgent = {
    ...agent,
    title: orca.title ?? agent.title,
    workspace: orca.workspace,
    orcaWorkspace: orca.workspace,
  };
  if (agent.confidence !== 'inferred' || agent.state === 'error' || orca.state === 'done') {
    return named;
  }
  const state = orca.state === 'working' ? 'working' : 'waiting';
  // Orca confirms the wait. A permission prompt guessed from transcript silence remains unverified.
  if (state === agent.state) {
    return {
      ...named,
      confidence: 'reported',
      waitReason: agent.waitReason === 'permission' ? null : agent.waitReason,
    };
  }
  return {
    ...named,
    state,
    confidence: 'reported',
    activity: 'none',
    waitReason: null,
    since: orca.since,
  };
}

/** One row per agent: an exact match joins its roster row (the most urgent entry, if listed twice); the rest stand alone. */
export function mergeOrca(
  agents: readonly HqAgent[],
  reported: readonly HqOrcaAgent[],
): { agents: RosterAgent[]; unmatched: HqOrcaAgent[] } {
  const listed = new Map(agents.map((agent) => [agent.id, agent.provider]));
  const matched = new Map<string, HqOrcaAgent>();
  const unmatched: HqOrcaAgent[] = [];
  for (const orca of [...reported].sort((a, b) => URGENCY[a.state] - URGENCY[b.state])) {
    if (
      orca.agentId === null ||
      orca.provider === 'other' ||
      listed.get(orca.agentId) !== orca.provider
    )
      unmatched.push(orca);
    else if (!matched.has(orca.agentId)) matched.set(orca.agentId, orca);
  }
  return {
    agents: agents.map((agent) => {
      const orca = matched.get(agent.id);
      return orca ? withOrca(agent, orca) : agent;
    }),
    unmatched,
  };
}

function State({ agent, nowMs }: { agent: HqOrcaAgent; nowMs: number }) {
  const needsOwner = agent.state === 'blocked' || agent.state === 'waiting';
  const appearance = needsOwner ? statusAppearance('warn') : null;
  const words = ORCA_COPY.state[agent.state];
  return (
    <span
      className={cx(
        'inline-flex min-w-0 items-center gap-[5px] text-caption',
        appearance ? `${appearance.toneClass} font-semibold` : 'text-ink-muted',
        agent.state === 'working' && 'text-ink',
      )}
    >
      {appearance && <Icon name={appearance.icon} />}
      <span>
        {agent.state === 'done' ? `${words} ${elapsed(Date.parse(agent.since), nowMs)} ago` : words}
      </span>
    </span>
  );
}

export function OrcaActivity({ agents, nowMs }: { agents: readonly HqOrcaAgent[]; nowMs: number }) {
  const id = useId();
  return (
    <div className="min-w-0 rounded-md border border-border bg-surface px-4 py-2 shadow-card">
      <h2 id={id} className="py-2 text-copy font-semibold text-ink">
        {ORCA_COPY.title}
      </h2>
      <ul aria-labelledby={id}>
        {agents.map((agent, index) => (
          // The contract gives an unmatched entry no identity, and the rows hold no state.
          <li key={index} className="flex min-w-0 items-start gap-3 py-2">
            <Buddy
              kind={BUDDY_KIND[agent.provider]}
              mood={agent.state === 'done' ? 'sleep' : 'awake'}
              size={28}
              className="mt-0.5"
            />
            <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
              <div className="min-w-0">
                <p className="text-copy font-semibold text-ink [overflow-wrap:anywhere]">
                  {agent.title ?? HQ_COPY.noName}
                </p>
                <p className="text-caption text-ink-muted [overflow-wrap:anywhere]">
                  {dotJoin([
                    providerName(agent.provider),
                    agent.workspace === agent.title ? null : agent.workspace,
                  ])}
                </p>
              </div>
              <State agent={agent} nowMs={nowMs} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
