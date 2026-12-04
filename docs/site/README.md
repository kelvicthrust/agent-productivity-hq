# Agent Productivity HQ site

The public showcase site for Agent Productivity HQ, published on GitHub Pages at
<https://kelvicthrust.github.io/agent-productivity-hq/>. It has three pages: the home page, **Agent HQ
for Paseo** (`/paseo/`) and **What's new** (`/whats-new/`). The repository [README](../../README.md) and
[setup guide](../delivery/setup.md) remain the reference; the site links to them.

The site is an Astro Starlight project with its own `package.json` and pnpm lockfile, separate from the
dashboard's dependencies. It uses the dashboard's identity from
[design-system/DESIGN.md](../../design-system/DESIGN.md). [PRODUCT.md](PRODUCT.md) records the site's
audience and scope, and [home-page.md](home-page.md) the accepted home page direction.

## Preview locally

Requires Node.js 24.12 or newer and pnpm 11.25.0. From this directory:

```sh
pnpm install --frozen-lockfile
pnpm run dev
```

`pnpm run dev` regenerates What's new and serves the site at <http://127.0.0.1:4321/agent-productivity-hq/>.
To check the production output, run `pnpm run build` and then `pnpm run preview`.

## Edit the pages

| What                   | Where                                                                                              |
| ---------------------- | -------------------------------------------------------------------------------------------------- |
| Home page sections     | `src/components/Home.astro` and the components it imports, mounted by `src/content/docs/index.mdx` |
| Paseo page             | `src/components/Paseo.astro`, mounted by `src/content/docs/paseo.mdx`                              |
| Header, footer, theme  | `src/components/Header.astro`, `src/components/Footer.astro`, `src/styles/theme.css`               |
| Install command, links | `src/data/links.ts`                                                                                |
| Paseo screenshots      | `public/images/`, copied from `plugins/paseo-agent-productivity/assets/`                           |
| What's new             | Generated. Edit `docs/releases/vX.Y.Z.md`, never `src/content/docs/whats-new.md`                   |

Copy must match the README, the Paseo plugin overview, and the [Antigravity support scope](../product/antigravity-support.md).
Label every sample session or number as sample data, and keep invented metrics, customers and testimonials off the site.

`scripts/generate.mjs` builds What's new from every `docs/releases/v*.md`, newest first. It stops the build
when a note is malformed, links to a relative path, or the root `package.json` version has no note.

## Check

```sh
pnpm test
ASTRO_TELEMETRY_DISABLED=1 pnpm run build
```

`pnpm test` covers the What's new generator and the publish check. `pnpm run build` generates What's new,
builds the site, and runs `scripts/check.mjs`. The check fails on any file outside the allowlist in
`site.policy.json`, broken internal links or fragments, HTML parse errors, packaged fonts or source maps.
When you add a page or a public file, add it to `pages` or `publicFiles` there.

From the repository root, `python3 scripts/docs_impact.py` lists site pages that may need updating for
the changes on your branch, and `python3 scripts/docs_impact.py --check-map` confirms
[sources.json](sources.json) still matches the pages.

## Publish

The `site` and `deploy-site` jobs in [release.yml](../../.github/workflows/release.yml) publish the site
from the released tag after each successful GitHub release. They run only when the repository variable
`DOCS_SITE` is exactly `true`. To enable publishing once:

1. In **Settings → Pages**, set the source to **GitHub Actions**.
2. Set the repository variable `DOCS_SITE` to `true`.
3. Wait for the next release, or run `gh workflow run release.yml --ref main` to publish the site from the latest
   published GitHub release. A release made before the site existed publishes nothing.

The deploy job publishes only while its release is the latest published release, then compares every live
file with the checked build and fails if any differ. To republish, run the release workflow manually.
