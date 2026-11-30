/**
 * What a footnote is, once the parser has drawn it.
 *
 * GFM's footnote handler writes three things into a block: a marker in the
 * prose (`<a data-footnote-ref>`), a way back from the note to it
 * (`<a data-footnote-backref>`), and a label over the notes (`<h2
 * class="sr-only">Footnotes</h2>`) the markers say they are described by. None
 * of the three is something an author wrote, and each is told apart by the
 * mark the handler put on it — never by how its id happens to be spelled, which
 * a heading the author wrote could spell the same way.
 *
 * Asked of the HAST tree here, by the walk (./rewrite/ids.ts, ./outline.ts) and
 * by the anchors (./anchors.ts). Raw HTML never reaches the tree, so nothing a
 * note says can carry these marks.
 */

import type { Element } from "hast"

/** A footnote's marker or its way back: a link inside this block, whatever the
 *  block is. The handler sets the first `true` and the second `""`, so the
 *  question is whether the property is there at all. */
export const isFootnoteLink = (element: Element): boolean => {
  const properties = element.properties
  return element.tagName === "a" &&
    (properties["dataFootnoteRef"] != null || properties["dataFootnoteBackref"] != null)
}

/** The label the handler puts over the notes. `sr-only` is the class the
 *  sanitiser admits on an `h2` and on nothing else, and only that handler
 *  writes it — so it is not one of the text's headings: it takes no `#` anchor
 *  and no line in the contents, and stays the heading a screen reader jumps
 *  to. */
export const isFootnoteLabel = (element: Element): boolean => {
  if (element.tagName !== "h2") return false
  const classes = element.properties["className"]
  return Array.isArray(classes) && classes.includes("sr-only")
}
