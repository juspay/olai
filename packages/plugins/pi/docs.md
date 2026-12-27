# pi, as a chat agent

pi needs two parts: the `pi` program, which olai downloads the first time you talk to it, and a helper program called an adapter, which comes with olai.[^pinned]

## What olai runs

olai offers pi as **Pi**. It starts pi through the adapter, and tells the adapter which `pi` to run.[^handed] Set `OLAI_PI` to run a copy of your own.[^path] Its switch is on the **Plugins** panel.[^off] For what a conversation is, read [talking to an agent](../chat.md).

## How olai's tools reach pi

The adapter does not hand pi the conversation's MCP servers, so it loads a small extension into each conversation's `pi`, and pi then offers olai's tools like its own.[^bridge] No permission question comes back to you: pi decides them by its own settings.[^permissions]

## Sending a message while it works

A message you send while pi is working waits its turn: pi answers *Queued message (position n).* and replies when the running reply ends.[^kept] **Interrupt** puts your words into the running reply instead.[^steering] No mode turns its permission questions off.[^bypass]

## What you see while it answers

Opening a conversation shows pi's own startup banner, once.[^banner] Shell output arrives under the line for that command with its exit status, and an edit is shown in full, as a diff with `path:line` locations. A failed reply shows pi's own words.[^silent] Saved conversations are listed fifty at a time.[^stored] Memory between conversations is off unless you add a package yourself.[^memory]

## Signing in, and when pi does not appear

You sign in and configure pi by running it in a terminal on the server.[^login] If either part is missing, the **Plugins** panel says which, and what to do about it.[^missing]

[^pinned]: The adapter and the extension that gives pi olai's tools both come with olai, at fixed versions. The `pi` program comes from the [agent downloads](agent-distro.md) plugin, which fetches it the first time a conversation needs it, checks it, and shows the version that copy reports.

    | What | Version |
    | --- | --- |
    | `pi-acp` | 0.0.36 |
    | the `pi` this page was read against, from its source | 1.12.0 |

[^handed]: olai sets `PI_ACP_PI_COMMAND` when it starts the adapter, to the `pi` copy olai runs, so the adapter looks nothing up for itself. If you point `OLAI_ACP_PI` at an adapter of your own, that adapter decides how pi is wired up, and it need not include the extension olai ships.

[^path]: `OLAI_PI` names the `pi` program olai runs. Unset, olai downloads agent-distro's copy the first time it is used. Set to a path, olai runs that copy and downloads nothing. Set to the empty string, pi is switched off. A `pi` on this server's `PATH` is never run.

[^off]: A plugin switched off stops looking for pi and takes away everything it draws. Switch it off either by putting `on: no` on the `pi` node in `_olai/Settings.olai`, or with its switch on the **Plugins** panel, the list of olai's parts ([choosing what runs](../settings.md)).

[^bridge]: pi has an MCP client of its own, but the adapter accepts the conversation's servers and hands them nowhere. So the extension carries them in its environment, and pi's own extension interface registers them as ordinary pi tools. They answer to the same names the other agents use, `olai_*` and `kolu_*`. A tool that fails is shown failed.

[^permissions]: Which actions need permission is pi's own setting, just as each other agent's permissions are its own. The strip of servers lists every server olai handed over, and no tick appears beside a server to say it is connected.

[^kept]: pi's adapter keeps a queue of its own, so a message sent while pi works is kept and answered when the running reply ends. The adapter does not advertise it when olai connects: olai knows it of this adapter. That is what draws **Messages wait their turn** under the box while a reply runs, and what the palette's **Say to a chat** box says before you send ([giving an agent work](../giving-an-agent-work.md)).

[^steering]: The adapter answers `_meta.steering.supported: true` when olai connects, so the box shows **Interrupt** (`Alt` + `Enter`) while a reply runs. Words pi could not take, or that arrive after the reply ended, are sent as an ordinary message, which pi queues behind a running reply. The `/steering` entry in pi's own slash menu is about how pi delivers messages, not about interrupting.

[^bypass]: Asking for `session/set_mode "bypassPermissions"` is refused, because the modes pi offers are its thinking levels rather than permission settings.

[^banner]: The startup banner carries pi's version and the context and skills it loaded. It shows no update notice, because olai sets `PI_SKIP_VERSION_CHECK` and keeps pi up to date itself. pi then sends the same text again as an ordinary message. A program that draws no banner would show it that way, and olai drops the second copy, matching it on the exact text the banner carried.

[^silent]: When pi cannot reach the model provider, the adapter fails your message with the provider's own words, and the message is marked not sent. Words that read like a credential failure come back as a request to sign in instead. A reply in which the model said nothing at all ends normally, and olai says the reply was silent.

[^stored]: pi lists saved conversations fifty at a time. olai sends no limit and does not ask for the next page, so a directory with more than fifty saved pi conversations shows the newest fifty and leaves out the rest.

[^memory]: pi's memory across conversations comes from packages it loads from its own configuration, and olai installs none. The rows under the node the chat hangs from are the conversation's only memory.

[^login]: Signing in is done in pi itself, in a terminal on the server. The copy olai runs is the path in `OLAI_PI` when set, or else agent-distro's, at `~/.local/state/olai/agent-distro/roots/held/pi/bin/pi` (under `$XDG_STATE_HOME/olai` when that is set). olai shows its version, not its path. `/login` shows **Launch pi in the terminal**, the adapter's `pi-acp --terminal-login`, which the panel runs without a terminal, untried here. A `pi` not signed in refuses a conversation with `-32000 "Authentication required"`.

[^missing]: An agent that cannot be started is not offered anywhere a chat begins, and the **Plugins** panel files it under **Needs attention**, with the reason. Switch the plugin off and on to look again; an environment change needs a restart.

    | What is missing | What the panel says |
    | --- | --- |
    | `OLAI_ACP_PI` is unset or empty | *OLAI_ACP_PI is unset or empty — start olai with the wrapper that carries the pinned pi adapter* |
    | no `pi` olai can run | why that copy is missing: `OLAI_PI` empty or naming a program that will not run, the download's own failure, or the [agent downloads](agent-distro.md) plugin being off |

<details>
<summary>Every variable olai reads or sets</summary>

| Variable | What it does |
| --- | --- |
| `OLAI_ACP_PI` | the command line olai runs as the adapter. The wrapper sets it to the build olai ships unless you set it first |
| `OLAI_PI` | the `pi` program olai runs: a path to use that copy, empty to switch pi off |
| `PI_ACP_PI_COMMAND` | olai sets it when it starts the adapter, to the `pi` copy olai runs |
| `PI_SKIP_VERSION_CHECK` | olai sets it when it starts the adapter, so the adapter does not look for a newer pi |
| `PI_ACP_MCP_EXTENSION` | the wrapper sets it to the extension that gives pi olai's tools |

</details>
