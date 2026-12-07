/**
 * A QUESTION THE PALETTE PUTS IN PLACE OF ITS LIST, and nothing about how it
 * is drawn.
 *
 * A command that needs a second thing before it can run stays in the box the
 * reader chose it in: the list goes, the words appear where it was, and Enter
 * answers THIS rather than whatever the list would have taken. That is olai's
 * own chrome and not the browser's, for the reason every other panel here is —
 * a `window.confirm()` cannot say a sentence of its own inside.
 *
 * IT IS A VALUE, in its own leaf module, because three modules that must not
 * import one another all hold it: `./state.ts` (what the palette is showing),
 * `./Question.tsx` (how it is drawn) and the row that answers it. A question
 * declared in any one of those would make the other two depend on that row.
 *
 * A CONFIRM is a yes or a no about a write whose reach is bigger than the row
 * it was chosen on — `Move to Trash`, with the `•••` menu's sentence verbatim.
 * It leaves the box alone (a filter typed behind it is still there when the
 * question is backed out of) and takes the CARET onto its own button, because
 * the answer is a press and a question nobody's keyboard can reach is one only
 * a mouse may answer.
 */

import type { Edit } from "@olai/surface"

export type Asking = Confirm

/** Ask before a write whose reach is bigger than the row it was chosen on. */
export interface Confirm {
  readonly kind: "confirm"
  /** The verb's own words, on the button that goes ahead. */
  readonly label: string
  readonly question: string
  readonly edit: Edit
}
