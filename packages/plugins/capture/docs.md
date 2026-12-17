# Capture

Capture writes one line into the inbox, where a new line waits until you file it, without leaving your page.[^inbox]

## Write a line into the inbox

1. Open the palette, which is what `Cmd` + `K` opens (`Ctrl` + `K` away from a Mac). The command for this reads **Capture to the Inbox**, with `+ a line` beside it.
2. Type `+`, a space, and the line.
3. Press `Enter`.

The palette stays open for the next line, so you can capture several lines in one visit. What you see:

| What you typed | What the palette says |
| --- | --- |
| `+` and nothing else | `Type a line after + to add it to the Inbox` |
| a line that landed | `Captured “line” to <file>`, naming the file it went to |
| a line olai refused | the reason, in the same place |

On a phone the bottom bar's **Capture** `+` opens the palette with `+ ` already typed.

## Capturing a typed line without the prefix

Typing a line with no `+` offers one **Capture to the Inbox: <the line>** row last under **Capture** once the search has answered; choosing it or pressing `Enter` on it captures the line.[^inbox] The palette also draws a row for a line with no `+`; while that row is offered, the matching prefix row is not.

## Where a captured line lands

A capture is a new top-level row of `_olai/Inbox.olai`, marked **To do**; if there is no inbox file, it creates one.[^undo] Deciding where it belongs is done afterwards, in the app.

## The Inbox entry in the Files list

The entry opens `_olai/Inbox.olai` and carries a count of what is waiting there.[^chip]

## When something is off

| What is off | What you get |
| --- | --- |
| the `outline-olai` plugin, which reads and writes `.olai` files | `Inbox needs outline-olai, which is turned off.` where the entry was |
| capture | no **Inbox** entry, no `+` prefix in the palette and no capture command; the inbox file stays as it is |

[^inbox]: The inbox is the file `_olai/Inbox.olai`, and capture gives it an **Inbox** entry in the **Files** list with a count of what is waiting in it.

    Matching search rows stand above the typed capture row. A step, a standing question and a prefixed line do not offer the row, and `Enter` before the search answers captures nothing.

[^undo]: Undoing a capture takes the row straight back out. An inbox file the capture created is left standing, so you delete it yourself if you want it gone.

[^chip]: The count beside **Inbox** counts the rows in the inbox marked **To do** or **Doing**, however deeply they are nested, and is not drawn when that count is zero. A ⚠ beside the word means `Couldn't open this file`.
