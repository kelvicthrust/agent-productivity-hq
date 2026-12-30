import { O as object, Q as useQuery, b as _enum } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
import { L as Instant, j as BootstrapResponse } from "./format-B0ID5lfq.js";
import { j as apiGet, k as queryKeys } from "./Buddy-K_Y5Dlae.js";
// src/shared/contracts/link-health.ts
var LinkRebuildResult = _enum([
	"pending",
	"succeeded",
	"failed",
	"interrupted"
]);
var LinkHealth = object({
	state: _enum([
		"fresh",
		"stale",
		"unavailable"
	]),
	lastSuccessfulAt: Instant.nullable()
});
// src/client/lib/bootstrap.ts
/** What the shell needs to start: today in the report timezone, the lookback, setup state and what needs attention. */
function useBootstrap() {
	return useQuery({
		queryKey: queryKeys.bootstrap,
		queryFn: ({ signal }) => apiGet("/api/bootstrap", BootstrapResponse, { signal })
	});
}
/** The number of things that need attention, or null while it is not known (loading or the app was not reachable). */
function useIssueCount() {
	const { data } = useBootstrap();
	return data ? data.issues.length : null;
}
export { LinkRebuildResult as i, useIssueCount as n, LinkHealth as r, useBootstrap as t };
