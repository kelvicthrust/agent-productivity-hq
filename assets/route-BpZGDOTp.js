import { r as __toESM } from "../host/runtime/app/dist/client/assets/rolldown-runtime-SbdDWaPq.js";
import { c as plural, d as formatDayLong, f as formatRange, h as cx, m as Icon, p as formatWeekday, s as int, t as compact, u as formatDay } from "./format-RH-vi_g2.js";
import { C as deliveryScopeLabel, E as usageScopeLabel, S as activityProvidersInScope, a as COVERAGE_PHRASES, d as PERIOD_NOT_HAPPENED, f as RANGE_NOTICES, t as Buddy, u as PERIOD_LABEL, w as providersInScope, x as PROVIDER_NAMES } from "./Buddy-BqwKr58e.js";
import { _t as PageHeader, bt as useSources, et as bucketRef, ft as useModels, mt as useYear, nt as AlignedChart, pt as useSeries, tt as useRecordsDrawer } from "./index-DK14nJL0.js";
import { t as useBootstrap } from "./bootstrap-B4unPHVR.js";
import { l as diffDays, m as weekStart, r as addDays, t as useFilters, x as ScopeLine } from "./filters-B7H_7hd0.js";
import { R as useSearchParams, it as require_react, m as Button, rt as require_jsx_runtime } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
// src/client/features/trends/copy.ts
var TRENDS_COPY = {
	title: "Trends",
	loading: "Loading trends…",
	/** After the heading: "This week · Nov 2 – Nov 8, 2026 · by day". */
	subtitle: (period, range, gran) => `${period} · ${range} · by ${gran}`,
	/** A card whose answer could not be read: its own words and its own Try again. */
	failed: {
		title: "Couldn’t load this",
		body: "Your records are still on this machine. Try again.",
		retry: "Try again"
	},
	year: {
		title: "A year of merges",
		/** After the delivery scope: "All repos · Authored by you · last 12 months · selected period outlined". */
		scope: "last 12 months · selected period outlined",
		loading: "Loading the year of merges",
		/** Cells are pointer targets and open the day's records in the drawer. */
		dayHint: "Click a day to see its records.",
		syncing: "Merged PRs are still being collected, so a day may show fewer merges than it had."
	},
	chart: { title: "Merged PRs and recorded local tokens" },
	/** The selected period, which the URL keeps (`sel`) and the chart marks; its records open in the drawer. */
	selection: {
		selected: "Selected period:",
		show: "Show records",
		clear: "Clear selection"
	},
	models: {
		title: "Recorded tokens by model",
		/** After the usage scope. */
		scope: "share within each provider; providers aren’t compared on one scale",
		loading: "Loading tokens by model",
		none: "No recorded sessions in scope.",
		antigravityUnavailable: "Token share by model unavailable"
	}
};
// src/client/features/trends/Panels.tsx
var import_jsx_runtime = require_jsx_runtime();
/** A card frame with its real title, for an answer that is on its way. */
function CardSkeleton({ title, loading, className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-label": title,
		"aria-busy": "true",
		className: cx("flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card", className),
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
/** What stands in a card's body when its answer could not be read. The card's title stays above it. */
function LoadFailed({ onRetry }) {
	const copy = TRENDS_COPY.failed;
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
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
				label: copy.retry,
				variant: "secondary",
				size: "sm",
				onClick: onRetry,
				className: "max-[719px]:min-h-11"
			})
		]
	});
}
// src/client/features/trends/ModelShares.tsx
var COPY$4 = TRENDS_COPY.models;
/** The fill of a model's bar. The hatch is the chart's: the series colour with light stripes. */
var FILL = {
	codex: { className: "bg-series-codex" },
	antigravity: { style: { background: "repeating-linear-gradient(90deg, var(--color-action) 0 3.6px, var(--color-selection-surface) 3.6px 5px)" } },
	claude: { style: { background: "repeating-linear-gradient(45deg, var(--color-series-claude) 0 3.5px, var(--color-hatch-light) 3.5px 5px)" } }
};
function ProviderShare({ provider, share }) {
	const rows = share?.rows ?? [];
	const coverage = share?.coverage;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex min-w-0 flex-col gap-2",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("h3", {
			className: "flex items-center gap-1.5 text-label font-semibold text-ink",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Buddy, {
				kind: provider,
				size: 15
			}), PROVIDER_NAMES[provider]]
		}), coverage === "none" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-copy text-ink-muted",
			children: COVERAGE_PHRASES.noLocalRecordsOnMachine
		}) : coverage === "unavailable" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-copy text-ink-muted",
			children: COVERAGE_PHRASES.historyUnavailableForPeriod
		}) : coverage === "future" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-copy text-ink-muted",
			children: PERIOD_NOT_HAPPENED
		}) : share?.rows === void 0 && provider === "antigravity" ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-copy text-ink-muted",
			children: COPY$4.antigravityUnavailable
		}) : rows.length === 0 ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-copy text-ink-muted",
			children: COPY$4.none
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
			className: "m-0 flex list-none flex-col gap-2 p-0",
			children: rows.map((row, index) => /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("li", {
				className: "grid grid-cols-[110px_minmax(0,1fr)_72px] items-center gap-3 text-data min-[720px]:grid-cols-[160px_minmax(0,1fr)_84px]",
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "truncate font-mono text-mono",
						title: row.model,
						children: row.model
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						"aria-hidden": "true",
						className: "h-2.5 overflow-hidden rounded-pill bg-sunken",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
							className: cx("block h-full rounded-pill", FILL[provider].className),
							style: {
								width: `${row.sharePercent ?? 0}%`,
								...FILL[provider].style
							}
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
						className: "text-right tabular-nums",
						children: [
							compact(row.tokens),
							" ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
								className: "text-caption text-ink-muted",
								children: [row.sharePercent ?? 0, "%"]
							})
						]
					})
				]
			}, row.model ?? index))
		})]
	});
}
function ModelShares({ filters }) {
	const models = useModels(filters);
	const data = models.data;
	if (!data) return models.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
			className: "font-display text-title-section text-ink",
			children: COPY$4.title
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoadFailed, { onRetry: () => void models.refetch() })]
	}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardSkeleton, {
		title: COPY$4.title,
		loading: COPY$4.loading
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		"aria-labelledby": "tr-models-title",
		"aria-busy": models.isFetching || void 0,
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "min-w-0",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				id: "tr-models-title",
				className: "font-display text-title-section text-ink",
				children: COPY$4.title
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScopeLine, {
				usage: filters,
				children: COPY$4.scope
			})]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "grid grid-cols-1 gap-4 min-[1024px]:grid-cols-2",
			children: [providersInScope(filters.provider).map((provider) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProviderShare, {
				provider,
				share: data[provider]
			}, provider)), data.antigravity && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ProviderShare, {
				provider: "antigravity",
				share: data.antigravity
			})]
		})]
	});
}
// src/client/features/trends/Notice.tsx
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
// src/client/features/trends/TrendsChart.tsx
var import_react = /* @__PURE__ */ __toESM(require_react(), 1);
var COPY$3 = TRENDS_COPY;
var NONE = [];
/** Puts keyboard focus on a bucket of the chart (or its table row) by position. */
function focusBucketIn(card, index) {
	card?.querySelector(`[data-bucket-index="${index}"]`)?.focus();
}
function withSel(params, start) {
	const next = new URLSearchParams(params);
	if (start === null) next.delete("sel");
	else next.set("sel", start);
	return next;
}
function TrendsChart({ filters }) {
	const series = useSeries(filters);
	const drawer = useRecordsDrawer();
	const [params, setParams] = useSearchParams();
	const card = (0, import_react.useRef)(null);
	const buckets = series.data?.buckets ?? NONE;
	const sel = params.get("sel");
	const found = sel === null ? -1 : buckets.findIndex((bucket) => bucket.start === sel);
	const selectedIndex = found >= 0 ? found : null;
	const selected = selectedIndex === null ? null : buckets[selectedIndex];
	const open = (index, returnFocus) => {
		const bucket = buckets[index];
		if (!bucket) return;
		drawer.open(bucketRef("trends", bucket, index), returnFocus ? { returnFocus } : void 0);
	};
	const select = (index) => {
		const bucket = buckets[index];
		if (!bucket) return;
		setParams((current) => withSel(current, bucket.start));
		open(index, () => focusBucketIn(card.current, index));
	};
	const focusAfterClear = (0, import_react.useRef)(null);
	const clear = () => {
		focusAfterClear.current = selectedIndex;
		setParams((current) => withSel(current, null));
	};
	(0, import_react.useEffect)(() => {
		if (selectedIndex !== null || focusAfterClear.current === null) return;
		focusBucketIn(card.current, focusAfterClear.current);
		focusAfterClear.current = null;
	}, [selectedIndex]);
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		ref: card,
		"aria-busy": series.isFetching || void 0,
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(AlignedChart, {
			buckets,
			selectedIndex,
			onSelect: select,
			title: COPY$3.chart.title,
			scope: `PRs: ${deliveryScopeLabel(filters)} · Tokens: ${usageScopeLabel(filters)}`,
			unavailableText: series.data?.unavailableText ?? null,
			state: series.isPending ? "loading" : series.isError && !series.data ? "error" : "ready",
			onRetry: () => void series.refetch()
		}), selected && selectedIndex !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
			className: "flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-border pt-3",
			children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "min-w-0 text-copy text-ink-muted",
				children: [
					COPY$3.selection.selected,
					" ",
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
						className: "font-semibold text-ink",
						children: selected.label
					})
				]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-center gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: COPY$3.selection.clear,
					variant: "ghost",
					size: "sm",
					onClick: clear,
					className: "max-[719px]:min-h-11"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Button, {
					label: COPY$3.selection.show,
					variant: "primary",
					size: "sm",
					onClick: () => open(selectedIndex),
					className: "max-[719px]:min-h-11"
				})]
			})]
		})]
	});
}
// src/client/components/YearGrid.tsx
/**
* The prototype's constants, which are also the smallest sizes: 14px between cells, an 11px cell, 30px for the weekday labels,
* 18px for the month labels. `gap` is the space between cells, so a wider step gives a wider cell.
*/
var YEAR_GEOMETRY = {
	step: 14,
	cell: 11,
	padLeft: 30,
	padTop: 18,
	gap: 3,
	maxStep: 22
};
var MONTHS = [
	"Jan",
	"Feb",
	"Mar",
	"Apr",
	"May",
	"Jun",
	"Jul",
	"Aug",
	"Sep",
	"Oct",
	"Nov",
	"Dec"
];
/** Monday first. Only Mon, Wed and Fri are written beside the rows, as in the prototype. */
var WEEKDAYS = [
	"Mon",
	"Tue",
	"Wed",
	"Thu",
	"Fri",
	"Sat",
	"Sun"
];
var LABELLED_ROWS = /* @__PURE__ */ new Set([
	0,
	2,
	4
]);
/** Two month labels are never closer than this many week columns, so "Nov" and "Dec" cannot overlap. */
var MONTH_LABEL_GAP = 3;
/** The colour step of a day's count: 0, 1, 2, 3, or 4 for four and over. */
var levelOf = (count) => count <= 0 ? 0 : count >= 4 ? 4 : count;
/** Where every day from `start` to `today` goes, and what to write around them. */
function layoutYearGrid(input) {
	const { padLeft, padTop, gap } = YEAR_GEOMETRY;
	const empty = input.today < input.start;
	const first = weekStart(input.start);
	const offset = empty ? 0 : diffDays(first, input.start);
	const days = empty ? 0 : diffDays(input.start, input.today) + 1;
	const columns = empty ? 0 : Math.floor((offset + days - 1) / 7) + 1;
	const step = columns > 0 && input.width ? Math.min(YEAR_GEOMETRY.maxStep, Math.max(YEAR_GEOMETRY.step, Math.floor((input.width - padLeft) / columns))) : YEAR_GEOMETRY.step;
	const cell = step - gap;
	const height = padTop + 7 * step;
	const weekdays = WEEKDAYS.flatMap((text, row) => LABELLED_ROWS.has(row) ? [{
		text,
		x: 0,
		y: padTop + row * step + Math.round(cell / 2 + 3.5)
	}] : []);
	if (empty) return {
		step,
		cell,
		width: padLeft,
		height,
		columns: 0,
		cells: [],
		months: [],
		weekdays
	};
	const { range } = input;
	const cells = [];
	const months = [];
	let lastMonthCol = -9;
	for (let index = 0; index < days; index += 1) {
		const date = addDays(input.start, index);
		const col = Math.floor((offset + index) / 7);
		const row = (offset + index) % 7;
		const x = padLeft + col * step;
		const y = padTop + row * step;
		if (date.slice(8) === "01" && col - lastMonthCol >= MONTH_LABEL_GAP) {
			months.push({
				text: MONTHS[Number(date.slice(5, 7)) - 1],
				x,
				y: 11
			});
			lastMonthCol = col;
		}
		const count = input.counts[date] ?? 0;
		cells.push({
			date,
			col,
			row,
			x,
			y,
			count,
			level: levelOf(count),
			inRange: range !== void 0 && date >= range.start && date <= range.end
		});
	}
	return {
		step,
		cell,
		width: padLeft + columns * step,
		height,
		columns,
		cells,
		months,
		weekdays
	};
}
/** What a cell's `<title>` says: "Mon, Nov 2, 2026: 3 merged PRs". */
function cellTitle(cell) {
	return `${WEEKDAYS[cell.row]}, ${formatDayLong(cell.date)}: ${cell.count} merged ${plural(cell.count, "PR")}`;
}
/**
* The picture in words (ported from app.js `yearCard`): the total, how many days had a merge, the busiest day, and, when a
* period is selected, that its days are outlined. This is the SVG's accessible name.
*/
function yearSummary(data, outlined) {
	const busiest = data.busiestDay;
	return [
		`Merged PRs per day for the last 12 months: ${int(data.total)} in total across ${int(data.daysWithMerge)} ${plural(data.daysWithMerge, "day")}.`,
		busiest?.date !== void 0 && busiest.count !== void 0 ? `Busiest day ${formatDayLong(busiest.date)} with ${busiest.count}.` : null,
		outlined ? "Days in the selected period are outlined." : null
	].filter((part) => part !== null).join(" ");
}
var COPY$2 = {
	scrollerLabel: "A year of merges, scrolls sideways",
	fewer: "Fewer",
	more: "More",
	hint: "Scroll sideways to see the full year; it opens on the newest weeks."
};
/** The edge cue (ported from app.css `.year-wrap`): a shadow on each side with more to scroll, drawn with background layers. */
var SCROLL_CUE = [
	"linear-gradient(to right, var(--color-surface), transparent) left center / 24px 100% no-repeat local",
	"linear-gradient(to left, var(--color-surface), transparent) right center / 24px 100% no-repeat local",
	"radial-gradient(farthest-side at 0 50%, var(--scroll-edge), transparent) left center / 10px 100% no-repeat scroll",
	"radial-gradient(farthest-side at 100% 50%, var(--scroll-edge), transparent) right center / 10px 100% no-repeat scroll"
].join(", ");
var LEVEL_FILL = {
	0: "fill-sunken",
	1: "fill-heat-1",
	2: "fill-heat-2",
	3: "fill-heat-3",
	4: "fill-heat-4"
};
var LEVEL_SWATCH = {
	0: "bg-sunken",
	1: "bg-heat-1",
	2: "bg-heat-2",
	3: "bg-heat-3",
	4: "bg-heat-4"
};
/** "Fewer ▢▢▢▢▢ More": the five colour steps. Decorative; the counts are in each cell's title and the summary. */
function YearLegend({ className }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		"aria-hidden": "true",
		className: cx("flex items-center gap-1 text-caption text-ink-muted", className),
		children: [
			COPY$2.fewer,
			[
				0,
				1,
				2,
				3,
				4
			].map((level) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("i", { className: cx("inline-block size-[11px] rounded-[3px]", LEVEL_SWATCH[level]) }, level)),
			COPY$2.more
		]
	});
}
function YearGrid({ data, range, onSelectDay, dayHint, className }) {
	const scroller = (0, import_react.useRef)(null);
	const [available, setAvailable] = (0, import_react.useState)(0);
	(0, import_react.useLayoutEffect)(() => {
		const element = scroller.current;
		if (!element) return;
		const measure = () => setAvailable(Math.floor(element.clientWidth));
		measure();
		if (typeof ResizeObserver === "undefined") return;
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, []);
	const layout = layoutYearGrid({
		start: data.start,
		today: data.today,
		counts: data.counts,
		range,
		width: available
	});
	const summary = yearSummary(data, range !== void 0);
	const busiest = data.busiestDay;
	(0, import_react.useLayoutEffect)(() => {
		const element = scroller.current;
		if (element) element.scrollLeft = element.scrollWidth;
	}, [layout.width]);
	const select = onSelectDay ? (event) => {
		const day = (event.target instanceof Element ? event.target.closest("[data-day]") : null)?.getAttribute("data-day");
		if (day) onSelectDay(day);
	} : void 0;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: cx("flex min-w-0 flex-col gap-2", className),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
			ref: scroller,
			role: "region",
			"aria-label": COPY$2.scrollerLabel,
			tabIndex: 0,
			className: "overflow-x-auto pb-1",
			style: { background: SCROLL_CUE },
			children: /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("svg", {
				role: "img",
				"aria-label": summary,
				width: layout.width,
				height: layout.height,
				viewBox: `0 0 ${layout.width} ${layout.height}`,
				className: "block max-w-none",
				onClick: select,
				children: [
					layout.weekdays.map((label) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
						x: label.x,
						y: label.y,
						className: "fill-ink-muted text-[11px]",
						children: label.text
					}, label.text)),
					layout.months.map((label) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("text", {
						x: label.x,
						y: label.y,
						className: "fill-ink-muted text-[11px]",
						children: label.text
					}, label.x)),
					layout.cells.map((cell) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("g", {
						"data-day": cell.date,
						className: cx("group/cell", onSelectDay && "cursor-pointer"),
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("rect", {
							x: cell.x,
							y: cell.y,
							width: layout.cell,
							height: layout.cell,
							rx: 3,
							className: cx(LEVEL_FILL[cell.level], cell.inRange && "stroke-ink stroke-[1.2]", onSelectDay && "group-hover/cell:stroke-action group-hover/cell:stroke-[1.5]"),
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("title", { children: cellTitle(cell) })
						})
					}, cell.date))
				]
			})
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
			className: "flex flex-wrap gap-x-6 gap-y-2 text-caption text-ink-muted",
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
						className: "text-label font-bold text-ink",
						children: int(data.total)
					}),
					" merged",
					" ",
					plural(data.total, "PR")
				] }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
						className: "text-label font-bold text-ink",
						children: int(data.daysWithMerge)
					}),
					" ",
					plural(data.daysWithMerge, "day"),
					" with a merge"
				] }),
				busiest?.date !== void 0 && busiest.count !== void 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
					"Busiest day ",
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("b", {
						className: "text-label font-bold text-ink",
						children: formatDay(busiest.date)
					}),
					" (",
					busiest.count,
					")"
				] }),
				onSelectDay && dayHint && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { children: dayHint }),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
					className: "min-[720px]:hidden",
					children: COPY$2.hint
				})
			]
		})]
	});
}
// src/client/features/trends/YearCard.tsx
var COPY$1 = TRENDS_COPY.year;
/** What the drawer is told about a day pressed in the grid: that day, as its own bucket of one. */
function dayRef(date) {
	return {
		chart: "trends",
		index: -1,
		start: date,
		end: date,
		label: `${formatWeekday(date)}, ${formatDayLong(date)}`
	};
}
function YearCard({ filters }) {
	const year = useYear(filters);
	const drawer = useRecordsDrawer();
	const card = (0, import_react.useRef)(null);
	const data = year.data;
	if (data?.delivery === "none") return null;
	if (!data) return year.isError ? /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
			className: "font-display text-title-section text-ink",
			children: COPY$1.title
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LoadFailed, { onRetry: () => void year.refetch() })]
	}) : /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CardSkeleton, {
		title: COPY$1.title,
		loading: COPY$1.loading
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		ref: card,
		"aria-labelledby": "tr-year-title",
		"aria-busy": year.isFetching || void 0,
		className: "flex min-w-0 flex-col gap-3 rounded-md border border-border bg-surface p-4 shadow-card",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-start justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "min-w-0",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						id: "tr-year-title",
						className: "font-display text-title-section text-ink",
						children: COPY$1.title
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(ScopeLine, {
						delivery: filters,
						children: COPY$1.scope
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(YearLegend, {})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YearGrid, {
				data,
				range: {
					start: filters.start,
					end: filters.end
				},
				dayHint: COPY$1.dayHint,
				onSelectDay: (date) => drawer.open(dayRef(date), { returnFocus: () => card.current?.querySelector("[role=\"region\"]")?.focus() })
			}),
			data.delivery === "syncing" && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "text-caption text-ink-muted",
				children: COPY$1.syncing
			})
		]
	});
}
// src/client/features/trends/route.tsx
var COPY = TRENDS_COPY;
/** The notices above the cards: no local records at all, history that starts after the period does, and the repo filter. */
function rangeNotices(sources, filters) {
	const inScope = activityProvidersInScope(filters.provider);
	const oldest = (provider) => sources.find((source) => source.id === provider)?.oldestDate ?? null;
	const notices = [];
	if (!inScope.some(oldest)) notices.push({
		tone: "warn",
		text: RANGE_NOTICES.noLocalRecords
	});
	else {
		const starts = inScope.flatMap((provider) => {
			const from = oldest(provider);
			return from && filters.start < from ? [`${PROVIDER_NAMES[provider]} from ${formatDayLong(from)}`] : [];
		});
		if (starts.length > 0) notices.push({
			tone: "info",
			text: RANGE_NOTICES.historyStarts(starts.join("; "))
		});
	}
	if (filters.repos.length > 0) notices.push({
		tone: "info",
		text: RANGE_NOTICES.repoFilter
	});
	return notices;
}
function TrendsRoute() {
	const { filters, period } = useFilters();
	const bootstrap = useBootstrap().data;
	const sources = useSources().data?.sources;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "flex flex-col gap-4",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(PageHeader, {
			title: COPY.title,
			subtitle: filters && period ? COPY.subtitle(PERIOD_LABEL[period], formatRange(filters.start, filters.end), filters.gran) : void 0
		}), !filters || !bootstrap ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			role: "status",
			className: "text-copy text-ink-muted",
			children: COPY.loading
		}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [
			sources && rangeNotices(sources, filters).map((notice) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Notice, {
				tone: notice.tone,
				children: notice.text
			}, notice.text)),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(YearCard, { filters }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(TrendsChart, { filters }),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)(ModelShares, { filters })
		] })]
	});
}
export { TrendsRoute };
