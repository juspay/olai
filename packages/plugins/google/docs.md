# Google

Connect a Google account once, and the agents in your conversations can use it.

## Make a Google OAuth client

Google needs an OAuth client of type **Web application**, marked **Use this client for an AI-powered agent**, in a project with eight Google APIs enabled.[^apis] Its redirect address is where you reach olai, followed by `/_olai/google/oauth`.[^redirect]

1. Quickest: Google's one-page **personal mode** setup.[^client]
2. Or **Create client** under **Google Auth Platform → Clients**.[^clients]

Put the client id and secret in olai's environment.[^env]

```
OLAI_GOOGLE_OAUTH_CLIENT=1234567890-abc.apps.googleusercontent.com
OLAI_GOOGLE_OAUTH_SECRET=GOCSPX-…
```

## Connect your account

1. Switch **Google** on in the **Plugins** panel.[^off]
2. Press **Connect Google** on the `google` line.[^button]
3. Choose your account and approve.[^grant] If Google says it **hasn't verified this app**, press **Continue**.[^unverified]
4. The line then reads `Connected as alice@olai.example.com`.[^connected]

| Health dot line | What it means |
| --- | --- |
| `Google alice@olai.example.com` | Connected. |
| `Google refused Calendar` | Google's own words are in the tip. |
| `Google error` | The line says what is wrong. |

## What agents can do

An agent can read, search and change your calendar,[^tools] read, file and draft your mail,[^mail][^filing] and read your Drive.[^drive] olai asks you nothing before a change, and each call leaves a line.[^writes][^story] Each service, and a conversation's **Alert on new mail**, has its own switch.[^alert][^services][^switchoff]

The **Now** switch hands your unread mail and this week's calendar to the agent that updates the Now page.[^now][^nowagent][^nowlast][^nowchange][^nowunread][^nowlog][^nowtext]

## Google's own questions

Google's servers ask before some calls. olai answers yes for you, so nothing waits and you see no question.[^asks] Read what that leaves unasked.[^unasked][^unasked2]

## When something goes wrong

The `google` line in the **Plugins** panel says what happened, in Google's words.[^refused] A brief outage heals itself.[^retry] When Google stops accepting the connection or lacks a permission, the line offers **Reconnect**.[^reconnect] **Disconnect** signs olai out.[^disconnect]

[^apis]: Google requires each service's MCP API and its product API: **Calendar MCP API**, **Gmail MCP API**, **Drive MCP API**, **Docs MCP API**, **Google Calendar API**, **Gmail API**, **Google Drive API** and **Google Docs API**. Enable them in the **API Library** (`https://console.cloud.google.com/apis/library`), or with the command in the closed block at the foot of this page. A service whose API is off refuses every call, in Google's words.

[^redirect]: The redirect address looks like `https://olai.example.com/_olai/google/oauth`. The `google` line in the **Plugins** panel shows the exact string once both variables are set. olai completes the sign-in on its own server, so no JavaScript origin is needed.

[^client]: Open `https://console.cloud.google.com/auth/overview/personal?apis=ws,wsmcp,tasksmcp&clientType=web&isAgent=true`, Google's own **Set up personal mode** link, which also asks Google to enable the APIs (without its `apis=` part it enables none). Choose **Select Project** or **Create a new project**, fill in **Name**, add the redirect address with **+ Add URI**, tick **I agree to the Google API Services: User Data Policy.** and press **Continue**. Copy the **Client secret** from the **OAuth client created** dialog, the only place it is shown whole.

[^clients]: The second way starts at `https://console.cloud.google.com/auth/clients` and its **Create client** button. Google first asks you to register the app and pick an audience. Choose **Web application**, add the redirect address, and tick **Use this client for an AI-powered agent**. An **External** app in **Testing** shows **Google hasn't verified this app** when you connect, needs your account under **Audience → Test users**, and ends each sign-in seven days after you approve.

[^env]: The two variables are `OLAI_GOOGLE_OAUTH_CLIENT`, the client id, and `OLAI_GOOGLE_OAUTH_SECRET`, the client secret. The panel shows only whether the secret is set, not its value. For the home-manager service that is the `environmentFile`; for `just serve`, export them in your shell first ([settings](../settings.md)).

[^off]: The plugin is off by default, because it needs those credentials. The plugins panel opens from the **Plugins** entry at the foot of the list that the header's health dot opens.

[^button]: The `google` line stands under **Needs attention** until you connect, with the **Connect Google** button and the redirect address to register above it. With either variable unset, the line names them and shows no button; set them and restart. Pressing the button opens Google in a new tab.

[^grant]: olai asks Google for your address (`openid email`) and for each service that is switched on: `calendar.events` and `calendar.calendarlist.readonly` for your calendar, `gmail.modify` for your mail, and `drive.readonly` for Drive and Docs. `gmail.modify` covers reading, labels, archiving, Trash and drafts, and does not cover deleting for good. One Google account per olai.

[^unverified]: This screen comes only with a client made under **Google Auth Platform → Clients** for an **External** app in **Testing**: Google warns a test user before granting access to an app it has not verified. The app is your own, so press **Continue** and approve. A personal mode client does not show it.

[^connected]: The connected line also shows the permissions Google granted and how long ago the access token was refreshed. Connecting asks Google for a token and nothing else. Switching the plugin off and on again reconnects from the stored sign-in without asking you.

[^tools]: The tools are listed in the closed blocks at the foot of this page. With no account connected, a sign-in Google stopped accepting, Google out of reach, or the service's permission not granted, each refuses with the line's own reason, and nothing is sent to Google. Besides an agent's calls, olai calls Google by itself only for the alert on new mail and, with **Now** on and an agent picked, for the Now page's lists.

[^mail]: A search is passed to Gmail as written, such as `from:bob@olai.example.com is:unread`. Each body, a thread's or a draft's, is cut at 64 KiB, with a notice where it was cut. A saved attachment goes to a temporary directory of the plugin, outside your notes, and is removed when the plugin stops. olai saves only an attachment a thread read has shown, and at most 50 MB. It stops a save that takes over five minutes to arrive.

[^filing]: Archiving, labels, read and unread, and restoring from Trash happen at once, and a restore puts the thread back in the inbox. A thread goes to Trash at once. A label is made, renamed or recoloured only when you ask, and mail keeps a renamed label. One call can change up to 50 threads, after a preview. A draft waits in Gmail for you to send: olai cannot send mail, and nothing deletes mail for good.

[^drive]: An agent can search your files with Google's own query, such as `title contains 'cabinets'`, list the recent ones, read a file or a Google document, and download a file. Nothing changes in Drive. Text is cut at 256 KiB, with a notice where it was cut. A download goes where saved attachments go, at most 50 MB, and is stopped after five minutes on the way. Google leaves out, and refuses, a file under rights management or encrypted on your side.

[^writes]: An event is added, changed or deleted at once, with guests or without, and an invitation answered. A change you did not want shows in the conversation and in Google Calendar, and olai cannot undo it. Who is mailed is the call's `notify`: `ALL`, `EXTERNAL_ONLY` or `NONE`. Left out, every guest is mailed, but only outside guests about your answer to an invitation.

[^story]: Reading an event shows its title and when it starts, such as `measure the kitchen · 2026-08-12 09:00`. The inbox shows how many threads it read, such as `4 threads in INBOX`, and a saved attachment its name and size, such as `quote.pdf · 54 bytes`. A refused call shows the refusal's own sentence.

[^alert]: The switch stands in the conversation's own strip of switches while Mail is on, and starts off. While any conversation has it on, olai looks at your inbox every two minutes, the `poll` setting of the `google` plugin, such as `30s` or `1h`. The first look only notes the newest mail. After that, new mail arrives in the conversation as one message listing up to 50 threads. With no account connected, the conversation is told so once.

[^services]: The switches, **Calendar**, **Mail** and **Drive**, are under **Google** in the preferences, and all start on. They are the `calendar`, `mail` and `drive` settings of the `google` plugin, kept in `_olai/Settings.olai` for everyone using this directory, beside **Now** and `poll`.

[^switchoff]: A service switched off gives agents none of its tools, and olai stops asking Google for its permission. Changing a switch restarts the plugin, which reconnects from the stored sign-in without asking you. When a service is on but Google did not grant its permission, the line names the service; press **Reconnect** and tick it.

[^now]: The **Now** switch, under **Google** in the preferences (the `google` plugin's `now` setting), starts off. **Mail** is your 20 newest unread inbox threads with subject, sender and time, each opening in Gmail. **Calendar** is your primary calendar from today through six more days, and marks an invitation you have not answered with who sent it. Each list needs its service on. olai asks Google afresh at each read.

[^nowagent]: Only the agent that updates the Now page is handed these lists. A mail or an event shows on the page only where it puts one, and the rest is a count under **Also waiting** ([the Now page](dashboard.md)). With no agent picked, olai asks Google nothing for the page. **Also waiting** opens Gmail or Google Calendar at an address naming no account, which with two accounts in one browser can open the other's.

[^nowlast]: When Google cannot be reached or refuses a look, the lines read earlier that day stay, under one notice line such as `olai could not read your mail just now, and tries again by itself. What is listed is from 09:41.`

[^nowchange]: After an agent changes a mail or an event through olai, olai asks Google about that list once, at once. Google's own search can go on listing an archived mail for a while, until the next look, within two minutes, or **Refresh**.

[^nowunread]: When olai cannot read part of Google's answer, **Mail** says so in a notice line. The line counts the unread mails olai could not read, says it could not read the answer at all, or says unread mail is in Gmail that olai did not read. A quiet line counts the mails Google's own filters held back, such as spam. The first two also leave one warning in the service's log, in Google's names and counts, never a mail.

[^nowlog]: Each look leaves one line in the service's log: how it ended, how long it took, its calls to Google, and how many mails, events and lines it found, never a mail's words.

[^nowtext]: The agent that updates the Now page is handed each mail's sender, subject, date and Google's short preview, and each event's organizer, guests, place and description, at most 1,000 characters of each. Anyone who can mail or invite you can try to steer that agent; [the Now page](dashboard.md) says what it may change, and that nothing leaves.

[^asks]: Google's question never reaches you. By default Google asks before a change reaching other people, and before every delete. It also asks before reading an event or mail somebody outside your organization owns. olai sends **Always allow this tool** where Google offers it, and Google then stops asking about that tool for your OAuth client. Otherwise it sends **Allow once**. Each answer leaves one log line with Google's tool and choice. A blocked call is refused, in Google's words.

[^unasked]: Nothing asks you about these now. An agent's call can invite a guest, who is mailed, add a video link or a repeat, and change or delete an event that has guests. It can move a thread to Trash or restore one, make, rename or recolour a label, and read mail or an event somebody outside your organization owns.

[^unasked2]: The agent that updates the Now page may open outside mail like any other; [the Now page](dashboard.md) says what it may change. A change you did not want shows in the conversation and in Google, and olai cannot undo it; `google_mail_untrash` restores a thread from Trash.

[^refused]: When Google refuses a service outright, such as an MCP API not enabled in your project, the `google` line names the service and shows Google's own message, such as `Calendar MCP API has not been used in project olai-example before or it is disabled`, and moves under **Needs attention**. The agent's call is refused with the same words. The message goes once a call to that service goes through, or the connection changes. A passing failure, such as a rate limit, refuses that one call and leaves the line as it was.

[^retry]: A brief outage at Google or on the network keeps your connection, and so does a request Google leaves unanswered for thirty seconds: olai retries by itself after thirty seconds, doubling the wait up to ten minutes. While the old token is still valid the line stays connected and says what it is retrying.

[^reconnect]: Google's own reason is shown, most often `invalid_grant`: the permission was withdrawn, or lapsed. A client made under **Google Auth Platform → Clients** for an **External** app in **Testing** loses its sign-in seven days after you approve; a personal mode client does not. A permission you left unticked is named on the line. Press **Reconnect** and approve again.

[^disconnect]: Pressing **Disconnect** asks Google to revoke the sign-in and forgets it in olai, even when Google cannot be reached. It also removes the saved attachments and downloads, the mailbox's labels olai had read, and what the Now page's lists last read. Connecting another account does the same.

[^repeats]: `repeat` takes lines such as `RRULE:FREQ=WEEKLY;COUNT=4`. Google's pages do not say whether an agent's later change or delete of a repeating event reaches one day or the whole series, so change or delete one in Google Calendar.

<details>
<summary>Enable the eight APIs with one command</summary>

Replace `PROJECT_ID` with your Google Cloud project's id:

```
gcloud services enable calendarmcp.googleapis.com gmailmcp.googleapis.com drivemcp.googleapis.com docsmcp.googleapis.com calendar-json.googleapis.com gmail.googleapis.com drive.googleapis.com docs.googleapis.com --project=PROJECT_ID
```

</details>

<details>
<summary>The Calendar tools, and what each takes</summary>

| Tool | What it does | What it takes |
| --- | --- | --- |
| `google_calendar_list` | lists your calendars, each with its id | nothing |
| `google_calendar_events` | lists one calendar's events | `calendar`, `start`, `end`, `zone`, `text`, `order`, `max` (at most 50), `page` |
| `google_calendar_event` | reads one event | `calendar`, `event` |
| `google_calendar_search` | searches your primary calendar by words | `text`, `max` (at most 50), `page` |
| `google_calendar_suggest` | finds times when your guests are free | `guests`, `start`, `end`, `zone`, `minutes`, `fromHour`, `toHour`, `skipWeekends`, `max` (at most 20) |
| `google_calendar_create` | adds an event | `calendar`, `title`, `start`, `end`, `allDay`, `zone`, `place`, `text`, `guests`, `notify`, `meet`, `repeat` |
| `google_calendar_update` | changes only the fields given | `calendar`, `event`, the same fields but `guests` and `repeat`, `addGuests`, `removeGuests`, `notify`, `meet` |
| `google_calendar_delete` | deletes an event | `calendar`, `event`, `notify` |
| `google_calendar_respond` | answers an invitation | `calendar`, `event`, `answer` (`accepted`, `tentative` or `declined`), `comment`, `notify` |

Times are your local time with no offset, such as `2026-08-12T10:00:00`; a time zone you name goes in `zone`, such as `Europe/Zurich`. `calendar` is a calendar's id from `google_calendar_list`, and your primary calendar when left out. A new event may carry a video link (`meet`) or a repeat (`repeat`).[^repeats] Nothing else outside this table reaches Google: attachments, reminders, visibility, colours and guest permissions are refused.

</details>

<details>
<summary>The Mail tools, and what each takes</summary>

| Tool | What it does | What it takes |
| --- | --- | --- |
| `google_mail_inbox` | lists the threads in your inbox | `unread`, `max` (at most 50), `page` |
| `google_mail_search` | searches your mail with Gmail's query | `query`, `includeTrash`, `max` (at most 50), `page` |
| `google_mail_drafts` | lists the drafts waiting in Gmail | `query`, `max` (at most 50), `page` |
| `google_mail_thread` | reads a thread's messages and the attachments they list | `thread` |
| `google_mail_attachment` | saves one attachment to a file and answers its path | `message`, `attachment`, `filename` |
| `google_mail_archive` | takes a thread out of the inbox | `thread` |
| `google_mail_trash` | moves a thread to Trash | `thread` |
| `google_mail_untrash` | restores a thread from Trash to the inbox | `thread` |
| `google_mail_label` | adds or removes existing labels on a thread or one message | `thread` or `message`, `add`, `remove` |
| `google_mail_labels` | lists your labels | nothing |
| `google_mail_label_create` | makes a label, and its parent labels for a `/` name | `name` |
| `google_mail_label_update` | renames or recolours a label you made | `label`, `name`, `colour` |
| `google_mail_read` | marks a thread read or unread | `thread`, `read` |
| `google_mail_bulk` | archives, restores, marks or labels up to 50 threads, previewing a query first | `action`, `threads` or `query`, `includeTrash`, `max`, `confirm`, `add`, `remove` |
| `google_mail_draft` | writes a draft, new or a reply to one message | `to`, `cc`, `bcc`, `subject`, `body`, `reply`, `attachments` |
| `google_mail_draft_update` | changes a draft; attachments must be given again | `draft`, the same fields but `reply` |

Labels go by the names Gmail shows or by their id; the system ones are `INBOX`, `UNREAD`, `STARRED` and `IMPORTANT`, in any case. Gmail's `TRASH`, `SPAM`, `DRAFT` and `SENT` are refused, and a missing label refuses the write; make it with `google_mail_label_create`.

Adding `STARRED` stars a thread, and adding `INBOX` returns an archived one to the inbox. `colour` is one of `black`, `dark_gray`, `gray`, `light_gray`, `white`, `red`, `orange`, `yellow`, `green`, `mint`, `teal`, `blue`, `purple`, `pink`, `dark_red`, `dark_orange`, `dark_green`, `dark_blue`, `dark_purple`, `dark_pink` or `brown`.

`thread` comes from the inbox or a search, and `message` and `attachment` from a thread read. Recipients are plain addresses, such as `bob@olai.example.com`, and the text is plain, never HTML. A reply goes to the message's sender unless `to` says otherwise. Attachments are absolute paths, at most 10 and 25 MB.

Saving an attachment is the one call olai makes to Gmail's own API rather than to Google's tool server. The tool server lists a message's attachments but has no tool that hands over their contents, and Google's own note points to Gmail's API for them. The call uses the same sign-in and the same permission, and is refused before it is made unless a thread read has shown that attachment.

</details>

<details>
<summary>The Drive and Docs tools, and what each takes</summary>

| Tool | What it does | What it takes |
| --- | --- | --- |
| `google_drive_search` | searches your files with Google's query | `query`, `max` (at most 50), `page` |
| `google_drive_recent` | lists the files used most recently | `max` (at most 50), `page` |
| `google_drive_read` | reads one file as text | `file` |
| `google_drive_file` | reads one file's details | `file` |
| `google_drive_download` | saves one file and answers its path | `file`, `as`, `filename` |
| `google_docs_read` | reads a Google document's text and structure | `document` |

`file` and `document` are a file's id from a search or the recent list. A Google document, sheet or presentation is downloaded as text unless `as` names a type, such as `application/pdf`.

</details>

<details>
<summary>What olai keeps, the daily limit, and the variable for tests</summary>

| Kept | Where |
| --- | --- |
| the refresh token, your address, the permissions granted, when you connected, and the newest mail the alert has seen | one record in olai's state directory, never in your notes |
| saved attachments and downloads | a temporary directory of the plugin, emptied on **Disconnect** and removed when it stops |
| the access token | in memory only, refreshed five minutes before it expires |
| the last lines the Now page's **Mail** and **Calendar** read, and when | in memory only, forgotten on **Disconnect** and when the plugin stops. What Now's agent was sent or read stays in the Now chat's history |

Google answers up to 5,000 calls a day for each of Calendar, Gmail, Drive and Docs, counted for your OAuth client's project, at no charge; past that it slows calls down until the next day. Some tools count as more than one call. The alert's look at your inbox is one call, 720 a day at the default two minutes.

Each Now list's look is one call, before every update and about every two minutes while an agent is picked.

`OLAI_GOOGLE_ENDPOINT` moves every Google address to one loopback origin, which is how olai's own tests reach a pretend Google. It is unset in every deployment, and anything but a loopback origin is refused with a sentence on the line, because the client secret and your tokens go wherever it points.

</details>
