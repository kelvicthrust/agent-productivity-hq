import assert from 'node:assert/strict';
import test from 'node:test';
import type { Bucket } from '../shared/report-contracts.ts';
import { layoutAlignedChart } from '../shared/reporting-chart-layout.ts';
import { tokenProvidersIn } from '../shared/token-providers.ts';
import { providersIn } from '../shared/reporting-chart-model.ts';

function bucket(day: number, tokens: Bucket['tokens'], usage: Bucket['usage']): Bucket {
  const date = `2026-11-0${day}`;
  return {
    start: date,
    end: date,
    label: date,
    short: String(day),
    prs: 1,
    delivery: 'ok',
    tokens,
    usage,
  };
}

test('lists Antigravity as a third chart provider only where the series carries it', () => {
  const withAntigravity = [
    bucket(
      1,
      { codex: 10, claude: 5, antigravity: 30 },
      { rail: 'partial', antigravity: 'partial' },
    ),
  ];
  assert.deepEqual(providersIn(withAntigravity), ['codex', 'claude', 'antigravity']);
  assert.deepEqual(providersIn([bucket(1, { codex: 10, claude: 5 }, { rail: 'ok' })]), [
    'codex',
    'claude',
  ]);
  assert.deepEqual(providersIn([bucket(1, {}, {})]), ['codex', 'claude']);
});

test('stacks an Antigravity segment with its own value and leaves an unmeasured one out', () => {
  const layout = layoutAlignedChart(
    [
      bucket(1, { codex: 10, claude: 5, antigravity: 30 }, { rail: 'partial' }),
      bucket(2, { antigravity: null }, { antigravity: 'partial', rail: 'partial' }),
    ],
    720,
  );
  const [measured, unmeasured] = layout.buckets;
  assert.equal(measured?.usage.kind, 'stack');
  assert.deepEqual(
    measured?.usage.kind === 'stack' && measured.usage.segments.map((s) => [s.provider, s.value]),
    [
      ['codex', 10],
      ['claude', 5],
      ['antigravity', 30],
    ],
  );
  assert.notEqual(unmeasured?.usage.kind, 'stack');
});

test('adds Antigravity to the token providers after Codex and Claude Code only when the API reports it', () => {
  assert.deepEqual(tokenProvidersIn('all', true), ['codex', 'claude', 'antigravity']);
  assert.deepEqual(tokenProvidersIn('all', false), ['codex', 'claude']);
  assert.deepEqual(tokenProvidersIn('antigravity', true), ['antigravity']);
  assert.deepEqual(tokenProvidersIn('codex', false), ['codex']);
});
