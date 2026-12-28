# Agent Productivity HQ local setup

Use this guide to configure a local installation, run the clean-checkout smoke check or recover
from a startup problem. The [delivery build record](../archive/delivery/build-record.md) records the earlier candidate
and assessment results.

## Run a release archive with npx

Use an Apple Silicon Mac with Node 22.x (22.16.0+) or any stable 24.0.0+ and npm. Download
the `kelvicthrust-agent-productivity-hq-VERSION.tgz` CLI archive and `SHA256SUMS` from the same
GitHub release. Keep the archive compressed. Set `archive` to its actual absolute path, including
the version in the downloaded filename.

```sh
archive="/absolute/path/to/kelvicthrust-agent-productivity-hq-VERSION.tgz"
shasum -a 256 "$archive"
```

Compare the result with the archive's entry in `SHA256SUMS`. If they match, run this command in
the same terminal.

```sh
npx --package="$archive" agent-productivity-hq
```

The launcher starts or reuses the dashboard for your data directory and opens the default browser.
If the browser cannot open, use the URL printed in the terminal. Add `--no-open` after
`agent-productivity-hq` to print the URL without opening the browser. A new data directory opens
[Setup](../../README.md#first-launch-setup). The dashboard stays running after the command exits.

Only the Paseo plugin checks for Paseo during Setup. In the browser and Orca, review the local agent records and continue. Existing Paseo data stays available in reports.
The launcher keeps its runtime files under `~/Library/Application Support/agent-productivity-cli/`,
separate from the [data directory](#data-directory). Clearing the npm cache leaves those files in place.

Repeated Terminal launches for the same data folder reuse a verified, matching service.
If two launches start together, both should print the same local address. Closing a browser
tab leaves the service running. The launcher does not add a login item.

To stop a dashboard started from Terminal, use the same package version and add `stop` at the end of the command. Use
the same `AGENT_PRODUCTIVITY_DATA_DIR` if you set one at launch. The command preserves your data.
When a plugin is connected, stopping Terminal closes the local browser dashboard and leaves
the shared service running for that plugin. To reopen the browser, launch the same package again.
Stop a server started from source with Ctrl+C in its terminal. A source checkout or older exclusive
service must release the data folder before the packaged service can start.

If the local port is occupied, follow the message printed by the launcher. Stop the app that owns
the port or set `AGENT_PRODUCTIVITY_PORT` to a free port when launching a separate data directory.
See [startup recovery](#when-something-is-wrong) for data-directory and port conflicts.

## Requirements

The packaged launchers support Apple Silicon macOS. Use a trusted single-user host for the
standalone dashboard. Other local processes and OS users can access its loopback listener, so keep
it out of port-sharing and reverse-proxy configurations.

For a standalone checkout, use Node 26 (manifest range `>=26.0.0`) and pnpm 11.25.0. The GitHub App connection uses macOS Keychain.
The first dependency installation needs registry access. The lockfile and
[pnpm workspace configuration](../../pnpm-workspace.yaml) govern versions, install scripts and release age.

## Install and run

From the repository root, run these commands in order:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm start
```

The expected ready line is:

```text
Agent Productivity HQ is running at http://127.0.0.1:4317
```

Open <http://127.0.0.1:4317>. Check `/api/health` for `status: "ok"`, `version` and `schemaVersion`.
With a fresh data directory, complete [Setup](../../README.md#first-launch-setup) and confirm
Overview opens and the first refresh starts. Without sources or repositories, Overview shows
the corresponding empty states.

`pnpm start` serves `dist/client` in the foreground. Stop with Ctrl+C and restart from the same
checkout with the same settings. Run `pnpm build` again after client changes.

## Install Agent HQ in Orca

Use the same **Agent HQ** build on both Macs. It contains the dashboard, its local service and
the Orca worker. Orca Desktop 1.4.316 or later supplies the runtime. Use Apple Silicon macOS
and matching builds. To keep a local dashboard private, open **Manage access** and turn off
automatic access or revoke existing access. Select the **This Mac** card for local reports.

### Install the same build on both Macs

For a single Mac, skip to step 2. Pairing and Tailscale are only needed for remote access.

1. On the viewing Mac, pair the data Mac in Orca. Use a direct Tailscale address or full
   MagicDNS name for the pairing. Both devices must be online, untagged Macs owned by the same
   Tailscale account. Use the desktop Tailscale app with MagicDNS and HTTPS enabled and
   permission to use private Serve. Port 44691 must be available on the data Mac and, for
   automatic setup, briefly on the viewing Mac.
   A relay or tunnel that hides the peer identity cannot be selected automatically.
2. Use **one** of the installation methods below on each Mac. Packaged installs need no separate helper,
   Node.js installation or SSH setup.
3. Approve only a build you trust. Its Full access
   Node worker runs under your macOS account. It uses its own Orca storage for the selection and
   encrypted plugin secrets for device approval. Keep Orca enabled on the data Mac.

The universal plugin requests **Read workspaces** (`workspace:read`) and **Read agents** (`agent:read`).
Orca may ask you to approve the updated plugin on each Mac. This installation prompt is separate
from the existing dashboard connection. Keep the same installation source when updating.

### Choose an installation source

- **Orca directory** — When the community listing is available, search for **Agent HQ**
  in Orca’s plugin settings. Verify the publisher is `kelvicthrust` and the source is
  `kelvicthrust/orca-agent-hq`. Orca can serve the listing through its community mirror. Use the same version on both Macs.
- **Release ZIP** — On [GitHub Releases](https://github.com/kelvicthrust/agent-productivity-hq/releases),
  choose a version that includes `kelvicthrust-orca-agent-productivity-hq-VERSION.zip` and
  `SHA256SUMS`. Earlier releases, including v1.8.0, have no Orca ZIP. In the download directory,
  run `shasum -a 256 kelvicthrust-orca-agent-productivity-hq-VERSION.zip` with the actual version.
  Compare the result with that filename’s line in `SHA256SUMS`. Stop on any mismatch.
  Unzip it, then select **Settings → Plugins → Add plugin → From a folder → Agent-HQ**.
  The folder contains `orca-plugin.json`.
- **Source checkout** — If no packaged version is available, see
  [Try the Orca development panel](#try-the-orca-development-panel).

### Update or switch sources

An ordinary update under the same plugin identity keeps the selection and grants. Update both
copies to the same build. If you switch between a folder and the published plugin, first **Revoke access** on the
data Mac, or turn off automatic access while it is waiting. Wait for private route removal,
then disable the old copy on both Macs. Install the new copy on both. Only one Agent HQ
installation should be enabled on each Mac. The new identity has separate Orca storage and
verifies access again. Your existing HQ data directory stays on the data Mac.
Never copy plugin secrets or delete your dashboard history to migrate.

### Reinstall on the same viewing Mac

Leave Agent HQ on the data Mac and keep the existing Orca connection. Install the same build
from the same source on the laptop, accept Orca’s installation prompt if shown and open HQ.
The mini checks the new installation through Orca and private Tailscale HTTPS. With access still
enabled on the mini for this laptop, the laptop reconnects without a separate HQ prompt.
Confirm the mini’s name and a familiar project in **Overview**.

If verification stops, check that the mini is still connected in Orca, both copies match,
Keychain is unlocked and the laptop can briefly use private HTTPS on port 44691. Leave the
mini’s access enabled while troubleshooting. If the mini is asleep, HQ retries when it wakes.
Removing the laptop copy alone does not end its permission. To end access, use **Revoke access**
on the data Mac. Reinstalling on the laptop cannot undo that decision.

### Open the dashboard on the viewing Mac

Pair each data Mac in Orca on the viewing Mac first. Install the same HQ build on each
and keep Orca running. Open **Agent HQ** on the laptop. You can leave the data Mac’s panel closed.

1. Find **This Mac** first, followed by your paired Orca servers. A spinner means that Mac is still
   loading. Each card uses its own reporting day and shows root sessions, recorded tokens by
   provider, merged PRs authored by you and the last successful source sync. GitHub coverage can
   overlap across Macs. Missing data stays distinct from zero.
2. Select the mini’s card to open the mini’s HQ. You can finish setup there even if your laptop
   has never collected data. Confirm the Mac name and a familiar project in **Overview**.
3. Use the Mac name at the top to switch directly or return to **All machines**. Settings,
   account sign-ins, refresh and reset affect the selected machine. If a remote fails to load,
   HQ keeps that error with the remote. Choose the laptop’s own card for its local dashboard.

Open **HQ** to see live Orca activity from the selected Mac. No account or separate setup is
needed for this feature. HQ matches agents to recorded sessions by provider and session ID.
It lists unmatched agents separately. Neither list adds tokens, sessions or merges to your reports.

The authorized viewer can see titles, workspace labels and current status. Labels can contain
personal text. This feature keeps those details in memory, skips Orca chat history and leaves
the machine cards unchanged. If some workspaces cannot be checked, HQ keeps showing the
available data and tries again while the dashboard is open.

**Automatic connection grants full dashboard access** when the cards load, including account
setup, settings, reviews, refresh and reset. Each fresh data Mac with no outgoing Orca pairings,
prior selection or prior grant can verify a same-owner Mac privately. The laptop checks the
specific Orca pairing and briefly answers a private HTTPS check. Each data Mac grants access
to the first viewer to complete verification. Additional eligible machines may be online.
A laptop can use several data Macs, but each data Mac remembers only one viewer.

On each data Mac, open **Manage access** and choose **Turn off automatic access** before verification
or **Revoke access** afterward to keep it off across restarts. To connect again after withdrawal,
use manual pairing. For a reinstall on the same laptop, follow the
[automatic recovery steps](#reinstall-on-the-same-viewing-mac).

### Pair manually

Use these steps only to grant access after withdrawal or authorize a different physical Mac.
Before switching laptops, open Agent HQ on the mini and select the Mac name if the dashboard
is open. Choose **Revoke access** for the previous laptop, or **Turn off automatic access**
if the mini is waiting for verification. Wait for sharing to stop.

1. On the Mac mini, open **Agent HQ → Manage access → Share this Mac’s dashboard**. If the dashboard is
   already open, select the Mac name in its top bar first. Choose **Pair with** your MacBook.
2. Within 15 minutes, open **Agent HQ** on the MacBook. Pick the mini if several Macs are
   available. Compare the two fingerprints yourself. Only if they match, select
   **Approve and remember** on the mini. Prior approvals for a different plugin do not transfer.
3. Check the Mac name in the top bar and open **Overview**. Compare a known project on the mini.
   **Refresh**, account setup, reviews, hook settings and reset all affect that Mac. A remote ChatGPT
   connection first checks the mini’s existing sign-in and can use the provider’s device flow.
   Keep provider codes private. The dashboard never needs a copy of the mini’s database on the viewer.

The mini starts or reuses its private service on demand. Connecting remotely grants the approved
viewer the dashboard’s full actions. It does not expose the browser listener. Keep port 4317 private.
The grant survives a restart. To remove it, select **Revoke access** on the data Mac. Closing the
panel or removing a pairing on the viewer does not delete the mini’s approval. Revoke before
uninstalling the data Mac’s plugin. If withdrawal cannot be verified, keep Orca open and choose **Check route removal**.
This check does not revoke a remembered grant.

If the mini sleeps, leave it selected. HQ retries when the connection returns. A failed write may
have completed, so check the latest state before repeating it. For incompatible versions, update
both copies. A different physical Mac cannot inherit the previous laptop’s permission.
To see local records, choose the **This Mac** card.

### Try the Orca development panel

For a source build, use Node.js 26 or newer and pnpm 11.25.0 on Apple Silicon. In the root of
a trusted checkout, install the pinned dependencies with `pnpm install --frozen-lockfile`
and run `pnpm pack:orca` once. Install `dist/orca-universal` using **From a folder** on each Mac.
Copy the entire built folder privately to the viewing Mac. Follow the same access and
verification steps above.

### Legacy helper builds

The following instructions apply only to explicit `--local-helper` and `--ssh` builds.
Install the **host helper** on the Apple Silicon Mac that holds the agent history. Install the
**panel** in Orca Desktop 1.4.274 or later on the Mac where you look at HQ. For example, a
Mac mini can hold the data while a MacBook shows the panel. Selecting a paired workspace in
Orca does not move an installed panel's worker to that workspace. See
[Orca's worker documentation](https://github.com/stablyai/orca/blob/v1.4.316/docs/reference/plugin-authoring.md).

#### Prepare the data Mac

Use the account that runs the agents. Stop a foreground checkout or older exclusive dashboard
using its own controls. Use matching builds for all installed clients. From the repository root
with the [source requirements](#requirements), run the following commands.

```sh
pnpm install --frozen-lockfile
pnpm pack:cli
version=$(node -p "require('./packages/cli/package.json').version")
archive="$PWD/dist/cli/kelvicthrust-agent-productivity-hq-$version.tgz"
npx --yes --package="$archive" agent-productivity-hq --install-orca-host
```

This installs a private, versioned runtime and prints the path of its connector. It records the
Node executable, the selected data folder and the port at installation. If you use a custom
`AGENT_PRODUCTIVITY_DATA_DIR`, set it to the same absolute directory as the other clients.
Rerun the installation after moving Node or changing these settings. Opening the panel now
starts or reuses the service on demand. No Terminal window needs to stay open.

#### Choose the right panel

- **Viewing HQ on the data Mac** — Run `pnpm pack:orca --local-helper` and install `dist/orca`.
- **Viewing HQ from another Mac** — On the data Mac, run
  `pnpm pack:orca --ssh owner@mac-mini.example.ts.net` with your actual macOS short username and
  full [Tailscale MagicDNS name](https://tailscale.com/kb/1081/magicdns). Transfer the complete
  `dist/orca-remote` folder privately to the viewing Mac. Do not install the local build on the viewing
  Mac. The remote bundle contains the destination and username. Keep it private.

For remote access both Macs need Tailscale. Use an existing SSH login to the data Mac.
On the viewing Mac, first confirm the server's host key against a trusted fingerprint on the data
Mac and make sure a normal key-based login works. Test the same noninteractive path the panel uses,
substituting your destination.

```sh
ssh -F /dev/null -T -a -x -o BatchMode=yes -o StrictHostKeyChecking=yes -o ClearAllForwardings=yes owner@mac-mini.example.ts.net 'scutil --get ComputerName'
```

The response should identify the data Mac. The worker uses the default SSH identities or an
available SSH agent. It ignores SSH configuration files and cannot answer a password or host-key
prompt. Keep the SSH keys on the viewing Mac. Do not forward port 4317, expose it through
Tailscale Serve, or copy the database. An unreachable host produces an error without a local fallback.

#### Install and verify a legacy panel

1. In Orca Desktop, open **Settings → Plugins → Add plugin → From a folder**. Choose the built
   folder containing `orca-plugin.json`. Review the destination in the description. The Node worker
   runs with your account's full access and requests no extra Orca capabilities. Only install a
   build you trust. Anyone able to use it can manage HQ on the selected Mac.
2. Open **Agent HQ** in the right sidebar. On the remote build, check the **HQ host** name.
   Open **About** to see the full host. All references to “this machine” in that panel mean the
   data Mac. Setup, refresh, reset and settings changes apply there.
3. Compare a known active agent or a saved report with the same view on the data Mac. If Setup
   appears unexpectedly, check the username, folder and version before continuing. For ChatGPT,
   HQ checks the data Mac's existing Codex sign-in. A fresh remote connection uses
   [Codex device sign-in](https://developers.openai.com/codex/auth/#login-on-headless-devices).
   Open the provider link, confirm the data Mac and enter the displayed code yourself. Never
   share it. Your account or workspace must allow device login. Local usage works without it.
4. If the connection fails, check the SSH test above, matching helper version, Node path and
   selected folder. Use **Retry** when the host is available. Closing the panel discards navigation
   state. For a report exceeding the 1 MiB reply limit, narrow the period.

Uninstall the panel in Orca's plugin settings. It cannot stop other clients. When no requests
remain, the worker closes its connection after 20 seconds. The service observes a further
60-second grace period when no other clients need it. An in-progress Orca sign-in can extend
this window until the provider deadline (up to 20 minutes) while new scheduled work stays paused.
A Terminal launch keeps it running.

Developers can run `pnpm test:e2e test/e2e/orca.spec.ts` with the project browser installed.
The browser test simulates Orca and the helper transport. After building both archives with
`pnpm pack:cli` and `pnpm pack:paseo`, run `pnpm test:orca-package` on the data Mac to check
all six local startup orders with isolated data. Run `pnpm test:orca-package --embedded` after `pnpm pack:orca` to test the embedded service using Orca Desktop. Verify the physical connection separately.

## Connect Work Review

Select the **Work Review** card in **Overview** or open **Delivery → Work Review**. Choose the dates you want to cover and select
**Generate with ChatGPT**. HQ uses the eligible ChatGPT sign-in from **Sources & repos**.
If a connection is needed, follow the Sources link in the review.
The Claude plan connection reports usage and does not currently generate reviews.

Confirm the evidence and allowance on the page. When the Mac’s Codex writes the review,
OpenAI receives the selected evidence, your global Codex instructions and the path of
an empty working folder. HQ runs Codex with tools disabled. The provider-written
review appears on the same page with its evidence links. You can read it again from
**Overview** or **HQ** without using more allowance. Saved versions remain available
if a later generation fails.

Under **Keep this week up to date**, enable automatic refresh to authorize future
reviews of the current week for My PRs across all repositories, with Codex and Claude Code
session evidence. HQ checks as soon as the connection and preference are ready. While HQ
runs, it can regenerate when evidence changes, at most once every six hours. You
can turn it off in the same section. Both the native Paseo plugin and its browser
dashboard offer these actions.

## Open Agent HQ from Paseo Desktop

Click **Agent HQ** in the Paseo sidebar. A new installation opens Setup inside Paseo.
Find local sources, optionally connect accounts and choose repositories, then click **Finish setup**.
After setup, the sidebar opens the illustrated HQ for the selected host. The rooms and characters
follow the live roster, which lists agents and their activity under the drawing. Use **Overview**,
**Trends**, **Delivery**, **Usage**, and **Sources & repos** to see reports, review PR links,
refresh sources, and manage connections inside Paseo.

Paseo uses the selected daemon's management permission. Other managers of the same host can read
HQ data and manage reports, PR links, and source connections through Paseo RPC. When the Claude
Code hook integration is available, the listener requires the hook’s token. Starting Paseo
alone leaves ordinary browser access closed. The matching Terminal and Paseo packages can
start in either order under the same macOS account. Use the same private data folder, port and
source environment for both. The service that starts first supplies the source locations.

The **Weekly subscription quota** card uses Paseo's reports when available. **Check Codex directly**
and **Check Claude Code directly** use the provider's existing sign-in on the selected Mac. The
result stays available in the managed session. For Antigravity, the card shows the current weekly
model-group windows from the host's configured Paseo quota source. If Paseo has no current
reading, the card shows **Plan limits unavailable** for Antigravity. Quota percentages and
recorded local token counts describe different things.

Choose **Open full dashboard** to open HQ in your default browser with the same report and
management actions as in Paseo. In Paseo web, choose **Open in browser** once it is ready.
If your browser asks you to reopen HQ from Paseo, return to the sidebar for a fresh launch.

Under **Sources & repos**, choose **Open owner settings** and enter the Mac owner's unlock code
to reset HQ or change Claude Code settings. After a reset finishes, returning to HQ in Paseo opens
Setup again.

### Show workflow handoffs in the Paseo sidebar

Use the agent's native question tool when the owner can answer in chat. A pending
question or approval shows **Needs your answer** under the workspace title.

**Action needed** appears beside Paseo's activity indicator—and sends a Paseo
desktop or mobile notification that opens the waiting agent or workspace—when:

1. **A live Lavish review is waiting for feedback:** Agent HQ checks Lavish's local
   loopback `/health` endpoint (`127.0.0.1:4387` by default, or `LAVISH_AXI_PORT`)
   for active `lavish-axi poll` listeners, reads only the open session file path
   from `~/.lavish-axi/state.json` (or `LAVISH_AXI_STATE_DIR`), and matches it to
   the Antigravity conversation UUID or workspace checkout directory.
2. **A Paseo-hosted agent signals an external wait:** For interactive agents opened
   inside Paseo, Agent HQ injects a launch-only `signal_owner_action` tool (keeping
   your skills harness-agnostic). Calling it with `{ "state": "waiting" }` sets
   `agent-productivity.action-needed` on that workspace and sends a Paseo
   notification; it clears on `{ "state": "clear" }`, the next user turn, or agent
   close/archive.

Another workflow can also post the same badge and notification by calling Paseo's
`update_workspace` tool with this input for its own workspace:

```json
{ "metadata": { "agent-productivity.action-needed": true } }
```

The workflow should send `null` for the same key once the request is resolved or
withdrawn. You can also open the workspace and choose **Clear workflow handoff** in
Paseo's Command Center. A native pending prompt (`Needs your answer`) takes priority
if both signals are present.

The sidebar's **Show → Needs your answer** controls all Agent HQ workspace
badges.

### Install from the release archive

1. Use an Apple Silicon Mac for the daemon and Paseo 0.20.0 or later.
   Connect your device to the daemon in Paseo.
2. On the daemon host, download the versioned `kelvicthrust-paseo-agent-productivity-hq-*.tgz`
   and `SHA256SUMS` from the same GitHub release. Compare the archive's SHA-256 with the corresponding
   entry and unpack it into a versioned directory owned by your macOS user. Keep the extracted
   `package` directory at a stable path while installed.
3. On the target host in **Settings → Plugins**, enable plugins, enter the absolute path to
   that `package` directory and install it. The same operation is available in the host’s CLI
   as `paseo plugin install /absolute/path/to/package`.
4. Click **Agent HQ**. The plugin looks for Apple Silicon Node.js 22.x (22.16.0+) or any stable
   24.0.0+ on the daemon Mac. If it cannot find one, click **Install runtime** to download the
   official ARM64 build from nodejs.org. The plugin verifies its pinned SHA-256 and installs a
   private copy. This requires internet access once.

The daemon can discover compatible Homebrew and nvm installations even when its PATH differs from your
terminal. If it offers **Install runtime** despite Node working through a mise shim, add the installed
Node version’s actual `bin` directory to the daemon PATH or use the private install.

The optional runtime lives in `~/Library/Application Support/agent-productivity/paseo-runtime/`
on the daemon Mac. It contains the executable and its license. After disabling the plugin, you can remove
that directory to reclaim space. The dashboard database and provider sign-ins are stored separately.

The browser actions need the Tailscale CLI, HTTPS certificates, and Serve permission on the
daemon Mac. Launch from an untagged device signed into the host owner's Tailscale account.
HQ serves the private HTTPS dashboard on port 4317.

**Open full dashboard** uses your existing Paseo access to authorize the browser automatically.
The launch expires after two minutes if you leave it unopened. A dashboard tab can be reloaded
for up to eight hours or until the share closes. Launch a fresh browser session from Paseo.

#### Unlock the owner browser

For the legacy **Open owner settings** page, open `paseo-browser-code.txt` as the macOS account running Paseo.
The default location is `~/Library/Application Support/agent-productivity/paseo-browser-code.txt`.
Enter its current code in the unlock form. Use an owner-only HQ data directory without macOS
access-control list entries for browser sharing. Closing the share removes the code file and
ends the browser sessions.
[How Tailscale Serve supplies identity](https://tailscale.com/docs/features/tailscale-serve#identity-headers)

### Upgrade a launcher or recover

Use the [Agent HQ listing in Paseo](https://paseo.sh/plugins/kelvicthrust/agent-productivity).
To install a specific published version on the daemon host, run
`paseo plugin install npm:@kelvicthrust/paseo-agent-productivity-hq@VERSION`, replacing
`VERSION` with the release version.

Before the first managed launch, record the previous plugin source, workspace and Ports share.
Stop the standalone app and back up its entire data directory, including SQLite companion files.
Keep its Keychain entries. If you use a custom `AGENT_PRODUCTIVITY_DATA_DIR`, set its absolute
path in the daemon environment before starting the plugin. Remove **only** the verified old dashboard link using its owning Ports
panel. Remove any other forwarding rule to the ordinary dashboard listener before enabling
managed access. A route to that listener retains the access policy of its original proxy.

For an existing directory-based launcher, the packaged plugin uses the same ID.
Record its source, workspace, and private URL before removing its registration in **Settings → Plugins**.
Install the new extracted directory. Removing a registration can discard plugin settings. The
dashboard database and Keychain items are stored separately. To reinstall an older version,
remove the replacement registration, install the recorded source, and restore its original
workspace and private URL.

A launch error names the failed step. Resolve an occupied port or an existing database owner
on the host, or reconnect Tailscale as indicated. Click **Retry**. For invalid saved plugin
settings, open **Launcher settings** in Paseo Desktop to review the reset action.
Disabling or removing the plugin closes its managed share and detaches Paseo. After the last plugin disconnects, HQ waits 60 seconds for a reconnect before draining accepted work. A Terminal launch keeps HQ running until you stop it. History and sign-ins
stay on the host. For rollback, disable the plugin, restore the stopped backup if needed,
start the previous application and restore the previous launcher and share from the recorded
configuration. Restoring an old share also restores its former access policy.

### Launcher development checks

From the repository root, install the root dependencies with `pnpm install --frozen-lockfile`.
Then install the launcher's test dependencies, check its types, and run its Node and rendered tests:

```sh
npm --prefix plugins/paseo-agent-productivity ci --ignore-scripts
npm --prefix plugins/paseo-agent-productivity run typecheck
npm --prefix plugins/paseo-agent-productivity test
```

The native screens reuse the web dashboard's filter and chart logic and original HQ drawings.
After editing those sources, regenerate the plugin modules with `node scripts/generate-paseo-reporting.ts`
and `node scripts/generate-paseo-hq-art.ts`. `node scripts/generate-paseo-hq-boil.ts` refreshes the
roof and ground animation frames using the pinned Playwright Chromium. The font outline generator
`scripts/generate-paseo-hq-font.py` documents its pinned FontTools requirement. Release packaging
checks the generated modules and frames from disk.

Before cutting a release, check the [Node security releases](https://nodejs.org/en/blog/vulnerability)
when selecting the private fallback. Pin the official ARM64 archive and its SHA-256 together.
Host compatibility is separate: the packaged server uses SQLite transaction state introduced in
22.16.0 and 24.0.0. Use a current patch release of a supported Node line.

Release builders run `pnpm pack:paseo` on Apple Silicon with npm 11 on `PATH` to produce the versioned tarball in
`dist/paseo`. Use a compatible host Node to run `pnpm test:paseo-package` against that artifact before private distribution.
Run `pnpm pack:cli` to build the terminal package in `dist/cli`, then run `pnpm test:cli-package` with the supported host Node to exercise the packed launcher from an unrelated directory.

## Isolated clean-checkout smoke start

After installing dependencies, building and checking the checkout, select a fresh sibling data
directory to keep the smoke check separate from your normal dashboard data:

```sh
AGENT_PRODUCTIVITY_DATA_DIR=../agent-productivity-smoke pnpm start
```

Open <http://127.0.0.1:4317>, confirm Setup appears, then stop the server with Ctrl+C. Use a new
empty directory for each smoke check. Finish setup only when you intend to start the local providers
and integrations. The [synthetic preview](../../README.md#the-synthetic-preview) can exercise the
dashboard with invented data.

## Data directory

The [server configuration](../../src/server/lib/config.ts) defines these platform defaults:

- macOS uses `~/Library/Application Support/agent-productivity`.
- Linux uses `$XDG_DATA_HOME/agent-productivity` or `~/.local/share/agent-productivity`.

Set `AGENT_PRODUCTIVITY_DATA_DIR` to select a different directory. The app creates it with mode
`0700` and its data files with mode `0600`. It holds `agent-productivity.db`,
`logs/agent-productivity.log`, the ownership database `agent-productivity-lock.sqlite` and the
running instance details in `agent-productivity.lock`. Work Review also keeps `work-review-codex/`, a content-free Codex startup cache that is safe to delete (see the [Work Review contract](../tech/data-and-sources.md#work-review)). Keep using the same directory to resume your
existing setup. Select an empty directory for a fresh start.

For the packaged Terminal launcher, use a private directory owned by your macOS user.
Specify the real directory instead of a symbolic link. While starting, the launcher writes
a private `agent-productivity-launch-<id>.json` file. The running service uses
`agent-productivity-service.json` for [local control](../tech/local-api.md#terminal-service-control).
It contains a secret. Keep it out of shared diagnostics. If startup is interrupted, retry with
the same package and folder. If ownership cannot be confirmed, keep the files for inspection.
Never stop a process based on a port number or delete a lock to force a second start.
If a stop request cannot be confirmed, HQ checks whether the same service is still advertised.
Wait for shutdown and check the original dashboard before deciding whether to retry.

After Setup, normal startup reads the installation host's Codex, Claude Code, and Antigravity CLI
history and starts the configured integrations. GitHub can reuse an existing `gh` sign-in, and
ChatGPT can reuse Codex sign-in. In **Sources & repos**, open **Add repository** to search by
repository name or owner.
Choose **Track** on a result, or paste a GitHub URL. Repository search is also available during
Setup. The GitHub App can suggest repos available to that installation.

### Check Claude plan limits

In **Sources & repos → Accounts**, choose **Show Claude plan limits**. This reads the Claude Code
sign-in on the machine running the dashboard and checks Anthropic once. HQ reads that sign-in with
Apple's `security` tool, as Claude Code and Paseo do, so macOS does not ask for Keychain access. **Check again** requests a new reading. After the first successful check, clicking
**Refresh** in the app bar or **Refresh all** on Sources also updates the limits for that Claude
Code profile. Opening the dashboard, scheduled refreshes and source-row refreshes use the saved
reading. Local Claude Code sessions and tokens import without this step or Paseo.

Sign in through Claude Code if your session expired. If the provider asks you to wait, retry at the
time shown. When a check fails, the last successful reading keeps its date. Provider support for
this undocumented endpoint can change. Anthropic restricts third-party use of Claude.ai credentials;
an on-demand check still uses that credential. See [Anthropic’s credential guidance](https://code.claude.com/docs/en/legal-and-compliance#authentication-and-credential-use).

If the dashboard shows a legacy hook, open **Remove old status line** in the Claude row. Restore
the indicated value in the recorded Claude Code profile, then verify removal in that installation.
Keep the indicated recovery files until verification succeeds. For a Kelvin Agent Crew installation,
complete this step in that installation before [moving to Agent Productivity HQ](#move-from-kelvin-agent-crew).

### Let Claude Code tell HQ when it needs you (optional)

For a tour of the rooms, roster, and activity states, see the [HQ guide](../product/hq.md).

HQ can only guess when a Claude Code session that Paseo does not run is waiting for you. Open
**Sources & repos → Know when Claude Code needs you** to let Claude Code tell HQ directly. The
first eligible HQ visit in each browser offers the same control in a dismissible dialog while hooks
are off. The switch affects only HQ.

**What will change** shows the settings files, five hook events and exact command. In Sources &
repos, **Turn on**, **Repair** and **Turn off** apply the change with one press, after HQ checks
the current plan; **What will change** still shows it. In HQ’s first-visit dialog, review the
preview to confirm. Turning on adds one entry per event to the
user-level `settings.json` in each Claude Code folder (`$CLAUDE_CONFIG_DIR`, else `~/.claude` and
`~/.config/claude`), keeps everything else in the file, copies the hook script into
`claude-hooks/` in the data directory and saves a copy of the file beside it once, as
`settings.json.agent-productivity-backup`. **Turn off** removes only HQ's entries, the script and
the registry, and leaves that copy. The wait hooks send HQ the event name, the session id, the kind
of notification, why a session ended and the working folder, and only to this dashboard on
`127.0.0.1`. If the dashboard isn't running, the hook does nothing and Claude Code carries on. If
**Not available** appears, the preview says which file can't be changed (for example, it isn't valid
JSON, or is laid out in a way HQ can't edit safely; HQ never rewrites a settings file, it only edits
its own entries in place); fix the file and look again. After an upgrade, **Repair** brings the
entries up to date. If HQ can't delete its own files after **Turn off**, the page says so and names
the folder. **Repair** rewrites only HQ's own entries and files; **Remove HQ's files** in Sources &
repos shows its own file list for confirmation.

While the hooks are on, HQ also shows the subagents, shell jobs, and monitors that Claude Code lists
when it finishes a turn. This is part of the same switch, with no separate setting: the hook shares
task IDs, categories, states, and the report time with HQ on this Mac, kept in memory, and turning
the hooks off clears them. An earlier release that kept this off starts reporting after the upgrade
or **Repair**. In Paseo, use **Open owner settings** from the card to change the hooks.
[How HQ shows background work](../product/hq.md#where-the-status-comes-from)

## Environment variables

Variables used by Agent Productivity HQ and its checks.

| Variable                          | Read by                                           | Meaning                                                                                                                                                                                                                                      |
| --------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AGENT_PRODUCTIVITY_PORT`         | Managed plugin, `pnpm start`, `pnpm preview:seed` | Port on `127.0.0.1`, a whole number from 1 to 65535. Default **4317**. Anything else stops at start with a plain message.                                                                                                                    |
| `AGENT_PRODUCTIVITY_DATA_DIR`     | Managed plugin, `pnpm start`, `pnpm preview:seed` | See [Data directory](#data-directory) for the defaults and contents. The preview uses `.preview-data/` in the project.                                                                                                                       |
| `AGENT_PRODUCTIVITY_HOST`         | Managed plugin, `pnpm start`                      | Leave unset or use `127.0.0.1`. A different nonempty value is refused at startup.                                                                                                                                                            |
| `XDG_DATA_HOME`                   | `pnpm start` (Linux)                              | Parent of the default data folder when `AGENT_PRODUCTIVITY_DATA_DIR` is unset. Ignored on macOS.                                                                                                                                             |
| `CODEX_HOME`                      | `pnpm start`, experiment scripts                  | Comma-separated Codex folders. Default locations and subfolders are defined in [data and sources](../tech/data-and-sources.md#discovery-automatic-no-picker).                                                                                |
| `CLAUDE_CONFIG_DIR`               | `pnpm start`, experiment scripts                  | Comma-separated history locations. The on-demand Claude plan check uses the active profile. Default locations are defined in [data and sources](../tech/data-and-sources.md#discovery-automatic-no-picker).                                  |
| `AGENT_HQ_WORKERS_DIR`            | `pnpm start`, managed plugin                      | Absolute folder HQ reads delegated workers' live status files from. Default `~/.local/state/agent-hq/workers`. Set it the same way for the workers that write there; see [Delegated workers](../tech/data-and-sources.md#delegated-workers). |
| `CLAUDE_SECURESTORAGE_CONFIG_DIR` | On-demand Claude plan check                       | Uses the credential profile selected by Claude Code when its sign-in is stored separately from its transcript history.                                                                                                                       |
| `USER`                            | On-demand Claude plan check on macOS              | Account name used to locate the active Claude Code Keychain entry.                                                                                                                                                                           |
| `PATH`                            | Setup                                             | Setup discovery checks for a `codex` file without running it.                                                                                                                                                                                |
| `WS_NO_BUFFER_UTIL`               | Orca packaging                                    | Fixed to 1 at build time so WebSocket masking uses JavaScript. No user setting is needed.                                                                                                                                                    |
| `WS_NO_UTF_8_VALIDATE`            | Orca packaging                                    | Fixed to 1 at build time to avoid an optional native WebSocket dependency. No user setting is needed.                                                                                                                                        |
| `NODE_OPTIONS`                    | Packaged CLI checks                               | The browser-failure test injects a stub into the test launcher. The launcher clears this variable before starting the dashboard service.                                                                                                     |
| `NODE_ENV`                        | `pnpm test`, `pnpm build`                         | Tests always run as `test` and the build always builds for production, whatever the shell exported.                                                                                                                                          |
| `PDLC_TEST_WORKERS`               | `pnpm test:e2e`                                   | How many Playwright workers to use (a number); default half the machine.                                                                                                                                                                     |
| `PLAYWRIGHT_BROWSERS_PATH`        | `pnpm test:e2e`                                   | Where Playwright's headless shell is installed. Checks never install it.                                                                                                                                                                     |
| `HQ_ART_CHROME`                   | `scripts/generate-paseo-hq-boil.ts`               | Optional path to a Chromium executable for regenerating the illustrated HQ's ink frames. Defaults to the pinned Playwright Chromium.                                                                                                         |
| `BENCH_RECORD`                    | `pnpm bench`                                      | When set, writes the measured table to `test/bench/RESULTS.md` (then run `pnpm exec prettier --write test/bench/RESULTS.md`).                                                                                                                |
| `EXPERIMENTS_FORCE_NO_ZSTD`       | experiment self-tests                             | Test-only: makes the readers behave as if no zstd decoder were installed.                                                                                                                                                                    |

## When something is wrong

- **The database cannot be used.** The recovery page identifies the file and gives commands to move
  it aside yourself. Stop the server first. Keep the database and any `-wal` and `-shm` companions together
  when moving or backing it up. Restart to create a fresh database if you choose to move it aside.
- **The disk is full.** At startup, the recovery page names the data directory. Free space and
  restart the dashboard. During a refresh, free space and use **Retry** on the affected source to resume from
  the retained import.
- **Another copy already holds the data directory.** On the same port, a second process prints the
  ready instance's address and exits successfully. On a different port it serves a page that points
  to the existing instance and stays in the foreground. The address may be missing while the first
  instance starts. Use the existing instance or stop it before trying again. Its process releases
  the ownership lock when it exits.

## Upgrade and rollback

1. Stop all dashboard processes. Back up the entire data directory, including any SQLite companion files.
2. Update to the intended checkout and follow [Install and run](#install-and-run) with the existing
   data directory. Startup applies outstanding migrations in a transaction.
   [Schema 005](../../src/server/db/migrations/005_link_inputs.sql) adds transactional tracking of
   changes to the stored inputs for computed PR links.
3. Check that the server reaches its ready line, then open the existing dashboard.

To roll back, stop the new process, restore your pre-upgrade data directory backup and build and start
the previous checkout with that restored directory. Keep a separate copy of the upgraded directory if
you need data created since the backup.

## Move from Kelvin Agent Crew

Agent Productivity HQ starts with a fresh database and its own GitHub App Keychain entry. The previous
database retains the old tracked repositories, account choices and manual link decisions. Add the
repositories you want to follow during the new Setup. Available history is imported again from the
configured sources.

1. Record the old server checkout and revision, the installed launcher source path and revision,
   the data directory, tracked repositories, Paseo workspace ID and private Ports URL. Stop the old
   server and back up its complete data directory, including SQLite companion files. Its default
   on macOS was `~/Library/Application Support/kelvin-agent-crew`. On Linux it was
   `$XDG_DATA_HOME/kelvin-agent-crew` or `~/.local/share/kelvin-agent-crew`. Preserve the old GitHub
   App Keychain entry for rollback.
2. If a legacy Claude status-line hook is installed, restart the old checkout with its original data
   directory and use **Remove old status line**. Restore the setting yourself in the recorded Claude
   Code profile and verify removal in that dashboard. Then stop the old server to free port 4317.
3. Build and start [Agent Productivity HQ](#install-and-run) with the new default or a fresh
   `AGENT_PRODUCTIVITY_DATA_DIR`. Keep it separate from the old directory, which can contain legacy
   Claude capture files. Update any launch configuration that used `CREW_PORT`,
   `CREW_HOST` or `CREW_DATA_DIR` to use the new names. Complete Setup, track your repositories
   and reconnect only the accounts you use. If you use a GitHub App, enter its client ID and connect
   again to save the new Keychain entry.
4. Stop the standalone instance and [install the managed plugin](#open-agent-hq-from-paseo-desktop)
   if using Paseo Desktop. Confirm that clicking
   **Agent HQ** in Paseo Desktop opens the dashboard. Then run
   `paseo plugin disable kelvin-agent-crew` on the Paseo host to retain the former launcher's settings.

To roll back, stop Agent Productivity HQ and start the former checkout with its original data directory
and launch settings. If the directory needs to be recovered, restore the backup first. On the daemon Mac,
restore the former launcher files at their recorded source path and revision before enabling it.
Run `paseo plugin disable agent-productivity` and `paseo plugin enable kelvin-agent-crew`. Confirm the
previous launcher opens the restored server through the private Ports share. Keep both data directories
and their Keychain entries available for later use.

## Routine checks

Run these checks after installation:

```sh
pnpm typecheck
pnpm lint && pnpm format:check
pnpm test
pnpm test:contract
```

The [README checks table](../../README.md#checks) covers browser, security and performance checks.
The [delivery handoff](../archive/delivery/handoff.md) records the scope and limits of earlier assessments.
