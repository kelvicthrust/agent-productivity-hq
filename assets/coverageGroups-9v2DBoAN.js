import { d as formatDayLong, f as formatRange, g as isOrcaPanel, o as formatWhen } from "./format-B0ID5lfq.js";
import { i as COVERAGE_COPY } from "./Buddy-K_Y5Dlae.js";
import { St as sourceTag, xt as sourceRefreshFailed } from "./index-kThv_S0e.js";
// src/client/lib/usageCoverage.ts
var at = (instant) => Date.parse(instant);
/** The earliest of these instants, as it was given; null when there are none. */
function earliest(instants) {
	return instants.length === 0 ? null : instants.reduce((first, next) => at(next) < at(first) ? next : first);
}
/** The latest of these instants, as it was given; null when there are none. */
function latest(instants) {
	return instants.length === 0 ? null : instants.reduce((last, next) => at(next) > at(last) ? next : last);
}
var successOf = (source) => source.lastSuccessAt ? [source.lastSuccessAt] : [];
/** Use a timestamp from a recorded success, never an attempt timestamp. */
function lastSourceSuccess(sources) {
	return earliest(sources.filter(sourceRefreshFailed).flatMap(successOf)) ?? latest(sources.flatMap(successOf));
}
function latestSourceAttempt(sources) {
	return latest(sources.flatMap((source) => source.lastAttemptAt && source.lastAttemptResult ? [source.lastAttemptAt] : []));
}
/**
* `sources` are the local sources a refresh has checked (a source nobody has checked is not in the list, so it is not drawn
* and never reads as OK). `repos` are the tracked repos, inaccessible ones included.
*
* The refresh line follows the design: while any source's latest attempt failed it says when the failing source(s) last
* worked ("Last successful refresh Nov 3, 6:12 PM"); otherwise it says when anything last succeeded ("Refreshed today,
* 9:42 AM"). A failing source that never succeeded falls back to the newest success of the others.
*/
function usageCoverage(sources, repos) {
	return {
		sources: [...sources],
		github: {
			tracked: repos.length,
			inaccessible: repos.filter((repo) => repo.accessState === "inaccessible").length
		},
		lastRefreshAt: lastSourceSuccess(sources),
		refreshFailed: sources.some(sourceRefreshFailed)
	};
}
// src/client/components/coverageGroups.ts
var SOURCE_ORDER = [
	"codex",
	"claude",
	"antigravity",
	"paseo"
];
var ACCOUNT_ORDER = ["chatgpt", "claude"];
function sourceItem(source) {
	const { name } = source;
	const tag = sourceTag(source.status, source.unreadable, sourceRefreshFailed(source));
	return {
		state: source.status === "notrunning" && source.hasRetainedData ? "stale" : tag.kind,
		name,
		text: source.status === "ok" && source.oldestDate ? COVERAGE_COPY.since(formatDayLong(source.oldestDate)) : tag.text.toLowerCase()
	};
}
function deliveryItem(github, source) {
	const tracked = github?.tracked ?? 0;
	const inaccessible = github?.inaccessible ?? 0;
	const failed = source !== void 0 && sourceRefreshFailed(source);
	const trackedText = COVERAGE_COPY.reposTracked(tracked, inaccessible);
	return {
		state: failed ? "failed" : tracked > 0 ? inaccessible > 0 ? "partial" : "ok" : "notfound",
		name: COVERAGE_COPY.github,
		text: failed ? `${trackedText} · ${COVERAGE_COPY.refreshFailed}` : trackedText
	};
}
function accountItem(account, report) {
	const name = account.id === "claude" ? "Claude plan limits" : account.name;
	const text = COVERAGE_COPY;
	if (account.status === "reconnect") return {
		state: "stale",
		name,
		text: text.reconnectNeeded
	};
	if (account.id === "claude") {
		const check = account.planLimits;
		report = check?.report ?? report;
		if (check && check.state !== "unchecked" && check.state !== "ok") return {
			name,
			state: "warn",
			text: account.statusText || "Last check unsuccessful"
		};
		if (!report && (check?.state === "unchecked" || account.status === "notconnected")) return {
			name,
			state: "none",
			text: "Not checked yet"
		};
		if (!report && check?.state === "ok") return {
			name,
			state: "none",
			text: "No current windows"
		};
	}
	if (account.id !== "claude" && (account.status === "notconnected" || account.status === "needsapp")) return {
		state: "notfound",
		name,
		text: text.notConnected
	};
	if ((account.status === "failed" || account.status === "unavailable" || account.status === "connecting") && (!report || account.id !== "claude")) return {
		name,
		state: account.status === "failed" ? "failed" : "info",
		text: account.statusText ?? account.status
	};
	if (!report) return account.status === "connected" || account.status === "existing" ? {
		state: "ok",
		name,
		text: text.noReportYet
	} : {
		state: "notfound",
		name,
		text: text.notConnected
	};
	const state = report.stale ? "stale" : "ok";
	const suffix = report.stale ? " · last known" : "";
	if (report.unit === "percent") return {
		state,
		name,
		text: text.percentOnly + suffix
	};
	const span = report.bucketSpan;
	const window = span?.start && span.end ? formatRange(span.start, span.end) : null;
	return {
		state,
		name,
		text: text.tokensOnly(window) + suffix
	};
}
/**
* The strip's groups and refresh line from `OverviewResponse.coverage` and the overview's account reports. Sources keep
* the design's order (Codex, Claude Code, Paseo) whatever order the API returns; a source the API did not return is
* not drawn. `options.today` and `options.timeZone` are the report date and zone from bootstrap.
*/
function describeCoverage(coverage, reports = [], options = {}) {
	const sources = SOURCE_ORDER.flatMap((id) => coverage.sources?.filter((s) => s.id === id) ?? []);
	const accounts = ACCOUNT_ORDER.flatMap((id) => {
		if (id === "claude" && isOrcaPanel()) return [];
		return coverage.accounts?.filter((a) => a.id === id) ?? [];
	});
	const groups = [
		{
			id: "machine",
			label: COVERAGE_COPY.groups.machine,
			items: sources.map(sourceItem)
		},
		{
			id: "delivery",
			label: COVERAGE_COPY.groups.delivery,
			items: [deliveryItem(coverage.github, coverage.sources?.find((s) => s.id === "github"))]
		},
		{
			id: "accounts",
			label: COVERAGE_COPY.groups.accounts,
			items: accounts.map((a) => accountItem(a, reports.find((r) => r.account === a.id)))
		}
	];
	const lastSuccess = lastSourceSuccess(coverage.sources ?? []);
	const lastAttempt = latestSourceAttempt(coverage.sources ?? []);
	return {
		groups: groups.filter((group) => group.items.length > 0),
		refreshed: lastSuccess ? `${COVERAGE_COPY.lastSuccessfulRefresh} ${formatWhen(lastSuccess, options)}` : null,
		attempted: lastAttempt && lastAttempt !== lastSuccess ? `Latest attempt ${formatWhen(lastAttempt, options)}` : null
	};
}
export { usageCoverage as i, lastSourceSuccess as n, latestSourceAttempt as r, describeCoverage as t };
