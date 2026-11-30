import { Button } from '@astryxdesign/core/Button';
import { CheckboxList, CheckboxListItem } from '@astryxdesign/core/CheckboxList';
import { useState } from 'react';
import type { Repo } from '../../../shared/contracts/repos';
import { COPY } from './copy';

// The repo list: tick the repos to look at, or choose All repos. A tick applies at once (the URL is the
// state), so Done only closes the panel.

export type RepoList =
  | { status: 'pending' }
  | { status: 'error'; retry: () => void }
  | { status: 'success'; repos: readonly Repo[] };

interface Props {
  list: RepoList;
  selected: readonly string[];
  onChange: (ids: string[]) => void;
  onDone: () => void;
}

/** Selected ids the list does not know (a stopped repo, a typo in a shared link) stay visible so they can be unticked. */
function rowsFor(repos: readonly Repo[], selected: readonly string[]) {
  const known = new Set(repos.map((repo) => repo.id));
  return [
    ...repos.map((repo) => ({
      id: repo.id,
      name: repo.displayName,
      note: repo.accessState === 'inaccessible' ? COPY.inaccessible : null,
      // An inaccessible repo has no history to show, so it cannot be newly picked; one already picked can be cleared.
      locked: repo.accessState === 'inaccessible' && !selected.includes(repo.id),
    })),
    ...selected
      .filter((id) => !known.has(id))
      .map((id) => ({ id, name: id, note: COPY.notTracked, locked: false })),
  ];
}

export function RepoPanel({ list, selected, onChange, onDone }: Props) {
  const [search, setSearch] = useState('');
  const rows = list.status === 'success' ? rowsFor(list.repos, selected) : [];
  const query = search.trim().toLowerCase();
  const matches = rows.filter((row) => `${row.name} ${row.id}`.toLowerCase().includes(query));
  const visibleIds = new Set(matches.map((row) => row.id));
  return (
    <div className="flex flex-col gap-3">
      {list.status === 'pending' && (
        <p role="status" className="text-copy text-ink-muted">
          {COPY.loadingRepos}
        </p>
      )}
      {list.status === 'error' && (
        <div className="flex flex-col items-start gap-2">
          <p role="alert" className="text-copy text-danger">
            {COPY.reposFailed}
          </p>
          <Button
            label={COPY.retry}
            size="sm"
            variant="secondary"
            className="max-[719px]:min-h-11"
            onClick={list.retry}
          />
        </div>
      )}
      {list.status === 'success' && rows.length === 0 && (
        <p className="text-copy text-ink-muted">{COPY.noRepos}</p>
      )}
      {rows.length > 0 && (
        <>
          <input
            type="search"
            aria-label={COPY.searchRepos}
            placeholder={COPY.searchRepos}
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
            className="h-11 w-full rounded-sm border border-control-border bg-surface px-3 text-[16px] text-ink placeholder:text-ink-muted min-[720px]:h-[var(--control-h)] min-[720px]:text-copy"
          />
          {matches.length === 0 ? (
            <p role="status" className="text-copy text-ink-muted">
              {COPY.noMatchingRepos}
            </p>
          ) : (
            <div className="max-h-48 overflow-y-auto overscroll-contain p-1 [overflow-wrap:anywhere]">
              <CheckboxList
                label={COPY.repoList}
                isLabelHidden
                value={selected.filter((id) => visibleIds.has(id))}
                onChange={(ids) => {
                  // Search hides rows, but changing a visible checkbox must keep all hidden selections.
                  onChange([...selected.filter((id) => !visibleIds.has(id)), ...ids]);
                }}
                density="compact"
              >
                {matches.map((row) => (
                  <CheckboxListItem
                    key={row.id}
                    value={row.id}
                    label={<span>{row.note === null ? row.name : `${row.name} ${row.note}`}</span>}
                    isDisabled={row.locked}
                  />
                ))}
              </CheckboxList>
            </div>
          )}
        </>
      )}
      <p className="text-caption text-ink-muted">{COPY.repoHint}</p>
      <div className="flex justify-end gap-2">
        <Button
          label={COPY.allRepos}
          size="sm"
          variant="secondary"
          className="max-[719px]:min-h-11"
          onClick={() => onChange([])}
        />
        <Button
          label={COPY.done}
          size="sm"
          variant="primary"
          className="max-[719px]:min-h-11"
          onClick={onDone}
        />
      </div>
    </div>
  );
}
