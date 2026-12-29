import { C as boolean, N as url, O as object, S as array, b as _enum, j as string } from "../host/runtime/app/dist/client/assets/libraries-CFJx301J.js";
import { B as Provider, I as DeliveryCoverage, L as Instant, R as Int, U as UsageCoverage, V as Scope, z as LinkClass } from "./format-RH-vi_g2.js";
import { r as LinkHealth } from "./bootstrap-B4unPHVR.js";
import { _ as Session } from "./filters-B7H_7hd0.js";
// src/shared/contracts/prs.ts
var PullRequest = object({
	/** The GitHub node id. */
	id: string(),
	repo: string(),
	number: Int,
	title: string(),
	url: url(),
	mergedAt: Instant,
	author: string().nullable(),
	mergedBy: string().nullable(),
	authoredByMe: boolean(),
	linkClass: LinkClass,
	/** Evidence plus owner links. */
	linkedSessionCount: Int,
	suggestedCount: Int,
	providers: array(Provider)
});
var EvidenceItem = object({
	session: Session,
	effectiveClass: _enum([
		"evidence",
		"owner",
		"suggested",
		"rejected"
	]),
	/** The computed claim, kept even when the owner overrides it. */
	sourceClass: _enum(["evidence", "suggested"]).nullable().optional(),
	basis: _enum([
		"pr_reference",
		"commit_match",
		"same_branch",
		"same_repo_window",
		"owner"
	]),
	basisText: string(),
	actions: array(_enum([
		"confirm",
		"dismiss",
		"reject",
		"restore",
		"remove"
	]))
});
var PrsResponse = object({
	scope: Scope.optional(),
	linkHealth: LinkHealth,
	counts: object({
		all: Int.optional(),
		evidence: Int.optional(),
		owner: Int.optional(),
		suggested: Int.optional(),
		unlinked: Int.optional()
	}).optional(),
	items: array(PullRequest).optional(),
	nextCursor: string().nullable().optional(),
	inaccessibleRepos: array(string()).optional()
});
var PrDetailResponse = object({
	pr: PullRequest.optional(),
	evidence: array(EvidenceItem).optional(),
	/** Local sessions in the same repo up to 3 days before the merge, not already listed. */
	candidates: array(Session).max(30).optional()
});
object({ decision: _enum([
	"confirmed",
	"rejected",
	"dismissed"
]) });
var RecordsResponse = object({
	scope: Scope.optional(),
	prs: array(PullRequest).optional(),
	prTotal: Int.optional(),
	sessions: array(Session).optional(),
	sessionTotal: Int.optional(),
	coverage: object({
		codex: UsageCoverage.optional(),
		claude: UsageCoverage.optional(),
		antigravity: UsageCoverage.optional(),
		delivery: DeliveryCoverage.optional()
	}).optional()
});
export { RecordsResponse as a, PullRequest as i, PrDetailResponse as n, PrsResponse as r, EvidenceItem as t };
