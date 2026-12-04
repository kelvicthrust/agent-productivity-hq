import assert from 'node:assert/strict';
import test from 'node:test';
import {
  agentMeta,
  buildSessions,
  groupSessions,
  layoutScene,
  stateWords,
} from '../client/native-hq-art.generated.mjs';
import { inkFrames } from '../client/native-hq-boil.generated.ts';
import { fitRoomLettering, playpenWidth } from '../client/native-hq-letter-metrics.ts';
import type { RosterAgent } from '../client/native-types.ts';

function agent(id: string, changes: Partial<RosterAgent> = {}): RosterAgent {
  return {
    id,
    provider: 'claude',
    kind: 'root',
    parentId: null,
    parentAway: false,
    title: 'Build HQ',
    repo: 'owner/hq',
    workspace: null,
    state: 'working',
    activity: 'editing',
    since: '2026-11-21T12:00:00.000Z',
    startedAt: null,
    waitReason: null,
    confidence: 'reported',
    seenBy: { paseo: true },
    ...changes,
  };
}

test('the generated native roster labels Antigravity and a recorded Neon selection', () => {
  const neon = agent('neon', {
    provider: 'antigravity',
    model: 'gemini-4-neon',
    thinking: 'high',
  });
  assert.equal(agentMeta(neon), 'Antigravity · Gemini 4 Neon (high) · owner/hq');
});

test('the native scene nests an Antigravity subagent rabbit beside its captain rabbit', () => {
  const lead = agent('a-agy-parent', {
    provider: 'antigravity',
    model: 'gemini-4-neon',
    thinking: 'high',
    title: 'Investigate subagents',
    activity: 'delegating',
  });
  const helper = agent('a-agy-child', {
    provider: 'antigravity',
    kind: 'child',
    parentId: lead.id,
    title: null,
    repo: null,
    activity: 'reading',
    confidence: 'inferred',
    seenBy: { paseo: false },
  });
  const nowMs = Date.parse(lead.since);
  const { focus } = groupSessions([lead, helper]);
  assert.equal(focus.length, 1);
  assert.equal(focus[0]?.root.children.length, 1);
  const scene = layoutScene(null, focus, { columns: 2, nowMs });
  assert.equal(scene.rooms.length, 1);
  assert.equal(scene.rooms[0]?.detail, 'captain + 1');
  assert.deepEqual(
    scene.rooms[0]?.characters.map((c) => [c.provider, c.captain, c.pose, c.caption]),
    [
      ['antigravity', true, 'working', 'delegating'],
      ['antigravity', false, 'reading', 'reading'],
    ],
  );
});

test('the native scene retains room slots when the sessions reorder and a helper stays with its parent', () => {
  const lead = agent('a');
  const helper = agent('helper', { provider: 'codex', kind: 'child', parentId: lead.id });
  const solo = agent('b');
  const options = { columns: 3 as const, nowMs: Date.parse(lead.since) };
  const first = layoutScene(null, buildSessions([lead, helper, solo]), options);
  assert.deepEqual(
    first.rooms.map((room) => [room.id, room.slot, room.characters.length]),
    [
      ['a', 0, 2],
      ['b', 1, 1],
    ],
  );
  const waiting = { ...solo, state: 'waiting' as const, waitReason: 'permission' as const };
  const nextSessions = buildSessions([waiting, lead, helper]);
  const next = layoutScene(first, nextSessions, options);
  assert.deepEqual(
    next.rooms.map((room) => [room.id, room.slot]),
    [
      ['a', 0],
      ['b', 1],
    ],
  );
  assert.equal(next.cells, 3);
});

test('the native roster and scene show a last reported background snapshot', () => {
  const parent = agent('parent', {
    state: 'idle',
    backgroundWork: {
      subagents: 0,
      shellJobs: 1,
      monitors: 0,
      reportedAt: '2026-11-21T11:52:00.000Z',
      stale: false,
    },
  });
  const nowMs = Date.parse(parent.since);
  const { focus, recentIdle } = groupSessions([parent]);
  assert.equal(focus.length, 1);
  assert.equal(recentIdle.length, 0);
  assert.equal(
    stateWords(parent, nowMs),
    'Idle for under a minute · 1 shell job · last reported 8 min ago',
  );
  const scene = layoutScene(null, focus, { columns: 1, nowMs });
  assert.equal(scene.rooms[0].characters[0].caption, 'reported work');
});

test('the native scene loads and formats counts without Intl.PluralRules', async () => {
  const original = Intl.PluralRules;
  Object.defineProperty(Intl, 'PluralRules', { value: undefined });
  try {
    // Use a new module instance so its initialization runs with PluralRules unavailable.
    const path = new URL(
      '../client/native-hq-art.generated.mjs?without-plural-rules',
      import.meta.url,
    );
    const art: typeof import('../client/native-hq-art.generated.mjs') = await import(path.href);
    const parent = agent('parent', { state: 'idle' });
    const nowMs = Date.parse(parent.since);
    const backgroundWork = {
      subagents: 0,
      monitors: 0,
      reportedAt: new Date(nowMs - 8 * 60_000).toISOString(),
      stale: false,
    };

    assert.equal(
      art.stateWords({ ...parent, backgroundWork: { ...backgroundWork, shellJobs: 1 } }, nowMs),
      'Idle for under a minute · 1 shell job · last reported 8 min ago',
    );
    assert.equal(
      art.stateWords({ ...parent, backgroundWork: { ...backgroundWork, shellJobs: 2 } }, nowMs),
      'Idle for under a minute · 2 shell jobs · last reported 8 min ago',
    );
  } finally {
    Object.defineProperty(Intl, 'PluralRules', { value: original });
  }
});

test('outlined lettering fits wide names and keeps the session state on the sign', () => {
  const measure = (text: string) => playpenWidth(text, 13);
  const room = 120;
  const place = 'WWWWWWWWWWWWWW';
  const detail = 'captain + 3';
  const title = fitRoomLettering(place, room, measure);
  const secondLine = fitRoomLettering(`${place} · ${detail}`, room, measure, detail);
  assert.ok(title.endsWith('…'));
  assert.ok(measure(title) <= room);
  assert.ok(secondLine.endsWith(detail));
  assert.ok(measure(secondLine) <= room);
});

test('a narrow scene labels workspace rooms and subagents whose parent is absent', () => {
  const workspace = agent('paseo', { title: 'Assess PDLC workflow' });
  const child = agent('a123456789abc', { kind: 'child', parentAway: true, title: null });
  const scene = layoutScene(null, buildSessions([workspace, child]), {
    columns: 1,
    nowMs: Date.parse(workspace.since),
  });
  assert.equal(scene.rooms.find((room) => room.id === workspace.id)?.name, 'Assess PDLC workflow');
  assert.equal(scene.rooms.find((room) => room.id === child.id)?.name, 'Subagent · 789abc');
});

test('both palettes have three distinct transparent frames for each roof and ground loop', () => {
  for (const palette of Object.values(inkFrames)) {
    for (const [kind, frames] of Object.entries(palette)) {
      assert.equal(new Set(frames).size, 3);
      for (const uri of frames) {
        const png = Buffer.from(uri.split(',')[1], 'base64');
        assert.equal(png.subarray(1, 4).toString(), 'PNG');
        assert.equal(png.readUInt32BE(16), 1000);
        assert.equal(png.readUInt32BE(20), kind === 'roof' ? 48 : 14);
        assert.equal(png.readUInt8(25), 6);
      }
    }
  }
  assert.notDeepEqual(inkFrames.light.roof, inkFrames.dark.roof);
  assert.notDeepEqual(inkFrames.light.ground, inkFrames.dark.ground);
});
