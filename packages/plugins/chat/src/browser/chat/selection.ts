/** Keyboard selection belongs to this menu mount. Queries reset the cursor;
 *  live rows can invalidate a choice without silently selecting a replacement.
 *  DOM events, rendering, and spending a search result stay with the menu. */
import { type Accessor, createMemo, createSignal } from "solid-js"
import { createCursor } from "@olai/ui-primitives/cursor.ts"
import { type Completing, requiresSelection, tokenOf } from "./completion.ts"

export const createCompletionSelection = (
  completing: Accessor<Completing | null>,
  rows: Accessor<ReadonlyArray<{ readonly value: string }>>,
) => {
  const question = createMemo(() => {
    const found = completing()
    return found === null ? null : `${tokenOf(found)}:${found.query}`
  })
  /**
   * THE CURSOR FOR THIS QUESTION, and a new question gets a new one.
   *
   * "Back to the top when the question changes" is a DERIVATION of the
   * question, not a correction made to the old cursor afterwards: an effect
   * that walked it home landed a flush after the rows had already been drawn
   * against it, so for one frame the highlighted row was the previous
   * question's answer. Made here, the cursor a row is drawn against is the one
   * its own question owns, and the wrap and the clamp stay the primitive's
   * (`@olai/ui-primitives/cursor.ts`).
   */
  const cursor = createMemo(() => {
    question()
    return createCursor(() => rows().length)
  })
  /** ...and the row somebody has actually TAKEN, which a new question has none
   *  of either — the same derivation, as a writable derived signal, so a walk
   *  writes it and the next question clears it with nothing in between. */
  const [chosen, setChosen] = createSignal<{ question: string | null; value: string } | null>(() => {
    question()
    return null
  })
  const selected = (): number | null => {
    if (completing() === null || rows().length === 0) return null
    if (!requiresSelection(completing())) return cursor().at()
    return chosen()?.question === question() && chosen()?.value === rows()[cursor().at()]?.value
      ? cursor().at()
      : null
  }

  return {
    // Tab can complete the suggested row without first selecting it for Enter.
    suggested: () => cursor().at(),
    selected,
    step: (by: 1 | -1) => {
      if (rows().length === 0) return
      const walk = cursor()
      if (selected() !== null) walk.step(by)
      else walk.to(by === 1 ? 0 : rows().length - 1)
      const row = rows()[walk.at()]
      if (row !== undefined) setChosen({ question: question(), value: row.value })
    },
  }
}
