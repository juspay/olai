# Obsidian's Markdown in olai

olai draws the marks Obsidian adds to Markdown, so a directory written in Obsidian reads in olai as it does there. This page lists each mark.

## The marks olai draws

| You write | olai draws |
| --- | --- |
| `[[finishes]]` and its other forms | a link to the document by that name ([wikilinks.md](wikilinks.md)) |
| `![[handle.png]]` | the picture ([wikilinks.md](wikilinks.md)) |
| `![[plan]]` or `![[plan#Next steps]]` alone on a line | the note, or the part under that heading, in a box ([wikilinks.md](wikilinks.md)) |
| `%%words%%`, or a block between two `%%` lines | nothing, and a row's title that is only a comment is empty[^comment] |
| `==words==` | the words, highlighted[^highlight] |
| `> [!tip] Title`, then `>` lines | a box with the title in the type's colour, then the body[^callout] |
| `> [!faq]- Title` or `> [!faq]+ Title` | the same box, folded or open, that you click to fold or unfold[^fold] |
| `A sentence. ^fact1` | the sentence, and a name a link can land on[^block] |
| `[[finishes#^fact1]]` | a link that opens the note at that block |
| `[the plan](plan.md)` from any folder, `[the plan](plan)`, `[the plan](plan.md#Next steps)` | a link to the document by that name, and to the heading by its words[^standard] |
| `![the plan\|200](plan.png)` | the picture, 200 pixels wide[^size] |
| `#meeting` or `@sam` in a document or a row's note | a tag you can click to search for it[^tag] |
| `tags: [project, kitchen]` in a document's frontmatter | the document's tags[^tags] |

Comments, highlights, callouts and wikilinks work in a document, in a row's title and note, in a day note and in what an agent says. Tags, note embeds and block ids are drawn where their notes below say.[^code]

## The marks olai shows as written

These are shown as the characters you typed: math (`$x^2$`), an inline footnote (`^[words]`) and a Mermaid diagram. Raw HTML is dropped.[^html]

[^comment]: A comment holds no words: search finds none in it, a link in it counts for nothing, and its headings are not in the contents. A line opening `%%` without closing it starts a block comment, even under a paragraph. A `%%` never closed is shown as typed and changes nothing after it, unless it sits in a quote or list item and another `%%` follows: a list inside then reads as words.

[^highlight]: A highlight can hold bold, italics, code and links, and bold or italics can hold a highlight. A highlight cannot hold another highlight. `a == b` with spaces on both sides is not a highlight, and neither is `===`.

[^callout]: A callout is a quote whose first line starts `[!type]`. The type is one of Obsidian's thirteen or an alias of one, in any capitals: note, abstract, info, todo, tip, success, question, warning, failure, danger, bug, example and quote. Another type looks like a note. With no title, the box is titled by its type, so `[!note]` shows **Note**. The body is any Markdown, a callout included.

[^fold]: `-` folds the callout and `+` shows it open. Click the title, or press `Enter` on it, to fold or unfold it. olai does not remember the fold when the page is drawn again.

[^block]: An id is letters, digits and dashes after a `^`, at the end of a paragraph or a list item. On a line of its own after a blank line, it names the block above it: a list, a quote, a callout, a table or a code block, unless that block has an id already. A link to a block the note does not have opens the note at its top. In a row's title, `^fact1` is text.

[^standard]: olai first looks for the path as written, beside the file that wrote it. When nothing is there and the path has no suffix, it tries that path with `.md`, then looks the path up the way a wikilink's name is looked up. A typo that happens to match a document elsewhere therefore opens that document. A heading may be written by its words, `#Next steps` or `#Next%20steps`, in a document and in a link within the same document.

[^size]: Write a width, or a width and a height such as `200x100`, after a bar in the picture's words. `![200](plan.png)` sets the width and leaves the picture with no words.

[^tag]: In a document, clicking a tag opens the search with the tag in it. In a row's note, clicking one filters the outline, as a tag in a row's title does. A tag in a code span or in a link's words is not a tag. In what an agent says, a tag is drawn as plain words.

[^tags]: Each value of `tags:` is a tag, with or without its `#`, so search finds the document by `#project`, and by `#area` for `area/kitchen`. Quote a value that starts with `#`, `"#home"`: YAML reads an unquoted `#` as a comment. A line of words, `tags: project kitchen`, is one tag per word. A list item that is not one tag, such as `two words`, is no tag, and the **tags** chip shows it as written.

[^code]: A mark inside a code span, a code block, or after a backslash, such as `\==words==`, stays text.

[^html]: olai drops a raw HTML tag such as `<u>` and keeps its words. A block of HTML such as `<details>` is dropped whole.
