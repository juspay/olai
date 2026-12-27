# Antigravity CLI, as a chat agent

olai runs `agy` and offers it as **Antigravity CLI**. It downloads `agy` the first time you talk to it.[^runs] For what a conversation is, read [talking to an agent](../chat.md).

## What olai runs

olai starts `agy acp --process-per-session`[^flag] in the directory it serves.[^floor] The copy it runs is the one [agent downloads](agent-distro.md) fetched, unless `OLAI_AGY` names one of your own.[^path] Its switch is on the **Plugins** panel.[^off]

## What it asks you about

olai opens and reopens every conversation in `agy`'s `auto` mode.[^auto] In that mode, `agy` 1.5.19 still asks before every MCP tool call, offering **Allow** and **Deny**.[^asks] olai answers for its own tools, and puts every other question to you.[^rule] `agy` sees olai's tools under names with no underscore, `markdownRead` for `markdown_read`.[^names] To stop being asked about one server's tools, add an allow rule for that server in `agy`'s own permissions.[^allow]

`agy` 1.6.4 loads olai's tools on demand, which olai has not read: such a call may show no friendly name, and may ask first.[^demand]

## What olai reads, and what it does not

olai reads a call's tool name and the current model, and names the model in the conversation's header.[^read] It does not read which call started a subagent, and it draws no structured answer from a tool.[^notread] Google says a message sent while a reply runs steers that reply; olai has not tried this.[^steer]

## Signing in, and when it does not appear

Signing in needs a terminal on the server. The card names the command, and starts nothing.[^login] A missing `agy` is listed but cannot start.[^missing] A kolu terminal running `agy` shows Antigravity CLI's mark and state on its row ([kolu terminals](kolu.md)).

[^runs]: olai ships no copy of `agy` and no adapter for it. The program comes from the [agent downloads](agent-distro.md) plugin, which fetches it the first time a conversation needs it, checks it, and shows the version that copy reports. The name olai shows, **Antigravity CLI**, and the "A" mark beside it are the ones kolu shows for the same agent.

[^flag]: Google's [ACP page](https://antigravity.google/docs/ide/extensions/acp) says `--process-per-session` serves "each session from an isolated worker process (used by default for ACP Registry installs)". Since 1.5.26, `agy` takes an MCP server over HTTP without it. The flag stays because Google's registry installs run it, and what this page says `agy` sends was read with it. Nor does olai pass `--dangerously-skip-permissions`, which the same page keeps to a "sandboxed or disposable environment".

[^floor]: `agy acp` is an Agent Client Protocol server over standard input and output, added in `agy` 1.5.0 according to Google's release notes. What this page says `agy` sends was read against `agy` 1.5.19. olai downloads `agy` 1.6.4: what this page says changed since then is Google's word, from its pages and from `agy changelog`, and olai has not tried it.

[^path]: `OLAI_AGY` names the `agy` program olai runs. Unset, olai downloads agent-distro's copy the first time it is used. Set to a path, olai runs that copy and downloads nothing. Set to the empty string, Antigravity CLI is switched off. An `agy` on this server's `PATH` is never run.

[^off]: Switch the plugin off either by putting `on: no` on the `antigravity` node in `_olai/Settings.olai`, or with its switch on the **Plugins** panel, the list of olai's parts ([choosing what runs](../settings.md)).

[^auto]: Google's [permissions page](https://antigravity.google/docs/permissions): in `auto`, `agy` edits files in your project and runs commands inside its terminal sandbox without asking. A command that must run outside the sandbox is judged automatically: safe, reversible ones run, risky or irreversible ones still ask.

    Google's ACP page offers `auto` only "when Auto mode and the OS terminal sandbox are available for your environment and account". If `agy` refuses the mode, the conversation says so and carries on in `agy`'s default mode, which asks about more. The mode is one of the settings you can change.

[^asks]: Read against `agy` 1.5.19: in `auto`, a question comes before every MCP tool call, with an **Allow** option and a **Deny** option. Google's [permissions page](https://antigravity.google/docs/permissions) says unconfigured MCP tools default to Ask. Google's changelog for 1.6.0 says `auto`, on a personal account, approves a call to a tool its server marks read-only and not destructive. olai has not tried that.

[^rule]: olai answers only a name with one underscore after `mcp_`, whose server olai handed the conversation. `agy` sends that name for a tool it loads up front. A name with more underscores has more than one reading and is put to you: `mcp_olai_extra_x` could be olai's `extra_x` or a tool of a server called `olai_extra`.

[^names]: A tool name is written with an underscore between words. In `agy`'s `mcp_<server>_<tool>`, that means the name cannot say where the server's name ends. olai lists its own tools at a second address where each `_x` is written `X`, and `agy` 1.5.19 called them by that name. The name is only what `agy` sees; every tool keeps its ordinary name everywhere else.

[^allow]: Google spells an allow rule `mcp(server/tool)` for one tool, or `mcp(server/*)` for every tool of one server, in `agy`'s own permissions ([permissions](https://antigravity.google/docs/permissions)). olai hands its own tools as the server `olai`, so the rule for them is `mcp(olai/*)`. Google says these rules, in `~/.gemini/antigravity-cli/settings.json`, apply to `agy acp` too. Since 1.6.2 an `ask` rule wins over an `allow` rule for the same tool. Whether a rule stops the question in an olai chat is not tried. olai never changes those settings.

[^demand]: Google's changelog for 1.5.26: tools an editor hands `agy acp` load on demand by default. Google's [MCP page](https://antigravity.google/docs/mcp) says such a tool is called through the built-in `call_mcp_tool`, passing the server, the tool and the arguments, and only a tool loaded up front is called as `mcp_<server>_<tool>`. What a call through `call_mcp_tool` sends olai is published nowhere, and olai has not recorded one, so olai reads only the second.

[^read]: Read against `agy` 1.5.19: the tool name is the `name` field on the call, never its title. The model is the one session option of category `model`, shown under `agy`'s own label. Every option `agy` offers, such as the model, the thinking level and the mode, is drawn as a setting you can change.

[^notread]: Nothing `agy` sends says which call started a subagent or a background task, so none is drawn. A finished call carries the tool's text, not its structured answer, so the link to the outline and the summary of what was written are missing for olai's tools.

[^steer]: Google's [ACP page](https://antigravity.google/docs/ide/extensions/acp): "Sending a prompt while a turn runs steers that turn instead of starting a new one." olai offers no **Interrupt** control for `agy`. What `agy` does with a message sent while a reply runs is not tried here. `agy` advertises neither a queue nor steering when olai connects to it, and its plugin declares nothing, so the palette's **Say to a chat** box says that `agy` has not said what it does ([giving an agent work](../giving-an-agent-work.md)).

[^login]: Google lists four ways in: `oauth-personal`, `gemini-api-key`, `agent-platform` and `terminal-login`. Its flag `agy acp --login` is to "Sign in with a personal Google Account interactively in the terminal by pasting a code, then exit."

    Whether it reads that code from olai's card is not tried, so the card has no button. It shows the full path of the copy olai runs, followed by `acp --login`, to run in a terminal on the server. Whether a running conversation sees the new sign-in is not tried.

[^missing]: Antigravity CLI is then not offered anywhere a chat begins, and the **Plugins** panel files it under **Needs attention**, with the reason. It reads that way when `OLAI_AGY` is empty, when it names a program that will not run, and when the [agent downloads](agent-distro.md) plugin is off and no copy is named. Switch the plugin off and on to look again without restarting olai.
