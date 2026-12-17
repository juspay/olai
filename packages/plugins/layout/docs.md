# Layout

The `layout` plugin draws the frame around every page: the top bar, the list column, the pages in the middle, and a phone's bar of buttons.[^seats]

## The header

| On a desktop, left to right | Drawn by |
| --- | --- |
| `olai` and this server's name | layout |
| **Now**, **Files** and **Chats** | layout |
| **Search**, which opens the palette | [search.md](search.md) |
| the health dot | layout |
| who is signed in | [identity.md](identity.md) |

A phone keeps the search door and who is signed in, and draws the status dot beside them. The `centre` face is drawn on a phone too, in the bar.[^phone]

## The health dot

One dot is always drawn, green, amber or red: the worst colour among the connection and every report a plugin makes.[^name] Clicking the dot opens a list of those reports, worst first.[^rows][^votes] The connection has a line of its own.[^connection] At its foot are **Preferences** ([preferences.md](preferences.md)) and **Plugins**, which opens the plugins panel ([plugin-inspector.md](plugin-inspector.md)).[^foot]

## The list column

On a desktop, a 14rem column stands beside a page of a place with a list: the **Files** or **Chats** list. It is absent on **Now**; on `/files` and `/chats` the list is the page.[^list]

The header is the only band above a page on a desktop.[^narrow] In a split, each pane has one quiet line with its page's name, and the pane you are in has an accent line along its top.[^pane][^inset]

## The bar of buttons on a phone

On a phone, while any plugin has added a button, a bar named **Main** is fixed to the bottom of the screen.[^thumb][^nobar]

| Button | Added by |
| --- | --- |
| **Now**, **Files**, **Chats** | layout |
| Capture | [capture.md](capture.md) |

## When a page breaks

A page that fails while being drawn shows **Something went wrong on this page**, with `Your files are safe. Reload to try again.`[^fault]

[^seats]: The header runs across the top of the window, the list column down the left of a page, and the bar of buttons along the bottom of a phone's screen. The layout plugin decides how much room each gets, and leaves a place in each for another plugin to fill. Which places there are, and what layout tells the plugins filling them, are in the closed block at the foot of this page.

[^phone]: A phone draws no list column. Its header holds the search door, the health dot and who is signed in, and no menu button. News about the connection and news from git appear as banners under the header, and only when there is news.

    Choosing **Preferences** or **Plugins** from the dot's list opens that panel under the dot on every width.

[^name]: A screen reader reads the dot as `Status: all good`, or as `Status: ` followed by each piece of news in the words of the plugin that reported it, joined by ` · `, alarms first.

[^rows]: A plugin's report is a line in the same list: git's Commit line, [kolu.md](kolu.md), [odu.md](odu.md), [google.md](google.md), [xyne-spaces.md](xyne-spaces.md). Lines stand worst first: alarms, then notices, then healthy, then quiet. Within one colour the connection comes first and the rest follow the order their plugins started in. The order updates as you watch, so a line whose colour changes moves, and `Tab` walks the lines in the order you see.

[^votes]: Switching a plugin off takes its line away, and takes its colour out of the count for the dot, in the same step; an open list redraws without it. So a dot that is not green always has a line of exactly its colour under it.

[^connection]: The connection line says `Connected` while the page is reading from the server, `Connecting…` while the first connection is still being made, and `Reconnecting…` when the connection dropped and is being retried. `Partly connected` means the connection is up but some plugins have stopped receiving updates, and the line names them. `The server restarted` is followed by `Reload the page to keep working.` While a plugin is switched on or off, a card over the page says `Updating plugins…`, and keys and clicks wait until it is done.

[^foot]: The last line above the foot is quiet and does not affect the dot's colour: `Running for 2h`, with `Running since <instant>` in its tip and in what a screen reader reads. Choosing **Preferences** or **Plugins** closes the list and opens that panel under the dot. `Escape` closes the panel and puts the keyboard focus back on the dot.

[^list]: The list column does not resize. The command **Go to Files** and the words in the header reach the lists without a list column.

[^narrow]: On a phone there are no columns: one pane is on screen at a time, and a split is a strip of tabs pinned under the header while the page scrolls. The tab in front looks like a desktop tab, on the page's own paper. So a conversation in one tab and the document it is about in the next are always one tap apart ([chat.md](chat.md)).

[^pane]: A pane's line shows a document's name without its suffix, such as `garden`, or the page's label where it has no file name, in ink for the pane you are in. Its close button, named `Close garden`, is drawn when you point at the pane or reach it with `Tab`, and always on a touch screen. The narrow strip a collapsed pane leaves behind is named `Expand garden`, and wears the same accent line when it is the pane you are in.

[^inset]: Pages start their first line on the same edge: `1rem` in on a phone, and on a wider screen `2.5rem` at the sides and `2rem` at the top. Walking from an outline to a day, the Agenda, the Trash or a document does not move the first line sideways. A plugin's own page keeps its narrower centred column and takes the same top. A conversation keeps its own head and inset.

[^thumb]: Each button is an icon above a word, a finger's height, lit in the accent colour while you are on its page, with room for one badge at the icon's top corner. Every page leaves room under its last line, and under a composer fixed to the bottom, so nothing is hidden behind the bar. A desktop draws no such bar: the three words and the command palette are how you reach those pages there.

[^nobar]: The bar of buttons is left off while a page that asks for that is in front, and a chat's own page asks. It is left off too while a finger types in a field, because the keyboard is up. The space every page keeps for the bar goes with it, and both come back ([the chat on a phone](../chat-on-a-phone.md)).

[^fault]: The whole frame is drawn inside a fault boundary, which catches an error instead of letting it blank the window. The page also offers a **Reload** button and a **Go home** link. The technical error text sits word for word inside a closed **Details** block, for you to copy into a bug report.

<details>
<summary>The places other plugins can fill, and what layout tells them</summary>

| Place | Takes |
| --- | --- |
| `layout.rooms` | a place: its id, order, label, home, list, glyph and count; layout draws the header words and the phone's bar from them |
| `layout.tools` | a control, with its own order and desktop place: `header` (the top bar) or `health` (the foot of the health dot's list) |
| `layout.thumbs` | a button for the phone's bar: `{ order, body }`, drawn left to right by `order` |
| `layout.overlays` | something drawn over the page, such as the command palette |
| `layout.content-status` | a message about the whole page, and whether its content is ready |
| `app.header` | a place in the top bar (`place: "lead"`, or `"centre"` between the three words and the status dot) or a reading in the health dot's list (`place: "cluster"`), with `status` of `tone`, `label` and `detail` |
| `app.banner` | a banner under the header |
| `app.viewer` | one occupant: who is signed in |
| `app.mount` | a provider wrapped around the frame |

`layout.shell` carries what the frame knows: the screen size, whether this is a thumb device, how to reveal a place's list, and a page's claim to hide the phone's bar. The claim ends when whatever drew the page lets it go. Name `layout.shell` on a component of your own. With no frame mounted, its readings answer as for a phone-width window, and its presses do nothing.

`layout.deployment` carries the name of this olai server and when it started; the header shows that name once the server has given it.

</details>

<details>
<summary>When layout is switched off</summary>

Both `ui-renderer` and `layout` have to be on for a page to be drawn at all ([ui-renderer.md](ui-renderer.md)). Switching `layout` off removes the frame and everything inside it, and the plugins that filled its places wait. Switch it back on by editing `_olai/Settings.olai`, or by restarting olai with the plugins you want, because the **Plugins** panel is itself drawn inside this frame ([settings.md](settings.md)).

When layout starts again it re-reads the stored preferences, including changes another tab made meanwhile, and asks the server again for the name of this olai server rather than reusing the last answer.

</details>
