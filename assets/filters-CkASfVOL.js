import { r as __toESM } from "../host/runtime/app/dist/client/assets/rolldown-runtime-SbdDWaPq.js";
import { C as boolean, H as useLocation, O as object, S as array, U as useNavigate, b as _enum, it as require_react, j as string, rt as require_jsx_runtime } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
import { F as DateString, L as Instant, M as ActivityProvider, N as AntigravityActivity, P as AntigravityLedger, R as Int, U as UsageCoverage, V as Scope, h as cx } from "./format-B0ID5lfq.js";
import { t as useBootstrap } from "./bootstrap-ChjdqAx8.js";
import { C as deliveryScopeLabel, E as usageScopeLabel } from "./Buddy-K_Y5Dlae.js";
// src/client/components/ScopeLine.tsx
var import_jsx_runtime = require_jsx_runtime();
/**
* The line under a figure or card heading that says what the figure covers (ported from app.js scopeDelivery,
* scopeUsage and the `.scope` rules). Give it the applied scope and which figures it describes:
*
*   <ScopeLine delivery={scope} />             "All repos · Authored by you"
*   <ScopeLine usage={scope} />                "This machine · All repos · All providers"
*   <ScopeLine delivery={scope} usage={scope} />   "PRs: … · Tokens: …"
*
* `children` adds more words after the scope, and `tag` adds a chip ("Not filtered by repo").
*/
function ScopeLine({ delivery, usage, tag, children, className }) {
	const deliveryText = delivery ? deliveryScopeLabel(delivery) : null;
	const usageText = usage ? usageScopeLabel(usage) : null;
	const text = deliveryText && usageText ? `PRs: ${deliveryText} · Tokens: ${usageText}` : deliveryText ?? usageText;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
		className: cx("mt-0.5 text-caption text-ink-muted", className),
		children: [
			text,
			text && children ? " · " : null,
			children,
			tag && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "ml-1 inline-block rounded-full bg-sunken px-2",
				children: tag
			})
		]
	});
}
// src/shared/contracts/usage.ts
var Session = object({
	id: Int,
	provider: ActivityProvider,
	kind: _enum([
		"root",
		"child",
		"unknown"
	]),
	relationshipLabel: _enum([
		"Root session",
		"Native subagent",
		"Paseo child agent",
		"Unknown relationship"
	]).optional(),
	/** The recorded name, else the relationship label. Never invented. */
	nameLead: string(),
	named: boolean(),
	nameSource: _enum(["provider_title", "paseo"]).nullable().optional(),
	paseo: object({
		agentId: string().optional(),
		workspace: string().nullable().optional()
	}).nullable().optional(),
	/** The shortened id shown as "Session ID:". */
	providerSessionRef: string(),
	repo: string().nullable().optional(),
	repoGroup: _enum([
		"tracked",
		"untracked",
		"unknown"
	]).optional(),
	model: string().optional(),
	/** provider_total within the requested scope, null when tokens are unmeasured. */
	tokens: Int.nullable(),
	/** The one session time the UI shows, labelled "Started". Set once from the source; retention never moves it later. */
	startedAt: Instant,
	startedBasis: _enum(["source_start", "first_event"]),
	firstEventAt: Instant,
	lastEventAt: Instant,
	parentId: Int.nullable().optional(),
	childCount: Int.optional(),
	linkStatus: _enum([
		"linked",
		"unlinked",
		"repo_not_tracked",
		"repo_unknown",
		"prs_not_collected"
	]),
	linkedPrs: array(object({
		prId: string(),
		repo: string(),
		number: Int,
		/** When the PR merged: the Usage tree's `#number` link opens Delivery on that day, so the PR is on the page it lands on. */
		mergedAt: Instant,
		class: _enum([
			"evidence",
			"owner",
			"suggested"
		])
	}))
});
var UsageCategoriesResponse = object({
	scope: Scope.optional(),
	codex: object({
		coverage: UsageCoverage.optional(),
		coveredFrom: DateString.nullable().optional(),
		sessions: Int.optional(),
		input: Int.optional(),
		/** A subset of input. */
		cachedInput: Int.optional(),
		output: Int.optional(),
		/** A subset of output. */
		reasoning: Int.optional(),
		/** input + output. */
		total: Int.optional()
	}).optional(),
	claude: object({
		coverage: UsageCoverage.optional(),
		coveredFrom: DateString.nullable().optional(),
		sessions: Int.optional(),
		inputUncached: Int.optional(),
		cacheWrite: Int.optional(),
		cacheRead: Int.optional(),
		output: Int.optional(),
		/** The sum of the four. */
		total: Int.optional()
	}).optional(),
	paseoNote: string().nullable().optional(),
	antigravity: AntigravityLedger.optional()
});
var UsageGroupsResponse = object({
	scope: Scope.optional(),
	groups: array(object({
		/** A repo id, '__untracked' or '__unknown'. */
		key: string().optional(),
		label: string().optional(),
		note: string().nullable().optional(),
		roots: Int.optional(),
		sessions: Int.optional(),
		tokens: object({
			codex: Int.optional(),
			claude: Int.optional(),
			antigravity: Int.optional()
		}).optional()
	})).optional()
});
var UsageRootsResponse = object({
	roots: array(Session.extend({ children: array(Session).optional() })).optional(),
	orphans: array(Session).optional(),
	unknownRelationship: array(Session).optional(),
	nextCursor: string().nullable().optional(),
	remaining: Int.optional()
});
var ProviderKpi = object({
	coverage: UsageCoverage,
	/** null when coverage is unavailable or none. */
	value: Int.nullable().optional(),
	note: _enum([
		"From <date> only",
		"Cached; recent days missing",
		"From the last verified read"
	]).nullable().optional(),
	/** The date the note "From <date> only" names; null otherwise. */
	coveredFrom: DateString.nullable().optional()
});
var ModelShare = object({
	coverage: UsageCoverage.optional(),
	rows: array(object({
		model: string().optional(),
		tokens: Int.optional(),
		sessions: Int.optional(),
		sharePercent: Int.optional()
	})).optional()
});
var ModelsResponse = object({
	codex: ModelShare.optional(),
	claude: ModelShare.optional(),
	/** Recorded input + output per model label. `rows` is left out where the counters are not verified for the scope. */
	antigravity: AntigravityActivity.extend({ rows: ModelShare.shape.rows }).optional()
});
// src/shared/domain/dashboard-filters.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
/** The query keys this codec owns. Anything else in the URL (Delivery's `q`, Trends' `sel`) is left alone. */
var FILTER_KEYS = [
	"start",
	"end",
	"gran",
	"repos",
	"provider",
	"author"
];
/** Params that point into the current range, so they are dropped when the range or grouping changes. */
var RANGE_BOUND_KEYS = ["sel"];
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
var DATE_SHAPE = /^(\d{4})-(\d{2})-(\d{2})$/;
var DAY_MS = 864e5;
function parts(date) {
	const match = DATE_SHAPE.exec(date);
	if (!match) throw new RangeError(`Not a YYYY-MM-DD date: ${date}`);
	return [
		Number(match[1]),
		Number(match[2]),
		Number(match[3])
	];
}
var utc = (date) => {
	const [y, m, d] = parts(date);
	return Date.UTC(y, m - 1, d);
};
var fromUtc = (ms) => new Date(ms).toISOString().slice(0, 10);
/** True for a real calendar date written `YYYY-MM-DD` (2026-02-30 is not one). */
function isIsoDate(value) {
	const match = DATE_SHAPE.exec(value);
	if (!match) return false;
	const [y, m, d] = [
		Number(match[1]),
		Number(match[2]),
		Number(match[3])
	];
	const probe = new Date(Date.UTC(y, m - 1, d));
	return probe.getUTCFullYear() === y && probe.getUTCMonth() === m - 1 && probe.getUTCDate() === d;
}
var addDays = (date, days) => fromUtc(utc(date) + days * DAY_MS);
/** Whole calendar days from `a` to `b` (negative when `b` is earlier). */
var diffDays = (a, b) => Math.round((utc(b) - utc(a)) / DAY_MS);
/** 1 = Monday … 7 = Sunday. */
var isoWeekday = (date) => (new Date(utc(date)).getUTCDay() + 6) % 7 + 1;
var weekStart = (date) => addDays(date, 1 - isoWeekday(date));
var weekEnd = (date) => addDays(weekStart(date), 6);
var monthStart = (date) => `${date.slice(0, 8)}01`;
var monthEnd = (date) => {
	const [y, m] = parts(date);
	return fromUtc(Date.UTC(y, m, 0));
};
/** `day` for ≤ 45 days, `week` for ≤ 200, else `month` (local-api › Filters). */
function defaultGranularity(start, end) {
	const days = diffDays(start, end) + 1;
	return days <= 45 ? "day" : days <= 200 ? "week" : "month";
}
var clampDate = (date, low, high) => date < low ? low : date > high ? high : date;
/**
* The latest date a range may end on, which is what the API accepts (`checkRange` in shared/domain/periods.ts): an end past today
* is allowed up to the end of the current week or month, whichever is later (the This week and This month presets).
*/
var latestEnd = (ctx) => weekEnd(ctx.today) > monthEnd(ctx.today) ? weekEnd(ctx.today) : monthEnd(ctx.today);
/**
* `range` moved inside what the API accepts, and nothing else: each date goes to the lookback start or to `latestEnd` only when
* it is outside them. A week that runs to Sunday, or a day later this week, keeps its own dates.
*/
function clampRange(range, ctx) {
	const high = latestEnd(ctx);
	return {
		start: clampDate(range.start, ctx.lookbackStart, high),
		end: clampDate(range.end, ctx.lookbackStart, high)
	};
}
/** The date range of a period preset. This week and This month may end after today. */
function presetRange(preset, ctx) {
	const { today } = ctx;
	switch (preset) {
		case "today": return {
			start: today,
			end: today
		};
		case "this-week": return {
			start: weekStart(today),
			end: weekEnd(today)
		};
		case "last-week": {
			const start = weekStart(today);
			return {
				start: addDays(start, -7),
				end: addDays(start, -1)
			};
		}
		case "this-month": return {
			start: monthStart(today),
			end: monthEnd(today)
		};
		case "last-month": {
			const end = addDays(monthStart(today), -1);
			return {
				start: monthStart(end),
				end
			};
		}
		case "last-30": return {
			start: addDays(today, -29),
			end: today
		};
		case "last-90": return {
			start: addDays(today, -89),
			end: today
		};
		case "last-12m": return {
			start: ctx.lookbackStart,
			end: today
		};
	}
}
var PRESETS = [
	"today",
	"this-week",
	"last-week",
	"this-month",
	"last-month",
	"last-30",
	"last-90",
	"last-12m"
];
/** The preset whose range is exactly `start..end`, else `custom`. */
function periodOf(range, ctx) {
	return PRESETS.find((preset) => {
		const r = presetRange(preset, ctx);
		return r.start === range.start && r.end === range.end;
	}) ?? "custom";
}
function checkCustomRange(start, end, ctx) {
	if (!isIsoDate(start) || !isIsoDate(end)) return {
		ok: false,
		reason: "missing"
	};
	if (start > end) return {
		ok: false,
		reason: "order"
	};
	if (start < ctx.lookbackStart || end > ctx.today) return {
		ok: false,
		reason: "outside"
	};
	return { ok: true };
}
var normalizeRepos = (ids) => [...new Set(ids.map((id) => id.trim()).filter(Boolean))].sort();
/** The filters a URL means. Never throws and never returns a range the API would refuse. */
function decodeFilters(params, ctx) {
	const week = presetRange("this-week", ctx);
	const rawStart = params.get("start");
	const rawEnd = params.get("end");
	let start = rawStart !== null && isIsoDate(rawStart) ? rawStart : week.start;
	let end = rawEnd !== null && isIsoDate(rawEnd) ? rawEnd : week.end;
	if (start > end) [start, end] = [end, start];
	({start, end} = clampRange({
		start,
		end
	}, ctx));
	const gran = params.get("gran");
	const provider = params.get("provider");
	const author = params.get("author");
	return {
		start,
		end,
		gran: GRANULARITIES.find((g) => g === gran) ?? defaultGranularity(start, end),
		repos: normalizeRepos((params.get("repos") ?? "").split(",")),
		provider: PROVIDERS.find((p) => p === provider) ?? "all",
		author: AUTHORS.find((a) => a === author) ?? "mine"
	};
}
/** The non-default filters as URL params, in a fixed key order. Empty for the default view. */
function encodeFilters(filters, ctx) {
	const out = {};
	const week = presetRange("this-week", ctx);
	if (filters.start !== week.start || filters.end !== week.end) {
		out["start"] = filters.start;
		out["end"] = filters.end;
	}
	if (filters.gran !== defaultGranularity(filters.start, filters.end)) out["gran"] = filters.gran;
	if (filters.repos.length > 0) out["repos"] = filters.repos.join(",");
	if (filters.provider !== "all") out["provider"] = filters.provider;
	if (filters.author !== "mine") out["author"] = filters.author;
	return out;
}
var defaultFilters = (ctx) => decodeFilters(new URLSearchParams(), ctx);
function applyChange(current, change, ctx) {
	if ("reset" in change) return defaultFilters(ctx);
	if ("period" in change) return withRange(current, presetRange(change.period, ctx));
	if ("range" in change) return withRange(current, change.range);
	if ("gran" in change) return {
		...current,
		gran: change.gran
	};
	if ("repos" in change) return {
		...current,
		repos: normalizeRepos(change.repos)
	};
	if ("provider" in change) return {
		...current,
		provider: change.provider
	};
	return {
		...current,
		author: change.author
	};
}
var withRange = (current, range) => ({
	...current,
	...range,
	gran: defaultGranularity(range.start, range.end)
});
var escapeParam = (text) => encodeURIComponent(text).replace(/%2F/gi, "/").replace(/%2C/gi, ",");
/** `?…` for `filters` plus every non-filter param of `currentSearch`, or an empty string when there is nothing to say. */
function searchFor(currentSearch, filters, ctx, options = {}) {
	const owned = /* @__PURE__ */ new Set([...FILTER_KEYS, ...options.dropRangeBound ? RANGE_BOUND_KEYS : []]);
	const others = [...new URLSearchParams(currentSearch)].filter(([key]) => !owned.has(key));
	const pairs = [...Object.entries(encodeFilters(filters, ctx)), ...others];
	if (pairs.length === 0) return "";
	return `?${pairs.map(([key, value]) => `${escapeParam(key)}=${escapeParam(value)}`).join("&")}`;
}
/** The search string after `change`: the new filters, other params kept, a selected bucket dropped if the range moved. */
function searchAfter(currentSearch, change, ctx) {
	const before = decodeFilters(new URLSearchParams(currentSearch), ctx);
	const after = applyChange(before, change, ctx);
	return searchFor(currentSearch, after, ctx, { dropRangeBound: before.start !== after.start || before.end !== after.end || before.gran !== after.gran });
}
/**
* The search string the URL should have, or null when it already says exactly what it means: no defaults spelled out,
* no garbage, no out-of-range dates, no repeated keys.
*/
function canonicalSearch(currentSearch, ctx) {
	const params = new URLSearchParams(currentSearch);
	const wanted = encodeFilters(decodeFilters(params, ctx), ctx);
	return FILTER_KEYS.every((key) => params.getAll(key).length === (key in wanted ? 1 : 0) && params.get(key) === (wanted[key] ?? null)) ? null : searchFor(currentSearch, decodeFilters(params, ctx), ctx);
}
/** The shared analytics query parameters for `filters`: pass to `apiGet` as `query`. */
function filtersQuery(filters) {
	return {
		start: filters.start,
		end: filters.end,
		gran: filters.gran,
		...filters.repos.length > 0 ? { repos: filters.repos.join(",") } : {},
		provider: filters.provider,
		author: filters.author
	};
}
// src/client/lib/filters.ts
/** The current filters, parsed from the URL. The URL is the only owner: nothing is kept in React state. */
function useFilters() {
	const { data } = useBootstrap();
	const { search } = useLocation();
	const navigate = useNavigate();
	const today = data?.today;
	const lookbackStart = data?.lookbackStart;
	const ctx = (0, import_react.useMemo)(() => today !== void 0 && lookbackStart !== void 0 ? {
		today,
		lookbackStart
	} : null, [today, lookbackStart]);
	const filters = (0, import_react.useMemo)(() => ctx ? decodeFilters(new URLSearchParams(search), ctx) : null, [ctx, search]);
	return {
		filters,
		ctx,
		period: (0, import_react.useMemo)(() => ctx && filters ? periodOf(filters, ctx) : null, [ctx, filters]),
		apply: (0, import_react.useCallback)((change) => {
			if (!ctx) return;
			const next = searchAfter(search, change, ctx);
			if (next !== search) navigate({ search: next });
		}, [
			ctx,
			navigate,
			search
		])
	};
}
export { Session as _, canonicalSearch as a, UsageRootsResponse as b, defaultGranularity as c, periodOf as d, searchFor as f, ProviderKpi as g, ModelsResponse as h, applyChange as i, diffDays as l, weekStart as m, FILTER_KEYS as n, checkCustomRange as o, weekEnd as p, addDays as r, clampRange as s, useFilters as t, filtersQuery as u, UsageCategoriesResponse as v, ScopeLine as x, UsageGroupsResponse as y };
