# Antigravity visual comparison

The installed Paseo Desktop 0.18.2 and Agent HQ browser dashboard rendered the same reporting build at `3661eb2` on Apple Silicon. The Desktop plugin opened the browser through its normal private handoff. Both surfaces read one disposable database populated by the normal refresh runner from two dated CLI fixture conversations.

The Desktop captures include the Paseo sidebar at 1,560 px. Its dashboard viewport is 1,240 px, matching the browser viewport. The compact comparisons use 390 px on both surfaces. The regular captures use light mode. The last row compares the dark chart at 390 px.

| State | Browser | Paseo Desktop |
| --- | --- | --- |
| Setup · desktop | [Browser](antigravity-visual/desktop-setup-browser.png) | [Paseo](antigravity-visual/desktop-setup-paseo.png) |
| Setup · compact | [Browser](antigravity-visual/narrow-setup-browser.png) | [Paseo](antigravity-visual/narrow-setup-paseo.png) |
| Sources · desktop | [Browser](antigravity-visual/desktop-sources-browser.png) | [Paseo](antigravity-visual/desktop-sources-paseo.png) |
| Sources · compact | [Browser](antigravity-visual/narrow-sources-browser.png) | [Paseo](antigravity-visual/narrow-sources-paseo.png) |
| Sources · partial refresh | [Browser](antigravity-visual/desktop-stale-browser.png) | [Paseo](antigravity-visual/desktop-stale-paseo.png) |
| Overview · desktop | [Browser](antigravity-visual/desktop-overview-browser.png) | [Paseo](antigravity-visual/desktop-overview-paseo.png) |
| Overview · compact | [Browser](antigravity-visual/narrow-overview-browser.png) | [Paseo](antigravity-visual/narrow-overview-paseo.png) |
| Usage · desktop | [Browser](antigravity-visual/desktop-usage-browser.png) | [Paseo](antigravity-visual/desktop-usage-paseo.png) |
| Usage · compact | [Browser](antigravity-visual/narrow-usage-browser.png) | [Paseo](antigravity-visual/narrow-usage-paseo.png) |
| Usage · all providers | [Browser](antigravity-visual/desktop-usage-all-browser.png) | [Paseo](antigravity-visual/desktop-usage-all-paseo.png) |
| Trends · desktop | [Browser](antigravity-visual/desktop-trends-browser.png) | [Paseo](antigravity-visual/desktop-trends-paseo.png) |
| Trends · compact | [Browser](antigravity-visual/narrow-trends-browser.png) | [Paseo](antigravity-visual/narrow-trends-paseo.png) |
| Period records · desktop | [Browser](antigravity-visual/desktop-records-browser.png) | [Paseo](antigravity-visual/desktop-records-paseo.png) |
| Period records · compact | [Browser](antigravity-visual/narrow-records-browser.png) | [Paseo](antigravity-visual/narrow-records-paseo.png) |
| Trends · compact dark | [Browser](antigravity-visual/narrow-trends-dark-browser.png) | [Paseo](antigravity-visual/narrow-trends-dark-paseo.png) |

## Results

- The Antigravity-only Usage ledger fills the content column on both clients. At desktop widths with all providers selected, the Codex and Claude Code cards share the first row and Antigravity starts the second row. The two Antigravity sessions expand under the unknown repo and relationship disclosures.
- Overview shows both sessions with unknown relationships and a full-width unavailable token line. On Trends, the Antigravity note sits with the chart heading before the legend. Elapsed buckets display unavailable token coverage and future buckets display Upcoming.
- The period table opens the same two session records. Both actions remain in view in the compact drawer. **Open in Usage** carries the Antigravity scope and selected dates into Usage.
- A source-only refresh of one malformed fixture shows a partial result on both clients and retains both sessions. Setup shows the two readable CLI files, the absent App location and the unreadable IDE location.
- Paseo keeps its native shell and bottom-sheet presentation. The browser uses its own navigation and modal chrome. Existing generic table column widths and header controls vary by client.

The root verification ran with 5,319 tests passing and 51 skipped. The Paseo typecheck and 85 automated tests passed. The candidate archive installed offline and passed the package smoke check. The isolated Desktop used the shipped renderer. Providers were disabled in the disposable daemon and the two CLI files were fixtures. The owner waived additional model turns. Provider rewind and numeric Antigravity totals remain outside this check.
