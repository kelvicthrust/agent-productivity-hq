# Showcase site

This record covers the public **showcase site** in `docs/site` only. The dashboard's product brief is
[PRODUCT.md](../../PRODUCT.md).

## Audience and purpose

Engineers who run Codex, Claude Code, or Antigravity, often inside Paseo, and reach the site from a
teammate's link or a search. Within one screen they should know what Agent Productivity HQ is and how to get it; by the end of the
home page they should have copied the install command or opened the Paseo plugin. The site markets and shows
the product. It is not documentation: the README and setup guide stay the reference.

## Scope

- **Home**: the open logbook hero, three questions answered with product panels, Runs inside Paseo, Work
  Review, what stays on your Mac, install (Terminal, Paseo, ask an agent), common questions, footer.
- **Agent HQ for Paseo** (`/paseo/`): what the plugin adds, install, the full dashboard over Tailscale, owner
  settings and the runtime download.
- **What's new** (`/whats-new/`): generated from `docs/releases/`.

## Constraints

- Public by URL and listed for search, with a sitemap.
- Published by the release workflow when the `DOCS_SITE` repository variable is `true`.
- Uses the dashboard's identity from `design-system/DESIGN.md`, in light and dark.
- Claims stay checkable against the README, the Paseo plugin overview, the
  [Antigravity support scope](../product/antigravity-support.md), and the release notes. Sample sessions
  and figures are labelled. No invented metrics, customers or testimonials.
- Describe outbound behaviour exactly. GitHub, direct plan checks, Claude Code hooks, and Work Review
  are opt-in. Antigravity weekly limits come from Paseo when its Antigravity quota source is enabled.
