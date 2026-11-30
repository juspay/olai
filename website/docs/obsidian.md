# Obsidian's Markdown in olai

olai draws the marks Obsidian adds to Markdown, so a directory written in Obsidian reads in olai as it does there. This page lists each mark.

## The marks olai draws

| You write | olai draws |
| --- | --- |
| `[[finishes]]` and its other forms | a link to the document by that name ([wikilinks.md](wikilinks.md)) |
| `![[handle.png]]` | the picture ([wikilinks.md](wikilinks.md)) |
| `%%words%%`, or a block between two `%%` lines | nothing[^comment] |
| `==words==` | the words, highlighted[^highlight] |
| `> [!tip] Title`, then `>` lines | a box with the title in the type's colour, then the body[^callout] |
| `> [!faq]- Title` or `> [!faq]+ Title` | the same box, folded or open, that you click to fold or unfold[^fold] |

Each mark works in a document, in a row's title and note, in a day note and in what an agent says.[^code]

## The marks olai shows as written

These are shown as the characters you typed: a block id (`^abc123`), a tag in a document's text, math (`$x^2$`), an inline footnote (`^[words]`), a Mermaid diagram, and raw HTML, which olai drops.[^html]

[^comment]: A comment holds no words: search does not find a document or a row by a word in it, a link in it counts for nothing, and a heading in it is not in the contents. A comment that is never closed is shown as you typed it, so no text disappears because of a mistyped `%%`. A row whose title is only a comment draws an empty title.

[^highlight]: A highlight can hold bold, italics, code and links, and bold or italics can hold a highlight. A highlight cannot hold another highlight. `a == b` with spaces on both sides is not a highlight, and neither is `===`.

[^callout]: A callout is a quote whose first line starts `[!type]`. The type is one of Obsidian's thirteen or an alias of one, in any capitals: note, abstract, info, todo, tip, success, question, warning, failure, danger, bug, example and quote. Another type looks like a note. With no title, the box is titled by its type, so `[!note]` shows **Note**. The body is any Markdown, a callout included.

[^fold]: `-` folds the callout and `+` shows it open. Click the title, or press `Enter` on it, to fold or unfold it. olai does not remember the fold when the page is drawn again.

[^code]: A mark inside a code span, a code block, or after a backslash, such as `\==words==`, stays text.

[^html]: olai drops a raw HTML tag such as `<u>` and keeps its words. A block of HTML such as `<details>` is dropped whole.
