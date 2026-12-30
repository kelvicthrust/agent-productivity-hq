import { c as LINK_LABELS } from "./Buddy-K_Y5Dlae.js";
import { h as cx, m as Icon } from "./format-B0ID5lfq.js";
import { rt as require_jsx_runtime } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
// src/client/components/LinkBadge.tsx
var import_jsx_runtime = require_jsx_runtime();
var BADGE = {
	evidence: {
		icon: "dotSolid",
		style: "border-transparent bg-selection-surface text-action"
	},
	owner: {
		icon: "check",
		style: "bg-surface text-ink border-ink"
	},
	suggested: {
		icon: "dotDashed",
		style: "bg-surface text-ink-muted border-dashed border-control-border"
	},
	unlinked: {
		icon: "dash",
		style: "border-transparent bg-sunken text-ink-muted"
	},
	rejected: {
		icon: "close",
		style: "bg-surface text-ink-muted border-border-strong line-through"
	}
};
function LinkBadge({ kind, className }) {
	const { icon, style } = BADGE[kind];
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
		className: cx("inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-full border pl-[7px] pr-[9px] text-caption font-semibold", style, className),
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Icon, {
			name: icon,
			size: 12
		}), LINK_LABELS[kind]]
	});
}
export { LinkBadge as t };
