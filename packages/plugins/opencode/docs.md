# opencode, as a chat agent

olai runs opencode, downloading it the first time you talk to it, and offers it as **OpenCode**.[^runs] For what a conversation is, read [talking to an agent](../chat.md).

## What olai runs

olai starts `opencode acp` in the directory it serves.[^cwd] It runs the downloaded copy, unless `OLAI_OPENCODE` names one of your own.[^path] Its switch is on the **Plugins** panel.[^off]

> This page is about opencode 2, read against version 2.6.7. Against version 1 nothing here matches.[^one]

## olai's tools reach opencode as JavaScript

opencode 2 does not give the model olai's tools one at a time. It gives one `execute` tool whose argument is a short JavaScript program calling `tools.<server>.<tool>`, which opencode calls **Code Mode**.[^codemode] Several of olai's tools can go in one program, each named on its own line.[^several][^naming]

## What it asks you about

Every tool call goes through `execute`, so a permission request is named `execute` whichever tool is inside. olai answers one without asking you only when four conditions hold, listed at the foot of this page.[^four] Answering once covers the whole program.[^once] Nothing turns permission questions off.[^bypass]

## Sending a message while it works

A message you send while opencode works joins the reply already running; if none is running, olai sends it as an ordinary message.[^steer] There is no queue.[^noqueue] A subagent is a conversation of its own and can outlast the reply.[^subagent]

## Models, signing in, and when it does not appear

The picker lists the model ids opencode reports, under its own labels.[^models] Signing in needs a terminal on the server, and the card names the command to run there.[^login] Then put the chat to sleep and open it again.[^sleep] A missing `opencode` is listed but cannot start.[^missing]

[^runs]: olai ships no copy of opencode and no adapter for it. The program comes from the [agent downloads](agent-distro.md) plugin, which fetches it the first time a conversation needs it, checks it, and shows the version that copy answers `--version` with. Later conversations start at once.

[^path]: `OLAI_OPENCODE` names the `opencode` program olai runs. Unset, olai downloads agent-distro's copy the first time it is used. Set to a path, olai runs that copy and downloads nothing. Set to the empty string, opencode is switched off. An `opencode` on this server's `PATH` is never run.

[^cwd]: olai does not pass a `--cwd` option, because opencode 2 answers that option with its usage text instead of starting. The program starts in the directory olai serves, which is also the directory opencode lists saved conversations for. olai filters that list again on its own side.

[^off]: Switch the plugin off either by putting `on: no` on the `opencode` node in `_olai/Settings.olai`, or with its switch on the **Plugins** panel, the list of olai's parts ([choosing what runs](../settings.md)).

[^one]: Version 1 talks to olai differently. It puts a tool's name at the start of the call id, spells a tool from an MCP server `<server>_<tool>`, and holds a message you send mid-reply instead of adding it to the reply. Against version 1 nothing on this page holds: no call is named, and every permission question reaches you.

[^codemode]: A **Code Mode** program reads like `return await tools.olai.outlines_done({ id: "n1" })`. What opencode reports back says what the program actually ran, with `metadata.error: true` when anything failed or was refused. The program's return value comes back as plain text, and that is where olai reads a tool's answer: there is no structured result here. `tools` also holds opencode's own built-in tools, under `tools.opencode.*`, `tools.automation.*` and `tools.machine.*`.

[^several]: A program that calls several tools shows each call on a line of its own, with the `execute` call itself folded away. Where the two disagree, what opencode reported running beats what the program said it would do. Such a program gets no single answer, so the link to the outline and the summary of what was written, which olai draws from a single answer, are missing for it. Opening the call shows what came back.

[^naming]: The name of a tool is a field on the message rather than part of the call id. `tool_call` and a permission request's `toolCall` carry a `name` beside the `title`, and the name stays with the call. The `toolCallId` is a meaningless `chatcmpl-tool-<hex>`, and the `title` is display text that changes over the life of a call, so neither one names a tool reliably.

[^four]: The JavaScript inside is the only thing that tells one `execute` call from another, so all four conditions below must hold. In short: the request is about an `execute` call, its code fits the small set of shapes olai accepts, every server it names is one olai handed this conversation, and the request offers an option that means allow.

[^once]: opencode asks once for each tool call inside the program and sends the same request every time, so answering one answers all of them. The options arrive as `once`, `always` and `reject`, and olai reads what each option means rather than where it sits. `always` is left out when there is nothing to save.

    Refusing one call inside a program does not fail the reply: the `execute` call finishes with `Permission.DeclinedError` as its result and `metadata.error: true`, and the model reads that as the answer. A program that calls no tool at all is never asked about.

[^bypass]: opencode's two modes are `build` and `plan`, and asking for `session/set_mode "bypassPermissions"` is refused. Approving everything unattended is configured in opencode's own `opencode.json`, outside the protocol olai speaks.

[^steer]: When olai and opencode first connect, opencode answers `_meta.steering.supported: true`, so the box you type in shows **Interrupt**, which adds your message to the reply already running. olai draws that control on what opencode said rather than on a guess.

[^noqueue]: opencode advertises steering and no queue when olai connects to it. So a message you send while a reply runs is steered into that reply, and the palette's **Say to a chat** box says that before you send ([giving an agent work](../giving-an-agent-work.md)). An ordinary second prompt sent mid-reply, one that is not steered because it carries files, is refused with `-32603 "Session already has an active ACP prompt: <sessionId>"`.

[^subagent]: A `subagent` call says which agent was sent out and what it was asked to do. The line that sent it finishes at once, and the reply may end while the subagent works. Then its line reads *ended (never reported back)* although it is still working. The main agent's later report on it is drawn as a reply of its own, which stays marked as still arriving after the agent reads idle. The box takes your next message meanwhile.

[^models]: The picker shows an id under opencode's own label, the provider's name and the model's, such as `anthropic/claude-sonnet-5` under **Anthropic / Claude Sonnet 5**, so olai needs no short names of its own. A conversation has three settings, `model`, `effort` (how much the model thinks) and `mode`, and a change comes back in opencode's reply rather than as a separate announcement. What opencode's list of saved conversations holds is in a closed block at the foot of this page.

[^login]: The one sign-in method is `opencode-login`, and olai cannot run it for you, so the card has no button. It names the method and the exact command to type in a terminal on the server, starting with the full path olai found and ending `auth login --standalone`. Both `opencode acp --login` and `opencode auth login` answer *Pass an integration ID or name when running without an interactive terminal* and exit 1 when they find no terminal, and `auth login <target> --method key` answers *API key input requires an interactive terminal*.

[^sleep]: Putting the chat to sleep is what picks up a new sign-in. An `opencode acp` reads its credentials when it starts and never again, so a conversation inside the running program never sees an account connected afterwards, and **Fresh start** is not enough either. **Put to sleep** is on the chat's menu under **Chats**, on a node's own menu, and in the command palette, which `Cmd` + `K` opens (`Ctrl` elsewhere). Opening the chat again continues it in a newly started program.

[^missing]: opencode is then not offered anywhere a chat begins, and the **Plugins** panel files it under **Needs attention**, with the reason. That happens when `OLAI_OPENCODE` is empty, when it names a program that will not run, and when the [agent downloads](agent-distro.md) plugin is off with no copy named. Switch the plugin off and on to look again; an environment change needs a restart.

    A provider failure is an error on your message: `-32003` with the provider's words, such as *Weekly limit reached*, when out of quota, and `-32603` otherwise. Your message is marked undelivered, with opencode's words beside it.

<details>
<summary>When olai answers a permission without asking</summary>

1. the request is about an `execute` call. A `shell`, a `subagent`, a `read` or an unnamed call is yours to answer;
2. its `rawInput.code` fits the small set of shapes olai accepts: a sequence of `tools.<server>.<tool>(literal)` calls, optionally given names and returned. A comment, a string, an operator, a variable argument, a template or a property read puts a program outside that set;
3. it calls at least one tool, and every server it names is one olai handed this conversation. opencode's own `tools.opencode.*`, `tools.automation.*` and `tools.machine.*` never are. A server whose name is not a valid JavaScript name is reached as `tools["xyne-spaces"]`, which olai accepts for a plain text key alone;
4. the request offers an option that means allow.

</details>

<details>
<summary>Saved conversations, memory, and where the sign-in writes</summary>

opencode's list of saved conversations holds the protocol's four fields: `sessionId`, `cwd`, `title` and `updatedAt`. It also lists a subagent's own conversation, marked with `_meta["opencode/child-session"]`. olai leaves that one out: it is part of the conversation that sent the subagent out, so it is never offered as an earlier chat.

The list answers a page of at most 100 conversations, with a cursor for the next page when its own server has one. On version 2.2.7, three saved conversations came with a cursor anyway, and following it returned no rows. olai asks for no next page, so a directory with more than 100 saved conversations shows only that first page.

opencode's memory is a plugin you add yourself, and olai installs none, so the rows under the node a chat hangs from are the conversation's only memory.

`--standalone` is in the sign-in command on purpose: it writes to `$XDG_DATA_HOME/opencode/opencode.db`, which is where the `opencode acp` olai starts reads its credentials. Without it, opencode goes through its own background service on `127.0.0.1:49374`, and whether what that stores is what `acp` reads has not been checked here.

</details>
