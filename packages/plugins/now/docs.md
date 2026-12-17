# Now: the page olai opens on

The **Now** page is olai's front page: what is waiting on you, gathered from your plugins, and updated by an agent you pick.[^front]

## What the page shows

The page opens with the date, the agent line and when it was last updated. With no agent picked, it asks you to pick one.[^noagent][^layout]

| Part | What you see |
| --- | --- |
| a widget | the headline, day ribbon, number tiles or timeline the agent placed[^widgets] |
| **Needs you** | each line the agent placed, its mark, words and source; a row of your own outline has **Done**[^marks] |
| **In motion** | each chat working, waking or waiting on you, how it stands and the last thing its agent said[^motion] |
| **Quiet counts** | each list's other lines, the Inbox's and the asleep chats' counts[^frame] |
| the **Agenda** | the journal's line of time you unfold and filter[^part] |


## Let an agent update the page

1. Under the heading, pick an agent and press **Update this page**.
2. That is an update: the agent reads what is waiting and your note `_olai/Now.md`, then sends widgets.[^widgets]
3. olai draws them on the page and counts the rest under **Quiet counts**.[^frame]

A line that arrives or leaves starts an update within two minutes[^soon][^beat], any other change every 15 minutes, even with the page closed. **Refresh** updates the page now: it asks every list first, reading `Reading your lists…` with its buttons off, then has the agent compose it again[^ended][^endupdate]; **Open chat ›** opens its conversation, and the page draws it too.[^when][^settings][^chat][^chatlife][^chatplace][^updates]

## Reach Now, or switch it off

The **Now** word in the header is at `/`, where **Go home** lands.[^entry][^off]

## Read the page from another program

```sh
olai surface now read
```

This prints the page as JSON for a status bar or script.[^read][^ontimer][^told] Every field is on [now-read.md](../now-read.md).

[^front]: The front page is the page at `/`. Its title is `Now`. `/?q=…` still narrows the first outline and `/#<id>` still selects a row ([navigation.md](navigation.md)).

[^marks]: The mark before a line: a filled dot for something late, a dot in the colour of a row marked **Doing** for something to notice, a ring for something quiet, and nothing for a line with no tone. An address inside olai opens in olai, an `https://` address opens in a new browser tab, and a line with neither is plain text.

    A line that is a row of your own outline has **Done**, which marks the row done in its file; undo takes the mark back. No other line has a button, and nothing on Now answers an agent.

[^layout]: A wide page measures itself, not the window: the briefing is on the left, and **In motion**, **Quiet counts**, the timeline and the Now chat are on the right. A narrow page or a phone puts the parts in one column, in the table's order, with the Agenda last.

[^motion]: Each chat that is working, waking or waiting on your answer is listed under **In motion**, with its agent's mark and name, how it stands in the **Chats** list's words, and the last thing its agent said. Idle chats belong to **Chats**, and the page's own chat is not listed. A chat waiting on your answer is a link to its chat page; nothing on Now answers it. With none, **In motion** is not drawn.

[^noagent]: With no agent picked, olai reads no plugin's list for Now: it asks Google nothing for the page, and `now read` reports no widget line and no count, and still the Agenda's part. **In motion** and any count another plugin adds still draw. **Update this page** reads every list, reading `Reading your lists…` meanwhile, and then updates the page.

[^widgets]: The agent chooses which widgets, their order, full or half width, which lines go in each, and its own short sentences: the headline, titles, tile captions and reasons. Everything else in a widget is olai's, drawn from the line itself: its words, mark, source, time, link and every count. A focus or list widget's lines are drawn under **Needs you**. A sentence carrying an address or a long number is refused. The site draws each widget: [olai.page/widgets](https://olai.page/widgets/).

[^frame]: A line is drawn only where the agent places it, even before a first update ends. **Quiet counts** counts each list's other lines, such as `17 waiting, 3 new`, and opens the list, such as Gmail's unread mail in a new tab. Other plugins add their own counts: captured lines in the Inbox, and chats asleep with how many are unread. A count at zero is not drawn.

    New means the last update was not given it. A line whose day is ahead is in no count. Now reads at most fifty lines of each list. With nothing waiting, the page says `Nothing needs you right now.`

[^soon]: The setting `soon`: a duration such as `2m`, the default, or `off`. A line the agent has not seen, or one that left, starts an update that long after the last began. A failed `soon` update waits for a list to change. With `every` off, nothing starts on its own.

[^beat]: How often olai reads every list: every `soon` while an update can start, else every `every` (chat off, the page paused). It is timed from when olai last read them all, whatever else happened since. olai also reads every list when the server machine's day turns. A list that says it changed, such as Mail after an agent archives a mail, is read at once, alone.

[^ended]: While the Now chat is in a turn, **Refresh** says so instead of sending into it. After a turn that was not an update's ends there, olai starts no update for two minutes; **Refresh** is not held by it. An update olai had already sent when your turn began runs as soon as that turn ends; the two minutes hold the one after it.

[^endupdate]: An update ends when its conversation goes: chat switched off, `_olai/Now.md` deleted, or that chat started again. A turn the old chat ran is forgotten, and the next **Refresh** starts a fresh update.

[^when]: The setting `every` on the **Now** row of the **Plugins** panel, also in **Preferences**: a duration such as `15m` or `2h`, or `off`, which leaves only **Refresh**. After a day with no Now page opened, the agent updates nothing until you open one. An update that fails keeps the last dashboard and says what went wrong, with **Try again**. Switch the chat plugin off and the line reads `No agent is set up`, with **Open plugins**, until chat is on again.

[^settings]: A settings row titled `dashboard`, the name this plugin had, is still read, and a change you make edits that row.

[^part]: `/now/agenda` opens Now with the Agenda unfolded and in view, and `/now/agenda?q=is%3Atodo` narrows it. **Go to Agenda**, a reminder's press and an old `/agenda` link all go there. The filter narrows the Agenda alone, never the widgets or a count ([../plugins/journal.md](journal.md)).

[^entry]: Closing the last pane lands on Now. The number is the agenda's: work late on an earlier day, else work due today, and nothing at zero. It is red when work is late. The **Chats** word carries how many chats wait on you; **In motion** lists chats in motion and links to one waiting on you. On a phone, the **Now** button carries the agenda's number.

[^off]: Switch **Now** off in the **Plugins** panel and `/` is the first outline again, with no reload, and the **Now** word goes. Switch it on and both come back.

[^read]: The same answer an agent gets by calling the tool `now_read` over MCP ([../connecting-agents.md](../connecting-agents.md)). On this machine it needs no token; from another machine it needs the server's, like every other call. There is no web address for it and nothing to subscribe to: a program compares `revision`, which changes when any other field does and at no other time. Reading it counts as nobody opening the page.

[^ontimer]: Reading the page this way starts no update and reads nothing new, so run it on a timer. It calls the olai the home-manager module starts, at `http://127.0.0.1:7714`, unless that module's host or port was changed; any other olai is named with `--url` or `OLAI_SURFACE_URL` ([../connecting-agents.md](../connecting-agents.md)).

[^chat]: It is the conversation of the note `_olai/Now.md`. A message you send while an update runs waits until that update's turn ends, then is answered in a turn of its own, where a change you ask for is made. **Messages wait their turn** is drawn under the box while it waits, and **Cancel** stops the update and not your message.

[^chatlife]: Every update is a turn in this one conversation, which only lengthens; **Fresh start** begins another. One agent and one model do both jobs, and while the agent waits on your answer the page is not updated.

[^chatplace]: The Now chat is the card at the foot of the right column on a wide page, and under the briefing on a narrow one. When a pane holds the conversation, the page draws one **Shown beside** line in its place. **Close** unpicks the agent.

[^updates]: An update is one line, such as `Update the Now page: 11 items at 09:39.`, with `and 3 earlier` between your messages. Press it to read them.

[^told]: The answer holds the page: the lines its widgets place, every other line counted, and the Agenda's rows as the page draws them. With no agent, no line and no count, and still the Agenda's part. For a mail from Google, a line is its subject and sender, never its text. Any program on this machine reads it, and so does any agent you give the tool `now_read`.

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

