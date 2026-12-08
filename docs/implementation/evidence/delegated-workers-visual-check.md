# Delegated workers visual check

The browser dashboard rendered HQ from the synthetic `delegatedRoster` fixture (`test/fixtures/hq/scripted.ts`): a Codex verification run nested under an Antigravity agent, and a finished one under a Claude Code session. Playwright's pinned headless shell captured the page at 1,280 px and 390 px in light mode, with the axe and containment checks of `test/e2e/hq.spec.ts › HQ delegated workers` passing.

| State | Browser | Paseo Desktop |
| --- | --- | --- |
| HQ · desktop | [Browser](delegated-workers-visual/desktop-hq-browser.png) | Not captured |
| HQ · compact | [Browser](delegated-workers-visual/narrow-hq-browser.png) | Not captured |

## Results

- Each **Verification** row sits inside its launcher's room with the shared roster line `Codex · gpt-6.2-sol (high) · <repo>`. The illustrated scene seats the Codex buddy beside its launcher, thinking or done.
- The narrow capture's fixed bottom navigation overlaps the page middle because the capture is full-page; the live page scrolls under it as on other screens.
- No plugin rendering code changed. The plugin shows the same rows through the shared `buildSessions` and `agentMeta`; `plugins/paseo-agent-productivity/test/sidebar.test.tsx` renders the same fixture and checks the grouping and copy.
- The Paseo Desktop captures were not taken. They need an isolated Paseo Desktop with a disposable daemon and the candidate plugin archive, as in the [Antigravity visual check](antigravity-visual-check.md).
