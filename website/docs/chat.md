# Talking to an agent

olai runs a coding agent beside your notes. Pick an agent, sign in once, then type while it works.

## Pick an agent

A conversation is one chat with one agent, drawn on its own page, which a pane shows.[^plugin] You can talk to any of these agents:

- [Claude Code](plugins/claude.md)
- [Codex](plugins/codex.md)
- [OpenCode](plugins/opencode.md)
- [Pi](plugins/pi.md)
- [Oh My Pi](plugins/omp.md)
- [Antigravity CLI](plugins/antigravity.md)

There is nothing to install: olai downloads an agent the first time you talk to it. Claude Code, Codex and Pi also run through a helper program that comes with olai.[^path]

With no agent available, the conversation says **No agent yet.** and lists why.[^none]

<details>
<summary>What differs between the agents</summary>

Anything an agent does not offer is not drawn. The differences you meet while typing:

| Agent | A message sent while it works | Interrupting | Agents it sends out |
| --- | --- | --- | --- |
| Claude Code | waits at the agent, marked *queued*, until the agent picks it up | **Interrupt** | their work opens behind a button of its own |
| Codex | reaches the agent during the turn and changes what it is doing | **Interrupt** | their work opens behind a button of its own |
| OpenCode | reaches the agent during the turn and changes what it is doing; a plain second message is refused with *Session already has an active ACP prompt* | **Interrupt** | their work opens behind a button of its own |
| Pi | waits at the agent, which tells you its place in the queue | **Interrupt** | every call is drawn in the main column |
| Oh My Pi | reaches the agent during the turn and changes what it is doing | **Interrupt** | every call is drawn in the main column |
| Antigravity CLI | not tried here; Google says it steers the running turn | no control is drawn | every call is drawn in the main column |

What a message sent mid-turn does follows what the agent said about itself when olai connected. A queue keeps your message, and steering with no queue takes it into the running turn. olai promises nothing for an agent that says neither.

An update, a [wake](attention.md) or a [sleep](node-agents.md) is a turn olai starts: your message waits, marked *Queued*, until that turn ends, and **Interrupt** is hidden.

While a turn runs, **Messages wait their turn** is drawn under the box when your message will be kept: for an agent that keeps one, and for every agent while a turn olai started runs. Saying something to a chat without opening it puts the same fact in the line above `Enter` ([giving an agent work](giving-an-agent-work.md)).

Each agent's page says what else it supports, and [giving an agent work](giving-an-agent-work.md) covers the work of an agent a conversation sent out.

</details>

## Sign in

An agent not signed in cannot answer. Type `/login` to sign in.[^methods] There are three kinds:

- a command olai runs for you[^command]
- a sign-in page the agent opens[^card]
- a command you type in a terminal[^wizard]

One sign-in runs at a time per agent.[^one]

## Read the chat page

The top line says what the chat is about.[^where] The agent line says who you are talking to and what it is doing:[^line]

- the account it is signed in as[^account]
- the model, which you can change[^model]
- context used and where it compacts, such as `22k/967k`[^context][^compact]
- **Working…**, **Waiting on you** or **Ready**
- chips for the plan, tools, running tasks and sleep[^chips]

![Session settings](images/acp/acp-session-settings.png)

## Type while the agent works

Press **Send** any time.[^send][^grow][^talk] **Cancel** stops the turn: the agent's work on your last message.[^cancel] **Interrupt** (`Alt` + `Enter`) puts your words into the running turn.[^interrupt] Plans and command output appear as they arrive.[^plan] One word under your message says what became of it.[^status]

<details>
<summary>What the word under your message means</summary>

| Word | Means |
| --- | --- |
| *queued* | the agent has your message and answers it after the ones in front of it |
| *not sent* | nothing took the message; press **Send again** |
| *no answer — it may not have arrived* | read what the agent did next to see whether it got the message |

</details>

## Long conversations and restarts

A conversation opens with its newest sixty messages.[^scroll] A restart reopens up to eight that were open.[^restart][^loaded]

[^plugin]: Each agent is a plugin, one of the parts the **Plugins** panel lists. Switching that plugin off takes away the choice of that agent and leaves the other agents alone ([choosing what runs](settings.md)). Which rows and documents can have a chat, and every way to start one, are on [node agents](node-agents.md).

[^path]: The helper program that starts Claude Code, Codex or Pi is an adapter, and you can name a different one: `KOLU_ACP_AGENT` for Claude Code, `OLAI_ACP_CODEX` for Codex, `OLAI_ACP_PI` for Pi. An empty value for one of the three variables makes that agent unavailable, with an explanation, and leaves the other agents alone.

    Each engine plugin also names the agent's own program in a variable of its own: `OLAI_CLAUDE`, `OLAI_OPENCODE`, `OLAI_OMP`, `OLAI_AGY`, `OLAI_PI` and `OLAI_CODEX`. Unset, olai downloads that agent the first time you talk to it. A path runs that copy, and an empty value makes that agent unavailable ([agent downloads](plugins/agent-distro.md)).

[^none]: Under **No agent yet.**, the heading **Install one of these to start an agent:** lists every agent whose plugin is on and that cannot start. The **Agent downloads** plugin may be off, or the agent's own variable or its adapter's set empty. Each entry says why that agent is unavailable, with a link where a link helps. The last line says your notes work without any agent. Switching **Agent downloads** on makes every downloaded agent available again.

[^methods]: You need not wait to be refused: as soon as the agent reports that nobody is signed in, the ways in are on screen. A refusal for want of a signature is the other door, and olai reads one as a request to sign in.

    A row whose chat belongs to an agent whose plugin is off shows only that agent's reason, because a different agent may still be available. The **Plugins** panel says the same of an agent that cannot start.

[^command]: A sign-in command, which Claude Code offers, runs in the directory olai serves. Its output appears in the conversation as it is printed, with any addresses in it clickable, and one line of it takes the code you type. Exit code 0 means it worked, even when you pressed cancel just before the command finished. Any other exit code leaves the output on screen with a way to try again.

[^card]: A sign-in page is shown as a card holding the agent's own message, the host the page is on, and a link to it. The agent tells olai when the page has done its job, and the request the agent was waiting on is answered.

[^wizard]: Some agents sign in through a series of questions in a terminal, as OpenCode does. For those, you see a label and the exact command to type in a terminal on the server, and no button. A box for an API key is never offered, so an agent whose only way in is an API key is listed without one. Any other kind of sign-in that olai has no way to run is left out the same way.

[^one]: Pressing the same sign-in method a second time joins the attempt already running; pressing a different method is refused. So two browser tabs can watch one sign-in and either can finish it, and cancelling stops it. After you sign in, olai retries what you asked for, and a message refused because the agent was not signed in stays marked *not sent*, with its words back in the box.

    You can sign in before a conversation exists: the first start records only which agent you chose, and the conversation is written down once the agent opens one.

[^where]: The top line holds the row or document's name, how the chat stands, and the path — beside the name on a desktop window taller than 540 pixels, under it otherwise. It stays in view as you scroll. Open a chat from **Chats**, a document's top line, or a row with an agent.

    Pressing the name puts the row or document in the pane you are in and moves the conversation to a pane on its right, or goes to the pane already showing it. On a phone it opens that row or document in the next tab along ([node agents](node-agents.md)).

[^line]: The agent line carries the agent's icon and name, and one of these states: **Starting…**, **Working…**, **Waiting on you**, **Ready**, **Not running** or **Not set up**. Its buttons sit at the right: **Fresh start** and **Close**. **Close** unties the chat from the row or document, and olai then shows that conversation nowhere ([node agents](node-agents.md)).

    On a desktop chat page it stays just above the box you type in; on a phone it scrolls away under the top line. Under a row, or on a row's page, it starts with **Open beside ›** and **Show in outline ›**.

[^account]: The account reads `Claude Max · you@example.com` for a subscription, `Anthropic API key · apiKeyHelper` for an API key or a gateway, and `Not signed in` when the agent looked and found nobody. The organization, the plan and the rest of the detail are in the tip that hovering shows, and pressing the account opens the sign-in chooser. An agent that reports no account shows none, which is not the same as being signed out. Pi, Oh My Pi and OpenCode report no account.

[^model]: Press the model's name to open **Change model**. Type in its filter box to narrow the list, walk it with the arrow keys, and press `Enter` to take the model under the cursor. The box matches the agent's own identifier for a model as well as its display name. A model your account cannot use says so, and you can still pick any other row.

    The closed block at the foot of this page covers the agent's other settings and `/model`.

[^context]: `22k/967k` means the conversation holds 22,000 tokens of the 967,000 it is compacted at. The agent sends it several times a turn, so it moves while the agent works. A fraction rather than a percentage, because the limit changes.

    An agent that reports no number leaves the line blank, which is different from a conversation that has spent nothing and says `0/167k`. You see that before a new conversation's first turn, and when you open a stored conversation, which replays its messages without any report of usage. The next turn fills the number in.

[^compact]: The chat plugin's `compact-at` setting tells Claude Code where to compact ([chat's settings](plugins/chat.md), [Claude Code](plugins/claude.md)). The second number is where the conversation compacts for being full when olai told the agent, and the model's window otherwise.

[^chips]: Each chip is there only while it has something to show: **Plan 2/5**, **✓ 4 tools** (a **×** when one did not connect), **2 running** and **Sleep · On**, which reads **Alert** for a chat that does not sleep. Clicking a chip opens that list over the conversation, with its own buttons, such as **Tidy memory** and the switches. Click it again or press `Escape` to close it. On a phone the lists sit under the agent line instead.

[^send]: The box never locks, and **Send** says the same thing the whole time. While a turn runs, **Cancel** sits beside **Send**, and on an agent that takes interruptions, **Interrupt** sits between them. What you send goes to the conversation on screen when you press. A browser tab that has moved to another row cannot send, interrupt, cancel or retry here, and the refused text, with the files and rows attached to it, goes back to the conversation it came from.

[^grow]: The box grows with the message, up to two fifths of the window you can see, then scrolls. Once sent, it is two lines again, or one on a phone.

[^talk]: The microphone beside **+** types what you say ([dictation](plugins/dictation.md)).

[^cancel]: Pressing **Cancel** stops the turn. A message waiting behind it is the agent's to keep or drop. Claude Code drops it, which marks it *Cancelled before it ran*. A message waiting for a turn olai started is still sent.

[^interrupt]: An interruption reaches the running turn and changes what the agent does next. Claude Code takes the words in at its next step, so a running command finishes first. The control stays on offer after a message has queued. A message that waited for olai's turn is marked *Queued* too.

[^plan]: An agent that sends a plan draws **Execution plan**, listing the steps it has not started, the one it is on and the ones it has finished. Each update from the agent replaces the whole plan, an empty plan removes it, and starting another conversation clears it.

    A tool call that runs a command shows the command's output as it arrives, then its exit code or the signal that killed it. The output stays readable after the agent closes the terminal. The closed block at the foot of this page has pictures of both.

[^status]: A line under the transcript says what is happening (*working…*, *starting…* or waiting on your answer) and goes when nothing is. A desktop chat page shows it on the agent line. *Queued* means your message waits until the turns in front of it end, then the word goes.

    *Not sent* means the message or interruption was refused or not taken into the running turn, the agent was not running, or you cancelled it on its way. Under it and *Cancelled before it ran*, **Send again** sends it as an ordinary message. *No reply. It may not have arrived.* has no button, since a second copy could arrive.

[^scroll]: A conversation opens at its newest message. **Earlier messages**, above the transcript while older ones exist, fetches the page before what is on screen, and goes once you reach the first message.

    New text follows along while you are at the bottom. Scrolling up keeps your place, and **Latest ↓** over the box takes you back, with a dot once more has arrived. Reconnecting never takes a message away, and a short break in the connection is invisible.

[^restart]: On starting again, olai reopens those conversations, most recently used first, before any browser asks for one. A reopened conversation is closed 48 hours after it was last used, however many restarts fall in that time, and one already older than that when olai starts is dropped. The entry for an agent whose plugin is off waits, so switching that plugin back on brings the conversation back.

[^loaded]: A chat whose agent is awake keeps its conversation loaded in this browser, whether or not anything draws it, so going to that chat draws the messages it already had. A page left open on a chat that slept keeps its messages. What keeps an agent awake, and what wakes a sleeping one, is on [node agents](node-agents.md).

<details>
<summary>The agent's settings, <code>/model</code>, and models after a restart</summary>

Besides the model, an agent may offer settings such as how much reasoning it does, which mode it operates in, or a switch such as fast mode, under whatever names and values that agent chooses. You can change all of them while the conversation is idle, and changing the model can change which of the others are offered. If the agent refuses a change, olai keeps the value the agent confirmed and shows the agent's reason.

Claude Code also takes `/model` typed in the box. The agent line then names the model the agent is running, and it changes one turn late: the agent announces the model as a turn starts, so the turn that ran the command still names the model it began on. A model the picker does not list is shown under the identifier it arrived as, and never rounded to the nearest model in the list.

A model you chose comes back after a restart, and the agent line names it before you type. A model you switched to in a terminal while olai was not running is overwritten, because olai reapplies what it recorded. If the agent will not take the model olai asks for, the conversation opens on the model the agent chose instead, with the reason on a line of its own.

</details>

<details>
<summary>What a plan and a command's output look like, and when a turn fails</summary>

![Execution plan](images/acp/acp-execution-plan.png)

![Terminal output](images/acp/acp-terminal-output.png)

Output keeps the newest whole characters and says that it was cut: 64 KiB by default, and up to 1 MiB where the agent asks for more. Commands that olai itself runs start in the directory olai serves, unless the agent gives an absolute directory, and cancelling stops them together with the processes they started.

A tool call that failed shows what it was asked to do and why it failed: the agent's reason when it gave one, otherwise what came back. A failed call of one of olai's own tools shows no card of its own, only that error.

When the agent asks you something through a form, the call it asked through gets no line of its own.

Claude Code can send a preview with an option: a sketch of what picking it means. It shows in a box under the options, in fixed-width type, as written.

The box shows the option you moved to with `Tab` or a click, else your last pick, else the first with a preview. An option without one reads **No preview**. The box keeps its size until you answer, then shows only your answer's preview.

A turn that ends having produced nothing gets a notice naming the agent and asking you to check that it is signed in, and that its provider key is set in the environment olai itself runs in.

When the agent refuses to open a conversation, olai says **The agent couldn't open a chat.** with the agent's reason, a **Try again** button, and, where this is the row's current chat, **Start fresh chat**. Two other refusals have screens of their own: a chat this machine has no record of, and every seat being taken ([node agents](node-agents.md)).

A message, a resend or a file you attach to a chat olai could not open gives that refusal's reason; the file is not attached.

</details>

<details>
<summary>What comes back after a restart, and unsent words</summary>

When olai starts again it reopens the conversations that were open when the process stopped. It keeps at most eight. A turn that was running is not recovered, so the reopened conversation is idle and its box is ready for you.

olai drops the entry for a row that was trashed or whose link to its chat was taken off, for an agent that refuses to resume or asks to be signed in, and for an agent that has been uninstalled.

Words typed into a box that starts a chat belong to that document and that box, so leaving the page and coming back finds them. That is the box in the line at the top of a document, and the one a chat's own page draws for an item with no chat yet. The **Ask about** box on a row's page is kept the same way.

</details>
