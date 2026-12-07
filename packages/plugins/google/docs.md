# Google

Connect a Google account to olai once, so the agents in your conversations can use it through Google's own tool servers.

## Make a Google OAuth client

Google needs an OAuth client of type **Web application**, marked **Use this client for an AI-powered agent**.[^client] Its redirect address is where you reach olai, followed by `/_olai/google/oauth`.[^redirect]

Put the client id and secret in olai's environment.[^env]

```
OLAI_GOOGLE_OAUTH_CLIENT=1234567890-abc.apps.googleusercontent.com
OLAI_GOOGLE_OAUTH_SECRET=GOCSPX-…
```

## Connect your account

1. Switch **Google** on in the **Plugins** panel.[^off]
2. Press **Connect Google** on the `google` line, now under **Needs attention**.[^button]
3. Choose your account in the Google tab and approve.[^grant]
4. Google sends you back. The line then reads `Connected as alice@olai.example.com`.[^connected]

| Health dot line | What it means |
| --- | --- |
| `Google alice@olai.example.com` | Connected. Hover for details. |
| `No Google account` | Connect one from the plugins panel. |
| `Google error` | The tip and the line say what needs attention. |

## What agents can do

An agent can read, search and change your calendar,[^tools] read, file and draft your mail,[^mail][^filing] and read your Drive.[^drive] olai asks you nothing before a change.[^writes] Each call leaves a line, such as `worktop quote · bob@olai.example.com · 1 message`.[^story] A conversation can switch on **Alert on new mail**.[^alert] Each service has its own switch in the preferences.[^services][^switchoff]

## When Google asks you first

Google may answer a call with a question for you instead. The agent is told to wait, and the `google` line moves under **Needs attention** with Google's message and one button per choice.[^asks] Choose one, and the agent's next identical call takes your answer to Google.[^carried]

## When something goes wrong

The `google` line in the **Plugins** panel says what happened. A brief outage heals itself.[^retry] When Google stops accepting the connection, or you left a permission unticked, the line says so and offers **Reconnect**.[^reconnect] **Disconnect** signs olai out.[^disconnect]

[^client]: Google's **personal mode** makes such a client on one page, for your own account, with no consent screen to fill in. Open **Personal mode onboarding** in the Google Cloud console, keep **Web application**, add the redirect address under **Authorized redirect URIs**, and check that **Use this client for an AI-powered agent** is selected. Google then shows the client ID and secret. A client without that mark gets only `invalid token` errors.

[^redirect]: The redirect address looks like `https://olai.example.com/_olai/google/oauth`. The `google` line in the **Plugins** panel shows the exact string once the plugin is on. olai completes the sign-in on its own server, so no JavaScript origin is needed.

[^env]: The two variables are `OLAI_GOOGLE_OAUTH_CLIENT`, the client id, and `OLAI_GOOGLE_OAUTH_SECRET`, the client secret. The panel shows only whether the secret is set, not its value. For the home-manager service that is the `environmentFile`; for `just serve`, export them in your shell first ([settings](../settings.md)).

[^off]: The plugin is off by default, because it needs those credentials. The plugins panel opens from the **Plugins** entry at the foot of the list that the header's health dot opens.

[^button]: The **Connect Google** button stands on the `google` line, with the redirect address to register above it. With either variable unset, the line names them and shows no button; set them and restart. Pressing the button opens Google in a new tab.

[^grant]: olai asks Google for your address (`openid email`) and for each service that is switched on: `calendar.events` and `calendar.calendarlist.readonly` for your calendar, `gmail.modify` for your mail, and `drive.readonly` for Drive and Docs. `gmail.modify` covers reading, labels, archiving, Trash and drafts, and does not cover deleting for good. One Google account per olai.

[^connected]: The connected line also shows the permissions Google granted and how long ago the access token was refreshed. Connecting asks Google for a token and nothing else. Switching the plugin off and on again reconnects from the stored sign-in without asking you.

[^tools]: The tools are listed in the closed blocks at the foot of this page. With no account connected, a sign-in Google stopped accepting, Google out of reach, or the service's permission not granted, each refuses with the line's own reason, and nothing is sent to Google. A call happens only when an agent makes one.

[^writes]: An event of your own with no guests is added or changed at once, and an invitation answered. Google asks you first when an event has or gains guests, and before every delete. A change you did not want shows in the conversation and in Google Calendar, and olai cannot undo it. Who is mailed is the call's `notify`: `ALL`, `EXTERNAL_ONLY` or `NONE`. Left out, every guest is mailed, but only outside guests about your answer to an invitation.

[^story]: Reading an event shows its title and when it starts, such as `measure the kitchen · 2026-08-12 09:00`. The inbox shows how many threads it read, such as `4 threads in INBOX`, and a saved attachment its name and size, such as `quote.pdf · 54 bytes`. A refused call shows the refusal's own sentence.

[^mail]: A search is passed to Gmail as written, such as `from:bob@olai.example.com is:unread`. Each body is cut at 64 KiB, with a notice where it was cut. A saved attachment goes to a temporary directory of the plugin, outside your notes, and is removed when the plugin stops. olai saves only an attachment a thread read has shown, and at most 50 MB.

[^filing]: Archiving, labels, read and unread, and restoring from Trash happen at once. Google asks you before each thread goes to Trash. A label must already exist; olai never makes one. One call can change up to 50 threads, after a preview the agent shows you. A draft waits in Gmail's drafts for you to send: olai cannot send mail, and nothing deletes mail for good.

[^drive]: An agent can search your files with Google's own query, such as `title contains 'cabinets'`, list the recent ones, read a file or a Google document, and download a file. Nothing changes in Drive. Text is cut at 256 KiB, with a notice where it was cut. A download goes where saved attachments go, at most 50 MB. Google leaves out, and refuses, a file under rights management or encrypted on your side.

[^alert]: The switch stands in the conversation's own strip of switches while Mail is on, and starts off. While any conversation has it on, olai looks at your inbox every two minutes, the `poll` setting of the `google` plugin, such as `30s` or `1h`. The first look only notes the newest mail. After that, new mail arrives in the conversation as one message listing up to 50 threads. With no account connected, the conversation is told so once.

[^services]: The switches, **Calendar**, **Mail** and **Drive**, are under **Google** in the preferences, and all start on. They are the `calendar`, `mail` and `drive` settings of the `google` plugin, kept in `_olai/Settings.olai` for everyone using this directory.

[^switchoff]: A service switched off gives agents none of its tools, and olai stops asking Google for its permission. Changing a switch restarts the plugin, which reconnects from the stored sign-in without asking you. When a service is on but Google did not grant its permission, the line names the service; press **Reconnect** and tick it.

[^asks]: Google decides when to ask, on its own servers. By default it asks before a change that reaches other people, before every delete, and before reading an event or mail that somebody outside your organization owns. A delete offers only **Allow once** and **Don't allow**. Google's message is drawn as text, never as a web page.

[^carried]: Each call Google asks about is its own question: two threads sent to Trash are two. Nothing reaches Google when you press a choice. After you choose, the line shows it with **Withdraw**, which takes it back before the agent uses it. **Dismiss** removes a question and sends nothing. **Don't allow** reaches the agent as Google's own sentence. Google keeps an **Always allow**, not olai. At most twenty wait at once, and they are forgotten when the plugin stops.

[^retry]: A brief outage at Google or on the network keeps your connection, and so does a request Google leaves unanswered for thirty seconds: olai retries by itself after thirty seconds, doubling the wait up to ten minutes. While the old token is still valid the line stays connected and says what it is retrying.

[^reconnect]: Google's own reason is shown, most often `invalid_grant`: the permission was withdrawn, or lapsed. Google may end a sign-in after seven days while your project counts as being in testing. A permission you left unticked is named on the line. Press **Reconnect** and approve again.

[^disconnect]: Pressing **Disconnect** asks Google to revoke the sign-in and forgets it in olai, even when Google cannot be reached. It also removes the questions waiting, the saved attachments and downloads, and the mailbox's labels olai had read. Connecting another account does the same.

<details>
<summary>The Calendar tools, and what each takes</summary>

| Tool | What it does | What it takes |
| --- | --- | --- |
| `google_calendar_list` | lists your calendars, each with its id | nothing |
| `google_calendar_events` | lists one calendar's events | `calendar`, `start`, `end`, `zone`, `text`, `order`, `max` (at most 50), `page` |
| `google_calendar_event` | reads one event | `calendar`, `event` |
| `google_calendar_search` | searches your primary calendar by words | `text`, `max` (at most 50), `page` |
| `google_calendar_create` | adds an event | `calendar`, `title`, `start`, `end`, `allDay`, `zone`, `place`, `text`, `guests`, `notify` |
| `google_calendar_update` | changes only the fields given | `calendar`, `event`, the same fields, `addGuests`, `removeGuests`, `notify` |
| `google_calendar_delete` | deletes an event | `calendar`, `event`, `notify` |
| `google_calendar_respond` | answers an invitation | `calendar`, `event`, `answer` (`accepted`, `tentative` or `declined`), `comment`, `notify` |

Times are your local time with no offset, such as `2026-08-12T10:00:00`; a time zone you name goes in `zone`, such as `Europe/Zurich`. `calendar` is a calendar's id from `google_calendar_list`, and your primary calendar when left out. Nothing outside this table reaches Google: repeats, attachments, video links, reminders, visibility, colours and guest permissions are refused.

</details>

<details>
<summary>The Mail tools, and what each takes</summary>

| Tool | What it does | What it takes |
| --- | --- | --- |
| `google_mail_inbox` | lists the threads in your inbox, newest first | `unread`, `max` (at most 50), `page` |
| `google_mail_search` | searches your mail with Gmail's query | `query`, `includeTrash`, `max` (at most 50), `page` |
| `google_mail_thread` | reads a thread's messages and the attachments they list | `thread` |
| `google_mail_attachment` | saves one attachment to a file and answers its path | `message`, `attachment`, `filename` |
| `google_mail_archive` | takes a thread out of the inbox | `thread` |
| `google_mail_trash` | moves a thread to Trash, after Google asks you | `thread` |
| `google_mail_untrash` | restores a thread from Trash | `thread` |
| `google_mail_label` | adds or removes existing labels | `thread`, `add`, `remove` |
| `google_mail_read` | marks a thread read or unread | `thread`, `read` |
| `google_mail_bulk` | archives, restores, marks or labels up to 50 threads, previewing a query first | `action`, `threads` or `query`, `includeTrash`, `max`, `confirm`, `add`, `remove` |
| `google_mail_draft` | writes a draft, new or a reply to one message | `to`, `cc`, `bcc`, `subject`, `body`, `reply`, `attachments` |
| `google_mail_draft_update` | changes a draft; attachments must be given again | `draft`, the same fields but `reply` |

Labels go by the names Gmail shows; the system ones are `INBOX`, `UNREAD`, `STARRED` and `IMPORTANT`. `thread` comes from the inbox or a search, and `message` and `attachment` from a thread read. Recipients are plain addresses, such as `bob@olai.example.com`, and the text is plain, never HTML. A reply goes to the message's sender unless `to` says otherwise. Attachments are absolute paths, at most 10 and 25 MB.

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
<summary>If you used olai's Mail plugin before</summary>

Gmail comes through this plugin. Connect once here with the Google client above: nothing else is installed, and olai reads no `OLAI_MAIL_*` variable. The tools are named `google_mail_…`. A few things work differently, because Google's tool server works differently:

- Recipients are plain addresses, with no display names, and a reply goes to the sender, since Google gives no Reply-To.
- A change to a draft keeps the fields it leaves out, except attachments, which must be given again.
- Google asks you before each thread goes to Trash, and many threads at once cannot go to Trash.
- **Alert on new mail** finds new mail by searching the inbox, and keeps its switch in each conversation's strip.

</details>

<details>
<summary>What olai keeps, the daily limit, and the variable for tests</summary>

| Kept | Where |
| --- | --- |
| the refresh token, your address, the permissions granted, when you connected, and the newest mail the alert has seen | one record in olai's state directory, never in your notes |
| saved attachments and downloads | a temporary directory of the plugin, emptied on **Disconnect** and removed when it stops |
| the access token | in memory only, refreshed five minutes before it expires |

Google answers up to 5,000 calls a day for each of Calendar, Gmail, Drive and Docs, counted for your OAuth client's project, at no charge; past that it slows calls down until the next day. Some tools count as more than one call. The alert's look at your inbox is one call, 720 a day at the default two minutes.

`OLAI_GOOGLE_ENDPOINT` moves every Google address to one loopback origin, which is how olai's own tests reach a pretend Google. It is unset in every deployment, and anything but a loopback origin is refused with a sentence on the line, because the client secret and your tokens go wherever it points.

</details>
