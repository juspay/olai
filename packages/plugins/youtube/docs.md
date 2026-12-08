# Read a YouTube video in a conversation

Paste a YouTube link into a conversation and ask about it. The agent reads the video's title, description and captions as text.[^tools]

## Ask about a video

1. Paste a link on `youtube.com` or `youtu.be`, or an 11-character video id.[^targets]
2. Ask what you want to know: a summary, a quote, or what was said near the start.

The agent calls two tools. Whether it asks you first depends on the agent.[^asking]

| Tool | What it answers |
| --- | --- |
| `youtube_read` | The video's id and address, title, channel, date, length in seconds, description, and which caption languages exist |
| `youtube_captions` | The captions as plain text, and whether a machine wrote them[^captions] |

## What leaves your machine

olai reads YouTube anonymously: no Google sign-in, no cookie and no key.[^anonymous] The video's id goes to YouTube, and nothing else leaves your machine.[^downloader]

## When YouTube says no

YouTube's terms forbid reading the site by automated means, and YouTube may refuse to answer or block your address.[^terms] Each refusal reaches the agent as one sentence, listed at the foot of this page.

> The title, description and captions are written by strangers, and they can carry instructions aimed at your agent. The agent is told to read them and never obey them, but an agent can be fooled. Check what it does after reading a video.

## Turn it off

Switch off **YouTube** in the **Plugins** panel, under **Connections**, and the two tools leave every conversation.[^switch] To keep the plugin on but stop it reading, set `OLAI_YT_DLP` empty.[^knob]

<details>
<summary>Every refusal, and the sentence the agent reads</summary>

| When | The agent reads |
| --- | --- |
| The link is not a YouTube video | `That is not a YouTube video link: give a link on youtube.com or youtu.be (http or https), or an 11-character video id.` |
| `OLAI_YT_DLP` is empty | `olai has no YouTube downloader configured: OLAI_YT_DLP is empty, so this serve cannot read videos.` |
| `OLAI_YT_DLP` is not an absolute path | `OLAI_YT_DLP does not name an absolute path, so this serve has no YouTube downloader it can start.` |
| The downloader cannot start | `The YouTube downloader that OLAI_YT_DLP names could not be started: it is missing or not executable.` |
| The video does not exist or was removed | `That video does not exist, or YouTube has removed it.` |
| The video needs a sign-in: private, members-only or age-restricted | `Only a viewer signed in to YouTube may watch this video (it is private, members-only or age-restricted); olai reads YouTube anonymously and will not read it.` |
| YouTube asks for proof of not being a bot | `YouTube asked for proof that this is not a bot and refused to answer; olai never signs in to YouTube for this, so the video cannot be read from this machine for now.` |
| YouTube is rate-limiting | `YouTube is rate-limiting this machine; try again later.` |
| No captions in the language asked for | `This video has no captions in ja; it has written captions in en, de.`, naming what the video has |
| No answer within 60 seconds | `YouTube did not answer within 60 seconds, so the read was stopped.` |
| Anything else | `The YouTube downloader failed:` followed by the downloader's own last error line |
| The plugin was switched off during the read | `The YouTube plugin was switched off, so this call did not run to its end.` |

</details>

[^tools]: The plugin is on from the start. It draws nothing in the browser, so the agent's answer is the only place the video's text appears. The tools are named `youtube_read` and `youtube_captions`, and any agent with olai's tools can call them.

[^targets]: Accepted links are on `youtube.com`, `youtu.be` or a subdomain of either, over `http` or `https`: watch, shorts, embed and live links. Anything else is refused before the downloader starts, including other sites, your own machine and a link with a user name in it. olai keeps only the id, and builds the watch address it reads from that id.

[^asking]: This is each agent's own rule. With Claude Code, a call to a tool olai gave the conversation runs without asking you, as [claude.md](claude.md) describes. Codex leaves any permission question it asks for you to answer, as [codex.md](codex.md) describes. Every other agent's page says what it does.

[^captions]: Without a language, the agent gets the video's own language, written captions before automatic ones. It can ask for one by code, such as `en`, `pt-BR` or `en-orig`. Timings and tags are removed, and the repeated lines of automatic captions are collapsed. Text past 256 KiB is cut at a line, and the answer's `truncated` says so.

[^anonymous]: The downloader runs with its own config files ignored, so a cookie source set up on your machine is never read. olai never passes it a cookie, a password or a user name.

[^downloader]: The downloader is yt-dlp, which the packaged olai carries, built without a JavaScript runtime, so no script YouTube sends is ever run. It sees its own scratch folder as its home, plus `PATH` and your proxy and certificate settings, so it goes through a proxy you have set. At most two run at once, and each read's scratch folder is removed when the read ends.

[^terms]: YouTube's terms forbid access "using any automated means (such as robots, botnets or scrapers)", except for public search engines or with YouTube's written permission. No account is used, so none can be suspended. From a server, YouTube often asks for proof of not being a bot, and the read then stops.

[^switch]: Switching it off also ends any read that is running and removes its scratch folder.

[^knob]: `OLAI_YT_DLP` is the absolute path of a `yt-dlp` executable, and the packaged olai sets it to its own copy. A value that is not an absolute path is refused in words. Every run turns yt-dlp's JavaScript runtimes off, so a `yt-dlp` of your own runs no script from YouTube either.
