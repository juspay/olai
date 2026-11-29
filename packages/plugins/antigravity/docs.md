# Antigravity CLI, as a chat agent

olai runs the `agy` it finds on this server's search path, and offers it as **Antigravity CLI**.[^runs] For what a conversation is, read [talking to an agent](../chat.md).

## What olai runs

olai starts `agy acp --process-per-session` in the directory it serves.[^floor] It looks for `agy` in the directories `OLAI_AGENT_PATH` lists, which are not the ones your shell searches.[^path] The flag is there because olai hands `agy` its tools as an MCP server over HTTP.[^flag] Its switch is on the **Plugins** panel.[^off]

## What it asks you about

`agy` asks before it calls a tool of an MCP server.[^asks] olai answers that question itself when the tool is one of its own, and puts every other one to you.[^rule] To stop `agy` asking about another server's tools, add an allow rule in `agy`'s own permissions.[^allow]

## What olai reads, and what it does not

olai reads a call's tool name and the current model, and names the model in the conversation's header.[^read] It does not read which call started a subagent, and it draws no structured answer from a tool.[^notread] Google says a message sent while a reply runs steers that reply; olai has not tried this.[^steer]

## Signing in, and when it does not appear

Signing in needs a terminal on the server. The card names the command, and starts nothing.[^login] A missing `agy` is listed but cannot start.[^missing] A kolu terminal running `agy` shows Antigravity CLI's mark and state on its row ([kolu terminals](kolu.md)).

[^runs]: olai ships no copy of `agy` and no adapter for it, and there is no variable for naming a different one, so the `agy` on the search path is the one that runs. The name olai shows, **Antigravity CLI**, and the "A" mark beside it are the ones kolu shows for the same agent.

[^floor]: `agy acp` is an Agent Client Protocol server over standard input and output, added in `agy` 1.5.0 according to Google's release notes. What this page says `agy` sends was read against `agy` 1.5.19.

[^path]: `OLAI_AGENT_PATH` is the list of directories olai looks in for `agy`. If you set it, it replaces the search path rather than adding to it. Run as a user service, olai inherits neither your profile nor your login shell ([keeping it running](../deploying.md)), so an `agy` you can run in a terminal is not necessarily one this process can find.

[^flag]: Google's [ACP page](https://antigravity.google/docs/ide/extensions/acp) says of `--process-per-session`: "Required for HTTP MCP servers that your editor configures." olai does not pass `--dangerously-skip-permissions`, which the same page says to use only "in a sandboxed or disposable environment".

[^off]: Switch the plugin off either by putting `on: no` on the `antigravity` node in `_olai/Settings.olai`, or with its switch on the **Plugins** panel, the list of olai's parts ([choosing what runs](../settings.md)).

[^asks]: Google's [permissions page](https://antigravity.google/docs/permissions) says "MCP tools default to Ask". Read against `agy` 1.5.19, the question names the tool as `mcp_<server>_<tool>` in a `name` field, and offers an allow option and a reject option.

[^rule]: olai answers without asking you only when the question names a tool, the name is `mcp_<server>_<tool>` for a server olai handed this conversation, and an option means allow. A tool of `agy`'s own, a server you configured, or an unnamed call reaches you. A server you configured whose name starts with olai's server name and an underscore would be read as olai's.

[^allow]: Google spells an allow rule `mcp(server/tool)` for one tool, or `mcp(server/*)` for every tool of one server, in `agy`'s own permissions. olai never changes those settings ([permissions](https://antigravity.google/docs/permissions)).

[^read]: Read against `agy` 1.5.19: the tool name is the `name` field on the call, never its title. The model is the one session option of category `model`, shown under `agy`'s own label. Every option `agy` offers, such as the model, the thinking level and the mode, is drawn as a setting you can change.

[^notread]: Nothing `agy` sends says which call started a subagent or a background task, so none is drawn. A finished call carries the tool's text, not its structured answer, so the link to the outline and the summary of what was written are missing for olai's tools.

[^steer]: Google's [ACP page](https://antigravity.google/docs/ide/extensions/acp): "Sending a prompt while a turn runs steers that turn instead of starting a new one." olai offers no **Interrupt** control for `agy` and promises no queue. What `agy` does with a message sent while a reply runs is not tried here.

[^login]: Google documents `agy acp --login` to "Sign in with Google interactively in the terminal by pasting a code, then exit." Whether it reads that code from olai's card is not tried, so the card has no button. It shows the full path olai found, followed by `acp --login`, to run in a terminal on the server. Whether a running conversation sees the new sign-in is not tried.

[^missing]: Antigravity CLI is then not offered anywhere a chat begins, and the **Plugins** panel files it under **Needs attention**, saying *put `agy` on this server's `PATH`*, with a link to <https://antigravity.google/docs/install>. Install it where the olai server can see it, then switch the plugin off and on to look again without restarting olai.
