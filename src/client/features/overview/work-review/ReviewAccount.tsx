import { Button } from '@astryxdesign/core/Button';
import { Link } from 'react-router';
import {
  availableReviewConnections,
  reviewAccountUnavailable,
  reviewProviderName,
} from '../../../../../plugins/paseo-agent-productivity/shared/work-review-provider';
import { ApiRequestError } from '../../../lib/api';
import { useDisconnectReviewAccount, useReviewAccount } from './data';

export const REVIEW_LINK =
  'inline-flex w-fit items-center gap-1.5 rounded-sm text-label font-semibold text-action underline underline-offset-2 max-[719px]:min-h-11';

const TOUCH = 'max-[719px]:min-h-11';

export function ReviewAccount({
  result,
  readOnly = false,
}: {
  result: ReturnType<typeof useReviewAccount>;
  readOnly?: boolean;
}) {
  const disconnect = useDisconnectReviewAccount();
  const connections = result.isError ? [] : availableReviewConnections(result.data);
  const providers = result.data?.providers ?? [];
  const legacy = !readOnly && !result.isError && result.data?.legacyGrant;
  const retryAccount =
    result.isError || (connections.length === 0 && reviewAccountUnavailable(result.data));
  const sourceMessage = providers.find((candidate) => candidate.source === 'sources')?.message;

  return (
    <div className="flex basis-full flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div className="min-w-0 space-y-1 text-copy text-ink-muted [overflow-wrap:anywhere]">
        {result.isError ? (
          <p role="alert">Couldn’t check which accounts can generate a Work Review.</p>
        ) : result.isPending ? (
          <p role="status">Checking which accounts can generate a Work Review…</p>
        ) : connections.length === 0 ? (
          <p>
            {sourceMessage ??
              'Connect an eligible account in Sources & repos to generate a review.'}
          </p>
        ) : (
          connections.map(({ provider, source, account }) => (
            <p key={provider}>
              {reviewProviderName(provider)} plan{account ? ` · ${account}` : ''}
              {source === 'sources' ? ' · Existing sign-in' : ' · Work Review connection'}
            </p>
          ))
        )}
        {disconnect.data?.message && <p role="status">{disconnect.data.message}</p>}
        {disconnect.isError && (
          <p role="alert" className="text-danger">
            {disconnect.error instanceof ApiRequestError
              ? disconnect.error.message
              : 'Couldn’t disconnect the old Work Review sign-in. Try again.'}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {retryAccount && (
          <Button
            label={result.isFetching ? 'Checking accounts…' : 'Retry account check'}
            size="sm"
            variant="secondary"
            className={TOUCH}
            isDisabled={result.isFetching}
            onClick={() => void result.refetch()}
          />
        )}
        {!result.isPending && (
          <Link to="/sources" className={REVIEW_LINK}>
            {connections.length ? 'Manage accounts in Sources & repos' : 'Open Sources & repos'}
          </Link>
        )}
        {legacy && (
          <Button
            label={disconnect.isPending ? 'Disconnecting…' : 'Disconnect old Work Review sign-in'}
            size="sm"
            variant="secondary"
            className={TOUCH}
            isDisabled={disconnect.isPending}
            onClick={() => disconnect.mutate()}
          />
        )}
      </div>
    </div>
  );
}
