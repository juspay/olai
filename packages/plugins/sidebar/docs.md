# Files

The `sidebar` plugin registers the **Files** place and draws its list and page at `/files`; the `files` plugin fills the list with the directory tree and the new and delete controls.[^holds]

Using the list day to day is [../getting-around.md](../getting-around.md).

## What the list shows

Top to bottom, on `/files` and beside a file's page:[^phone]

| Entry | Added by |
| --- | --- |
| Today, with the month under it | [journal.md](journal.md) |
| Inbox | [capture.md](capture.md) |
| **Files** groups (**Outlines**, **Documents**, **Folders**, **Other files**) and the `olai` group | [files.md](files.md) |
| **Plugins** | [vault-plugins.md](vault-plugins.md) |
| **Trash**, pinned under the scrolling list | [trash.md](trash.md) |

A press on an entry opens its page. On a desktop the list stands in a column beside a file's page; on `/files` it is the page itself.[^places]

## Headings

Every heading in the list is drawn the same way.[^case] Some headings carry a button.[^plus] A section with nothing in it either draws nothing or draws a line of its own.[^empty]

## How other plugins add to the list

A plugin that adds something asks for a named place, such as `foot`. **Trash** sits at the bottom because the trash plugin asked for `foot`.[^waiting] The named places are listed in the block at the foot of this page.

Switching `sidebar` off removes the Files list and `/files`, and leaves every other page as it is. It registers **Files** with the app frame ([layout.md](layout.md)).

[^holds]: The sidebar plugin has no files and no data of its own. Every entry, heading and section in the list comes from another plugin, and it decides where each one stands.

[^phone]: On a phone no list column is drawn. The phone's bar opens **Files**, and the list fills that page.

[^places]: Every link in the list goes to its page. A press replaces the pane with the caret, keeping any other panes beside it; `Alt` + click opens it in a pane to the right instead ([navigation.md](navigation.md)).

[^case]: How a heading is drawn: the words are written in sentence case and drawn as small, widely spaced capitals, so a test or a screen reader reads `Files`, not `FILES`.

[^plus]: The buttons on headings: the `+` beside **Files** opens the menu for making a new file, and the `+` beside **Plugins** opens the palette at New plugin. The plugin that owns a heading draws its button too, so both leave together when that plugin is switched off.

    These buttons, and the arrows beside **Today**, are drawn while the pointer is in the list or the keyboard is on them, and always on a touch screen.

[^empty]: An empty section: **Plugins** is always drawn, whatever the directory holds, with one entry reading **Ask for your first plugin…**, because a directory with no plugins is where somebody is looking for the way to make one ([vault-plugins.md](vault-plugins.md)).

[^waiting]: A plugin never asks for a pixel position or a place next to a named plugin. While the sidebar plugin or the layout plugin is switched off, what other plugins contribute to the list waits, and comes back when the list returns. Those plugins keep running and doing the rest of their work meanwhile.

<details>
<summary>Every place the Files list and its page offer</summary>

| Place | Takes |
| --- | --- |
| `sidebar.entry` | an entry placed `top` (the first entries in the list), `bottom` (after the sections placed `top`) or `foot` (pinned under the list) |
| `sidebar.section` | a heading in the plugin's own words and what sits under it, placed `top` (the default, above the files) or `bottom` (after the files) |
| `sidebar.regions` | a region of the list: `primary` or `files` |

</details>
