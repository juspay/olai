/**
 * A NOTE EMBED ALONE ON ITS LINE IS A PLACE THE PAGE MOUNTS A DRAWING OF THE
 * NOTE.
 *
 * `![[Dog]]`, `![[Dog#Diet]]` or `![[Dog#^fact1]]` written as a paragraph of
 * its own, when the caller asks for it (`../render.ts`'s `Asked.embeds`, which
 * only a page that can draw a note asks), becomes `<div data-olai-embed>`
 * holding the link it would have been: what a reader sees until the drawing
 * is mounted (`../Markdown.tsx`'s `embeds`), and what the drawing reads its
 * name and its `#` parts off — the link is drawn and kept in step as every
 * wikilink is (`../wikilinks.ts`), so the note it finds moves with the
 * directory.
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
import type { Element } from "hast"

import { wikilinkOf } from "../wikilinks.ts"

/** The attribute a placeholder carries. */
export const EMBED_ATTRIBUTE = "data-olai-embed"

/** Is this a paragraph holding one note embed and nothing else? */
export const embedsANote = (element: Element, claims: Claims | undefined): boolean => {
  if (claims === undefined || element.tagName !== "p") return false
  const held = element.children.filter((child) => !(child.type === "text" && child.value.trim() === ""))
  const [only] = held
  if (held.length !== 1 || only?.type !== "element" || only.tagName !== "a") return false
  const written = wikilinkOf(only)
  return written !== undefined && written.embed && wikilinkNote(claims, written.link.target)
}

/** Turn the paragraph into its placeholder, in place, holding the link. */
export const toEmbedPlaceholder = (paragraph: Element): void => {
  paragraph.tagName = "div"
  paragraph.properties = { dataOlaiEmbed: "" }
  paragraph.children = paragraph.children.filter((child) => child.type === "element")
}
