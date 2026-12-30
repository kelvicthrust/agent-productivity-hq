import { r as __toESM } from "../host/runtime/app/dist/client/assets/rolldown-runtime-SbdDWaPq.js";
import { it as require_react, rt as require_jsx_runtime } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
import { A as ReviewAccount, B as reviewEmptyMessage, C as ReviewEvidenceCoverage, F as useReviewAccount, H as waitingReviewConnection, I as useReviewAutomation, L as useWorkReview, M as ReviewButton, N as reviewScopeKey, P as useChangeReviewAutomation, R as availableReviewConnections, S as CopyReview, V as reviewProviderName, j as GenerateReview, w as ReviewReport, z as reviewDataDisclosure } from "./index-CFGguHMK.js";
import { f as formatRange } from "./format-B0ID5lfq.js";
import { A as ApiRequestError, C as deliveryScopeLabel, E as usageScopeLabel } from "./Buddy-K_Y5Dlae.js";
import { t as useFilters, x as ScopeLine } from "./filters-CkASfVOL.js";
import { t as useBootstrap } from "./bootstrap-ChjdqAx8.js";
// src/client/features/overview/work-review/ReviewAutomation.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_jsx_runtime = require_jsx_runtime();
function ReviewAutomation({ connections, account }) {
	const id = (0, import_react.useId)();
	const submitting = (0, import_react.useRef)(false);
	const control = (0, import_react.useRef)(null);
	const statusElement = (0, import_react.useRef)(null);
	const actionWasFocused = (0, import_react.useRef)(false);
	const result = useReviewAutomation();
	const change = useChangeReviewAutomation();
	const enabled = result.data?.enabled;
	const choices = enabled === false && !result.isError && !account.isPending && !account.isError ? connections.length ? connections : [void 0] : [];
	const savedProvider = result.data?.provider;
	const ready = result.data?.ready ?? connections.some((connection) => !savedProvider || connection.provider === savedProvider);
	const currentSelection = result.data?.provider && result.data.source ? {
		provider: result.data.provider,
		source: result.data.source
	} : connections[0];
	const status = change.isPending ? "Saving automatic refresh setting…" : result.isPending ? "Checking automatic refresh…" : result.isError ? "Couldn’t read the automatic refresh setting." : enabled ? ready ? savedProvider ? `On · ${reviewProviderName(savedProvider)}` : "On" : "On. Waiting for a Work Review connection." : "Off";
	(0, import_react.useEffect)(() => {
		if (change.isPending || !actionWasFocused.current) return;
		actionWasFocused.current = false;
		const element = control.current ?? statusElement.current;
		if (element?.ownerDocument.activeElement === element?.ownerDocument.body) element?.focus();
	}, [change.isPending]);
	function save(enable, button, connection) {
		if (submitting.current) return;
		actionWasFocused.current = button === button.ownerDocument.activeElement;
		submitting.current = true;
		change.mutate(!enable ? { enabled: false } : connection ? {
			enabled: true,
			provider: connection.provider,
			source: connection.source
		} : {
			enabled: true,
			...waitingReviewConnection
		}, { onSettled: () => {
			submitting.current = false;
		} });
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": `${id}-title`,
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid gap-x-4 gap-y-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,auto)]",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0 space-y-2",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							id: `${id}-title`,
							className: "font-display text-title-section text-ink",
							children: "Keep this week up to date"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							id: `${id}-description`,
							className: "max-w-[75ch] text-copy text-ink-muted",
							children: "HQ can refresh the current week’s review when evidence changes and HQ is running, at most once every 6 hours. The review covers My PRs, all repos and both agent providers. This continues each week until you turn it off."
						}),
						enabled && currentSelection && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "max-w-[75ch] text-copy text-ink-muted",
							children: reviewDataDisclosure(currentSelection)
						}),
						enabled && !ready && connections.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-copy text-ink-muted",
							children: "To use a different connection, turn off automatic refresh and then turn it on again."
						}),
						choices.map((connection) => {
							const key = connection?.provider ?? "waiting";
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								id: `${id}-${key}`,
								className: "max-w-[75ch] text-copy text-ink-muted",
								children: [!connection && "HQ waits for an eligible Sources connection before sending data. ", reviewDataDisclosure(connection ?? waitingReviewConnection)]
							}, key);
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex w-fit min-w-0 max-w-full flex-col items-end gap-1 justify-self-end",
					children: [
						enabled && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewButton, {
							ref: control,
							label: "Turn off automatic refresh",
							"aria-describedby": `${id}-description ${id}-status`,
							"aria-disabled": change.isPending || void 0,
							onClick: (event) => save(false, event.currentTarget)
						}),
						choices.map((connection) => {
							const key = connection?.provider ?? "waiting";
							return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewButton, {
								ref: choices.length === 1 ? control : void 0,
								label: choices.length > 1 && connection ? `Turn on with ${reviewProviderName(connection.provider)}` : "Turn on automatic refresh",
								"aria-describedby": `${id}-description ${id}-${key} ${id}-status`,
								"aria-disabled": change.isPending || void 0,
								onClick: (event) => save(true, event.currentTarget, connection)
							}, key);
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							ref: statusElement,
							id: `${id}-status`,
							role: result.isError ? "alert" : "status",
							tabIndex: -1,
							className: "max-w-56 text-right text-copy text-ink",
							children: status
						})
					]
				})]
			}),
			change.isError && enabled !== change.variables?.enabled && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "alert",
				className: "text-copy text-danger",
				children: change.error instanceof ApiRequestError && (change.error.code === "refresh_running" || change.error.code === "invalid_input") ? change.error.message : "Couldn’t confirm the automatic refresh setting. Check its status and try again."
			}),
			result.isError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewButton, {
				label: "Try again",
				className: "self-end",
				onClick: () => void result.refetch()
			})
		]
	});
}
// src/client/features/overview/work-review/Section.tsx
function WorkReviewSection() {
	const { filters } = useFilters();
	const timeZone = useBootstrap().data?.timezone;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": "delivery-review-title",
		className: "flex min-w-0 flex-col gap-4",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-w-0",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				id: "delivery-review-title",
				className: "font-display text-title-section text-ink",
				children: "Work Review"
			}), filters && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(ScopeLine, {
				className: "[overflow-wrap:anywhere]",
				children: [
					"PRs: ",
					deliveryScopeLabel(filters),
					" · Sessions: ",
					usageScopeLabel(filters)
				]
			})]
		}), !filters || !timeZone ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "status",
			className: "text-copy text-ink-muted",
			children: "Loading work review…"
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewScope, {
			filters,
			timeZone
		})]
	});
}
function ReviewScope({ filters, timeZone }) {
	const scope = reviewScopeKey(filters);
	const [selection, setSelection] = (0, import_react.useState)({ scope });
	if (selection.scope !== scope) setSelection({ scope });
	const version = selection.scope === scope ? selection.version : void 0;
	const result = useWorkReview(filters, version);
	const account = useReviewAccount();
	const state = result.data;
	const range = formatRange(filters.start, filters.end);
	const connections = account.isError ? [] : availableReviewConnections(account.data);
	const activation = state?.review === null && version === void 0 && !result.isError;
	const noEvidence = version === void 0 && state?.status === "idle" && state.empty;
	const evidenceChanged = version === void 0 && state?.status === "idle" && state.changed;
	const copyButton = (0, import_react.useRef)(null);
	const [copyFeedback, setCopyFeedback] = (0, import_react.useState)(null);
	const [startedScope, setStartedScope] = (0, import_react.useState)();
	if (state?.status === "running" && !state.review && startedScope !== scope) setStartedScope(scope);
	const firstReviewReady = startedScope === scope && Boolean(state?.review) && version === void 0;
	(0, import_react.useLayoutEffect)(() => {
		const button = copyButton.current;
		if (!firstReviewReady || !button) return;
		const doc = button.ownerDocument;
		if (doc.activeElement === doc.body && doc.hasFocus()) button.focus({ preventScroll: true });
	}, [firstReviewReady]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		!activation && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex flex-wrap items-center gap-3 empty:hidden",
					children: (version !== void 0 || (state?.versions.length ?? 0) > 1) && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("label", {
						className: "inline-flex flex-wrap items-center gap-2 text-label font-semibold text-ink",
						children: ["Review version", /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
							value: version ?? "",
							onChange: (event) => setSelection(event.target.value ? {
								scope,
								version: Number(event.target.value)
							} : { scope }),
							className: "rounded-sm border border-control-border bg-surface px-2 py-1 text-copy text-ink max-[719px]:min-h-11",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
								value: "",
								children: "Latest version"
							}), (state?.versions ?? (version === void 0 ? [] : [version])).toSorted((a, b) => b - a).map((number) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("option", {
								value: number,
								children: ["Version ", number]
							}, number))]
						})]
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					ref: setCopyFeedback,
					className: "empty:hidden"
				}),
				state?.status === "failed" && version === void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "alert",
					className: "text-copy text-danger",
					children: state.message ?? "The work review couldn’t be generated. Try again."
				}),
				state?.review && (noEvidence || evidenceChanged) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "status",
					className: "text-copy text-ink-muted",
					children: noEvidence ? reviewEmptyMessage(true, state.message) : state.locked ? "New evidence is available for this closed period." : "New evidence is available for this period."
				}),
				result.isPending && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "status",
					className: "text-copy text-ink-muted",
					children: "Loading work review…"
				}),
				result.isError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-center gap-3",
					role: "alert",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-copy text-danger",
						children: state?.review ? "Couldn’t refresh the work review. Showing the last saved update." : "Couldn’t load the work review."
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewButton, {
						label: "Try again",
						className: "ml-auto",
						onClick: () => void result.refetch()
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewEvidenceCoverage, { coverage: state?.coverage }),
				state?.review ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewReport, {
					review: state.review,
					timeZone,
					headingLevel: 3,
					actions: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [version === void 0 && !result.isError && !noEvidence && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GenerateReview, {
						filters,
						state,
						connections
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CopyReview, {
						review: state.review,
						range,
						actionRef: copyButton,
						feedbackContainer: copyFeedback
					}, state.review.version)] })
				}) : null
			]
		}, scope),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
			"aria-label": activation ? "Generate a work review" : "Work Review accounts",
			className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-start gap-x-4 gap-y-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0 flex-[1_1_16rem] space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							className: "font-display text-title-section text-ink",
							children: activation ? "Generate a work review" : "Work Review accounts"
						}), activation && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-copy text-ink-muted",
							children: [
								"Summarize merged pull requests and local session progress for ",
								range,
								"."
							]
						})]
					}), activation && state && !noEvidence && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "ml-auto flex w-fit min-w-0 max-w-full flex-wrap justify-end gap-2 empty:hidden",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GenerateReview, {
							filters,
							state,
							connections
						})
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewAccount, { result: account }),
				activation && noEvidence && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-copy text-ink-muted",
					role: "status",
					children: reviewEmptyMessage(false, state?.message)
				}),
				activation && state?.status === "failed" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-copy text-danger",
					role: "alert",
					children: state.message ?? "The work review couldn’t be generated. Try again."
				}),
				activation && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewEvidenceCoverage, {
					coverage: state?.coverage,
					headingLevel: 4
				})
			]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewAutomation, {
			account,
			connections
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "status",
			className: "sr-only",
			children: firstReviewReady ? "Work Review ready." : ""
		})
	] });
}
export { WorkReviewSection };
