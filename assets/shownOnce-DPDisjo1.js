import { r as __toESM } from "../host/runtime/app/dist/client/assets/rolldown-runtime-SbdDWaPq.js";
import { Q as useQuery, X as useMutation, it as require_react, m as Button, nt as useQueryClient, rt as require_jsx_runtime } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
import { A as OrcaHqResponse, O as ClaudeHooksStatus, k as HqResponse, m as Icon, w as isUniversal, x as activeDestination } from "./format-B0ID5lfq.js";
import { A as ApiRequestError, M as apiSend, j as apiGet, k as queryKeys } from "./Buddy-K_Y5Dlae.js";
// src/client/lib/hq.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var HQ_POLL_MS = 2e3;
var HQ_ERROR_POLL_MS = 1e4;
var readHq = ({ signal }) => apiGet("/api/hq", isUniversal() ? OrcaHqResponse : HqResponse, { signal });
function useHq() {
	const machine = activeDestination()?.destination;
	return useQuery({
		queryKey: queryKeys.hq,
		queryFn: readHq,
		staleTime: machine?.id && !machine.local ? HQ_POLL_MS : 0,
		retry: false,
		refetchInterval: (query) => query.state.status === "error" ? HQ_ERROR_POLL_MS : HQ_POLL_MS
	});
}
var HOOKS_PATH = "/api/hq/claude-hooks";
/**
* Whether the hooks switch is on, off, needs repair or is unavailable, for a screen that does not show the roster (Sources): the same
* query as `useHq` (so a change made there is seen here at once), read once and not polled. HQ itself reads it from `useHq`.
*/
function useExactPrompts() {
	return useQuery({
		queryKey: queryKeys.hq,
		queryFn: readHq,
		staleTime: 0,
		retry: false,
		select: (response) => response.exactPrompts
	});
}
function useClaudeHooksPreview(enabled) {
	return useQuery({
		queryKey: queryKeys.hqHooks,
		queryFn: ({ signal }) => apiGet(HOOKS_PATH, ClaudeHooksStatus, { signal }),
		enabled,
		staleTime: 0,
		retry: false
	});
}
function useClaudeHooksSwitch() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: ({ enabled, preview }) => apiSend("PUT", HOOKS_PATH, ClaudeHooksStatus, {
			enabled,
			preview
		}),
		onSuccess: (status) => {
			client.setQueryData(queryKeys.hqHooks, status);
		},
		onSettled: () => {
			client.invalidateQueries({ queryKey: queryKeys.hq });
			client.invalidateQueries({ queryKey: queryKeys.hqHooks });
		}
	});
}
// src/client/lib/hooksCopy.ts
var HOOKS_COPY = {
	heading: "Know when Claude Code needs you",
	intro: "Turn this on to let Claude Code tell HQ when it needs your input. Otherwise HQ estimates when you might need to respond.",
	summary: "Turning it on adds five entries to your Claude Code settings. Everything else in them is kept, and turning it off removes only those entries.",
	status: {
		off: "Off. HQ guesses, and says “May be waiting for you”.",
		on: "On. Claude Code tells HQ when it needs you.",
		needs_repair: "Needs repair. HQ’s entries in Claude Code’s settings don’t match this version of the app.",
		unavailable: "Not available. HQ can’t find a Claude Code settings file it is able to change."
	},
	turnOn: "Turn on",
	turnOff: "Turn off",
	repair: "Repair",
	turningOn: "Turning on…",
	turningOff: "Turning off…",
	repairing: "Repairing…",
	disclosure: "What will change",
	/** Said when the button is pressed before the owner has been shown the plan: nothing is changed by that press. */
	reviewFirst: "Nothing has changed. Read what will change below, then press the button again to confirm.",
	reading: "Reading your Claude Code settings…",
	removes: "Turning it off removes only HQ’s entries from these files, and from no others.",
	removesFrom: "HQ’s entries are in",
	/**
	* Why the switch is in the state it is, in plain words, for every reason the server reports. `folder` is HQ's hook folder, as the
	* owner knows it (home-relative where it can be).
	*/
	reasonNote: (reason, folder) => ({
		no_claude_folder: "HQ couldn’t find a Claude Code folder on this computer.",
		settings_blocked: "HQ can’t change at least one of Claude Code’s settings files, so it leaves them all as they are.",
		unsupported_path: "HQ’s data folder or the Node it runs under has a character in its path that HQ can’t put safely in a shell command (a line break or other control character, or a path over 1,024 characters), so it installs nothing. Spaces, quotes, $, backticks, backslashes and any letters or symbols are fine.",
		entries_changed: "HQ’s entries in the settings are not exactly what this version of the app writes.",
		script_missing: "HQ’s hook script is missing, has changed or can’t be run by Claude Code’s hook.",
		node_missing: "The Node that Claude Code’s hook would run can’t be found. Restart HQ so it uses the Node that is installed, or turn it off.",
		registry_unpublished: "HQ could not tell the hook script where it is running, so Claude Code’s hook could not reach it.",
		cleanup_incomplete: `HQ’s entries are out of Claude Code’s settings, but HQ could not remove its own files in ${folder ?? "its folder"}; you can delete them.`
	})[reason],
	noEntries: "No settings file holds HQ’s entries.",
	ownWrites: (folder) => `HQ’s own files, written in ${folder}`,
	ownRemoves: (folder) => `HQ’s own files, removed from ${folder}`,
	ownName: {
		script: "agent-productivity-hook.mjs (the hook script)",
		registry: "registry.json (where the running app can be reached)"
	},
	removeFiles: "Remove HQ’s files",
	loading: "Reading your Claude Code settings…",
	readFailed: "Couldn’t read the settings to show what will change.",
	checkFailed: "Couldn’t check your Claude Code settings. Try again.",
	planChanged: "The available Claude Code settings actions changed. Try again after the card updates.",
	retry: "Read again",
	files: "Settings files",
	willCreate: "will be created",
	events: "Events",
	command: "Command each entry runs",
	receives: "What HQ receives",
	receivesBody: "Five things: the event’s name, the session id, the kind of notification, why a session ended, and the folder it works in. When a turn ends it also receives the IDs, kinds and states of the subagents, shell jobs and monitors still running, which HQ keeps in memory. Never your prompts, commands, replies or notification text.",
	backup: "The first time HQ changes a settings file it saves a copy beside it, named settings.json.agent-productivity-backup. Turning it off leaves that copy in place.",
	noFolder: "HQ couldn’t find a Claude Code folder on this computer.",
	blocked: {
		unreadable: "can’t be read",
		not_json: "isn’t valid JSON",
		not_an_object: "isn’t a JSON object",
		unsupported_shape: "has a hooks section HQ can’t add to safely",
		unsupported_layout: "is laid out in a way HQ can’t edit safely",
		not_writable: "can’t be written to",
		backup_unusable: "has an empty or unreadable backup beside it (settings.json.agent-productivity-backup); look at that file"
	},
	blockedNote: "HQ leaves a file it can’t change exactly as it is.",
	done: {
		on: "Turned on. Claude Code will tell HQ when an agent needs you. A session that is already open may need a restart to begin.",
		off: "Turned off. HQ’s entries are removed from Claude Code’s settings, and nothing else in them was touched.",
		repair: "Repaired. HQ’s entries match this version of the app again.",
		/** Turned off, but HQ’s own files could not all be removed: said, never reported as a clean removal. */
		offLeftover: (folder) => `Turned off. HQ’s entries are removed from Claude Code’s settings, but HQ could not remove its own files in ${folder}; you can delete them.`
	},
	failed: "Nothing was turned on or off.",
	/** Where the control lives and what it does not touch. HQ's first-time prompt and the Sources card both say the first line. */
	scope: "This only changes what HQ can show. Your usage and delivery numbers are unaffected.",
	/** The Sources card, before the switch's state is known and when it could not be read. */
	stateLoading: "Looking at the switch…",
	stateFailed: "Couldn’t read this setting. Reload the page to try again.",
	/** HQ's first-time prompt: asked once, and says where the switch is afterwards. */
	firstTime: {
		foundLater: "You can find this later under Sources.",
		notNow: "Not now",
		done: "Done"
	}
};
// src/client/components/ClaudeHooksSwitch.tsx
var import_jsx_runtime = require_jsx_runtime();
var COPY = HOOKS_COPY;
/** A press target of 44px on a phone, and a busy button that keeps the focus (aria-disabled, not `disabled`). */
var BUTTON = "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70";
/** The action a state offers first: what "What will change" shows when no button has been pressed. */
var primaryOf = (state) => state === "off" ? "on" : state === "on" ? "off" : state === "needs_repair" ? "repair" : null;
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
var Code = ({ children }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
	className: "font-mono text-ink [overflow-wrap:anywhere]",
	children
});
function Preview({ status, plan, action }) {
	const removing = action === "off";
	const files = plan?.files ?? status.files;
	const own = plan?.ownFiles ?? [];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-3",
		children: [
			removing && files.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: COPY.removes
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
				className: "m-0 flex flex-col gap-3",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Field, {
						label: removing ? COPY.removesFrom : COPY.files,
						children: [files.length === 0 ? removing && own.length > 0 ? COPY.noEntries : COPY.noFolder : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
							className: "m-0 flex list-none flex-col gap-1 p-0",
							children: files.map((file) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
								className: "min-w-0",
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Code, { children: file.path }),
									!file.exists && file.state !== "blocked" && ` ${COPY.willCreate}`,
									file.state === "blocked" && file.reason !== null && ` ${COPY.blocked[file.reason]}`
								]
							}, file.path))
						}), files.some((file) => file.state === "blocked") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "mt-1 block",
							children: COPY.blockedNote
						})]
					}),
					own.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: removing ? COPY.ownRemoves(status.ownFolder) : COPY.ownWrites(status.ownFolder),
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
							className: "m-0 flex list-none flex-col gap-1 p-0",
							children: own.map((name) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
								className: "min-w-0",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Code, { children: COPY.ownName[name] })
							}, name))
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: COPY.events,
						children: status.events.map((event, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [index > 0 && ", ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Code, { children: event })] }, event))
					}),
					status.command !== "" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: COPY.command,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Code, { children: status.command })
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: COPY.receives,
						children: COPY.receivesBody
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: COPY.backup
			})
		]
	});
}
function ClaudeHooksSwitch({ state, quickToggle = false }) {
	const regionId = (0, import_react.useId)();
	const client = useQueryClient();
	const [open, setOpen] = (0, import_react.useState)(false);
	const [result, setResult] = (0, import_react.useState)(null);
	const [reviewing, setReviewing] = (0, import_react.useState)(false);
	const [checking, setChecking] = (0, import_react.useState)(null);
	const checkingRef = (0, import_react.useRef)(false);
	const [checkProblem, setCheckProblem] = (0, import_react.useState)(null);
	const [reviewed, setReviewed] = (0, import_react.useState)(null);
	const preview = useClaudeHooksPreview(open);
	const change = useClaudeHooksSwitch();
	const primary = primaryOf(state);
	const busy = checking !== null || change.isPending;
	const shown = open && !preview.isError && !preview.isFetching ? preview.data : void 0;
	const current = shown !== void 0 && shown.state === state ? shown : void 0;
	const onScreen = reviewed ?? primary;
	const planOnScreen = onScreen === null ? void 0 : preview.data?.plans[onScreen];
	async function send(action) {
		if (busy || checkingRef.current) return;
		const quick = quickToggle && (action === "on" || action === "repair" && state === "needs_repair" || action === "off" && state !== "off");
		setResult(null);
		setCheckProblem(null);
		let plan = reviewed === action ? current?.plans[action] : void 0;
		if (!quick && plan === void 0) {
			setReviewed(action);
			setReviewing(true);
			if (open) preview.refetch();
			else setOpen(true);
			return;
		}
		setReviewing(false);
		if (quick) {
			checkingRef.current = true;
			setChecking(action);
			change.reset();
		}
		try {
			if (quick) {
				const checked = await preview.refetch({ cancelRefetch: false });
				if (checked.isError) {
					setCheckProblem(COPY.checkFailed);
					return;
				}
				plan = checked.data?.state === state ? checked.data.plans[action] : void 0;
				if (!plan) {
					client.invalidateQueries({ queryKey: queryKeys.hq });
					setCheckProblem(COPY.planChanged);
					return;
				}
			}
			if (!plan) return;
			await change.mutateAsync({
				enabled: action !== "off",
				preview: plan.preview
			}, {
				onSuccess: (status) => {
					setReviewed(null);
					setResult(action === "off" && status.leftover !== null ? COPY.done.offLeftover(status.leftover.folder) : COPY.done[action]);
				},
				onError: () => {
					if (!quick) setOpen(true);
				}
			});
		} catch {} finally {
			if (quick) {
				checkingRef.current = false;
				setChecking(null);
			}
		}
	}
	const repairNotOffered = preview.data !== void 0 && preview.data.state === state && preview.data.plans.repair === void 0;
	const pendingLabel = (checking ? checking === "off" : change.variables?.enabled === false) ? COPY.turningOff : primary === "repair" ? COPY.repairing : COPY.turningOn;
	const said = busy ? pendingLabel : result ?? (reviewing ? COPY.reviewFirst : null);
	const reasonNote = preview.data !== void 0 && preview.data.state === state && preview.data.reason !== null && preview.data.reason !== "no_claude_folder" ? COPY.reasonNote(preview.data.reason, preview.data.leftover?.folder) : null;
	const refusal = checkProblem ?? (change.isError && change.error instanceof ApiRequestError && change.error.message !== "" ? change.error.message : change.isError ? COPY.failed : null);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-w-0 flex-col gap-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "max-w-[60ch] text-caption text-ink-muted",
					children: COPY.intro
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "max-w-[60ch] text-caption text-ink-muted",
					children: COPY.summary
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption font-semibold text-ink",
				children: COPY.status[state]
			}),
			reasonNote !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: reasonNote
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-end gap-2 max-[720px]:justify-start",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: COPY.disclosure,
						size: "sm",
						variant: "secondary",
						className: BUTTON,
						"aria-expanded": open,
						"aria-controls": regionId,
						onClick: () => {
							setReviewing(false);
							setReviewed(open ? null : primary);
							setOpen((was) => !was);
						}
					}),
					primary === "on" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: busy ? pendingLabel : COPY.turnOn,
						size: "sm",
						variant: "primary",
						className: BUTTON,
						"aria-busy": busy || void 0,
						"aria-disabled": busy || void 0,
						onClick: () => void send("on")
					}),
					primary === "repair" && !repairNotOffered && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: busy && change.variables?.enabled === true ? COPY.repairing : COPY.repair,
						size: "sm",
						variant: "primary",
						className: BUTTON,
						"aria-busy": busy || void 0,
						"aria-disabled": busy || void 0,
						onClick: () => void send("repair")
					}),
					(primary === "off" || primary === "repair" || state === "off" && preview.data?.plans.off !== void 0) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: busy && (checking === "off" || change.variables?.enabled === false) ? COPY.turningOff : state === "off" ? COPY.removeFiles : COPY.turnOff,
						size: "sm",
						variant: "destructive",
						className: BUTTON,
						"aria-busy": busy || void 0,
						"aria-disabled": busy || void 0,
						onClick: () => void send("off")
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				id: regionId,
				hidden: !open,
				className: "rounded-sm bg-sunken p-3",
				children: open && (preview.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-col items-start gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "flex items-start gap-1.5 text-caption text-danger",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
							name: "error",
							className: "mt-px"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "min-w-0",
							children: COPY.readFailed
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: COPY.retry,
						size: "sm",
						variant: "secondary",
						className: BUTTON,
						onClick: () => void preview.refetch()
					})]
				}) : preview.data === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					role: "status",
					className: "flex items-center gap-1.5 text-caption text-ink-muted",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "spinner" }), COPY.loading]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Preview, {
					status: preview.data,
					plan: planOnScreen,
					action: onScreen
				}))
			}),
			said !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "text-caption text-ink-muted",
				children: said
			}),
			refusal !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				role: "alert",
				className: "flex items-start gap-1.5 text-caption text-danger",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
					name: "error",
					className: "mt-px"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "min-w-0",
					children: [
						refusal,
						" ",
						COPY.failed
					]
				})]
			})
		]
	});
}
// src/client/lib/shownOnce.ts
/** The key of HQ's first-time prompt for Claude Code's hooks switch. */
var HQ_HOOKS_PROMPT_KEY = "agent-productivity:hq-hooks-prompt-shown";
function wasShown(key) {
	try {
		return window.localStorage.getItem(key) === "1";
	} catch {
		return false;
	}
}
function markShown(key) {
	try {
		window.localStorage.setItem(key, "1");
	} catch {}
}
function clearShown(key) {
	try {
		window.localStorage.removeItem(key);
	} catch {}
}
export { ClaudeHooksSwitch as a, useHq as c, wasShown as i, clearShown as n, HOOKS_COPY as o, markShown as r, useExactPrompts as s, HQ_HOOKS_PROMPT_KEY as t };
