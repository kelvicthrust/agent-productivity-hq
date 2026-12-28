# Agent HQ for Orca

Open your agent activity, merged pull requests, recorded usage and Work Review in Orca’s sidebar.
The Apple Silicon Mac that runs your agents keeps the database. You can use that dashboard on a second Mac.

## Install and open

Use Orca Desktop 1.4.316 or later. Install the same version from the same source on each Mac.
For a [GitHub release](https://github.com/kelvicthrust/agent-productivity-hq/releases), verify the Orca ZIP against `SHA256SUMS`, unzip it and choose **Settings → Plugins → Add plugin → From a folder → Agent-HQ**.
Orca supplies the runtime. No separate Node.js installation is required.

- **One Mac** — Choose **Turn off automatic access** if offered, then **Use this Mac**.
- **Two Macs** — Pair the data Mac in Orca using its direct Tailscale address first. Keep Orca running on the data Mac. Open Agent HQ on the viewing Mac and check the data Mac’s name above **Overview**. Confirm a project or date range you recognize.

Automatic verification requires one eligible Mac on the same Tailscale account, private HTTPS and Serve on both Macs. If verification fails, follow the [setup and recovery guide](https://github.com/kelvicthrust/agent-productivity-hq/blob/main/docs/delivery/setup.md#install-agent-hq-in-orca).

## Access and removal

This Full access worker runs as your macOS user. Orca stores the selected Mac and protects the device key and grant in its encrypted plugin storage. On a fresh eligible data Mac, verification starts automatically. Verified access includes reports, account connections, refresh, settings and reset. The viewing Mac briefly answers a private verification request. The data Mac shares only over private Tailscale HTTPS.

To reinstall on the same viewing Mac, keep the Orca connection and the data Mac’s existing permission. Install the same build, then open Agent HQ. Both Macs verify the replacement automatically. Removing the viewing plugin alone does not withdraw access.

Choose **Revoke access** on the data Mac to stop sharing, before removing the data Mac’s plugin or before switching installation sources. Disable the old copy on both Macs before switching sources. Folder and directory installations have separate Orca storage.

[Source and build instructions](https://github.com/kelvicthrust/agent-productivity-hq) · [License](LICENSE) · [Third-party notices](THIRD-PARTY-NOTICES.txt)
