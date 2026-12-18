# Node agents: giving a row or a document its own agent

A chat belongs to one row of an outline, or to one Markdown document. The conversation is a page of its own, drawn in a pane.

## Start a chat

Hover or focus a row with no agent and **Start an agent** appears beside it.[^start] A document's page has one line at the top, **Chat about this page**.[^line] The palette (`Cmd` + `K`) has **New chat**, which asks which row or document it is for.[^palette] Zooming into a row gives you an **Ask about** box below it.[^zoom]

## Read a chat's own page

The page is headed by the row or document the chat belongs to, with its path.[^page][^desktopbar] Pressing that name takes you to the row or document, beside the conversation.[^beside][^doorsays]

## Find a chat again

Each row says how its agent is doing.[^standings][^above] The **Chats** list groups every chat holding a seat by state, with a folded **Asleep** line under it,[^chats][^rowlines][^asleep][^beyond] and a count beside the heading goes to the next chat waiting on you.[^count] A press goes to that chat.[^opening][^menu]

## Keep, close or replace a conversation

A conversation's buttons are **Fresh start**, **Close**, **Put to sleep**, **Sleep when idle**, **Tidy memory** and **Open the agent above**.[^verbs][^meanwhile][^earlier] Eight agents can be awake at once; a ninth is refused until one sleeps.[^seats][^waiting]

## What the agent is told

The first message carries an instruction from olai.[^preamble] On a row, the note under it says what to do and the rows under it are its only memory.[^memory] A document is the whole memory of its own chat.[^about] Every twentieth message repeats the rule.[^remind] A row's chat you have marked tidies its own rows when left alone.[^tidy]

[^start]: Where only one agent is available it starts at once; where several are, they offer their names in a small menu. The row's menu carries the same entry, for the keyboard and for a long press on a phone. A successful start opens the conversation, records on the row which chat it has, and unfolds it. If the start fails, the reason stays on the row and no chat is recorded on it.

[^line]: The line sits under a document's path. No other page has one, not an outline, a day, the Agenda, the Trash or a file olai only shows. With a chat there it carries the agent's mark, how the chat stands, **Chat about this page** and **Open beside ›**. On a narrow page it reads only the roster, so opening a document wakes no agent; a wide page draws its chat in the right margin.

    Without a chat, the line holds a box reading **Ask about plan…** where `Enter` sends. The closed block below says what sending does.

[^palette]: `Cmd` + `K` opens the palette on a Mac, and `Ctrl` + `K` everywhere else. The palette's **Chat about this page** asks one thing, in a box reading **Ask about plan…**, and is offered only while the page in front is a document with no chat. What the two questions offer is in the closed block at the foot of this page.

[^zoom]: Zooming into a row means opening it so that it is the top of what you see. Sending from the box below it starts that row's agent and delivers what you typed to the new conversation, with the rows under it still in front of you. A row that already has a chat shows the conversation on the page or, on a wide page, in the right margin instead.

[^page]: The top line carries the row's title, or the document's name with its file mark, and how the chat stands. It stays in view as you scroll. The path sits beside the name on a desktop window taller than 540 pixels, and under the name on any smaller screen.

    The box you type in stays at the foot. On a phone the agent line scrolls away under the top line. The page draws no trail of the pages above it. With no chat yet, an **Ask about plan…** box stands in the conversation's place.

[^desktopbar]: On a desktop chat page the agent line is folded on the box you type in: the agent, what it is doing, the context usage and **Model & controls**, which opens the rest in a panel above the box.

[^beside]: Pressing **Open beside ›** opens the conversation in a pane to the right. On a chat's own page, a plain press on its name opens the row or document in this pane, and Back returns to the chat; **Alt** + click opens it beside.

    A conversation is drawn once. A row's fold, the row's page, a document's line and the right margin each read **Shown beside** while a pane holds it, and take you there. While the margin holds it, the fold says **Shown in the margin**.

[^doorsays]: The name at the top of a chat's page is a link to that row or document. A screen reader reads the chat's name, then `Open plan`, and pressing it opens the row or document in this pane. On a phone too. `Cmd` + click opens it in a browser tab. A deleted document leaves the name as plain text.

[^standings]: What a row can say about its agent. **Needs you**: it asked you something and is waiting for the answer. **Working…**: it is working on a reply, with the time it has been at it. **Starting…**: it is starting. **Idle**: it is ready for your next message.

    The rest: **Not running**, the agent stopped. **Asleep**: it is saved, and opening it carries the conversation on, with the age of the last line heard. **No agent**: there is no chat on this row yet.

[^chats]: The **Chats** list holds every chat whose agent holds a seat, awake or not running, each named by the thing it belongs to: a row's title, or a document's name with its file mark. A `README` is named after its folder, so the chat of `plugins/swatch/README.md` is `swatch`.

    Seated rows come in three groups: **Needs you**, **Working** and **Idle**, in that order and by the name each shows inside a group. Each group has a heading with its count, and an empty group draws no heading. A starting chat stands under **Working** and reads **Starting…**.

[^rowlines]: A seated row shows the last thing its agent said under its name, and an outline chat names its file beside its name. It wears a dot for its state, and a bold title means it has spoken since you last read it ([attention.md](attention.md)).

[^asleep]: The folded line under the list reads **Asleep**, with the number of chats holding no seat beside it. It counts the unread ones too ([attention.md](attention.md)). Opening it draws the ten of those that spoke most recently, newest first; the palette reaches the rest. Whether the line is open is remembered in this browser.

[^count]: The count beside the **Chats** heading reads **1 needs you**, or **2 need you**, while at least one chat waits on your answer. Pressing it goes to the next waiting chat after the one in front, in the **Needs you** group's order, wrapping round at the end.

    `Cmd` + `J` on a Mac, `Ctrl` + `J` elsewhere, does the same while you are typing, and so does **Go to the next chat that needs you** in the palette. A chat that is not running waits for nothing, so it is not counted.

[^beyond]: Search for **Agents**, or for a title, in the palette to reach every chat. The palette puts the path under a document's chat, `Agents · notes/plan.md`, and the row of the chat you are reading is marked in **Chats**.

[^opening]: A press on a chat, in **Chats** or in the palette, opens that chat's own page alone in the pane with the caret. **Alt** + click on a row or **Open beside** puts it in the pane to the right. On a wide page its conversation also sits in the right margin while it is the row in front.

    A chat's address is `/chat/notes/plan.md` for a document and `/chat/<row id>` for a row.

[^menu]: Each **Chats** row has a **•••** button of its own, revealed when you hover or focus it. Its first entry, **Open beside**, puts that conversation in the pane to the right of the one you are in, and `Alt` + click on the row does the same. Under it are **Put to sleep**, **Tidy memory** and **Close the chat**. A phone draws no **•••**: the row's menu in the outline carries the same entries.

    Right-clicking a row offers the browser's own links; `Cmd` + click and a middle click open the chat's own page in a browser tab.

[^above]: The button on a row that sits under an agent's row reads `↑` with that agent's mark, the row's title and the agent's name. Pressing it opens that chat's own page.

    The trail of parent rows drawn above a row, on a day's row and in the place line of a search result marks every parent that has an agent, and each mark opens that agent's conversation. Where two rows above you have agents, the button names the nearest one and both marks are drawn.

[^verbs]: Replacing a conversation asks you to confirm first; the question says the memory is the rows under this one and the transcript stays in the earlier chats. What each button does, where it is, and which two a document's chat refuses, are in the closed block at this page's foot.

    Where several agents can start, the **Fresh start** menu puts this row's current agent first, and picking another moves the row onto that agent. On a chat that could not be opened there is nothing to replace, so the press goes straight through.

[^meanwhile]: A message sent or words typed after you confirm a fresh start, before the new chat opens, go to the new chat. A refused start leaves them in your box.

[^earlier]: The conversation line's **Earlier chats ↑** lists those chats with the counts and dates its agent supplies. Choosing one opens it in the same fold or page and puts **Back to current chat ↩** on the line. An earlier chat stays writable, and opening it changes neither which chat the item has nor the current conversation. Pi lists at most its newest fifty conversations.

    Whenever a fold or page moves to another conversation, as here or at a fresh start, olai tells the agent to close the one it left. Going back opens that one again from the agent's own record.

[^seats]: Eight is the limit on agents awake at once. An agent left idle is closed after 48 hours, which the chat plugin's `idle-ms` setting shortens.

    A conversation on screen, work that is running and a question you have not answered each keep an agent awake. A chat whose page is not on screen does not, nor does one whose fold is folded shut, nor the palette's **Say to a chat** box aimed at it. Each of those keeps the messages, and going back, opening the fold or sending wakes the chat.

[^waiting]: When no agent can be given up, starting or opening a chat is refused with *All 8 agents are awake — put one to sleep in Chats.* Where the conversation would be drawn, olai says that quietly and offers no retry, because it is holding your request: **This chat opens here as soon as a seat frees.** Putting one agent to sleep is all you have to do.

[^preamble]: The instruction is drawn as a notice under your message. On a row it names the row's title, its id and its file, and says that the row's own note overrides the rest. It then says when to write to the rows below, which is only when a lasting fact has changed, and in what shape, which is one row per fact.

[^memory]: The agent's own memory files are switched off under olai, and the instruction says so, so the agent does not go looking for a second memory.

[^about]: A document's chat is told which document it belongs to, and that the document is its memory. It is told to read it with `markdown_read` before it answers from it or changes it, then to check only its version and read it again when that changed.

    It is told that the file is yours and changes only when you ask, and to leave the `---` block at the top as it is. A document has no rows under it, so no law about writing rows is sent.

[^remind]: The reminder is one line, carried by every twentieth message a person sends. A document's chat is reminded to answer from the document only as it stands now: check its version, and read it again if that changed or the text has dropped out of the conversation. The number is `remind-every` on the chat row in `_olai/Settings.olai`, where `0` never reminds.

[^tidy]: An agent's rows grow and nothing shortens them. Tidying is one turn olai starts: when a chat is quiet and enough rows have moved, the agent shortens its own rows and files them away. The pass is off until you set `sleep` to `on`, and each chat stays unmarked until you switch it on.

    Press **On** on the **Sleep** item in the **Tools** strip above the conversation, which writes `chat-agent-sleep: on` onto the row, or use **Sleep when idle** in the menus. What a pass does, what the item can say and the settings behind it are on [the chat plugin's page](plugins/chat.md).

<details>
<summary>Which row or document a new chat is for, and what starting one does</summary>

| Question | What it offers |
| --- | --- |
| Which row or document? | **Here**, the page or row in front of you, so a plain `Enter` takes it; **Recent**, up to five chats you were last in; **Nodes** and **Notes** once you type, up to twenty of each |
| What to say? | one line, with the agents that can start as its options and the first one chosen |

`Enter` or **Start chat** starts the agent on the thing you chose, delivers your message once, and opens that chat's page. Nothing is created to keep the chat in: it belongs to the row or the document itself. An empty message is refused on the spot. A row or document that already has a chat is listed as *has a chat*, and choosing it opens that conversation instead of starting a second.

The list leaves out what olai keeps for itself in `_olai/`, such as Settings, and anything in the Trash. Typing filters every heading at once.

While one new chat is starting, another is refused with *A new chat is already starting*, and your words stay in the box. Closing the palette does not cancel it: the chat is still started and your message is still delivered.

</details>

<details>
<summary>What a chat about a document is, and what starting one does</summary>

Two doors start a chat about a document: the line at the top of it, and the palette's **Chat about this page**. Sending writes `chat-agent-session` into that document's own front matter, which is what makes it that document's chat ([the outline file format](format.md)). It starts the agent, delivers your message once, and opens the conversation in the pane beside the document.

| What you ask for | What happens |
| --- | --- |
| a chat about a document that has none | the document carries the chat, and it opens in the pane beside the page |
| a second chat about one document | refused: `“plan” already has a chat; no conversation was created` |
| a chat about anything else | there is no door to ask from: only a row and a document can have one |

The words you type stay in the box they were typed in, so a refusal leaves them there with the reason under them, and so does leaving the page and coming back.

</details>

<details>
<summary>The buttons, and where they are</summary>

| Button | Where | What it does |
| --- | --- | --- |
| **Fresh start** | agent line, row menu | replaces the conversation with a new one, keeping the old one in the earlier chats |
| **Close** | agent line (**Close the chat** in the menus) | unties the chat from the row or document |
| **Put to sleep** | row menu, **Chats** **•••**, palette | stops the turn, discards a question it was holding, frees the seat, leaves the chat where it is; sending to it wakes it, from the same page |
| **Sleep when idle** | row menu, palette | marks this chat for tidying; it reads **Stop sleeping when idle** once set |
| **Tidy memory** | row menu, **Chats** **•••**, palette, the sleep item | runs that pass now |
| **Open the agent above** | row menu, palette | opens the conversation of the nearest row above that has one |

The one button with a cost is **Close**. A conversation is this row's or this document's only because the tie names it, so taking the tie off means olai shows that conversation nowhere: not in **Chats**, and not in the palette.

The transcript stays where the agent keeps it on this machine, and typing the same `chat-agent-session` value back onto the row, or into the document's `---` block, brings it back. A conversation you started outside olai is listed nowhere for the same reason: nothing in your files names it.

A document's chat can be put to sleep, which frees its seat. The two tidying buttons are refused on one, with *a note's chat keeps its memory in the note itself, so olai never tidies it or puts it to sleep*. Its conversation has no **Sleep** item and no count of rows.

</details>

<details>
<summary>Which machine holds the conversation</summary>

Which chat a row has is a property on the row, and a document keeps the same fact in the `---` block at the top of it. Either way it travels with your notes, and moving or renaming the row or the file keeps it. The conversation itself belongs to the agent on the machine that ran it.

So another machine draws the row, and its own agent answers that it has no record of that conversation. That has a screen of its own, **This chat isn't on this machine.**, with the agent's words kept as a quiet detail. Beside them are **Start fresh chat**, which asks for no confirmation, and **Try again**, for a store that was simply not mounted.

You meet the same screen for a chat you started and never spoke in, because no agent writes a conversation down until something is said in it.

> Two machines on one directory overwrite each other's records of which chat a row has. A fresh start on either machine repoints the row for both, and the other machine then meets the same screen. It is one press to get out of, and nothing keeps the two in step.

Opening one of that row's earlier chats that has gone the same way says the same thing and offers no fresh start, since a fresh start repoints the row and this is not the chat the row has.

</details>
