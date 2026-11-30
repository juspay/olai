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
 *
 * And asked of the PAGE, once the block is drawn: which note a marker names,
 * as a copy a card can show (the link-preview plugin), and which markers an
 * excerpt may keep (./excerpt.ts). Pure functions over the DOM, holding
 * nothing between calls.
 */

import type { Element as HastElement } from "hast"

/** A footnote's marker on the page. */
const MARKER = "a[data-footnote-ref]"

/** One rendered block: the element ./Markdown.tsx hands its HTML to. */
const BLOCK = ".olai-md"

/** A footnote's marker or its way back: a link inside this block, whatever the
 *  block is. The handler sets the first `true` and the second `""`, so the
 *  question is whether the property is there at all. */
export const isFootnoteLink = (element: HastElement): boolean => {
  const properties = element.properties
  return element.tagName === "a" &&
    (properties["dataFootnoteRef"] != null || properties["dataFootnoteBackref"] != null)
}

/** The label the handler puts over the notes. `sr-only` is the class the
 *  sanitiser admits on an `h2` and on nothing else, and only that handler
 *  writes it — so it is not one of the text's headings: it takes no `#` anchor
 *  and no line in the contents, and stays the heading a screen reader jumps
 *  to. */
export const isFootnoteLabel = (element: HastElement): boolean => {
  if (element.tagName !== "h2") return false
  const classes = element.properties["className"]
  return Array.isArray(classes) && classes.includes("sr-only")
}

/** The element `marker` names inside `within`, when `marker` is a footnote's
 *  marker and `within` holds its note. The href is the parser's `#id`,
 *  percent-encoded, read the way ./Markdown.tsx reads it on a press. */
const noteIn = (marker: Element, within: ParentNode): Element | null => {
  const href = marker.matches(MARKER) ? marker.getAttribute("href") : null
  if (href === null || href.length < 2 || !href.startsWith("#")) return null
  try { return within.querySelector(`#${CSS.escape(decodeURIComponent(href.slice(1)))}`) } catch { return null }
}

/** Unlink every marker among `nodes` whose note is not among them too: the
 *  `<sup>` and its number stay, the way to a note that is not there goes. An
 *  excerpt (./excerpt.ts) cut the note away; a card's copy of a note holds no
 *  other note. */
export const unlinkStrayMarkers = (nodes: ReadonlyArray<ParentNode>): void => {
  for (const node of nodes) {
    for (const marker of node.querySelectorAll(MARKER)) {
      if (!nodes.some((other) => noteIn(marker, other) !== null)) marker.replaceWith(...marker.childNodes)
    }
  }
}

/**
 * A detached copy of the note this element names, for a card to show — or
 * nothing, when it is not a footnote's marker or its own block does not hold
 * its note.
 *
 * The nodes are copied, never a string parsed again. Every id comes out of the
 * copy, so the page never holds one twice, and so does every way back, which
 * in a card leads nowhere.
 */
export const footnoteNote = (element: Element): DocumentFragment | undefined => {
  const block = element.closest(BLOCK)
  const note = block === null ? null : noteIn(element, block)
  if (note === null) return undefined
  const copy = document.createDocumentFragment()
  for (const child of note.childNodes) copy.append(child.cloneNode(true))
  for (const way of copy.querySelectorAll("[data-footnote-backref]")) way.remove()
  for (const named of copy.querySelectorAll("[id]")) named.removeAttribute("id")
  unlinkStrayMarkers([copy])
  return copy
}

/** Where a marker stands: its block, and its place among the block's markers
 *  in reading order. A block drawn again mints new ids, so this — not an id —
 *  is how the same citation is found in the new drawing. */
export interface MarkerPlace {
  readonly block: Element
  readonly index: number
}

/** The place of a footnote's marker whose own block holds its note, or
 *  nothing for any other element. */
export const markerPlace = (element: Element): MarkerPlace | undefined => {
  const block = element.closest(BLOCK)
  if (block === null || noteIn(element, block) === null) return undefined
  return { block, index: [...block.querySelectorAll(MARKER)].indexOf(element) }
}

/** The marker at that place now: while its block is on the page and holds a
 *  marker there whose note it also holds. */
export const markerAt = (place: MarkerPlace): HTMLAnchorElement | undefined => {
  if (!place.block.isConnected) return undefined
  const marker = place.block.querySelectorAll<HTMLAnchorElement>(MARKER)[place.index]
  return marker !== undefined && noteIn(marker, place.block) !== null ? marker : undefined
}
