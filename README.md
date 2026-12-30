# Agent HQ for Orca

Open Agent HQ in the Orca sidebar to see which agents need an answer. Review merged pull requests, explore recorded token usage and generate a Work Review without leaving Orca.

## Install and open

Use Orca Desktop 1.4.316 or later on a Mac with Apple silicon. Orca provides the runtime. Local use requires no additional account, pairing or Tailscale.

1. Visit [Agent HQ in the Orca plugin directory](https://orca.dev/plugins/kelvicthrust/agent-productivity-hq) and choose **Open in Orca**.
2. Verify the publisher `kelvicthrust` and the source `kelvicthrust/agent-productivity-hq`, then choose **Install**.
3. Approve only a build you trust. The plugin’s Full access worker runs as your macOS user.
4. Open **Agent HQ** and select the **This Mac** card. If Setup opens, review the sources HQ found and choose **Finish setup**.
5. Open **Overview** to see recorded usage. Connect GitHub to include merged pull requests.

To keep this dashboard private, open **Manage access** and turn off automatic access or revoke existing access.

To install from Git instead, choose **Settings → Plugins → Add plugin → From a Git URL**, paste `https://github.com/kelvicthrust/agent-productivity-hq` and choose **Install**.

For a folder install, use the ZIP available from release 1.9.0 onward. Download the Orca ZIP and `SHA256SUMS` from the same [GitHub release](https://github.com/kelvicthrust/agent-productivity-hq/releases). Run `shasum -a 256` on the ZIP and compare the result with its line in `SHA256SUMS`. Stop if they don’t match. Unzip it and choose **Settings → Plugins → Add plugin → From a folder → Agent-HQ**.

## See your agents

Open **HQ** to see live agent titles, workspace names and status. It uses Orca’s **Read workspaces** and **Read agents** permissions, with no extra setup. These labels may include personal text, and an approved remote viewer can see them too. HQ keeps this information in memory and skips chat history. Agents without an exact session match appear separately and add nothing to usage totals.

## Open in browser

Choose a machine, then select **Open in browser** beside **Refresh**. In a narrow sidebar, look for the arrow pointing out of a square. Your default browser opens the same section on this computer, even when you’re viewing a remote machine.

Keep Orca running. The tab has the same dashboard access, including settings and reset. To switch machines, return to Orca and open a fresh tab. The previous tab loses access when you switch or after eight hours.

## Claude Code activity and settings

HQ reads local Claude Code session logs to report activity and recorded tokens. The Orca plugin does not read Claude Code sign-in credentials from Keychain or disk, or request subscription limits from Anthropic. When Orca starts the shared HQ service, direct Claude plan checks are also unavailable to browser and Paseo clients using that service.

**Know when Claude Code needs you** is optional. On the selected host, HQ reads the user-level `settings.json` in the folders specified by `$CLAUDE_CONFIG_DIR`, or in `~/.claude` and `~/.config/claude` by default. Opening HQ leaves those settings unchanged. A verified remote viewer can also manage these settings on the host.

1. In **Sources & repos**, open **What will change** to review the files, five event hooks and command.
2. Choose **Turn on** to add HQ’s entries. HQ preserves unrelated settings and hooks, keeps a one-time `settings.json.agent-productivity-backup` beside the file and installs its event script in the HQ data folder’s `claude-hooks/` directory. The script sends session and task status to HQ on loopback. **Repair** updates HQ’s entries and files.
3. Choose **Turn off** before uninstalling to remove HQ’s entries, script and registry. The backup stays in place. HQ stops if it cannot edit the settings safely.

If you see **Remove old status line**, restore your previous setting as shown, then verify removal. HQ can clean up its old files after verification. The plugin ships no status-line installer or shell wrapper.

## Remote access

If you run agents elsewhere, the **host** runs the agents and stores their history. The **viewer** opens the remote dashboard. Both must meet the plugin requirements.

1. Check that the host and viewer are untagged devices on the same Tailscale account, with MagicDNS, private HTTPS and Serve available.
2. Pair the host in Orca on the viewer, using its direct Tailscale address or full MagicDNS name.
3. Install the same version from the same source on both. Keep Orca running with HQ enabled on the host.
4. Open **Agent HQ** on the viewer and select the host’s card. Check its name and a familiar project in **Overview**.

Each card shows today’s sessions, recorded tokens by provider, merged PRs and last sync. Use the machine name at the top to switch or return to **All machines**. Check the name before changing settings.

See the [remote access and recovery guide](https://github.com/kelvicthrust/agent-productivity-hq/blob/main/docs/delivery/setup.md#remote-access) for ports, manual pairing and troubleshooting.

## Access and removal

Verification can start automatically on a new, eligible host. A verified viewer gets full access, including reports, account connections, refresh, settings and reset. The viewer briefly answers a private verification request, and the host shares only over private Tailscale HTTPS. Orca stores your Mac selection and protects the device key and grant in its encrypted plugin storage.

Each host grants access to one verified viewer. To stop sharing, choose **Revoke access** on the host, or turn off automatic access before verification. Removing the plugin from the viewer does not withdraw access.

To reinstall on the same viewer, keep the Orca connection and the host’s existing permission. Install the same build, then open Agent HQ. The host and viewer verify the replacement automatically.

Revoke access before you remove the host’s plugin or switch installation sources. If you installed from the previous repository, follow the [source change guide](https://github.com/kelvicthrust/agent-productivity-hq/blob/main/docs/delivery/setup.md#update-or-switch-sources). Disable the old copy everywhere you installed it. Folder and directory installations have separate Orca storage.

## Review the code

The `vX.Y.Z` plugin tag includes the worker TypeScript at the root, the client and shared sources in `source/src/`, and the dependency lockfile in `source/pnpm-lock.yaml`. The panel and browser share libraries and static assets. The readable service and vendor modules are in `host/runtime/app/src/` and `host/runtime/app/vendor/`. To rebuild, use the matching `hq-vX.Y.Z` source tag in the [HQ repository](https://github.com/kelvicthrust/agent-productivity-hq) and follow the [release checks](https://github.com/kelvicthrust/agent-productivity-hq/blob/main/docs/delivery/publishing.md#orca-release-checks).

[License](LICENSE) · [Third-party notices](THIRD-PARTY-NOTICES.txt)
