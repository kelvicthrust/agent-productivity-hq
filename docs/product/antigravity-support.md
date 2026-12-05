# Antigravity support in Agent HQ

HQ reports retained Antigravity CLI usage from the installation host and reads agent snapshots
and plan limits from Paseo. **Antigravity** is the harness. **Gemini 4 Neon** is one model, and HQ
reports the model recorded for each activity. The
[ACP-only boundary](../tech/data-and-sources.md#antigravity-integration-boundary) governs any runtime
invocation.

## What the user can see

| Surface | Current behavior |
| --- | --- |
| Setup and Sources & repos | Discover transcript files on the host without starting Antigravity or requesting sign-in. Show checked locations, check time, and incomplete scans. App and IDE records are discovery-only. Sources names the CLI token categories and their coverage. |
| Live HQ | Show a rabbit in the browser and Paseo for Antigravity agents reported by Paseo (with the recorded model and thinking option when available) and for open Antigravity CLI transcripts read passively in memory. Deduplicate a Paseo agent against its CLI transcript by decoded conversation ID so Paseo supplies reported state and metadata while the transcript adds live activity. Nest live CLI subagents under their parent in the roster and scene using the parent's `invoke_subagent` claims. Open a conversation from Paseo itself. |
| Overview, Trends, and Usage | Filter by Antigravity and inspect charts, tables, models, and session records. The Antigravity total is recorded input plus output. Cache reads appear separately when every step in scope records them. Thinking and cache-write counts are unavailable. If a step lacks recorded input or output, the total for its scope is unavailable. Coverage is limited to retained CLI records. Totals are separate by provider, and Antigravity sessions appear under Unknown repo. Antigravity agents launched from Paseo join their saved CLI sessions by conversation ID to supply titles, workspace labels, and Paseo parent links. A CLI subagent appears as a native subagent of the conversation that started it (native links outrank Paseo parents), and each keeps its own tokens. In Overview, when Antigravity coverage is `partial` or `stale`, Root sessions and Child agents show counts and rabbit icons from retained CLI records (with top-level CLI conversations counted under unknown relationship and qualified when the source is stale or retained-only). If a subagent has no top-level session in view, its Usage row names where its immediate parent is: "parent under Unknown relationship" when the parent is listed there, "parent listed in this group" when the parent is another such row in the same group, and "parent outside current filters" when the parent isn't shown. |
| Subscription limits | In the Paseo plugin and its browser dashboard, show current weekly limits from the host's configured Antigravity quota source, with model-group labels, reset times, and freshness. Without a current Paseo reading, show plan limits as unavailable. |

## Capabilities that still require verification

- **Session attribution and Work Review evidence.** Imported CLI records are used for reporting.
  Joining live activity to local history requires verified conversation identity. Adding Antigravity
  to PR links or Work Review session evidence requires verified evidence and the applicable consent,
  with the existing rules for suggestions, owner decisions, citations, and retention. Count each
  merged PR once and keep its session tokens separate.
- **Generate with Neon.** An eligible action must verify the selected Neon model and meet Work Review
  execution, evidence, account, and disclosure requirements. It uses the existing app session and
  Google-owned sign-in and requires no Agent Memory or other tool access.

The [implementation plan](../implementation/antigravity-plan.md) records the checks for each
capability.

## Scope of ACP-only support

HQ uses the official, unmodified `agy acp` subprocess over local stdio for any Antigravity invocation, including setup, checks and operations requested through Paseo. The one exception is Paseo's cached usage report, which can run an installed Antigravity quota plugin and Paseo's own `agy --version` status probe. [Boundary](../tech/data-and-sources.md#antigravity-integration-boundary) Paseo v0.18.2 removed the bundled print-mode quota adapter and still uses `agy --version` for provider status and installation checks. Access to existing Paseo snapshots depends on verification of the exact passive operation. [Earlier quota adapter](https://github.com/getpaseo/paseo/blob/v0.17.1/plugins/antigravity-provider/server/usage.ts#L100-L115), [v0.18.2 provider registration](https://github.com/getpaseo/paseo/blob/v0.18.2/plugins/antigravity-provider/index.server.ts), [v0.18.2 version probe](https://github.com/getpaseo/paseo/blob/v0.18.2/plugins/antigravity-provider/server/provider.ts#L109-L129).

HQ never selects Claude in Antigravity, even if it appears in the model catalog. Passive reports can accurately identify the model an existing session recorded. Any later Neon action requires the selected Neon model and effort to be verified in the active ACP session.

Google's Additional Terms §6 permits running the unmodified harness via supported interfaces, including ACP. The current FAQ also lists print mode as a permitted interface for the unmodified harness. HQ's ACP-only rule excludes it. Google's restrictions on credential reuse, runtime bypass, raw model proxying and shared entitlements apply regardless of transport. [Antigravity Additional Terms](https://antigravity.google/terms/), [Google FAQ](https://antigravity.google/docs/faq/#can-i-use-antigravity-cli-headless-mode-from-another-harness-or-share-accounts).

[Implementation milestones and checks](../implementation/antigravity-plan.md) · [Feasibility research](../research/gemini-antigravity.md)
