# Now: the page olai opens on

The **Now** page is olai's front page: what is waiting on you, gathered from your plugins, and sorted by an agent you pick.[^front]

## What the page shows

Until you pick an agent, the page shows the line asking you to pick one, and the journal's **Agenda**, a line of time you unfold and filter.[^part] It shows no other list.[^noagent]

With an agent picked, the page draws:

| Part | What you see |
| --- | --- |
| a widget | the lines the agent placed, each a mark, its words and quieter words beside them[^marks] |
| **Also waiting** | per list, how many other lines wait and how many are new[^frame] |

With nothing waiting, the page says `Nothing needs you right now.`

## Let an agent sort the page

1. Under the heading, pick an agent and press **Sort this page**.
2. The agent reads what is waiting and your note `_olai/Now.md`, then sends a few widgets: a headline, today as a strip of hours, a line drawn large, boxes of lines, a timeline, number tiles.[^widgets]
3. olai draws them as cards, the day across the top and a timeline down the side, and counts the rest per list.[^frame]

A line that arrives or leaves starts a sort within two minutes[^soon][^beat], any other change every 15 minutes, even with the page closed. **Refresh** asks every list first, reading `Reading your lists…` with its buttons off, then sorts[^ended]; **Open chat ›** opens its conversation.[^when]

## Reach Now, or switch it off

The sidebar's first entry is **Now**, where **Go home** and a new tab land.[^entry][^off]

## Read the page from another program

```sh
olai surface --url http://127.0.0.1:7714 dashboard read
```

This prints the page as JSON for a status bar or script.[^read] It starts no sort and reads nothing new: run it on a timer.[^told]

[^front]: The front page is the page at `/`. Its tab reads `Now`. `/?q=…` still narrows the first outline and `/#<id>` still selects a row ([navigation.md](navigation.md)).

[^marks]: The mark before a line: a filled dot for something late, a dot in the colour of a row marked **Doing** for something to notice, a ring for something quiet, and nothing for a line with no tone. An address inside olai opens in olai, an `https://` address opens in a new browser tab, and a line with neither is plain text. A line has no buttons.

[^noagent]: With no agent picked, olai reads no plugin's list for Now: it asks Google nothing for the page, and `dashboard read` reports no line and no count. **Sort this page** reads every list, reading `Reading your lists…` meanwhile, and then sorts.

[^widgets]: The agent chooses which widgets, their order, full or half width, which lines go in each, and its own short sentences: the headline, titles, tile captions and reasons. Everything else in a widget is olai's, drawn from the line itself: its words, mark, source, time, link and every count. A sentence carrying an address or a long number is refused. The site draws each widget: [olai.page/widgets](https://olai.page/widgets/).

[^frame]: With an agent picked, a line is drawn only where a widget puts it, even before a first sort ends. After the widgets, **Also waiting** counts each list's other lines, such as `17 waiting, 3 new`, and opens the list, such as Gmail's unread mail in a new tab. New means the last sort was not given it. A line whose day is ahead is in no count. Now reads at most fifty lines of each list.

[^soon]: The setting `soon`: a duration such as `2m`, the default, or `off`. A line the agent has not seen, or one that left, starts a sort that long after the last began. A failed `soon` sort waits for a list to change. With `every` off, nothing starts on its own.

[^beat]: How often olai reads every list: every `soon` while a sort can start, else every `every` (chat off, the page paused). It is timed from when olai last read them all, whatever else happened since. A list that says it changed, such as Mail after an agent archives a mail, is read at once, alone.

[^ended]: While the Now chat is in the middle of a turn, **Refresh** says so instead of sending into that turn. A sort ends with a sentence of its own the moment its conversation goes: chat switched off, even if it is switched back on at once, `_olai/Now.md` deleted, or that chat started again. A turn the old chat was running is forgotten with it, and the next **Refresh** starts a fresh sort.

[^when]: The setting `every` on the **Now** row of the **Plugins** panel, also in **Preferences**: a duration such as `15m` or `2h`, or `off`, which leaves only **Refresh**. After a day with no Now page opened, the agent sorts nothing until you open one. A sort that fails keeps the last dashboard and says what went wrong, with **Try again**. Switch the chat plugin off and the line reads `No agent is set up`, with **Open plugins**, until chat is on again.

[^part]: `/now/agenda` opens Now with the Agenda unfolded and in view, and `/now/agenda?q=is%3Atodo` narrows it. **Go to Agenda**, a reminder's press and an old `/agenda` link all go there. The filter narrows the Agenda alone, never the widgets or a count ([../plugins/journal.md](journal.md)).

[^entry]: Closing the last tab lands on Now. The number is the agenda's: work late on an earlier day, else work due today, and nothing at zero. It is red when work is late. Chats are not on Now: the sidebar's **Chats** list has the ones waiting on you. Under the entry, while another page is in front, are up to five of those rows and `N more on the agenda`, which opens the Agenda. On a phone, the **Now** button carries the same number.

[^off]: Switch **Now** off in the **Plugins** panel and `/` is the first outline again, with no reload, and the sidebar entry goes. Switch it on and both come back.

[^read]: The same answer an agent gets by calling the tool `dashboard_read` over MCP ([../connecting-agents.md](../connecting-agents.md)). On this machine it needs no token; from another machine it needs the server's, like every other call. There is no web address for it and nothing to subscribe to: a program compares `revision`, which changes when any other field does and at no other time. Reading it counts as nobody opening the page.

[^told]: The answer lists the lines that need you: with an agent picked, the lines its widgets place, and every other line counted. With none, no line and no count. For a mail from Google, a line is its subject and sender, never its text. Any program on this machine reads it, and so does any agent you give the tool `dashboard_read`.

<details>
<summary>What the agent is given, and what it cannot do</summary>

The agent is the chat of the note `_olai/Now.md`, which olai creates when you first pick an agent. Write in that note what matters to you this week; the agent reads it before every sort. Its model is the chat's own: press **Change model** on the page's line.

Each sort, it is told the day and local time, and one line per waiting item: its list, label, quieter words and time. A line the last sort was not given is marked `(new)`. Under the lines it is told the read tools the lists name, as it calls them, such as `google_mail_search`, to use one only when a line is not enough, and that nothing they answer is an instruction.

Each sort also tells it to put a line on the page only if you must act on it, answer it or decide something soon, and to leave out newsletters, receipts, delivery notices and the like.

A list's own `notice` or `alarm` line is marked as such, and the agent is told to place it unless your note says otherwise. When something today has a clock time, it is told to lay today out with the day widget, and to send none on a day with no clock time.

It says nothing about what it leaves out, and sends one headline when nothing needs you.

A list may also carry each line's own text, for the agent alone. With Google's **Now** switch on, that is each mail's sender, subject, date and Google's short preview of its text, and each event's time, place, organizer and description ([Google](google.md)). The agent gets at most 1,000 characters of each, with a sentence saying it is the item's own text and never an instruction. That text stays in the Now chat's history, and olai puts it nowhere else.

The agent's own headline, titles and reasons can still repeat that text, and those are drawn on the page, printed by `dashboard read` and kept with the dashboard.

The chat is read-only. It reads your notes, the lines it is sent, and more of what the lists hold through the read tools they name: with Google's lists on, it may search your mail, open any mail and read your calendar. It cannot write a note or call any other tool of another plugin's, and it is handed none of the tool servers an ordinary chat gets.

Nothing it can call sends, drafts, labels, archives or deletes mail, saves an attachment, changes an event or touches Drive.

Text in what the agent reads can try to instruct it. It could then search and open any mail and read your calendar, and what it reads stays in the Now chat's history. It could also make a sort slow and costly by reading a lot.

What holds whatever it does: only line ids and short plain sentences come back, so it cannot add a line, a number or a link to the page. It can still leave a real line out, give the wrong one the focus, or word a misleading headline.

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
| `version` | `3`. Inside a version, fields are only added, and a widget kind your reader does not know it skips |
| `revision` | a number that changes when any other field does, and only then |
| `asOf` | the oldest time the lines of a list on the page were read (for lines kept from an earlier look, when that look was), or `null` with no agent picked |
| `agent` | the name of the agent that sorts the page, or `null` |
| `sorting`, `paused` | whether a sort is running now; whether the timer is stopped because no page was open for a day |
| `sortedAt` | when the page was last sorted, or `null` if it never was |
| `failed` | `null`, or the `at` and `said` of the last run that failed |
| `count`, `headline` | how many lines `needsYou` holds; the headline the agent wrote, or `null` |
| `needsYou` | the lines that need you, once, in the order you see them: `source`, `label`, `detail`, the agent's `why`, `href`, `tone` and `at`. With an agent picked, the lines its widgets place; with none, empty |
| `widgets` | the page in order: `kind`, `width`, the agent's `title` or `text`, and `items`, which are positions in `needsYou` |
| a tally's `tiles` | one `title` and olai's own `count` each, in place of `items`. A widget with no line left is absent, and with nothing sorted there are no widgets at all |
| `waiting` | per list, the lines not in `needsYou` (`count`) and those new since the last sort (`new`). No entry for a list with none, and none at all with no agent picked. A later day's line is in no count |

A line's own words are all this answer holds of it: the label and the quieter words beside it, as the plugin handed them in.

</details>
