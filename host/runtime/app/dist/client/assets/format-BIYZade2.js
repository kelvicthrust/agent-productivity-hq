import { A as strictObject, C as boolean, D as number, E as literal, O as object, S as array, T as int$1, b as _enum, j as string, rt as require_jsx_runtime, v as date, y as datetime } from "./libraries-CFJx301J.js";
// src/client/lib/orcaBrowser.ts
var ORCA_BROWSER_REOPEN = "Reopen this dashboard from Agent HQ in Orca.";
var STORAGE_KEY = "agent-productivity-hq:orca-browser";
var TICKET_PREFIX = "#hq=";
var TIMEOUT_MS = 12e4;
var Token = string().regex(/^[A-Za-z0-9_-]{43}$/);
var Session = object({
	token: Token,
	label: string().min(1),
	local: boolean()
});
var Opened = Session.extend({ path: string().max(4096).regex(/^\/(?:hq|trends|delivery|usage|sources|setup)?(?:\?[^#]*)?$/) });
var Reply = object({
	status: number().int(),
	body: string()
});
var current$1;
function isOrcaBrowser() {
	return current$1 !== void 0;
}
function forget(browser) {
	current$1 = void 0;
	try {
		browser.sessionStorage.removeItem(STORAGE_KEY);
	} catch {}
}
/**
* Exchange the link's one-time ticket, or restore this tab's session after a reload. The ticket leaves the address before the
* first await. `null` means the tab has to be reopened from Orca.
*/
async function openOrcaBrowser(browser, post) {
	const { hash, pathname, search } = browser.location;
	if (!hash.startsWith(TICKET_PREFIX)) try {
		const saved = browser.sessionStorage.getItem(STORAGE_KEY);
		if (saved === null) return null;
		const session = Session.parse(JSON.parse(saved));
		current$1 = {
			browser,
			post,
			session
		};
		return session;
	} catch {
		return null;
	}
	browser.history.replaceState(browser.history.state, "", pathname + search);
	forget(browser);
	try {
		const response = await post("/_hq/open", { ticket: Token.parse(hash.slice(4)) }, AbortSignal.timeout(TIMEOUT_MS));
		if (response.status !== 200) return null;
		const { path, ...session } = Opened.parse(await response.json());
		browser.history.replaceState(browser.history.state, "", path);
		current$1 = {
			browser,
			post,
			session
		};
		try {
			browser.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
		} catch {}
		return session;
	} catch {
		return null;
	}
}
/** One dashboard operation. A rejection that is not the caller's own abort means the tab's session is over. */
async function orcaBrowserRequest(operation, signal) {
	if (!current$1) throw new Error(ORCA_BROWSER_REOPEN);
	const { browser, post, session } = current$1;
	const timeout = AbortSignal.timeout(TIMEOUT_MS);
	const response = await post("/_hq/request", operation, signal ? AbortSignal.any([signal, timeout]) : timeout, session.token);
	if (response.status !== 200) {
		forget(browser);
		throw new Error(ORCA_BROWSER_REOPEN);
	}
	return Reply.parse(await response.json());
}
// src/shared/contracts/common.ts
/** `YYYY-MM-DD`, a calendar date in the report timezone. */
var DateString = date();
/** An ISO-8601 UTC instant. */
var Instant = datetime();
/** An API integer. */
var Int = int$1();
var Provider = _enum(["codex", "claude"]);
var ActivityProvider = _enum([
	"codex",
	"claude",
	"antigravity"
]);
var ProviderFilter = _enum(["all", ...ActivityProvider.options]);
var Granularity = _enum([
	"day",
	"week",
	"month"
]);
var AuthorFilter = _enum(["mine", "all"]);
var UsageCoverage = _enum([
	"ok",
	"partial",
	"unavailable",
	"stale",
	"none",
	"future"
]);
var DeliveryCoverage = _enum([
	"ok",
	"syncing",
	"none",
	"future"
]);
var AntigravityActivity = object({
	coverage: UsageCoverage,
	coveredFrom: DateString.nullable(),
	sessions: Int
});
/**
* What Antigravity's retained CLI records say about a scope. The recorded total is input + output. Cache reads are a separate
* category no total includes, and thinking and cache writes are not recorded.
*/
var AntigravityLedger = AntigravityActivity.extend({
	input: Int.optional(),
	output: Int.optional(),
	cacheRead: Int.optional(),
	/** input + output. Left out, with every category, where the counters are not verified for the scope. */
	total: Int.optional()
});
/** A provider headline total. null when coverage is unavailable, none or future; 0 means covered with no activity. */
var TokenCount = Int.nullable();
var LinkClass = _enum([
	"evidence",
	"owner",
	"suggested",
	"unlinked"
]);
var Scope = object({
	start: DateString,
	end: DateString,
	gran: Granularity,
	repos: array(string()),
	ignoredRepos: array(string()).optional(),
	provider: ProviderFilter,
	author: AuthorFilter,
	timezone: string()
});
object({
	status: literal("ok"),
	version: string(),
	schemaVersion: Int
});
var BootstrapIssue = object({
	kind: _enum([
		"source",
		"account",
		"repo"
	]).optional(),
	id: string().optional(),
	label: string().optional()
});
var BootstrapResponse = object({
	setupComplete: boolean(),
	timezone: string(),
	today: DateString,
	lookbackStart: DateString,
	githubLogin: string().nullable().optional(),
	greetingName: string().nullable().optional(),
	paseoManaged: literal(true).optional(),
	version: string().optional(),
	issues: array(BootstrapIssue)
});
// src/shared/contracts/hq.ts
var HqProvider = _enum([
	"codex",
	"claude",
	"antigravity",
	"other"
]);
var HqState = _enum([
	"starting",
	"working",
	"waiting",
	"idle",
	"error",
	"finished"
]);
var HqActivity = _enum([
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
var HqWaitReason = _enum([
	"permission",
	"question",
	"plan_approval"
]);
var HqAgent = object({
	/** Opaque and stable for as long as the agent is on the roster. */
	id: string(),
	/** Selected daemon's agent identity, available to managed Paseo clients for navigation. */
	paseoAgentId: string().optional(),
	/** An unread Paseo result or error. An explicit false is a known acknowledged error. */
	reviewPending: boolean().optional(),
	/** Paseo reports work that continues outside the foreground turn. */
	backgroundWorkActive: boolean().optional(),
	/** The last task snapshot reported by Claude Code for this session. */
	backgroundWork: object({
		subagents: number().int().nonnegative(),
		shellJobs: number().int().nonnegative(),
		monitors: number().int().nonnegative(),
		reportedAt: Instant,
		stale: boolean()
	}).optional(),
	/** The parent's recent snapshot includes this subagent. */
	backgroundSubagent: boolean().optional(),
	/** An empty thread retained in the roster to link descendants. */
	confirmedEmpty: boolean().optional(),
	provider: HqProvider,
	/** Recorded Paseo model selection, available for Antigravity, or a recognized model id from a delegated worker's status record. */
	model: string().optional(),
	thinking: string().optional(),
	kind: _enum(["root", "child"]),
	/** Only when the parent is on this roster; see `parentAway`. */
	parentId: string().nullable(),
	/**
	* Where the parent link came from: the provider's own record, Paseo, or a delegated worker's status record (a CLI worker such as a
	* delegated Codex verification run naming the session that launched it). null when there is no parent.
	*/
	parentBasis: _enum([
		"native",
		"paseo",
		"delegated"
	]).nullable(),
	/** The agent has a parent that is not on this roster. */
	parentAway: boolean(),
	/** Main Paseo workspace title, individual recorded title, provider subagent label, or `Verification` for a delegated verification worker's own row. */
	title: string().nullable(),
	/** `owner/name`. */
	repo: string().nullable(),
	workspace: string().nullable(),
	state: HqState,
	activity: HqActivity,
	waitReason: HqWaitReason.nullable(),
	/** `reported` by the provider, Paseo or a delegated worker's status record; `inferred` from a transcript's silence. */
	confidence: _enum(["reported", "inferred"]),
	/** When `state` last changed (for a delegated worker's own row, when its state or activity last changed). */
	since: Instant,
	lastActivityAt: Instant,
	startedAt: Instant.nullable(),
	/** `delegated`: a delegated worker's status record describes this agent (present only when true). */
	seenBy: object({
		paseo: boolean(),
		transcript: boolean(),
		delegated: literal(true).optional()
	})
});
var HqFeed = object({
	id: _enum([
		"paseo",
		"claude",
		"codex",
		"antigravity"
	]),
	status: _enum([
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
/** The roster as the live service builds it: the part of `GET /api/hq` that comes from the feeds. */
var HqRoster = object({
	generatedAt: Instant,
	feeds: array(HqFeed),
	agents: array(HqAgent),
	/** The roster was cut to its cap. */
	truncated: boolean()
});
/**
* Whether Claude Code's hooks (the opt-in switch on the HQ page) tell HQ exactly when an agent outside Paseo is waiting: `off`
* (the owner has not turned it on), `on`, `needs_repair` (HQ's entries are there but no longer match, e.g. after an upgrade or
* a moved data folder) or `unavailable` (no Claude Code folder, or a settings file that cannot be changed).
*/
var ExactPrompts = _enum([
	"off",
	"on",
	"needs_repair",
	"unavailable"
]);
/**
* One agent as Orca on the selected Mac reports it now. No session, terminal or workspace id, path, task, prompt or message is
* part of it.
*/
var HqOrcaAgent = object({
	/** The roster `id` of the same agent, only on an exact match; else null. */
	agentId: string().nullable(),
	provider: HqProvider,
	title: string().min(1).max(120).nullable(),
	workspace: string().min(1).max(80),
	state: _enum([
		"working",
		"blocked",
		"waiting",
		"done"
	]),
	since: Instant
});
/** Universal Orca only. `partial`: the read may be missing agents. */
var HqOrca = object({
	partial: boolean(),
	agents: array(HqOrcaAgent).max(60)
});
var HqResponse = HqRoster.extend({ exactPrompts: ExactPrompts });
var OrcaHqResponse = HqResponse.extend({ orca: HqOrca.optional().catch({
	partial: true,
	agents: []
}) });
var ClaudeHookEventName = _enum([
	"PermissionRequest",
	"Notification",
	"Stop",
	"SessionStart",
	"SessionEnd"
]);
/**
* Why a settings file cannot be changed. A fixed code; the file's own text is never part of it. `unsupported_layout`: the file is
* valid, but its text cannot be edited by a small local change that leaves every other byte alone and reads back as exactly the
* intended settings (HQ never rewrites a settings file from a parsed copy), so HQ leaves it as it is. `backup_unusable`: the one-time
* copy HQ keeps beside the file (the file's name with HQ's backup suffix) is empty or is not a settings file, so it is not taken for
* a saved copy and the file is not replaced until the owner has looked at it.
*/
var ClaudeHooksFileReason = _enum([
	"unreadable",
	"not_json",
	"not_an_object",
	"unsupported_shape",
	"unsupported_layout",
	"not_writable",
	"backup_unusable"
]);
var ClaudeHooksFile = object({
	/** Home-relative (starting with ~) when it is under the home folder, else absolute. */
	path: string(),
	/** Whether the file exists now. A missing file is created by turning the switch on. */
	exists: boolean(),
	/** `absent`: no HQ entry. `present`: HQ's five entries, exactly as previewed. `needs_repair`: some HQ entry that does not match. `blocked`: cannot be changed (see `reason`). */
	state: _enum([
		"absent",
		"present",
		"needs_repair",
		"blocked"
	]),
	reason: ClaudeHooksFileReason.nullable()
});
_enum([
	"on",
	"off",
	"repair"
]);
/** HQ's own files in its hook folder. */
var ClaudeHooksOwnFile = _enum(["script", "registry"]);
/**
* The plan for ONE action: exactly what confirming it would do, computed from the files as they are now.
*   - `files` are the settings files the action would write (turn on: every file that gets entries; repair: every file whose entries
*     are replaced or added; turn off: only the files that hold HQ's entries), each with `reason` when HQ cannot make that change.
*   - `ownFiles` are HQ's own files the action writes (on, repair) or deletes (off), under `ownFolder`.
*   - `preview` is the fingerprint of this action's plan and of every byte of settings it was computed from. `PUT` must send back
*     the fingerprint of the action it confirms; a fingerprint that is not this action's current one is refused (409
*     `claude_hooks_stale`).
*/
var ClaudeHooksPlan = object({
	preview: string().regex(/^[0-9a-f]{64}$/),
	files: array(ClaudeHooksFile),
	ownFiles: array(ClaudeHooksOwnFile)
});
var ClaudeHooksStatus = object({
	state: ExactPrompts,
	/**
	* Why the switch is `unavailable` (`no_claude_folder`; `settings_blocked`: see `files`; `unsupported_path`: HQ's data folder or
	* Node path holds a character HQ cannot put in a shell command and read back, so it installs nothing) or `needs_repair`
	* (`entries_changed`: HQ's entries are not exactly what this app writes; `script_missing`: the hook script is missing or
	* differs, or is not a file the hook can run; `node_missing`: the Node the command names cannot be run, which repair cannot fix
	* (restart HQ); `registry_unpublished`: the running app could not publish where it listens, or the registry is one the installed
	* hook script would refuse (it applies the same rules), so a hook could not reach it), or `off`
	* with `cleanup_incomplete` (HQ's entries are gone from the settings but its own files are still in `leftover.folder`). Null when
	* `off` with nothing left, or `on`.
	*/
	reason: _enum([
		"no_claude_folder",
		"settings_blocked",
		"unsupported_path",
		"entries_changed",
		"script_missing",
		"node_missing",
		"registry_unpublished",
		"cleanup_incomplete"
	]).nullable(),
	/** The user-level settings files HQ looks at: one per Claude Code folder that exists, each in the state it is in now. */
	files: array(ClaudeHooksFile),
	/** The hook events that would get an entry. */
	events: array(ClaudeHookEventName),
	/** The exact command each entry runs. Empty when HQ cannot build one (`unsupported_path`). */
	command: string(),
	/**
	* The fingerprint of the action this state offers first (off: turn on; on: turn off; needs_repair: repair). The same value as
	* that action's `plans[...].preview`; any other action has its own, in `plans`.
	*/
	preview: string().regex(/^[0-9a-f]{64}$/),
	/** The plan of every action offered in this state. A state offers: off, `on`; on, `off`; needs_repair, `repair` and `off`; off with leftovers, `off` (to try again); unavailable, none. */
	plans: object({
		on: ClaudeHooksPlan.optional(),
		off: ClaudeHooksPlan.optional(),
		repair: ClaudeHooksPlan.optional()
	}),
	/** HQ's own files that are still in its hook folder while the switch is off (`reason: cleanup_incomplete`). `folder` is home-relative where it can be. */
	leftover: object({
		folder: string(),
		items: array(ClaudeHooksOwnFile)
	}).nullable(),
	/** HQ's hook folder as the owner knows it (home-relative where it can be): where `ownFiles` and `leftover` are. */
	ownFolder: string()
});
object({
	enabled: boolean(),
	preview: string().max(200).optional()
}).strict();
/** The most a hook's working directory may hold (UTF-16 units). */
var HOOK_CWD_MAX = 1024;
/**
* Text a hook field may not hold, in a path or anywhere: a control character (U+0000-U+001F, U+007F, U+0080-U+009F), a line or paragraph
* separator (U+2028, U+2029) or a lone surrogate (what is left when text was cut in the middle of a character). The same rule is
* written in `claude-hook.mjs`, which is plain JavaScript that cannot import this file; a test holds the two together.
*/
var HOOK_TEXT_FORBIDDEN = /[\u0000-\u001f\u007f-\u009f\u2028\u2029\ud800-\udfff]/u;
/** A POSIX absolute path, or a Windows one with a drive letter (`C:\` or `C:/`). A relative path, a UNC path and a bare name are not. */
var HOOK_ABSOLUTE_PATH = /^(?:\/|[A-Za-z]:[\\/])/;
/** An event name: letters only (`PermissionRequest`). */
var isHookEventName = (value) => /^[A-Za-z]{1,40}$/.test(value);
/** A short word of a hook: `notification_type` and `reason` (`permission_prompt`, `clear`): letters, digits and `._:-`. */
var isHookWord = (value) => /^[A-Za-z0-9._:-]{1,64}$/.test(value);
/** Whether `value` is a working directory a hook may name: absolute, 1 to 1024 long, no forbidden character. */
var isHookCwd = (value) => value.length >= 1 && value.length <= 1024 && HOOK_ABSOLUTE_PATH.test(value) && !HOOK_TEXT_FORBIDDEN.test(value);
object({
	hook_event_name: string().min(1).max(40).refine(isHookEventName),
	session_id: string().min(1).max(128).regex(/^[A-Za-z0-9._:-]+$/),
	notification_type: string().min(1).max(64).refine(isHookWord).optional(),
	reason: string().min(1).max(64).refine(isHookWord).optional(),
	cwd: string().min(1).max(HOOK_CWD_MAX).refine(isHookCwd).optional(),
	background_work: strictObject({
		observed_at: number().int().positive(),
		tasks: array(strictObject({
			id: string().min(1).max(128).regex(/^[A-Za-z0-9._:-]+$/),
			type: _enum([
				"subagent",
				"shell",
				"monitor"
			]),
			status: _enum(["running", "pending"])
		})).max(24).nullable()
	}).optional()
}).strict().refine((event) => event.background_work === void 0 || event.hook_event_name === "Stop");
// src/client/lib/orcaConnection.ts
function isUniversal() {
	return isOrcaPanel() && typeof __HQ_UNIVERSAL__ !== "undefined" && __HQ_UNIVERSAL__;
}
/**
* Separate that one-time read so neither the view nor the bound destination keeps it.
* Anything unreadable is dropped, and the dashboard reads bootstrap as usual.
*/
function splitBootstrap(reply) {
	if (reply.state !== "ready") return { view: reply };
	const { bootstrap, ...view } = reply;
	if (view.local !== false || typeof bootstrap !== "string") return { view };
	try {
		const value = JSON.parse(bootstrap);
		const parsed = BootstrapResponse.safeParse(value);
		if (parsed.success && !parsed.data.paseoManaged) {
			if (view.id && view.machines && parsed.data.setupComplete) {
				const roster = OrcaHqResponse.safeParse(value.orcaHq);
				if (roster.success) return {
					view,
					bootstrap: parsed.data,
					roster: roster.data
				};
			}
			return {
				view,
				bootstrap: parsed.data
			};
		}
	} catch {}
	return { view };
}
async function connection(action, id, signal) {
	const bridge = orcaFrame();
	if (!isUniversal() || !bridge) throw Error();
	const reply = await bridge.plugin.request("hq.connection", id ? {
		action,
		id
	} : { action }, {
		signal,
		timeoutMs: 12e4
	});
	signal?.throwIfAborted();
	if (!reply || typeof reply !== "object") throw Error();
	return reply;
}
var current;
function bindDestination(destination, leave, signal, switchTo) {
	if (!destination.session || !destination.label || typeof destination.local !== "boolean") throw Error();
	current = {
		destination,
		leave,
		signal,
		switchTo
	};
}
function activeDestination() {
	return current?.signal.aborted ? void 0 : current;
}
function manageConnection() {
	activeDestination()?.leave(true);
}
/** Leave this session for another Mac, or for the list of all of them when no id is given. */
function switchMachine(id) {
	activeDestination()?.switchTo(id);
}
// src/client/lib/orcaPanel.ts
function isOrcaPanel() {
	return false;
}
function remoteOrcaHost() {
	if (isUniversal()) {
		const target = activeDestination()?.destination;
		return target && !target.local ? target.label : void 0;
	}
	if (isOrcaPanel() && typeof __HQ_ORCA_HOST__ === "string") return __HQ_ORCA_HOST__ || void 0;
}
function remoteHostDescription(host) {
	return `In this ${isOrcaBrowser() ? "tab" : "panel"}, “this machine” means ${host}. HQ reads records, saves data and applies settings on that Mac.`;
}
function orcaFrame() {
	return globalThis.orca;
}
async function panelRequest(method, url, body, signal) {
	const browser = isOrcaBrowser();
	const host = browser ? void 0 : orcaFrame();
	if (!(browser || host) || !url.startsWith("/api/")) throw new Error("Dashboard API unavailable");
	signal?.throwIfAborted();
	const session = activeDestination();
	if ((browser || isUniversal()) && !session) throw Error("No selected data Mac");
	const operation = body === void 0 ? {
		method,
		url
	} : {
		method,
		url,
		body
	};
	const stop = session ? AbortSignal.any(signal ? [signal, session.signal] : [session.signal]) : signal;
	const reply = await (host ? host.plugin.request("hq.request", session ? {
		session: session.destination.session,
		operation
	} : operation, {
		signal: stop,
		timeoutMs: 12e4
	}) : orcaBrowserRequest(operation, stop)).catch((error) => {
		if (session && !stop?.aborted) session.leave(false);
		throw error;
	});
	stop?.throwIfAborted();
	if (!Number.isInteger(reply.status) || typeof reply.body !== "string") throw new Error("Invalid dashboard response");
	return new Response(reply.status === 204 ? null : reply.body, { status: reply.status });
}
// src/client/lib/cx.ts
/** Join class names, dropping falsy parts. */
function cx(...parts) {
	return parts.filter(Boolean).join(" ");
}
// src/client/components/Icon.tsx
var import_jsx_runtime = require_jsx_runtime();
var stroke = {
	fill: "none",
	stroke: "currentColor",
	strokeWidth: 1.5,
	strokeLinecap: "round",
	strokeLinejoin: "round"
};
var PATHS = {
	check: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M3.5 8.5l3 3 6-6.5",
		...stroke
	}),
	alert: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M8 2.5l6 10.5H2L8 2.5z",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M8 6.5v3",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			cx: "8",
			cy: "11.4",
			r: ".85",
			fill: "currentColor"
		})
	] }),
	error: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
		cx: "8",
		cy: "8",
		r: "6",
		...stroke
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M5.9 5.9l4.2 4.2M10.1 5.9l-4.2 4.2",
		...stroke
	})] }),
	none: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
		cx: "8",
		cy: "8",
		r: "6",
		...stroke
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M5.3 8h5.4",
		...stroke
	})] }),
	lock: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
		x: "3.5",
		y: "7",
		width: "9",
		height: "6.5",
		rx: "1.2",
		...stroke
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M5.5 7V5.2a2.5 2.5 0 015 0V7",
		...stroke
	})] }),
	clock: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
		cx: "8",
		cy: "8",
		r: "6",
		...stroke
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M8 4.8V8l2.2 1.4",
		...stroke
	})] }),
	refresh: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M13 8a5 5 0 11-1.6-3.7",
		...stroke
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M12.3 1.8v2.9H9.4",
		...stroke
	})] }),
	external: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M9.5 2.5h4v4M13.5 2.5l-6 6",
		...stroke
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M12 9.5v3a1 1 0 01-1 1H3.5a1 1 0 01-1-1V5a1 1 0 011-1h3",
		...stroke
	})] }),
	chevronRight: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M6 3.5L10.5 8 6 12.5",
		...stroke
	}),
	chevronDown: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M3.5 6L8 10.5 12.5 6",
		...stroke
	}),
	plus: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M8 3v10M3 8h10",
		...stroke
	}),
	close: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M4 4l8 8M12 4l-8 8",
		...stroke
	}),
	info: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			cx: "8",
			cy: "8",
			r: "6",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M8 7.3v3.9",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			cx: "8",
			cy: "4.9",
			r: ".85",
			fill: "currentColor"
		})
	] }),
	overview: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			x: "2.5",
			y: "2.5",
			width: "4.5",
			height: "4.5",
			rx: "1",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			x: "9",
			y: "2.5",
			width: "4.5",
			height: "4.5",
			rx: "1",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			x: "2.5",
			y: "9",
			width: "4.5",
			height: "4.5",
			rx: "1",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			x: "9",
			y: "9",
			width: "4.5",
			height: "4.5",
			rx: "1",
			...stroke
		})
	] }),
	trends: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M2.5 12.5l3.5-4 3 2.5 4.5-6",
		...stroke
	}),
	merge: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			cx: "4.5",
			cy: "3.5",
			r: "1.6",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			cx: "4.5",
			cy: "12.5",
			r: "1.6",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			cx: "11.5",
			cy: "8.5",
			r: "1.6",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M4.5 5.1v5.8M4.5 5.6c0 2.3 2 2.9 5.4 2.9",
			...stroke
		})
	] }),
	layers: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M8 2.5l5.5 3L8 8.5 2.5 5.5 8 2.5z",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M2.5 8.5L8 11.5l5.5-3",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M2.5 11.2L8 14.2l5.5-3",
			...stroke
		})
	] }),
	plug: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M5.5 2.5v3M10.5 2.5v3",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M3.5 5.5h9v2a4.5 4.5 0 01-9 0v-2z",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M8 12v2",
			...stroke
		})
	] }),
	hq: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M2 7.6L8 2.5l6 5.1",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M3.8 6.6v6.9h8.4V6.6",
			...stroke
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M6.7 13.5V10h2.6v3.5",
			...stroke
		})
	] }),
	filter: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M2.5 3.5h11l-4.3 5v4l-2.4 1v-5l-4.3-5z",
		...stroke
	}),
	calendar: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
		x: "2.5",
		y: "3.5",
		width: "11",
		height: "10",
		rx: "1.5",
		...stroke
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M2.5 6.5h11M5.5 2v3M10.5 2v3",
		...stroke
	})] }),
	dotSolid: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
		cx: "8",
		cy: "8",
		r: "3.5",
		fill: "currentColor"
	}),
	dotDashed: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
		cx: "8",
		cy: "8",
		r: "4.5",
		fill: "none",
		stroke: "currentColor",
		strokeWidth: "1.4",
		strokeDasharray: "2 1.6"
	}),
	dash: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M4.5 8h7",
		...stroke
	}),
	spinner: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
		className: "origin-[8px_8px] animate-spin motion-reduce:animate-none",
		cx: "8",
		cy: "8",
		r: "5.5",
		fill: "none",
		stroke: "currentColor",
		strokeWidth: "1.6",
		strokeDasharray: "20 15",
		strokeLinecap: "round"
	})
};
/** Decorative: always sits beside text that carries the meaning. `size` scales the 16px drawing (badges use 12). */
function Icon({ name, size = 16, className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
		className: cx("shrink-0", className),
		viewBox: "0 0 16 16",
		width: size,
		height: size,
		"aria-hidden": "true",
		focusable: "false",
		children: PATHS[name]
	});
}
// src/shared/domain/periods.ts
var MONTHS = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec"
];
var DOW = [
	"Mon",
	"Tue",
	"Wed",
	"Thu",
	"Fri",
	"Sat",
	"Sun"
];
var plain = (date) => Temporal.PlainDate.from(date, { overflow: "reject" });
/** 1 = Monday … 7 = Sunday. */
var isoWeekday = (date) => plain(date).dayOfWeek;
var formatWeekday = (date) => DOW[isoWeekday(date) - 1];
var formatDay = (date) => `${MONTHS[Number(date.slice(5, 7)) - 1]} ${Number(date.slice(8))}`;
var formatDayLong = (date) => `${formatDay(date)}, ${date.slice(0, 4)}`;
function formatRange(a, b) {
	if (a === b) return formatDayLong(a);
	if (a.slice(0, 4) === b.slice(0, 4)) return `${formatDay(a)} – ${formatDayLong(b)}`;
	return `${formatDayLong(a)} – ${formatDayLong(b)}`;
}
// src/shared/domain/tokens.ts
/** "1.2M", "850K", "42": the compact count used in chart readouts (matches the prototype). */
function compactCount(n) {
	if (n == null || Number.isNaN(n)) return "—";
	const a = Math.abs(n);
	const trim = (x) => {
		const s = x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2);
		return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
	};
	if (a >= 1e9) return `${trim(n / 1e9)}B`;
	if (a >= 1e6) return `${trim(n / 1e6)}M`;
	if (a >= 1e3) return `${trim(n / 1e3)}K`;
	return String(Math.round(n));
}
// src/client/lib/format.ts
/** "38.1M", "850K", "42", or "—" when there is no number. The same output as the prototype's `compact`. */
var compact = compactCount;
var INTEGER = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
/** A whole number with thousands separators ("1,234,567"); "—" when there is no number. */
function int(n) {
	return n == null || Number.isNaN(n) ? "—" : INTEGER.format(n);
}
var PLURAL = typeof Intl.PluralRules === "function" ? new Intl.PluralRules("en-US") : void 0;
/** The singular for exactly one, else `many` (default: `one` + "s"): plural(2, 'child', 'children') is "children". */
function plural(n, one, many) {
	return (PLURAL ? PLURAL.select(n) === "one" : Math.abs(n) === 1) ? one : many ?? `${one}s`;
}
/** The number and its noun together, so a label always agrees with its number: "1 session", "2 children". */
function count(n, one, many) {
	return `${int(n)} ${plural(n, one, many)}`;
}
/** The parts that are present, joined with the product's " · " separator. */
function dotJoin(parts) {
	return parts.filter((part) => typeof part === "string" && part !== "").join(" · ");
}
var formatters = /* @__PURE__ */ new Map();
function wallClock(epochMs, timeZone) {
	const key = timeZone ?? "";
	let formatter = formatters.get(key);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat("en-US", {
			...timeZone ? { timeZone } : {},
			hourCycle: "h23",
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit"
		});
		formatters.set(key, formatter);
	}
	const parts = {};
	for (const part of formatter.formatToParts(epochMs)) parts[part.type] = part.value;
	return {
		date: `${parts["year"]}-${parts["month"]}-${parts["day"]}`,
		hour: Number(parts["hour"]),
		minute: Number(parts["minute"])
	};
}
/** "9:52 AM", "12:05 PM": a 24-hour clock reading as the 12-hour time the design uses. */
function formatTimeOfDay(hour24, minute) {
	return `${hour24 % 12 === 0 ? 12 : hour24 % 12}:${String(minute).padStart(2, "0")} ${hour24 >= 12 ? "PM" : "AM"}`;
}
/** "Nov 2, 10:52 AM": the one session time the UI shows (after the word "Started"). `timeZone` defaults to this machine's. */
function formatStarted(instant, timeZone) {
	const epochMs = Date.parse(instant);
	if (Number.isNaN(epochMs)) return "—";
	const { date, hour, minute } = wallClock(epochMs, timeZone);
	return `${formatDay(date)}, ${formatTimeOfDay(hour, minute)}`;
}
/** The calendar day (`YYYY-MM-DD`) of an instant in `timeZone` (default: this machine's), or null when it is not an instant. */
function dayOf(instant, timeZone) {
	const epochMs = Date.parse(instant);
	return Number.isNaN(epochMs) ? null : wallClock(epochMs, timeZone).date;
}
/** "today, 9:42 AM" for a time on today's date, else "Nov 3, 6:12 PM": for refresh and attempt times in sentences. */
function formatWhen(instant, options = {}) {
	const epochMs = Date.parse(instant);
	if (Number.isNaN(epochMs)) return "—";
	const { date, hour, minute } = wallClock(epochMs, options.timeZone);
	const today = options.today ?? wallClock(Date.now(), options.timeZone).date;
	const time = formatTimeOfDay(hour, minute);
	return date === today ? `today, ${time}` : `${formatDay(date)}, ${time}`;
}
/** The first letter capitalised, for a phrase that starts a line instead of continuing a sentence ("today, 9:42 AM"). */
function upperFirst(text) {
	return text === "" ? text : text[0].toUpperCase() + text.slice(1);
}
export { OrcaHqResponse as A, Provider as B, connection as C, switchMachine as D, splitBootstrap as E, DateString as F, isOrcaBrowser as G, TokenCount as H, DeliveryCoverage as I, openOrcaBrowser as K, Instant as L, ActivityProvider as M, AntigravityActivity as N, ClaudeHooksStatus as O, AntigravityLedger as P, Int as R, bindDestination as S, manageConnection as T, UsageCoverage as U, Scope as V, ORCA_BROWSER_REOPEN as W, orcaFrame as _, formatStarted as a, remoteOrcaHost as b, plural as c, formatDayLong as d, formatRange as f, isOrcaPanel as g, cx as h, dotJoin as i, BootstrapResponse as j, HqResponse as k, upperFirst as l, Icon as m, count as n, formatWhen as o, formatWeekday as p, dayOf as r, int as s, compact as t, formatDay as u, panelRequest as v, isUniversal as w, activeDestination as x, remoteHostDescription as y, LinkClass as z };
