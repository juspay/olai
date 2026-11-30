/**
 * A TAG IN A DOCUMENT, PRESSED — the search that typing it into the palette
 * gives: every row and document that carries `#meeting`.
 *
 * The palette is `olai-plugin-navigation`'s, opened through the door it
 * declares for rows that are not it (`navigation.palette`'s `showAt`, which
 * puts text in the root level's box). This row's `tag-seek` component
 * declares the dependency and holds the door for as long as it is active; a
 * serve with no palette has nothing to hold, and a press on a tag then does
 * nothing, as the header's search button does.
 */
import { heldService } from "@olai/ui-primitives/held.ts"
import type { PaletteControl } from "olai-plugin-navigation/contract"

const palette = heldService<PaletteControl>()

/** Told by `../browser.tsx`'s `tag-seek` component, for that activation. */
export const holdPalette = palette.hold

/** Open the palette seeking `tag`, as written. */
export const seekTag = (tag: string): void => palette.read()?.showAt([], tag)
