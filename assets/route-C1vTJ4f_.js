import { r as __toESM } from "../host/runtime/app/dist/client/assets/rolldown-runtime-SbdDWaPq.js";
import { a as formatStarted, c as plural, d as formatDayLong, f as formatRange, h as cx, i as dotJoin, m as Icon, n as count, r as dayOf, s as int, t as compact } from "./format-RH-vi_g2.js";
import { E as usageScopeLabel, T as tokenProvidersIn, a as COVERAGE_PHRASES, d as PERIOD_NOT_HAPPENED, f as RANGE_NOTICES, h as SESSION_COPY, i as COVERAGE_COPY, j as apiGet, k as queryKeys, l as LINK_STATUS_TEXT, s as LEDGER_COPY, t as Buddy, u as PERIOD_LABEL, w as providersInScope, x as PROVIDER_NAMES } from "./Buddy-BqwKr58e.js";
import { $ as CrewArt, _t as PageHeader, b as useRepos, bt as useSources, dt as useMediaQuery, n as relationshipOf, ot as statusAppearance, t as SessionIdentity } from "./index-DK14nJL0.js";
import { t as useBootstrap } from "./bootstrap-B4unPHVR.js";
import { b as UsageRootsResponse, t as useFilters, u as filtersQuery, v as UsageCategoriesResponse, x as ScopeLine, y as UsageGroupsResponse } from "./filters-B7H_7hd0.js";
import { F as Link, Q as useQuery, Y as useInfiniteQuery, et as keepPreviousData, it as require_react, m as Button, rt as require_jsx_runtime } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
import { i as usageCoverage, t as describeCoverage } from "./coverageGroups-DpBrAjre.js";
import { t as LinkBadge } from "./LinkBadge-iVL0scoq.js";
// src/client/features/usage/copy.ts
var USAGE_COPY = {
	title: "Usage",
	loading: "Loading usage…",
	loadFailed: "Couldn’t load usage. Reload the page to try again.",
	retry: "Retry",
	ledgers: {
		/** After the provider total rule when the history starts partway through the period. */
		coversOnward: (date) => `Covers ${date} onward only.`,
		/** A stale source still has figures: they are what was imported before the refresh failed. */
		cached: "Cached; recent days missing.",
		/** Antigravity: a failed read of any retained conversation marks the source stale, so no particular days are known missing. */
		lastVerifiedRead: "Activity from the last verified read."
	},
	noRecords: {
		heading: "No session detail on this machine",
		body: "No supported Codex, Claude Code or Paseo records were found here. Account-reported totals appear on Overview, but they can’t be broken down by repo, session, agent or PR.",
		accounts: "View account-reported usage",
		sources: "Check sources"
	},
	tree: {
		title: "Sessions by repository",
		/** After the scope line. */
		scope: "Repo → root session → child agents, where relationships are recorded. Paseo adds agent and workspace identity to provider sessions; it isn’t counted as extra usage.",
		caption: "Sessions grouped by repository, root session and child agents. Each row leads with the recorded agent name, or its relationship when no name was recorded, with the technical ID below. Linked PRs name their evidence level: Evidence link, Owner-confirmed, Suggested or Unlinked.",
		/** The name of the phone list, which has no caption. */
		listLabel: "Sessions grouped by repository, root session and child agents",
		/** The table scrolls sideways by itself when its columns do not fit; the region is how a keyboard reaches it. */
		scrollerLabel: "Usage by repository, scrolls sideways",
		columns: {
			session: "Session",
			provider: "Provider",
			model: "Model",
			started: "Started",
			tokens: "Tokens",
			linkedPrs: "Linked PRs"
		},
		empty: "No sessions in scope.",
		loadingSessions: "Loading sessions…",
		sessionsFailed: "Couldn’t load these sessions.",
		parentOutside: "parent outside current filters",
		parentUnknown: "parent under Unknown relationship",
		parentListed: "parent listed in this group",
		unknownHeading: (count) => `Unknown relationship (${count})`,
		unknownNote: "Parent not recorded, so these aren’t counted as roots or children",
		showMore: (n) => `Show ${n} more ${plural(n, "root")}`,
		notShown: (n) => `${n} not shown`,
		expand: (label) => `Expand ${label}`,
		collapse: (label) => `Collapse ${label}`,
		showChildren: (n, label) => `Show ${n} child ${plural(n, "agent")} of ${label}`,
		hideChildren: (n, label) => `Hide ${n} child ${plural(n, "agent")} of ${label}`,
		showUnknown: "Show sessions with unknown relationship",
		hideUnknown: "Hide sessions with unknown relationship",
		tokens: "Tokens",
		linkedPrs: "Linked PRs"
	}
};
// src/client/features/usage/NoRecords.tsx
var import_jsx_runtime = require_jsx_runtime();
/** React Router's Link under the `href` name Astryx's Button passes to a custom link component. */
function RouterLink({ href, ...rest }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
		to: href,
		...rest
	});
}
/**
* The page when this machine has no Codex, Claude Code or Paseo records at all (ported from app.js `pageUsage`). There is
* no session detail to show, so there are no ledgers and no tree: the way forward is the account totals on Overview, or
* checking the sources. The primary action is on the right.
*/
function NoRecords() {
	const copy = USAGE_COPY.noRecords;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": "us-empty-title",
		className: "flex flex-col items-start gap-2 rounded-md border border-dashed border-border-strong bg-surface p-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CrewArt, { mood: "search" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				id: "us-empty-title",
				className: "font-display text-title-section text-ink",
				children: copy.heading
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "max-w-[60ch] text-copy text-ink-muted",
				children: copy.body
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: copy.accounts,
					href: "/",
					as: RouterLink,
					size: "sm",
					variant: "secondary",
					className: "max-[719px]:min-h-11"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: copy.sources,
					href: "/sources",
					as: RouterLink,
					size: "sm",
					variant: "primary",
					className: "max-[719px]:min-h-11"
				})]
			})
		]
	});
}
// src/client/features/usage/Notice.tsx
function Notice({ tone, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: cx("flex items-start gap-2 rounded-sm px-3 py-2 text-caption text-ink", tone === "warn" ? "bg-warning-surface" : "bg-sunken"),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
			name: tone === "warn" ? "alert" : "info",
			className: cx("mt-px", tone === "warn" ? "text-warning" : "text-ink-muted")
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "min-w-0",
			children
		})]
	});
}
// src/client/features/usage/queries.ts
/** The query parameters of the Usage endpoints for `filters`, in the codec's own formatting. */
function usageQuery(filters) {
	const { start, end, repos, provider } = filtersQuery(filters);
	return {
		start,
		end,
		repos,
		provider
	};
}
function useUsageCategories(filters) {
	const query = filters ? usageQuery(filters) : null;
	return useQuery({
		queryKey: queryKeys.analytics("usage-categories", query),
		queryFn: ({ signal }) => apiGet("/api/usage/categories", UsageCategoriesResponse, {
			signal,
			query: query ?? {}
		}),
		enabled: query !== null,
		placeholderData: keepPreviousData
	});
}
function useUsageGroups(filters) {
	const query = filters ? usageQuery(filters) : null;
	return useQuery({
		queryKey: queryKeys.analytics("usage-groups", query),
		queryFn: ({ signal }) => apiGet("/api/usage/groups", UsageGroupsResponse, {
			signal,
			query: query ?? {}
		}),
		enabled: query !== null,
		placeholderData: keepPreviousData
	});
}
var NONE = [];
/** `enabled` is whether the group is open: a collapsed group costs no request. */
function useGroupSessions(groupKey, filters, enabled) {
	const query = usageQuery(filters);
	const result = useInfiniteQuery({
		queryKey: queryKeys.analytics("usage-roots", {
			groupKey,
			...query
		}),
		queryFn: ({ pageParam, signal }) => apiGet(`/api/usage/groups/${encodeURIComponent(groupKey)}/roots`, UsageRootsResponse, {
			signal,
			query: {
				...query,
				cursor: pageParam
			}
		}),
		initialPageParam: void 0,
		getNextPageParam: (last) => last.nextCursor ?? void 0,
		enabled,
		placeholderData: keepPreviousData
	});
	const pages = result.data?.pages ?? NONE;
	const last = pages.at(-1);
	const { fetchNextPage, refetch } = result;
	return {
		status: !enabled ? "idle" : result.isError && !result.data ? "error" : result.data ? "ready" : "loading",
		roots: pages.flatMap((page) => page.roots ?? NONE),
		orphans: pages.flatMap((page) => page.orphans ?? NONE),
		unknown: pages.flatMap((page) => page.unknownRelationship ?? NONE),
		remaining: last?.remaining ?? 0,
		isFetchingMore: result.isFetchingNextPage,
		loadMore: async () => {
			return (await fetchNextPage()).hasNextPage;
		},
		retry: () => void refetch()
	};
}
// src/client/components/CoverageStrip.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
function Group({ group }) {
	const labelId = (0, import_react.useId)();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "group",
		"aria-labelledby": labelId,
		className: "grid grid-cols-[7.25rem_minmax(0,1fr)] items-start gap-x-3 gap-y-1 @max-[340px]:grid-cols-[minmax(0,1fr)] @[900px]:flex @[900px]:flex-wrap @[900px]:items-center @[900px]:gap-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			id: labelId,
			className: "pt-px text-caption font-semibold text-ink @[900px]:pt-0 @[900px]:font-normal @[900px]:text-ink-muted",
			children: group.label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "flex min-w-0 flex-col gap-1 @[900px]:contents",
			children: group.items.map((item) => {
				const { icon, toneClass } = statusAppearance(item.state);
				return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "inline-flex min-w-0 items-start gap-1.5 text-caption @[900px]:items-center",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: `mt-px flex-none @[900px]:mt-0 ${toneClass}`,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: icon })
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "min-w-0",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
								className: "font-semibold text-ink",
								children: item.name
							}),
							" ",
							item.text
						]
					})]
				}, item.name);
			})
		})]
	});
}
function CoverageStrip({ groups, refreshed, attempted, manageTo = "/sources" }) {
	const [open, setOpen] = (0, import_react.useState)(false);
	const bodyId = (0, import_react.useId)();
	const needsAttention = groups.some((group) => group.items.some(({ state }) => [
		"partial",
		"denied",
		"failed",
		"stale"
	].includes(state)));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "@container",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
			"aria-label": COVERAGE_COPY.regionLabel,
			className: "grid gap-0 rounded-md border border-border bg-surface min-[720px]:gap-2.5 min-[720px]:px-3.5 min-[720px]:py-3 @[900px]:flex @[900px]:flex-wrap @[900px]:items-center @[900px]:gap-x-4 @[900px]:gap-y-2 @[900px]:rounded-full @[900px]:px-4 @[900px]:py-2",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
				type: "button",
				"aria-expanded": open,
				"aria-controls": bodyId,
				onClick: () => setOpen((wasOpen) => !wasOpen),
				className: "flex min-h-11 min-w-0 cursor-pointer flex-wrap items-center justify-between gap-x-2 gap-y-1 rounded-md px-3.5 py-2 text-left text-label text-ink min-[720px]:hidden",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "font-semibold",
					children: COVERAGE_COPY.regionLabel
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "ml-auto flex items-center gap-1.5",
					children: [needsAttention && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "inline-flex items-center gap-1 text-caption text-warning",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "alert" }), "Needs attention"]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: open ? "chevronDown" : "chevronRight" })]
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				id: bodyId,
				className: cx(open ? "grid gap-2.5 border-t border-border px-3.5 pt-3" : "hidden", "min-[720px]:contents"),
				children: [groups.map((group, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_react.Fragment, { children: [index > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					"aria-hidden": "true",
					className: "hidden h-4 w-px bg-border @[900px]:block"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Group, { group })] }, group.id)), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-border py-2.5 text-caption text-ink-muted min-[720px]:pb-0 @[900px]:ml-auto @[900px]:justify-start @[900px]:border-t-0 @[900px]:pt-0",
					children: [(refreshed || attempted) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "flex flex-wrap gap-x-3 gap-y-1",
						children: [refreshed && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: refreshed }), attempted && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: attempted })]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: manageTo,
						className: "inline-flex min-h-11 items-center min-[720px]:min-h-0",
						children: COVERAGE_COPY.manageSources
					})]
				})]
			})]
		})
	});
}
// src/client/features/usage/UsageCoverage.tsx
function UsageCoverage() {
	const sources = useSources();
	const repos = useRepos();
	const bootstrap = useBootstrap().data;
	if (!sources.data || !repos.data || !bootstrap) return null;
	const summary = describeCoverage(usageCoverage(sources.data.sources ?? [], repos.data), [], {
		today: bootstrap.today,
		timeZone: bootstrap.timezone
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CoverageStrip, { ...summary });
}
// src/client/components/TokenLedger.tsx
function rowsFor(props) {
	if (props.provider === "codex") {
		const { input, cachedInput, output, reasoning } = props.tokens;
		const c = LEDGER_COPY.codex;
		return [
			{
				label: c.input,
				value: input
			},
			{
				label: c.cachedInput,
				value: cachedInput,
				note: c.cachedInputNote,
				subset: true
			},
			{
				label: c.output,
				value: output
			},
			{
				label: c.reasoning,
				value: reasoning,
				note: c.reasoningNote,
				subset: true
			}
		];
	}
	if (props.provider === "antigravity") {
		const { input, output, cacheRead } = props.tokens;
		const c = LEDGER_COPY.antigravity;
		return [
			{
				label: c.input,
				value: input
			},
			{
				label: c.output,
				value: output
			},
			{
				label: c.cacheRead,
				value: cacheRead,
				note: c.cacheReadNote,
				...cacheRead == null && { unavailable: c.unavailable }
			}
		];
	}
	const { inputUncached, cacheWrite, cacheRead, output } = props.tokens;
	const c = LEDGER_COPY.claude;
	return [
		{
			label: c.inputUncached,
			value: inputUncached
		},
		{
			label: c.cacheWrite,
			value: cacheWrite
		},
		{
			label: c.cacheRead,
			value: cacheRead
		},
		{
			label: c.output,
			value: output
		}
	];
}
var LABEL = "w-full py-1.5 align-top";
var VALUE = "whitespace-nowrap py-1.5 pl-3 text-right align-top tabular-nums";
var ELBOW = "relative pl-7 text-ink-muted before:absolute before:left-2.5 before:top-0 before:h-[15px] before:w-2.5 before:rounded-bl-[5px] before:border-b-[1.5px] before:border-l-[1.5px] before:border-border-strong before:content-['']";
function TokenLedger(props) {
	const rows = rowsFor(props);
	const rule = LEDGER_COPY[props.provider].rule;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
		className: "w-full border-separate border-spacing-0 text-data",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("caption", {
			className: "sr-only",
			children: LEDGER_COPY.caption(props.provider)
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tbody", { children: [rows.map((row, index) => {
			const border = index < rows.length - 1 && !rows[index + 1]?.subset ? "border-b border-border" : "";
			return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
				className: row.subset ? "text-ink-muted" : void 0,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("td", {
					className: cx(LABEL, border, row.subset && ELBOW),
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "block",
						children: row.label
					}), row.note && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "block text-caption text-ink-muted",
						children: row.note
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
					className: cx(VALUE, border),
					children: row.unavailable ?? int(row.value ?? 0)
				})]
			}, row.label);
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
			className: "font-bold",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
				className: cx(LABEL, "border-t border-border-strong"),
				children: LEDGER_COPY.total
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
				className: cx(VALUE, "border-t border-border-strong"),
				children: int(props.tokens.total ?? 0)
			})]
		})] })]
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
		className: "text-caption text-ink-muted",
		children: [rule, props.note ? ` ${props.note}` : ""]
	})] });
}
// src/client/features/usage/UsageLedgers.tsx
/** Coverage with figures behind it. `stale` is a source whose latest refresh failed: what was imported is still real. */
var hasFigures = (coverage) => coverage === "ok" || coverage === "partial" || coverage === "stale";
function LedgerCard({ provider, head, loading, filters, children }) {
	const titleId = `us-ledger-${provider}`;
	const coverage = head?.coverage;
	const note = coverage === "partial" && head?.coveredFrom ? USAGE_COPY.ledgers.coversOnward(formatDayLong(head.coveredFrom)) : coverage === "stale" ? provider === "antigravity" ? USAGE_COPY.ledgers.lastVerifiedRead : USAGE_COPY.ledgers.cached : void 0;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": titleId,
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-wrap items-start justify-between gap-3",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-w-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
					id: titleId,
					className: "flex items-center gap-1.5 font-display text-title-section text-ink",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
						kind: provider,
						size: 15
					}), PROVIDER_NAMES[provider]]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScopeLine, { usage: filters })]
			}), hasFigures(coverage) && head?.sessions !== void 0 && (provider !== "antigravity" || head.sessions > 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-caption text-ink-muted",
				children: count(head.sessions, "session")
			})]
		}), loading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "status",
			className: "text-copy text-ink-muted",
			children: USAGE_COPY.loading
		}) : hasFigures(coverage) ? children(note) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-copy text-ink-muted",
			children: coverage === "future" ? PERIOD_NOT_HAPPENED : coverage === "unavailable" ? COVERAGE_PHRASES.historyUnavailableForPeriod : COVERAGE_PHRASES.noLocalRecordsOnMachine
		})]
	});
}
function UsageLedgers({ categories, failed, filters }) {
	if (failed && !categories) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		role: "alert",
		className: "text-copy text-danger",
		children: USAGE_COPY.loadFailed
	});
	const providers = providersInScope(filters.provider);
	const loading = categories === void 0;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: cx("grid grid-cols-1 gap-4", filters.provider !== "antigravity" && "min-[1024px]:grid-cols-2"),
		children: [
			providers.includes("codex") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LedgerCard, {
				provider: "codex",
				head: categories?.codex,
				loading,
				filters,
				children: (note) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TokenLedger, {
					provider: "codex",
					tokens: categories?.codex ?? {},
					note
				})
			}),
			providers.includes("claude") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LedgerCard, {
				provider: "claude",
				head: categories?.claude,
				loading,
				filters,
				children: (note) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TokenLedger, {
					provider: "claude",
					tokens: categories?.claude ?? {},
					note
				})
			}),
			(categories?.antigravity || filters.provider === "antigravity") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LedgerCard, {
				provider: "antigravity",
				head: categories?.antigravity,
				loading,
				filters,
				children: (note) => categories?.antigravity?.total === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "text-copy text-ink-muted",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Token totals unavailable" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-caption",
						children: categories?.antigravity?.coverage === "stale" ? USAGE_COPY.ledgers.lastVerifiedRead : "Activity from retained Antigravity CLI records."
					})]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TokenLedger, {
					provider: "antigravity",
					tokens: categories.antigravity,
					note
				})
			})
		]
	});
}
// src/client/features/usage/expandedSet.ts
var groupId = (key) => `group:${key}`;
var sessionId = (id) => `session:${id}`;
var unknownId = (key) => `unknown:${key}`;
function useExpandedSet() {
	const [open, setOpen] = (0, import_react.useState)(() => /* @__PURE__ */ new Set());
	const toggle = (0, import_react.useCallback)((id) => {
		setOpen((current) => {
			const next = new Set(current);
			if (!next.delete(id)) next.add(id);
			return next;
		});
	}, []);
	return (0, import_react.useMemo)(() => ({
		has: (id) => open.has(id),
		toggle
	}), [open, toggle]);
}
// src/client/components/SessionLinks.tsx
var CLASS_ORDER = {
	evidence: 0,
	owner: 1,
	suggested: 2
};
var NOT_CHECKED = {
	repo_not_tracked: LINK_STATUS_TEXT.repoNotTracked,
	repo_unknown: LINK_STATUS_TEXT.repoUnknown,
	prs_not_collected: LINK_STATUS_TEXT.prsNotCollected
};
/**
* Where `#number` goes: Delivery, on the day the PR merged (in the report timezone), for every author, searching for the PR, so the
* PR is listed on the page it lands on (the prototype's `gotoPr` widens the period and the author the same way). Without a merge
* time the link falls back to the search alone.
*/
function deliveryLink(pr, timeZone) {
	const q = encodeURIComponent(`${pr.repo}#${pr.number}`);
	const day = pr.mergedAt === void 0 ? null : dayOf(pr.mergedAt, timeZone);
	return {
		pathname: "/delivery",
		search: day === null ? `?q=${q}` : `?start=${day}&end=${day}&author=all&q=${q}`
	};
}
function SessionLinks({ session, className, timeZone }) {
	if (session.linkStatus === "unlinked") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LinkBadge, {
		kind: "unlinked",
		className
	});
	if (session.linkStatus !== "linked") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: cx("text-caption text-ink-muted", className),
		children: NOT_CHECKED[session.linkStatus]
	});
	if (session.linkedPrs.length === 0) return null;
	const prs = [...session.linkedPrs].sort((a, b) => CLASS_ORDER[a.class] - CLASS_ORDER[b.class]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		className: cx("flex flex-wrap items-center gap-x-3 gap-y-0.5", className),
		children: prs.map((pr) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
			className: "inline-flex max-w-full flex-wrap items-center gap-x-0.5 gap-y-0.5",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Link, {
				to: deliveryLink(pr, timeZone),
				className: "inline-flex min-h-6 items-center rounded-sm px-1.5 text-label font-semibold no-underline hover:bg-selection-surface max-[719px]:min-h-11",
				children: [
					"#",
					pr.number,
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "sr-only",
						children: [" in ", pr.repo]
					})
				]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LinkBadge, { kind: pr.class })]
		}, pr.prId))
	});
}
// src/client/components/TokenStack.tsx
/** Codex first, then Claude Code, then Antigravity, on every row. */
var PROVIDER_ORDER = [
	"codex",
	"claude",
	"antigravity"
];
/**
* Repository token totals (D7): one provider per line, buddy then value, always a column, right-aligned with tabular
* figures, laid out the same on every row. A provider with no tokens shows `0`; one that was not covered (null) shows
* "—". The two are never added: `providers` limits the lines to the providers in scope.
*
* The buddy is decorative, so each line also carries the provider's name for assistive technology.
*/
function TokenStack({ totals, providers = ["codex", "claude"], className }) {
	const shown = PROVIDER_ORDER.filter((provider) => providers.includes(provider));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: cx("flex flex-col items-end gap-0.5 tabular-nums", className),
		children: shown.map((provider) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "inline-flex items-center justify-end gap-1.5 whitespace-nowrap",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
					kind: provider,
					size: 15
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "sr-only",
					children: [PROVIDER_NAMES[provider], ": "]
				}),
				compact(totals[provider])
			]
		}, provider))
	});
}
// src/client/features/usage/treeParts.tsx
var TREE$3 = USAGE_COPY.tree;
/**
* The chevron that opens and closes a row. 24px as designed on a desktop; on a phone a pseudo-element grows the hit area to
* 44px without moving anything (design-to-code "Touch targets"). Its name says what it does and which row it belongs to.
* The chevron turns a quarter turn as it opens (200ms, ease-out): it shows the row changing state and stops under
* reduced motion.
*/
function RowToggle({ open, label, onToggle, buttonRef }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		ref: buttonRef,
		type: "button",
		"aria-expanded": open,
		"aria-label": label,
		onClick: onToggle,
		className: "relative inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-pill border-0 bg-transparent p-0 text-ink-muted before:absolute before:-inset-2.5 before:content-[''] hover:bg-sunken hover:text-ink min-[720px]:before:hidden",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
			name: "chevronRight",
			className: cx("transition-transform duration-(--dur-popover) ease-crew-out motion-reduce:transition-none", open && "rotate-90")
		})
	});
}
/** Keeps a row without a toggle in line with the rows that have one. */
function ToggleSpacer() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		"aria-hidden": "true",
		className: "inline-block size-6 shrink-0"
	});
}
/** The provider's buddy for a session; a session whose relationship is unknown gets the dashed one. Decorative. */
function SessionBuddy({ node }) {
	const { session, level } = node;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
		kind: session.kind === "unknown" && session.provider !== "antigravity" ? "unknown" : session.provider,
		size: level === 2 ? 18 : 13,
		className: "mt-0.5"
	});
}
/** A group's name and what is in it. The name is bold, as the design has it. */
function GroupLabel({ view }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: "flex min-w-0 flex-col gap-px",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "text-label font-bold text-ink [overflow-wrap:anywhere]",
			children: view.label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "text-caption text-ink-muted",
			children: view.summary
		})]
	});
}
/** What the group's name stands for, repeated by its toggle: "Expand kelvin/atlas-api". */
function groupToggleLabel(view) {
	return view.open ? TREE$3.collapse(view.label) : TREE$3.expand(view.label);
}
/** "Show 15 more roots" and how many are left. Pressing it reads the next page; focus is kept on the group when the last one lands. */
function ShowMore({ remaining, sessions, groupToggle, className }) {
	const next = Math.min(remaining, 15);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: cx("flex flex-wrap items-center gap-x-2", className),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
			label: TREE$3.showMore(next),
			size: "sm",
			variant: "ghost",
			"aria-disabled": sessions.isFetchingMore || void 0,
			className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
			onClick: () => {
				if (sessions.isFetchingMore) return;
				sessions.loadMore().then((more) => {
					if (!more) groupToggle.current?.focus();
				});
			}
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "text-caption text-ink-muted",
			children: TREE$3.notShown(remaining)
		})]
	});
}
/** What a group says while its sessions are on their way, or when they could not be read. */
function GroupStatus({ sessions }) {
	if (sessions.status === "error") return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		role: "alert",
		className: "flex flex-wrap items-center gap-x-2 text-caption text-danger",
		children: [TREE$3.sessionsFailed, /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
			label: USAGE_COPY.retry,
			size: "sm",
			variant: "ghost",
			className: "max-[719px]:min-h-11",
			onClick: sessions.retry
		})]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		role: "status",
		className: "text-caption text-ink-muted",
		children: TREE$3.loadingSessions
	});
}
// src/client/features/usage/treeModel.ts
var leaf = (session, level, details = []) => ({
	kind: "session",
	session,
	level,
	details,
	childCount: 0,
	open: false,
	children: []
});
/** The rows of one open group, in the design's order: roots (with their children), "show more", orphans, unknown. */
function layoutGroup(groupKey, sessions, expanded) {
	const nodes = sessions.roots.map((root) => {
		const kids = root.children ?? [];
		const open = kids.length > 0 && expanded.has(sessionId(root.id));
		return {
			kind: "session",
			session: root,
			level: 2,
			details: kids.length > 0 ? [count(kids.length, "child", "children")] : [],
			childCount: kids.length,
			open,
			children: open ? kids.map((kid) => leaf(kid, 3)) : []
		};
	});
	if (sessions.remaining > 0) nodes.push({
		kind: "more",
		remaining: sessions.remaining
	});
	const unknownIds = new Set(sessions.unknown.map((session) => session.id));
	const orphanIds = new Set(sessions.orphans.map((session) => session.id));
	for (const orphan of sessions.orphans) {
		const parent = orphan.parentId ?? null;
		const note = parent !== null && unknownIds.has(parent) ? USAGE_COPY.tree.parentUnknown : parent !== null && orphanIds.has(parent) ? USAGE_COPY.tree.parentListed : USAGE_COPY.tree.parentOutside;
		nodes.push(leaf(orphan, 2, [note]));
	}
	if (sessions.unknown.length > 0) {
		const open = expanded.has(unknownId(groupKey));
		nodes.push({
			kind: "unknown",
			groupKey,
			count: sessions.unknown.length,
			open,
			sessions: open ? sessions.unknown.map((session) => leaf(session, 3)) : []
		});
	}
	return nodes;
}
/** The nodes in reading order with nesting removed: the rows of the table. */
function flatten(nodes) {
	return nodes.flatMap((node) => node.kind === "session" ? [node, ...flatten(node.children)] : node.kind === "unknown" ? [node, ...flatten(node.sessions)] : [node]);
}
/** One group's row and, once it is open, its sessions. Reads the group's roots only while it is open. */
function useGroupView(group, ctx) {
	const key = group.key ?? "";
	const expandable = (group.sessions ?? 0) > 0;
	const open = expandable && ctx.expanded.has(groupId(key));
	const sessions = useGroupSessions(key, ctx.filters, open);
	const tokens = {};
	for (const provider of ctx.providers) tokens[provider] = ctx.uncovered.has(provider) ? null : provider === "antigravity" ? group.tokens?.antigravity ?? null : group.tokens?.[provider] ?? 0;
	return {
		group,
		key,
		label: group.label ?? key,
		summary: dotJoin([
			count(group.roots ?? 0, "root"),
			count(group.sessions ?? 0, "session"),
			group.note
		]),
		tokens,
		expandable,
		open,
		sessions,
		nodes: open && sessions.status === "ready" ? layoutGroup(key, sessions, ctx.expanded) : []
	};
}
/** The name a session leads with, which its toggle repeats: the recorded name, else its relationship. */
function leadOf(session) {
	return session.named && session.nameLead !== "" ? session.nameLead : relationshipOf(session);
}
/** The name of a session's toggle: its name and its technical id, and what pressing it does. */
function sessionToggleLabel(node) {
	const name = `${leadOf(node.session)}, ${node.session.providerSessionRef}`;
	return node.open ? USAGE_COPY.tree.hideChildren(node.childCount, name) : USAGE_COPY.tree.showChildren(node.childCount, name);
}
// src/client/features/usage/UsageTreeList.tsx
var TREE$2 = USAGE_COPY.tree;
function UsageTreeList({ groups, ctx }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		"aria-label": TREE$2.listLabel,
		className: "flex flex-col",
		children: groups.map((group) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GroupItem, {
			group,
			ctx
		}, group.key))
	});
}
function GroupItem({ group, ctx }) {
	const view = useGroupView(group, ctx);
	const toggle = (0, import_react.useRef)(null);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: "border-b border-border py-2 first:pt-0 last:border-b-0 last:pb-0",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-x-1.5 rounded-sm bg-canvas px-2 py-2",
			children: [
				view.expandable ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RowToggle, {
					buttonRef: toggle,
					open: view.open,
					label: groupToggleLabel(view),
					onToggle: () => ctx.expanded.toggle(groupId(view.key))
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleSpacer, {}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(GroupLabel, { view }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TokenStack, {
					totals: view.tokens,
					providers: ctx.providers
				})
			]
		}), view.open && (view.sessions.status === "ready" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NodeList, {
			nodes: view.nodes,
			sessions: view.sessions,
			ctx,
			groupToggle: toggle
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "px-2 py-2",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GroupStatus, { sessions: view.sessions })
		}))]
	});
}
function NodeList({ nodes, sessions, ctx, groupToggle, nested }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		className: nested ? "pl-3.5" : void 0,
		children: nodes.map((node) => {
			if (node.kind === "session") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionItem, {
				node,
				sessions,
				ctx,
				groupToggle
			}, node.session.id);
			if (node.kind === "unknown") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UnknownItem, {
				node,
				sessions,
				ctx,
				groupToggle
			}, "unknown");
			return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
				className: "py-1",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShowMore, {
					remaining: node.remaining,
					sessions,
					groupToggle
				})
			}, "more");
		})
	});
}
function SessionItem({ node, sessions, ctx, groupToggle }) {
	const { session } = node;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		"data-session-id": session.id,
		className: "flex flex-col gap-1 border-b border-border py-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex items-start gap-1.5",
			children: [
				node.childCount > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RowToggle, {
					open: node.open,
					label: sessionToggleLabel(node),
					onToggle: () => ctx.expanded.toggle(sessionId(session.id))
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleSpacer, {}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionBuddy, { node }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionIdentity, {
					session,
					details: node.details,
					timeZone: ctx.timeZone
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
			className: "m-0 grid grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-4 gap-y-1",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-baseline gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
					className: "text-caption text-ink-muted",
					children: TREE$2.tokens
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
					className: "m-0 text-data tabular-nums",
					children: compact(session.tokens)
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-wrap items-baseline gap-x-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
					className: "text-caption text-ink-muted",
					children: TREE$2.linkedPrs
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
					className: "m-0 min-w-0",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionLinks, {
						session,
						timeZone: ctx.timeZone
					})
				})]
			})]
		})]
	}), node.children.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NodeList, {
		nodes: node.children,
		nested: true,
		sessions,
		ctx,
		groupToggle
	})] });
}
function UnknownItem({ node, sessions, ctx, groupToggle }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex items-start gap-1.5 border-b border-border py-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RowToggle, {
			open: node.open,
			label: node.open ? TREE$2.hideUnknown : TREE$2.showUnknown,
			onToggle: () => ctx.expanded.toggle(unknownId(node.groupKey))
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "flex min-w-0 flex-col gap-px",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-label font-semibold text-ink [overflow-wrap:anywhere]",
				children: TREE$2.unknownHeading(node.count)
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-caption text-ink-muted",
				children: TREE$2.unknownNote
			})]
		})]
	}), node.sessions.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NodeList, {
		nodes: node.sessions,
		nested: true,
		sessions,
		ctx,
		groupToggle
	})] });
}
// src/client/features/usage/UsageTreeTable.tsx
var TREE$1 = USAGE_COPY.tree;
/** The edge cue (ported from app.css `.table-wrap`): a shadow on each side with more to scroll, drawn with background layers. */
var SCROLL_CUE = [
	"linear-gradient(to right, var(--color-surface), transparent) left center / 24px 100% no-repeat local",
	"linear-gradient(to left, var(--color-surface), transparent) right center / 24px 100% no-repeat local",
	"radial-gradient(farthest-side at 0 50%, var(--scroll-edge), transparent) left center / 10px 100% no-repeat scroll",
	"radial-gradient(farthest-side at 100% 50%, var(--scroll-edge), transparent) right center / 10px 100% no-repeat scroll"
].join(", ");
var TH = "whitespace-nowrap border-b border-border bg-surface px-2.5 py-2 text-left text-caption font-semibold text-ink-muted";
var TD = "border-b border-border px-2.5 py-2.5 align-top group-hover/row:bg-row-hover";
/** The Session column keeps room for a name and its ids however narrow the rest gets. */
var FIRST = "min-w-56";
function UsageTreeTable({ groups, ctx }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		role: "region",
		"aria-label": TREE$1.scrollerLabel,
		tabIndex: 0,
		className: "-mx-4 overflow-x-auto px-4",
		style: { background: SCROLL_CUE },
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
			className: "w-full border-collapse text-data",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("caption", {
					className: "sr-only",
					children: TREE$1.caption
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: cx(TH, FIRST, "w-full"),
						children: TREE$1.columns.session
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: TH,
						children: TREE$1.columns.provider
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: TH,
						children: TREE$1.columns.model
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: TH,
						children: TREE$1.columns.started
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: cx(TH, "text-right"),
						children: TREE$1.columns.tokens
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: TH,
						children: TREE$1.columns.linkedPrs
					})
				] }) }),
				groups.map((group) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GroupRows, {
					group,
					ctx
				}, group.key))
			]
		})
	});
}
function GroupRows({ group, ctx }) {
	const view = useGroupView(group, ctx);
	const toggle = (0, import_react.useRef)(null);
	const { sessions } = view;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tbody", {
		className: "last:[&>tr:last-child>td]:border-b-0",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
				className: "group/row",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						first: true,
						fill: true,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex items-start gap-1.5",
							children: [view.expandable ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RowToggle, {
								buttonRef: toggle,
								open: view.open,
								label: groupToggleLabel(view),
								onToggle: () => ctx.expanded.toggle(groupId(view.key))
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleSpacer, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GroupLabel, { view })]
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Blank, {
						n: 3,
						fill: true
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
						fill: true,
						className: "text-right",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TokenStack, {
							totals: view.tokens,
							providers: ctx.providers
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Blank, {
						n: 1,
						fill: true
					})
				]
			}),
			view.open && sessions.status !== "ready" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
				first: true,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "pl-6",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GroupStatus, { sessions })
				})
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Blank, { n: 5 })] }),
			flatten(view.nodes).map((node) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NodeRow, {
				node,
				view,
				ctx,
				groupToggle: toggle
			}, nodeKey(node)))
		]
	});
}
var nodeKey = (node) => node.kind === "session" ? `s${node.session.id}` : node.kind;
function NodeRow({ node, view, ctx, groupToggle }) {
	if (node.kind === "session") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionRow, {
		node,
		ctx
	});
	if (node.kind === "unknown") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UnknownRow, {
		node,
		ctx
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
		first: true,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "pl-6",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ShowMore, {
				remaining: node.remaining,
				sessions: view.sessions,
				groupToggle
			})
		})
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Blank, { n: 5 })] });
}
function SessionRow({ node, ctx }) {
	const { session } = node;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
		className: "group/row",
		"data-session-id": session.id,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
				first: true,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: cx("flex items-start gap-1.5", node.level === 2 ? "pl-6" : "pl-[52px]"),
					children: [
						node.childCount > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RowToggle, {
							open: node.open,
							label: sessionToggleLabel(node),
							onToggle: () => ctx.expanded.toggle(sessionId(session.id))
						}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ToggleSpacer, {}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionBuddy, { node }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionIdentity, {
							session,
							details: node.details,
							showMeta: false,
							timeZone: ctx.timeZone
						})
					]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
				nowrap: true,
				children: PROVIDER_NAMES[session.provider]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
				nowrap: true,
				className: "font-mono text-mono",
				children: session.model ?? "—"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
				nowrap: true,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Started, {
					session,
					timeZone: ctx.timeZone
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
				className: "text-right tabular-nums",
				children: compact(session.tokens)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionLinks, {
				session,
				timeZone: ctx.timeZone
			}) })
		]
	});
}
function Started({ session, timeZone }) {
	const noteId = (0, import_react.useId)();
	const firstEvent = session.startedBasis === "first_event";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("time", {
		dateTime: session.startedAt,
		"aria-describedby": firstEvent ? noteId : void 0,
		children: formatStarted(session.startedAt, timeZone)
	}), firstEvent && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		id: noteId,
		className: "sr-only",
		children: SESSION_COPY.firstEventNote
	})] });
}
function UnknownRow({ node, ctx }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
		className: "group/row",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, {
			first: true,
			fill: true,
			muted: true,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-start gap-1.5 pl-6",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RowToggle, {
					open: node.open,
					label: node.open ? TREE$1.hideUnknown : TREE$1.showUnknown,
					onToggle: () => ctx.expanded.toggle(unknownId(node.groupKey))
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "flex min-w-0 flex-col gap-px",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-label font-semibold text-ink [overflow-wrap:anywhere]",
						children: TREE$1.unknownHeading(node.count)
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-caption text-ink-muted",
						children: TREE$1.unknownNote
					})]
				})]
			})
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Blank, {
			n: 5,
			fill: true
		})]
	});
}
function Cell({ children, first, fill, muted, nowrap, className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
		className: cx(TD, first && FIRST, fill && "bg-canvas", muted && "text-ink-muted", nowrap && "whitespace-nowrap", className),
		children
	});
}
/** Empty cells that keep every row at six, so the columns stay aligned (no colspan). */
function Blank({ n, fill }) {
	return Array.from({ length: n }, (_, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cell, { fill: fill ?? false }, index));
}
// src/client/features/usage/useIsPhone.ts
/** Below this width the tree is a list of cards; from it, a table. TECH T5-2, design-to-code "Usage tree". */
var PHONE_QUERY = "(max-width: 639px)";
/**
* Whether the window is phone-sized right now: the one media query read that chooses between `UsageTreeTable` and
* `UsageTreeList`. CSS never picks the renderer and never changes a table's `display`. Where `matchMedia` does not exist
* (jsdom) it reads false, so the table renders.
*/
var useIsPhone = () => useMediaQuery(PHONE_QUERY);
// src/client/features/usage/UsageTree.tsx
var TREE = USAGE_COPY.tree;
function UsageTree({ filters, uncovered, antigravity, timeZone }) {
	const phone = useIsPhone();
	const expanded = useExpandedSet();
	const groups = useUsageGroups(filters);
	const ctx = {
		filters,
		providers: tokenProvidersIn(filters.provider, antigravity),
		uncovered,
		timeZone,
		expanded
	};
	const rows = groups.data?.groups ?? [];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": "us-tree-title",
		"aria-busy": groups.isFetching || void 0,
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-w-0",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				id: "us-tree-title",
				className: "font-display text-title-section text-ink",
				children: TREE.title
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScopeLine, {
				usage: filters,
				children: TREE.scope
			})]
		}), groups.isError && !groups.data ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "alert",
			className: "text-copy text-danger",
			children: USAGE_COPY.loadFailed
		}) : !groups.data ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "status",
			className: "text-copy text-ink-muted",
			children: USAGE_COPY.loading
		}) : rows.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-copy text-ink-muted",
			children: TREE.empty
		}) : phone ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UsageTreeList, {
			groups: rows,
			ctx
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(UsageTreeTable, {
			groups: rows,
			ctx
		})]
	});
}
// src/client/features/usage/route.tsx
var PROVIDERS = [
	"codex",
	"claude",
	"antigravity"
];
/** The providers whose coverage says there are no figures for the period; their totals must not read as a covered 0. */
function uncoveredProviders(categories) {
	const out = /* @__PURE__ */ new Set();
	if (!categories) return out;
	for (const provider of PROVIDERS) {
		const coverage = categories[provider]?.coverage;
		if (coverage !== void 0 && !hasFigures(coverage)) out.add(provider);
	}
	return out;
}
/** "Codex from Feb 2, 2026; Claude Code from Mar 14, 2026": the providers whose history starts after the period does. */
function historyStarts(categories, filters) {
	return [
		"codex",
		"claude",
		"antigravity"
	].flatMap((provider) => {
		const from = categories[provider]?.coveredFrom;
		return from && filters.start < from ? [`${PROVIDER_NAMES[provider]} from ${formatDayLong(from)}`] : [];
	});
}
function UsageRoute() {
	const { filters, period } = useFilters();
	const timeZone = useBootstrap().data?.timezone;
	const categories = useUsageCategories(filters);
	const data = categories.data;
	const noRecords = filters?.provider === "all" && (!data?.antigravity || data.antigravity.coverage === "none") && data?.codex?.coverage === "none" && data.claude?.coverage === "none";
	const starts = data && filters ? historyStarts(data, filters) : [];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PageHeader, {
				title: USAGE_COPY.title,
				subtitle: filters && period ? dotJoin([
					PERIOD_LABEL[period],
					formatRange(filters.start, filters.end),
					usageScopeLabel(filters)
				]) : void 0
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UsageCoverage, {}),
			!filters || !timeZone ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "text-copy text-ink-muted",
				children: USAGE_COPY.loading
			}) : noRecords ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NoRecords, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				starts.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Notice, {
					tone: "info",
					children: RANGE_NOTICES.historyStarts(starts.join("; "))
				}),
				filters.repos.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Notice, {
					tone: "info",
					children: RANGE_NOTICES.repoFilter
				}),
				data?.paseoNote && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Notice, {
					tone: "warn",
					children: data.paseoNote
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UsageLedgers, {
					categories: data,
					failed: categories.isError,
					filters
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(UsageTree, {
					filters,
					uncovered: uncoveredProviders(data),
					antigravity: data?.antigravity !== void 0,
					timeZone
				})
			] })
		]
	});
}
export { UsageRoute };
