/**
 * A TAG PILL, AS THE PAGE FINDS IT: the attribute it publishes (`./tags.ts`
 * writes it on every pill, a title's, a note's and a document's alike), and
 * the one reader of a press on one.
 */
import { intentOf } from "@olai/surface"

/** The attribute the pill publishes — the tag as written. A `data-` fact
 *  rather than a class, the treatment every other machine-read fact on a row
 *  gets. */
export const TAG_ATTRIBUTE = "data-tag"

/**
 * The tag a click landed on, as written — sigil and all, since `#alice` and
 * `@alice` are two tags — or `null` for a click that landed anywhere else.
 *
 * Which presses are this app's at all is `@olai/surface`'s `intentOf`: a
 * modified click is the browser's (⌘-click and shift-click on a row are also
 * the multi-select gestures). And a tag inside an ANCHOR is the anchor's: a
 * pill sits inside a link only because a title travels whole into a row that
 * is one link (a breadcrumb, a referrer), and the press goes where the link
 * points.
 */
export const tagPressed = (event: MouseEvent): string | null => {
  if (intentOf(event) !== "go") return null
  const target = event.target
  if (!(target instanceof Element)) return null
  // `closest`, because a pill can hold an element the markdown put there.
  const held = target.closest(`[${TAG_ATTRIBUTE}]`)
  if (held === null || held.closest("a") !== null) return null
  return held.getAttribute(TAG_ATTRIBUTE)
}
