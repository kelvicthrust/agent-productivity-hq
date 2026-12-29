import { r as __toESM } from "../host/runtime/app/dist/client/assets/rolldown-runtime-SbdDWaPq.js";
import { Q as useQuery, X as useMutation, _ as Dialog, it as require_react, l as useToast, m as Button, nt as useQueryClient, rt as require_jsx_runtime, u as Popover } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
import { b as remoteOrcaHost, d as formatDayLong, g as isOrcaPanel, l as upperFirst, m as Icon, o as formatWhen, s as int } from "./format-RH-vi_g2.js";
import { Ct as captureErrorKind, Dt as useClaudePlanLimitsCheck, Et as useChatgptDisconnect, St as sourceTag, Tt as useCapturePreview, _ as useAddRepo, _t as PageHeader, a as AntigravityLocations, at as StatusTag, b as useRepos, bt as useSources, c as GithubAppGuide, ct as claudePlanPresentation, d as signInCaption, f as useChatgptSignIn, g as problemOf, h as githubRepoAccount, ht as PaseoQuotaCard, i as AntigravityDiscoveryRow, it as accountTag, l as SignInInstructions, lt as limitHasReset, m as useSetupDiscovery, o as RepoPicker, ot as statusAppearance, p as resetSetup, r as isPaseoBrowser, rt as useNow, st as CLAUDE_PLAN_COPY, u as onDataMac, ut as limitPercent, v as useRecheckRepo, vt as useRefresh, wt as useCaptureChange, x as useStopTracking, xt as sourceRefreshFailed, y as useRepoList, yt as useServerRun } from "./index-DK14nJL0.js";
import { t as useBootstrap } from "./bootstrap-B4unPHVR.js";
import { A as ApiRequestError, M as apiSend, O as invalidateServerState, g as SOURCES_COPY, j as apiGet, p as REFRESH_COPY, v as STATUS_TEXT } from "./Buddy-BqwKr58e.js";
import { i as ConnectResponse, r as ConnectPollResponse, s as AccountStatus } from "./accounts-C8SZ3uOu.js";
import { a as ClaudeHooksSwitch, n as clearShown, o as HOOKS_COPY, s as useExactPrompts, t as HQ_HOOKS_PROMPT_KEY } from "./shownOnce-DEhdMAwL.js";
import { i as usageCoverage, n as lastSourceSuccess, r as latestSourceAttempt, t as describeCoverage } from "./coverageGroups-DpBrAjre.js";
// src/client/features/sources/github/anchor.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var GITHUB_TITLE_ID = "src-github-title";
function focusGithubSection() {
	document.getElementById(GITHUB_TITLE_ID)?.focus();
}
// src/client/features/sources/github/copy.ts
var GITHUB_COPY = {
	title: "GitHub",
	loading: "Looking at your GitHub connection…",
	loadFailed: "Couldn’t load your GitHub connection. Reload the page to try again.",
	unavailable: "GitHub sign-in isn’t available in this session.",
	fallback: "Try again in a moment.",
	tag: {
		needsApp: "Setup needed",
		failed: "Connection problem"
	},
	connect: "Connect GitHub",
	connecting: "Connecting…",
	reconnect: "Reconnect",
	disconnect: "Disconnect",
	disconnecting: "Disconnecting…",
	toast: {
		existing: "Using your existing GitHub sign-in.",
		connected: (login) => login ? `GitHub connected as ${login}.` : "GitHub connected.",
		disconnected: "GitHub disconnected. Imported history stays on this machine.",
		clientIdSaved: "Client ID saved.",
		couldNotConnect: (reason) => `Couldn’t connect GitHub. ${reason}`,
		couldNotDisconnect: (reason) => `Couldn’t disconnect GitHub. ${reason}`
	},
	syncLabel: "Merged PR sync",
	clientId: {
		label: "GitHub App client ID",
		placeholder: "Iv…",
		hint: "Copy the Client ID from your GitHub App’s settings page. It isn’t a secret. Never paste a client secret here; this app never asks for one.",
		save: "Save",
		saving: "Saving…",
		saved: "Client ID saved",
		empty: "Paste the Client ID from your GitHub App’s settings page."
	},
	device: {
		heading: "Enter this code on GitHub",
		body: "Open the GitHub page below, sign in if it asks, and type this code. This page keeps checking and finishes on its own.",
		waiting: "Waiting for you to enter the code on GitHub…",
		expires: (when) => `The code expires ${when}.`,
		open: "Open github.com/login/device",
		cancel: "Cancel",
		cancelling: "Cancelling…",
		codeLabel: "Code",
		/** A sign-in is waiting on the server but this page no longer has its code (it was reloaded or left). */
		lost: "A sign-in is waiting for GitHub, but this page no longer has its code. Cancel it, or start again to get a new code.",
		startAgain: "Start again"
	}
};
// src/client/features/sources/github/data.ts
/** The GitHub card and the sync's own source entry, from the query the whole Sources page shares. */
function useGithub() {
	const sources = useSources();
	return {
		sources,
		card: sources.data?.accounts?.find((account) => account.id === "github"),
		sync: sources.data?.sources?.find((source) => source.id === "github")
	};
}
/** What a failed call says, in words; a call that never reached the app gets a plain fallback. */
function messageOf$1(error, fallback) {
	return error instanceof ApiRequestError && error.message !== "" ? error.message : fallback;
}
/** The message the server attached to one field of a 400 (`details.fields.clientId`), else its own sentence. */
function fieldMessageOf(error, field, fallback) {
	if (error instanceof ApiRequestError) {
		const fields = error.details?.["fields"];
		const named = typeof fields === "object" && fields !== null ? fields[field] : void 0;
		if (typeof named === "string" && named !== "") return named;
	}
	return messageOf$1(error, fallback);
}
/** Reads the card (and every number) again; the caller waits for it only when what follows needs the new state. */
var refresh = (client) => invalidateServerState(client).catch(() => void 0);
/** Starts the sign-in: the existing `gh` one answers at once, otherwise a device code to enter on github.com. */
function useConnect() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: () => apiSend("POST", "/api/accounts/github/connect", ConnectResponse, {}),
		onSuccess: () => void refresh(client),
		onError: () => void refresh(client)
	});
}
/** Stops using the sign-in; while a device sign-in runs it is also what cancels it (the poll then says `cancelled`). */
function useDisconnect() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: () => apiSend("POST", "/api/accounts/github/disconnect", AccountStatus, {}),
		onSuccess: () => refresh(client)
	});
}
/** Saves the App's client ID. It is a setting, not a secret; the answer is the card as it reads now. */
function useSaveClientId() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (clientId) => apiSend("PUT", "/api/accounts/github/app", AccountStatus, { clientId }),
		onSuccess: () => refresh(client)
	});
}
var POLL_MS = 2e3;
/**
* The state of the sign-in this page started. The server polls GitHub at GitHub's own interval; this only asks the server how
* it is going, every two seconds, until it is no longer pending (connected, failed, expired or cancelled), or the server no longer
* knows the login id (an error, shown as its sentence).
*/
function useSignInPoll(loginId) {
	return useQuery({
		queryKey: ["github-signin", loginId],
		queryFn: ({ signal }) => apiGet(`/api/accounts/github/connect/${encodeURIComponent(loginId ?? "")}`, ConnectPollResponse, { signal }),
		enabled: loginId !== null,
		staleTime: 0,
		retry: false,
		refetchInterval: (query) => query.state.data !== void 0 && (query.state.data.state ?? "pending") === "pending" ? POLL_MS : false
	});
}
// src/client/features/sources/github/ClientIdField.tsx
var import_jsx_runtime = require_jsx_runtime();
var INPUT$1 = "h-11 min-w-0 flex-[1_1_240px] rounded-sm border border-control-border bg-surface px-3 font-mono text-[16px] text-ink placeholder:text-ink-muted min-[720px]:h-8 min-[720px]:text-copy aria-invalid:border-danger aria-invalid:shadow-[inset_0_0_0_1px_var(--color-danger)]";
function ClientIdField({ saved }) {
	const ids = (0, import_react.useId)();
	const input = (0, import_react.useRef)(null);
	const save = useSaveClientId();
	const [value, setValue] = (0, import_react.useState)("");
	const [problem, setProblem] = (0, import_react.useState)(null);
	const busy = save.isPending;
	function submit(event) {
		event.preventDefault();
		if (busy) return;
		const typed = value.trim();
		if (typed === "") {
			setProblem(GITHUB_COPY.clientId.empty);
			input.current?.focus();
			return;
		}
		setProblem(null);
		save.mutate(typed, {
			onSuccess: () => setValue(""),
			onError: (error) => {
				setProblem(fieldMessageOf(error, "clientId", GITHUB_COPY.fallback));
				input.current?.focus();
			}
		});
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
		noValidate: true,
		onSubmit: submit,
		className: "flex flex-col gap-1.5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-x-3 gap-y-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
					htmlFor: `${ids}-input`,
					className: "text-label font-semibold text-ink",
					children: GITHUB_COPY.clientId.label
				}), saved && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusTag, {
					kind: "ok",
					children: GITHUB_COPY.clientId.saved
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-start gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					ref: input,
					id: `${ids}-input`,
					type: "text",
					autoComplete: "off",
					autoCapitalize: "off",
					spellCheck: false,
					maxLength: 40,
					className: INPUT$1,
					placeholder: GITHUB_COPY.clientId.placeholder,
					value,
					"aria-invalid": problem !== null || void 0,
					"aria-describedby": `${ids}-${problem !== null ? "problem" : "hint"}`,
					onChange: (event) => setValue(event.target.value)
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					type: "submit",
					label: busy ? GITHUB_COPY.clientId.saving : GITHUB_COPY.clientId.save,
					variant: "secondary",
					"aria-busy": busy || void 0,
					"aria-disabled": busy || void 0,
					className: "ml-auto max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70"
				})]
			}),
			problem !== null ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				id: `${ids}-problem`,
				role: "alert",
				className: "flex items-start gap-1.5 text-caption text-danger",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
					name: "error",
					className: "mt-px"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "min-w-0",
					children: problem
				})]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				id: `${ids}-hint`,
				className: "text-caption text-ink-muted",
				children: GITHUB_COPY.clientId.hint
			})
		]
	});
}
// src/client/features/sources/github/DeviceCodePanel.tsx
function DeviceCodePanel({ flow, cancelling, onCancel }) {
	const heading = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => heading.current?.focus(), []);
	const href = flow.verificationUri.startsWith("https://github.com/") ? flow.verificationUri : null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "group",
		"aria-labelledby": `device-${flow.loginId}`,
		className: "flex flex-col gap-3 rounded-md bg-sunken p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
					ref: heading,
					id: `device-${flow.loginId}`,
					tabIndex: -1,
					className: "text-label font-semibold text-ink",
					children: GITHUB_COPY.device.heading
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-caption text-ink-muted",
					children: GITHUB_COPY.device.body
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "flex flex-wrap items-baseline gap-x-3 gap-y-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "text-caption text-ink-muted",
					children: GITHUB_COPY.device.codeLabel
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
					className: "select-all rounded-sm border border-border bg-surface px-3 py-1.5 font-mono text-[20px] font-semibold leading-7 tracking-[0.12em] text-ink",
					children: flow.userCode
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				role: "status",
				className: "flex items-start gap-1.5 text-caption text-ink-muted",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
					name: "spinner",
					className: "mt-px"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "min-w-0",
					children: [GITHUB_COPY.device.waiting, flow.expires && ` ${GITHUB_COPY.device.expires(flow.expires)}`]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap justify-end gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: cancelling ? GITHUB_COPY.device.cancelling : GITHUB_COPY.device.cancel,
					size: "sm",
					variant: "secondary",
					"aria-busy": cancelling || void 0,
					"aria-disabled": cancelling || void 0,
					className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
					onClick: () => {
						if (!cancelling) onCancel();
					}
				}), href && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: GITHUB_COPY.device.open,
					href,
					target: "_blank",
					rel: "noopener noreferrer",
					icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "external" }),
					size: "sm",
					variant: "primary",
					className: "max-[719px]:h-auto max-[719px]:min-h-11 max-[719px]:py-2 max-[719px]:[&_span]:overflow-visible max-[719px]:[&_span]:whitespace-normal max-[719px]:[&_span]:text-clip max-[719px]:[&_span]:text-left"
				})]
			})
		]
	});
}
// src/client/features/sources/github/GithubConnection.tsx
var ROW$2 = "grid grid-cols-[minmax(160px,220px)_minmax(0,1fr)_auto] items-start gap-x-6 gap-y-2 max-[719px]:grid-cols-1";
var BUTTON$3 = "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70";
/** A status tag as short words (it never wraps); the server's longer sentence goes under it as a detail. */
function tagFor$1(card) {
	switch (card.status) {
		case "existing": return {
			kind: "existing",
			text: STATUS_TEXT.existingSignIn
		};
		case "connected": return {
			kind: "connected",
			text: STATUS_TEXT.connected
		};
		case "connecting": return {
			kind: "connecting",
			text: STATUS_TEXT.waitingForSignIn
		};
		case "reconnect": return {
			kind: "reconnect",
			text: STATUS_TEXT.reconnectNeeded
		};
		case "failed":
		case "unavailable": return {
			kind: "failed",
			text: GITHUB_COPY.tag.failed
		};
		case "needsapp": return {
			kind: "notconnected",
			text: GITHUB_COPY.tag.needsApp
		};
		case "notconnected": return {
			kind: "notconnected",
			text: STATUS_TEXT.notConnected
		};
	}
}
function Alert$1({ children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
		role: "alert",
		className: "flex items-start gap-1.5 text-caption text-danger",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
			name: "error",
			className: "mt-px"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "min-w-0",
			children
		})]
	});
}
/** The sync's own line: when it last worked and how the latest attempt went (the same words the "On this machine" rows use). */
function syncLine(sync, when) {
	if (!sync.lastSuccessAt && !sync.lastAttemptAt) return null;
	const lastSuccess = sync.lastSuccessAt ? upperFirst(when(sync.lastSuccessAt)) : "—";
	const attempt = !sync.lastAttemptAt ? null : sync.lastAttemptResult === "failed" ? REFRESH_COPY.failedAttempt(sync.consecutiveFailures ?? 1, when(sync.lastAttemptAt)) : sync.lastAttemptResult === "partial" ? REFRESH_COPY.attemptPartial : REFRESH_COPY.attemptSucceeded;
	return `${GITHUB_COPY.syncLabel}: ${REFRESH_COPY.lastSuccess(lastSuccess)}${attempt ? ` · ${REFRESH_COPY.latestAttempt(attempt)}` : ""}`;
}
function GithubConnection() {
	const toast = useToast();
	const client = useQueryClient();
	const { sources, card, sync } = useGithub();
	const bootstrap = useBootstrap().data;
	const connect = useConnect();
	const disconnect = useDisconnect();
	const title = (0, import_react.useRef)(null);
	/** The device sign-in this page started. */
	const [flow, setFlow] = (0, import_react.useState)(null);
	/** Why the last Connect did not start a sign-in. */
	const [problem, setProblem] = (0, import_react.useState)(null);
	/** Set when a press is about to take the focused button away; the Connect button that replaces it takes the focus. */
	const wantConnectFocus = (0, import_react.useRef)(false);
	const poll = useSignInPoll(flow?.loginId ?? null);
	const pollState = flow === null ? null : poll.isError ? "error" : poll.data?.state ?? "pending";
	const outcome = pollState === null || pollState === "pending" ? null : pollState;
	const endedMessage = outcome === "error" ? messageOf$1(poll.error, GITHUB_COPY.fallback) : outcome === "failed" || outcome === "expired" || outcome === "cancelled" ? poll.data?.message ?? GITHUB_COPY.fallback : null;
	const connectedLogin = poll.data?.account?.login;
	const announced = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		if (flow === null || outcome === null || announced.current === flow.loginId) return;
		announced.current = flow.loginId;
		invalidateServerState(client).catch(() => void 0);
		if (outcome === "connected") toast({ body: GITHUB_COPY.toast.connected(connectedLogin) });
		if (document.activeElement === null || document.activeElement === document.body) title.current?.focus();
	}, [
		flow,
		outcome,
		connectedLogin,
		client,
		toast
	]);
	const when = (instant) => formatWhen(instant, bootstrap ? {
		timeZone: bootstrap.timezone,
		today: bootstrap.today
	} : {});
	function started(answer) {
		if (answer.mode === "existing") toast({ body: GITHUB_COPY.toast.existing });
		else if (answer.mode === "device" && answer.loginId && answer.userCode && answer.verificationUri) setFlow({
			loginId: answer.loginId,
			userCode: answer.userCode,
			verificationUri: answer.verificationUri,
			expires: answer.expiresAt ? when(answer.expiresAt) : null
		});
		else setProblem(GITHUB_COPY.fallback);
	}
	function connectNow() {
		if (connect.isPending) return;
		setProblem(null);
		setFlow(null);
		connect.mutate(void 0, {
			onSuccess: started,
			onError: (error) => setProblem(messageOf$1(error, GITHUB_COPY.fallback))
		});
	}
	/** Stops a running sign-in. It is the same route as Disconnect, and the server says "cancelled" to the next poll. */
	function cancelSignIn() {
		if (disconnect.isPending) return;
		wantConnectFocus.current = true;
		disconnect.mutate(void 0, {
			onSuccess: () => setFlow(null),
			onError: (error) => {
				wantConnectFocus.current = false;
				toast({
					body: GITHUB_COPY.toast.couldNotDisconnect(messageOf$1(error, GITHUB_COPY.fallback)),
					type: "error",
					isAutoHide: true
				});
			}
		});
	}
	function disconnectNow() {
		if (disconnect.isPending) return;
		wantConnectFocus.current = true;
		disconnect.mutate(void 0, {
			onSuccess: () => {
				setFlow(null);
				toast({ body: GITHUB_COPY.toast.disconnected });
			},
			onError: (error) => {
				wantConnectFocus.current = false;
				toast({
					body: GITHUB_COPY.toast.couldNotDisconnect(messageOf$1(error, GITHUB_COPY.fallback)),
					type: "error",
					isAutoHide: true
				});
			}
		});
	}
	const connectRef = (element) => {
		if (element && wantConnectFocus.current) {
			wantConnectFocus.current = false;
			element.focus();
		}
	};
	const signingIn = card?.status === "connecting";
	const showPanel = flow !== null && pollState === "pending";
	const usingIt = card?.status === "existing" || card?.status === "connected";
	const showSetup = card !== void 0 && !usingIt && !signingIn && !showPanel;
	let named = false;
	let body;
	if (sources.isError) body = /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		role: "alert",
		className: "text-copy text-danger",
		children: GITHUB_COPY.loadFailed
	});
	else if (!sources.data) body = /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		role: "status",
		className: "text-copy text-ink-muted",
		children: GITHUB_COPY.loading
	});
	else if (!card) body = /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-copy text-ink-muted",
		children: GITHUB_COPY.unavailable
	});
	else {
		named = true;
		const tag = tagFor$1(card);
		const sentence = card.statusText && card.statusText !== tag.text ? card.statusText : null;
		const syncText = sync ? syncLine(sync, when) : null;
		const connectLabel = card.status === "reconnect" ? GITHUB_COPY.reconnect : GITHUB_COPY.connect;
		body = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: ROW$2,
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex min-w-0 flex-col gap-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							ref: title,
							id: GITHUB_TITLE_ID,
							tabIndex: -1,
							className: "m-0 text-copy font-bold text-ink",
							children: card.name
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							"aria-live": "polite",
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusTag, {
								kind: tag.kind,
								children: tag.text
							})
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex min-w-0 flex-col gap-1 text-caption text-ink-muted",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: SOURCES_COPY.accounts.purpose.github }),
							sentence && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: card.status === "failed" ? "text-danger" : void 0,
								children: sentence
							}),
							card.login && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: SOURCES_COPY.accounts.identity(card.login) }),
							syncText && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: syncText }),
							sync?.message && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: sourceRefreshFailed(sync) ? "text-danger" : void 0,
								children: sync.message
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap justify-end gap-2 max-[719px]:justify-start",
						children: usingIt ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							label: disconnect.isPending ? GITHUB_COPY.disconnecting : GITHUB_COPY.disconnect,
							size: "sm",
							variant: "secondary",
							"aria-busy": disconnect.isPending || void 0,
							"aria-disabled": disconnect.isPending || void 0,
							className: BUTTON$3,
							onClick: disconnectNow
						}) : !signingIn && !showPanel && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							ref: connectRef,
							label: connect.isPending ? GITHUB_COPY.connecting : connectLabel,
							icon: connect.isPending ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "spinner" }) : void 0,
							size: "sm",
							variant: "primary",
							"aria-busy": connect.isPending || void 0,
							"aria-disabled": connect.isPending || void 0,
							className: BUTTON$3,
							onClick: connectNow
						})
					})
				]
			}),
			problem !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert$1, { children: problem }),
			endedMessage !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert$1, { children: endedMessage }),
			showPanel && flow && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeviceCodePanel, {
				flow,
				cancelling: disconnect.isPending,
				onCancel: cancelSignIn
			}),
			signingIn && !showPanel && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				role: "group",
				"aria-label": STATUS_TEXT.waitingForSignIn,
				className: "flex flex-col gap-3 rounded-md bg-sunken p-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-caption text-ink",
					children: GITHUB_COPY.device.lost
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap justify-end gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: GITHUB_COPY.device.cancel,
						size: "sm",
						variant: "secondary",
						"aria-busy": disconnect.isPending || void 0,
						"aria-disabled": disconnect.isPending || void 0,
						className: BUTTON$3,
						onClick: cancelSignIn
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: connect.isPending ? GITHUB_COPY.connecting : GITHUB_COPY.device.startAgain,
						size: "sm",
						variant: "primary",
						"aria-busy": connect.isPending || void 0,
						"aria-disabled": connect.isPending || void 0,
						className: BUTTON$3,
						onClick: connectNow
					})]
				})]
			}),
			showSetup && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-3 rounded-md bg-sunken p-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("details", {
					open: !card.appClientIdSaved,
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("summary", {
						className: "cursor-pointer text-label font-semibold text-ink",
						children: "Register your GitHub App (one time)"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "mt-3",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GithubAppGuide, {})
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClientIdField, { saved: card.appClientIdSaved === true })]
			})
		] });
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
		className: "m-0 list-none border-b border-border pb-3 first:pt-0 last:border-b-0 last:pb-0",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
			"aria-labelledby": GITHUB_TITLE_ID,
			className: "flex min-w-0 flex-col gap-3",
			children: [!named && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
				ref: title,
				id: "src-github-title",
				tabIndex: -1,
				className: "m-0 text-copy font-bold text-ink",
				children: GITHUB_COPY.title
			}), body]
		})
	});
}
// src/client/features/sources/accounts/copy.ts
var ACCOUNTS_COPY = {
	loading: "Looking at your accounts…",
	loadFailed: "Couldn’t load your accounts. Reload the page to try again.",
	fallback: "Try again in a moment.",
	chatgpt: {
		name: "ChatGPT",
		connecting: "Connecting…",
		disconnecting: "Disconnecting…",
		cancel: "Cancel",
		cancelling: "Cancelling…",
		startAgain: "Start again",
		/**
		* The disclosure beside the Connect button (owner choice P4; design-to-code › "ChatGPT connect disclosure"): the dashboard
		* starts Codex's own sign-in, and a Codex that was signed out is signed in by it, on this computer, not only in the dashboard.
		*/
		signInCaption: "This signs Codex in on this computer too.",
		waiting: {
			heading: "Finish signing in to ChatGPT",
			body: "The sign-in page opens in a new tab. When you finish there, this page picks it up.",
			open: "Open the ChatGPT sign-in page",
			/** The sign-in is running on the server but this page did not start it (a reload, or another tab). */
			lost: "A ChatGPT sign-in is waiting, but this page has no sign-in page to show for it. Cancel it, or start again to open a new one.",
			expires: (when) => `The sign-in is open until ${when}.`
		},
		toast: {
			existing: "Using your existing Codex sign-in.",
			connected: "ChatGPT connected. Usage report updated.",
			disconnected: "ChatGPT disconnected. Codex stays signed in, and what was imported stays on this machine.",
			couldNotConnect: (reason) => `Couldn’t connect ChatGPT. ${reason}`,
			couldNotDisconnect: (reason) => `Couldn’t disconnect ChatGPT. ${reason}`
		}
	},
	claude: {
		title: "Claude plan limits",
		check: "Show Claude plan limits",
		checkAgain: "Check again",
		checking: "Checking…",
		checkFailed: "Agent Productivity HQ couldn’t complete the plan limits check. Try again.",
		window: "Window",
		legacyHook: "Agent Productivity HQ found a legacy status-line hook. Review the steps to remove it.",
		recordUnreadable: "Agent Productivity HQ couldn’t read its saved Claude status-line record.",
		remove: "Remove old status line",
		close: "Close",
		saving: "Working…",
		removed: "Legacy Claude status-line hook removed."
	},
	preview: {
		heading: "Make and verify the Claude capture removal",
		intro: "Remove the capture hook from the listed settings, save your changes, then verify removal here.",
		button: "Verify removal",
		loading: "Reading your Claude Code settings…",
		retry: "Read settings again",
		file: "Settings file",
		resolvedFile: "Resolved file",
		current: "Status line now",
		restore: "Previous statusLine value",
		removeKey: "Remove the statusLine key.",
		alreadyRemoved: "This file no longer references the capture hook. Keep your current settings.",
		none: "None",
		refusal: {
			conflict: "Review the settings and try again.",
			unreadable: "Fix or restore the file, then try again."
		}
	}
};
// src/client/features/sources/accounts/data.ts
/** The ChatGPT and Claude cards, from the sources query the page already holds. GitHub has its own section. */
function useAccounts() {
	const sources = useSources();
	const find = (id) => sources.data?.accounts?.find((account) => account.id === id);
	return {
		sources,
		chatgpt: find("chatgpt"),
		claude: find("claude")
	};
}
/** What a failed call says, in words; a call that never reached the app gets the plain fallback. */
function messageOf(error, fallback) {
	return error instanceof ApiRequestError && error.message !== "" ? error.message : fallback;
}
// src/client/features/sources/accounts/parts.tsx
/** One account: name and status, details, actions. The three columns stack on a phone. */
var ROW$1 = "grid grid-cols-[minmax(160px,220px)_minmax(0,1fr)_auto] items-start gap-x-6 gap-y-2 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0 max-[719px]:grid-cols-1";
/** A press target of 44px on a phone, and a busy button that keeps the focus (aria-disabled, not `disabled`). */
var BUTTON$2 = "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70";
function Alert({ children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
		role: "alert",
		className: "col-span-full flex items-start gap-1.5 text-caption text-danger",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
			name: "error",
			className: "mt-px"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "min-w-0",
			children
		})]
	});
}
// src/client/features/sources/accounts/ChatgptRow.tsx
function SignInPanel({ flow, code, lost, cancelling, starting, onCancel, onStartAgain }) {
	const copy = ACCOUNTS_COPY.chatgpt;
	const headingId = (0, import_react.useId)();
	const heading = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => heading.current?.focus(), []);
	const href = flow?.authUrl;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "group",
		"aria-labelledby": headingId,
		className: "col-span-full flex flex-col gap-3 rounded-md bg-sunken p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
					ref: heading,
					id: headingId,
					tabIndex: -1,
					className: "text-label font-semibold text-ink",
					children: copy.waiting.heading
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SignInInstructions, {
					waiting: copy.waiting,
					id: `${headingId}-instructions`,
					code,
					lost
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				role: "status",
				className: "flex items-start gap-1.5 text-caption text-ink-muted",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
					name: "spinner",
					className: "mt-px"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "min-w-0",
					children: [STATUS_TEXT.waitingForSignIn, flow?.expires && ` ${copy.waiting.expires(flow.expires)}`]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap justify-end gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: cancelling ? copy.cancelling : copy.cancel,
					size: "sm",
					variant: "secondary",
					"aria-busy": cancelling || void 0,
					"aria-disabled": cancelling || void 0,
					className: BUTTON$2,
					onClick: () => {
						if (!cancelling) onCancel();
					}
				}), lost ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: starting ? copy.connecting : copy.startAgain,
					"aria-describedby": remoteOrcaHost() ? `${headingId}-instructions` : void 0,
					size: "sm",
					variant: "primary",
					"aria-busy": starting || void 0,
					"aria-disabled": starting || void 0,
					className: BUTTON$2,
					onClick: () => {
						if (!starting) onStartAgain();
					}
				}) : href && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: copy.waiting.open,
					href,
					target: "_blank",
					rel: "noopener noreferrer",
					icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "external" }),
					size: "sm",
					variant: "primary",
					className: "max-[719px]:h-auto max-[719px]:min-h-11 max-[719px]:py-2 max-[719px]:[&_span]:overflow-visible max-[719px]:[&_span]:whitespace-normal max-[719px]:[&_span]:text-clip max-[719px]:[&_span]:text-left"
				})]
			})
		]
	});
}
function ChatgptRow({ card }) {
	const copy = ACCOUNTS_COPY.chatgpt;
	const toast = useToast();
	const client = useQueryClient();
	const host = remoteOrcaHost();
	const disconnect = useChatgptDisconnect();
	const captionId = (0, import_react.useId)();
	const { flow, lost, code, poll, pollState, outcome, problem, connecting, connectNow, clearFlow } = useChatgptSignIn(ACCOUNTS_COPY.fallback, () => toast({ body: host ? `Using the existing Codex sign-in on ${host}.` : copy.toast.existing }));
	/** Set when a press is about to take the focused button away: which button replaces it, so that one takes the focus. */
	const wantFocus = (0, import_react.useRef)(null);
	const endedMessage = outcome === "error" ? messageOf(poll.error, ACCOUNTS_COPY.fallback) : outcome === "failed" || outcome === "expired" || outcome === "cancelled" ? poll.data?.message ?? ACCOUNTS_COPY.fallback : null;
	const announced = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		if (flow === null || outcome === null || announced.current === flow.loginId) return;
		announced.current = flow.loginId;
		invalidateServerState(client).catch(() => void 0);
		if (outcome === "connected") toast({ body: copy.toast.connected });
		if (document.activeElement === null || document.activeElement === document.body) wantFocus.current = outcome === "connected" ? "disconnect" : "connect";
	}, [
		flow,
		outcome,
		client,
		toast,
		copy.toast.connected
	]);
	function disconnectNow(announce) {
		if (disconnect.isPending) return;
		wantFocus.current = "connect";
		disconnect.mutate(void 0, {
			onSuccess: () => {
				clearFlow();
				if (announce) toast({ body: onDataMac(copy.toast.disconnected) });
			},
			onError: (error) => {
				wantFocus.current = null;
				toast({
					body: copy.toast.couldNotDisconnect(messageOf(error, ACCOUNTS_COPY.fallback)),
					type: "error",
					isAutoHide: true
				});
			}
		});
	}
	const focusIfWanted = (which) => (element) => {
		if (element && wantFocus.current === which) {
			wantFocus.current = null;
			element.focus();
		}
	};
	const tag = accountTag(card.status);
	const sentence = card.status !== "existing" && card.statusText && card.statusText !== tag.text ? card.statusText : null;
	const showPanel = card.status === "connecting" || flow !== null && pollState === "pending";
	const usingIt = card.status === "existing" || card.status === "connected" || card.status === "failed";
	const canConnect = card.status === "notconnected" || card.status === "reconnect";
	const connectLabel = card.status === "reconnect" ? SOURCES_COPY.accounts.reconnect : SOURCES_COPY.accounts.connect(copy.name);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: ROW$1,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
					className: "text-copy font-bold text-ink",
					children: card.name
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					"aria-live": "polite",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusTag, {
						kind: tag.kind,
						children: tag.text
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-col gap-1 text-caption text-ink-muted",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: SOURCES_COPY.accounts.purpose.chatgpt }),
					sentence && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: sentence }),
					card.status === "notconnected" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: SOURCES_COPY.accounts.noReport })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col items-end gap-1.5 max-[719px]:items-start",
				children: [usingIt && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					ref: focusIfWanted("disconnect"),
					label: disconnect.isPending ? copy.disconnecting : SOURCES_COPY.accounts.disconnect,
					size: "sm",
					variant: "secondary",
					"aria-busy": disconnect.isPending || void 0,
					"aria-disabled": disconnect.isPending || void 0,
					className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
					onClick: () => disconnectNow(true)
				}), canConnect && !showPanel && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					ref: focusIfWanted("connect"),
					label: connecting ? copy.connecting : connectLabel,
					icon: connecting ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "spinner" }) : void 0,
					size: "sm",
					variant: "primary",
					"aria-describedby": captionId,
					"aria-busy": connecting || void 0,
					"aria-disabled": connecting || void 0,
					className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
					onClick: connectNow
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					id: captionId,
					className: "max-w-[26ch] wrap-anywhere text-right text-caption text-ink-muted max-[719px]:text-left",
					children: signInCaption(copy.signInCaption)
				})] })]
			}),
			problem !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert, { children: problem }),
			endedMessage !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert, { children: endedMessage }),
			showPanel && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SignInPanel, {
				flow: lost ? null : flow,
				code,
				lost,
				cancelling: disconnect.isPending,
				starting: connecting,
				onCancel: () => disconnectNow(false),
				onStartAgain: connectNow
			})
		]
	});
}
// src/client/features/sources/accounts/CapturePanel.tsx
var COPY$2 = ACCOUNTS_COPY.preview;
/** A refusal in words: the server's own sentence, and what the owner can do about it. */
function refusalOf(error, fallback) {
	const kind = captureErrorKind(error);
	return {
		kind,
		message: messageOf(error, fallback),
		hint: kind === "other" ? null : COPY$2.refusal[kind]
	};
}
/** A `statusLine` object as the settings file spells it. */
function Json({ label, value }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("pre", {
		"aria-label": label,
		className: "m-0 rounded-sm border border-border bg-surface p-3 font-mono text-caption whitespace-pre-wrap text-ink [overflow-wrap:anywhere]",
		children: value === null ? COPY$2.none : JSON.stringify(value, null, 2)
	});
}
function Field({ label, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-w-0 flex-col gap-1",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
			className: "text-caption font-semibold text-ink",
			children: label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
			className: "m-0 min-w-0 text-caption text-ink-muted",
			children
		})]
	});
}
function CapturePanel({ pending, refusal, onClose, onSubmit }) {
	const headingId = (0, import_react.useId)();
	const heading = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => heading.current?.focus(), []);
	const preview = useCapturePreview();
	const data = preview.data;
	const previewRefusal = preview.isError ? refusalOf(preview.error, ACCOUNTS_COPY.fallback) : null;
	const ready = !pending && !preview.isFetching;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "group",
		"aria-labelledby": headingId,
		className: "col-span-full flex flex-col gap-3 rounded-md bg-sunken p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
					ref: heading,
					id: headingId,
					tabIndex: -1,
					className: "text-label font-semibold text-ink",
					children: COPY$2.heading
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-caption text-ink-muted",
					children: COPY$2.intro
				})]
			}),
			previewRefusal ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert, { children: previewRefusal.message }), previewRefusal.hint && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: previewRefusal.hint
			})] }) : data === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				role: "status",
				className: "flex items-center gap-1.5 text-caption text-ink-muted",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "spinner" }), COPY$2.loading]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				"aria-busy": preview.isFetching || void 0,
				className: "flex flex-col gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dl", {
					className: "m-0 flex flex-col gap-3",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: COPY$2.file,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
							className: "font-mono text-ink [overflow-wrap:anywhere]",
							children: data.settingsPath
						})
					})
				}), data.files.map((file) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
						className: "m-0 flex flex-col gap-3",
						children: [
							file.path !== data.settingsPath && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
								label: COPY$2.resolvedFile,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
									className: "font-mono text-ink [overflow-wrap:anywhere]",
									children: file.path
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
								label: COPY$2.current,
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Json, {
									label: COPY$2.current,
									value: file.current
								})
							}),
							file.hookReferenced && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
								label: COPY$2.restore,
								children: file.next === null ? COPY$2.removeKey : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Json, {
									label: COPY$2.restore,
									value: file.next
								})
							})
						]
					}), !file.hookReferenced && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-caption text-ink-muted",
						children: COPY$2.alreadyRemoved
					})]
				}, file.path))]
			}),
			refusal !== null && refusal.message !== previewRefusal?.message && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert, { children: refusal.message }), refusal.hint && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: refusal.hint
			})] }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap justify-end gap-2",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: ACCOUNTS_COPY.claude.close,
						size: "sm",
						variant: "secondary",
						className: BUTTON$2,
						"aria-disabled": pending || void 0,
						onClick: onClose
					}),
					previewRefusal && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: COPY$2.retry,
						size: "sm",
						variant: "secondary",
						className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
						"aria-disabled": pending || preview.isFetching || void 0,
						onClick: () => {
							if (!pending && !preview.isFetching) preview.refetch();
						}
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: pending ? ACCOUNTS_COPY.claude.saving : COPY$2.button,
						size: "sm",
						variant: "primary",
						"aria-busy": pending || void 0,
						"aria-disabled": !ready || void 0,
						className: BUTTON$2,
						onClick: () => {
							if (ready) onSubmit();
						}
					})
				]
			})
		]
	});
}
// src/client/features/sources/accounts/ClaudeRow.tsx
var COPY$1 = ACCOUNTS_COPY.claude;
function ClaudeRow({ card, removalOnly = false }) {
	const toast = useToast();
	const bootstrap = useBootstrap().data;
	const check = useClaudePlanLimitsCheck();
	const removal = useCaptureChange();
	const [open, setOpen] = (0, import_react.useState)(false);
	const checkButton = (0, import_react.useRef)(null);
	const removalButton = (0, import_react.useRef)(null);
	const usageLink = (0, import_react.useRef)(null);
	const checkable = !removalOnly && card.reason !== "check_unavailable";
	const plan = card.planLimits;
	const retryAt = plan?.retryAt ?? null;
	const now = useNow(retryAt);
	const coolingDown = retryAt !== null && Date.parse(retryAt) > now;
	const report = plan?.report;
	const status = claudePlanPresentation(card);
	const health = card.captureHealth;
	const when = (instant) => formatWhen(instant, bootstrap ? {
		timeZone: bootstrap.timezone,
		today: bootstrap.today
	} : {});
	const guidance = coolingDown ? CLAUDE_PLAN_COPY.activeCooldown(when(retryAt)) : status.guidance;
	function closePreview(removed = false) {
		setOpen(false);
		removal.reset();
		(removed ? checkButton.current ?? usageLink.current : removalButton.current)?.focus();
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: ROW$1,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
					className: "text-copy font-bold text-ink",
					children: COPY$1.title
				}), !removalOnly && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					role: "status",
					children: check.isPending ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusTag, {
						kind: "checking",
						children: COPY$1.checking
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusTag, {
						kind: status.kind,
						children: status.text
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-col gap-1 text-caption text-ink-muted",
				children: [
					checkable && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						id: "claude-plan-check-description",
						children: report?.provenance === "claude_code_oauth" ? SOURCES_COPY.accounts.claudeRefresh : SOURCES_COPY.accounts.purpose.claude
					}),
					!removalOnly && plan?.lastCheckedAt && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: CLAUDE_PLAN_COPY.lastChecked(when(plan.lastCheckedAt)) }),
					!removalOnly && report && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "m-0 flex list-none flex-col gap-1 p-0",
						children: report.rateLimits?.map((limit) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
								className: "font-semibold text-ink",
								children: limit.label ?? COPY$1.window
							}),
							" · ",
							limitHasReset(limit, now) ? CLAUDE_PLAN_COPY.hasReset : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
								limitPercent(limit),
								"% used",
								limit.resetsAt && ` · resets ${when(limit.resetsAt)}`
							] })
						] }, limit.limitId))
					}), report.provenance === "claude_statusline" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: CLAUDE_PLAN_COPY.legacyReport(when(report.refreshedAt)) }) : report.stale && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: CLAUDE_PLAN_COPY.staleReport(when(report.refreshedAt)) })] }),
					!removalOnly && (check.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert, { children: COPY$1.checkFailed }) : guidance && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert, { children: guidance })),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
						ref: usageLink,
						href: "https://claude.ai/settings/usage",
						target: "_blank",
						rel: "noopener noreferrer",
						className: "inline-flex w-fit items-center text-action underline max-[719px]:min-h-11",
						children: "View usage on Claude.ai"
					}),
					health?.recorded && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: COPY$1.legacyHook }),
					health?.state === "state_unreadable" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: COPY$1.recordUnreadable })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap justify-end gap-2 max-[719px]:justify-start",
				children: [checkable && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					ref: checkButton,
					label: plan?.lastCheckedAt ? COPY$1.checkAgain : COPY$1.check,
					size: "sm",
					variant: "secondary",
					className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
					"aria-describedby": "claude-plan-check-description",
					"aria-busy": check.isPending || void 0,
					"aria-disabled": check.isPending || coolingDown || void 0,
					onClick: () => {
						if (!check.isPending && !coolingDown) check.mutate();
					}
				}), health?.recorded && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					ref: removalButton,
					label: COPY$1.remove,
					size: "sm",
					variant: "secondary",
					className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
					"aria-expanded": open,
					"aria-disabled": removal.isPending || void 0,
					onClick: () => {
						if (removal.isPending) return;
						removal.reset();
						setOpen(true);
					}
				})]
			}),
			open && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CapturePanel, {
				pending: removal.isPending,
				refusal: removal.isError ? refusalOf(removal.error, ACCOUNTS_COPY.fallback) : null,
				onClose: () => {
					if (!removal.isPending) closePreview();
				},
				onSubmit: () => {
					if (removal.isPending) return;
					removal.mutate({ action: "verify_remove" }, { onSuccess: () => {
						closePreview(true);
						toast({ body: COPY$1.removed });
					} });
				}
			})
		]
	});
}
// src/client/features/sources/accounts/index.tsx
function AccountsSection() {
	const { sources, chatgpt, claude } = useAccounts();
	const { card: github } = useGithub();
	const bootstrap = useBootstrap().data;
	const removalOnly = bootstrap?.paseoManaged === true || isOrcaPanel();
	if (sources.data && !chatgpt && !claude && !github) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": "src-accounts-title",
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-w-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					id: "src-accounts-title",
					className: "font-display text-title-section text-ink",
					children: SOURCES_COPY.accounts.title
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-0.5 text-caption text-ink-muted",
					children: SOURCES_COPY.accounts.scope
				})]
			}),
			sources.isError && !sources.data ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "alert",
				className: "text-copy text-danger",
				children: ACCOUNTS_COPY.loadFailed
			}) : !sources.data ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "text-copy text-ink-muted",
				children: ACCOUNTS_COPY.loading
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
				className: "m-0 flex list-none flex-col p-0",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(GithubConnection, {}),
					chatgpt && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChatgptRow, { card: chatgpt }),
					claude && !isPaseoBrowser() && bootstrap && (!removalOnly || claude.captureHealth?.recorded) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClaudeRow, {
						card: claude,
						removalOnly
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: SOURCES_COPY.accounts.footnote
			})
		]
	});
}
// src/client/features/sources/DataKept.tsx
function DataKept() {
	const copy = SOURCES_COPY.dataKept;
	const { claude } = useAccounts();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": "src-data-title",
		className: "flex min-w-0 flex-col gap-2 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-w-0",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				id: "src-data-title",
				className: "font-display text-title-section text-ink",
				children: copy.title
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-0.5 text-caption text-ink-muted",
				children: copy.scope
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "max-w-[75ch] text-copy text-ink",
			children: [copy.body, !isOrcaPanel() && claude?.reason !== "check_unavailable" && " " + copy.claudePlan]
		})]
	});
}
// src/client/features/sources/HqHooks.tsx
var HEADING_ID = "src-hq-hooks-title";
function HqHooks() {
	const state = useExactPrompts();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": HEADING_ID,
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-w-0",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				id: HEADING_ID,
				className: "font-display text-title-section text-ink",
				children: HOOKS_COPY.heading
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-0.5 text-caption text-ink-muted",
				children: HOOKS_COPY.scope
			})]
		}), state.data !== void 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClaudeHooksSwitch, {
			state: state.data,
			quickToggle: true
		}) : state.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "alert",
			className: "text-copy text-danger",
			children: HOOKS_COPY.stateFailed
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "status",
			className: "text-copy text-ink-muted",
			children: HOOKS_COPY.stateLoading
		})]
	});
}
// src/client/features/sources/ResetApp.tsx
var copy = SOURCES_COPY.reset;
var BUTTON$1 = "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70";
function ResetApp() {
	const [open, setOpen] = (0, import_react.useState)(false);
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)();
	const inFlight = (0, import_react.useRef)(false);
	function close() {
		if (inFlight.current) return;
		setError(void 0);
		setOpen(false);
	}
	async function confirm() {
		if (inFlight.current) return;
		inFlight.current = true;
		setBusy(true);
		setError(void 0);
		try {
			await resetSetup();
		} catch (error) {
			setError(error instanceof ApiRequestError && error.message ? error.message : copy.failed);
			inFlight.current = false;
			setBusy(false);
			return;
		}
		clearShown(HQ_HOOKS_PROMPT_KEY);
		if (isOrcaPanel()) window.location.reload();
		else window.location.replace("/setup");
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": "src-reset-title",
		className: "flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-w-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					id: "src-reset-title",
					className: "font-display text-title-section text-ink",
					children: copy.title
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-0.5 text-caption text-ink-muted",
					children: copy.scope
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: copy.open,
				size: "sm",
				variant: "destructive",
				className: BUTTON$1,
				onClick: (event) => {
					event.currentTarget.focus();
					setOpen(true);
				}
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Dialog, {
				isOpen: open,
				onOpenChange: (next) => !next && close(),
				purpose: "form",
				role: "alertdialog",
				"aria-labelledby": "src-reset-confirm-title",
				"aria-describedby": "src-reset-confirm-description",
				width: 480,
				children: open && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex min-h-0 flex-1 flex-col gap-3",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
							id: "src-reset-confirm-title",
							className: "font-display text-title-section text-ink",
							children: copy.confirmTitle
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex min-h-0 flex-col gap-2 overflow-y-auto text-copy",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								id: "src-reset-confirm-description",
								className: "flex flex-col gap-2 text-ink",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: copy.removes }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: copy.keeps })]
							}), error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								role: "alert",
								className: "text-danger",
								children: error
							})]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "flex shrink-0 flex-wrap justify-end gap-2",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								label: copy.cancel,
								size: "sm",
								variant: "secondary",
								className: BUTTON$1,
								"aria-disabled": busy || void 0,
								onClick: close,
								"data-autofocus": true
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								label: busy ? copy.pending : copy.confirm,
								size: "sm",
								variant: "destructive",
								className: `${BUTTON$1} bg-danger text-on-action shadow-press hover:bg-danger-hover`,
								"aria-busy": busy || void 0,
								"aria-disabled": busy || void 0,
								onClick: confirm
							})]
						})
					]
				})
			})
		]
	});
}
// src/client/features/sources/SourceCoverage.tsx
function SourceCoverage() {
	const [open, setOpen] = (0, import_react.useState)(false);
	const id = (0, import_react.useId)();
	const sources = useSources();
	const repos = useRepos();
	const bootstrap = useBootstrap().data;
	const data = sources.data;
	const summary = data && repos.data && bootstrap ? describeCoverage({
		...usageCoverage(data.sources ?? [], repos.data),
		accounts: data.accounts ?? []
	}, data.chatgptCoverage ? [{
		account: "chatgpt",
		...data.chatgptCoverage
	}] : [], {
		today: bootstrap.today,
		timeZone: bootstrap.timezone
	}) : null;
	const statuses = data?.sources ?? [];
	const lastFailed = latestSourceAttempt(statuses.filter(sourceRefreshFailed));
	const lastSuccess = lastSourceSuccess(statuses);
	const laterFailure = lastFailed && (!lastSuccess || Date.parse(lastFailed) > Date.parse(lastSuccess)) && bootstrap ? formatWhen(lastFailed, {
		today: bootstrap.today,
		timeZone: bootstrap.timezone
	}) : null;
	const attention = summary?.groups.some((group) => group.items.some((item) => [
		"warn",
		"failed",
		"denied",
		"stale",
		"partial",
		"reconnect"
	].includes(item.state)));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-label": "Source coverage",
		className: "min-w-0 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
			className: "flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "hidden font-display text-title-section text-ink min-[720px]:block",
					children: "Source coverage"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					"aria-controls": id,
					"aria-expanded": open,
					onClick: () => setOpen(!open),
					className: "flex min-h-11 w-full items-center gap-2 text-left min-[720px]:hidden",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "grow font-display text-title-section text-ink",
							children: "Source coverage"
						}),
						attention && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "text-caption text-warning",
							children: "Needs attention"
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: open ? "chevronDown" : "chevronRight" })
					]
				}),
				summary && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap gap-x-3 text-caption text-ink-muted",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: summary.refreshed ?? "No successful refresh yet" }), laterFailure && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: ["Last failed attempt ", laterFailure] })]
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			id,
			className: `${open ? "grid" : "hidden"} mt-3 gap-4 border-t border-border pt-3 min-[720px]:grid min-[720px]:grid-cols-3`,
			children: !summary ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "col-span-full text-copy text-ink-muted",
				children: sources.isError || repos.isError ? "Couldn’t load source coverage." : "Loading source coverage…"
			}) : summary.groups.map((group) => {
				const label = group.id === "machine" ? "On this machine" : group.label;
				return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					role: "group",
					"aria-label": label,
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
						className: "mb-2 text-label font-semibold text-ink-muted",
						children: label
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dl", {
						className: "grid gap-2",
						children: group.items.map((item) => {
							const { icon, toneClass } = statusAppearance(item.state);
							const text = item.text.startsWith("since ") ? "History " + item.text : upperFirst(item.text);
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "grid grid-cols-[auto_minmax(0,1fr)] gap-x-2",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dt", {
									className: "col-span-2 grid grid-cols-subgrid items-center text-copy font-semibold text-ink",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
										className: toneClass,
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: icon })
									}), item.name]
								}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
									className: "col-start-2 text-copy text-ink-muted",
									children: text
								})]
							}, item.name);
						})
					})]
				}, group.id);
			})
		})]
	});
}
// src/client/features/sources/LocalSources.tsx
/** What the primary button is called, and whether it is the row's one prominent action. */
function actionFor(source) {
	if (source.status === "denied" || source.status === "failed" || source.status === "needspassword") return {
		label: REFRESH_COPY.retry,
		primary: true
	};
	if (source.status === "notfound" || source.status === "notrunning") return {
		label: REFRESH_COPY.checkAgain,
		primary: false
	};
	return {
		label: REFRESH_COPY.refresh,
		primary: false
	};
}
function Detail({ children, tone }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: tone === "error" ? "text-danger" : void 0,
		children
	});
}
function SourceRow({ source, today, timeZone, entry, locations, checkLocations }) {
	const { refresh, isRefreshing, isBusy: tabBusy } = useRefresh();
	const inServerRun = entry?.state === "queued" || entry?.state === "running";
	const busy = isRefreshing(source.id) || inServerRun;
	const progress = entry?.state === "running" && entry.message ? entry.message : null;
	const isBusy = tabBusy || inServerRun;
	const refreshFailed = sourceRefreshFailed(source);
	const tag = busy ? {
		kind: "checking",
		text: STATUS_TEXT.refreshing
	} : sourceTag(source.status, source.unreadable, refreshFailed);
	const action = actionFor(source);
	const when = (instant) => formatWhen(instant, {
		timeZone,
		today
	});
	const paseoUnavailable = source.status === "notrunning" || source.status === "needspassword";
	const retained = source.hasRetainedData === true;
	const lastSuccess = source.lastSuccessAt ? upperFirst(when(source.lastSuccessAt)) : "—";
	let attempt = null;
	if (source.lastAttemptAt && source.lastAttemptResult) {
		const time = when(source.lastAttemptAt);
		switch (source.lastAttemptResult) {
			case "failed":
				attempt = REFRESH_COPY.failedAttempt(source.consecutiveFailures ?? 1, time);
				break;
			case "partial":
				attempt = `${REFRESH_COPY.attemptPartial} ${time}`;
				break;
			case "succeeded": attempt = `${REFRESH_COPY.attemptSucceeded} ${time}`;
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: "grid grid-cols-[minmax(160px,220px)_minmax(0,1fr)_auto] items-start gap-x-6 gap-y-2 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0 max-[719px]:grid-cols-1",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
					className: "text-copy font-bold text-ink",
					children: source.name
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					"aria-live": "polite",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusTag, {
						kind: tag.kind,
						children: tag.text
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-col gap-1 text-caption text-ink-muted",
				children: [
					source.status === "notfound" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Detail, { children: SOURCES_COPY.local.notFound }) : paseoUnavailable ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Detail, { children: [source.status === "needspassword" ? SOURCES_COPY.local.paseoPassword : SOURCES_COPY.local.paseoNotRunning, retained ? ` ${SOURCES_COPY.local.paseoSnapshot}` : ""] }) : source.location ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Detail, { children: [
						SOURCES_COPY.local.location,
						" ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-mono text-ink [overflow-wrap:anywhere]",
							children: source.location
						}),
						" ·",
						" ",
						SOURCES_COPY.local.foundAutomatically
					] }) : null,
					progress && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Detail, { children: progress }),
					retained && source.oldestDate && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Detail, { children: SOURCES_COPY.local.historyFrom(formatDayLong(source.oldestDate), source.sessions) }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Detail, { children: [REFRESH_COPY.lastSuccess(lastSuccess), attempt && ` · ${REFRESH_COPY.latestAttempt(attempt)}`] }),
					source.message && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Detail, {
						tone: refreshFailed ? "error" : void 0,
						children: source.message
					}),
					source.retentionNote && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Detail, { children: source.retentionNote }),
					locations
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap justify-end gap-2 max-[719px]:justify-start",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: busy && action.primary ? REFRESH_COPY.retrying : action.label,
					icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "refresh" }),
					size: "sm",
					variant: action.primary ? "primary" : "secondary",
					"aria-busy": busy || void 0,
					"aria-disabled": isBusy || void 0,
					className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
					onClick: () => refresh([source.id])
				}), checkLocations]
			})
		]
	});
}
function LocalSources() {
	const sources = useSources();
	const serverRun = useServerRun();
	const bootstrap = useBootstrap().data;
	const discovery = useSetupDiscovery();
	const rows = (sources.data?.sources ?? []).filter((source) => source.id !== "github");
	const hasHistoryRow = rows.some((source) => source.id === "antigravity");
	const antigravity = sources.data?.antigravityDiscovery;
	const checkLocations = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
		label: hasHistoryRow ? "Check locations" : REFRESH_COPY.checkAgain,
		"aria-label": "Check again for Antigravity records",
		icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "refresh" }),
		size: "sm",
		variant: "secondary",
		"aria-busy": discovery.isPending || void 0,
		"aria-disabled": discovery.isPending || void 0,
		className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
		onClick: () => {
			if (!discovery.isPending) discovery.mutate();
		}
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": "src-local-title",
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-w-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					id: "src-local-title",
					className: "font-display text-title-section text-ink",
					children: SOURCES_COPY.local.title
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-0.5 text-caption text-ink-muted",
					children: SOURCES_COPY.local.scope
				})]
			}),
			sources.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "alert",
				className: "text-copy text-danger",
				children: COPY.loadFailed
			}) : !sources.data || !bootstrap ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "text-copy text-ink-muted",
				children: COPY.loading
			}) : rows.length === 0 && !antigravity ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-copy text-ink-muted",
				children: COPY.nothingChecked
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
				className: "flex flex-col",
				children: [rows.map((source) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SourceRow, {
					source,
					today: bootstrap.today,
					timeZone: bootstrap.timezone,
					entry: serverRun?.sources[source.id],
					locations: source.id === "antigravity" && antigravity && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AntigravityLocations, { discovery: antigravity }),
					checkLocations: source.id === "antigravity" && antigravity && checkLocations
				}, source.id)), antigravity && !hasHistoryRow && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AntigravityDiscoveryRow, {
					discovery: antigravity,
					action: checkLocations
				})]
			}),
			discovery.isError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "alert",
				className: "text-caption text-danger",
				children: "Couldn’t check local records. Try again."
			})
		]
	});
}
var COPY = {
	loading: "Looking at your sources…",
	loadFailed: "Couldn’t load your sources. Reload the page to try again.",
	nothingChecked: "Nothing has been checked yet. Use Refresh all to look for records on this machine."
};
// src/client/features/sources/repos/copy.ts
var REPO_COPY = {
	loading: "Looking at your repositories…",
	loadFailed: "Couldn’t load your repositories. Reload the page to try again.",
	/** The first pass reads merged PRs in the background; the count grows until it is done. */
	importing: (merged) => merged > 0 ? `Importing merged PRs · ${int(merged)} so far` : "Importing merged PRs…",
	accessUnknown: "Access not checked yet",
	rechecking: "Checking…",
	stopping: "Stopping…",
	tracking: "Tracking…",
	/** After Check again found the repo readable: the next read starts at once. */
	accessBack: (repo) => `${repo} is readable again · importing merged PRs.`,
	couldNotCheck: (reason) => `Couldn’t check access. ${reason}`,
	couldNotStop: (reason) => `Couldn’t stop tracking. ${reason}`,
	/** The toast after Stop tracking offers this (D7 prototype); it tracks the repo again, which asks GitHub for access once more. */
	undo: "Undo",
	couldNotUndo: (reason) => `Couldn’t track it again. ${reason}`,
	fallback: "Try again in a moment.",
	/** Under the add form, when the reason is that GitHub is not set up: the way to the steps. */
	openGuide: "Open the GitHub setup steps",
	/** When the App is not installed on the owner: the page where an installation is added. */
	openInstall: "Open your GitHub App installations"
};
// src/client/features/sources/repos/ProblemLine.tsx
function ProblemLine({ id, problem, onNeedsGithub = focusGithubSection }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		id,
		role: "alert",
		className: "flex flex-col items-start gap-1.5 text-caption text-danger",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "flex items-start gap-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
					name: "error",
					className: "mt-px"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "min-w-0",
					children: problem.message
				})]
			}),
			problem.installUrl && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: REPO_COPY.openInstall,
				href: problem.installUrl,
				target: "_blank",
				rel: "noopener noreferrer",
				size: "sm",
				variant: "secondary",
				icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "external" }),
				className: "max-[719px]:min-h-11"
			}),
			problem.needsApp && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: REPO_COPY.openGuide,
				size: "sm",
				variant: "secondary",
				className: "max-[719px]:min-h-11",
				onClick: onNeedsGithub
			})
		]
	});
}
// src/client/features/sources/repos/AddRepoForm.tsx
var INPUT = "h-11 min-w-0 flex-[1_1_260px] rounded-sm border border-control-border bg-surface px-3 text-[16px] text-ink placeholder:text-ink-muted min-[720px]:h-8 min-[720px]:text-copy aria-invalid:border-danger aria-invalid:shadow-[inset_0_0_0_1px_var(--color-danger)]";
function AddRepoForm({ inputRef, onNeedsGithub }) {
	const ids = (0, import_react.useId)();
	const toast = useToast();
	const add = useAddRepo();
	const [value, setValue] = (0, import_react.useState)("");
	const [problem, setProblem] = (0, import_react.useState)(null);
	const busy = add.isPending;
	const copy = SOURCES_COPY.repos;
	function fail(next) {
		setProblem(next);
		inputRef.current?.focus();
	}
	function submit(event) {
		event.preventDefault();
		if (busy) return;
		const typed = value.trim();
		if (typed === "") return fail({ message: copy.error.empty });
		setProblem(null);
		add.mutate(typed, {
			onSuccess: (repo) => {
				setValue("");
				toast({ body: repo.reactivated ? copy.toast.trackingAgain(repo.displayName) : copy.toast.tracking(repo.displayName, true) });
				inputRef.current?.focus();
			},
			onError: (error) => fail(problemOf(error, REPO_COPY.fallback))
		});
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
		noValidate: true,
		onSubmit: submit,
		className: "flex flex-col gap-1.5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
				htmlFor: `${ids}-input`,
				className: "text-label font-semibold text-ink",
				children: copy.fieldLabel
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-start gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
					ref: inputRef,
					id: `${ids}-input`,
					type: "text",
					inputMode: "url",
					autoComplete: "off",
					spellCheck: false,
					className: INPUT,
					placeholder: copy.placeholder,
					value,
					"aria-invalid": problem !== null || void 0,
					"aria-describedby": problem !== null ? `${ids}-problem` : `${ids}-hint`,
					onChange: (event) => setValue(event.target.value)
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					type: "submit",
					label: busy ? copy.adding : copy.add,
					icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: busy ? "spinner" : "plus" }),
					variant: "primary",
					"aria-busy": busy || void 0,
					"aria-disabled": busy || void 0,
					className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70"
				})]
			}),
			problem !== null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProblemLine, {
				id: `${ids}-problem`,
				problem,
				onNeedsGithub
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				id: `${ids}-hint`,
				className: "text-caption text-ink-muted",
				children: copy.hint
			})
		]
	});
}
// src/client/features/sources/repos/RepoRows.tsx
var ROW = "grid grid-cols-[minmax(160px,220px)_minmax(0,1fr)_auto] items-start gap-x-6 gap-y-2 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0 max-[719px]:grid-cols-1";
var ACTIONS = "flex flex-wrap justify-end gap-2 max-[719px]:justify-start";
var BUTTON = "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70";
function Name({ id, kind, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-w-0 flex-col gap-1",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
			className: "text-copy font-bold text-ink [overflow-wrap:anywhere]",
			children: id
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			"aria-live": "polite",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusTag, {
				kind,
				children
			})
		})]
	});
}
function tagFor(repo, checking) {
	if (checking) return {
		kind: "checking",
		text: REPO_COPY.rechecking
	};
	switch (repo.accessState) {
		case "ok": return {
			kind: "ok",
			text: STATUS_TEXT.collecting
		};
		case "inaccessible": return {
			kind: "inaccessible",
			text: STATUS_TEXT.inaccessible
		};
		case "unknown": return {
			kind: "none",
			text: REPO_COPY.accessUnknown
		};
	}
}
/** The inline confirm: a group, not a modal. Cancel is on the left and Stop tracking, the danger action, on the right. */
function ConfirmStop({ id, busy, onCancel, onStop }) {
	const group = (0, import_react.useRef)(null);
	const cancel = (0, import_react.useRef)(null);
	const cancelFromKey = (0, import_react.useEffectEvent)(onCancel);
	(0, import_react.useEffect)(() => {
		cancel.current?.focus();
		const element = group.current;
		const onKey = (event) => {
			if (event.key !== "Escape") return;
			event.stopPropagation();
			cancelFromKey();
		};
		element?.addEventListener("keydown", onKey);
		return () => element?.removeEventListener("keydown", onKey);
	}, []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		ref: group,
		role: "group",
		"aria-label": SOURCES_COPY.repos.confirmGroup(id),
		className: "col-span-full flex flex-wrap items-center gap-x-4 gap-y-3 rounded-md bg-danger-surface p-4",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "min-w-0 flex-[1_1_280px] text-caption text-ink",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
					className: "font-bold",
					children: SOURCES_COPY.repos.confirmHeading(id)
				}),
				" ",
				SOURCES_COPY.repos.confirmBody
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "ml-auto flex flex-wrap justify-end gap-2",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				ref: cancel,
				label: SOURCES_COPY.repos.cancel,
				size: "sm",
				variant: "secondary",
				className: BUTTON,
				onClick: () => {
					if (!busy) onCancel();
				}
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: busy ? REPO_COPY.stopping : SOURCES_COPY.repos.stopTracking,
				size: "sm",
				variant: "destructive",
				"aria-busy": busy || void 0,
				"aria-disabled": busy || void 0,
				className: `${BUTTON} bg-danger text-on-action shadow-press hover:bg-danger-hover`,
				onClick: () => {
					if (!busy) onStop();
				}
			})]
		})]
	});
}
function RepoRow({ repo, confirming, checking, stopping, onCheck, onAskStop, onCancelStop, onStop }) {
	const stopButton = (0, import_react.useRef)(null);
	const tag = tagFor(repo, checking);
	const copy = SOURCES_COPY.repos;
	const merged = repo.mergedPrsLast12Months ?? 0;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: ROW,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Name, {
				id: repo.displayName,
				kind: tag.kind,
				children: tag.text
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex min-w-0 flex-col gap-1 text-caption text-ink-muted",
				children: repo.accessState === "inaccessible" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "text-danger",
					children: repo.accessError ?? copy.error.noAccess(repo.displayName)
				}) : repo.accessState === "ok" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: repo.backfillComplete === false ? REPO_COPY.importing(merged) : copy.collectedPrs(merged) }) : null
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: ACTIONS,
				children: [repo.accessState !== "ok" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: copy.recheck,
					"aria-label": `${copy.recheck}: ${repo.displayName}`,
					icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "refresh" }),
					size: "sm",
					variant: "secondary",
					"aria-busy": checking || void 0,
					"aria-disabled": checking || void 0,
					className: BUTTON,
					onClick: () => {
						if (!checking) onCheck();
					}
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					ref: stopButton,
					label: copy.stopTracking,
					"aria-label": `${copy.stopTracking} ${repo.displayName}`,
					"aria-expanded": confirming,
					size: "sm",
					variant: "ghost",
					className: `${BUTTON} text-action`,
					onClick: onAskStop
				})]
			}),
			confirming && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ConfirmStop, {
				id: repo.displayName,
				busy: stopping,
				onCancel: () => {
					onCancelStop();
					stopButton.current?.focus();
				},
				onStop
			})
		]
	});
}
function StoppedRow({ repo, today, timeZone, tracking, problem, onTrackAgain }) {
	const copy = SOURCES_COPY.repos;
	const stopped = repo.stoppedAt ? formatWhen(repo.stoppedAt, {
		timeZone,
		today
	}) : null;
	const retained = repo.mergedPrsLast12Months ?? 0;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: ROW,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Name, {
				id: repo.displayName,
				kind: "none",
				children: STATUS_TEXT.notTracked
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-col gap-1.5 text-caption text-ink-muted",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: stopped ? copy.retained(retained, stopped) : copy.collectedPrs(retained) }), problem && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProblemLine, {
					id: `stopped-${repo.id}-problem`,
					problem
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: ACTIONS,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: tracking ? REPO_COPY.tracking : copy.trackAgain,
					"aria-label": `${copy.trackAgain} ${repo.displayName}`,
					size: "sm",
					variant: "secondary",
					"aria-busy": tracking || void 0,
					"aria-disabled": tracking || void 0,
					className: BUTTON,
					onClick: () => {
						if (!tracking) onTrackAgain();
					}
				})
			})
		]
	});
}
// src/client/features/sources/repos/TrackedRepos.tsx
function TrackedRepos() {
	const copy = SOURCES_COPY.repos;
	const toast = useToast();
	const list = useRepoList();
	const bootstrap = useBootstrap().data;
	const stop = useStopTracking();
	const recheck = useRecheckRepo();
	const again = useAddRepo();
	const addInput = (0, import_react.useRef)(null);
	const addButton = (0, import_react.useRef)(null);
	const [adding, setAdding] = (0, import_react.useState)(false);
	const sources = useSources();
	const account = githubRepoAccount(sources.data?.accounts?.find((candidate) => candidate.id === "github"));
	/** The repo whose Stop tracking confirm is open. One at a time. */
	const [confirming, setConfirming] = (0, import_react.useState)(null);
	/** Why the last Track again failed, shown on that repo's row. */
	const [trackProblem, setTrackProblem] = (0, import_react.useState)(null);
	function openGithubConnection() {
		setAdding(false);
		focusGithubSection();
	}
	const errorToast = (text) => toast({
		body: text,
		type: "error",
		isAutoHide: true
	});
	function stopTracking(id, name) {
		if (stop.isPending) return;
		stop.mutate(id, {
			onSuccess: () => {
				setConfirming(null);
				const dismiss = toast({
					body: copy.toast.stopped(name),
					isAutoHide: true,
					endContent: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: REPO_COPY.undo,
						size: "sm",
						variant: "ghost",
						className: "max-[719px]:min-h-11",
						onClick: () => {
							dismiss();
							undoStop(name);
						}
					})
				});
				(addInput.current ?? addButton.current)?.focus();
			},
			onError: (error) => errorToast(REPO_COPY.couldNotStop(problemOf(error, REPO_COPY.fallback).message))
		});
	}
	function undoStop(name) {
		again.mutate(name, {
			onSuccess: () => toast({ body: copy.toast.trackingAgain(name) }),
			onError: (error) => errorToast(REPO_COPY.couldNotUndo(problemOf(error, REPO_COPY.fallback).message))
		});
	}
	function checkAgain(id) {
		if (recheck.isPending) return;
		recheck.mutate(id, {
			onSuccess: (repo) => toast({ body: repo.accessState === "ok" ? REPO_COPY.accessBack(repo.displayName) : copy.toast.stillNoAccess(repo.displayName) }),
			onError: (error) => errorToast(REPO_COPY.couldNotCheck(problemOf(error, REPO_COPY.fallback).message))
		});
	}
	function trackAgain(id, name) {
		if (again.isPending) return;
		setTrackProblem(null);
		again.mutate(name, {
			onSuccess: () => toast({ body: copy.toast.trackingAgain(name) }),
			onError: (error) => setTrackProblem({
				id,
				problem: problemOf(error, REPO_COPY.fallback)
			})
		});
	}
	const active = [...list.data?.active ?? []].sort((a, b) => Number(a.accessState === "inaccessible") - Number(b.accessState === "inaccessible"));
	const stopped = list.data?.stopped ?? [];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": "src-repos-title",
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-wrap items-start justify-between gap-2",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-w-0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					id: "src-repos-title",
					className: "font-display text-title-section text-ink",
					children: copy.title
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "mt-0.5 text-caption text-ink-muted",
					children: copy.scope
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Popover, {
				isOpen: adding,
				onOpenChange: setAdding,
				label: copy.add,
				alignment: "end",
				placement: "above",
				width: 480,
				padding: 3,
				isModal: false,
				closeButtonLabel: "Close repository picker",
				content: adding ? account ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RepoPicker, {
					account,
					inputRef: addInput,
					inPopover: true,
					onNeedsGithub: openGithubConnection,
					onTracked: (repo) => toast({ body: repo.reactivated ? copy.toast.trackingAgain(repo.displayName) : copy.toast.tracking(repo.displayName, true) })
				}, `${account.via}:${account.login.toLowerCase()}`) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AddRepoForm, {
					inputRef: addInput,
					onNeedsGithub: openGithubConnection
				}) : null,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					ref: addButton,
					label: copy.add,
					variant: "secondary",
					size: "sm",
					className: "max-[719px]:min-h-11"
				})
			})]
		}), list.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "alert",
			className: "text-copy text-danger",
			children: REPO_COPY.loadFailed
		}) : !list.data || !bootstrap ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "status",
			className: "text-copy text-ink-muted",
			children: REPO_COPY.loading
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [active.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-copy text-ink-muted",
			children: copy.none
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
			className: "flex flex-col",
			children: active.map((repo) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RepoRow, {
				repo,
				confirming: confirming === repo.id,
				checking: recheck.isPending && recheck.variables === repo.id,
				stopping: stop.isPending && stop.variables === repo.id,
				onCheck: () => checkAgain(repo.id),
				onAskStop: () => setConfirming(repo.id),
				onCancelStop: () => setConfirming(null),
				onStop: () => stopTracking(repo.id, repo.displayName)
			}, repo.id))
		}), stopped.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-col gap-2",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
				className: "text-label font-semibold text-ink",
				children: copy.previouslyTracked
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: copy.historyKept
			})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
				className: "flex flex-col",
				children: stopped.map((repo) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StoppedRow, {
					repo,
					today: bootstrap.today,
					timeZone: bootstrap.timezone,
					tracking: again.isPending && again.variables === repo.displayName,
					problem: trackProblem?.id === repo.id ? trackProblem.problem : null,
					onTrackAgain: () => trackAgain(repo.id, repo.displayName)
				}, repo.id))
			})]
		})] })]
	});
}
// src/client/features/sources/route.tsx
function SourcesRoute() {
	const { refresh, isBusy: busy, description } = useRefresh();
	const { data: bootstrap } = useBootstrap();
	const paseoBrowser = isPaseoBrowser();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PageHeader, {
				title: SOURCES_COPY.title,
				subtitle: SOURCES_COPY.subtitle,
				actions: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: busy ? REFRESH_COPY.refreshing : REFRESH_COPY.refreshAll,
					icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: busy ? "spinner" : "refresh" }),
					size: "sm",
					variant: "secondary",
					tooltip: description,
					"aria-busy": busy || void 0,
					"aria-disabled": busy || void 0,
					className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
					onClick: () => refresh()
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SourceCoverage, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LocalSources, {}),
			!paseoBrowser && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HqHooks, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccountsSection, {}),
			paseoBrowser && bootstrap && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaseoQuotaCard, {
				provider: "claude",
				timeZone: bootstrap.timezone,
				today: bootstrap.today
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrackedRepos, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DataKept, {}),
			paseoBrowser ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
				href: "/sources",
				className: "inline-flex w-fit items-center text-copy text-action underline max-[719px]:min-h-11",
				children: "Open owner settings"
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ResetApp, {})
		]
	});
}
export { SourcesRoute };
