# Talking to an agent from a row or a page

This plugin lets you talk to an agent about one row of an outline or one `.md` file. An agent is a coding assistant such as Claude Code or Codex.

Chat is on by default.[^workflow]

## What chat needs to work

One engine plugin, the plugin that runs one agent program: [claude](claude.md), [codex](codex.md), [opencode](opencode.md), [pi](pi.md), [omp](omp.md) or [antigravity](antigravity.md).[^none][^engine] An agent not downloaded yet still appears, reading `downloads on first use`.[^fetch]

## Where a conversation is drawn

Every chat has a page of its own, at `/chat/<the row's id>` or `/chat/<the document's path>`, which a pane shows.[^page][^drawnonce][^margin][^faces][^noteline][^links] The **Chats** list holds every chat with a seat.[^list][^loaded] Chat adds no tools, only instructions.[^charter] A read-only chat says so.[^readonly][^nowreadonly]

## Give a row or a document a chat

A row with its own agent is called a node agent: a property whose kind is `chat-agent-session`, with the rows under it as its memory.[^declare] A document keeps that key in its frontmatter and is its own memory.[^notekeys][^outside]

| Kind | What a value means |
| --- | --- |
| `chat-agent-session` | The engine, and after a colon the conversation: `claude`, or `claude:0f3c8d21-…`. |
| `chat-agent-slept` | When olai last shortened that memory. Only olai's own pass writes it. |
| `chat-agent-sleep` | `on` lets olai shorten that memory on a schedule; absent or `off` does not. |

The `+` on the **Chats** page and the palette's **New chat** ask what the chat is for.[^newchat][^named][^listed]

## Let olai shorten a node agent's memory

olai can shorten a node agent's memory, and does nothing until you ask. The line under the conversation carries **Sleep**, with a switch, and **Tidy memory**, which runs a pass now.[^sleepline] A chat about a document has neither.[^notesleep]

## Switching chat off

Set `on: no` on the `chat` node in `_olai/Settings.olai`, or use its switch in the plugins panel ([settings](../settings.md)).[^off]

[^workflow]: [Talking to an agent](../chat.md) explains how to work with an agent. This page describes the plugin itself: what it needs, what it draws, and what it stores. The seven services it offers other plugins have [a page of their own](../architecture/chat-services.md).

[^readonly]: A plain one reads **This chat can read your notes and change nothing.** Only that plugin's own tools change anything, with no terminal, CI or browser handed over. A plugin opens one to report, not change. The engine's own tools still work; no agent removes the mark, and `chat-read-only` is on the item: it survives a restart.

[^nowreadonly]: The Now page's chat reads **This chat changes your notes and mail only in a turn you start. An update changes neither.** [The Now page](now.md) says what that turn may change.

[^none]: With no engine available the agent menu says `No agent is set up` and offers **Open plugins**. The palette offers no **New chat** row while nothing can start.

[^engine]: Each engine plugin names the program it runs in a variable of its own, such as `OLAI_OPENCODE`. Set it to a path to run that copy, or to the empty string to switch that engine off; unset, olai downloads the agent itself ([agent downloads](agent-distro.md)). Switching one engine plugin off makes only that engine unavailable, and conversations with the others carry on.

[^fetch]: The first conversation with such an agent waits while olai downloads it and then checks it, and your message is sent then. A download that fails says why, and the conversation does not open. [Agent downloads](agent-distro.md) says how the wait reads and how a downloaded agent is named.

    Nothing else in the chat waits with it: another agent picked while it downloads starts at once.

[^page]: A chat's page is headed by one line that stays in view: the name of its row or document, how the chat stands, and the path. A short window moves the path to a line of its own. With no chat yet, a box reading **Ask about <name>…** stands in the conversation's place.

    The box you type in is pinned at the foot. On a desktop the agent line is pinned on it, folded to the agent's mark and name, the turn words, the context usage and **Model & controls**. It opens the rest in a panel above the box; `Escape` closes it.

[^drawnonce]: A plain press on a chat opens its own page alone, in the pane with the caret. **Alt** + click and **Open beside ›** put the conversation to its right. On a chat page, pressing its name opens the row or document here; **Alt** + click opens it beside, and Back returns to the chat. Where a pane holds one, every other place reads **Shown beside** and takes you there.

[^margin]: On a wide page a right margin holds the conversation for the row in front, and on a row's own page what links to it; a document's page keeps chat there. Moving the caret changes the row; a row with no chat leaves only **Linked from**. A narrow pane or phone draws no margin: the conversation stays under its row and links at the foot.

[^faces]: Chat draws in twelve places. The closed block below says what it draws in each.

[^noteline]: A document's line sits under its path: the agent's mark, how its chat stands, the words **Chat about this page**, and **Open beside ›**, which opens the conversation in the pane to the right. No other page has one, not an outline, a day, the Agenda or the Trash. It reads only the roster, so on a page with no margin opening the document wakes no agent.

    Without a chat about that document, the line holds a box reading **Ask about plan…** where `Enter` sends, and an agent picker where more than one agent can start.

[^links]: Every row a conversation names is a link you can click. A reference an author wrote, the result of a write, and an id in backticks all select that row in whichever outline is showing it. A **Chats** row and an agent in the palette open the chat's own page alone; **Alt** + click or **Open beside** puts it beside another page.

[^list]: The **Chats** list is the page at `/chats` and the column beside a chat's page. Its seated rows come in **Needs you**, **Working** and **Idle** groups, in that order, by name inside each. Each group has a heading and count; an empty group has none.

    A row shows its agent's last words under its name; an outline chat names its file beside it. The rest sit under **Asleep**. A press opens the chat's own page alone in the pane with the caret; `Alt` + click and **Open beside** put it in the pane to the right ([node agents](../node-agents.md)).

[^loaded]: A chat whose agent is awake keeps its conversation loaded for as long as this plugin is on, drawn or not, so going to it draws the messages it already had. A chat that sleeps or is closed lets its conversation go. What keeps an agent awake, and what wakes a sleeping one, is on [node agents](../node-agents.md).

[^charter]: The paragraph chat adds to every conversation tells the agent three things. A person reads the answer in the pane beside the outline. An id in backticks is clickable, while one in a code fence is a quotation. A link to an address inside olai is opened in place. The [mcp](mcp.md) plugin puts this paragraph into the instructions an agent receives when it starts.

[^declare]: What a node agent writes under its row goes into your files. Each kind claims the property key spelled the same way as itself, so you need not declare any of them. olai never adds the property for you, and it never treats an undeclared column as one of these kinds. An agent may write none of them: an agent that gave itself the property would be deciding on its own that olai may wake it.

    The closed block below shows how to use column names of your own.

[^notekeys]: A document's chat lives in the `---` block at the top of the file. `chat-agent-session` says which conversation the document is having. olai refuses a write by an agent that changes or drops it, so an agent rewriting the file through olai keeps that block as it is. A `chat-opens` key is yours: olai neither reads nor writes it, and an agent may change or remove it.

[^outside]: A program editing the file outside olai is outside that fence. A `git pull` can restore the `---` block without the key. The chat page then says `plan no longer names this conversation`, that the conversation is untouched, and offers **Tie it to plan again**, which writes the key back. That offer stands while the pane stays open: a reload takes it away, and so does **Close the chat** there. A second page holding that conversation keeps it.

[^newchat]: The first step lists **Here**, the chats you were last in under **Recent**, and every matching node and document under **Nodes** and **Notes** once you type. Nothing is created but the chat itself: it belongs to the node or the document you choose. An item that already has a chat reads `has a chat`, and choosing it opens that conversation. The second step takes your first message, and the agent to start where more than one can.

[^named]: A chat is named after what it is about: a row's own title, or a file's name without its suffix, `plan` for `notes/plan.md`. A `README.md` takes the name of its folder, so `plugins/swatch/README.md` reads `swatch`. Rename the file or retitle the row and every place that names the chat says the new name.

[^listed]: A conversation is listed only where a row or a document names it. **Close the chat** takes that key off and leaves the conversation listed nowhere, as is one you started outside olai ([node agents](../node-agents.md)).

[^sleepline]: The agent line carries **Sleep**, with a switch, and **Tidy memory**, which tidies now. The switch reads **On** or **Off**. The row menu's **Sleep when idle** and **Stop sleeping when idle** write the same property, and the palette offers the same choice for the conversation on screen. Asking for a pass while `sleep` is off is refused with `sleep is off in this directory's settings`. The closed blocks below list what it can say.

[^notesleep]: Asking olai to tidy a document's chat, or to put that chat to sleep, is refused with `a note's chat keeps its memory in the note itself, so olai never tidies it or puts it to sleep`.

[^off]: To stop using one agent, switch that engine's own plugin off instead. Turn chat off when a deployment asks for it, or when this serve should not be a chat for a while.

    Switching it off removes the conversations, the chat pages, the **Chats** list, the palette rows, the line at the top of a document and everything in the closed block below, including any **New chat** step you had open. Every page is then whole, outline and document editors already on screen keep working, and switching chat back on restores what it draws.

<details>
<summary>What chat draws, place by place</summary>

| Place | What chat draws there |
| --- | --- |
| inside a row | The conversation, agent line and box, or one **Shown in the margin** line while the margin holds it. |
| a node's page | The agent line under the title, and the conversation and box after the rows, or in the right margin when wide. |
| a page's right margin | On a wide page, the conversation for the row in front, or one **Shown beside** line while a pane holds it. |
| the chat's own page | The whole conversation, headed by the name of its row or document; on a desktop the folded agent line sits on the box. |
| the line at the top of a document | How that document's chat stands, **Chat about this page** and **Open beside ›**, or the box that starts a chat. |
| the Now page | The conversation of `_olai/Now.md` in a card under the board, or one **Shown beside** line while a pane holds it. |
| beside a row | What the row's agent is doing, or a button to start one. |
| a row's menu | **Start an agent** on a plain row; **Fresh start**, **Close the chat** and the sleep entries on a bound row. |
| the breadcrumbs | A mark on an ancestor with an agent, on a trail, day or search result. |
| the **Chats** list | Every seated chat in groups with counts, its agent's last words, a `+` on the page, and **Say** on each awake row. |
| the palette | Every agent, **New chat**, **Chat about this page** and **Say to a chat**, while an engine can start. |
| a phone's bottom bar | The **Chats** button, with its need-you count. It opens `/chats`. |

Where a pane holds it, the fold, the row's page and the Now card take you there. On a wide page the margin holds it; the fold says **Shown in the margin**.

On a phone the chat page fills the screen ([the chat on a phone](../chat-on-a-phone.md)).

A working or starting agent shows a pulsing dot with a ring, so reduced motion keeps the signal; forced colours use your colours ([theme](theme.md)). The words say the same either way.

</details>

<details>
<summary>A chat about the document in front of you</summary>

Two doors start a chat about a document with no chat: the box in its line, and **Chat about this page** in the palette under **New chat**.

Sending writes `chat-agent-session` into the document's own frontmatter, starts the agent and delivers your message once. The line's box sends on `Enter`; the conversation then opens in the pane to the right of the document, once, on that press. A second chat for one document is refused with `“plan” already has a chat; no conversation was created`, and a path the directory serves nothing at with `olai holds nothing at /notes/plan.md to talk about; no conversation was created`.

A start the agent refuses keeps your words in the box you typed them in, with the reason beside them, and writes no session into the document. Sending again starts on the same document. A start that stops at sign-in leaves your words waiting for the conversation the sign-in opens.

With a chat, the line shows the agent's mark and standing.

| Where a document's chat is named | What you read |
| --- | --- |
| the **Chats** list | the document's name, with its file's own kind mark |
| the palette | that name, with the document's path on the second line, `Agents · notes/plan.md` |
| a pane's header and the phone's strip of pane tabs | that name and the word chat, `plan · chat`, so the chat's column is not the document's column |

What the agent is told about the document it belongs to, and what a chat on a row is told about the rows under it, are on [node agents](../node-agents.md).

> A file's address is its path. Rename the document outside olai and its chat moves with the file, because the tie is written inside the file rather than anywhere else.

</details>

<details>
<summary>Keep the properties under column names of your own</summary>

Say which column holds which kind with one row in `_olai/Properties.olai`:

```json
{"title":"agent-session","custom":{"type":"chat-agent-session"}}
```

A plugin may only declare a key carrying its own name, so switching a plugin on cannot take over a column you have been using for something else. You can name a column `last-consolidated` for `chat-agent-slept` and `agent-sleep` for `chat-agent-sleep` the same way.

</details>

<details>
<summary>What a tidying pass does, and what the Sleep line says</summary>

A pass is one turn you can read: one message olai sent, and the agent's edits under it as ordinary outline changes. Rows are moved under an `Archive` child, grouped by month, and nothing is deleted. Numbers, dates and names are copied exactly, and a fact that changed keeps its earlier wording in the note.

One pass touches at most about a fifth of the rows and writes only under that row. It commits its own writes as `olai: sleep: <title>`, so `git revert` puts the rows back ([git](git.md)). A question asked inside a pass is cancelled after `sleep-question` rather than shown to you, and one pass runs at a time per directory, so asking for a second is refused in words.

| What it says | What is true |
| --- | --- |
| `off in Settings` | `sleep` is off for this directory, so there is no switch to offer. |
| `last 3h ago` alone | Nobody has asked for this one. |
| `no conversation yet` | The node has no conversation to hand a turn to. |
| `nothing new to tidy` | Nothing has changed since the last pass. |
| `too little to tidy · 2 of 5 rows` | Some rows changed, fewer than `sleep-floor`. |
| `when this chat is quiet` | A turn, a question or an unanswered form is in the way. |
| `next in 4h if left alone`, or `due now` | The quiet window is running, or has closed. |
| `tidying now` | This node's pass is running. |
| `last pass failed · not before 14:05` | A pass failed, and olai waits until then to try again. |

</details>

<details>
<summary>Settings</summary>

All of these go on the `chat` node in `_olai/Settings.olai`, and each has a field in the plugins panel ([settings](../settings.md)). A duration is a whole number and a unit out of `ms`, `s`, `m`, `h` and `d`, at most `2147483647ms`. A value olai cannot read warns and falls back to the default.

Changing a setting other than `on` restarts chat. A chat open under a row closes, an answer in progress stops, and words typed in a chat and not yet sent are lost. Opening the chat again shows the same conversation.

| Setting | Default | What it does |
| --- | --- | --- |
| `on` | `yes` | Whether this plugin runs at all. |
| `idle-ms` | `172800000` | How long an idle chat keeps its agent running, in milliseconds. |
| `sleep` | `off` | Whether olai may shorten a chat's memory on a schedule. Each chat still has to ask. |
| `sleep-after` | `6h` | How long a node agent is left alone before olai shortens its memory. |
| `sleep-floor` | `5` | How many rows must have changed since the last pass before olai shortens. |
| `sleep-latest` | `7d` | How long a changed row may wait before olai shortens anyway. |
| `sleep-tick` | `15m` | How often olai looks for a node agent whose memory it could shorten. |
| `sleep-question` | `20m` | How long a tidying turn may sit on a question before olai stops it. |
| `sleep-limit` | `1h` | How long one tidying turn may run before olai stops it. |
| `remind-every` | `20` | Every how many messages a node agent is reminded where to write. Zero never reminds. |
| `auto-compact` | `yes` | Whether olai acts on `compact-at` for Claude Code. At `no`, olai sends nothing and leaves the host's compaction variables alone, where `model-limit` removes them. |
| `compact-at` | `model-limit` | Where a conversation compacts. `model-limit` sends no size, so Claude Code's own settings decide. `200k`, or a size you type under **custom** from `100k` to `1000k`, sets one. |

</details>

<details>
<summary>What chat refuses to do</summary>

Eight node agents are awake at once. Opening a ninth is refused in its own conversation with `All 8 agents are awake — put one to sleep in Chats.`, and that refusal offers no retry button, because the thing to press is **Put to sleep** on another chat. The attempt waits and is retried the moment a place frees up; closing the pane drops it. Sending to a chat put to sleep wakes it.

A conversation the engine cannot load is a different refusal. It names the machine, shows the engine's own sentence in a muted line, and offers one button to start a session. It does not heal on its own, and it never waits for a place.

Chat keeps at most 32 choices an agent is waiting on, rejects any an agent tries to write itself, and cancels queued messages when a choice is cleared or replaced. It stores the choice you made and draws how many are waiting, without reading what they mean: [kolu](kolu.md) and [odu](odu.md) draw their file pickers there, and [Google](google.md) draws its **Alert on new mail** switch there.

An action naming a conversation you are not looking at is refused rather than applied to another one, so a read, a send or a retry cannot land on the wrong chat.

</details>
