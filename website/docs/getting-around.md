# The sidebar, tabs and the palette

The sidebar lists the files olai serves and your pinned pages, tabs keep several pages open, and the palette runs commands.

`Cmd` is the modifier on a Mac; press `Ctrl` elsewhere.

## Read the sidebar

| Section | What it lists |
| --- | --- |
| **Now** | What is waiting on you ([Now](plugins/dashboard.md)) |
| **Agenda**, **Today**, **Inbox** | What is owed, today, captured lines[^inbox] |
| **Chats** | Every chat whose agent is awake, by name, with the rest folded under **Asleep**[^chats] |
| **Pinned** | Pages you pinned |
| **Files** | Every file olai serves, outlines and the rest together, by name[^plus][^files] |
| **olai** | Files olai keeps for itself, in `_olai/`[^olai] |
| **Plugins** | The plugins this directory has |
| **Trash** | Rows you put away |

`Cmd` + `\` shows or hides the column. Clicking an entry opens its page in a new tab, or brings its tab forward.[^places]

## Move between panes

A pane is one page beside another. `Alt` + click a link opens it in the pane to the right.[^panes] A chat is a pane too.[^chatpane]

## Pin a page or a layout

Pinned pages sit between **Chats** and **Files**. You can pin a row's page, a document, a narrowed page ([filtering.md](filtering.md)), or a layout of panes.[^pins][^shelf][^layout]

## Keep several pages open

On a desktop, tabs stand in the header; `Cmd` + `Shift` + `O` opens one.[^tabs] Each tab holds one page or a split of panes, and keeps its filter and scroll position.[^tabstate][^tabsback]

## Use the palette, and capture a line

`Cmd` + `K` opens the palette, a search box with commands under it. It opens pages, searches the directory, runs commands on the row you are zoomed into, and says something to a chat without opening it ([search.md](search.md)).[^palette][^say] Type `+` and a line, press `Enter`, and it goes to the directory's inbox; you stay on the page.[^capture][^inboxfile] `olai surface capture` sends a line from a terminal.[^terminal]

[^chats]: An awake agent holds one of the eight places olai keeps for running agents, and the top of the list is every chat holding one. A press on a chat goes to that chat's own tab. The pane already showing it takes the caret, or the tab holding it comes to the front, or a new tab opens with the row or document on the left and the conversation on the right.

    A phone, which draws no strip of tabs, opens that pair in place. `Cmd` + `J` goes to the next chat that needs you ([node agents](node-agents.md)).

[^plus]: The `+` on the **Files** heading holds **New outline** and **New document** ([editing.md](editing.md)). Every `+` and arrow in the column appears when you point at the column or reach it with `Tab`, and stays drawn on a touch screen.

[^files]: Each row's glyph says what kind of file it is. Folders and files share one order by name, and a folder holding outlines and documents appears once, with both inside. Folders start collapsed and empty ones are left out. Opening a file opens the folders leading to it and marks its row, and the folders you open yourself are remembered in this browser.

[^olai]: The **olai** section is drawn only when the `_olai/` folder has files in it. Those files are part of the directory either way: search finds them, an agent lists them, and git records them. What changes is only whether this list of rows is drawn. An outline olai cannot read shows a ⚠ here, as it does everywhere else.

[^inbox]: The inbox is an ordinary outline that captured lines land in, and you can type into it. The **Inbox** badge counts the rows in it marked **To do** or **Doing**, at any depth. A row marked done or cancelled leaves the count, a row with no mark was never in it, and the badge is hidden when the count is zero.

[^places]: A page already in the tab in front only takes the focus, and a tab that shows it beside other pages comes to the front with that pane focused. Nothing in a tab you leave is replaced. `Alt` + click and `Alt` + `Shift` + click add a pane to the tab in front instead. A phone, or the tabs plugin switched off, opens the page in place. The folded column's icons do the same as its entries.

[^panes]: The pane you are in has an accent line along its top. The layout plugin's page says what else a pane draws ([plugins/layout.md](plugins/layout.md)).

    `Alt` + `←` and `Alt` + `→` move the focus only when you are not typing: while the caret is in a row they stay the text box's own word jump, so press `Escape` first. `Alt` + click on a link to a heading inside a document, or on a line of a document's contents, opens that document at the heading. `Cmd` + click, middle-click and `Shift` + click stay the browser's own, and open a new browser tab or window.

[^chatpane]: A conversation is a page of its own address, so it opens in a pane and comes back with a reload like any other page ([node agents](node-agents.md)). Pressing the chat's name on its own page puts the row or document it is about in the pane next to it.

    A click on a link inside a chat's pane opens in the pane to its left, or in a new one to its right when there is nothing there, so the conversation stays. Below `md` the panes are a strip of tabs that stays under the header while the page scrolls.

[^pins]: In a row's menu, **Pin to sidebar** pins that row's page, and the entry reads **Unpin from sidebar** once it is pinned. In the palette, **Pin this page** pins the focused pane's page in one press, **Pin this page…** asks what to call a narrowed page first, and **Unpin this page** takes the focused page off the list. With nothing pinned, the list is not drawn at all.

[^shelf]: Clicking a pinned narrowed page opens it with that filter in the box, which is how you save a search here; the query is drawn beside the pin's name. A pinned row shows its title as it reads now; no copy of the title is stored with the pin.

    The list of pins is a `Pins.olai` in the directory olai serves. olai creates `_olai/Pins.olai` the first time you pin something, and never moves a `Pins.olai` you already have. You can edit it like any outline ([documents-and-kinds.md](documents-and-kinds.md)). Reordering and renaming a pin are in the closed block below.

[^layout]: A layout pin is offered as **Pin this layout…**, with the names of the panes underneath, and as **Unpin this layout** when those pages are already pinned. It always asks for a name: `Enter` with nothing typed says *A layout needs a name* and keeps the question open, and `Escape` writes nothing.

    A layout pin shows a split mark, and its tooltip lists its pages. Only the pages are saved, so it reopens with the panes equally wide and the first one focused.

[^tabs]: The other ways to open a tab are a click in the sidebar or the palette on a page no tab shows, the `+` at the end of the strip, and **Open in new tab** from a link's menu.

    `Cmd` + `Shift` + `.` and `Cmd` + `Shift` + `,` move to the next and previous tab, and `Cmd` + `Shift` + `X` closes the tab in front, as do its `×` and a middle-click. Right-click a tab for **Duplicate tab** and **Close other tabs**, and drag a tab along the strip to reorder it.

[^tabstate]: The tab in front is the one the address bar, Back and every pane gesture act on, while the sidebar and the palette are shared by every tab. A tab opened from a link opens behind the one in front, and closing the last tab leaves one tab on the front page. Back and Forward move within the tab in front, and closing a tab takes its pages out of them.

[^tabsback]: The open tabs are remembered in this browser, so a reload brings them back, though each tab's Back history starts fresh. A phone has no strip of tabs: **Open in new tab** shows the page straight away, and the tabs from your desk are kept for when you come back to it ([plugins/tabs.md](plugins/tabs.md)).

[^palette]: A page you choose in the palette opens as a click in the sidebar does. A palette you have just opened has nothing chosen, so `Cmd` + `K` and then `Enter` does nothing: the first character you type is what chooses, and `↓` is the other way in.

    The palette's **Keyboard shortcuts** row lists every key the app answers. What the palette offers on a zoomed row, and how its levels and refusals work, are in the closed block at the foot of this page.

[^capture]: A capture moves you nowhere: the page you were reading, your scroll position and the address stay as they were, the line becomes a row, and the box empties for the next line. The palette says afterwards which line landed, and `Cmd` + `Z` takes a capture back. The **Capture to the Inbox** row in the palette does the same thing: it types the `+` and leaves the caret after it.

[^inboxfile]: The line lands at the top level of the `Inbox.olai` the directory already has, wherever that file sits, or in a new `_olai/Inbox.olai` if there is none. Creating that file is part of the same operation as writing the line, so a capture that is refused leaves no file behind. The **Inbox** entry in the sidebar opens whichever file that is.

[^terminal]: `olai surface capture` sends a line from outside the browser: from a shell, from a Raycast script pointed at Mail.app, or from a cron job that noticed something ([connecting-agents.md](connecting-agents.md)). It writes to the same inbox, and the **Inbox** entry in the sidebar lights up for it. What it can carry that a palette capture cannot is in the closed block at the foot of this page.

[^say]: The palette's **Say to a chat** row opens a box aimed at one awake chat: `Enter` sends and leaves you where you are, and `Cmd` + `Enter` sends and opens that chat. `Cmd` + `U` opens the same step while you are typing, as **Say** on a chat's row in **Chats** does aimed at that chat ([giving an agent work](giving-an-agent-work.md)).

<details>
<summary>Keep the list of pins in order, and what the naming question takes</summary>

## Keep the list of pins in order

The naming question is asked in the palette's own box, with the name the page would take otherwise shown as a placeholder:

| Key | What it writes |
| --- | --- |
| `Enter` with nothing typed | Pins the bare address, whose name is read live from the page |
| `Enter` with words | Pins it under that name, as one row whose title is a Markdown link |
| `Escape` | Nothing at all, since the question comes before the pin |

A name the link cannot hold, such as one containing `]`, is refused in the palette's own line rather than mangled. While the question is up it replaces the list of commands.

Hovering a pin shows a `✎` beside its `×`. The `✎` asks the same naming question, holding the name the pin has now, and `Enter` with nothing typed takes the name off, leaving a bare address drawn by whatever it points at. A rename is an ordinary title edit, so `Cmd` + `Z` takes it back; it is refused if another writer has changed that pin's name or destination in the meantime.

Drag a pin to reorder the list: press, move, and a line shows where it will land. A press that does not move is the click it always was, and `Escape` cancels a drag you are holding. The `×` takes a pin off, which puts its row in the Trash keeping its id, so `Cmd` + `Z` and **Put back** both reach it ([organising.md](organising.md)).

## Pin a layout

| Click on a layout pin | What opens |
| --- | --- |
| A plain click | The tab already showing the layout, or the layout in a new tab in front |
| `Alt` + click | Its pages to the right of the pane you are in |
| `Alt` + `Shift` + click | Its pages as new panes |
| `Cmd` + click or middle-click | Its address in a new browser tab |

</details>

<details>
<summary>Every key for panes and tabs</summary>

| Key or click | What it does |
| --- | --- |
| `Alt` + click a link | Opens it in the pane to the right |
| `Alt` + `Shift` + click | Opens it in a new pane to the right |
| `Alt` + `←` / `Alt` + `→` | Moves focus to the neighbouring pane, when you are not typing |
| `Cmd` + `Shift` + `W` | Closes the focused pane |
| `Cmd` + click, middle-click, `Shift` + click | The browser's own: a new browser tab or window |
| A plain click inside a chat's pane | Opens it in the pane to the left, or in one opened to the right |

| What you want | How |
| --- | --- |
| A new tab | A click in the sidebar on a page no tab shows, `Cmd` + `Shift` + `O`, the `+` at the end of the strip, or **Open in new tab** from a link's menu |
| The next or previous tab | `Cmd` + `Shift` + `.` and `Cmd` + `Shift` + `,`, or click one |
| Close the tab in front | `Cmd` + `Shift` + `X`, the `×` on it, or a middle-click |
| A copy of a tab, or only this one | Right-click a tab for **Duplicate tab** and **Close other tabs** |
| Reorder them | Drag a tab along the strip |

</details>

<details>
<summary>What the palette offers on a row, and how its levels work</summary>

## Use the palette

On a zoomed row's page, the palette lists what that row can take: `Mark: To do`, `Mark: Doing`, `Mark: Done`, `Mark: Cancelled`, `Mark: Clear`, `Clear date`, `Duplicate` and `Move to Trash`. Each one names the row it is about on its second line, and on any other page none of them are listed. The four commands that ask you something first stay where the asking happens: **Set date…**, **Set repeat…**, **Link to…** and **Wait for…** all open a panel under a row ([editing.md](editing.md), [organising.md](organising.md)).

The palette asks **Move to Trash**'s question in its own box, with the same sentence and count the row's menu uses. The question takes the caret while it is up, so `Enter` answers it, `Tab` moves between its two ways out, and `Escape` or **Cancel** backs out.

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
