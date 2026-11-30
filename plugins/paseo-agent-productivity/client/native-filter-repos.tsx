import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import type { Repo } from './native-types.ts';
import {
  NativeActions,
  NativeButton,
  NativeInput,
  NativeProblem,
  NativeText,
} from './native-ui.tsx';

export function NativeFilterRepos({
  repos,
  selected,
  pending,
  failed,
  retry,
  onChange,
  onDone,
}: {
  repos: readonly Repo[];
  selected: readonly string[];
  pending: boolean;
  failed: boolean;
  retry(): void;
  onChange(ids: string[]): void;
  onDone(): void;
}) {
  const [search, setSearch] = useState('');
  const known = new Set(repos.map((repo) => repo.id));
  const rows = [
    ...repos.map((repo) => ({
      id: repo.id,
      name: repo.displayName,
      inaccessible: repo.accessState === 'inaccessible',
    })),
    ...selected.filter((id) => !known.has(id)).map((id) => ({ id, name: id, inaccessible: false })),
  ];
  const query = search.trim().toLowerCase();
  const matches = rows.filter((row) => `${row.name} ${row.id}`.toLowerCase().includes(query));

  return (
    <View style={{ gap: 8 }}>
      {pending ? (
        <NativeText tone="foregroundMuted" announce>
          Loading repositories…
        </NativeText>
      ) : failed ? (
        <View style={{ gap: 8 }}>
          <NativeProblem message="The repository list could not be loaded." />
          <NativeButton label="Try again" onPress={retry} />
        </View>
      ) : rows.length === 0 ? (
        <NativeText tone="foregroundMuted">No tracked repositories yet.</NativeText>
      ) : (
        <>
          <NativeInput
            accessibilityLabel="Search repositories"
            placeholder="Search repositories"
            value={search}
            onChangeText={setSearch}
          />
          {matches.length === 0 ? (
            <NativeText tone="foregroundMuted" announce>
              No matching repositories.
            </NativeText>
          ) : (
            <ScrollView
              accessibilityLabel="Tracked repositories"
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
              style={{ maxHeight: 192 }}
              contentContainerStyle={{ gap: 4 }}
            >
              {matches.map((row) => {
                const checked = selected.includes(row.id);
                const note = row.inaccessible
                  ? ' (inaccessible)'
                  : known.has(row.id)
                    ? ''
                    : ' (not tracked)';
                return (
                  <NativeButton
                    key={row.id}
                    label={row.name + note}
                    icon={checked ? 'SquareCheck' : 'Square'}
                    selected={checked}
                    disabled={row.inaccessible && !checked}
                    onPress={() =>
                      onChange(
                        checked ? selected.filter((id) => id !== row.id) : [...selected, row.id],
                      )
                    }
                    style={{ alignSelf: 'stretch', justifyContent: 'flex-start' }}
                  />
                );
              })}
            </ScrollView>
          )}
        </>
      )}
      <NativeText tone="foregroundMuted" size={12}>
        Applies to local usage and merged PRs. A selection excludes sessions with unknown or
        untracked repos. Account-reported usage keeps its own scope.
      </NativeText>
      <NativeActions trailing>
        <NativeButton label="All repos" onPress={() => onChange([])} />
        <NativeButton label="Done" primary onPress={onDone} />
      </NativeActions>
    </View>
  );
}
