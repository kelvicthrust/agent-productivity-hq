-- Per-step token counters from the verified CLI snapshot. Each value is the provider's own per-call figure, so nothing is
-- cumulative. A row written before this migration has NULL counters until the next verified read of its conversation
-- replaces it, and a NULL is "not measured" (never 0) everywhere the report sums them. Input and output together make
-- the recorded total; cache reads are a separate category that no total includes.
ALTER TABLE antigravity_activity ADD COLUMN input_tokens INTEGER CHECK (input_tokens IS NULL OR input_tokens >= 0);
ALTER TABLE antigravity_activity ADD COLUMN output_tokens INTEGER CHECK (output_tokens IS NULL OR output_tokens >= 0);
ALTER TABLE antigravity_activity ADD COLUMN cache_read_tokens INTEGER CHECK (cache_read_tokens IS NULL OR cache_read_tokens >= 0);
ALTER TABLE antigravity_activity ADD COLUMN model TEXT;

DROP VIEW report_activity;
CREATE VIEW report_activity AS
  SELECT session_id, provider, occurred_at, provider_total FROM usage_event
  UNION ALL
  SELECT session_id, 'antigravity', occurred_at,
         CASE WHEN input_tokens IS NULL OR output_tokens IS NULL THEN NULL ELSE input_tokens + output_tokens END
    FROM antigravity_activity;
