import { r as __toESM } from "../host/runtime/app/dist/client/assets/rolldown-runtime-SbdDWaPq.js";
import { F as Link, R as useSearchParams, Y as useInfiniteQuery, c as SegmentedControl, et as keepPreviousData, it as require_react, l as useToast, m as Button, rt as require_jsx_runtime, s as SegmentedControlItem, t as TextInput } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
import { a as formatStarted, f as formatRange, h as cx, i as dotJoin, m as Icon, s as int, t as compact } from "./format-B0ID5lfq.js";
import { C as deliveryScopeLabel, d as PERIOD_NOT_HAPPENED, j as apiGet, k as queryKeys, o as EMPTY_REPOS, t as Buddy, u as PERIOD_LABEL, x as PROVIDER_NAMES, y as linkHealthNotice } from "./Buddy-K_Y5Dlae.js";
import { t as LinkBadge } from "./LinkBadge-Dfh2qM5x.js";
import { $ as CrewArt, D as priorStateOf, E as STATE_AFTER, G as MergedAt, J as RowToggle, K as PR_COPY, O as useEvidence, Q as personLabel, T as LINK_SAVE_FAILED, U as DeliveryTable, W as LinkedSessions, X as focusRowToggle, Y as evidenceId, Z as isLogin, _t as PageHeader, b as useRepos, dt as useMediaQuery, k as useLinkChange, n as relationshipOf, q as PrTitle, t as SessionIdentity } from "./index-CFGguHMK.js";
import { t as useFilters, u as filtersQuery, x as ScopeLine } from "./filters-CkASfVOL.js";
import { t as useBootstrap } from "./bootstrap-ChjdqAx8.js";
import { r as PrsResponse } from "./prs-SVPNvmRG.js";
// src/client/components/DeliveryList.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function DeliveryList({ items, timeZone, login, isOpen, onToggle, renderEvidence }) {
	const columns = PR_COPY.columns;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		"aria-label": PR_COPY.caption,
		className: "flex flex-col",
		children: items.map((pr) => {
			const open = isOpen(pr.id);
			return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
				"data-pr-id": pr.id,
				className: "border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-start gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RowToggle, {
							open,
							label: (open ? PR_COPY.hideEvidence : PR_COPY.showEvidence)(pr.title),
							controls: open ? evidenceId(pr) : void 0,
							onToggle: () => onToggle(pr.id)
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PrTitle, { pr })]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
						className: "m-0 mt-2 flex flex-col gap-1 pl-[30px]",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pair, {
								label: columns.merged,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MergedAt, {
									pr,
									timeZone
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pair, {
								label: columns.author,
								children: personLabel(pr.author, pr.authoredByMe)
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pair, {
								label: columns.mergedBy,
								children: personLabel(pr.mergedBy, isLogin(pr.mergedBy, login))
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pair, {
								label: columns.linked,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LinkedSessions, { pr })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pair, {
								label: columns.basis,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LinkBadge, { kind: pr.linkClass })
							})
						]
					}),
					open && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						id: evidenceId(pr),
						className: "mt-2 rounded-sm bg-canvas p-3",
						children: renderEvidence(pr)
					})
				]
			}, pr.id);
		})
	});
}
/** One label and its value on a line; the label keeps its width, the value takes the rest and wraps inside itself. */
function Pair({ label, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex items-baseline justify-between gap-3 text-data",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
			className: "shrink-0 text-caption text-ink-muted",
			children: label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
			className: "m-0 min-w-0 text-right [overflow-wrap:anywhere]",
			children
		})]
	});
}
// src/client/features/delivery/copy.ts
var DELIVERY_COPY = {
	title: "Delivery",
	loading: "Loading pull requests…",
	loadFailed: "Couldn’t load pull requests.",
	retry: "Retry",
	list: {
		title: "Merged pull requests",
		/** After the scope line. */
		scope: "counted on merge date · each PR counts once, however many sessions link to it"
	},
	linkFilter: {
		label: "Filter by link basis",
		all: "All",
		evidence: "Evidence",
		owner: "Owner-confirmed",
		suggested: "Suggested only",
		unlinked: "Unlinked"
	},
	search: {
		label: "Search pull requests",
		placeholder: "Search title, repo or #"
	},
	/** Nothing in the period at all; says who the PRs would have been by when the author filter is on. */
	none: (authoredByYou) => `No merged PRs in this period${authoredByYou ? " authored by you" : ""}.`,
	/** PRs exist, but not for this tab or search. */
	noMatch: "No PRs match these filters.",
	showMore: (next) => next === null ? "Show more" : `Show ${int(next)} more`,
	notShown: (n) => `${int(n)} not shown`,
	inaccessible: {
		/** "kelvin/archive-private is inaccessible. Its PRs are excluded until access is restored." */
		text: (repos) => `${repos.join(", ")} ${repos.length === 1 ? "is" : "are"} inaccessible. ${repos.length === 1 ? "Its" : "Their"} PRs are excluded until access is restored.`,
		fix: "Fix in Sources & repos"
	}
};
// src/client/features/delivery/evidence/copy.ts
var EVIDENCE_COPY = {
	heading: "Link evidence",
	loading: "Loading link evidence…",
	loadFailed: "Couldn’t load link evidence.",
	retry: "Retry",
	basis: "Basis:",
	/** The session's tokens stay where they were used; this is only how much the session recorded. */
	tokens: (compact) => `Session tokens: ${compact}`,
	footnote: "A linked session is recorded evidence of involvement, not proof it produced the PR alone. Token counts belong to each session and stay on the dates they were used.",
	empty: {
		/** Someone else's PR: nothing on this machine is expected to link. */
		byOther: (author) => `Authored by ${author}. No sessions from this machine are linked.`,
		/** Yours, with nothing found. */
		none: (canLink) => `No session evidence found for this PR. ${canLink ? "You can link a session yourself." : "No local sessions were recorded in this repo in the 3 days before the merge."}`
	},
	/** The visible label of each action. */
	actions: {
		confirm: "Confirm link",
		dismiss: "Dismiss",
		reject: "Mark incorrect",
		restore: "Restore",
		remove: "Remove link",
		add: "Add link"
	},
	linkSession: {
		open: "Link a session",
		/** The select's label. */
		label: (repo) => `Session in ${repo}, up to 3 days before the merge`,
		cancel: "Cancel",
		close: "Close",
		hint: "Your link is labeled Owner-confirmed and can be removed later. It doesn’t change what the source recorded.",
		noCandidates: (repo) => `No other local sessions in ${repo} in the 3 days before this merge.`
	},
	undo: "Undo",
	/** After an Undo went through. */
	undone: "Change undone.",
	/** What each success says; every one carries an Undo. */
	toast: {
		confirm: "Link confirmed and labeled Owner-confirmed.",
		dismiss: "Suggestion dismissed.",
		remove: "Your link was removed.",
		reject: "Marked incorrect. The source’s claim is kept but not counted.",
		restore: "Evidence link restored.",
		add: "Session linked and labeled Owner-confirmed."
	}
};
// src/client/features/delivery/evidence/EvidenceItemRow.tsx
/** Left to right: the primary action is last, on the right (design-system › Primary actions). */
var ORDER = [
	"reject",
	"restore",
	"remove",
	"dismiss",
	"confirm"
];
var VARIANT = {
	confirm: "primary",
	dismiss: "secondary",
	reject: "ghost",
	restore: "secondary",
	remove: "secondary"
};
function EvidenceItemRow({ item, timeZone, pending, onAct }) {
	const { session } = item;
	const actions = ORDER.filter((action) => item.actions.includes(action));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		"data-evidence-session": session.id,
		className: cx("grid min-w-0 gap-x-3 gap-y-2 rounded-md border bg-surface p-3 min-[720px]:grid-cols-[auto_minmax(0,1fr)_auto]", item.effectiveClass === "suggested" ? "border-dashed border-control-border" : "border-border"),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 items-start gap-2 min-[720px]:col-start-2 min-[720px]:row-start-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
					kind: session.provider,
					size: 18,
					className: "mt-px align-baseline"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionIdentity, {
					session,
					timeZone,
					className: "[overflow-wrap:anywhere]"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted min-[720px]:col-span-2 min-[720px]:row-start-2",
				children: EVIDENCE_COPY.tokens(compact(session.tokens))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LinkBadge, {
				kind: item.effectiveClass,
				className: "h-auto min-h-[22px] max-w-full self-start justify-self-start whitespace-normal [overflow-wrap:anywhere] min-[720px]:col-start-1 min-[720px]:row-start-1"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "text-caption text-ink-muted [overflow-wrap:anywhere] min-[720px]:col-span-2 min-[720px]:row-start-3 min-[720px]:-mt-1",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "font-semibold",
						children: EVIDENCE_COPY.basis
					}),
					" ",
					item.basisText
				]
			}),
			actions.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "ml-auto flex min-w-0 max-w-full flex-wrap justify-end gap-2 min-[720px]:col-start-3 min-[720px]:row-span-3 min-[720px]:row-start-1 min-[720px]:self-center",
				children: actions.map((action) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: `${EVIDENCE_COPY.actions[action]}: ${session.nameLead} (${session.providerSessionRef})`,
					variant: VARIANT[action],
					size: "sm",
					isLoading: pending === action,
					className: "max-[719px]:h-auto max-[719px]:min-h-11 max-[719px]:py-2 max-[719px]:[&_span]:overflow-visible max-[719px]:[&_span]:whitespace-normal max-[719px]:[&_span]:text-clip max-[719px]:[&_span]:text-left",
					onClick: () => onAct(action),
					children: EVIDENCE_COPY.actions[action]
				}, action))
			})
		]
	});
}
// src/client/features/delivery/evidence/LinkSession.tsx
var SELECT = "h-[34px] w-full min-w-0 max-w-full rounded-sm border border-control-border bg-surface px-2 text-data text-ink max-[719px]:h-11 max-[719px]:text-[16px]";
/** "Planner · Codex · Started Nov 3, 2:10 PM · thread 7f3a…2c91": the option, with the same "Started" every session time has. */
function optionText(session, timeZone) {
	const lead = session.named && session.nameLead !== "" ? session.nameLead : relationshipOf(session);
	return dotJoin([
		lead,
		PROVIDER_NAMES[session.provider],
		`Started ${formatStarted(session.startedAt, timeZone)}`,
		session.providerSessionRef
	]);
}
function LinkSession({ repo, candidates, timeZone, adding, onAdd }) {
	const copy = EVIDENCE_COPY.linkSession;
	const ids = (0, import_react.useId)();
	const selectId = `${ids}-select`;
	const openerId = `${ids}-open`;
	const select = (0, import_react.useRef)(null);
	const [open, setOpen] = (0, import_react.useState)(false);
	const [choice, setChoice] = (0, import_react.useState)("");
	/** Set by Cancel and Close: the opener is drawn again after the form goes, and that is where focus belongs. */
	const returnToOpener = (0, import_react.useRef)(false);
	const picked = candidates.find((candidate) => String(candidate.id) === choice) ?? candidates[0];
	(0, import_react.useEffect)(() => {
		if (open) select.current?.focus();
		else if (returnToOpener.current) {
			returnToOpener.current = false;
			document.getElementById(openerId)?.focus();
		}
	}, [open, openerId]);
	const close = () => {
		returnToOpener.current = true;
		setOpen(false);
	};
	if (!open) {
		if (candidates.length === 0) return null;
		return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
			id: openerId,
			label: copy.open,
			variant: "secondary",
			size: "sm",
			icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "plus" }),
			className: "max-[719px]:min-h-11",
			onClick: () => setOpen(true)
		}) });
	}
	if (candidates.length === 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-copy text-ink-muted",
			children: copy.noCandidates(repo)
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
			label: copy.close,
			variant: "secondary",
			size: "sm",
			className: "max-[719px]:min-h-11",
			onClick: close
		}) })]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-wrap items-end gap-x-3 gap-y-2",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 max-w-full flex-1 basis-72 flex-col gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
					htmlFor: selectId,
					className: "text-label font-semibold text-ink",
					children: copy.label(repo)
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
					ref: select,
					id: selectId,
					className: SELECT,
					value: picked === void 0 ? "" : String(picked.id),
					onChange: (event) => setChoice(event.target.value),
					children: candidates.map((candidate) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
						value: String(candidate.id),
						children: optionText(candidate, timeZone)
					}, candidate.id))
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: copy.cancel,
					variant: "secondary",
					size: "sm",
					className: "max-[719px]:min-h-11",
					onClick: close
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: EVIDENCE_COPY.actions.add,
					variant: "primary",
					size: "sm",
					isLoading: adding,
					className: "max-[719px]:min-h-11",
					onClick: () => {
						if (picked === void 0) return;
						onAdd(picked.id).then((saved) => {
							if (saved) setOpen(false);
						});
					}
				})]
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-caption text-ink-muted",
			children: copy.hint
		})]
	});
}
// src/client/features/delivery/evidence/useLinkActions.tsx
/** One toast at a time, as the design has it: a newer change replaces the Undo of an older one. */
var TOAST_ID = "delivery-link-change";
/** The toast with an Undo stays 8 seconds, one without 5 (design-to-code, "Toast with Undo"). */
var UNDO_MS = 8e3;
/**
* Focus after a change or its Undo: the PR's row toggle. A change can also take the PR out of the list it was shown in (Confirm on
* the "Suggested only" tab moves it to Owner-confirmed), and then the toggle goes with the refreshed list; focus is checked again
* once that has been drawn and, if it fell to the page, goes to the page heading, where a keyboard reader would start again.
*/
function returnFocus(prId) {
	focusRowToggle(prId);
	requestAnimationFrame(() => requestAnimationFrame(() => {
		if (document.activeElement === null || document.activeElement === document.body) document.getElementById("page-title")?.focus();
	}));
}
function useLinkActions(prId) {
	const toast = useToast();
	const change = useLinkChange();
	const [pending, setPending] = (0, import_react.useState)(null);
	const busy = (0, import_react.useRef)(false);
	const failed = () => toast({
		body: LINK_SAVE_FAILED,
		type: "error",
		isAutoHide: true,
		uniqueID: TOAST_ID
	});
	/** The one request that puts the pair in `state`; false when it did not save (and the owner has been told). */
	async function save(sessionId, state) {
		try {
			await change.mutateAsync({
				prId,
				sessionId,
				state
			});
			return true;
		} catch {
			failed();
			return false;
		}
	}
	async function undo(sessionId, prior) {
		if (await save(sessionId, prior)) toast({
			body: EVIDENCE_COPY.undone,
			isAutoHide: true,
			uniqueID: TOAST_ID
		});
		returnFocus(prId);
	}
	async function perform(action, sessionId, item) {
		if (busy.current) return false;
		busy.current = true;
		setPending({
			sessionId,
			action
		});
		const prior = priorStateOf(item);
		const saved = await save(sessionId, STATE_AFTER[action]);
		busy.current = false;
		setPending(null);
		if (!saved) return false;
		const dismiss = toast({
			body: EVIDENCE_COPY.toast[action],
			isAutoHide: true,
			autoHideDuration: UNDO_MS,
			uniqueID: TOAST_ID,
			endContent: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: EVIDENCE_COPY.undo,
				size: "sm",
				variant: "ghost",
				className: "max-[719px]:min-h-11",
				onClick: () => {
					dismiss();
					undo(sessionId, prior);
				}
			})
		});
		returnFocus(prId);
		return true;
	}
	return {
		pending,
		perform
	};
}
// src/client/features/delivery/evidence/index.tsx
function EvidencePanel({ pr }) {
	const detail = useEvidence(pr.id);
	const timeZone = useBootstrap().data?.timezone;
	const { pending, perform } = useLinkActions(pr.id);
	const copy = EVIDENCE_COPY;
	if (detail.isError && detail.data === void 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
		role: "alert",
		className: "flex flex-wrap items-center gap-x-2 text-copy text-danger",
		children: [copy.loadFailed, /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
			label: copy.retry,
			size: "sm",
			variant: "ghost",
			className: "max-[719px]:min-h-11",
			onClick: () => void detail.refetch()
		})]
	});
	if (detail.data === void 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		role: "status",
		className: "text-copy text-ink-muted",
		children: copy.loading
	});
	const items = detail.data.evidence ?? [];
	const candidates = detail.data.candidates ?? [];
	const act = (item, action) => void perform(action, item.session.id, item);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex w-full flex-col gap-3",
		"aria-busy": detail.isFetching || void 0,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: copy.footnote
			}),
			items.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
				"aria-label": `${copy.heading}: ${pr.title}`,
				className: "flex flex-col gap-2",
				children: items.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EvidenceItemRow, {
					item,
					timeZone,
					pending: pending?.sessionId === item.session.id ? pending.action : null,
					onAct: (action) => act(item, action)
				}, item.session.id))
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-copy text-ink-muted",
				children: !pr.authoredByMe && pr.author !== null ? copy.empty.byOther(pr.author) : copy.empty.none(candidates.length > 0)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LinkSession, {
				repo: pr.repo,
				candidates,
				timeZone,
				adding: pending?.action === "add",
				onAdd: (sessionId) => perform("add", sessionId)
			})
		]
	});
}
// src/client/features/delivery/NoRepos.tsx
/** React Router's Link under the `href` name Astryx's Button passes to a custom link component. */
function RouterLink({ href, ...rest }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
		to: href,
		...rest
	});
}
/**
* The page when no repository is tracked (ported from app.js `emptyRepos`): merged PRs come only from tracked repos, so there is
* no table to show. The way forward is adding one, in Sources & repos.
*/
function NoRepos() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": "dl-empty-title",
		className: "flex flex-col items-start gap-2 rounded-md border border-dashed border-border-strong bg-surface p-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CrewArt, { mood: "search" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				id: "dl-empty-title",
				className: "font-display text-title-section text-ink",
				children: EMPTY_REPOS.heading
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "max-w-[60ch] text-copy text-ink-muted",
				children: EMPTY_REPOS.body
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: EMPTY_REPOS.action,
				href: "/sources",
				as: RouterLink,
				size: "sm",
				variant: "primary",
				className: "max-[719px]:min-h-11"
			})
		]
	});
}
// src/client/features/delivery/Notice.tsx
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
// src/client/features/delivery/openSet.ts
function useOpenSet() {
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
// src/client/features/delivery/PrSearch.tsx
/** How long typing pauses before the search reaches the URL and the server. */
var PAUSE_MS = 250;
/**
* The search box. What is typed is local, so every key shows at once; the URL (which owns `q`, TECH › State ownership) and so
* the request follow a pause later. The box follows the URL back when something else changes it (Back, a link from Usage's
* "#316"), and ignores the echo of its own write, so a character typed while the URL catches up is never overwritten.
*/
function PrSearch({ value, onCommit }) {
	const [draft, setDraft] = (0, import_react.useState)(value);
	const [seen, setSeen] = (0, import_react.useState)(value);
	const [written, setWritten] = (0, import_react.useState)(value);
	if (value !== seen) {
		setSeen(value);
		if (value !== written) {
			setWritten(value);
			setDraft(value);
		}
	}
	(0, import_react.useEffect)(() => {
		if (draft === written) return void 0;
		const timer = setTimeout(() => {
			setWritten(draft);
			onCommit(draft);
		}, PAUSE_MS);
		return () => clearTimeout(timer);
	}, [
		draft,
		written,
		onCommit
	]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(TextInput, {
		type: "search",
		label: DELIVERY_COPY.search.label,
		isLabelHidden: true,
		placeholder: DELIVERY_COPY.search.placeholder,
		value: draft,
		onChange: setDraft,
		enterKeyHint: "search",
		autoComplete: "off",
		hasSpellCheck: false,
		controlClassName: "max-[719px]:h-11 max-[719px]:text-[16px]",
		containerClassName: "w-full min-[720px]:w-72 max-[719px]:[&_input]:min-h-11"
	});
}
// src/client/features/delivery/queries.ts
/** The link-basis tabs, in order. `all` is the API's default. */
var LINK_FILTERS = [
	"all",
	"evidence",
	"owner",
	"suggested",
	"unlinked"
];
/** The tab a URL's `linkClass` means; anything unknown is All. */
var linkFilterOf = (value) => LINK_FILTERS.find((tab) => tab === value) ?? "all";
/** The query parameters of `GET /api/prs`, in the codec's own formatting. The defaults are left out. */
function prsQuery(filters, link, search) {
	const { start, end, repos, author } = filtersQuery(filters);
	return {
		start,
		end,
		repos,
		author,
		linkClass: link === "all" ? void 0 : link,
		q: search.trim() === "" ? void 0 : search.trim(),
		limit: 50
	};
}
/**
* The merged PRs of the filters, newest merge first, read a page at a time. The cursor is the server's and opaque. While a new
* answer is on its way the previous one stays (`keepPreviousData`), so typing in the search box does not blank the table.
*/
function usePrs(filters, link, search) {
	const query = filters ? prsQuery(filters, link, search) : null;
	return useInfiniteQuery({
		queryKey: queryKeys.analytics("prs", query),
		queryFn: ({ pageParam, signal }) => apiGet("/api/prs", PrsResponse, {
			signal,
			query: {
				...query ?? {},
				cursor: pageParam
			}
		}),
		initialPageParam: void 0,
		getNextPageParam: (last) => last.nextCursor ?? void 0,
		enabled: query !== null,
		placeholderData: keepPreviousData
	});
}
// src/client/features/delivery/useIsPhone.ts
/** Below this width the PRs are a list of cards; from it, a table. TECH T5-2, design-to-code "Delivery PR table". */
var PHONE_QUERY = "(max-width: 639px)";
/**
* Whether the window is phone-sized right now: the one media query read that chooses between `DeliveryTable` and
* `DeliveryList`. CSS never picks the renderer and never changes a table's `display`. Where `matchMedia` does not exist
* (jsdom) it reads false, so the table renders. (The Usage screen has the same hook; a feature may not import another.)
*/
var useIsPhone = () => useMediaQuery(PHONE_QUERY);
// src/client/features/delivery/route.tsx
var COPY = DELIVERY_COPY;
/** What an opened PR shows: the evidence behind each of its links and the actions on them (./evidence). */
var renderEvidence = (pr) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EvidencePanel, { pr });
/** The API leaves the default out of the URL, as the filters do: no `linkClass` means All, no `q` means no search. */
function withParam(params, key, value) {
	const next = new URLSearchParams(params);
	if (value === null || value === "") next.delete(key);
	else next.set(key, value);
	return next;
}
function DeliveryRoute({ workReview }) {
	const { filters, period } = useFilters();
	const [params, setParams] = useSearchParams();
	const section = params.get("section") === "work-review" ? "work-review" : "merged";
	const chooseSection = (value) => {
		if (value !== section) setParams((current) => withParam(current, "section", value === "work-review" ? value : null));
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PageHeader, {
				title: COPY.title,
				subtitle: filters && period ? dotJoin([
					PERIOD_LABEL[period],
					formatRange(filters.start, filters.end),
					section === "merged" ? deliveryScopeLabel(filters) : null
				]) : void 0
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(SegmentedControl, {
				label: "Delivery section",
				value: section,
				onChange: chooseSection,
				className: "w-fit max-w-full max-[719px]:flex-wrap",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SegmentedControlItem, {
					value: "merged",
					label: "Merged PRs"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SegmentedControlItem, {
					value: "work-review",
					label: "Work Review"
				})]
			}),
			section === "work-review" ? workReview : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MergedPullRequests, {})
		]
	});
}
function MergedPullRequests() {
	const { filters, ctx } = useFilters();
	const bootstrap = useBootstrap();
	const timeZone = bootstrap.data?.timezone;
	const login = bootstrap.data?.githubLogin ?? null;
	const repos = useRepos();
	const [params, setParams] = useSearchParams();
	const link = linkFilterOf(params.get("linkClass"));
	const search = params.get("q") ?? "";
	const phone = useIsPhone();
	const open = useOpenSet();
	const prs = usePrs(filters, link, search);
	const chooseLink = (next) => setParams((current) => withParam(current, "linkClass", next === "all" ? null : next));
	const commitSearch = (0, import_react.useCallback)((text) => setParams((current) => withParam(current, "q", text.trim()), { replace: true }), [setParams]);
	const pages = prs.data?.pages ?? [];
	const items = pages.flatMap((page) => page.items ?? []);
	const counts = pages[0]?.counts;
	const links = linkHealthNotice(pages[0]?.linkHealth);
	const inaccessible = pages[0]?.inaccessibleRepos ?? [];
	const noRepos = repos.data !== void 0 && repos.data.length === 0;
	const total = search.trim() === "" ? counts?.[link] : void 0;
	const remaining = total === void 0 ? null : Math.max(0, total - items.length);
	const card = (0, import_react.useRef)(null);
	const focusFrom = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		const from = focusFrom.current;
		const added = from === null ? void 0 : items[from];
		if (added === void 0) return;
		focusFrom.current = null;
		card.current?.querySelector(`[data-pr-id="${CSS.escape(added.id)}"] button`)?.focus();
	}, [items]);
	const showMore = () => {
		if (prs.isFetchingNextPage) return;
		focusFrom.current = items.length;
		prs.fetchNextPage();
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_jsx_runtime.Fragment, { children: !filters || !timeZone || repos.data === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		role: "status",
		className: "text-copy text-ink-muted",
		children: COPY.loading
	}) : noRepos ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NoRepos, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		links && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Notice, {
			tone: "warn",
			children: links
		}),
		inaccessible.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Notice, {
			tone: "warn",
			children: [
				COPY.inaccessible.text(inaccessible),
				" ",
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
					to: "/sources",
					className: "font-semibold",
					children: COPY.inaccessible.fix
				})
			]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
			ref: card,
			"aria-labelledby": "dl-title",
			"aria-busy": prs.isFetching || void 0,
			className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						id: "dl-title",
						className: "font-display text-title-section text-ink",
						children: COPY.list.title
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScopeLine, {
						delivery: filters,
						children: COPY.list.scope
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SegmentedControl, {
						label: COPY.linkFilter.label,
						value: link,
						onChange: chooseLink,
						className: "max-w-full max-[719px]:flex-wrap",
						children: LINK_FILTERS.map((tab) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SegmentedControlItem, {
							value: tab,
							label: `${COPY.linkFilter[tab]}${counts?.[tab] === void 0 ? "" : ` ${counts[tab]}`}`
						}, tab))
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PrSearch, {
						value: search,
						onCommit: commitSearch
					})]
				}),
				prs.isError && !prs.data ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					role: "alert",
					className: "flex flex-wrap items-center gap-x-2 text-copy text-danger",
					children: [COPY.loadFailed, /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: COPY.retry,
						size: "sm",
						variant: "ghost",
						className: "max-[719px]:min-h-11",
						onClick: () => void prs.refetch()
					})]
				}) : !prs.data ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "status",
					className: "text-copy text-ink-muted",
					children: COPY.loading
				}) : items.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-copy text-ink-muted",
					children: counts?.all === 0 ? ctx !== null && filters.start > ctx.today ? PERIOD_NOT_HAPPENED : COPY.none(filters.author === "mine") : COPY.noMatch
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [phone ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeliveryList, {
					items,
					timeZone,
					login,
					isOpen: open.has,
					onToggle: open.toggle,
					renderEvidence
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeliveryTable, {
					items,
					timeZone,
					login,
					isOpen: open.has,
					onToggle: open.toggle,
					renderEvidence
				}), prs.hasNextPage && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-x-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: COPY.showMore(remaining === null ? null : Math.min(50, remaining)),
						size: "sm",
						variant: "secondary",
						"aria-disabled": prs.isFetchingNextPage || void 0,
						className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
						onClick: showMore
					}), remaining !== null && remaining > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-caption text-ink-muted",
						children: COPY.notShown(remaining)
					})]
				})] })
			]
		})
	] }) });
}
export { DeliveryRoute };
