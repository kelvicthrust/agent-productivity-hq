import { z } from 'zod';
import { DateString } from '../../shared/contracts/common';
import { connection, type HostState, type Machine, type View } from './orcaConnection';

// The viewer's side of several data Macs: what the worker may answer, how the list stays current, and the one value that
// survives the reload between two sessions. Anything unexpected is dropped rather than shown.

const MachineId = z.string().regex(/^[\w-]+$/);
const Machines = z
  .array(z.object({ id: MachineId, label: z.string().min(1), local: z.boolean() }))
  .min(1)
  .refine((all) => all.every((machine, index) => machine.local === (index === 0)))
  .refine((all) => new Set(all.map((machine) => machine.id)).size === all.length);
const Listing = z.object({ machines: Machines, incomplete: z.boolean() });

function knownZone(timeZone: string) {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

const count = z.int().nonnegative().nullable();
const Summary = z.discriminatedUnion('state', [
  z.object({
    state: z.literal('ready'),
    today: DateString,
    timezone: z.string().refine(knownZone),
    sessions: count,
    tokens: z.object({ codex: count, claude: count, antigravity: count.optional() }),
    mergedPrs: count,
    lastSync: z.iso.datetime({ offset: true }).nullable(),
    partial: z.boolean(),
    refreshFailed: z.boolean(),
  }),
  z.object({
    state: z.enum([
      'setup',
      'missing',
      'disabled',
      'incompatible',
      'locked',
      'changed',
      'unavailable',
      'unverified',
      'revoked',
      'pending',
      'updating',
      'error',
    ]),
  }),
]);
export type MachineSummary = z.infer<typeof Summary> | { state: 'update-blocked' };
export type ProblemState = Exclude<MachineSummary['state'], 'ready'>;

export const MACHINE_PROBLEMS: Record<ProblemState, string> = {
  setup: 'Setup isn’t finished. Open it to continue.',
  missing: 'Install Agent HQ in Orca on that Mac.',
  disabled: 'Enable Agent HQ on that Mac.',
  incompatible:
    'The builds differ. Install the same Agent HQ files on both Macs, even if the version numbers match.',
  locked: 'Unlock the Keychain, then check again.',
  changed: 'Connection details changed. Check that Mac in Orca.',
  unavailable: 'Not reachable. Check that it’s awake and online in Orca and Tailscale.',
  unverified:
    'Couldn’t verify the connection. Check that both Macs run the same Agent HQ build with private Tailscale HTTPS.',
  revoked: 'No longer paired. Check your pairing in Orca.',
  pending: 'Waiting for approval. Open it to see the fingerprint.',
  updating: 'Finishing update…',
  'update-blocked':
    'An older version of HQ is still running. Close other HQ sessions on this machine or update them. HQ will keep checking.',
  error: 'Couldn’t read today’s summary.',
};

export type MachineCard = Machine & { summary?: MachineSummary };
export type Overview = { machines?: MachineCard[]; incomplete: boolean; failed: boolean };

/** A `ready` selection must name the Mac that was asked for, in a list that agrees about where it is. */
export function isSelection(view: Extract<View, { state: 'ready' }>, id: string) {
  const machines = Machines.safeParse(view.machines);
  return (
    view.id === id &&
    machines.success &&
    machines.data.some(
      (machine) =>
        machine.id === id && machine.local === view.local && machine.label === view.label,
    )
  );
}

const BEAT_MS = 5000;
const SUMMARY_BEATS = 6; // 30 seconds
const LIST_BEATS = 24; // 2 minutes
const MAX_READS = 4; // summaries in flight at once

/**
 * Keep the list, each Mac's summary and this Mac's sharing state current until stopped. Listing again retires the ids,
 * so only run this while no dashboard is bound and no chosen Mac is being waited for.
 */
export function watchMachines(
  changed: (overview: Overview) => void,
  hostChanged: (host: HostState) => void,
) {
  const lifetime = new AbortController();
  const { signal } = lifetime;
  // `checking` holds every summary asked for and not yet answered; `queue` those still waiting for a read slot.
  const checking = new Set<string>();
  const queue: string[] = [];
  let reading = 0;
  let overview: Overview = { incomplete: false, failed: false };
  let beats = 0;
  let listedAt = 0;
  // Only this computer can signal its own upgrade. Its roster ID changes on relist.
  let upgradeSince: number | undefined;
  let retryLocal = false;
  let listing = false;
  let asking = false;

  function publish(next: Overview) {
    overview = next;
    changed(next);
  }
  const shown = (id: string) => overview.machines?.some((machine) => machine.id === id) ?? false;
  function put(id: string, summary?: MachineSummary) {
    const machines = overview.machines?.map((machine) =>
      machine.id === id ? { ...machine, summary } : machine,
    );
    publish({ ...overview, machines });
  }
  async function read(id: string) {
    reading++;
    let summary: MachineSummary;
    try {
      summary = Summary.parse(await connection('summary', id, signal));
    } catch {
      summary = { state: 'error' };
    }
    reading--;
    checking.delete(id);
    if (signal.aborted) return;
    const machine = overview.machines?.find((item) => item.id === id);
    if (machine) {
      if (machine.local) {
        if (summary.state === 'updating') {
          upgradeSince ??= Date.now();
          if (Date.now() - upgradeSince >= 90_000) summary = { state: 'update-blocked' };
        } else {
          upgradeSince = undefined;
        }
        // Give a transient failed read one early retry, then use the normal polling interval.
        retryLocal = summary.state === 'error' && machine.summary?.state !== 'error';
      } else if (summary.state === 'updating') summary = { state: 'error' };
      put(id, summary);
    }
    pump();
  }
  function pump() {
    while (reading < MAX_READS) {
      const id = queue.shift();
      if (id === undefined) return;
      if (shown(id)) void read(id);
      else checking.delete(id);
    }
  }
  function check(id: string) {
    if (checking.has(id)) return;
    checking.add(id);
    queue.push(id);
    pump();
  }
  const checkAll = () => overview.machines?.forEach((machine) => check(machine.id));
  async function list() {
    if (listing) return;
    listing = true;
    listedAt = beats;
    try {
      const reply = Listing.parse(await connection('machines', undefined, signal));
      if (signal.aborted) return;
      const previous = overview.machines ?? [];
      publish({
        machines: reply.machines.map((machine) => ({
          ...machine,
          // Numbers follow only the same id on the same side of the connection, never a name.
          summary: previous.find((was) => was.id === machine.id && was.local === machine.local)
            ?.summary,
        })),
        incomplete: reply.incomplete,
        failed: false,
      });
      checkAll();
    } catch {
      if (!signal.aborted) publish({ incomplete: false, failed: true });
    } finally {
      listing = false;
    }
  }
  async function status() {
    if (asking) return;
    asking = true;
    try {
      const host = await connection<HostState>('status', undefined, signal);
      if (!signal.aborted) hostChanged(host);
    } catch {
      // Keep the last known sharing state; the next beat asks again.
    } finally {
      asking = false;
    }
  }

  const beat = setInterval(() => {
    if (document.hidden) return;
    beats++;
    void status();
    const summaryBeat = beats % SUMMARY_BEATS === 0;
    const listDue = beats - listedAt >= LIST_BEATS || (!overview.machines && summaryBeat);
    // A due list waits for running checks, and holds back new ones so that it gets its turn.
    if (listDue) {
      if (!checking.size) void list();
    } else if (summaryBeat) checkAll();
    else if (!listing) {
      const local = overview.machines?.find((machine) => machine.local);
      if (local && (local.summary?.state === 'updating' || retryLocal)) check(local.id);
    }
  }, BEAT_MS);
  signal.addEventListener('abort', () => clearInterval(beat), { once: true });
  void list();

  return {
    stop: () => lifetime.abort(),
    relist: () => void list(),
    retry: (id: string) => {
      if (checking.has(id)) return;
      put(id);
      check(id);
    },
  };
}

const MARKER = '#hq-machine=';

/** Read the Mac to open after a reload, and remove it from the address at once. */
export function takeMachineMarker(): string | undefined {
  const { hash, pathname, search } = window.location;
  if (!hash.startsWith(MARKER)) return;
  window.history.replaceState(window.history.state, '', pathname + search);
  const id = MachineId.safeParse(hash.slice(MARKER.length));
  return id.success ? id.data : undefined;
}

/** Start a new document, so nothing from this session reaches the next. Only the opaque id goes with it. */
export function reloadForMachine(id?: string) {
  const { pathname, search } = window.location;
  window.history.replaceState(
    window.history.state,
    '',
    pathname + search + (id ? MARKER + id : ''),
  );
  window.location.reload();
}
