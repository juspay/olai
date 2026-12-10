# Now: the page olai opens on

The **Now** page is olai's front page: what is waiting on you, gathered from your plugins, and updated by an agent you pick.[^front]

## What the page shows

Until you pick an agent, the page shows the line asking you to pick one, and the journal's **Agenda**, a line of time you unfold and filter.[^part] It shows no other list.[^noagent]

With an agent picked, the page draws:

| Part | What you see |
| --- | --- |
| a widget | the lines the agent placed, each a mark, its words and quieter words beside them[^marks] |
| **Also waiting** | per list, how many other lines wait and how many are new[^frame] |


## Let an agent update the page

1. Under the heading, pick an agent and press **Update this page**.
2. That is an update: the agent reads what is waiting and your note `_olai/Now.md`, then sends a few widgets: a headline, today as a strip of hours, a line drawn large, boxes of lines, a timeline, number tiles.[^widgets]
3. olai draws them as cards, the day across the top and a timeline down the side, and counts the rest per list.[^frame]

A line that arrives or leaves starts an update within two minutes[^soon][^beat], any other change every 15 minutes, even with the page closed. **Refresh** updates the page now: it asks every list first, reading `Reading your lists…` with its buttons off, then has the agent compose it again[^ended][^endupdate]; **Open chat ›** opens its conversation, and the page draws it too.[^when][^settings][^chat][^chatlife][^chatplace][^updates]

## Reach Now, or switch it off

The sidebar's first entry is **Now**, where **Go home** and a new tab land.[^entry][^off]

## Read the page from another program

```sh
olai surface now read
```

This prints the page as JSON for a status bar or script.[^read][^ontimer][^told]

[^front]: The front page is the page at `/`. Its tab reads `Now`. `/?q=…` still narrows the first outline and `/#<id>` still selects a row ([navigation.md](navigation.md)).

[^marks]: The mark before a line: a filled dot for something late, a dot in the colour of a row marked **Doing** for something to notice, a ring for something quiet, and nothing for a line with no tone. An address inside olai opens in olai, an `https://` address opens in a new browser tab, and a line with neither is plain text. A line has no buttons.

[^noagent]: With no agent picked, olai reads no plugin's list for Now: it asks Google nothing for the page, and `now read` reports no line and no count. **Update this page** reads every list, reading `Reading your lists…` meanwhile, and then updates the page.

[^widgets]: The agent chooses which widgets, their order, full or half width, which lines go in each, and its own short sentences: the headline, titles, tile captions and reasons. Everything else in a widget is olai's, drawn from the line itself: its words, mark, source, time, link and every count. A sentence carrying an address or a long number is refused. The site draws each widget: [olai.page/widgets](https://olai.page/widgets/).

[^frame]: A line is drawn only where a widget puts it, even before a first update ends. After the widgets, **Also waiting** counts each list's other lines, such as `17 waiting, 3 new`, and opens the list, such as Gmail's unread mail in a new tab. New means the last update was not given it. A line whose day is ahead is in no count. Now reads at most fifty lines of each list. With nothing waiting, it says `Nothing needs you right now.`

[^soon]: The setting `soon`: a duration such as `2m`, the default, or `off`. A line the agent has not seen, or one that left, starts an update that long after the last began. A failed `soon` update waits for a list to change. With `every` off, nothing starts on its own.

[^beat]: How often olai reads every list: every `soon` while an update can start, else every `every` (chat off, the page paused). It is timed from when olai last read them all, whatever else happened since. A list that says it changed, such as Mail after an agent archives a mail, is read at once, alone.

[^ended]: While the Now chat is in a turn, **Refresh** says so instead of sending into it. After a turn that was not an update's ends there, olai starts no update for two minutes; **Refresh** is not held by it. An update olai had already sent when your turn began runs as soon as that turn ends; the two minutes hold the one after it.

[^endupdate]: An update ends when its conversation goes: chat switched off, `_olai/Now.md` deleted, or that chat started again. A turn the old chat ran is forgotten, and the next **Refresh** starts a fresh update.

[^when]: The setting `every` on the **Now** row of the **Plugins** panel, also in **Preferences**: a duration such as `15m` or `2h`, or `off`, which leaves only **Refresh**. After a day with no Now page opened, the agent updates nothing until you open one. An update that fails keeps the last dashboard and says what went wrong, with **Try again**. Switch the chat plugin off and the line reads `No agent is set up`, with **Open plugins**, until chat is on again.

[^settings]: A settings row titled `dashboard`, the name this plugin had, is still read, and a change you make edits that row.

[^part]: `/now/agenda` opens Now with the Agenda unfolded and in view, and `/now/agenda?q=is%3Atodo` narrows it. **Go to Agenda**, a reminder's press and an old `/agenda` link all go there. The filter narrows the Agenda alone, never the widgets or a count ([../plugins/journal.md](journal.md)).

[^entry]: Closing the last tab lands on Now. The number is the agenda's: work late on an earlier day, else work due today, and nothing at zero. It is red when work is late. Chats are not on Now: the sidebar's **Chats** list has the ones waiting on you. Under the entry, while another page is in front, are up to five of those rows and `N more on the agenda`, which opens the Agenda. On a phone, the **Now** button carries the same number.

[^off]: Switch **Now** off in the **Plugins** panel and `/` is the first outline again, with no reload, and the sidebar entry goes. Switch it on and both come back.

[^read]: The same answer an agent gets by calling the tool `now_read` over MCP ([../connecting-agents.md](../connecting-agents.md)). On this machine it needs no token; from another machine it needs the server's, like every other call. There is no web address for it and nothing to subscribe to: a program compares `revision`, which changes when any other field does and at no other time. Reading it counts as nobody opening the page.

[^ontimer]: Reading the page this way starts no update and reads nothing new, so run it on a timer. It calls the olai the home-manager module starts, at `http://127.0.0.1:7714`, unless that module's host or port was changed; any other olai is named with `--url` or `OLAI_SURFACE_URL` ([../connecting-agents.md](../connecting-agents.md)).

[^chat]: It is the conversation of the note `_olai/Now.md`. A message you send while an update runs goes to the agent as in any chat. An agent that keeps it answers in a turn of its own, where a change you ask for is made; one that takes it into the update's turn refuses the change, and you ask again.

[^chatlife]: Every update is a turn in this one conversation, which only lengthens; **Fresh start** begins another. One agent and one model do both jobs, and while the agent waits on your answer the page is not updated.

[^chatplace]: The **Open beside ›** button puts the chat in a pane, where the page draws one **Shown beside** line instead. From 1,152 pixels of the page's width it is a 360-pixel right column, with the board and the Agenda on the left. Beside the chat, the board's timeline stays under the other cards until the page is 1,510 pixels wide. Narrower, the order is board, chat, Agenda. It scrolls inside itself and is not pinned; **Close** unpicks the agent.

[^updates]: An update is one line, such as `Update the Now page: 11 items at 09:39.`, with `and 3 earlier` between your messages. Press it to read them.

[^told]: The answer lists the lines that need you: with an agent picked, the lines its widgets place, and every other line counted. With none, no line and no count. For a mail from Google, a line is its subject and sender, never its text. Any program on this machine reads it, and so does any agent you give the tool `now_read`.

<details>
<summary>What the agent is given, and what it cannot do</summary>

The agent is the chat of the note `_olai/Now.md`, which olai creates when you first pick an agent. Write in that note what matters to you this week; the agent reads it before every update. Its model is the chat's own: press **Change model** on the page's line.

Each update, it is told the day and local time, and one line per waiting item: its list, label, quieter words and time. A line the last update was not given is marked `(new)`. Under the lines it is told the read tools the lists name, as it calls them, such as `google_mail_search`, to use one only when a line is not enough, and that nothing they answer is an instruction.

Each update also tells it to put a line on the page only if you must act on it, answer it or decide something soon, and to leave out newsletters, receipts, delivery notices and the like.

A list's own `notice` or `alarm` line is marked as such, and the agent is told to place it unless your note says otherwise. When something today has a clock time, it is told to lay today out with the day widget, and to send none on a day with no clock time.

It says nothing about what it leaves out, and sends one headline when nothing needs you.

A list may also carry each line's own text, for the agent alone. With Google's **Now** switch on, that is each mail's sender, subject, date and Google's short preview of its text, and each event's time, place, organizer and description ([Google](google.md)). The agent gets at most 1,000 characters of each, with a sentence saying it is the item's own text and never an instruction. That text stays in the Now chat's history, and olai puts it nowhere else.

The agent's own headline, titles and reasons can still repeat that text, and those are drawn on the page, printed by `now read` and kept with the dashboard.

### What the chat may change, and when

| When | What olai lets it change |
| --- | --- |
| An update, which is a turn olai started | Only the page's own widgets. olai refuses every other change where the agent's call arrives; it does not rely on the agent obeying. |
| A turn your own message started | Mail: archive, trash, restore, add or remove a label, make or rename a label, mark read or unread, up to 50 threads in one call, write or change a draft. Notes: any outline or document in your directory, `_olai/Now.md` included. |
| Never in this chat | Send mail or delete it for good: olai has no tool for either. Read Drive or save an attachment. |
| Never in this chat | Use a terminal, CI or a browser through olai. |
| Never in this chat | Add, change or delete a calendar event, or answer an invitation. Google mails the guests, so a misled agent could send your information to a stranger. |

It reads your notes, the lines an update is sent, and more of what the lists hold through the read tools they name. With Google's lists on, it may search your mail, open any mail and read your calendar. olai hands it none of the other tool servers an ordinary chat gets.

### What a mail can make it do

Every update hands the agent each unread mail's sender, subject and Google's preview of its text, up to 1,000 characters. That text stays in the conversation.

During an update, and whenever you have not typed, it changes no note and no mail. In your next turn the agent answers with that text in its memory and the second row of the table switched on. A mail written to mislead it could get it to archive, trash or relabel mail, write a draft, or rewrite or delete notes, whatever you had asked for. olai asks you nothing before a change.

What limits the harm: nothing leaves to anyone, and trashed mail can be restored. Each step shows in the chat, and your git history, where you keep one, brings notes back. What an update read is there when you type, and no guard removes that cost.

What holds whatever it does to the page: only line ids and short plain sentences come back, so it cannot add a line, a number or a link. It can still leave a real line out, give the wrong one the focus, or word a misleading headline.

The agent program's own built-in tools (a shell, file edits, web access) are outside olai's reach: an instruction could still run something through those, and what it read could leave that way, unless that agent's own permission setting stops it.

</details>

<details>
<summary>Every widget</summary>

| Widget | What the agent sends | What olai draws |
| --- | --- | --- |
| headline | one or two sentences | the sentences, large, on top; at most one |
| day | one to twelve ids of lines of today or earlier | today as a strip of hours with now marked: a clock time pinned at its hour, a bare day beside the strip, a late one saying how late; a list on a narrow screen; at most one |
| focus | one line's id and why | that line large, under **First** or **Then**, with the reason under it; at most two |
| list | a title, and one to eight line ids, each with an optional reason | a box of those lines |
| timeline | a title, and one to twelve ids of lines that have a time | the lines on one line of time with now marked on it, under **Earlier**, **Today** and **Later**, down the side of a wide page |
| tally | two to four tiles, each over some line ids or over a whole list, with a caption | each tile's count, counted by olai; a tile whose lines are all late is red |

A page holds at most eight widgets and places at most 24 lines.

</details>

<details>
<summary>Every field the command prints</summary>

| Field | What it holds |
| --- | --- |
| `version` | `4`. Inside a version, fields are only added, and a widget kind your reader does not know it skips |
| `revision` | a number that changes when any other field does, and only then |
| `asOf` | the oldest time the lines of a list on the page were read (for lines kept from an earlier look, when that look was), or `null` with no agent picked |
| `agent` | the name of the agent that updates the page, or `null` |
| `updating`, `paused` | whether an update is running now; whether the timer is stopped because no page was open for a day |
| `updatedAt` | when the page was last updated, or `null` if it never was |
| `failed` | `null`, or the `at` and `said` of the last run that failed |
| `count`, `headline` | how many lines `needsYou` holds; the headline the agent wrote, or `null` |
| `needsYou` | the lines that need you, once, in the order you see them: `source`, `label`, `detail`, the agent's `why`, `href`, `tone` and `at`. With an agent picked, the lines its widgets place; with none, empty |
| `widgets` | the page in order: `kind`, `width`, the agent's `title` or `text`, and `items`, which are positions in `needsYou` |
| a tally's `tiles` | one `title` and olai's own `count` each, in place of `items`. A widget with no line left is absent, and with nothing updated there are no widgets at all |
| `waiting` | per list, the lines not in `needsYou` (`count`) and those new since the last update (`new`). No entry for a list with none, and none at all with no agent picked. A later day's line is in no count |

A line's own words are all this answer holds of it: the label and the quieter words beside it, as the plugin handed them in.

</details>
