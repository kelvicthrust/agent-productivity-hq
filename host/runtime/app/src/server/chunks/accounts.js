import { z } from "../../../vendor/zod.js";
// src/shared/contracts/common.js
var DateString = z.iso.date();
var Instant = z.iso.datetime();
var Int = z.int();
var Provider = z.enum(["codex", "claude"]);
var ActivityProvider = z.enum([
	"codex",
	"claude",
	"antigravity"
]);
var ProviderFilter = z.enum(["all", ...ActivityProvider.options]);
var Granularity = z.enum([
	"day",
	"week",
	"month"
]);
var AuthorFilter = z.enum(["mine", "all"]);
var UsageCoverage = z.enum([
	"ok",
	"partial",
	"unavailable",
	"stale",
	"none",
	"future"
]);
var DeliveryCoverage = z.enum([
	"ok",
	"syncing",
	"none",
	"future"
]);
var AntigravityActivity = z.object({
	coverage: UsageCoverage,
	coveredFrom: DateString.nullable(),
	sessions: Int
});
var AntigravityLedger = AntigravityActivity.extend({
	input: Int.optional(),
	output: Int.optional(),
	cacheRead: Int.optional(),
	total: Int.optional()
});
var TokenCount = Int.nullable();
var LinkClass = z.enum([
	"evidence",
	"owner",
	"suggested",
	"unlinked"
]);
var Scope = z.object({
	start: DateString,
	end: DateString,
	gran: Granularity,
	repos: z.array(z.string()),
	ignoredRepos: z.array(z.string()).optional(),
	provider: ProviderFilter,
	author: AuthorFilter,
	timezone: z.string()
});
// src/shared/contracts/account-report.js
var AccountReport = z.object({
	account: z.enum(["chatgpt", "claude"]),
	unit: z.enum(["tokens", "percent"]),
	periodTokens: Int.nullable().optional(),
	bucketSpan: z.object({
		start: DateString.optional(),
		end: DateString.optional()
	}).nullable().optional(),
	rateLimits: z.array(z.object({
		limitId: z.string(),
		label: z.string().nullable().optional(),
		usedPercent: z.number(),
		windowMinutes: Int.nullable().optional(),
		resetsAt: Instant.nullable().optional()
	})).optional(),
	scopeLabel: z.string(),
	localSameWindow: Int.nullable().optional(),
	windowDiffers: z.boolean().optional(),
	refreshedAt: Instant,
	stale: z.boolean().optional(),
	provenance: z.enum(["claude_code_oauth", "claude_statusline"]).optional()
});
// src/shared/contracts/link-health.js
var LinkRebuildResult = z.enum([
	"pending",
	"succeeded",
	"failed",
	"interrupted"
]);
var LinkHealth = z.object({
	state: z.enum([
		"fresh",
		"stale",
		"unavailable"
	]),
	lastSuccessfulAt: Instant.nullable()
});
// src/shared/contracts/sources.js
var SourceStatus = z.object({
	id: z.enum([
		"codex",
		"claude",
		"antigravity",
		"paseo",
		"github"
	]),
	name: z.string(),
	status: z.enum([
		"checking",
		"ok",
		"partial",
		"failed",
		"notfound",
		"denied",
		"notrunning",
		"needspassword"
	]),
	location: z.string().nullable().optional(),
	oldestDate: DateString.nullable().optional(),
	sessions: Int.nullable().optional(),
	hasRetainedData: z.boolean().optional(),
	unreadable: Int.optional(),
	unsupported: Int.optional(),
	lastSuccessAt: Instant.nullable().optional(),
	lastAttemptAt: Instant.nullable().optional(),
	lastAttemptResult: z.enum([
		"succeeded",
		"partial",
		"failed"
	]).nullable().optional(),
	consecutiveFailures: Int.min(0).optional(),
	staleAfter: DateString.nullable().optional(),
	message: z.string().nullable().optional(),
	retentionNote: z.string().nullable().optional()
});
var ClaudePlanLimitsState = z.enum([
	"unchecked",
	"ok",
	"signed_out",
	"credential_denied",
	"unsupported",
	"reconnect",
	"limited",
	"failed"
]);
var AccountStatus = z.object({
	id: z.enum([
		"github",
		"chatgpt",
		"claude"
	]),
	name: z.string(),
	status: z.enum([
		"existing",
		"connected",
		"notconnected",
		"needsapp",
		"reconnect",
		"unavailable",
		"connecting",
		"failed"
	]),
	statusText: z.string().optional(),
	login: z.string().nullable().optional(),
	via: z.enum([
		"gh",
		"app",
		"codex",
		"statusline",
		"claude_code"
	]).nullable().optional(),
	appClientIdSaved: z.boolean().nullable().optional(),
	planLimits: z.object({
		state: ClaudePlanLimitsState,
		lastCheckedAt: Instant.nullable(),
		retryAt: Instant.nullable(),
		report: AccountReport.nullable()
	}).optional(),
	captureEnabled: z.boolean().nullable().optional(),
	captureHealth: z.object({
		phase: z.enum([
			"off",
			"awaiting_edit",
			"active",
			"awaiting_removal",
			"needs_attention"
		]),
		recorded: z.boolean(),
		state: z.enum([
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
		settingsPath: z.string().nullable().optional(),
		projectOverrides: Int.optional(),
		backupPath: z.string().nullable().optional()
	}).nullable().optional(),
	reason: z.string().nullable().optional()
});
var ResetRequest = z.strictObject({ confirmed: z.literal(true) });
var RefreshRun = z.object({
	id: Int,
	state: z.enum([
		"running",
		"succeeded",
		"partial",
		"failed",
		"interrupted"
	]),
	startedAt: Instant,
	finishedAt: Instant.nullable().optional(),
	linkRebuild: LinkRebuildResult.nullable(),
	sources: z.record(z.string(), z.object({
		state: z.enum([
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
		message: z.string().nullable().optional()
	}))
});
var RefreshRequest = z.object({ sources: z.array(z.enum([
	"codex",
	"claude",
	"antigravity",
	"paseo",
	"github",
	"chatgpt_account"
])).optional() });
var AntigravityTranscriptLocation = z.object({
	transcripts: Int.min(0),
	incomplete: z.boolean()
});
var AntigravityDiscovery = z.object({
	cliOnPath: z.boolean(),
	checkedAt: Instant,
	surfaces: z.object({
		cli: AntigravityTranscriptLocation,
		app: AntigravityTranscriptLocation,
		ide: AntigravityTranscriptLocation
	})
});
z.object({
	chatgptCoverage: z.object({
		unit: z.enum(["tokens", "percent"]),
		bucketSpan: z.object({
			start: DateString.optional(),
			end: DateString.optional()
		}).nullable().optional(),
		stale: z.boolean().optional()
	}).optional(),
	sources: z.array(SourceStatus).optional(),
	accounts: z.array(AccountStatus).optional(),
	running: Int.nullable().optional(),
	antigravityDiscovery: AntigravityDiscovery.optional()
});
z.object({
	sources: z.array(SourceStatus).optional(),
	accounts: z.array(AccountStatus).optional(),
	antigravityDiscovery: AntigravityDiscovery.optional()
});
z.enum([
	"github",
	"chatgpt",
	"claude"
]);
z.enum(["github", "chatgpt"]);
var ChatgptDeviceOffer = z.object({
	verificationUri: z.literal("https://auth.openai.com/codex/device"),
	userCode: z.string().min(4).max(32).regex(/^[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*$/)
});
var ConnectResponse = z.object({
	loginId: z.string().nullable().optional(),
	mode: z.enum([
		"existing",
		"browser",
		"device"
	]).optional(),
	authUrl: z.url().nullable().optional(),
	userCode: z.string().nullable().optional(),
	verificationUri: z.url().nullable().optional(),
	expiresAt: Instant.nullable().optional()
});
z.object({
	state: z.enum([
		"pending",
		"connected",
		"failed",
		"expired",
		"cancelled"
	]).optional(),
	account: AccountStatus.optional(),
	message: z.string().nullable().optional()
});
var GithubAppRequest = z.object({ clientId: z.string().max(40).regex(/^[A-Za-z0-9.]+$/) }).strict();
var CapturePreviewAction = z.literal("remove");
var StatusLine = z.record(z.string(), z.unknown());
z.object({
	action: z.literal("remove"),
	settingsPath: z.string(),
	files: z.array(z.object({
		path: z.string(),
		exists: z.boolean(),
		current: z.unknown(),
		next: StatusLine.nullable(),
		hookReferenced: z.boolean()
	})),
	backupPath: z.string().nullable()
});
var UsageCaptureRequest = z.discriminatedUnion("action", [z.strictObject({ action: z.literal("begin_remove") }), z.strictObject({ action: z.literal("verify_remove") })]);
z.object({ account: AccountStatus });
var ClaudePlanLimitsCheckRequest = z.strictObject({ mode: z.literal("refresh").optional() });
z.object({ account: AccountStatus });
export { Int as C, Scope as D, ProviderFilter as E, TokenCount as O, Instant as S, Provider as T, AntigravityLedger as _, GithubAppRequest as a, DeliveryCoverage as b, ClaudePlanLimitsState as c, ResetRequest as d, SourceStatus as f, AntigravityActivity as g, ActivityProvider as h, ConnectResponse as i, UsageCoverage as k, RefreshRequest as l, AccountReport as m, ChatgptDeviceOffer as n, UsageCaptureRequest as o, LinkHealth as p, ClaudePlanLimitsCheckRequest as r, AccountStatus as s, CapturePreviewAction as t, RefreshRun as u, AuthorFilter as v, LinkClass as w, Granularity as x, DateString as y };
