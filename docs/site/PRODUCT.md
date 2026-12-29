# Showcase site

This record covers the public **showcase site** in `docs/site` only. The dashboard's product brief is
[PRODUCT.md](../../PRODUCT.md).

## Audience and purpose

Engineers who run Codex, Claude Code, or Antigravity, often inside Paseo or Orca, and reach the site from a
teammate's link or a search. Within one screen they should know what Agent Productivity HQ is and how to get it.
By the end of the home page they should have copied the install command, opened the Paseo plugin or found
the Orca plugin listing. The site shows the product. The README and setup guide stay the reference.

## Scope

- **Home** keeps the open logbook hero, three questions answered with product panels, Runs inside Paseo,
  Work Review, what stays on your Mac, install tabs (Terminal, Paseo, Orca, Ask an agent), common questions and footer.
- **Agent HQ for Paseo** (`/paseo/`) covers what the plugin adds, install, the full dashboard over Tailscale,
  owner settings and the runtime download.
- **Agent HQ for Orca** (`/orca/`) uses the Paseo page layout to show live agents, workspace
  context, delivery and usage before installation. Use a local first launch and explain Full access.
  Treat remote viewing as optional. Link to setup for connection requirements, recovery and revocation.
  Link the install button to the Orca community listing. Keep Git and ZIP instructions available as alternatives.
- **What's new** (`/whats-new/`) comes from `docs/releases/`.

## Constraints

- Public by URL and listed for search, with a sitemap.
- Published from the released tag by the release workflow when the `DOCS_SITE` repository variable is `true`.
- Uses the dashboard's identity from `design-system/DESIGN.md`, in light and dark.
- Claims stay checkable against the README, the [setup guide](../delivery/setup.md), the Paseo plugin overview, the
  [Antigravity support scope](../product/antigravity-support.md), and the release notes. Sample sessions
  and figures are labelled. No invented metrics, customers or testimonials.
- Describe outbound behaviour exactly. GitHub, direct plan checks, Claude Code hooks, and Work Review
  are opt-in. Antigravity weekly limits come from Paseo when its Antigravity quota source is enabled.
