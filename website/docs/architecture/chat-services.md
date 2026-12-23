# What chat offers other plugins

Every plugin that can reach a conversation uses one of seven services the chat plugin provides. This page lists them, and what happens while chat is not running.

## The seven services

| Service | What it offers | Which plugins use it |
| --- | --- | --- |
| `agents` | Which engines this build can run. | claude, codex, opencode, pi, omp, antigravity |
| `deliveries` | A way to send a message into a conversation. | kolu, odu, google, and [standing](../plugins/standing.md) through `deliveries-watch` |
| `session-start` | What to ask this machine when a conversation opens. | kolu, odu |
| `chat.seating` | Which rows have agents, with the engine and session of each, from one reading of the directory. | [xyne-spaces](../plugins/xyne-spaces.md) |
| `watching` | What a plugin that mirrors a conversation is told, and when chat's conversations can be reached. | xyne-spaces, and standing through `watching-watch` |
| `conversations` | Starting a chat on a node or a document, speaking into the one there, and which agents can be started. | [vault-plugins](../plugins/vault-plugins.md), standing |
| `chat.beside` | Opening an item's chat in the pane beside the page a press came from. | vault-plugins |

There is no call that reads a conversation: a plugin may start one and talk to it, never hold a copy of what was said.

## While chat is not running

A serve with no chat plugin leaves all seven unavailable, and the plugins panel says so on each plugin's row, naming what it is waiting for. The runtime resolves that the moment chat is back. A plugin that must keep running without chat asks core's go-betweens instead: `conversations-watch`, `deliveries-watch` and `watching-watch` answer nothing while chat is off.[^starting] How a conversation is drawn and stored is on [chat's own page](../plugins/chat.md).

[^starting]: Chat offers its services before it has found an agent and started. Until then `deliveries` lists no conversation and drops a message it is handed. `watching` says when that time is over, and `watching-watch` passes it on, so a plugin does not mistake a chat that is still starting for one that has no conversation.

<details>
<summary>The conversations service, call by call</summary>

The name `conversations` belongs to olai's core rather than to chat, and chat is what stands behind it while it is running. A plugin asks core for it on each call and gets either the service or nothing, so a plugin that can work without chat is never held up by it.

It offers four calls, and every one of them names a node or a document. `open` starts the chat of that item, gives it an agent and sends a first message. `say` speaks into the chat of an item, `here` takes a list of items and answers which of them have a chat, and `engines` says what this machine can start.

`open` also takes `readOnly`, which says this conversation reads and changes nothing. It names the one plugin whose own changing tools the chat keeps: the plugin that opened it, which has something for the chat to do.

Chat writes that beside the tie, as `chat-read-only` on the node or in the document's front matter. It holds after a restart and after a **Fresh start**, and the agent's own write door refuses that key as it refuses the tie.

Three rules follow from it, each kept where it can be kept:

- **Your files.** The session's credential answers `closed` at the write gate, so every call that would write the directory is refused there.
- **Everything else olai can change.** A call to any olai tool that changes something is refused in a sentence the agent can read, unless the tool belongs to the keeping plugin. Reads are untouched.
- **Other programs.** The conversation is handed olai's own tool server and none of the MCP servers this machine is running beside it, so a terminal, a CI runner or a browser is not in the room at all.

`readOnly` may also say `reads: "lists"`. Then the chat keeps the tools that read the directory olai serves, the keeping plugin's own, and the read tools a list on the Now page names right now. Any other tool of another plugin's is refused, even one that changes nothing, and so is a named tool that changes something.

The same rule opens by one turn: the turn a person's own message started. The provider asks its panel who opened the turn in flight on every call, and while that turn runs the directory's write door answers `open` and the tools a list names in `acts` answer beside its `tools`. A turn olai started carries no such answer, so an update changes no note and no mail.

The word is written in the same mark and holds the same way, and a mark that says `reads directory` is read as the same rule. The Now page opens its chat this way.

What is not olai's to take away is the agent program's own built-in tools: its file editing, its shell, its web access are the engine's, and olai does not hand them over or withhold them.

</details>

<details>
<summary>Who offers chat.beside</summary>

Chat's `navigation` component offers `chat.beside`, rather than the plugin itself, because opening a pane is a call on the router that component holds. A serve with no router leaves a plugin waiting for it instead of handing over something that does nothing, and the page draws no button. Its `open` takes the item and the pane the press came from, and chat decides the rest: the pane to the right, or the pane that already holds that chat.

</details>
