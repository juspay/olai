# What `olai surface now read` prints

`olai surface now read` prints the Now page as one JSON value, for a status bar or a script to draw.

```sh
olai surface now read
olai surface now read --url http://127.0.0.1:7714
```

One answer, shortened to one widget and one count:

```json
{
  "version": 5,
  "today": "2026-08-12",
  "agent": "Claude Code",
  "state": "updated",
  "headline": "The worktop quote came in this morning.",
  "needsYou": [
    { "id": "journal:worktop", "label": "order the worktop", "source": "Agenda", "at": "2026-08-09" }
  ],
  "widgets": [
    {
      "kind": "headline", "width": "full", "seat": "main", "row": 0, "placed": [],
      "view": { "text": "The worktop quote came in this morning." }
    }
  ],
  "waiting": [{ "key": "post", "source": "Post", "waiting": 2, "new": 0, "said": "2 waiting" }]
}
```

## The value

| Entry | What it holds |
| --- | --- |
| [Every top-level field](#every-top-level-field) | The page, the agent line, the lines and the lists. |
| [The line's state](#the-lines-state) | What the page says under the heading, in each of six states. |
| [Waiting](#waiting) | The lines each list has that no widget shows. |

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
| `state` | The line under the heading, in the entry below. |
| `updating` | The update running now: its `at` and `count`, or `null`. |
| `updated` | The last accepted update: its `at` and `count`, or `null`. |
| `failed` | The last failure: its `at` and `said`, or `null`. |
| `every` | The `every` setting as written, such as `15m`. |
| `paused` | `true` when no Now page was opened for a day, so the timer starts no update. |
| `headline` | The page's one sentence, or `null`. |
| `count` | How many lines `needsYou` holds. |
| `needsYou` | The lines the widgets place, once in page order, each a line as below. No `trail` and no `data`. |
| `widgets` | The page's widgets, as it draws them. |
| `waiting` | Per list, the lines no widget shows, in the entry below. |
| `parts` | Each list that draws a part of its own on the page, such as the Agenda. |
| `nothing` | `true` when the page says `Nothing needs you right now.` |

</details>

<details>
<summary>The line's state</summary>

### The line's state

| State | The page's own words |
| --- | --- |
| `no-agent` | `No agent is set up` |
| `pick` | `Pick an agent for this page` |
| `reading` | `Reading your lists…` |
| `updating` | `Working… reading 11 items`, where 11 is `updating.count` |
| `failed` | `Could not update at 09:18.` followed by `failed.said` |
| `updated` | `Updated 3 min ago · 11 items`, from `updated`, or `Not updated yet` while `updated` is `null` |

</details>

<details>
<summary>Waiting</summary>

### Waiting

`waiting` holds one entry per list with lines no widget shows: `key`, `source`, `href` where it has one, `waiting` (lines the last update knew), `new` (lines it did not), and `said`, the page's own words such as `17 waiting, 3 new`. A line only coming up is in no count, and a list with a part is not here.

</details>

## The page it draws

| Entry | What it holds |
| --- | --- |
| [A line](#a-line) | One thing to do, as every widget and the Agenda draw it. |
| [A widget](#a-widget) | Its kind, its width, where it stands, and the value it draws. |
| [Headline](#headline), [day](#day), [focus](#focus), [list](#list), [timeline](#timeline), [tally](#tally) | Each kind's `view`. |
| [The line of time](#the-line-of-time) | The days, the bands, the silences and the rows. |
| [A list's part](#a-lists-part) | The Agenda's own value, and what `parts` holds. |

<details>
<summary>A line</summary>

### A line

An `item` stands for one thing to do. `needsYou`, a widget's `view` and a part's rows all hold lines of this shape.

| Field | What it holds |
| --- | --- |
| `id` | `<list>:<id>`, the list's key and the line's own id joined by `:`. |
| `label` | Its words. |
| `detail` | The quieter words beside it, where its list gave any. |
| `source` | The list's heading. |
| `href` | An address, only where the page would make a link. |
| `tone` | `alarm`, `notice` or `quiet`, where the line has one. |
| `at` | A day (`YYYY-MM-DD`), or a local time with its offset. |
| `trail` | The quiet line of ancestors; only on an Agenda row. |
| `data` | Facts written on the row; only on an Agenda row. |

A `needsYou` entry carries no `trail` and no `data`. An Agenda row's line carries both inside `parts`: `trail` is its ancestors' titles joined by ` › `, and `data` holds `testid` (`node`), `node-id`, `file`, `status` where it has one, and `blocked` where something is in its way.

</details>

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

A line is in `needsYou` once, in page order. Each widget's reasons sit with that widget's `placed` entry. A line dealt with leaves its widget, and a widget with no line left is absent. A reader skips a `kind` it does not know.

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
| `chips` | Lines with no clock time today, each with its `item`, and `late` where its day has gone, such as `3 days late`. |
| `pins` | Lines with a clock time today, in time order: `item`, `time` (`HH:MM`), `at` from 0 to 1, `flip` when its tag hangs left, `lane` from 0. |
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
| `felt.standing` | `late`, `today` or `ahead`. |
| `felt.days` | Whole days from today, negative behind; absent where the day names no calendar day. |
| `felt.calendar` | The day in words, such as `Wed, Aug 12`. |
| `felt.distance` | Such as `Today`, `Tomorrow`, `in 6 days`; absent where no day can be counted. |
| `felt.fade` | From 1 for a near day down to 0.5 for the furthest. |
| `felt.shade` | `alarm`, `accent`, `ink`, `muted` or `rule`. |
| `quiet.days` | Days since the day above. |
| `quiet.label` | Such as `two quiet weeks`; absent under a fortnight. |
| `quiet.space` | The room the wait takes, in rem. |
| `from` | The shade the line arrives wearing; absent at the top rung. |
| `band` | `Earlier`, `Today` or `Later`, on the day that opens a run; absent elsewhere. |
| `rows` | What the day draws, in order. |

A row is either `{ kind: "item", item, when, pill? }` for a line, or `{ kind: "now", when: "now" }` for the mark for now. On today the mark is already the first of `rows`, so a reader draws it rather than working out where it stands. `when` is the row's clock, else how far away its day feels, else nothing. `pill` is absent where the day has nothing to add.

A field that is not there is absent, not `null`. On the page, a day's heading in the Agenda opens that day's page at `/d/<date>`. The read gives the day as `date`; the reader builds the address.

</details>

<details>
<summary>A list's part</summary>

### A list's part

`parts` holds one entry for each list that draws a part of its own on the page: its `key`, its `source`, its `href` where it has one, and its `view`. Such a list is not in `waiting`, as on the page. A list with nothing to say is absent.

The Agenda's `view` holds `said`, the folded line's words, and `line`, a line of time as above. A row's `item` may carry `trail` and `data`, as a line's entry says. Each day's heading on the page opens that day's page, and the days stand under **Earlier**, **Today** and **Later**, as the line's `band` says.

</details>

## Reading it

- A link opens only where the page would make one. An address starting `/` opens inside olai, so put the server's address before it, such as `http://127.0.0.1:7714/house.olai#a1b2c3`. An `https://` address opens a browser tab, and anything else is text.
- A line's `at`, a pin's `time` and a row's `when` are the server machine's local time. Place now on the day strip with that machine's clock, not the reader's. `asOf` and the `at` of `updating`, `updated` and `failed` are instants written in UTC.
- `revision` changes when any field does, a new day included. Reading the value starts no update and reads no list, so poll it on a timer and compare `revision`.

## Changed names

<details>
<summary>Version 4 names, and where they are now</summary>

Version 5 removed these fields. A reader of version 4 must be updated.

| In version 4 | In version 5 |
| --- | --- |
| `updating` as `true` or `false` | `updating` holds the running update, or `null`; `state` is `updating` while it runs. |
| `updatedAt` | `updated.at`. |
| A line's `why` in `needsYou` | The placing widget's `placed` entry. |
| A widget's `items`, positions in `needsYou` | The widget's `view` and its `placed` ids. |
| A tile's `title` | The tile's `caption`. |
| `waiting`'s `count` | `waiting` and `new`, beside `said`. |

</details>
