import type { HqFeed } from '../../../shared/contracts/hq';
import { PageHeader } from '../../components/PageHeader';
import { useHq } from '../../lib/hq';
import { isUniversal } from '../../lib/orcaConnection';
import { isPaseoBrowser } from '../../lib/paseoBrowser';
import { useNow } from '../../lib/useNow';
import { HQ_COPY, summaryLine } from './copy';
import { FeedLine, SetupLine } from './FeedLine';
import { HooksFirstRun } from './HooksFirstRun';
import { mergeOrca, ORCA_COPY, OrcaActivity } from './OrcaActivity';
import { RecentIdle, Roster } from './Roster';
import { HqScene, OrcaRooms } from './HqScene';
import { HqLoading, HqNotice, HqQuiet, HqRequestError, HqUnavailable } from './states';
import { groupSessions } from './sessions';

// HQ: the coding agents running on this machine right now, grouped into sessions (an orchestrator and the agents it spawned).
// View-only: nothing here controls an agent, and a waiting agent is shown, never notified.
//
// State ownership (TECH): the roster is TanStack Query's (queries.ts, polled every 2 s while the tab is visible); the feature keeps
// no persisted state of its own. The roster list is the accessible account of the scene.

const allUnavailable = (feeds: readonly HqFeed[]) =>
  feeds.every((feed) => feed.status === 'unavailable');

// A quiet machine is one where at least one feed is delivering and says nobody is running, and no feed has a problem (DESIGN.md › HQ ›
// Honest states). Which states are "no problem" follows the Sources screen:
//   - `live` delivers; `unavailable` is a source that is not on in this process (nothing to go wrong).
//   - `notfound` is a provider with no data on this machine: Sources shows it as a muted "Not found" with a plain "Check again", never as a
//     failed refresh, so a machine without Codex can still be quiet. (Paseo is never `notfound`: it is `notrunning`.)
//   - `starting` is not yet known: nothing is claimed while a feed is still starting.
//   - `notrunning`, `needspassword`, `denied`, `failed` and `setup_incomplete` are problems: each has its own line (or the Setup line)
//     and none of them lets the page say the machine is quiet, because the feed that cannot look may be hiding an agent.
// The exception is Paseo outside its own browser surface (standalone web and Orca), where it is optional: it has no line there, and
// one that is `notrunning` does not hold back the quiet state. It still needs some feed to be live.
// "Not available" is only for a process where no feed exists at all.
const NO_PROBLEM: ReadonlySet<HqFeed['status']> = new Set(['live', 'unavailable', 'notfound']);
const isQuiet = (feeds: readonly HqFeed[], inPaseo: boolean) =>
  feeds.some((feed) => feed.status === 'live') &&
  feeds.every(
    (feed) =>
      NO_PROBLEM.has(feed.status) ||
      (!inPaseo && feed.id === 'paseo' && feed.status === 'notrunning'),
  );

export function HqRoute() {
  const { data, isError, refetch } = useHq();
  const nowMs = useNow();

  const orca = isUniversal() ? data?.orca : undefined;
  const { agents, unmatched } = mergeOrca(data?.agents ?? [], orca?.agents ?? []);
  // Orca lists agents the roster does not, or may have missed some: the page cannot then say that nobody is here.
  const liveOrca = unmatched.filter((agent) => agent.state !== 'done');
  const { focus, recentIdle } = groupSessions(agents);
  const feeds = data?.feeds ?? [];
  const inPaseo = isPaseoBrowser();
  const lineFeeds = inPaseo ? feeds : feeds.filter((feed) => feed.id !== 'paseo');
  const nothingLive = data !== undefined && allUnavailable(feeds);
  const setupIncomplete = feeds.some((feed) => feed.status === 'setup_incomplete');

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title={HQ_COPY.title} subtitle={summaryLine(agents) || undefined} />
      {/* The hooks switch lives on Sources; the first time HQ is opened with it off, it is offered once, in a dialog. It means something
          only where a feeder exists (where none does, the page already says so), and never on a roster that failed to load or in setup. */}
      {!inPaseo && (
        <HooksFirstRun
          state={data?.exactPrompts ?? 'unavailable'}
          ready={data !== undefined && !isError && !nothingLive && !setupIncomplete}
        />
      )}
      {isError && <HqRequestError stale={data !== undefined} onRetry={() => void refetch()} />}
      {data === undefined ? (
        !isError && <HqLoading />
      ) : (
        <>
          {setupIncomplete && <SetupLine />}
          {!nothingLive &&
            lineFeeds.some(
              (feed) => feed.status !== 'live' && feed.status !== 'setup_incomplete',
            ) && (
              <div className="flex flex-col gap-1.5">
                {lineFeeds.map((feed) => (
                  <FeedLine key={feed.id} feed={feed} />
                ))}
              </div>
            )}
          {data.truncated && <HqNotice tone="info">{HQ_COPY.truncated}</HqNotice>}
          {orca?.partial && <HqNotice tone="info">{ORCA_COPY.partial}</HqNotice>}
          {/* The illustrated scene is decorative (aria-hidden); the roster below stays the accessible account. */}
          {focus.length > 0 ? (
            <>
              <HqScene sessions={focus} nowMs={nowMs} />
              <Roster sessions={focus} nowMs={nowMs} />
            </>
          ) : liveOrca.length ? (
            <OrcaRooms agents={liveOrca} />
          ) : orca?.partial ? null : nothingLive ? (
            <HqUnavailable />
          ) : !isError && isQuiet(feeds, inPaseo) ? (
            <HqQuiet />
          ) : (
            !setupIncomplete && <p className="text-copy text-ink-muted">{HQ_COPY.noAgents}</p>
          )}
          {unmatched.length > 0 && <OrcaActivity agents={unmatched} nowMs={nowMs} />}
          {recentIdle.length > 0 && <RecentIdle sessions={recentIdle} nowMs={nowMs} />}
        </>
      )}
    </div>
  );
}
