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
| `No Google account` | No account is connected. Connect one from the plugins panel. |
| `Google error` | Something needs attention. The tip and the line say what. |

## What an agent can do with your calendar

An agent in a conversation can list, read and search your calendar's events, and add, change or delete one.[^tools] olai asks you nothing before a change, and guests are mailed unless the agent says otherwise.[^writes] Each call leaves a line under it, such as `added · order the worktop · 2026-08-12 10:00`.[^story]

## When Google asks you first

Google may answer a call with a question for you instead. The agent is told to wait, and the `google` line moves under **Needs attention** with Google's message and one button per choice.[^asks] Choose one, and the agent's next identical call takes your answer to Google.[^carried]

## When something goes wrong

The `google` line in the **Plugins** panel says what happened. A brief outage heals itself.[^retry] When Google stops accepting the connection, or you left a permission unticked, the line says so and offers **Reconnect**.[^reconnect] **Disconnect** signs olai out.[^disconnect]

[^client]: Google's **personal mode** makes such a client on one page, for your own account, with no consent screen to fill in. Open **Personal mode onboarding** in the Google Cloud console, keep **Web application**, add the redirect address under **Authorized redirect URIs**, and check that **Use this client for an AI-powered agent** is selected. Google then shows the client ID and secret. A client without that mark gets only `invalid token` errors.

[^redirect]: The redirect address looks like `https://olai.example.com/_olai/google/oauth`. The `google` line in the **Plugins** panel shows the exact string once the plugin is on. olai completes the sign-in on its own server, so no JavaScript origin is needed.

[^env]: The two variables are `OLAI_GOOGLE_OAUTH_CLIENT`, the client id, and `OLAI_GOOGLE_OAUTH_SECRET`, the client secret. The panel shows only whether the secret is set, not its value. For the home-manager service that is the `environmentFile`; for `just serve`, export them in your shell first ([settings](../settings.md)).

[^off]: The plugin is off by default, because it needs those credentials. The plugins panel opens from the **Plugins** entry at the foot of the list that the header's health dot opens.

[^button]: The **Connect Google** button stands on the `google` line, with the redirect address to register above it. With either variable unset, the line names them and shows no button; set them and restart. Pressing the button opens Google in a new tab.

[^grant]: olai asks Google for your address (`openid email`) and for your calendar: `calendar.events` and `calendar.calendarlist.readonly`. One Google account per olai.

[^connected]: The connected line also shows the permissions Google granted and how long ago the access token was refreshed. Connecting asks Google for a token and nothing else. Switching the plugin off and on again reconnects from the stored sign-in without asking you.

[^tools]: The tools are listed in the closed block at the foot of this page. With no account connected, or the calendar permission not granted, each refuses with a sentence saying where to fix it, and nothing is sent to Google. A call happens only when an agent makes one.

[^writes]: An event of your own with no guests is added or changed at once. Google asks you first when an event has or gains guests, and before every delete. A change you did not want shows in the conversation and in Google Calendar, and olai cannot undo it. Who is mailed is the call's `notify`: `ALL`, `EXTERNAL_ONLY` or `NONE`, and every guest when left out.

[^story]: Reading an event shows its title and when it starts, such as `measure the kitchen · 2026-08-12 09:00`. A refused call shows the refusal's own sentence.

[^asks]: Google decides when to ask, on its own servers. By default it asks before a change that reaches other people, before every delete, and before reading an event that somebody outside your organization owns. A delete offers only **Allow once** and **Don't allow**. Google's message is drawn as text, never as a web page.

[^carried]: Nothing reaches Google when you press a choice. After you choose, the line shows it with **Withdraw**, which takes it back before the agent uses it. **Don't allow** reaches the agent as Google's own sentence. An **Always allow** choice is kept by Google, not olai. At most twenty questions wait at once, and they are forgotten when the plugin stops.

[^retry]: A brief outage at Google or on the network keeps your connection: olai retries by itself after thirty seconds, doubling the wait up to ten minutes. While the old token is still valid the line stays connected and says what it is retrying.

[^reconnect]: Google's own reason is shown, most often `invalid_grant`: the permission was withdrawn, or lapsed. Google may end a sign-in after seven days while your project counts as being in testing. A permission you left unticked is named on the line. Press **Reconnect** and approve again.

[^disconnect]: Pressing **Disconnect** asks Google to revoke the sign-in and forgets it in olai. It is forgotten even when Google cannot be reached.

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

Times are your local time with no offset, such as `2026-08-12T10:00:00`; a time zone you name goes in `zone`, such as `Europe/Zurich`. `calendar` is a calendar's id from `google_calendar_list`, and your primary calendar when left out. Nothing outside this table reaches Google: repeats, attachments, video links, reminders, visibility, colours and guest permissions are refused.

</details>

<details>
<summary>What olai keeps, and the variable for tests</summary>

| Kept | Where |
| --- | --- |
| the refresh token, your address, the permissions granted, when you connected | one record in olai's state directory, never in your notes |
| the access token | in memory only, refreshed five minutes before it expires |

`OLAI_GOOGLE_ENDPOINT` moves every Google address to one loopback origin, which is how olai's own tests reach a pretend Google. It is unset in every deployment, and anything but a loopback origin is refused with a sentence on the line, because the client secret and your tokens go wherever it points.

</details>
