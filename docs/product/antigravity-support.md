# Antigravity support in Agent HQ

The first target is Antigravity CLI usage on the HQ host and read-only enrichment from Paseo. **Antigravity** identifies the harness. **Gemini 4 Neon** identifies a model, and HQ uses the model recorded for the relevant activity. The [ACP-only boundary](../tech/data-and-sources.md#antigravity-integration-boundary) applies across the accepted rollout. Each capability must satisfy the checks in the [implementation plan](../implementation/antigravity-plan.md).

## What the user can see

| Surface | Rollout behavior |
| --- | --- |
| Setup and Sources & repos | Discover the CLI and candidate local records without starting Antigravity or requesting sign-in. Show each checked surface, the last check and any incomplete scans. History, token totals and plan limits are unavailable until their checks pass. |
| Live HQ | Show Antigravity with a distinct label and matching scene art in the dashboard and Paseo. The passive phase reports existing snapshots and leaves Antigravity chat opening to Paseo. Join local activity on verified conversation identity once available. Mark local status as inferred and show reported approvals only where Paseo supplies them. |
| Overview, Trends, and Usage | Add Antigravity to filters, per-harness metrics, charts and accessible equivalents, repo and session drill-downs, model breakdowns, and coverage. Show verified activity with token totals unavailable wherever historical accounting is unverified. ACP counters from individual prompts do not establish backfill or account coverage. |
| Delivery and Work Review evidence | Include verified Antigravity evidence in PR links and in reviews generated through eligible providers under the applicable consent. Reuse the current rules for suggested links, owner decisions, citations, and retention. Count a merged PR once and keep its session tokens separate. |
| Subscription limits | In Paseo, show the weekly limits Paseo reports from an installed Antigravity quota source, with its window labels, reset times and freshness. Otherwise show plan limits as unavailable. HQ itself never queries Antigravity quota. [Boundary](../tech/data-and-sources.md#antigravity-integration-boundary) |
| Generate with Neon | Keep unavailable until a task with a confirmed Neon model meets Work Review execution, evidence, account, and disclosure requirements. An eligible action uses the existing app session and Google-owned sign-in. It requires no Agent Memory or other tool access. |

## Scope of ACP-only support

HQ uses the official, unmodified `agy acp` subprocess over local stdio for any Antigravity invocation, including setup, checks and operations requested through Paseo. The one exception is Paseo's cached usage report, which can run an installed Antigravity quota plugin and Paseo's own `agy --version` status probe. [Boundary](../tech/data-and-sources.md#antigravity-integration-boundary) Paseo v0.18.2 removed the bundled print-mode quota adapter and still uses `agy --version` for provider status and installation checks. Access to existing Paseo snapshots depends on verification of the exact passive operation. [Earlier quota adapter](https://github.com/getpaseo/paseo/blob/v0.17.1/plugins/antigravity-provider/server/usage.ts#L100-L115), [v0.18.2 provider registration](https://github.com/getpaseo/paseo/blob/v0.18.2/plugins/antigravity-provider/index.server.ts), [v0.18.2 version probe](https://github.com/getpaseo/paseo/blob/v0.18.2/plugins/antigravity-provider/server/provider.ts#L109-L129).

HQ never selects Claude in Antigravity, even if it appears in the model catalog. Passive reports can accurately identify the model an existing session recorded. Any later Neon action requires the selected Neon model and effort to be verified in the active ACP session.

Google's Additional Terms §6 permits running the unmodified harness via supported interfaces, including ACP. The current FAQ also lists print mode as a permitted interface for the unmodified harness. HQ's ACP-only rule excludes it. Google's restrictions on credential reuse, runtime bypass, raw model proxying and shared entitlements apply regardless of transport. [Antigravity Additional Terms](https://antigravity.google/terms/), [Google FAQ](https://antigravity.google/docs/faq/#can-i-use-antigravity-cli-headless-mode-from-another-harness-or-share-accounts).

[Implementation milestones and checks](../implementation/antigravity-plan.md) · [Feasibility research](../research/gemini-antigravity.md)
