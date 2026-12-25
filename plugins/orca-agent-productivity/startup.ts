import type { Operation } from '../../src/shared/orca-request.ts';
import { checkedSummary, dailySummary, type DailySummary } from './daily-summary.ts';
import { checkedReply } from './remote-session.ts';

// The card preview or initial live roster can travel with its signed bootstrap.
// That saves a second challenge and operation between the two Macs.

export type Startup = 'card' | 'dashboard';
type Reply = { status: number; body: string };
type Read = (op: Operation) => Promise<Reply>;

// The connection reply also carries the picker and session through Orca's RPC envelope.
// A larger bootstrap is left for the panel to read as usual.
const BOOTSTRAP_LIMIT = 64 * 1024;
const fitsPanel = (body: string) => Buffer.byteLength(JSON.stringify(body)) <= BOOTSTRAP_LIMIT;

// The only private reads. Nothing from a panel or a user is ever added to them.
export function startupOperation(kind?: Startup): Operation {
  return { method: 'GET', url: '/api/bootstrap' + (kind ? '?orca=' + kind : '') };
}

export function startupKind({ method, url }: Operation) {
  if (method !== 'GET') return undefined;
  return (['card', 'dashboard'] as const).find((kind) => url === startupOperation(kind).url);
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

// The outline of the HQ response, without the worker taking on a schema
// dependency. The panel checks every field before showing any of it.
function isRoster(value: unknown) {
  return (
    record(value) &&
    typeof value.generatedAt === 'string' &&
    Array.isArray(value.feeds) &&
    value.feeds.every(record) &&
    Array.isArray(value.agents) &&
    value.agents.every(record) &&
    typeof value.truncated === 'boolean' &&
    ['off', 'on', 'needs_repair', 'unavailable'].includes(value.exactPrompts as string)
  );
}

// Data Mac. `plain` is a bootstrap reply that already passed validation. Returns
// undefined when there is nothing more to read. Otherwise time has passed and the
// caller must check the grant again, even when a failed read left the reply plain.
export async function bundleStartup(
  kind: Startup,
  plain: Reply,
  read: Read,
  signal: AbortSignal,
): Promise<Reply | undefined> {
  const data = JSON.parse(plain.body);
  if (data.setupComplete !== true) return undefined;
  const checked: Read = async (op) => checkedReply(await read(op));
  const combined = (extra: object) =>
    checkedReply({ status: 200, body: JSON.stringify({ ...data, ...extra }) });
  try {
    if (kind === 'card') {
      const panel = { id: 'paired', surface: 'panel', contributionId: 'hq' };
      return combined({
        orcaCard: await dailySummary(checked, { panel, signal }, plain.body),
      });
    }
    const reply = await checked({ method: 'GET', url: '/api/hq' });
    const roster: unknown = JSON.parse(reply.body);
    // Compact JSON only, as for the bootstrap, so no duplicate key is carried over.
    if (reply.status !== 200 || JSON.stringify(roster) !== reply.body || !isRoster(roster))
      return plain;
    const bundled = combined({ orcaHq: roster });
    return fitsPanel(bundled.body) ? bundled : plain;
  } catch {
    return plain;
  }
}

// Viewing Mac. Split a validated bootstrap reply apart again. What the data Mac
// added is passed on only if it checks out here too.
export function openStartup(
  kind: Startup | undefined,
  body: string,
): { bootstrap?: string; summary?: DailySummary } {
  const bootstrap = (text: string) => (fitsPanel(text) ? { bootstrap: text } : {});
  if (!kind) return bootstrap(body);
  const { orcaCard, orcaHq, ...data } = JSON.parse(body);
  const plain = JSON.stringify(data);
  if (kind === 'card') {
    const summary = checkedSummary(orcaCard, plain);
    return summary ? { summary } : bootstrap(plain);
  }
  const bundled = JSON.stringify({ ...data, orcaHq });
  return bootstrap(isRoster(orcaHq) && fitsPanel(bundled) ? bundled : plain);
}
