# Obsidian's Markdown in olai

olai draws the marks Obsidian adds to Markdown, so a directory written in Obsidian reads in olai as it does there. This page lists each mark.

## The marks olai draws

| You write | olai draws |
| --- | --- |
| `[[finishes]]` and its other forms | a link to the document by that name ([wikilinks.md](wikilinks.md)) |
| `![[handle.png]]` | the picture ([wikilinks.md](wikilinks.md)) |
| `%%words%%`, or a block between two `%%` lines | nothing[^comment] |
| `==words==` | the words, highlighted[^highlight] |

Each mark works in a document, in a row's title and note, in a day note and in what an agent says.[^code]

## The marks olai shows as written

These are shown as the characters you typed: callouts (`> [!note]`), a block id (`^abc123`), a tag in a document's text, math (`$x^2$`), an inline footnote (`^[words]`), a Mermaid diagram, and raw HTML, which olai drops.[^html]

[^comment]: A comment holds no words: search does not find a document or a row by a word in it, a link in it counts for nothing, and a heading in it is not in the contents. A comment that is never closed is shown as you typed it, so no text disappears because of a mistyped `%%`. A row whose title is only a comment draws an empty title.

[^highlight]: A highlight can hold bold, italics, code and links, and bold or italics can hold a highlight. A highlight cannot hold another highlight. `a == b` with spaces on both sides is not a highlight, and neither is `===`.

[^code]: A mark inside a code span, a code block, or after a backslash, such as `\==words==`, stays text.

[^html]: olai drops a raw HTML tag such as `<u>` and keeps its words. A block of HTML such as `<details>` is dropped whole.
