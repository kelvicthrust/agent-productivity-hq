# Agent HQ for Orca

Open Agent HQ in the Orca sidebar to see which agents need an answer. Review merged pull requests, explore recorded token usage and generate a Work Review without leaving Orca.

## Install and open

Use Orca Desktop 1.4.316 or later on a Mac with Apple silicon. Orca provides the runtime. Local use requires no additional account, pairing or Tailscale.

1. In Orca, open **Settings → Plugins → Add plugin → From a Git URL**.
2. Paste the plugin URL and choose **Install**.

   ```text
   https://github.com/kelvicthrust/orca-agent-hq
   ```

3. Approve only a build you trust. The plugin’s Full access worker runs as your macOS user.
4. Open **Agent HQ** and select the **This Mac** card. If Setup opens, review the sources HQ found and choose **Finish setup**.
5. Open **Overview** to see recorded usage. Connect GitHub to include merged pull requests.

To keep this dashboard private, open **Manage access** and turn off automatic access or revoke existing access.

You can also install from a ZIP, available from release 1.9.0 onward. Download the Orca ZIP and `SHA256SUMS` from the same [GitHub release](https://github.com/kelvicthrust/agent-productivity-hq/releases). Run `shasum -a 256` on the ZIP and compare the result with its line in `SHA256SUMS`. Stop if they don’t match. Unzip it and choose **Settings → Plugins → Add plugin → From a folder → Agent-HQ**.

## See your agents

Open **HQ** to see live agent titles, workspace names and status. It uses Orca’s **Read workspaces** and **Read agents** permissions, with no extra setup. These labels may include personal text, and an approved remote viewer can see them too. HQ keeps this information in memory and skips chat history. Agents without an exact session match appear separately and add nothing to usage totals.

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

Revoke access before you remove the host’s plugin or switch installation sources. When switching sources, disable the old copy everywhere you installed it. Folder and directory installations have separate Orca storage.

[Source and build instructions](https://github.com/kelvicthrust/agent-productivity-hq) · [License](LICENSE) · [Third-party notices](THIRD-PARTY-NOTICES.txt)
