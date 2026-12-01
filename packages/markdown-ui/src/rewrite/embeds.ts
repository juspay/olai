/**
 * A NOTE EMBED ALONE ON ITS LINE IS A PLACE THE PAGE MOUNTS A DRAWING OF THE
 * NOTE.
 *
 * `![[Dog]]`, `![[Dog#Diet]]` or `![[Dog#^fact1]]` with nothing else beside
 * it, when the caller asks for it (`../render.ts`'s `Asked.embeds`, which only
 * a page that can draw a note asks), becomes `<div data-olai-embed>` holding
 * the link it would have been: what a reader sees until the drawing is
 * mounted (`../Markdown.tsx`'s `embeds`), and what the drawing reads its name
 * and its `#` parts off — the link is drawn and kept in step as every
 * wikilink is (`../wikilinks.ts`), so the note it finds moves with the
 * directory.
 *
 * ALONE MEANS ONE RULE, wherever the line stands: a paragraph of its own, or
 * a list item that holds the embed and nothing else, whether the list is
 * tight (the item holds the link) or loose (the item holds a paragraph
 * holding it). A paragraph becomes the place, keeping the id a `^b1` after
 * the embed gave it (`@olai/prose`'s `block.ts`); an item keeps its own
 * element, ids and task box, and holds the place.
 *
 * Made HERE, after the sanitiser, as a claimed fence's placeholder is
 * (`./blocks.ts`): the allowlist does not grow by an attribute, so a
 * placeholder written into a note never survives to be mistaken for one.
 *
 * Anything else stays the link it is: an embed in the middle of a sentence,
 * an embed of an outline, a PDF or a picture (`@olai/format`'s
 * `wikilinkNote`), and every embed in a title, a row's note, a card or an
 * agent's answer, none of which asks.
 */
import { type Claims, wikilinkNote } from "@olai/format"
import type { Element, ElementContent } from "hast"

import { wikilinkOf } from "../wikilinks.ts"

/** The attribute a placeholder carries. */
export const EMBED_ATTRIBUTE = "data-olai-embed"

/** The one link an element holds, when it holds a note embed and nothing
 *  else but white space. */
const onlyNoteEmbed = (element: Element, claims: Claims): Element | undefined => {
  const held = element.children.filter((child) => !(child.type === "text" && child.value.trim() === ""))
  const [only] = held
  if (held.length !== 1 || only?.type !== "element" || only.tagName !== "a") return undefined
  const written = wikilinkOf(only)
  return written !== undefined && written.embed && wikilinkNote(claims, written.link.target) ? only : undefined
}

/** The place, holding `link`. */
const place = (link: Element, id: unknown): Element => ({
  type: "element",
  tagName: "div",
  properties: { ...(typeof id === "string" ? { id } : {}), dataOlaiEmbed: "" },
  children: [link],
})

/**
 * Make `element` the place for the embed it holds alone, or put the place in
 * it — a paragraph is replaced by its place, an item holds one — and say
 * whether it did.
 */
export const placeEmbed = (element: Element, claims: Claims | undefined): boolean => {
  if (claims === undefined || (element.tagName !== "p" && element.tagName !== "li")) return false
  const link = onlyNoteEmbed(element, claims)
  if (link === undefined) return false
  if (element.tagName === "li") {
    element.children = [place(link, undefined) as ElementContent]
    return true
  }
  Object.assign(element, place(link, element.properties["id"]))
  return true
}
