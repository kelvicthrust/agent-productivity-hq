import { expect, it } from 'vitest';
import { layoutGroup } from '../../src/client/features/usage/treeModel';
import type { Session } from '../../src/shared/contracts/usage';

const base = {
  provider: 'antigravity',
  nameLead: 'Fixture',
  named: false,
  providerSessionRef: 'ref',
  tokens: 1,
  startedAt: '2026-11-05T00:00:00.000Z',
  startedBasis: 'first_event',
  firstEventAt: '2026-11-05T00:00:00.000Z',
  lastEventAt: '2026-11-05T00:00:00.000Z',
  linkStatus: 'repo_unknown',
  linkedPrs: [],
} satisfies Omit<Session, 'id' | 'kind'>;

it('says an orphan’s parent is under Unknown relationship only when that list holds it', () => {
  const parent: Session = { ...base, id: 10, kind: 'unknown' };
  const listed: Session = { ...base, id: 11, kind: 'child', parentId: 10 };
  const away: Session = { ...base, id: 12, kind: 'child', parentId: 99 };
  const nodes = layoutGroup(
    'unknown',
    { roots: [], orphans: [listed, away], unknown: [parent], remaining: 0 },
    { has: () => false, toggle: () => {} },
  );
  const details = nodes.flatMap((node) => (node.kind === 'session' ? [node.details] : []));
  expect(details).toEqual([
    ['parent under Unknown relationship'],
    ['parent outside current filters'],
  ]);
});

it('says an orphan’s parent is listed in this group when another orphan is its parent', () => {
  const parent: Session = { ...base, id: 20, kind: 'child', parentId: 99 };
  const subagent: Session = { ...base, id: 21, kind: 'child', parentId: 20 };
  const nodes = layoutGroup(
    'unknown',
    { roots: [], orphans: [parent, subagent], unknown: [], remaining: 0 },
    { has: () => false, toggle: () => {} },
  );
  const details = nodes.flatMap((node) => (node.kind === 'session' ? [node.details] : []));
  expect(details).toEqual([['parent outside current filters'], ['parent listed in this group']]);
});
