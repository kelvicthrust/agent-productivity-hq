import { C as connection, E as splitBootstrap, F as DateString, S as bindDestination, h as cx, m as Icon, o as formatWhen, s as int, t as compact, u as formatDay, v as panelRequest } from "./format-B0ID5lfq.js";
import { Ot as BrandMark } from "./index-kThv_S0e.js";
import { C as boolean, E as literal, O as object, S as array, T as int$1, b as _enum, j as string, rt as require_jsx_runtime, w as discriminatedUnion, y as datetime } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
// src/client/lib/orcaFleet.ts
var MachineId = string().regex(/^[\w-]+$/);
var Machines = array(object({
	id: MachineId,
	label: string().min(1),
	local: boolean()
})).min(1).refine((all) => all.every((machine, index) => machine.local === (index === 0))).refine((all) => new Set(all.map((machine) => machine.id)).size === all.length);
var Listing = object({
	machines: Machines,
	incomplete: boolean()
});
function knownZone(timeZone) {
	try {
		new Intl.DateTimeFormat("en-US", { timeZone });
		return true;
	} catch {
		return false;
	}
}
var count = int$1().nonnegative().nullable();
var Summary = discriminatedUnion("state", [object({
	state: literal("ready"),
	today: DateString,
	timezone: string().refine(knownZone),
	sessions: count,
	tokens: object({
		codex: count,
		claude: count,
		antigravity: count.optional()
	}),
	mergedPrs: count,
	lastSync: datetime({ offset: true }).nullable(),
	partial: boolean(),
	refreshFailed: boolean()
}), object({ state: _enum([
	"setup",
	"missing",
	"disabled",
	"incompatible",
	"locked",
	"changed",
	"unavailable",
	"unverified",
	"revoked",
	"pending",
	"updating",
	"error"
]) })]);
var MACHINE_PROBLEMS = {
	setup: "Setup isn’t finished. Open it to continue.",
	missing: "Install Agent HQ in Orca on that Mac.",
	disabled: "Enable Agent HQ on that Mac.",
	incompatible: "The builds differ. Install the same Agent HQ files on both Macs, even if the version numbers match.",
	locked: "Unlock the Keychain, then check again.",
	changed: "Connection details changed. Check that Mac in Orca.",
	unavailable: "Not reachable. Check that it’s awake and online in Orca and Tailscale.",
	unverified: "Couldn’t verify the connection. Check that both Macs run the same Agent HQ build with private Tailscale HTTPS.",
	revoked: "No longer paired. Check your pairing in Orca.",
	pending: "Waiting for approval. Open it to see the fingerprint.",
	updating: "Finishing update…",
	"update-blocked": "An older version of HQ is still running. Close other HQ sessions on this machine or update them. HQ will keep checking.",
	error: "Couldn’t read today’s summary."
};
/** A `ready` selection must name the Mac that was asked for, in a list that agrees about where it is. */
function isSelection(view, id) {
	const machines = Machines.safeParse(view.machines);
	return view.id === id && machines.success && machines.data.some((machine) => machine.id === id && machine.local === view.local && machine.label === view.label);
}
var BEAT_MS = 5e3;
var SUMMARY_BEATS = 6;
var LIST_BEATS = 24;
var MAX_READS = 4;
/**
* Keep the list, each Mac's summary and this Mac's sharing state current until stopped. Listing again retires the ids,
* so only run this while no dashboard is bound and no chosen Mac is being waited for.
*/
function watchMachines(changed, hostChanged) {
	const lifetime = new AbortController();
	const { signal } = lifetime;
	const checking = /* @__PURE__ */ new Set();
	const queue = [];
	let reading = 0;
	let overview = {
		incomplete: false,
		failed: false
	};
	let beats = 0;
	let listedAt = 0;
	let upgradeSince;
	let retryLocal = false;
	let listing = false;
	let asking = false;
	function publish(next) {
		overview = next;
		changed(next);
	}
	const shown = (id) => overview.machines?.some((machine) => machine.id === id) ?? false;
	function put(id, summary) {
		const machines = overview.machines?.map((machine) => machine.id === id ? {
			...machine,
			summary
		} : machine);
		publish({
			...overview,
			machines
		});
	}
	async function read(id) {
		reading++;
		let summary;
		try {
			summary = Summary.parse(await connection("summary", id, signal));
		} catch {
			summary = { state: "error" };
		}
		reading--;
		checking.delete(id);
		if (signal.aborted) return;
		const machine = overview.machines?.find((item) => item.id === id);
		if (machine) {
			if (machine.local) {
				if (summary.state === "updating") {
					upgradeSince ??= Date.now();
					if (Date.now() - upgradeSince >= 9e4) summary = { state: "update-blocked" };
				} else upgradeSince = void 0;
				retryLocal = summary.state === "error" && machine.summary?.state !== "error";
			} else if (summary.state === "updating") summary = { state: "error" };
			put(id, summary);
		}
		pump();
	}
	function pump() {
		while (reading < MAX_READS) {
			const id = queue.shift();
			if (id === void 0) return;
			if (shown(id)) read(id);
			else checking.delete(id);
		}
	}
	function check(id) {
		if (checking.has(id)) return;
		checking.add(id);
		queue.push(id);
		pump();
	}
	const checkAll = () => overview.machines?.forEach((machine) => check(machine.id));
	async function list() {
		if (listing) return;
		listing = true;
		listedAt = beats;
		try {
			const reply = Listing.parse(await connection("machines", void 0, signal));
			if (signal.aborted) return;
			const previous = overview.machines ?? [];
			publish({
				machines: reply.machines.map((machine) => ({
					...machine,
					summary: previous.find((was) => was.id === machine.id && was.local === machine.local)?.summary
				})),
				incomplete: reply.incomplete,
				failed: false
			});
			checkAll();
		} catch {
			if (!signal.aborted) publish({
				incomplete: false,
				failed: true
			});
		} finally {
			listing = false;
		}
	}
	async function status() {
		if (asking) return;
		asking = true;
		try {
			const host = await connection("status", void 0, signal);
			if (!signal.aborted) hostChanged(host);
		} catch {} finally {
			asking = false;
		}
	}
	const beat = setInterval(() => {
		if (document.hidden) return;
		beats++;
		status();
		const summaryBeat = beats % SUMMARY_BEATS === 0;
		if (beats - listedAt >= LIST_BEATS || !overview.machines && summaryBeat) {
			if (!checking.size) list();
		} else if (summaryBeat) checkAll();
		else if (!listing) {
			const local = overview.machines?.find((machine) => machine.local);
			if (local && (local.summary?.state === "updating" || retryLocal)) check(local.id);
		}
	}, BEAT_MS);
	signal.addEventListener("abort", () => clearInterval(beat), { once: true });
	list();
	return {
		stop: () => lifetime.abort(),
		relist: () => void list(),
		retry: (id) => {
			if (checking.has(id)) return;
			put(id);
			check(id);
		}
	};
}
var MARKER = "#hq-machine=";
/** Read the Mac to open after a reload, and remove it from the address at once. */
function takeMachineMarker() {
	const { hash, pathname, search } = window.location;
	if (!hash.startsWith(MARKER)) return;
	window.history.replaceState(window.history.state, "", pathname + search);
	const id = MachineId.safeParse(hash.slice(12));
	return id.success ? id.data : void 0;
}
/** Start a new document, so nothing from this session reaches the next. Only the opaque id goes with it. */
function reloadForMachine(id) {
	const { pathname, search } = window.location;
	window.history.replaceState(window.history.state, "", pathname + search + (id ? MARKER + id : ""));
	window.location.reload();
}
// src/client/app/OrcaMachines.tsx
var import_jsx_runtime = require_jsx_runtime();
var BUTTON = "min-h-11 cursor-pointer rounded-sm border border-control-border bg-surface px-3 py-2 text-copy font-semibold text-ink hover:bg-sunken aria-disabled:cursor-default aria-disabled:opacity-70";
var NOTICE = "rounded-sm bg-warning-surface p-3 text-ink";
function Metric({ label, value }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col justify-between",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
			className: "text-label text-ink-muted",
			children: label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
			className: "font-display text-title-page font-extrabold text-ink tabular-nums",
			children: value === "—" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				"aria-hidden": "true",
				children: "—"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "sr-only",
				children: "Not available"
			})] }) : value
		})]
	});
}
function zoneName(timeZone, instant) {
	return new Intl.DateTimeFormat("en-US", {
		timeZone,
		timeZoneName: "shortGeneric"
	}).formatToParts(Date.parse(instant)).find((part) => part.type === "timeZoneName")?.value;
}
function Today({ summary }) {
	const { today, timezone, lastSync, tokens } = summary;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
		className: cx("grid grid-cols-2 gap-2.5", tokens.antigravity === void 0 ? "@min-[30rem]:grid-cols-4" : "@min-[30rem]:grid-cols-5"),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Metric, {
				label: "Sessions",
				value: int(summary.sessions)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Metric, {
				label: "Codex tokens",
				value: compact(tokens.codex)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Metric, {
				label: "Claude tokens",
				value: compact(tokens.claude)
			}),
			tokens.antigravity !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Metric, {
				label: "Antigravity tokens",
				value: compact(tokens.antigravity)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Metric, {
				label: "Merged PRs",
				value: int(summary.mergedPrs)
			})
		]
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
		className: "text-label text-ink-muted",
		children: [
			formatDay(today),
			" ·",
			" ",
			lastSync ? `Last sync ${formatWhen(lastSync, {
				timeZone: timezone,
				today
			})} ${zoneName(timezone, lastSync) ?? timezone}` : "Not synced yet",
			summary.partial && " · Partial data",
			summary.refreshFailed && " · Last refresh failed"
		]
	})] });
}
function Card({ machine, opening, onOpen, onRetry }) {
	const { id, label, local, summary } = machine;
	const openable = !summary || [
		"ready",
		"setup",
		"pending",
		"error"
	].includes(summary.state);
	const name = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "min-w-0 [overflow-wrap:anywhere]",
		children: label
	}), local && label !== "This Mac" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "font-sans text-caption font-semibold text-series-codex",
		children: "This Mac"
	})] });
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		tabIndex: -1,
		className: cx("relative flex min-h-[13.25rem] flex-col gap-3 rounded-md border border-border bg-surface p-3.5 shadow-card @min-[30rem]:min-h-[9.75rem]", openable && "hover:border-action"),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "flex items-center gap-2 font-display text-title-section font-extrabold text-ink",
				children: openable ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
					type: "button",
					"aria-disabled": opening !== void 0 || void 0,
					onClick: () => onOpen(id),
					className: "flex min-w-0 flex-1 cursor-pointer flex-wrap items-center gap-x-2 text-left after:absolute after:inset-0 after:rounded-md focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-focus aria-disabled:cursor-default",
					children: [name, /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
						name: opening === id ? "spinner" : "chevronRight",
						className: "ml-auto text-action"
					})]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "flex min-w-0 flex-wrap items-center gap-x-2",
					children: name
				})
			}),
			opening === id && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				role: "status",
				className: "sr-only",
				children: [
					"Opening ",
					label,
					"…"
				]
			}),
			!summary || summary.state === "updating" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				role: "status",
				className: "flex items-center gap-2 text-ink-muted",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "spinner" }), summary ? MACHINE_PROBLEMS.updating : "Loading today…"]
			}) : summary.state === "ready" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Today, { summary }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col items-start gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-ink-muted [overflow-wrap:anywhere]",
					children: MACHINE_PROBLEMS[summary.state]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					"aria-label": "Check again: " + label,
					"aria-disabled": opening !== void 0 || void 0,
					onClick: (event) => {
						if (opening !== void 0) return;
						event.currentTarget.closest("li")?.focus();
						onRetry(id);
					},
					className: cx(BUTTON, "relative z-10"),
					children: "Check again"
				})]
			})
		]
	});
}
function MachineOverview({ overview, host, error, opening, onOpen, onRetry, onRelist, onManage }) {
	const urgent = host?.cleanupPending ? "Access is paused. HQ could not verify that the private route was removed." : host?.blocked ? "Access is paused. Unlock your Keychain to manage this Mac." : host?.pending && !host.remembered ? `${host.viewerLabel ?? "A Mac"} is waiting for your approval.` : void 0;
	const busy = opening !== void 0 || void 0;
	const relist = (label) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		"aria-disabled": busy,
		onClick: () => !busy && onRelist(),
		className: BUTTON,
		children: label
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "@container mx-auto flex max-w-[45rem] flex-col gap-3 px-4 py-4 text-copy text-ink-muted [overflow-wrap:anywhere]",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex flex-wrap items-center justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BrandMark, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "font-display text-title-page text-ink",
						children: "Machines"
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					onClick: onManage,
					className: BUTTON,
					children: "Manage access"
				})]
			}),
			!urgent && (host?.active || host?.remembered) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: host.remembered ? `Sharing enabled for ${host.viewerLabel ?? "your verified Mac"}.` : host.automatic ? "This Mac can automatically share its dashboard with one verified Mac." : "Waiting for the viewing Mac."
			}),
			urgent && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				role: "alert",
				className: NOTICE,
				children: [urgent, " Choose Manage access."]
			}),
			error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "alert",
				className: NOTICE,
				children: error
			}),
			overview.machines ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
				className: "flex flex-col gap-3",
				children: overview.machines.map((machine, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Card, {
					machine,
					opening,
					onOpen,
					onRetry
				}, `${index}:${machine.label}`))
			}), overview.incomplete && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col items-start gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "status",
					children: "Some Macs couldn’t be listed."
				}), relist("List Macs again")]
			})] }) : overview.failed ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col items-start gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "alert",
					children: "Couldn’t list your Macs. Check Orca, then try again."
				}), relist("Try again")]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				role: "status",
				className: "flex items-center gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "spinner" }), "Finding your Macs…"]
			})
		]
	});
}
// src/client/app/OrcaConnection.tsx
var reasons = {
	locked: "Unlock your Mac’s Keychain to continue. Agent HQ needs protected storage.",
	unavailable: "Check that both Macs are awake, paired in Orca and online in Tailscale. HQ will retry automatically.",
	revoked: "The saved Mac is no longer paired. Check your pairing in Orca.",
	unverified: "HQ couldn’t verify the connection. Check that both Macs use the same Agent HQ build, the data Mac is connected in Orca, and private Tailscale HTTPS is available on both Macs.",
	changed: "HQ stopped because the connection details changed. Check the data Mac in Orca and make sure both Macs have the same Agent HQ build.",
	missing: "Install Agent HQ in Orca on the data Mac.",
	disabled: "Enable Agent HQ on the data Mac.",
	incompatible: "Use the same version of Agent HQ on both Macs.",
	choose: "Select where HQ should read records and apply changes."
};
var INTERRUPTED = "Connection interrupted. Check the latest data before repeating any change.";
var EXPIRED = "Couldn’t open that machine. Its selection may no longer be valid. Choose it again.";
/** Why a chosen Mac did not open, in the words its card uses. */
function openFailure(state, name = "That Mac") {
	return state in MACHINE_PROBLEMS ? `${name}: ${MACHINE_PROBLEMS[state]}` : EXPIRED;
}
function Controls({ host, view, devices, error, fleet, access, waiting, run }) {
	const button = (label, cmd, id, primary = false) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		onClick: () => run(cmd, id),
		className: `min-h-11 w-full cursor-pointer rounded-lg border px-3 py-2 text-copy font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ${primary ? "border-transparent bg-ink text-canvas" : "border-border bg-surface text-ink hover:bg-sunken"}`,
		children: label
	}, cmd + (id ?? ""));
	const code = (value) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
		className: "block rounded-lg bg-sunken p-3 text-ink [overflow-wrap:anywhere]",
		children: value
	});
	const title = (value) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
		className: "font-display text-title-page text-ink",
		children: value
	});
	const hosting = host && (host.active || host.remembered || host.blocked || host.cleanupPending) && !(fleet && view?.state === "pending");
	const allMachines = (primary = false) => button("All machines", "overview", void 0, primary);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("main", {
		className: "mx-auto max-w-[32rem] px-4 py-6 text-copy text-ink-muted [overflow-wrap:anywhere]",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
			className: "mb-5 flex items-center gap-2 font-display text-title-section text-ink",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BrandMark, {}), "Agent HQ"]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
			className: "flex flex-col gap-3 rounded-xl border border-border bg-surface p-4",
			children: [error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "alert",
				children: error
			}), waiting && view?.state !== "pending" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				title("Waiting for " + waiting.label),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "alert",
					children: INTERRUPTED
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: reasons.unavailable }),
				button("Check again", "select", waiting.id),
				allMachines()
			] }) : hosting ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				host.cleanupPending ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
					title("Check private sharing"),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Access is paused. HQ could not verify route removal. Keep Orca open and check again." }),
					button("Check route removal", "cleanup")
				] }) : host.blocked ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
					title("Protected storage unavailable"),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Access is paused. Unlock your Keychain to manage this Mac." }),
					host.canRetry && button("Retry Keychain", "retry-storage", void 0, true)
				] }) : host.remembered ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
					title(host.active ? "Sharing from this Mac" : "Waiting to reconnect"),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: [host.viewerLabel ?? "The approved Mac", " can read this dashboard and perform its actions when online. Revoking stops access and forgets the device."] }),
					!fleet && button("Open this Mac’s dashboard", "local", void 0, true)
				] }) : host.automatic ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [title("Ready for " + (host.viewerLabel ?? "your paired Mac")), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Open Agent HQ on that Mac. Once verified, it can read reports and manage this dashboard, including settings and reset. You can revoke access here." })] }) : host.pending ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
					title("Confirm the viewing Mac"),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: [
						"Compare this fingerprint with the one in Agent HQ on",
						" ",
						host.viewerLabel ?? "the viewing Mac",
						". Only approve if they match."
					] }),
					code(host.pending),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "This grants access to reports, account setup, refreshes, reviews and settings on this Mac, including after restarts. You can revoke it here." }),
					button("Approve and remember", "approve", host.pending, true)
				] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [title("Waiting for the viewing Mac"), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: [
					"Open Agent HQ on ",
					host.viewerLabel ?? "the other Mac",
					" within 15 minutes. No data is shared before you approve."
				] })] }),
				host.remembered || host.blocked ? button("Revoke access", "stop") : !host.cleanupPending && button(host.automatic ? "Turn off automatic access" : "Cancel pairing", "stop"),
				fleet && allMachines()
			] }) : devices ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				title("Share this Mac’s dashboard"),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Choose a Mac on your Tailscale account. You’ll confirm its identity before it can use this dashboard." }),
				devices.length ? devices.map((d) => button("Pair with " + d.label, "allow", d.id, true)) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "No eligible devices found. Check Tailscale on both Macs." }),
				button("Back", "manage")
			] }) : view?.state === "pending" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				title("Waiting for " + view.label),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Check that this fingerprint matches on the data Mac. Choose Approve and remember there." }),
				code(view.fingerprint),
				fleet ? allMachines() : button("Choose another Mac", "manage")
			] }) : access ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				title("Manage access"),
				!error && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "This Mac isn’t sharing its dashboard. Each data Mac accepts one viewing Mac at a time." }), button("Share this Mac’s dashboard", "devices")] }),
				allMachines(true)
			] }) : view ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				title(view.state === "choose" ? "Choose a data Mac" : view.state === "ready" ? "Manage connection" : "Waiting for the data Mac"),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: view.state === "ready" ? "Connected to " + view.label + "." : reasons[view.state] }),
				view.hosts.map((h) => button(h.label, "choose", h.id, true)),
				view.state !== "choose" && button("Check again", "open"),
				button("Use this Mac", "local", void 0, view.hosts.length === 0 && view.state === "choose"),
				button("Share this Mac’s dashboard", "devices"),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-caption",
					children: "Use this Mac starts HQ locally. Choose it only if you want this computer’s data."
				})
			] }) : error ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				title("Connection unavailable"),
				button("Try again", "open"),
				button("Manage connection", "manage")
			] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				children: "Checking your data Mac…"
			})]
		})]
	});
}
function startOrcaPanel(render, dashboard, clear) {
	let timer;
	let epoch = 0;
	let opened = false;
	let host;
	let view;
	let devices;
	let error;
	let busy;
	let fleet = false;
	let access = false;
	let marker = takeMachineMarker();
	let overview;
	let watcher;
	let opening;
	let waiting;
	function paint() {
		render(overview ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MachineOverview, {
			overview,
			host,
			error,
			opening,
			onOpen: (id) => void run("select", id),
			onRetry: (id) => watcher?.retry(id),
			onRelist: () => watcher?.relist(),
			onManage: () => void run("manage")
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Controls, {
			host,
			view,
			devices,
			error,
			fleet,
			access,
			waiting,
			run
		}));
	}
	function showOverview(message) {
		error = message;
		view = devices = opening = waiting = void 0;
		watcher?.stop();
		overview = {
			incomplete: false,
			failed: false
		};
		paint();
		watcher = watchMachines((next) => {
			overview = next;
			paint();
		}, (next) => {
			host = next;
			paint();
		});
	}
	function schedule(action, ms, id) {
		clearTimeout(timer);
		timer = setTimeout(() => {
			if (document.hidden) schedule(action, ms, id);
			else run(action, id, true);
		}, ms);
	}
	function enter(destination, bootstrap, roster) {
		if (opened) {
			window.location.reload();
			return;
		}
		opened = true;
		const lifetime = new AbortController();
		bindDestination(destination, (manage) => {
			if (lifetime.signal.aborted) return;
			lifetime.abort();
			epoch++;
			clear();
			view = void 0;
			host = void 0;
			devices = void 0;
			error = manage ? void 0 : INTERRUPTED;
			if (fleet && !manage) {
				if (destination.local || !destination.id) showOverview(INTERRUPTED);
				else {
					error = void 0;
					waiting = {
						id: destination.id,
						label: destination.label
					};
					paint();
					schedule("select", 6e3, destination.id);
				}
				return;
			}
			paint();
			if (manage) run("manage");
			else if (!destination.local) schedule("open", 6e3);
		}, lifetime.signal, (id) => {
			if (lifetime.signal.aborted) return;
			lifetime.abort();
			epoch++;
			clear();
			render(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "p-4 text-copy text-ink-muted",
				children: "Switching machines…"
			}));
			reloadForMachine(id);
		});
		dashboard(bootstrap, roster);
		if (!destination.local) {
			const check = async () => {
				if (lifetime.signal.aborted) return;
				if (!document.hidden) await panelRequest("GET", "/api/bootstrap", void 0, lifetime.signal).catch(() => void 0);
				if (!lifetime.signal.aborted) timer = setTimeout(check, 3e4);
			};
			timer = setTimeout(check, 3e4);
			lifetime.signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
		}
	}
	async function run(action, id, background = false) {
		const leaving = action === "manage" || action === "overview";
		if (busy) {
			if (!(busy.background || busy.action === "select" && leaving) || background) return;
			busy.controller.abort();
		}
		if (leaving) marker = void 0;
		const task = busy = {
			action,
			background,
			controller: new AbortController()
		};
		const call = (name, choice) => connection(name, choice, task.controller.signal);
		clearTimeout(timer);
		watcher?.stop();
		watcher = void 0;
		const turn = ++epoch;
		error = void 0;
		access = false;
		if (action !== "select") overview = waiting = void 0;
		try {
			if (action === "open" || action === "overview") {
				action = "open";
				const info = await call("status");
				if (turn !== epoch) return;
				host = info;
				const marked = marker;
				marker = void 0;
				if (info.fleet) {
					fleet = true;
					if (!marked) {
						showOverview();
						return;
					}
					action = "select";
					id = marked;
				} else if (marked) {
					error = EXPIRED;
					paint();
					return;
				} else if (info.cleanupPending || info.blocked || info.active && !info.remembered || info.remembered && !info.local) {
					paint();
					if (!info.cleanupPending && !info.blocked) schedule("status", 2500);
					return;
				}
			}
			if (action === "select" && id) {
				if (opened && !waiting) {
					reloadForMachine(id);
					return;
				}
				const name = waiting?.label ?? overview?.machines?.find((machine) => machine.id === id)?.label ?? (view?.state === "pending" ? view.label : void 0);
				if (overview) {
					opening = id;
					paint();
				}
				const { view: next, bootstrap, roster } = splitBootstrap(await call("select", id));
				if (turn !== epoch) return;
				if (next.state === "ready") {
					if (!isSelection(next, id) || waiting && next.local) throw Error();
					if (opened) {
						reloadForMachine(id);
						return;
					}
					overview = opening = void 0;
					enter(next, bootstrap, roster);
				} else if (next.state === "pending") {
					overview = opening = void 0;
					view = next;
					paint();
					schedule("select", 4500, id);
				} else if (waiting && next.state === "unavailable") {
					view = void 0;
					paint();
					schedule("select", 12e3, id);
				} else showOverview(openFailure(next.state, name));
				return;
			}
			if (action === "devices") {
				const list = await call("devices");
				if (turn === epoch) {
					devices = list.devices;
					paint();
				}
				return;
			}
			devices = void 0;
			if ([
				"status",
				"manage",
				"allow",
				"approve",
				"cleanup",
				"stop",
				"retry-storage"
			].includes(action)) {
				const wasWaiting = action === "status" && host?.automatic;
				const state = await call(action, id);
				if (turn !== epoch) return;
				host = state;
				if (state.active || state.remembered || state.cleanupPending || state.blocked) {
					paint();
					if (!state.cleanupPending && !state.blocked) schedule("status", 2500);
					return;
				}
				if (fleet) {
					view = void 0;
					if (wasWaiting) showOverview();
					else {
						access = true;
						paint();
						schedule("status", 2500);
					}
					return;
				}
				action = wasWaiting ? "open" : "scan";
			}
			const { view: next, bootstrap } = splitBootstrap(await call(action, id));
			if (turn !== epoch) return;
			if (action === "choose" && next.state !== "ready" && next.state !== "pending") {
				error = next.state === "unverified" || next.state === "changed" ? reasons[next.state] : "Could not switch to that Mac. Choose a data Mac to continue.";
				const choices = await call("scan");
				if (turn === epoch) {
					view = choices;
					paint();
				}
				return;
			}
			view = next;
			if (next.state === "ready" && action !== "scan") {
				enter(next, bootstrap);
				return;
			}
			paint();
			if (next.state === "pending" && next.id) schedule("choose", 4500, next.id);
			if (next.state === "unavailable" && action !== "scan") schedule("open", 12e3);
		} catch {
			if (turn !== epoch) return;
			if (action === "select") {
				const name = waiting?.label ?? overview?.machines?.find((machine) => machine.id === id)?.label;
				showOverview(name ? `Couldn’t open ${name}. Choose it again from the list.` : EXPIRED);
				return;
			}
			if (action === "choose") view = {
				state: "choose",
				hosts: []
			};
			error = "Could not complete the request. Check Orca and Tailscale on both Macs.";
			if ([
				"stop",
				"approve",
				"allow",
				"cleanup",
				"manage",
				"retry-storage"
			].includes(action)) try {
				const recovered = await call("status");
				if (turn !== epoch) return;
				host = recovered;
			} catch {
				if (turn !== epoch) return;
				error = "Check the sharing status on the data Mac before continuing.";
			}
			if (fleet && action !== "open") {
				access = true;
				schedule("status", 2500);
			}
			paint();
		} finally {
			if (busy === task) busy = void 0;
		}
	}
	paint();
	run("open");
}
export { startOrcaPanel };
