# Agent Productivity HQ

Private, local dashboard for merged GitHub PRs, agent activity, and recorded usage. Read the
[README](README.md) for first launch, the [local setup guide](docs/delivery/setup.md) for
configuration and recovery, the [publishing runbook](docs/delivery/publishing.md) for release steps, and the [Delivery handoff](docs/archive/delivery/handoff.md) for the candidate
and assessment limits. This file is a task map; detailed decisions stay in their owning documents.

## Find the contract

- Product behavior and metric meanings: [PRODUCT.md](PRODUCT.md), with
  [discovery evidence](docs/product/discovery-evidence.md).
- Appearance, states and responsive behavior: [DESIGN.md](DESIGN.md),
  [canonical tokens](design-system/DESIGN.md), and the
  [prototype](docs/design/prototype/index.html). Prototype fixtures are synthetic.
- Architecture and ownership: [TECH.md](TECH.md). For source, storage or attribution work, read
  [data and sources](docs/tech/data-and-sources.md). For API changes, read
  [the local API](docs/tech/local-api.md) and update the shared contracts with it. For UI work, read
  [the design-to-code mapping](docs/tech/design-to-code.md).
- Build history and decisions: [execution record](docs/archive/implementation/execution-record.md),
  [decision report](docs/archive/implementation/decision-report.md), and
  [candidate evidence map](docs/archive/implementation/candidate-handoff.md). Preserve sanitized milestone history. Private original reports and workflow receipts are excluded from public snapshots.
  Historical reports and document status labels are bound to their original revisions; they do not
  replace a current candidate assessment.
- Public showcase site (GitHub Pages): [docs/site/README.md](docs/site/README.md), with its
  [scope](docs/site/PRODUCT.md) and [home page direction](docs/site/home-page.md). A change that alters
  what a reader sees or does updates the affected site page in the same PR; run
  `python3 scripts/docs_impact.py` before opening one. What's new on the site is generated from `docs/releases/`.
- For releases, draft [What's new](docs/delivery/publishing.md#draft-whats-new) from the changes since
  the last published tag. Commit `docs/releases/vX.Y.Z.md` in the same PR as the version bump.
- For Orca, keep the [install guide](docs/delivery/setup.md#install-agent-hq-in-orca), site and
  [release checks](docs/delivery/publishing.md#orca-release-checks) aligned. Test folder and
  published identities separately. Production release approval covers both
  [tags in the HQ repository](docs/delivery/publishing.md#orca-community-directory) without
  another prompt. Never publish new builds to the retired distribution repository.

## Working boundaries

Use the pinned versions and scripts in [package.json](package.json) and
[pnpm-workspace.yaml](pnpm-workspace.yaml). The stack is React Router + Vite, strict TypeScript,
Tailwind + Astryx, Hono and SQLite. Follow the layer/import rules in [TECH.md](TECH.md).
Generate theme files from `design-system/DESIGN.md`; never edit generated theme output by hand.

Keep the main dashboard and the Paseo plugin in 1:1 feature, behavior, and visual parity.
For every main-dashboard feature or change, update the corresponding Paseo plugin
experience in the same PR and verify both surfaces. The remote dashboard opened
from Paseo is the visual reference for the plugin. Match layout, typography,
spacing, action styles, and states while preserving host-owned controls and the
documented access policy. Require the
[rendered parity comparison](docs/tech/design-to-code.md#browser-and-paseo-visual-verification)
in implementation verification and code review for UI changes.

Every in-app action must be available and manageable from the surface where it
is offered, using the app's existing authorized session. Never create a separate
unlock screen, unlock code, or owner-browser detour for an in-app action. Show
required consent in context and use the provider's own sign-in when required.
See the [in-app action requirement](PRODUCT.md#in-app-actions) and the
[documented Paseo exception for Claude Code settings](docs/tech/design-to-code.md#browser-and-paseo-visual-verification).

Keep local usage and account reports separate. Paseo adds enrichment, never tokens. Count a PR once
regardless of its linked sessions, and never allocate session tokens to PRs. Read transcript content in memory only. Retain permitted metadata and evidence identifiers. The [Work Review](docs/tech/data-and-sources.md#work-review) contract defines what the selected provider receives and which derived notes and reports HQ can retain. Preserve loopback-only
serving, the outbound boundary and approved credential storage. The app changes a provider's settings only when the owner
turns on a switch that says exactly what will change, and can undo it; today that is HQ's Claude Code hooks (entries in the
user-level `settings.json`, 2026-11-19), and nothing else is ever written to a provider. The Claude subscription endpoint can use the active Claude Code sign-in, read with Apple's `security` tool as Claude Code and Paseo read it, after an explicit plan
check action or an explicit **Refresh** or **Refresh all** action for a previously checked profile. Work Review reuses eligible sign-ins from Sources. For ChatGPT, let the Mac’s Codex runtime use its own credential store. Keep review generation inside the app and enforce the restricted execution and disclosure rules in the Work Review contract.
Legacy status-line settings are restored by their owner. Do not introduce API keys or
broader access to make setup work.

For Antigravity and Gemini Neon work, follow the [ACP-only boundary](docs/tech/data-and-sources.md#antigravity-integration-boundary)
in implementation, setup, verification and any operation delegated to Paseo. See the
[support scope](docs/product/antigravity-support.md) and [implementation plan](docs/implementation/antigravity-plan.md).

Merge and production release require separate authority.

## Check the affected work

The [README checks table](README.md#checks) names the scripts and their coverage. During code
iteration, use focused existing tests plus `pnpm typecheck` and `pnpm lint` for the affected scope.
API changes need `pnpm test:contract`; token changes need
the token parity script defined in [package.json](package.json); rendered behavior needs
the appropriate functional, accessibility and responsive browser groups. Preserve the full required
project gates for candidate assessment; a focused pass cannot replace them.

For Work Review sign-in or generation changes, exercise the existing Sources connection
through to a saved, cited review that survives a reload. When automatic refresh changes,
verify the resulting report as well as the saved preference. Identify simulated providers
in verification reports.

Site changes need `pnpm test` and `pnpm run build` from `docs/site` and
`python3 scripts/docs_impact.py --check-map` from the root.

For documentation changes, check links, script names, environment-variable descriptions and the
install/build/start order against the repository. The README and local setup guide checks are in
`test/verification/readme.test.ts`. Do not run runtime suites solely because a document changed.
Do not claim an unrun check or a skipped socket probe passed. Historical assessments do not
establish current check results.

Reuse evidence only when the assessed source, dependencies, configuration, command and environment
remain applicable; rerun affected checks after changes. Independent Verification and code/security
Review remain distinct. Open findings and unassessed boundaries remain open until their responsible
owner returns evidence or a scoped decision; documentation does not close them.
