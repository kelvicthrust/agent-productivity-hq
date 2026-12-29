import { A as strictObject, C as boolean, D as number, E as literal, M as unknown, N as url, O as object, S as array, b as _enum, j as string, k as record, w as discriminatedUnion } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
import { F as DateString, L as Instant, R as Int } from "./format-RH-vi_g2.js";
import { i as LinkRebuildResult } from "./bootstrap-B4unPHVR.js";
// src/shared/contracts/account-report.ts
var AccountReport = object({
	account: _enum(["chatgpt", "claude"]),
	unit: _enum(["tokens", "percent"]),
	periodTokens: Int.nullable().optional(),
	bucketSpan: object({
		start: DateString.optional(),
		end: DateString.optional()
	}).nullable().optional(),
	rateLimits: array(object({
		limitId: string(),
		label: string().nullable().optional(),
		usedPercent: number(),
		windowMinutes: Int.nullable().optional(),
		resetsAt: Instant.nullable().optional()
	})).optional(),
	scopeLabel: string(),
	localSameWindow: Int.nullable().optional(),
	windowDiffers: boolean().optional(),
	refreshedAt: Instant,
	stale: boolean().optional(),
	provenance: _enum(["claude_code_oauth", "claude_statusline"]).optional()
});
// src/shared/contracts/sources.ts
var SourceStatus = object({
	id: _enum([
		"codex",
		"claude",
		"antigravity",
		"paseo",
		"github"
	]),
	name: string(),
	status: _enum([
		"checking",
		"ok",
		"partial",
		"failed",
		"notfound",
		"denied",
		"notrunning",
		"needspassword"
	]),
	location: string().nullable().optional(),
	oldestDate: DateString.nullable().optional(),
	sessions: Int.nullable().optional(),
	/** Whether Agent Productivity HQ still holds records from this source, independent of discovery and attempts. */
	hasRetainedData: boolean().optional(),
	unreadable: Int.optional(),
	unsupported: Int.optional(),
	lastSuccessAt: Instant.nullable().optional(),
	lastAttemptAt: Instant.nullable().optional(),
	lastAttemptResult: _enum([
		"succeeded",
		"partial",
		"failed"
	]).nullable().optional(),
	/** Failed attempts in a row since the last attempt that was not a failure; 0 after any succeeded or partial attempt. */
	consecutiveFailures: Int.min(0).optional(),
	/** The last date fully collected before a failed refresh. */
	staleAfter: DateString.nullable().optional(),
	message: string().nullable().optional(),
	retentionNote: string().nullable().optional()
});
var ClaudePlanLimitsState = _enum([
	"unchecked",
	"ok",
	"signed_out",
	"credential_denied",
	"unsupported",
	"reconnect",
	"limited",
	"failed"
]);
var AccountStatus = object({
	id: _enum([
		"github",
		"chatgpt",
		"claude"
	]),
	name: string(),
	status: _enum([
		"existing",
		"connected",
		"notconnected",
		"needsapp",
		"reconnect",
		"unavailable",
		"connecting",
		"failed"
	]),
	statusText: string().optional(),
	login: string().nullable().optional(),
	via: _enum([
		"gh",
		"app",
		"codex",
		"statusline",
		"claude_code"
	]).nullable().optional(),
	appClientIdSaved: boolean().nullable().optional(),
	planLimits: object({
		state: ClaudePlanLimitsState,
		lastCheckedAt: Instant.nullable(),
		retryAt: Instant.nullable(),
		report: AccountReport.nullable()
	}).optional(),
	captureEnabled: boolean().nullable().optional(),
	captureHealth: object({
		phase: _enum([
			"off",
			"awaiting_edit",
			"active",
			"awaiting_removal",
			"needs_attention"
		]),
		recorded: boolean(),
		state: _enum([
			"off",
			"awaiting_edit",
			"awaiting_removal",
			"waiting",
			"ok",
			"no_limits",
			"idle",
			"replaced",
			"node_missing",
			"settings_unreadable",
			"profile_changed",
			"state_unreadable",
			"legacy_unverified"
		]),
		lastInvokedAt: Instant.nullable().optional(),
		capturedAt: Instant.nullable().optional(),
		settingsPath: string().nullable().optional(),
		projectOverrides: Int.optional(),
		backupPath: string().nullable().optional()
	}).nullable().optional(),
	reason: string().nullable().optional()
});
strictObject({ confirmed: literal(true) });
var RefreshRun = object({
	id: Int,
	state: _enum([
		"running",
		"succeeded",
		"partial",
		"failed",
		"interrupted"
	]),
	startedAt: Instant,
	finishedAt: Instant.nullable().optional(),
	linkRebuild: LinkRebuildResult.nullable(),
	sources: record(string(), object({
		state: _enum([
			"queued",
			"running",
			"succeeded",
			"partial",
			"failed",
			"skipped"
		]).optional(),
		imported: Int.optional(),
		duplicatesSkipped: Int.optional(),
		unreadable: Int.optional(),
		message: string().nullable().optional()
	}))
});
object({ sources: array(_enum([
	"codex",
	"claude",
	"antigravity",
	"paseo",
	"github",
	"chatgpt_account"
])).optional() });
var AntigravityTranscriptLocation = object({
	transcripts: Int.min(0),
	incomplete: boolean()
});
var AntigravityDiscovery = object({
	cliOnPath: boolean(),
	checkedAt: Instant,
	surfaces: object({
		cli: AntigravityTranscriptLocation,
		app: AntigravityTranscriptLocation,
		ide: AntigravityTranscriptLocation
	})
});
var SourcesResponse = object({
	chatgptCoverage: object({
		unit: _enum(["tokens", "percent"]),
		bucketSpan: object({
			start: DateString.optional(),
			end: DateString.optional()
		}).nullable().optional(),
		stale: boolean().optional()
	}).optional(),
	sources: array(SourceStatus).optional(),
	accounts: array(AccountStatus).optional(),
	running: Int.nullable().optional(),
	antigravityDiscovery: AntigravityDiscovery.optional()
});
var SetupDiscoverResponse = object({
	sources: array(SourceStatus).optional(),
	accounts: array(AccountStatus).optional(),
	antigravityDiscovery: AntigravityDiscovery.optional()
});
_enum([
	"github",
	"chatgpt",
	"claude"
]);
_enum(["github", "chatgpt"]);
/** Both the Codex reply and the remote panel must agree on the only permitted device page. */
var ChatgptDeviceOffer = object({
	verificationUri: literal("https://auth.openai.com/codex/device"),
	userCode: string().min(4).max(32).regex(/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/)
});
var ConnectResponse = object({
	loginId: string().nullable().optional(),
	mode: _enum([
		"existing",
		"browser",
		"device"
	]).optional(),
	authUrl: url().nullable().optional(),
	userCode: string().nullable().optional(),
	verificationUri: url().nullable().optional(),
	expiresAt: Instant.nullable().optional()
});
var ConnectPollResponse = object({
	state: _enum([
		"pending",
		"connected",
		"failed",
		"expired",
		"cancelled"
	]).optional(),
	account: AccountStatus.optional(),
	message: string().nullable().optional()
});
object({ clientId: string().max(40).regex(/^[A-Za-z0-9.]+$/) }).strict();
literal("remove");
var StatusLine = record(string(), unknown());
var UsageCapturePreview = object({
	action: literal("remove"),
	settingsPath: string(),
	files: array(object({
		path: string(),
		exists: boolean(),
		current: unknown(),
		next: StatusLine.nullable(),
		hookReferenced: boolean()
	})),
	backupPath: string().nullable()
});
discriminatedUnion("action", [strictObject({ action: literal("begin_remove") }), strictObject({ action: literal("verify_remove") })]);
var UsageCaptureResponse = object({ account: AccountStatus });
strictObject({ mode: literal("refresh").optional() });
var ClaudePlanLimitsCheckResponse = object({ account: AccountStatus });
export { UsageCapturePreview as a, RefreshRun as c, SourcesResponse as d, AccountReport as f, ConnectResponse as i, SetupDiscoverResponse as l, ClaudePlanLimitsCheckResponse as n, UsageCaptureResponse as o, ConnectPollResponse as r, AccountStatus as s, ChatgptDeviceOffer as t, SourceStatus as u };
