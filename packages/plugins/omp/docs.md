# Oh My Pi, as a chat agent

olai runs Oh My Pi as `omp --approval-mode yolo acp`, downloading it the first time you talk to it.[^runs] For what a conversation is, read [talking to an agent](../chat.md).

## What olai runs

It runs the downloaded copy, unless `OLAI_OMP` names one of your own.[^path] omp works in the directory olai serves.[^cwd] There is no mode here that turns permission questions off.[^bypass] Its switch is on the **Plugins** panel.[^off]

> `--approval-mode yolo` means omp asks you nothing, except before a command omp counts as critical, a deletion, a move or a rename.[^yolo]

## olai's tools run as commands of omp's shell

With omp's default `tools.commands` setting, each of olai's tools is a command of omp's own shell. A call arrives as a `bash` call such as `mcp__olai_outlines_done --id order`, and olai draws it as its own tool.[^commands] A permission question about such a line is yours to answer.[^asks]

![A read drawn as olai's own tool](../images/omp/omp-olai-read.png)

## Sending a message while it works

A message you send while omp is working replaces the reply in progress: the first reply ends as cancelled, and your new message is answered.[^replace] There is no way to interrupt a reply either.[^steering]

## What you see while it answers

Shell commands run as olai's own processes, started in the directory olai serves, and olai is what stops them.[^terminal] omp names each call when it starts it, as in `bash` or `ask`.[^naming] Subagents are drawn in one column rather than side by side.[^flat]

## Models, saved conversations, and when it does not appear

The picker lists the model ids omp reports, such as `litellm/kimi-k3`, under omp's own labels.[^models] omp loads only the MCP servers olai hands it, plus the extensions and skills in your own `~/.omp`.[^config] If `omp` is not found, it is listed but cannot start.[^missing]

[^runs]: olai offers the agent as **Oh My Pi**. omp speaks olai's protocol itself and talks to MCP servers itself, so olai ships no adapter for it. The program comes from the [agent downloads](agent-distro.md) plugin, which fetches it the first time a conversation needs it, checks it, and shows the version that copy reports. Every reading on this page was taken against omp 19.8.6.

[^path]: `OLAI_OMP` names the `omp` program olai runs. Unset, olai downloads agent-distro's copy the first time it is used. Set to a path, olai runs that copy and downloads nothing. Set to the empty string, Oh My Pi is switched off. An `omp` on this server's `PATH` is never run.

[^cwd]: Nothing on the command line tells omp where to work. It reads the directory it was started in, which is the directory olai serves, and its own calls carry a full path of their own.

[^bypass]: omp's two modes are `default` and `plan`, and asking for `session/set_mode "bypassPermissions"` answers `-32603` with *Unsupported ACP mode: bypassPermissions*.

[^off]: Switch the plugin off either by putting `on: no` on the `omp` node in `_olai/Settings.olai`, or with its switch on the **Plugins** panel, the list of olai's parts ([choosing what runs](../settings.md)).

[^yolo]: `--approval-mode yolo` still asks before a command omp counts as critical, a command matching a prompt pattern in omp's `bash.patterns`, and an edit that deletes, moves or renames a file. A `tools.approval` rule of your own, in omp's settings, narrows what it covers, and olai never answers more than that rule allows.

[^commands]: omp reports every tool a shell line ran, and olai reads that report, never the command text. It gives the line the tool's friendly name, the link to the outline and the summary of what was written. A line that ran two of olai's tools is named after both and shows no single answer. A line that only asked for `--help` stays a plain command. With `tools.commands: false`, omp sends the tools directly, and olai reads that too.

[^asks]: omp asks about the `bash` call the line rides in, so `bash` is the only name olai has for it, and olai does not read the command to find out which tool it runs. A call olai cannot identify for certain is one it asks you about. With `--approval-mode yolo` that rarely happens; a `tools.approval` rule of your own is what would bring it up.

[^replace]: omp cancels the reply in progress and answers what you just sent, so that first cancelled line is the same one you get by pressing **Cancel**. A message arriving during a reply omp started itself answers `-32000 session_busy`. omp advertises neither a queue nor steering, so olai reads its plugin's word, which says the running reply ends. The palette's **Say to a chat** box draws that where you cannot miss it ([giving an agent work](../giving-an-agent-work.md)).

[^steering]: Asking for `_session/steering` answers `-32603 "Unknown ACP ext method"`. To omp, sending a message during a reply already is the interruption.

[^terminal]: olai tells omp that it can run terminals, omp asks olai to create one, and the tool call carries that terminal. The output you watch arrive under the line comes from a process started in the directory olai serves, and olai is what stops it when you cancel or the conversation ends. A line of olai's tools runs inside omp instead, and what it printed is shown as text.

[^naming]: omp says a call's name only in its first message about the call, so olai remembers it for the rest of the call, a permission request included. The call id is the model provider's own and names nothing. The title is the `$ <command>` line for a `bash`, so the title never names the tool, and a call omp started with no name is a call you are asked about.

[^flat]: Nothing in what omp sends says which call started a subagent, so every call is drawn in one column instead of a column per subagent.

[^models]: The labels in the picker are omp's own, so olai needs no short names of its own. Saved conversations are listed newest first, a page at a time, each with a true count of its messages, which is what the picker says about a conversation's length.

    olai sends no limit and does not ask for the next page, so a directory with more than fifty saved omp conversations shows the newest page and leaves out the rest.

[^config]: The strip of servers lists what olai handed over. omp starts a server from your own settings only when its `mcp.acpServers` names it. A server that will not connect still opens the conversation, and omp says so there in its own words, because it reports nothing per server.

    omp's `memory.backend` setting is `off` by default, and olai leaves it to your own `~/.omp`. The rows under the node the chat hangs from are the conversation's only memory.

[^missing]: An agent that cannot be started is not offered anywhere a chat begins, and the **Plugins** panel files it under **Needs attention**, with the reason. It reads that way when `OLAI_OMP` is empty, when it names a program that will not run, and when the [agent downloads](agent-distro.md) plugin is off and no copy is named. Switch the plugin off and on to look again without restarting olai; a change to the service's environment does need a restart.

<details>
<summary>A message sent mid-reply replacing the reply</summary>

![A mid-turn send replacing the turn](../images/omp/omp-busy-send.png)

</details>
