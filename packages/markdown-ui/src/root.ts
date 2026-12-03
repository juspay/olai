/**
 * THE ROOT OF A RENDERED BLOCK — the one element a block of markdown-drawn HTML
 * is handed to: ./Markdown.tsx's container, and the box a footnote's card
 * draws a note in (the link-preview plugin).
 *
 * A question about "this block" is asked of its root and of nothing else:
 * which note a footnote's marker names (./footnotes.ts), and which pictures a
 * failed fetch is the block's to answer (./rewrite/pictures.ts's
 * `unfetched`, which every root carries). `.olai-md` is not this: it is how a
 * block LOOKS, and a title wears it too.
 */

import { listen } from "@olai/ui-primitives/listen.ts"

import { unfetched } from "./rewrite/pictures.ts"

const ROOT = "data-markdown-root"

/** What a root wears, put on from the element's `ref` where the block's HTML
 *  is given: the mark roots are found by, and `unfetched` in the capture
 *  phase. A listener attached here goes with the element. */
export const blockRoot = (element: HTMLElement): void => {
  element.setAttribute(ROOT, "")
  listen("error", unfetched, { capture: true })(element)
}

/** The root an element sits in, found by what roots wear. */
export const BLOCK_ROOT = `[${ROOT}]`
