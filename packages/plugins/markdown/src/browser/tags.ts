/**
 * A TAG IN A DOCUMENT, PRESSED — the search that typing it into the palette
 * gives: every row and document that carries `#meeting`.
 *
 * ONE READER, {@link seekPressedTag}, on the element that holds a document:
 * the document's page (`./document/DocumentPage.tsx`, its body and the
 * `tags:` chip above it) and the day's note (`./EmbeddedDocument.tsx`). Each
 * wears `data-tag-seek`, which is what draws a tag there as pressable
 * (`@olai/markdown-ui`'s `all.css`). A press on a tag is read by
 * `@olai/markdown-ui`'s `tag-contract.ts`, which the outline's filter asks
 * too.
 *
 * The palette is `olai-plugin-navigation`'s, opened through the door it
 * declares for rows that are not it (`navigation.palette`'s `showAt`, which
 * puts text in the root level's box). This row's `tag-seek` component
 * declares the dependency and holds the door for as long as it is active; a
 * serve with no palette has nothing to hold, and a press on a tag then does
 * nothing, as the header's search button does.
 */
import { tagPressed } from "@olai/markdown-ui/tag-contract.ts"
import { heldService } from "@olai/ui-primitives/held.ts"
import type { PaletteControl } from "olai-plugin-navigation/contract"

const palette = heldService<PaletteControl>()

/** Told by `../browser.tsx`'s `tag-seek` component, for that activation. */
export const holdPalette = palette.hold

/** A press anywhere in a document: on a tag, it opens the palette seeking
 *  that tag, as written, and the press is the tag's. */
export const seekPressedTag = (event: MouseEvent): void => {
  const tag = tagPressed(event)
  if (tag === null) return
  event.preventDefault()
  palette.read()?.showAt([], tag)
}
