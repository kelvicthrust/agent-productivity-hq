import { useToast } from '@astryxdesign/core/Toast';
import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router';
import { Icon } from '../components/Icon';
import { cx } from '../lib/cx';
import { activeDestination } from '../lib/orcaConnection';
import { orcaFrame } from '../lib/orcaPanel';
import { APPBAR_BUTTON } from './appBarButton';

const LABEL = 'Open in browser';
const FAILED = 'Couldn’t open HQ in your browser. Choose Open in browser to try again.';

// The only address to hand to the system browser: the panel's loopback server with a 43-character ticket.
const TICKET_URL = /^http:\/\/127\.0\.0\.1:([1-9]\d{0,4})\/#hq=[A-Za-z0-9_-]{43}$/;

function isTicketUrl(url: unknown): url is string {
  if (typeof url !== 'string') return false;
  const port = TICKET_URL.exec(url)?.[1];
  return port !== undefined && Number(port) <= 65535;
}

/**
 * Opens the current page of the selected Mac's dashboard in the system browser. Each click asks the panel for a new
 * address, which is never drawn, logged or kept. A reply that arrives after this session has ended is dropped.
 */
export function OpenInBrowser({ className }: { className?: string }) {
  const { pathname, search } = useLocation();
  const toast = useToast();
  // Set for the length of one attempt, so a second click cannot start another before React redraws.
  const pending = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => () => pending.current?.abort(), []);

  async function open() {
    const target = activeDestination();
    if (!target || pending.current) return;
    const attempt = new AbortController();
    pending.current = attempt;
    setBusy(true);
    const signal = AbortSignal.any([attempt.signal, target.signal]);
    const stale = () => signal.aborted || activeDestination() !== target;
    try {
      const bridge = orcaFrame();
      // Without a way to open it, do not ask for an address at all.
      if (!bridge?.shell) throw Error();
      // The short timeout keeps the opening close to the click, which Orca requires.
      const { url } = await bridge.plugin.request(
        'hq.browser',
        { session: target.destination.session, path: pathname + search },
        { timeoutMs: 5000, signal },
      );
      if (stale()) return;
      if (!isTicketUrl(url)) throw Error();
      const { opened } = await bridge.shell.openExternal(url);
      if (!opened) throw Error();
    } catch {
      // The error may quote the address, so only the fixed message is shown.
      if (!stale()) toast({ body: FAILED });
    } finally {
      pending.current = null;
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      title={LABEL}
      aria-busy={busy || undefined}
      aria-disabled={busy || undefined}
      onClick={() => void open()}
      className={cx(
        APPBAR_BUTTON,
        'cursor-pointer text-ink hover:bg-canvas aria-disabled:cursor-default aria-disabled:opacity-70',
        className,
      )}
    >
      <Icon name={busy ? 'spinner' : 'external'} />
      <span className="sr-only min-[720px]:not-sr-only">{LABEL}</span>
    </button>
  );
}
