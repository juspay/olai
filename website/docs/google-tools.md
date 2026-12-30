# The Google tools an agent calls

Every tool the Google plugin gives an agent, by service, and what each takes. Connecting an account, the permissions and the switches are on [the Google page](plugins/google.md).

| Service | What its tools do | Switched off by |
| --- | --- | --- |
| Calendar | read, search, add, change and delete events, answer invitations, find free times | **Calendar** |
| Mail | read and search mail, file threads, manage labels, write drafts | **Mail** |
| Drive | search and read your files, and download one | **Drive** |
| Docs | read a document, comment on it, reply, resolve, and suggest edits | **Docs** |

## Calendar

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

## Mail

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

## Drive

<details>
<summary>The Drive tools, and what each takes</summary>

| Tool | What it does | What it takes |
| --- | --- | --- |
| `google_drive_search` | searches your files with Google's query | `query`, `max` (at most 50), `page` |
| `google_drive_recent` | lists the files used most recently | `max` (at most 50), `page` |
| `google_drive_read` | reads one file as text | `file` |
| `google_drive_file` | reads one file's details | `file` |
| `google_drive_download` | saves one file and answers its path | `file`, `as`, `filename` |

`file` is a file's id from a search or the recent list. A Google document, sheet or presentation is downloaded as text unless `as` names a type, such as `application/pdf`.

</details>

## Docs

<details>
<summary>The Docs tools, and what each takes</summary>

| Tool | What it does | What it takes |
| --- | --- | --- |
| `google_docs_read` | reads a Google document's text and structure | `document` |
| `google_docs_comments` | lists a document's open comments and suggested edits, with their replies | `document` |
| `google_docs_comment` | comments on a passage of a document | `document`, `passage`, `text` |
| `google_docs_reply` | replies to a comment or a suggested edit | `document`, `comment` or `suggestion`, `text` |
| `google_docs_resolve` | resolves a comment | `document`, `comment` |
| `google_docs_edit` | suggests replacing a passage, once or at every place it stands | `document`, `old`, `new`, `all` |

`document` is the document's file id, from a Drive search or the recent list. `comment` and `suggestion` are ids from `google_docs_comments`.

`passage` and `old` are copied exactly from the document, and must stand there once unless `all` is true. An empty `new` suggests deleting `old`. A comment or reply is at most 2,048 bytes. When the document changed after olai read it, Google refuses and nothing is written, and the agent calls again.

</details>

[^repeats]: `repeat` takes lines such as `RRULE:FREQ=WEEKLY;COUNT=4`. Google's pages do not say whether an agent's later change or delete of a repeating event reaches one day or the whole series, so change or delete one in Google Calendar.
