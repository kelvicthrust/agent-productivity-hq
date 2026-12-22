# Agent HQ

Open Agent HQ in Paseo to see the illustrated building fill with live coding agents. An owl represents Codex, a fox represents Claude Code, and a rabbit represents Antigravity. The scene includes supported sessions started outside Paseo. The live roster below the drawing shows the same activity in text.

Click **Agent HQ** in Paseo 0.20.0 or later. A fresh installation opens Setup. Use **Overview**, **Trends**, **Delivery**, and **Usage** to explore reports, merged pull requests, and token history. Use **Sources & repos** to manage accounts and choose repositories. HQ runs on the Paseo daemon's Apple Silicon Mac, and clients with daemon management permission can read and manage its HQ data.

The matching Terminal package and Paseo use one service for the same private data folder on the same Mac. Either can start first. Removing the plugin closes its browser share. A running Terminal dashboard stays available until you stop it.

In the Paseo sidebar, **Needs your answer** marks native pending input. **Action needed** marks an active Lavish review waiting for feedback or an explicit workflow handoff, even while Paseo's spinner stays active, and sends a Paseo desktop/mobile notification that opens the waiting agent or workspace. For Paseo-hosted interactive agents, Agent HQ also provides a launch-only `signal_owner_action` tool that sets and auto-clears the `agent-productivity.action-needed` workspace metadata key. You can also clear that flag in the workspace's Command Center.

Read and copy saved Work Reviews from **HQ** or **Overview**. In **Delivery → Work Review**, generate an update with the ChatGPT connection from **Sources & repos**, turn on automatic weekly refresh, or browse saved versions and inspect the linked evidence.

**Open full dashboard**, beside **Refresh**, opens HQ in your browser using your existing Paseo permissions and the host owner's Tailscale identity. Use **Sources & repos → Open owner settings** and the Mac owner's unlock code to reset HQ or change Claude Code settings.

The launcher uses an installed compatible Node runtime. If it cannot find one, **Install runtime** downloads the official ARM64 archive from nodejs.org after you choose that action. The launcher verifies the pinned SHA-256 before installing a private copy.

HQ stores usage from readable Codex, Claude Code, and Antigravity CLI transcripts and session metadata on the daemon host. The live roster shows the recorded Antigravity model when Paseo supplies it. Weekly limits come from Paseo when available. You can also check Codex and Claude Code limits using the existing provider sign-ins. Optional GitHub access reads tracked pull requests. In owner settings, **Turn on**, **Repair**, and **Turn off** manage the optional Claude Code hooks. **What will change** shows which files and commands are involved. Prompt and tool-result text stay out of stored records and plugin responses.

The screenshots use invented sessions.
