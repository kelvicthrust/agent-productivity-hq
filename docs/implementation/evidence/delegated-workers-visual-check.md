# Delegated workers visual check

Two browser checks cover the delegated worker rows, both from synthetic data:

- **Fixture.** The dashboard rendered HQ from the `delegatedRoster` fixture (`test/fixtures/hq/scripted.ts`): a Codex verification run nested under an Antigravity agent, and a finished one under a Claude Code session. Playwright's pinned headless shell captured it at 1,280 px and 390 px in light mode, with the axe and containment checks of `test/e2e/hq.spec.ts › HQ delegated workers` passing.
- **Live pipeline.** The candidate server ran on loopback against an isolated synthetic home. That home held a Claude Code transcript running a command and a delegated worker status file written every 15 seconds, as the runner writes one, naming that session as its parent. The capture is the server's own roster after its transcript feed and status-file reader read them. Paseo, Codex and Antigravity were absent from that home, which the feed notices above the scene say.

| State | Fixture | Live pipeline |
| --- | --- | --- |
| HQ · desktop | [Browser](delegated-workers-visual/desktop-hq-browser.png) | [Browser](delegated-workers-visual/desktop-hq-live-browser.png) |
| HQ · compact | [Browser](delegated-workers-visual/narrow-hq-browser.png) | [Browser](delegated-workers-visual/narrow-hq-live-browser.png) |

## Results

- Each **Verification** row sits inside its launcher's room with the shared roster line `Codex · gpt-6.2-sol (high) · <repo or folder>`. The illustrated scene seats the Codex buddy beside its launcher, thinking or done.
- In the live pipeline, the API reported the worker as `kind: child`, `parentBasis: delegated`, `seenBy.delegated: true`, nested under the transcript-only Claude Code session.
- The narrow captures' fixed bottom navigation overlaps the page because they are full-page; the live page scrolls under it as on other screens.
- No plugin rendering code changed. The plugin shows the same rows through the shared `buildSessions` and `agentMeta`; `plugins/paseo-agent-productivity/test/sidebar.test.tsx` renders the fixture and checks the grouping and copy.
- Paseo Desktop captures were not taken. On 2026-12-08 the owner accepted browser captures in place of installing the candidate plugin in Paseo.
