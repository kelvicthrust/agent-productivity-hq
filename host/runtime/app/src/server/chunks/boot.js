import { t as __name } from "./rolldown-runtime.js";
import { C as minDate, D as todayIn, E as rangeBounds, O as utcBounds, S as lookbackStart, T as previousRange, _ as diffDays, a as WorkReviewWorkerError, b as isTimeZone, c as WORK_REVIEW_REVOKE_URL, d as addDays, f as bucketIndexOf, g as defaultGranularity, h as dateInZone, i as createWorkReviewWorker, k as weekEnd, l as WORK_REVIEW_TOKEN_URL, m as checkRange, o as NetError, p as bucketsFor, r as canSendWorkReviewText, s as WORK_REVIEW_JWKS_URL, v as formatDayLong, w as presetRange, x as isoWeekday, y as isDateString } from "./worker.js";
import { C as Int, D as Scope, E as ProviderFilter, O as TokenCount, S as Instant, T as Provider, _ as AntigravityLedger, a as GithubAppRequest, b as DeliveryCoverage, c as ClaudePlanLimitsState, d as ResetRequest, f as SourceStatus, g as AntigravityActivity, h as ActivityProvider, k as UsageCoverage, l as RefreshRequest, m as AccountReport, n as ChatgptDeviceOffer, o as UsageCaptureRequest, p as LinkHealth, r as ClaudePlanLimitsCheckRequest, s as AccountStatus, t as CapturePreviewAction, u as RefreshRun, v as AuthorFilter, w as LinkClass, x as Granularity, y as DateString } from "./accounts.js";
import { LOOPBACK_HOST, baseUrl } from "../lib/config.js";
import { createHash, createPublicKey, randomBytes, randomUUID, timingSafeEqual, verify } from "node:crypto";
import { accessSync, appendFileSync, chmodSync, closeSync, constants, createReadStream, existsSync, fchmodSync, fchownSync, fstatSync, fsyncSync, ftruncateSync, linkSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, realpathSync, renameSync, rmSync, statSync, unlinkSync, writeFileSync, writeSync } from "node:fs";
import { basename, delimiter, dirname, extname, isAbsolute, join, posix, relative, resolve, sep } from "node:path";
import { createAdaptorServer } from "../../../vendor/node-server.js";
import { ZodError, z } from "../../../vendor/zod.js";
import { access, constants as constants$1, lstat, open, opendir, readFile, readdir, readlink, realpath, stat } from "node:fs/promises";
import { DatabaseSync } from "node:sqlite";
import { setImmediate, setTimeout as setTimeout$1 } from "node:timers/promises";
import * as zlib from "node:zlib";
import { createZstdDecompress } from "node:zlib";
import { homedir } from "node:os";
import { MAX_REGISTRY_BYTES, isTrustedRegistry, parseRegistryBytes } from "../integrations/claudeHooks/assets/claude-hook.mjs";
import { isDeepStrictEqual } from "node:util";
import { bodyLimit } from "../../../vendor/body-limit.js";
import { Hono } from "../../../vendor/hono.js";
import { HTTPException } from "../../../vendor/http-exception.js";
import { spawnSync } from "node:child_process";
import { generateSignedCookie, getSignedCookie } from "../../../vendor/cookie.js";
var ErrorCode = z.enum([
	"invalid_input",
	"invalid_range",
	"forbidden_origin",
	"not_found",
	"already_tracked",
	"refresh_running",
	"reset_in_progress",
	"repo_inaccessible",
	"github_not_connected",
	"github_app_required",
	"github_account_changed",
	"claude_settings_unreadable",
	"claude_statusline_unsupported",
	"claude_settings_conflict",
	"claude_hooks_blocked",
	"claude_hooks_unavailable",
	"claude_hooks_stale",
	"claude_hooks_failed",
	"upstream_unavailable",
	"internal"
]);
var ErrorEnvelope = z.object({ error: z.object({
	code: ErrorCode,
	message: z.string(),
	retryable: z.boolean(),
	details: z.record(z.string(), z.unknown()).optional()
}) });
var ERROR_STATUS = {
	invalid_input: 400,
	invalid_range: 400,
	forbidden_origin: 403,
	not_found: 404,
	already_tracked: 409,
	refresh_running: 409,
	reset_in_progress: 409,
	repo_inaccessible: 422,
	github_not_connected: 422,
	github_app_required: 422,
	github_account_changed: 409,
	claude_settings_unreadable: 422,
	claude_statusline_unsupported: 422,
	claude_settings_conflict: 409,
	claude_hooks_blocked: 422,
	claude_hooks_unavailable: 422,
	claude_hooks_stale: 409,
	claude_hooks_failed: 500,
	upstream_unavailable: 502,
	internal: 500
};
var RETRYABLE = /* @__PURE__ */ new Set([
	"upstream_unavailable",
	"refresh_running",
	"reset_in_progress",
	"internal"
]);
var ApiError = class extends Error {
	code;
	status;
	retryable;
	details;
	constructor(code, message, options = {}) {
		super(message);
		this.name = "ApiError";
		this.code = code;
		this.status = options.status ?? ERROR_STATUS[code];
		this.retryable = options.retryable ?? RETRYABLE.has(code);
		this.details = options.details;
	}
	toEnvelope() {
		return { error: {
			code: this.code,
			message: this.message,
			retryable: this.retryable,
			...this.details ? { details: this.details } : {}
		} };
	}
};
function ensureDir(dir) {
	mkdirSync(dir, {
		recursive: true,
		mode: 448
	});
	chmodSync(dir, 448);
}
function ensureFile(path) {
	if (!existsSync(path)) closeSync(openSync(path, "a", 384));
	chmodSync(path, 384);
}
function hardenFiles(dir, prefix) {
	for (const name of readdirSync(dir)) {
		if (!name.startsWith(prefix)) continue;
		const path = join(dir, name);
		if (statSync(path).isFile()) chmodSync(path, 384);
	}
}
// src/server/db/open.js
var BUSY_TIMEOUT_MS = 5e3;
function tryDirectoryLock(path) {
	ensureFile(path);
	const db = new DatabaseSync(path, { timeout: 0 });
	try {
		db.exec("BEGIN IMMEDIATE");
		return db;
	} catch (error) {
		db.close();
		const code = error.errcode;
		if (code !== void 0 && (code & 255) === 5) return null;
		throw error;
	}
}
function openDatabase(path) {
	ensureFile(path);
	const db = new DatabaseSync(path);
	db.exec(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
	db.exec("PRAGMA journal_mode = WAL");
	db.exec("PRAGMA synchronous = NORMAL");
	db.exec("PRAGMA foreign_keys = ON");
	hardenFiles(dirname(path), basename(path));
	return db;
}
function checkIntegrity(path) {
	if (!existsSync(path)) return { ok: true };
	let db;
	try {
		db = new DatabaseSync(path, { readOnly: true });
		const first = db.prepare("PRAGMA quick_check").all()[0]?.quick_check;
		return first === "ok" ? { ok: true } : {
			ok: false,
			reason: `quick_check: ${String(first ?? "no result").slice(0, 200)}`
		};
	} catch (error) {
		return {
			ok: false,
			reason: error.message.slice(0, 200)
		};
	} finally {
		try {
			db?.close();
		} catch {}
	}
}
function inTransaction(db, fn) {
	db.exec("BEGIN IMMEDIATE");
	try {
		const result = fn();
		db.exec("COMMIT");
		return result;
	} catch (error) {
		if (db.isTransaction) db.exec("ROLLBACK");
		throw error;
	}
}
// src/server/db/queries/sources.js
function parseSources(json) {
	try {
		const value = JSON.parse(json);
		return value && typeof value === "object" && !Array.isArray(value) ? value : {};
	} catch {
		return {};
	}
}
var toRun = (row) => ({
	id: row.id,
	trigger: row.trigger,
	startedAt: row.started_at,
	finishedAt: row.finished_at,
	state: row.state,
	sources: parseSources(row.per_source_json),
	linkRebuild: row.link_rebuild_result
});
function createRun(db, run) {
	const result = db.prepare("INSERT INTO refresh_run (trigger, started_at, finished_at, state, per_source_json, link_rebuild_result) VALUES (?, ?, NULL, 'running', ?, ?)").run(run.trigger, run.startedAt, JSON.stringify(run.sources), run.rebuildLinks ? "pending" : null);
	return Number(result.lastInsertRowid);
}
function getRun(db, id) {
	const row = db.prepare("SELECT * FROM refresh_run WHERE id = ?").get(id);
	return row ? toRun(row) : null;
}
function getLatestRun(db) {
	const row = db.prepare("SELECT * FROM refresh_run ORDER BY id DESC LIMIT 1").get();
	return row ? toRun(row) : null;
}
function getRunningRun(db) {
	const row = db.prepare("SELECT * FROM refresh_run WHERE state = 'running' ORDER BY id DESC LIMIT 1").get();
	return row ? toRun(row) : null;
}
function updateRunSources(db, id, sources) {
	db.prepare("UPDATE refresh_run SET per_source_json = ? WHERE id = ? AND state = 'running'").run(JSON.stringify(sources), id);
}
function finishRun(db, id, result) {
	db.prepare("UPDATE refresh_run SET state = ?, finished_at = ?, per_source_json = ? WHERE id = ? AND state = 'running'").run(result.state, result.finishedAt, JSON.stringify(result.sources), id);
}
function parseExtra(json) {
	if (!json) return {};
	try {
		const value = JSON.parse(json);
		return value && typeof value === "object" && !Array.isArray(value) ? value : {};
	} catch {
		return {};
	}
}
var toSource$1 = /* @__PURE__ */ __name((row) => ({
	sourceId: row.source_id,
	status: row.status,
	location: row.location,
	oldestEventAt: row.oldest_event_at,
	lastSuccessAt: row.last_success_at,
	lastAttemptAt: row.last_attempt_at,
	lastAttemptResult: row.last_attempt_result,
	consecutiveFailures: row.consecutive_failures,
	errorCode: row.error_code,
	errorDetail: row.error_detail,
	unreadableCount: row.unreadable_count,
	unsupportedCount: row.unsupported_count,
	extra: parseExtra(row.extra_json)
}), "toSource");
function listSourceStates(db) {
	return db.prepare("SELECT * FROM source_state ORDER BY source_id").all().map(toSource$1);
}
function getSourceState(db, sourceId) {
	const row = db.prepare("SELECT * FROM source_state WHERE source_id = ?").get(sourceId);
	return row ? toSource$1(row) : null;
}
function recordAttempt(db, outcome) {
	return inTransaction(db, () => {
		const before = getSourceState(db, outcome.sourceId);
		const failures = outcome.result === "failed" ? (before?.consecutiveFailures ?? 0) + 1 : 0;
		const success = outcome.result === "failed" ? before?.lastSuccessAt ?? null : outcome.at;
		db.prepare(`INSERT INTO source_state (source_id, status, location, oldest_event_at, last_success_at, last_attempt_at, last_attempt_result,
         consecutive_failures, error_code, error_detail, unreadable_count, unsupported_count, adapter_version, extra_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (source_id) DO UPDATE SET
         status = excluded.status,
         location = COALESCE(excluded.location, source_state.location),
         oldest_event_at = COALESCE(excluded.oldest_event_at, source_state.oldest_event_at),
         last_success_at = excluded.last_success_at,
         last_attempt_at = excluded.last_attempt_at,
         last_attempt_result = excluded.last_attempt_result,
         consecutive_failures = excluded.consecutive_failures,
         error_code = excluded.error_code,
         error_detail = excluded.error_detail,
         unreadable_count = excluded.unreadable_count,
         unsupported_count = excluded.unsupported_count,
         adapter_version = COALESCE(excluded.adapter_version, source_state.adapter_version)`).run(outcome.sourceId, outcome.status, outcome.location ?? null, outcome.oldestEventAt ?? null, success, outcome.at, outcome.result, failures, outcome.result === "failed" ? outcome.errorCode ?? null : null, outcome.result === "failed" ? outcome.errorDetail ?? null : null, outcome.unreadable ?? 0, outcome.unsupported ?? 0, outcome.adapterVersion ?? null, "{}");
		return failures;
	});
}
function recordDiscovery(db, outcome) {
	db.prepare(`INSERT INTO source_state (source_id, status, location) VALUES (?, ?, ?)
     ON CONFLICT (source_id) DO UPDATE SET
       status = excluded.status,
       location = COALESCE(excluded.location, source_state.location)`).run(outcome.sourceId, outcome.status, outcome.location ?? null);
}
// src/server/collectors/claude/files.js
var SET_ASIDE = /\.orphaned-[^/]*\.jsonl$|\.jsonl\.superseded-/;
var SUFFIX = ".jsonl";
function claudeSubagentSessionId(parentId, stem) {
	return `${parentId}:${stem}`;
}
function transcriptStem(name) {
	if (!name.endsWith(SUFFIX) || SET_ASIDE.test(name)) return null;
	const stem = name.slice(0, -6);
	return stem === "" ? null : stem;
}
function classifyTranscript(relativePath) {
	const parts = relativePath.split("/");
	if (parts.length === 2) {
		const stem = transcriptStem(parts[1] ?? "");
		return stem === null ? null : {
			kind: "main",
			sessionId: stem
		};
	}
	if (parts.length === 4 && parts[2] === "subagents") {
		const parentId = parts[1] ?? "";
		const stem = transcriptStem(parts[3] ?? "");
		if (parentId === "" || stem === null) return null;
		return {
			kind: "subagent",
			sessionId: claudeSubagentSessionId(parentId, stem),
			parentId
		};
	}
	return null;
}
async function projectRoots(configDirs, signal) {
	const seen = /* @__PURE__ */ new Set();
	const roots = [];
	for (const dir of configDirs) {
		if (signal?.aborted) break;
		if (dir === "") continue;
		const root = join(dir, "projects");
		const identity = await realpath(root).catch(() => resolve(root));
		if (signal?.aborted) break;
		if (seen.has(identity)) continue;
		seen.add(identity);
		roots.push(root);
	}
	return roots;
}
// src/shared/domain/claude-usage-rank.js
function prefersClaudeUsage(next, previous) {
	if (next.sidechain !== previous.sidechain) return previous.sidechain;
	if (next.total !== previous.total) return next.total > previous.total;
	if (next.hasSpeed !== previous.hasSpeed) return next.hasSpeed;
	return next.path !== void 0 && previous.path !== void 0 && next.path < previous.path;
}
// src/server/db/queries/ingest.js
var FIGURES = [
	"session_id",
	"occurred_at",
	"model",
	"input_tokens",
	"cached_input_tokens",
	"cache_write_tokens",
	"cache_read_tokens",
	"output_tokens",
	"reasoning_tokens",
	"provider_total"
];
function createEventWriter(db) {
	const find = db.prepare(`SELECT id, source_file_id, claude_sidechain, claude_has_speed, ${FIGURES.join(", ")}
       FROM usage_event WHERE provider = ? AND dedupe_key = ?`);
	const pathOf = db.prepare("SELECT path FROM source_file WHERE id = ?");
	const insert = db.prepare(`INSERT INTO usage_event (provider, dedupe_key, session_id, occurred_at, model, input_tokens, cached_input_tokens,
       cache_write_tokens, cache_read_tokens, output_tokens, reasoning_tokens, provider_total, source_file_id,
       claude_sidechain, claude_has_speed)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
	const update = db.prepare(`UPDATE usage_event SET session_id = ?, occurred_at = ?, model = ?, input_tokens = ?, cached_input_tokens = ?,
       cache_write_tokens = ?, cache_read_tokens = ?, output_tokens = ?, reasoning_tokens = ?, provider_total = ?,
       source_file_id = COALESCE(?, source_file_id),
       claude_sidechain = COALESCE(?, claude_sidechain),
       claude_has_speed = COALESCE(?, claude_has_speed)
     WHERE id = ?`);
	return { write(event, mode) {
		const values = [
			event.sessionId,
			event.occurredAt,
			event.model,
			event.inputTokens,
			event.cachedInputTokens ?? 0,
			event.cacheWriteTokens ?? 0,
			event.cacheReadTokens ?? 0,
			event.outputTokens,
			event.reasoningTokens ?? 0,
			event.providerTotal
		];
		const existing = find.get(event.provider, event.dedupeKey);
		const sidechain = event.copy === void 0 ? null : Number(event.copy.sidechain);
		const speed = event.copy === void 0 ? null : Number(event.copy.hasSpeed);
		if (!existing) {
			insert.run(event.provider, event.dedupeKey, ...values, event.sourceFileId ?? null, sidechain, speed);
			return "inserted";
		}
		if (mode === "keep") return "skipped";
		if (mode === "survivor") {
			if (event.copy === void 0) throw new Error("A Claude usage copy must have a rank.");
			if (existing.claude_sidechain === null || existing.claude_has_speed === null) {
				stageLegacyClaudeCandidate(db, existing, {
					...event,
					copy: event.copy
				});
				return "skipped";
			}
			const stored = existing.source_file_id === null ? void 0 : pathOf.get(existing.source_file_id);
			if (!prefersClaudeUsage({
				...event.copy,
				total: event.providerTotal
			}, {
				sidechain: Boolean(existing.claude_sidechain),
				total: existing.provider_total,
				hasSpeed: Boolean(existing.claude_has_speed),
				...stored ? { path: stored.path } : {}
			})) return "skipped";
			update.run(...values, event.sourceFileId ?? null, sidechain, speed, existing.id);
			return "replaced";
		}
		if (mode === "replace-owned" && existing.source_file_id !== event.sourceFileId) return "skipped";
		if (mode === "replace" && existing.session_id !== event.sessionId && event.occurredAt >= existing.occurred_at) return "skipped";
		if (FIGURES.every((name, index) => existing[name] === values[index])) return "skipped";
		update.run(...values, event.sourceFileId ?? null, sidechain, speed, existing.id);
		return "replaced";
	} };
}
function stageLegacyClaudeCandidate(db, row, event) {
	const previous = db.prepare("SELECT owner_recovered, candidate_json FROM claude_legacy_candidate WHERE usage_event_id = ?").get(row.id);
	const best = previous ? JSON.parse(previous.candidate_json) : null;
	const candidate = best === null || prefersClaudeUsage({
		...event.copy,
		total: event.providerTotal
	}, {
		...best.copy,
		total: best.providerTotal
	}) ? event : best;
	const recovered = row.source_file_id !== null && row.source_file_id === event.sourceFileId;
	db.prepare(`INSERT INTO claude_legacy_candidate (usage_event_id, candidate_session_id, owner_recovered, candidate_json)
     VALUES (?, ?, ?, ?) ON CONFLICT (usage_event_id) DO UPDATE SET
       candidate_session_id = excluded.candidate_session_id,
       owner_recovered = excluded.owner_recovered, candidate_json = excluded.candidate_json`).run(row.id, candidate.sessionId, Number(recovered || Boolean(previous?.owner_recovered)), JSON.stringify(candidate));
}
function finishClaudeReconciliation(db) {
	inTransaction(db, () => {
		db.exec(`
      UPDATE usage_event AS e
        SET (session_id, occurred_at, model, input_tokens, cache_write_tokens, cache_read_tokens,
             output_tokens, provider_total, source_file_id, claude_sidechain, claude_has_speed) = (
          SELECT json_extract(candidate_json, '$.sessionId'),
                 json_extract(candidate_json, '$.occurredAt'),
                 json_extract(candidate_json, '$.model'),
                 json_extract(candidate_json, '$.inputTokens'),
                 json_extract(candidate_json, '$.cacheWriteTokens'),
                 json_extract(candidate_json, '$.cacheReadTokens'),
                 json_extract(candidate_json, '$.outputTokens'),
                 json_extract(candidate_json, '$.providerTotal'),
                 json_extract(candidate_json, '$.sourceFileId'),
                 json_extract(candidate_json, '$.copy.sidechain'),
                 json_extract(candidate_json, '$.copy.hasSpeed')
            FROM claude_legacy_candidate WHERE usage_event_id = e.id)
        WHERE e.id IN (SELECT usage_event_id FROM claude_legacy_candidate WHERE owner_recovered = 1);
      DELETE FROM claude_legacy_candidate WHERE owner_recovered = 1;
    `);
	});
}
function findSessionId(db, provider, providerSessionId) {
	return db.prepare("SELECT id FROM session WHERE provider = ? AND provider_session_id = ?").get(provider, providerSessionId)?.id ?? null;
}
function oldestEventAt(db, provider) {
	return db.prepare("SELECT MIN(occurred_at) AS oldest FROM usage_event WHERE provider = ?").get(provider).oldest;
}
function retainFileEvents(db, fileId, keep) {
	const rows = db.prepare("SELECT id, dedupe_key FROM usage_event WHERE source_file_id = ?").all(fileId);
	const remove = db.prepare("DELETE FROM usage_event WHERE id = ?");
	let removed = 0;
	for (const row of rows) {
		if (keep.has(row.dedupe_key)) continue;
		remove.run(row.id);
		removed += 1;
	}
	return removed;
}
function moveCodexFileEvents(db, from, to, providerSessionId) {
	db.prepare(`UPDATE usage_event SET source_file_id = ?
      WHERE source_file_id = ? AND provider = 'codex'
        AND session_id = (SELECT id FROM session WHERE provider = 'codex' AND provider_session_id = ?)`).run(to, from, providerSessionId);
}
function codexFileOwnsSession(db, fileId, providerSessionId) {
	return db.prepare(`SELECT 1 FROM usage_event e JOIN session s ON s.id = e.session_id
      WHERE e.source_file_id = ? AND s.provider = 'codex' AND s.provider_session_id = ? LIMIT 1`).get(fileId, providerSessionId) !== void 0;
}
function storedAdapterVersion(db, sourceId) {
	return db.prepare("SELECT adapter_version AS version FROM source_state WHERE source_id = ?").get(sourceId)?.version ?? null;
}
var toFile = (row) => ({
	id: row.id,
	sourceId: row.source_id,
	path: row.path,
	size: row.size,
	mtimeMs: row.mtime_ms,
	headHash: row.head_hash,
	readOffset: row.read_offset,
	state: row.state,
	unreadableLines: row.unreadable_lines,
	lastReadAt: row.last_read_at,
	normalizationVersion: row.normalization_version,
	codexParentId: row.codex_parent_id,
	codexParentVersion: row.codex_parent_version
});
function recordNormalization(db, fileId, version, parent) {
	db.prepare("UPDATE source_file SET normalization_version = ?, codex_parent_id = ?, codex_parent_version = ? WHERE id = ?").run(version, parent?.id ?? null, parent?.version ?? null, fileId);
}
function rememberCodexParent(db, fileId, parentId) {
	db.prepare("UPDATE source_file SET codex_parent_id = ? WHERE id = ?").run(parentId, fileId);
}
function unreconciledUsage(db, provider, version) {
	return (provider === "claude" ? db.prepare(`SELECT COUNT(*) AS n FROM usage_event WHERE provider = 'claude'
                   AND (claude_sidechain IS NULL OR claude_has_speed IS NULL)`).get() : db.prepare(`SELECT COUNT(*) AS n FROM usage_event WHERE provider = 'codex'
                   AND source_file_id IN (SELECT id FROM source_file
                     WHERE source_id = 'codex' AND normalization_version IS NOT ?)`).get(version)).n;
}
function refreshCodexSessionBounds(db, sessionId) {
	db.prepare(`UPDATE session SET
       (first_event_at, last_event_at) = (SELECT MIN(occurred_at), MAX(occurred_at)
                                          FROM usage_event WHERE session_id = ?),
       last_model = (SELECT model FROM usage_event WHERE session_id = ? AND model <> 'unknown'
                      ORDER BY occurred_at DESC, id DESC LIMIT 1)
      WHERE id = ?`).run(sessionId, sessionId, sessionId);
}
function listSourceFiles(db, sourceId) {
	return db.prepare("SELECT * FROM source_file WHERE source_id = ? ORDER BY path").all(sourceId).map(toFile);
}
function putSourceFile(db, file) {
	return db.prepare(`INSERT INTO source_file (source_id, path, size, mtime_ms, head_hash, read_offset, state, unreadable_lines, last_read_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (path) DO UPDATE SET
         source_id = excluded.source_id, size = excluded.size, mtime_ms = excluded.mtime_ms, head_hash = excluded.head_hash,
         read_offset = excluded.read_offset, state = excluded.state, unreadable_lines = excluded.unreadable_lines,
         last_read_at = excluded.last_read_at
       RETURNING id`).get(file.sourceId, file.path, file.size, file.mtimeMs, file.headHash, file.readOffset, file.state, file.unreadableLines, file.lastReadAt).id;
}
function unreadableTotals(db, sourceId) {
	return db.prepare(`SELECT COALESCE(SUM(unreadable_lines), 0) AS lines,
              COALESCE(SUM(CASE WHEN state = 'unreadable' THEN 1 ELSE 0 END), 0) AS files,
              COALESCE(SUM(CASE WHEN state = 'unsupported' THEN 1 ELSE 0 END), 0) AS unsupported
       FROM source_file WHERE source_id = ?`).get(sourceId);
}
// src/server/db/queries/meta.js
function getMeta(db, key) {
	return db.prepare("SELECT value FROM app_meta WHERE key = ?").get(key)?.value ?? null;
}
function setMeta(db, key, value) {
	db.prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(key, value);
}
function setMetaIfMissing(db, key, value) {
	db.prepare("INSERT INTO app_meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING").run(key, value);
	return getMeta(db, key) ?? value;
}
var getSchemaVersion = (db) => Number(getMeta(db, "schema_version") ?? 0);
function deleteMeta(db, key) {
	db.prepare("DELETE FROM app_meta WHERE key = ?").run(key);
}
// src/server/db/queries/link-health.js
var DIRTY = "links_dirty";
var LAST_SUCCESS = "links_last_rebuilt_at";
function readLinkHealth(db) {
	const last = getMeta(db, LAST_SUCCESS);
	if (last === null) return {
		state: "unavailable",
		lastSuccessfulAt: null
	};
	return {
		state: getMeta(db, DIRTY) === "1" ? "stale" : "fresh",
		lastSuccessfulAt: new Date(Number(last)).toISOString()
	};
}
function recordLinkRebuildResult(db, runId, result) {
	db.prepare("UPDATE refresh_run SET link_rebuild_result = ? WHERE id = ? AND link_rebuild_result = 'pending'").run(result, runId);
}
function recordComputedLinksSuccess(db, at, runId) {
	setMeta(db, LAST_SUCCESS, String(at));
	setMeta(db, DIRTY, "0");
	if (runId !== void 0) recordLinkRebuildResult(db, runId, "succeeded");
}
// src/server/db/queries/repos.js
function listRepoRows(db, sinceMs) {
	return db.prepare(`SELECT r.id, r.display_name, r.github_node_id, r.tracking_state, r.access_state, r.access_error, r.backfill_complete,
              r.last_sync_success_at, r.stopped_at,
              (SELECT COUNT(*) FROM pull_request p WHERE p.repo_id = r.id AND p.merged_at >= ?) AS merged
         FROM repo r
        ORDER BY r.display_name COLLATE NOCASE, r.id`).all(sinceMs).map((row) => ({
		id: row.id,
		displayName: row.display_name,
		githubNodeId: row.github_node_id,
		trackingState: row.tracking_state,
		accessState: row.access_state,
		accessError: row.access_error,
		backfillComplete: row.backfill_complete === 1,
		lastSyncSuccessAt: row.last_sync_success_at,
		stoppedAt: row.stopped_at,
		mergedSince: row.merged
	}));
}
var COLUMNS = `id, github_slug, github_node_id, display_name, tracking_state, access_state, access_error, added_at, stopped_at,
  backfill_complete, last_sync_started_at, last_sync_success_at, github_complete_started_at`;
var toRecord = (row) => ({
	id: row.id,
	slug: row.github_slug ?? row.id,
	nodeId: row.github_node_id,
	displayName: row.display_name,
	trackingState: row.tracking_state,
	accessState: row.access_state,
	accessError: row.access_error,
	addedAt: row.added_at,
	stoppedAt: row.stopped_at,
	backfillComplete: row.backfill_complete === 1,
	lastSyncStartedAt: row.last_sync_started_at,
	lastSyncSuccessAt: row.last_sync_success_at,
	completeStartedAt: row.github_complete_started_at
});
function getRepo(db, id) {
	const row = db.prepare(`SELECT ${COLUMNS} FROM repo WHERE id = ?`).get(id);
	return row ? toRecord(row) : null;
}
function getRepoByNodeId(db, nodeId) {
	const row = db.prepare(`SELECT ${COLUMNS} FROM repo WHERE github_node_id = ?`).get(nodeId);
	return row ? toRecord(row) : null;
}
function slugClaim(db, slug) {
	return db.prepare("SELECT repo_id, conflicted_at FROM github_repo_slug WHERE slug = ?").get(slug);
}
function getRepoBySlug(db, slug) {
	const claim = slugClaim(db, slug);
	return getRepo(db, claim?.conflicted_at === null ? claim.repo_id : slug);
}
function readRepoAliases(db) {
	const rows = db.prepare("SELECT slug, repo_id FROM github_repo_slug WHERE conflicted_at IS NULL").all();
	return new Map(rows.map((row) => [row.slug, row.repo_id]));
}
function readRepoRefClaims(db) {
	const rows = db.prepare("SELECT slug, repo_id, conflicted_at FROM github_repo_slug").all();
	return new Map(rows.map((row) => [row.slug, row]));
}
function resolveSessionRepoId(db, slug) {
	const claim = slugClaim(db, slug);
	return claim ? claim.conflicted_at === null ? claim.repo_id : null : slug;
}
function listActiveRepos(db) {
	return db.prepare(`SELECT ${COLUMNS} FROM repo WHERE tracking_state = 'active' ORDER BY id`).all().map(toRecord);
}
function recordRepoIdentity(db, repo, identity, now) {
	if (repo.nodeId === identity.nodeId && repo.slug === identity.id && repo.displayName === identity.displayName) return {
		matches: true,
		attributionChanged: false
	};
	const claim = slugClaim(db, identity.id);
	const slugOwner = getRepo(db, claim?.repo_id ?? identity.id);
	const nodeOwner = identity.nodeId === null ? null : getRepoByNodeId(db, identity.nodeId);
	if (slugOwner?.nodeId && identity.nodeId && slugOwner.nodeId !== identity.nodeId) return {
		matches: false,
		attributionChanged: db.prepare(`INSERT INTO github_repo_slug (slug, repo_id, conflicted_at) VALUES (?, ?, ?)
      ON CONFLICT (slug) DO UPDATE SET conflicted_at = excluded.conflicted_at
      WHERE github_repo_slug.conflicted_at IS NULL`).run(identity.id, slugOwner.id, now).changes > 0
	};
	if (slugOwner && slugOwner.id !== repo.id || nodeOwner && nodeOwner.id !== repo.id || repo.nodeId !== null && identity.nodeId !== repo.nodeId || identity.id !== repo.slug && repo.nodeId === null) return {
		matches: false,
		attributionChanged: false
	};
	const renamed = identity.id !== repo.slug;
	if (identity.id !== repo.id) {
		db.prepare("INSERT OR IGNORE INTO github_repo_slug (slug, repo_id) VALUES (?, ?)").run(identity.id, repo.id);
		if (renamed && (claim === void 0 || claim.conflicted_at === null)) db.prepare("UPDATE session SET repo_id = ? WHERE repo_id = ?").run(repo.id, identity.id);
	}
	if (renamed) db.prepare("UPDATE pull_request SET url = 'https://github.com/' || ? || '/pull/' || number WHERE repo_id = ?").run(identity.displayName, repo.id);
	db.prepare("UPDATE repo SET github_slug = ?, github_node_id = ?, display_name = ? WHERE id = ?").run(identity.id, identity.nodeId, identity.displayName, repo.id);
	return {
		matches: true,
		attributionChanged: renamed
	};
}
function trackRepo(db, input) {
	return inTransaction(db, () => {
		const found = (input.nodeId ? getRepoByNodeId(db, input.nodeId) : null) ?? getRepo(db, slugClaim(db, input.id)?.repo_id ?? input.id);
		if (!found) {
			db.prepare(`INSERT INTO repo (id, github_node_id, display_name, tracking_state, access_state, access_error, added_at, stopped_at,
           backfill_complete, last_sync_started_at, last_sync_success_at)
         VALUES (?, ?, ?, 'active', 'ok', NULL, ?, NULL, 0, NULL, NULL)`).run(input.id, input.nodeId, input.displayName, input.now);
			return {
				outcome: "added",
				repo: getRepo(db, input.id),
				attributionChanged: false
			};
		}
		const { matches, attributionChanged } = recordRepoIdentity(db, found, input, input.now);
		if (!matches) return {
			outcome: "identity_conflict",
			repo: found,
			attributionChanged
		};
		if (found.trackingState === "active") return {
			outcome: "already_tracked",
			repo: getRepo(db, found.id),
			attributionChanged
		};
		db.prepare(`UPDATE repo SET tracking_state = 'active', stopped_at = NULL, access_state = 'ok', access_error = NULL,
         backfill_complete = 0, last_sync_started_at = NULL, github_complete_started_at = NULL
       WHERE id = ?`).run(found.id);
		return {
			outcome: "reactivated",
			repo: getRepo(db, found.id),
			attributionChanged
		};
	});
}
function stopRepo(db, id, now) {
	return inTransaction(db, () => {
		const found = getRepoBySlug(db, id);
		if (!found) return "not_found";
		if (found.trackingState === "stopped") return "already_stopped";
		db.prepare("UPDATE repo SET tracking_state = 'stopped', stopped_at = ? WHERE id = ?").run(now, found.id);
		db.prepare("DELETE FROM github_sync_pass WHERE repo_id = ?").run(found.id);
		return "stopped";
	});
}
function setRepoAccess(db, id, access) {
	db.prepare("UPDATE repo SET access_state = ?, access_error = ? WHERE id = ?").run(access.state, access.state === "ok" ? null : access.error ?? null, id);
}
function markSyncStarted(db, id, now) {
	db.prepare("UPDATE repo SET last_sync_started_at = ? WHERE id = ?").run(now, id);
}
function markSyncFinished(db, id, finished) {
	if (!finished.complete) return;
	db.prepare("UPDATE repo SET backfill_complete = 1, last_sync_success_at = ? WHERE id = ?").run(finished.now, id);
}
// src/server/db/queries/links.js
var REF_SHAPE = {
	pr_url: /^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9._-]{1,100}#[1-9]\d{0,6}$/,
	commit: /^[0-9a-f]{7,40}$/,
	branch: /^[A-Za-z0-9][A-Za-z0-9._/@+-]{0,199}$/
};
var isRefIdentifier = (kind, value) => REF_SHAPE[kind].test(value);
function writeSessionRefs(db, sessionId, refs) {
	const upsert = db.prepare(`INSERT INTO session_ref (session_id, kind, value, observed_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (session_id, kind, value) DO UPDATE SET observed_at = MIN(session_ref.observed_at, excluded.observed_at)`);
	let stored = 0;
	let rejected = 0;
	for (const ref of refs) {
		if (!isRefIdentifier(ref.kind, ref.value) || !Number.isFinite(ref.observedAt)) {
			rejected += 1;
			continue;
		}
		upsert.run(sessionId, ref.kind, ref.value, Math.trunc(ref.observedAt));
		stored += 1;
	}
	return {
		stored,
		rejected
	};
}
function readLinkInputs(db) {
	const claims = readRepoRefClaims(db);
	const commits = /* @__PURE__ */ new Map();
	for (const row of db.prepare("SELECT pr_node_id, sha FROM pr_commit").all()) {
		const list = commits.get(row.pr_node_id) ?? [];
		list.push(row.sha);
		commits.set(row.pr_node_id, list);
	}
	return {
		prs: db.prepare("SELECT node_id, repo_id, number, merged_at, head_ref, merge_commit_sha FROM pull_request ORDER BY merged_at DESC, node_id").all().map((row) => ({
			nodeId: row.node_id,
			repoId: row.repo_id,
			number: row.number,
			mergedAt: row.merged_at,
			headRef: row.head_ref,
			mergeCommitSha: row.merge_commit_sha,
			commits: commits.get(row.node_id) ?? []
		})),
		sessions: db.prepare("SELECT id, provider, repo_id, git_branch, started_at, last_event_at FROM session WHERE provider <> 'antigravity' ORDER BY id").all().map((row) => ({
			id: row.id,
			provider: row.provider,
			repoId: row.repo_id,
			gitBranch: row.git_branch,
			startedAt: row.started_at,
			lastEventAt: row.last_event_at
		})),
		refs: db.prepare("SELECT session_id, kind, value, observed_at FROM session_ref ORDER BY session_id, kind, value").all().flatMap((row) => {
			let value = row.value;
			if (row.kind === "pr_url") {
				const separator = value.lastIndexOf("#");
				const claim = claims.get(value.slice(0, separator));
				if (claim) {
					if (claim.conflicted_at !== null && row.observed_at >= claim.conflicted_at) return [];
					value = `${claim.repo_id}${value.slice(separator)}`;
				}
			}
			return [{
				sessionId: row.session_id,
				kind: row.kind,
				value,
				observedAt: row.observed_at
			}];
		})
	};
}
var COMPUTED_BASIS = {
	evidence: ["pr_reference", "commit_match"],
	suggested: ["same_branch", "same_repo_window"]
};
function replaceComputedLinks(db, links, computedAt, runId) {
	for (const link of links) if (!COMPUTED_BASIS[link.class]?.includes(link.basis)) throw new TypeError(`A ${link.class} link cannot have the basis ${String(link.basis)}.`);
	return inTransaction(db, () => {
		db.exec("DELETE FROM pr_session_link");
		const insert = db.prepare(`INSERT INTO pr_session_link (pr_node_id, session_id, class, basis, computed_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT (pr_node_id, session_id) DO UPDATE SET class = excluded.class, basis = excluded.basis
         WHERE excluded.class = 'evidence' AND pr_session_link.class <> 'evidence'`);
		for (const link of links) insert.run(link.prNodeId, link.sessionId, link.class, link.basis, computedAt);
		recordComputedLinksSuccess(db, computedAt, runId);
		return db.prepare("SELECT COUNT(*) AS n FROM pr_session_link").get().n;
	});
}
function readPair(db, prNodeId, sessionId) {
	const pr = db.prepare("SELECT node_id, repo_id, number, merged_at FROM pull_request WHERE node_id = ?").get(prNodeId);
	const session = db.prepare("SELECT id, repo_id, started_at, last_event_at FROM session WHERE id = ? AND provider <> 'antigravity'").get(sessionId);
	const computed = db.prepare("SELECT class, basis FROM pr_session_link WHERE pr_node_id = ? AND session_id = ?").get(prNodeId, sessionId);
	const decision = db.prepare("SELECT decision, prior_class, prior_basis, decided_at FROM owner_link_decision WHERE pr_node_id = ? AND session_id = ?").get(prNodeId, sessionId);
	return {
		pr: pr ? {
			nodeId: pr.node_id,
			repoId: pr.repo_id,
			number: pr.number,
			mergedAt: pr.merged_at
		} : null,
		session: session ? {
			id: session.id,
			repoId: session.repo_id,
			startedAt: session.started_at,
			lastEventAt: session.last_event_at
		} : null,
		computed: computed ? {
			class: computed.class,
			basis: computed.basis
		} : null,
		decision: decision ? {
			decision: decision.decision,
			priorClass: decision.prior_class,
			priorBasis: decision.prior_basis,
			decidedAt: decision.decided_at
		} : null
	};
}
function changeDecision(db, prNodeId, sessionId, now, rule) {
	return inTransaction(db, () => {
		const before = readPair(db, prNodeId, sessionId);
		const change = rule(before);
		if (change.kind === "set") db.prepare(`INSERT INTO owner_link_decision (pr_node_id, session_id, decision, prior_class, prior_basis, decided_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT (pr_node_id, session_id) DO UPDATE SET decision = excluded.decision, prior_class = excluded.prior_class,
           prior_basis = excluded.prior_basis, decided_at = excluded.decided_at`).run(prNodeId, sessionId, change.decision, change.priorClass, change.priorBasis, now);
		else if (change.kind === "clear") db.prepare("DELETE FROM owner_link_decision WHERE pr_node_id = ? AND session_id = ?").run(prNodeId, sessionId);
		return {
			before,
			after: change.kind === "keep" ? before : readPair(db, prNodeId, sessionId)
		};
	});
}
var SESSION_COLUMNS = `s.id, s.provider, s.kind, s.parent_session_id, s.parent_basis, s.native_kind, s.recorded_name,
  s.name_source, s.provider_session_id, s.repo_id, s.paseo_agent_id, s.workspace_label, s.started_at, s.started_basis,
  s.first_event_at, s.last_event_at, s.last_model,
  COALESCE((SELECT SUM(ue.provider_total) FROM usage_event ue WHERE ue.session_id = s.id), 0) AS tokens`;
var toSessionRow = (row) => ({
	id: row.id,
	provider: row.provider,
	kind: row.kind,
	parentId: row.parent_session_id,
	parentBasis: row.parent_basis,
	nativeKind: row.native_kind,
	recordedName: row.recorded_name,
	nameSource: row.name_source,
	providerSessionId: row.provider_session_id,
	repoId: row.repo_id,
	paseoAgentId: row.paseo_agent_id,
	workspaceLabel: row.workspace_label,
	startedAt: row.started_at,
	startedBasis: row.started_basis,
	firstEventAt: row.first_event_at,
	lastEventAt: row.last_event_at,
	lastModel: row.last_model,
	tokens: row.tokens
});
function readEvidenceRows(db, prNodeId) {
	return db.prepare(`WITH pairs(session_id) AS (
         SELECT l.session_id FROM pr_session_link l WHERE l.pr_node_id = ?1
         UNION
         SELECT d.session_id FROM owner_link_decision d WHERE d.pr_node_id = ?1
       )
       SELECT ${SESSION_COLUMNS},
              l.class AS link_class, l.basis AS link_basis,
              d.decision AS decision, d.prior_class AS prior_class, d.prior_basis AS prior_basis
         FROM pairs p
         JOIN session s ON s.id = p.session_id
         LEFT JOIN pr_session_link l ON l.pr_node_id = ?1 AND l.session_id = s.id
         LEFT JOIN owner_link_decision d ON d.pr_node_id = ?1 AND d.session_id = s.id`).all(prNodeId).map((row) => ({
		session: toSessionRow(row),
		computed: row.link_class !== null && row.link_basis !== null ? {
			class: row.link_class,
			basis: row.link_basis
		} : null,
		decision: row.decision === null ? null : {
			decision: row.decision,
			priorClass: row.prior_class,
			priorBasis: row.prior_basis
		}
	}));
}
function readCandidateRows(db, prNodeId, window, limit) {
	return db.prepare(`SELECT ${SESSION_COLUMNS}
         FROM pull_request pr
         JOIN session s ON s.repo_id = pr.repo_id
        WHERE pr.node_id = ?1
          AND s.provider <> 'antigravity'
          AND s.started_at <= ?3 AND COALESCE(s.last_event_at, s.started_at) >= ?2
          AND NOT (
            (EXISTS (SELECT 1 FROM pr_session_link l WHERE l.pr_node_id = pr.node_id AND l.session_id = s.id)
               AND NOT EXISTS (SELECT 1 FROM owner_link_decision d
                                WHERE d.pr_node_id = pr.node_id AND d.session_id = s.id AND d.decision = 'dismissed'))
            OR EXISTS (SELECT 1 FROM owner_link_decision d
                        WHERE d.pr_node_id = pr.node_id AND d.session_id = s.id AND d.decision IN ('confirmed', 'rejected'))
          )
        ORDER BY COALESCE(s.last_event_at, s.started_at) DESC, s.id DESC
        LIMIT ?4`).all(prNodeId, window.fromMs, window.toMs, limit).map(toSessionRow);
}
// src/server/db/queries/usage.js
var UNTRACKED_GROUP = "__untracked";
var UNKNOWN_GROUP = "__unknown";
var PROVIDER_TOTAL_SUM = "CASE WHEN COUNT(*) = COUNT(ue.provider_total) THEN SUM(ue.provider_total) END";
var SESSION_MODEL_IN_RANGE = `CASE WHEN s.provider = 'antigravity'
  THEN (SELECT aa.model FROM antigravity_activity aa
         WHERE aa.session_id = s.id AND aa.occurred_at >= ? AND aa.occurred_at < ? AND aa.model IS NOT NULL
         ORDER BY aa.occurred_at DESC, aa.step_index DESC LIMIT 1)
  ELSE s.last_model END`;
var ACTIVE_REPOS = "SELECT id FROM repo WHERE tracking_state = 'active'";
function scopeClause(filter, activity = false) {
	const conditions = ["ue.occurred_at >= ?", "ue.occurred_at < ?"];
	const params = [filter.fromMs, filter.toMs];
	if (filter.providers.length === 1) {
		conditions.push("s.provider = ?");
		params.push(filter.providers[0]);
	}
	if (filter.providers.length === 0) conditions.push(activity && filter.includeAntigravity ? "s.provider = 'antigravity'" : "0");
	if (filter.repos.length > 0) {
		conditions.push("s.repo_id IN (SELECT value FROM json_each(?))");
		params.push(JSON.stringify(filter.repos));
	}
	return {
		conditions,
		params
	};
}
function groupClause(group) {
	switch (group.kind) {
		case "repo": return {
			condition: "s.repo_id = ?",
			params: [group.repoId]
		};
		case "unknown": return {
			condition: "s.repo_id IS NULL",
			params: []
		};
		case "untracked": return {
			condition: `s.repo_id IS NOT NULL AND s.repo_id NOT IN (${ACTIVE_REPOS})`,
			params: []
		};
	}
}
function readSourceStates(db) {
	return db.prepare(`SELECT source_id, status, oldest_event_at, last_success_at, last_attempt_result, unreadable_count, unsupported_count, extra_json
         FROM source_state WHERE source_id IN ('codex', 'claude', 'paseo')`).all().map((row) => ({
		sourceId: row.source_id,
		status: row.status,
		oldestEventAt: row.oldest_event_at,
		lastSuccessAt: row.last_success_at,
		lastAttemptResult: row.last_attempt_result,
		unreadableCount: row.unreadable_count,
		unsupportedCount: row.unsupported_count,
		extra: parseObject(row.extra_json)
	}));
}
function parseObject(text) {
	if (!text) return {};
	try {
		const value = JSON.parse(text);
		return typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
	} catch {
		return {};
	}
}
function readRepoStates(db) {
	return db.prepare("SELECT id, display_name, tracking_state, access_state, backfill_complete FROM repo ORDER BY display_name COLLATE NOCASE, id").all().map((row) => ({
		id: row.id,
		displayName: row.display_name,
		trackingState: row.tracking_state,
		accessState: row.access_state,
		backfillComplete: row.backfill_complete === 1
	}));
}
function readLedgers(db, filter) {
	const { conditions, params } = scopeClause(filter);
	return db.prepare(`SELECT s.provider AS provider, COUNT(DISTINCT ue.session_id) AS sessions,
              SUM(ue.input_tokens) AS input, SUM(ue.cached_input_tokens) AS cached_input,
              SUM(ue.cache_write_tokens) AS cache_write, SUM(ue.cache_read_tokens) AS cache_read,
              SUM(ue.output_tokens) AS output, SUM(ue.reasoning_tokens) AS reasoning,
              SUM(ue.provider_total) AS provider_total
         FROM usage_event ue JOIN session s ON s.id = ue.session_id
        WHERE ${conditions.join(" AND ")}
        GROUP BY s.provider`).all(...params).map((row) => ({
		provider: row.provider,
		sessions: row.sessions,
		input: row.input,
		cachedInput: row.cached_input,
		cacheWrite: row.cache_write,
		cacheRead: row.cache_read,
		output: row.output,
		reasoning: row.reasoning,
		providerTotal: row.provider_total
	}));
}
function readGroupTotals(db, filter) {
	const { conditions, params } = scopeClause(filter, true);
	return db.prepare(`SELECT CASE WHEN s.repo_id IS NULL THEN '${UNKNOWN_GROUP}'
                   WHEN s.repo_id IN (${ACTIVE_REPOS}) THEN s.repo_id
                   ELSE '${UNTRACKED_GROUP}' END AS grp,
              s.provider AS provider,
              COUNT(DISTINCT s.id) AS sessions,
              COUNT(DISTINCT CASE WHEN s.kind = 'root' THEN s.id END) AS roots,
              ${PROVIDER_TOTAL_SUM} AS tokens
         FROM ${filter.includeAntigravity ? "report_activity" : "usage_event"} ue JOIN session s ON s.id = ue.session_id
        WHERE ${conditions.join(" AND ")}
        GROUP BY grp, s.provider`).all(...params).map((row) => ({
		group: row.grp,
		provider: row.provider,
		sessions: row.sessions,
		roots: row.roots,
		tokens: row.tokens
	}));
}
function readSessionCounts(db) {
	const rows = db.prepare(`SELECT s.provider AS provider, COUNT(*) AS sessions
         FROM session s
        WHERE EXISTS (SELECT 1 FROM usage_event ue WHERE ue.session_id = s.id)
        GROUP BY s.provider`).all();
	return Object.fromEntries(rows.map((row) => [row.provider, row.sessions]));
}
function readGroupSessions(db, filter, group) {
	const scope = scopeClause(filter, true);
	const grp = groupClause(group);
	const rows = db.prepare(`SELECT s.id, s.provider, s.kind, s.parent_session_id, s.parent_basis, s.native_kind, s.recorded_name, s.name_source,
              s.provider_session_id, s.repo_id, s.paseo_agent_id, s.workspace_label, s.started_at, s.started_basis,
              s.first_event_at, s.last_event_at, ${SESSION_MODEL_IN_RANGE} AS last_model, ${PROVIDER_TOTAL_SUM} AS tokens
         FROM ${filter.includeAntigravity ? "report_activity" : "usage_event"} ue JOIN session s ON s.id = ue.session_id
        WHERE ${[...scope.conditions, grp.condition].join(" AND ")}
        GROUP BY s.id`).all(filter.fromMs, filter.toMs, ...scope.params, ...grp.params);
	const rootOf = readRootAncestors(db, rows.filter((row) => row.kind === "child").map((row) => row.id));
	return rows.map((row) => ({
		id: row.id,
		provider: row.provider,
		kind: row.kind,
		parentId: row.parent_session_id,
		parentBasis: row.parent_basis,
		nativeKind: row.native_kind,
		recordedName: row.recorded_name,
		nameSource: row.name_source,
		providerSessionId: row.provider_session_id,
		repoId: row.repo_id,
		paseoAgentId: row.paseo_agent_id,
		workspaceLabel: row.workspace_label,
		startedAt: row.started_at,
		startedBasis: row.started_basis,
		firstEventAt: row.first_event_at,
		lastEventAt: row.last_event_at,
		lastModel: row.last_model,
		tokens: row.tokens,
		rootId: rootOf.get(row.id) ?? null
	}));
}
function readRootAncestors(db, childIds) {
	if (childIds.length === 0) return /* @__PURE__ */ new Map();
	const rows = db.prepare(`WITH RECURSIVE up(child_id, anc_id) AS (
         SELECT s.id, s.parent_session_id FROM session s
          WHERE s.id IN (SELECT value FROM json_each(?)) AND s.parent_session_id IS NOT NULL
         UNION
         SELECT up.child_id, p.parent_session_id FROM up JOIN session p ON p.id = up.anc_id
          WHERE p.kind <> 'root' AND p.parent_session_id IS NOT NULL
       )
       SELECT up.child_id AS child_id, up.anc_id AS root_id FROM up JOIN session a ON a.id = up.anc_id WHERE a.kind = 'root'`).all(JSON.stringify(childIds));
	return new Map(rows.map((row) => [row.child_id, row.root_id]));
}
function readLinkRows(db, sessionIds) {
	if (sessionIds.length === 0) return [];
	return db.prepare(`WITH ids(id) AS (SELECT value FROM json_each(?)),
            pairs(session_id, pr_node_id, computed) AS (
              SELECT l.session_id, l.pr_node_id, l.class FROM pr_session_link l
               WHERE l.session_id IN (SELECT id FROM ids)
              UNION ALL
              SELECT d.session_id, d.pr_node_id, NULL FROM owner_link_decision d
               WHERE d.decision = 'confirmed' AND d.session_id IN (SELECT id FROM ids)
                 AND NOT EXISTS (SELECT 1 FROM pr_session_link l
                                  WHERE l.pr_node_id = d.pr_node_id AND l.session_id = d.session_id)
            )
       SELECT p.session_id, p.pr_node_id, p.computed, d.decision, pr.repo_id AS pr_repo, pr.number AS pr_number, pr.merged_at
         FROM pairs p
         JOIN pull_request pr ON pr.node_id = p.pr_node_id
         JOIN repo r ON r.id = pr.repo_id AND r.tracking_state = 'active'
         LEFT JOIN owner_link_decision d ON d.pr_node_id = p.pr_node_id AND d.session_id = p.session_id`).all(JSON.stringify(sessionIds)).map((row) => ({
		sessionId: row.session_id,
		prNodeId: row.pr_node_id,
		prRepo: row.pr_repo,
		prNumber: row.pr_number,
		mergedAt: row.merged_at,
		computed: row.computed,
		decision: row.decision
	}));
}
function upsertSession(db, session) {
	const repoId = session.repoId == null ? null : resolveSessionRepoId(db, session.repoId);
	return db.prepare(`INSERT INTO session (provider, provider_session_id, kind, parent_session_id, parent_basis, native_kind, recorded_name,
         name_source, repo_id, repo_basis, cwd, git_branch, paseo_agent_id, workspace_label, started_at, started_basis,
         first_event_at, last_event_at, last_model)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (provider, provider_session_id) DO UPDATE SET
         started_basis = CASE
           WHEN excluded.started_at < session.started_at THEN excluded.started_basis
           WHEN excluded.started_at = session.started_at AND excluded.started_basis = 'source_start' THEN 'source_start'
           ELSE session.started_basis END,
         started_at = MIN(session.started_at, excluded.started_at),
         first_event_at = MIN(COALESCE(session.first_event_at, excluded.first_event_at), COALESCE(excluded.first_event_at, session.first_event_at)),
         last_event_at = MAX(COALESCE(session.last_event_at, excluded.last_event_at), COALESCE(excluded.last_event_at, session.last_event_at)),
         kind = CASE
           WHEN excluded.kind = 'unknown' THEN session.kind
           WHEN excluded.kind = 'root' AND (session.parent_basis = 'paseo' OR session.native_kind = 'paseo') THEN session.kind
           ELSE excluded.kind END,
         parent_session_id = COALESCE(excluded.parent_session_id, session.parent_session_id),
         parent_basis = COALESCE(excluded.parent_basis, session.parent_basis),
         native_kind = COALESCE(excluded.native_kind, session.native_kind),
         recorded_name = COALESCE(excluded.recorded_name, session.recorded_name),
         name_source = CASE WHEN excluded.recorded_name IS NULL THEN session.name_source ELSE excluded.name_source END,
         repo_id = COALESCE(excluded.repo_id, session.repo_id),
         repo_basis = CASE WHEN excluded.repo_id IS NULL THEN session.repo_basis ELSE excluded.repo_basis END,
         cwd = COALESCE(excluded.cwd, session.cwd),
         git_branch = COALESCE(excluded.git_branch, session.git_branch),
         paseo_agent_id = COALESCE(excluded.paseo_agent_id, session.paseo_agent_id),
         workspace_label = COALESCE(excluded.workspace_label, session.workspace_label),
         last_model = COALESCE(excluded.last_model, session.last_model)
       RETURNING id`).get(session.provider, session.providerSessionId, session.kind, session.parentSessionId ?? null, session.parentBasis ?? null, session.nativeKind ?? null, session.recordedName ?? null, session.nameSource ?? null, repoId, session.repoId != null && repoId === null ? null : session.repoBasis ?? null, session.cwd ?? null, session.gitBranch ?? null, session.paseoAgentId ?? null, session.workspaceLabel ?? null, session.startedAt, session.startedBasis, session.firstEventAt ?? null, session.lastEventAt ?? null, session.lastModel ?? null).id;
}
// src/server/collectors/ingest/commit.js
function commitFile(db, commit, write) {
	inTransaction(db, () => {
		const unreadableLines = (commit.from > 0 ? commit.tracked?.unreadableLines ?? 0 : 0) + commit.unreadableLines;
		write(putSourceFile(db, {
			sourceId: commit.sourceId,
			path: commit.file.path,
			size: commit.file.size,
			mtimeMs: commit.file.mtimeMs,
			headHash: commit.headHash,
			readOffset: commit.endOffset,
			state: unreadableLines > 0 ? "partial" : "ok",
			unreadableLines,
			lastReadAt: commit.now
		}));
	});
}
function markFile(db, input) {
	putSourceFile(db, {
		sourceId: input.sourceId,
		path: input.file.path,
		size: input.file.size,
		mtimeMs: input.file.mtimeMs,
		headHash: input.tracked?.headHash ?? "",
		readOffset: input.tracked?.readOffset ?? 0,
		state: input.state,
		unreadableLines: input.tracked?.unreadableLines ?? 0,
		lastReadAt: input.now
	});
}
// src/server/collectors/ingest/errors.js
var CODE$1 = /^E[A-Z0-9]{2,}$/;
function classifyFsError(error) {
	const raw = error?.code;
	const code = typeof raw === "string" && CODE$1.test(raw) ? raw : "unknown";
	if (code === "EACCES" || code === "EPERM") return {
		kind: "denied",
		code
	};
	if (code === "ENOENT" || code === "ENOTDIR") return {
		kind: "notfound",
		code
	};
	return {
		kind: "failed",
		code
	};
}
var SOURCE_LABELS = {
	codex: "Codex",
	claude: "Claude Code"
};
var notFoundMessage = (source) => `Nothing in ${SOURCE_LABELS[source]}’s usual locations on this machine. If you use it here, run it once, then check again.`;
var deniedMessage = (source) => `${SOURCE_LABELS[source]}’s data is here but couldn’t be read (permission denied). Allow read access, then retry.`;
var failedMessage = (source) => `${SOURCE_LABELS[source]}’s history couldn’t be read. Already-imported history is unaffected. Retry.`;
function notFoundReport(source) {
	return {
		result: "skipped",
		message: notFoundMessage(source)
	};
}
function deniedReport(source, location, extra = {}) {
	return {
		result: "failed",
		status: "denied",
		location,
		errorCode: extra.code === "EPERM" ? "permission_denied" : "access_denied",
		errorDetail: deniedMessage(source),
		message: deniedMessage(source)
	};
}
function failedReport$2(source, location, code) {
	return {
		result: "failed",
		status: "failed",
		location,
		errorCode: code.toLowerCase(),
		errorDetail: failedMessage(source),
		message: failedMessage(source)
	};
}
__name(failedReport$2, "failedReport");
// src/server/collectors/ingest/fields.js
var asRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value) ? value : null;
var asString = (value) => typeof value === "string" && value !== "" ? value : null;
function tokenCount(value) {
	return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}
function parseTimestamp(value) {
	if (typeof value === "number") {
		if (!Number.isFinite(value) || value <= 0) return null;
		return Math.round(value < 1e11 ? value * 1e3 : value);
	}
	if (typeof value !== "string" || value === "") return null;
	const ms = Date.parse(value);
	return Number.isNaN(ms) ? null : ms;
}
function sessionStart(sourceStartMs, firstUsageMs) {
	if (sourceStartMs !== null) return {
		startedAt: sourceStartMs,
		startedBasis: "source_start"
	};
	if (firstUsageMs !== null) return {
		startedAt: firstUsageMs,
		startedBasis: "first_event"
	};
	return null;
}
// src/server/collectors/ingest/files.js
var HEAD_BYTES = 4096;
var MAX_DEPTH$5 = 12;
var STAT_BATCH$1 = 64;
async function listFiles(root, accept) {
	const found = [];
	let inaccessible = 0;
	try {
		await readdir(root);
	} catch (error) {
		const failure = classifyFsError(error);
		return {
			state: failure.kind,
			code: failure.code,
			files: [],
			inaccessible: 0
		};
	}
	async function walk(directory, relative, depth) {
		let entries;
		try {
			entries = await readdir(directory, { withFileTypes: true });
		} catch (error) {
			if (classifyFsError(error).kind !== "notfound") inaccessible += 1;
			return;
		}
		for (const entry of entries) {
			const path = join(directory, entry.name);
			const rel = relative === "" ? entry.name : `${relative}/${entry.name}`;
			let directoryLike = entry.isDirectory();
			let fileLike = entry.isFile();
			if (entry.isSymbolicLink()) try {
				const target = await stat(path);
				directoryLike = target.isDirectory();
				fileLike = target.isFile();
			} catch (error) {
				if (classifyFsError(error).kind !== "notfound") inaccessible += 1;
				continue;
			}
			if (directoryLike) {
				if (depth < MAX_DEPTH$5) await walk(path, rel, depth + 1);
			} else if (fileLike && accept(rel)) found.push(path);
		}
	}
	await walk(root, "", 0);
	const files = [];
	for (let at = 0; at < found.length; at += STAT_BATCH$1) {
		const batch = found.slice(at, at + STAT_BATCH$1);
		const stats = await Promise.all(batch.map(async (path) => {
			try {
				const info = await stat(path);
				return {
					path,
					size: info.size,
					mtimeMs: Math.trunc(info.mtimeMs)
				};
			} catch (error) {
				if (classifyFsError(error).kind !== "notfound") inaccessible += 1;
				return null;
			}
		}));
		for (const item of stats) if (item) files.push(item);
	}
	files.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
	return {
		state: "ok",
		code: null,
		files,
		inaccessible
	};
}
async function headHash(path, size) {
	const length = Math.min(size, HEAD_BYTES);
	const handle = await open(path, "r");
	try {
		const buffer = Buffer.alloc(length);
		const { bytesRead } = await handle.read(buffer, 0, length, 0);
		return createHash("sha256").update(buffer.subarray(0, bytesRead)).digest("hex");
	} finally {
		await handle.close();
	}
}
async function planRead(tracked, file) {
	if (!tracked) return {
		action: "read",
		from: 0,
		why: "new"
	};
	if (tracked.state === "unreadable") return {
		action: "read",
		from: 0,
		why: "retry"
	};
	if (tracked.size === file.size && tracked.mtimeMs === file.mtimeMs) return { action: "skip" };
	if (file.size < tracked.readOffset) return {
		action: "read",
		from: 0,
		why: "replaced"
	};
	if (await headHash(file.path, tracked.size) !== tracked.headHash) return {
		action: "read",
		from: 0,
		why: "replaced"
	};
	if (tracked.state === "unsupported") return {
		action: "read",
		from: 0,
		why: "replaced"
	};
	return {
		action: "read",
		from: tracked.readOffset,
		why: "appended"
	};
}
var NEWLINE = 10;
function fileChunks(path, from = 0) {
	return createReadStream(path, {
		start: from,
		highWaterMark: 262144
	});
}
var LineReader = class {
	#chunks;
	#max;
	#yieldEvery;
	#from;
	#stopAfter;
	#end;
	#overlong = 0;
	#lines = 0;
	constructor(chunks, options = {}) {
		this.#chunks = chunks;
		this.#from = options.from ?? 0;
		this.#stopAfter = options.stopAfterBytes;
		this.#end = this.#from;
		this.#max = options.maxLineBytes ?? 16777216;
		this.#yieldEvery = options.yieldEvery ?? 500;
	}
	get endOffset() {
		return this.#end;
	}
	get overlong() {
		return this.#overlong;
	}
	get lineCount() {
		return this.#lines;
	}
	async *lines() {
		let parts = [];
		let length = 0;
		let dropping = false;
		let seen = 0;
		let first = true;
		for await (const chunk of this.#chunks) {
			const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk.buffer, chunk.byteOffset, chunk.byteLength);
			let start = 0;
			for (;;) {
				const newline = buffer.indexOf(NEWLINE, start);
				if (newline === -1) {
					const rest = buffer.subarray(start);
					length += rest.length;
					if (!dropping) {
						if (length > this.#max) {
							dropping = true;
							parts = [];
						} else if (rest.length > 0) parts.push(rest);
					}
					break;
				}
				const piece = buffer.subarray(start, newline);
				const total = length + piece.length;
				const lineEnd = this.#end + total + 1;
				let text = null;
				if (dropping || total > this.#max) this.#overlong += 1;
				else {
					text = (parts.length === 0 ? piece : Buffer.concat([...parts, piece])).toString("utf8");
					if (first && text.charCodeAt(0) === 65279) text = text.slice(1);
					if (text.endsWith("\r")) text = text.slice(0, -1);
				}
				first = false;
				parts = [];
				length = 0;
				dropping = false;
				start = newline + 1;
				this.#end = lineEnd;
				if (text !== null && text.trim() !== "") {
					this.#lines += 1;
					yield text;
				}
				seen += 1;
				if (seen % this.#yieldEvery === 0) await setImmediate();
				if (this.#stopAfter !== void 0 && this.#end - this.#from >= this.#stopAfter) return;
			}
		}
		if (length > 0 && !dropping) {
			const text = Buffer.concat(parts).toString("utf8").replace(/\r$/, "");
			if (text.trim() !== "" && isCompleteJson(text)) {
				this.#end += length;
				this.#lines += 1;
				yield text;
			}
		}
	}
};
function isCompleteJson(text) {
	try {
		JSON.parse(text);
		return true;
	} catch {
		return false;
	}
}
function parseJsonLine(text) {
	try {
		const value = JSON.parse(text);
		return value !== null && typeof value === "object" && !Array.isArray(value) ? value : null;
	} catch {
		return null;
	}
}
// src/server/collectors/ingest/repo.js
var NONE = {
	repoId: null,
	basis: null
};
var MAX_CONFIG_BYTES = 262144;
var MAX_WALK = 64;
var GITHUB = /^(?:(?:https?|ssh|git):\/\/(?:[^@/\s]+@)?github\.com(?::\d+)?\/|git@github\.com:)([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/i;
function canonicalGithubRepo(url) {
	if (!url) return null;
	const match = url.trim().match(GITHUB);
	if (!match) return null;
	const [, owner, name] = match;
	if (!owner || !name || owner === "." || owner === ".." || name === "." || name === "..") return null;
	return `${owner}/${name}`.toLowerCase();
}
function readSmall(path) {
	let fd = null;
	try {
		fd = openSync(path, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0));
		if (!fstatSync(fd).isFile()) return null;
		const buffer = Buffer.alloc(MAX_CONFIG_BYTES);
		const read = readSync(fd, buffer, 0, MAX_CONFIG_BYTES, 0);
		return buffer.subarray(0, read).toString("utf8");
	} catch {
		return null;
	} finally {
		if (fd !== null) closeSync(fd);
	}
}
function originUrl(config) {
	let inOrigin = false;
	for (const raw of config.split(/\r?\n/)) {
		const line = raw.trim();
		if (line.startsWith("[")) {
			inOrigin = /^\[\s*remote\s+"origin"\s*\]/i.test(line);
			continue;
		}
		if (!inOrigin) continue;
		const match = line.match(/^url\s*=\s*(.*)$/i);
		if (match) return (match[1] ?? "").replace(/\s+[#;].*$/, "").replace(/^"(.*)"$/, "$1").trim();
	}
	return null;
}
function configPath(dotGit) {
	let info;
	try {
		info = statSync(dotGit);
	} catch {
		return null;
	}
	if (info.isDirectory()) return join(dotGit, "config");
	if (!info.isFile()) return null;
	const pointer = (readSmall(dotGit) ?? "").match(/^gitdir:\s*(.+)$/m);
	if (!pointer?.[1]) return null;
	const gitDir = isAbsolute(pointer[1].trim()) ? pointer[1].trim() : resolve(dirname(dotGit), pointer[1].trim());
	const common = readSmall(join(gitDir, "commondir"))?.trim();
	return join(common ? resolve(gitDir, common) : gitDir, "config");
}
function createRepoResolver() {
	const byFolder = /* @__PURE__ */ new Map();
	const byRepo = /* @__PURE__ */ new Map();
	function viaGit(cwd) {
		const cached = byFolder.get(cwd);
		if (cached) return cached;
		let result = NONE;
		let exists = false;
		try {
			exists = statSync(cwd).isDirectory();
		} catch {
			exists = false;
		}
		if (exists) {
			let directory = cwd;
			for (let step = 0; step < MAX_WALK; step += 1) {
				const dotGit = join(directory, ".git");
				let repo = byRepo.get(dotGit);
				if (repo === void 0) {
					const path = configPath(dotGit);
					repo = path === null ? void 0 : canonicalGithubRepo(originUrl(readSmall(path) ?? ""));
					if (path !== null) byRepo.set(dotGit, repo ?? null);
				}
				if (repo !== void 0) {
					result = repo ? {
						repoId: repo,
						basis: "git_config"
					} : NONE;
					break;
				}
				const parent = dirname(directory);
				if (parent === directory) break;
				directory = parent;
			}
		}
		byFolder.set(cwd, result);
		return result;
	}
	return (cwd, hintUrl) => {
		const viaConfig = cwd && isAbsolute(cwd) ? viaGit(cwd) : NONE;
		if (viaConfig.repoId) return viaConfig;
		const hinted = canonicalGithubRepo(hintUrl);
		return hinted ? {
			repoId: hinted,
			basis: "session_meta"
		} : NONE;
	};
}
// src/server/collectors/ingest/tally.js
var ImportTally = class {
	newSessions = 0;
	eventsInserted = 0;
	eventsReplaced = 0;
	eventsSkipped = 0;
	filesRead = 0;
	filesUnchanged = 0;
	addEvent(write) {
		if (write === "inserted") this.eventsInserted += 1;
		else if (write === "replaced") this.eventsReplaced += 1;
		else this.eventsSkipped += 1;
	}
};
var provider = (source) => source;
function finishReport(input) {
	const totals = unreadableTotals(input.db, input.source);
	const unreadable = totals.lines + totals.files + input.inaccessible;
	const unreconciled = unreconciledUsage(input.db, input.source, input.adapterVersion);
	const partial = unreadable > 0 || totals.unsupported > 0 || unreconciled > 0;
	const noun = unreadable === 1 ? "record" : "records";
	const messages = [];
	if (unreadable > 0 || totals.unsupported > 0) messages.push(`${SOURCE_LABELS[input.source]}: ${unreadable} ${noun} couldn’t be read${totals.unsupported > 0 ? ` and ${totals.unsupported} in a format that isn’t supported yet` : ""}. The rest was imported.`);
	if (unreconciled > 0) messages.push(`${unreconciled} previously imported usage ${unreconciled === 1 ? "record is" : "records are"} awaiting reconciliation. Existing totals are retained for that history.`);
	return {
		result: partial ? "partial" : "succeeded",
		status: partial ? "partial" : "ok",
		imported: input.tally.newSessions,
		duplicatesSkipped: input.tally.eventsSkipped,
		unreadable,
		unsupported: totals.unsupported,
		location: input.location,
		oldestEventAt: oldestEventAt(input.db, provider(input.source)),
		adapterVersion: input.adapterVersion,
		message: partial ? messages.join(" ") : null
	};
}
// src/server/collectors/evidence/scan.js
var OWNER$1 = "[A-Za-z0-9][A-Za-z0-9-]{0,38}";
var NAME$1 = "[A-Za-z0-9._-]{1,100}";
var NUMBER = "([1-9]\\d{0,6})(?!\\d)";
var PR_URL = new RegExp(`https:\\/\\/github\\.com\\/(${OWNER$1}\\/${NAME$1})\\/pull\\/${NUMBER}`, "g");
var PR_API = new RegExp(`https:\\/\\/api\\.github\\.com\\/repos\\/(${OWNER$1}\\/${NAME$1})\\/pulls\\/${NUMBER}`, "g");
var COMMIT_SUMMARY = /\[(?:detached HEAD|[A-Za-z0-9._/-]{1,100})(?: \([^)\]]{1,30}\))? ([0-9a-f]{7,40})\]/g;
var BARE_SHA = /(?:"|\\n)([0-9a-f]{40})(?:"|\\n)/g;
function scanLine(text) {
	if (typeof text !== "string" || text.length < 7) return {
		prs: [],
		commits: []
	};
	const prs = /* @__PURE__ */ new Set();
	const commits = /* @__PURE__ */ new Set();
	for (const pattern of [PR_URL, PR_API]) for (const match of text.matchAll(pattern)) prs.add(`${match[1].toLowerCase()}#${match[2]}`);
	for (const match of text.matchAll(COMMIT_SUMMARY)) commits.add(match[1]);
	for (const match of text.matchAll(BARE_SHA)) commits.add(match[1]);
	return {
		prs: [...prs],
		commits: [...commits]
	};
}
// src/server/collectors/evidence/collect.js
var MAX_BRANCH_LENGTH = 200;
function createRefCollector() {
	const seen = {
		pr_url: /* @__PURE__ */ new Map(),
		commit: /* @__PURE__ */ new Map(),
		branch: /* @__PURE__ */ new Map()
	};
	const remember = (kind, value, observedAt) => {
		const known = seen[kind];
		const earlier = known.get(value);
		if (earlier !== void 0) {
			if (observedAt < earlier) known.set(value, observedAt);
		} else if (known.size < 2e3) known.set(value, observedAt);
	};
	return {
		addLine(text, observedAt) {
			if (!Number.isFinite(observedAt)) return;
			const found = scanLine(text);
			for (const pr of found.prs) remember("pr_url", pr, observedAt);
			for (const commit of found.commits) remember("commit", commit, observedAt);
		},
		addBranch(name, observedAt) {
			if (!Number.isFinite(observedAt)) return;
			if (typeof name !== "string" || name === "" || name.length > MAX_BRANCH_LENGTH) return;
			remember("branch", name, observedAt);
		},
		refs() {
			return [
				"pr_url",
				"commit",
				"branch"
			].flatMap((kind) => [...seen[kind]].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([value, observedAt]) => ({
				kind,
				value,
				observedAt
			})));
		}
	};
}
// src/server/collectors/claude/transcript.js
var MAX_TITLE_CHARS = 200;
var TITLES = {
	"custom-title": {
		key: "customTitle",
		rank: 3
	},
	"ai-title": {
		key: "aiTitle",
		rank: 2
	},
	summary: {
		key: "summary",
		rank: 1
	}
};
var SEMVER_PREFIX = /^\d+\.\d+\.\d/;
var issuedId = (id) => id.startsWith("msg_") || id.startsWith("resp_");
var TranscriptScan = class {
	events = /* @__PURE__ */ new Map();
	repeated = 0;
	unreadable = 0;
	earliestLine = null;
	cwd = null;
	gitBranch = null;
	title = null;
	refs = createRefCollector();
	#titleRank = 0;
	fileSession;
	subagent;
	constructor(fileSession = "unknown", subagent = false) {
		this.fileSession = fileSession;
		this.subagent = subagent;
	}
	add(text) {
		const line = parseJsonLine(text);
		if (line === null) {
			this.unreadable += 1;
			return;
		}
		const at = parseTimestamp(line.timestamp);
		if (at !== null && (this.earliestLine === null || at < this.earliestLine)) this.earliestLine = at;
		this.cwd ??= asString(line.cwd);
		this.gitBranch = asString(line.gitBranch) ?? this.gitBranch;
		this.refs.addLine(text, at ?? NaN);
		this.refs.addBranch(line.gitBranch, at ?? NaN);
		this.#usage(line, at);
		const type = asString(line.type);
		if (type !== null && type !== "assistant") this.#title(type, line);
	}
	#counts(usage) {
		const count = (value) => value === void 0 ? 0 : tokenCount(value);
		const input = tokenCount(usage.input_tokens);
		const output = tokenCount(usage.output_tokens);
		const cacheWrite = count(usage.cache_creation_input_tokens);
		const cacheRead = count(usage.cache_read_input_tokens);
		if (input === null || output === null || cacheWrite === null || cacheRead === null) return null;
		return {
			input,
			cacheWrite,
			cacheRead,
			output
		};
	}
	#usage(line, at) {
		const message = asRecord(line.message);
		const usage = asRecord(message?.usage);
		if (message === null || usage === null) return;
		const empty = (value) => value === "";
		if (empty(line.sessionId) || empty(line.requestId) || empty(message.id) || empty(message.model) || typeof line.version === "string" && !SEMVER_PREFIX.test(line.version)) return;
		const counts = this.#counts(usage);
		if (counts === null || at === null) {
			this.unreadable += 1;
			return;
		}
		const id = asString(message.id);
		const requestId = asString(line.requestId);
		const sessionId = asString(line.sessionId);
		const model = asString(message.model) ?? "unknown";
		const sidechain = this.subagent || line.isSidechain === true;
		const hasSpeed = usage.speed !== void 0 && usage.speed !== null;
		this.#add(this.#entry({
			id,
			requestId,
			sessionId,
			sidechain,
			hasSpeed,
			model,
			at,
			counts
		}));
		(Array.isArray(usage.iterations) ? usage.iterations : []).forEach((value, index) => {
			const iteration = asRecord(value);
			const iterationModel = asString(iteration?.model);
			if (!iteration || iteration.type !== "advisor_message" || iterationModel === null) return;
			const extra = this.#counts(iteration);
			if (extra === null) return;
			this.#add(this.#entry({
				id: id === null ? null : `${id}:advisor:${index}`,
				requestId,
				sessionId,
				sidechain,
				hasSpeed: false,
				model: iterationModel,
				at,
				counts: extra
			}));
		});
	}
	#entry(input) {
		const { counts, id, requestId, sessionId, at } = input;
		const total = counts.input + counts.cacheWrite + counts.cacheRead + counts.output;
		if (total === 0) return null;
		const session = sessionId ?? this.fileSession;
		return {
			dedupeKey: id === null ? `x:${session}:${at}:${counts.input}:${counts.cacheWrite}:${counts.cacheRead}:${counts.output}` : requestId !== null ? `${id}:${requestId}` : issuedId(id) ? `${id}::${session}` : `${id}::${session}:${at}`,
			sidechain: input.sidechain,
			hasSpeed: input.hasSpeed,
			occurredAt: at,
			model: input.model,
			input: counts.input,
			cacheWrite: counts.cacheWrite,
			cacheRead: counts.cacheRead,
			output: counts.output,
			total
		};
	}
	#add(event) {
		if (event === null) return;
		const held = this.events.get(event.dedupeKey);
		if (held !== void 0) {
			this.repeated += 1;
			if (!prefersClaudeUsage(event, held)) return;
		}
		this.events.set(event.dedupeKey, event);
	}
	#title(type, line) {
		const kind = Object.hasOwn(TITLES, type) ? TITLES[type] : void 0;
		if (kind === void 0 || kind.rank < this.#titleRank) return;
		const value = asString(line[kind.key]);
		if (value === null) return;
		const title = value.replace(/\s+/g, " ").trim().slice(0, MAX_TITLE_CHARS);
		if (title === "") return;
		this.title = title;
		this.#titleRank = kind.rank;
	}
	eventSpan() {
		let span = null;
		for (const event of this.events.values()) if (span === null) span = {
			first: event.occurredAt,
			last: event.occurredAt,
			lastModel: event.model
		};
		else {
			if (event.occurredAt < span.first) span.first = event.occurredAt;
			if (event.occurredAt >= span.last) {
				span.last = event.occurredAt;
				span.lastModel = event.model;
			}
		}
		return span;
	}
};
// src/server/collectors/claude/index.js
var CLAUDE_ADAPTER_VERSION = "claude-transcripts-3";
var SOURCE = "claude";
var NATIVE_KIND = "claude_subagent";
function createClaudeAdapter(options) {
	return {
		id: SOURCE,
		async refresh(context) {
			const state = { location: null };
			try {
				return await refreshOnce(context, options.configDirs(), state);
			} catch (error) {
				const { code } = classifyFsError(error);
				context.logger.error("claude refresh failed", { code });
				return failedReport$2(SOURCE, state.location, code);
			}
		}
	};
}
async function refreshOnce(context, configDirs, state) {
	const { db } = context;
	const roots = await projectRoots(configDirs);
	const listings = [];
	for (const root of roots) listings.push({
		root,
		listing: await listFiles(root, (rel) => classifyTranscript(rel) !== null)
	});
	const readable = listings.filter((item) => item.listing.state === "ok");
	const tracked = new Map(listSourceFiles(db, SOURCE).map((row) => [row.path, row]));
	if (readable.length === 0) {
		const existing = listings.filter((item) => item.listing.state !== "notfound");
		const first = existing[0];
		if (first !== void 0) {
			state.location = first.root;
			const denied = existing.every((item) => item.listing.state === "denied");
			const code = first.listing.code ?? "unknown";
			return denied ? deniedReport(SOURCE, first.root, { code }) : failedReport$2(SOURCE, first.root, code);
		}
	}
	state.location = readable[0]?.root ?? null;
	let inaccessible = 0;
	for (const { listing } of listings) inaccessible += listing.inaccessible + (listing.state === "denied" || listing.state === "failed" ? 1 : 0);
	const candidates = [];
	const known = /* @__PURE__ */ new Set();
	for (const { root, listing } of readable) for (const file of listing.files) {
		if (known.has(file.path)) continue;
		const transcript = classifyTranscript(relative(root, file.path).split(sep).join("/"));
		if (transcript === null) continue;
		known.add(file.path);
		candidates.push({
			file,
			transcript
		});
	}
	if (candidates.length === 0 && tracked.size === 0 && inaccessible === 0) return notFoundReport(SOURCE);
	const mainsFirst = (a, b) => Number(a.transcript.kind === "subagent") - Number(b.transcript.kind === "subagent") || (a.file.path < b.file.path ? -1 : a.file.path > b.file.path ? 1 : 0);
	candidates.sort(mainsFirst);
	const tally = new ImportTally();
	const pending = [];
	const unchangedChildren = [];
	const stored = storedAdapterVersion(db, SOURCE);
	const recount = stored !== null && stored !== "claude-transcripts-3";
	for (const candidate of candidates) {
		const row = tracked.get(candidate.file.path) ?? null;
		try {
			let plan = await planRead(row, candidate.file);
			if (row !== null && (recount || row.normalizationVersion !== "claude-transcripts-3")) plan = {
				action: "read",
				from: 0,
				why: "replaced"
			};
			if (plan.action === "read" && plan.from > 0 && findSessionId(db, SOURCE, candidate.transcript.sessionId) === null) plan = {
				action: "read",
				from: 0,
				why: "replaced"
			};
			if (plan.action === "read") pending.push({
				...candidate,
				plan,
				tracked: row
			});
			else {
				tally.filesUnchanged += 1;
				if (candidate.transcript.kind === "subagent") unchangedChildren.push(candidate);
			}
		} catch (error) {
			noteUnreadable(context, candidate.file, row, error);
		}
	}
	if (pending.length > 0) context.progress({
		done: 0,
		total: pending.length
	});
	const resolveRepo = createRepoResolver();
	const createdRoots = /* @__PURE__ */ new Set();
	let done = 0;
	for (const item of pending) {
		if (await importFile(context, item, resolveRepo, tally) && item.transcript.kind === "main") createdRoots.add(item.transcript.sessionId);
		done += 1;
		context.progress({
			done,
			total: pending.length
		});
	}
	finishClaudeReconciliation(db);
	for (const { file, transcript } of unchangedChildren) {
		if (transcript.kind !== "subagent" || !createdRoots.has(transcript.parentId)) continue;
		if (findSessionId(db, SOURCE, transcript.sessionId) === null) continue;
		upsertSession(db, {
			provider: SOURCE,
			providerSessionId: transcript.sessionId,
			kind: "child",
			parentSessionId: findSessionId(db, SOURCE, transcript.parentId),
			parentBasis: "native",
			nativeKind: NATIVE_KIND,
			startedAt: file.mtimeMs,
			startedBasis: "first_event"
		});
	}
	context.logger.debug("claude refresh read", {
		filesRead: tally.filesRead,
		filesUnchanged: tally.filesUnchanged,
		newSessions: tally.newSessions,
		eventsInserted: tally.eventsInserted,
		eventsReplaced: tally.eventsReplaced,
		eventsSkipped: tally.eventsSkipped
	});
	return finishReport({
		source: SOURCE,
		db,
		tally,
		location: state.location,
		inaccessible,
		adapterVersion: CLAUDE_ADAPTER_VERSION
	});
}
function noteUnreadable(context, file, row, error) {
	const { kind, code } = classifyFsError(error);
	if (kind === "notfound") return;
	context.logger.warn("claude file unreadable", { code });
	markFile(context.db, {
		sourceId: SOURCE,
		file,
		state: "unreadable",
		now: context.now(),
		tracked: row
	});
}
async function importFile(context, item, resolveRepo, tally) {
	const { db } = context;
	const { file, transcript, plan, tracked } = item;
	const scan = new TranscriptScan(transcript.kind === "main" ? transcript.sessionId : transcript.parentId, transcript.kind === "subagent");
	let hash;
	let reader;
	try {
		hash = await headHash(file.path, file.size);
		reader = new LineReader(fileChunks(file.path, plan.from), { from: plan.from });
		for await (const text of reader.lines()) scan.add(text);
	} catch (error) {
		noteUnreadable(context, file, tracked, error);
		return false;
	}
	tally.filesRead += 1;
	const span = scan.eventSpan();
	const start = sessionStart(scan.earliestLine, span?.first ?? null);
	const repo = resolveRepo(scan.cwd);
	const writes = [];
	let created = false;
	commitFile(db, {
		sourceId: SOURCE,
		file,
		headHash: hash,
		from: plan.from,
		endOffset: reader.endOffset,
		tracked,
		unreadableLines: scan.unreadable + reader.overlong,
		now: context.now()
	}, (fileId) => {
		recordNormalization(db, fileId, CLAUDE_ADAPTER_VERSION);
		const existing = findSessionId(db, SOURCE, transcript.sessionId);
		if (span === null && existing === null) return;
		created = existing === null;
		const sessionId = upsertSession(db, {
			provider: SOURCE,
			providerSessionId: transcript.sessionId,
			kind: transcript.kind === "main" ? "root" : "child",
			parentSessionId: transcript.kind === "subagent" ? findSessionId(db, SOURCE, transcript.parentId) : null,
			parentBasis: transcript.kind === "subagent" ? "native" : null,
			nativeKind: transcript.kind === "subagent" ? NATIVE_KIND : null,
			recordedName: scan.title,
			nameSource: scan.title === null ? null : "provider_title",
			repoId: repo.repoId,
			repoBasis: repo.basis,
			cwd: scan.cwd,
			gitBranch: scan.gitBranch,
			startedAt: start?.startedAt ?? file.mtimeMs,
			startedBasis: start?.startedBasis ?? "first_event",
			firstEventAt: span?.first ?? null,
			lastEventAt: span?.last ?? null,
			lastModel: span?.lastModel ?? null
		});
		writeSessionRefs(db, sessionId, scan.refs.refs());
		const writer = createEventWriter(db);
		for (const event of scan.events.values()) writes.push(writer.write({
			provider: SOURCE,
			dedupeKey: event.dedupeKey,
			sessionId,
			occurredAt: event.occurredAt,
			model: event.model,
			inputTokens: event.input,
			cacheWriteTokens: event.cacheWrite,
			cacheReadTokens: event.cacheRead,
			outputTokens: event.output,
			providerTotal: event.total,
			sourceFileId: fileId,
			copy: {
				sidechain: event.sidechain,
				hasSpeed: event.hasSpeed,
				path: file.path
			}
		}, "survivor"));
	});
	if (created) tally.newSessions += 1;
	for (const write of writes) tally.addEvent(write);
	tally.eventsSkipped += scan.repeated;
	return created;
}
// src/server/collectors/codex/files.js
var FOLDERS = ["sessions", "archived_sessions"];
var EXTENSION = /\.jsonl(\.zst)?$/;
var accept = (relativePath) => EXTENSION.test(relativePath);
var withoutExtension = (path) => path.replace(EXTENSION, "");
var nameOf = (path) => withoutExtension(basename(path));
function plainBeatsCompressed(root, files) {
	const chosen = /* @__PURE__ */ new Map();
	for (const file of files) {
		const key = withoutExtension(relative(root, file.path));
		const compressed = file.path.endsWith(".zst");
		const held = chosen.get(key);
		if (!held || held.compressed && !compressed) chosen.set(key, {
			...file,
			compressed
		});
	}
	return [...chosen.values()];
}
async function findRollouts(homes) {
	const found = /* @__PURE__ */ new Map();
	let location = null;
	let inaccessible = 0;
	const unreadable = [];
	for (const home of new Set(homes)) {
		const folders = [];
		for (const folder of FOLDERS) {
			const root = join(home, folder);
			const listing = await listFiles(root, accept);
			if (listing.state === "ok") {
				location ??= root;
				inaccessible += listing.inaccessible;
				folders.push(plainBeatsCompressed(root, listing.files));
			} else {
				folders.push([]);
				if (listing.state !== "notfound") unreadable.push({
					kind: listing.state,
					path: root,
					code: listing.code ?? "unknown"
				});
			}
		}
		const [active = [], archived = []] = folders;
		const activeNames = new Set(active.map((file) => nameOf(file.path)));
		for (const file of [...active, ...archived.filter((f) => !activeNames.has(nameOf(f.path)))]) found.set(file.path, file);
	}
	if (location !== null) return {
		outcome: "files",
		files: [...found.values()].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0),
		location,
		inaccessible: inaccessible + unreadable.length
	};
	const failed = unreadable.find((u) => u.kind === "failed");
	const first = failed ?? unreadable[0];
	if (!first) return { outcome: "notfound" };
	return {
		outcome: failed ? "failed" : "denied",
		location: first.path,
		code: first.code
	};
}
var THREAD_ID = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl(?:\.zst)?$/i;
function threadIdFromName(path) {
	return path.match(THREAD_ID)?.[1]?.toLowerCase() ?? null;
}
// src/server/collectors/codex/rollout.js
var ROOT_SOURCES = /* @__PURE__ */ new Set([
	"cli",
	"vscode",
	"exec",
	"appserver"
]);
var SUBAGENT = /^sub[_-]?agent/i;
var PARENT_KEY = "parent_thread_id";
var MAX_DEPTH$4 = 4;
function findParentId(value, depth = 0) {
	const record = asRecord(value);
	if (!record || depth > MAX_DEPTH$4) return null;
	const direct = asString(record[PARENT_KEY]);
	if (direct) return direct;
	for (const child of Object.values(record)) {
		const found = findParentId(child, depth + 1);
		if (found) return found;
	}
	return null;
}
function classifySource(source, ownId) {
	if (typeof source === "string") {
		if (SUBAGENT.test(source)) return {
			kind: "spawned",
			parentId: null
		};
		return ROOT_SOURCES.has(source.toLowerCase().replace(/[_\-\s]/g, "")) ? { kind: "root" } : { kind: "unknown" };
	}
	const record = asRecord(source);
	if (record && Object.keys(record).some((key) => SUBAGENT.test(key))) {
		const parentId = findParentId(record);
		return {
			kind: "spawned",
			parentId: parentId === ownId ? null : parentId
		};
	}
	return { kind: "unknown" };
}
function eventKey(sessionId, event) {
	if (event.responseId !== null) return `r:${event.responseId}`;
	return [
		"u",
		sessionId,
		event.at,
		event.model,
		event.input,
		event.cached,
		event.cacheWrite,
		event.output,
		event.reasoning,
		event.total
	].join(":");
}
function usageOf(value) {
	const usage = asRecord(value);
	if (!usage) return null;
	const pick = (...names) => {
		for (const name of names) {
			const found = tokenCount(usage[name]);
			if (found !== null) return found;
		}
		return null;
	};
	const input = pick("input_tokens", "prompt_tokens", "input");
	const output = pick("output_tokens", "completion_tokens", "output");
	if (input === null || output === null) return null;
	const cached = Math.min(pick("cached_input_tokens", "cache_read_input_tokens", "cached_tokens") ?? 0, input);
	const cacheWrite = Math.min(pick("cache_write_input_tokens", "cache_creation_input_tokens") ?? 0, input - cached);
	const recorded = pick("total_tokens") ?? 0;
	return {
		input,
		cached,
		cacheWrite,
		output,
		reasoning: pick("reasoning_output_tokens", "reasoning_tokens") ?? 0,
		total: recorded > 0 ? recorded : input + output
	};
}
var same$2 = /* @__PURE__ */ __name((a, b) => a !== null && b !== null && a.input === b.input && a.cached === b.cached && a.cacheWrite === b.cacheWrite && a.output === b.output && a.reasoning === b.reasoning && a.total === b.total, "same");
function difference(current, previous) {
	const sub = (a, b) => Math.max(0, a - b);
	return {
		input: sub(current.input, previous?.input ?? 0),
		cached: sub(current.cached, previous?.cached ?? 0),
		cacheWrite: sub(current.cacheWrite, previous?.cacheWrite ?? 0),
		output: sub(current.output, previous?.output ?? 0),
		reasoning: sub(current.reasoning, previous?.reasoning ?? 0),
		total: sub(current.total, previous?.total ?? 0)
	};
}
function normalized(usage) {
	const cached = Math.min(usage.cached, usage.input);
	return {
		...usage,
		cached,
		cacheWrite: Math.min(usage.cacheWrite, usage.input - cached)
	};
}
var hasUsage = (usage) => usage.input !== 0 || usage.cached !== 0 || usage.cacheWrite !== 0 || usage.output !== 0 || usage.reasoning !== 0;
var isZero = (usage) => !hasUsage(usage) && usage.total === 0;
function timeOf(line) {
	const raw = line["timestamp"];
	const ms = parseTimestamp(raw);
	if (ms === null) return null;
	return {
		at: typeof raw === "string" ? raw : String(raw),
		ms
	};
}
var RolloutParser = class {
	#meta = null;
	#metaSeen = false;
	#model = "unknown";
	#prev = null;
	#unreadable = 0;
	#sawUsage = false;
	#fork = null;
	#metaLineAt = null;
	#burst = [];
	#events = [];
	#compacted = /* @__PURE__ */ new Set();
	#pending = /* @__PURE__ */ new Map();
	#emitted = /* @__PURE__ */ new Set();
	#recorded = /* @__PURE__ */ new Map();
	#latestRecord = null;
	#refs = createRefCollector();
	push(text) {
		const line = parseJsonLine(text);
		if (!line) {
			this.#unreadable += 1;
			return;
		}
		this.#refs.addLine(text, parseTimestamp(line["timestamp"]) ?? NaN);
		const type = asString(line["type"]);
		const payload = asRecord(line["payload"]);
		if (type === "session_meta") this.#sessionMeta(line, payload);
		else if (type === "turn_context") this.#model = asString(payload?.["model"]) ?? this.#model;
		else if (type === "compacted") this.#compactedLine(payload);
		else if (type === "token_usage_record") this.#usageRecord(line, payload);
		else if (type === "event_msg" && payload && payload["type"] === "token_count") this.#tokenCount(line, payload);
	}
	finish() {
		const compactions = /* @__PURE__ */ new Map();
		for (const [id, at] of this.#recorded) if (this.#compacted.has(id)) compactions.set(id, at);
		return {
			meta: this.#meta,
			events: this.#events,
			unreadable: this.#unreadable,
			sawUsage: this.#sawUsage,
			fork: this.#fork,
			burst: this.#burst,
			metaLineAt: this.#metaLineAt,
			compactions,
			refs: this.#refs.refs()
		};
	}
	#sessionMeta(line, payload) {
		if (this.#metaSeen) return;
		this.#metaSeen = true;
		const id = asString(payload?.["id"]);
		if (!payload || !id) {
			this.#unreadable += 1;
			return;
		}
		const git = asRecord(payload["git"]);
		const lineAt = parseTimestamp(line["timestamp"]);
		this.#metaLineAt = lineAt;
		const forkedFrom = asString(payload["forked_from_id"]);
		let source = classifySource(payload["source"], id);
		if (source.kind === "spawned" && source.parentId === null && forkedFrom !== null && forkedFrom !== id) source = {
			kind: "spawned",
			parentId: forkedFrom
		};
		const parentId = forkedFrom ?? (source.kind === "spawned" ? source.parentId : null);
		if (parentId !== null && parentId !== id) this.#fork = {
			parentId,
			at: lineAt
		};
		this.#refs.addBranch(asString(git?.["branch"]), lineAt ?? NaN);
		this.#meta = {
			id,
			startedAt: parseTimestamp(payload["timestamp"]) ?? lineAt,
			cwd: asString(payload["cwd"]),
			repositoryUrl: asString(git?.["repository_url"]),
			branch: asString(git?.["branch"]),
			source
		};
	}
	#compactedLine(payload) {
		const id = asString(payload?.["compaction_response_id"])?.trim();
		if (!id) return;
		this.#compacted.add(id);
		const pending = this.#pending.get(id);
		if (pending) {
			this.#pending.delete(id);
			if (!this.#emitted.has(id)) {
				this.#emitted.add(id);
				this.#events.push(pending.event);
			}
		}
	}
	#usageRecord(line, payload) {
		const id = asString(payload?.["response_id"])?.trim();
		if (!id || !payload || this.#emitted.has(id)) return;
		const when = timeOf(line);
		const usage = usageOf(payload["usage"]);
		if (!when || !usage || isZero(usage)) return;
		if (!this.#recorded.has(id)) this.#recorded.set(id, when.ms);
		const event = {
			...usage,
			occurredAt: when.ms,
			at: when.at,
			model: this.#model,
			providerTotal: usage.input + usage.output,
			responseId: id
		};
		this.#latestRecord = id;
		if (this.#compacted.has(id)) {
			this.#emitted.add(id);
			this.#events.push(event);
		} else if (!this.#pending.has(id)) this.#pending.set(id, {
			event,
			threadTotal: usageOf(payload["thread_token_usage"])
		});
	}
	#tokenCount(line, payload) {
		if (payload["info"] === null) return;
		this.#sawUsage = true;
		const info = asRecord(payload["info"]);
		const total = usageOf(info?.["total_token_usage"]);
		const last = usageOf(info?.["last_token_usage"]);
		const when = timeOf(line) ?? timeOf(payload);
		if (!total && !last || !when || !this.#meta) {
			this.#unreadable += 1;
			return;
		}
		const lead = last ?? total;
		if (this.#burst.length < 2 && lead && hasUsage(normalized(lead))) this.#burst.push(when.ms);
		const advanced = total === null || !same$2(this.#prev, total);
		const raw = advanced && last ? last : total ? difference(total, this.#prev) : null;
		if (total) this.#prev = total;
		if (!raw) return;
		const usage = normalized(raw);
		if (!hasUsage(usage)) return;
		const latest = this.#latestRecord;
		const pending = latest === null ? void 0 : this.#pending.get(latest);
		if (advanced && latest !== null && pending && (same$2(pending.event, usage) || pending.threadTotal !== null && total !== null && same$2(normalized(pending.threadTotal), normalized(total)))) {
			this.#pending.delete(latest);
			this.#emitted.add(latest);
		}
		this.#events.push({
			...usage,
			occurredAt: when.ms,
			at: when.at,
			model: this.#model,
			providerTotal: usage.input + usage.output,
			responseId: null
		});
	}
};
// src/server/collectors/codex/read.js
async function* decodedChunks(path, decoder) {
	const source = createReadStream(path, { highWaterMark: 262144 });
	const decode = decoder();
	source.on("error", (error) => decode.destroy(error));
	source.pipe(decode);
	try {
		for await (const chunk of decode) yield chunk;
	} finally {
		source.destroy();
		decode.destroy();
	}
}
async function readRollout(path, decoder) {
	const reader = new LineReader(decoder ? decodedChunks(path, decoder) : fileChunks(path, 0), { from: 0 });
	const parser = new RolloutParser();
	for await (const line of reader.lines()) parser.push(line);
	const parsed = parser.finish();
	return {
		parsed,
		endOffset: reader.endOffset,
		unreadableLines: parsed.unreadable + reader.overlong
	};
}
var equal = (a, b) => a.input === b.input && a.cached === b.cached && a.cacheWrite === b.cacheWrite && a.output === b.output && a.reasoning === b.reasoning && a.total === b.total;
function burstStart(child) {
	const [first, second] = child.burst;
	if (first === void 0 || second === void 0) return null;
	const dense = second - first >= 0 && second - first <= 1e3;
	const startsAtFork = child.metaLineAt === null || Math.abs(first - child.metaLineAt) <= 1e3;
	return dense && startsAtFork ? first : null;
}
function ownEvents(child, parent) {
	const fork = child.fork;
	if (fork === null) return child.events;
	const lead = parent === null ? [] : parent.events.filter((event) => event.responseId === null);
	const cut = fork.at === null ? -1 : lead.findIndex((event) => event.occurredAt > fork.at);
	const prefix = cut < 0 ? lead : lead.slice(0, cut);
	let state = {
		kind: "matching",
		index: 0
	};
	const kept = [];
	for (const event of child.events) {
		if (event.responseId !== null) {
			const recorded = parent?.compactions.get(event.responseId);
			if (!(recorded !== void 0 && (fork.at === null || recorded === null || recorded <= fork.at))) kept.push(event);
			continue;
		}
		for (;;) if (state.kind === "matching") {
			const expected = prefix[state.index];
			if (expected !== void 0 && equal(expected, event)) {
				state = {
					kind: "matching",
					index: state.index + 1
				};
				break;
			}
			const burst = state.index === 0 ? burstStart(child) : null;
			state = burst === null ? { kind: "done" } : {
				kind: "burst",
				previous: burst
			};
		} else if (state.kind === "burst") {
			const gap = event.occurredAt - state.previous;
			if (gap >= 0 && gap <= 1e3) {
				state = {
					kind: "burst",
					previous: event.occurredAt
				};
				break;
			}
			state = { kind: "done" };
		} else {
			kept.push(event);
			break;
		}
	}
	return kept;
}
// src/server/collectors/codex/index.js
var ADAPTER_VERSION$2 = "codex-rollout/3";
var nodeZstd = typeof zlib.createZstdDecompress === "function" ? () => zlib.createZstdDecompress() : null;
function rolloutVersion(file) {
	return JSON.stringify([
		file.path,
		file.size,
		file.mtimeMs
	]);
}
var rolloutName = (path) => basename(path).replace(/\.zst$/, "");
function indexRollouts(files) {
	const indexed = /* @__PURE__ */ new Map();
	for (const file of files) {
		const id = threadIdFromName(file.path);
		if (id !== null && !indexed.has(id)) indexed.set(id, file);
	}
	return indexed;
}
function createCodexAdapter(options) {
	const zstd = options.zstd === void 0 ? nodeZstd : options.zstd;
	return {
		id: "codex",
		refresh: (context) => refreshCodex(context, options.homes, zstd)
	};
}
async function refreshCodex(context, homes, zstd) {
	try {
		const found = await findRollouts(homes());
		if (found.outcome === "denied") return deniedReport("codex", found.location, { code: found.code });
		if (found.outcome === "failed") return failedReport$2("codex", found.location, found.code);
		const tracked = listSourceFiles(context.db, "codex");
		const files = found.outcome === "files" ? found.files : [];
		const location = found.outcome === "files" ? found.location : null;
		const inaccessible = found.outcome === "files" ? found.inaccessible : 0;
		if (files.length === 0 && tracked.length === 0 && inaccessible === 0) return notFoundReport("codex");
		const tally = new ImportTally();
		const known = new Map(tracked.map((row) => [row.path, row]));
		const stored = storedAdapterVersion(context.db, "codex");
		const recount = stored !== null && stored !== "codex-rollout/3";
		const fileByThread = indexRollouts(files);
		const jobs = [];
		for (const file of files) {
			const row = known.get(file.path) ?? null;
			try {
				const parent = row?.codexParentId ? fileByThread.get(row.codexParentId) : void 0;
				const parentChanged = parent !== void 0 && rolloutVersion(parent) !== row?.codexParentVersion;
				const needsNormalization = row !== null && row.state !== "unsupported" && row.normalizationVersion !== "codex-rollout/3" && (row.codexParentId === null || parent !== void 0);
				if (recount || needsNormalization || parentChanged || (await planRead(row, file)).action === "read") jobs.push({
					file,
					tracked: row,
					state: "pending"
				});
				else tally.filesUnchanged += 1;
			} catch (error) {
				if (classifyFsError(error).kind !== "notfound") markFile(context.db, {
					sourceId: "codex",
					file,
					state: "unreadable",
					now: context.now(),
					tracked: row
				});
			}
		}
		if (jobs.length > 0) {
			const selected = new Set(files.map((file) => file.path));
			const alternatives = /* @__PURE__ */ new Map();
			for (const file of tracked) {
				if (selected.has(file.path)) continue;
				const name = rolloutName(file.path);
				const others = alternatives.get(name);
				if (others) others.push(file);
				else alternatives.set(name, [file]);
			}
			await importJobs(context, jobs, fileByThread, alternatives, zstd, tally);
		}
		return finishReport({
			source: "codex",
			db: context.db,
			tally,
			location,
			inaccessible,
			adapterVersion: ADAPTER_VERSION$2
		});
	} catch (error) {
		return failedReport$2("codex", null, classifyFsError(error).code);
	}
}
function relationship(db, meta) {
	if (meta.source.kind === "root") return {
		kind: "root",
		parentSessionId: null
	};
	if (meta.source.kind === "spawned" && meta.source.parentId !== null) {
		const parentSessionId = findSessionId(db, "codex", meta.source.parentId);
		if (parentSessionId !== null) return {
			kind: "child",
			parentSessionId
		};
	}
	return {
		kind: "unknown",
		parentSessionId: null
	};
}
function storeSession(db, meta, events, repo) {
	let first = Infinity;
	let last = -Infinity;
	let lastModel = null;
	for (const event of events) {
		first = Math.min(first, event.occurredAt);
		last = Math.max(last, event.occurredAt);
		if (event.model !== "unknown") lastModel = event.model;
	}
	const created = findSessionId(db, "codex", meta.id) === null;
	const start = sessionStart(meta.startedAt, first);
	const link = relationship(db, meta);
	return {
		id: upsertSession(db, {
			provider: "codex",
			providerSessionId: meta.id,
			kind: link.kind,
			parentSessionId: link.parentSessionId,
			parentBasis: link.parentSessionId === null ? null : "native",
			nativeKind: meta.source.kind === "spawned" ? "codex_subagent" : null,
			repoId: repo.repoId,
			repoBasis: repo.basis,
			cwd: meta.cwd,
			gitBranch: meta.branch,
			startedAt: start?.startedAt ?? first,
			startedBasis: start?.startedBasis ?? "first_event",
			firstEventAt: first,
			lastEventAt: last,
			lastModel
		}),
		created
	};
}
async function importJobs(context, jobs, fileByThread, alternativesByName, zstd, tally) {
	const { db } = context;
	const writer = createEventWriter(db);
	const resolveRepo = createRepoResolver();
	const byThread = /* @__PURE__ */ new Map();
	for (const job of jobs) {
		const id = threadIdFromName(job.file.path);
		if (id !== null && !byThread.has(id)) byThread.set(id, job);
	}
	const parsedByPath = /* @__PURE__ */ new Map();
	let done = 0;
	context.progress({
		done,
		total: jobs.length
	});
	const mark = (job, state) => markFile(db, {
		sourceId: "codex",
		file: job.file,
		state,
		now: context.now(),
		tracked: job.tracked
	});
	async function parentOf(child, parentId) {
		const file = fileByThread.get(parentId.toLowerCase());
		if (!file || file.path === child.path) return null;
		let parsed = parsedByPath.get(file.path);
		if (!parsed) {
			parsed = file.compressed && !zstd ? Promise.resolve(null) : readRollout(file.path, file.compressed ? zstd : null).then((read) => read.parsed, () => null);
			parsedByPath.set(file.path, parsed);
		}
		const result = await parsed;
		return result?.meta?.id.toLowerCase() === parentId.toLowerCase() ? {
			parsed: result,
			version: rolloutVersion(file)
		} : null;
	}
	async function load(job) {
		if (job.file.compressed && !zstd) {
			mark(job, "unsupported");
			return null;
		}
		try {
			const hash = await headHash(job.file.path, job.file.size);
			return {
				read: await readRollout(job.file.path, job.file.compressed ? zstd : null),
				hash
			};
		} catch (error) {
			if (classifyFsError(error).kind !== "notfound") mark(job, "unreadable");
			return null;
		}
	}
	function commit(job, { read, hash }, events, alternatives, parent) {
		const { meta, sawUsage } = read.parsed;
		if (meta === null && sawUsage) {
			mark(job, "unsupported");
			return;
		}
		const repo = meta !== null && events.length > 0 ? resolveRepo(meta.cwd, meta.repositoryUrl) : null;
		const writes = [];
		let created = false;
		commitFile(db, {
			sourceId: "codex",
			file: job.file,
			headHash: hash,
			from: 0,
			endOffset: read.endOffset,
			tracked: job.tracked,
			unreadableLines: read.unreadableLines,
			now: context.now()
		}, (fileId) => {
			recordNormalization(db, fileId, ADAPTER_VERSION$2, parent);
			if (meta !== null) for (const prior of alternatives) moveCodexFileEvents(db, prior.id, fileId, meta.id);
			if (job.tracked !== null || alternatives.length > 0) retainFileEvents(db, fileId, new Set(events.map((event) => eventKey(meta?.id ?? "", event))));
			if (meta === null) return;
			if (repo === null || events.length === 0) {
				const sessionId = findSessionId(db, "codex", meta.id);
				if (sessionId !== null) refreshCodexSessionBounds(db, sessionId);
				return;
			}
			const session = storeSession(db, meta, events, repo);
			created = session.created;
			writeSessionRefs(db, session.id, read.parsed.refs);
			for (const event of events) writes.push(writer.write({
				provider: "codex",
				dedupeKey: eventKey(meta.id, event),
				sessionId: session.id,
				occurredAt: event.occurredAt,
				model: event.model,
				inputTokens: event.input,
				cachedInputTokens: event.cached,
				cacheWriteTokens: event.cacheWrite,
				outputTokens: event.output,
				reasoningTokens: event.reasoning,
				providerTotal: event.providerTotal,
				sourceFileId: fileId
			}, "replace-owned"));
			if (job.tracked !== null || alternatives.length > 0) refreshCodexSessionBounds(db, session.id);
		});
		tally.filesRead += 1;
		if (created) tally.newSessions += 1;
		for (const write of writes) tally.addEvent(write);
	}
	async function run(job) {
		if (job.state !== "pending") return;
		job.state = "running";
		const loaded = await load(job);
		if (loaded) {
			parsedByPath.set(job.file.path, Promise.resolve(loaded.read.parsed));
			const source = loaded.read.parsed.meta?.source;
			const { fork } = loaded.read.parsed;
			const parentId = (fork?.parentId ?? (source?.kind === "spawned" ? source.parentId : null))?.toLowerCase();
			const parent = parentId === void 0 ? void 0 : byThread.get(parentId);
			if (parent) await run(parent);
			const evidence = parentId === void 0 ? null : await parentOf(job.file, parentId);
			const meta = loaded.read.parsed.meta;
			const alternatives = meta === null ? [] : (alternativesByName.get(rolloutName(job.file.path)) ?? []).filter((file) => codexFileOwnsSession(db, file.id, meta.id));
			const previous = job.tracked ?? alternatives[0];
			if (parentId !== void 0 && evidence === null && previous && (previous.codexParentVersion !== null || previous.normalizationVersion === null && loaded.read.parsed.meta !== null && findSessionId(db, "codex", loaded.read.parsed.meta.id) !== null)) rememberCodexParent(db, previous.id, parentId);
			else commit(job, loaded, fork ? ownEvents(loaded.read.parsed, evidence?.parsed ?? null) : loaded.read.parsed.events, alternatives, parentId === void 0 ? void 0 : {
				id: parentId,
				version: evidence?.version ?? null
			});
		}
		job.state = "done";
		done += 1;
		context.progress({
			done,
			total: jobs.length
		});
	}
	for (const job of jobs) await run(job);
}
// src/server/collectors/discovery.js
function overrideList(value, home) {
	const entries = (value ?? "").split(",").map((entry) => entry.trim()).filter((entry) => entry !== "").map((entry) => entry === "~" ? home : entry.startsWith("~/") ? join(home, entry.slice(2)) : entry);
	return [...new Set(entries)];
}
function codexHomes({ env, home }) {
	const given = overrideList(env["CODEX_HOME"], home);
	return given.length > 0 ? given : [join(home, ".codex")];
}
function claudeConfigDirs({ env, home }) {
	const given = overrideList(env["CLAUDE_CONFIG_DIR"], home);
	return given.length > 0 ? given : [join(home, ".config", "claude"), join(home, ".claude")];
}
function createLocalAdapters(input) {
	return [createCodexAdapter({ homes: () => codexHomes(input) }), createClaudeAdapter({ configDirs: () => claudeConfigDirs(input) })];
}
var FILES_PER_BATCH = 64;
async function unreadableAmong(files) {
	let denied = 0;
	for (let at = 0; at < files.length; at += FILES_PER_BATCH) {
		const results = await Promise.all(files.slice(at, at + FILES_PER_BATCH).map(async ({ path }) => {
			try {
				await access(path, constants$1.R_OK);
				return false;
			} catch (error) {
				return classifyFsError(error).kind !== "notfound";
			}
		}));
		denied += results.filter(Boolean).length;
	}
	return denied;
}
async function lookAtCodex(homes) {
	const roots = [...new Set(homes)].flatMap((home) => [join(home, "sessions"), join(home, "archived_sessions")]);
	const found = await findRollouts(homes);
	if (found.outcome === "files") return {
		roots,
		location: found.location,
		files: found.files,
		blocked: found.inaccessible,
		blockedAt: null
	};
	if (found.outcome === "notfound") return {
		roots,
		location: null,
		files: [],
		blocked: 0,
		blockedAt: null
	};
	return {
		roots,
		location: found.location,
		files: [],
		blocked: 1,
		blockedAt: found.location
	};
}
async function lookAtClaude(configDirs) {
	const roots = await projectRoots(configDirs);
	const files = [];
	const seen = /* @__PURE__ */ new Set();
	let location = null;
	let blocked = 0;
	let blockedAt = null;
	for (const root of roots) {
		const listing = await listFiles(root, (rel) => classifyTranscript(rel) !== null);
		if (listing.state === "ok") {
			location ??= root;
			blocked += listing.inaccessible;
			for (const file of listing.files) {
				if (seen.has(file.path)) continue;
				seen.add(file.path);
				files.push(file);
			}
		} else if (listing.state !== "notfound") {
			blocked += 1;
			blockedAt ??= root;
		}
	}
	return {
		roots,
		location: location ?? blockedAt,
		files,
		blocked,
		blockedAt
	};
}
async function decide(source, looked) {
	const unreadable = await unreadableAmong(looked.files);
	const readable = looked.files.length - unreadable;
	const blocked = looked.blocked + unreadable;
	const base = {
		roots: looked.roots,
		files: readable
	};
	if (readable > 0) return {
		...base,
		status: blocked > 0 ? "partial" : "ok",
		location: looked.location
	};
	if (blocked > 0) return {
		...base,
		status: "denied",
		location: looked.blockedAt ?? looked.location,
		message: deniedMessage(source)
	};
	return {
		...base,
		status: "notfound",
		location: null,
		message: notFoundMessage(source)
	};
}
async function discoverLocalSources(input) {
	const [codex, claude] = await Promise.all([lookAtCodex(codexHomes(input)).then((looked) => decide("codex", looked)), lookAtClaude(claudeConfigDirs(input)).then((looked) => decide("claude", looked))]);
	return {
		codex,
		claude
	};
}
function recordDiscoveries(db, report) {
	for (const source of Object.keys(SOURCE_LABELS)) {
		const result = report[source];
		const attempted = (getSourceState(db, source)?.lastAttemptAt ?? null) !== null;
		if (result.status !== "notfound" && result.status !== "denied" && attempted) continue;
		recordDiscovery(db, {
			sourceId: source,
			status: result.status,
			location: result.location
		});
	}
}
async function checkLocalSources(db, input, logger) {
	const report = await discoverLocalSources(input);
	recordDiscoveries(db, report);
	for (const source of Object.keys(report)) logger?.debug("discovery", {
		source,
		status: report[source].status,
		files: report[source].files
	});
	return report;
}
function createDiscoveryStep(options) {
	return {
		name: "discovery",
		run: async () => {
			await checkLocalSources(options.db, {
				env: options.env,
				home: options.home
			}, options.logger);
		}
	};
}
// src/shared/domain/antigravity-session.js
var CONVERSATION_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function normalizeAntigravityConversationId(value) {
	return typeof value === "string" && CONVERSATION_ID.test(value) ? value.toLowerCase() : null;
}
function hasUniqueObjectKeys(json) {
	let at = 0;
	const skipSpace = () => {
		while (at < json.length && (json[at] === " " || json[at] === "	" || json[at] === "\r" || json[at] === "\n")) at++;
	};
	const readString = () => {
		const start = at;
		at++;
		while (at < json.length) {
			const ch = json[at++];
			if (ch === "\\") at++;
			else if (ch === "\"") return JSON.parse(json.slice(start, at));
		}
		throw new Error("Unterminated JSON string");
	};
	const visit = () => {
		skipSpace();
		const ch = json[at];
		if (ch === "{") {
			at++;
			const keys = /* @__PURE__ */ new Set();
			skipSpace();
			if (json[at] === "}") {
				at++;
				return true;
			}
			while (at < json.length) {
				skipSpace();
				const key = readString();
				if (keys.has(key)) return false;
				keys.add(key);
				skipSpace();
				at++;
				if (!visit()) return false;
				skipSpace();
				if (json[at] === ",") {
					at++;
					continue;
				}
				if (json[at] === "}") {
					at++;
					return true;
				}
				return false;
			}
			return false;
		}
		if (ch === "[") {
			at++;
			skipSpace();
			if (json[at] === "]") {
				at++;
				return true;
			}
			while (at < json.length) {
				if (!visit()) return false;
				skipSpace();
				if (json[at] === ",") {
					at++;
					continue;
				}
				if (json[at] === "]") {
					at++;
					return true;
				}
				return false;
			}
			return false;
		}
		if (ch === "\"") {
			readString();
			return true;
		}
		while (at < json.length && json[at] !== "," && json[at] !== "}" && json[at] !== "]" && json[at] !== " " && json[at] !== "	" && json[at] !== "\r" && json[at] !== "\n") at++;
		return true;
	};
	return visit();
}
function antigravityConversationId(value) {
	if (typeof value !== "string" || value.length > 256 || !value.startsWith("plugin:")) return null;
	const raw = value.slice(7);
	try {
		const handle = JSON.parse(raw);
		if (!hasUniqueObjectKeys(raw)) return null;
		if (!handle || typeof handle !== "object" || !("version" in handle) || handle.version !== 1) return null;
		const data = "data" in handle ? handle.data : null;
		if (!data || typeof data !== "object" || "conversationId" in data) return null;
		return normalizeAntigravityConversationId("sessionId" in data ? data.sessionId : null);
	} catch {
		return null;
	}
}
// src/server/lib/abortable.js
function abortError() {
	return Object.assign(/* @__PURE__ */ new Error("The operation was aborted"), {
		name: "AbortError",
		code: "ABORT_ERR"
	});
}
// src/server/lib/liveTime.js
var EARLIEST_LIVE_MS = Date.UTC(2e3, 0, 1);
function liveTime(ms, now) {
	if (typeof ms !== "number" || !Number.isFinite(ms)) return null;
	return ms >= EARLIEST_LIVE_MS && ms <= now + 864e5 ? Math.round(ms) : null;
}
// src/server/collectors/antigravity/transcript.js
var MAX_TRANSCRIPT_BYTES$1 = 32n * 1024n * 1024n;
var counterFields = [
	"input_tokens",
	"output_tokens",
	"cache_read_tokens"
];
var datedStep = z.object({
	step_index: z.int().nonnegative(),
	created_at: z.iso.datetime({ offset: true })
});
var datedCounter = datedStep.extend({
	input_tokens: z.int().nonnegative(),
	output_tokens: z.int().nonnegative(),
	cache_read_tokens: z.int().nonnegative().optional(),
	model: z.string().min(1).max(128).optional().catch(void 0)
});
var otherStep = datedStep.extend({
	type: z.enum([
		"USER_INPUT",
		"SYSTEM_MESSAGE",
		"GENERIC",
		"ERROR_MESSAGE"
	]),
	source: z.string(),
	status: z.string()
});
function readCounters(bytes, options) {
	const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
	const events = [];
	let recognizedRows = 0;
	let unfamiliarRows = 0;
	for (const line of text.split("\n")) {
		if (!line.trim()) continue;
		const row = parseJsonLine(line);
		if (row === null) throw new Error("Expected a valid Antigravity transcript object.");
		if (!counterFields.some((field) => field in row)) {
			if (options?.requireRecognizedEmpty && otherStep.safeParse(row).success) recognizedRows++;
			else unfamiliarRows++;
			continue;
		}
		const counter = datedCounter.safeParse(row);
		if (!counter.success) throw new Error("Invalid dated Antigravity activity record.");
		const { step_index: step, created_at: date, input_tokens: input, output_tokens: output } = counter.data;
		const at = Date.parse(date);
		if (!Number.isSafeInteger(at) || !Number.isSafeInteger(input + output)) throw new Error("Ambiguous Antigravity activity record.");
		events.push({
			step,
			at,
			input,
			output,
			cacheRead: counter.data.cache_read_tokens ?? null,
			model: counter.data.model ?? null
		});
	}
	if (options?.requireRecognizedEmpty && events.length === 0 && (recognizedRows === 0 || unfamiliarRows > 0)) throw new Error("No recognizable Antigravity transcript records.");
	return events;
}
var SUBAGENT_CREATED = "Created the following subagent:";
var createdSubagent = z.object({ conversationId: z.string() });
function objectEnd(text, start) {
	let depth = 0;
	let inString = false;
	for (let index = start; index < text.length; index++) {
		const char = text[index];
		if (inString) {
			if (char === "\\") index++;
			else if (char === "\"") inString = false;
		} else if (char === "\"") inString = true;
		else if (char === "{") depth++;
		else if (char === "}" && --depth === 0) return index + 1;
	}
	return -1;
}
function createdConversation(content) {
	const marker = content.indexOf(SUBAGENT_CREATED);
	if (marker < 0) return null;
	const rest = content.slice(marker + 31);
	const start = rest.indexOf("{");
	if (start < 0 || rest.slice(0, start).trim() !== "") return null;
	const end = objectEnd(rest, start);
	if (end < 0) return null;
	try {
		const parsed = createdSubagent.safeParse(JSON.parse(rest.slice(start, end)));
		return parsed.success ? normalizeAntigravityConversationId(parsed.data.conversationId) : null;
	} catch {
		return null;
	}
}
function readSubagentClaims(bytes) {
	const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
	const claims = [];
	let calls = [];
	let answered = 0;
	for (const line of text.split("\n")) {
		if (!line.trim()) continue;
		const row = parseJsonLine(line);
		if (row === null) {
			calls = [];
			continue;
		}
		if (Array.isArray(row["tool_calls"]) && row["tool_calls"].length > 0) {
			calls = row["tool_calls"];
			answered = 0;
			continue;
		}
		if (row["type"] !== "GENERIC" || answered >= calls.length) {
			calls = [];
			continue;
		}
		if (calls[answered++]?.name !== "invoke_subagent" || row["status"] !== "DONE") continue;
		const content = row["content"];
		const id = typeof content === "string" ? createdConversation(content) : null;
		if (id !== null) claims.push(id);
	}
	return claims;
}
function readSnapshot$1(path) {
	const checked = lstatSync(path, { bigint: true });
	if (realpathSync(path) !== path) throw new Error("Expected the canonical transcript path.");
	const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
	try {
		const before = fstatSync(fd, { bigint: true });
		if (!checked.isFile() || !before.isFile() || before.dev !== checked.dev || before.ino !== checked.ino || before.nlink !== 1n || before.size > MAX_TRANSCRIPT_BYTES$1 || realpathSync(path) !== path) throw new Error("Expected a bounded regular transcript file.");
		const buffer = Buffer.alloc(Number(before.size));
		let offset = 0;
		while (offset < buffer.length) {
			const count = readSync(fd, buffer, offset, buffer.length - offset, null);
			if (count === 0) break;
			offset += count;
		}
		const after = fstatSync(fd, { bigint: true });
		const named = lstatSync(path, { bigint: true });
		if (offset !== buffer.length || before.size !== after.size || before.mtimeNs !== after.mtimeNs || before.ctimeNs !== after.ctimeNs || !named.isFile() || named.dev !== after.dev || named.ino !== after.ino || named.ctimeNs !== after.ctimeNs || realpathSync(path) !== path) throw new Error("Snapshot changed during the read.");
		return buffer;
	} finally {
		closeSync(fd);
	}
}
__name(readSnapshot$1, "readSnapshot");
// src/server/collectors/live/toolCategory.js
var info = (category, longRunning = false, wait = null) => Object.freeze({
	category,
	longRunning,
	wait
});
var READ = info("reading");
var EDIT = info("editing");
var COMMAND = info("command", true);
var DELEGATE = info("delegating", true);
var PLAN = info("planning");
var OTHER = info("tool");
var BACKGROUND = info("tool", true);
var CLAUDE_TOOLS = /* @__PURE__ */ new Map([
	["Read", READ],
	["Grep", READ],
	["Glob", READ],
	["LS", READ],
	["NotebookRead", READ],
	["Edit", EDIT],
	["MultiEdit", EDIT],
	["Write", EDIT],
	["NotebookEdit", EDIT],
	["Bash", COMMAND],
	["bash", COMMAND],
	["PowerShell", COMMAND],
	["KillShell", COMMAND],
	["BashOutput", BACKGROUND],
	["TaskOutput", BACKGROUND],
	["Monitor", BACKGROUND],
	["Agent", DELEGATE],
	["Task", DELEGATE],
	["SendMessage", DELEGATE],
	["TodoWrite", PLAN],
	["TaskCreate", PLAN],
	["TaskUpdate", PLAN],
	["TaskList", PLAN],
	["TaskGet", PLAN],
	["EnterPlanMode", PLAN],
	["ExitPlanMode", info("planning", false, "plan_approval")],
	["AskUserQuestion", info("tool", false, "question")]
]);
var CODEX_TOOLS = /* @__PURE__ */ new Map([
	["read_file", READ],
	["list_dir", READ],
	["grep_files", READ],
	["view_image", READ],
	["apply_patch", EDIT],
	["exec", COMMAND],
	["shell", COMMAND],
	["shell_command", COMMAND],
	["local_shell_call", COMMAND],
	["exec_command", COMMAND],
	["write_stdin", COMMAND],
	["spawn_agent", DELEGATE],
	["wait_agent", DELEGATE],
	["wait", DELEGATE],
	["send_message", DELEGATE],
	["send_input", DELEGATE],
	["followup_task", DELEGATE],
	["list_agents", DELEGATE],
	["close_agent", DELEGATE],
	["resume_agent", DELEGATE],
	["update_plan", PLAN],
	["request_user_input", info("tool", false, "question")],
	["request_user_input_async", info("tool", false, "question")]
]);
var ANTIGRAVITY_TOOLS = /* @__PURE__ */ new Map([
	["read_file", READ],
	["grep_search", READ],
	["find_by_name", READ],
	["list_dir", READ],
	["view_file", READ],
	["view_file_outline", READ],
	["view_code_item", READ],
	["list_resources", READ],
	["read_resource", READ],
	["edit_file", EDIT],
	["write_file", EDIT],
	["replace_file_content", EDIT],
	["multi_replace_file_content", EDIT],
	["write_to_file", EDIT],
	["run_command", COMMAND],
	["manage_task", COMMAND],
	["schedule", COMMAND],
	["invoke_subagent", DELEGATE],
	["send_message", DELEGATE],
	["manage_subagents", DELEGATE],
	["define_subagent", DELEGATE],
	["run_workflow", DELEGATE],
	["swarm", DELEGATE],
	["update_steps", PLAN],
	["ask_question", info("tool", false, "question")]
]);
function claudeToolInfo(name) {
	return (typeof name === "string" ? CLAUDE_TOOLS.get(name) : void 0) ?? OTHER;
}
function codexToolInfo(name) {
	return (typeof name === "string" ? CODEX_TOOLS.get(name) : void 0) ?? OTHER;
}
function antigravityToolInfo(name) {
	return (typeof name === "string" ? ANTIGRAVITY_TOOLS.get(name) : void 0) ?? OTHER;
}
// src/server/collectors/live/antigravityActivity.js
var SENDER_HINT = /\bsender=([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/i;
function senderParentHint(line) {
	const record = asRecord(line);
	if (record === null || asString(record["type"]) !== "SYSTEM_MESSAGE") return null;
	const content = record["content"];
	if (typeof content !== "string") return null;
	const match = content.match(SENDER_HINT);
	return match?.[1] ? normalizeAntigravityConversationId(match[1]) : null;
}
function createAntigravityProjector() {
	let calls = [];
	let answered = 0;
	let expectedStepIndex = null;
	let sequence = 0;
	const resetCalls = () => {
		calls = [];
		answered = 0;
		expectedStepIndex = null;
	};
	return {
		resetCalls,
		project(line) {
			const record = asRecord(line);
			if (record === null) {
				resetCalls();
				return null;
			}
			const type = asString(record["type"]);
			const status = asString(record["status"]);
			const at = parseTimestamp(record["created_at"]);
			const events = [];
			let claimedChildId = null;
			if (type === "PLANNER_RESPONSE") {
				const rawCalls = record["tool_calls"];
				if (status === "CANCELED") {
					resetCalls();
					events.push({ kind: "aborted" });
				} else if (Array.isArray(rawCalls) && rawCalls.length > 0) {
					const hasStepIndex = typeof record["step_index"] === "number" && Number.isInteger(record["step_index"]);
					const stepIndex = hasStepIndex ? record["step_index"] : ++sequence;
					const batchId = `${stepIndex}:${++sequence}`;
					calls = [];
					answered = 0;
					expectedStepIndex = hasStepIndex ? stepIndex + 1 : null;
					for (let index = 0; index < rawCalls.length; index++) {
						const rawCall = asRecord(rawCalls[index]);
						const name = rawCall === null ? null : asString(rawCall["name"]);
						const id = `${batchId}:${index}`;
						calls.push({
							id,
							invokeSubagent: name === "invoke_subagent"
						});
						const tool = antigravityToolInfo(name);
						events.push({
							kind: "tool_start",
							id,
							category: tool.category,
							longRunning: tool.longRunning,
							wait: tool.wait
						});
					}
				} else {
					resetCalls();
					events.push(status === "DONE" ? { kind: "turn_end" } : { kind: "thinking" });
				}
				return {
					at,
					cwd: null,
					events,
					claimedChildId
				};
			}
			if (type === "GENERIC") {
				const rowStepIndex = typeof record["step_index"] === "number" && Number.isInteger(record["step_index"]) ? record["step_index"] : null;
				const stepContinuous = expectedStepIndex === null || rowStepIndex === null || rowStepIndex === expectedStepIndex;
				if (answered < calls.length && stepContinuous) {
					const call = calls[answered++];
					if (expectedStepIndex !== null) expectedStepIndex += 1;
					if (status === "CANCELED") events.push({ kind: "aborted" });
					else {
						events.push({
							kind: "tool_end",
							id: call.id
						});
						if (call.invokeSubagent && status === "DONE") {
							const content = record["content"];
							if (typeof content === "string") claimedChildId = createdConversation(content);
						}
					}
				} else {
					resetCalls();
					events.push(status === "CANCELED" ? { kind: "aborted" } : { kind: "thinking" });
				}
				return {
					at,
					cwd: null,
					events,
					claimedChildId
				};
			}
			resetCalls();
			if (type === "USER_INPUT" || type === "SYSTEM_MESSAGE") events.push({ kind: "prompt" });
			else if (type === "ERROR_MESSAGE") events.push({ kind: "error" });
			return {
				at,
				cwd: null,
				events,
				claimedChildId
			};
		}
	};
}
// src/server/collectors/live/confined.js
var MAX_DEPTH$3 = 12;
var STAT_BATCH = 64;
var refusal$1 = /* @__PURE__ */ __name((code) => Object.assign(/* @__PURE__ */ new Error("refused"), { code }), "refusal");
var GONE = { kind: "gone" };
var REFUSED = { kind: "refused" };
function verdictOf(error) {
	const code = error?.code;
	if (code === "ELOOP" || code === "ENAMETOOLONG") return REFUSED;
	if (classifyFsError(error).kind === "notfound") return GONE;
	throw error;
}
async function checkBelow(scope, path, want) {
	const rel = relative(scope.root, path);
	if (rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return REFUSED;
	const expected = rel === "" ? scope.realRoot : join(scope.realRoot, rel);
	try {
		if (await realpath(path) !== expected) return REFUSED;
		const info = await lstat(path);
		return (want === "file" ? info.isFile() : info.isDirectory()) ? {
			kind: "ok",
			info
		} : REFUSED;
	} catch (error) {
		const verdict = verdictOf(error);
		if (verdict.kind !== "gone") return verdict;
		return await lstat(path).then(() => true, () => false) ? REFUSED : GONE;
	}
}
var kindOf$1 = /* @__PURE__ */ __name((entry) => entry.isSymbolicLink() ? "link" : entry.isDirectory() ? "directory" : entry.isFile() ? "file" : "other", "kindOf");
var DIRECTORY_FLAGS = constants.O_RDONLY | (constants.O_DIRECTORY ?? 0) | (constants.O_NOFOLLOW ?? 0);
var descriptorPath = (fd) => process.platform === "linux" ? `/proc/self/fd/${fd}` : process.platform === "win32" ? null : `/dev/fd/${fd}`;
var foundMode = null;
async function enumerationMode(files) {
	if (foundMode !== null) return foundMode;
	const folder = import.meta.dirname;
	let found = "recheck";
	if (typeof folder === "string") {
		const opened = await files.openDirectory(folder);
		try {
			const through = descriptorPath(opened.handle.fd);
			if (through !== null) {
				const viaDescriptor = await readdir(through).then((names) => names.sort(), () => null);
				const viaPath = (await readdir(folder)).sort();
				if (viaDescriptor !== null && viaDescriptor.length > 0 && viaDescriptor.length === viaPath.length && viaDescriptor.every((name, at) => name === viaPath[at])) found = "descriptor";
			}
		} finally {
			await opened.close();
		}
	}
	foundMode = found;
	return found;
}
async function readDirectoryWithin(scope, path, files, hooks = {}, signal) {
	const unlessStopped = () => {
		if (signal?.aborted) throw abortError();
	};
	unlessStopped();
	const mode = hooks.mode ?? await enumerationMode(files);
	unlessStopped();
	const checked = await checkBelow(scope, path, "directory");
	if (checked.kind === "gone") throw refusal$1("ENOENT");
	if (checked.kind === "refused") throw refusal$1("EACCES");
	await hooks.beforeOpen?.(path);
	unlessStopped();
	const opened = await files.openDirectory(path, checked.info);
	try {
		await hooks.beforeRead?.(path);
		unlessStopped();
		const through = mode === "descriptor" ? descriptorPath(opened.handle.fd) : null;
		const entries = await readdir(through ?? path, { withFileTypes: true });
		unlessStopped();
		if (through === null) {
			await hooks.afterRead?.(path);
			const again = await checkBelow(scope, path, "directory");
			const held = await opened.handle.stat();
			if (again.kind !== "ok" || !held.isDirectory() || again.info.dev !== held.dev || again.info.ino !== held.ino) throw refusal$1("ESTALE");
		}
		return entries.map((entry) => ({
			name: entry.name,
			kind: kindOf$1(entry)
		}));
	} finally {
		await opened.close();
	}
}
async function listWithin(root, accept, signal, files = createOpenFiles(), hooks, descend) {
	let realRoot;
	let rootEntries;
	try {
		if (signal.aborted) throw abortError();
		realRoot = await realpath(root);
		if (signal.aborted) throw abortError();
		rootEntries = await readDirectoryWithin({
			root: realRoot,
			realRoot
		}, realRoot, files, hooks, signal);
	} catch (error) {
		return {
			state: classifyFsError(error).kind,
			realRoot: null,
			files: []
		};
	}
	const scope = {
		root,
		realRoot
	};
	const found = [];
	async function walk(directory, rel, depth, known) {
		if (signal.aborted) return;
		let entries;
		try {
			entries = known ?? await readDirectoryWithin(scope, directory, files, hooks, signal);
		} catch {
			return;
		}
		for (const entry of entries) {
			if (signal.aborted) return;
			if (entry.kind === "link") continue;
			const entryRel = rel === "" ? entry.name : `${rel}/${entry.name}`;
			if (entry.kind === "directory") {
				if (depth < MAX_DEPTH$3 && (descend === void 0 || descend(entryRel))) await walk(join(directory, entry.name), entryRel, depth + 1);
			} else if (entry.kind === "file" && accept(entryRel)) found.push(join(directory, entry.name));
		}
	}
	await walk(root, "", 0, rootEntries);
	const checkedFiles = [];
	for (let at = 0; at < found.length; at += STAT_BATCH) {
		if (signal.aborted) break;
		const checked = await Promise.all(found.slice(at, at + STAT_BATCH).map(async (path) => {
			try {
				const result = await checkBelow(scope, path, "file");
				if (result.kind !== "ok") return null;
				return {
					path,
					size: result.info.size,
					mtimeMs: Math.trunc(result.info.mtimeMs),
					guard: {
						...scope,
						dev: result.info.dev,
						ino: result.info.ino
					}
				};
			} catch {
				return null;
			}
		}));
		for (const item of checked) if (item) checkedFiles.push(item);
	}
	checkedFiles.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
	return {
		state: "ok",
		realRoot,
		files: checkedFiles
	};
}
async function statWithin(scope, path) {
	const checked = await checkBelow(scope, path, "file");
	if (checked.kind !== "ok") return null;
	return {
		size: checked.info.size,
		mtimeMs: Math.trunc(checked.info.mtimeMs),
		guard: {
			...scope,
			dev: checked.info.dev,
			ino: checked.info.ino
		}
	};
}
async function folderWithin(scope, path) {
	try {
		const checked = await checkBelow(scope, path, "directory");
		return checked.kind === "ok" ? { mtimeMs: checked.info.mtimeMs } : null;
	} catch {
		return null;
	}
}
async function openWithin(file) {
	const guard = file.guard;
	let checked = null;
	if (guard !== void 0) {
		const result = await checkBelow(guard, file.path, "file");
		if (result.kind === "gone") throw refusal$1("ENOENT");
		if (result.kind === "refused") throw refusal$1("EACCES");
		checked = result.info;
	}
	const handle = await open(file.path, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0) | (constants.O_NOFOLLOW ?? 0));
	try {
		const info = await handle.stat();
		if (!info.isFile()) throw refusal$1("EACCES");
		if (checked !== null && (info.dev !== checked.dev || info.ino !== checked.ino)) throw refusal$1("ESTALE");
		if (guard !== void 0 && (info.dev !== guard.dev || info.ino !== guard.ino)) throw refusal$1("ESTALE");
		return handle;
	} catch (error) {
		await handle.close().catch(() => void 0);
		throw error;
	}
}
async function openFolder(path, identity) {
	const handle = await open(path, DIRECTORY_FLAGS);
	try {
		const info = await handle.stat();
		if (!info.isDirectory()) throw refusal$1("EACCES");
		if (identity !== void 0 && (info.dev !== identity.dev || info.ino !== identity.ino)) throw refusal$1("ESTALE");
		return handle;
	} catch (error) {
		await handle.close().catch(() => void 0);
		throw error;
	}
}
function createOpenFiles() {
	const handles = /* @__PURE__ */ new Set();
	const opening = /* @__PURE__ */ new Set();
	let closed = false;
	const release = async (handle) => {
		handles.delete(handle);
		await handle.close().catch(() => void 0);
	};
	const track = (opener) => {
		if (closed) return Promise.reject(abortError());
		const run = (async () => {
			const handle = await opener();
			if (closed) {
				await handle.close().catch(() => void 0);
				throw abortError();
			}
			handles.add(handle);
			return {
				handle,
				close: () => release(handle)
			};
		})();
		const done = run.then(() => void 0, () => void 0);
		opening.add(done);
		done.then(() => opening.delete(done));
		return run;
	};
	return {
		open: (file) => track(() => openWithin(file)),
		openDirectory: (path, identity) => track(() => openFolder(path, identity)),
		async closeAll() {
			closed = true;
			while (opening.size > 0) await Promise.all([...opening]);
			await Promise.all([...handles].map(release));
		},
		count: () => handles.size + opening.size
	};
}
function streamOf(handle, range, signal) {
	if (signal.aborted) throw abortError();
	const stream = createReadStream("", {
		fd: handle,
		autoClose: false,
		...range
	});
	const onAbort = () => stream.destroy(abortError());
	signal.addEventListener("abort", onAbort, { once: true });
	return {
		stream,
		release: () => signal.removeEventListener("abort", onAbort)
	};
}
// src/server/lib/sleep.js
var abortableSleep = (ms, signal) => new Promise((resolve) => {
	if (signal?.aborted) return resolve();
	const done = () => {
		clearTimeout(timer);
		signal?.removeEventListener("abort", done);
		resolve();
	};
	const timer = setTimeout(done, ms);
	timer.unref();
	signal?.addEventListener("abort", done, { once: true });
});
// src/server/collectors/live/heuristics.js
var FINISHED_VISIBLE_MS = 6e4;
var QUIET_IDLE_MS = 12e4;
var PERMISSION_GUESS_MS = 1e4;
var DROP_AFTER_MS = 9e5;
var TAIL_WINDOW_BYTES = 262144;
var MAX_BYTES_PER_FILE_PER_TICK = 1048576;
var LIVE_MAX_LINE_BYTES = 524288;
var CODEX_HEAD_BYTES = 262144;
// src/server/collectors/live/recent.js
var byNewest = (a, b) => b.mtimeMs - a.mtimeMs || (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
function createRecent(options) {
	const windowMs = options.windowMs ?? 9e5;
	const cap = options.cap ?? 48;
	const fullEveryMs = options.fullEveryMs ?? 6e4;
	const folders = options.files ?? createOpenFiles();
	let followed = /* @__PURE__ */ new Map();
	let roots = [];
	let scopes = /* @__PURE__ */ new Map();
	let rootsState = "notfound";
	let lastFull = null;
	let dirStamps = /* @__PURE__ */ new Map();
	const rootOf = (dir, among) => among.find((candidate) => dir === candidate || dir.startsWith(candidate + sep));
	const recent = (mtimeMs, now) => {
		const valid = liveTime(mtimeMs, now);
		return valid !== null && now - valid <= windowMs;
	};
	const trimmed = (files) => files.size <= cap ? files : new Map([...files.values()].sort(byNewest).slice(0, cap).map((file) => [file.path, file]));
	const probe = async (dir, among, scopeOf) => {
		const root = rootOf(dir, among);
		const scope = root === void 0 ? void 0 : scopeOf.get(root);
		return scope === void 0 ? null : folderWithin(scope, dir);
	};
	async function full(now, signal) {
		let nextRoots;
		try {
			nextRoots = [...await options.roots(signal)];
		} catch (error) {
			if (signal.aborted) return false;
			throw error;
		}
		if (signal.aborted) return false;
		const next = /* @__PURE__ */ new Map();
		const nextScopes = /* @__PURE__ */ new Map();
		let denied = false;
		let failed = false;
		let readable = false;
		for (const root of nextRoots) {
			if (signal.aborted) return false;
			const listing = await listWithin(root, options.accept, signal, folders, options.hooks, options.descend);
			if (signal.aborted) return false;
			if (listing.state === "ok" && listing.realRoot !== null) {
				readable = true;
				nextScopes.set(root, {
					root,
					realRoot: listing.realRoot
				});
				for (const file of listing.files) {
					if (!recent(file.mtimeMs, now)) continue;
					const rel = relative(root, file.path).split(sep).join("/");
					next.set(file.path, {
						...file,
						root,
						rel
					});
				}
			} else if (listing.state === "denied") denied = true;
			else if (listing.state === "failed") failed = true;
		}
		const nextFollowed = trimmed(next);
		const nextStamps = /* @__PURE__ */ new Map();
		for (const dir of new Set(options.hotDirs([...nextFollowed.values()], now, nextRoots))) {
			const seen = await probe(dir, nextRoots, nextScopes);
			if (signal.aborted) return false;
			nextStamps.set(dir, seen?.mtimeMs ?? null);
		}
		roots = nextRoots;
		scopes = nextScopes;
		rootsState = readable ? "ok" : failed ? "failed" : denied ? "denied" : "notfound";
		followed = nextFollowed;
		dirStamps = nextStamps;
		lastFull = now;
		return true;
	}
	async function light(now, signal) {
		const next = new Map(followed);
		for (const file of [...followed.values()]) {
			if (signal.aborted) return false;
			try {
				const info = await statWithin(file.guard, file.path);
				if (info === null || !recent(info.mtimeMs, now)) next.delete(file.path);
				else next.set(file.path, {
					...file,
					...info
				});
			} catch {
				next.delete(file.path);
			}
		}
		if (signal.aborted) return false;
		const hot = new Set(options.hotDirs([...next.values()], now, roots));
		const nextStamps = new Map(dirStamps);
		for (const dir of nextStamps.keys()) if (!hot.has(dir)) nextStamps.delete(dir);
		for (const dir of hot) {
			const root = rootOf(dir, roots);
			if (root === void 0) continue;
			const seen = await probe(dir, roots, scopes);
			if (signal.aborted) return false;
			const stamp = seen?.mtimeMs ?? null;
			if (nextStamps.has(dir) && nextStamps.get(dir) === stamp) continue;
			nextStamps.set(dir, stamp);
			const scope = scopes.get(root);
			if (seen === null || scope === void 0) continue;
			let entries;
			try {
				entries = await readDirectoryWithin(scope, dir, folders, options.hooks, signal);
			} catch {
				if (signal.aborted) return false;
				continue;
			}
			for (const entry of entries) {
				if (signal.aborted) return false;
				if (entry.kind !== "file") continue;
				const path = join(dir, entry.name);
				if (next.has(path)) continue;
				const rel = relative(root, path).split(sep).join("/");
				if (!options.accept(rel)) continue;
				try {
					const info = await statWithin(scope, path);
					if (info !== null && recent(info.mtimeMs, now)) next.set(path, {
						path,
						...info,
						root,
						rel
					});
				} catch {}
			}
		}
		if (signal.aborted) return false;
		followed = trimmed(next);
		dirStamps = nextStamps;
		return true;
	}
	return {
		async refresh(signal = new AbortController().signal) {
			const now = options.now();
			if (lastFull === null || now - lastFull >= fullEveryMs) await full(now, signal);
			else await light(now, signal);
			return {
				roots: rootsState,
				files: [...followed.values()].sort(byNewest)
			};
		},
		clear() {
			followed = /* @__PURE__ */ new Map();
			roots = [];
			scopes = /* @__PURE__ */ new Map();
			rootsState = "notfound";
			lastFull = null;
			dirStamps = /* @__PURE__ */ new Map();
		}
	};
}
// src/server/collectors/live/tail.js
async function headOf(handle, size) {
	const length = Math.min(size, HEAD_BYTES);
	const buffer = Buffer.alloc(length);
	const { bytesRead } = await handle.read(buffer, 0, length, 0);
	return createHash("sha256").update(buffer.subarray(0, bytesRead)).digest("hex");
}
async function alignedStart(handle, from, size) {
	if (from <= 0) return from;
	const chunk = Buffer.alloc(65537);
	let at = from - 1;
	while (at < size) {
		const length = Math.min(chunk.length, size - at);
		const { bytesRead } = await handle.read(chunk, 0, length, at);
		if (bytesRead === 0) return null;
		const newline = chunk.subarray(0, bytesRead).indexOf(10);
		if (newline !== -1) return at + newline + 1;
		at += bytesRead;
	}
	return null;
}
async function tailFile(file, prior, handlers, signal, files = createOpenFiles()) {
	const unchanged = prior !== null && prior.size === file.size && prior.mtimeMs === file.mtimeMs;
	if (prior !== null && unchanged && prior.offset >= prior.size) return null;
	const opened = await files.open(file);
	const handle = opened.handle;
	try {
		let from;
		let mayBeCut = false;
		let reset = false;
		let skipped = false;
		const tailStart = Math.max(0, file.size - TAIL_WINDOW_BYTES);
		if (prior === null) {
			from = tailStart;
			mayBeCut = tailStart > 0;
			reset = true;
		} else {
			const resume = !unchanged && (file.size < prior.offset || await headOf(handle, prior.size) !== prior.head) ? null : prior.offset;
			if (resume !== null && file.size - resume <= 4194304) {
				from = resume;
				mayBeCut = prior.unaligned === true;
			} else {
				from = tailStart;
				mayBeCut = tailStart > 0;
				if (resume !== null) skipped = true;
				else reset = true;
			}
		}
		const start = mayBeCut ? await alignedStart(handle, from, file.size) : from;
		await handlers.begin({
			reset,
			skipped
		});
		let offset = start ?? from;
		if (start !== null && file.size > start) {
			const { stream, release } = streamOf(handle, {
				start,
				end: file.size - 1,
				highWaterMark: 65536
			}, signal);
			const reader = new LineReader(stream, {
				from: start,
				maxLineBytes: LIVE_MAX_LINE_BYTES,
				stopAfterBytes: MAX_BYTES_PER_FILE_PER_TICK
			});
			let overlong = 0;
			try {
				for await (const text of reader.lines()) {
					if (signal.aborted) throw abortError();
					while (overlong < reader.overlong) {
						overlong += 1;
						handlers.overlong();
					}
					handlers.line(text);
				}
			} finally {
				release();
			}
			while (overlong < reader.overlong) {
				overlong += 1;
				handlers.overlong();
			}
			offset = reader.endOffset;
		}
		return {
			reset,
			state: {
				offset,
				size: file.size,
				mtimeMs: file.mtimeMs,
				head: await headOf(handle, file.size),
				...start === null ? { unaligned: true } : {}
			}
		};
	} finally {
		await opened.close();
	}
}
// src/server/collectors/live/feed.js
var STATUS_OF = {
	ok: "live",
	notfound: "notfound",
	denied: "denied",
	failed: "failed"
};
function createTranscriptFeed(options) {
	const { source, now, logger } = options;
	const sleep = options.sleep ?? abortableSleep;
	const pollMs = options.pollMs ?? 2e3;
	const name = `${source.provider}_live`;
	let current = null;
	let stopping = null;
	let ready = Promise.resolve();
	let lastLogged = null;
	const setStatus = (run, next, code) => {
		run.status = next;
		if (next !== "live" && next !== "starting") {
			run.followed.clear();
			run.parents = [];
			run.lookupParents = source.parentLookup?.();
		}
		const key = `${next}:${code ?? ""}`;
		if (key === lastLogged) return;
		lastLogged = key;
		if (next === "live" || next === "starting") return;
		if (next === "failed") logger.warn("transcript live feed failed", {
			source: name,
			code: code ?? "failed"
		});
		else logger.info("transcript live feed not usable", {
			source: name,
			status: next
		});
	};
	const finishFirst = (run) => {
		if (run.controller.signal.aborted) return;
		setStatus(run, "live");
		run.settle();
	};
	async function follow(run, file) {
		const { signal } = run.controller;
		const held = run.followed.get(file.path) ?? null;
		let entry = held;
		const outcome = await tailFile(file, held?.tail ?? null, {
			async begin({ reset, skipped }) {
				if (entry === null || reset) {
					entry = {
						tail: held?.tail ?? {
							offset: 0,
							size: 0,
							mtimeMs: 0,
							head: ""
						},
						tracker: null
					};
					entry.tracker = await source.start(file, signal, run.files);
				} else if (skipped) {
					if (entry.tracker?.skipped) entry.tracker.skipped(now());
					else entry.tracker?.overlong(now());
				}
			},
			line: (text) => {
				try {
					entry?.tracker?.line(text, now());
				} catch {
					entry?.tracker?.overlong(now());
				}
			},
			overlong: () => entry?.tracker?.overlong(now())
		}, signal, run.files);
		if (signal.aborted) return;
		await entry?.tracker?.refreshMetadata?.(file, signal, run.files);
		if (signal.aborted) return;
		if (outcome === null) return;
		if (entry === null) entry = {
			tail: outcome.state,
			tracker: null
		};
		entry.tail = outcome.state;
		run.followed.set(file.path, entry);
	}
	async function tick(run) {
		const { signal } = run.controller;
		const checkDeadline = () => {
			if (run.status === "starting" && now() - run.startedAt >= 1e4) finishFirst(run);
		};
		const seen = await run.recent.refresh(signal);
		if (signal.aborted) return;
		const next = STATUS_OF[seen.roots];
		if (next !== "live") {
			setStatus(run, next, seen.roots === "failed" ? "list_failed" : void 0);
			run.settle();
			return;
		}
		const wanted = new Set(seen.files.map((file) => file.path));
		for (const path of [...run.followed.keys()]) if (!wanted.has(path)) run.followed.delete(path);
		for (const file of seen.files) {
			if (signal.aborted) return;
			try {
				await follow(run, file);
			} catch (error) {
				if (signal.aborted) return;
				if (classifyFsError(error).kind === "notfound") run.followed.delete(file.path);
			}
			checkDeadline();
		}
		if (run.lookupParents) {
			const at = now();
			const children = [];
			const followedEntries = [];
			for (const file of seen.files) {
				const tracker = run.followed.get(file.path)?.tracker;
				if (!tracker) continue;
				const agent = tracker.agent(at);
				if (typeof agent?.parentSessionId === "string") children.push(file);
				const sessionId = agent?.sessionId ?? tracker.sessionId;
				if (sessionId !== void 0) followedEntries.push({
					file,
					sessionId,
					active: agent !== null,
					lastActivityAt: agent?.lastActivityAt ?? tracker.lastActivityAt?.() ?? null,
					parentSessionId: agent?.parentSessionId ?? null,
					hintParentId: tracker.hintParentId?.() ?? null,
					claimedChildren: tracker.claimedChildren?.() ?? []
				});
			}
			const parents = await run.lookupParents(children, at, signal, run.files, checkDeadline, { followed: followedEntries });
			if (signal.aborted) return;
			run.parents = parents;
		}
		finishFirst(run);
	}
	async function loop(run) {
		const { signal } = run.controller;
		while (!signal.aborted) {
			try {
				await tick(run);
			} catch {
				if (signal.aborted) return;
				setStatus(run, "failed", "tick_failed");
				run.settle();
			}
			if (signal.aborted) return;
			await sleep(pollMs, signal);
		}
	}
	return {
		start() {
			if (current) return;
			let settle = () => void 0;
			ready = new Promise((resolve) => {
				settle = resolve;
			});
			const files = createOpenFiles();
			const followed = /* @__PURE__ */ new Map();
			const claimedNow = () => {
				const ids = /* @__PURE__ */ new Set();
				for (const entry of followed.values()) for (const id of entry.tracker?.claimedChildren?.() ?? []) ids.add(id);
				return ids;
			};
			const run = {
				controller: new AbortController(),
				files,
				recent: createRecent({
					files,
					roots: source.roots,
					accept: source.accept,
					...source.descend === void 0 ? {} : { descend: source.descend },
					hotDirs: (filesNow, at, roots) => source.hotDirs(filesNow, at, roots, claimedNow()),
					now
				}),
				followed,
				lookupParents: source.parentLookup?.(),
				parents: [],
				startedAt: now(),
				status: "starting",
				settle,
				loop: Promise.resolve()
			};
			current = run;
			lastLogged = null;
			run.loop = loop(run).catch(() => void 0);
		},
		stop() {
			const run = current;
			if (!run) return stopping ?? Promise.resolve();
			current = null;
			run.controller.abort();
			run.settle();
			const own = (async () => {
				try {
					await run.files.closeAll();
					await run.loop;
				} finally {
					run.followed.clear();
					run.lookupParents = void 0;
					run.parents = [];
					run.recent.clear();
				}
			})().then(() => {
				if (stopping === own) stopping = null;
			});
			stopping = own;
			return own;
		},
		ready: () => ready,
		status: () => current?.status ?? "stopped",
		read(readOptions) {
			const run = current;
			if (run === null || run.status !== "live") return {
				agents: [],
				files: 0
			};
			const at = now();
			const rawAgents = [];
			const liveClaims = [];
			for (const entry of run.followed.values()) try {
				const tracker = entry.tracker;
				const agent = tracker?.agent(at, readOptions) ?? null;
				if (agent !== null) rawAgents.push(agent);
				const parentId = agent?.sessionId ?? tracker?.sessionId;
				const children = tracker?.claimedChildren?.();
				if (parentId !== void 0 && children && children.length > 0) liveClaims.push({
					parentId,
					children,
					lastActivityAt: agent?.lastActivityAt ?? entry.tail.mtimeMs
				});
			} catch {}
			liveClaims.sort((a, b) => b.lastActivityAt - a.lastActivityAt || (a.parentId < b.parentId ? -1 : a.parentId > b.parentId ? 1 : 0));
			const claimedParent = /* @__PURE__ */ new Map();
			for (const claim of liveClaims) for (const childId of claim.children) if (childId !== claim.parentId && !claimedParent.has(childId)) claimedParent.set(childId, claim.parentId);
			for (const parent of run.parents) for (const childId of parent.claims ?? []) if (childId !== parent.sessionId && !claimedParent.has(childId)) claimedParent.set(childId, parent.sessionId);
			return {
				agents: claimedParent.size === 0 ? rawAgents : rawAgents.map((agent) => {
					if (agent.parentSessionId !== null) return agent;
					const parentSessionId = claimedParent.get(agent.sessionId) ?? null;
					return parentSessionId === null ? agent : {
						...agent,
						parentSessionId
					};
				}),
				files: run.followed.size,
				...run.parents.length > 0 && { parents: run.parents }
			};
		}
	};
}
// src/server/collectors/live/machine.js
function createSessionMachine() {
	let phase = "none";
	let phaseAt = 0;
	let turnStartedAt = 0;
	let conversationAt = null;
	let lastLineAt = null;
	const pending = /* @__PURE__ */ new Map();
	const seen = (at) => {
		lastLineAt = lastLineAt === null ? at : Math.max(lastLineAt, at);
	};
	const active = () => phase === "thinking" || phase === "responding" || phase === "tool";
	const beginTurnIfNeeded = (at) => {
		const quiet = conversationAt !== null && pending.size === 0 && at - conversationAt >= 12e4;
		if (!active() || quiet) turnStartedAt = at;
	};
	const apply = (events, at) => {
		if (active() && lastLineAt !== null && at - lastLineAt < 9e5 || events.some((event) => event.kind !== "other")) seen(at);
		for (const event of events) switch (event.kind) {
			case "prompt":
				turnStartedAt = at;
				pending.clear();
				phase = "thinking";
				phaseAt = at;
				conversationAt = at;
				break;
			case "thinking":
			case "responding":
				beginTurnIfNeeded(at);
				conversationAt = at;
				if (pending.size === 0 || !active()) {
					phase = event.kind;
					phaseAt = at;
				}
				break;
			case "tool_start":
				beginTurnIfNeeded(at);
				conversationAt = at;
				if (!active()) pending.clear();
				pending.set(event.id, {
					at,
					category: event.category,
					longRunning: event.longRunning,
					wait: event.wait
				});
				if (pending.size > 64) {
					const oldest = pending.keys().next();
					if (!oldest.done) pending.delete(oldest.value);
				}
				phase = "tool";
				phaseAt = at;
				break;
			case "tool_end":
				beginTurnIfNeeded(at);
				conversationAt = at;
				pending.delete(event.id);
				if (pending.size === 0) {
					phase = "thinking";
					phaseAt = at;
				}
				break;
			case "turn_end":
				pending.clear();
				if (phase !== "ended") phaseAt = at;
				phase = "ended";
				conversationAt = at;
				break;
			case "error":
				pending.clear();
				phase = "error";
				phaseAt = at;
				conversationAt = at;
				break;
			case "aborted":
				pending.clear();
				phase = "aborted";
				phaseAt = at;
				conversationAt = at;
		}
	};
	return {
		apply,
		overlong(at) {
			seen(at);
			conversationAt = at;
			pending.clear();
			if (phase === "tool") {
				phase = "thinking";
				phaseAt = at;
			}
		},
		evaluate(now, options) {
			const guessPermission = options?.guessPermission ?? true;
			if (lastLineAt === null || now - lastLineAt >= 9e5) return null;
			const lastActivityAt = conversationAt ?? lastLineAt;
			const make = (state, since, activity = "none", waitReason = null) => ({
				state,
				activity,
				waitReason,
				since,
				lastActivityAt
			});
			switch (phase) {
				case "error": return make("error", phaseAt);
				case "aborted": return make("idle", phaseAt);
				case "ended": return now - phaseAt < 6e4 ? make("finished", phaseAt) : make("idle", phaseAt + FINISHED_VISIBLE_MS);
				case "none": return make("idle", lastLineAt);
			}
			let asking = null;
			let guess = null;
			let newest = null;
			for (const call of pending.values()) {
				newest = call;
				if (call.wait !== null && asking === null) asking = call;
				if (guessPermission && !call.longRunning && call.wait === null && now - call.at >= 1e4) guess ??= call;
			}
			if (asking !== null) return make("waiting", asking.at, "none", asking.wait);
			if (guess !== null) return make("waiting", guess.at + PERMISSION_GUESS_MS, "none", "permission");
			if (pending.size === 0 && conversationAt !== null && now - conversationAt >= 12e4) return make("idle", conversationAt + QUIET_IDLE_MS);
			const activity = newest !== null ? newest.category : phase === "responding" ? "responding" : "thinking";
			return make("working", turnStartedAt, activity);
		}
	};
}
// src/server/collectors/live/antigravityFeed.js
var MAX_CLAIM_SCAN_BYTES = 33554432;
var MAX_CLAIMED_CHILDREN = 64;
function antigravitySessionIdFromRel(rel) {
	const parts = rel.split("/");
	if (parts.length !== 4 || parts[1] !== ".system_generated" || parts[2] !== "logs" || parts[3] !== "transcript.jsonl") return null;
	const id = parts[0];
	return normalizeAntigravityConversationId(id) === id ? id : null;
}
function descendAntigravityDir(relDir) {
	const parts = relDir.split("/");
	if (parts.length === 1) return normalizeAntigravityConversationId(parts[0]) === parts[0];
	if (parts.length === 2) return normalizeAntigravityConversationId(parts[0]) === parts[0] && parts[1] === ".system_generated";
	if (parts.length === 3) return normalizeAntigravityConversationId(parts[0]) === parts[0] && parts[1] === ".system_generated" && parts[2] === "logs";
	return false;
}
async function readPhysicalFirstLineHint(handle, size, sessionId, signal) {
	if (size <= 0) return {
		hintParentId: null,
		complete: false
	};
	const limit = Math.min(size, LIVE_MAX_LINE_BYTES);
	const chunks = [];
	let total = 0;
	let sawNewline = false;
	while (total < limit) {
		if (signal.aborted) throw abortError();
		const want = Math.min(65536, limit - total);
		const chunk = Buffer.allocUnsafe(want);
		const { bytesRead } = await handle.read(chunk, 0, want, total);
		if (bytesRead === 0) break;
		const slice = chunk.subarray(0, bytesRead);
		const newline = slice.indexOf(10);
		if (newline !== -1) {
			chunks.push(slice.subarray(0, newline));
			sawNewline = true;
			break;
		}
		chunks.push(slice);
		total += bytesRead;
	}
	if (!sawNewline && total >= 524288) return {
		hintParentId: null,
		complete: true
	};
	const text = Buffer.concat(chunks).toString("utf8").replace(/\r$/, "");
	if (sawNewline && text.length === 0) return {
		hintParentId: null,
		complete: true
	};
	const parsed = parseJsonLine(text);
	if (parsed === null) return {
		hintParentId: null,
		complete: sawNewline
	};
	const hint = senderParentHint(parsed);
	return {
		hintParentId: hint !== null && hint !== sessionId ? hint : null,
		complete: true
	};
}
async function scanTranscriptFile(file, sessionId, now, signal, files) {
	const empty = {
		startedAt: null,
		lastActivityAt: null,
		hintParentId: null,
		firstLineComplete: false,
		claims: []
	};
	if (file.size <= 0) return empty;
	const end = Math.min(file.size, MAX_CLAIM_SCAN_BYTES) - 1;
	const opened = await files.open(file);
	try {
		const firstLine = await readPhysicalFirstLineHint(opened.handle, file.size, sessionId, signal);
		const { stream, release } = streamOf(opened.handle, {
			start: 0,
			end,
			highWaterMark: 65536
		}, signal);
		const reader = new LineReader(stream, { maxLineBytes: LIVE_MAX_LINE_BYTES });
		const projector = createAntigravityProjector();
		const claims = /* @__PURE__ */ new Set();
		let startedAt = null;
		let lastActivityAt = null;
		let overlong = 0;
		try {
			for await (const text of reader.lines()) {
				if (signal.aborted) throw abortError();
				if (overlong < reader.overlong) {
					overlong = reader.overlong;
					projector.resetCalls();
				}
				const parsed = parseJsonLine(text);
				const projected = projector.project(parsed);
				if (projected === null) continue;
				const at = liveTime(projected.at, now);
				if (startedAt === null && at !== null) startedAt = at;
				if (at !== null && projected.events.length > 0) lastActivityAt = lastActivityAt === null ? at : Math.max(lastActivityAt, at);
				if (projected.claimedChildId !== null && projected.claimedChildId !== sessionId && claims.size < MAX_CLAIMED_CHILDREN) claims.add(projected.claimedChildId);
			}
		} finally {
			release();
			stream.destroy();
		}
		return {
			startedAt,
			lastActivityAt,
			hintParentId: firstLine.hintParentId,
			firstLineComplete: firstLine.complete,
			claims: [...claims]
		};
	} finally {
		await opened.close();
	}
}
function createAntigravityTracker(sessionId, initial, now) {
	const machine = createSessionMachine();
	const projector = createAntigravityProjector();
	const claimed = new Set(initial.claims);
	let startedAt = initial.startedAt;
	let lastConversationAt = initial.lastActivityAt;
	let hintParentId = initial.hintParentId;
	let firstLineComplete = initial.firstLineComplete;
	let needsClaimRescan = false;
	return {
		sessionId,
		line(text, observedAt) {
			const projected = projector.project(parseJsonLine(text));
			if (projected === null) return;
			if (projected.claimedChildId !== null && projected.claimedChildId !== sessionId && claimed.size < MAX_CLAIMED_CHILDREN) claimed.add(projected.claimedChildId);
			const at = liveTime(projected.at, observedAt);
			if (startedAt === null && at !== null) startedAt = at;
			if (at === null && projected.events.length === 0) return;
			const effectiveAt = at ?? observedAt;
			if (projected.events.length > 0) lastConversationAt = lastConversationAt === null ? effectiveAt : Math.max(lastConversationAt, effectiveAt);
			machine.apply(projected.events, effectiveAt);
		},
		overlong(observedAt) {
			projector.resetCalls();
			machine.overlong(observedAt);
		},
		skipped(observedAt) {
			needsClaimRescan = true;
			projector.resetCalls();
			machine.overlong(observedAt);
		},
		async refreshMetadata(file, signal, files) {
			if (!file || !signal || !files) return;
			if (needsClaimRescan) {
				needsClaimRescan = false;
				const scan = await scanTranscriptFile(file, sessionId, now(), signal, files);
				if (signal.aborted) return;
				for (const childId of scan.claims) if (childId !== sessionId && claimed.size < MAX_CLAIMED_CHILDREN) claimed.add(childId);
				if (startedAt === null && scan.startedAt !== null) startedAt = scan.startedAt;
				if (scan.lastActivityAt !== null) lastConversationAt = lastConversationAt === null ? scan.lastActivityAt : Math.max(lastConversationAt, scan.lastActivityAt);
				if (!firstLineComplete && scan.firstLineComplete) {
					firstLineComplete = true;
					hintParentId = scan.hintParentId;
				}
				return;
			}
			if (!firstLineComplete && file.size > 0) {
				const opened = await files.open(file);
				try {
					const firstLine = await readPhysicalFirstLineHint(opened.handle, file.size, sessionId, signal);
					if (!signal.aborted && firstLine.complete) {
						firstLineComplete = true;
						hintParentId = firstLine.hintParentId;
					}
				} finally {
					await opened.close();
				}
			}
		},
		claimedChildren: () => [...claimed],
		hintParentId: () => hintParentId,
		lastActivityAt: () => lastConversationAt,
		agent(atNow) {
			const seen = machine.evaluate(atNow);
			if (seen === null) return null;
			return {
				provider: "antigravity",
				sessionId,
				parentSessionId: null,
				cwd: null,
				startedAt: liveTime(startedAt, atNow),
				...seen
			};
		}
	};
}
function hotDirs$1(followed, _now, roots, claimed) {
	const dirs = followed.map((file) => dirname(file.path));
	if (claimed && claimed.size > 0) {
		let added = 0;
		for (const childId of claimed) {
			if (++added > MAX_CLAIMED_CHILDREN) break;
			for (const root of roots) dirs.push(join(root, childId, ".system_generated", "logs"));
		}
	}
	return dirs;
}
__name(hotDirs$1, "hotDirs");
function createAntigravityParentLookup() {
	let cache = /* @__PURE__ */ new Map();
	let knownParentByChild = /* @__PURE__ */ new Map();
	return async (_children, now, signal, files, checkDeadline, context) => {
		const followed = context?.followed ?? [];
		if (followed.length === 0) {
			knownParentByChild = /* @__PURE__ */ new Map();
			cache = /* @__PURE__ */ new Map();
			return [];
		}
		const liveActiveIds = /* @__PURE__ */ new Set();
		const liveActiveClaimed = /* @__PURE__ */ new Set();
		const inactiveFollowedByChild = /* @__PURE__ */ new Map();
		const nextKnown = /* @__PURE__ */ new Map();
		for (const entry of followed) {
			if (entry.active) liveActiveIds.add(entry.sessionId);
			for (const childId of entry.claimedChildren) if (childId !== entry.sessionId) {
				if (entry.active) liveActiveClaimed.add(childId);
				else if (!inactiveFollowedByChild.has(childId)) inactiveFollowedByChild.set(childId, entry);
				nextKnown.set(childId, entry.sessionId);
			}
		}
		for (const entry of followed) if (!nextKnown.has(entry.sessionId)) {
			const previous = knownParentByChild.get(entry.sessionId);
			if (previous !== void 0) nextKnown.set(entry.sessionId, previous);
		}
		knownParentByChild = nextKnown;
		const parents = [];
		const emittedParentIds = /* @__PURE__ */ new Set();
		const candidates = /* @__PURE__ */ new Map();
		for (const entry of followed) {
			if (!entry.active || liveActiveClaimed.has(entry.sessionId)) continue;
			const inactiveParent = inactiveFollowedByChild.get(entry.sessionId);
			if (inactiveParent !== void 0) {
				if (inactiveParent.lastActivityAt !== null && !emittedParentIds.has(inactiveParent.sessionId)) {
					emittedParentIds.add(inactiveParent.sessionId);
					parents.push({
						sessionId: inactiveParent.sessionId,
						cwd: null,
						lastActivityAt: inactiveParent.lastActivityAt,
						claims: [...inactiveParent.claimedChildren]
					});
				}
				continue;
			}
			const parentId = knownParentByChild.get(entry.sessionId) ?? entry.hintParentId;
			if (parentId === null || parentId === entry.sessionId || liveActiveIds.has(parentId)) continue;
			const path = join(entry.file.root, parentId, ".system_generated", "logs", "transcript.jsonl");
			const existing = candidates.get(path);
			if (existing) existing.wantedChildren.add(entry.sessionId);
			else candidates.set(path, {
				scope: entry.file.guard,
				sessionId: parentId,
				wantedChildren: /* @__PURE__ */ new Set([entry.sessionId])
			});
		}
		const nextCache = /* @__PURE__ */ new Map();
		for (const [path, { scope, sessionId, wantedChildren }] of candidates) {
			if (signal.aborted) return [];
			try {
				const file = await statWithin(scope, path);
				if (signal.aborted) return [];
				checkDeadline();
				if (file === null) continue;
				const held = cache.get(path);
				const unchanged = held !== void 0 && held.file.guard.realRoot === file.guard.realRoot && held.file.guard.dev === file.guard.dev && held.file.guard.ino === file.guard.ino && held.file.size === file.size && held.file.mtimeMs === file.mtimeMs;
				let parent;
				if (unchanged) parent = held.parent;
				else {
					const scan = await scanTranscriptFile({
						path,
						size: file.size,
						guard: file.guard
					}, sessionId, now, signal, files);
					parent = scan.lastActivityAt !== null && scan.claims.length > 0 ? {
						sessionId,
						cwd: null,
						lastActivityAt: scan.lastActivityAt,
						claims: scan.claims
					} : null;
				}
				nextCache.set(path, {
					file,
					parent
				});
				if (parent !== null && parent.claims?.some((childId) => wantedChildren.has(childId))) parents.push(parent);
			} catch {} finally {
				checkDeadline();
			}
		}
		if (signal.aborted) return [];
		cache = nextCache;
		return parents;
	};
}
function createAntigravityFeed(options) {
	return createTranscriptFeed({
		now: options.now,
		logger: options.logger,
		...options.sleep === void 0 ? {} : { sleep: options.sleep },
		...options.pollMs === void 0 ? {} : { pollMs: options.pollMs },
		source: {
			provider: "antigravity",
			roots: () => [...new Set(options.homes())].map((home) => join(home, ".gemini", "antigravity-cli", "brain")),
			accept: (rel) => antigravitySessionIdFromRel(rel) !== null,
			descend: descendAntigravityDir,
			hotDirs: hotDirs$1,
			parentLookup: createAntigravityParentLookup,
			async start(file, signal, files) {
				const sessionId = antigravitySessionIdFromRel(file.rel);
				if (sessionId === null) return null;
				return createAntigravityTracker(sessionId, await scanTranscriptFile(file, sessionId, options.now(), signal, files), options.now);
			}
		}
	});
}
// src/server/lib/liveText.js
var MAX_LIVE_PATH_CHARS = 4096;
var MAX_LIVE_TITLE_CHARS = 1e3;
var fits = (value, max) => value !== null && value.length <= max ? value : null;
var clipped = (value, max) => value !== null && value.length > max ? value.slice(0, max) : value;
function liveTitle(value) {
	return typeof value === "string" ? clipped(value.trim() || null, MAX_LIVE_TITLE_CHARS) : null;
}
// src/server/collectors/live/claudeActivity.js
var TURN_END_REASONS = /* @__PURE__ */ new Set([
	"end_turn",
	"stop_sequence",
	"max_tokens",
	"refusal"
]);
function projectClaudeLine(line, sidechainFile) {
	const record = asRecord(line);
	if (record === null) return null;
	const type = asString(record["type"]);
	const projected = {
		at: parseTimestamp(record["timestamp"]),
		cwd: asString(record["cwd"]),
		events: []
	};
	if (record["isSidechain"] === true && !sidechainFile) return projected;
	if (type === "system") {
		if (asString(record["subtype"]) === "turn_duration") projected.events.push({ kind: "turn_end" });
		return projected;
	}
	if (type !== "user" && type !== "assistant") return projected;
	const message = asRecord(record["message"]);
	if (message === null) return projected;
	const content = message["content"];
	const blocks = Array.isArray(content) ? content : [];
	if (type === "user") {
		if (record["isMeta"] === true) return projected;
		if (record["interruptedMessageId"] !== void 0) {
			projected.events.push({ kind: "aborted" });
			return projected;
		}
		let isText = typeof content === "string";
		for (const raw of blocks) {
			const block = asRecord(raw);
			const blockType = block === null ? null : asString(block["type"]);
			if (block !== null && blockType === "tool_result") {
				const id = asString(block["tool_use_id"]);
				if (id !== null) projected.events.push({
					kind: "tool_end",
					id
				});
			} else if (blockType === "text") isText = true;
		}
		if (isText) projected.events.push({ kind: "prompt" });
		return projected;
	}
	if (record["isApiErrorMessage"] === true) {
		projected.events.push({ kind: "error" });
		return projected;
	}
	for (const raw of blocks) {
		const block = asRecord(raw);
		if (block === null) continue;
		const blockType = asString(block["type"]);
		if (blockType === "thinking" || blockType === "redacted_thinking") projected.events.push({ kind: "thinking" });
		else if (blockType === "text") projected.events.push({ kind: "responding" });
		else if (blockType === "tool_use") {
			const id = asString(block["id"]);
			if (id === null) continue;
			const tool = claudeToolInfo(block["name"]);
			projected.events.push({
				kind: "tool_start",
				id,
				category: tool.category,
				longRunning: tool.longRunning,
				wait: tool.wait
			});
		}
	}
	const stop = asString(message["stop_reason"]);
	if (stop !== null && TURN_END_REASONS.has(stop)) projected.events.push({ kind: "turn_end" });
	return projected;
}
// src/server/collectors/live/claudeFeed.js
var MAX_SUBAGENT_METADATA_BYTES = 16384;
async function readSubagentTitle(file, signal, files) {
	const path = `${file.path.slice(0, -6)}.meta.json`;
	try {
		const metadata = await statWithin(file.guard, path);
		if (signal.aborted || !metadata || metadata.size > MAX_SUBAGENT_METADATA_BYTES) return null;
		const opened = await files.open({
			path,
			guard: metadata.guard
		});
		try {
			if (signal.aborted) return null;
			const buffer = Buffer.allocUnsafe(metadata.size + 1);
			const { bytesRead } = await opened.handle.read(buffer, 0, buffer.length, 0);
			if (signal.aborted || bytesRead !== metadata.size) return null;
			return liveTitle(asRecord(parseJsonLine(buffer.toString("utf8", 0, bytesRead)))?.["agentType"]);
		} finally {
			await opened.close();
		}
	} catch {
		return null;
	}
}
function createClaudeTracker(transcript, readTitle) {
	const machine = createSessionMachine();
	const sidechainFile = transcript.kind === "subagent";
	const parentSessionId = transcript.kind === "subagent" ? transcript.parentId : null;
	let cwd = null;
	let subagentTitle = null;
	return {
		...readTitle && { async refreshMetadata() {
			subagentTitle ??= await readTitle();
		} },
		line(text, observedAt) {
			const projected = projectClaudeLine(parseJsonLine(text), sidechainFile);
			if (projected === null) return;
			cwd = fits(projected.cwd, 4096) ?? cwd;
			const at = liveTime(projected.at, observedAt);
			if (at === null && projected.events.length === 0) return;
			machine.apply(projected.events, at ?? observedAt);
		},
		overlong: (observedAt) => machine.overlong(observedAt),
		agent(now, options) {
			const hooked = transcript.kind === "subagent" ? transcript.parentId : transcript.sessionId;
			const seen = machine.evaluate(now, { guessPermission: options?.guessesPermission?.(hooked) ?? true });
			if (seen === null) return null;
			return {
				provider: "claude",
				sessionId: transcript.sessionId,
				parentSessionId,
				cwd,
				startedAt: null,
				...subagentTitle !== null && { subagentTitle },
				...seen
			};
		}
	};
}
function hotDirs(followed) {
	const dirs = [];
	for (const file of followed) {
		const folder = dirname(file.path);
		dirs.push(folder);
		if (classifyTranscript(file.rel)?.kind === "main") dirs.push(join(folder, basename(file.path, ".jsonl"), "subagents"));
	}
	return dirs;
}
function createParentLookup() {
	let cache = /* @__PURE__ */ new Map();
	return async (children, now, signal, files, checkDeadline) => {
		const candidates = /* @__PURE__ */ new Map();
		for (const child of children) {
			const parent = classifyTranscript(`${posix.dirname(posix.dirname(child.rel))}.jsonl`);
			if (parent?.kind !== "main") continue;
			const path = `${dirname(dirname(child.path))}.jsonl`;
			candidates.set(path, {
				scope: child.guard,
				sessionId: parent.sessionId
			});
		}
		const next = /* @__PURE__ */ new Map();
		const parents = [];
		for (const [path, { scope, sessionId }] of candidates) {
			if (signal.aborted) return [];
			try {
				const file = await statWithin(scope, path);
				if (signal.aborted) return [];
				checkDeadline();
				if (file === null) continue;
				const held = cache.get(path);
				const parent = held !== void 0 && held.file.guard.realRoot === file.guard.realRoot && held.file.guard.dev === file.guard.dev && held.file.guard.ino === file.guard.ino && held.file.size === file.size && held.file.mtimeMs === file.mtimeMs ? held.parent : await readParent(path, file, sessionId, now, signal, files);
				next.set(path, {
					file,
					parent
				});
				if (parent !== null) parents.push(parent);
			} catch {} finally {
				checkDeadline();
			}
		}
		if (signal.aborted) return [];
		cache = next;
		return parents;
	};
}
async function readParent(path, file, sessionId, now, signal, files) {
	let lastActivityAt = null;
	let cwd = null;
	await tailFile({
		path,
		...file
	}, null, {
		begin() {},
		overlong() {},
		line(text) {
			const projected = projectClaudeLine(parseJsonLine(text), false);
			if (!projected?.events.length) return;
			const at = liveTime(projected.at, now);
			if (at === null || lastActivityAt !== null && at < lastActivityAt) return;
			lastActivityAt = at;
			cwd = fits(projected.cwd, 4096) ?? cwd;
		}
	}, signal, files);
	return lastActivityAt === null ? null : {
		sessionId,
		cwd,
		lastActivityAt
	};
}
function createClaudeFeed(options) {
	return createTranscriptFeed({
		now: options.now,
		logger: options.logger,
		...options.sleep === void 0 ? {} : { sleep: options.sleep },
		...options.pollMs === void 0 ? {} : { pollMs: options.pollMs },
		source: {
			provider: "claude",
			roots: (signal) => projectRoots(options.configDirs(), signal),
			accept: (rel) => classifyTranscript(rel) !== null,
			hotDirs,
			parentLookup: createParentLookup,
			start: (file, signal, files) => {
				const transcript = classifyTranscript(file.rel);
				if (transcript === null) return Promise.resolve(null);
				const readTitle = transcript.kind === "subagent" ? () => readSubagentTitle(file, signal, files) : void 0;
				return Promise.resolve(createClaudeTracker(transcript, readTitle));
			}
		}
	});
}
// src/server/collectors/live/codexActivity.js
var CALLS = /* @__PURE__ */ new Set([
	"function_call",
	"custom_tool_call",
	"local_shell_call"
]);
var OUTPUTS = /* @__PURE__ */ new Set(["function_call_output", "custom_tool_call_output"]);
function projectCodexLine(line) {
	const record = asRecord(line);
	if (record === null) return null;
	const at = parseTimestamp(record["timestamp"]);
	const projected = {
		at,
		cwd: null,
		events: [],
		meta: null
	};
	const type = asString(record["type"]);
	const payload = asRecord(record["payload"]);
	if (payload === null) return projected;
	const payloadType = asString(payload["type"]);
	if (type === "session_meta") {
		const id = asString(payload["id"]);
		if (id === null) return projected;
		const forkedFrom = asString(payload["forked_from_id"]);
		const rawSource = payload["source"];
		const source = classifySource(rawSource, id);
		const parent = forkedFrom ?? (source.kind === "spawned" ? source.parentId : null);
		const spawn = asRecord(asRecord(asRecord(rawSource)?.["subagent"])?.["thread_spawn"]);
		const subagentTitle = source.kind === "spawned" ? liveTitle(payload["agent_nickname"]) ?? liveTitle(spawn?.["agent_nickname"]) ?? liveTitle(payload["agent_role"]) ?? liveTitle(spawn?.["agent_role"]) : null;
		projected.meta = {
			id,
			startedAt: parseTimestamp(payload["timestamp"]) ?? at,
			cwd: asString(payload["cwd"]),
			parentId: parent !== null && parent !== id ? parent : null,
			...subagentTitle !== null && { subagentTitle }
		};
		projected.cwd = projected.meta.cwd;
		return projected;
	}
	if (type === "event_msg") {
		if (payloadType === "task_started" || payloadType === "turn_started") projected.events.push({ kind: "prompt" });
		else if (payloadType === "task_complete" || payloadType === "turn_complete") projected.events.push({ kind: "turn_end" });
		else if (payloadType === "turn_aborted") projected.events.push({ kind: "aborted" });
		else if (payloadType === "error") projected.events.push({ kind: "error" });
		return projected;
	}
	if (type === "response_item" && payloadType !== null) {
		if (payloadType === "reasoning") projected.events.push({ kind: "thinking" });
		else if (payloadType === "message") {
			const role = asString(payload["role"]);
			if (role === "assistant") projected.events.push({ kind: "responding" });
			else if (role === "user") projected.events.push({ kind: "prompt" });
		} else if (CALLS.has(payloadType)) {
			const id = asString(payload["call_id"]);
			if (id !== null) {
				const tool = codexToolInfo(payloadType === "local_shell_call" ? payloadType : payload["name"]);
				projected.events.push({
					kind: "tool_start",
					id,
					category: tool.category,
					longRunning: tool.longRunning,
					wait: tool.wait
				});
			}
		} else if (OUTPUTS.has(payloadType)) {
			const id = asString(payload["call_id"]);
			if (id !== null) projected.events.push({
				kind: "tool_end",
				id
			});
		}
	}
	return projected;
}
// src/server/collectors/live/codexFeed.js
async function readMeta(file, signal, files) {
	const opened = await files.open(file);
	const handle = opened.handle;
	try {
		const { stream, release } = streamOf(handle, {
			start: 0,
			end: CODEX_HEAD_BYTES - 1
		}, signal);
		try {
			const reader = new LineReader(stream, { maxLineBytes: CODEX_HEAD_BYTES });
			for await (const text of reader.lines()) return boundedMeta(projectCodexLine(parseJsonLine(text))?.meta ?? null);
			return null;
		} finally {
			release();
			stream.destroy();
		}
	} finally {
		await opened.close();
	}
}
function boundedMeta(meta) {
	const id = meta === null ? null : fits(meta.id, 256);
	if (meta === null || id === null) return null;
	return {
		...meta,
		id,
		cwd: fits(meta.cwd, MAX_LIVE_PATH_CHARS),
		parentId: fits(meta.parentId, 256)
	};
}
function createCodexTracker(sessionId, meta) {
	const machine = createSessionMachine();
	return {
		line(text, observedAt) {
			const projected = projectCodexLine(parseJsonLine(text));
			if (projected === null) return;
			const at = liveTime(projected.at, observedAt);
			if (at === null && projected.events.length === 0) return;
			machine.apply(projected.events, at ?? observedAt);
		},
		overlong: (observedAt) => machine.overlong(observedAt),
		agent(now) {
			const seen = machine.evaluate(now);
			if (seen === null) return null;
			return {
				provider: "codex",
				sessionId,
				parentSessionId: meta?.parentId ?? null,
				cwd: meta?.cwd ?? null,
				startedAt: liveTime(meta?.startedAt, now),
				...meta?.subagentTitle !== void 0 && { subagentTitle: meta.subagentTitle },
				...seen
			};
		}
	};
}
var pad = (value) => String(value).padStart(2, "0");
function dateDirs(root, now) {
	const dirs = [];
	for (const back of [0, 1]) {
		const at = /* @__PURE__ */ new Date(now - back * 864e5);
		dirs.push(join(root, String(at.getUTCFullYear()), pad(at.getUTCMonth() + 1), pad(at.getUTCDate())), join(root, String(at.getFullYear()), pad(at.getMonth() + 1), pad(at.getDate())));
	}
	return dirs;
}
function createCodexFeed(options) {
	return createTranscriptFeed({
		now: options.now,
		logger: options.logger,
		...options.sleep === void 0 ? {} : { sleep: options.sleep },
		...options.pollMs === void 0 ? {} : { pollMs: options.pollMs },
		source: {
			provider: "codex",
			roots: () => [...new Set(options.homes())].map((home) => join(home, "sessions")),
			accept: (rel) => rel.endsWith(".jsonl"),
			hotDirs: (followed, now, roots) => [...followed.map((file) => dirname(file.path)), ...roots.flatMap((root) => dateDirs(root, now))],
			async start(file, signal, files) {
				const meta = await readMeta(file, signal, files);
				const sessionId = meta?.id ?? threadIdFromName(file.path);
				return sessionId === null ? null : createCodexTracker(sessionId, meta);
			}
		}
	});
}
// src/server/db/queries/accounts.js
var LIMIT_ID$1 = /^[A-Za-z0-9_.:-]{1,64}$/;
var DATE = /^\d{4}-\d{2}-\d{2}$/;
var CONTROL_CHARACTERS = /[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g;
function cleanThreadName(raw) {
	if (typeof raw !== "string") return null;
	const cleaned = raw.replace(CONTROL_CHARACTERS, " ").replace(/\s+/g, " ").trim();
	if (cleaned === "") return null;
	const points = [...cleaned];
	return points.length > 160 ? points.slice(0, 160).join("").trimEnd() : cleaned;
}
function applyCodexThreadNames(db, threads) {
	const result = {
		named: 0,
		unchanged: 0,
		skipped: 0
	};
	inTransaction(db, () => {
		const find = db.prepare("SELECT id, recorded_name, name_source FROM session WHERE provider = 'codex' AND provider_session_id = ?");
		const set = db.prepare("UPDATE session SET recorded_name = ?, name_source = 'provider_title' WHERE id = ?");
		for (const thread of threads) {
			const name = cleanThreadName(thread.name);
			if (name === null || typeof thread.threadId !== "string" || thread.threadId === "") {
				result.skipped += 1;
				continue;
			}
			const session = find.get(thread.threadId);
			if (session === void 0) result.skipped += 1;
			else if (session.recorded_name === name && session.name_source === "provider_title") result.unchanged += 1;
			else {
				set.run(name, session.id);
				result.named += 1;
			}
		}
	});
	return result;
}
function replaceRateLimits(db, account, limits, fetchedAt) {
	return inTransaction(db, () => writeRateLimits(db, account, limits, fetchedAt));
}
function writeRateLimits(db, account, limits, fetchedAt, quota = null) {
	for (const limit of limits) {
		if (!LIMIT_ID$1.test(limit.limitId)) throw new RangeError("limitId is not a plain identifier");
		if (!Number.isFinite(limit.usedPercent) || limit.usedPercent < 0) throw new RangeError("usedPercent must be a finite number of at least 0");
		if (limit.windowMinutes !== null && !Number.isSafeInteger(limit.windowMinutes)) throw new RangeError("windowMinutes must be a whole number or null");
		if (limit.resetsAt !== null && !Number.isSafeInteger(limit.resetsAt)) throw new RangeError("resetsAt must be epoch milliseconds or null");
	}
	const keep = limits.map((limit) => limit.limitId);
	const existing = db.prepare("SELECT limit_id FROM account_snapshot WHERE account = ? AND kind = 'rate_limit'").all(account);
	const remove = db.prepare("DELETE FROM account_snapshot WHERE account = ? AND kind = 'rate_limit' AND limit_id = ?");
	for (const row of existing) if (!keep.includes(row.limit_id)) remove.run(account, row.limit_id);
	const upsert = db.prepare(`INSERT INTO account_snapshot (account, kind, limit_id, unit, value, window_minutes, resets_at, fetched_at, codex_quota)
     VALUES (?, 'rate_limit', ?, 'percent', ?, ?, ?, ?, ?)
     ON CONFLICT (account, kind, limit_id) DO UPDATE SET unit = excluded.unit, value = excluded.value,
       window_minutes = excluded.window_minutes, resets_at = excluded.resets_at,
       fetched_at = excluded.fetched_at, codex_quota = excluded.codex_quota`);
	for (const limit of limits) upsert.run(account, limit.limitId, limit.usedPercent, limit.windowMinutes, limit.resetsAt, fetchedAt, quota === "codex" ? 1 : 0);
	return limits.length;
}
function setLifetimeTokens(db, account, tokens, fetchedAt) {
	if (tokens === null) {
		db.prepare("DELETE FROM account_snapshot WHERE account = ? AND kind = 'lifetime_tokens'").run(account);
		return;
	}
	if (!Number.isSafeInteger(tokens) || tokens < 0) throw new RangeError("lifetime tokens must be a whole number of at least 0");
	db.prepare(`INSERT INTO account_snapshot (account, kind, limit_id, unit, value, window_minutes, resets_at, fetched_at)
     VALUES (?, 'lifetime_tokens', '', 'tokens', ?, NULL, NULL, ?)
     ON CONFLICT (account, kind, limit_id) DO UPDATE SET value = excluded.value, fetched_at = excluded.fetched_at`).run(account, tokens, fetchedAt);
}
function readAccountSnapshot(db, account) {
	const rows = db.prepare(`SELECT kind, limit_id, value, window_minutes, resets_at, fetched_at FROM account_snapshot
        WHERE account = ? ORDER BY window_minutes IS NULL, window_minutes, limit_id`).all(account);
	let lifetimeTokens = null;
	const rateLimits = [];
	let fetchedAt = null;
	for (const row of rows) {
		fetchedAt = fetchedAt === null ? row.fetched_at : Math.max(fetchedAt, row.fetched_at);
		if (row.kind === "lifetime_tokens") {
			if (row.value !== null) lifetimeTokens = {
				value: row.value,
				fetchedAt: row.fetched_at
			};
		} else if (row.value !== null) rateLimits.push({
			limitId: row.limit_id,
			usedPercent: row.value,
			windowMinutes: row.window_minutes,
			resetsAt: row.resets_at,
			fetchedAt: row.fetched_at
		});
	}
	return {
		lifetimeTokens,
		rateLimits,
		fetchedAt
	};
}
function writeDailyTokens(db, account, buckets, fetchedAt) {
	if (buckets === null) {
		db.prepare("DELETE FROM account_daily_tokens WHERE account = ?").run(account);
		return 0;
	}
	for (const bucket of buckets) {
		if (!DATE.test(bucket.date) || Number.isNaN(Date.parse(`${bucket.date}T00:00:00Z`))) throw new RangeError("a bucket date must be YYYY-MM-DD");
		if (!Number.isSafeInteger(bucket.tokens) || bucket.tokens < 0) throw new RangeError("a bucket must hold a whole number of tokens of at least 0");
	}
	const upsert = db.prepare(`INSERT INTO account_daily_tokens (account, date, tokens, fetched_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (account, date) DO UPDATE SET tokens = excluded.tokens, fetched_at = excluded.fetched_at`);
	for (const bucket of buckets) upsert.run(account, bucket.date, bucket.tokens, fetchedAt);
	return buckets.length;
}
function readDailyTokens(db, account, start, end) {
	return db.prepare("SELECT date, tokens, fetched_at FROM account_daily_tokens WHERE account = ? AND date >= ? AND date <= ? ORDER BY date").all(account, start, end).map((row) => ({
		date: row.date,
		tokens: row.tokens,
		fetchedAt: row.fetched_at
	}));
}
function readDailyTokenSpan(db, account) {
	const row = db.prepare(`SELECT MIN(date) AS first, MAX(date) AS last, COUNT(*) AS days, MAX(fetched_at) AS fetched_at
         FROM account_daily_tokens WHERE account = ?`).get(account);
	if (row.first === null || row.last === null || row.fetched_at === null) return null;
	return {
		first: row.first,
		last: row.last,
		days: row.days,
		fetchedAt: row.fetched_at
	};
}
function recordChatgptRead(db, component, result, at) {
	db.prepare(`INSERT INTO chatgpt_report_read (component, result, attempted_at, last_succeeded_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (component) DO UPDATE SET result = excluded.result, attempted_at = excluded.attempted_at,
       last_succeeded_at = COALESCE(excluded.last_succeeded_at, chatgpt_report_read.last_succeeded_at)`).run(component, result, at, result === "succeeded" ? at : null);
}
function recordFailedChatgptRead(db, at, component) {
	if (component !== void 0) {
		recordChatgptRead(db, component, "failed", at);
		return;
	}
	inTransaction(db, () => {
		recordChatgptRead(db, "tokens", "failed", at);
		recordChatgptRead(db, "limits", "failed", at);
	});
}
function readChatgptReportOutcome(db, component) {
	return db.prepare("SELECT result, attempted_at AS at, last_succeeded_at AS lastSucceededAt FROM chatgpt_report_read WHERE component = ?").get(component) ?? null;
}
function saveChatgptTokens(db, report, at) {
	inTransaction(db, () => {
		setLifetimeTokens(db, "chatgpt", report.lifetimeTokens, at);
		writeDailyTokens(db, "chatgpt", report.buckets, at);
		recordChatgptRead(db, "tokens", "succeeded", at);
	});
}
function saveChatgptRateLimits(db, limits, at, quota = null) {
	inTransaction(db, () => {
		writeRateLimits(db, "chatgpt", limits, at, quota);
		recordChatgptRead(db, "limits", "succeeded", at);
	});
}
function readCodexQuotaLimit(db, windowMinutes) {
	return db.prepare(`SELECT limit_id AS limitId, value AS usedPercent, window_minutes AS windowMinutes,
              resets_at AS resetsAt, fetched_at AS fetchedAt
         FROM account_snapshot
        WHERE account = 'chatgpt' AND kind = 'rate_limit' AND codex_quota = 1
          AND window_minutes = ? AND value IS NOT NULL
        ORDER BY limit_id LIMIT 1`).get(windowMinutes) ?? null;
}
function localTokensBetween(db, provider, from, to) {
	return db.prepare(`SELECT COALESCE(SUM(provider_total), 0) AS total FROM usage_event
        WHERE provider = ? AND occurred_at >= ? AND occurred_at < ?`).get(provider, from, to).total;
}
var GITHUB_APP_DISCONNECTED = "github_app_disconnected";
var CHATGPT_DISCONNECTED = "chatgpt_disconnected";
var CONNECTED_AT = "chatgpt_connected_at";
var CONNECTION_EPOCH = "chatgpt_connection_epoch";
function readChatgptConnection(db) {
	const connectedAt = Number(getMeta(db, CONNECTED_AT));
	const epoch = Number(getMeta(db, CONNECTION_EPOCH));
	return {
		disconnected: getMeta(db, CHATGPT_DISCONNECTED) === "1",
		connectedAt: Number.isSafeInteger(connectedAt) && connectedAt > 0 ? connectedAt : null,
		epoch: Number.isSafeInteger(epoch) && epoch > 0 ? epoch : 0
	};
}
function markChatgptConnected(db, at) {
	inTransaction(db, () => {
		setMeta(db, CHATGPT_DISCONNECTED, "0");
		setMeta(db, CONNECTED_AT, String(at));
	});
}
function markChatgptDisconnected(db) {
	inTransaction(db, () => {
		setMeta(db, CHATGPT_DISCONNECTED, "1");
		setMeta(db, CONNECTED_AT, "0");
		setMeta(db, CONNECTION_EPOCH, String(readChatgptConnection(db).epoch + 1));
	});
}
var CLAUDE_PLAN_OUTCOME = "claude_plan_outcome:";
var ClaudePlanOutcomeSchema = z.object({
	state: ClaudePlanLimitsState.exclude(["unchecked"]),
	checkedAt: z.int().nonnegative(),
	retryAt: z.int().nonnegative().nullable(),
	snapshot: z.object({
		fetchedAt: z.int().nonnegative(),
		rateLimits: z.array(z.object({
			limitId: z.string().regex(LIMIT_ID$1),
			usedPercent: z.number().min(0).max(100),
			windowMinutes: z.int().positive().nullable(),
			resetsAt: z.int().nonnegative().nullable()
		})).min(1)
	}).nullable()
});
function readClaudePlanOutcome(db, profile) {
	const value = getMeta(db, CLAUDE_PLAN_OUTCOME + profile);
	if (value === null) return null;
	try {
		const parsed = ClaudePlanOutcomeSchema.safeParse(JSON.parse(value));
		return parsed.success ? parsed.data : null;
	} catch {
		return null;
	}
}
function retainLegacyClaudeSnapshot(db, limits, capturedAt) {
	if (limits.length === 0) return;
	const saved = readAccountSnapshot(db, "claude");
	if (saved.fetchedAt === null || saved.fetchedAt < capturedAt) replaceRateLimits(db, "claude", limits, capturedAt);
}
// src/server/collectors/chatgpt/parse.js
var isRecord$2 = /* @__PURE__ */ __name((value) => typeof value === "object" && value !== null && !Array.isArray(value), "isRecord");
function parseAccount(result) {
	if (!isRecord$2(result)) return null;
	const account = result["account"];
	if (account === null || account === void 0) return "signed_out";
	if (!isRecord$2(account)) return null;
	return account["type"] === "chatgpt" ? "chatgpt" : "unsupported";
}
var wholeTokens = (value) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
function bucketDate(value) {
	if (typeof value === "string") {
		const day = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
		return day !== void 0 && !Number.isNaN(Date.parse(`${day}T00:00:00Z`)) ? day : null;
	}
	if (typeof value === "number" && Number.isFinite(value) && value > 0) {
		const at = new Date(value < 1e11 ? value * 1e3 : value);
		return Number.isNaN(at.getTime()) ? null : at.toISOString().slice(0, 10);
	}
	return null;
}
function parseUsage(result) {
	if (!isRecord$2(result)) return null;
	let unreadable = 0;
	const summary = result["summary"];
	let lifetimeTokens = null;
	if (isRecord$2(summary) && summary["lifetimeTokens"] !== null && summary["lifetimeTokens"] !== void 0) {
		lifetimeTokens = wholeTokens(summary["lifetimeTokens"]);
		if (lifetimeTokens === null) unreadable += 1;
	}
	const raw = result["dailyUsageBuckets"];
	if (raw === null || raw === void 0) return {
		lifetimeTokens,
		buckets: null,
		unreadable
	};
	if (!Array.isArray(raw)) return null;
	const byDate = /* @__PURE__ */ new Map();
	for (const item of raw) {
		const date = isRecord$2(item) ? bucketDate(item["startDate"]) : null;
		const tokens = isRecord$2(item) ? wholeTokens(item["tokens"]) : null;
		if (date === null || tokens === null) unreadable += 1;
		else byDate.set(date, tokens);
	}
	if (raw.length > 0 && byDate.size === 0) return null;
	const buckets = [...byDate].map(([date, tokens]) => ({
		date,
		tokens
	}));
	return {
		lifetimeTokens,
		buckets,
		unreadable
	};
}
var LIMIT_ID = /^[A-Za-z0-9_.:-]{1,64}$/;
function resetTime(value) {
	if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return null;
	return Math.round(value < 1e11 ? value * 1e3 : value);
}
function parseRateLimits(result) {
	if (!isRecord$2(result)) return null;
	const byId = result["rateLimitsByLimitId"];
	if (byId != null && !isRecord$2(byId)) return null;
	const snapshot = byId == null ? result["rateLimits"] : byId["codex"];
	if (snapshot === null || snapshot === void 0) return {
		limits: [],
		quota: null,
		unreadable: 0
	};
	if (!isRecord$2(snapshot)) return null;
	const meterId = snapshot["limitId"];
	if (meterId != null && meterId !== "codex") return {
		limits: [],
		quota: null,
		unreadable: 0
	};
	const quota = byId != null || meterId === "codex" ? "codex" : null;
	const limits = [];
	let unreadable = 0;
	let weeklyUnreadable = false;
	for (const [limitId, window] of Object.entries(snapshot)) {
		if (window === null) continue;
		const record = isRecord$2(window) ? window : null;
		if (limitId !== "primary" && limitId !== "secondary" && (record === null || !("usedPercent" in record))) continue;
		const used = record?.["usedPercent"];
		const minutes = record?.["windowDurationMins"];
		const windowMinutes = typeof minutes === "number" && Number.isSafeInteger(minutes) && minutes > 0 ? minutes : null;
		if (typeof used !== "number" || !Number.isFinite(used) || used < 0 || !LIMIT_ID.test(limitId) || quota === "codex" && minutes != null && windowMinutes === null) {
			unreadable += 1;
			weeklyUnreadable ||= windowMinutes === null || windowMinutes === 10080;
			continue;
		}
		limits.push({
			limitId,
			usedPercent: used,
			windowMinutes,
			resetsAt: resetTime(record?.["resetsAt"])
		});
	}
	if (limits.length === 0 && unreadable > 0) return null;
	if (quota === "codex" && weeklyUnreadable && !limits.some((limit) => limit.windowMinutes === 10080)) return null;
	return {
		limits,
		quota,
		unreadable
	};
}
function parseDeviceLoginOffer(result) {
	if (!isRecord$2(result) || result["type"] !== "chatgptDeviceCode") return null;
	const { loginId, userCode, verificationUrl } = result;
	if (typeof loginId !== "string" || loginId.trim() === "" || loginId.length > 200) return null;
	const checked = ChatgptDeviceOffer.safeParse({
		userCode,
		verificationUri: verificationUrl
	});
	return checked.success ? {
		loginId,
		...checked.data
	} : null;
}
function parseLoginOffer(result) {
	if (!isRecord$2(result)) return null;
	const { loginId, authUrl } = result;
	if (typeof loginId !== "string" || loginId === "" || loginId.length > 200) return null;
	if (typeof authUrl !== "string") return null;
	try {
		const url = new URL(authUrl);
		if (url.protocol !== "https:" || url.hostname === "") return null;
	} catch {
		return null;
	}
	return {
		loginId,
		authUrl
	};
}
function parseThreadPage(result) {
	if (!isRecord$2(result)) return null;
	const data = result["data"];
	if (!Array.isArray(data)) return null;
	const threads = [];
	for (const thread of data) {
		if (!isRecord$2(thread)) continue;
		const id = thread["id"];
		const name = thread["name"];
		if (typeof id === "string" && id !== "" && typeof name === "string" && name !== "") threads.push({
			threadId: id,
			name
		});
	}
	const cursor = result["nextCursor"];
	return {
		threads,
		nextCursor: typeof cursor === "string" && cursor !== "" ? cursor : null
	};
}
async function readThreadNames(session, stop = () => false) {
	const threads = [];
	let complete = true;
	for (const archived of [false, true]) {
		let cursor = null;
		const seen = /* @__PURE__ */ new Set();
		let answered = true;
		for (let page = 0;; page++) {
			if (page >= 50) {
				complete = false;
				break;
			}
			const reply = await session.call("thread/list", {
				...cursor === null ? {} : { cursor },
				limit: 100,
				sourceKinds: [],
				archived
			});
			if (stop()) return null;
			const parsed = reply.kind === "result" ? parseThreadPage(reply.result) : null;
			if (parsed === null) {
				complete = false;
				answered = false;
				break;
			}
			threads.push(...parsed.threads);
			if (parsed.nextCursor === null || seen.has(parsed.nextCursor)) break;
			seen.add(parsed.nextCursor);
			cursor = parsed.nextCursor;
		}
		if (!answered) break;
	}
	return {
		threads,
		complete
	};
}
function applyThreadNames(db, names) {
	return applyCodexThreadNames(db, names.threads);
}
// src/server/collectors/chatgpt/observed.js
var STATE_KEY = "chatgpt_observed";
var AT_KEY = "chatgpt_observed_at";
var STATES = [
	"ok",
	"signed_out",
	"unsupported",
	"no_codex",
	"reconnect",
	"failed"
];
function recordObserved(db, state, at) {
	setMeta(db, STATE_KEY, state);
	setMeta(db, AT_KEY, String(at));
}
function readObserved(db) {
	const state = STATES.find((known) => known === getMeta(db, STATE_KEY));
	if (state === void 0) return null;
	const at = Number(getMeta(db, AT_KEY));
	return {
		state,
		at: Number.isSafeInteger(at) && at > 0 ? at : 0
	};
}
// src/server/collectors/chatgpt/rpc.js
var CALL_TIMEOUT_MS = 1e4;
var MAX_SKIPPED_LINES = 500;
var METHOD_NOT_FOUND = -32601;
var AUTH_SOUNDING = /unauthori[sz]ed|\b401\b|not (?:logged|signed) in|log ?in again|sign ?in again|(?:access|refresh|auth)[ _-]?token|re-?authenticat/i;
function parseLine(line) {
	try {
		const parsed = JSON.parse(line);
		return isRecord$2(parsed) ? parsed : null;
	} catch {
		return null;
	}
}
function createSession(child, callTimeoutMs = CALL_TIMEOUT_MS) {
	let nextId = 1;
	let closed = false;
	const decline = (id) => {
		if (!closed) child.send(JSON.stringify({
			id,
			error: {
				code: METHOD_NOT_FOUND,
				message: "Method not found"
			}
		}));
	};
	return {
		async call(method, params) {
			const id = nextId++;
			child.send(JSON.stringify({
				id,
				method,
				params
			}));
			const deadline = performance.now() + callTimeoutMs;
			for (let skipped = 0; skipped <= MAX_SKIPPED_LINES; skipped++) {
				const left = Math.ceil(deadline - performance.now());
				if (left <= 0) return { kind: "timeout" };
				const next = await child.nextLine(left);
				if (next.kind !== "line") return next;
				const message = parseLine(next.line);
				if (message === null) continue;
				if (typeof message["method"] === "string") {
					if (message["id"] !== void 0 && message["id"] !== null) decline(message["id"]);
					continue;
				}
				if (message["id"] !== id) continue;
				const error = message["error"];
				if (error !== void 0 && error !== null) {
					const code = isRecord$2(error) && typeof error["code"] === "number" ? error["code"] : null;
					const text = isRecord$2(error) && typeof error["message"] === "string" ? error["message"] : "";
					return {
						kind: "error",
						code,
						auth: AUTH_SOUNDING.test(text)
					};
				}
				return {
					kind: "result",
					result: message["result"]
				};
			}
			return { kind: "timeout" };
		},
		async waitForNotification(method, accept, timeoutMs) {
			const deadline = performance.now() + timeoutMs;
			for (;;) {
				const left = Math.ceil(deadline - performance.now());
				if (left <= 0) return { kind: "timeout" };
				const next = await child.nextLine(left);
				if (next.kind !== "line") return next;
				const message = parseLine(next.line);
				if (message === null || typeof message["method"] !== "string") continue;
				if (message["id"] !== void 0 && message["id"] !== null) {
					decline(message["id"]);
					continue;
				}
				const params = message["params"];
				if (message["method"] === method && isRecord$2(params) && accept(params)) return {
					kind: "notification",
					params
				};
			}
		},
		close() {
			if (closed) return;
			closed = true;
			child.kill();
		}
	};
}
function failureOf(reply) {
	switch (reply.kind) {
		case "result": return null;
		case "error": return reply.auth ? "auth" : "error";
		case "timeout": return "timeout";
		case "closed": return "closed";
	}
}
async function openSession$1(launch, options = {}) {
	let child;
	try {
		child = await launch();
	} catch (error) {
		const code = error?.code;
		return {
			kind: "failed",
			why: "error",
			...typeof code === "string" ? { code } : {}
		};
	}
	if (child === null) return { kind: "absent" };
	const proceed = options.proceed ?? (() => true);
	if (!proceed()) {
		child.kill();
		return {
			kind: "failed",
			why: "closed"
		};
	}
	const session = createSession(child, options.callTimeoutMs);
	const failure = failureOf(await session.call("initialize", { clientInfo: {
		name: "agent-productivity",
		title: "Agent Productivity HQ",
		version: options.clientVersion ?? "0.0.0"
	} }));
	if (failure !== null) {
		session.close();
		return {
			kind: "failed",
			why: failure
		};
	}
	if (!proceed()) {
		session.close();
		return {
			kind: "failed",
			why: "closed"
		};
	}
	child.send(JSON.stringify({
		method: "initialized",
		params: {}
	}));
	return {
		kind: "ready",
		session
	};
}
__name(openSession$1, "openSession");
// src/server/collectors/chatgpt/collector.js
var CHATGPT_MESSAGE = {
	disconnected: "ChatGPT is disconnected here, so its account usage isn’t read.",
	noCodex: "Codex isn’t installed here, so there is no ChatGPT account usage to read.",
	signedOut: "Codex isn’t signed in to ChatGPT, so there is no account usage to read.",
	unsupported: "This Codex sign-in doesn’t report ChatGPT account usage (API-key and Bedrock sign-ins don’t).",
	timeout: "Codex didn’t answer within 10 seconds. The last report is kept.",
	closed: "Codex stopped before it answered. The last report is kept.",
	error: "Codex couldn’t read the ChatGPT account usage. The last report is kept.",
	auth: "Codex needs you to sign in to ChatGPT again. The last report is kept.",
	usageMissed: "Couldn’t read the account’s token usage this time; the last totals are kept.",
	limitsMissed: "Couldn’t read the account’s usage limits this time; the last percentages are kept.",
	namesMissed: "Couldn’t read every Codex session name this time."
};
var FAILED = {
	timeout: {
		code: "appserver_timeout",
		message: CHATGPT_MESSAGE.timeout
	},
	closed: {
		code: "appserver_closed",
		message: CHATGPT_MESSAGE.closed
	},
	error: {
		code: "appserver_error",
		message: CHATGPT_MESSAGE.error
	},
	auth: {
		code: "reconnect_needed",
		message: CHATGPT_MESSAGE.auth
	}
};
function createChatgptAdapter(options) {
	return {
		id: "chatgpt_account",
		refresh: (context) => refreshChatgpt(context, options)
	};
}
async function checkCodexQuota(options, now) {
	const connected = options.connected ?? (() => true);
	const opened = await openSession$1(options.launch, {
		...options.clientVersion === void 0 ? {} : { clientVersion: options.clientVersion },
		...options.callTimeoutMs === void 0 ? {} : { callTimeoutMs: options.callTimeoutMs },
		proceed: connected
	});
	if (opened.kind !== "ready") return null;
	const { session } = opened;
	try {
		if (!connected()) return null;
		const account = await session.call("account/read", { refreshToken: false });
		if (!connected()) return null;
		if (account.kind !== "result" || parseAccount(account.result) !== "chatgpt") return null;
		const reply = await session.call("account/rateLimits/read", {});
		if (!connected()) return null;
		if (reply.kind !== "result") return null;
		const report = parseRateLimits(reply.result);
		if (report?.quota !== "codex") return null;
		const weekly = report.limits.find((limit) => limit.windowMinutes === 10080);
		if (!weekly) return null;
		const at = now();
		return {
			account: "chatgpt",
			unit: "percent",
			scopeLabel: "ChatGPT subscription plan limits",
			refreshedAt: new Date(at).toISOString(),
			stale: weekly.resetsAt !== null && weekly.resetsAt <= at,
			rateLimits: [{
				limitId: weekly.limitId,
				label: "Weekly",
				usedPercent: weekly.usedPercent,
				windowMinutes: weekly.windowMinutes,
				resetsAt: weekly.resetsAt === null ? null : new Date(weekly.resetsAt).toISOString()
			}]
		};
	} finally {
		session.close();
	}
}
function failedReport$1(db, at, why) {
	recordObserved(db, why === "auth" ? "reconnect" : "failed", at);
	const { code, message } = FAILED[why];
	return {
		result: "failed",
		errorCode: code,
		errorDetail: message,
		message
	};
}
__name(failedReport$1, "failedReport");
function failedAccountRead(db, at, why) {
	recordFailedChatgptRead(db, at);
	return failedReport$1(db, at, why);
}
async function refreshChatgpt(context, options) {
	const { db, now, logger } = context;
	const connection = readChatgptConnection(db);
	if (connection.disconnected) return {
		result: "skipped",
		message: CHATGPT_MESSAGE.disconnected
	};
	const ended = () => {
		const current = readChatgptConnection(db);
		return current.disconnected || current.epoch !== connection.epoch;
	};
	const opened = await openSession$1(options.launch, {
		...options.clientVersion === void 0 ? {} : { clientVersion: options.clientVersion },
		...options.callTimeoutMs === void 0 ? {} : { callTimeoutMs: options.callTimeoutMs },
		proceed: () => !ended()
	});
	if (opened.kind !== "ready" && ended()) return {
		result: "skipped",
		message: CHATGPT_MESSAGE.disconnected
	};
	if (opened.kind === "absent") {
		recordObserved(db, "no_codex", now());
		return {
			result: "skipped",
			message: CHATGPT_MESSAGE.noCodex
		};
	}
	if (opened.kind === "failed") {
		logger.warn("the Codex app-server did not start", {
			source: "chatgpt_account",
			code: "appserver_start_failed",
			reason: opened.why,
			...opened.code === void 0 ? {} : { errno: opened.code }
		});
		return failedAccountRead(db, now(), opened.why);
	}
	try {
		return await readAccount(context, opened.session, connection.epoch);
	} finally {
		opened.session.close();
	}
}
async function readAccount(context, session, epoch) {
	const { db, now, logger } = context;
	const disconnected = () => {
		const current = readChatgptConnection(db);
		return current.disconnected || current.epoch !== epoch;
	};
	const stopped = {
		result: "skipped",
		message: CHATGPT_MESSAGE.disconnected
	};
	if (disconnected()) return stopped;
	const account = await session.call("account/read", { refreshToken: false });
	if (disconnected()) return stopped;
	if (account.kind !== "result") return failedAccountRead(db, now(), failureOf(account) ?? "error");
	const kind = parseAccount(account.result);
	if (kind === null) return failedAccountRead(db, now(), "error");
	if (kind !== "chatgpt") {
		recordObserved(db, kind === "signed_out" ? "signed_out" : "unsupported", now());
		if (await nameThreads(db, session, logger, disconnected) === null) return stopped;
		return {
			result: "skipped",
			message: kind === "signed_out" ? CHATGPT_MESSAGE.signedOut : CHATGPT_MESSAGE.unsupported
		};
	}
	const problems = [];
	let unreadable = 0;
	let responsive = true;
	const failures = [];
	const usage = await session.call("account/usage/read", {});
	if (disconnected()) return stopped;
	const usageReport = usage.kind === "result" ? parseUsage(usage.result) : null;
	if (usageReport !== null) {
		saveChatgptTokens(db, usageReport, now());
		unreadable += usageReport.unreadable;
	} else {
		recordFailedChatgptRead(db, now(), "tokens");
		failures.push(failureOf(usage) ?? "error");
		problems.push(CHATGPT_MESSAGE.usageMissed);
		if (usage.kind === "timeout" || usage.kind === "closed") responsive = false;
	}
	const limits = await session.call("account/rateLimits/read", {});
	if (disconnected()) return stopped;
	const limitsReport = limits.kind === "result" ? parseRateLimits(limits.result) : null;
	if (limitsReport !== null) {
		saveChatgptRateLimits(db, limitsReport.limits, now(), limitsReport.quota);
		unreadable += limitsReport.unreadable;
	} else {
		recordFailedChatgptRead(db, now(), "limits");
		failures.push(failureOf(limits) ?? "error");
		problems.push(CHATGPT_MESSAGE.limitsMissed);
		if (limits.kind === "timeout" || limits.kind === "closed") responsive = false;
	}
	if (failures.length === 2) return failedReport$1(db, now(), failures.includes("auth") ? "auth" : failures[0] ?? "error");
	recordObserved(db, "ok", now());
	if (disconnected()) return stopped;
	if (responsive) {
		const complete = await nameThreads(db, session, logger, disconnected);
		if (complete === null) return stopped;
		if (!complete) problems.push(CHATGPT_MESSAGE.namesMissed);
	}
	const tally = unreadable > 0 ? { unreadable } : {};
	return problems.length === 0 ? {
		result: "succeeded",
		...tally
	} : {
		result: "partial",
		message: problems.join(" "),
		...tally
	};
}
async function nameThreads(db, session, logger, ended) {
	const names = await readThreadNames(session, ended);
	if (names === null || ended()) return null;
	const result = applyThreadNames(db, names);
	logger.debug("codex thread names applied", {
		source: "chatgpt_account",
		named: result.named,
		unchanged: result.unchanged,
		skipped: result.skipped,
		complete: names.complete
	});
	return names.complete;
}
// src/shared/domain/coverage.js
var retentionHorizon = (today) => addDays(today, -366);
function coveredFrom(oldestDate, today) {
	const horizon = retentionHorizon(today);
	return oldestDate > horizon ? oldestDate : horizon;
}
function providerCoverage(bucket, source, today) {
	if (bucket.start > today) return "future";
	if (!source || !source.found || !source.oldestDate) return "none";
	const oldest = coveredFrom(source.oldestDate, today);
	if (bucket.end < oldest) return "unavailable";
	if (bucket.start < oldest) return "partial";
	if (source.staleAfter && bucket.end > source.staleAfter) return "stale";
	return "ok";
}
function railCoverage(coverages) {
	if (coverages.length === 0) return "none";
	if (coverages.every((c) => c === "future")) return "future";
	if (coverages.every((c) => c === "unavailable" || c === "none")) return "unavailable";
	if (coverages.some((c) => c !== "ok")) return "partial";
	return "ok";
}
function deliveryCoverage(bucket, input, today) {
	if (bucket.start > today) return "future";
	if (input.activeRepos === 0) return "none";
	if (input.backfillIncomplete) return "syncing";
	return "ok";
}
function tokenValue(coverage, total) {
	return coverage === "unavailable" || coverage === "none" || coverage === "future" ? null : total;
}
function prValue(coverage, count) {
	return coverage === "none" || coverage === "future" ? null : count;
}
function unavailableText(oldestDates) {
	const dates = oldestDates.filter((d) => Boolean(d)).sort();
	return dates.length > 0 ? `History unavailable before ${formatDayLong(dates[0])}` : "No local records on this machine";
}
function isTrueZero(input) {
	if (input.range.start > input.today) return false;
	if (input.providers.length === 0 || input.delivery !== "ok") return false;
	const elapsed = {
		start: input.range.start,
		end: minDate(input.range.end, input.today)
	};
	return input.providers.every((provider) => providerCoverage(elapsed, input.sources[provider], input.today) === "ok") && input.events === 0 && input.merges === 0;
}
// src/server/db/queries/antigravity.js
var sameEvent = (a, b) => a.step === b.step && a.at === b.at && (a.input ?? null) === (b.input ?? null) && (a.output ?? null) === (b.output ?? null) && (a.cacheRead ?? null) === (b.cacheRead ?? null) && (a.model ?? null) === (b.model ?? null);
function activitySnapshots(db) {
	const rows = db.prepare(`
    SELECT s.provider_session_id AS conversation, s.id
    FROM antigravity_snapshot a JOIN session s ON s.id = a.session_id
  `).all();
	return new Map(rows.map(({ conversation, id }) => [conversation, id]));
}
function replaceActivitySnapshot(db, conversation, events, startedAt, verifiedAt) {
	const ordered = events.toSorted((a, b) => a.step - b.step);
	const lastModel = ordered.findLast((event) => event.model)?.model ?? null;
	let first = null;
	let last = null;
	for (const event of events) {
		first = Math.min(first ?? event.at, event.at);
		last = Math.max(last ?? event.at, event.at);
	}
	return inTransaction(db, () => {
		const session = db.prepare(`
      INSERT INTO session (provider, provider_session_id, kind, started_at, started_basis, first_event_at, last_event_at, last_model)
      VALUES ('antigravity', ?, 'unknown', ?, 'first_event', ?, ?, ?)
      ON CONFLICT (provider, provider_session_id) DO UPDATE SET
        started_at = MIN(session.started_at, excluded.started_at),
        first_event_at = excluded.first_event_at, last_event_at = excluded.last_event_at,
        last_model = COALESCE(excluded.last_model, session.last_model)
      RETURNING id
    `).get(conversation, startedAt, first, last, lastModel);
		db.prepare(`
      INSERT INTO antigravity_snapshot (session_id, verified_at) VALUES (?, ?)
      ON CONFLICT (session_id) DO UPDATE SET verified_at = excluded.verified_at, stale = 0
    `).run(session.id, verifiedAt);
		const previous = db.prepare(`
      SELECT step_index AS step, occurred_at AS at, input_tokens AS input, output_tokens AS output,
             cache_read_tokens AS cacheRead, model
        FROM antigravity_activity WHERE session_id = ? ORDER BY step_index
    `).all(session.id);
		if (ordered.length === previous.length && ordered.every((event, index) => sameEvent(event, previous[index]))) return false;
		db.prepare("DELETE FROM antigravity_activity WHERE session_id = ?").run(session.id);
		const insert = db.prepare(`INSERT INTO antigravity_activity (session_id, step_index, occurred_at, input_tokens, output_tokens, cache_read_tokens, model)
       VALUES (?, ?, ?, ?, ?, ?, ?)`);
		for (const event of ordered) insert.run(session.id, event.step, event.at, event.input ?? null, event.output ?? null, event.cacheRead ?? null, event.model ?? null);
		return true;
	});
}
function linkAntigravitySubagents(db, claims) {
	if (claims.size === 0) return 0;
	return inTransaction(db, () => {
		const rows = db.prepare(`SELECT id, provider, provider_session_id AS conversation, parent_session_id AS parent,
                parent_basis AS basis
           FROM session`).all();
		const byConversation = new Map(rows.filter((row) => row.provider === "antigravity").map((row) => [row.conversation, row]));
		const parentOf = new Map(rows.map((row) => [row.id, row.parent]));
		const reaches = (from, target) => {
			const seen = /* @__PURE__ */ new Set();
			for (let at = from; at != null && !seen.has(at);) {
				if (at === target) return true;
				seen.add(at);
				at = parentOf.get(at);
			}
			return false;
		};
		const clearPaseoParent = db.prepare(`UPDATE session SET kind = 'unknown', parent_session_id = NULL, parent_basis = NULL,
              native_kind = NULL WHERE id = ?`);
		const link = db.prepare(`UPDATE session SET kind = 'child', parent_session_id = ?, parent_basis = 'native',
              native_kind = 'antigravity_subagent' WHERE id = ?`);
		let changed = 0;
		for (const [parentConversation, children] of claims) {
			const parent = byConversation.get(parentConversation);
			if (parent === void 0) continue;
			for (const childConversation of children) {
				const child = byConversation.get(childConversation);
				if (child === void 0 || child.id === parent.id || child.basis === "native") continue;
				if (parent.parent === child.id && parent.basis === "paseo") {
					clearPaseoParent.run(parent.id);
					parent.parent = null;
					parent.basis = null;
					parentOf.set(parent.id, null);
				}
				if (reaches(parent.id, child.id)) continue;
				link.run(parent.id, child.id);
				child.parent = parent.id;
				child.basis = "native";
				parentOf.set(child.id, parent.id);
				changed++;
			}
		}
		return changed;
	});
}
function markActivitySnapshotsStale(db, ids) {
	if (ids.length === 0) return;
	db.prepare(`
    UPDATE antigravity_snapshot SET stale = 1
    WHERE session_id IN (SELECT value FROM json_each(?))
  `).run(JSON.stringify(ids));
}
function clearActivitySnapshot(db, id, verifiedAt) {
	inTransaction(db, () => {
		db.prepare("DELETE FROM antigravity_activity WHERE session_id = ?").run(id);
		db.prepare("UPDATE session SET first_event_at = NULL, last_event_at = NULL WHERE id = ?").run(id);
		db.prepare("UPDATE antigravity_snapshot SET verified_at = ?, stale = 0 WHERE session_id = ?").run(verifiedAt, id);
	});
}
function summarizeActivity(db) {
	return db.prepare(`
    SELECT COUNT(*) AS sessions, MIN(retained.first) AS oldest,
           MAX(a.verified_at) AS verified, COALESCE(SUM(a.stale), 0) AS stale
    FROM antigravity_snapshot a
    JOIN (SELECT session_id, MIN(occurred_at) AS first FROM antigravity_activity GROUP BY session_id) retained
    ON retained.session_id = a.session_id
  `).get();
}
function countActivitySessions(db, from, to) {
	return db.prepare(`
    SELECT COUNT(DISTINCT session_id) AS sessions FROM antigravity_activity
    WHERE occurred_at >= ? AND occurred_at < ?
  `).get(from, to).sessions;
}
function tokenScope(filter) {
	const conditions = ["a.occurred_at >= ?", "a.occurred_at < ?"];
	const params = [filter.fromMs, filter.toMs];
	if (filter.repos.length > 0) {
		conditions.push("s.repo_id IN (SELECT value FROM json_each(?))");
		params.push(JSON.stringify(filter.repos));
	}
	return {
		where: conditions.join(" AND "),
		params
	};
}
function readAntigravityLedger(db, filter) {
	const { where, params } = tokenScope(filter);
	const row = db.prepare(`SELECT COUNT(DISTINCT a.session_id) AS sessions, COUNT(*) AS steps,
              COUNT(a.input_tokens) AS token_steps, COUNT(a.cache_read_tokens) AS cache_steps,
              COALESCE(SUM(a.input_tokens), 0) AS input, COALESCE(SUM(a.output_tokens), 0) AS output,
              COALESCE(SUM(a.cache_read_tokens), 0) AS cache_read
         FROM antigravity_activity a JOIN session s ON s.id = a.session_id
        WHERE ${where}`).get(...params);
	return {
		sessions: row.sessions,
		steps: row.steps,
		tokenSteps: row.token_steps,
		cacheSteps: row.cache_steps,
		input: row.input,
		output: row.output,
		cacheRead: row.cache_read
	};
}
function readAntigravityBucketTokens(db, buckets, repos) {
	const out = /* @__PURE__ */ new Map();
	if (buckets.length === 0) return out;
	const params = [JSON.stringify(buckets.map((bucket) => [
		bucket.index,
		bucket.fromMs,
		bucket.toMs
	]))];
	let repoJoin = "";
	if (repos.length > 0) {
		repoJoin = "JOIN session s ON s.id = a.session_id AND s.repo_id IN (SELECT value FROM json_each(?))";
		params.push(JSON.stringify(repos));
	}
	const rows = db.prepare(`WITH b(i, s, e) AS (
         SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?)
       )
       SELECT b.i AS i, COUNT(*) AS steps, COUNT(a.input_tokens) AS token_steps,
              COALESCE(SUM(a.input_tokens), 0) + COALESCE(SUM(a.output_tokens), 0) AS total
         FROM b CROSS JOIN antigravity_activity a INDEXED BY antigravity_activity_time
           ON a.occurred_at >= b.s AND a.occurred_at < b.e
         ${repoJoin}
        GROUP BY b.i`).all(...params);
	for (const row of rows) out.set(row.i, {
		steps: row.steps,
		tokenSteps: row.token_steps,
		total: row.total
	});
	return out;
}
function readAntigravityModelTotals(db, filter) {
	const { where, params } = tokenScope(filter);
	return db.prepare(`SELECT a.model AS model, COUNT(DISTINCT a.session_id) AS sessions, COUNT(*) AS steps,
              COUNT(a.input_tokens) AS token_steps,
              COALESCE(SUM(a.input_tokens), 0) + COALESCE(SUM(a.output_tokens), 0) AS total
         FROM antigravity_activity a JOIN session s ON s.id = a.session_id
        WHERE ${where}
        GROUP BY a.model`).all(...params).map((row) => ({
		model: row.model,
		sessions: row.sessions,
		steps: row.steps,
		tokenSteps: row.token_steps,
		total: row.total
	}));
}
// src/server/lib/findOnPath.js
async function findOnPath(name, env) {
	const folders = (env["PATH"] ?? "").split(delimiter).filter((folder) => folder !== "");
	for (const folder of new Set(folders)) {
		const candidate = join(folder, name);
		try {
			if (!(await stat(candidate)).isFile()) continue;
			await access(candidate, constants$1.X_OK);
			return true;
		} catch {}
	}
	return false;
}
function transcriptPath(directory) {
	return join(directory, ".system_generated", "logs", "transcript.jsonl");
}
async function inspectTranscript(directory) {
	try {
		const system = join(directory, ".system_generated");
		const logs = join(system, "logs");
		if (!(await lstat(system)).isDirectory() || !(await lstat(logs)).isDirectory()) return {
			transcripts: 0,
			incomplete: false
		};
		const transcript = transcriptPath(directory);
		if (!(await lstat(transcript)).isFile()) return {
			transcripts: 0,
			incomplete: false
		};
		await access(transcript, constants$1.R_OK);
		return {
			transcripts: 1,
			incomplete: false
		};
	} catch (error) {
		return {
			transcripts: 0,
			incomplete: classifyFsError(error).kind !== "notfound"
		};
	}
}
async function inspectSurface(gemini, surface) {
	const result = {
		transcripts: 0,
		incomplete: false
	};
	try {
		const root = join(gemini, surface);
		const brain = join(root, "brain");
		for (const directory of [
			gemini,
			root,
			brain
		]) if (!(await lstat(directory)).isDirectory()) return {
			...result,
			incomplete: true
		};
		const conversations = await opendir(brain);
		const pending = [];
		const collect = async () => {
			const checks = await Promise.all(pending.splice(0));
			for (const check of checks) {
				result.transcripts += check.transcripts;
				result.incomplete ||= check.incomplete;
			}
		};
		let inspected = 0;
		for await (const entry of conversations) {
			if (inspected >= 2048) {
				result.incomplete = true;
				break;
			}
			inspected += 1;
			if (entry.isDirectory()) pending.push(inspectTranscript(join(brain, entry.name)));
			if (pending.length === 32) await collect();
		}
		await collect();
		return result;
	} catch (error) {
		result.incomplete = classifyFsError(error).kind !== "notfound";
		return result;
	}
}
function createAntigravityDiscovery({ env, home }, now = Date.now) {
	const gemini = join(home, ".gemini");
	const freshForMs = 3e4;
	let lastCheck;
	let pending;
	async function inspect() {
		const [cliOnPath, cli, app, ide] = await Promise.all([
			findOnPath("agy", env),
			inspectSurface(gemini, "antigravity-cli"),
			inspectSurface(gemini, "antigravity"),
			inspectSurface(gemini, "antigravity-ide")
		]);
		return {
			cliOnPath,
			checkedAt: new Date(now()).toISOString(),
			surfaces: {
				cli,
				app,
				ide
			}
		};
	}
	return (refresh = false) => {
		if (pending) return pending;
		if (!refresh && lastCheck && now() - Date.parse(lastCheck.checkedAt) < freshForMs) return Promise.resolve(lastCheck);
		pending = inspect().then((check) => lastCheck = check).finally(() => {
			pending = void 0;
		});
		return pending;
	};
}
// src/server/collectors/antigravity/adapter.js
var HISTORY_RETAINED = "Some Antigravity CLI activity could not be verified. Earlier activity was kept.";
function createAntigravityAdapter(home, timezone) {
	return {
		id: "antigravity",
		async refresh({ db, now, progress }) {
			const previous = activitySnapshots(db);
			const paths = [];
			let root = null;
			let incomplete = false;
			try {
				root = join(await realpath(home), ".gemini", "antigravity-cli", "brain");
				if (await realpath(root) !== root) throw new Error("Expected the canonical CLI directory.");
				const entries = await opendir(root);
				let inspected = 0;
				for await (const entry of entries) {
					if (++inspected > 2048) {
						incomplete = true;
						break;
					}
					if (entry.isDirectory() && normalizeAntigravityConversationId(entry.name) === entry.name) paths.push(entry.name);
				}
			} catch (error) {
				const { kind } = classifyFsError(error);
				markActivitySnapshotsStale(db, [...previous.values()]);
				if (kind === "notfound" && previous.size === 0) return {
					result: "skipped",
					message: "No local Antigravity CLI history found."
				};
				return {
					result: "failed",
					status: kind,
					errorDetail: HISTORY_RETAINED
				};
			}
			const at = now();
			const cutoff = utcBounds(addDays(todayIn(at, timezone), -366), timezone).start;
			let imported = 0;
			let duplicatesSkipped = 0;
			let verified = 0;
			let unreadable = 0;
			const stale = [];
			const claims = /* @__PURE__ */ new Map();
			if (paths.length > 0) progress({
				done: 0,
				total: paths.length
			});
			for (const [index, id] of paths.entries()) {
				await setImmediate();
				const path = transcriptPath(join(root, id));
				const existing = previous.get(id);
				previous.delete(id);
				let events;
				try {
					const bytes = readSnapshot$1(path);
					const records = readCounters(bytes, { requireRecognizedEmpty: true });
					if (new Set(records.map(({ step }) => step)).size !== records.length) throw new Error("Ambiguous Antigravity activity steps.");
					events = records;
					const children = readSubagentClaims(bytes);
					if (children.length > 0) claims.set(id, children);
				} catch (error) {
					if (existing !== void 0 || classifyFsError(error).kind !== "notfound") unreadable++;
				}
				if (events) {
					let started = events[0]?.at;
					for (const event of events) started = Math.min(started ?? event.at, event.at);
					const retained = events.filter((event) => event.at >= cutoff);
					if (started !== void 0 && retained.length > 0) {
						if (!replaceActivitySnapshot(db, id, retained, started, at)) duplicatesSkipped++;
						else if (existing === void 0) imported++;
					} else if (existing !== void 0) clearActivitySnapshot(db, existing, at);
					verified++;
				} else if (existing !== void 0) stale.push(existing);
				progress({
					done: index + 1,
					total: paths.length
				});
			}
			linkAntigravitySubagents(db, claims);
			markActivitySnapshotsStale(db, [...stale, ...previous.values()]);
			unreadable += previous.size + Number(incomplete);
			if (verified === 0 && unreadable === 0) return {
				result: "skipped",
				message: "No dated Antigravity CLI activity found."
			};
			const { oldest } = summarizeActivity(db);
			return {
				result: unreadable === 0 ? "succeeded" : verified > 0 ? "partial" : "failed",
				imported,
				duplicatesSkipped,
				unreadable,
				oldestEventAt: oldest,
				...unreadable > 0 && {
					message: HISTORY_RETAINED,
					errorDetail: HISTORY_RETAINED
				}
			};
		}
	};
}
var Epoch = z.number().int().min(0).max(253402300799);
var Window = z.object({
	used_percentage: z.number().min(0),
	resets_at: Epoch
});
var ClaudeSnapshotSchema = z.object({
	v: z.literal(1),
	captured_at: Epoch.nullish().transform((value) => value ?? null),
	invoked_at: Epoch.nullish().transform((value) => value ?? null),
	claude_version: z.string().max(40).nullish().transform((value) => value ?? null),
	five_hour: Window.nullish().transform((value) => value ?? null),
	seven_day: Window.nullish().transform((value) => value ?? null)
});
function readSnapshot(path) {
	let text;
	try {
		text = readFileSync(path, "utf8");
	} catch (error) {
		return error.code === "ENOENT" ? { kind: "absent" } : { kind: "invalid" };
	}
	let json;
	try {
		json = JSON.parse(text);
	} catch {
		return { kind: "invalid" };
	}
	const parsed = ClaudeSnapshotSchema.safeParse(json);
	return parsed.success ? {
		kind: "ok",
		snapshot: parsed.data
	} : { kind: "invalid" };
}
// src/server/collectors/claudeAccount/collector.js
var WINDOWS = [{
	key: "five_hour",
	limitId: "five_hour",
	windowMinutes: 300
}, {
	key: "seven_day",
	limitId: "seven_day",
	windowMinutes: 10080
}];
function limitsOf(snapshot) {
	const limits = [];
	for (const { key, limitId, windowMinutes } of WINDOWS) {
		const window = snapshot[key];
		if (window === null) continue;
		limits.push({
			limitId,
			usedPercent: window.used_percentage,
			windowMinutes,
			resetsAt: window.resets_at * 1e3
		});
	}
	return limits;
}
// src/server/db/queries/prs.js
function upsertPullRequests(db, prs) {
	let inserted = 0;
	let updated = 0;
	const write = () => {
		const exists = db.prepare("SELECT 1 AS present FROM pull_request WHERE node_id = ?");
		const upsert = db.prepare(`INSERT INTO pull_request (node_id, repo_id, number, title, url, author_login, merged_by_login, merged_at, head_ref,
         base_ref, merge_commit_sha, commits_complete, commits_signature, commits_next_page)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (node_id) DO UPDATE SET repo_id = excluded.repo_id, number = excluded.number, title = excluded.title,
         url = excluded.url, author_login = excluded.author_login, merged_by_login = excluded.merged_by_login,
         merged_at = excluded.merged_at, head_ref = excluded.head_ref, base_ref = excluded.base_ref,
         merge_commit_sha = excluded.merge_commit_sha,
         commits_complete = CASE WHEN pull_request.commits_signature = excluded.commits_signature
           THEN MAX(pull_request.commits_complete, excluded.commits_complete) ELSE excluded.commits_complete END,
         commits_next_page = CASE WHEN pull_request.commits_signature = excluded.commits_signature
           THEN pull_request.commits_next_page ELSE excluded.commits_next_page END,
         commits_signature = excluded.commits_signature`);
		const addCommit = db.prepare("INSERT OR IGNORE INTO pr_commit (pr_node_id, sha) VALUES (?, ?)");
		for (const pr of prs) {
			const known = exists.get(pr.nodeId) !== void 0;
			upsert.run(pr.nodeId, pr.repoId, pr.number, pr.title, pr.url, pr.authorLogin, pr.mergedByLogin, pr.mergedAt, pr.headRef, pr.baseRef, pr.mergeCommitSha, pr.commitsComplete ? 1 : 0, pr.commitsSignature ?? null, pr.commitsNextPage ?? 2);
			for (const sha of pr.commits) addCommit.run(pr.nodeId, sha);
			if (known) updated += 1;
			else inserted += 1;
		}
	};
	if (db.isTransaction) write();
	else inTransaction(db, write);
	return {
		inserted,
		updated
	};
}
function addPullRequestCommits(db, nodeId, shas, complete, page = 1) {
	inTransaction(db, () => {
		const add = db.prepare("INSERT OR IGNORE INTO pr_commit (pr_node_id, sha) VALUES (?, ?)");
		for (const sha of shas) add.run(nodeId, sha);
		db.prepare("UPDATE pull_request SET commits_complete = ?, commits_next_page = ? WHERE node_id = ?").run(complete ? 1 : 0, page + 1, nodeId);
	});
}
function listPullRequestsWithMoreCommits(db, repoId) {
	return db.prepare("SELECT node_id, number, commits_next_page FROM pull_request WHERE repo_id = ? AND commits_complete = 0 ORDER BY number").all(repoId).map((row) => ({
		nodeId: row.node_id,
		number: row.number,
		nextPage: row.commits_next_page
	}));
}
function hasRetainedPullRequests(db) {
	return db.prepare("SELECT 1 FROM pull_request LIMIT 1").get() !== void 0;
}
var escapeLike = (text) => text.replace(/[\\%_]/g, (c) => `\\${c}`);
function where(filter, extra) {
	const parts = [
		"r.tracking_state = 'active'",
		"r.access_state <> 'inaccessible'",
		"p.merged_at >= ?",
		"p.merged_at < ?"
	];
	const args = [filter.fromMs, filter.toMs];
	if (filter.repos.length > 0) {
		parts.push(`p.repo_id IN (
      SELECT COALESCE(a.repo_id, f.value) FROM json_each(?) f
      LEFT JOIN github_repo_slug a ON a.slug = f.value AND a.conflicted_at IS NULL
    )`);
		args.push(JSON.stringify(filter.repos));
	}
	if (filter.author.mode === "mine") {
		if (filter.author.login === null) parts.push("0 = 1");
		else {
			parts.push("lower(p.author_login) = lower(?)");
			args.push(filter.author.login);
		}
	}
	const search = filter.search?.trim();
	if (search) {
		parts.push(`(lower(p.title || ' ' || p.repo_id || ' #' || p.number || ' ' || p.repo_id || '#' || p.number) LIKE ? ESCAPE '\\'
        OR EXISTS (SELECT 1 FROM github_repo_slug a WHERE a.repo_id = p.repo_id AND a.conflicted_at IS NULL
                    AND lower(a.slug || ' ' || a.slug || '#' || p.number) LIKE ? ESCAPE '\\'))`);
		const pattern = `%${escapeLike(search.toLowerCase())}%`;
		args.push(pattern, pattern);
	}
	if (extra?.after) {
		parts.push("(p.merged_at < ? OR (p.merged_at = ? AND p.node_id < ?))");
		args.push(extra.after.mergedAt, extra.after.mergedAt, extra.after.nodeId);
	}
	return {
		sql: parts.join(" AND "),
		args
	};
}
var FROM = "FROM pull_request p JOIN repo r ON r.id = p.repo_id";
function listPullRequests(db, filter, page) {
	const { sql, args } = where(filter, page.after ? { after: page.after } : {});
	return db.prepare(`SELECT p.node_id, p.repo_id, r.display_name, p.number, p.title, p.url, p.author_login, p.merged_by_login, p.merged_at
         ${FROM} WHERE ${sql} ORDER BY p.merged_at DESC, p.node_id DESC LIMIT ?`).all(...args, page.limit + 1).map((row) => ({
		nodeId: row.node_id,
		repoId: row.repo_id,
		repoDisplayName: row.display_name,
		number: row.number,
		title: row.title,
		url: row.url,
		authorLogin: row.author_login,
		mergedByLogin: row.merged_by_login,
		mergedAt: row.merged_at
	}));
}
function countPullRequests(db, filter) {
	const { sql, args } = where(filter);
	return db.prepare(`SELECT COUNT(*) AS n ${FROM} WHERE ${sql}`).get(...args).n;
}
function listMergeTimes(db, filter) {
	const { sql, args } = where(filter);
	return db.prepare(`SELECT p.merged_at ${FROM} WHERE ${sql} ORDER BY p.merged_at`).all(...args).map((row) => row.merged_at);
}
function listInaccessibleActiveRepos(db) {
	return db.prepare("SELECT id FROM repo WHERE tracking_state = 'active' AND access_state = 'inaccessible' ORDER BY id").all().map((row) => row.id);
}
// src/server/db/queries/githubSync.js
function beginGithubPass(db, repo, now, cutoffAt) {
	return inTransaction(db, () => {
		setMeta(db, "github_last_repo", repo.id);
		const saved = db.prepare("SELECT phase, started_at AS startedAt, cutoff_at AS cutoffAt, cursor FROM github_sync_pass WHERE repo_id = ?").get(repo.id);
		if (saved) return saved;
		const phase = repo.backfillComplete ? "incremental" : "backfill";
		db.prepare("INSERT INTO github_sync_pass (repo_id, phase, started_at, cutoff_at, cursor) VALUES (?, ?, ?, ?, NULL)").run(repo.id, phase, now, cutoffAt);
		markSyncStarted(db, repo.id, now);
		return {
			phase,
			startedAt: now,
			cutoffAt,
			cursor: null
		};
	});
}
function clearGithubCursor(db, repoId, pass) {
	return db.prepare("UPDATE github_sync_pass SET cursor = NULL WHERE repo_id = ? AND phase = ? AND started_at = ? AND cursor IS ?").run(repoId, pass.phase, pass.startedAt, pass.cursor).changes === 1;
}
function saveGithubPage(db, repoId, page) {
	return inTransaction(db, () => {
		if (page.limitedUntil !== null) setGithubCooldown(db, page.limitedUntil);
		const repo = getRepo(db, repoId);
		const current = db.prepare("SELECT 1 FROM github_sync_pass WHERE repo_id = ? AND phase = ? AND started_at = ? AND cursor IS ?").get(repoId, page.pass.phase, page.pass.startedAt, page.pass.cursor);
		if (!repo || repo.trackingState !== "active" || !current) return "stopped";
		if (!recordRepoIdentity(db, repo, page.identity, page.finishedAt).matches) return "identity_conflict";
		if (repo.accessState !== "ok") setRepoAccess(db, repoId, { state: "ok" });
		const written = upsertPullRequests(db, page.prs);
		if (page.next) db.prepare("UPDATE github_sync_pass SET phase = ?, cutoff_at = ?, cursor = ? WHERE repo_id = ?").run(page.next.phase, page.next.cutoffAt, page.next.cursor, repoId);
		else {
			db.prepare("DELETE FROM github_sync_pass WHERE repo_id = ?").run(repoId);
			db.prepare("UPDATE repo SET github_complete_started_at = ? WHERE id = ?").run(page.pass.startedAt, repoId);
			markSyncFinished(db, repoId, {
				now: page.finishedAt,
				complete: true
			});
		}
		return written;
	});
}
function setGithubCooldown(db, until) {
	setMeta(db, "github_cooldown_until", String(until));
}
function githubCooldown(db) {
	return Number(getMeta(db, "github_cooldown_until") ?? 0);
}
function rotateGithubRepos(db, sorted) {
	const last = getMeta(db, "github_last_repo");
	if (last === null) return sorted;
	const next = sorted.findIndex((repo) => repo.id > last);
	return next > 0 ? [...sorted.slice(next), ...sorted.slice(0, next)] : sorted;
}
// src/server/collectors/github/ports.js
var KEYCHAIN_SERVICE = "agent-productivity";
var KEYCHAIN_ACCOUNT = "github-app-user-token";
// src/server/collectors/github/rateLimit.js
var DEFAULT_BACKOFF_MS = 6e4;
function isRateLimited(headers, text = "") {
	return headers.get("retry-after") !== null || headers.get("x-ratelimit-remaining") === "0" || /rate limit|abuse/i.test(text);
}
function waitUntil(headers, nowMs) {
	const retry = headers.get("retry-after");
	if (retry !== null) {
		const seconds = Number(retry);
		if (Number.isFinite(seconds) && seconds >= 0) return nowMs + seconds * 1e3;
		const date = Date.parse(retry);
		if (Number.isFinite(date)) return date;
	}
	const reset = Number(headers.get("x-ratelimit-reset"));
	if (headers.get("x-ratelimit-remaining") === "0" && Number.isFinite(reset) && reset > 0) return reset * 1e3;
	return nowMs + DEFAULT_BACKOFF_MS;
}
// src/server/collectors/github/auth.js
var API$1 = "https://api.github.com";
var OAUTH = "https://github.com";
var API_HEADERS$1 = {
	accept: "application/vnd.github+json",
	"x-github-api-version": "2022-11-28"
};
var NO_CREDENTIAL_MESSAGE = {
	not_connected: "GitHub isn’t connected.",
	needs_connect: "Connect GitHub to read merged PRs.",
	needs_app: "Set up your GitHub App to connect GitHub.",
	reconnect: "Reconnect needed",
	keychain_refused: "Couldn’t read the saved GitHub sign-in from your Keychain",
	unreachable: "GitHub couldn’t be reached. Try again in a moment.",
	rate_limited: "GitHub is limiting requests. Try again later."
};
var GH_REJECTED_MESSAGE = "Reconnect needed. GitHub no longer accepts the GitHub CLI sign-in: run gh auth login again, or connect through your GitHub App.";
var StoredToken = z.object({
	access_token: z.string().min(1),
	expires_at: z.number().nullable(),
	refresh_token: z.string().min(1).nullable(),
	refresh_expires_at: z.number().nullable(),
	client_id: z.string().min(1),
	owner_install_id: z.string().min(1).optional()
});
function readStoredToken(keyring) {
	let raw;
	try {
		raw = keyring.get(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT);
	} catch {
		return { kind: "refused" };
	}
	if (raw === null) return { kind: "none" };
	try {
		const parsed = StoredToken.safeParse(JSON.parse(raw));
		return parsed.success ? {
			kind: "token",
			token: parsed.data
		} : { kind: "unreadable" };
	} catch {
		return { kind: "unreadable" };
	}
}
function writeStoredToken(keyring, token) {
	try {
		keyring.set(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT, JSON.stringify(token));
		return true;
	} catch {
		return false;
	}
}
function deleteStoredToken(keyring) {
	try {
		keyring.delete(KEYCHAIN_SERVICE, KEYCHAIN_ACCOUNT);
		return true;
	} catch {
		return false;
	}
}
var Grant = z.object({
	access_token: z.string().min(1),
	expires_in: z.number().positive().optional(),
	refresh_token: z.string().min(1).optional(),
	refresh_token_expires_in: z.number().positive().optional()
});
var OAuthError = z.object({
	error: z.string(),
	error_description: z.string().optional(),
	interval: z.number().optional()
});
function storedFromGrant(body, clientId, nowMs) {
	const grant = Grant.safeParse(body);
	if (!grant.success) return null;
	const { access_token, expires_in, refresh_token, refresh_token_expires_in } = grant.data;
	return {
		access_token,
		expires_at: expires_in === void 0 ? null : nowMs + expires_in * 1e3,
		refresh_token: refresh_token ?? null,
		refresh_expires_at: refresh_token_expires_in === void 0 ? null : nowMs + refresh_token_expires_in * 1e3,
		client_id: clientId
	};
}
function oauthErrorOf(body) {
	const parsed = OAuthError.safeParse(body);
	return parsed.success ? parsed.data : null;
}
async function oauthPost(net, path, params, signal) {
	try {
		const response = await net(`${OAUTH}${path}`, {
			method: "POST",
			headers: {
				accept: "application/json",
				"content-type": "application/x-www-form-urlencoded"
			},
			body: new URLSearchParams(params).toString(),
			...signal ? { signal } : {}
		});
		const text = await response.text();
		let body = null;
		try {
			body = JSON.parse(text);
		} catch {
			body = null;
		}
		return {
			kind: "answer",
			status: response.status,
			body
		};
	} catch (error) {
		if (error instanceof NetError && error.kind === "refused") throw error;
		return {
			kind: "unreachable",
			aborted: error instanceof NetError && error.kind === "aborted"
		};
	}
}
var User = z.object({ login: z.string().min(1) });
async function whoAmI(net, token, now = Date.now) {
	try {
		const response = await net(`${API$1}/user`, { headers: {
			...API_HEADERS$1,
			authorization: `Bearer ${token}`
		} });
		if (response.status === 200) {
			const user = User.safeParse(await response.json().catch(() => null));
			return user.success ? {
				kind: "ok",
				login: user.data.login
			} : { kind: "unreachable" };
		}
		if (response.status === 403) {
			const text = await response.text().catch(() => "");
			return isRateLimited(response.headers, text) ? {
				kind: "rate_limited",
				until: waitUntil(response.headers, now())
			} : { kind: "rejected" };
		}
		await response.body?.cancel().catch(() => void 0);
		if (response.status === 401) return { kind: "rejected" };
		if (response.status === 429) return {
			kind: "rate_limited",
			until: waitUntil(response.headers, now())
		};
		return { kind: "unreachable" };
	} catch (error) {
		if (error instanceof NetError && error.kind === "refused") throw error;
		return { kind: "unreachable" };
	}
}
var fail = (reason, message = NO_CREDENTIAL_MESSAGE[reason]) => ({
	ok: false,
	reason,
	message
});
var limited = (until) => ({
	...fail("rate_limited"),
	until
});
var granted = (token, via, login) => ({
	ok: true,
	credential: {
		token,
		via,
		login
	}
});
function createGithubAuth(options) {
	const { net, keyring, now } = options;
	let queue = Promise.resolve();
	const serial = (task) => {
		const run = queue.then(task);
		queue = run.catch(() => void 0);
		return run;
	};
	async function viaGh(skip) {
		if (options.ghEnabled && !options.ghEnabled()) return { kind: "none" };
		let token;
		try {
			token = await options.gh();
		} catch {
			token = null;
		}
		if (!token) return { kind: "none" };
		if (token === skip) return { kind: "rejected" };
		const who = await whoAmI(net, token, now);
		if (who.kind === "ok") return {
			kind: "ok",
			credential: {
				token,
				via: "gh",
				login: who.login
			}
		};
		if (who.kind === "rate_limited") return who;
		return who.kind === "rejected" ? { kind: "rejected" } : { kind: "unreachable" };
	}
	function reconnect() {
		deleteStoredToken(keyring);
		return fail("reconnect");
	}
	function noToken() {
		if (!options.savedClientId) return fail("not_connected");
		return options.savedClientId() ? fail("needs_connect") : fail("needs_app");
	}
	async function refresh(stored) {
		if (stored.refresh_token === null || stored.refresh_expires_at !== null && stored.refresh_expires_at <= now()) return {
			ok: false,
			result: reconnect()
		};
		const answer = await oauthPost(net, "/login/oauth/access_token", {
			client_id: stored.client_id,
			grant_type: "refresh_token",
			refresh_token: stored.refresh_token
		});
		if (answer.kind === "unreachable" || answer.status >= 500 || answer.status === 429) return {
			ok: false,
			result: fail("unreachable")
		};
		const error = oauthErrorOf(answer.body);
		if (error) return error.error === "slow_down" || error.error === "temporarily_unavailable" ? {
			ok: false,
			result: fail("unreachable")
		} : {
			ok: false,
			result: reconnect()
		};
		const next = storedFromGrant(answer.body, stored.client_id, now());
		if (!next) return {
			ok: false,
			result: fail("unreachable")
		};
		if (stored.owner_install_id !== void 0) next.owner_install_id = stored.owner_install_id;
		if (!writeStoredToken(keyring, next)) return {
			ok: false,
			result: fail("keychain_refused")
		};
		return {
			ok: true,
			token: next
		};
	}
	async function viaApp(force, refused) {
		if (options.appEnabled?.() === false) return noToken();
		const read = readStoredToken(keyring);
		if (read.kind === "none") return noToken();
		if (read.kind === "refused") return fail("keychain_refused");
		if (read.kind === "unreadable") return reconnect();
		let stored = read.token;
		let refreshed = false;
		if (force && stored.access_token === refused || stored.expires_at !== null && stored.expires_at - now() < 3e5) {
			const next = await refresh(stored);
			if (!next.ok) return next.result;
			stored = next.token;
			refreshed = true;
		}
		let who = await whoAmI(net, stored.access_token, now);
		if (who.kind === "rejected" && !refreshed) {
			const next = await refresh(stored);
			if (!next.ok) return next.result;
			stored = next.token;
			who = await whoAmI(net, stored.access_token, now);
		}
		if (who.kind === "ok") return granted(stored.access_token, "app", who.login);
		if (who.kind === "rate_limited") return limited(who.until);
		return who.kind === "rejected" ? reconnect() : fail("unreachable");
	}
	async function resolve(skipGh) {
		const gh = await viaGh(skipGh);
		if (gh.kind === "ok") return {
			ok: true,
			credential: gh.credential
		};
		if (gh.kind === "unreachable") return fail("unreachable");
		if (gh.kind === "rate_limited") return limited(gh.until);
		const app = await viaApp(false);
		if (app.ok || gh.kind === "none") return app;
		return app.reason === "not_connected" || app.reason === "needs_connect" || app.reason === "needs_app" ? fail("reconnect", GH_REJECTED_MESSAGE) : app;
	}
	return {
		credential: () => serial(() => resolve()),
		refreshAfter401: (used) => serial(() => used.via === "gh" ? resolve(used.token) : viaApp(true, used.token))
	};
}
// src/server/collectors/github/client.js
var API = "https://api.github.com";
var API_HEADERS = {
	accept: "application/vnd.github+json",
	"x-github-api-version": "2022-11-28"
};
var reconnect = () => ({
	ok: false,
	reason: "reconnect",
	message: `${NO_CREDENTIAL_MESSAGE.reconnect}. GitHub no longer accepts this sign-in.`
});
async function drop(response) {
	await response.body?.cancel().catch(() => void 0);
}
async function classify$1(response, nowMs) {
	const { status, headers } = response;
	if (status >= 200 && status < 300) try {
		return {
			kind: "ok",
			body: await response.json(),
			headers
		};
	} catch {
		return { kind: "unreachable" };
	}
	if (status === 403 || status === 429) {
		const text = status === 403 ? await response.text().catch(() => "") : "";
		if (status === 403) {
			if (!isRateLimited(headers, text)) return { kind: "forbidden" };
		} else await drop(response);
		return {
			kind: "rate_limited",
			until: waitUntil(headers, nowMs),
			secondary: headers.get("x-ratelimit-remaining") !== "0" || headers.get("retry-after") !== null
		};
	}
	await drop(response);
	if (status === 404) return { kind: "not_found" };
	if (status >= 500) return { kind: "unreachable" };
	return {
		kind: "rejected",
		status
	};
}
__name(classify$1, "classify");
async function openSession(net, auth, now) {
	const first = await auth.credential();
	if (!first.ok) return {
		ok: false,
		failure: first
	};
	let credential = first.credential;
	async function send(path, init) {
		let refreshed = false;
		for (;;) {
			let response;
			try {
				response = await net(`${API}${path}`, {
					method: init.method ?? "GET",
					headers: {
						...API_HEADERS,
						...init.json ? { "content-type": "application/json" } : {},
						authorization: `Bearer ${credential.token}`
					},
					...init.body !== void 0 ? { body: init.body } : {},
					...init.signal !== void 0 ? { signal: init.signal } : {}
				});
			} catch (error) {
				if (error instanceof NetError && error.kind === "refused") throw error;
				return { kind: error instanceof NetError && error.kind === "redirect" ? "moved" : "unreachable" };
			}
			if (response.status !== 401) return classify$1(response, now());
			await drop(response);
			if (refreshed) return {
				kind: "no_credential",
				failure: reconnect()
			};
			refreshed = true;
			const next = await auth.refreshAfter401(credential);
			if (!next.ok) return {
				kind: "no_credential",
				failure: next
			};
			credential = next.credential;
		}
	}
	return {
		ok: true,
		session: {
			get credential() {
				return credential;
			},
			get via() {
				return credential.via;
			},
			get: (path, signal) => send(path, signal ? { signal } : {}),
			graphql: (query, variables) => send("/graphql", {
				method: "POST",
				json: true,
				body: JSON.stringify({
					query,
					variables
				})
			})
		}
	};
}
// src/shared/domain/repoInput.js
var OWNER = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
var NAME = /^[A-Za-z0-9._-]{1,100}$/;
function isGithubRepoSlug(value) {
	const [owner, name, trailing] = value.split("/");
	return owner !== void 0 && name !== void 0 && trailing === void 0 && OWNER.test(owner) && NAME.test(name) && name !== "." && name !== "..";
}
var EMPTY_INPUT_MESSAGE = "Enter a repository as owner/name or a GitHub URL.";
var NOT_A_REPO_MESSAGE = "That doesn’t look like a GitHub repository. Use owner/name, for example kelvin/atlas-api.";
var NOT_GITHUB_MESSAGE = "Only github.com repositories can be tracked. Use owner/name or a github.com address.";
var bad = (message) => ({
	ok: false,
	message
});
function shaped(owner, rawName) {
	if (!owner || !rawName) return bad(NOT_A_REPO_MESSAGE);
	const name = rawName.endsWith(".git") ? rawName.slice(0, -4) : rawName;
	if (!isGithubRepoSlug(`${owner}/${name}`)) return bad(NOT_A_REPO_MESSAGE);
	return {
		ok: true,
		owner,
		name
	};
}
var segmentsOf = (path) => path.split("/").filter((part) => part !== "");
function parseRepoInput(raw) {
	const text = raw.trim();
	if (text === "") return bad(EMPTY_INPUT_MESSAGE);
	const scp = text.match(/^[A-Za-z0-9._-]+@([A-Za-z0-9.-]+):(.+)$/);
	if (scp) {
		if (scp[1]?.toLowerCase() !== "github.com") return bad(NOT_GITHUB_MESSAGE);
		const parts = segmentsOf(scp[2] ?? "");
		return parts.length === 2 ? shaped(parts[0], parts[1]) : bad(NOT_A_REPO_MESSAGE);
	}
	const hasScheme = /^[A-Za-z][A-Za-z0-9+.-]*:\/\//.test(text);
	if (hasScheme || /^(www\.)?github\.com\//i.test(text)) {
		let url;
		try {
			url = new URL(hasScheme ? text : `https://${text}`);
		} catch {
			return bad(NOT_A_REPO_MESSAGE);
		}
		const host = url.hostname.toLowerCase();
		if (host !== "github.com" && host !== "www.github.com") return bad(NOT_GITHUB_MESSAGE);
		const [owner, name] = segmentsOf(url.pathname);
		return shaped(owner, name);
	}
	const parts = segmentsOf(text);
	return parts.length === 2 && !/[?#\s]/.test(text) ? shaped(parts[0], parts[1]) : bad(NOT_A_REPO_MESSAGE);
}
// src/server/collectors/github/repoCheck.js
var APP_INSTALL_URL = "https://github.com/settings/installations";
var installMessage = (owner) => `Install your Agent Productivity HQ GitHub App on ${owner} and give it this repository, then check again.`;
var notGrantedMessage = (id) => `GitHub didn’t grant access to ${id}. Check the name, or that your GitHub connection can read this repository, then try again.`;
var movedMessage = (id) => `GitHub says ${id} has moved to a new name. Add it again using its current owner/name.`;
function inaccessibleMessage(reason, owner, name) {
	const id = `${owner}/${name}`.toLowerCase();
	if (reason === "identity_conflict") return `GitHub returned a conflicting repository identity for ${id}. Check its current name on GitHub.`;
	if (reason === "moved") return movedMessage(id);
	return reason === "app_not_installed" ? installMessage(owner) : notGrantedMessage(id);
}
var RepoBody = z.object({
	node_id: z.string().min(1).optional(),
	full_name: z.string().refine(isGithubRepoSlug)
});
async function checkRepo(net, auth, owner, name, now) {
	const opened = await openSession(net, auth, now);
	if (!opened.ok) return credentialStop(opened.failure, now);
	const { session } = opened;
	const reply = await session.get(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`);
	const via = session.via;
	switch (reply.kind) {
		case "ok": {
			const body = RepoBody.safeParse(reply.body);
			if (!body.success) return { kind: "unreachable" };
			return {
				kind: "ok",
				id: body.data.full_name.toLowerCase(),
				displayName: body.data.full_name,
				nodeId: body.data.node_id ?? null,
				via
			};
		}
		case "not_found": {
			const reason = via === "app" ? "app_not_installed" : "not_found";
			return {
				kind: "inaccessible",
				reason,
				message: inaccessibleMessage(reason, owner, name),
				via
			};
		}
		case "forbidden":
		case "rejected": return {
			kind: "inaccessible",
			reason: "forbidden",
			message: inaccessibleMessage("forbidden", owner, name),
			via
		};
		case "moved": return {
			kind: "inaccessible",
			reason: "moved",
			message: inaccessibleMessage("moved", owner, name),
			via
		};
		case "rate_limited": return {
			kind: "rate_limited",
			until: reply.until
		};
		case "no_credential": return credentialStop(reply.failure, now);
		case "unreachable": return { kind: "unreachable" };
	}
}
function credentialStop(failure, now) {
	return failure.reason === "rate_limited" ? {
		kind: "rate_limited",
		until: failure.until ?? now() + 6e4
	} : {
		kind: "no_credential",
		failure
	};
}
// src/server/collectors/github/sync.js
var ADAPTER_VERSION$1 = "github-graphql/2";
var DAY_MS = 864e5;
var REPO_FIELDS = `
    id nameWithOwner
    pullRequests(states: MERGED, orderBy: {field: UPDATED_AT, direction: DESC}, first: 50, after: $after) {
      pageInfo { hasNextPage endCursor }
      nodes {
        id number title url mergedAt updatedAt
        author { login } mergedBy { login }
        headRefName baseRefName mergeCommit { oid }
        commits(first: 100) { totalCount nodes { commit { oid } } }
      }
    }`;
var QUERY_BY_SLUG = `query MergedPRs($owner: String!, $name: String!, $after: String) {
  repository(owner: $owner, name: $name) { ${REPO_FIELDS} }
  rateLimit { remaining resetAt cost }
}`;
var QUERY_BY_NODE = `query MergedPRs($id: ID!, $after: String) {
  repository: node(id: $id) {
    ... on Repository { ${REPO_FIELDS} }
  }
  rateLimit { remaining resetAt cost }
}`;
var Actor = z.object({ login: z.string() }).nullable().optional();
var PrNode = z.object({
	id: z.string().min(1),
	number: z.number().int(),
	title: z.string(),
	url: z.string(),
	mergedAt: z.string().nullable(),
	updatedAt: z.string().refine((value) => Number.isFinite(Date.parse(value))),
	author: Actor,
	mergedBy: Actor,
	headRefName: z.string().nullable().optional(),
	baseRefName: z.string().nullable().optional(),
	mergeCommit: z.object({ oid: z.string() }).nullable().optional(),
	commits: z.object({
		totalCount: z.number().int(),
		nodes: z.array(z.object({ commit: z.object({ oid: z.string() }) }).nullable())
	})
});
var PrRepository = z.object({
	id: z.string().min(1),
	nameWithOwner: z.string().refine(isGithubRepoSlug),
	pullRequests: z.object({
		pageInfo: z.object({
			hasNextPage: z.boolean(),
			endCursor: z.string().nullable()
		}),
		nodes: z.array(PrNode.nullable())
	})
});
var PageBody = z.object({
	data: z.object({
		repository: z.unknown(),
		rateLimit: z.object({
			remaining: z.number(),
			resetAt: z.string()
		}).nullable().optional()
	}).nullable().optional(),
	errors: z.array(z.object({
		type: z.string().optional(),
		message: z.string().optional()
	})).optional()
});
var CommitsBody = z.array(z.object({ sha: z.string().min(1) }));
function readPage(body, nowMs) {
	const parsed = PageBody.safeParse(body);
	if (!parsed.success) return { kind: "unexpected" };
	const { data, errors } = parsed.data;
	const resetAt = data?.rateLimit ? Date.parse(data.rateLimit.resetAt) : NaN;
	if (errors?.some((error) => error.type === "RATE_LIMITED")) return {
		kind: "rate_limited",
		until: Number.isFinite(resetAt) ? resetAt : nowMs + 6e4
	};
	if (errors?.some(({ type, message }) => type === "INVALID_CURSOR_ARGUMENTS" || type === "INVALID_CURSOR" || /\b(?:invalid|malformed)\b.*\bcursor\b|\bcursor\b.*\b(?:invalid|malformed|could not be resolved)\b/i.test(message ?? ""))) return { kind: "invalid_cursor" };
	if (!data) return { kind: "unexpected" };
	if (data.repository === null) return { kind: "missing" };
	if (errors?.length) return { kind: "unexpected" };
	const repository = PrRepository.safeParse(data.repository);
	if (!repository.success) return { kind: "unexpected" };
	const { id, nameWithOwner, pullRequests: { pageInfo, nodes } } = repository.data;
	const low = data.rateLimit && data.rateLimit.remaining < 100 && Number.isFinite(resetAt);
	return {
		kind: "page",
		identity: {
			id: nameWithOwner.toLowerCase(),
			displayName: nameWithOwner,
			nodeId: id
		},
		nodes: nodes.filter((node) => node !== null),
		hasNext: pageInfo.hasNextPage,
		endCursor: pageInfo.endCursor,
		limitedUntil: low ? resetAt : null
	};
}
function toInput(repoId, node, lookbackMs) {
	if (node.mergedAt === null) return null;
	const mergedAt = Date.parse(node.mergedAt);
	if (!Number.isFinite(mergedAt) || mergedAt < lookbackMs) return null;
	const shas = node.commits.nodes.flatMap((entry) => entry ? [entry.commit.oid] : []);
	return {
		nodeId: node.id,
		repoId,
		number: node.number,
		title: node.title,
		url: node.url,
		authorLogin: node.author?.login ?? null,
		mergedByLogin: node.mergedBy?.login ?? null,
		mergedAt,
		headRef: node.headRefName ?? null,
		baseRef: node.baseRefName ?? null,
		mergeCommitSha: node.mergeCommit?.oid ?? null,
		commits: shas,
		commitsComplete: node.commits.totalCount <= shas.length,
		commitsSignature: createHash("sha256").update(JSON.stringify([
			node.mergeCommit?.oid ?? null,
			node.commits.totalCount,
			shas
		])).digest("hex"),
		commitsNextPage: shas.length < Math.min(node.commits.totalCount, 100) ? 1 : 2
	};
}
function outcomeOf(reply, via) {
	switch (reply.kind) {
		case "not_found": return {
			kind: "inaccessible",
			reason: via === "app" ? "app_not_installed" : "not_found"
		};
		case "forbidden":
		case "rejected": return {
			kind: "inaccessible",
			reason: "forbidden"
		};
		case "moved": return {
			kind: "inaccessible",
			reason: "moved"
		};
		case "rate_limited": return {
			kind: "rate_limited",
			until: reply.until
		};
		case "no_credential": return {
			kind: "no_credential",
			failure: reply.failure
		};
		case "unreachable": return {
			kind: "unreachable",
			code: "unreachable"
		};
	}
}
function cutoffFor(repo, lookbackMs) {
	if (!repo.backfillComplete || repo.completeStartedAt === null) return lookbackMs;
	return Math.max(lookbackMs, repo.completeStartedAt - DAY_MS);
}
async function readOwedCommits(attempt, repo) {
	for (const owed of listPullRequestsWithMoreCommits(attempt.db, repo.id)) for (let page = owed.nextPage;; page += 1) {
		if (attempt.limitedUntil !== null) return {
			kind: "rate_limited",
			until: attempt.limitedUntil
		};
		const active = getRepo(attempt.db, repo.id);
		if (!active || active.trackingState !== "active") return null;
		const reply = await attempt.session.get(`/repos/${active.slug}/pulls/${owed.number}/commits?per_page=100&page=${page}`);
		if (reply.kind === "rate_limited") return {
			kind: "rate_limited",
			until: reply.until
		};
		if (reply.kind === "no_credential") return {
			kind: "no_credential",
			failure: reply.failure
		};
		if (reply.kind === "unreachable") return {
			kind: "unreachable",
			code: "unreachable"
		};
		if (reply.kind !== "ok") break;
		const shas = CommitsBody.safeParse(reply.body);
		if (!shas.success) break;
		const remaining = reply.headers.get("x-ratelimit-remaining");
		const resetAt = Number(reply.headers.get("x-ratelimit-reset")) * 1e3;
		if (remaining !== null && Number(remaining) < 100 && resetAt > attempt.now()) {
			setGithubCooldown(attempt.db, resetAt);
			attempt.limitedUntil = resetAt;
		}
		const current = getRepo(attempt.db, repo.id);
		if (!current || current.trackingState !== "active") return null;
		if (current.slug !== active.slug) break;
		const complete = shas.data.length < 100;
		addPullRequestCommits(attempt.db, owed.nodeId, shas.data.map((entry) => entry.sha), complete, page);
		if (complete) break;
	}
	return null;
}
function nextPass(pass, page) {
	const oldest = page.nodes.at(-1);
	const reachedCutoff = oldest !== void 0 && Date.parse(oldest.updatedAt) < pass.cutoffAt;
	if (page.hasNext && !reachedCutoff) return {
		...pass,
		cursor: page.endCursor
	};
	if (pass.phase === "backfill" && pass.cursor !== null) return {
		...pass,
		phase: "catch_up",
		cutoffAt: Math.floor(pass.startedAt / 1e3) * 1e3,
		cursor: null
	};
	return null;
}
async function syncRepo(attempt, listed) {
	const { db, now, session } = attempt;
	let pass = beginGithubPass(db, listed, now(), cutoffFor(listed, attempt.lookbackMs));
	let restartedCursor = false;
	for (;;) {
		const repo = getRepo(db, listed.id);
		if (!repo || repo.trackingState !== "active") return { kind: "stopped" };
		const [owner = "", name = ""] = repo.slug.split("/");
		const reply = repo.nodeId ? await session.graphql(QUERY_BY_NODE, {
			id: repo.nodeId,
			after: pass.cursor
		}) : await session.graphql(QUERY_BY_SLUG, {
			owner,
			name,
			after: pass.cursor
		});
		if (reply.kind !== "ok") return outcomeOf(reply, session.via);
		const page = readPage(reply.body, now());
		switch (page.kind) {
			case "missing": return {
				kind: "inaccessible",
				reason: session.via === "app" ? "app_not_installed" : "not_found"
			};
			case "rate_limited": return {
				kind: "rate_limited",
				until: page.until
			};
			case "invalid_cursor":
				if (pass.cursor !== null) {
					if (!clearGithubCursor(db, repo.id, pass)) return { kind: "stopped" };
					if (!restartedCursor) {
						pass = {
							...pass,
							cursor: null
						};
						restartedCursor = true;
						continue;
					}
				}
				return {
					kind: "unreachable",
					code: "unexpected_answer"
				};
			case "unexpected": return {
				kind: "unreachable",
				code: "unexpected_answer"
			};
		}
		if (page.hasNext && (!page.endCursor || page.endCursor === pass.cursor)) return {
			kind: "unreachable",
			code: "unexpected_answer"
		};
		const next = nextPass(pass, page);
		const written = saveGithubPage(db, repo.id, {
			identity: page.identity,
			prs: page.nodes.flatMap((node) => toInput(repo.id, node, attempt.lookbackMs) ?? []),
			pass,
			next,
			finishedAt: now(),
			limitedUntil: page.limitedUntil
		});
		if (page.limitedUntil !== null) attempt.limitedUntil = page.limitedUntil;
		if (written === "stopped") return { kind: "stopped" };
		if (written === "identity_conflict") return {
			kind: "inaccessible",
			reason: "identity_conflict"
		};
		attempt.imported += written.inserted;
		attempt.seen += written.updated;
		attempt.pages += 1;
		if (!next) return await readOwedCommits(attempt, repo) ?? { kind: "complete" };
		if (attempt.limitedUntil !== null) return {
			kind: "rate_limited",
			until: attempt.limitedUntil
		};
		if (pass.phase !== next.phase) restartedCursor = false;
		pass = next;
	}
}
function formatWaitUntil(untilMs, nowMs, timezone) {
	const time = new Intl.DateTimeFormat("en-US", {
		hour: "numeric",
		minute: "2-digit",
		timeZone: timezone
	}).format(untilMs);
	return `${todayIn(untilMs, timezone) === todayIn(nowMs, timezone) ? "" : `${new Intl.DateTimeFormat("en-US", {
		month: "short",
		day: "numeric",
		timeZone: timezone
	}).format(untilMs)}, `}${time}`.replace(/[\u202f\u00a0]/g, " ");
}
var waitingMessage = (untilMs, nowMs, timezone) => `Waiting for GitHub rate limit until ${formatWaitUntil(untilMs, nowMs, timezone)}`;
var UNEXPECTED_ANSWER = "GitHub answered with something this app can’t read. Try again later.";
function createGithubAdapter(options) {
	const { net, auth, timezone } = options;
	async function refresh(context) {
		const { db, now, logger } = context;
		const repos = rotateGithubRepos(db, listActiveRepos(db));
		if (repos.length === 0) return {
			result: "skipped",
			message: "No repositories are being tracked."
		};
		const waitingUntil = githubCooldown(db);
		if (now() < waitingUntil) return partial(waitingMessage(waitingUntil, now(), timezone), "rate_limited");
		const waiting = (until, counts = {}) => {
			setGithubCooldown(db, until);
			return partial(waitingMessage(until, now(), timezone), "rate_limited", counts);
		};
		const noCredential = (failure, counts = {}) => failure.reason === "rate_limited" ? waiting(failure.until ?? now() + 6e4, counts) : noCredentialReport(failure, counts);
		const opened = await openSession(net, auth, now);
		if (!opened.ok) return noCredential(opened.failure);
		const today = todayIn(now(), timezone);
		const attempt = {
			db,
			now,
			session: opened.session,
			lookbackMs: utcBounds(lookbackStart(today), timezone).start,
			imported: 0,
			seen: 0,
			pages: 0,
			inaccessible: [],
			limitedUntil: null
		};
		let stop = null;
		for (const listed of repos) {
			if (attempt.limitedUntil !== null) {
				stop = {
					kind: "rate_limited",
					until: attempt.limitedUntil
				};
				break;
			}
			const repo = getRepo(db, listed.id);
			if (!repo || repo.trackingState !== "active") continue;
			const outcome = await syncRepo(attempt, repo);
			if (outcome.kind === "complete" || outcome.kind === "stopped") continue;
			if (outcome.kind === "inaccessible") {
				const [owner = "", name = ""] = repo.slug.split("/");
				setRepoAccess(db, repo.id, {
					state: "inaccessible",
					error: inaccessibleMessage(outcome.reason, owner, name)
				});
				attempt.inaccessible.push(repo.displayName);
			} else {
				stop = outcome;
				break;
			}
		}
		const counts = {
			imported: attempt.imported,
			duplicatesSkipped: attempt.seen
		};
		if (stop?.kind === "rate_limited") return waiting(stop.until, counts);
		if (stop?.kind === "no_credential") return noCredential(stop.failure, counts);
		if (stop?.kind === "unreachable") {
			if (stop.code === "unexpected_answer") logger.warn("github answered a page this app could not read", {
				source: "github",
				code: stop.code
			});
			const message = stop.code === "unexpected_answer" ? UNEXPECTED_ANSWER : NO_CREDENTIAL_MESSAGE.unreachable;
			return attempt.pages > 0 ? partial(message, stop.code, counts) : failed(message, stop.code);
		}
		if (attempt.inaccessible.length > 0) {
			const names = attempt.inaccessible.join(", ");
			return partial(attempt.inaccessible.length === 1 ? `${names} isn’t accessible with this GitHub sign-in. Check it on Sources.` : `${names} aren’t accessible with this GitHub sign-in. Check them on Sources.`, "inaccessible", counts);
		}
		return {
			result: "succeeded",
			adapterVersion: ADAPTER_VERSION$1,
			...counts
		};
	}
	return {
		id: "github",
		refresh
	};
}
function partial(message, errorCode, counts = {}) {
	return {
		result: "partial",
		status: "partial",
		errorCode,
		message,
		adapterVersion: ADAPTER_VERSION$1,
		...counts
	};
}
function failed(message, errorCode, counts = {}) {
	return {
		result: "failed",
		status: "failed",
		errorCode,
		errorDetail: message,
		message,
		adapterVersion: ADAPTER_VERSION$1,
		...counts
	};
}
function noCredentialReport(failure, counts = {}) {
	switch (failure.reason) {
		case "not_connected":
		case "needs_connect":
		case "needs_app": return {
			result: "skipped",
			message: failure.message
		};
		case "reconnect": return failed(failure.message, "reconnect_needed", counts);
		case "keychain_refused": return failed(failure.message, "keychain_refused", counts);
		case "unreachable": return failed(failure.message, "unreachable", counts);
		case "rate_limited": return partial(failure.message, "rate_limited", counts);
	}
}
// src/server/db/queries/paseo.js
function upsertPaseoAgents(db, agents, now) {
	let inserted = 0;
	let updated = 0;
	inTransaction(db, () => {
		const exists = db.prepare("SELECT 1 AS present FROM paseo_agent WHERE id = ?");
		const upsert = db.prepare(`INSERT INTO paseo_agent (id, title, provider, provider_session_id, parent_agent_id, workspace_id, workspace_label, cwd,
         background, archived_at, first_seen_at, last_seen_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET title = excluded.title, provider = excluded.provider,
         provider_session_id = excluded.provider_session_id, parent_agent_id = excluded.parent_agent_id,
         workspace_id = excluded.workspace_id, workspace_label = excluded.workspace_label, cwd = excluded.cwd,
         background = excluded.background, archived_at = excluded.archived_at, last_seen_at = excluded.last_seen_at`);
		for (const agent of agents) {
			if (exists.get(agent.id) === void 0) inserted += 1;
			else updated += 1;
			upsert.run(agent.id, agent.title, agent.provider, agent.providerSessionId, agent.parentAgentId, agent.workspaceId, agent.workspaceLabel, agent.cwd, agent.background ? 1 : 0, agent.archivedAt, now, now);
		}
	});
	return {
		inserted,
		updated
	};
}
function isBetter(a, b) {
	if (a.archived_at === null !== (b.archived_at === null)) return a.archived_at === null;
	if (a.last_seen_at !== b.last_seen_at) return a.last_seen_at > b.last_seen_at;
	return a.id < b.id;
}
function pickAgents(agents) {
	const best = /* @__PURE__ */ new Map();
	for (const agent of agents) {
		if (agent.provider_session_id === null || agent.provider === "other") continue;
		const key = `${agent.provider}\u0000${agent.provider_session_id}`;
		const current = best.get(key);
		if (current === void 0 || isBetter(agent, current)) best.set(key, agent);
	}
	return best;
}
function joinPaseoSessions(db) {
	return inTransaction(db, () => {
		const chosen = pickAgents(db.prepare(`SELECT id, title, provider, provider_session_id, parent_agent_id, workspace_label, archived_at, last_seen_at
           FROM paseo_agent`).all());
		const sessions = db.prepare(`SELECT id, provider, provider_session_id, kind, parent_session_id, parent_basis, native_kind, recorded_name,
                name_source, paseo_agent_id, workspace_label
           FROM session`).all();
		const agentOf = /* @__PURE__ */ new Map();
		const sessionOfAgent = /* @__PURE__ */ new Map();
		for (const session of sessions) {
			const agent = chosen.get(`${session.provider}\u0000${session.provider_session_id}`);
			if (agent === void 0) continue;
			agentOf.set(session.id, agent);
			sessionOfAgent.set(agent.id, session.id);
		}
		const result = {
			mapped: 0,
			named: 0,
			parented: 0,
			parentUnmapped: 0
		};
		const setMapping = db.prepare("UPDATE session SET paseo_agent_id = ?, workspace_label = COALESCE(?, workspace_label) WHERE id = ?");
		const setName = db.prepare("UPDATE session SET recorded_name = ?, name_source = 'paseo' WHERE id = ?");
		const setParent = db.prepare("UPDATE session SET kind = 'child', parent_session_id = ?, parent_basis = 'paseo', native_kind = 'paseo' WHERE id = ?");
		const setUnknown = db.prepare("UPDATE session SET kind = 'unknown', native_kind = 'paseo' WHERE id = ?");
		const parentOf = new Map(sessions.map((session) => [session.id, session.parent_session_id]));
		const reaches = (from, target) => {
			const seen = /* @__PURE__ */ new Set();
			for (let at = from; at != null && !seen.has(at);) {
				if (at === target) return true;
				seen.add(at);
				at = parentOf.get(at);
			}
			return false;
		};
		for (const session of sessions) {
			const agent = agentOf.get(session.id);
			if (agent === void 0) continue;
			if (session.paseo_agent_id !== agent.id || agent.workspace_label !== null && session.workspace_label !== agent.workspace_label) setMapping.run(agent.id, agent.workspace_label, session.id);
			result.mapped += 1;
			const title = agent.title?.trim() ?? "";
			if (title !== "" && session.name_source !== "provider_title" && (session.recorded_name !== title || session.name_source !== "paseo")) {
				setName.run(title, session.id);
				result.named += 1;
			}
			if (agent.parent_agent_id === null || session.parent_basis === "native") continue;
			const parentSession = sessionOfAgent.get(agent.parent_agent_id);
			if (parentSession !== void 0 && parentSession !== session.id && !reaches(parentSession, session.id)) {
				if (session.parent_session_id !== parentSession || session.parent_basis !== "paseo") {
					setParent.run(parentSession, session.id);
					parentOf.set(session.id, parentSession);
				}
				result.parented += 1;
			} else {
				if ((session.kind === "root" || session.kind === "unknown" && session.native_kind === null) && session.parent_session_id === null) setUnknown.run(session.id);
				result.parentUnmapped += 1;
			}
		}
		return result;
	});
}
function readPaseoCounts(db) {
	const row = db.prepare(`SELECT COUNT(*) AS agents,
              COALESCE(SUM(CASE WHEN EXISTS (SELECT 1 FROM session s WHERE s.paseo_agent_id = a.id) THEN 1 ELSE 0 END), 0) AS mapped,
              COALESCE(SUM(CASE WHEN a.archived_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS archived,
              MIN(a.first_seen_at) AS first_seen_at
         FROM paseo_agent a`).get();
	const parentUnmapped = db.prepare("SELECT COUNT(*) AS n FROM session WHERE kind = 'unknown' AND native_kind = 'paseo' AND parent_session_id IS NULL").get().n;
	return {
		agents: row.agents,
		mapped: row.mapped,
		unmapped: row.agents - row.mapped,
		archived: row.archived,
		parentUnmapped,
		firstSeenAt: row.first_seen_at
	};
}
// src/server/collectors/paseo/agents.js
var PARENT_LABEL$1 = "paseo.parent-agent-id";
function normaliseProvider(provider) {
	if (provider === "antigravity") return "antigravity";
	const name = provider.split("/")[0]?.trim().toLowerCase() ?? "";
	if (name.startsWith("codex")) return "codex";
	if (name.startsWith("claude")) return "claude";
	return "other";
}
function text$2(value) {
	const trimmed = value?.trim() ?? "";
	return trimmed === "" ? null : trimmed;
}
__name(text$2, "text");
function archivedAt(value, fallback) {
	if (value === null || value === void 0 || value === "") return null;
	const parsed = Date.parse(value);
	return Number.isNaN(parsed) ? fallback : parsed;
}
function toAgentInput(entry, now) {
	const { agent, project } = entry;
	const provider = normaliseProvider(agent.provider);
	const runtimeMatches = agent.runtimeInfo?.provider === void 0 || agent.runtimeInfo.provider === null || agent.runtimeInfo.provider === agent.provider;
	const rawSessionId = text$2(agent.runtimeInfo?.sessionId);
	const providerSessionId = provider === "antigravity" ? runtimeMatches ? antigravityConversationId(agent.runtimeInfo?.sessionId) : null : provider === "other" || rawSessionId?.startsWith("plugin:") ? null : rawSessionId;
	return {
		id: agent.id,
		title: text$2(agent.title),
		provider,
		providerSessionId,
		parentAgentId: text$2(agent.labels?.[PARENT_LABEL$1]),
		workspaceId: text$2(agent.workspaceId),
		workspaceLabel: text$2(project?.workspaceName),
		cwd: text$2(agent.cwd),
		background: false,
		archivedAt: archivedAt(agent.archivedAt, now)
	};
}
var PAGE_SIZE = 200;
var MAX_PAGES = 100;
async function listAgents(client, includeArchived, now) {
	const byId = /* @__PURE__ */ new Map();
	const cursors = /* @__PURE__ */ new Set();
	let cursor;
	let truncated = false;
	for (let page = 0;; page++) {
		if (page === MAX_PAGES) {
			truncated = true;
			break;
		}
		const result = await client.agents.list({
			includeBackground: true,
			filter: {
				includeBackground: true,
				includeArchived
			},
			page: {
				limit: PAGE_SIZE,
				...cursor === void 0 ? {} : { cursor }
			}
		});
		for (const entry of result.entries) byId.set(entry.agent.id, toAgentInput(entry, now));
		const next = result.pageInfo.nextCursor;
		if (!result.pageInfo.hasMore || next === null || next === "" || cursors.has(next)) break;
		cursors.add(next);
		cursor = next;
	}
	return {
		agents: [...byId.values()],
		truncated
	};
}
// src/server/collectors/paseo/errors.js
function codeOf$1(error) {
	for (const carrier of [error, error?.cause]) {
		const code = carrier?.code;
		if (typeof code === "string" && /^[A-Z][A-Z0-9_]{2,}$/.test(code)) return code;
	}
	return null;
}
__name(codeOf$1, "codeOf");
var messageOf = (error) => error instanceof Error ? error.message : "";
function isPasswordError$1(error) {
	return error instanceof Error && error.name === "DaemonAuthenticationError" || /password/i.test(messageOf(error));
}
__name(isPasswordError$1, "isPasswordError");
var isTimeout = (error) => /timed out/i.test(messageOf(error));
function connectFailure(error) {
	if (isPasswordError$1(error)) return { kind: "needspassword" };
	const code = codeOf$1(error);
	if (code === "ECONNREFUSED") return { kind: "notrunning" };
	if (code !== null) return {
		kind: "failed",
		code: code.toLowerCase()
	};
	if (isTimeout(error)) return {
		kind: "failed",
		code: "connect_timeout"
	};
	if (/^Transport (closed|error)|before connect/i.test(messageOf(error))) return { kind: "notrunning" };
	return {
		kind: "failed",
		code: "connect_failed"
	};
}
function listFailure(error) {
	if (isPasswordError$1(error)) return { kind: "needspassword" };
	const code = codeOf$1(error);
	if (code !== null) return {
		kind: "failed",
		code: code.toLowerCase()
	};
	return {
		kind: "failed",
		code: isTimeout(error) ? "request_timeout" : "list_failed"
	};
}
var isConnectionTrouble = (error) => isPasswordError$1(error) || isTimeout(error) || /connection|transport|closed|timeout/i.test(`${codeOf$1(error) ?? ""} ${messageOf(error)}`);
// src/server/collectors/paseo/liveTransport.js
var LIVE_CAPABILITIES = { binary_chunking_v1: false };
var isRecord$1 = /* @__PURE__ */ __name((value) => typeof value === "object" && value !== null && !Array.isArray(value), "isRecord");
var PASSWORD_CLOSE_REASONS = /* @__PURE__ */ new Set(["Password required", "Incorrect password"]);
function normalisedClose(event) {
	const record = isRecord$1(event) ? event : {};
	const raw = typeof event === "number" ? event : record.code;
	const reason = PASSWORD_CLOSE_REASONS.has(record.reason) ? record.reason : "";
	return typeof raw === "number" && Number.isFinite(raw) ? {
		code: raw,
		reason
	} : { reason };
}
function normalisedError(event) {
	const code = event?.code;
	const error = /* @__PURE__ */ new Error("Transport error");
	return typeof code === "string" && /^[A-Z][A-Z0-9_]{2,}$/.test(code) ? Object.assign(error, { code }) : error;
}
var KEPT_FEATURES = [
	"backgroundWorkspaces",
	"ownedSubscriptions",
	"workspaceMultiplicity"
];
function serverInfoFrame(payload) {
	const { serverId, features } = payload;
	if (typeof serverId !== "string" || serverId.trim().length === 0) return void 0;
	const kept = {};
	if (isRecord$1(features)) {
		for (const name of KEPT_FEATURES) if (features[name] === true) kept[name] = true;
	}
	return JSON.stringify({
		type: "session",
		message: {
			type: "status",
			payload: {
				status: "server_info",
				serverId,
				features: kept
			}
		}
	});
}
function outgoing(frame) {
	if (typeof frame !== "string") return void 0;
	try {
		const parsed = JSON.parse(frame);
		if (!isRecord$1(parsed)) return void 0;
		if (parsed.type === "hello" || parsed.type === "ping") return {};
		if (parsed.type !== "session" || !isRecord$1(parsed.message)) return void 0;
		const { type, requestId, subscribe } = parsed.message;
		return type === "fetch_agents_request" && typeof requestId === "string" && subscribe === void 0 ? { requestId } : void 0;
	} catch {
		return;
	}
}
function allowlistTransport(factory) {
	return (options) => {
		const transport = factory(options);
		const open = /* @__PURE__ */ new Set();
		const admit = (data) => {
			if (typeof data !== "string") return void 0;
			let parsed;
			try {
				parsed = JSON.parse(data);
			} catch {
				return;
			}
			if (!isRecord$1(parsed)) return void 0;
			if (parsed.type === "pong" || parsed.type === "hello.rejected") return data;
			if (parsed.type !== "session" || !isRecord$1(parsed.message)) return void 0;
			const { type, payload } = parsed.message;
			if (type === "status") return isRecord$1(payload) && payload.status === "server_info" ? serverInfoFrame(payload) : void 0;
			if (type !== "fetch_agents_response" && type !== "rpc_error") return void 0;
			const requestId = isRecord$1(payload) ? payload.requestId : void 0;
			if (typeof requestId !== "string" || !open.has(requestId)) return void 0;
			open.delete(requestId);
			return data;
		};
		return new Proxy(transport, { get(target, property) {
			if (property === "send") return (data) => {
				const frame = outgoing(data);
				if (frame === void 0) return;
				if (frame.requestId !== void 0) open.add(frame.requestId);
				return target.send(data);
			};
			if (property === "onMessage") return (handler) => target.onMessage((data, isBinary) => {
				const frame = admit(data);
				if (frame !== void 0) handler(frame, isBinary);
			});
			if (property === "onClose") return (handler) => target.onClose((event) => handler(normalisedClose(event)));
			if (property === "onError") return (handler) => target.onError((event) => handler(normalisedError(event)));
			const value = Reflect.get(target, property, target);
			return typeof value === "function" ? value.bind(target) : value;
		} });
	};
}
var CONNECT_TIMEOUT_MS = 8e3;
async function createSdkClient(url) {
	let sdk;
	try {
		sdk = await import("../../../vendor/paseo.js");
	} catch (cause) {
		throw Object.assign(new Error("The Paseo SDK could not be loaded", { cause }), { code: "SDK_UNAVAILABLE" });
	}
	return sdk.createPaseoClient({
		url,
		reconnect: { enabled: false },
		connectTimeoutMs: CONNECT_TIMEOUT_MS
	});
}
var openPaseoClient = (url) => createSdkClient(url);
var SILENT_LOGGER = {
	debug: () => void 0,
	info: () => void 0,
	warn: () => void 0,
	error: () => void 0
};
async function createSdkLiveClient(url, transportFor) {
	let sdk;
	let transportFactory;
	try {
		sdk = await import("../../../vendor/daemon-client.js");
		transportFactory = transportFor ? transportFor(url) : (await import("../../../vendor/paseo-node.js")).createHostTransportFactory(url);
	} catch (cause) {
		throw Object.assign(new Error("The Paseo SDK could not be loaded", { cause }), { code: "SDK_UNAVAILABLE" });
	}
	const client = new sdk.DaemonClient({
		url,
		clientId: `paseo-sdk-${randomUUID()}`,
		clientType: "cli",
		reconnect: { enabled: false },
		connectTimeoutMs: CONNECT_TIMEOUT_MS,
		logger: SILENT_LOGGER,
		transportFactory: allowlistTransport(transportFactory),
		capabilities: LIVE_CAPABILITIES
	});
	return {
		connect: () => client.connect(),
		close: () => client.close(),
		getConnectionState: () => client.getConnectionState(),
		agents: { list: (options) => client.fetchAgents(options) }
	};
}
var createPaseoLiveOpen = (transportFor) => (url) => createSdkLiveClient(url, transportFor);
var openPaseoLiveClient = createPaseoLiveOpen();
// src/server/collectors/paseo/index.js
var ADAPTER_VERSION = "paseo-agents/1";
function createPaseoAdapter(options = {}) {
	const url = options.url ?? "ws://127.0.0.1:6767/ws";
	const open = options.open ?? openPaseoClient;
	return {
		id: "paseo",
		refresh: (context) => refreshPaseo(context, url, open)
	};
}
async function readListing(client, now) {
	try {
		return await listAgents(client, true, now);
	} catch (error) {
		if (isConnectionTrouble(error)) throw error;
		return await listAgents(client, false, now);
	}
}
async function attempt(context, url, open) {
	let client;
	try {
		try {
			client = await open(url);
			await client.connect();
		} catch (error) {
			return connectFailure(error);
		}
		let listing;
		try {
			listing = await readListing(client, context.now());
		} catch (error) {
			return listFailure(error);
		}
		try {
			upsertPaseoAgents(context.db, listing.agents, context.now());
		} catch {
			return {
				kind: "failed",
				code: "store_failed"
			};
		}
		return {
			kind: "listed",
			listing
		};
	} finally {
		try {
			await client?.close();
		} catch {}
	}
}
function join$1(context) {
	try {
		return joinPaseoSessions(context.db);
	} catch {
		context.logger.error("paseo join failed", {
			source: "paseo",
			code: "join_failed"
		});
		return null;
	}
}
__name(join$1, "join");
var plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
function snapshotNote(context) {
	return readPaseoCounts(context.db).agents > 0 ? " Names and parents come from its last snapshot." : "";
}
function failedReport(url, code) {
	const detail = "Paseo’s agent list couldn’t be read. Anything already read stays. Retry.";
	return {
		result: "failed",
		status: "failed",
		location: url,
		errorCode: code,
		errorDetail: detail,
		message: detail
	};
}
function stateReport(context, url, status) {
	let note;
	try {
		note = snapshotNote(context);
		recordDiscovery(context.db, {
			sourceId: "paseo",
			status,
			location: url
		});
	} catch {
		context.logger.error("paseo state not recorded", {
			source: "paseo",
			code: "store_failed"
		});
		return failedReport(url, "store_failed");
	}
	context.logger.debug("paseo not usable", {
		source: "paseo",
		status
	});
	return {
		result: "skipped",
		message: status === "notrunning" ? `Paseo isn’t running on this machine.${note}` : `Paseo is asking for a password, which this dashboard doesn’t support.${note}`
	};
}
async function refreshPaseo(context, url, open) {
	const outcome = await attempt(context, url, open);
	const joined = join$1(context);
	switch (outcome.kind) {
		case "notrunning":
		case "needspassword": return stateReport(context, url, outcome.kind);
		case "failed":
			context.logger.warn("paseo attempt failed", {
				source: "paseo",
				code: outcome.code
			});
			return failedReport(url, outcome.code);
		case "listed": {
			if (joined === null) return failedReport(url, "join_failed");
			const { agents, truncated } = outcome.listing;
			context.logger.info("paseo refreshed", {
				source: "paseo",
				listed: agents.length,
				mapped: joined.mapped,
				named: joined.named,
				parented: joined.parented,
				parentUnmapped: joined.parentUnmapped,
				truncated
			});
			const read = `Read ${plural(agents.length, "Paseo agent", "Paseo agents")}; ${plural(joined.mapped, "session", "sessions")} matched.`;
			return {
				result: truncated ? "partial" : "succeeded",
				status: truncated ? "partial" : "ok",
				location: url,
				adapterVersion: ADAPTER_VERSION,
				message: truncated ? `${read} Paseo lists more agents than one refresh reads.` : read
			};
		}
	}
}
// src/server/collectors/paseo/liveAgent.js
var PARENT_LABEL = "paseo.parent-agent-id";
var record = (value) => value !== null && typeof value === "object" && !Array.isArray(value) ? value : null;
var isAbsent = (value) => value === void 0 || value === null;
function text$1(value) {
	if (typeof value !== "string") return null;
	const trimmed = value.trim();
	return trimmed === "" ? null : trimmed;
}
__name(text$1, "text");
function liveProvider(provider) {
	return normaliseProvider(provider);
}
var MODEL_ID = /^[a-z0-9][a-z0-9._/-]{0,79}$/i;
var THINKING_OPTIONS = /* @__PURE__ */ new Set([
	"minimal",
	"low",
	"medium",
	"high",
	"xhigh"
]);
function time(value, now) {
	if (typeof value !== "string" || value === "") return null;
	return liveTime(Date.parse(value), now);
}
function readLiveAgent(entry, now) {
	const holder = record(entry);
	const agent = record(holder?.agent);
	const id = fits(text$1(agent?.id), 256);
	if (!agent || id === null) return null;
	const labels = record(agent.labels);
	const permissions = Array.isArray(agent.pendingPermissions) ? agent.pendingPermissions : [];
	const first = permissions.length > 0 ? record(permissions[0]) : null;
	const createdAt = time(agent.createdAt, now);
	const runtime = record(agent.runtimeInfo);
	const runtimeSessionId = runtime?.sessionId;
	const sessionId = fits(text$1(runtimeSessionId), 256);
	const provider = clipped(text$1(agent.provider), 1e3) ?? "";
	const antigravity = provider === "antigravity";
	const runtimeMatches = runtime?.provider === void 0 || runtime.provider === null || runtime.provider === provider;
	const model = antigravity ? text$1(runtimeMatches ? runtime?.model : null) ?? text$1(agent.model) : null;
	const effectiveThinking = runtime?.thinkingOptionId === void 0 ? agent.effectiveThinkingOptionId : runtime.thinkingOptionId;
	const thinking = antigravity ? text$1(runtimeMatches && effectiveThinking !== void 0 ? effectiveThinking : agent.thinkingOptionId) : null;
	const turn = record(agent.activeTurn);
	const backgroundCount = record(agent.backgroundWork)?.count;
	const status = clipped(text$1(agent.status), MAX_LIVE_TITLE_CHARS);
	const reportsEmptyThread = (status === "idle" || status === "closed" || status === "initializing") && agent.lastUserMessageAt === null && agent.persistence === null && (agent.runtimeInfo === void 0 || runtimeSessionId === null) && isAbsent(agent.activeTurn) && (agent.backgroundWork === void 0 || backgroundCount === 0) && (agent.pendingPermissions === void 0 || Array.isArray(agent.pendingPermissions) && permissions.length === 0) && (agent.requiresAttention === void 0 || agent.requiresAttention === false) && isAbsent(agent.attentionReason) && isAbsent(agent.attentionTimestamp) && (agent.providerUnavailable === void 0 || agent.providerUnavailable === false);
	return {
		id,
		provider,
		...model !== null && MODEL_ID.test(model) && { model },
		...thinking !== null && THINKING_OPTIONS.has(thinking) && { thinking },
		cwd: fits(text$1(agent.cwd), MAX_LIVE_PATH_CHARS),
		title: clipped(text$1(agent.title), MAX_LIVE_TITLE_CHARS),
		workspaceName: clipped(text$1(record(holder?.project)?.workspaceName), MAX_LIVE_TITLE_CHARS),
		parentAgentId: fits(text$1(labels?.[PARENT_LABEL]), 256),
		sessionId: antigravity ? runtimeMatches ? antigravityConversationId(sessionId) : null : sessionId,
		status: status ?? "idle",
		reportsEmptyThread,
		hasActiveTurn: turn !== null,
		turnStartedAt: time(turn?.startedAt, now),
		backgroundWorkActive: typeof backgroundCount === "number" && Number.isInteger(backgroundCount) && backgroundCount > 0,
		pendingPermissionKind: permissions.length === 0 ? null : text$1(first?.kind) ?? "other",
		requiresAttention: typeof agent.requiresAttention === "boolean" ? agent.requiresAttention : void 0,
		attentionReason: text$1(agent.attentionReason),
		attentionAt: time(agent.attentionTimestamp, now),
		updatedAt: time(agent.updatedAt, now) ?? createdAt ?? now,
		createdAt,
		archived: agent.archivedAt !== null && agent.archivedAt !== void 0 && agent.archivedAt !== "",
		providerUnavailable: agent.providerUnavailable === true
	};
}
var LIVE_ATTENTION_PAGE_LIMIT = 60;
var LIVE_POLL_MS = 2e3;
var LIVE_LIST_TIMEOUT_MS = 5e3;
var RETRY_BASE_MS = 1e3;
var RETRY_MAX_MS = 3e4;
var PASSWORD_RETRY_MS = 6e4;
var LOGGABLE_CODES = /* @__PURE__ */ new Set([
	"connect_failed",
	"connect_timeout",
	"connection_lost",
	"list_failed",
	"list_timeout",
	"request_timeout",
	"sdk_unavailable",
	"daemon_connection_lost",
	"daemon_request_timeout",
	"econnaborted",
	"econnreset",
	"ehostunreach",
	"enetunreach",
	"enotfound",
	"epipe",
	"etimedout"
]);
var loggableCode = (code) => code !== void 0 && LOGGABLE_CODES.has(code) ? code : "failed";
var ABORTED = Symbol("aborted");
var TIMED_OUT = Symbol("timed out");
function untilAborted(work, signal) {
	return new Promise((resolve, reject) => {
		if (signal.aborted) return reject(ABORTED);
		const onAbort = () => reject(ABORTED);
		signal.addEventListener("abort", onAbort, { once: true });
		let pending;
		try {
			pending = work();
		} catch (error) {
			signal.removeEventListener("abort", onAbort);
			return reject(error);
		}
		pending.then((value) => {
			signal.removeEventListener("abort", onAbort);
			resolve(value);
		}, (error) => {
			signal.removeEventListener("abort", onAbort);
			reject(error);
		});
	});
}
function retryDelay(failures, random, password) {
	const base = Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.max(0, failures - 1));
	const jittered = Math.round(base * (1 - .2 * random));
	return password ? Math.max(PASSWORD_RETRY_MS, jittered) : jittered;
}
function createPaseoLiveFeed(options) {
	const { url, open, now, logger } = options;
	const sleep = options.sleep ?? abortableSleep;
	const random = options.random ?? Math.random;
	let status = "stopped";
	let agents = /* @__PURE__ */ new Map();
	let truncated = false;
	let controller = null;
	let loop = Promise.resolve();
	let ready = Promise.resolve();
	let settle = () => void 0;
	let lastLogged = null;
	const setStatus = (next, code) => {
		status = next;
		if (next !== "starting" && next !== "live") {
			agents = /* @__PURE__ */ new Map();
			truncated = false;
		}
		settle();
		const logged = loggableCode(code);
		const key = `${next}:${logged}`;
		if (key === lastLogged) return;
		lastLogged = key;
		if (next === "live") return;
		if (next === "failed") logger.warn("paseo live feed failed", {
			source: "paseo_live",
			code: logged
		});
		else logger.info("paseo live feed not usable", {
			source: "paseo_live",
			status: next
		});
	};
	const replace = (listed) => {
		const next = /* @__PURE__ */ new Map();
		for (const entry of listed.entries) {
			const agent = readLiveAgent(entry, now());
			if (agent && !agent.archived) next.set(agent.id, agent);
		}
		agents = next;
		truncated = listed.pageInfo.hasMore;
	};
	async function listWithDeadline(client, signal, attentionOnly = false) {
		const deadline = new AbortController();
		try {
			const outcome = await untilAborted(() => Promise.race([client.agents.list({
				includeBackground: true,
				filter: {
					includeBackground: true,
					includeArchived: false,
					...attentionOnly && { requiresAttention: true }
				},
				sort: [{
					key: "status_priority",
					direction: "asc"
				}, {
					key: "updated_at",
					direction: "desc"
				}],
				page: { limit: attentionOnly ? LIVE_ATTENTION_PAGE_LIMIT : 200 }
			}), sleep(LIVE_LIST_TIMEOUT_MS, deadline.signal).then(() => TIMED_OUT)]), signal);
			if (outcome === TIMED_OUT) throw TIMED_OUT;
			return outcome;
		} finally {
			deadline.abort();
		}
	}
	function listingFailure(error, client) {
		const failure = error === TIMED_OUT ? {
			kind: "failed",
			code: "list_timeout"
		} : listFailure(error);
		if (failure.kind === "failed" && client.getConnectionState().status !== "connected") return {
			kind: "failed",
			code: "connection_lost"
		};
		return failure;
	}
	async function session(signal) {
		let client;
		let live = false;
		const ended = (failure) => ({
			live,
			failure
		});
		const fail = (failure) => {
			if (!signal.aborted) setStatus(failure.kind, failure.kind === "failed" ? failure.code : void 0);
			return ended(failure);
		};
		try {
			try {
				client = await untilAborted(async () => await open(url), signal);
				const connecting = client;
				await untilAborted(() => connecting.connect(), signal);
			} catch (error) {
				return error === ABORTED ? ended(null) : fail(connectFailure(error));
			}
			const connected = client;
			let canListAttention = true;
			for (;;) {
				if (connected.getConnectionState().status !== "connected") return fail({
					kind: "failed",
					code: "connection_lost"
				});
				try {
					let listed = await listWithDeadline(connected, signal);
					if (listed.pageInfo.hasMore && canListAttention) try {
						const attention = await listWithDeadline(connected, signal, true);
						listed = {
							...listed,
							entries: [...listed.entries, ...attention.entries]
						};
					} catch (error) {
						if (error === ABORTED) throw error;
						if (error === TIMED_OUT) canListAttention = false;
					}
					if (signal.aborted) return ended(null);
					replace(listed);
				} catch (error) {
					return error === ABORTED ? ended(null) : fail(listingFailure(error, connected));
				}
				if (!live) {
					live = true;
					setStatus("live");
					logger.info("paseo live feed connected", { source: "paseo_live" });
				}
				await sleep(LIVE_POLL_MS, signal);
				if (signal.aborted) return ended(null);
			}
		} finally {
			try {
				await client?.close();
			} catch {}
		}
	}
	async function run(signal) {
		let failures = 0;
		while (!signal.aborted) {
			const ended = await session(signal);
			if (signal.aborted) return;
			failures = ended.live ? 1 : failures + 1;
			await sleep(retryDelay(failures, random(), ended.failure?.kind === "needspassword"), signal);
		}
	}
	return {
		start() {
			if (controller) return;
			const own = new AbortController();
			controller = own;
			status = "starting";
			agents = /* @__PURE__ */ new Map();
			truncated = false;
			lastLogged = null;
			ready = new Promise((resolve) => {
				settle = resolve;
			});
			loop = run(own.signal).catch(() => void 0);
		},
		async stop() {
			const own = controller;
			if (!own) return;
			controller = null;
			own.abort();
			settle();
			await loop;
			if (controller === null) {
				status = "stopped";
				agents = /* @__PURE__ */ new Map();
				truncated = false;
			}
		},
		ready: () => ready,
		status: () => status,
		read: () => ({
			agents: [...agents.values()],
			truncated
		})
	};
}
// src/server/lib/diskFull.js
var DISK_FULL_IMPORT_MESSAGE = "Not enough disk space to import";
var SQLITE_FULL = 13;
var FULL_WORDS = /database or disk is full|SQLITE_FULL|no space left on device|ENOSPC/i;
function isDiskFull(error) {
	const seen = /* @__PURE__ */ new Set();
	let current = error;
	while (current && typeof current === "object" && !seen.has(current)) {
		seen.add(current);
		const { code, errcode, errstr, message, cause } = current;
		if (code === "ENOSPC" || code === "SQLITE_FULL") return true;
		if (typeof errcode === "number" && (errcode & 255) === SQLITE_FULL) return true;
		if (typeof errstr === "string" && FULL_WORDS.test(errstr)) return true;
		if (typeof message === "string" && FULL_WORDS.test(message)) return true;
		current = cause;
	}
	return false;
}
// src/server/collectors/types.js
var REFRESH_STAGES = [
	[
		"codex",
		"claude",
		"antigravity"
	],
	["paseo"],
	["github"],
	["chatgpt_account"]
];
REFRESH_STAGES.flat();
// src/server/collectors/runner.js
var NO_ADAPTER = "This source can’t be refreshed yet.";
function progressMessage({ done, total }) {
	return `Importing ${done} of ${total} ${total === 1 ? "file" : "files"}`;
}
var UNEXPECTED = "The refresh stopped unexpectedly. Already-imported history is unaffected.";
function runStateOf(sources, linkRebuildFailed = false) {
	const attempted = Object.values(sources).map((entry) => entry.state).filter((state) => state !== "skipped");
	if (linkRebuildFailed) attempted.push("failed");
	if (attempted.length === 0 || attempted.every((state) => state === "succeeded")) return "succeeded";
	if (attempted.every((state) => state === "failed")) return "failed";
	return "partial";
}
var DEFAULT_STATUS = {
	succeeded: "ok",
	partial: "partial",
	failed: "failed"
};
function entryFor(report) {
	if (report.result === "skipped") return {
		state: "skipped",
		...report.message ? { message: report.message } : {}
	};
	const message = report.message ?? (report.result === "failed" ? report.errorDetail : null) ?? null;
	return {
		state: report.result,
		...report.imported !== void 0 ? { imported: report.imported } : {},
		...report.duplicatesSkipped !== void 0 ? { duplicatesSkipped: report.duplicatesSkipped } : {},
		...report.unreadable !== void 0 ? { unreadable: report.unreadable } : {},
		...message ? { message } : {}
	};
}
function createRunner(deps) {
	const { db, now, logger } = deps;
	const adapters = new Map(deps.adapters.map((adapter) => [adapter.id, adapter]));
	const rebuildLinks = deps.afterSources?.some((step) => "rebuild" in step) ?? false;
	let current = null;
	function record(sourceId, report) {
		if (report.result === "skipped") return entryFor(report);
		try {
			recordAttempt(db, {
				sourceId,
				result: report.result,
				at: now(),
				status: report.status ?? DEFAULT_STATUS[report.result],
				location: report.location ?? null,
				oldestEventAt: report.oldestEventAt ?? null,
				unreadable: report.unreadable ?? 0,
				unsupported: report.unsupported ?? 0,
				errorCode: report.errorCode ?? null,
				errorDetail: report.errorDetail ?? null,
				adapterVersion: report.adapterVersion ?? null
			});
		} catch (error) {
			logger.error("could not record a source attempt", {
				source: sourceId,
				code: "record",
				error
			});
			return {
				state: "failed",
				message: isDiskFull(error) ? DISK_FULL_IMPORT_MESSAGE : UNEXPECTED
			};
		}
		return entryFor(report);
	}
	async function attempt(runId, sourceId, sources) {
		const adapter = adapters.get(sourceId);
		if (!adapter) return;
		sources[sourceId] = { state: "running" };
		updateRunSources(db, runId, sources);
		let attempting = true;
		let lastWrite = Number.NEGATIVE_INFINITY;
		const progress = (value) => {
			const at = performance.now();
			if (!attempting || at - lastWrite < 250) return;
			lastWrite = at;
			try {
				sources[sourceId] = {
					state: "running",
					message: progressMessage(value)
				};
				updateRunSources(db, runId, sources);
			} catch (error) {
				logger.warn("could not save import progress", {
					source: sourceId,
					code: "progress",
					error
				});
			}
		};
		let report;
		try {
			report = await adapter.refresh({
				db,
				now,
				logger,
				progress
			});
		} catch (error) {
			const full = isDiskFull(error);
			logger.error(full ? "the disk is full during a refresh" : "a source adapter threw", {
				source: sourceId,
				code: full ? "disk_full" : "adapter",
				error
			});
			const sentence = full ? DISK_FULL_IMPORT_MESSAGE : UNEXPECTED;
			report = {
				result: "failed",
				errorCode: full ? "disk_full" : "unexpected_error",
				errorDetail: sentence,
				message: sentence
			};
		}
		attempting = false;
		sources[sourceId] = record(sourceId, report);
		updateRunSources(db, runId, sources);
	}
	async function runSteps(steps, when, runId) {
		let linkRebuildFailed = false;
		for (const step of steps ?? []) try {
			if ("rebuild" in step) {
				if (readLinkHealth(db).state === "fresh") recordLinkRebuildResult(db, runId, null);
				else step.rebuild(runId);
			} else await step.run();
		} catch (error) {
			logger.error(`a step ${when} the sources failed`, {
				source: "refresh",
				step: step.name,
				error
			});
			if ("rebuild" in step) {
				recordLinkRebuildResult(db, runId, "failed");
				linkRebuildFailed = true;
			}
		}
		return linkRebuildFailed;
	}
	async function execute(runId, stages, sources) {
		await runSteps(deps.beforeSources, "before", runId);
		for (const stage of stages) {
			const rejected = (await Promise.allSettled(stage.map((sourceId) => attempt(runId, sourceId, sources)))).find((result) => result.status === "rejected");
			if (rejected) throw rejected.reason;
		}
		const linkRebuildFailed = await runSteps(deps.afterSources, "after", runId);
		finishRun(db, runId, {
			state: runStateOf(sources, linkRebuildFailed),
			finishedAt: now(),
			sources
		});
	}
	return {
		start({ trigger, sources: requested }) {
			const running = getRunningRun(db);
			if (running) return {
				started: false,
				runId: running.id
			};
			const wanted = new Set(requested ?? REFRESH_STAGES.flat());
			const stages = REFRESH_STAGES.map((stage) => stage.filter((id) => wanted.has(id))).filter((stage) => stage.length > 0).map((stage) => [...stage]);
			const sources = {};
			for (const id of stages.flat()) sources[id] = adapters.has(id) ? { state: "queued" } : {
				state: "skipped",
				message: NO_ADAPTER
			};
			const runId = createRun(db, {
				trigger,
				startedAt: now(),
				sources,
				rebuildLinks
			});
			const run = getRun(db, runId);
			const task = execute(runId, stages, sources).catch((error) => {
				const full = isDiskFull(error);
				logger.error("a refresh run broke", {
					source: "refresh",
					code: full ? "disk_full" : "run",
					error
				});
				try {
					for (const id of Object.keys(sources)) {
						const entry = sources[id];
						if (entry?.state === "queued" || entry?.state === "running") sources[id] = {
							state: "failed",
							message: full ? DISK_FULL_IMPORT_MESSAGE : UNEXPECTED
						};
					}
					if (rebuildLinks) recordLinkRebuildResult(db, runId, "interrupted");
					finishRun(db, runId, {
						state: "failed",
						finishedAt: now(),
						sources
					});
				} catch {}
			}).finally(() => {
				if (current === task) current = null;
			});
			current = task;
			return {
				started: true,
				run
			};
		},
		idle: async () => {
			while (current) await current;
		}
	};
}
// src/server/db/migrate.js
var MIGRATIONS_DIR = join(globalThis.process.getBuiltinModule("node:path").join(import.meta.dirname, "../db"), "migrations");
var FILE_PATTERN = /^(\d{3})_[a-z0-9_]+\.sql$/;
var MigrationError = class extends Error {
	file;
	version;
	constructor(message, file, version, options) {
		super(message, options);
		this.name = "MigrationError";
		this.file = file;
		this.version = version;
	}
};
var NewerSchemaError = class extends MigrationError {
	constructor(message, dir, version) {
		super(message, dir, version);
		this.name = "NewerSchemaError";
	}
};
function listMigrations(dir = MIGRATIONS_DIR) {
	const found = readdirSync(dir).filter((name) => name.endsWith(".sql")).sort().map((file) => {
		const match = FILE_PATTERN.exec(file);
		if (!match) throw new MigrationError(`Migration file name is not NNN_name.sql: ${file}`, join(dir, file), null);
		return {
			version: Number(match[1]),
			file,
			path: join(dir, file)
		};
	});
	found.forEach((migration, i) => {
		if (migration.version !== i + 1) throw new MigrationError(`Migration numbers must be 1, 2, 3 … with no gaps; found ${migration.file} at position ${i + 1}.`, migration.path, migration.version);
	});
	return found;
}
function currentVersion(db) {
	if (!db.prepare("SELECT 1 AS present FROM sqlite_master WHERE type = 'table' AND name = 'app_meta'").get()) return 0;
	const row = db.prepare("SELECT value FROM app_meta WHERE key = 'schema_version'").get();
	return row ? Number(row.value) : 0;
}
function migrate(db, dir = MIGRATIONS_DIR) {
	const migrations = listMigrations(dir);
	const latest = migrations.length;
	const from = currentVersion(db);
	if (from > latest) throw new NewerSchemaError(`This database is at schema version ${from}, newer than this app understands (${latest}). It was written by a newer version.`, dir, from);
	const pending = migrations.filter((m) => m.version > from);
	if (pending.length === 0) return {
		from,
		to: from,
		applied: []
	};
	const rebuildsSessions = pending.some(({ file }) => file === "008_antigravity_activity.sql");
	const restoreForeignKeys = rebuildsSessions && db.prepare("PRAGMA foreign_keys").get()?.["foreign_keys"] === 1;
	let running;
	try {
		if (restoreForeignKeys) db.exec("PRAGMA foreign_keys = OFF");
		inTransaction(db, () => {
			for (const migration of pending) {
				running = migration;
				db.exec(readFileSync(migration.path, "utf8"));
				db.prepare("INSERT INTO app_meta (key, value) VALUES ('schema_version', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value").run(String(migration.version));
			}
			if (rebuildsSessions && db.prepare("PRAGMA foreign_key_check").get()) throw new Error("A migration left an invalid reference.");
		});
	} catch (error) {
		const file = running?.path ?? dir;
		throw new MigrationError(`Migration ${running?.file ?? ""} failed: ${error.message.slice(0, 300)}`, file, running?.version ?? null, { cause: error });
	} finally {
		if (restoreForeignKeys) db.exec("PRAGMA foreign_keys = ON");
	}
	return {
		from,
		to: latest,
		applied: pending.map((m) => m.file)
	};
}
// src/server/integrations/claudeCapture/paths.js
var SCRIPT_FILE = "claude-statusline.mjs";
var CONFIG_FILE = "claude-statusline.config.json";
var SNAPSHOT_FILE = "claude-limits.json";
var CAPTURE_DIR = "claude-capture";
var STATE_FILE = "state.json";
function claudeSettingsPath(env, home) {
	const configured = env["CLAUDE_CONFIG_DIR"];
	return configured !== void 0 && configured !== "" ? join(resolve(configured), "settings.json") : join(home, ".claude", "settings.json");
}
function capturePaths(dataDir) {
	const captureDir = join(dataDir, CAPTURE_DIR);
	return {
		dataDir,
		script: join(dataDir, SCRIPT_FILE),
		config: join(dataDir, CONFIG_FILE),
		snapshot: join(dataDir, SNAPSHOT_FILE),
		captureDir,
		state: join(captureDir, STATE_FILE)
	};
}
function snapshotDirectory(paths, snapshotId) {
	return join(paths.captureDir, `snapshot.${snapshotId}`);
}
function generationSnapshot(paths, snapshotId) {
	return join(snapshotDirectory(paths, snapshotId), SNAPSHOT_FILE);
}
// src/server/integrations/claudeCapture/errors.js
var CaptureError = class extends ApiError {
	constructor(code, message, settingsPath) {
		super(code, message, settingsPath === void 0 ? {} : { details: { settingsPath } });
		this.name = "CaptureError";
	}
};
var conflict = (settingsPath, message = "Claude Code’s settings changed. Review the preview again.") => new CaptureError("claude_settings_conflict", message, settingsPath);
var unreadable = (settingsPath) => new CaptureError("claude_settings_unreadable", "Claude Code’s settings file can’t be read, so nothing was changed.", settingsPath);
// src/server/integrations/claudeCapture/quote.js
function shellQuote$1(path) {
	return /^[^"\\$`!\n']*$/.test(path) ? `"${path}"` : `'${path.replaceAll("'", `'\\''`)}'`;
}
__name(shellQuote$1, "shellQuote");
// src/server/integrations/claudeCapture/files.js
function writePrivateFile(path, data) {
	const temp = `${path}.${process.pid}-${randomBytes(4).toString("hex")}.tmp`;
	try {
		writeFileSync(temp, data, {
			mode: 384,
			flag: "wx"
		});
		renameSync(temp, path);
	} catch (error) {
		rmSync(temp, { force: true });
		throw error;
	}
}
function readIfPresent(path) {
	try {
		return readFileSync(path);
	} catch (error) {
		if (error.code === "ENOENT") return null;
		throw error;
	}
}
var isRecord = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
// src/server/integrations/claudeCapture/settings.js
var missing = (error) => error.code === "ENOENT";
function resolveTarget(path) {
	try {
		return realpathSync(path);
	} catch (error) {
		if (!missing(error)) throw error;
		try {
			lstatSync(path);
		} catch (lookup) {
			if (!missing(lookup)) throw lookup;
			const parent = dirname(path);
			if (parent === path) throw error;
			return join(resolveTarget(parent), basename(path));
		}
		throw error;
	}
}
function settingsTarget(path) {
	try {
		return resolveTarget(path);
	} catch {
		throw unreadable(path);
	}
}
function assertSeparateSettings(paths, path, target, snapshotId = null) {
	const directory = snapshotId === null ? null : settingsTarget(snapshotDirectory(paths, snapshotId));
	if (directory !== null && (target === directory || target.startsWith(directory + sep)) || [
		paths.script,
		paths.config,
		paths.snapshot,
		paths.state
	].some((file) => target === settingsTarget(file))) throw conflict(path, "This Claude Code settings file points to an Agent Productivity HQ capture file. Correct the link before continuing.");
}
function readSettings(path) {
	const realPath = settingsTarget(path);
	try {
		if (!statSync(realPath).isFile()) throw unreadable(path);
		const text = readFileSync(realPath, "utf8");
		const value = JSON.parse(text);
		if (!isRecord(value)) throw unreadable(path);
		return {
			path,
			realPath,
			exists: true,
			value
		};
	} catch (error) {
		if (missing(error)) return {
			path,
			realPath,
			exists: false,
			value: {}
		};
		throw unreadable(path);
	}
}
// src/server/integrations/claudeCapture/state.js
var StateFields = z.object({
	settingsPath: z.string(),
	node: z.string(),
	script: z.string(),
	wrapper: z.string(),
	previousStatusLine: z.record(z.string(), z.unknown()).nullable(),
	backupPath: z.string().nullable(),
	installedAt: z.number().int()
});
var LegacyState = StateFields.extend({ v: z.literal(1) });
var ManualState = StateFields.extend({
	v: z.literal(2),
	snapshotId: z.string().regex(/^[a-f0-9]{24}$/).nullable(),
	phase: z.enum([
		"awaiting_edit",
		"active",
		"awaiting_removal"
	]),
	settingsRealPath: z.string().nullable(),
	expectedStatusLine: z.record(z.string(), z.unknown()).nullable(),
	retired: z.literal(true).optional()
});
var StateSchema = z.discriminatedUnion("v", [LegacyState, ManualState]);
var InvalidCaptureState = class extends Error {};
function readState(paths) {
	try {
		const raw = readIfPresent(paths.state);
		if (raw === null) return null;
		return StateSchema.parse(JSON.parse(raw.toString("utf8")));
	} catch {
		throw new InvalidCaptureState("The saved Claude capture record can’t be read.");
	}
}
function retireSnapshotGeneration(paths, id) {
	if (id !== null) rmSync(snapshotDirectory(paths, id), {
		recursive: true,
		force: true
	});
}
function writeState(paths, state) {
	writePrivateFile(paths.state, `${JSON.stringify(state, null, 2)}\n`);
}
function removeState(paths) {
	rmSync(paths.state, { force: true });
}
// src/server/integrations/claudeCapture/revert.js
function refreshHook(ctx, script) {
	if (script === ctx.paths.script && existsSync(script)) ctx.replaceHook?.();
}
function referencesHook(read, state) {
	const line = JSON.stringify(read.value["statusLine"]) ?? "";
	const asJson = (value) => JSON.stringify(value).slice(1, -1);
	const escaped = state.script.replace(/([^\w/.-])/g, "\\$1");
	return [
		state.wrapper,
		state.script,
		shellQuote$1(state.script),
		escaped
	].some((value) => line.includes(asJson(value)));
}
function readRemovalPaths(state) {
	const profile = readSettings(state.settingsPath);
	if (state.v === 2 && state.settingsRealPath !== null && state.settingsRealPath !== profile.realPath) return [readSettings(state.settingsRealPath), profile];
	return [profile];
}
function previewRemoval(state) {
	return {
		action: "remove",
		settingsPath: state.settingsPath,
		files: readRemovalPaths(state).map((read) => ({
			path: read.realPath,
			exists: read.exists,
			current: read.value["statusLine"] ?? null,
			next: state.previousStatusLine,
			hookReferenced: referencesHook(read, state)
		})),
		backupPath: state.backupPath
	};
}
function beginRemove(ctx, state) {
	if (state === null || state.v === 2 && state.phase === "awaiting_removal") return;
	let currentTarget = null;
	const snapshotId = state.v === 2 ? state.snapshotId : null;
	for (const path of /* @__PURE__ */ new Set([state.settingsPath, ctx.settingsPath])) {
		let target;
		try {
			target = settingsTarget(path);
		} catch {
			continue;
		}
		assertSeparateSettings(ctx.paths, path, target, snapshotId);
		if (path === state.settingsPath) currentTarget = target;
	}
	const realPath = state.v === 2 ? state.settingsRealPath : currentTarget;
	if (state.v === 1) refreshHook(ctx, state.script);
	writeState(ctx.paths, {
		...state,
		v: 2,
		snapshotId,
		phase: "awaiting_removal",
		settingsRealPath: realPath,
		expectedStatusLine: null
	});
}
function retainedSnapshot(paths, snapshotId) {
	const path = snapshotId === null ? paths.snapshot : generationSnapshot(paths, snapshotId);
	try {
		const expected = join(realpathSync(paths.dataDir), relative(paths.dataDir, path));
		if (realpathSync(path) !== expected) return null;
		const stat = lstatSync(path);
		if (!stat.isFile() || stat.nlink !== 1 || stat.size > 65536 || process.getuid && (stat.uid !== process.getuid() || (stat.mode & 63) !== 0)) return null;
		const read = readSnapshot(path);
		return read.kind === "ok" ? read.snapshot : null;
	} catch {
		return null;
	}
}
function retireCapture(ctx, state, retainSnapshot) {
	if (state === null || state.v === 2 && state.retired) return;
	beginRemove(ctx, state);
	const paused = readState(ctx.paths);
	if (paused?.v !== 2) return;
	if (paused.script === ctx.paths.script) {
		if (existsSync(paused.script)) {
			for (const path of /* @__PURE__ */ new Set([
				paused.settingsPath,
				ctx.settingsPath,
				paused.settingsRealPath
			])) if (path !== null) assertSeparateSettings(ctx.paths, path, settingsTarget(path), paused.snapshotId);
			ctx.replaceHook?.();
		}
		if (retainSnapshot && (state.v === 1 || state.phase !== "awaiting_edit")) {
			const snapshot = retainedSnapshot(ctx.paths, paused.snapshotId);
			if (snapshot !== null) retainSnapshot(snapshot);
		}
	}
	writeState(ctx.paths, {
		...paused,
		retired: true
	});
}
function verifyRemove(ctx, state) {
	if (state === null) return;
	if (state.v !== 2 || state.phase !== "awaiting_removal") throw conflict(state.settingsPath, "Begin removal before verifying the settings edit.");
	const settings = readRemovalPaths(state);
	for (const read of settings) assertSeparateSettings(ctx.paths, read.path, read.realPath, state.snapshotId);
	if (ctx.settingsPath !== state.settingsPath) assertSeparateSettings(ctx.paths, ctx.settingsPath, settingsTarget(ctx.settingsPath), state.snapshotId);
	const referenced = settings.find((read) => referencesHook(read, state));
	if (referenced) throw conflict(referenced.realPath, "This Claude Code settings file still references the capture hook. Edit the recorded settings file and verify again.");
	for (const path of [
		ctx.paths.script,
		ctx.paths.config,
		ctx.paths.snapshot
	]) rmSync(path, { force: true });
	retireSnapshotGeneration(ctx.paths, state.snapshotId);
	removeState(ctx.paths);
}
function createRemoval(ctx) {
	const stateForChange = () => {
		try {
			return readState(ctx.paths);
		} catch (error) {
			if (!(error instanceof InvalidCaptureState)) throw error;
			throw conflict(ctx.settingsPath, error.message);
		}
	};
	return {
		stateForChange,
		retire(retainSnapshot) {
			retireCapture(ctx, stateForChange(), retainSnapshot);
		},
		health() {
			try {
				const state = readState(ctx.paths);
				return {
					phase: state === null ? "off" : "awaiting_removal",
					state: state === null ? "off" : "awaiting_removal",
					recorded: state !== null,
					settingsPath: state?.settingsPath ?? null,
					backupPath: state?.backupPath ?? null
				};
			} catch {
				return {
					phase: "needs_attention",
					state: "state_unreadable",
					recorded: false,
					settingsPath: null,
					backupPath: null
				};
			}
		},
		preview() {
			const state = stateForChange();
			if (state === null) return {
				action: "remove",
				settingsPath: ctx.settingsPath,
				files: [],
				backupPath: null
			};
			return previewRemoval(state);
		},
		change(request) {
			switch (request.action) {
				case "begin_remove":
					beginRemove(ctx, stateForChange());
					break;
				case "verify_remove": verifyRemove(ctx, stateForChange());
			}
		}
	};
}
// src/server/integrations/claudeCapture/index.js
function createClaudeCapture(options) {
	const removal = createRemoval({
		settingsPath: claudeSettingsPath(options.env ?? process.env, options.home ?? homedir()),
		paths: capturePaths(options.dataDir)
	});
	return {
		retire: removal.retire,
		removalHealth: removal.health,
		preview: async () => removal.preview(),
		change: removal.change
	};
}
// src/shared/contracts/hq.js
var HqProvider = z.enum([
	"codex",
	"claude",
	"antigravity",
	"other"
]);
var HqState = z.enum([
	"starting",
	"working",
	"waiting",
	"idle",
	"error",
	"finished"
]);
var HqActivity = z.enum([
	"thinking",
	"responding",
	"reading",
	"editing",
	"command",
	"delegating",
	"planning",
	"tool",
	"none"
]);
var HqWaitReason = z.enum([
	"permission",
	"question",
	"plan_approval"
]);
var HqAgent = z.object({
	id: z.string(),
	paseoAgentId: z.string().optional(),
	reviewPending: z.boolean().optional(),
	backgroundWorkActive: z.boolean().optional(),
	backgroundWork: z.object({
		subagents: z.number().int().nonnegative(),
		shellJobs: z.number().int().nonnegative(),
		monitors: z.number().int().nonnegative(),
		reportedAt: Instant,
		stale: z.boolean()
	}).optional(),
	backgroundSubagent: z.boolean().optional(),
	confirmedEmpty: z.boolean().optional(),
	provider: HqProvider,
	model: z.string().optional(),
	thinking: z.string().optional(),
	kind: z.enum(["root", "child"]),
	parentId: z.string().nullable(),
	parentBasis: z.enum([
		"native",
		"paseo",
		"delegated"
	]).nullable(),
	parentAway: z.boolean(),
	title: z.string().nullable(),
	repo: z.string().nullable(),
	workspace: z.string().nullable(),
	state: HqState,
	activity: HqActivity,
	waitReason: HqWaitReason.nullable(),
	confidence: z.enum(["reported", "inferred"]),
	since: Instant,
	lastActivityAt: Instant,
	startedAt: Instant.nullable(),
	seenBy: z.object({
		paseo: z.boolean(),
		transcript: z.boolean(),
		delegated: z.literal(true).optional()
	})
});
var HqFeed = z.object({
	id: z.enum([
		"paseo",
		"claude",
		"codex",
		"antigravity"
	]),
	status: z.enum([
		"unavailable",
		"setup_incomplete",
		"starting",
		"live",
		"notrunning",
		"needspassword",
		"notfound",
		"denied",
		"failed"
	])
});
var HqRoster = z.object({
	generatedAt: Instant,
	feeds: z.array(HqFeed),
	agents: z.array(HqAgent),
	truncated: z.boolean()
});
var ExactPrompts = z.enum([
	"off",
	"on",
	"needs_repair",
	"unavailable"
]);
var HqOrcaAgent = z.object({
	agentId: z.string().nullable(),
	provider: HqProvider,
	title: z.string().min(1).max(120).nullable(),
	workspace: z.string().min(1).max(80),
	state: z.enum([
		"working",
		"blocked",
		"waiting",
		"done"
	]),
	since: Instant
});
var HqOrca = z.object({
	partial: z.boolean(),
	agents: z.array(HqOrcaAgent).max(60)
});
HqRoster.extend({ exactPrompts: ExactPrompts }).extend({ orca: HqOrca.optional().catch({
	partial: true,
	agents: []
}) });
var CLAUDE_HOOK_EVENTS = [
	"PermissionRequest",
	"Notification",
	"Stop",
	"SessionStart",
	"SessionEnd"
];
var ClaudeHookEventName = z.enum(CLAUDE_HOOK_EVENTS);
var ClaudeHooksFileReason = z.enum([
	"unreadable",
	"not_json",
	"not_an_object",
	"unsupported_shape",
	"unsupported_layout",
	"not_writable",
	"backup_unusable"
]);
var ClaudeHooksFile = z.object({
	path: z.string(),
	exists: z.boolean(),
	state: z.enum([
		"absent",
		"present",
		"needs_repair",
		"blocked"
	]),
	reason: ClaudeHooksFileReason.nullable()
});
z.enum([
	"on",
	"off",
	"repair"
]);
var ClaudeHooksOwnFile = z.enum(["script", "registry"]);
var ClaudeHooksPlan = z.object({
	preview: z.string().regex(/^[0-9a-f]{64}$/),
	files: z.array(ClaudeHooksFile),
	ownFiles: z.array(ClaudeHooksOwnFile)
});
z.object({
	state: ExactPrompts,
	reason: z.enum([
		"no_claude_folder",
		"settings_blocked",
		"unsupported_path",
		"entries_changed",
		"script_missing",
		"node_missing",
		"registry_unpublished",
		"cleanup_incomplete"
	]).nullable(),
	files: z.array(ClaudeHooksFile),
	events: z.array(ClaudeHookEventName),
	command: z.string(),
	preview: z.string().regex(/^[0-9a-f]{64}$/),
	plans: z.object({
		on: ClaudeHooksPlan.optional(),
		off: ClaudeHooksPlan.optional(),
		repair: ClaudeHooksPlan.optional()
	}),
	leftover: z.object({
		folder: z.string(),
		items: z.array(ClaudeHooksOwnFile)
	}).nullable(),
	ownFolder: z.string()
});
var ClaudeHooksRequest = z.object({
	enabled: z.boolean(),
	preview: z.string().max(200).optional()
}).strict();
var HOOK_CWD_MAX = 1024;
var HOOK_TEXT_FORBIDDEN = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\ud800-\udfff]/u;
var HOOK_ABSOLUTE_PATH = /^(?:\/|[A-Za-z]:[\\/])/;
var isHookEventName = (value) => /^[A-Za-z]{1,40}$/.test(value);
var isHookWord = (value) => /^[A-Za-z0-9._:-]{1,64}$/.test(value);
var isHookCwd = (value) => value.length >= 1 && value.length <= 1024 && HOOK_ABSOLUTE_PATH.test(value) && !HOOK_TEXT_FORBIDDEN.test(value);
var HqClaudeHookEvent = z.object({
	hook_event_name: z.string().min(1).max(40).refine(isHookEventName),
	session_id: z.string().min(1).max(128).regex(/^[A-Za-z0-9._:-]+$/),
	notification_type: z.string().min(1).max(64).refine(isHookWord).optional(),
	reason: z.string().min(1).max(64).refine(isHookWord).optional(),
	cwd: z.string().min(1).max(HOOK_CWD_MAX).refine(isHookCwd).optional(),
	background_work: z.strictObject({
		observed_at: z.number().int().positive(),
		tasks: z.array(z.strictObject({
			id: z.string().min(1).max(128).regex(/^[A-Za-z0-9._:-]+$/),
			type: z.enum([
				"subagent",
				"shell",
				"monitor"
			]),
			status: z.enum(["running", "pending"])
		})).max(24).nullable()
	}).optional()
}).strict().refine((event) => event.background_work === void 0 || event.hook_event_name === "Stop");
// src/server/integrations/claudeHooks/paths.js
var HOOKS_DIR = "claude-hooks";
var HOOK_SCRIPT = "agent-productivity-hook.mjs";
var REGISTRY_FILE = "registry.json";
var BACKUP_SUFFIX = ".agent-productivity-backup";
function hookPaths(dataDir) {
	const dir = join(dataDir, HOOKS_DIR);
	return {
		dataDir,
		dir,
		script: join(dir, HOOK_SCRIPT),
		registry: join(dir, REGISTRY_FILE)
	};
}
// src/server/integrations/claudeHooks/command.js
var HOOK_MARKER = ": agent-productivity-hq-hook;";
var COMMAND_MAX = 16640;
var ELECTRON = "/usr/bin/env ELECTRON_RUN_AS_NODE=1 ";
var UNSUPPORTED_CHARACTER = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\ud800-\udfff]/u;
var NEEDS_SINGLE_QUOTES = /["\\$`!']/;
function isSupportedPath(path) {
	if (typeof path !== "string" || path.length === 0 || path.length > 1024) return false;
	if (!path.startsWith("/")) return false;
	return !UNSUPPORTED_CHARACTER.test(path);
}
var isSupportedCommand = (command) => isSupportedPath(command.node) && isSupportedPath(command.script) && command.script.split("/").at(-1) === "agent-productivity-hook.mjs";
function quote(path) {
	return NEEDS_SINGLE_QUOTES.test(path) ? `'${path.replaceAll("'", `'\\''`)}'` : `"${path}"`;
}
function renderHookCommand({ node, script, electron }) {
	if (!isSupportedPath(node) || !isSupportedPath(script)) throw new Error("a path HQ cannot put in a command");
	const q = {
		node: quote(node),
		script: quote(script)
	};
	return `${HOOK_MARKER} if [ -x ${q.node} ] && [ -f ${q.script} ]; then ${electron ? ELECTRON : ""}${q.node} ${q.script}; fi`;
}
var Reader = class {
	text;
	at = 0;
	constructor(text) {
		this.text = text;
	}
	literal(word) {
		if (!this.text.startsWith(word, this.at)) return false;
		this.at += word.length;
		return true;
	}
	atEnd() {
		return this.at === this.text.length;
	}
	word() {
		const first = this.text[this.at];
		if (first === "\"") {
			const close = this.text.indexOf("\"", this.at + 1);
			if (close === -1) return null;
			const value = this.text.slice(this.at + 1, close);
			this.at = close + 1;
			return value;
		}
		if (first !== "'") return null;
		let value = "";
		let i = this.at + 1;
		for (;;) {
			const close = this.text.indexOf("'", i);
			if (close === -1) return null;
			value += this.text.slice(i, close);
			if (this.text.startsWith("\\''", close + 1)) {
				value += "'";
				i = close + 4;
				continue;
			}
			this.at = close + 1;
			return value;
		}
	}
};
function parseHookCommand(command) {
	if (typeof command !== "string" || command.length > COMMAND_MAX) return null;
	const reader = new Reader(command);
	if (!reader.literal(`: agent-productivity-hq-hook; if [ -x `)) return null;
	const node = reader.word();
	if (node === null || !reader.literal(" ] && [ -f ")) return null;
	const script = reader.word();
	if (script === null || !reader.literal(" ]; then ")) return null;
	const electron = reader.literal(ELECTRON);
	if (reader.word() === null || !reader.literal(" ") || reader.word() === null) return null;
	if (!reader.literal("; fi") || !reader.atEnd()) return null;
	const found = electron ? {
		node,
		script,
		electron
	} : {
		node,
		script
	};
	if (!isSupportedCommand(found)) return null;
	return renderHookCommand(found) === command ? found : null;
}
// src/server/integrations/claudeHooks/errors.js
var ClaudeHooksError = class ClaudeHooksError extends Error {
	failure;
	files;
	left;
	constructor(failure, files = [], left = []) {
		super(failure);
		this.name = "ClaudeHooksError";
		this.failure = failure;
		this.files = files;
		this.left = left;
	}
	with(more) {
		return new ClaudeHooksError(this.failure, this.files, [.../* @__PURE__ */ new Set([...this.left, ...more])]);
	}
};
// src/server/integrations/claudeHooks/fsguard.js
var probe = null;
function around(mutation, run) {
	probe?.(mutation, "before");
	const result = run();
	probe?.(mutation, "after");
	return result;
}
var O_NOFOLLOW = constants.O_NOFOLLOW ?? 0;
var O_NONBLOCK = constants.O_NONBLOCK ?? 0;
var codeOf = (error) => error.code;
function createExclusive(path) {
	const fd = around({
		op: "create",
		path
	}, () => openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | O_NOFOLLOW, 384));
	try {
		around({
			op: "chmod",
			path
		}, () => fchmodSync(fd, 384));
	} catch (error) {
		closeSync(fd);
		throw error;
	}
	return fd;
}
function writeAll(fd, path, bytes, fromStart = false) {
	around({
		op: "write",
		path
	}, () => {
		let written = 0;
		while (written < bytes.length) written += fromStart ? writeSync(fd, bytes, written, bytes.length - written, written) : writeSync(fd, bytes, written);
		fsyncSync(fd);
	});
}
function truncateOpen(fd, path) {
	around({
		op: "truncate",
		path
	}, () => ftruncateSync(fd, 0));
}
function setModeOpen(fd, path, mode) {
	around({
		op: "chmod",
		path
	}, () => fchmodSync(fd, mode));
}
function setGroupOpen(fd, path, gid) {
	around({
		op: "chown",
		path
	}, () => fchownSync(fd, -1, gid));
}
function setModePath(path, mode) {
	around({
		op: "chmod",
		path
	}, () => chmodSync(path, mode));
}
function makeDir(path, mode) {
	around({
		op: "mkdir",
		path
	}, () => mkdirSync(path, { mode }));
}
function makeOwnerDirs(path) {
	const missing = [];
	for (let at = path;; at = dirname(at)) {
		try {
			if (lstatSync(at).isDirectory()) break;
		} catch (error) {
			if (codeOf(error) !== "ENOENT") throw error;
			missing.push(at);
		}
		if (dirname(at) === at) break;
	}
	for (const folder of missing.reverse()) try {
		makeDir(folder, 448);
	} catch (error) {
		if (codeOf(error) !== "EEXIST") throw error;
	}
	setModePath(path, 448);
}
function renameOver(from, to) {
	around({
		op: "rename",
		path: from,
		to
	}, () => renameSync(from, to));
}
function linkNew(from, to) {
	around({
		op: "link",
		path: from,
		to
	}, () => linkSync(from, to));
}
function unlinkName(path) {
	around({
		op: "unlink",
		path
	}, () => unlinkSync(path));
}
function readOpen(fd, size) {
	const bytes = Buffer.alloc(size);
	let read = 0;
	while (read < size) {
		const got = readSync(fd, bytes, read, size - read, read);
		if (got === 0) break;
		read += got;
	}
	return read === size ? bytes : bytes.subarray(0, read);
}
var sameFile = (stat, made) => stat.isFile() && stat.dev === made.dev && stat.ino === made.ino;
function removeIfMade(made) {
	let stat;
	try {
		stat = lstatSync(made.path);
	} catch (error) {
		return codeOf(error) === "ENOENT" ? "absent" : "left";
	}
	if (!sameFile(stat, made) || stat.size !== made.bytes.length) return "left";
	try {
		if (!readFileSync(made.path, { flag: constants.O_RDONLY | O_NOFOLLOW }).equals(made.bytes)) return "left";
		if (!sameFile(lstatSync(made.path), made)) return "left";
		unlinkName(made.path);
		return "removed";
	} catch {
		return "left";
	}
}
function stageTemp(near, bytes) {
	const path = join(dirname(near), `.${basename(near)}.${process.pid}-${randomBytes(4).toString("hex")}.tmp`);
	let fd = null;
	let made = null;
	try {
		fd = createExclusive(path);
		const stat = fstatSync(fd);
		made = {
			path,
			dev: stat.dev,
			ino: stat.ino,
			bytes
		};
		writeAll(fd, path, bytes);
		closeSync(fd);
		fd = null;
		return made;
	} catch (error) {
		if (fd !== null) closeSync(fd);
		if (made !== null) removeIfMade(made);
		throw error;
	}
}
var refused = () => {
	throw new ClaudeHooksError("not_writable");
};
function sealForRename(made, mode, gid) {
	let fd = null;
	try {
		fd = openSync(made.path, constants.O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
		const stat = fstatSync(fd);
		const uid = process.getuid?.();
		if (!sameFile(stat, made) || stat.nlink !== 1 || stat.size !== made.bytes.length || (stat.mode & 4095) !== 384 || uid !== void 0 && stat.uid !== uid) return refused();
		if (!readOpen(fd, stat.size).equals(made.bytes)) return refused();
		if (!sameFile(lstatSync(made.path), made)) return refused();
		if (gid !== void 0 && gid !== stat.gid) try {
			setGroupOpen(fd, made.path, gid);
		} catch {}
		setModeOpen(fd, made.path, mode);
		const after = fstatSync(fd);
		if ((after.mode & 4095) !== mode) return refused();
		if ((mode & 1024) !== 0 && gid !== void 0 && after.gid !== gid) return refused();
	} catch (error) {
		throw error instanceof ClaudeHooksError ? error : new ClaudeHooksError("not_writable");
	} finally {
		if (fd !== null) closeSync(fd);
	}
}
function isInstalled(path, made, mode) {
	try {
		const stat = lstatSync(path);
		if (!sameFile(stat, made) || stat.size !== made.bytes.length) return false;
		if (mode !== void 0 && (stat.mode & 4095) !== mode) return false;
		return readFileSync(path, { flag: constants.O_RDONLY | O_NOFOLLOW }).equals(made.bytes);
	} catch {
		return false;
	}
}
// src/server/integrations/claudeHooks/deliver.js
function registryAsScriptReadsIt(dir) {
	const path = join(dir, REGISTRY_FILE);
	let fd = null;
	try {
		if (!isTrustedRegistry(lstatSync(path))) return null;
		fd = openSync(path, constants.O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
		if (!isTrustedRegistry(fstatSync(fd))) return null;
		const buffer = Buffer.alloc(MAX_REGISTRY_BYTES + 1);
		let size = 0;
		while (size < buffer.length) {
			const got = readSync(fd, buffer, size, buffer.length - size, size);
			if (got === 0) break;
			size += got;
		}
		return size > MAX_REGISTRY_BYTES ? null : parseRegistryBytes(buffer.subarray(0, size));
	} catch {
		return null;
	} finally {
		if (fd !== null) closeSync(fd);
	}
}
var accessible$1 = /* @__PURE__ */ __name((path, mode) => {
	try {
		accessSync(path, mode);
		return true;
	} catch {
		return false;
	}
}, "accessible");
function scriptFileIsUsable(stat, path) {
	const uid = process.getuid?.();
	if (!stat.isFile() || uid !== void 0 && stat.uid !== uid) return false;
	if ((stat.mode & 256) === 0 || (stat.mode & 18) !== 0) return false;
	return accessible$1(path, constants.R_OK);
}
function nodeIsUsable(node) {
	try {
		return statSync(node).isFile() && accessible$1(node, constants.X_OK);
	} catch {
		return false;
	}
}
var BOM = "﻿";
var MAX_DEPTH$2 = 64;
function depthOf(text) {
	let depth = 0;
	let deepest = 0;
	let inString = false;
	for (let i = 0; i < text.length; i += 1) {
		const char = text[i];
		if (inString) {
			if (char === "\\") i += 1;
			else if (char === "\"") inString = false;
		} else if (char === "\"") inString = true;
		else if (char === "{" || char === "[") {
			depth += 1;
			if (depth > deepest) deepest = depth;
		} else if (char === "}" || char === "]") depth -= 1;
	}
	return deepest;
}
function parseSettings(text) {
	if (text === null) return {};
	if (Buffer.byteLength(text, "utf8") > 4194304) throw new ClaudeHooksError("unreadable");
	const body = text.startsWith(BOM) ? text.slice(1) : text;
	let value;
	try {
		value = JSON.parse(body);
	} catch {
		throw new ClaudeHooksError("not_json");
	}
	if (!isRecord(value)) throw new ClaudeHooksError("not_an_object");
	if (depthOf(body) > MAX_DEPTH$2) throw new ClaudeHooksError("unsupported_layout");
	return value;
}
function assertReadableByHq(text) {
	try {
		parseSettings(text);
	} catch {
		throw new ClaudeHooksError("unsupported_layout");
	}
}
var PLAIN_LAYOUT = {
	hooksShadowed: false,
	shadowedEvents: /* @__PURE__ */ new Set(),
	dirtyGroups: /* @__PURE__ */ new Set()
};
var eventsOf = (value) => {
	const hooks = value["hooks"];
	if (hooks === void 0) return null;
	if (!isRecord(hooks)) throw new ClaudeHooksError("unsupported_shape");
	return hooks;
};
function groupsOf(hooks, event) {
	const groups = hooks?.[event];
	if (groups === void 0) return null;
	if (!Array.isArray(groups)) throw new ClaudeHooksError("unsupported_shape");
	return groups;
}
var isHqHandler = (handler, scope) => {
	if (!isRecord(handler)) return false;
	const parsed = parseHookCommand(handler["command"]);
	return parsed !== null && (scope === void 0 || scope(parsed.script));
};
var isMatchAll = (matcher) => matcher === void 0 || matcher === "" || matcher === "*";
var isPlainGroup = (group) => Object.keys(group).every((key) => key === "hooks" || key === "matcher" && isMatchAll(group[key]));
function* hqHandlers(hooks, scope) {
	if (hooks === null) return;
	for (const [event, groups] of Object.entries(hooks)) {
		if (!Array.isArray(groups)) continue;
		for (const group of groups) {
			if (!isRecord(group) || !Array.isArray(group["hooks"])) continue;
			for (const handler of group["hooks"]) if (isHqHandler(handler, scope)) yield {
				event,
				group,
				handler
			};
		}
	}
}
var isExact = (handler, command) => {
	return Object.keys(handler).length === 3 && handler["type"] === "command" && handler["command"] === command && handler["timeout"] === 3;
};
function inspect(value, command, scope) {
	const hooks = eventsOf(value);
	for (const event of CLAUDE_HOOK_EVENTS) groupsOf(hooks, event);
	const found = [...hqHandlers(hooks, scope)];
	if (found.length === 0) return "absent";
	return CLAUDE_HOOK_EVENTS.every((event) => {
		const here = found.filter((entry) => entry.event === event);
		const [only] = here;
		return here.length === 1 && only !== void 0 && isExact(only.handler, command) && isPlainGroup(only.group) && only.group["hooks"].length === 1;
	}) && found.length === CLAUDE_HOOK_EVENTS.length ? "present" : "needs_repair";
}
function eventIsComplete(hooks, event, command) {
	const here = [...hqHandlers(hooks)].filter((entry) => entry.event === event);
	const [only] = here;
	return here.length === 1 && only !== void 0 && isExact(only.handler, command) && isPlainGroup(only.group) && only.group["hooks"].length === 1;
}
function planEntries(value, command, enabled, layout = PLAIN_LAYOUT, scope) {
	const next = structuredClone(value);
	const hooks = eventsOf(next);
	const original = eventsOf(value);
	for (const event of CLAUDE_HOOK_EVENTS) groupsOf(hooks, event);
	const settled = (event) => enabled && CLAUDE_HOOK_EVENTS.includes(event) && eventIsComplete(original, event, command);
	const lists = /* @__PURE__ */ new Map();
	if (hooks !== null) for (const [event, groups] of Object.entries(hooks)) {
		if (!Array.isArray(groups) || settled(event)) continue;
		const kept = [];
		let removedAny = false;
		groups.forEach((group, src) => {
			if (!isRecord(group) || !Array.isArray(group["hooks"])) {
				kept.push({
					src,
					value: group,
					removed: []
				});
				return;
			}
			const handlers = group["hooks"];
			const removed = [];
			handlers.forEach((handler, index) => {
				if (isHqHandler(handler, scope)) removed.push(index);
			});
			if (removed.length === 0) {
				kept.push({
					src,
					value: group,
					removed: []
				});
				return;
			}
			removedAny = true;
			group["hooks"] = handlers.filter((handler) => !isHqHandler(handler, scope));
			if (group["hooks"].length === 0 && isPlainGroup(group) && !layout.dirtyGroups.has(`${event}:${src}`)) return;
			kept.push({
				src,
				value: group,
				removed
			});
		});
		if (removedAny) lists.set(event, kept);
	}
	if (enabled) for (const event of CLAUDE_HOOK_EVENTS) {
		if (settled(event)) continue;
		const existing = hooks?.[event];
		const list = lists.get(event) ?? (Array.isArray(existing) ? existing.map((group, src) => ({
			src,
			value: group,
			removed: []
		})) : []);
		list.push({
			src: null,
			value: { hooks: [{
				type: "command",
				command,
				timeout: 3
			}] },
			removed: []
		});
		lists.set(event, list);
	}
	const hadHooks = hooks !== null;
	const section = hooks ?? {};
	for (const [event, list] of lists) if (list.length > 0) section[event] = list.map((group) => group.value);
	else if (layout.shadowedEvents.has(event)) section[event] = [];
	else delete section[event];
	const dropHooks = hadHooks && lists.size > 0 && Object.keys(section).length === 0 && !layout.hooksShadowed;
	const createHooks = !hadHooks && lists.size > 0;
	if (dropHooks) delete next["hooks"];
	else if (createHooks) next["hooks"] = section;
	return {
		next,
		events: [...lists].map(([event, list]) => ({
			event,
			groups: list.length === 0 && !layout.shadowedEvents.has(event) ? null : list
		})),
		createHooks,
		dropHooks
	};
}
var WS = /* @__PURE__ */ new Set([
	" ",
	"	",
	"\n",
	"\r"
]);
var unsupported = () => {
	throw new ClaudeHooksError("unsupported_layout");
};
var childrenOf = (node) => node.kind === "object" ? node.members.map((member) => ({
	from: member.keyStart,
	to: member.value.end
})) : node.items.map((item) => ({
	from: item.start,
	to: item.end
}));
function skip(text, from) {
	let i = from;
	while (i < text.length && WS.has(text[i])) i += 1;
	return i;
}
function endOfString(text, from) {
	let i = from + 1;
	while (i < text.length) if (text[i] === "\\") i += 2;
	else if (text[i] === "\"") return i + 1;
	else i += 1;
	return unsupported();
}
function parseTree(text) {
	const value = (from, depth) => {
		if (depth > 64) return unsupported();
		const first = text[from];
		if (first === "{") {
			const members = [];
			let i = skip(text, from + 1);
			while (text[i] !== "}") {
				const keyStart = i;
				const keyEnd = endOfString(text, i);
				const key = JSON.parse(text.slice(keyStart, keyEnd));
				i = skip(text, keyEnd);
				if (text[i] !== ":") return unsupported();
				i = skip(text, i + 1);
				const child = value(i, depth + 1);
				members.push({
					key,
					keyStart,
					value: child
				});
				i = skip(text, child.end);
				if (text[i] === ",") i = skip(text, i + 1);
				else if (text[i] !== "}") return unsupported();
			}
			return {
				kind: "object",
				start: from,
				end: i + 1,
				members,
				items: []
			};
		}
		if (first === "[") {
			const items = [];
			let i = skip(text, from + 1);
			while (text[i] !== "]") {
				const child = value(i, depth + 1);
				items.push(child);
				i = skip(text, child.end);
				if (text[i] === ",") i = skip(text, i + 1);
				else if (text[i] !== "]") return unsupported();
			}
			return {
				kind: "array",
				start: from,
				end: i + 1,
				members: [],
				items
			};
		}
		let end = from;
		if (first === "\"") end = endOfString(text, from);
		else while (end < text.length && !WS.has(text[end]) && !",]}".includes(text[end])) end += 1;
		return {
			kind: "scalar",
			start: from,
			end,
			members: [],
			items: []
		};
	};
	return value(skip(text, 0), 1);
}
var effective = (node, key) => node.kind === "object" ? node.members.findLast((member) => member.key === key) : void 0;
function layoutOf(text) {
	const root = parseTree(text.startsWith("﻿") ? text.slice(1) : text);
	const count = (node, key) => node.members.filter((member) => member.key === key).length;
	const hooks = effective(root, "hooks");
	const shadowedEvents = /* @__PURE__ */ new Set();
	const dirtyGroups = /* @__PURE__ */ new Set();
	if (hooks !== void 0 && hooks.value.kind === "object") for (const event of new Set(hooks.value.members.map((member) => member.key))) {
		if (count(hooks.value, event) > 1) shadowedEvents.add(event);
		const list = effective(hooks.value, event)?.value;
		if (list === void 0 || list.kind !== "array") continue;
		list.items.forEach((group, index) => {
			if (group.kind === "object" && group.members.length !== new Set(group.members.map((m) => m.key)).size) dirtyGroups.add(`${event}:${index}`);
		});
	}
	return {
		hooksShadowed: count(root, "hooks") > 1,
		shadowedEvents,
		dirtyGroups
	};
}
function lineIndent(text, at) {
	let i = at;
	while (i > 0 && (text[i - 1] === " " || text[i - 1] === "	")) i -= 1;
	return i === 0 || text[i - 1] === "\n" ? text.slice(i, at) : null;
}
function indentOfLine(text, at) {
	let begin = at;
	while (begin > 0 && text[begin - 1] !== "\n") begin -= 1;
	let end = begin;
	while (text[end] === " " || text[end] === "	") end += 1;
	return text.slice(begin, end);
}
function styleOf(body) {
	const firstBreak = body.indexOf("\n");
	const nl = firstBreak > 0 && body[firstBreak - 1] === "\r" ? "\r\n" : "\n";
	const trimmed = body.trim();
	if (!trimmed.includes("\n") && trimmed.length > 2) return {
		nl,
		unit: null
	};
	return {
		nl,
		unit: body.match(/\n([ \t]+)\S/)?.[1] ?? "  "
	};
}
function print(value, style, indent) {
	const text = JSON.stringify(value, null, style.unit ?? void 0);
	if (style.unit === null) return text;
	return text.split("\n").join(`${style.nl}${indent}`);
}
var cut = (text, start, end, insert = "") => text.slice(0, start) + insert + text.slice(end);
function removeChild(body, node, index) {
	const kids = childrenOf(node);
	const kid = kids[index];
	if (kids.length === 1) {
		const before = body.slice(node.start + 1, kid.from);
		const after = body.slice(kid.to, node.end - 1);
		return before.includes("\n") && after.includes("\n") ? cut(body, node.start + 1, node.end - 1) : cut(body, kid.from, kid.to);
	}
	const next = kids[index + 1];
	if (next !== void 0) return cut(body, kid.from, next.from);
	return cut(body, kids[index - 1].to, kid.to);
}
function insertChild(body, node, text, style) {
	const kids = childrenOf(node);
	const last = kids.at(-1);
	const base = indentOfLine(body, node.start);
	if (last === void 0) {
		if (body.slice(node.start + 1, node.end - 1) !== "" || style.unit === null) return cut(body, node.start + 1, node.start + 1, text);
		return cut(body, node.start + 1, node.end - 1, `${style.nl}${base}${style.unit}${text}${style.nl}${base}`);
	}
	if (!body.slice(node.start, node.end).includes("\n") || style.unit === null) {
		const second = kids[1];
		const spaced = style.unit === null && second === void 0 ? false : second === void 0 || /\s/.test(body.slice(kids[0].to, second.from));
		return cut(body, last.to, last.to, `${spaced ? ", " : ","}${text}`);
	}
	const indent = lineIndent(body, kids[0].from) ?? base + style.unit;
	return cut(body, last.to, last.to, `,${style.nl}${indent}${text}`);
}
function childLayout(body, node, style) {
	const first = childrenOf(node)[0];
	const inline = !body.slice(node.start, node.end).includes("\n");
	const compact = {
		nl: style.nl,
		unit: null
	};
	if (style.unit === null) return {
		indent: "",
		style: compact
	};
	if (first === void 0) return body.slice(node.start + 1, node.end - 1) === "" ? {
		indent: indentOfLine(body, node.start) + style.unit,
		style
	} : {
		indent: "",
		style: compact
	};
	if (inline) return {
		indent: "",
		style: compact
	};
	return {
		indent: lineIndent(body, first.from) ?? indentOfLine(body, node.start) + style.unit,
		style
	};
}
var memberText = (key, value, style) => `${JSON.stringify(key)}${style.unit === null ? ":" : ": "}${value}`;
function resolve$1(root, path) {
	let at = root;
	for (const step of path) {
		if (at === void 0) return void 0;
		at = typeof step === "string" ? effective(at, step)?.value : at.items[step];
	}
	return at;
}
__name(resolve$1, "resolve");
var indexOfEffective = (parent, key) => parent.members.findLastIndex((member) => member.key === key);
function spliceSettings(text, before, plan) {
	try {
		const bom = text.startsWith("﻿") ? "﻿" : "";
		let body = text.slice(bom.length);
		if (!isDeepStrictEqual(JSON.parse(body), before)) return null;
		const style = styleOf(body);
		const edit = (change) => {
			body = change(parseTree(body));
		};
		const hooksPath = ["hooks"];
		if (plan.createHooks) edit((root) => {
			const layout = childLayout(body, root, style);
			const section = {};
			for (const { event, groups } of plan.events) if (groups !== null) section[event] = groups.map((group) => group.value);
			const value = print(section, layout.style, layout.indent);
			return insertChild(body, root, memberText("hooks", value, style), style);
		});
		else for (const { event, groups } of plan.events) {
			const path = [...hooksPath, event];
			const kept = groups ?? [];
			const existing = resolve$1(parseTree(body), path);
			if (existing !== void 0) {
				if (existing.kind !== "array") return null;
				const keptSrc = new Set(kept.flatMap((group) => group.src === null ? [] : [group.src]));
				for (const group of kept) {
					if (group.src === null) continue;
					for (const handler of [...group.removed].sort((a, b) => b - a)) {
						const list = resolve$1(parseTree(body), [
							...path,
							group.src,
							"hooks"
						]);
						if (list === void 0 || list.kind !== "array") return null;
						body = removeChild(body, list, handler);
					}
				}
				for (let src = existing.items.length - 1; src >= 0; src -= 1) {
					if (keptSrc.has(src)) continue;
					const list = resolve$1(parseTree(body), path);
					if (list === void 0 || list.kind !== "array") return null;
					body = removeChild(body, list, src);
				}
			}
			for (const group of kept) {
				if (group.src !== null) continue;
				edit((root) => {
					const hooks = resolve$1(root, hooksPath);
					if (hooks === void 0 || hooks.kind !== "object") throw new Error("no hooks");
					const list = resolve$1(root, path);
					const layout = childLayout(body, list ?? hooks, style);
					if (list !== void 0) return insertChild(body, list, print(group.value, layout.style, layout.indent), style);
					const value = print([group.value], layout.style, layout.indent);
					return insertChild(body, hooks, memberText(event, value, style), style);
				});
			}
			if (groups === null) edit((root) => {
				const hooks = resolve$1(root, hooksPath);
				if (hooks === void 0 || hooks.kind !== "object") throw new Error("no hooks");
				const at = indexOfEffective(hooks, event);
				return at === -1 ? body : removeChild(body, hooks, at);
			});
		}
		if (plan.dropHooks) edit((root) => {
			const at = indexOfEffective(root, "hooks");
			return at === -1 ? body : removeChild(body, root, at);
		});
		const parsed = JSON.parse(body);
		return isDeepStrictEqual(parsed, plan.next) ? bom + body : null;
	} catch {
		return null;
	}
}
// src/server/integrations/claudeHooks/edit.js
function editSettingsText(text, command, enabled, scope) {
	if (text === null && !enabled) return null;
	const base = text ?? "{}\n";
	const value = parseSettings(base);
	const state = inspect(value, command, scope);
	if (enabled ? state === "present" : state === "absent") return null;
	const plan = planEntries(value, command, enabled, layoutOf(base), scope);
	if (plan.events.length === 0) return null;
	const result = spliceSettings(base, value, plan);
	if (result === null) throw new ClaudeHooksError("unsupported_layout");
	assertReadableByHq(result);
	if (inspect(parseSettings(result), command, scope) !== (enabled ? "present" : "absent")) throw new ClaudeHooksError("unsupported_layout");
	return result;
}
// src/server/integrations/claudeHooks/stale.js
var alive$1 = /* @__PURE__ */ __name((pid) => {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return error.code === "EPERM";
	}
}, "alive");
function sweepStaleTemps(dir, names) {
	let entries;
	try {
		entries = readdirSync(dir);
	} catch {
		return;
	}
	for (const entry of entries) {
		const match = entry.match(/^\.(.+)\.(\d+)-[0-9a-f]{8}\.tmp$/);
		if (match === null || !names.includes(match[1])) continue;
		const pid = Number(match[2]);
		if (pid === process.pid || alive$1(pid)) continue;
		try {
			const path = join(dir, entry);
			if (lstatSync(path).isFile()) unlinkName(path);
		} catch {}
	}
}
// src/server/integrations/claudeHooks/ownFiles.js
var MAX_BYTES$1 = {
	[HOOK_SCRIPT]: 262144,
	[REGISTRY_FILE]: 4096
};
var O_DIRECTORY = constants.O_DIRECTORY ?? 0;
var isHqScript = (bytes) => bytes.length <= MAX_BYTES$1["agent-productivity-hook.mjs"] && bytes.subarray(0, 43).toString("utf8") === "// Agent Productivity: the Claude Code hook";
var NEUTRAL_REGISTRY = (pid) => `${JSON.stringify({
	v: 1,
	pid,
	port: 0,
	token: ""
})}\n`;
function readableByHq(name, bytes) {
	if (bytes.length > MAX_BYTES$1[name]) return false;
	return name === "registry.json" ? parseRegistry(bytes) !== null : isHqScript(bytes);
}
function createOwnFiles(paths) {
	const refuse = () => {
		throw new ClaudeHooksError("not_writable");
	};
	function folder(create) {
		if (create) makeOwnerDirs(paths.dataDir);
		let found;
		try {
			found = lstatSync(paths.dir);
		} catch (error) {
			if (codeOf(error) !== "ENOENT") throw error;
		}
		if (found === void 0) {
			if (!create) return "absent";
			try {
				makeDir(paths.dir, 448);
			} catch (error) {
				if (codeOf(error) !== "EEXIST") throw error;
			}
		}
		const fd = openSync(paths.dir, constants.O_RDONLY | O_DIRECTORY | O_NOFOLLOW);
		try {
			const stat = fstatSync(fd);
			const owner = process.getuid?.();
			if (!stat.isDirectory() || owner !== void 0 && stat.uid !== owner) return refuse();
			if (create && (stat.mode & 4095) !== 448) setModePath(paths.dir, 448);
		} finally {
			closeSync(fd);
		}
		if (realpathSync(paths.dir) !== join(realpathSync(paths.dataDir), "claude-hooks")) return refuse();
		return "ok";
	}
	function regular(name) {
		let stat;
		try {
			stat = lstatSync(join(paths.dir, name));
		} catch (error) {
			if (codeOf(error) === "ENOENT") return null;
			throw error;
		}
		if (!stat.isFile() || stat.size > MAX_BYTES$1[name]) return refuse();
		return stat;
	}
	const bytesOf = (name) => readFileSync(join(paths.dir, name), { flag: constants.O_RDONLY | O_NOFOLLOW });
	const isMade = (stat, made) => stat.ino === made.ino && stat.dev === made.dev;
	function write(name, bytes, previous) {
		const target = join(paths.dir, name);
		const data = Buffer.from(typeof bytes === "string" ? Buffer.from(bytes, "utf8") : bytes);
		let temp = null;
		try {
			if (!readableByHq(name, data)) return refuse();
			folder(true);
			sweepStaleTemps(paths.dir, [HOOK_SCRIPT, REGISTRY_FILE]);
			temp = stageTemp(target, data);
			sealForRename(temp, 384, void 0);
			if (previous !== void 0) {
				const stat = regular(name);
				if (stat === null || !isMade(stat, previous) || !bytesOf(name).equals(previous.bytes)) return refuse();
				const again = lstatSync(target);
				if (!isMade(again, previous) || again.ctimeMs !== stat.ctimeMs) return refuse();
			} else try {
				if (lstatSync(target).isDirectory()) return refuse();
			} catch (error) {
				if (codeOf(error) !== "ENOENT") throw error;
			}
			renameOver(temp.path, target);
			const staged = temp;
			temp = null;
			if (!isInstalled(target, staged, 384)) return refuse();
			return {
				bytes: data,
				ino: staged.ino,
				dev: staged.dev
			};
		} catch (error) {
			if (temp !== null) removeIfMade(temp);
			throw error instanceof ClaudeHooksError ? error : new ClaudeHooksError("not_writable");
		}
	}
	return {
		read(name) {
			try {
				if (folder(false) === "absent") return null;
				return regular(name) === null ? null : bytesOf(name);
			} catch (error) {
				throw error instanceof ClaudeHooksError ? error : new ClaudeHooksError("not_writable");
			}
		},
		stat(name) {
			try {
				if (folder(false) === "absent") return null;
				return regular(name);
			} catch (error) {
				throw error instanceof ClaudeHooksError ? error : new ClaudeHooksError("not_writable");
			}
		},
		write,
		remove(name, isOwn) {
			try {
				if (folder(false) === "absent") return "absent";
			} catch {
				return "kept";
			}
			let stat;
			try {
				stat = regular(name);
			} catch {
				return "kept";
			}
			if (stat === null) return "absent";
			let bytes;
			try {
				bytes = bytesOf(name);
			} catch {
				return "kept";
			}
			if (!isOwn(bytes)) return "kept";
			try {
				const again = lstatSync(join(paths.dir, name));
				if (!again.isFile() || again.ino !== stat.ino || again.dev !== stat.dev) return "kept";
				unlinkName(join(paths.dir, name));
				return "removed";
			} catch (error) {
				return codeOf(error) === "ENOENT" ? "absent" : "failed";
			}
		},
		removeIfMade(name, made) {
			try {
				if (folder(false) === "absent") return "absent";
				const stat = regular(name);
				if (stat === null) return "absent";
				if (!isMade(stat, made) || !bytesOf(name).equals(made.bytes)) return "left";
				const again = lstatSync(join(paths.dir, name));
				if (!again.isFile() || !isMade(again, made)) return "left";
				unlinkName(join(paths.dir, name));
				return "removed";
			} catch (error) {
				return codeOf(error) === "ENOENT" ? "absent" : "left";
			}
		},
		replaceIfMade(name, made, bytes) {
			try {
				if (folder(false) === "absent") return "left";
				const stat = regular(name);
				if (stat === null || !isMade(stat, made) || !bytesOf(name).equals(made.bytes)) return "left";
				return write(name, bytes, made);
			} catch {
				return "left";
			}
		},
		identify(name) {
			try {
				if (folder(false) === "absent") return null;
				const stat = regular(name);
				return stat === null ? null : {
					bytes: bytesOf(name),
					ino: stat.ino,
					dev: stat.dev
				};
			} catch {
				return null;
			}
		},
		neutralise(name, made) {
			let fd = null;
			try {
				if (folder(false) === "absent" || regular(name) === null) return false;
				const path = join(paths.dir, name);
				fd = openSync(path, constants.O_RDWR | O_NOFOLLOW | O_NONBLOCK);
				const stat = fstatSync(fd);
				if (!stat.isFile() || !isMade(stat, made) || stat.size !== made.bytes.length) return false;
				const found = Buffer.alloc(made.bytes.length);
				if (readSync(fd, found, 0, found.length, 0) !== found.length || !found.equals(made.bytes)) return false;
				const blank = Buffer.from(NEUTRAL_REGISTRY(process.pid), "utf8");
				if (fstatSync(fd).nlink !== 1) return false;
				truncateOpen(fd, path);
				writeAll(fd, path, blank, true);
				return true;
			} catch {
				return false;
			} finally {
				if (fd !== null) closeSync(fd);
			}
		}
	};
}
function parseRegistry(bytes) {
	try {
		const value = JSON.parse(bytes.toString("utf8"));
		if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
		const record = value;
		const keys = Object.keys(record).sort().join(",");
		const { v, pid, port, token, backgroundWork } = record;
		if (v !== 1 || keys !== "pid,port,token,v" && (keys !== "backgroundWork,pid,port,token,v" || backgroundWork !== true)) return null;
		if (!Number.isSafeInteger(pid) || !Number.isSafeInteger(port) || typeof token !== "string") return null;
		return {
			v: 1,
			pid,
			port,
			token
		};
	} catch {
		return null;
	}
}
// src/server/integrations/claudeHooks/write.js
var DEFAULT_ATTEMPTS = 3;
var RETRY_PAUSE_MS = 25;
var utf8 = new TextDecoder("utf-8", {
	fatal: true,
	ignoreBOM: true
});
var identityOf = (stat) => ({
	dev: stat.dev,
	ino: stat.ino,
	size: stat.size,
	mtimeMs: stat.mtimeMs,
	mode: stat.mode & 4095,
	uid: stat.uid,
	gid: stat.gid
});
var sameIdentity = (a, b) => a === null || b === null ? a === b : a.dev === b.dev && a.ino === b.ino && a.size === b.size && a.mtimeMs === b.mtimeMs && a.mode === b.mode && a.uid === b.uid && a.gid === b.gid;
var same$1 = /* @__PURE__ */ __name((a, b) => a === null || b === null ? a === b : a.equals(b), "same");
var digestOf = (bytes) => bytes === null ? "missing" : createHash("sha256").update(bytes).digest("hex");
var accessible = (path, mode) => {
	try {
		accessSync(path, mode);
		return true;
	} catch {
		return false;
	}
};
var statOrNull = (path) => {
	try {
		return statSync(path);
	} catch {
		return null;
	}
};
var lstatOrNull = (path) => {
	try {
		return lstatSync(path);
	} catch {
		return null;
	}
};
function coincides(path, guard) {
	if (path === guard) return true;
	const other = statOrNull(guard);
	if (other === null) return false;
	if (!other.isDirectory()) {
		const mine = statOrNull(path);
		return mine !== null && mine.dev === other.dev && mine.ino === other.ino;
	}
	for (let at = path;; at = dirname(at)) {
		const here = statOrNull(at);
		if (here !== null && here.dev === other.dev && here.ino === other.ino) return true;
		if (dirname(at) === at) return false;
	}
}
function fileKey(path) {
	try {
		let target = settingsTarget(path);
		try {
			target = realpathSync.native(target);
		} catch (error) {
			if (codeOf(error) !== "ENOENT") throw error;
		}
		const folder = statSync(dirname(target));
		return `${folder.dev}:${folder.ino}/${basename(target)}`;
	} catch {
		return null;
	}
}
var inodeOf = (stat) => `${stat.dev}:${stat.ino}`;
var hasUnlistedName = (links, group) => links > group;
var namesOf = (all, one) => all.filter((other) => other.identity !== null && one.identity !== null && other.identity.dev === one.identity.dev && other.identity.ino === one.identity.ino).length;
function observe(path, forbidden, uid, hold = false) {
	let target;
	let folder;
	try {
		target = settingsTarget(path);
		folder = statSync(dirname(target));
	} catch {
		throw new ClaudeHooksError("unreadable");
	}
	if (forbidden.some((guard) => coincides(target, guard))) throw new ClaudeHooksError("unsupported_shape");
	const folderOk = folder.isDirectory() && accessible(dirname(target), constants.W_OK | constants.X_OK);
	const where = {
		dev: folder.dev,
		ino: folder.ino
	};
	let fd = null;
	try {
		if (hold) fd = openSync(target, constants.O_RDONLY | O_NONBLOCK);
		const stat = fd === null ? statSync(target) : fstatSync(fd);
		if (!stat.isFile() || stat.size > 4194304) throw new ClaudeHooksError("unreadable");
		const mine = uid === void 0 || stat.uid === uid;
		const bytes = fd === null ? readFileSync(target) : readOpen(fd, stat.size);
		if (bytes.length > 4194304) throw new ClaudeHooksError("unreadable");
		const seen = {
			target,
			bytes,
			identity: identityOf(stat),
			folder: where,
			writable: folderOk && mine && (stat.mode & 128) !== 0 && accessible(target, constants.W_OK),
			links: stat.nlink,
			held: fd
		};
		fd = null;
		return seen;
	} catch (error) {
		if (fd !== null) closeSync(fd);
		if (error instanceof ClaudeHooksError) throw error;
		if (codeOf(error) === "ENOENT") return {
			target,
			bytes: null,
			identity: null,
			folder: where,
			writable: folderOk,
			links: 0,
			held: null
		};
		throw new ClaudeHooksError("unreadable");
	}
}
var differs = (now, seen) => now.target !== seen.target || !same$1(now.bytes, seen.bytes) || !sameIdentity(now.identity, seen.identity) || now.folder.dev !== seen.folder.dev || now.folder.ino !== seen.folder.ino;
function release(seen) {
	if (seen.held === null) return;
	try {
		closeSync(seen.held);
	} finally {
		seen.held = null;
	}
}
function writtenSince(seen) {
	if (seen.held === null || seen.bytes === null) return null;
	try {
		const bytes = readOpen(seen.held, fstatSync(seen.held).size);
		return bytes.equals(seen.bytes) ? null : bytes;
	} catch {
		return null;
	}
}
var currentUid = () => process.getuid?.();
function textOf(bytes) {
	if (bytes === null) return null;
	try {
		return utf8.decode(bytes);
	} catch {
		throw new ClaudeHooksError("unreadable");
	}
}
function readSettingsFile(path, forbidden = [], uid = currentUid()) {
	const seen = observe(path, forbidden, uid);
	return {
		text: textOf(seen.bytes),
		exists: seen.bytes !== null,
		writable: seen.writable,
		target: seen.target,
		digest: digestOf(seen.bytes),
		inode: seen.identity === null ? null : inodeOf(seen.identity),
		links: seen.links
	};
}
function backupConflicts(backup, target, forbidden, others = []) {
	let real;
	try {
		real = join(realpathSync(dirname(backup)), basename(backup));
	} catch {
		return true;
	}
	if (real === target || forbidden.some((guard) => coincides(real, guard))) return true;
	if (others.some((other) => other === real || coincides(real, other))) return true;
	const found = lstatOrNull(real);
	if (found === null) return false;
	return [
		target,
		...others,
		...forbidden
	].some((path) => {
		const there = statOrNull(path);
		return there !== null && !there.isDirectory() && there.dev === found.dev && there.ino === found.ino;
	});
}
function backUp(backup, bytes, named) {
	if (lstatOrNull(backup) !== null) {
		existingBackupIsUsable(backup, named);
		return {
			made: null,
			strayTemp: false
		};
	}
	let temp = null;
	let published = null;
	try {
		temp = stageTemp(backup, bytes);
		if (!isInstalled(temp.path, temp)) throw new Error("not read back");
		try {
			linkNew(temp.path, backup);
		} catch (error) {
			if (codeOf(error) !== "EEXIST") throw error;
			existingBackupIsUsable(backup, named);
			return {
				made: null,
				strayTemp: removeIfMade(temp) === "left"
			};
		}
		published = {
			path: backup,
			dev: temp.dev,
			ino: temp.ino,
			bytes
		};
		if (!isInstalled(backup, published)) throw new Error("not read back");
		return {
			made: published,
			strayTemp: removeIfMade(temp) === "left"
		};
	} catch (error) {
		if (published !== null) removeIfMade(published);
		if (temp !== null) removeIfMade(temp);
		throw error;
	}
}
function existingBackupIsUsable(backup, named) {
	if (!lstatSync(backup).isFile()) throw new ClaudeHooksError("not_writable");
	const fd = openSync(backup, constants.O_RDONLY | O_NOFOLLOW | O_NONBLOCK);
	try {
		const stat = fstatSync(fd);
		if (!stat.isFile()) throw new ClaudeHooksError("not_writable");
		if (stat.size === 0 || stat.size > 4194304) throw new ClaudeHooksError("backup_unusable", [named]);
		try {
			parseSettings(utf8.decode(readOpen(fd, stat.size)));
		} catch {
			throw new ClaudeHooksError("backup_unusable", [named]);
		}
	} finally {
		closeSync(fd);
	}
}
function backupIsUnusable(backup) {
	try {
		existingBackupIsUsable(backup, "");
		return false;
	} catch (error) {
		return error instanceof ClaudeHooksError && error.failure === "backup_unusable";
	}
}
async function editSettingsFiles(files, plan, options = {}) {
	const attempts = options.attempts ?? DEFAULT_ATTEMPTS;
	const pause = options.pause ?? ((ms) => new Promise((done) => setTimeout(done, ms)));
	const forbidden = options.forbidden ?? [];
	const step = options.onStep ?? (() => void 0);
	const label = options.label ?? ((path) => path);
	const uid = options.uid ?? currentUid();
	const left = /* @__PURE__ */ new Set();
	try {
		const changed = await run();
		if (left.size > 0) options.report?.([...left]);
		return changed;
	} catch (error) {
		throw error instanceof ClaudeHooksError ? error.with([...left]) : error;
	}
	async function run() {
		for (let attempt = 1;; attempt += 1) {
			const observed = files.map((file) => observe(file.path, forbidden, uid));
			const keys = new Set(observed.map((seen) => fileKey(seen.target)));
			if (keys.size !== files.length || keys.has(null)) throw new ClaudeHooksError("not_writable");
			if (observed.some((seen) => hasUnlistedName(seen.links, namesOf(observed, seen)))) throw new ClaudeHooksError("not_writable");
			const texts = plan(files.map((file, i) => ({
				path: file.path,
				text: textOf(observed[i].bytes),
				target: observed[i].target,
				digest: digestOf(observed[i].bytes)
			})));
			const staged = [];
			const committed = [];
			const attention = [];
			let done = false;
			const discard = () => {
				for (const item of staged) {
					for (const made of [item.temp, item.undo]) if (made !== null && removeIfMade(made) === "left") left.add("temp");
					if (item.backup !== null && !attention.includes(label(item.file.path))) {
						if (removeIfMade(item.backup) === "left") left.add("backup");
					}
				}
			};
			try {
				for (const [i, file] of files.entries()) {
					const text = texts[i];
					if (text === null || text === void 0) continue;
					const seen = observed[i];
					const item = {
						file,
						seen,
						next: Buffer.from(text, "utf8"),
						temp: null,
						undo: null,
						backup: null
					};
					staged.push(item);
					try {
						if (!seen.writable) throw new ClaudeHooksError("not_writable");
						if (backupConflicts(file.backup, seen.target, forbidden, observed.filter((_, j) => j !== i).map((other) => other.target))) throw new ClaudeHooksError("not_writable");
						sweepStaleTemps(dirname(seen.target), [basename(seen.target)]);
						sweepStaleTemps(dirname(file.backup), [basename(file.backup)]);
						item.temp = stageTemp(seen.target, item.next);
						if (seen.bytes !== null) item.undo = stageTemp(seen.target, seen.bytes);
					} catch (error) {
						if (error instanceof ClaudeHooksError) throw error;
						throw new ClaudeHooksError("not_writable");
					}
					step("staged", file.path);
				}
				if (staged.length === 0) return [];
				try {
					for (const item of staged) {
						if (item.seen.bytes === null) continue;
						step("before_backup", item.file.path);
						const copy = backUp(item.file.backup, item.seen.bytes, label(item.file.backup));
						item.backup = copy.made;
						if (copy.strayTemp) left.add("temp");
						step("after_backup", item.file.path);
					}
				} catch (error) {
					throw error instanceof ClaudeHooksError ? error : new ClaudeHooksError("not_writable");
				}
				let retry = false;
				let failure = null;
				for (const item of staged) {
					step("before_commit", item.file.path);
					const temp = item.temp;
					const mode = item.seen.identity?.mode ?? 384;
					try {
						sealForRename(temp, mode, item.seen.identity?.gid);
					} catch {
						let moved = false;
						try {
							moved = differs(observe(item.file.path, forbidden, uid), item.seen);
						} catch {}
						if (moved) retry = true;
						else failure = new ClaudeHooksError("not_writable");
						break;
					}
					step("sealed", item.file.path);
					const original = item.seen.identity;
					const listedNames = 1 + observed.filter((other) => {
						if (other === item.seen || original === null || other.identity === null) return false;
						if (inodeOf(other.identity) !== inodeOf(original)) return false;
						const linked = lstatOrNull(other.target);
						return linked !== null && linked.isFile() && inodeOf(linked) === inodeOf(original);
					}).length;
					let now;
					try {
						now = observe(item.file.path, forbidden, uid, true);
					} catch (error) {
						failure = error;
						break;
					}
					if (!now.writable) {
						release(now);
						failure = new ClaudeHooksError("not_writable");
						break;
					}
					if (differs(now, item.seen)) {
						release(now);
						retry = true;
						break;
					}
					if (hasUnlistedName(now.links, listedNames)) {
						release(now);
						failure = new ClaudeHooksError("not_writable");
						break;
					}
					step("observed", item.file.path);
					try {
						if (item.seen.bytes === null) linkNew(temp.path, item.seen.target);
						else renameOver(temp.path, item.seen.target);
					} catch (error) {
						release(now);
						if (codeOf(error) === "EEXIST") retry = true;
						else failure = new ClaudeHooksError("not_writable");
						break;
					}
					const late = writtenSince(now);
					release(now);
					item.temp = null;
					if (item.seen.bytes === null) removeIfMade(temp);
					const placed = lstatOrNull(item.seen.target);
					committed.push({
						staged: item,
						ino: temp.ino,
						dev: temp.dev,
						installed: placed === null ? null : identityOf(placed)
					});
					if (!isInstalled(item.seen.target, temp, mode)) {
						failure = new ClaudeHooksError("not_writable");
						break;
					}
					if (late !== null) {
						committed.pop();
						retry = true;
						try {
							reinstate(item, late, temp, mode);
						} catch {
							attention.push(label(item.file.path));
						}
						break;
					}
					step("after_commit", item.file.path);
				}
				if (!retry && failure === null) {
					done = true;
					return committed.map((entry) => entry.staged.file.path);
				}
				for (const { staged: item, ino, dev, installed } of committed.reverse()) try {
					const still = (current) => current.target === item.seen.target && same$1(current.bytes, item.next) && current.identity?.ino === ino && current.identity.dev === dev && sameIdentity(current.identity, installed) && current.folder.dev === item.seen.folder.dev && current.folder.ino === item.seen.folder.ino && current.writable && !hasUnlistedName(current.links, 1);
					if (item.seen.bytes === null) {
						if (!still(observe(item.file.path, forbidden, uid))) throw new Error("changed since");
						const named = lstatSync(item.seen.target);
						if (!named.isFile() || named.ino !== ino || named.dev !== dev) throw new Error("changed since");
						unlinkName(item.seen.target);
						if (observe(item.file.path, forbidden, uid).bytes !== null) throw new Error("not restored");
					} else restore(item, still);
				} catch {
					attention.push(label(item.file.path));
				}
				if (attention.length > 0) throw new ClaudeHooksError("rollback_failed", attention.reverse());
				if (failure !== null) throw failure;
				if (attempt >= attempts) throw new ClaudeHooksError("conflict");
			} finally {
				if (!done) discard();
				else for (const item of staged) if (item.undo !== null && removeIfMade(item.undo) === "left") left.add("temp");
			}
			await pause(RETRY_PAUSE_MS * attempt);
		}
	}
	function restore(item, still) {
		const original = item.seen.bytes;
		const mode = item.seen.identity.mode;
		const gid = item.seen.identity.gid;
		let source = null;
		if (item.undo !== null) try {
			sealForRename(item.undo, mode, gid);
			source = item.undo;
		} catch {}
		if (source === null) {
			const fresh = stageTemp(item.seen.target, original);
			try {
				sealForRename(fresh, mode, gid);
			} catch (error) {
				removeIfMade(fresh);
				throw error;
			}
			source = fresh;
		}
		step("restore_sealed", item.file.path);
		let current = null;
		try {
			current = observe(item.file.path, forbidden, uid, true);
			if (!still(current)) throw new Error("changed since");
			step("restore_observed", item.file.path);
			renameOver(source.path, item.seen.target);
		} catch (error) {
			if (current !== null) release(current);
			if (source !== item.undo) removeIfMade(source);
			throw error;
		}
		const late = writtenSince(current);
		release(current);
		if (source === item.undo) item.undo = null;
		if (!isInstalled(item.seen.target, source, mode)) throw new Error("not restored");
		if (late !== null) {
			reinstate(item, late, source, mode);
			throw new Error("saved meanwhile");
		}
	}
	function reinstate(item, late, placed, mode) {
		const fresh = stageTemp(item.seen.target, late);
		try {
			sealForRename(fresh, mode, item.seen.identity?.gid);
			if (!isInstalled(item.seen.target, placed, mode)) throw new Error("changed since");
			renameOver(fresh.path, item.seen.target);
		} catch (error) {
			removeIfMade(fresh);
			throw error;
		}
		if (!isInstalled(item.seen.target, fresh, mode)) throw new Error("not restored");
	}
}
// src/server/integrations/claudeHooks/index.js
var SETTINGS_FILE = "settings.json";
var STATE_CACHE_MS = 5e3;
var MAX_VERDICTS = 64;
var PREVIOUS_SCRIPT_SHA256 = /* @__PURE__ */ new Set(["23486d5311471d225e30c6d204c4f3a7821118dced86b910d72fa569901fbe29", "2032cc7880331b40ad4bdddbbfcbdbe5cea25af69906fa5a1c47e033f796f487"]);
var ASSET = join(globalThis.process.getBuiltinModule("node:path").join(import.meta.dirname, "../integrations/claudeHooks"), "assets", "claude-hook.mjs");
function displayPath(path, home) {
	return path.startsWith(home + sep) ? `~${path.slice(home.length)}` : path;
}
var fileReason = (blocked) => {
	const known = ClaudeHooksFileReason.safeParse(blocked);
	return known.success ? known.data : "unreadable";
};
var alive = (pid) => {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return error.code === "EPERM";
	}
};
var isRemovableRegistry = (bytes) => {
	const registry = parseRegistry(bytes);
	return registry !== null && (registry.pid === process.pid || !alive(registry.pid));
};
function createClaudeHooks(options) {
	const { logger, env, home } = options;
	const now = options.now ?? Date.now;
	const paths = hookPaths(options.dataDir);
	const node = options.nodePath ?? process.execPath;
	const nodeUsable = options.nodeUsable ?? nodeIsUsable;
	const description = {
		node,
		script: paths.script,
		electron: !!process.versions["electron"] && node === process.execPath
	};
	const command = isSupportedCommand(description) ? renderHookCommand(description) : null;
	const asset = options.assetPath ?? ASSET;
	const own = createOwnFiles(paths);
	const ownFolder = displayPath(paths.dir, home);
	let chain = Promise.resolve();
	let address = null;
	let closed = false;
	let cached = null;
	let published = null;
	const verdicts = /* @__PURE__ */ new Map();
	const exclusive = (task) => {
		const run = chain.then(task, task);
		chain = run.catch(() => void 0);
		return run;
	};
	function targets() {
		const seen = /* @__PURE__ */ new Set();
		const files = [];
		for (const raw of claudeConfigDirs({
			env,
			home
		})) {
			const dir = resolve(raw);
			try {
				if (!statSync(dir).isDirectory()) continue;
			} catch {
				continue;
			}
			const file = join(dir, SETTINGS_FILE);
			let key = fileKey(file);
			if (key === null) try {
				key = settingsTarget(file);
			} catch {
				key = file;
			}
			if (seen.has(key)) continue;
			seen.add(key);
			files.push(file);
		}
		return files;
	}
	const forbidden = () => [
		paths.script,
		paths.registry,
		paths.dir
	].map((path) => {
		try {
			return settingsTarget(path);
		} catch {
			return path;
		}
	});
	function inspectFile(path, scope) {
		try {
			const read = readSettingsFile(path, forbidden(), options.uid ?? process.getuid?.());
			const entries = inspect(parseSettings(read.text), command ?? "", scope);
			return {
				path,
				target: read.target,
				exists: read.exists,
				text: read.text,
				digest: read.digest,
				entries,
				blocked: read.writable ? null : "not_writable",
				inode: read.inode,
				links: read.links,
				backupUnusable: false
			};
		} catch (error) {
			const blocked = error instanceof ClaudeHooksError ? error.failure : "unreadable";
			return {
				path,
				target: path,
				exists: existsSync(path),
				text: null,
				digest: `blocked:${blocked}`,
				entries: null,
				blocked,
				inode: null,
				links: 0,
				backupUnusable: false
			};
		}
	}
	function inspectAll(scope) {
		const files = targets().map((path) => inspectFile(path, scope));
		const resolved = forbidden();
		for (const file of files) {
			if (file.blocked !== null) continue;
			const others = files.filter((other) => other !== file).map((other) => other.target);
			const backup = `${file.path}${BACKUP_SUFFIX}`;
			if (backupConflicts(backup, file.target, resolved, others)) file.blocked = "not_writable";
			else if (file.inode !== null && hasUnlistedName(file.links, files.filter((other) => other.inode === file.inode).length)) file.blocked = "not_writable";
			else if (file.exists) file.backupUnusable = backupIsUnusable(backup);
		}
		return files;
	}
	const assetBytes = () => readFileSync(asset);
	function scriptState() {
		try {
			const stat = own.stat(HOOK_SCRIPT);
			if (stat === null) return "missing";
			const found = own.read(HOOK_SCRIPT);
			if (found === null) return "missing";
			return found.equals(assetBytes()) && scriptFileIsUsable(stat, paths.script) ? "current" : "differs";
		} catch {
			return "differs";
		}
	}
	function upgradePreviousScript() {
		const previous = own.identify(HOOK_SCRIPT);
		if (previous === null || !PREVIOUS_SCRIPT_SHA256.has(createHash("sha256").update(previous.bytes).digest("hex"))) return false;
		const stat = own.stat(HOOK_SCRIPT);
		if (stat === null || stat.dev !== previous.dev || stat.ino !== previous.ino || stat.nlink !== 1 || (stat.mode & 4095) !== 384 || !scriptFileIsUsable(stat, paths.script)) return false;
		return own.replaceIfMade("agent-productivity-hook.mjs", previous, assetBytes()) !== "left" && scriptState() === "current";
	}
	function leftoverFiles() {
		const items = [];
		const made = {};
		const script = own.identify(HOOK_SCRIPT);
		if (script !== null && isHqScript(script.bytes)) {
			items.push("script");
			made.script = script;
		}
		const registry = own.identify(REGISTRY_FILE);
		if (registry !== null && isRemovableRegistry(registry.bytes)) {
			items.push("registry");
			made.registry = registry;
		}
		return {
			items,
			made
		};
	}
	const registryText = () => {
		if (address === null) return "";
		return `${JSON.stringify({
			v: 1,
			pid: process.pid,
			port: address.port,
			token: address.token
		})}\n`;
	};
	function registryState() {
		if (address === null) return "idle";
		try {
			if (own.identify("registry.json") === null) return "undelivered";
			const read = registryAsScriptReadsIt(paths.dir);
			return read !== null && read.pid === process.pid && read.port === address.port && read.token === address.token ? "delivers" : "undelivered";
		} catch {
			return "undelivered";
		}
	}
	const ownState = () => {
		const left = leftoverFiles();
		return {
			script: scriptState(),
			node: command === null || nodeUsable(node),
			registry: registryState(),
			leftover: left.items,
			leftoverMade: left.made
		};
	};
	const readDisk = (scope) => ({
		files: inspectAll(scope),
		...ownState()
	});
	function textFor(text, enabled, scope) {
		if (enabled && command === null) throw new ClaudeHooksError("unsupported_path");
		return editSettingsText(text, command ?? "", enabled, scope);
	}
	function verdictOf(file, enabled, scope) {
		if (file.blocked !== null) return fileReason(file.blocked);
		const key = `${enabled}\0${file.target}\0${file.digest}\0${command ?? ""}\0${scope ? "scoped" : ""}`;
		const known = verdicts.get(key);
		if (known !== void 0) return known;
		let verdict;
		try {
			verdict = textFor(file.text, enabled, scope) === null ? "none" : "change";
		} catch (error) {
			verdict = error instanceof ClaudeHooksError ? fileReason(error.failure) : "unsupported_layout";
		}
		if (verdicts.size >= MAX_VERDICTS) verdicts.clear();
		verdicts.set(key, verdict);
		return verdict;
	}
	const verdictWithBackup = (file, enabled, scope) => {
		const verdict = verdictOf(file, enabled, scope);
		return verdict === "change" && file.backupUnusable ? "backup_unusable" : verdict;
	};
	const rowOf = (file) => ({
		target: file.target,
		digest: file.digest,
		state: file.blocked !== null ? "blocked" : file.entries ?? "absent",
		backupUnusable: file.backupUnusable
	});
	const leftoverKey = (state) => state.leftover.map((name) => {
		const seen = state.leftoverMade[name];
		return [
			name,
			seen?.dev ?? null,
			seen?.ino ?? null,
			seen === void 0 ? null : createHash("sha256").update(seen.bytes).digest("hex")
		];
	});
	function fingerprint(action, rows, state) {
		return createHash("sha256").update(JSON.stringify({
			v: 5,
			action,
			command: command ?? "",
			events: CLAUDE_HOOK_EVENTS,
			script: state.script,
			node: state.node,
			registry: state.registry,
			leftover: leftoverKey(state),
			files: rows
		})).digest("hex");
	}
	const actionOf = (enabled, files) => !enabled ? "off" : files.some((file) => file.entries === "present" || file.entries === "needs_repair") ? "repair" : "on";
	function view(file, edit) {
		const reason = file.blocked !== null ? fileReason(file.blocked) : edit !== "none" && edit !== "change" ? edit : null;
		return {
			path: displayPath(file.path, home),
			exists: file.exists,
			state: reason !== null ? "blocked" : file.entries ?? "absent",
			reason
		};
	}
	function planFor(action, disk, scope) {
		const enabled = action !== "off";
		const files = [];
		for (const file of disk.files) {
			const verdict = verdictWithBackup(file, enabled, scope);
			if (verdict !== "none") files.push(view(file, verdict));
		}
		const ownFiles = [];
		if (action === "off") ownFiles.push(...disk.leftover);
		else {
			if (disk.script !== "current") ownFiles.push("script");
			if (disk.registry === "undelivered" || address !== null && registryState() !== "delivers") ownFiles.push("registry");
		}
		return {
			preview: fingerprint(action, disk.files.map(rowOf), disk),
			files,
			ownFiles
		};
	}
	function stateOf(disk) {
		const { files } = disk;
		if (files.length === 0) return {
			state: "unavailable",
			reason: "no_claude_folder",
			actions: []
		};
		const hasEntries = files.some((file) => file.entries === "present" || file.entries === "needs_repair");
		if (command === null) return hasEntries ? {
			state: "needs_repair",
			reason: "unsupported_path",
			actions: ["off"]
		} : {
			state: "unavailable",
			reason: "unsupported_path",
			actions: []
		};
		if (files.some((file) => file.blocked !== null)) return {
			state: "unavailable",
			reason: "settings_blocked",
			actions: []
		};
		if (files.every((file) => file.entries === "absent")) {
			if (files.some((file) => verdictWithBackup(file, true) !== "change" && verdictWithBackup(file, true) !== "none")) return {
				state: "unavailable",
				reason: "settings_blocked",
				actions: []
			};
			return disk.leftover.length > 0 ? {
				state: "off",
				reason: "cleanup_incomplete",
				actions: ["on", "off"]
			} : {
				state: "off",
				reason: null,
				actions: ["on"]
			};
		}
		if (!files.every((file) => file.entries === "present")) return {
			state: "needs_repair",
			reason: "entries_changed",
			actions: ["repair", "off"]
		};
		if (disk.script !== "current") return {
			state: "needs_repair",
			reason: "script_missing",
			actions: ["repair", "off"]
		};
		if (!disk.node) return {
			state: "needs_repair",
			reason: "node_missing",
			actions: ["off"]
		};
		if (disk.registry === "undelivered") return {
			state: "needs_repair",
			reason: "registry_unpublished",
			actions: ["repair", "off"]
		};
		return {
			state: "on",
			reason: null,
			actions: ["off"]
		};
	}
	function compute(withPlans) {
		const disk = readDisk();
		const { state, reason, actions } = stateOf(disk);
		const unavailable = state === "unavailable" && reason === "settings_blocked";
		const files = disk.files.map((file) => view(file, unavailable && file.blocked === null ? verdictWithBackup(file, true) : "none"));
		const plans = {};
		if (withPlans) for (const action of actions) plans[action] = planFor(action, disk);
		const first = actions[0];
		return {
			state,
			reason,
			files,
			events: [...CLAUDE_HOOK_EVENTS],
			command: command ?? "",
			preview: fingerprint(first ?? "on", disk.files.map(rowOf), disk),
			plans,
			leftover: disk.leftover.length > 0 && state === "off" ? {
				folder: ownFolder,
				items: disk.leftover
			} : null,
			ownFolder
		};
	}
	function switchHasEntries() {
		const found = inspectAll();
		return found.length > 0 && found.every((file) => file.blocked === null) && found.some((file) => file.entries !== "absent");
	}
	const warn = (message, code) => logger.warn(message, {
		source: "hq_hooks",
		code
	});
	function publish(undo) {
		if (address === null) throw new ClaudeHooksError("registry_failed");
		const text = registryText();
		if (parseRegistryBytes(Buffer.from(text, "utf8")) === null) throw new ClaudeHooksError("registry_failed");
		let previous = null;
		try {
			previous = own.read(REGISTRY_FILE);
		} catch {
			previous = null;
		}
		let made;
		try {
			made = own.write(REGISTRY_FILE, text);
		} catch {
			throw new ClaudeHooksError("registry_failed");
		}
		undo?.push({
			name: REGISTRY_FILE,
			wrote: made,
			previous
		});
		let back = null;
		try {
			back = own.read(REGISTRY_FILE);
		} catch {
			back = null;
		}
		if (back === null || back.toString("utf8") !== text || registryState() !== "delivers") {
			if (undo === void 0) own.removeIfMade(REGISTRY_FILE, made);
			throw new ClaudeHooksError("registry_failed");
		}
		published = {
			text,
			made
		};
	}
	function undoArtifacts(undo, wasPublished) {
		const left = /* @__PURE__ */ new Set();
		published = wasPublished;
		for (const step of undo.reverse()) {
			let restored;
			try {
				if (step.previous === null) restored = own.removeIfMade(step.name, step.wrote) !== "left";
				else {
					const back = own.replaceIfMade(step.name, step.wrote, step.previous);
					restored = back !== "left";
					if (back !== "left" && step.name === "registry.json" && wasPublished !== null && step.previous.toString("utf8") === wasPublished.text) published = {
						text: wasPublished.text,
						made: back
					};
				}
			} catch {
				restored = false;
			}
			if (!restored) left.add(step.name === "agent-productivity-hook.mjs" ? "script" : "registry");
		}
		if (left.size > 0) warn("hq hooks cleanup incomplete", "cleanup_incomplete");
		return [...left];
	}
	function prepareArtifacts(write) {
		const undo = [];
		const wasPublished = published;
		try {
			if (write.includes("script")) {
				let previousScript = null;
				try {
					previousScript = own.read(HOOK_SCRIPT);
				} catch {
					previousScript = null;
				}
				undo.push({
					name: HOOK_SCRIPT,
					wrote: own.write(HOOK_SCRIPT, assetBytes()),
					previous: previousScript
				});
			}
			if (write.includes("registry")) publish(undo);
		} catch (error) {
			const left = undoArtifacts(undo, wasPublished);
			throw (error instanceof ClaudeHooksError ? error : new ClaudeHooksError("not_writable")).with(left);
		}
		return {
			undo,
			wasPublished
		};
	}
	function cleanUp(items, recorded) {
		const registry = recorded.registry;
		if (items.includes("registry") && registry !== void 0) {
			const result = own.removeIfMade(REGISTRY_FILE, registry);
			if (result === "removed" || result === "absent") published = null;
			else own.neutralise(REGISTRY_FILE, registry);
		}
		const script = recorded.script;
		if (items.includes("script") && script !== void 0) own.removeIfMade(HOOK_SCRIPT, script);
		if (leftoverFiles().items.length > 0) warn("hq hooks cleanup incomplete", "cleanup_incomplete");
	}
	const ownKey = (state) => JSON.stringify([
		state.script,
		state.node,
		state.registry,
		leftoverKey(state)
	]);
	async function change(enabled, setOptions) {
		const { preview } = setOptions;
		const scoped = !enabled && setOptions.currentInstallationOnly;
		const scriptKey = scoped ? fileKey(paths.script) : null;
		const scope = scoped ? (candidate) => candidate === paths.script || scriptKey !== null && scriptKey === fileKey(candidate) : void 0;
		if (enabled && command === null) throw new ClaudeHooksError("unsupported_path");
		const readForChange = () => {
			const disk = readDisk(scope);
			if (scope === void 0) return disk;
			const hasArtifacts = disk.script !== "missing" || disk.leftover.length > 0;
			return {
				...disk,
				files: disk.files.filter((file) => file.entries !== "absent" && (file.entries !== null || hasArtifacts))
			};
		};
		const disk = readForChange();
		if (enabled && disk.files.length === 0) throw new ClaudeHooksError("no_folder");
		const action = actionOf(enabled, disk.files);
		const current = (rows, state) => fingerprint(action, rows, state);
		const confirmed = current(disk.files.map(rowOf), disk);
		if (preview !== void 0 && confirmed !== preview) throw new ClaudeHooksError("stale_preview");
		for (const file of disk.files) {
			if (!(enabled || file.entries !== "absent")) continue;
			const verdict = verdictWithBackup(file, enabled, scope);
			if (verdict === "backup_unusable") throw new ClaudeHooksError(verdict, [displayPath(`${file.path}${BACKUP_SUFFIX}`, home)]);
			if (verdict !== "none" && verdict !== "change") throw new ClaudeHooksError(verdict);
		}
		const again = readForChange();
		if (current(again.files.map(rowOf), again) !== confirmed) throw new ClaudeHooksError("stale_preview");
		const plan = planFor(action, again, scope);
		const artifacts = enabled ? prepareArtifacts(plan.ownFiles) : null;
		const expected = ownKey(artifacts === null ? again : ownState());
		try {
			await editSettingsFiles(again.files.map((file) => ({
				path: file.path,
				backup: `${file.path}${BACKUP_SUFFIX}`
			})), (seen) => {
				if (preview !== void 0) {
					const rows = seen.map((file) => ({
						target: file.target,
						digest: file.digest,
						state: file.text === null ? "absent" : inspect(parseSettings(file.text), command ?? "", scope),
						backupUnusable: file.text !== null && backupIsUnusable(`${file.path}.agent-productivity-backup`)
					}));
					if (current(rows, again) !== preview) throw new ClaudeHooksError("stale_preview");
				}
				if (ownKey(ownState()) !== expected) throw new ClaudeHooksError("stale_preview");
				return seen.map((file) => textFor(file.text, enabled, scope));
			}, {
				forbidden: forbidden(),
				label: (path) => displayPath(path, home),
				report: () => warn("hq hooks cleanup incomplete", "cleanup_incomplete"),
				...options.pause === void 0 ? {} : { pause: options.pause },
				...options.onStep === void 0 ? {} : { onStep: options.onStep },
				...options.uid === void 0 ? {} : { uid: options.uid }
			});
		} catch (error) {
			if (artifacts !== null && !(error instanceof ClaudeHooksError && error.failure === "rollback_failed")) {
				const left = undoArtifacts(artifacts.undo, artifacts.wasPublished);
				if (error instanceof ClaudeHooksError) throw error.with(left);
			}
			throw error;
		}
		if (!enabled) cleanUp(plan.ownFiles, again.leftoverMade);
	}
	return {
		paths,
		status: async () => compute(true),
		async state() {
			if (cached !== null && now() - cached.at < STATE_CACHE_MS) return cached.state;
			let state;
			try {
				state = compute(false).state;
			} catch {
				return "unavailable";
			}
			cached = {
				at: now(),
				state
			};
			return state;
		},
		set(enabled, setOptions = {}) {
			return exclusive(async () => {
				if (closed) throw new ClaudeHooksError("no_folder");
				cached = null;
				try {
					await change(enabled, setOptions);
				} catch (error) {
					const failure = error instanceof ClaudeHooksError ? error : new ClaudeHooksError("not_writable");
					warn("hq hooks failed", failure.failure);
					throw failure;
				}
				cached = null;
				options.onDeliveryChange?.(enabled && published !== null);
				logger.info(enabled ? "hq hooks enabled" : "hq hooks disabled", { source: "hq_hooks" });
				try {
					if (!enabled && setOptions.currentInstallationOnly && leftoverFiles().items.length > 0) throw new ClaudeHooksError("not_writable");
					return compute(true);
				} catch {
					throw new ClaudeHooksError("not_writable");
				}
			});
		},
		listening(next) {
			return exclusive(async () => {
				address = next;
				if (closed) return;
				try {
					if (switchHasEntries() && (scriptState() === "current" || upgradePreviousScript())) {
						if (registryState() !== "delivers") publish();
						else {
							const found = own.identify(REGISTRY_FILE);
							if (found !== null) published = {
								text: registryText(),
								made: found
							};
						}
						options.onDeliveryChange?.(published !== null);
						cached = null;
					} else if (leftoverFiles().items.length > 0) warn("hq hooks cleanup incomplete", "cleanup_incomplete");
				} catch {
					warn("hq hooks registry failed", "registry_failed");
				}
			});
		},
		async close() {
			closed = true;
			try {
				await chain;
			} catch {}
			address = null;
			cached = null;
			const mine = published;
			published = null;
			if (mine === null) return;
			try {
				if (own.removeIfMade("registry.json", mine.made) === "left") {
					own.neutralise(REGISTRY_FILE, mine.made);
					warn("hq hooks cleanup incomplete", "cleanup_incomplete");
				}
			} catch {
				warn("hq hooks cleanup incomplete", "cleanup_incomplete");
			}
		}
	};
}
var newHookToken = () => randomBytes(32).toString("base64url");
// src/server/db/queries/hq.js
var liveSessionKey = (provider, sessionId) => `${provider}:${sessionId}`;
var CHUNK = 200;
function readLiveSessionLabels(db, keys) {
	const labels = /* @__PURE__ */ new Map();
	for (const provider of [
		"claude",
		"codex",
		"antigravity"
	]) {
		const ids = [...new Set(keys.filter((key) => key.provider === provider).map((key) => key.sessionId))];
		for (let at = 0; at < ids.length; at += CHUNK) {
			const chunk = ids.slice(at, at + CHUNK);
			const rows = db.prepare(`SELECT provider, provider_session_id, recorded_name, repo_id, workspace_label FROM session
           WHERE provider = ? AND provider_session_id IN (${chunk.map(() => "?").join(", ")})`).all(provider, ...chunk);
			for (const row of rows) labels.set(liveSessionKey(row.provider, row.provider_session_id), {
				title: row.recorded_name,
				repo: row.repo_id,
				workspace: row.workspace_label
			});
		}
	}
	return labels;
}
// src/server/db/queries/setup.js
var COMPLETED_AT = "setup_completed_at";
var TIMEZONE = "report_timezone";
var SETUP_RESET_PENDING = "setup_reset_pending";
var isResetSetupPending = (db) => getMeta(db, SETUP_RESET_PENDING) === "1";
function readSetupState(db) {
	const stored = getMeta(db, COMPLETED_AT);
	if (stored === null) return {
		complete: false,
		completedAt: null
	};
	const at = Number(stored);
	return {
		complete: true,
		completedAt: Number.isSafeInteger(at) && at > 0 ? at : null
	};
}
function completeSetup(db, input) {
	return inTransaction(db, () => {
		const firstTime = getMeta(db, COMPLETED_AT) === null;
		if (firstTime) {
			setMeta(db, COMPLETED_AT, String(input.at));
			db.prepare("DELETE FROM app_meta WHERE key = ?").run(SETUP_RESET_PENDING);
		}
		setMeta(db, TIMEZONE, input.timezone);
		return { firstTime };
	});
}
// src/server/db/queries/runs.js
function markRunningRunsInterrupted(db, nowMs) {
	const rows = db.prepare("SELECT id, per_source_json FROM refresh_run WHERE state = 'running'").all();
	const update = db.prepare(`UPDATE refresh_run SET state = 'interrupted', finished_at = ?, per_source_json = ?,
       link_rebuild_result = CASE WHEN link_rebuild_result = 'pending' THEN 'interrupted' ELSE link_rebuild_result END
     WHERE id = ?`);
	for (const row of rows) update.run(nowMs, closeSources(row.per_source_json), row.id);
	return rows.length;
}
function closeSources(json) {
	try {
		const sources = JSON.parse(json);
		for (const entry of Object.values(sources)) if (entry && (entry.state === "queued" || entry.state === "running")) {
			entry.state = "failed";
			entry.message = "The app stopped before this finished.";
		}
		return JSON.stringify(sources);
	} catch {
		return "{}";
	}
}
// src/shared/contracts/browser-handoff.js
var PASEO_BROWSER_SESSION_HEADER = "X-Agent-Productivity-Browser-Session";
var PASEO_HANDOFF_PATH = "/api/paseo-handoff";
var BrowserHandoffToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
var BrowserHandoffRequest = z.strictObject({ ticket: BrowserHandoffToken });
z.strictObject({ credential: BrowserHandoffToken });
// src/server/http/browser-handoff.js
var operations = {
	GET: [
		/^\/api\/(?:bootstrap|hq|overview|series|year|models|records|sources|paseo-quota)$/,
		/^\/api\/work-review(?:\/(?:account|automation))?$/,
		/^\/api\/prs(?:\/[^/]+)?$/,
		/^\/api\/usage\/(?:categories|groups(?:\/[^/]+\/roots)?)$/,
		/^\/api\/repos(?:\/discover)?$/,
		/^\/api\/refresh\/\d+$/,
		/^\/api\/accounts\/(?:github|chatgpt)\/connect\/[^/]+$/
	],
	POST: [
		/^\/api\/(?:refresh|repos)$/,
		/^\/api\/repos\/[^/]+\/[^/]+\/recheck$/,
		/^\/api\/paseo-quota\/(?:claude|codex)\/check$/,
		/^\/api\/accounts\/(?:github|chatgpt)\/(?:connect|disconnect)$/,
		/^\/api\/work-review\/(?:account\/(?:connect|disconnect)|automation|generate)$/
	],
	PUT: [/^\/api\/prs\/[^/]+\/links\/\d+$/, /^\/api\/accounts\/github\/app$/],
	DELETE: [/^\/api\/prs\/[^/]+\/links\/\d+$/, /^\/api\/repos\/[^/]+\/[^/]+$/]
};
var appPage = /^\/paseo(?:\/(?:trends|delivery|usage|hq|sources)?)?$/;
var appAsset = /^\/assets\/[a-z0-9_.-]+-[a-z0-9_-]{8}\.(?:js|css|woff2)$/i;
var TICKET_AGE_MS = 12e4;
var SESSION_AGE_MS = 288e5;
var MAX_ACTIVE = 256;
var unavailable$1 = { error: {
	code: "forbidden_origin",
	message: "Reopen the dashboard from Paseo.",
	retryable: false
} };
function createBrowserHandoff(origin, now) {
	const tickets = /* @__PURE__ */ new Map();
	const sessions = /* @__PURE__ */ new Map();
	let active = true;
	function issue(store, age) {
		if (!active) return null;
		const time = now();
		for (const [token, expires] of store) if (expires <= time) store.delete(token);
		if (store.size >= MAX_ACTIVE) return null;
		const token = randomBytes(32).toString("base64url");
		const expiresAt = time + age;
		store.set(token, expiresAt);
		return {
			token,
			expiresAt
		};
	}
	const limitBody = bodyLimit({ maxSize: 1024 });
	const exchange = async (c) => {
		if (c.req.header("origin") !== origin) return c.json(unavailable$1, 403);
		const input = BrowserHandoffRequest.safeParse(await c.req.json().catch(() => null));
		if (!input.success) throw new ApiError("invalid_input", "Invalid browser handoff request.");
		const { ticket } = input.data;
		const expires = tickets.get(ticket);
		tickets.delete(ticket);
		if (!active || expires === void 0 || expires <= now()) return c.json(unavailable$1, 401);
		const session = issue(sessions, SESSION_AGE_MS);
		if (!session) return c.json(unavailable$1, 503);
		return c.json({ credential: session.token });
	};
	function authorize(owner) {
		return async (c, next) => {
			const { method, path } = c.req;
			if (method === "GET" && (appPage.test(path) || appAsset.test(path) || path === "/logbook.svg" || path === "/appearance.js")) return next();
			const header = c.req.header(PASEO_BROWSER_SESSION_HEADER);
			if (!path.startsWith("/api/") || header === void 0) return owner(c, next);
			const credential = BrowserHandoffToken.safeParse(header);
			const expires = credential.success ? sessions.get(credential.data) : void 0;
			if (!active || expires === void 0 || expires <= now()) return c.json(unavailable$1, 401);
			if (!operations[method]?.some((route) => route.test(path))) return c.json(unavailable$1, 403);
			if (method !== "GET" && c.req.header("origin") !== origin) return c.json(unavailable$1, 403);
			return next();
		};
	}
	return {
		limitBody,
		exchange,
		authorize,
		issueTicket() {
			const issued = issue(tickets, TICKET_AGE_MS);
			return issued && {
				ticket: issued.token,
				expiresAt: issued.expiresAt
			};
		},
		close() {
			active = false;
			tickets.clear();
			sessions.clear();
		}
	};
}
// src/server/db/queries/reset.js
function clearAppData(db, timezone) {
	db.exec("PRAGMA secure_delete = ON");
	inTransaction(db, () => {
		db.exec(`
      DELETE FROM work_review_version;
      DELETE FROM work_review_note;
      DELETE FROM owner_link_decision;
      DELETE FROM pr_session_link;
      DELETE FROM pr_commit;
      DELETE FROM pull_request;
      DELETE FROM github_repo_slug;
      DELETE FROM github_sync_pass;
      DELETE FROM repo;
      DELETE FROM session_ref;
      DELETE FROM usage_event;
      DELETE FROM claude_legacy_candidate;
      DELETE FROM session;
      DELETE FROM source_file;
      DELETE FROM paseo_agent;
      DELETE FROM source_state;
      DELETE FROM account_daily_tokens;
      DELETE FROM account_snapshot;
      DELETE FROM chatgpt_report_read;
      DELETE FROM refresh_run;
      DELETE FROM app_meta WHERE key <> 'schema_version';
    `);
		setMeta(db, "install_id", randomUUID());
		setMeta(db, "report_timezone", timezone);
		setMeta(db, SETUP_RESET_PENDING, "1");
		setMeta(db, "github_gh_disconnected", "1");
		setMeta(db, GITHUB_APP_DISCONNECTED, "1");
		setMeta(db, CHATGPT_DISCONNECTED, "1");
	});
}
function checkpointResetData(db) {
	return db.prepare("PRAGMA wal_checkpoint(TRUNCATE)").get()?.["busy"] === 0;
}
// src/server/services/reset.js
var RESET_PATH = "/api/setup/reset";
function finishResetStorage(db) {
	if (!checkpointResetData(db)) throw new ApiError("internal", "Another local process is reading HQ’s database. Close that reader and try again.");
}
function createResetService(deps) {
	const active = /* @__PURE__ */ new Set();
	let resetting = false;
	const busy = () => new ApiError("reset_in_progress", "The app is resetting. Try again in a moment.");
	return {
		running: () => resetting,
		enter() {
			if (resetting) throw busy();
			let release;
			const request = new Promise((resolve) => {
				release = resolve;
			});
			active.add(request);
			return () => {
				active.delete(request);
				release();
			};
		},
		async reset() {
			if (resetting) throw busy();
			resetting = true;
			let cleanupStarted = false;
			try {
				await Promise.all(active);
				if (!readSetupState(deps.db).complete) {
					if (isResetSetupPending(deps.db)) finishResetStorage(deps.db);
					return;
				}
				await deps.runner.idle();
				const clearGithub = deps.github?.prepareReset?.();
				cleanupStarted = true;
				deps.clearLegacyCapture?.();
				clearGithub?.();
				deps.chatgpt?.clearFlows?.();
				if (deps.claudeHooks) try {
					if ((await deps.claudeHooks.set(false, { currentInstallationOnly: true })).leftover !== null) throw new Error("Claude Code hook files remain");
				} catch {
					throw new ApiError("claude_hooks_blocked", "HQ couldn’t remove its Claude Code hooks. Check the hooks section on this page, then try again.");
				}
				await deps.clearRuntime?.();
				clearAppData(deps.db, deps.timezone);
				finishResetStorage(deps.db);
			} catch (error) {
				if (!cleanupStarted) throw error;
				const failure = error instanceof ApiError ? error : new ApiError("internal", "Try resetting the app again.");
				throw new ApiError(failure.code, `The reset didn’t finish. Some connections or hooks may already be off. ${failure.message}`, {
					status: failure.status,
					retryable: failure.retryable
				});
			} finally {
				resetting = false;
			}
		}
	};
}
// src/server/http/errors.js
function correlation() {
	return async (c, next) => {
		c.set("correlationId", randomUUID());
		await next();
	};
}
var envelope = (code, message, retryable, details) => ({ error: {
	code,
	message,
	retryable,
	...details ? { details } : {}
} });
function fieldsOf(error) {
	const fields = {};
	for (const issue of error.issues) fields[issue.path.join(".") || "_"] ??= issue.message;
	return fields;
}
function errorHandler(logger) {
	return (error, c) => {
		const correlationId = c.get("correlationId");
		if (error instanceof ApiError) return c.json(error.toEnvelope(), error.status);
		if (error instanceof ZodError) return c.json(envelope("invalid_input", "Some values are not valid.", false, { fields: fieldsOf(error) }), 400);
		if (error instanceof HTTPException && error.status < 500) return c.json(envelope("invalid_input", "The request could not be read.", false), error.status);
		logger.error("unhandled error", {
			source: "http",
			code: "internal",
			correlationId,
			error
		});
		return c.json(envelope("internal", "Something went wrong on this computer. Try again.", true, { correlationId }), 500);
	};
}
var apiNotFound = (c) => c.json(envelope("not_found", "There is nothing at this address.", false), 404);
// src/server/http/guards.js
var CSRF_HEADER = "X-Agent-Productivity-Request";
var CONTENT_SECURITY_POLICY = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'";
var allowedHosts = (port) => /* @__PURE__ */ new Set([`${LOOPBACK_HOST}:${port}`, `localhost:${port}`]);
var forbidden = (message) => ({ error: {
	code: "forbidden_origin",
	message,
	retryable: false
} });
function hostGuard(port, logger, remoteHost) {
	const hosts = remoteHost === void 0 ? allowedHosts(port) : /* @__PURE__ */ new Set([remoteHost]);
	return async (c, next) => {
		const host = c.req.header("host")?.toLowerCase();
		if (!host || !hosts.has(host)) {
			logger.warn("rejected request: unexpected Host", {
				source: "http",
				code: "forbidden_origin",
				host: host?.slice(0, 100) ?? null
			});
			return c.json(forbidden("This request was not addressed to this computer’s own address."), 421);
		}
		await next();
	};
}
function tailscaleOwnerGuard(ownerLogin) {
	return async (c, next) => {
		if (c.req.header("Tailscale-User-Login") !== ownerLogin || c.req.header("Tailscale-Funnel-Request") !== void 0) return c.json(forbidden("Open this dashboard through Tailscale Serve as its owner."), 403);
		await next();
	};
}
var isJson = (contentType) => /^application\/json\s*(;|$)/i.test(contentType?.trim() ?? "");
function csrfGuard(logger) {
	return async (c, next) => {
		if (c.req.method !== "GET") {
			if (!(c.req.header("X-Agent-Productivity-Request") === "1") || !isJson(c.req.header("content-type"))) {
				logger.warn("rejected request: missing app header or JSON content type", {
					source: "http",
					code: "forbidden_origin",
					method: c.req.method
				});
				return c.json(forbidden(`Requests that change data must send "${CSRF_HEADER}: 1" and a JSON content type.`), 403);
			}
		}
		await next();
	};
}
function securityHeaders() {
	return async (c, next) => {
		await next();
		if (!c.res.headers.has("Content-Security-Policy")) c.header("Content-Security-Policy", CONTENT_SECURITY_POLICY);
		c.header("Cache-Control", "no-store");
		c.header("X-Content-Type-Options", "nosniff");
		if (!c.res.headers.has("Referrer-Policy")) c.header("Referrer-Policy", "no-referrer");
	};
}
// src/server/http/routes/accounts.js
var ACCOUNTS = [
	"github",
	"chatgpt",
	"claude"
];
function accountOf(raw) {
	const found = ACCOUNTS.find((account) => account === raw);
	if (!found) throw new ApiError("not_found", "There is no account with that name.");
	return found;
}
function githubOf(github) {
	if (!github) throw new ApiError("github_not_connected", "GitHub sign-in isn’t available in this session.");
	return github;
}
async function readJson(request) {
	const body = await request.text();
	if (body.trim() === "") return {};
	try {
		return JSON.parse(body);
	} catch {
		throw new ApiError("invalid_input", "The request body isn’t valid JSON.");
	}
}
var notYet = (name) => new ApiError("invalid_input", `${name} sign-in isn’t available yet.`, { status: 422 });
function accountRoutes(deps) {
	const app = new Hono();
	app.post("/api/accounts/:account/connect", async (c) => {
		switch (accountOf(c.req.param("account"))) {
			case "github": return c.json(await githubOf(deps.github).connect());
			case "chatgpt":
				if (!deps.chatgpt) throw notYet("ChatGPT");
				return c.json(await deps.chatgpt.connect(c.env?.remoteOrca === true ? "device" : "browser"));
			case "claude": throw new ApiError("invalid_input", "Use Sources to check plan limits with your Claude Code sign-in.", { status: 422 });
		}
	});
	app.get("/api/accounts/:account/connect/:loginId", async (c) => {
		const account = accountOf(c.req.param("account"));
		if (account === "chatgpt" && deps.chatgpt) return c.json(deps.chatgpt.poll(c.req.param("loginId")));
		if (account !== "github") throw new ApiError("not_found", "That sign-in is not running here. Start again.");
		return c.json(await githubOf(deps.github).poll(c.req.param("loginId")));
	});
	app.post("/api/accounts/:account/disconnect", async (c) => {
		switch (accountOf(c.req.param("account"))) {
			case "github": return c.json(await githubOf(deps.github).disconnect());
			case "chatgpt": {
				const chatgpt = deps.chatgpt;
				if (!chatgpt) throw notYet("ChatGPT");
				return c.json(deps.disconnectChatgpt ? await deps.disconnectChatgpt(() => chatgpt.disconnect()) : chatgpt.disconnect());
			}
			case "claude": throw new ApiError("invalid_input", "Claude has no sign-in to disconnect here.", { status: 422 });
		}
	});
	const claudeOf = () => {
		if (!deps.claude) throw new ApiError("invalid_input", "Claude plan limits aren’t available in this session.", { status: 422 });
		return deps.claude;
	};
	app.post("/api/accounts/claude/plan-limits/check", async (c) => {
		if (c.env?.remoteOrca !== void 0) throw new ApiError("invalid_input", "Claude plan checks are unavailable in Orca.", { status: 422 });
		if (deps.paseoManaged) throw new ApiError("invalid_input", "Use the weekly quota check in this Paseo session.", { status: 422 });
		const request = ClaudePlanLimitsCheckRequest.safeParse(Object.keys(c.req.query()).length === 0 ? await readJson(c.req.raw) : null);
		if (!request.success) throw new ApiError("invalid_input", "Send an empty body for a plan check, or set mode to refresh for previously checked limits.");
		return c.json(await claudeOf().check(request.data.mode));
	});
	app.get("/api/accounts/claude/usage-capture/preview", async (c) => {
		const claude = claudeOf();
		const action = CapturePreviewAction.safeParse(c.req.query("action") ?? "remove");
		if (!action.success) throw new ApiError("invalid_input", "Only the legacy capture removal preview is available.");
		return c.json(await claude.preview(action.data));
	});
	app.put("/api/accounts/claude/usage-capture", async (c) => {
		const claude = claudeOf();
		const parsed = UsageCaptureRequest.safeParse(await readJson(c.req.raw));
		if (!parsed.success) throw new ApiError("invalid_input", "Some values are not valid.", { details: { fields: { action: "Send begin_remove or verify_remove for legacy capture." } } });
		return c.json(await claude.change(parsed.data));
	});
	app.put("/api/accounts/github/app", async (c) => {
		const github = githubOf(deps.github);
		const body = await readJson(c.req.raw);
		const fields = typeof body === "object" && body !== null && !Array.isArray(body) ? body : null;
		if (fields === null || Object.keys(fields).some((key) => key !== "clientId")) throw new ApiError("invalid_input", "Send only the client ID. This app never needs a client secret and never accepts one.", { details: { fields: { clientId: "Send {\"clientId\": \"…\"} and nothing else." } } });
		if (typeof fields["clientId"] !== "string") throw new ApiError("invalid_input", "Some values are not valid.", { details: { fields: { clientId: "Paste the Client ID from your GitHub App’s settings page." } } });
		return c.json(github.saveClientId(fields["clientId"]));
	});
	return app;
}
// src/server/db/queries/bootstrap.js
var ACCOUNT_SOURCES = /* @__PURE__ */ new Set([
	"github",
	"chatgpt_account",
	"claude_account"
]);
function readBootstrapRows(db) {
	const sources = db.prepare("SELECT source_id, status FROM source_state WHERE status IN ('failed', 'denied', 'needspassword') ORDER BY source_id IN ('github', 'chatgpt_account', 'claude_account'), source_id").all();
	const repos = db.prepare("SELECT id, display_name FROM repo WHERE tracking_state = 'active' AND access_state = 'inaccessible' ORDER BY id").all();
	return {
		setupComplete: getMeta(db, "setup_completed_at") !== null,
		githubLogin: getMeta(db, "github_login"),
		greetingName: getMeta(db, "github_name"),
		attention: [...sources.map((s) => ({
			kind: ACCOUNT_SOURCES.has(s.source_id) ? "account" : "source",
			id: s.source_id,
			status: s.status,
			displayName: s.source_id
		})), ...repos.map((r) => ({
			kind: "repo",
			id: r.id,
			status: "inaccessible",
			displayName: r.display_name
		}))]
	};
}
// src/server/services/bootstrap.js
var NAMES$1 = {
	codex: "Codex",
	claude: "Claude Code",
	paseo: "Paseo",
	github: "GitHub",
	chatgpt_account: "ChatGPT",
	claude_account: "Claude"
};
var SENTENCE = {
	failed: (name) => `${name} couldn’t be refreshed.`,
	denied: (name) => `Access to ${name} was denied.`,
	needspassword: (name) => `${name} needs a password. Agent Productivity HQ doesn’t use it.`,
	inaccessible: (name) => `GitHub no longer grants access to ${name}.`
};
function buildBootstrap(db, options) {
	const rows = readBootstrapRows(db);
	const today = todayIn(options.nowMs, options.timezone);
	return {
		setupComplete: rows.setupComplete,
		timezone: options.timezone,
		today,
		lookbackStart: lookbackStart(today),
		githubLogin: rows.githubLogin,
		greetingName: rows.greetingName,
		issues: rows.attention.map((item) => {
			const name = item.kind === "repo" ? item.displayName : NAMES$1[item.id] ?? item.id;
			const label = (SENTENCE[item.status] ?? ((n) => `${n} needs attention.`))(name);
			return {
				kind: item.kind,
				id: item.id,
				label
			};
		})
	};
}
// src/server/http/routes/bootstrap.js
function bootstrapRoutes(deps) {
	const app = new Hono();
	app.get("/api/bootstrap", (c) => {
		const answer = buildBootstrap(deps.db, {
			nowMs: deps.now(),
			timezone: deps.timezone
		});
		return c.json(deps.paseoVersion === void 0 ? answer : {
			...answer,
			paseoManaged: true,
			version: deps.paseoVersion
		});
	});
	return app;
}
// src/server/http/routes/health.js
function healthRoutes(deps) {
	const app = new Hono();
	app.get("/api/health", (c) => {
		const body = {
			status: "ok",
			version: deps.version,
			schemaVersion: getSchemaVersion(deps.db)
		};
		return c.json(body);
	});
	return app;
}
// src/server/services/hq/gate.js
function createDemandGate(options) {
	let state = "stopped";
	let restart = false;
	let closed = false;
	let timer = null;
	let stopping = Promise.resolve();
	const disarm = () => {
		if (timer !== null) clearTimeout(timer);
		timer = null;
	};
	const arm = () => {
		disarm();
		timer = setTimeout(stopNow, options.idleMs);
		timer.unref();
	};
	function stopNow() {
		disarm();
		if (state !== "running") return;
		state = "stopping";
		stopping = options.stop().catch(() => void 0).then(() => {
			state = "stopped";
			if (restart && !closed) {
				restart = false;
				state = "running";
				options.start();
				arm();
			}
			restart = false;
		});
	}
	async function stop() {
		restart = false;
		stopNow();
		await stopping;
	}
	return {
		stop,
		touch() {
			if (closed) return;
			if (state === "stopping") {
				restart = true;
				return;
			}
			if (state === "stopped") {
				state = "running";
				options.start();
			}
			arm();
		},
		active: () => state !== "stopped",
		async close() {
			closed = true;
			await stop();
		}
	};
}
var IDLE_VISIBLE_MS = 18e5;
var waitReasonOf = (kind) => kind === "question" ? "question" : kind === "plan" ? "plan_approval" : "permission";
function mapLiveState(agent, now) {
	if (agent.archived) return null;
	const attentionSince = agent.attentionAt ?? agent.updatedAt;
	const recent = now - agent.updatedAt < IDLE_VISIBLE_MS;
	if (agent.pendingPermissionKind !== null || agent.attentionReason === "permission") return {
		state: "waiting",
		activity: "none",
		waitReason: waitReasonOf(agent.pendingPermissionKind),
		since: attentionSince
	};
	if (agent.status === "error" || agent.providerUnavailable || agent.attentionReason === "error") return agent.requiresAttention || agent.backgroundWorkActive || recent ? {
		state: "error",
		activity: "none",
		waitReason: null,
		since: attentionSince
	} : null;
	if (agent.status === "running" || agent.hasActiveTurn) return {
		state: "working",
		activity: "none",
		waitReason: null,
		since: agent.turnStartedAt ?? agent.updatedAt
	};
	if (agent.status === "initializing") return {
		state: "starting",
		activity: "none",
		waitReason: null,
		since: agent.updatedAt
	};
	if (agent.requiresAttention && agent.attentionReason === "finished") return {
		state: "finished",
		activity: "none",
		waitReason: null,
		since: attentionSince
	};
	if (agent.status === "closed") return agent.backgroundWorkActive || now - agent.updatedAt < 6e4 ? {
		state: "finished",
		activity: "none",
		waitReason: null,
		since: agent.updatedAt
	} : null;
	if (agent.attentionReason === "finished" && agent.attentionAt !== null && now - agent.attentionAt < 6e5) return {
		state: "finished",
		activity: "none",
		waitReason: null,
		since: agent.attentionAt
	};
	return agent.backgroundWorkActive || recent ? {
		state: "idle",
		activity: "none",
		waitReason: null,
		since: agent.updatedAt
	} : null;
}
var MEMO_KEEP_MS = 18e5;
var MEMO_MAX = 500;
var toIso = (ms) => new Date(ms).toISOString();
function keyId(key) {
	return `a${createHash("sha256").update(key).digest("hex").slice(0, 12)}`;
}
var createKeyMemo = () => ({
	ids: /* @__PURE__ */ new Map(),
	owners: /* @__PURE__ */ new Map(),
	polls: 0
});
function lastSegment(path) {
	if (path === null) return null;
	return clipped(path.split(/[\\/]+/).filter((part) => part !== "").at(-1) ?? null, MAX_LIVE_TITLE_CHARS);
}
var RECENT_RANK = 5;
function rankOf(shown) {
	if (shown.state === "waiting") return 0;
	if (shown.state === "error" && shown.reviewPending !== false) return 1;
	if (shown.state === "working" || shown.state === "starting" || shown.backgroundWorkActive || shown.backgroundSubagent || shown.backgroundWork?.stale === false) return 2;
	if (shown.reviewPending) return 3;
	return RECENT_RANK;
}
var byRecency = (a, b) => b.lastActivityAt - a.lastActivityAt;
function mergeShown(paseo, live, transcript) {
	const activity = live.state === "working" && transcript !== null && transcript.state === "working" ? transcript.activity : live.activity;
	const unreadResult = live.state === "finished" && paseo.attentionReason === "finished" && paseo.requiresAttention === true;
	return {
		state: live.state,
		activity,
		waitReason: live.waitReason,
		confidence: "reported",
		since: live.since,
		lastActivityAt: Math.max(paseo.updatedAt, transcript?.lastActivityAt ?? 0),
		reviewPending: live.state === "error" ? paseo.requiresAttention : unreadResult || void 0,
		backgroundWorkActive: paseo.backgroundWorkActive,
		confirmedEmpty: paseo.reportsEmptyThread && transcript === null
	};
}
function fromHook(record, transcript, now) {
	const lineAt = transcript !== null && transcript.lastActivityAt <= now + 6e4 ? transcript.lastActivityAt : null;
	if (lineAt !== null && record.at < lineAt) return null;
	const base = {
		activity: "none",
		confidence: "reported",
		lastActivityAt: Math.max(record.at, lineAt ?? 0)
	};
	switch (record.kind) {
		case "end": return "ended";
		case "permission": return {
			...base,
			state: "waiting",
			waitReason: transcript?.state === "waiting" && transcript.waitReason !== null && transcript.waitReason !== "permission" ? transcript.waitReason : "permission",
			since: record.at
		};
		case "idle": return {
			...base,
			state: "idle",
			waitReason: null,
			since: record.at
		};
		case "stop":
			if (now - record.at < 6e4) return {
				...base,
				state: "finished",
				waitReason: null,
				since: record.at
			};
			return {
				...base,
				state: "idle",
				waitReason: null,
				since: record.at + FINISHED_VISIBLE_MS
			};
		case "start": return transcript === null && now - record.at < 3e4 ? {
			...base,
			state: "starting",
			waitReason: null,
			since: record.at
		} : null;
	}
}
var byText = (a, b) => a < b ? -1 : a > b ? 1 : 0;
function conformAgents(agents) {
	const valid = agents.filter((agent) => HqAgent.safeParse(agent).success);
	const ids = new Set(valid.map((agent) => agent.id));
	return {
		agents: valid.map((agent) => agent.parentId !== null && !ids.has(agent.parentId) ? {
			...agent,
			parentId: null,
			parentAway: true
		} : agent),
		dropped: agents.length - valid.length
	};
}
function buildRoster(input) {
	const repoOf = input.repoOf ?? (() => null);
	const memo = input.memo ?? createKeyMemo();
	const now = liveTime(input.now, input.now) === null ? Date.now() : input.now;
	let repaired = 0;
	const timeOf = (ms) => {
		const valid = liveTime(ms, now);
		if (valid === null) repaired += 1;
		return valid ?? now;
	};
	const timeOrNull = (ms) => {
		if (ms === null) return null;
		const valid = liveTime(ms, now);
		if (valid === null) repaired += 1;
		return valid;
	};
	const paseoAgents = input.agents.map((agent) => ({
		...agent,
		updatedAt: timeOf(agent.updatedAt),
		createdAt: timeOrNull(agent.createdAt),
		attentionAt: timeOrNull(agent.attentionAt),
		turnStartedAt: timeOrNull(agent.turnStartedAt)
	}));
	const sessions = (input.transcripts ?? []).map((agent) => ({
		...agent,
		since: timeOf(agent.since),
		lastActivityAt: timeOf(agent.lastActivityAt),
		startedAt: timeOrNull(agent.startedAt)
	}));
	const transcriptByKey = /* @__PURE__ */ new Map();
	for (const agent of sessions.sort(byRecency)) {
		const key = liveSessionKey(agent.provider, agent.sessionId);
		if (!transcriptByKey.has(key)) transcriptByKey.set(key, agent);
	}
	const previousPoll = memo.polls;
	memo.polls += 1;
	const poll = memo.polls;
	for (const [key, held] of memo.ids) if (now - held.seenAt > MEMO_KEEP_MS) memo.ids.delete(key);
	for (const [key, held] of memo.owners) if (now - held.seenAt > MEMO_KEEP_MS) memo.owners.delete(key);
	const visible = [];
	const expired = [];
	const groups = /* @__PURE__ */ new Map();
	for (const agent of paseoAgents) {
		const provider = liveProvider(agent.provider);
		const sessionKey = agent.sessionId !== null && provider !== "other" ? `${provider}:${agent.sessionId}` : null;
		const live = mapLiveState(agent, now);
		if (live === null) {
			if (!agent.archived) expired.push({
				agent,
				sessionKey
			});
			continue;
		}
		const claimant = {
			agent,
			live,
			sessionKey
		};
		visible.push(claimant);
		if (sessionKey !== null) groups.set(sessionKey, [...groups.get(sessionKey) ?? [], claimant]);
	}
	const owners = /* @__PURE__ */ new Map();
	for (const [key, group] of groups) {
		const remembered = memo.owners.get(key)?.agent;
		const sticky = group.find((claimant) => claimant.agent.id === remembered);
		const [best] = [...group].sort((a, b) => b.agent.updatedAt - a.agent.updatedAt || byText(a.agent.id, b.agent.id));
		const owner = sticky ?? best;
		if (owner === void 0) continue;
		owners.set(key, owner);
		memo.owners.set(key, {
			agent: owner.agent.id,
			seenAt: now,
			poll
		});
	}
	const entities = [];
	const claimed = /* @__PURE__ */ new Set();
	for (const { agent, live, sessionKey } of visible) {
		const owns = sessionKey !== null && owners.get(sessionKey)?.agent === agent;
		const transcript = owns ? transcriptByKey.get(sessionKey) ?? null : null;
		if (owns && transcript !== null) claimed.add(sessionKey);
		entities.push({
			paseo: agent,
			transcript,
			hook: null,
			identity: `paseo:${agent.id}`,
			session: owns ? sessionKey : null,
			keys: [`paseo:${agent.id}`, ...owns ? [sessionKey] : []],
			sortKey: agent.id,
			shown: mergeShown(agent, live, transcript)
		});
	}
	const hookViews = /* @__PURE__ */ new Map();
	for (const [sessionId, record] of input.hooks ?? []) {
		const at = liveTime(record.at, now);
		if (at === null) {
			repaired += 1;
			continue;
		}
		hookViews.set(liveSessionKey("claude", sessionId), {
			...record,
			at,
			sessionId
		});
	}
	for (const [key, transcript] of transcriptByKey) {
		if (claimed.has(key)) continue;
		const view = transcript.parentSessionId === null ? hookViews.get(key) ?? null : null;
		const spoken = view === null ? null : fromHook(view, transcript, now);
		if (spoken === "ended") continue;
		entities.push({
			paseo: null,
			transcript,
			hook: view,
			identity: key,
			session: key,
			keys: [key],
			sortKey: key,
			shown: spoken ?? {
				state: transcript.state,
				activity: transcript.state === "working" ? transcript.activity : "none",
				waitReason: transcript.waitReason,
				confidence: "inferred",
				since: transcript.since,
				lastActivityAt: transcript.lastActivityAt
			}
		});
	}
	for (const [key, view] of hookViews) {
		if (transcriptByKey.has(key) || owners.has(key)) continue;
		const spoken = fromHook(view, null, now);
		if (spoken === null || spoken === "ended") continue;
		entities.push({
			paseo: null,
			transcript: null,
			hook: view,
			identity: key,
			session: key,
			keys: [key],
			sortKey: key,
			shown: spoken
		});
	}
	const backgroundChildren = /* @__PURE__ */ new Map();
	const represented = new Map(entities.map((entity) => [entity.session, entity]));
	for (const [sessionId, snapshot] of input.background ?? []) {
		const at = liveTime(snapshot.at, now);
		if (at === null || snapshot.tasks.length === 0) continue;
		const session = liveSessionKey("claude", sessionId);
		let entity = represented.get(session);
		if (entity?.shown.backgroundWorkActive || entity?.transcript?.parentSessionId) continue;
		if (entity === void 0 && (transcriptByKey.has(session) || hookViews.get(session)?.kind === "end")) continue;
		const stale = now - at >= DROP_AFTER_MS;
		const backgroundWork = {
			reportedAt: toIso(at),
			stale,
			subagents: 0,
			shellJobs: 0,
			monitors: 0
		};
		const counted = /* @__PURE__ */ new Set();
		const children = /* @__PURE__ */ new Set();
		for (const task of snapshot.tasks) {
			const stem = task.type === "subagent" && !task.id.startsWith("agent-") ? `agent-${task.id}` : task.id;
			const key = `${task.type}:${stem}`;
			if (counted.has(key)) continue;
			counted.add(key);
			if (task.type === "subagent") {
				backgroundWork.subagents += 1;
				if (!stale) children.add(claudeSubagentSessionId(sessionId, stem));
			} else if (task.type === "shell") backgroundWork.shellJobs += 1;
			else backgroundWork.monitors += 1;
		}
		if (entity === void 0) {
			entity = {
				paseo: null,
				transcript: null,
				hook: {
					sessionId,
					kind: "stop",
					at,
					cwd: snapshot.cwd
				},
				identity: session,
				session,
				keys: [session],
				sortKey: session,
				shown: {
					state: "idle",
					activity: "none",
					waitReason: null,
					confidence: "reported",
					since: at,
					lastActivityAt: at
				}
			};
			entities.push(entity);
		}
		entity.shown.backgroundWork = backgroundWork;
		entity.shown.confirmedEmpty = false;
		if (children.size > 0) backgroundChildren.set(sessionId, children);
	}
	for (const entity of entities) {
		const transcript = entity.transcript;
		if (transcript?.provider === "claude" && transcript.parentSessionId !== null && backgroundChildren.get(transcript.parentSessionId)?.has(transcript.sessionId)) entity.shown.backgroundSubagent = true;
	}
	const activeSessions = new Set(entities.map((entity) => entity.session));
	const contextualSessions = /* @__PURE__ */ new Set();
	expired.sort((a, b) => b.agent.updatedAt - a.agent.updatedAt || byText(a.agent.id, b.agent.id));
	for (const { agent, sessionKey } of expired) {
		const session = sessionKey !== null && !activeSessions.has(sessionKey) && !contextualSessions.has(sessionKey) ? sessionKey : null;
		if (session !== null) contextualSessions.add(session);
		const identity = `paseo:${agent.id}`;
		entities.push({
			paseo: agent,
			transcript: null,
			hook: null,
			identity,
			session,
			keys: [identity, ...session === null ? [] : [session]],
			sortKey: agent.id,
			shown: {
				state: "idle",
				activity: "none",
				waitReason: null,
				confidence: "reported",
				since: agent.updatedAt,
				lastActivityAt: agent.updatedAt
			},
			ancestorOnly: true
		});
	}
	const contextParents = [...(input.claudeParents ?? []).map((parent) => ({
		provider: "claude",
		parent
	})), ...(input.antigravityParents ?? []).map((parent) => ({
		provider: "antigravity",
		parent
	}))].sort((a, b) => b.parent.lastActivityAt - a.parent.lastActivityAt);
	for (const { provider, parent } of contextParents) {
		const session = liveSessionKey(provider, parent.sessionId);
		if (activeSessions.has(session) || contextualSessions.has(session)) continue;
		const at = liveTime(parent.lastActivityAt, now);
		if (at === null || now - at < 9e5) continue;
		const idle = {
			state: "idle",
			activity: "none",
			waitReason: null,
			since: at,
			lastActivityAt: at
		};
		const transcript = {
			...parent,
			...idle,
			provider,
			parentSessionId: null,
			startedAt: null
		};
		const hook = provider === "claude" ? hookViews.get(session) : void 0;
		if (hook && fromHook(hook, transcript, now) === "ended") continue;
		contextualSessions.add(session);
		entities.push({
			paseo: null,
			transcript,
			hook: null,
			identity: session,
			session,
			keys: [session],
			sortKey: session,
			shown: {
				...idle,
				confidence: "inferred"
			},
			ancestorOnly: true
		});
	}
	const workerRuns = /* @__PURE__ */ new Set();
	const workerSessions = /* @__PURE__ */ new Set();
	const workers = [...input.workers ?? []].sort((a, b) => b.writtenAt - a.writtenAt || b.updatedAt - a.updatedAt || byText(a.runId, b.runId));
	for (const worker of workers) {
		if (workerRuns.has(worker.runId)) continue;
		workerRuns.add(worker.runId);
		const identity = `worker:${worker.runId}`;
		const child = worker.child ? liveSessionKey(worker.child.provider, worker.child.id) : null;
		if (child !== null) {
			if (workerSessions.has(child)) continue;
			workerSessions.add(child);
			const shows = entities.find((entity) => entity.session === child);
			if (shows !== void 0 && !shows.ancestorOnly) {
				shows.worker = worker;
				shows.keys.unshift(identity);
				continue;
			}
			if (shows !== void 0) {
				if (shows.paseo !== null) {
					shows.session = null;
					shows.keys = [shows.identity];
				} else entities.splice(entities.indexOf(shows), 1);
			}
		}
		entities.push({
			paseo: null,
			transcript: null,
			hook: null,
			identity,
			session: child,
			keys: [identity, ...child === null ? [] : [child]],
			sortKey: identity,
			shown: {
				state: worker.state,
				activity: worker.state === "working" ? worker.activity : "none",
				waitReason: null,
				confidence: "reported",
				since: worker.since,
				lastActivityAt: worker.updatedAt
			},
			worker
		});
	}
	const bySession = /* @__PURE__ */ new Map();
	const byPaseo = /* @__PURE__ */ new Map();
	for (const entity of entities) {
		if (entity.session !== null) bySession.set(entity.session, entity);
		if (entity.paseo !== null) byPaseo.set(entity.paseo.id, entity);
	}
	const claimOf = (entity) => {
		const native = entity.transcript?.parentSessionId ?? null;
		if (native !== null && entity.transcript !== null) return {
			target: bySession.get(liveSessionKey(entity.transcript.provider, native)),
			basis: "native"
		};
		const label = entity.paseo?.parentAgentId ?? null;
		if (label !== null) return {
			target: byPaseo.get(label),
			basis: "paseo"
		};
		const launcher = entity.worker?.parent;
		if (launcher?.session !== void 0 || launcher?.paseoAgentId !== void 0) {
			const bySessionRef = launcher.session === void 0 ? void 0 : bySession.get(liveSessionKey(launcher.session.provider, launcher.session.id));
			const byPaseoRef = launcher.paseoAgentId === void 0 ? void 0 : byPaseo.get(launcher.paseoAgentId);
			return {
				target: bySessionRef ?? byPaseoRef,
				basis: "delegated"
			};
		}
		return null;
	};
	const claims = /* @__PURE__ */ new Map();
	for (const entity of entities) {
		const claim = claimOf(entity);
		if (claim !== null) claims.set(entity, claim);
	}
	const nonempty = entities.filter((entity) => !entity.shown.confirmedEmpty && !entity.ancestorOnly);
	const displayRanks = new Map(nonempty.map((entity) => [entity, rankOf(entity.shown)]));
	for (const entity of nonempty) {
		const ancestorRank = rankOf(entity.shown) === RECENT_RANK ? RECENT_RANK : 4;
		for (let parent = claims.get(entity)?.target; parent; parent = claims.get(parent)?.target) {
			if (parent.ancestorOnly && ancestorRank === RECENT_RANK) break;
			if ((displayRanks.get(parent) ?? Infinity) <= ancestorRank) break;
			displayRanks.set(parent, ancestorRank);
		}
	}
	const claimRank = (entity) => {
		const own = memo.ids.get(entity.identity);
		if (own !== void 0) return own.poll === previousPoll ? 0 : 1;
		return entity.keys.slice(1).some((key) => memo.ids.has(key)) ? 2 : 3;
	};
	const idOf = /* @__PURE__ */ new Map();
	const taken = /* @__PURE__ */ new Set();
	const knownEntities = entities.filter((entity) => !entity.ancestorOnly || displayRanks.has(entity));
	const ranks = new Map(knownEntities.map((entity) => [entity, claimRank(entity)]));
	const decided = [...knownEntities].sort((a, b) => Number(Boolean(a.ancestorOnly && a.session === null)) - Number(Boolean(b.ancestorOnly && b.session === null)) || (ranks.get(a) ?? 3) - (ranks.get(b) ?? 3) || (a.paseo === null ? 1 : 0) - (b.paseo === null ? 1 : 0) || byText(a.identity, b.identity));
	for (const entity of decided) for (const key of entity.keys) {
		const held = memo.ids.get(key)?.id;
		if (held === void 0 || taken.has(held)) continue;
		taken.add(held);
		idOf.set(entity, held);
		break;
	}
	for (const entity of decided) {
		if (idOf.has(entity)) continue;
		let chosen = keyId(entity.session ?? entity.identity);
		for (let again = 0; taken.has(chosen); again += 1) chosen = keyId(`${entity.keys.join("|")}#${again}`);
		taken.add(chosen);
		idOf.set(entity, chosen);
	}
	for (const entity of knownEntities) {
		const id = idOf.get(entity);
		if (id !== void 0) for (const key of entity.keys) memo.ids.set(key, {
			id,
			seenAt: now,
			poll
		});
	}
	for (const table of [memo.ids, memo.owners]) {
		if (table.size <= MEMO_MAX) continue;
		const old = [...table.entries()].filter(([, held]) => held.poll < poll).sort((a, b) => a[1].seenAt - b[1].seenAt || byText(a[0], b[0]));
		for (const [key] of old.slice(0, table.size - MEMO_MAX)) table.delete(key);
	}
	const eligible = entities.filter((entity) => displayRanks.has(entity));
	const kept = eligible.sort((a, b) => (displayRanks.get(a) ?? RECENT_RANK) - (displayRanks.get(b) ?? RECENT_RANK) || b.shown.lastActivityAt - a.shown.lastActivityAt || byText(a.sortKey, b.sortKey)).slice(0, 60);
	const onRoster = new Set(kept);
	const parentOf = /* @__PURE__ */ new Map();
	for (const entity of kept) {
		const parent = claims.get(entity)?.target;
		if (parent !== void 0 && onRoster.has(parent)) parentOf.set(entity, parent);
	}
	const inCycle = (start) => {
		const seen = /* @__PURE__ */ new Set([start]);
		for (let at = parentOf.get(start); at !== void 0; at = parentOf.get(at)) {
			if (seen.has(at)) return true;
			seen.add(at);
		}
		return false;
	};
	const sessionKeys = [];
	for (const entity of kept) if (entity.transcript !== null) sessionKeys.push({
		provider: entity.transcript.provider,
		sessionId: entity.transcript.sessionId
	});
	else if (entity.paseo !== null && entity.paseo.sessionId !== null) {
		const provider = liveProvider(entity.paseo.provider);
		if (provider !== "other") sessionKeys.push({
			provider,
			sessionId: entity.paseo.sessionId
		});
	} else if (entity.hook !== null) sessionKeys.push({
		provider: "claude",
		sessionId: entity.hook.sessionId
	});
	let labels = /* @__PURE__ */ new Map();
	try {
		if (input.labelsOf && sessionKeys.length > 0) labels = input.labelsOf(sessionKeys);
	} catch {
		repaired += 1;
	}
	const repoFor = (cwd) => {
		try {
			return repoOf(cwd);
		} catch {
			repaired += 1;
			return null;
		}
	};
	const conformed = conformAgents(kept.map((entity) => {
		try {
			return buildAgent(entity);
		} catch {
			repaired += 1;
			return null;
		}
	}).filter((agent) => agent !== null));
	repaired += conformed.dropped;
	return {
		agents: conformed.agents,
		truncated: input.pageTruncated === true || eligible.length > 60,
		repaired
	};
	function buildAgent(entity) {
		const claim = claims.get(entity);
		const parent = parentOf.get(entity);
		const linked = parent !== void 0 && !inCycle(entity);
		const hasClaim = claim !== void 0 && !(parent !== void 0 && !linked);
		const { paseo, transcript, hook, worker } = entity;
		const ownRow = worker !== void 0 && paseo === null && transcript === null && hook === null;
		const provider = paseo !== null ? liveProvider(paseo.provider) : transcript?.provider ?? worker?.provider ?? (hook === null ? "other" : "claude");
		const sessionId = transcript?.sessionId ?? paseo?.sessionId ?? hook?.sessionId ?? null;
		const label = sessionId !== null && provider !== "other" ? labels.get(liveSessionKey(provider, sessionId)) : void 0;
		const cwd = paseo?.cwd ?? transcript?.cwd ?? hook?.cwd ?? (ownRow ? worker.cwd : void 0) ?? null;
		const startedAt = paseo?.createdAt ?? transcript?.startedAt ?? (ownRow ? worker.startedAt : null) ?? (paseo === null && transcript === null && hook?.kind === "start" ? hook.at : null);
		return {
			id: idOf.get(entity) ?? keyId(entity.sortKey),
			...input.includePaseoAgentIds && paseo && provider !== "antigravity" ? { paseoAgentId: paseo.id } : {},
			...entity.shown.reviewPending !== void 0 && { reviewPending: entity.shown.reviewPending },
			...entity.shown.backgroundWorkActive && { backgroundWorkActive: true },
			...entity.shown.backgroundWork !== void 0 && { backgroundWork: entity.shown.backgroundWork },
			...entity.shown.backgroundSubagent && { backgroundSubagent: true },
			...entity.shown.confirmedEmpty && { confirmedEmpty: true },
			provider,
			...provider === "antigravity" && paseo?.model ? { model: paseo.model } : worker?.model && { model: worker.model },
			...provider === "antigravity" && paseo?.thinking ? { thinking: paseo.thinking } : worker?.thinking && { thinking: worker.thinking },
			kind: hasClaim ? "child" : "root",
			parentId: linked ? idOf.get(parent) ?? null : null,
			parentBasis: hasClaim ? claim.basis : null,
			parentAway: claim !== void 0 && parent === void 0,
			title: (hasClaim ? null : paseo?.workspaceName) ?? paseo?.title ?? label?.title ?? transcript?.subagentTitle ?? (ownRow && worker.role === "verification" ? "Verification" : null),
			repo: label?.repo ?? repoFor(cwd),
			workspace: paseo?.workspaceName ?? lastSegment(cwd) ?? label?.workspace ?? null,
			state: entity.shown.state,
			activity: entity.shown.activity,
			waitReason: entity.shown.waitReason,
			confidence: entity.shown.confidence,
			since: toIso(entity.shown.since),
			lastActivityAt: toIso(entity.shown.lastActivityAt),
			startedAt: startedAt === null ? null : toIso(startedAt),
			seenBy: {
				paseo: paseo !== null,
				transcript: transcript !== null,
				...worker !== void 0 && { delegated: true }
			}
		};
	}
}
// src/server/services/hq/service.js
function unavailableRoster(nowMs) {
	return {
		generatedAt: new Date(nowMs).toISOString(),
		feeds: [
			{
				id: "paseo",
				status: "unavailable"
			},
			{
				id: "claude",
				status: "unavailable"
			},
			{
				id: "codex",
				status: "unavailable"
			},
			{
				id: "antigravity",
				status: "unavailable"
			}
		],
		agents: [],
		truncated: false
	};
}
var REPO_CACHE_MS = 6e4;
var feedStatus = (status) => status === "stopped" ? "starting" : status;
function createHqService(options) {
	const { feeds, now, waitsForSetup } = options;
	const coldWaitMs = options.coldWaitMs ?? 1e3;
	const sleep = options.sleep ?? abortableSleep;
	const present = [
		feeds.paseo,
		feeds.claude,
		feeds.codex,
		feeds.antigravity
	].filter((feed) => feed !== void 0);
	let repoOf = null;
	let repoOfSince = 0;
	let memo = createKeyMemo();
	let generation = 0;
	let closed = false;
	const noted = /* @__PURE__ */ new Set();
	const note = (code) => {
		if (noted.has(code)) return;
		noted.add(code);
		options.logger.warn("hq roster repaired", {
			source: "hq",
			code
		});
	};
	const repoFor = (cwd) => {
		if (repoOf === null || now() - repoOfSince >= REPO_CACHE_MS) {
			repoOf = createRepoResolver();
			repoOfSince = now();
		}
		return repoOf(cwd).repoId;
	};
	const { labelsOf } = options;
	const storedLabels = labelsOf ? (keys) => {
		try {
			return labelsOf(keys);
		} catch {
			return /* @__PURE__ */ new Map();
		}
	} : void 0;
	const gate = createDemandGate({
		start: () => {
			options.logger.debug("hq feeds started", { source: "hq" });
			for (const feed of present) feed.start();
		},
		stop: async () => {
			options.logger.debug("hq feeds stopped", { source: "hq" });
			try {
				await Promise.allSettled(present.map((feed) => feed.stop()));
			} finally {
				generation += 1;
				repoOf = null;
				memo = createKeyMemo();
				noted.clear();
			}
		},
		idleMs: options.idleMs ?? 3e4
	});
	async function readWorkers() {
		const source = options.workers;
		if (source === void 0) return [];
		const deadline = new AbortController();
		const timer = new AbortController();
		try {
			return await Promise.race([Promise.resolve().then(() => source.read(deadline.signal)).catch(() => []), sleep(500, timer.signal).then(() => [])]);
		} finally {
			deadline.abort();
			timer.abort();
		}
	}
	async function coldWait() {
		const starting = present.filter((feed) => feed.status() === "starting");
		if (starting.length === 0) return;
		const timeout = new AbortController();
		try {
			await Promise.race([Promise.all(starting.map((feed) => feed.ready())), sleep(coldWaitMs, timeout.signal)]);
		} finally {
			timeout.abort();
		}
	}
	const feedsOf = (status) => [
		{
			id: "paseo",
			status: status("paseo")
		},
		{
			id: "claude",
			status: status("claude")
		},
		{
			id: "codex",
			status: status("codex")
		},
		{
			id: "antigravity",
			status: status("antigravity")
		}
	];
	const generatedAt = () => {
		try {
			return new Date(now()).toISOString();
		} catch {
			return (/* @__PURE__ */ new Date()).toISOString();
		}
	};
	const response = (feedsNow, agents, truncated) => ({
		generatedAt: generatedAt(),
		feeds: feedsNow,
		agents,
		truncated
	});
	return {
		async snapshot() {
			if (closed) return response(feedsOf((id) => {
				const feed = feeds[id];
				return feed === void 0 ? "unavailable" : feedStatus(feed.status());
			}), [], false);
			if (waitsForSetup()) return response(feedsOf((id) => feeds[id] === void 0 ? "unavailable" : "setup_incomplete"), [], false);
			gate.touch();
			const began = generation;
			await coldWait();
			const workers = await readWorkers();
			const statuses = feedsOf((id) => {
				const feed = feeds[id];
				return feed === void 0 ? "unavailable" : feedStatus(feed.status());
			});
			const live = (id) => statuses.find((feed) => feed.id === id)?.status === "live";
			if (closed || began !== generation) return response(statuses, [], false);
			try {
				const paseo = live("paseo") ? feeds.paseo?.read() ?? null : null;
				const readOptions = { guessesPermission: (sessionId) => !(options.hooks?.delivered(sessionId) ?? false) };
				const claude = live("claude") ? feeds.claude?.read(readOptions) ?? null : null;
				const codex = live("codex") ? feeds.codex?.read(readOptions) ?? null : null;
				const antigravity = live("antigravity") ? feeds.antigravity?.read(readOptions) ?? null : null;
				const transcripts = [
					...claude?.agents ?? [],
					...codex?.agents ?? [],
					...antigravity?.agents ?? []
				];
				const hooks = options.hooks?.read();
				const background = options.hooks?.readBackground();
				if (paseo === null && transcripts.length === 0 && (hooks?.size ?? 0) === 0 && (background?.size ?? 0) === 0 && workers.length === 0) return response(statuses, [], false);
				const roster = buildRoster({
					agents: paseo?.agents ?? [],
					includePaseoAgentIds: options.includePaseoAgentIds,
					transcripts,
					claudeParents: claude?.parents,
					antigravityParents: antigravity?.parents,
					now: now(),
					repoOf: repoFor,
					labelsOf: storedLabels,
					pageTruncated: paseo?.truncated ?? false,
					memo,
					hooks,
					background,
					workers
				});
				if (roster.repaired > 0) note("roster_repaired");
				const body = response(statuses, roster.agents, roster.truncated);
				if (HqRoster.safeParse(body).success) return body;
				note("roster_failed");
				return response(statuses, [], false);
			} catch {
				note("roster_failed");
				return response(statuses, [], false);
			}
		},
		stop: () => gate.stop(),
		close: () => {
			closed = true;
			return gate.close();
		}
	};
}
// src/server/http/routes/hq.js
function hqRoutes(deps) {
	const app = new Hono();
	app.get("/api/hq", async (c) => {
		const roster = deps.hq ? await deps.hq.snapshot() : unavailableRoster(deps.now());
		let exactPrompts = "unavailable";
		try {
			exactPrompts = await deps.exactPrompts?.() ?? "unavailable";
		} catch {}
		const body = {
			...roster,
			exactPrompts
		};
		return c.json(body);
	});
	return app;
}
// src/server/http/routes/hqHooks.js
var HOOK_BODY_MAX_BYTES = 8192;
var BLOCKED = {
	unreadable: "Claude Code’s settings file can’t be read, so HQ didn’t change it.",
	not_json: "Claude Code’s settings file isn’t valid JSON, so HQ didn’t change it.",
	not_an_object: "Claude Code’s settings file isn’t a JSON object, so HQ didn’t change it.",
	unsupported_shape: "Claude Code’s settings file has a hooks section HQ can’t add to safely, so HQ didn’t change it.",
	unsupported_layout: "Claude Code’s settings file is laid out in a way HQ can’t edit safely, so HQ left it exactly as it is.",
	not_writable: "HQ can’t write to Claude Code’s settings, so it didn’t change them.",
	backup_unusable: "The copy of Claude Code’s settings that HQ keeps is empty or isn’t a settings file, so HQ didn’t change them. Look at that file, then delete or fix it."
};
var LEFT = {
	script: "its hook script",
	registry: "its registry file",
	backup: "the copy of your settings it made",
	temp: "a temporary file"
};
var leftSentence = (left) => left.length === 0 ? "" : ` HQ left ${left.map((item) => LEFT[item]).join(", ")} where it is, because it was changed after HQ wrote it or could not be removed. You can delete it.`;
function refusal(error) {
	const reason = { reason: error.failure };
	switch (error.failure) {
		case "conflict": return {
			code: "claude_settings_conflict",
			message: "Claude Code’s settings changed while HQ was updating them. Try again.",
			details: reason
		};
		case "no_folder": return {
			code: "claude_hooks_unavailable",
			message: "HQ couldn’t find a Claude Code folder on this computer.",
			details: void 0
		};
		case "stale_preview": return {
			code: "claude_hooks_stale",
			message: "Claude Code’s settings are not what HQ showed you. Read what will change again, then confirm.",
			details: void 0
		};
		case "registry_failed": return {
			code: "claude_hooks_failed",
			message: "HQ couldn’t make itself reachable by Claude Code’s hooks, so it left the settings as they were.",
			details: reason
		};
		case "rollback_failed": return {
			code: "claude_hooks_failed",
			message: `A change to Claude Code’s settings failed and HQ couldn’t put back ${error.files.join(", ")}. Check that file; a copy of the original is saved beside it.`,
			details: {
				...reason,
				files: [...error.files]
			}
		};
		case "backup_unusable": return {
			code: "claude_hooks_blocked",
			message: error.files.length === 0 ? BLOCKED.backup_unusable : `The copy of Claude Code’s settings that HQ keeps, ${error.files.join(", ")}, is empty or isn’t a settings file, so HQ didn’t change them. Look at that file, then delete or fix it.`,
			details: {
				...reason,
				files: [...error.files]
			}
		};
		case "unsupported_path": return {
			code: "claude_hooks_blocked",
			message: UNSUPPORTED_PATH,
			details: reason
		};
		default: return {
			code: "claude_hooks_blocked",
			message: BLOCKED[error.failure],
			details: reason
		};
	}
}
function hooksApiError(error) {
	const { code, message, details } = refusal(error);
	if (error.left.length === 0) return new ApiError(code, message, details === void 0 ? void 0 : { details });
	return new ApiError(code, `${message}${leftSentence(error.left)}`, { details: {
		...details ?? { reason: error.failure },
		left: [...error.left]
	} });
}
var UNSUPPORTED_PATH = "HQ’s data folder or the Node it runs under has a character in its path that HQ can’t put safely in a shell command (a line break or other control character, or a path longer than 1,024 characters), so it changed nothing. Spaces, quotes, $, backticks, backslashes and any letters or symbols are fine.";
var unavailableHooks = () => ({
	state: "unavailable",
	reason: "no_claude_folder",
	files: [],
	events: [...CLAUDE_HOOK_EVENTS],
	command: "",
	preview: "0".repeat(64),
	plans: {},
	leftover: null,
	ownFolder: ""
});
function tokenMatches(given, token) {
	const a = createHash("sha256").update(given).digest();
	const b = createHash("sha256").update(token).digest();
	return timingSafeEqual(a, b);
}
function bearerToken(header) {
	return (header ?? "").match(/^Bearer ([A-Za-z0-9_-]{1,200})$/)?.[1] ?? null;
}
var JSON_CONTENT_TYPE = /^application\/json(?:\s*;\s*charset=(?:utf-8|"utf-8"))?$/i;
var strictUtf8 = () => new TextDecoder("utf-8", {
	fatal: true,
	ignoreBOM: true
});
async function readBounded(request, max) {
	const declared = Number(request.headers.get("content-length"));
	if (Number.isFinite(declared) && declared > max) return null;
	if (request.body === null) return "";
	const reader = request.body.getReader();
	const chunks = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		size += value.byteLength;
		if (size > max) {
			await reader.cancel();
			return null;
		}
		chunks.push(value);
	}
	return strictUtf8().decode(Buffer.concat(chunks));
}
function hqHooksRoutes(deps) {
	const app = new Hono();
	const failed = () => new ApiError("claude_hooks_failed", "HQ couldn’t read Claude Code’s settings just now. Try again.", { details: { reason: "unreadable" } });
	app.get("/api/hq/claude-hooks", async (c) => {
		if (!deps.hooks) return c.json(unavailableHooks());
		try {
			return c.json(await deps.hooks.status());
		} catch {
			throw failed();
		}
	});
	app.put("/api/hq/claude-hooks", async (c) => {
		if (!deps.hooks) throw new ApiError("claude_hooks_unavailable", "Claude Code hooks aren’t available in this session.");
		let body;
		try {
			body = JSON.parse(await readBounded(c.req.raw, 1024) ?? "null");
		} catch {
			body = null;
		}
		const request = ClaudeHooksRequest.safeParse(body);
		if (!request.success) throw new ApiError("invalid_input", "Send { \"enabled\": true or false, \"preview\": the fingerprint of the preview the owner confirmed }.");
		try {
			return c.json(await deps.hooks.set(request.data.enabled, { preview: request.data.preview ?? "" }));
		} catch (error) {
			throw error instanceof ClaudeHooksError ? hooksApiError(error) : failed();
		}
	});
	if (deps.ingest) app.route("/", hqHookIngestRoutes(deps.ingest));
	return app;
}
function hqHookIngestRoutes(ingest) {
	const app = new Hono();
	app.post("/api/hq/hooks/claude", async (c) => {
		const given = bearerToken(c.req.header("authorization"));
		if (given === null || !tokenMatches(given, ingest.token)) return c.body(null, 401);
		const invalid = () => new ApiError("invalid_input", "The hook message isn’t valid.");
		if (!JSON_CONTENT_TYPE.test(c.req.header("content-type") ?? "")) throw invalid();
		let text;
		try {
			text = await readBounded(c.req.raw, HOOK_BODY_MAX_BYTES);
		} catch {
			throw invalid();
		}
		if (text === null) return c.body(null, 413);
		let json;
		try {
			json = JSON.parse(text);
		} catch {
			throw invalid();
		}
		const event = HqClaudeHookEvent.safeParse(json);
		if (!event.success) throw invalid();
		if (ingest.acceptsEvents?.() !== false) {
			const observedAt = event.data.background_work?.observed_at;
			if (observedAt !== void 0 && ingest.acceptsBackgroundWork?.(observedAt) === false) {
				const waitEvent = { ...event.data };
				delete waitEvent.background_work;
				ingest.store.record(waitEvent);
			} else ingest.store.record(event.data);
		}
		return c.body(null, 204);
	});
	return app;
}
// src/shared/contracts/usage.js
var Session = z.object({
	id: Int,
	provider: ActivityProvider,
	kind: z.enum([
		"root",
		"child",
		"unknown"
	]),
	relationshipLabel: z.enum([
		"Root session",
		"Native subagent",
		"Paseo child agent",
		"Unknown relationship"
	]).optional(),
	nameLead: z.string(),
	named: z.boolean(),
	nameSource: z.enum(["provider_title", "paseo"]).nullable().optional(),
	paseo: z.object({
		agentId: z.string().optional(),
		workspace: z.string().nullable().optional()
	}).nullable().optional(),
	providerSessionRef: z.string(),
	repo: z.string().nullable().optional(),
	repoGroup: z.enum([
		"tracked",
		"untracked",
		"unknown"
	]).optional(),
	model: z.string().optional(),
	tokens: Int.nullable(),
	startedAt: Instant,
	startedBasis: z.enum(["source_start", "first_event"]),
	firstEventAt: Instant,
	lastEventAt: Instant,
	parentId: Int.nullable().optional(),
	childCount: Int.optional(),
	linkStatus: z.enum([
		"linked",
		"unlinked",
		"repo_not_tracked",
		"repo_unknown",
		"prs_not_collected"
	]),
	linkedPrs: z.array(z.object({
		prId: z.string(),
		repo: z.string(),
		number: Int,
		mergedAt: Instant,
		class: z.enum([
			"evidence",
			"owner",
			"suggested"
		])
	}))
});
var UsageCategoriesResponse = z.object({
	scope: Scope.optional(),
	codex: z.object({
		coverage: UsageCoverage.optional(),
		coveredFrom: DateString.nullable().optional(),
		sessions: Int.optional(),
		input: Int.optional(),
		cachedInput: Int.optional(),
		output: Int.optional(),
		reasoning: Int.optional(),
		total: Int.optional()
	}).optional(),
	claude: z.object({
		coverage: UsageCoverage.optional(),
		coveredFrom: DateString.nullable().optional(),
		sessions: Int.optional(),
		inputUncached: Int.optional(),
		cacheWrite: Int.optional(),
		cacheRead: Int.optional(),
		output: Int.optional(),
		total: Int.optional()
	}).optional(),
	paseoNote: z.string().nullable().optional(),
	antigravity: AntigravityLedger.optional()
});
var UsageGroupsResponse = z.object({
	scope: Scope.optional(),
	groups: z.array(z.object({
		key: z.string().optional(),
		label: z.string().optional(),
		note: z.string().nullable().optional(),
		roots: Int.optional(),
		sessions: Int.optional(),
		tokens: z.object({
			codex: Int.optional(),
			claude: Int.optional(),
			antigravity: Int.optional()
		}).optional()
	})).optional()
});
var UsageRootsResponse = z.object({
	roots: z.array(Session.extend({ children: z.array(Session).optional() })).optional(),
	orphans: z.array(Session).optional(),
	unknownRelationship: z.array(Session).optional(),
	nextCursor: z.string().nullable().optional(),
	remaining: Int.optional()
});
var ProviderKpi = z.object({
	coverage: UsageCoverage,
	value: Int.nullable().optional(),
	note: z.enum([
		"From <date> only",
		"Cached; recent days missing",
		"From the last verified read"
	]).nullable().optional(),
	coveredFrom: DateString.nullable().optional()
});
var ModelShare = z.object({
	coverage: UsageCoverage.optional(),
	rows: z.array(z.object({
		model: z.string().optional(),
		tokens: Int.optional(),
		sessions: Int.optional(),
		sharePercent: Int.optional()
	})).optional()
});
var ModelsResponse = z.object({
	codex: ModelShare.optional(),
	claude: ModelShare.optional(),
	antigravity: AntigravityActivity.extend({ rows: ModelShare.shape.rows }).optional()
});
// src/shared/contracts/prs.js
var PullRequest = z.object({
	id: z.string(),
	repo: z.string(),
	number: Int,
	title: z.string(),
	url: z.url(),
	mergedAt: Instant,
	author: z.string().nullable(),
	mergedBy: z.string().nullable(),
	authoredByMe: z.boolean(),
	linkClass: LinkClass,
	linkedSessionCount: Int,
	suggestedCount: Int,
	providers: z.array(Provider)
});
var EvidenceItem = z.object({
	session: Session,
	effectiveClass: z.enum([
		"evidence",
		"owner",
		"suggested",
		"rejected"
	]),
	sourceClass: z.enum(["evidence", "suggested"]).nullable().optional(),
	basis: z.enum([
		"pr_reference",
		"commit_match",
		"same_branch",
		"same_repo_window",
		"owner"
	]),
	basisText: z.string(),
	actions: z.array(z.enum([
		"confirm",
		"dismiss",
		"reject",
		"restore",
		"remove"
	]))
});
var PrsResponse = z.object({
	scope: Scope.optional(),
	linkHealth: LinkHealth,
	counts: z.object({
		all: Int.optional(),
		evidence: Int.optional(),
		owner: Int.optional(),
		suggested: Int.optional(),
		unlinked: Int.optional()
	}).optional(),
	items: z.array(PullRequest).optional(),
	nextCursor: z.string().nullable().optional(),
	inaccessibleRepos: z.array(z.string()).optional()
});
var PrDetailResponse = z.object({
	pr: PullRequest.optional(),
	evidence: z.array(EvidenceItem).optional(),
	candidates: z.array(Session).max(30).optional()
});
var LinkDecisionRequest = z.object({ decision: z.enum([
	"confirmed",
	"rejected",
	"dismissed"
]) });
var RecordsResponse = z.object({
	scope: Scope.optional(),
	prs: z.array(PullRequest).optional(),
	prTotal: Int.optional(),
	sessions: z.array(Session).optional(),
	sessionTotal: Int.optional(),
	coverage: z.object({
		codex: UsageCoverage.optional(),
		claude: UsageCoverage.optional(),
		antigravity: UsageCoverage.optional(),
		delivery: DeliveryCoverage.optional()
	}).optional()
});
// src/shared/domain/linking.js
var HOUR_MS = 36e5;
var SUGGESTION_WINDOW_MS = 48 * HOUR_MS;
var CANDIDATE_WINDOW_MS = 72 * HOUR_MS;
function indexRefs(refs) {
	const prs = /* @__PURE__ */ new Map();
	const commits = /* @__PURE__ */ new Map();
	const branches = /* @__PURE__ */ new Map();
	const add = (map, key, value) => {
		const set = map.get(key);
		if (set) set.add(value);
		else map.set(key, /* @__PURE__ */ new Set([value]));
	};
	for (const ref of refs) if (ref.kind === "pr_url") add(prs, ref.value, ref.sessionId);
	else if (ref.kind === "commit") add(commits, ref.value, ref.sessionId);
	else add(branches, ref.sessionId, ref.value);
	return {
		prs,
		commits,
		branches
	};
}
function indexSessions(sessions) {
	const ids = /* @__PURE__ */ new Set();
	const byRepo = /* @__PURE__ */ new Map();
	for (const session of sessions) {
		ids.add(session.id);
		if (session.repoId === null) continue;
		const entry = {
			session,
			activeAt: session.lastEventAt ?? session.startedAt
		};
		const group = byRepo.get(session.repoId);
		if (group) group.push(entry);
		else byRepo.set(session.repoId, [entry]);
	}
	for (const group of byRepo.values()) group.sort((a, b) => a.activeAt - b.activeAt || a.session.id - b.session.id);
	return {
		ids,
		byRepo
	};
}
function firstAfter(group, at) {
	let left = 0;
	let right = group.length;
	while (left < right) {
		const mid = Math.floor((left + right) / 2);
		if (group[mid].activeAt <= at) left = mid + 1;
		else right = mid;
	}
	return left;
}
function sessionsWithCommitOf(pr, refs) {
	const found = /* @__PURE__ */ new Set();
	const ids = [...pr.commits, ...pr.mergeCommitSha === null ? [] : [pr.mergeCommitSha]];
	for (const raw of ids) {
		const id = raw.toLowerCase();
		for (let length = 7; length <= Math.min(id.length, 40); length += 1) for (const sessionId of refs.commits.get(id.slice(0, length)) ?? []) found.add(sessionId);
	}
	return found;
}
function classify(pr, sessions, refs) {
	const byReference = refs.prs.get(`${pr.repoId}#${pr.number}`);
	const byCommit = sessionsWithCommitOf(pr, refs);
	const evidence = /* @__PURE__ */ new Set([...byReference ?? [], ...byCommit]);
	const links = [...evidence].filter((id) => sessions.ids.has(id)).sort((a, b) => a - b).map((sessionId) => ({
		sessionId,
		class: "evidence",
		basis: byReference?.has(sessionId) ? "pr_reference" : "commit_match"
	}));
	const group = sessions.byRepo.get(pr.repoId);
	if (group === void 0) return links;
	const targetLength = links.length + 3;
	const from = pr.mergedAt - SUGGESTION_WINDOW_MS;
	for (let i = firstAfter(group, pr.mergedAt) - 1; i >= 0 && links.length < targetLength; i -= 1) {
		const { session, activeAt } = group[i];
		if (activeAt < from) break;
		if (evidence.has(session.id)) continue;
		const sameBranch = pr.headRef !== null && (session.gitBranch === pr.headRef || refs.branches.get(session.id)?.has(pr.headRef));
		links.push({
			sessionId: session.id,
			class: "suggested",
			basis: sameBranch ? "same_branch" : "same_repo_window"
		});
	}
	return links;
}
function isCandidate(pr, session) {
	return session.repoId !== null && session.repoId === pr.repoId && session.startedAt <= pr.mergedAt && (session.lastEventAt ?? session.startedAt) >= pr.mergedAt - 2592e5;
}
function effectiveClass(computed, decision) {
	const claim = typeof computed === "string" ? computed : computed?.class ?? null;
	if (decision === "rejected") return "rejected";
	if (decision === "dismissed") return "hidden";
	if (decision === "confirmed") return claim === "evidence" ? "evidence" : "owner";
	return claim ?? "none";
}
function linkedClassOf(computed, decision) {
	const cls = effectiveClass(computed, decision);
	return cls === "evidence" || cls === "owner" || cls === "suggested" ? cls : null;
}
var LINK_ORDER = {
	evidence: 0,
	owner: 1,
	suggested: 2
};
function summarisePr(classes) {
	let evidence = 0;
	let owner = 0;
	let suggested = 0;
	for (const cls of classes) if (cls === "evidence") evidence += 1;
	else if (cls === "owner") owner += 1;
	else if (cls === "suggested") suggested += 1;
	return {
		linkClass: evidence > 0 ? "evidence" : owner > 0 ? "owner" : suggested > 0 ? "suggested" : "unlinked",
		linked: evidence + owner,
		suggested
	};
}
// src/shared/domain/scope.js
var PROVIDER_NAMES = {
	codex: "Codex",
	claude: "Claude Code",
	antigravity: "Antigravity"
};
var GRANULARITIES = [
	"day",
	"week",
	"month"
];
var PROVIDERS = [
	"all",
	"codex",
	"claude",
	"antigravity"
];
var AUTHORS = ["mine", "all"];
var oneOf = (values, value) => values.includes(value);
function resolveScope(raw, ctx) {
	const fields = {};
	const week = presetRange("this-week", ctx.today);
	const start = raw.start ?? week.start;
	const end = raw.end ?? weekEnd(ctx.today);
	if (!isDateString(start)) fields["start"] = "Use a date like 2026-11-04.";
	if (!isDateString(end)) fields["end"] = "Use a date like 2026-11-04.";
	if (raw.gran !== void 0 && !oneOf(GRANULARITIES, raw.gran)) fields["gran"] = "Use day, week or month.";
	if (raw.provider !== void 0 && !oneOf(PROVIDERS, raw.provider)) fields["provider"] = "Use all, codex, claude or antigravity.";
	if (raw.author !== void 0 && !oneOf(AUTHORS, raw.author)) fields["author"] = "Use mine or all.";
	if (Object.keys(fields).length > 0) return {
		ok: false,
		code: "invalid_input",
		message: "Some filters are not valid.",
		fields
	};
	const range = checkRange(start, end, ctx.today);
	if (!range.ok) return {
		ok: false,
		code: "invalid_range",
		message: range.message
	};
	const requested = [...new Set((raw.repos ?? "").split(",").map((id) => id.trim()).filter(Boolean))];
	const repos = requested.filter((id) => ctx.knownRepos.has(id));
	const ignoredRepos = requested.filter((id) => !ctx.knownRepos.has(id));
	return {
		ok: true,
		scope: {
			start,
			end,
			gran: raw.gran ?? defaultGranularity(start, end),
			repos,
			...ignoredRepos.length > 0 ? { ignoredRepos } : {},
			provider: raw.provider ?? "all",
			author: raw.author ?? "mine",
			timezone: ctx.timezone
		}
	};
}
var providersInScope = (provider) => provider === "all" ? ["codex", "claude"] : provider === "antigravity" ? [] : [provider];
var includesAntigravity = (provider) => provider === "all" || provider === "antigravity";
// src/server/db/queries/metrics.js
function eventScope(filter, joinedSession, activity = false) {
	const conditions = [];
	const params = [];
	if (filter.providers.length === 1) {
		conditions.push("ue.provider = ?");
		params.push(filter.providers[0]);
	}
	if (filter.providers.length === 0) conditions.push(activity && filter.includeAntigravity ? "ue.provider = 'antigravity'" : "0");
	const needsSession = joinedSession || filter.repos.length > 0;
	if (filter.repos.length > 0) {
		conditions.push("s.repo_id IN (SELECT value FROM json_each(?))");
		params.push(JSON.stringify(filter.repos));
	}
	return {
		join: needsSession ? "JOIN session s ON s.id = ue.session_id" : "",
		conditions,
		params
	};
}
function readBucketTokens(db, buckets, filter) {
	const out = /* @__PURE__ */ new Map();
	if (buckets.length === 0) return out;
	const scope = eventScope(filter, false);
	const where = scope.conditions.length > 0 ? `WHERE ${scope.conditions.join(" AND ")}` : "";
	const rows = db.prepare(`WITH b(i, s, e) AS (
         SELECT json_extract(value, '$[0]'), json_extract(value, '$[1]'), json_extract(value, '$[2]') FROM json_each(?)
       )
       SELECT b.i AS i, ue.provider AS provider, SUM(ue.provider_total) AS tokens
         FROM b CROSS JOIN usage_event ue INDEXED BY usage_event_time ON ue.occurred_at >= b.s AND ue.occurred_at < b.e
         ${scope.join}
         ${where}
        GROUP BY b.i, ue.provider`).all(JSON.stringify(buckets.map((bucket) => [
		bucket.index,
		bucket.fromMs,
		bucket.toMs
	])), ...scope.params);
	for (const row of rows) {
		const entry = out.get(row.i) ?? {};
		entry[row.provider] = row.tokens;
		out.set(row.i, entry);
	}
	return out;
}
var RELATIONSHIP_SQL = `CASE s.kind
  WHEN 'root' THEN 'root'
  WHEN 'unknown' THEN 'unknown'
  ELSE CASE WHEN s.parent_session_id IS NULL THEN 'orphan'
            WHEN s.parent_basis = 'paseo' OR s.native_kind = 'paseo' THEN 'paseo'
            ELSE 'native' END
END`;
function readRangeFacts(db, filter) {
	const scope = eventScope(filter, true, true);
	const conditions = [
		"ue.occurred_at >= ?",
		"ue.occurred_at < ?",
		...scope.conditions
	];
	return db.prepare(`SELECT ue.provider AS provider, ${RELATIONSHIP_SQL} AS relationship,
              COUNT(DISTINCT ue.session_id) AS sessions, ${PROVIDER_TOTAL_SUM} AS tokens, COUNT(*) AS events
         FROM ${filter.includeAntigravity ? "report_activity" : "usage_event"} ue ${scope.join}
        WHERE ${conditions.join(" AND ")}
        GROUP BY ue.provider, relationship`).all(filter.fromMs, filter.toMs, ...scope.params).map((row) => ({
		provider: row.provider,
		relationship: row.relationship,
		sessions: row.sessions,
		tokens: row.tokens,
		events: row.events
	}));
}
function readCrewProviders(db, filter, relationship, limit) {
	const allowed = [...filter.providers, ...filter.includeAntigravity ? ["antigravity"] : []];
	if (allowed.length === 0) return [];
	const params = [];
	const activityChecks = [];
	if (filter.providers.length > 0) {
		activityChecks.push(`EXISTS (SELECT 1 FROM usage_event ue WHERE ue.session_id = s.id AND ue.occurred_at >= ? AND ue.occurred_at < ?)`);
		params.push(filter.fromMs, filter.toMs);
	}
	if (filter.includeAntigravity) {
		activityChecks.push(`EXISTS (SELECT 1 FROM antigravity_activity aa WHERE aa.session_id = s.id AND aa.occurred_at >= ? AND aa.occurred_at < ?)`);
		params.push(filter.fromMs, filter.toMs);
	}
	const conditions = [relationship === "root" ? "s.kind = 'root'" : "s.kind = 'child' AND s.parent_session_id IS NOT NULL", activityChecks.length === 1 ? activityChecks[0] : `(${activityChecks.join(" OR ")})`];
	if (allowed.length === 1) {
		conditions.push("s.provider = ?");
		params.push(allowed[0]);
	} else if (allowed.length < 3) {
		conditions.push(`s.provider IN (${allowed.map(() => "?").join(", ")})`);
		params.push(...allowed);
	}
	if (filter.repos.length > 0) {
		conditions.push("s.repo_id IN (SELECT value FROM json_each(?))");
		params.push(JSON.stringify(filter.repos));
	}
	return db.prepare(`SELECT s.provider AS provider FROM session s WHERE ${conditions.join(" AND ")}
        ORDER BY s.started_at DESC, s.id DESC LIMIT ?`).all(...params, limit).map((row) => row.provider);
}
function readPrLinkPairs(db, prNodeIds) {
	if (prNodeIds.length === 0) return [];
	return db.prepare(`WITH ids(id) AS (SELECT value FROM json_each(?)),
            pairs(pr_node_id, session_id, computed) AS (
              SELECT l.pr_node_id, l.session_id, l.class FROM pr_session_link l
               WHERE l.pr_node_id IN (SELECT id FROM ids)
              UNION ALL
              SELECT d.pr_node_id, d.session_id, NULL FROM owner_link_decision d
               WHERE d.decision = 'confirmed' AND d.pr_node_id IN (SELECT id FROM ids)
                 AND NOT EXISTS (SELECT 1 FROM pr_session_link l
                                  WHERE l.pr_node_id = d.pr_node_id AND l.session_id = d.session_id)
            )
       SELECT p.pr_node_id, p.session_id, s.provider, p.computed, d.decision
         FROM pairs p
         JOIN session s ON s.id = p.session_id
         LEFT JOIN owner_link_decision d ON d.pr_node_id = p.pr_node_id AND d.session_id = p.session_id`).all(JSON.stringify(prNodeIds)).map((row) => ({
		prNodeId: row.pr_node_id,
		sessionId: row.session_id,
		provider: row.provider,
		computed: row.computed,
		decision: row.decision
	}));
}
function readRecordSessions(db, filter, limit) {
	const scope = eventScope(filter, true, true);
	const events = filter.includeAntigravity ? "report_activity" : "usage_event";
	const conditions = [
		"ue.occurred_at >= ?",
		"ue.occurred_at < ?",
		...scope.conditions
	];
	const params = [
		filter.fromMs,
		filter.toMs,
		...scope.params
	];
	const total = db.prepare(`SELECT COUNT(DISTINCT ue.session_id) AS n FROM ${events} ue ${scope.join} WHERE ${conditions.join(" AND ")}`).get(...params);
	const rows = db.prepare(`SELECT s.id, s.provider, s.kind, s.parent_session_id, s.parent_basis, s.native_kind, s.recorded_name, s.name_source,
              s.provider_session_id, s.repo_id, s.paseo_agent_id, s.workspace_label, s.started_at, s.started_basis,
              s.first_event_at, s.last_event_at, ${SESSION_MODEL_IN_RANGE} AS last_model, ${PROVIDER_TOTAL_SUM} AS tokens
         FROM ${events} ue ${scope.join}
        WHERE ${conditions.join(" AND ")}
        GROUP BY s.id
        ORDER BY tokens DESC, s.id
        LIMIT ?`).all(filter.fromMs, filter.toMs, ...params, limit);
	return {
		total: total.n,
		rows: rows.map((row) => ({
			id: row.id,
			provider: row.provider,
			kind: row.kind,
			parentId: row.parent_session_id,
			parentBasis: row.parent_basis,
			nativeKind: row.native_kind,
			recordedName: row.recorded_name,
			nameSource: row.name_source,
			providerSessionId: row.provider_session_id,
			repoId: row.repo_id,
			paseoAgentId: row.paseo_agent_id,
			workspaceLabel: row.workspace_label,
			startedAt: row.started_at,
			startedBasis: row.started_basis,
			firstEventAt: row.first_event_at,
			lastEventAt: row.last_event_at,
			lastModel: row.last_model,
			tokens: row.tokens
		}))
	};
}
function readModelTotals(db, filter) {
	const scope = eventScope(filter, false);
	const conditions = [
		"ue.occurred_at >= ?",
		"ue.occurred_at < ?",
		...scope.conditions
	];
	return db.prepare(`SELECT ue.provider AS provider, ue.model AS model, COUNT(DISTINCT ue.session_id) AS sessions,
              SUM(ue.provider_total) AS tokens
         FROM usage_event ue ${scope.join}
        WHERE ${conditions.join(" AND ")}
        GROUP BY ue.provider, ue.model`).all(filter.fromMs, filter.toMs, ...scope.params).map((row) => ({
		provider: row.provider,
		model: row.model,
		sessions: row.sessions,
		tokens: row.tokens
	}));
}
async function startChatgptLogin(launch, options = {}) {
	const opened = await openSession$1(launch, options);
	if (opened.kind === "absent") return { kind: "absent" };
	if (opened.kind === "failed") return {
		kind: "failed",
		why: opened.why
	};
	const { session } = opened;
	let waiting = false;
	try {
		const account = await session.call("account/read", { refreshToken: false });
		if (options.proceed?.() === false) return {
			kind: "failed",
			why: "closed"
		};
		const current = account.kind === "result" ? parseAccount(account.result) : null;
		if (current === "chatgpt") return { kind: "existing" };
		const mode = options.mode ?? "browser";
		if (mode === "device" && current === null) return {
			kind: "failed",
			why: failureOf(account) ?? "error"
		};
		const started = await session.call("account/login/start", { type: mode === "device" ? "chatgptDeviceCode" : "chatgpt" });
		if (started.kind !== "result") return {
			kind: "failed",
			why: failureOf(started) ?? "error"
		};
		const offer = mode === "device" ? parseDeviceLoginOffer(started.result) : parseLoginOffer(started.result);
		if (offer === null) return {
			kind: "failed",
			why: "error"
		};
		const handle = waitForLogin(session, offer.loginId, mode, options.waitMs ?? 6e5);
		waiting = true;
		return {
			kind: "started",
			flow: "userCode" in offer ? {
				...handle,
				mode: "device",
				authUrl: null,
				userCode: offer.userCode,
				verificationUri: offer.verificationUri
			} : {
				...handle,
				mode: "browser",
				authUrl: offer.authUrl
			}
		};
	} finally {
		if (!waiting) session.close();
	}
}
function waitForLogin(session, loginId, mode, waitMs) {
	let cancelled = false;
	return {
		done: (async () => {
			try {
				const ended = await session.waitForNotification("account/login/completed", (params) => params["loginId"] === loginId || mode === "browser" && params["loginId"] == null, waitMs);
				if (cancelled) return "cancelled";
				if (ended.kind === "notification") return ended.params["success"] === true ? "connected" : "failed";
				return ended.kind === "timeout" ? "expired" : "failed";
			} finally {
				session.close();
			}
		})(),
		cancel() {
			cancelled = true;
			session.close();
		}
	};
}
// src/server/services/accounts.js
var CHATGPT_NAME = "ChatGPT";
var ACCOUNT_SCOPE_LABEL = "Reported by your ChatGPT account · what it counts is not confirmed";
var iso$6 = /* @__PURE__ */ __name((ms) => new Date(ms).toISOString(), "iso");
function formatWhen(at, timezone) {
	return new Intl.DateTimeFormat("en-US", {
		timeZone: timezone,
		month: "short",
		day: "numeric",
		hour: "numeric",
		minute: "2-digit"
	}).format(at);
}
function chatgptStatus(db, options) {
	const card = {
		id: "chatgpt",
		name: CHATGPT_NAME
	};
	if (options.connecting) return {
		...card,
		status: "connecting",
		statusText: "Waiting for sign-in…",
		via: "codex"
	};
	const connection = readChatgptConnection(db);
	const notConnected = (reason) => ({
		...card,
		status: "notconnected",
		statusText: "Not connected",
		via: null,
		...reason === null ? {} : { reason }
	});
	if (connection.disconnected) return notConnected("disconnected");
	const state = readObserved(db)?.state ?? null;
	switch (state) {
		case "ok":
		case null:
			if (state === null && connection.connectedAt === null) return notConnected(null);
			return connection.connectedAt === null ? {
				...card,
				status: "existing",
				statusText: "Using your existing Codex sign-in",
				via: "codex"
			} : {
				...card,
				status: "connected",
				statusText: "Connected through Codex",
				via: "codex"
			};
		case "signed_out": return notConnected("signed_out");
		case "unsupported": return {
			...card,
			status: "unavailable",
			statusText: "Unavailable: this Codex sign-in doesn’t report ChatGPT usage (API-key and Bedrock sign-ins don’t)",
			via: null,
			reason: "unsupported_sign_in"
		};
		case "no_codex": return {
			...card,
			status: "unavailable",
			statusText: "Unavailable: Codex CLI not found",
			via: null,
			reason: "codex_not_found"
		};
		case "reconnect": return {
			...card,
			status: "reconnect",
			statusText: "Reconnect needed: sign in to ChatGPT again",
			via: "codex",
			reason: "reconnect"
		};
		case "failed": {
			const last = readAccountSnapshot(db, "chatgpt").fetchedAt ?? readDailyTokenSpan(db, "chatgpt")?.fetchedAt ?? null;
			return {
				...card,
				status: "failed",
				statusText: last === null ? "Couldn’t read your ChatGPT usage" : `Couldn’t update; last report ${formatWhen(last, options.timezone)}`,
				via: "codex",
				reason: "read_failed"
			};
		}
	}
}
function windowLabel(minutes) {
	if (minutes === null) return null;
	if (minutes % 10080 === 0) return minutes === 10080 ? "Weekly" : `${minutes / 10080}-week`;
	if (minutes % 1440 === 0) return `${minutes / 1440}-day`;
	if (minutes % 60 === 0) return `${minutes / 60}-hour`;
	return `${minutes}-minute`;
}
function allowReport(db, observation) {
	const observed = observation?.state;
	return !readChatgptConnection(db).disconnected && observed !== "signed_out" && observed !== "unsupported" && observed !== "no_codex";
}
function reportIsStale(observation, outcome) {
	return outcome?.result === "failed" || observation !== null && (observation.state === "failed" || observation.state === "reconnect") && (outcome === null || observation.at > outcome.at);
}
function reportWindow(limit) {
	return {
		limitId: limit.limitId,
		label: windowLabel(limit.windowMinutes),
		usedPercent: limit.usedPercent,
		windowMinutes: limit.windowMinutes,
		resetsAt: limit.resetsAt === null ? null : iso$6(limit.resetsAt)
	};
}
var WEEKLY_LIMIT_MINUTES = 10080;
function buildChatgptWeeklyReport(db, now) {
	const observation = readObserved(db);
	if (!allowReport(db, observation)) return null;
	const weekly = readCodexQuotaLimit(db, WEEKLY_LIMIT_MINUTES);
	if (weekly === null) return null;
	const outcome = readChatgptReportOutcome(db, "limits");
	const expiresAt = weekly.resetsAt ?? weekly.fetchedAt + WEEKLY_LIMIT_MINUTES * 6e4;
	return {
		account: "chatgpt",
		unit: "percent",
		scopeLabel: "ChatGPT subscription plan limits",
		refreshedAt: iso$6(weekly.fetchedAt),
		stale: expiresAt <= now || reportIsStale(observation, outcome),
		rateLimits: [reportWindow(weekly)]
	};
}
function buildChatgptReport(db, options) {
	const observation = readObserved(db);
	if (!allowReport(db, observation)) return null;
	const span = readDailyTokenSpan(db, "chatgpt");
	const outcome = readChatgptReportOutcome(db, span === null ? "limits" : "tokens");
	const base = {
		account: "chatgpt",
		scopeLabel: ACCOUNT_SCOPE_LABEL,
		stale: reportIsStale(observation, outcome)
	};
	if (span === null) {
		const { rateLimits } = readAccountSnapshot(db, "chatgpt");
		const oldest = rateLimits.reduce((at, limit) => Math.min(at, limit.fetchedAt), Infinity);
		const fetchedAt = rateLimits.length > 0 ? oldest : outcome?.lastSucceededAt;
		if (fetchedAt == null) return null;
		return {
			...base,
			unit: "percent",
			refreshedAt: iso$6(fetchedAt),
			rateLimits: rateLimits.map(reportWindow)
		};
	}
	if (!options) return {
		...base,
		unit: "tokens",
		bucketSpan: {
			start: span.first,
			end: span.last
		},
		refreshedAt: iso$6(span.fetchedAt)
	};
	const now = typeof options.now === "function" ? options.now() : options.now;
	const through = minDate(options.end, dateInZone(now, options.timezone));
	const inside = options.start <= through ? readDailyTokens(db, "chatgpt", options.start, through) : [];
	const first = inside[0];
	const last = inside.at(-1);
	if (first === void 0 || last === void 0) return {
		...base,
		unit: "tokens",
		refreshedAt: iso$6(span.fetchedAt),
		periodTokens: null,
		bucketSpan: null,
		localSameWindow: null,
		windowDiffers: true
	};
	const covered = rangeBounds(first.date, last.date, options.timezone);
	return {
		...base,
		unit: "tokens",
		refreshedAt: iso$6(inside.reduce((at, bucket) => Math.min(at, bucket.fetchedAt), first.fetchedAt)),
		periodTokens: inside.reduce((sum, bucket) => sum + bucket.tokens, 0),
		bucketSpan: {
			start: first.date,
			end: last.date
		},
		localSameWindow: localTokensBetween(db, "codex", covered.start, covered.end),
		windowDiffers: first.date !== options.start || last.date !== through
	};
}
var CHATGPT_FLOW_MESSAGE = {
	expired: "The sign-in took too long. Start again.",
	cancelled: "Sign-in was cancelled.",
	failed: "ChatGPT didn’t complete the sign-in. Start again.",
	noCodex: "Codex isn’t installed on this computer, so ChatGPT can’t be connected here. Install Codex, then try again.",
	slow: "Codex didn’t answer in time. Try again in a moment.",
	broken: "Codex couldn’t start the ChatGPT sign-in. Try again in a moment.",
	deviceUnavailable: "Codex couldn’t start device sign-in. Update Codex on the data Mac and try again.",
	deviceAbsent: "Install Codex on the data Mac, then try connecting ChatGPT again."
};
var KEEP_FLOWS$1 = 5;
function createChatgptAccounts(deps) {
	const { db, now } = deps;
	const flows = /* @__PURE__ */ new Map();
	let running = null;
	let turn = Promise.resolve();
	let generation = 0;
	const status = () => chatgptStatus(db, {
		now: now(),
		timezone: deps.timezone,
		connecting: running !== null
	});
	function finish(flow, outcome) {
		if (flow.state !== "pending") return;
		flow.state = outcome;
		flow.cancel = null;
		flow.message = outcome === "connected" ? null : outcome === "expired" ? CHATGPT_FLOW_MESSAGE.expired : outcome === "cancelled" ? CHATGPT_FLOW_MESSAGE.cancelled : CHATGPT_FLOW_MESSAGE.failed;
		if (running === flow) running = null;
		if (outcome === "connected") {
			markChatgptConnected(db, now());
			recordObserved(db, "ok", now());
			deps.onConnected?.();
		}
	}
	function cancelRunning() {
		if (running === null) return;
		const flow = running;
		flow.cancel?.();
		finish(flow, "cancelled");
	}
	function stop() {
		generation++;
		cancelRunning();
	}
	async function start(mode, requested) {
		const proceed = () => requested === generation;
		if (!proceed()) throw new ApiError("invalid_input", CHATGPT_FLOW_MESSAGE.cancelled);
		cancelRunning();
		const started = await startChatgptLogin(deps.launch, {
			mode,
			proceed,
			...deps.clientVersion === void 0 ? {} : { clientVersion: deps.clientVersion },
			...deps.callTimeoutMs === void 0 ? {} : { callTimeoutMs: deps.callTimeoutMs },
			waitMs: deps.loginWaitMs ?? 6e5
		});
		if (!proceed()) {
			if (started.kind === "started") started.flow.cancel();
			throw new ApiError("invalid_input", CHATGPT_FLOW_MESSAGE.cancelled);
		}
		switch (started.kind) {
			case "absent":
				recordObserved(db, "no_codex", now());
				throw new ApiError("invalid_input", mode === "device" ? CHATGPT_FLOW_MESSAGE.deviceAbsent : CHATGPT_FLOW_MESSAGE.noCodex, {
					status: 422,
					details: { reason: "codex_not_found" }
				});
			case "failed": throw new ApiError("upstream_unavailable", started.why === "timeout" ? CHATGPT_FLOW_MESSAGE.slow : mode === "device" ? CHATGPT_FLOW_MESSAGE.deviceUnavailable : CHATGPT_FLOW_MESSAGE.broken);
			case "existing":
				if (readChatgptConnection(db).disconnected) markChatgptConnected(db, now());
				recordObserved(db, "ok", now());
				deps.onConnected?.();
				return {
					loginId: null,
					mode: "existing"
				};
			case "started": {
				const flow = {
					id: randomUUID(),
					state: "pending",
					message: null,
					cancel: started.flow.cancel
				};
				running = flow;
				flows.set(flow.id, flow);
				for (const id of [...flows.keys()].slice(0, Math.max(0, flows.size - KEEP_FLOWS$1))) flows.delete(id);
				started.flow.done.then((outcome) => finish(flow, outcome), () => finish(flow, "failed"));
				const expiresAt = iso$6(now() + (deps.loginWaitMs ?? 6e5));
				if (started.flow.mode === "device") return {
					loginId: flow.id,
					mode: "device",
					userCode: started.flow.userCode,
					verificationUri: started.flow.verificationUri,
					expiresAt
				};
				return {
					loginId: flow.id,
					mode: "browser",
					authUrl: started.flow.authUrl,
					userCode: null,
					verificationUri: null,
					expiresAt
				};
			}
		}
	}
	return {
		status,
		connect(mode = "browser") {
			const requested = generation;
			const next = turn.then(() => start(mode, requested));
			turn = next.then(() => void 0, () => void 0);
			return next;
		},
		poll(loginId) {
			const flow = flows.get(loginId);
			if (!flow) throw new ApiError("not_found", "That sign-in is not running here. Start again.");
			if (flow.state === "pending") return { state: "pending" };
			if (flow.state === "connected") return {
				state: "connected",
				account: status()
			};
			return {
				state: flow.state,
				message: flow.message
			};
		},
		cancel(loginId) {
			const flow = flows.get(loginId);
			if (!flow || flow.state !== "pending") return;
			cancelRunning();
		},
		disconnect() {
			stop();
			markChatgptDisconnected(db);
			deps.onDisconnected?.();
			return status();
		},
		close: stop,
		clearFlows() {
			stop();
			flows.clear();
		}
	};
}
// src/server/services/claude-account.js
var CLAUDE_NAME = "Claude";
var iso$5 = /* @__PURE__ */ __name((ms) => new Date(ms).toISOString(), "iso");
var PLAN_STATUS = {
	unchecked: ["notconnected", "Plan limits haven’t been checked"],
	ok: ["connected", "Plan limits checked"],
	signed_out: ["notconnected", "Sign in to your Claude subscription in Claude Code"],
	credential_denied: ["failed", "Claude Code sign-in couldn’t be accessed"],
	unsupported: ["unavailable", "Claude Code sign-in doesn’t report subscription plan limits"],
	reconnect: ["reconnect", "Sign in to Claude Code again"],
	limited: ["failed", "Claude has temporarily rate-limited plan checks"],
	failed: ["failed", "Couldn’t check Claude plan limits"]
};
function buildClaudeReport(db, now, outcome) {
	const legacy = outcome?.snapshot == null;
	const { rateLimits, fetchedAt } = outcome?.snapshot ?? readAccountSnapshot(db, "claude");
	if (rateLimits.length === 0 || fetchedAt === null) return null;
	const allWindowsReset = rateLimits.every((window) => (window.resetsAt ?? fetchedAt + (window.windowMinutes ?? Infinity) * 6e4) <= now);
	return {
		account: "claude",
		unit: "percent",
		scopeLabel: legacy ? "Claude Code status-line history" : "Claude subscription plan limits",
		provenance: legacy ? "claude_statusline" : "claude_code_oauth",
		refreshedAt: iso$5(fetchedAt),
		stale: legacy || outcome?.state !== "ok" || outcome.checkedAt !== fetchedAt || allWindowsReset,
		rateLimits: rateLimits.map((limit) => ({
			limitId: limit.limitId,
			label: limit.limitId === "seven_day_sonnet" ? "Weekly Sonnet" : limit.limitId === "seven_day_opus" ? "Weekly Opus" : windowLabel(limit.windowMinutes),
			usedPercent: limit.usedPercent,
			windowMinutes: limit.windowMinutes,
			resetsAt: limit.resetsAt === null ? null : iso$5(limit.resetsAt)
		}))
	};
}
function claudePlanStatus(db, now, profile) {
	const outcome = profile === void 0 ? null : readClaudePlanOutcome(db, profile);
	const state = outcome?.state ?? "unchecked";
	const [status, statusText] = PLAN_STATUS[state];
	return {
		id: "claude",
		name: CLAUDE_NAME,
		status,
		statusText,
		via: state === "ok" || state === "reconnect" || state === "limited" ? "claude_code" : null,
		planLimits: {
			state,
			lastCheckedAt: outcome === null ? null : iso$5(outcome.checkedAt),
			retryAt: outcome?.retryAt != null && outcome.retryAt > now ? iso$5(outcome.retryAt) : null,
			report: buildClaudeReport(db, now, outcome)
		}
	};
}
function createClaudeAccounts(deps) {
	const { capture, db, planLimits } = deps;
	const now = deps.now ?? Date.now;
	const planStatus = () => {
		const profile = deps.profile?.();
		const stored = claudePlanStatus(db, now(), profile?.key);
		if (planLimits && profile) return stored;
		return {
			...stored,
			status: "unavailable",
			statusText: planLimits ? "Choose one Claude Code profile before checking plan limits" : "Checking Claude plan limits isn’t available in this session",
			reason: planLimits ? "ambiguous_profile" : "check_unavailable",
			planLimits: {
				state: "unsupported",
				lastCheckedAt: null,
				retryAt: null,
				report: stored.planLimits?.report ?? null
			}
		};
	};
	const status = () => ({
		...planStatus(),
		captureEnabled: false,
		captureHealth: capture.removalHealth()
	});
	return {
		status,
		planStatus,
		check(mode) {
			deps.profile?.();
			return Promise.resolve({ account: status() });
		},
		preview: (action) => capture.preview(action),
		async change(request) {
			capture.change(request);
			return { account: status() };
		}
	};
}
// src/server/services/sources.js
var NAMES = {
	...PROVIDER_NAMES,
	paseo: "Paseo",
	github: "GitHub"
};
var LOCAL = [
	"codex",
	"claude",
	"antigravity",
	"paseo",
	"github"
];
var STATUSES = SourceStatus.shape.status.options;
var iso$4 = /* @__PURE__ */ __name((ms) => new Date(ms).toISOString(), "iso");
var text = (value) => typeof value === "string" && value !== "" ? value : null;
function statusOf(row) {
	if (STATUSES.includes(row.status)) return row.status;
	if (row.lastAttemptResult === "failed") return "failed";
	return row.lastAttemptResult === "partial" ? "partial" : "ok";
}
function sessionCounts(db) {
	return readSessionCounts(db);
}
function paseoDiagnostics(paseo, timezone) {
	if (paseo.agents === 0 || paseo.firstSeenAt === null) return null;
	const since = new Intl.DateTimeFormat("en-US", {
		timeZone: timezone,
		month: "short",
		day: "numeric",
		year: "numeric"
	}).format(paseo.firstSeenAt);
	const agents = `${paseo.agents} ${paseo.agents === 1 ? "agent" : "agents"}`;
	const parts = [`Paseo agent metadata from ${since}.`, `${agents} seen: ${paseo.mapped} matched to a session, ${paseo.unmapped} not matched (they add no usage).`];
	if (paseo.parentUnmapped > 0) {
		const who = paseo.parentUnmapped === 1 ? "One session" : `${paseo.parentUnmapped} sessions`;
		parts.push(`${who}’s parent agent isn’t one of your sessions, so its relationship shows as Unknown.`);
	}
	return parts.join(" ");
}
function toSource(row, id, context) {
	const status = statusOf(row);
	const failed = row.lastAttemptResult === "failed";
	const recorded = typeof row.extra["staleAfter"] === "string" ? row.extra["staleAfter"] : null;
	const staleAfter = !failed ? null : recorded && isDateString(recorded) ? recorded : row.lastSuccessAt === null ? null : dateInZone(row.lastSuccessAt, context.timezone);
	return {
		id,
		name: NAMES[id],
		status,
		location: row.location,
		oldestDate: row.oldestEventAt === null ? null : coveredFrom(dateInZone(row.oldestEventAt, context.timezone), context.today),
		sessions: context.sessions ?? null,
		hasRetainedData: context.hasRetainedData,
		unreadable: row.unreadableCount,
		unsupported: row.unsupportedCount,
		lastSuccessAt: row.lastSuccessAt === null ? null : iso$4(row.lastSuccessAt),
		lastAttemptAt: row.lastAttemptAt === null ? null : iso$4(row.lastAttemptAt),
		lastAttemptResult: row.lastAttemptResult,
		consecutiveFailures: row.consecutiveFailures,
		staleAfter,
		message: id === "paseo" && (status === "notrunning" || status === "needspassword") ? context.diagnostics : text(row.errorDetail) ?? text(row.extra["note"]) ?? context.diagnostics,
		retentionNote: text(row.extra["retentionNote"]) ?? (id === "claude" ? "Claude Code keeps transcripts for 30 days unless you change cleanupPeriodDays." : null)
	};
}
function buildSources(db, options) {
	const rows = new Map(listSourceStates(db).map((row) => [row.sourceId, row]));
	const antigravity = rows.has("antigravity") ? summarizeActivity(db) : void 0;
	const sessions = {
		...sessionCounts(db),
		antigravity: antigravity?.sessions
	};
	const paseo = rows.has("paseo") ? readPaseoCounts(db) : null;
	const retained = {
		codex: (sessions.codex ?? 0) > 0,
		claude: (sessions.claude ?? 0) > 0,
		antigravity: (antigravity?.sessions ?? 0) > 0,
		paseo: paseo !== null && paseo.agents > 0,
		github: rows.has("github") && hasRetainedPullRequests(db)
	};
	const today = todayIn((options.now ?? Date.now)(), options.timezone);
	const sources = [];
	for (const id of LOCAL) {
		let row = rows.get(id);
		if (row && id === "antigravity" && antigravity) row = {
			...row,
			oldestEventAt: antigravity.oldest,
			extra: {
				retentionNote: "CLI activity with recorded input, output and cache-read counts. Thinking tokens, cache writes and plan limits are unavailable.",
				...antigravity.stale > 0 && { note: "Some activity comes from the last verified read." }
			}
		};
		if (row) sources.push(toSource(row, id, {
			timezone: options.timezone,
			today,
			sessions: sessions[id],
			hasRetainedData: retained[id],
			diagnostics: id === "paseo" && paseo ? paseoDiagnostics(paseo, options.timezone) : null
		}));
	}
	return {
		sources,
		running: getRunningRun(db)?.id ?? null
	};
}
function toRefreshRun(run) {
	return {
		id: run.id,
		state: run.state,
		startedAt: iso$4(run.startedAt),
		finishedAt: run.finishedAt === null ? null : iso$4(run.finishedAt),
		linkRebuild: run.linkRebuild,
		sources: run.sources
	};
}
function getRefreshRun(db, id) {
	const run = getRun(db, id);
	return run ? toRefreshRun(run) : null;
}
// src/shared/domain/tokens.js
var codexTotal = (t) => t.input + t.output;
var claudeTotal = (t) => t.inputUncached + t.cacheWrite + t.cacheRead + t.output;
// src/server/services/usage.js
var iso$3 = /* @__PURE__ */ __name((ms) => new Date(ms).toISOString(), "iso");
function resolveUsageScope(db, raw, ctx) {
	const knownRepos = new Set(readRepoStates(db).map((repo) => repo.id));
	const aliases = raw.repos === void 0 ? /* @__PURE__ */ new Map() : readRepoAliases(db);
	const repos = raw.repos?.split(",").map((part) => aliases.get(part.trim()) ?? part).join(",");
	const result = resolveScope({
		...raw,
		repos
	}, {
		today: todayIn(ctx.nowMs, ctx.timezone),
		timezone: ctx.timezone,
		knownRepos
	});
	if (result.ok) return result.scope;
	if (result.code === "invalid_range") throw new ApiError("invalid_range", result.message);
	throw new ApiError("invalid_input", result.message, { details: { fields: result.fields } });
}
function filterOf(scope) {
	const bounds = rangeBounds(scope.start, scope.end, scope.timezone);
	return {
		fromMs: bounds.start,
		toMs: bounds.end,
		providers: providersInScope(scope.provider),
		includeAntigravity: includesAntigravity(scope.provider),
		repos: scope.repos
	};
}
function sourceCoverage(row, timezone, today) {
	if (!row || row.oldestEventAt === null) return { found: false };
	let staleAfter = null;
	if (row.lastAttemptResult === "failed") {
		const stored = row.extra["staleAfter"];
		if (typeof stored === "string" && isDateString(stored)) staleAfter = stored;
		else if (row.lastSuccessAt !== null) staleAfter = dateInZone(row.lastSuccessAt, timezone);
	}
	return {
		found: true,
		oldestDate: coveredFrom(dateInZone(row.oldestEventAt, timezone), today),
		staleAfter
	};
}
function paseoNote(row) {
	if (!row || row.status !== "partial") return null;
	const stored = row.extra["note"];
	if (typeof stored === "string" && stored.trim() !== "") return stored;
	const count = row.unreadableCount + row.unsupportedCount;
	const what = count === 1 ? "1 agent record" : `${count} agent records`;
	return count > 0 ? `${what} couldn’t be read. Their provider usage is still counted; their agent relationships show as Unknown.` : "Some Paseo agent records couldn’t be read. Their provider usage is still counted; their agent relationships show as Unknown.";
}
function buildCategories(db, scope, ctx) {
	const today = todayIn(ctx.nowMs, ctx.timezone);
	const sources = new Map(readSourceStates(db).map((row) => [row.sourceId, row]));
	const ledgers = new Map(readLedgers(db, filterOf(scope)).map((row) => [row.provider, row]));
	const span = {
		start: scope.start,
		end: minDate(scope.end, today)
	};
	const out = {
		scope,
		paseoNote: paseoNote(sources.get("paseo"))
	};
	const antigravity = antigravityActivityOf(db, scope, today);
	if (antigravity) out.antigravity = antigravityLedgerOf(db, scope, antigravity);
	for (const provider of providersInScope(scope.provider)) {
		const input = sourceCoverage(sources.get(provider), ctx.timezone, today);
		const coverage = providerCoverage(span, input, today);
		const head = {
			coverage,
			coveredFrom: input.found ? input.oldestDate ?? null : null
		};
		const row = ledgers.get(provider);
		if (provider === "codex") out.codex = hasFigures(coverage) ? {
			...head,
			...codexLedger(row)
		} : head;
		else out.claude = hasFigures(coverage) ? {
			...head,
			...claudeLedger(row)
		} : head;
	}
	return out;
}
function antigravityStateOf(db, scope) {
	if (!includesAntigravity(scope.provider)) return void 0;
	if (!getSourceState(db, "antigravity") && scope.provider === "all") return void 0;
	const { oldest, stale } = summarizeActivity(db);
	return {
		coveredFrom: oldest === null ? null : dateInZone(oldest, scope.timezone),
		stale: stale > 0
	};
}
function antigravityCoverage(span, state, today) {
	const coverage = providerCoverage(span, {
		found: state.coveredFrom !== null,
		oldestDate: state.coveredFrom
	}, today);
	return coverage === "ok" || coverage === "partial" ? state.stale ? "stale" : "partial" : coverage;
}
function antigravityActivityOf(db, scope, today) {
	const state = antigravityStateOf(db, scope);
	if (!state) return void 0;
	const bounds = rangeBounds(scope.start, scope.end, scope.timezone);
	const sessions = scope.repos.length ? 0 : countActivitySessions(db, bounds.start, bounds.end);
	return {
		coverage: antigravityCoverage({
			start: scope.start,
			end: minDate(scope.end, today)
		}, state, today),
		coveredFrom: state.coveredFrom,
		sessions
	};
}
var hasFigures = (coverage) => coverage !== "none" && coverage !== "unavailable" && coverage !== "future";
function antigravityLedgerOf(db, scope, activity) {
	if (!hasFigures(activity.coverage)) return activity;
	const bounds = rangeBounds(scope.start, scope.end, scope.timezone);
	const ledger = readAntigravityLedger(db, {
		fromMs: bounds.start,
		toMs: bounds.end,
		repos: scope.repos
	});
	if (ledger.tokenSteps !== ledger.steps) return activity;
	return {
		...activity,
		input: ledger.input,
		output: ledger.output,
		...ledger.cacheSteps === ledger.steps && { cacheRead: ledger.cacheRead },
		total: ledger.input + ledger.output
	};
}
function codexLedger(row) {
	const categories = {
		input: row?.input ?? 0,
		cachedInput: row?.cachedInput ?? 0,
		output: row?.output ?? 0,
		reasoning: row?.reasoning ?? 0
	};
	return {
		sessions: row?.sessions ?? 0,
		...categories,
		total: codexTotal(categories)
	};
}
function claudeLedger(row) {
	const categories = {
		inputUncached: row?.input ?? 0,
		cacheWrite: row?.cacheWrite ?? 0,
		cacheRead: row?.cacheRead ?? 0,
		output: row?.output ?? 0
	};
	return {
		sessions: row?.sessions ?? 0,
		...categories,
		total: claudeTotal(categories)
	};
}
function buildGroups(db, scope, ctx) {
	const providers = providersInScope(scope.provider);
	const totals = /* @__PURE__ */ new Map();
	for (const row of readGroupTotals(db, filterOf(scope))) {
		const entry = totals.get(row.group) ?? {
			roots: 0,
			sessions: 0,
			tokens: {},
			unmeasured: /* @__PURE__ */ new Set()
		};
		entry.roots += row.roots;
		entry.sessions += row.sessions;
		if (row.tokens !== null) entry.tokens[row.provider] = (entry.tokens[row.provider] ?? 0) + row.tokens;
		else entry.unmeasured.add(row.provider);
		totals.set(row.group, entry);
	}
	const antigravity = antigravityActivityOf(db, scope, todayIn(ctx.nowMs, ctx.timezone));
	const summary = (key, label, note) => {
		const entry = totals.get(key);
		const tokens = {};
		for (const provider of providers) tokens[provider] = entry?.tokens[provider] ?? 0;
		if (antigravity && hasFigures(antigravity.coverage) && !entry?.unmeasured.has("antigravity")) tokens.antigravity = entry?.tokens["antigravity"] ?? 0;
		return {
			key,
			label,
			note,
			roots: entry?.roots ?? 0,
			sessions: entry?.sessions ?? 0,
			tokens
		};
	};
	const groups = readRepoStates(db).filter((repo) => repo.trackingState === "active").filter((repo) => scope.repos.length === 0 || scope.repos.includes(repo.id)).filter((repo) => repo.accessState !== "inaccessible" || (totals.get(repo.id)?.sessions ?? 0) > 0).map((repo) => summary(repo.id, repo.displayName, null));
	if (totals.has("__untracked")) groups.push(summary(UNTRACKED_GROUP, "Untracked repos", "repo recorded, not on your tracked list"));
	if (totals.has("__unknown")) groups.push(summary(UNKNOWN_GROUP, "Unknown repo", "no repository recorded"));
	return {
		scope,
		groups
	};
}
function effectiveLinkClass(computed, decision) {
	return linkedClassOf(computed, decision);
}
function linkedPrsOf(rows) {
	return rows.flatMap((row) => {
		const cls = effectiveLinkClass(row.computed, row.decision);
		return cls === null ? [] : [{
			row,
			cls
		}];
	}).sort((a, b) => LINK_ORDER[a.cls] - LINK_ORDER[b.cls] || b.row.mergedAt - a.row.mergedAt || a.row.prRepo.localeCompare(b.row.prRepo) || b.row.prNumber - a.row.prNumber).map(({ row, cls }) => ({
		prId: row.prNodeId,
		repo: row.prRepo,
		number: row.prNumber,
		mergedAt: new Date(row.mergedAt).toISOString(),
		class: cls
	}));
}
function decideLinkStatus(repoId, repo, linkedPrs) {
	if (linkedPrs.length > 0) return "linked";
	if (repoId === null) return "repo_unknown";
	if (!repo || repo.trackingState !== "active") return "repo_not_tracked";
	if (repo.accessState !== "ok" || !repo.backfillComplete) return "prs_not_collected";
	return "unlinked";
}
function relationshipLabel$1(row) {
	if (row.kind === "root") return "Root session";
	if (row.kind === "unknown") return "Unknown relationship";
	return row.parentBasis === "paseo" || row.nativeKind === "paseo" ? "Paseo child agent" : "Native subagent";
}
__name(relationshipLabel$1, "relationshipLabel");
function shortSessionRef(provider, providerSessionId) {
	const short = providerSessionId.length > 9 ? `${providerSessionId.slice(0, 4)}…${providerSessionId.slice(-4)}` : providerSessionId;
	return `${provider === "codex" ? "thread" : "session"} ${short}`;
}
function toSession$1(row, lookups, childCount) {
	const repo = row.repoId === null ? void 0 : lookups.repos.get(row.repoId);
	const linkedPrs = lookups.links.get(row.id) ?? [];
	const label = relationshipLabel$1(row);
	const named = row.recordedName !== null && row.recordedName.trim() !== "";
	const repoGroup = row.repoId === null ? "unknown" : repo?.trackingState === "active" ? "tracked" : "untracked";
	return {
		id: row.id,
		provider: row.provider,
		kind: row.kind,
		relationshipLabel: label,
		nameLead: named ? row.recordedName : label,
		named,
		nameSource: named && (row.nameSource === "paseo" || row.nameSource === "provider_title") ? row.nameSource : null,
		paseo: row.paseoAgentId === null ? null : {
			agentId: row.paseoAgentId,
			workspace: row.workspaceLabel
		},
		providerSessionRef: shortSessionRef(row.provider, row.providerSessionId),
		repo: row.repoId,
		repoGroup,
		...row.lastModel === null ? {} : { model: row.lastModel },
		tokens: row.tokens,
		startedAt: iso$3(row.startedAt),
		startedBasis: row.startedBasis,
		firstEventAt: iso$3(row.firstEventAt ?? row.startedAt),
		lastEventAt: iso$3(row.lastEventAt ?? row.firstEventAt ?? row.startedAt),
		parentId: row.parentId,
		...childCount === void 0 ? {} : { childCount },
		linkStatus: decideLinkStatus(row.repoId, repo, linkedPrs),
		linkedPrs
	};
}
__name(toSession$1, "toSession");
function resolveGroup(key, repos) {
	if (key === "__untracked") return { kind: "untracked" };
	if (key === "__unknown") return { kind: "unknown" };
	const repo = repos.find((r) => r.id === key && r.trackingState === "active");
	if (!repo) throw new ApiError("not_found", "There is no usage group with that name.", { details: { groupKey: key.slice(0, 200) } });
	return {
		kind: "repo",
		repoId: repo.id
	};
}
var newestFirst = (a, b) => b.startedAt - a.startedAt || b.id - a.id;
var oldestFirst = (a, b) => a.startedAt - b.startedAt || a.id - b.id;
function encodeCursor$1(position) {
	return Buffer.from(JSON.stringify({
		s: position.startedAt,
		i: position.id
	})).toString("base64url");
}
__name(encodeCursor$1, "encodeCursor");
var MAX_CURSOR_LENGTH = 200;
function decodeCursor$1(cursor) {
	if (cursor.length > MAX_CURSOR_LENGTH) throw invalidCursor();
	try {
		const value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
		if (typeof value === "object" && value !== null) {
			const { s, i } = value;
			if (Number.isSafeInteger(s) && Number.isSafeInteger(i)) return {
				startedAt: s,
				id: i
			};
		}
	} catch {}
	throw invalidCursor();
}
__name(decodeCursor$1, "decodeCursor");
var invalidCursor = () => new ApiError("invalid_input", "The page marker is not valid.", { details: { fields: { cursor: "Use the nextCursor a previous response returned." } } });
function buildRoots(db, scope, params) {
	const repoStates = readRepoStates(db);
	const group = resolveGroup(params.groupKey, repoStates);
	const after = params.cursor === void 0 ? null : decodeCursor$1(params.cursor);
	const rows = readGroupSessions(db, filterOf(scope), group);
	const roots = rows.filter((row) => row.kind === "root").sort(newestFirst);
	const rootIds = new Set(roots.map((row) => row.id));
	const childrenOf = /* @__PURE__ */ new Map();
	const orphans = [];
	for (const row of rows) {
		if (row.kind !== "child") continue;
		if (row.rootId !== null && rootIds.has(row.rootId)) {
			const list = childrenOf.get(row.rootId) ?? [];
			list.push(row);
			childrenOf.set(row.rootId, list);
		} else orphans.push(row);
	}
	const unknown = rows.filter((row) => row.kind === "unknown");
	const first = after === null ? 0 : roots.findIndex((row) => newestFirst(row, after) > 0);
	const start = first === -1 ? roots.length : first;
	const page = roots.slice(start, start + params.limit);
	const remaining = roots.length - (start + page.length);
	const newestList = (list) => [...list].sort(newestFirst);
	const shown = [
		...page,
		...page.flatMap((row) => childrenOf.get(row.id) ?? []),
		...after === null ? [...orphans, ...unknown] : []
	];
	const linkRows = /* @__PURE__ */ new Map();
	for (const link of readLinkRows(db, shown.map((row) => row.id))) {
		const list = linkRows.get(link.sessionId) ?? [];
		list.push(link);
		linkRows.set(link.sessionId, list);
	}
	const lookups = {
		repos: new Map(repoStates.map((repo) => [repo.id, repo])),
		links: new Map([...linkRows].map(([id, list]) => [id, linkedPrsOf(list)]))
	};
	const last = page.at(-1);
	return {
		roots: page.map((row) => {
			const children = (childrenOf.get(row.id) ?? []).sort(oldestFirst);
			return {
				...toSession$1(row, lookups, children.length),
				children: children.map((child) => toSession$1(child, lookups))
			};
		}),
		orphans: after === null ? newestList(orphans).map((row) => toSession$1(row, lookups)) : [],
		unknownRelationship: after === null ? newestList(unknown).map((row) => toSession$1(row, lookups)) : [],
		nextCursor: remaining > 0 && last ? encodeCursor$1(last) : null,
		remaining
	};
}
// src/server/services/metrics.js
var CREW_LIMIT = 10;
var RECENT_PRS = 6;
var ALL_PRS = 1e5;
function sourceInput(row, timezone, today) {
	if (!row || row.oldestEventAt === null) return { found: false };
	let staleAfter = null;
	if (row.lastAttemptResult === "failed") {
		const stored = row.extra["staleAfter"];
		if (typeof stored === "string" && isDateString(stored)) staleAfter = stored;
		else if (row.lastSuccessAt !== null) staleAfter = dateInZone(row.lastSuccessAt, timezone);
	}
	return {
		found: true,
		oldestDate: coveredFrom(dateInZone(row.oldestEventAt, timezone), today),
		staleAfter
	};
}
function deliveryInput(repos, scope) {
	const inScope = repos.filter((repo) => repo.trackingState === "active" && repo.accessState !== "inaccessible" && (scope.repos.length === 0 || scope.repos.includes(repo.id)));
	return {
		activeRepos: inScope.length,
		backfillIncomplete: inScope.some((repo) => !repo.backfillComplete)
	};
}
function frameOf(db, raw, ctx) {
	const scope = resolveUsageScope(db, raw, ctx);
	const today = todayIn(ctx.nowMs, ctx.timezone);
	const states = new Map(readSourceStates(db).map((row) => [row.sourceId, row]));
	const repos = readRepoStates(db);
	return {
		scope,
		today,
		providers: providersInScope(scope.provider),
		sources: {
			codex: sourceInput(states.get("codex"), ctx.timezone, today),
			claude: sourceInput(states.get("claude"), ctx.timezone, today)
		},
		antigravity: antigravityStateOf(db, scope),
		repos,
		delivery: deliveryInput(repos, scope)
	};
}
function usageFilter(frame, start, end) {
	const bounds = rangeBounds(start, end, frame.scope.timezone);
	return {
		fromMs: bounds.start,
		toMs: bounds.end,
		providers: frame.providers,
		includeAntigravity: includesAntigravity(frame.scope.provider),
		repos: frame.scope.repos
	};
}
var connectedLogin$1 = /* @__PURE__ */ __name((db) => getMeta(db, "github_login") || null, "connectedLogin");
function prFilter(frame, login, start, end) {
	const bounds = rangeBounds(start, end, frame.scope.timezone);
	return {
		fromMs: bounds.start,
		toMs: bounds.end,
		repos: frame.scope.repos,
		author: frame.scope.author === "mine" ? {
			mode: "mine",
			login
		} : { mode: "all" }
	};
}
function coverageOf$1(frame, span) {
	return {
		codex: providerCoverage(span, frame.sources.codex, frame.today),
		claude: providerCoverage(span, frame.sources.claude, frame.today)
	};
}
__name(coverageOf$1, "coverageOf");
var iso$2 = /* @__PURE__ */ __name((ms) => new Date(ms).toISOString(), "iso");
function buildSeries(db, raw, ctx) {
	const frame = frameOf(db, raw, ctx);
	const { scope, today, providers } = frame;
	const buckets = bucketsFor(scope.start, scope.end, scope.gran);
	const ranges = buckets.map((bucket) => ({
		bucket,
		bounds: rangeBounds(bucket.start, bucket.end, scope.timezone)
	}));
	const tokens = readBucketTokens(db, ranges.map(({ bucket, bounds }) => ({
		index: bucket.index,
		fromMs: bounds.start,
		toMs: bounds.end
	})), {
		providers,
		repos: scope.repos
	});
	const antigravityTokens = frame.antigravity ? readAntigravityBucketTokens(db, ranges.map(({ bucket, bounds }) => ({
		index: bucket.index,
		fromMs: bounds.start,
		toMs: bounds.end
	})), scope.repos) : void 0;
	const merges = new Array(buckets.length).fill(0);
	const mergeTimes = listMergeTimes(db, prFilter(frame, connectedLogin$1(db), scope.start, scope.end));
	for (const mergedAt of mergeTimes) {
		const index = bucketIndexOf(buckets, dateInZone(mergedAt, scope.timezone));
		if (index >= 0) merges[index] = (merges[index] ?? 0) + 1;
	}
	let anyUnavailable = false;
	return {
		scope,
		buckets: buckets.map((bucket) => {
			const coverage = coverageOf$1(frame, bucket);
			const delivery = deliveryCoverage(bucket, frame.delivery, today);
			const totals = tokens.get(bucket.index) ?? {};
			const tokenRow = {};
			const usage = {};
			for (const provider of providers) {
				tokenRow[provider] = tokenValue(coverage[provider], totals[provider] ?? 0);
				usage[provider] = coverage[provider];
			}
			const railProviders = providers.map((provider) => coverage[provider]);
			if (frame.antigravity) {
				const recorded = antigravityCoverage(bucket, frame.antigravity, today);
				const row = antigravityTokens?.get(bucket.index);
				tokenRow.antigravity = row && row.tokenSteps !== row.steps ? null : tokenValue(recorded, row?.total ?? 0);
				usage.antigravity = recorded;
				if (providers.length === 0) railProviders.push(recorded);
			}
			usage.rail = railProviders.length === 0 ? bucket.start > today ? "future" : "unavailable" : railCoverage(railProviders);
			if (usage.rail === "unavailable" && railProviders.length > 0) anyUnavailable = true;
			return {
				start: bucket.start,
				end: bucket.end,
				label: bucket.label,
				short: bucket.short,
				partOfRange: bucket.partOfRange,
				prs: prValue(delivery, merges[bucket.index] ?? 0),
				delivery,
				tokens: tokenRow,
				usage
			};
		}),
		antigravity: antigravityActivityOf(db, scope, today),
		unavailableText: anyUnavailable ? unavailableText(providers.length === 0 ? [frame.antigravity?.coveredFrom] : providers.map((provider) => frame.sources[provider].found ? frame.sources[provider].oldestDate : null)) : null
	};
}
var NO_LINKS = {
	linkClass: "unlinked",
	linked: 0,
	suggested: 0,
	providers: []
};
function summariseLinks(pairs) {
	const counts = /* @__PURE__ */ new Map();
	for (const pair of pairs) {
		const cls = effectiveLinkClass(pair.computed, pair.decision);
		if (cls === null) continue;
		const entry = counts.get(pair.prNodeId) ?? {
			evidence: 0,
			owner: 0,
			suggested: 0,
			providers: /* @__PURE__ */ new Set()
		};
		entry[cls] += 1;
		entry.providers.add(pair.provider);
		counts.set(pair.prNodeId, entry);
	}
	return new Map([...counts].map(([id, entry]) => [id, {
		linkClass: entry.evidence > 0 ? "evidence" : entry.owner > 0 ? "owner" : entry.suggested > 0 ? "suggested" : "unlinked",
		linked: entry.evidence + entry.owner,
		suggested: entry.suggested,
		providers: ["codex", "claude"].filter((p) => entry.providers.has(p))
	}]));
}
function toPullRequest$1(row, login, links) {
	return {
		id: row.nodeId,
		repo: row.repoId,
		number: row.number,
		title: row.title,
		url: row.url,
		mergedAt: iso$2(row.mergedAt),
		author: row.authorLogin,
		mergedBy: row.mergedByLogin,
		authoredByMe: login !== null && row.authorLogin !== null && row.authorLogin.toLowerCase() === login.toLowerCase(),
		linkClass: links.linkClass,
		linkedSessionCount: links.linked,
		suggestedCount: links.suggested,
		providers: links.providers
	};
}
__name(toPullRequest$1, "toPullRequest");
var isLinked = (links) => links?.linkClass === "evidence" || links?.linkClass === "owner";
function previousLabel(start, end, today) {
	const days = diffDays(start, end) + 1;
	if (days === 1) return start === today ? "Yesterday" : "Previous day";
	if (days === 7 && isoWeekday(start) === 1) return "Last week";
	return `Previous ${days} days`;
}
function providerKpi(coverage, tokens, source) {
	const partial = coverage === "partial";
	return {
		coverage,
		value: tokenValue(coverage, tokens),
		note: partial ? "From <date> only" : coverage === "stale" ? "Cached; recent days missing" : null,
		coveredFrom: partial ? source.oldestDate ?? null : null
	};
}
var sumBy = (facts, pick) => facts.filter(pick).reduce((total, fact) => total + fact.sessions, 0);
function buildOverview(db, raw, ctx, claudeStatus = claudePlanStatus(db, ctx.nowMs)) {
	const frame = frameOf(db, raw, ctx);
	const { scope, today, providers } = frame;
	const login = connectedLogin$1(db);
	const usage = usageFilter(frame, scope.start, scope.end);
	const elapsed = {
		start: scope.start,
		end: minDate(scope.end, today)
	};
	const coverage = coverageOf$1(frame, elapsed);
	const delivery = deliveryCoverage({ start: scope.start }, frame.delivery, today);
	const prs = listPullRequests(db, prFilter(frame, login, scope.start, scope.end), { limit: ALL_PRS }).slice(0, ALL_PRS);
	const links = summariseLinks(readPrLinkPairs(db, prs.map((pr) => pr.nodeId)));
	const hasDelivery = delivery !== "none" && delivery !== "future";
	const linkedCount = prs.filter((pr) => isLinked(links.get(pr.nodeId))).length;
	const suggestedOnly = prs.filter((pr) => links.get(pr.nodeId)?.linkClass === "suggested").length;
	const previous = previousRange(scope.start, scope.end);
	const outsideLookback = previous.start < lookbackStart(today);
	const mergedPrs = {
		value: hasDelivery ? prs.length : null,
		delivery
	};
	if (hasDelivery) mergedPrs.previous = {
		label: previousLabel(scope.start, scope.end, today),
		value: outsideLookback ? null : countPullRequests(db, prFilter(frame, login, previous.start, previous.end)),
		outsideLookback
	};
	const facts = readRangeFacts(db, usage);
	const tokens = (provider) => facts.filter((fact) => fact.provider === provider).reduce((sum, fact) => sum + (fact.tokens ?? 0), 0);
	const localTokens = {};
	for (const provider of providers) localTokens[provider] = providerKpi(coverage[provider], tokens(provider), frame.sources[provider]);
	const antigravityRecorded = frame.antigravity ? antigravityCoverage(elapsed, frame.antigravity, today) : void 0;
	if (frame.antigravity && antigravityRecorded) {
		const mine = facts.filter((fact) => fact.provider === "antigravity");
		const antigravityKpi = mine.some((fact) => fact.tokens === null) ? {
			coverage: antigravityRecorded,
			value: null,
			note: null,
			coveredFrom: null
		} : providerKpi(antigravityRecorded, mine.reduce((sum, fact) => sum + (fact.tokens ?? 0), 0), {
			found: frame.antigravity.coveredFrom !== null,
			oldestDate: frame.antigravity.coveredFrom
		});
		localTokens.antigravity = antigravityRecorded === "stale" && antigravityKpi.value != null ? {
			...antigravityKpi,
			note: "From the last verified read"
		} : antigravityKpi;
	}
	const hasStandardLocal = providers.some((p) => coverage[p] !== "none" && coverage[p] !== "unavailable" && coverage[p] !== "future");
	const hasAntigravityLocal = antigravityRecorded === "partial" || antigravityRecorded === "stale";
	const hasLocal = hasStandardLocal || hasAntigravityLocal;
	const antigravityOnly = hasAntigravityLocal && !hasStandardLocal;
	const sessionCountNote = antigravityOnly ? antigravityRecorded === "stale" ? "From the last verified read" : "From retained Antigravity CLI records" : void 0;
	const sessionFacts = antigravityOnly ? facts.filter((fact) => fact.provider === "antigravity") : facts;
	const crewUsage = antigravityOnly ? {
		...usage,
		providers: [],
		includeAntigravity: true
	} : usage;
	const roots = sumBy(sessionFacts, (f) => f.relationship === "root");
	const paseo = sumBy(sessionFacts, (f) => f.relationship === "paseo");
	const native = sumBy(sessionFacts, (f) => f.relationship === "native");
	const unknownRelationship = sumBy(sessionFacts, (f) => f.relationship === "unknown");
	const crewFor = (relationship) => {
		const crew = readCrewProviders(db, crewUsage, relationship, CREW_LIMIT);
		const present = /* @__PURE__ */ new Set();
		for (const fact of sessionFacts) if ((relationship === "root" ? fact.relationship === "root" : fact.relationship === "paseo" || fact.relationship === "native") && fact.sessions > 0) present.add(fact.provider);
		const seen = new Set(crew);
		for (const provider of present) {
			if (seen.has(provider)) continue;
			const counts = /* @__PURE__ */ new Map();
			for (const item of crew) counts.set(item, (counts.get(item) ?? 0) + 1);
			let replaceAt = -1;
			for (let i = crew.length - 1; i >= 0; i -= 1) if ((counts.get(crew[i]) ?? 0) > 1) {
				replaceAt = i;
				break;
			}
			if (replaceAt === -1) break;
			crew[replaceAt] = provider;
			seen.add(provider);
		}
		return crew;
	};
	const kpis = {
		mergedPrs,
		linkedPrs: hasDelivery ? {
			value: linkedCount,
			of: prs.length,
			suggestedOnly
		} : {
			value: null,
			of: null
		},
		localTokens,
		rootSessions: hasLocal ? {
			value: roots,
			unknownRelationship,
			crew: crewFor("root"),
			...sessionCountNote && { note: sessionCountNote }
		} : {
			value: null,
			...unknownRelationship > 0 && { unknownRelationship }
		},
		childAgents: hasLocal ? {
			value: paseo + native,
			paseo,
			native,
			crew: crewFor("child"),
			...sessionCountNote && { note: sessionCountNote }
		} : { value: null }
	};
	const sources = buildSources(db, {
		timezone: ctx.timezone,
		now: () => ctx.nowMs
	}).sources ?? [];
	const chatgptStatusNow = chatgptStatus(db, { timezone: ctx.timezone });
	const chatgptReport = chatgptStatusNow.status === "notconnected" ? null : buildChatgptWeeklyReport(db, ctx.nowMs);
	const claudeReport = claudeStatus.planLimits?.report ?? null;
	const active = frame.repos.filter((repo) => repo.trackingState === "active");
	const lastAttempts = sources.flatMap((source) => source.lastAttemptAt ? [source.lastAttemptAt] : []);
	const antigravity = antigravityActivityOf(db, scope, today);
	return {
		scope,
		kpis,
		antigravity,
		linkHealth: readLinkHealth(db),
		coverage: {
			sources,
			github: {
				tracked: active.length,
				inaccessible: active.filter((repo) => repo.accessState === "inaccessible").length
			},
			accounts: [chatgptStatusNow, claudeStatus],
			lastRefreshAt: lastAttempts.length > 0 ? lastAttempts.sort().at(-1) : null,
			refreshFailed: sources.some((source) => source.lastAttemptResult === "failed")
		},
		accounts: [chatgptReport, claudeReport].filter((report) => report !== null),
		repoRows: repoRows(db, frame, {
			usage,
			coverage,
			antigravity: antigravityRecorded,
			prs,
			links
		}),
		recentPrs: prs.slice(0, RECENT_PRS).map((pr) => toPullRequest$1(pr, login, links.get(pr.nodeId) ?? NO_LINKS)),
		periodMergedCount: prs.length,
		trueZero: !antigravity && isTrueZero({
			range: {
				start: scope.start,
				end: scope.end
			},
			today,
			providers,
			sources: frame.sources,
			delivery,
			events: facts.reduce((sum, fact) => sum + fact.events, 0),
			merges: prs.length
		})
	};
}
function repoRows(db, frame, data) {
	const { scope, providers } = frame;
	const totals = /* @__PURE__ */ new Map();
	for (const row of readGroupTotals(db, data.usage)) {
		const entry = totals.get(row.group) ?? {
			roots: 0,
			tokens: {},
			unmeasured: false
		};
		entry.roots += row.roots;
		if (row.tokens !== null) entry.tokens[row.provider] = (entry.tokens[row.provider] ?? 0) + row.tokens;
		else if (row.provider === "antigravity") entry.unmeasured = true;
		totals.set(row.group, entry);
	}
	const merged = /* @__PURE__ */ new Map();
	for (const pr of data.prs) {
		const entry = merged.get(pr.repoId) ?? {
			merged: 0,
			linked: 0
		};
		entry.merged += 1;
		if (isLinked(data.links.get(pr.nodeId))) entry.linked += 1;
		merged.set(pr.repoId, entry);
	}
	const tokenCells = (key) => {
		const cells = {};
		for (const provider of providers) cells[provider] = tokenValue(data.coverage[provider], totals.get(key)?.tokens[provider] ?? 0);
		if (data.antigravity !== void 0) cells.antigravity = totals.get(key)?.unmeasured ? null : tokenValue(data.antigravity, totals.get(key)?.tokens["antigravity"] ?? 0);
		return cells;
	};
	const rows = frame.repos.filter((repo) => repo.trackingState === "active").filter((repo) => scope.repos.length === 0 || scope.repos.includes(repo.id)).map((repo) => {
		const reachable = repo.accessState !== "inaccessible";
		return {
			group: "tracked",
			repo: repo.id,
			accessState: repo.accessState,
			mergedPrs: reachable ? merged.get(repo.id)?.merged ?? 0 : null,
			linkedPrs: reachable ? merged.get(repo.id)?.linked ?? 0 : null,
			tokens: tokenCells(repo.id),
			rootSessions: totals.get(repo.id)?.roots ?? 0
		};
	});
	if (scope.repos.length === 0) for (const [group, key] of [["untracked", UNTRACKED_GROUP], ["unknown", UNKNOWN_GROUP]]) {
		if (!totals.has(key)) continue;
		rows.push({
			group,
			repo: null,
			mergedPrs: null,
			linkedPrs: null,
			tokens: tokenCells(key),
			rootSessions: totals.get(key)?.roots ?? 0
		});
	}
	return rows;
}
function relationshipLabel(row) {
	if (row.kind === "root") return "Root session";
	if (row.kind === "unknown") return "Unknown relationship";
	return row.parentBasis === "paseo" || row.nativeKind === "paseo" ? "Paseo child agent" : "Native subagent";
}
function toSession(row, repos, linkRows) {
	const repo = row.repoId === null ? void 0 : repos.get(row.repoId);
	const linkedPrs = linkedPrsOf(linkRows);
	const label = relationshipLabel(row);
	const named = row.recordedName !== null && row.recordedName.trim() !== "";
	return {
		id: row.id,
		provider: row.provider,
		kind: row.kind,
		relationshipLabel: label,
		nameLead: named ? row.recordedName : label,
		named,
		nameSource: named && (row.nameSource === "paseo" || row.nameSource === "provider_title") ? row.nameSource : null,
		paseo: row.paseoAgentId === null ? null : {
			agentId: row.paseoAgentId,
			workspace: row.workspaceLabel
		},
		providerSessionRef: shortSessionRef(row.provider, row.providerSessionId),
		repo: row.repoId,
		repoGroup: row.repoId === null ? "unknown" : repo?.trackingState === "active" ? "tracked" : "untracked",
		...row.lastModel === null ? {} : { model: row.lastModel },
		tokens: row.tokens,
		startedAt: iso$2(row.startedAt),
		startedBasis: row.startedBasis,
		firstEventAt: iso$2(row.firstEventAt ?? row.startedAt),
		lastEventAt: iso$2(row.lastEventAt ?? row.firstEventAt ?? row.startedAt),
		parentId: row.parentId,
		linkStatus: decideLinkStatus(row.repoId, repo, linkedPrs),
		linkedPrs
	};
}
function buildRecords(db, raw, params, ctx) {
	const frame = frameOf(db, raw, ctx);
	const { scope, today, providers } = frame;
	const login = connectedLogin$1(db);
	const filter = prFilter(frame, login, scope.start, scope.end);
	const prRows = listPullRequests(db, filter, { limit: params.limit }).slice(0, params.limit);
	const links = summariseLinks(readPrLinkPairs(db, prRows.map((pr) => pr.nodeId)));
	const { rows, total } = readRecordSessions(db, usageFilter(frame, scope.start, scope.end), params.limit);
	const linkRows = /* @__PURE__ */ new Map();
	for (const link of readLinkRows(db, rows.map((row) => row.id))) {
		const list = linkRows.get(link.sessionId) ?? [];
		list.push(link);
		linkRows.set(link.sessionId, list);
	}
	const repos = new Map(frame.repos.map((repo) => [repo.id, repo]));
	const covered = coverageOf$1(frame, {
		start: scope.start,
		end: minDate(scope.end, today)
	});
	const coverage = { delivery: deliveryCoverage({ start: scope.start }, frame.delivery, today) };
	for (const provider of providers) coverage[provider] = covered[provider];
	const antigravity = antigravityActivityOf(db, scope, today);
	if (antigravity) coverage.antigravity = antigravity.coverage;
	return {
		scope,
		prs: prRows.map((pr) => toPullRequest$1(pr, login, links.get(pr.nodeId) ?? NO_LINKS)),
		prTotal: countPullRequests(db, filter),
		sessions: rows.map((row) => toSession(row, repos, linkRows.get(row.id) ?? [])),
		sessionTotal: total,
		coverage
	};
}
function buildModels(db, raw, ctx) {
	const frame = frameOf(db, raw, ctx);
	const { scope, today, providers } = frame;
	const covered = coverageOf$1(frame, {
		start: scope.start,
		end: minDate(scope.end, today)
	});
	const totals = readModelTotals(db, usageFilter(frame, scope.start, scope.end));
	const out = { antigravity: antigravityModelsOf(db, scope, today) };
	for (const provider of providers) {
		const coverage = covered[provider];
		const mine = tokenValue(coverage, 0) !== null ? totals.filter((row) => row.provider === provider) : [];
		const sum = mine.reduce((total, row) => total + row.tokens, 0);
		out[provider] = {
			coverage,
			rows: mine.map((row) => ({
				model: row.model,
				tokens: row.tokens,
				sessions: row.sessions,
				sharePercent: sum > 0 ? Math.round(row.tokens / sum * 100) : 0
			})).sort((a, b) => b.tokens - a.tokens || a.model.localeCompare(b.model))
		};
	}
	return out;
}
function antigravityModelsOf(db, scope, today) {
	const activity = antigravityActivityOf(db, scope, today);
	if (!activity || !hasFigures(activity.coverage)) return activity;
	const bounds = rangeBounds(scope.start, scope.end, scope.timezone);
	const totals = readAntigravityModelTotals(db, {
		fromMs: bounds.start,
		toMs: bounds.end,
		repos: scope.repos
	});
	if (totals.some((row) => row.tokenSteps !== row.steps)) return activity;
	const sum = totals.reduce((total, row) => total + row.total, 0);
	return {
		...activity,
		rows: totals.map((row) => ({
			model: row.model ?? "unknown",
			tokens: row.total,
			sessions: row.sessions,
			sharePercent: sum > 0 ? Math.round(row.total / sum * 100) : 0
		})).sort((a, b) => b.tokens - a.tokens || a.model.localeCompare(b.model))
	};
}
// src/server/services/links.js
var iso$1 = /* @__PURE__ */ __name((ms) => new Date(ms).toISOString(), "iso");
function recomputeLinks(db, now, runId) {
	const { prs, sessions, refs } = readLinkInputs(db);
	const index = indexRefs(refs);
	const indexedSessions = indexSessions(sessions);
	const rows = [];
	for (const pr of prs) for (const link of classify(pr, indexedSessions, index)) rows.push({
		prNodeId: pr.nodeId,
		sessionId: link.sessionId,
		class: link.class,
		basis: link.basis
	});
	replaceComputedLinks(db, rows, now, runId);
	const evidence = rows.filter((row) => row.class === "evidence").length;
	return {
		prs: prs.length,
		sessions: sessions.length,
		evidence,
		suggested: rows.length - evidence
	};
}
var BASIS_TEXT = {
	pr_reference: "PR reference recorded in session",
	commit_match: "Session commit matches merged commit",
	same_branch: "Same repo and branch · active within 48 h before merge",
	same_repo_window: "Same repo · active within 48 h before merge"
};
function claimOf(row) {
	if (row.computed !== null) return row.computed;
	const prior = row.decision;
	if (prior !== null && (prior.priorClass === "evidence" || prior.priorClass === "suggested") && prior.priorBasis !== null && Object.hasOwn(BASIS_TEXT, prior.priorBasis)) return {
		class: prior.priorClass,
		basis: prior.priorBasis
	};
	return null;
}
var ACTIONS = {
	evidence: ["reject"],
	owner: ["remove"],
	suggested: ["dismiss", "confirm"],
	rejected: ["restore"]
};
function toItem(row, session, options = {}) {
	const cls = effectiveClass(row.computed, row.decision?.decision ?? null);
	if (cls === "none") return null;
	if (cls === "hidden" && !options.showHidden) return null;
	const claim = claimOf(row);
	const claimText = claim === null ? null : BASIS_TEXT[claim.basis];
	const sourceClass = claim?.class ?? null;
	switch (cls) {
		case "evidence":
		case "suggested": return {
			session,
			effectiveClass: cls,
			sourceClass,
			basis: claim?.basis ?? "owner",
			basisText: claimText ?? "Recorded in session",
			actions: [...ACTIONS[cls]]
		};
		case "owner": return {
			session,
			effectiveClass: "owner",
			sourceClass,
			basis: "owner",
			basisText: claim === null ? "Confirmed by you" : `Confirmed by you (was ${claim.class}: ${claimText})`,
			actions: [...ACTIONS.owner]
		};
		case "rejected": return {
			session,
			effectiveClass: "rejected",
			sourceClass,
			basis: claim?.basis ?? "owner",
			basisText: claimText === null ? "You marked it incorrect, so it isn’t counted as linked." : `Source claim kept: ${claimText}. You marked it incorrect, so it isn’t counted as linked.`,
			actions: [...ACTIONS.rejected]
		};
		case "hidden": return {
			session,
			effectiveClass: claim?.class ?? "suggested",
			sourceClass,
			basis: claim?.basis ?? "owner",
			basisText: claimText === null ? "Dismissed by you." : `Dismissed by you. Source claim kept: ${claimText}.`,
			actions: []
		};
	}
}
function sessionLookups(db, sessionIds) {
	const links = /* @__PURE__ */ new Map();
	for (const link of readLinkRows(db, sessionIds)) {
		const list = links.get(link.sessionId) ?? [];
		list.push(link);
		links.set(link.sessionId, list);
	}
	return {
		repos: new Map(readRepoStates(db).map((repo) => [repo.id, repo])),
		links
	};
}
var NO_ROWS = [];
var notFound = (what) => new ApiError("not_found", `There is no ${what} with that id.`);
function findPr(db, prId) {
	const known = readPair(db, prId, 0).pr;
	const row = known === null ? void 0 : listPullRequests(db, {
		fromMs: known.mergedAt,
		toMs: known.mergedAt + 1,
		repos: [known.repoId],
		author: { mode: "all" }
	}, { limit: 200 }).find((candidate) => candidate.nodeId === prId);
	if (!row) throw notFound("pull request");
	return row;
}
function itemOrder(a, b) {
	const rank = (item) => item.effectiveClass === "rejected" ? 3 : LINK_ORDER[item.effectiveClass];
	return rank(a) - rank(b) || Date.parse(b.session.lastEventAt) - Date.parse(a.session.lastEventAt) || b.session.id - a.session.id;
}
function buildPrDetail(db, prId) {
	const pr = findPr(db, prId);
	const rows = readEvidenceRows(db, prId);
	const candidateRows = readCandidateRows(db, prId, {
		fromMs: pr.mergedAt - CANDIDATE_WINDOW_MS,
		toMs: pr.mergedAt
	}, 30);
	const lookups = sessionLookups(db, [...rows.map((row) => row.session.id), ...candidateRows.map((row) => row.id)]);
	const sessionOf = (row) => toSession(row, lookups.repos, lookups.links.get(row.id) ?? NO_ROWS);
	const evidence = rows.flatMap((row) => {
		const item = toItem(row, sessionOf(row.session));
		return item === null ? [] : [item];
	}).sort(itemOrder);
	const summary = summarisePr(evidence.map((item) => item.effectiveClass));
	const linkedProviders = new Set(evidence.filter((item) => item.effectiveClass !== "rejected").map((item) => item.session.provider));
	const login = getMeta(db, "github_login") || null;
	return {
		pr: {
			id: pr.nodeId,
			repo: pr.repoId,
			number: pr.number,
			title: pr.title,
			url: pr.url,
			mergedAt: iso$1(pr.mergedAt),
			author: pr.authorLogin,
			mergedBy: pr.mergedByLogin,
			authoredByMe: login !== null && pr.authorLogin !== null && pr.authorLogin.toLowerCase() === login.toLowerCase(),
			linkClass: summary.linkClass,
			linkedSessionCount: summary.linked,
			suggestedCount: summary.suggested,
			providers: ["codex", "claude"].filter((provider) => linkedProviders.has(provider))
		},
		evidence,
		candidates: candidateRows.map(sessionOf)
	};
}
var KEEP = { kind: "keep" };
var refuse = (message) => new ApiError("invalid_input", message, { details: { fields: { decision: message } } });
function knownPair(state) {
	if (state.pr === null) throw notFound("pull request");
	if (state.session === null) throw notFound("session");
}
function decisionRule(decision) {
	return (state) => {
		knownPair(state);
		const current = effectiveClass(state.computed, state.decision?.decision ?? null);
		const set = {
			kind: "set",
			decision,
			priorClass: state.computed?.class ?? null,
			priorBasis: state.computed?.basis ?? null
		};
		if (decision === "confirmed") {
			if (current === "suggested") return set;
			if (current === "owner") return KEEP;
			if (current === "evidence") {
				if (state.decision?.decision === "confirmed") return KEEP;
				throw refuse("This link is already evidence, so there is nothing to confirm.");
			}
			if (current === "rejected") throw refuse("Restore this link before changing it.");
			if (state.computed !== null || isCandidate(state.pr, state.session)) return set;
			throw refuse("That session can’t be linked: it must be in the same repo and active in the 3 days before the merge.");
		}
		if (decision === "dismissed") {
			if (current === "suggested") return set;
			if (current === "hidden") return KEEP;
			throw refuse("Only a suggested link can be dismissed.");
		}
		if (current === "evidence") return set;
		if (current === "rejected") return KEEP;
		throw refuse("Only an evidence link can be marked incorrect.");
	};
}
function takeBack(state) {
	if (state.pr === null) throw notFound("pull request");
	if (state.session === null && state.decision === null) throw notFound("session");
	return state.decision === null ? KEEP : { kind: "clear" };
}
function setLinkDecision(db, prId, sessionId, decision, ctx) {
	changeDecision(db, prId, sessionId, ctx.nowMs, decisionRule(decision));
	const row = readEvidenceRows(db, prId).find((candidate) => candidate.session.id === sessionId);
	const lookups = sessionLookups(db, [sessionId]);
	const item = row === void 0 ? null : toItem(row, toSession(row.session, lookups.repos, lookups.links.get(sessionId) ?? NO_ROWS), { showHidden: true });
	if (item === null) throw new Error("A decision was written but its pair could not be read back.");
	return item;
}
function removeLinkDecision(db, prId, sessionId, ctx) {
	changeDecision(db, prId, sessionId, ctx.nowMs, takeBack);
}
// src/server/http/routes/links.js
var DECISION_MESSAGE = "Use confirmed, rejected or dismissed.";
async function readDecision(request) {
	let body;
	try {
		body = JSON.parse(await request.text());
	} catch {
		throw new ApiError("invalid_input", "The request body isn’t valid JSON.");
	}
	const parsed = LinkDecisionRequest.safeParse(body);
	if (!parsed.success) throw new ApiError("invalid_input", DECISION_MESSAGE, { details: { fields: { decision: DECISION_MESSAGE } } });
	return parsed.data.decision;
}
function sessionIdOf(raw) {
	const id = /^\d{1,15}$/.test(raw ?? "") ? Number(raw) : NaN;
	if (!Number.isSafeInteger(id)) throw new ApiError("invalid_input", "The session id must be a whole number.", { details: { fields: { sessionId: "Use the id of a session." } } });
	return id;
}
function linksRoutes(deps) {
	const app = new Hono();
	app.get("/api/prs/:prId", (c) => c.json(buildPrDetail(deps.db, c.req.param("prId"))));
	app.put("/api/prs/:prId/links/:sessionId", async (c) => {
		const decision = await readDecision(c.req.raw);
		const item = setLinkDecision(deps.db, c.req.param("prId"), sessionIdOf(c.req.param("sessionId")), decision, { nowMs: deps.now() });
		return c.json(item);
	});
	app.delete("/api/prs/:prId/links/:sessionId", (c) => {
		removeLinkDecision(deps.db, c.req.param("prId"), sessionIdOf(c.req.param("sessionId")), { nowMs: deps.now() });
		return c.body(null, 204);
	});
	return app;
}
// src/server/http/routes/models.js
function modelsRoutes(deps) {
	const app = new Hono();
	app.get("/api/models", (c) => c.json(buildModels(deps.db, c.req.query(), {
		nowMs: deps.now(),
		timezone: deps.timezone
	})));
	return app;
}
// src/server/http/routes/overview.js
function overviewRoutes(deps) {
	const app = new Hono();
	app.get("/api/overview", (c) => {
		const answer = buildOverview(deps.db, c.req.query(), {
			nowMs: deps.now(),
			timezone: deps.timezone
		}, deps.claude?.planStatus());
		return c.json(deps.paseoManaged ? {
			...answer,
			accounts: []
		} : answer);
	});
	return app;
}
// src/server/http/routes/paseo-quota.js
function paseoQuotaRoutes(quota) {
	const app = new Hono();
	const service = () => {
		if (!quota) throw new ApiError("not_found", "Paseo quota reports are unavailable in this session.");
		return quota;
	};
	app.get("/api/paseo-quota", async (c) => c.json(await service().read()));
	app.post("/api/paseo-quota/:provider/check", async (c) => {
		const provider = Provider.safeParse(c.req.param("provider"));
		if (!provider.success) throw new ApiError("not_found", "That provider has no weekly quota here.");
		return c.json(await service().check(provider.data));
	});
	return app;
}
var EVERY_ROW = 1e6;
var LINK_CLASSES = [
	"all",
	"evidence",
	"owner",
	"suggested",
	"unlinked"
];
var iso = (ms) => new Date(ms).toISOString();
var invalid = (field, reason) => new ApiError("invalid_input", "Some filters are not valid.", { details: { fields: { [field]: reason } } });
var connectedLogin = (db) => getMeta(db, "github_login") || null;
var encodeCursor = (row) => Buffer.from(JSON.stringify([row.mergedAt, row.nodeId])).toString("base64url");
function decodeCursor(raw) {
	try {
		const value = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
		if (Array.isArray(value) && value.length === 2 && typeof value[0] === "number" && Number.isSafeInteger(value[0]) && typeof value[1] === "string" && value[1] !== "") return {
			mergedAt: value[0],
			nodeId: value[1]
		};
	} catch {}
	throw invalid("cursor", "That page link is no longer valid. Reload the list.");
}
function parseLimit$2(raw) {
	if (raw === void 0) return 50;
	const limit = /^\d{1,6}$/.test(raw) ? Number(raw) : NaN;
	if (!(limit >= 1 && limit <= 200)) throw invalid("limit", `Use a whole number from 1 to 200.`);
	return limit;
}
__name(parseLimit$2, "parseLimit");
function toPullRequest(row, login, links) {
	return {
		id: row.nodeId,
		repo: row.repoId,
		number: row.number,
		title: row.title,
		url: row.url,
		mergedAt: iso(row.mergedAt),
		author: row.authorLogin,
		mergedBy: row.mergedByLogin,
		authoredByMe: login !== null && row.authorLogin !== null && row.authorLogin.toLowerCase() === login.toLowerCase(),
		linkClass: links.linkClass,
		linkedSessionCount: links.linked,
		suggestedCount: links.suggested,
		providers: links.providers
	};
}
function buildPrs(db, query, ctx) {
	const scope = resolveUsageScope(db, query, ctx);
	const linkClass = query.linkClass ?? "all";
	if (!LINK_CLASSES.includes(linkClass)) throw invalid("linkClass", "Use all, evidence, owner, suggested or unlinked.");
	const search = query.q?.trim() ?? "";
	if (search.length > 200) throw invalid("q", `Search for up to 200 characters.`);
	const limit = parseLimit$2(query.limit);
	const after = query.cursor === void 0 ? void 0 : decodeCursor(query.cursor);
	const login = connectedLogin(db);
	const bounds = rangeBounds(scope.start, scope.end, scope.timezone);
	const base = {
		fromMs: bounds.start,
		toMs: bounds.end,
		repos: scope.repos,
		author: scope.author === "mine" ? {
			mode: "mine",
			login
		} : { mode: "all" }
	};
	const all = countPullRequests(db, base);
	const inRange = listPullRequests(db, base, { limit: EVERY_ROW }).slice(0, EVERY_ROW);
	const links = summariseLinks(readPrLinkPairs(db, inRange.map((row) => row.nodeId)));
	const linksOf = (row) => links.get(row.nodeId) ?? NO_LINKS;
	const counts = {
		all,
		evidence: 0,
		owner: 0,
		suggested: 0,
		unlinked: 0
	};
	for (const row of inRange) counts[linksOf(row).linkClass] += 1;
	const inaccessible = listInaccessibleActiveRepos(db).filter((id) => scope.repos.length === 0 || scope.repos.includes(id));
	const rows = linkClass === "all" ? listPullRequests(db, {
		...base,
		search
	}, {
		limit,
		...after ? { after } : {}
	}) : listPullRequests(db, {
		...base,
		search
	}, {
		limit: EVERY_ROW,
		...after ? { after } : {}
	}).filter((row) => linksOf(row).linkClass === linkClass).slice(0, limit + 1);
	const page = rows.slice(0, limit);
	const last = page.at(-1);
	return {
		scope,
		counts,
		linkHealth: readLinkHealth(db),
		items: page.map((row) => toPullRequest(row, login, linksOf(row))),
		nextCursor: rows.length > limit && last ? encodeCursor(last) : null,
		inaccessibleRepos: inaccessible
	};
}
function buildYear(db, query, ctx) {
	const scope = resolveUsageScope(db, query, ctx);
	const today = todayIn(ctx.nowMs, ctx.timezone);
	const start = lookbackStart(today);
	const login = connectedLogin(db);
	const times = listMergeTimes(db, {
		fromMs: utcBounds(start, ctx.timezone).start,
		toMs: utcBounds(today, ctx.timezone).end,
		repos: scope.repos,
		author: scope.author === "mine" ? {
			mode: "mine",
			login
		} : { mode: "all" }
	});
	const counts = {};
	for (const mergedAt of times) {
		const day = dateInZone(mergedAt, ctx.timezone);
		counts[day] = (counts[day] ?? 0) + 1;
	}
	const days = Object.keys(counts);
	let busiest = null;
	for (const day of days) {
		const count = counts[day] ?? 0;
		const best = busiest === null ? -1 : counts[busiest] ?? 0;
		if (count > best || count === best && busiest !== null && day > busiest) busiest = day;
	}
	const inScope = listActiveRepos(db).filter((repo) => repo.accessState !== "inaccessible" && (scope.repos.length === 0 || scope.repos.includes(repo.id)));
	const delivery = inScope.length === 0 ? "none" : inScope.some((repo) => !repo.backfillComplete) ? "syncing" : "ok";
	return {
		start,
		today,
		counts,
		total: times.length,
		daysWithMerge: days.length,
		busiestDay: busiest === null ? null : {
			date: busiest,
			count: counts[busiest] ?? 0
		},
		delivery
	};
}
// src/server/http/routes/prs.js
function prsRoutes(deps) {
	const app = new Hono();
	app.get("/api/prs", (c) => c.json(buildPrs(deps.db, c.req.query(), {
		nowMs: deps.now(),
		timezone: deps.timezone
	})));
	return app;
}
// src/server/http/routes/records.js
function parseLimit$1(raw) {
	if (raw === void 0) return 30;
	const limit = /^\d{1,6}$/.test(raw) ? Number(raw) : NaN;
	if (!(limit >= 1 && limit <= 100)) throw new ApiError("invalid_input", "The page size is not valid.", { details: { fields: { limit: `Use a whole number from 1 to 100.` } } });
	return limit;
}
__name(parseLimit$1, "parseLimit");
function recordsRoutes(deps) {
	const app = new Hono();
	app.get("/api/records", (c) => {
		const query = c.req.query();
		const limit = parseLimit$1(query["limit"]);
		return c.json(buildRecords(deps.db, query, { limit }, {
			nowMs: deps.now(),
			timezone: deps.timezone
		}));
	});
	return app;
}
// src/server/http/routes/refresh.js
async function readBody(request) {
	const body = await request.text();
	if (body.trim() === "") return {};
	try {
		return JSON.parse(body);
	} catch {
		throw new ApiError("invalid_input", "The request body isn’t valid JSON.");
	}
}
function refreshRoutes(deps) {
	const app = new Hono();
	app.post("/api/refresh", async (c) => {
		if (deps.needsSetup?.()) throw new ApiError("invalid_input", "Finish setup before refreshing the app.");
		const { sources } = RefreshRequest.parse(await readBody(c.req.raw));
		if (sources?.length === 0) throw new ApiError("invalid_input", "Some values are not valid.", { details: { fields: { sources: "Pick at least one source, or leave it out to refresh all." } } });
		const started = deps.runner.start({
			trigger: "manual",
			...sources ? { sources: [...new Set(sources)] } : {}
		});
		if (!started.started) throw new ApiError("refresh_running", "A refresh is already running.", { details: { runId: started.runId } });
		return c.json(toRefreshRun(started.run), 202);
	});
	app.get("/api/refresh/:runId", (c) => {
		const raw = c.req.param("runId");
		if (!/^[1-9][0-9]*$/.test(raw)) throw new ApiError("invalid_input", "Some values are not valid.", { details: { fields: { runId: "Use the number a refresh was started with." } } });
		const run = getRefreshRun(deps.db, Number(raw));
		if (!run) throw new ApiError("not_found", "There is no refresh with that number.");
		return c.json(run);
	});
	return app;
}
// src/shared/contracts/repos.js
var Repo = z.object({
	id: z.string(),
	displayName: z.string(),
	githubNodeId: z.string().nullable().optional(),
	trackingState: z.enum(["active", "stopped"]),
	accessState: z.enum([
		"ok",
		"inaccessible",
		"unknown"
	]),
	accessError: z.string().nullable().optional(),
	mergedPrsLast12Months: Int.optional(),
	backfillComplete: z.boolean().optional(),
	lastSyncSuccessAt: Instant.nullable().optional(),
	stoppedAt: Instant.nullable().optional()
});
z.object({
	active: z.array(Repo).optional(),
	stopped: z.array(Repo).optional()
});
var GithubRepoAccount = z.object({
	login: z.string().min(1).max(100),
	via: z.enum(["gh", "app"])
});
var DiscoveredRepo = z.object({
	displayName: z.string(),
	nodeId: z.string().min(1).max(256),
	pushedAt: Instant.nullable(),
	visibility: z.enum([
		"public",
		"private",
		"internal"
	]),
	trackingState: z.enum([
		"untracked",
		"active",
		"stopped"
	]),
	trackedRepoId: z.string().nullable()
});
z.object({
	repositories: z.array(DiscoveredRepo),
	nextPage: Int.positive().nullable()
});
var AddRepoRequest = z.object({
	input: z.string().max(300),
	githubAccount: GithubRepoAccount.optional(),
	repositoryNodeId: DiscoveredRepo.shape.nodeId.optional()
});
Repo.extend({ reactivated: z.boolean().optional() });
// src/server/collectors/github/repoDiscovery.js
var Repositories = z.array(z.object({
	full_name: z.string().refine(isGithubRepoSlug),
	node_id: DiscoveredRepo.shape.nodeId,
	pushed_at: Instant.nullish(),
	private: z.boolean(),
	visibility: DiscoveredRepo.shape.visibility.optional()
}));
async function discoverRepoPage(net, auth, now, page, signal) {
	const opened = await openSession(net, auth, now);
	if (!opened.ok) return {
		kind: "no_credential",
		failure: opened.failure
	};
	const reply = await opened.session.get(`/user/repos?sort=pushed&direction=desc&per_page=30&page=${page}`, signal);
	if (reply.kind === "no_credential" || reply.kind === "rate_limited") return reply;
	if (reply.kind !== "ok") return { kind: "unreachable" };
	const body = Repositories.safeParse(reply.body);
	if (!body.success) return { kind: "unreachable" };
	return {
		kind: "ok",
		repositories: body.data.map((repo) => ({
			displayName: repo.full_name,
			nodeId: repo.node_id,
			pushedAt: repo.pushed_at ?? null,
			visibility: repo.visibility ?? (repo.private ? "private" : "public")
		})),
		nextPage: /<[^<>]+>\s*;\s*rel="next"/i.test(reply.headers.get("link") ?? "") && page < Number.MAX_SAFE_INTEGER ? page + 1 : null
	};
}
// src/server/services/accounts-github.js
var META_LOGIN = "github_login";
var META_CLIENT_ID = "github_app_client_id";
var META_GH_OFF = "github_gh_disconnected";
var META_RECONNECT = "github_reconnect_needed";
var META_GH_LOGIN = "github_gh_login";
var META_APP_LOGIN = "github_app_login";
var GITHUB_APP_GUIDE_URL = "/sources";
var DEVICE_GRANT = "urn:ietf:params:oauth:grant-type:device_code";
var MAX_POLL_FAILURES = 3;
var KEEP_FLOWS = 5;
var FLOW_MESSAGE = {
	expired: "The code expired, start again",
	denied: "Sign-in was cancelled",
	cancelled: "Sign-in was cancelled",
	disabled: "Turn on “Enable Device Flow” in your GitHub App’s settings (github.com/settings/apps), then connect again.",
	wrongClient: "GitHub doesn’t recognise this client ID. Copy the Client ID from your GitHub App’s settings page (not the App ID, and no client secret), then connect again.",
	failed: "GitHub didn’t complete the sign-in. Start again.",
	unreachable: "GitHub couldn’t be reached. Try again in a moment.",
	limited: "GitHub is limiting requests. Try again in a few minutes.",
	keychain: "Couldn’t save the GitHub sign-in to your Keychain. Allow access in the macOS prompt, then connect again."
};
function createGithubAccounts(deps) {
	const { db, net, keyring, now, sleep } = deps;
	const flag = (key) => getMeta(db, key) === "1";
	const clientId = () => getMeta(db, META_CLIENT_ID) || null;
	const ghEnabled = () => !flag(META_GH_OFF);
	const appEnabled = () => !flag(GITHUB_APP_DISCONNECTED);
	let ghSeen = false;
	const readGh = async () => {
		let token;
		try {
			token = await deps.gh();
		} catch {
			token = null;
		}
		ghSeen = Boolean(token);
		return token;
	};
	const base = createGithubAuth({
		net,
		keyring,
		now,
		gh: readGh,
		ghEnabled,
		appEnabled,
		savedClientId: clientId
	});
	let cached = null;
	const note = (key, value) => {
		if ((getMeta(db, key) ?? "") === value) return;
		setMeta(db, key, value);
		cached = null;
	};
	const noted = (result) => {
		if (result.ok) {
			const { login, via } = result.credential;
			note(META_LOGIN, login);
			note(via === "gh" ? META_GH_LOGIN : META_APP_LOGIN, login);
			note(META_RECONNECT, "0");
		} else if (result.reason === "reconnect") {
			note(META_RECONNECT, "1");
			note(META_APP_LOGIN, "");
		}
		return result;
	};
	const auth = {
		credential: async () => noted(await base.credential()),
		refreshAfter401: async (used) => noted(await base.refreshAfter401(used))
	};
	let running = null;
	const flows = /* @__PURE__ */ new Map();
	function appLoginIfDifferent(ghLogin) {
		const appLogin = getMeta(db, META_APP_LOGIN) || null;
		if (!ghLogin || !appLogin || appLogin.toLowerCase() === ghLogin.toLowerCase()) return null;
		const stored = readStoredToken(keyring);
		if (stored.kind === "token") return appLogin;
		if (stored.kind === "none") setMeta(db, META_APP_LOGIN, "");
		return null;
	}
	function describe(ghSignedIn) {
		const login = getMeta(db, META_LOGIN);
		const saved = clientId() !== null;
		const card = {
			id: "github",
			name: "GitHub",
			login,
			appClientIdSaved: saved
		};
		if (running) return {
			...card,
			status: "connecting",
			statusText: "Waiting for sign-in…",
			via: "app"
		};
		if (ghSignedIn && ghEnabled()) {
			const ghLogin = getMeta(db, META_GH_LOGIN) || login;
			const mismatch = appLoginIfDifferent(ghLogin);
			return {
				...card,
				login: ghLogin,
				status: "existing",
				statusText: mismatch ? `Using your GitHub CLI sign-in as ${ghLogin}. Your saved GitHub App sign-in is for ${mismatch}; merged PRs are read as ${ghLogin}.` : "Using your GitHub CLI sign-in",
				via: "gh",
				...mismatch ? { reason: "login_mismatch" } : {}
			};
		}
		const stored = appEnabled() ? readStoredToken(keyring) : { kind: "none" };
		if (stored.kind === "refused") return {
			...card,
			status: "failed",
			statusText: NO_CREDENTIAL_MESSAGE.keychain_refused,
			via: "app",
			reason: "keychain_refused"
		};
		if (stored.kind === "token" && !flag(META_RECONNECT)) return {
			...card,
			status: "connected",
			statusText: "Connected through your Agent Productivity HQ GitHub App",
			via: "app"
		};
		if (stored.kind !== "none" || flag(META_RECONNECT)) return {
			...card,
			status: "reconnect",
			statusText: NO_CREDENTIAL_MESSAGE.reconnect,
			via: "app",
			reason: "reconnect"
		};
		if (ghSignedIn && !ghEnabled() && isResetSetupPending(db)) return {
			...card,
			status: "notconnected",
			statusText: "Not connected",
			via: null,
			reason: "gh_disconnected"
		};
		return saved ? {
			...card,
			status: "notconnected",
			statusText: "Not connected",
			via: null
		} : {
			...card,
			status: "needsapp",
			statusText: "Set up your GitHub App to connect",
			via: null
		};
	}
	const status = async () => {
		const at = now();
		if (cached && at - cached.at >= 0 && at - cached.at < 1e4) return { ...cached.value };
		const ghToken = await readGh();
		if (ghToken && ghEnabled() && !running && !getMeta(db, META_GH_LOGIN)) {
			const result = await whoAmI(net, ghToken, now);
			if (result.kind === "ok" && ghEnabled()) noted({
				ok: true,
				credential: {
					token: ghToken,
					login: result.login,
					via: "gh"
				}
			});
		}
		const value = describe(Boolean(ghToken));
		cached = {
			at,
			value
		};
		return { ...value };
	};
	function finish(flow, state, message) {
		if (flow.state !== "pending") return;
		flow.state = state;
		flow.message = message;
		if (running === flow) running = null;
		cached = null;
	}
	function explain(error) {
		if (error === "device_flow_disabled") return {
			reason: "device_flow_disabled",
			message: FLOW_MESSAGE.disabled
		};
		if (error === "incorrect_client_credentials") return {
			reason: "incorrect_client_credentials",
			message: FLOW_MESSAGE.wrongClient
		};
		return null;
	}
	async function watch(flow, start) {
		let interval = start.intervalSeconds;
		let failures = 0;
		try {
			for (;;) {
				await sleep(interval * 1e3, flow.abort.signal);
				if (flow.state !== "pending") return;
				if (now() >= start.expiresAt) return finish(flow, "expired", FLOW_MESSAGE.expired);
				const answer = await oauthPost(net, "/login/oauth/access_token", {
					client_id: start.clientId,
					device_code: start.deviceCode,
					grant_type: DEVICE_GRANT
				}, flow.abort.signal);
				if (flow.state !== "pending") return;
				if (answer.kind === "unreachable" || answer.status >= 500 || answer.status === 429) {
					failures += 1;
					if (failures >= MAX_POLL_FAILURES) return finish(flow, "failed", FLOW_MESSAGE.unreachable);
					continue;
				}
				const error = oauthErrorOf(answer.body);
				if (!error) {
					const stored = storedFromGrant(answer.body, start.clientId, now());
					if (!stored) {
						failures += 1;
						if (failures >= MAX_POLL_FAILURES) return finish(flow, "failed", FLOW_MESSAGE.failed);
						continue;
					}
					return await complete(flow, stored);
				}
				failures = 0;
				switch (error.error) {
					case "authorization_pending": break;
					case "slow_down":
						interval = Math.max(interval + 5, error.interval ?? 0);
						break;
					case "expired_token": return finish(flow, "expired", FLOW_MESSAGE.expired);
					case "access_denied": return finish(flow, "failed", FLOW_MESSAGE.denied);
					default: return finish(flow, "failed", explain(error.error)?.message ?? FLOW_MESSAGE.failed);
				}
			}
		} catch {
			finish(flow, "failed", FLOW_MESSAGE.failed);
		}
	}
	async function complete(flow, token) {
		const who = await whoAmI(net, token.access_token, now);
		if (flow.state !== "pending") return;
		if (who.kind !== "ok") return finish(flow, "failed", who.kind === "rejected" ? FLOW_MESSAGE.failed : who.kind === "rate_limited" ? FLOW_MESSAGE.limited : FLOW_MESSAGE.unreachable);
		const installId = getMeta(db, "install_id");
		if (installId !== null) token.owner_install_id = installId;
		if (!writeStoredToken(keyring, token)) return finish(flow, "failed", FLOW_MESSAGE.keychain);
		setMeta(db, META_LOGIN, who.login);
		setMeta(db, META_APP_LOGIN, who.login);
		setMeta(db, META_RECONNECT, "0");
		if (!appEnabled()) setMeta(db, GITHUB_APP_DISCONNECTED, "0");
		finish(flow, "connected", null);
	}
	function cancelRunning() {
		if (!running) return;
		const flow = running;
		finish(flow, "cancelled", FLOW_MESSAGE.cancelled);
		flow.abort.abort();
	}
	function remember(flow) {
		flows.set(flow.id, flow);
		for (const id of [...flows.keys()].slice(0, Math.max(0, flows.size - KEEP_FLOWS))) flows.delete(id);
	}
	return {
		auth,
		status,
		close: cancelRunning,
		prepareReset() {
			const installId = getMeta(db, "install_id");
			const linked = appEnabled() && Boolean(getMeta(db, META_APP_LOGIN));
			const keychainError = () => new ApiError("internal", "Couldn’t remove the saved GitHub sign-in from your Keychain. Allow access in the macOS prompt, then try again.");
			const hasMatchingToken = () => {
				if (!linked) return false;
				const stored = readStoredToken(keyring);
				if (stored.kind === "refused") throw keychainError();
				if (stored.kind !== "token") return false;
				return stored.token.owner_install_id === installId;
			};
			const hasToken = hasMatchingToken();
			return () => {
				cancelRunning();
				flows.clear();
				cached = null;
				ghSeen = false;
				if (hasToken && hasMatchingToken() && !deleteStoredToken(keyring)) throw keychainError();
			};
		},
		async connect() {
			cached = null;
			if (!ghEnabled()) setMeta(db, META_GH_OFF, "0");
			const existing = await auth.credential();
			if (existing.ok) return {
				loginId: null,
				mode: "existing"
			};
			if (existing.reason === "unreachable") throw new ApiError("upstream_unavailable", existing.message);
			if (existing.reason === "rate_limited") throw new ApiError("upstream_unavailable", existing.until !== void 0 && deps.timezone ? `GitHub is limiting requests until ${formatWaitUntil(existing.until, now(), deps.timezone)}. Try again then.` : existing.message);
			if (existing.reason === "keychain_refused") throw new ApiError("internal", `${existing.message}. Allow access in the macOS prompt, then connect again.`);
			const id = clientId();
			if (id === null) throw new ApiError("github_app_required", "GitHub isn’t signed in here. Register your GitHub App once (it takes a few minutes), paste its client ID, then connect.", { details: { guideUrl: GITHUB_APP_GUIDE_URL } });
			cancelRunning();
			const answer = await oauthPost(net, "/login/device/code", { client_id: id });
			if (answer.kind === "unreachable" || answer.status >= 500 || answer.status === 429) throw new ApiError("upstream_unavailable", FLOW_MESSAGE.unreachable);
			const error = oauthErrorOf(answer.body);
			if (error) {
				const known = explain(error.error);
				if (known) throw new ApiError("github_app_required", known.message, { details: {
					reason: known.reason,
					guideUrl: GITHUB_APP_GUIDE_URL
				} });
				throw new ApiError("upstream_unavailable", FLOW_MESSAGE.failed);
			}
			const code = parseDeviceCode(answer.body);
			if (!code) throw new ApiError("upstream_unavailable", FLOW_MESSAGE.failed);
			const flow = {
				id: randomUUID(),
				state: "pending",
				message: null,
				abort: new AbortController()
			};
			cancelRunning();
			running = flow;
			cached = null;
			remember(flow);
			const expiresAt = now() + code.expiresIn * 1e3;
			watch(flow, {
				clientId: id,
				deviceCode: code.deviceCode,
				intervalSeconds: code.interval,
				expiresAt
			});
			return {
				loginId: flow.id,
				mode: "device",
				userCode: code.userCode,
				verificationUri: code.verificationUri,
				expiresAt: new Date(expiresAt).toISOString()
			};
		},
		async poll(loginId) {
			const flow = flows.get(loginId);
			if (!flow) throw new ApiError("not_found", "That sign-in is not running here. Start again.");
			if (flow.state === "pending") return { state: "pending" };
			if (flow.state === "connected") return {
				state: "connected",
				account: await status()
			};
			return {
				state: flow.state,
				message: flow.message
			};
		},
		cancel(loginId) {
			const flow = flows.get(loginId);
			if (!flow || flow.state !== "pending") return;
			finish(flow, "cancelled", FLOW_MESSAGE.cancelled);
			flow.abort.abort();
		},
		async disconnect() {
			cancelRunning();
			const token = await readGh();
			if (token && ghEnabled()) setMeta(db, META_GH_OFF, "1");
			else {
				if (!deleteStoredToken(keyring)) throw new ApiError("internal", "Couldn’t remove the saved GitHub sign-in from your Keychain. Allow access in the macOS prompt, then try again.");
				setMeta(db, META_APP_LOGIN, "");
			}
			setMeta(db, META_RECONNECT, "0");
			cached = null;
			return describe(Boolean(token));
		},
		saveClientId(value) {
			const parsed = GithubAppRequest.safeParse({ clientId: value });
			if (!parsed.success) throw new ApiError("invalid_input", "That doesn’t look like a client ID. Copy the Client ID (letters, digits and dots, up to 40 characters) from your GitHub App’s settings page.");
			if (clientId() !== parsed.data.clientId) cancelRunning();
			setMeta(db, META_CLIENT_ID, parsed.data.clientId);
			cached = null;
			return describe(ghSeen);
		}
	};
}
function parseDeviceCode(body) {
	if (typeof body !== "object" || body === null) return null;
	const { device_code, user_code, verification_uri, expires_in, interval } = body;
	if (typeof device_code !== "string" || typeof user_code !== "string" || typeof verification_uri !== "string" || typeof expires_in !== "number") return null;
	return {
		deviceCode: device_code,
		userCode: user_code,
		verificationUri: verification_uri,
		expiresIn: expires_in,
		interval: typeof interval === "number" && interval > 0 ? interval : 5
	};
}
// src/server/services/repos.js
function toRepo(row) {
	return {
		id: row.id,
		displayName: row.displayName,
		githubNodeId: row.githubNodeId,
		trackingState: row.trackingState,
		accessState: row.accessState,
		accessError: row.accessError,
		mergedPrsLast12Months: row.mergedSince,
		backfillComplete: row.backfillComplete,
		lastSyncSuccessAt: row.lastSyncSuccessAt === null ? null : new Date(row.lastSyncSuccessAt).toISOString(),
		stoppedAt: row.stoppedAt === null ? null : new Date(row.stoppedAt).toISOString()
	};
}
var sinceLookback = ({ nowMs, timezone }) => utcBounds(lookbackStart(todayIn(nowMs, timezone)), timezone).start;
function listRepos(db, options) {
	const rows = listRepoRows(db, sinceLookback(options));
	return {
		active: rows.filter((r) => r.trackingState === "active").map(toRepo),
		stopped: rows.filter((r) => r.trackingState === "stopped").map(toRepo)
	};
}
function repoById(db, id, options) {
	const row = listRepoRows(db, sinceLookback(options)).find((candidate) => candidate.id === id);
	if (!row) throw new ApiError("not_found", "That repository isn’t in your list.");
	return toRepo(row);
}
function noCredentialError(failure) {
	switch (failure.reason) {
		case "needs_app": return new ApiError("github_app_required", failure.message, { details: { guideUrl: GITHUB_APP_GUIDE_URL } });
		case "unreachable":
		case "rate_limited": return new ApiError("upstream_unavailable", failure.message);
		case "not_connected":
		case "needs_connect": return new ApiError("github_not_connected", "Connect GitHub first, so the dashboard can check access to this repository.", { details: { reason: failure.reason } });
		case "reconnect":
		case "keychain_refused": return new ApiError("github_not_connected", failure.message, { details: { reason: failure.reason } });
	}
}
function unansweredError(check, deps) {
	switch (check.kind) {
		case "no_credential":
			if (check.failure.reason === "rate_limited" && check.failure.until !== void 0) return unansweredError({
				kind: "rate_limited",
				until: check.failure.until
			}, deps);
			return noCredentialError(check.failure);
		case "rate_limited": return new ApiError("upstream_unavailable", `GitHub is limiting requests until ${formatWaitUntil(check.until, deps.now(), deps.timezone)}. Try again then.`);
		case "unreachable": return new ApiError("upstream_unavailable", NO_CREDENTIAL_MESSAGE.unreachable);
	}
}
function authForAccount(auth, expected) {
	const verify = (result) => {
		if (result.ok && (result.credential.via !== expected.via || result.credential.login.toLowerCase() !== expected.login.toLowerCase())) throw new ApiError("github_account_changed", "Your GitHub connection changed. Choose a repository from the current account.");
		return result;
	};
	return {
		credential: async () => verify(await auth.credential()),
		refreshAfter401: async (used) => verify(await auth.refreshAfter401(used))
	};
}
async function discoverRepos(deps, account, page, signal) {
	const result = await discoverRepoPage(deps.net, authForAccount(deps.auth, account), deps.now, page, signal);
	if (result.kind !== "ok") throw unansweredError(result, deps);
	return {
		repositories: result.repositories.map((repo) => {
			const slug = repo.displayName.toLowerCase();
			const bySlug = getRepoBySlug(deps.db, slug);
			const tracked = getRepoByNodeId(deps.db, repo.nodeId) ?? (bySlug?.nodeId === null && bySlug.slug === slug ? bySlug : null);
			return {
				...repo,
				trackingState: tracked?.trackingState ?? "untracked",
				trackedRepoId: tracked?.id ?? null
			};
		}),
		nextPage: result.nextPage
	};
}
var requestSync = (deps) => {
	try {
		deps.requestSync?.();
	} catch {}
};
async function addRepo(deps, input, { githubAccount, repositoryNodeId } = {}) {
	const parsed = parseRepoInput(input);
	if (!parsed.ok) throw new ApiError("invalid_input", parsed.message, { details: { fields: { input: parsed.message } } });
	const typedId = `${parsed.owner}/${parsed.name}`.toLowerCase();
	const read = {
		nowMs: deps.now(),
		timezone: deps.timezone
	};
	const known = getRepoBySlug(deps.db, typedId);
	if (!githubAccount && !repositoryNodeId && known?.trackingState === "active" && known.slug === typedId) throw new ApiError("already_tracked", `${known.displayName} is already tracked.`, { details: { repo: known.id } });
	const auth = githubAccount ? authForAccount(deps.auth, githubAccount) : deps.auth;
	const check = await checkRepo(deps.net, auth, parsed.owner, parsed.name, deps.now);
	if (check.kind === "inaccessible") throw new ApiError("repo_inaccessible", check.message, { details: {
		reason: check.reason,
		repo: typedId,
		...check.reason === "app_not_installed" ? {
			owner: parsed.owner,
			installUrl: APP_INSTALL_URL
		} : {}
	} });
	if (check.kind !== "ok") throw unansweredError(check, deps);
	if (repositoryNodeId && check.nodeId !== repositoryNodeId) throw new ApiError("repo_inaccessible", "GitHub returned a different repository for that name. Check its current name on GitHub.", { details: {
		repo: typedId,
		reason: "identity_conflict"
	} });
	const tracked = trackRepo(deps.db, {
		id: check.id,
		nodeId: check.nodeId,
		displayName: check.displayName,
		now: deps.now()
	});
	if (tracked.attributionChanged || tracked.outcome === "added" || tracked.outcome === "reactivated") requestSync(deps);
	if (tracked.outcome === "identity_conflict") throw new ApiError("repo_inaccessible", inaccessibleMessage("identity_conflict", parsed.owner, parsed.name), { details: { repo: typedId } });
	if (tracked.outcome === "already_tracked") throw new ApiError("already_tracked", `${tracked.repo.displayName} is already tracked.`, { details: { repo: tracked.repo.id } });
	return {
		repo: repoById(deps.db, tracked.repo.id, read),
		reactivated: tracked.outcome === "reactivated"
	};
}
function stopTracking(deps, owner, name) {
	if (stopRepo(deps.db, `${owner}/${name}`.toLowerCase(), deps.now()) === "not_found") throw new ApiError("not_found", "That repository isn’t in your list.");
}
async function recheckRepo(deps, owner, name) {
	const before = getRepoBySlug(deps.db, `${owner}/${name}`.toLowerCase());
	if (!before) throw new ApiError("not_found", "That repository isn’t in your list.");
	const read = {
		nowMs: deps.now(),
		timezone: deps.timezone
	};
	const [currentOwner = "", currentName = ""] = before.slug.split("/");
	const check = await checkRepo(deps.net, deps.auth, currentOwner, currentName, deps.now);
	if (check.kind === "inaccessible") setRepoAccess(deps.db, before.id, {
		state: "inaccessible",
		error: check.message
	});
	else if (check.kind === "ok") {
		if (inTransaction(deps.db, () => {
			const current = getRepo(deps.db, before.id);
			if (!current) return false;
			const { matches, attributionChanged } = recordRepoIdentity(deps.db, current, check, deps.now());
			setRepoAccess(deps.db, before.id, matches ? { state: "ok" } : {
				state: "inaccessible",
				error: inaccessibleMessage("identity_conflict", currentOwner, currentName)
			});
			return attributionChanged || matches && current.trackingState === "active" && current.accessState !== "ok";
		})) requestSync(deps);
	} else throw unansweredError(check, deps);
	return repoById(deps.db, before.id, read);
}
// src/server/http/routes/repos.js
var FIELD_MESSAGE = "Enter a repository as owner/name or a GitHub URL.";
async function readInput(request) {
	let body;
	try {
		body = JSON.parse(await request.text());
	} catch {
		throw new ApiError("invalid_input", "The request body isn’t valid JSON.");
	}
	const parsed = AddRepoRequest.safeParse(body);
	if (!parsed.success) {
		const input = body?.input;
		const message = typeof input === "string" && input.length > 300 ? "That is too long to be a repository. Use owner/name." : FIELD_MESSAGE;
		throw new ApiError("invalid_input", message, { details: { fields: { input: message } } });
	}
	return parsed.data;
}
function repoRoutes(deps) {
	const app = new Hono();
	const writes = () => {
		if (!deps.github) throw new ApiError("github_not_connected", "GitHub isn’t available in this session.");
		return {
			db: deps.db,
			now: deps.now,
			timezone: deps.timezone,
			net: deps.github.net,
			auth: deps.github.auth,
			requestSync: deps.github.requestSync
		};
	};
	app.get("/api/repos", (c) => c.json(listRepos(deps.db, {
		nowMs: deps.now(),
		timezone: deps.timezone
	})));
	app.get("/api/repos/discover", async (c) => {
		c.header("Cache-Control", "no-store");
		const { login, via, page = "1" } = c.req.query();
		const account = GithubRepoAccount.safeParse({
			login,
			via
		});
		if (!account.success || !/^\d+$/.test(page) || !Number.isSafeInteger(Number(page)) || Number(page) < 1) throw new ApiError("invalid_input", "A GitHub account and a valid repository page are required.");
		return c.json(await discoverRepos(writes(), account.data, Number(page), c.req.raw.signal));
	});
	app.post("/api/repos", async (c) => {
		const repoDeps = writes();
		const { input, githubAccount, repositoryNodeId } = await readInput(c.req.raw);
		const { repo, reactivated } = await addRepo(repoDeps, input, {
			githubAccount,
			repositoryNodeId
		});
		return c.json({
			...repo,
			reactivated
		}, 201);
	});
	app.delete("/api/repos/:owner/:name", (c) => {
		stopTracking({
			db: deps.db,
			now: deps.now
		}, c.req.param("owner"), c.req.param("name"));
		return c.body(null, 204);
	});
	app.post("/api/repos/:owner/:name/recheck", async (c) => c.json(await recheckRepo(writes(), c.req.param("owner"), c.req.param("name"))));
	return app;
}
// src/server/http/routes/series.js
function seriesRoutes(deps) {
	const app = new Hono();
	app.get("/api/series", (c) => c.json(buildSeries(deps.db, c.req.query(), {
		nowMs: deps.now(),
		timezone: deps.timezone
	})));
	return app;
}
// src/server/services/setup.js
var isPasswordError = (error) => error instanceof Error && (error.name === "DaemonAuthenticationError" || /password/i.test(error.message));
async function lookAtPaseo(options) {
	const open = options.open ?? openPaseoClient;
	let client;
	try {
		client = await open(options.url ?? "ws://127.0.0.1:6767/ws");
		await client.connect();
		return "ok";
	} catch (error) {
		return isPasswordError(error) ? "needspassword" : "notrunning";
	} finally {
		try {
			await client?.close();
		} catch {}
	}
}
function recordPaseo(db, look, url) {
	const attempted = (getSourceState(db, "paseo")?.lastAttemptAt ?? null) !== null;
	if (look === "ok" && attempted) return;
	recordDiscovery(db, {
		sourceId: "paseo",
		status: look,
		location: url
	});
}
function createSetupService(deps) {
	const { db, runner } = deps;
	function firstRun() {
		const started = runner.start({ trigger: "setup" });
		if (started.started) return toRefreshRun(started.run);
		const going = getRefreshRun(db, started.runId);
		if (going) return going;
		throw new Error("The refresh run that was going could not be read.");
	}
	async function chatgptCard() {
		if (!deps.chatgpt) return null;
		const card = deps.chatgpt.status();
		if (card.status === "connecting") return card;
		const env = deps.local?.env;
		const look = deps.codexOnPath ?? (env ? () => findOnPath("codex", env) : null);
		if (look === null) return card;
		return await look() ? card : {
			id: "chatgpt",
			name: card.name,
			status: "unavailable",
			statusText: "Unavailable: Codex CLI not found",
			via: null,
			reason: "codex_not_found"
		};
	}
	return {
		async discover() {
			const [, antigravityDiscovery] = await Promise.all([deps.local ? checkLocalSources(db, deps.local, deps.logger) : void 0, deps.antigravityDiscovery?.()]);
			if (deps.paseo) {
				const look = await lookAtPaseo(deps.paseo);
				recordPaseo(db, look, deps.paseo.url ?? "ws://127.0.0.1:6767/ws");
				deps.logger?.debug("discovery", {
					source: "paseo",
					status: look
				});
			}
			const wanted = /* @__PURE__ */ new Set([
				"codex",
				"claude",
				...deps.paseo ? ["paseo"] : []
			]);
			const sources = (buildSources(db, {
				timezone: deps.timezone,
				now: deps.now
			}).sources ?? []).filter((source) => wanted.has(source.id));
			const accounts = [];
			if (deps.github) accounts.push(await deps.github.status());
			const chatgpt = await chatgptCard();
			if (chatgpt) accounts.push(chatgpt);
			return {
				sources,
				accounts,
				...antigravityDiscovery && { antigravityDiscovery }
			};
		},
		complete() {
			if (isResetSetupPending(db)) finishResetStorage(db);
			const { firstTime } = completeSetup(db, {
				at: deps.now(),
				timezone: deps.timezone
			});
			if (firstTime) return firstRun();
			const going = getRunningRun(db);
			if (going) return toRefreshRun(going);
			const latest = getLatestRun(db);
			return latest === null ? firstRun() : toRefreshRun(latest);
		}
	};
}
// src/server/http/routes/setup.js
function setupRoutes(deps) {
	const service = createSetupService(deps.paseoManaged ? deps : {
		...deps,
		paseo: void 0
	});
	const app = new Hono();
	app.post("/api/setup/discover", async (c) => c.json(await service.discover()));
	app.post("/api/setup/complete", (c) => c.json(service.complete(), 202));
	const { reset } = deps;
	if (reset) app.post(RESET_PATH, async (c) => {
		const body = await c.req.json().catch(() => null);
		if (!ResetRequest.safeParse(body).success) throw new ApiError("invalid_input", "Confirm that you want to reset the app.");
		await reset.reset();
		return c.body(null, 204);
	});
	return app;
}
// src/server/http/routes/sources.js
function sourcesRoutes(deps) {
	const app = new Hono();
	app.get("/api/sources", async (c) => {
		const sources = buildSources(deps.db, {
			timezone: deps.timezone,
			now: deps.now
		});
		const accounts = [
			...deps.github ? [await deps.github.status()] : [],
			...deps.chatgpt ? [deps.chatgpt.status()] : [],
			...deps.claude ? [await deps.claude.status()] : []
		];
		const report = deps.chatgpt ? buildChatgptReport(deps.db) : null;
		const antigravityDiscovery = await deps.antigravityDiscovery?.();
		return c.json({
			...sources,
			...accounts.length ? { accounts } : {},
			...antigravityDiscovery && { antigravityDiscovery },
			...report ? { chatgptCoverage: {
				unit: report.unit,
				bucketSpan: report.bucketSpan,
				stale: report.stale
			} } : {}
		});
	});
	return app;
}
// src/server/http/routes/usage.js
function parseLimit(raw) {
	if (raw === void 0) return 15;
	const limit = /^\d{1,6}$/.test(raw) ? Number(raw) : NaN;
	if (!(limit >= 1 && limit <= 100)) throw new ApiError("invalid_input", "The page size is not valid.", { details: { fields: { limit: `Use a whole number from 1 to 100.` } } });
	return limit;
}
function usageRoutes(deps) {
	const app = new Hono();
	const context = () => ({
		nowMs: deps.now(),
		timezone: deps.timezone
	});
	app.get("/api/usage/categories", (c) => {
		const ctx = context();
		return c.json(buildCategories(deps.db, resolveUsageScope(deps.db, c.req.query(), ctx), ctx));
	});
	app.get("/api/usage/groups", (c) => c.json(buildGroups(deps.db, resolveUsageScope(deps.db, c.req.query(), context()), context())));
	app.get("/api/usage/groups/:groupKey/roots", (c) => {
		const query = c.req.query();
		const limit = parseLimit(query["limit"]);
		const scope = resolveUsageScope(deps.db, query, context());
		return c.json(buildRoots(deps.db, scope, {
			groupKey: c.req.param("groupKey"),
			cursor: query["cursor"],
			limit
		}));
	});
	return app;
}
// src/shared/contracts/work-review.js
var WorkReviewEvidence = z.object({
	kind: z.enum(["pr", "session"]),
	id: z.string(),
	label: z.string(),
	date: DateString,
	repo: z.string().nullable(),
	notes: z.array(z.string()).optional()
});
var WorkReviewBullet = z.object({
	kind: z.enum([
		"shipped",
		"team",
		"progress",
		"open"
	]),
	text: z.string(),
	evidence: z.array(WorkReviewEvidence)
});
var WorkReviewVersion = z.object({
	version: z.int().positive(),
	createdAt: Instant,
	headline: z.string(),
	headlineEvidence: z.array(WorkReviewEvidence),
	bullets: z.array(WorkReviewBullet),
	coverage: z.array(z.string())
});
var WorkReviewState = z.object({
	status: z.enum([
		"idle",
		"running",
		"failed"
	]),
	phase: z.enum(["preparing", "writing"]).optional(),
	coverage: z.array(z.string()).optional(),
	message: z.string().nullable(),
	review: WorkReviewVersion.nullable(),
	versions: z.array(z.int().positive()),
	changed: z.boolean(),
	locked: z.boolean(),
	empty: z.boolean().optional()
});
var WorkReviewProvider = z.enum(["chatgpt", "claude"]);
var WorkReviewConnectionSource = z.enum(["sources", "legacy"]);
var WorkReviewSelection = {
	provider: WorkReviewProvider.optional(),
	source: WorkReviewConnectionSource.optional()
};
var WorkReviewAutomationRequest = z.strictObject({
	enabled: z.boolean(),
	...WorkReviewSelection
});
var WorkReviewAutomation = WorkReviewAutomationRequest.extend({ ready: z.boolean().optional() });
var GenerateWorkReview = z.strictObject({
	consent: z.literal(true),
	revision: z.boolean().optional(),
	regenerateVersion: z.int().positive().optional(),
	...WorkReviewSelection
});
var WorkReviewAccountStatus = z.object({
	status: z.enum([
		"unavailable",
		"disconnected",
		"pending",
		"connected",
		"needs_consent"
	]),
	account: z.string().nullable(),
	message: z.string().nullable()
});
var WorkReviewAccount = WorkReviewAccountStatus.extend({
	legacyGrant: z.boolean().optional(),
	providers: z.array(WorkReviewAccountStatus.extend({
		provider: WorkReviewProvider,
		source: WorkReviewConnectionSource
	})).optional()
});
var WorkReviewConnect = z.object({ url: z.url() });
var WorkReviewConnectRequest = z.strictObject({ newProfile: z.boolean().optional() });
var WorkReviewDisconnectRequest = z.strictObject({});
// src/server/db/queries/work-review.js
function readWorkNoteStates(db, keys) {
	if (keys.length === 0) return /* @__PURE__ */ new Map();
	const rows = db.prepare(`SELECT unit_key, evidence_hash, source_hash, partial FROM work_review_note
      WHERE unit_key IN (SELECT value FROM json_each(?))`).all(JSON.stringify(keys));
	return new Map(rows.map((row) => [row.unit_key, {
		hash: row.evidence_hash,
		sourceHash: row.source_hash,
		partial: row.partial === 1
	}]));
}
function readWorkNotes(db, key, hash, sourceHash) {
	const row = db.prepare("SELECT notes_json, partial FROM work_review_note WHERE unit_key = ? AND evidence_hash = ? AND source_hash IS ?").get(key, hash, sourceHash);
	return row ? {
		notes: JSON.parse(String(row["notes_json"])),
		partial: Boolean(row["partial"])
	} : null;
}
function saveWorkNotes(db, key, hash, sourceHash, dayStart, notes, partial) {
	db.prepare(`INSERT INTO work_review_note (unit_key, evidence_hash, source_hash, day_start, notes_json, partial)
    VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(unit_key) DO UPDATE SET
    evidence_hash=excluded.evidence_hash, source_hash=excluded.source_hash, notes_json=excluded.notes_json,
    partial=excluded.partial, day_start=excluded.day_start`).run(key, hash, sourceHash, dayStart, JSON.stringify(notes), Number(partial));
}
function reviewVersions(db, key) {
	return db.prepare("SELECT version FROM work_review_version WHERE scope_key = ? ORDER BY version DESC").all(key).map((row) => Number(row["version"]));
}
function readVersion(db, key, version) {
	const row = db.prepare("SELECT review_json, evidence_hash FROM work_review_version WHERE scope_key = ? AND version = ?").get(key, version);
	return row ? {
		review: JSON.parse(String(row["review_json"])),
		hash: String(row["evidence_hash"])
	} : null;
}
function saveVersion(db, key, periodStart, hash, review) {
	db.prepare("INSERT INTO work_review_version VALUES (?, ?, ?, ?, ?)").run(key, review.version, periodStart, hash, JSON.stringify(review));
}
// src/server/lib/logger.js
var ORDER = {
	debug: 10,
	info: 20,
	warn: 30,
	error: 40
};
var LOG_FILE = "agent-productivity.log";
var REDACTED = "[redacted]";
var SECRET_KEY = /token|secret|password|passwd|authorization|cookie|credential|api[-_]?key|private[-_]?key|prompt|transcript|content|body|text|line|message_text|snippet/i;
var SAFE_KEYS = /* @__PURE__ */ new Set([
	"unreadable_lines",
	"unreadableLines",
	"lineCount",
	"lines",
	"tokens_total",
	"tokenCount"
]);
var SECRET_VALUE = [
	/\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
	/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
	/\bsk-[A-Za-z0-9_-]{16,}\b/g,
	/\bBearer\s+[A-Za-z0-9._~+/=-]{8,}/gi,
	/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g
];
var MAX_STRING = 300;
var MAX_DEPTH = 5;
function redactString(value) {
	let out = value;
	for (const pattern of SECRET_VALUE) out = out.replace(pattern, REDACTED);
	return out.length > MAX_STRING ? `${out.slice(0, MAX_STRING)}…` : out;
}
function redact(value, depth = 0, key = "") {
	if (key && SECRET_KEY.test(key) && !SAFE_KEYS.has(key)) return REDACTED;
	if (typeof value === "string") return redactString(value);
	if (value === null || typeof value !== "object") return typeof value === "function" ? void 0 : value;
	if (depth >= MAX_DEPTH) return "[truncated]";
	if (value instanceof Error) {
		const code = value.code;
		return {
			name: value.name,
			message: redactString(value.message),
			...typeof code === "string" || typeof code === "number" ? { code } : {}
		};
	}
	if (Array.isArray(value)) return value.slice(0, 50).map((item) => redact(item, depth + 1));
	const out = {};
	for (const [k, v] of Object.entries(value)) out[k] = redact(v, depth + 1, k);
	return out;
}
function createLogger(options) {
	const min = ORDER[options.level ?? "info"];
	const now = options.now ?? Date.now;
	const write = (level, msg, fields) => {
		if (ORDER[level] < min) return;
		const safe = redact(fields ?? {});
		const entry = {
			ts: new Date(now()).toISOString(),
			level,
			msg: redactString(msg),
			...safe
		};
		options.sink(JSON.stringify(entry), entry);
	};
	return {
		debug: (msg, fields) => write("debug", msg, fields),
		info: (msg, fields) => write("info", msg, fields),
		warn: (msg, fields) => write("warn", msg, fields),
		error: (msg, fields) => write("error", msg, fields)
	};
}
function clearLogFiles(dir) {
	const path = join(dir, LOG_FILE);
	for (let i = 0; i < 5; i++) rmSync(i === 0 ? path : `${path}.${i}`, { force: true });
	ensureFile(path);
}
function fileSink(dir, options = {}) {
	const maxBytes = options.maxBytes ?? 5242880;
	const maxFiles = options.maxFiles ?? 5;
	const path = join(dir, LOG_FILE);
	ensureDir(dir);
	ensureFile(path);
	const rotate = () => {
		rmSync(`${path}.${maxFiles - 1}`, { force: true });
		for (let i = maxFiles - 2; i >= 1; i--) if (existsSync(`${path}.${i}`)) renameSync(`${path}.${i}`, `${path}.${i + 1}`);
		if (maxFiles > 1) renameSync(path, `${path}.1`);
		else rmSync(path, { force: true });
		ensureFile(path);
	};
	const sink = (line) => {
		const bytes = Buffer.byteLength(line) + 1;
		if (statSync(path).size > 0 && statSync(path).size + bytes > maxBytes) rotate();
		appendFileSync(path, `${line}\n`, { mode: 384 });
	};
	return Object.assign(sink, { path });
}
// src/server/collectors/work-review/transcript.js
var MAX_FILES = 4;
var MAX_BYTES = 16777216;
var MAX_LINE_BYTES = 131072;
var MAX_TURNS_PER_ROLE = 4;
var PROVIDER_CONTEXT = /<(?:environment_context|user_instructions|developer_instructions|system_instructions|project_instructions|agents_md|system-reminder|local-command-(?:stdout|stderr|caveat)|command-(?:name|message|args)|subagent_notification|user_action|turn_aborted)\b|(?:^|\n)\s*#\s+AGENTS\.md instructions for\b|\[Request interrupted by user/i;
var PRIVATE_KEY = /-----BEGIN [^-\n]*PRIVATE KEY-----/i;
var CREDENTIAL_MATERIAL = /\b[A-Z0-9_-]*(?:API[-_]?KEY|PASSWORD|PASSWD|TOKEN|SECRET|AUTHORIZATION|COOKIE|CREDENTIAL)[A-Z0-9_-]*["'\x60*]*\s*[:=]\s*\S|\b(?:BASIC|BEARER)\s+[A-Za-z0-9._~+/=-]{6,}|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b|\b(?:sk_(?:live|test)_|xox[baprs]-)[A-Za-z0-9-]{8,}|\b[A-Za-z][A-Za-z0-9+.-]*:\/\/[^\s/@]+@/i;
function cleanReviewText(value) {
	if (typeof value !== "string" || PROVIDER_CONTEXT.test(value) || PRIVATE_KEY.test(value)) return null;
	const text = value.replace(/\x60{3}[\s\S]*?(?:\x60{3}|$)/g, " ").split(/\r?\n/).filter((line) => !CREDENTIAL_MATERIAL.test(line)).join(" ").replace(/\s+/g, " ").trim();
	if (text === "" || CREDENTIAL_MATERIAL.test(text)) return null;
	const safe = redactString(text);
	return safe === "[redacted]" ? null : safe;
}
function sourceLocation(unit, path, roots) {
	for (const root of roots) {
		const rel = relative(root, path);
		if (rel === "" || rel === ".." || rel.startsWith(`..${sep}`) || isAbsolute(rel)) continue;
		if (unit.provider === "claude") {
			const claude = classifyTranscript(rel.split(sep).join("/"));
			if (claude?.sessionId === unit.providerSessionId) return {
				root,
				claude,
				compressed: false
			};
		} else if (/\.jsonl(?:\.zst)?$/.test(rel)) return {
			root,
			claude: null,
			compressed: rel.endsWith(".zst")
		};
	}
	return null;
}
function textParts(content, type) {
	if (!Array.isArray(content)) return null;
	const parts = [];
	for (const raw of content) {
		const block = asRecord(raw);
		if (block?.["type"] === "tool_result") return null;
		if (block?.["type"] === type && typeof block["text"] === "string") parts.push(block["text"]);
	}
	return parts.join("\n");
}
function claudeTurn(line, file) {
	const role = line["type"];
	if (role !== "user" && role !== "assistant") return null;
	if (line["isMeta"] === true || line["isCompactSummary"] === true || line["isVisibleInTranscriptOnly"] === true || line["isApiErrorMessage"] === true || line["interruptedMessageId"] !== void 0) return null;
	if (file.kind === "main") {
		if (line["sessionId"] !== file.sessionId || line["isSidechain"] === true || line["agentId"] != null) return null;
	} else {
		const agent = file.sessionId.slice(file.parentId.length + 1);
		if (line["sessionId"] !== file.parentId || line["isSidechain"] !== true || line["agentId"] != null && `agent-${String(line["agentId"])}` !== agent) return null;
	}
	const message = asRecord(line["message"]);
	if (message?.["role"] !== role) return null;
	const content = message["content"];
	const text = cleanReviewText(typeof content === "string" && role === "user" ? content : textParts(content, "text"));
	return text === null ? null : {
		role,
		text
	};
}
function codexTurn(line, payload) {
	if (line["type"] !== "response_item" || payload?.["type"] !== "message") return null;
	const role = payload["role"];
	if (role !== "user" && role !== "assistant") return null;
	const phase = payload["phase"];
	if (role === "assistant" && phase != null && phase !== "final_answer") return null;
	const text = cleanReviewText(textParts(payload["content"], role === "user" ? "input_text" : "output_text"));
	return text === null ? null : {
		role,
		text
	};
}
async function importedFile(handle, file) {
	const info = await handle.stat();
	if (info.nlink !== 1 || info.size < file.size || file.size <= 0 || file.offset <= 0) return false;
	const head = Buffer.alloc(Math.min(HEAD_BYTES, file.size));
	const { bytesRead } = await handle.read(head, 0, head.length, 0);
	return bytesRead === head.length && createHash("sha256").update(head).digest("hex") === file.head;
}
async function* reviewChunks(handle, file, compressed, signal, limit, countBytes) {
	const stored = compressed ? file.size : Math.min(file.size, file.offset);
	const source = handle.createReadStream({
		autoClose: false,
		highWaterMark: 65536,
		end: Math.min(stored, MAX_BYTES) - 1,
		signal
	});
	const decode = compressed ? createZstdDecompress() : null;
	if (decode) {
		source.on("error", (error) => decode.destroy(error));
		source.pipe(decode);
	}
	let remaining = limit;
	try {
		for await (const chunk of decode ?? source) {
			if (signal.aborted) throw abortError();
			const buffer = chunk.subarray(0, remaining);
			remaining -= buffer.length;
			countBytes(buffer.length);
			yield buffer;
			if (remaining <= 0) return;
		}
	} finally {
		source.destroy();
		decode?.destroy();
	}
}
function keepTurn(turns, turn) {
	if (turns.some((prior) => prior.role === turn.role && prior.text === turn.text)) return;
	turns.push(turn);
	const role = turns.filter((prior) => prior.role === turn.role);
	if (role.length <= MAX_TURNS_PER_ROLE) return;
	const middle = role.sort((a, b) => a.at - b.at)[MAX_TURNS_PER_ROLE / 2];
	turns.splice(turns.indexOf(middle), 1);
}
var UNAVAILABLE = {
	turns: [],
	partial: true,
	limited: false
};
var LIMITED = {
	turns: [],
	partial: false,
	limited: true
};
async function readFileTurns(units, file, roots, signal, budget) {
	const unit = units[0];
	const location = sourceLocation(unit, file.path, roots);
	const unavailable = () => units.map(() => UNAVAILABLE);
	if (!location) return unavailable();
	const limited = () => units.map(() => LIMITED);
	if (budget && (budget.files <= 0 || budget.decodedBytes <= 0 || performance.now() >= budget.deadline)) return limited();
	if (budget) budget.files--;
	const maxBytes = Math.min(file.offset, MAX_BYTES, budget?.decodedBytes ?? MAX_BYTES, budget?.bytesPerFile ?? MAX_BYTES);
	const expired = () => budget !== void 0 && performance.now() >= budget.deadline;
	let readSignal = signal;
	if (budget) readSignal = AbortSignal.any([signal, AbortSignal.timeout(Math.max(0, Math.ceil(budget.deadline - performance.now())))]);
	try {
		const guard = await statWithin({
			root: location.root,
			realRoot: await realpath(location.root)
		}, file.path);
		if (guard === null) return unavailable();
		if (signal.aborted) throw abortError();
		if (expired()) return limited();
		const handle = await openWithin({
			path: file.path,
			guard: guard.guard
		});
		try {
			if (expired()) return limited();
			if (!await importedFile(handle, file)) return unavailable();
			if (expired()) return limited();
			const reader = new LineReader(reviewChunks(handle, file, location.compressed, readSignal, maxBytes, (bytes) => {
				if (budget) budget.decodedBytes -= bytes;
			}), { maxLineBytes: MAX_LINE_BYTES });
			const turns = units.map(() => []);
			let identified = location.claude !== null;
			let partial = file.partial;
			try {
				for await (const raw of reader.lines()) {
					if (signal.aborted) throw abortError();
					if (expired()) break;
					const line = parseJsonLine(raw);
					if (!line) {
						partial = true;
						continue;
					}
					const payload = asRecord(line["payload"]);
					if (!identified && line["type"] === "session_meta") {
						if (payload?.["id"] !== unit.providerSessionId) return unavailable();
						identified = true;
					}
					if (!identified) continue;
					const at = parseTimestamp(line["timestamp"]);
					if (at === null) continue;
					const indexes = units.flatMap(({ fromMs, toMs }, index) => at >= fromMs && at < toMs ? [index] : []);
					if (!indexes.length) continue;
					const turn = location.claude ? claudeTurn(line, location.claude) : codexTurn(line, payload);
					if (turn) for (const index of indexes) keepTurn(turns[index], {
						...turn,
						at
					});
				}
			} catch (error) {
				if (signal.aborted || !readSignal.aborted) throw error;
			}
			const hitBudget = budget !== void 0 && (maxBytes < Math.min(file.offset, MAX_BYTES) || readSignal.aborted || expired() && reader.endOffset < file.offset);
			if (!identified) return hitBudget ? limited() : unavailable();
			partial ||= reader.overlong > 0 || !hitBudget && reader.endOffset < file.offset || location.compressed && file.size > MAX_BYTES;
			return turns.map((items) => ({
				turns: items,
				partial,
				limited: hitBudget
			}));
		} finally {
			await handle.close();
		}
	} catch {
		if (signal.aborted) throw abortError();
		return unavailable();
	}
}
function allowedRoots(provider, discovery) {
	return (provider === "codex" ? codexHomes(discovery).flatMap((home) => [join(home, "sessions"), join(home, "archived_sessions")]) : claudeConfigDirs(discovery).map((dir) => join(dir, "projects"))).map((root) => resolve(root));
}
async function readWorkReviewTranscriptBatch(units, discovery, signal, budget) {
	if (signal.aborted) throw abortError();
	const files = /* @__PURE__ */ new Map();
	const results = units.map(({ transcript }, index) => {
		let partial = transcript.files.length === 0 || transcript.files.length > MAX_FILES;
		for (const file of transcript.files.slice(0, MAX_FILES)) {
			if (!file) {
				partial = true;
				continue;
			}
			const key = JSON.stringify([
				transcript.provider,
				transcript.providerSessionId,
				file.path,
				file.size,
				file.head,
				file.offset,
				file.partial
			]);
			const group = files.get(key) ?? {
				file,
				indexes: /* @__PURE__ */ new Set()
			};
			group.indexes.add(index);
			files.set(key, group);
		}
		return {
			turns: [],
			partial,
			limited: false
		};
	});
	const roots = {
		codex: allowedRoots("codex", discovery),
		claude: allowedRoots("claude", discovery)
	};
	for (const { file, indexes } of files.values()) {
		if (signal.aborted) throw abortError();
		const slots = [...indexes];
		const transcripts = slots.map((index) => units[index].transcript);
		const reviews = await readFileTurns(transcripts, file, roots[transcripts[0].provider], signal, budget);
		for (const [index, review] of reviews.entries()) {
			const result = results[slots[index]];
			result.partial ||= review.partial;
			result.limited ||= review.limited;
			for (const turn of review.turns) keepTurn(result.turns, turn);
		}
	}
	return results.map(({ turns, partial, limited }) => ({
		turns: turns.sort((a, b) => a.at - b.at).map(({ role, text }) => ({
			role,
			text
		})),
		partial: partial || !limited && turns.length === 0,
		limited
	}));
}
async function readWorkReviewTurns(unit, discovery, signal) {
	const [result] = await readWorkReviewTranscriptBatch([unit], discovery, signal);
	return {
		turns: result.turns,
		partial: result.partial
	};
}
// src/server/db/queries/work-review-activity.js
function readReviewSessionActivity(db, days, providers, repos) {
	if (days.length === 0) return [];
	return db.prepare(`WITH RECURSIVE
        days(date, starts, ends) AS (
          SELECT json_extract(value, '$.date'), json_extract(value, '$.start'), json_extract(value, '$.end')
            FROM json_each(?)
        ),
        activity AS MATERIALIZED (
          SELECT d.date, e.session_id, e.source_file_id, COUNT(*) AS events, TOTAL(e.provider_total) AS total,
                 MIN(e.occurred_at) AS first_at, MAX(e.occurred_at) AS last_at, MAX(e.id) AS last_event_id
            FROM days d
            CROSS JOIN usage_event e INDEXED BY usage_event_time
                ON e.occurred_at >= d.starts AND e.occurred_at < d.ends
            JOIN session s ON s.id = e.session_id AND s.provider = e.provider
           WHERE s.provider IN (SELECT value FROM json_each(?))
             AND (? OR s.repo_id IN (SELECT value FROM json_each(?)))
           GROUP BY d.date, e.session_id, e.source_file_id
        ),
        up(child_id, ancestor_id) AS (
          SELECT DISTINCT s.id, s.parent_session_id
            FROM activity a JOIN session s ON s.id = a.session_id
           WHERE s.kind = 'child' AND s.parent_session_id IS NOT NULL
          UNION
          SELECT up.child_id, s.parent_session_id FROM up JOIN session s ON s.id = up.ancestor_id
           WHERE s.kind <> 'root' AND s.parent_session_id IS NOT NULL
        ),
        roots(child_id, root_id) AS (
          SELECT child_id, ancestor_id FROM up JOIN session s ON s.id = up.ancestor_id WHERE s.kind = 'root'
        )
      SELECT a.date, s.id AS session_id, roots.root_id, s.provider, s.provider_session_id,
             s.recorded_name, s.repo_id, s.started_at, (s.started_basis = 'source_start') AS source_started,
             a.first_at, a.last_at, a.last_event_id, a.events, a.total,
             f.path AS file_path, f.size AS file_size, f.read_offset AS file_offset, f.head_hash AS file_head,
             f.state AS file_state, f.mtime_ms AS file_mtime
        FROM activity a
        JOIN session s ON s.id = a.session_id
        LEFT JOIN roots ON roots.child_id = s.id
        LEFT JOIN source_file f ON f.id = a.source_file_id AND f.source_id = s.provider
       ORDER BY a.date, s.id, a.first_at, a.last_event_id`).all(JSON.stringify(days), JSON.stringify(providers), Number(repos.length === 0), JSON.stringify(repos));
}
// src/server/services/work-review/evidence.js
function preparedWorkNoteKey(cacheKey) {
	return `prepared-v1:${cacheKey}`;
}
var hash = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");
function readPrs(db, filter, timezone, login) {
	const prs = [];
	const pageSize = 500;
	let after;
	for (;;) {
		const page = listPullRequests(db, filter, {
			limit: pageSize,
			...after ? { after } : {}
		});
		const batch = page.slice(0, pageSize);
		for (const row of batch) prs.push({
			id: row.nodeId,
			repo: row.repoId,
			number: row.number,
			title: cleanReviewText(row.title) ?? `Pull request #${row.number}`,
			date: dateInZone(row.mergedAt, timezone),
			mine: login !== null && row.authorLogin?.toLowerCase() === login.toLowerCase(),
			author: cleanReviewText(row.authorLogin)
		});
		const last = batch.at(-1);
		if (page.length <= pageSize || !last) return prs;
		after = {
			nodeId: last.nodeId,
			mergedAt: last.mergedAt
		};
	}
}
function coverageOf(db, scope, span, login) {
	const { today, end, repos } = span;
	if (scope.start > today) return ["The selected dates are in the future."];
	const notes = [];
	if (scope.ignoredRepos?.length) notes.push("Some selected repositories are unavailable locally.");
	if (scope.author === "mine" && login === null) notes.push("Connect GitHub to identify pull requests you authored.");
	const tracked = readRepoStates(db).filter((repo) => repo.trackingState === "active" && (repos.length === 0 || repos.includes(repo.id)));
	const reachable = tracked.filter((repo) => repo.accessState !== "inaccessible");
	if (reachable.length === 0) notes.push("GitHub coverage is unavailable for this selection.");
	else if (reachable.some((repo) => !repo.backfillComplete)) notes.push("GitHub history is still syncing.");
	if (tracked.length > reachable.length) notes.push("Some tracked repositories are inaccessible to GitHub sync.");
	const sources = new Map(readSourceStates(db).map((row) => [row.sourceId, row]));
	if (scope.provider === "antigravity") notes.push("Antigravity session evidence is unavailable for Work Review.");
	for (const provider of providersInScope(scope.provider)) {
		const row = sources.get(provider);
		const stale = row?.extra["staleAfter"];
		const state = providerCoverage({
			start: scope.start,
			end
		}, {
			found: row?.oldestEventAt != null,
			oldestDate: row?.oldestEventAt == null ? null : dateInZone(row.oldestEventAt, scope.timezone),
			staleAfter: row?.lastAttemptResult !== "failed" ? null : typeof stale === "string" && isDateString(stale) ? stale : row.lastSuccessAt === null ? null : dateInZone(row.lastSuccessAt, scope.timezone)
		}, today);
		const name = PROVIDER_NAMES[provider];
		if (state === "none" || state === "unavailable") notes.push(`${name} session history is unavailable for these dates.`);
		else if (state === "stale" || row?.lastAttemptResult === "failed") notes.push(`${name} session history may be out of date.`);
		else if (state === "partial" || row?.status === "partial") notes.push(`${name} session history is incomplete for this selection.`);
	}
	return notes;
}
function readSessionDays(db, scope, days, span, prs, linksFresh) {
	const bySession = /* @__PURE__ */ new Map();
	for (const link of readPrLinkPairs(db, prs.map((pr) => pr.id))) {
		const verified = effectiveClass(linksFresh ? link.computed : null, link.decision);
		if (verified !== "evidence" && verified !== "owner") continue;
		const linked = bySession.get(link.sessionId) ?? /* @__PURE__ */ new Set();
		linked.add(link.prNodeId);
		bySession.set(link.sessionId, linked);
	}
	const bounds = new Map(days.map((day) => [day.date, day]));
	const units = /* @__PURE__ */ new Map();
	for (const row of readReviewSessionActivity(db, days, providersInScope(scope.provider), span.repos)) {
		const id = `${row.session_id}:${row.date}`;
		const { start, end } = bounds.get(row.date);
		let unit = units.get(id);
		if (!unit) {
			unit = {
				day: {
					id,
					sessionId: row.session_id,
					date: row.date,
					provider: row.provider,
					repo: row.repo_id,
					title: cleanReviewText(row.recorded_name),
					group: String(row.root_id ?? row.session_id),
					linkedPrIds: [...bySession.get(row.session_id) ?? []].sort(),
					fingerprint: "",
					cacheKey: JSON.stringify([scope.timezone, id]),
					sourceHash: null,
					transcript: {
						provider: row.provider,
						providerSessionId: row.provider_session_id,
						fromMs: Math.max(start, row.source_started === 1 ? row.started_at : start),
						toMs: end,
						files: []
					}
				},
				activity: {
					first: row.first_at,
					last: row.last_at,
					lastEventId: row.last_event_id,
					events: 0,
					total: 0
				},
				sourceTouchedOnDay: false
			};
			units.set(id, unit);
		}
		const activity = unit.activity;
		activity.last = Math.max(activity.last, row.last_at);
		activity.lastEventId = Math.max(activity.lastEventId, row.last_event_id);
		activity.events += row.events;
		activity.total += row.total;
		unit.sourceTouchedOnDay ||= row.file_mtime !== null && row.file_mtime >= start && row.file_mtime < end;
		unit.day.transcript.files.push(row.file_path !== null && row.file_size !== null && row.file_size > 0 && row.file_offset !== null && row.file_offset > 0 && row.file_head !== null && (row.file_state === "ok" || row.file_state === "partial") ? {
			path: row.file_path,
			size: row.file_size,
			offset: row.file_offset,
			head: row.file_head,
			partial: row.file_state === "partial"
		} : null);
	}
	const notes = readWorkNoteStates(db, [...units.values()].flatMap(({ day }) => [day.cacheKey, preparedWorkNoteKey(day.cacheKey)]));
	return [...units.values()].map(({ day, activity, sourceTouchedOnDay }) => {
		day.fingerprint = hash([
			day.id,
			day.provider,
			day.transcript.providerSessionId,
			day.transcript.fromMs,
			scope.timezone,
			day.title,
			activity
		]);
		const files = day.transcript.files.filter((file) => file !== null);
		const size = day.transcript.files.length;
		const sourceHash = files.length ? hash([size, files.sort((a, b) => a.path.localeCompare(b.path))]) : null;
		const captures = [notes.get(preparedWorkNoteKey(day.cacheKey)), notes.get(day.cacheKey)].filter((saved) => saved?.hash === day.fingerprint);
		const previouslyCaptured = captures.find((saved) => !saved?.partial) ?? captures[0];
		day.sourceHash = sourceHash !== null && (!previouslyCaptured || previouslyCaptured.partial || day.date === span.today || sourceTouchedOnDay) ? sourceHash : previouslyCaptured?.sourceHash ?? sourceHash;
		return day;
	});
}
function collectWorkReviewEvidence(db, scope, nowMs) {
	const today = dateInZone(nowMs, scope.timezone);
	const end = minDate(scope.end, today);
	const repos = [...scope.repos].sort();
	const login = getMeta(db, "github_login") || null;
	const allReposIgnored = repos.length === 0 && Boolean(scope.ignoredRepos?.length);
	const days = [];
	for (let date = scope.start; !allReposIgnored && date <= end; date = addDays(date, 1)) {
		const bounds = utcBounds(date, scope.timezone);
		days.push({
			date,
			start: bounds.start,
			end: bounds.end
		});
	}
	const first = days[0];
	const last = days.at(-1);
	const prs = first && last ? readPrs(db, {
		fromMs: first.start,
		toMs: last.end,
		repos,
		author: scope.author === "mine" ? {
			mode: "mine",
			login
		} : { mode: "all" }
	}, scope.timezone, login) : [];
	const span = {
		today,
		end,
		repos
	};
	const linksFresh = prs.length === 0 || readLinkHealth(db).state === "fresh";
	const sessionDays = readSessionDays(db, scope, days, span, prs, linksFresh);
	const coverage = coverageOf(db, scope, span, login);
	if (!linksFresh) coverage.push("Computed pull request associations are awaiting verification. Owner confirmations still apply.");
	return {
		prs,
		sessionDays,
		endDate: end,
		githubOwnerKnown: login !== null,
		coverage,
		fingerprint: hash({
			scope: [
				scope.start,
				scope.end,
				scope.timezone,
				scope.author,
				scope.provider,
				repos,
				scope.ignoredRepos
			],
			prs,
			coverage,
			days: sessionDays.map(({ fingerprint, sourceHash, group, repo, linkedPrIds }) => [
				fingerprint,
				sourceHash,
				group,
				repo,
				linkedPrIds
			])
		})
	};
}
// src/server/services/work-review/prepared.js
var MAX_TRANSCRIPT_FILES = 16;
var MAX_TRANSCRIPT_BYTES = 16777216;
var MAX_FILE_BYTES = 2097152;
var PREPARATION_READ_MS = 1450;
var MAX_TITLE_BYTES = 512;
var MAX_TURN_BYTES = 384;
var ID_PLACEHOLDER = {
	id: "e0000",
	group: "g0000"
};
function dateRanks(candidates) {
	const dates = [...new Set(candidates.map(({ date }) => date))].sort();
	if (dates.length <= 1) return new Map(dates.map((date) => [date, 0]));
	const order = [dates[0], dates.at(-1)];
	const intervals = [[0, dates.length - 1]];
	for (const [first, last] of intervals) {
		if (last - first <= 1) continue;
		const middle = Math.floor((first + last) / 2);
		order.push(dates[middle]);
		intervals.push([first, middle], [middle, last]);
	}
	return new Map(order.map((date, index) => [date, index]));
}
function representative(candidates, limit, fits = () => true, take = () => {}) {
	const dates = dateRanks(candidates);
	const perDate = /* @__PURE__ */ new Map();
	const perRepo = /* @__PURE__ */ new Map();
	const perKind = /* @__PURE__ */ new Map();
	const perGroup = /* @__PURE__ */ new Map();
	const counts = [
		(c) => perDate.get(c.date) ?? 0,
		(c) => perRepo.get(c.repo) ?? 0,
		(c) => perKind.get(c.kind) ?? 0,
		(c) => perGroup.get(c.group) ?? 0,
		(c) => c.priority,
		(c) => dates.get(c.date)
	];
	function before(a, b) {
		for (const score of counts) {
			const difference = score(a) - score(b);
			if (difference !== 0) return difference < 0;
		}
		return a.key < b.key;
	}
	const selected = [];
	while (selected.length < limit && candidates.length > 0) {
		let best = -1;
		for (const [index, candidate] of candidates.entries()) if (fits(candidate) && (best < 0 || before(candidate, candidates[best]))) best = index;
		if (best < 0) break;
		const candidate = candidates.splice(best, 1)[0];
		take(candidate);
		const { date, repo, kind, group } = candidate;
		perDate.set(date, (perDate.get(date) ?? 0) + 1);
		perRepo.set(repo, (perRepo.get(repo) ?? 0) + 1);
		perKind.set(kind, (perKind.get(kind) ?? 0) + 1);
		perGroup.set(group, (perGroup.get(group) ?? 0) + 1);
		selected.push(candidate);
	}
	return selected;
}
function boundedText(text, limit) {
	if (Buffer.byteLength(text) <= limit) return text;
	let bytes = 0;
	let length = 0;
	for (const character of text) {
		bytes += Buffer.byteLength(character);
		if (bytes > limit) break;
		length += character.length;
	}
	return text.slice(0, length).trimEnd();
}
function selectedTurns(turns) {
	const lastResult = turns.findLastIndex(({ role }) => role === "assistant");
	const matchedRequest = turns.findLastIndex(({ role }, index) => role === "user" && index < lastResult);
	const selected = /* @__PURE__ */ new Set([
		turns.findIndex(({ role }) => role === "user"),
		matchedRequest,
		lastResult,
		turns.findLastIndex(({ role }) => role === "user")
	]);
	let clipped = false;
	return {
		turns: turns.flatMap((turn, index) => {
			if (!selected.has(index)) return [];
			const text = boundedText(turn.text, MAX_TURN_BYTES);
			clipped ||= text !== turn.text;
			return [{
				role: turn.role,
				text
			}];
		}),
		clipped
	};
}
function dedupeText(text) {
	return text.normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(" ") ?? text;
}
function sessionDays(count) {
	return `${count} session-day${count === 1 ? "" : "s"}`;
}
function itemCandidate(rank, item, citation, duplicate) {
	return {
		...rank,
		item,
		citation,
		duplicate,
		bytes: Buffer.byteLength(JSON.stringify(item))
	};
}
function validNotes(notes) {
	if (!Array.isArray(notes) || notes.length > 6) return null;
	const cleaned = [];
	for (const note of notes) {
		if (note?.kind !== "progress" && note?.kind !== "open" || typeof note.text !== "string") return null;
		const text = cleanReviewText(note.text);
		if (text === null || text.length > 220 || !/^I(?: |['’])/u.test(text) || !canSendWorkReviewText(text)) return null;
		cleaned.push({
			kind: note.kind,
			text
		});
	}
	return cleaned;
}
function readValidNotes(db, key, day) {
	try {
		const saved = readWorkNotes(db, key, day.fingerprint, day.sourceHash);
		if (saved) {
			const notes = validNotes(saved.notes);
			if (notes && (!saved.partial || notes.length > 0)) return {
				notes,
				partial: saved.partial
			};
		}
	} catch (error) {
		if (!(error instanceof SyntaxError)) throw error;
	}
	return null;
}
async function prepareWorkReview(db, scope, evidence, local, signal) {
	if (signal.aborted) throw abortError();
	const deadline = performance.now() + PREPARATION_READ_MS;
	const input = {
		startDate: scope.start,
		endDate: evidence.endDate,
		items: []
	};
	const candidates = [];
	const uncached = [];
	const missing = /* @__PURE__ */ new Set();
	const limited = /* @__PURE__ */ new Set();
	const eligibleDays = /* @__PURE__ */ new Set();
	let unattributedPrs = 0;
	const noteStates = readWorkNoteStates(db, evidence.sessionDays.flatMap(({ cacheKey }) => [preparedWorkNoteKey(cacheKey), cacheKey]));
	for (const pr of evidence.prs) {
		if (!pr.mine && (!evidence.githubOwnerKnown || !pr.author)) {
			unattributedPrs += 1;
			continue;
		}
		const kind = pr.mine ? "shipped" : "team";
		const group = `pr:${pr.id}`;
		const title = canSendWorkReviewText(pr.title) ? pr.title : `Pull request #${pr.number}`;
		const citation = {
			kind: "pr",
			id: pr.id,
			label: `${pr.repo}#${pr.number} · ${title}`,
			repo: pr.repo,
			date: pr.date
		};
		candidates.push(itemCandidate({
			date: pr.date,
			repo: pr.repo,
			group,
			kind,
			key: group,
			priority: 0
		}, {
			kind,
			date: pr.date,
			...ID_PLACEHOLDER,
			text: boundedText(title, MAX_TITLE_BYTES)
		}, citation, group));
	}
	for (const unit of evidence.sessionDays) {
		if (signal.aborted) throw abortError();
		const group = `session:${unit.group}`;
		const rank = {
			date: unit.date,
			repo: unit.repo,
			group,
			key: unit.id
		};
		const title = unit.title && canSendWorkReviewText(unit.title) ? unit.title : null;
		const citation = {
			kind: "session",
			id: String(unit.sessionId),
			label: title ?? `${unit.provider === "codex" ? "Codex" : "Claude Code"} session`,
			date: unit.date,
			repo: unit.repo
		};
		const availableKeys = [preparedWorkNoteKey(unit.cacheKey), unit.cacheKey].filter((key) => {
			const saved = noteStates.get(key);
			return saved?.hash === unit.fingerprint && saved.sourceHash === unit.sourceHash;
		});
		availableKeys.sort((a, b) => Number(noteStates.get(a)?.partial) - Number(noteStates.get(b)?.partial));
		let cached = false;
		for (const key of availableKeys) {
			const saved = readValidNotes(db, key, unit);
			if (!saved) continue;
			const { notes } = saved;
			cached = true;
			if (saved.partial) missing.add(unit.id);
			if (notes.length) eligibleDays.add(unit.id);
			for (const [index, { kind, text }] of notes.entries()) {
				const candidate = itemCandidate({
					...rank,
					kind,
					key: `${unit.id}:${index}`,
					priority: 0
				}, {
					kind,
					date: unit.date,
					...ID_PLACEHOLDER,
					text
				}, {
					...citation,
					notes: [text]
				}, JSON.stringify([
					group,
					kind,
					dedupeText(text)
				]));
				candidates.push({
					...candidate,
					unit
				});
			}
			break;
		}
		if (cached) continue;
		const hasFiles = local !== void 0 && unit.transcript.files.some((file) => file !== null);
		if (!hasFiles) missing.add(unit.id);
		if (hasFiles || title) {
			eligibleDays.add(unit.id);
			uncached.push({
				...rank,
				kind: unit.provider,
				priority: hasFiles ? 0 : 1,
				unit,
				citation,
				title
			});
		}
	}
	const shortlist = representative(uncached, 12);
	const reads = local ? await readWorkReviewTranscriptBatch(shortlist.map(({ unit }) => unit), local, signal, {
		files: MAX_TRANSCRIPT_FILES,
		decodedBytes: MAX_TRANSCRIPT_BYTES,
		bytesPerFile: MAX_FILE_BYTES,
		deadline
	}) : [];
	if (signal.aborted) throw abortError();
	for (const [index, candidate] of shortlist.entries()) {
		const { unit, citation } = candidate;
		const read = reads[index];
		const usableTurns = (read?.turns ?? []).filter(({ text }) => canSendWorkReviewText(text));
		const filtered = read !== void 0 && usableTurns.length !== read.turns.length;
		if (!read || read.partial || filtered) missing.add(unit.id);
		if (read?.limited) limited.add(unit.id);
		const excerpts = selectedTurns(usableTurns);
		if (excerpts.clipped) limited.add(unit.id);
		const title = excerpts.turns.length || !candidate.title ? null : boundedText(candidate.title, MAX_TITLE_BYTES);
		if (!title && excerpts.turns.length === 0) {
			if (!read?.limited) eligibleDays.delete(unit.id);
			continue;
		}
		const partial = !read || read.partial || read.limited || excerpts.clipped || filtered;
		const firstRequest = excerpts.turns.findIndex(({ role }) => role === "user");
		const lastResult = excerpts.turns.findLastIndex(({ role }) => role === "assistant");
		const paired = firstRequest >= 0 && firstRequest < lastResult;
		const item = {
			kind: "session",
			date: unit.date,
			...ID_PLACEHOLDER,
			title,
			turns: excerpts.turns
		};
		const ranked = itemCandidate({
			...candidate,
			kind: "session",
			priority: title ? 2 : 1
		}, item, citation, JSON.stringify([
			candidate.group,
			item.turns.map(({ role, text }) => [role, dedupeText(text)]),
			title && dedupeText(title)
		]));
		candidates.push({
			...ranked,
			unit,
			fresh: {
				unit,
				partial,
				cacheKey: preparedWorkNoteKey(unit.cacheKey),
				cacheable: !read?.limited,
				cacheEmpty: paired && !partial
			}
		});
	}
	const seen = /* @__PURE__ */ new Set();
	let bytes = Buffer.byteLength(JSON.stringify(input));
	const addedBytes = (candidate) => candidate.bytes + (seen.size === 0 ? 0 : 1);
	const selected = representative(candidates, 48, (candidate) => !seen.has(candidate.duplicate) && bytes + addedBytes(candidate) <= 24576, (candidate) => {
		bytes += addedBytes(candidate);
		seen.add(candidate.duplicate);
	});
	const sources = /* @__PURE__ */ new Map();
	const fresh = /* @__PURE__ */ new Map();
	const groups = /* @__PURE__ */ new Map();
	const usedDays = /* @__PURE__ */ new Set();
	const includedPrs = new Map(selected.filter(({ citation }) => citation.kind === "pr").map(({ citation }) => [citation.id, citation]));
	const opaque = (prefix, index) => `${prefix}${String(index + 1).padStart(4, "0")}`;
	const items = selected.map(({ item, group, citation, unit, fresh: day }, index) => {
		const id = opaque("e", index);
		const groupId = groups.get(group) ?? opaque("g", groups.size);
		groups.set(group, groupId);
		if (unit) usedDays.add(unit.id);
		if (day) fresh.set(id, day);
		sources.set(id, [citation, ...unit?.linkedPrIds.flatMap((pr) => includedPrs.get(pr) ?? []) ?? []]);
		return {
			...item,
			id,
			group: groupId
		};
	});
	const coverage = [...evidence.coverage, `Used ${includedPrs.size} of ${evidence.prs.length} scoped merged pull requests and ${usedDays.size} of ${evidence.sessionDays.length} scoped session-days.`];
	if (unattributedPrs) coverage.push(`Author attribution was unavailable for ${unattributedPrs} merged pull request${unattributedPrs === 1 ? "" : "s"}.`);
	const omittedPrs = evidence.prs.length - includedPrs.size - unattributedPrs;
	const omittedDays = eligibleDays.size - usedDays.size;
	if (omittedPrs || omittedDays) coverage.push(`Evidence limits or repeated evidence excluded ${omittedPrs} merged pull requests and ${sessionDays(omittedDays)}.`);
	if (limited.size) coverage.push(`Transcript excerpts hit evidence limits for ${sessionDays(limited.size)}.`);
	if (missing.size) coverage.push(`Excerpts were missing or incomplete for ${sessionDays(missing.size)}.`);
	return {
		input: {
			...input,
			items
		},
		sources,
		fresh,
		coverage,
		omitted: Boolean(omittedPrs || omittedDays || limited.size),
		unavailable: Boolean(unattributedPrs || missing.size)
	};
}
// src/server/services/work-review/service.js
var WORKER_ERRORS = {
	sign_in_required: "Check your provider connection in Sources & repos before trying Work Review again.",
	model_unavailable: "The model is unavailable for this Work Review connection.",
	usage_limit: "Your ChatGPT plan or this app has reached its usage limit. Check Manage usage.",
	not_eligible: "This account or workspace does not allow plan use for Work Review.",
	unsupported: "This connection cannot complete restricted Work Review requests.",
	timeout: "The request to OpenAI timed out. You can retry this update.",
	unavailable: "OpenAI could not complete the request. Check your connection and try again.",
	invalid_output: "HQ couldn’t validate the Work Review response. Try generating it again."
};
var AUTOMATION_ENABLED = "work_review_automatic_refresh";
var WAITING_FOR_CONNECTION = "waiting_for_connection";
var LAST_AUTOMATIC_ATTEMPT = "work_review_last_automatic_attempt";
var AUTOMATIC_INTERVAL_MS = 216e5;
var AutomationConsent = z.object({
	provider: WorkReviewProvider,
	source: WorkReviewConnectionSource,
	connectionId: z.string().nullable()
});
function citations(groups) {
	const result = /* @__PURE__ */ new Map();
	for (const group of groups) for (const ref of group) {
		const key = JSON.stringify([
			ref.kind,
			ref.id,
			ref.date
		]);
		const earlier = result.get(key);
		result.set(key, earlier?.notes && ref.notes ? {
			...ref,
			notes: [.../* @__PURE__ */ new Set([...earlier.notes, ...ref.notes])]
		} : ref);
	}
	return [...result.values()];
}
async function summarizeBatch(worker, scope, batch, run) {
	run.check();
	const entries = batch.map((item, index) => ({
		id: String(index),
		kind: item.kind,
		text: item.text,
		group: item.group
	}));
	const summary = await worker.summarize({
		startDate: scope.start,
		endDate: scope.end,
		items: entries
	}, run.signal);
	const resolve = (ids, kind) => {
		if (!ids.length) throw new Error("Missing citation");
		return ids.map((id) => {
			const index = Number(id);
			const item = batch[index];
			if (!item || String(index) !== id || kind && item.kind !== kind) throw new Error("Invalid citation");
			return item;
		});
	};
	const headlineEvidence = citations(resolve(summary.ids).map((item) => item.evidence));
	const bullets = summary.bullets.map((bullet) => {
		const sources = resolve(bullet.ids, bullet.kind);
		return {
			kind: bullet.kind,
			text: bullet.text,
			group: sources[0].group,
			evidence: citations(sources.map((item) => item.evidence))
		};
	});
	return {
		headline: summary.headline,
		headlineEvidence,
		bullets
	};
}
async function mapLimit(inputs, limit, task) {
	const results = new Array(inputs.length);
	let next = 0;
	let failure;
	const lane = async () => {
		while (!failure && next < inputs.length) {
			const index = next++;
			try {
				results[index] = await task(inputs[index]);
			} catch (error) {
				failure ??= { error };
			}
		}
	};
	await Promise.all(Array.from({ length: Math.min(limit, inputs.length) }, lane));
	if (failure) throw failure.error;
	return results;
}
var SUMMARY_CONCURRENCY = 4;
async function compose(worker, scope, items, run) {
	let compacted = items;
	while (compacted.length > 80) {
		const batches = [];
		for (const kind of [
			"shipped",
			"team",
			"progress",
			"open"
		]) {
			const section = compacted.filter((item) => item.kind === kind);
			for (let offset = 0; offset < section.length; offset += 80) batches.push({
				kind,
				batch: section.slice(offset, offset + 80)
			});
		}
		const results = await mapLimit(batches, SUMMARY_CONCURRENCY, ({ batch }) => summarizeBatch(worker, scope, batch, run));
		const next = [];
		results.forEach((result, index) => {
			const { kind, batch } = batches[index];
			if (result.bullets.length) next.push(...result.bullets);
			else next.push({
				kind,
				text: result.headline,
				group: batch[0].group,
				evidence: result.headlineEvidence
			});
		});
		compacted = next;
	}
	const result = await summarizeBatch(worker, scope, compacted, run);
	const bullets = result.bullets.map(({ kind, text, evidence }) => ({
		kind,
		text,
		evidence
	}));
	return {
		headline: result.headline,
		headlineEvidence: result.headlineEvidence,
		bullets
	};
}
function createWorkReviewService({ db, timezone, now, local, worker, accountStatus, onAutomationEnabled, providers, onTiming, onFailure }) {
	let active = null;
	let failure = null;
	let empty = null;
	let closed = false;
	let accountChanges = 0;
	let consentRevision = 0;
	let accountRevision = 0;
	function timing(stage, started) {
		onTiming?.(stage, Math.round(performance.now() - started));
	}
	function providerPort(provider, source) {
		return providers?.find((port) => port.provider === provider && port.source === source);
	}
	async function getAccount() {
		if (!providers) return;
		const results = await Promise.all(providers.map(async (port) => ({
			...(await port.read()).account,
			provider: port.provider,
			source: port.source
		})));
		const preferred = ["chatgpt", "claude"].flatMap((provider) => {
			const entries = results.filter((entry) => entry.provider === provider);
			const entry = entries.find(({ status }) => status === "connected") ?? entries[0];
			return entry ? [entry] : [];
		});
		const primary = preferred.find(({ status }) => status === "connected") ?? preferred[0];
		return {
			status: primary?.status ?? "unavailable",
			message: primary?.message ?? null,
			account: primary?.account ?? null,
			providers: preferred
		};
	}
	function selection(raw, nowMs = now()) {
		const scope = resolveUsageScope(db, raw, {
			nowMs,
			timezone
		});
		if (scope.ignoredRepos?.length) throw new ApiError("invalid_input", "Select a known repository for this review.");
		return {
			scope,
			key: JSON.stringify([
				scope.start,
				scope.end,
				timezone,
				[...scope.repos].sort(),
				scope.provider,
				scope.author,
				getMeta(db, "github_login")?.toLowerCase() ?? null
			])
		};
	}
	function state(scope, key, version, inputs) {
		const versions = reviewVersions(db, key);
		const chosen = version ?? versions[0];
		const saved = chosen === void 0 ? null : readVersion(db, key, chosen);
		if (version !== void 0 && !saved) throw new ApiError("not_found", "This review version is unavailable.");
		const running = active?.key === key ? active : null;
		const progress = version === void 0 ? running?.progress : void 0;
		const failed = version === void 0 && failure?.key === key ? failure : null;
		const fingerprint = running?.fingerprint ?? (saved || empty?.key === key ? (inputs ?? collectWorkReviewEvidence(db, scope, now())).fingerprint : void 0);
		const emptyResult = version === void 0 && !running && empty?.key === key && empty.fingerprint === fingerprint ? empty : null;
		const coverage = progress?.coverage ?? failed?.coverage ?? emptyResult?.coverage;
		const slow = progress && running && performance.now() - running.started >= 15e3;
		return {
			status: running && version === void 0 ? "running" : failed ? "failed" : "idle",
			message: slow ? "This review is taking longer than expected. You can keep using Agent HQ while it finishes." : failed?.message ?? emptyResult?.message ?? null,
			review: saved?.review ?? null,
			versions,
			changed: saved !== null && saved.hash !== fingerprint,
			...emptyResult ? { empty: true } : {},
			...progress ? { phase: progress.stage === "prepare" ? "preparing" : "writing" } : {},
			...coverage ? { coverage } : {},
			locked: scope.end < todayIn(now(), timezone)
		};
	}
	async function generatePreparedVersion(write, scope, key, evidence, version, run, progress) {
		run.check();
		const preparing = performance.now();
		const prepared = await prepareWorkReview(db, scope, evidence, local, run.signal);
		timing("prepare", preparing);
		run.check();
		const { coverage } = prepared;
		progress.coverage = coverage;
		progress.stage = "write";
		const writing = performance.now();
		const result = prepared.input.items.length ? await write(prepared.input, run.signal) : null;
		timing("write", writing);
		const completedAt = now();
		run.check(completedAt);
		progress.stage = "save";
		if (result?.omissions) {
			const { noteGroups, claims } = result.omissions;
			const excluded = [...claims ? [`${claims} draft ${claims === 1 ? "claim" : "claims"}`] : [], ...noteGroups ? [`${noteGroups} session note ${noteGroups === 1 ? "group" : "groups"}`] : []];
			coverage.push(`HQ omitted ${excluded.join(" and ")} during validation.`);
		}
		const summary = result?.summary;
		const evaluated = new Map(result?.notes.map(({ id, notes }) => [id, notes]));
		const resolve = (ids, kind) => citations(ids.map((id) => {
			const refs = prepared.sources.get(id);
			if (!refs?.length) throw new Error("Invalid Work Review citation");
			const notes = evaluated.get(id)?.filter((note) => kind === void 0 || note.kind === kind);
			return refs.map((ref) => ref.kind === "session" && notes ? {
				...ref,
				notes: notes.map((note) => note.text)
			} : ref);
		}));
		const review = summary ? {
			version,
			createdAt: new Date(completedAt).toISOString(),
			headline: summary.headline,
			headlineEvidence: resolve(summary.ids),
			bullets: summary.bullets.map(({ ids, kind, text }) => ({
				kind,
				text,
				evidence: resolve(ids, kind)
			})),
			coverage
		} : null;
		const saving = performance.now();
		inTransaction(db, () => {
			for (const [id, notes] of evaluated) {
				const fresh = prepared.fresh.get(id);
				if (!fresh) throw new Error("Invalid Work Review session note");
				if (!fresh.cacheable || !notes.length && !fresh.cacheEmpty) continue;
				saveWorkNotes(db, fresh.cacheKey, fresh.unit.fingerprint, fresh.unit.sourceHash, utcBounds(fresh.unit.date, timezone).start, notes, fresh.partial);
			}
			if (review) saveVersion(db, key, utcBounds(scope.start, timezone).start, evidence.fingerprint, review);
		});
		timing("save", saving);
		if (!summary && prepared.omitted) failure = {
			key,
			coverage,
			message: "HQ found activity, but no usable evidence fit the review limits."
		};
		else if (!summary && prepared.unavailable) failure = {
			key,
			coverage,
			message: "HQ found activity for these dates, but no usable evidence for a Work Review."
		};
		else if (!summary) empty = {
			key,
			fingerprint: evidence.fingerprint,
			coverage,
			message: "The selected evidence did not contain a work update for these dates."
		};
	}
	async function generateVersion(worker, scope, key, inputs, version, run) {
		run.check();
		const items = [];
		const prs = /* @__PURE__ */ new Map();
		for (const pr of inputs.prs) {
			const ref = {
				kind: "pr",
				id: pr.id,
				label: `${pr.repo}#${pr.number} · ${pr.title}`,
				repo: pr.repo,
				date: pr.date
			};
			prs.set(pr.id, ref);
			items.push({
				kind: pr.mine ? "shipped" : "team",
				text: pr.title,
				group: `pr:${pr.id}`,
				evidence: [ref]
			});
		}
		let partialDays = 0;
		for (const unit of inputs.sessionDays) {
			run.check();
			let saved = readWorkNotes(db, unit.cacheKey, unit.fingerprint, unit.sourceHash);
			if (!saved) {
				const result = local ? await readWorkReviewTurns(unit, local, run.signal) : {
					turns: [],
					partial: true
				};
				run.check();
				const notes = unit.title || result.turns.length ? await worker.extract({
					date: unit.date,
					title: result.turns.length ? null : unit.title,
					turns: result.turns
				}, run.signal) : [];
				run.check();
				saved = {
					notes,
					partial: result.partial || !result.turns.length
				};
				saveWorkNotes(db, unit.cacheKey, unit.fingerprint, unit.sourceHash, utcBounds(unit.date, timezone).start, notes, saved.partial);
			}
			if (saved.partial) partialDays++;
			const session = {
				kind: "session",
				id: String(unit.sessionId),
				label: unit.title ?? `${unit.provider === "codex" ? "Codex" : "Claude Code"} session`,
				date: unit.date,
				repo: unit.repo
			};
			const linked = unit.linkedPrIds.flatMap((id) => prs.get(id) ?? []);
			for (const note of saved.notes) items.push({
				kind: note.kind,
				text: note.text,
				group: unit.group,
				evidence: [{
					...session,
					notes: [note.text]
				}, ...linked]
			});
		}
		if (items.length === 0) {
			run.check();
			empty = {
				key,
				fingerprint: inputs.fingerprint
			};
			return;
		}
		const result = await compose(worker, scope, items, run);
		const completedAt = now();
		run.check(completedAt);
		const coverage = [...inputs.coverage];
		if (partialDays) coverage.push(`Excerpts were missing or incomplete for ${partialDays} session-day${partialDays === 1 ? "" : "s"}. The update uses the available evidence.`);
		const review = {
			...result,
			version,
			createdAt: new Date(completedAt).toISOString(),
			coverage
		};
		saveVersion(db, key, utcBounds(scope.start, timezone).start, inputs.fingerprint, review);
	}
	function read(raw, version) {
		const { key, scope } = selection(raw);
		return state(scope, key, version);
	}
	function start(selectedWorker, source, scope, key, evidence, version, automatic) {
		const controller = new AbortController();
		const generationStart = performance.now();
		const deadline = automatic ? utcBounds(scope.end, timezone).end : null;
		const timer = deadline === null ? void 0 : setTimeout(() => controller.abort(), deadline - now()).unref();
		const run = {
			signal: controller.signal,
			check(at) {
				if (deadline !== null && (at ?? now()) >= deadline) controller.abort();
				controller.signal.throwIfAborted();
			}
		};
		failure = null;
		if (empty?.key === key) empty = null;
		const write = source === "sources" ? selectedWorker.write : void 0;
		const prs = evidence.prs.length;
		const days = evidence.sessionDays.length;
		const progress = write ? {
			stage: "prepare",
			coverage: [`${prs} merged ${prs === 1 ? "PR" : "PRs"} and ${days} ${days === 1 ? "session-day" : "session-days"} in this scope.`]
		} : void 0;
		const done = Promise.resolve().then(() => write && progress ? generatePreparedVersion(write, scope, key, evidence, version, run, progress) : generateVersion(selectedWorker, scope, key, evidence, version, run)).catch((error) => {
			if (controller.signal.aborted) return;
			const workerError = error instanceof WorkReviewWorkerError ? error : void 0;
			const code = workerError?.code ?? "unexpected";
			failure = {
				key,
				message: Object.hasOwn(WORKER_ERRORS, code) ? WORKER_ERRORS[code] : write ? "The review could not be completed. Try generating it again." : "The review could not be completed. Try again to reuse the notes already prepared.",
				...progress ? { coverage: progress.coverage } : {}
			};
			try {
				onFailure?.({
					stage: progress?.stage ?? "legacy",
					code,
					...workerError?.outputIssue ? { outputIssue: workerError.outputIssue } : {},
					elapsedMs: Math.round(performance.now() - generationStart)
				});
			} catch {}
		}).finally(() => {
			clearTimeout(timer);
			active = null;
			timing("generation", generationStart);
		});
		active = {
			key,
			automatic,
			source,
			controller,
			done,
			fingerprint: evidence.fingerprint,
			started: generationStart,
			...progress ? { progress } : {}
		};
		return done;
	}
	function assessGeneration(raw, revision, regenerateVersion, source = "legacy") {
		const started = performance.now();
		const { scope, key } = selection(raw);
		if (closed || !readSetupState(db).complete) throw new ApiError("invalid_input", "Finish setup before generating a work review.");
		if (regenerateVersion === void 0 && active?.key === key) return state(scope, key);
		const evidence = collectWorkReviewEvidence(db, scope, now());
		const current = state(scope, key, void 0, evidence);
		timing("scope", started);
		if (regenerateVersion !== void 0) {
			if (!current.versions.includes(regenerateVersion)) throw new ApiError("invalid_input", "Select an existing review version to regenerate.");
			if (current.versions[0] !== regenerateVersion) return current;
		} else if (current.review && !current.changed) return current;
		if (current.review && current.locked && !revision) throw new ApiError("invalid_input", "Create a revision to update this saved review.");
		if (active?.key === key) return current;
		if (active) throw new ApiError("refresh_running", "Another work review is being generated. Try again when it finishes.");
		if (accountChanges > 0) throw new ApiError("refresh_running", "Wait for the Work Review connection to finish changing.");
		if (source === "sources" && !evidence.prs.length && !evidence.sessionDays.length) return emptyScope(scope, key, evidence);
		return {
			scope,
			key,
			evidence,
			version: (current.versions[0] ?? 0) + 1
		};
	}
	function emptyScope(scope, key, evidence) {
		failure = null;
		empty = {
			key,
			fingerprint: evidence.fingerprint
		};
		return state(scope, key, void 0, evidence);
	}
	function beginGeneration(request, selectedWorker, source) {
		if (!selectedWorker) throw new ApiError("upstream_unavailable", "Connect an eligible provider in Sources & repos before generating a Work Review.");
		const { scope, key, evidence, version } = request;
		if (!evidence.prs.length && !evidence.sessionDays.length) return emptyScope(scope, key, evidence);
		start(selectedWorker, source, scope, key, evidence, version, false);
		return state(scope, key, void 0, evidence);
	}
	async function manualWorker(port) {
		if (port?.manualWorker) try {
			return await port.manualWorker();
		} catch (error) {
			if (error instanceof WorkReviewWorkerError && error.code === "sign_in_required") return void 0;
			throw error;
		}
		const connectionId = (await port?.read())?.connectionId;
		return port && connectionId ? port.worker(connectionId) : void 0;
	}
	function generate(raw, revision, regenerateVersion) {
		const request = assessGeneration(raw, revision, regenerateVersion);
		if (!("evidence" in request)) return request;
		return beginGeneration(request, accountStatus && accountStatus() !== "connected" ? void 0 : worker, "legacy");
	}
	async function requestGeneration(raw, revision, provider = "chatgpt", source = "legacy", regenerateVersion) {
		if (!providers) return generate(raw, revision, regenerateVersion);
		const port = providerPort(provider, source);
		const at = accountRevision;
		const capturing = performance.now();
		const nativeBinding = port?.manualWorker !== void 0;
		const boundWorker = nativeBinding ? await manualWorker(port) : void 0;
		if (nativeBinding) timing("account", capturing);
		let request = assessGeneration(raw, revision, regenerateVersion, source);
		if (!("evidence" in request)) return request;
		const checking = performance.now();
		const selectedWorker = nativeBinding ? boundWorker : await manualWorker(port);
		if (!nativeBinding) timing("account", checking);
		if (at !== accountRevision) throw new ApiError("refresh_running", "The Work Review connection changed. Try again.");
		if (closed || active || accountChanges > 0 || !readSetupState(db).complete || selection(raw).key !== request.key || (reviewVersions(db, request.key)[0] ?? 0) + 1 !== request.version) {
			request = assessGeneration(raw, revision, regenerateVersion, source);
			if (!("evidence" in request)) return request;
		}
		return beginGeneration(request, selectedWorker, source);
	}
	function readConsent() {
		const raw = getMeta(db, AUTOMATION_ENABLED);
		if (!raw || raw === "0") return null;
		if (raw === "1" || raw === WAITING_FOR_CONNECTION) return {
			provider: "chatgpt",
			source: "legacy",
			connectionId: null
		};
		try {
			const parsed = AutomationConsent.safeParse(JSON.parse(raw));
			return parsed.success ? parsed.data : null;
		} catch {
			return null;
		}
	}
	function getAutomation() {
		const consent = readConsent();
		if (!consent) return { enabled: false };
		return providers ? {
			enabled: true,
			provider: consent.provider,
			source: consent.source
		} : { enabled: true };
	}
	async function readAutomation() {
		const consent = readConsent();
		const setting = getAutomation();
		if (!providers || !consent) return setting;
		const at = consentRevision;
		const connectionId = (await providerPort(consent.provider, consent.source)?.read())?.connectionId;
		if (at !== consentRevision) return getAutomation();
		return {
			...setting,
			ready: !!connectionId && (!consent.connectionId || consent.connectionId === connectionId)
		};
	}
	async function setAutomation(enabled, provider = "chatgpt", source = "legacy") {
		if (enabled) {
			if (accountChanges > 0) throw new ApiError("refresh_running", "Work Review is changing its connection. Try again when it finishes.");
			if (closed || !readSetupState(db).complete) throw new ApiError("invalid_input", "Finish setup before enabling automatic Work Review.");
			const current = readConsent();
			if (current) {
				if (providers && (provider !== current.provider || source !== current.source)) throw new ApiError("refresh_running", "Turn off automatic refresh before changing its provider.");
				return readAutomation();
			}
			if (providers) {
				if (provider !== "chatgpt" && !providerPort(provider, source)) throw new ApiError("invalid_input", "That provider is unavailable for automatic Work Review.");
				const at = ++consentRevision;
				const connectionId = (await providerPort(provider, source)?.read())?.connectionId ?? null;
				if (at !== consentRevision || closed || accountChanges > 0) throw new ApiError("refresh_running", "The automatic refresh setting changed. Try again.");
				setMeta(db, AUTOMATION_ENABLED, JSON.stringify({
					provider,
					source,
					connectionId
				}));
				if (connectionId) onAutomationEnabled?.();
				return {
					...getAutomation(),
					ready: connectionId !== null
				};
			}
			const connected = worker && accountStatus?.() === "connected";
			setMeta(db, AUTOMATION_ENABLED, connected ? "1" : WAITING_FOR_CONNECTION);
			if (connected) onAutomationEnabled?.();
		} else {
			consentRevision++;
			setMeta(db, AUTOMATION_ENABLED, "0");
			if (active?.automatic) await cancel();
		}
		return getAutomation();
	}
	async function tick() {
		if (closed || active || accountChanges > 0 || !readSetupState(db).complete) return;
		const consent = readConsent();
		if (!consent) return;
		const revision = consentRevision;
		let selectedWorker = worker;
		if (providers) {
			const port = providerPort(consent.provider, consent.source);
			const connectionId = (await port?.read())?.connectionId;
			if (!connectionId || !port || consent.connectionId && connectionId !== consent.connectionId) return;
			if (closed || active || accountChanges > 0 || revision !== consentRevision) return;
			if (!consent.connectionId) {
				consentRevision++;
				setMeta(db, AUTOMATION_ENABLED, JSON.stringify({
					...consent,
					connectionId
				}));
			}
			selectedWorker = port.worker(connectionId);
		} else if (accountStatus?.() !== "connected") return;
		else if (getMeta(db, AUTOMATION_ENABLED) === WAITING_FOR_CONNECTION) setMeta(db, AUTOMATION_ENABLED, "1");
		if (!selectedWorker) return;
		const at = now();
		const previous = getMeta(db, LAST_AUTOMATIC_ATTEMPT);
		if (previous !== null && at - Number(previous) < AUTOMATIC_INTERVAL_MS) return;
		const { scope, key } = selection({}, at);
		const evidence = collectWorkReviewEvidence(db, scope, at);
		const version = reviewVersions(db, key)[0] ?? 0;
		if (!evidence.prs.length && !evidence.sessionDays.length) {
			empty = {
				key,
				fingerprint: evidence.fingerprint
			};
			return;
		}
		if (version > 0 && readVersion(db, key, version)?.hash === evidence.fingerprint) return;
		setMeta(db, LAST_AUTOMATIC_ATTEMPT, String(at));
		await start(selectedWorker, consent.source, scope, key, evidence, version + 1, true);
	}
	async function cancel() {
		active?.controller.abort();
		await active?.done;
		failure = null;
	}
	async function whileChangingAccount(change) {
		accountChanges++;
		accountRevision++;
		consentRevision++;
		try {
			return await change();
		} finally {
			accountChanges--;
		}
	}
	async function disconnect(source = "legacy") {
		for (const port of providers ?? []) if (port.source === source) port.invalidate?.();
		consentRevision++;
		if (readConsent()?.source === source) setMeta(db, AUTOMATION_ENABLED, "0");
		if (active?.source === source) await cancel();
	}
	async function prepareSignIn(newProfile) {
		const consent = readConsent();
		const waiting = providers ? consent?.source === "legacy" && consent.connectionId === null : getMeta(db, AUTOMATION_ENABLED) === WAITING_FOR_CONNECTION;
		if (newProfile || !waiting) await disconnect();
	}
	return {
		read,
		generate,
		requestGeneration,
		getAccount,
		getAutomation,
		readAutomation,
		setAutomation,
		tick,
		prepareSignIn,
		whileChangingAccount,
		disconnect,
		idle: async () => {
			await active?.done;
		},
		cancel,
		close: () => {
			closed = true;
			return cancel();
		}
	};
}
// src/server/integrations/workReviewAuth/callback.js
var LOOPBACK = "127.0.0.1";
var PATH = "/auth/callback";
function reply({ status, message }) {
	return new Response(message, {
		status,
		headers: {
			"Content-Type": "text/plain; charset=utf-8",
			"Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
			"Cache-Control": "no-store",
			"Referrer-Policy": "no-referrer",
			"X-Content-Type-Options": "nosniff",
			Connection: "close"
		}
	});
}
async function listenForWorkReviewCallback(handle) {
	let origin = "";
	let host = "";
	const server = createAdaptorServer({
		overrideGlobalObjects: false,
		serverOptions: {
			maxHeaderSize: 8192,
			requestTimeout: 1e4
		},
		fetch: async (_request, { incoming: request }) => {
			if (request.headers.host !== host || request.socket.remoteAddress !== LOOPBACK) return reply({
				status: 421,
				message: "Open the callback on the Work Review installation computer."
			});
			const raw = request.url ?? "";
			if (request.method !== "GET" || !raw.startsWith(`${PATH}?`)) return reply({
				status: 404,
				message: "The ChatGPT sign-in callback was not found."
			});
			try {
				return reply(await handle(new URL(raw, origin).searchParams));
			} catch {
				return reply({
					status: 502,
					message: "ChatGPT sign-in could not be completed. Return to Work Review and try again."
				});
			}
		}
	});
	server.on("clientError", (_error, socket) => socket.destroy());
	await new Promise((resolve, reject) => {
		server.once("error", reject);
		server.listen(0, LOOPBACK, () => {
			server.removeListener("error", reject);
			resolve();
		});
	});
	const address = server.address();
	if (address === null || typeof address === "string") {
		server.close();
		throw new Error("The ChatGPT callback address is unavailable.");
	}
	host = `${LOOPBACK}:${address.port}`;
	origin = `http://${host}`;
	let closed = null;
	return {
		uri: `${origin}${PATH}`,
		close(force = false) {
			closed ??= new Promise((resolve) => server.close(() => resolve()));
			if (force) server.closeAllConnections();
			return closed;
		}
	};
}
// src/server/integrations/workReviewAuth/protocol.js
var ISSUER = "https://auth.openai.com";
var RESOURCE = "https://api.openai.com/v1";
var PLAN_SCOPE = "chatgpt.tokens.use.direct";
var INVOKE_SCOPE = "resource.invoke";
var SCOPES = [
	"openid",
	"profile",
	"email",
	"offline_access",
	INVOKE_SCOPE,
	PLAN_SCOPE
];
var MAX_AUTH_RESPONSE_BYTES = 65536;
var ClientId = z.string().regex(/^oaiapp_[A-Za-z0-9_-]{1,150}$/);
var OpaqueToken = z.string().min(1).max(16384).regex(/^[\x21-\x7e]+$/);
var EpochMs = z.int().positive();
var VerifiedEmail = z.email().max(254);
var Profile = z.strictObject({
	clientId: ClientId,
	subject: z.string().min(1).max(255),
	email: VerifiedEmail.nullable()
});
var Credentials = z.strictObject({
	access: OpaqueToken,
	refresh: OpaqueToken.nullable(),
	accessExpiresAt: EpochMs,
	refreshExpiresAt: EpochMs,
	scopes: z.array(z.string().max(100)).max(30)
});
var TokenResponse = z.object({
	access_token: OpaqueToken,
	refresh_token: OpaqueToken.optional(),
	id_token: OpaqueToken.optional(),
	token_type: z.string().refine((type) => type.toLowerCase() === "bearer"),
	expires_in: z.int().positive().max(86400),
	scope: z.string().max(2048)
});
var TERMINAL_REFRESH = /* @__PURE__ */ new Set([
	"invalid_grant",
	"invalid_refresh_token",
	"token_expired",
	"refresh_token_expired",
	"refresh_token_invalidated",
	"refresh_token_reused",
	"invalid_client"
]);
var WorkReviewAuthError = class extends Error {
	code = "unavailable";
	terminal;
	invalidGrant;
	constructor(message = "Sign in with ChatGPT to generate a Work Review.", terminal = false, invalidGrant = false) {
		super(message);
		this.name = "WorkReviewAuthError";
		this.terminal = terminal;
		this.invalidGrant = invalidGrant;
	}
};
function canUsePlan(credentials) {
	return credentials.scopes.includes(PLAN_SCOPE) && credentials.scopes.includes(INVOKE_SCOPE);
}
function authorizationUrl(params) {
	const clientId = params.profile?.clientId ?? params.retryClientId;
	const query = new URLSearchParams({
		client_id: clientId ?? "dynamic_agent_client",
		ext_agent_host_id: params.hostId,
		response_type: "code",
		redirect_uri: params.redirectUri,
		scope: SCOPES.join(" "),
		resource: RESOURCE,
		state: params.state,
		nonce: params.nonce,
		code_challenge_method: "S256",
		code_challenge: createHash("sha256").update(params.verifier).digest("base64url")
	});
	if (clientId === null) query.set("agent_name_hint", "Agent Productivity HQ");
	if (params.consent) query.set("prompt", "consent");
	return `${ISSUER}/api/accounts/authorize?${query}`;
}
async function boundedJson(response) {
	if (!response.body) return null;
	const chunks = [];
	const reader = response.body.getReader();
	let bytes = 0;
	let finished = false;
	try {
		for (;;) {
			const next = await reader.read();
			if (next.done) {
				finished = true;
				break;
			}
			bytes += next.value.byteLength;
			if (bytes > MAX_AUTH_RESPONSE_BYTES) return null;
			chunks.push(next.value);
		}
		return JSON.parse(Buffer.concat(chunks).toString("utf8"));
	} catch {
		return null;
	} finally {
		if (!finished) await reader.cancel().catch(() => void 0);
		reader.releaseLock();
	}
}
var formHeaders = { "Content-Type": "application/x-www-form-urlencoded" };
async function grant(net, params, now, signal) {
	const response = await net(WORK_REVIEW_TOKEN_URL, {
		method: "POST",
		headers: formHeaders,
		body: new URLSearchParams({
			resource: RESOURCE,
			...params
		}).toString(),
		signal
	});
	const raw = await boundedJson(response);
	if (response.status !== 200) {
		const result = z.object({ error: z.string().max(100) }).safeParse(raw);
		const code = result.success ? result.data.error : null;
		const terminal = code !== null && TERMINAL_REFRESH.has(code);
		throw new WorkReviewAuthError(terminal ? "ChatGPT sign-in has expired. Sign in again." : "ChatGPT could not finish authorizing Work Review. Try again.", terminal, code === "invalid_grant");
	}
	const token = TokenResponse.safeParse(raw);
	if (!token.success || params["grant_type"] === "refresh_token" && !token.data.refresh_token) throw new WorkReviewAuthError("ChatGPT did not return a usable connection. Sign in again.");
	const savedAt = now();
	return {
		credentials: {
			access: token.data.access_token,
			refresh: token.data.refresh_token ?? null,
			accessExpiresAt: savedAt + token.data.expires_in * 1e3,
			refreshExpiresAt: savedAt + 2592e6,
			scopes: token.data.scope.split(/\s+/).filter(Boolean)
		},
		idToken: token.data.id_token
	};
}
var JwtHeader = z.object({
	alg: z.literal("RS256"),
	kid: z.string().min(1).max(255),
	crit: z.never().optional()
});
var JwtClaims = z.object({
	iss: z.literal(ISSUER),
	aud: z.union([z.string(), z.array(z.string()).min(1)]),
	azp: z.string().optional(),
	sub: Profile.shape.subject,
	nonce: z.string(),
	exp: z.int(),
	iat: z.int(),
	nbf: z.int().optional(),
	email: z.unknown().optional(),
	email_verified: z.unknown().optional()
});
var Base64Url = /^[A-Za-z0-9_-]+$/;
var RsaSigningKey = z.object({
	kid: z.string(),
	alg: z.literal("RS256").optional(),
	kty: z.literal("RSA"),
	use: z.literal("sig").optional(),
	key_ops: z.array(z.string()).optional(),
	n: z.string().regex(Base64Url),
	e: z.string().regex(Base64Url)
});
function decode(tokenPart) {
	try {
		if (!Base64Url.test(tokenPart)) return null;
		return JSON.parse(Buffer.from(tokenPart, "base64url").toString("utf8"));
	} catch {
		return null;
	}
}
async function verifyIdentity(net, token, clientId, nonce, now, signal) {
	const invalid = () => new WorkReviewAuthError("ChatGPT identity could not be verified. Sign in again.");
	const parts = token.split(".");
	if (parts.length !== 3) throw invalid();
	const [head, body, signature] = parts;
	const header = JwtHeader.safeParse(decode(head));
	if (!header.success || !Base64Url.test(signature)) throw invalid();
	const response = await net(WORK_REVIEW_JWKS_URL, { signal });
	const raw = await boundedJson(response);
	const jwks = z.object({ keys: z.array(z.unknown()).max(100) }).safeParse(raw);
	if (response.status !== 200 || !jwks.success) throw invalid();
	const matches = jwks.data.keys.flatMap((rawKey) => {
		const key = RsaSigningKey.safeParse(rawKey);
		return key.success && key.data.kid === header.data.kid && (!key.data.key_ops || key.data.key_ops.includes("verify")) ? [key.data] : [];
	});
	if (matches.length !== 1) throw invalid();
	const { n, e } = matches[0];
	try {
		const key = createPublicKey({
			format: "jwk",
			key: {
				kty: "RSA",
				n,
				e
			}
		});
		if (!verify("RSA-SHA256", Buffer.from(`${head}.${body}`), key, Buffer.from(signature, "base64url"))) throw invalid();
	} catch {
		throw invalid();
	}
	const claims = JwtClaims.safeParse(decode(body));
	if (!claims.success) throw invalid();
	const { aud, azp, exp, iat, nbf, sub, email, email_verified } = claims.data;
	const audiences = typeof aud === "string" ? [aud] : aud;
	const second = Math.floor(now() / 1e3);
	if (claims.data.nonce !== nonce || !audiences.includes(clientId) || (audiences.length > 1 || azp !== void 0) && azp !== clientId || exp <= second - 5 || exp <= iat || iat > second + 5 || nbf !== void 0 && nbf > second + 5) throw invalid();
	return {
		clientId,
		subject: sub,
		email: email_verified === true ? VerifiedEmail.safeParse(email).data ?? null : null
	};
}
async function exchangeCode(net, params) {
	const { credentials, idToken } = await grant(net, {
		grant_type: "authorization_code",
		code: params.code,
		client_id: params.clientId,
		code_verifier: params.verifier,
		redirect_uri: params.redirectUri
	}, params.now, params.signal);
	try {
		if (!idToken) throw new WorkReviewAuthError("ChatGPT identity could not be verified. Sign in again.");
		const profile = await verifyIdentity(net, idToken, params.clientId, params.nonce, params.now, params.signal);
		if (params.profile && profile.subject !== params.profile.subject) throw new WorkReviewAuthError("Open the original ChatGPT account, or choose to connect a different account.");
		return {
			credentials,
			profile
		};
	} catch (error) {
		if (credentials.refresh) await revokeGrant(net, params.clientId, credentials.refresh);
		throw error;
	}
}
async function refreshGrant(net, clientId, refresh, now, signal) {
	return (await grant(net, {
		grant_type: "refresh_token",
		client_id: clientId,
		refresh_token: refresh
	}, now, signal)).credentials;
}
async function revokeGrant(net, clientId, token) {
	for (let attempt = 0; attempt < 2; attempt += 1) {
		try {
			const response = await net(WORK_REVIEW_REVOKE_URL, {
				method: "POST",
				headers: formHeaders,
				body: new URLSearchParams({
					client_id: clientId,
					token,
					token_type_hint: "refresh_token"
				}).toString(),
				signal: AbortSignal.timeout(2500)
			});
			await response.body?.cancel().catch(() => void 0);
			if (response.status === 200) return true;
			if (response.status < 500) return false;
		} catch {}
		if (attempt === 0) await setTimeout$1(200);
	}
	return false;
}
// src/server/integrations/workReviewAuth/index.js
var SERVICE = "agent-productivity-work-review";
var AUTHORIZATION_MS = 3e5;
var REFRESH_AHEAD_MS = 6e4;
var REFRESH_TIMEOUT_MS = 5e3;
var STORE_UNAVAILABLE = "The system credential store for Work Review is unavailable.";
var CONSENT_NEEDED = "Enable ChatGPT plan usage to generate a Work Review.";
var CONNECTION_EXPIRED = "Your ChatGPT connection has expired. Sign in again.";
var EXPIRED_SIGN_IN = "The ChatGPT sign-in attempt expired. Return to Work Review and try again.";
var CALLBACK_FAILED = "ChatGPT sign-in could not be completed. Return to Work Review and try again.";
var CALLBACK_INVALID = "This sign-in response does not match the pending Work Review request.";
var CALLBACK_DONE = "ChatGPT sign-in is complete. You can close this tab and return to Work Review.";
var Store = z.strictObject({
	hostId: z.string().regex(/^urn:uuid:[0-9a-f-]{36}$/),
	profile: Profile.nullable(),
	credentials: Credentials.nullable()
}).refine((record) => record.profile !== null || record.credentials === null);
var random = () => randomBytes(32).toString("base64url");
var same = (a, b) => {
	const left = Buffer.from(a);
	const right = Buffer.from(b);
	return left.length === right.length && timingSafeEqual(left, right);
};
var workReviewAccountUnavailable = {
	status: "unavailable",
	account: null,
	message: "ChatGPT sign-in is unavailable on this installation."
};
function createWorkReviewAuth({ keyring, storageId, net, now = Date.now, listen = listenForWorkReviewCallback, onConnected }) {
	const account = createHash("sha256").update(storageId).digest("hex");
	let pending = null;
	let refresh = null;
	let discarding = false;
	let closed = false;
	let message = null;
	let retryClientId = null;
	function read() {
		try {
			const raw = keyring.get(SERVICE, account);
			return raw === null ? null : Store.parse(JSON.parse(raw));
		} catch {
			throw new WorkReviewAuthError(STORE_UNAVAILABLE);
		}
	}
	function write(value) {
		try {
			if (value === null) keyring.delete(SERVICE, account);
			else keyring.set(SERVICE, account, JSON.stringify(Store.parse(value)));
		} catch {
			throw new WorkReviewAuthError(STORE_UNAVAILABLE);
		}
	}
	function isUnexpired(credential) {
		const at = now();
		return credential.accessExpiresAt > at || credential.refresh !== null && credential.refreshExpiresAt > at;
	}
	function status() {
		if (closed) return workReviewAccountUnavailable;
		if (discarding) return {
			status: "disconnected",
			account: null,
			message: null
		};
		let saved;
		try {
			saved = read();
		} catch {
			return {
				...workReviewAccountUnavailable,
				message: STORE_UNAVAILABLE
			};
		}
		const label = saved?.profile ? saved.profile.email ?? "ChatGPT account" : null;
		if (pending && !pending.controller.signal.aborted) return {
			status: "pending",
			account: label,
			message
		};
		const credential = saved?.credentials;
		if (!credential) return {
			status: "disconnected",
			account: label,
			message
		};
		if (isUnexpired(credential)) {
			if (!canUsePlan(credential)) return {
				status: "needs_consent",
				account: label,
				message: message ?? CONSENT_NEEDED
			};
			return {
				status: "connected",
				account: label,
				message
			};
		}
		return {
			status: "disconnected",
			account: label,
			message: CONNECTION_EXPIRED
		};
	}
	function endAttempt(attempt, force) {
		if (pending === attempt) pending = null;
		clearTimeout(attempt.timer);
		if (force) attempt.controller.abort();
		return attempt.callback.then((listener) => listener.close(force), () => void 0);
	}
	async function connect(newProfile = false, clearReviewConsent) {
		if (closed || discarding) throw new WorkReviewAuthError("Work Review sign-in is unavailable right now.");
		if (pending) throw new WorkReviewAuthError("A ChatGPT sign-in is already open. Complete it on the installation computer.");
		let saved = read();
		if (newProfile && saved?.credentials && isUnexpired(saved.credentials)) throw new WorkReviewAuthError("Disconnect the current ChatGPT account before connecting another.");
		if (!saved) {
			saved = {
				hostId: `urn:uuid:${randomUUID()}`,
				profile: null,
				credentials: null
			};
			write(saved);
		}
		const original = saved;
		const selected = newProfile ? null : original.profile;
		const client = newProfile ? null : selected?.clientId ?? retryClientId;
		const state = random();
		const nonce = random();
		const verifier = random();
		const deadline = now() + AUTHORIZATION_MS;
		const controller = new AbortController();
		const consent = selected !== null && original.credentials !== null && !canUsePlan(original.credentials);
		let authorized = false;
		message = null;
		const callbackFailed = (detail) => {
			if (!controller.signal.aborted) message = detail;
			return {
				status: 400,
				message: `${detail} Return to Work Review.`
			};
		};
		const finish = async (query) => {
			if (query.has("error")) return callbackFailed("ChatGPT did not grant access.");
			const code = query.get("code");
			const returned = query.get("client_id");
			const issued = ClientId.safeParse(returned ?? client);
			if (query.getAll("code").length !== 1 || !code || code.length > 4096 || query.getAll("client_id").length > 1 || !issued.success || client !== null && issued.data !== client || query.has("iss") && (query.getAll("iss").length !== 1 || query.get("iss") !== "https://auth.openai.com")) return callbackFailed("ChatGPT returned an incomplete sign-in response.");
			try {
				const listener = await attempt.callback;
				const result = await exchangeCode(net, {
					clientId: issued.data,
					code,
					verifier,
					redirectUri: listener.uri,
					nonce,
					profile: selected,
					now,
					signal: controller.signal
				});
				if (controller.signal.aborted || pending !== attempt || now() >= deadline) {
					if (result.credentials.refresh) await revokeGrant(net, issued.data, result.credentials.refresh);
					return {
						status: 400,
						message: EXPIRED_SIGN_IN
					};
				}
				try {
					write({
						hostId: original.hostId,
						...result
					});
				} catch (error) {
					if (result.credentials.refresh) await revokeGrant(net, issued.data, result.credentials.refresh);
					throw error;
				}
				retryClientId = null;
				authorized = canUsePlan(result.credentials);
				message = authorized ? null : CONSENT_NEEDED;
				return {
					status: 200,
					message: message ? `${message} Return to Work Review.` : CALLBACK_DONE
				};
			} catch (error) {
				if (controller.signal.aborted) return {
					status: 400,
					message: EXPIRED_SIGN_IN
				};
				if (error instanceof WorkReviewAuthError && error.invalidGrant && selected === null) retryClientId = issued.data;
				return callbackFailed(error instanceof WorkReviewAuthError ? error.message : CALLBACK_FAILED);
			}
		};
		const onCallback = async (query) => {
			const returned = query.get("state");
			if (pending !== attempt || attempt.claimed || query.getAll("state").length !== 1 || returned === null || !same(returned, state)) return {
				status: 400,
				message: CALLBACK_INVALID
			};
			if (now() >= deadline) {
				message = EXPIRED_SIGN_IN;
				endAttempt(attempt, false);
				return {
					status: 400,
					message: EXPIRED_SIGN_IN
				};
			}
			attempt.claimed = true;
			attempt.exchange = finish(query);
			try {
				return await attempt.exchange;
			} finally {
				const connected = authorized && pending === attempt;
				endAttempt(attempt, false);
				if (connected) onConnected?.();
			}
		};
		const attempt = {
			controller,
			callback: listen(onCallback),
			state,
			timer: setTimeout(() => {
				if (pending === attempt) {
					message = EXPIRED_SIGN_IN;
					if (attempt.exchange) {
						attempt.controller.abort();
						attempt.callback.then((listener) => listener.close(true), () => void 0);
					} else endAttempt(attempt, true);
				}
			}, AUTHORIZATION_MS).unref(),
			claimed: false,
			exchange: null
		};
		pending = attempt;
		try {
			const listener = await attempt.callback;
			if (!selected) await clearReviewConsent?.();
			if (controller.signal.aborted) throw new WorkReviewAuthError(EXPIRED_SIGN_IN);
			return { url: authorizationUrl({
				profile: selected,
				retryClientId: client,
				hostId: original.hostId,
				redirectUri: listener.uri,
				state: attempt.state,
				nonce,
				verifier,
				consent
			}) };
		} catch {
			await endAttempt(attempt, true);
			throw new WorkReviewAuthError("The computer could not open a ChatGPT callback. Try again.");
		}
	}
	async function stopPending() {
		const attempt = pending;
		if (!attempt) return;
		await Promise.all([endAttempt(attempt, true), attempt.exchange?.catch(() => void 0)]);
	}
	async function discard(forget, cancelReview) {
		if (discarding) throw new WorkReviewAuthError("The ChatGPT connection is already being cleared.");
		discarding = true;
		try {
			await Promise.all([stopPending(), cancelReview?.()]);
			await refresh?.catch(() => void 0);
			let saved = null;
			try {
				saved = read();
			} catch (error) {
				if (!forget) throw error;
				write(null);
			}
			if (saved) write(forget ? null : {
				...saved,
				credentials: null
			});
			retryClientId = null;
			message = null;
			const token = saved?.credentials?.refresh ?? null;
			if (saved?.profile && token && !await revokeGrant(net, saved.profile.clientId, token)) message = "Work Review signed out locally. ChatGPT did not confirm revocation. You can disconnect the app in ChatGPT settings.";
		} finally {
			discarding = false;
		}
	}
	async function renew(saved, profile, previous, token) {
		let replacement;
		try {
			replacement = await refreshGrant(net, profile.clientId, token, now, AbortSignal.timeout(REFRESH_TIMEOUT_MS));
		} catch (error) {
			if (error instanceof WorkReviewAuthError && error.terminal) {
				write({
					...saved,
					credentials: null
				});
				message = error.message;
				throw error;
			}
			if (previous.accessExpiresAt > now()) return previous.access;
			throw new WorkReviewAuthError("ChatGPT could not renew the Work Review connection. Try again.");
		}
		try {
			write({
				...saved,
				credentials: replacement
			});
		} catch (error) {
			if (replacement.refresh) await revokeGrant(net, profile.clientId, replacement.refresh);
			throw error;
		}
		if (!canUsePlan(replacement)) throw new WorkReviewAuthError(CONSENT_NEEDED);
		return replacement.access;
	}
	return {
		status,
		connectionId() {
			if (closed || discarding || pending) return null;
			const saved = read();
			const credential = saved?.credentials;
			if (!saved?.profile || !credential || !isUnexpired(credential) || !canUsePlan(credential)) return null;
			return createHash("sha256").update(JSON.stringify([
				saved.hostId,
				saved.profile.clientId,
				saved.profile.subject
			])).digest("hex");
		},
		hasGrant() {
			try {
				return Boolean(read()?.credentials);
			} catch {
				return false;
			}
		},
		connect,
		async disconnect(cancelReview) {
			await discard(false, cancelReview);
			return status();
		},
		reset: () => discard(true),
		async close() {
			closed = true;
			await stopPending();
			await refresh?.catch(() => void 0);
		},
		async accessToken(signal) {
			signal.throwIfAborted();
			if (closed || discarding || pending) throw new WorkReviewAuthError();
			const saved = read();
			const current = saved?.credentials;
			const profile = saved?.profile;
			if (!current || !profile) throw new WorkReviewAuthError();
			if (!canUsePlan(current)) throw new WorkReviewAuthError(CONSENT_NEEDED);
			const accessLeft = current.accessExpiresAt - now();
			const canRefresh = current.refresh !== null && current.refreshExpiresAt > now();
			if (accessLeft > REFRESH_AHEAD_MS || accessLeft > 0 && !canRefresh) return current.access;
			if (!canRefresh) throw new WorkReviewAuthError(CONNECTION_EXPIRED);
			refresh ??= renew(saved, profile, current, current.refresh).finally(() => {
				refresh = null;
			});
			const token = await refresh;
			signal.throwIfAborted();
			if (closed || discarding) throw new WorkReviewAuthError();
			return token;
		},
		async invalidateAccessToken(rejected) {
			while (refresh) await refresh.catch(() => void 0);
			if (closed || discarding) return;
			const saved = read();
			if (!saved?.credentials || !same(saved.credentials.access, rejected)) return;
			write({
				...saved,
				credentials: null
			});
			message = CONNECTION_EXPIRED;
		}
	};
}
// src/server/http/routes/work-review-account.js
var limit = bodyLimit({
	maxSize: 1024,
	onError() {
		throw new ApiError("invalid_input", "The Work Review sign-in request is too large.");
	}
});
function demand(auth) {
	if (!auth) throw new ApiError("upstream_unavailable", workReviewAccountUnavailable.message);
	return auth;
}
function authorizationError(error) {
	if (error instanceof WorkReviewAuthError) throw new ApiError("upstream_unavailable", error.message);
	throw error;
}
function workReviewAccountRoutes(db, auth, review, useSources) {
	const app = new Hono();
	async function status() {
		const combined = await review.getAccount();
		if (combined) return {
			...combined,
			legacyGrant: auth?.hasGrant?.() ?? false
		};
		return auth?.status() ?? workReviewAccountUnavailable;
	}
	app.get("/api/work-review/account", async (c) => c.json(await status()));
	app.post("/api/work-review/account/connect", limit, async (c) => {
		const input = WorkReviewConnectRequest.safeParse(await c.req.json().catch(() => null));
		if (!input.success) throw new ApiError("invalid_input", "Use the Work Review sign-in control.");
		if (!readSetupState(db).complete) throw new ApiError("invalid_input", "Finish setup before connecting Work Review.");
		if (useSources) throw new ApiError("invalid_input", "Connect ChatGPT in Sources & repos.");
		const account = demand(auth);
		try {
			const newProfile = input.data.newProfile === true;
			const connect = () => account.connect(newProfile, () => review.prepareSignIn(newProfile));
			return c.json(newProfile ? await review.whileChangingAccount(connect) : await connect());
		} catch (error) {
			authorizationError(error);
		}
	});
	app.post("/api/work-review/account/disconnect", limit, async (c) => {
		if (!WorkReviewDisconnectRequest.safeParse(await c.req.json().catch(() => null)).success) throw new ApiError("invalid_input", "Use the Work Review sign-out control.");
		const account = demand(auth);
		try {
			const result = await review.whileChangingAccount(() => account.disconnect(() => review.disconnect()));
			return c.json(result);
		} catch (error) {
			authorizationError(error);
		}
	});
	return app;
}
// src/server/http/routes/work-review.js
function workReviewRoutes(service) {
	const app = new Hono();
	app.get("/api/work-review/automation", async (c) => c.json(await service.readAutomation()));
	app.post("/api/work-review/automation", async (c) => {
		const body = WorkReviewAutomationRequest.safeParse(await c.req.json().catch(() => null));
		if (!body.success) throw new ApiError("invalid_input", "Choose whether to keep this week up to date.");
		return c.json(await service.setAutomation(body.data.enabled, body.data.provider, body.data.source));
	});
	app.get("/api/work-review", (c) => {
		const raw = c.req.query("version");
		const version = raw === void 0 ? void 0 : Number(raw);
		if (version !== void 0 && (!Number.isSafeInteger(version) || version < 1 || String(version) !== raw)) throw new ApiError("invalid_input", "Select a valid version.");
		return c.json(service.read(c.req.query(), version));
	});
	app.post("/api/work-review/generate", async (c) => {
		const body = GenerateWorkReview.safeParse(await c.req.json().catch(() => null));
		if (!body.success) throw new ApiError("invalid_input", "Confirm sharing the selected evidence with the provider to generate this update.");
		const state = await service.requestGeneration(c.req.query(), body.data.revision === true, body.data.provider, body.data.source, body.data.regenerateVersion);
		return c.json(state, state.status === "running" ? 202 : 200);
	});
	return app;
}
// src/server/http/routes/year.js
function yearRoutes(deps) {
	const app = new Hono();
	app.get("/api/year", (c) => c.json(buildYear(deps.db, c.req.query(), {
		nowMs: deps.now(),
		timezone: deps.timezone
	})));
	return app;
}
// src/server/http/static.js
var TYPES = {
	".html": "text/html; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".mjs": "text/javascript; charset=utf-8",
	".css": "text/css; charset=utf-8",
	".json": "application/json; charset=utf-8",
	".map": "application/json; charset=utf-8",
	".svg": "image/svg+xml",
	".png": "image/png",
	".jpg": "image/jpeg",
	".ico": "image/x-icon",
	".woff": "font/woff",
	".woff2": "font/woff2",
	".txt": "text/plain; charset=utf-8"
};
function resolveInside(root, urlPath) {
	let decoded;
	try {
		decoded = decodeURIComponent(urlPath);
	} catch {
		return null;
	}
	if (decoded.includes("\0") || decoded.includes("\\")) return null;
	const base = resolve(root);
	const target = resolve(join(base, `.${decoded.startsWith("/") ? decoded : `/${decoded}`}`));
	return target === base || target.startsWith(base + sep) ? target : null;
}
async function fileAt(path) {
	try {
		return (await stat(path)).isFile();
	} catch {
		return false;
	}
}
var PREVIEW_STYLE = "position:fixed;left:8px;bottom:calc(var(--bottomnav-h,0px) + 8px);z-index:2147483647;margin:0;padding:4px 10px;border:1px solid #78716c;border-radius:4px;background:#fffbeb;color:#1c1917;font:600 12px/1.4 system-ui,sans-serif;pointer-events:none";
var escapeHtml$1 = /* @__PURE__ */ __name((text) => text.replace(/[&<>"']/g, (ch) => ({
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	"\"": "&quot;",
	"'": "&#39;"
})[ch]), "escapeHtml");
function withPreviewLabel(html, label) {
	const text = escapeHtml$1(label);
	const note = `<aside aria-label="Preview data notice" data-preview-label style="${PREVIEW_STYLE}">${text}</aside>`;
	return html.replace(/<title>([^<]*)<\/title>/, (_m, title) => `<title>${title} · ${text}</title>`).replace(/<body([^>]*)>/, (_m, attrs) => `<body${attrs}>${note}`);
}
var NOT_BUILT = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Agent Productivity HQ</title></head>
<body style="font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:4rem auto;padding:0 1rem">
<main><h1>The app has not been built yet</h1><p>The server is running, but there is no built interface to show.
Run <code>pnpm build</code>, then reload this page.</p></main></body></html>`;
function staticHandler(root, options = {}) {
	const page = async () => {
		try {
			const html = await readFile(join(root, "index.html"), "utf8");
			return options.previewLabel ? withPreviewLabel(html, options.previewLabel) : html;
		} catch {
			return null;
		}
	};
	return async (c) => {
		if (c.req.method !== "GET") return c.notFound();
		const path = new URL(c.req.url).pathname;
		const target = resolveInside(root, path);
		if (!target) return c.text("Not found", 404);
		if (extname(path) !== "" && extname(path) !== ".html") {
			if (!await fileAt(target)) return c.text("Not found", 404);
			return c.body(new Uint8Array(await readFile(target)), 200, { "Content-Type": TYPES[extname(target).toLowerCase()] ?? "application/octet-stream" });
		}
		const html = await page();
		if (html === null) return c.html(NOT_BUILT, 503);
		return c.html(html);
	};
}
// src/server/http/app.js
var exactPrompts = (hooks) => hooks ? hooks.state() : Promise.resolve("unavailable");
function createApp(deps) {
	const app = new Hono();
	app.use("*", correlation());
	app.use("*", securityHeaders());
	if (deps.remote) app.use("*", tailscaleOwnerGuard(deps.remote.ownerLogin));
	app.use("*", hostGuard(deps.port, deps.logger, deps.remote?.host));
	if (deps.remote?.handoff) {
		const { handoff, session } = deps.remote;
		app.post(PASEO_HANDOFF_PATH, csrfGuard(deps.logger), handoff.limitBody, handoff.exchange);
		app.use("*", handoff.authorize(session));
	} else if (deps.remote) app.use("*", deps.remote.session);
	app.use("*", csrfGuard(deps.logger));
	app.onError(errorHandler(deps.logger));
	const workReview = deps.workReview ?? createWorkReviewService(deps);
	const antigravityDiscovery = deps.setup?.local ? createAntigravityDiscovery(deps.setup.local, deps.now) : void 0;
	const reset = deps.reset ?? createResetService({
		...deps,
		clearRuntime: async () => {
			await workReview.cancel();
			await deps.reviewAuth?.reset();
			deps.paseoQuota?.clear();
		}
	});
	app.use("/api/*", async (c, next) => {
		if (c.req.path === "/api/setup/reset" && c.req.method === "POST") return next();
		const leave = reset.enter();
		try {
			await next();
		} finally {
			leave();
		}
	});
	app.route("/", healthRoutes({
		db: deps.db,
		version: deps.version
	}));
	const paseoManaged = deps.paseoQuota !== void 0;
	app.route("/", bootstrapRoutes({
		db: deps.db,
		now: deps.now,
		timezone: deps.timezone,
		...paseoManaged ? { paseoVersion: deps.version } : {}
	}));
	app.route("/", repoRoutes({
		db: deps.db,
		now: deps.now,
		timezone: deps.timezone,
		github: deps.repos
	}));
	app.route("/", prsRoutes({
		db: deps.db,
		now: deps.now,
		timezone: deps.timezone
	}));
	app.route("/", linksRoutes({
		db: deps.db,
		now: deps.now,
		timezone: deps.timezone
	}));
	app.route("/", workReviewRoutes(workReview));
	app.route("/", workReviewAccountRoutes(deps.db, deps.reviewAuth, workReview, deps.workReviewUsesSources === true));
	app.route("/", yearRoutes({
		db: deps.db,
		now: deps.now,
		timezone: deps.timezone
	}));
	app.route("/", usageRoutes({
		db: deps.db,
		now: deps.now,
		timezone: deps.timezone
	}));
	const review = {
		db: deps.db,
		now: deps.now,
		timezone: deps.timezone
	};
	app.route("/", overviewRoutes({
		...review,
		claude: deps.claude,
		paseoManaged
	}));
	app.route("/", seriesRoutes(review));
	app.route("/", recordsRoutes(review));
	app.route("/", modelsRoutes(review));
	app.route("/", sourcesRoutes({
		db: deps.db,
		now: deps.now,
		timezone: deps.timezone,
		github: deps.github,
		chatgpt: deps.chatgpt,
		claude: deps.claude,
		antigravityDiscovery
	}));
	app.route("/", accountRoutes({
		github: deps.github,
		chatgpt: deps.chatgpt,
		claude: deps.claude,
		paseoManaged,
		disconnectChatgpt: (disconnect) => workReview.whileChangingAccount(async () => {
			const stopped = disconnect();
			await workReview.disconnect("sources");
			return stopped;
		})
	}));
	app.route("/", paseoQuotaRoutes(deps.paseoQuota));
	app.route("/", hqRoutes({
		now: deps.now,
		hq: deps.hq,
		exactPrompts: () => exactPrompts(deps.claudeHooks)
	}));
	app.route("/", hqHooksRoutes({
		hooks: deps.claudeHooks,
		ingest: deps.remote ? void 0 : deps.hookIngest
	}));
	app.route("/", refreshRoutes({
		db: deps.db,
		runner: deps.runner,
		needsSetup: deps.refreshNeedsSetup
	}));
	app.route("/", setupRoutes({
		db: deps.db,
		runner: deps.runner,
		reset,
		now: deps.now,
		timezone: deps.timezone,
		local: deps.setup?.local,
		paseo: deps.setup?.paseo,
		paseoManaged: paseoManaged && !deps.remote,
		codexOnPath: deps.setup?.codexOnPath,
		antigravityDiscovery: antigravityDiscovery && (() => antigravityDiscovery(true)),
		github: deps.github,
		chatgpt: deps.chatgpt,
		logger: deps.logger
	}));
	app.all("/api/*", apiNotFound);
	if (deps.staticDir) app.get("*", staticHandler(deps.staticDir, { previewLabel: deps.previewLabel }));
	app.notFound(apiNotFound);
	return app;
}
function createHookIngestApp(deps, ingest) {
	const app = new Hono();
	app.use("*", correlation());
	app.use("*", securityHeaders());
	app.use("*", hostGuard(deps.port, deps.logger));
	app.use("*", csrfGuard(deps.logger));
	app.onError(errorHandler(deps.logger));
	app.route("/", hqHookIngestRoutes(ingest));
	app.notFound(apiNotFound);
	return app;
}
// src/server/http/owner-browser.js
var OWNER_BROWSER_CODE_FILE = "paseo-browser-code.txt";
var OWNER_COOKIE = "agent-hq-owner";
var SESSION_SECONDS = 28800;
var MAX_FORM_BYTES = 1024;
var CODE = /^[A-Za-z0-9_-]{43}$/;
var FORM_CONTENT_TYPE = /^application\/x-www-form-urlencoded(?:\s*;\s*charset=(?:utf-8|"utf-8"))?$/i;
function destination(path) {
	return path === "/" || path === "/sources" ? path : null;
}
function optionalStat(path) {
	return lstatSync(path, {
		throwIfNoEntry: false,
		bigint: true
	});
}
var sameInode = (actual, expected) => actual?.dev === expected.dev && actual.ino === expected.ino;
function assertPrivatePath(path, expected) {
	const refuse = () => /* @__PURE__ */ new Error("Agent HQ could not verify its private browser unlock code path.");
	if (process.platform === "darwin") {
		const listing = spawnSync("/bin/ls", [
			"-delBn",
			"--",
			path
		], {
			encoding: "utf8",
			env: { LC_ALL: "C" },
			maxBuffer: 16384,
			timeout: 2e3
		});
		if (listing.status !== 0 || listing.stderr || !/^[d-][rwxstST-]{9}[@ ] [^\r\n]+\n$/.test(listing.stdout ?? "")) throw refuse();
	}
	const actual = optionalStat(path);
	if (!sameInode(actual, expected) || actual?.ctimeNs !== expected.ctimeNs) throw refuse();
}
function publishCode(dataDir, code) {
	const directory = optionalStat(dataDir);
	const uid = process.getuid?.();
	if (!directory?.isDirectory() || uid === void 0 || directory.uid !== BigInt(uid) || (directory.mode & 63n) !== 0n) throw new Error("Agent HQ needs a private data folder to open the browser dashboard.");
	assertPrivatePath(dataDir, directory);
	const path = join(dataDir, OWNER_BROWSER_CODE_FILE);
	const previous = optionalStat(path);
	if (previous && (!previous.isFile() || previous.uid !== directory.uid || previous.nlink !== 1n || (previous.mode & 511n) !== BigInt(384) || previous.size !== 44n)) throw new Error("Agent HQ could not replace its private browser unlock code file.");
	if (previous) {
		assertPrivatePath(path, previous);
		if (!/^[A-Za-z0-9_-]{43}\n$/.test(readFileSync(path, "utf8"))) throw new Error("Agent HQ could not replace its private browser unlock code file.");
	}
	const temporary = `${path}.${randomUUID()}`;
	const fd = openSync(temporary, "wx", 384);
	let created;
	let published = false;
	try {
		try {
			fchmodSync(fd, 384);
			created = fstatSync(fd, { bigint: true });
			const currentDir = optionalStat(dataDir);
			if (!currentDir || !sameInode(currentDir, directory) || (currentDir.mode & 63n) !== 0n || currentDir.uid !== directory.uid || !created.isFile() || created.uid !== directory.uid || created.nlink !== 1n || (created.mode & 511n) !== BigInt(384)) throw new Error("Agent HQ could not verify its private browser unlock code path.");
			assertPrivatePath(dataDir, currentDir);
			assertPrivatePath(temporary, created);
			writeFileSync(fd, `${code}\n`);
		} finally {
			closeSync(fd);
		}
		renameSync(temporary, path);
		published = true;
	} finally {
		if (!published && created && sameInode(optionalStat(temporary), created)) unlinkSync(temporary);
	}
	const own = lstatSync(path, { bigint: true });
	return () => {
		const found = optionalStat(path);
		if (sameInode(found, own) && found?.ctimeNs === own.ctimeNs) unlinkSync(path);
	};
}
async function readForm(request) {
	if (Number(request.headers.get("content-length")) > MAX_FORM_BYTES) return null;
	if (request.body === null) return new URLSearchParams();
	const reader = request.body.getReader();
	const chunks = [];
	let bytes = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		bytes += value.byteLength;
		if (bytes > MAX_FORM_BYTES) {
			await reader.cancel();
			return null;
		}
		chunks.push(value);
	}
	return new URLSearchParams(new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks)));
}
function paseoReviewPath(requestUrl) {
	const input = new URL(requestUrl).searchParams;
	const scope = new URLSearchParams({ section: "work-review" });
	for (const key of [
		"start",
		"end",
		"gran",
		"repos",
		"provider",
		"author"
	]) {
		const value = input.get(key);
		if (value !== null) scope.set(key, value);
	}
	return `/paseo/delivery?${scope}`;
}
function unlockPage(next, wrongCode = false) {
	return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="form-action 'self'">
  <title>Unlock Agent HQ</title>
  <style>
    :root { color-scheme: light dark; font: 1rem/1.5 system-ui, sans-serif; }
    main { box-sizing: border-box; max-width: 34rem; margin: 3rem auto; padding: 0 1rem; }
    h1 { line-height: 1.2; }
    code { overflow-wrap: anywhere; }
    label { display: block; font-weight: 600; }
    input, button { display: block; box-sizing: border-box; font: inherit; padding: .55rem .7rem; margin-top: .5rem; }
    input { width: 100%; }
    button { margin-top: 1rem; }
  </style>
</head>
<body>
  <main>
    <h1>Unlock Agent HQ</h1>
    <p>On the Mac running Paseo, open <code>${OWNER_BROWSER_CODE_FILE}</code> from the daemon owner’s HQ data folder. The default folder is <code>~/Library/Application Support/agent-productivity</code>.</p>
    ${wrongCode ? "<p role=\"alert\" id=\"code-error\">That code did not match. Copy the current code from the host and try again.</p>" : ""}
    <form method="post" action="/unlock">
      <input type="hidden" name="next" value="${next}">
      <label for="code">Browser unlock code</label>
      <input id="code" name="code" type="password" maxlength="43" autocomplete="off" spellcheck="false" required${wrongCode ? " aria-invalid=\"true\" aria-describedby=\"code-error\"" : ""}>
      <button type="submit">Unlock Agent HQ</button>
    </form>
  </main>
</body>
</html>`;
}
function unlockForm(c, next, wrongCode = false) {
	c.header("Referrer-Policy", "same-origin");
	return c.html(unlockPage(next, wrongCode), 401);
}
var denied = { error: {
	code: "forbidden_origin",
	message: "Unlock Agent HQ in your browser.",
	retryable: false
} };
function createOwnerBrowserAccess({ dataDir, access, now }) {
	const origin = new URL(`https://${access.host}`).origin;
	const code = randomBytes(32).toString("base64url");
	const signingKey = randomBytes(32).toString("base64url");
	const removeCode = publishCode(dataDir, code);
	let active = true;
	const middleware = async (c, next) => {
		if (!active) return c.json(denied, 401);
		const reviewPage = c.req.path === "/work-review" || c.req.path === "/delivery" && c.req.query("section") === "work-review";
		if ((c.req.path === "/unlock" || reviewPage) && c.req.url.length > 8192) return c.text("The Work Review filter URL is too long.", 414);
		if (c.req.method === "POST" && c.req.path === "/unlock") {
			if (c.req.header("origin") !== origin) return c.json(denied, 403);
			if (!FORM_CONTENT_TYPE.test(c.req.header("content-type")?.trim() ?? "")) return c.json(denied, 400);
			let form;
			try {
				form = await readForm(c.req.raw);
			} catch {
				return c.json(denied, 400);
			}
			if (!form) return c.json(denied, 413);
			const entered = form.get("code");
			const requested = destination(form.get("next"));
			if (form.size !== 2 || entered === null || !requested) return c.json(denied, 400);
			if (!active) return c.json(denied, 401);
			if (!CODE.test(entered) || !timingSafeEqual(Buffer.from(entered), Buffer.from(code))) return unlockForm(c, requested, true);
			const cookie = await generateSignedCookie(OWNER_COOKIE, String(now() + SESSION_SECONDS * 1e3), signingKey, {
				prefix: "host",
				httpOnly: true,
				sameSite: "Strict",
				maxAge: SESSION_SECONDS
			});
			if (!active) return c.json(denied, 401);
			c.header("Set-Cookie", cookie);
			return c.redirect(requested, 303);
		}
		const expires = await getSignedCookie(c, signingKey, OWNER_COOKIE, "host");
		if (!active) return c.json(denied, 401);
		if (typeof expires === "string" && /^\d{1,16}$/.test(expires) && Number(expires) > now()) return next();
		if (c.req.method !== "GET") return c.json(denied, 401);
		if (reviewPage) return c.redirect(paseoReviewPath(c.req.url));
		const requested = destination(c.req.path);
		if (requested) return unlockForm(c, requested);
		return c.json(denied, 401);
	};
	return {
		middleware,
		close() {
			active = false;
			removeCode();
		}
	};
}
// src/server/http/recovery/layout.js
var escapeHtml = (text) => text.replace(/[&<>"']/g, (ch) => ({
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	"\"": "&quot;",
	"'": "&#39;"
})[ch]);
var stepText = (text) => text.split("`").map((part, index) => index % 2 === 1 ? `<code>${escapeHtml(part)}</code>` : escapeHtml(part)).join("");
var shellQuote = (value) => `'${value.replaceAll("'", `'\\''`)}'`;
var NOTHING_CHANGED = "Nothing was deleted or changed.";
var STYLE = `
  :root {
    color-scheme: light;
    --canvas: #FBF8F3;
    --surface: #FFFFFF;
    --sunken: #F3EEE6;
    --border: #E8E1D6;
    --ink: #1F1B16;
    --ink-muted: #5F574D;
    --action: #5A3FD6;
    --selection: #EFEBFF;
    /* Not the dashboard stack: this page is a standalone document and does not load the self-hosted Nunito file, so Nunito is
       only a last-resort local fallback here (design-system/DESIGN.md D9). */
    --display: ui-rounded, "SF Pro Rounded", "Nunito", ui-sans-serif, system-ui, sans-serif;
  }
  body {
    margin: clamp(1.5rem, 5vw, 3rem) auto;
    padding: 0 1rem;
    max-width: 42rem;
    background: var(--canvas);
    color: var(--ink);
    font: 1rem/1.5 ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
  }
  header p { margin: 0 0 1rem; font: 700 1rem/1.5 var(--display); }
  main {
    padding: clamp(1rem, 4vw, 2rem);
    border: 1px solid var(--border);
    border-radius: 14px;
    background: var(--surface);
  }
  h1 { margin: 0 0 0.75rem; font: 700 1.5rem/1.25 var(--display); text-wrap: balance; }
  h2 { margin: 1.5rem 0 0.5rem; font: 700 1.125rem/1.4 var(--display); }
  p { margin: 0 0 0.75rem; color: var(--ink-muted); }
  header p { color: var(--ink); }
  p:has(> strong) { padding: 0.5rem 0.75rem; border-radius: 8px; background: var(--selection); color: var(--ink); }
  code { font: 0.9em ui-monospace, SFMono-Regular, Menlo, monospace; overflow-wrap: anywhere; }
  pre { margin: 0.5rem 0 0; padding: 0.5rem 0.75rem; white-space: pre-wrap; overflow-wrap: anywhere; background: var(--sunken); border-radius: 8px; }
  ol { margin: 0; padding-left: 1.5rem; }
  li + li { margin-top: 0.75rem; }
  li::marker { color: var(--action); font-weight: 700; }
  li > code { white-space: nowrap; }
  ::selection { background: var(--selection); color: var(--ink); }
`;
function renderRecoveryPage(layout) {
	const facts = (layout.facts ?? []).map((f) => `<p>${escapeHtml(f.label)}: <code>${escapeHtml(f.value)}</code></p>`).join("\n");
	const notes = (layout.notes ?? []).map((n) => `<p>${escapeHtml(n)}</p>`).join("\n");
	const steps = layout.steps.map((s) => `<li>${stepText(s.text)}${s.command ? `\n<pre><code>${escapeHtml(s.command)}</code></pre>` : ""}</li>`).join("\n");
	return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Agent Productivity HQ · ${escapeHtml(layout.title)}</title>
<style>${STYLE}</style>
</head>
<body>
<header><p>Agent Productivity HQ</p></header>
<main>
<h1>${escapeHtml(layout.headline)}</h1>
<p>${escapeHtml(layout.lead)}</p>
<p><strong>${NOTHING_CHANGED}</strong></p>
${notes}
${facts}
<h2>${escapeHtml(layout.stepsTitle)}</h2>
<ol>
${steps}
</ol>
</main>
</body>
</html>`;
}
// src/server/http/recovery/alreadyRunning.js
function alreadyRunningPage(info) {
	return renderRecoveryPage({
		title: "Already running",
		headline: "Agent Productivity HQ is already running",
		lead: "Another copy is using this data folder, so this one did not start.",
		facts: [
			{
				label: "The running copy answers at",
				value: info.url
			},
			...info.pid === void 0 ? [] : [{
				label: "Its process id",
				value: String(info.pid)
			}],
			{
				label: "The lock file",
				value: info.lockPath
			}
		],
		stepsTitle: "What you can do",
		steps: [
			{ text: `Open the running copy at ${info.url} and use it there.` },
			{ text: "If nothing answers there, check whether the other process is still starting or shutting down." },
			{ text: "Start Agent Productivity HQ again." }
		]
	});
}
// src/server/http/recovery/database.js
var HEADLINE = {
	corrupt: "The saved history can’t be read",
	migration_failed: "The saved history couldn’t be updated",
	newer_schema: "The saved history is from a newer version",
	unreadable: "The saved history can’t be opened"
};
function databaseRecoveryPage(info) {
	const moved = `${info.dbPath}.old`;
	return renderRecoveryPage({
		title: "Recovery",
		headline: HEADLINE[info.reason],
		lead: "Agent Productivity HQ started, but it can’t use its database, so it is showing this page instead of your data.",
		notes: [info.detail],
		facts: [{
			label: "The database file",
			value: info.dbPath
		}, ...info.migrationFile ? [{
			label: "The step that failed",
			value: info.migrationFile
		}] : []],
		stepsTitle: "Move it aside and start fresh",
		steps: [
			{ text: "Stop Agent Productivity HQ (press Control-C in the terminal that started it)." },
			{
				text: "Move the file aside, keeping it in case you want it back. Move any `-wal` and `-shm` files beside it too.",
				command: `mv ${shellQuote(info.dbPath)} ${shellQuote(moved)}`
			},
			{ text: "Start Agent Productivity HQ again. It creates a new database and re-imports history from whatever logs still exist." }
		]
	});
}
// src/server/http/recovery/diskFull.js
function diskFullPage(info) {
	return renderRecoveryPage({
		title: "Not enough disk space",
		headline: "There isn’t enough disk space",
		lead: "Agent Productivity HQ can’t save to its data folder because the disk is full, so it is showing this page instead of your data.",
		notes: info.detail ? [info.detail] : [],
		facts: [{
			label: "The data folder",
			value: info.dataDir
		}],
		stepsTitle: "Free some space and start again",
		steps: [
			{ text: "Free some space on this Mac: empty the Trash, or remove files you no longer need." },
			{ text: "Stop Agent Productivity HQ (press Control-C in the terminal that started it)." },
			{ text: "Start Agent Productivity HQ again. What was already imported is kept, and the import carries on from where it stopped." }
		]
	});
}
// src/server/http/recovery.js
var dataDirOf = (info) => info.dataDir ?? info.dbPath.replace(/[\\/][^\\/]*$/, "");
function recoveryPage(info) {
	if (info.reason === "disk_full") return diskFullPage({
		dataDir: dataDirOf(info),
		detail: info.detail
	});
	return databaseRecoveryPage({
		reason: info.reason,
		dbPath: info.dbPath,
		detail: info.detail,
		...info.migrationFile ? { migrationFile: info.migrationFile } : {}
	});
}
function createRecoveryApp(options) {
	const app = new Hono();
	app.use("*", securityHeaders());
	app.use("*", hostGuard(options.port, options.logger));
	app.use("*", csrfGuard(options.logger));
	const body = { error: {
		code: "internal",
		message: options.info.reason === "disk_full" ? `There isn’t enough disk space to use the database: ${options.info.detail}` : `The database can’t be used: ${options.info.detail}`,
		retryable: false,
		details: {
			recovery: true,
			reason: options.info.reason,
			dbPath: options.info.dbPath
		}
	} };
	app.all("/api/*", (c) => c.json(body, 503));
	app.all("*", (c) => c.req.method === "GET" ? c.html(recoveryPage(options.info), 503) : c.json(body, 503));
	return app;
}
function createAlreadyRunningApp(options) {
	const app = new Hono();
	app.use("*", securityHeaders());
	app.use("*", hostGuard(options.port, options.logger));
	app.use("*", csrfGuard(options.logger));
	const body = { error: {
		code: "internal",
		message: `Agent Productivity HQ is already running at ${options.info.url}`,
		retryable: false,
		details: {
			alreadyRunning: true,
			url: options.info.url
		}
	} };
	app.all("/api/*", (c) => c.json(body, 503));
	app.all("*", (c) => c.req.method === "GET" ? c.html(alreadyRunningPage(options.info), 503) : c.json(body, 503));
	return app;
}
// src/server/lib/instance.js
var isAlive = (pid) => {
	try {
		process.kill(pid, 0);
		return true;
	} catch (error) {
		return error.code === "EPERM";
	}
};
function readLock(path) {
	try {
		const parsed = JSON.parse(readFileSync(path, "utf8"));
		if (parsed && typeof parsed === "object") {
			const { pid, port, startedAt, version, managed, cli } = parsed;
			if (typeof pid === "number" && Number.isSafeInteger(pid) && pid > 0 && typeof port === "number" && Number.isSafeInteger(port) && port >= 1 && port <= 65535 && typeof startedAt === "string") return {
				pid,
				port,
				startedAt,
				...version === 2 ? {
					version,
					...managed === true ? { managed } : cli === true ? { cli } : {}
				} : {}
			};
		}
	} catch {}
	return null;
}
function diagnosticInode(path) {
	try {
		const file = lstatSync(path, { bigint: true });
		return `${file.dev}:${file.ino}:${file.ctimeNs}`;
	} catch (error) {
		if (error.code === "ENOENT") return null;
		throw error;
	}
}
function publish(path, record) {
	const temporary = path + "." + randomUUID();
	try {
		writeFileSync(temporary, JSON.stringify(record), {
			mode: 384,
			flag: "wx"
		});
		for (let attempt = 0; attempt < 3; attempt += 1) {
			try {
				linkSync(temporary, path);
				return { published: true };
			} catch (error) {
				if (error.code !== "EEXIST") throw error;
			}
			const inode = diagnosticInode(path);
			if (inode === null) continue;
			const holder = readLock(path);
			if (holder === null) return {
				published: false,
				holder: null
			};
			if (holder.version !== 2 && isAlive(holder.pid)) return {
				published: false,
				holder
			};
			if (diagnosticInode(path) === inode) rmSync(path, { force: true });
		}
		return {
			published: false,
			holder: null
		};
	} finally {
		rmSync(temporary, { force: true });
	}
}
function acquireInstanceLock(path, info) {
	const lease = tryDirectoryLock(join(dirname(path), "agent-productivity-lock.sqlite"));
	if (lease === null) {
		const holder = readLock(path);
		return {
			ok: false,
			holder: holder?.version === 2 && isAlive(holder.pid) ? holder : null
		};
	}
	let diagnostic;
	try {
		const result = publish(path, {
			pid: process.pid,
			port: info.port,
			startedAt: new Date((info.now ?? Date.now)()).toISOString(),
			version: 2,
			...info.managed ? { managed: true } : info.cli ? { cli: true } : {}
		});
		if (!result.published) {
			lease.close();
			return {
				ok: false,
				holder: result.holder
			};
		}
		diagnostic = diagnosticInode(path);
	} catch (error) {
		lease.close();
		throw error;
	}
	return {
		ok: true,
		release: () => {
			if (!lease.isOpen) return;
			try {
				if (diagnostic && diagnosticInode(path) === diagnostic) rmSync(path, { force: true });
			} finally {
				lease.close();
			}
		}
	};
}
// src/server/services/hq/hookStore.js
var HOOK_KEEP_MS = 9e5;
var BACKGROUND_KEEP_MS = 864e5;
var BACKGROUND_DELIVERY_WINDOW_MS = 6e4;
var CAPABLE_KEEP_MS = 36e5;
function kindOf(event) {
	switch (event.hook_event_name) {
		case "PermissionRequest": return "permission";
		case "Notification":
			if (event.notification_type === "permission_prompt") return "permission";
			return event.notification_type === "idle_prompt" ? "idle" : null;
		case "Stop": return "stop";
		case "SessionStart": return "start";
		case "SessionEnd": return "end";
		default: return null;
	}
}
function trim(table, max, expired) {
	for (const [id, held] of table) {
		if (!expired(held)) break;
		table.delete(id);
	}
	for (const id of table.keys()) {
		if (table.size <= max) break;
		table.delete(id);
	}
}
function createHookStore(options) {
	const sessions = /* @__PURE__ */ new Map();
	const background = /* @__PURE__ */ new Map();
	const capable = /* @__PURE__ */ new Map();
	const eventAlive = (held, now) => now - held.at < HOOK_KEEP_MS;
	const capableAlive = (seen, now) => now - seen < CAPABLE_KEEP_MS;
	const expireBackground = (now) => {
		for (const [id, held] of background) {
			const lifetime = held.tasks.length === 0 ? BACKGROUND_DELIVERY_WINDOW_MS : BACKGROUND_KEEP_MS;
			if (now - held.at >= lifetime) background.delete(id);
		}
	};
	const put = (table, id, value) => {
		table.delete(id);
		table.set(id, value);
	};
	return {
		record(event) {
			const now = options.now();
			expireBackground(now);
			const kind = kindOf(event);
			const id = event.session_id;
			const previous = sessions.get(id);
			const snapshot = event.background_work;
			if (kind === "stop" && snapshot !== void 0) {
				const held = background.get(id);
				const at = snapshot.observed_at;
				if (at <= (held?.at ?? 0) || previous?.kind === "end" && at <= previous.at) return false;
				if (at <= now && now - at < BACKGROUND_DELIVERY_WINDOW_MS) {
					put(background, id, {
						at,
						cwd: event.cwd ?? previous?.cwd ?? held?.cwd ?? null,
						tasks: snapshot.tasks ?? []
					});
					trim(background, 200, () => false);
				}
			}
			if (kind === "end") {
				put(background, id, {
					at: now,
					cwd: null,
					tasks: []
				});
				trim(background, 200, () => false);
			}
			if (CLAUDE_HOOK_EVENTS.includes(event.hook_event_name)) {
				if (event.hook_event_name === "SessionEnd") capable.delete(event.session_id);
				else put(capable, event.session_id, now);
				trim(capable, 500, (seen) => !capableAlive(seen, now));
			}
			if (kind === null) return false;
			put(sessions, id, {
				kind,
				at: now,
				cwd: event.cwd ?? previous?.cwd ?? null
			});
			trim(sessions, 200, (held) => !eventAlive(held, now));
			return true;
		},
		read() {
			const now = options.now();
			trim(sessions, 200, (held) => !eventAlive(held, now));
			return new Map([...sessions].filter(([, held]) => eventAlive(held, now)));
		},
		readBackground() {
			expireBackground(options.now());
			return new Map([...background].filter(([, held]) => held.tasks.length > 0));
		},
		delivered(sessionId) {
			const now = options.now();
			const seen = capable.get(sessionId);
			if (seen === void 0) return false;
			if (!capableAlive(seen, now)) {
				capable.delete(sessionId);
				return false;
			}
			put(capable, sessionId, now);
			return true;
		},
		clear() {
			sessions.clear();
			background.clear();
			capable.clear();
		}
	};
}
// src/server/collectors/live/delegatedWorkers.js
function delegatedWorkersDir({ env, home }) {
	const given = env["AGENT_HQ_WORKERS_DIR"];
	return typeof given === "string" && isAbsolute(given) ? given : join(home, ".local", "state", "agent-hq", "workers");
}
var WORKER_FILE_NAME = /^[0-9a-f]{32}\.json$/;
var WORKER_FUTURE_SKEW_MS = 5e3;
var MAX_LINK_HOPS = 32;
var WORKER_MODEL = new RegExp(`^(?:gpt-\\d{1,2}(?:\\.\\d{1,2})?|o\\d{1,2}|claude-(?:opus|sonnet|haiku|fable)-\\d{1,2}(?:[.-]\\d{1,2})?|gemini-\\d{1,2}(?:\\.\\d{1,2})?)(?:-(?:${[
	"sol",
	"astra",
	"codex",
	"max",
	"mini",
	"nano",
	"pro",
	"flash",
	"lite",
	"neon",
	"preview",
	"latest",
	"low",
	"medium",
	"high",
	"xhigh"
].join("|")}|\\d{8})){0,2}$`);
var WORKER_EFFORTS = [
	"minimal",
	"low",
	"medium",
	"high",
	"xhigh",
	"max"
];
var Id = z.string().min(1).max(128).regex(/^[A-Za-z0-9._:-]+$/);
var Ms = z.number().int().positive();
var DelegatedWorkerRecord = z.strictObject({
	v: z.literal(1),
	runId: z.string().regex(/^[0-9a-f]{32}$/),
	role: z.enum(["verification", "worker"]),
	provider: z.enum(["codex", "claude"]),
	model: z.string().regex(WORKER_MODEL).optional(),
	thinking: z.enum(WORKER_EFFORTS).optional(),
	parent: z.strictObject({
		session: z.strictObject({
			provider: z.enum([
				"claude",
				"codex",
				"antigravity"
			]),
			id: Id
		}).optional(),
		paseoAgentId: Id.optional()
	}),
	child: z.strictObject({
		provider: z.enum(["codex", "claude"]),
		id: Id
	}).optional(),
	cwd: z.string().min(1).max(HOOK_CWD_MAX).refine(isHookCwd).optional(),
	state: z.enum([
		"starting",
		"working",
		"finished",
		"error"
	]),
	activity: HqActivity,
	startedAt: Ms,
	since: Ms,
	updatedAt: Ms
}).refine((record) => record.child === void 0 || record.child.provider === record.provider);
function currentWorker(record, now, writtenAt) {
	const ahead = (ms) => ms > now + WORKER_FUTURE_SKEW_MS;
	const startedAt = liveTime(record.startedAt, now);
	const since = liveTime(record.since, now);
	const updatedAt = liveTime(record.updatedAt, now);
	if (startedAt === null || since === null || updatedAt === null) return null;
	if ([
		startedAt,
		since,
		updatedAt,
		writtenAt
	].some(ahead)) return null;
	if (now - writtenAt >= 12e4 || now - updatedAt >= 12e4) return null;
	if ((record.state === "finished" || record.state === "error") && now - Math.min(since, writtenAt) >= 6e4) return null;
	return {
		...record,
		startedAt,
		since,
		updatedAt,
		writtenAt
	};
}
function createDelegatedWorkerSource(options) {
	const uid = options.uid ?? process.getuid?.();
	return { async read(signal = new AbortController().signal) {
		const files = createOpenFiles();
		const workers = [];
		try {
			const now = options.now();
			const root = await ownedFolder(options.dir(), uid);
			if (root === null || signal.aborted) return [];
			const checked = await lstat(root);
			const same = async () => {
				const now = await lstat(root).catch(() => null);
				return now !== null && now.dev === checked.dev && now.ino === checked.ino;
			};
			const candidates = [];
			let entries = 0;
			const folder = await opendir(root, { bufferSize: 32 });
			try {
				for (let entry = await folder.read(); entry !== null; entry = await folder.read()) {
					if (signal.aborted || (entries += 1) > 1024) return [];
					if (!entry.isFile() || !WORKER_FILE_NAME.test(entry.name)) continue;
					const path = join(root, entry.name);
					const info = await lstat(path).catch(() => null);
					if (info === null || !info.isFile() || uid !== void 0 && info.uid !== uid) continue;
					if (info.size <= 0 || info.size > 8192) continue;
					if (now - info.mtimeMs >= 12e4 || info.mtimeMs > now + 5e3) continue;
					candidates.push({
						path,
						size: info.size,
						mtimeMs: info.mtimeMs,
						guard: {
							root,
							realRoot: root,
							dev: info.dev,
							ino: info.ino
						}
					});
				}
			} finally {
				await folder.close().catch(() => void 0);
			}
			candidates.sort((a, b) => b.mtimeMs - a.mtimeMs);
			for (const file of candidates) {
				if (signal.aborted || workers.length >= 64) break;
				const read = await readRecord(file, files, uid);
				if (read === null) continue;
				const shown = currentWorker(read.record, now, read.writtenAt);
				if (shown !== null) workers.push(shown);
			}
			return await same() ? workers : [];
		} catch {
			return [];
		} finally {
			await files.closeAll();
		}
	} };
}
function closedAbove(info, uid) {
	const owner = uid === void 0 || info.uid === uid || info.uid === 0;
	const closed = (info.mode & 18) === 0 || (info.mode & 512) !== 0 && info.uid === 0;
	return owner && closed;
}
async function ownedFolder(dir, uid) {
	if (process.platform === "win32" || !isAbsolute(dir)) return null;
	try {
		const parts = dir.split("/").filter((part) => part !== "" && part !== ".");
		const lastNamed = parts.at(-1) === ".." ? -1 : parts.length - 1;
		let pending = parts.map((name, index) => ({
			name,
			configured: index === lastNamed
		}));
		let at = "/";
		if (!closedAbove(await lstat(at), uid)) return null;
		for (let hops = 0; pending.length > 0;) {
			const [part, ...rest] = pending;
			pending = rest;
			if (part === void 0 || part.name === ".") continue;
			if (part.name === "..") {
				at = dirname(at);
				continue;
			}
			const next = posix.join(at, part.name);
			const info = await lstat(next);
			if (info.isSymbolicLink()) {
				if (uid !== void 0 && info.uid !== uid && info.uid !== 0) return null;
				if (part.configured || (hops += 1) > MAX_LINK_HOPS) return null;
				const target = await readlink(next);
				if (isAbsolute(target)) at = "/";
				pending = [...target.split("/").filter((name) => name !== "").map((name) => ({
					name,
					configured: false
				})), ...pending];
				continue;
			}
			if (!info.isDirectory() || !closedAbove(info, uid)) return null;
			at = next;
		}
		const folder = await lstat(at);
		if (at === "/" || !folder.isDirectory() || (folder.mode & 18) !== 0) return null;
		if (uid !== void 0 && folder.uid !== uid) return null;
		const real = await realpath(at);
		const same = await lstat(real);
		return same.dev === folder.dev && same.ino === folder.ino ? real : null;
	} catch {
		return null;
	}
}
async function readRecord(file, files, uid) {
	let opened;
	try {
		opened = await files.open(file);
	} catch {
		return null;
	}
	try {
		const info = await opened.handle.stat();
		if (uid !== void 0 && info.uid !== uid) return null;
		if (info.size <= 0 || info.size > 8192) return null;
		const buffer = Buffer.alloc(8193);
		const { bytesRead } = await opened.handle.read(buffer, 0, buffer.length, 0);
		if (bytesRead > 8192) return null;
		const parsed = DelegatedWorkerRecord.safeParse(JSON.parse(buffer.subarray(0, bytesRead).toString("utf8")));
		if (!parsed.success) return null;
		return file.path.split(/[\\/]/).at(-1) === `${parsed.data.runId}.json` ? {
			record: parsed.data,
			writtenAt: info.mtimeMs
		} : null;
	} catch {
		return null;
	} finally {
		await opened.close();
	}
}
// src/server/services/paseo-quota.js
var WEEKLY_MINUTES = 10080;
var CACHE_MS = 3e4;
var CHECK_HOST_WAIT_MS = 2e3;
var HostReport = z.object({
	fetchedAt: z.string().nullish(),
	providers: z.array(z.unknown())
});
var HostProvider = z.object({
	providerId: ActivityProvider,
	status: z.enum([
		"available",
		"unavailable",
		"error"
	]),
	fetchedAt: z.string().nullish(),
	windows: z.array(z.unknown())
});
var HostWindow = z.object({
	id: z.string(),
	label: z.string(),
	usedPct: z.number().nullish(),
	remainingPct: z.number().nullish(),
	resetsAt: z.string().nullish(),
	durationSeconds: z.number().nullish(),
	summary: z.boolean().nullish()
});
var WEEKLY_SECONDS = WEEKLY_MINUTES * 60;
var DateTime = z.iso.datetime({ offset: true });
function byRank(ranked) {
	if (ranked.length === 0) return {
		general: null,
		scoped: []
	};
	const best = Math.min(...ranked.map(({ rank }) => rank));
	const headline = ranked.find(({ rank }) => rank === best);
	return {
		general: headline.quota,
		scoped: ranked.filter((entry) => entry !== headline).map(({ quota }) => quota)
	};
}
function timestamp(value) {
	if (!DateTime.safeParse(value).success || value == null) return null;
	const parsed = Date.parse(value);
	return Number.isFinite(parsed) ? new Date(parsed).toISOString() : null;
}
var percentIsValid = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0;
function hostLimits(provider, fetchedAt) {
	const reading = {
		general: null,
		scoped: []
	};
	const refreshedAt = timestamp(provider.fetchedAt) ?? fetchedAt;
	const seen = /* @__PURE__ */ new Set();
	const ranked = [];
	for (const item of provider.windows) {
		const parsed = HostWindow.safeParse(item);
		if (!parsed.success) continue;
		const { id, label, usedPct, remainingPct, resetsAt, durationSeconds, summary } = parsed.data;
		let general = false;
		let scoped = false;
		let rank = 0;
		if (provider.providerId === "antigravity") {
			const knownWeek = durationSeconds === WEEKLY_SECONDS;
			const labelledWeek = durationSeconds == null && /\bweekly\b/i.test(label);
			scoped = knownWeek || labelledWeek;
			rank = (summary === true ? 0 : 2) + (knownWeek ? 0 : 1);
		} else {
			general = id === "weekly" || provider.providerId === "claude" && id === "seven_day";
			scoped = provider.providerId === "claude" ? /^(?:weekly_(?:model|surface)_|seven_day_)\S+$/.test(id) : id === "code_review:weekly" || /^limit:\S+:weekly$/.test(id);
		}
		if (!general && !scoped || seen.has(id)) continue;
		const usedPercent = percentIsValid(usedPct) ? usedPct : percentIsValid(remainingPct) && remainingPct <= 100 ? 100 - remainingPct : null;
		if (usedPercent === null) continue;
		const quota = {
			id,
			label,
			usedPercent,
			resetsAt: timestamp(resetsAt),
			source: "paseo",
			refreshedAt,
			stale: refreshedAt === null
		};
		seen.add(id);
		if (provider.providerId === "antigravity") ranked.push({
			rank,
			quota
		});
		else if (general) reading.general ??= quota;
		else reading.scoped.push(quota);
	}
	if (provider.providerId === "antigravity") return {
		...byRank(ranked),
		reports: [ranked]
	};
	return reading;
}
function directLimits(provider, report, source = "direct") {
	if (report?.unit !== "percent" || report.account !== (provider === "codex" ? "chatgpt" : "claude")) return;
	if (provider === "claude" && report.provenance !== "claude_code_oauth") return void 0;
	const reading = {
		general: null,
		scoped: []
	};
	const refreshedAt = timestamp(report.refreshedAt);
	for (const window of report.rateLimits ?? []) {
		if (window.windowMinutes !== WEEKLY_MINUTES || !percentIsValid(window.usedPercent)) continue;
		const quota = {
			id: window.limitId,
			label: window.label ?? "Weekly",
			usedPercent: window.usedPercent,
			resetsAt: timestamp(window.resetsAt),
			source,
			refreshedAt,
			stale: report.stale === true || refreshedAt === null
		};
		if (provider === "codex" || window.limitId === "seven_day") reading.general ??= quota;
		else if (window.limitId.startsWith("seven_day_")) reading.scoped.push(quota);
	}
	return reading;
}
function withFreshness(window, now, failed = false) {
	if (!window) return null;
	const expiresAt = window.resetsAt === null ? window.refreshedAt === null ? 0 : Date.parse(window.refreshedAt) + WEEKLY_MINUTES * 6e4 : Date.parse(window.resetsAt);
	return {
		...window,
		stale: window.stale || failed || expiresAt <= now
	};
}
function createPaseoQuotaService(deps) {
	const now = deps.now ?? Date.now;
	const host = /* @__PURE__ */ new Map();
	const direct = /* @__PURE__ */ new Map();
	const failed = /* @__PURE__ */ new Set();
	const checking = /* @__PURE__ */ new Map();
	let pending;
	let readAt = -Infinity;
	let generation = 0;
	let codexGeneration = 0;
	async function refreshHost(current) {
		try {
			const report = HostReport.parse(await deps.listUsage());
			if (current !== generation) return;
			const fetchedAt = timestamp(report.fetchedAt);
			const time = now();
			const reports = report.providers.flatMap((value) => {
				const parsed = HostProvider.safeParse(value);
				return parsed.success ? [parsed.data] : [];
			});
			for (const provider of ActivityProvider.options) {
				const rows = reports.filter((report) => report.providerId === provider);
				const available = rows.filter((row) => row.status === "available").map((row) => hostLimits(row, fetchedAt));
				const reading = provider === "antigravity" ? available.length > 0 ? {
					general: null,
					scoped: [],
					reports: available.flatMap((value) => value.reports ?? [])
				} : void 0 : available.find((value) => withFreshness(value.general, time)?.stale === false) ?? available.find((value) => value.general !== null) ?? available.find((value) => value.scoped.length > 0);
				if (reading) {
					host.set(provider, reading);
					failed.delete(provider);
				} else if (rows.some((row) => row.status === "error")) {
					failed.add(provider);
					if (provider === "antigravity") host.delete(provider);
				} else {
					host.delete(provider);
					failed.delete(provider);
				}
			}
		} catch {
			if (current === generation) {
				for (const provider of ActivityProvider.options) failed.add(provider);
				host.delete("antigravity");
			}
		} finally {
			if (current === generation) readAt = now();
		}
	}
	function refresh(force) {
		if (pending) return pending;
		if (!force && now() - readAt < CACHE_MS) return Promise.resolve();
		const current = generation;
		pending = refreshHost(current).finally(() => {
			if (current === generation) pending = void 0;
		});
		return pending;
	}
	const codexAllowed = () => deps.codexAllowed?.() ?? true;
	const readingTime = (reading) => Date.parse(reading?.general?.refreshedAt ?? "") || -Infinity;
	function localReading(provider) {
		if (provider === "codex" && !codexAllowed()) {
			direct.delete("codex");
			return;
		}
		const checked = direct.get(provider);
		const source = provider === "codex" ? deps.savedCodex : deps.savedClaude;
		let saved;
		try {
			saved = directLimits(provider, source?.() ?? null, "saved");
		} catch {
			saved = void 0;
		}
		if (!checked) return saved;
		if (!saved) return checked;
		return readingTime(saved) > readingTime(checked) ? saved : checked;
	}
	const current = (window, time) => window && withFreshness({
		...window,
		stale: false
	}, time)?.stale === false ? window : null;
	function response() {
		const time = now();
		return { providers: ActivityProvider.options.map((provider) => {
			const stored = host.get(provider);
			const hostReading = provider === "antigravity" && stored ? (stored.reports ?? []).map((ranked) => byRank(ranked.filter(({ quota }) => current(quota, time) !== null))).find((reading) => reading.general !== null) ?? {
				general: null,
				scoped: []
			} : stored;
			const directReading = provider === "antigravity" ? void 0 : localReading(provider);
			const hostFailed = failed.has(provider);
			const hostGeneral = withFreshness(hostReading?.general, time, hostFailed);
			const canCheck = provider !== "antigravity" && (provider !== "claude" || deps.checkClaude !== void 0) && (provider !== "codex" || codexAllowed()) && (!hostGeneral || hostGeneral.stale);
			const directGeneral = withFreshness(directReading?.general, time);
			const general = canCheck ? directGeneral ?? hostGeneral : hostGeneral;
			const windows = (hostReading?.scoped ?? []).map((window) => withFreshness(window, time, hostFailed));
			if (canCheck) for (const window of directReading?.scoped ?? []) windows.push(withFreshness(window, time));
			return {
				provider,
				label: general?.label ?? null,
				source: general?.source ?? null,
				usedPercent: general?.usedPercent ?? null,
				resetsAt: general?.resetsAt ?? null,
				refreshedAt: general?.refreshedAt ?? null,
				stale: general?.stale ?? false,
				canCheck,
				windows
			};
		}) };
	}
	async function checkProvider(provider, current) {
		const codexAtStart = codexGeneration;
		let timer;
		await Promise.race([refresh(true), new Promise((resolve) => {
			timer = setTimeout(resolve, deps.checkHostWaitMs ?? CHECK_HOST_WAIT_MS);
		})]);
		clearTimeout(timer);
		if (current !== generation) return response();
		const hostGeneral = withFreshness(host.get(provider)?.general, now(), failed.has(provider));
		if ((hostGeneral === null || hostGeneral.stale) && (provider !== "codex" || codexAllowed())) {
			const check = provider === "codex" ? deps.checkCodex : deps.checkClaude;
			if (!check) return response();
			if (provider === "codex" && codexAtStart !== codexGeneration) return response();
			const reading = directLimits(provider, await Promise.resolve().then(check).catch(() => null));
			if (current === generation && (provider !== "codex" || codexAtStart === codexGeneration)) {
				if (reading) direct.set(provider, reading);
				else direct.delete(provider);
			}
		}
		return response();
	}
	return {
		async read() {
			await refresh(false);
			return response();
		},
		check(provider) {
			const existing = checking.get(provider);
			if (existing) return existing;
			const operation = checkProvider(provider, generation).finally(() => {
				if (checking.get(provider) === operation) checking.delete(provider);
			});
			checking.set(provider, operation);
			return operation;
		},
		forgetCodex() {
			codexGeneration += 1;
			direct.delete("codex");
			checking.delete("codex");
		},
		clear() {
			generation += 1;
			host.clear();
			direct.clear();
			failed.clear();
			checking.clear();
			pending = void 0;
			readAt = -Infinity;
		}
	};
}
// src/server/services/work-review/keyring.js
function workReviewKeyring(db, native) {
	const marker = "work_review_keychain_used";
	const used = () => getMeta(db, marker) === "1";
	return {
		get: (service, account) => used() ? native.get(service, account) : null,
		set(service, account, secret) {
			if (!used()) setMeta(db, marker, "1");
			native.set(service, account, secret);
		},
		delete(service, account) {
			if (!used()) return false;
			const existed = native.delete(service, account);
			setMeta(db, marker, "0");
			return existed;
		}
	};
}
// src/server/services/work-review/providers.js
function sourcesReviewProvider(codex, allowed) {
	const disconnected = {
		status: "disconnected",
		account: null,
		message: "Connect ChatGPT in Sources & repos to generate a Work Review."
	};
	const checkConnection = () => {
		if (!allowed()) throw new WorkReviewWorkerError("sign_in_required");
	};
	const manualWorker = codex.manualWorker;
	function protect(worker) {
		const write = worker.write;
		return {
			extract(input, signal) {
				checkConnection();
				return worker.extract(input, signal);
			},
			summarize(input, signal) {
				checkConnection();
				return worker.summarize(input, signal);
			},
			...write && { write(input, signal) {
				checkConnection();
				return write(input, signal);
			} }
		};
	}
	return {
		provider: "chatgpt",
		source: "sources",
		invalidate: () => codex.invalidateStatus?.(),
		async read() {
			if (!allowed()) return {
				account: disconnected,
				connectionId: null
			};
			const result = await codex.status();
			if (!allowed() || result.status === "sign_in_required") return {
				account: disconnected,
				connectionId: null
			};
			if (result.status === "connected") return {
				account: {
					status: "connected",
					account: null,
					message: null
				},
				connectionId: result.connectionId
			};
			return {
				account: {
					status: "unavailable",
					account: null,
					message: result.status === "unsupported" ? "This Codex installation cannot generate a Work Review with its current configuration." : "Couldn’t check whether the existing Codex sign-in supports Work Review. Try again."
				},
				connectionId: null
			};
		},
		worker(connectionId) {
			return protect(codex.worker(connectionId));
		},
		...manualWorker && { async manualWorker() {
			return allowed() ? protect(await manualWorker()) : void 0;
		} }
	};
}
function legacyReviewProvider(auth, net) {
	return {
		provider: "chatgpt",
		source: "legacy",
		async read() {
			const account = auth.status();
			return {
				account,
				connectionId: account.status === "connected" ? auth.connectionId?.() ?? null : null
			};
		},
		worker(connectionId) {
			const checkConnection = () => {
				if (auth.connectionId?.() !== connectionId) throw new WorkReviewAuthError();
			};
			return createWorkReviewWorker({
				net,
				async accessToken(signal) {
					checkConnection();
					const token = await auth.accessToken(signal);
					checkConnection();
					return token;
				},
				invalidateAccessToken: (token) => auth.invalidateAccessToken(token)
			});
		}
	};
}
// src/server/db/queries/retention.js
function pruneBefore(db, cutoffMs) {
	return inTransaction(db, () => {
		const count = (sql, ...args) => Number(db.prepare(sql).run(...args).changes);
		count("DELETE FROM work_review_note WHERE day_start < ?", cutoffMs);
		count("DELETE FROM work_review_version WHERE period_start < ?", cutoffMs);
		const usageEvents = count("DELETE FROM usage_event WHERE occurred_at < ?", cutoffMs);
		count("DELETE FROM antigravity_activity WHERE occurred_at < ?", cutoffMs);
		const oldPrs = "(SELECT node_id FROM pull_request WHERE merged_at < ?)";
		const prLinks = count(`DELETE FROM pr_session_link WHERE pr_node_id IN ${oldPrs}`, cutoffMs);
		const ownerDecisions = count(`DELETE FROM owner_link_decision WHERE pr_node_id IN ${oldPrs}`, cutoffMs);
		count(`DELETE FROM pr_commit WHERE pr_node_id IN ${oldPrs}`, cutoffMs);
		const pullRequests = count("DELETE FROM pull_request WHERE merged_at < ?", cutoffMs);
		let sessions = 0;
		let sessionRefs = 0;
		for (let pass = 0; pass < 10 && orphanCount(db) > 0; pass++) {
			sessionRefs += count(`DELETE FROM session_ref WHERE session_id IN (${ORPHANS})`);
			sessions += count(`DELETE FROM session WHERE id IN (${ORPHANS})`);
		}
		const stale = count("DELETE FROM pr_session_link WHERE session_id NOT IN (SELECT id FROM session) OR pr_node_id NOT IN (SELECT node_id FROM pull_request)");
		return {
			usageEvents,
			pullRequests,
			sessions,
			sessionRefs,
			prLinks: prLinks + stale,
			ownerDecisions
		};
	});
}
var ORPHANS = "SELECT id FROM session s WHERE NOT EXISTS (SELECT 1 FROM usage_event e WHERE e.session_id = s.id) AND NOT EXISTS (SELECT 1 FROM antigravity_activity a WHERE a.session_id = s.id) AND NOT EXISTS (SELECT 1 FROM session c WHERE c.parent_session_id = s.id) AND NOT EXISTS (SELECT 1 FROM owner_link_decision d WHERE d.session_id = s.id) AND NOT EXISTS (SELECT 1 FROM claude_legacy_candidate c WHERE c.candidate_session_id = s.id)";
function orphanCount(db) {
	return db.prepare(`SELECT COUNT(*) AS n FROM (${ORPHANS})`).get().n;
}
// src/server/services/retention.js
function runRetention(db, options) {
	const today = todayIn(options.nowMs, options.timezone);
	const cutoff = addDays(today, -366);
	return {
		...pruneBefore(db, utcBounds(cutoff, options.timezone).start),
		today,
		cutoff
	};
}
// src/server/services/scheduler.js
function startScheduler(options) {
	const setTimer = options.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
	const clearTimer = options.clearTimer ?? ((h) => clearTimeout(h));
	const handles = /* @__PURE__ */ new Map();
	let stopped = false;
	const arm = (task) => {
		if (stopped) return;
		const delay = Math.max(1e3, task.nextDelay(options.now()));
		const handle = setTimer(() => {
			handles.delete(task.name);
			Promise.resolve().then(() => stopped ? void 0 : task.run()).catch((error) => options.logger.error("scheduled task failed", {
				source: "scheduler",
				task: task.name,
				error
			})).finally(() => arm(task));
		}, delay);
		handle?.unref?.();
		handles.set(task.name, handle);
	};
	options.tasks.forEach(arm);
	return { stop() {
		stopped = true;
		for (const handle of handles.values()) clearTimer(handle);
		handles.clear();
	} };
}
function delayUntilLocalTime(nowMs, timeZone, hour, minute = 0) {
	const now = Temporal.Instant.fromEpochMilliseconds(nowMs).toZonedDateTimeISO(timeZone);
	let next = now.with({
		hour,
		minute,
		second: 0,
		millisecond: 0,
		microsecond: 0,
		nanosecond: 0
	});
	if (next.epochMilliseconds <= nowMs) next = now.add({ days: 1 }).with({
		hour,
		minute,
		second: 0,
		millisecond: 0,
		microsecond: 0,
		nanosecond: 0
	});
	return next.epochMilliseconds - nowMs;
}
// src/shared/contracts/filters.js
var FilterQuery = {
	start: DateString,
	end: DateString,
	gran: Granularity,
	repos: z.string(),
	provider: ProviderFilter,
	author: AuthorFilter
};
var LimitQuery = (max) => z.int().max(max);
// src/shared/contracts/overview.js
var SessionCountNote = z.enum(["From retained Antigravity CLI records", "From the last verified read"]);
var OverviewResponse = z.object({
	scope: Scope,
	linkHealth: LinkHealth,
	kpis: z.object({
		mergedPrs: z.object({
			value: Int.nullable().optional(),
			delivery: DeliveryCoverage.optional(),
			previous: z.object({
				label: z.string().optional(),
				value: Int.nullable().optional(),
				outsideLookback: z.boolean().optional()
			}).optional()
		}).optional(),
		linkedPrs: z.object({
			value: Int.nullable().optional(),
			of: Int.nullable().optional(),
			suggestedOnly: Int.optional()
		}).optional(),
		localTokens: z.object({
			codex: ProviderKpi.optional(),
			claude: ProviderKpi.optional(),
			antigravity: ProviderKpi.optional()
		}).strict().optional(),
		rootSessions: z.object({
			value: Int.nullable().optional(),
			unknownRelationship: Int.optional(),
			crew: z.array(ActivityProvider).max(10).optional(),
			note: SessionCountNote.optional()
		}).optional(),
		childAgents: z.object({
			value: Int.nullable().optional(),
			paseo: Int.optional(),
			native: Int.optional(),
			crew: z.array(ActivityProvider).max(10).optional(),
			note: SessionCountNote.optional()
		}).optional()
	}),
	coverage: z.object({
		sources: z.array(SourceStatus).optional(),
		github: z.object({
			tracked: Int.optional(),
			inaccessible: Int.optional()
		}).optional(),
		accounts: z.array(AccountStatus).optional(),
		lastRefreshAt: Instant.nullable().optional(),
		refreshFailed: z.boolean().optional()
	}),
	antigravity: AntigravityActivity.optional(),
	accounts: z.array(AccountReport),
	repoRows: z.array(z.object({
		group: z.enum([
			"tracked",
			"untracked",
			"unknown"
		]).optional(),
		repo: z.string().nullable().optional(),
		accessState: z.string().optional(),
		mergedPrs: Int.nullable().optional(),
		linkedPrs: Int.nullable().optional(),
		tokens: z.object({
			codex: TokenCount.optional(),
			claude: TokenCount.optional(),
			antigravity: TokenCount.optional()
		}).optional(),
		rootSessions: Int.optional()
	})),
	recentPrs: z.array(PullRequest).max(6),
	periodMergedCount: Int.optional(),
	trueZero: z.boolean().optional()
});
// src/shared/contracts/series.js
var Bucket = z.object({
	start: DateString,
	end: DateString,
	label: z.string(),
	short: z.string(),
	partOfRange: z.boolean().optional(),
	prs: Int.nullable(),
	delivery: DeliveryCoverage,
	tokens: z.object({
		codex: TokenCount.optional(),
		claude: TokenCount.optional(),
		antigravity: TokenCount.optional()
	}),
	usage: z.object({
		codex: UsageCoverage.optional(),
		claude: UsageCoverage.optional(),
		antigravity: UsageCoverage.optional(),
		rail: UsageCoverage.optional()
	})
});
var SeriesResponse = z.object({
	scope: Scope,
	buckets: z.array(Bucket),
	antigravity: AntigravityActivity.optional(),
	unavailableText: z.string().nullable().optional()
});
var YearResponse = z.object({
	start: DateString,
	today: DateString,
	counts: z.record(z.string(), Int),
	total: Int,
	daysWithMerge: Int,
	busiestDay: z.object({
		date: DateString.optional(),
		count: Int.optional()
	}).nullable().optional(),
	delivery: DeliveryCoverage.optional()
});
// src/server/paseo-native.js
var json = z.json();
function paseoBootDeps(read) {
	const open = () => ({
		connect: async () => {},
		close: async () => {},
		getConnectionState: () => ({ status: "connected" }),
		agents: { async list(options) {
			return await read({
				kind: "agents",
				options: json.parse({ ...options })
			});
		} }
	});
	return {
		paseo: { open },
		hq: { open },
		paseoUsage: () => read({ kind: "usage" })
	};
}
var get = (path, output) => ({
	method: "GET",
	path,
	...output ? { output } : {}
});
var post = (path, body = {}, output) => ({
	method: "POST",
	path,
	body,
	...output ? { output } : {}
});
var empty = z.strictObject({}).default({});
var fixed = (route) => (value) => {
	empty.parse(value);
	return route;
};
var login = z.strictObject({ loginId: z.string().max(256).regex(/^[a-z0-9_-]+$/i) });
var repoId = z.string().max(300).regex(/^[a-z0-9-]+\/[a-z0-9_.-]+$/i).refine((id) => !/\/(?:\.|\.\.)$/.test(id));
var repo = z.strictObject({ id: repoId });
var discover = GithubRepoAccount.extend({ page: z.number().int().positive() }).strict();
var fallback = z.strictObject({ provider: Provider });
var repoPath = (value) => "/api/repos/" + repo.parse(value).id.split("/").map(encodeURIComponent).join("/");
var dates = {
	start: FilterQuery.start.optional(),
	end: FilterQuery.end.optional(),
	repos: FilterQuery.repos.optional()
};
var year = z.strictObject({
	repos: dates.repos,
	author: FilterQuery.author.optional()
});
var usage = z.strictObject({
	...dates,
	provider: FilterQuery.provider.optional()
});
var overview = usage.extend({ author: year.shape.author });
var series = overview.extend({ gran: FilterQuery.gran.optional() });
var records = overview.extend({ limit: LimitQuery(100).positive().optional() });
var prs = year.extend({
	...dates,
	linkClass: z.union([z.literal("all"), LinkClass]).optional(),
	q: z.string().max(200).optional(),
	cursor: z.string().max(512).optional(),
	limit: LimitQuery(200).positive().optional()
});
var groupRoots = usage.extend({
	groupKey: z.union([z.enum(["__untracked", "__unknown"]), repoId]),
	cursor: z.string().max(200).optional(),
	limit: LimitQuery(100).positive().optional()
});
var prDetail = z.strictObject({ prId: z.string().min(1).max(300).refine((id) => id !== "." && id !== "..") });
var prLink = prDetail.extend({ sessionId: Int.positive() });
var prLinkSet = prLink.extend(LinkDecisionRequest.shape);
var prDetailPath = (prId) => "/api/prs/" + encodeURIComponent(prId);
var prLinkPath = (prId, sessionId) => prDetailPath(prId) + "/links/" + sessionId;
var refresh = RefreshRequest.strict();
var refreshStatus = z.strictObject({ runId: Int.positive() });
function withQuery(path, values) {
	const query = new URLSearchParams();
	for (const [key, value] of Object.entries(values)) if (value !== void 0) query.set(key, String(value));
	return query.size > 0 ? path + "?" + query : path;
}
var report = (path, query, output) => (value) => get(withQuery(path, query.parse(value ?? {})), output);
var nativeRoutes = {
	bootstrap: fixed(get("/api/bootstrap")),
	roster: fixed(get("/api/hq")),
	discover: fixed(post("/api/setup/discover")),
	sources: fixed(get("/api/sources")),
	finish: fixed(post("/api/setup/complete")),
	githubConnect: fixed(post("/api/accounts/github/connect")),
	githubPoll: (value) => get("/api/accounts/github/connect/" + encodeURIComponent(login.parse(value).loginId)),
	githubDisconnect: fixed(post("/api/accounts/github/disconnect")),
	githubApp: (value) => ({
		method: "PUT",
		path: "/api/accounts/github/app",
		body: z.strictObject({ clientId: z.string().max(256) }).parse(value)
	}),
	chatgptConnect: fixed(post("/api/accounts/chatgpt/connect")),
	chatgptPoll: (value) => get("/api/accounts/chatgpt/connect/" + encodeURIComponent(login.parse(value).loginId)),
	chatgptDisconnect: fixed(post("/api/accounts/chatgpt/disconnect")),
	repos: fixed(get("/api/repos")),
	repoDiscover: (value) => {
		const { login, via, page } = discover.parse(value);
		return get("/api/repos/discover?" + new URLSearchParams({
			login,
			via,
			page: String(page)
		}));
	},
	repoAdd: (value) => post("/api/repos", AddRepoRequest.parse(value)),
	repoRecheck: (value) => post(repoPath(value) + "/recheck"),
	repoRemove: (value) => ({
		method: "DELETE",
		path: repoPath(value),
		body: null
	}),
	usage: fixed(get("/api/paseo-quota")),
	usageFallback: (value) => post(`/api/paseo-quota/${fallback.parse(value).provider}/check`),
	overview: report("/api/overview", overview, OverviewResponse),
	workReview: report("/api/work-review", overview.extend({ version: z.int().positive().optional() }), WorkReviewState),
	workReviewAccount: fixed(get("/api/work-review/account", WorkReviewAccount)),
	workReviewConnect: (value) => post("/api/work-review/account/connect", WorkReviewConnectRequest.parse(value ?? {}), WorkReviewConnect),
	workReviewDisconnect: fixed(post("/api/work-review/account/disconnect", {}, WorkReviewAccount)),
	workReviewAutomation: fixed(get("/api/work-review/automation", WorkReviewAutomation)),
	workReviewSetAutomation: (value) => post("/api/work-review/automation", WorkReviewAutomationRequest.parse(value), WorkReviewAutomation),
	workReviewGenerate: (value) => {
		const { consent, revision, regenerateVersion, generationProvider, source, ...query } = overview.extend(GenerateWorkReview.omit({ provider: true }).shape).extend({ generationProvider: WorkReviewProvider.optional() }).parse(value);
		return post(withQuery("/api/work-review/generate", query), {
			consent,
			revision,
			regenerateVersion,
			provider: generationProvider,
			source
		}, WorkReviewState);
	},
	series: report("/api/series", series, SeriesResponse),
	year: report("/api/year", year, YearResponse),
	models: report("/api/models", usage, ModelsResponse),
	records: report("/api/records", records, RecordsResponse),
	prs: report("/api/prs", prs, PrsResponse),
	prDetail: (value) => get(prDetailPath(prDetail.parse(value).prId), PrDetailResponse),
	prLinkSet: (value) => {
		const { prId, sessionId, decision } = prLinkSet.parse(value);
		return {
			method: "PUT",
			path: prLinkPath(prId, sessionId),
			body: { decision },
			output: EvidenceItem
		};
	},
	prLinkRemove: (value) => {
		const { prId, sessionId } = prLink.parse(value);
		return {
			method: "DELETE",
			path: prLinkPath(prId, sessionId),
			body: null
		};
	},
	usageCategories: report("/api/usage/categories", usage, UsageCategoriesResponse),
	usageGroups: report("/api/usage/groups", usage, UsageGroupsResponse),
	usageRoots: (value) => {
		const { groupKey, ...query } = groupRoots.parse(value);
		return get(withQuery("/api/usage/groups/" + encodeURIComponent(groupKey) + "/roots", query), UsageRootsResponse);
	},
	refresh: (value) => post("/api/refresh", refresh.parse(value ?? {}), RefreshRun),
	refreshStatus: (value) => get("/api/refresh/" + refreshStatus.parse(value).runId, RefreshRun)
};
var request = z.strictObject({
	operation: z.enum(Object.keys(nativeRoutes)),
	parameters: z.record(z.string(), json).optional()
});
var rejected = {
	ok: false,
	reason: "invalid_input",
	message: "This Agent HQ action is invalid."
};
var unavailable = {
	ok: false,
	reason: "dashboard-unavailable",
	message: "The dashboard could not answer. Check the host and try again."
};
function createPaseoNative({ server, config }) {
	const authority = `${config.host}:${config.port}`;
	return async (raw) => {
		const parsed = request.safeParse(raw);
		if (!parsed.success) return rejected;
		const { operation, parameters } = parsed.data;
		let route;
		try {
			route = nativeRoutes[operation](parameters);
		} catch {
			return rejected;
		}
		try {
			const { method, path, body, output } = route;
			const response = await server.app.request(`http://${authority}${path}`, {
				method,
				headers: {
					host: authority,
					...method === "GET" ? {} : {
						"content-type": "application/json",
						[CSRF_HEADER]: "1"
					}
				},
				...body === void 0 ? {} : { body: JSON.stringify(body) }
			});
			if (response.status === 204) return {
				ok: true,
				data: null
			};
			const value = await response.json();
			if (response.ok) return {
				ok: true,
				data: json.parse(output ? output.parse(value) : value)
			};
			const error = ErrorEnvelope.safeParse(value);
			if (!error.success) return unavailable;
			const { code, message, retryable, details } = error.data.error;
			const activeRun = Int.positive().safeParse(details?.["runId"]);
			return {
				ok: false,
				reason: code,
				message,
				retryable,
				...operation === "refresh" && code === "refresh_running" && activeRun.success ? { details: { runId: activeRun.data } } : {}
			};
		} catch {
			return unavailable;
		}
	};
}
// src/server/shared-paseo.js
function sharedPaseoSource(claims, deps, generation) {
	function borrowed() {
		const read = claims.paseoRead();
		if (!read) return;
		const verify = () => {
			if (claims.paseoRead() !== read) throw new Error("Paseo connection closed.");
		};
		return paseoBootDeps(async (request) => {
			verify();
			const reply = await read(request);
			verify();
			return reply;
		});
	}
	const unavailable = () => {
		throw new Error("No local Paseo connection.");
	};
	const batch = deps.paseo ? deps.paseo.open ?? openPaseoClient : unavailable;
	const live = deps.hq?.open ?? (deps.paseo ? openPaseoLiveClient : unavailable);
	return {
		paseo: {
			...deps.paseo,
			async open(url) {
				const source = generation();
				const client = await (borrowed()?.paseo?.open ?? batch)(url);
				const verify = () => {
					if (generation() !== source) throw new Error("Paseo connection closed.");
				};
				async function current(operation) {
					verify();
					try {
						return await operation();
					} finally {
						verify();
					}
				}
				return {
					connect: () => current(() => client.connect()),
					agents: { list: (options) => current(() => client.agents.list(options)) },
					close: () => client.close()
				};
			}
		},
		hq: {
			...deps.hq,
			open: (url) => (borrowed()?.hq?.open ?? live)(url)
		},
		paseoUsage: async () => {
			const read = borrowed()?.paseoUsage;
			if (!read) throw new Error("Paseo connection closed.");
			return read();
		}
	};
}
function sharedRoster(hq, claims, now) {
	let stopping = Promise.resolve();
	const forApp = (managed) => ({
		close: hq.close,
		async snapshot() {
			const current = stopping;
			await current;
			if (current !== stopping || !claims.active()) return unavailableRoster(now());
			const roster = await hq.snapshot();
			if (current !== stopping || !claims.active()) return unavailableRoster(now());
			if (!managed) for (const agent of roster.agents) delete agent.paseoAgentId;
			return roster;
		}
	});
	return {
		standalone: forApp(false),
		managed: forApp(true),
		stop() {
			stopping = hq.stop();
		}
	};
}
function connectionApp(app, claims, owner) {
	const guarded = new Hono();
	guarded.all("*", async (c) => {
		const read = claims.paseoRead();
		if (!read || owner && owner !== read) return c.body(null, 503);
		const response = await app.request(c.req.raw);
		return claims.paseoRead() === read ? response : c.body(null, 503);
	});
	return guarded;
}
// src/server/boot.js
var SHUTDOWN_TIMEOUT_MS = 5e3;
var REFRESH_INTERVAL_MS = 9e5;
var DISK_FULL_DETAIL = "The disk has no room left for the database.";
var BOOT_STEPS = [
	"migrate",
	"interrupted",
	"retention",
	"scheduler",
	"listen"
];
var AlreadyRunningError = class extends Error {
	port;
	lockPath;
	managed;
	constructor(port, lockPath, managed = false) {
		super(managed ? "Paseo is using this Agent HQ data folder. Open Agent HQ in Paseo or stop it there before starting the standalone dashboard." : port === null ? "Another Agent Productivity HQ process owns this data folder." : `Agent Productivity HQ is already running at ${baseUrl(port)}`);
		this.name = "AlreadyRunningError";
		this.port = managed ? null : port;
		this.lockPath = lockPath;
		this.managed = managed;
	}
};
var PortInUseError = class extends Error {
	constructor(port) {
		super(`Port ${port} is already in use, so Agent Productivity HQ can’t start there.\nIf it is already running, open ${baseUrl(port)}. Otherwise set AGENT_PRODUCTIVITY_PORT to a free port.`);
		this.name = "PortInUseError";
	}
};
var DatabaseRecoveryError = class extends Error {
	constructor(recovery) {
		super(`Agent Productivity HQ could not use its database. ${recovery.detail} Stop the managed service and use local startup to open the recovery page.`);
		this.name = "DatabaseRecoveryError";
	}
};
var nodeListen = async ({ fetch, port, host }) => {
	const server = createAdaptorServer({ fetch });
	await new Promise((resolveListening, reject) => {
		server.once("error", reject);
		server.listen(port, host, () => {
			server.off("error", reject);
			resolveListening();
		});
	});
	return server;
};
var DIRECT_CODEX_CALL_TIMEOUT_MS = 7e3;
var machineTimeZone = () => {
	const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
	return zone && isTimeZone(zone) ? zone : "UTC";
};
var packageVersion = () => {
	try {
		const json = JSON.parse(readFileSync(resolve(globalThis.process.getBuiltinModule("node:path").join(import.meta.dirname, ".."), "../../package.json"), "utf8"));
		return typeof json.version === "string" && json.version.trim() ? json.version : null;
	} catch {
		return null;
	}
};
var sleep = (ms) => new Promise((done) => setTimeout(done, ms).unref());
async function boot(config, deps = {}) {
	const shared = deps.shared;
	let sourceGeneration = 0;
	if (shared) {
		if (!deps.cli || deps.managed || deps.remote) throw new Error("A shared dashboard requires the packaged service.");
		deps = {
			...deps,
			...sharedPaseoSource(shared, deps, () => sourceGeneration)
		};
	}
	const active = () => !shared || shared.active();
	const now = deps.now ?? Date.now;
	const timezone = deps.timezone ?? machineTimeZone();
	const version = deps.version ?? packageVersion() ?? "0.0.0";
	const managed = deps.managed === true || deps.remote !== void 0;
	ensureDir(config.dataDir);
	const logger = deps.logger ?? createLogger({
		sink: fileSink(config.logDir),
		now
	});
	const step = (name, fields = {}) => logger.info(`boot: ${name}`, {
		source: "boot",
		step: name,
		...fields
	});
	const lock = deps.directoryLease ?? acquireInstanceLock(config.lockPath, {
		port: config.port,
		now,
		managed,
		cli: deps.cli === true
	});
	if (!lock.ok) {
		const holder = lock.holder;
		if (holder?.cli) throw new AlreadyRunningError(null, config.lockPath);
		if (holder?.managed) throw new AlreadyRunningError(null, config.lockPath, true);
		if (deps.cli || managed || holder === null || holder.port === config.port) throw new AlreadyRunningError(holder?.port ?? null, config.lockPath);
		const pointer = createAlreadyRunningApp({
			port: config.port,
			info: {
				url: baseUrl(holder.port),
				lockPath: config.lockPath,
				pid: holder.pid
			},
			logger
		});
		let pointerServer;
		try {
			pointerServer = await (deps.listen ?? nodeListen)({
				fetch: pointer.fetch,
				port: config.port,
				host: config.host
			});
		} catch (error) {
			if (error.code === "EADDRINUSE") throw new AlreadyRunningError(holder.port, config.lockPath);
			throw error;
		}
		step("already_running", {
			holderPort: holder.port,
			port: config.port
		});
		return {
			mode: "already_running",
			url: baseUrl(config.port),
			recovery: null,
			app: pointer,
			db: null,
			shutdown: async () => {
				await new Promise((done) => pointerServer.close(() => done()));
			}
		};
	}
	let db = null;
	let scheduler = null;
	let runner = null;
	let firstRun = null;
	let recovery = null;
	let closing = false;
	let closeAccountFlows = null;
	let hq = null;
	let workReview;
	let reviewAuth;
	let claudeHooks = null;
	const hookStore = createHookStore({ now });
	const hookToken = newHookToken();
	let acceptsClaudeHookEvents = false;
	let claudeHooksSince = null;
	let requestChatgptRead = () => void 0;
	const listeners = /* @__PURE__ */ new Set();
	let revokeBrowserAccess;
	try {
		const integrity = checkIntegrity(config.dbPath);
		if (!integrity.ok) {
			recovery = {
				reason: "corrupt",
				dbPath: config.dbPath,
				detail: "SQLite reports the file is damaged or is not a database."
			};
			logger.error("database failed its integrity check; serving the recovery page", {
				source: "boot",
				code: "db_corrupt",
				reason: integrity.reason
			});
		} else try {
			db = openDatabase(config.dbPath);
		} catch (error) {
			const full = isDiskFull(error);
			recovery = full ? {
				reason: "disk_full",
				dbPath: config.dbPath,
				dataDir: config.dataDir,
				detail: DISK_FULL_DETAIL
			} : {
				reason: "unreadable",
				dbPath: config.dbPath,
				detail: "The file could not be opened."
			};
			logger.error(full ? "the disk is full; serving the not-enough-disk page" : "database could not be opened; serving the recovery page", {
				source: "boot",
				code: full ? "disk_full" : "db_unreadable",
				error
			});
		}
		if (db && !recovery) try {
			const result = migrate(db);
			step("migrate", {
				from: result.from,
				to: result.to,
				applied: result.applied.length
			});
		} catch (error) {
			const failed = error instanceof MigrationError;
			const full = isDiskFull(error);
			recovery = full ? {
				reason: "disk_full",
				dbPath: config.dbPath,
				dataDir: config.dataDir,
				detail: DISK_FULL_DETAIL
			} : {
				reason: error instanceof NewerSchemaError ? "newer_schema" : failed ? "migration_failed" : "unreadable",
				dbPath: config.dbPath,
				detail: failed ? error.message : "The database could not be prepared.",
				...failed && error.file ? { migrationFile: error.file } : {}
			};
			logger.error(full ? "the disk is full; serving the not-enough-disk page" : "migration failed; serving the recovery page", {
				source: "boot",
				code: full ? "disk_full" : "migration_failed",
				error
			});
			db.close();
			db = null;
		}
		const requests = /* @__PURE__ */ new Set();
		function track(request) {
			requests.add(request);
			return request.finally(() => requests.delete(request));
		}
		let app;
		let paseoApp;
		let onClaimsChanged;
		let appDeps;
		const remote = deps.remote;
		if (db && !recovery) {
			setMetaIfMissing(db, "install_id", randomUUID());
			deleteMeta(db, "claude_background_work");
			const before = getMeta(db, "report_timezone");
			setMeta(db, "report_timezone", timezone);
			if (before && before !== timezone) logger.info("report timezone changed", {
				source: "boot",
				from: before,
				to: timezone
			});
			step("interrupted", { runs: markRunningRunsInterrupted(db, now()) });
			const retention = runRetention(db, {
				nowMs: now(),
				timezone
			});
			step("retention", {
				cutoff: retention.cutoff,
				usageEvents: retention.usageEvents,
				pullRequests: retention.pullRequests
			});
			const dbForTasks = db;
			const waitsForSetup = () => deps.local !== void 0 && !readSetupState(dbForTasks).complete || isResetSetupPending(dbForTasks);
			const github = deps.github ? createGithubAccounts({
				db,
				net: deps.github.net,
				keyring: deps.github.keyring,
				gh: deps.github.gh,
				now,
				sleep: deps.github.sleep ?? abortableSleep,
				timezone
			}) : null;
			const chatgpt = deps.chatgpt ? createChatgptAccounts({
				db,
				launch: deps.chatgpt.launch,
				now,
				timezone,
				clientVersion: version,
				...deps.chatgpt.callTimeoutMs === void 0 ? {} : { callTimeoutMs: deps.chatgpt.callTimeoutMs },
				...deps.chatgpt.loginWaitMs === void 0 ? {} : { loginWaitMs: deps.chatgpt.loginWaitMs },
				onConnected: () => requestChatgptRead(),
				onDisconnected: () => paseoQuota?.forgetCodex()
			}) : null;
			closeAccountFlows = () => {
				github?.close();
				chatgpt?.close();
			};
			const claudeBoot = deps.claude;
			const capture = claudeBoot ? createClaudeCapture({
				dataDir: config.dataDir,
				env: claudeBoot.env,
				home: claudeBoot.home,
				now,
				...claudeBoot.nodePath === void 0 ? {} : { nodePath: claudeBoot.nodePath }
			}) : null;
			if (capture !== null) try {
				capture.retire((snapshot) => {
					if (snapshot.captured_at !== null) retainLegacyClaudeSnapshot(dbForTasks, limitsOf(snapshot), snapshot.captured_at * 1e3);
				});
			} catch {
				logger.warn("the legacy Claude capture could not be retired", { source: "claude_account" });
			}
			const claude = capture && claudeBoot ? createClaudeAccounts({
				capture,
				db: dbForTasks,
				now,
				profile: () => null
			}) : null;
			const chatgptBoot = deps.chatgpt;
			const paseoQuota = deps.paseoUsage ? createPaseoQuotaService({
				listUsage: deps.paseoUsage,
				now,
				checkCodex: () => {
					const started = readChatgptConnection(dbForTasks);
					if (!chatgptBoot || started.disconnected) return Promise.resolve(null);
					return checkCodexQuota({
						...chatgptBoot,
						clientVersion: version,
						callTimeoutMs: chatgptBoot.callTimeoutMs ?? DIRECT_CODEX_CALL_TIMEOUT_MS,
						connected: () => {
							const current = readChatgptConnection(dbForTasks);
							return !current.disconnected && current.epoch === started.epoch;
						}
					}, now);
				},
				savedCodex: () => buildChatgptWeeklyReport(dbForTasks, now()),
				savedClaude: () => claude?.planStatus().planLimits?.report ?? null,
				codexAllowed: () => chatgptBoot !== void 0 && !readChatgptConnection(dbForTasks).disconnected
			}) : void 0;
			claudeHooks = claudeBoot ? createClaudeHooks({
				dataDir: config.dataDir,
				env: claudeBoot.env,
				home: claudeBoot.home,
				logger,
				now,
				onDeliveryChange: (enabled) => {
					acceptsClaudeHookEvents = enabled;
					claudeHooksSince = enabled ? claudeHooksSince ?? now() : null;
					if (!enabled) hookStore.clear();
				},
				...claudeBoot.nodePath === void 0 ? {} : { nodePath: claudeBoot.nodePath }
			}) : null;
			const localHq = deps.local;
			const transcriptPoll = deps.hq?.transcriptPollMs === void 0 ? {} : { pollMs: deps.hq.transcriptPollMs };
			hq = deps.paseo || localHq ? createHqService({
				feeds: {
					...deps.paseo ? { paseo: createPaseoLiveFeed({
						url: deps.paseo.url ?? "ws://127.0.0.1:6767/ws",
						open: deps.hq?.open ?? openPaseoLiveClient,
						now,
						logger
					}) } : {},
					...localHq ? {
						claude: createClaudeFeed({
							configDirs: () => claudeConfigDirs(localHq),
							now,
							logger,
							...transcriptPoll
						}),
						codex: createCodexFeed({
							homes: () => codexHomes(localHq),
							now,
							logger,
							...transcriptPoll
						}),
						antigravity: createAntigravityFeed({
							homes: () => [localHq.home],
							now,
							logger,
							...transcriptPoll
						})
					} : {}
				},
				now,
				logger,
				hooks: hookStore,
				...localHq ? { workers: createDelegatedWorkerSource({
					dir: () => delegatedWorkersDir(localHq),
					now
				}) } : {},
				waitsForSetup,
				includePaseoAgentIds: deps.paseoUsage !== void 0,
				labelsOf: (keys) => readLiveSessionLabels(dbForTasks, keys),
				...deps.hq?.idleMs === void 0 ? {} : { idleMs: deps.hq.idleMs },
				...deps.hq?.coldWaitMs === void 0 ? {} : { coldWaitMs: deps.hq.coldWaitMs }
			}) : null;
			const roster = shared && hq ? sharedRoster(hq, shared, now) : void 0;
			if (shared) {
				let connection = shared.paseoRead();
				onClaimsChanged = () => {
					const next = shared.paseoRead();
					if (connection !== next) {
						sourceGeneration++;
						connection = next;
						paseoQuota?.clear();
						revokeBrowserAccess?.();
						roster?.stop();
					} else if (!active()) roster?.stop();
				};
			}
			const adapters = [
				...deps.adapters ?? (deps.local ? [...createLocalAdapters(deps.local), createAntigravityAdapter(deps.local.home, timezone)] : []),
				...deps.github && github ? [createGithubAdapter({
					net: deps.github.net,
					auth: github.auth,
					timezone
				})] : [],
				...deps.paseo ? [createPaseoAdapter(deps.paseo)] : [],
				...deps.chatgpt ? [createChatgptAdapter({
					launch: deps.chatgpt.launch,
					clientVersion: version,
					...deps.chatgpt.callTimeoutMs === void 0 ? {} : { callTimeoutMs: deps.chatgpt.callTimeoutMs }
				})] : []
			];
			const activeRunner = createRunner({
				db,
				now,
				logger,
				adapters,
				...deps.local ? { beforeSources: [createDiscoveryStep({
					db,
					env: deps.local.env,
					home: deps.local.home,
					logger
				})] } : {},
				afterSources: [
					...deps.paseo ? [{
						name: "paseo join",
						run: () => {
							joinPaseoSessions(dbForTasks);
						}
					}] : [],
					{
						name: "retention",
						run: () => {
							runRetention(dbForTasks, {
								nowMs: now(),
								timezone
							});
						}
					},
					...deps.local ? [{
						name: "links",
						rebuild: (runId) => {
							const links = recomputeLinks(dbForTasks, now(), runId);
							logger.info("links recomputed", {
								source: "links",
								...links
							});
						}
					}] : []
				]
			});
			runner = activeRunner;
			const reviewPorts = deps.workReview;
			reviewAuth = reviewPorts ? createWorkReviewAuth({
				keyring: workReviewKeyring(db, reviewPorts.keyring),
				net: reviewPorts.authNet,
				storageId: config.dataDir,
				now,
				onConnected: () => requestAutomaticReview()
			}) : void 0;
			const account = reviewAuth;
			const nativeReview = deps.workReviewCodex;
			nativeReview?.observeTiming?.((phase, elapsedMs) => logger.debug("Work Review Codex timing", {
				source: "work_review",
				phase,
				elapsedMs
			}));
			const reviewProviders = [...nativeReview ? [sourcesReviewProvider(nativeReview, () => !closing && !reset.running() && readSetupState(dbForTasks).complete && !readChatgptConnection(dbForTasks).disconnected)] : [], ...account && reviewPorts ? [legacyReviewProvider(account, reviewPorts.modelNet)] : []];
			const review = createWorkReviewService({
				db,
				timezone,
				now,
				local: deps.local,
				onAutomationEnabled: () => requestAutomaticReview(),
				onTiming: (stage, elapsedMs) => logger.debug("Work Review timing", {
					source: "work_review",
					stage,
					elapsedMs
				}),
				onFailure: (failure) => logger.warn("Work Review generation failed", {
					source: "work_review",
					...failure
				}),
				providers: reviewProviders
			});
			workReview = review;
			const reset = createResetService({
				db,
				runner: activeRunner,
				timezone,
				github: github ?? void 0,
				chatgpt: chatgpt ?? void 0,
				claudeHooks: claudeHooks ?? void 0,
				clearLegacyCapture: () => {
					if (capture) try {
						capture.change({ action: "verify_remove" });
					} catch {
						throw new ApiError("claude_settings_conflict", "Finish removing the legacy Claude Code status line in Accounts, then try resetting again.");
					}
				},
				clearRuntime: async () => {
					await workReview?.cancel();
					nativeReview?.invalidateStatus?.();
					await reviewAuth?.reset();
					await hq?.stop();
					hookStore.clear();
					paseoQuota?.clear();
					if (!deps.logger) clearLogFiles(config.logDir);
				}
			});
			const runAutomaticReview = async () => {
				if (closing || !active() || reset.running() || !review.getAutomation().enabled) return;
				await activeRunner.idle();
				if (!closing && active() && !reset.running()) {
					const tick = review.tick();
					await (shared ? track(tick) : tick);
				}
			};
			const requestAutomaticReview = () => {
				runAutomaticReview().catch(() => {
					logger.error("could not start automatic Work Review", { source: "work_review" });
				});
			};
			const requestGithubSync = () => {
				if (closing || reset.running() || waitsForSetup()) return;
				const request = {
					trigger: "manual",
					sources: ["github"]
				};
				if (activeRunner.start(request).started) return;
				activeRunner.idle().then(() => {
					if (!closing && !reset.running() && !waitsForSetup()) activeRunner.start(request);
				});
			};
			requestChatgptRead = () => {
				if (closing || reset.running()) return;
				const request = {
					trigger: "manual",
					sources: ["chatgpt_account"]
				};
				if (!activeRunner.start(request).started) activeRunner.idle().then(() => {
					if (!closing && !reset.running()) activeRunner.start(request);
				});
				if (nativeReview) {
					nativeReview.invalidateStatus?.();
					requestAutomaticReview();
				}
			};
			scheduler = deps.scheduler === false ? null : startScheduler({
				now,
				logger,
				tasks: [
					{
						name: "retention",
						nextDelay: (nowMs) => delayUntilLocalTime(nowMs, timezone, 3, 0),
						run: () => {
							if (!active() || reset.running()) return;
							const r = runRetention(dbForTasks, {
								nowMs: now(),
								timezone
							});
							logger.info("retention ran", {
								source: "retention",
								cutoff: r.cutoff,
								usageEvents: r.usageEvents
							});
						}
					},
					...adapters.length === 0 ? [] : [{
						name: "refresh",
						nextDelay: () => REFRESH_INTERVAL_MS,
						run: () => {
							if (!active() || reset.running() || waitsForSetup()) return;
							activeRunner.start({ trigger: "scheduler" });
						}
					}],
					...reviewProviders.length > 0 ? [{
						name: "work_review",
						nextDelay: () => REFRESH_INTERVAL_MS,
						run: runAutomaticReview
					}] : []
				]
			});
			step("scheduler", { started: scheduler !== null });
			if (scheduler !== null) firstRun = () => {
				if (waitsForSetup()) return;
				if (deps.local && adapters.length > 0) activeRunner.start({ trigger: "scheduler" });
				if (reviewProviders.length > 0) requestAutomaticReview();
			};
			appDeps = {
				workReview,
				reviewAuth,
				workReviewUsesSources: nativeReview !== void 0,
				db,
				logger,
				port: config.port,
				now,
				timezone,
				version,
				runner: activeRunner,
				reset,
				refreshNeedsSetup: () => isResetSetupPending(dbForTasks),
				staticDir: deps.staticDir === void 0 ? config.staticDir : deps.staticDir,
				previewLabel: deps.previewLabel,
				github: github ?? void 0,
				chatgpt: chatgpt ?? void 0,
				claude: claude ?? void 0,
				paseoQuota,
				hq: roster?.managed ?? hq ?? void 0,
				claudeHooks: claudeHooks ?? void 0,
				hookIngest: claudeHooks ? {
					store: hookStore,
					token: hookToken,
					acceptsEvents: () => acceptsClaudeHookEvents,
					acceptsBackgroundWork: (observedAt) => claudeHooksSince !== null && observedAt > claudeHooksSince
				} : void 0,
				setup: {
					local: deps.local ?? deps.setup?.local,
					paseo: deps.paseo,
					codexOnPath: deps.setup?.codexOnPath
				},
				repos: deps.github && github ? {
					net: deps.github.net,
					auth: github.auth,
					requestSync: requestGithubSync
				} : void 0
			};
			if (shared) {
				app = createApp({
					...appDeps,
					paseoQuota: void 0,
					hq: roster?.standalone
				});
				paseoApp = connectionApp(createApp({
					...appDeps,
					hookIngest: void 0
				}), shared);
			} else app = createApp(managed ? {
				...appDeps,
				hookIngest: void 0
			} : appDeps);
		} else {
			if (managed) throw new DatabaseRecoveryError(recovery);
			app = createRecoveryApp({
				port: config.port,
				info: recovery,
				logger
			});
			step("recovery", { reason: recovery.reason });
		}
		let accepting = !managed && !shared;
		const bind = async (dispatch, port) => {
			const listener = await (deps.listen ?? nodeListen)({
				fetch: async (request) => {
					if (!accepting) return new Response("Agent Productivity HQ is starting.", { status: 503 });
					if (closing) return new Response("Agent Productivity HQ is shutting down.", { status: 503 });
					return track(Promise.resolve(dispatch(request)));
				},
				port,
				host: config.host
			});
			listeners.add(listener);
			return listener;
		};
		try {
			if (shared) {
				const hooks = appDeps?.hookIngest && createHookIngestApp(appDeps, appDeps.hookIngest);
				await bind((request) => {
					if (shared.browserEnabled()) return app.request(request);
					return hooks?.request(request) ?? new Response(null, { status: 404 });
				}, config.port);
			} else if (!managed) await bind(app.fetch, config.port);
			else if (appDeps?.hookIngest) await bind(createHookIngestApp(appDeps, appDeps.hookIngest).fetch, config.port);
		} catch (error) {
			if (error.code === "EADDRINUSE") throw new PortInUseError(config.port);
			throw error;
		}
		const attachRemote = async (access) => {
			const connection = shared?.paseoRead();
			if (closing || !appDeps || shared && !connection) throw new Error("The Agent Productivity HQ service is unavailable.");
			if (revokeBrowserAccess) throw new Error("The Agent Productivity HQ browser share is already open.");
			const owner = createOwnerBrowserAccess({
				access,
				dataDir: config.dataDir,
				now
			});
			const handoff = createBrowserHandoff(new URL(`https://${access.host}`).origin, now);
			const revoke = () => {
				if (revokeBrowserAccess !== revoke) return;
				revokeBrowserAccess = void 0;
				handoff.close();
				try {
					owner.close();
				} catch {
					logger.warn("could not remove the browser unlock code file", { source: "boot" });
				}
			};
			revokeBrowserAccess = revoke;
			let listener;
			try {
				const remoteApp = createApp({
					...appDeps,
					remote: {
						...access,
						session: owner.middleware,
						handoff
					}
				});
				const target = shared ? connectionApp(remoteApp, shared, connection) : remoteApp;
				listener = await bind(target.fetch, 0);
			} catch (error) {
				revoke();
				throw error;
			}
			let closed;
			const close = () => {
				revoke();
				return closed ??= new Promise((done) => {
					listener.close(() => {
						listeners.delete(listener);
						done();
					});
					listener.closeAllConnections?.();
				});
			};
			const address = listener.address?.();
			if (closing || revokeBrowserAccess !== revoke || !address || typeof address === "string" || !address.port) {
				await close();
				throw new Error("Agent Productivity HQ could not bind a loopback port for Tailscale Serve.");
			}
			return {
				port: address.port,
				issueBrowserTicket: handoff.issueTicket,
				close
			};
		};
		if (managed && !(await app.request("/api/health", { headers: { host: `${config.host}:${config.port}` } })).ok) throw new Error("The Agent Productivity HQ service failed its startup health check.");
		const remotePort = remote ? (await attachRemote(remote)).port : void 0;
		accepting = true;
		await claudeHooks?.listening({
			port: config.port,
			token: hookToken
		});
		step("listen", {
			host: config.host,
			port: config.port,
			mode: recovery ? "recovery" : "normal",
			today: todayIn(now(), timezone),
			...remotePort === void 0 ? {} : { remotePort }
		});
		const claimsChanged = () => {
			if (closing) return;
			onClaimsChanged?.();
			if (active() && firstRun) {
				const start = firstRun;
				firstRun = null;
				start();
			}
		};
		claimsChanged();
		const timeoutMs = deps.shutdownTimeoutMs ?? 5e3;
		let stopping = null;
		const shutdown = () => stopping ??= (async () => {
			logger.info("shutting down", {
				source: "boot",
				step: "shutdown"
			});
			closing = true;
			revokeBrowserAccess?.();
			scheduler?.stop();
			const deadline = performance.now() + timeoutMs;
			const reviewClosed = Promise.all([workReview?.close(), reviewAuth?.close()]);
			const hqClosed = hq?.close();
			const hooksClosed = claudeHooks?.close();
			hookStore.clear();
			const closed = [...listeners].map((listener) => {
				const result = new Promise((done) => listener.close(() => done()));
				listener.closeIdleConnections?.();
				return result;
			});
			await Promise.race([Promise.allSettled([...closed, ...requests]), sleep(timeoutMs)]);
			for (const listener of listeners) listener.closeAllConnections?.();
			closeAccountFlows?.();
			await reviewClosed;
			await hqClosed;
			await hooksClosed;
			hookStore.clear();
			if (requests.size !== 0) return;
			if (!(runner === null || await Promise.race([runner.idle().then(() => true), sleep(Math.max(0, deadline - performance.now())).then(() => false)]))) return;
			db?.close();
			lock.release();
		})();
		return {
			mode: recovery ? "recovery" : "normal",
			url: baseUrl(config.port),
			recovery,
			app,
			db,
			...remotePort === void 0 ? {} : { remotePort },
			...paseoApp ? { paseoApp } : {},
			...shared ? {
				claimsChanged,
				async idle() {
					await Promise.allSettled([...requests]);
					await runner?.idle();
					await workReview?.idle();
				}
			} : {},
			...deps.managed || paseoApp ? {
				attachRemote,
				trackManagedOperation: (operation) => {
					track(operation).catch(() => void 0);
				}
			} : {},
			shutdown
		};
	} catch (error) {
		await Promise.all([workReview?.close(), reviewAuth?.close()]);
		logger.error("boot failed", {
			source: "boot",
			code: "boot_failed",
			error
		});
		revokeBrowserAccess?.();
		scheduler?.stop();
		const hqClosed = hq?.close();
		const hooksClosed = claudeHooks?.close();
		hookStore.clear();
		await Promise.all([...listeners].map((listener) => {
			const closed = new Promise((done) => listener.close(() => done()));
			listener.closeAllConnections?.();
			return closed;
		}));
		closeAccountFlows?.();
		await hqClosed;
		await hooksClosed;
		db?.close();
		lock.release();
		throw error;
	}
}
export { REFRESH_INTERVAL_MS as a, machineTimeZone as c, createPaseoNative as d, PortInUseError as i, nodeListen as l, BOOT_STEPS as n, SHUTDOWN_TIMEOUT_MS as o, DatabaseRecoveryError as r, boot as s, AlreadyRunningError as t, packageVersion as u };
