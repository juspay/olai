# Now, Files, Chats and the palette

The header names **Now**, **Files** and **Chats**; a list sits beside a page, the palette runs commands.

`Cmd` on a Mac; `Ctrl` elsewhere.

## The three words

| Word | Home | What it holds |
| --- | --- | --- |
| **Now** | `/` | What waits on you, and what is owed ([Now](plugins/now.md)) |
| **Files** | `/files` | Every file olai serves |
| **Chats** | `/chats` | Every conversation |

A word replaces the whole window with that place, even from a split. The word in front goes to its home; any other goes to the page it last showed, and its home the first time.[^rooms]

`Cmd` + `Shift` + `.` and `,` step through the three at each place's remembered page.

## The list beside a page

On a desktop a column sits beside a list's place: the **Files** list beside a file, the **Chats** list beside a conversation.[^list]

On `/files` and `/chats` the list is the page; **Now** has none. On a phone the list is its own page; the foot bar opens **Now**, **Files**, **Chats** and capture's `+`.[^bar]

The **Files** list carries Today, the inbox, the files and **Plugins**, with **Trash** at its foot.[^files] The **Chats** list holds every chat with a seat; the rest fold under **Asleep**.[^chats]

## Panes

A second pane opens only with `Alt` + click or `Alt` + `Shift` + click; a plain press on a chat opens its own page.[^panes][^chatpane][^chatlink][^margin]

## The palette and capture

`Cmd` + `K` opens the palette, and `/` opens it when the caret is in no field: search, commands, pages and saying something to a chat without opening it.[^palette][^say]

Type a line[^capturerow], or `+` and a line, press `Enter`: it goes to the inbox without leaving the page.[^capture][^inboxfile] `olai surface capture` sends a line from a terminal.[^terminal]

[^rooms]: The directory is **Files**, the conversations are **Chats**, and **Now** is the front page a plugin draws at `/`. The place in front is read from the address: `/` and `/now/…` are **Now**, `/chat/…` and `/chats` are **Chats**, and every file, day, Trash and plugin page is **Files**. The list column never sits beside a place's own list.

[^list]: The list column is drawn on a desktop only, beside a page of a place that has a list. On `/files` and `/chats` the list itself is the page. Back and Forward walk the window's history, and what you pressed is what Back returns from.

[^bar]: A phone's bar is named **Main**. It holds **Now**, **Files**, **Chats**, capture's `+` and anything another plugin adds. It stands aside while a finger types, and on a conversation's own page.

[^files]: A row's glyph says its kind. Top-level rows sit under **Outlines**, **Documents**, **Folders** and **Other files**, each by name; a folder holds every kind together. Folders start collapsed and empty ones are left out. The **Inbox** entry counts rows marked **To do** or **Doing**, and opens whichever inbox file the directory has. The `_olai/` files sit under **olai**, drawn when that folder has files in it. The **Files** `+` holds **New outline** and **New document**.

[^chats]: A chat holding a seat stands under **Needs you**, **Working** or **Idle**, by name; the heading carries how many chats wait on an answer. Everything else is folded under **Asleep**, newest speech first. Pressing that count, or `Cmd` + `J`, goes to the next chat that needs you after the one in front ([node agents](node-agents.md)). A press opens that chat's own page alone in the pane with the caret; **Alt** + click or **Open beside** puts it to the right.

[^panes]: The pane you are in has an accent line along its top. The layout plugin's page says what else a pane draws ([plugins/layout.md](plugins/layout.md)).

    `Alt` + `←` and `Alt` + `→` move the focus only when you are not typing: while the caret is in a row they stay the text box's own word jump, so press `Escape` first. `Alt` + click on a link to a heading inside a document, or on a line of a document's contents, opens that document at the heading. `Cmd` + click, middle-click and `Shift` + click stay the browser's own, and open a new browser tab or window.

[^chatpane]: A conversation is a page of its own address, so a press opens it in the pane with the caret and a reload restores it ([node agents](node-agents.md)). A chat's page opens alone; **Alt** + click on its row or **Open beside** puts it in the pane to the right. On the chat page, pressing the chat's name opens the row or document in this pane, Back returns to the chat, and **Alt** + click opens it beside.

[^chatlink]: A plain click on a link inside a chat's page opens it in that pane. `Alt` + click opens it in the pane to its right. Below `md` the panes are a strip of tabs that stays under the header while the page scrolls.

[^margin]: On a wide page, a right margin follows the row in front: it holds chat's conversation and, on a zoomed row's page or a document's page, what links there under **Linked from**, when at least one thing links there. An outline's own page has no **Linked from**. A narrow pane or a phone draws no margin: the conversation stays under its row or on its page, and the referrers stay at the foot.

[^palette]: A page you choose in the palette opens as a press in a list does. An untouched palette has nothing chosen, so `Cmd` + `K` and then `Enter` does nothing: the first character you type chooses, and `↓` is the other way in. At the root rows stand under **Commands**, **Chats**, **Rows** and **Files**, with a typed line's **Capture** row last.

    The palette's **Keyboard shortcuts** row lists every key the app answers. What the palette offers on a zoomed row, and how its levels and refusals work, are in the closed block at the foot of this page.

[^capturerow]: A typed line with no `+` offers **Capture to the Inbox: <the line>** last under **Capture**, when the search has answered and nothing else is coming. Choosing it captures, and pressing `Enter` captures only when that row is lit. Inside a step, a question or a prefixed line it is not offered, and `Enter` before the search answers captures nothing.

[^capture]: A capture moves you nowhere: the page, scroll position and address stay as they were, the line becomes a row, and the box empties for the next line. The palette says which line landed, and `Cmd` + `Z` takes a capture back. The **Capture to the Inbox** row types the `+` and leaves the caret after it.

[^inboxfile]: The line lands at the top level of the `Inbox.olai` the directory already has, wherever that file sits, or in a new `_olai/Inbox.olai` if there is none. Creating that file is part of the same operation as writing the line, so a capture that is refused leaves no file behind. The **Inbox** entry in the **Files** list opens whichever file that is.

[^terminal]: `olai surface capture` sends a line from outside the browser: from a shell, from a Raycast script pointed at Mail.app, or from a cron job that noticed something ([connecting-agents.md](connecting-agents.md)). It writes to the same inbox, and the **Inbox** entry in the **Files** list lights up for it. What it can carry that a palette capture cannot is in the closed block at the foot of this page.

[^say]: The palette's **Say to a chat** row opens a box aimed at one awake chat: `Enter` sends and leaves you where you are, and `Cmd` + `Enter` sends and opens that chat. `Cmd` + `U` opens the same step while you are typing, as **Say** on a chat's row in **Chats** does aimed at that chat ([giving an agent work](giving-an-agent-work.md)).

<details>
<summary>Every key for panes and navigation</summary>

| Key or click | What it does |
| --- | --- |
| `Alt` + click a link | Opens it in the pane to the right |
| `Alt` + `Shift` + click | Opens it in a new pane to the right |
| `Alt` + `←` / `Alt` + `→` | Moves focus to the neighbouring pane, when you are not typing |
| `Cmd` + `Shift` + `W` | Closes the focused pane |
| `Cmd` + `Shift` + `.` / `Cmd` + `Shift` + `,` | Goes to the next / previous of **Now**, **Files** and **Chats**, at its remembered page |
| `Cmd` + click, middle-click, `Shift` + click | The browser's own: a new browser tab or window |
| `Alt` + click a link inside a chat's page | Opens it in the pane to the right, keeping the conversation |

</details>

<details>
<summary>What the palette offers on a row, and how its levels work</summary>

## Use the palette

On a zoomed row's page, the palette lists what that row can take: `Mark: To do`, `Mark: Doing`, `Mark: Done`, `Mark: Cancelled`, `Mark: Clear`, `Clear date`, `Duplicate` and `Move to Trash`. Each one names the row it is about on its second line, and on any other page none of them are listed. The four commands that ask you something first stay where the asking happens: **Set date…**, **Set repeat…**, **Link to…** and **Wait for…** all open a panel under a row ([editing.md](editing.md), [organising.md](organising.md)).

The palette asks **Move to Trash**'s question in its own box, with the same sentence and count the row's menu uses. The question takes the caret while it is up, so `Enter` answers it, `Tab` moves between its two ways out, and `Escape` or **Cancel** backs out.

The palette also holds **New outline** and **New document**: choosing one asks for a path in its own box, under the same rules as the list's `+`, and opens the file it makes ([files](plugins/files.md)).

Some rows open a level of their own, marked `›`: choosing one replaces the list with that row's choices and puts its name in front of the box as a crumb. `Backspace` in an empty box goes back a level, clicking the crumb goes back to the list before it, and `Escape` closes the palette, which opens at the top level next time.

A second `Enter` while a write is still in flight is ignored rather than sent. A refusal, or a note from a write that landed, is drawn in the palette and the palette stays open; a write with nothing to add closes it. Either way `Cmd` + `Z` takes the edit back.

A step that offers a second way to submit draws a second button for it, and `Cmd` + `Enter` in the box takes that way: in **Say to a chat** it sends and opens the chat. A step with one button ignores the key, and the shortcuts sheet lists it under **In the palette**.

</details>

<details>
<summary>Capture from a terminal</summary>

## Capture from a terminal

| What differs from a palette capture | Why it matters |
| --- | --- |
| It can carry a `date` | The row is on that day's page, and counts as work owed from the next morning |
| It can carry a note under the line | The palette's single field has nowhere to put one |
| It records `captured-by` | The login a reverse proxy supplied, and nothing at all on a direct loopback call |

Either way the new row is marked **To do**. `Cmd` + `Z` does not reach a capture sent from somewhere else: an undo history is this tab's account of what it did, and nothing was pressed here.

</details>
