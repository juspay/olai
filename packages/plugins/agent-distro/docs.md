# Agent downloads: coding agents fetched when first used

This plugin downloads a coding agent from [agent-distro](https://github.com/juspay/agent-distro) the first time a conversation needs it, and keeps it up to date afterwards.

## What happens the first time

olai reads agent-distro's published list for your kind of machine, has your Nix copy that agent from agent-distro's binary cache, and checks the copy before it is used.[^check] Every conversation asking for the same agent waits on the one download.[^owner][^wait]

## How it stays up to date

When a conversation with an agent starts, olai looks for a newer copy of it at most once per agent-distro publishing run, which is four times a day.[^schedule] A newer copy downloads in the background and is checked when the next conversation starts. A conversation already running keeps the copy it began with.[^roots] After an olai upgrade, each copy is checked again before its next use.[^upgrade]

## See what you have

The **Plugins** panel lists what this machine has downloaded, in the **Agent downloads** row: one line per agent, with the version its copy answered and when that copy arrived.[^line] Click **Look now** on a line to look for a newer copy of that agent straight away.

## What it needs

- A network connection the first time an agent is used.
- A Nix that will take the copy: `nix` on olai's `PATH`, or the one a packaged olai carries.[^nix]

## When a download fails

The agent stays in the list, and the reason is shown in Nix's own words. Nothing is remembered: the next try starts again.[^offline]

<details>
<summary>The variables this plugin reads</summary>

A packaged olai sets each of these from agent-distro's own settings. Set one yourself to override it.

| Variable | What it holds |
| --- | --- |
| `OLAI_AGENT_DISTRO_INDEX` | the address of agent-distro's published list. Empty: nothing is downloaded. |
| `OLAI_AGENT_DISTRO_CACHE` | the binary cache the agents come from |
| `OLAI_AGENT_DISTRO_KEY` | the key that cache signs with |
| `OLAI_AGENT_DISTRO_SCHEDULE` | agent-distro's publishing period and the offset of its first run, in seconds |
| `OLAI_AGENT_DISTRO_NIX` | a directory holding a `nix`, used only when the machine has none |

</details>

[^check]: The check has three parts. Nix verifies the copy against the cache's signature, or against its own hash for a content-addressed copy. The program must answer `--version`, which is the version olai shows. The agent must then complete olai's handshake; signing in comes later, in the conversation. Both run in a directory of olai's own, never the one you serve, so a project's settings cannot fail a good copy. A copy that fails is never used.

[^owner]: The download belongs to this plugin, not to the conversation that started it. Closing that conversation does not stop it; switching this plugin off or stopping olai does. A conversation still waiting then reads that agent downloads was switched off.

[^wait]: The waiting conversation says whether the download or the check is happening, with Nix's own latest line, such as `/nix/store/…-opencode: 12.0 MiB of 129.0 MiB`, and opens once the check passes. The agent line of a conversation on a downloaded agent names that copy's version after the agent's name, as `OpenCode · opencode 0.0.0-fake`.


[^schedule]: The rule is agent-distro's own: a look is due when one of agent-distro's scheduled publishing runs has come round since the last look. A look that fails, such as one made offline, does not count, and the agent you already have keeps working.

[^roots]: Each copy in use is kept from Nix's garbage collector: the newest copy of each agent, and any older copy a running conversation still uses. They are recorded under `$XDG_STATE_HOME/olai/agent-distro`, or `~/.local/state/olai/agent-distro`. Every olai on the machine shares them, so two olai never keep different copies of one agent.

[^upgrade]: A copy the new olai cannot start is replaced, in that same start, by agent-distro's newest copy, once that one answers. The row then says which copy failed and what replaced it. If the newest copy fails too, the conversation shows both reasons, and the row is filed under **Needs attention**.

[^line]: Each line also says how the last look ended: that the copy is up to date, that a newer copy was downloaded and will be checked when the next conversation starts, or why olai could not look. A look that failed, or one whose newer copy would not answer, files this row under **Needs attention** in the panel.

[^nix]: The copy is chosen by the Nix that keeps your store, which is the Nix daemon's on most machines, whatever `nix` olai runs. On Linux with that Nix at 2.17 to 2.34, olai fetches the content-addressed copy, which needs no trust. Elsewhere it fetches the signed copy, and your Nix takes it only if it trusts it: add the user olai runs as to `nix.settings.trusted-users`, or agent-distro's cache key to `nix.settings.trusted-public-keys`. The failure message names both.

[^offline]: Offline, an agent you have already downloaded keeps working. One you have never downloaded cannot start until there is a network. agent-distro publishes for x86_64 Linux and Apple silicon Macs only. On any other machine, the message names the agent's own variable, such as `OLAI_OPENCODE`: point it at a copy of your own.
