import { r as __toESM } from "../host/runtime/app/dist/client/assets/rolldown-runtime-SbdDWaPq.js";
import { $ as CrewArt, _t as PageHeader, at as StatusTag, dt as useMediaQuery, ot as statusAppearance, r as isPaseoBrowser, rt as useNow } from "./index-kThv_S0e.js";
import { a as ClaudeHooksSwitch, c as useHq, i as wasShown, o as HOOKS_COPY, r as markShown, t as HQ_HOOKS_PROMPT_KEY } from "./shownOnce-DPDisjo1.js";
import { h as cx, i as dotJoin, m as Icon, n as count$1, s as int, w as isUniversal } from "./format-B0ID5lfq.js";
import { _ as SOURCE_NAMES, g as SOURCES_COPY, t as Buddy, v as STATUS_TEXT, x as PROVIDER_NAMES } from "./Buddy-K_Y5Dlae.js";
import { F as Link, _ as Dialog, it as require_react, m as Button, p as DialogHeader, rt as require_jsx_runtime } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
// src/client/features/hq/sessions.ts
var hasReportedBackgroundWork = (agent) => agent.backgroundWork?.stale === false || agent.backgroundSubagent === true;
var hasBackgroundWork = (agent) => agent.backgroundWorkActive === true || hasReportedBackgroundWork(agent);
var isWorking = (agent) => agent.state === "working" || agent.state === "starting" && agent.confirmedEmpty !== true || agent.backgroundWorkActive === true;
var isReadyToReview = (agent) => (agent.state === "finished" || agent.state === "idle") && agent.reviewPending === true;
var hasActionableError = (agent) => agent.state === "error" && agent.reviewPending !== false;
var time$1 = (instant) => instant === null ? 0 : Date.parse(instant);
/** Oldest first, so a new agent joins the end and the order does not move between polls. */
function byStart(a, b) {
	return time$1(a.startedAt ?? a.since) - time$1(b.startedAt ?? b.since) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}
function count(node) {
	return 1 + node.children.reduce((sum, child) => sum + count(child), 0);
}
function hasWaiting(node) {
	return node.agent.state === "waiting" || node.children.some(hasWaiting);
}
/**
* Sessions in display order: those with a waiting agent first, then those with a working one, then the rest; newest root first
* within each. An agent joins its parent only when the parent is on the roster; any other agent starts a session of its own
* (`parentAway` says why). A parent cycle cannot hide anyone: the agents left over become roots.
*/
function buildSessions(agents) {
	const byId = new Map(agents.map((agent) => [agent.id, agent]));
	const childrenOf = /* @__PURE__ */ new Map();
	const roots = [];
	for (const agent of agents) {
		const parent = agent.parentId !== null && agent.parentId !== agent.id ? agent.parentId : null;
		if (parent !== null && byId.has(parent)) childrenOf.set(parent, [...childrenOf.get(parent) ?? [], agent]);
		else roots.push(agent);
	}
	const seen = /* @__PURE__ */ new Set();
	const grow = (agent) => {
		seen.add(agent.id);
		return {
			agent,
			children: (childrenOf.get(agent.id) ?? []).filter((child) => !seen.has(child.id)).sort(byStart).map(grow)
		};
	};
	const sessions = roots.map(grow);
	for (const agent of agents) if (!seen.has(agent.id)) sessions.push(grow(agent));
	const rank = (session) => session.waiting ? 0 : containsState(session.root, "working") ? 1 : 2;
	return sessions.map((root) => ({
		id: root.agent.id,
		root,
		size: count(root),
		waiting: hasWaiting(root)
	})).sort((a, b) => rank(a) - rank(b) || time$1(b.root.agent.startedAt ?? b.root.agent.since) - time$1(a.root.agent.startedAt ?? a.root.agent.since) || (a.id < b.id ? -1 : 1));
}
function containsState(node, state) {
	return node.agent.state === state || node.children.some((child) => containsState(child, state));
}
var RECENT_IDLE_RANK = 4;
function focusRank(agent) {
	if (agent.state === "waiting") return 0;
	if (hasActionableError(agent)) return 1;
	if (isWorking(agent) || hasReportedBackgroundWork(agent)) return 2;
	if (isReadyToReview(agent)) return 3;
	return RECENT_IDLE_RANK;
}
function visibleNode(node) {
	const children = node.children.map(visibleNode).filter((child) => child !== null);
	if (node.agent.confirmedEmpty && children.length === 0 && focusRank(node.agent) === RECENT_IDLE_RANK) return null;
	return {
		agent: node.agent,
		children
	};
}
function crewRank(node) {
	return Math.min(focusRank(node.agent), ...node.children.map(crewRank));
}
function crewActivity(node) {
	return Math.max(time$1(node.agent.lastActivityAt ?? node.agent.since), ...node.children.map(crewActivity));
}
/** Focus is decided for the entire crew, and an inactive crew's recency includes its helpers. */
function groupSessions(agents) {
	const focus = [];
	const recentIdle = [];
	for (const session of buildSessions(agents)) {
		const root = visibleNode(session.root);
		if (root === null) continue;
		const visible = {
			...session,
			root,
			size: count(root)
		};
		const rank = crewRank(root);
		if (rank === RECENT_IDLE_RANK) recentIdle.push({
			session: visible,
			activity: crewActivity(root)
		});
		else focus.push({
			session: visible,
			rank
		});
	}
	return {
		focus: focus.sort((a, b) => a.rank - b.rank).map(({ session }) => session),
		recentIdle: recentIdle.sort((a, b) => b.activity - a.activity).map(({ session }) => session)
	};
}
// src/client/features/hq/copy.ts
var HQ_COPY = {
	title: "HQ",
	loading: "Loading HQ…",
	sessions: "Sessions",
	recentIdle: "Recent idle",
	/** The accessible name of one session's list: its root's name, then how many agents it holds. */
	sessionList: (name, agents) => `${name}: ${agents === 1 ? "1 agent" : `${int(agents)} agents`}`,
	noName: "No name recorded",
	otherProvider: "Other agent",
	parentAway: "Started by an agent that isn’t listed",
	truncated: "The roster was cut to fit, so some agents aren’t shown.",
	unavailable: "Live agents aren’t available in this session.",
	quiet: "A quiet one. No agents are running right now.",
	noAgents: "No agents to show right now.",
	setupIncomplete: {
		before: "Live agents appear once setup is finished. ",
		link: "Go to Setup"
	},
	requestError: {
		title: "Couldn’t load HQ",
		stale: "Couldn’t refresh HQ. The list below is the last one it received.",
		body: "Nothing on this computer has changed. It will keep trying.",
		retry: "Retry"
	},
	feed: {
		starting: "Starting…",
		notFound: "Not found",
		denied: "Access denied",
		failed: "Unavailable",
		unavailable: "Not available in this session",
		/** What to do about a Claude Code or Codex feed that cannot read its sessions (Paseo's own lines are in `FeedLine`). */
		deniedDetail: (name) => `${name}’s data is here but couldn’t be read. Allow read access, then reload this page.`,
		failedDetail: (name) => `${name}’s recent sessions couldn’t be read. It will keep trying.`
	}
};
var recentIdleLabel = (count) => `${HQ_COPY.recentIdle} (${int(count)})`;
/** Use the roster's opaque identity to distinguish a child with a generic or missing label. */
function agentDisplayTitle(agent) {
	const title = agent.title?.trim() || null;
	if (agent.kind === "child" && (title === null || /^(default|general-purpose|worker)$/i.test(title))) return `${title ?? "Subagent"} · ${agent.id.slice(-6)}`;
	return title;
}
/** "Claude Code", "Codex", "Other agent". */
function providerName(provider) {
	if (provider === "antigravity") return "Antigravity";
	return provider === "other" ? HQ_COPY.otherProvider : PROVIDER_NAMES[provider];
}
/** The name of a feed: Paseo, Claude Code or Codex (the words the Sources screen uses). */
function feedName(feed) {
	return SOURCE_NAMES[feed.id];
}
var WORKING = {
	thinking: "Thinking",
	responding: "Responding",
	reading: "Reading",
	editing: "Editing",
	command: "Running a command",
	delegating: "Delegating",
	planning: "Planning",
	tool: "Using a tool",
	none: "Working"
};
var WAITING = {
	permission: "Needs you: permission",
	question: "Needs you: question",
	plan_approval: "Needs you: plan approval"
};
/** "12 min", "2 h 5 min", "3 d": how long ago, coarse on purpose. Under a minute reads "under a minute". */
function elapsed(sinceMs, nowMs) {
	const minutes = Math.max(0, Math.floor((nowMs - sinceMs) / 6e4));
	if (minutes < 1) return "under a minute";
	if (minutes < 60) return `${minutes} min`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return minutes % 60 === 0 ? `${hours} h` : `${hours} h ${minutes % 60} min`;
	return `${Math.floor(hours / 24)} d`;
}
function backgroundWorkWords(work, nowMs) {
	if (!work) return "";
	return dotJoin([
		work.subagents > 0 && count$1(work.subagents, "background subagent"),
		work.shellJobs > 0 && count$1(work.shellJobs, "shell job"),
		work.monitors > 0 && count$1(work.monitors, "monitor"),
		`last reported ${elapsed(Date.parse(work.reportedAt), nowMs)} ago`
	]);
}
/**
* What an agent is doing, in words: "Editing", "Needs you: permission", "May be waiting for you" (a waiting state that was
* inferred from silence, not reported), "Idle for 12 min". Reported background work includes the age of the reading.
*/
function stateWords(agent, nowMs) {
	return dotJoin([
		foregroundWords(agent, nowMs),
		agent.backgroundSubagent && "Background subagent reported",
		backgroundWorkWords(agent.backgroundWork, nowMs)
	]);
}
function foregroundWords(agent, nowMs) {
	if (agent.state === "idle" || agent.state === "finished") {
		const followUp = dotJoin([isReadyToReview(agent) && "Ready to review", agent.backgroundWorkActive && "Background work running"]);
		if (followUp || agent.backgroundSubagent) return followUp;
	}
	switch (agent.state) {
		case "starting": return "Starting";
		case "working": return WORKING[agent.activity];
		case "waiting":
			if (agent.confidence === "inferred") return "May be waiting for you";
			return agent.waitReason ? WAITING[agent.waitReason] : "Needs you";
		case "idle": return `Idle for ${elapsed(Date.parse(agent.since), nowMs)}`;
		case "error": return "Something went wrong";
		case "finished": return "Finished";
	}
}
/** The line under an agent's name: provider, recorded model, then where it works. */
function agentMeta(agent) {
	const neon = agent.model && /^gemini-4-neon(?:-(low|medium|high|xhigh))?$/.exec(agent.model);
	const effort = neon && neon[1] || agent.thinking;
	const model = neon ? "Gemini 4 Neon" : agent.model;
	return dotJoin([
		providerName(agent.provider),
		model && (effort ? `${model} (${effort})` : model),
		agent.repo ?? (agent.workspace === agent.title ? null : agent.workspace),
		agent.parentAway && HQ_COPY.parentAway
	]);
}
function summaryLine(agents) {
	const tally = (predicate) => agents.filter(predicate).length;
	const parts = [
		[tally(isWorking), "working"],
		[tally((a) => !isWorking(a) && a.backgroundWork?.stale === false), "with background work reported"],
		[tally((a) => a.state === "waiting" && a.confidence === "reported"), "needs you"],
		[tally((a) => a.state === "waiting" && a.confidence === "inferred"), "may need you"],
		[tally(isReadyToReview), "ready to review"],
		[tally(hasActionableError), "with an error"]
	];
	return dotJoin(parts.map(([n, label]) => n > 0 && `${int(n)} ${label}`));
}
/** What the quiet state's drawing says on its own sign and note (decorative: the footnote `HQ_COPY.quiet` is the statement). */
var AFK_COPY = {
	sign: "AFK",
	/** One word a line, on the sticky note. */
	note: ["back", "soon"]
};
/** The scene's own words (the roster stays the full account; see `stateWords`). */
var SCENE_COPY = {
	heading: "HQ, today",
	solo: "solo",
	/** On the sign of a room of one whose parent is not on the roster (the roster's longer line is `HQ_COPY.parentAway`). */
	parentAway: "parent away",
	captain: (helpers) => `captain + ${int(helpers)}`,
	idle: (since) => `idle ${since}`,
	bench: (helpers) => `+${int(helpers)}`
};
var SCENE_WORKING = {
	thinking: "thinking",
	responding: "replying",
	reading: "reading",
	editing: "editing",
	command: "running",
	delegating: "delegating",
	planning: "planning",
	tool: "using a tool",
	none: "working"
};
/**
* The short state under a character in the scene: lowercase, a word or two, so six fit along one floor. A waiting state that was only
* inferred ends in a question mark, as the roster says it "may be waiting".
*/
function sceneCaption(agent) {
	if (isReadyToReview(agent)) return "review";
	if (agent.state === "idle" || agent.state === "finished") {
		if (agent.backgroundWorkActive) return "working";
		if (hasReportedBackgroundWork(agent)) return "reported work";
	}
	switch (agent.state) {
		case "starting": return "starting";
		case "working": return SCENE_WORKING[agent.activity];
		case "waiting": return agent.confidence === "inferred" ? "needs you?" : "needs you";
		case "idle": return "idle";
		case "error": return "error";
		case "finished": return "done";
	}
}
// src/client/features/hq/FeedLine.tsx
var import_jsx_runtime = require_jsx_runtime();
function wordsFor(feed) {
	switch (feed.status) {
		case "live":
		case "setup_incomplete": return null;
		case "notrunning": return {
			kind: "notfound",
			tag: STATUS_TEXT.notRunning,
			detail: SOURCES_COPY.local.paseoNotRunning
		};
		case "needspassword": return {
			kind: "denied",
			tag: STATUS_TEXT.needsPassword,
			detail: SOURCES_COPY.local.paseoPassword
		};
		case "starting": return {
			kind: "checking",
			tag: HQ_COPY.feed.starting
		};
		case "notfound": return {
			kind: "notfound",
			tag: HQ_COPY.feed.notFound,
			...feed.id === "paseo" ? {} : { detail: SOURCES_COPY.local.notFound }
		};
		case "denied": return {
			kind: "denied",
			tag: HQ_COPY.feed.denied,
			...feed.id === "paseo" ? {} : { detail: HQ_COPY.feed.deniedDetail(feedName(feed)) }
		};
		case "failed": return {
			kind: "failed",
			tag: HQ_COPY.feed.failed,
			...feed.id === "paseo" ? {} : { detail: HQ_COPY.feed.failedDetail(feedName(feed)) }
		};
		case "unavailable": return {
			kind: "none",
			tag: HQ_COPY.feed.unavailable
		};
	}
}
function FeedLine({ feed }) {
	const words = wordsFor(feed);
	if (!words) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
		className: "flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-ink-muted",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
				className: "font-bold text-ink",
				children: feedName(feed)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusTag, {
				kind: words.kind,
				children: words.tag
			}),
			words.detail && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "min-w-0",
				children: words.detail
			})
		]
	});
}
/** Setup has not been finished, so no feed has started: one line with the way forward. */
function SetupLine() {
	const copy = HQ_COPY.setupIncomplete;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
		className: "text-copy text-ink-muted",
		children: [copy.before, /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
			to: "/setup",
			className: "font-semibold",
			children: copy.link
		})]
	});
}
// src/client/features/hq/HooksFirstRun.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var COPY = HOOKS_COPY;
function HooksFirstRun({ state, ready }) {
	const [open, setOpen] = (0, import_react.useState)(false);
	const [asked, setAsked] = (0, import_react.useState)(false);
	if (!asked && ready && state === "off" && !wasShown("agent-productivity:hq-hooks-prompt-shown")) {
		setAsked(true);
		setOpen(true);
	}
	(0, import_react.useEffect)(() => {
		if (open && state !== "off") markShown(HQ_HOOKS_PROMPT_KEY);
	}, [open, state]);
	const close = () => {
		markShown(HQ_HOOKS_PROMPT_KEY);
		setOpen(false);
	};
	if (!asked) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Dialog, {
		isOpen: open,
		onOpenChange: (next) => !next && close(),
		width: 560,
		children: open && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex min-h-0 flex-1 flex-col gap-3",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogHeader, {
					title: COPY.heading,
					onOpenChange: (next) => !next && close()
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "max-w-[60ch] text-caption text-ink-muted",
						children: [
							COPY.scope,
							" ",
							COPY.firstTime.foundLater
						]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClaudeHooksSwitch, { state })]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex shrink-0 justify-end",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: state === "off" ? COPY.firstTime.notNow : COPY.firstTime.done,
						size: "sm",
						variant: "secondary",
						className: "max-[719px]:min-h-11",
						onClick: close
					})
				})
			]
		})
	});
}
// src/client/features/hq/Roster.tsx
var BUDDY_KIND = {
	codex: "codex",
	claude: "claude",
	antigravity: "antigravity",
	other: "unknown"
};
var MOOD = {
	starting: "awake",
	working: "awake",
	waiting: "awake",
	idle: "sleep",
	error: "dizzy",
	finished: "sleep"
};
/** A state that needs the owner or went wrong also gets an icon beside its words; the words carry the meaning. */
var MARK = {
	waiting: "warn",
	error: "error"
};
function State$1({ agent, nowMs }) {
	const kind = MARK[agent.state];
	const appearance = kind ? statusAppearance(kind) : null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: cx("inline-flex min-w-0 items-center gap-[5px] text-caption", appearance ? `${appearance.toneClass} font-semibold` : "text-ink-muted", agent.state === "working" && "text-ink"),
		children: [appearance && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: appearance.icon }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "[overflow-wrap:anywhere]",
			children: stateWords(agent, nowMs)
		})]
	});
}
function rowMeta(agent) {
	const { orcaWorkspace, repo, title } = agent;
	if (!orcaWorkspace || !repo || orcaWorkspace === title) return agentMeta(agent);
	return agentMeta({
		...agent,
		repo: dotJoin([repo, orcaWorkspace])
	});
}
var MAX_INDENTED_LEVELS = 3;
function Row({ node, nowMs, depth = 0 }) {
	const { agent } = node;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: "min-w-0",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex min-w-0 items-start gap-3 py-2",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
				kind: BUDDY_KIND[agent.provider],
				mood: hasBackgroundWork(agent) && agent.state !== "error" ? "awake" : MOOD[agent.state],
				size: 28,
				className: "mt-0.5"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-copy font-semibold text-ink [overflow-wrap:anywhere]",
						children: agentDisplayTitle(agent) ?? HQ_COPY.noName
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-caption text-ink-muted [overflow-wrap:anywhere]",
						children: rowMeta(agent)
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(State$1, {
					agent,
					nowMs
				})]
			})]
		}), node.children.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
			className: depth < MAX_INDENTED_LEVELS ? "ml-3.5 border-l border-border pl-4 max-[719px]:pl-3" : void 0,
			children: node.children.map((child) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Row, {
				node: child,
				nowMs,
				depth: depth + 1
			}, child.agent.id))
		})]
	});
}
function SessionCard({ session, nowMs }) {
	const name = agentDisplayTitle(session.root.agent) ?? HQ_COPY.noName;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
		className: cx("min-w-0 rounded-md border px-4 py-2 shadow-card", session.waiting ? "border-warning bg-warning-surface" : "border-border bg-surface"),
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
			"aria-label": HQ_COPY.sessionList(name, session.size),
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Row, {
				node: session.root,
				nowMs
			})
		})
	});
}
function Roster({ sessions, nowMs, label = HQ_COPY.sessions }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		"aria-label": label,
		className: "flex flex-col gap-3",
		children: sessions.map((session) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionCard, {
			session,
			nowMs
		}, session.id))
	});
}
function RecentIdle({ sessions, nowMs }) {
	const [open, setOpen] = (0, import_react.useState)(false);
	const id = (0, import_react.useId)();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-w-0 rounded-md border border-border bg-surface shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
			type: "button",
			"aria-controls": id,
			"aria-expanded": open,
			onClick: () => setOpen((current) => !current),
			className: "flex min-h-11 w-full items-center gap-2 rounded-md px-4 text-left text-copy font-semibold text-ink",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
				name: open ? "chevronDown" : "chevronRight",
				className: "text-ink-muted"
			}), recentIdleLabel(sessions.length)]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			id,
			hidden: !open,
			className: "px-3 pb-3",
			children: open && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Roster, {
				sessions,
				nowMs,
				label: HQ_COPY.recentIdle
			})
		})]
	});
}
// src/client/features/hq/OrcaActivity.tsx
var ORCA_COPY = {
	title: "Orca activity",
	partial: "Some Orca activity may be missing.",
	state: {
		working: "Working",
		blocked: "Blocked",
		waiting: "Needs you",
		done: "Done"
	}
};
/** Lower comes first: what needs the owner, then what is running. */
var URGENCY = {
	blocked: 0,
	waiting: 0,
	working: 1,
	done: 2
};
/** Orca's name and place for the agent, and its state only where HQ had merely inferred one. An error is never covered. */
function withOrca(agent, orca) {
	const named = {
		...agent,
		title: orca.title ?? agent.title,
		workspace: orca.workspace,
		orcaWorkspace: orca.workspace
	};
	if (agent.confidence !== "inferred" || agent.state === "error" || orca.state === "done") return named;
	const state = orca.state === "working" ? "working" : "waiting";
	if (state === agent.state) return {
		...named,
		confidence: "reported",
		waitReason: agent.waitReason === "permission" ? null : agent.waitReason
	};
	return {
		...named,
		state,
		confidence: "reported",
		activity: "none",
		waitReason: null,
		since: orca.since
	};
}
/** One row per agent: an exact match joins its roster row (the most urgent entry, if listed twice); the rest stand alone. */
function mergeOrca(agents, reported) {
	const listed = new Map(agents.map((agent) => [agent.id, agent.provider]));
	const matched = /* @__PURE__ */ new Map();
	const unmatched = [];
	for (const orca of [...reported].sort((a, b) => URGENCY[a.state] - URGENCY[b.state])) if (orca.agentId === null || orca.provider === "other" || listed.get(orca.agentId) !== orca.provider) unmatched.push(orca);
	else if (!matched.has(orca.agentId)) matched.set(orca.agentId, orca);
	return {
		agents: agents.map((agent) => {
			const orca = matched.get(agent.id);
			return orca ? withOrca(agent, orca) : agent;
		}),
		unmatched
	};
}
function State({ agent, nowMs }) {
	const appearance = agent.state === "blocked" || agent.state === "waiting" ? statusAppearance("warn") : null;
	const words = ORCA_COPY.state[agent.state];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: cx("inline-flex min-w-0 items-center gap-[5px] text-caption", appearance ? `${appearance.toneClass} font-semibold` : "text-ink-muted", agent.state === "working" && "text-ink"),
		children: [appearance && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: appearance.icon }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: agent.state === "done" ? `${words} ${elapsed(Date.parse(agent.since), nowMs)} ago` : words })]
	});
}
function OrcaActivity({ agents, nowMs }) {
	const id = (0, import_react.useId)();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-w-0 rounded-md border border-border bg-surface px-4 py-2 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
			id,
			className: "py-2 text-copy font-semibold text-ink",
			children: ORCA_COPY.title
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
			"aria-labelledby": id,
			children: agents.map((agent, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
				className: "flex min-w-0 items-start gap-3 py-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
					kind: BUDDY_KIND[agent.provider],
					mood: agent.state === "done" ? "sleep" : "awake",
					size: 28,
					className: "mt-0.5"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "min-w-0",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-copy font-semibold text-ink [overflow-wrap:anywhere]",
							children: agent.title ?? HQ_COPY.noName
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-caption text-ink-muted [overflow-wrap:anywhere]",
							children: dotJoin([providerName(agent.provider), agent.workspace === agent.title ? null : agent.workspace])
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(State, {
						agent,
						nowMs
					})]
				})]
			}, index))
		})]
	});
}
// src/client/features/hq/motion.ts
/** The ink's line boil: the group steps between three wobble filters about four times a second. The three entries stagger the groups. */
var BOIL = [
	"[filter:var(--hq-wobble-a)] motion-safe:animate-[hq-boil_0.75s_steps(1,end)_infinite]",
	"[filter:var(--hq-wobble-a)] motion-safe:animate-[hq-boil_0.75s_steps(1,end)_infinite] motion-safe:[animation-delay:-0.25s]",
	"[filter:var(--hq-wobble-a)] motion-safe:animate-[hq-boil_0.75s_steps(1,end)_infinite] motion-safe:[animation-delay:-0.5s]"
];
/** A scribble drawn three ways, one visible at a time (the other two carry `opacity="0"` at rest). */
var SCRIB = [
	"motion-safe:animate-[hq-flick3_1.2s_steps(1,end)_infinite]",
	"motion-safe:animate-[hq-flick3_1.2s_steps(1,end)_infinite] motion-safe:[animation-delay:-0.8s]",
	"motion-safe:animate-[hq-flick3_1.2s_steps(1,end)_infinite] motion-safe:[animation-delay:-0.4s]"
];
/** Two frames, one visible at a time: a cursor, steam, a pennant. */
var FLICK = ["motion-safe:animate-[hq-flick2_1s_steps(1,end)_infinite]", "motion-safe:animate-[hq-flick2_1s_steps(1,end)_infinite] motion-safe:[animation-delay:-0.5s]"];
/** Thinking dots light up in turn. */
var DOT = [
	"motion-safe:animate-[hq-dot_1.2s_steps(1,end)_infinite]",
	"motion-safe:animate-[hq-dot_1.2s_steps(1,end)_infinite] motion-safe:[animation-delay:-0.8s]",
	"motion-safe:animate-[hq-dot_1.2s_steps(1,end)_infinite] motion-safe:[animation-delay:-0.4s]"
];
/** z marks drift up and fade. */
var ZED = [
	"[transform-box:fill-box] origin-center motion-safe:animate-[hq-zed_2.4s_steps(5,end)_infinite]",
	"[transform-box:fill-box] origin-center motion-safe:animate-[hq-zed_2.4s_steps(5,end)_infinite] motion-safe:[animation-delay:-0.8s]",
	"[transform-box:fill-box] origin-center motion-safe:animate-[hq-zed_2.4s_steps(5,end)_infinite] motion-safe:[animation-delay:-1.6s]"
];
/** The question bubble bobs. */
var BOB = "[transform-box:fill-box] origin-[50%_100%] motion-safe:animate-[hq-bob_1.2s_steps(1,end)_infinite]";
/** The error mark shakes. */
var SHAKE = "[transform-box:fill-box] origin-[50%_100%] motion-safe:animate-[hq-shake_0.6s_steps(1,end)_infinite]";
/** A reader's sheet tilts. */
var TILT = "[transform-box:fill-box] origin-[0%_100%] motion-safe:animate-[hq-tilt_1.6s_steps(1,end)_infinite]";
/** An empty chair's backrest swings round and back: the half-turn of a swivel left spinning, in six steps. Turns about the chair's pole. */
var SWIVEL = "[transform-box:view-box] [transform-origin:0_0] motion-safe:animate-[hq-swivel_3.6s_steps(1,end)_infinite]";
// src/client/features/hq/art.tsx
function FoxBody() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-303 -172)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-claude stroke-series-claude",
				d: "M285.5 133.6 Q283.6 129.5 282.2 125.1 Q288.0 126.2 293.7 127.4 Q289.5 130.3 285.5 133.6Z",
				fillOpacity: "0.55",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-claude stroke-series-claude",
				d: "M312.7 127.4 Q318.2 126.2 323.9 125.5 Q322.7 129.7 321.4 133.9 Q317.1 130.6 312.7 127.4Z",
				fillOpacity: "0.55",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-claude stroke-series-claude",
				d: "M309.1 127.0 C312.6 127.9 316.9 129.2 319.8 131.5 C322.6 133.7 324.9 136.9 326.2 140.4 C327.5 143.9 328.2 148.9 327.7 152.7 C327.2 156.4 325.6 160.1 323.2 162.8 C320.9 165.5 316.8 167.3 313.6 168.8 C310.3 170.4 307.3 172.2 303.7 172.3 C300.2 172.3 295.7 171.0 292.3 169.2 C289.0 167.4 285.7 164.7 283.5 161.7 C281.3 158.7 279.6 154.5 279.3 151.0 C279.1 147.4 280.4 143.6 281.8 140.3 C283.3 137.1 285.3 134.0 288.2 131.7 C291.1 129.4 295.6 127.1 299.1 126.3 C302.6 125.5 305.7 126.2 309.1 127.0Z",
				fillOpacity: "0.55",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-claude stroke-series-claude",
				d: "M325.9 156.9 C325.2 158.4 322.0 163.2 319.6 165.5 C317.2 167.8 314.3 169.4 311.6 170.4 C308.8 171.4 305.7 171.6 303.0 171.6 C300.4 171.6 298.4 171.6 295.7 170.6 C293.0 169.5 289.2 167.0 287.0 165.0 C284.7 163.1 282.0 159.6 282.2 158.8 C282.3 157.9 285.4 159.2 288.0 159.9 C290.7 160.6 294.8 162.4 298.3 162.9 C301.8 163.3 305.7 163.3 309.0 162.8 C312.3 162.3 315.7 160.8 318.2 159.8 C320.7 158.7 322.7 156.8 324.0 156.3 C325.3 155.8 326.7 155.3 325.9 156.9Z",
				fillOpacity: "0.3",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-surface stroke-surface",
				d: "M281.2 157.7 C281.2 158.8 286.6 165.6 288.0 166.4 C289.4 167.3 288.9 163.9 289.6 163.0 C290.2 162.1 292.2 161.7 291.9 161.2 C291.7 160.6 289.8 160.3 288.0 159.7 C286.2 159.1 281.2 156.6 281.2 157.7Z",
				fillOpacity: "0.8",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-surface stroke-surface",
				d: "M301.2 146.9 C303.4 146.7 306.3 147.0 308.2 147.5 C310.0 148.1 311.7 149.1 312.4 150.0 C313.1 151.0 313.1 152.3 312.4 153.2 C311.6 154.2 309.6 155.0 307.8 155.6 C306.0 156.1 303.4 156.6 301.3 156.4 C299.2 156.2 296.6 155.4 295.2 154.5 C293.8 153.7 293.1 152.4 293.1 151.4 C293.1 150.5 293.7 149.5 295.1 148.7 C296.4 148.0 299.0 147.1 301.2 146.9Z",
				fillOpacity: "0.6",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M284.7 132.9 Q283.1 128.8 281.7 124.7 Q287.5 125.6 293.2 126.8",
				strokeWidth: "2.1"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "stroke-ink-muted",
				d: "M288.0 129.1 Q286.2 128.0 284.6 126.8",
				strokeWidth: "1.3"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M312.2 126.7 Q317.9 125.8 323.5 124.8 Q322.0 128.9 320.6 133.0",
				strokeWidth: "2.1"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "stroke-ink-muted",
				d: "M317.4 129.0 Q319.0 127.9 320.7 126.9",
				strokeWidth: "1.3"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M298.2 123.3 C299.8 123.6 304.8 124.1 307.9 125.0 C310.9 125.9 313.8 127.0 316.4 128.6 C319.1 130.3 322.3 132.6 324.0 135.1 C325.6 137.7 326.0 140.8 326.4 143.9 C326.8 147.0 327.1 150.7 326.6 153.6 C326.0 156.6 324.8 159.1 323.0 161.7 C321.2 164.2 318.5 167.2 315.8 168.9 C313.2 170.6 310.0 171.3 306.9 171.7 C303.8 172.2 300.2 172.3 297.2 171.6 C294.1 170.9 290.9 169.2 288.5 167.4 C286.1 165.7 284.4 163.8 282.7 161.2 C281.0 158.6 278.8 154.8 278.2 151.8 C277.5 148.8 277.9 146.0 278.6 143.0 C279.4 140.0 280.7 136.5 282.6 133.9 C284.4 131.3 287.0 129.3 289.7 127.5 C292.4 125.7 296.9 123.5 298.7 123.1 C300.5 122.7 300.3 124.7 300.6 125.0",
				strokeWidth: "2.4"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M325.2 155.7 C324.9 155.7 324.8 155.0 323.5 155.6 C322.1 156.2 319.8 158.2 317.3 159.3 C314.8 160.4 311.6 161.5 308.3 162.1 C305.0 162.7 300.8 163.2 297.4 162.8 C293.9 162.3 290.6 160.7 287.7 159.4 C284.7 158.1 281.0 155.5 279.7 154.7",
				strokeWidth: "2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M287.8 166.3 C288.1 165.7 288.6 163.8 289.2 162.9 C289.8 162.0 291.2 161.3 291.6 160.9",
				strokeWidth: "1.5"
			})
		]
	});
}
function FoxFace() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-303 -172)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				className: "fill-critter-ink stroke-none",
				cx: "295.5",
				cy: "145.6",
				r: "3.1"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				className: "fill-critter-ink stroke-none",
				cx: "309.9",
				cy: "145.6",
				r: "3.1"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				className: "fill-ink stroke-none",
				cx: "302.7",
				cy: "150.4",
				r: "1.4"
			})
		]
	});
}
function Pennant() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-303 -172)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M309.3 127.4 C309.8 125.9 311.6 121.4 312.4 118.4 C313.3 115.3 314.3 110.5 314.6 108.9",
				strokeWidth: "1.8"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
				className: FLICK[0],
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					className: "fill-action stroke-action",
					d: "M315.6 109.8 Q322.9 112.1 330.1 114.8 Q323.3 117.6 316.2 119.8 Q315.7 114.8 315.6 109.8Z",
					fillOpacity: "0.4",
					strokeOpacity: "0.35",
					strokeWidth: "1.2"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					d: "M314.7 109.0 Q322.3 110.9 329.6 113.9 Q322.6 116.4 315.6 119.2 Q315.1 114.1 314.6 109.0 Q316.7 109.3 318.9 109.5",
					strokeWidth: "1.6"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
				className: FLICK[1],
				opacity: "0",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					className: "fill-action stroke-action",
					d: "M315.5 109.9 Q322.1 112.9 328.8 115.7 Q322.7 117.4 316.5 119.0 Q316.0 114.5 315.5 109.9Z",
					fillOpacity: "0.4",
					strokeOpacity: "0.35",
					strokeWidth: "1.2"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					d: "M314.6 109.0 Q321.4 112.3 328.3 115.2 Q321.9 117.0 315.5 118.6 Q315.0 114.0 314.7 109.3 Q317.0 110.1 319.3 111.2",
					strokeWidth: "1.6"
				})]
			})
		]
	});
}
function FoxAsleep() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-591.5 -172)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-claude stroke-series-claude",
				d: "M575.3 141.6 Q574.4 138.9 573.2 136.2 Q577.5 135.8 581.8 135.6 Q578.4 138.5 575.3 141.6Z",
				fillOpacity: "0.55",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-claude stroke-series-claude",
				d: "M603.4 135.0 Q607.7 135.6 611.9 136.4 Q611.0 139.2 609.9 141.8 Q606.7 138.3 603.4 135.0Z",
				fillOpacity: "0.55",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-claude stroke-series-claude",
				d: "M598.2 133.5 C601.2 134.3 603.9 134.9 606.2 136.9 C608.5 139.0 610.9 142.8 612.0 145.7 C613.1 148.7 613.1 151.5 612.7 154.4 C612.4 157.3 611.8 160.7 609.9 163.3 C608.0 165.9 604.4 168.7 601.5 170.0 C598.5 171.4 595.2 171.6 592.1 171.5 C589.0 171.5 585.4 171.0 582.7 169.6 C580.1 168.3 578.0 166.0 576.3 163.5 C574.5 160.9 572.8 157.4 572.5 154.4 C572.1 151.3 573.2 148.0 574.3 145.1 C575.5 142.2 577.1 139.2 579.4 137.1 C581.7 135.0 584.9 132.9 588.1 132.3 C591.2 131.7 595.2 132.8 598.2 133.5Z",
				fillOpacity: "0.55",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-claude stroke-series-claude",
				d: "M612.9 155.6 C612.8 157.3 611.1 161.3 609.4 163.6 C607.7 165.9 605.3 168.1 602.6 169.5 C599.8 170.9 596.2 172.1 592.8 172.1 C589.5 172.0 585.5 171.0 582.5 169.3 C579.5 167.6 576.5 164.3 574.9 161.9 C573.3 159.4 572.7 156.2 573.0 154.6 C573.3 153.0 574.8 152.1 576.6 152.1 C578.3 152.0 580.7 153.7 583.4 154.2 C586.1 154.8 589.5 155.3 592.7 155.3 C595.8 155.3 599.4 154.5 602.2 154.1 C605.0 153.8 607.7 153.1 609.5 153.4 C611.3 153.6 612.9 153.9 612.9 155.6Z",
				fillOpacity: "0.3",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-surface stroke-surface",
				d: "M572.2 153.5 C571.7 154.7 572.2 158.4 573.1 158.9 C574.0 159.4 576.4 157.5 577.6 156.6 C578.8 155.8 580.5 154.4 580.2 153.6 C580.0 152.8 577.2 151.9 575.8 151.9 C574.5 151.9 572.6 152.4 572.2 153.5Z",
				fillOpacity: "0.8",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M575.0 141.0 Q573.9 138.4 572.7 135.8 Q576.9 135.4 581.1 134.6",
				strokeWidth: "2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "stroke-ink-muted",
				d: "M577.3 137.7 Q576.1 137.2 574.9 136.7",
				strokeWidth: "1.3"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M602.8 134.6 Q606.9 135.2 611.1 135.9 Q610.1 138.5 609.1 141.2",
				strokeWidth: "2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "stroke-ink-muted",
				d: "M606.9 137.6 Q608.0 137.1 609.1 136.6",
				strokeWidth: "1.3"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M588.6 130.5 C589.9 130.6 594.3 130.5 596.9 131.2 C599.5 132.0 601.7 133.6 604.0 135.1 C606.2 136.7 608.9 138.4 610.4 140.5 C611.8 142.7 612.3 145.3 612.6 147.9 C613.0 150.4 612.8 153.4 612.3 156.0 C611.8 158.6 611.1 161.1 609.7 163.4 C608.2 165.6 606.1 168.1 603.8 169.4 C601.4 170.7 598.5 170.8 595.7 171.2 C593.0 171.5 589.8 171.8 587.2 171.3 C584.5 170.8 582.2 169.8 580.0 168.3 C577.9 166.7 575.6 164.3 574.2 162.0 C572.8 159.7 572.1 157.0 571.5 154.5 C571.0 152.0 570.3 149.6 570.9 147.2 C571.5 144.7 573.6 141.7 575.2 139.5 C576.8 137.4 578.4 135.7 580.5 134.3 C582.6 132.9 586.1 131.9 587.8 131.1 C589.5 130.4 590.3 130.1 590.9 129.9",
				strokeWidth: "2.3"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M611.7 154.9 C611.2 154.5 610.6 152.9 608.9 152.8 C607.1 152.7 603.9 153.9 601.1 154.2 C598.3 154.6 595.3 154.9 592.2 154.9 C589.1 154.9 585.3 154.7 582.5 154.2 C579.7 153.7 577.1 152.0 575.5 151.8 C573.8 151.5 572.9 152.7 572.4 152.9",
				strokeWidth: "1.9"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M572.8 158.8 C573.5 158.4 576.0 157.2 577.2 156.3 C578.5 155.4 579.6 154.0 580.0 153.5",
				strokeWidth: "1.5"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M582.4 149.5 C582.9 149.9 584.6 152.0 585.7 151.9 C586.9 151.8 588.7 149.5 589.3 149.0",
				strokeWidth: "2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M594.6 149.4 C595.2 149.8 596.9 151.7 598.1 151.7 C599.3 151.6 601.2 149.6 601.8 149.2",
				strokeWidth: "2"
			})
		]
	});
}
function OwlTuft() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-380 -172)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-codex stroke-series-codex",
				d: "M378.7 132.1 C378.0 131.1 378.0 127.8 378.6 125.8 C379.2 123.8 381.3 120.1 382.2 120.1 C383.1 120.1 383.9 123.9 383.9 125.9 C384.0 127.9 383.5 130.8 382.6 131.8 C381.8 132.9 379.3 133.1 378.7 132.1Z",
				fillOpacity: "0.5",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-sunshine stroke-sunshine",
				d: "M381.0 120.0 C381.5 119.8 382.2 120.0 382.6 120.5 C383.0 121.0 383.3 122.1 383.4 122.9 C383.4 123.7 383.2 124.6 382.9 125.2 C382.6 125.8 382.1 126.3 381.6 126.4 C381.1 126.5 380.4 126.2 380.0 125.8 C379.6 125.4 379.3 124.7 379.2 124.0 C379.2 123.3 379.4 122.1 379.7 121.4 C380.0 120.8 380.6 120.1 381.0 120.0Z",
				fillOpacity: "0.7",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M377.8 131.5 C377.8 130.5 377.2 127.3 377.8 125.3 C378.4 123.2 380.6 119.5 381.5 119.5 C382.4 119.5 383.2 123.3 383.3 125.3 C383.4 127.3 382.2 130.5 382.0 131.5",
				strokeWidth: "1.7"
			})
		]
	});
}
function OwlTrunk() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-380 -172)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-codex stroke-series-codex",
				d: "M393.0 132.1 C394.7 132.6 395.7 133.5 396.5 135.1 C397.2 136.7 397.2 137.5 397.5 141.4 C397.8 145.4 398.2 155.0 398.1 158.9 C398.0 162.9 397.6 163.5 396.8 165.0 C396.1 166.5 395.2 167.0 393.6 167.7 C392.0 168.4 390.6 168.8 387.0 169.1 C383.3 169.4 375.1 169.7 371.8 169.4 C368.4 169.1 367.7 168.4 366.6 167.3 C365.5 166.3 365.6 166.0 365.1 163.1 C364.7 160.2 363.9 154.2 363.9 149.9 C363.8 145.6 364.0 140.2 364.6 137.5 C365.1 134.7 366.1 134.3 367.1 133.3 C368.1 132.2 367.3 131.6 370.6 131.4 C373.8 131.2 382.9 131.9 386.6 132.0 C390.4 132.1 391.4 131.6 393.0 132.1Z",
				fillOpacity: "0.5",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M373.6 129.6 C376.1 129.7 385.5 130.0 388.8 130.2 C392.0 130.5 392.2 130.7 393.3 131.2 C394.5 131.6 394.9 132.0 395.6 132.9 C396.2 133.8 396.9 135.1 397.3 136.8 C397.6 138.4 397.6 138.8 397.6 142.6 C397.6 146.5 397.5 156.2 397.3 159.8 C397.0 163.5 396.7 163.2 396.2 164.4 C395.8 165.6 395.4 166.4 394.7 167.1 C393.9 167.8 393.1 168.2 391.6 168.6 C390.1 168.9 389.2 169.3 385.7 169.3 C382.2 169.4 373.7 169.0 370.7 168.8 C367.6 168.6 368.3 168.6 367.2 168.1 C366.1 167.5 364.7 166.5 364.0 165.5 C363.4 164.5 363.5 163.6 363.3 162.1 C363.2 160.5 363.0 160.0 362.9 156.2 C362.8 152.3 362.5 142.7 362.7 139.0 C362.8 135.4 363.4 135.6 363.9 134.5 C364.4 133.5 364.8 133.4 365.6 132.7 C366.5 132.1 367.5 131.3 368.9 130.7 C370.3 130.0 372.4 129.2 374.0 128.9 C375.6 128.7 377.6 129.1 378.4 129.2",
				strokeWidth: "2.3"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M373.0 168.6 L370.5 172.0 M373.0 168.6 L373.3 172.4 M373.0 168.6 L375.4 171.8",
				strokeWidth: "1.6"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M387.0 168.6 L384.6 172.0 M387.0 168.6 L387.3 172.4 M387.0 168.6 L389.5 171.8",
				strokeWidth: "1.6"
			})
		]
	});
}
function OwlWingL() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-380 -172)",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-series-codex stroke-series-codex",
			d: "M364.6 149.1 C363.8 149.4 360.0 153.0 361.1 155.3 C362.3 157.6 370.4 162.1 371.5 162.7 C372.5 163.4 368.2 160.7 367.3 159.2 C366.4 157.7 366.7 155.4 366.2 153.7 C365.8 152.0 365.5 148.9 364.6 149.1Z",
			fillOpacity: "0.35",
			strokeOpacity: "0.35",
			strokeWidth: "1.2"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M364.3 148.8 C363.7 149.9 359.5 152.7 360.7 155.0 C361.8 157.2 370.2 161.8 371.2 162.5 C372.3 163.1 367.8 159.6 367.1 159.0",
			strokeWidth: "1.7"
		})]
	});
}
function OwlWingR() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-380 -172)",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-series-codex stroke-series-codex",
			d: "M396.2 149.3 C397.0 149.5 400.8 153.1 399.6 155.4 C398.4 157.7 390.2 162.2 389.1 162.9 C388.1 163.6 392.5 160.9 393.4 159.4 C394.3 157.9 394.1 155.5 394.5 153.8 C395.0 152.1 395.3 149.0 396.2 149.3Z",
			fillOpacity: "0.35",
			strokeOpacity: "0.35",
			strokeWidth: "1.2"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M395.7 148.7 C396.3 149.7 400.4 152.8 399.2 155.0 C398.1 157.3 389.8 161.7 388.7 162.3 C387.7 163.0 392.4 159.5 393.1 159.0",
			strokeWidth: "1.7"
		})]
	});
}
function OwlEyeWash() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-380 -172)",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-surface stroke-surface",
			d: "M372.6 139.4 C373.8 139.1 375.4 139.4 376.4 140.0 C377.3 140.5 378.0 141.5 378.4 142.7 C378.7 143.9 379.0 146.1 378.5 147.3 C378.1 148.5 376.7 149.6 375.8 150.1 C374.8 150.6 373.9 150.5 372.7 150.2 C371.5 149.9 369.4 149.0 368.6 148.2 C367.7 147.4 367.4 146.6 367.6 145.5 C367.7 144.4 368.6 142.5 369.4 141.5 C370.3 140.4 371.4 139.6 372.6 139.4Z",
			fillOpacity: "0.75",
			strokeOpacity: "0.35",
			strokeWidth: "1.2"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-surface stroke-surface",
			d: "M386.9 139.5 C388.2 139.3 389.9 139.1 390.9 139.6 C391.8 140.1 392.3 141.3 392.6 142.4 C392.9 143.5 393.3 145.0 392.9 146.4 C392.5 147.7 391.3 149.6 390.3 150.4 C389.2 151.3 387.8 151.6 386.5 151.4 C385.3 151.2 383.4 150.4 382.7 149.3 C381.9 148.1 381.8 146.0 381.9 144.6 C382.0 143.2 382.5 141.6 383.4 140.7 C384.2 139.9 385.6 139.7 386.9 139.5Z",
			fillOpacity: "0.75",
			strokeOpacity: "0.35",
			strokeWidth: "1.2"
		})]
	});
}
function OwlEyeRings() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-380 -172)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M372.1 138.8 C372.8 138.9 375.1 139.0 376.1 139.6 C377.2 140.3 377.9 141.3 378.3 142.4 C378.7 143.5 378.9 145.1 378.6 146.3 C378.3 147.6 377.5 149.4 376.4 150.0 C375.3 150.7 373.5 150.6 372.3 150.2 C371.0 149.9 369.6 149.0 368.8 148.0 C368.0 147.0 367.4 145.5 367.4 144.2 C367.4 143.0 368.1 141.3 368.8 140.5 C369.5 139.7 370.9 139.4 371.9 139.2 C372.8 139.0 374.0 139.3 374.4 139.4",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				className: "fill-ink stroke-none",
				cx: "373.0",
				cy: "146.9",
				r: "2.8"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M385.9 139.0 C386.6 139.0 389.3 138.5 390.5 139.1 C391.6 139.6 392.6 140.8 392.9 142.0 C393.2 143.2 392.8 145.0 392.4 146.2 C391.9 147.4 391.4 148.6 390.3 149.3 C389.2 149.9 386.9 150.5 385.6 150.4 C384.3 150.3 383.1 149.5 382.4 148.6 C381.7 147.6 381.5 146.1 381.5 144.9 C381.5 143.6 381.9 141.9 382.6 140.9 C383.2 139.9 384.8 139.2 385.5 138.8 C386.2 138.4 386.4 138.4 386.6 138.3",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				className: "fill-ink stroke-none",
				cx: "387.0",
				cy: "146.9",
				r: "2.8"
			})
		]
	});
}
function OwlWingUp() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-516.8 -172)",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-series-codex stroke-series-codex",
			d: "M500.5 154.7 C499.7 154.7 497.6 150.5 496.7 148.0 C495.8 145.4 494.7 140.5 495.0 139.5 C495.3 138.5 497.7 140.7 498.7 142.1 C499.7 143.5 500.8 145.8 501.1 147.9 C501.4 150.0 501.2 154.7 500.5 154.7Z",
			fillOpacity: "0.35",
			strokeOpacity: "0.35",
			strokeWidth: "1.2"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M500.2 154.3 C499.6 153.2 497.2 150.1 496.2 147.5 C495.3 145.0 494.3 139.9 494.6 139.0 C495.0 138.0 497.8 141.3 498.4 141.8",
			strokeWidth: "1.7"
		})]
	});
}
function OwlTuftDroop() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-664.5 -172)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-codex stroke-series-codex",
				d: "M663.0 132.0 C662.5 131.0 662.8 127.3 663.7 126.0 C664.6 124.7 666.9 123.7 668.4 124.3 C669.9 124.9 672.6 128.8 672.8 129.4 C673.0 129.9 670.3 127.3 669.3 127.7 C668.3 128.2 667.8 131.3 666.8 132.1 C665.7 132.8 663.5 133.1 663.0 132.0Z",
				fillOpacity: "0.5",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-sunshine stroke-sunshine",
				d: "M670.2 124.8 C670.8 124.7 671.7 124.6 672.2 124.8 C672.7 125.1 672.9 125.8 673.0 126.4 C673.1 127.0 673.0 127.7 672.7 128.2 C672.3 128.6 671.6 129.0 671.0 129.1 C670.5 129.1 669.7 128.9 669.2 128.5 C668.8 128.2 668.4 127.5 668.3 127.0 C668.2 126.5 668.3 126.0 668.6 125.6 C669.0 125.2 669.6 125.0 670.2 124.8Z",
				fillOpacity: "0.7",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M662.2 131.6 C662.4 130.5 662.4 126.5 663.4 125.2 C664.4 123.9 666.5 123.3 668.0 123.9 C669.4 124.5 671.9 128.2 672.0 128.8 C672.1 129.3 669.5 126.7 668.5 127.1 C667.6 127.6 666.6 130.8 666.2 131.5",
				strokeWidth: "1.7"
			})
		]
	});
}
function OwlEyeWashX() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-664.5 -172)",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-surface stroke-surface",
			d: "M656.4 138.7 C657.7 138.5 658.9 138.6 660.0 139.2 C661.1 139.8 662.4 141.0 663.0 142.2 C663.6 143.5 663.9 145.5 663.6 146.8 C663.3 148.1 662.3 149.6 661.2 150.1 C660.1 150.7 658.2 150.6 656.9 150.3 C655.6 149.9 654.3 149.1 653.3 148.1 C652.4 147.2 651.3 145.7 651.2 144.4 C651.1 143.1 651.6 141.3 652.5 140.4 C653.3 139.4 655.1 138.9 656.4 138.7Z",
			fillOpacity: "0.75",
			strokeOpacity: "0.35",
			strokeWidth: "1.2"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-surface stroke-surface",
			d: "M670.2 139.3 C671.5 139.1 674.0 139.5 675.3 140.1 C676.6 140.7 677.7 141.6 678.0 142.8 C678.3 144.1 677.6 146.2 677.1 147.5 C676.6 148.8 675.8 150.1 674.9 150.7 C673.9 151.3 672.6 151.4 671.3 151.1 C670.0 150.7 668.0 149.5 667.1 148.5 C666.1 147.6 665.8 146.6 665.9 145.4 C666.0 144.1 666.8 142.0 667.5 141.0 C668.2 140.0 668.9 139.4 670.2 139.3Z",
			fillOpacity: "0.75",
			strokeOpacity: "0.35",
			strokeWidth: "1.2"
		})]
	});
}
function OwlEyeRingsX() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-664.5 -172)",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M656.1 138.9 C656.8 138.9 659.1 138.4 660.3 139.0 C661.5 139.5 662.9 141.1 663.2 142.3 C663.6 143.5 663.1 144.9 662.6 146.1 C662.0 147.4 661.1 149.0 660.0 149.8 C658.9 150.5 657.2 150.9 656.0 150.6 C654.8 150.3 653.4 149.0 652.6 148.0 C651.7 147.0 650.9 145.9 650.9 144.6 C650.9 143.4 651.7 141.7 652.5 140.7 C653.4 139.6 655.5 138.6 656.1 138.3 C656.7 137.9 656.2 138.4 656.3 138.4",
			strokeWidth: "1.2"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M670.8 138.8 C671.4 139.0 673.6 139.0 674.7 139.5 C675.7 140.1 676.7 141.2 677.2 142.3 C677.6 143.4 677.6 145.1 677.1 146.3 C676.6 147.6 675.0 149.1 673.9 149.8 C672.9 150.5 672.0 150.8 670.7 150.6 C669.5 150.4 667.4 149.7 666.6 148.7 C665.8 147.7 665.7 145.9 665.8 144.6 C665.8 143.2 665.9 141.8 666.9 140.7 C667.8 139.7 670.6 138.5 671.3 138.3 C672.0 138.2 671.0 139.6 670.9 139.9",
			strokeWidth: "1.2"
		})]
	});
}
function OwlEyeCrosses() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-664.5 -172)",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M654.6 141.8 L660.1 147.0 M660.0 141.7 L654.6 147.1",
			strokeWidth: "1.9"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M668.7 141.8 L674.2 147.0 M674.0 141.7 L668.6 147.1",
			strokeWidth: "1.9"
		})]
	});
}
function ErrorMarks() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
		transform: "translate(-664.5 -172)",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
			className: cx(SHAKE, "stroke-danger"),
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
				transform: "translate(695.3 152.0) scale(0.75) translate(-690 -75)",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
						d: "M690 46 Q689 57 691 66",
						strokeWidth: "2.6"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
						className: "fill-danger stroke-none",
						cx: "691",
						cy: "73",
						r: "1.9"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
						d: "M680 52 l-4 -4 M700 50 l4 -4 M702 62 l5 1",
						strokeWidth: "1.7"
					})
				]
			})
		})
	});
}
function DeskBig() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-173 -312)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-border-strong stroke-border-strong",
				d: "M134.7 279.5 C144.3 278.8 157.3 278.1 169.4 278 C181.6 277.9 195.9 278.3 207.6 278.9 C219.1 279.5 233.5 280.2 239 281.3 C244.7 282.2 244.4 283.8 241.2 284.9 C238.1 286.1 230.7 287.6 220.1 288.2 C209.5 288.9 191.4 288.7 177.8 288.7 C164.2 288.7 148.5 288.8 138.4 288.2 C128.3 287.7 121.5 286.4 117.1 285.4 C112.8 284.4 109.2 283.1 112.2 282.2 C115.1 281.2 125.2 280.2 134.7 279.5 Z",
				fillOpacity: "0.6",
				strokeOpacity: "0.3",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M158.4 277.9 C171.4 277.9 223.2 277.6 236.5 277.7 C249.9 277.8 237.8 278.1 238.1 278.5 C238.5 278.7 238.5 278.8 238.5 279.4 C238.4 279.9 238.1 280.9 238.1 281.7 C238.1 282.6 238.4 284 238.4 284.6 C238.4 285.2 238.3 285.4 238.1 285.7 C237.7 285.8 247.7 285.6 236.8 285.7 C225.8 285.8 193.9 286.2 172.4 286.2 C150.7 286.2 118.2 285.7 107.2 285.6 C96.1 285.4 106.4 285.7 106.1 285.4 C105.9 285.3 106 284.9 105.9 284.4 C105.8 283.8 105.7 282.8 105.6 281.9 C105.6 281 105.6 279.5 105.6 279 C105.6 278.5 105.4 278.8 105.7 278.6 C106.1 278.3 98.7 277.6 107.5 277.6 C116.4 277.5 149.4 278.4 158.8 278.2 C168.1 278.1 162.9 277 163.7 276.7",
				strokeWidth: "2.5"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M113 286 Q113.5 299 114 312 M231 286 Q230.5 299 230 312",
				strokeWidth: "2.4"
			})
		]
	});
}
function DeskPaper() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-173 -312)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-surface stroke-surface",
				d: "M199.8 277.2 C196.8 276.3 194.1 274.4 193.6 273 C193.1 271.4 194.6 269.4 196.7 268.1 C198.9 266.9 203.1 265.7 206.7 265.5 C210.3 265.3 215.3 265.9 218.1 266.8 C220.8 267.7 222.7 269.6 223.2 271.1 C223.8 272.6 223.3 274.7 221.3 275.8 C219.3 277 214.6 277.7 211 278 C207.5 278.2 202.6 278.1 199.8 277.2 Z",
				fillOpacity: "0.95",
				strokeOpacity: "0.2",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M190.9 278.1 L195.8 263.4 L225.4 264.2 L222.5 277.7 Z",
				strokeWidth: "1.9"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "stroke-ink-muted",
				d: "M198.3 267.9 H217.2 M197.1 272 H213.9",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M181.9 267.1 Q190.9 269.5 197.5 272.8",
				strokeWidth: "2.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-sunshine stroke-sunshine",
				d: "M198.3 273.6 L207.3 259.7 L211.4 262.1 L202.4 276.1 Z",
				fillOpacity: "0.6",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M197.9 275.7 L206.5 260.5 L211 263.4 L202.4 277.3 ZM197.9 275.7 L199.1 273.6",
				strokeWidth: "1.8"
			})
		]
	});
}
function DeskScribbles() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-173 -312)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				className: SCRIB[0],
				strokeWidth: "1.7",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M202.4 256.4 C205.7 249.8 209 259.7 212.2 253.1 S218.8 256.4 222.1 249.8 S227 251.5 230.3 248.2 M207.3 246.6 L210.6 244.1 M216.3 244.9 L220.4 242.5" })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				className: SCRIB[1],
				opacity: "0",
				strokeWidth: "1.7",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M204 254.8 C205.7 246.6 212.2 246.6 210.6 253.1 C209 258.1 204 254.8 207.3 249.8 C210.6 244.9 217.2 246.6 218.8 251.5 C220.4 255.6 225.4 251.5 228.6 248.2 M222.1 243.3 L227 241.7" })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				className: SCRIB[2],
				opacity: "0",
				strokeWidth: "1.7",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M205.7 258.1 L210.6 251.5 L213.9 256.4 L218.8 249 L222.1 254.8 L227 248.2 L230.3 253.1 M209 245.8 L213.9 244.1 M220.4 243.3 L224.5 240.8" })
			})
		]
	});
}
function DeskSmall() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-293.5 -312)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-border-strong stroke-border-strong",
				d: "M248.9 291.6 C250.3 290.3 257.6 288.5 266.5 287.6 C275.5 286.8 291.2 286.4 302.3 286.6 C313.5 286.9 327.5 288 333.2 289.1 C338.8 290.4 338.3 292.2 336.4 293.7 C334.4 295.1 329.7 297 321.2 297.8 C312.8 298.5 296.2 298.5 285.6 298.2 C275.2 297.9 264.3 296.8 258.3 295.8 C252.2 294.6 247.5 292.9 248.9 291.6 Z",
				fillOpacity: "0.6",
				strokeOpacity: "0.3",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M283.8 287 C292.5 287 326.9 286.6 335.7 286.8 C344.5 286.9 336.5 287.6 336.9 287.9 C337.2 288.2 337.6 288 337.7 288.6 C337.8 289.1 337.5 290.5 337.5 291.3 C337.4 292.3 337.4 293.4 337.3 294.1 C337.2 294.6 337 294.6 336.7 294.9 C336.5 295.1 343.2 295.6 335.8 295.6 C328.5 295.7 306.8 295.4 292.5 295.3 C278.1 295.2 257.2 295.1 249.9 295.1 C242.6 295 248.9 295.4 248.7 295.2 C248.3 294.9 248 294.6 247.9 293.9 C247.9 293.3 248.4 292.2 248.4 291.3 C248.5 290.4 248.2 289 248.2 288.5 C248.1 287.9 247.9 288.3 248.1 288 C248.4 287.6 243.7 286.8 249.7 286.7 C255.6 286.6 277.4 287.7 283.7 287.5 C290 287.3 286.9 286.1 287.5 285.8",
				strokeWidth: "2.3"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M254 296 L255 312 M331 296 Q330.5 304 330 312",
				strokeWidth: "2.2"
			})
		]
	});
}
function ReadSheetTilt() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
		transform: "translate(-293.5 -312)",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
			className: TILT,
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					className: "fill-surface stroke-surface",
					d: "M330 271.2 C328.7 273.7 325.7 276.2 323.1 276.9 C320.4 277.5 315.9 277.2 313.9 275.3 C311.8 273.4 310.6 268.7 310.7 265.6 C310.9 262.5 312.6 258.2 314.7 256.6 C316.9 254.9 321.1 254.9 323.7 255.8 C326.4 256.6 329.7 258.9 330.7 261.5 C331.8 264.1 331.2 268.5 330 271.2 Z",
					fillOpacity: "0.9",
					strokeOpacity: "0.2",
					strokeWidth: "1.2"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					d: "M310.7 255.6 L329.7 254.2 L331.6 276.5 L312.1 277.9 Z",
					strokeWidth: "1.8"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					className: "stroke-ink-muted",
					d: "M314.5 260.4 H325.9 M315 265.1 H326.9 M315.4 269.9 H324",
					strokeWidth: "1.2"
				})
			]
		})
	});
}
function ReadArm() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
		transform: "translate(-293.5 -312)",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M305.9 273.6 Q309.8 272.7 313.6 268.9",
			strokeWidth: "2"
		})
	});
}
function Terminal() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-365.5 -312)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M385 292 Q390 289 394 284",
				strokeWidth: "2.1"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-ink stroke-ink",
				d: "M422.5 278.9 C422.7 282.1 424.9 288.8 421.8 291.2 C418.7 293.6 408.8 293.1 404.2 293.1 C399.6 293.1 395.9 293.6 394.1 291.2 C392.3 288.8 393.4 282.3 393.4 278.9 C393.5 275.5 392.2 272.8 394.5 271.1 C396.7 269.4 402.5 268.7 406.9 268.8 C411.2 268.9 418 270 420.6 271.7 C423.2 273.4 422.3 275.6 422.5 278.9Z",
				fillOpacity: "0.1",
				strokeOpacity: "0.15",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M391.3 269 C394 268.9 402.1 268.5 407.5 268.5 C412.9 268.5 421.1 268.9 423.8 269 M422 267.8 C421.9 270 421.6 276.6 421.6 280.8 C421.6 285.1 421.9 291.1 422 293.2 M423.2 292 C420.6 291.9 413 291.5 407.7 291.5 C402.3 291.5 393.9 291.9 391.1 292 M393 294.1 C393 291.9 392.8 285.3 392.8 280.9 C392.8 276.4 393 269.6 393 267.4",
				strokeWidth: "1.9"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M398 275 L403.5 279 L398 283.5",
				strokeWidth: "1.8"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				className: FLICK[0],
				strokeWidth: "1.8",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M406 284 H413" })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				className: FLICK[1],
				opacity: "0",
				strokeWidth: "1.8",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M406 284 H408" })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-border-strong stroke-border-strong",
				d: "M419.6 300.3 C419.5 302.8 419.9 307.7 417.3 309.5 C414.8 311.3 407.7 311.2 404.6 311.2 C401.5 311.1 400 310.6 398.8 309.5 C397.6 308.3 397.2 306.7 397.2 304.1 C397.2 301.6 396.7 295.9 398.8 294.1 C401 292.3 407.2 293.3 410.3 293.3 C413.5 293.3 416.2 292.9 417.8 294.1 C419.3 295.2 419.7 297.7 419.6 300.3Z",
				fillOpacity: "0.55",
				strokeOpacity: "0.3",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M395.6 292 C397.6 292.1 403.3 292.5 407.5 292.5 C411.7 292.5 418.7 292.1 420.9 292 M419 290.3 C419 292.1 418.9 297.2 418.9 301 C418.9 304.8 419 311 419 313 M397 313.6 C397.1 311.6 397.4 305.3 397.4 301.6 C397.4 297.9 397.1 293 397 291.3 M398 293 L418 311 M418 293 L398 311",
				strokeWidth: "1.7"
			})
		]
	});
}
function ThoughtDots() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-452 -312)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
				className: DOT[0],
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					className: "fill-action stroke-action",
					d: "M425.6 258.2 C425.3 258.8 425.2 259.9 425.4 260.5 C425.8 261.1 426.7 261.6 427.4 261.7 C428.1 261.7 429 261.6 429.5 261.2 C429.9 260.7 430.3 259.8 430.3 259.1 C430.3 258.6 429.9 257.5 429.3 257.2 C428.9 256.8 427.9 256.8 427.3 257.1 C426.6 257.2 425.9 257.6 425.6 258.2 Z",
					fillOpacity: "0.35",
					strokeOpacity: "0.35",
					strokeWidth: "1.2"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					d: "M430 255.8 C429.7 255.8 428.4 255.6 427.9 255.9 C427.2 256.3 426.5 257.1 426.4 257.8 C426.4 258.4 426.7 259.5 427.3 259.9 C427.7 260.4 428.8 260.7 429.5 260.6 C430.1 260.5 431.1 259.8 431.4 259.2 C431.6 258.6 431.5 257.5 431.2 256.9 C430.8 256.3 429.6 255.7 429.3 255.5",
					strokeWidth: "1.7"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
				className: DOT[1],
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					className: "fill-action stroke-action",
					d: "M417 243.5 C416.1 244 414.9 245 414.7 245.8 C414.5 246.7 415.2 248.3 415.9 249 C416.6 249.7 417.8 250.3 418.8 250.2 C419.8 250.2 421.2 249.6 421.6 248.8 C422.2 248.1 422.2 246.6 422 245.7 C421.6 244.8 420.8 243.8 420 243.4 C419.2 243 418 243.2 417 243.5 Z",
					fillOpacity: "0.35",
					strokeOpacity: "0.35",
					strokeWidth: "1.2"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					d: "M421.3 242.2 C420.7 242.2 418.9 241.8 418 242.2 C417.2 242.7 416.4 244 416.1 245 C416 246 416.5 247.5 417.3 248.2 C418 248.9 419.6 249.2 420.5 249.1 C421.5 248.9 422.7 247.9 423.1 247.1 C423.6 246.1 423.6 244.5 423.1 243.6 C422.7 242.7 420.7 242 420.3 241.7",
					strokeWidth: "1.7"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
				className: DOT[2],
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
						className: "fill-action stroke-action",
						d: "M391.5 226.6 C392 228.7 394.3 231.2 396.6 232.2 C398.8 233.3 402.3 233.1 405.1 233 C407.8 233 411.3 232.9 413.2 231.8 C415.2 230.6 416.1 228.1 416.7 226.1 C417.3 224.1 417.7 221.4 416.5 219.7 C415.3 217.9 412 216 409.2 215.4 C406.6 214.9 403.1 215.7 400.5 216.5 C397.8 217.3 395.1 218.5 393.6 220.2 C392.1 221.9 391.1 224.6 391.5 226.6 Z",
						fillOpacity: "0.35",
						strokeOpacity: "0.35",
						strokeWidth: "1.2"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
						d: "M416.4 227.1 C416.6 225.6 418.9 220.2 417.5 217.9 C416.1 215.6 411.4 213.8 408.3 213.2 C405.2 212.7 401.6 212.9 399.1 214.4 C396.6 215.9 393.7 219.6 393.4 222.4 C393 225.3 394.7 229.6 396.8 231.7 C398.9 233.7 403.1 234.9 406 235.1 C408.9 235.3 412.1 234.3 414.1 232.8 C416 231.3 417.5 227.9 417.5 225.9 C417.5 223.9 414.6 222.1 414.1 221.3",
						strokeWidth: "1.8"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
						d: "M406 224.8 c-1.1 -2.3 -4.6 -1.1 -3.4 1.7 c1.1 3.4 6.9 2.9 6.9 -1.1 c0 -4.6 -6.9 -5.8 -9.2 -1.7",
						strokeWidth: "1.6"
					})
				]
			})
		]
	});
}
function Cushion() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-632 -357)",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-action stroke-action",
			d: "M599.7 347.3 C599.2 345.2 601.2 342.2 605.5 340.5 C609.8 338.9 618.7 337.9 625.5 337.5 C632.4 337.1 640.4 337.5 646.6 338.4 C652.8 339.4 660 341.2 662.6 343.1 C665.2 345.1 664.7 348.1 662.4 350.1 C660 352.1 654.4 354.2 648.6 355.3 C642.8 356.4 634.2 357 627.6 356.8 C621 356.5 613.5 355.1 608.9 353.5 C604.2 351.9 600.3 349.5 599.7 347.3Z",
			fillOpacity: "0.3",
			strokeOpacity: "0.35",
			strokeWidth: "1.2"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M599.9 347.8 C601 346.5 601.5 341.7 606.4 340 C611.3 338.2 621.6 337.3 629.6 337.2 C637.6 337.2 649.4 337.9 654.6 339.7 C659.7 341.5 660.9 345.6 660.6 348.1 C660.2 350.7 657.5 353.6 652.3 355.1 C647.2 356.6 637.4 357.4 629.7 357.3 C622.1 357.3 611.5 356.2 606.4 354.8 C601.2 353.5 599.3 351.1 598.8 349.2 C598.3 347.3 602.7 344.4 603.5 343.4",
			strokeWidth: "2"
		})]
	});
}
function ZMarks() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-632 -357)",
		className: "stroke-ink-muted",
		strokeWidth: "1.8",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				className: ZED[0],
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M662 288 L669 287.4 L662.8 295 L669.6 294.5" })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				className: ZED[1],
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M675 268 L684 267.4 L675.8 277 L684.6 276.5" })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				className: ZED[2],
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M690 244 L701 243.4 L690.8 255 L701.6 254.5" })
			})
		]
	});
}
function QBubble() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
		transform: "translate(-611 -312)",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
			className: BOB,
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					className: "fill-sunshine stroke-sunshine",
					d: "M545.4 227.8 C544.6 231.4 544.6 236.2 546.9 239.3 C549.2 242.4 554.6 244.9 559.3 246.2 C563.9 247.4 570.4 248 574.8 246.6 C579.1 245.2 582.9 241.2 585.2 237.8 C587.5 234.4 589.6 229.7 588.6 226.2 C587.5 222.8 582.8 219.5 578.9 217.1 C575 214.7 569.7 211.9 565.1 212 C560.5 212.1 554.7 214.9 551.4 217.5 C548.1 220.2 546.1 224.2 545.4 227.8 Z",
					fillOpacity: "0.55",
					strokeOpacity: "0.35",
					strokeWidth: "1.2"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					d: "M586 240 C586.7 237.7 590.7 230.5 590 226 C589.3 221.5 586 215.8 582 213 C578 210.2 571.3 208.8 566 209 C560.7 209.2 553.5 210.8 550 214 C546.5 217.2 544.7 223.5 545 228 C545.3 232.5 548.2 238 552 241 C555.8 244 563.7 245.5 568 246 C572.3 246.5 574.7 242.7 578 244 C581.3 245.3 587 254.3 588 254 C589 253.7 584.7 244 584 242",
					strokeWidth: "2.1"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					d: "M560.5 221.5 C560.5 213.9 574.6 213.4 573.5 221.5 C572.5 227 566.5 225.9 567 232.5",
					strokeWidth: "2.4"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
					className: "fill-ink stroke-none",
					cx: "567.3",
					cy: "237.9",
					r: "2.2"
				})
			]
		})
	});
}
function Mug() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-195 -517)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-delivery stroke-series-delivery",
				d: "M194.3 501 C195.7 500.7 198.5 500.6 199.7 500.5 C201 500.4 201.2 500 201.8 500.4 C202.4 500.8 203.1 501.4 203.4 502.9 C203.6 504.3 203.6 507.5 203.4 509.2 C203.3 511 202.8 512.2 202.6 513.4 C202.4 514.5 202.2 515.7 202 516 C201.9 516.3 202.5 515 201.7 515.1 C201 515.2 199.4 516.6 197.5 516.7 C195.7 516.8 191.9 515.8 190.7 515.7 C189.5 515.7 190.9 517 190.5 516.4 C190 515.8 188.1 513.3 188 512.3 C187.9 511.2 189.9 511.5 189.8 509.9 C189.8 508.3 187.6 504.2 187.8 502.8 C187.9 501.3 190 501.4 190.6 501.3 C191.3 501.2 191 502.2 191.7 502.1 C192.3 502.1 193 501.2 194.3 501 Z",
				fillOpacity: "0.45",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M192.7 499.9 C193.8 500 197.7 500.1 199.1 500.3 C200.4 500.4 200.4 500.4 200.9 500.9 C201.4 501.4 201.9 502.2 202.1 503.4 C202.2 504.5 201.7 506 201.6 507.7 C201.6 509.3 201.9 512.1 201.9 513.3 C201.8 514.5 201.8 514.4 201.4 514.8 C201 515.3 200.5 515.8 199.3 516 C198.2 516.3 196.2 516.3 194.4 516.3 C192.6 516.4 189.9 516.6 188.7 516.4 C187.4 516.1 187.3 515.5 186.9 514.8 C186.4 514.2 186.1 513.8 186 512.7 C185.9 511.5 186.2 509.7 186.2 508 C186.2 506.4 185.6 503.9 185.7 502.8 C185.8 501.6 186.4 501.6 186.9 501.1 C187.4 500.6 187.9 499.8 188.8 499.7 C189.7 499.6 191.3 500.7 192.4 500.6 C193.5 500.5 194.9 499.1 195.4 498.8",
				strokeWidth: "2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M187 504 C179 504 179 513 187 512",
				strokeWidth: "1.8"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				className: cx(FLICK[0], "stroke-ink-muted"),
				strokeWidth: "1.6",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M194 496 C190 490 198 486 194 480 C191 475 197 472 195 468" })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				className: cx(FLICK[1], "stroke-ink-muted"),
				opacity: "0",
				strokeWidth: "1.6",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M194 496 C198 490 190 485 195 479 C199 474 192 472 196 467" })
			})
		]
	});
}
function Plant() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-121 -552)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-claude stroke-series-claude",
				d: "M108.9 544.3 C107.6 542 107.7 538 109.8 536 C112 534.1 117.7 532.6 121.6 532.6 C125.5 532.5 130.6 533.7 133.2 535.4 C135.8 537.2 137.7 540.7 137.1 543 C136.4 545.2 132.7 547.8 129.4 549 C126 550.2 120.8 550.8 117.5 550 C113.9 549.3 110 546.7 108.9 544.3 Z",
				fillOpacity: "0.45",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-success stroke-success",
				d: "M112 506.5 C113 507.5 113.5 509.4 113 510.5 C112.5 511.8 110.6 513.4 109 513.8 C107.3 514.2 104.8 513.5 103.3 512.7 C101.7 512.1 100.2 510.9 99.8 509.8 C99.4 508.6 100 506.6 101.2 505.7 C102.4 504.8 105.1 504 106.9 504.2 C108.7 504.3 111.1 505.3 112 506.5 Z",
				fillOpacity: "0.45",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-success stroke-success",
				d: "M125.5 506.6 C124 507.3 121.2 507.4 119.7 507 C118 506.5 116.3 505.1 115.9 504 C115.4 502.9 116 501.3 116.9 500.3 C117.8 499.2 119.7 497.9 121.3 497.8 C123 497.5 125.9 498.3 127.1 499.2 C128.2 500.1 128.8 501.9 128.5 503.2 C128.2 504.4 126.9 506.1 125.5 506.6 Z",
				fillOpacity: "0.45",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-success stroke-success",
				d: "M144.6 512 C145 513 144.5 514.3 143.6 515.3 C142.7 516.4 140.7 518.1 139.2 518.1 C137.6 518.2 135.4 516.8 134.3 515.7 C133.3 514.8 132.9 513.4 133.1 512.2 C133.3 511.1 134.3 509.4 135.8 508.8 C137.1 508.3 139.9 508.4 141.4 509 C142.9 509.5 144.2 510.8 144.6 512 Z",
				fillOpacity: "0.45",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M107 531.9 L136.9 530.5 L133.1 551.4 L111 552 ZM108.3 531.2 L105.8 528 L139.6 527.3 L136.9 531.2",
				strokeWidth: "1.7"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M120 529.9 C114.8 520.8 107 513 103.2 506.5 M121.3 528.6 C120 518.2 121.3 509.1 120 500 M124 529.9 C129.2 520.8 134.3 515.6 138.2 510.4",
				strokeWidth: "1.6"
			})
		]
	});
}
function Books() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-579 -449)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-delivery stroke-series-delivery",
				d: "M534.4 418 C535 418.1 536.7 417.3 537.4 416.9 C538.1 416.5 537.6 415.5 538.6 415.5 C539.6 415.4 542.7 414.7 543.2 416.7 C543.7 418.8 542 424.3 541.6 427.8 C541.2 431.4 541.2 435.8 540.8 438 C540.4 440.2 539.7 440.7 539.1 440.9 C538.5 441 538 439.1 537.2 438.8 C536.4 438.5 535 438.5 534.4 439 C533.8 439.5 534 442 533.6 441.8 C533.2 441.6 532.5 438 532.1 437.7 C531.6 437.4 531.3 441.7 530.9 440.2 C530.6 438.6 530 432.1 530.1 428.5 C530.2 425 531.2 420.6 531.5 418.7 C531.8 416.9 531.5 417.8 531.9 417.4 C532.3 417.1 533.6 416.6 534 416.7 C534.4 416.8 533.8 418 534.4 418 Z",
				fillOpacity: "0.45",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-codex stroke-series-codex",
				d: "M546.4 419.4 C547.2 419.9 547.9 421.4 548.4 421.6 C548.9 421.8 548.4 420.8 549.2 420.6 C550.1 420.4 553.3 418.5 553.8 420.2 C554.3 421.8 552.9 427.6 552.2 430.5 C551.6 433.4 550 436 550 437.5 C550 438.9 552.1 439 552.3 439.2 C552.5 439.4 552 438.6 551 438.5 C550 438.3 547.3 437.7 546.3 438.3 C545.4 438.9 545.4 441.5 545 441.9 C544.6 442.3 544.4 441.1 544 440.6 C543.6 440.2 542.9 441 542.5 439.1 C542 437.2 541 431.8 541.2 429.1 C541.5 426.4 543.4 424.7 543.8 423 C544.1 421.3 543.2 419.5 543.2 418.8 C543.3 418.1 543.4 418.6 544 418.7 C544.5 418.8 545.7 419 546.4 419.4 Z",
				fillOpacity: "0.45",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-action stroke-action",
				d: "M557.5 413.7 C557.9 413.6 559.5 412.3 560.3 412.7 C561.2 413.1 562.4 415.7 562.8 416 C563.2 416.3 562.8 412.8 562.7 414.5 C562.6 416.2 562.4 422 562.1 426.2 C561.8 430.5 560.6 438.1 560.9 440 C561.2 441.9 563.5 437.3 563.6 437.4 C563.7 437.5 562.6 440.2 561.6 440.5 C560.6 440.7 558.3 439.2 557.5 439 C556.7 438.9 557.1 439.6 556.8 439.8 C556.4 440 556.1 440.2 555.4 440.1 C554.7 440 552.3 441 552.4 439.2 C552.5 437.3 555.8 433.3 556.1 429.1 C556.5 424.9 555.1 416.7 554.5 414 C553.9 411.3 551.8 413.1 552.4 413 C553 412.8 557.1 413 557.9 413.1 C558.8 413.3 557.1 413.8 557.5 413.7 Z",
				fillOpacity: "0.35",
				strokeOpacity: "0.35",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M520 440 Q578 438 638 440.5 M534 440 L532 449 L542 440.5 M622 440 L624 449 L630 440",
				strokeWidth: "1.9"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M534 413.7 C534.4 413.8 535.9 414.3 536.6 414.4 C537.3 414.5 537.7 414 538.2 414.3 C538.6 414.5 538.9 413.8 539.1 415.9 C539.3 418 539.3 423.1 539.3 426.8 C539.4 430.4 539.5 435.7 539.4 437.9 C539.2 440 538.9 439.3 538.5 439.8 C538.1 440.2 537.8 440.4 537.1 440.3 C536.5 440.3 535.5 439.7 534.7 439.6 C533.9 439.6 533 440.2 532.3 440.1 C531.6 440 530.8 439.5 530.4 439.2 C530.1 438.8 530.3 440.1 530.3 438.1 C530.3 436.1 530.3 430.9 530.4 427.2 C530.4 423.6 530.3 418.1 530.4 416.1 C530.4 414 530.5 415 530.7 414.7 C531 414.4 531.3 414.4 531.8 414.4 C532.3 414.4 532.8 414.9 533.6 414.6 C534.4 414.3 536.1 413.1 536.6 412.8",
				strokeWidth: "1.6"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M544.9 418.4 C545.5 418.2 547.6 417.6 548.3 417.7 C549.1 417.7 549.2 418.2 549.5 418.5 C549.8 418.9 550 418 550 419.7 C550.1 421.4 549.8 425.9 549.8 429 C549.7 432 549.9 436.3 549.8 438 C549.7 439.7 549.3 438.8 549 439.1 C548.8 439.4 548.8 439.8 548.2 439.9 C547.6 440.1 546.4 440.2 545.5 440.2 C544.6 440.1 543.5 439.8 542.9 439.6 C542.3 439.5 542.1 439.7 541.8 439.5 C541.5 439.2 541.2 439.9 541.1 438.1 C541.1 436.3 541.4 431.9 541.4 428.9 C541.4 425.9 541.2 421.6 541.2 419.9 C541.3 418.2 541.4 419.1 541.6 418.7 C541.9 418.3 542.4 417.7 542.9 417.7 C543.3 417.6 543.8 418.7 544.6 418.6 C545.4 418.5 547.1 417.1 547.6 416.8",
				strokeWidth: "1.6"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M555.4 412.3 C555.8 412.3 557.1 412.3 557.7 412.4 C558.4 412.5 558.8 412.4 559.2 412.7 C559.5 413 559.6 412 559.7 414.2 C559.8 416.4 559.6 422.2 559.7 426.2 C559.8 430.2 560.2 436 560.2 438.2 C560.1 440.5 559.7 439.5 559.4 439.7 C559.1 440 558.9 439.6 558.4 439.7 C557.8 439.8 556.7 440.3 556 440.4 C555.3 440.4 554.8 440.1 554.2 440 C553.6 439.9 552.9 440.1 552.4 439.8 C552 439.5 551.7 440.6 551.7 438.2 C551.6 435.9 552.2 429.8 552.3 425.7 C552.3 421.7 551.8 416.1 551.9 413.8 C551.9 411.6 552.2 412.7 552.6 412.5 C553 412.2 553.9 412.3 554.3 412.3 C554.7 412.4 554.6 412.9 555.2 412.6 C555.8 412.3 557.7 411.1 558.2 410.8",
				strokeWidth: "1.6"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M563 439.5 L575 418 L581 421.5 L569.5 440.5",
				strokeWidth: "1.6"
			})
		]
	});
}
function Door() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-435 -553)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-border-strong stroke-border-strong",
				d: "M452.6 525.1 C452.8 533.7 452.9 540.9 451.7 544.9 C450.4 548.8 449.5 547.7 445 548.6 C440.4 549.6 429.1 551.4 424.4 550.6 C419.7 549.9 418.4 550.6 417 544.2 C415.5 537.7 415.5 520.7 415.6 512.2 C415.6 503.7 416.2 497.6 417.4 493 C418.7 488.3 418.4 485.4 423 484.5 C427.6 483.6 440.3 486 444.9 487.4 C449.5 488.8 449.4 486.8 450.6 493.1 C451.9 499.3 452.4 516.4 452.6 525.1Z",
				fillOpacity: "0.55",
				strokeOpacity: "0.3",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M414.3 486 C417.8 486 428.1 485.9 435 485.9 C441.8 485.9 452 486 455.4 486 M454 484 C454.1 490 454.4 508.2 454.4 519.7 C454.4 531.2 454.1 547.6 454 553.2 M416 553 C415.9 547.6 415.4 532.1 415.4 520.8 C415.4 509.5 415.9 491.2 416 485.3",
				strokeWidth: "1.6"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				className: "fill-ink stroke-none",
				cx: "447",
				cy: "521",
				r: "2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M408.4 553 C412.7 553 424.9 552.8 433.9 552.8 C442.8 552.8 457.3 553 462 553",
				strokeWidth: "1.4"
			})
		]
	});
}
function Window() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-429 -157)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-selection-surface stroke-selection-surface",
				d: "M456.4 128.1 C456.7 133.8 457.1 145.8 454.5 150.2 C451.9 154.6 447.2 153.4 440.8 154.4 C434.4 155.4 421.6 156.7 415.9 156 C410.2 155.2 408.9 154.4 406.6 149.8 C404.2 145.1 402.2 133.8 401.8 128.1 C401.4 122.4 401.7 118.3 404.2 115.5 C406.7 112.7 410.7 112.1 416.8 111.3 C423 110.5 435.2 109.8 441.1 110.6 C447.1 111.4 450.2 113 452.7 115.9 C455.3 118.9 456.1 122.4 456.4 128.1Z",
				fillOpacity: "0.95",
				strokeOpacity: "0.6",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M401.5 112 C406.1 112.1 420 112.4 429 112.4 C437.9 112.4 450.8 112.1 455.2 112 M454 110.2 C454.1 114.3 454.5 127.1 454.5 134.8 C454.5 142.4 454.1 152.5 454 156 M454.5 154 C450.5 154 439 153.7 430.4 153.7 C421.8 153.7 407.7 154 403.2 154 M404 155.6 C404.1 151.8 404.4 140.1 404.4 132.6 C404.4 125.2 404.1 114.7 404 111.1",
				strokeWidth: "1.5"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M429.5 113 Q428.5 133 429.5 153 M405 133.5 Q429 132 453 133.5",
				strokeWidth: "1.4"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M398.2 157 C403.6 156.9 420.3 156.6 430.7 156.6 C441.1 156.6 455.7 156.9 460.7 157",
				strokeWidth: "1.5"
			})
		]
	});
}
function BlindWindow() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-835 -407)",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-ink-muted stroke-ink-muted",
				d: "M862.2 389.3 C862.2 395.3 861.5 399.3 859.6 402.3 C857.6 405.3 857 406.2 850.5 407.2 C844 408.2 827.3 408.9 820.6 408.3 C813.9 407.7 812.2 406.7 810.3 403.4 C808.4 400.2 809 395.1 809 388.8 C809.1 382.5 808.7 370.2 810.7 365.7 C812.7 361.2 814.4 362.6 820.9 361.9 C827.4 361.2 843.3 360.9 849.7 361.7 C856.1 362.4 857.3 361.6 859.4 366.2 C861.5 370.8 862.2 383.3 862.2 389.3Z",
				fillOpacity: "0.22",
				strokeOpacity: "0.2",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-series-neutral stroke-series-neutral",
				d: "M863.3 371.6 C863.1 374.8 863.3 380.6 859.8 382.8 C856.4 384.9 850.2 384.3 842.5 384.3 C834.9 384.2 819.6 384.6 814.2 382.4 C808.7 380.1 810 374.2 809.7 371.1 C809.3 368 809.1 365.1 812.2 363.6 C815.3 362.1 820.2 362.1 828.4 362.1 C836.5 362.1 855.3 362.1 861.1 363.7 C866.9 365.3 863.5 368.5 863.3 371.6Z",
				fillOpacity: "0.5",
				strokeOpacity: "0.3",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-warning-surface stroke-warning-surface",
				d: "M852.7 393.5 C852.8 395 852.5 397.7 851.2 398.8 C850 399.9 846.6 400.4 845.1 400.1 C843.5 399.7 842.5 398.1 842 396.6 C841.4 395.1 841 392.4 841.6 390.9 C842.3 389.4 844.2 387.8 845.7 387.7 C847.2 387.5 849.4 388.8 850.6 389.8 C851.8 390.8 852.6 392 852.7 393.5Z",
				fillOpacity: "0.95",
				strokeOpacity: "0.5",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M809 362 C813.6 361.9 828.1 361.3 837 361.3 C845.9 361.3 858 361.9 862.2 362 M860 359.7 C860 363.5 859.8 374.7 859.8 382.2 C859.8 389.8 860 401.2 860 405 M861.3 404 C856.7 404.1 842.5 404.5 833.9 404.5 C825.3 404.5 813.5 404.1 809.4 404 M810 404.9 C810.1 401.3 810.6 390.5 810.6 383 C810.6 375.5 810.1 363.8 810 359.9",
				strokeWidth: "1.5"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "stroke-ink-muted",
				d: "M809.1 383 C813 383.1 824.1 383.5 832.6 383.5 C841.1 383.5 855.5 383.1 860.1 383 M810.3 375 C814.5 375 827.2 375.3 835.6 375.3 C844 375.3 856.7 375 860.9 375 M809.1 368 C813.4 368 826.3 368.3 834.9 368.3 C843.5 368.3 856.5 368 860.8 368",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M835 383 V404",
				strokeWidth: "1.5"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M819 383 Q819.5 389 819 393",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				className: "fill-none",
				cx: "819",
				cy: "395",
				r: "1.6",
				strokeWidth: "1.2"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M849 387.5 C841 388 840.5 399 850 399.5 C845 396 844.5 391 849 387.5",
				strokeWidth: "1.5"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				d: "M804.3 407 C809.6 407 825.8 406.8 836.1 406.8 C846.3 406.8 861 407 865.9 407",
				strokeWidth: "1.5"
			})
		]
	});
}
function Star() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: "translate(-620 -135)",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-sunshine stroke-sunshine",
			d: "M629.4 137.1 C629.4 139.1 627.8 142.2 626.3 143.5 C624.7 144.8 622.3 144.9 620.2 144.8 C618.1 144.6 615.3 143.9 613.7 142.6 C612 141.4 610.3 139.3 610.4 137.3 C610.5 135.4 612.6 132.4 614.1 131 C615.7 129.6 617.7 128.6 619.7 128.7 C621.7 128.7 624.4 129.7 626 131.1 C627.6 132.5 629.3 135 629.4 137.1Z",
			fillOpacity: "0.6",
			strokeOpacity: "0.35",
			strokeWidth: "1.2"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			d: "M619 125.8 L621.6 132.5 L629.2 132.7 L623.5 137.5 L625.6 145 L619 140.6 L612.8 144.5 L614.9 137.3 L609.7 133 L616.3 132.3 L619.8 127",
			strokeWidth: "1.6"
		})]
	});
}
/** The big room washes, from the mockup: the yellow pair for a room that needs the owner, the grey one for an idle room. `box` is the extent the path was drawn in. */
var needsOuter = {
	d: "M871.6 223.7 C870.7 245.9 872.8 259.3 871.3 271.4 C869.9 283.6 870.9 291.5 863 296.5 C855.1 301.6 837.9 300.3 823.8 301.8 C809.7 303.3 817.3 304 778.6 305.5 C739.9 306.9 630.8 311 591.6 310.6 C552.4 310.2 557.7 305.8 543.3 303.1 C528.9 300.3 514.1 298.3 505.4 294 C496.6 289.7 492.2 295.4 490.8 277 C489.4 258.7 497.1 207.6 496.7 184.1 C496.4 160.6 486.2 146.2 488.8 136.1 C491.4 125.9 503.5 127.8 512.3 123.4 C521 119 529.3 112.2 541.2 109.6 C553 107 542 109.2 583.3 108.1 C624.6 106.9 746.3 102.9 789 102.8 C831.7 102.6 826 105 839.4 107.2 C852.8 109.3 863.4 110.7 869.6 115.9 C875.9 121 876.5 120.2 876.9 138.2 C877.2 156.2 872.6 201.5 871.6 223.7Z",
	box: [
		486.2,
		877.2,
		102.6,
		311
	]
};
var needsInner = {
	d: "M762.2 242.1 C761.3 255.8 753.3 270.7 739.9 278.6 C726.5 286.6 705.5 287.6 681.7 289.9 C658 292.2 620.3 294.5 597.7 292.3 C575.1 290.1 558.2 284.9 546 276.6 C533.8 268.4 525.2 256.1 524.4 242.7 C523.7 229.2 530.2 206.4 541.4 196.2 C552.6 185.9 567.1 185 591.5 181.2 C615.9 177.5 662 171.2 687.6 173.7 C713.2 176.3 732.6 185 745 196.4 C757.4 207.8 763 228.4 762.2 242.1Z",
	box: [
		523.7,
		763,
		171.2,
		294.5
	]
};
var idleWash = {
	d: "M882.1 416.4 C881.8 439.7 877.3 495.5 872.7 516 C868.1 536.4 862.8 533.9 854.4 539.2 C846.1 544.4 860.5 545.5 822.3 547.5 C784.2 549.4 670.6 551.7 625.7 551 C580.7 550.3 571 545.7 552.4 543.2 C533.8 540.6 524.9 539.3 514.1 535.9 C503.3 532.5 491.6 542.6 487.5 522.6 C483.4 502.6 488.4 440.8 489.6 415.8 C490.7 390.9 490.4 383.2 494.4 373 C498.3 362.7 504.9 358.4 513.2 354.2 C521.6 350.1 511.4 349.6 544.6 348 C577.9 346.5 665.7 345.5 712.6 344.7 C759.5 343.9 802.9 341.3 826.1 343.3 C849.3 345.3 843.7 351.1 851.8 356.7 C859.9 362.2 869.8 366.5 874.8 376.5 C879.9 386.4 882.5 393.2 882.1 416.4Z",
	box: [
		483.4,
		882.5,
		341.3,
		551.7
	]
};
// src/client/features/hq/Character.tsx
function eyesOf(pose) {
	return pose === "idle" || pose === "finished" ? "closed" : pose === "error" ? "crossed" : "open";
}
/** Where the eyes are, in the figure's own units, for the marks drawn over a body that has none of its own. */
var FOX_EYES = [[-7.5, -26.5], [7, -26.5]];
var OWL_EYES = [[-7, -25], [7, -25]];
var BLOB_EYES = [[-6.5, -26], [6.5, -26]];
/** Two closed eyes: small downward arcs. */
function Lids({ at }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		strokeWidth: "1.9",
		d: at.map(([x, y]) => `M${x - 3.6} ${y} Q${x} ${y + 3.8} ${x + 3.6} ${y}`).join(" ")
	});
}
/** Two crossed-out eyes. */
function Crosses({ at }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		strokeWidth: "1.9",
		d: at.map(([x, y]) => `M${x - 3} ${y - 3} L${x + 3} ${y + 3} M${x + 3} ${y - 3} L${x - 3} ${y + 3}`).join(" ")
	});
}
function Fox({ pose }) {
	const eyes = eyesOf(pose);
	if (eyes === "closed") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FoxAsleep, {});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FoxBody, {}), eyes === "open" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FoxFace, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Crosses, { at: FOX_EYES })] });
}
function Owl({ pose }) {
	const eyes = eyesOf(pose);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		pose === "error" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OwlTuftDroop, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OwlTuft, {}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(OwlTrunk, {}),
		pose === "waiting" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OwlWingUp, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OwlWingL, {}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(OwlWingR, {}),
		eyes === "open" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(OwlEyeWash, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OwlEyeRings, {})] }),
		eyes === "closed" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lids, { at: OWL_EYES }),
		eyes === "crossed" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(OwlEyeWashX, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(OwlEyeRingsX, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(OwlEyeCrosses, {})
		] })
	] });
}
/** The rabbit in the HQ scene, with its paws on the same baseline as the fox and owl. */
function Rabbit({ pose }) {
	const eyes = eyesOf(pose);
	const face = [[-6, -20], [6, -20]];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-selection-surface stroke-action",
			strokeWidth: "2.2",
			d: "M12 -15 C17 -21 24 -15 19 -9 C18 -7 14 -6 11 -8Z"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-selection-surface stroke-action",
			strokeWidth: "2.5",
			strokeLinejoin: "round",
			d: "M-11 -27 C-15 -34 -20 -49 -14 -51 C-9 -53 -5 -44 -3 -34 C-1 -35 1 -35 3 -34 C5 -43 9 -53 14 -51 C20 -49 15 -34 11 -27 C17 -24 19 -19 17 -14 C16 -11 14 -9 12 -8 C16 -6 16 -1 11 -1 C7 -1 4 -2 2 -2 H-2 C-4 -2 -7 -1 -11 -1 C-16 -1 -16 -6 -12 -8 C-14 -9 -16 -11 -17 -14 C-19 -19 -17 -24 -11 -27Z"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-none stroke-action",
			strokeWidth: "2.6",
			strokeLinecap: "round",
			d: "M-9 -30 C-13 -36 -14 -42 -14 -45M9 -30 C13 -36 14 -42 14 -45"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
			className: "fill-white stroke-none",
			cx: "0",
			cy: "-11.5",
			rx: "8.5",
			ry: "6.1"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
			className: "fill-critter-ink stroke-none",
			cx: "0",
			cy: "-13.8",
			rx: "1.8",
			ry: "1.5"
		}),
		eyes === "open" && face.map(([x, y]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			className: "fill-ink stroke-none",
			cx: x,
			cy: y,
			r: "2.1"
		}, x)),
		eyes === "closed" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
			className: "stroke-ink",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lids, { at: face })
		}),
		eyes === "crossed" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
			className: "stroke-ink",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Crosses, { at: face })
		})
	] });
}
/** Any other agent: a neutral blob with a dashed outline, like the unknown buddy. */
function Blob$1({ pose }) {
	const eyes = eyesOf(pose);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-series-neutral stroke-series-neutral",
			fillOpacity: "0.3",
			strokeOpacity: "0.35",
			strokeWidth: "1.2",
			d: "M-16 -22 C-16 -36 -8 -43 1 -43 C10 -43 17 -36 16.5 -22 C16 -10 15 -2 11 -1 L-11 -1 C-15 -2 -16 -10 -16 -22Z"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "stroke-ink-muted",
			strokeWidth: "1.9",
			strokeDasharray: "4 3",
			d: "M-17 -22 C-17 -37 -8 -44 0 -44 C9 -44 18 -37 17.5 -22 C17 -10 16 -2 12 0 L-12 0 C-16 -2 -17 -10 -17 -22Z"
		}),
		eyes === "open" && BLOB_EYES.map(([x, y]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			className: "fill-ink stroke-none",
			cx: x,
			cy: y,
			r: "2.8"
		}, x)),
		eyes === "closed" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Lids, { at: BLOB_EYES }),
		eyes === "crossed" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Crosses, { at: BLOB_EYES })
	] });
}
/** How tall each figure is at scale 1, for placing what hangs above it (the arrows and the bubble). */
var FIGURE_HEIGHT = {
	claude: 50,
	codex: 53,
	antigravity: 52,
	other: 44
};
/** The scale each is drawn at, so a fox and an owl read as the same size of creature. */
var FIGURE_SCALE = {
	claude: .95,
	codex: 1.1,
	antigravity: 1,
	other: 1.05
};
var CAPTAIN_SCALE = 1.15;
function Character({ provider, pose, captain }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [provider === "claude" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Fox, { pose }) : provider === "codex" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Owl, { pose }) : provider === "antigravity" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Rabbit, { pose }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Blob$1, { pose }), captain && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pennant, {})] });
}
// src/client/features/hq/sketch.ts
function random(seed) {
	let a = seed >>> 0;
	return () => {
		a = a + 1831565813 >>> 0;
		let t = Math.imul(a ^ a >>> 15, 1 | a);
		t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
		return ((t ^ t >>> 14) >>> 0) / 4294967296;
	};
}
var r1 = (n) => Math.round(n * 10) / 10;
var pt = (x, y) => `${r1(x)} ${r1(y)}`;
/** A small stable number from a string, to seed a room's strokes. */
function seedOf(text) {
	let h = 2166136261;
	for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
	return h >>> 0;
}
/** One slightly bowed, slightly overshooting line, as a cubic path. */
function sketchLine(x1, y1, x2, y2, seed) {
	const rnd = random(seed);
	const jitter = (amount) => (rnd() - .5) * 2 * amount;
	const dx = x2 - x1;
	const dy = y2 - y1;
	const length = Math.hypot(dx, dy) || 1;
	const nx = -dy / length;
	const ny = dx / length;
	const bow = Math.min(1.6, length / 60);
	const a = jitter(bow);
	const b = jitter(bow);
	return `M${pt(x1 + jitter(.8), y1 + jitter(.8))} C${pt(x1 + dx / 3 + nx * a, y1 + dy / 3 + ny * a)} ${pt(x1 + 2 * dx / 3 + nx * b, y1 + 2 * dy / 3 + ny * b)} ${pt(x2 + jitter(.8), y2 + jitter(.8))}`;
}
/** Four sketched sides. */
function sketchBox(x, y, w, h, seed) {
	return [
		sketchLine(x, y, x + w, y, seed),
		sketchLine(x + w, y, x + w, y + h, seed + 1),
		sketchLine(x + w, y + h, x, y + h, seed + 2),
		sketchLine(x, y + h, x, y, seed + 3)
	].join(" ");
}
/** A loosely closed blob over a rectangle: a wash that does not quite meet its outline. */
function washBox(x, y, w, h, seed) {
	const rnd = random(seed);
	const jitter = (amount) => (rnd() - .5) * 2 * amount;
	const corner = (cx, cy) => pt(cx + jitter(2.2), cy + jitter(2.2));
	const midX = x + w / 2;
	const midY = y + h / 2;
	return `M${corner(x, y)} Q${pt(midX, y + jitter(2))} ${corner(x + w, y)} Q${pt(x + w + jitter(2), midY)} ${corner(x + w, y + h)} Q${pt(midX, y + h + jitter(2))} ${corner(x, y + h)} Q${pt(x + jitter(2), midY)} ${pt(x + jitter(1), y + jitter(1))}Z`;
}
// src/client/features/hq/stage.ts
var REACH = {
	editing: {
		captain: [65, 89],
		helper: [44, 57]
	},
	working: {
		captain: [65, 89],
		helper: [44, 57]
	},
	reading: {
		captain: [44, 57],
		helper: [44, 57]
	},
	command: {
		captain: [22, 54],
		helper: [22, 54]
	},
	thinking: {
		captain: [30, 22],
		helper: [30, 22]
	},
	waiting: {
		captain: [46, 28],
		helper: [46, 28]
	},
	idle: {
		captain: [33, 33],
		helper: [33, 33]
	},
	error: {
		captain: [24, 42],
		helper: [24, 42]
	},
	finished: {
		captain: [24, 28],
		helper: [24, 28]
	},
	starting: {
		captain: [34, 24],
		helper: [34, 24]
	}
};
/** With no desk: a crowded room lets its readers and writers stand and hold their sheets. */
var STANDING = [24, 38];
var DESKED = /* @__PURE__ */ new Set([
	"editing",
	"working",
	"reading"
]);
var MARGIN_LEFT = 26;
var MARGIN_RIGHT = 22;
var GAP = 6;
var BENCH = 50;
/** Below this a line of characters is too small to read, so desks are put away before shrinking further. */
var COMFORTABLE = .72;
var MAX_SPREAD = 28;
/** From this width a room is the one wide room, which leaves a solo agent space to either side. */
var WIDE = 500;
function reachOf(c, desk) {
	const own = REACH[c.pose][c.captain ? "captain" : "helper"];
	return DESKED.has(c.pose) && !desk ? STANDING : own;
}
function planStage(characters, bench, width) {
	const room = width - MARGIN_LEFT - MARGIN_RIGHT;
	const extent = (desk) => characters.reduce((sum, c) => sum + reachOf(c, desk)[0] + reachOf(c, desk)[1] + GAP, 0) + (bench > 0 ? BENCH : 0);
	const desk = extent(true) <= room / COMFORTABLE;
	const total = extent(desk);
	const scale = Math.min(1, room / total);
	const spread = scale < 1 ? 0 : Math.min(MAX_SPREAD, (room - total) / Math.max(1, characters.length));
	let cursor = MARGIN_LEFT + (characters.length === 1 && bench === 0 && scale === 1 && width >= WIDE ? (room - total) / 2 : 0);
	return {
		stations: characters.map((c) => {
			const [left, right] = reachOf(c, desk);
			const x = cursor + left * scale;
			cursor += (left + right + GAP) * scale + spread;
			return {
				x,
				desk: desk && DESKED.has(c.pose)
			};
		}),
		scale,
		benchX: bench > 0 ? cursor + BENCH * scale / 2 : null,
		end: cursor + (bench > 0 ? BENCH * scale : 0)
	};
}
/** Whether neighbouring captions would run into each other along one row, so a crowded room puts every other one a line lower. */
function captionsCollide(characters, stations, size, measure = (text, fontSize) => text.length * fontSize * .56) {
	const width = (c) => measure(c.caption, size) + 4;
	return characters.some((c, i) => {
		const next = characters[i + 1];
		const a = stations[i];
		const b = stations[i + 1];
		return next && a && b ? b.x - a.x < (width(c) + width(next)) / 2 : false;
	});
}
var SIGN$1 = {
	x: 16,
	y: 12,
	h: 44
};
var SEAT = 28;
var CUSHION = 15;
/** Handwriting sizes, in room units (a room is drawn at about the size it has here, a little less in a crowded row). */
var TITLE_SIZE = 15;
var SMALL_SIZE = 13;
/**
* The sign is as wide as the room allows, and its two lines are cut to fit with an ellipsis. At two and three columns it is wide
* enough for "usage-metrics · solo" beside the star (the longest ordinary second line). It stops short of the window, whose left edge
* is 85 units in from the room's right (so 180 in a one-column room, with a gap), and, at two columns, at 194 so the idle room's
* bookshelf (`shelfX` in `Room`) keeps its place.
*/
function signWidth(width) {
	return width <= 300 ? 180 : width <= 380 ? 200 : width <= 460 ? 194 : 230;
}
/**
* The star on a room that needs the owner sits at the sign's right end: its left tip is 34 units in from the sign's right edge, and it is as tall as both
* lines of text. Text on that sign stops 34 units sooner than the 12-unit margin it otherwise keeps, which leaves about 12 units
* between the last letter (the ellipsis, the widest glyph) and the star's tip.
*/
var STAR_CLEARANCE = 34;
/** The width, in room units, the sign's two lines of text may use: the sign less its margins, and less the star's room when it has a star. */
function signTextWidth(sign, needs) {
	return sign - 24 - (needs ? STAR_CLEARANCE : 0);
}
/** How many characters of the scene's handwriting at `size` fit in `room` units. */
function capacity(room, size) {
	return Math.max(4, Math.floor(room / (size * .54)));
}
/** Cuts `text` to `chars` characters, ending in an ellipsis when it was cut. */
function cut(text, chars) {
	return text.length <= chars ? text : `${text.slice(0, chars - 1).trimEnd()}…`;
}
/** Cuts `text` to what fits in `room` units of the scene's handwriting at `size`, ending in an ellipsis when it was cut. */
function fit(text, room, size) {
	return cut(text, capacity(room, size));
}
var PLACE_SEPARATOR = " · ";
/** The least of a place worth drawing: three letters and the ellipsis. */
var PLACE_MIN = 4;
/**
* The sign's second line, "place · state" ("usage-metrics · captain + 3"). The state (the crew, or how long it has been idle) is
* what the owner reads this line for, so it is never cut for the place: the place takes what is left of the line and is cut with an
* ellipsis, and when less than `PLACE_MIN` characters are left the place is left off and the line is the state alone. Only a state
* that is wider than the whole line is cut itself. With no place the line is the state.
*/
function fitSecondLine(place, state, room, size) {
	const left = capacity(room, size) - state.length - 3;
	if (place === null || left < PLACE_MIN) return fit(state, room, size);
	return `${cut(place, left)}${PLACE_SEPARATOR}${state}`;
}
function Frame$1({ width, height, edgeRight, seed }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-border-strong stroke-border-strong",
			fillOpacity: "0.35",
			strokeOpacity: "0.2",
			strokeWidth: "1.2",
			d: washBox(2, 211, width - 4, height - 210 - 3, seed)
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			strokeWidth: "1.5",
			d: sketchLine(3, 0, 3, height, seed + 10)
		}),
		edgeRight && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			strokeWidth: "1.5",
			d: sketchLine(width - 3, 0, width - 3, height, seed + 11)
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			strokeWidth: "1.6",
			d: sketchLine(0, 210, width, 210, seed + 12)
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			strokeWidth: "1.4",
			d: sketchLine(0, height - 2, width, height - 2, seed + 13)
		})
	] });
}
/** A wash from the mockup stretched over the room's own box. */
function Blob({ blob, frame, className, fillOpacity, strokeOpacity }) {
	const [x0, x1, y0, y1] = frame.of;
	const sx = frame.w / (x1 - x0);
	const sy = frame.h / (y1 - y0);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		className,
		fillOpacity,
		strokeOpacity,
		strokeWidth: "1.2",
		vectorEffect: "non-scaling-stroke",
		transform: `translate(${frame.x} ${frame.y}) scale(${sx} ${sy}) translate(${-x0} ${-y0})`,
		d: blob.d
	});
}
function Sign$1({ width, room, seed }) {
	const { x, y, h } = SIGN$1;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-surface stroke-surface",
			fillOpacity: "0.9",
			strokeOpacity: "0.2",
			strokeWidth: "1.2",
			d: washBox(x + 1, y + 1, width - 2, h - 2, seed + 20)
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			strokeWidth: "1.5",
			d: sketchBox(x, y, width, h, seed + 21)
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "stroke-ink-muted",
			strokeWidth: "1.2",
			d: `${sketchLine(x + 14, 0, x + 14, y + 2, seed + 25)} ${sketchLine(x + width - 14, 0, x + width - 14, y + 2, seed + 26)}`
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			className: "fill-ink stroke-none",
			cx: x + 14,
			cy: y + 3.5,
			r: "1.5"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			className: "fill-ink stroke-none",
			cx: x + width - 14,
			cy: y + 3.5,
			r: "1.5"
		}),
		room.mood === "needs" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
			transform: `translate(${x + width - 24} ${y + 21})`,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Star, {})
		})
	] });
}
/** Seated characters sit behind a desk; the rest stand on the floor. */
function Figure({ c, seat }) {
	const scale = FIGURE_SCALE[c.provider] * (c.captain ? CAPTAIN_SCALE : 1);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
		transform: `translate(0 ${-seat}) scale(${scale})`,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Character, {
			provider: c.provider,
			pose: c.pose,
			captain: c.captain
		})
	});
}
/** One character with what it works at. The origin is the floor under the character. */
function Station({ c, desk }) {
	const at = c.captain ? 12 : 4;
	switch (c.pose) {
		case "editing":
		case "working": return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Figure, {
				c,
				seat: desk ? SEAT : 0
			}),
			desk && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				transform: `translate(${c.captain ? 12 : 6.5} 0)`,
				children: c.captain ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeskBig, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeskSmall, {})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
				transform: `translate(${at} 0)`,
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeskPaper, {}), c.pose === "editing" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeskScribbles, {})]
			})
		] });
		case "reading": return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Figure, {
			c,
			seat: desk ? SEAT : 0
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
			transform: "translate(6.5 0)",
			children: [
				desk && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeskSmall, {}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReadSheetTilt, {}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReadArm, {})
			]
		})] });
		case "command": return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Figure, {
			c,
			seat: 0
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Terminal, {})] });
		case "thinking": return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Figure, {
			c,
			seat: 0
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ThoughtDots, {})] });
		case "waiting": return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Figure, {
			c,
			seat: 0
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
			transform: "translate(4 -4) scale(0.9)",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(QBubble, {})
		})] });
		case "idle": return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cushion, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Figure, {
				c,
				seat: CUSHION
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ZMarks, {})
		] });
		case "error": return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Figure, {
			c,
			seat: 0
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ErrorMarks, {})] });
		case "finished": return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Figure, {
			c,
			seat: 0
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "stroke-success",
			strokeWidth: "2.4",
			d: "M17 -50 L21.5 -44.5 L30 -56"
		})] });
		case "starting": return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Figure, {
			c,
			seat: 0
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
			transform: "translate(-34 0)",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mug, {})
		})] });
	}
}
/** Where an agent's head is, for the arrows: the floor, the seat, and the figure's height, all at the stage's scale. */
function headTop(c, station, scale) {
	return 210 - scale * ((station.desk ? SEAT : c.pose === "idle" ? CUSHION : 0) + FIGURE_HEIGHT[c.provider] * FIGURE_SCALE[c.provider] * (c.captain ? CAPTAIN_SCALE : 1));
}
/** A grape arrow from the captain over to a helper, with the loop the mockup draws on the way. */
function Arrow({ from, to, rank, step }) {
	const [x0, top0] = from;
	const [x1, top1] = to;
	const y0 = top0 - 4;
	const y1 = top1 - 8;
	const control = (8 * Math.max(66, Math.min(y0, y1) - 26 - rank * step) - y0 - y1) / 6;
	const mid = (x0 + x1) / 2;
	const top = (y0 + y1 + 6 * control) / 8;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: `M${x0} ${y0} C${x0} ${control} ${x1} ${control} ${x1} ${y1}` }),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: `M${x1 - 5.5} ${y1 - 8.5} L${x1} ${y1} L${x1 + 5.3} ${y1 - 7.5}` }),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			cx: mid,
			cy: top - 4,
			r: "4.2"
		})
	] });
}
function Room({ room, width, height, edgeRight, staggeredCaptions }) {
	const seed = seedOf(room.id);
	const stage = planStage(room.characters, room.bench, width);
	const sign = signWidth(width);
	const signText = signTextWidth(sign, room.mood === "needs");
	const solo = room.characters.length === 1;
	const needs = room.mood === "needs";
	const idle = room.mood === "idle";
	const free = width - 22 - stage.end;
	const captain = room.characters[0];
	const captainStation = stage.stations[0];
	const staggered = staggeredCaptions ?? captionsCollide(room.characters, stage.stations, SMALL_SIZE);
	const shelfX = SIGN$1.x + sign + 80;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		viewBox: `0 0 ${width} ${height}`,
		className: "block h-auto w-full overflow-visible",
		"aria-hidden": "true",
		focusable: "false",
		"data-testid": "hq-room",
		"data-session": room.id,
		"data-mood": room.mood,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
				className: cx("fill-none stroke-ink", BOIL[room.slot % 3]),
				strokeLinecap: "round",
				strokeLinejoin: "round",
				children: [
					needs && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Blob, {
						blob: needsOuter,
						frame: {
							x: 8,
							y: 6,
							w: width - 16,
							h: 200,
							of: needsOuter.box
						},
						className: "fill-sunshine stroke-sunshine",
						fillOpacity: "0.16",
						strokeOpacity: "0.3"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Blob, {
						blob: needsInner,
						frame: {
							x: 8,
							y: 6,
							w: width - 16,
							h: 200,
							of: needsOuter.box
						},
						className: "fill-sunshine stroke-sunshine",
						fillOpacity: "0.08",
						strokeOpacity: "0.12"
					})] }),
					idle && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Blob, {
						blob: idleWash,
						frame: {
							x: 8,
							y: 6,
							w: width - 16,
							h: height - 10,
							of: idleWash.box
						},
						className: "fill-series-neutral stroke-series-neutral",
						fillOpacity: "0.12",
						strokeOpacity: "0.22"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Frame$1, {
						width,
						height,
						edgeRight,
						seed
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sign$1, {
						width: sign,
						room,
						seed
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
						transform: `translate(${width - 58} 60)`,
						children: idle ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BlindWindow, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Window, {})
					}),
					idle && shelfX + 59 < width - 70 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
						transform: `translate(${shelfX} 112)`,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Books, {})
					}),
					solo && width >= 500 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
						transform: `translate(${width - 46} 210)`,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Door, {})
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
						transform: `translate(${width * .2} 210)`,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plant, {})
					})] }) : solo && free >= 70 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
						transform: `translate(${width - 46} 210)`,
						children: seed % 2 === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Door, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plant, {})
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
				className: cx("fill-none stroke-ink", BOIL[(room.slot + 1) % 3]),
				strokeLinecap: "round",
				strokeLinejoin: "round",
				children: [
					captain && captainStation && room.characters.length > 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
						className: "stroke-action",
						strokeWidth: "2",
						children: room.characters.slice(1).map((c, i) => {
							const station = stage.stations[i + 1];
							return station ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Arrow, {
								from: [captainStation.x + 3 + i * 4, headTop(captain, captainStation, stage.scale)],
								to: [station.x, headTop(c, station, stage.scale)],
								rank: i,
								step: room.characters.length > 4 ? 10 : 13
							}, c.id) : null;
						})
					}),
					room.characters.map((c, i) => {
						const station = stage.stations[i];
						return station ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
							transform: `translate(${station.x} 210) scale(${stage.scale})`,
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Station, {
								c,
								desk: station.desk
							})
						}, c.id) : null;
					}),
					stage.benchX !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
						className: "stroke-ink-muted",
						strokeWidth: "1.8",
						d: `M${stage.benchX - 18} 198 H${stage.benchX + 18} M${stage.benchX - 14} 198 V209 M${stage.benchX + 14} 198 V209`
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
					x: SIGN$1.x + 12,
					y: SIGN$1.y + 20,
					fontSize: TITLE_SIZE,
					fontWeight: "600",
					className: "fill-ink",
					"data-hq-max-width": signText,
					children: fit(room.name, signText, TITLE_SIZE)
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
					x: SIGN$1.x + 12,
					y: SIGN$1.y + 36,
					fontSize: SMALL_SIZE,
					className: "fill-ink-muted",
					"data-hq-max-width": signText,
					"data-hq-priority": room.detail,
					children: fitSecondLine(room.place, room.detail, signText, SMALL_SIZE)
				}),
				room.characters.map((c, i) => {
					const station = stage.stations[i];
					return station ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
						x: station.x,
						y: 227 + (staggered && i % 2 === 1 ? 14 : 0),
						fontSize: SMALL_SIZE,
						textAnchor: "middle",
						className: "fill-ink-muted",
						children: c.caption
					}, c.id) : null;
				}),
				stage.benchX !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
					x: stage.benchX,
					y: 192,
					fontSize: SMALL_SIZE,
					textAnchor: "middle",
					className: "fill-ink-muted",
					children: SCENE_COPY.bench(room.bench)
				})
			] })
		]
	});
}
/** A cell of the building with nobody in it: walls and a floor. */
function EmptyRoom({ width, height, edgeRight, slot }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
		viewBox: `0 0 ${width} ${height}`,
		className: "block h-auto w-full overflow-visible",
		"aria-hidden": "true",
		focusable: "false",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
			className: cx("fill-none stroke-ink", BOIL[slot % 3]),
			strokeLinecap: "round",
			strokeLinejoin: "round",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Frame$1, {
				width,
				height,
				edgeRight,
				seed: seedOf(`empty-${slot}`)
			})
		})
	});
}
// src/client/features/hq/scene.ts
var POSE_OF_ACTIVITY = {
	thinking: "thinking",
	planning: "thinking",
	responding: "working",
	reading: "reading",
	editing: "editing",
	command: "command",
	delegating: "working",
	tool: "working",
	none: "working"
};
function poseOf(agent) {
	if ((agent.state === "idle" || agent.state === "finished") && agent.backgroundWorkActive) return "working";
	if (isReadyToReview(agent)) return "finished";
	if ((agent.state === "idle" || agent.state === "finished") && hasReportedBackgroundWork(agent)) return "working";
	switch (agent.state) {
		case "working": return POSE_OF_ACTIVITY[agent.activity];
		case "waiting": return "waiting";
		case "idle": return "idle";
		case "error": return "error";
		case "finished": return "finished";
		case "starting": return "starting";
	}
}
/** The root, then everyone it spawned, nested ones after the agent that spawned them. */
function inOrder(node) {
	return [node.agent, ...node.children.flatMap(inOrder)];
}
var time = (instant) => Date.parse(instant);
var idle = (agent) => agent.state === "idle" && poseOf(agent) === "idle";
/** Where the session runs: the repository's name (without its owner), else the workspace. */
function placeOf(root) {
	return root.repo?.split("/").pop() || root.workspace || null;
}
/** The sign's two lines of name: the root's title (one line of text) and where it runs, else the place alone and nothing to repeat. */
function signNames(root) {
	const place = placeOf(root);
	const title = agentDisplayTitle(root)?.replace(/\s+/g, " ");
	if (!title) return {
		name: place ?? HQ_COPY.noName,
		place: null
	};
	return {
		name: title,
		place: title === place ? null : place
	};
}
function roomDetail(session, agents, nowMs) {
	const root = session.root.agent;
	const helpers = session.size - 1;
	if (helpers > 0) return SCENE_COPY.captain(helpers);
	const napping = agents.every(idle);
	return dotJoin([root.parentAway ? SCENE_COPY.parentAway : !napping && SCENE_COPY.solo, napping && SCENE_COPY.idle(elapsed(time(root.since), nowMs))]);
}
function roomOf(session, slot, nowMs) {
	const agents = inOrder(session.root);
	const drawn = agents.slice(0, 6);
	return {
		id: session.id,
		slot,
		...signNames(session.root.agent),
		detail: roomDetail(session, agents, nowMs),
		mood: agents.some((a) => a.state === "waiting") ? "needs" : agents.every(idle) ? "idle" : "normal",
		characters: drawn.map((agent, i) => ({
			id: agent.id,
			provider: agent.provider,
			pose: poseOf(agent),
			caption: sceneCaption(agent),
			captain: i === 0 && agents.length > 1
		})),
		bench: agents.length - drawn.length
	};
}
/**
* Lays the sessions out in rooms, one for every session, `columns` to a row. While a session is present it keeps its slot: one that
* is gone leaves its slot empty (drawn as an empty room) and a new one takes the lowest free slot. Only the rows after the last
* occupied slot are dropped, so no room ever moves because of another one leaving. When the column count itself changes (the window
* was resized) the slots are closed up instead, in the order they had, since the grid is being redrawn anyway.
*/
function layoutScene(prev, sessions, { columns, nowMs }) {
	const before = new Map((prev?.rooms ?? []).map((room) => [room.id, room.slot]));
	const kept = sessions.filter((session) => before.has(session.id)).map((session) => ({
		id: session.id,
		slot: before.get(session.id) ?? 0
	})).sort((a, b) => a.slot - b.slot);
	const slots = new Map(prev?.cols === columns ? kept.map(({ id, slot }) => [id, slot]) : kept.map(({ id }, index) => [id, index]));
	const taken = new Set(slots.values());
	let free = 0;
	for (const session of sessions) {
		if (slots.has(session.id)) continue;
		while (taken.has(free)) free += 1;
		slots.set(session.id, free);
		taken.add(free);
	}
	const rooms = sessions.map((session) => roomOf(session, slots.get(session.id) ?? 0, nowMs)).sort((a, b) => a.slot - b.slot);
	const last = rooms.at(-1)?.slot;
	return {
		rooms,
		cols: columns,
		cells: last === void 0 ? 0 : columns * Math.ceil((last + 1) / columns)
	};
}
// src/client/features/hq/sceneFilters.tsx
var LINE_BOIL_SEEDS = [
	3,
	11,
	27
];
var LETTERS = [
	"a",
	"b",
	"c"
];
function useSceneFilters() {
	const base = `hq-wobble-${(0, import_react.useId)().replace(/[^a-zA-Z0-9_-]/g, "")}`;
	const defs = LINE_BOIL_SEEDS.map((seed, i) => ({
		id: `${base}-${LETTERS[i]}`,
		seed
	}));
	const style = {};
	defs.forEach(({ id }, i) => {
		style[`--hq-wobble-${LETTERS[i]}`] = `url(#${id})`;
	});
	return {
		style,
		defs
	};
}
function LineBoilFilter({ id, seed }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("filter", {
		id,
		x: "-3%",
		y: "-3%",
		width: "106%",
		height: "106%",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("feTurbulence", {
			type: "fractalNoise",
			baseFrequency: "0.04",
			numOctaves: "2",
			seed,
			result: "n"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("feDisplacementMap", {
			in: "SourceGraphic",
			in2: "n",
			scale: "2.4",
			xChannelSelector: "R",
			yChannelSelector: "G"
		})]
	});
}
function SceneFilters({ defs }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
		width: "0",
		height: "0",
		className: "pointer-events-none absolute",
		"aria-hidden": "true",
		focusable: "false",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("defs", { children: defs.map(({ id, seed }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LineBoilFilter, {
			id,
			seed
		}, id)) })
	});
}
// src/client/features/hq/HqScene.tsx
/** The in-scene handwriting, defined once: the self-hosted Playpen Sans (the @font-face in theme/globals.css), then system handwriting faces. */
var HAND_FONT = "'Playpen Sans', 'Bradley Hand', 'Segoe Print', 'Chalkboard SE', 'Comic Sans MS', cursive";
/** A room's drawing box, in its own units, by how many columns the building has. */
var WIDTH$1 = {
	1: 290,
	2: 420,
	3: 360
};
/** Whether two scenes put the same sessions in the same cells. */
function sameSlots(a, b) {
	const key = (scene) => `${scene.cols}/${scene.cells}/${scene.rooms.map((room) => `${room.id}:${room.slot}`).join(",")}`;
	return key(a) === key(b);
}
/** The notebook page every HQ drawing sits on: cream paper, ruled lines, room for the margin line (the caller adds it and a max width). */
var PAGE_CLASS = cx("pointer-events-none relative isolate select-none overflow-hidden rounded-md border border-border bg-canvas", "bg-[linear-gradient(to_bottom,transparent_25px,var(--color-border)_25px,var(--color-border)_26px)] bg-[length:100%_26px]", "pb-3 pl-6 pr-3 pt-4 min-[720px]:pl-[52px] min-[720px]:pr-5");
var ROOF = {
	wash: "M18 54 L500 6 L982 54 Z",
	ink: `${sketchLine(14, 54, 500, 6, 7)} ${sketchLine(500, 6, 986, 54, 8)}`,
	eave: sketchLine(14, 54, 986, 54, 9)
};
/** The roof stretches to the building's width; its strokes keep their weight. */
function Roof() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
		viewBox: "0 0 1000 56",
		preserveAspectRatio: "none",
		className: "block h-12 w-full overflow-visible",
		"aria-hidden": "true",
		focusable: "false",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
			className: cx("fill-none stroke-ink", BOIL[0]),
			strokeLinecap: "round",
			strokeLinejoin: "round",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					className: "fill-border-strong stroke-border-strong",
					fillOpacity: "0.25",
					strokeOpacity: "0.15",
					strokeWidth: "1.2",
					vectorEffect: "non-scaling-stroke",
					d: ROOF.wash
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					strokeWidth: "1.5",
					vectorEffect: "non-scaling-stroke",
					d: ROOF.ink
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					strokeWidth: "1.5",
					vectorEffect: "non-scaling-stroke",
					d: ROOF.eave
				})
			]
		})
	});
}
function Vent() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
		viewBox: "0 0 24 24",
		className: "absolute left-1/2 top-[14px] h-6 w-6 -translate-x-1/2",
		"aria-hidden": "true",
		focusable: "false",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
			className: cx("fill-none stroke-ink", BOIL[0]),
			strokeLinecap: "round",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
					className: "fill-selection-surface stroke-selection-surface",
					cx: "12",
					cy: "12",
					r: "7.5",
					strokeWidth: "1.2"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
					cx: "12",
					cy: "12",
					r: "8",
					strokeWidth: "1.5"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
					strokeWidth: "1.4",
					d: "M12 4.5 V19.5"
				})
			]
		})
	});
}
function Ground() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
		viewBox: "0 0 1000 14",
		preserveAspectRatio: "none",
		className: "block h-3.5 w-full overflow-visible",
		"aria-hidden": "true",
		focusable: "false",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
			className: cx("fill-none stroke-ink", BOIL[2]),
			strokeLinecap: "round",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "stroke-border-strong",
				strokeOpacity: "0.5",
				strokeWidth: "7",
				vectorEffect: "non-scaling-stroke",
				d: sketchLine(0, 9, 1e3, 9, 21)
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				strokeWidth: "1.7",
				vectorEffect: "non-scaling-stroke",
				d: sketchLine(2, 4, 998, 4, 22)
			})]
		})
	});
}
/** "HQ, today", with a grape underline. In the page's handwriting, not a heading: the page's own title is the h1. */
function Heading() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mb-1 w-fit",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-[22px] font-semibold leading-7 text-ink",
			style: { fontFamily: HAND_FONT },
			children: SCENE_COPY.heading
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
			viewBox: "0 0 120 8",
			className: "-mt-0.5 block h-2 w-[120px] overflow-visible",
			"aria-hidden": "true",
			focusable: "false",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-none stroke-action",
				strokeWidth: "1.8",
				strokeLinecap: "round",
				d: "M2 5 C30 2 70 6 104 4 C112 3.6 116 4.4 118 5"
			})
		})]
	});
}
function useColumns() {
	const wide = useMediaQuery("(min-width: 1280px)");
	const medium = useMediaQuery("(min-width: 720px)");
	return wide ? 3 : medium ? 2 : 1;
}
function HqScene({ sessions, nowMs }) {
	const columns = useColumns();
	const [previous, setPrevious] = (0, import_react.useState)(null);
	const scene = layoutScene(previous, sessions, {
		columns,
		nowMs
	});
	if (previous === null || !sameSlots(previous, scene)) setPrevious(scene);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Building, { scene });
}
function OrcaRooms({ agents }) {
	const cols = useColumns();
	const rooms = agents.slice(0, cols).map((agent, slot) => {
		const id = "orca-" + slot;
		const waiting = agent.state !== "working";
		return {
			id,
			slot,
			name: providerName(agent.provider),
			place: agent.workspace,
			detail: "Orca",
			mood: waiting ? "needs" : "normal",
			characters: [{
				id,
				provider: agent.provider,
				captain: false,
				pose: waiting ? "waiting" : "working",
				caption: agent.state === "blocked" ? "Blocked" : waiting ? "Needs you" : "Working"
			}],
			bench: 0
		};
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Building, { scene: {
		cols,
		cells: cols,
		rooms
	} });
}
function Building({ scene }) {
	const filters = useSceneFilters();
	const width = WIDTH$1[scene.cols];
	const height = scene.rooms.some((room) => captionsCollide(room.characters, planStage(room.characters, room.bench, width).stations, 13)) ? 252 : 236;
	const byslot = new Map(scene.rooms.map((room) => [room.slot, room]));
	const cells = Array.from({ length: scene.cells }, (_, slot) => ({
		slot,
		room: byslot.get(slot)
	}));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		"aria-hidden": "true",
		"data-testid": "hq-scene",
		className: cx(PAGE_CLASS, "max-w-[1000px]"),
		style: {
			...filters.style,
			fontFamily: HAND_FONT
		},
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SceneFilters, { defs: filters.defs }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-y-0 left-3 w-px bg-series-delivery/30 min-[720px]:left-10" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Heading, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Roof, {}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Vent, {}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid",
						style: { gridTemplateColumns: `repeat(${scene.cols}, minmax(0, 1fr))` },
						children: cells.map(({ slot, room }) => room ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Room, {
							room,
							width,
							height,
							edgeRight: slot % scene.cols === scene.cols - 1
						}, room.id) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EmptyRoom, {
							slot,
							width,
							height,
							edgeRight: slot % scene.cols === scene.cols - 1
						}, `empty-${slot}`))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Ground, {})
				]
			})
		]
	});
}
// src/client/features/hq/AfkScene.tsx
var WIDTH = 480;
var FLOOR = 204;
var HEIGHT = 254;
var SIGN = {
	x: 120,
	y: 18,
	w: 200,
	h: 88
};
var NOTE = {
	x: 338,
	y: 36,
	w: 76,
	h: 68,
	turn: 5
};
var CHAIR_X = 96;
var DESK_X = 212;
var DOOR_X = 438;
var DOOR_SCALE = 1.2;
/** A hand-drawn deterministic jitter for the prints, so the trail looks walked rather than stamped. */
var turn = (i, base) => base + i * 37 % 17 - 8;
/** A fox's paw, pointing up: a pad and four toes. The origin is its centre. */
function FoxPrint() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		className: "fill-series-claude stroke-none",
		fillOpacity: "0.5",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
				cx: "0",
				cy: "2.4",
				rx: "4.8",
				ry: "4"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
				cx: "-5.2",
				cy: "-3",
				rx: "1.9",
				ry: "2.4"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
				cx: "-2",
				cy: "-6.4",
				rx: "1.9",
				ry: "2.4"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
				cx: "2",
				cy: "-6.4",
				rx: "1.9",
				ry: "2.4"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
				cx: "5.2",
				cy: "-3",
				rx: "1.9",
				ry: "2.4"
			})
		]
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		className: "stroke-series-claude",
		strokeWidth: "1.2",
		strokeOpacity: "0.9",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M-4.6 2.4 C-4.6 -1 4.6 -1 4.6 2.4 C4.6 5.8 -4.6 5.8 -4.6 2.4 Z" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "-5.2",
				cy: "-3",
				r: "1.8"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "-2",
				cy: "-6.4",
				r: "1.8"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "2",
				cy: "-6.4",
				r: "1.8"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				cx: "5.2",
				cy: "-3",
				r: "1.8"
			})
		]
	})] });
}
/** An owl's talons, pointing up: three toes forward, one back. The origin is its centre. */
function OwlPrint() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		className: "stroke-series-codex",
		strokeWidth: "1.8",
		strokeOpacity: "0.9",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M0 2 V-8 M0 2 L-6 -5.5 M0 2 L6 -5.5 M0 2 V7" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
			className: "fill-series-codex",
			strokeWidth: "0.8",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
					cx: "0",
					cy: "-8.6",
					r: "1.1"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
					cx: "-6.6",
					cy: "-6.2",
					r: "1.1"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
					cx: "6.6",
					cy: "-6.2",
					r: "1.1"
				})
			]
		})]
	});
}
var FOX_STEPS = [
	150,
	205,
	260,
	315,
	370
].map((x, i) => ({
	x,
	y: i % 2 ? 225 : 216
}));
var OWL_STEPS = [
	176,
	231,
	286,
	341,
	396
].map((x, i) => ({
	x,
	y: i % 2 ? 244 : 235
}));
/** The two trails, on the floor and heading right, to the door. */
function Prints() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [FOX_STEPS.map(({ x, y }, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
		transform: `translate(${x} ${y}) rotate(${turn(i, 90)})`,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FoxPrint, {})
	}, `fox-${x}`)), OWL_STEPS.map(({ x, y }, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
		transform: `translate(${x} ${y}) rotate(${turn(i + 3, 90)})`,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OwlPrint, {})
	}, `owl-${x}`))] });
}
/** A desk chair pushed back from the desk, its backrest still turning. The origin is the floor under the pole. */
function Chair() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-action stroke-action",
			fillOpacity: "0.3",
			strokeOpacity: "0.3",
			strokeWidth: "1.2",
			d: "M-22 -35 C-14 -39 14 -39 22 -35 C24 -32 22 -29 20 -29 C12 -26 -12 -26 -20 -29 C-23 -29 -24 -32 -22 -35 Z"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			strokeWidth: "2",
			d: "M-22 -35 C-14 -39 14 -39 22 -35 C24 -32 22 -29 19 -28.5 C12 -26 -12 -26 -19 -28.5 C-23 -29 -24 -32 -22 -35 Z"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			strokeWidth: "2",
			d: "M0 -26 V-10 M0 -10 L-17 -3 M0 -10 L17 -3 M0 -10 L0 -2"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
			strokeWidth: "1.8",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
					cx: "-19",
					cy: "-2.4",
					r: "2.4"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
					cx: "19",
					cy: "-2.4",
					r: "2.4"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
					cx: "0",
					cy: "-1.4",
					r: "1.8"
				})
			]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
			className: SWIVEL,
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-action stroke-action",
				fillOpacity: "0.3",
				strokeOpacity: "0.3",
				strokeWidth: "1.2",
				d: "M-26 -74 C-20 -78 -10 -77 -7 -73 C-6 -63 -7 -53 -9 -46 C-14 -43 -22 -44 -26 -46 C-28 -55 -28 -66 -26 -74 Z"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				strokeWidth: "2",
				d: "M-26.5 -73 C-20 -77.5 -10 -77 -6.5 -72.5 C-5.5 -63 -6.5 -53 -8.5 -46 C-14 -43 -21 -43.5 -26 -45.5 C-28 -55 -28 -65 -26.5 -73 Z M-17 -44 V-37"
			})]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
			className: "stroke-ink-muted",
			strokeWidth: "1.5",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M-30 -58 C-36 -52 -35 -44 -30 -40 M-31.5 -37 L-29.5 -40.5 L-26 -38.5" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", { d: "M30 -64 C36 -58 35 -50 30 -46 M31.5 -43 L29.5 -46.5 L26 -44.5" })]
		})
	] });
}
/** The hung sign: the room's only loud thing. */
function Sign() {
	const { x, y, w, h } = SIGN;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-sunshine stroke-sunshine",
			fillOpacity: "0.28",
			strokeOpacity: "0.2",
			strokeWidth: "1.2",
			d: washBox(x - 16, y - 10, w + 32, h + 28, 41)
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-surface stroke-surface",
			fillOpacity: "0.92",
			strokeOpacity: "0.2",
			strokeWidth: "1.2",
			d: washBox(x + 1, y + 1, w - 2, h - 2, 42)
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			strokeWidth: "2",
			d: sketchBox(x, y, w, h, 43)
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "stroke-ink-muted",
			strokeWidth: "1.4",
			d: `${sketchLine(x + 24, 0, x + 24, y + 2, 44)} ${sketchLine(x + w - 24, 0, x + w - 24, y + 2, 45)}`
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			className: "fill-ink stroke-none",
			cx: x + 24,
			cy: y + 3.5,
			r: "1.8"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
			className: "fill-ink stroke-none",
			cx: x + w - 24,
			cy: y + 3.5,
			r: "1.8"
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "stroke-action",
			strokeWidth: "2.4",
			d: "M146 93 C170 88 205 96 232 91 C252 88 270 92 294 90"
		})
	] });
}
/** The sticky note, taped to the wall. */
function Note() {
	const { x, y, w, h, turn: angle } = NOTE;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: `rotate(${angle} ${x + w / 2} ${y + h / 2})`,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-sunshine stroke-sunshine",
				fillOpacity: "0.65",
				strokeOpacity: "0.35",
				strokeWidth: "1.2",
				d: washBox(x, y, w, h, 51)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				strokeWidth: "1.6",
				d: sketchBox(x, y, w, h, 52)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-border-strong stroke-border-strong",
				fillOpacity: "0.55",
				strokeOpacity: "0.3",
				strokeWidth: "1.2",
				d: washBox(x + w / 2 - 13, y - 6, 26, 11, 53)
			})
		]
	});
}
function NoteText() {
	const { x, y, w, h, turn: angle } = NOTE;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
		transform: `rotate(${angle} ${x + w / 2} ${y + h / 2})`,
		children: AFK_COPY.note.map((word, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
			x: x + w / 2,
			y: y + 31 + i * 22,
			fontSize: "22",
			fontWeight: "500",
			textAnchor: "middle",
			className: "fill-ink",
			children: word
		}, word))
	});
}
/** The doorway with its door swung part way open: a dark gap, and the light from outside across the floor. */
function AjarDoor() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
		transform: `scale(${DOOR_SCALE})`,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-ink stroke-none",
				fillOpacity: "0.28",
				d: "M-3 -66 L19 -66 L19 0 L-3 0 Z"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-sunshine stroke-sunshine",
				fillOpacity: "0.4",
				strokeOpacity: "0.2",
				strokeWidth: "1.2",
				d: "M-3 0 L19 0 L28 11 L-12 11 Z"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				transform: "translate(-19 0) scale(0.45 1) translate(19 0)",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Door, {})
			})
		]
	});
}
function Frame({ seed }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			className: "fill-border-strong stroke-border-strong",
			fillOpacity: "0.35",
			strokeOpacity: "0.2",
			strokeWidth: "1.2",
			d: washBox(2, 205, 476, 47, seed)
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			strokeWidth: "1.5",
			d: sketchLine(3, 0, 3, HEIGHT, seed + 10)
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			strokeWidth: "1.5",
			d: sketchLine(477, 0, 477, HEIGHT, seed + 11)
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			strokeWidth: "1.6",
			d: sketchLine(0, FLOOR, WIDTH, FLOOR, seed + 12)
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
			strokeWidth: "1.4",
			d: sketchLine(0, 252, WIDTH, 252, seed + 13)
		})
	] });
}
/** The quiet room drawing shared by the browser and the native plugin. */
function AfkRoom() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
		className: "block h-auto w-full overflow-visible",
		"aria-hidden": "true",
		focusable: "false",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
				className: cx("fill-none stroke-ink", BOIL[0]),
				strokeLinecap: "round",
				strokeLinejoin: "round",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Frame, { seed: 61 }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sign, {}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Note, {}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
						transform: `translate(${DOOR_X} ${FLOOR})`,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AjarDoor, {})
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
				className: cx("fill-none stroke-ink", BOIL[1]),
				strokeLinecap: "round",
				strokeLinejoin: "round",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
						transform: `translate(32 ${FLOOR})`,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Plant, {})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
						transform: `translate(${DESK_X} ${FLOOR})`,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeskBig, {})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
						transform: `translate(246 171)`,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Mug, {})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
						transform: `translate(${CHAIR_X} ${FLOOR})`,
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Chair, {})
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				className: cx("fill-none stroke-ink", BOIL[2]),
				strokeLinecap: "round",
				strokeLinejoin: "round",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Prints, {})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
				x: SIGN.x + SIGN.w / 2,
				y: SIGN.y + 66,
				fontSize: "68",
				fontWeight: "700",
				textAnchor: "middle",
				className: "fill-ink",
				children: AFK_COPY.sign
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NoteText, {})] })
		]
	});
}
/** Nobody is in. Decorative; the footnote beside it says it in words. */
function AfkScene() {
	const filters = useSceneFilters();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		"aria-hidden": "true",
		"data-testid": "hq-afk",
		className: cx(PAGE_CLASS, "w-full max-w-[720px]"),
		style: {
			...filters.style,
			fontFamily: HAND_FONT
		},
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SceneFilters, { defs: filters.defs }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "absolute inset-y-0 left-3 w-px bg-series-delivery/30 min-[720px]:left-10" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Heading, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "relative",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Roof, {}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Vent, {}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AfkRoom, {}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Ground, {})
				]
			})
		]
	});
}
// src/client/features/hq/states.tsx
/** A line of context above the roster: "warn" for something that limits what is shown. Words first, icon second. */
function HqNotice({ tone = "warn", children, action }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: cx("flex flex-wrap items-center gap-x-3 gap-y-2 rounded-sm px-3 py-2 text-caption text-ink", tone === "warn" ? "bg-warning-surface" : "bg-sunken"),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "flex min-w-0 flex-1 items-start gap-2",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
				name: tone === "warn" ? "alert" : "info",
				className: cx("mt-px", tone === "warn" ? "text-warning" : "text-ink-muted")
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "min-w-0",
				children
			})]
		}), action]
	});
}
/** The first answer is on its way: quiet bars where the sessions will be, and the state named once for assistive technology. */
function HqLoading() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-busy": "true",
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			"aria-hidden": "true",
			className: "flex flex-col gap-2.5",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-3 w-4/5 rounded-sm bg-sunken motion-safe:animate-pulse" }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-3 w-3/5 rounded-sm bg-sunken motion-safe:animate-pulse" }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-3 w-2/3 rounded-sm bg-sunken motion-safe:animate-pulse" })
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "status",
			className: "sr-only",
			children: HQ_COPY.loading
		})]
	});
}
/**
* The request failed. With a roster already on screen it is a notice above it (the last answer stays); with none it stands where
* the roster would be. Retry asks again at once; the page also keeps polling.
*/
function HqRequestError({ stale, onRetry }) {
	const copy = HQ_COPY.requestError;
	const retry = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
		label: copy.retry,
		variant: "secondary",
		size: "sm",
		onClick: onRetry,
		className: "max-[719px]:min-h-11"
	});
	if (stale) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		role: "alert",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HqNotice, {
			action: retry,
			children: copy.stale
		})
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "alert",
		className: "flex flex-col items-start gap-2 rounded-md border border-dashed border-border-strong p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "font-semibold text-ink",
				children: copy.title
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "max-w-[60ch] text-copy text-ink-muted",
				children: copy.body
			}),
			retry
		]
	});
}
/** Nothing here can show live agents (every feed is unavailable): one plain sentence. */
function HqUnavailable() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "flex flex-col items-start gap-2 rounded-md border border-dashed border-border-strong bg-surface p-6",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CrewArt, { mood: "search" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "max-w-[60ch] text-copy text-ink-muted",
			children: HQ_COPY.unavailable
		})]
	});
}
/** Every feed is live and nobody is running: the empty room with its AFK sign, and one quiet line under it. */
function HqQuiet() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "flex min-w-0 flex-col items-start gap-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AfkScene, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "max-w-[60ch] text-caption text-ink-muted",
			children: HQ_COPY.quiet
		})]
	});
}
// src/client/features/hq/route.tsx
var allUnavailable = (feeds) => feeds.every((feed) => feed.status === "unavailable");
var NO_PROBLEM = /* @__PURE__ */ new Set([
	"live",
	"unavailable",
	"notfound"
]);
var isQuiet = (feeds, inPaseo) => feeds.some((feed) => feed.status === "live") && feeds.every((feed) => NO_PROBLEM.has(feed.status) || !inPaseo && feed.id === "paseo" && feed.status === "notrunning");
function HqRoute() {
	const { data, isError, refetch } = useHq();
	const nowMs = useNow();
	const orca = isUniversal() ? data?.orca : void 0;
	const { agents, unmatched } = mergeOrca(data?.agents ?? [], orca?.agents ?? []);
	const liveOrca = unmatched.filter((agent) => agent.state !== "done");
	const { focus, recentIdle } = groupSessions(agents);
	const feeds = data?.feeds ?? [];
	const inPaseo = isPaseoBrowser();
	const lineFeeds = inPaseo ? feeds : feeds.filter((feed) => feed.id !== "paseo");
	const nothingLive = data !== void 0 && allUnavailable(feeds);
	const setupIncomplete = feeds.some((feed) => feed.status === "setup_incomplete");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PageHeader, {
				title: HQ_COPY.title,
				subtitle: summaryLine(agents) || void 0
			}),
			!inPaseo && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HooksFirstRun, {
				state: data?.exactPrompts ?? "unavailable",
				ready: data !== void 0 && !isError && !nothingLive && !setupIncomplete
			}),
			isError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HqRequestError, {
				stale: data !== void 0,
				onRetry: () => void refetch()
			}),
			data === void 0 ? !isError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HqLoading, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				setupIncomplete && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SetupLine, {}),
				!nothingLive && lineFeeds.some((feed) => feed.status !== "live" && feed.status !== "setup_incomplete") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex flex-col gap-1.5",
					children: lineFeeds.map((feed) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FeedLine, { feed }, feed.id))
				}),
				data.truncated && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HqNotice, {
					tone: "info",
					children: HQ_COPY.truncated
				}),
				orca?.partial && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HqNotice, {
					tone: "info",
					children: ORCA_COPY.partial
				}),
				focus.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(HqScene, {
					sessions: focus,
					nowMs
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Roster, {
					sessions: focus,
					nowMs
				})] }) : liveOrca.length ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OrcaRooms, { agents: liveOrca }) : orca?.partial ? null : nothingLive ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HqUnavailable, {}) : !isError && isQuiet(feeds, inPaseo) ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(HqQuiet, {}) : !setupIncomplete && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-copy text-ink-muted",
					children: HQ_COPY.noAgents
				}),
				unmatched.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OrcaActivity, {
					agents: unmatched,
					nowMs
				}),
				recentIdle.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RecentIdle, {
					sessions: recentIdle,
					nowMs
				})
			] })
		]
	});
}
export { HqRoute };
