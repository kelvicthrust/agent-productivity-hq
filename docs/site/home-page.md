# Home page direction

Persuade surface. The owner chose this direction on 2026-12-03 and accepted plan revision r1 the same day.
[PRODUCT.md](PRODUCT.md) holds the site's scope.

## Direction contract

THESIS: The page is the dashboard's own logbook, opened. It refuses the split hero of copy beside a
screenshot; the product drawing is a page of the book.
OWN-WORLD: The dashboard's Cozy Logbook tokens: warm canvas, white ruled pages with a grape margin and a
gutter shadow, ink-line drawing with light washes, owl (Codex, teal), fox (Claude Code, orange), and
rabbit (Antigravity, violet) buddies, Nunito display. Sunshine means needs you, pink means delivery,
grape means your action.
STORY: The visitor sees agents at work in HQ, reads the three questions HQ answers, sees it inside Paseo,
learns what stays on their Mac, and installs.
FIRST VIEWPORT: Thin nav above one open two-page spread. Left page: date kicker, headline "Know which agent
needs you, and what shipped.", subcopy, **Run it on your Mac** above the install command with Copy, then
"or" and the grape **Get it for Paseo** button. Right page:
the "HQ, today" building with sample sessions. The next section's heading shows below the book.
FORM: Open logbook, first of three dealt structures, with the three-questions breakdown as the logbook's
second spread (owner's combination). seed:1196d0bcb61330cd
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict,
DESIGN.md, and every shipping raster carrying its provenance

## Sections

1. Hero spread. 2. Friday check-in spread: Who's waiting on me? (left page), What actually merged? and Where
   did the tokens go? (right page), each with a taped-in product panel. 3. Runs inside Paseo. 4. Work Review.
2. What stays on your Mac. 6. Install tabs for Terminal, Paseo, Orca and Ask an agent. 7. Common questions. 8. Footer with version.

## Motion and small screens

Buddies breathe, the needs-you mark bobs and the captain's arrows draw once; the second spread's panels settle
in on scroll. With reduced motion everything is simply shown. Below 900px each spread stacks into single
pages.

## Shipping rasters

Each raster carries its origin in a PNG text chunk (`impeccable embed-prompt --read <file>`).

| File                                | Origin                                                                                      |
| ----------------------------------- | ------------------------------------------------------------------------------------------- |
| `public/favicon.png`                | Copy of `plugins/paseo-agent-productivity/assets/logbook.png`, the logbook mark             |
| `public/images/paseo-hq.png`        | Copy of `plugins/paseo-agent-productivity/assets/hq.png`, invented sessions                 |
| `public/images/paseo-hq-mobile.png` | Copy of `plugins/paseo-agent-productivity/assets/hq-mobile.png`, invented sessions          |
| `public/images/orca-overview.png`   | 1200 × 882 capture of Overview in Orca with sample data                                     |
| `public/images/orca-hq.png`         | 390 × 880 capture of the narrow Orca panel with sample sessions                             |
| `public/og.png`                     | 1200 × 630 Chromium capture of the built home page hero in the light theme, sample sessions |

Recapture `og.png` after a visible change to the hero, and recopy the Paseo screenshots when the plugin's screenshots change.
