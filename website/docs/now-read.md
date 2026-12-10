# What `olai surface now read` prints

`olai surface now read` prints the Now page as one JSON value, for a status bar or a script to draw.

## The value

| Entry | What it holds |
| --- | --- |
| [Every top-level field](#every-top-level-field) | The page, the agent line, the lines and the lists. |

<details>
<summary>Every top-level field</summary>

### Every top-level field

| Field | What it holds |
| --- | --- |
| `version` | `5`. It moves when a field is removed or changes meaning, never when one is added. |
| `revision` | A number that changes when any other field does, a new day included, and at no other time. |
| `today` | The day the page is drawn for, `YYYY-MM-DD`. |
| `asOf` | The oldest time a list on the page was read, or `null`. |
| `agent` | The name of the agent that updates the page, or `null`. |
| `state` | The line under the heading: `no-agent`, `pick`, `reading`, `updating`, `failed` or `updated`. |
| `updating` | The update running now: its `at` and `count`, or `null`. |
| `updated` | The last accepted update: its `at` and `count`, or `null`. |
| `failed` | The last failure: its `at` and `said`, or `null`. |
| `every` | The `every` setting as written, such as `15m`. |
| `paused` | `true` when no Now page was opened for a day, so the timer starts no update. |
| `headline` | The page's one sentence, or `null`. |
| `count` | How many lines `needsYou` holds. |
| `needsYou` | The lines the widgets place, once, in page order: `id`, `label`, `detail?`, `source`, `href?`, `tone?`, `at?`, `trail?`, `data?`. |
| `widgets` | The page's widgets, as it draws them. |
| `waiting` | Per list, the lines no widget shows: `key`, `source`, `href?`, `waiting`, `new`, `said`. |
| `parts` | Each list that draws a part of its own on the page. |
| `nothing` | `true` when the page says `Nothing needs you right now.` |

</details>

## The page it draws

| Entry | What it holds |
| --- | --- |
| [A widget](#a-widget) | Its kind, its width, where it stands, and the value it draws. |
| [Headline](#headline), [day](#day), [focus](#focus), [list](#list), [timeline](#timeline), [tally](#tally) | Each kind's `view`. |
| [The line of time](#the-line-of-time) | The days, the bands, the silences and the rows. |
| [A list's part](#a-lists-part) | The Agenda's own value, and what `parts` holds. |

<details>
<summary>A widget</summary>

### A widget

| Field | What it holds |
| --- | --- |
| `kind` | The widget's kind, which is also its tool's name. |
| `width` | `full` or `half`. |
| `seat` | `top`, `main` or `side`: where the board puts it. |
| `row` | Which row of the main column, from 0. Absent off the main column. |
| `view` | The kind's own value, in the tables below. |
| `placed` | Each line it puts on the page: its `id` and the agent's `why`, where it gave one. |

A line is in `needsYou` once, in page order, with no `why`: each widget's reasons sit with that widget. A line dealt with leaves its widget, and a widget with no line left is absent. A reader skips a `kind` it does not know.

</details>

<details>
<summary>Each kind's view</summary>

### Headline

| Field | What it holds |
| --- | --- |
| `text` | The agent's sentence or two. |

### Day

| Field | What it holds |
| --- | --- |
| `today`, `title` | The day, and the heading `Today`. |
| `from`, `to` | The first and the last hour of the strip. |
| `hours` | Every second hour from `from`: its `label` and its `at`, from 0 to 1 along the strip. |
| `tag` | How much of the strip a pin's tag covers at most, as a share. |
| `chips` | Lines with no clock time today, each with its `item` and `late` where it is late. |
| `pins` | Lines with a clock time today, in time order: `item`, `time`, `at`, `flip`, `lane`. |
| `lanes` | How many heights the pins use, at least one. |

You place now on the strip at `(minutes since from:00) / ((to - from) * 60)`, only when `today` is the day the reader is on and the value is between 0 and 1. A pin's `at` is the same arithmetic.

### Focus

| Field | What it holds |
| --- | --- |
| `item`, `why` | The line drawn large and the agent's reason. |
| `cap` | `First` or `Then`, from which of its kind this is. |

### List

| Field | What it holds |
| --- | --- |
| `title` | The box's heading, where the agent gave one. |
| `lines` | Each `item` and the agent's `why`, where it gave one. |

### Timeline

| Field | What it holds |
| --- | --- |
| `title` | The heading, where the agent gave one. |
| `today` | The day the line is read from. |
| `line` | The line of time, in the entry below. |

### Tally

| Field | What it holds |
| --- | --- |
| `tiles` | Each tile's `count` and `caption`, and `tone`, which is `alarm` when its lines are all late. |

</details>

<details>
<summary>The line of time</summary>

### The line of time

`line.rungs` holds one entry per day, in time order. A rung holds:

| Field | What it holds |
| --- | --- |
| `date` | The day, `YYYY-MM-DD`. |
| `felt` | `standing` (`late`, `today` or `ahead`), `days`, `calendar`, `distance`, `fade` and `shade`. |
| `quiet` | The silence above the day: `days`, `label` where it is worth a word, and `space`. |
| `band` | `Earlier`, `Today` or `Later`, on the day that opens a run of days on one side of now. |
| `rows` | What the day draws, in order. |

A row is either `{ kind: "item", item, when, pill? }` for a line, or `{ kind: "now", when: "now" }` for the mark for now. On today the mark is already the first of `rows`, so a reader draws it rather than working out where it stands. `when` is the row's clock, else how far away its day feels, else nothing.

</details>

<details>
<summary>A list's part</summary>

### A list's part

`parts` holds one entry for each list that draws a part of its own on the page, such as the Agenda: its `key`, its `source`, its `href` where it has one, and its `view`. Such a list is not in `waiting`, as on the page. A list with nothing to say is absent.

The Agenda's `view` holds `said`, the folded line's words, and `line`, a line of time as above. A row's `item` may carry `trail`, the quiet line of ancestors, and `data`, facts written on the row.

</details>

## Reading it

- A link opens only where the page would make one. An address starting `/` opens inside olai, so put the server's address before it. An `https://` address opens a browser tab, and anything else is text.
- A line's time is the server machine's local time. A reader in another time zone works out now for itself, as the browser does.
- Reading the value starts no update and reads no list, so poll it on a timer and compare `revision`.
