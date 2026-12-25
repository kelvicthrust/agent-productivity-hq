# Agent HQ for Orca

Open your agent activity, merged pull requests, recorded usage and Work Review in Orca’s sidebar.
The Apple Silicon Mac that runs your agents keeps the database. Your laptop can show several dashboards.

## Install and open

Use Orca Desktop 1.4.316 or later. Install the same version from the same source on each Mac.
For a [GitHub release](https://github.com/kelvicthrust/agent-productivity-hq/releases), verify the Orca ZIP against `SHA256SUMS`, unzip it and choose **Settings → Plugins → Add plugin → From a folder → Agent-HQ**.
Orca supplies the runtime. No separate Node.js installation is required.

Pair each remote data Mac in Orca using its direct Tailscale address first. Keep Orca running with HQ enabled on each data Mac.

Open **Agent HQ**. The first card shows this Mac. Each paired Mac gets its own card with today’s sessions, recorded tokens by provider, merged PRs and last sync. Each card loads independently. Select a card for that dashboard, then use the Mac name at the top to switch or return to **All machines**. Check the name before changing settings.

Open **HQ** to see live agent titles, workspace names and status from the selected Mac. HQ uses Orca’s workspace and agent read permissions automatically. Authorized viewers can see these labels, which may include user text. HQ keeps this information in memory and skips chat history. Agents without an exact session match appear separately and add nothing to usage totals.

Automatic verification requires untagged Macs on the same Tailscale account, private HTTPS and Serve on both Macs. If verification fails, follow the [setup and recovery guide](https://github.com/kelvicthrust/agent-productivity-hq/blob/main/docs/delivery/setup.md#install-agent-hq-in-orca).

## Access and removal

This Full access worker runs as your macOS user. Orca stores the selected Mac and protects the device key and grant in its encrypted plugin storage. On a fresh eligible data Mac, verification starts automatically. Verified access includes reports, account connections, refresh, settings and reset. The viewing Mac briefly answers a private verification request. The data Mac shares only over private Tailscale HTTPS.

Each data Mac grants access to one verified viewer. To keep it private, choose **Manage access** there and turn off automatic access or revoke access.

To reinstall on the same viewing Mac, keep the Orca connection and the data Mac’s existing permission. Install the same build, then open Agent HQ. Both Macs verify the replacement automatically. Removing the viewing plugin alone does not withdraw access.

Choose **Revoke access** on the data Mac to stop sharing, before removing the data Mac’s plugin or before switching installation sources. Disable the old copy on both Macs before switching sources. Folder and directory installations have separate Orca storage.

[Source and build instructions](https://github.com/kelvicthrust/agent-productivity-hq) · [License](LICENSE) · [Third-party notices](THIRD-PARTY-NOTICES.txt)
