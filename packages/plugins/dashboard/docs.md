# Now: the page olai opens on

The **Now** page is olai's front page: everything that is waiting on you, gathered from your other plugins onto one page.[^front]

## What the page shows

Each plugin that has something waiting hands in a list of lines, and Now draws one heading per list, in the plugins' own order.

| Part | What you see |
| --- | --- |
| a heading | the plugin's name for its list, such as **Agenda** |
| a line | a mark, the line's words and quieter words beside them |
| the last line | how many lines are left, which opens the whole list[^plain] |

With nothing waiting, the page says `Nothing needs you right now.`

## Open what a line points at

Click a line. An address inside olai opens in olai like any link, an `https://` address opens in a new browser tab, and a line with neither is plain text.[^marks]

## Reach Now, or switch it off

The sidebar's first entry is **Now**, and **Go home**, a new tab and closing the last tab all land on it.[^off]

[^front]: The front page is the page at `/`. Its tab reads `Now`. `/?q=…` still narrows the first outline and `/#<id>` still selects a row ([navigation.md](navigation.md)).

[^plain]: A list draws its first five lines. The last line is in the plugin's own words where it has some, such as `19 more unread in Gmail`, and otherwise counts what is left, such as `3 more`. Now reads at most fifty lines of each list.

[^marks]: The mark before a line: a filled dot for something late, a dot in the colour of a row marked **Doing** for something to notice, a ring for something quiet, and nothing for a line with no tone. A line has no buttons.

[^off]: Switch **Now** off in the **Plugins** panel and `/` is the first outline again, with no reload, and the sidebar entry goes. Switch it on and both come back.
