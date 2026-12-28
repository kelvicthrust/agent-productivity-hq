import { type ReactNode } from 'react';
import type { BootstrapResponse } from '../../shared/contracts/bootstrap';
import type { HqResponse } from '../../shared/contracts/hq';
import { panelRequest } from '../lib/orcaPanel';
import { BrandMark } from '../components/BrandMark';
import {
  MACHINE_PROBLEMS,
  isSelection,
  reloadForMachine,
  takeMachineMarker,
  watchMachines,
  type Overview,
  type ProblemState,
} from '../lib/orcaFleet';
import { MachineOverview } from './OrcaMachines';
import {
  bindDestination,
  connection,
  splitBootstrap,
  type HostState,
  type View,
  type Reply,
  type Choice,
  type Destination,
} from '../lib/orcaConnection';

const reasons = {
  locked: 'Unlock your Mac’s Keychain to continue. Agent HQ needs protected storage.',
  unavailable:
    'Check that both Macs are awake, paired in Orca and online in Tailscale. HQ will retry automatically.',
  revoked: 'The saved Mac is no longer paired. Check your pairing in Orca.',
  unverified:
    'HQ couldn’t verify the connection. Check that both Macs use the same Agent HQ build, the data Mac is connected in Orca, and private Tailscale HTTPS is available on both Macs.',
  changed:
    'HQ stopped because the connection details changed. Check the data Mac in Orca and make sure both Macs have the same Agent HQ build.',
  missing: 'Install Agent HQ in Orca on the data Mac.',
  disabled: 'Enable Agent HQ on the data Mac.',
  incompatible: 'Use the same version of Agent HQ on both Macs.',
  choose: 'Select where HQ should read records and apply changes.',
};
const INTERRUPTED = 'Connection interrupted. Check the latest data before repeating any change.';
const EXPIRED =
  'Couldn’t open that machine. Its selection may no longer be valid. Choose it again.';
/** Why a chosen Mac did not open, in the words its card uses. */
function openFailure(state: string, name = 'That Mac') {
  return state in MACHINE_PROBLEMS
    ? `${name}: ${MACHINE_PROBLEMS[state as ProblemState]}`
    : EXPIRED;
}
/** A fleet's chosen Mac that dropped, asked for again by the same id. */
type Waiting = { id: string; label: string };
type Run = (action: string, id?: string) => void;
function Controls({
  host,
  view,
  devices,
  error,
  fleet,
  access,
  waiting,
  run,
}: {
  host?: HostState;
  view?: View;
  devices?: Choice[];
  error?: string;
  fleet: boolean;
  /** A fleet's access screen when this Mac is not sharing. */
  access: boolean;
  waiting?: Waiting;
  run: Run;
}) {
  const button = (label: string, cmd: string, id?: string, primary = false) => (
    <button
      key={cmd + (id ?? '')}
      type="button"
      onClick={() => run(cmd, id)}
      className={`min-h-11 w-full cursor-pointer rounded-lg border px-3 py-2 text-copy font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${primary ? 'border-transparent bg-ink text-canvas' : 'border-border bg-surface text-ink hover:bg-sunken'}`}
    >
      {label}
    </button>
  );
  const code = (value: string) => (
    <code className="block rounded-lg bg-sunken p-3 text-ink [overflow-wrap:anywhere]">
      {value}
    </code>
  );
  const title = (value: string) => (
    <h1 className="font-display text-title-page text-ink">{value}</h1>
  );
  // A fleet viewer can be sharing and waiting on another Mac's approval at once: show what was just asked for.
  const hosting =
    host &&
    (host.active || host.remembered || host.blocked || host.cleanupPending) &&
    !(fleet && view?.state === 'pending');
  const allMachines = (primary = false) => button('All machines', 'overview', undefined, primary);
  return (
    <main className="mx-auto max-w-[32rem] px-4 py-6 text-copy text-ink-muted [overflow-wrap:anywhere]">
      <header className="mb-5 flex items-center gap-2 font-display text-title-section text-ink">
        <BrandMark />
        Agent HQ
      </header>
      <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
        {error && <p role="alert">{error}</p>}
        {waiting && view?.state !== 'pending' ? (
          <>
            {title('Waiting for ' + waiting.label)}
            <p role="alert">{INTERRUPTED}</p>
            <p>{reasons.unavailable}</p>
            {button('Check again', 'select', waiting.id)}
            {allMachines()}
          </>
        ) : hosting ? (
          <>
            {host.cleanupPending ? (
              <>
                {title('Check private sharing')}
                <p>
                  Access is paused. HQ could not verify route removal. Keep Orca open and check
                  again.
                </p>
                {button('Check route removal', 'cleanup')}
              </>
            ) : host.blocked ? (
              <>
                {title('Protected storage unavailable')}
                <p>Access is paused. Unlock your Keychain to manage this Mac.</p>
                {host.canRetry && button('Retry Keychain', 'retry-storage', undefined, true)}
              </>
            ) : host.remembered ? (
              <>
                {title(host.active ? 'Sharing from this Mac' : 'Waiting to reconnect')}
                <p>
                  {host.viewerLabel ?? 'The approved Mac'} can read this dashboard and perform its
                  actions when online. Revoking stops access and forgets the device.
                </p>
                {!fleet && button('Open this Mac’s dashboard', 'local', undefined, true)}
              </>
            ) : host.automatic ? (
              <>
                {title('Ready for ' + (host.viewerLabel ?? 'your paired Mac'))}
                <p>
                  Open Agent HQ on that Mac. Once verified, it can read reports and manage this
                  dashboard, including settings and reset. You can revoke access here.
                </p>
              </>
            ) : host.pending ? (
              <>
                {title('Confirm the viewing Mac')}
                <p>
                  Compare this fingerprint with the one in Agent HQ on{' '}
                  {host.viewerLabel ?? 'the viewing Mac'}. Only approve if they match.
                </p>
                {code(host.pending)}
                <p>
                  This grants access to reports, account setup, refreshes, reviews and settings on
                  this Mac, including after restarts. You can revoke it here.
                </p>
                {button('Approve and remember', 'approve', host.pending, true)}
              </>
            ) : (
              <>
                {title('Waiting for the viewing Mac')}
                <p>
                  Open Agent HQ on {host.viewerLabel ?? 'the other Mac'} within 15 minutes. No data
                  is shared before you approve.
                </p>
              </>
            )}
            {host.remembered || host.blocked
              ? button('Revoke access', 'stop')
              : !host.cleanupPending &&
                button(host.automatic ? 'Turn off automatic access' : 'Cancel pairing', 'stop')}
            {fleet && allMachines()}
          </>
        ) : devices ? (
          <>
            {title('Share this Mac’s dashboard')}
            <p>
              Choose a Mac on your Tailscale account. You’ll confirm its identity before it can use
              this dashboard.
            </p>
            {devices.length ? (
              devices.map((d) => button('Pair with ' + d.label, 'allow', d.id, true))
            ) : (
              <p>No eligible devices found. Check Tailscale on both Macs.</p>
            )}
            {button('Back', 'manage')}
          </>
        ) : view?.state === 'pending' ? (
          <>
            {title('Waiting for ' + view.label)}
            <p>
              Check that this fingerprint matches on the data Mac. Choose Approve and remember
              there.
            </p>
            {code(view.fingerprint)}
            {fleet ? allMachines() : button('Choose another Mac', 'manage')}
          </>
        ) : access ? (
          <>
            {title('Manage access')}
            {!error && (
              <>
                <p>
                  This Mac isn’t sharing its dashboard. Each data Mac accepts one viewing Mac at a
                  time.
                </p>
                {button('Share this Mac’s dashboard', 'devices')}
              </>
            )}
            {allMachines(true)}
          </>
        ) : view ? (
          <>
            {title(
              view.state === 'choose'
                ? 'Choose a data Mac'
                : view.state === 'ready'
                  ? 'Manage connection'
                  : 'Waiting for the data Mac',
            )}
            <p>
              {view.state === 'ready' ? 'Connected to ' + view.label + '.' : reasons[view.state]}
            </p>
            {view.hosts.map((h) => button(h.label, 'choose', h.id, true))}
            {view.state !== 'choose' && button('Check again', 'open')}
            {button(
              'Use this Mac',
              'local',
              undefined,
              view.hosts.length === 0 && view.state === 'choose',
            )}
            {button('Share this Mac’s dashboard', 'devices')}
            <p className="text-caption">
              Use this Mac starts HQ locally. Choose it only if you want this computer’s data.
            </p>
          </>
        ) : error ? (
          <>
            {title('Connection unavailable')}
            {button('Try again', 'open')}
            {button('Manage connection', 'manage')}
          </>
        ) : (
          <p role="status">Checking your data Mac…</p>
        )}
      </section>
    </main>
  );
}

// Start only once, outside StrictMode effects. The worker owns selection, not browser state.
export function startOrcaPanel(
  render: (node: ReactNode) => void,
  dashboard: (bootstrap?: BootstrapResponse, roster?: HqResponse) => void,
  clear: () => void,
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let epoch = 0;
  let opened = false;
  let host: HostState | undefined;
  let view: View | undefined;
  let devices: Choice[] | undefined;
  let error: string | undefined;
  let busy: { action: string; background: boolean; controller: AbortController } | undefined;
  let fleet = false;
  let access = false;
  let marker = takeMachineMarker();
  let overview: Overview | undefined;
  let watcher: ReturnType<typeof watchMachines> | undefined;
  let opening: string | undefined;
  let waiting: Waiting | undefined;
  function paint() {
    render(
      overview ? (
        <MachineOverview
          {...{ overview, host, error, opening }}
          onOpen={(id) => void run('select', id)}
          onRetry={(id) => watcher?.retry(id)}
          onRelist={() => watcher?.relist()}
          onManage={() => void run('manage')}
        />
      ) : (
        <Controls {...{ host, view, devices, error, fleet, access, waiting, run }} />
      ),
    );
  }
  function showOverview(message?: string) {
    error = message;
    view = devices = opening = waiting = undefined;
    watcher?.stop();
    overview = { incomplete: false, failed: false };
    paint();
    watcher = watchMachines(
      (next) => {
        overview = next;
        paint();
      },
      (next) => {
        host = next;
        paint();
      },
    );
  }
  function schedule(action: string, ms: number, id?: string) {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (document.hidden) schedule(action, ms, id);
      else void run(action, id, true);
    }, ms);
  }
  function enter(destination: Destination, bootstrap?: BootstrapResponse, roster?: HqResponse) {
    if (opened) {
      window.location.reload();
      return;
    }
    opened = true;
    const lifetime = new AbortController();
    bindDestination(
      destination,
      (manage) => {
        if (lifetime.signal.aborted) return;
        lifetime.abort();
        epoch++;
        clear();
        view = undefined;
        host = undefined;
        devices = undefined;
        error = manage ? undefined : INTERRUPTED;
        if (fleet && !manage) {
          if (destination.local || !destination.id) showOverview(INTERRUPTED);
          else {
            // Listing again would retire this id, so ask only for the Mac that was open until it answers.
            error = undefined;
            waiting = { id: destination.id, label: destination.label };
            paint();
            schedule('select', 6000, destination.id);
          }
          return;
        }
        paint();
        if (manage) void run('manage');
        else if (!destination.local) schedule('open', 6000);
      },
      lifetime.signal,
      (id) => {
        if (lifetime.signal.aborted) return;
        lifetime.abort();
        epoch++;
        clear();
        render(
          <p role="status" className="p-4 text-copy text-ink-muted">
            Switching machines…
          </p>,
        );
        reloadForMachine(id);
      },
    );
    dashboard(bootstrap, roster);
    // Even a static report must disappear after revocation or a lost pairing.
    if (!destination.local) {
      const check = async () => {
        if (lifetime.signal.aborted) return;
        if (!document.hidden)
          await panelRequest('GET', '/api/bootstrap', undefined, lifetime.signal).catch(
            () => undefined,
          );
        if (!lifetime.signal.aborted) timer = setTimeout(check, 30000);
      };
      timer = setTimeout(check, 30000);
      lifetime.signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    }
  }
  async function run(action: string, id?: string, background = false) {
    const leaving = action === 'manage' || action === 'overview';
    if (busy) {
      // Access and the list stay reachable while a Mac is slow to open.
      const interrupts = busy.background || (busy.action === 'select' && leaving);
      if (!interrupts || background) return;
      busy.controller.abort();
    }
    // Asking to leave also gives up on the Mac a reload was going to open.
    if (leaving) marker = undefined;
    const task = (busy = { action, background, controller: new AbortController() });
    const call = <T,>(name: string, choice?: string) =>
      connection<T>(name, choice, task.controller.signal);
    clearTimeout(timer);
    watcher?.stop();
    watcher = undefined;
    const turn = ++epoch;
    error = undefined;
    access = false;
    // The list stays on screen while one of its Macs opens, and a dropped Mac stays awaited while asked for.
    if (action !== 'select') overview = waiting = undefined;
    try {
      if (action === 'open' || action === 'overview') {
        action = 'open';
        const info = await call<HostState>('status');
        if (turn !== epoch) return;
        host = info;
        const marked = marker;
        marker = undefined;
        if (info.fleet) {
          fleet = true;
          if (!marked) {
            showOverview();
            return;
          }
          action = 'select';
          id = marked;
        } else if (marked) {
          // Connecting some other way could open a Mac that was not chosen.
          error = EXPIRED;
          paint();
          return;
        } else if (
          info.cleanupPending ||
          info.blocked ||
          (info.active && !info.remembered) ||
          (info.remembered && !info.local)
        ) {
          paint();
          if (!info.cleanupPending && !info.blocked) schedule('status', 2500);
          return;
        }
      }
      if (action === 'select' && id) {
        // A second session always starts in a new document. A dropped Mac is checked first, then reloaded into.
        if (opened && !waiting) {
          reloadForMachine(id);
          return;
        }
        const name =
          waiting?.label ??
          overview?.machines?.find((machine) => machine.id === id)?.label ??
          (view?.state === 'pending' ? view.label : undefined);
        if (overview) {
          opening = id;
          paint();
        }
        const { view: next, bootstrap, roster } = splitBootstrap(await call<Reply>('select', id));
        if (turn !== epoch) return;
        if (next.state === 'ready') {
          // Only the Mac that was asked for, and never a local one in place of a dropped remote one.
          if (!isSelection(next, id) || (waiting && next.local)) throw Error();
          if (opened) {
            reloadForMachine(id);
            return;
          }
          overview = opening = undefined;
          enter(next, bootstrap, roster);
        } else if (next.state === 'pending') {
          overview = opening = undefined;
          view = next;
          paint();
          schedule('select', 4500, id);
        } else if (waiting && next.state === 'unavailable') {
          view = undefined;
          paint();
          schedule('select', 12000, id);
        } else showOverview(openFailure(next.state, name));
        return;
      }
      if (action === 'devices') {
        const list = await call<{ devices: Choice[] }>('devices');
        if (turn === epoch) {
          devices = list.devices;
          paint();
        }
        return;
      }
      devices = undefined;
      if (
        ['status', 'manage', 'allow', 'approve', 'cleanup', 'stop', 'retry-storage'].includes(
          action,
        )
      ) {
        const wasWaiting = action === 'status' && host?.automatic;
        const state = await call<HostState>(action, id);
        if (turn !== epoch) return;
        host = state;
        if (state.active || state.remembered || state.cleanupPending || state.blocked) {
          paint();
          if (!state.cleanupPending && !state.blocked) schedule('status', 2500);
          return;
        }
        if (fleet) {
          view = undefined;
          if (wasWaiting) showOverview();
          else {
            access = true;
            paint();
            // A fresh host can accept a viewer while this screen is open.
            schedule('status', 2500);
          }
          return;
        }
        action = wasWaiting ? 'open' : 'scan';
      }
      const { view: next, bootstrap } = splitBootstrap(await call<Reply>(action, id));
      if (turn !== epoch) return;
      if (action === 'choose' && next.state !== 'ready' && next.state !== 'pending') {
        error =
          next.state === 'unverified' || next.state === 'changed'
            ? reasons[next.state]
            : 'Could not switch to that Mac. Choose a data Mac to continue.';
        const choices = await call<View>('scan');
        if (turn === epoch) {
          view = choices;
          paint();
        }
        return;
      }
      view = next;
      if (next.state === 'ready' && action !== 'scan') {
        enter(next, bootstrap);
        return;
      }
      paint();
      if (next.state === 'pending' && next.id) schedule('choose', 4500, next.id);
      if (next.state === 'unavailable' && action !== 'scan') schedule('open', 12000);
    } catch {
      if (turn !== epoch) return;
      if (action === 'select') {
        const name =
          waiting?.label ?? overview?.machines?.find((machine) => machine.id === id)?.label;
        showOverview(name ? `Couldn’t open ${name}. Choose it again from the list.` : EXPIRED);
        return;
      }
      if (action === 'choose') view = { state: 'choose', hosts: [] };
      error = 'Could not complete the request. Check Orca and Tailscale on both Macs.';
      if (['stop', 'approve', 'allow', 'cleanup', 'manage', 'retry-storage'].includes(action)) {
        try {
          const recovered = await call<HostState>('status');
          if (turn !== epoch) return;
          host = recovered;
        } catch {
          if (turn !== epoch) return;
          error = 'Check the sharing status on the data Mac before continuing.';
        }
      }
      if (fleet && action !== 'open') {
        // Retry only the status read, never an interrupted access change.
        access = true;
        schedule('status', 2500);
      }
      paint();
    } finally {
      if (busy === task) busy = undefined;
    }
  }
  paint();
  void run('open');
}
