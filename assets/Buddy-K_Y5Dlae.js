import { $ as QueryClient, A as strictObject, C as boolean, M as unknown, O as object, b as _enum, j as string, k as record, rt as require_jsx_runtime } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
import { c as plural, g as isOrcaPanel, h as cx, l as upperFirst, n as count, s as int, v as panelRequest } from "./format-B0ID5lfq.js";
// src/shared/contracts/browser-handoff.ts
var PASEO_BROWSER_SESSION_HEADER = "X-Agent-Productivity-Browser-Session";
var PASEO_HANDOFF_PATH = "/api/paseo-handoff";
var BrowserHandoffToken = string().regex(/^[A-Za-z0-9_-]{43}$/);
strictObject({ ticket: BrowserHandoffToken });
var BrowserHandoffResponse = strictObject({ credential: BrowserHandoffToken });
var ErrorCode = _enum([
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
var ErrorEnvelope = object({ error: object({
	code: ErrorCode,
	message: string(),
	retryable: boolean(),
	details: record(string(), unknown()).optional()
}) });
// src/client/lib/api.ts
var ApiRequestError = class extends Error {
	code;
	status;
	retryable;
	details;
	constructor(code, message, options = {}) {
		super(message);
		this.name = "ApiRequestError";
		this.code = code;
		this.status = options.status ?? 0;
		this.retryable = options.retryable ?? false;
		this.details = options.details;
	}
};
function postOrcaBrowser(path, body, signal, token) {
	return fetch(path, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			...token ? { Authorization: `Bearer ${token}` } : {}
		},
		body: JSON.stringify(body),
		credentials: "omit",
		redirect: "error",
		signal
	});
}
var PASEO_SESSION_KEY = "agent-productivity-hq:paseo-browser";
var paseoSession;
function rememberPaseoCredential(session, credential) {
	session.credential = credential;
	try {
		if (credential === null) session.browser.sessionStorage.removeItem(PASEO_SESSION_KEY);
		else session.browser.sessionStorage.setItem(PASEO_SESSION_KEY, credential);
	} catch {}
}
async function openPaseoSession(browser, onExpired) {
	const session = {
		browser,
		onExpired,
		credential: null
	};
	paseoSession = session;
	const { hash, pathname, search } = browser.location;
	if (!hash.startsWith("#ticket=")) {
		try {
			const saved = BrowserHandoffToken.safeParse(browser.sessionStorage.getItem(PASEO_SESSION_KEY));
			session.credential = saved.success ? saved.data : null;
		} catch {
			return false;
		}
		return session.credential !== null;
	}
	browser.history.replaceState(browser.history.state, "", pathname + search);
	rememberPaseoCredential(session, null);
	const ticket = hash.slice(8);
	if (!BrowserHandoffToken.safeParse(ticket).success) return false;
	try {
		const { credential } = await apiSend("POST", PASEO_HANDOFF_PATH, BrowserHandoffResponse, { ticket });
		rememberPaseoCredential(session, credential);
		return true;
	} catch {
		return false;
	}
}
var expiredPaseoSession = () => new ApiRequestError("network", "Reopen Agent Productivity HQ from Paseo.", { status: 401 });
/** `?a=1&b=2` for the defined values, in key order; an empty string when there are none. */
function queryString(query) {
	if (!query) return "";
	const params = new URLSearchParams();
	for (const key of Object.keys(query).sort()) {
		const value = query[key];
		if (value !== void 0 && value !== null) params.set(key, String(value));
	}
	const text = params.toString();
	return text === "" ? "" : `?${text}`;
}
async function failure(response) {
	let body = null;
	try {
		body = await response.json();
	} catch {
		body = null;
	}
	const parsed = ErrorEnvelope.safeParse(body);
	if (parsed.success) {
		const { code, message, retryable, details } = parsed.data.error;
		return new ApiRequestError(code, message, {
			status: response.status,
			retryable,
			details
		});
	}
	return new ApiRequestError("internal", "The app answered with something unexpected.", {
		status: response.status,
		retryable: response.status >= 500
	});
}
async function request(method, path, schema, options) {
	const headers = { Accept: "application/json" };
	const init = {
		method,
		headers
	};
	let url = `${path}${queryString(options.query)}`;
	const session = paseoSession;
	let credential = null;
	if (session) {
		const origin = session.browser.location.origin;
		const target = new URL(url, origin);
		if (target.origin !== origin || !target.pathname.startsWith("/api/")) throw new ApiRequestError("network", "This request is outside the dashboard API.");
		url = target.href;
		init.credentials = "omit";
		init.mode = "same-origin";
		init.redirect = "error";
		if (target.pathname !== "/api/paseo-handoff") {
			credential = session.credential;
			if (!credential) throw expiredPaseoSession();
			headers[PASEO_BROWSER_SESSION_HEADER] = credential;
		}
	}
	if (options.signal) init.signal = options.signal;
	const body = method === "GET" ? void 0 : JSON.stringify(options.body ?? {});
	if (method !== "GET") {
		headers["Content-Type"] = "application/json";
		headers["X-Agent-Productivity-Request"] = "1";
		init.body = body;
	}
	let response;
	try {
		response = isOrcaPanel() ? await panelRequest(method, url, body, options.signal) : await fetch(url, init);
	} catch (error) {
		if (isOrcaPanel()) options.signal?.throwIfAborted();
		if (error instanceof DOMException && error.name === "AbortError") throw error;
		throw new ApiRequestError("network", "Agent Productivity HQ could not be reached.", { retryable: true });
	}
	if (session && credential !== null) {
		if (credential !== session.credential) throw expiredPaseoSession();
		if (response.status === 401) {
			rememberPaseoCredential(session, null);
			session.onExpired();
			throw expiredPaseoSession();
		}
	}
	if (!response.ok) throw await failure(response);
	if (schema === null || response.status === 204) return void 0;
	let json;
	try {
		json = await response.json();
	} catch {
		throw new ApiRequestError("unreadable", "The app answered with something unexpected.", { status: response.status });
	}
	if (credential !== null && credential !== session?.credential) throw expiredPaseoSession();
	const parsed = schema.safeParse(json);
	if (!parsed.success) throw new ApiRequestError("unreadable", "The app answered with something unexpected.", {
		status: response.status,
		details: { issues: parsed.error.issues.length }
	});
	return parsed.data;
}
/** GET `path` with the defined `query` values, parsed with `schema`. */
function apiGet(path, schema, options = {}) {
	return request("GET", path, schema, options);
}
/** POST, PUT or DELETE with a JSON body. Pass `null` as the schema for a 204 answer. */
function apiSend(method, path, schema, body, options = {}) {
	return request(method, path, schema, {
		body,
		...options
	});
}
// src/client/lib/queryClient.ts
var STALE_TIME_MS = 3e4;
/** The cache keys. `analytics` groups every dated query so one invalidation refreshes all numbers. */
var queryKeys = {
	bootstrap: ["bootstrap"],
	sources: ["sources"],
	paseoQuota: ["paseo-quota"],
	/** The live roster is its own key, not under `analytics`: it is polled, and a finished refresh run does not touch it. */
	hq: ["hq"],
	/** The Claude Code hooks switch's preview and status: read when the owner opens "What will change", and after a change. */
	hqHooks: ["hq-hooks"],
	analytics: (route, scope) => scope === void 0 ? ["analytics", route] : [
		"analytics",
		route,
		scope
	]
};
/** Retry only what the server marked retryable, and only twice; a 4xx or an unreadable answer will not change. */
function shouldRetry(failureCount, error) {
	return error instanceof ApiRequestError && error.retryable && failureCount < 2;
}
function createQueryClient() {
	return new QueryClient({ defaultOptions: { queries: {
		staleTime: STALE_TIME_MS,
		refetchOnWindowFocus: true,
		retry: shouldRetry
	} } });
}
/** After a refresh run finishes or a mutation succeeds: every number, source row and the issue count are stale. */
function invalidateServerState(client) {
	return Promise.all([
		client.invalidateQueries({ queryKey: ["analytics"] }),
		client.invalidateQueries({ queryKey: queryKeys.sources }),
		client.invalidateQueries({ queryKey: queryKeys.paseoQuota }),
		client.invalidateQueries({ queryKey: queryKeys.bootstrap })
	]).then(() => void 0);
}
// src/shared/domain/scope.ts
var PROVIDER_NAMES = {
	codex: "Codex",
	claude: "Claude Code",
	antigravity: "Antigravity"
};
/** "All repos", the repo's id, or "N repos". */
function repoScopeLabel(repos) {
	if (repos.length === 0) return "All repos";
	return repos.length === 1 ? repos[0] : `${repos.length} repos`;
}
/** The scope line under delivery figures. */
function deliveryScopeLabel(scope) {
	return `${repoScopeLabel(scope.repos)} · ${scope.author === "mine" ? "Authored by you" : "All authors"}`;
}
/** The scope line under usage figures. */
function usageScopeLabel(scope) {
	const provider = scope.provider === "all" ? "All providers" : PROVIDER_NAMES[scope.provider];
	return `This machine · ${repoScopeLabel(scope.repos)} · ${provider}`;
}
/** The providers a `provider` filter selects. */
var providersInScope = (provider) => provider === "all" ? ["codex", "claude"] : provider === "antigravity" ? [] : [provider];
/**
* The providers whose token figures a response carries: the ones the filter selects, then Antigravity when the response has its
* records (the API leaves Antigravity out when it was never found).
*/
var tokenProvidersIn = (provider, antigravity) => [...providersInScope(provider), ...antigravity ? ["antigravity"] : []];
var activityProvidersInScope = (provider) => provider === "all" ? [
	"codex",
	"claude",
	"antigravity"
] : [provider];
// src/client/lib/copy.ts
/** Shared by the filter controls and page subtitles. */
var PERIOD_LABEL = {
	today: "Today",
	"this-week": "This week",
	"last-week": "Last week",
	"this-month": "This month",
	"last-month": "Last month",
	"last-30": "Last 30 days",
	"last-90": "Last 90 days",
	"last-12m": "Last 12 months",
	custom: "Custom range"
};
/** Source rows by id: the two providers, Paseo (which adds identity to their sessions and is not a provider) and the GitHub sync (M6). */
var SOURCE_NAMES = {
	...PROVIDER_NAMES,
	paseo: "Paseo",
	github: "GitHub"
};
/**
* What a source brings in, for the sentences that count or name it. The local sources import sessions of usage; the GitHub sync
* brings merged PRs, so "GitHub usage" and "new sessions" would be wrong words for it.
*/
function recordsOf(id) {
	if (id === "github") return {
		noun: "merged PR",
		uncollected: () => "Merged PRs since then aren’t collected yet"
	};
	if (id === "paseo") return {
		noun: "agent",
		uncollected: () => "Agent changes since then haven’t been collected"
	};
	return {
		noun: "session",
		uncollected: (source) => `${source} usage since then isn’t collected yet`
	};
}
var LINK_LABELS = {
	evidence: "Evidence link",
	owner: "Owner-confirmed",
	suggested: "Suggested",
	unlinked: "Unlinked",
	rejected: "Marked incorrect"
};
/** What a session's Linked PRs cell says when it cannot say "Unlinked": the PRs were never checked. */
var LINK_STATUS_TEXT = {
	repoNotTracked: "Repo not tracked, so PRs not checked",
	repoUnknown: "No repo recorded, so PRs not checked",
	prsNotCollected: "PRs for this repo aren’t collected yet"
};
var RELATIONSHIP_LABELS = {
	root: "Root session",
	nativeChild: "Native subagent",
	paseoChild: "Paseo child agent",
	unknown: "Unknown relationship"
};
var SESSION_COPY = {
	noNameRecorded: "No name recorded",
	paseo: "Paseo",
	/** Read before the technical id so it is not taken for a stray string. Visually hidden. */
	idPrefix: "Session ID:",
	started: "Started",
	/** The accessible description of "Started" when the source records no start time and the first usage event stands in. */
	firstEventNote: "First recorded activity; this source doesn’t record a start time"
};
var STATUS_TEXT = {
	looking: "Looking…",
	found: "Found",
	partial: "Partial",
	/** A Partial source says how many records could not be read ("Partial · N unreadable", TECH). The number only, never a line. */
	partialUnreadable: (unreadable) => `Partial · ${int(unreadable)} unreadable`,
	refreshFailed: "Refresh failed",
	unavailable: "Unavailable",
	notFound: "Not found",
	notRunning: "Not running",
	accessDenied: "Access denied",
	/** A password-protected Paseo daemon (a source state, not an error; not yet designed, so the words are plain). */
	needsPassword: "Needs a password",
	refreshing: "Refreshing…",
	waitingForSignIn: "Waiting for sign-in…",
	existingSignIn: "Using your existing sign-in",
	connected: "Connected",
	notConnected: "Not connected",
	reconnectNeeded: "Reconnect needed",
	inaccessible: "Inaccessible",
	collecting: "Collecting",
	accessConfirmed: "Access confirmed",
	notTracked: "Not tracked"
};
var LEDGER_COPY = {
	caption: (provider) => `${PROVIDER_NAMES[provider]} token categories`,
	total: "Provider total",
	codex: {
		input: "Input",
		cachedInput: "Cached input",
		cachedInputNote: "included in input",
		output: "Output",
		reasoning: "Reasoning",
		reasoningNote: "included in output",
		rule: "Total = input + output. Cached input and reasoning are subsets and aren’t added again."
	},
	claude: {
		inputUncached: "Input (uncached)",
		cacheWrite: "Cache write",
		cacheRead: "Cache read",
		output: "Output",
		rule: "Total = uncached input + cache write + cache read + output (separate categories, none counted twice)."
	},
	antigravity: {
		input: "Input",
		output: "Output",
		cacheRead: "Cache reads",
		cacheReadNote: "not in the total",
		unavailable: "Unavailable",
		rule: "Total = input + output. Cache reads are separate and aren’t in the total. Thinking tokens and cache writes aren’t recorded."
	}
};
var COVERAGE_COPY = {
	regionLabel: "Source coverage",
	groups: {
		machine: "This machine",
		delivery: "Delivery",
		accounts: "Account reports"
	},
	github: "GitHub",
	lastSuccessfulRefresh: "Last successful refresh",
	refreshed: "Refreshed",
	manageSources: "Manage sources",
	since: (date) => `since ${date}`,
	found: "found",
	checking: "checking",
	partial: (unreadable) => unreadable ? `partial · ${int(unreadable)} unreadable` : "partial",
	refreshFailed: "refresh failed",
	notFound: "not found",
	notRunning: "not running",
	accessDenied: "access denied",
	reposTracked: (tracked, inaccessible) => `${count(tracked, "repo")} tracked${inaccessible > 0 ? ` · ${int(inaccessible)} inaccessible` : ""}`,
	reconnectNeeded: "reconnect needed",
	notConnected: "not connected",
	/** Connected, but no report has arrived yet: a first read, or Claude Code's first status-line update. */
	noReportYet: "connected · no report yet",
	tokensOnly: (window) => window ? `tokens · ${window}` : "tokens",
	percentOnly: "% of limit only"
};
var LINK_HEALTH_COPY = {
	fresh: null,
	stale: "Pull request links are out of date. Showing the last successful rebuild.",
	unavailable: "Links between pull requests and agent sessions haven’t been calculated yet. Imported pull requests can still appear."
};
var linkHealthNotice = (health) => LINK_HEALTH_COPY[health?.state ?? "fresh"];
var COVERAGE_PHRASES = {
	noLocalRecords: "No local records",
	historyUnavailable: "History unavailable",
	noRecords: "No records",
	unavailable: "Unavailable",
	noLocalRecordsOnMachine: "No local records on this machine.",
	historyUnavailableForPeriod: "History unavailable for this period.",
	noTrackedRepos: "No tracked repos",
	cachedRecentDaysMissing: "Cached; recent days missing",
	lastVerifiedRead: "Activity from the last verified read",
	fromDateOnly: (date) => `From ${date} only`
};
/** Notices above Overview, Trends and Usage. */
var RANGE_NOTICES = {
	noLocalRecords: "No local agent records were found on this machine. Usage here comes from account reports only and can’t be split by repo, session or PR.",
	/** `starts` reads like "Codex from Feb 2, 2026; Claude Code from Mar 14, 2026". */
	historyStarts: (starts) => `Local usage history on this machine starts: ${starts}. Earlier dates show as unavailable, not zero.`,
	repoFilter: "Repo filter is on: sessions with an unknown or untracked repo are excluded. Account-reported usage is not filtered by repo."
};
var EMPTY_REPOS = {
	heading: "No tracked repositories",
	body: "Add the GitHub repositories you want to follow. Merged PRs, and their links to agent sessions, appear once a repo is tracked. Local usage is still shown without them.",
	action: "Add repositories"
};
var PERIOD_NOT_HAPPENED = "This period hasn’t happened yet.";
/** "failed" for the first failure in a row, "failed again" after that (`SourceStatus.consecutiveFailures`). */
function failureWord(consecutiveFailures) {
	return consecutiveFailures > 1 ? "failed again" : "failed";
}
/**
* The attempt line, the same wherever a failed refresh is described: "Codex refresh failed today, 9:40 AM", then
* "Codex refresh failed again today, 9:52 AM". `when` is already formatted (`formatWhen`).
*/
function attemptLine(source, consecutiveFailures, when) {
	return `${source} refresh ${failureWord(consecutiveFailures)} ${when}`;
}
var REFRESH_COPY = {
	refresh: "Refresh",
	refreshAll: "Refresh all",
	allDescription: "Refresh sources and recheck any previously enabled Claude plan limits.",
	refreshing: "Refreshing…",
	retry: "Retry",
	retrying: "Retrying…",
	checkAgain: "Check again",
	viewSource: "View source",
	/** "Latest attempt:" on a Sources row, after a failure: "Failed today, 9:40 AM" / "Failed again today, 9:52 AM". */
	failedAttempt: (consecutiveFailures, when) => upperFirst(`${failureWord(consecutiveFailures)} ${when}`),
	attemptSucceeded: "Succeeded",
	attemptPartial: "Succeeded with problems",
	lastSuccess: (when) => `Last successful refresh: ${when}`,
	latestAttempt: (attempt) => `Latest attempt: ${attempt}`,
	toast: {
		/** The Retry succeeded for a source that had been failing. */
		recovered: (source, imported, noun = "session") => `${source} refreshed · ${int(imported)} new ${plural(imported, noun)} imported. Records already imported were skipped.`,
		failed: (source, again) => `${source} ${again ? "still " : ""}couldn’t be refreshed. Try again.`,
		notFound: (source) => `${source}: still no records on this machine.`,
		partial: (source, unreadable) => `${source} refreshed · ${count(unreadable, "record")} still unreadable.`,
		noNewRecords: (source) => `${source} refreshed · no new records. Nothing was duplicated.`,
		all: "Refreshed all sources · no duplicates.",
		allRecovered: (source, imported, noun = "session") => `Refreshed all sources · ${source} recovered with ${int(imported)} new ${plural(imported, noun)}; nothing duplicated.`
	}
};
/** The failed-refresh banner distinguishes the latest attempt from the last success and stored records. */
var BANNER_COPY = {
	heading: "Refresh failed.",
	body: (source, consecutiveFailures, attemptWhen, lastSuccess, retained, uncollected = `${source} usage since then isn’t collected yet`) => {
		return `${attemptLine(source, consecutiveFailures, attemptWhen)}.${lastSuccess ? ` ${REFRESH_COPY.lastSuccess(upperFirst(lastSuccess))}.` : ""}${lastSuccess && retained ? ` ${uncollected}.` : ""}${retained ? " Previously collected records are kept." : ""}`;
	},
	viewSource: REFRESH_COPY.viewSource,
	retry: REFRESH_COPY.retry,
	retrying: REFRESH_COPY.retrying
};
var SOURCES_COPY = {
	title: "Sources & repos",
	subtitle: "Setup and upkeep. Everyday review lives in Overview.",
	/**
	* "Data kept on this machine" (the D7 card, requirements P-29 to P-31). D7's own scope line reads "Design intent … not yet
	* verified", which is review scaffolding, so the scope line here says where the data is.
	*/
	dataKept: {
		title: "Data kept on this machine",
		scope: "Stored on this computer only",
		body: "Usage metrics and link metadata are kept for 12 months on this machine so history survives log cleanup. HQ keeps raw prompts, responses, tool output and credentials out of dashboard history. Generating a Work Review with your ChatGPT sign-in from Sources sends selected session excerpts and pull request metadata to OpenAI for cloud processing. This happens when you confirm generation or opt in to automatic refresh. HQ saves the generated notes, reviews and evidence links on this machine. Codex keeps its own sign-in; an older separate Work Review connection keeps its credentials in macOS Keychain.",
		claudePlan: "Checking Claude plan limits contacts Anthropic using your existing Claude Code sign-in and saves the limit percentages, reset times and check status."
	},
	reset: {
		title: "Reset Agent Productivity HQ",
		scope: "Clear this app’s data and return to first-time setup.",
		open: "Reset app",
		confirmTitle: "Reset Agent Productivity HQ?",
		removes: "This deletes HQ’s imported history, tracked repositories, session links, and saved account connections. It also removes HQ’s Claude Code hooks if enabled.",
		keeps: "Your provider sign-ins and original history stay in place. Setup will look for local sources again.",
		cancel: "Cancel",
		confirm: "Reset app and start over",
		pending: "Resetting…",
		failed: "HQ couldn’t finish resetting. Try again."
	},
	local: {
		title: "On this machine",
		/** A password-protected Paseo daemon: not designed yet, so the words are plain (Implementation, M8). */
		paseoPassword: "Paseo is asking for a password, which this dashboard doesn’t support.",
		paseoSnapshot: "Names and parents come from its last snapshot.",
		paseoNotRunning: "Start Paseo, then check again.",
		scope: "The dashboard reads supported agent records on the computer it’s installed on. There’s nothing to choose; what it finds appears here.",
		notFound: "Nothing in its usual locations on this machine. If you use it here, run it once, then check again.",
		location: "Location",
		foundAutomatically: "found automatically",
		historyFrom: (date, sessions) => `History from ${date}${sessions ? ` · ${count(sessions, "session")}` : ""}`
	},
	accounts: {
		title: "Accounts",
		scope: "Connection and report availability are shown separately. A connection doesn’t guarantee a report or local history.",
		footnote: "Sign-in opens the provider’s own page. The dashboard never asks for your password, model API keys or browser cookies. Local usage works without any account connection.",
		purpose: {
			chatgpt: "Optional · account-reported Codex usage",
			claude: "Uses your Claude Code sign-in to check your subscription limits. After the first successful check, Refresh and Refresh all also check these limits. macOS may ask for Keychain access.",
			github: "Needed for merged PR history and private repo access"
		},
		claudeRefresh: "Refresh and Refresh all also check these limits using your Claude Code sign-in.",
		identity: (login) => `Identity: ${login} (used for “Authored by you”)`,
		noReport: "Usage report: none until connected",
		tokensReport: (window, scope) => `Usage report: tokens · ${window} · ${scope}`,
		lastReport: (when) => `Last report: ${when}`,
		checkAccess: "Check access",
		reconnect: "Reconnect",
		connect: (name) => `Connect ${name}`,
		disconnect: "Disconnect",
		toast: {
			opening: (name) => `Opening ${name} sign-in in your browser…`,
			connected: (name) => `${name} connected. Usage report updated.`,
			disconnected: (name) => `${name} disconnected. Local usage is unaffected.`,
			githubOk: (readable) => `GitHub connection OK · ${count(readable, "tracked repo")} readable.`
		}
	},
	repos: {
		title: "Tracked repositories",
		scope: "Merged PRs come only from repos listed here",
		fieldLabel: "Add a GitHub repository",
		placeholder: "owner/name or https://github.com/owner/name",
		hint: "Private repos work when your GitHub connection can read them.",
		add: "Add repository",
		adding: "Checking access…",
		none: "No repositories tracked yet.",
		collectedPrs: (merged) => `${count(merged, "merged PR")} in the last 12 months`,
		importsAfterSetup: "Merged PRs will import after setup",
		recheck: "Check again",
		remove: "Remove",
		stopTracking: "Stop tracking",
		cancel: "Cancel",
		confirmGroup: (repo) => `Confirm stop tracking ${repo}`,
		confirmHeading: (repo) => `Stop tracking ${repo}?`,
		confirmBody: "Collection stops and it leaves the overview. Imported history stays on this machine for 12 months, so tracking it again restores it.",
		previouslyTracked: "Previously tracked",
		historyKept: "History is kept on this machine within the 12-month window.",
		retained: (merged, stopped) => `${count(merged, "merged PR")} retained · stopped ${stopped}`,
		trackAgain: "Track again",
		error: {
			empty: "Enter a repository as owner/name or a GitHub URL.",
			malformed: "That doesn’t look like a GitHub repository. Use owner/name, for example kelvin/atlas-api.",
			alreadyTracked: (repo) => `${repo} is already tracked.`,
			connectGithubFirst: "Connect GitHub first (step 2) so the dashboard can check access to this repository.",
			noAccess: (repo) => `GitHub didn’t grant access to ${repo}. Check the name, or that your GitHub connection can read this repository, then try again.`
		},
		toast: {
			tracking: (repo, importing) => `Tracking ${repo}${importing ? " · importing merged PRs" : ""}`,
			trackingAgain: (repo) => `Tracking ${repo} again · retained history restored without duplicates.`,
			stopped: (repo) => `Stopped tracking ${repo}. History kept on this machine.`,
			stillNoAccess: (repo) => `Still no access to ${repo}. Its retained history stays readable.`
		}
	},
	data: {
		title: "Data kept on this machine",
		body: "Usage metrics and link metadata are kept for 12 months on this machine so history survives log cleanup. Work Review sends selected session excerpts and PR metadata to OpenAI when you confirm generation or opt in to automatic refresh. HQ keeps the resulting notes and reviews locally."
	}
};
// src/client/components/Buddy.tsx
var import_jsx_runtime = require_jsx_runtime();
/** Where each critter's eyes sit in the 20 × 20 view box. */
var EYES = {
	claude: {
		y: 10.6,
		left: 6.9,
		right: 13.1
	},
	codex: {
		y: 10.9,
		left: 6.7,
		right: 13.3
	},
	antigravity: {
		y: 12.8,
		left: 7.3,
		right: 12.7
	},
	unknown: {
		y: 11.4,
		left: 7.3,
		right: 12.7
	}
};
/** The stroke colour for each critter's closed or crossed eyes. */
var MARK = {
	claude: "stroke-critter-ink",
	codex: "stroke-critter-ink",
	antigravity: "stroke-on-action",
	unknown: "stroke-series-neutral"
};
function Body({ kind }) {
	if (kind === "claude") return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-series-claude stroke-series-claude",
			d: "M3.5 8.8 L4.6 1.9 L8.3 4.7Z M16.5 8.8 L15.4 1.9 L11.7 4.7Z",
			strokeWidth: 1,
			strokeLinejoin: "round"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			className: "fill-series-claude",
			cx: "10",
			cy: "11.2",
			r: "7.4"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
			className: "fill-white",
			cx: "10",
			cy: "14.3",
			rx: "4",
			ry: "2.8"
		})
	] });
	if (kind === "codex") return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "stroke-series-codex",
			d: "M10 6.2V3.8",
			fill: "none",
			strokeWidth: 2.6,
			strokeLinecap: "round"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "stroke-sunshine",
			d: "M10 3.6V2",
			fill: "none",
			strokeWidth: 2.6,
			strokeLinecap: "round"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			className: "fill-series-codex",
			x: "2.6",
			y: "5",
			width: "14.8",
			height: "13.2",
			rx: "3.4"
		})
	] });
	if (kind === "antigravity") return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-action",
			d: "M5.4 10.7C3.4 7.4 3 2.1 4.9 1.4C6.8 .7 8.5 4.2 8.8 8.4C9.6 8.2 10.4 8.2 11.2 8.4C11.5 4.2 13.2 .7 15.1 1.4C17 2.1 16.6 7.4 14.6 10.7C16.4 12.1 17 13.5 16.9 15C16.8 17.6 13.8 19 10 19C6.2 19 3.2 17.6 3.1 15C3 13.5 3.6 12.1 5.4 10.7Z"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-none stroke-selection-surface",
			d: "M6.7 8.2C5.9 6.8 5.4 5 5.6 3.8M13.3 8.2C14.1 6.8 14.6 5 14.4 3.8",
			strokeWidth: 1.5,
			strokeLinecap: "round"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
			className: "fill-selection-surface",
			cx: "10",
			cy: "16.2",
			rx: "2.6",
			ry: "1.65"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			className: "fill-ink",
			cx: "10",
			cy: "15.7",
			r: ".65"
		})
	] });
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		className: "fill-sunken stroke-series-neutral",
		d: "M3.4 12.2 C3.4 6.6 6.4 3.6 10 3.6 C13.6 3.6 16.6 6.6 16.6 12.2 C16.6 15.6 15.9 17.6 14.6 17.6 H5.4 C4.1 17.6 3.4 15.6 3.4 12.2Z",
		strokeWidth: 1.4,
		strokeDasharray: "2.4 1.8"
	});
}
function Eyes({ kind, mood }) {
	const { y, left, right } = EYES[kind];
	const stroke = {
		className: MARK[kind],
		fill: "none",
		strokeWidth: 1.4,
		strokeLinecap: "round"
	};
	const at = (v) => Math.round(v * 100) / 100;
	if (mood === "sleep") {
		const lid = (x) => `M${at(x - 1.9)} ${y}Q${x} ${at(y + 1.9)} ${at(x + 1.9)} ${y}`;
		return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			...stroke,
			d: `${lid(left)}${lid(right)}`
		});
	}
	if (mood === "dizzy") {
		const cross = (x) => `M${at(x - 1.5)} ${at(y - 1.5)}l3 3M${at(x + 1.5)} ${at(y - 1.5)}l-3 3`;
		return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			...stroke,
			d: `${cross(left)}${cross(right)}`
		});
	}
	if (kind === "codex") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children: [left, right].map((x) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
		className: "fill-white stroke-critter-ink",
		cx: x,
		cy: y,
		r: "2.5",
		strokeWidth: .7
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
		className: "fill-critter-ink",
		cx: x,
		cy: y + .4,
		r: "1.1"
	})] }, x)) });
	const className = kind === "unknown" ? "fill-series-neutral" : kind === "antigravity" ? "fill-on-action" : "fill-critter-ink";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			className,
			cx: left,
			cy: y,
			r: "1.3"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			className,
			cx: right,
			cy: y,
			r: "1.3"
		}),
		kind === "claude" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			className: "fill-critter-ink",
			cx: "10",
			cy: "12.9",
			r: "1"
		})
	] });
}
/** The buddy's shapes in a 20x20 box, for `Buddy` and for the larger crew illustration to place and scale. */
function BuddyShapes({ kind, mood = "awake" }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Body, { kind }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Eyes, {
		kind,
		mood
	})] });
}
function Buddy({ kind, mood = "awake", size = 14, className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
		className: cx("inline-block shrink-0 overflow-visible align-[-3px]", className),
		width: size,
		height: size,
		viewBox: "0 0 20 20",
		"aria-hidden": "true",
		focusable: "false",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BuddyShapes, {
			kind,
			mood
		})
	});
}
export { ApiRequestError as A, deliveryScopeLabel as C, createQueryClient as D, usageScopeLabel as E, queryString as F, apiSend as M, openPaseoSession as N, invalidateServerState as O, postOrcaBrowser as P, activityProvidersInScope as S, tokenProvidersIn as T, SOURCE_NAMES as _, COVERAGE_PHRASES as a, recordsOf as b, LINK_LABELS as c, PERIOD_NOT_HAPPENED as d, RANGE_NOTICES as f, SOURCES_COPY as g, SESSION_COPY as h, COVERAGE_COPY as i, apiGet as j, queryKeys as k, LINK_STATUS_TEXT as l, RELATIONSHIP_LABELS as m, BuddyShapes as n, EMPTY_REPOS as o, REFRESH_COPY as p, BANNER_COPY as r, LEDGER_COPY as s, Buddy as t, PERIOD_LABEL as u, STATUS_TEXT as v, providersInScope as w, PROVIDER_NAMES as x, linkHealthNotice as y };
