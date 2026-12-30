const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./route-D1wyXA3-.js","../host/runtime/app/dist/client/assets/rolldown-runtime-SbdDWaPq.js","./format-B0ID5lfq.js","../host/runtime/app/dist/client/assets/libraries-CFJx301J.js","./Buddy-K_Y5Dlae.js","./bootstrap-ChjdqAx8.js","./filters-CkASfVOL.js","./route-CTQ-P5Fx.js","./LinkBadge-Dfh2qM5x.js","./prs-SVPNvmRG.js","./Section-DqirtNU8.js","./route-BalWBXad.js","./coverageGroups-9v2DBoAN.js","./route-uwd9Y93w.js","./shownOnce-DPDisjo1.js","./route-Bl3hsLQE.js","./accounts-XU26JrYs.js","./OrcaConnection-BuYKrGuX.js"])))=>i.map(i=>d[i]);
import { r as __toESM } from "../host/runtime/app/dist/client/assets/rolldown-runtime-SbdDWaPq.js";
import { A as strictObject, B as Outlet, C as boolean, D as number, E as literal, F as Link, G as useOutletContext, H as useLocation, I as NavLink, J as require_react_dom, K as matchPath, L as createBrowserRouter, N as url$1, O as object, P as RouterProvider$1, Q as useQuery, S as array, T as int, U as useNavigate, V as createMemoryRouter, W as useNavigation, X as useMutation, Y as useInfiniteQuery, Z as useMutationState, _ as Dialog, a as BottomSheet, b as _enum, c as SegmentedControl, d as stoneTheme, et as keepPreviousData, f as Theme, g as defineTheme, h as __vitePreload, i as CheckboxList, it as require_react, j as string, k as record, l as useToast, m as Button, n as Drawer, nt as useQueryClient, o as LayerProvider, p as DialogHeader, q as require_client, r as CheckboxListItem, rt as require_jsx_runtime, s as SegmentedControlItem, tt as QueryClientProvider, u as Popover, w as discriminatedUnion, x as _null, z as Navigate } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
import { D as switchMachine, F as DateString, G as isOrcaBrowser, H as TokenCount, I as DeliveryCoverage, K as openOrcaBrowser, L as Instant, M as ActivityProvider, N as AntigravityActivity, R as Int, S as bindDestination, T as manageConnection, U as UsageCoverage, V as Scope, W as ORCA_BROWSER_REOPEN, _ as orcaFrame, a as formatStarted, b as remoteOrcaHost, d as formatDayLong, f as formatRange, g as isOrcaPanel, h as cx, i as dotJoin, m as Icon, n as count, o as formatWhen, s as int$1, t as compact, v as panelRequest, w as isUniversal, x as activeDestination, y as remoteHostDescription } from "./format-B0ID5lfq.js";
import { a as UsageCapturePreview, c as RefreshRun, d as SourcesResponse, f as AccountReport, i as ConnectResponse, l as SetupDiscoverResponse, n as ClaudePlanLimitsCheckResponse, o as UsageCaptureResponse, r as ConnectPollResponse, s as AccountStatus, t as ChatgptDeviceOffer, u as SourceStatus } from "./accounts-XU26JrYs.js";
import { A as ApiRequestError, C as deliveryScopeLabel, D as createQueryClient, E as usageScopeLabel, F as queryString, M as apiSend, N as openPaseoSession, O as invalidateServerState, P as postOrcaBrowser, S as activityProvidersInScope, T as tokenProvidersIn, _ as SOURCE_NAMES, a as COVERAGE_PHRASES, b as recordsOf, d as PERIOD_NOT_HAPPENED, f as RANGE_NOTICES, g as SOURCES_COPY, h as SESSION_COPY, j as apiGet, k as queryKeys, m as RELATIONSHIP_LABELS, n as BuddyShapes, o as EMPTY_REPOS, p as REFRESH_COPY, r as BANNER_COPY, t as Buddy, u as PERIOD_LABEL, v as STATUS_TEXT, x as PROVIDER_NAMES, y as linkHealthNotice } from "./Buddy-K_Y5Dlae.js";
import { n as useIssueCount, r as LinkHealth, t as useBootstrap } from "./bootstrap-ChjdqAx8.js";
import { a as canonicalSearch, c as defaultGranularity, d as periodOf, f as searchFor, g as ProviderKpi, h as ModelsResponse, i as applyChange, m as weekStart, n as FILTER_KEYS, o as checkCustomRange, p as weekEnd, r as addDays, s as clampRange, t as useFilters, u as filtersQuery, x as ScopeLine } from "./filters-CkASfVOL.js";
import { a as RecordsResponse, i as PullRequest, n as PrDetailResponse, t as EvidenceItem } from "./prs-SVPNvmRG.js";
import { t as LinkBadge } from "./LinkBadge-Dfh2qM5x.js";
// \0vite/modulepreload-polyfill.js
(function polyfill() {
	const relList = document.createElement("link").relList;
	if (relList && relList.supports && relList.supports("modulepreload")) return;
	for (const link of document.querySelectorAll("link[rel=\"modulepreload\"]")) processPreload(link);
	new MutationObserver((mutations) => {
		for (const mutation of mutations) {
			if (mutation.type !== "childList") continue;
			for (const node of mutation.addedNodes) if (node.tagName === "LINK" && node.rel === "modulepreload") processPreload(node);
		}
	}).observe(document, {
		childList: true,
		subtree: true
	});
	function getFetchOpts(link) {
		const fetchOpts = {};
		if (link.integrity) fetchOpts.integrity = link.integrity;
		if (link.referrerPolicy) fetchOpts.referrerPolicy = link.referrerPolicy;
		if (link.crossOrigin === "use-credentials") fetchOpts.credentials = "include";
		else if (link.crossOrigin === "anonymous") fetchOpts.credentials = "omit";
		else fetchOpts.credentials = "same-origin";
		return fetchOpts;
	}
	function processPreload(link) {
		if (link.ep) return;
		link.ep = true;
		const fetchOpts = getFetchOpts(link);
		fetch(link.href, fetchOpts);
	}
})();
// src/client/app/openPanelLink.ts
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var import_client = require_client();
function openPanelLink(event) {
	if (event.defaultPrevented || !(event.target instanceof Element)) return;
	const link = event.target.closest("a[target=\"_blank\"][href]");
	if (!link) return;
	event.preventDefault();
	if (link.protocol === "https:" && !link.username && !link.password) orcaFrame()?.shell?.openExternal(link.href).catch(() => {});
}
// src/client/components/BrandMark.tsx
var import_jsx_runtime = require_jsx_runtime();
/** Decorative beside the product name. The browser tab uses the same artwork. */
function BrandMark({ className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("img", {
		className,
		src: `./logbook.svg`,
		width: 26,
		height: 26,
		alt: ""
	});
}
var package_default = {
	name: "agent-productivity-hq",
	version: "1.10.2",
	"private": true,
	license: "MIT",
	description: "Agent Productivity HQ joins merged PRs with Codex and Claude Code usage in a local dashboard.",
	type: "module",
	packageManager: "pnpm@11.25.0",
	engines: { "node": ">=26.0.0" },
	scripts: {
		"dev": "vite",
		"build": "NODE_ENV=production vite build",
		"pack:cli": "node scripts/pack-cli.ts",
		"pack:orca": "NODE_ENV=production node scripts/pack-orca.ts",
		"pack:paseo": "node scripts/pack-paseo.ts",
		"test:cli-package": "node scripts/test-cli-package.ts",
		"test:orca-package": "node scripts/test-orca-package.ts",
		"test:paseo-package": "node scripts/test-paseo-package.ts",
		"start": "node src/server/main.ts",
		"preview:seed": "node scripts/preview-seed.ts",
		"seed": "node test/fixtures/seed.ts",
		"typecheck": "tsc -p tsconfig.client.json --noEmit && tsc -p tsconfig.node.json --noEmit && tsc -p tsconfig.e2e.json --noEmit",
		"lint": "eslint .",
		"format": "prettier --write .",
		"format:check": "prettier --check .",
		"test": "vitest run",
		"test:tokens": "vitest run test/tokens",
		"test:e7": "vitest run test/e7",
		"test:contract": "vitest run test/contract",
		"test:e2e": "playwright test",
		"bench": "vitest run --config vitest.bench.config.ts",
		"bench:browser": "node scripts/measure-browser.ts",
		"experiments:selftest": "vitest run test/experiments",
		"reconcile": "node scripts/reconcile-usage.ts",
		"tokens:generate": "node scripts/generate-tokens.ts",
		"tokens:check": "node scripts/generate-tokens.ts --check",
		"check:pins": "node scripts/check-pins.ts",
		"verify": "pnpm check:pins && pnpm typecheck && pnpm lint && pnpm format:check && pnpm tokens:check && pnpm test && pnpm build"
	},
	dependencies: {
		"@astryxdesign/core": "0.7.9",
		"@astryxdesign/theme-stone": "0.7.9",
		"@getpaseo/client": "0.15.3",
		"@hono/node-server": "2.1.6",
		"@napi-rs/keyring": "2.1.2",
		"@stylexjs/stylex": "0.19.1",
		"@tanstack/react-query": "5.107.1",
		"hono": "4.13.28",
		"react": "19.3.1",
		"react-dom": "19.3.1",
		"react-router": "8.5.1",
		"zod": "4.6.7"
	},
	devDependencies: {
		"@axe-core/playwright": "4.14.0",
		"@eslint/js": "9.39.5",
		"@playwright/test": "1.65.0",
		"@tailwindcss/vite": "4.3.4",
		"@testing-library/dom": "10.4.2",
		"@testing-library/react": "16.3.3",
		"@types/node": "26.6.6",
		"@types/react": "19.3.0",
		"@types/react-dom": "19.3.0",
		"@vitejs/plugin-react": "6.2.1",
		"eslint": "9.39.5",
		"eslint-config-prettier": "10.1.8",
		"eslint-plugin-jsx-a11y": "6.10.2",
		"eslint-plugin-react-hooks": "7.1.1",
		"globals": "17.14.0",
		"jsdom": "31.0.0",
		"prettier": "3.9.10",
		"tailwindcss": "4.3.4",
		"typescript": "6.0.3",
		"typescript-eslint": "8.73.0",
		"vite": "8.3.8",
		"vitest": "5.1.0",
		"yaml": "2.9.1"
	}
};
// plugins/paseo-agent-productivity/shared/about.ts
var aboutTitle = "About Agent Productivity HQ";
var repository = "https://github.com/kelvicthrust/agent-productivity-hq";
var aboutLinks = [
	{
		label: "GitHub repository",
		href: repository
	},
	{
		label: "Release notes",
		href: `${repository}/releases`
	},
	{
		label: "Setup and troubleshooting",
		href: `${repository}/blob/main/docs/delivery/setup.md`
	}
];
var aboutAuthor = {
	name: "kelvicthrust",
	href: "https://github.com/kelvicthrust"
};
// src/client/theme/generated/crewTheme.ts
var crewTheme = defineTheme({
	name: "crew",
	extends: stoneTheme,
	tokens: {
		"--color-background-body": "var(--color-canvas)",
		"--color-background-surface": "var(--color-surface)",
		"--color-background-card": "var(--color-surface)",
		"--color-background-popover": "var(--color-surface)",
		"--color-background-muted": "var(--color-surface-sunken)",
		"--color-background-inverted": "var(--color-text)",
		"--color-text-primary": "var(--color-text)",
		"--color-text-secondary": "var(--color-text-muted)",
		"--color-text-accent": "var(--color-action)",
		"--color-icon-primary": "var(--color-text)",
		"--color-icon-secondary": "var(--color-text-muted)",
		"--color-icon-accent": "var(--color-action)",
		"--color-accent": "var(--color-action)",
		"--color-accent-muted": "var(--color-selection-surface)",
		"--color-on-accent": "var(--color-on-action)",
		"--color-border": ["#E8E1D6", "#453B34"],
		"--color-border-emphasized": "var(--color-border-strong)",
		"--color-success": ["#1E7A46", "#80D4A1"],
		"--color-success-muted": "var(--color-success-surface)",
		"--color-on-success": "var(--color-on-action)",
		"--color-on-success-muted": "var(--color-success)",
		"--color-text-success": "var(--color-success)",
		"--color-icon-success": "var(--color-success)",
		"--color-border-success": "var(--color-success)",
		"--color-warning": ["#8A5A00", "#F0C572"],
		"--color-warning-muted": "var(--color-warning-surface)",
		"--color-on-warning": "var(--color-on-action)",
		"--color-on-warning-muted": "var(--color-warning)",
		"--color-text-warning": "var(--color-warning)",
		"--color-icon-warning": "var(--color-warning)",
		"--color-border-warning": "var(--color-warning)",
		"--color-error": "var(--color-danger)",
		"--color-error-muted": "var(--color-danger-surface)",
		"--color-on-error": "var(--color-on-action)",
		"--color-on-error-muted": "var(--color-danger)",
		"--color-text-error": "var(--color-danger)",
		"--color-icon-error": "var(--color-danger)",
		"--color-border-error": "var(--color-danger)",
		"--radius-element": "var(--radius-sm)",
		"--radius-container": "var(--radius-md)",
		"--radius-page": "var(--radius-lg)",
		"--shadow-low": "var(--shadow-card)",
		"--shadow-med": "var(--shadow-card)",
		"--shadow-high": "var(--shadow-overlay)",
		"--font-family-body": "var(--font-sans)",
		"--font-family-heading": "var(--font-display)",
		"--font-family-code": "var(--font-mono)"
	}
});
// src/client/theme/appearance.tsx
var Appearance = (0, import_react.createContext)({
	dark: false,
	setDark: () => {}
});
function DashboardAppearance({ children }) {
	const [dark, setDark] = (0, import_react.useState)(() => document.documentElement.dataset.theme === "dark");
	function changeMode(next) {
		setDark(next);
		try {
			window.localStorage.setItem("agent-hq:theme", next ? "dark" : "light");
		} catch {}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Appearance.Provider, {
		value: {
			dark,
			setDark: changeMode
		},
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Theme, {
			theme: crewTheme,
			mode: dark ? "dark" : "light",
			children
		})
	});
}
function useDashboardAppearance() {
	return (0, import_react.useContext)(Appearance);
}
// src/client/app/appBarButton.ts
/**
* The look of an app-bar control (design-system: a secondary small button, 8px corners, the sunken bottom edge). On a
* phone it is a 44px touch target; the shell's text collapses to the icon beside it.
*/
var APPBAR_BUTTON = "inline-flex h-[var(--control-h-sm)] items-center gap-1.5 whitespace-nowrap rounded-sm border border-control-border bg-surface px-2.5 text-label font-semibold no-underline shadow-[inset_0_-2px_0_var(--color-surface-sunken)] max-[719px]:h-11 max-[719px]:min-w-11 max-[719px]:justify-center max-[719px]:px-3";
// src/client/app/AboutButton.tsx
function AboutButton() {
	const host = remoteOrcaHost();
	const [open, setOpen] = (0, import_react.useState)(false);
	const { dark, setDark } = useDashboardAppearance();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		"aria-label": aboutTitle,
		"aria-haspopup": "dialog",
		title: aboutTitle,
		className: `${APPBAR_BUTTON} cursor-pointer text-ink hover:bg-canvas`,
		onClick: (event) => {
			event.currentTarget.focus();
			setOpen(true);
		},
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "info" })
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Dialog, {
		isOpen: open,
		onOpenChange: setOpen,
		"aria-label": aboutTitle,
		width: 420,
		children: open && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex min-h-0 flex-1 flex-col gap-3",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(DialogHeader, {
				title: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "font-display text-title-section text-ink",
					children: "About Agent Productivity HQ"
				}),
				startContent: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BrandMark, {}),
				onOpenChange: setOpen,
				className: "max-[719px]:[&_button]:min-h-11 max-[719px]:[&_button]:min-w-11"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-h-0 overflow-y-auto text-copy",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "pb-3 text-ink-muted [overflow-wrap:anywhere]",
						children: host ? remoteHostDescription(host) : "A local dashboard for agent usage and merged GitHub pull requests."
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
						className: "flex justify-between gap-2 border-t border-border py-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
							className: "text-ink-muted",
							children: "App version"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
							className: "font-semibold tabular-nums",
							children: package_default.version
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
						type: "button",
						role: "switch",
						"aria-checked": dark,
						onClick: () => setDark(!dark),
						className: "flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 border-t border-border py-2 text-ink",
						children: ["Dark mode", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							"aria-hidden": "true",
							className: `flex h-5 w-9 shrink-0 items-center rounded-full border p-0.5 ${dark ? "justify-end border-action bg-action" : "border-control-border bg-sunken"}`,
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { className: `size-3.5 rounded-full ${dark ? "bg-on-action" : "bg-ink-muted"}` })
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { children: aboutLinks.map(({ href, label }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
						className: "border-t border-border",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
							href,
							target: "_blank",
							rel: "noreferrer",
							className: "flex min-h-11 items-center justify-between gap-2 py-2",
							children: [label, /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
								name: "external",
								className: "shrink-0"
							})]
						})
					}, href)) }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "border-t border-border pt-2 text-caption text-ink-muted",
						children: [
							"Made with ❤️ by",
							" ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
								href: aboutAuthor.href,
								target: "_blank",
								rel: "noreferrer",
								className: "inline-flex min-h-11 items-center min-[720px]:min-h-7",
								children: aboutAuthor.name
							})
						]
					})
				]
			})]
		})
	})] });
}
// src/client/app/routes.ts
var ALL_GROUPS = [
	"period",
	"gran",
	"repos",
	"provider",
	"author"
];
var NAV = [
	{
		id: "overview",
		path: "/",
		label: "Overview",
		icon: "overview",
		end: true,
		filterGroups: ALL_GROUPS
	},
	{
		id: "trends",
		path: "/trends",
		label: "Trends",
		icon: "trends",
		filterGroups: ALL_GROUPS
	},
	{
		id: "delivery",
		path: "/delivery",
		label: "Delivery",
		icon: "merge",
		filterGroups: [
			"period",
			"repos",
			"author"
		]
	},
	{
		id: "usage",
		path: "/usage",
		label: "Usage",
		icon: "layers",
		filterGroups: [
			"period",
			"repos",
			"provider"
		]
	},
	{
		id: "hq",
		path: "/hq",
		label: "HQ",
		icon: "hq",
		phone: "appbar"
	},
	{
		id: "sources",
		path: "/sources",
		label: "Sources & repos",
		shortLabel: "Sources",
		icon: "plug"
	}
];
/** The destinations on the phone tab bar: all but those drawn in the app bar. */
var PHONE_TABS = NAV.filter((item) => item.phone !== "appbar");
/** The destinations the app bar links to on a phone. */
var APPBAR_LINKS = NAV.filter((item) => item.phone === "appbar");
var SETUP_PATH = "/setup";
var PRODUCT_NAME = "Agent Productivity HQ";
/** The page name for a path, used for the document title. */
function pageNameFor(pathname) {
	if (pathname === "/setup") return "Setup";
	if (pathname === "/work-review") return "Delivery";
	return NAV.find((item) => item.end ? pathname === item.path : pathname.startsWith(item.path))?.label ?? "Page not found";
}
/** The filter groups for the current screen and section. */
function filterGroupsFor(pathname, search = "") {
	const item = NAV.find((item) => item.end ? pathname === item.path : pathname.startsWith(item.path));
	if (item?.id === "delivery" && new URLSearchParams(search).get("section") === "work-review") return [
		"period",
		"repos",
		"provider",
		"author"
	];
	return item?.filterGroups ?? [];
}
// src/client/app/AppBarLinks.tsx
/**
* The destinations that are not phone tabs (HQ), as icon links on the left of the app bar's actions. Below 720px only: from
* 720px the side nav lists them. The name is read, not drawn, and the link is a 44px target like the other app-bar controls.
*/
function AppBarLinks() {
	return APPBAR_LINKS.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(NavLink, {
		to: item.path,
		end: item.end,
		className: ({ isActive }) => cx(APPBAR_BUTTON, "min-[720px]:hidden", isActive ? "text-action" : "text-ink"),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: item.icon }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "sr-only",
			children: item.label
		})]
	}, item.id));
}
// src/client/app/MachineSwitcher.tsx
var TRIGGER = ["relative h-[var(--control-h-sm)] min-h-0 min-w-0 max-w-[14rem] rounded-sm px-2 [&>*]:min-w-0", "max-[719px]:before:absolute max-[719px]:before:inset-x-0 max-[719px]:before:top-1/2 max-[719px]:before:h-11 max-[719px]:before:-translate-y-1/2 max-[719px]:before:content-['']"].join(" ");
/** One row of the menu. A long name wraps here; only the closed button cuts it short. */
function Row({ current = false, onClick, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		"aria-current": current || void 0,
		onClick,
		className: cx("flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-sm px-2 py-1.5 text-left text-label font-semibold min-[720px]:min-h-9", current ? "bg-selection-surface text-action" : "text-ink hover:bg-sunken"),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "min-w-0 [overflow-wrap:anywhere]",
			children
		}), current && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "check" })]
	});
}
/** The app bar's Mac picker. Choosing anything but the current Mac ends this session first. */
function MachineSwitcher({ id, machines }) {
	const [open, setOpen] = (0, import_react.useState)(false);
	const name = machines.find((machine) => machine.id === id)?.label ?? "All machines";
	const choose = (next) => {
		setOpen(false);
		if (next !== id) switchMachine(next);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "grid min-w-0 grid-cols-[minmax(0,max-content)]",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Popover, {
			isOpen: open,
			onOpenChange: setOpen,
			label: "Switch machine",
			width: 280,
			padding: 0,
			placement: "below",
			alignment: "start",
			content: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
				className: "max-h-[min(20rem,50dvh)] overflow-y-auto overscroll-contain p-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Row, {
					onClick: () => choose(),
					children: "All machines"
				}) }), machines.map((machine) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Row, {
					current: machine.id === id,
					onClick: () => choose(machine.id),
					children: [machine.label, machine.local && machine.label !== "This Mac" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [" ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: cx("text-caption", machine.id !== id && "text-ink-muted"),
						children: "This Mac"
					})] })]
				}) }, machine.id))]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "border-t border-border p-1",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Row, {
					onClick: () => {
						setOpen(false);
						manageConnection();
					},
					children: "Manage access"
				})
			})] }),
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: `Switch machine: ${name}`,
				size: "sm",
				variant: "secondary",
				className: TRIGGER,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "flex min-w-0 items-center gap-1.5 text-label font-semibold text-ink",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "min-w-0 truncate",
						title: name,
						children: name
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
						name: "chevronDown",
						className: "text-ink-muted"
					})]
				})
			})
		})
	});
}
// src/client/app/OpenInBrowser.tsx
var LABEL = "Open in browser";
var FAILED = "Couldn’t open HQ in your browser. Choose Open in browser to try again.";
var TICKET_URL = /^http:\/\/127\.0\.0\.1:([1-9]\d{0,4})\/#hq=[A-Za-z0-9_-]{43}$/;
function isTicketUrl(url) {
	if (typeof url !== "string") return false;
	const port = TICKET_URL.exec(url)?.[1];
	return port !== void 0 && Number(port) <= 65535;
}
/**
* Opens the current page of the selected Mac's dashboard in the system browser. Each click asks the panel for a new
* address, which is never drawn, logged or kept. A reply that arrives after this session has ended is dropped.
*/
function OpenInBrowser({ className }) {
	const { pathname, search } = useLocation();
	const toast = useToast();
	const pending = (0, import_react.useRef)(null);
	const [busy, setBusy] = (0, import_react.useState)(false);
	(0, import_react.useEffect)(() => () => pending.current?.abort(), []);
	async function open() {
		const target = activeDestination();
		if (!target || pending.current) return;
		const attempt = new AbortController();
		pending.current = attempt;
		setBusy(true);
		const signal = AbortSignal.any([attempt.signal, target.signal]);
		const stale = () => signal.aborted || activeDestination() !== target;
		try {
			const bridge = orcaFrame();
			if (!bridge?.shell) throw Error();
			const { url } = await bridge.plugin.request("hq.browser", {
				session: target.destination.session,
				path: pathname + search
			}, {
				timeoutMs: 5e3,
				signal
			});
			if (stale()) return;
			if (!isTicketUrl(url)) throw Error();
			const { opened } = await bridge.shell.openExternal(url);
			if (!opened) throw Error();
		} catch {
			if (!stale()) toast({ body: FAILED });
		} finally {
			pending.current = null;
			setBusy(false);
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		title: LABEL,
		"aria-busy": busy || void 0,
		"aria-disabled": busy || void 0,
		onClick: () => void open(),
		className: cx(APPBAR_BUTTON, "cursor-pointer text-ink hover:bg-canvas aria-disabled:cursor-default aria-disabled:opacity-70", className),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: busy ? "spinner" : "external" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "sr-only min-[720px]:not-sr-only",
			children: LABEL
		})]
	});
}
// src/client/lib/accounts.ts
var CHATGPT_CONNECT_PATH = "/api/accounts/chatgpt/connect";
var CHATGPT_DISCONNECT_PATH = "/api/accounts/chatgpt/disconnect";
var CLAUDE_PLAN_LIMITS_CHECK_PATH = "/api/accounts/claude/plan-limits/check";
var CAPTURE_PREVIEW_PATH = "/api/accounts/claude/usage-capture/preview";
var CAPTURE_PATH = "/api/accounts/claude/usage-capture";
/** `/api/accounts/chatgpt/connect/{loginId}`. The id is the server's own, so it is encoded. */
var chatgptPollPath = (loginId) => `${CHATGPT_CONNECT_PATH}/${encodeURIComponent(loginId)}`;
var RemoteChatgptResponse = discriminatedUnion("mode", [strictObject({
	mode: literal("existing"),
	loginId: _null().optional()
}), strictObject({
	...ChatgptDeviceOffer.shape,
	mode: literal("device"),
	loginId: string().regex(/^[A-Za-z0-9_-]+$/),
	expiresAt: Instant
})]);
var connectChatgpt = () => apiSend("POST", CHATGPT_CONNECT_PATH, remoteOrcaHost() ? RemoteChatgptResponse : ConnectResponse, {});
var disconnectChatgpt = () => apiSend("POST", CHATGPT_DISCONNECT_PATH, AccountStatus, {});
var pollChatgpt = (loginId, signal) => apiGet(chatgptPollPath(loginId), ConnectPollResponse, signal ? { signal } : {});
var readCapturePreview = (signal) => apiGet(`${CAPTURE_PREVIEW_PATH}?action=remove`, UsageCapturePreview, signal ? { signal } : {});
var sendCapture = (request) => apiSend("PUT", CAPTURE_PATH, UsageCaptureResponse, request);
/** Reads the sources (and every number) again. The caller waits for it only when what follows needs the new state. */
var refresh$2 = (client) => invalidateServerState(client).catch(() => void 0);
function useClaudePlanLimitsCheck(mode) {
	const client = useQueryClient();
	return useMutation({
		mutationFn: () => apiSend("POST", CLAUDE_PLAN_LIMITS_CHECK_PATH, ClaudePlanLimitsCheckResponse, mode && { mode }),
		onSuccess: async ({ account }) => {
			if (mode === "refresh" && account.planLimits?.report?.provenance !== "claude_code_oauth") return;
			await client.cancelQueries({ queryKey: queryKeys.sources });
			client.setQueryData(queryKeys.sources, (previous) => previous && {
				...previous,
				...previous.accounts && { accounts: previous.accounts.map((current) => current.id === account.id ? account : current) }
			});
			refresh$2(client);
		}
	});
}
/**
* Starts ChatGPT's sign-in. Not awaited before the answer is shown: the page needs the address and login id at once, and the
* card follows when the sources are read. A refusal (no `codex` on this computer, the app-server not answering) changes nothing
* on the card, but a sign-in that was cancelled to start this one might have, so it is read again either way.
*/
function useChatgptConnect() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: connectChatgpt,
		...remoteOrcaHost() && { gcTime: 0 },
		onSuccess: () => void refresh$2(client),
		onError: () => void refresh$2(client)
	});
}
/** Stops the dashboard reading ChatGPT. It does not sign Codex out; what was imported stays. */
function useChatgptDisconnect() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: disconnectChatgpt,
		onSuccess: () => refresh$2(client)
	});
}
var POLL_MS$2 = 2e3;
/**
* The state of the sign-in this page started: asked every two seconds until it is no longer pending (connected, failed, expired
* or cancelled), or until the server no longer knows the login id (an error, shown as its sentence). Nothing is asked without a
* login id.
*/
function useChatgptPoll(loginId) {
	return useQuery({
		queryKey: ["chatgpt-signin", loginId],
		queryFn: ({ signal }) => pollChatgpt(loginId ?? "", signal),
		enabled: loginId !== null,
		staleTime: 0,
		retry: false,
		refetchInterval: (query) => query.state.data !== void 0 && (query.state.data.state ?? "pending") === "pending" ? POLL_MS$2 : false
	});
}
var CAPTURE_PREVIEW_KEY = ["claude-capture-preview"];
function useCapturePreview() {
	return useQuery({
		queryKey: CAPTURE_PREVIEW_KEY,
		queryFn: ({ signal }) => readCapturePreview(signal),
		staleTime: 0,
		gcTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
		retry: false
	});
}
function useCaptureChange() {
	const client = useQueryClient();
	const refreshPreview = () => client.invalidateQueries({ queryKey: CAPTURE_PREVIEW_KEY });
	return useMutation({
		mutationFn: sendCapture,
		onSuccess: async () => {
			await Promise.all([refresh$2(client), refreshPreview()]);
		},
		onError: (error) => {
			if (captureErrorKind(error) === "conflict") refreshPreview();
		}
	});
}
/** The recovery hint to show after a refused legacy removal request. */
function captureErrorKind(error) {
	if (!(error instanceof ApiRequestError)) return "other";
	switch (error.code) {
		case "claude_settings_conflict": return "conflict";
		case "claude_settings_unreadable": return "unreadable";
		default: return "other";
	}
}
// src/client/lib/sourceStatus.ts
/** A skipped or discovery-only source still has an availability state, without a new failed refresh. */
function sourceRefreshFailed(source) {
	return source.lastAttemptResult === "failed" && Boolean(source.lastAttemptAt) && source.status !== "notfound" && source.status !== "notrunning" && source.status !== "needspassword";
}
function sourceTag(status, unreadable, failedAttempt = true) {
	switch (status) {
		case "ok": return {
			kind: "ok",
			text: STATUS_TEXT.found
		};
		case "partial": return {
			kind: "partial",
			text: unreadable ? STATUS_TEXT.partialUnreadable(unreadable) : STATUS_TEXT.partial
		};
		case "failed": return {
			kind: "failed",
			text: failedAttempt ? STATUS_TEXT.refreshFailed : STATUS_TEXT.unavailable
		};
		case "denied": return {
			kind: "denied",
			text: STATUS_TEXT.accessDenied
		};
		case "needspassword": return {
			kind: "denied",
			text: STATUS_TEXT.needsPassword
		};
		case "notrunning": return {
			kind: "notfound",
			text: STATUS_TEXT.notRunning
		};
		case "notfound": return {
			kind: "notfound",
			text: STATUS_TEXT.notFound
		};
		case "checking":
		case void 0: return {
			kind: "checking",
			text: STATUS_TEXT.looking
		};
	}
}
// src/client/components/RefreshBanner.tsx
var POLL_MS$1 = 1e3;
var REFRESH_KEY = ["refresh"];
var sleep = (ms) => new Promise((done) => setTimeout(done, ms));
/** While a run is going (a button, the 15-minute timer, the first run at launch) the rows are read again every two seconds. */
var RUNNING_REFETCH_MS = 2e3;
function useSources(enabled = true) {
	return useQuery({
		queryKey: queryKeys.sources,
		queryFn: ({ signal }) => apiGet("/api/sources", SourcesResponse, { signal }),
		enabled,
		refetchInterval: (query) => query.state.data?.running != null ? RUNNING_REFETCH_MS : false
	});
}
/**
* The run the SERVER says is going, whoever started it: the first run at launch and the 15-minute timer start one with no
* button pressed, so a page that only follows runs its own buttons started would show nothing while a first import goes
* (G5_9). `GET /api/sources` names the running run; this polls it every second while it runs, and when it ends every number and
* row is read again. The per-source `message` of a running source is its progress ("Importing 42 of 380 files").
*/
function useServerRun() {
	const client = useQueryClient();
	const runId = useSources().data?.running ?? null;
	const run = useQuery({
		queryKey: ["refresh-run", runId],
		queryFn: ({ signal }) => apiGet(`/api/refresh/${runId}`, RefreshRun, { signal }),
		enabled: runId !== null,
		staleTime: 0,
		refetchInterval: (query) => query.state.data?.state === "running" ? POLL_MS$1 : false
	});
	const state = run.data?.state;
	const pending = (0, import_react.useRef)(false);
	(0, import_react.useEffect)(() => {
		if (runId !== null) pending.current = true;
		if (pending.current && (runId === null || state !== void 0 && state !== "running")) {
			pending.current = false;
			invalidateServerState(client).catch(() => void 0);
		}
	}, [
		runId,
		state,
		client
	]);
	return runId !== null && state === "running" ? run.data ?? null : null;
}
/** Starts a run, or, when one is already going (the 15-minute timer, another tab), attaches to that one (409 refresh_running). */
async function startOrAttach(request) {
	try {
		return (await apiSend("POST", "/api/refresh", RefreshRun, request)).id;
	} catch (error) {
		const running = error instanceof ApiRequestError && error.code === "refresh_running" ? error.details?.["runId"] : void 0;
		if (typeof running === "number") return running;
		throw error;
	}
}
/** Polls the run until it ends. The first read is immediate; after that, one a second. */
async function followRun(runId) {
	for (;;) {
		const run = await apiGet(`/api/refresh/${runId}`, RefreshRun);
		if (run.state !== "running") return run;
		await sleep(POLL_MS$1);
	}
}
var COPY$10 = {
	allWithFailures: (sources) => `Couldn’t refresh ${sources}. Retry in Sources.`,
	interrupted: "The refresh was cut short. Nothing was duplicated; try again.",
	linksFailed: "Couldn’t rebuild pull request links.",
	requestFailed: (reason) => `Couldn’t refresh. ${reason}`
};
var names = (ids) => ids.map((id) => SOURCE_NAMES[id] ?? id).join(" and ");
var failedBefore = (before, id) => before?.sources?.some((source) => source.id === id && sourceRefreshFailed(source)) ?? false;
/**
* The toast for a finished run, from the run's own result and what the source was before it: "failed again" only for a
* source that was already failing, "recovered" only for one that was.
*/
function outcomeText(run, request, before) {
	if (run.state === "interrupted") return COPY$10.interrupted;
	const sourceOutcome = sourceOutcomeText(run, request, before);
	return run.linkRebuild === "failed" ? `${sourceOutcome} ${COPY$10.linksFailed}` : sourceOutcome;
}
function sourceOutcomeText(run, request, before) {
	const entries = Object.entries(run.sources);
	const only = request.sources?.length === 1 ? request.sources[0] : void 0;
	if (only) {
		const name = SOURCE_NAMES[only];
		const entry = run.sources[only];
		const alreadyFailed = failedBefore(before, only);
		switch (entry?.state) {
			case "failed": return REFRESH_COPY.toast.failed(name, alreadyFailed);
			case "partial": return entry.message && !entry.unreadable ? `${name}: ${entry.message}` : REFRESH_COPY.toast.partial(name, entry.unreadable ?? 0);
			case "skipped": return entry.message ? `${name}: ${entry.message}` : REFRESH_COPY.toast.notFound(name);
			case "succeeded": {
				const imported = entry.imported ?? 0;
				return alreadyFailed || imported > 0 ? REFRESH_COPY.toast.recovered(name, imported, recordsOf(only).noun) : REFRESH_COPY.toast.noNewRecords(name);
			}
			default: return REFRESH_COPY.toast.all;
		}
	}
	const failed = entries.filter(([, entry]) => entry.state === "failed").map(([id]) => id);
	if (failed.length > 0) return COPY$10.allWithFailures(names(failed));
	const recovered = entries.find(([id, entry]) => failedBefore(before, id) && (entry.state === "succeeded" || entry.state === "partial"));
	if (recovered) return REFRESH_COPY.toast.allRecovered(SOURCE_NAMES[recovered[0]] ?? recovered[0], recovered[1].imported ?? 0, recordsOf(recovered[0]).noun);
	return REFRESH_COPY.toast.all;
}
/**
* Refresh one source, several, or everything, and follow the run to its end. Every banner and row that calls this shares
* one run: while it goes, `isRefreshing` is true for the sources in it, wherever the button was pressed. The outcome
* toast is said once, by the instance that started the run.
*/
function useRefresh() {
	const client = useQueryClient();
	const toast = useToast();
	const bootstrap = useBootstrap().data;
	const claude = useSources(false).data?.accounts?.find((account) => account.id === "claude");
	const canCheckClaude = bootstrap && !bootstrap.paseoManaged && !isOrcaPanel() && claude?.reason !== "check_unavailable";
	const refreshClaudePlan = useClaudePlanLimitsCheck("refresh");
	const mutation = useMutation({
		mutationKey: REFRESH_KEY,
		mutationFn: async (request) => followRun(await startOrAttach(request)),
		onMutate: () => client.getQueryData(queryKeys.sources),
		onSuccess: async (run, request, before) => {
			await invalidateServerState(client).catch(() => void 0);
			toast({ body: outcomeText(run, request, before) });
		},
		onError: (error) => {
			const reason = error instanceof ApiRequestError ? error.message : "Try again.";
			toast({
				body: COPY$10.requestFailed(reason),
				type: "error",
				isAutoHide: true
			});
		}
	});
	const running = useMutationState({
		filters: {
			mutationKey: REFRESH_KEY,
			status: "pending"
		},
		select: (mutation) => mutation.state.variables ?? {}
	});
	return {
		description: canCheckClaude ? REFRESH_COPY.allDescription : "Refresh local sources and GitHub.",
		/** Starts a run for these sources (all when none are named); ignored while a run this tab follows is going. */
		refresh(sources) {
			if (running.length > 0) return;
			mutation.mutate(sources ? { sources } : {});
			if (!sources && canCheckClaude) refreshClaudePlan.mutateAsync().catch(() => {
				toast({
					body: "Couldn’t reach the Claude plan check. Retry in Sources.",
					type: "error"
				});
			});
		},
		/** Whether a run this tab follows covers this source. */
		isRefreshing(id) {
			return running.some((request) => !request.sources || request.sources.includes(id));
		},
		/** Whether any run this tab follows is going. Every refresh button says so, because a press would be ignored. */
		isBusy: running.length > 0
	};
}
/** React Router's Link under the `href` name Astryx's Button passes to a custom link component. */
function RouterLink$3({ href, ...rest }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
		to: href,
		...rest
	});
}
function StaleSource({ source, today, timeZone }) {
	const { refresh, isRefreshing, isBusy } = useRefresh();
	const busy = isRefreshing(source.id);
	const retained = source.hasRetainedData === true;
	const when = (instant) => instant ? formatWhen(instant, {
		timeZone,
		today
	}) : null;
	const box = (0, import_react.useRef)(null);
	(0, import_react.useLayoutEffect)(() => {
		const node = box.current;
		return () => {
			if (node?.contains(document.activeElement)) queueMicrotask(() => document.getElementById("main")?.querySelector("h1")?.focus());
		};
	}, []);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		ref: box,
		className: "flex flex-wrap items-center gap-3 rounded-md border border-warning bg-warning-surface px-4 py-3 max-[719px]:grid max-[719px]:grid-cols-[16px_minmax(0,1fr)] max-[719px]:items-start",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
				name: "clock",
				className: "text-warning max-[719px]:mt-0.5"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-w-0 flex-[1_1_320px]",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
					className: "font-semibold text-ink",
					children: BANNER_COPY.heading
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-caption text-ink",
					children: BANNER_COPY.body(source.name, source.consecutiveFailures ?? 1, when(source.lastAttemptAt) ?? "earlier", when(source.lastSuccessAt), retained, recordsOf(source.id).uncollected(source.name))
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-end gap-2 max-[719px]:col-span-full",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: BANNER_COPY.viewSource,
					href: "/sources",
					as: RouterLink$3,
					size: "sm",
					variant: "secondary",
					className: "max-[719px]:min-h-11"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: busy ? BANNER_COPY.retrying : BANNER_COPY.retry,
					icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: busy ? "spinner" : "refresh" }),
					size: "sm",
					variant: "primary",
					"aria-busy": busy || void 0,
					"aria-disabled": isBusy || void 0,
					className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
					onClick: () => refresh([source.id])
				})]
			})
		]
	});
}
/**
* One banner for each source whose latest refresh failed, above the page on every screen but Setup. The container is a
* polite live region that is always present, so a banner appearing, saying "failed again" or clearing is announced.
*/
function RefreshBanner() {
	const { data } = useSources();
	const bootstrap = useBootstrap().data;
	const failures = bootstrap ? (data?.sources ?? []).filter(sourceRefreshFailed) : [];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		role: "status",
		className: failures.length > 0 ? "mb-4 flex flex-col gap-2" : "sr-only",
		children: bootstrap && failures.map((source) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StaleSource, {
			source,
			today: bootstrap.today,
			timeZone: bootstrap.timezone
		}, source.id))
	});
}
// src/client/app/RefreshButton.tsx
/**
* The app bar's Refresh: starts a run for every source. While a run this tab follows is going it reads "Refreshing…" and
* keeps focus (aria-disabled, not disabled), as every refresh button does. On a phone only the icon stays visible; the
* words remain for assistive technology.
*/
function RefreshButton() {
	const { refresh, isBusy, description } = useRefresh();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("button", {
		type: "button",
		title: description,
		"aria-busy": isBusy || void 0,
		"aria-disabled": isBusy || void 0,
		onClick: () => refresh(),
		className: `${APPBAR_BUTTON} cursor-pointer text-ink hover:bg-canvas aria-disabled:cursor-default aria-disabled:opacity-70`,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: isBusy ? "spinner" : "refresh" }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "sr-only min-[720px]:not-sr-only",
			children: isBusy ? REFRESH_COPY.refreshing : REFRESH_COPY.refresh
		})]
	});
}
// src/client/app/AppBar.tsx
/**
* The 60px app bar on the canvas, no divider (design-system Layout). The dashboard shows Refresh and About.
* During Setup the actions slot holds the step caption. An Orca panel with a selected Mac also offers to open it in
* the browser; that browser tab names its Mac and cannot change it.
*/
function AppBar({ setup = false, actionsRef }) {
	const host = remoteOrcaHost();
	const destination = isUniversal() ? activeDestination()?.destination : void 0;
	const browser = isOrcaBrowser();
	const canOpen = destination !== void 0 && !browser;
	const tight = canOpen && !setup;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
		className: cx("sticky top-0 z-30 col-span-full row-start-1 flex h-[var(--appbar-h)] items-center justify-between gap-4 bg-canvas pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] min-[720px]:pl-[max(1.5rem,env(safe-area-inset-left))] min-[720px]:pr-[max(1.5rem,env(safe-area-inset-right))]", tight && "max-[359px]:gap-2 max-[359px]:pl-[max(0.75rem,env(safe-area-inset-left))] max-[359px]:pr-[max(0.75rem,env(safe-area-inset-right))]"),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex min-w-0 items-center gap-2",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BrandMark, { className: cx("flex-none", destination?.machines && "max-[399px]:hidden") }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: cx("min-w-0 truncate font-display text-[15px] font-bold text-ink min-[720px]:text-[17px]", (host || isUniversal()) && "max-[719px]:sr-only"),
					children: PRODUCT_NAME
				}),
				browser ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					title: destination?.label,
					className: "min-w-0 truncate text-caption font-semibold",
					children: destination?.label
				}) : destination?.id && destination.machines ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MachineSwitcher, {
					id: destination.id,
					machines: destination.machines
				}) : isUniversal() ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
					type: "button",
					className: "min-h-11 min-w-0 cursor-pointer truncate rounded-md px-1 text-caption font-semibold text-ink underline underline-offset-4",
					title: "Manage data Mac",
					"aria-label": "Manage data Mac · " + (host ?? "This Mac"),
					onClick: manageConnection,
					children: host ?? "This Mac"
				}) : host ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					title: host,
					className: "min-w-0 text-caption text-ink-muted min-[720px]:truncate min-[720px]:rounded-full min-[720px]:bg-sunken min-[720px]:px-2.5 min-[720px]:py-0.5",
					children: [
						"HQ host",
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							"aria-hidden": "true",
							className: "max-[719px]:hidden",
							children: [
								" ",
								"·",
								" "
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "font-semibold text-ink max-[719px]:block max-[719px]:truncate",
							children: host.split(".")[0]
						})
					]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "hidden whitespace-nowrap rounded-full bg-sunken px-2.5 py-0.5 text-caption text-ink-muted min-[1024px]:inline",
					children: "This machine"
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			id: "appbar-actions",
			className: cx("flex shrink-0 items-center gap-2", tight && "max-[359px]:gap-1"),
			children: [
				setup ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { ref: actionsRef }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AppBarLinks, {}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshButton, {})] }),
				canOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OpenInBrowser, { className: setup ? "max-[359px]:hidden" : void 0 }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AboutButton, {})
			]
		})]
	});
}
// src/client/app/RouteState.tsx
/** Orca's wait before there is a page to show: the product mark over a spinner and one line, centred. */
function OrcaLoading({ label }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-h-[85dvh] w-full flex-col items-center justify-center gap-4 px-4 text-center",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(BrandMark, { className: "size-12" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			role: "status",
			className: "flex items-center gap-2 text-copy text-ink-muted",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "spinner" }), label]
		})]
	});
}
function RouteLoading({ inline = false } = {}) {
	if (!inline && isOrcaBrowser()) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OrcaLoading, { label: "Opening dashboard…" });
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		role: "status",
		className: "py-3 text-copy text-ink-muted",
		children: "Loading page…"
	});
}
function RouteLoadError() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "flex flex-col items-start gap-3",
		"aria-labelledby": "route-error-title",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				id: "route-error-title",
				tabIndex: -1,
				className: "font-display text-title-page text-ink",
				children: "This page couldn’t load"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-copy text-ink-muted",
				children: "Reload to get the current version of this page."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: "Reload page",
				variant: "secondary",
				onClick: () => window.location.reload(),
				children: "Reload page"
			})
		]
	});
}
// src/client/app/PaseoBrowserStatus.tsx
function PaseoBrowserStatus({ state, focusHeading = false }) {
	const setup = state === "setup";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-h-dvh bg-canvas",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AppBar, { setup: true }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
			className: "mx-auto max-w-[44.5rem] px-4 pt-4 pb-12 min-[720px]:px-6 min-[720px]:pt-6",
			children: state === "loading" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RouteLoading, {}) : state === "error" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RouteLoadError, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "font-display text-title-page text-ink",
				tabIndex: -1,
				ref: focusHeading ? (heading) => heading?.focus() : void 0,
				children: setup ? "Finish setup in Paseo" : "Reopen from Paseo"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-2 text-copy text-ink-muted",
				children: setup ? "Finish setting up Agent Productivity HQ in Paseo, then open it in your browser again." : "Open Agent Productivity HQ in your browser from Paseo to start a new session."
			})] })
		})]
	});
}
// src/client/lib/filterSlot.tsx
var FilterSlotContext = (0, import_react.createContext)(null);
var FilterSlotProvider = FilterSlotContext.Provider;
/** The filter bar the shell provided for the current route, or null when the route has no filters. */
function useFilterSlot() {
	return (0, import_react.useContext)(FilterSlotContext);
}
// src/client/components/PageHeader.tsx
/**
* The top of a screen: title, subtitle, then the screen's filter bar if the shell provided one. The bar is a sibling of the
* `<header>`, not inside it, so its sticky position lasts for the whole page and not only for the header's own height.
*/
function PageHeader({ title, subtitle, actions }) {
	const filterBar = useFilterSlot();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
		className: "min-w-0 pt-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-wrap items-end justify-between gap-x-4 gap-y-2",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				id: "page-title",
				tabIndex: -1,
				className: "min-w-0 font-display text-title-page text-ink",
				children: title
			}), actions]
		}), subtitle !== void 0 && subtitle !== null && subtitle !== false && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "mt-1 text-copy text-ink-muted",
			children: subtitle
		})]
	}), filterBar] });
}
// src/shared/contracts/paseo-quota.ts
var QuotaSource = _enum([
	"paseo",
	"direct",
	"saved"
]);
var PaseoQuotaWindow = object({
	id: string(),
	label: string(),
	usedPercent: number(),
	resetsAt: Instant.nullable(),
	source: QuotaSource,
	refreshedAt: Instant.nullable(),
	stale: boolean()
});
var PaseoProviderQuota = object({
	provider: ActivityProvider,
	label: string().nullable(),
	source: QuotaSource.nullable(),
	usedPercent: number().nullable(),
	resetsAt: Instant.nullable(),
	refreshedAt: Instant.nullable(),
	stale: boolean(),
	canCheck: boolean(),
	windows: array(PaseoQuotaWindow)
});
var PaseoQuotaResponse = object({ providers: array(PaseoProviderQuota) });
// src/client/lib/wrapLabel.ts
/**
* Classes for a phone-width button whose label is long: the label wraps inside the button instead of being cut with an ellipsis
* (Astryx's own label style truncates it, so a name such as "Open the ChatGPT sign-in page" lost its end at 320px). The button
* grows to hold the lines, still at least 44px tall, and from 720px up it is the single line it always was.
*/
var WRAPPING_LABEL = "max-[719px]:h-auto max-[719px]:min-h-11 max-[719px]:py-2 max-[719px]:[&_span]:overflow-visible max-[719px]:[&_span]:whitespace-normal max-[719px]:[&_span]:text-clip max-[719px]:[&_span]:text-left";
// src/client/components/PaseoQuotaCard.tsx
var PATH$1 = "/api/paseo-quota";
var PERCENT = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
var SAVED_SOURCE = {
	codex: "Saved ChatGPT report",
	claude: "Last Claude Code check"
};
var DIRECT_SOURCE = {
	codex: "Direct Codex check",
	claude: "Direct Claude Code check"
};
function PaseoQuotaCard({ provider, timeZone, today }) {
	const client = useQueryClient();
	const toast = useToast();
	const quota = useQuery({
		queryKey: queryKeys.paseoQuota,
		queryFn: ({ signal }) => apiGet(PATH$1, PaseoQuotaResponse, { signal })
	});
	const check = useMutation({
		mutationFn: (id) => apiSend("POST", `${PATH$1}/${id}/check`, PaseoQuotaResponse),
		onSuccess: async (result, id) => {
			await client.cancelQueries({ queryKey: queryKeys.paseoQuota });
			client.setQueryData(queryKeys.paseoQuota, result);
			const limit = result.providers.find((row) => row.provider === id);
			if (limit?.usedPercent == null || limit.stale) toast({ body: `No current weekly quota was available for ${PROVIDER_NAMES[id]}.` });
		},
		onError: () => toast({
			body: "Couldn’t check the weekly quota. Try again.",
			type: "error"
		})
	});
	const when = (value) => formatWhen(value, {
		timeZone,
		today
	});
	function details(id, reading) {
		return [
			reading.source === "paseo" || id === "antigravity" ? "Paseo report" : reading.source === "saved" ? SAVED_SOURCE[id] : DIRECT_SOURCE[id],
			reading.stale ? "Stale reading" : null,
			reading.refreshedAt ? `Reported ${when(reading.refreshedAt)}` : "Report time unavailable",
			reading.resetsAt ? `Reset time ${when(reading.resetsAt)}` : null
		].filter(Boolean).join(" · ");
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": "paseo-quota-title",
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
			id: "paseo-quota-title",
			className: "font-display text-title-section text-ink",
			children: "Weekly subscription quota"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-caption text-ink-muted",
			children: "Each provider reports its own seven-day window."
		})] }), quota.isError && !quota.data ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-wrap items-center gap-2",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "alert",
				className: "text-copy text-danger",
				children: "Couldn’t load weekly quotas."
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: "Retry",
				variant: "secondary",
				size: "sm",
				onClick: () => void quota.refetch()
			})]
		}) : !quota.data ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "status",
			className: "text-copy text-ink-muted",
			children: "Loading weekly quotas…"
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
			className: "m-0 flex list-none flex-col divide-y divide-border p-0",
			children: quota.data.providers.filter((row) => provider === "all" || row.provider === provider).map((row) => {
				const name = PROVIDER_NAMES[row.provider];
				const pending = check.isPending && check.variables === row.provider;
				const descriptionId = `paseo-quota-check-${row.provider}`;
				return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
					className: "flex min-w-0 flex-col gap-2 py-3 first:pt-0 last:pb-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						"aria-live": "polite",
						className: "flex min-w-0 flex-col gap-1",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
								className: "flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1",
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
									className: "text-label font-semibold text-ink",
									children: name
								}), row.usedPercent === null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
									className: "text-caption text-ink-muted",
									children: row.provider === "antigravity" ? "Plan limits unavailable." : "General weekly quota unavailable."
								}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
									className: "font-display text-title-page tabular-nums text-ink",
									children: [
										PERCENT.format(row.provider === "antigravity" ? Math.ceil(row.usedPercent) : row.usedPercent),
										"%",
										" ",
										/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
											className: "font-sans text-label tracking-normal text-ink-muted",
											children: "used this week"
										})
									]
								})]
							}),
							row.usedPercent !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
								className: "text-caption text-ink-muted",
								children: [row.provider === "antigravity" && row.label && `${row.label} · `, details(row.provider, row)]
							}),
							row.provider === "antigravity" && row.usedPercent === null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
								className: "text-caption text-ink-muted",
								children: "Paseo reports these when its Antigravity quota source is on."
							}),
							row.windows.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
								className: "m-0 mt-2 flex list-none flex-col gap-2 border-s border-border py-0 pe-0 ps-3",
								children: row.windows.map((window) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
									className: "min-w-0 break-words",
									children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
										className: "text-caption font-semibold tabular-nums text-ink",
										children: [
											window.label,
											" ·",
											" ",
											PERCENT.format(row.provider === "antigravity" ? Math.ceil(window.usedPercent) : window.usedPercent),
											"% used"
										]
									}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
										className: "text-caption text-ink-muted",
										children: details(row.provider, window)
									})]
								}, `${window.source}/${window.id}`))
							})
						]
					}), row.canCheck && row.provider !== "antigravity" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col items-start gap-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							label: pending ? `Checking ${name}…` : `Check ${name} quota`,
							size: "sm",
							variant: "secondary",
							className: `max-[719px]:min-h-11 max-[719px]:h-auto max-[719px]:min-h-11 max-[719px]:py-2 max-[719px]:[&_span]:overflow-visible max-[719px]:[&_span]:whitespace-normal max-[719px]:[&_span]:text-clip max-[719px]:[&_span]:text-left`,
							"aria-describedby": descriptionId,
							"aria-busy": pending || void 0,
							"aria-disabled": check.isPending || void 0,
							onClick: () => {
								if (!check.isPending && row.provider !== "antigravity") check.mutate(row.provider);
							}
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							id: descriptionId,
							className: "text-caption text-ink-muted",
							children: [
								"Uses the existing ",
								name,
								" sign-in if Paseo still has no current reading."
							]
						})]
					})]
				}, row.provider);
			})
		})]
	});
}
// src/shared/contracts/overview.ts
var SessionCountNote = _enum(["From retained Antigravity CLI records", "From the last verified read"]);
var OverviewResponse = object({
	scope: Scope,
	linkHealth: LinkHealth,
	kpis: object({
		mergedPrs: object({
			value: Int.nullable().optional(),
			delivery: DeliveryCoverage.optional(),
			previous: object({
				label: string().optional(),
				value: Int.nullable().optional(),
				outsideLookback: boolean().optional()
			}).optional()
		}).optional(),
		linkedPrs: object({
			value: Int.nullable().optional(),
			of: Int.nullable().optional(),
			suggestedOnly: Int.optional()
		}).optional(),
		localTokens: object({
			codex: ProviderKpi.optional(),
			claude: ProviderKpi.optional(),
			antigravity: ProviderKpi.optional()
		}).strict().optional(),
		rootSessions: object({
			value: Int.nullable().optional(),
			unknownRelationship: Int.optional(),
			crew: array(ActivityProvider).max(10).optional(),
			note: SessionCountNote.optional()
		}).optional(),
		childAgents: object({
			value: Int.nullable().optional(),
			paseo: Int.optional(),
			native: Int.optional(),
			crew: array(ActivityProvider).max(10).optional(),
			note: SessionCountNote.optional()
		}).optional()
	}),
	coverage: object({
		sources: array(SourceStatus).optional(),
		github: object({
			tracked: Int.optional(),
			inaccessible: Int.optional()
		}).optional(),
		accounts: array(AccountStatus).optional(),
		lastRefreshAt: Instant.nullable().optional(),
		refreshFailed: boolean().optional()
	}),
	antigravity: AntigravityActivity.optional(),
	/** ChatGPT contributes its saved seven-day Codex quota when available. */
	accounts: array(AccountReport),
	repoRows: array(object({
		group: _enum([
			"tracked",
			"untracked",
			"unknown"
		]).optional(),
		repo: string().nullable().optional(),
		accessState: string().optional(),
		mergedPrs: Int.nullable().optional(),
		linkedPrs: Int.nullable().optional(),
		tokens: object({
			codex: TokenCount.optional(),
			claude: TokenCount.optional(),
			antigravity: TokenCount.optional()
		}).optional(),
		rootSessions: Int.optional()
	})),
	recentPrs: array(PullRequest).max(6),
	periodMergedCount: Int.optional(),
	/** Every in-scope source covered the whole elapsed range and there were no events or merges (the quiet panel). */
	trueZero: boolean().optional()
});
// src/shared/contracts/series.ts
var Bucket = object({
	start: DateString,
	end: DateString,
	label: string(),
	short: string(),
	/** True when the bucket is clipped by the selected range. */
	partOfRange: boolean().optional(),
	/** null when delivery is none or future. */
	prs: Int.nullable(),
	delivery: DeliveryCoverage,
	tokens: object({
		codex: TokenCount.optional(),
		claude: TokenCount.optional(),
		antigravity: TokenCount.optional()
	}),
	usage: object({
		codex: UsageCoverage.optional(),
		claude: UsageCoverage.optional(),
		antigravity: UsageCoverage.optional(),
		rail: UsageCoverage.optional()
	})
});
var SeriesResponse = object({
	scope: Scope,
	buckets: array(Bucket),
	antigravity: AntigravityActivity.optional(),
	unavailableText: string().nullable().optional()
});
var YearResponse = object({
	start: DateString,
	today: DateString,
	/** date → merged PRs; an absent date is a covered zero. */
	counts: record(string(), Int),
	total: Int,
	daysWithMerge: Int,
	busiestDay: object({
		date: DateString.optional(),
		count: Int.optional()
	}).nullable().optional(),
	delivery: DeliveryCoverage.optional()
});
function overviewQuery(filters) {
	const { start, end, repos, provider, author } = filtersQuery(filters);
	return {
		start,
		end,
		repos,
		provider,
		author
	};
}
function seriesQuery(filters) {
	const { start, end, gran, repos, provider, author } = filtersQuery(filters);
	return {
		start,
		end,
		gran,
		repos,
		provider,
		author
	};
}
function modelsQuery(filters) {
	const { start, end, repos, provider } = filtersQuery(filters);
	return {
		start,
		end,
		repos,
		provider
	};
}
function yearQuery(filters) {
	const { repos, author } = filtersQuery(filters);
	return {
		repos,
		author
	};
}
/** The bucket's own dates replace the period; the repo, provider and author scope stays as the filters say. */
function recordsQuery(filters, bucket, limit = 30) {
	const { repos, provider, author } = filtersQuery(filters);
	return {
		start: bucket.start,
		end: bucket.end,
		repos,
		provider,
		author,
		limit
	};
}
function useOverview(filters) {
	const query = filters ? overviewQuery(filters) : null;
	return useQuery({
		queryKey: queryKeys.analytics("overview", query),
		queryFn: ({ signal }) => apiGet("/api/overview", OverviewResponse, {
			signal,
			query: query ?? {}
		}),
		enabled: query !== null,
		placeholderData: keepPreviousData
	});
}
function useSeries(filters) {
	const query = filters ? seriesQuery(filters) : null;
	return useQuery({
		queryKey: queryKeys.analytics("series", query),
		queryFn: ({ signal }) => apiGet("/api/series", SeriesResponse, {
			signal,
			query: query ?? {}
		}),
		enabled: query !== null,
		placeholderData: keepPreviousData
	});
}
/** The twelve Monday-to-Sunday weeks that end with the current week, with the repo, provider and author scope of `filters`. */
function kpiTrendQuery(filters, today) {
	const { repos, provider, author } = filtersQuery(filters);
	return {
		start: addDays(weekStart(today), -77),
		end: weekEnd(today),
		gran: "week",
		repos,
		provider,
		author
	};
}
/**
* The series behind the Overview's KPI sparklines. The period filter does not apply (a trend is always the last twelve weeks), so
* it has a key of its own and the period chart's answer is never reused for it. Nothing is asked until bootstrap has said what
* today is.
*/
function useKpiTrend(filters) {
	const today = useBootstrap().data?.today;
	const query = filters && today ? kpiTrendQuery(filters, today) : null;
	return useQuery({
		queryKey: queryKeys.analytics("kpi-trend", query),
		queryFn: ({ signal }) => apiGet("/api/series", SeriesResponse, {
			signal,
			query: query ?? {}
		}),
		enabled: query !== null,
		placeholderData: keepPreviousData
	});
}
function useModels(filters) {
	const query = filters ? modelsQuery(filters) : null;
	return useQuery({
		queryKey: queryKeys.analytics("models", query),
		queryFn: ({ signal }) => apiGet("/api/models", ModelsResponse, {
			signal,
			query: query ?? {}
		}),
		enabled: query !== null,
		placeholderData: keepPreviousData
	});
}
function useYear(filters) {
	const query = filters ? yearQuery(filters) : null;
	return useQuery({
		queryKey: queryKeys.analytics("year", query),
		queryFn: ({ signal }) => apiGet("/api/year", YearResponse, {
			signal,
			query: query ?? {}
		}),
		enabled: query !== null,
		placeholderData: keepPreviousData
	});
}
/** The records inside one bucket. Nothing is asked until both the filters and a bucket are known. */
function useRecords(filters, bucket, limit = 30) {
	const query = filters && bucket ? recordsQuery(filters, bucket, limit) : null;
	return useQuery({
		queryKey: queryKeys.analytics("records", query),
		queryFn: ({ signal }) => apiGet("/api/records", RecordsResponse, {
			signal,
			query: query ?? {}
		}),
		enabled: query !== null,
		placeholderData: (previous, previousQuery) => previousQuery !== void 0 && sameBucket(previousQuery.queryKey[2], query) ? previous : void 0
	});
}
function sameBucket(previous, next) {
	if (next === null || typeof previous !== "object" || previous === null) return false;
	const was = previous;
	return was["start"] === next["start"] && was["end"] === next["end"];
}
// src/client/lib/useMediaQuery.ts
function useMediaQuery(query) {
	const subscribe = (0, import_react.useCallback)((notify) => {
		if (typeof window.matchMedia !== "function") return () => void 0;
		const list = window.matchMedia(query);
		list.addEventListener("change", notify);
		return () => list.removeEventListener("change", notify);
	}, [query]);
	const snapshot = (0, import_react.useCallback)(() => typeof window.matchMedia === "function" && window.matchMedia(query).matches, [query]);
	return (0, import_react.useSyncExternalStore)(subscribe, snapshot);
}
// src/client/lib/claudePlanLimits.ts
var CLAUDE_PLAN_STATUS = {
	unchecked: {
		kind: "none",
		text: "Not checked",
		guidance: null
	},
	ok: {
		kind: "ok",
		text: "Checked",
		guidance: null
	},
	signed_out: {
		kind: "notconnected",
		text: "Sign-in needed",
		guidance: "Sign in with your subscription in Claude Code on this machine, then check again."
	},
	unsupported: {
		kind: "warn",
		text: "Unsupported sign-in",
		guidance: "Use a Claude subscription sign-in in Claude Code, then check again."
	},
	reconnect: {
		kind: "reconnect",
		text: "Sign in again",
		guidance: "Renew your sign-in in Claude Code on this machine, then check again."
	},
	credential_denied: {
		kind: "denied",
		text: "Access denied",
		guidance: "Allow access to the Claude Code sign-in in macOS, then check again."
	},
	limited: {
		kind: "warn",
		text: "Rate limited",
		guidance: "Anthropic limited this check. Try again."
	},
	failed: {
		kind: "failed",
		text: "Check failed",
		guidance: "Agent Productivity HQ couldn’t read plan limits. Check your internet connection, then try again."
	}
};
function claudePlanPresentation(account) {
	switch (account.reason) {
		case "ambiguous_profile": return {
			kind: "warn",
			text: "Choose a profile",
			guidance: "Select one Claude Code profile on the machine running Agent Productivity HQ, then check again."
		};
		case "check_unavailable": return {
			kind: "warn",
			text: "Check unavailable",
			guidance: "Claude plan checks aren’t available in this session."
		};
		default: return CLAUDE_PLAN_STATUS[account.planLimits?.state ?? "unchecked"];
	}
}
var CLAUDE_PLAN_COPY = {
	unchecked: "Claude plan limits haven’t been checked yet.",
	missing: "No Claude plan limits available.",
	activeCooldown: (when) => `Anthropic limited this check. Try again ${when}.`,
	lastChecked: (when) => `Last checked ${when}`,
	staleReport: (when) => `Saved limits from ${when}. These figures may be out of date.`,
	legacyReport: (when) => `Saved status-line snapshot from ${when}. These figures may be out of date.`,
	hasReset: "Window reset"
};
var limitHasReset = (limit, now) => limit.resetsAt != null && Date.parse(limit.resetsAt) <= now;
var limitPercent = (limit) => Math.min(100, Math.max(0, Math.round(limit.usedPercent)));
// src/client/components/StatusTag.tsx
var APPEARANCE = {
	ok: {
		icon: "check",
		tone: "ok"
	},
	connected: {
		icon: "check",
		tone: "ok"
	},
	existing: {
		icon: "check",
		tone: "ok"
	},
	partial: {
		icon: "alert",
		tone: "warn"
	},
	warn: {
		icon: "alert",
		tone: "warn"
	},
	reconnect: {
		icon: "alert",
		tone: "warn"
	},
	stale: {
		icon: "clock",
		tone: "warn"
	},
	failed: {
		icon: "error",
		tone: "error"
	},
	error: {
		icon: "error",
		tone: "error"
	},
	denied: {
		icon: "lock",
		tone: "error"
	},
	inaccessible: {
		icon: "lock",
		tone: "error"
	},
	notfound: {
		icon: "none",
		tone: "muted"
	},
	none: {
		icon: "none",
		tone: "muted"
	},
	notconnected: {
		icon: "none",
		tone: "muted"
	},
	checking: {
		icon: "spinner",
		tone: "muted"
	},
	connecting: {
		icon: "spinner",
		tone: "muted"
	},
	info: {
		icon: "info",
		tone: "muted"
	}
};
var TONE_CLASS = {
	ok: "text-success",
	warn: "text-warning",
	error: "text-danger",
	muted: "text-ink-muted"
};
/** The icon and the text colour for a status kind, for parts that draw their own layout (the coverage strip). */
function statusAppearance(kind) {
	const { icon, tone } = APPEARANCE[kind];
	return {
		icon,
		toneClass: TONE_CLASS[tone]
	};
}
function StatusTag({ kind, children, className }) {
	const { icon, toneClass } = statusAppearance(kind);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: cx("inline-flex items-center gap-[5px] whitespace-nowrap text-caption font-semibold", toneClass, className),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: icon }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children })]
	});
}
// src/client/components/AccountCard.tsx
var PLAN = {
	chatgpt: "Codex plan",
	claude: "Claude Code plan"
};
var STATUS = {
	notconnected: {
		kind: "notconnected",
		text: STATUS_TEXT.notConnected
	},
	unavailable: {
		kind: "none",
		text: "Unavailable"
	},
	needsapp: {
		kind: "notconnected",
		text: STATUS_TEXT.notConnected
	},
	existing: {
		kind: "existing",
		text: STATUS_TEXT.existingSignIn
	},
	connected: {
		kind: "connected",
		text: STATUS_TEXT.connected
	},
	connecting: {
		kind: "connecting",
		text: STATUS_TEXT.waitingForSignIn
	},
	reconnect: {
		kind: "reconnect",
		text: STATUS_TEXT.reconnectNeeded
	},
	failed: {
		kind: "failed",
		text: STATUS_TEXT.refreshFailed
	}
};
/** The connection state as its short words and icon kind, for the card and the Sources row. */
function accountTag(status) {
	return STATUS[status];
}
var PROVIDER_OF$1 = {
	chatgpt: "codex",
	claude: "claude"
};
function WeeklyUsage({ limit, when }) {
	const reset = limit.resetsAt ? formatWhen(limit.resetsAt, when) : null;
	if (reset !== null && limitHasReset(limit, when.now)) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
		className: "text-label font-semibold text-ink",
		children: [
			"Weekly window reset ",
			reset,
			"."
		]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
		className: "font-display text-metric text-ink",
		children: [
			limitPercent(limit),
			"%",
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", {
				className: "font-sans text-label tracking-normal text-ink-muted",
				children: [" ", "of weekly usage limit used"]
			})
		]
	}), reset !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: "inline-flex h-6 w-fit items-center gap-1 rounded-full bg-sunken px-2.5 text-caption whitespace-nowrap text-ink-muted",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "clock" }),
			"Resets ",
			reset
		]
	})] });
}
function fiveHourText(limit, when) {
	if (!limit) return "5-hour window unavailable.";
	const reset = limit.resetsAt ? formatWhen(limit.resetsAt, when) : null;
	if (reset !== null && limitHasReset(limit, when.now)) return `5-hour window reset ${reset}.`;
	return `5-hour window: ${limitPercent(limit)}%${reset === null ? "" : ` · resets ${reset}`}`;
}
function AccountCard({ account, report, when, action, className }) {
	const claude = account.id === "claude";
	const presentation = claude ? claudePlanPresentation(account) : accountTag(account.status);
	const { kind, text } = presentation;
	const guidance = "guidance" in presentation ? presentation.guidance : null;
	const connectionProblem = !claude && (account.status === "failed" || account.status === "unavailable") && account.statusText !== text ? account.statusText : null;
	const usage = report?.unit === "percent" ? report : null;
	const weekly = usage?.rateLimits?.find((limit) => limit.windowMinutes === 10080 && !limit.limitId.startsWith("seven_day_"));
	const fiveHour = claude ? usage?.rateLimits?.find((limit) => limit.windowMinutes === 300) : void 0;
	const unchecked = claude && kind === "none" && usage === null;
	const checkedAt = usage && formatWhen(usage.refreshedAt, when);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: cx("flex flex-col gap-2 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0", className),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "inline-flex items-center gap-1.5",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
							kind: PROVIDER_OF$1[account.id],
							size: 15
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
							className: "font-bold text-ink",
							children: account.name
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "text-caption text-ink-muted",
							children: ["· ", PLAN[account.id]]
						})
					]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusTag, {
					kind,
					children: text
				})]
			}),
			weekly ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WeeklyUsage, {
				limit: weekly,
				when
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: unchecked ? CLAUDE_PLAN_COPY.unchecked : "Weekly usage unavailable."
			}),
			usage && checkedAt && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: usage.provenance === "claude_statusline" ? CLAUDE_PLAN_COPY.legacyReport(checkedAt) : claude ? (usage.stale ? CLAUDE_PLAN_COPY.staleReport : CLAUDE_PLAN_COPY.lastChecked)(checkedAt) : usage.stale ? `Last report ${checkedAt}, so these figures may be out of date.` : `As of ${checkedAt}`
			}),
			claude && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: fiveHourText(fiveHour, when)
			}),
			guidance && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink",
				children: guidance
			}),
			connectionProblem && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink",
				children: connectionProblem
			}),
			action && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex flex-wrap items-center gap-2",
				children: action
			})
		]
	});
}
// src/client/features/overview/copy.ts
var OVERVIEW_COPY = {
	/** The page's name. The visible heading is the greeting, so this is what a screen reader hears first. */
	title: "Overview",
	/** After the greeting; `period` is lower-cased and `range` is "Nov 2 – Nov 8, 2026". */
	subtitle: (period, range) => `Here’s what merged and where your agents spent their tokens · ${period.toLowerCase()}, ${range}`,
	loading: "Loading overview…",
	/** The whole payload could not be read; the chart has its own panel for its own request. */
	failed: {
		title: "Couldn’t load the overview",
		body: "Your records are still on this machine. Try again, or check Sources & repos.",
		retry: "Try again"
	},
	quiet: {
		heading: "A quiet one.",
		body: "No recorded agent activity and no merges in this period. Every source was collecting, so this is a true zero, not missing data."
	},
	kpis: {
		region: "Summary metrics",
		loading: "Loading summary metrics",
		mergedPrs: {
			label: "Merged PRs",
			addRepos: "Add repositories",
			/** "Last week: 7". `label` is the API's ("Yesterday", "Last week", "Previous 30 days"). */
			previous: (label, value) => `${label}: ${int$1(value)}`,
			outsideLookback: (label) => `${label}: outside the 12-month lookback`,
			/** The count is real so far; a 0 is not yet a zero while the first backfill runs. */
			syncing: "So far · still syncing"
		},
		linkedPrs: {
			label: "Linked PRs",
			scope: "Evidence or owner-confirmed",
			of: (total) => `of ${int$1(total)}`,
			suggestions: (n) => `${int$1(n)} with suggestions only`
		},
		tokens: {
			label: "Recorded local tokens",
			meta: "Provider totals aren’t combined.",
			/** With Antigravity: its total is recorded input plus output, and its cache reads are not in it. */
			metaWithAntigravity: "Provider totals aren’t combined. Antigravity counts input plus output; cache reads aren’t included.",
			antigravityUnavailable: "Token totals unavailable"
		},
		rootSessions: {
			label: "Root sessions",
			scope: "Active in period",
			unknown: (n) => `${int$1(n)} with unknown relationship`
		},
		childAgents: {
			label: "Child agents",
			scope: "Known parent, active in period",
			split: (paseo, native) => `Paseo ${int$1(paseo)} · native ${int$1(native)}`
		},
		sessionNote: {
			retainedCli: "From retained Antigravity CLI records",
			lastVerifiedRead: "From the last verified read"
		},
		/** Buddies are drawn up to here, as a small cluster; the rest are counted ("+12"). */
		crewMax: 3
	},
	accounts: {
		title: "Account-reported usage",
		tag: "Not filtered by repo",
		action: {
			chatgpt: {
				connect: "Connect ChatGPT in Sources",
				reconnect: "Reconnect ChatGPT in Sources"
			},
			claude: "Check Claude plan limits in Sources"
		}
	},
	chart: { title: "Delivery and usage over time" },
	repos: {
		title: "By repository",
		caption: "Merged PRs and recorded local tokens by repository",
		listLabel: "Merged PRs and recorded local tokens by repository, one card each",
		scrollerLabel: "Repository table, scrolls sideways",
		columns: {
			repo: "Repository",
			merged: "Merged PRs",
			linked: "Linked",
			tokens: (provider) => `${provider} tokens`,
			roots: "Root sessions"
		},
		untracked: "Untracked repos",
		unknown: "Unknown repo",
		usageOnly: "(usage only)",
		notApplicable: "n/a",
		notCollected: "—",
		noRecords: "No records",
		unavailable: "Unavailable",
		fix: "Fix",
		inaccessible: "Inaccessible",
		empty: "No recorded activity in this period.",
		noRepos: "No tracked repositories yet, so merged PRs aren’t available. Recorded usage is grouped by the repo each session recorded."
	},
	recent: {
		title: "Recently merged",
		/** Nothing merged in the period; `authoredByYou` says who the PRs would have been by. */
		none: (authoredByYou) => `No merged PRs in this period${authoredByYou ? " authored by you" : ""}. Agent work that didn’t merge still appears in Usage.`,
		syncing: "Merged PRs are still being collected, so none are listed yet.",
		merged: (n) => `${int$1(n)} merged in this period`,
		viewAll: "View all in Delivery",
		by: (author) => `by ${author}`
	}
};
// src/client/lib/useNow.ts
/** Update clock-driven labels and enable a blocked action when its cooldown ends. */
function useNow(retryAt = null) {
	const [now, setNow] = (0, import_react.useState)(Date.now);
	(0, import_react.useEffect)(() => {
		const update = () => setNow(Date.now());
		const interval = window.setInterval(update, 3e4);
		const delay = retryAt === null ? 0 : Date.parse(retryAt) - Date.now();
		const timeout = delay > 0 && delay < 2147483647 ? window.setTimeout(update, delay) : void 0;
		return () => {
			window.clearInterval(interval);
			window.clearTimeout(timeout);
		};
	}, [retryAt]);
	return now;
}
// src/client/features/overview/AccountCards.tsx
var COPY$9 = OVERVIEW_COPY.accounts;
/** The local provider an account belongs to, for the Provider filter: ChatGPT is Codex's account, Claude is Claude Code's. */
var PROVIDER_OF = {
	chatgpt: "codex",
	claude: "claude"
};
/** React Router's Link under the `href` name Astryx's Button passes to a custom link component. */
function RouterLink$2({ href, ...rest }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
		to: href,
		...rest
	});
}
var isReporting = (account) => account.id === "chatgpt" || account.id === "claude";
/** Sources actions are for initial setup and sign-in problems. */
function nextStep(account) {
	if (account.id === "claude") {
		if (account.status === "connected" || account.status === "existing" || account.reason === "check_unavailable") return null;
		switch (account.planLimits?.state ?? "unchecked") {
			case "unchecked":
			case "signed_out":
			case "unsupported":
			case "reconnect":
			case "credential_denied": return {
				label: COPY$9.action.claude,
				primary: false
			};
			default: return null;
		}
	}
	const named = COPY$9.action.chatgpt;
	switch (account.status) {
		case "notconnected": return {
			label: named.connect,
			primary: false
		};
		case "reconnect": return {
			label: named.reconnect,
			primary: true
		};
		default: return null;
	}
}
function AccountCards({ accounts, reports, scope, timeZone, today }) {
	const now = useNow();
	const { provider } = scope;
	const shown = accounts.filter(isReporting).filter((account) => !(isOrcaPanel() && account.id === "claude")).filter((account) => provider === "all" || PROVIDER_OF[account.id] === provider);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": "ov-acct-title",
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-baseline gap-2",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				id: "ov-acct-title",
				className: "font-display text-title-section text-ink",
				children: COPY$9.title
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "rounded-full bg-sunken px-2 text-caption whitespace-nowrap text-ink-muted",
				children: COPY$9.tag
			})]
		}), shown.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
			className: "m-0 flex list-none flex-col p-0",
			children: shown.map((account) => {
				const step = nextStep(account);
				return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccountCard, {
					account,
					report: reports.find((report) => report.account === account.id) ?? null,
					when: {
						timeZone,
						today,
						now
					},
					action: step && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: step.label,
						href: "/sources",
						as: RouterLink$2,
						size: "sm",
						variant: step.primary ? "primary" : "secondary",
						className: "max-[719px]:h-auto max-[719px]:min-h-11 max-[719px]:py-2 max-[719px]:[&_span]:overflow-visible max-[719px]:[&_span]:whitespace-normal max-[719px]:[&_span]:text-clip max-[719px]:[&_span]:text-left"
					})
				}, account.id);
			})
		})]
	});
}
// src/client/features/overview/greeting.ts
function hourIn(epochMs, timeZone) {
	try {
		const parts = new Intl.DateTimeFormat("en-US", {
			...timeZone ? { timeZone } : {},
			hour: "numeric",
			hourCycle: "h23"
		}).formatToParts(epochMs);
		return Number(parts.find((part) => part.type === "hour")?.value ?? "NaN");
	} catch {
		return new Date(epochMs).getHours();
	}
}
function greeting(epochMs, timeZone, name) {
	const hour = hourIn(epochMs, timeZone);
	const part = hour < 12 ? "Morning" : hour < 18 ? "Afternoon" : "Evening";
	const who = name?.trim();
	return who ? `${part}, ${who}` : `Good ${part.toLowerCase()}`;
}
// src/client/components/KpiCard.tsx
var TONE = {
	plain: "border-border bg-surface",
	delivery: "border-heat-1 bg-delivery-surface"
};
function KpiCard({ label, scope, tone = "plain", meta, children, className }) {
	const labelId = (0, import_react.useId)();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "group",
		"aria-labelledby": labelId,
		className: cx("@container flex min-w-0 flex-col gap-1 rounded-md border px-4 pt-3 pb-4 shadow-card", TONE[tone], className),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				id: labelId,
				className: "flex items-center gap-1.5 text-label font-semibold text-ink",
				children: label
			}),
			scope && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-pretty text-ink-muted",
				children: scope
			}),
			children,
			meta && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "mt-auto pt-0.5 text-caption text-ink-muted",
				children: meta
			})
		]
	});
}
/** The figure, in the display stack. `unit` is the small word after it ("of 7"). */
function KpiValue({ children, unit }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
		className: "font-display text-metric text-ink",
		children: [children, unit && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("small", {
			className: "font-sans text-label tracking-normal text-ink-muted",
			children: [" ", unit]
		})]
	});
}
/** The words that stand where a figure would be when there is none to give ("No tracked repos", "No local records"). */
function KpiUnavailable({ children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "py-1.5 text-label text-ink-muted",
		children
	});
}
/**
* The tile while the summary loads: three quiet bars where the label, the figure and the meta go. It breathes (opacity) instead
* of shimmering, and holds still for a reader who asked for less motion. The text that names the state is the page's, once.
*/
function KpiSkeleton({ className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		"aria-hidden": "true",
		className: cx("flex min-w-0 flex-col gap-1 rounded-md border border-border bg-surface px-4 pt-3 pb-4 shadow-card", className),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-3 w-3/5 rounded-sm bg-sunken motion-safe:animate-pulse" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mt-1 h-[30px] w-2/5 rounded-sm bg-sunken motion-safe:animate-pulse" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "mt-1 h-3 w-4/5 rounded-sm bg-sunken motion-safe:animate-pulse" })
		]
	});
}
// src/client/components/ProviderLedger.tsx
function ProviderLedger({ entries }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dl", {
		className: "m-0 grid grid-cols-1 gap-2 @[200px]:grid-cols-2 @[200px]:gap-3",
		children: entries.map(({ provider, value, unavailable, note, trend }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: cx("min-w-0", provider === "antigravity" ? "@[200px]:col-span-2" : "grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 @[200px]:block"),
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dt", {
					className: "inline-flex items-center gap-1.5 text-caption text-ink-muted",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
						kind: provider,
						size: 15
					}), PROVIDER_NAMES[provider]]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dd", {
					className: cx("m-0", provider !== "antigravity" && "text-right @[200px]:text-left"),
					children: [value === null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-label text-ink-muted @[200px]:block @[200px]:py-1.5",
						children: unavailable
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "block font-display text-[24px] leading-[30px] font-bold tracking-[-0.015em] text-ink",
						children: compact(value)
					}), trend && value !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "mt-1 flex justify-end @[200px]:justify-start",
						children: trend
					})]
				}),
				note && value !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
					className: "m-0 col-span-full text-caption text-ink-muted",
					children: note
				})
			]
		}, provider))
	});
}
// src/client/components/Sparkline.tsx
var WIDTH = 64;
var HEIGHT = 20;
/** Room for the current week's dot, so it is never cut by the edge of the picture. */
var PAD = 3;
var STROKE = {
	delivery: "stroke-series-delivery",
	codex: "stroke-series-codex",
	claude: "stroke-series-claude",
	antigravity: "stroke-action"
};
var FILL = {
	delivery: "fill-series-delivery",
	codex: "fill-series-codex",
	claude: "fill-series-claude",
	antigravity: "fill-action"
};
/** The runs of weeks that have a figure, in order; a missing week ends the run. */
function runsOf(points) {
	const runs = [];
	let run = [];
	for (const point of points) if (point) run.push(point);
	else if (run.length > 0) {
		runs.push(run);
		run = [];
	}
	if (run.length > 0) runs.push(run);
	return runs;
}
var round$1 = (n) => String(Math.round(n * 100) / 100);
function Sparkline({ values, currentIndex, kind, label, format = String, className }) {
	const real = values.filter((value) => value !== null);
	const low = real.length > 0 ? Math.min(...real) : 0;
	const high = real.length > 0 ? Math.max(...real) : 0;
	const step = values.length > 1 ? 58 / (values.length - 1) : 0;
	const bottom = 17;
	const points = values.map((value, index) => value === null ? null : {
		index,
		x: PAD + index * step,
		y: high === low ? 10 : bottom - (value - low) / (high - low) * 14
	});
	const runs = runsOf(points);
	const said = (value) => value === null || value === void 0 ? "no data" : format(value);
	const summary = `${label ? `${label} ` : ""}${values.length}-week trend, oldest to newest: ${values.map(said).join(", ")}; this week ${said(values[currentIndex])}`;
	const current = points[currentIndex];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		role: "img",
		"aria-label": summary,
		className: cx("inline-flex", className),
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
			"aria-hidden": "true",
			focusable: "false",
			width: WIDTH,
			height: HEIGHT,
			viewBox: `0 0 ${WIDTH} ${HEIGHT}`,
			className: "block overflow-visible",
			children: [runs.map((run) => run.length > 1 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				"data-segment": "",
				d: run.map((p, i) => `${i === 0 ? "M" : "L"}${round$1(p.x)} ${round$1(p.y)}`).join(" "),
				fill: "none",
				strokeWidth: 1.5,
				strokeLinecap: "round",
				strokeLinejoin: "round",
				className: STROKE[kind]
			}, run[0].index) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				"data-lone": "",
				cx: round$1(run[0].x),
				cy: round$1(run[0].y),
				r: 1,
				className: FILL[kind]
			}, run[0].index)), current && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
				"data-current": "",
				cx: round$1(current.x),
				cy: round$1(current.y),
				r: 2.5,
				className: FILL[kind]
			})]
		})
	});
}
// src/client/features/overview/Kpis.tsx
var COPY$8 = OVERVIEW_COPY.kpis;
/** A sparkline needs at least one week with a figure. A single week (a provider's first, say) is drawn as its dot alone, so the
* current-week marker and the accessible summary still say where the record starts. */
function sparkOf(trend, pick, kind, format, label) {
	if (trend.state === "pending") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SparklineSkeleton, {});
	if (trend.state === "none") return null;
	const values = trend.buckets.map((bucket) => pick(bucket) ?? null);
	if (values.every((value) => value === null)) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Sparkline, {
		values,
		currentIndex: values.length - 1,
		kind,
		format,
		...label ? { label } : {}
	});
}
/** Holds the sparkline's place while the trend loads, so the tile does not move when it arrives. */
function SparklineSkeleton() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		"aria-hidden": "true",
		className: "block h-5 w-16 rounded-sm bg-sunken motion-safe:animate-pulse"
	});
}
/** Where each tile sits, in document order: merged, linked, tokens, root sessions, child agents. */
var PLACEMENT = {
	merged: "col-span-6 min-[720px]:col-span-4 min-[1280px]:col-span-3",
	linked: "col-span-6 min-[720px]:col-span-4 min-[1280px]:col-span-2",
	tokens: "col-span-12 min-[720px]:col-span-4 min-[1280px]:col-span-3",
	roots: "col-span-6 min-[720px]:col-span-4 min-[1280px]:col-span-2",
	children: "col-span-6 min-[720px]:col-span-4 min-[1280px]:col-span-2"
};
function KpiGrid({ children, busy }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
		"aria-label": COPY$8.region,
		"aria-busy": busy || void 0,
		className: "grid grid-cols-12 gap-4",
		children
	});
}
/** The tiles while the first answer is on its way. The status line names the state once; the bars are decoration. */
function KpiRowSkeleton() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(KpiGrid, {
		busy: true,
		children: [Object.entries(PLACEMENT).map(([tile, placement]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiSkeleton, { className: placement }, tile)), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "status",
			className: "sr-only",
			children: COPY$8.loading
		})]
	});
}
function MergedPrs({ data, trend }) {
	const copy = COPY$8.mergedPrs;
	const merged = data.kpis.mergedPrs;
	const delivery = merged?.delivery;
	const previous = merged?.previous;
	let body;
	let meta;
	if (delivery === "none") {
		body = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiUnavailable, { children: COVERAGE_PHRASES.noTrackedRepos });
		meta = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
			to: "/sources",
			children: copy.addRepos
		});
	} else if (delivery === "future") body = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiUnavailable, { children: PERIOD_NOT_HAPPENED });
	else if (merged?.value == null) body = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiUnavailable, { children: "—" });
	else {
		const spark = delivery === "syncing" ? null : sparkOf(trend, (bucket) => bucket.prs, "delivery", int$1);
		body = spark ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-wrap items-end justify-between gap-x-2 gap-y-1",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiValue, { children: int$1(merged.value) }), spark]
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiValue, { children: int$1(merged.value) });
		meta = delivery === "syncing" ? copy.syncing : previous?.label === void 0 ? void 0 : previous.outsideLookback || previous.value == null ? copy.outsideLookback(previous.label) : copy.previous(previous.label, previous.value);
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiCard, {
		tone: "delivery",
		label: copy.label,
		scope: deliveryScopeLabel(data.scope),
		meta,
		className: PLACEMENT.merged,
		children: body
	});
}
/** The line under the figure: the PRs that have suggestions only, counted apart from the linked ones (G8_8). */
function linkedMeta(of, suggestedOnly) {
	return of === 0 ? void 0 : COPY$8.linkedPrs.suggestions(suggestedOnly);
}
function LinkedPrs({ data }) {
	const copy = COPY$8.linkedPrs;
	const value = data.kpis.linkedPrs?.value;
	const of = data.kpis.linkedPrs?.of;
	const suggestedOnly = data.kpis.linkedPrs?.suggestedOnly ?? 0;
	const hasFigure = value != null && of != null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiCard, {
		label: copy.label,
		scope: copy.scope,
		meta: hasFigure ? linkedMeta(of, suggestedOnly) : void 0,
		className: PLACEMENT.linked,
		children: hasFigure ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiValue, {
			unit: copy.of(of),
			children: int$1(value)
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiUnavailable, { children: "—" })
	});
}
var PROVIDERS$3 = [
	"codex",
	"claude",
	"antigravity"
];
/** What the ledger says where a provider has no figure: the coverage, in words. */
function noFigure(coverage) {
	switch (coverage) {
		case "none": return COVERAGE_PHRASES.noLocalRecords;
		case "unavailable": return COVERAGE_PHRASES.historyUnavailable;
		case "future": return PERIOD_NOT_HAPPENED;
		default: return COVERAGE_PHRASES.unavailable;
	}
}
/**
* The note under a real figure. The API's `note` is a marker, not display text: "From <date> only" is built here from
* `coveredFrom` (local-api › M7 delta), and a note without its date says nothing rather than something wrong.
*/
function noteFor(note, coveredFrom) {
	if (note === "Cached; recent days missing") return COVERAGE_PHRASES.cachedRecentDaysMissing;
	if (note === "From the last verified read") return COVERAGE_PHRASES.lastVerifiedRead;
	if (note === "From <date> only" && coveredFrom) return COVERAGE_PHRASES.fromDateOnly(formatDayLong(coveredFrom));
}
function entriesOf(tokens, trend) {
	return PROVIDERS$3.flatMap((provider) => {
		const kpi = tokens[provider];
		if (!kpi) return [];
		if (kpi.value == null) return [{
			provider,
			value: null,
			unavailable: provider === "antigravity" && (kpi.coverage === "partial" || kpi.coverage === "stale") ? COPY$8.tokens.antigravityUnavailable : noFigure(kpi.coverage)
		}];
		const note = noteFor(kpi.note, kpi.coveredFrom);
		const spark = sparkOf(trend, (bucket) => bucket.tokens[provider], provider, compact, PROVIDER_NAMES[provider]);
		return [{
			provider,
			value: kpi.value,
			...note ? { note } : {},
			...spark ? { trend: spark } : {}
		}];
	});
}
function LocalTokens({ data, trend }) {
	const copy = COPY$8.tokens;
	const entries = entriesOf(data.kpis.localTokens ?? {}, trend);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiCard, {
		label: copy.label,
		scope: usageScopeLabel(data.scope),
		meta: data.kpis.localTokens?.antigravity ? copy.metaWithAntigravity : copy.meta,
		className: PLACEMENT.tokens,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProviderLedger, { entries })
	});
}
/** Keeps recency order while making sure every distinct provider present in `crew` gets a visible slot. */
function selectCrew(providers, max) {
	if (providers.length <= max) return [...providers];
	const shown = providers.slice(0, max);
	const seen = new Set(shown);
	for (const provider of providers.slice(max)) {
		if (seen.has(provider)) continue;
		const counts = /* @__PURE__ */ new Map();
		for (const item of shown) counts.set(item, (counts.get(item) ?? 0) + 1);
		let replaceAt = -1;
		for (let i = shown.length - 1; i >= 0; i -= 1) if ((counts.get(shown[i]) ?? 0) > 1) {
			replaceAt = i;
			break;
		}
		if (replaceAt === -1) break;
		shown[replaceAt] = provider;
		seen.add(provider);
	}
	return shown;
}
/** One buddy per session (the API sends up to ten), the first few as a small cluster, then "+N" for the rest. Decorative: the count is the figure. */
function CrewRow({ providers, total }) {
	const shown = selectCrew(providers, COPY$8.crewMax);
	const more = total - shown.length;
	if (shown.length === 0) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		"aria-hidden": "true",
		className: "flex min-h-4 flex-wrap items-center gap-1",
		children: [shown.map((provider, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
			kind: provider,
			size: 16
		}, index)), more > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "text-caption text-ink-muted",
			children: ["+", more]
		})]
	});
}
function sessionNoteFor(note) {
	if (note === "From retained Antigravity CLI records") return COPY$8.sessionNote.retainedCli;
	if (note === "From the last verified read") return COPY$8.sessionNote.lastVerifiedRead;
}
function sessionMeta(primary, note) {
	if (!note) return primary;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: "flex flex-col gap-0.5",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: primary }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: note })]
	});
}
function RootSessions({ data }) {
	const copy = COPY$8.rootSessions;
	const roots = data.kpis.rootSessions;
	const upcoming = data.kpis.mergedPrs?.delivery === "future";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiCard, {
		label: copy.label,
		scope: copy.scope,
		meta: roots?.value != null || roots?.unknownRelationship ? sessionMeta(copy.unknown(roots.unknownRelationship ?? 0), sessionNoteFor(roots.note)) : void 0,
		className: PLACEMENT.roots,
		children: roots?.value == null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiUnavailable, { children: upcoming ? PERIOD_NOT_HAPPENED : roots?.unknownRelationship ? "Relationship unavailable" : COVERAGE_PHRASES.noLocalRecords }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiValue, { children: int$1(roots.value) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CrewRow, {
			providers: roots.crew ?? [],
			total: roots.value
		})] })
	});
}
function ChildAgents({ data }) {
	const copy = COPY$8.childAgents;
	const agents = data.kpis.childAgents;
	const upcoming = data.kpis.mergedPrs?.delivery === "future";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiCard, {
		label: copy.label,
		scope: copy.scope,
		meta: agents?.value == null ? void 0 : sessionMeta(copy.split(agents.paseo ?? 0, agents.native ?? 0), sessionNoteFor(agents.note)),
		className: PLACEMENT.children,
		children: agents?.value == null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiUnavailable, { children: upcoming ? PERIOD_NOT_HAPPENED : data.antigravity?.sessions ? "Parentage unavailable" : COVERAGE_PHRASES.noLocalRecords }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiValue, { children: int$1(agents.value) }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CrewRow, {
			providers: agents.crew ?? [],
			total: agents.value
		})] })
	});
}
function Kpis({ data, busy, stale = false, filters }) {
	const series = useKpiTrend(filters);
	const trend = series.data && !series.isPlaceholderData && !stale ? {
		state: "ready",
		buckets: series.data.buckets
	} : series.isPending || series.isPlaceholderData || stale ? { state: "pending" } : { state: "none" };
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(KpiGrid, {
		busy,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MergedPrs, {
				data,
				trend
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LinkedPrs, { data }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(LocalTokens, {
				data,
				trend
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RootSessions, { data }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChildAgents, { data })
		]
	});
}
// src/client/features/overview/Notice.tsx
function Notice$1({ tone, children }) {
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
// src/client/components/AlignedChart/copy.ts
var CHART_COPY = {
	/** The two panels' titles and units. Each panel has its own y-axis; the unit names it. */
	panels: {
		delivery: {
			title: "Merged PRs",
			unit: "count"
		},
		usage: {
			title: "Recorded local tokens",
			unit: "tokens, this machine"
		}
	},
	/** Read after the chart's name when it takes focus. */
	keyboardHelp: "Use the left and right arrow keys to move between periods; press Enter to see its records.",
	/** Said under the heading when Antigravity is drawn: what its segment counts. */
	antigravityNote: "Antigravity tokens are recorded input plus output from retained CLI records. Cache reads are not included.",
	idleReadout: "Hover a bucket, or focus the chart and use the arrow keys, to read its values.",
	hint: "Click a bucket or press Enter to see its records. Merged PRs and tokens have separate axes and are never compared on one scale.",
	switchLabel: "Chart display",
	views: {
		chart: "Chart",
		table: "Table"
	},
	/** The note drawn inside the delivery panel when no repo is tracked. */
	noTrackedRepositories: EMPTY_REPOS.heading,
	/** Said once across a run of buckets that have not happened yet. */
	upcomingCaption: "Upcoming",
	defaultUnavailable: COVERAGE_PHRASES.historyUnavailable,
	legend: {
		label: "Chart key",
		delivery: "Merged PRs",
		tokens: (provider) => `${provider} tokens`,
		unavailable: COVERAGE_PHRASES.historyUnavailable,
		zero: "Zero, covered",
		rail: "Local coverage: complete, partial, none"
	},
	readout: {
		upcoming: "Upcoming, no data yet",
		prs: "Merged PRs",
		noTrackedRepos: "no tracked repos",
		syncing: "still syncing",
		prsSoFar: (prs) => `${prs} so far · still syncing`,
		notAvailable: "not available",
		historyUnavailable: "history unavailable",
		noLocalRecords: "no local records",
		upcomingUsage: "upcoming, no data yet",
		zero: "0 (no recorded activity)",
		tokens: (compactTokens) => `${compactTokens} tokens`,
		partial: "partial coverage",
		stale: "not collected since failed refresh",
		/** Antigravity's stale figures: one conversation can fail its read while others refresh, so nothing says recent days are missing. */
		lastVerifiedRead: "activity from the last verified read"
	},
	table: {
		caption: "as a table",
		scrollerLabel: "Chart values as a table, scrolls sideways",
		period: "Period",
		prs: "Merged PRs",
		tokens: (provider) => `${provider} tokens`,
		coverage: "Local coverage",
		upcoming: "—",
		noTrackedRepos: "n/a",
		syncing: "Syncing",
		prsSyncing: (prs) => `${prs} (syncing)`,
		unavailable: "Unavailable",
		noRecords: "No records",
		notAvailable: "Not available",
		footnote: "* Partial: part of this period is before available history or not yet collected. Select a period to see its records.",
		antigravityFootnote: "* Antigravity figures are the activity from the last verified read of its retained CLI records.",
		coverageWords: {
			ok: "Complete",
			partial: "Partial",
			stale: "Partial",
			unavailable: "Unavailable",
			none: "None",
			future: "Upcoming"
		}
	},
	/** The two states the host can ask for in place of the picture (Overview's chart loading and error, design-to-code). */
	loading: "Loading chart",
	error: {
		title: "Couldn’t build this chart",
		body: "The records are still available. Switch to Table to read the same values, or try again.",
		retry: "Try again"
	}
};
// src/client/components/AlignedChart/ChartSvg.tsx
var url = (id) => `url(#${id})`;
function BucketMarks({ shape, ids }) {
	const { delivery, usage, rail } = shape;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		delivery.kind === "bar" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			...delivery.rect,
			rx: delivery.radius,
			className: "fill-series-delivery"
		}),
		delivery.kind === "zero" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			...delivery.rect,
			className: "fill-ink-muted"
		}),
		usage.kind === "unavailable" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			...usage.rect,
			fill: url(ids.unavailable)
		}),
		usage.kind === "stack" && usage.hatch && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			...usage.hatch,
			fill: url(ids.unavailable)
		}),
		usage.kind === "stack" && usage.segments.map((segment) => segment.provider === "codex" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			...segment.rect,
			"data-provider": "codex",
			className: "fill-series-codex"
		}, segment.provider) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			...segment.rect,
			"data-provider": segment.provider,
			fill: url(segment.provider === "claude" ? ids.claude : ids.antigravity)
		}, segment.provider)),
		usage.kind === "zero" && usage.hatch && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			...usage.hatch,
			fill: url(ids.unavailable)
		}),
		usage.kind === "zero" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			...usage.rect,
			className: "fill-ink-muted"
		}),
		rail.kind === "complete" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			...rail.rect,
			className: "fill-border-strong"
		}),
		rail.kind === "partial" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			...rail.rect,
			fill: url(ids.unavailable),
			className: "stroke-coverage-hatch stroke-[0.75]"
		}),
		rail.kind === "none" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
			...rail.rect,
			className: "fill-surface stroke-border-strong"
		})
	] });
}
function ChartSvg({ layout, ids, label, selectedIndex, cursorIndex, focused, svgRef, onFocus, onBlur, onKeyDown, onClick, onMouseOver, onMouseLeave }) {
	const { width, height, padLeft, padRight } = layout;
	const gridX = {
		x1: padLeft,
		x2: width - padRight
	};
	const panels = [{
		panel: layout.delivery,
		copy: CHART_COPY.panels.delivery
	}, {
		panel: layout.usage,
		copy: CHART_COPY.panels.usage
	}];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		ref: svgRef,
		role: "group",
		"aria-roledescription": "chart",
		"aria-label": label,
		tabIndex: 0,
		width,
		height,
		viewBox: `0 0 ${width} ${height}`,
		className: "block cursor-pointer overflow-visible focus-visible:outline-offset-4",
		onFocus,
		onBlur,
		onKeyDown,
		onClick,
		onMouseOver,
		onMouseLeave,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				"aria-hidden": "true",
				children: panels.map(({ panel, copy }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("text", {
					x: 0,
					y: panel.titleY,
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("tspan", {
						className: "fill-ink font-display text-[12px] font-bold",
						children: copy.title
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tspan", {
						dx: 8,
						className: "fill-ink-muted text-[11px] font-normal",
						children: copy.unit
					})]
				}), panel.ticks.map((tick) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("line", {
					...gridX,
					y1: tick.y,
					y2: tick.y,
					className: tick.baseline ? "stroke-border-strong stroke-1" : "stroke-border stroke-1 [stroke-dasharray:2_4]"
				}), tick.label !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
					x: padLeft - 8,
					y: tick.y + 4,
					textAnchor: "end",
					className: "fill-ink-muted text-[11px]",
					children: tick.label
				})] }, tick.y))] }, copy.title))
			}),
			layout.buckets.map((shape) => {
				const selected = shape.index === selectedIndex;
				const cursor = focused && shape.index === cursorIndex;
				return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
					"data-bucket-index": shape.index,
					"data-selected": selected ? "true" : void 0,
					"aria-current": selected ? "true" : void 0,
					tabIndex: -1,
					className: "group/bk outline-none",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
						...shape.band,
						className: cx(selected ? "fill-selection-surface" : "fill-transparent group-hover/bk:fill-canvas", cursor && "stroke-focus stroke-[1.5] [stroke-dasharray:3_2]")
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BucketMarks, {
						shape,
						ids
					})]
				}, shape.index);
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
				"aria-hidden": "true",
				children: [
					layout.notes.map((note) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("g", {
						"data-note": note.kind,
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
							...note.box,
							rx: 4,
							className: "fill-surface stroke-border"
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
							x: note.x,
							y: note.y,
							textAnchor: "middle",
							className: "fill-ink-muted text-[11px]",
							children: note.text
						})]
					}, note.kind + note.x)),
					layout.upcomingNote && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
						"data-note": "upcoming",
						x: layout.upcomingNote.x,
						y: layout.upcomingNote.y,
						textAnchor: "middle",
						className: "fill-ink-muted text-[11px]",
						children: layout.upcomingNote.text
					}),
					layout.xLabels.map((label) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
						x: label.x,
						y: label.y,
						textAnchor: "middle",
						className: "fill-ink-muted text-[11px]",
						children: label.text
					}, label.index))
				]
			})
		]
	});
}
// src/shared/domain/coverage.ts
/** The one rail value for a bucket, combining the in-scope providers (same rules as the prototype's coverage strip). */
function railCoverage(coverages) {
	if (coverages.length === 0) return "none";
	if (coverages.every((c) => c === "future")) return "future";
	if (coverages.every((c) => c === "unavailable" || c === "none")) return "unavailable";
	if (coverages.some((c) => c !== "ok")) return "partial";
	return "ok";
}
// src/client/components/AlignedChart/model.ts
var PROVIDERS$2 = [
	"codex",
	"claude",
	"antigravity"
];
/**
* The providers a series carries. The API leaves a provider out of `tokens` and `usage` when the provider filter excludes it, so
* a provider is in the chart when any bucket mentions it. A series that mentions none (an empty one) is drawn for Codex and Claude Code, so
* the usage panel is never left without a provider to name.
*/
function providersIn(buckets) {
	const present = PROVIDERS$2.filter((provider) => buckets.some((bucket) => bucket.tokens[provider] !== void 0 || bucket.usage[provider] !== void 0));
	return present.length > 0 ? present : ["codex", "claude"];
}
/**
* One provider's coverage in a bucket. A provider the API gave no coverage for is read from its token count: a number means it
* was collected, no number means there was nothing to collect from.
*/
function providerUsage(bucket, provider) {
	const stated = bucket.usage[provider];
	if (stated !== void 0) return stated;
	return typeof bucket.tokens[provider] === "number" ? "ok" : "none";
}
/** The provider's token count when there is one. A null (or a missing count) is "no number", never 0. */
function providerTokens(bucket, provider) {
	const tokens = bucket.tokens[provider];
	return typeof tokens === "number" ? tokens : null;
}
/** The one coverage value for a bucket's rail: the API's, or the same rule applied to the providers in the chart. */
function railOf(bucket, providers) {
	return bucket.usage.rail ?? railCoverage(providers.map((provider) => providerUsage(bucket, provider)));
}
/** "No local coverage at all": hatched in the usage panel and drawn as an empty outline on the rail. */
var isUncovered = (coverage) => coverage === "unavailable" || coverage === "none";
/** A bucket that starts after today: the chart draws nothing for it and the words say it has not happened yet. */
var isUpcoming = (bucket) => bucket.delivery === "future";
function deliveryOf(bucket) {
	const coverage = bucket.delivery;
	if (coverage === "future") return { kind: "future" };
	if (coverage === "none") return { kind: "none" };
	if (coverage === "syncing") return {
		kind: "syncing",
		prs: bucket.prs
	};
	return bucket.prs === null ? { kind: "unknown" } : {
		kind: "ok",
		prs: bucket.prs
	};
}
/**
* No repo is tracked: some bucket says `none` for delivery and none says it has (or is collecting) merged PRs. The chart then
* says so inside the delivery panel instead of leaving a silent empty one. Upcoming buckets are not evidence either way.
*/
function noTrackedRepos(buckets) {
	const states = buckets.map(deliveryOf);
	return states.some((state) => state.kind === "none") && !states.some((state) => state.kind === "ok" || state.kind === "syncing");
}
// src/client/components/AlignedChart/words.ts
function readoutOf(bucket, providers) {
	if (isUpcoming(bucket)) return {
		title: bucket.label,
		upcoming: true,
		facts: []
	};
	const words = CHART_COPY.readout;
	const delivery = deliveryOf(bucket);
	const facts = [];
	let prs;
	switch (delivery.kind) {
		case "none":
			prs = words.noTrackedRepos;
			break;
		case "syncing":
			prs = delivery.prs ? words.prsSoFar(int$1(delivery.prs)) : words.syncing;
			break;
		case "ok":
			prs = int$1(delivery.prs);
			break;
		default: prs = words.notAvailable;
	}
	facts.push({
		label: words.prs,
		value: prs
	});
	for (const provider of providers) {
		const coverage = providerUsage(bucket, provider);
		const tokens = providerTokens(bucket, provider);
		let value;
		if (coverage === "unavailable") value = words.historyUnavailable;
		else if (coverage === "none") value = words.noLocalRecords;
		else if (coverage === "future") value = words.upcomingUsage;
		else if (tokens === null) value = words.notAvailable;
		else {
			value = tokens === 0 ? words.zero : words.tokens(compact(tokens));
			if (coverage === "partial") value += ` · ${words.partial}`;
			if (coverage === "stale") value += ` · ${provider === "antigravity" ? words.lastVerifiedRead : words.stale}`;
		}
		facts.push({
			label: PROVIDER_NAMES[provider],
			value
		});
	}
	return {
		title: bucket.label,
		upcoming: false,
		facts
	};
}
/** The readout as one sentence for a screen reader: "Mon, Nov 2, 2026. Merged PRs: 3. Codex: 1.2M tokens." */
function readoutText(readout) {
	if (readout.upcoming) return `${readout.title}. ${CHART_COPY.readout.upcoming}.`;
	return [readout.title, ...readout.facts.map((fact) => `${fact.label}: ${fact.value}`)].join(". ").concat(".");
}
/** One table row's cells. A number is written; "—", "n/a", "Unavailable" and "No records" are never a zero. */
function tableRowOf(bucket, providers) {
	const words = CHART_COPY.table;
	const delivery = deliveryOf(bucket);
	let prs;
	switch (delivery.kind) {
		case "future":
			prs = words.upcoming;
			break;
		case "none":
			prs = words.noTrackedRepos;
			break;
		case "syncing":
			prs = delivery.prs ? words.prsSyncing(int$1(delivery.prs)) : words.syncing;
			break;
		case "ok":
			prs = int$1(delivery.prs);
			break;
		default: prs = words.notAvailable;
	}
	const tokens = {
		codex: "",
		claude: "",
		antigravity: ""
	};
	for (const provider of providers) {
		const coverage = providerUsage(bucket, provider);
		const count = providerTokens(bucket, provider);
		if (coverage === "future") tokens[provider] = words.upcoming;
		else if (coverage === "unavailable") tokens[provider] = words.unavailable;
		else if (coverage === "none") tokens[provider] = words.noRecords;
		else if (count === null) tokens[provider] = words.notAvailable;
		else tokens[provider] = int$1(count) + (coverage === "partial" || coverage === "stale" ? " *" : "");
	}
	return {
		prs,
		tokens,
		coverage: words.coverageWords[railOf(bucket, providers)]
	};
}
/**
* Which footnotes the table needs: the generic "Partial" note for a marked Codex or Claude Code figure (a gap in the period),
* and the Antigravity note for a marked Antigravity figure (the retained CLI records), so no figure gets an explanation that
* isn't its own. With nothing marked the generic note still describes the marker.
*/
function tableFootnotes(buckets, providers) {
	const marked = (provider) => buckets.some((bucket) => {
		const coverage = providerUsage(bucket, provider);
		return (coverage === "partial" || coverage === "stale") && providerTokens(bucket, provider) !== null;
	});
	const antigravity = providers.includes("antigravity") && marked("antigravity");
	return {
		generic: providers.some((provider) => provider !== "antigravity" && marked(provider)) || !antigravity,
		antigravity
	};
}
// src/client/components/AlignedChart/ChartTable.tsx
/** The edge cue: a shadow on each side with more to scroll, drawn with background layers (as in DeliveryTable). */
var SCROLL_CUE$2 = [
	"linear-gradient(to right, var(--color-surface), transparent) left center / 24px 100% no-repeat local",
	"linear-gradient(to left, var(--color-surface), transparent) right center / 24px 100% no-repeat local",
	"radial-gradient(farthest-side at 0 50%, var(--scroll-edge), transparent) left center / 10px 100% no-repeat scroll",
	"radial-gradient(farthest-side at 100% 50%, var(--scroll-edge), transparent) right center / 10px 100% no-repeat scroll"
].join(", ");
var TH$2 = "whitespace-nowrap border-b border-border bg-surface px-2.5 py-2 text-left text-caption font-semibold text-ink-muted";
var TD$2 = "whitespace-nowrap border-b border-border px-2.5 py-1.5 align-middle";
var NUMBER = "text-right tabular-nums";
function ChartTable({ title, buckets, providers, selectedIndex, onSelect }) {
	const copy = CHART_COPY.table;
	const rows = buckets.map((bucket) => tableRowOf(bucket, providers));
	const footnotes = tableFootnotes(buckets, providers);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-w-0 flex-col gap-2",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				role: "region",
				"aria-label": copy.scrollerLabel,
				tabIndex: 0,
				className: "overflow-x-auto",
				style: { background: SCROLL_CUE$2 },
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
					className: "w-full border-collapse text-data",
					children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("caption", {
							className: "sr-only",
							children: [
								title,
								", ",
								copy.caption
							]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
								scope: "col",
								className: cx(TH$2, "w-full"),
								children: copy.period
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
								scope: "col",
								className: cx(TH$2, "text-right"),
								children: copy.prs
							}),
							providers.map((provider) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
								scope: "col",
								className: cx(TH$2, "text-right"),
								children: copy.tokens(PROVIDER_NAMES[provider])
							}, provider)),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
								scope: "col",
								className: TH$2,
								children: copy.coverage
							})
						] }) }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", { children: buckets.map((bucket, index) => {
							const row = rows[index];
							const selected = index === selectedIndex;
							return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
								className: cx(selected && "bg-selection-surface"),
								children: [
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
										scope: "row",
										className: cx(TD$2, "text-left font-normal"),
										children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
											type: "button",
											"data-bucket-index": index,
											"aria-current": selected ? "true" : void 0,
											onClick: () => onSelect(index),
											className: "min-h-6 cursor-pointer rounded-sm border-0 bg-transparent px-1.5 py-0.5 text-left font-semibold text-ink hover:bg-sunken",
											children: bucket.label
										})
									}),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: cx(TD$2, NUMBER),
										children: row.prs
									}),
									providers.map((provider) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: cx(TD$2, NUMBER),
										children: row.tokens[provider]
									}, provider)),
									/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
										className: TD$2,
										children: row.coverage
									})
								]
							}, bucket.start);
						}) })
					]
				})
			}),
			footnotes.generic && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: copy.footnote
			}),
			footnotes.antigravity && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: copy.antigravityFootnote
			})
		]
	});
}
// src/client/components/AlignedChart/keys.ts
function isMoveKey(key) {
	return key === "ArrowLeft" || key === "ArrowRight" || key === "Home" || key === "End";
}
/** Enter opens the cursor's bucket, and so does Space, as the prototype did. */
var isSelectKey = (key) => key === "Enter" || key === " ";
/** Where the cursor goes from `from` among `count` buckets. Stays inside 0..count-1. */
function moveCursor(key, from, count) {
	if (count <= 0) return 0;
	const last = count - 1;
	switch (key) {
		case "Home": return 0;
		case "End": return last;
		case "ArrowLeft": return Math.max(0, Math.min(last, from) - 1);
		case "ArrowRight": return Math.min(last, Math.max(0, from) + 1);
	}
}
/**
* Where the cursor starts when the chart takes focus: the selected bucket, else the newest one that has started (the prototype's
* `defaultBucket`), else the first.
*/
function startingCursor(buckets, selectedIndex) {
	if (selectedIndex !== null && selectedIndex >= 0 && selectedIndex < buckets.length) return selectedIndex;
	for (let i = buckets.length - 1; i >= 0; i -= 1) if (buckets[i].delivery !== "future") return i;
	return 0;
}
// src/client/components/AlignedChart/layout.ts
/** The prototype's constants. */
var GEOMETRY = {
	/** 240, not larger: at a 320px window the chart sits in a 256px card body, and a larger minimum would spill out of it. */
	minWidth: 240,
	/** Below this width the chart is drawn tighter: a narrower label column and shorter panels. */
	compactBelow: 480,
	padLeftWide: 52,
	padLeftCompact: 40,
	padRight: 6,
	top: 26,
	panelGap: 44,
	deliveryHeightWide: 92,
	deliveryHeightCompact: 72,
	usageHeightWide: 132,
	usageHeightCompact: 104,
	railGap: 8,
	railHeight: 6,
	maxBarWidth: 28,
	/** Where the width is not known yet (a first render before anything is measured). */
	fallbackWidth: 720,
	/** The notes drawn inside a panel are 20px tall; their width is an estimate of the text at 11px plus padding. */
	noteHeight: 20,
	noteCharWidth: 5.9,
	notePadding: 16,
	/** An x label needs about this much room, so labels are thinned to fit. */
	labelRoom: 64
};
/** The axis maximum for a value: 1, 2, 5 or 10 times a power of ten, so the gridlines fall on round numbers. */
function niceMax(value) {
	if (!(value > 0)) return 1;
	const exponent = 10 ** Math.floor(Math.log10(value));
	const mantissa = value / exponent;
	return (mantissa <= 1 ? 1 : mantissa <= 2 ? 2 : mantissa <= 5 ? 5 : 10) * exponent;
}
var round = (n) => Math.round(n * 100) / 100;
var rect = (x, y, width, height) => ({
	x: round(x),
	y: round(y),
	width: round(width),
	height: round(height)
});
/**
* The count a provider draws in a bucket. Where the rail has no coverage, only a provider with coverage of its own is drawn
* (a recorded Antigravity count beside Codex and Claude Code without records); the rest stays hatched.
*/
var drawnTokens = (bucket, provider, rail) => isUncovered(rail) && isUncovered(providerUsage(bucket, provider)) ? null : providerTokens(bucket, provider);
var estimatedTextWidth = (text) => text.length * GEOMETRY.noteCharWidth + GEOMETRY.notePadding;
/** Where everything goes for these buckets at this pixel width (never narrower than 240). */
function layoutAlignedChart(buckets, width, options = {}) {
	const g = GEOMETRY;
	const providers = [...options.providers ?? providersIn(buckets)];
	const n = buckets.length;
	const W = Math.max(g.minWidth, Math.round(width || g.fallbackWidth));
	const narrow = W < g.compactBelow;
	const padLeft = narrow ? g.padLeftCompact : g.padLeftWide;
	const plotWidth = W - padLeft - g.padRight;
	const aTop = g.top;
	const aH = narrow ? g.deliveryHeightCompact : g.deliveryHeightWide;
	const bTop = aTop + aH + g.panelGap;
	const bH = narrow ? g.usageHeightCompact : g.usageHeightWide;
	const railY = bTop + bH + g.railGap;
	const labelY = railY + g.railHeight + 16;
	const H = labelY + 6;
	const band = plotWidth / Math.max(n, 1);
	const barWidth = Math.max(1, Math.min(band * .68, g.maxBarWidth));
	const deliveries = buckets.map(deliveryOf);
	const rails = buckets.map((bucket) => railOf(bucket, providers));
	let maxPrs = 1;
	let maxStack = 1;
	buckets.forEach((bucket, i) => {
		const delivery = deliveries[i];
		if ((delivery.kind === "ok" || delivery.kind === "syncing") && (delivery.prs ?? 0) > maxPrs) maxPrs = delivery.prs ?? 0;
		const rail = rails[i];
		if (rail === "future") return;
		let stack = 0;
		for (const provider of providers) stack += drawnTokens(bucket, provider, rail) ?? 0;
		if (stack > maxStack) maxStack = stack;
	});
	maxPrs = niceMax(maxPrs);
	maxStack = niceMax(maxStack);
	const panel = (top, height, max, format, labelMiddle, titleY) => ({
		top,
		height,
		titleY,
		max,
		ticks: [
			{
				value: max,
				y: top,
				label: format(max),
				baseline: false
			},
			{
				value: max / 2,
				y: top + height / 2,
				label: labelMiddle ? format(max / 2) : null,
				baseline: false
			},
			{
				value: 0,
				y: top + height,
				label: "0",
				baseline: true
			}
		]
	});
	const shapes = buckets.map((_, i) => {
		const x0 = padLeft + i * band;
		const barX = x0 + (band - barWidth) / 2;
		const delivery = deliveries[i];
		const rail = rails[i];
		const bucket = buckets[i];
		const bandRect = rect(x0, aTop - 6, band, railY + g.railHeight - aTop + 6);
		let deliveryShape = { kind: "empty" };
		const prs = delivery.kind === "ok" || delivery.kind === "syncing" ? delivery.prs : null;
		if (prs !== null && prs > 0) {
			const h = prs / maxPrs * aH;
			deliveryShape = {
				kind: "bar",
				rect: rect(barX, aTop + aH - h, barWidth, h),
				radius: barWidth >= 6 ? 3 : 1
			};
		} else if (delivery.kind === "ok" && prs === 0) deliveryShape = {
			kind: "zero",
			rect: rect(barX, aTop + aH - 1.5, barWidth, 1.5)
		};
		let usageShape = { kind: "empty" };
		let railShape = { kind: "empty" };
		const railRect = rect(x0 + .5, railY, Math.max(band - 1, .5), g.railHeight);
		if (rail === "future") {} else {
			let y = bTop + bH;
			const segments = [];
			let anyNumber = false;
			let total = 0;
			for (const provider of providers) {
				const value = drawnTokens(bucket, provider, rail);
				if (value === null) continue;
				anyNumber = true;
				total += value;
				if (value > 0) {
					const h = value / maxStack * bH;
					y -= h;
					segments.push({
						provider,
						rect: rect(barX, y, barWidth, h),
						value
					});
				}
			}
			const uncovered = isUncovered(rail);
			if (segments.length > 0) usageShape = uncovered ? {
				kind: "stack",
				segments,
				hatch: rect(x0, bTop, band, bH)
			} : {
				kind: "stack",
				segments
			};
			else if (anyNumber && total === 0) {
				const tick = rect(barX, bTop + bH - 1.5, barWidth, 1.5);
				usageShape = uncovered ? {
					kind: "zero",
					rect: tick,
					hatch: rect(x0, bTop, band, bH)
				} : {
					kind: "zero",
					rect: tick
				};
			} else if (uncovered) usageShape = {
				kind: "unavailable",
				rect: rect(x0, bTop, band, bH)
			};
			railShape = uncovered ? {
				kind: "none",
				rect: railRect
			} : {
				kind: rail === "ok" ? "complete" : "partial",
				rect: railRect
			};
		}
		return {
			index: i,
			band: bandRect,
			delivery: deliveryShape,
			usage: usageShape,
			rail: railShape
		};
	});
	const notes = [];
	const unavailableText = options.unavailableText;
	if (unavailableText) {
		const noteWidth = estimatedTextWidth(unavailableText);
		let runStart = -1;
		for (let i = 0; i <= n; i += 1) {
			const inRun = i < n && shapes[i].usage.kind === "unavailable";
			if (inRun && runStart < 0) runStart = i;
			if (!inRun && runStart >= 0) {
				const runWidth = (i - runStart) * band;
				if (runWidth >= noteWidth + 8) {
					const cx = padLeft + runStart * band + runWidth / 2;
					const cy = bTop + bH / 2;
					notes.push({
						kind: "unavailable",
						text: unavailableText,
						box: rect(cx - noteWidth / 2, cy - 11, noteWidth, g.noteHeight),
						x: round(cx),
						y: round(cy + 3)
					});
				}
				runStart = -1;
			}
		}
	}
	if (options.noDeliveryText) {
		const noteWidth = estimatedTextWidth(options.noDeliveryText);
		const cx = padLeft + plotWidth / 2;
		const cy = aTop + aH / 2;
		notes.push({
			kind: "no-delivery",
			text: options.noDeliveryText,
			box: rect(cx - noteWidth / 2, cy - 11, noteWidth, g.noteHeight),
			x: round(cx),
			y: round(cy + 3)
		});
	}
	let upcomingNote = null;
	if (options.upcomingText) {
		let best = {
			start: -1,
			length: 0
		};
		let runStart = -1;
		for (let i = 0; i <= n; i += 1) {
			const upcoming = i < n && rails[i] === "future" && buckets[i].delivery === "future";
			if (upcoming && runStart < 0) runStart = i;
			if (!upcoming && runStart >= 0) {
				if (i - runStart > best.length) best = {
					start: runStart,
					length: i - runStart
				};
				runStart = -1;
			}
		}
		if (best.start >= 0 && best.length * band >= estimatedTextWidth(options.upcomingText) + 8) upcomingNote = {
			text: options.upcomingText,
			x: round(padLeft + best.start * band + best.length * band / 2),
			y: round(bTop + bH / 2 + 3)
		};
	}
	const maxLabels = Math.max(3, Math.floor(plotWidth / g.labelRoom));
	const step = Math.max(1, Math.ceil(n / maxLabels));
	const xLabels = [];
	for (let i = 0; i < n; i += step) {
		const bucket = buckets[i];
		xLabels.push({
			index: i,
			x: round(padLeft + i * band + band / 2),
			y: labelY,
			text: bucket.short,
			upcoming: bucket.delivery === "future" && rails[i] === "future"
		});
	}
	return {
		width: W,
		height: H,
		providers,
		padLeft,
		padRight: g.padRight,
		plotWidth: round(plotWidth),
		band: round(band),
		barWidth: round(barWidth),
		delivery: panel(aTop, aH, maxPrs, String, maxPrs % 2 === 0, 12),
		usage: panel(bTop, bH, maxStack, compact, true, bTop - 14),
		railY,
		railHeight: g.railHeight,
		labelY,
		buckets: shapes,
		notes,
		xLabels,
		upcomingNote
	};
}
// src/client/components/AlignedChart/Legend.tsx
/** An id fit for `url(#…)` from React's `useId`, whose punctuation differs between versions. */
function patternIds(id) {
	const safe = id.replace(/[^a-zA-Z0-9_-]/g, "");
	return {
		claude: `ac-${safe}-claude`,
		antigravity: `ac-${safe}-antigravity`,
		unavailable: `ac-${safe}-unavailable`
	};
}
/**
* The patterns, in a zero-size SVG that stays in layout: a pattern inside `display: none` is not drawn by every browser, and
* the table view still shows the key.
*/
function PatternDefs({ ids, antigravity }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
		width: 0,
		height: 0,
		"aria-hidden": "true",
		focusable: "false",
		className: "pointer-events-none absolute size-0 overflow-hidden",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("defs", { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("pattern", {
				id: ids.claude,
				width: "5",
				height: "5",
				patternUnits: "userSpaceOnUse",
				patternTransform: "rotate(45)",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
					className: "fill-series-claude",
					width: "5",
					height: "5"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
					className: "fill-hatch-light",
					width: "1.4",
					height: "5"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("pattern", {
				id: ids.unavailable,
				width: "5",
				height: "5",
				patternUnits: "userSpaceOnUse",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
					className: "fill-sunken",
					width: "5",
					height: "5"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
					className: "fill-coverage-hatch",
					cx: "2.5",
					cy: "2.5",
					r: "1.2"
				})]
			}),
			antigravity && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("pattern", {
				id: ids.antigravity,
				width: "5",
				height: "5",
				patternUnits: "userSpaceOnUse",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
					className: "fill-action",
					width: "5",
					height: "5"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
					className: "fill-selection-surface",
					x: "3.6",
					width: "1.4",
					height: "5"
				})]
			})
		] })
	});
}
/** A 14×10 swatch. Decorative: the words beside it carry the meaning, so colour never does alone. */
function Swatch({ kind, ids }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		viewBox: "0 0 14 10",
		"aria-hidden": "true",
		focusable: "false",
		className: "h-2.5 w-3.5 shrink-0",
		children: [
			kind === "delivery" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				className: "fill-series-delivery",
				width: "14",
				height: "10",
				rx: "1"
			}),
			kind === "codex" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				className: "fill-series-codex",
				width: "14",
				height: "10",
				rx: "1"
			}),
			kind === "claude" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				fill: `url(#${ids.claude})`,
				width: "14",
				height: "10",
				rx: "1"
			}),
			kind === "antigravity" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				fill: `url(#${ids.antigravity})`,
				width: "14",
				height: "10",
				rx: "1"
			}),
			kind === "unavailable" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				fill: `url(#${ids.unavailable})`,
				width: "14",
				height: "10"
			}),
			kind === "zero" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				className: "fill-ink-muted",
				y: "8",
				width: "14",
				height: "1.5"
			}),
			kind === "rail-complete" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				className: "fill-border-strong",
				y: "3",
				width: "14",
				height: "5"
			}),
			kind === "rail-partial" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				className: "stroke-coverage-hatch stroke-[0.75]",
				fill: `url(#${ids.unavailable})`,
				y: "3",
				width: "14",
				height: "5"
			}),
			kind === "rail-none" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
				className: "fill-surface stroke-border-strong",
				x: "0.5",
				y: "3",
				width: "13",
				height: "5"
			})
		]
	});
}
function Item({ children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
		className: "inline-flex items-center gap-1.5",
		children
	});
}
/** What each mark means. Only the providers in the chart are listed. */
function Legend({ providers, ids }) {
	const key = CHART_COPY.legend;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
		"aria-label": key.label,
		className: "m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-caption text-ink-muted",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Item, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Swatch, {
				kind: "delivery",
				ids
			}), key.delivery] }),
			providers.map((provider) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Item, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Swatch, {
				kind: provider,
				ids
			}), key.tokens(PROVIDER_NAMES[provider])] }, provider)),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Item, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Swatch, {
				kind: "unavailable",
				ids
			}), key.unavailable] }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Item, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Swatch, {
				kind: "zero",
				ids
			}), key.zero] }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Item, { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Swatch, {
					kind: "rail-complete",
					ids
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Swatch, {
					kind: "rail-partial",
					ids
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Swatch, {
					kind: "rail-none",
					ids
				}),
				key.rail
			] })
		]
	});
}
// src/client/components/AlignedChart/AlignedChart.tsx
/** The bucket a DOM event came from, by the `data-bucket-index` its column or table button carries. */
function bucketIndexOf(target) {
	if (!(target instanceof Element)) return null;
	const value = target.closest("[data-bucket-index]")?.getAttribute("data-bucket-index");
	return value == null ? null : Number(value);
}
function AlignedChart({ buckets, selectedIndex, onSelect, title, scope, headingLevel = 2, providers: providerProp, unavailableText, state = "ready", onRetry, className }) {
	const headingId = (0, import_react.useId)();
	const ids = patternIds((0, import_react.useId)());
	const count = buckets.length;
	const providers = (0, import_react.useMemo)(() => providerProp ?? providersIn(buckets), [providerProp, buckets]);
	const [view, setView] = (0, import_react.useState)("chart");
	const [cursor, setCursor] = (0, import_react.useState)(null);
	const [hover, setHover] = (0, import_react.useState)(null);
	const [focused, setFocused] = (0, import_react.useState)(false);
	const [announcement, setAnnouncement] = (0, import_react.useState)("");
	const inRange = (index) => index !== null && index >= 0 && index < count ? index : null;
	const selected = inRange(selectedIndex);
	const cursorAt = inRange(cursor);
	const hoverAt = inRange(hover);
	const showChart = view === "chart" && state === "ready";
	const host = (0, import_react.useRef)(null);
	const [width, setWidth] = (0, import_react.useState)(0);
	(0, import_react.useLayoutEffect)(() => {
		const element = host.current;
		if (!element) return;
		const measure = () => setWidth(Math.floor(element.clientWidth));
		measure();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [showChart]);
	const layout = (0, import_react.useMemo)(() => layoutAlignedChart(buckets, width, {
		providers,
		unavailableText: unavailableText ?? CHART_COPY.defaultUnavailable,
		upcomingText: CHART_COPY.upcomingCaption,
		...noTrackedRepos(buckets) ? { noDeliveryText: CHART_COPY.noTrackedRepositories } : {}
	}), [
		buckets,
		width,
		providers,
		unavailableText
	]);
	const svg = (0, import_react.useRef)(null);
	const focusBucket = (0, import_react.useCallback)((index) => {
		svg.current?.querySelector(`[data-bucket-index="${index}"]`)?.focus();
	}, []);
	const announce = (index) => setAnnouncement(readoutText(readoutOf(buckets[index], providers)));
	const onFocus = (event) => {
		setFocused(true);
		if (count === 0) return;
		const at = inRange(bucketIndexOf(event.target)) ?? cursorAt ?? startingCursor(buckets, selected);
		setCursor(at);
		announce(at);
	};
	const onBlur = (event) => {
		if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
		setFocused(false);
		setCursor(null);
		setAnnouncement("");
	};
	const onKeyDown = (event) => {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || count === 0) return;
		const from = cursorAt ?? startingCursor(buckets, selected);
		if (isMoveKey(event.key)) {
			event.preventDefault();
			const next = moveCursor(event.key, from, count);
			setCursor(next);
			announce(next);
			if (event.target !== event.currentTarget) focusBucket(next);
		} else if (isSelectKey(event.key)) {
			event.preventDefault();
			setCursor(from);
			onSelect(from);
		}
	};
	const onClick = (event) => {
		const index = inRange(bucketIndexOf(event.target));
		if (index === null) return;
		setCursor(index);
		onSelect(index);
	};
	const onMouseOver = (event) => {
		const index = bucketIndexOf(event.target);
		if (index !== null) setHover(index);
	};
	const reading = hoverAt ?? cursorAt ?? selected;
	const readout = reading === null ? null : readoutOf(buckets[reading], providers);
	const Heading = headingLevel === 3 ? "h3" : "h2";
	const label = [
		title,
		scope,
		CHART_COPY.keyboardHelp
	].filter(Boolean).join(". ");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: cx("flex min-w-0 flex-col gap-3", className),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PatternDefs, {
				ids,
				antigravity: providers.includes("antigravity")
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Heading, {
					id: headingId,
					className: "font-display text-title-section text-ink",
					children: title
				}),
				scope && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScopeLine, { children: scope }),
				providers.includes("antigravity") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-caption text-ink-muted",
					children: CHART_COPY.antigravityNote
				})
			] }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center justify-between gap-x-4 gap-y-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Legend, {
					providers,
					ids
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(SegmentedControl, {
					label: CHART_COPY.switchLabel,
					value: view,
					onChange: (next) => {
						if (next === "chart" || next === "table") {
							setView(next);
							setHover(null);
						}
					},
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SegmentedControlItem, {
						value: "chart",
						label: CHART_COPY.views.chart
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SegmentedControlItem, {
						value: "table",
						label: CHART_COPY.views.table
					})]
				})]
			}),
			view === "table" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartTable, {
				title,
				buckets,
				providers,
				selectedIndex: selected,
				onSelect
			}) : state === "loading" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				"aria-hidden": "true",
				className: "h-[220px] w-full animate-pulse rounded-sm bg-sunken"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "sr-only",
				children: CHART_COPY.loading
			})] }) : state === "error" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				role: "status",
				className: "flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border-strong p-6 text-center",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "font-semibold text-ink",
						children: CHART_COPY.error.title
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "max-w-[44ch] text-ink-muted",
						children: CHART_COPY.error.body
					}),
					onRetry && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: CHART_COPY.error.retry,
						variant: "secondary",
						onClick: onRetry
					})
				]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex min-h-[22px] flex-wrap items-baseline gap-x-4 gap-y-0.5 text-data text-ink",
					children: readout === null ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-ink-muted",
						children: CHART_COPY.idleReadout
					}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "font-bold",
						children: readout.title
					}), readout.upcoming ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "text-ink-muted",
						children: CHART_COPY.readout.upcoming
					}) : readout.facts.map((fact) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
						fact.label,
						": ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
							className: "font-bold",
							children: fact.value
						})
					] }, fact.label))] })
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					ref: host,
					className: "w-full min-w-0",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChartSvg, {
						layout,
						ids,
						label,
						selectedIndex: selected,
						cursorIndex: cursorAt,
						focused,
						svgRef: svg,
						onFocus,
						onBlur,
						onKeyDown,
						onClick,
						onMouseOver,
						onMouseLeave: () => setHover(null)
					})
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-caption text-ink-muted",
					children: CHART_COPY.hint
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "status",
					className: "sr-only",
					children: announcement
				})
			] })
		]
	});
}
// src/client/lib/recordsDrawer.tsx
function bucketRef(chart, bucket, index) {
	return {
		chart,
		index,
		start: bucket.start,
		end: bucket.end,
		label: bucket.label
	};
}
var RecordsDrawerContext = (0, import_react.createContext)(null);
function RecordsDrawerProvider({ children }) {
	const [bucket, setBucket] = (0, import_react.useState)(null);
	const { pathname } = useLocation();
	const [seenPathname, setSeenPathname] = (0, import_react.useState)(pathname);
	if (seenPathname !== pathname) {
		setSeenPathname(pathname);
		setBucket(null);
	}
	const returnFocus = (0, import_react.useRef)(null);
	const restoreOnClose = (0, import_react.useRef)(false);
	const open = (0, import_react.useCallback)((next, options) => {
		if (returnFocus.current === null || options?.returnFocus) {
			const opener = typeof document === "undefined" ? null : document.activeElement;
			returnFocus.current = options?.returnFocus ?? (() => {
				if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
			});
		}
		restoreOnClose.current = false;
		setBucket(next);
	}, []);
	const close = (0, import_react.useCallback)((options) => {
		restoreOnClose.current = options?.restoreFocus ?? true;
		setBucket(null);
	}, []);
	(0, import_react.useEffect)(() => {
		if (bucket !== null) return;
		const restore = restoreOnClose.current ? returnFocus.current : null;
		restoreOnClose.current = false;
		returnFocus.current = null;
		restore?.();
	}, [bucket]);
	const api = (0, import_react.useMemo)(() => ({
		bucket,
		isOpen: bucket !== null,
		open,
		close
	}), [
		bucket,
		open,
		close
	]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RecordsDrawerContext.Provider, {
		value: api,
		children
	});
}
function useRecordsDrawer() {
	const api = (0, import_react.useContext)(RecordsDrawerContext);
	if (api === null) throw new Error("useRecordsDrawer must be used inside RecordsDrawerProvider (ShellLayout mounts it).");
	return api;
}
/**
* Where "Open in Delivery" and "Open in Usage" go: the target page with the bucket's own dates as its range and every other
* filter as it was. A date moves only where the API would refuse it (`clampRange`, the same rule the URL codec applies when the page
* reads its address): a start before the 12-month lookback goes to the lookback start, and an end later than the end of the current
* week or month goes to that end. A week that runs to Sunday, a month that runs to its last day, and a day that has not happened
* yet but is still this week or month keep their dates; the page says in words what has not happened. The new range takes the
* default grouping for its length, as the prototype's drill does.
*/
function bucketDrillUrl(target, bucket, filters, ctx) {
	const next = applyChange(filters, { range: clampRange(bucket, ctx) }, ctx);
	return `/${target}${searchFor("", next, ctx)}`;
}
// src/client/features/overview/OverviewChart.tsx
var NONE = [];
function OverviewChart({ filters }) {
	const series = useSeries(filters);
	const drawer = useRecordsDrawer();
	const card = (0, import_react.useRef)(null);
	const buckets = series.data?.buckets ?? NONE;
	const open = drawer.bucket?.chart === "overview" ? drawer.bucket : null;
	const selectedIndex = open !== null && buckets[open.index]?.start === open.start ? open.index : null;
	const select = (index) => {
		const bucket = buckets[index];
		if (!bucket) return;
		drawer.open(bucketRef("overview", bucket, index), { returnFocus: () => card.current?.querySelector(`[data-bucket-index="${index}"]`)?.focus() });
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		ref: card,
		"aria-busy": series.isFetching || void 0,
		className: "flex h-full min-w-0 flex-col rounded-md border border-border bg-surface p-4 shadow-card",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AlignedChart, {
			buckets,
			selectedIndex,
			onSelect: select,
			title: OVERVIEW_COPY.chart.title,
			scope: `PRs: ${deliveryScopeLabel(filters)} · Tokens: ${usageScopeLabel(filters)}`,
			unavailableText: series.data?.unavailableText ?? null,
			state: series.isPending ? "loading" : series.isError && !series.data ? "error" : "ready",
			onRetry: () => void series.refetch()
		})
	});
}
// src/client/components/CrewArt.tsx
var Z = {
	className: "fill-ink-muted font-display",
	fontSize: 11,
	fontWeight: 700
};
function CrewArt({ mood = "awake", className }) {
	const buddyMood = mood === "sleep" ? "sleep" : mood === "dizzy" ? "dizzy" : "awake";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
		className: cx("block", className),
		width: 132,
		height: 64,
		viewBox: "0 0 132 64",
		"aria-hidden": "true",
		focusable: "false",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
				className: "fill-sunken",
				cx: "35",
				cy: "59",
				rx: "19",
				ry: "3"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
				className: "fill-sunken",
				cx: "77",
				cy: "59",
				rx: "17",
				ry: "3"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				transform: "translate(14 16) scale(2.1)",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BuddyShapes, {
					kind: "codex",
					mood: buddyMood
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
				transform: "translate(56 20) scale(2)",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BuddyShapes, {
					kind: "claude",
					mood: buddyMood === "dizzy" ? "awake" : buddyMood
				})
			}),
			mood === "sleep" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
				...Z,
				x: "100",
				y: "26",
				children: "z"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
				...Z,
				x: "110",
				y: "15",
				children: "z"
			})] }),
			mood === "search" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ellipse", {
					className: "fill-sunken",
					cx: "112",
					cy: "59",
					rx: "11",
					ry: "2.5"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
					transform: "translate(99 32) scale(1.3)",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BuddyShapes, { kind: "unknown" })
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
					...Z,
					x: "108",
					y: "26",
					children: "?"
				})
			] }),
			mood === "awake" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-sunshine",
				d: "M112 12l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
				className: "fill-sunshine",
				d: "M101 30l1.2 3 3 1.2-3 1.2-1.2 3-1.2-3-3-1.2 3-1.2z"
			})] })
		]
	});
}
// src/client/features/overview/Panels.tsx
/**
* A card frame with its real title and quiet bars where the content goes. The bars breathe (opacity), and hold still for a
* reader who asked for less motion; the status line says what is loading, once.
*/
function CardSkeleton({ title, loading }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-label": title,
		"aria-busy": "true",
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "font-display text-title-section text-ink",
				children: title
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				"aria-hidden": "true",
				className: "flex flex-col gap-2.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-3 w-4/5 rounded-sm bg-sunken motion-safe:animate-pulse" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-3 w-3/5 rounded-sm bg-sunken motion-safe:animate-pulse" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-3 w-2/3 rounded-sm bg-sunken motion-safe:animate-pulse" })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "sr-only",
				children: loading
			})
		]
	});
}
/** The overview could not be read at all. Try again is the one way forward, and sits where the figures would be. */
function OverviewFailed({ onRetry }) {
	const copy = OVERVIEW_COPY.failed;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "alert",
		className: "flex flex-col items-start gap-2 rounded-md border border-dashed border-border-strong bg-surface p-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "font-semibold text-ink",
				children: copy.title
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "max-w-[60ch] text-copy text-ink-muted",
				children: copy.body
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: copy.retry,
				variant: "secondary",
				onClick: onRetry,
				className: "max-[719px]:min-h-11"
			})
		]
	});
}
/** A true zero: every source was collecting and nothing happened. Said warmly, and plainly not "missing data". */
function QuietOne() {
	const copy = OVERVIEW_COPY.quiet;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "status",
		className: "flex items-center gap-4 rounded-md border border-dashed border-border-strong bg-surface px-4 py-3 max-[719px]:flex-col max-[719px]:items-start",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CrewArt, { mood: "sleep" }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "max-w-[62ch] text-copy text-ink-muted",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("strong", {
				className: "mb-0.5 block font-display text-title-section font-semibold text-ink",
				children: copy.heading
			}), copy.body]
		})]
	});
}
// src/client/components/DeliveryTable.tsx
var PR_COPY = {
	columns: {
		pr: "Pull request",
		merged: "Merged",
		author: "Author",
		mergedBy: "Merged by",
		linked: "Linked sessions",
		basis: "Link basis"
	},
	/** The table's name. The phone list carries the same words. */
	caption: "Merged pull requests with linked sessions and link basis",
	/** The table scrolls sideways by itself when its columns do not fit; the region is how a keyboard reaches it. */
	scrollerLabel: "Pull request table, scrolls sideways",
	/** Who did it, when it was you. */
	you: "You",
	/** A login GitHub did not record. */
	nobody: "—",
	opensGithub: "(opens GitHub)",
	none: "None",
	suggested: (n) => `${n} suggested`,
	showEvidence: (title) => `Show link evidence for ${title}`,
	hideEvidence: (title) => `Hide link evidence for ${title}`
};
/** The edge cue (ported from app.css `.table-wrap`): a shadow on each side with more to scroll, drawn with background layers. */
var SCROLL_CUE$1 = [
	"linear-gradient(to right, var(--color-surface), transparent) left center / 24px 100% no-repeat local",
	"linear-gradient(to left, var(--color-surface), transparent) right center / 24px 100% no-repeat local",
	"radial-gradient(farthest-side at 0 50%, var(--scroll-edge), transparent) left center / 10px 100% no-repeat scroll",
	"radial-gradient(farthest-side at 100% 50%, var(--scroll-edge), transparent) right center / 10px 100% no-repeat scroll"
].join(", ");
var TH$1 = "whitespace-nowrap border-b border-border bg-surface px-2.5 py-2 text-left text-caption font-semibold text-ink-muted";
var TD$1 = "border-b border-border px-2.5 py-2.5 align-top group-hover/row:bg-row-hover";
/** The Pull request column keeps room for a title however narrow the rest gets. */
var FIRST = "min-w-64";
/** The id of a PR's evidence panel, which its toggle names with `aria-controls` while it is open. */
var evidenceId = (pr) => `pr-evidence-${pr.id}`;
/**
* Whether `value` is a login of the connected account (GitHub compares logins without case). Merge, unlike authorship, is not
* answered by the API, so this is the one place the client works it out.
*/
var isLogin = (value, login) => value !== null && login !== null && value.toLowerCase() === login.toLowerCase();
/** "You", the login, or "—". */
function personLabel(value, mine) {
	return mine ? PR_COPY.you : value ?? PR_COPY.nobody;
}
/**
* The address to open, or null when it is not a web address. The API says `url` is a URL, which includes `javascript:`; a
* link is drawn only for http(s), so a PR's address can never run script when it is clicked.
*/
function safeHref(url) {
	try {
		const { protocol } = new URL(url);
		return protocol === "https:" || protocol === "http:" ? url : null;
	} catch {
		return null;
	}
}
/**
* Puts focus back on a PR's row toggle, in the table row or the phone card: where focus goes after an evidence action and after its
* Undo (the panel's own buttons may be gone by then, and a keyboard user must not be dropped at the top of the page).
*/
function focusRowToggle(prId) {
	document.querySelector(`[data-pr-id="${CSS.escape(prId)}"] button[aria-expanded]`)?.focus();
}
/**
* The chevron that opens and closes a PR's evidence. 24px as designed on a desktop; on a phone a pseudo-element grows the hit
* area to 44px without moving anything (design-to-code "Touch targets"). Named by what it does and which PR it belongs to.
*/
function RowToggle({ open, label, controls, onToggle }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		"aria-expanded": open,
		"aria-controls": controls,
		"aria-label": label,
		onClick: onToggle,
		className: "relative inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-pill border-0 bg-transparent p-0 text-ink-muted before:absolute before:-inset-2.5 before:content-[''] hover:bg-sunken hover:text-ink min-[720px]:before:hidden",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
			name: "chevronRight",
			className: cx("transition-transform duration-(--dur-popover) ease-crew-out motion-reduce:transition-none", open && "rotate-90")
		})
	});
}
/**
* The title (a link to GitHub when the address is a web one, text otherwise) and, under it, `owner/name #number`. The title is
* only ever a React text child, so whatever it contains is shown as written and never read as markup.
*/
function PrTitle({ pr }) {
	const href = safeHref(pr.url);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "min-w-0",
		children: [href ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("a", {
			href,
			target: "_blank",
			rel: "noopener noreferrer",
			className: "font-semibold text-ink no-underline [overflow-wrap:anywhere] hover:text-action hover:underline",
			children: [
				pr.title,
				"\xA0",
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
					name: "external",
					size: 12,
					className: "inline-block align-[-1px] text-ink-muted"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "sr-only",
					children: [" ", PR_COPY.opensGithub]
				})
			]
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "font-semibold text-ink [overflow-wrap:anywhere]",
			children: pr.title
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "text-caption text-ink-muted [overflow-wrap:anywhere]",
			children: [
				pr.repo,
				" #",
				pr.number
			]
		})]
	});
}
/** "Nov 2, 10:52 AM" in the report timezone, with the exact instant for machines. */
function MergedAt({ pr, timeZone }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("time", {
		dateTime: pr.mergedAt,
		children: formatStarted(pr.mergedAt, timeZone)
	});
}
/**
* The providers behind the confirmed links and how many sessions that is, or how many are only suggested, or "None". Until the
* link engine (M8) every PR says None.
*/
function LinkedSessions({ pr }) {
	const { linkedSessionCount: linked, suggestedCount: suggested, providers } = pr;
	if (linked > 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "flex flex-wrap gap-x-2 gap-y-0.5",
		children: providers.map((provider) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "inline-flex items-center gap-1 whitespace-nowrap",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
				kind: provider,
				size: 13
			}), PROVIDER_NAMES[provider]]
		}, provider))
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: "block text-caption text-ink-muted",
		children: [count(linked, "session"), suggested > 0 && ` · +${suggested} suggested`]
	})] });
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "text-caption text-ink-muted",
		children: suggested > 0 ? PR_COPY.suggested(suggested) : PR_COPY.none
	});
}
function DeliveryTable({ items, timeZone, login, isOpen, onToggle, renderEvidence }) {
	const columns = PR_COPY.columns;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		role: "region",
		"aria-label": PR_COPY.scrollerLabel,
		tabIndex: 0,
		className: "-mx-4 overflow-x-auto px-4",
		style: { background: SCROLL_CUE$1 },
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
			className: "w-full border-collapse text-data",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("caption", {
					className: "sr-only",
					children: PR_COPY.caption
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: cx(TH$1, FIRST, "w-full"),
						children: columns.pr
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: TH$1,
						children: columns.merged
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: TH$1,
						children: columns.author
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: TH$1,
						children: columns.mergedBy
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: TH$1,
						children: columns.linked
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: TH$1,
						children: columns.basis
					})
				] }) }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
					className: "last:[&>tr:last-child>td]:border-b-0",
					children: items.map((pr) => {
						const open = isOpen(pr.id);
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_react.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", {
							className: "group/row",
							"data-pr-id": pr.id,
							children: [
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									className: cx(TD$1, FIRST),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
										className: "flex items-start gap-1.5",
										children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RowToggle, {
											open,
											label: (open ? PR_COPY.hideEvidence : PR_COPY.showEvidence)(pr.title),
											controls: open ? evidenceId(pr) : void 0,
											onToggle: () => onToggle(pr.id)
										}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PrTitle, { pr })]
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									className: cx(TD$1, "whitespace-nowrap"),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(MergedAt, {
										pr,
										timeZone
									})
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									className: cx(TD$1, "whitespace-nowrap"),
									children: personLabel(pr.author, pr.authoredByMe)
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									className: cx(TD$1, "whitespace-nowrap"),
									children: personLabel(pr.mergedBy, isLogin(pr.mergedBy, login))
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									className: cx(TD$1, "whitespace-nowrap"),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LinkedSessions, { pr })
								}),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
									className: cx(TD$1, "whitespace-nowrap"),
									children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LinkBadge, { kind: pr.linkClass })
								})
							]
						}), open && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("tr", {
							id: evidenceId(pr),
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
								colSpan: 6,
								className: "border-b border-border bg-canvas py-3 pr-3 pl-11",
								children: renderEvidence(pr)
							})
						})] }, pr.id);
					})
				})
			]
		})
	});
}
// src/client/features/overview/RecentMerged.tsx
var COPY$7 = OVERVIEW_COPY.recent;
/** React Router's Link under the `href` name Astryx's Button passes to a custom link component. */
function RouterLink$1({ href, ...rest }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
		to: href,
		...rest
	});
}
/** The state when no repository is tracked: the way forward is to add one. The primary action is on the right of its group. */
function EmptyRepos() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col items-start gap-2 rounded-md border border-dashed border-border-strong bg-surface p-6",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CrewArt, { mood: "search" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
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
				as: RouterLink$1,
				size: "sm",
				variant: "primary",
				className: "max-[719px]:min-h-11"
			})
		]
	});
}
function RecentMerged({ data, timeZone, deliverySearch }) {
	const delivery = data.kpis.mergedPrs?.delivery;
	const prs = data.recentPrs;
	if (delivery === "none") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EmptyRepos, {});
	if (prs.length === 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-copy text-ink-muted",
		children: delivery === "future" ? PERIOD_NOT_HAPPENED : delivery === "syncing" ? COPY$7.syncing : COPY$7.none(data.scope.author === "mine")
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		className: "m-0 flex list-none flex-col p-0",
		children: prs.map((pr) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
			className: "flex items-start justify-between gap-3 border-b border-border py-2.5 first:pt-0 last:border-b-0",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-col gap-0.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PrTitle, { pr }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "text-caption text-ink-muted",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MergedAt, {
						pr,
						timeZone
					}), !pr.authoredByMe && pr.author ? ` · ${COPY$7.by(pr.author)}` : ""]
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LinkBadge, {
				kind: pr.linkClass,
				className: "shrink-0"
			})]
		}, pr.id))
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-wrap items-center justify-between gap-x-3 gap-y-1",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "text-caption text-ink-muted",
			children: COPY$7.merged(data.periodMergedCount ?? prs.length)
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
			to: {
				pathname: "/delivery",
				search: deliverySearch
			},
			className: "relative before:absolute before:inset-x-0 before:-inset-y-3 before:content-[''] min-[720px]:before:hidden",
			children: COPY$7.viewAll
		})]
	})] });
}
// src/client/features/overview/RepoTable.tsx
var COPY$6 = OVERVIEW_COPY.repos;
/** Below this width the rows are cards. The same 640px as Delivery and Usage. */
var PHONE_QUERY = "(max-width: 639px)";
/** The edge cue (ported from app.css `.table-wrap`): a shadow on each side with more to scroll, drawn with background layers. */
var SCROLL_CUE = [
	"linear-gradient(to right, var(--color-surface), transparent) left center / 24px 100% no-repeat local",
	"linear-gradient(to left, var(--color-surface), transparent) right center / 24px 100% no-repeat local",
	"radial-gradient(farthest-side at 0 50%, var(--scroll-edge), transparent) left center / 10px 100% no-repeat scroll",
	"radial-gradient(farthest-side at 100% 50%, var(--scroll-edge), transparent) right center / 10px 100% no-repeat scroll"
].join(", ");
var TH = "border-b border-border bg-surface px-2.5 py-2 text-caption font-semibold text-ink-muted";
var TD = "border-b border-border px-2.5 py-2.5 align-top";
var NUM = "whitespace-nowrap text-right tabular-nums";
/** A provider's cell where the API has no number: the coverage, in words. A null is never a 0. */
function missing(coverage) {
	if (coverage === "none") return COPY$6.noRecords;
	if (coverage === "unavailable") return COPY$6.unavailable;
	return COPY$6.notCollected;
}
var isGroup = (row) => row.group === "untracked" || row.group === "unknown";
/**
* The order of the D7 prototype's table, which lists the repos it can read first and one GitHub no longer grants after them: here
* the readable tracked repos with the most merged PRs first (a tie by name), then a repo GitHub no longer grants, then the
* usage-only groups in the order the API sends them. The API's own order is by repo name, which put the lost repo on top.
*/
function inReviewOrder(rows) {
	const lost = (row) => row.accessState === "inaccessible";
	return [...rows.filter((row) => !isGroup(row)).sort((a, b) => Number(lost(a)) - Number(lost(b)) || (b.mergedPrs ?? 0) - (a.mergedPrs ?? 0) || (a.repo ?? "").localeCompare(b.repo ?? "")), ...rows.filter(isGroup)];
}
function modelRows(rows, coverage) {
	return inReviewOrder(rows).map((row, index) => {
		const usageOnly = row.group === "untracked" || row.group === "unknown";
		const tokenText = (provider) => {
			const value = row.tokens?.[provider];
			return value == null ? missing(coverage[provider]) : compact(value);
		};
		return {
			key: row.repo ?? `${row.group ?? "group"}-${index}`,
			label: usageOnly ? row.group === "untracked" ? COPY$6.untracked : COPY$6.unknown : row.repo ?? "—",
			usageOnly,
			inaccessible: row.accessState === "inaccessible",
			merged: usageOnly ? COPY$6.notApplicable : row.mergedPrs == null ? COPY$6.notCollected : int$1(row.mergedPrs),
			linked: usageOnly ? COPY$6.notApplicable : row.linkedPrs == null ? COPY$6.notCollected : int$1(row.linkedPrs),
			tokens: {
				codex: tokenText("codex"),
				claude: tokenText("claude"),
				antigravity: tokenText("antigravity")
			},
			roots: int$1(row.rootSessions ?? 0)
		};
	});
}
/** The row's name, with what is special about it: "(usage only)" for a group, a status and a way to fix it for a lost repo. */
function RowLabel({ row }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "[overflow-wrap:anywhere]",
			children: row.label
		}),
		row.usageOnly && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [" ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "text-caption text-ink-muted",
			children: COPY$6.usageOnly
		})] }),
		row.inaccessible && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			" ",
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusTag, {
				kind: "inaccessible",
				children: COPY$6.inaccessible
			}),
			" ",
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
				to: "/sources",
				className: "text-caption",
				children: COPY$6.fix
			})
		] })
	] });
}
function Table({ rows, providers }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		role: "region",
		"aria-label": COPY$6.scrollerLabel,
		tabIndex: 0,
		className: "-mx-4 overflow-x-auto px-4",
		style: { background: SCROLL_CUE },
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("table", {
			className: "w-full border-collapse text-data",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("caption", {
					className: "sr-only",
					children: COPY$6.caption
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("thead", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: cx(TH, "w-full min-w-44 text-left"),
						children: COPY$6.columns.repo
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: cx(TH, "text-right"),
						children: COPY$6.columns.merged
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: cx(TH, "text-right"),
						children: COPY$6.columns.linked
					}),
					providers.map((provider) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: cx(TH, "text-right"),
						children: COPY$6.columns.tokens(PROVIDER_NAMES[provider])
					}, provider)),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
						scope: "col",
						className: cx(TH, "text-right"),
						children: COPY$6.columns.roots
					})
				] }) }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("tbody", {
					className: "[&>tr:last-child>td]:border-b-0",
					children: rows.map((row) => {
						const tone = row.usageOnly ? "bg-canvas text-ink-muted" : void 0;
						return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("tr", { children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("th", {
								scope: "row",
								className: cx(TD, "text-left font-normal", tone),
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RowLabel, { row })
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
								className: cx(TD, NUM, tone),
								children: row.merged
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
								className: cx(TD, NUM, tone),
								children: row.linked
							}),
							providers.map((provider) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
								className: cx(TD, NUM, tone),
								children: row.tokens[provider]
							}, provider)),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("td", {
								className: cx(TD, NUM, tone),
								children: row.roots
							})
						] }, row.key);
					})
				})
			]
		})
	});
}
function Pair({ label, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex items-baseline justify-between gap-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("dt", {
			className: "text-caption text-ink-muted",
			children: label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("dd", {
			className: "m-0 text-right tabular-nums",
			children
		})]
	});
}
function Cards({ rows, providers }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		"aria-label": COPY$6.listLabel,
		className: "m-0 flex list-none flex-col p-0",
		children: rows.map((row) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
			className: cx("border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0", row.usageOnly && "text-ink-muted"),
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "text-data font-semibold",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RowLabel, { row })
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("dl", {
				className: "m-0 mt-2 flex flex-col gap-1 text-data",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pair, {
						label: COPY$6.columns.merged,
						children: row.merged
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pair, {
						label: COPY$6.columns.linked,
						children: row.linked
					}),
					providers.map((provider) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pair, {
						label: COPY$6.columns.tokens(PROVIDER_NAMES[provider]),
						children: row.tokens[provider]
					}, provider)),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Pair, {
						label: COPY$6.columns.roots,
						children: row.roots
					})
				]
			})]
		}, row.key))
	});
}
function RepoTable({ rows, providers, coverage, noRepos }) {
	const phone = useMediaQuery(PHONE_QUERY);
	const model = modelRows(rows, coverage);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [noRepos && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-caption text-ink-muted",
		children: COPY$6.noRepos
	}), model.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-copy text-ink-muted",
		children: COPY$6.empty
	}) : phone ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Cards, {
		rows: model,
		providers
	}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Table, {
		rows: model,
		providers
	})] });
}
// plugins/paseo-agent-productivity/shared/work-review-provider.ts
var waitingReviewConnection = {
	provider: "chatgpt",
	source: "sources"
};
var reviewProviderName = (provider) => provider === "chatgpt" ? "ChatGPT" : "Claude";
function availableReviewConnections(account) {
	const connections = account?.providers ?? [];
	return connections.filter((connection) => connection.status === "connected" && (connection.source === "sources" || !connections.some((candidate) => candidate.provider === connection.provider && candidate.status === "connected" && candidate.source === "sources")));
}
function reviewAccountUnavailable(account) {
	return account?.status === "unavailable" || Boolean(account?.providers?.some((connection) => connection.status === "unavailable"));
}
function reviewStartLabel(connections, checking) {
	if (checking) return "Checking Work Review accounts…";
	const first = connections[0];
	if (connections.length > 1) return "Choose a provider for Work Review";
	if (first) return `Generate with ${reviewProviderName(first.provider)}`;
	return "Set up Work Review";
}
function reviewGenerationLabel(connection, hasReport) {
	const name = reviewProviderName(connection.provider);
	return hasReport ? `Regenerate with ${name}` : `Generate with ${name}`;
}
var workReviewSections = [
	["shipped", "Shipped"],
	["team", "Team merges"],
	["progress", "Other progress"],
	["open", "Still open"]
];
function reviewHighlights(review) {
	const normalize = (text) => text.trim().toLowerCase().replace(/[.!?]+$/, "");
	const seen = /* @__PURE__ */ new Set([normalize(review.headline)]);
	return review.bullets.filter(({ text }) => {
		const key = normalize(text);
		if (!key || seen.has(key)) return false;
		seen.add(key);
		return true;
	}).slice(0, 2);
}
function reviewProgressLabel(phase, fallback = "Generating the work review…") {
	if (phase === "preparing") return "Preparing evidence…";
	if (phase === "writing") return "Writing review…";
	return fallback;
}
function reviewEmptyMessage(hasReport, message) {
	if (message) return message;
	return hasReport ? "There’s no usable work evidence for an update. Showing your last saved review." : "There’s no work evidence for this period.";
}
function reviewDataDisclosure({ provider, source }) {
	if (provider === "claude") return "HQ sends selected session excerpts and pull request metadata to Anthropic using your Claude plan allowance. This single request can include previously derived session notes.";
	if (source === "legacy") return "HQ sends selected session excerpts and pull request metadata to OpenAI using your connected ChatGPT plan allowance.";
	return "HQ sends selected session excerpts and pull request metadata to OpenAI using the ChatGPT account signed into Codex at send time. This single request can include previously derived session notes. This uses that account’s plan allowance. Codex can also send your global Codex instructions and the path of an empty working folder.";
}
// src/shared/contracts/work-review.ts
var import_react_dom = /* @__PURE__ */ __toESM(require_react_dom(), 1);
var WorkReviewEvidence = object({
	kind: _enum(["pr", "session"]),
	id: string(),
	label: string(),
	date: DateString,
	repo: string().nullable(),
	notes: array(string()).optional()
});
var WorkReviewBullet = object({
	kind: _enum([
		"shipped",
		"team",
		"progress",
		"open"
	]),
	text: string(),
	evidence: array(WorkReviewEvidence)
});
var WorkReviewVersion = object({
	version: int().positive(),
	createdAt: Instant,
	headline: string(),
	headlineEvidence: array(WorkReviewEvidence),
	bullets: array(WorkReviewBullet),
	coverage: array(string())
});
var WorkReviewState = object({
	status: _enum([
		"idle",
		"running",
		"failed"
	]),
	phase: _enum(["preparing", "writing"]).optional(),
	coverage: array(string()).optional(),
	message: string().nullable(),
	review: WorkReviewVersion.nullable(),
	versions: array(int().positive()),
	changed: boolean(),
	locked: boolean(),
	empty: boolean().optional()
});
var WorkReviewProvider = _enum(["chatgpt", "claude"]);
var WorkReviewConnectionSource = _enum(["sources", "legacy"]);
var WorkReviewSelection = {
	provider: WorkReviewProvider.optional(),
	source: WorkReviewConnectionSource.optional()
};
var WorkReviewAutomation = strictObject({
	enabled: boolean(),
	...WorkReviewSelection
}).extend({ ready: boolean().optional() });
var GenerateWorkReview = strictObject({
	consent: literal(true),
	revision: boolean().optional(),
	regenerateVersion: int().positive().optional(),
	...WorkReviewSelection
});
var WorkReviewAccountStatus = object({
	status: _enum([
		"unavailable",
		"disconnected",
		"pending",
		"connected",
		"needs_consent"
	]),
	account: string().nullable(),
	message: string().nullable()
});
var WorkReviewAccount = WorkReviewAccountStatus.extend({
	legacyGrant: boolean().optional(),
	providers: array(WorkReviewAccountStatus.extend({
		provider: WorkReviewProvider,
		source: WorkReviewConnectionSource
	})).optional()
});
object({ url: url$1() });
strictObject({ newProfile: boolean().optional() });
strictObject({});
// src/client/features/overview/work-review/data.ts
var PATH = "/api/work-review";
var ACCOUNT_PATH = `${PATH}/account`;
var ACCOUNT_KEY = ["work-review-account"];
var AUTOMATION_PATH = `${PATH}/automation`;
var AUTOMATION_KEY = ["work-review-automation"];
var AUTOMATION_READ_INTERVAL_MS = 3e5;
var AUTOMATION_SETTING_INTERVAL_MS = 6e4;
var reviewScopeKey = (filters) => queryString(overviewQuery(filters));
function reviewKey(filters, version) {
	return queryKeys.analytics("work-review", {
		...overviewQuery(filters),
		version
	});
}
function useWorkReview(filters, version) {
	const client = useQueryClient();
	const today = useBootstrap().data?.today;
	const automationScope = today !== void 0 && version === void 0 && filters.start === weekStart(today) && filters.end === weekEnd(today) && filters.author === "mine" && filters.provider === "all" && filters.repos.length === 0;
	const automation = useReviewAutomation(automationScope);
	const followAutomaticUpdates = automationScope && !automation.isError && automation.data?.enabled;
	return useQuery({
		queryKey: reviewKey(filters, version),
		queryFn: async ({ signal }) => {
			const state = await apiGet(PATH, WorkReviewState, {
				signal,
				query: {
					...overviewQuery(filters),
					version
				}
			});
			if (state.status === "failed") client.invalidateQueries({
				queryKey: ACCOUNT_KEY,
				exact: true
			});
			return state;
		},
		refetchInterval: ({ state }) => {
			if (state.data?.status === "running") return 1500;
			if (!followAutomaticUpdates || state.data?.locked !== false) return false;
			return state.data.status === "idle" && !state.data.review ? 15e3 : AUTOMATION_READ_INTERVAL_MS;
		}
	});
}
function useGenerateWorkReview(filters) {
	const client = useQueryClient();
	const key = reviewKey(filters);
	return useMutation({
		mutationFn: (input) => apiSend("POST", `${PATH}/generate`, WorkReviewState, GenerateWorkReview.parse(input), { query: overviewQuery(filters) }),
		onSuccess: async (state) => {
			await client.cancelQueries({
				queryKey: key,
				exact: true
			});
			client.setQueryData(key, state);
		},
		onError: async () => {
			await Promise.all([client.invalidateQueries({
				queryKey: key,
				exact: true
			}), client.invalidateQueries({
				queryKey: ACCOUNT_KEY,
				exact: true
			})]);
		}
	});
}
function useReviewAccount(enabled = true) {
	return useQuery({
		queryKey: ACCOUNT_KEY,
		enabled,
		queryFn: ({ signal }) => apiGet(ACCOUNT_PATH, WorkReviewAccount, { signal }),
		staleTime: 0,
		refetchOnMount: "always"
	});
}
function useReviewAutomation(enabled = true) {
	return useQuery({
		queryKey: AUTOMATION_KEY,
		queryFn: ({ signal }) => apiGet(AUTOMATION_PATH, WorkReviewAutomation, { signal }),
		enabled,
		staleTime: 0,
		refetchInterval: AUTOMATION_SETTING_INTERVAL_MS
	});
}
function useChangeReviewAutomation() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (input) => apiSend("POST", AUTOMATION_PATH, WorkReviewAutomation, input),
		onSuccess: async (setting) => {
			await client.cancelQueries({
				queryKey: AUTOMATION_KEY,
				exact: true
			});
			client.setQueryData(AUTOMATION_KEY, setting);
		},
		onError: () => Promise.all([client.invalidateQueries({ queryKey: ACCOUNT_KEY }), client.invalidateQueries({ queryKey: AUTOMATION_KEY })]),
		onSettled: () => {
			client.invalidateQueries({ queryKey: queryKeys.analytics("work-review") });
		}
	});
}
function useDisconnectReviewAccount() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: () => apiSend("POST", `${ACCOUNT_PATH}/disconnect`, WorkReviewAccount, {}),
		onSettled: () => Promise.all([client.invalidateQueries({ queryKey: ACCOUNT_KEY }), client.invalidateQueries({ queryKey: AUTOMATION_KEY })])
	});
}
// src/client/features/overview/work-review/ReviewButton.tsx
function ReviewButton({ className = "", ...props }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
		...props,
		size: "sm",
		variant: "secondary",
		className: `w-fit max-w-full max-[719px]:min-h-11 ${className}`
	});
}
// src/client/features/overview/work-review/GenerateReview.tsx
function GenerateReview({ filters, state, connections, inlineConsent }) {
	const generate = useGenerateWorkReview(filters);
	const [selected, setSelected] = (0, import_react.useState)();
	const [initialConsentDismissed, setInitialConsentDismissed] = (0, import_react.useState)(false);
	const confirming = (0, import_react.useRef)(false);
	const focusAfterConsent = (0, import_react.useRef)(false);
	const trigger = (0, import_react.useRef)(null);
	const singleTrigger = (0, import_react.useRef)(null);
	const cancel = (0, import_react.useRef)(null);
	const id = (0, import_react.useId)();
	const busy = generate.isPending || state.status === "running";
	const initialConnection = inlineConsent && !state.review && state.status === "idle" && !busy && !initialConsentDismissed && connections.length === 1 ? connections[0] : void 0;
	const activeConnection = selected?.connection ?? initialConnection;
	const selectedConnection = connections.find((candidate) => candidate.provider === activeConnection?.provider && candidate.source === activeConnection.source && candidate.account === activeConnection.account);
	const selectedVersion = selected?.version;
	const consentLabel = selectedConnection ? reviewGenerationLabel(selectedConnection, selectedVersion !== void 0) : "";
	const error = generate.error instanceof ApiRequestError ? generate.error.message : "The work review couldn’t start. Check its status and try again.";
	(0, import_react.useLayoutEffect)(() => {
		if (!inlineConsent) return;
		if (selectedConnection) cancel.current?.focus();
		else if (focusAfterConsent.current) {
			focusAfterConsent.current = false;
			(trigger.current ?? singleTrigger.current)?.focus({ preventScroll: true });
		}
	}, [selectedConnection, inlineConsent]);
	function closeConsent(restoreFocus = false) {
		if (inlineConsent) {
			focusAfterConsent.current = restoreFocus;
			setInitialConsentDismissed(true);
		}
		setSelected(void 0);
	}
	function confirm() {
		if (!selectedConnection || busy || confirming.current) return;
		confirming.current = true;
		closeConsent(Boolean(inlineConsent));
		generate.mutate({
			consent: true,
			provider: selectedConnection.provider,
			source: selectedConnection.source,
			...selectedVersion === void 0 ? {} : {
				regenerateVersion: selectedVersion,
				...state.locked ? { revision: true } : {}
			}
		}, { onSettled: () => {
			confirming.current = false;
		} });
	}
	const consent = selectedConnection && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-h-0 flex-1 flex-col gap-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h2", {
				id: `${id}-title`,
				className: "font-display text-title-section text-ink",
				children: [
					consentLabel,
					" for ",
					formatRange(filters.start, filters.end),
					"?"
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				id: `${id}-description`,
				className: "text-copy text-ink",
				children: [
					reviewDataDisclosure(selectedConnection),
					" HQ saves generated session notes, reviews and evidence links on this machine.",
					selectedVersion !== void 0 && " Regenerating saves a new version and keeps the previous review."
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex shrink-0 flex-wrap justify-end gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewButton, {
					ref: cancel,
					label: "Cancel",
					onClick: () => closeConsent(Boolean(inlineConsent)),
					"data-autofocus": true
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewButton, {
					label: consentLabel,
					"aria-disabled": busy || void 0,
					onClick: confirm
				})]
			})
		]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		!initialConnection && connections.map((connection) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewButton, {
			ref: connections.length === 1 ? singleTrigger : void 0,
			label: reviewGenerationLabel(connection, Boolean(state.review)),
			"aria-disabled": busy || Boolean(selectedConnection) || void 0,
			onClick: (event) => {
				if (busy || selectedConnection || confirming.current) return;
				trigger.current = event.currentTarget;
				event.currentTarget.focus();
				setSelected({
					connection,
					version: state.review?.version
				});
			}
		}, connection.provider)),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "order-last basis-full text-right text-copy text-ink-muted empty:sr-only",
			role: "status",
			children: [busy && reviewProgressLabel(state.phase, state.review ? void 0 : "The review will appear here when it’s ready."), state.status === "running" && state.message && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "block",
				children: state.message
			})]
		}),
		generate.isError && state.status === "idle" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "alert",
			className: "order-last basis-full text-right text-copy text-danger",
			children: error
		}),
		inlineConsent === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Dialog, {
			isOpen: Boolean(selectedConnection),
			onOpenChange: (open) => !open && closeConsent(),
			purpose: "form",
			"aria-labelledby": `${id}-title`,
			"aria-describedby": `${id}-description`,
			width: 520,
			children: consent
		}) : inlineConsent && consent ? (0, import_react_dom.createPortal)(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
			"aria-labelledby": `${id}-title`,
			className: "rounded-md border border-border bg-sunken p-3",
			children: consent
		}), inlineConsent) : null
	] });
}
// src/client/features/overview/work-review/ReviewAccount.tsx
var REVIEW_LINK = "inline-flex w-fit items-center gap-1.5 rounded-sm text-label font-semibold text-action underline underline-offset-2 max-[719px]:min-h-11";
function ReviewAccount({ result, readOnly = false }) {
	const disconnect = useDisconnectReviewAccount();
	const connections = result.isError ? [] : availableReviewConnections(result.data);
	const providers = result.data?.providers ?? [];
	const legacy = !readOnly && !result.isError && result.data?.legacyGrant;
	const retryAccount = result.isError || connections.length === 0 && reviewAccountUnavailable(result.data);
	const sourceMessage = providers.find((candidate) => candidate.source === "sources")?.message;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex basis-full flex-wrap items-center justify-between gap-x-4 gap-y-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-w-0 space-y-1 text-copy text-ink-muted [overflow-wrap:anywhere]",
			children: [
				result.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "alert",
					children: "Couldn’t check which accounts can generate a Work Review."
				}) : result.isPending ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "status",
					children: "Checking which accounts can generate a Work Review…"
				}) : connections.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: sourceMessage ?? "Connect an eligible account in Sources & repos to generate a review." }) : connections.map(({ provider, source, account }) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", { children: [
					reviewProviderName(provider),
					" plan",
					account ? ` · ${account}` : "",
					source === "sources" ? " · Existing sign-in" : " · Work Review connection"
				] }, provider)),
				disconnect.data?.message && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "status",
					children: disconnect.data.message
				}),
				disconnect.isError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "alert",
					className: "text-danger",
					children: disconnect.error instanceof ApiRequestError ? disconnect.error.message : "Couldn’t disconnect the old Work Review sign-in. Try again."
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "ml-auto flex max-w-full flex-wrap items-center justify-end gap-2",
			children: [
				retryAccount && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewButton, {
					label: result.isFetching ? "Checking accounts…" : "Retry account check",
					isDisabled: result.isFetching,
					onClick: () => void result.refetch()
				}),
				!result.isPending && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
					to: "/sources",
					className: "inline-flex w-fit items-center gap-1.5 rounded-sm text-label font-semibold text-action underline underline-offset-2 max-[719px]:min-h-11",
					children: connections.length ? "Manage accounts in Sources & repos" : "Open Sources & repos"
				}),
				legacy && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewButton, {
					label: disconnect.isPending ? "Disconnecting…" : "Disconnect old Work Review sign-in",
					isDisabled: disconnect.isPending,
					onClick: () => disconnect.mutate()
				})
			]
		})]
	});
}
// src/client/lib/links.ts
/** The state each action puts the link in. */
var STATE_AFTER = {
	confirm: "confirmed",
	add: "confirmed",
	dismiss: "dismissed",
	reject: "rejected",
	restore: null,
	remove: null
};
/** The toast text when a change did not save. The screen shows it and puts the item back as it was. */
var LINK_SAVE_FAILED = "Couldn’t save your change";
/**
* The owner's decision on the link an item shows: an owner link is a confirmation and a struck-through link is a rejection;
* evidence and a suggestion carry no decision. No item (a session offered from the candidates) means none. Undo goes back to this.
*/
function priorStateOf(item) {
	if (item === void 0) return null;
	if (item.effectiveClass === "owner") return "confirmed";
	if (item.effectiveClass === "rejected") return "rejected";
	return null;
}
/** `/api/prs/{prId}/links/{sessionId}`. A GitHub node id is opaque, so it is encoded. */
var linkPath = (prId, sessionId) => `/api/prs/${encodeURIComponent(prId)}/links/${sessionId}`;
/** The one request that puts a pair in `state`. */
function requestFor(prId, sessionId, state) {
	const path = linkPath(prId, sessionId);
	return state === null ? {
		method: "DELETE",
		path,
		body: void 0
	} : {
		method: "PUT",
		path,
		body: { decision: state }
	};
}
/** Puts the pair in `state`. A decision answers with the updated item; taking a decision back answers with nothing. */
async function saveLinkState(prId, sessionId, state) {
	const request = requestFor(prId, sessionId, state);
	if (request.method === "DELETE") {
		await apiSend("DELETE", request.path, null);
		return null;
	}
	return apiSend("PUT", request.path, EvidenceItem, request.body);
}
/** The evidence and the candidate sessions of one PR. Nothing is asked until a PR is named (a closed row asks nothing). */
function useEvidence(prId) {
	return useQuery({
		queryKey: queryKeys.analytics("pr-detail", { prId }),
		queryFn: ({ signal }) => apiGet(`/api/prs/${encodeURIComponent(prId ?? "")}`, PrDetailResponse, { signal }),
		enabled: prId !== null
	});
}
/**
* One change to one link. On success every number that reads links is stale (`analytics`) and refetches; on failure nothing in
* the cache moves, and `error` carries the reason for the screen to word (`LINK_SAVE_FAILED`).
*/
function useLinkChange() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: ({ prId, sessionId, state }) => saveLinkState(prId, sessionId, state),
		onSuccess: () => client.invalidateQueries({ queryKey: ["analytics"] })
	});
}
// src/client/features/overview/work-review/Evidence.tsx
function EvidenceList({ evidence }) {
	if (evidence.length === 0) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		"aria-label": "Evidence",
		className: "mt-2 flex flex-col gap-1",
		children: evidence.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EvidenceDetails, { item }) }, `${item.kind}-${item.id}-${item.date}`))
	});
}
function EvidenceDetails({ item }) {
	const [open, setOpen] = (0, import_react.useState)(false);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("details", {
		className: "min-w-0",
		onToggle: (event) => setOpen(event.currentTarget.open),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("summary", {
			className: "w-fit max-w-full cursor-pointer rounded-sm py-1 text-label font-semibold text-action [overflow-wrap:anywhere] hover:underline max-[719px]:py-3",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "ms-1.5",
				children: item.label
			})
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "mb-1 ms-4 rounded-sm border border-border bg-sunken px-3 py-2 text-copy [overflow-wrap:anywhere]",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "text-caption text-ink-muted",
					children: [
						item.kind === "pr" ? "Merged pull request" : "Local session",
						item.repo ? ` · ${item.repo}` : "",
						" ·",
						" ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("time", {
							dateTime: item.date,
							children: formatDayLong(item.date)
						})
					]
				}),
				open && item.kind === "pr" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PullRequestEvidence, { id: item.id }),
				item.kind === "session" && item.notes !== void 0 && item.notes.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: "mt-1 list-disc space-y-1 ps-5 text-copy text-ink",
					children: item.notes.map((note, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: note }, index))
				})
			]
		})]
	});
}
function PullRequestEvidence({ id }) {
	const details = useEvidence(id);
	if (details.data?.pr) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PrTitle, { pr: details.data.pr });
	if (details.isPending) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		role: "status",
		children: "Loading pull request…"
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: "Pull request details are unavailable." });
}
// src/client/features/overview/work-review/ReviewReport.tsx
function CopyReview({ review, range, actionRef, feedbackContainer }) {
	const [copy, setCopy] = (0, import_react.useState)("ready");
	const id = (0, import_react.useId)();
	const manual = (0, import_react.useRef)(null);
	(0, import_react.useLayoutEffect)(() => {
		if (copy === "failed" && feedbackContainer) manual.current?.focus();
	}, [copy, feedbackContainer]);
	const plainText = [
		`Work Review · ${range}`,
		review.headline,
		...workReviewSections.flatMap(([kind, title]) => {
			const bullets = review.bullets.filter((bullet) => bullet.kind === kind);
			return bullets.length ? [[title, ...bullets.map(({ text }) => `- ${text}`)].join("\n")] : [];
		})
	].join("\n\n");
	async function copyText() {
		try {
			await navigator.clipboard.writeText(plainText);
			setCopy("done");
		} catch {
			setCopy("failed");
		}
	}
	const feedback = copy === "done" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		role: "status",
		className: "text-caption text-ink-muted",
		children: "Copied to clipboard."
	}) : copy === "failed" ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex basis-full flex-col gap-1",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
			htmlFor: id,
			className: "text-copy text-ink-muted",
			children: "Clipboard access is unavailable. Copy the review from this field."
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
			ref: manual,
			id,
			rows: 6,
			readOnly: true,
			value: plainText,
			onFocus: (event) => event.currentTarget.select(),
			className: "w-full rounded-sm border border-control-border bg-surface p-2 text-copy text-ink"
		})]
	}) : null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewButton, {
		ref: actionRef,
		label: "Copy update",
		onClick: () => void copyText()
	}), feedbackContainer ? (0, import_react_dom.createPortal)(feedback, feedbackContainer) : feedback] });
}
function ReviewEvidenceCoverage({ coverage, headingLevel = 3, className = "" }) {
	if (!coverage?.length) return null;
	const Heading = headingLevel === 3 ? "h3" : "h4";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: `border-t border-border pt-3 [overflow-wrap:anywhere] ${className}`,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Heading, {
			className: "text-label font-semibold text-ink",
			children: "Evidence coverage"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
			className: "mt-1 list-disc space-y-1 ps-5 text-copy text-ink-muted",
			children: coverage.map((note, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: note }, index))
		})]
	});
}
function ReviewReport({ review, timeZone, actions, presentation = "page", headingLevel = 2 }) {
	const heading = (0, import_react.useId)();
	const inDialog = presentation === "dialog";
	const highlights = reviewHighlights(review);
	const Headline = headingLevel === 3 ? "h3" : "h2";
	const SectionHeading = headingLevel === 3 ? "h4" : "h3";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		"aria-labelledby": heading,
		className: "flex min-w-0 flex-col gap-3 [overflow-wrap:anywhere]",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", { children: [
				!inDialog && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "mb-1 text-caption text-ink-muted",
					children: [
						"Version ",
						review.version,
						" · Saved",
						" ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("time", {
							dateTime: review.createdAt,
							children: formatStarted(review.createdAt, timeZone)
						})
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-start gap-x-4 gap-y-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Headline, {
						id: heading,
						className: `min-w-0 flex-[1_1_16rem] ${inDialog ? "text-copy text-ink" : "font-display text-title-section text-ink"}`,
						children: review.headline
					}), actions && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "ml-auto flex w-fit min-w-0 max-w-full flex-wrap items-center justify-end gap-2",
						children: actions
					})]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(EvidenceList, { evidence: review.headlineEvidence }, `headline-${review.version}`),
				highlights.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: "mt-3 list-disc space-y-3 ps-5 text-copy text-ink",
					children: highlights.map((bullet) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { children: [
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SectionHeading, {
							className: "text-label font-semibold text-ink-muted",
							children: workReviewSections.find(([kind]) => kind === bullet.kind)?.[1]
						}),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: bullet.text }),
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)(EvidenceList, { evidence: bullet.evidence })
					] }, bullet.text))
				}, `highlights-${review.version}`)
			] }),
			workReviewSections.map(([kind, title]) => {
				const bullets = review.bullets.filter((bullet) => bullet.kind === kind && !highlights.includes(bullet));
				if (bullets.length === 0) return null;
				return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
					className: inDialog ? void 0 : "border-t border-border pt-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SectionHeading, {
						className: "font-display text-title-section text-ink",
						children: title
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
						className: "mt-1 list-disc space-y-3 ps-5 text-copy text-ink",
						children: bullets.map((bullet, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", { children: bullet.text }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(EvidenceList, { evidence: bullet.evidence })] }, index))
					})]
				}, `${kind}-${review.version}`);
			}),
			review.coverage.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "border-t border-border pt-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SectionHeading, {
					className: inDialog ? "sr-only" : "font-display text-title-section text-ink",
					children: "Source coverage"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: inDialog ? "space-y-1 text-caption text-ink-muted" : "mt-1 list-disc space-y-1 ps-5 text-copy text-ink-muted",
					children: review.coverage.map((note, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: note }, index))
				})]
			})
		]
	});
}
// src/client/features/overview/work-review/Preview.tsx
var CARD = "flex w-full min-w-0 cursor-pointer items-center justify-between gap-3 rounded-md border border-border bg-surface p-4 text-left text-ink no-underline shadow-card hover:bg-sunken focus-visible:rounded-md focus-visible:bg-sunken";
function WorkReviewPreview({ filters, ctx, timeZone }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
		"aria-label": "Work Review",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PreviewContent, {
			filters,
			href: `/delivery${searchFor("section=work-review", filters, ctx)}`,
			timeZone,
			period: periodOf(filters, ctx)
		}, reviewScopeKey(filters))
	});
}
function CardContent({ children, highlights }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: "min-w-0",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "block font-display text-title-section text-ink",
				children: "Work Review"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "mt-0.5 line-clamp-2 text-copy text-ink-muted [overflow-wrap:anywhere]",
				children
			}),
			highlights.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "mt-1.5 flex flex-col gap-1",
				children: highlights.map((highlight) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "flex min-w-0 gap-2 text-copy text-ink-muted",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						"aria-hidden": "true",
						children: "•"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "line-clamp-2 [overflow-wrap:anywhere]",
						children: highlight.text
					})]
				}, highlight.text))
			})
		]
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "shrink-0 text-action",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
			name: "chevronRight",
			size: 19
		})
	})] });
}
var PERIOD_TITLE = {
	today: "Daily work review",
	"this-week": "Weekly work review",
	"last-week": "Weekly work review",
	"this-month": "Monthly work review",
	"last-month": "Monthly work review"
};
function PreviewContent({ filters, href, timeZone, period }) {
	const result = useWorkReview(filters);
	const [open, setOpen] = (0, import_react.useState)(false);
	const [copyFeedback, setCopyFeedback] = (0, import_react.useState)(null);
	const [inlineConsent, setInlineConsent] = (0, import_react.useState)(null);
	const id = (0, import_react.useId)();
	const state = result.data;
	const review = state?.review;
	const range = formatRange(filters.start, filters.end);
	const noEvidence = state?.status === "idle" && state.empty;
	const account = useReviewAccount(state?.status === "idle" && !review && !result.isError && !noEvidence || open);
	const connections = account.isError ? [] : availableReviewConnections(account.data);
	const needsAccount = state && state.status !== "running" && !result.isError && !noEvidence && connections.length === 0;
	const startLabel = reviewStartLabel(connections, account.isPending);
	const highlights = review ? reviewHighlights(review) : [];
	const title = PERIOD_TITLE[period] ?? "Work review";
	const summary = review?.headline ?? (state?.status === "running" ? reviewProgressLabel(state.phase) : state?.status === "failed" || result.isError ? "The work review couldn’t be loaded or generated." : result.isPending ? "Loading the work review…" : noEvidence ? state.message ?? "No work evidence for this period." : `${startLabel} · ${range}`);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		className: CARD,
		"aria-haspopup": "dialog",
		"aria-controls": id,
		onClick: (event) => {
			event.currentTarget.focus({ preventScroll: true });
			setOpen(true);
		},
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardContent, {
			highlights,
			children: summary
		})
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Dialog, {
		id,
		isOpen: open,
		onOpenChange: setOpen,
		"aria-labelledby": `${id}-title`,
		"aria-describedby": `${id}-period`,
		width: 640,
		maxHeight: "min(82dvh, 760px)",
		padding: 0,
		className: "overflow-hidden rounded-lg border border-border bg-surface text-ink shadow-overlay backdrop:bg-(--scrim) max-[550px]:max-h-[90dvh] max-[550px]:max-w-[calc(100dvw-1rem)]",
		children: open && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3 min-[551px]:px-[22px] min-[551px]:py-[15px]",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						id: `${id}-title`,
						className: "font-display text-title-section text-ink",
						children: title
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						id: `${id}-period`,
						className: "mt-0.5 text-caption text-ink-muted",
						children: range
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewButton, {
					label: "Close",
					className: "shrink-0",
					"data-autofocus": true,
					onClick: () => setOpen(false)
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "min-h-0 overflow-y-auto overscroll-contain px-4 py-3.5 min-[551px]:px-[22px]",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						ref: setInlineConsent,
						className: "mb-3 empty:hidden"
					}),
					result.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "mb-3 flex flex-wrap items-center gap-3",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							role: "alert",
							className: "text-copy text-danger",
							children: review ? "Couldn’t refresh the work review. Showing the last saved update." : "Couldn’t load the work review."
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewButton, {
							label: "Try again",
							className: "ml-auto",
							onClick: () => void result.refetch()
						})]
					}) : state?.status === "failed" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						role: "alert",
						className: "mb-3 text-copy text-danger",
						children: state.message ?? "The work review couldn’t be generated. Try again."
					}) : null,
					noEvidence && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						role: "status",
						className: "mb-3 text-copy text-ink-muted",
						children: reviewEmptyMessage(Boolean(review), state.message)
					}),
					!review && !result.isError && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "space-y-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-caption text-ink-muted [overflow-wrap:anywhere]",
							children: [
								"PRs · ",
								deliveryScopeLabel(filters),
								". Sessions · ",
								usageScopeLabel(filters),
								"."
							]
						}), result.isPending && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							role: "status",
							className: "text-copy text-ink-muted",
							children: summary
						})]
					}),
					needsAccount && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: review ? "mb-3" : "mt-2",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewAccount, {
							result: account,
							readOnly: true
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewEvidenceCoverage, {
						coverage: state?.coverage,
						className: "mt-3 mb-3"
					}),
					review && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewReport, {
						review,
						timeZone,
						presentation: "dialog",
						headingLevel: 3
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				ref: setCopyFeedback,
				className: "max-h-[28dvh] shrink-0 overflow-y-auto px-4 py-2 empty:hidden min-[551px]:px-[22px]"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReviewFooter, {
				state,
				range,
				href,
				copyFeedback,
				action: state && !result.isError && !noEvidence && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GenerateReview, {
					filters,
					state,
					connections,
					inlineConsent
				})
			})
		] })
	})] });
}
function ReviewFooter({ state, range, href, copyFeedback, action }) {
	const review = state?.review;
	const [sawGeneration, setSawGeneration] = (0, import_react.useState)(false);
	if (!sawGeneration && !review && state?.status === "running") setSawGeneration(true);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("footer", {
		className: "flex shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-t border-border px-4 py-3 min-[551px]:px-[22px] min-[551px]:py-[15px]",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
				to: href,
				className: `${REVIEW_LINK} mr-auto max-w-full [overflow-wrap:anywhere]`,
				children: "Manage review"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-2",
				children: [action, review && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CopyReview, {
					review,
					range,
					feedbackContainer: copyFeedback
				}, review.version)]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "sr-only",
				children: sawGeneration && review ? "Work review ready." : ""
			})
		]
	});
}
// src/client/features/overview/route.tsx
var COPY$5 = OVERVIEW_COPY;
var PROVIDERS$1 = [
	"codex",
	"claude",
	"antigravity"
];
/** The notices above the cards: no local records at all, history that starts after the period does, and the repo filter. */
function rangeNotices(data) {
	const { scope, coverage } = data;
	const inScope = activityProvidersInScope(scope.provider);
	const oldest = (provider) => coverage.sources?.find((source) => source.id === provider)?.oldestDate ?? null;
	const notices = [];
	const links = linkHealthNotice(data.linkHealth);
	if (links && (coverage.github?.tracked ?? 0) > 0) notices.push({
		tone: "warn",
		text: links
	});
	if (!inScope.some(oldest)) notices.push({
		tone: "warn",
		text: RANGE_NOTICES.noLocalRecords
	});
	else {
		const starts = inScope.flatMap((provider) => {
			const from = oldest(provider);
			return from && scope.start < from ? [`${PROVIDER_NAMES[provider]} from ${formatDayLong(from)}`] : [];
		});
		if (starts.length > 0) notices.push({
			tone: "info",
			text: RANGE_NOTICES.historyStarts(starts.join("; "))
		});
	}
	if (scope.repos.length > 0) notices.push({
		tone: "info",
		text: RANGE_NOTICES.repoFilter
	});
	return notices;
}
function OverviewRoute() {
	const { filters, ctx, period } = useFilters();
	const bootstrap = useBootstrap().data;
	const overview = useOverview(filters);
	const phone = useMediaQuery("(max-width: 719px)");
	const { search } = useLocation();
	const [openedAt] = (0, import_react.useState)(() => Date.now());
	const data = overview.data;
	const title = bootstrap ? greeting(openedAt, bootstrap.timezone, bootstrap.greetingName) : null;
	const timeZone = bootstrap?.timezone;
	const failed = data === void 0 && overview.isError;
	const coverage = data ? Object.fromEntries(PROVIDERS$1.flatMap((provider) => {
		const kpi = data.kpis.localTokens?.[provider];
		return kpi ? [[provider, kpi.coverage]] : [];
	})) : {};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-4",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PageHeader, {
			title: title === null ? COPY$5.title : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
				className: "sr-only",
				children: [COPY$5.title, ": "]
			}), title] }),
			subtitle: filters && period ? COPY$5.subtitle(PERIOD_LABEL[period], formatRange(filters.start, filters.end)) : void 0
		}), !filters || !ctx || !bootstrap || !timeZone ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "status",
			className: "text-copy text-ink-muted",
			children: COPY$5.loading
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { children: failed ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OverviewFailed, { onRetry: () => void overview.refetch() }) : data ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Kpis, {
				data,
				busy: overview.isFetching,
				stale: overview.isPlaceholderData,
				filters
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(KpiRowSkeleton, {}) }),
			phone && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshBanner, {}),
			data && rangeNotices(data).map((notice) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Notice$1, {
				tone: notice.tone,
				children: notice.text
			}, notice.text)),
			data?.trueZero && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(QuietOne, {}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(WorkReviewPreview, {
				filters,
				ctx,
				timeZone
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid grid-cols-12 items-start gap-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "col-span-12 min-w-0 min-[1280px]:col-span-8 min-[1280px]:row-start-1",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OverviewChart, { filters })
					}),
					data ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						"aria-labelledby": "ov-recent-title",
						className: "col-span-12 flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								id: "ov-recent-title",
								className: "font-display text-title-section text-ink",
								children: COPY$5.recent.title
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScopeLine, { delivery: data.scope })]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RecentMerged, {
							data,
							timeZone,
							deliverySearch: search
						})]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
						"aria-labelledby": "ov-repo-title",
						className: "col-span-12 flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "min-w-0",
							children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
								id: "ov-repo-title",
								className: "font-display text-title-section text-ink",
								children: COPY$5.repos.title
							}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScopeLine, {
								delivery: data.scope,
								usage: data.scope
							})]
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RepoTable, {
							rows: data.repoRows,
							providers: tokenProvidersIn(data.scope.provider, data.kpis.localTokens?.antigravity !== void 0),
							coverage,
							noRepos: data.kpis.mergedPrs?.delivery === "none"
						})]
					})] }) : !failed && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "col-span-12 min-w-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardSkeleton, {
							title: COPY$5.recent.title,
							loading: COPY$5.loading
						})
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "col-span-12 min-w-0",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardSkeleton, {
							title: COPY$5.repos.title,
							loading: COPY$5.loading
						})
					})] }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "col-span-12 min-w-0 min-[1280px]:col-span-4 min-[1280px]:col-start-9 min-[1280px]:row-start-1",
						children: bootstrap.paseoManaged ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaseoQuotaCard, {
							provider: filters.provider,
							timeZone,
							today: bootstrap.today
						}) : filters.provider === "antigravity" ? null : data ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccountCards, {
							accounts: data.coverage.accounts ?? [],
							reports: data.accounts,
							scope: data.scope,
							timeZone,
							today: bootstrap.today
						}) : !failed && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardSkeleton, {
							title: COPY$5.accounts.title,
							loading: COPY$5.loading
						})
					})
				]
			})
		] })]
	});
}
// src/shared/contracts/repos.ts
var Repo = object({
	id: string(),
	displayName: string(),
	githubNodeId: string().nullable().optional(),
	trackingState: _enum(["active", "stopped"]),
	accessState: _enum([
		"ok",
		"inaccessible",
		"unknown"
	]),
	accessError: string().nullable().optional(),
	mergedPrsLast12Months: Int.optional(),
	backfillComplete: boolean().optional(),
	lastSyncSuccessAt: Instant.nullable().optional(),
	stoppedAt: Instant.nullable().optional()
});
var ReposResponse = object({
	active: array(Repo).optional(),
	stopped: array(Repo).optional()
});
var GithubRepoAccount = object({
	login: string().min(1).max(100),
	via: _enum(["gh", "app"])
});
var DiscoveredRepo = object({
	displayName: string(),
	nodeId: string().min(1).max(256),
	pushedAt: Instant.nullable(),
	visibility: _enum([
		"public",
		"private",
		"internal"
	]),
	trackingState: _enum([
		"untracked",
		"active",
		"stopped"
	]),
	trackedRepoId: string().nullable()
});
var RepoDiscoveryResponse = object({
	repositories: array(DiscoveredRepo),
	nextPage: Int.positive().nullable()
});
object({
	input: string().max(300),
	githubAccount: GithubRepoAccount.optional(),
	repositoryNodeId: DiscoveredRepo.shape.nodeId.optional()
});
var AddRepoResponse = Repo.extend({ reactivated: boolean().optional() });
// src/client/lib/repos.ts
/** While a repo's first pass runs the merged-PR count grows; read it again this often until it is done. */
var FIRST_PASS_POLL_MS = 3e3;
/** True while a readable, tracked repo has not finished its first full read of merged PRs. */
function firstPassRunning(list) {
	return (list?.active ?? []).some((repo) => repo.accessState === "ok" && !repo.backfillComplete);
}
function useRepoList(poll = true) {
	return useQuery({
		queryKey: queryKeys.analytics("repos"),
		queryFn: ({ signal }) => apiGet("/api/repos", ReposResponse, { signal }),
		refetchInterval: (query) => poll && firstPassRunning(query.state.data) ? FIRST_PASS_POLL_MS : false
	});
}
/** `owner/name` as the two path parts the routes take; the slash between them is the route's, not an encoded one. */
function repoPath(id) {
	const [owner = "", name = ""] = id.split("/");
	return `/api/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`;
}
function text(value) {
	return typeof value === "string" && value !== "" ? value : void 0;
}
/** The message for one named field of a 400 (`details.fields.input`), when the server named it. */
function fieldMessage(details, field) {
	const fields = details?.["fields"];
	return typeof fields === "object" && fields !== null ? text(fields[field]) : void 0;
}
function problemOf(error, fallback) {
	if (!(error instanceof ApiRequestError)) return { message: fallback };
	const message = fieldMessage(error.details, "input") ?? text(error.message) ?? fallback;
	switch (error.code) {
		case "repo_inaccessible": {
			const installUrl = text(error.details?.["installUrl"]);
			return installUrl?.startsWith("https://github.com/") ? {
				message,
				installUrl
			} : { message };
		}
		case "github_app_required": return {
			message,
			needsApp: true,
			needsGithub: true
		};
		case "github_not_connected": return {
			message,
			needsGithub: true
		};
		default: return { message };
	}
}
var discoveryKey = (account) => [
	"repo-discovery",
	account.via,
	account.login.toLowerCase()
];
function githubRepoAccount(account) {
	if (account?.status !== "connected" && account?.status !== "existing") return null;
	const { login, via } = account;
	return login && (via === "gh" || via === "app") ? {
		login,
		via
	} : null;
}
function useRepoDiscovery(account) {
	return useInfiniteQuery({
		queryKey: discoveryKey(account),
		initialPageParam: 1,
		queryFn: ({ pageParam, signal }) => {
			const query = new URLSearchParams({
				...account,
				page: String(pageParam)
			});
			return apiGet(`/api/repos/discover?${query}`, RepoDiscoveryResponse, { signal });
		},
		getNextPageParam: (last) => last.nextPage ?? void 0,
		staleTime: Infinity,
		gcTime: 0,
		retry: false
	});
}
/** Add by name or URL, with the account and repository identity when a picker row was selected. */
function useAddRepo() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (selection) => apiSend("POST", "/api/repos", AddRepoResponse, typeof selection === "string" ? { input: selection } : selection),
		onSuccess: (repo) => {
			client.setQueryData(queryKeys.analytics("repos"), (list) => list && {
				active: [...(list.active ?? []).filter((candidate) => candidate.id !== repo.id), repo].sort((a, b) => a.displayName.localeCompare(b.displayName)),
				stopped: (list.stopped ?? []).filter((candidate) => candidate.id !== repo.id)
			});
			invalidateServerState(client).catch(() => void 0);
		},
		onError: (error, selection) => {
			if (!(error instanceof ApiRequestError) || typeof selection === "string" || !selection.githubAccount) return;
			if (error.code === "already_tracked") client.invalidateQueries({ queryKey: queryKeys.analytics("repos") });
			if (error.code === "github_account_changed" || error.code === "github_not_connected") {
				client.invalidateQueries({ queryKey: queryKeys.sources });
				client.resetQueries({
					queryKey: discoveryKey(selection.githubAccount),
					exact: true
				});
			}
		}
	});
}
function useStopTracking() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (id) => apiSend("DELETE", repoPath(id), null),
		onSuccess: () => invalidateServerState(client).catch(() => void 0)
	});
}
/** "Check again": the repo as GitHub answers now, readable or not (it is a 200 either way). */
function useRecheckRepo() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (id) => apiSend("POST", `${repoPath(id)}/recheck`, Repo),
		onSuccess: () => invalidateServerState(client).catch(() => void 0)
	});
}
/** The repository filter lists active repositories, including ones the connection cannot read. */
function useRepos() {
	return useQuery({
		queryKey: queryKeys.analytics("repos"),
		queryFn: ({ signal }) => apiGet("/api/repos", ReposResponse, { signal }),
		select: (response) => response.active ?? []
	});
}
// src/client/lib/setup.ts
var SETUP_PATH_DISCOVER = "/api/setup/discover";
var SETUP_PATH_COMPLETE = "/api/setup/complete";
var discoverSetup = () => apiSend("POST", SETUP_PATH_DISCOVER, SetupDiscoverResponse, {});
var completeSetup = () => apiSend("POST", SETUP_PATH_COMPLETE, RefreshRun, {});
var resetSetup = () => apiSend("POST", "/api/setup/reset", null, { confirmed: true });
/** Reads the sources, the issue count and every number again. */
var refresh$1 = (client) => invalidateServerState(client).catch(() => void 0);
/**
* Looks at this computer again. Nothing is shown as found before the server answers (`isPending` is the "Looking…" state). What
* discovery recorded on the sources' rows changes the sources and the issue count, so they are read again, but not awaited: the
* rows on the page come from this answer.
*/
function useSetupDiscovery() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: discoverSetup,
		onSuccess: ({ antigravityDiscovery }) => {
			if (antigravityDiscovery) client.setQueryData(queryKeys.sources, (current) => current ? {
				...current,
				antigravityDiscovery
			} : current);
			refresh$1(client);
		}
	});
}
/**
* Finishes setup. The mutation settles only after the bootstrap has been read again, so when the caller navigates to Overview
* the shell already knows setup is complete. A refusal (the server could not save it) changes nothing and setup stays open.
*/
function useCompleteSetup() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: completeSetup,
		onSuccess: async () => {
			await refresh$1(client);
			await client.refetchQueries({
				queryKey: queryKeys.bootstrap,
				type: "all"
			}).catch(() => void 0);
		}
	});
}
/** Partly readable history counts as Found at discovery. The row explains what can be imported. */
function discoveryTag(status, refreshFailed = false) {
	return sourceTag(status === "partial" ? "ok" : status, void 0, refreshFailed);
}
// src/client/lib/chatgptSignIn.tsx
function signInCaption(local) {
	const host = remoteOrcaHost();
	return host ? `HQ uses the existing Codex sign-in on ${host} or signs Codex in there.` : local;
}
function onDataMac(message) {
	const host = remoteOrcaHost();
	return host ? message.replaceAll(/this (?:computer|machine)/g, host) : message;
}
function SignInInstructions({ waiting, lost, code, id }) {
	const host = remoteOrcaHost();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		id,
		className: "text-caption text-ink-muted wrap-anywhere",
		children: !host ? lost ? waiting.lost : waiting.body : lost ? `A ChatGPT sign-in is waiting on ${host}. Cancel it or start again to sign Codex in on that Mac with a new code.` : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			"Open the ChatGPT sign-in page and enter this code to sign Codex in on ",
			host,
			". Keep the code private.",
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("code", {
				className: "mt-2 block w-fit select-all rounded-sm border border-border bg-surface px-3 py-1.5 font-mono text-[20px] font-semibold leading-7 tracking-[0.12em] text-ink",
				children: code
			})
		] })
	});
}
function useChatgptSignIn(fallback, onExisting) {
	const bootstrap = useBootstrap().data;
	const connect = useChatgptConnect();
	const [flow, setFlow] = (0, import_react.useState)(null);
	const [problem, setProblem] = (0, import_react.useState)(null);
	const poll = useChatgptPoll(flow?.loginId ?? null);
	const pollState = flow === null ? null : poll.isError ? "error" : poll.data?.state ?? "pending";
	const outcome = pollState === null || pollState === "pending" ? null : pollState;
	const remote = remoteOrcaHost();
	const { reset, data } = connect;
	(0, import_react.useEffect)(() => {
		if (!remote || !data) return;
		if (!flow?.deadline || outcome !== null) {
			reset();
			return;
		}
		const timer = window.setTimeout(reset, flow.deadline - Date.now());
		return () => window.clearTimeout(timer);
	}, [
		remote,
		data,
		flow,
		outcome,
		reset
	]);
	function started(answer) {
		if (answer.mode === "existing") {
			onExisting?.();
			return;
		}
		const { loginId, expiresAt } = answer;
		const expires = expiresAt ? formatWhen(expiresAt, bootstrap ? {
			timeZone: bootstrap.timezone,
			today: bootstrap.today
		} : {}) : null;
		if (remote) {
			const deadline = expiresAt ? Date.parse(expiresAt) : NaN;
			if (answer.mode === "device" && answer.verificationUri && loginId && deadline > Date.now()) setFlow({
				loginId,
				authUrl: answer.verificationUri,
				expires,
				deadline
			});
			else setProblem(`Couldn’t start device sign-in on ${remote}. Try connecting again.`);
		} else if (answer.mode === "browser" && loginId) {
			const authUrl = answer.authUrl?.startsWith("https://") ? answer.authUrl : null;
			setFlow({
				loginId,
				authUrl,
				expires
			});
			if (authUrl && !isOrcaPanel()) window.open(authUrl, "_blank", "noopener,noreferrer");
		} else setProblem(fallback);
	}
	function connectNow() {
		if (connect.isPending) return;
		setProblem(null);
		setFlow(null);
		connect.mutate(void 0, {
			onSuccess: started,
			onError: (error) => setProblem(onDataMac(error instanceof ApiRequestError && error.message ? error.message : fallback))
		});
	}
	const code = remote && flow && data?.loginId === flow.loginId && pollState === "pending" ? data.userCode ?? void 0 : void 0;
	return {
		flow,
		lost: !flow || pollState !== "pending" || !!remote && !code,
		code,
		poll,
		pollState,
		outcome,
		problem,
		setProblem,
		connecting: connect.isPending,
		connectNow,
		clearFlow: () => setFlow(null)
	};
}
// src/client/features/setup/copy.ts
var SETUP_COPY = {
	/** The page's name. The prototype's headline sits under it as the lead line. */
	title: "Setup",
	lead: "Let’s find your agents",
	intro: "This dashboard reads agent records on the computer it’s installed on, so there’s nothing to pick. Connect accounts only where they add data, then choose the repos to track.",
	progress: "Setup progress",
	/** The caption at the right of the app bar (D7: "Step 1 of 3"). */
	stepOf: (step, total) => `Step ${step} of ${total}`,
	steps: [
		"Local sources",
		"Accounts",
		"Repositories"
	],
	actions: {
		back: "Back",
		skip: "Skip this step",
		next: "Continue",
		withoutGithub: "Continue without GitHub",
		finish: "Finish setup",
		finishing: "Finishing…"
	},
	/** Why Continue waits on step 1: the look has not answered yet. Said beside the button, not only by its colour. */
	waitingForLook: "Continue is ready when the look is done. You can skip this step.",
	finishFailed: (reason) => `Couldn’t finish setup. ${reason}`,
	fallback: "Try again in a moment.",
	sources: {
		title: "Finding agent records on this machine",
		scope: "Automatic and read-only",
		looking: "Looking for records…",
		checking: "Checking its usual locations on this machine.",
		notFound: (name) => `No records in its usual locations. If you use ${name} here, run it once, then check again.`,
		denied: (name) => `${name}’s data is here but couldn’t be read (permission denied). Allow read access, then retry. You can continue without it.`,
		partial: "Some of its records can’t be read. What can be read will be imported.",
		location: "Location",
		foundAutomatically: "found automatically",
		retry: "Retry",
		checkAgain: "Check again",
		someFound: (found, of) => `${found} of ${of} sources found. History starts where each source’s records start. You can check source availability later in Sources & repos.`,
		noneFound: "No local agent records found on this machine. You can still connect accounts for account-reported usage and track repos for merged PRs.",
		noneImportable: "No local records available to import. You can still connect accounts for account-reported usage and track repos for merged PRs.",
		failed: "Couldn’t look at this machine. Check again, or skip this step.",
		checkFailed: (name) => `Agent Productivity HQ couldn’t check ${name}. Check again, or continue.`
	},
	accounts: {
		title: "Connect accounts",
		scope: "Only where they add data",
		loading: "Looking at your accounts…",
		loadFailed: "Couldn’t load your accounts. Reload the page to try again.",
		githubPurpose: "Merged PRs require a GitHub connection and a tracked repository.",
		chatgptPurpose: "Optional · adds account-reported Codex usage.",
		noLocalCodex: "Connected, but no local Codex history was found on this machine. You’ll see account-reported totals only, without session detail.",
		claude: "You can check Claude plan limits later in Sources & repos using your existing Claude Code sign-in.",
		footnote: "Sign-in happens on the provider’s own page. This dashboard never asks for your password, model API keys or browser cookies. Local usage works without any of these.",
		githubUnavailable: "GitHub sign-in isn’t available in this session.",
		chatgptUnavailable: "ChatGPT sign-in isn’t available in this session.",
		connect: (name) => `Connect ${name}`,
		connecting: "Connecting…",
		reconnect: "Reconnect",
		cancel: "Cancel",
		cancelling: "Cancelling…",
		startAgain: "Start again",
		tag: {
			needsApp: "Setup needed",
			failed: "Connection problem"
		},
		github: {
			connected: (login) => login ? `GitHub connected as ${login}.` : "GitHub connected.",
			identity: (login) => `Identity: ${login} (used for “Authored by you”)`,
			changeClientId: "Change client ID",
			closeSetup: "Close GitHub setup",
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
				codeLabel: "Code",
				lost: "A sign-in is waiting for GitHub, but this page no longer has its code. Cancel it, or start again to get a new code."
			}
		},
		chatgpt: {
			signInCaption: "This signs Codex in on this computer too.",
			waiting: {
				heading: "Finish signing in to ChatGPT",
				body: "The sign-in page opens in a new tab. When you finish there, this page picks it up.",
				open: "Open the ChatGPT sign-in page",
				lost: "A ChatGPT sign-in is waiting, but this page has no sign-in page to show for it. Cancel it, or start again to open a new one.",
				expires: (when) => `The sign-in is open until ${when}.`
			},
			connected: "ChatGPT connected."
		}
	},
	repos: {
		title: "Choose repositories to track",
		scope: "Merged PRs come only from these repos. You can change this any time.",
		skipNote: "You can finish without any: add repositories later in Sources & repos.",
		loading: "Looking at your repositories…",
		loadFailed: "Couldn’t load your repositories. Reload the page to try again.",
		accessUnknown: "Access not checked yet",
		rechecking: "Checking…",
		removing: "Removing…",
		backToAccounts: "Back to accounts",
		githubRequired: "Connect GitHub to add repositories. You can also finish setup and connect later in Sources & repos.",
		githubLoading: "Looking at your GitHub connection…",
		openInstall: "Open your GitHub App installations",
		tracking: (repo) => `Tracking ${repo}`
	}
};
// src/client/features/setup/data.ts
var refresh = (client) => invalidateServerState(client).catch(() => void 0);
/** What a failed call says, in words; a call that never reached the app gets the fallback. */
function messageOf(error, fallback) {
	return error instanceof ApiRequestError && error.message !== "" ? error.message : fallback;
}
/** The message the server attached to one field of a 400 (`details.fields.clientId`), else its own sentence. */
function fieldMessageOf(error, field, fallback) {
	if (error instanceof ApiRequestError) {
		const fields = error.details?.["fields"];
		const named = typeof fields === "object" && fields !== null ? fields[field] : void 0;
		if (typeof named === "string" && named !== "") return named;
	}
	return messageOf(error, fallback);
}
/** Starts the sign-in: the existing `gh` one answers at once, otherwise a device code to enter on github.com. */
function useGithubConnect() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: () => apiSend("POST", "/api/accounts/github/connect", ConnectResponse, {}),
		onSuccess: () => void refresh(client),
		onError: () => void refresh(client)
	});
}
/** Cancels a device sign-in that is waiting (the poll then says `cancelled`). Setup offers no other disconnect. */
function useGithubCancel() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: () => apiSend("POST", "/api/accounts/github/disconnect", AccountStatus, {}),
		onSuccess: () => refresh(client)
	});
}
/** Saves the App's client ID. It is a setting, not a secret: the route refuses every other field. */
function useSaveClientId() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (clientId) => apiSend("PUT", "/api/accounts/github/app", AccountStatus, { clientId }),
		onSuccess: () => refresh(client)
	});
}
var POLL_MS = 2e3;
/**
* The state of the sign-in this page started. The server polls GitHub at GitHub's own interval; this only asks the server how it is
* going, every two seconds, until it is no longer pending or the server no longer knows the login id (an error, shown as its sentence).
*/
function useGithubPoll(loginId) {
	return useQuery({
		queryKey: ["github-signin", loginId],
		queryFn: ({ signal }) => apiGet(`/api/accounts/github/connect/${encodeURIComponent(loginId ?? "")}`, ConnectPollResponse, { signal }),
		enabled: loginId !== null,
		staleTime: 0,
		retry: false,
		refetchInterval: (query) => query.state.data !== void 0 && (query.state.data.state ?? "pending") === "pending" ? POLL_MS : false
	});
}
// src/client/features/setup/parts.tsx
/** A step's card. Its heading takes the focus when the owner moves between steps, so the new content is what is read next. */
function StepCard({ id, title, scope, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": id,
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-w-0",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				id,
				tabIndex: -1,
				className: "font-display text-title-section text-ink",
				children: title
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-0.5 text-caption text-ink-muted",
				children: scope
			})]
		}), children]
	});
}
/** One source, account or repo: name and status, details, actions. The three columns stack on a phone. */
var ROW$1 = "grid grid-cols-[minmax(160px,220px)_minmax(0,1fr)_auto] items-start gap-x-6 gap-y-2 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0 max-[719px]:grid-cols-1";
/** A press target of 44px on a phone, and a busy button that keeps the focus (aria-disabled, not `disabled`). */
var BUTTON$1 = "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70";
var ACTIONS = "flex flex-wrap justify-end gap-2 max-[719px]:justify-start";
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
function Alert({ children, className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
		role: "alert",
		className: cx("flex items-start gap-1.5 text-caption text-danger", className),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
			name: "error",
			className: "mt-px"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "min-w-0",
			children
		})]
	});
}
// src/client/features/setup/ChatgptRow.tsx
var COPY$4 = SETUP_COPY.accounts;
function ChatgptRow({ card, noLocalCodex, onCheckAgain, checking }) {
	const client = useQueryClient();
	const host = remoteOrcaHost();
	const disconnect = useChatgptDisconnect();
	const captionId = (0, import_react.useId)();
	const { flow, lost, code, poll, pollState, outcome, problem, setProblem, connecting, connectNow, clearFlow } = useChatgptSignIn(SETUP_COPY.fallback);
	const endedMessage = outcome === "error" ? messageOf(poll.error, SETUP_COPY.fallback) : outcome === "failed" || outcome === "expired" || outcome === "cancelled" ? poll.data?.message ?? SETUP_COPY.fallback : null;
	const announced = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		if (flow === null || outcome === null || announced.current === flow.loginId) return;
		announced.current = flow.loginId;
		invalidateServerState(client).catch(() => void 0);
	}, [
		flow,
		outcome,
		client
	]);
	function cancelSignIn() {
		if (disconnect.isPending) return;
		disconnect.mutate(void 0, {
			onSuccess: () => clearFlow(),
			onError: (error) => setProblem(messageOf(error, SETUP_COPY.fallback))
		});
	}
	if (card === void 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: ROW$1,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
			className: "text-copy font-bold text-ink",
			children: "ChatGPT"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-caption text-ink-muted",
			children: COPY$4.chatgptUnavailable
		})]
	});
	const tag = accountTag(card.status);
	const sentence = card.status !== "existing" && card.statusText && card.statusText !== tag.text ? card.statusText : null;
	const showPanel = card.status === "connecting" || flow !== null && pollState === "pending";
	const connected = card.status === "existing" || card.status === "connected";
	const canConnect = card.status === "notconnected" || card.status === "reconnect";
	const href = flow?.authUrl;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: ROW$1,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-col gap-1",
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
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: COPY$4.chatgptPurpose }),
					sentence && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: sentence }),
					connected && noLocalCodex && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: onDataMac(COPY$4.noLocalCodex) })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col items-end gap-1.5 max-[719px]:items-start",
				children: [canConnect && !showPanel && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: connecting ? COPY$4.connecting : card.status === "reconnect" ? COPY$4.reconnect : COPY$4.connect("ChatGPT"),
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
					children: signInCaption(COPY$4.chatgpt.signInCaption)
				})] }), card.status === "unavailable" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "flex flex-wrap justify-end gap-2 max-[719px]:justify-start",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: SETUP_COPY.sources.checkAgain,
						icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "refresh" }),
						size: "sm",
						variant: "secondary",
						"aria-busy": checking || void 0,
						"aria-disabled": checking || void 0,
						className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
						onClick: () => {
							if (!checking) onCheckAgain();
						}
					})
				})]
			}),
			problem !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert, {
				className: "col-span-full",
				children: problem
			}),
			endedMessage !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert, {
				className: "col-span-full",
				children: endedMessage
			}),
			showPanel && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				role: "group",
				"aria-labelledby": `${captionId}-waiting`,
				className: "col-span-full flex flex-col gap-3 rounded-md bg-sunken p-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-col gap-1",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
							id: `${captionId}-waiting`,
							className: "text-label font-semibold text-ink",
							children: COPY$4.chatgpt.waiting.heading
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SignInInstructions, {
							waiting: COPY$4.chatgpt.waiting,
							id: captionId,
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
							children: [STATUS_TEXT.waitingForSignIn, flow?.expires && !lost && ` ${COPY$4.chatgpt.waiting.expires(flow.expires)}`]
						})]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap justify-end gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							label: disconnect.isPending ? COPY$4.cancelling : COPY$4.cancel,
							size: "sm",
							variant: "secondary",
							"aria-busy": disconnect.isPending || void 0,
							"aria-disabled": disconnect.isPending || void 0,
							className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
							onClick: cancelSignIn
						}), lost ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							label: connecting ? COPY$4.connecting : COPY$4.startAgain,
							"aria-describedby": host ? captionId : void 0,
							size: "sm",
							variant: "primary",
							"aria-busy": connecting || void 0,
							"aria-disabled": connecting || void 0,
							className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
							onClick: connectNow
						}) : href && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							label: COPY$4.chatgpt.waiting.open,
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
			})
		]
	});
}
// src/client/components/GithubAppGuide.tsx
var GITHUB_APP_GUIDE_LABEL = "Register your GitHub App (one time)";
function GithubAppGuide() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-3",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-caption text-ink-muted",
			children: "When GitHub CLI isn’t signed in, Agent Productivity HQ uses a personal GitHub App that you register once."
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ol", {
			className: "flex list-decimal flex-col gap-2 pl-5 text-copy text-ink marker:font-semibold marker:text-ink-muted",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
					className: "pl-1",
					children: [
						"Register a personal GitHub App at",
						" ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
							href: "https://github.com/settings/apps/new",
							target: "_blank",
							rel: "noopener noreferrer",
							children: "github.com/settings/apps/new"
						}),
						". Use a unique name, such as “Agent Productivity HQ” followed by your GitHub username. Set the homepage to http://127.0.0.1:4317 and leave webhooks off."
					]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
					className: "pl-1",
					children: "Tick Enable Device Flow."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
					className: "pl-1",
					children: "Under Repository permissions, set Pull requests to Read-only. GitHub adds Metadata: Read-only for you. These are the minimum permissions Agent Productivity HQ needs. Keep expiring user tokens on."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
					className: "pl-1",
					children: "Install the App on your account and on every organization that owns a repository you track. Choose which repositories the App may access. Agent Productivity HQ can read repositories where you have access and the App is installed."
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", {
					className: "pl-1",
					children: "Copy the App’s Client ID, starting with “Iv”, into the Client ID field and save it."
				})
			]
		})]
	});
}
// src/client/features/setup/GithubParts.tsx
var COPY$3 = SETUP_COPY.accounts.github;
var INPUT = "h-11 min-w-0 flex-[1_1_240px] rounded-sm border border-control-border bg-surface px-3 font-mono text-[16px] text-ink placeholder:text-ink-muted min-[720px]:h-8 min-[720px]:text-copy aria-invalid:border-danger aria-invalid:shadow-[inset_0_0_0_1px_var(--color-danger)]";
/**
* The App's client ID. The server never sends it back, so after a save the field is empty again and a tag says one is saved. A save
* that fails keeps what was typed. "Save" is the secondary action here; the primary one is Connect, in the row above.
*/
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
			setProblem(COPY$3.clientId.empty);
			input.current?.focus();
			return;
		}
		setProblem(null);
		save.mutate(typed, {
			onSuccess: () => setValue(""),
			onError: (error) => {
				setProblem(fieldMessageOf(error, "clientId", SETUP_COPY.fallback));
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
					children: COPY$3.clientId.label
				}), saved && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusTag, {
					kind: "ok",
					children: COPY$3.clientId.saved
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
					className: INPUT,
					placeholder: COPY$3.clientId.placeholder,
					value,
					"aria-invalid": problem !== null || void 0,
					"aria-describedby": `${ids}-${problem !== null ? "problem" : "hint"}`,
					onChange: (event) => setValue(event.target.value)
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					type: "submit",
					label: busy ? COPY$3.clientId.saving : COPY$3.clientId.save,
					variant: "secondary",
					"aria-busy": busy || void 0,
					"aria-disabled": busy || void 0,
					className: `ml-auto ${BUTTON$1}`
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
				children: COPY$3.clientId.hint
			})
		]
	});
}
/** The device code in mono, the page to enter it on (the primary action, on the right, with Cancel on its left) and a line that says it is waiting. */
function DeviceCodePanel({ flow, cancelling, onCancel }) {
	const heading = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => heading.current?.focus(), []);
	const href = flow.verificationUri.startsWith("https://github.com/") ? flow.verificationUri : null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		role: "group",
		"aria-labelledby": `device-${flow.loginId}`,
		className: "col-span-full flex flex-col gap-3 rounded-md bg-sunken p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
					ref: heading,
					id: `device-${flow.loginId}`,
					tabIndex: -1,
					className: "text-label font-semibold text-ink",
					children: COPY$3.device.heading
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-caption text-ink-muted",
					children: COPY$3.device.body
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "flex flex-wrap items-baseline gap-x-3 gap-y-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "text-caption text-ink-muted",
					children: COPY$3.device.codeLabel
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
					children: [COPY$3.device.waiting, flow.expires && ` ${COPY$3.device.expires(flow.expires)}`]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap justify-end gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: cancelling ? SETUP_COPY.accounts.cancelling : SETUP_COPY.accounts.cancel,
					size: "sm",
					variant: "secondary",
					"aria-busy": cancelling || void 0,
					"aria-disabled": cancelling || void 0,
					className: BUTTON$1,
					onClick: () => {
						if (!cancelling) onCancel();
					}
				}), href && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: COPY$3.device.open,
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
// src/client/features/setup/GithubRow.tsx
var COPY$2 = SETUP_COPY.accounts;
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
			text: COPY$2.tag.failed
		};
		case "needsapp": return {
			kind: "notconnected",
			text: COPY$2.tag.needsApp
		};
		case "notconnected": return {
			kind: "notconnected",
			text: STATUS_TEXT.notConnected
		};
	}
}
function GithubRow({ card }) {
	const client = useQueryClient();
	const bootstrap = useBootstrap().data;
	const connect = useGithubConnect();
	const cancel = useGithubCancel();
	/** The device sign-in this page started. */
	const [flow, setFlow] = (0, import_react.useState)(null);
	const [appSetupOpen, setAppSetupOpen] = (0, import_react.useState)(false);
	/** Why the last Connect did not start a sign-in. */
	const [problem, setProblem] = (0, import_react.useState)(null);
	const poll = useGithubPoll(flow?.loginId ?? null);
	const pollState = flow === null ? null : poll.isError ? "error" : poll.data?.state ?? "pending";
	const outcome = pollState === null || pollState === "pending" ? null : pollState;
	const endedMessage = outcome === "error" ? messageOf(poll.error, SETUP_COPY.fallback) : outcome === "failed" || outcome === "expired" || outcome === "cancelled" ? poll.data?.message ?? SETUP_COPY.fallback : null;
	const announced = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		if (flow === null || outcome === null || announced.current === flow.loginId) return;
		announced.current = flow.loginId;
		invalidateServerState(client).catch(() => void 0);
	}, [
		flow,
		outcome,
		client
	]);
	const when = (instant) => formatWhen(instant, bootstrap ? {
		timeZone: bootstrap.timezone,
		today: bootstrap.today
	} : {});
	function started(answer) {
		if (answer.mode === "device" && answer.loginId && answer.userCode && answer.verificationUri) setFlow({
			loginId: answer.loginId,
			userCode: answer.userCode,
			verificationUri: answer.verificationUri,
			expires: answer.expiresAt ? when(answer.expiresAt) : null
		});
		else if (answer.mode !== "existing") setProblem(SETUP_COPY.fallback);
	}
	function connectNow() {
		if (connect.isPending) return;
		setProblem(null);
		setFlow(null);
		connect.mutate(void 0, {
			onSuccess: started,
			onError: (error) => setProblem(messageOf(error, SETUP_COPY.fallback))
		});
	}
	/** Stops a running sign-in. It is the Disconnect route, and the server says "cancelled" to the next poll. */
	function cancelSignIn() {
		if (cancel.isPending) return;
		cancel.mutate(void 0, {
			onSuccess: () => setFlow(null),
			onError: (error) => setProblem(messageOf(error, SETUP_COPY.fallback))
		});
	}
	if (card === void 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: ROW$1,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
			className: "text-copy font-bold text-ink",
			children: "GitHub"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-caption text-ink-muted",
			children: COPY$2.githubUnavailable
		})]
	});
	const tag = tagFor$1(card);
	const sentence = card.statusText && card.statusText !== tag.text ? card.statusText : null;
	const signingIn = card.status === "connecting";
	const showPanel = flow !== null && pollState === "pending";
	const showConnect = !(card.status === "existing" || card.status === "connected") && !signingIn && !showPanel;
	const hasClientId = card.appClientIdSaved === true;
	const canConnect = hasClientId || card.reason === "gh_disconnected";
	const connectLabel = connect.isPending ? COPY$2.connecting : !canConnect && appSetupOpen ? COPY$2.github.closeSetup : card.status === "reconnect" ? COPY$2.reconnect : COPY$2.connect("GitHub");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: ROW$1,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-col gap-1",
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
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: COPY$2.githubPurpose }),
					sentence && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: card.status === "failed" ? "text-danger" : void 0,
						children: sentence
					}),
					card.login && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: COPY$2.github.identity(card.login) })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: ACTIONS,
				children: showConnect && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [hasClientId && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: appSetupOpen ? COPY$2.github.closeSetup : COPY$2.github.changeClientId,
					size: "sm",
					variant: "secondary",
					"aria-expanded": appSetupOpen,
					className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
					onClick: () => setAppSetupOpen(!appSetupOpen)
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: connectLabel,
					icon: connect.isPending ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "spinner" }) : void 0,
					size: "sm",
					variant: "primary",
					"aria-busy": connect.isPending || void 0,
					"aria-disabled": connect.isPending || void 0,
					"aria-expanded": canConnect ? void 0 : appSetupOpen,
					className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
					onClick: canConnect ? connectNow : () => setAppSetupOpen(!appSetupOpen)
				})] })
			}),
			problem !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert, {
				className: "col-span-full",
				children: problem
			}),
			endedMessage !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert, {
				className: "col-span-full",
				children: endedMessage
			}),
			showPanel && flow && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeviceCodePanel, {
				flow,
				cancelling: cancel.isPending,
				onCancel: cancelSignIn
			}),
			signingIn && !showPanel && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				role: "group",
				"aria-label": STATUS_TEXT.waitingForSignIn,
				className: "col-span-full flex flex-col gap-3 rounded-md bg-sunken p-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-caption text-ink",
					children: COPY$2.github.device.lost
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap justify-end gap-2",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: COPY$2.cancel,
						size: "sm",
						variant: "secondary",
						"aria-busy": cancel.isPending || void 0,
						"aria-disabled": cancel.isPending || void 0,
						className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
						onClick: cancelSignIn
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: connect.isPending ? COPY$2.connecting : COPY$2.startAgain,
						size: "sm",
						variant: "primary",
						"aria-busy": connect.isPending || void 0,
						"aria-disabled": connect.isPending || void 0,
						className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
						onClick: connectNow
					})]
				})]
			}),
			showConnect && appSetupOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "col-span-full flex flex-col gap-3 rounded-md bg-sunken p-4",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("details", { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("summary", {
					className: "cursor-pointer text-label font-semibold text-ink max-[719px]:py-3",
					children: "Register your GitHub App (one time)"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-3",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(GithubAppGuide, {})
				})] }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ClientIdField, { saved: hasClientId })]
			})
		]
	});
}
// src/client/features/setup/AccountsStep.tsx
function AccountsStep({ accounts, accountsFailed, answer, looking, onLookAgain }) {
	const copy = SETUP_COPY.accounts;
	const github = accounts?.find((account) => account.id === "github");
	const claude = accounts?.find((account) => account.id === "claude");
	const liveChatgpt = accounts?.find((account) => account.id === "chatgpt");
	const found = answer?.accounts?.find((account) => account.id === "chatgpt");
	const chatgpt = found?.status === "unavailable" && found.reason === "codex_not_found" && liveChatgpt?.status === "notconnected" ? found : liveChatgpt ?? found;
	const codexSource = answer?.sources?.find((source) => source.id === "codex");
	const noLocalCodex = codexSource !== void 0 && codexSource.status !== "ok" && codexSource.status !== "partial";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(StepCard, {
		id: "setup-step-accounts",
		title: copy.title,
		scope: copy.scope,
		children: [
			accountsFailed ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "alert",
				className: "text-copy text-danger",
				children: copy.loadFailed
			}) : !accounts ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "text-copy text-ink-muted",
				children: copy.loading
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
				className: "flex flex-col",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(GithubRow, { card: github }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ChatgptRow, {
					card: chatgpt,
					noLocalCodex,
					onCheckAgain: onLookAgain,
					checking: looking
				})]
			}),
			!isOrcaPanel() && claude && claude.reason !== "check_unavailable" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: copy.claude
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: copy.footnote
			})
		]
	});
}
// src/shared/domain/repoInput.ts
var OWNER = /^[A-Za-z0-9][A-Za-z0-9-]{0,38}$/;
var NAME = /^[A-Za-z0-9._-]{1,100}$/;
/** The exact owner/name GitHub reports, without the URL handling used for owner input. */
function isGithubRepoSlug(value) {
	const [owner, name, trailing] = value.split("/");
	return owner !== void 0 && name !== void 0 && trailing === void 0 && OWNER.test(owner) && NAME.test(name) && name !== "." && name !== "..";
}
var EMPTY_INPUT_MESSAGE = "Enter a repository as owner/name or a GitHub URL.";
var NOT_A_REPO_MESSAGE = "That doesn’t look like a GitHub repository. Use owner/name, for example kelvin/atlas-api.";
var NOT_GITHUB_MESSAGE = "Only github.com repositories can be tracked. Use owner/name or a github.com address.";
var bad = (message) => ({
	ok: false,
	message
});
function shaped(owner, rawName) {
	if (!owner || !rawName) return bad(NOT_A_REPO_MESSAGE);
	const name = rawName.endsWith(".git") ? rawName.slice(0, -4) : rawName;
	if (!isGithubRepoSlug(`${owner}/${name}`)) return bad(NOT_A_REPO_MESSAGE);
	return {
		ok: true,
		owner,
		name
	};
}
/** Path segments without the empty ones a leading, trailing or doubled slash leaves. */
var segmentsOf = (path) => path.split("/").filter((part) => part !== "");
function parseRepoInput(raw) {
	const text = raw.trim();
	if (text === "") return bad(EMPTY_INPUT_MESSAGE);
	const scp = text.match(/^[A-Za-z0-9._-]+@([A-Za-z0-9.-]+):(.+)$/);
	if (scp) {
		if (scp[1]?.toLowerCase() !== "github.com") return bad(NOT_GITHUB_MESSAGE);
		const parts = segmentsOf(scp[2] ?? "");
		return parts.length === 2 ? shaped(parts[0], parts[1]) : bad(NOT_A_REPO_MESSAGE);
	}
	const hasScheme = /^[A-Za-z][A-Za-z0-9+.-]*:\/\//.test(text);
	if (hasScheme || /^(www\.)?github\.com\//i.test(text)) {
		let url;
		try {
			url = new URL(hasScheme ? text : `https://${text}`);
		} catch {
			return bad(NOT_A_REPO_MESSAGE);
		}
		const host = url.hostname.toLowerCase();
		if (host !== "github.com" && host !== "www.github.com") return bad(NOT_GITHUB_MESSAGE);
		const [owner, name] = segmentsOf(url.pathname);
		return shaped(owner, name);
	}
	const parts = segmentsOf(text);
	return parts.length === 2 && !/[?#\s]/.test(text) ? shaped(parts[0], parts[1]) : bad(NOT_A_REPO_MESSAGE);
}
// src/client/components/RepoPicker.tsx
var BUTTON = "max-[719px]:min-h-11 aria-disabled:cursor-default";
var FALLBACK = "Couldn’t check this repository. Try again.";
function isChangedConnection(error) {
	return error instanceof ApiRequestError && (error.code === "github_account_changed" || error.code === "github_not_connected" || error.code === "github_app_required");
}
function PickerProblem({ id, problem, onNeedsGithub }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		id,
		role: "alert",
		className: "flex flex-wrap items-center gap-x-3 gap-y-1 text-caption text-danger",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: problem.message }),
			problem.installUrl && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: "Open your GitHub App installations",
				href: problem.installUrl,
				target: "_blank",
				rel: "noopener noreferrer",
				size: "sm",
				variant: "secondary",
				className: BUTTON
			}),
			problem.needsGithub && onNeedsGithub && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: "Go to GitHub connection",
				size: "sm",
				variant: "secondary",
				className: BUTTON,
				onClick: onNeedsGithub
			})
		]
	});
}
function PickerRow({ repo, trackingState, account, onNeedsGithub, onTracked }) {
	const add = useAddRepo();
	const problemId = (0, import_react.useId)();
	const tracked = trackingState === "active";
	const pending = add.isPending;
	const problem = add.isError && !tracked ? problemOf(add.error, FALLBACK) : null;
	const label = tracked ? "Tracking" : pending ? "Tracking…" : trackingState === "stopped" ? "Track again" : "Track";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: "flex min-w-0 flex-col gap-1.5 border-b border-border py-2 last:border-0",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 items-center justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0 text-copy text-ink",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "font-semibold [overflow-wrap:anywhere]",
						children: repo.displayName
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "text-caption text-ink-muted capitalize",
						children: repo.visibility
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label,
					"aria-label": `${label} ${repo.displayName}`,
					size: "sm",
					variant: tracked ? "ghost" : "secondary",
					icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: tracked ? "check" : pending ? "spinner" : "plus" }),
					"aria-busy": pending || void 0,
					"aria-disabled": tracked || pending || void 0,
					"aria-describedby": problem ? problemId : void 0,
					className: `${BUTTON} shrink-0`,
					onClick: () => {
						if (!tracked && !pending) add.mutate({
							input: repo.displayName,
							githubAccount: account,
							repositoryNodeId: repo.nodeId
						}, { onSuccess: onTracked });
					}
				})]
			}),
			problem && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PickerProblem, {
				id: problemId,
				problem,
				onNeedsGithub
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "sr-only",
				role: "status",
				children: add.isSuccess && tracked ? `Tracking ${repo.displayName}` : ""
			})
		]
	});
}
function RepoPicker({ account, inputRef, inPopover = false, onNeedsGithub, onTracked }) {
	const headingId = (0, import_react.useId)();
	const fieldId = (0, import_react.useId)();
	const localInput = (0, import_react.useRef)(null);
	const input = inputRef ?? localInput;
	const [search, setSearch] = (0, import_react.useState)("");
	const { data, error, fetchNextPage, hasNextPage, isFetching, isPending, refetch } = useRepoDiscovery(account);
	const list = useRepoList(false).data;
	const client = useQueryClient();
	const add = useAddRepo();
	const parsed = parseRepoInput(search);
	const slug = parsed.ok ? `${parsed.owner}/${parsed.name}` : null;
	const filter = (slug ?? search.trim()).toLowerCase();
	const connectionChanged = isChangedConnection(error) || isChangedConnection(add.error);
	(0, import_react.useEffect)(() => {
		if (filter && hasNextPage && !isFetching && !error && !connectionChanged) fetchNextPage({ cancelRefetch: false });
	}, [
		filter,
		hasNextPage,
		isFetching,
		error,
		connectionChanged,
		fetchNextPage
	]);
	(0, import_react.useEffect)(() => {
		if (connectionChanged) client.invalidateQueries({ queryKey: queryKeys.sources });
	}, [client, connectionChanged]);
	const repositories = (0, import_react.useMemo)(() => {
		const unique = /* @__PURE__ */ new Map();
		for (const page of data?.pages ?? []) for (const repo of page.repositories) if (!unique.has(repo.nodeId)) unique.set(repo.nodeId, repo);
		return [...unique.values()];
	}, [data]);
	const tracked = (0, import_react.useMemo)(() => {
		const byId = new Map((list?.active ?? []).concat(list?.stopped ?? []).map((repo) => [repo.id, repo]));
		return {
			byId,
			byNode: new Map([...byId.values()].filter((repo) => repo.githubNodeId).map((repo) => [repo.githubNodeId, repo]))
		};
	}, [list]);
	const matching = connectionChanged ? [] : repositories.filter((repo) => repo.displayName.toLowerCase().includes(filter));
	const rank = (repo) => {
		const name = repo.displayName.toLowerCase();
		if (name === filter) return 0;
		return name.split("/")[1] === filter ? 1 : 2;
	};
	if (filter) matching.sort((a, b) => rank(a) - rank(b));
	const exact = matching.some((repo) => repo.displayName.toLowerCase() === filter);
	const currentEntry = typeof add.variables !== "string" && add.variables?.input === search.trim();
	const directProblem = currentEntry && add.isError ? problemOf(add.error, FALLBACK) : null;
	const directTracking = currentEntry && add.isSuccess && tracked.byId.get(add.data.id)?.trackingState === "active";
	const directLabel = add.isPending ? SOURCES_COPY.repos.adding : directTracking ? `Tracking ${add.data.displayName}` : slug ? `Track ${slug} directly` : "Track by name or URL";
	const directEntry = slug !== null || /[/@]/.test(search);
	const searchingMore = filter !== "" && hasNextPage && !error && !connectionChanged;
	const retryPage = () => {
		if (hasNextPage) fetchNextPage({ cancelRefetch: false });
		else refetch();
	};
	function trackDirect() {
		if (add.isPending || directTracking || connectionChanged) return;
		add.mutate({
			input: search.trim(),
			githubAccount: account
		}, {
			onSuccess: onTracked,
			onError: () => input.current?.focus()
		});
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-label": "Repository picker",
		className: `flex min-w-0 flex-col gap-2 ${inPopover ? "" : "rounded-md border border-border px-3 py-3 sm:px-4"}`,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-1.5",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						htmlFor: fieldId,
						className: "text-label font-semibold text-ink",
						children: "Find a repository"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
						ref: input,
						id: fieldId,
						type: "search",
						autoComplete: "off",
						spellCheck: false,
						className: "h-11 w-full min-w-0 rounded-sm border border-control-border bg-surface px-3 text-[16px] text-ink placeholder:text-ink-muted min-[720px]:h-8 min-[720px]:text-copy aria-invalid:border-danger",
						placeholder: "Search by name or paste a GitHub URL",
						value: search,
						"aria-invalid": directProblem !== null || void 0,
						"aria-describedby": directProblem ? `${fieldId}-problem` : void 0,
						onChange: (event) => {
							setSearch(event.target.value);
							if (!add.isPending) add.reset();
						},
						onKeyDown: (event) => {
							if (event.key === "Enter" && !event.nativeEvent.isComposing && slug && !exact && !isFetching && !searchingMore) {
								event.preventDefault();
								trackDirect();
							}
						}
					}),
					directEntry && !connectionChanged && (!exact || add.isPending || directProblem) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "flex flex-wrap items-center gap-2",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							label: directLabel,
							icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: add.isPending ? "spinner" : directTracking ? "check" : "plus" }),
							size: "sm",
							variant: "secondary",
							"aria-busy": add.isPending || void 0,
							"aria-disabled": add.isPending || directTracking || void 0,
							className: `${BUTTON} max-w-full whitespace-normal [overflow-wrap:anywhere]`,
							onClick: trackDirect
						})
					}),
					directProblem && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PickerProblem, {
						id: `${fieldId}-problem`,
						problem: directProblem,
						onNeedsGithub
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						role: "status",
						className: "sr-only",
						children: add.isSuccess ? `Tracking ${add.data.displayName}` : ""
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
				id: headingId,
				className: "text-label font-semibold text-ink",
				children: filter ? "Matching repositories" : "Recently pushed repositories"
			}),
			matching.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				role: "region",
				"aria-labelledby": headingId,
				tabIndex: 0,
				className: `overflow-y-auto overscroll-contain px-1 ${inPopover ? "max-h-[min(20rem,26dvh)]" : "max-h-80"}`,
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", { children: matching.map((repo) => {
					const saved = tracked.byNode.get(repo.nodeId) ?? (repo.trackedRepoId ? tracked.byId.get(repo.trackedRepoId) : void 0);
					return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PickerRow, {
						repo,
						account,
						onNeedsGithub,
						onTracked,
						trackingState: saved?.trackingState ?? repo.trackingState
					}, repo.nodeId);
				}) })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				role: "status",
				className: "text-caption text-ink-muted",
				children: isPending ? "Loading repositories from GitHub…" : searchingMore ? "Searching more repositories…" : !error && matching.length === 0 ? filter ? "No matching repositories." : "GitHub returned no repositories." : null
			}),
			error && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col items-start gap-1.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PickerProblem, {
					problem: problemOf(error, "Couldn’t load repositories from GitHub."),
					onNeedsGithub
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: "Try again",
					size: "sm",
					variant: "secondary",
					className: BUTTON,
					onClick: retryPage
				})]
			}),
			!filter && hasNextPage && !error && !connectionChanged && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: isFetching ? "Loading more repositories…" : "Load more repositories",
				size: "sm",
				variant: "secondary",
				className: `${BUTTON} self-start`,
				"aria-disabled": isFetching || void 0,
				onClick: () => {
					if (!isFetching) retryPage();
				}
			})
		]
	});
}
// src/client/features/setup/ReposStep.tsx
var COPY$1 = SETUP_COPY.repos;
var REPOS = SOURCES_COPY.repos;
function tagFor(repo, checking) {
	if (checking) return {
		kind: "checking",
		text: COPY$1.rechecking
	};
	switch (repo.accessState) {
		case "ok": return {
			kind: "ok",
			text: STATUS_TEXT.accessConfirmed
		};
		case "inaccessible": return {
			kind: "inaccessible",
			text: STATUS_TEXT.inaccessible
		};
		case "unknown": return {
			kind: "none",
			text: COPY$1.accessUnknown
		};
	}
}
function RepoRow({ repo }) {
	const recheck = useRecheckRepo();
	const remove = useStopTracking();
	const [problem, setProblem] = (0, import_react.useState)(null);
	const tag = tagFor(repo, recheck.isPending);
	const bad = repo.accessState === "inaccessible";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: ROW$1,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-col gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
					className: "text-copy font-bold text-ink [overflow-wrap:anywhere]",
					children: repo.displayName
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
				children: [bad ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "text-danger",
					children: repo.accessError ?? COPY$1.accessUnknown
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: REPOS.importsAfterSetup }), problem !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert, { children: problem })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: ACTIONS,
				children: [bad && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: REPOS.recheck,
					size: "sm",
					variant: "secondary",
					"aria-busy": recheck.isPending || void 0,
					"aria-disabled": recheck.isPending || void 0,
					className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
					onClick: () => {
						if (recheck.isPending) return;
						setProblem(null);
						recheck.mutate(repo.id, { onError: (error) => setProblem(messageOf(error, SETUP_COPY.fallback)) });
					}
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: remove.isPending ? COPY$1.removing : REPOS.remove,
					size: "sm",
					variant: "ghost",
					"aria-label": `${REPOS.remove} ${repo.displayName}`,
					"aria-busy": remove.isPending || void 0,
					"aria-disabled": remove.isPending || void 0,
					className: BUTTON$1,
					onClick: () => {
						if (remove.isPending) return;
						setProblem(null);
						remove.mutate(repo.id, { onError: (error) => setProblem(messageOf(error, SETUP_COPY.fallback)) });
					}
				})]
			})
		]
	});
}
function ReposStep({ githubAccount, githubChecking, onNeedsGithub }) {
	const repos = useRepos();
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(StepCard, {
		id: "setup-step-repos",
		title: COPY$1.title,
		scope: COPY$1.scope,
		children: [
			githubAccount ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RepoPicker, {
				account: githubAccount,
				onNeedsGithub
			}, `${githubAccount.via}:${githubAccount.login.toLowerCase()}`) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "text-copy text-ink-muted",
				children: githubChecking ? COPY$1.githubLoading : COPY$1.githubRequired
			}),
			repos.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "alert",
				className: "text-copy text-danger",
				children: COPY$1.loadFailed
			}) : repos.data === void 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "text-copy text-ink-muted",
				children: COPY$1.loading
			}) : repos.data.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-copy text-ink-muted",
				children: REPOS.none
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
				className: "flex flex-col",
				children: repos.data.map((repo) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RepoRow, { repo }, repo.id))
			}),
			githubAccount && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: COPY$1.skipNote
			})
		]
	});
}
// src/client/features/setup/SetupProgress.tsx
/** Which step is showing: 0 Local sources, 1 Accounts, 2 Repositories. The route's own `step`, so the body, the app bar and this agree. */
function SetupProgress({ activeStep }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ol", {
		"aria-label": SETUP_COPY.progress,
		className: "flex flex-wrap gap-2",
		children: SETUP_COPY.steps.map((label, index) => {
			const done = index < activeStep;
			const current = index === activeStep;
			return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
				"aria-current": current ? "step" : void 0,
				className: cx("flex items-center gap-2 rounded-pill py-[6px] pr-3 pl-[6px] text-label", current ? "bg-selection-surface font-semibold text-ink" : "bg-sunken text-ink-muted"),
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						"aria-hidden": "true",
						className: cx("inline-flex size-[22px] shrink-0 items-center justify-center rounded-full border text-caption font-bold", current && "border-action bg-action text-on-action", done && "border-success bg-success-surface text-success", !current && !done && "border-control-border bg-surface text-ink"),
						children: done ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
							name: "check",
							size: 12
						}) : index + 1
					}),
					label,
					done && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "sr-only",
						children: " (done)"
					})
				]
			}, label);
		})
	});
}
// src/client/components/AntigravityDiscoveryRow.tsx
var SURFACES = [
	["cli", "CLI"],
	["app", "App"],
	["ide", "IDE"]
];
function AntigravityLocations({ discovery }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: discovery.cliOnPath ? "CLI executable found on PATH" : "CLI executable not found on PATH" }), SURFACES.map(([id, label]) => {
		const { transcripts, incomplete } = discovery.surfaces[id];
		return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
			label,
			" · ",
			transcripts,
			" transcript ",
			transcripts === 1 ? "file" : "files",
			incomplete ? " · Some locations could not be checked" : ""
		] }, id);
	})] });
}
function AntigravityDiscoveryRow({ discovery, action }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: "grid grid-cols-[minmax(160px,220px)_minmax(0,1fr)_auto] items-start gap-x-6 gap-y-2 border-b border-border py-3 first:pt-0 last:border-b-0 last:pb-0 max-[719px]:grid-cols-1",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
					className: "text-copy font-bold text-ink",
					children: "Antigravity"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusTag, {
					kind: "info",
					children: "Discovery only"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-col gap-1 text-caption text-ink-muted",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AntigravityLocations, { discovery }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Refresh imports retained CLI activity and recorded token counts." }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: "Plan limits unavailable" }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
						"Checked",
						" ",
						/* @__PURE__ */ (0, import_jsx_runtime.jsx)("time", {
							dateTime: discovery.checkedAt,
							children: new Date(discovery.checkedAt).toLocaleString()
						})
					] })
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex flex-wrap justify-end gap-2 max-[719px]:justify-start",
				children: action
			})
		]
	});
}
// src/client/features/setup/SetupSourceRow.tsx
var POP = "transition-[opacity,scale] duration-(--dur-pop) ease-crew-out starting:opacity-0 motion-safe:starting:scale-90";
var isFound = (status) => status === "ok" || status === "partial";
/** The sentence under the name: what was found and where, or what the owner can do about it. Never a path the owner is asked for. */
function detailFor(name, status, location) {
	const copy = SETUP_COPY.sources;
	switch (status) {
		case void 0:
		case "checking": return [copy.checking];
		case "ok":
		case "partial": {
			const where = location ? [`${copy.location} ${location} · ${copy.foundAutomatically}`] : [copy.foundAutomatically];
			return status === "partial" ? [...where, copy.partial] : where;
		}
		case "denied": return [copy.denied(name)];
		case "failed":
		case "needspassword":
		case "notrunning": return [copy.checkFailed(name)];
		case "notfound": return [copy.notFound(name)];
	}
}
function SetupSourceRow({ id, name, status, refreshFailed, location, onLookAgain, looking }) {
	const shown = looking && !isFound(status) ? void 0 : status;
	const found = isFound(shown);
	const tag = discoveryTag(shown, refreshFailed);
	const [openedFound] = (0, import_react.useState)(found);
	const detail = detailFor(name, shown, location);
	const retry = shown === "denied";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
		className: ROW$1,
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-col gap-1",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", {
					className: "inline-flex items-center gap-1.5 text-copy font-bold text-ink",
					children: [found ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
						kind: id,
						mood: "awake",
						size: 18,
						className: cx(!openedFound && POP)
					}, "found") : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
						kind: id,
						mood: shown === void 0 ? "awake" : "sleep",
						size: 18
					}, "resting"), name]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					"aria-live": "polite",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(StatusTag, {
						kind: tag.kind,
						children: tag.text
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex min-w-0 flex-col gap-1 text-caption text-ink-muted",
				children: detail.map((line) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "[overflow-wrap:anywhere]",
					children: line
				}, line))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: ACTIONS,
				children: shown !== void 0 && !found && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: retry ? SETUP_COPY.sources.retry : SETUP_COPY.sources.checkAgain,
					icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "refresh" }),
					size: "sm",
					variant: "secondary",
					"aria-busy": looking || void 0,
					"aria-disabled": looking || void 0,
					className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
					onClick: () => {
						if (!looking) onLookAgain();
					}
				})
			})
		]
	});
}
// src/client/features/setup/SourcesStep.tsx
var ROWS = [{
	id: "codex",
	name: PROVIDER_NAMES.codex
}, {
	id: "claude",
	name: PROVIDER_NAMES.claude
}];
function SourcesStep({ answer, looking, failed, onLookAgain }) {
	const copy = SETUP_COPY.sources;
	const answered = (answer?.sources ?? []).filter((s) => ROWS.some((row) => row.id === s.id));
	const rows = answer === null ? ROWS : ROWS.filter((row) => answered.some((s) => s.id === row.id));
	const antigravity = answer?.antigravityDiscovery;
	const found = answered.filter((s) => s.status === "ok" || s.status === "partial").length + Number(Boolean(antigravity?.surfaces.cli.transcripts));
	const antigravityFiles = antigravity ? Object.values(antigravity.surfaces).some((surface) => surface.transcripts > 0) : false;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(StepCard, {
		id: "setup-step-sources",
		title: copy.title,
		scope: copy.scope,
		children: [
			failed && answer === null ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col items-start gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert, { children: copy.failed }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: copy.checkAgain,
					icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "refresh" }),
					size: "sm",
					variant: "secondary",
					"aria-busy": looking || void 0,
					"aria-disabled": looking || void 0,
					className: BUTTON$1,
					onClick: () => {
						if (!looking) onLookAgain();
					}
				})]
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("ul", {
				className: "flex flex-col",
				children: [rows.map((row) => {
					const entry = answered.find((s) => s.id === row.id);
					return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SetupSourceRow, {
						id: row.id,
						name: row.name,
						status: entry?.status,
						refreshFailed: entry ? sourceRefreshFailed(entry) : false,
						location: entry?.location,
						looking,
						onLookAgain
					}, row.id);
				}), antigravity && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AntigravityDiscoveryRow, {
					discovery: antigravity,
					action: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: copy.checkAgain,
						"aria-label": "Check again for Antigravity records",
						icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "refresh" }),
						size: "sm",
						variant: "secondary",
						"aria-busy": looking || void 0,
						"aria-disabled": looking || void 0,
						className: "max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70",
						onClick: () => {
							if (!looking) onLookAgain();
						}
					})
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				role: "status",
				children: answer === null ? !failed && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-caption text-ink-muted",
					children: copy.looking
				}) : looking ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					className: "text-caption text-ink-muted",
					children: copy.looking
				}) : found > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Notice, {
					tone: "info",
					children: copy.someFound(found, answered.length + Number(Boolean(antigravity)))
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Notice, {
					tone: "warn",
					children: antigravityFiles ? copy.noneImportable : copy.noneFound
				})
			}),
			isUniversal() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: "Orca adds live agent titles, workspace names and status to HQ automatically. Anyone with access to this Mac’s dashboard can see them."
			})
		]
	});
}
// src/client/features/setup/route.tsx
var LAST = SETUP_COPY.steps.length - 1;
var SECONDARY = "max-[719px]:flex-[1_1_40%]";
var PRIMARY = "max-[719px]:basis-full";
function SetupRoute() {
	const host = remoteOrcaHost();
	const [step, setStep] = (0, import_react.useState)(0);
	const [answer, setAnswer] = (0, import_react.useState)(null);
	const barSlot = useOutletContext();
	const [finishProblem, setFinishProblem] = (0, import_react.useState)(null);
	const discovery = useSetupDiscovery();
	const sources = useSources(step >= 1);
	const complete = useCompleteSetup();
	const navigate = useNavigate();
	const body = (0, import_react.useRef)(null);
	const moved = (0, import_react.useRef)(false);
	const started = (0, import_react.useRef)(false);
	const finishStarted = (0, import_react.useRef)(false);
	const { mutate: discover } = discovery;
	const look = (0, import_react.useCallback)(() => discover(void 0, { onSuccess: setAnswer }), [discover]);
	(0, import_react.useEffect)(() => {
		if (started.current) return;
		started.current = true;
		look();
	}, [look]);
	(0, import_react.useEffect)(() => {
		if (!moved.current) return;
		moved.current = false;
		body.current?.querySelector("h2")?.focus();
	}, [step]);
	function go(next) {
		moved.current = true;
		setFinishProblem(null);
		setStep(Math.min(LAST, Math.max(0, next)));
	}
	function finish() {
		if (finishStarted.current) return;
		finishStarted.current = true;
		setFinishProblem(null);
		complete.mutate(void 0, {
			onSuccess: () => void navigate("/", { replace: true }),
			onError: (error) => {
				finishStarted.current = false;
				setFinishProblem(SETUP_COPY.finishFailed(messageOf(error, SETUP_COPY.fallback)));
			}
		});
	}
	const looking = discovery.isPending;
	const failed = discovery.isError;
	const found = (answer?.sources ?? []).some((source) => source.id !== "paseo" && (source.status === "ok" || source.status === "partial"));
	const mood = looking || answer === null || !found ? "search" : "awake";
	const finishing = complete.isPending;
	const copy = SETUP_COPY.actions;
	const accounts = sources.data ? sources.data.accounts ?? [] : void 0;
	const github = accounts?.find((account) => account.id === "github");
	const githubConnected = github?.status === "existing" || github?.status === "connected";
	const githubAccount = githubRepoAccount(github);
	const githubChecking = accounts === void 0 && !sources.isError;
	const continueWithoutGithub = step === 1 && !githubConnected && !githubChecking;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-6 pt-2",
		children: [
			barSlot && (0, import_react_dom.createPortal)(/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-caption text-ink-muted",
				children: SETUP_COPY.stepOf(step + 1, SETUP_COPY.steps.length)
			}), barSlot),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex items-center gap-6 max-[719px]:flex-col max-[719px]:items-start",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CrewArt, {
					mood,
					className: "shrink-0"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h1", {
						id: "page-title",
						tabIndex: -1,
						className: "font-display text-title-page text-ink",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
							className: "sr-only",
							children: [SETUP_COPY.title, ": "]
						}), SETUP_COPY.lead]
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-1 max-w-[60ch] text-copy text-ink-muted [overflow-wrap:anywhere]",
						children: host ? remoteHostDescription(host) : SETUP_COPY.intro
					})]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SetupProgress, { activeStep: step }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				ref: body,
				className: "flex flex-col gap-4",
				children: [
					step === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SourcesStep, {
						answer,
						looking,
						failed,
						onLookAgain: look
					}),
					step === 1 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(AccountsStep, {
						accounts,
						accountsFailed: sources.isError,
						answer,
						looking,
						onLookAgain: look
					}),
					step === 2 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ReposStep, {
						githubAccount,
						githubChecking,
						onNeedsGithub: () => go(1)
					}),
					finishProblem !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Alert, { children: finishProblem }),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center justify-end gap-2",
						children: [
							step > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								label: step === 2 && !githubConnected ? SETUP_COPY.repos.backToAccounts : copy.back,
								variant: "secondary",
								className: cx("max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70", SECONDARY),
								onClick: () => go(step - 1)
							}),
							step < LAST && !continueWithoutGithub && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								label: copy.skip,
								variant: "ghost",
								className: cx("max-[719px]:min-h-11 aria-disabled:cursor-default aria-disabled:opacity-70", SECONDARY),
								onClick: () => go(step + 1)
							}),
							step < LAST ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								label: continueWithoutGithub ? copy.withoutGithub : copy.next,
								variant: "primary",
								"aria-disabled": step === 0 && (looking || answer === null) || void 0,
								"aria-describedby": step === 0 && (looking || answer === null) ? "setup-wait" : void 0,
								className: cx(BUTTON$1, PRIMARY),
								onClick: () => {
									if (step === 0 && (looking || answer === null) && !failed) return;
									go(step + 1);
								}
							}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
								label: finishing ? copy.finishing : copy.finish,
								variant: "primary",
								"aria-busy": finishing || void 0,
								"aria-disabled": finishing || void 0,
								className: cx(BUTTON$1, PRIMARY),
								onClick: finish
							})
						]
					}),
					step === 0 && (looking || answer === null) && !failed && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						id: "setup-wait",
						className: "text-right text-caption text-ink-muted max-[719px]:text-left",
						children: SETUP_COPY.waitingForLook
					})
				]
			})
		]
	});
}
// src/client/lib/paseoBrowser.ts
var PASEO_BROWSER_BASENAME = "/paseo";
function isPaseoBrowser() {
	if (typeof window === "undefined" || isOrcaPanel()) return false;
	const { pathname } = window.location;
	return pathname === "/paseo" || pathname.startsWith(`/paseo/`);
}
// src/client/app/NotFoundRoute.tsx
function NotFoundRoute() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": "page-title",
		className: "flex flex-col gap-4",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
			id: "page-title",
			tabIndex: -1,
			className: "font-display text-title-page text-ink",
			children: "Page not found"
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "text-ink-muted",
			children: ["There is no page at this address. ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
				to: "/",
				children: "Back to Overview"
			})]
		})]
	});
}
// src/client/app/useRouteFocus.ts
/**
* On a route change, name the page in the document title and move focus to its h1, so keyboard and screen-reader users land where
* the new content starts (TECH › Accessibility: focus on the h1 at every route change). The first render does not move focus.
*
* It is used once, above both layouts (RootLayout), so a change that swaps one layout for the other (Finish on Setup lands on
* Overview) is a route change like any other: the hook outlives the swap and the new page's heading gets the focus. It finds the
* heading in the `#main` landmark both layouts draw, instead of holding a reference a layout would take with it.
*/
function useRouteFocus() {
	const { pathname } = useLocation();
	const seen = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		document.title = `${pageNameFor(pathname)} · ${PRODUCT_NAME}`;
		if (seen.current !== null && seen.current !== pathname && pathname !== "/setup") document.getElementById("main")?.querySelector("h1")?.focus();
		seen.current = pathname;
	}, [pathname]);
}
// src/client/app/RootLayout.tsx
function OrcaDashboard() {
	const host = remoteOrcaHost();
	const bootstrap = useBootstrap();
	if (bootstrap.data) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Outlet, {});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "mx-auto flex max-w-[44.5rem] flex-col items-start gap-3 px-4 pt-6",
		children: bootstrap.isFetching ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RouteLoading, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "font-display text-title-page text-ink",
				children: "Couldn’t connect to HQ"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "alert",
				className: "text-copy text-ink-muted [overflow-wrap:anywhere]",
				children: isUniversal() ? "Check the connection to your selected data Mac and retry." : host ? `Check Tailscale and SSH access to ${host}. Make sure the HQ helper and dashboard installed there match this plugin’s version, then retry.` : "Make sure the HQ helper and dashboard installed on this Mac match this plugin’s version, then retry."
			}),
			isUniversal() && !isOrcaBrowser() && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: "Manage data Mac",
				variant: "secondary",
				onClick: manageConnection
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: "Retry",
				variant: "secondary",
				onClick: () => void bootstrap.refetch()
			})
		] })
	});
}
function PaseoDashboard() {
	const bootstrap = useBootstrap();
	if (bootstrap.isPending) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaseoBrowserStatus, { state: "loading" });
	if (!bootstrap.data) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaseoBrowserStatus, { state: "error" });
	if (!bootstrap.data.setupComplete) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaseoBrowserStatus, { state: "setup" });
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Outlet, {});
}
/** The one place the page title and route focus are handled: above the review shell and Setup, so neither layout owns it. */
function RootLayout() {
	useRouteFocus();
	if (isOrcaPanel()) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(OrcaDashboard, {});
	return isPaseoBrowser() ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaseoDashboard, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Outlet, {});
}
// src/client/app/SetupLayout.tsx
/** Setup: app bar and content only, with no navigation or filters. */
function SetupLayout() {
	const [barSlot, setBarSlot] = (0, import_react.useState)(null);
	if (isPaseoBrowser()) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Navigate, {
		to: "/",
		replace: true
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "grid min-h-dvh grid-cols-[minmax(0,1fr)] grid-rows-[var(--appbar-h)_1fr]",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
				href: "#main",
				className: "sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[100] focus:rounded-sm focus:bg-surface focus:px-3 focus:py-2 focus:shadow-overlay",
				children: "Skip to content"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AppBar, {
				setup: true,
				actionsRef: setBarSlot
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
				id: "main",
				tabIndex: -1,
				className: "row-start-2 min-w-0 px-4 pt-4 pb-12 min-[720px]:px-6 min-[720px]:pt-6",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mx-auto max-w-[44.5rem]",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Outlet, { context: barSlot })
				})
			})
		]
	});
}
// src/client/features/filters/copy.ts
/** Group labels and the scope each one states. Period and Group by apply to everything, so they state none. */
var GROUPS = {
	period: { label: "Period" },
	groupBy: { label: "Group by" },
	repos: {
		label: "Repos",
		scope: "usage & delivery"
	},
	provider: {
		label: "Provider",
		scope: "usage only"
	},
	author: {
		label: "Author",
		scope: "delivery only"
	}
};
/** The three presets that have a segment of their own; the rest live under Custom. */
var SEGMENT_PRESETS = [
	"today",
	"this-week",
	"this-month"
];
var QUICK_RANGES = [
	{
		preset: "last-week",
		label: PERIOD_LABEL["last-week"]
	},
	{
		preset: "last-month",
		label: PERIOD_LABEL["last-month"]
	},
	{
		preset: "last-30",
		label: PERIOD_LABEL["last-30"]
	},
	{
		preset: "last-90",
		label: PERIOD_LABEL["last-90"]
	},
	{
		preset: "last-12m",
		label: PERIOD_LABEL["last-12m"]
	}
];
/** Segment value and label pairs, in display order. */
var GRAN_OPTIONS = [
	["day", "Day"],
	["week", "Week"],
	["month", "Month"]
];
var PROVIDER_OPTIONS = [
	["all", "All"],
	["codex", "Codex"],
	["claude", "Claude Code"],
	["antigravity", "Antigravity"]
];
/** The provider as the phone summary names it. */
var PROVIDER_SUMMARY = {
	all: "All providers",
	codex: "Codex",
	claude: "Claude Code",
	antigravity: "Antigravity"
};
var AUTHOR_OPTIONS = [["mine", "Mine"], ["all", "All in tracked repos"]];
/** The author as the phone summary names it. */
var AUTHOR_SUMMARY = {
	mine: "My PRs",
	all: "All tracked PRs"
};
var COPY = {
	filters: "Filters",
	closeFilters: "Close filters",
	reset: "Reset",
	showResults: "Show results",
	custom: "Custom",
	customDialog: "Custom range",
	quickRanges: "Quick ranges",
	customDates: "Custom dates",
	from: "From",
	to: "To",
	cancel: "Cancel",
	apply: "Apply",
	repoDialog: "Repository filter",
	repoList: "Tracked repositories",
	allRepos: "All repos",
	done: "Done",
	noRepos: "No tracked repositories yet.",
	searchRepos: "Search repositories",
	noMatchingRepos: "No matching repositories.",
	loadingRepos: "Loading repositories…",
	reposFailed: "The repository list could not be loaded.",
	retry: "Try again",
	inaccessible: "(inaccessible)",
	notTracked: "(not tracked)",
	repoHint: "Applies to local usage and merged PRs. While a repo is selected, sessions with an unknown or untracked repo are excluded. Account-reported usage is not filtered by repo."
};
var timezoneLine = (timezone) => `Times in ${timezone} (this machine)`;
var lookbackHint = (earliest) => `Up to 12 months back, from ${earliest}. Earlier data isn’t retained.`;
var rangeProblem = {
	missing: "Choose both dates.",
	order: "The start date must be on or before the end date.",
	outside: (earliest) => `Choose dates between ${earliest} and today.`
};
// src/client/features/filters/icons.tsx
var stroke = {
	fill: "none",
	stroke: "currentColor",
	strokeWidth: 1.5,
	strokeLinecap: "round",
	strokeLinejoin: "round"
};
var PATHS = {
	filter: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M2.5 3.5h11l-4.3 5v4l-2.4 1v-5l-4.3-5z",
		...stroke
	}),
	calendar: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
		x: "2.5",
		y: "3.5",
		width: "11",
		height: "10",
		rx: "1.5",
		...stroke
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M2.5 6.5h11M5.5 2v3M10.5 2v3",
		...stroke
	})] }),
	chevronDown: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M3.5 6L8 10.5 12.5 6",
		...stroke
	}),
	close: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M4 4l8 8M12 4l-8 8",
		...stroke
	}),
	error: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("circle", {
		cx: "8",
		cy: "8",
		r: "6",
		...stroke
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("path", {
		d: "M5.9 5.9l4.2 4.2M10.1 5.9l-4.2 4.2",
		...stroke
	})] })
};
function FilterIcon({ name, className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("svg", {
		className,
		viewBox: "0 0 16 16",
		width: 16,
		height: 16,
		"aria-hidden": "true",
		focusable: "false",
		children: PATHS[name]
	});
}
// src/client/features/filters/CustomRangePanel.tsx
var DATE_INPUT = "h-11 min-w-0 rounded-sm border border-control-border bg-surface px-3 text-[16px] text-ink min-[720px]:h-[var(--control-h)] min-[720px]:text-copy aria-invalid:border-danger aria-invalid:shadow-[inset_0_0_0_1px_var(--color-danger)]";
function CustomRangePanel({ ctx, filters, period, onPreset, onApply, onCancel }) {
	const ids = (0, import_react.useId)();
	const [draft, setDraft] = (0, import_react.useState)({
		start: filters.start < ctx.today ? filters.start : ctx.today,
		end: filters.end < ctx.today ? filters.end : ctx.today
	});
	const [problem, setProblem] = (0, import_react.useState)(null);
	const earliest = formatDayLong(ctx.lookbackStart);
	function apply() {
		const check = checkCustomRange(draft.start, draft.end, ctx);
		if (check.ok) onApply(draft);
		else setProblem(check.reason === "outside" ? rangeProblem.outside(earliest) : rangeProblem[check.reason]);
	}
	const field = (key, label) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-w-0 flex-1 basis-32 flex-col gap-1.5",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
			htmlFor: `${ids}-${key}`,
			className: "text-label font-semibold",
			children: label
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
			id: `${ids}-${key}`,
			type: "date",
			className: DATE_INPUT,
			min: ctx.lookbackStart,
			max: ctx.today,
			value: draft[key],
			"aria-invalid": problem !== null,
			"aria-describedby": problem !== null ? `${ids}-problem` : void 0,
			onChange: (event) => {
				setDraft({
					...draft,
					[key]: event.target.value
				});
				setProblem(null);
			}
		})]
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-3",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "text-label font-semibold",
				children: COPY.quickRanges
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "flex flex-wrap gap-2",
				children: QUICK_RANGES.map(({ preset, label }) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label,
					size: "sm",
					variant: "secondary",
					"aria-pressed": period === preset,
					className: "aria-pressed:bg-selection-surface aria-pressed:font-semibold max-[719px]:min-h-11",
					onClick: () => onPreset(preset)
				}, preset))
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "text-label font-semibold",
				children: COPY.customDates
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-start gap-x-3 gap-y-2",
				children: [field("start", COPY.from), field("end", COPY.to)]
			}),
			problem !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				id: `${ids}-problem`,
				role: "alert",
				className: "flex items-start gap-1.5 text-caption text-danger",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FilterIcon, {
					name: "error",
					className: "mt-px flex-none"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: problem })]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: lookbackHint(earliest)
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex justify-end gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: COPY.cancel,
					size: "sm",
					variant: "secondary",
					className: "max-[719px]:min-h-11",
					onClick: onCancel
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: COPY.apply,
					size: "sm",
					variant: "primary",
					className: "max-[719px]:min-h-11",
					onClick: apply
				})]
			})
		]
	});
}
// src/client/features/filters/groups.ts
/** The groups behind the Filters button: everything the screen has except the period, which has its own control on the bar. */
function secondaryGroups(groups) {
	return groups.filter((group) => group !== "period");
}
/**
* The number on the Filters button: how many of the screen's secondary groups are off their default. The default grouping is
* the one that fits the range (defaultGranularity), so a long range grouped by week is not a change.
*/
function activeFilterCount(groups, filters) {
	return secondaryGroups(groups).filter((group) => {
		switch (group) {
			case "gran": return filters.gran !== defaultGranularity(filters.start, filters.end);
			case "repos": return filters.repos.length > 0;
			case "provider": return filters.provider !== "all";
			case "author": return filters.author !== "mine";
			default: return false;
		}
	}).length;
}
// src/client/features/filters/RepoPanel.tsx
/** Selected ids the list does not know (a stopped repo, a typo in a shared link) stay visible so they can be unticked. */
function rowsFor(repos, selected) {
	const known = new Set(repos.map((repo) => repo.id));
	return [...repos.map((repo) => ({
		id: repo.id,
		name: repo.displayName,
		note: repo.accessState === "inaccessible" ? COPY.inaccessible : null,
		locked: repo.accessState === "inaccessible" && !selected.includes(repo.id)
	})), ...selected.filter((id) => !known.has(id)).map((id) => ({
		id,
		name: id,
		note: COPY.notTracked,
		locked: false
	}))];
}
function RepoPanel({ list, selected, onChange, onDone }) {
	const [search, setSearch] = (0, import_react.useState)("");
	const rows = list.status === "success" ? rowsFor(list.repos, selected) : [];
	const query = search.trim().toLowerCase();
	const matches = rows.filter((row) => `${row.name} ${row.id}`.toLowerCase().includes(query));
	const visibleIds = new Set(matches.map((row) => row.id));
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-3",
		children: [
			list.status === "pending" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "text-copy text-ink-muted",
				children: COPY.loadingRepos
			}),
			list.status === "error" && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col items-start gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "alert",
					className: "text-copy text-danger",
					children: COPY.reposFailed
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: COPY.retry,
					size: "sm",
					variant: "secondary",
					className: "max-[719px]:min-h-11",
					onClick: list.retry
				})]
			}),
			list.status === "success" && rows.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-copy text-ink-muted",
				children: COPY.noRepos
			}),
			rows.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
				type: "search",
				"aria-label": COPY.searchRepos,
				placeholder: COPY.searchRepos,
				value: search,
				onChange: (event) => setSearch(event.currentTarget.value),
				className: "h-11 w-full rounded-sm border border-control-border bg-surface px-3 text-[16px] text-ink placeholder:text-ink-muted min-[720px]:h-[var(--control-h)] min-[720px]:text-copy"
			}), matches.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				role: "status",
				className: "text-copy text-ink-muted",
				children: COPY.noMatchingRepos
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "max-h-48 overflow-y-auto overscroll-contain p-1 [overflow-wrap:anywhere]",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CheckboxList, {
					label: COPY.repoList,
					isLabelHidden: true,
					value: selected.filter((id) => visibleIds.has(id)),
					onChange: (ids) => {
						onChange([...selected.filter((id) => !visibleIds.has(id)), ...ids]);
					},
					density: "compact",
					children: matches.map((row) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CheckboxListItem, {
						value: row.id,
						label: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: row.note === null ? row.name : `${row.name} ${row.note}` }),
						isDisabled: row.locked
					}, row.id))
				})
			})] }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: COPY.repoHint
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex justify-end gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: COPY.allRepos,
					size: "sm",
					variant: "secondary",
					className: "max-[719px]:min-h-11",
					onClick: () => onChange([])
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: COPY.done,
					size: "sm",
					variant: "primary",
					className: "max-[719px]:min-h-11",
					onClick: onDone
				})]
			})
		]
	});
}
// src/client/features/filters/FilterControls.tsx
function Group({ id, label, scope, stacked = false, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: `min-w-0 ${stacked ? "flex flex-col items-start gap-1.5" : "flex flex-col items-start gap-1.5 min-[720px]:flex-row min-[720px]:items-center min-[720px]:gap-2"}`,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			id,
			className: "whitespace-nowrap text-caption text-ink-muted",
			children: [label, scope !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("b", {
				className: "font-semibold text-ink",
				children: [" · ", scope]
			})]
		}), children]
	});
}
function Segmented({ label, value, options, onChange }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SegmentedControl, {
		label,
		value,
		onChange: (next) => {
			const hit = options.find(([option]) => option === next);
			if (hit) onChange(hit[0]);
		},
		children: options.map(([option, text]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SegmentedControlItem, {
			value: option,
			label: text
		}, option))
	});
}
var PILL_TRIGGER = "rounded-full aria-pressed:bg-selection-surface aria-pressed:font-semibold max-[719px]:min-h-11";
var SEGMENT_TRIGGER = [
	"relative h-7 min-h-0 gap-1.5 rounded-full border-transparent bg-transparent px-3 text-ink-muted shadow-none hover:text-ink",
	"aria-pressed:bg-selection-surface aria-pressed:font-semibold aria-pressed:text-action aria-pressed:ring-1 aria-pressed:ring-action",
	"max-[719px]:before:absolute max-[719px]:before:inset-x-0 max-[719px]:before:-inset-y-[9px] max-[719px]:before:content-['']"
].join(" ");
/** A panel that opens in place inside the sheet (the prototype's `.popover` is static and full width below 720px). */
function InlinePanel({ label, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		role: "group",
		"aria-label": label,
		className: "col-span-full w-full rounded-md border border-border bg-canvas p-3",
		children
	});
}
/**
* A button that opens a panel: a popover on a wide screen, an in-place disclosure inside the sheet. The caller draws inline panels where they fit in the layout.
*/
function Disclosure({ inline, open, onOpenChange, dialogLabel, triggerRef, trigger, segment = false, width = 320, children }) {
	const button = (extra) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
		ref: triggerRef,
		label: trigger.label,
		size: "sm",
		variant: "secondary",
		"aria-pressed": trigger.pressed,
		"aria-describedby": trigger.describedBy,
		"aria-expanded": extra.expanded,
		className: segment ? SEGMENT_TRIGGER : `${PILL_TRIGGER} max-w-full`,
		onClick: extra.onClick,
		children: trigger.content
	});
	if (inline) return button({
		onClick: () => onOpenChange(!open),
		expanded: open
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Popover, {
		isOpen: open,
		onOpenChange,
		label: dialogLabel,
		width,
		padding: 4,
		placement: "below",
		alignment: "start",
		content: children,
		children: button({})
	});
}
/** The screen's groups behind the Filters button, in a fixed order. Their panels open in place: they are already inside a popover or the sheet. */
function SecondaryGroups({ groups, filters, repoList, repoLabel, apply }) {
	const ids = (0, import_react.useId)();
	const [reposOpen, setReposOpen] = (0, import_react.useState)(false);
	const reposTrigger = (0, import_react.useRef)(null);
	const has = (group) => groups.includes(group);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		has("gran") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Group, {
			label: GROUPS.groupBy.label,
			stacked: true,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Segmented, {
				label: GROUPS.groupBy.label,
				value: filters.gran,
				options: GRAN_OPTIONS,
				onChange: (gran) => apply({ gran })
			})
		}),
		has("provider") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Group, {
			label: GROUPS.provider.label,
			scope: GROUPS.provider.scope,
			stacked: true,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Segmented, {
				label: `${GROUPS.provider.label}, applies to ${GROUPS.provider.scope}`,
				value: filters.provider,
				options: PROVIDER_OPTIONS,
				onChange: (provider) => apply({ provider })
			})
		}),
		has("author") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Group, {
			label: GROUPS.author.label,
			scope: GROUPS.author.scope,
			stacked: true,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Segmented, {
				label: `PR ${GROUPS.author.label.toLowerCase()}, applies to ${GROUPS.author.scope}`,
				value: filters.author,
				options: AUTHOR_OPTIONS,
				onChange: (author) => apply({ author })
			})
		}),
		has("repos") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Group, {
			id: `${ids}-repos`,
			label: GROUPS.repos.label,
			scope: GROUPS.repos.scope,
			stacked: true,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Disclosure, {
				inline: true,
				open: reposOpen,
				onOpenChange: setReposOpen,
				dialogLabel: COPY.repoDialog,
				triggerRef: reposTrigger,
				trigger: {
					label: repoLabel,
					describedBy: `${ids}-repos`,
					content: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "flex min-w-0 items-center gap-1.5",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: "min-w-0 truncate",
							title: repoLabel,
							children: repoLabel
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FilterIcon, {
							name: "chevronDown",
							className: "shrink-0 text-ink-muted"
						})]
					})
				}
			})
		}),
		has("repos") && reposOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(InlinePanel, {
			label: COPY.repoDialog,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RepoPanel, {
				list: repoList,
				selected: filters.repos,
				onChange: (repos) => apply({ repos }),
				onDone: () => {
					setReposOpen(false);
					reposTrigger.current?.focus();
				}
			})
		})
	] });
}
function FilterControls({ inline, groups, activeCount, ctx, filters, period, timezone, repoList, repoLabel, apply }) {
	const ids = (0, import_react.useId)();
	const [customOpen, setCustomOpen] = (0, import_react.useState)(false);
	const [filtersOpen, setFiltersOpen] = (0, import_react.useState)(false);
	const presetSelected = SEGMENT_PRESETS.find((preset) => preset === period) ?? "";
	const customActive = presetSelected === "";
	const customTrigger = (0, import_react.useRef)(null);
	const filtersTrigger = (0, import_react.useRef)(null);
	const hasSecondary = secondaryGroups(groups).length > 0;
	const choose = (change) => {
		apply(change);
		setCustomOpen(false);
	};
	const closeCustom = () => {
		setCustomOpen(false);
		customTrigger.current?.focus();
	};
	const customPanel = /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CustomRangePanel, {
		ctx,
		filters,
		period,
		onPreset: (preset) => {
			apply({ period: preset });
			closeCustom();
		},
		onApply: (range) => {
			apply({ range });
			closeCustom();
		},
		onCancel: closeCustom
	});
	const periodTrack = /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: `inline-flex max-w-full flex-wrap items-center gap-0.5 bg-sunken p-0.5 [&>[role=radiogroup]]:bg-transparent [&>[role=radiogroup]]:p-0 ${inline ? "rounded-md" : "rounded-pill"}`,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Segmented, {
			label: GROUPS.period.label,
			value: presetSelected,
			options: SEGMENT_PRESETS.map((preset) => [preset, PERIOD_LABEL[preset]]),
			onChange: (preset) => choose({ period: preset })
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Disclosure, {
			inline,
			open: customOpen,
			onOpenChange: setCustomOpen,
			dialogLabel: COPY.customDialog,
			triggerRef: customTrigger,
			width: 360,
			segment: true,
			trigger: {
				label: customActive ? PERIOD_LABEL[period] : COPY.custom,
				pressed: customActive,
				content: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "flex items-center gap-1.5",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FilterIcon, { name: "calendar" }), customActive ? PERIOD_LABEL[period] : COPY.custom]
				})
			},
			children: customPanel
		})]
	});
	const range = /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "whitespace-nowrap text-label font-semibold",
		children: formatRange(filters.start, filters.end)
	});
	const timezoneCaption = timezone !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
		className: "whitespace-nowrap text-caption text-ink-muted",
		children: timezoneLine(timezone)
	});
	if (!inline) {
		const filtersLabel = activeCount > 0 ? `${COPY.filters} · ${activeCount}` : COPY.filters;
		const filtersName = activeCount > 0 ? `${COPY.filters}, ${activeCount} active` : COPY.filters;
		return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-none items-center gap-x-4",
			children: [periodTrack, hasSecondary && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Disclosure, {
				inline: false,
				open: filtersOpen,
				onOpenChange: setFiltersOpen,
				dialogLabel: COPY.filters,
				triggerRef: filtersTrigger,
				width: 560,
				trigger: {
					label: filtersName,
					content: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "flex items-center gap-1.5",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FilterIcon, { name: "filter" }),
							filtersLabel,
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FilterIcon, {
								name: "chevronDown",
								className: "text-ink-muted"
							})
						]
					})
				},
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "grid grid-cols-2 gap-x-3 gap-y-4 p-1",
					children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SecondaryGroups, {
						groups,
						filters,
						repoList,
						repoLabel,
						apply
					})
				})
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex min-w-fit flex-1 items-baseline justify-between gap-x-4",
			children: [range, timezoneCaption]
		})] });
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(Group, {
			id: `${ids}-period`,
			label: GROUPS.period.label,
			children: [periodTrack, customOpen && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(InlinePanel, {
				label: COPY.customDialog,
				children: customPanel
			})]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-wrap items-baseline gap-x-2 gap-y-0.5",
			children: [range, timezoneCaption]
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SecondaryGroups, {
			groups,
			filters,
			repoList,
			repoLabel,
			apply
		})
	] });
}
// src/client/features/filters/FilterBar.tsx
function FilterBar({ groups }) {
	const { filters, ctx, period, apply } = useFilters();
	const bootstrap = useBootstrap();
	const repos = useRepos();
	const { search } = useLocation();
	const navigate = useNavigate();
	const wide = useMediaQuery("(min-width: 720px)");
	const [sheetOpen, setSheetOpen] = (0, import_react.useState)(false);
	const [sheetKey, setSheetKey] = (0, import_react.useState)(0);
	if (wide && sheetOpen) setSheetOpen(false);
	const filtersButton = (0, import_react.useRef)(null);
	(0, import_react.useEffect)(() => {
		if (!ctx) return;
		const canonical = canonicalSearch(search, ctx);
		if (canonical !== null) navigate({ search: canonical }, { replace: true });
	}, [
		ctx,
		search,
		navigate
	]);
	if (!filters || !ctx || period === null) return bootstrap.isPending ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		"aria-hidden": "true",
		className: "h-14"
	}) : null;
	const repoList = repos.status === "success" ? {
		status: "success",
		repos: repos.data
	} : repos.status === "error" ? {
		status: "error",
		retry: () => void repos.refetch()
	} : { status: "pending" };
	const names = new Map((repos.status === "success" ? repos.data : []).map((repo) => [repo.id, repo.displayName]));
	const repoLabel = filters.repos.length === 0 ? COPY.allRepos : filters.repos.length === 1 ? names.get(filters.repos[0]) ?? filters.repos[0] : `${filters.repos.length} repos`;
	const has = (group) => groups.includes(group);
	const summary = [
		...has("repos") ? [repoLabel] : [],
		...has("provider") ? [PROVIDER_SUMMARY[filters.provider]] : [],
		...has("author") ? [AUTHOR_SUMMARY[filters.author]] : []
	];
	const controls = (inline) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FilterControls, {
		inline,
		groups,
		activeCount: activeFilterCount(groups, filters),
		ctx,
		filters,
		period,
		timezone: bootstrap.data?.timezone,
		repoList,
		repoLabel,
		apply
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("section", {
		"aria-label": COPY.filters,
		className: "sticky top-[var(--appbar-h)] z-20 bg-canvas pb-3 pt-1 shadow-[0_0_0_24px_var(--color-canvas)] [clip-path:inset(-2px_-24px)] min-[720px]:top-[calc(var(--appbar-h)+46px)] min-[1024px]:top-[var(--appbar-h)]",
		children: wide ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			className: "flex max-w-[var(--content-max)] flex-wrap items-center gap-x-4 gap-y-2",
			children: controls(false)
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex items-center justify-between gap-2 rounded-full border border-border bg-surface py-1.5 pl-3.5 pr-1.5",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "min-w-0 text-caption text-ink-muted",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
					className: "text-label font-bold text-ink",
					children: PERIOD_LABEL[period]
				}), summary.map((part) => ` · ${part}`).join("")]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				ref: filtersButton,
				label: COPY.filters,
				size: "sm",
				variant: "secondary",
				icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FilterIcon, { name: "filter" }),
				"aria-haspopup": "dialog",
				"aria-expanded": sheetOpen,
				className: "min-h-11 flex-none rounded-full",
				onClick: () => {
					setSheetKey((key) => key + 1);
					setSheetOpen(true);
				}
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(BottomSheet, {
			isOpen: sheetOpen,
			onOpenChange: setSheetOpen,
			finalFocusRef: filtersButton,
			label: COPY.filters,
			height: "hug",
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-col gap-4",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", { children: COPY.filters }), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							label: COPY.closeFilters,
							isIconOnly: true,
							icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FilterIcon, { name: "close" }),
							variant: "ghost",
							className: "min-h-11 min-w-11",
							onClick: () => setSheetOpen(false)
						})]
					}),
					controls(true),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex items-center justify-between gap-2",
						children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							label: COPY.reset,
							variant: "secondary",
							className: "min-h-11",
							onClick: () => apply({ reset: true })
						}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
							label: COPY.showResults,
							variant: "primary",
							className: "min-h-11",
							onClick: () => setSheetOpen(false)
						})]
					})
				]
			}, sheetKey)
		})] })
	});
}
// src/client/features/records-drawer/copy.ts
var DRAWER_COPY = {
	close: "Close",
	/** The line under the heading. `prs` and `sessions` are the two scope labels. */
	scope: (prs, sessions) => `Records in this period · PRs: ${prs} · Sessions: ${sessions}`,
	tabs: {
		label: "Record type",
		prs: "Merged PRs",
		sessions: "Sessions"
	},
	/** A tab's name and its count; "—" when nobody measured the count (never a 0 that was not measured). */
	tab: (name, total) => `${name} ${total === null ? "—" : int$1(total)}`,
	loading: "Loading records…",
	loadFailed: "Couldn’t load these records.",
	retry: "Try again",
	openInUsage: "Open in Usage",
	openInDelivery: "Open in Delivery",
	showMore: "Show more",
	prs: {
		listLabel: "Merged pull requests",
		none: (authoredByYou) => `No merged PRs in this period${authoredByYou ? " authored by you" : ""}. GitHub history for tracked repos covers these dates, so this is a true zero.`,
		syncing: "Merged PRs are still being collected, so this list may be incomplete.",
		syncingNone: "Merged PRs are still being collected, so none are listed yet.",
		/** `shown` of `total`, once the list is as long as the drawer will make it. */
		capped: (shown, total) => `Showing the newest ${int$1(shown)} of ${int$1(total)} merged PRs. Open in Delivery for all.`,
		by: (author) => `by ${author}`
	},
	sessions: {
		listLabel: "Sessions",
		none: "No recorded sessions in this period. Covered sources had no activity, so this is a true zero.",
		capped: (shown, total) => `Showing the ${int$1(shown)} largest of ${int$1(total)} sessions. Open in Usage for all.`,
		/** A session's token count, read after the number so a screen reader hears what it counts. */
		tokens: "tokens"
	},
	/** How far a list has got while more can still be asked for. */
	progress: (shown, total) => `Showing ${int$1(shown)} of ${int$1(total)}`,
	/** Said to a screen reader when the list lands, since the heading it hears first was spoken before the numbers existed. */
	announce: (prs, sessions) => [prs === null ? null : count(prs, "merged PR"), sessions === null ? null : count(sessions, "session")].filter((part) => part !== null).join(" and ")
};
/**
* What a provider's coverage of the bucket says about its sessions, or null when nothing needs saying ("ok", and "future",
* which the period line covers once for both providers). `warn` is a gap that limits what is shown, `info` is plain context.
*/
function coverageNote(provider, coverage) {
	const name = PROVIDER_NAMES[provider];
	switch (coverage) {
		case "unavailable": return {
			tone: "info",
			text: `${name}: ${COVERAGE_PHRASES.historyUnavailableForPeriod}`
		};
		case "none": return {
			tone: "info",
			text: `${name}: ${COVERAGE_PHRASES.noLocalRecordsOnMachine}`
		};
		case "partial": return {
			tone: "info",
			text: `${name}: only part of this period is covered.`
		};
		case "stale": return {
			tone: "warn",
			text: `${name}: not collected after the failed refresh.`
		};
		default: return null;
	}
}
/** Whether a provider's coverage means its sessions were measured here (a count of 0 is then a real zero). */
var isMeasured = (coverage) => coverage === "ok" || coverage === "partial" || coverage === "stale";
// src/client/components/SessionIdentity.tsx
/** The relationship in words: the server's label, else derived from `kind`. */
function relationshipOf(session) {
	if (session.relationshipLabel) return session.relationshipLabel;
	if (session.kind === "root") return RELATIONSHIP_LABELS.root;
	if (session.kind === "child") return session.paseo ? RELATIONSHIP_LABELS.paseoChild : RELATIONSHIP_LABELS.nativeChild;
	return RELATIONSHIP_LABELS.unknown;
}
function SessionIdentity({ session, details = [], showMeta = true, timeZone, className }) {
	const noteId = (0, import_react.useId)();
	const relationship = relationshipOf(session);
	const named = session.named && session.nameLead !== "";
	const lead = named ? session.nameLead : relationship;
	const sub = dotJoin([
		named ? relationship : SESSION_COPY.noNameRecorded,
		session.paseo && relationship !== RELATIONSHIP_LABELS.paseoChild && SESSION_COPY.paseo,
		session.paseo?.workspace,
		...details
	]);
	const firstEvent = session.startedBasis === "first_event";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: cx("flex min-w-0 flex-col gap-px", className),
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-label font-semibold text-ink [overflow-wrap:break-word]",
				children: lead
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
				className: "text-caption text-ink-muted",
				children: sub
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
				className: "font-mono text-mono text-ink-muted [overflow-wrap:anywhere]",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "sr-only",
					children: [SESSION_COPY.idPrefix, " "]
				}), session.providerSessionRef]
			}),
			showMeta && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
				className: "text-caption text-ink-muted",
				children: [
					dotJoin([PROVIDER_NAMES[session.provider], session.model]),
					" ·",
					" ",
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("time", {
						dateTime: session.startedAt,
						"aria-describedby": firstEvent ? noteId : void 0,
						children: [
							SESSION_COPY.started,
							" ",
							formatStarted(session.startedAt, timeZone)
						]
					}),
					firstEvent && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						id: noteId,
						className: "sr-only",
						children: SESSION_COPY.firstEventNote
					})
				]
			})
		]
	});
}
// src/client/features/records-drawer/RecordLists.tsx
var ROW = "border-b border-border py-2.5 first:pt-0 last:border-b-0";
/** A line of context above a list (ported from app.js `notice`): "info" for what the data does not cover, "warn" for a gap that limits it. */
function Note({ tone, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: cx("flex items-start gap-2 rounded-sm px-3 py-2 text-caption text-ink", tone === "warn" ? "bg-warning-surface" : "bg-sunken"),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
			name: tone === "warn" ? "alert" : "info",
			className: cx("mt-px shrink-0", tone === "warn" ? "text-warning" : "text-ink-muted")
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "min-w-0",
			children
		})]
	});
}
/** A sentence that names a state in the list's place: why there is nothing to list. */
function Said({ children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-copy text-ink-muted",
		children
	});
}
/**
* The list element carries the focus the panel hands back after "Show more" (the button that had it has gone), so it is a
* programmatic focus target and nothing a Tab reaches.
*/
function PrList({ prs, timeZone, listRef }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		ref: listRef,
		tabIndex: -1,
		"aria-label": DRAWER_COPY.prs.listLabel,
		className: "m-0 flex list-none flex-col p-0 outline-none",
		children: prs.map((pr) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
			className: cx("flex items-start justify-between gap-3", ROW),
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex min-w-0 flex-col gap-0.5",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PrTitle, { pr }), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "text-caption text-ink-muted",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(MergedAt, {
						pr,
						timeZone
					}), !pr.authoredByMe && pr.author ? ` · ${DRAWER_COPY.prs.by(pr.author)}` : ""]
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LinkBadge, {
				kind: pr.linkClass,
				className: "shrink-0"
			})]
		}, pr.id))
	});
}
/** Sessions, largest first as the API sends them. A count is one session's own tokens in its own provider's units: nothing is added up. */
function SessionList({ sessions, timeZone, listRef }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
		ref: listRef,
		tabIndex: -1,
		"aria-label": DRAWER_COPY.sessions.listLabel,
		className: "m-0 flex list-none flex-col p-0 outline-none",
		children: sessions.map((session) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
			className: cx("flex items-start gap-2", ROW),
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
					kind: session.provider,
					size: 15,
					className: "mt-0.5"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionIdentity, {
					session,
					timeZone,
					className: "flex-1"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					className: "shrink-0 text-data font-semibold text-ink",
					children: [compact(session.tokens), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "sr-only",
						children: [" ", session.tokens === null ? "Tokens unavailable" : DRAWER_COPY.sessions.tokens]
					})]
				})
			]
		}, session.id))
	});
}
// src/client/features/records-drawer/RecordsPanel.tsx
/** The API's largest page. "Show more" goes straight to it; past it the list says so and points at the full page. */
var MORE_LIMIT = 100;
var PROVIDERS = [
	"codex",
	"claude",
	"antigravity"
];
var canReportZero = (coverage) => coverage?.antigravity === void 0 && (isMeasured(coverage?.codex) || isMeasured(coverage?.claude));
/** React Router's Link under the `href` name Astryx's Button passes to a custom link component. */
function RouterLink({ href, ...rest }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
		to: href,
		...rest
	});
}
/**
* A link styled as a button. A plain click goes through `onNavigate`, so the drawer can finish leaving before the page changes
* (the page behind a modal drawer cannot take focus until the drawer lets go of it); a click with a modifier, or a middle
* click, is left to the browser, so "open in a new tab" still works.
*/
function NavButton({ href, label, variant, onNavigate }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
		as: RouterLink,
		href,
		label,
		size: "sm",
		variant,
		className: "max-[719px]:min-h-11",
		onClick: (event) => {
			if (event.defaultPrevented || event.button !== 0) return;
			if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
			event.preventDefault();
			onNavigate(href);
		}
	});
}
/** The state when no repository is tracked: there are no merged PRs to list, and the way forward is to add one. */
function NoRepos({ onNavigate }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col items-start gap-2 rounded-md border border-dashed border-border-strong bg-surface p-4",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(CrewArt, { mood: "search" }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h3", {
				className: "font-display text-title-section text-ink",
				children: EMPTY_REPOS.heading
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-copy text-ink-muted",
				children: EMPTY_REPOS.body
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NavButton, {
				href: "/sources",
				label: EMPTY_REPOS.action,
				variant: "primary",
				onNavigate
			})
		]
	});
}
/** How far a list has got, and the one step more the API allows; at the end of that, where to go for the rest. */
function More({ shown, total, limit, busy, capped, onMore }) {
	if (shown >= total) return null;
	if (limit >= MORE_LIMIT) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		className: "text-caption text-ink-muted",
		children: capped
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		"aria-busy": busy || void 0,
		className: "flex flex-wrap items-center justify-between gap-x-3 gap-y-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			className: "text-caption text-ink-muted",
			children: DRAWER_COPY.progress(shown, total)
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
			label: DRAWER_COPY.showMore,
			size: "sm",
			variant: "secondary",
			isLoading: busy,
			className: "max-[719px]:min-h-11",
			onClick: onMore
		})]
	});
}
function Skeleton() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		"aria-hidden": "true",
		className: "flex flex-col gap-3",
		children: [
			0,
			1,
			2
		].map((row) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", { className: "h-12 animate-pulse rounded-sm bg-sunken" }, row))
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
		role: "status",
		className: "sr-only",
		children: DRAWER_COPY.loading
	})] });
}
function RecordsPanel({ bucket, filters, ctx, timeZone, onClose, onNavigate }) {
	const titleId = (0, import_react.useId)();
	const [limit, setLimit] = (0, import_react.useState)(30);
	const [chosen, setChosen] = (0, import_react.useState)(null);
	const records = useRecords(filters, bucket, limit);
	const data = records.data;
	const listRef = (0, import_react.useRef)(null);
	const focusList = (0, import_react.useRef)(false);
	(0, import_react.useEffect)(() => {
		if (!focusList.current || !data || records.isPlaceholderData) return;
		focusList.current = false;
		listRef.current?.focus({ preventScroll: true });
	}, [data, records.isPlaceholderData]);
	const coverage = data?.coverage;
	const deliveryMeasured = coverage?.delivery === "ok" || coverage?.delivery === "syncing";
	const sessionsMeasured = (data?.sessionTotal ?? 0) > 0 || canReportZero(coverage);
	const prCount = data && deliveryMeasured ? data.prTotal ?? 0 : null;
	const sessionCount = data && sessionsMeasured ? data.sessionTotal ?? 0 : null;
	const tab = chosen ?? ((data?.prTotal ?? 0) > 0 ? "prs" : "sessions");
	const zone = data?.scope?.timezone ?? timeZone;
	const more = () => {
		focusList.current = true;
		setLimit(MORE_LIMIT);
	};
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex h-full min-h-0 flex-col",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("header", {
				className: "flex shrink-0 items-start justify-between gap-3 border-b border-border px-5 pt-5 pb-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						id: titleId,
						tabIndex: -1,
						"data-autofocus": true,
						className: "font-display text-[20px]/[30px] font-bold text-ink outline-none [overflow-wrap:anywhere]",
						children: bucket.label
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "mt-0.5 text-caption text-ink-muted",
						children: DRAWER_COPY.scope(deliveryScopeLabel(filters), usageScopeLabel(filters))
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: DRAWER_COPY.close,
					isIconOnly: true,
					icon: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: "close" }),
					variant: "ghost",
					size: "sm",
					className: "shrink-0 max-[719px]:min-h-11 max-[719px]:min-w-11",
					onClick: onClose
				})]
			}),
			data && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				className: "shrink-0 px-5 pt-3",
				children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(SegmentedControl, {
					label: DRAWER_COPY.tabs.label,
					value: tab,
					onChange: (next) => {
						if (next === "prs" || next === "sessions") setChosen(next);
					},
					className: "max-w-full max-[719px]:flex-wrap",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SegmentedControlItem, {
						value: "prs",
						label: DRAWER_COPY.tab(DRAWER_COPY.tabs.prs, prCount)
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SegmentedControlItem, {
						value: "sessions",
						label: DRAWER_COPY.tab(DRAWER_COPY.tabs.sessions, sessionCount)
					})]
				})
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
				"aria-busy": records.isFetching || void 0,
				className: "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-3",
				children: !data ? records.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					role: "alert",
					className: "flex flex-wrap items-center gap-x-2 text-copy text-danger",
					children: [DRAWER_COPY.loadFailed, /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
						label: DRAWER_COPY.retry,
						size: "sm",
						variant: "ghost",
						className: "max-[719px]:min-h-11",
						onClick: () => void records.refetch()
					})]
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Skeleton, {}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
					role: "status",
					className: "sr-only",
					children: DRAWER_COPY.announce(prCount, sessionCount)
				}), tab === "prs" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PrsView, {
					data,
					authoredByYou: filters.author === "mine",
					limit,
					busy: records.isPlaceholderData,
					timeZone: zone,
					listRef,
					onMore: more,
					onNavigate
				}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionsView, {
					data,
					limit,
					busy: records.isPlaceholderData,
					timeZone: zone,
					listRef,
					onMore: more
				})] })
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("footer", {
				className: "flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border px-5 py-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(NavButton, {
					href: bucketDrillUrl("usage", bucket, filters, ctx),
					label: DRAWER_COPY.openInUsage,
					variant: "secondary",
					onNavigate
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NavButton, {
					href: bucketDrillUrl("delivery", bucket, filters, ctx),
					label: DRAWER_COPY.openInDelivery,
					variant: "primary",
					onNavigate
				})]
			})
		]
	});
}
function PrsView({ data, authoredByYou, limit, busy, timeZone, listRef, onMore, onNavigate }) {
	const delivery = data.coverage?.delivery;
	const prs = data.prs ?? [];
	if (delivery === "future") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Said, { children: PERIOD_NOT_HAPPENED });
	if (delivery === "none") return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(NoRepos, { onNavigate });
	if (prs.length === 0) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Said, { children: delivery === "syncing" ? DRAWER_COPY.prs.syncingNone : DRAWER_COPY.prs.none(authoredByYou) });
	const total = data.prTotal ?? prs.length;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
		delivery === "syncing" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Note, {
			tone: "info",
			children: DRAWER_COPY.prs.syncing
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PrList, {
			prs,
			timeZone,
			listRef
		}),
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)(More, {
			shown: prs.length,
			total,
			limit,
			busy,
			capped: DRAWER_COPY.prs.capped(prs.length, total),
			onMore
		})
	] });
}
function SessionsView({ data, limit, busy, timeZone, listRef, onMore }) {
	const coverage = data.coverage;
	const providers = PROVIDERS.filter((provider) => coverage?.[provider] !== void 0);
	if (providers.length > 0 && providers.every((provider) => coverage?.[provider] === "future")) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Said, { children: PERIOD_NOT_HAPPENED });
	const notes = providers.flatMap((provider) => {
		const note = coverageNote(provider, coverage?.[provider]);
		return note ? [{
			provider,
			...note
		}] : [];
	});
	const sessions = data.sessions ?? [];
	const total = data.sessionTotal ?? sessions.length;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [notes.map((note) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Note, {
		tone: note.tone,
		children: note.text
	}, note.provider)), sessions.length === 0 ? canReportZero(coverage) && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Said, { children: DRAWER_COPY.sessions.none }) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SessionList, {
		sessions,
		timeZone,
		listRef
	}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(More, {
		shown: sessions.length,
		total,
		limit,
		busy,
		capped: DRAWER_COPY.sessions.capped(sessions.length, total),
		onMore
	})] })] });
}
// src/client/features/records-drawer/RecordsDrawer.tsx
/**
* The panel as designed: inset 8px from the viewport with large corners and the overlay shadow (Astryx's own is flush and
* square, with a hairline on the inner edge), the product's motion tokens on the slide and the scrim, and below 640px nearly the
* whole width (8px each side) where Astryx would keep a 56px reveal.
*/
var PANEL = "top-2 right-2 bottom-2 left-auto h-auto rounded-lg border-0 shadow-overlay duration-(--dur-drawer) ease-crew-drawer backdrop:bg-(--scrim) backdrop:duration-(--dur-drawer) backdrop:ease-crew-out max-[639px]:w-[calc(100dvw-1rem)]";
function RecordsDrawer() {
	const drawer = useRecordsDrawer();
	const { filters, ctx } = useFilters();
	const bootstrap = useBootstrap();
	const navigate = useNavigate();
	const dialog = (0, import_react.useRef)(null);
	const [shown, setShown] = (0, import_react.useState)(null);
	if (drawer.bucket !== null && drawer.bucket !== shown) setShown(drawer.bucket);
	const [leaving, setLeaving] = (0, import_react.useState)(false);
	const after = (0, import_react.useRef)(null);
	const [seen, setSeen] = (0, import_react.useState)(drawer.bucket);
	if (seen !== drawer.bucket) {
		setSeen(drawer.bucket);
		setLeaving(false);
	}
	const requestClose = (0, import_react.useCallback)((then) => {
		after.current = then ?? null;
		setLeaving(true);
	}, []);
	const onHostClosed = (0, import_react.useEffectEvent)(() => {
		const then = after.current;
		after.current = null;
		if (leaving) {
			drawer.close({ restoreFocus: then === null });
			then?.();
			setShown(null);
		} else if (drawer.bucket === null) setShown(null);
	});
	(0, import_react.useEffect)(() => {
		const element = dialog.current;
		if (!element) return;
		const onClosed = () => onHostClosed();
		element.addEventListener("close", onClosed);
		return () => element.removeEventListener("close", onClosed);
	}, []);
	const open = drawer.isOpen && !leaving;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Drawer, {
		ref: dialog,
		isOpen: open,
		onOpenChange: (next) => {
			if (!next) requestClose();
		},
		label: shown?.label ?? "",
		width: 520,
		padding: 0,
		className: PANEL,
		children: shown && filters && ctx && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RecordsPanel, {
			bucket: shown,
			filters,
			ctx,
			timeZone: bootstrap.data?.timezone ?? "UTC",
			onClose: () => requestClose(),
			onNavigate: (href) => requestClose(() => void navigate(href))
		})
	});
}
// src/client/app/IssueBadge.tsx
/**
* The count of sources that need attention, on the Sources nav item. The visible digit is hidden from assistive
* technology and the words are read instead, so the link's name is "Sources & repos, 2 issues". Nothing shows while the
* count is unknown or zero.
*/
function IssueBadge({ className }) {
	const count = useIssueCount();
	if (count === null || count === 0) return null;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: `inline-flex h-5 min-w-5 flex-none items-center justify-center rounded-full bg-warning-surface px-1.5 text-caption font-bold text-warning ${className ?? ""}`,
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
			"aria-hidden": "true",
			children: count
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
			className: "sr-only",
			children: [
				", ",
				count,
				" ",
				count === 1 ? "issue" : "issues"
			]
		})]
	});
}
// src/client/app/PhoneTabBar.tsx
function PhoneTabBar() {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
		"aria-label": "Sections",
		className: "fixed inset-x-0 bottom-0 z-[28] flex items-stretch gap-0.5 border-t border-border bg-surface pl-[max(6px,env(safe-area-inset-left))] pr-[max(6px,env(safe-area-inset-right))] pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] shadow-nav min-[720px]:hidden",
		children: PHONE_TABS.map((item) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(NavLink, {
			to: item.path,
			end: item.end,
			className: ({ isActive }) => cx("relative flex h-[52px] min-w-0 flex-1 basis-0 flex-col items-center justify-center gap-[3px] rounded-md px-0.5 text-caption no-underline transition-colors duration-[var(--dur-press)]", isActive ? "bg-selection-surface font-semibold text-ink [&_svg]:text-action" : "text-ink-muted"),
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, { name: item.icon }),
				item.shortLabel ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					"aria-hidden": "true",
					children: item.shortLabel
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "sr-only",
					children: item.label
				})] }) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: item.label }),
				item.id === "sources" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(IssueBadge, { className: "absolute top-0.5 left-[calc(50%+4px)] !h-[18px] !min-w-[18px] !px-1 text-[11px] leading-none" })
			]
		}, item.id))
	});
}
// src/client/app/SideNav.tsx
var NAV_LINK = "flex flex-none items-center gap-2.5 rounded-full px-3 text-label no-underline transition-colors duration-[var(--dur-press)]";
var SELECTED = "bg-selection-surface font-semibold text-ink [&_svg]:text-action";
var UNSELECTED = "text-ink-muted hover:bg-sunken hover:text-ink";
function workReviewSearch(current) {
	const next = new URLSearchParams({ section: "work-review" });
	for (const key of FILTER_KEYS) {
		const value = current.get(key);
		if (value !== null) next.set(key, value);
	}
	return `?${next}`;
}
function SideNav() {
	const { pathname, search } = useLocation();
	const desktop = useMediaQuery("(min-width: 1024px)");
	const params = new URLSearchParams(search);
	const reviewCurrent = desktop && matchPath("/delivery", pathname) !== null && params.get("section") === "work-review";
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("nav", {
		"aria-label": "Sections",
		className: "sticky top-[var(--appbar-h)] z-[25] row-start-2 col-start-1 hidden gap-1 overflow-x-auto bg-canvas pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] pb-2 pt-1 min-[720px]:flex min-[1024px]:h-[calc(100dvh-var(--appbar-h))] min-[1024px]:flex-col min-[1024px]:overflow-visible min-[1024px]:p-3 min-[1024px]:pb-4",
		children: NAV.map((item) => {
			const containsReview = item.id === "delivery" && reviewCurrent;
			return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_react.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)(NavLink, {
				to: item.path,
				end: item.end,
				"aria-current": containsReview ? "false" : void 0,
				className: ({ isActive }) => cx(NAV_LINK, "h-[34px] min-[1024px]:h-[38px]", containsReview ? "font-semibold text-ink hover:bg-sunken [&_svg]:text-action" : isActive ? SELECTED : UNSELECTED),
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
						name: item.icon,
						className: "flex-none"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "min-w-0 truncate",
						children: item.label
					}),
					item.id === "sources" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(IssueBadge, { className: "ml-auto" })
				]
			}), desktop && item.id === "delivery" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
				to: {
					pathname: item.path,
					search: workReviewSearch(params)
				},
				"aria-current": reviewCurrent ? "page" : void 0,
				className: cx(NAV_LINK, "ms-8 h-[34px]", reviewCurrent ? SELECTED : UNSELECTED),
				children: "Work Review"
			})] }, item.id);
		})
	});
}
// src/client/app/ShellLayout.tsx
var TAB_BAR_CLEARANCE = "calc(var(--bottomnav-h) + env(safe-area-inset-bottom, 0px))";
/**
* The review shell: skip link, app bar, navigation, main, then the phone tab bar. DOM order is visual
* order at every width: the tab bar is last because it is drawn at the bottom.
*
* Phone rules that belong to the shell rather than to any one screen (design-to-code › Responsive and accessibility decisions):
* the page leaves room for the tab bar and the device's insets, toasts sit above the tab bar, and a text field is 16px so iOS
* does not zoom the page when it takes focus (a field a screen draws smaller is raised here, the one place that sees them all).
*/
function ShellLayout() {
	const { pathname, search } = useLocation();
	const { state } = useNavigation();
	const phone = useMediaQuery("(max-width: 719px)");
	const filterBar = (0, import_react.useMemo)(() => {
		const groups = filterGroupsFor(pathname, search);
		return groups.length > 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(FilterBar, { groups }) : null;
	}, [pathname, search]);
	const layerInset = (0, import_react.useMemo)(() => phone ? { blockEnd: TAB_BAR_CLEARANCE } : void 0, [phone]);
	const { data: bootstrap } = useBootstrap();
	if (bootstrap && !bootstrap.setupComplete) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Navigate, {
		to: SETUP_PATH,
		replace: true
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LayerProvider, {
		inset: layerInset,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(RecordsDrawerProvider, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(FilterSlotProvider, {
			value: filterBar,
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "grid min-h-dvh max-[719px]:[&_input]:text-[16px] max-[719px]:[&_select]:text-[16px] max-[719px]:[&_textarea]:text-[16px] grid-cols-[minmax(0,1fr)] grid-rows-[var(--appbar-h)_auto_1fr] min-[1024px]:grid-cols-[var(--sidenav-w)_minmax(0,1fr)] min-[1024px]:grid-rows-[var(--appbar-h)_1fr]",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("a", {
						href: "#main",
						className: "sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-[100] focus:rounded-sm focus:bg-surface focus:px-3 focus:py-2 focus:shadow-overlay",
						children: "Skip to content"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AppBar, {}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(SideNav, {}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
						id: "main",
						tabIndex: -1,
						className: "row-start-3 min-w-0 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pt-3 pb-[calc(var(--space-3xl)+var(--bottomnav-h)+env(safe-area-inset-bottom))] min-[720px]:pl-[max(1.5rem,env(safe-area-inset-left))] min-[720px]:pr-[max(1.5rem,env(safe-area-inset-right))] min-[720px]:pt-4 min-[720px]:pb-12 min-[1024px]:col-start-2 min-[1024px]:row-start-2",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
							className: "max-w-[var(--content-max)]",
							children: [
								(!phone || pathname !== "/") && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RefreshBanner, {}),
								state !== "idle" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RouteLoading, { inline: true }),
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Outlet, {})
							]
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PhoneTabBar, {})
				]
			})
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RecordsDrawer, {})] })
	});
}
// src/client/app/router.tsx
function deferredRoute(path, load) {
	return {
		path,
		lazy: async () => ({ Component: await load() }),
		HydrateFallback: RouteLoading,
		ErrorBoundary: RouteLoadError
	};
}
function LegacyWorkReviewRedirect() {
	const { search, hash } = useLocation();
	const params = new URLSearchParams(search);
	params.set("section", "work-review");
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Navigate, {
		replace: true,
		to: {
			pathname: "/delivery",
			search: `?${params}`,
			hash
		}
	});
}
var appRoutes = [{
	Component: RootLayout,
	children: [{
		path: "/",
		Component: ShellLayout,
		children: [
			{
				index: true,
				Component: OverviewRoute
			},
			{
				path: "work-review",
				Component: LegacyWorkReviewRedirect
			},
			deferredRoute("trends", async () => (await __vitePreload(async () => {
				const { TrendsRoute } = await import("./route-D1wyXA3-.js");
				return { TrendsRoute };
			}, __vite__mapDeps([0,1,2,3,4,5,6]), import.meta.url)).TrendsRoute),
			deferredRoute("delivery", async () => {
				const [{ DeliveryRoute }, { WorkReviewSection }] = await Promise.all([__vitePreload(() => import("./route-CTQ-P5Fx.js"), __vite__mapDeps([7,1,3,2,4,8,6,5,9]), import.meta.url), __vitePreload(() => import("./Section-DqirtNU8.js"), __vite__mapDeps([10,1,3,2,4,6,5]), import.meta.url)]);
				return function DeliveryWithWorkReview() {
					return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DeliveryRoute, { workReview: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(WorkReviewSection, {}) });
				};
			}),
			deferredRoute("usage", async () => (await __vitePreload(async () => {
				const { UsageRoute } = await import("./route-BalWBXad.js");
				return { UsageRoute };
			}, __vite__mapDeps([11,1,2,3,4,5,6,12,8]), import.meta.url)).UsageRoute),
			deferredRoute("hq", async () => (await __vitePreload(async () => {
				const { HqRoute } = await import("./route-uwd9Y93w.js");
				return { HqRoute };
			}, __vite__mapDeps([13,1,14,3,2,4]), import.meta.url)).HqRoute),
			deferredRoute("sources", async () => (await __vitePreload(async () => {
				const { SourcesRoute } = await import("./route-Bl3hsLQE.js");
				return { SourcesRoute };
			}, __vite__mapDeps([15,1,3,2,5,4,16,14,12]), import.meta.url)).SourcesRoute),
			{
				path: "*",
				Component: NotFoundRoute
			}
		]
	}, {
		path: "/setup",
		Component: SetupLayout,
		children: [{
			index: true,
			Component: SetupRoute
		}]
	}]
}];
function createAppRouter() {
	if (isOrcaPanel() && !isOrcaBrowser()) return createMemoryRouter(appRoutes, { initialEntries: ["/hq"] });
	return createBrowserRouter(appRoutes, isPaseoBrowser() ? { basename: PASEO_BROWSER_BASENAME } : void 0);
}
// src/client/main.tsx
var root = document.getElementById("root");
if (!root) throw new Error("index.html has no #root element");
var queryClient = createQueryClient();
var app = (0, import_client.createRoot)(root);
function render(content) {
	app.render(/* @__PURE__ */ (0, import_jsx_runtime.jsx)(import_react.StrictMode, { children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(QueryClientProvider, {
		client: queryClient,
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(DashboardAppearance, { children: content })
	}) }));
}
var router;
function renderDashboard(bootstrap, roster) {
	if (bootstrap) queryClient.setQueryData(queryKeys.bootstrap, bootstrap);
	if (roster) queryClient.setQueryData(queryKeys.hq, roster);
	router = createAppRouter();
	render(/* @__PURE__ */ (0, import_jsx_runtime.jsx)(RouterProvider$1, { router }));
}
function startOrcaBrowser() {
	const reopen = /* @__PURE__ */ (0, import_jsx_runtime.jsx)("main", {
		className: "mx-auto max-w-[44.5rem] px-4 pt-6",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
			className: "font-display text-title-page text-ink",
			tabIndex: -1,
			ref: (heading) => heading?.focus(),
			children: ORCA_BROWSER_REOPEN
		})
	});
	window.addEventListener("hashchange", () => {
		if (window.location.hash.startsWith("#hq=")) window.location.reload();
	});
	const opening = openOrcaBrowser(window, postOrcaBrowser);
	render(/* @__PURE__ */ (0, import_jsx_runtime.jsx)(OrcaLoading, { label: "Opening dashboard…" }));
	opening.then((opened) => {
		if (!opened) {
			render(reopen);
			return;
		}
		const lifetime = new AbortController();
		const end = () => lifetime.abort();
		bindDestination({
			state: "ready",
			session: "browser",
			hosts: [],
			label: opened.label,
			local: opened.local
		}, end, lifetime.signal, end);
		let checking = false;
		async function checkAccess() {
			if (document.hidden || checking) return;
			checking = true;
			try {
				await panelRequest("GET", "/api/bootstrap", void 0, lifetime.signal);
			} catch {
				end();
			} finally {
				checking = false;
			}
		}
		const check = setInterval(() => void checkAccess(), 3e4);
		document.addEventListener("visibilitychange", () => void checkAccess(), { signal: lifetime.signal });
		lifetime.signal.addEventListener("abort", () => {
			clearInterval(check);
			router?.dispose();
			queryClient.clear();
			render(reopen);
		}, { once: true });
		renderDashboard();
	});
}
var browserTab = isUniversal() && window.location.protocol === "http:" && window.location.hostname === "127.0.0.1" && window.location.port !== "" && document.querySelector("head > meta[name=\"hq-orca-browser\"][content=\"1\"]") !== null;
if (isOrcaPanel() && !browserTab) document.addEventListener("click", openPanelLink);
if (browserTab) startOrcaBrowser();
else if (isUniversal()) __vitePreload(async () => {
	const { startOrcaPanel } = await import("./OrcaConnection-BuYKrGuX.js");
	return { startOrcaPanel };
}, __vite__mapDeps([17,2,3,1]), import.meta.url).then(({ startOrcaPanel }) => startOrcaPanel(render, renderDashboard, () => {
	router?.dispose();
	queryClient.clear();
}));
else if (isPaseoBrowser()) {
	const session = openPaseoSession(window, () => {
		queryClient.clear();
		render(/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaseoBrowserStatus, {
			state: "reopen",
			focusHeading: true
		}));
	});
	render(/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaseoBrowserStatus, { state: "loading" }));
	session.then((opened) => opened ? renderDashboard() : render(/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaseoBrowserStatus, { state: "reopen" })), () => render(/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PaseoBrowserStatus, { state: "reopen" })));
} else renderDashboard();
export { CrewArt as $, ReviewAccount as A, reviewEmptyMessage as B, ReviewEvidenceCoverage as C, captureErrorKind as Ct, priorStateOf as D, useClaudePlanLimitsCheck as Dt, STATE_AFTER as E, useChatgptDisconnect as Et, useReviewAccount as F, MergedAt as G, waitingReviewConnection as H, useReviewAutomation as I, RowToggle as J, PR_COPY as K, useWorkReview as L, ReviewButton as M, reviewScopeKey as N, useEvidence as O, BrandMark as Ot, useChangeReviewAutomation as P, personLabel as Q, availableReviewConnections as R, CopyReview as S, sourceTag as St, LINK_SAVE_FAILED as T, useCapturePreview as Tt, DeliveryTable as U, reviewProviderName as V, LinkedSessions as W, focusRowToggle as X, evidenceId as Y, isLogin as Z, useAddRepo as _, PageHeader as _t, AntigravityLocations as a, StatusTag as at, useRepos as b, useSources as bt, GithubAppGuide as c, claudePlanPresentation as ct, signInCaption as d, useMediaQuery as dt, bucketRef as et, useChatgptSignIn as f, useModels as ft, problemOf as g, WRAPPING_LABEL as gt, githubRepoAccount as h, PaseoQuotaCard as ht, AntigravityDiscoveryRow as i, accountTag as it, GenerateReview as j, useLinkChange as k, SignInInstructions as l, limitHasReset as lt, useSetupDiscovery as m, useYear as mt, relationshipOf as n, AlignedChart as nt, RepoPicker as o, statusAppearance as ot, resetSetup as p, useSeries as pt, PrTitle as q, isPaseoBrowser as r, useNow as rt, GITHUB_APP_GUIDE_LABEL as s, CLAUDE_PLAN_COPY as st, SessionIdentity as t, useRecordsDrawer as tt, onDataMac as u, limitPercent as ut, useRecheckRepo as v, useRefresh as vt, ReviewReport as w, useCaptureChange as wt, useStopTracking as x, sourceRefreshFailed as xt, useRepoList as y, useServerRun as yt, reviewDataDisclosure as z };
