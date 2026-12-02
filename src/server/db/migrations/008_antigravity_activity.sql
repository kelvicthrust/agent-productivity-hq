-- Extend the two provider constraints without changing app-owned session IDs or any of their references.
-- migrate.ts checks referential integrity before committing the table rebuild.
CREATE TABLE source_state_next (
  source_id TEXT PRIMARY KEY CHECK (source_id IN ('codex','claude','antigravity','paseo','github','chatgpt_account','claude_account')),
  status TEXT NOT NULL, location TEXT, oldest_event_at INTEGER, last_success_at INTEGER,
  last_attempt_at INTEGER, last_attempt_result TEXT,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,   -- T5: reset to 0 by any succeeded/partial attempt; +1 per failed attempt; drives "failed again"
  error_code TEXT, error_detail TEXT,
  unreadable_count INTEGER NOT NULL DEFAULT 0, unsupported_count INTEGER NOT NULL DEFAULT 0,
  adapter_version TEXT, extra_json TEXT) STRICT;
INSERT INTO source_state_next SELECT * FROM source_state;
DROP TABLE source_state;
ALTER TABLE source_state_next RENAME TO source_state;

CREATE TABLE session_next (
  id INTEGER PRIMARY KEY, provider TEXT NOT NULL CHECK (provider IN ('codex','claude','antigravity')),
  provider_session_id TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('root','child','unknown')),
  parent_session_id INTEGER REFERENCES session(id), parent_basis TEXT CHECK (parent_basis IN ('native','paseo')),
  native_kind TEXT,                         -- e.g. 'claude_subagent','codex_subagent','paseo'
  recorded_name TEXT, name_source TEXT,     -- 'provider_title'|'paseo'
  repo_id TEXT, repo_basis TEXT, cwd TEXT, git_branch TEXT,
  paseo_agent_id TEXT REFERENCES paseo_agent(id), workspace_label TEXT,
  started_at INTEGER NOT NULL,              -- T5: the "Started" time. Set once, only ever moved earlier, never recomputed from pruned events
  started_basis TEXT NOT NULL CHECK (started_basis IN ('source_start','first_event')),
  first_event_at INTEGER, last_event_at INTEGER, last_model TEXT,
  UNIQUE (provider, provider_session_id)) STRICT;
INSERT INTO session_next SELECT * FROM session;
DROP TABLE session;
ALTER TABLE session_next RENAME TO session;

CREATE TRIGGER links_dirty_session_insert AFTER INSERT ON session
BEGIN
  UPDATE app_meta SET value = '1' WHERE key = 'links_dirty' AND value <> '1';
END;

CREATE TRIGGER links_dirty_session_update AFTER UPDATE OF id, repo_id, git_branch, started_at, last_event_at ON session
WHEN NEW.id IS NOT OLD.id
  OR NEW.repo_id IS NOT OLD.repo_id
  OR NEW.git_branch IS NOT OLD.git_branch
  OR COALESCE(NEW.last_event_at, NEW.started_at) IS NOT COALESCE(OLD.last_event_at, OLD.started_at)
BEGIN
  UPDATE app_meta SET value = '1' WHERE key = 'links_dirty' AND value <> '1';
END;

CREATE TRIGGER links_dirty_session_delete AFTER DELETE ON session
BEGIN
  UPDATE app_meta SET value = '1' WHERE key = 'links_dirty' AND value <> '1';
END;

-- Activity evidence is independent from measured token usage. It never writes usage_event.
CREATE TABLE antigravity_snapshot (
  session_id INTEGER PRIMARY KEY REFERENCES session(id) ON DELETE CASCADE,
  verified_at INTEGER NOT NULL,
  stale INTEGER NOT NULL DEFAULT 0 CHECK (stale IN (0, 1))
) STRICT;

CREATE TABLE antigravity_activity (
  session_id INTEGER NOT NULL REFERENCES antigravity_snapshot(session_id) ON DELETE CASCADE,
  step_index INTEGER NOT NULL CHECK (step_index >= 0),
  occurred_at INTEGER NOT NULL,
  PRIMARY KEY (session_id, step_index)
) STRICT;
CREATE INDEX antigravity_activity_time ON antigravity_activity (occurred_at);

CREATE VIEW report_activity AS
  SELECT session_id, provider, occurred_at, provider_total FROM usage_event
  UNION ALL
  SELECT session_id, 'antigravity', occurred_at, NULL FROM antigravity_activity;
